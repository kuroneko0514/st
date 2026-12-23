import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, SHARED_LOC as L, canSafelyAttackTarget, guardNormalSummon,
  guardHandTrapPhase, guardGenericEffectYn, isBattleAttackTargetPrompt, parseNativeMessages,
  resolvePromptCardCode, solveSelectSum, solveWeightedTribute,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const CRYSTRON_CARDS = {
  knuckle: 146746, // 机关重联 愤怒钩舌
  sulfefnir: 3422200, // 水晶机巧-柠晶龙
  recycler: 4334811, // 废铁回收员
  zalen: 4891376, // 锁缚龙 锁镰
  photon: 8165596, // No.90 银河眼光子卿
  jet: 9742784, // 喷气同调士
  imperm: 10045474, // 无限泡影
  infinity: 10443957, // 电子龙·无限
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  luin: 12496261, // 龙骑兵团骑士-祭杖龙骑士
  penguin: 12975671, // 第一只企鹅
  quarion: 13455674, // 水晶机巧-中枢大蛇
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  legatia: 15982593, // 骑士皇 雷加蒂娅
  sarcophagus: 16528181, // 王之棺
  citree: 20050865, // 水晶机巧-矩阵黄晶
  genius: 22423493, // 机壳守护神 路径灵
  maxx: 23434538, // 增殖的G
  droplet: 24299458, // 禁忌的一滴
  river: 24701066, // 无限起动 大河式风击龙
  urgent: 25274141, // 紧急行车时间表
  sulfador: 25865565, // 水晶机巧-柠晶救龙
  liebe: 26096328, // 超重型炮塔列车 破天巨爱
  tidal: 26400609, // 瀑征龙-潮龙
  ripper: 27420823, // K9-17号 “撕裂者”
  jokul: 28642461, // K9-66a号 霜妖
  thystvern: 29838323, // 水晶机巧-紫晶龙
  inclusion: 31552317, // 水晶机巧包体
  dragster: 33158448, // 方程式运动员 电光赛道名将
  accel: 37675907, // 加速同调士
  launcher: 38354018, // 超重型炮塔列车 冲天火箭炮
  quandax: 39964797, // 水晶机巧-量子刚玉白晶
  platinum: 40216089, // 白金零件
  samurai: 40509732, // 鬼动武者
  vallon: 40673853, // 超念铳士 瓦隆
  knight: 41739381, // 机械驱动的骑士
  chanbara: 42110604, // 高速疾行机人 比剑骑手
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  convex: 43471513, // 钢卷尺骑士
  babel: 45116390, // 重装骑士 通天双层列车
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  eleskeletus: 47736165, // 水晶机巧-圣天骸晶
  noroi: 47960073, // K9-04号 咒
  dora: 49032236, // No.81 超重型炮塔列车 优越多拉炮
  formula: 50091196, // 方程式同调士
  bullet: 52481437, // 弹丸特急 子弹快车
  trishula: 52687916, // 冰结界之龙 三叉龙
  exceptional: 52782439, // 特别行车时间表
  release: 53792930, // K9-EX强制解除
  cluster: 53829527, // 水晶机巧晶簇
  lantern: 55031170, // K9-66b号 灯鬼
  rosenix: 55326322, // 水晶机巧-红晶雀
  prasiortle: 56049970, // 水晶机巧-绿晶龟
  gustav: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  nova: 58069384, // 电子龙·新星
  ogre: 59438930, // 幽鬼兔
  zero: 61775475, // 次世代兵器 还零
  prism: 65400671, // 水晶机巧-继承玻纤·棱镜
  fighter: 66122213, // 地狱俯冲轰炸机
  georgius: 70522875, // 龙骑兵团支配者-乔治
  vampire: 73082255, // 真血公 吸血鬼
  switchyard: 76136345, // 回转调车
  robo: 77856460, // 海中战型援助机器人
  trident: 80159717, // 龙骑兵团骑士-三叉龙骑士
  caseK9: 80181649, // “K9案件”
  traveler: 81101309, // 夜光列车 蓝色旅人列车
  burial: 81439173, // 愚蠢的埋葬
  burialAlt: 81439174, // 愚蠢的埋葬
  smiger: 83443619, // 水晶机巧-烟晶虎
  night: 84797028, // 机械驱动之夜
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  areadbhair: 88234821, // 龙骑兵团骑士-毒枪龙骑士
  werewolf: 90303227, // K9-EX “狼人”
  lupis: 91025875, // K9-ØØ号 野狼
  izuna: 92248362, // K9-17号 饭纲
  rocket: 92359409, // 超重型炮塔列车 古斯塔夫火箭大炮
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  crown: 98829635, // 禁忌的圣冠
  tristaros: 99471856, // 水晶机巧-三位玉晶
  rion: 66938505, // 水晶机巧-胶子黑晶
  quan: 93665266, // 水晶机巧-量子白晶
  sp: 29301450, // S：P小夜骑士
  baronne: 84815190, // 鲜花女男爵
  bihamut: 89907227, // 白斗气双头神龙
  gear: 28912357, // 齿轮齿巨人 X
} as const;
const C = CRYSTRON_CARDS;

export interface CrystronDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

interface Card extends GuardrailCard {
  race?: number;
  status?: number;
  description?: number | string;
  parameter?: number;
  tribute?: number;
  available?: number;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { value: number; label: string; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  cards?: Card[];
  card?: Card;
  mandatory?: Card[];
  selected?: Card[];
  choices?: Choice[];
  places?: Pick<Card, 'controller' | 'location' | 'sequence'>[];
  hint?: number | string;
  target?: number;
  mode?: number;
  count?: number;
  forced?: boolean;
  announceCards?: readonly Card[];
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
const small = [C.smiger, C.thystvern, C.rosenix, C.prasiortle] as number[];
const tuners = [C.tristaros, C.citree, C.quan, C.rion] as number[];
const crystrons = [...small, ...tuners, C.sulfador, C.sulfefnir, C.inclusion, C.cluster,
  C.eleskeletus, C.quarion, C.quandax, C.prism];
const k9 = [C.jokul, C.lantern, C.izuna, C.lupis, C.noroi] as number[];
const bosses = new Set<number>([C.infinity, C.regulus, C.photon, C.ripper, C.dragster, C.rocket,
  C.dora, C.baronne, C.sp, C.werewolf, C.zero, C.areadbhair, C.zalen]);
const machines = new Set<number>([
  C.knuckle, C.sulfefnir, C.recycler, C.jet, C.infinity, C.regulus, C.quarion, C.legatia,
  C.citree, C.genius, C.river, C.sulfador, C.liebe, C.thystvern, C.dragster, C.accel,
  C.launcher, C.quandax, C.platinum, C.samurai, C.knight, C.chanbara, C.convex, C.babel,
  C.eleskeletus, C.noroi, C.dora, C.formula, C.bullet, C.rosenix, C.prasiortle, C.gustav,
  C.nova, C.zero, C.prism, C.fighter, C.robo, C.traveler, C.smiger, C.rocket,
  C.tristaros, C.gear, C.rion, C.quan,
]);
const synchros = new Set<number>([
  C.zalen, C.luin, C.quarion, C.legatia, C.dragster, C.accel, C.quandax, C.samurai,
  C.chanbara, C.eleskeletus, C.formula, C.trishula, C.zero, C.fighter, C.trident, C.areadbhair,
  C.baronne, C.bihamut,
]);
const water = new Set<number>([
  C.sulfefnir, C.penguin, C.quarion, C.citree, C.sulfador, C.tidal, C.thystvern, C.quandax,
  C.eleskeletus, C.trishula, C.rosenix, C.prasiortle, C.prism, C.robo, C.smiger, C.tristaros,
  C.bihamut, C.quan, C.rion,
]);
const levels = new Map<number, number>([
  [C.sulfefnir, 5],
  [C.recycler, 3],
  [C.zalen, 7],
  [C.jet, 1],
  [C.regulus, 8],
  [C.luin, 6],
  [C.penguin, 1],
  [C.quarion, 9],
  [C.ash, 3],
  [C.legatia, 12],
  [C.citree, 2],
  [C.maxx, 2],
  [C.sulfador, 5],
  [C.tidal, 7],
  [C.jokul, 5],
  [C.thystvern, 3],
  [C.dragster, 7],
  [C.accel, 5],
  [C.quandax, 4],
  [C.samurai, 7],
  [C.chanbara, 5],
  [C.fuwalos, 4],
  [C.convex, 4],
  [C.babel, 10],
  [C.hapi, 8],
  [C.eleskeletus, 7],
  [C.noroi, 5],
  [C.formula, 2],
  [C.bullet, 10],
  [C.trishula, 9],
  [C.lantern, 5],
  [C.rosenix, 4],
  [C.prasiortle, 2],
  [C.ogre, 3],
  [C.zero, 10],
  [C.fighter, 7],
  [C.trident, 7],
  [C.traveler, 10],
  [C.smiger, 3],
  [C.imsety, 8],
  [C.areadbhair, 10],
  [C.lupis, 5],
  [C.izuna, 5],
  [C.droll, 1],
  [C.tristaros, 2],
  [C.rion, 3], [C.quan, 1], [C.baronne, 10], [C.bihamut, 10],
]);
const level = (c: Card) => c.level || levels.get(c.code) || 0;
const oneOf = (id: number, ...ids: number[]) => ids.includes(id);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const priority = (code: number, ...ids: number[]) => {
  const index = ids.indexOf(code);
  return index < 0 ? 0 : (ids.length - index) * 10;
};
const face = (c: Card) => !((c.position ?? 1) & 10);
const field = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const effectIndex = (id: number, desc: number) => Math.floor(desc / 16) === id ? desc % 16 : -1;

type Link = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & { negated?: boolean };
const emptyLocks = () => ({ machineExtra: false, machineSynchro: false, waterExtra: false });

export class CrystronPilot {
  private readonly deck: CrystronDeck;
  private readonly variant: 'pure' | 'horus' | 'trains' | 'k9';
  private turn = -1;
  private decisions = 0;
  private cursor = 0;
  private lastRaw = '';
  private chain = new Map<number, Link>();
  private solving = 0;
  private locks = emptyLocks();
  private intent = 0;
  private attacker?: Card;
  private readonly trace: Array<{ turn: number; opcode: number; code?: number; reason: string }> = [];

  constructor(deck: CrystronDeck, private readonly seat?: 0 | 1) {
    this.deck = artworkDeck(deck);
    const main = this.deck.main;
    this.variant = main.includes(C.imsety) || main.includes(C.sarcophagus) ? 'horus'
      : main.some(id => k9.includes(id)) ? 'k9'
      : main.includes(C.traveler) || main.includes(C.urgent) ? 'trains' : 'pure';
  }

  status() {
    return { program: 'crystron' as const, variant: this.variant, decisions: this.decisions,
      turn: Math.max(0, this.turn), locks: { ...this.locks }, trace: this.trace.map(t => ({ ...t })) };
  }

  private reset() {
    this.chain.clear();
    this.solving = this.intent = 0;
    this.locks = emptyLocks();
    this.attacker = undefined;
  }

  private resolve(link?: Link) {
    if (!link || link.negated || link.controller !== 0) return;
    const { code, location, desc } = link;
    const n = effectIndex(code, desc);
    // 墓地检索与场上拉调整共用次数，但只有后者限制额外。
    if (small.includes(code) && location === L.MZ && n !== 1) this.locks.machineSynchro = true;
    if ((code === C.sulfador && location !== L.MZ && n !== 1) ||
        (oneOf(code, C.tristaros, C.traveler) && (location === L.GY || n === 1)))
      this.locks.machineExtra = true;
    if (code === C.penguin && location === L.MZ) this.locks.waterExtra = true;
  }

  private observe(messages: readonly NativeMessage[], seat: number) {
    // 宿主通常传累计记录，也接受单次新增的一段消息。
    const start = this.cursor && messages[this.cursor - 1]?.raw === this.lastRaw ? this.cursor : 0;
    this.cursor = messages.length;
    this.lastRaw = messages.at(-1)?.raw ?? '';
    let hint = 0;
    for (const msg of messages.slice(start)) {
      if (msg.opcode === 2) {
        if (![14, 22].includes(msg.raw.length) || msg.raw.slice(2, 4) !== '03' ||
            parseInt(msg.raw.slice(4, 6), 16) !== seat) continue;
        hint = parseInt(msg.raw.slice(6, 14).match(/../g)!.reverse().join(''), 16);
        continue;
      }
      for (const e of parseNativeMessages([msg])) {
        switch (e.kind) {
          case 'new_turn': this.reset(); hint = 0; break;
          case 'chaining':
            this.chain.set(e.chainIndex, { ...e, controller: e.controller ^ seat });
            this.attacker = undefined;
            this.intent = hint = 0;
            break;
          case 'chain_solving': this.solving = e.chainIndex; hint = 0; break;
          case 'chain_negated': {
            const link = this.chain.get(e.chainIndex);
            if (link) link.negated = true;
            break;
          }
          case 'chain_solved':
            this.resolve(this.chain.get(e.chainIndex || this.solving));
            this.chain.delete(e.chainIndex || this.solving);
            this.solving = hint = 0;
            break;
          case 'chain_end':
            this.chain.clear();
            this.solving = this.intent = hint = 0;
            break;
        }
      }
    }
    return hint;
  }

  private extraValue(id: number, targets: number, own: boolean, turn: number) {
    const machine = machines.has(id);
    if ((this.locks.machineExtra && !machine) ||
        (this.locks.machineSynchro && !(machine && synchros.has(id))) ||
        (this.locks.waterExtra && !water.has(id))) return -500;
    switch (id) {
      case C.quarion: return targets ? 275 : -20;
      case C.trishula: return targets || !own ? 245 : 50;
      case C.baronne: case C.photon: case C.infinity: return 260;
      case C.vampire: case C.zalen: case C.georgius: case C.areadbhair: return 227;
      case C.sp: return targets ? 236 : 155;
      case C.nova: return this.deck.extra.includes(C.infinity) ? 231 : 130;
      case C.ripper: return 226;
      case C.vallon: return targets ? 202 : 130;
      case C.river: return 155;
      case C.gear: return 158;
      case C.rocket: return 213;
      case C.gustav: return 194;
      case C.launcher: return 191;
      case C.dora: return 165;
      case C.liebe: return turn > 1 && own ? 187 : -10;
      case C.eleskeletus: return own ? 171 : 182;
      case C.dragster: return own ? 161 : 195;
      case C.samurai: return turn > 1 && targets ? 168 : 80;
      case C.bihamut: case C.zero: case C.legatia: return 208;
      case C.prism: return 145;
      case C.knight: return 55;
      case C.robo: case C.typhon: return targets ? 75 : -10;
      case C.chanbara: return own && turn > 1 ? 112 : -10;
      case C.accel: case C.formula: case C.quandax: return 118;
      case C.knuckle: case C.genius: case C.platinum: return 70;
      default: return 100;
    }
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state.prompt) return null;
    const seat = this.seat ?? state.prompt.player ?? 0;
    if (state.prompt.player !== undefined && state.prompt.player !== seat) return null;
    if (state.turn !== this.turn) {
      this.reset();
      this.turn = state.turn;
    }
    const s = artworkView(state);
    const p = s.prompt!;
    const op = p.opcode;
    const observed = messages ? this.observe(messages, seat) : 0;
    const hint = Number(p.hint) || observed;
    const own = s.turnPlayer === seat;
    const battle = s.phase >= 8 && s.phase <= 128;
    const cards = s.cards.map(c => ({ ...c, controller: c.controller ^ seat }));
    const enrich = (c: Card): Card => {
      const controller = c.controller ^ seat;
      const visible = cards.find(x => x.controller === controller && x.location === c.location &&
        x.sequence === c.sequence && (!c.code || c.code === x.code));
      return { ...visible, ...c, controller, code: c.code || visible?.code || 0 };
    };
    const pool = (p.cards ?? []).map(enrich);
    const mine = cards.filter(c => !c.controller);
    const hand = mine.filter(c => c.location === L.HAND);
    const grave = mine.filter(c => c.location === L.GY);
    const board = mine.filter(c => c.location === L.MZ && face(c));
    const foes = cards.filter(c => c.controller && field(c));
    const monsters = foes.filter(c => c.location === L.MZ);
    const foeGy = cards.filter(c => c.controller && c.location === L.GY);
    const top = [...this.chain.values()].at(-1);
    const actor = this.chain.get(this.solving);
    const source = resolvePromptCardCode(p) || (p.description && p.description >= 0x10000
      ? Math.floor(p.description / 16) : 0) || actor?.code || this.intent || top?.code || 0;
    const result = (answer: NativeAnswer, reason: string, code = source): Decision => {
      this.decisions++;
      this.trace.push({ turn: s.turn, opcode: op, reason, code });
      if (this.trace.length > 32) this.trace.shift();
      return { answer, reason, code };
    };
    const choices = p.choices ?? [];
    const extra = (id: number) => this.extraValue(id,
      (id === C.quarion ? monsters.length : foes.length) +
      (oneOf(id, C.quarion, C.trishula, C.sp) ? foeGy.filter(c => !c.type || c.type & 1).length : 0),
      own, s.turn);
    const safe = (c: Card) => canSafelyAttackTarget(c, monsters, x => x, !!c.direct, { cards });
    const mainOrBattle = battle || s.phase === 4 || s.phase === 256;
    const response = top ? top.controller === 1 : !own;
    const active = (id: number) => mine.some(x => x.code === id && field(x) && face(x));
    const effect = (c: Card, desc: number): number => {
      const id = c.code, n = effectIndex(id, desc);
      const mz = c.location === L.MZ, gy = c.location === L.GY;
      if (guardGenericEffectYn(id, desc, { hasFoeFaceUpMonster: monsters.some(face),
        hasFoeAnyCard: !!foes.length, foeGyLength: foeGy.length }) === false) return -50;
      if (GENERIC_HANDTRAPS.has(id)) {
        if (!guardHandTrapPhase(id, own, s.phase, s.phase === 512)) return -50;
        if (oneOf(id, C.ash, C.ogre) && top?.controller === 0) return -50;
        if (id === C.imperm && !monsters.some(face)) return -50;
        return 235;
      }
      if (small.includes(id)) return gy || n === 1 ? 190 : 89;
      if (k9.includes(id)) return id === C.noroi && mz && n === 2 ? -5 : 222;
      switch (id) {
        case C.tristaros: return gy || n === 1 ? 120 : top?.controller !== 0 ? 255 : -10;
        case C.citree: case C.rion: case C.quan: case C.quandax:
          return gy || (!own && mainOrBattle) ? 205 : -10;
        case C.sulfador: return mz || n === 1 ? 253 : 125;
        case C.sulfefnir: return n === 1 ? 250 : 181;
        case C.inclusion: return gy ? 148 : 215;
        case C.eleskeletus: return 240;
        case C.cluster: return foes.some(face) ? 218 : -10;
        case C.quarion: return gy || monsters.length || foeGy.length ? 268 : -10;
        case C.infinity: case C.baronne:
          if (op === 16 || top) return top?.controller === 0 ? -10 : 249;
          return (id === C.infinity ? monsters.some(x => (x.position ?? 1) & 1) : foes.length) ? 230 : -10;
        case C.regulus: return mz && !response ? -10 : 211;
        case C.droplet: case C.crown: case C.vallon: return monsters.some(face) ? 210 : -10;
        case C.sp: case C.typhon: return foes.length || id === C.sp && foeGy.length ? 214 : -10;
        case C.imsety: case C.hapi: case C.caseK9: return 232;
        case C.sarcophagus:
          if (c.location === L.SZ && face(c) && !battle &&
              [C.imsety, C.hapi].every(x => has(grave, x) || has(board, x))) return -10;
          return 221;
        case C.ripper: case C.photon: case C.vampire: case C.werewolf: return 245;
        case C.release: return gy || foes.length ? 209 : -10;
        case C.recycler: case C.burial: case C.tidal: return 193;
        case C.traveler: return gy ? 132 : 210;
        case C.urgent: case C.exceptional: case C.switchyard: case C.bullet: case C.convex: return 192;
        case C.gustav: return 280;
        case C.launcher: return op === 11 && mz && !foes.some(x => x.location === L.SZ) ? -10 : 220;
        case C.gear: case C.river: case C.liebe: case C.rocket: return 208;
        case C.fighter: return gy || monsters.length && monsters.length >= board.length ? 170 : -10;
        case C.penguin: return 115;
        case C.prism: return 196;
        case C.genius: return n === 0 && !foes.some(face) ? -10 : 140;
        case C.dora: return top?.controller === 1 ? 180 : -10;
        case C.jet: case C.knight: case C.night: return 137;
        default: return op === 11 && !Object.values<number>(C).includes(id) ? -5 : 150;
      }
    };


    if (op === 10 || op === 11 || op === 16) {
      this.attacker = undefined;
      const ranked = choices.map(choice => {
        const c = choice.card && enrich(choice.card);
        const cmd = choice.value & 0xffff;
        const id = c?.code ?? 0;
        const attack = op === 10 && cmd === 1;
        const score = () => {
          if (!c) {
            if (op === 16) return p.forced ? -1000 : 0;
            if (op === 10) return cmd === 2 ? 5 : 1;
            return cmd === 6 ? 8 : cmd === 7 ? 1 : -900;
          }
          if (c.controller) return -600;
          if (op === 16 || cmd === (op === 11 ? 5 : 0)) {
            const forced = p.forced && c.forced ? 1000 : 0;
            return forced + effect(c, Number(choice.card?.description) || choice.descriptionId || 0);
          }
          if (attack) {
            if (id === C.bullet && mine.filter(x => field(x) && !bosses.has(x.code)).length < 3) return -10;
            return safe(c) ? 80 + (c.attack ?? 0) / 100 : -50;
          }
          if (cmd === 0) {
            const freeNormal = id === C.babel || k9.includes(id) && id !== C.lupis;
            const guard = guardNormalSummon(id, level(c), freeNormal);
            if (guard !== undefined) return guard;
            if (id === C.recycler) return 204;
            if (freeNormal) return 201;
            if (small.includes(id)) return 150;
            return tuners.includes(id) ? 142 : 74;
          }
          if (cmd === 1) {
            if (c.location === L.EXTRA) {
              // 避免用仅剩的终端或加速调整做低收益连接，保留对方回合的干扰。
              const spare = board.filter(x => !bosses.has(x.code) && !tuners.includes(x.code));
              if (board.length && oneOf(id, C.knight, C.knuckle, C.platinum, C.genius, C.prism) &&
                  spare.length < (id === C.knight ? 1 : 2)) return -20;
              if (id === C.liebe && has(board, C.rocket) && (s.lp[seat ^ 1] ?? 8000) > 6000) return -20;
              return extra(id);
            }
            if (oneOf(id, C.imsety, C.hapi, C.penguin)) return 229;
            return 176;
          }
          if (cmd === 2) return own && s.turn > 1 && s.phase === 4 &&
            !((c.position ?? 1) & 1) && safe(c) ? 46 : -10;
          if (cmd === 4 && oneOf(id, C.cluster, C.imperm, C.droplet, C.crown, C.release)) return 40;
          return -10;
        };
        return { choice, c, attack, score: score() };
      }).sort((a, b) => b.score - a.score);
      const best = ranked[0];
      if (best?.c) {
        this.intent = best.c.code;
        if (best.attack) this.attacker = best.c;
      } else if (op !== 16) this.intent = 0;
      return result({ value: best?.choice.value ?? (op === 16 ? -1 : op === 11 ? 7 : 3) },
        best?.choice.label || '过阶段', best?.c?.code ?? 0);
    }
    if (op === 12 || op === 13) {
      const c = p.card ? enrich(p.card) : mine.find(x => x.code === source) ??
        { code: source, controller: 0, location: 0, sequence: 0 };
      const yes = effect(c, p.description ?? 0) > 0;
      if (yes && source) this.intent = source;
      return result({ value: Number(yes) }, yes ? '发动可选效果' : '保留资源');
    }
    if (op === 18 || op === 24) {
      const places = (p.places ?? []).map((x, i) => ({ i, score:
        ((x.controller ^ seat) === Number(op === 24) ? 20 : 0) +
        (x.location === L.MZ && x.sequence >= 5 ? -5 : 0) -
        (x.location === L.SZ && foes.some(f => f.location === L.SZ && f.sequence === 4 - x.sequence) ? 8 : 0) }));
      return result({ indices: places.sort((a,b) => b.score - a.score)
        .slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) }, '选择可用区域');
    }
    if (op === 19 || op === 14 || op === 143 || op === 132) {
      const order = op === 19 ? (own && s.turn > 1 && s.phase < 256 ? [1,4,8,2] : [4,1,8,2])
        : op === 132 ? [2,1,3] : [];
      const preferred = order.find(v => choices.some(x => x.value === v));
      const option = source === C.zalen && top?.controller === 0 ? choices[1] : choices[0];
      return result({ value: preferred ?? option?.value ?? 0 }, '选择效果或表示形式');
    }
    if (op === 140 || op === 141) {
      const preferred = op === 140 ? 32 : 2;
      return result({ indices: choices.map((x, i) => ({ i, match: Number(x.value === preferred) }))
        .sort((a,b) => b.match - a.match).slice(0, p.count ?? 1).map(x => x.i) }, '宣言机械族或水属性');
    }
    if (op === 142) return result({ value: state.prompt.announceCards?.[0]?.code ?? C.ash }, '宣言卡名');
    if (op === 22) {
      let left = p.count ?? 0;
      return result({ counts: pool.map(c => {
        const n = Math.min(left, c.available ?? 0);
        left -= n;
        return n;
      }) }, '支付指示物');
    }

    const min = p.min ?? 1, max = p.max ?? min;
    const selected = (p.selected ?? []).map(enrich);
    const attackTarget = op === 15 && (this.attacker || hint === 549) &&
      isBattleAttackTargetPrompt(own, battle, this.chain.size, min, max, pool);
    const dump = (id: number) => {
      if (has(grave, id) || has(selected, id)) return -20;
      const discard = hand.some(x => x.code !== C.sulfefnir && crystrons.includes(x.code));
      if (id === C.sulfefnir && discard && !has(hand, id)) return 160;
      if (id === C.sulfador && mine.some(x => field(x) && crystrons.includes(x.code)) &&
          !has(hand, id) && source !== C.sulfador) return 150;
      return priority(id, C.smiger, C.thystvern, C.sulfefnir, C.sulfador, C.tristaros,
        C.inclusion, C.prasiortle, C.rosenix, C.traveler, C.bullet, C.jet);
    };
    const cost = (c: Card) => {
      if (field(c) && bosses.has(c.code)) return -400;
      if (c.location === L.MZ && c.code === C.tristaros) return -150;
      return priority(c.code, C.smiger, C.sulfefnir, C.sulfador, C.thystvern, C.tristaros,
        C.traveler, C.jet, C.rosenix, C.prasiortle, C.bullet, C.inclusion, C.hapi) -
        (GENERIC_HANDTRAPS.has(c.code) ? 50 : 0);
    };
    const search = (id: number) => {
      if (source === C.smiger) return id === C.cluster ?
        (has(hand, C.inclusion) || mine.some(c => field(c) && c.code === C.inclusion) ||
          board.length > 0 ? 150 : 70) : 100;
      if (k9.includes(id)) {
        if (source === C.izuna) return priority(id, C.lupis, C.noroi, C.jokul);
        if (grave.some(x => k9.includes(x.code))) return priority(id, C.lantern, C.jokul, C.izuna);
        return priority(id, C.jokul, C.izuna, C.noroi, C.lantern);
      }
      if (id === C.sulfador && mine.some(x => field(x) && crystrons.includes(x.code))) return 190;
      if (id === C.sulfefnir && hand.some(x => crystrons.includes(x.code) && x.code !== id)) return 180;
      return priority(id, C.sulfador, C.sulfefnir, C.smiger, C.tristaros, C.cluster, C.inclusion,
        C.regulus, C.traveler, C.babel, C.bullet, C.recycler, C.convex, C.thystvern);
    };
    const revive = (id: number) => priority(id, C.sulfador, C.tristaros, C.citree, C.eleskeletus,
      C.sulfefnir, C.recycler, C.babel, C.bullet, C.smiger, C.rion, C.quan);
    const score = (c: Card): number => {
      const id = c.code, loc = c.location;
      if (attackTarget && this.attacker)
        return publicBattleAttackValue(this.attacker, c, { cards });
      if (op === 20 || op === 23) return cost(c);
      if (op === 21 || op === 25) return search(id);
      if (c.controller) {
        if (field(c)) return 500 + publicFieldRemovalValue(c, undefined,
          { cards, mode: oneOf(source, C.quarion, C.sp, C.trishula) ? 'banish' : 'destroy' }) +
          (face(c) ? 20 : 0);
        return 250 + (c.attack ?? 0) / 100;
      }
      if (loc === L.EXTRA) {
        if (source === C.penguin) return id === C.quandax ? 300 : level(c);
        if (source === C.prism) return priority(id, C.accel, C.quandax, C.formula, C.luin);
        if (oneOf(source, ...tuners) && (!machines.has(id) || !synchros.has(id))) return -450;
        return extra(id);
      }
      if (loc === L.DECK) {
        if (oneOf(source, C.sarcophagus, C.imsety)) return has(grave, id) ? -1 : priority(id, C.imsety, C.hapi);
        if (source === C.noroi) return priority(id, C.izuna, C.jokul, C.lantern, C.lupis);
        if (source === C.gear) return priority(id, C.recycler, C.convex, C.smiger, C.tristaros);
        if (source === C.switchyard) return has(grave, C.traveler) || active(C.traveler)
          ? priority(id, C.bullet, C.babel) : priority(id, C.traveler, C.babel, C.bullet);
        if (source === C.convex) return priority(id, C.traveler, C.bullet, C.babel);
        if (oneOf(source, C.sulfador, C.recycler, C.burial, C.tidal) || hint === 504 && source !== C.izuna)
          return dump(id);
        if (source === C.tristaros) {
          // 2+2+5：三位玉晶与另一调整配合五星非调整。
          if (max < 2 && this.deck.extra.includes(C.quarion) && (monsters.length || foeGy.length)) {
            const required = board.some(x => level(x) === 5) ? C.citree : C.sulfador;
            if (id === required) return 260;
          }
          return revive(id);
        }
        if (source === C.sulfefnir && (active(C.sulfador) || has(grave, C.sulfador)))
          return priority(id, C.tristaros, C.citree, C.smiger, C.sulfador);
        if (source === C.sulfefnir || small.includes(source) && hint !== 506 && tuners.includes(id))
          return revive(id);
        if (source === C.urgent) return priority(id, C.traveler, C.bullet, C.recycler, C.convex);
        return search(id) - (has(hand, id) || has(grave, id) && oneOf(id, C.sulfefnir, C.sulfador) ? 170 : 0);
      }
      if (oneOf(source, C.citree, C.rion, C.quan) &&
          (loc === L.HAND || loc === L.GY || loc === L.BANISHED)) {
        const sum = (levels.get(source) ?? 0) + level(c);
        return Math.max(0, ...this.deck.extra.filter(x => machines.has(x) && synchros.has(x) &&
          levels.get(x) === sum).map(extra)) + revive(id) / 10;
      }
      if (loc === L.HAND) {
        if (oneOf(source, C.jokul, C.prasiortle, C.babel, C.platinum) || hint === 509)
          return revive(id) + (id === C.izuna ? 140 : 0);
        if (source === C.imsety && id === C.imsety) return 250;
        return cost(c);
      }
      if (loc === L.GY || loc === L.BANISHED) {
        if (source === C.cluster) return (loc === L.BANISHED ? 200 : 0) +
          priority(id, C.tristaros, C.smiger, C.thystvern, C.citree, C.inclusion);
        if (source === C.eleskeletus && hint !== 509 && actor?.location !== L.GY)
          return (has(hand, id) ? -80 : 0) + priority(id, C.inclusion, C.cluster, C.sulfefnir, C.sulfador, C.tristaros);
        if (source === C.regulus) return -cost(c);
        if (source === C.traveler) return level(c) === 10 ? 200 : 0;
        if (source === C.gear) return priority(id, C.recycler, C.convex, C.smiger, C.tristaros);
        return revive(id);
      }
      if (source === C.dora) return (bosses.has(id) ? 300 : 0) + (c.attack ?? 0) / 100;
      if (source === C.convex) return level(c) === 10 || c.rank === 10 ? 200 : level(c) === 5 ? 150 : 0;
      if (source === C.infinity && id === C.nova) return 200;
      if (oneOf(source, C.nova, C.ripper, C.river, C.vallon) && loc === L.MZ) {
        if (source === C.nova && !machines.has(id) && c.race !== 32) return -500;
        if (source === C.ripper && id === C.lupis) return 260;
        if (source !== C.nova && k9.includes(id)) return 180;
      }
      if (oneOf(source, C.sulfador, C.sulfefnir, C.tristaros, ...small) && hint !== 512) {
        return priority(id, C.sulfefnir, C.eleskeletus, C.quandax, C.inclusion, C.rosenix, C.thystvern, C.smiger) ||
          (bosses.has(id) || id === C.tristaros ? -300 : 0);
      }
      return cost(c);
    };
    const rows = pool.map((c, i) => ({ c, i, score: score(c) })).sort((a,b) => b.score - a.score);
    const indices = rows.map(x => x.i);
    if (op === 23) {
      const material = (c: Card) => ({ ...c, level: level(c) });
      return result({ indices: solveSelectSum({ ...p, cards: pool.map(material),
        mandatory: p.mandatory?.map(enrich).map(material) }, score) ?? indices.slice(0, min) }, '同调等级合计');
    }
    if (op === 20) return result({ indices: solveWeightedTribute(pool, min, max, score)
      ?? indices.slice(0, max) }, '解放素材');
    if (op === 21 || op === 25) return result({ indices }, '排列顺序');
    if (op === 26) {
      const more = source === C.sulfador && pool.some(x => x.location === L.DECK) &&
        selected.length < Math.min(p.max || 2, 2);
      if (p.finishable && (!more || !pool.length)) return result({ cancel: true }, '完成选择');
      if (!pool.length && p.cancelable) return result({ cancel: true }, '取消选择');
      return result({ indices: [indices[0] ?? 0] }, '逐张选择');
    }
    if (p.cancelable && (!rows.length || attackTarget && rows[0].score <= 0 || hint === 575))
      return result({ cancel: true }, '取消攻击或展开完整候选');
    const multi = oneOf(source, C.quarion, C.cluster, C.trishula, C.launcher, C.werewolf) ||
      source === C.sulfador && pool.every(x => x.location === L.DECK);
    const picks: number[] = [];
    for (const row of rows) {
      if (picks.length >= max) break;
      if (picks.length >= min && (!multi || !row.c.controller && source !== C.sulfador)) break;
      if (source === C.sulfador && row.c.location === L.DECK && picks.some(i => pool[i].code === row.c.code)) continue;
      picks.push(row.i);
    }
    for (const i of indices) if (picks.length < min && !picks.includes(i)) picks.push(i);
    return result({ indices: picks }, attackTarget ? '选择安全攻击目标' : '选择效果对象或素材');
  }
}
