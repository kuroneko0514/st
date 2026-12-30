import { CardPolicy } from './SharedCardPolicy.ts';
import { spentInterruption } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, REFLECT_DAMAGE_MONSTERS, SHARED_LOC, SHARED_POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages, resolvePromptCardCode,
  shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import { assessPublicEffect, publicEffectClearsBoard, publicMonsterTargetable, publicNegationTargetValue } from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledEffectTarget, calledRevivalTargetInstance, DRAW_HAND_TRAPS, HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

export const RIKKA_CARDS = {
  princess: 132308, // 六花的白姬
  unexpectedDai: 911883, // 粗人预料
  oneForOne: 2295440, // 一对一
  strenna: 3828844, // 六花圣 力量女神花圈
  bloom: 4841383, // 蕾祸缭乱狂咲
  kanzashi: 6284176, // 六花圣 花簪剑菊
  brambleRose: 6560411, // 黑蔷薇破灭龙
  erica: 7407724, // 六花精 欧石楠
  primula: 8129306, // 六花精 樱草
  hyperyton: 9349094, // 神树兽 许珀利冬
  imperm: 10045474, // 无限泡影
  orea: 10406322, // 森罗的守神 森精
  spore: 11747708, // 孢子
  book: 14087893, // 月之书
  laurel: 14169843, // 芳香法师-月桂叶
  ash: 14558127, // 灰流丽
  blessed: 15177750, // 恩惠之风
  angelica: 16759958, // 芳香炽天使-欧白芷
  fortress: 20145685, // 超量铠甲·要塞式
  mycel: 21036656, // 圆唤妖精 蘑菇圈
  jasmine: 21200905, // 芳香炽天使-茉莉
  sylvan: 21903613, // 森罗的舞蹈娘 先锋葡萄
  maxx: 23434538, // 增殖的G
  called: 24224830, // 墓穴的指名者
  aromaLili: 24689197, // 芳香莉莉丝-石楠叶白千层
  tactics: 25311006, // 三战之才
  aromaBlend: 25861589, // 芳香混合
  samurai: 26548709, // 蕾祸之矢筈天牛
  nibiru: 27204311, // 原始生命态 尼比鲁
  loci: 27520594, // 圣种之地灵
  roseGirl: 29177818, // 蔷薇少女
  littleKnight: 29301450, // S：P小夜骑士
  rosemary: 30989084, // 芳香莉莉丝-迷迭香
  tranquility: 32557233, // 六花深深
  snowdrop: 33491462, // 六花精 雪花莲
  teardrop: 33779875, // 六花圣 泪滴花束雪花莲
  princessprite: 33909817, // 森罗的姬芽宫
  cyclamen: 34614910, // 六花精 仙客来
  seraphyRosemary: 38148100, // 芳香炽天使-迷迭香
  fullArmor: 39733924, // 重铠装超量
  marjoram: 40663548, // 芳香法师-马郁兰
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  skeletal: 43129357, // 蕾祸之武者髑髅
  melias: 44478599, // 圣天树之灰树精
  lonefire: 48686504, // 孤火花
  sowing: 53286626, // 圣蔓的播种
  taketomborg: 53932291, // 疾行机人 竹蜻蜓电子人
  sunavalonBloom: 54340229, // 圣天树的开花
  hellebore: 60880471, // 六花精 铁筷子
  healer: 65563871, // 圣蔓之治愈者
  crossout: 65681983, // 抹杀之指名者
  masquerena: 65741786, // I：P百变莱娜
  twin: 66407907, // 圣种之天双芽
  bulb: 67441435, // 成长的鳞茎
  sheet: 68941332, // 六花的薄冰
  glamour: 69164989, // 六花绚烂
  mudan: 71002019, // 六花精 叶牡丹
  petal: 71734607, // 六花的一瓣
  magnolia: 73167098, // 芳香莉莉丝-木兰
  benghalancer: 73345237, // 回生之铁丹尼拘律树
  terraforming: 73628505, // 星球改造
  konkon: 76869711, // 六花来来
  sweetMarjoram: 79656239, // 芳香炽天使-甜马郁兰
  terrortop: 81275020, // 疾行机人 贝陀螺集合体
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  bergamot: 85967160, // 芳香法师-香蜂草
  roseLover: 89252157, // 蔷薇恋人
  hunting: 89824842, // 蕾祸大轮首狩舞
  thrasher: 91557476, // 圣蔓之剑士
  shifter: 91800273, // 次元吸引者
  humid: 92266279, // 湿润之风
  dryatrentiay: 92770064, // 圣天树之大母神
  typhon: 93039339, // 灾厄之星 提·丰
  dryas: 93896655, // 圣天树之幼精
  droll: 94145021, // 小丑与锁鸟
  torpedo: 94151981, // 超量铠甲·鱼雷式
  flurries: 96162588, // 六花的风花
  evilSeed: 99153051, // 蕾祸之毬首
} as const;

const R = RIKKA_CARDS;
const ZEUS = 90448279; // Side Deck option in rikka_pure.
const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP, FACE_DOWN } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, TUNER = 0x1000, LINK = 0x4000000, XYZ = 0x800000;
const PLANT = 0x400, RAGNARAIKA_RACES = PLANT | 0x800 | 0x80000;
const MAIN1 = 4, BATTLE_START = 8, BATTLE_END = 128, MAIN2 = 256, END = 512;
const BLACK_ROSE_DRAGON = 73580471;
const NIGHTMARE_PAIN = 65261141;
const YUBEL = new Set<number>([78371393, 4779091, 31764700, 90829280, 80453041, 47172959]);

// Live values from the same slot override printed facts in short native prompts.
const printed = new Map<number, readonly [type: number, level: number, race: number, atk: number, def: number]>([
  [ZEUS, [XYZ | 0x21, 12, 0x20, 3000, 3000]],
  [R.princess, [0x21, 4, 0x400, 0, 0]],
  [R.unexpectedDai, [0x2, 0, 0x0, 0, 0]],
  [R.oneForOne, [0x2, 0, 0x0, 0, 0]],
  [R.strenna, [0x800021, 4, 0x400, 2000, 2000]],
  [R.bloom, [0x20002, 0, 0x0, 0, 0]],
  [R.kanzashi, [0x800021, 6, 0x400, 2400, 2400]],
  [R.brambleRose, [0x2021, 7, 0x400, 2400, 1800]],
  [BLACK_ROSE_DRAGON, [0x2021, 7, 0x2000, 2400, 1800]],
  [R.erica, [0x21, 6, 0x400, 2400, 1000]],
  [R.primula, [0x21, 4, 0x400, 800, 1800]],
  [R.hyperyton, [0x800021, 9, 0x400, 2600, 1900]],
  [R.imperm, [0x4, 0, 0x0, 0, 0]],
  [R.orea, [0x800021, 8, 0x400, 2300, 3200]],
  [R.spore, [0x1021, 1, 0x400, 400, 800]],
  [R.book, [0x10002, 0, 0x0, 0, 0]],
  [R.laurel, [0x21, 1, 0x400, 800, 0]],
  [R.ash, [0x1021, 3, 0x10, 0, 1800]],
  [R.blessed, [0x20004, 0, 0x0, 0, 0]],
  [R.angelica, [0x1021, 1, 0x400, 0, 0]],
  [R.fortress, [0x800021, 5, 0x20, 2500, 1800]],
  [R.mycel, [0x1021, 4, 0x400, 1000, 1800]],
  [R.jasmine, [0x4000021, 2, 0x400, 1800, 5]],
  [R.sylvan, [0x4000021, 2, 0x400, 1200, 5]],
  [R.maxx, [0x21, 2, 0x800, 500, 200]],
  [R.called, [0x10002, 0, 0x0, 0, 0]],
  [R.aromaLili, [0x1021, 1, 0x400, 0, 0]],
  [R.tactics, [0x2, 0, 0x0, 0, 0]],
  [R.aromaBlend, [0x2, 0, 0x0, 0, 0]],
  [R.samurai, [0x21, 3, 0x800, 1500, 0]],
  [R.nibiru, [0x21, 11, 0x100, 3000, 600]],
  [R.loci, [0x11, 1, 0x400, 0, 600]],
  [R.roseGirl, [0x1021, 3, 0x400, 800, 600]],
  [R.littleKnight, [0x4000021, 2, 0x1, 1600, 40]],
  [R.rosemary, [0x4000021, 3, 0x400, 2200, 7]],
  [R.tranquility, [0x4, 0, 0x0, 0, 0]],
  [R.snowdrop, [0x21, 8, 0x400, 1200, 2600]],
  [R.teardrop, [0x800021, 8, 0x400, 2800, 2800]],
  [R.princessprite, [0x800021, 1, 0x400, 1800, 100]],
  [R.cyclamen, [0x21, 4, 0x400, 1800, 800]],
  [R.seraphyRosemary, [0x2021, 5, 0x400, 2000, 900]],
  [R.fullArmor, [0x4, 0, 0x0, 0, 0]],
  [R.marjoram, [0x21, 5, 0x400, 2000, 1600]],
  [R.fuwalos, [0x21, 4, 0x200, 100, 600]],
  [R.skeletal, [0x4000021, 2, 0x400, 1600, 5]],
  [R.melias, [0x4000021, 3, 0x400, 0, 168]],
  [R.lonefire, [0x21, 3, 0x400, 500, 1400]],
  [R.sowing, [0x2, 0, 0x0, 0, 0]],
  [R.taketomborg, [0x21, 3, 0x20, 600, 1200]],
  [R.sunavalonBloom, [0x20004, 0, 0x0, 0, 0]],
  [R.hellebore, [0x21, 8, 0x400, 2600, 1200]],
  [R.healer, [0x4000021, 1, 0x400, 600, 128]],
  [R.crossout, [0x10002, 0, 0x0, 0, 0]],
  [R.masquerena, [0x4000021, 2, 0x1000000, 800, 5]],
  [R.twin, [0x21, 2, 0x400, 0, 800]],
  [R.bulb, [0x1021, 1, 0x400, 100, 100]],
  [R.sheet, [0x4, 0, 0x0, 0, 0]],
  [R.glamour, [0x2, 0, 0x0, 0, 0]],
  [R.mudan, [0x21, 6, 0x400, 1000, 2400]],
  [R.petal, [0x21, 1, 0x400, 0, 0]],
  [R.magnolia, [0x61, 8, 0x400, 2600, 1800]],
  [R.benghalancer, [0x4000021, 4, 0x400, 2500, 170]],
  [R.terraforming, [0x2, 0, 0x0, 0, 0]],
  [R.konkon, [0x80002, 0, 0x0, 0, 0]],
  [R.sweetMarjoram, [0x2021, 6, 0x400, 2200, 2000]],
  [R.terrortop, [0x21, 3, 0x20, 1200, 600]],
  [R.purulia, [0x21, 4, 0x40, 100, 600]],
  [R.bergamot, [0x21, 6, 0x400, 2400, 1800]],
  [R.roseLover, [0x21, 1, 0x400, 800, 800]],
  [R.hunting, [0x4, 0, 0x0, 0, 0]],
  [R.thrasher, [0x4000021, 1, 0x400, 800, 2]],
  [R.shifter, [0x21, 6, 0x2, 1200, 2200]],
  [R.humid, [0x20004, 0, 0x0, 0, 0]],
  [R.dryatrentiay, [0x4000021, 4, 0x400, 0, 135]],
  [R.typhon, [0x800021, 12, 0x8, 2900, 2900]],
  [R.dryas, [0x4000021, 1, 0x400, 0, 2]],
  [R.droll, [0x21, 1, 0x2, 0, 0]],
  [R.torpedo, [0x800021, 3, 0x1, 2500, 800]],
  [R.flurries, [0x20002, 0, 0x0, 0, 0]],
  [R.evilSeed, [0x21, 1, 0x400, 0, 0]],
]);

export type RikkaDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  race?: number;
  attribute?: number;
  alias?: number;
  setcode?: number | string;
  status?: number;
  overlays?: number[];
  linkMarker?: number;
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number | string;
  forced?: boolean;
  direct?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; forced?: boolean };
type Place = Omit<PublicTarget, 'index'> & { index?: number };
type Prompt = Omit<GuardrailPrompt, 'card' | 'cards' | 'selected'> & {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  choices?: Choice[];
  places?: Place[];
  mandatory?: Card[];
  announceCards?: Card[];
  filters?: number[];
  hint?: string | number;
  count?: number;
  mode?: number;
  target?: number;
  forced?: boolean;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Source = { code: number; location: number; description: number; kind: 'activate' | 'summon'; konkonSet?: boolean };
type Chain = PublicEffect & { index: number; resolved?: boolean; konkonSet?: boolean };
type Trace = { turn: number; opcode: number; reason: string; code?: number };

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, search: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  equip: 518, detach: 519, control: 520, replace: 521, reveal: 526, place: 527, link: 533,
  attack: 549, negate: 573, fieldFirst: 575,
} as const;
const rikkaMonsters = new Set<number>([
  R.petal, R.mudan, R.princess, R.snowdrop, R.primula, R.erica, R.hellebore, R.cyclamen, R.strenna, R.kanzashi, R.teardrop,
]);
const konkonCosts = new Set<number>([R.mudan, R.princess, R.snowdrop, R.hellebore, R.glamour, R.sheet, R.tranquility]);
const trees = new Set<number>([R.dryas, R.melias, R.dryatrentiay]);
const aroma = new Set<number>([
  R.laurel, R.aromaLili, R.angelica, R.marjoram, R.bergamot, R.jasmine, R.rosemary,
  R.magnolia, R.sweetMarjoram, R.seraphyRosemary,
]);
const winds = new Set<number>([R.humid, R.blessed]);
const raika = new Set<number>([R.evilSeed, R.samurai, R.skeletal, R.bloom, R.hunting]);
const bosses = new Set<number>([
  R.strenna, R.teardrop, R.kanzashi, R.hyperyton, R.benghalancer, R.sweetMarjoram, R.magnolia,
  R.seraphyRosemary, R.dryatrentiay, R.littleKnight, R.masquerena, R.typhon,
]);
const settable = new Set<number>([
  R.sheet, R.tranquility, R.imperm, R.book, R.called, R.crossout, R.hunting, R.humid,
  R.blessed, R.sunavalonBloom, R.fullArmor,
]);
const oneUse = new Set<number>([R.bulb, R.spore]);
const reflectors = new Set<number>([...REFLECT_DAMAGE_MONSTERS, 80453041, 47172959, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679]);
const handTraps = new Set<number>([...GENERIC_HANDTRAPS, R.shifter]);
const nonMaterialToggles = new Set<number>([...Object.values(R).filter(code => code !== R.aromaBlend && code !== R.masquerena && code !== R.fullArmor)]);
const nativeMaterialEffects = new Set<number>([R.aromaBlend, R.masquerena, R.fullArmor]);

const type = (c: Card) => c.type ?? printed.get(c.code)?.[0] ?? 0;
const level = (c: Card) => type(c) & (LINK | XYZ) ? 0 : c.level ?? printed.get(c.code)?.[1] ?? 0;
const race = (c: Card) => c.race ?? printed.get(c.code)?.[2] ?? 0;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? printed.get(c.code)?.[3] ?? 0);
const defense = (c: Card) => Math.max(0, c.defense ?? printed.get(c.code)?.[4] ?? 0);
const plant = (c: Card) => !!(race(c) & PLANT);
const link = (c: Card) => !!(type(c) & LINK);
const rankOf = (c: Card) => type(c) & XYZ ? c.rank ?? printed.get(c.code)?.[1] ?? 0 : 0;
const linkRating = (c: Card) => link(c) ? c.link ?? printed.get(c.code)?.[1] ?? 0 : 0;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const sameSlot = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const descCode = (desc: number) => Math.floor(desc / 16);
const effectIndex = (code: number, desc: number) => code > 0 && descCode(desc) === code ? desc % 16 : -1;
const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const physicalId = (n: unknown): n is number => count(n) && n > 0 && n < 0x7fffffff;
const cardKind = (c: Card) => type(c) & (MONSTER | SPELL | TRAP);
const selection = <T>(items: readonly T[], score: (item: T) => number) => items.map((item, index) => ({
  item, index, score: score(item),
})).sort((a, b) => b.score - a.score || a.index - b.index);
const choiceDesc = (o: Choice) => o.descriptionId ??
  (typeof o.card?.description === 'number' ? o.card.description : artworkDescription(Number(o.label) || 0));
const useKey = (code: number, desc: number, location: number) => `${code}:${effectIndex(code, desc)}:${location}`;

class Observations {
  turn = 0;
  cursor = 0;
  chains: Chain[] = [];
  resolving = 0;
  pending?: Source;
  xyzBattled = false;
  attacker?: Card;
  forcedAttack = false;
  attacked = new Map<number, number>();
  readonly extraAttacks = new Map<number, { code: number; attacks: number }>();
  readonly equips = new Map<number, PublicTarget>();
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  private pendingSpecial: Card[] = [];
  private pendingTargets: PublicTarget[] = [];
  skeletalIncompatibleSummon = false;
  readonly raikaOaths = new Set<number>();
  selectedCode = 0;
  armorXyzTarget = 0;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  once = new Set<number>();
  normalUsed = false;
  plantOnly = false;
  readonly princessLocks = new Set<number>();
  plantExtraOnly = false;
  raikaOnly = false;
  konkonSpent = false;
  directLocked = false;
  readonly enemyDrawTaxes: number[] = [];
  readonly impermColumns = new Set<number>();
  calledTarget?: PublicTarget & { code: number };
  drawLocked = false;
  ownDrawTax = false;
  recentSummon?: { code: number; controller: number };

  private newTurn(turn: number) {
    this.turn = turn;
    this.chains = [];
    this.resolving = 0;
    this.pending = undefined;
    this.attacker = undefined;
    this.forcedAttack = false;
    this.attacked.clear();
    this.xyzBattled = false;
    this.extraAttacks.clear();
    this.battle = undefined;
    this.pendingTargets = [];
    this.pendingSpecial = [];
    this.skeletalIncompatibleSummon = false;
    this.raikaOaths.clear();
    this.selectedCode = this.armorXyzTarget = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.normalUsed = false;
    this.plantOnly = false;
    this.plantExtraOnly = false;
    this.raikaOnly = false;
    this.konkonSpent = false;
    this.directLocked = false;
    this.enemyDrawTaxes.length = 0;
    this.impermColumns.clear();
    this.calledTarget = undefined;
    this.drawLocked = false;
    this.ownDrawTax = false;
    this.recentSummon = undefined;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (this.turn !== state.turn) this.newTurn(state.turn);
    if (!history.length) return;
    if (history.length < this.cursor) throw new Error('RikkaPilot: native message history was truncated');
    for (const msg of artworkMessages(history.slice(this.cursor))) {
      const bytes = () => Uint8Array.from(msg.raw.match(/../g) ?? [], b => Number.parseInt(b, 16));
      if ([2, 53, 60, 62, 83, 93, 110].includes(msg.opcode)) {
        const raw = bytes();
        const address = (at: number): PublicTarget => ({
          controller: raw[at], location: raw[at + 1], sequence: raw[at + 2],
        });
        if (msg.opcode === 2) {
          if (raw.length === 7 && raw[1] === 11 && this.resolving) {
            const link = this.chains.find(c => c.index === this.resolving);
            const zone = new DataView(raw.buffer).getUint32(3, true);
            if (link?.card === R.imperm && !link.disabled && link.location === SZ &&
                link.sequence !== undefined && link.sequence < 5 &&
                (zone === 1 << (link.sequence + 8) || link.owner === 1 && zone === 1 << (link.sequence + 24))) {
              this.impermColumns.add(link.owner === 0 ? link.sequence : 4 - link.sequence);
            }
          }
        } else if (msg.opcode === 53) {
          if (raw.length >= 10 && raw[5] === 0 && raw[6] === MZ && (raw[9] & 10)) {
            this.princessLocks.delete(raw[7]);
          }
        } else if (msg.opcode === 83) {
          if (raw.length !== 2 + raw[1] * 4) throw new Error('RikkaPilot: malformed target group');
          const targets = Array.from({ length: raw[1] }, (_, index) => address(2 + index * 4));
          const owner = this.resolving ? this.chains.find(c => c.index === this.resolving) :
            this.pending ? undefined : this.chains.at(-1);
          if (owner) owner.targets = [...(owner.targets ?? []), ...targets];
          else if (this.pending) this.pendingTargets.push(...targets);
        } else if (msg.opcode === 60 || msg.opcode === 62) {
          if (raw.length !== 9) throw new Error('RikkaPilot: malformed summon announcement');
          const code = artworkCode(new DataView(raw.buffer).getUint32(1, true) & 0x7fffffff);
          const place = address(5);
          if (msg.opcode === 60) {
            this.recentSummon = { code, controller: place.controller };
            if (place.controller === 0) this.normalUsed = true;
          } else if (place.controller === 0) {
            const card = state.cards.find(c => sameSlot(c, place) && c.code === code);
            this.pendingSpecial.push({ ...place, ...card, code, position: raw[8] });
          }
        } else if (msg.opcode === 110) {
          if (raw.length !== 9) throw new Error('RikkaPilot: malformed battle address');
          const attacker = address(1);
          this.battle = { attacker, defender: raw[6] ? address(5) : undefined };
          if (attacker.controller === 0) this.attacked.set(attacker.sequence, (this.attacked.get(attacker.sequence) ?? 0) + 1);
        } else if (msg.opcode === 93 && raw[1] === 0) {
          this.equips.set(raw[3], address(5));
        }
      } else if (msg.opcode === 63) {
        this.skeletalIncompatibleSummon ||= this.pendingSpecial.some(c => !face(c) || !(race(c) & RAGNARAIKA_RACES));
        this.pendingSpecial = [];
      } else if (msg.opcode === 111) {
        const raw = bytes();
        const involved = (offset: number) => raw[offset + 1] === MZ && state.cards.some(c =>
          c.controller === raw[offset] && c.location === MZ && c.sequence === raw[offset + 2] && type(c) & XYZ);
        this.xyzBattled ||= involved(1) || involved(14) || !!this.battle && state.cards.some(c =>
          !!(type(c) & XYZ) && (sameSlot(c, this.battle!.attacker) || !!this.battle!.defender && sameSlot(c, this.battle!.defender!)));
      } else if (msg.opcode === 114 || msg.opcode === 112) {
        const attack = this.battle;
        if (msg.opcode === 114 && attack && !attack.defender)
          this.xyzBattled ||= state.cards.some(c => !!(type(c) & XYZ) && sameSlot(c, attack.attacker));
        this.battle = undefined;
      }
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn':
            this.newTurn(state.turn);
            break;
          case 'chaining': {
            const effect = effectIndex(event.code, event.desc);
            const key = useKey(event.code, event.desc, event.location);
            this.chains.push({ index: event.chainIndex, card: event.code, owner: event.controller,
              location: event.location, sequence: event.sequence, effect, key, description: event.desc,
              konkonSet: this.pending?.code === event.code && this.pending.konkonSet,
              targets: this.pending?.code === event.code ? this.pendingTargets : [] });
            this.pendingTargets = [];
            if (event.controller === 0) {
              this.used.add(key);
              if (oneUse.has(event.code)) this.once.add(event.code);
              if (event.code === R.skeletal) this.raikaOaths.add(event.chainIndex);
            } else {
              this.enemyUsed.add(key);
            }
            this.pending = undefined;
            this.selectedCode = 0;
            break;
          }
          case 'chain_solving':
            this.resolving = event.chainIndex;
            this.selectedCode = this.armorXyzTarget = 0;
            break;
          case 'chain_solved': {
            const source = this.chains.find(c => c.index === event.chainIndex);
            if (source) {
              source.resolved = true;
              if (!source.disabled) {
                if (source.owner === 0) {
                  this.plantOnly ||= source.card === R.petal && source.location === MZ ||
                    source.card === R.konkon && source.konkonSet === true ||
                    source.card === R.snowdrop && source.location === HAND ||
                    source.card === R.aromaLili && source.effect === 1;
                  this.plantExtraOnly ||= source.card === R.sowing;
                  this.raikaOnly ||= source.card === R.evilSeed && source.effect === 1;
                  if (source.card === R.melias && source.effect === 1) {
                    const target = source.targets?.[0];
                    const body = target && state.cards.find(x => sameSlot(x, target));
                    const amount = state.cards.filter(x => x.controller === 0 && x.location === MZ && face(x) && trees.has(x.code)).length;
                    if (body && amount > 1) this.extraAttacks.set(body.sequence, { code: body.code, attacks: amount });
                  }
                  this.directLocked ||= source.card === R.littleKnight && source.effect === 0;
                  this.ownDrawTax ||= isDrawTax(source.card);
                } else if (isDrawTax(source.card)) {
                  this.enemyDrawTaxes.push(source.card);
                }
                if (source.card === R.droll) this.drawLocked = true;
              }
            }
            this.resolving = 0;
            break;
          }
          case 'chain_negated': {
            const source = this.chains.find(c => c.index === event.chainIndex);
            if (source) {
              source.disabled = true;
              // The cost creates an oath. Activation negation removes this chain's oath.
              if (msg.opcode === 75 && source.owner === 0 && source.card === R.skeletal) this.raikaOaths.delete(event.chainIndex);
            }
            break;
          }
          case 'chain_end':
            this.raikaOnly ||= this.raikaOaths.size > 0;
            this.raikaOaths.clear();
            this.chains = [];
            this.resolving = 0;
            this.pending = undefined;
            this.calledTarget = undefined;
            this.selectedCode = 0;
            break;
          case 'sp_summoning':
            this.recentSummon = { code: event.code, controller: event.controller };
            break;
          case 'move': {
            const raw = bytes();
            if (event.prevController === 0 && event.prevLocation === SZ) this.equips.delete(raw[7]);
            if (event.prevController === 0 && event.prevLocation === MZ) {
              if (event.newLocation !== MZ || event.newController !== 0 || raw[7] !== raw[11]) {
                this.pendingSpecial = this.pendingSpecial.filter(c => c.sequence !== raw[7] || c.code !== event.code);
                this.attacked.delete(raw[7]);
                this.extraAttacks.delete(raw[7]);
                for (const [seq, target] of this.equips)
                  if (target.controller === 0 && target.sequence === raw[7]) this.equips.delete(seq);
              }
            }
            // REASON_RELEASE | REASON_COST, from the opponent's monster zone.
            if (event.prevController === 1 && event.prevLocation === MZ && (event.reason & 0x82) === 0x82 &&
                konkonCosts.has(this.source()?.code ?? 0)) this.konkonSpent = true;
            if (event.prevController === 0 && event.prevLocation === MZ) {
              const hadLock = this.princessLocks.delete(raw[7]);
              if (hadLock && event.newController === 0 && event.newLocation === MZ && !(raw[12] & 10)) {
                this.princessLocks.add(raw[11]);
              }
            }
            if (event.code === R.princess && event.prevController === 0 && event.prevLocation === HAND &&
                event.newController === 0 && event.newLocation === MZ && !(raw[12] & 10) &&
                this.chains.some(c => c.index === this.resolving && c.owner === 0 && c.card === R.princess && !c.disabled)) {
              this.princessLocks.add(raw[11]);
            }
            break;
          }
        }
      }
    }
    this.cursor = history.length;
  }

  source(): Source | undefined {
    const current = this.chains.find(c => c.index === this.resolving);
    if (current) return { code: current.card, location: current.location, description: current.description ?? 0, kind: 'activate' };
    if (this.pending) return this.pending;
    // MDPro3 can emit MSG_CHAINING before the effect asks for its cost.
    const top = this.chains.at(-1);
    if (top?.owner === 0 && !top.resolved) {
      return { code: top.card, location: top.location, description: top.description ?? 0, kind: 'activate' };
    }
  }

  activeChains() {
    return this.chains.filter(c => !c.resolved);
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly ownTurn: boolean;
  private readonly fighting: boolean;
  private readonly frame: UtilityFrame;
  private readonly enemy?: Chain;
  private readonly opponentThreat: number;

  constructor(
    private readonly state: State,
    private readonly p: Prompt,
    private readonly physical: Prompt,
    private readonly deck: RikkaDeck,
    private readonly obs: Observations,
  ) {
    this.cards = state.cards.map(c => this.detail(c, false));
    const own = this.cards.filter(c => c.controller === 0);
    const opposing = this.cards.filter(c => c.controller === 1);
    this.hand = own.filter(c => c.location === HAND);
    this.board = own.filter(c => c.location === MZ);
    this.backrow = own.filter(c => c.location === SZ);
    this.grave = own.filter(c => c.location === GY);
    this.foes = opposing.filter(c => c.location === MZ);
    this.foeBackrow = opposing.filter(c => c.location === SZ);
    this.foeGrave = opposing.filter(c => c.location === GY);
    this.ownTurn = state.turnPlayer === 0;
    this.fighting = state.phase >= BATTLE_START && state.phase <= BATTLE_END;
    this.frame = { cards: this.cards, chains: obs.activeChains(), used: obs.used, enemyUsed: obs.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
    const last = this.frame.chains.at(-1) as Chain | undefined;
    this.enemy = last?.owner === 1 && !last.disabled ? last : undefined;
    this.opponentThreat = this.enemy ? assessPublicEffect(this.enemy, this.frame).priority : 0;
  }

  private fail(reason: string): never {
    throw new Error(`RikkaPilot: opcode ${this.p.opcode}, turn ${this.state.turn}: ${reason}`);
  }

  private detail(c: Card, merge = true): Card {
    const live = merge && this.state.cards.find(x => x.code === c.code && sameSlot(x, c));
    const merged = live ? { ...live, ...c, status: live.status ?? c.status } : c;
    const facts = c.code && printed.get(c.code);
    if (!facts) return merged;
    return { ...merged, type: type(merged), race: race(merged), level: level(merged), rank: rankOf(merged),
      link: linkRating(merged), attack: attack(merged),
      defense: link(merged) ? 0 : defense(merged) };
  }

  private choices(): Choice[] {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(o => !o || !Number.isSafeInteger(o.value) || typeof o.label !== 'string')) {
      this.fail('missing or malformed native choices');
    }
    return choices;
  }

  private stock(code: number, location: number = DECK): boolean {
    const revealed = this.cards.filter(c => c.controller === 0 && c.location === location);
    if (has(revealed, code)) return true;
    if (revealed.some(c => c.code === 0) || !revealed.length) {
      if (location === EXTRA) return this.deck.extra.filter(id => id === code).length >
        this.cards.filter(c => c.controller === 0 && c.location !== EXTRA && c.code === code).length;
      const outside = this.cards.filter(c => c.controller === 0 && c.location !== DECK && c.code === code).length;
      return this.deck.main.filter(id => id === code).length > outside;
    }
    return false;
  }

  private active(code: number) {
    return [...this.board, ...this.backrow].some(c => c.code === code && face(c) && !disabled(c));
  }

  private used(code: number, index: number, location = MZ as number) {
    return this.obs.used.has(useKey(code, code * 16 + index, location));
  }

  private get princessLocked() {
    return [...this.obs.princessLocks].some(seq =>
      this.board.some(c => c.code === R.princess && c.sequence === seq && face(c)),
    );
  }

  private allows(c: Card, extra = false) {
    if ((this.obs.plantOnly || extra && this.obs.plantExtraOnly || this.princessLocked) && !plant(c)) return false;
    return !(this.obs.raikaOnly || this.obs.raikaOaths.size > 0) || !!(race(c) & RAGNARAIKA_RACES);
  }

  private linked(c: Card, anchor: Card): boolean {
    if (c.controller !== 0 || c.location !== MZ || c.sequence > 4) return false;
    const column = anchor.sequence === 5 ? 1 : anchor.sequence === 6 ? 3 : anchor.sequence;
    const marks = anchor.linkMarker ?? printed.get(anchor.code)?.[4] ?? 0;
    if (anchor.sequence > 4) {
      return !!(marks & [0x1, 0x2, 0x4][c.sequence - column + 1]);
    }
    return c.sequence === column - 1 && !!(marks & 0x8) || c.sequence === column + 1 && !!(marks & 0x20);
  }

  private get hasRikka() {
    return this.board.some(c => rikkaMonsters.has(c.code) && face(c));
  }

  private get canSubstitute() {
    return this.active(R.konkon) && !this.obs.konkonSpent && this.foes.some(face);
  }

  private get hasPlantCost() {
    return this.board.some(c => plant(c) && face(c));
  }

  private get windsCount() {
    return this.backrow.filter(c => winds.has(c.code) && face(c)).length;
  }

  private get wantsRecovery() {
    return this.state.lp[0] <= this.state.lp[1] || [R.jasmine, R.rosemary, R.sweetMarjoram, R.seraphyRosemary,
      R.magnolia, R.marjoram, R.bergamot].some(code => this.active(code));
  }

  private get strennaTarget() {
    return [R.teardrop, R.hyperyton, R.kanzashi, R.orea].some(code => this.stock(code, EXTRA) ||
      this.grave.some(c => c.code === code && !!((c.status ?? 0) & 8)));
  }

  private get sunStart() {
    return this.stock(R.dryas, EXTRA) && (this.stock(R.sowing) || has(this.hand, R.sowing));
  }

  private keep(c: Card): number {
    if (c.code === R.strenna && c.overlays?.length && this.strennaTarget) return 185;
    if (bosses.has(c.code) && !disabled(c)) return 230;
    if (c.location === HAND && handTraps.has(c.code)) return 120;
    if (disabled(c) || !c.code) return 10;
    if (c.location === MZ && rikkaMonsters.has(c.code) &&
        this.board.filter(x => face(x) && rikkaMonsters.has(x.code)).length === 1 &&
        (has(this.grave, R.princess) || has(this.hand, R.princess) || this.active(R.konkon)) &&
        (c.code !== R.petal || has(this.backrow, R.sheet))) return 138;
    if (c.code === R.petal) return c.location === MZ && this.used(R.petal, 0) ? 28 : 95;
    if (c.code === R.princess) return c.location === MZ ? 25 : 105;
    if (c.code === R.lonefire && c.location === MZ) return this.used(R.lonefire, 0) ? 35 : 100;
    if (c.code === R.dryas && has(this.hand, R.sowing) && this.stock(R.twin)) return 155;
    if (c.code === R.jasmine) return this.used(R.jasmine, 0) ? 44 : 145;
    if (c.code === R.rosemary) return 135;
    if (c.code === R.evilSeed && c.location !== MZ && !has(this.board, R.evilSeed)) return 132;
    return 40 + attack(c) / 80;
  }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    if (c.location === GY) return publicGraveRemovalValue(c, { ...this.frame, mode, targeted });
    return publicFieldRemovalValue(c, this.obs.enemyUsed, { ...this.frame, mode, targeted });
  }

  private foeSource(c: Card) {
    return !!this.enemy && c.controller === 1 && c.code === this.enemy.card &&
      c.location === this.enemy.location && c.sequence === this.enemy.sequence;
  }

  private removalWindow(c: Card, mode: RemovalMode, targeted = true) {
    return this.removal(c, mode, targeted) + (this.foeSource(c) ? this.opponentThreat / 2 : 0);
  }

  private roseWipeWorth(source: Card) {
    const gain = [...this.foes, ...this.foeBackrow].reduce((sum, c) => sum + Math.max(0, this.removal(c, 'destroy', false)), 0);
    const loss = [...this.board, ...this.backrow].filter(c => !sameSlot(c, source))
      .reduce((sum, c) => sum + this.keep(c), 0);
    return gain > loss + 85;
  }

  private brambleRevival(c: Card) {
    return c.controller === 0 && c.location === GY && plant(c) && !!(type(c) & TUNER) &&
      level(c) >= 1 && level(c) <= 4 && this.allows(c);
  }

  private get monsterChain() {
    if (!this.enemy) return false;
    const matching = this.cards.find(c => this.foeSource(c));
    if (matching && type(matching)) return !!(type(matching) & MONSTER);
    const facts = printed.get(this.enemy.card);
    if (facts) return !!(facts[0] & MONSTER);
    return this.enemy.location !== SZ;
  }

  private replacementAvailable(code: number) {
    return konkonCosts.has(code) && this.canSubstitute;
  }

  private strennaFloat(c: Card, source: number) {
    if (c.code !== R.strenna || !c.overlays?.length || !this.strennaTarget ||
        this.used(R.strenna, 1, GY) || source === R.strenna) return 0;
    return 365 + Number(!this.active(R.teardrop) && !this.active(R.hyperyton)) * 28;
  }

  private prefersKonkon(code: number) {
    const candidates = this.foes.filter(face);
    const own = Math.max(0, ...this.board.filter(c => face(c) && plant(c)).map(c => this.releaseValue(c, code, false)));
    const rival = Math.max(0, ...candidates.map(c => this.releaseValue(c, code, false)));
    return this.replacementAvailable(code) && rival > own;
  }

  private canRelease(code: number) {
    return this.hasPlantCost || this.replacementAvailable(code);
  }

  private releaseValue(c: Card, src: number, target: boolean): number {
    if (c.controller === 1) {
      const targeted = target && src === R.teardrop;
      if (!target && konkonCosts.has(src) && !face(c)) return -450;
      if (targeted && !publicMonsterTargetable(c, this.frame)) return -450;
      return 310 + this.removalWindow(c, 'send', targeted) + Number(targeted && this.blocksSafeBattle(c)) * 180;
    }
    const float = this.strennaFloat(c, src);
    if (float) return float;
    if (c.location === HAND) return 95 - this.keep(c);
    return 145 - this.keep(c);
  }

  private get productiveTribute() {
    return this.board.some(c => face(c) && plant(c) && this.releaseValue(c, R.sheet, false) >= 55);
  }

  private blocksSafeBattle(c: Card) {
    return this.ownTurn && this.state.phase === MAIN1 && this.battleTargets() !== this.foes &&
      YUBEL.has(c.code) && this.battleTargets().length === 1 && this.attackers.some(x => attack(x) > 0);
  }

  private battleTargets() {
    const pain = this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
    const forced = pain ? this.foes.filter(c => face(c) && YUBEL.has(c.code)) : [];
    return forced.length ? forced : this.foes;
  }

  private attacksLeft(c: Card): number {
    const extra = this.obs.extraAttacks.get(c.sequence);
    return Math.max(0, (extra?.code === c.code ? extra.attacks : 1) - (this.obs.attacked.get(c.sequence) ?? 0));
  }

  private get attackers() {
    return this.board.filter(c => (c.position ?? ATTACK) === ATTACK && this.attacksLeft(c) &&
      (c.code !== R.torpedo || !!c.overlays?.length));
  }

  private bloomBoost(anchor: Card): number {
    if (!link(anchor) || !plant(anchor) || !this.active(R.sunavalonBloom) ||
        this.used(R.sunavalonBloom, 0, SZ)) return 0;
    const marks = anchor.linkMarker ?? printed.get(anchor.code)?.[4] ?? 0;
    const column = anchor.sequence === 5 ? 1 : anchor.sequence === 6 ? 3 : anchor.sequence;
    return [...this.board, ...this.foes].reduce((sum, card) => {
      if (sameSlot(card, anchor) || !face(card)) return sum;
      if (this.linked(card, anchor)) return sum + attack(card);
      if (anchor.sequence >= 5 && card.controller === 1 && card.sequence < 5 &&
          (marks & ([0x40, 0x80, 0x100][4 - card.sequence - column + 1] ?? 0))) return sum + attack(card);
      if (anchor.sequence < 5 && card.sequence >= 5) {
        const extraColumn = (card.sequence === 5) === (card.controller === 0) ? 1 : 3;
        if (marks & ([0x40, 0x80, 0x100][extraColumn - column + 1] ?? 0)) return sum + attack(card);
      }
      return sum;
    }, 0);
  }

  private battleDamage(attacker: Card, defender: Card, boost = 0) {
    const defending = !!((defender.position ?? ATTACK) & 12);
    if (defending && !(plant(attacker) && this.active(R.bergamot) && this.state.lp[0] > this.state.lp[1])) return 0;
    const doubled = this.backrow.some(c => c.code === R.fortress && face(c) && !disabled(c) &&
      this.obs.equips.has(c.sequence) && sameSlot(this.obs.equips.get(c.sequence)!, attacker));
    return Math.max(0, attack(attacker) + boost - (defending ? defense(defender) : attack(defender))) * (doubled ? 2 : 1);
  }

  private get combatDamage() {
    const foes = this.battleTargets();
    if (foes !== this.foes) return 0;
    const attackers = this.attackers;
    const boost = attackers.map(c => this.bloomBoost(c));
    const memo = new Map<string, number>();
    const run = (left: number[], remaining: number, boosted: number): number => {
      const key = `${left.join(',')}:${remaining}:${boosted}`;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const [i, c] of attackers.entries()) {
        if (!left[i]) continue;
        const next = [...left];
        next[i]--;
        for (const use of boosted < 0 && boost[i] ? [-1, i] : [boosted]) {
          const bonus = use === i ? boost[i] : 0;
          const power = attack(c) + bonus;
          if (!this.obs.directLocked && (!remaining || c.direct))
            best = Math.max(best, power + run(next, remaining, use));
          for (const [j, foe] of foes.entries()) {
            if (!(remaining & 1 << j) || !face(foe) || !foe.code ||
                this.battleTarget(c, foe, bonus) <= 0 ||
                power < ((foe.position ?? ATTACK) & ATTACK ? attack(foe) : defense(foe))) continue;
            const attacks = power === attack(foe) && ((foe.position ?? ATTACK) & ATTACK)
              ? next.map((n, index) => index === i ? 0 : n) : next;
            best = Math.max(best, this.battleDamage(c, foe, bonus) + run(attacks, remaining ^ 1 << j, use));
          }
        }
      }
      memo.set(key, best);
      return best;
    };
    return run(attackers.map(c => this.attacksLeft(c)), (1 << foes.length) - 1, -1);
  }

  private get lethal() {
    return this.state.turn > 1 && this.ownTurn && this.combatDamage >= this.state.lp[1];
  }

  private normalScore(c: Card) {
    if (handTraps.has(c.code)) return -250;
    const guarded = guardNormalSummon(c.code, level(c));
    if (guarded !== undefined) return guarded;
    switch (c.code) {
      case R.loci: return this.sunStart ? 287 : this.stock(R.dryas, EXTRA) ? 92 : 12;
      case R.petal: return this.used(R.petal, 0) ? 38 : 255;
      case R.lonefire: return 242;
      case R.aromaLili: return 269;
      case R.evilSeed: return this.obs.raikaOnly ? 215 : 250;
      case R.mycel: return this.hand.length > 1 ? 161 : 42;
      case R.terrortop: return this.stock(R.taketomborg) && !this.obs.raikaOnly && !this.obs.plantOnly ? 135 : 20;
      case R.princess: return this.hasRikka ? 18 : has(this.hand, R.konkon) || this.active(R.konkon) ? 159 : 42;
      case R.twin: return has(this.grave, R.loci) && this.board.some(c => trees.has(c.code)) ? 175 : 23;
      case R.primula: return this.board.some(c => level(c) === 4 || level(c) === 6) ? 126 : 60;
      default:
        if (!this.board.length && plant(c) && this.hand.some(x => konkonCosts.has(x.code) && x.code !== c.code)) return 78;
        if (plant(c) && this.board.some(plant) && (this.stock(R.jasmine, EXTRA) || this.stock(R.sylvan, EXTRA))) return 65;
        return this.state.turn > 1 && !this.foes.length && attack(c) >= 800 ? 35 : -25;
    }
  }

  private canMakeLink(candidates: readonly Card[], rating: number) {
    // A Link Monster contributes either one material or its full rating.
    // Carry the physical count separately to enforce the 2+ recipe.
    const sums: Set<number>[] = [new Set([0])];
    for (const card of candidates) {
      for (let n = Math.min(sums.length, rating); n > 0; n--) {
        const reachable = sums[n] ?? new Set<number>();
        for (const before of sums[n - 1]) {
          reachable.add(before + 1);
          if (link(card)) reachable.add(before + linkRating(card));
        }
        sums[n] = reachable;
      }
    }
    return sums.slice(2).some(totals => totals.has(rating));
  }

  private taxed(score: number, payoff: number, ...origins: number[]) {
    if (score <= 0 || this.obs.drawLocked || !this.obs.enemyDrawTaxes.length) return score;
    const draws = origins.reduce((n, loc) => n + this.obs.enemyDrawTaxes.filter(code =>
      code === HAND_TRAPS.maxx || code === DRAW_HAND_TRAPS.purulia && loc === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (loc === DECK || loc === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (loc === GY || loc === BANISHED)).length, 0);
    const princess = [...this.hand, ...this.grave].some(x => x.code === R.princess) && this.hasRikka && this.canRelease(R.princess);
    const established = princess && this.active(R.konkon) || this.board.some(x => bosses.has(x.code) && !disabled(x) &&
      (rankOf(x) === 0 || !!x.overlays?.length)) || this.backrow.some(x => x.code === R.sheet) && this.hasPlantCost;
    return payoff < draws * (established ? 105 : 70) ? -115 : score - draws * 25;
  }

  private specialScore(c: Card) {
    const score = this.baseSpecialScore(c);
    const code = c.code;
    const payoff = [ZEUS, R.teardrop, R.hyperyton, R.benghalancer, R.dryatrentiay].some(id => id === code) ? 145 :
      code === R.strenna && [...this.hand, ...this.grave].some(x => x.code === R.princess) ? 135 :
      code === R.dryas ? 120 : 72;
    const next = code === R.dryas && this.sunStart ? [DECK, EXTRA, DECK] :
      code === R.terrortop && this.stock(R.torpedo, EXTRA) ? [HAND, EXTRA] : [];
    return this.taxed(score, payoff, c.location, ...next);
  }

  private zeusHost(c: Card) {
    if (!zeusBase(c)) return -300;
    const live = bosses.has(c.code) && !disabled(c) && !this.used(c.code, 0);
    return zeusGain(this.cards, c, x => this.keep(x)) >= (live ? 125 : 60) ?
      zeusMaterial(c) - Number(live) * 100 : -300;
  }

  private baseSpecialScore(c: Card) {
    const guard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (guard !== undefined) return guard;
    const extra = c.location === EXTRA || !!(type(c) & (LINK | XYZ | 0x40 | 0x2000));
    if (!this.allows(c, extra)) return -275;
    const duplicate = this.active(c.code);
    const spent = (code: number, effect = 0) => this.used(code, effect);
    const plantBodies = this.board.filter(x => plant(x) && face(x));
    const expendable = plantBodies.filter(x => this.keep(x) < 120);
    const spare = expendable.length;
    switch (c.code) {
      case ZEUS:
        return this.ownTurn && this.state.phase === MAIN2 && this.obs.xyzBattled &&
          this.board.some(x => this.zeusHost(x) > 0) ? 355 : -275;
      case R.dryas:
        if (!duplicate && has(this.board, R.loci) && (this.sunStart || has(this.hand, R.sowing))) return 318;
        return has(this.hand, R.sowing) && !duplicate ? 220 : -24;
      case R.jasmine:
        if (spent(R.jasmine) && !this.wantsRecovery) return -28;
        return spare >= 2 && (!duplicate || !plantBodies.some(x => this.linked(x, this.board.find(y => y.code === R.jasmine)!)))
          ? (plantBodies.length >= 3 ? 250 : 206) : -30;
      case R.sylvan:
        return !duplicate && spare >= 2 && this.deck.main.filter(id => !!((printed.get(id)?.[2] ?? 0) & PLANT)).length >= 15
          ? 187 : -26;
      case R.melias:
        return !duplicate && has(this.grave, R.loci) && expendable.some(link) &&
          this.canMakeLink(expendable, 3) ? 249 : -30;
      case R.strenna: {
        const usable = this.canRelease(R.sheet) && (this.active(R.konkon) || this.hand.some(x => konkonCosts.has(x.code)) ||
          this.backrow.some(x => x.code === R.sheet || x.code === R.tranquility));
        return !duplicate && this.strennaTarget ? (usable ? 272 : 221) : -20;
      }
      case R.teardrop: return !duplicate ? (this.foes.length ? 298 : 276) : this.foes.length && spent(R.teardrop) ? 105 : -30;
      case R.hyperyton: return !duplicate ? 274 : -30;
      case R.kanzashi:
        return !duplicate && (this.strennaTarget || this.canRelease(R.sheet)) ? 223 : -25;
      case R.benghalancer:
        return !duplicate && this.canMakeLink(expendable, 4) &&
          this.state.lp[0] > Math.max(1000, ...this.foes.map(attack)) ? 263 : -35;
      case R.orea:
        return !duplicate && (this.foes.length || this.foeBackrow.length) && spare >= 2 ? 211 : -26;
      case R.princessprite: return !duplicate && spare >= 2 && !has(this.board, R.loci) ? 183 : -30;
      case R.skeletal:
        return !duplicate && (has(this.grave, R.evilSeed) || has(this.board, R.evilSeed) || has(this.board, R.samurai)) && spare >= 1
          ? has(this.board, R.samurai) && has(this.grave, R.evilSeed) ? 284 : 244 : -28;
      case R.evilSeed:
        return this.hand.some(x => x.code !== R.evilSeed && !!(race(x) & RAGNARAIKA_RACES) && this.keep(x) < 125) ? 279 : -24;
      case R.samurai: return this.stock(R.skeletal, EXTRA) ? 309 : 226;
      case R.terrortop: return this.stock(R.taketomborg) || has(this.hand, R.taketomborg) ? 321 : 72;
      case R.taketomborg: return has(this.board, R.terrortop) && this.stock(R.torpedo, EXTRA) ? 315 : 86;
      case R.torpedo: return has(this.board, R.terrortop) && has(this.board, R.taketomborg) ? 309 : 118;
      case R.fortress:
        return this.board.some(x => x.code === R.torpedo && !x.overlays?.length) ? 308 : -32;
      case R.rosemary:
        return !duplicate && this.canMakeLink(expendable, 3) && (this.stock(R.aromaBlend) || this.hand.some(x => aroma.has(x.code)) ||
          this.backrow.some(x => winds.has(x.code)) || this.foes.length || this.foeBackrow.length) ? 252 : -26;
      case R.sweetMarjoram:
        return !duplicate && (this.windsCount || this.stock(R.humid) || this.stock(R.blessed)) ? 277 : 170;
      case R.seraphyRosemary:
        return !duplicate && (this.wantsRecovery || this.windsCount) ? 230 : 176;
      case R.brambleRose:
        if (duplicate) return -40;
        if (this.state.lp[1] <= 600) return 290;
        return this.foes.some(face) ? 231 : 180;
      case R.dryatrentiay:
        return !duplicate && (this.stock(R.sunavalonBloom) || has(this.hand, R.sunavalonBloom)) &&
          !this.active(R.benghalancer) && this.canMakeLink(expendable.filter(link), 4) ? 249 : -45;
      case R.healer: return this.wantsRecovery && this.board.some(x => trees.has(x.code)) ? 167 : -25;
      case R.thrasher:
        return this.state.turn > 1 && this.board.some(x => trees.has(x.code)) ? 187 : -70;
      case R.masquerena:
        return !duplicate && this.stock(R.littleKnight, EXTRA) && spare >= 2 && !this.obs.plantOnly ? 176 : -36;
      case R.littleKnight:
        return this.foes.length || this.foeBackrow.length ? 198 : this.state.turn === 1 ? -70 : 25;
      case R.typhon:
        return (this.foes.length >= 2 || this.foes.some(x => attack(x) >= 3000)) &&
          !this.board.some(x => bosses.has(x.code) && !spentInterruption(x)) ? 136 : -40;
      default: return -45;
    }
  }

  private handTrapScore(c: Card) {
    if (c.code !== R.ash && c.code !== R.imperm &&
        !guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.state.phase === END)) return -180;
    const early = this.state.phase <= MAIN1;
    const lastOwn = this.frame.chains.at(-1)?.owner === 0;
    switch (c.code) {
      case R.maxx:
        if (!early || lastOwn) return -55;
        return this.enemy ? 193 : this.foes.some(face) || this.obs.recentSummon?.controller === 1 ? 150 : -25;
      case R.fuwalos:
      case R.purulia:
        return !this.ownTurn && early && !lastOwn && !this.board.length && !this.backrow.length
          ? (c.code === R.fuwalos ? 178 : 154) : -40;
      case R.droll:
        return !this.ownTurn && !this.obs.ownDrawTax && (early || this.state.phase === MAIN2) ? 190 : -46;
      case R.shifter:
        return !this.ownTurn && early && !lastOwn && !this.grave.length &&
          (this.foeGrave.length > 0 || this.enemy && this.opponentThreat >= 65) ? 190 : -50;
      default:
        return standardHandTrapScore(c, this.frame, {
          stopDraw: () => !this.lethal && !this.obs.plantOnly,
          protectBoard: this.board.some(x => bosses.has(x.code)),
          preserveLightRoute: false, priorityFieldTargets: bosses, breakingBoard: this.ownTurn,
          minimumAshThreat: 44, minimumFieldThreat: 45,
        }) ?? -30;
    }
  }

  private activation(c: Card, desc: number): number {
    const score = this.baseActivation(c, desc);
    if (score <= 0 || !this.obs.enemyDrawTaxes.length) return score;
    const code = c.code, effect = effectIndex(code, desc), gy = c.location === GY, hand = c.location === HAND;
    if (code === R.snowdrop && hand)
      return this.taxed(score, this.canSubstitute ? 158 : this.active(R.teardrop) ? 48 : 118,
        HAND, ...(this.active(R.teardrop) || !this.stock(R.teardrop, EXTRA) ? [] : [EXTRA]));
    if (hand && ((code === R.princess && !this.enemy && effect !== 1) || code === R.mudan))
      return this.taxed(score, this.canSubstitute || code === R.mudan && !this.active(R.konkon) ? 135 : 65, HAND);
    if (code === R.sowing)
      return this.taxed(score, 125, DECK, ...(this.active(R.dryas) ? [EXTRA] : []));
    if (code === R.oneForOne) {
      const ids = [R.loci, R.petal, R.aromaLili, R.evilSeed];
      const origins = [...(ids.some(id => this.stock(id)) ? [DECK] : []),
        ...(this.hand.some(x => ids.some(id => id === x.code)) ? [HAND] : [])];
      return Math.max(-115, ...origins.map(loc => this.taxed(score, 105, loc)));
    }
    if ([R.lonefire, R.unexpectedDai].some(id => id === code) || code === R.jasmine && effect !== 1)
      return this.taxed(score, !this.active(R.konkon) && this.stock(R.mudan) ? 130 : 66, DECK);
    if (code === R.aromaLili && (effect === 1 || !hand && c.location === MZ))
      return this.taxed(score, !this.active(R.konkon) && !this.active(R.rosemary) ? 105 : 66, DECK);
    if (code === R.dryas && (effect === 1 || effect === 2)) return this.taxed(score, 115, EXTRA);
    if (gy && [R.petal, R.hellebore, R.benghalancer, R.samurai, R.skeletal, R.bulb, R.spore].some(id => id === code) ||
        code === R.melias && effect !== 1 || code === R.samurai)
      return this.taxed(score, code === R.petal ? 140 : 75, GY);
    if (code === R.fullArmor && !gy) return this.taxed(score, 150, EXTRA);
    return score;
  }

  private safeBenghalancerTarget(c: Card) {
    return c.controller === 1 && c.location === MZ && face(c) && !!(type(c) & 0x20) &&
      attack(c) > 0 && attack(c) < this.state.lp[0] && publicMonsterTargetable(c, this.frame);
  }

  private armorXyzValue(c: Card) {
    if (!(type(c) & XYZ) || !this.allows(c, true) || this.active(c.code)) return -100;
    const bodies = this.board.filter(x => face(x) && x.controller === 0 && x.code !== R.fortress);
    const levelBodies = bodies.filter(x => level(x) === rankOf(c));
    if (c.code === R.fortress && bodies.some(x => [3, 4].includes(rankOf(x)) && !bosses.has(x.code)))
      return this.stock(R.fullArmor) ? 232 : 175;
    if (levelBodies.filter(plant).length >= 2 && c.code === R.teardrop) return 300;
    if (c.code === R.typhon && this.foes.length && this.board.every(x => spentInterruption(x) || this.keep(x) < 135) &&
        this.foes.some(x => this.removalWindow(x, 'return', false) >= 95)) return 179;
    if (levelBodies.length < 2 || levelBodies.filter(x => this.keep(x) < 132).length < 2) return -100;
    if (c.code === R.strenna) return levelBodies.filter(plant).length >= 2 && this.strennaTarget &&
      [...this.hand, ...this.grave].some(x => x.code === R.princess) ? 221 : -100;
    if (c.code === R.hyperyton || c.code === R.kanzashi)
      return levelBodies.filter(plant).length >= 2 ? 197 : -100;
    if (c.code === R.torpedo || c.code === R.princessprite) return this.state.phase === END ? 151 : 70;
    return -100;
  }

  private armorReceiver(c: Card) {
    if (c.location !== MZ || c.controller !== 0 || !face(c) || !(type(c) & XYZ)) return -150;
    const threatened = this.enemy && (publicEffectClearsBoard(this.enemy) ||
      this.enemy.targets?.some(t => sameSlot(t, c)));
    const battler = this.obs.battle?.defender;
    const attackTarget = this.obs.battle?.attacker;
    return 50 + this.keep(c) / 2 + Number(!!threatened) * 115 +
      Number(!!battler && sameSlot(battler, c) || !!attackTarget && sameSlot(attackTarget, c)) * 105;
  }

  private armorDonor(c: Card) {
    if (c.controller !== 0 || !(type(c) & XYZ) || (c.location !== GY && (c.location !== MZ || !face(c)))) return -150;
    const reserve = c.location === GY ? 180 : 75 - this.keep(c) * 1.2;
    return reserve + attack(c) / 35 + Number(c.code === R.fortress && !disabled(c)) * 55;
  }

  private baseActivation(c: Card, desc: number): number {
    if (disabled(c) && (c.location === MZ || c.location === SZ)) return -150;
    if (c.location === SZ && c.sequence < 5 && this.obs.impermColumns.has(c.sequence)) return -160;
    if (c.location === HAND && (type(c) & 0x6) !== 0 && !(type(c) & 0x80000) && this.obs.impermColumns.size > 0 &&
        ![0, 1, 2, 3, 4].some(seq => !this.obs.impermColumns.has(seq) && !this.backrow.some(b => b.sequence === seq))) {
      return -160;
    }
    const code = c.code;
    const effect = effectIndex(code, desc);
    const mine = this.ownTurn;
    const gy = c.location === GY;
    const hand = c.location === HAND;
    if (code === ZEUS && c.location === MZ)
      return zeusReload(desc) ? 245 : zeusWipe(c, this.frame.chains, zeusGain(this.cards, c, x => this.keep(x)) >= 60) ? 365 : -160;
    const foeface = this.foes.filter(face);
    const anyFoe = this.foes.length + this.foeBackrow.length > 0;
    const threat = this.opponentThreat;
    const reply = !!this.enemy && threat >= 44;
    const generic = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: foeface.length > 0, hasFoeAnyCard: anyFoe, foeGyLength: this.foeGrave.length,
    });
    if (generic === false && !(code === R.littleKnight && effect === 1 && this.enemy && publicEffectClearsBoard(this.enemy))) return -180;
    if (handTraps.has(code)) return this.handTrapScore(c);
    switch (code) {
      // Trigger offers are supplied by the core. Plan costs and payoff before
      // accepting optional ones, especially when they can spend interaction.
      case R.petal:
        return gy ? !mine && this.state.phase === END ? 280 : -35 : 291;
      case R.mudan:
        return hand ? this.canRelease(code) && (this.productiveTribute || this.canSubstitute) ? 283 : -52 : 313;
      case R.princess:
        if (gy || hand && (this.enemy || effect === 1)) {
          return this.monsterChain && reply && this.hasRikka && this.canRelease(code) &&
            (this.productiveTribute || this.canSubstitute || threat >= 82) ? 285 + threat / 4 : -65;
        }
        return hand && mine && this.board.length < 5 &&
          (this.hasRikka || this.hand.some(x => konkonCosts.has(x.code)) || this.active(R.konkon)) ? 224 : -40;
      case R.snowdrop:
        if (hand) return this.canRelease(code) && (this.productiveTribute || this.canSubstitute) &&
          this.hand.some(x => plant(x) && x.code !== code) ? 257 + (this.canSubstitute ? 42 : 0) : -47;
        return this.board.some(target => plant(target) && face(target) &&
          this.levelSyncValue(level(target), this.board.filter(plant)) > 0) ? 233 : -55;
      case R.primula:
        return hand ? 218 : this.levelPlay(this.board.filter(plant), 2) > 0 ? 225 : -42;
      case R.cyclamen:
        return gy ? 173 : this.levelPlay(this.board.filter(x => x.code !== code && plant(x)), -2) > 0 ? 191 : -34;
      case R.erica:
        return gy ? 199 : this.fighting && this.foes.some(x => attack(x) > 0) ? 178 : -35;
      case R.hellebore:
        if (!gy) return this.monsterChain && reply && this.hasRikka ? 278 : -51;
        return this.canRelease(code) && (this.replacementAvailable(code) || this.productiveTribute) ? 206 : -41;
      case R.konkon:
        if (hand || !face(c)) return !this.active(code) && (this.hasRikka || this.foes.some(face) &&
          this.hand.some(x => konkonCosts.has(x.code))) ? 286 : this.active(code) ? -35 : 151;
        return this.hasRikka && [R.glamour, R.sheet, R.tranquility, R.flurries].some(id => this.stock(id)) ? 281 : -35;
      case R.glamour:
        return effect === 1 ? this.replacementAvailable(code) ? 337 : this.productiveTribute ? 294 : -32 : 271;
      case R.sheet: {
        const good = foeface.filter(x => (!type(x) || !!(type(x) & 0x20)) && !disabled(x) && publicMonsterTargetable(x, this.frame));
        if (effect === 1 && this.replacementAvailable(code) && good.length && foeface.length >= 2) {
          return reply || mine || this.state.phase === MAIN2 ? 307 : 174;
        }
        if (!good.length || !mine && this.state.phase === END && !reply) return -105;
        if (effect === 1 && this.productiveTribute && (good.some(x => attack(x) >= 2000) || threat >= 70)) return 267;
        if (effect === 1) return -52;
        // Sheet prevents future activations. It does not negate an existing chain link.
        return mine ? 154 : !this.enemy && good.some(x => this.removal(x, 'send') >= 75) ? 205 : -35;
      }
      case R.tranquility:
        return effect === 1 ? this.replacementAvailable(code) || this.productiveTribute &&
          this.grave.filter(plant).length >= 2 ? 243 : -35 : has(this.grave, R.petal) && this.grave.length === 1 &&
          !mine && this.state.phase !== END ? -25 : 169;
      case R.flurries:
        return c.location === SZ && face(c) ? anyFoe ? 200 : -20 :
          this.canRelease(code) && (this.hasRikka || anyFoe) ? 118 : -30;
      case R.strenna:
        if (gy || effect === 1) return this.strennaTarget ? 330 : -35;
        return c.overlays?.length === 1 && this.strennaTarget && this.hand.some(x => konkonCosts.has(x.code)) ? 82 : 235;
      case R.teardrop:
        if (effect === 1) return 195;
        return this.foes.some(x => publicMonsterTargetable(x, this.frame) && (this.blocksSafeBattle(x) || this.removal(x, 'send') >= 12))
          ? mine || reply || this.state.phase === MAIN2 ? 265 : 129 : -95;
      case R.kanzashi:
        return this.grave.length || this.foeGrave.length ? 215 : -45;
      case R.hyperyton:
        return effect === 1 ? reply ? 299 + threat / 3 : -40 :
          mine && this.grave.length > 0 && this.frame.chains.at(-1)?.owner === 0 ? 251 : -28;
      case R.unexpectedDai:
        return this.board.length === 0 && this.stock(R.loci) ? 324 : -55;
      case R.oneForOne:
        return [R.loci, R.petal, R.aromaLili, R.evilSeed].some(id => this.stock(id) || has(this.hand, id)) &&
          this.hand.some(x => !!(type(x) & MONSTER)) ? 277 : -55;
      case R.terraforming: return this.stock(R.konkon) && !has(this.hand, R.konkon) && !this.active(R.konkon) ? 266 : -35;
      case R.lonefire: return 303;
      case R.sowing:
        return this.state.lp[0] > 1000 && (this.board.some(x => trees.has(x.code)) || this.stock(R.loci)) ? 321 : -64;
      case R.dryas: return 316;
      case R.twin: return effect === 1 || gy ? this.board.some(x => this.keep(x) < 80) ? 181 : -40 : 309;
      case R.healer: return effect === 1 && this.active(R.dryas) && this.obs.used.size === 0 ? 219 : 245;
      case R.melias: {
        if (effect !== 1) return 284;
        const attacker = this.board.find(x => x.code === R.thrasher && this.linked(x, c) && this.attacksLeft(x));
        const linkedTrees = this.board.filter(x => face(x) && trees.has(x.code)).length;
        return mine && this.state.turn > 1 && attacker && linkedTrees >= 2 && this.attackScore(attacker) > 0 ? 240 : -20;
      }
      case R.thrasher: return 232;
      case R.jasmine: return effect === 1 ? 320 : 288;
      case R.sylvan:
        return effect === 1 ? this.grave.some(target => plant(target) &&
          this.levelSyncValue(level(target), this.board.filter(x => this.linked(x, c))) > 0) ? 214 : -45 : 246;
      case R.benghalancer:
        if (gy || effect === 1) return this.grave.filter(link).length >= 2 && !this.active(code) ? 245 : -40;
        return this.foes.some(x => this.safeBenghalancerTarget(x) && (this.blocksSafeBattle(x) ||
          this.removalWindow(x, 'return') >= (mine || reply ? 30 : 83))) ? 251 : -89;
      case R.dryatrentiay: return effect === 1 ? anyFoe ? 230 : -85 : 260;
      case R.sunavalonBloom:
        if (this.fighting && effect === 0) {
          const battle = this.obs.battle;
          const own = battle && this.board.find(x => sameSlot(x, battle.attacker) ||
            battle.defender && sameSlot(x, battle.defender));
          const foe = battle && this.foes.find(x => sameSlot(x, battle.attacker) ||
            battle.defender && sameSlot(x, battle.defender));
          if (!own) return -48;
          const boost = this.bloomBoost(own);
          if (!boost) return -48;
          return !foe || attack(own) + boost > ((foe.position ?? ATTACK) & ATTACK ? attack(foe) : defense(foe)) ||
            battle?.attacker.controller === 1 && attack(own) + boost >= attack(foe) ? 242 : -48;
        }
        return foeface.length && this.board.some(x => linkRating(x) >= 4 && plant(x)) ||
          mine && this.state.turn > 1 && this.board.some(x => plant(x) && link(x) && attack(x) > 0) ? 235 : -48;
      case R.spore:
        return !this.obs.once.has(code) && this.grave.some(x => x.code !== code && plant(x)) ? 199 : -35;
      case R.bulb: return !this.obs.once.has(code) ? 197 : -50;
      case R.roseGirl: return hand ? 242 : this.board.some(plant) ? 144 : -33;
      case R.roseLover: return this.hand.some(x => plant(x) && (level(x) >= 5 || x.code === R.aromaLili)) ? 232 : -31;
      case R.mycel: return effect === 0 && this.hand.length < 2 ? -50 : 214;
      case R.evilSeed: return 314;
      case R.samurai:
        return gy ? this.board.filter(x => x.sequence < 5).length < 5 && this.grave.some(x =>
          x.code !== code && level(x) > 0 && level(x) <= 4 && !!(race(x) & RAGNARAIKA_RACES) && this.allows(x)) ? 256 : -50 : 256;
      case R.skeletal: {
        if (this.obs.skeletalIncompatibleSummon) return -125;
        const open = this.board.filter(x => x.sequence < 5).length < 5;
        const blocksSpeedroids = !this.obs.raikaOnly && !this.obs.raikaOaths.size && mine &&
          ((has(this.hand, R.terrortop) && !this.board.length) ||
            has(this.board, R.terrortop) && has(this.hand, R.taketomborg)) && this.stock(R.torpedo, EXTRA);
        if (blocksSpeedroids) return -90;
        if (gy) return this.board.some(x => this.keep(x) < 105 && face(x) && (race(x) & RAGNARAIKA_RACES)) ? 257 : -50;
        return open && this.grave.some(x => raika.has(x.code) && !!(type(x) & MONSTER) && !link(x) && this.allows(x)) ? 268 : -50;
      }
      case R.bloom:
        return hand || !face(c) ? 197 : this.hand.length > 1 || this.grave.some(x => raika.has(x.code)) ||
          this.cards.some(x => x.controller === 0 && x.location === BANISHED && raika.has(x.code)) ? 251 : 173;
      case R.hunting:
        return anyFoe && (reply || mine || this.state.phase !== END) && (gy || this.board.some(x => link(x) && !!(race(x) & RAGNARAIKA_RACES)))
          ? 238 : -51;
      case R.aromaLili:
        return hand && effect !== 1 ? this.wantsRecovery && this.board.some(x => aroma.has(x.code) && attack(x) > 0) ? 222 : -43 : 305;
      case R.laurel:
        return hand ? 254 : effect !== 1 || this.deck.extra.some(id => !!((printed.get(id)?.[0] ?? 0) & 0x2000)) ? 230 : -24;
      case R.angelica: return gy || this.wantsRecovery && this.grave.some(x => aroma.has(x.code) && attack(x) > 0) ? 224 : -53;
      case R.marjoram: return hand || this.foeGrave.length > 0 ? 233 : -40;
      case R.bergamot: return 200;
      case R.aromaBlend:
        return gy ? this.stock(R.magnolia, EXTRA) ? 266 : -36 :
          this.hand.some(x => x.code !== code) && [...winds].some(id => this.stock(id) || has(this.hand, id)) ? 239 : -45;
      case R.rosemary:
        if (effect === 1) return this.hand.some(x => aroma.has(x.code)) ? 259 : -60;
        return effect === 2 ? anyFoe || this.wantsRecovery && this.productiveTribute && this.active(R.jasmine) ? 269 : -58 : 304;
      case R.magnolia: {
        if (effect === 2) return 211;
        const needed = this.windsCount;
        if (this.state.lp[0] <= 2200 || !needed) return -63;
        const foeValues = [...this.foes, ...this.foeBackrow]
          .map(x => Math.max(this.removal(x, 'banish'), this.removalWindow(x, 'banish', false)))
          .sort((a, b) => b - a);
        if (!foeValues.some(v => v > 0)) return -63;
        const foeTaken = foeValues.slice(0, needed);
        const gain = foeTaken.reduce((sum, v) => sum + v, 0);
        const forcedOwn = Math.max(0, needed - foeTaken.length);
        if (forcedOwn === 0) return gain >= 55 ? 274 : -63;
        const ownField = [...this.board, ...this.backrow]
          .map(x => ({ card: x, cost: this.keep(x) + (bosses.has(x.code) ? 80 : winds.has(x.code) ? 65 : 0) }))
          .sort((a, b) => a.cost - b.cost);
        if (ownField.length < forcedOwn) return -63;
        const ownSacrifices = ownField.slice(0, forcedOwn);
        if (ownSacrifices.some(x => bosses.has(x.card.code) || this.keep(x.card) >= 130)) return -63;
        const loss = ownSacrifices.reduce((sum, x) => sum + x.cost, 0);
        return gain - loss >= 65 ? 274 : -63;
      }
      case R.sweetMarjoram: return effect === 1 ? anyFoe ? 271 : -56 : 292;
      case R.seraphyRosemary: return foeface.length || this.foeBackrow.some(face) ? 246 : -50;
      case R.brambleRose:
        if (gy) return effect === 2 && this.board.filter(x => x.sequence < 5).length < 5 &&
          this.grave.some(x => this.brambleRevival(x)) ? 218 : -30;
        return effect === 1 && (this.state.phase === MAIN1 || this.state.phase === MAIN2) &&
          this.stock(BLACK_ROSE_DRAGON, EXTRA) && this.allows({ ...c, code: BLACK_ROSE_DRAGON, race: 0x2000 }, true) &&
          this.roseWipeWorth(c) ? 245 : -55;
      case BLACK_ROSE_DRAGON:
        return effect === 0 && this.roseWipeWorth(c) ? 245 : -55;
      case R.humid:
        if (effect === 1) return this.state.lp[0] > 2100 && [...aroma].some(id => this.stock(id)) ? 203 : -45;
        if (effect === 2) return this.wantsRecovery ? 218 : -45;
        return this.state.lp[0] > 2200 && (!mine || this.wantsRecovery) ? 105 : -38;
      case R.blessed:
        if (effect === 2) return this.state.lp[0] > 1800 && this.grave.some(x => aroma.has(x.code)) ? 219 : -50;
        if (effect === 1) return this.wantsRecovery && this.grave.some(plant) ? 215 : -45;
        if (desc && effect === 0) return this.wantsRecovery && this.hand.some(x => plant(x) && this.keep(x) < 100) ? 191 : -49;
        return this.wantsRecovery ? 111 : -42;
      case R.terrortop: return this.stock(R.taketomborg) ? 310 : -35;
      case R.taketomborg: return -65; // The frozen Aroma list has no Speedroid tuner.
      case R.torpedo: return this.state.turn === 1 || !this.lethal && this.stock(R.fortress, EXTRA) ? 304 : 66;
      case R.fortress: return this.stock(R.fullArmor) && !!c.overlays?.length ? 242 : -35;
      case R.fullArmor: {
        if (gy) {
          const donor = [...this.grave, ...this.board];
          const open = this.backrow.filter(x => x.sequence < 5).length < 5;
          return open && this.board.some(x => this.armorReceiver(x) > 0 &&
            donor.some(y => !sameSlot(x, y) && this.armorDonor(y) >= 65) &&
            (this.armorReceiver(x) >= 190 || mine && this.state.phase === MAIN1 && this.state.turn > 1 ||
              !mine && this.state.phase === END)) ? 233 : -42;
        }
        if (mine || ![...this.board, ...this.foes].some(x => face(x) && !!(type(x) & XYZ))) return -45;
        const best = Math.max(0, ...this.deck.extra.filter(id => this.stock(id, EXTRA)).map(id =>
          this.armorXyzValue(this.detail({ code: id, controller: 0, location: EXTRA, sequence: 0 }))));
        return best >= 220 || best >= 150 && (!this.enemy || this.state.phase >= MAIN2) ? 245 : -45;
      }
      case R.orea:
        return effect === 1 ? anyFoe && this.productiveTribute ? 217 : -60 : this.foes.length ? 167 : -48;
      case R.princessprite: return effect === 1 ? this.grave.some(x => x.code === R.orea) ? 155 : -44 : 216;
      case R.typhon: return anyFoe ? 268 : -81;
      case R.littleKnight:
        if (effect !== 1) return !this.lethal && ([...this.foes, ...this.foeBackrow].some(x =>
          this.removal(x, 'banish') > 0) || this.foeGrave.some(x => this.removal(x, 'banish') >= 60)) ? 228 : -67;
        return reply && (foeface.length > 0 || this.enemy?.targets?.some(x => x.controller === 0 && x.location === MZ) ||
          this.board.length >= 2 && this.enemy && publicEffectClearsBoard(this.enemy)) ? 246 : -68;
      case R.masquerena: return !mine && this.stock(R.littleKnight, EXTRA) &&
        this.allows(this.detail({ code: R.littleKnight, controller: 0, location: EXTRA, sequence: 0 }), true) &&
        (reply || this.state.phase === MAIN2 || this.foes.length >= 2) ? 243 : -66;
      case R.tactics:
        return (!this.lethal && mine) ? 275 : -45;
      case R.called: {
        const revival = calledRevivalTargetInstance(c, this.frame);
        const effTarget = calledEffectTarget(c, this.frame);
        return (revival || effTarget || this.foeGrave.some(x => this.foeSource(x) || x.code === this.enemy?.card)) && reply ? 293 :
          revival ? 293 :
          !mine && this.enemy && this.foeGrave.some(x => this.removal(x, 'banish') >= 95) ? 157 : -65;
      }
      case R.crossout:
        return this.enemy && this.stock(this.enemy.card) && reply ? 289 : -65;
      case R.book:
        return foeface.some(x => !link(x) && publicMonsterTargetable(x, this.frame)) &&
          (mine || reply || this.fighting) ? 187 : -58;
      default:
        return -90;
    }
  }

  private rankPayoff(n: number) {
    if (n === 4 && this.stock(R.strenna, EXTRA) && !this.active(R.strenna)) return 78;
    if (n === 6 && this.stock(R.kanzashi, EXTRA) && !this.active(R.kanzashi)) return 72;
    if (n === 8 && this.stock(R.teardrop, EXTRA) && !this.active(R.teardrop)) return 120;
    if (n === 9 && this.stock(R.hyperyton, EXTRA) && !this.active(R.hyperyton)) return 114;
    return 0;
  }

  private levelSyncValue(n: number, affected: readonly Card[]) {
    const payoff = this.rankPayoff(n);
    if (!payoff || !affected.some(x => level(x) > 0 && level(x) !== n)) return 0;
    const matching = this.board.filter(c => face(c) && level(c) === n);
    if (matching.length >= 2) return 0;
    return matching.length + affected.filter(x => face(x) && level(x) > 0 && level(x) !== n).length >= 2 ? payoff : 0;
  }

  private levelPlay(cards: readonly Card[], delta: number) {
    const levels = cards.filter(face).map(level).filter(n => n > 0);
    if (levels.length < 2) return 0;
    const before = (n: number) => levels.filter(x => x === n).length;
    return Math.max(0, ...levels.map(n => {
      const result = n + delta;
      return before(result) < 2 && before(result) + before(n) >= 2 ? this.rankPayoff(result) : 0;
    }));
  }

  private battleTarget(attacker: Card, foe: Card, boost = this.bloomBoost(attacker)) {
    if (this.battleTargets() !== this.foes && !YUBEL.has(foe.code)) return -5000;
    if (face(foe) && reflectors.has(foe.code) && !disabled(foe)) return -5000;
    const boosted = attack(attacker) + boost;
    const value = publicBattleAttackValue({ ...attacker, attack: boosted }, foe, this.frame);
    if (value <= 0) return value;
    if (face(foe) && (foe.position ?? ATTACK) === ATTACK && boosted === attack(foe) &&
        (bosses.has(attacker.code) || this.removal(foe, 'destroy') < 70)) return -60;
    const damage = this.battleDamage(attacker, foe, boost);
    return damage >= this.state.lp[1] ? 1000 + damage : value + damage / 100;
  }

  private attackScore(attacker: Card, permitDirect = false) {
    const targets = this.battleTargets();
    const direct = targets === this.foes && (permitDirect || !targets.length) && !this.obs.directLocked;
    const power = attack(attacker) + this.bloomBoost(attacker);
    if (direct && power > 0) return power >= this.state.lp[1] ? 1000 : 135 + power / 50;
    return Math.max(-65, ...targets.map(c => this.battleTarget(attacker, c)));
  }

  private battleLoss(attacker: Card, foe: Card) {
    if (face(foe) && reflectors.has(foe.code)) return 10000 + attack(attacker);
    if (!foe.code) return 1900 - attack(attacker);
    const defending = !!((foe.position ?? ATTACK) & 0xc);
    return Math.max(0, (defending ? defense(foe) : attack(foe)) - attack(attacker)) +
      (defending ? 0 : this.keep(attacker));
  }

  private battleEntry() {
    if (this.state.turn <= 1 || !this.ownTurn) return -50;
    if (this.lethal) return 1000;
    return this.attackers.some(c => this.attackScore(c) > 0) ? 92 : -54;
  }

  private commandScore(o: Choice) {
    const c = o.card ? this.detail(o.card) : undefined;
    if (!c) {
      switch (o.label) {
        case '进入战斗阶段': return this.battleEntry();
        case '进入主要阶段 2': return 2;
        case '结束回合': return 0;
        case '洗切手牌': return -500;
        default: return this.fail(`unexpected command without a card (${o.label})`);
      }
    }
    switch (o.label) {
      case '通常召唤': return this.normalScore(c);
      case '特殊召唤': return this.specialScore(c);
      case '发动': return this.activation(c, choiceDesc(o));
      case '攻击': return this.attackScore(c, !!c.direct);
      case '覆盖魔法／陷阱':
        if (!settable.has(c.code) || has(this.backrow, c.code)) return -40;
        if (c.code === R.imperm && !this.board.length && !this.backrow.length) return -18;
        if (c.code === R.crossout && !this.board.length && !this.backrow.length) return -12;
        if (c.code === R.hunting && !this.board.some(x => link(x) && !!(race(x) & RAGNARAIKA_RACES))) return -21;
        if (c.code === R.tranquility && !this.grave.some(x => rikkaMonsters.has(x.code))) return -18;
        if (c.code === R.sunavalonBloom && !this.board.some(x => linkRating(x) >= 4 && plant(x))) return -20;
        return 84;
      case '覆盖怪兽':
        return !this.board.length && !handTraps.has(c.code) && guardNormalSummon(c.code, level(c)) === undefined &&
          defense(c) >= 1500 ? 23 : -45;
      case '改变表示形式':
        if (!this.ownTurn) return this.fail('position change on opposing turn');
        if ((c.position ?? ATTACK) & FACE_DOWN) return this.normalScore(c) > 80 ? 148 : this.attackScore(c) > 0 ? 114 : -42;
        if (this.state.turn > 1 && this.state.phase === MAIN1 && c.position === DEFENSE && this.attackScore(c) > 0) return 95;
        return this.state.phase === MAIN2 && c.position === ATTACK && defense(c) > attack(c) && !link(c) ? 34 : -35;
      default: return this.fail(`unsupported native command ${o.label}`);
    }
  }

  private command(): Decision {
    const choices = this.choices();
    this.obs.pending = undefined;
    this.obs.selectedCode = 0;
    if (this.p.opcode === 16) {
      const forced = choices.filter(o => o.forced || o.card?.forced);
      if (this.p.forced && !forced.length && choices.some(o => !o.card)) this.fail('mandatory chain advertises a pass');
      const available = forced.length ? forced : choices;
      const best = selection(available, o => {
        if (o.label === '不连锁／继续' && !o.card && o.value === -1) return 0;
        if (!o.card || !['发动', '连锁发动'].includes(o.label)) return this.fail('invalid chain command');
        return this.activation(this.detail(o.card), choiceDesc(o));
      })[0];
      if (!best.item.card) return { answer: { value: best.item.value }, reason: '保留阻抗并继续结算' };
      if (best.score <= 0 && !this.p.forced && !forced.length) this.fail('unproductive optional chain without a pass');
      const c = best.item.card;
      this.obs.pending = { code: c.code, location: c.location, description: choiceDesc(best.item), kind: 'activate' };
      if (c.code === R.called) this.obs.calledTarget = calledRevivalTargetInstance(this.detail(c), this.frame);
      return { answer: { value: best.item.value }, reason: `连锁发动 ${c.code}（${best.score}）` };
    }

    this.obs.attacker = undefined;
    this.obs.forcedAttack = false;
    const best = selection(choices, o => this.commandScore(o))[0];
    let picked = best.item;
    let reason = picked.card ? `${picked.label} ${picked.card.code}（${best.score}）` : picked.label;
    if (best.score < 0) {
      const forced = publicRequiredAttack(choices, o => {
        const c = this.detail(o.card!);
        const targets = this.battleTargets();
        return targets.length ? -Math.min(...targets.map(x => this.battleLoss(c, x))) : attack(c);
      });
      const enter = this.p.opcode === 11 && this.ownTurn && this.state.turn > 1 &&
        choices.find(o => o.label === '进入战斗阶段');
      if (forced) {
        picked = forced;
        this.obs.forcedAttack = true;
        reason = `原核要求攻击，选择预计损失最低的攻击者 ${picked.card!.code}`;
      } else if (enter) {
        picked = enter;
        reason = '原核要求进入战斗阶段，等待实际攻击指令';
      } else {
        this.fail('no productive command or legal phase exit');
      }
    }
    if (picked.card) {
      const c = this.detail(picked.card);
      if (picked.label === '攻击') {
        this.obs.attacker = { ...c, direct: !!c.direct && this.foes.length > 0 };
      } else if (['发动', '特殊召唤', '通常召唤'].includes(picked.label)) {
        this.obs.pending = { code: c.code, location: c.location, description: choiceDesc(picked),
          kind: picked.label === '发动' ? 'activate' : 'summon',
          konkonSet: c.code === R.konkon && c.location === SZ && face(c) };
        if (picked.label === '发动' && c.code === R.called) this.obs.calledTarget = calledRevivalTargetInstance(c, this.frame);
        if (picked.label === '通常召唤') this.obs.normalUsed = true;
      }
    }
    return { answer: { value: picked.value }, reason };
  }

  private yesNo() {
    const raw = this.p.card?.description;
    const desc = this.p.description ?? (typeof raw === 'number' ? raw : 0);
    const source = this.obs.source();
    const code = resolvePromptCardCode(this.p) || descCode(desc) || source?.code || 0;
    const effect = effectIndex(code, desc);
    const card = this.p.card ? this.detail(this.p.card) : this.cards.find(c => c.controller === 0 && c.code === code);
    let yes: boolean;
    if (desc === 30) {
      const atk = this.obs.attacker;
      const live = atk && this.board.find(c => sameSlot(c, atk) && c.code === atk.code);
      yes = !!live && this.ownTurn && this.fighting && this.attackScore(live, atk.direct) > 0;
      if (!yes) this.obs.attacker = undefined;
    } else if (desc === 31) {
      const atk = this.obs.attacker ?? (this.obs.battle?.attacker.controller === 0
        ? this.board.find(c => sameSlot(c, this.obs.battle!.attacker)) : undefined) ??
        (this.p.card ? this.detail(this.p.card) : (this.attackers.length === 1 ? this.attackers[0] : undefined));
      const live = atk && this.board.find(c => sameSlot(c, atk) && c.code === atk.code);
      const painForced = this.battleTargets() !== this.foes;
      yes = !!live && this.ownTurn && this.fighting && !this.obs.directLocked && !painForced && attack(live) > 0 &&
        (!this.foes.length || attack(live) >= this.state.lp[1] || !this.foes.some(f => this.battleTarget(live, f) > 0));
    } else if (desc === R.typhon * 16 && this.p.opcode === 13) {
      yes = this.obs.pending?.kind === 'summon' && this.obs.pending.code === R.typhon;
    } else if (desc === ZEUS * 16 && this.p.opcode === 13) {
      yes = !!card && this.baseSpecialScore(card) > 0;
    } else if (desc === 98) {
      yes = source ? this.prefersKonkon(source.code) : this.canSubstitute;
      if (yes) this.obs.konkonSpent = true;
    } else if (desc === 96 && code === R.sowing) {
      yes = true;
    } else if (desc === 96 && code === R.kanzashi) {
      yes = this.productiveTribute || this.hand.some(c => plant(c) && this.keep(c) < 110);
    } else if (code === R.strenna && effect === 2) {
      yes = true;
    } else if (code === R.sylvan && effect === 3) {
      yes = this.board.length < 5;
    } else if (code === R.aromaBlend && this.p.opcode === 13) {
      yes = this.grave.filter(plant).some(c => this.keep(c) < 130);
    } else if (this.p.opcode === 12 && card) {
      yes = this.activation(card, desc) > 0;
      this.obs.pending = yes ? { code, location: card.location, description: desc, kind: 'activate' } : undefined;
      if (yes && code === R.called) this.obs.calledTarget = calledRevivalTargetInstance(card, this.frame);
      this.obs.selectedCode = 0;
    } else {
      this.fail(`unscored yes/no description ${desc} (source ${code})`);
    }
    const value = yes ? 1 : 0;
    if (this.p.choices?.length && !this.choices().some(o => o.value === value)) this.fail('missing legal yes/no response');
    return { answer: { value }, reason: `${yes ? '接受' : '放弃'}效果 ${code || desc}` };
  }

  private option(): Decision {
    const options = this.choices();
    const source = this.obs.source()?.code || this.p.code || descCode(choiceDesc(options[0]));
    const best = selection(options, o => {
      const desc = choiceDesc(o);
      const effect = effectIndex(source, desc);
      if (source === R.petal || desc === 1190 || desc === 1191) {
        const id = this.obs.selectedCode;
        const grave = id === R.princess && this.hasRikka &&
          (has(this.hand, R.princess) || this.board.filter(c => level(c) === 4).length >= 2) ||
          id === R.hellebore || id === R.erica && this.board.some(c => c.code === R.mudan);
        if (desc === 1190) return grave ? 40 : 100;
        if (desc === 1191) return grave ? 100 : 40;
      }
      switch (source) {
        case R.bloom:
          if (effect === 2) return this.hand.length >= 2 || !this.board.length ? 95 : 44;
          if (effect === 3) return this.grave.some(c => c.code === R.evilSeed && !this.used(R.evilSeed, 1)) ? 124 : 82;
          break;
        case R.tactics:
          if (effect === 0) return 91;
          if (effect === 1) return this.foes.some(c => this.removal(c, 'send') >= 85 || attack(c) >= this.state.lp[1]) ? 118 : 75;
          if (effect === 2) return this.state.turn === 1 && this.board.some(c => bosses.has(c.code)) ? 110 : 66;
          break;
        case R.orea:
          if (effect === 2) return this.ownTurn ? 91 : 65;
          if (effect === 3) return this.ownTurn ? 65 : 91;
          break;
        case R.blessed:
          if (effect === 2) return this.grave.some(c => aroma.has(c.code)) ? 106 : 53;
          if (effect === 1) return this.grave.some(c => plant(c) && c.code !== R.petal) ? 97 : 63;
          if (effect === 0) return this.hand.some(c => plant(c) && this.keep(c) < 100) ? 86 : 50;
          break;
        case R.humid:
          if (effect === 1) return this.state.lp[0] > 2100 && !this.hand.some(c => aroma.has(c.code)) ? 107 : 72;
          if (effect === 2) return this.wantsRecovery ? 98 : 53;
          break;
      }
      return -Infinity;
    })[0];
    if (best.score === -Infinity && options.length !== 1) this.fail(`unscored options for ${source}: ${options.map(choiceDesc).join(',')}`);
    return { answer: { value: best.item.value }, reason: `选择效果分支 ${choiceDesc(best.item)}（${source}）` };
  }

  private hint() {
    const hint = this.p.hint;
    if (typeof hint === 'number' || typeof hint === 'string' && /^\d+$/.test(hint)) return Number(hint);
    const phrases: [string, number][] = [
      ['攻击的对象', H.attack], ['取除的超量素材', H.detach], ['代替破坏的卡', H.replace], ['作为连接素材', H.link],
      ['作为超量素材', H.xyz], ['作为同调素材', H.synchro], ['作为融合素材', H.fusion], ['要特殊召唤', H.summon],
      ['要加入手卡', H.search], ['要返回手卡', H.bounce], ['要返回卡组', H.recycle], ['要送去墓地', H.send],
      ['要盖放', H.set], ['要放置到场上', H.place], ['要解放', H.release], ['要丢弃', H.discard],
      ['要破坏', H.destroy], ['要除外', H.banish], ['表侧表示', H.faceUp], ['要装备', H.equip],
      ['控制权', H.control], ['要无效', H.negate], ['确认', H.reveal], ['按取消可选择其他区域', H.fieldFirst],
    ];
    return phrases.find(([phrase]) => hint?.includes(phrase))?.[1] ?? 0;
  }

  private fieldSpellValue(c: Card) {
    const duplicate = has(this.hand, c.code) || has(this.backrow, c.code);
    switch (c.code) {
      case R.konkon: return duplicate ? 29 : 270;
      case R.glamour:
        return duplicate ? 58 : this.used(R.glamour, 0, SZ) || this.used(R.glamour, 1, SZ) ? 128 :
          this.canSubstitute || this.productiveTribute || !has(this.hand, R.petal) && !this.hasRikka ? 245 : 204;
      case R.sheet:
        return duplicate ? 42 : this.board.some(x => x.code === R.strenna) || this.active(R.konkon) && this.foes.length > 1
          || this.used(R.glamour, 0, SZ) || this.used(R.glamour, 1, SZ) ? 254 : 197;
      case R.tranquility:
        return duplicate ? 34 : this.grave.filter(plant).length >= 2 && this.grave.some(x => rikkaMonsters.has(x.code)) ? 196 : 103;
      case R.flurries: return duplicate ? 25 : this.foes.length && this.hasRikka ? 150 : 96;
      case R.blessed: return duplicate ? 41 : this.active(R.sweetMarjoram) || this.grave.some(x => aroma.has(x.code)) ? 234 : 206;
      case R.humid: return duplicate ? 38 : this.hand.some(x => aroma.has(x.code)) ? 195 : 223;
      default: return 80 - (duplicate ? 45 : 0);
    }
  }

  private searchValue(c: Card): number {
    if (type(c) & (SPELL | TRAP)) return this.fieldSpellValue(c);
    const held = has(this.hand, c.code);
    const onField = has(this.board, c.code);
    switch (c.code) {
      case R.petal: return held || onField ? 65 : this.obs.normalUsed ? 168 : 242;
      case R.mudan:
        return held ? 80 : this.canRelease(c.code) && !this.used(R.mudan, 0, HAND) &&
          (!this.active(R.konkon) && !has(this.hand, R.konkon) || !has(this.backrow, R.sheet)) ? 265 : 156;
      case R.princess:
        return held ? 72 : !has(this.grave, c.code) && (this.hasRikka || this.canRelease(R.mudan)) ? 236 : 126;
      case R.primula: return held || onField ? 68 : this.hand.some(x => konkonCosts.has(x.code)) || this.productiveTribute ? 220 : 123;
      case R.snowdrop:
        return held ? 64 : this.hand.some(x => plant(x) && level(x) !== 1) &&
          (this.stock(R.teardrop, EXTRA) || this.deck.extra.includes(R.hyperyton)) ? 247 : 155;
      case R.erica: return held ? 58 : has(this.grave, R.erica) ? 69 : 144;
      case R.hellebore: return held || has(this.grave, c.code) ? 64 : 161;
      case R.cyclamen: return held ? 57 : 142;
      case R.evilSeed: return held || this.used(R.evilSeed, 1) ? 70 : 234;
      case R.samurai: return held ? 53 : this.cards.some(x => x.controller === 0 && x.location === BANISHED) ? 231 : 183;
      case R.lonefire: return held ? 80 : this.obs.normalUsed ? 152 : 230;
      case R.loci: return held ? 72 : this.sunStart ? 215 : 107;
      case R.roseGirl: return held ? 60 : !this.used(R.roseGirl, 0, HAND) && this.hasPlantCost ? 224 : 155;
      case R.spore: return held || this.obs.once.has(R.spore) ? 45 : 148;
      case R.laurel:
        return held || onField ? 67 : this.state.lp[0] > this.state.lp[1] || this.active(R.rosemary) ? 247 : 182;
      case R.aromaLili: return held ? 75 : this.obs.normalUsed && !this.active(R.rosemary) ? 154 : 254;
      case R.angelica: return held ? 71 : this.wantsRecovery && this.grave.some(x => aroma.has(x.code) && attack(x) > 0) ? 225 : 155;
      case R.marjoram: return held ? 63 : 147;
      case R.bergamot: return held ? 55 : 143;
      case R.taketomborg: return held ? 40 : 246;
      default: return 92 + attack(c) / 100 - (held ? 55 : 0);
    }
  }

  private recruitValue(c: Card, code: number): number {
    if (code === R.brambleRose) {
      if (c.location === EXTRA) return c.code === BLACK_ROSE_DRAGON ? 280 : -Infinity;
      return this.brambleRevival(c) ? 190 - this.keep(c) / 4 : -Infinity;
    }
    if (c.location === EXTRA || rankOf(c) > 0 && code === R.strenna) {
      switch (c.code) {
        case R.hyperyton: return this.active(c.code) ? 110 : !this.foes.length || this.active(R.teardrop) ? 293 : 245;
        case R.teardrop: return this.active(c.code) ? 115 : this.foes.length ? 312 : 279;
        case R.kanzashi: return 225;
        case R.orea: return 178;
        case R.healer: return this.state.turn === 1 || this.wantsRecovery ? 300 : 224;
        case R.thrasher: return this.state.turn > 1 ? 252 : 155;
        case R.magnolia: return 285;
        case R.littleKnight: return 267;
        default: return this.specialScore(c);
      }
    }
    if (code === R.sowing) return c.code === R.twin && has(this.grave, R.loci) ? 340 : c.code === R.loci ? 260 : 200;
    if (code === R.twin || code === R.melias || code === R.unexpectedDai) return c.code === R.loci ? 310 : 74;
    if (code === R.aromaLili) {
      if (c.code === R.laurel && !this.used(R.laurel, 2, GY)) return 285;
      return c.code === R.marjoram ? 246 : 219;
    }
    switch (c.code) {
      case R.aromaLili: return !this.used(R.aromaLili, 1) ? 315 : 95;
      case R.lonefire: return !this.used(R.lonefire, 0) && !has(this.board, R.lonefire) ? 298 : 98;
      case R.mudan:
        return !this.used(R.mudan, 1) && (!this.active(R.konkon) || !this.hasRikka || !has(this.backrow, R.sheet)) ? 287 : 167;
      case R.petal: return !this.used(R.petal, 0) && !has(this.board, R.petal) ? 279 : 115;
      case R.evilSeed: return !this.used(R.evilSeed, 1) && !has(this.board, R.evilSeed) ? 273 : 113;
      case R.loci: return this.sunStart && !this.active(R.dryas) ? 305 : 88;
      case R.princess: return this.board.some(x => level(x) === 4) ? 235 : 151;
      case R.snowdrop: return this.board.filter(plant).length >= 2 && this.stock(R.teardrop, EXTRA) ? 235 : 165;
      case R.laurel: return this.wantsRecovery ? 250 : 181;
      case R.spore: return !this.obs.once.has(R.spore) ? 204 : 102;
      case R.roseGirl: return this.deck.extra.some(id => !!((printed.get(id)?.[0] ?? 0) & 0x2000)) ? 203 : 158;
      default: return 100 + Math.max(attack(c), defense(c)) / 28;
    }
  }

  private materialValue(c: Card, code: number, picked: readonly Card[]): number {
    if (c.controller !== 0) return -160;
    const reserve = this.keep(c);
    if (code === ZEUS) return this.zeusHost(c);
    if (code === R.dryas) return c.code === R.loci ? 390 : 112 - reserve;
    if (code === R.healer || code === R.thrasher) return c.code === R.loci ? 306 : 107 - reserve;
    if (code === R.skeletal && c.code === R.samurai) return 308;
    if (code === R.skeletal && c.code === R.evilSeed && !has(this.grave, R.evilSeed)) return 273;
    if (code === R.strenna) return 170 - reserve + (c.code === R.princess ? 113 : 0);
    if (code === R.melias && c.code === R.dryas) return 272;
    if (code === R.benghalancer && c.code === R.melias) return 299;
    if (code === R.jasmine) {
      if (c.code === R.laurel && !this.used(R.laurel, 2, GY)) return 286;
      if (c.code === R.healer) return 235;
      if (c.code === R.dryas && !has(this.hand, R.sowing)) return 225;
      // Preserve a body in a future Jasmine arrow if the other materials suffice.
      const linkedFromExtra = this.board.some(x => x.sequence >= 5 && [x.sequence === 5 ? 0 : 4, 2].includes(c.sequence));
      return 166 - reserve - (linkedFromExtra ? 54 : 0);
    }
    if (code === R.aromaBlend || code === R.magnolia) {
      const needAroma = !picked.some(x => aroma.has(x.code));
      return 172 - reserve + (needAroma && aroma.has(c.code) ? 78 : 0) +
        (c.location === GY ? 75 : 0) - (c.code === R.petal && c.location === GY ? 100 : 0);
    }
    if (code === R.littleKnight && (type(c) & (LINK | XYZ | 0x40 | 0x2000)) && !picked.some(x => type(x) & (LINK | XYZ | 0x40 | 0x2000))) {
      return 155 - reserve;
    }
    return 125 - reserve + (c.code === R.laurel && c.location === MZ ? 62 : 0);
  }

  private discardValue(c: Card) {
    if (c.code === R.roseGirl || c.code === R.roseLover || c.code === R.bulb || c.code === R.spore) return 240;
    if (c.code === R.petal && (this.hand.filter(x => x.code === R.petal).length > 1 || this.obs.normalUsed)) return 224;
    if (c.code === R.aromaBlend && this.stock(R.magnolia, EXTRA)) return 219;
    if (c.code === R.princess && this.hasRikka) return 208;
    if (c.code === R.erica || c.code === R.angelica || c.code === R.hellebore) return 199;
    return 135 - this.keep(c) + (this.hand.filter(x => x.code === c.code).length > 1 ? 68 : 0);
  }

  private detachValue(c: Card, src: number, selected: readonly Card[]) {
    const fresh = c.code === R.princess ? 260 : 133 - this.keep(c) + (plant(c) ? 17 : 0);
    if (src === R.teardrop) {
      const host = this.board.find(x => x.code === src && x.sequence === c.sequence) ??
        this.board.find(x => x.code === src);
      const plants = host?.overlays?.filter(id => !!((printed.get(id)?.[2] ?? 0) & PLANT)).length;
      if (plants === 1 && plant(c) && host!.overlays!.length > 1) return -160;
    }
    if (src === R.hyperyton) {
      const enemy = this.obs.activeChains().findLast(x => x.owner === 1 && !x.disabled);
      const known = enemy && (this.cards.find(x => x.controller === 1 && x.code === enemy.card) ??
        this.detail({ code: enemy.card, controller: 1, sequence: 0, location: enemy.location }));
      if (known && cardKind(known) && cardKind(c) !== cardKind(known)) return -220;
    }
    return fresh - selected.filter(x => cardKind(x) === cardKind(c)).length * 12;
  }

  private targetValue(c: Card, source: Source | undefined, hint: number, picked: readonly Card[], materials: boolean): number {
    const code = source?.code ?? 0;
    const effect = effectIndex(code, source?.description ?? 0);
    if (code === ZEUS && [DECK, HAND, EXTRA].some(loc => loc === c.location))
      return (c.location === HAND ? 0 : 180) - this.keep(c);
    if (materials) return this.materialValue(c, code === R.fullArmor && this.obs.armorXyzTarget ?
      this.obs.armorXyzTarget : code, picked);
    if (hint === H.detach || c.location & OVERLAY) return this.detachValue(c, code, picked);
    if (hint === H.release || hint === H.replace) return this.releaseValue(c, code, code === R.teardrop);
    if (hint === H.discard || hint === H.send && c.location === HAND) return this.discardValue(c);
    if (hint === H.search || hint === H.set || hint === H.place && code === R.aromaBlend) {
      if (code === R.dryas && c.code === R.sowing) return 330;
      if (code === R.dryatrentiay && c.code === R.sunavalonBloom) return 330;
      if (code === R.rosemary && c.code === R.aromaBlend && !has(this.hand, R.aromaBlend) &&
          !has(this.grave, R.aromaBlend) && this.stock(R.magnolia, EXTRA)) return 287;
      if (code === R.evilSeed && raika.has(c.code)) {
        const secondBody = this.hand.some(x => x.code !== c.code && this.keep(x) < 125) || picked.some(x => x.code !== c.code);
        if (c.code === R.samurai) return secondBody || this.obs.normalUsed ? 290 : 223;
        if (c.code === R.bloom) return has(this.hand, c.code) ? 61 : 274;
        if (c.code === R.hunting) return has(this.hand, c.code) ? 62 : 255;
      }
      if (code === R.glamour && effect === 1 && !this.obs.selectedCode && rikkaMonsters.has(c.code)) {
        const partner = this.deck.main.some(id => id !== c.code && printed.get(id)?.[1] === printed.get(c.code)?.[1] &&
          !!((printed.get(id)?.[2] ?? 0) & PLANT) && this.stock(id));
        return this.searchValue(c) + (partner ? 42 : 0);
      }
      return this.searchValue(c);
    }
    if (code === R.fullArmor && c.location === EXTRA) {
      const projected = this.armorXyzValue(c);
      return projected > 0 ? projected : 35 + attack(c) / 100 - Number(this.active(c.code)) * 55;
    }
    if (hint === H.summon || c.location === EXTRA) return this.recruitValue(c, code);
    if (code === R.snowdrop && effect === 1) return this.levelSyncValue(level(c), this.board.filter(plant));
    if (code === R.sylvan && effect === 1) {
      const sylvan = this.board.find(x => x.code === R.sylvan);
      return sylvan ? this.levelSyncValue(level(c), this.board.filter(x => this.linked(x, sylvan))) : this.rankPayoff(level(c));
    }
    if (code === R.primula || code === R.cyclamen) {
      const delta = code === R.primula ? 2 : -2;
      if (picked.length && level(picked[0]) !== level(c)) return -50;
      return this.rankPayoff(level(c) + delta) - this.keep(c) / 10;
    }
    if ((code === R.healer || code === R.thrasher) && trees.has(c.code)) return 80 + linkRating(c) * 50;
    if (code === R.melias && effect === 1) return c.code === R.thrasher ? 220 : 90;
    if (code === R.benghalancer && c.controller === 1) {
      return this.safeBenghalancerTarget(c) ?
        160 + this.removalWindow(c, 'return') - 125 * attack(c) / this.state.lp[0] : -1500 - attack(c);
    }
    if (code === R.konkon && c.location === DECK) return this.fieldSpellValue(c);
    if (code === R.sheet && c.controller === 1) {
      return 155 + this.removal(c, 'send') + (effect === 1 ? attack(c) / 40 :
        Math.max(0, publicNegationTargetValue(c, this.frame))) - (effect !== 1 && disabled(c) ? 210 : 0);
    }
    if (code === R.kanzashi && c.location === GY && c.controller === 1) {
      return 120 + attack(c) / 30 + this.removal(c, 'banish') / 2;
    }
    if (code === R.hyperyton && c.location === GY && c.controller === 0) {
      const hasSameKind = this.board.find(x => x.code === R.hyperyton)?.overlays?.some(id =>
        (printed.get(id)?.[0] ?? 0) & cardKind(c));
      return 180 - this.keep(c) + (hasSameKind ? 0 : 82) - (c.code === R.petal || c.code === R.princess ? 110 : 0);
    }
    if (code === R.evilSeed && c.location === HAND && hint === H.banish) {
      const recycles = c.code !== R.samurai && has(this.hand, R.samurai) && !!(race(c) & RAGNARAIKA_RACES);
      return (c.code === R.samurai ? -120 : 0) + (recycles ? 155 - this.searchValue(c) / 3 : 0) +
        this.discardValue(c);
    }
    if (code === R.samurai && c.location === BANISHED) return 150 + this.searchValue(c) / 3;
    if (code === R.skeletal && c.location === MZ) return 152 - this.keep(c);
    if (code === R.benghalancer && c.location === GY) return 175 - this.keep(c) / 2;
    if (code === R.spore && c.location === GY) {
      return 130 - this.keep(c) + (this.board.some(x => !(type(x) & TUNER) && this.stock(R.sweetMarjoram, EXTRA) &&
        level(x) + level(c) + 1 === 6) ? 110 : 0) - (c.code === R.petal || c.code === R.princess ? 90 : 0);
    }
    if (code === R.laurel && c.location === MZ && c.controller === 0) {
      return type(c) & TUNER ? -65 : this.board.some(x => !sameSlot(x, c) && !(type(x) & TUNER) &&
        [5, 6, 7].includes(level(c) + level(x))) ? 190 - this.keep(c) / 5 : 90 - this.keep(c) / 4;
    }
    if (code === R.aromaLili && c.location === MZ && c.controller === 0 || code === R.angelica && c.location === GY) {
      return 75 + attack(c) / 10;
    }
    if (code === R.blessed && c.controller === 0) {
      if (effect === 2) return this.recruitValue(c, code);
      return 150 - this.keep(c) - (c.code === R.petal || c.code === R.princess ? 95 : 0);
    }
    if (code === R.fullArmor && c.controller === 0) return hint === H.equip || c.location === GY
      ? this.armorDonor(c) : this.armorReceiver(c);
    if (c.controller === 1) {
      if (c.location === HAND) return c.code ? 75 + attack(c) / 40 : 75;
      const mode: RemovalMode = hint === H.banish || [R.magnolia, R.rosemary, R.littleKnight, R.called].some(x => x === code)
        ? 'banish' : hint === H.bounce || code === R.typhon || code === R.orea ? 'return' : hint === H.destroy ? 'destroy' : 'send';
      if (code === R.called) {
        const activeChains = this.frame.chains.at(-1)?.card === R.called && this.frame.chains.at(-1)?.owner === 0
          ? this.frame.chains.slice(0, -1)
          : this.frame.chains;
        const revival = this.obs.calledTarget ??
          calledRevivalTargetInstance({ code: R.called, controller: 0, location: SZ }, { ...this.frame, chains: activeChains });
        if (revival) {
          if (sameSlot(c, revival) && c.code === revival.code) return 520;
          if (c.code === revival.code) return 150;
        }
        if (this.obs.activeChains().some(x => x.owner === 1 && x.card === c.code)) return 380;
      }
      if (code === R.imperm || hint === H.negate || code === R.seraphyRosemary) {
        return 56 + publicNegationTargetValue(c, this.frame) + (this.foeSource(c) ? 150 : 0);
      }
      return 100 + this.removalWindow(c, mode, code !== R.typhon) + (hint === H.control ? attack(c) / 50 : 0);
    }
    if (code === R.littleKnight && effect === 1 && c.location === MZ && face(c) && this.enemy &&
        (this.enemy.targets?.some(x => sameSlot(x, c)) || publicEffectClearsBoard(this.enemy)))
      return 255 + this.keep(c) / 2;
    const guard = guardBossCostScore(c, code, x => bosses.has(x.code));
    if (guard !== undefined) return guard;
    if (c.location === GY) return hint === H.banish ? 115 - this.keep(c) : this.recruitValue(c, code);
    if (c.location === HAND || c.location === DECK) return this.searchValue(c);
    if (hint === H.banish || hint === H.destroy || hint === H.bounce) return -140 - this.keep(c);
    return 100 - this.keep(c);
  }

  private selectCards(): Decision {
    if (!Array.isArray(this.p.cards)) this.fail('missing native selection candidates');
    const cards = this.p.cards.map(c => this.detail(c));
    const picked = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    if (!count(min) || !count(max) || max < min && this.p.opcode !== 20) this.fail('invalid selection bounds');
    const source = this.obs.source() ?? (resolvePromptCardCode(this.p) || this.p.description ? {
      code: resolvePromptCardCode(this.p) || descCode(this.p.description ?? 0),
      location: this.p.card?.location ?? 0, description: this.p.description ?? 0, kind: 'activate' as const,
    } : undefined);
    const code = source?.code ?? 0;
    const hint = this.hint();
    const isAttack = this.p.opcode === 15 && !source && !!this.obs.attacker && (hint === H.attack || !hint) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.fighting, this.obs.chains.length, min, max, cards);
    if (isAttack) {
      const current = this.obs.attacker!;
      const attacker = this.board.find(c => sameSlot(c, current) && c.code === current.code);
      if (!attacker) this.fail('attack target without its native attacker');
      const best = selection(cards, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0) return { answer: { indices: [best.index] }, reason: `Battle target ${best.item.code} for ${attacker.code}` };
      if (this.p.cancelable && !this.obs.forcedAttack) return { answer: { cancel: true }, reason: `取消不利攻击 ${attacker.code}` };
      const least = selection(cards, c => -this.battleLoss(attacker, c))[0];
      return { answer: { indices: [least.index] }, reason: `原核要求攻击，选择预计损失最低的目标 ${least.item.code}` };
    }

    const pool = [...cards, ...picked];
    const inherent = source?.kind === 'summon' && source.location === EXTRA;
    const materialHint = [H.fusion, H.synchro, H.xyz, H.link].some(h => h === hint);
    const materials = this.p.opcode !== 20 && pool.length > 0 &&
      (materialHint || inherent || hint === 0 && pool.some(c => !!(type(c) & MONSTER)) &&
        isMaterialSelectionPrompt(this.p.opcode, code, pool, nonMaterialToggles, nativeMaterialEffects));
    const ranked = selection(cards, c => this.targetValue(c, source, hint, picked, materials));
    const best = ranked[0];
    if (code === ZEUS && materials && this.p.cancelable && !picked.length &&
        cards.every(c => c.location === MZ) && (!best || best.score <= 0))
      return { answer: { cancel: true }, reason: '没有值得叠放且能支付清场代价的超量怪兽' };
    if (this.p.opcode === 20) {
      const tribute = selection(cards, c => this.releaseValue(c, code, false));
      const indices = this.weightedChoices(tribute.map(o => ({ ...o, weights: [o.item.tribute ?? 1] })), 0, max, min, true);
      return { answer: { indices }, reason: `选择满足上级召唤要求的解放素材 ${indices.map(i => cards[i].code).join(',')}` };
    }
    if (this.p.opcode === 26) {
      const secondRaika = code === R.evilSeed && hint === H.search && best && best.score >= 180 &&
        picked.length < max && !has(picked, best.item.code);
      const paired = code === R.littleKnight && shouldStopPairedUnselect(picked, cards, x => bosses.has(x.code));
      if (this.p.finishable && !secondRaika &&
          (materials || !best || best.score <= 0 || picked.length >= max || paired)) {
        return { answer: { cancel: true }, reason: `完成已满足条件的选择（${code}，${picked.length} 张）` };
      }
      if (!best) this.fail('toggle has no candidate and cannot finish');
      this.obs.selectedCode = best.item.code;
      return { answer: { indices: [best.index] }, reason: `选择${materials ? '素材' : '目标'} ${best.item.code}（${code}）` };
    }
    if (hint === H.fieldFirst && this.p.cancelable && !cards.some(c => c.controller === 1)) {
      return { answer: { cancel: true }, reason: '展开原核提供的其他区域目标' };
    }
    if (cards.length < min) this.fail('too few candidates for mandatory selection');
    if (code === R.benghalancer && this.p.cancelable && cards.some(c => c.controller === 1) &&
        !cards.some(c => this.safeBenghalancerTarget(c))) return { answer: { cancel: true }, reason: '回生之铁没有安全的回手目标' };
    const useful = materials ? min : ranked.filter(o => o.score > 0).length;
    const take = Math.max(min, Math.min(max, useful));
    const indices = ranked.slice(0, take).map(o => o.index);
    this.obs.selectedCode = indices.length === 1 ? best.item.code : 0;
    if (code === R.fullArmor && !materials && best?.item.location === EXTRA && indices.length === 1)
      this.obs.armorXyzTarget = best.item.code;
    return { answer: { indices }, reason: `选择${materials ? '素材' : '目标'} ${indices.map(i => cards[i].code).join(',')}（${code}）` };
  }

  private weightedChoices(
    candidates: readonly { index: number; score: number; weights: readonly number[] }[],
    min: number, max: number, target: number, atLeast: boolean, start: readonly number[] = [0],
  ) {
    if (![min, max, target].every(count) || max < min || candidates.some(c => c.weights.some(w => !count(w)))) {
      this.fail('invalid weighted selection');
    }
    type Match = { score: number; indices: number[] };
    const seen = new Map<string, Match | null>();
    const solve = (at: number, total: number, used: number): Match | null => {
      if (used >= min && (total === target || atLeast && total >= target)) return { score: 0, indices: [] };
      if (at >= candidates.length || used >= max || !atLeast && total > target) return null;
      const key = `${at}:${total}:${used}`;
      if (seen.has(key)) return seen.get(key)!;
      const c = candidates[at];
      let best = solve(at + 1, total, used);
      for (const weight of c.weights) {
        const match = solve(at + 1, total + weight, used + 1);
        if (!match) continue;
        const score = Math.min(290, c.score) - 300 + match.score;
        if (!best || score >= best.score) best = { score, indices: [c.index, ...match.indices] };
      }
      seen.set(key, best);
      return best;
    };
    const best = start.map(total => solve(0, total, 0)).filter(r => r !== null).sort((a, b) => b.score - a.score)[0];
    if (!best) this.fail('no legal weighted selection satisfies the native total');
    return best.indices;
  }

  private selectSum(): Decision {
    const { cards, mandatory = [], target, mode } = this.p;
    if (!cards || !count(target) || mode !== 0 && mode !== 1) this.fail('invalid SELECT_SUM prompt');
    const weights = (c: Card) => {
      const value = (c.parameter ?? level(c)) >>> 0;
      if (value & 0x80000000) return [value & 0x7fffffff];
      return value >>> 16 ? [value & 0xffff, value >>> 16] : [value & 0xffff];
    };
    const start = mandatory.reduce((totals, c) => [...new Set(totals.flatMap(n => weights(c).map(w => n + w)))], [0]);
    if (mandatory.length > 0 && (mode || !this.p.min) && start.some(total => mode ? total >= target : total === target)) {
      return { answer: { indices: [] }, reason: `必选组已满足原核总和 ${target}` };
    }
    const src = this.obs.source()?.code ?? this.p.code ?? 0;
    const candidates = cards.map((c, index) => ({
      index, weights: weights(c), score: this.targetValue(this.detail(c), this.obs.source(), this.hint(), mandatory, src !== R.benghalancer),
    }));
    const min = mode ? 0 : this.p.min ?? 0;
    const max = this.p.max || cards.length;
    const indices = this.weightedChoices(candidates, min, max, target, !!mode, start);
    return { answer: { indices }, reason: `选择满足原核总和 ${target} 的卡` };
  }

  private places(): Decision {
    const places = this.p.places;
    const requested = this.p.count ?? 1;
    if (!count(requested) || !places || places.length < Math.max(1, requested)) this.fail('insufficient legal places');
    const source = this.obs.source();
    const chosen = selection(places, p => {
      if (this.p.opcode === 24) return p.controller === 1 ? 75 + (p.location === MZ ? 20 : 0) - Math.abs(p.sequence - 2) : 0;
      if (p.controller === 1) return -50;
      if (p.location === MZ && p.sequence >= 5) {
        if (source?.code === R.jasmine) {
          const anchor = this.detail({ ...p, code: R.jasmine });
          return 100 + this.board.filter(c => this.linked(c, anchor)).length * 30;
        }
        return source && (printed.get(source.code)?.[0] ?? 0) & LINK ? 120 : 0;
      }
      if (p.location === MZ) {
        const candidate = { ...p, code: 0 };
        const jasmine = this.board.some(c => c.code === R.jasmine && !this.used(R.jasmine, 0) && this.linked(candidate, c));
        const dryas = this.board.some(c => c.code === R.dryas && this.linked(candidate, c));
        const needHealer = this.stock(R.healer, EXTRA) && (has(this.hand, R.sowing) || source?.code === R.sowing || source?.code === R.twin);
        if (needHealer && dryas && source?.code !== R.dryas && source?.code !== R.healer) return 8;
        return (jasmine ? 90 : [0, 2, 4].includes(p.sequence) ? 58 : 40) - Math.abs(p.sequence - 2);
      }
      return (this.obs.impermColumns.has(p.sequence) ? -200 : 40) - Math.abs(p.sequence - 2) -
        (this.foeBackrow.some(c => c.sequence === 4 - p.sequence) ? 14 : 0);
    }).slice(0, Math.max(1, requested));
    return { answer: { indices: chosen.map(o => o.item.index ?? o.index) }, reason: '选择原核区域并预留植物连接箭头' };
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p);
    const c = this.detail(this.p.card ?? this.board.find(x => x.code === code) ??
      { code, controller: 0, location: MZ, sequence: 0 });
    const wanted = publicBattlePosition(c, this.cards, this.ownTurn && this.state.turn > 1, !this.foes.length);
    const choices = this.choices();
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => choices.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal monster position');
    return { answer: { value }, reason: `选择 ${code} 的表示形式 ${value}` };
  }

  private declarationMatches(card: Card, filters: readonly number[]): boolean {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('malformed card announcement filter');
    for (const word of filters) {
      if (!Number.isSafeInteger(word) || word < -0x80000000 || word > 0xffffffff) this.fail('invalid announcement word');
      const op = word | 0;
      if (op >= 0x40000000 && op <= 0x40000005) {
        const right = pop(), left = pop();
        if (op === 0x40000003 && !right) this.fail('invalid card announcement division');
        stack.push([(left + right) | 0, (left - right) | 0, Math.imul(left, right),
          (left / right) | 0, Number(!!left && !!right), Number(!!left || !!right)][op - 0x40000000]);
      } else if (op === 0x40000006) {
        stack.push(-pop() | 0);
      } else if (op === 0x40000007) {
        stack.push(Number(!pop()));
      } else if (op === 0x40000100) {
        stack.push(Number(card.code === pop()));
      } else if (op === 0x40000101) {
        const query = pop();
        let match = false;
        for (let packed = BigInt.asUintN(64, BigInt(card.setcode ?? 0)); packed; packed >>= 16n) {
          const set = Number(packed & 0xffffn);
          if ((set & 0xfff) === (query & 0xfff) && (set & query & 0xf000) === (query & 0xf000)) match = true;
        }
        stack.push(Number(match));
      } else if (op >= 0x40000102 && op <= 0x40000104) {
        stack.push(Number(!!([type(card), race(card), card.attribute ?? 0][op - 0x40000102] & pop())));
      } else if ((op & 0xffff0000) === 0x40000000) {
        this.fail(`unsupported announcement operator ${op}`);
      } else {
        stack.push(op);
      }
    }
    if (stack.length !== 1) this.fail('malformed card announcement filter');
    return !!stack[0] && !card.alias && !(type(card) & 0x4000);
  }

  private announceCard(): Decision {
    const source = this.obs.source();
    const code = source?.code ?? this.p.code;
    const counter = this.obs.activeChains().findLast(c => c.owner === 1 && !c.disabled && this.stock(c.card));
    if (code === R.crossout && !counter) this.fail('Crossout has no matching card in the deck');
    const offered = (this.physical.announceCards ?? []).filter(c => physicalId(c.code));
    const listed = new Set(offered.map(c => artworkCode(c.code)));
    // Some transports supply only a monster dictionary. The configured
    // main deck also supplies printed Spell/Trap IDs for Crossout.
    const candidates = [...offered, ...[...new Set(this.deck.main)].filter(id => !listed.has(id)).map(id =>
      this.detail({ code: id, controller: 0, location: DECK, sequence: 0 }))];
    const scored = selection(candidates, c => {
      const id = artworkCode(c.code);
      if (code === R.crossout || !code && counter) return id === counter?.card ? 1000 : -Infinity;
      const copies = this.deck.main.filter(x => x === id).length -
        this.cards.filter(x => x.controller === 0 && x.location !== DECK && x.code === id).length;
      return Math.max(0, copies) * 100 + this.searchValue({ ...c, code: id }) / 10;
    });
    const best = scored.find(o => o.score > -Infinity && this.declarationMatches(o.item, this.p.filters ?? []));
    if (!best) this.fail('no legal card to announce');
    return { answer: { value: best.item.code }, reason: `宣言卡片 ${artworkCode(best.item.code)}` };
  }

  run(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('native RETRY or wrong prompt owner');
    switch (this.p.opcode) {
      case 10:
      case 11:
      case 16: return this.command();
      case 12:
      case 13: return this.yesNo();
      case 14: return this.option();
      case 15:
      case 20:
      case 26: return this.selectCards();
      case 18:
      case 24: return this.places();
      case 19: return this.position();
      case 21:
      case 25: {
        const cards = this.p.cards;
        if (!cards?.length) this.fail('empty sort group');
        const ordered = selection(cards.map(c => this.detail(c)), c => {
          if (this.p.opcode === 25) return this.searchValue(c);
          // Keep the most valuable trigger earlier (lower in the chain).
          return this.activation(c, typeof c.description === 'number' ? c.description : 0);
        });
        return { answer: { indices: ordered.map(o => o.index) }, reason: '按资源价值排列原核选择' };
      }
      case 22: {
        const { cards, count: need } = this.p;
        if (!count(need) || !cards?.length || cards.some(c => !count(c.available) || c.available > 0xffff)) {
          this.fail('invalid counter prompt');
        }
        let left = need;
        const counts = cards.map(() => 0);
        for (const { index, item } of selection(cards, c => c.controller === 1 ? 100 : 80 - this.keep(c))) {
          counts[index] = Math.min(left, item.available!);
          left -= counts[index];
        }
        if (left) this.fail('insufficient counters');
        return { answer: { counts }, reason: `取除 ${need} 个指示物` };
      }
      case 23: return this.selectSum();
      case 132: {
        const value = this.choices().find(o => o.value === 2)?.value;
        if (value === undefined) this.fail('invalid rock-paper-scissors prompt');
        return { answer: { value }, reason: '猜拳选择剪刀' };
      }
      case 140:
      case 141: {
        const requested = this.p.count ?? 1;
        const choices = this.choices();
        if (!count(requested) || !requested || requested > choices.length) this.fail('invalid declaration count');
        const stat = this.p.opcode === 140 ? race : (c: Card) => c.attribute ?? 0;
        const ranked = selection(choices, o => this.foes.filter(c => face(c) && !!(stat(c) & o.value)).length * 70 -
          this.board.filter(c => !!(stat(c) & o.value)).length * 25);
        return { answer: { indices: ranked.slice(0, requested).map(o => o.index) }, reason: '按公开场面宣言种族或属性' };
      }
      case 142: return this.announceCard();
      case 143: {
        const best = selection(this.choices(), o => {
          const n = Number(o.label);
          if (!Number.isSafeInteger(n)) this.fail('invalid offered announcement number');
          if (this.obs.source()?.code === R.sylvan || this.p.code === R.sylvan) {
            return this.obs.enemyDrawTaxes.length && !this.obs.drawLocked && this.board.some(c => bosses.has(c.code)) ? -n : n;
          }
          return this.foes.filter(c => face(c) && level(c) === n).length;
        })[0];
        return { answer: { value: best.item.value }, reason: `宣言数值 ${best.item.label}` };
      }
      default: return this.fail(`unsupported opcode ${this.p.opcode}`);
    }
  }
}

export class RikkaPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: RikkaDeck;
  private readonly observations = new Observations();
  private readonly trace: Trace[] = [];

  constructor(deck: RikkaDeck) {
    if (!deck || [deck.main, deck.extra, deck.side ?? []].some(ids => !Array.isArray(ids) || !ids.every(physicalId))) {
      throw new Error('RikkaPilot: invalid deck card ID');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state?.prompt) return null;
    if (!count(state.turn) || ![0, 1].includes(state.turnPlayer) || !count(state.phase) ||
        !Array.isArray(state.cards) || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(count)) {
      throw new Error('RikkaPilot: invalid visible duel state');
    }
    const view = artworkView(state);
    const p = view.prompt!;
    if (p.opcode === 14) {
      for (const choice of p.choices ?? []) {
        if (choice.descriptionId === undefined && /^\d+$/.test(choice.label)) {
          choice.descriptionId = artworkDescription(Number(choice.label));
        }
      }
    }
    this.observations.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, p, state.prompt, this.deck, this.observations).run();
    const code = resolvePromptCardCode(p) || this.observations.pending?.code;
    this.trace.push({ turn: state.turn, opcode: p.opcode, reason: decision.reason, code });
    return decision;
  }

  status() {
    return { program: 'rikka' as const, turn: this.observations.turn, decisions: this.trace.length,
      trace: this.trace.map(entry => ({ ...entry })) };
  }
}
