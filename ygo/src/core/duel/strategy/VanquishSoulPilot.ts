import { zeusBase, zeusGain, zeusMaterial, zeusWipe } from './SharedZeusPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L,
  parseNativeMessages,
  resolvePromptCardCode,
  isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt,
  guardNormalSummon,
  guardHandTrapPhase,
  guardGenericEffectYn,
  guardTurnOneExtraSummon,
  guardBossCostScore,
  canSafelyAttackTarget,
  solveWeightedTribute,
  solveSelectSum,
  type GuardrailCard,
  type GuardrailPrompt,
  type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { PublicBattleMemory, publicBattleAttackValue, publicBattlePosition, publicMonsterView, publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const VANQUISH_SOUL_CARDS = {
  mask: 2061963, // No.104 假面魔蹈士 闪光
  specter: 6083904, // 妖光之布罗肯恶魔
  druis: 6637331, // 深渊之兽 德鲁伊鳞虫
  tornado: 6983839, // 龙卷龙
  seventh: 7477101, // 时空之七皇
  apple: 7925734, // 连接苹果
  photonLord: 8165596, // No.90 银河眼光子卿
  jiaolong: 9091064, // 征服斗魂 蛟龙
  popper: 11481610, // 娱乐伙伴弹出
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  blast: 16643334, // 辉光龙 光子爆龙
  sanaphond: 23085002, // No.68 魔天牢 桑达尔丰
  maxx: 23434538, // 增殖的G
  crow: 24508238, // D.D.乌鸦
  talent: 25311006, // 三战之才
  continueVS: 27345070, // 征服斗魂 继续
  ripper: 27420823, // K9-17号 “撕裂者”
  rock: 28168628, // 斗神的虚像
  jokull: 28642461, // K9-66a号 霜妖
  madLove: 29280200, // 征服斗魂 狂爱博士
  sp: 29301450, // S：P小夜骑士
  razen: 29302858, // 征服斗魂 螺禅
  ripperM: 31286915, // K9-EX “撕裂者/千年鼬”
  tiras: 31386180, // 始祖守护者 提拉斯
  rota: 32807846, // 增援
  magna: 33854624, // 深渊之兽 玛格巨龙
  nash: 34876719, // 伟人庇护战车骑士
  start: 35550352, // 向征服斗魂进发！
  infinity: 36270527, // 无限与有限之无垢大艺术
  citrinitas: 37279096, // 无垢大艺术-「黄昏之变幻」
  impulse: 38339996, // 救援ACE队 脉冲灭火员
  sengenjin: 38775407, // 从千年长眠中觉醒的原人
  vallon: 40673853, // 超念铳士 瓦隆
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  flare: 44405066, // 真红眼钢炎龙
  dragluxion: 44698398, // 神影金龙 光速子龙
  exciton: 46772449, // 励辉士 入魔蝇王
  noroi: 47960073, // K9-04号 咒
  gagaga: 48393693, // 我我我少女-零零通话
  shadow: 49456901, // 混沌No.104 假面魔蹈士 阴影
  release: 53792930, // K9-EX强制解除
  stake: 54562327, // 赌上你的灵魂！
  hound: 54919528, // K9-ØØ号 “猎犬”
  lantern: 55031170, // K9-66b号 灯鬼
  pluton: 55688914, // 征服斗魂 普鲁同HG
  redHand: 55888045, // 混沌No.106 熔岩掌 巨手·红掌
  doomed: 58071334, // 蛇眼原罪龙
  ogre: 59438930, // 幽鬼兔
  cestus: 59627393, // No.105 燃烧拳击手 流星之指套拳士
  snow: 60883493, // 征服斗魂 里螺旋流雪风
  chaosNash: 61374414, // 混沌超量 伟人庇护混沌骑士
  purification: 62368221, // 净化与腐败之无垢大艺术
  temple: 63017368, // 石版神殿
  giantHand: 63746411, // No.106 巨岩掌 巨手
  garunix: 64182380, // 炎王神 大鹏不死鸟·永炎
  fireAttacker: 64612053, // 救援ACE队 空中灭火机
  ip: 65741786, // I：P百变莱娜
  pantera: 66401502, // 征服斗魂 潘特拉
  jacks: 67515699, // K9-666号 “杰克组合”
  durendal: 69840739, // 古遗物-恒常剑
  beast: 71100270, // 百鬼罗刹的大饕兽
  belle: 73642296, // 屋敷童
  golem: 74169516, // 守护千年珍宝的石人
  saryuja: 74997493, // 锁龙蛇-骷髅四面鬼
  rocks: 77894049, // 征服斗魂 洛克斯
  veidos: 78783557, // 灭亡龙 威多释
  hope: 79791695, // 混沌超量 冀望皇龙 混沌异晶龙
  k9Case: 80181649, // “K9案件”
  castel: 82633039, // 鸟铳士 卡斯泰尔
  prosperity: 84211599, // 金满而谦虚之壶
  smallWorld: 89558743, // 小世界现象
  werewolf: 90303227, // K9-EX “狼人”
  zeus: 90448279, // 天霆号 阿宙斯
  lupus: 91025875, // K9-ØØ号 野狼
  valius: 91073013, // 征服斗魂 龙帝 瓦利乌斯
  shifter: 91800273, // 次元吸引者
  dust: 91951471, // 征服斗魂 螺旋流辻风
  izuna: 92248362, // K9-17号 饭纲
  bounzer: 92661479, // 光子飞奔保镖
  borger: 92895501, // 征服斗魂 重型电子人
  typhon: 93039339, // 灾厄之星 提·丰
  hollie: 93156774, // 征服斗魂 霍丽·苏
  dogoran: 93332803, // 怒炎坏兽 多哥兰
  odin: 93483212, // 极神圣帝 奥丁
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  droll: 94145021, // 小丑与锁鸟
  unification: 99753860, // 结合与乖离之无垢大艺术
  accesscode: 86066372, // 访问码语者
  imperm: 10045474, // 无限泡影
  veiler: 97268402, // 效果遮蒙者
};
const C = VANQUISH_SOUL_CARDS;

// 提示中的卡片常常只有地址。实场数值优先，缺项才查印刷值，阶级和连接数不计作等级。
const printed: Record<number, [attribute: number, level: number, attack: number, defense: number, race: number]> = {
  [C.mask]: [16, 0, 2700, 1200, 2],
  [C.specter]: [4, 6, 2000, 2000, 8],
  [C.druis]: [32, 6, 2500, 2000, 8192],
  [C.tornado]: [8, 0, 2100, 2000, 8388608],
  [C.apple]: [4, 1, 0, 0, 16777216],
  [C.photonLord]: [16, 0, 2500, 3000, 1],
  [C.jiaolong]: [4, 5, 2400, 2100, 8388608],
  [C.ash]: [4, 3, 0, 1800, 16],
  [C.blast]: [16, 0, 1800, 2500, 8192],
  [C.sanaphond]: [32, 0, 2100, 2700, 256],
  [C.maxx]: [1, 2, 500, 200, 2048],
  [C.crow]: [32, 1, 100, 100, 512],
  [C.ripper]: [8, 0, 2300, 1800, 1],
  [C.rock]: [32, 0, 0, 0, 256],
  [C.jokull]: [32, 5, 2000, 1900, 64],
  [C.madLove]: [32, 4, 1200, 2000, 8],
  [C.sp]: [32, 0, 1600, 0, 1],
  [C.razen]: [4, 4, 1800, 1500, 1],
  [C.ripperM]: [8, 0, 3100, 2600, 16384],
  [C.tiras]: [16, 0, 2600, 1700, 4],
  [C.magna]: [32, 6, 2500, 2000, 8192],
  [C.nash]: [2, 0, 1700, 2700, 64],
  [C.infinity]: [1, 8, 1000, 2400, 1],
  [C.impulse]: [4, 3, 1500, 1500, 1],
  [C.sengenjin]: [1, 8, 2750, 2500, 32768],
  [C.vallon]: [32, 0, 2500, 2200, 1048576],
  [C.fuwalos]: [8, 4, 100, 600, 512],
  [C.flare]: [32, 0, 2800, 2400, 8192],
  [C.dragluxion]: [16, 0, 2500, 3000, 8192],
  [C.exciton]: [16, 0, 1900, 0, 8],
  [C.noroi]: [1, 5, 2200, 1500, 32],
  [C.gagaga]: [32, 3, 1000, 800, 2],
  [C.shadow]: [32, 0, 3000, 1500, 2],
  [C.hound]: [16, 0, 2500, 2500, 32768],
  [C.lantern]: [32, 5, 2000, 1900, 128],
  [C.pluton]: [4, 6, 0, 0, 16],
  [C.redHand]: [1, 0, 2600, 2000, 256],
  [C.doomed]: [4, 8, 3000, 2500, 8192],
  [C.ogre]: [16, 3, 0, 1800, 1048576],
  [C.cestus]: [4, 0, 2500, 1600, 1],
  [C.chaosNash]: [2, 0, 2000, 3000, 64],
  [C.purification]: [8, 8, 1000, 2100, 8192],
  [C.giantHand]: [1, 0, 2000, 2000, 256],
  [C.garunix]: [4, 0, 3000, 2000, 128],
  [C.fireAttacker]: [4, 6, 2200, 2200, 32],
  [C.ip]: [32, 0, 800, 0, 16777216],
  [C.pantera]: [1, 4, 1700, 1900, 32768],
  [C.jacks]: [32, 0, 2600, 2500, 8],
  [C.durendal]: [16, 0, 2400, 2100, 4],
  [C.beast]: [32, 0, 2700, 0, 8],
  [C.belle]: [1, 3, 0, 1800, 16],
  [C.golem]: [1, 6, 2000, 2200, 256],
  [C.saryuja]: [1, 0, 2800, 0, 8192],
  [C.rocks]: [32, 0, 2000, 2500, 128],
  [C.veidos]: [32, 9, 2800, 1500, 128],
  [C.hope]: [32, 0, 0, 0, 8192],
  [C.castel]: [8, 0, 2000, 1500, 512],
  [C.werewolf]: [16, 0, 3300, 2500, 32768],
  [C.zeus]: [16, 0, 3000, 3000, 32],
  [C.lupus]: [1, 5, 2300, 200, 32768],
  [C.valius]: [1, 8, 3000, 1500, 8192],
  [C.shifter]: [32, 6, 1200, 2200, 2],
  [C.izuna]: [1, 5, 2100, 1600, 1],
  [C.bounzer]: [16, 0, 2700, 2000, 1],
  [C.borger]: [32, 7, 2500, 1500, 32],
  [C.typhon]: [32, 0, 2900, 2900, 8],
  [C.hollie]: [1, 5, 500, 2200, 1048576],
  [C.dogoran]: [4, 8, 3000, 1200, 65536],
  [C.odin]: [16, 10, 4000, 3500, 4],
  [C.dingirsu]: [32, 0, 2600, 2100, 32],
  [C.droll]: [8, 1, 0, 0, 2],
  [C.unification]: [4, 8, 1000, 1800, 2],
  [C.accesscode]: [32, 0, 2300, 0, 16777216],
  [C.veiler]: [16, 1, 0, 0, 2],
};

export interface VanquishSoulDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  description?: number | string;
  status?: number;
  equipped?: boolean;
  direct?: boolean | number;
  forced?: boolean;
  overlays?: readonly number[];
  tribute?: number;
  parameter?: number;
  available?: number;
}
interface Choice {
  label: string;
  value: number;
  card?: Card | null;
  descriptionId?: number;
}
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  count?: number;
  target?: number;
  mode?: number;
  hint?: number | string;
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
  seat?: number;
}
type Decision = { answer: NativeAnswer; reason: string; code?: number };
type Link = { code: number; owner: number; location: number; effect: number; targets: Place[]; negated?: boolean };
const EARTH = 1,
  FIRE = 4,
  DARK = 32;
const colors = [FIRE, DARK, EARTH];
const vs = [C.razen, C.madLove, C.jiaolong, C.hollie, C.borger, C.valius, C.pantera, C.pluton, C.rocks];
const k9 = [C.izuna, C.lupus, C.jokull, C.lantern, C.noroi];
const bosses = [
  C.ripper,
  C.hound,
  C.ripperM,
  C.werewolf,
  C.nash,
  C.photonLord,
  C.valius,
  C.borger,
  C.hollie,
  C.zeus,
  C.sp,
  C.rock,
  C.accesscode,
  C.typhon,
];
const boss = (c: GuardrailCard) => bosses.includes(c.code) && !c.disabled;
const same = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const column = (c: Place) => {
  const x = c.sequence === 5 ? 1 : c.sequence === 6 ? 3 : c.sequence;
  return c.controller ? 4 - x : x;
};
function facts(c: Card) {
  const [attribute, level, attack, defense] = printed[c.code] ?? [0, 0, 0, 0, 0];
  return {
    ...c,
    attribute: c.attribute || attribute,
    level: c.level ?? level,
    attack: c.attack ?? c.baseAttack ?? attack,
    defense: c.defense ?? defense,
    disabled: !!(c.disabled || (c.status ?? 0) & 1),
  };
}
type Body = ReturnType<typeof facts>;
const fail = (why: string): never => {
  throw new Error('VanquishSoulPilot: ' + why);
};
const uint = (x: number) => Number.isSafeInteger(x) && x >= 0;
const rank = <T>(xs: readonly T[], score: (x: T) => number) =>
  xs.map((x, i) => ({ x, i, score: score(x) })).sort((a, b) => b.score - a.score);
const desc = (x: Choice) => Number(x.descriptionId || x.card?.description || Number(x.label) || 0);
const effect = (code: number, d: number) => (Math.floor(d / 16) === code ? d % 16 : 0);
const commands: Record<string, string> = {
  通常召唤: 'normal',
  特殊召唤: 'special',
  改变表示形式: 'position',
  反转召唤: 'flip',
  覆盖怪兽: 'monsterSet',
  '覆盖魔法／陷阱': 'set',
  发动: 'activate',
  连锁发动: 'activate',
  攻击: 'attack',
  直接攻击: 'attack',
  进入战斗阶段: 'battle',
  '进入主要阶段 2': 'main2',
  结束回合: 'end',
  '不连锁／继续': 'pass',
  洗切手牌: 'shuffle',
};

class Memory {
  constructor(readonly combat = new PublicBattleMemory()) {}
  turn = -1;
  cursor = 0;
  chain = new Map<number, Link>();
  solving = 0;
  tax = false;
  droll = false;
  handTrigger = false;
  monsterTrigger = false;
  hint = 0;
  source = 0;
  intent?: { action: string; card: Body; index: number };
  placement = 0;
  get current() {
    return this.chain.get(this.solving) ?? [...this.chain.values()].at(-1);
  }

  observe(turn: number, seat: number, history?: readonly NativeMessage[]) {
    const rewound = history && history.length < this.cursor;
    if (this.turn !== turn || rewound) {
      const cursor = history && !rewound ? this.cursor : 0;
      Object.assign(this, new Memory(rewound ? undefined : this.combat), { turn, cursor });
    }
    if (!history) return;
    for (const msg of history.slice(this.cursor)) {
      if (!/^(?:[\da-f]{2})+$/i.test(msg.raw) || parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode)
        fail('invalid native message');
      this.combat.observe(msg, seat);
      const b = Uint8Array.from(msg.raw.match(/../g)!, h => parseInt(h, 16));
      if (b.length === 1 && msg.opcode === 2) continue; // redacted private opponent hint from host harness
      if (
        (msg.opcode === 70 && b.length < 17) ||
        (msg.opcode === 2 && b.length < 7) ||
        ([72, 73, 75, 76].includes(msg.opcode) && b.length < 2)
      )
        fail('truncated native event');
      if (msg.opcode === 2 && b[2] === seat) {
        const word = new DataView(b.buffer).getUint32(3, true);
        if (b[1] === 3) this.hint = word;
        if ([2, 10].includes(b[1])) this.source = artworkCode(word);
      }
      if (msg.opcode === 83) {
        const end = 2 + b[1] * 4;
        if (b.length < 2 || b.length < end) fail('invalid target list');
        for (let i = 2; i < end; i += 4)
          this.current?.targets.push({ controller: b[i] ^ seat, location: b[i + 1], sequence: b[i + 2] });
      }
      for (const e of parseNativeMessages([msg])) {
        switch (e.kind) {
          case 'new_turn':
            Object.assign(this, new Memory(this.combat), { turn });
            break;
          case 'chaining':
            this.chain.set(e.chainIndex, { code: e.code, owner: e.controller ^ seat, location: e.location, effect: effect(e.code, e.desc), targets: [] });
            if (e.controller !== seat && (e.location === L.MZ || printed[e.code])) {
              this.monsterTrigger = true;
              if (e.location === L.HAND || e.location === L.GY) this.handTrigger = true;
            }
            break;
          case 'chain_solving':
            this.solving = e.chainIndex;
            break;
          case 'chain_negated': {
            const link = this.chain.get(e.chainIndex);
            if (link) link.negated = true;
            break;
          }
          case 'chain_solved': {
            const link = this.chain.get(e.chainIndex || this.solving);
            if (link && !link.negated) {
              if (link.owner && [C.maxx, C.fuwalos].includes(link.code)) this.tax = true;
              if (link.code === C.droll) this.droll = true;
            }
            this.chain.delete(e.chainIndex || this.solving);
            this.solving = 0;
            break;
          }
          case 'chain_end':
            this.chain.clear();
            this.solving = this.source = this.hint = this.placement = 0;
            this.intent = undefined;
            break;
        }
      }
    }
    this.cursor = history.length;
  }
}

class Policy {
  readonly cards: Body[];
  readonly hand: Body[];
  readonly board: Body[];
  readonly foes: Body[];
  readonly monsters: Body[];
  readonly grave: Body[];
  readonly own: boolean;
  readonly enemyLP: number;
  readonly hint: number;
  readonly src: number;
  readonly seat: number;
  readonly counts = new Map<number, number>();
  constructor(
    readonly state: State,
    readonly p: Prompt,
    readonly m: Memory,
    readonly deck: VanquishSoulDeck,
    seat: number,
  ) {
    this.seat = seat;
    this.cards = state.cards.map(c => facts({ ...c, controller: c.controller ^ seat }));
    const zone = (loc: number) => this.cards.filter(c => !c.controller && c.location === loc);
    this.hand = zone(L.HAND);
    this.board = zone(L.MZ);
    this.grave = zone(L.GY);
    this.foes = this.cards.filter(c => c.controller && (c.location === L.MZ || c.location === L.SZ));
    this.monsters = this.foes.filter(c => c.location === L.MZ);
    this.own = state.turnPlayer === seat;
    this.enemyLP = state.lp[seat ^ 1];
    this.hint = Number(p.hint) || m.hint;
    const described = p.description && p.description >= 0x10000 ? Math.floor(p.description / 16) : 0;
    this.src =
      resolvePromptCardCode(p) ||
      described ||
      (m.solving && m.current?.code) ||
      m.intent?.card.code ||
      m.source ||
      m.current?.code ||
      0;
    for (const c of this.hand) this.counts.set(c.attribute, this.count(c.attribute) + 1);
  }
  card(raw: Card) {
    const c = { ...raw, controller: raw.controller ^ this.seat };
    return facts({ ...this.cards.find(x => same(x, c) && x.code === c.code), ...c });
  }
  count(a: number) {
    return this.counts.get(a) ?? 0;
  }
  has(id: number, xs = this.hand) {
    return xs.some(c => c.code === id);
  }
  threatened(c: Card) {
    return [...this.m.chain.values()].some(e => e.owner && !e.negated && e.targets.some(t => same(c, t)));
  }
  attacker(c: Body) {
    return this.m.combat.attacker(c, this.deck.extra.includes(c.code));
  }
  get battle() {
    return this.state.phase >= 8 && this.state.phase <= 128;
  }
  get trio() {
    return colors.every(a => this.count(a));
  }
  get enemy() {
    return this.m.current?.owner === 1 && !this.m.current.negated;
  }
  get locked() {
    return this.m.droll;
  }
  get tax() {
    return this.m.tax && this.board.some(c => boss(c) || vs.includes(c.code));
  }
  get trigger() {
    return this.has(C.jiaolong) && !this.tax;
  }
  value(value: number, reason: string, code = this.src): Decision {
    return { answer: { value }, reason, code };
  }
  pick(indices: number[], reason: string): Decision {
    return { answer: { indices }, reason, code: this.src };
  }
  stop(reason: string): Decision {
    return { answer: { cancel: true }, reason, code: this.src };
  }

  // 保留三色和蛟龙需要的第二张炎。展示不消耗手卡，换人时同时计入弹回的属性。
  loss(c: Body, returning?: Body) {
    if (!colors.includes(c.attribute) || c.attribute === returning?.attribute) return 0;
    if (this.count(c.attribute) <= 1) return 500;
    return c.attribute === FIRE && this.count(FIRE) === 2 && (this.trigger || this.has(C.jiaolong, this.board))
      ? 230
      : 0;
  }
  search(c: Body) {
    const id = c.code;
    const missing = colors.includes(c.attribute) && !this.count(c.attribute);
    const duplicate = this.has(id);
    const starter = !this.has(C.razen) && !this.has(C.razen, this.board);
    let score = missing ? 180 : 0;
    if (c.attribute === FIRE && this.count(FIRE) === 1 && this.has(C.jiaolong, this.board)) score += 135;
    if (duplicate) score -= 115;
    if (id === C.razen) score += starter ? 175 : 55;
    if (id === C.hollie) score += this.count(FIRE) && this.count(DARK) ? 160 : 110;
    if (id === C.borger) score += this.enemyLP <= 1500 ? 190 : 115;
    if (id === C.valius) score += this.count(FIRE) && this.count(DARK) ? 125 : 65;
    if (id === C.jiaolong) score += this.count(FIRE) >= 2 ? 145 : 80;
    if (id === C.madLove) score += 90;
    if (id === C.start) score += this.cards.some(x => !x.controller && x.code === id && x.location === L.SZ) ? 0 : 175;
    if (id === C.snow) score += this.trio ? 220 : 110;
    if (id === C.dust) score += this.monsters.length ? 200 : 80;
    if (id === C.continueVS && this.grave.some(x => vs.includes(x.code))) score += 145;
    if (id === C.pantera && this.foes.length > this.monsters.length) score += 105;
    return score;
  }
  deploy(c: Body) {
    if (c.code === C.razen) return this.locked ? 105 : 230;
    if (c.code === C.madLove) return this.locked ? 90 : 200;
    if (c.code === C.hollie && this.count(FIRE) && this.count(DARK)) return 190;
    if (c.code === C.valius && this.trio && this.foes.length) return 195;
    if (c.code === C.jiaolong && this.count(FIRE) >= 2) return 170;
    return 40 + c.attack / 50;
  }
  remaining(id: number) {
    return (
      this.deck.main.filter(x => x === id).length -
      this.cards.filter(x => !x.controller && x.location !== L.DECK && x.code === id).length
    );
  }
  // 小世界现象的两段连接都必须恰有一项印刷值相同。
  bridge(id: number) {
    const matches = (a: number, b: number) =>
      printed[a] && printed[b] && printed[a].filter((v, i) => printed[b][i] === v).length === 1;
    const goal = vs.filter(x => this.remaining(x) > 0);
    const payoff = (mid: number) =>
      Math.max(
        0,
        ...goal
          .filter(x => matches(mid, x))
          .map(code => this.search(facts({ code, controller: 0, location: L.DECK, sequence: 0 }))),
      );
    return {
      payoff: payoff(id),
      route: Math.max(0, ...this.deck.main.filter(mid => this.remaining(mid) > 0 && matches(id, mid)).map(payoff)),
    };
  }
  stake(c: Body) {
    return Math.max(
      0,
      ...this.deck.main
        .filter(id => vs.includes(id) && id !== c.code && printed[id][0] === c.attribute && this.remaining(id) > 0)
        .map(code => this.deploy(facts({ controller: 0, location: L.DECK, sequence: 0, code }))),
    );
  }
  k9Search(c: Body) {
    const id = c.code;
    if (this.src === C.izuna) return id === C.lupus ? 490 : id === C.release ? 220 : 10;
    if (this.src === C.noroi) return id === C.jokull ? 460 : id === C.lantern ? 420 : 250;
    if (id === C.release) return this.has(id) ? 20 : 350;
    if (id === C.k9Case) return this.has(id) ? 10 : 380;
    let score = this.has(id) ? -100 : 0;
    if (id === C.jokull) score += this.hand.some(x => x.level === 5) ? 400 : 170;
    if (id === C.lantern) score += this.grave.some(x => k9.includes(x.code) && x.code !== id) ? 410 : 165;
    if (id === C.izuna) score += this.m.handTrigger ? 450 : 270;
    if (id === C.noroi) score += this.board.length ? 110 : 310;
    if (!this.count(c.attribute)) score += 45;
    return score;
  }

  swapValue(c: Body, returning: Body) {
    if (this.threatened(returning)) return 950;
    if (this.tax) return -1;
    const available = (a: number) => this.count(a) - Number(c.attribute === a) + Number(returning.attribute === a);
    const ready =
      c.code === C.valius
        ? colors.every(available) && this.foes.length > 0
        : available(DARK) || (this.enemyLP <= 1500 && available(EARTH) && available(FIRE));
    if (!ready && !returning.disabled) return -50;
    return (
      (returning.disabled ? 340 : 215) -
      this.loss(c, returning) / 2 -
      (boss(returning) ? 250 : 0) +
      (returning.code === C.razen ? 20 : 0)
    );
  }
  columnGain(c: Body, location: number) {
    const aligned = (x: Body) => x.location === location && column(x) === column(c);
    return this.foes.filter(aligned).length - this.cards.filter(x => !x.controller && aligned(x) && !same(x, c)).length;
  }
  activate(c: Body, n: number) {
    const id = c.code,
      field = this.foes.length,
      monsters = this.monsters.length;
    const targeted = this.threatened(c);
    if (!guardHandTrapPhase(id, this.own, this.state.phase, this.state.phase === 512)) return -1;
    if (
      guardGenericEffectYn(id, id * 16 + n, {
        hasFoeAnyCard: !!field,
        hasFoeFaceUpMonster: this.monsters.some(face),
        foeGyLength: this.cards.filter(x => x.controller && x.location === L.GY).length,
      }) === false
    )
      return -1;
    if (c.disabled && c.location === L.MZ) return -1;
    const draw = this.locked ? -1 : 365;
    const preserve = targeted || this.trigger || (this.enemy && this.m.current?.targets.length === 0);
    switch (id) {
      case C.razen:
        if (!n) return draw;
        if (n === 1) return preserve ? 265 : -1;
        return this.columnGain(c, L.MZ) > 0 ? 490 : -1;
      case C.madLove:
        if (!n) return draw;
        if (n === 1) return monsters && (this.battle || this.trigger || this.enemy) ? 175 : -1;
        return this.monsters.some(
          x =>
            face(x) &&
            !(x.type! & 0x4000000) &&
            this.board.every(y => !face(y) || !!((y.type ?? 0) & 0x4000000) || y.defense >= x.defense),
        )
          ? 440
          : -1;
      case C.pantera:
        if (!n) return this.tax ? -1 : 335;
        return n === 2 ? (this.columnGain(c, L.SZ) > 0 ? 460 : -1) : this.battle || this.trigger ? 165 : -1;
      case C.pluton:
        return !n ? 130 : this.battle || this.trigger ? (n === 2 ? 200 : 120) : -1;
      case C.borger:
      case C.valius:
        if (!n)
          return Math.max(
            -1,
            ...this.board.filter(x => vs.includes(x.code) && x.code !== id).map(x => this.swapValue(c, x)),
          );
        if (id === C.borger) return n === 1 ? draw : this.enemyLP <= 1500 ? 1200 : 155;
        return n === 2 ? (field ? 485 : -1) : preserve ? 390 : -1;
      case C.jiaolong:
        if (!n) return this.tax ? -1 : 395;
        return n === 2 ? draw : monsters && this.battle ? 235 : -1;
      case C.hollie:
        if (!n) {
          if (this.tax) return -1;
          if (
            this.trio &&
            this.loss(c) &&
            this.cards.some(x => !x.controller && x.code === C.snow && x.location === L.SZ) &&
            monsters
          )
            return -1;
          return this.count(FIRE) && this.count(DARK) ? 350 : this.trigger ? 310 : 185;
        }
        if (n === 1) return monsters ? (this.own ? 325 : 465) : -1;
        return this.tax ? -1 : 410;
      case C.rock:
        if (n === 1) return this.grave.some(x => vs.includes(x.code) && !this.count(x.attribute)) ? 395 : 245;
        return this.tax
          ? -1
          : this.hand.some(x => [C.razen, C.madLove].includes(x.code))
            ? 330
            : this.hand.some(x => vs.includes(x.code) && !this.loss(x))
              ? 160
              : -1;
      case C.stake:
        return this.tax ? -1 : 355;
      case C.start:
        return this.p.description === 96 || n || c.location === L.HAND ? 375 : draw;
      case C.snow: {
        if (n === 1) return this.hand.some(x => vs.includes(x.code)) && !this.tax ? 220 : -1;
        if (n === 2) return monsters > this.board.filter(x => !vs.includes(x.code)).length ? 420 : -1;
        const damage = [0, 400, 1000, 1800][colors.filter(a => this.count(a)).length];
        return damage >= this.enemyLP
          ? 1150
          : (this.trio && monsters) || (this.enemy && this.board.some(x => this.threatened(x)))
            ? 400
            : -1;
      }
      case C.dust:
        return monsters && (this.own || this.enemy || this.battle) ? 410 : -1;
      case C.continueVS:
        return this.grave.some(x => vs.includes(x.code)) ? 275 : -1;
      case C.izuna:
        return c.location === L.MZ ? 420 : this.tax ? -1 : 480;
      case C.lupus:
        return this.tax && !this.board.some(x => x.level === 5) ? -1 : 460;
      case C.jokull:
      case C.lantern:
        if (c.location === L.MZ) return draw;
        if (this.tax) return -1;
        if (
          id === C.jokull &&
          !this.hand.some(x => x.level === 5 && !same(x, c) && (k9.includes(x.code) || !this.loss(x))) &&
          this.trio
        )
          return -1;
        return 320;
      case C.noroi:
        return n === 2 || this.tax ? -1 : 340;
      case C.k9Case:
        return n === 2 ? 340 : draw;
      case C.ripper:
        return n === 1 ? 990 : n === 2 ? 360 : c.overlays?.length === 1 && !this.m.monsterTrigger ? -1 : draw;
      case C.release:
        return c.location === L.GY || n === 2
          ? 370
          : this.board.some(x => k9Boss(x.code) && this.threatened(x)) || (field && (this.enemy || this.own))
            ? 445
            : -1;
      case C.werewolf:
        return !this.own || field || this.cards.some(x => x.controller && x.location === L.GY) ? 540 : -1;
      case C.ripperM:
        return n && field + 1 < this.board.length && !targeted ? -1 : 550;
      case C.jacks:
      case C.nash:
      case C.typhon:
      case C.castel:
        return monsters ? 455 : -1;
      case C.hound:
      case C.rocks:
        return field ? 430 : -1;
      case C.tornado:
        return field > monsters ? 390 : -1;
      case C.zeus: {
        const links = [...this.m.chain].map(([index, e]) => ({
          ...e, card: e.code, key: String(index), disabled: e.negated,
        }));
        return n === 2 || zeusWipe(c, links, zeusGain(this.cards, c) >= 60) ? 495 : -1;
      }
      case C.exciton:
        return field && (targeted || field >= this.board.length) ? 495 : -1;
      case C.sp:
        return n ? (monsters && this.enemy ? 470 : -1) : 430;
      case C.ip:
        return monsters && this.enemy ? 350 : -1;
      case C.accesscode:
        return !n || field ? 415 : -1;
      case C.ash:
      case C.belle:
      case C.ogre:
      case C.droll:
        return this.m.current && !this.enemy ? -1 : id === C.droll && this.own ? -1 : 610;
      case C.maxx:
      case C.fuwalos:
        return 420;
      case C.imperm:
      case C.veiler:
        return monsters && this.enemy ? 510 : -1;
      case C.crow:
      case C.magna:
      case C.druis:
        return c.location !== L.HAND || this.enemy || (this.own && field) ? 260 : -1;
      case C.shifter:
        return this.own || this.grave.length ? -1 : 390;
      case C.rota:
      case C.seventh:
      case C.prosperity:
      case C.smallWorld:
        return this.locked ? -1 : id === C.rota ? 385 : 285;
      case C.popper:
        return this.state.lp[this.seat] > (this.hand.length - 1) * 1000 &&
          !this.locked &&
          this.hand.some(x => x.code !== id && !this.loss(x))
          ? 115
          : -1;
      case C.mask:
        return this.battle && this.enemy ? 500 : -1;
      case C.durendal:
        return this.enemy && field > monsters ? 305 : -1;
      case C.garunix:
        return monsters >= this.board.length ? 300 : -1;
      case C.dingirsu:
        return field || n ? 375 : -1;
      case C.photonLord:
      case C.bounzer:
      case C.giantHand:
      case C.redHand:
        return 510;
      case C.sengenjin:
      case C.golem:
        if (n === 3) return draw;
        if (n === 1) return this.tax || this.state.lp[this.seat] <= 2000 ? -1 : 225;
        return this.loss(c) && this.board.some(x => vs.includes(x.code)) ? -1 : 180;
      case C.infinity:
      case C.purification:
        if (c.location === L.MZ) return monsters ? 295 : -1;
        if (c.location === L.BANISHED) return this.tax ? -1 : 190;
        return this.locked || (this.trio && this.loss(c)) ? -1 : 225;
      case C.unification:
        if (n === 2) return draw;
        return this.tax || (this.trio && this.loss(c)) ? -1 : 180;
      case C.impulse:
      case C.fireAttacker:
      case C.specter:
      case C.veidos:
      case C.gagaga:
      case C.apple:
      case C.temple:
      case C.citrinitas:
      case C.dragluxion:
      case C.talent:
      case C.chaosNash:
      case C.saryuja:
      case C.sanaphond:
      case C.blast:
      case C.tiras:
      case C.flare:
      case C.hope:
      case C.vallon:
      case C.beast:
      case C.shadow:
      case C.cestus:
      case C.doomed:
        return this.tax && c.location === L.HAND ? -1 : 125;
      default:
        return -1;
    }
  }

  special(c: Body) {
    const id = c.code;
    const guard = guardTurnOneExtraSummon(id, this.state.turn);
    if (guard !== undefined) return guard;
    if (id === C.dogoran) return this.monsters.length ? 450 : -1;
    if (this.tax && ![C.ripper, C.zeus, C.typhon].includes(id)) return -1;
    const pressure = this.monsters.length > 0;
    switch (id) {
      case C.ripper:
        return this.has(id, this.board) ? -1 : this.locked && pressure ? 225 : 355;
      case C.hound:
        return !this.own || !pressure ? 270 : 185;
      case C.jacks:
        return pressure ? 330 : -1;
      case C.nash:
        return pressure ? 345 : 240;
      case C.photonLord:
        return 320;
      case C.rock:
        return this.has(id, this.board) || !this.board.some(x => vs.includes(x.code) && !boss(x))
          ? -1
          : this.board.some(x => x.disabled && vs.includes(x.code))
            ? 345
            : 245;
      case C.rocks:
        return pressure && this.board.some(x => vs.includes(x.code) && !boss(x)) ? 193 : -1;
      case C.sp:
        return pressure && this.board.filter(x => !boss(x)).length >= 2 ? 245 : -1;
      case C.ip:
        return this.board.filter(x => !boss(x)).length >= 2 ? 155 : -1;
      case C.zeus:
        return this.state.phase === 256 && this.foes.length &&
          (!this.board.length || this.board.some(x => zeusBase(x) && zeusGain(this.cards, x) >= 60)) ? 370 : -1;
      case C.typhon:
        return pressure && !this.board.some(boss) ? 95 : -1;
      case C.accesscode:
        return pressure ? 280 : 115;
      case C.exciton:
      case C.garunix:
        return this.monsters.length > this.board.length ? 325 : -1;
      case C.chaosNash:
        return this.board.some(x => x.code === C.nash && !x.overlays?.length) ? 210 : -1;
      case C.bounzer:
      case C.giantHand:
      case C.durendal:
      case C.sanaphond:
        return 180;
      case C.dingirsu:
      case C.castel:
      case C.tornado:
      case C.doomed:
      case C.dragluxion:
      case C.vallon:
      case C.beast:
      case C.flare:
      case C.hope:
        return this.foes.length ? 145 : -1;
      default:
        return vs.includes(id) || k9.includes(id) ? 195 : -1;
    }
  }

  command(): Decision {
    const { opcode: op } = this.p;
    const menu = [...(this.p.choices ?? [])];
    if (op === 11 && this.p.toBp) menu.push({ label: '进入战斗阶段', value: 6 });
    if (op === 10 && this.p.toM2) menu.push({ label: '进入主要阶段 2', value: 2 });
    if (this.p.toEp) menu.push({ label: '结束回合', value: op === 10 ? 3 : 7 });
    const defenders = this.m.combat.defenders(this.monsters);
    if (op === 10) this.m.combat.menu(this.state.turn, this.monsters, this.p);
    const rows = menu.map(x => {
      const c = x.card && this.card(x.card);
      const action =
        op === 16
          ? c
            ? 'activate'
            : x.value === -1
              ? 'pass'
              : undefined
          : (commands[x.label] ??
            (op === 11
              ? ['normal', 'special', 'position', 'monsterSet', 'set', 'activate', 'battle', 'end', 'shuffle']
              : ['activate', 'attack', 'main2', 'end'])[x.value & 0xffff]);
      if (!action || c?.controller || (!c && !['pass', 'battle', 'main2', 'end', 'shuffle'].includes(action)))
        fail('invalid native command ' + x.label);
      const index = c ? effect(c.code, desc(x)) : 0;
      let score = -1;
      switch (action) {
        case 'normal':
          score =
            guardNormalSummon(c!.code, c!.level) ??
            (c!.code === C.razen ? 345 : c!.code === C.madLove ? 315 : c!.code === C.pantera ? 155 : -1);
          break;
        case 'activate':
          score = this.activate(c!, index);
          break;
        case 'special':
          score = this.special(c!);
          break;
        case 'flip':
          score = 135;
          break;
        case 'position':
          score = c!.position === 4 && c!.attack >= 1700 && this.state.phase === 4 ? 72 : -1;
          break;
        case 'set':
          score = [C.snow, C.dust, C.release, C.continueVS, C.imperm].includes(c!.code) ? 80 : -1;
          break;
        case 'attack':
          if (
            !this.m.combat.cancelled(c!) && canSafelyAttackTarget(this.attacker(c!), defenders, y => y, !!c!.direct || x.label === '直接攻击', {
              cards: this.cards,
            })
          )
            score = this.monsters.length ? 300 - c!.attack / 100 : 200 + c!.attack / 100;
          break;
        case 'battle':
          score = this.state.turn > 1 ? 40 : -1;
          break;
        case 'main2':
          score = 20;
          break;
        case 'pass':
        case 'end':
          score = 0;
          break;
        case 'shuffle':
        case 'monsterSet':
          break;
        default:
          fail('unsupported action');
      }
      return { x, action, c, index, score };
    });
    if (op === 16 && !rows.length && !this.p.forced) return this.value(-1, '无可用连锁');
    const forced = rows.some(r => r.c?.forced && (r.action !== 'attack' || this.m.combat.requiredAttack));
    const ranked = rows.filter(r => !forced || r.c?.forced).sort((a, b) => b.score - a.score);
    const required = op === 10 && this.m.combat.requiredAttack && ranked[0]?.score < 0
      ? ranked.find(r => r.action === 'attack') : undefined;
    const best = required ?? ranked[0];
    if (!best) return fail('empty native command menu');
    if (best.score < 0 && !this.p.forced && !forced && !required) {
      if (op === 16 && !this.p.forced) return this.value(-1, '保留响应');
      return fail('no safe native command');
    }
    const { x, action, c, index } = best;
    if (c && action) {
      this.m.intent = { card: c, action, index };
      this.m.placement = ['normal', 'special'].includes(action) ? c.code : 0;
      this.m.hint = this.m.source = 0;
    } else if (action !== 'pass') this.m.intent = undefined;
    return this.value(x.value, x.label + (c ? ' ' + c.code + ' / ' + index : ''), c?.code ?? 0);
  }

  cost(c: Body) {
    if (c.controller) return 600 + c.attack / 50;
    if (c.location === L.HAND) return 100 - this.loss(c) - this.search(c) / 5;
    if (c.location === L.EXTRA) return [C.ripper, C.rock, C.zeus, C.sp, C.typhon].includes(c.code) ? -200 : 80;
    if (c.location & L.OVERLAY) return c.code === C.lupus ? -100 : c.code === C.jacks ? -60 : 100;
    return guardBossCostScore(c, 0, boss) ?? (c.disabled ? 270 : k9.includes(c.code) ? 190 : 140 - c.attack / 50);
  }
  score(c: Body, material: boolean) {
    const id = c.code,
      src = this.src;
    if (src === C.zeus && c.location === L.MZ) return zeusMaterial(c);
    if (material) return this.cost(c);
    if (src === C.smallWorld && this.hint === 516) {
      if (c.location === L.HAND) return this.bridge(id).route + this.cost(c);
      if (c.location === L.DECK) return this.bridge(id).payoff - this.search(c) / 4;
    }
    if (c.controller) {
      if (c.location === L.GY || c.location === L.BANISHED) return 350 + c.attack / 50;
      if (c.location === L.HAND) return 350 + this.search(c);
      return 500 + publicFieldRemovalValue(c, undefined, { cards: this.cards }) + c.attack / 100;
    }
    if (c.location & L.OVERLAY) return this.cost(c);
    if (c.location === L.EXTRA) {
      if (src === C.release && id === C.ripperM && this.foes.length > this.board.length + 1) return 420;
      if (src === C.release) return id === C.werewolf ? 390 : id === C.ripperM ? 335 : this.special(c);
      if (src === C.prosperity) return this.cost(c);
      if (src === C.nash) return id === C.mask ? 300 : 180;
      if (src === C.chaosNash) return id === C.shadow ? 300 : 180;
      if (src === C.seventh) return id === C.cestus ? 300 : 120;
      return this.special(c);
    }
    if (c.location === L.DECK) {
      if (k9.includes(src) || [C.ripper, C.k9Case].includes(src)) return this.k9Search(c);
      if (src === C.temple && id === C.sengenjin) return 350;
      if (this.hint === 509 || [C.hollie, C.stake].includes(src)) return this.deploy(c);
      return this.search(c);
    }
    if (c.location === L.GY) {
      if (src === C.lantern) return id === C.jokull ? 340 : id === C.izuna ? 300 : 100;
      if (src === C.rock || src === C.continueVS) return this.search(c);
      return id === C.lupus ? -170 : 50;
    }
    if (c.location === L.HAND) {
      if (src === C.stake) return this.stake(c);
      if (src === C.jokull)
        return (id === C.izuna ? 550 : id === C.lantern ? 490 : k9.includes(id) ? 350 : 20) - this.loss(c) / 2;
      if (this.hint === 509 || src === C.rock || (src === C.snow && this.hint !== 516))
        return this.deploy(c) - this.loss(c) / 4;
      return this.cost(c);
    }
    if (src === C.valius || src === C.borger) {
      const swap = this.hand.find(x => x.code === src);
      if (swap && c.location === L.MZ && this.hint !== 502) return this.swapValue(swap, c);
    }
    if (src === C.release) return (this.threatened(c) ? 500 : 100) - (c.overlays?.length ?? 0) * 30;
    if (src === C.start) return this.count(c.attribute) ? 200 : 50;
    if (src === C.dust) return this.threatened(c) ? 500 : 100 + (c.defense - c.attack) / 50;
    if (src === C.sp) return guardBossCostScore(c, src, boss) ?? this.cost(c);
    return this.cost(c);
  }

  selection(): Decision {
    const p = this.p,
      op = p.opcode,
      src = this.src;
    const cards = p.cards?.map(c => this.card(c)) ?? fail('missing native candidates');
    const chosen = p.selected?.map(c => this.card(c)) ?? [];
    const min = p.min ?? 1,
      max = p.max ?? min;
    if (!uint(min) || !uint(max) || (op !== 20 && op !== 23 && min > max)) fail('invalid selection bounds');
    if (op === 20 || op === 23) {
      const indices =
        op === 20
          ? solveWeightedTribute(cards, min, max, c => this.cost(c))
          : solveSelectSum({ ...p, cards, mandatory: p.mandatory?.map(c => this.card(c)) }, c => this.cost(c));
      if (!indices && p.cancelable) return this.stop('无法支付素材');
      return this.pick(indices ?? fail('impossible material request'), '满足解放或等级合计');
    }
    if (op === 21 || op === 25)
      return this.pick(
        rank(cards, c => this.search(c)).map(r => r.i),
        '按检索价值排序',
      );
    const intent = this.m.intent;
    if (
      op === 15 &&
      (this.hint === 549 || (intent?.action === 'attack' && !p.code && !this.hint)) &&
      isBattleAttackTargetPrompt(this.own, this.battle, this.m.chain.size, min, max, cards)
    ) {
      const attacker = intent?.action === 'attack' ? intent.card : this.board.find(c => c.code === src);
      if (!attacker) return fail('missing attacker');
      const best = rank(cards, c => publicBattleAttackValue(this.attacker(attacker), c, { cards: this.cards }))[0];
      if (best.score <= 0 && p.cancelable && this.m.combat.cancel(attacker)) return this.stop('避免反伤或战斗损失');
      return this.pick([best.i], '选择安全攻击对象');
    }
    const pool = [...chosen, ...cards];
    const reveal =
      pool.every(c => c.location === L.HAND && !c.controller) &&
      (this.hint === 516 || (op === 26 && (vs.includes(src) || src === C.snow)) || (src === C.snow && max > 1));
    const material =
      !reveal &&
      !pool.every(c => c.location === L.EXTRA) &&
      (isMaterialSelectionPrompt(op, src, pool, new Set([C.sp, C.dust, C.werewolf]), new Set()) ||
        [511, 512, 513, 520, 533].includes(this.hint) ||
        (intent?.action === 'special' && pool.every(c => c.location === L.MZ)));
    if (
      op === 26 &&
      p.finishable &&
      !(
        src === C.werewolf &&
        chosen.length === 1 &&
        cards.some(x => x.controller && x.location !== chosen[0].location)
      ) &&
      !(
        reveal &&
        src === C.snow &&
        chosen.length < 3 &&
        cards.some(c => !chosen.some(x => x.attribute === c.attribute))
      )
    )
      return this.stop('完成合法组合，保留其余资源');
    if ((op === 15 && min > cards.length) || (op === 26 && !cards.length)) {
      if (p.cancelable) return this.stop('取消无解选择');
      return fail('not enough native candidates');
    }
    if (
      src === C.sp &&
      p.cancelable &&
      this.hint === 503 &&
      !cards.some(c => c.controller) &&
      this.cards.some(c => c.controller && c.location === L.GY) &&
      this.m.intent?.index !== 1
    )
      return this.stop('切换到对方墓地对象');
    const rows = rank(cards, c => this.score(c, material));
    // 多张同时送墓时同色只能花掉冗余张数，避免两张同属性一起丢光。
    if (!reveal && op === 15 && min > 1 && cards.every(x => !x.controller && x.location === L.HAND)) {
      for (const a of colors) {
        const spare = Math.max(
          0,
          this.count(a) - (a === FIRE && (this.trigger || this.has(C.jiaolong, this.board)) ? 2 : 1),
        );
        for (const r of rows.filter(x => x.x.attribute === a).slice(spare)) r.score -= 800;
      }
      rows.sort((a, b) => b.score - a.score);
    }
    const picks: number[] = [];
    const shown = chosen.map(c => c.attribute);
    const multi = [C.snow, C.dust, C.ripperM].includes(src) && !material;
    for (const r of rows) {
      if (picks.length >= (op === 26 ? 1 : max)) break;
      if (reveal && (src === C.snow || (vs.includes(src) && src !== C.jiaolong)) && shown.includes(r.x.attribute))
        continue;
      if (op !== 26 && picks.length >= min && (!multi || (!reveal && !r.x.controller))) break;
      if (p.cancelable && !picks.length && material && boss(r.x) && !r.x.controller && !(src === C.zeus && zeusBase(r.x))) return this.stop('保留终场怪兽');
      shown.push(r.x.attribute);
      picks.push(r.i);
    }
    if (picks.length < (op === 26 ? 1 : min)) return fail('invalid selection group');
    const pick = cards[picks[0]];
    if (pick && (this.hint === 509 || pick.location === L.EXTRA || [C.stake, C.rock, C.hollie].includes(src)))
      this.m.placement = pick.code;
    return this.pick(picks, material ? '优先消耗已用素材' : reveal ? '展示手卡' : '按效果来源选择对象');
  }

  answer(): Decision {
    const p = this.p,
      choices = p.choices ?? [],
      src = this.src;
    const count = Math.max(1, p.count ?? 1);
    switch (p.opcode) {
      case 10:
      case 11:
      case 16:
        return this.command();
      case 12:
      case 13: {
        const d = p.description ?? 0;
        const c = p.card
          ? this.card(p.card)
          : (this.cards.find(x => x.code === src && !x.controller) ??
            facts({ code: src, location: L.MZ, sequence: 0, controller: 0 }));
        if (p.opcode === 13 && (d === 30 || d === 31)) {
          const attacker = this.m.intent?.action === 'attack' ? this.m.intent.card : fail('missing replay attacker');
          return this.value(
            Number(canSafelyAttackTarget(this.attacker(attacker), this.m.combat.defenders(this.monsters), y => y, d === 31, { cards: this.cards })),
            '战斗卷回',
          );
        }
        if (!src) return fail('unattributed native yes/no');
        const index = effect(src, d);
        const yes = p.opcode === 13 && d === C.zeus * 16 ? this.state.phase === 256 :
          this.activate(c, src === C.zeus && d === 221 ? 2 : index) > 0;
        if (yes && p.opcode === 12 && d !== 96) {
          this.m.intent = { action: 'activate', card: c, index };
          this.m.hint = 0;
        }
        return this.value(yes ? 1 : 0, yes ? '发动可用效果' : '保留资源');
      }
      case 14:
      case 143: {
        const best = rank(choices, x => {
          const d = desc(x),
            id = Math.floor(d / 16);
          if (!Number.isSafeInteger(d) || (!d && !/^0$/.test(x.label))) fail('invalid native option description');
          if (p.opcode === 143) return d;
          if (id === C.talent)
            return d % 16 === 1 && this.monsters.length ? 300 : d % 16 === 0 && !this.locked ? 225 : 140;
          if (d === 1190 || d === 1152) return d === 1190 ? (this.tax || !this.trio ? 300 : 80) : 160;
          const c =
            this.cards.find(y => !y.controller && y.code === id) ??
            facts({ code: id, controller: 0, location: L.MZ, sequence: 0 });
          return this.activate(c, effect(id, d));
        })[0];
        if (!best) return fail('empty native option');
        return this.value(best.x.value, '选择效果分支');
      }
      case 15:
      case 20:
      case 21:
      case 23:
      case 25:
      case 26:
        return this.selection();
      case 18:
      case 24: {
        const id = this.m.placement || src;
        const rows = rank(p.places ?? [], place => {
          const x = { ...place, controller: place.controller ^ this.seat };
          const aligned = this.foes.filter(c => column(c) === column(x));
          if (p.opcode === 24) return x.controller * 200 - Math.abs(2 - x.sequence);
          if (x.location === L.SZ) return aligned.some(c => c.location === L.SZ && !face(c)) ? -100 : 10;
          const target = id === C.razen ? L.MZ : id === C.pantera ? L.SZ : 0;
          const hit = aligned.find(c => c.location === target);
          return hit ? 300 + hit.attack / 50 : -aligned.length;
        });
        if (rows.length < count) return fail('insufficient native places');
        return this.pick(
          rows.slice(0, count).map(r => r.i),
          '对齐纵列或避开盖卡',
        );
      }
      case 19: {
        const code = p.code || p.card?.code || this.m.placement || src;
        const instance = p.card?.code === code ? p.card : undefined;
        const atk = instance?.attack ?? printed[code]?.[2] ?? 0;
        const defense = instance?.defense ?? printed[code]?.[3];
        const strongFaceup = publicBattlePosition({ code, controller: 0, location: 4, attack: atk, defense }, this.monsters, false) === 1;
        const offensive = this.own && this.state.turn > 1 && this.state.phase < 256;
        const prefer = strongFaceup || (offensive && atk >= 1500) ? 1 : 4;
        const best = choices.find(x => x.value === prefer) ?? choices.find(x => [1, 4, 8, 2].includes(x.value));
        return this.value(best?.value ?? fail('invalid native position'), '选择表示形式');
      }
      case 22: {
        let left = p.count ?? fail('missing counter count');
        const cards = p.cards?.map(c => this.card(c)) ?? fail('missing counters');
        const counts = cards.map(() => 0);
        for (const r of rank(cards, c => this.cost(c))) {
          counts[r.i] = Math.min(left, r.x.available ?? fail('missing available counters'));
          left -= counts[r.i];
        }
        if (left) return fail('insufficient counters');
        return { answer: { counts }, reason: '优先消耗对方指示物' };
      }
      case 132:
        return this.value(2, '猜拳');
      case 140:
      case 141: {
        if (choices.length < count) return fail('insufficient flags');
        return this.pick(
          rank(choices, x => this.count(x.value))
            .slice(0, count)
            .map(r => r.i),
          '按手卡资源宣言',
        );
      }
      default:
        return fail('unsupported native opcode ' + p.opcode);
    }
  }
}

function k9Boss(id: number) {
  return [C.ripper, C.hound, C.jacks, C.werewolf, C.ripperM].includes(id);
}
function validCard(c: Card) {
  return c && uint(c.code) && [0, 1].includes(c.controller) && uint(c.location) && c.location > 0 && uint(c.sequence);
}

export class VanquishSoulPilot {
  private readonly m = new Memory();
  private readonly deck: VanquishSoulDeck;
  private decisions = 0;
  private attributes = { fire: 0, dark: 0, earth: 0 };

  constructor(
    deck: VanquishSoulDeck,
    private readonly seat?: number,
  ) {
    if (
      !deck ||
      ![deck.main, deck.extra, deck.side ?? []].every(
        ids => Array.isArray(ids) && ids.every(id => uint(id) && id > 0 && id < 0x7fffffff),
      )
    )
      fail('invalid physical deck');
    this.deck = artworkDeck(deck);
  }
  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (
      !state ||
      !Array.isArray(state.cards) ||
      !state.cards.every(c => c && [0, 1].includes(c.controller)) ||
      !uint(state.turn) ||
      ![0, 1].includes(state.turnPlayer) ||
      !uint(state.phase) ||
      !Array.isArray(state.lp) ||
      state.lp.length !== 2 ||
      !state.lp.every(uint)
    )
      return fail('invalid native state');
    const seat = this.seat ?? state.seat ?? state.prompt?.player ?? 0;
    const cards = publicMonsterView(state.cards, seat);
    if (!cards.every(validCard)) return fail('invalid native state');
    if (!state.prompt) return null;
    const p = artworkView(state.prompt);
    if (
      !uint(p.opcode) ||
      (p.code !== undefined && !uint(p.code)) ||
      (p.description !== undefined && !uint(p.description)) ||
      (p.count !== undefined && !uint(p.count)) ||
      p.places?.some(x => ![0, 1].includes(x.controller) || ![4, 8].includes(x.location) || !uint(x.sequence)) ||
      ![0, 1].includes(seat) ||
      (p.player !== undefined && p.player !== seat) ||
      p.retry ||
      (p.card && !validCard(p.card)) ||
      [p.cards, p.selected, p.mandatory].some(xs => xs && !xs.every(validCard)) ||
      p.choices?.some(
        x =>
          !Number.isInteger(x.value) || x.value < -1 || typeof x.label !== 'string' || (x.card && !validCard(x.card)),
      )
    )
      return fail('invalid native prompt or RETRY');
    this.m.observe(state.turn, seat, messages);
    const policy = new Policy({ ...state, cards: artworkView(cards) }, p, this.m, this.deck, seat);
    const decision = policy.answer();
    this.attributes = { fire: policy.count(FIRE), dark: policy.count(DARK), earth: policy.count(EARTH) };
    this.decisions++;
    return decision;
  }
  status() {
    return {
      program: 'vanquishsoul' as const,
      turn: this.m.turn,
      decisions: this.decisions,
      attributes: { ...this.attributes },
      drawTax: this.m.tax,
      droll: this.m.droll,
    };
  }
}
