import { CardPolicy } from './SharedCardPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicFieldFollowupValue,
  publicGraveRemovalValue, publicRemovalWindowValue, publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, PublicConfirmedSelection, PublicNamedNegation, publicActivationNegationProtected,
  publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectSpecialSummons,
  publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection,
  publicSelectionDetails, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  additionalHandTrapScore, boardSpellScore, calledEffectTarget, calledRevivalTargetInstance, isDrawTax, namedStarterProtection,
  standardHandTrapScore, thrustSetSearchValue, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const MARINCESS_CARDS = {
  bahamut: 440556, // 龙神鲨
  rock: 5524387, // 海晶少女 石狗公
  imperm: 10045474, // 无限泡影
  raigeki: 12580477, // 雷击
  ash: 14558127, // 灰流丽
  feather: 18144506, // 鹰身女妖的羽毛扫
  featherAlt: 18144507, // 鹰身女妖的羽毛扫
  ran: 18494511, // 冰水帝 霓石精·海女神
  aqua: 20934852, // 海晶少女 水波葵叶船蛸
  springirl: 21057444, // 海晶少女 活跃少女斯氏金翅雀鲷
  called: 24224830, // 墓穴的指名者
  talents: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  mandarin: 28174796, // 海晶少女 官服鱼
  angel: 30691817, // 海晶少女 海天使
  silent: 31059809, // 寂静海刺水母
  thrust: 35269904, // 三战之号
  seahorse: 36492575, // 海晶少女 海马
  trickstar: 37405032, // 淘气仙星·阿库阿安琪儿
  impulse: 40366667, // 灵王的波动
  miko: 40680521, // 群豪之聚-幻中
  ninja: 41525660, // 群豪之忍者-南月
  slug: 43735670, // 海晶少女 青高海牛
  zealantis: 45112597, // 世海龙 西兰提斯
  reef: 47910940, // 海晶少女 大泡堡礁
  shinonome: 49131917, // 群豪之巫女-东云
  wave: 52945066, // 海晶少女波动
  archive: 53309998, // 存档海马
  gozen: 53334471, // 御前试合
  kaiju: 55063751, // 海龟坏兽 加美西耶勒
  cradle: 55343303, // 冰水摇篮
  mining: 57160136, // 电脑网挖矿
  dive: 57329501, // 海晶少女的潜逅
  sleepy: 57541158, // 海晶少女 沉睡处女拟态革鲀
  splash: 59859086, // 飞溅闪屏法师
  solo: 60095092, // 群豪觉醒-单人激活
  crossout: 65681983, // 抹杀之指名者
  stealth: 67557908, // No.4 猛毒刺胞 隐形水母怪
  crystal: 67712104, // 海晶少女 水晶心
  eria: 73309655, // 清冽之水灵使 艾莉娅
  belle: 73642296, // 屋敷童
  anemone: 79130389, // 海晶少女 奶嘴海葵
  reborn: 83764718, // 死者苏生
  rebornAlt: 83764719, // 死者苏生
  triangle: 84546257, // 海晶少女 珊瑚大三角
  gymir: 86682165, // 冰水啼 霓石精·海神
  hojo: 88919365, // 群豪之武者-北条
  smallWorld: 89558743, // 小世界现象
  toad: 90809975, // 饼蛙
  ocean: 91027843, // 海晶少女的斗海
  tang: 91953000, // 海晶少女 蓝倒吊
  droll: 94145021, // 小丑与锁鸟
  wonder: 94207108, // 海晶少女 妙晶心
  heartling: 94942656, // 隐形水母怪碟状幼体
  chengying: 96633955, // 相剑大公-承影
  pascalus: 99885917, // 海晶少女 紫红拟花鮨
} as const;

const C = MARINCESS_CARDS;
const FEATHER = artworkCode(C.feather), REBORN = artworkCode(C.reborn);
export type MarincessDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };

type Card = GuardrailCard & {
  attribute?: number; originalAttribute?: number; race?: number; status?: number;
  linkMarker?: number; overlays?: readonly number[]; direct?: boolean; forced?: boolean;
  description?: number; parameter?: number; tribute?: number; available?: number;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; forced?: boolean };
type Prompt = Omit<GuardrailPrompt, 'card' | 'cards' | 'selected'> & {
  card?: Card; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; choices?: Choice[];
  places?: PublicTarget[]; hint?: string | number; count?: number; forced?: boolean;
  target?: number; mode?: number; announceCards?: Card[]; filters?: number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Source = { code: number; location: number; effect: number; owner?: number; summon?: boolean };
type Chain = PublicEffect & { index: number; activationNegated?: boolean };
type Variant = 'pure' | 'stealth' | 'icejade' | 'synchro';

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const PZONE = 0x200;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const WATER = 2, AQUA = 64, CYBERSE = 0x1000000;
const MONSTER = 1, EFFECT = 0x20, TUNER = 0x1000, TOKEN = 0x4000;
const FUSION = 0x40, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const MAIN = 4, MAIN_2 = 0x100, END = 0x200;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, search: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, face: 514,
  equip: 518, control: 520, replace: 521, reveal: 526, place: 527, link: 533, keep: 534, attack: 549, target: 551,
  negate: 573, operate: 574, fieldFirst: 575,
} as const;

const marincessMain = new Set<number>([C.tang, C.pascalus, C.seahorse, C.springirl, C.mandarin, C.sleepy, C.trickstar]);
const marincessLinks = new Set<number>([C.slug, C.angel, C.anemone, C.crystal, C.triangle, C.rock, C.aqua, C.reef, C.wonder]);
const marincess = new Set<number>([...marincessMain, ...marincessLinks, C.ocean, C.dive, C.wave]);
const bosses = new Set<number>([C.aqua, C.reef, C.wonder, C.toad, C.stealth, C.gymir, C.chengying, C.miko]);
const ranks = new Set<number>([C.bahamut, C.stealth, C.heartling, C.toad]);
const synchros = new Set<number>([C.gymir, C.chengying]);
const vv = new Set<number>([C.shinonome, C.ninja, C.hojo, C.miko]);
const waterOaths = new Set<number>([C.triangle, C.silent]);
const nonMaterials = new Set<number>(Object.values(C).map(artworkCode));
const known = new Set<number>([...nonMaterials, ...GENERIC_HANDTRAPS]);
const reflectors = new Set([...REFLECT_DAMAGE_MONSTERS, 80453041, 47172959, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679]);
const LIGHT_EARTH_WIND = 0x10 | 0x1 | 0x8;
const ICEJADE_TOKEN = 18494512;
const NIGHTMARE_PAIN = 65261141;
const YUBEL_GUARDIAN = 47172959;
const YUBEL_BATTLE_BURN = new Set([78371393, 4779091, 31764700]);
const YUBEL = new Set([...YUBEL_BATTLE_BURN, 90829280, 80453041, YUBEL_GUARDIAN]);
const CREATURE_SWAP = 31036355;

// Native selection messages can omit the printed stats. Values observed on a
// physical field slot still take precedence over this catalog.
const printed = new Map<number, readonly [level: number, attribute: number, race: number, type: number, atk: number, def: number]>([
  [C.bahamut, [0, WATER, 0x40000, 0x800021, 2600, 2100]],
  [C.rock, [0, WATER, 0x1000000, 0x4000021, 2500, 0]],
  [C.ash, [3, 0x4, 0x10, 0x1021, 0, 1800]],
  [C.ran, [7, WATER, AQUA, 0x1021, 1500, 2500]],
  [C.aqua, [0, WATER, 0x1000000, 0x4000021, 2300, 0]],
  [C.springirl, [4, WATER, 0x1000000, 0x21, 1200, 1000]],
  [C.nibiru, [11, 0x10, 0x100, 0x21, 3000, 600]],
  [C.mandarin, [1, WATER, 0x1000000, 0x21, 100, 100]],
  [C.angel, [0, WATER, 0x1000000, 0x4000021, 1000, 0]],
  [C.silent, [4, WATER, AQUA, 0x21, 800, 1300]],
  [C.seahorse, [3, WATER, 0x1000000, 0x21, 1400, 1000]],
  [C.trickstar, [4, WATER, 0x4, 0x21, 0, 0]],
  [C.miko, [10, WATER, 0x2, 0x1000061, 2800, 2800]],
  [C.ninja, [6, WATER, 0x2, 0x1000021, 1800, 1800]],
  [C.slug, [0, WATER, 0x1000000, 0x4000021, 1500, 0]],
  [C.zealantis, [0, WATER, 0x40000, 0x4000021, 2500, 0]],
  [C.reef, [0, WATER, 0x1000000, 0x4000021, 2600, 0]],
  [C.shinonome, [2, WATER, 0x2, 0x1000021, 500, 500]],
  [C.archive, [3, WATER, 0x1000000, 0x21, 300, 2100]],
  [C.kaiju, [8, WATER, AQUA, 0x21, 2200, 3000]],
  [C.sleepy, [5, WATER, 0x1000000, 0x21, 500, 2500]],
  [C.splash, [0, WATER, 0x1000000, 0x4000021, 1100, 0]],
  [C.stealth, [0, WATER, AQUA, 0x800021, 1900, 1500]],
  [C.crystal, [0, WATER, 0x1000000, 0x4000021, 0, 0]],
  [C.eria, [0, WATER, 0x2, 0x4000021, 1850, 0]],
  [C.belle, [3, 0x1, 0x10, 0x1021, 0, 1800]],
  [C.anemone, [0, WATER, 0x1000000, 0x4000021, 2000, 0]],
  [C.triangle, [0, WATER, 0x1000000, 0x4000021, 1500, 0]],
  [C.gymir, [10, WATER, AQUA, 0x2021, 3000, 1500]],
  [C.hojo, [8, WATER, 0x2, 0x1000021, 1900, 1900]],
  [C.toad, [0, WATER, AQUA, 0x800021, 2200, 0]],
  [C.tang, [4, WATER, 0x1000000, 0x21, 1500, 1200]],
  [C.droll, [1, 0x8, 0x2, 0x21, 0, 0]],
  [C.wonder, [0, WATER, 0x1000000, 0x4000021, 2400, 0]],
  [C.heartling, [0, WATER, AQUA, 0x800021, 1900, 1500]],
  [C.chengying, [10, WATER, 0x800000, 0x2021, 3000, 3000]],
  [C.pascalus, [4, WATER, 0x1000000, 0x21, 1200, 2000]],
  [ICEJADE_TOKEN, [3, WATER, AQUA, MONSTER | TOKEN, 0, 0]],
  [C.imperm, [0, 0, 0, 0x4, 0, 0]],
  [C.impulse, [0, 0, 0, 0x4, 0, 0]],
  [C.wave, [0, 0, 0, 0x4, 0, 0]],
  [C.gozen, [0, 0, 0, 0x20004, 0, 0]],
  [C.raigeki, [0, 0, 0, 0x2, 0, 0]],
  [FEATHER, [0, 0, 0, 0x2, 0, 0]],
  [C.called, [0, 0, 0, 0x10002, 0, 0]],
  [C.talents, [0, 0, 0, 0x2, 0, 0]],
  [C.thrust, [0, 0, 0, 0x2, 0, 0]],
  [C.cradle, [0, 0, 0, 0x2, 0, 0]],
  [C.mining, [0, 0, 0, 0x2, 0, 0]],
  [C.dive, [0, 0, 0, 0x2, 0, 0]],
  [C.solo, [0, 0, 0, 0x2, 0, 0]],
  [C.crossout, [0, 0, 0, 0x10002, 0, 0]],
  [REBORN, [0, 0, 0, 0x2, 0, 0]],
  [C.smallWorld, [0, 0, 0, 0x2, 0, 0]],
  [C.ocean, [0, 0, 0, 0x80002, 0, 0]],
]);
const linkFacts = new Map<number, readonly [rating: number, arrows: number]>([
  [C.slug, [1, 2]], [C.angel, [1, 8]], [C.anemone, [2, 10]], [C.crystal, [2, 5]],
  [C.splash, [2, 260]], [C.eria, [2, 5]], [C.triangle, [3, 133]], [C.rock, [3, 42]],
  [C.aqua, [4, 170]], [C.reef, [4, 43]], [C.wonder, [4, 45]], [C.zealantis, [4, 170]],
]);

const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const sameSlot = (a: PublicTarget, b: PublicTarget) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const slot = (c: PublicTarget) => [c.controller, c.location, c.sequence].join(':');
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const water = (c: Card) => c.attribute === WATER;
const level = (c: Card) => c.level ?? 0;
const link = (c: Card) => c.link ?? 0;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const isBoss = (c: Card) => bosses.has(c.code) && !disabled(c);
const monster = (c: Card) => !!((c.type ?? 0) & MONSTER);
const validCount = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : -1;
const choiceDesc = (o: Choice) => o.descriptionId ?? o.card?.description ??
  (/^\d+$/.test(o.label) ? artworkDescription(Number(o.label)) : 0);
const rank = <T>(pool: readonly T[], score: (item: T) => number) => pool.map((item, index) => ({
  item, index, score: score(item),
})).sort((a, b) => b.score - a.score || a.index - b.index);

function facts(c: Card): Card {
  const stat = printed.get(c.code);
  const links = linkFacts.get(c.code);
  return {
    ...c, level: c.level ?? stat?.[0], attribute: c.attribute || stat?.[1],
    race: c.race || stat?.[2], type: c.type || stat?.[3],
    attack: c.attack ?? c.baseAttack ?? stat?.[4], defense: c.defense ?? stat?.[5],
    link: c.link || links?.[0], linkMarker: c.linkMarker || links?.[1],
  };
}

function bestGroup<T>(
  pool: readonly T[], min: number, max: number, accept: (group: readonly T[]) => boolean,
  score: (group: readonly T[]) => number,
): T[] | undefined {
  let best: T[] | undefined;
  let bestScore = -Infinity;
  const visit = (offset: number, group: T[]) => {
    if (group.length >= min && accept(group)) {
      const value = score(group);
      if (value > bestScore) {
        best = group;
        bestScore = value;
      }
    }
    if (group.length >= max) return;
    for (let i = offset; i < pool.length; i++) visit(i + 1, [...group, pool[i]]);
  };
  visit(0, []);
  return best;
}

function totals(cards: readonly Card[], weights: (c: Card) => readonly number[]): number[] {
  return cards.reduce((sums, c) => [...new Set(sums.flatMap(n => weights(c).map(weight => n + weight)))], [0]);
}

const linkWeights = (c: Card) => link(c) > 1 ? [1, link(c)] : [1];
const nativeWeights = (c: Card) => {
  const n = (c.parameter ?? level(c)) >>> 0;
  if (n & 0x80000000) return [n & 0x7fffffff];
  return n >>> 16 ? [n & 0xffff, n >>> 16] : [n & 0xffff];
};

const positionOf = (c: PublicTarget) => c.sequence < 5
  ? [c.controller === 0 ? c.sequence : 4 - c.sequence, c.controller === 0 ? 0 : 2]
  : [c.sequence === (c.controller === 0 ? 5 : 6) ? 1 : 3, 1];
const directions = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
  [64, -1, 1], [128, 0, 1], [256, 1, 1]] as const;
function pointsTo(c: Card, to: PublicTarget): boolean {
  const [x, y] = positionOf(c), [tx, ty] = positionOf(to);
  const d = c.controller === 0 ? 1 : -1;
  return face(c) && directions.some(([bit, dx, dy]) =>
    !!((c.linkMarker ?? 0) & bit) && tx === x + dx * d && ty === y + dy * d);
}

class Memory {
  turn = -1;
  cursor = 0;
  lastMessage?: NativeMessage;
  chains: Chain[] = [];
  resolving = 0;
  building = 0;
  fusionTarget = 0;
  jellyAttachment?: number;
  pending?: Source;
  attacker?: Card;
  defender?: PublicTarget;
  compulsory = false;
  lastSpecial?: Card;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  special = new Set<number>();
  sentThisTurn = new Set<number>();
  waterOnly = false;
  cyberseOnly = false;
  tokenWaterExtra = false;
  vaalMainOnly = false;
  drawLocked = false;
  impulseLocked = false;
  trickstarUsed = false;
  forbiddenAttack = new Set<string>();
  confirmed = new PublicConfirmedSelection();
  named = new PublicNamedNegation();
  equips = new Map<string, PublicTarget>();
  protectedSlots = new Set<string>();
  heartMaterial = false;
  targets: PublicTarget[] = [];
  hint = 0;
  crossout?: number;
  calledRevival?: PublicTarget & { code: number };
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  decisions = 0;
  trace: { turn: number; opcode: number; reason: string; code?: number }[] = [];

  private newTurn() {
    this.chains = [];
    this.resolving = this.building = this.fusionTarget = 0;
    this.jellyAttachment = undefined;
    this.pending = undefined;
    this.attacker = undefined;
    this.defender = undefined;
    this.compulsory = false;
    this.lastSpecial = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.special.clear();
    this.sentThisTurn.clear();
    this.waterOnly = this.cyberseOnly = this.vaalMainOnly = this.drawLocked = false;
    this.forbiddenAttack.clear();
    this.targets = [];
    this.hint = 0;
    this.heartMaterial = false;
    this.crossout = this.calledRevival = undefined;
    this.drawTaxes.clear();
    this.impermColumns.clear();
  }

  observe(state: State, history: readonly NativeMessage[]) {
    let start = this.cursor;
    if (history.length && (history.length < start ||
        this.lastMessage && history[start - 1]?.raw !== this.lastMessage.raw)) {
      start = 0;
      this.cursor = 0;
      this.lastMessage = undefined;
    }
    // Preserve persistent equips and restrictions while moving to a new turn.
    // The full history in the experiment CLI may include a duel before the first prompt.
    if (start === 0 && history.length) {
      this.equips.clear();
      this.protectedSlots.clear();
      this.impulseLocked = this.trickstarUsed = false;
      this.named = new PublicNamedNegation();
      this.confirmed = new PublicConfirmedSelection();
      this.newTurn();
      this.turn = Math.max(0, state.turn - history.filter(msg => msg.opcode === 40).length);
    } else if (this.turn !== state.turn && !history.slice(start).some(msg => msg.opcode === 40)) {
      this.newTurn();
      this.turn = state.turn;
    }
    if (!history.length) return;
    for (const msg of artworkMessages(history.slice(start))) {
      const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], x => parseInt(x, 16));
      const data = new DataView(bytes.buffer);
      const address = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      this.confirmed.observe(msg.opcode, bytes);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0) {
        this.hint = data.getUint32(3, true);
      } else if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const trap = this.chains.find(c => c.index === this.resolving);
        if (trap?.card === C.imperm && !trap.disabled && trap.sequence !== undefined && trap.sequence < 5 &&
            data.getUint32(3, true) === 1 << (8 + trap.sequence))
          this.impermColumns.add(trap.owner === 0 ? trap.sequence : 4 - trap.sequence);
      } else if (msg.opcode === 83 && bytes.length >= 6) {
        const targets = Array.from({ length: Math.min(bytes[1], Math.floor((bytes.length - 2) / 4)) },
          (_, i) => address(2 + 4 * i));
        const active = this.chains.find(c => c.index === (this.building || this.resolving));
        if (active) active.targets = [...(active.targets ?? []), ...targets];
        else this.targets.push(...targets);
      } else if (msg.opcode === 71 && bytes[1] === this.building) {
        this.building = 0;
      } else if (msg.opcode === 93 && bytes.length >= 9) {
        this.equips.set(slot(address(1)), address(5));
      } else if (msg.opcode === 95 && bytes.length >= 5) {
        this.equips.delete(slot(address(1)));
      } else if (msg.opcode === 110 && bytes.length >= 9) {
        const from = address(1), to = address(5);
        if (!this.attacker || !sameSlot(this.attacker, from)) this.attacker =
          state.cards.find(c => sameSlot(c, from));
        this.defender = to.location === MZ ? to : undefined;
      } else if (msg.opcode === 62 && bytes.length === 9) {
        // The experiment's GPS4 packet is one byte shorter than the common
        // parser's extended special-summoning event.
        this.observeSummon(artworkCode(data.getUint32(1, true) & 0x7fffffff), address(5));
      } else if (msg.opcode === 63 && this.pending?.summon) {
        this.pending = undefined;
      }
      for (const e of parseNativeMessages([msg])) {
        switch (e.kind) {
          case 'new_turn':
            this.newTurn();
            this.turn++;
            break;
          case 'chaining': {
            const effect = effectIndex(e.code, e.desc);
            const key = [e.code, effect, e.location].join(':');
            this.chains.push({ index: e.chainIndex, card: e.code, owner: e.controller, location: e.location,
              sequence: e.sequence, effect, key, description: e.desc, targets: this.targets });
            this.building = e.chainIndex;
            this.targets = [];
            (e.controller === 0 ? this.used : this.enemyUsed).add(key);
            if (e.controller === 0) {
              if (e.code === C.trickstar && effect !== 1) this.trickstarUsed = true;
              this.pending = undefined;
            }
            break;
          }
          case 'chain_solving':
            this.resolving = e.chainIndex;
            this.building = this.fusionTarget = 0;
            this.jellyAttachment = undefined;
            break;
          case 'chain_negated': {
            const entry = this.chains.find(c => c.index === e.chainIndex);
            if (entry) {
              entry.disabled = true;
              entry.activationNegated ||= msg.opcode === 75;
            }
            break;
          }
          case 'chain_solved': {
            const entry = this.chains.find(c => c.index === e.chainIndex);
            if (entry) {
              entry.resolved = true;
              this.applyLocks(entry);
            }
            if (entry?.card === C.called && entry.owner === 0) this.calledRevival = undefined;
            this.resolving = this.fusionTarget = 0;
            this.jellyAttachment = undefined;
            break;
          }
          case 'chain_end':
            this.chains = [];
            this.resolving = this.building = this.fusionTarget = 0;
            this.jellyAttachment = undefined;
            this.pending = undefined;
            this.calledRevival = undefined;
            this.targets = [];
            break;
          case 'move': {
            const from = address(5), to = address(9);
            if (from.location === MZ && !sameSlot(from, to)) {
              this.protectedSlots.delete(slot(from));
              for (const [equip, target] of this.equips) {
                if (sameSlot(target, from)) this.equips.delete(equip);
              }
            }
            if (from.location === SZ && !sameSlot(from, to)) this.equips.delete(slot(from));
            if (e.prevController === 0 && e.newController === 0 && e.newLocation === GY) this.sentThisTurn.add(e.code);
            if (e.code === C.crystal && from.controller === 0 && from.location === MZ && (e.reason & 0x8)) {
              this.heartMaterial = true;
            }
            if (e.newLocation === BANISHED && e.prevController === 1) {
              const source = this.chains.find(c => c.index === this.resolving);
              if (source?.owner === 0) this.named.observeBanish(source.card, e.code, e.prevLocation, this.turn);
            }
            if (e.newLocation === BANISHED && e.prevController === 0 && e.prevLocation === DECK) {
              const source = this.chains.find(c => c.index === this.resolving);
              if (source?.owner === 0) this.named.observeBanish(source.card, e.code, e.prevLocation, this.turn);
            }
            break;
          }
          case 'sp_summoning':
            this.observeSummon(e.code, address(5));
            break;
        }
      }
    }
    this.cursor = history.length;
    this.lastMessage = history.at(-1);
    this.turn = state.turn;
  }

  private observeSummon(code: number, to: PublicTarget) {
    this.lastSpecial = { ...to, code };
    if (to.controller !== 0) return;
    this.special.add(code);
    if (this.heartMaterial && linkFacts.has(code) && to.sequence >= 5) this.protectedSlots.add(slot(to));
    this.heartMaterial = false;
  }

  private applyLocks(entry: Chain) {
    if (!entry.disabled && entry.card === C.droll) this.drawLocked = true;
    if (entry.owner !== 0) {
      if (!entry.disabled && isDrawTax(entry.card))
        this.drawTaxes.set(entry.card, (this.drawTaxes.get(entry.card) ?? 0) + 1);
      return;
    }
    if (!entry.activationNegated && waterOaths.has(entry.card) && !(entry.card === C.silent && entry.location === GY))
      this.waterOnly = true;
    if (entry.disabled) return;
    if (entry.card === C.slug || entry.card === C.dive || entry.card === C.anemone && entry.effect !== 1 && entry.location === MZ)
      this.waterOnly = true;
    if (entry.card === C.splash) this.cyberseOnly = true;
    if (entry.card === C.shinonome && entry.location === SZ) this.vaalMainOnly = true;
    if (entry.card === C.impulse && entry.location === HAND) this.impulseLocked = true;
    if (entry.card === C.bahamut && entry.sequence !== undefined)
      this.forbiddenAttack.add(slot({ controller: 0, location: MZ, sequence: entry.sequence }));
  }

  source(): Source | undefined {
    const active = this.chains.find(c => c.index === (this.resolving || this.building));
    if (active) return { code: active.card, effect: active.effect, location: active.location, owner: active.owner };
    return this.pending;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly foes: Card[];
  private readonly row: Card[];
  private readonly foeRow: Card[];
  private readonly gy: Card[];
  private readonly foeGy: Card[];
  private readonly removed: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly battle: boolean;
  private readonly ocean: boolean;
  private readonly waterLock: boolean;
  private readonly waveAccess: boolean;
  private readonly foeLink?: PublicEffect;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly physical: State,
    private readonly memory: Memory, private readonly deck: MarincessDeck, private readonly physicalMain: readonly number[]) {
    this.cards = state.cards.map(facts);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.location === location && c.controller === controller);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.foes = zone(MZ, 1);
    this.row = zone(SZ);
    this.foeRow = zone(SZ, 1);
    this.gy = zone(GY);
    this.foeGy = zone(GY, 1);
    this.removed = zone(BANISHED);
    this.ownTurn = state.turnPlayer === 0;
    this.battle = state.phase >= 8 && state.phase <= 128;
    memory.tokenWaterExtra = this.board.some(c => c.code === ICEJADE_TOKEN);
    this.ocean = this.row.some(c => c.code === C.ocean && face(c) && !disabled(c));
    this.waterLock = memory.waterOnly || memory.tokenWaterExtra;
    this.waveAccess = [...this.hand, ...this.row].some(c => c.code === C.wave);
    const chains = memory.chains.filter(c => !c.resolved);
    this.frame = { cards: this.cards, chains, used: memory.used, enemyUsed: memory.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp,
      plannedSpecialSummons: this.board.length > 0 || this.hand.some(c => marincessMain.has(c.code)) };
    const last = chains.at(-1);
    this.foeLink = last?.owner === 1 && !last.disabled && !memory.named.active(last.card, state.turn) ? last : undefined;
  }

  private fail(reason: string): never {
    throw new Error('MarincessPilot: ' + reason + ' (turn ' + this.state.turn + ', opcode ' + this.p.opcode + ')');
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    const m = this.memory;
    m.decisions++;
    m.trace.push({ turn: this.state.turn, opcode: this.p.opcode, reason, code });
    if (m.trace.length > 32) m.trace.shift();
    return { answer, reason };
  }

  private choices(): Choice[] {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(o => !o || !Number.isSafeInteger(o.value) || typeof o.label !== 'string'))
      this.fail('invalid or empty command list');
    return choices;
  }

  private detail(c: Card): Card {
    return facts(publicSelectionDetails(this.memory.confirmed.card(c), this.cards));
  }

  private inDeck(code: number): boolean {
    const shown = this.cards.filter(c => c.controller === 0 && c.location === DECK);
    if (shown.some(c => c.code > 0)) return has(shown, code);
    const nearby = this.cards.filter(c => c.controller === 0 && (c.location & (HAND | MZ | SZ | GY | BANISHED)) !== 0);
    return this.deck.main.filter(id => id === code).length > nearby.filter(c => c.code === code).length;
  }

  private inExtra(code: number): boolean {
    const shown = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    if (shown.some(c => c.code > 0)) return has(shown, code);
    return this.deck.extra.filter(id => id === code).length >
      [...this.board, ...this.row, ...this.gy, ...this.removed].filter(c => c.code === code).length;
  }

  private used(code: number, effect = 0): boolean {
    const keys = this.memory.used;
    return [...keys].some(key => key.startsWith([code, effect, ''].join(':')));
  }

  private allowed(c: Card): boolean {
    if (this.memory.waterOnly && !water(c)) return false;
    if (this.waterLock && c.location === EXTRA && !water(c)) return false;
    if (this.memory.cyberseOnly && c.race !== CYBERSE) return false;
    return !(this.memory.vaalMainOnly && c.location !== EXTRA && !vv.has(c.code));
  }

  private waterOathLegal(): boolean {
    return [...this.memory.special].every(id => {
      const current = this.cards.find(c => c.code === id);
      return (printed.get(id)?.[1] ?? current?.originalAttribute ?? current?.attribute) === WATER;
    });
  }

  private proper(c: Card): boolean {
    return !((c.type ?? 0) & (LINK | XYZ | FUSION | SYNCHRO)) || c.status === undefined || !!(c.status & 8);
  }

  private revivable(c: Card): boolean {
    return monster(c) && this.allowed(c) && this.proper(c);
  }

  private liveLink(rating: number): boolean {
    return this.board.some(c => face(c) && marincessLinks.has(c.code) && link(c) >= rating);
  }

  private equipped(c: Card): Card[] {
    const candidates = this.row.filter(x => face(x) && marincessLinks.has(x.code));
    const exact = candidates.filter(x => {
      const target = this.memory.equips.get(slot(x));
      return target && sameSlot(target, c);
    });
    if (exact.length || !this.ocean || c.sequence < 5 || link(c) !== 4) return exact;
    // Snapshots without equip events still expose the field-spell ATK bonus.
    const expected = Math.min(3, Math.floor((atk(c) - (printed.get(c.code)?.[4] ?? atk(c)) - 200) / 600));
    return candidates.filter(x => !this.memory.equips.has(slot(x))).slice(0, Math.max(0, expected));
  }

  private removal(c: Card, mode: RemovalMode, targeted = false): number {
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.frame, mode, targeted });
  }

  private keep(c: Card): number {
    if (isBoss(c)) return 190 + this.equipped(c).length * 40 + (this.memory.protectedSlots.has(slot(c)) ? 120 : 0);
    if (disabled(c) && c.location === MZ) return 16;
    if (c.code === C.triangle && this.waveAccess && !this.liveLink(4)) return 65;
    if (c.code === C.anemone && c.location === MZ) return this.used(C.anemone) ? 25 : 90;
    if (c.code === C.bahamut && this.inExtra(C.toad) && !this.used(C.bahamut)) return 115;
    return c.location === HAND ? this.search(c.code) / 2 : 25 + atk(c) / 150;
  }

  private handExtender(c: Card, afterLink = false): boolean {
    switch (c.code) {
      case C.seahorse: return !this.used(C.seahorse, 0) && (afterLink || this.freeLinkedZone());
      case C.springirl: return !this.used(C.springirl) && (afterLink || this.gy.some(x => marincessMain.has(x.code) || marincessLinks.has(x.code)));
      case C.sleepy: return !this.used(C.sleepy) && (afterLink || this.board.some(x => marincess.has(x.code)) || this.ocean);
      case C.trickstar: return !this.memory.trickstarUsed && (afterLink || this.board.some(x => marincessMain.has(x.code) || marincessLinks.has(x.code)));
      case C.mandarin: return !this.used(C.mandarin) && this.board.filter(x => marincess.has(x.code)).length >= 2 && this.freeLinkedZone(true);
      case C.silent: return !this.used(C.silent) && this.waterOathLegal() && (afterLink || this.board.some(water));
      case C.dive: return !this.used(C.dive, -1) && (this.ocean || this.gy.some(x => marincessMain.has(x.code)) || afterLink);
      default: return false;
    }
  }

  private freeLinkedZone(anyWater = false): boolean {
    return [0, 1, 2, 3, 4].some(sequence => !this.board.some(c => c.sequence === sequence) &&
      this.board.some(c => (anyWater ? water(c) : marincessLinks.has(c.code)) && pointsTo(c, { controller: 0, location: MZ, sequence })));
  }

  private wantsBodies(): boolean {
    if (this.board.length >= 5 || this.ownTurn && this.state.phase === MAIN && this.canWinOpenField()) return false;
    if (!this.board.some(isBoss)) return true;
    if (this.state.turn > 1 && this.foes.length && !this.canAttack()) return true;
    return this.board.filter(c => !isBoss(c)).length < 3 &&
      (this.inExtra(C.stealth) || this.inExtra(C.bahamut) && this.inExtra(C.toad) || this.inExtra(C.gymir) ||
        !this.liveLink(4) && (this.inExtra(C.aqua) || this.inExtra(C.reef)));
  }

  private search(code: number): number {
    const duplicate = has(this.hand, code) ? 58 : 0;
    switch (code) {
      case C.tang: return 136 - duplicate;
      case C.pascalus: return (this.hand.some(c => marincessMain.has(c.code) && c.code !== code) ? 143 : 107) - duplicate;
      case C.seahorse: return (this.liveLink(1) ? 142 : 111) - duplicate;
      case C.springirl: return (this.gy.some(c => marincess.has(c.code)) ? 132 : 101) - duplicate;
      case C.trickstar: return (this.memory.trickstarUsed ? 58 : 118) - duplicate;
      case C.sleepy: return (this.board.length ? 115 : 52) - duplicate;
      case C.mandarin: return (this.board.filter(c => marincess.has(c.code)).length >= 2 ? 126 : 77) - duplicate;
      case C.wave: return (this.waveAccess ? 24 : this.liveLink(2) ? 158 : 94);
      case C.ocean: return this.ocean ? 24 : 155 - duplicate;
      case C.dive: return (this.ocean || this.gy.some(c => marincessMain.has(c.code)) ? 149 : 102) - duplicate;
      case C.ran: return (this.inExtra(C.gymir) || this.inExtra(C.chengying) ? 130 : 70) - duplicate;
      case C.shinonome: return 111 - duplicate;
      case C.ninja: return 106 - duplicate;
      case C.hojo: return 90 - duplicate;
      case C.solo: return 120 - duplicate;
      default: return GENERIC_HANDTRAPS.has(code) ? 72 - duplicate : 25;
    }
  }

  private emzFreeAfter(group: readonly Card[]): boolean {
    const remaining = this.board.filter(c => !group.some(m => sameSlot(c, m)));
    return !remaining.some(c => c.sequence >= 5) && this.foes.filter(c => c.sequence >= 5).length < 2;
  }

  private linkZoneAfter(group: readonly Card[]): boolean {
    if (this.emzFreeAfter(group)) return true;
    const remaining = [...this.board, ...this.foes].filter(c => !group.some(m => sameSlot(c, m)));
    return [0, 1, 2, 3, 4].some(sequence => {
      const target = { controller: 0, location: MZ, sequence };
      return !remaining.some(c => sameSlot(c, target)) && remaining.some(c => pointsTo(c, target));
    });
  }

  private materialEligible(c: Card, code: number, hojoFusion = false): boolean {
    if (code === C.kaiju) return c.controller === 1 && c.location === MZ;
    if (hojoFusion) return c.controller === 0 && vv.has(c.code) && (c.location === HAND || c.location === MZ ||
      c.location === PZONE || c.location === SZ && [0, 4, 6, 7].includes(c.sequence));
    if (code === C.miko && c.location !== MZ) return c.controller === 0 && vv.has(c.code);
    if (c.controller !== 0 || c.location !== MZ || !face(c)) return false;
    switch (code) {
      case C.slug: case C.angel: return marincessMain.has(c.code) && level(c) <= 4;
      case C.triangle: return marincess.has(c.code);
      case C.splash: return c.race === 0x1000000;
      case C.eria: return true;
      case C.zealantis: return !!((c.type ?? 0) & EFFECT);
      case C.bahamut: case C.stealth: case C.heartling: return water(c) && level(c) === 4;
      case C.toad: return c.race === AQUA && level(c) === 2;
      case C.gymir: case C.chengying: return level(c) > 0;
      case C.miko: return vv.has(c.code);
      default: return !code || !linkFacts.has(code) || water(c);
    }
  }

  private materialValue(c: Card, code: number): number {
    if (code === C.kaiju) return this.removal(c, 'send') + atk(c) / 30;
    let value = 110 - this.keep(c);
    if (c.code === C.anemone && this.used(C.anemone)) value += 30;
    if (c.code === C.tang && !this.used(C.tang, 1) && linkFacts.has(code)) value += 26;
    if (c.code === C.triangle && this.waveAccess && linkFacts.get(code)?.[0] !== 4) value -= 65;
    if (c.code === C.crystal && this.ocean && linkFacts.get(code)?.[0] === 4 && marincessLinks.has(code)) value += 250;
    if (code === C.zealantis && this.zealantisSweeps()) value += this.equipped(c).length ? -60 : 90;
    if (c.code === ICEJADE_TOKEN) value += code === C.gymir || code === C.chengying ? 100 : this.board.some(x => x.code === C.ran) ? -130 : 30;
    if (c.code === C.ran && linkFacts.has(code)) value -= 145;
    return value;
  }

  private spareCrystalMaterial(): boolean {
    const core = this.board.find(c => c.code === C.triangle || c.code === C.anemone);
    return !!core && this.board.filter(c => !sameSlot(c, core) && face(c) && water(c) && !isBoss(c)).length >= 2 &&
      [0, 1, 2, 3, 4].some(sequence => {
        const to = { controller: 0, location: MZ, sequence };
        return pointsTo(core, to);
      });
  }

  private canMakeHeart(): boolean {
    return this.inExtra(C.crystal) && (this.ocean || has(this.hand, C.ocean)) &&
      (this.inExtra(C.aqua) || this.inExtra(C.reef)) && this.board.some(c => c.code === C.triangle || c.code === C.anemone);
  }

  private materialGroup(code: number): Card[] | undefined {
    const spec = linkFacts.get(code);
    const xyz = ranks.has(code), synchro = synchros.has(code);
    const pool = this.board.filter(c => this.materialEligible(c, code));
    if (spec) {
      const rating = spec[0], min = rating === 1 || code === C.zealantis ? 1 : 2;
      return bestGroup(pool, min, rating, group => this.linkZoneAfter(group) &&
        totals(group, linkWeights).includes(rating) && (code !== C.eria || group.some(water)),
      group => group.reduce((sum, c) => sum + this.materialValue(c, code) - 85, 0) +
        (has(group, C.crystal) && this.emzFreeAfter(group) ? 225 : 0));
    }
    if (xyz) return bestGroup(pool, 2, 2, () => true,
      group => group.reduce((sum, c) => sum + this.materialValue(c, code), 0));
    if (synchro) return bestGroup(pool, 2, 5, group =>
      group.reduce((sum, c) => sum + level(c), 0) === 10 &&
      group.filter(c => (c.type ?? 0) & TUNER).length === 1 &&
      (code !== C.gymir || group.some(c => ((c.type ?? 0) & TUNER) && water(c))),
    group => group.reduce((sum, c) => sum + this.materialValue(c, code) - 60, 0));
    return undefined;
  }

  private normal(c: Card): number {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    if (!this.ownTurn || !this.wantsBodies() || !this.allowedNormal(c)) return -1;
    if (c.code === C.tang) return 183;
    if (c.code === C.pascalus) return this.hand.some(x => x.code !== c.code && marincessMain.has(x.code)) ? 192 : 137;
    if (marincessMain.has(c.code)) {
      if (c.code === C.seahorse && this.handExtender(c)) return 45;
      return this.board.length && this.handExtender(c) ? 58 : this.search(c.code);
    }
    if (c.code === C.silent && this.board.some(x => water(x) && level(x) === 4)) return 125;
    return c.code === C.shinonome && !this.hand.some(x => marincessMain.has(x.code)) ? 55 : -1;
  }

  private allowedNormal(c: Card): boolean {
    const gozen = [...this.row, ...this.foeRow].some(x => x.code === C.gozen && face(x) && !disabled(x));
    return !gozen || this.board.every(x => !face(x) || !x.attribute || c.attribute === x.attribute);
  }

  private taxed(score: number, sources: readonly number[], payoff = false, normal = false): number {
    if (score <= 0 || this.memory.drawLocked || !this.memory.drawTaxes.size) return score;
    const draws = sources.reduce((total, source) => total + summonDrawCost(this.memory.drawTaxes, source, normal), 0);
    if (!draws) return score;
    const liveWave = this.waveAccess && this.liveLink(3) ||
      this.liveLink(1) && this.row.some(c => c.code === C.wave);
    const interaction = liveWave || this.board.some(c => face(c) && !disabled(c) && [C.toad, C.stealth, C.gymir].some(id => id === c.code));
    const breaking = this.ownTurn && this.state.turn > 1 && this.foes.length > 0 && !this.canAttack();
    if (interaction && !breaking && !payoff) return -1;
    return score - draws * (payoff || breaking ? 36 : 73);
  }

  private summon(c: Card): number {
    const score = this.summonValue(c);
    const sources = c.code === C.bahamut ? [EXTRA, EXTRA] : c.code === C.splash ? [EXTRA, GY] : [c.location];
    const payoff = c.code === C.kaiju || c.code === C.zealantis && this.zealantisSweeps() ||
      c.code === C.triangle && this.waveAccess || [C.stealth, C.gymir, C.toad].some(id => id === c.code) &&
      !this.board.some(x => isBoss(x) || link(x) >= 3 && this.waveAccess);
    return this.taxed(score, sources, payoff);
  }

  private summonValue(c: Card): number {
    const code = c.code;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    if (code === C.kaiju) {
      const value = Math.max(0, ...this.foes.filter(face).map(x => this.removal(x, 'send')));
      return this.ownTurn && this.state.turn > 1 && this.allowed(c) && value >= 75 && !has(this.foes, code) ? 259 : -1;
    }
    if (!this.allowed(c)) return -1;
    if (c.location !== EXTRA) {
      if (code === C.seahorse) {
        if (this.canWinOpenField() || !this.wantsBodies()) return -1;
        return this.freeLinkedZone() ? 200 : -1;
      }
      if (vv.has(code) && c.location === SZ) return this.wantsBodies() ? 123 : -1;
      return this.handExtender(c) && this.wantsBodies() ? 140 : -1;
    }
    const group = this.materialGroup(code);
    if (!group && code !== C.miko || group?.some(isBoss) && code !== C.zealantis) return -1;
    switch (code) {
      case C.slug: {
        const material = group![0];
        const usefulGrave = this.gy.some(x => marincessMain.has(x.code) && this.handExtender(x, true));
        const strongStarter = material.code === C.tang || material.code === C.seahorse ||
          material.code === C.trickstar && !this.memory.trickstarUsed;
        if (usefulGrave || strongStarter || this.hand.some(x => this.handExtender(x, true))) return 222;
        return !this.liveLink(1) && this.inExtra(C.angel) && this.inDeck(C.dive) ? 114 : 142;
      }
      case C.angel: return (!this.ocean && !has(this.hand, C.ocean) && this.inDeck(C.ocean)) ||
        (!has(this.hand, C.dive) && this.inDeck(C.dive)) ? (this.liveLink(1) ? 223 : 205) : -1;
      case C.anemone: {
        const revive = [...this.gy, ...(group ?? [])].some(x => water(x) && atk(x) <= 1500 && this.proper(x) && !((x.type ?? 0) & TOKEN));
        return revive && !this.used(C.anemone) ? 209 : this.board.length >= 2 && !this.liveLink(2) ? 92 : -1;
      }
      case C.crystal: {
        const rest = this.board.filter(x => !group!.some(m => sameSlot(m, x)) && water(x) && face(x) && !isBoss(x));
        const reachable = rest.length >= 2 || rest.some(x => link(x) >= 2) ||
          rest.length === 1 && this.hand.some(x => this.handExtender(x, true));
        return this.canMakeHeart() && reachable ? 189 : -1;
      }
      case C.triangle:
        return !has(this.board, C.triangle) && !this.liveLink(4) ?
          (!this.waveAccess && this.inDeck(C.wave) && this.waterOathLegal() ? 198 : this.board.length >= 3 || has(this.hand, C.dive) ? 161 : 119) : -1;
      case C.rock: return !has(this.board, C.rock) && !this.liveLink(4) && this.gy.some(x => marincess.has(x.code))
        ? (has(group!, C.anemone) && !this.waveAccess && this.inExtra(C.triangle) ? 116 : 152) : -1;
      case C.aqua: case C.reef: case C.wonder: {
        if (this.liveLink(4) || !this.ocean && this.row.every(x => x.code !== C.ocean) && has(this.hand, C.ocean)) return -1;
        if (has(group!, C.triangle) && !this.waveAccess && this.inDeck(C.wave) &&
            this.hand.some(water) && !this.used(C.triangle, -1) && this.waterOathLegal()) return -1;
        const heart = has(group!, C.crystal) && this.ocean && this.emzFreeAfter(group!);
        if (!heart && this.canMakeHeart() && !this.foes.length) {
          const crystalMaterials = this.materialGroup(C.crystal);
          const spareBody = this.hand.some(x => this.handExtender(x, true) && this.allowed(x)) ||
            this.gy.some(x => x.code === C.mandarin && this.handExtender(x));
          if (spareBody || crystalMaterials && this.spareCrystalMaterial()) return 168;
        }
        const equip = this.ocean && this.emzFreeAfter(group!) && this.equipNames([...this.gy, ...group!]).size;
        const base = code === C.aqua ? (equip ? 238 : this.foes.length ? 220 : 195) :
          code === C.reef ? (equip ? 229 : 217) : 166;
        return base + (heart ? 62 : 0);
      }
      case C.bahamut: {
        if (!this.inExtra(C.toad) || has(this.board, C.toad)) return -1;
        const follow = this.rankFourFollowup(group!, 1);
        if (follow.wave || follow.linkFour) return 245;
        if (this.rankFourFollowup([], 0).wave) return 155;
        return 215;
      }
      case C.toad: return has(this.board, C.toad) ? -1 : 246;
      case C.stealth: {
        if (has(this.board, code)) return -1;
        const follow = this.rankFourFollowup(group!, 0);
        const pressure = this.foes.some(x => face(x) && this.removal(x, 'destroy') >= 85);
        return follow.linkFour && pressure ? 257 : follow.wave || pressure ? 219 :
          !this.board.some(x => marincessLinks.has(x.code)) ? 219 : 153;
      }
      case C.heartling: return this.foes.some(x => face(x) && water(x)) ? 173 : -1;
      case C.gymir:
        return has(this.board, code) ? -1 : has(group!, ICEJADE_TOKEN) || this.foes.length > 0 ? 231 : 205;
      case C.chengying:
        return has(this.board, code) ? -1 :
          this.foes.length && this.foeGy.length && this.knownBanishAvailable() ? 252 : 197;
      case C.zealantis: {
        if (this.state.turn === 1) return -1;
        const value = this.zealantisReset(group!);
        if (this.projectedSweepLethal(group!)) return 420;
        const lost = group!.reduce((sum, c) => sum + Math.max(0, this.keep(c) - 30), 0);
        const battle = Math.max(this.zealantisBattle(group!), this.zealantisResetBattle(group!));
        return value + battle >= 68 + lost ? 235 + Math.min(80, (value + battle - lost) / 3) : -1;
      }
      case C.splash: {
        if (this.used(C.splash)) return -1;
        const remaining = this.board.filter(x => !group!.some(m => sameSlot(m, x)));
        const grave = [...this.gy, ...group!.map(x => ({ ...x, location: GY }))];
        const splash = grave.some(x => this.splashTarget(x) && this.splashPayoff(remaining, x));
        const anemone = this.inExtra(C.anemone) && !this.used(C.anemone) && grave.some(x => this.anemoneTarget(x));
        return splash && !anemone ? 216 : -1;
      }
      case C.eria: return this.foeGy.some(x => water(x) && this.revivable(x)) ? 174 : -1;
      case C.miko: return !has(this.board, code) ? 210 : -1;
      default: return -1;
    }
  }

  private anemoneTarget(c: Card): boolean {
    return water(c) && atk(c) <= 1500 && this.revivable(c) && !((c.type ?? 0) & TOKEN);
  }

  private banishReplacement(): boolean {
    return [...this.board, ...this.foes, ...this.row, ...this.foeRow].some(c => face(c) && !disabled(c) &&
      [30241314, 81674782, 58481572, 48626373].includes(c.code));
  }

  private splashTarget(c: Card): boolean {
    return c.race === CYBERSE && !link(c) && this.revivable(c) && !((c.type ?? 0) & TOKEN);
  }

  private splashPayoff(remaining: readonly Card[], revived: Card): boolean {
    const waterBodies = remaining.filter(c => face(c) && water(c) && !isBoss(c));
    const reach = 2 + Number(water(revived)) + waterBodies.reduce((sum, c) => sum + Math.max(1, link(c)), 0);
    const linkFour = [C.aqua, C.reef, C.wonder].some(id => this.inExtra(id));
    return reach >= 3 && this.inExtra(C.rock) || reach >= 4 && linkFour ||
      water(revived) && this.inExtra(C.anemone) && !this.used(C.anemone) && linkFour;
  }

  private rankFourFollowup(material: readonly Card[], reservedZones: number) {
    const rest = this.board.filter(x => !material.some(c => sameSlot(c, x)));
    const reach = this.marincessReach(rest, this.gy, reservedZones);
    const liveLink = rest.some(c => face(c) && !disabled(c) && marincessLinks.has(c.code) && link(c) >= 3);
    const canSearchWave = this.inDeck(C.wave) && this.inExtra(C.triangle) &&
      this.hand.some(water) && this.waterOathLegal() && !this.memory.drawLocked &&
      rest.some(c => marincessLinks.has(c.code) || marincessMain.has(c.code));
    return {
      wave: liveLink && this.waveAccess || reach >= 3 && (canSearchWave || this.waveAccess &&
        [C.rock, C.triangle, C.reef, C.aqua, C.wonder].some(id => this.inExtra(id))),
      linkFour: reach >= 4 && [C.reef, C.aqua, C.wonder].some(id => this.inExtra(id)),
    };
  }

  private marincessReach(board: readonly Card[], grave: readonly Card[], reservedZones: number): number {
    const bodies = board.filter(c => face(c) && water(c) && !isBoss(c));
    const zoneRoom = 5 - board.filter(c => c.sequence < 5).length - reservedZones;
    const follow = this.hand.filter(c => (c.code === C.dive || this.allowed(c)) && this.handExtender(c, true) &&
      (c.code !== C.dive || this.ocean && [...marincessMain].some(id => this.inDeck(id)) ||
        grave.some(x => marincessMain.has(x.code) && this.revivable(x))) &&
      (c.code !== C.seahorse || bodies.some(x => marincessLinks.has(x.code)))).length;
    const revival = board.some(c => c.code === C.anemone && !disabled(c)) && !this.used(C.anemone) &&
      grave.some(c => this.anemoneTarget(c));
    return bodies.reduce((sum, c) => sum + Math.max(1, link(c)), 0) +
      Math.max(0, Math.min(zoneRoom, follow + Number(revival)));
  }

  private zealantisReset(material: readonly Card[] = []): number {
    const gains = this.foes.reduce((sum, c) => {
      if (this.zealantisLeaves(c)) return sum + 45 + Math.max(0, this.removal(c, 'banish'));
      if (!face(c)) return sum;
      const facedown = !link(c) && publicNegationTargetValue(c, { ...this.frame, targeted: false }) >= 95;
      const lostResources = (c.overlays?.length ?? 0) * 34 +
        [...this.memory.equips.values()].filter(target => sameSlot(target, c)).length * 44;
      const triggerRisk = facedown ? 0 : publicFieldFollowupValue(c, this.memory.enemyUsed) / 2;
      return sum + (facedown ? 84 : 0) + lostResources - triggerRisk;
    }, 0);
    const losses = this.board.filter(c => !material.some(m => sameSlot(c, m))).reduce((sum, c) =>
      sum + (this.zealantisLeaves(c) ? this.keep(c) : this.equipped(c).length * 65 +
        (c.overlays?.length ?? 0) * 30 + (this.memory.protectedSlots.has(slot(c)) ? 100 : 0)), 0);
    return gains - losses;
  }

  private zealantisBattle(material: readonly Card[] = []): number {
    const links = [...this.board, ...this.foes].filter(c => link(c) && face(c) &&
      !material.some(m => sameSlot(c, m)));
    if (material.length) {
      const anchor = material.find(c => c.sequence >= 5);
      if (anchor) links.push(facts({ ...anchor, code: C.zealantis, link: 4, linkMarker: 170 }));
    }
    const count = links.filter(a => links.some(b => a !== b && pointsTo(a, b) && pointsTo(b, a))).length;
    return this.zealantisDestroyValue(count);
  }

  private zealantisDestroyValue(count: number): number {
    const targets = [...this.foeRow, ...this.foes].map(c => this.removal(c, 'destroy')).filter(n => n > 0);
    return targets.sort((a, b) => b - a).slice(0, count).reduce((sum, n) => sum + n, 0);
  }

  private zealantisResetBattle(material: readonly Card[] = []): number {
    const world = facts({ code: C.zealantis, controller: 0, location: MZ, sequence: 2 });
    if (this.zealantisLeaves(world)) return 0;
    // Both revived Links return to main zones, so a horizontal mutual link
    // is the reachable arrangement when both monsters belong to us.
    const rejoin = this.board.some(x => link(x) && x.code !== C.zealantis && face(x) &&
      !this.zealantisLeaves(x) && !material.some(c => sameSlot(c, x)) &&
      [1, 3].some(sequence => {
        const partner = { ...x, sequence };
        return pointsTo(world, partner) && pointsTo(partner, world);
      }));
    return rejoin ? this.zealantisDestroyValue(2) : 0;
  }

  private knownBanishAvailable(): boolean {
    return this.gy.length > 0 && (has(this.hand, C.springirl) || has(this.gy, C.pascalus) ||
      has(this.hand, C.called) || has(this.board, C.reef) || has(this.board, C.zealantis));
  }

  private zealantisLeaves(c: Card): boolean {
    const original = c.originalAttribute ?? printed.get(c.code)?.[1];
    const attr = original ?? (this.board.some(x => x.code === C.stealth && !disabled(x)) ? undefined : c.attribute);
    return !!((c.type ?? 0) & TOKEN) || this.memory.waterOnly && face(c) && !!attr && attr !== WATER;
  }

  private zealantisSweeps(): boolean {
    return this.ownTurn && this.state.turn > 1 &&
      this.foes.some(c => this.zealantisLeaves(c) && this.removal(c, 'banish') > 0);
  }

  private projectedSweepLethal(group: readonly Card[]): boolean {
    if (!this.foes.length || this.foes.some(c => !this.zealantisLeaves(c))) return false;
    return 2500 + this.board.filter(c => !group.some(m => sameSlot(c, m)) && !this.zealantisLeaves(c))
      .reduce((sum, c) => {
        const base = c.baseAttack ?? printed.get(c.code)?.[4] ?? 0;
        const ocean = this.ocean && marincess.has(c.code) ? 200 : 0;
        const banished = this.cards.filter(x => x.location === BANISHED).length +
          this.foes.filter(x => !((x.type ?? 0) & TOKEN)).length;
        return sum + base + ocean + (c.code === C.chengying ? 100 * banished : 0);
      }, 0) >= this.state.lp[1];
  }

  private equipNames(cards: readonly Card[]): Set<number> {
    return new Set(cards.filter(c => marincessLinks.has(c.code)).map(c => c.code));
  }

  private threat(): number {
    return this.foeLink ? assessPublicEffect(this.foeLink, this.frame).priority : 0;
  }

  private threateningBoard(): boolean {
    const e = this.foeLink;
    return !!e && (publicEffectClearsBoard(e) || e.targets?.some(t => t.controller === 0 &&
      this.board.some(c => sameSlot(c, t))) === true);
  }

  private negate(c: Card): number {
    if (c.controller !== 1 || c.location !== MZ || !face(c) || disabled(c) || !publicMonsterTargetable(c, this.frame)) return -Infinity;
    if (this.frame.chains.some(e => e.owner === 0 && !e.disabled && (e.card === C.wave || e.card === C.imperm) &&
        e.targets?.some(t => sameSlot(c, t)))) return -Infinity;
    const e = this.foeLink;
    if (e?.location === MZ && e.card === c.code && sameSlot(c, { controller: 1, location: MZ, sequence: e.sequence ?? c.sequence }) &&
        !publicProtocolProtection(e, this.frame)) return 185 + this.threat();
    return publicNegationTargetValue(c, this.frame);
  }

  private battleGuardUseful(source: number): boolean {
    const attacker = this.memory.attacker && this.board.concat(this.foes).find(c => sameSlot(c, this.memory.attacker!));
    if (!attacker) return false;
    const target = this.memory.defender && this.board.concat(this.foes).find(c => sameSlot(c, this.memory.defender!));
    if (!target) return attacker.controller === 1 && !this.board.length && atk(attacker) >= this.state.lp[0] / 2;
    const ours = attacker.controller === 0 ? attacker : target;
    const theirs = attacker.controller === 1 ? attacker : target;
    if (source === C.crystal && ours.code !== C.crystal &&
        !this.board.some(c => c.code === C.crystal && pointsTo(c, ours))) return false;
    if (source === C.wonder && ours.code !== C.wonder) return false;
    return atk(theirs) >= (ours.position === DEFENSE ? ours.defense ?? 0 : atk(ours)) ||
      face(theirs) && reflectors.has(theirs.code);
  }

  private namedTarget(c: Card): number | undefined {
    const engines = new Set<number>([C.tang, C.angel, C.anemone, C.dive, C.mining, C.triangle, C.ran, C.pascalus, C.cradle]);
    const e = this.foeLink;
    const frame = c.code === C.crossout && e && this.inDeck(e.card) &&
      !this.cards.some(x => x.controller === 0 && x.location === DECK && x.code === e.card) ?
      { ...this.frame, cards: [...this.cards, facts({ code: e.card, controller: 0, location: DECK, sequence: 0 })] } : this.frame;
    const starter = namedStarterProtection(c, frame, engines);
    if (starter) return starter;
    if (c.code === C.called) return calledEffectTarget(c, this.frame) ?? calledRevivalTargetInstance(c, this.frame)?.code;
    if (e && this.threat() >= 88 && printed.has(e.card) && this.inDeck(e.card) &&
        !this.frame.chains.some(a => a.owner === 0 && a.card === e.card && !a.disabled)) return e.card;
    return undefined;
  }

  private activation(c: Card, description: number): number {
    const score = this.activationValue(c, description);
    if (score <= 0 || !this.memory.drawTaxes.size) return score;
    const effect = effectIndex(c.code, description);
    switch (c.code) {
      case C.dive:
        return this.diveMode(0) >= this.diveMode(1) ? this.taxed(score, [GY]) : this.taxed(score, [DECK]);
      case C.bahamut: return this.taxed(score, [EXTRA], true);
      case C.anemone: case C.splash: case C.eria:
        return effect === 1 || c.location === GY ? score : this.taxed(score, [GY]);
      case C.triangle: return c.location === GY ? this.taxed(score, [GY], true) : score;
      case C.reef: return effect === 2 ? this.taxed(score, [BANISHED]) : score;
      case C.wonder: return this.taxed(score, [c.location === GY || effect === 1 ? GY : SZ], this.battle);
      case C.aqua: return effect === 1 ? this.taxed(score, [SZ], true) : score;
      case C.pascalus: case C.springirl: case C.trickstar: case C.sleepy: case C.silent:
        return c.location !== GY && effect !== 1 ? this.taxed(score, [HAND]) : score;
      case C.ran: return Math.max(this.taxed(score - 25, [HAND]), this.taxed(score, [HAND, 0]));
      case C.seahorse: return this.taxed(score, [HAND]);
      case C.archive: case C.mandarin: return this.taxed(score, [c.location]);
      case C.shinonome: case C.ninja: case C.hojo:
        return c.location !== MZ ? this.taxed(score, [c.location]) :
          c.code === C.hojo && description === 0 && [12, 16].includes(this.p.opcode) ? this.taxed(score, [EXTRA], true) : score;
      case C.solo: return c.location === GY || effect === 1 ? score : this.taxed(score, [DECK]);
      case REBORN: return this.taxed(score, [GY]);
      case C.stealth: case C.heartling:
        return effect === 1 || c.location === GY ? this.taxed(score, [c.code === C.stealth ? EXTRA : GY], true) : score;
      case C.zealantis:
        return effect === 0 ? this.taxed(score, [BANISHED], true) : score;
      default: return score;
    }
  }

  private activationValue(c: Card, description: number): number {
    if (c.controller !== 0 || disabled(c) || this.memory.named.active(c.code, this.state.turn) ||
        c.location === SZ && this.memory.impermColumns.has(c.sequence)) return -1;
    const code = c.code, e = this.foeLink, effect = effectIndex(code, description);
    if (validCount(code) && code > 0 && !known.has(code) && [10, 11, 12, 16].includes(this.p.opcode)) return -1;
    if (this.memory.impulseLocked && monster(c) && !!((c.attribute ?? 0) & LIGHT_EARTH_WIND)) return -1;
    const guard = guardGenericEffectYn(code, description, { hasFoeFaceUpMonster: this.foes.some(face),
      hasFoeAnyCard: this.foes.length + this.foeRow.length > 0, foeGyLength: this.foeGy.length });
    if (guard === false) return -1;
    const negation = Math.max(-Infinity, ...this.foes.map(x => this.negate(x)));
    const extend = this.ownTurn && this.wantsBodies();
    const usefulChains = !!e && this.threat() >= 60;
    const spell = boardSpellScore(c, this.frame, { drawLocked: this.memory.drawLocked,
      drawProhibited: this.memory.drawLocked, ownValue: x => this.keep(facts(x as Card)) });
    if (spell !== undefined && code !== C.thrust) return spell;

    if (GENERIC_HANDTRAPS.has(code) || code === C.impulse) {
      const phaseLegal = guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END);
      if (!phaseLegal && (code === C.droll || !e && code !== C.imperm)) return -1;
      if (code === C.droll) {
        if (this.state.phase === END || this.battle || this.ownTurn && this.frame.plannedSpecialSummons) return -1;
        return 149; // Native offers Droll only after an eligible add.
      }
      if (code === C.impulse && e && !publicEffectSpecialSummons(e) && assessPublicEffect(e, this.frame).origin === 'shared-table') return -1;
      if (code === C.nibiru && (this.waterLock || this.memory.cyberseOnly || this.canWinOpenField())) return -1;
      if (code === C.imperm && negation === -Infinity) return -1;
      return standardHandTrapScore(c, this.frame, {
        stopDraw: () => !!this.frame.plannedSpecialSummons, protectBoard: this.board.length > 0, preserveLightRoute: false,
        priorityFieldTargets: bosses, breakingBoard: this.ownTurn && this.state.turn > 1,
        minimumFieldThreat: 60, minimumAshThreat: 60,
      }) ?? additionalHandTrapScore(c, this.frame) ?? -1;
    }

    switch (code) {
      case C.wave: {
        if (!this.liveLink(c.location === HAND ? 3 : 1) || negation === -Infinity) return -1;
        if (this.threateningBoard() && this.liveLink(2)) return 278;
        if (e?.location === MZ && negation >= 245) return 238;
        return this.ownTurn && this.state.turn > 1 && !this.frame.chains.length && negation >= 100 ? 189 : -1;
      }
      case C.ocean:
        if (effect === 1 || this.ocean && c.location === SZ) {
          const last = this.memory.lastSpecial;
          const terminal = last?.controller === 0 && linkFacts.get(last.code)?.[0] === 4 && marincessLinks.has(last.code)
            || this.board.some(x => x.sequence >= 5 && link(x) === 4 && marincessLinks.has(x.code));
          return terminal && this.equipNames(this.gy).size ? 280 : -1;
        }
        return !this.ocean && (this.board.length || this.hand.some(x => marincessMain.has(x.code) || x.code === C.dive)) ? 270 : -1;
      case C.dive:
        return extend && Math.max(this.diveMode(0), this.diveMode(1)) > -Infinity ?
          (this.liveLink(3) ? 226 : this.board.length ? 189 : 158) : -1;
      case C.tang:
        return effect === 1 || c.location === GY ? this.memory.drawLocked ? -1 : 216 :
          [...marincessMain].some(id => id !== code && this.inDeck(id)) ? 264 : -1;
      case C.pascalus:
        return c.location === GY || effect === 1 ?
          this.gy.some(x => [C.dive, C.ocean, C.wave].some(id => id === x.code) && !has(this.hand, x.code)) ? 207 : -1 :
          extend && this.hand.some(x => x.code !== code && marincessMain.has(x.code)) ? 249 : -1;
      case C.slug:
        return this.gy.some(x => x.code !== code && (marincessMain.has(x.code) || marincessLinks.has(x.code))) ? 259 : -1;
      case C.angel:
        return !this.memory.drawLocked && (this.inDeck(C.ocean) || this.inDeck(C.dive)) ? 262 : -1;
      case C.anemone:
        if (effect === 1 || c.location === GY) return this.gy.some(x => x.code !== code && marincess.has(x.code)) ? 257 : -1;
        return extend && this.gy.some(x => water(x) && atk(x) <= 1500 && this.revivable(x)) ? 251 : -1;
      case C.triangle:
        if (!this.waterOathLegal()) return -1;
        if (c.location === GY) return this.foes.length && !this.board.length && !!this.triangleRevive(this.gy) ? 252 : -1;
        return !this.waveAccess && !this.memory.drawLocked && this.inDeck(C.wave) && this.hand.some(water) ? 268 : -1;
      case C.rock:
        return effect === 1 ? !this.ownTurn && this.battleGuardUseful(code) ? 194 : -1 :
          this.gy.some(x => x.code !== code && marincess.has(x.code)) ? 230 : -1;
      case C.aqua:
        if (effect === 1 || !this.ownTurn && e?.location === SZ)
          return !this.ownTurn && e?.location === SZ && (usefulChains || publicEffectClearsBoard(e) || publicEffectClearsBackrow(e)) &&
            !publicProtocolProtection(e, this.frame) &&
            this.equipped(c).some(x => this.proper(x)) ? (publicEffectClearsBackrow(e) ? 286 : 249) : -1;
        return this.ownTurn && [...this.foes, ...this.foeRow].some(x => this.removal(x, 'return', true) >= 60) &&
          this.board.some(x => water(x) && (!isBoss(x) || this.removalWorthBounce(x))) ? 235 : -1;
      case C.reef:
        if (effect === 1) return 145; // Compulsory ATK gain.
        if (effect === 2) return extend && this.hand.some(water) &&
          this.removed.some(x => marincess.has(x.code) && face(x) && this.revivable(x)) ? 193 : -1;
        return !this.memory.drawLocked && (this.gy.some(water) ||
          this.board.some(x => water(x) && face(x) && !isBoss(x) && this.keep(x) < 70)) ? 219 : -1;
      case C.wonder:
        return c.location === GY || effect === 1 ?
          this.gy.some(x => marincessLinks.has(x.code) && link(x) <= 3 && this.revivable(x)) ? 210 : -1 :
          this.equipped(c).length && this.battleGuardUseful(code) ? 222 : -1;
      case C.crystal: return this.battleGuardUseful(code) ? 218 : -1;
      case C.seahorse:
        return extend && (c.location !== GY ? this.handExtender(c) : this.freeLinkedZone() &&
          (effect === 1 || !this.memory.sentThisTurn.has(code)) && this.hand.some(x => water(x) && !this.handExtender(x))) ? 189 : -1;
      case C.springirl:
        if (effect === 1) return 143;
        return extend && this.handExtender(c) ? 195 : -1;
      case C.trickstar:
        return effect === 1 ? 161 : extend && this.handExtender(c) ? 205 : -1;
      case C.archive:
        return extend ? 209 : -1; // The native trigger proves a linked-zone summon.
      case C.mandarin:
        return extend && this.handExtender(c) ? 205 : -1;
      case C.sleepy:
        if (c.location === GY || effect === 1)
          return this.board.some(x => marincessLinks.has(x.code) && (x.code === C.aqua || atk(x) >= 2000)) &&
            this.gy.some(x => marincessLinks.has(x.code)) && this.freeRows() > 0 ? 176 : -1;
        return extend && this.handExtender(c) ? 199 : -1;
      case C.silent:
        if (c.location === GY || effect === 1) return this.gy.filter(water).length >= 4 &&
          this.gy.some(x => marincessLinks.has(x.code)) && !this.board.some(x => x.code === C.anemone && !this.used(C.anemone)) ? 79 : -1;
        return extend && this.handExtender(c) ? 200 : -1;
      case C.ran: {
        const costs = this.hand.filter(x => !sameSlot(x, c) && (water(x) || x.code === C.cradle));
        if (!extend || !this.allowed(c) || this.board.length > 3 || !costs.length ||
            !this.inExtra(C.gymir) && !this.inExtra(C.chengying)) return -1;
        return costs.every(x => x.code === C.tang || x.code === C.pascalus) ? 159 : 194;
      }
      case C.gymir:
        if (c.location === GY || effect === 2) return this.allowed(c) ? 220 : -1;
        return usefulChains && (this.threateningBoard() || [...this.foes.filter(face), ...this.foeRow.filter(face), ...this.foeGy]
          .some(x => x.code === e!.card)) ? 237 : -1;
      case C.chengying:
        if (description === 96) return this.gy.length ? 260 : -1; // Native destruction replacement.
        return this.foeGy.length && this.foes.length + this.foeRow.length > 0 ? 250 : -1;
      case C.bahamut:
        return this.inExtra(C.toad) && !has(this.board, C.toad) && this.board.length <= 4 && !this.canWinOpenField() ? 262 : -1;
      case C.toad:
        if (effect === 2 || c.location === GY) return this.gy.some(water) ? 222 : -1;
        if (effect === 0) return -1; // These lists contain no Frog to summon.
        if (!e || !(usefulChains || this.threateningBoard() || publicEffectClearsBackrow(e)) ||
            publicActivationNegationProtected(e, this.frame) || publicProtocolProtection(e, this.frame)) return -1;
        if ([...this.hand, ...this.board].some(x => !sameSlot(x, c) && x.race === AQUA &&
            (x.location === HAND || face(x)) && !this.banishReplacement())) return 265;
        const protectsTerminal = e.targets?.some(target => this.board.some(x => sameSlot(x, target) && isBoss(x))) ||
          publicEffectClearsBoard(e) || publicEffectClearsBackrow(e) && this.row.some(x => x.code === C.ocean || x.code === C.wave);
        return protectsTerminal || this.threat() >= 106 ||
          this.foes.reduce((sum, x) => sum + atk(x), 0) >= this.state.lp[0] && publicEffectSpecialSummons(e) ? 211 : -1;
      case C.stealth: case C.heartling:
        if (effect === 1 || c.location === GY) return this.board.length < 5 ? 218 : -1;
        return this.jellyfishTarget(c) >= (this.ownTurn ? 1 : 76) ? 228 : -1;
      case C.zealantis:
        if (effect === 1) return this.battle && this.zealantisBattle() > 0 ? 241 : -1;
        return this.ownTurn && (this.projectedSweepLethal([c]) ||
          this.zealantisReset() + Math.max(0, this.zealantisResetBattle() - this.zealantisBattle()) >= 55) ? 284 : -1;
      case C.eria:
        return c.location === GY || effect === 1 ? this.deck.main.some(id => marincessMain.has(id) && this.inDeck(id)) ? 192 : -1 :
          extend && this.foeGy.some(x => water(x) && this.revivable(x)) ? 200 : -1;
      case C.splash:
        return extend && !this.board.some(x => x.code === C.anemone && !disabled(x) && !this.used(C.anemone) &&
          this.gy.some(y => this.anemoneTarget(y))) && this.gy.some(x => this.splashTarget(x) &&
          this.splashPayoff(this.board.filter(y => !sameSlot(y, c)), x)) ? 191 : -1;
      case C.gozen: {
        const visible = this.foes.filter(face);
        const mixed = new Set(visible.map(x => x.attribute).filter(Boolean)).size >= 2;
        const ours = new Set(this.board.filter(face).map(x => x.attribute).filter(Boolean)).size;
        const stealth = this.board.find(x => x.code === C.stealth && face(x) && !disabled(x));
        const locked = stealth && visible.length > 0 && !e?.targets?.some(x => sameSlot(x, stealth)) &&
          !(e && publicEffectClearsBoard(e));
        const nonWater = [...visible, ...this.foeGy].some(x => {
          const attribute = x.originalAttribute ?? printed.get(x.code)?.[1] ?? x.attribute;
          return !!attribute && attribute !== WATER;
        });
        return !this.ownTurn && ours <= 1 && (mixed || locked && (nonWater || this.state.phase === MAIN) ||
          usefulChains && !!e && publicEffectSpecialSummons(e) && visible.some(x => x.attribute !== WATER)) ? 238 : -1;
      }
      case C.called: case C.crossout: return this.namedTarget(c) ? 282 : -1;
      case C.talents:
        return this.ownTurn && (!this.memory.drawLocked || this.foes.length > 0) ? 224 : -1;
      case C.thrust:
        return this.ownTurn && [C.dive, C.wave, C.mining, C.talents, C.raigeki, FEATHER, REBORN].some(id => this.inDeck(id)) ? 174 : -1;
      case C.mining:
        return extend && !this.memory.drawLocked && this.hand.length >= 2 &&
          (!this.hand.some(x => marincessMain.has(x.code) && level(x) <= 4) || this.hand.length >= 4) ? 178 : -1;
      case C.cradle:
        return !this.memory.drawLocked && !has(this.hand, C.ran) && !has(this.board, C.ran) && !has(this.gy, C.ran) &&
          this.inDeck(C.ran) ? 171 : -1;
      case REBORN:
        return extend && [...this.gy, ...this.foeGy].some(x => this.revivable(x)) ? 206 : -1;
      case C.smallWorld:
        return extend && !this.memory.drawLocked && this.hand.some(x => monster(x) && this.bridgeValue(x) > 0) &&
          !this.hand.some(x => x.code === C.tang || x.code === C.pascalus) ? 175 : -1;
      case C.solo:
        if (c.location === GY || effect === 1) return this.board.some(x => x.code === C.shinonome || x.code === C.ninja || x.code === C.hojo) ? 164 : -1;
        return !this.board.some(x => x.code === C.shinonome) && this.inDeck(C.shinonome) ? 135 : -1;
      case C.shinonome:
        if (c.location === MZ) return this.memory.drawLocked ? -1 : 167;
        if (c.location === SZ && this.hand.some(x => this.handExtender(x, true))) return -1;
        return this.wantsBodies() ? 120 : -1;
      case C.ninja: case C.hojo:
        if (c.location !== MZ) return this.wantsBodies() ? 121 : -1;
        if (code === C.hojo) {
          // Hojo's move trigger and bounce ignition both use description 0.
          if (description === 0 && (this.p.opcode === 12 || this.p.opcode === 16))
            return this.inExtra(C.miko) && this.allowed(facts({ code: C.miko, location: EXTRA, controller: 0, sequence: 0 })) ? 206 : -1;
          return this.foeRow.some(x => x.sequence < 5 && face(x) && this.removal(x, 'return', true) > 0) ? 157 : -1;
        }
        return this.board.some(x => x.code === C.shinonome || x.code === C.hojo) ||
          this.row.some(x => vv.has(x.code) && face(x) && x.code !== C.ninja) ? 153 : -1;
      case C.miko:
        return c.location !== MZ ? 175 : this.foes.some(x => x.sequence < 5 && face(x) && this.removal(x, 'return', true) > 0) ? 235 : -1;
      default:
        if (known.has(code)) return -1;
        return this.fail('unscored activation for ' + code + ' / ' + description);
    }
  }

  private freeRows(): number {
    return 5 - this.row.filter(c => c.sequence < 5).length;
  }

  private removalWorthBounce(c: Card): boolean {
    return c.code === C.aqua && !this.equipped(c).length && !this.memory.protectedSlots.has(slot(c)) &&
      this.foes.some(x => this.removal(x, 'return', true) >= 110);
  }

  private jellyfishTarget(source: Card): number {
    const foes = this.foes.filter(c => face(c) && (source.code === C.stealth && !disabled(source) || water(c)));
    return Math.max(0, ...foes.map(c => {
      const mode = { ...this.frame, mode: 'destroy' as const };
      const remove = this.removal(c, 'destroy');
      if (remove <= 0) return 0;
      if (source.code === C.stealth && atk(c) / 2 >= this.state.lp[1]) return 300;
      if (this.ownTurn) return remove;
      const window = publicRemovalWindowValue(c, this.memory.enemyUsed, mode);
      const pressure = this.battle && (this.memory.attacker && sameSlot(c, this.memory.attacker) ||
        atk(c) >= this.state.lp[0] || this.board.every(x => atk(c) > atk(x)));
      return Math.max(window, pressure ? remove : 0, publicFieldFollowupValue(c, this.memory.enemyUsed));
    }));
  }

  private jellyMaterial(c: Card, beneficiary: number) {
    if (c.controller !== 0 || c.location !== GY || !monster(c) || !water(c)) return -Infinity;
    return 170 - this.keep(c) - (beneficiary === C.heartling && c.code === C.stealth ? 170 : 0);
  }

  private battleTargets(foes: readonly Card[] = this.foes): readonly Card[] {
    if (!this.nightmarePain) return foes;
    const forced = foes.filter(c => face(c) && YUBEL.has(c.code));
    return forced.length ? forced : foes;
  }

  private get nightmarePain(): boolean {
    return this.foeRow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }

  private attackTarget(attacker: Card, foe: Card): number {
    if (face(foe) && (this.nightmarePain && YUBEL.has(foe.code) || !disabled(foe) && reflectors.has(foe.code))) return -1;
    return publicBattleAttackValue(attacker, foe, this.frame);
  }

  private attackScore(c: Card, direct = false): number {
    if (this.memory.forbiddenAttack.has(slot(c))) return -1;
    const targets = this.battleTargets();
    direct &&= targets === this.foes;
    if (!canSafelyAttackTarget(c, targets, c => c, direct, this.frame)) return -1;
    if (!targets.length || direct) return atk(c) >= this.state.lp[1] ? 500 : 210 + atk(c) / 100;
    const value = Math.max(-1, ...targets.map(x => this.attackTarget(c, x)));
    return value > 0 ? 190 + value : -1;
  }

  private attackLoss(c: Card, foe: Card): number {
    const defending = !!((foe.position ?? ATTACK) & 12);
    const power = foe.code ? defending ? foe.defense ?? 0 : atk(foe) : 1850;
    const visible = face(foe);
    const live = visible && !disabled(foe);
    const yubel = YUBEL.has(foe.code);
    const reflects = visible && yubel && this.nightmarePain || live && !yubel && reflectors.has(foe.code);
    const burn = live && (foe.code === YUBEL_GUARDIAN || !defending && YUBEL_BATTLE_BURN.has(foe.code)) ? atk(c) : 0;
    const damage = Math.max(0, power - atk(c)) + (!defending && reflects ? Math.max(0, atk(c) - power) : 0) + burn;
    const lost = burn > 0 && (foe.code === YUBEL_GUARDIAN || foe.code === 31764700) || !defending && power >= atk(c);
    return damage + (damage >= this.state.lp[0] ? 100000 : 0) + (lost ? this.keep(c) : 0);
  }

  private canAttack(): boolean {
    return this.board.some(c => face(c) && !!((c.position ?? ATTACK) & ATTACK) && this.attackScore(c) > 0);
  }

  private canWinOpenField(): boolean {
    return this.ownTurn && this.state.phase === MAIN && this.state.turn > 1 && !this.foes.length &&
      this.board.filter(c => face(c) && !!((c.position ?? ATTACK) & ATTACK) && !this.memory.forbiddenAttack.has(slot(c)))
        .reduce((sum, c) => sum + atk(c), 0) >= this.state.lp[1];
  }

  private set(c: Card): number {
    if (c.code === C.wave) return this.liveLink(3) ? -1 : this.liveLink(1) ||
      this.hand.some(x => marincessMain.has(x.code)) ? 62 : -1;
    if (c.code === C.ocean || c.code === C.dive || c.code === C.raigeki || c.code === FEATHER) return -1;
    if ((this.ocean || has(this.hand, C.ocean)) && !this.liveLink(4) && this.freeRows() <= 3) return -1;
    return [C.imperm, C.called, C.crossout, C.impulse, C.gozen].some(id => id === c.code) ? 52 : -1;
  }

  private command(): Decision {
    const choices = this.choices(), chain = this.p.opcode === 16;
    const forced = chain && choices.some(o => o.forced || o.card?.forced);
    const pool = forced ? choices.filter(o => o.forced || o.card?.forced) : choices;
    if (!chain) {
      this.memory.pending = undefined;
      this.memory.attacker = undefined;
      this.memory.defender = undefined;
      this.memory.compulsory = false;
    }
    const scored = rank(pool, o => {
      if (o.card) {
        const c = this.detail(o.card);
        const description = choiceDesc(o);
        switch (o.label) {
          case '发动': case '连锁发动': case '灵摆发动': {
            if (this.canWinOpenField() && this.p.opcode === 11 && ![C.wave, C.ocean, C.stealth].some(id => c.code === id))
              return -1;
            return this.activation(c, description);
          }
          case '通常召唤': return this.taxed(this.normal(c), [HAND], false, true);
          case '特殊召唤': return this.canWinOpenField() ? -1 : this.summon(c);
          case '覆盖魔法／陷阱': return this.canWinOpenField() ? -1 : this.set(c);
          case '覆盖怪兽': return this.board.length === 0 && !this.hand.some(x => x.code === C.tang || x.code === C.pascalus)
            && !GENERIC_HANDTRAPS.has(c.code) && (c.defense ?? 0) >= 1000 && level(c) <= 4 ? 25 : -1;
          case '攻击': return this.attackScore(c, !!c.direct);
          case '改变表示形式':
            if (this.state.phase === MAIN && c.position === ATTACK && !link(c) && this.battleTargets() !== this.foes &&
                this.attackScore(c) < 0) return 165;
            return this.state.phase === MAIN_2 && c.position === ATTACK && !isBoss(c) &&
              (c.defense ?? 0) >= atk(c) + 600 ? 15 : -1;
          default: return this.fail('unsupported card command ' + o.label);
        }
      }
      switch (o.label) {
        case '不连锁／继续': return this.p.forced ? -Infinity : 0;
        case '结束回合': return 0;
        case '进入主要阶段 2': return 1;
        case '进入战斗阶段': return this.ownTurn && this.state.turn > 1 && this.canAttack()
          ? this.canWinOpenField() ? 500 : 120 : -1;
        case '洗切手牌': return -1;
        default: return this.fail('unsupported phase command ' + o.label);
      }
    });
    let best = scored[0].item;
    let reason = best.label;
    if (scored[0].score < 0 && !(chain && (this.p.forced || forced))) {
      const attack = publicRequiredAttack(choices, o => -Math.min(...this.battleTargets().map(x => this.attackLoss(this.detail(o.card!), x))));
      const mustEnter = choices.every(o => o.label !== '结束回合') && choices.find(o => o.label === '进入战斗阶段');
      if (attack) {
        best = attack;
        this.memory.compulsory = true;
        reason = '原核要求攻击，选择预计损失最低的攻击者';
      } else if (mustEnter) {
        best = mustEnter;
        reason = '原核要求进入战斗阶段';
      } else {
        this.fail('no productive command or legal phase exit');
      }
    }
    if (best.card) {
      const c = this.detail(best.card);
      if (best.label === '攻击') this.memory.attacker = { ...c, direct: !!c.direct && this.foes.length > 0 };
      if (['发动', '连锁发动', '灵摆发动', '特殊召唤'].includes(best.label)) {
        this.memory.pending = { code: c.code, location: c.location, effect: effectIndex(c.code, choiceDesc(best)),
          summon: best.label === '特殊召唤' };
      }
      if (c.code === C.crossout && chain) this.memory.crossout = this.namedTarget(c);
      if (c.code === C.called && best.label.includes('发动'))
        this.memory.calledRevival = calledRevivalTargetInstance(c, this.frame);
      return this.emit({ value: best.value }, reason + ' ' + c.code, c.code);
    }
    return this.emit({ value: best.value }, reason);
  }

  private effectYesNo(): Decision {
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    const code = resolvePromptCardCode(this.p) || Math.floor(desc / 16);
    if (!code) this.fail('effect confirmation has no card');
    const card = this.detail(this.p.card ?? this.cards.find(c => c.controller === 0 && c.code === code) ??
      { code, controller: 0, location: MZ, sequence: 0 });
    const jelly = desc === C.stealth * 16 + 2 ? C.stealth : desc === C.heartling * 16 + 2 ? C.heartling : 0;
    if (jelly) {
      const beneficiary = jelly === C.stealth ? C.heartling : C.stealth;
      const active = this.memory.chains.find(c => c.index === this.memory.resolving);
      if (!this.p.card || card.code !== beneficiary || card.controller !== 0 || card.location !== MZ ||
          active && (active.card !== jelly || active.owner !== 0))
        this.fail('Jellyfish attachment has an invalid source or recipient');
      const yes = this.gy.some(c => this.jellyMaterial(c, beneficiary) > 0);
      this.memory.jellyAttachment = yes ? beneficiary : undefined;
      return this.emit({ value: Number(yes) }, yes ? '为苏生的水母补充超量素材' : '保留墓地的水属性怪兽', jelly);
    }
    const yes = this.activation(card, desc) > 0;
    if (yes) {
      this.memory.pending = { code, effect: effectIndex(code, desc), location: card.location };
      if (code === C.called) this.memory.calledRevival = calledRevivalTargetInstance(card, this.frame);
    }
    return this.emit({ value: Number(yes) }, (yes ? '发动效果 ' : '保留资源 ') + code, code);
  }

  private confirmation(): Decision {
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    if (desc === 30) {
      const c = this.liveAttacker();
      const yes = !!c && this.ownTurn && this.battle && (this.memory.compulsory || this.attackScore(c, !!c.direct) > 0);
      if (!yes) this.memory.attacker = undefined;
      return this.emit({ value: Number(yes) }, yes ? '攻击回卷继续' : '攻击回卷停止', c?.code);
    }
    const code = Math.floor(desc / 16) || resolvePromptCardCode(this.p) || this.memory.source()?.code || 0;
    const effect = effectIndex(code, desc);
    let yes: boolean;
    if (code === C.tang && effect === 2) yes = !this.memory.drawLocked;
    else if (code === C.ran && effect === 1) {
      const token = facts({ code: ICEJADE_TOKEN, controller: 0, location: MZ, sequence: 0 });
      const synchro = (this.inExtra(C.gymir) || this.inExtra(C.chengying)) &&
        this.board.some(x => x.code === C.ran && face(x));
      yes = this.board.filter(x => x.sequence < 5).length < 5 && this.allowed(token) &&
        (synchro || this.wantsBodies()) && this.taxed(synchro ? 142 : 65, [0]) > 0;
    }
    else if (code === C.gymir && effect === 1) yes = true;
    else if (code === C.toad && (effect === 3 || effect === 4)) yes = this.freeRows() > (this.ocean && !this.liveLink(4) ? 3 : 0);
    else if (code === C.chengying) yes = this.gy.length > 0;
    else if (vv.has(code) && this.memory.source()?.code === C.hojo) yes = true;
    else this.fail('unscored yes/no description ' + desc);
    return this.emit({ value: Number(yes) }, (yes ? '接受可选效果 ' : '放弃可选效果 ') + code, code);
  }

  private option(): Decision {
    const choices = this.choices();
    const code = resolvePromptCardCode(this.p) || this.memory.source()?.code || choices.map(o => Math.floor(choiceDesc(o) / 16)).find(id => known.has(id)) || 0;
    const best = rank(choices, o => {
      const desc = choiceDesc(o), effect = effectIndex(code, desc);
      if (code === C.dive) {
        if (effect === 0 || effect === 1) return this.diveMode(effect);
      }
      if (code === C.talents) {
        if (effect === 0) return this.memory.drawLocked ? -Infinity : 140;
        if (effect === 1) return this.foes.some(x => this.removal(x, 'send', false) >= 90) ? 185 : 120;
        if (effect === 2) return this.state.turn === 1 && this.board.some(isBoss) ? 154 : 95;
      }
      if (code === C.thrust) {
        if (desc === 1190) return 160;
        if (desc === 1153) return !this.liveLink(3) && this.inDeck(C.wave) && this.board.some(c => link(c) === 2) ? 175 : 100;
      }
      if (code === C.miko && (effect === 0 || effect === 1)) return effect === 0 ? 160 : 90;
      return -Infinity;
    })[0];
    if (best.score === -Infinity) this.fail('unscored option for ' + code + ' / ' + choices.map(choiceDesc).join(','));
    return this.emit({ value: best.item.value }, '选择效果 ' + choiceDesc(best.item), code);
  }

  private liveAttacker(): Card | undefined {
    const prior = this.memory.attacker;
    return prior && this.board.filter(face).map(c => ({ ...c, direct: prior.direct }))
      .find(c => sameSlot(c, prior) && c.code === prior.code && !!((c.position ?? ATTACK) & ATTACK));
  }

  private hint(): number {
    if (this.p.hint !== undefined && /^\d+$/.test(String(this.p.hint))) return Number(this.p.hint);
    const text = this.p.hint ?? '';
    const words: readonly [string, number][] = [
      ['攻击的对象', H.attack], ['攻击对象', H.attack], ['连接素材', H.link], ['同调素材', H.synchro],
      ['超量素材', H.xyz], ['融合素材', H.fusion], ['送去墓地', H.send], ['送入墓地', H.send], ['加入手', H.search],
      ['加入手牌', H.search], ['特殊召唤', H.summon], ['返回手', H.bounce], ['回到手', H.bounce],
      ['返回卡组', H.recycle], ['回到卡组', H.recycle], ['破坏', H.destroy], ['除外', H.banish], ['丢弃', H.discard],
      ['盖放', H.set], ['放置', H.place], ['解放', H.release], ['表侧表示', H.face], ['无效', H.negate],
      ['装备', H.equip], ['确认', H.reveal], ['操作', H.operate], ['控制权', H.control], ['按取消', H.fieldFirst],
      ['代替破坏', H.replace], ['效果的对象', H.target], ['保留在场', H.keep],
    ];
    return words.find(([word]) => String(text).includes(word))?.[1] ?? this.memory.hint;
  }

  private selectionSource(): Source | undefined {
    const current = this.memory.source();
    const code = resolvePromptCardCode(this.p) || Math.floor((this.p.description ?? 0) / 16);
    if (current && (!code || code === current.code)) return current;
    const active = this.frame.chains.at(-1);
    if (code) return {
      code, effect: effectIndex(code, this.p.description ?? 0), location: this.p.card?.location ?? 0,
      owner: this.p.card?.controller ?? (active?.card === code ? active.owner : undefined),
    };
    return active && { code: active.card, effect: active.effect, location: active.location, owner: active.owner };
  }

  private sendTang(c: Card): number {
    if (!marincessMain.has(c.code) || c.code === C.tang) return -Infinity;
    if (c.code === C.trickstar && !this.memory.trickstarUsed && !has(this.hand, c.code))
      return has(this.hand, C.seahorse) ? 177 : 165;
    if (c.code === C.seahorse && !this.used(C.seahorse) && !has(this.hand, c.code)) return 174;
    if (c.code === C.springirl && !this.used(C.springirl) && !has(this.hand, c.code)) return 157;
    if (c.code === C.mandarin && !has(this.gy, c.code) && this.board.filter(x => marincess.has(x.code)).length >= 2) return 185;
    if (c.code === C.sleepy && !has(this.gy, c.code) && this.liveLink(3)) return 160;
    return c.code === C.pascalus ? 100 : this.search(c.code);
  }

  private recovery(c: Card): number {
    const value = this.search(c.code);
    if (c.code === C.wave && !this.waveAccess) return 195;
    if (c.code === C.ocean && !this.ocean && !has(this.hand, c.code)) return 180;
    if (c.code === C.dive && !has(this.hand, c.code) && !this.used(C.dive, -1)) return 175;
    if (this.handExtender(c, true) && (!this.board.some(isBoss) || this.inExtra(C.stealth))) return value + 35;
    return link(c) ? 58 + link(c) * 7 : value;
  }

  private cost(c: Card, source: number): number {
    if (c.controller !== 0) return -Infinity;
    const guarded = guardBossCostScore(c, source, isBoss);
    if (guarded !== undefined) return guarded;
    if (c.location === OVERLAY || c.location & OVERLAY) return 100 + (c.code === C.pascalus ? 12 : 0);
    if (c.location === HAND) {
      if (c.code === C.wave && !this.hand.some(x => x.code === c.code && !sameSlot(c, x))) return -160;
      if (c.code === C.ocean && !this.ocean && !this.hand.some(x => x.code === c.code && !sameSlot(c, x))) return -105;
      const duplicate = this.hand.some(x => x.code === c.code && !sameSlot(c, x));
      let value = 110 - this.keep(c) + (duplicate ? 45 : 0);
      if (c.code === C.trickstar && !this.memory.trickstarUsed || c.code === C.mandarin || c.code === C.sleepy) value += 65;
      if (this.handExtender(c) && c.code !== C.mandarin && c.code !== C.trickstar) value -= 45;
      if (GENERIC_HANDTRAPS.has(c.code)) value -= 44;
      if (c.code === C.ran && !duplicate) value -= 90;
      if (source === C.triangle && this.handExtender(c, true) && !duplicate) value -= 50;
      return value;
    }
    if (c.location === GY || c.location === BANISHED) {
      if (marincessLinks.has(c.code)) return this.equipNames(this.gy).size <= 3 && !this.liveLink(4) ? -40 : 25;
      if (c.code === C.mandarin || c.code === C.trickstar && !this.memory.trickstarUsed) return -20;
      return 110 - this.recovery(c) / 2;
    }
    return 100 - this.keep(c);
  }

  private revive(c: Card): number {
    if (!this.revivable(c)) return -Infinity;
    if (c.code === C.tang && !this.used(C.tang)) return 172;
    if (c.code === C.pascalus && !this.used(C.pascalus) && this.hand.some(x => x.code !== c.code && marincessMain.has(x.code))) return 189;
    if (link(c) > 0) return 119 + link(c) * 12 + (isBoss(c) ? 30 : 0);
    return 89 + Math.min(20, atk(c) / 100) + (marincessMain.has(c.code) ? 24 : 0);
  }

  private diveMode(effect: number): number {
    if (effect === 1) {
      if (!this.ocean || ![...marincessMain].some(code => this.inDeck(code) &&
        this.allowed(facts({ code, controller: 0, location: DECK, sequence: 0 })))) return -Infinity;
      return 155 - this.diveTax(DECK);
    }
    const targets = this.gy.filter(x => marincessMain.has(x.code) && this.revivable(x));
    if (!targets.length) return -Infinity;
    const ready = targets.some(x => x.code === C.tang && !this.used(C.tang) ||
      x.code === C.pascalus && !this.used(C.pascalus) && this.hand.some(y => marincessMain.has(y.code)));
    return (ready ? 190 : 110) - this.diveTax(GY);
  }

  private diveTax(origin: number): number {
    const net = this.taxed(226, [origin]);
    return net > 0 ? 226 - net : 1000;
  }

  private triangleRevive(pool: readonly Card[], selected: readonly Card[] = []): Card[] | undefined {
    const candidates = pool.filter(c => c.controller === 0 && c.location === GY && c.code !== C.triangle &&
      water(c) && link(c) > 0 && this.revivable(c));
    return bestGroup(candidates, 0, Math.min(3 - selected.length, 5 - this.board.length - selected.length),
      group => [...group, ...selected].reduce((n, c) => n + link(c), 0) === 3,
      group => group.reduce((n, c) => n + this.revive(c) - 85, 0));
  }

  private bridgeMatch(a: Card, b: Card): boolean {
    const stats = (c: Card) => [c.race, c.attribute, c.level, c.attack, c.defense];
    const right = stats(b);
    return a.code !== b.code && stats(a).filter((value, i) => value !== undefined && value === right[i]).length === 1;
  }

  private bridgeValue(a: Card): number {
    const pool = this.deck.main.filter(id => printed.has(id) && this.inDeck(id))
      .map(code => facts({ code, controller: 0, location: DECK, sequence: 0 }));
    const end = (b: Card) => pool.filter(c => [C.tang, C.pascalus, C.ran, C.seahorse].some(id => id === c.code) &&
      this.bridgeMatch(b, c)).map(c => this.search(c.code));
    if (a.location === DECK) return Math.max(0, ...end(a));
    return Math.max(0, ...pool.filter(b => this.bridgeMatch(a, b)).flatMap(end));
  }

  private equipValue(c: Card): number {
    if (!marincessLinks.has(c.code)) return -Infinity;
    if (c.code === C.crystal) return 210;
    if (c.code === C.angel) return 185;
    if (c.code === C.slug) return 173;
    if (c.code === C.rock) return 160;
    if (c.code === C.triangle) return 141;
    if (c.code === C.anemone) return 130;
    return 115;
  }

  private equippedSummonValue(c: Card): number {
    if (c.controller !== 0 || c.location !== SZ || !(marincessMain.has(c.code) || marincessLinks.has(c.code))) return -Infinity;
    // The core offers only summonable equips, whose current type is Spell.
    const originalAttack = printed.get(c.code)?.[4] ?? atk(c);
    const followUp = c.code === C.anemone && !this.used(C.anemone, 1) ? 36 : 0;
    return 100 + originalAttack / 35 + link(c) * 8 + followUp;
  }

  private selectValue(c: Card, source: Source | undefined, hint: number): number {
    const code = source?.code ?? 0;
    const ours = c.controller === 0;
    if (hint === H.control && (code === CREATURE_SWAP || source?.owner === 1)) {
      if (!ours || c.location !== MZ) return -Infinity;
      const protectedBody = bosses.has(c.code) || this.ocean && this.memory.protectedSlots.has(slot(c));
      if (protectedBody && this.p.cancelable) return -Infinity;
      const token = !!((c.type ?? 0) & TOKEN);
      return (token ? 100 : 0) - this.keep(c) - atk(c) / 100 - Number(protectedBody) * 250;
    }
    const spellTrap = [C.wave, C.ocean, C.dive];
    switch (code) {
      case C.tang:
        if (c.location === DECK && (hint === H.send || source?.effect === 0)) return this.sendTang(c);
        return marincess.has(c.code) ? this.search(c.code) : -Infinity;
      case C.angel:
        if (c.code === C.ocean || c.code === C.dive) {
          const sparse = this.liveLink(1) && this.board.length <= 2 &&
            !this.hand.some(x => this.handExtender(x, true)) && !has(this.hand, C.dive) && !this.gy.some(c => c.code === C.mandarin || c.code === C.trickstar && !this.memory.trickstarUsed);
          const diveFirst = this.ocean || has(this.hand, C.ocean) || sparse;
          return c.code === C.dive ? diveFirst ? 200 : 125 : diveFirst ? 80 : 200;
        }
        return -Infinity;
      case C.slug: case C.rock:
        if (c.location === GY && c.code !== code) return marincess.has(c.code) ? this.recovery(c) : -Infinity;
        break;
      case C.anemone:
        if (c.location === GY) return hint === H.search || source?.effect === 1 || source?.location === GY
          ? marincess.has(c.code) && c.code !== code ? this.recovery(c) : -Infinity
          : water(c) && atk(c) <= 1500 ? this.revive(c) : -Infinity;
        break;
      case C.pascalus:
        if (c.location === GY) return spellTrap.some(id => id === c.code) ? this.recovery(c) : -Infinity;
        if (c.location === HAND && c.code !== code && marincessMain.has(c.code)) return this.revive(c) + (c.code === C.tang ? 40 : 0)
          - (this.handExtender(c) ? 52 : 0);
        break;
      case C.triangle:
        if (c.location === DECK) return c.code === C.wave ? 220 : -Infinity;
        if (c.location === HAND) return water(c) ? this.cost(c, code) : -Infinity;
        if (c.location === GY && link(c) && c.code !== code && water(c)) return this.revive(c);
        break;
      case C.ocean:
        if (c.location === GY) return this.equipValue(c);
        break;
      case C.dive:
        if ((c.location & (GY | DECK)) && marincessMain.has(c.code)) return this.revive(c);
        return -Infinity;
      case C.wave:
        if (hint === H.negate && !ours && c.controller === 1 && c.location === MZ && face(c)) {
          // Once Wave is activated, the core has already vetted the targets.
          const reflectThreat = !disabled(c) && reflectors.has(c.code) ? 70 : 0;
          return Math.max(1, reflectThreat, this.negate(c));
        }
        return this.negate(c);
      case C.imperm: return this.negate(c);
      case C.aqua:
        if (hint === H.summon) return this.equippedSummonValue(c);
        if (ours && c.location === MZ) return water(c) ? 105 - this.keep(c) + (marincessMain.has(c.code) ? 20 : 0) : -Infinity;
        return this.removal(c, 'return', true);
      case C.wonder:
        if (hint === H.summon && c.location === SZ) return this.equippedSummonValue(c);
        if (ours && (c.location & (GY | SZ)) && marincessLinks.has(c.code)) return this.revive(c);
        return -Infinity;
      case C.crystal: return c.location === HAND && marincessMain.has(c.code) ? this.cost(c, code) : -Infinity;
      case C.reef:
        if (c.location === BANISHED) return marincess.has(c.code) && face(c) ? this.revive(c) : -Infinity;
        return water(c) ? this.cost(c, code) : -Infinity;
      case C.springirl:
        if (c.location === GY) return this.cost(c, code) + (c.code === C.tang && this.used(C.tang, 1) ? 18 : 0);
        break;
      case C.ran: return c.location === HAND && (water(c) || c.code === C.cradle) ? this.cost(c, code) : -Infinity;
      case C.seahorse: return c.location === HAND && water(c) ? this.revive(c) - (this.handExtender(c) ? 58 : 0) : -Infinity;
      case C.mandarin:
        return ours && c.location === MZ && water(c) && link(c) ? 120 + link(c) * 11 : -Infinity;
      case C.sleepy:
        if (c.location === GY) return this.equipValue(c);
        return ours && marincess.has(c.code) ? 120 + (isBoss(c) ? 88 : 0) + link(c) * 10 : -Infinity;
      case C.silent:
        if (c.location === GY && water(c)) return link(c) && this.equipNames(this.gy).size <= 3 && !this.liveLink(4) ? -20 :
          100 + link(c) * 15 - (this.revive(c) > 160 ? 35 : 0);
        break;
      case C.bahamut:
        if (c.location === EXTRA) return c.code === C.toad ? 255 : -Infinity;
        if (c.location & OVERLAY || ours && c.location === MZ && hint !== H.xyz) return this.cost(c, code);
        break;
      case C.toad:
        if (c.location === GY) return water(c) ? this.recovery(c) : -Infinity;
        if (ours && (c.location === MZ || c.location === HAND) && c.race === AQUA)
          return c.code === C.toad ? -95 : this.cost(c, code);
        break;
      case C.stealth: case C.heartling:
        if (!ours) return this.removal(c, 'destroy', code === C.heartling) + (code === C.stealth ? atk(c) / 60 : 0);
        if (c.location === EXTRA) return c.code === C.heartling ? 200 : -Infinity;
        if (c.location === GY) return hint === H.xyz ? this.cost(c, code) : c.code === C.stealth ? this.revive(c) : -Infinity;
        break;
      case C.chengying:
        if (ours) return c.location === GY ? this.cost(c, code) : -Infinity;
        return c.location === GY ? publicGraveRemovalValue(c, { ...this.frame, mode: 'banish' }) : this.removal(c, 'banish');
      case C.zealantis:
        if (hint === H.destroy || c.location === MZ || c.location === SZ)
          return ours ? (this.p.cancelable ? -Infinity : -250 - this.keep(c)) : this.removal(c, 'destroy');
        if (c.location === BANISHED) return ours ? this.revive(c) :
          80 - publicFieldFollowupValue({ ...c, location: MZ }, this.memory.enemyUsed) - (atk(c) + (c.defense ?? 0)) / 100;
        break;
      case C.eria:
        if (c.location === GY && !ours) return water(c) ? this.revive(c) : -Infinity;
        if (c.location === DECK && ours) return this.search(c.code);
        break;
      case C.splash:
        return ours && c.location === GY && this.splashTarget(c) ?
          this.revive(c) + Number(water(c)) * 100 : -Infinity;
      case C.crossout:
        return c.location === DECK && ours && (!this.memory.crossout || c.code === this.memory.crossout) ? 250 : -Infinity;
      case C.called:
        if (c.location === GY && !ours) {
          const revival = this.memory.calledRevival;
          if (revival) return c.code === revival.code && sameSlot(c, revival) ? 500 : -Infinity;
          const exact = calledRevivalTargetInstance({ code, controller: 0, location: SZ, sequence: 0 }, this.frame);
          if (exact) return c.code === exact.code && sameSlot(c, exact) ? 500 : -Infinity;
          const chosen = this.namedTarget({ code, controller: 0, location: SZ, sequence: 0 });
          return c.code === chosen || c.code === this.memory.crossout ? 500 : publicGraveRemovalValue(c, this.frame);
        }
        break;
      case C.mining:
        return c.location === HAND ? this.cost(c, code) : c.location === DECK ? this.search(c.code) : -Infinity;
      case C.cradle: return c.code === C.ran ? 250 : -Infinity;
      case REBORN: return c.location === GY ? this.revive(c) : -Infinity;
      case C.talents:
        if (!ours && c.location === HAND) return publicFieldFollowupValue({ ...c, location: MZ }, this.memory.enemyUsed) + (c.type ?? 0) % 8;
        if (!ours && c.location === MZ) return this.removal(c, 'send') + atk(c) / 35;
        break;
      case C.thrust:
        if (c.location === DECK) return this.foes.length ? this.search(c.code) + (c.code === C.raigeki ? 90 : 0) :
          thrustSetSearchValue(c, this.frame) ?? (c.code === C.wave ? 160 : this.search(c.code));
        break;
      case C.smallWorld:
        if (hint === H.search) return this.search(c.code);
        if (c.location === DECK) return this.bridgeValue(c) + this.cost(c, code) / 5;
        if (c.location === HAND) return this.bridgeValue(c) + this.cost(c, code) / 2;
        break;
      case C.solo:
        if (c.location === DECK) return c.code === C.shinonome ? 190 : this.search(c.code);
        if (ours && c.location === MZ) return c.code === C.shinonome ? 220 : c.code === C.ninja ? 180 : 90;
        break;
      case C.shinonome: return c.location === DECK && ours ? this.search(c.code) : -Infinity;
      case C.ninja: case C.hojo:
        if (c.location === EXTRA) return c.code === C.miko ? 210 : -Infinity;
        if (c.location === SZ) return !ours ? this.removal(c, 'return', true) + 60 :
          vv.has(c.code) ? this.search(c.code) : 0;
        if (ours && c.location === MZ) return c.code === C.shinonome ? 220 : c.code === C.hojo ? 175 : 80;
        break;
      case C.miko:
        if (!ours && c.location === MZ && c.sequence < 5) return this.removal(c, 'return', true);
        if (ours && c.location === MZ && c.sequence < 5) return c.code === C.shinonome ? 200 : vv.has(c.code) ? 155 : 35;
        break;
      case C.gozen:
        if (ours && c.location === MZ) {
          const value = (water(c) ? 200 : 0) + this.keep(c);
          return hint === H.keep ? value : 300 - value;
        }
        break;
    }
    if (hint === H.discard || hint === H.release || (hint === H.send || hint === H.replace) && ours) return this.cost(c, code);
    if (hint === H.summon && c.location === GY) return this.revive(c);
    if (!ours && c.location === GY && [H.banish, H.recycle].some(id => id === hint)) return publicGraveRemovalValue(c, this.frame);
    if (!ours && (c.location & (MZ | SZ))) {
      if (hint === H.negate) return this.negate(c);
      const mode = hint === H.bounce ? 'return' : hint === H.banish ? 'banish' : hint === H.send ? 'send' : 'destroy';
      return this.removal(c, mode, hint === H.target);
    }
    if (ours && c.location === MZ && hint === H.target) return this.cost(c, code);
    return -Infinity;
  }

  private battleTarget(pool: Card[]): Decision {
    const attacker = this.liveAttacker();
    if (!attacker) this.fail('attack target without an attacker');
    const allowed = this.battleTargets(pool);
    const best = rank(pool, c => allowed.includes(c) ? this.attackTarget(attacker, c) : -1)[0];
    if (best.score > 0) return this.emit({ indices: [best.index] },
      'Battle target ' + best.item.code + ' for ' + attacker.code, best.item.code);
    if (this.p.cancelable && !this.memory.compulsory) return this.emit({ cancel: true }, '取消不利攻击', attacker.code);
    const least = rank(pool, c => allowed.includes(c) ? -this.attackLoss(attacker, c) : -Infinity)[0];
    return this.emit({ indices: [least.index] }, '强制攻击，压低预计战损', least.item.code);
  }

  private selectCards(): Decision {
    const p = this.p;
    if (!Array.isArray(p.cards)) this.fail('selection has no native card list');
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!validCount(min) || !validCount(max) || p.opcode !== 20 && max < min || p.opcode !== 26 && min > pool.length && p.opcode !== 20)
      this.fail('invalid selection bounds');
    const hint = this.hint(), source = this.selectionSource(), code = source?.code ?? 0;
    const hojoFusion = source?.owner !== 1 && code === C.hojo && source?.location === MZ && source.effect === -1 && !source.summon;
    if (hojoFusion && hint === H.summon && p.opcode === 15 && pool.length && pool.every(c => c.location === EXTRA)) {
      const result = pool.findIndex(c => c.controller === 0 && c.code === C.miko && this.allowed(c));
      if (result < 0 || min !== 1 || max !== 1) this.fail('Hojo fusion offers no legal Fusion Monster');
      this.memory.fusionTarget = pool[result].code;
      return this.emit({ indices: [result] }, '北条融合召唤幻中', C.hojo);
    }
    if (this.memory.fusionTarget && hojoFusion)
      return this.selectMaterials(pool, selected, this.memory.fusionTarget, min, max, true);
    if (this.memory.jellyAttachment && pool.length && pool.every(c => c.controller === 0 && c.location === GY)) {
      const material = rank(pool, c => this.jellyMaterial(c, this.memory.jellyAttachment!))[0];
      if (p.opcode !== 15 || min !== 1 || max !== 1 || material.score === -Infinity)
        this.fail('Jellyfish attachment offers no legal WATER material');
      this.memory.jellyAttachment = undefined;
      return this.emit({ indices: [material.index] }, '选择苏生水母的超量素材', code);
    }
    if (p.opcode === 15 && !source && (hint === H.attack || !hint && !!this.memory.attacker) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.frame.chains.length, min, max, pool))
      return this.battleTarget(pool);
    const knownGraveCost = source?.owner !== 1 && (code === C.springirl || code === C.reef || code === C.chengying);
    if (p.opcode === 15 && hint === H.banish && !knownGraveCost && pool.length &&
        pool.every(c => c.controller === 0 && c.location === GY)) {
      // Destruction replacement can select its payment while the opposing link is still resolving.
      const costs = rank(pool, c => this.cost(c, 0));
      return this.selectGroup(costs, selected, min, max, '选择己方墓地的除外代偿', code);
    }
    const explicitMaterial = [H.link, H.synchro, H.xyz, H.fusion].some(id => id === hint);
    const candidates = [...pool, ...selected];
    const nonMaterial = source && !source.summon && nonMaterials.has(code);
    const summonHint = explicitMaterial && (candidates.length === 0 || candidates.every(c => c.location === MZ) ||
      hint === H.fusion && code === C.miko);
    const summonMaterial = source?.summon && candidates.every(c => c.location === MZ ||
      code === C.miko && c.location === SZ);
    const material = p.opcode === 20 || summonMaterial || summonHint || explicitMaterial && !nonMaterial ||
      !nonMaterial && isMaterialSelectionPrompt(p.opcode, code, candidates, nonMaterials, new Set());
    if (material) return this.selectMaterials(pool, selected, code, min, max);

    const cards = rank(pool, c => this.selectValue(c, source, hint));
    const useful = cards.filter(c => c.score > -Infinity);
    if (code === C.ocean && [...pool, ...selected].every(c => c.location === GY)) {
      const names = this.equipNames(selected);
      const picks = useful.filter(({ item }) => {
        if (names.has(item.code)) return false;
        names.add(item.code);
        return true;
      });
      return this.selectGroup(picks, selected, min, Math.min(3, max), '斗海装备不同名海晶连接怪兽', code);
    }
    if (code === C.triangle && [...pool, ...selected].length && [...pool, ...selected].every(c => c.location === GY)) {
      const group = this.triangleRevive(pool, selected);
      if (!group || !group.length && !(p.opcode === 26 && p.finishable)) this.fail('no Link 3 total for Triangle revival');
      if (!group.length) return this.emit({ cancel: true }, '完成珊瑚大三角苏生，总连接值为 3', code);
      const indices = group.map(c => pool.indexOf(c));
      return this.emit({ indices: p.opcode === 26 ? indices.slice(0, 1) : indices }, '选择连接值合计 3 的苏生对象', code);
    }
    if (code === C.aqua && hint !== H.summon && useful.length && useful.every(({ item }) => item.controller === 0 && isBoss(item)) &&
        !useful.some(({ item }) => this.removalWorthBounce(item)) && p.cancelable)
      return this.emit({ cancel: true }, '保留海晶终场，取消不利的回手选择', code);
    if (p.opcode === 15 && p.cancelable && hint === H.fieldFirst && !useful.some(({ item }) => item.controller === 1))
      return this.emit({ cancel: true }, '展开墓地目标选择', code);
    return this.selectGroup(useful, selected, min, max, '选择效果目标', code);
  }

  private selectGroup(picks: readonly { index: number; score: number }[], selected: readonly Card[],
    min: number, max: number, reason: string, code: number): Decision {
    const remaining = max - selected.length;
    const beneficial = picks.filter(c => c.score > 0).length;
    if (this.p.opcode === 26) {
      if (this.p.finishable && selected.length >= min && (remaining <= 0 || !beneficial))
        return this.emit({ cancel: true }, reason + '，确认当前选择', code);
      if (remaining <= 0 || !picks.length) this.fail('no scored toggle candidate or legal completion for ' + code);
      return this.emit({ indices: [picks[0].index] }, reason, code);
    }
    if (picks.length < min) this.fail('insufficient scored candidates for ' + code + ' / hint ' + this.hint());
    return this.emit({ indices: picks.slice(0, Math.min(max, Math.max(min, beneficial))).map(x => x.index) }, reason, code);
  }

  private selectMaterials(pool: Card[], selected: Card[], code: number, min: number, max: number, hojoFusion = false): Decision {
    const p = this.p;
    const label = '选择召唤素材 ' + code;
    const cards = rank(pool, c => this.materialValue(c, code));
    if (p.opcode === 20) {
      const legal = cards.filter(({ item }) => code === C.kaiju ? item.controller === 1 : item.controller === 0);
      const group = bestGroup(legal, 1, max,
        g => g.reduce((sum, { item }) => sum + (item.tribute ?? 1), 0) >= min,
        g => g.reduce((sum, c) => sum + c.score - 120, 0));
      if (!group) this.fail('no legal tribute total');
      return this.emit({ indices: group.map(c => c.index) }, '选择解放素材', code);
    }
    const spec = linkFacts.get(code);
    const group = this.materialGroup(code);
    const ordered = cards.filter(({ item }) => this.materialEligible(item, code, hojoFusion))
      .sort((a, b) => Number(!!group?.some(c => sameSlot(c, b.item))) -
        Number(!!group?.some(c => sameSlot(c, a.item))) || b.score - a.score || a.index - b.index);
    if (p.opcode === 26) {
      // The core filters each next toggle by legality. Choose a member of the
      // full planned group when it remains available, then replan from its offers.
      if (p.finishable) return this.emit({ cancel: true }, label + '，确认原核认可的素材组', code);
      if (!ordered.length || selected.length >= max) this.fail('no legal summon material toggle for ' + code);
      return this.emit({ indices: [ordered[0].index] }, label, code);
    }
    // The core first selects a tuner with SELECT_CARD, then sends SELECT_SUM
    // with that tuner listed as a mandatory material.
    if (synchros.has(code) && min === 1 && max === 1 && ordered.every(({ item }) => (item.type ?? 0) & TUNER)) {
      if (!ordered.length) this.fail('no legal Synchro tuner for ' + code);
      return this.emit({ indices: [ordered[0].index] }, '选择同调调整素材 ' + code, code);
    }
    const chosen = bestGroup(ordered, min, max, entries => {
      const members = entries.map(({ item }) => item);
      if (spec) return totals(members, linkWeights).includes(spec[0]) && (code !== C.eria || members.some(water));
      if (ranks.has(code)) return members.length === 2;
      if (synchros.has(code)) return members.reduce((sum, c) => sum + level(c), 0) === 10 &&
        members.filter(c => (c.type ?? 0) & TUNER).length === 1 &&
        (code !== C.gymir || members.some(c => water(c) && !!((c.type ?? 0) & TUNER)));
      return true;
    }, entries => entries.reduce((sum, c) => sum + c.score - 95, 0));
    if (!chosen) this.fail('no legal summon material group for ' + code);
    return this.emit({ indices: chosen.map(x => x.index) }, label, code);
  }

  private sum(): Decision {
    const p = this.p;
    if (!Array.isArray(p.cards) || !validCount(p.target) || ![0, 1].includes(p.mode ?? -1))
      this.fail('invalid SELECT_SUM');
    const cards = p.cards.map(c => this.detail(c));
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const min = p.min ?? 0, max = p.max || cards.length, target = p.target;
    if (!validCount(min) || !validCount(max) || min > max) this.fail('invalid SELECT_SUM bounds');
    const source = this.selectionSource();
    const code = source?.code ?? 0;
    const valid = (selected: readonly Card[]) => totals([...mandatory, ...selected], nativeWeights)
      .some(sum => p.mode ? sum >= target : sum === target);
    if (mandatory.length && (p.mode || min === 0) && valid([])) return this.emit({ indices: [] }, '必选素材已满足原核的总和', code);
    const pool = cards.map((card, index) => ({ card, index }));
    const group = bestGroup(pool, p.mode ? 0 : min, max, entries => {
      if (!entries.length) return false;
      const selection = entries.map(({ card }) => card);
      if (!valid(selection)) return false;
      if (p.mode && selection.some((_, i) => valid(selection.filter((_, n) => i !== n)))) return false;
      if (synchros.has(code)) {
        const all = [...mandatory, ...selection];
        const tuners = all.filter(c => !!((c.type ?? 0) & TUNER));
        if (all.every(c => c.type) && (tuners.length !== 1 || code === C.gymir && !water(tuners[0]))) return false;
      }
      return true;
    }, entries => entries.reduce((n, { card }) => n + this.materialValue(card, code) - 95, 0));
    if (!group) this.fail('no legal material sum for ' + target);
    return this.emit({ indices: group.map(c => c.index) }, '选择满足总和 ' + target + ' 的素材', code);
  }

  private places(): Decision {
    const places = this.p.places;
    const count = this.p.count || 1;
    if (!places || !validCount(count) || count > places.length) this.fail('insufficient legal places');
    const source = this.selectionSource(), code = source?.code ?? 0;
    const picked = rank(places, place => {
      if (this.p.opcode === 24) return place.controller === 1 ? 40 + Number(place.sequence === 2) : 0;
      if (place.location === SZ) {
        if (place.controller === 0 && this.memory.impermColumns.has(place.sequence)) return -1000;
        if (vv.has(code) && this.state.phase === MAIN) {
          const occupied = this.board.some(c => c.sequence === place.sequence);
          return place.controller === 0 && !occupied && [0, 4].includes(place.sequence) ? 110 : -25;
        }
        return 16 - Number(!!this.foeRow.find(c => c.sequence === 4 - place.sequence)) * 5;
      }
      if (place.location === MZ && place.sequence >= 5) return linkFacts.has(code) || this.memory.lastSpecial &&
        linkFacts.has(this.memory.lastSpecial.code) ? 120 - place.sequence : 0;
      if (place.location === MZ) {
        if (code === C.zealantis && !source?.summon && place.controller === 0 && this.memory.lastSpecial?.controller === 0) {
          const returning = facts({ ...place, code: this.memory.lastSpecial.code });
          if (link(returning)) {
            const connects = this.board.some(c => !sameSlot(c, this.memory.lastSpecial!) &&
              pointsTo(c, returning) && pointsTo(returning, c));
            if (connects) return 220;
            if (returning.code === C.zealantis && [1, 2, 3].includes(place.sequence)) return 100 - Math.abs(place.sequence - 2);
          }
        }
        const unusedArrow = this.board.some(c => face(c) && marincessLinks.has(c.code) && pointsTo(c, place));
        if (code === C.ninja || code === C.solo || code === C.miko && !source?.summon)
          return this.board.some(c => c.code === C.shinonome && Math.abs(c.sequence - place.sequence) === 1) ? 95 : 45;
        return 35 - Math.abs(place.sequence - 2) - (unusedArrow && ![C.seahorse, C.anemone, C.mandarin, C.eria].some(id => id === code) ? 18 : 0);
      }
      return 0;
    }).slice(0, count);
    return this.emit({ indices: picked.map(c => c.index) }, '选择合法区域并保留连接箭头', code);
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p), source = this.selectionSource();
    const returning = source?.code === C.zealantis ? this.cards.find(c => c.code === code && c.location === BANISHED) : undefined;
    const c = this.detail(this.p.card ?? returning ?? this.cards.find(c => c.code === code) ??
      { code, controller: 0, location: MZ, sequence: 0 });
    const target = this.memory.lastSpecial;
    const foe = c.controller === 1 || source?.code === C.zealantis && target?.code === code && target?.controller === 1;
    const attackReady = this.ownTurn && this.state.turn > 1 && this.state.phase !== MAIN_2 && this.state.phase !== END;
    const forcedUnsafe = this.battleTargets() !== this.foes && this.attackScore(c) < 0;
    const want = foe && source?.code === C.zealantis ?
      (atk(c) > (c.defense ?? 0) || publicNegationTargetValue({ ...c, location: MZ }, { ...this.frame, targeted: false }) >= 95 ? 8 : ATTACK) :
      forcedUnsafe ? DEFENSE : publicBattlePosition(c, this.cards, attackReady, !this.foes.length);
    const choices = this.choices();
    const chosen = [want, want === ATTACK ? DEFENSE : ATTACK, 8, 2].find(value => choices.some(o => o.value === value));
    if (chosen === undefined) this.fail('no legal position');
    return this.emit({ value: chosen }, '选择怪兽表示形式', code);
  }

  private sort(): Decision {
    if (!this.p.cards?.length) this.fail('empty sort prompt');
    const group = this.p.cards.map(c => this.detail(c));
    const cards = rank(group, c => {
      if (this.p.opcode === 25) return this.search(c.code);
      if (c.code === C.angel || c.code === C.slug || c.code === C.anemone) return 270;
      if (c.code === C.tang || c.code === C.springirl || c.code === C.trickstar) return 190;
      return this.activation(c, c.description ?? 0);
    });
    return this.emit({ indices: cards.map(c => c.index) }, this.p.opcode === 21 ? '保护关键海晶触发的连锁顺序' : '按后续展开价值排序');
  }

  private counters(): Decision {
    const count = this.p.count, cards = this.p.cards;
    if (!validCount(count) || !cards?.length || cards.some(c => !validCount(c.available) || c.available > 0xffff))
      this.fail('invalid counter prompt');
    let left = count;
    const counts = cards.map(() => 0);
    for (const { index, item } of rank(cards, c => c.controller === 1 ? 0 : this.keep(c) * -1 - 100)) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) this.fail('not enough counters');
    return this.emit({ counts }, '按卡片损失分配指示物');
  }

  private announce(): Decision {
    const active = this.selectionSource();
    if (active?.code !== C.crossout && !this.memory.crossout) this.fail('unscored card declaration');
    const lower = this.frame.chains.at(-2);
    const wanted = this.memory.crossout ?? this.foeLink?.card ??
      (this.frame.chains.at(-1)?.card === C.crossout && lower?.owner === 1 && !lower.disabled ? lower.card : undefined);
    if (!wanted || !this.inDeck(wanted)) this.fail('Crossout target absent from own deck');
    const filters = this.p.filters ?? [];
    const accepted = (card: Card, physical: number): boolean => {
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('malformed Crossout declaration filter');
      for (const word of filters) {
        switch (word) {
          case 0x40000100: stack.push(Number(physical === pop())); break;
          case 0x40000102: stack.push(Number(!!((card.type ?? 0) & pop()))); break;
          case 0x40000004: { const right = pop(); stack.push(Number(!!pop() && !!right)); break; }
          case 0x40000005: { const right = pop(); stack.push(Number(!!pop() || !!right)); break; }
          case 0x40000007: stack.push(Number(!pop())); break;
          default:
            if (!validCount(word) || word >= 0x40000000) this.fail('unsupported Crossout declaration filter ' + word);
            stack.push(word);
        }
      }
      if (stack.length !== 1) this.fail('malformed Crossout declaration result');
      return !!stack[0];
    };
    const offered = this.physical.prompt?.announceCards ?? [];
    const shown = this.physical.cards.filter(c => c.controller === 0 && c.location === DECK && c.code > 0);
    const unshown = [...this.physicalMain].filter(code => artworkCode(code) === wanted);
    for (const c of this.physical.cards) {
      if (c.controller !== 0 || c.location === DECK) continue;
      const index = unshown.indexOf(c.code);
      if (index >= 0) unshown.splice(index, 1);
    }
    const deckCards = shown.length ? shown : unshown.map(code => ({ code, controller: 0, location: DECK, sequence: 0 }));
    const spellTraps = deckCards.filter(c => artworkCode(c.code) === wanted && ((facts({ ...c, code: wanted }).type ?? 0) & 6));
    const physical = [...offered, ...spellTraps]
      .find(c => {
        const card = facts({ ...c, code: artworkCode(c.code) });
        return card.code === wanted && !((card.type ?? 0) & TOKEN) && accepted(card, c.code);
      })?.code;
    if (!physical) this.fail('Crossout target absent from legal declaration candidates');
    return this.emit({ value: physical }, '抹杀之指名者宣言 ' + wanted, wanted);
  }

  private announceStats(): Decision {
    const choices = this.choices(), count = this.p.count ?? 1;
    if (!validCount(count) || count === 0 || choices.length < count) this.fail('invalid attribute or race count');
    const stat = (c: Card) => this.p.opcode === 141 ? c.attribute ?? 0 : c.race ?? 0;
    const picks = rank(choices, o =>
      this.board.filter(c => stat(c) & o.value).reduce((sum, c) => sum + this.keep(c), 0) +
      (this.p.opcode === 141 && o.value === WATER ? 80 : 0));
    return this.emit({ indices: picks.slice(0, count).map(p => p.index) }, '保留能支撑海晶展开的种族或属性');
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('native RETRY or wrong prompt owner');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: return this.effectYesNo();
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const chosen = this.choices().find(o => o.value === 2);
        if (!chosen) this.fail('rock-paper-scissors prompt missing its legal response');
        return this.emit({ value: chosen.value }, '选择剪刀石头布');
      }
      case 140: case 141: return this.announceStats();
      case 142: return this.announce();
      default: return this.fail('unsupported opcode ' + this.p.opcode);
    }
  }
}

export class MarincessPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: MarincessDeck;
  private readonly physicalMain: readonly number[];
  private readonly memory = new Memory();
  private readonly variant: Variant;

  constructor(deck: MarincessDeck) {
    for (const ids of [deck.main, deck.extra, deck.side ?? []]) {
      if (!Array.isArray(ids) || ids.some(id => !validCount(id) || id === 0 || id >= 0x7fffffff))
        throw new Error('MarincessPilot: invalid deck card ID');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.physicalMain = [...deck.main];
    this.variant = this.deck.extra.includes(C.chengying) ? 'synchro' :
      this.deck.extra.includes(C.bahamut) && this.deck.extra.includes(C.toad) ? 'icejade' :
      this.deck.extra.includes(C.heartling) ? 'stealth' : 'pure';
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !validCount(state.turn) || ![0, 1].includes(state.turnPlayer) || !validCount(state.phase) ||
        !Array.isArray(state.cards) || !Array.isArray(state.lp) || state.lp.length !== 2 ||
        state.lp.some(n => !validCount(n))) throw new Error('MarincessPilot: invalid visible duel state');
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return this.cardPolicy.answer(view, history) ?? new Policy(view, view.prompt!, state, this.memory, this.deck, this.physicalMain).answer();
  }

  status() {
    const m = this.memory;
    return {
      program: 'marincess' as const, variant: this.variant, turn: m.turn, decisions: m.decisions,
      locks: { water: m.waterOnly, tokenWaterExtra: m.tokenWaterExtra, cyberse: m.cyberseOnly,
        vaalMain: m.vaalMainOnly, impulse: m.impulseLocked },
      terminals: {
        aqua: C.aqua, reef: C.reef, ocean: C.ocean, wave: C.wave,
        crystal: this.deck.extra.includes(C.crystal) ? C.crystal : null,
        toad: this.deck.extra.includes(C.toad) ? C.toad : null,
        stealth: this.deck.extra.includes(C.stealth) ? C.stealth : null,
        gymir: this.deck.extra.includes(C.gymir) ? C.gymir : null,
        chengying: this.deck.extra.includes(C.chengying) ? C.chengying : null,
        zealantis: this.deck.extra.includes(C.zealantis) ? C.zealantis : null,
      },
      trace: m.trace.map(row => ({ ...row })),
    };
  }
}
