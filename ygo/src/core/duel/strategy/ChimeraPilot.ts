import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, SHARED_LOC as L, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  isBattleAttackTargetPrompt, parseNativeMessages, resolvePromptCardCode, solveSelectSum, solveWeightedTribute,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { publicBattleAttackValue, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const CHIMERA_CARDS = {
  magnum: 43227, // 后援魔投手 马格努姆
  kuriboh: 1035143, // 暗黑栗子球
  felgrand: 1639384, // 神龙骑士 闪耀
  king: 1769875, // 幻兽王 奇美拉
  abominable: 1966438, // 双极之破械神
  forestSpoils: 3496543, // 白森林的罪宝
  poplar: 5800323, // 白森林的幻妖
  sol: 9785661, // 饥渴圣徒 炎裂日饕
  imperm: 10045474, // 无限泡影
  guardian: 11321089, // 守护者·奇美拉
  garura: 11765832, // 共命之翼 迦楼罗
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  azamina: 17749468, // 赎罪神女
  buio: 19000848, // 晓光之暗使
  hidden: 20415050, // 神的不可见之手
  chaosAngel: 22850702, // 混沌之双翼
  gazelle: 23076639, // 幻爪之王 加泽尔
  vengeance: 23151193, // 断罪之迪亚贝尔斯塔尔
  skullArchfiend: 24088928, // 混沌之魔王-骸骨恶魔
  poly: 24094653, // 融合
  granguignol: 24915933, // 赫焉龙 大木偶剧场龙
  aruha: 26236560, // 破械童子 阿罗汉
  prison: 27412542, // 双王之械
  aerial: 28143384, // 大气吸收者
  knight: 28954097, // 镜剑骑士
  sp: 29301450, // S：P小夜骑士
  spirits: 29948294, // 烙印的气炎
  restrict: 30138615, // 幻惑眼纳祭神
  virtuous: 30271097, // 落胤与圣女
  shma: 31531914, // 破械式鬼 斯玛
  sarama: 31588572, // 破械童子 娑罗摩
  yadel: 32759190, // 不可见之手 招天手
  ritual: 33599853, // 光与暗的仪式
  tao: 34541543, // 大阴阳师 道
  patchwork: 34773082, // 魔玩具补缀
  farfa: 36553319, // 彼岸的恶鬼 法尔法雷洛
  illusion: 38264974, // 幻想魔兽 奇美拉
  m7: 38495396, // 星圣神龙 托勒密星团M7
  elzette: 38648860, // 白森林的圣徒 莉泽特
  sanctifire: 38811586, // 真炎龙 白界龙
  sharvara: 41165831, // 破械神 萨巴拉
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  determination: 42201897, // 蓟花之罪
  blackChaos: 44001993, // 黑色混沌之魔术师 黑混沌
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  branded: 44362883, // 烙印融合
  mask: 44694191, // 假初之幻脸师
  sorcerer: 45223540, // 沼地的魔道王
  luce: 45409943, // 宵暗之光使
  duke: 45445571, // 死灵公爵
  kitt: 45484331, // 护宝炮妖·姬特
  wollow: 45935145, // 死祖之隶龙 沃洛
  bikers: 46014517, // 百鬼罗刹唯我独尊
  moa: 46174776, // 杀戮圣徒 梦王鸦女
  exciton: 46772449, // 励辉士 入魔蝇王
  superPoly: 48130397, // 超融合
  kaitoptera: 50834074, // 地狱猛禽翼龙
  rindbrumm: 51409648, // 击铁龙 蓝迅龙
  escape: 53417695, // 破械唱导
  sinkeeper: 53765052, // 原罪之迪亚贝尔泽
  lulu: 53971455, // 赫圣之妖骑士
  ecclesia: 55273560, // 白之圣女 艾克莉西娅
  bigWing: 55461744, // 大翼之巴风特
  apprentice: 58143852, // 幻惑之见习魔术师
  ogre: 59438930, // 幽鬼兔
  whiteWitch: 60145298, // 白魔女 迪亚贝尔泽
  edge: 61173621, // 锋利小鬼·链子
  fusion: 63136489, // 合成兽融合
  curse: 64998567, // 恶魔迪亚贝尔的诅咒
  queen: 65033975, // 蓟花之妖魔
  deception: 66328392, // 罪宝的欺骗
  heiress: 66540884, // 诡计恶魔
  jauzah: 67021206, // 不可见之神 乔扎之手
  meister: 67750322, // 骷髅大王
  reincarnation: 67803035, // 破械转生
  godos: 68144894, // 不可见之手 科托神手
  albaz: 68468459, // 阿不思的落胤
  kamura: 68625623, // 破械冥官 篁
  berfomet: 69601012, // 幻兽魔王 巴风特
  crazy: 71100270, // 百鬼罗刹的大饕兽
  mutiny: 71593652, // 扑天之叛逆
  witch: 72270339, // 黑魔女 迪亚贝尔斯塔尔
  mu: 73391962, // 告死圣徒 濡血蝠鬼
  whiteAlbaz: 73819701, // 白龙之落胤
  dogma: 76666602, // 吞食圣痕之龙
  capshell: 76722334, // 扭蛋魔壳
  filia: 78293584, // 恶魔迪亚贝尔的友爱
  darkDragon: 78397661, // 黑龙之艾克莉西娅
  swamp: 79109599, // 沼地的魔神王
  snake: 79415624, // 蛇眼断罪龙
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  chamber: 80801743, // 破械双极
  mixousia: 80843006, // 权柄交络者 米克修希亚
  wanted: 80845034, // “罪宝狩猎之恶魔”
  rhino: 81035362, // 魔犀族战士
  statue: 84478195, // 深渊之结界像
  saint: 85065943, // 圣蓟花
  saurus: 86239173, // 地狱猎犬猛龙
  shyama: 88554436, // 破械神 萨玛
  coatl: 92565383, // 玉米田蛇神
  ibal: 93294363, // 不可见之诱引手
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  droll: 94145021, // 小丑与锁鸟
  hallowed: 94845588, // 神圣蓟花
  gaigas: 95132593, // 不可见之手 古革鬼手
  shara: 95136979, // 破械式鬼 萨拉
  ibtel: 95365081, // 不可见之手 诱天手
  cartesia: 95515789, // 赫之圣女 卡尔特西娅
  veiler: 97268402, // 效果遮蒙者
  yama: 24269961, // 破械神王 阎摩
  lubellion: 70534340, // 神炎龙 赫界龙
  silvia: 46396218, // 背信圣徒 森厄狼母
} as const;
const C = CHIMERA_CARDS;

// 原核命令菜单只带卡号与位置。优先使用可见实时数值，缺失时补印刷等级和攻击力。
const printed: Record<number, [number, number]> = {
  [C.magnum]: [8, 2800],
  [C.kuriboh]: [1, 300],
  [C.felgrand]: [8, 2800],
  [C.king]: [6, 2100],
  [C.abominable]: [8, 3000],
  [C.poplar]: [4, 700],
  [C.sol]: [6, 2700],
  [C.guardian]: [9, 3300],
  [C.garura]: [6, 1500],
  [C.ash]: [3, 0],
  [C.ashAlt]: [3, 0],
  [C.azamina]: [12, 4000],
  [C.buio]: [3, 1000],
  [C.chaosAngel]: [10, 3500],
  [C.gazelle]: [4, 1500],
  [C.vengeance]: [8, 2500],
  [C.skullArchfiend]: [6, 2500],
  [C.granguignol]: [8, 2500],
  [C.aruha]: [3, 1500],
  [C.aerial]: [6, 2100],
  [C.knight]: [4, 1900],
  [C.sp]: [2, 1600],
  [C.restrict]: [1, 0],
  [C.shma]: [4, 1500],
  [C.sarama]: [3, 1500],
  [C.yadel]: [6, 2100],
  [C.tao]: [3, 1200],
  [C.farfa]: [3, 1000],
  [C.illusion]: [8, 3100],
  [C.m7]: [6, 2700],
  [C.elzette]: [2, 0],
  [C.sanctifire]: [8, 3000],
  [C.sharvara]: [6, 2000],
  [C.fuwalos]: [4, 100],
  [C.blackChaos]: [8, 2800],
  [C.mirrorjade]: [8, 3000],
  [C.mask]: [8, 2400],
  [C.sorcerer]: [3, 500],
  [C.luce]: [8, 3500],
  [C.duke]: [6, 2000],
  [C.kitt]: [4, 1700],
  [C.wollow]: [6, 2400],
  [C.bikers]: [6, 2500],
  [C.moa]: [8, 3000],
  [C.exciton]: [4, 1900],
  [C.kaitoptera]: [4, 1400],
  [C.rindbrumm]: [8, 2500],
  [C.sinkeeper]: [7, 2500],
  [C.lulu]: [12, 2500],
  [C.ecclesia]: [4, 1500],
  [C.bigWing]: [5, 1400],
  [C.apprentice]: [6, 2000],
  [C.ogre]: [3, 0],
  [C.whiteWitch]: [8, 2500],
  [C.edge]: [4, 1200],
  [C.queen]: [8, 2500],
  [C.heiress]: [3, 1000],
  [C.jauzah]: [8, 2400],
  [C.meister]: [4, 1700],
  [C.godos]: [7, 2300],
  [C.albaz]: [4, 1800],
  [C.kamura]: [8, 2000],
  [C.berfomet]: [6, 2400],
  [C.crazy]: [6, 2700],
  [C.witch]: [7, 2500],
  [C.mu]: [6, 2000],
  [C.whiteAlbaz]: [4, 1800],
  [C.dogma]: [8, 3000],
  [C.capshell]: [2, 0],
  [C.darkDragon]: [8, 2500],
  [C.swamp]: [3, 500],
  [C.snake]: [12, 3000],
  [C.caesar]: [6, 2800],
  [C.mixousia]: [8, 2700],
  [C.rhino]: [3, 1400],
  [C.statue]: [4, 1000],
  [C.saint]: [10, 0],
  [C.saurus]: [6, 2000],
  [C.shyama]: [6, 2000],
  [C.coatl]: [4, 500],
  [C.dingirsu]: [8, 2600],
  [C.droll]: [1, 0],
  [C.gaigas]: [7, 1200],
  [C.shara]: [4, 1500],
  [C.ibtel]: [6, 1600],
  [C.cartesia]: [4, 1500],
  [C.veiler]: [1, 0],
};
const nonFusion = new Set<number>([C.yama, C.felgrand, C.poplar, C.chaosAngel, C.sp, C.m7, C.wollow, C.bikers, C.exciton, C.lulu, C.crazy, C.darkDragon, C.snake, C.caesar, C.dingirsu]);

export interface ChimeraDeck {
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
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  counts?: readonly Record<string, number>[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}

interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Link = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }>;
const H = { release: 500, discard: 501, destroy: 502, grave: 504, hand: 506, deck: 507,
  summon: 509, fusion: 511, detach: 519, attack: 549 };
const bosses = new Set<number>([C.caesar, C.mirrorjade, C.sanctifire, C.silvia, C.saint,
  C.rindbrumm, C.illusion, C.moa, C.azamina, C.felgrand, C.sinkeeper]);
const floats = new Set<number>([C.escape, C.chamber, C.prison, C.aruha, C.shma, C.sarama, C.shara, C.sharvara]);
const fusions = new Set<number>([C.poly, C.fusion, C.branded, C.lubellion, C.albaz, C.superPoly,
  C.cartesia, C.elzette, C.forestSpoils, C.mixousia, C.mutiny]);
const isNonFusion = (c: Card) => nonFusion.has(c.code) || !!((c.type ?? 0) & (0x2000 | 0x800000 | 0x4000000));
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const order = (code: number, ...ids: number[]) => {
  const i = ids.indexOf(code);
  return i < 0 ? 0 : 200 - i * 10;
};
const rank = <T>(items: readonly T[], score: (x: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score);
const desc = (x: Choice) => artworkDescription(x.descriptionId || Number(x.card?.description) || Number(x.label) || 0);
const actionLabels: Record<string, string> = {
  通常召唤: 'normal', 特殊召唤: 'special', 反转召唤: 'flip', 改变表示形式: 'position',
  '覆盖魔法／陷阱': 'set', 发动: 'activate', 连锁发动: 'activate', 攻击: 'attack', 直接攻击: 'attack',
  进入战斗阶段: 'battle', '进入主要阶段 2': 'main2', 结束回合: 'end',
};
function action(op: number, x: Choice) {
  if (op === 16) return x.card ? 'activate' : 'pass';
  return actionLabels[x.label] ?? (op === 11
    ? ['normal', 'special', 'position', 'monsterSet', 'set', 'activate', 'battle', 'end']
    : ['activate', 'attack', 'main2', 'end'])[x.value & 0xffff];
}

// CLI 传入累计历史。连锁处理时以正在结算的环为准，发动费用阶段则沿用刚选的动作。
class Memory {
  turn = 0;
  fusionOnly = false;
  otherExtra = false;
  usedFusion = false;
  source = 0;
  destination = 0;
  materials: Card[] = [];
  attacker?: Card;
  hint = 0;
  links = new Map<number, Link>();
  solving = 0;
  private cursor = 0;
  private last?: NativeMessage;

  private clearChain() {
    this.links.clear();
    this.materials = [];
    this.solving = this.source = this.destination = this.hint = 0;
  }
  private newTurn() {
    this.clearChain();
    this.attacker = undefined;
    this.fusionOnly = this.otherExtra = this.usedFusion = false;
  }
  observe(turn: number, seat: number, history?: readonly NativeMessage[]) {
    if (turn !== this.turn) this.newTurn();
    this.turn = turn;
    if (!history) return;
    if (this.cursor && history[this.cursor - 1]?.raw !== this.last?.raw) this.cursor = 0;
    const batch = history.slice(this.cursor);
    this.cursor = history.length;
    this.last = history.at(-1);
    for (const msg of batch) {
      if (msg.opcode === 2) {
        // 私密提示可仅剩 02；32/64 位提示的低四字节偏移相同。
        if (msg.raw.length < 14) continue;
        const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], x => parseInt(x, 16));
        const id = new DataView(bytes.buffer).getUint32(3, true);
        if (bytes[1] === 3 && bytes[2] === seat) this.hint = id;
        if (bytes[1] === 2 && !this.solving) this.source = artworkCode(id);
        continue;
      }
      for (const e of parseNativeMessages([msg])) {
        if (e.kind === 'new_turn') this.newTurn();
        if (e.kind === 'chain_end') this.clearChain();
        if (e.kind === 'move' && e.newController === seat && e.prevLocation === L.EXTRA &&
            e.newLocation === L.MZ && nonFusion.has(e.code)) this.otherExtra = true;
        if (e.kind === 'chaining') {
          this.links.set(e.chainIndex, e);
          this.source = e.code;
          if (e.controller === seat) {
            if (e.code === C.branded) this.fusionOnly = true;
            if (e.code === C.fusion && e.location !== L.GY) this.usedFusion = true;
          }
        }
        if (e.kind === 'chain_solving') {
          this.solving = e.chainIndex;
          this.materials = [];
          this.destination = 0;
          this.source = this.links.get(e.chainIndex)?.code ?? this.source;
        }
        if (e.kind === 'chain_negated') this.links.delete(e.chainIndex);
        if (e.kind === 'chain_solved') {
          const link = this.links.get(e.chainIndex);
          if (link?.controller === seat && link.code === C.bigWing && link.location === L.MZ) this.fusionOnly = true;
          this.links.delete(e.chainIndex);
          this.solving = this.destination = this.source = 0;
        }
      }
    }
  }
}

class Policy {
  private cards: Card[];
  private own: boolean;
  private hand: Card[];
  private board: Card[];
  private grave: Card[];
  private foes: Card[];
  private monsters: Card[];
  private source: number;
  private hint: number;
  private choices: Choice[];
  private replying: boolean;
  private pushing: boolean;
  private reflected: boolean;

  constructor(private state: State, private p: Prompt, private m: Memory, private seat: number, private deck: ChimeraDeck) {
    this.own = state.turnPlayer === seat;
    this.pushing = this.own && state.turn > 1 && state.phase < 256;
    this.cards = state.cards.map(c => this.card(c));
    this.hand = this.cards.filter(c => !c.controller && c.location === L.HAND);
    this.board = this.cards.filter(c => !c.controller && c.location === L.MZ);
    this.grave = this.cards.filter(c => !c.controller && c.location === L.GY);
    this.foes = this.cards.filter(c => c.controller && (c.location === L.MZ || c.location === L.SZ));
    this.monsters = this.foes.filter(c => c.location === L.MZ);
    this.reflected = this.monsters.some(c => c.code === C.saint && !c.disabled &&
      !((c.status ?? 0) & 1) && !!((c.position ?? 1) & 5));
    this.choices = p.choices ?? [];
    this.hint = Number(p.hint) || m.hint;
    this.source = resolvePromptCardCode(p) || (p.description && p.description >= 16 * 10000
      ? Math.floor(p.description / 16) : m.source);
    const top = [...m.links.values()].at(-1);
    this.replying = top ? top.controller !== seat : !this.own;
  }

  private card(c: Card): Card {
    const visible = this.state.cards.find(v => v.location === c.location && v.controller === c.controller &&
      v.sequence === c.sequence && v.code === c.code);
    return { ...visible, ...c, controller: c.controller ^ this.seat,
      attack: visible?.attack ?? c.attack ?? c.baseAttack ?? printed[c.code]?.[1] ?? 0,
      level: visible?.level ?? c.level ?? printed[c.code]?.[0] };
  }

  private battleValue(attacker: Card, foe: Card) {
    if (this.reflected) return -1;
    const value = publicBattleAttackValue(attacker, foe, { cards: this.cards });
    if (value <= 0) return value;
    if (attacker.code === C.illusion && !attacker.disabled && !((foe.position ?? 1) & 12))
      return 500 + ((attacker.attack ?? 0) - (foe.attack ?? 0)) / 10;
    return value;
  }
  private attack(c: Card) {
    if (!c.attack || c.attack < 0 || this.reflected) return -1;
    if (c.direct || !this.monsters.length) return 100 + c.attack / 10;
    return Math.max(...this.monsters.map(x => this.battleValue(c, x)));
  }

  private effect(c: Card, description: number) {
    const id = c.code, gy = c.location === L.GY;
    const n = Math.floor(description / 16) === id ? description % 16 : -1;
    const enemy = this.replying || !this.m.links.size && this.p.opcode === 16;
    const foe = this.foes.length > 0;
    if (guardGenericEffectYn(id, description, { hasFoeAnyCard: foe,
      hasFoeFaceUpMonster: this.monsters.some(x => !!((x.position ?? 1) & 5)),
      foeGyLength: this.cards.filter(x => x.controller && x.location === L.GY).length }) === false) return -1;
    if (GENERIC_HANDTRAPS.has(id) || id === C.meister) {
      if (!guardHandTrapPhase(id, this.own, this.state.phase, this.state.phase === 512)) return -1;
      if (id === C.imperm || id === C.veiler) return this.monsters.length && (enemy || this.pushing) ? 370 : -1;
      if (id === C.droll || id === C.fuwalos) return this.own ? -1 : 350;
      return enemy ? 360 : -1;
    }
    switch (id) {
      case C.knight: case C.coatl:
        if (gy || n === 1 || id === C.coatl && c.location === L.MZ) return enemy ? 500 : -1;
        return id === C.knight ? 340 : has(this.hand, C.knight) ? 235 : 330;
      case C.bigWing: case C.gazelle: case C.guardian: case C.illusion: return 320;
      case C.king: case C.berfomet:
        return gy || n === 1 ? this.own ? -1 : 275 : 310;
      case C.fusion:
        if (gy || n === 1) return this.own ? 305 : -1;
        if (this.state.phase !== 4 && this.state.phase !== 256) return -1;
        if (!this.own) return c.location !== L.HAND && foe ? 295 : -1;
        if (this.m.links.size && !this.replying) return -1;
        if ((this.m.usedFusion || this.deck.extra.includes(C.guardian) && this.hand.length >= 2) &&
          !this.pushing && this.board.some(x => x.code === C.king || x.code === C.berfomet))
          return -1;
        return 215;
      case C.branded: return this.m.otherExtra ? -1 : 245;
      case C.mirrorjade: return gy || this.monsters.length ? 360 : -1;
      case C.caesar: case C.silvia: case C.ibal: return enemy ? 430 : -1;
      case C.rindbrumm: return gy || enemy ? 380 : -1;
      case C.superPoly: case C.albaz: case C.restrict: return this.monsters.length ? 285 : -1;
      case C.virtuous: return foe || has(this.grave, C.ecclesia) || has(this.board, C.ecclesia) ? 255 : -1;
      case C.escape: return gy || foe ? 255 : -1;
      case C.hidden:
        return !gy || has(this.hand, C.godos) || has(this.hand, C.gaigas) ? 240 : -1;
      case C.abominable: return c.location === L.MZ && !foe ? -1 : 235;
      case C.chaosAngel: case C.dingirsu: case C.sinkeeper: return foe ? 240 : -1;
      case C.bikers: case C.snake: case C.luce: return foe ? 230 : -1;
      case C.crazy: return this.foes.some(x => x.location === L.SZ) || gy ? 230 : -1;
      case C.felgrand: return this.replying ? 265 : -1;
      case C.exciton: return this.foes.length > this.board.length ? 280 : -1;
      case C.whiteAlbaz:
        if (c.location === L.HAND && has(this.hand, C.fusion) && !this.m.usedFusion) return -1;
        return 190;
      case C.sol: return n === 1 || foe ? 270 : -1;
      case C.moa: case C.magnum: return n === 1 && !foe ? -1 : 250;
      case C.farfa: return gy && this.monsters.length ? 265 : -1;
      case C.wanted: case C.witch: case C.deception: case C.mu: case C.saint: case C.hallowed:
      case C.reincarnation: case C.prison: case C.patchwork: case C.yama: return 260;
      case C.sharvara: case C.aruha: case C.shyama: case C.kamura:
        if (gy && id !== C.shyama) return 255;
        if (id === C.shyama && n === 1 && !gy) return this.foes.some(x => x.location === L.SZ) ? 250 : -1;
        if (id === C.kamura && n >= 2) return n === 4 && !foe ? -1 : 250;
        return this.cards.some(x => !x.controller && (x.location === L.MZ || x.location === L.SZ) &&
          floats.has(x.code) && x.code !== id) ? 225 : -1;
      case C.mixousia: return this.own ? -1 : 175;
      case C.poly: case C.cartesia: return 205;
      default: return id ? 180 : 0;
    }
  }


  private scoreCommand(x: Choice) {
    const a = action(this.p.opcode, x);
    if (!x.card) {
      if (a === 'battle') return this.board.some(c => ((c.position ?? 1) & 1) && this.attack(c) > 0) ? 70 : 1;
      return a === 'main2' ? 3 : a === 'end' || a === 'pass' ? 0 : -500;
    }
    const c = this.card(x.card), id = c.code;
    if (this.p.forced && c.forced) return 1000;
    if (c.controller) return -500;
    switch (a) {
      case 'activate': return this.effect(c, desc(x));
      case 'normal':
        if (id === C.meister) return -1;
        return guardNormalSummon(id, c.level ?? 0) ?? (order(id, C.knight, C.gazelle, C.kitt, C.shma,
          C.kaitoptera, C.sarama, C.ecclesia, C.cartesia) + 100);
      case 'special':
        if (c.location !== L.EXTRA) return order(id, C.apprentice, C.witch, C.ecclesia, C.kitt) + 85;
        if (isNonFusion(c) && (this.m.fusionOnly || !this.m.otherExtra &&
          this.choices.some(y => y.card?.code === C.branded && action(this.p.opcode, y) === 'activate'))) return -1;
        if (id === C.caesar || id === C.yama) return id === C.caesar ? 200 : 190;
        if (id === C.sp && !this.foes.length || this.board.length && this.board.every(b => bosses.has(b.code))) return -1;
        return this.foes.length ? 120 : 55;
      case 'set':
        if (id === C.fusion) return this.board.length ? 48 : 5;
        if (floats.has(id)) return 150;
        return (c.type ?? 0) & 4 || order(id, C.imperm, C.superPoly, C.virtuous, C.ibal, C.determination,
          C.curse, C.forestSpoils, C.spirits) ? 45 : -1;
      case 'attack': return this.attack({ ...c, direct: c.direct || x.label === '直接攻击' });
      case 'flip': return 95;
      case 'position': return this.pushing && ((c.position ?? 1) & 12) && this.attack(c) > 0 ? 85 : -1;
      default: return -500;
    }
  }

  private command(): Decision {
    const op = this.p.opcode;
    const best = rank(this.choices, x => this.scoreCommand(x))[0];
    if (!best || best.score < 0 && !this.p.forced && !this.choices.some(x => !x.card && x.value !== 8)) {
      const idle = op === 11 || this.p.toBp;
      return { answer: { value: op === 16 ? -1 : idle ? this.p.toBp ? 6 : 7 : this.p.toM2 ? 2 : 3 },
        reason: '保留干扰并推进阶段' };
    }
    const x = best.item, a = action(op, x), c = x.card && this.card(x.card);
    if (a === 'attack' && c) {
      this.m.attacker = c;
      this.m.source = this.m.destination = 0;
    } else if (c) {
      this.m.attacker = undefined;
      this.m.source = c.code;
      this.m.materials = [];
      this.m.destination = a === 'special' && c.location === L.EXTRA ? c.code : 0;
      if (a === 'activate' && c.code === C.branded) this.m.fusionOnly = true;
      if (a === 'special' && c.location === L.EXTRA && isNonFusion(c)) this.m.otherExtra = true;
    } else if (op !== 16) {
      this.m.source = this.m.destination = 0;
      this.m.attacker = undefined;
    }
    return { answer: { value: x.value }, reason: x.label || a, code: c?.code };
  }

  private extra(id: number) {
    if (this.source === C.mirrorjade || this.source === C.virtuous || this.source === C.whiteAlbaz)
      return order(id, C.rindbrumm, C.dogma, C.sanctifire);
    if (this.source === C.granguignol && this.hint === H.grave) return order(id, C.lulu, C.garura);
    if (this.source === C.saint) return order(id, C.silvia, C.moa, C.mu, C.sol);
    if (this.source === C.hallowed || this.source === C.determination || this.source === C.elzette)
      return order(id, C.silvia, this.foes.length ? C.sol : C.mu, C.mu, C.moa, C.saint);
    if (id === C.guardian) return this.foes.length ? this.own ? 305 : 400 : -1;
    if (id === C.mirrorjade && (this.source === C.lubellion || this.source === C.albaz ||
      this.source === C.branded)) return 390;
    if (id === C.illusion) return this.pushing && this.monsters.some(c => ((c.position ?? 1) & 1) &&
      this.battleValue({ ...c, code: id, controller: 0, attack: 3100 }, c) > 0) ? 350 : 30;
    if (id === C.king) return this.own ? 280 : 290;
    if (id === C.berfomet) return has(this.board, C.king) || has(this.grave, C.king) ? 285 : 265;
    return order(id, C.mirrorjade, C.lubellion, C.rindbrumm, C.sanctifire, C.silvia, C.moa,
      C.mu, C.granguignol, C.restrict, C.sol, C.aerial, C.garura, C.magnum);
  }

  private cost(c: Card) {
    const id = c.code;
    if (bosses.has(id) && c.location === L.MZ) return -400;
    if (this.hint === H.destroy || order(this.source, C.sharvara, C.shyama, C.aruha, C.kamura, C.sarama, C.escape))
      return floats.has(id) ? 300 + Number(c.location === L.SZ) : -100;
    if (this.source === C.deception && id === C.capshell) return 350;
    if (this.source === C.apprentice && id === C.knight && !has(this.board, C.knight)) return -150;
    if (has(this.hand.filter(x => x.sequence !== c.sequence), id) && c.location === L.HAND) return 140;
    return order(id, C.edge, C.sharvara, C.rhino, C.tao, C.farfa, C.queen, C.capshell, C.coatl, C.knight)
      || (id === C.fusion || id === C.branded || GENERIC_HANDTRAPS.has(id) ? -100 : 50);
  }

  private material(c: Card) {
    const id = c.code;
    if (c.controller) return 600 + (c.attack ?? 0) / 100;
    if (this.source === C.branded || this.source === C.lubellion)
      return order(id, C.albaz, C.whiteAlbaz, C.gazelle, C.bigWing, C.lubellion, C.cartesia, C.ecclesia)
        + (c.location === L.DECK || c.location === L.GY ? 20 : 0);
    if (this.m.destination === C.caesar || this.m.destination === C.yama)
      return order(id, C.sharvara, C.shyama, C.rhino, C.capshell, C.shma, C.aruha) || this.cost(c);
    if (id === C.gazelle || id === C.bigWing) return id === C.gazelle ? 320 : 310;
    if (id === C.king || id === C.berfomet) return 260;
    if (id === C.capshell) return 230;
    return this.cost(c);
  }

  private target(c: Card, material: boolean) {
    const id = c.code, src = this.source;
    if (c.controller) {
      if (material) return this.material(c);
      return 500 + publicFieldRemovalValue(c, undefined, { cards: this.cards });
    }
    if (c.location === L.EXTRA) return this.extra(id);
    if (material) return this.material(c);
    if (this.hint === H.discard || this.hint === H.release || this.hint === H.deck ||
        this.hint === H.detach || this.hint === H.destroy || this.p.opcode === 20) return this.cost(c);
    if (c.location === L.DECK) {
      switch (src) {
        case C.coatl: return order(id, has(this.hand, C.knight) ? C.gazelle : C.knight, C.bigWing, C.knight);
        case C.knight: return order(id, C.bigWing, C.gazelle, C.coatl);
        case C.bigWing: return order(id, has(this.hand, C.fusion) ? C.gazelle : C.fusion, C.gazelle, C.fusion);
        case C.gazelle:
          return order(id, has(this.hand, C.fusion) ? C.bigWing : C.fusion, C.bigWing, C.apprentice,
            has(this.grave, C.coatl) ? C.knight : C.coatl, C.knight, C.coatl, C.mask, C.godos);
        case C.apprentice: return order(id, C.knight, C.coatl, C.mask, C.ibtel);
        case C.berfomet: case C.mask: case C.aerial: case C.rhino:
          return order(id, this.monsters.length ? C.farfa : C.tao,
            has(this.grave, C.knight) ? C.coatl : C.knight, C.sharvara, C.queen, C.statue, C.heiress, C.rhino, C.bigWing);
        case C.kitt: case C.spirits: return order(id, C.branded, C.kitt, C.cartesia, C.virtuous);
        case C.ecclesia: case C.darkDragon: return order(id, this.monsters.length ? C.albaz : C.kitt, C.cartesia, C.albaz);
        case C.wanted: return order(id, C.witch, C.vengeance);
        case C.witch: return order(id, C.deception, C.forestSpoils, C.wanted);
        case C.deception: case C.mu: return order(id, has(this.hand, C.hallowed) ? C.determination : C.hallowed,
          C.deception, C.determination, C.queen, C.elzette);
        case C.whiteWitch: return order(id, C.curse, C.vengeance, C.queen);
        case C.prison: case C.yama: return order(id, C.sharvara, C.shma, C.shara, C.aruha, C.escape);
        case C.sharvara: return order(id, C.escape, C.chamber);
        case C.shma: return order(id, C.sarama, C.aruha, C.shara);
        case C.chamber: case C.escape: case C.aruha: case C.sarama:
          return order(id, C.shyama, C.sharvara, C.abominable, C.kamura);
        case C.hidden: case C.ibtel: return order(id, C.godos, C.gaigas, C.yadel, C.ibal);
      }
    }
    if (c.location === L.GY || c.location === L.BANISHED) {
      if (src === C.bigWing || src === C.tao || src === C.moa)
        return order(id, C.knight, C.apprentice, C.mask, C.coatl, C.godos);
      if (src === C.king || src === C.berfomet)
        return order(id, C.berfomet, C.knight, C.bigWing, C.king, C.statue, C.gazelle, C.coatl);
      if (src === C.yama || src === C.chamber) return order(id, C.sharvara, C.shyama, C.abominable, C.sarama);
      if (src === C.mu || src === C.sol) return order(id, C.hallowed, C.deception, C.determination);
    }
    if (src === C.hallowed) return order(id, C.deception, C.queen, C.wanted, C.forestSpoils);
    if (src === C.shara && c.location === L.HAND) return order(id, C.bigWing, C.sharvara, C.shyama, C.shma);
    if (src === C.elzette && this.hint === H.summon) return order(id, C.elzette, C.queen, C.whiteWitch);
    return this.cost(c);
  }


  private selection(): Decision {
    const p = this.p, op = p.opcode, src = this.source;
    const cards = (p.cards ?? []).map(c => this.card(c));
    const selected = (p.selected ?? []).map(c => this.card(c));
    const min = p.min ?? 1, max = p.max ?? min;
    const pick = (indices: number[], reason: string): Decision => ({ answer: { indices }, reason, code: src });
    const finish = (reason: string): Decision => ({ answer: { cancel: true }, reason, code: src });
    if (op === 15 && (this.hint === H.attack || this.m.attacker && !src && !this.hint) &&
        isBattleAttackTargetPrompt(this.own, this.state.phase >= 8 && this.state.phase < 256,
          this.m.links.size, min, max, cards)) {
      const attacker = this.m.attacker ?? this.board.find(c => !!((c.position ?? 1) & 1));
      if (attacker) {
        const best = rank(cards, c => this.battleValue(attacker, c))[0];
        if (best.score <= 0 && p.cancelable) return finish('放弃反伤或亏损攻击');
        return pick([best.index], '战斗伤害与连击');
      }
    }
    const extra = cards.length > 0 && cards.every(c => c.location === L.EXTRA);
    const searchPair = src === C.bigWing && cards.every(c => c.location === L.DECK);
    const material = !extra && (this.hint === H.fusion || this.m.destination !== 0 && !this.m.solving ||
      fusions.has(src) && this.hint !== H.discard && this.hint !== H.hand &&
      !(src === C.elzette && this.hint === H.summon));
    const score = (c: Card) => this.target(c, material);
    if (op === 20) return pick(solveWeightedTribute(cards, min, max, score) ??
      rank(cards, score).slice(0, Math.min(min, max)).map(x => x.index), '按解放权重支付');
    if (op === 23) return pick(solveSelectSum({ ...p, cards }, score) ??
      rank(cards, score).slice(0, min).map(x => x.index), '等级合计');
    if (op === 21 || op === 25) return pick(rank(cards, c => order(c.code, C.king, C.berfomet,
      C.gazelle, C.bigWing, C.edge)).map(x => x.index), '安排诱发顺序');

    const guardian = material && this.m.destination === C.guardian;
    const illusion = material && this.m.destination === C.illusion && this.pushing;
    const chosen = op === 26 ? [...selected] : guardian || illusion ? [...this.m.materials] : [];
    const indices: number[] = [];
    // 守护者按场上素材数破坏，不能超过对方卡数。逐张切换与一次选满共享配额。
    const limit = op === 26 ? 1 : Math.min(cards.length, max);
    const removal = src === C.moa && !extra && !material && cards.some(c => c.controller);
    const desired = searchPair ? 2 : guardian || illusion ? 3 : removal
      ? Math.min(2, [...cards, ...selected].filter(c => c.controller).length) : min;
    if (op === 26 && p.finishable && !(searchPair || guardian || illusion || src === C.moa))
      return finish('素材已齐，保留其余资源');
    while (indices.length < limit) {
      const rows = rank(cards, c => {
        if ((guardian || searchPair) && has(chosen, c.code)) return -2000;
        if (guardian) {
          const field = chosen.filter(x => x.location === L.MZ).length;
          const quota = Math.max(1, Math.min(2, this.foes.length));
          const needed = c.location === L.MZ ? field < quota : chosen.length - field < 3 - quota;
          return score(c) + (needed ? 1000 : 0);
        }
        return score(c);
      }).filter(x => !indices.includes(x.index));
      const best = rows[0];
      if (!best) break;
      const optional = op === 26 ? p.finishable : indices.length >= min;
      if (optional && (chosen.length >= desired || best.score < 0 || illusion && bosses.has(best.item.code))) break;
      indices.push(best.index);
      chosen.push(best.item);
    }
    if (op === 26 && !indices.length) {
      if (p.finishable || p.cancelable) return finish('完成选择');
      return pick([0], '强制切换候选');
    }
    if (searchPair && indices.length) this.m.fusionOnly = true;
    if (extra && indices.length && fusions.has(src)) {
      this.m.destination = cards[indices[0]].code;
      this.m.materials = [];
    } else if (op === 15 && (guardian || illusion)) this.m.materials = chosen;
    return pick(indices, extra ? '选择额外怪兽' : material ? '保留终端并触发送墓效果' : '检索、苏生或处理目标');
  }

  decide(): Decision {
    const p = this.p, src = this.source, choices = this.choices;
    const value = (v: number, reason: string): Decision => ({ answer: { value: v }, reason, code: src });
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: {
        const c = p.card ? this.card(p.card) : this.cards.find(x => !x.controller && x.code === src)
          ?? { code: src, location: 0, controller: 0, sequence: 0 };
        const battle = p.opcode === 13 && (p.description === 30 || p.description === 31);
        const yes = battle ? !!this.m.attacker && (p.description === 31 || this.attack(this.m.attacker) > 0)
          : this.effect(c, p.description ?? 0) > 0;
        if (yes && !battle) this.m.source = src;
        return value(Number(yes), yes ? '确认效果或攻击' : '保留资源');
      }
      case 14: case 143: {
        const preferred = choices.find(x => desc(x) === C.fusion * 16 + 2) ??
          choices.find(x => desc(x) === C.forestSpoils * 16 + 1);
        return value(preferred?.value ?? choices[0]?.value ?? 0, '优先回收合成兽融合');
      }
      case 15: case 20: case 21: case 23: case 25: case 26: return this.selection();
      case 18: case 24: {
        const rows = rank(p.places ?? [], x => (x.controller === this.seat ? 1 : -1) *
          (p.opcode === 18 ? 20 : -20) - Math.abs(2 - x.sequence));
        return { answer: { indices: rows.slice(0, p.count ?? 1).map(x => x.index) }, reason: '按要求选择区域' };
      }
      case 19: {
        const attack = src !== C.saint && (this.pushing || (printed[src]?.[1] ?? 0) >= 2400);
        const pos = (attack ? [1, 4, 8, 2] : [4, 1, 8, 2]).find(n => choices.some(x => x.value === n));
        return value(pos ?? choices[0]?.value ?? 1, '选择攻守表示');
      }
      case 22: {
        let left = p.count ?? 0;
        const counts = (p.cards ?? []).map(c => {
          const n = Math.min(left, c.available ?? 0);
          left -= n;
          return n;
        });
        return { answer: { counts }, reason: '支付指示物' };
      }
      case 140: case 141:
        return { answer: { indices: choices.slice(0, p.count ?? 1).map((_, i) => i) }, reason: '宣言种族或属性' };
      case 142: return value(p.announceCards?.[0]?.code ?? C.knight, '宣言卡名');
      case 132: return value(2, '猜拳');
      default: return value(choices[0]?.value ?? 0, '采用首个合法选项');
    }
  }
}

export class ChimeraPilot {
  private readonly deck: ChimeraDeck;
  private readonly memory = new Memory();
  private decisions = 0;
  private readonly variant: string;

  constructor(deck: ChimeraDeck, private readonly seat = 0) {
    this.deck = artworkDeck(deck);
    this.variant = this.deck.main.includes(C.branded) ? 'branded' : this.deck.main.includes(C.hallowed)
      ? 'azamina' : this.deck.main.includes(C.prison) ? 'unchained' : 'meta';
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state.prompt) return null;
    const seat = state.prompt.player ?? this.seat;
    const { announceCards, ...prompt } = state.prompt;
    const view = artworkView({ ...state, prompt });
    this.memory.observe(state.turn, seat, messages);
    const decision = new Policy(view, { ...view.prompt, announceCards }, this.memory, seat, this.deck).decide();
    this.memory.hint = 0;
    this.decisions++;
    return decision;
  }

  status() {
    return { program: 'chimera' as const, variant: this.variant, decisions: this.decisions,
      turn: this.memory.turn, locks: { fusionOnly: this.memory.fusionOnly, otherExtra: this.memory.otherExtra } };
  }
}
