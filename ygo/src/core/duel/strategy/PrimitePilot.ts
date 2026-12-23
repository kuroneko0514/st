import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L,
  SHARED_POS as P,
  GENERIC_HANDTRAPS,
  guardBossCostScore,
  guardGenericEffectYn,
  guardHandTrapPhase,
  guardNormalSummon,
  guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt,
  parseNativeMessages,
  resolvePromptCardCode,
  solveSelectSum,
  solveWeightedTribute,
  type GuardrailCard,
  type GuardrailPrompt,
  type NativeMessage,
  type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue,
  publicFieldRemovalValue,
  publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import { publicSelectionDetails } from './SharedPublicEffects.ts';

export const PRIMITE_CARDS = {
  instant: 1845204, // 简易融合
  requiem: 2463794, // 刻魔的镇魂棺
  priest: 2504891, // 骷髅祭司
  wolf: 3322931, // 星风狼 沃尔夫拉叶狼
  nothing: 3544583, // 无之毕竟
  sage: 8240199, // 青色眼睛的贤士
  journey: 9762295, // 归光之旅-『塞尼特』
  amen: 10007434, // 塞尼特的启示者-阿蒙霍特普
  imperm: 10045474, // 无限泡影
  storm: 10515412, // 光辉暴风龙
  first: 10817524, // 始祖龙 古龙
  moth: 10884847, // 塞尼特摩斯·尼库贝特
  tyrant: 11443677, // 青眼暴君龙
  illusion: 12266229, // 混沌之幻想魔术师
  waterfall: 12555008, // 光器之瀑布
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  mafteal: 15983048, // 大魔键-马夫提亚尔
  arrival: 17725109, // 青眼龙轰临
  maiden: 17947697, // 白色少女
  batos: 19489718, // 魔键铳-巴托斯巴斯特
  eye: 22283204, // 蒂迈欧之眼光
  wings: 22850702, // 混沌之双翼
  ultimate: 23995346, // 青眼究极龙
  spheres: 24361622, // 天球之圣刻印
  mausoleum: 24382602, // 光之灵堂
  sifr: 26268488, // 圣珖神龙 星尘·零
  pater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  tears: 28803166, // 红泪之魔 落泪
  drillbeam: 29095457, // 原石的穿光
  sp: 29301450, // S：P小夜骑士
  hair: 29491031, // 美杜莎的亡灵
  queen: 29925614, // 混沌魅惑的女王
  beast: 30397786, // 白色幻兽-青眼白龙
  sheridan: 32302078, // 交血鬼-吸血鬼·谢里丹
  sanct: 32991300, // 刻魔的神圣棺
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  world: 35815783, // 魔键施解
  highArt: 36350300, // 高尚仪式术
  hexer: 38955728, // 龙核的咒灵者
  spiritLink: 42097666, // 青色眼睛的精灵
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  majesty: 43219114, // 白龙的威光
  fairy: 43321985, // 古代妖精生命龙
  legion: 43355214, // 不死的大军团
  stardust: 44508094, // 星尘龙
  ritual: 45151304, // 光器还魂之仪
  ansya: 45655875, // 魔键召兽-安希亚拉波斯
  gares: 45877457, // 魔键炮-加雷斯维特
  advanced: 46052429, // 高等仪式术
  burial: 46273941, // 归光葬魂之仪
  dipity: 46533533, // 皮蒂
  lacrima: 46640168, // 刻魔 落泪之日
  exciton: 46772449, // 励辉士 入魔蝇王
  dm: 46986414, // 黑魔术师
  sphinx: 47095439, // 塞尼特纳赫特·斯芬克斯
  magellanica: 48791583, // 召唤兽 墨瓦腊泥加
  thunder: 48940617, // 光器之降雷
  driver: 49036338, // PSY骨架驱动者
  sequence: 49867899, // 刻魔的大圣棺
  queen7: 50140163, // 魅惑的女王 LV7
  kaba: 51934376, // 打大喷嚏的河马龙
  dragonlords: 53466722, // 始祖之龙王
  sanwitch: 53539634, // 三眼小巫师
  crimsonite: 54401832, // 炼装勇士·绯金红巨甲
  lode: 56506740, // 原石的皇脉
  neo: 56532353, // 真青眼究极龙
  ghost: 58528964, // 火焰幽灵
  destruction: 59400890, // 毁灭之黑魔术师
  ogre: 59438930, // 幽鬼兔
  spirit: 59822133, // 青眼精灵龙
  punisher: 60465049, // 念力终结处刑者
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  shadow: 61322713, // 阴之光
  genex: 61775475, // 次世代兵器 还零
  trueLight: 62089826, // 真正之光
  beryl: 63198739, // 原石龙 变种绿柱石龙
  crimson: 63436931, // 红龙
  ready: 63854005, // 简素融合
  abyss: 67886895, // 苍之深渊 渊眼白龙
  vepartu: 68300121, // 魔键凭灵-威沛图
  transfurlmine: 69522668, // 魔键变鬼-特兰斯佛尔米雷
  andrabime: 71159974, // 魔键召龙-安托比姆斯
  pact: 72278590, // 归光之契
  ajat: 73490148, // 塔乌塞尼特·阿贾特
  terraforming: 73628505, // 星球改造
  daemon: 73898890, // 大傩主水
  delta: 74203495, // PSY骨架装备·δ
  gryphon: 74852097, // 幻之狮鹫
  charles: 77656797, // 焰圣骑士帝-查理
  prayers: 80326401, // 青色眼睛的祈祷
  scarlight: 80666118, // 红莲魔龙·右红痕
  imperial: 81418467, // 原石龙 帝王黄玉龙
  adamante: 81612598, // 炼装勇士·精金超人
  howl: 41488249, // 原石的号咆
  scream: 27556460, // 原石的反叫
  underground: 26462013, // 原石龙 地下黄砷榴石龙
  clearWing: 82044279, // 幻透翼同调龙
  clearWingAlt: 82044280, // 幻透翼同调龙
  desire: 82135803, // 刻魔 震怒之日
  pot: 84211599, // 金满而谦虚之壶
  nefertari: 84512726, // 塞尼特的启示者-奈菲尔塔利
  master: 85059922, // 超魔导战士-混沌制驭者
  timaeus: 85899505, // 合体魔龙 蒂迈欧
  servant: 88570003, // 王之仆人-黑魔术师
  ultimateSpirit: 89604813, // 青眼究极灵龙
  blueEyes: 89631139, // 青眼白龙
  blueEyesAlt: 89631142, // 青眼白龙
  roar: 92501449, // 原石的鸣狞
  typhon: 93039339, // 灾厄之星 提·丰
  bingo: 93437091, // 摇号机GO！GO！
  mirror: 93860227, // 优丽的灵镜姬
  droll: 94145021, // 小丑与锁鸟
  ceasar: 94503794, // 漆梏之食兽 刻耳西卜斯
  manju: 95492061, // 万手神
  rabbit: 95788410, // 兔龙
  strength: 96239878, // 集束之力
  theseus: 96334243, // 忒修斯魔栖物
  chengying: 96633955, // 相剑大公-承影
  purge: 97045737, // 圣王的粉碎
  veiler: 97268402, // 效果遮蒙者
  lurrie: 97651498, // 魔轰神 路里
  clavkiys: 98234196, // 魔键铳士-克莱维斯
  paladin: 98502113, // 超魔导剑士-黑魔导剑士
  tract: 98567237, // 刻魔的咏圣
  unlocking: 98904974, // 魔键锭-解-
  fusion: 99161253, // 原石融合
  maftea: 99426088, // 魔键-马夫提亚
} as const;
const C = PRIMITE_CARDS;

// Native command references can omit printed stats. Current field values take precedence.
const printed: Record<number, [type: number, level: number, attack: number, attribute: number]> = {
  [C.requiem]: [0x4000021, 1, 600, 16],
  [C.priest]: [0x41, 7, 2650, 32],
  [C.wolf]: [0x2021, 9, 2500, 8],
  [C.nothing]: [0x1041, 2, 0, 32],
  [C.sage]: [0x1021, 1, 0, 16],
  [C.amen]: [0x21, 4, 0, 16],
  [C.storm]: [0x2021, 9, 2700, 16],
  [C.first]: [0x61, 9, 2700, 32],
  [C.moth]: [0xa1, 6, 2800, 32],
  [C.tyrant]: [0x61, 8, 3400, 16],
  [C.illusion]: [0xa1, 7, 2100, 32],
  [C.ash]: [0x1021, 3, 0, 4],
  [C.mafteal]: [0x1021, 4, 1600, 16],
  [C.maiden]: [0x1021, 1, 0, 16],
  [C.batos]: [0x10a1, 4, 2000, 32],
  [C.wings]: [0x2021, 10, 3500, 32],
  [C.ultimate]: [0x41, 12, 4500, 16],
  [C.spheres]: [0x4000021, 2, 0, 16],
  [C.sifr]: [0x2021, 12, 4000, 16],
  [C.pater]: [0x2021, 10, 3500, 32],
  [C.tears]: [0x21, 4, 1200, 16],
  [C.sp]: [0x4000021, 2, 1600, 32],
  [C.hair]: [0x11, 4, 1500, 32],
  [C.queen]: [0x21, 7, 1500, 16],
  [C.beast]: [0x21, 8, 3000, 16],
  [C.sheridan]: [0x800021, 6, 2600, 32],
  [C.sanct]: [0x4000021, 3, 1800, 16],
  [C.magnamhut]: [0x21, 6, 2500, 32],
  [C.hexer]: [0x1011, 8, 2300, 32],
  [C.spiritLink]: [0x4000021, 1, 300, 16],
  [C.fuwalos]: [0x21, 4, 100, 8],
  [C.fairy]: [0x2021, 8, 2500, 16],
  [C.legion]: [0x800021, 7, 2700, 32],
  [C.stardust]: [0x2021, 8, 2500, 8],
  [C.ansya]: [0x1061, 4, 2200, 32],
  [C.gares]: [0xa1, 8, 2000, 1],
  [C.dipity]: [0x11, 4, 0, 16],
  [C.lacrima]: [0x61, 6, 2400, 16],
  [C.exciton]: [0x800021, 4, 1900, 16],
  [C.dm]: [0x11, 7, 2500, 32],
  [C.sphinx]: [0xa1, 12, 5000, 32],
  [C.magellanica]: [0x41, 8, 3000, 1],
  [C.driver]: [0x11, 6, 2500, 16],
  [C.sequence]: [0x4000021, 2, 1200, 16],
  [C.queen7]: [0x21, 7, 1500, 32],
  [C.kaba]: [0x11, 4, 1700, 2],
  [C.dragonlords]: [0x61, 11, 3700, 32],
  [C.sanwitch]: [0x41, 6, 2100, 32],
  [C.crimsonite]: [0x41, 9, 3000, 4],
  [C.neo]: [0x61, 12, 4500, 16],
  [C.ghost]: [0x41, 3, 1000, 32],
  [C.destruction]: [0x61, 8, 2800, 32],
  [C.ogre]: [0x1021, 3, 0, 16],
  [C.spirit]: [0x2021, 9, 2500, 16],
  [C.punisher]: [0x2021, 11, 3500, 16],
  [C.engraver]: [0x21, 6, 1800, 16],
  [C.genex]: [0x2021, 10, 3100, 32],
  [C.beryl]: [0x21, 4, 1600, 1],
  [C.crimson]: [0x2021, 12, 0, 16],
  [C.abyss]: [0x21, 10, 0, 16],
  [C.vepartu]: [0x800021, 4, 2000, 2],
  [C.transfurlmine]: [0x2021, 8, 2800, 4],
  [C.andrabime]: [0x61, 8, 2800, 8],
  [C.ajat]: [0xa1, 8, 3200, 32],
  [C.daemon]: [0x4000021, 2, 2200, 1],
  [C.delta]: [0x2001021, 2, 1200, 16],
  [C.gryphon]: [0x11, 4, 2000, 8],
  [C.charles]: [0x2021, 9, 3000, 4],
  [C.scarlight]: [0x2021, 8, 3000, 32],
  [C.imperial]: [0x21, 6, 2600, 1],
  [C.adamante]: [0x41, 5, 2500, 4],
  [C.underground]: [0x61, 8, 1600, 1],
  [C.clearWing]: [0x2021, 7, 2500, 8],
  [C.desire]: [0x61, 9, 2800, 16],
  [C.nefertari]: [0x21, 4, 0, 16],
  [C.master]: [0x61, 8, 3000, 32],
  [C.timaeus]: [0x61, 10, 2800, 16],
  [C.servant]: [0x21, 7, 2500, 32],
  [C.ultimateSpirit]: [0x2021, 12, 3500, 16],
  [C.blueEyes]: [0x11, 8, 3000, 16],
  [C.typhon]: [0x800021, 12, 2900, 32],
  [C.mirror]: [0x61, 6, 2000, 32],
  [C.droll]: [0x21, 1, 0, 8],
  [C.ceasar]: [0x800021, 7, 700, 32],
  [C.manju]: [0x21, 4, 1400, 16],
  [C.rabbit]: [0x11, 8, 2950, 16],
  [C.theseus]: [0x1041, 5, 2200, 2],
  [C.chengying]: [0x2021, 10, 3000, 2],
  [C.veiler]: [0x1021, 1, 0, 16],
  [C.lurrie]: [0x21, 1, 200, 16],
  [C.clavkiys]: [0x11, 4, 1900, 32],
  [C.paladin]: [0x61, 8, 2900, 32],
};

export interface PrimiteDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  description?: number | string;
  attribute?: number;
  status?: number;
  parameter?: number;
  tribute?: number;
  available?: number;
  direct?: boolean | number;
  forced?: boolean;
  alias?: number;
  equipped?: boolean;
  equipTarget?: Place | null;
  equippedTo?: Place | null;
  specialSummoned?: boolean;
  public?: boolean;
}
interface Choice {
  value: number;
  label: string;
  card?: Card | null;
  descriptionId?: number;
}
interface Prompt extends GuardrailPrompt {
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  card?: Card;
  announceCards?: readonly Card[];
  places?: Place[];
  filters?: readonly number[];
  count?: number;
  mode?: number;
  target?: number;
  hint?: string | number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  cards: readonly Card[];
  lp: readonly number[];
  prompt?: Prompt | null;
}
interface Decision {
  answer: NativeAnswer;
  reason: string;
  code?: number;
}
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean; summon?: boolean };
const oneOf = (id: number, ...codes: number[]) => codes.includes(id);
const primite = (id: number) =>
  oneOf(id, C.beryl, C.imperial, C.drillbeam, C.lode, C.roar, C.fusion, C.howl, C.scream, C.underground);
const face = (c: Card) => !!((c.position ?? 1) & P.FACE_UP);
const live = (c: Card) => face(c) && !c.disabled && !((c.status ?? 0) & 1);
const vanilla = (c: Card) => !!((c.type ?? printed[c.code]?.[0] ?? 0) & 0x10) && !((c.type ?? 0) & 0x4000);
const onField = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const boss = (c: GuardrailCard) =>
  oneOf(
    c.code,
    C.spheres,
    C.sp,
    C.ultimateSpirit,
    C.spirit,
    C.sifr,
    C.pater,
    C.transfurlmine,
    C.gares,
    C.desire,
    C.chengying,
    C.genex,
    C.paladin,
    C.dragonlords,
    C.sphinx,
    C.ajat,
    C.punisher,
    C.underground,
    C.typhon,
    C.ceasar,
    C.clearWing,
    C.legion,
    C.wolf,
  ) ||
  (c.link ?? 0) >= 3 ||
  (!vanilla(c) && (c.attack ?? 0) >= 2800);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const rank = <T>(xs: readonly T[], score: (x: T) => number) =>
  xs.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score);
const indexOfEffect = (id: number, desc: number) => (Math.floor(desc / 16) === id ? desc % 16 : -1);
const describe = (x: Choice) =>
  artworkDescription(Number(x.card?.description) || x.descriptionId || Number(x.label) || 0);
function fail(reason: string): never {
  throw new Error('PrimitePilot: ' + reason);
}
function facts(c: Card): Card {
  const [type, level, attack, attribute] = printed[c.code] ?? [];
  return { type, level, attack, attribute, ...c };
}
const actions: Record<string, string> = {
  通常召唤: 'normal',
  特殊召唤: 'special',
  发动: 'effect',
  连锁发动: 'effect',
  攻击: 'attack',
  直接攻击: 'attack',
  进入战斗阶段: 'battle',
  '进入主要阶段 2': 'main2',
  结束回合: 'end',
  '不连锁／继续': 'pass',
  '覆盖魔法／陷阱': 'set',
  改变表示形式: 'position',
  反转召唤: 'flip',
  覆盖怪兽: 'monsterSet',
};
function action(op: number, x: Choice) {
  return op === 16
    ? x.card
      ? 'effect'
      : 'pass'
    : (actions[x.label] ??
        (op === 11
          ? ['normal', 'special', 'position', 'monsterSet', 'set', 'effect', 'battle', 'end']
          : ['effect', 'attack', 'main2', 'end'])[x.value & 0xffff]);
}

// The CLI supplies cumulative history. Decisions prior to CHAINING (costs and targets)
// use the chosen action. During resolution the active link takes precedence.
class Memory {
  turn = -1;
  cursor = 0;
  last?: string;
  chain = new Map<number, Link>();
  solving = 0;
  locked = false;
  normal = false;
  // Same-name copies can have different summon histories.
  special = new Map<number, number>();
  hint = 0;
  source = 0;
  intent?: { action: string; card: Card; summon: boolean };
  get top() {
    return [...this.chain.values()].at(-1);
  }
  observe(turn: number, seat: number, messages?: readonly NativeMessage[]) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.reset();
    }
    if (!messages?.length) return;
    const start = this.cursor && messages[this.cursor - 1]?.raw === this.last ? this.cursor : 0;
    for (const msg of messages.slice(start)) {
      if (
        !msg ||
        typeof msg.raw !== 'string' ||
        !/^(?:[a-f0-9]{2})+$/i.test(msg.raw) ||
        parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode
      )
        fail('invalid native message');
      if (oneOf(msg.opcode, 40, 70, 72, 73, 74)) this.hint = this.source = 0;
      const byte = (offset: number) => parseInt(msg.raw.slice(offset * 2, offset * 2 + 2), 16);
      if (msg.opcode === 2 && msg.raw.length === 14 && byte(2) === seat) {
        const value = new DataView(Uint8Array.from(msg.raw.match(/../g)!, x => parseInt(x, 16)).buffer).getUint32(
          3,
          true,
        );
        if (byte(1) === 3) this.hint = value;
        if (oneOf(byte(1), 2, 10)) this.source = artworkCode(value);
      }
      if (msg.opcode === 60 && byte(5) === seat) {
        this.normal = true;
        this.special.delete(byte(7));
      }
      const [e] = parseNativeMessages([msg]);
      if (!e) continue;
      switch (e.kind) {
        case 'new_turn':
          this.reset();
          break;
        case 'sp_summoning':
          if (e.controller === seat) this.special.set(byte(7), e.code);
          break;
        case 'move':
          if (e.prevController === seat && e.prevLocation === L.MZ) {
            const code = this.special.get(byte(7));
            this.special.delete(byte(7));
            if (code && e.newController === seat && e.newLocation === L.MZ) this.special.set(byte(11), code);
          }
          break;
        case 'chaining':
          this.chain.set(e.chainIndex, {
            ...e,
            controller: e.controller ^ seat,
            summon:
              e.code === C.lode &&
              (indexOfEffect(e.code, e.desc) > 0 || (this.intent?.card.code === C.lode && this.intent.summon)),
          });
          this.intent = undefined;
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
          const link = this.chain.get(e.chainIndex);
          if (link?.controller === 0 && link.summon && !link.negated) this.locked = true;
          this.chain.delete(e.chainIndex);
          this.solving = 0;
          break;
        }
        case 'chain_end':
          this.chain.clear();
          this.solving = 0;
          this.intent = undefined;
          break;
      }
    }
    this.cursor = messages.length;
    this.last = messages.at(-1)?.raw;
  }
  reset() {
    this.hint = this.source = 0;
    this.locked = false;
    this.normal = false;
    this.intent = undefined;
    this.chain.clear();
    this.solving = 0;
  }
}

export class PrimitePilot {
  private readonly deck: PrimiteDeck;
  private readonly seat?: number;
  private readonly variant: 'dm' | 'blueeyes' | 'magikey_fs' | 'zenet';
  private readonly memory = new Memory();
  private decisions = 0;
  private readonly trace: Array<{ turn: number; opcode: number; reason: string; code?: number }> = [];
  constructor(deck: PrimiteDeck, seat?: number) {
    if (
      !deck ||
      ![deck.main, deck.extra, deck.side ?? []].every(
        ids => Array.isArray(ids) && ids.every(id => Number.isSafeInteger(id) && id > 0 && id < 0x7fffffff),
      ) ||
      (seat !== undefined && !oneOf(seat, 0, 1))
    )
      fail('invalid deck or seat');
    this.seat = seat;
    this.deck = artworkDeck(deck);
    const main = this.deck.main;
    this.variant =
      main.includes(C.dm) || main.includes(C.servant)
        ? 'dm'
        : main.includes(C.sage) || deck.extra.includes(C.spirit)
          ? 'blueeyes'
          : main.includes(C.world) || main.includes(C.clavkiys) || main.includes(C.engraver)
            ? 'magikey_fs'
            : 'zenet';
  }
  status() {
    return {
      program: 'primite' as const,
      variant: this.variant,
      decisions: this.decisions,
      turn: Math.max(0, this.memory.turn),
      locks: { lode: this.memory.locked },
      trace: this.trace.map(r => ({ ...r })),
    };
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (
      !state ||
      !Array.isArray(state.cards) ||
      !Number.isInteger(state.turn) ||
      !oneOf(state.turnPlayer, 0, 1) ||
      !Number.isInteger(state.phase) ||
      state.lp?.length !== 2
    )
      fail('invalid state');
    if (!state.prompt) return null;
    const seat = this.seat ?? state.prompt.player ?? 0;
    if (!oneOf(seat, 0, 1) || state.prompt.retry || (state.prompt.player ?? seat) !== seat)
      fail('invalid seat or RETRY');
    const { announceCards, ...raw } = state.prompt;
    const p = artworkView(raw);
    const relative = <T extends Place>(c: T): T => ({ ...c, controller: c.controller ^ seat });
    const cards = artworkView(state.cards).map(c => facts(relative(c)));
    const offered = (c: Card) => facts(publicSelectionDetails(relative(c), cards));
    p.cards = p.cards?.map(offered);
    p.selected = p.selected?.map(offered);
    p.mandatory = p.mandatory?.map(offered);
    p.places = p.places?.map(relative);
    if (p.card) p.card = offered(p.card);
    const choices = (p.choices ?? []).map(x => (x.card ? { ...x, card: offered(x.card) } : x));
    const m = this.memory;
    m.observe(state.turn, seat, messages);
    const own = state.turnPlayer === seat,
      phase = state.phase,
      main = own && oneOf(phase, 4, 256);
    const battle = phase >= 8 && phase <= 128;
    const mine = cards.filter(c => !c.controller),
      hand = mine.filter(c => c.location === L.HAND);
    const field = mine.filter(onField),
      board = field.filter(c => c.location === L.MZ && face(c));
    const grave = mine.filter(c => c.location === L.GY);
    const foes = cards.filter(c => c.controller === 1 && onField(c)),
      monsters = foes.filter(c => c.location === L.MZ);
    const foeGY = cards.filter(c => c.controller === 1 && c.location === L.GY);
    const access = (id: number) => has(hand, id) || has(field, id);
    const inDeck = (id: number) =>
      this.deck.main.filter(x => x === id).length > mine.filter(c => c.code === id && c.location !== L.DECK).length;
    const enemy = m.top?.controller === 1 && !m.top.negated ? m.top : undefined;
    const link = m.chain.get(m.solving);
    const desc = p.description ?? 0;
    const src =
      resolvePromptCardCode(p) ||
      (desc >= 0x10000 ? Math.floor(desc / 16) : 0) ||
      link?.code ||
      m.intent?.card.code ||
      m.source ||
      m.top?.code ||
      0;
    const hint = Number(p.hint) || m.hint;
    m.hint = m.source = 0;
    const decide = (answer: NativeAnswer, reason: string, code = src): Decision => {
      this.decisions++;
      this.trace.push({ turn: state.turn, opcode: p.opcode, reason, code });
      if (this.trace.length > 32) this.trace.shift();
      return { answer, reason, code };
    };
    const value = (value: number, reason: string, code = src) => decide({ value }, reason, code);
    const pool = p.cards ?? [],
      selected = p.selected ?? [];
    const min = p.min ?? 1,
      max = p.max ?? min;
    const reacting = (c: Card) =>
      !!enemy && enemy.code === c.code && enemy.location === c.location && enemy.sequence === c.sequence;
    const removal = (c: Card) => {
      if (!c.controller) return -1000;
      if (c.location === L.GY) return publicGraveRemovalValue(c, { cards });
      const score = publicFieldRemovalValue(c, undefined, { cards, targeted: true, mode: 'banish' });
      return score < 0 ? -1000 : score + (reacting(c) ? 600 : 0) + (boss(c) ? 180 : 0) + (c.attack ?? 0) / 50;
    };
    const reveal = (c: Card) => !c.public && c.code !== C.drillbeam && (vanilla(c) || primite(c.code));
    const freeBeam = board.some(
      c => vanilla(c) || (primite(c.code) && (c.level ?? 0) >= 5 && !((c.type ?? 0) & 0x4000)),
    );
    const beamTarget = (c: Card) => c.controller === 1 && onField(c) && live(c) && !vanilla(c) && removal(c) > 0;
    const important = (c: Card) =>
      reacting(c) ||
      boss(c) ||
      (c.attack ?? 0) >= 1800 ||
      (c.link ?? 0) >= 2 ||
      (c.rank ?? 0) >= 4 ||
      (c.level ?? 0) >= 5 ||
      (c.location === L.SZ && !!((c.type ?? 0) & 0xa0000));
    const beamReady = (freeBeam || hand.some(reveal)) && foes.some(c => beamTarget(c) && important(c));
    const attack = (a: Card, b: Card) => publicBattleAttackValue(a, b, { cards });
    const canAttack = (a: Card) =>
      (a.attack ?? 0) > 0 && (a.direct || !monsters.length || monsters.some(b => attack(a, b) > 0));
    const isLodeSummon = (c: Card, n: number) =>
      c.code === C.lode &&
      c.location === L.SZ &&
      (n > 0 || face(field.find(f => f.code === c.code && f.sequence === c.sequence && f.location === L.SZ) ?? c));
    const specialBody = (c: Card) =>
      c.specialSummoned ?? (m.special.get(c.sequence) === c.code || !!((c.type ?? 0) & 0x4802040));

    const respond = !!enemy || (!m.top && !own && oneOf(p.opcode, 12, 16));
    const negate = !!enemy || (!m.top && oneOf(p.opcode, 12, 16));
    const targets = foes.filter(c => face(c) && removal(c) > 0);
    const back = foes.filter(c => c.location === L.SZ);
    const protectedBoard = board.filter(boss);
    const effect = (c: Card, n: number): number => {
      const id = c.code,
        gy = c.location === L.GY,
        mz = c.location === L.MZ;
      if (
        !guardHandTrapPhase(id, own, phase, phase === 512) ||
        guardGenericEffectYn(id, n < 0 ? 0 : id * 16 + n, {
          hasFoeFaceUpMonster: monsters.some(face),
          hasFoeAnyCard: !!foes.length,
          foeGyLength: foeGY.length,
        }) === false ||
        (mz && m.locked && specialBody(c))
      )
        return -1;
      switch (id) {
        case C.beryl:
          if (gy || n === 2) return own && phase === 2 && [...board, ...grave].some(vanilla) ? 390 : -1;
          if (n === 1 || (n < 0 && p.opcode === 11)) return main ? 115 : -1;
          return 385;
        case C.lode:
          // Both Lua effects can send description 0. A set Lode still searches.
          if (!isLodeSummon(c, n)) return field.some(x => x.code === id && face(x)) ? -1 : 340;
          // Save battle triggers until Main Phase 2, and keep a field negate
          // live when the additional body has no immediate use.
          if (!main || m.locked || m.chain.size) return -1;
          if (
            phase === 4 &&
            state.turn > 1 &&
            board.some(x => oneOf(x.code, C.tyrant, C.neo, C.punisher) && canAttack(x))
          )
            return -1;
          if (
            board.some(x => live(x) && oneOf(x.code, C.ultimateSpirit, C.sifr, C.desire, C.spirit)) &&
            !board.some(x => ((x.type ?? 0) & 0x1000) !== 0) &&
            (!access(C.drillbeam) || freeBeam || hand.some(reveal))
          )
            return -1;
          return 65;
        case C.drillbeam:
          if (gy || n === 1) return main && board.some(x => primite(x.code)) ? 420 : -1;
          return beamReady && (!m.top || enemy) ? (enemy ? 355 : 210) : -1;
        case C.scream:
          return gy ? (own && phase === 2 && board.some(x => primite(x.code)) ? 390 : -1) : freeBeam ? 410 : -1;
        case C.howl:
          if (gy)
            return !own &&
              [...board, ...grave].some(
                x => vanilla(x) && monsters.some(t => face(t) && (t.attack ?? 0) > (x.attack ?? 0)),
              )
              ? 290
              : -1;
          return !mine.some(x => x.location === L.MZ) ||
            (!own && battle && board.some(x => vanilla(x) || primite(x.code)))
            ? 160
            : -1;
        case C.roar:
          if (gy)
            return [...board, ...grave].some(
              x => vanilla(x) && monsters.some(t => face(t) && (t.attack ?? 0) < (x.attack ?? 0)),
            )
              ? 290
              : -1;
          return state.lp[seat] > 2000 &&
            (!mine.some(x => x.location === L.MZ) || (battle && board.some(x => vanilla(x) || primite(x.code))))
            ? 155
            : -1;
        case C.imperial:
          return mz || (!own && (monsters.some(face) || has(hand, C.beryl))) ? 327 : -1;
        case C.fusion:
          return gy ? 160 : 185;
        case C.fuwalos:
          return !field.length ? 300 : -1;
        case C.droll:
          return !own ? 350 : -1;
        case C.ash:
        case C.ogre:
        case C.delta:
        case C.purge:
          return negate ? 330 : -1;
        case C.veiler:
        case C.imperm:
          return (respond || (own && p.opcode === 11)) &&
            monsters.some(x => live(x) && !vanilla(x) && (enemy ? reacting(x) : important(x)))
            ? 365
            : -1;
        case C.sp:
          if (n === 1) return respond && monsters.some(face) ? 310 : -1;
          return foes.length || foeGY.length ? 280 : -1;
        case C.spheres:
          return n === 1 || gy ? 360 : !own && targets.some(x => important(x) || battle) ? 320 : -1;
        case C.spirit:
          if (n === 0 || (n < 0 && enemy?.location === L.GY))
            return negate && (!enemy || enemy.location === L.GY) ? 430 : -1;
          return !own && (phase === 2 || battle || (phase === 4 && !!foes.length)) ? 220 : -1;
        case C.ultimateSpirit:
          return gy || (negate && (!enemy || oneOf(enemy.location, L.MZ, L.SZ))) ? 405 : -1;
        case C.sifr:
        case C.stardust:
        case C.paladin:
        case C.genex:
        case C.clearWing:
        case C.unlocking:
        case C.thunder:
        case C.gares:
          return gy || negate ? 405 : -1;
        case C.pater:
          return n === 1 ? (negate ? 400 : -1) : 245;
        case C.sage:
          return mz ? 380 : board.some(x => !boss(x) && !vanilla(x)) ? 201 : -1;
        case C.maiden:
          return gy || n === 2 ? 375 : !has(field, C.trueLight) ? 338 : -1;
        case C.prayers:
          return gy ? 105 : 351;
        case C.bingo:
        case C.abyss:
          return 325;
        case C.trueLight:
          return gy ? -1 : own || !m.top || !!enemy ? 278 : -1;
        case C.mausoleum:
        case C.arrival:
        case C.spiritLink:
          return 268;
        case C.majesty:
          return foes.length ? 278 : -1;
        case C.storm:
          return gy || back.length ? 300 : -1;
        case C.beast:
          return mz && n === 1 && !monsters.length ? -1 : 310;
        case C.magnamhut:
          return mz || foeGY.length ? 250 : -1;
        case C.world:
        case C.terraforming:
        case C.illusion:
        case C.pact:
          if (id === C.illusion && mz) return negate ? 405 : -1;
          return id === C.pact && gy ? 80 : 332;
        case C.journey:
        case C.nefertari:
        case C.amen:
          return 320;
        case C.sphinx:
        case C.ajat:
          return !mz ? 315 : (id === C.sphinx ? monsters.some(x => face(x) && !x.link) : foes.length) ? 285 : -1;
        case C.moth:
          return !mz || battle ? 220 : -1;
        case C.ritual:
        case C.burial:
          return 288;
        case C.waterfall:
          return monsters.length || (!own && phase === 4) ? 210 : -1;
        case C.servant:
          return !mz ? 318 : back.length ? 282 : -1;
        case C.eye:
          return 235;
        case C.master:
          return n !== 1 || monsters.length >= 2 ? 310 : -1;
        case C.timaeus:
          return n === 2 && !back.length ? -1 : 275;
        case C.dragonlords:
          return enemy && back.length > field.length - board.length ? 290 : -1;
        case C.engraver:
          return mz ? (monsters.length ? 285 : -1) : gy ? 246 : 348;
        case C.tract:
          return gy ? 170 : 344;
        case C.requiem:
        case C.sequence:
          return n === 1 ? 140 : 314;
        case C.tears:
        case C.lurrie:
        case C.lacrima:
          return 316;
        case C.desire:
          return gy ? (foes.length ? 310 : -1) : targets.some(important) ? 350 : -1;
        case C.mafteal:
        case C.manju:
        case C.transfurlmine:
        case C.batos:
          return 308;
        case C.maftea:
        case C.highArt:
        case C.advanced:
          return 248;
        case C.exciton:
          return foes.length > field.length ? 280 : -1;
        case C.scarlight:
          return monsters.length > board.length - 1 && !protectedBoard.length ? 249 : -1;
        case C.wings:
        case C.sheridan:
        case C.typhon:
        case C.wolf:
        case C.legion:
          return foes.length || (id === C.legion && foeGY.length) ? 260 : -1;
        case C.pot:
          return 355;
        case C.instant:
        case C.ready:
          return state.lp[seat] > 1000 ? 190 : -1;
        default:
          return primite(id) || Object.values<number>(C).includes(id) ? 205 : -1;
      }
    };
    const summon = (c: Card) => {
      const id = c.code;
      if (guardTurnOneExtraSummon(id, state.turn) !== undefined) return -1;
      if (c.location !== L.EXTRA) return 214;
      const spare = board.filter(x => !boss(x)).length;
      if (protectedBoard.length && spare < (oneOf(id, C.spiritLink, C.requiem, C.destruction, C.typhon) ? 1 : 2))
        return -1;
      switch (id) {
        case C.ultimateSpirit:
        case C.sifr:
          return 301;
        case C.spirit:
          return 294;
        case C.transfurlmine:
        case C.sequence:
        case C.requiem:
        case C.destruction:
          return m.locked ? -1 : 267;
        case C.spiritLink:
          return m.locked ? -1 : 198;
        case C.spheres:
          return has(board, C.spheres) ? -1 : 165;
        case C.sp:
          return foes.length || foeGY.length ? 180 : -1;
        case C.typhon:
          return monsters.some(important) && !protectedBoard.length ? 54 : -1;
        case C.exciton:
          return foes.length > field.length ? 202 : -1;
        case C.wings:
        case C.sheridan:
          return foes.length ? 212 : -1;
        case C.vepartu:
          return 120;
        default:
          return boss(c) ? 224 : 130;
      }
    };
    const normal = (c: Card) => {
      if (guardNormalSummon(c.code, c.level ?? 0) !== undefined || oneOf(c.code, C.delta, C.purge)) return -1;
      switch (c.code) {
        case C.beryl:
          return access(C.lode) && access(C.drillbeam) ? 223 : 307;
        case C.sage:
          return has(hand, C.maiden) ? 281 : 300;
        case C.nefertari:
          return access(C.journey) ? 226 : 299;
        case C.manju:
          return 262;
        case C.mafteal:
          return grave.some(x => vanilla(x) && (x.level ?? 0) <= 4) ? 306 : 85;
        case C.tears:
          return 252;
        default:
          return vanilla(c) ? 125 : 98;
      }
    };
    if (oneOf(p.opcode, 10, 11, 16)) {
      const forced = choices.some(x => x.card?.forced);
      const battlePriority = () => {
        if (!own || phase !== 4 || state.turn <= 1) return -2;
        const ready = board.filter(t => ((t.position ?? 1) & 1) && canAttack(t));
        if (!ready.length) return -2;
        const damage = ready.reduce((sum, t) => sum + (!monsters.length || t.direct ? t.attack ?? 0 : 0), 0);
        if (damage >= state.lp[1 - seat]) return 1000;
        if (state.turn >= 5 && ready.some(t => (t.attack ?? 0) >= 3000))
          return monsters.length ? 180 : 360;
        return 42;
      };
      const best = rank(choices, x => {
        const a = action(p.opcode, x),
          c = x.card;
        if ((forced && !c?.forced) || c?.controller) return -Infinity;
        if (!c) {
          if (a === 'battle') return battlePriority();
          return a === 'main2' ? 2 : a === 'end' || a === 'pass' ? 0 : -Infinity;
        }
        switch (a) {
          case 'normal':
            return normal(c);
          case 'special':
            return summon(c);
          case 'effect':
            return effect(c, indexOfEffect(c.code, describe(x)));
          case 'attack': {
            const direct = !monsters.length || c.direct || x.label === '直接攻击';
            const atk = c.attack ?? 0;
            if (!own || !battle || !(canAttack(c) || x.label === '直接攻击')) return -1;
            if (direct && atk >= state.lp[1 - seat]) return 1000 + atk / 100;
            return (direct && state.turn >= 5 && atk >= 3000 ? 360 : 100) + atk / 100;
          }
          case 'flip':
            return 95;
          case 'position':
            return own && phase === 4 && state.turn > 1 && !((c.position ?? 1) & 1) && canAttack(c) ? 87 : -1;
          case 'set':
            if (reveal(c) && access(C.drillbeam) && !freeBeam && hand.filter(reveal).length === 1) return -1;
            return oneOf(
              c.code,
              C.drillbeam,
              C.imperm,
              C.purge,
              C.roar,
              C.howl,
              C.scream,
              C.trueLight,
              C.eye,
              C.thunder,
              C.waterfall,
              C.unlocking,
              C.majesty,
              C.strength,
            ) || (c.type ?? 0) & 4
              ? 32
              : -1;
          default:
            return -1;
        }
      })[0];
      if (!best || !Number.isFinite(best.score)) fail('no legal command');
      const x = best.item,
        c = x.card,
        a = action(p.opcode, x);
      if (c) {
        m.intent = {
          action: a,
          card: c,
          summon: a === 'effect' && isLodeSummon(c, indexOfEffect(c.code, describe(x))),
        };
        if (a === 'normal') m.normal = true;
      } else if (p.opcode !== 16) m.intent = undefined;
      return value(x.value, x.label, c?.code ?? 0);
    }
    if (p.opcode === 12 || p.opcode === 13) {
      const n = indexOfEffect(src, desc);
      const c =
        p.card ??
        mine.find(t => t.code === src && onField(t)) ??
        mine.find(t => t.code === src) ??
        facts({ code: src, controller: 0, location: 0, sequence: 0 });
      let yes = effect(c, n) > 0;
      if (p.opcode === 13) {
        if (src === C.drillbeam && n === 0) yes = !freeBeam && hand.some(reveal) && beamReady;
        else if (
          oneOf(
            src,
            C.roar,
            C.howl,
            C.journey,
            C.sphinx,
            C.ajat,
            C.ritual,
            C.burial,
            C.servant,
            C.world,
            C.maftea,
            C.unlocking,
          )
        )
          yes = true;
        else if (desc === 30 || desc === 31) {
          const a = m.intent?.action === 'attack' ? m.intent.card : undefined;
          yes = !!a && (desc === 31 ? (a.attack ?? 0) > 0 : !!canAttack({ ...a, direct: false }));
        }
      }
      if (yes && p.opcode === 12) m.intent = { action: 'effect', card: c, summon: isLodeSummon(c, n) };
      return value(Number(yes), yes ? '发动或继续处理' : '保留资源');
    }

    const normalValue = (id: number) => {
      if ((this.variant === 'blueeyes' && id === C.blueEyes) || (this.variant === 'dm' && id === C.dm)) return 500;
      if (this.variant === 'magikey_fs') {
        if (id === C.dipity && !m.locked && src !== C.lode && this.deck.extra.includes(C.requiem)) return 505;
        if (id === C.clavkiys) return 490;
        if (id === C.gryphon && has(board, C.mafteal)) return 495;
      }
      if (id === C.hexer && board.some(x => x.level === 2)) return 450;
      return (printed[id]?.[2] ?? 0) / 10;
    };
    if (p.opcode === 142) {
      // Lode emits a disjunction of ISCODEs. Roar uses ISTYPE with an exception,
      // so its lone ISCODE operand is not a whitelist.
      const f = p.filters ?? [];
      const allowed = new Set<number>();
      if (f[1] === 0x40000100) {
        for (let i = 0; i < f.length;) {
          const first = i === 0,
            id = f[i++];
          if (!id || f[i++] !== 0x40000100 || (!first && f[i++] !== 0x40000005)) fail('invalid declaration filter');
          allowed.add(id);
        }
      }
      const names = new Set(this.deck.main.map(artworkCode));
      for (const c of [...grave, ...hand, ...board]) if (vanilla(c)) names.add(c.code);
      const legal = [...names].filter(id => {
        const entry = announceCards?.find(x => x.code === id);
        return (
          (!allowed.size || allowed.has(id)) &&
          (!announceCards?.length || (!!entry && !entry.alias)) &&
          !!((entry?.type ?? printed[id]?.[0] ?? 0) & 0x10) &&
          (allowed.size || inDeck(id) || has(board, id) || (src !== C.roar && (has(grave, id) || has(hand, id))))
        );
      });
      const best = rank(legal, id => normalValue(id) + (oneOf(src, C.roar, C.howl) && has(board, id) ? 800 : 0))[0];
      if (!best) fail('no legal Normal Monster declaration');
      if (src === C.lode && m.intent) m.intent.summon = true;
      return value(best.item, '宣言可用的通常怪兽');
    }
    if (p.opcode === 14 || p.opcode === 143) {
      const best = rank(choices, x => {
        const d = describe(x),
          id = Math.floor(d / 16) || src;
        if (id === C.trueLight) return d % 16 === (has(grave, C.blueEyes) || has(hand, C.blueEyes) ? 1 : 2) ? 5 : 0;
        if (id === C.maftea) return d % 16 === (has(hand, C.gares) || has(hand, C.batos) ? 1 : 0) ? 5 : 0;
        if (id === C.mirror) return d % 16 === 1 ? 5 : 0;
        if (d === 1190) return 5;
        return Number(x.label) === 3 ? 1 : 0;
      })[0];
      if (!best) fail('empty option menu');
      return value(best.item.value, '选择可衔接的效果分支');
    }
    if (p.opcode === 132) return value(2, '猜拳');
    if (p.opcode === 19) {
      const order =
        own && state.turn > 1 && phase < 256 && (printed[src]?.[2] ?? 0) >= 1600 ? [1, 4, 8, 2] : [4, 1, 8, 2];
      const pos = order.find(v => choices.some(x => x.value === v));
      if (!pos) fail('missing legal position');
      return value(pos, '选择表示形式');
    }
    if (oneOf(p.opcode, 18, 24, 140, 141)) {
      const count = Math.max(1, p.count ?? 1);
      const order = p.places
        ? rank(p.places, c => {
            if (c.controller) return monsters.some(x => x.sequence === c.sequence) ? 100 : 0;
            if (c.location === L.MZ && c.sequence >= 5) return src === C.spheres ? 100 : -10;
            if (c.location === L.SZ && back.some(x => x.sequence === 4 - c.sequence))
              return src === C.imperm ? 90 : -10;
            return 5 - Math.abs(2 - c.sequence);
          })
        : rank(choices, x => grave.filter(c => c.attribute === x.value).length);
      if (order.length < count) fail('insufficient zones or flags');
      return decide({ indices: order.slice(0, count).map(x => x.index) }, '选择区域或宣言属性');
    }
    if (p.opcode === 22) {
      let left = p.count ?? 0;
      const counts = pool.map(() => 0);
      for (const { item, index } of rank(pool, c => (c.controller ? 2 : boss(c) ? 0 : 1))) {
        counts[index] = Math.min(left, item.available ?? 0);
        left -= counts[index];
      }
      if (left) fail('insufficient counters');
      return decide({ counts }, '移除指示物');
    }
    if (!oneOf(p.opcode, 15, 20, 21, 23, 25, 26)) fail('unsupported opcode ' + p.opcode);
    const cost = (c: Card) => {
      if (c.controller) return 400 + removal(c);
      if (c.location === L.MZ && boss(c)) return -900;
      if (c.location === L.DECK || c.location === L.BANISHED) return 300;
      if (c.location === L.GY) return 250;
      if (c.code === C.beryl) return 190;
      return 145 - (c.attack ?? 0) / 50 - (GENERIC_HANDTRAPS.has(c.code) ? 70 : 0);
    };
    if (p.opcode === 20 || p.opcode === 23) {
      // The shared solvers minimize card count first. Try the non-boss pool
      // before allowing a single high-level boss to replace two expendable bodies.
      const solve = (cards: Card[]) =>
        p.opcode === 20 ? solveWeightedTribute(cards, min, max, cost) : solveSelectSum({ ...p, cards }, cost);
      const safe = pool.filter(c => c.controller || c.location !== L.MZ || !boss(c));
      const safeGroup = solve(safe);
      const indices = safeGroup?.map(i => pool.indexOf(safe[i])) ?? (p.cancelable ? undefined : solve(pool));
      if (!indices) {
        if (p.cancelable) return decide({ cancel: true }, '放弃无法支付的召唤');
        fail('unsatisfiable native material selection');
      }
      return decide({ indices }, '满足解放数量或等级合计');
    }
    const attackTarget =
      p.opcode === 15 &&
      !p.code &&
      (hint === 549 || m.intent?.action === 'attack') &&
      isBattleAttackTargetPrompt(own, battle, m.chain.size, min, max, pool);
    const attacker = m.intent?.action === 'attack' ? m.intent.card : rank(board, c => c.attack ?? 0)[0]?.item;
    // Do not treat Tract's search or Maftea's ritual choice as fusion material.
    const fusionSource =
      src === C.tract ? !pool.some(c => c.location === L.DECK) : !oneOf(src, C.maftea, C.arrival) || hint !== 509;
    const material =
      isMaterialSelectionPrompt(
        p.opcode,
        src,
        pool,
        new Set([C.sp, C.drillbeam, C.ajat, C.journey, C.amen, C.nefertari, C.desire, C.majesty]),
        new Set(fusionSource ? [C.fusion, C.sequence, C.arrival, C.maftea, C.tract] : []),
      ) || oneOf(hint, 511, 512, 513, 533);
    const discard = (c: Card) => {
      if (c.code === C.lurrie) return 540;
      if (c.code === C.blueEyes || c.code === C.dm) return 475;
      if (c.code === C.beryl && [...board, ...grave].some(vanilla)) return 405;
      if (hand.filter(x => x.code === c.code).length > 1) return 340;
      if (vanilla(c)) return 260;
      if (primite(c.code) || GENERIC_HANDTRAPS.has(c.code)) return 5;
      return 80;
    };
    const priority = (id: number, ...ids: number[]) => (ids.includes(id) ? 500 - ids.indexOf(id) * 20 : 0);
    const score = (c: Card): number => {
      const id = c.code,
        deck = c.location === L.DECK,
        extra = c.location === L.EXTRA;
      if (attackTarget) return attacker ? attack(attacker, c) : -1;
      if (src === C.drillbeam) {
        if (c.location === L.HAND && !c.controller) return reveal(c) ? (vanilla(c) ? 190 : 150) : -Infinity;
        return beamTarget(c) ? removal(c) : -Infinity;
      }
      if (
        src === C.spheres &&
        !c.controller &&
        (hint === 500 || (!pool.some(x => x.controller) && c.location === L.MZ))
      )
        return id === C.spheres ? 600 : cost(c);
      if (src === C.sp) {
        if (c.controller) return removal(c) + 400;
        return guardBossCostScore(c, src, boss) ?? -300;
      }
      if (c.controller) return removal(c);
      // A bounce, banish or destroy prompt can also offer friendly cards.
      if (
        pool.some(x => x.controller) &&
        onField(c) &&
        oneOf(src, C.spheres, C.roar, C.wings, C.storm, C.sheridan, C.typhon, C.desire, C.charles, C.master, C.timaeus)
      )
        return -1000;
      if (hint === 501 || (c.location === L.HAND && oneOf(src, C.tract, C.prayers, C.queen) && hint !== 516))
        return discard(c);
      if (c.location === L.HAND && (hint === 507 || src === C.illusion || src === C.world))
        return id === C.illusion ? 420 : discard(c);
      if (material && !extra) return cost(c);
      if (src === C.imperial && c.location === L.HAND)
        return id === C.imperial && monsters.some(face) ? 610 : priority(id, C.beryl);
      if (src === C.spiritLink && c.location === L.GY && id === C.blueEyes) return 600;
      if (src === C.howl && vanilla(c) && oneOf(c.location, L.MZ, L.GY) && monsters.length && hint !== 509)
        return 5000 - (c.attack ?? 0);
      if (src === C.roar && vanilla(c)) return c.attack ?? 0;
      if (src === C.beryl || src === C.lode) {
        if (
          src === C.lode &&
          id === C.beryl &&
          !access(id) &&
          !m.normal &&
          !board.length &&
          this.variant === 'magikey_fs' &&
          inDeck(C.beryl) &&
          inDeck(C.drillbeam)
        )
          return 640;
        if (vanilla(c)) return normalValue(id) + (deck ? 60 : c.location === L.GY ? 30 : 0);
        if (id === C.lode) return access(id) ? 15 : 700;
        if (id === C.drillbeam) return access(id) ? 35 : 610;
        if (id === C.beryl) return access(id) ? 30 : !m.normal ? 590 : 490;
        if (id === C.roar) return !access(id) && !board.length && state.lp[seat] > 2000 ? 530 : 110;
        if (id === C.scream) return freeBeam && !access(id) ? 560 : 120;
        if (id === C.howl) return !access(id) && !board.length ? 500 : 100;
        if (id === C.fusion) return access(id) ? 20 : 380;
        if (id === C.imperial) return board.some(vanilla) ? 525 : 220;
      }
      if (src === C.spheres) return priority(id, C.beryl, C.blueEyes, C.hexer, C.rabbit);
      if (src === C.spirit || src === C.crimson) return priority(id, C.ultimateSpirit, C.sifr, C.storm, C.stardust);
      if (src === C.sage && c.location === L.MZ) return cost(c);
      if (src === C.prayers && extra) return id === C.neo ? 600 : boss(c) ? -500 : 50;
      if (src === C.pot && extra) return boss(c) || id === C.spiritLink ? -500 : 100;
      if (
        oneOf(
          src,
          C.sage,
          C.prayers,
          C.abyss,
          C.bingo,
          C.trueLight,
          C.arrival,
          C.spiritLink,
          C.mausoleum,
          C.pot,
          C.ultimateSpirit,
        )
      )
        return (
          priority(
            id,
            C.spirit,
            C.maiden,
            C.sage,
            C.arrival,
            C.blueEyes,
            C.prayers,
            C.majesty,
            C.veiler,
            C.beast,
            C.beryl,
          ) - (access(id) && id !== C.blueEyes ? 200 : 0)
        );
      if (src === C.journey || src === C.nefertari || src === C.amen) {
        if (hint === 516 || (vanilla(c) && pool.every(vanilla))) return c.location === L.HAND ? 650 : normalValue(id);
        if (extra) return priority(id, C.theseus, C.magellanica, C.sanwitch, C.adamante);
        return (
          priority(id, C.nefertari, C.amen, C.journey, C.burial, C.pact, C.ritual, C.thunder, C.waterfall) -
          (access(id) ? 180 : 0)
        );
      }
      if (src === C.pact || src === C.sphinx || src === C.ajat) {
        if (c.location === L.MZ || c.location === L.SZ) return cost(c);
        if (src === C.ajat && deck) return priority(id, C.sphinx, C.ritual, C.moth);
        return priority(id, C.sphinx, C.journey, C.burial, C.ajat, C.pact, C.nefertari) - (access(id) ? 180 : 0);
      }
      if (src === C.ritual || src === C.burial || src === C.daemon)
        return priority(id, C.ajat, C.sphinx, C.moth) || normalValue(id);
      if (src === C.illusion || src === C.destruction || src === C.servant)
        return priority(id, C.servant, C.eye, C.illusion, C.strength, C.dm) - (access(id) ? 200 : 0);
      if (src === C.eye)
        return extra ? priority(id, C.paladin, C.timaeus, C.master, C.destruction) : c.location === L.GY ? 480 : 120;
      if (src === C.fusion) return priority(id, C.underground, C.dragonlords, C.first, C.timaeus, C.imperial);
      if (src === C.tract) return priority(id, C.lurrie, C.engraver, C.tears, C.dipity);
      if (src === C.engraver && c.location === L.GY)
        return priority(id, C.lurrie, C.dipity, C.tears, C.requiem, C.sequence);
      if (src === C.andrabime) return monsters.filter(x => x.attribute === c.attribute).length * 100;
      if (src === C.tears) return priority(id, C.engraver, C.tract, C.requiem);
      if (src === C.requiem || src === C.sanct || src === C.lacrima) return priority(id, C.tears, C.engraver, C.lurrie);
      if (src === C.sequence && extra) return priority(id, C.desire, C.lacrima);
      if (src === C.transfurlmine) return priority(id, C.unlocking, C.maftea, C.world);
      if (src === C.mafteal) return priority(id, C.gryphon, C.kaba, C.dipity, C.clavkiys);
      if (src === C.manju) {
        if (has(hand, C.advanced) || access(C.maftea)) return priority(id, C.batos, C.gares);
        if (has(hand, C.batos) || has(hand, C.gares)) return priority(id, C.advanced, C.maftea);
        if (hand.some(vanilla)) return priority(id, C.highArt, C.batos);
      }
      if (src === C.world && !grave.some(vanilla) && !board.some(vanilla))
        return priority(id, C.batos, C.mafteal, C.clavkiys);
      if (oneOf(src, C.world, C.batos, C.manju, C.maftea, C.advanced, C.highArt, C.gares))
        return (
          priority(id, C.mafteal, C.batos, C.advanced, C.gares, C.maftea, C.ansya, C.andrabime, C.clavkiys) -
          (access(id) ? 175 : 0)
        );
      if (oneOf(hint, 500, 502, 503, 504, 507)) return cost(c);
      return (
        guardBossCostScore(c, src, boss) ??
        (vanilla(c) ? normalValue(id) : priority(id, C.lode, C.beryl, C.drillbeam, C.sage, C.journey))
      );
    };
    const rows = rank(pool, score);
    if (p.opcode === 21 || p.opcode === 25) return decide({ indices: rows.map(r => r.index) }, '排列连锁或卡片');
    if (p.opcode === 26 && p.finishable && (selected.length >= min || !rows.length || rows[0].score < 0))
      return decide({ cancel: true }, '素材已足够，停止追加');
    if (p.cancelable && (!rows.length || rows[0].score < 0)) return decide({ cancel: true }, '取消无收益选择');
    let count = p.opcode === 26 ? 1 : min;
    if (p.opcode === 15 && max > min) {
      if (
        (oneOf(src, C.nefertari, C.amen, C.journey) && (hint === 516 || pool.every(vanilla))) ||
        (oneOf(src, C.desire, C.storm, C.majesty) && pool.every(c => c.controller))
      )
        count = Math.min(max, rows.length);
      else if (src === C.ajat && hint === 504) count = Math.max(min, Math.min(max, foes.length, rows.length));
    }
    if (src === C.sp && count === 2 && pool.some(c => c.controller) && pool.some(c => !c.controller)) {
      const ownTarget = rows.find(r => !r.item.controller)!,
        foe = rows.find(r => r.item.controller)!;
      return decide({ indices: [ownTarget.index, foe.index] }, '小夜暂时除外双方怪兽');
    }
    if (
      count > rows.length ||
      count < 0 ||
      (count > max && p.opcode !== 26) ||
      rows.slice(0, count).some(r => !Number.isFinite(r.score))
    )
      fail('no safe legal selection');
    return decide(
      { indices: rows.slice(0, count).map(r => r.index) },
      attackTarget ? '选择安全攻击目标' : material ? '保留终场怪兽' : '按效果选择卡片',
    );
  }
}
