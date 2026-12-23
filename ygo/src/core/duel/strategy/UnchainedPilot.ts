import type { NativeAnswer, NativeCard, NativePrompt, NativeState } from '../NativeDuelClient.ts';
import { artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L,
  SHARED_POS as P,
  guardNormalSummon,
  guardHandTrapPhase,
  guardGenericEffectYn,
  guardBossCostScore,
  guardTurnOneExtraSummon,
  parseNativeMessages,
  resolvePromptCardCode,
  isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt,
  solveSelectSum,
  solveWeightedTribute,
  type NativeMessage,
  type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue,
  publicFieldRemovalValue,
  REFLECT_DAMAGE_MONSTERS,
} from './SharedOpponentEvaluation.ts';

export const UNCHAINED_CARDS = {
  soul: 1966438, // 双极之破械神
  one: 2295440, // 一对一
  requiem: 2463794, // 刻魔的镇魂棺
  bao: 4731783, // 无光之影 阿-宝·阿·库
  terror: 4779091, // 于贝尔-被憎恶的骑士
  imperm: 10045474, // 无限泡影
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  twinRage: 21419436, // 破械神双 罗寂刹
  maxx: 23434538, // 增殖的G
  squirmer: 24215921, // 地狱墓场蠕动者
  yama: 24269961, // 破械神王 阎摩
  droplet: 24299458, // 禁忌的一滴
  aruha: 26236560, // 破械童子 阿罗汉
  venom: 27118421, // 四天之龙 凶饿毒融合龙
  nibiru: 27204311, // 原始生命态 尼比鲁
  prison: 27412542, // 双王之械
  lacrima: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  abomination: 29479265, // 破械双王神 来迎
  shma: 31531914, // 破械式鬼 斯玛
  sarama: 31588572, // 破械童子 娑罗摩
  sanct: 32991300, // 刻魔的神圣棺
  unicorn: 38342335, // 梦幻崩影·独角兽
  unicornAlt: 38342336, // 梦幻崩影·独角兽
  impulse: 40366667, // 灵王的波动
  sharvara: 41165831, // 破械神 萨巴拉
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  lacrim: 46640168, // 刻魔 落泪之日
  exciton: 46772449, // 励辉士 入魔蝇王
  defender: 47172959, // 于贝尔-永远之爱的守护者
  superPoly: 48130397, // 超融合
  sequence: 49867899, // 刻魔的大圣棺
  escape: 53417695, // 破械唱导
  rakea: 53624265, // 破械童子 罗鬼刹
  ogre: 59438930, // 幽鬼兔
  ogreAlt: 59438931, // 幽鬼兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  lotus: 62318994, // 献祭魔界莲
  pain: 65261141, // 噩梦之苦痛
  rage: 67680512, // 破械神 罗寂刹
  rebirth: 67803035, // 破械转生
  kamura: 68625623, // 破械冥官 篁
  goblin: 71100270, // 百鬼罗刹的大饕兽
  muckraker: 71607202, // 魔界特派员 死亡主播
  moon: 71818935, // 闭锁天之月
  yubel: 78371393, // 于贝尔
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  gates: 80312545, // 七精的解门
  phantom: 80453041, // 于贝尔幻影
  chamber: 80801743, // 破械双极
  beckoning: 81034083, // 暗黑之招来神
  foolish: 81439173, // 愚蠢的埋葬
  foolishAlt: 81439174, // 愚蠢的埋葬
  irae: 82135803, // 刻魔 震怒之日
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  shyama: 88554436, // 破械神 萨玛
  spirit: 90829280, // 于贝尔精灵
  typhon: 93039339, // 灾厄之星 提·丰
  anguish: 93084621, // 破械神 阿罗魃
  throne: 93729896, // 噩梦之玉座
  princess: 93860227, // 优丽的灵镜姬
  linkSpell: 93898740, // 破械习合
  firelord: 94014327, // 破械焰魔天 阎摩
  droll: 94145021, // 小丑与锁鸟
  drollAlt: 94145022, // 小丑与锁鸟
  shara: 95136979, // 破械式鬼 萨拉
  lurrie: 97651498, // 魔轰神 路里
  goddess: 98127546, // 闭锁世界的冥神
  tract: 98567237, // 刻魔的咏圣
  paradise: 99989863, // 刻魔的乐园
  tour: 10802915, // 由魔界到现世的死亡导游
  rhino: 81035362, // 魔犀族战士
  access: 86066372, // 访问码语者
  apollousa: 4280258, // 召命之神弓-阿波罗萨
} as const;

export interface UnchainedDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Card = Pick<NativeCard, 'controller' | 'code' | 'location' | 'sequence'> &
  Partial<Omit<NativeCard, 'description'>> & {
    description?: number | string;
    direct?: boolean | number;
    disabled?: boolean;
    forced?: boolean;
  };
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = Partial<Omit<NativePrompt, 'choices' | 'cards' | 'selected' | 'card' | 'mandatory'>> & {
  opcode: number;
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  card?: Card;
  toBp?: boolean;
  toEp?: boolean;
  toM2?: boolean;
};
type State = Pick<NativeState, 'turn' | 'turnPlayer' | 'phase'> & {
  cards: readonly Card[];
  lp?: readonly number[];
  prompt?: Prompt | null;
};
type Decision = { answer: NativeAnswer; reason: string; code?: number };
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean };
const C = UNCHAINED_CARDS;
const backrow = new Set<number>([C.escape, C.chamber, C.prison, C.linkSpell]);
const twins = new Set<number>([C.aruha, C.rakea, C.sarama, C.shma]);
const yubels = new Set<number>([C.yubel, C.spirit]);
const bosses = new Set<number>([
  C.caesar,
  C.phantom,
  C.irae,
  C.firelord,
  C.abomination,
  C.goddess,
  C.apollousa,
  C.defender,
  C.sp,
  C.access,
  C.rage,
  C.twinRage,
  C.anguish,
  C.yama,
]);
const nonFiends = new Set<number>([C.sp, C.access, C.apollousa, C.venom, C.nibiru]);
const fusion = new Set<number>([C.sequence, C.tract, C.superPoly, C.venom]);
const pops = new Set<number>([
  ...twins,
  C.sharvara,
  C.shyama,
  C.shara,
  C.kamura,
  C.rebirth,
  C.escape,
  C.pain,
  C.squirmer,
  C.twinRage,
  C.yama,
]);
const nonMaterials = new Set<number>([C.kamura, C.rebirth, C.droplet, C.irae]);
const trapSets = new Set<number>([C.imperm, C.impulse, C.droplet, C.superPoly, C.escape, C.chamber, C.linkSpell]);
const field = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const down = (c: Card) => !!((c.position ?? 0) & P.FACE_DOWN);
const boss = (c: Card) => bosses.has(c.code) || (c.link ?? 0) >= 3 || (c.rank ?? 0) >= 6;
const power = (c: Card) => c.attack ?? c.baseAttack ?? 0;
const prefer = (code: number, ...order: number[]) => {
  const i = order.indexOf(code);
  return i < 0 ? 0 : 200 - i * 10;
};
const effectIndex = (id: number, desc: number) => (Math.floor(desc / 16) === id ? desc % 16 : -1);
const description = (x: Choice) =>
  artworkDescription(x.descriptionId || Number(x.card?.description) || Number(x.label) || 0);
const fail = (why: string): never => {
  throw new Error('UnchainedPilot: ' + why);
};

export class UnchainedPilot {
  private readonly deck: UnchainedDeck;
  private turn = -1;
  private decisions = 0;
  private cursor = 0;
  private chain = new Map<number, Link>();
  private resolving = 0;
  private source = 0;
  private sourceIndex = -1;
  private destination = 0;
  private attacker?: Card;
  private lastPick = 0;
  private turnLock = false;
  private sharvaraLock = false;
  private readonly revived = new Set<number>();
  private impulseLock = false;
  private noDirect = false;
  private used = new Set<string>();
  private seat = 0;

  constructor(
    deck: UnchainedDeck,
    private readonly fixedSeat?: 0 | 1,
  ) {
    this.deck = artworkDeck(deck);
    this.seat = fixedSeat ?? 0;
  }

  status() {
    return {
      program: 'unchained' as const,
      turn: this.turn,
      seat: this.seat,
      decisions: this.decisions,
      variant: this.deck.main.includes(C.spirit)
        ? 'yubel_fs'
        : this.deck.main.includes(C.engraver)
          ? 'fiendsmith'
          : this.deck.main.filter(x => x === C.kamura).length > 1
            ? 'meta'
            : 'pure',
      locks: { fiendOnly: this.fiendOnly, sharvara: this.sharvaraLock, impulse: this.impulseLock },
    };
  }

  private get fiendOnly() {
    return this.turnLock || this.sharvaraLock || this.revived.size > 0;
  }

  private reset(turn: number) {
    this.turn = turn;
    this.turnLock = this.noDirect = false;
    this.used.clear();
    this.endChain();
    this.attacker = undefined;
  }

  private endChain() {
    this.chain.clear();
    this.sourceIndex = -1;
    this.source = this.destination = this.resolving = this.lastPick = 0;
  }

  // Distinguish hand summons from summons by a trap. Only the former bind Sharvara.
  private applyEffect(id: number, loc: number, index: number) {
    this.used.add(id + '/' + loc);
    if (id === C.sharvara && loc === L.HAND) this.sharvaraLock = true;
    if (
      (id === C.aruha && loc === L.HAND) ||
      (loc === L.MZ && (((id === C.rakea || id === C.shma) && index !== 1) || (id === C.muckraker && index === 0)))
    )
      this.turnLock = true;
    if (id === C.impulse && loc === L.HAND) this.impulseLock = true;
    if (id === C.sp && index <= 0) this.noDirect = true;
  }

  private observe(s: State, messages?: readonly NativeMessage[]) {
    if (s.turn !== this.turn) this.reset(s.turn);
    if (messages) {
      if (messages.length < this.cursor) this.cursor = 0;
      for (const e of parseNativeMessages(messages, this.cursor)) {
        switch (e.kind) {
          case 'new_turn':
            this.reset(s.turn);
            break;
          case 'chaining':
            this.chain.set(e.chainIndex, e);
            this.attacker = undefined;
            break;
          case 'chain_solving':
            this.resolving = e.chainIndex;
            this.source = this.chain.get(e.chainIndex)?.code ?? 0;
            this.sourceIndex = effectIndex(this.source, this.chain.get(e.chainIndex)?.desc ?? 0);
            this.destination = 0;
            break;
          case 'chain_negated': {
            const link = this.chain.get(e.chainIndex);
            if (link) link.negated = true;
            break;
          }
          case 'chain_solved': {
            const i = e.chainIndex || this.resolving;
            const link = this.chain.get(i);
            if (link && !link.negated && link.controller === this.seat)
              this.applyEffect(link.code, link.location, effectIndex(link.code, link.desc));
            this.chain.delete(i);
            this.resolving = 0;
            break;
          }
          case 'chain_end':
            this.endChain();
            break;
          case 'sp_summoning':
            if (e.controller === this.seat && this.chain.get(this.resolving)?.code === C.firelord)
              this.revived.add(e.code);
            break;
          case 'move':
            if (
              e.newController === this.seat &&
              e.newLocation === L.MZ &&
              this.chain.get(this.resolving)?.code === C.firelord
            )
              this.revived.add(e.code);
            if (e.prevController === this.seat && e.prevLocation === L.MZ && e.newLocation !== L.MZ)
              this.revived.delete(e.code);
            if (e.code === C.sharvara && e.prevController === this.seat && e.prevLocation === L.MZ)
              this.sharvaraLock = false;
            break;
        }
      }
      this.cursor = messages.length;
    }
    for (const id of this.revived) {
      if (!s.cards.some(c => c.controller === this.seat && c.location === L.MZ && c.code === id && !down(c)))
        this.revived.delete(id);
    }
    if (
      !s.cards.some(c => c.controller === this.seat && c.location === L.MZ && c.code === C.sharvara && !down(c)) &&
      (s.prompt?.opcode === 11 || !this.chain.size)
    )
      this.sharvaraLock = false;
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state.prompt) return null;
    const s = artworkView(state);
    const p = s.prompt!;
    this.seat = this.fixedSeat ?? p.player ?? 0;
    if (p.retry || (p.player ?? this.seat) !== this.seat) fail('RETRY or wrong seat');
    this.observe(s, messages);
    this.decisions++;
    const relative = <T extends { controller: number }>(c: T) => ({ ...c, controller: c.controller ^ this.seat });
    const cards = s.cards.map(relative);
    const visible = (raw: Card): Card => {
      const c = relative(raw);
      const full = cards.find(
        x =>
          x.controller === c.controller &&
          x.location === c.location &&
          x.sequence === c.sequence &&
          (!c.code || x.code === c.code),
      );
      return { ...full, ...c, code: c.code || full?.code || 0 };
    };
    const mine = cards.filter(c => !c.controller);
    const other = cards.filter(c => c.controller);
    const board = mine.filter(field);
    const foes = other.filter(field);
    const monsters = foes.filter(c => c.location === L.MZ);
    const own = s.turnPlayer === this.seat;
    const enemyLP = s.lp?.[1 - this.seat] ?? 8000;
    const battle = s.phase >= 8 && s.phase < 0x100;
    const has = (id: number, loc: number) => mine.some(c => c.code === id && c.location === loc);
    const used = (id: number, loc: number) => this.used.has(id + '/' + loc);
    const hasSet = board.some(c => backrow.has(c.code) && down(c));
    const top = [...this.chain.values()].at(-1);
    const responding = top ? top.controller !== this.seat && !top.negated : !own;
    const locked = this.fiendOnly;
    const forbidden = (c: Card) => locked && (nonFiends.has(c.code) || (!!c.race && c.race !== 8));
    const source = resolvePromptCardCode(p) || this.source || top?.code || 0;
    const active = this.chain.get(this.resolving) ?? top;
    const activeIndex =
      active && active.code === source
        ? effectIndex(source, active.desc)
        : source === this.source
          ? this.sourceIndex
          : -1;
    const choices = [...(p.choices ?? [])];
    const emit = (answer: NativeAnswer, reason: string, code = source): Decision => ({ answer, reason, code });
    const value = (v: number, reason: string, code = source) => emit({ value: v }, reason, code);
    const expendable = (c: Card) =>
      c.code === C.yama && (used(C.yama, L.MZ) || !!c.disabled || !!((c.status ?? 0) & 1));
    // Own destruction is opt-in. The matching grave trigger must still be live.
    const pop = (c: Card, id: number) => {
      if (c.controller || !field(c)) return -1;
      if (id === C.firelord && down(c)) return -1;
      if (id === C.pain && !yubels.has(c.code) && c.code !== C.sarama) return -1;
      if (id === C.squirmer && !yubels.has(c.code)) return -1;
      if (c.location === L.SZ)
        return down(c) && backrow.has(c.code) && !used(c.code, L.GY) ? 400 + Number(c.code === C.chamber) : -1;
      if (id !== C.escape && yubels.has(c.code) && !used(c.code, L.GY)) return c.code === C.spirit ? 360 : 220;
      if (twins.has(c.code) && c.code !== id && !used(c.code, L.GY)) return 300;
      if (c.code === C.sharvara && !used(c.code, L.GY)) return 160;
      return -1;
    };
    const canPop = (id: number) =>
      board.some(c => pop(c, id) > 0 && ((id !== C.escape && id !== C.twinRage) || c.location === L.MZ));
    const attackScore = (a: Card, d: Card) => {
      if (REFLECT_DAMAGE_MONSTERS.has(d.code)) return -1;
      const defense = !!((d.position ?? 1) & 12);
      if (
        (a.code === C.defender ||
          ((yubels.has(a.code) || a.code === C.phantom) && board.some(c => c.code === C.pain && !down(c)))) &&
        !defense &&
        power(d) > 0 &&
        !a.disabled
      )
        return power(d);
      if (power(a) <= 0 || (!defense && power(a) <= power(d))) return -1;
      const v = publicBattleAttackValue(a, d, { cards });
      return v > 0 && !defense && power(a) - power(d) >= enemyLP ? 9000 : v;
    };
    const attack = (a: Card) =>
      !monsters.length || a.direct
        ? this.noDirect
          ? -1
          : power(a)
        : Math.max(...monsters.map(d => attackScore(a, d)));
    const attackers = board.filter(c => c.location === L.MZ && (c.position ?? 1) & P.ATTACK);
    const lethal = monsters.length
      ? attackers.some(a => attack(a) >= 9000)
      : !this.noDirect && attackers.reduce((n, c) => n + power(c), 0) >= enemyLP;
    const fieldBoss = board.some(c => boss(c) && !expendable(c));
    const effect = (c: Card, desc: number): number => {
      const id = c.code,
        loc = c.location,
        i = effectIndex(id, desc);
      const gy = loc === L.GY;
      if (!guardHandTrapPhase(id, own, s.phase, s.phase === 0x200)) return -1;
      if (
        this.impulseLock &&
        ((c.attribute ?? 0) & 0x19 ||
          [C.engraver, C.lacrima, C.irae, C.requiem, C.sequence, C.ogre, C.nibiru, C.fuwalos, C.maxx].some(
            x => x === id,
          ))
      )
        return -1;
      if (
        guardGenericEffectYn(id, desc, {
          hasFoeFaceUpMonster: monsters.some(x => !down(x)),
          hasFoeAnyCard: !!foes.length,
          foeGyLength: other.filter(x => x.location === L.GY).length,
        }) === false
      )
        return -1;
      if (
        gy &&
        (backrow.has(id) ||
          twins.has(id) ||
          id === C.sharvara ||
          id === C.shara ||
          id === C.yama ||
          id === C.rage ||
          id === C.anguish)
      )
        return 940;
      switch (id) {
        // The core only offers Caesar on effects including a special summon.
        case C.caesar:
        case C.impulse:
        case C.ash:
        case C.ogre:
        case C.apollousa:
          return responding && !(id === C.impulse && loc === L.HAND && this.deck.main.includes(C.engraver)) ? 980 : -1;
        case C.phantom:
          return responding ? 960 : -1;
        case C.maxx:
        case C.fuwalos:
        case C.purulia:
        case C.droll:
          return 925;
        case C.nibiru:
          return responding && !fieldBoss && !locked ? 910 : -1;
        case C.imperm:
        case C.droplet:
        case C.irae:
          return (gy ? foes.length : monsters.some(x => !down(x))) && (own || responding) ? 885 : -1;
        case C.rage:
          return !own && (s.phase === 4 || s.phase === 0x100) && monsters.some(x => !down(x)) ? 880 : -1;
        case C.anguish:
          return monsters.some(x => !down(x)) ? 960 : -1;
        case C.linkSpell:
          return monsters.length && board.some(x => [C.rage, C.anguish, C.yama].some(k => k === x.code)) ? 850 : -1;
        case C.escape:
          return foes.length && canPop(id) ? 855 : -1;
        case C.twinRage:
          return gy ? (responding ? 890 : -1) : canPop(id) && monsters.length ? 875 : -1;
        case C.sp:
          if (i === 1) return responding && monsters.some(x => !down(x)) ? 870 : -1;
          return !lethal && (foes.length || other.some(x => x.location === L.GY)) ? 870 : -1;
        case C.unicorn:
        case C.abomination:
        case C.typhon:
        case C.venom:
          return foes.length ? 865 : -1;
        case C.soul:
          return loc !== L.MZ || foes.length ? 845 : -1;
        case C.exciton:
          return !fieldBoss && foes.length > board.length ? 830 : -1;
        case C.paradise:
          return gy || (!fieldBoss && foes.length > board.length) ? 805 : -1;
        case C.superPoly:
          return monsters.length && !fieldBoss ? 840 : -1;
        case C.goblin:
          return gy || (i !== 1 && foes.some(x => x.location === L.SZ)) ? 740 : -1;
        case C.muckraker:
          return i === 0 ? 530 : -1;
        case C.engraver:
          return loc === L.MZ ? (monsters.length ? 875 : -1) : gy ? 760 : 810;
        case C.tract:
          return gy ? 615 : 805;
        case C.requiem:
          // Equip Lacrima before Engraver shuffles away the only available equip.
          if (gy && has(C.lacrima, L.MZ) && this.deck.extra.includes(C.princess)) return 795;
          return gy || i === 1 ? 705 : 790;
        case C.sequence:
          return gy || i === 1 ? 705 : 790;
        case C.lacrima:
        case C.sanct:
        case C.lacrim:
        case C.lurrie:
          return 780;
        case C.throne:
        case C.gates:
        case C.beckoning:
        case C.one:
        case C.lotus:
          return 745;
        case C.pain:
          return loc === L.HAND || canPop(id) || mine.some(x => x.location === L.HAND && yubels.has(x.code)) ? 740 : -1;
        case C.squirmer:
        case C.spirit:
          return 720;
        case C.yubel:
          return !fieldBoss ? 680 : -1;
        case C.terror:
          return monsters.length ? 680 : -1;
        case C.rebirth:
          return loc === L.HAND || i <= 0 || canPop(id) ? 690 : -1;
        case C.prison:
          return used(id, L.SZ) || used(id, L.HAND) ? -1 : 685;
        case C.foolish:
          return 680;
        case C.shma:
          return 675;
        case C.sarama:
          return canPop(id) ||
            mine.some(x => x.location === L.GY && x.code !== id &&
              (backrow.has(x.code) || twins.has(x.code)) && !used(x.code, L.GY))
            ? 655
            : -1;
        case C.shyama:
          if (gy && has(C.sharvara, L.MZ) && !board.some(x => x.code !== C.sharvara && pop(x, id) > 0)) return -1;
          return canPop(id) ? (gy ? 650 : 535) : -1;
        case C.kamura:
          if (gy) return !fieldBoss && monsters.length ? 625 : -1;
          return canPop(id) ? 595 : -1;
        case C.sharvara:
        case C.aruha:
        case C.rakea:
          return canPop(id) ? (id === C.rakea ? 540 : 580) : -1;
        case C.shara:
          return canPop(id) ||
            mine.some(x => x.location === L.HAND && (twins.has(x.code) || yubels.has(x.code) || x.code === C.sharvara))
            ? 560
            : -1;
        case C.chamber:
          return 555;
        case C.access:
          return i <= 0 || foes.length ? 870 : -1;
        case C.yama:
        case C.tour:
        case C.rhino:
        case C.goddess:
        case C.princess:
        case C.defender:
          return 900;
        case C.firelord:
          return desc !== 96 || foes.some(x => !down(x)) || canPop(id) ? 800 : -1;
        case C.bao:
          return foes.length || mine.some(x => x.location === L.GY && boss(x)) ? 710 : -1;
        default:
          return -1;
      }
    };

    // The core supplies legal summons. Reserve completed interruptions before
    // ranking a new link, then apply the same protection to its material prompt.
    const special = (c: Card) => {
      const id = c.code;
      if (forbidden(c) || guardTurnOneExtraSummon(id, s.turn) !== undefined) return -1;
      if (c.location !== L.EXTRA) return 600;
      const bodies = board.filter(x => x.location === L.MZ && (!boss(x) || expendable(x)));
      // Two spare monsters need not supply enough Link rating without the protected boss.
      if (fieldBoss && (id === C.access || id === C.abomination || id === C.anguish || id === C.apollousa)) {
        const rating = bodies.reduce((sum, x) => sum + (x.link || (x.code === C.yama ? 2 : 1)), 0);
        if (rating < (id === C.anguish ? 3 : 4)) return -1;
      }
      if (
        fieldBoss &&
        bodies.length < (id === C.requiem || id === C.typhon ? 1 : 2) &&
        id !== C.phantom &&
        id !== C.princess
      )
        return -1;
      switch (id) {
        case C.sp:
          return foes.length ? 915 : -1;
        case C.access:
          return monsters.length || enemyLP <= 5300 ? 935 : -1;
        case C.apollousa:
          return 835;
        case C.caesar:
          return 825;
        case C.phantom:
          return 815;
        case C.requiem:
        case C.princess:
        case C.sequence:
          return 775;
        case C.sanct:
          return 700;
        case C.moon:
          return this.deck.extra.includes(C.requiem) && !used(C.requiem, L.MZ) ? 665 : -1;
        case C.yama:
          return used(id, L.MZ) ? -1 : 645;
        case C.anguish:
          return monsters.some(x => !down(x)) ? 925 : -1;
        case C.goddess:
          return monsters.length ? 805 : -1;
        case C.unicorn:
          return foes.length ? 720 : -1;
        case C.abomination:
          return foes.length ? 845 : enemyLP <= 3000 ? 905 : 320;
        case C.rage:
          return has(id, L.MZ) ? -1 : 505;
        case C.firelord:
          return 495;
        case C.twinRage:
          return 480;
        case C.goblin:
        case C.bao:
        case C.muckraker:
          return 440;
        case C.typhon:
        case C.exciton:
          return monsters.length && !fieldBoss ? 150 : -1;
        default:
          return -1;
      }
    };
    const command = (x: Choice) => {
      if (x.label === '结束回合') return 1;
      if (x.label === '进入主要阶段 2') return 2;
      if (x.label === '进入战斗阶段') {
        if (lethal) return 1100;
        if (attackers.some(a => power(a) >= 2500 && attack(a) > 0)) return 920;
        return attackers.some(a => attack(a) > 0) ? 370 : 0;
      }
      if (!x.card) return -1;
      const c = visible(x.card),
        id = c.code;
      if (c.controller) return -1;
      switch (x.label) {
        case '攻击':
        case '直接攻击':
          return attack(c) > 0 ? 100 + attack(c) : -1;
        case '发动':
        case '连锁发动':
          return effect(c, description(x));
        case '通常召唤':
          if (guardNormalSummon(id, c.level ?? 0) !== undefined) return -1;
          if (id === C.tour) return 755;
          if (id === C.beckoning || id === C.lotus || id === C.lacrima) return 735;
          if (id === C.shma) return 640;
          if (twins.has(id) || id === C.rhino || id === C.shara || id === C.lurrie) return 510;
          return -1;
        case '特殊召唤':
          return special(c);
        case '改变表示形式':
          return own && s.phase === 4 && ((c.position ?? 0) & 12) && attack(c) > 0 ? 945 : -1;
        case '反转召唤':
          return 350;
        case '覆盖魔法／陷阱':
          if (
            backrow.has(id) &&
            !used(id, L.GY) &&
            !hasSet &&
            mine.some(
              y => y.location === L.HAND && [C.sharvara, C.aruha, C.shma, C.kamura, C.shara].some(k => k === y.code),
            )
          )
            return 670;
          return trapSets.has(id) ? 110 : -1;
        default:
          return -1;
      }
    };
    if ([10, 11, 16].includes(p.opcode)) {
      if (p.opcode === 11) {
        this.attacker = undefined;
        if (p.toBp) choices.push({ label: '进入战斗阶段', value: 6 });
        if (p.toEp) choices.push({ label: '结束回合', value: 7 });
      }
      if (p.opcode === 10) {
        if (p.toM2) choices.push({ label: '进入主要阶段 2', value: 2 });
        if (p.toEp) choices.push({ label: '结束回合', value: 3 });
      }
      const best = choices
        .map(x => ({ x, score: p.forced && x.card?.forced ? 3000 : command(x) }))
        .sort((a, b) => b.score - a.score)[0];
      if (!best || (best.score < 0 && !p.forced)) {
        if (p.opcode === 16) return value(-1, '保留干扰');
        return fail('no safe native command');
      }
      const { x } = best;
      const c = x.card && visible(x.card);
      this.source = c?.code ?? 0;
      this.sourceIndex = effectIndex(this.source, description(x));
      this.lastPick = 0;
      this.destination = x.label === '特殊召唤' ? this.source : 0;
      this.attacker = x.label.endsWith('攻击') && c ? c : undefined;
      if (c && x.label.endsWith('发动') && !messages?.length)
        this.applyEffect(c.code, c.location, effectIndex(c.code, description(x)));
      return value(x.value, x.label + (c ? ' ' + (c.name || c.code) : ''), this.source);
    }
    const desc = artworkDescription(p.description || Number(p.card?.description) || 0);
    const id =
      resolvePromptCardCode(p) ||
      (desc >= 16 && Object.values<number>(C).includes(Math.floor(desc / 16)) ? Math.floor(desc / 16) : source);
    if (p.opcode === 12 || p.opcode === 13) {
      const index = effectIndex(id, desc);
      const c = p.card
        ? visible(p.card)
        : (mine.find(x => x.code === id) ?? { code: id, controller: 0, location: L.MZ, sequence: 0 });
      let yes = effect(c, desc) > 0;
      if (p.opcode === 13) {
        if (id === C.firelord) yes = foes.some(x => !down(x)) || canPop(id);
        if ((id === C.yama && index === 2) || (id === C.rebirth && index > 0)) yes = canPop(id);
        if (id === C.shyama && index === 1) yes = foes.some(x => x.location === L.SZ) || hasSet;
        if (id === C.squirmer) yes = canPop(id);
        if (id === C.kamura && index === 2) yes = true;
        if (id === C.kamura && index === 3) yes = monsters.length > 0;
        if (id === C.kamura && index === 4) yes = foes.length > 0;
        if (id === C.throne && index === 2) yes = this.lastPick === C.spirit;
        if (id === C.yubel) yes = false;
        if (id === C.shara && index === 1) yes = true;
      }
      if (yes) {
        this.source = id;
        this.sourceIndex = index;
        this.destination = 0;
        if (p.opcode === 12 && !messages?.length) this.applyEffect(id, c.location, index);
      }
      return value(Number(yes), yes ? '发动可获益效果' : '保留资源', id);
    }
    const pool = (p.cards ?? []).map(visible);
    const min = p.min ?? 1,
      max = p.max ?? min;
    const choosingMaterials =
      !!this.destination && (p.opcode === 26 || (p.opcode === 15 && !pool.every(c => c.location === L.EXTRA)));
    const material =
      choosingMaterials ||
      (!pops.has(source) && isMaterialSelectionPrompt(p.opcode, source, pool, nonMaterials, fusion) &&
        !(source === C.sequence && activeIndex === 1));
    const attacking =
      !!this.attacker &&
      (!source || source === this.attacker.code) &&
      p.opcode === 15 &&
      isBattleAttackTargetPrompt(own, battle, this.chain.size, min, max, pool);
    // Keep native indices intact, even for multiple copies of the same print.
    const priority = (c: Card) => {
      const k = c.code;
      if (attacking) return attackScore(this.attacker!, c);
      if (c.controller) {
        if (material) return 2000 + power(c) / 10;
        return 600 + publicFieldRemovalValue(c, undefined, { cards }) + power(c) / 50;
      }
      if (c.location === L.EXTRA) {
        if (forbidden(c)) return -1;
        if (source === C.paradise) return prefer(k, C.irae, C.lacrim);
        if (source === C.anguish) return prefer(k, C.access, C.abomination, C.firelord, C.unicorn, C.sp);
        if (fusion.has(source)) return prefer(k, C.irae, C.defender, C.lacrim, C.venom);
        return prefer(k, C.sp, C.anguish, C.unicorn, C.abomination, C.firelord, C.twinRage, C.rage);
      }
      if (material) {
        if (field(c) && boss(c) && !expendable(c)) return -500;
        if (c.location === L.GY) return 400 + prefer(k, C.terror, C.yubel, C.spirit, C.lurrie, C.moon);
        if (expendable(c)) return 350;
        return 100 + prefer(k, C.sharvara, C.rhino, C.lurrie, C.shyama, C.shma, C.tour) - power(c) / 100;
      }
      if (field(c)) {
        if (source === C.sp && pool.some(x => x.controller) && min === 1) return -1;
        if (source === C.firelord) return pop(c, source);
        if (source === C.linkSpell) return prefer(k, C.anguish, C.rage, C.yama);
        if (pops.has(source)) return pop(c, source);
        if (source === C.requiem || source === C.sequence) return prefer(k, C.irae, C.engraver, C.lacrima);
        if (source === C.engraver && c.location === L.SZ) return 310;
        const guard = guardBossCostScore(c, source, boss);
        if (guard !== undefined) return guard;
        if (source === C.droplet) return k === C.sharvara ? 350 : 30;

        return 5;
      }
      if (c.location === L.HAND && ![C.yama, C.chamber, C.squirmer, C.shara, C.requiem].some(x => x === source)) {
        if (source === C.pain || source === C.phantom) return prefer(k, C.spirit, C.yubel);
        if (source === C.gates && k === C.spirit) return 300;
        return prefer(k, C.lurrie, C.sharvara, C.shyama, C.engraver, C.squirmer, C.shara, C.spirit);
      }
      if (c.location & L.OVERLAY) return prefer(k, C.sharvara, C.engraver, C.shyama);
      switch (source) {
        case C.tour:
          return prefer(k, C.rhino, C.sarama, C.rakea, C.aruha);
        case C.foolish:
        case C.rhino:
          return prefer(k, has(C.sharvara, L.GY) || hasSet ? C.shyama : C.sharvara, C.shyama, C.engraver);
        case C.sharvara:
          return prefer(k, has(C.escape, L.SZ) ? C.chamber : C.escape, C.chamber, C.linkSpell, C.prison);
        case C.sarama:
          if (c.location === L.GY)
            return used(k, L.GY) ? -1 : prefer(k, C.chamber, C.escape, C.prison, C.linkSpell, C.aruha, C.rakea);
          break;
        case C.yama:
          if (activeIndex === 0 || (activeIndex !== 1 && (pool.some(x => x.location === L.DECK) || has(C.yama, L.MZ))))
            return prefer(k, has(C.sharvara, L.HAND) ? C.shara : C.sharvara, C.aruha, C.shara, C.sarama, C.soul);
          return prefer(k, C.caesar, C.rage, C.anguish, C.sharvara, C.soul, C.shyama, C.sarama);
        case C.prison:
          if (
            activeIndex === 0 ||
            (has(C.prison, L.SZ) && !used(C.prison, L.GY)) ||
            pool.some(x => backrow.has(x.code))
          )
            return prefer(k, has(C.sharvara, L.HAND) && !hasSet ? C.chamber : C.shma, C.sharvara, C.aruha, C.escape);
          break;
        case C.rebirth:
          return prefer(k, C.prison, C.linkSpell);
        case C.rage:
        case C.anguish:
          return prefer(k, C.sharvara, C.shara, C.aruha);
        case C.engraver:
          return prefer(k, C.tract, C.paradise, C.moon, C.lurrie, C.requiem, C.lacrima);
        case C.tract:
          return prefer(k, C.lurrie, C.lacrima, C.engraver);
        case C.requiem:
          return prefer(k, C.lacrima, C.engraver);
        case C.lacrima:
          return prefer(k, has(C.engraver, L.GY) ? C.paradise : C.engraver, C.engraver, C.requiem);
        case C.irae:
          return prefer(k, C.moon, C.lurrie, C.lacrima, C.requiem);
        case C.lacrim:
        case C.sanct:
          return prefer(k, C.engraver, C.lacrima);
        case C.throne:
          return prefer(k, has(C.lotus, L.HAND) ? C.spirit : C.lotus, C.beckoning, C.spirit, C.yubel);
        case C.lotus:
        case C.phantom:
          return prefer(k, C.spirit, C.yubel);
        case C.spirit:
          return prefer(k, C.pain, C.yubel);
        case C.gates:
          return c.location === L.GY ? prefer(k, C.spirit, C.lotus, C.beckoning, C.pain) : prefer(k, C.beckoning);
        case C.one:
          return prefer(k, C.beckoning, C.lotus, C.spirit);
        case C.beckoning:
          return prefer(k, C.gates);
        case C.pain:
          return prefer(k, C.squirmer, C.spirit, C.lotus);
        case C.squirmer:
          return prefer(k, C.spirit, C.lotus, C.yubel);
        case C.chamber:
          if (c.location === L.DECK) return prefer(k, has(C.sharvara, L.MZ) ? C.shyama : C.sharvara, C.sarama, C.rakea);
          return prefer(k, C.rage, C.yama, C.soul, C.sharvara);
        case C.firelord:
        case C.muckraker:
        case C.bao:
          return 10 + power(c) / 100 + prefer(k, C.rage, C.yama, C.soul, C.sharvara);
        case C.access:
          return 10 + (c.link ?? 0) * (activeIndex === 1 ? -1 : 50);
      }
      if (backrow.has(source) || twins.has(source) || source === C.shara) {
        if (source === C.shara && c.location === L.HAND)
          return prefer(k, C.spirit, C.sarama, C.aruha, C.rakea, C.sharvara, C.yubel);
        if (source === C.shma && hasSet) return prefer(k, C.rakea, C.sarama, C.aruha);
        if (source === C.shma && !hasSet) return prefer(k, C.sarama, C.aruha, C.rakea, C.sharvara);
        if (has(C.sharvara, L.MZ)) return prefer(k, C.shyama, C.sarama, C.rakea);
        return prefer(k, hasSet ? C.rakea : C.sarama, C.sharvara, C.shyama, C.aruha, C.soul);
      }
      return 10;
    };
    const indices = (xs: number[], reason: string) => emit({ indices: xs }, reason);
    switch (p.opcode) {
      case 15:
      case 26: {
        // Keep unsafe costs negative for optional prompts. For mandatory costs,
        // spend disabled or weaker bodies before live interruptions and finishers.
        const protection = (c: Card) =>
          !boss(c) || expendable(c) ? 0 : c.disabled || ((c.status ?? 0) & 1) ? 1 : 2;
        const ranked = pool.map((c, i) => ({ c, i, v: priority(c) })).sort((a, b) => {
          if (a.v < 0 && b.v < 0 && !a.c.controller && !b.c.controller && field(a.c) && field(b.c))
            return protection(a.c) - protection(b.c) || power(a.c) - power(b.c) || b.v - a.v;
          return b.v - a.v;
        });
        const best = ranked[0];
        if (
          p.opcode === 26 &&
          p.finishable &&
          !(source === C.droplet && best?.v > 0 && (p.selected?.length ?? 0) < monsters.filter(x => !down(x)).length)
        )
          return emit({ cancel: true }, '素材已足够');
        if ((!best || best.v < 0) && p.cancelable) return emit({ cancel: true }, '避免消耗终场');
        if (!best && p.opcode === 26 && p.selected?.length)
          return indices([p.selected.length - 1], '撤回最后一张已选素材');
        if (!best && min) return fail('empty selection');
        let n = p.opcode === 26 ? 1 : min;
        if (
          p.opcode === 15 &&
          !material &&
          (source === C.irae || source === C.firelord || source === C.kamura || source === C.rebirth)
        )
          n = Math.max(n, Math.min(max, ranked.filter(x => x.v > 0).length));
        const picks = ranked.slice(0, n);
        // Some cores combine the two targets into one SELECT_CARD.
        if (
          n === 2 &&
          (source === C.escape || source === C.sp || source === C.linkSpell) &&
          ranked.some(x => x.c.controller) &&
          ranked.some(x => !x.c.controller)
        ) {
          picks[0] = ranked.find(x => !x.c.controller)!;
          picks[1] = ranked.find(x => x.c.controller)!;
        }
        if (picks.length !== n) return fail('short selection');
        if (p.cancelable && picks.some(x => x.v < 0)) return emit({ cancel: true }, '保护终场');
        this.lastPick = picks[0]?.c.code ?? 0;
        if (best?.c.location === L.EXTRA && fusion.has(source)) this.destination = this.lastPick;
        return indices(
          picks.map(x => x.i),
          attacking ? '战斗目标' : material ? '保留终场并支付素材' : '效果选卡',
        );
      }
      case 20:
      case 23: {
        const result =
          p.opcode === 20
            ? solveWeightedTribute(pool, min, max, priority)
            : solveSelectSum({ ...p, cards: pool }, priority);
        if (result) return indices(result, '满足素材数值');
        if (p.cancelable) return emit({ cancel: true }, '素材不足');
        return fail('unsatisfied material requirement');
      }
      case 18:
      case 24:
        return indices(
          (p.places ?? [])
            .map((x, i) => ({
              i,
              v: Number(x.controller === this.seat) * 10 + Number(x.location === L.MZ && x.sequence >= 5),
            }))
            .sort((a, b) => b.v - a.v)
            .slice(0, p.count || 1)
            .map(x => x.i),
          '选择区域',
        );
      case 19: {
        const defense = id === C.yubel || id === C.spirit || id === C.phantom;
        const want = defense && !has(C.pain, L.SZ) ? P.DEFENSE : P.ATTACK;
        return value((choices.find(x => x.value === want) ?? choices[0]).value, '选择表示形式');
      }
      case 14: {
        if (source === C.princess) {
          const draw = choices.find(x => description(x) === C.princess * 16 + 2);
          if (draw) return value(draw.value, '灵镜姬抽卡');
        }
        const summon = choices.find(x => /特殊召唤/.test(x.label) || description(x) === 1152);
        return value((summon ?? choices[0]).value, '优先特殊召唤');
      }
      case 21:
      case 25:
        return indices(
          pool.map((_, i) => i),
          '原核顺序',
        );
      case 30:
        return value(Number(!!this.attacker && attack(this.attacker) > 0), '战斗回卷');
      case 132:
        return value(2, '猜拳');
      case 140:
      case 141:
        return indices(
          choices.slice(0, p.count || 1).map((_, i) => i),
          '宣言',
        );
      case 143:
        return value(choices[0].value, '宣言数值');
      default:
        return fail('unsupported opcode ' + p.opcode);
    }
  }
}
