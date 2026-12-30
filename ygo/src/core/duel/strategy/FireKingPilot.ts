import { zeusBase, zeusGain, zeusMaterial, zeusNativeWipe } from './SharedZeusPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, GENERIC_HANDTRAPS, guardNormalSummon, guardHandTrapPhase, guardGenericEffectYn,
  guardTurnOneExtraSummon, parseNativeMessages, resolvePromptCardCode, isBattleAttackTargetPrompt,
  canSafelyAttackTarget, shouldStopPairedUnselect, solveSelectSum, solveWeightedTribute,
  type NativeMessage, type GuardrailCard, type GuardrailPrompt,
} from './SharedPilotGuardrails.ts';
import { PublicBattleMemory, publicBattleAttackValue, publicBattlePosition, publicMonsterView, publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import { publicSelectionDetails, publicNegationTargetValue } from './SharedPublicEffects.ts';

export const FIRE_KING_CARDS = {
  oneForOne: 2295440, // 一对一
  kirin: 2526224, // 炎王神兽 麒麟
  princess: 2772337, // 赐炎之咎姬
  berserker: 5041348, // 天威之龙鬼神
  tornado: 6983839, // 龙卷龙
  photonLord: 8165596, // No.90 银河眼光子卿
  dharc: 8264361, // 暗影之暗灵使 达克
  starling: 8491961, // 抒情歌鸲-吟诵椋鸟
  snakeAsh: 9674034, // 蛇眼梣树灵
  imperm: 10045474, // 无限泡影
  birch: 12058741, // 蛇眼桦树灵
  candle: 13014905, // 火天兽-烛犬
  ash: 14558127, // 灰流丽
  legatia: 15982593, // 骑士皇 雷加蒂娅
  firestorms: 17151328, // 涡卷的海炎
  meteor: 17548456, // 朱罗纪陨石兽
  arvata: 18621798, // 炎王兽 甘尼许
  whale: 20665527, // 登陆群舰 游走巨鲸
  oldGarunix: 23015896, // 炎王神兽 大鹏不死鸟
  sanaphond: 23085002, // No.68 魔天牢 桑达尔丰
  maxx: 23434538, // 增殖的G
  crow: 24508238, // D.D.乌鸦
  talent: 25311006, // 三战之才
  chalice: 25789292, // 禁忌的圣杯
  chase: 26700718, // 蛇眼追赶剧
  nibiru: 27204311, // 原始生命态 尼比鲁
  fucho: 27240101, // 耳边风风鸟
  diabellstar: 27260347, // 蛇眼大炎魔
  sp: 29301450, // S：P小夜骑士
  kurikara: 35405755, // 俱利伽罗天童
  chimera: 37880706, // 小懒奇美拉
  echelon: 38798785, // 炎王的结袭
  rangbali: 38910263, // 炎王兽 哈奴曼
  impulse: 40366667, // 灵王的波动
  linkuriboh: 41999284, // 连接栗子球
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  sigma: 42632209, // 炎斩机 终末西格马
  ulcanix: 44455560, // 炎王妃 火神不死鸟
  zealantis: 45112597, // 世海龙 西兰提斯
  exciton: 46772449, // 励辉士 入魔蝇王
  drowning: 47475363, // 波纹防护罩 -波浪之力-
  flamberge: 48452496, // 蛇眼炎龙
  hiita: 48815792, // 灼热之火灵使 希塔
  pot: 49238328, // 强欲而金满之壶
  astero: 52553102, // 朱罗纪小行星兽
  hole: 53129443, // 黑洞
  temple: 53639887, // 蛇眼神殿
  roar: 54261514, // 超兽的咆哮
  phoenix: 57134592, // 转生炎兽 烈火凤凰
  island: 57554544, // 炎王的孤岛
  doomed: 58071334, // 蛇眼原罪龙
  circle: 59388357, // 炎王炎环
  ogre: 59438930, // 幽鬼兔
  almiraj: 60303245, // 转生炎兽 独角兔
  punisher: 60465049, // 念力终结处刑者
  heatsoul: 61245672, // 解码语者·炽热之魂
  hope: 63767246, // No.38 希望魁龙 银河巨神
  eternity: 64182380, // 炎王神 大鹏不死鸟·永炎
  sanctuary: 65305978, // 炎王的圣域
  sacred: 66431519, // 圣炎王 大鹏不死鸟
  rising: 66947913, // 炽焰飞腾
  stone: 67234805, // 能力吸收石
  xeno: 67523044, // 地面异临点
  barong: 69000994, // 炎王兽 巴隆
  alpha: 73304257, // 兽王 阿尔法
  rose: 73580471, // 黑蔷薇龙
  vengeance: 79415624, // 蛇眼断罪龙
  castel: 82633039, // 鸟铳士 卡斯泰尔
  drain: 82732705, // 技能抽取
  reborn: 83764718, // 死者苏生
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  bonfire: 85106525, // 篝火
  accesscode: 86066372, // 访问码语者
  wolf: 87871125, // 转生炎兽 日光狼
  poplar: 90241276, // 蛇眼炎磷
  zeus: 90448279, // 天霆号 阿宙斯
  ponix: 90681088, // 真炎王 凤凰不死鸟
  skyBurn: 91703676, // 炎王神天烧
  chundra: 91810826, // 天杯龙 中龙
  typhon: 93039339, // 灾厄之星 提·丰
  megalo: 93170499, // 朱罗纪斑龙
  dogoran: 93332803, // 怒炎坏兽 多哥兰
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  droll: 94145021, // 小丑与锁鸟
  diamond: 95169481, // 恐牙狼 钻石恐狼
  veiler: 97268402, // 效果遮蒙者
  goddess: 98127546, // 闭锁世界的冥神
} as const;
const C = FIRE_KING_CARDS;

// 原核的菜单可能只有卡号和位置。场上实际攻守、等级及属性优先。
const printed: Record<number, Partial<GuardrailCard> & { attribute: number }> = {
  [C.kirin]: { attribute: 4, level: 8, attack: 2400, defense: 200 },
  [C.princess]: { attribute: 4, link: 3, attack: 2700 },
  [C.berserker]: { attribute: 32, level: 8, attack: 3000, defense: 0 },
  [C.tornado]: { attribute: 8, rank: 4, attack: 2100, defense: 2000 },
  [C.photonLord]: { attribute: 16, rank: 8, attack: 2500, defense: 3000 },
  [C.dharc]: { attribute: 32, link: 2, attack: 1850 },
  [C.starling]: { attribute: 8, rank: 1, attack: 0, defense: 0 },
  [C.snakeAsh]: { attribute: 4, level: 1, attack: 800, defense: 1000 },
  [C.birch]: { attribute: 4, level: 1, attack: 0, defense: 2100 },
  [C.candle]: { attribute: 4, level: 4, attack: 1700, defense: 0 },
  [C.ash]: { attribute: 4, level: 3, attack: 0, defense: 1800 },
  [C.legatia]: { attribute: 16, level: 12, attack: 3500, defense: 2000 },
  [C.meteor]: { attribute: 4, level: 10, attack: 2800, defense: 2000 },
  [C.arvata]: { attribute: 4, level: 4, attack: 1800, defense: 200 },
  [C.whale]: { attribute: 4, link: 4, attack: 2600 },
  [C.oldGarunix]: { attribute: 4, level: 8, attack: 2700, defense: 1700 },
  [C.sanaphond]: { attribute: 32, rank: 8, attack: 2100, defense: 2700 },
  [C.maxx]: { attribute: 1, level: 2, attack: 500, defense: 200 },
  [C.crow]: { attribute: 32, level: 1, attack: 100, defense: 100 },
  [C.nibiru]: { attribute: 16, level: 11, attack: 3000, defense: 600 },
  [C.fucho]: { attribute: 8, rank: 1, attack: 0, defense: 0 },
  [C.diabellstar]: { attribute: 4, level: 8, attack: 2800, defense: 2600 },
  [C.sp]: { attribute: 32, link: 2, attack: 1600 },
  [C.kurikara]: { attribute: 4, level: 1, attack: 1500, defense: 1500 },
  [C.chimera]: { attribute: 4, link: 2, attack: 1400 },
  [C.rangbali]: { attribute: 4, level: 4, attack: 1600, defense: 200 },
  [C.linkuriboh]: { attribute: 32, link: 1, attack: 300 },
  [C.fuwalos]: { attribute: 8, level: 4, attack: 100, defense: 600 },
  [C.sigma]: { attribute: 4, level: 12, attack: 3000, defense: 0 },
  [C.ulcanix]: { attribute: 4, level: 4, attack: 800, defense: 2000 },
  [C.zealantis]: { attribute: 2, link: 4, attack: 2500 },
  [C.exciton]: { attribute: 16, rank: 4, attack: 1900, defense: 0 },
  [C.flamberge]: { attribute: 4, level: 8, attack: 3000, defense: 2500 },
  [C.hiita]: { attribute: 4, link: 2, attack: 1850 },
  [C.astero]: { attribute: 4, level: 10, attack: 2500, defense: 2300 },
  [C.phoenix]: { attribute: 4, link: 4, attack: 2800 },
  [C.doomed]: { attribute: 4, level: 8, attack: 3000, defense: 2500 },
  [C.ogre]: { attribute: 16, level: 3, attack: 0, defense: 1800 },
  [C.almiraj]: { attribute: 4, link: 1, attack: 0 },
  [C.punisher]: { attribute: 16, level: 11, attack: 3500, defense: 3500 },
  [C.heatsoul]: { attribute: 4, link: 3, attack: 2300 },
  [C.hope]: { attribute: 16, rank: 8, attack: 3000, defense: 2500 },
  [C.eternity]: { attribute: 4, rank: 8, attack: 3000, defense: 2000 },
  [C.sacred]: { attribute: 4, level: 8, attack: 2700, defense: 1700 },
  [C.barong]: { attribute: 4, level: 4, attack: 1800, defense: 200 },
  [C.alpha]: { attribute: 1, level: 8, attack: 3000, defense: 2500 },
  [C.rose]: { attribute: 4, level: 7, attack: 2400, defense: 1800 },
  [C.vengeance]: { attribute: 4, level: 12, attack: 3000, defense: 2500 },
  [C.castel]: { attribute: 8, rank: 4, attack: 2000, defense: 1500 },
  [C.purulia]: { attribute: 2, level: 4, attack: 100, defense: 600 },
  [C.accesscode]: { attribute: 32, link: 4, attack: 2300 },
  [C.wolf]: { attribute: 4, link: 2, attack: 1800 },
  [C.poplar]: { attribute: 4, level: 1, attack: 700, defense: 200 },
  [C.zeus]: { attribute: 16, rank: 12, attack: 3000, defense: 3000 },
  [C.ponix]: { attribute: 4, level: 1, attack: 500, defense: 200 },
  [C.chundra]: { attribute: 4, level: 4, attack: 1500, defense: 1000 },
  [C.typhon]: { attribute: 32, rank: 12, attack: 2900, defense: 2900 },
  [C.megalo]: { attribute: 4, level: 1, attack: 500, defense: 1300 },
  [C.dogoran]: { attribute: 4, level: 8, attack: 3000, defense: 1200 },
  [C.dingirsu]: { attribute: 32, rank: 8, attack: 2600, defense: 2100 },
  [C.droll]: { attribute: 8, level: 1, attack: 0, defense: 0 },
  [C.diamond]: { attribute: 1, rank: 4, attack: 2000, defense: 1200 },
  [C.veiler]: { attribute: 16, level: 1, attack: 0, defense: 0 },
  [C.goddess]: { attribute: 16, link: 5, attack: 3000 },
};

export interface FireKingDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  status?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  description?: number | string;
  direct?: boolean | number;
  forced?: boolean;
  available?: number;
}
interface Choice { value: number; label: string; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  choices?: Choice[];
  cards?: Card[];
  card?: Card;
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  announceCards?: readonly Card[];
  count?: number;
  hint?: string | number;
  target?: number;
  mode?: number;
  forced?: boolean;
  toBp?: boolean;
  toM2?: boolean;
  toEp?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Link = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & { targets: Place[] };
const is = (id: number, ...ids: number[]) => ids.includes(id);
const has = (list: readonly Card[], id: number) => list.some(c => c.code === id);
const same = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const fire = (c: Card) => c.attribute === 4;
const live = (c: Card) => !c.disabled && !((c.status ?? 0) & 1) && !!((c.position ?? 1) & 5);
const king = (c: Card) => is(c.code, C.ponix, C.sacred, C.kirin, C.ulcanix, C.barong, C.oldGarunix,
  C.arvata, C.rangbali, C.eternity);
const boss = (c: Card) => is(c.code, C.eternity, C.sacred, C.hope, C.photonLord, C.zeus, C.astero, C.goddess,
  C.punisher, C.vengeance, C.flamberge, C.arvata, C.rangbali, C.whale, C.princess) || (c.attack ?? 0) >= 2800;
const indexOfEffect = (id: number, desc: number) => id && Math.floor(desc / 16) === id ? desc % 16 : -1;
function rank<T>(items: readonly T[], evaluate: (item: T, index: number) => number) {
  return items.map((item, index) => ({ item, index, score: evaluate(item, index) })).sort((a, b) => b.score - a.score);
}
const actions: Record<string, string> = {
  通常召唤: 'normal', 特殊召唤: 'special', 反转召唤: 'flip', 改变表示形式: 'position',
  覆盖怪兽: 'setMonster', '覆盖魔法／陷阱': 'set', 发动: 'activate', 连锁发动: 'activate',
  攻击: 'attack', 直接攻击: 'attack', 进入战斗阶段: 'battle', '进入主要阶段 2': 'main2',
  结束回合: 'end', '不连锁／继续': 'pass', 洗切手牌: 'shuffle',
};

// 消息为累计历史。只在进入结算时切换来源，避免把连锁二的选卡策略沿用到连锁一。
class Memory {
  readonly combat = new PublicBattleMemory();
  turn = -1;
  cursor = 0;
  last?: NativeMessage;
  chain = new Map<number, Link>();
  solving = 0;
  intent = 0;
  hint = 0;
  hinted = 0;
  replacement = 0;
  attacker?: Card;
  searched = 0;
  used = new Set<number>();

  clearChain() {
    this.chain.clear();
    this.solving = this.intent = this.hint = this.hinted = this.searched = this.replacement = 0;
  }

  observe(turn: number, seat: number, history?: readonly NativeMessage[]) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.clearChain();
      this.used.clear();
      this.attacker = undefined;
    }
    if (!history) return;
    if (this.cursor && history[this.cursor - 1]?.raw !== this.last?.raw) this.cursor = 0;
    for (const msg of history.slice(this.cursor)) {
      this.combat.observe(msg, seat);
      if (msg.opcode === 2 || msg.opcode === 83) {
        const b = Uint8Array.from(msg.raw.match(/../g) ?? [], x => parseInt(x, 16));
        // HINT 的数据域可为 32 或 64 位，这里只需低位的卡号或操作类别。
        if (msg.opcode === 2 && b.length >= 7 && b[2] === seat) {
          const n = new DataView(b.buffer).getUint32(3, true);
          if (b[1] === 3) this.hint = n;
          if (b[1] === 2 || b[1] === 10) this.hinted = artworkCode(n);
        }
        if (msg.opcode === 83) {
          const link = this.chain.get(this.solving) ?? [...this.chain.values()].at(-1);
          for (let i = 2; i + 3 < b.length && i < 2 + b[1] * 4; i += 4)
            link?.targets.push({ controller: b[i] ^ seat, location: b[i + 1], sequence: b[i + 2] });
        }
        continue;
      }
      if (!is(msg.opcode, 40, 50, 70, 72, 73, 74, 75, 76)) continue;
      const [event] = parseNativeMessages([msg]);
      if (!event) continue;
      switch (event.kind) {
        case 'new_turn':
          this.used.clear();
          this.attacker = undefined;
          this.clearChain();
          break;
        case 'chain_end': this.clearChain(); break;
        case 'chaining':
          this.chain.set(event.chainIndex, { ...event, controller: event.controller ^ seat, targets: [] });
          if (event.controller === seat && event.location === L.GY) this.used.add(event.code);
          this.hint = this.hinted = 0;
          break;
        case 'chain_solving':
          this.solving = event.chainIndex;
          this.hint = this.hinted = this.searched = 0;
          break;
        case 'chain_negated':
        case 'chain_solved':
          this.chain.delete(event.chainIndex || this.solving);
          this.solving = this.intent = this.hint = this.hinted = this.replacement = 0;
          break;
        case 'move':
          if (event.newController === seat && event.prevLocation === L.DECK && event.newLocation === L.HAND)
            this.searched = event.code;
          break;
      }
    }
    this.cursor = history.length;
    this.last = history.at(-1);
  }
}

export class FireKingPilot {
  private readonly deck: FireKingDeck;
  private readonly seat?: number;
  private readonly memory = new Memory();
  private decisions = 0;
  private readonly trace: Array<{ turn: number; opcode: number; reason: string; code?: number }> = [];

  constructor(deck: FireKingDeck, seat?: number) {
    this.deck = artworkDeck(deck);
    this.seat = seat;
  }

  status() {
    const variant = this.deck.main.includes(C.megalo) ? 'jurrac' : this.deck.main.includes(C.snakeAsh) ? 'md_comp' :
      this.deck.main.includes(C.pot) ? 'md_nov' : 'pure';
    return { program: 'fireking' as const, turn: Math.max(0, this.memory.turn), variant, decisions: this.decisions,
      trace: this.trace.map(entry => ({ ...entry })) };
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state.prompt) return null;
    const seat = this.seat ?? state.prompt.player ?? 0;
    if (state.prompt.player !== undefined && state.prompt.player !== seat) return null;
    this.memory.observe(state.turn, seat, messages);
    const { announceCards, ...prompt } = state.prompt;
    const result = this.choose(state, { ...artworkView(prompt), announceCards }, seat);
    this.decisions++;
    this.trace.push({ turn: state.turn, opcode: prompt.opcode, reason: result.reason, code: result.code });
    if (this.trace.length > 32) this.trace.shift();
    return result;
  }

  private choose(state: State, p: Prompt, seat: number): Decision {
    const m = this.memory;
    const relative = (c: Card): Card => ({ ...printed[c.code], ...c, controller: c.controller ^ seat });
    const cards = artworkView(publicMonsterView(state.cards, seat)).map(relative);
    const detail = (c: Card): Card => {
      const known = publicSelectionDetails({ ...c, controller: c.controller ^ seat }, cards);
      return { ...printed[c.code], ...known };
    };
    const own = state.turnPlayer === seat;
    const battle = state.phase >= 8 && state.phase <= 128;
    const mine = cards.filter(c => !c.controller);
    const hand = mine.filter(c => c.location === L.HAND);
    const board = mine.filter(c => c.location === L.MZ);
    const field = mine.filter(c => is(c.location, L.MZ, L.SZ));
    const grave = mine.filter(c => c.location === L.GY);
    const foes = cards.filter(c => c.controller && is(c.location, L.MZ, L.SZ));
    const monsters = foes.filter(c => c.location === L.MZ);
    const backrow = foes.filter(c => c.location === L.SZ);
    const enemyGY = cards.filter(c => c.controller && c.location === L.GY);
    const active = (id: number) => field.some(c => c.code === id && live(c));
    // 表侧孤岛即使暂时无效，离场后仍可能在墓地发动。覆盖也不属于圣域能代破的情况。
    const islandUp = field.some(c => c.location === L.SZ && c.code === C.island && ((c.position ?? 1) & 5));
    const access = (id: number) => has(hand, id) || active(id);
    const inDeck = (id: number) => this.deck.main.filter(x => x === id).length >
      mine.filter(c => c.code === id && c.location !== L.DECK).length;
    const chain = [...m.chain.values()];
    const solving = m.chain.get(m.solving);
    const top = solving ?? chain.at(-1);
    const enemy = top?.controller ? top : undefined;
    const threatened = (c: Card) => chain.some(e => e.controller && (e.targets.some(t => same(c, t)) ||
      (!e.targets.length && is(e.code, C.imperm, C.veiler) && c.location === L.MZ &&
        chain.some(a => !a.controller && a.code === c.code && same(c, a)))));
    const desc = artworkDescription(Number(p.description || p.card?.description || 0));
    const described = Math.floor(desc / 16);
    const source = resolvePromptCardCode(p) || (described > 1000 ? described : 0) ||
      m.replacement || solving?.code || m.intent || m.hinted || top?.code || 0;
    if (p.opcode === 15) m.replacement = 0;
    const hint = Number(p.hint) || m.hint;
    const choices = p.choices ?? [];
    const pool = (p.cards ?? []).map(detail);
    const selected = (p.selected ?? []).map(detail);
    const min = p.min ?? 1, max = p.max ?? Math.max(min, 1);
    const value = (value: number, reason: string, code = source): Decision => ({ answer: { value }, reason, code });
    const pick = (indices: number[], reason: string): Decision => ({ answer: { indices }, reason, code: source });
    const cancel = (reason: string): Decision => ({ answer: { cancel: true }, reason, code: source });
    const context = { cards, turnPlayer: Number(!own), phase: state.phase, lp: [state.lp[seat], state.lp[1 - seat]] };
    const removal = (c: Card) => {
      const priority = publicFieldRemovalValue(c, undefined, { ...context,
        mode: is(source, C.dingirsu, C.zeus) ? 'send' : is(source, C.sp, C.punisher) ? 'banish' :
          is(source, C.typhon, C.alpha, C.castel) ? 'return' : 'destroy' });
      return priority > 0 ? priority + Math.min(10, (c.attack ?? 0) / 500) : priority;
    };
    const fireLock = board.some(c => c.code === C.princess && live(c));
    const sanctuaryReady = active(C.sanctuary) && board.filter(c => king(c) && c.level === 8).length >= 2 &&
      this.deck.extra.includes(C.eternity);
    const recover = (c: Card) => {
      if (m.used.has(c.code)) return 0;
      switch (c.code) {
        case C.kirin: return [...grave, ...hand].some(x => king(x) && x.code !== C.kirin) ? 160 : 20;
        case C.megalo: return has(grave, C.astero) ? 90 : 155;
        case C.barong: return 140;
        case C.ponix: return 110;
        case C.ulcanix: return inDeck(C.oldGarunix) ? 135 : 10;
        case C.arvata: return grave.some(king) ? 120 : 0;
        case C.whale: return has(grave, C.princess) ? 145 : 60;
        case C.eternity: return c.overlays?.length && grave.some(king) ? 125 : 0;
        case C.oldGarunix: return monsters.length >= board.length ? 115 : 35;
        case C.flamberge: return grave.filter(x => fire(x) && x.level === 1).length >= 2 ? 130 : 0;
        default: return 0;
      }
    };
    const destroy = (c: Card) => {
      if (c.code === C.island && c.location === L.SZ) return -2000;
      if (threatened(c)) return 600;
      const reward = recover(c);
      if (c.location === L.DECK) return 210 + reward + (c.code === C.kirin && foes.length && reward > 100 ? 40 : 0);
      if (reward >= 90) return reward + (c.location === L.MZ && c.code === C.ponix ? 25 : 0);
      if (boss(c) && live(c)) return -250;
      if (GENERIC_HANDTRAPS.has(c.code)) return -80;
      return 35 + reward - (c.attack ?? 0) / 80;
    };
    const zeusWorth = (host: Card) => zeusGain(cards, host, x =>
      x.code === C.island ? 150 : boss(x) && live(x) ? 130 : 55) >= 60;
    const wipe = (id: number) => {
      const all = is(id, C.astero, C.meteor, C.rose, C.exciton);
      const victims = all ? foes : monsters;
      if (!victims.length) return false;
      const losses = (all ? field : board).filter(c => c.code !== id || is(id, C.rose, C.meteor));
      const cost = losses.reduce((n, c) => n + (recover(c) >= 90 ? 0.15 :
        c.code === C.island ? 2 : boss(c) && live(c) ? 1.8 : 1), 0);
      const gain = victims.reduce((n, c) => n + (publicFieldRemovalValue(c, undefined,
        { cards, mode: 'destroy' }) <= 0 ? 0 : boss(c) ? 1.8 : 1), 0);
      return gain > cost || (gain === cost && victims.length >= 2 && !own);
    };

    const search = (c: Card) => {
      const id = c.code;
      if (source === C.snakeAsh && id === C.poplar && !access(id)) return 320;
      if (source === C.bonfire && id === C.snakeAsh && !access(id)) return 310;
      if (id === C.sanctuary) return access(id) ? 5 : 300;
      if (id === C.island) return islandUp || access(id) || access(C.sanctuary) && inDeck(id) ? 0 : 270;
      if (id === C.skyBurn) return access(id) ? 60 : 245;
      if (id === C.echelon) return !access(id) && grave.some(king) && hand.some(king) ? 235 : 55;
      if (id === C.circle) return grave.some(fire) ? 220 : 105;
      if (id === C.sacred) return has(grave, id) || access(id) ? 70 : 285;
      if (id === C.kirin) return has(hand, id) ? 85 : 260;
      if (id === C.ulcanix) return access(id) ? 80 : 210;
      if (id === C.ponix) return access(id) ? 40 : access(C.sanctuary) ? 175 : 250;
      if (id === C.arvata) return 185;
      if (id === C.chase) return 200;
      if (id === C.temple && islandUp) return 5;
      if (id === C.megalo) return 280;
      return access(id) ? 15 : 100;
    };
    const revive = (c: Card) => {
      if (fireLock && !fire(c)) return -500;
      const bonus = c.location === L.GY ? 35 : 0;
      if (source === C.arvata) return bonus + recover(c) + (c.attack ?? 0) / 50;
      if (c.code === C.ponix && !access(C.sanctuary)) return bonus + 270;
      if (c.code === C.sacred) return bonus + 260;
      if (c.code === C.arvata || c.code === C.rangbali) return bonus + 225;
      if (c.code === C.princess) return bonus + 220;
      if (c.code === C.ulcanix && hand.some(fire)) return bonus + 240;
      if (c.code === C.megalo && source === C.meteor) return 300;
      return bonus + 60 + (c.attack ?? 0) / 25;
    };
    const spend = (c: Card) => {
      if (c.controller) return 500 + Math.max(0, removal(c));
      if (c.code === C.island && c.location === L.SZ) return -2000;
      if (threatened(c)) return 350;
      if (c.code === C.princess && is(source, C.whale, C.phoenix)) return 330;
      if (is(c.code, C.poplar, C.flamberge)) return 200;
      if (c.code === C.sacred && c.location === L.HAND) return 150;
      if (c.location === L.HAND && hand.filter(x => x.code === c.code).length > 1) return 130;
      if (c.location === L.SZ && c.code === C.sanctuary) return -240;
      if (c.location === L.MZ && (c.disabled || c.code === C.ponix)) return 110;
      if (boss(c) || GENERIC_HANDTRAPS.has(c.code) || c.code === C.kirin) return -120;
      return 80 - (c.attack ?? 0) / 60;
    };
    const special = (c: Card) => {
      const id = c.code;
      if (fireLock && !fire(c)) return -500;
      const guard = guardTurnOneExtraSummon(id, state.turn);
      if (guard !== undefined) return guard;
      if (is(id, C.dogoran, C.kurikara, C.alpha)) return 270;
      if (id === C.eternity) return monsters.length >= 2 ? 235 : sanctuaryReady && own ? -60 :
        foes.length ? 158 : -40;
      if (id === C.hope) return sanctuaryReady ? -20 : 155;
      if (id === C.photonLord) return sanctuaryReady ? -20 : active(C.arvata) ? 135 : 160;
      if (id === C.dingirsu) return foes.length ? 190 : -30;
      if (id === C.sanaphond) return !grave.some(king) && enemyGY.length > 2 ? 120 : -50;
      if (id === C.astero) return 195;
      if (is(id, C.meteor, C.rose, C.exciton)) return wipe(id) ? 220 : -100;
      if (is(id, C.whale, C.phoenix) && fireLock) return id === C.whale ? 185 : 175;
      if (id === C.goddess) return monsters.some(boss) ? 210 : -10;
      if (id === C.accesscode) return monsters.length || state.lp[1 - seat] <= 5300 ? 190 : -20;
      if (id === C.zeus) return state.phase === 256 && board.some(x => zeusBase(x) && zeusWorth(x)) ? 165 : -20;
      if (id === C.typhon) return monsters.some(boss) ? 70 : -50;
      if (id === C.doomed) return monsters.length ? 168 : -20;
      if (id === C.princess) return !fireLock && !sanctuaryReady && (grave.some(fire) || board.some(fire)) ? 150 : -40;
      if (id === C.hiita && enemyGY.some(fire)) return 145;
      if (id === C.dharc && enemyGY.some(x => x.attribute === 32)) return 130;
      if (c.location !== L.EXTRA) return 170;
      if (sanctuaryReady || board.length && board.every(boss)) return -80;
      if (is(id, C.sp, C.castel, C.diamond, C.tornado)) return foes.length ? 125 : -20;
      if (is(id, C.legatia, C.vengeance, C.punisher, C.berserker, C.sigma)) return 145;
      if (id === C.starling && !access(C.ponix)) return 135;
      if (id === C.wolf && grave.some(fire)) return 115;
      if (is(id, C.linkuriboh, C.almiraj)) return board.length > 1 && !has(hand, C.kirin) ? 50 : -20;
      return monsters.length && (c.attack ?? 0) >= 2000 ? 55 : -20;
    };
    const effect = (c: Card, n: number) => {
      const id = c.code, gy = c.location === L.GY;
      if (!guardHandTrapPhase(id, own, state.phase, state.phase === 512)) return -200;
      if (guardGenericEffectYn(id, n < 0 ? 0 : id * 16 + n, {
        hasFoeFaceUpMonster: monsters.some(x => !!((x.position ?? 1) & 5)),
        hasFoeAnyCard: !!foes.length, foeGyLength: enemyGY.length,
      }) === false) return -200;
      const responding = !!enemy || !top && !own;
      switch (id) {
        case C.ponix: return 300;
        case C.sacred: return 295;
        case C.sanctuary:
          if (desc === 96) return 310;
          if (c.location === L.SZ && live(c) && n !== 0)
            return monsters.length && (!own || monsters.length >= 2) ? 290 : -50;
          return active(id) && islandUp ? -100 : 285;
        case C.island:
          if (c.location !== L.SZ || !live(c)) return islandUp ? -500 : access(C.sanctuary) ? 130 : 240;
          if (n === 1) return hand.some(x => is(x.code, C.ponix, C.sacred, C.ulcanix)) ? 200 : 80;
          return [...hand, ...board].some(x => destroy(x) > 0) ? 265 : -70;
        case C.ulcanix: return 280;
        case C.kirin:
          if (n === 2) return foes.length ? 250 : -100;
          if (gy || n === 1) return 305;
          if (board.some(x => fire(x) && threatened(x))) return 480;
          if (enemy && is(enemy.code, C.imperm, C.veiler) && board.some(fire)) return 420;
          if (top && !enemy) return -90;
          return [...hand, ...board].some(x => x.code !== id && fire(x) && destroy(x) >= 90) &&
            (own || monsters.length || state.phase === 256) ? 190 : -50;
        case C.arvata: case C.rangbali:
          return gy || c.location === L.HAND ? 230 : responding ? 340 : -150;
        case C.princess:
          return gy || n === 1 ? monsters.length && board.some(fire) ? 320 : -100 : 230;
        case C.eternity:
          if (gy || n === 2) return 280;
          if (n === 1) return backrow.length ? 225 : -200;
          return wipe(id) ? 300 : -200;
        case C.skyBurn:
          if (gy || desc === 96) {
            const protectIsland = islandUp && (field.some(x => x.code === C.island && threatened(x)) ||
              !!enemy && is(enemy.code, C.rose, C.meteor, C.exciton));
            const hostile = !!enemy || !top && !own;
            return protectIsland || hostile && board.some(x => king(x) && boss(x) && recover(x) < 90) ? 250 : -50;
          }
          return foes.length && board.some(x => king(x) && destroy(x) > 0) ? 235 : -100;
        case C.roar: case C.diamond:
          return foes.length && board.some(x => destroy(x) > 0) ? 210 : -50;
        case C.circle:
          if (board.some(threatened)) return 410;
          return board.some(x => fire(x) && destroy(x) >= 90) && grave.some(fire) ? 185 : -40;
        case C.echelon:
          if (gy) return own && (hand.some(king) || active(C.island)) ? 315 : -40;
          return own || active(C.sanctuary) || battle ? 215 : -30;
        case C.astero:
          if (gy || n === 2) return !own && wipe(id) ? 310 : -90;
          return n === 1 ? 330 : 190;
        case C.megalo: return gy || n === 2 ? 305 : n === 1 ? hand.length >= 4 ? 85 : -30 : 170;
        case C.xeno: return 290;
        case C.zeus: return n === 2 || zeusNativeWipe(c, chain, 0, zeusWorth(c)) ? 260 : -200;
        case C.hole: case C.exciton: case C.rose:
          return n === 1 || wipe(id) ? 260 : -200;
        case C.whale: return n === 1 && !foes.length ? -100 : 225;
        case C.hope: return n === 0 && top && !enemy ? -150 : 300;
        case C.photonLord: return n === 1 ? 180 : 345;
        case C.sanaphond: return grave.some(king) ? -90 : 120;
        case C.tornado: return backrow.length ? 215 : -80;
        case C.temple: return (c.location === L.HAND || !live(c)) && islandUp ? -500 : 195;
        case C.snakeAsh: case C.birch:
          if (c.location === L.MZ && (n === 1 || id === C.birch) &&
            !field.some(x => !same(x, c) && spend(x) > 0)) return -110;
          return 230;
        case C.poplar: case C.chase: case C.bonfire: return 240;
        case C.flamberge: case C.vengeance:
          return gy || n > 0 || monsters.length || enemyGY.length || has(grave, C.diabellstar) ? 205 : -60;
        case C.pot: return 350;
        case C.oneForOne: return access(C.ponix) ? 165 : 280;
        case C.nibiru: return monsters.length > board.length || monsters.some(boss) && !board.some(boss) ? 330 : -90;
        case C.veiler: case C.imperm: case C.chalice:
          return enemy?.location === L.MZ ? 365 : monsters.some(x => live(x) && boss(x)) && !top ? 220 : -90;
        case C.ash: case C.ogre: case C.impulse: case C.droll: return top && !enemy ? -200 : 350;
        case C.crow: return enemyGY.length && enemy ? 255 : -100;
        case C.maxx: case C.purulia: case C.fuwalos: return 290;
        case C.drain: case C.stone: return !own && monsters.length > board.length ? 110 : -80;
        case C.almiraj: return gy || board.some(threatened) ? 130 : -90;
        case C.typhon: case C.castel: case C.alpha: return monsters.length ? 180 : -100;
        case C.accesscode: return n === 1 && !foes.length ? -90 : 210;
        case C.dingirsu: return foes.length || desc === 96 ? 195 : -50;
        case C.heatsoul: return state.lp[seat] > 2000 ? 130 : -80;
        default: return printed[id] || this.deck.main.includes(id) ? 160 : -20;
      }
    };
    const defenders = m.combat.defenders(monsters);
    const attack = (c: Card, direct = !!c.direct) => {
      if (m.combat.cancelled(c)) return -300;
      c = m.combat.attacker(c, this.deck.extra.includes(c.code));
      if (!canSafelyAttackTarget(c, defenders, x => x, direct, context)) return -300;
      if (!monsters.length || direct) return (c.attack ?? 0) >= state.lp[1 - seat] ? 900 : 100 + (c.attack ?? 0) / 50;
      return Math.max(...defenders.map(x => publicBattleAttackValue(c, x, context)));
    };
    if (is(p.opcode, 10, 11, 16)) {
      const menu = p.opcode === 11
        ? ['normal', 'special', 'position', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle']
        : ['activate', 'attack', 'main2', 'end'];
      const options = choices.map(choice => {
        const c = choice.card && detail(choice.card);
        const action = p.opcode === 16 ? c ? 'activate' : 'pass' : actions[choice.label] ?? menu[choice.value & 0xffff];
        const d = artworkDescription(Number(choice.descriptionId || choice.card?.description || 0));
        return { choice, c, action, n: c ? indexOfEffect(c.code, d) : -1 };
      });
      if (p.opcode === 10) m.combat.menu(state.turn, monsters, p);
      const ranked = rank(options, ({ c, action, n, choice }) => {
        if (action === 'battle') {
          const damage = board.reduce((v, x) => v + ((x.position ?? 1) & 1 ? x.attack ?? 0 : 0), 0);
          return !monsters.length && damage >= state.lp[1 - seat] ? 1000 : 20;
        }
        if (action === 'main2') return 10;
        if (action === 'end' || action === 'pass') return p.forced ? -5000 : 0;
        if (!c || c.controller) return -1000;
        switch (action) {
          case 'normal':
            return guardNormalSummon(c.code, c.level ?? 0) ?? (c.code === C.ponix ? 275 :
              c.code === C.ulcanix && hand.some(x => fire(x) && !same(x, c)) ? 255 :
              c.code === C.snakeAsh ? 250 : is(c.code, C.arvata, C.rangbali) ? 140 :
              c.code === C.crow ? -100 : fire(c) ? 100 : -50);
          case 'activate': return effect(c, n) + (p.forced && c.forced ? 3000 : 0);
          case 'special': return special(c);
          case 'attack': return attack(c, !!c.direct || choice.label === '直接攻击');
          case 'flip': return 95;
          case 'position': return own && state.turn > 1 && state.phase === 4 && !((c.position ?? 1) & 1) &&
            attack(c) > 0 ? 70 : -80;
          case 'set': return is(c.code, C.skyBurn, C.circle, C.roar, C.imperm, C.drowning, C.chalice,
            C.stone, C.drain, C.impulse) ? 35 : -100;
          default: return -500;
        }
      });
      const required = p.opcode === 10 && m.combat.requiredAttack && ranked[0]?.score < 0
        ? ranked.find(r => r.item.action === 'attack') : undefined;
      const best = (required ?? ranked[0])?.item;
      if (!best || ranked[0].score < 0 && !p.forced && (p.opcode === 16 || p.toBp || p.toM2 || p.toEp))
        return value(p.opcode === 16 ? -1 : p.opcode === 11 ? p.toBp ? 6 : 7 : p.toM2 ? 2 : 3, '过阶段或放弃连锁');
      m.intent = best.c?.code ?? 0;
      m.hint = m.hinted = m.searched = 0;
      m.attacker = best.action === 'attack' && best.c || undefined;
      return value(best.choice.value, best.choice.label || best.action, m.intent);
    }

    if (p.opcode === 12 || p.opcode === 13) {
      const c = p.card ? detail(p.card) : mine.find(x => x.code === source && is(x.location, L.MZ, L.SZ, L.HAND, L.GY))
        ?? { code: source, controller: 0, location: 0, sequence: 0 };
      const n = indexOfEffect(source, desc);
      let yes: boolean;
      if (p.opcode === 13 && is(desc, 30, 31)) yes = !!m.attacker && attack(m.attacker, desc === 31) > 0;
      else if (p.opcode === 13 && desc === C.zeus * 16) yes = state.phase === 256 && board.some(zeusBase);
      else if (p.opcode === 12 && source === C.zeus && desc === 221) yes = true;
      else if (p.opcode === 13 && source === C.sanctuary && n === 0) yes = !islandUp;
      else if (p.opcode === 13 && source === C.ulcanix && n === 0)
        yes = !m.searched || printed[m.searched]?.level === 8;
      else if (p.opcode === 13 && source === C.kirin) yes = foes.some(x => removal(x) > 0);
      else if (p.opcode === 13 && source === C.meteor) yes = true;
      else yes = effect(c, n) > 0;
      if (yes && desc === 96) m.replacement = source;
      else if (yes && p.opcode === 12) m.intent = source;
      return value(Number(yes), yes ? '发动或继续处理效果' : '保留资源');
    }
    if (p.opcode === 14 || p.opcode === 143) {
      const best = rank(choices, x => {
        const d = Number(x.descriptionId || x.card?.description || x.label);
        const id = Math.floor(d / 16), n = d % 16;
        if (id === C.talent) return n === (monsters.some(boss) ? 1 : 0) ? 200 : 0;
        if (id === C.firestorms) return n === 3 ? 250 : 0;
        if (id === C.dingirsu) return n === 1 && foes.length ? 180 : 0;
        if (id === C.photonLord && n === 2) return 150;
        if (id === C.island) return n === 0 ? 190 : 0;
        if (source === C.pot || id === C.pot) return Number(x.label) || n || x.value;
        return 0;
      })[0];
      return value(best?.item.value ?? 0, '选择效果分支');
    }
    if (p.opcode === 19) {
      const code = p.code || p.card?.code || source;
      const stats = printed[code];
      const instance = p.card?.code === code ? p.card : undefined;
      const atk = instance?.attack ?? stats?.attack ?? 0;
      const defense = instance?.defense ?? stats?.defense;
      const strongFaceup = publicBattlePosition({ code, controller: 0, location: 4, attack: atk, defense }, monsters, false) === 1;
      const offensive = strongFaceup || (own && state.turn > 1 && state.phase < 256 &&
        (atk >= 1800 || atk > 0 && !monsters.length));
      const order = offensive ? [1, 4, 8, 2] : [4, 1, 8, 2];
      return value(order.find(v => choices.some(x => x.value === v)) ?? choices[0]?.value ?? 1, '选择表示形式');
    }
    if (p.opcode === 18 || p.opcode === 24) {
      const rows = rank(p.places ?? [], place => {
        if (p.opcode === 24) return Number(place.controller !== seat) * 100 + Number(place.location === L.MZ);
        if (place.location === L.SZ) {
          if (place.sequence === 5 && is(source, C.island, C.sanctuary, C.temple)) return 200;
          return backrow.some(x => x.sequence === 4 - place.sequence && (x.position ?? 8) & 10) ? -30 : 10;
        }
        if (source === C.sigma && place.sequence >= 5) return 300;
        if (board.some(x => x.code === C.wolf && x.sequence >= 5 && place.sequence === 2 * x.sequence - 9)) return 170;
        return 10 - Math.abs(2 - place.sequence);
      });
      return pick(rows.slice(0, p.count || 1).map(x => x.index), '选择连接端或安全魔陷列');
    }
    if (p.opcode === 22) {
      let left = p.count ?? 0;
      const counts = pool.map(x => {
        const count = Math.min(left, x.available ?? 0);
        left -= count;
        return count;
      });
      return { answer: { counts }, reason: '移除指示物' };
    }
    if (p.opcode === 132) return value(2, '猜拳');
    if (p.opcode === 142) return value(p.announceCards?.[0]?.code ?? C.ponix, '宣言卡名');
    if (is(p.opcode, 140, 141)) return pick(rank(choices, x => Number(x.value === (p.opcode === 141 ? 4 : 0x200)))
      .slice(0, p.count || 1).map(x => x.index), '宣言炎属性或鸟兽族');
    if (p.opcode === 23) {
      const indices = solveSelectSum({ ...p, cards: pool, mandatory: p.mandatory?.map(detail) }, spend);
      if (indices) return pick(indices, '满足同调等级与必选素材');
    }
    if (p.opcode === 20) {
      const indices = solveWeightedTribute(pool, min, max, spend);
      if (indices) return pick(indices, '优先解放对方或低损失素材');
    }
    if (is(p.opcode, 21, 25)) return pick(rank(pool, search).map(x => x.index), '排列连锁或卡组顺序');

    // 战斗阶段仍可能收到二速效果的选卡。仅攻击宣言紧随的单目标提示走战斗评分。
    if (p.opcode === 15 && (hint === 549 || m.attacker && !source || m.attacker?.code === source && !p.code && !p.card) &&
      isBattleAttackTargetPrompt(own, battle, chain.length, min, max, pool)) {
      const attacker = m.attacker ?? board.find(c => (c.position ?? 1) & 1);
      if (attacker) {
        const body = m.combat.attacker(attacker, this.deck.extra.includes(attacker.code));
        const targets = rank(pool, c => publicBattleAttackValue(body, c, context));
        if (targets[0].score <= 0 && p.cancelable && m.combat.cancel(attacker)) return cancel('取消不利攻击');
        return pick([targets[0].index], '优先安全战斗伤害');
      }
    }
    if (source === C.skyBurn && (p.opcode === 26 || min >= 2 && pool.some(c => c.controller) && pool.some(c => !c.controller))) {
      const ours = rank(pool, c => !c.controller ? destroy(c) : -Infinity).filter(r => !r.item.controller);
      const theirs = rank(pool, c => c.controller ? removal(c) : -Infinity).filter(r => r.item.controller);
      if (p.opcode === 26) {
        const balance = selected.reduce((v, x) => v + (x.controller ? -1 : 1), 0);
        if (p.finishable && !balance && (shouldStopPairedUnselect(selected, pool, boss) ||
          !(ours[0]?.score > 0 && theirs[0]?.score > 0))) return cancel('等量破坏已配对，保留终场');
        const next = balance > 0 ? theirs[0] : ours[0] ?? theirs[0];
        if (next) return pick([next.index], '神天烧逐张配对');
      } else {
        const pairs: number[] = [];
        for (let i = 0; i < Math.min(ours.length, theirs.length, Math.floor(max / 2)); i++) {
          if (pairs.length >= min && (ours[i].score <= 0 || theirs[i].score <= 0)) break;
          pairs.push(ours[i].index, theirs[i].index);
        }
        if (pairs.length >= min) return pick(pairs, '神天烧等量破坏');
      }
    }

    const materials = is(hint, 511, 512, 513, 533) || p.opcode === 26 && source !== C.megalo ||
      pool.every(x => !x.controller && x.location === L.MZ) && this.deck.extra.includes(source) &&
        !is(source, C.princess, C.whale, C.starling, C.punisher, C.diamond, C.sp, C.accesscode);
    const score = (c: Card) => {
      if (hint === 519 || c.location & L.OVERLAY) return c.code === C.sacred ? 200 : spend(c);
      if (source === C.zeus && c.location === L.MZ) return zeusMaterial(c);
      if (source === C.sacred && !c.controller) return destroy(c);
      // 结袭按墓地、手卡、卡组顺序询问，原核逐次排除重复种族。
      // 先凑双八星，第三只留给结束阶段的破坏遗言。
      if (source === C.echelon && hint === 509) return (c.level === 8 ? 300 : 0) + recover(c);
      if (source === C.megalo && is(c.location, L.DECK, L.EXTRA))
        return c.code === C.astero ? 400 : 10;
      if (source === C.astero && c.location === L.GY) return c.code === C.astero ? -100 : 130;
      if (source === C.astero && c.location === L.EXTRA) return c.code === C.meteor ? 350 : 0;
      if (source === C.sanctuary && c.location === L.EXTRA) return c.code === C.eternity ? 400 : special(c);
      if (source === C.sanctuary && hint !== 513 && p.opcode !== 26 && c.location !== L.DECK &&
        (hint || pool.some(x => x.location === L.HAND))) return destroy(c);
      if (source === C.wolf) return is(c.code, C.ash, C.kirin) ? 300 : search(c);
      if (source === C.phoenix && c.location === L.GY) return c.attack ?? 0;
      if (source === C.accesscode && c.location === L.GY) return hint === 503 ? spend(c) : (c.link ?? 0) * 100;
      if (source === C.poplar && c.location === L.GY || source === C.temple && c.location !== L.SZ)
        return c.code === C.diabellstar ? 300 : c.code === C.flamberge ? 200 : 80;
      if (source === C.snakeAsh && hint === 509) return c.code === C.flamberge ? 300 : revive(c);
      if (source === C.xeno && c.location === L.HAND) return c.code === C.megalo ? 450 : destroy(c);
      if (source === C.kirin && (hint === 509 || pool.some(x => x.location === L.GY))) return revive(c);
      if (source === C.eternity && c.location === L.GY && !c.controller) return revive(c);
      if (source === C.circle && c.location === L.GY) return revive(c);
      if (hint === 509 || is(source, C.reborn, C.rising, C.hiita, C.dharc, C.meteor) && c.location === L.GY ||
        is(source, C.princess, C.whale, C.arvata) && c.location === L.GY && hint !== 503) return revive(c);
      if (c.controller) {
        if (c.location === L.GY) return 300 + publicGraveRemovalValue(c, context);
        if (is(source, C.imperm, C.veiler, C.chalice))
          return (enemy && same(enemy, c) ? 500 : 0) + publicNegationTargetValue(c, context);
        return 700 + removal(c);
      }
      if (c.location === L.DECK || hint === 506) return search(c);
      if (materials || is(hint, 500, 501, 503, 504) || is(source, C.snakeAsh, C.birch, C.oneForOne, C.doomed))
        return spend(c);
      if (hint === 502 || is(source, C.island, C.kirin, C.ulcanix, C.arvata, C.rangbali, C.circle,
        C.princess, C.roar, C.diamond, C.skyBurn, C.firestorms)) return destroy(c);
      if (source === C.sp && c.code === C.sp) return 240;
      if (source === C.starling && c.location === L.MZ) return c.attack ?? 0;
      return spend(c);
    };
    const rows = rank(pool, score);
    if (p.opcode === 26 && p.finishable) return cancel('素材数量已满足');
    if (p.cancelable && (hint === 575 || !rows.length || rows[0].score < 0 && p.opcode !== 26))
      return cancel('展开完整候选或避免无收益消耗');
    const multiple = (source === C.eternity && pool.every(x => x.location === L.GY)) ||
      (is(source, C.zealantis, C.skyBurn) && pool.every(x => x.controller));
    const count = p.opcode === 26 ? 1 : multiple ? Math.max(min, Math.min(max, rows.filter(x => x.score > 0).length)) :
      Math.max(min, Number(max > 0 && rows[0]?.score > 0));
    const chosen = rows.slice(0, count);
    if (chosen[0]?.item.location === L.DECK && source === C.ulcanix) m.searched = chosen[0].item.code;
    return pick(chosen.map(r => r.index), materials ? '优先低损失素材' : '按效果来源与区域选择合法目标');
  }
}
