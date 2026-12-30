import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P, guardBossCostScore,
  guardHandTrapPhase, guardNormalSummon, isBattleAttackTargetPrompt, parseNativeMessages,
  resolvePromptCardCode, solveSelectSum, type GuardrailCard, type GuardrailPrompt, type NativeMessage, type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectMovesFromGrave, publicEffectSpecialSummons,
  publicEffectClearsBoard, publicEffectThreatensFieldTarget, publicFieldEffectAlreadyNegated,
  publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection,
  publicSelectionDetails, PublicNamedNegation, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';

import { DRAW_HAND_TRAPS, drawHandTrapScore } from './SharedUtilityPolicy.ts';

export const RAIDRAPTOR_CARDS = {
  nightmare: 359563, // 入魔梦魇骑士
  requiem: 1621413, // 暗镇魂超量龙
  launch: 3298689, // 升阶魔法-幻影骑士团的出击
  fuzzy: 5929801, // 急袭猛禽-模糊伯劳
  nest: 8559793, // 急袭猛禽-鸟巢
  brave: 8617563, // 急袭猛禽-勇壮林鸮
  imperm: 10045474, // 无限泡影
  claw: 13486638, // 急袭猛禽-幻影爪
  glorious: 13927359, // 急袭猛禽-荣耀光辉
  ash: 14558127, // 灰流丽
  kali: 15939229, // DDD 双晓王 末法神
  rebellion: 16195942, // 暗叛逆超量龙
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  readiness: 21648584, // 急袭猛禽-战备
  maxx: 23434538, // 增殖的G
  fuwalos: DRAW_HAND_TRAPS.fuwalos,
  purulia: DRAW_HAND_TRAPS.purulia,
  nyalus: DRAW_HAND_TRAPS.nyalus,
  limit: 23516703, // 召唤限制器
  shave: 23581825, // 升阶魔法-削魂之力
  satellite: 23603403, // 急袭猛禽-卫星炮猎鹰
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  bloom: 25191307, // 急袭猛禽-花咲秃鹫
  rusty: 26692769, // 幻影骑士团 锈蚀月刃斧
  nibiru: 27204311, // 原始生命态 尼比鲁
  knight: 28781003, // 袭击队骑士
  sp: 29301450, // S：P小夜骑士
  return: 30500113, // 急袭猛禽-归来
  singing: 31314549, // 急袭猛禽-鸣啭伯劳
  boots: 36426778, // 幻影骑士团 无声靴
  wise: 36429703, // 急袭猛禽-智慧林鸮
  risingForce: 38044854, // 起翼升阶魔法-急袭猛禽之力
  dominus: 40366667, // 灵王的波动
  raidForce: 41201386, // 升阶魔法-急袭之力
  revolutionForce: 43476205, // 升阶魔法-革命之力
  pain: 46589034, // 急袭猛禽-痛苦伯劳
  vulture: 51933043, // 急袭猛禽-反派雕
  wing: 52159691, // 袭击队飞翼
  simorgh: 52843699, // 绝神鸟 斯摩夫
  vanishing: 53251824, // 急袭猛禽-驱逐伯劳
  replica: 54423935, // 急袭猛禽复制品
  skip: 58988903, // 升阶魔法-跳越之力
  dogwood: 60643553, // 儚无水木
  roost: 64049553, // 急袭猛禽-鸟窝
  arc: 64276752, // 弧叛逆超量龙
  crossout: 65681983, // 抹杀之指名者
  gust: 66994718, // 猛禽突风
  rising: 71222868, // 急袭猛禽-起翼叛逆猎鹰
  force: 73347079, // 急袭猛禽-武力林鸮
  belle: 73642296, // 屋敷童
  airRaid: 79985120, // 急袭猛禽-革命猎鹰-大空袭
  foolish: 81439173, // 愚蠢的埋葬
  revolution: 81927732, // 急袭猛禽-革命猎鹰
  cyclone: 8267140, // 宇宙旋风
  tribute: 83236601, // 急袭猛禽-进贡伯劳
  death: 86196216, // 升阶魔法-死亡双力
  ultimate: 86221741, // 急袭猛禽-究极猎鹰
  magician: 86331741, // 我我我我魔术师
  iron: 87091930, // 袭击队不破铁意
  strangle: 87321742, // 急袭猛禽-扼杀伯劳
  mace: 87609391, // 猛禽究极硬头锤
  phantomForce: 88504133, // 升阶魔法-幻影之力
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  arsenal: 96157835, // 急袭猛禽-武库猎鹰
  mimicry: 96345188, // 急袭猛禽-模拟伯劳
  veiler: 97268402, // 效果遮蒙者
  shade: 98827725, // 幻影骑士团 阴暗布面甲
  noir: 99707692, // 急袭猛禽-黑暗伯劳
  evenly: 15693423, // 颉颃胜负
  fog: 25542642, // 幻影雾剑
  cloak: 90432163, // 幻影骑士团 沾尘袍
} as const;

const C = RAIDRAPTOR_CARDS;
const XYZ = 0x800000, LINK = 0x4000000, DARK = 0x20, WINGED = 0x200;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, hand: 506, deck: 507, summon: 509,
  set: 510, material: 513, face: 514, equip: 518, detach: 519, self: 529, detachFrom: 532, link: 533, attack: 549, target: 551,
  negate: 573, operate: 574,
};

type Printed = readonly [type: number, level: number, atk: number, def: number, race: number, attr: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.nightmare]: [0x800021, 4, 950, 1950, 0x8, 0x20],
  [C.requiem]: [0x800021, 5, 3000, 2500, 0x2000, 0x20],
  [C.launch]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.fuzzy]: [0x21, 4, 500, 1500, 0x200, 0x20],
  [C.nest]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.brave]: [0x800021, 5, 2000, 2500, 0x200, 0x20],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.claw]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.glorious]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.kali]: [0x800021, 8, 3500, 3000, 0x8, 0x20],
  [C.rebellion]: [0x800021, 4, 2500, 2000, 0x2000, 0x20],
  [C.duster]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.readiness]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.maxx]: [0x21, 2, 500, 200, 0x800, 0x1],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2],
  [C.nyalus]: [0x21, 4, 100, 600, 0x2000, 0x10],
  [C.limit]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.shave]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.satellite]: [0x800021, 8, 3000, 2000, 0x200, 0x20],
  [C.called]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.droplet]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.bloom]: [0x21, 4, 300, 1900, 0x200, 0x20],
  [C.rusty]: [0x4000021, 3, 2100, 37, 0x1, 0x20],
  [C.nibiru]: [0x21, 11, 3000, 600, 0x100, 0x10],
  [C.knight]: [0x800021, 4, 2000, 0, 0x1, 0x20],
  [C.sp]: [0x4000021, 2, 1600, 40, 0x1, 0x20],
  [C.return]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.singing]: [0x21, 4, 100, 100, 0x200, 0x20],
  [C.boots]: [0x21, 3, 200, 1200, 0x1, 0x20],
  [C.wise]: [0x4000021, 2, 1400, 5, 0x200, 0x20],
  [C.risingForce]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.dominus]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.raidForce]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.revolutionForce]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.pain]: [0x21, 1, 100, 100, 0x200, 0x20],
  [C.vulture]: [0x21, 3, 700, 700, 0x200, 0x20],
  [C.wing]: [0x21, 4, 0, 2000, 0x200, 0x20],
  [C.simorgh]: [0x21, 4, 1800, 500, 0x200, 0x20],
  [C.vanishing]: [0x21, 4, 1300, 1600, 0x200, 0x20],
  [C.replica]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.skip]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.dogwood]: [0x1021, 3, 0, 1800, 0x10, 0x2],
  [C.roost]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.arc]: [0x800021, 5, 3000, 2500, 0x2000, 0x20],
  [C.crossout]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.gust]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.rising]: [0x800021, 13, 4000, 3500, 0x200, 0x20],
  [C.force]: [0x800021, 4, 100, 2000, 0x200, 0x20],
  [C.belle]: [0x1021, 3, 0, 1800, 0x10, 0x1],
  [C.airRaid]: [0x800021, 6, 2000, 3000, 0x200, 0x20],
  [C.foolish]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.revolution]: [0x800021, 6, 2000, 3000, 0x200, 0x20],
  [C.cyclone]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.tribute]: [0x21, 4, 1800, 400, 0x200, 0x20],
  [C.death]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.ultimate]: [0x800021, 10, 3500, 2000, 0x200, 0x20],
  [C.magician]: [0x800021, 4, 2000, 2000, 0x2, 0x20],
  [C.iron]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.strangle]: [0x21, 4, 1600, 1100, 0x200, 0x20],
  [C.mace]: [0x40002, 0, 0, 0, 0x0, 0x0],
  [C.phantomForce]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.typhon]: [0x800021, 12, 2900, 2900, 0x8, 0x20],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.arsenal]: [0x800021, 7, 2500, 2000, 0x200, 0x20],
  [C.mimicry]: [0x21, 4, 1100, 1900, 0x200, 0x20],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [C.shade]: [0x4, 4, 0, 300, 0x1, 0x20],
  [C.noir]: [0x21, 4, 1600, 500, 0x200, 0x20],
  [C.evenly]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.fog]: [0x20004, 0, 0, 0, 0x0, 0x0],
  [C.cloak]: [0x21, 3, 800, 1000, 0x1, 0x20],
};

export interface RaidraptorDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  race?: number;
  attribute?: number;
  linkMarker?: number;
  status?: number;
  overlays?: readonly number[];
  description?: string | number;
  direct?: boolean | number;
  forced?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  announceCards?: Card[];
  filters?: number[];
  count?: number;
  target?: number;
  mode?: number;
  hint?: string | number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: Card[];
  counts?: readonly Record<string, number>[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }
type Variant = 'meta' | 'kaliyuga' | 'phantom' | 'tournament';
type Action = 'normal' | 'special' | 'position' | 'setMonster' | 'setSpell' | 'activate' |
  'battle' | 'end' | 'shuffle' | 'attack' | 'main2' | 'pass' | 'flip';
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  negated?: boolean; activationNegated?: boolean; resolved?: boolean; targets?: PublicTarget[];
  selection?: { subjects: Card[]; rumCost?: number };
  handActivation?: boolean;
  copiedTarget?: { sequence: number; code: number };
};
type Intent = { action: Action; card: Card; desc: number };
type Route = { base: Card[]; target: number; cost: number; score: number };

const RR = new Set<number>([
  C.fuzzy, C.brave, C.bloom, C.knight, C.vulture, C.wing, C.vanishing, C.singing, C.wise, C.pain,
  C.rising, C.force, C.airRaid, C.revolution, C.tribute, C.ultimate, C.strangle, C.arsenal, C.mimicry, C.noir, C.satellite,
]);
const RUM = new Set<number>([C.launch, C.shave, C.risingForce, C.raidForce, C.revolutionForce, C.skip, C.death, C.phantomForce]);
const PK = new Set<number>([C.knight, C.wing, C.rusty, C.boots, C.cloak]);
const RUM_FAMILIES = new Set<number>([...RR, C.arc, C.rebellion, C.requiem]);
const DRAW_TAXES = [C.maxx, C.fuwalos, C.purulia, C.nyalus] as const;
const HAND_TRAPS = new Set<number>([C.ash, ...DRAW_TAXES, C.belle, C.imperm, C.droll, C.veiler, C.nibiru, C.dogwood, C.dominus]);
const SETTABLE = new Set<number>([
  C.imperm, C.shade, C.claw, C.gust, C.glorious, C.replica, C.fog, C.iron, C.return, C.readiness, C.risingForce,
  C.launch, C.phantomForce, C.revolutionForce, C.death, C.called, C.crossout, C.droplet, C.cyclone, C.dominus, C.evenly, C.limit,
]);
const BOSSES = new Set<number>([C.rising, C.ultimate, C.kali, C.requiem, C.arc, C.satellite, C.arsenal, C.nightmare, C.typhon]);
const IMMUNE = new Set<number>([C.rising, C.ultimate]);
const O = {
  brandedFusion: 44362883, // 烙印融合
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  bigWelcome: 92714517, // 拉比林斯迷宫欢迎欢迎大欢迎
  welcome: 5380979, // 拉比林斯迷宫欢迎
  lovely: 2347656, // 白银之城的拉比林斯
  nightmarePain: 65261141, // 噩梦之苦痛
  phantom: 80453041, // 于贝尔幻影
  detonator: 34909328, // 雷火沸动死旋爆震机
} as const;
const YUBEL_MONSTERS = new Set<number>([78371393, 4779091, 31764700, 90829280, O.phantom, 16960120]);
const num = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const oneOf = (code: number, ...codes: number[]) => codes.includes(code);
const face = (c: Card) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const reflects = (c: Card) => face(c) && !disabled(c) && REFLECT_DAMAGE_MONSTERS.has(c.code);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const xyz = (c: Card) => !!((c.type ?? 0) & XYZ) || (c.rank ?? 0) > 0;
const rank = (c: Card) => c.rank || ((c.type ?? 0) & XYZ ? c.level ?? 0 : 0);
const printedRank = (code: number) => PRINTED[code]?.[0] === (XYZ | 0x21) ? PRINTED[code]![1] : 0;
const isLinkSummon = (code: number) => oneOf(code, C.wise, C.rusty, C.sp);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const mats = (c: Card) => c.overlays ?? [];
const rrXyz = (c: Card) => RR.has(c.code) && xyz(c);
const same = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const PROC_COMPLETE = 0x8;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code && code > 0 ? desc % 16 : -1;
const description = (c: Choice) => c.descriptionId ??
  (typeof c.card?.description === 'number' ? c.card.description : /^\d+$/.test(c.label) ? artworkDescription(Number(c.label)) : 0);
const best = <T>(items: readonly T[], score: (x: T) => number) =>
  items.map((card, index) => ({ card, index, score: score(card) })).sort((a, b) => b.score - a.score || a.index - b.index);
const cardOf = (code: number, location: number): Card => facts({ code, location, controller: 0, sequence: 0 });

function facts(c: Card): Card {
  const print = PRINTED[c.code];
  if (!print) return c;
  const [type, level, attack, defense, race, attribute] = print;
  return { type, attack, defense, race, attribute,
    ...(type & XYZ ? { rank: level } : type & LINK ? { link: level } : { level }), ...c };
}

function action(c: Choice, op: number): Action | undefined {
  if (op === 16 || op === 13) return c.value === -1 || !c.card ? 'pass' : 'activate';
  if (c.label === '反转召唤') return 'flip';
  const menu: Action[] = op === 11 ?
    ['normal', 'special', 'position', 'setMonster', 'setSpell', 'activate', 'battle', 'end', 'shuffle'] :
    ['activate', 'attack', 'main2', 'end'];
  return menu[c.value & 0xffff];
}

function activationLocks(c: Card, index: number) {
  return {
    dark: c.code === C.bloom || c.code === C.strangle && (index === 1 || c.location === L.HAND),
    rr: c.code === C.fuzzy || c.code === C.tribute && index === 1,
    xyz: c.code === C.phantomForce,
  };
}

class Observation {
  cursor = 0;
  turn = -1;
  chain: Chain[] = [];
  solving?: Chain;
  intent?: Intent;
  hint = 0;
  hintSource = 0;
  subjects: Card[] = [];
  summonCode = 0;
  rumCost?: number;
  selectionSource = 0;
  spProtect: { turn: number; targets: Place[] } = { turn: -1, targets: [] };
  ownDrawTaxTurn = -1;
  attack?: { attacker: Place; target?: Place };
  refusedAttacks = new Set<number>();
  used = new Set<string>();
  battleDestroyed = new Set<number>();
  private improperXyz: Card[] = [];
  summoned = new Map<number, number>();
  wiseRecruits = new Map<number, number>();
  cancelledSummons = new Set<string>();
  named = new PublicNamedNegation();
  private resolvedRrOnly = false;
  private resolvedDarkOnly = false;
  xyzOnly = false;
  drawLocked = false;
  drawTaxes = new Map<number, number>();
  taxDraws = 0;
  impermColumns = new Set<number>();
  revolutionCopies = new Set<number>();
  noDirectAttack = false;
  private summonOrigins = new Map<number, {code: number; location: number}>();
  private summonBatch: number[] = [];
  private normalPending = false;
  private graveCodes = new Map<number, number>();
  copyTarget?: Card;

  private isCopyEffect(desc: number) { return effectIndex(C.rising, desc) === 1; }
  arcOnly = false;
  ultimateLock = false;
  normal = false;
  dominusHandLock = false;

  get rrOnly() { return this.resolvedRrOnly || this.pendingOath(C.fuzzy); }
  get darkOnly() { return this.resolvedDarkOnly || this.pendingOath(C.bloom); }

  private pendingOath(code: number) {
    return this.chain.some(link => link.controller === 0 && link.code === code && !link.activationNegated);
  }

  private reset() {
    this.chain = [];
    this.solving = this.intent = this.attack = undefined;
    this.clearSelection();
    this.resolvedRrOnly = this.resolvedDarkOnly = this.xyzOnly = this.drawLocked = this.arcOnly = this.noDirectAttack =
      this.ultimateLock = this.normal = false;
    this.drawTaxes.clear();
    this.taxDraws = 0;
    this.summonOrigins.clear();
    this.summonBatch = [];
    this.normalPending = false;
    this.impermColumns.clear();
    this.revolutionCopies.clear();
    this.copyTarget = undefined;
    this.refusedAttacks.clear();
    this.cancelledSummons.clear();
    this.battleDestroyed.clear();
    this.used.clear();
  }

  summonTax(origins: readonly number[], special = true) {
    if (this.drawLocked || !origins.length) return 0;
    const count = (code: number) => this.drawTaxes.get(code) ?? 0;
    const has = (...locations: number[]) => origins.some(loc => !loc || locations.includes(loc));
    return (special ? count(C.maxx) : 0) + (has(L.HAND) ? count(C.purulia) : 0) +
      (special && has(L.DECK, L.EXTRA) ? count(C.fuwalos) : 0) +
      (special && has(L.GY, L.BANISHED) ? count(C.nyalus) : 0);
  }

  clearSelection() {
    this.hint = this.hintSource = 0;
    this.subjects = [];
    this.rumCost = undefined;
    this.selectionSource = 0;
    this.summonCode = 0;
  }

  rememberRankSelection(code: number) {
    this.selectionSource = code;
    // The core can send MSG_CHAINING before paying costs or selecting targets.
    const link = this.solving ?? this.chain.at(-1);
    if (link?.controller === 0 && link.code === code)
      link.selection = { subjects: this.subjects, rumCost: this.rumCost };
  }

  isImproperXyz(c: Card) {
    return xyz(c) && (c.status !== undefined ? !(c.status & PROC_COMPLETE) :
      this.improperXyz.some(x => x.code === c.code && same(x, c)));
  }

  private moveXyz(code: number, from: Place, to: Place, fromPosition: number, toPosition: number) {
    const overlay = !!(from.location & L.OVERLAY);
    const moved = this.improperXyz.find(c => same(c, from) && (!overlay || c.position === fromPosition));
    if (moved) this.improperXyz.splice(this.improperXyz.indexOf(moved), 1);
    // Removing a card compacts the grave/banished pile or the host's overlay stack.
    for (const c of this.improperXyz) {
      if (overlay && same(c, from) && c.position !== undefined && c.position > fromPosition) c.position--;
      if (c.controller === from.controller && c.location === from.location &&
          oneOf(from.location, L.GY, L.BANISHED) && c.sequence > from.sequence) c.sequence--;
      if (from.location === L.MZ && c.location === (L.MZ | L.OVERLAY) &&
          c.controller === from.controller && c.sequence === from.sequence) {
        c.controller = to.controller;
        c.location = to.location | L.OVERLAY;
        c.sequence = to.sequence;
      }
    }
    if (!to.location || oneOf(to.location, L.EXTRA, L.DECK, L.HAND)) return;
    const fromArsenal = this.solving?.code === C.arsenal || this.solving?.code === C.airRaid;
    if (moved && (!code || moved.code === code) || from.controller === 0 && from.location === L.EXTRA && printedRank(code) &&
        (to.location !== L.MZ || fromArsenal)) {
      this.improperXyz.push({ ...to, code: code || moved!.code, position: toPosition });
    }
  }

  observe(turn: number, history?: readonly NativeMessage[]) {
    if (turn < this.turn || history && history.length < this.cursor)
      throw new Error('RaidraptorPilot: cumulative history or turn regressed');
    const pending = history?.slice(this.cursor) ?? [];
    if (pending.some(m => !m || !num(m.opcode, 1, 255) || typeof m.raw !== 'string' ||
      !/^(?:[0-9a-f]{2})+$/i.test(m.raw) || parseInt(m.raw.slice(0, 2), 16) !== m.opcode))
      throw new Error('RaidraptorPilot: malformed native message');
    if (turn !== this.turn && !pending.some(m => m.opcode === 40)) this.reset();
    const turnMessages = pending.filter(m => m.opcode === 40).length;
    let messageTurn = Math.max(0, turn - turnMessages);
    for (const m of artworkMessages(pending)) {
      const bytes = Uint8Array.from(m.raw.match(/../g)!, b => parseInt(b, 16));
      const required: Record<number, number> = { 2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 70: 17, 72: 2, 73: 2, 75: 2, 110: 9 };
      if (bytes.length === 1 && (required[m.opcode] ?? 1) > 1) continue;
      if (bytes.length < (required[m.opcode] ?? 1)) throw new Error(`RaidraptorPilot: truncated native opcode ${m.opcode}`);
      const word = (at: number) => new DataView(bytes.buffer).getUint32(at, true);
      const slot = (at: number): Place => ({ controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] });
      if (m.opcode === 2 && bytes[2] === 0) {
        if (bytes[1] === 3) this.hint = word(3);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = word(3);
      }
      if (m.opcode === 2 && bytes[1] === 11 && bytes[2] === 1 && this.solving?.controller === 1 &&
          this.solving.code === C.imperm && this.solving.location === L.SZ) {
        const column = this.solving.sequence;
        if (column < 5 && word(3) === 1 << (column + 8)) this.impermColumns.add(4 - column);
      }
      if (m.opcode === 53 && bytes.length === 10 && bytes[5] === 0 && bytes[6] === L.MZ && !(bytes[9] & P.FACE_UP))
        this.revolutionCopies.delete(bytes[7]);
      if (m.opcode === 60 && bytes[5] === 0) this.normal = this.normalPending = true;
      if (m.opcode === 61 && this.normalPending) {
        this.taxDraws += this.summonTax([L.HAND], false);
        this.normalPending = false;
      }
      if (m.opcode === 62 && bytes[5] === 0 && this.solving?.controller !== 1) {
        const origin = this.summonOrigins.get(bytes[7]);
        this.summonOrigins.delete(bytes[7]);
        this.summonBatch.push(origin && origin.code === artworkCode(word(1) & 0x7fffffff) ? origin.location : 0);
      }
      if (m.opcode === 63) {
        this.taxDraws += this.summonTax(this.summonBatch);
        this.summonBatch = [];
      }
      if (m.opcode === 74) {
        this.summonBatch = [];
        this.normalPending = false;
      }
      if (m.opcode === 62 && bytes[5] === 1) this.summoned.set(bytes[7], artworkCode(word(1) & 0x7fffffff));
      if (m.opcode === 110) this.attack = { attacker: slot(1), target: bytes[6] ? slot(5) : undefined };
      if (m.opcode === 114) this.attack = undefined;
      if (m.opcode === 83) {
        const current = this.solving ?? this.chain.at(-1);
        if (bytes.length !== 2 + 4 * bytes[1]) throw new Error('RaidraptorPilot: malformed native target list');
        if (current) {
          const targets = current.targets ?? (current.targets = []);
          for (let i = 0; i < bytes[1]; i++) {
            const next = slot(2 + i * 4);
            if (!targets.some(t => same(t, next))) targets.push(next);
          }
          if (current.controller === 0 && current.code === C.rising && this.isCopyEffect(current.desc)) {
            const target = current.targets.find(t => t.controller === 0 && t.location === L.GY);
            const code = target && (this.graveCodes.get(target.sequence) ??
              (this.copyTarget && same(this.copyTarget, target) ? this.copyTarget.code : undefined));
            if (target && code) current.copiedTarget = { sequence: target.sequence, code };
          }
        }
      }
      if (m.opcode === 50) {
        const code = artworkCode(word(1) & 0x7fffffff), from = slot(5), to = slot(9);
        if (from.controller === 0 && from.location === L.GY) {
          this.graveCodes = new Map([...this.graveCodes].flatMap(([seq, id]) =>
            seq === from.sequence ? [] : [[seq - Number(seq > from.sequence), id]]));
          for (const link of this.chain) {
            const target = link.copiedTarget;
            if (!target || link.resolved || link.negated) continue;
            if (target.sequence === from.sequence) link.copiedTarget = undefined;
            else if (target.sequence > from.sequence) target.sequence--;
          }
        }
        if (to.controller === 0 && to.location === L.GY) this.graveCodes.set(to.sequence, code);
        if (this.attack && same(from, this.attack.attacker) && !same(from, to)) this.attack = undefined;
        if (from.controller === 1 && from.location === L.MZ) this.summoned.delete(from.sequence);
        if (from.controller === 0 && from.location === L.MZ && to.location === L.GY && word(13) & 0x20)
          this.battleDestroyed.add(code);
        if (from.controller === 0 && from.location === L.MZ && this.wiseRecruits.delete(from.sequence) &&
            to.controller === 0 && to.location === L.MZ) this.wiseRecruits.set(to.sequence, code);
        if (from.controller === 0 && from.location === L.DECK && to.controller === 0 && to.location === L.MZ &&
            this.solving?.code === C.wise) this.wiseRecruits.set(to.sequence, code);
        if (from.controller === 0 && from.location === L.HAND && to.controller === 0 && to.location === L.MZ &&
            (code === C.singing || code === C.boots) && !this.solving && (word(13) & 0x800))
          this.used.add(`${code}:0:${L.HAND}`);
        if (from.controller === 0 && from.location === L.MZ) {
          this.summonOrigins.delete(from.sequence);
          if (this.revolutionCopies.delete(from.sequence) && to.controller === 0 && to.location === L.MZ && bytes[12] & P.FACE_UP)
            this.revolutionCopies.add(to.sequence);
        }
        if (to.controller === 0 && to.location === L.MZ && from.location !== L.MZ)
          this.summonOrigins.set(to.sequence, { code, location: from.location });
        this.moveXyz(code, from, to, bytes[8], bytes[12]);
        if (to.location === L.BANISHED && this.solving) this.named.observeBanish(this.solving.code, code, from.location,
          turnMessages ? messageTurn : turn);
      }
      for (const e of parseNativeMessages([m])) {
        if (e.kind === 'new_turn') { messageTurn++; this.reset(); this.spProtect = { turn: -1, targets: [] }; this.ownDrawTaxTurn = -1; }
        if (e.kind === 'chaining') {
          if ((e.controller !== 0 && e.controller !== 1) || !e.chainIndex ||
              this.chain.some(l => l.chainIndex === e.chainIndex))
            throw new Error('RaidraptorPilot: invalid native chain address');
          const selection = e.controller === 0 && this.selectionSource === e.code ?
            { subjects: this.subjects, rumCost: this.rumCost } : undefined;
          const handActivation = e.location === L.HAND ||
            this.intent?.card.code === e.code && this.intent.card.location === L.HAND;
          if (e.controller === 0 && e.code === C.rising && this.isCopyEffect(e.desc)) this.copyTarget = undefined;
          this.chain.push({ ...e, selection, handActivation });
          this.hint = this.hintSource = 0;
          if (e.controller === 0) this.used.add(`${e.code}:${effectIndex(e.code, e.desc)}:${e.location}`);
        }
        if (e.kind === 'chain_solving') {
          this.solving = this.chain.find(l => l.chainIndex === e.chainIndex);
          if (!this.solving) throw new Error('RaidraptorPilot: resolving an unknown native chain link');
          this.clearSelection();
          if (this.solving?.selection) {
            this.subjects = this.solving.selection.subjects;
            this.rumCost = this.solving.selection.rumCost;
            this.selectionSource = this.solving.code;
          }
        }
        if (e.kind === 'chain_negated') {
          const link = this.chain.find(l => l.chainIndex === e.chainIndex);
          if (!link) throw new Error('RaidraptorPilot: negating an unknown native chain link');
          link.negated = true;
          link.activationNegated = m.opcode === 75;
        }
        if (e.kind === 'chain_solved') {
          const link = this.chain.find(l => l.chainIndex === e.chainIndex);
          if (!link) throw new Error('RaidraptorPilot: completed an unknown native chain link');
          link.resolved = true;
          const locks = activationLocks(cardOf(link.code, link.location), effectIndex(link.code, link.desc));
          if (link.controller === 0) {
            this.resolvedRrOnly ||= locks.rr && (!link.negated || link.code === C.fuzzy && !link.activationNegated);
            this.resolvedDarkOnly ||= locks.dark && (!link.negated || link.code === C.bloom && !link.activationNegated);
            this.xyzOnly ||= locks.xyz && !link.negated;
            this.arcOnly ||= link.code === C.arc && !link.negated;
            this.ultimateLock ||= !link.negated && (link.desc === C.ultimate * 16 ||
              link.code === C.ultimate && link.desc === 0);
            this.dominusHandLock ||= link.code === C.dominus && link.handActivation === true && !link.negated;
          }
          if (!link.negated && link.code === C.droll) this.drawLocked = true;
          if (!link.negated && link.controller === 1 && DRAW_TAXES.some(code => code === link.code))
            this.drawTaxes.set(link.code, (this.drawTaxes.get(link.code) ?? 0) + 1);
          if (!link.negated && link.controller === 0 && DRAW_TAXES.some(code => code === link.code))
            this.ownDrawTaxTurn = turnMessages ? messageTurn : turn;
          if (!link.negated && link.controller === 0 && link.code === C.sp && effectIndex(link.code, link.desc) === 0)
            this.noDirectAttack = true;
          if (!link.negated && link.controller === 0 && link.code === C.rising && this.isCopyEffect(link.desc) &&
              (link.copiedTarget?.code ?? (link.targets ? undefined : this.copyTarget?.code)) === C.revolution)
            this.revolutionCopies.add(link.sequence);
          this.solving = undefined;
          this.clearSelection();
        }
        if (e.kind === 'chain_end') {
          this.chain = [];
          this.solving = this.intent = undefined;
          this.spProtect = { turn: -1, targets: [] };
          this.clearSelection();
        }
      }
    }
    this.turn = turn;
    if (history) this.cursor = history.length;
  }
}

class Policy {
  readonly cards: Card[];
  readonly choices: Choice[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly backrow: Card[];
  readonly grave: Card[];
  readonly foes: Card[];
  readonly monsters: Card[];
  readonly spells: Card[];
  readonly own: boolean;
  readonly main: boolean;
  readonly battle: boolean;
  readonly chains: PublicEffect[];

  constructor(readonly state: State, readonly p: Prompt, readonly obs: Observation, readonly deck: RaidraptorDeck,
    readonly variant: Variant) {
    this.cards = state.cards.map(facts);
    this.choices = p.choices ?? [];
    this.hand = this.zone(0, L.HAND);
    this.board = this.zone(0, L.MZ);
    this.backrow = this.zone(0, L.SZ);
    this.grave = this.zone(0, L.GY);
    this.monsters = this.zone(1, L.MZ);
    this.spells = this.zone(1, L.SZ);
    this.foes = [...this.monsters, ...this.spells];
    this.own = state.turnPlayer === 0;
    this.main = state.phase === MAIN1 || state.phase === MAIN2;
    this.battle = !!(state.phase & 0xf8);
    this.chains = obs.chain.filter(c => !c.resolved).map(c => ({
      card: c.code, owner: c.controller, location: c.location, sequence: c.sequence, description: c.desc,
      effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
      disabled: c.negated || obs.named.active(c.code, state.turn), targets: c.targets,
    }));
  }

  private zone(controller: number, location: number) {
    return this.cards.filter(c => c.controller === controller && c.location === location);
  }
  private get ctx() { return { ...this.state, cards: this.cards, chains: this.chains, plannedSpecialSummons: true }; }
  private get canBattle() { return this.own && this.state.turn > 1 && this.state.phase < MAIN2; }
  private get foeLink() { return this.chains.at(-1)?.owner === 1 ? this.chains.at(-1) : undefined; }
  private get kPlan() { return this.variant === 'kaliyuga' && this.extra(C.kali) && this.access(C.launch); }
  private get pPlan() { return this.variant === 'phantom' && this.extra(C.requiem) &&
    (this.access(C.launch) || this.access(C.phantomForce)); }
  private get rumReach() { return this.access(C.risingForce); }
  private hasRisingComplement(otherRank: number) {
    return this.rumReach && this.extra(C.rising) &&
      [...this.board, ...this.grave].some(c => rrXyz(c) && !this.immune(c) && rank(c) + otherRank === 13);
  }
  private get atkLink() {
    const a = this.obs.attack;
    return a && { attacker: this.cards.find(c => same(a.attacker, c)), target: a.target && this.cards.find(c => same(a.target!, c)) };
  }
  private has(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }
  private ready(code: number) { return this.has(this.hand, code) || this.has(this.backrow, code); }
  private live(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private used(code: number, index: number, loc = L.MZ as number) {
    return this.obs.used.has(`${code}:${index}:${loc}`) || this.obs.used.has(`${code}:-1:${loc}`);
  }
  private wingUnused() {
    return !this.used(C.wing, 0, L.HAND) && !this.used(C.wing, 0, L.GY);
  }
  private launchReachable() {
    return this.ready(C.launch) || this.deckLeft(C.launch) &&
      (this.live(C.rusty) && !this.used(C.rusty, -1) ||
        this.live(C.wise) && !this.used(C.wise, 1) ||
        this.has(this.grave, C.boots) && !this.used(C.boots, 1, L.GY) && !this.obs.drawLocked);
  }
  private reserveArsenal(c: Card) {
    return c.code === C.arsenal && c.location === L.MZ && this.kPlan && this.launchReachable() &&
      (mats(c).length === 0 || !this.own || mats(c).length <= (this.used(C.arsenal, 0) ? 0 : 1) + Number(this.wingUnused()));
  }
  private canFloatArsenal(c: Card) {
    return c.code === C.arsenal && !this.reserveArsenal(c) && mats(c).some(id => RR.has(id)) &&
      (this.extra(C.ultimate) && !this.live(C.ultimate) || this.extra(C.rising));
  }
  private braveCompletesRising(c: Card) {
    if (!this.rumReach || !this.extra(C.rising)) return false;
    const pool = [...this.board, ...this.grave].filter(x => rrXyz(x) && rank(x) === 4);
    return pool.length >= 2 || pool.length === 1 && mats(c).some(id => RR.has(id) && printedRank(id) === 4);
  }
  private canWaitForRequiem() {
    if (!this.pPlan || this.live(C.rebellion) || this.obs.rrOnly) return false;
    const count = this.rank4s().length;
    if (count >= 2) return true;
    if (!this.own) return count > 0 && this.hand.some(c => c.level === 4 && !HAND_TRAPS.has(c.code));
    if (this.has(this.hand, C.bloom) && !this.used(C.bloom, 0, L.HAND) && !this.used(C.bloom, 0, L.GY) &&
        this.board.filter(c => c.sequence < 5).length <= 3 && this.board.every(c => !face(c) || c.race === WINGED) &&
        this.hand.some(c => c.code !== C.bloom && RR.has(c.code) && c.level === 4 && this.legalSummon(c))) return true;
    const specials = this.hand.filter(c => c.level === 4 && this.legalSummon(c) &&
      (c.code === C.strangle && !this.used(c.code, 1, L.HAND) ||
       c.code === C.singing && !this.used(c.code, 0, L.HAND) ||
       c.code === C.wing && this.wingUnused()));
    const available = new Set(specials.map(c => c.code));
    const normal = !this.obs.normal && this.hand.some(c => c.level === 4 && !HAND_TRAPS.has(c.code) && !specials.includes(c));
    if (this.wingUnused() && this.has(this.grave, C.wing) && this.board.some(c => xyz(c) && mats(c).length)) available.add(C.wing);
    return count + available.size + Number(normal) >= 2;
  }
  private deckLeft(code: number) {
    const known = this.zone(0, L.DECK);
    if (known.every(c => c.code > 0) && known.length === (this.state.counts?.[0]?.[String(L.DECK)] ?? this.state.counts?.[0]?.deck))
      return this.has(known, code);
    const visible = this.cards.filter(c => c.controller === 0 && c.location !== L.DECK && c.location !== L.EXTRA);
    const copies = visible.filter(c => c.code === code && !(c.location & L.OVERLAY)).length +
      this.cards.flatMap(c => [...mats(c)]).filter(c => c === code).length;
    return this.has(known, code) || this.deck.main.filter(c => c === code).length > copies;
  }
  private extra(code: number) {
    const visible = this.zone(0, L.EXTRA);
    if (this.has(visible, code)) return true;
    const count = this.state.counts?.[0]?.[String(L.EXTRA)] ?? this.state.counts?.[0]?.extra;
    if (count === visible.length && visible.every(c => c.code > 0)) return false;
    return this.deck.extra.filter(c => c === code).length >
      this.cards.filter(c => c.controller === 0 && c.location !== L.EXTRA && c.code === code && !(c.location & L.OVERLAY)).length +
      this.cards.flatMap(c => [...mats(c)]).filter(c => c === code).length;
  }
  private access(code: number) { return this.ready(code) || this.deckLeft(code); }
  private detail(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private legalSummon(c: Card) {
    return (!this.obs.rrOnly || RR.has(c.code)) && (!this.obs.darkOnly || !!((c.attribute ?? 0) & DARK)) &&
      (!this.obs.xyzOnly || c.location !== L.EXTRA || xyz(c));
  }
  private immune(c: Card) {
    if (!face(c) || disabled(c)) return false;
    return IMMUNE.has(c.code);
  }
  private remove(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    if (this.immune(c)) return -1;
    const value = publicFieldRemovalValue(c, undefined, { ...this.ctx, mode, targeted, proactive: this.own });
    if (value <= 0 || !face(c)) return value;
    if (c.code === O.nightmarePain && this.monsters.some(reflects)) return value + 50;
    if (c.code === O.mirrorjade && mode === 'destroy' && !disabled(c)) return Math.max(8, value - 28);
    return value;
  }
  private negate(c: Card, link = this.foeLink, targeted = true) {
    if (this.immune(c) || disabled(c) || (targeted && !publicMonsterTargetable(c, this.ctx))) return -Infinity;
    if (link && same(c, { controller: link.owner, location: link.location, sequence: link.sequence ?? -1 }) &&
        c.code === link.card) return 180 + assessPublicEffect(link, this.ctx).priority;
    return publicNegationTargetValue(c, { ...this.ctx, targeted });
  }
  private bestRemoval(cards = this.foes, mode: RemovalMode = 'destroy', targeted = true) {
    return Math.max(0, ...cards.map(c => this.remove(c, mode, targeted)));
  }
  private removalCanWin() {
    return this.monsters.some(c => face(c) && atk(c) >= this.state.lp[1] && this.remove(c) > 0);
  }
  private hasPhantomDump() { return [...PK].some(code => this.deckLeft(code)); }
  private canPopOwnIron() {
    return this.backrow.some(c => c.code === C.iron && face(c)) && [...RUM].some(code =>
      !this.ready(code) && (this.deckLeft(code) || this.has(this.grave, code)) && this.spellValue(code, C.iron) >= 175);
  }
  private rank4s() { return this.board.filter(c => face(c) && !xyz(c) && c.level === 4); }
  private get terminal() {
    return this.board.some(c => face(c) && !disabled(c) && (IMMUNE.has(c.code) ||
      oneOf(c.code, C.requiem, C.nightmare, C.satellite, C.kali) && mats(c).length > 0));
  }
  private get pairFollowup() {
    return this.hand.some(c => this.legalSummon(c) &&
      (oneOf(c.code, C.singing, C.strangle, C.fuzzy, C.wing, C.pain) ||
        !this.obs.normal && c.level === 4 && !HAND_TRAPS.has(c.code))) ||
      this.grave.some(c => c.code === C.wing && !this.used(C.wing, 0, L.GY)) || this.ready(C.shade);
  }

  private revolutionZero(target: Card) {
    return face(target) && !this.immune(target) &&
      (this.obs.summoned.get(target.sequence) === target.code || xyz(target) || !!((target.type ?? 0) & 0x4002040));
  }

  private hasRevolution(attacker: Card) {
    return !disabled(attacker) && (attacker.code === C.revolution || attacker.code === C.rising &&
      this.obs.revolutionCopies.has(attacker.sequence));
  }

  private get hasNightmarePain() {
    return this.spells.some(c => c.code === O.nightmarePain && face(c) && !disabled(c));
  }

  private reflectsDamage(c: Card) {
    return reflects(c) || face(c) && this.hasNightmarePain && YUBEL_MONSTERS.has(c.code);
  }

  private battleValue(attacker: Card, target: Card) {
    if (this.reflectsDamage(target)) return -10000 - atk(attacker);
    const zero = this.hasRevolution(attacker) && this.revolutionZero(target);
    const t = zero ? { ...target, attack: 0, defense: 0 } : target;
    const risk = (t.position ?? 1) & 12 ? t.defense ?? 0 : atk(t);
    if (atk(attacker) < risk || atk(attacker) === risk && BOSSES.has(attacker.code)) return -5000 - risk + atk(attacker);
    return publicBattleAttackValue(attacker, t, this.ctx);
  }

  private attackValue(c: Card, direct = false) {
    if (this.obs.refusedAttacks.has(c.sequence) || this.obs.arcOnly && c.code !== C.arc) return -Infinity;
    if (direct || !this.monsters.length) return !this.obs.noDirectAttack && atk(c) ?
      65 + atk(c) / 25 + Number(atk(c) >= this.state.lp[1]) * 300 : -Infinity;
    return Math.max(-Infinity, ...this.monsters.map(x => this.battleValue(c, x)));
  }

  private get battleLethal() {
    const attackers = this.board.filter(c => ((c.position ?? 1) & P.ATTACK) &&
      (!this.obs.arcOnly || c.code === C.arc) && !this.obs.refusedAttacks.has(c.sequence));
    if (!this.monsters.length) return !this.obs.noDirectAttack && attackers.reduce((n, c) => n + atk(c), 0) >= this.state.lp[1];
    return attackers.some(c => this.monsters.some(x => ((x.position ?? 1) & P.ATTACK) && this.battleValue(c, x) > 0 &&
      atk(c) - (this.hasRevolution(c) && this.revolutionZero(x) ? 0 : atk(x)) >= this.state.lp[1]));
  }

  private ultimatePressure() {
    if (!this.canBattle) return false;
    const attackCapable = this.board.filter(c => face(c) && atk(c) > 0);
    const improvesCombat = this.monsters.some(x => face(x) && (x.position ?? 1) & P.ATTACK && !this.reflectsDamage(x) && !this.immune(x) &&
      attackCapable.some(c => {
        const before = atk(c) - atk(x), after = atk(c) - Math.max(0, atk(x) - 1000);
        return before <= 0 && after > 0 || before < this.state.lp[1] && after >= this.state.lp[1];
      }));
    if (this.obs.ultimateLock) return !this.battleLethal && improvesCombat;
    return improvesCombat || this.spells.length > 0 ||
      this.monsters.some(c => face(c) && !disabled(c) && !this.reflectsDamage(c) && !!((c.type ?? 0) & 0x20));
  }

  private satellitePressure() {
    const fight = this.atkLink;
    const attacker = fight?.attacker, target = fight?.target;
    if (!attacker) return false;
    const rrInGrave = this.grave.filter(c => RR.has(c.code) && !!((c.type ?? 0) & 1)).length;
    const drop = rrInGrave * 800;
    if (!drop) return false;
    if (attacker.controller === 0) {
      if (!target || target.controller !== 1 || !((target.position ?? 1) & P.ATTACK) || !face(target) ||
          this.immune(target) || reflects(target)) return false;
      const before = atk(attacker) - atk(target), after = atk(attacker) - Math.max(0, atk(target) - drop);
      return before <= 0 && after > 0 || before < this.state.lp[1] && after >= this.state.lp[1];
    }
    if (!face(attacker) || this.immune(attacker) || reflects(attacker)) return false;
    const guard = target ? ((target.position ?? 1) & P.DEFENSE ? target.defense ?? 0 : atk(target)) : 0;
    const before = atk(attacker) - guard, after = Math.max(0, atk(attacker) - drop) - guard;
    return !!target && before >= 0 && after < 0 || before >= this.state.lp[0] && after < this.state.lp[0];
  }

  private arcGain(c?: Card) {
    return Math.max(0, ...this.monsters.map(foe => this.battleValue({
      ...cardOf(C.arc, L.MZ), attack: (c ? atk(c) : 3000) +
        [...this.board, ...this.monsters].filter(x => face(x) && (!c || !same(x, c))).reduce((n, x) =>
          n + Math.max(0, x.baseAttack ?? PRINTED[x.code]?.[2] ?? atk(x)), 0),
    }, foe)));
  }
  private destination(code: number, source: number, base: readonly Card[] = []) {
    if (!this.legalSummon(cardOf(code, L.EXTRA)) || code === C.kali && this.own) return -Infinity;
    const duplicate = this.live(code) && !base.some(c => c.location === L.MZ && c.controller === 0 && c.code === code) ? 36 : 0;
    let score: number;
    switch (code) {
      case C.kali: score = this.kPlan && this.main ? 270 : !this.own && this.main ? 215 : -Infinity; break;
      case C.requiem: score = base.some(c => c.code === C.rebellion || mats(c).includes(C.rebellion)) ? 246 : 65; break;
      case C.rising: score = source === C.arsenal ? this.extra(C.ultimate) ? 170 : 222 : 272 + Number(this.foes.length > 0) * 25; break;
      case C.ultimate: score = source === C.arsenal ? 244 : 223; break;
      case C.satellite: score = 145 + (source === C.arsenal ? 0 : this.spells.length * 32) +
        Number(this.rumReach && this.extra(C.rising) && this.grave.some(c => rank(c) === 5 && rrXyz(c))) * 40; break;
      case C.arsenal: score = this.kPlan && this.own ? 253 : 212 + Number(this.hasRisingComplement(7)) * 45; break;
      case C.brave: score = 148 + Number(this.access(C.skip) && this.extra(C.arsenal)) * 37 + Number(this.rumReach) * 22; break;
      case C.airRaid: score = 112 + (source === C.arsenal ? 0 : Math.min(104, this.bestRemoval(this.monsters))) +
        Number(source !== C.arsenal && this.hasRisingComplement(6)) * 105 +
        Number(this.monsters.some(c => face(c) && atk(c) >= this.state.lp[1] && this.remove(c) > 0)) * 155; break;
      case C.revolution: score = 123 + Number(source !== C.arsenal && this.hasRisingComplement(6)) * 102 +
        (this.canBattle ? this.monsters.length * 29 : 0); break;
      case C.arc: score = this.canBattle && this.arcGain() > 0 ? 213 + Math.min(this.arcGain(), 140) : 124; break;
      case C.nightmare: score = this.own && this.state.turn === 1 ? 149 : 103; break;
      default: score = 95 + atk(cardOf(code, L.EXTRA)) / 100;
    }
    return score - duplicate;
  }

  private rumWindow(code: number) {
    if (oneOf(code, C.risingForce, C.launch, C.phantomForce))
      return this.main || code === C.risingForce && !this.own && this.battle;
    if (oneOf(code, C.skip, C.shave, C.raidForce)) return this.own && this.main;
    return true;
  }

  private rankGroups(pool: readonly Card[], required: readonly Card[], target: number, limit: number) {
    const groups: Card[][] = [];
    const desired = printedRank(target);
    const visit = (start: number, group: Card[], total: number) => {
      if (total === desired) {
        if (group.length >= 2 && group.some(c => c.location === L.MZ)) groups.push(group);
        return;
      }
      if (total > desired || group.length >= limit) return;
      for (let i = start; i < pool.length; i++) visit(i + 1, [...group, pool[i]], total + rank(pool[i]));
    };
    visit(0, [...required], required.reduce((n, c) => n + rank(c), 0));
    return groups;
  }

  private routes(source: number, bases?: readonly Card[], offered?: readonly number[], cost?: number, required: readonly Card[] = [],
    limit = 99, trusted = false) {
    const targets = [...new Set(offered ?? this.deck.extra.filter(c => this.extra(c)))].filter(printedRank);
    const darkFuel = this.grave.filter(c => (c.attribute ?? 0) & DARK).length;
    const pool = bases ?? (source === C.risingForce ? [...this.board, ...this.grave] :
      source === C.shave || source === C.death ? this.grave :
      source === C.revolutionForce && !this.own ? this.monsters : this.board);
    const valid = (c: Card) => xyz(c) && !this.immune(c) && face(c);
    const routes: Route[] = [];
    for (const target of targets) {
      const push = (base: Card[], fuel = 0) => {
        const distinct = new Set(base.flatMap(c => [c.code, ...mats(c)]).filter(id => RR.has(id) && printedRank(id))).size;
        const occupied = base.filter(c => c.location === L.MZ && c.controller === 0);
        const weight = occupied.reduce((n, c) => n + (source === C.risingForce && this.reserveArsenal(c) ? 160 :
          disabled(c) ? 1 : c.code === C.arsenal ? 26 :
          c.code === C.requiem ? 62 : c.code === C.satellite ? 23 : 5), 0);
        const burn = target === C.rising && distinct >= 3 ? this.monsters.reduce((n, c) =>
          n + (this.remove(c, 'destroy', false) > 0 && face(c) ? Math.max(0, c.baseAttack ?? PRINTED[c.code]?.[2] ?? atk(c)) : 0), 0) : 0;
        const score = this.destination(target, source, base) - weight - fuel * 5 +
          Number(target === C.rising) * (distinct * 7 + Math.min(50, burn / 90) + Number(burn >= this.state.lp[1]) * 210);
        const route = { base, target, cost: fuel, score };
        if (Number.isFinite(score) && (source !== C.phantomForce || this.phantomWindow(route))) routes.push(route);
      };
      if (source === C.risingForce) {
        if (RR.has(target)) for (const group of this.rankGroups(pool.filter(c => valid(c) && rrXyz(c)), required, target, limit))
          push(group);
        continue;
      }
      for (const c of pool.filter(valid)) {
        const diff = printedRank(target) - rank(c), family = RUM_FAMILIES.has(target), rr = rrXyz(c), self = c.controller === 0;
        const legal = source === C.knight ? self && c.code === C.knight && Math.abs(diff) === 1 && family :
          source === C.launch ? self && c.location === L.MZ && !!((c.attribute ?? 0) & DARK) &&
            !mats(c).length && diff === 1 && !!((PRINTED[target]?.[5] ?? 0) & DARK) &&
            !(this.own && this.kPlan && c.code === C.arsenal && !this.obs.rrOnly) :
          source === C.phantomForce ? self && c.location === L.MZ && !!((c.attribute ?? 0) & DARK) &&
            family && diff > 0 && (cost !== undefined ? diff === cost : diff <= darkFuel) :
          source === C.skip ? self && rr && diff === 2 && RR.has(target) :
          source === C.shave ? self && rr && c.location === L.GY && (trusted || !this.obs.isImproperXyz(c)) && diff === 2 :
          source === C.death ? self && rr && c.location === L.GY && (trusted || !this.obs.isImproperXyz(c)) &&
            (trusted || this.obs.battleDestroyed.has(c.code)) && printedRank(target) === 2 * rank(c) :
          source === C.raidForce ? self && c.location === L.MZ && diff === 1 && RR.has(target) :
          source === C.revolutionForce && c.location === L.MZ && diff === 1 && RR.has(target) &&
            (this.own ? self && rr : !self && !mats(c).length);
        if (legal) push([c], source === C.phantomForce ? diff : 0);
      }
    }
    return routes.sort((a, b) => {
      if (source === C.risingForce && (a.target === C.rising) !== (b.target === C.rising))
        return a.target === C.rising ? -1 : 1;
      return b.score - a.score;
    });
  }

  private phantomWindow(route: Route) {
    const removal = route.target === C.airRaid && this.bestRemoval(this.monsters) > 0;
    const backrow = route.target === C.satellite && this.bestRemoval(this.spells, 'destroy', false) > 0;
    if (this.canWaitForRequiem() && route.target !== C.rising && !(removal && this.removalCanWin()) &&
        !(backrow && this.spells.length >= 3)) return false;
    return this.own || oneOf(route.target, C.requiem, C.rising) || removal || backrow;
  }

  private risingWindow(route: Route, foe: PublicEffect | undefined, saving: boolean) {
    const threatened = !!foe && (foe.targets?.some(t => route.base.some(c => same(c, t))) ||
      (publicEffectClearsBoard(foe) || foe.card === O.mirrorjade && foe.location === L.MZ) &&
        route.base.some(c => c.location === L.MZ));
    if (route.target !== C.rising) {
      if (this.state.turn === 1 || !this.foes.length) return false;
      const hasR13 = this.extra(C.rising);
      if (route.target === C.satellite) {
        const clearsBackrow = this.spells.length >= 2 || this.spells.some(c => c.code === O.nightmarePain && face(c));
        return clearsBackrow && (!hasR13 || (threatened || saving) && this.canBattle);
      }
      return !hasR13 && route.target === C.ultimate && (this.canBattle || threatened || saving);
    }
    if (route.base.some(c => this.reserveArsenal(c)) && route.score < 350 && !threatened && !saving) return false;
    if (this.own) return true;
    return this.foes.length > 0 && (!this.main || threatened || !!foe &&
      (this.foes.length >= 2 || publicEffectThreatensFieldTarget(foe)) ||
      this.foes.length >= 3 || this.state.phase === MAIN2) || saving;
  }

  private spellValue(code: number, source: number) {
    const route = RUM.has(code) ? this.routes(code)[0] : undefined;
    if (code === C.launch) {
      const host = this.board.some(c => c.code === (this.kPlan ? C.arsenal : C.rebellion));
      if (this.kPlan && (host || this.extra(C.arsenal) && this.access(C.skip) &&
          (this.live(C.brave) || this.extra(C.brave)))) return host ? 345 : 267;
      if (this.kPlan || this.pPlan) {
        if (this.pPlan && this.access(C.phantomForce) && !this.board.some(c => c.code === C.rebellion && !mats(c).length))
          return 187;
        return host ? 278 : this.ready(C.skip) || this.pPlan ? 229 : 167;
      }
      return route ? 132 : 10;
    }
    if (code === C.risingForce) return route?.target === C.rising ? 295 :
      this.extra(C.rising) && (this.ready(C.skip) || this.board.some(rrXyz) && this.grave.some(rrXyz)) ? 227 : 179;
    if (code === C.skip) {
      if (this.board.some(c => c.code === C.brave) && this.extra(C.arsenal)) {
        const braveSearch = source === C.wise && this.obs.chain.some(l =>
          l.code === C.brave && l.controller === 0 && effectIndex(C.brave, l.desc) === 1);
        return braveSearch ? 100 : this.kPlan ? 260 : 242;
      }
      if (this.board.some(c => c.code === C.satellite) && this.extra(C.ultimate)) return !this.foes.length ? 208 : 215;
      return route ? 175 : 91;
    }
    if (code === C.claw || code === C.gust || code === C.fog || code === C.glorious) {
      if (code === C.claw) return this.board.some(c => xyz(c) && mats(c).length > 0) ? 211 : 151;
      if (code === C.gust) return this.board.some(c => RR.has(c.code) && face(c)) && this.spells.length >= 2 ? 205 : 164;
      return code === C.fog ? 198 : 174;
    }
    if (code === C.roost) return source === C.brave && this.board.length > 2 ? 145 : 133;
    if (code === C.phantomForce)
      return this.pPlan && !this.ready(code) ? this.ready(C.launch) ? 244 : 259 : route ? 192 : 111;
    if (code === C.shave) return route ? 162 : 79;
    if (code === C.raidForce || code === C.revolutionForce || code === C.death) return route ? 148 : 61;
    if (code === C.shade) return this.rank4s().length === 1 && !this.grave.some(c => c.type! & 4) ? 225 : 93;
    if (code === C.nest) return this.board.filter(c => RR.has(c.code)).length >= 2 ? 172 : 82;
    if (code === C.replica) return this.board.some(c => RR.has(c.code) && this.deckLeft(c.code) && !xyz(c)) ? 167 : 73;
    return 69;
  }

  private handValue(c: Card, normal = false) {
    const another = this.hand.some(x => !same(x, c) && RR.has(x.code) && !xyz(x));
    switch (c.code) {
      case C.tribute: return (this.deckLeft(C.mimicry) && !this.used(C.mimicry, 0, L.GY) ? 186 : 143) + Number(normal) * 10;
      case C.bloom: return another && this.board.every(x => !face(x) || x.race === WINGED) ? normal ? 86 : 200 : 94;
      case C.noir: return this.deckLeft(C.pain) || this.deckLeft(C.vulture) ? 173 : 122;
      case C.strangle: return this.board.some(c => (c.attribute ?? 0) & DARK) ? normal ? 113 : 188 : 137;
      case C.vanishing: return another ? 168 : 108;
      case C.fuzzy: return this.variant === 'kaliyuga' || this.variant === 'phantom' ? 100 : 158;
      case C.mimicry: return normal ? 137 : 151;
      case C.singing: return this.board.some(xyz) ? 187 : 97;
      case C.wing: return this.board.some(c => xyz(c) && mats(c).length) ? 179 : 107;
      case C.pain: return !normal && this.board.some(c => (c.level ?? 0) === 4 && this.painDamage(c) < this.state.lp[0]) ? 180 : 38;
      case C.vulture: return normal ? 85 : this.rank4s().length >= 2 ? 149 : 97;
      case C.simorgh: return normal && this.hand.some(x => x.race === WINGED && !same(x, c)) ? 115 : 131;
      case C.boots: return this.board.some(x => PK.has(x.code)) ? 134 : 68;
      default: return HAND_TRAPS.has(c.code) ? 4 : this.spellValue(c.code, 0);
    }
  }
  private painDamage(c: Card) { return Math.max(0, Math.min(atk(c), c.defense ?? 0)); }

  private searchMonster(c: Card, source: number) {
    const handUsed = (code: number, index = 0) => this.used(code, index, L.HAND);
    const copiedInHand = this.has(this.hand, c.code);
    const boardHasXyz = this.board.some(xyz);
    const wingPayable = this.board.some(x => xyz(x) && this.host(x) > 0);
    const spent = c.code === C.strangle ? handUsed(c.code, 1) :
      c.code === C.bloom || c.code === C.wing ? handUsed(c.code) || this.used(c.code, 0, L.GY) :
      oneOf(c.code, C.fuzzy, C.pain, C.singing, C.simorgh) && handUsed(c.code);
    const canSpecial = this.legalSummon(c) && !spent;
    let tempo = 0;
    if (canSpecial) {
      if (c.code === C.singing && boardHasXyz) tempo = 53;
      else if (c.code === C.wing && wingPayable && !this.has(this.grave, C.wing)) tempo = 43;
      else if (c.code === C.strangle && this.board.some(x => (x.attribute ?? 0) & DARK)) tempo = 36;
      else if (c.code === C.bloom && this.hand.some(x => RR.has(x.code) && !copiedInHand)) tempo = 31;
      else if (c.code === C.pain && this.board.some(x => RR.has(x.code) && x.level === 4 &&
          this.painDamage(x) < this.state.lp[0])) tempo = this.extra(C.wise) && !this.live(C.wise) ? 32 :
        this.extra(C.force) ? 15 : -30;
      else if (c.code === C.fuzzy && this.board.some(x => RR.has(x.code) && x.code !== C.fuzzy) &&
          (!this.kPlan && !this.pPlan || this.obs.rrOnly)) tempo = 29;
    }
    if (source === C.force && c.code === C.wing && this.has(this.grave, C.wing)) tempo -= 40;
    return this.handValue(c) + tempo - Number(copiedInHand) * 66 - Number(spent && this.obs.normal) * 100;
  }

  private summonKey(code: number) {
    return `${code}:${this.board.map(c => `${c.code}/${c.sequence}/${c.position}/${c.status}/${mats(c)}`).join('|')}`;
  }

  private safeLinkZone(group: readonly Card[]) {
    const rest = [...this.board, ...this.monsters].filter(c => !group.some(x => same(x, c)));
    const point = (c: Card) => c.sequence < 5 ?
      [c.controller ? 4 - c.sequence : c.sequence, c.controller ? 2 : 0] :
      [(c.sequence === 5) === (c.controller === 0) ? 1 : 3, 1];
    const occupied = (col: number, row: number) => rest.some(c => {
      const [x, y] = point(c);
      return x === col && y === row;
    });
    if (!rest.some(c => c.controller === 0 && c.sequence >= 5) && (!occupied(1, 1) || !occupied(3, 1))) return true;
    const arrows = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
      [64, -1, 1], [128, 0, 1], [256, 1, 1]];
    return rest.some(c => face(c) && !!((c.type ?? 0) & LINK) && arrows.some(([mask, dx, dy]) => {
      if (!((c.linkMarker || PRINTED[c.code]?.[3] || 0) & mask)) return false;
      const [x, y] = point(c), direction = c.controller === 0 ? 1 : -1, col = x + direction * dx;
      return y + direction * dy === 0 && col >= 0 && col < 5 && !occupied(col, 0);
    }));
  }

  private linkMaterials(code: number, offered = this.board, selected: readonly Card[] = []) {
    const rating = code === C.rusty ? 3 : 2;
    const eligible = (c: Card) => face(c) && this.material(c, code) > 0 &&
      this.obs.wiseRecruits.get(c.sequence) !== c.code &&
      (code === C.sp ? !!((c.type ?? 0) & 0x20) : !!((c.attribute ?? 0) & DARK) &&
        (code !== C.wise || c.race === WINGED));
    if (!selected.every(eligible)) return undefined;
    const pool = offered.filter(c => eligible(c) && !selected.some(x => same(x, c)));
    let found: Card[] | undefined, score = -Infinity;
    const visit = (start: number, group: Card[], sum: number) => {
      if (sum === rating && group.length >= 2 && this.safeLinkZone(group)) {
        const value = group.reduce((n, c) => n + this.material(c, code), 0);
        if (value > score) { found = group; score = value; }
      }
      if (group.length >= rating || sum >= rating) return;
      for (let i = start; i < pool.length; i++) {
        const c = pool[i], link = c.link ?? 0;
        visit(i + 1, [...group, c], sum + 1);
        if (link > 1 && sum + link <= rating) visit(i + 1, [...group, c], sum + link);
      }
    };
    let totals = new Set([0]);
    for (const c of selected) totals = new Set([...totals].flatMap(n => (c.link ?? 0) > 1 ? [n + 1, n + c.link!] : [n + 1]));
    for (const total of totals) visit(0, [...selected], total);
    return found;
  }

  private followupAfterWise(group: readonly Card[]) {
    const remaining = this.board.filter(c => !group.some(x => same(x, c)));
    if (remaining.some(c => this.rank4s().some(x => same(x, c)))) return true;
    if (this.ready(C.shade) && !this.grave.some(c => (c.type ?? 0) & 4) && !this.obs.rrOnly) return true;
    const xyzLeft = remaining.some(xyz);
    const fuel = remaining.some(c => xyz(c) && mats(c).length && this.host(c) > 0);
    return [...this.hand, ...this.grave.filter(c => c.code === C.wing)].some(c => this.legalSummon(c) &&
      (!this.obs.normal && c.location === L.HAND && c.level === 4 && !HAND_TRAPS.has(c.code) ||
        c.code === C.strangle && !this.used(C.strangle, 1, L.HAND) ||
        c.code === C.pain && !this.used(C.pain, 0, L.HAND) ||
        c.code === C.fuzzy && !this.used(C.fuzzy, 0, L.HAND) && !this.pPlan ||
        c.code === C.simorgh && !this.used(C.simorgh, 0, L.HAND) ||
        c.code === C.singing && xyzLeft || c.code === C.wing && fuel && !this.used(C.wing, 0, c.location)));
  }

  private canSetRequiemAfterRebellion() {
    if (!this.live(C.wise) || !this.extra(C.rusty) || !this.deckLeft(C.phantomForce) || this.obs.rrOnly) return false;
    return this.rank4s().length >= 3 || [...this.hand, ...this.grave.filter(c => c.code === C.wing)].some(c =>
      this.legalSummon(c) && (c.code === C.wing && !this.used(C.wing, 0, c.location) ||
        c.code === C.singing && !this.used(C.singing, 0, L.HAND) ||
        c.code === C.strangle && !this.used(C.strangle, 1, L.HAND)));
  }

  private extraScore(c: Card) {
    const four = this.rank4s().length;
    const link = isLinkSummon(c.code) ? this.linkMaterials(c.code) : undefined;
    if (isLinkSummon(c.code) && (!link || this.obs.cancelledSummons.has(this.summonKey(c.code)))) return -Infinity;
    const arsenal = this.board.find(x => x.code === C.arsenal && mats(x).some(id => RR.has(id)));
    const convertArsenal = arsenal && link?.some(x => same(x, arsenal)) && this.canFloatArsenal(arsenal);
    switch (c.code) {
      case C.kali: return -Infinity;
      case C.force: return this.live(C.force) ? 105 : this.deck.main.some(id => this.deckLeft(id) &&
        cardOf(id, L.DECK).race === WINGED && cardOf(id, L.DECK).level === 4) ? 198 : 114;
      case C.knight: return this.canBattle && this.extra(C.arc) && this.arcGain() > 0 ? 226 :
        this.extra(C.brave) ? (this.kPlan && this.access(C.skip) && (this.live(C.wise) || this.ready(C.skip)) ? 221 :
          !this.kPlan && this.rumReach && this.extra(C.rising) && (this.ready(C.risingForce) || this.live(C.wise)) &&
          [...this.board, ...this.grave].some(x => rrXyz(x) && rank(x) === 4) ? 222 : 162) : 98;
      case C.wise:
        if (this.live(C.wise)) return -Infinity;
        if (convertArsenal) return 253;
        if (!this.followupAfterWise(link!)) return four >= 2 || this.live(C.force) ? -Infinity : 90;
        return [...RUM].some(id => this.deckLeft(id)) ?
          (link!.some(x => x.code === C.force && (this.used(C.force, 0) || !mats(x).length)) ? 222 : 169) : 109;
      case C.rusty:
        if (this.live(C.rusty)) return -Infinity;
        if (convertArsenal) return 232;
        if (!this.hasPhantomDump()) return -Infinity;
        if (this.kPlan && this.live(C.arsenal) && !this.ready(C.launch)) return 227;
        return this.pPlan && (this.live(C.rebellion) || four - link!.filter(c => c.level === 4).length >= 2 ||
          this.pairFollowup) ? 218 : 104;
      case C.rebellion: return this.pPlan && (this.ready(C.launch) || this.ready(C.phantomForce) || this.live(C.rusty) ||
          this.canSetRequiemAfterRebellion()) ?
        223 : this.canBattle ? 150 : 93;
      case C.magician:
        if (this.kPlan && this.ready(C.launch) && this.grave.some(x => x.code === C.arsenal && !this.obs.isImproperXyz(x)))
          return 248;
        return this.grave.some(x => xyz(x) && !this.obs.isImproperXyz(x)) ? 168 : 60;
      case C.airRaid:
        if (this.board.filter(x => x.level === 6 && x.race === WINGED).length < 3 &&
            !this.monsters.some(x => face(x) && atk(x) >= this.state.lp[1] && this.remove(x) > 0) &&
            !this.hand.some(x => RUM.has(x.code) &&
              (x.code !== C.launch || !this.kPlan && !this.pPlan) &&
              (x.code !== C.risingForce || !this.extra(C.rising) || this.has(this.backrow, C.risingForce)))) return -Infinity;
        if (this.hasRisingComplement(6) || this.canBattle && this.bestRemoval(this.monsters) > 0)
          return this.destination(C.airRaid, 0);
        return this.rumReach && !!this.routes(C.risingForce)[0] ? 75 : 109;
      case C.sp:
        if (convertArsenal) return 231;
        return this.canBattle && this.foes.length && link!.some(x => xyz(x) || (x.type ?? 0) & LINK) ? 173 : 111;
      case C.nightmare: return this.state.turn === 1 && four === 2 && !this.pairFollowup && !this.ready(C.skip) &&
        !this.rank4s().some(x => x.code === C.mimicry) ? 207 : this.destination(c.code, 0);
      case C.typhon: {
        if (!this.monsters.length || this.terminal || this.live(C.arc) || this.board.some(x => this.reserveArsenal(x)) ||
            this.ready(C.risingForce) && this.routes(C.risingForce)[0]?.target === C.rising) return -Infinity;
        const threat = this.bestRemoval(this.monsters, 'return', false);
        return threat > 0 ? 105 + Math.min(45, threat / 2) : -Infinity;
      }
      default: return this.destination(c.code, 0);
    }
  }

  private rankUpPayoff(route: Route) {
    if (route.target === C.kali || route.target === C.requiem && !this.live(C.requiem)) return true;
    if (route.target === C.rising) return this.bestRemoval(this.foes, 'destroy', false) > 0 || !this.live(C.rising);
    if (route.target === C.satellite) return this.bestRemoval(this.spells, 'destroy', false) > 0;
    if (route.target === C.airRaid) return this.bestRemoval(this.monsters) > 0;
    return this.canBattle && !this.monsters.length && !this.obs.noDirectAttack && !this.battleLethal &&
      this.board.filter(c => !route.base.some(b => same(c, b)) && ((c.position ?? 1) & P.ATTACK))
        .reduce((n, c) => n + atk(c), atk(cardOf(route.target, L.EXTRA))) >= this.state.lp[1];
  }

  private canPayTax(origins: readonly number[], payoff = false, special = true) {
    return this.canPayTaxSteps(origins.length ? [origins] : [], payoff, special);
  }

  private canPayTaxSteps(steps: readonly (readonly number[])[], payoff = false, special = true) {
    const cost = steps.reduce((sum, origins) => sum + this.obs.summonTax(origins, special), 0);
    if (!cost) return true;
    return payoff ? this.obs.taxDraws + cost <= 4 : !this.terminal && this.obs.taxDraws + cost <= 2;
  }

  private effectSummonOrigins(c: Card, index: number): number[] {
    if (RUM.has(c.code)) return c.location === L.GY && c.code === C.skip ? [L.GY] : [];
    switch (c.code) {
      case C.arsenal: return c.location === L.GY || index === 1 ? [L.EXTRA] : [L.DECK];
      case C.airRaid: return c.location === L.GY || index === 2 ? [L.EXTRA] : [];
      case C.wise: return index === 1 ? [] : [L.DECK];
      case C.replica: return [L.DECK];
      case C.bloom: return c.location === L.GY ? [L.GY] : [L.HAND];
      case C.vanishing: case C.pain: return [L.HAND];
      case C.vulture: case C.fuzzy: return c.location === L.HAND ? [L.HAND] : [];
      case C.strangle: return c.location === L.HAND ? [L.HAND] : c.location === L.MZ ? [L.GY] : [];
      case C.wing: return [c.location];
      case C.shade: return [L.SZ];
      case C.magician: return c.location !== L.GY && index !== 1 ? [L.GY] : [];
      case C.requiem: return index === 2 ? [L.GY] : [];
      case C.fog: return c.location === L.GY ? [L.GY] : [];
      case C.knight: return [L.EXTRA];
      default: return [];
    }
  }

  private respond(c: Card, desc: number) {
    const described = Math.floor(desc / 16);
    const code = c.code === C.rising && RR.has(described) && printedRank(described) ? described : c.code;
    const index = effectIndex(code, desc), foe = this.foeLink;
    const gy = c.location === L.GY;
    if (c.location === L.SZ && this.obs.impermColumns.has(c.sequence)) return -Infinity;
    const payoff = code === C.arsenal && this.reserveArsenal(c) || code === C.requiem && index === 2 && !!foe;
    if (!this.canPayTax(this.effectSummonOrigins(c, index), payoff)) return -Infinity;
    const field = c.location === L.MZ || c.location === L.SZ;
    const foeField = foe && (foe.location === L.MZ || foe.location === L.SZ);
    const monsterEffect = foe && !!((this.cards.find(x => x.controller === 1 && x.code === foe.card)?.type ??
      PRINTED[foe.card]?.[0] ?? (foe.location === L.SZ ? 0 : 1)) & 1);
    const liveFoe = foe && !foe.disabled && !publicFieldEffectAlreadyNegated(foe, this.cards);
    const negateLink = liveFoe && !publicProtocolProtection(foe, this.ctx);
    const negateActivation = negateLink && !publicActivationNegationProtected(foe, this.ctx);
    const threat = liveFoe ? assessPublicEffect(foe, this.ctx).priority : 0;
    const choke = liveFoe && foe.location === L.SZ && oneOf(foe.card, O.brandedFusion, O.bigWelcome, O.welcome);
    const lovelyProtects = choke && foe.card !== O.brandedFusion && this.monsters.some(x => x.code === O.lovely && face(x) && !disabled(x));
    const rank4 = this.rank4s().length;
    const swing = this.atkLink;
    const saving = swing?.attacker?.controller === 1 &&
      (swing.target ? atk(swing.attacker) > ((swing.target.position ?? 1) & 12 ? swing.target.defense ?? 0 : atk(swing.target)) :
        atk(swing.attacker) >= this.state.lp[0] || this.monsters.reduce((n, x) => n + atk(x), 0) >= this.state.lp[0]);
    const targetNegate = this.foes.some(x => face(x) && this.negate(x) > 0);
    const foeBody = this.monsters.some(x => face(x) && this.negate(x) > 0);
    const dangerousBody = this.monsters.some(x => face(x) && !disabled(x) &&
      oneOf(x.code, O.mirrorjade, O.phantom, O.detonator) && this.negate(x) > 0);
    if (this.obs.named.active(c.code, this.state.turn) || c.location === L.MZ && disabled(c) ||
        this.obs.dominusHandLock && ((c.type ?? 0) & 1) && ((c.attribute ?? 0) & 0x19)) return -Infinity;

    switch (code) {
      case C.ash: return negateLink && !lovelyProtects ? (choke ? 260 : 132) + threat : -Infinity;
      case C.belle: return negateActivation && !lovelyProtects && (publicEffectMovesFromGrave(foe) || foe.location === L.GY || threat >= 55) ?
        (choke && foe.card === O.bigWelcome ? 226 : 135) + threat : -Infinity;
      case C.dogwood:
        return liveFoe && publicEffectSpecialSummons(foe) && this.state.lp[0] <= 6500 ? 182 + threat : -Infinity;
      case C.maxx:
        return !this.obs.drawLocked && (liveFoe && publicEffectSpecialSummons(foe) ||
          !this.own && this.state.phase <= MAIN1 && !this.chains.length) && (!this.own || !!liveFoe) ? 190 + threat : -Infinity;
      case C.fuwalos: case C.purulia: case C.nyalus:
        return drawHandTrapScore(c, { ...this.ctx, used: this.obs.used, lp: [...this.state.lp] }, {
          drawLocked: this.obs.drawLocked, ownDrawTaxActive: this.obs.ownDrawTaxTurn === this.state.turn,
          opponentDrawTaxActive: this.obs.drawTaxes.size > 0, canContinueWithoutSearch: false,
        }) ?? -Infinity;
      case C.droll:
        return guardHandTrapPhase(code, this.own, this.state.phase, this.state.phase === END) &&
          !this.obs.drawLocked && (this.own || this.obs.ownDrawTaxTurn !== this.state.turn) ? 190 : -Infinity;
      case C.nibiru: {
        const ownLoss = this.board.filter(x => face(x) && !this.immune(x));
        const foeLoss = this.monsters.filter(x => face(x) && !this.immune(x));
        return !this.own && this.main && foeLoss.length >= 2 && foeLoss.length > ownLoss.length &&
          !ownLoss.some(x => x.code === C.requiem || x.code === C.kali) ? 205 + foeLoss.length * 14 : -Infinity;
      }
      case C.called: case C.crossout:
        return negateLink && (code === C.called ? this.zone(1, L.GY).some(x => x.code === foe.card) : this.deckLeft(foe.card)) ? 252 + threat : -Infinity;
      case C.veiler: case C.imperm: case C.fog: case C.glorious:
        if (gy) return code === C.glorious ? (!this.obs.drawLocked ? 151 : -Infinity) : this.legalSummon(cardOf(C.wing, L.GY)) ? 169 : -Infinity;
        if (code === C.fog && !field) return -Infinity;
        {
          const coversSpell = code === C.glorious && this.board.some(x => rrXyz(x) && face(x));
          const exact = foeField && negateLink && this.foes.some(x => face(x) && x.code === foe.card &&
            x.location === foe.location && x.sequence === foe.sequence && (x.location === L.MZ || coversSpell) && this.negate(x, foe) > 0);
          if (exact) return (choke ? 250 : 169) + threat;
          if (!this.chains.length && this.own && this.main && code !== C.veiler && (coversSpell ? targetNegate : foeBody))
            return dangerousBody && this.rank4s().length + this.board.filter(x => xyz(x)).length > 0 ? 281 : 151;
          return -Infinity;
        }
      case C.dominus:
        // Hand activation leaves DARK effects available and locks LIGHT, EARTH and WIND for the duel.
        return negateLink ? 182 + threat - (c.location === L.HAND ? 12 : 0) : -Infinity;
      case C.droplet: {
        const fodder = [...this.hand, ...this.backrow, ...this.board].some(x => !same(x, c) && this.cost(x, C.droplet) > 0);
        if (fodder && dangerousBody && this.own && this.main) return 277 + threat;
        return fodder && foeBody && (foeField && negateLink && threat >= 45 || this.own && this.main && this.monsters.some(x =>
          this.negate(x) >= 55 || atk(x) >= 2200)) ? 171 + threat : -Infinity;
      }
      case C.gust: return negateActivation && !monsterEffect ? (choke ? 272 : 243) + threat : -Infinity;
      case C.claw: return negateActivation && monsterEffect ? 241 + threat : -Infinity;
      case C.shade: return this.own && this.main && this.legalSummon({ ...c, attribute: DARK }) && rank4 < 4 ? 183 : -Infinity;
      case C.limit: return !this.own && this.main ? 177 : -Infinity;
      case C.evenly: return this.battle && this.foes.length >= this.board.length + this.backrow.length + 2 ? 251 : -Infinity;
      case C.cyclone: return this.state.lp[0] > 1000 && this.bestRemoval(this.spells, 'banish') > 0 ? 189 : -Infinity;
      case C.duster: return this.bestRemoval(this.spells, 'destroy', false) > 0 ? 250 : -Infinity;
      case C.risingForce: case C.launch: case C.phantomForce: case C.revolutionForce:
      case C.skip: case C.raidForce: case C.shave: case C.death: {
        if (!this.own && c.location === L.HAND) return -Infinity;
        if (gy && code === C.launch)
          return this.own && this.board.some(x => xyz(x) && !this.immune(x) && x.code !== C.arsenal &&
            (!this.pPlan || x.code !== C.rebellion)) && this.hand.some(x => PK.has(x.code)) ? 101 : -Infinity;
        if (gy && code === C.raidForce) return this.grave.some(x => x.code !== code && RUM.has(x.code)) &&
          this.hand.some(x => (RR.has(x.code) || x.code === C.iron) && this.cost(x, code) > 0) ? 140 : -Infinity;
        if (gy && code === C.skip) return this.grave.some(x => rrXyz(x) && !this.obs.isImproperXyz(x)) ? 183 : -Infinity;
        if (!this.rumWindow(code)) return -Infinity;
        const taxSteps = oneOf(code, C.shave, C.death) ? [[L.GY], [L.EXTRA]] : [[L.EXTRA]];
        const route = this.routes(code).find(r => (code !== C.risingForce || this.risingWindow(r, liveFoe ? foe : undefined, !!saving)) &&
          this.canPayTaxSteps(taxSteps, this.rankUpPayoff(r)));
        if (!route) return -Infinity;
        if (route.target === C.kali) {
          if (this.own) return -Infinity;
          const friendly = this.chains.at(-1);
          if (friendly?.owner === 0 && oneOf(friendly.location, L.MZ, L.SZ) &&
              oneOf(friendly.card, C.risingForce, C.glorious, C.claw, C.gust)) return -Infinity;
          return 407 + Number(!!foeField) * 55;
        }
        if (code === C.skip && route.target === C.arsenal && this.kPlan &&
            this.choices.some(x => x.card?.code === C.brave && action(x, this.p.opcode) === 'activate' &&
              !disabled(this.detail(x.card)) && !this.used(C.brave, 0) && !this.used(C.brave, 1)) &&
            route.base.some(x => x.code === C.brave && mats(x).length >= 2)) return 156;
        if (this.own && oneOf(code, C.risingForce, C.phantomForce) && this.chains.at(-1)?.owner === 0)
          return -Infinity;
        if (code === C.phantomForce && this.own && this.main && route.target !== C.rising && !this.live(C.wise) &&
            this.board.filter(x => x.race === WINGED && !xyz(x)).length >= 2) return 161;
        // Pay half LP to advance a live ladder or to clear the board.
        if (code === C.shave && (this.state.lp[0] <= 1000 || route.target === C.airRaid && !this.monsters.length &&
            !this.grave.some(x => rrXyz(x) && rank(x) === 7))) return -Infinity;
        return route.score + 12;
      }
      case C.bloom:
        return this.own && this.main && this.legalSummon(c) && (gy ?
          !this.board.length && this.grave.some(x => x.code !== code && RR.has(x.code) && !xyz(x) && (x.level ?? 99) <= 4) :
          this.board.filter(x => x.sequence < 5).length <= 3 && this.board.every(x => !face(x) || x.race === WINGED) &&
            this.hand.some(x => !same(x, c) && RR.has(x.code) && this.legalSummon(x))) ? 239 : -Infinity;
      case C.tribute: return index === 1 ? this.obs.drawLocked || this.kPlan && this.board.some(x => x.code === C.arsenal) ? -Infinity : 133 : 208;
      case C.mimicry:
        return gy ? this.obs.drawLocked ? -Infinity : 219 :
          this.extra(C.brave) && this.board.filter(x => RR.has(x.code) && x.level === 4).length >= 2 &&
            !this.live(C.brave) && (this.ready(C.skip) || !this.extra(C.knight) || this.pPlan && this.live(C.rebellion)) ? 197 : -Infinity;
      case C.noir: return gy ? this.levelShift(1) > 0 || this.levelShift(-1) > 0 ? 189 : -Infinity : !this.obs.drawLocked ? 196 : -Infinity;
      case C.strangle: return this.legalSummon(c) ? c.location === L.HAND || index === 1 ? 189 : rank4 <= 3 ? 206 : 161 : -Infinity;
      case C.fuzzy:
        if (!this.legalSummon(c) || gy && this.obs.drawLocked) return -Infinity;
        // This oath would foreclose Kali/Requiem/Arc. Spend free DARK extenders first.
        if (!this.obs.rrOnly && (this.kPlan || this.pPlan || this.canBattle && this.extra(C.arc))) {
          if (gy || rank4 >= 2 || this.pairFollowup && this.hand.some(x => x.code !== code &&
              oneOf(x.code, C.strangle, C.singing, C.wing, C.pain, C.bloom))) return -Infinity;
          return 126;
        }
        return gy ? 157 : 176;
      case C.wing:
        if (!this.legalSummon(c)) return -Infinity;
        if (this.board.some(x => this.reserveArsenal(x) && mats(x).length === 1)) return 288;
        if (this.kPlan && this.ready(C.skip) && this.extra(C.arsenal) && !this.live(C.arsenal) &&
            this.board.some(x => x.code === C.brave || x.code === C.knight && this.extra(C.brave))) return 98;
        return this.board.some(x => xyz(x) && (x.attribute ?? 0) & DARK && mats(x).length && this.host(x) > 0) ? 201 : -Infinity;
      case C.pain:
        return this.legalSummon(c) && this.board.some(x => RR.has(x.code) && face(x) && (x.level ?? 0) > 0 &&
          this.painDamage(x) < this.state.lp[0]) ? 170 : -Infinity;
      case C.vanishing: return this.hand.some(x => RR.has(x.code) && this.legalSummon(x)) ? 198 : -Infinity;
      case C.vulture: return gy ? this.obs.drawLocked ? -Infinity : 209 :
        this.legalSummon(c) && this.board.every(x => RR.has(x.code)) ? 145 : -Infinity;
      case C.simorgh: return index === 1 ? -Infinity : this.hand.some(x => x.code === C.simorgh) ? 201 : -Infinity;
      case C.boots:
        if (!gy || this.obs.drawLocked) return -Infinity;
        return this.kPlan && !this.ready(C.launch) && this.deckLeft(C.launch) ? 251 : 168;
      case C.cloak:
        if (gy) return this.obs.drawLocked ? -Infinity : 186;
        return this.canBattle && this.board.some(x => !same(c, x) && !this.immune(x) &&
          !!((x.attribute ?? 0) & DARK) && this.attackValue({ ...x, attack: atk(x) + 800 }) > 0) ? 172 : -Infinity;
      case C.foolish: return (this.deckLeft(C.mimicry) && !this.obs.drawLocked ||
        this.deckLeft(C.wing) && this.board.some(x => xyz(x) && mats(x).length) ||
        !this.board.length && this.deckLeft(C.bloom) && this.grave.some(x => RR.has(x.code) && x.level)) ? 216 : 153;
      case C.nest: return index >= 0 || face(c) && c.location === L.SZ ? this.obs.drawLocked ? -Infinity : 197 : 164;
      case C.roost: return index === 1 ? this.obs.drawLocked ? -Infinity : 144 :
        c.location === L.HAND || index === -1 ? 243 : this.obs.drawLocked ? -Infinity : 202;
      case C.wise: return index === 1 || this.legalSummon(cardOf(C.wing, L.DECK)) ? 236 : -Infinity;
      case C.force: return this.obs.drawLocked ? -Infinity : 208;
      case C.knight:
        return this.routes(C.knight, [c]).some(r => r.target === C.arc && this.canBattle) ? 238 :
          this.routes(C.knight, [c]).length ? 202 : -Infinity;
      case C.brave:
        if ((!this.obs.drawLocked || index !== 1) &&
            (this.kPlan && this.access(C.skip) && this.extra(C.arsenal) && mats(c).length >= 2 ||
             !this.kPlan && this.braveCompletesRising(c))) return index === 1 && !this.ready(C.skip) ? 292 : 281;
        if (index === 1) {
          if (this.obs.drawLocked) return -Infinity;
          if (!this.ready(C.skip) && this.deckLeft(C.skip) && this.extra(C.arsenal)) return 265;
          const value = Math.max(0, ...[...RUM].filter(id => this.deckLeft(id) && !this.ready(id)).map(id => this.spellValue(id, code)));
          return this.kPlan || value >= 205 ? 228 : value >= 140 ? 198 : 154;
        }
        if (!this.kPlan && !this.ready(C.risingForce) && this.deckLeft(C.risingForce) &&
            this.extra(C.rising) && this.grave.some(x => rrXyz(x) && rank(x) === 4) &&
            mats(c).some(x => RR.has(x) && printedRank(x) === 4) &&
            !this.board.some(x => x.code === C.wise && !this.used(C.wise, 1))) return 272;
        return this.rumReach && !this.ready(C.risingForce) && !this.board.some(x => x.code === C.wise && !this.used(C.wise, 1)) ||
          [C.claw, C.glorious, C.gust, C.replica].some(x => this.deckLeft(x) && !this.ready(x)) ? 216 : 171;
      case C.arsenal:
        if (index === 1 || gy) return 245;
        if (this.reserveArsenal(c)) return 295;
        if (mats(c).length === 1 && this.canFloatArsenal(c) && this.choices.some(x =>
            x.card && isLinkSummon(x.card.code) && action(x, this.p.opcode) === 'special' &&
            this.linkMaterials(x.card.code)?.some(y => same(y, c)))) return -Infinity;
        return 216;
      case C.rising: {
        if (index !== 1) return this.foes.length ? 282 : -Infinity;
        if (!this.canBattle) return -Infinity;
        const copy = Math.max(0, ...this.grave.map(x => this.copyValue(x, c)));
        if (copy <= 100) return -Infinity;
        const lethal = mats(c).length >= 3 && ((c.position ?? 1) & P.ATTACK) && !this.battleLethal &&
          atk(c) >= this.state.lp[1] && this.grave.some(x => x.code === C.revolution) &&
          this.monsters.some(x => this.revolutionZero(x) && ((x.position ?? 1) & P.ATTACK) &&
            publicBattleAttackValue(c, { ...x, attack: 0, defense: 0 }, this.ctx) > 0);
        return lethal ? 430 : 175;
      }
      case C.ultimate: return index === 1 ? 231 : this.ultimatePressure() ? 269 : -Infinity;
      case C.satellite:
        return index === 1 ? this.satellitePressure() ? 231 : -Infinity :
          this.spells.length ? 272 : -Infinity;
      case C.airRaid: return index === 2 || gy ? this.extra(C.revolution) ? 230 : -Infinity :
        this.bestRemoval(this.monsters) > 0 ? 245 : -Infinity;
      case C.revolution: return index === 2 ? 240 : index === 1 ? this.bestRemoval(this.monsters) > 0 ? 224 : -Infinity :
        this.canBattle && this.monsters.filter(x => this.battleValue(c, x) > 0).length >= 2 ? 193 : -Infinity;
      case C.arc: return this.canBattle && this.arcGain(c) > 0 && this.monsters.some(x => face(x) && !reflects(x)) ? 240 :
        this.canBattle && this.arcGain(c) >= 100 ? 215 : -Infinity;
      case C.rebellion:
        if (this.own && this.main && this.pPlan && this.ready(C.launch) && mats(c).length === 2 &&
            this.monsters.some(face) && !this.ready(C.phantomForce)) return 282;
        return this.canBattle && this.monsters.some(x => face(x) && !this.immune(x) && !this.reflectsDamage(x)) &&
          (!this.pPlan || !this.ready(C.phantomForce) || this.state.lp[1] <= atk(c)) ? 213 : -Infinity;
      case C.requiem:
        if (index === 1) return negateActivation && monsterEffect ? 251 + threat : -Infinity;
        if (index === 2) return this.grave.some(x => xyz(x) && !this.obs.isImproperXyz(x) && this.legalSummon(x)) ? 222 : -Infinity;
        return this.canBattle && this.monsters.some(x => face(x) && !this.immune(x) && !this.reflectsDamage(x)) ? 216 : -Infinity;
      case C.kali: return index !== 1 && this.bestRemoval(this.spells, 'destroy', false) >
        this.backrow.reduce((n, x) => n + (SETTABLE.has(x.code) ? 50 : 20), 15) ? 218 : -Infinity;
      case C.rusty: return index === 0 || this.p.opcode === 12 ? this.bestRemoval() > 0 || this.canPopOwnIron() ? 220 : -Infinity :
        this.hasPhantomDump() ? 218 : -Infinity;
      case C.iron: return index === 1 ? 223 : index === 0 ? this.bestRemoval() > 0 ? 211 : -Infinity :
        this.own && this.main && (this.board.some(x => xyz(x) && !IMMUNE.has(x.code)) || rank4 >= 2) ? 212 : -Infinity;
      case C.magician: return gy || index === 1 ? -Infinity :
        this.grave.some(x => xyz(x) && !this.obs.isImproperXyz(x) && this.legalSummon(x)) ? 189 : -Infinity;
      case C.nightmare:
        return !this.own && this.monsters.some(x => face(x) && !((x.type ?? 0) & LINK) && !this.immune(x)) ? 239 : -Infinity;
      case C.typhon: return index === 1 && this.bestRemoval(this.monsters, 'return', false) > 0 ? 212 : -Infinity;
      case C.sp: {
        if (index === 0) return this.canBattle && this.battleLethal ? -Infinity :
          this.bestRemoval(this.foes, 'banish') > 0 || this.zone(1, L.GY).some(x => publicGraveRemovalValue(x, this.ctx) > 25) ?
            220 : -Infinity;
        const threatenedAllies = liveFoe ? (foe.targets ?? []).filter(t => t.controller === 0 && t.location === L.MZ &&
          !this.immune(this.board.find(x => same(x, t)) ?? cardOf(0, L.MZ))) : [];
        this.obs.spProtect = { turn: this.state.turn, targets: threatenedAllies };
        return liveFoe && (threatenedAllies.length > 0 ||
          this.monsters.some(x => face(x) && this.remove(x, 'banish') > 65)) ? 207 + threat : -Infinity;
      }
      case C.readiness: return this.battle && (saving || !gy && swing?.attacker?.controller === 1 &&
        swing.target && RR.has(swing.target.code) && atk(swing.attacker) > atk(swing.target)) ? 267 : -Infinity;
      case C.return: return this.obs.drawLocked ? -Infinity : 161;
      case C.replica: return this.board.some(x => RR.has(x.code) && !xyz(x) && this.deckLeft(x.code)) ? 192 : -Infinity;
      case C.mace: {
        if (this.battle && c.location === L.SZ) return 170;
        const targets = this.board.filter(x => face(x) && RR.has(x.code) && !this.immune(x));
        const profitable = targets.some(x => !this.monsters.length && atk(x) + 1000 >= this.state.lp[1] ||
          this.monsters.some(foe => this.battleValue(x, foe) <= 0 && this.battleValue({ ...x, attack: atk(x) + 1000 }, foe) > 0));
        return this.canBattle && profitable ? 177 : -Infinity;
      }
      default: return -Infinity;
    }
  }

  private levelShift(delta: number) {
    const bodies = this.board.filter(c => face(c) && RR.has(c.code) && c.level);
    const external = this.rank4s().filter(c => !RR.has(c.code)).length;
    const five = bodies.filter(c => c.level! + delta === 5).length;
    const four = bodies.filter(c => c.level! + delta === 4).length + external;
    if (four >= 2 && this.rank4s().length < 2) return 180;
    if (five >= 2 && this.extra(C.brave) && !this.live(C.brave) &&
        (this.ready(C.skip) || !this.extra(C.knight) || this.rumReach && this.grave.some(rrXyz))) return 145;
    return -1;
  }

  private host(c: Card) {
    if (!mats(c).length) return -Infinity;
    if (this.reserveArsenal(c)) return 272 - mats(c).length * 8;
    if (c.code === C.rebellion && this.pPlan) return mats(c).length === 2 && this.ready(C.launch) &&
      !this.ready(C.phantomForce) && this.own && this.monsters.some(face) ? 64 : 224;
    if (c.code === C.requiem && mats(c).filter(x => x !== C.rebellion).length <= 1 ||
        c.code === C.arc && mats(c).filter(printedRank).length <= 1 || c.code === C.arsenal && mats(c).length === 1 &&
        mats(c).some(x => RR.has(x)) || c.code === C.satellite && mats(c).length === 1) return -70;
    return (disabled(c) ? 170 : BOSSES.has(c.code) ? 58 : 127) + mats(c).length * 4;
  }

  private material(c: Card, source: number) {
    if (c.controller !== 0 || c.location !== L.MZ) return -Infinity;
    if (source === C.airRaid) return rrXyz(c) && rank(c) <= 5 && !this.immune(c) ? 125 - Number(c.code === C.brave) * 37 : -Infinity;
    if (isLinkSummon(source)) {
      if (this.canFloatArsenal(c) && (mats(c).length === 1 || this.used(C.arsenal, 0) || disabled(c) ||
            !this.deck.main.some(id => PRINTED[id]?.[4] === WINGED && PRINTED[id]?.[1] === 4 && this.deckLeft(id)))) return 250;
      if (c.code === C.rusty || c.code === C.rebellion && this.pPlan) return -Infinity;
      if (c.code === C.wise) {
        const unlocksRequiem = this.pPlan && this.live(C.rebellion) &&
          !this.ready(C.phantomForce) && this.deckLeft(C.phantomForce);
        const unlocksKali = this.kPlan && this.live(C.arsenal) && !this.ready(C.launch);
        return source === C.rusty && (unlocksRequiem || unlocksKali && this.used(C.wise, 1)) ? 166 : -Infinity;
      }
      if (c.code === C.force && !disabled(c) && mats(c).length && !this.used(C.force, 0) && !this.obs.drawLocked)
        return -Infinity;
      if (c.code === C.force && this.rumReach && !this.grave.some(x => x.code === C.force)) return 180;
      if (c.code === C.brave) {
        if (this.rumReach && this.board.some(x => x.code === C.satellite)) return 172;
        return -Infinity;
      }
    }
    if (BOSSES.has(c.code) && !disabled(c)) return -Infinity;
    if (c.code === C.mimicry && !this.used(C.mimicry, 0, L.GY)) return 177;
    if (c.code === C.fuzzy && this.obs.rrOnly) return 165;
    if (c.code === C.wing) return source === C.rebellion ? 122 : 154;
    return 115 + Number(disabled(c)) * 20 - atk(c) / 100;
  }

  private detach(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    if (c.location === L.MZ) return this.host(c);
    if (source === C.requiem && c.code === C.rebellion) return -220;
    if (source === C.arc && printedRank(c.code) && (PRINTED[c.code]?.[5] ?? 0) & DARK) return -195;
    if (source === C.arsenal && this.kPlan && this.launchReachable()) {
      if (c.code === C.wing && this.wingUnused() && !this.has(this.hand, C.wing) && !this.has(this.grave, C.wing)) return 290;
      if (printedRank(c.code) && RR.has(c.code) && this.rumReach) return 179;
    }
    if (source === C.brave && c.code === C.wing && this.kPlan && this.wingUnused() &&
        !this.has(this.hand, C.wing) && !this.has(this.grave, C.wing)) return 252;
    if (source === C.knight && this.extra(C.brave) && !(this.canBattle && this.extra(C.arc) && this.arcGain() > 0)) {
      const knight = this.board.find(x => x.code === C.knight && mats(x).includes(c.code));
      const bird = (code: number) => PRINTED[code]?.[4] === WINGED;
      if (bird(c.code) && knight && mats(knight).filter(bird).length === 1) return -120;
    }
    if (source === C.arsenal && RR.has(c.code)) return 15 + Number(c.code === C.mimicry) * 12;
    if (source === C.brave && this.rumReach && c.code === C.knight &&
        this.grave.some(x => x.code === C.force && rank(x) === 4) && this.extra(C.rising)) return 255;
    if (c.code === C.mimicry && !this.obs.drawLocked && !this.used(C.mimicry, 0, L.GY)) return 245;
    if (c.code === C.wing && !this.used(C.wing, 0, L.GY)) return 194;
    if (c.code === C.fuzzy && this.obs.rrOnly) return 185;
    if (c.code === C.noir) return 145;
    if (c.code === C.vulture || c.code === C.bloom) return 153;
    if (c.code === C.brave || c.code === C.wing) return 28;
    if (printedRank(c.code)) return this.rumReach ? 174 : 63;
    return 93;
  }

  private dump(c: Card, source: number) {
    if (source === C.rusty && !PK.has(c.code)) return -Infinity;
    if (c.code === C.wing && this.wingUnused() && !this.has(this.grave, C.wing) && !this.has(this.hand, C.wing) &&
        (this.kPlan && this.launchReachable() && this.board.some(x => x.code === C.arsenal && mats(x).length === 1) ||
         this.pPlan && this.live(C.rebellion) && !this.grave.some(x => (x.attribute ?? 0) & DARK))) return 270;
    if (c.code === C.mimicry && !this.obs.drawLocked && !this.used(C.mimicry, 0, L.GY)) return 250;
    if (c.code === C.wing && !this.used(C.wing, 0, L.GY)) return this.board.some(x => xyz(x)) ? 235 : 189;
    if (c.code === C.boots) return !this.ready(C.launch) && this.deckLeft(C.launch) && source !== C.rusty ? 229 :
      this.deckLeft(C.fog) && this.has(this.grave, C.wing) ? 246 : 130;
    if (c.code === C.cloak) return this.deckLeft(C.boots) || this.deckLeft(C.wing) ? 202 : 98;
    if (c.code === C.bloom && !this.board.length && !this.used(C.bloom, 0, L.GY)) return 225;
    if (c.code === C.fuzzy && this.obs.rrOnly && !this.obs.drawLocked) return 205;
    if (c.code === C.vulture && this.grave.some(x => oneOf(x.code, C.risingForce, C.glorious, C.claw))) return 203;
    if (c.code === C.glorious) return 175;
    if (c.code === C.noir || c.code === C.readiness) return 152;
    return 75;
  }

  private cost(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    if (source === C.airRaid || source === C.raidForce) {
      if (source === C.airRaid && !RUM.has(c.code)) return -Infinity;
      if (source === C.airRaid && c.code === C.launch && (this.kPlan || this.pPlan)) return -180;
      if (source === C.airRaid && c.code === C.risingForce && this.rumReach) return -145;
      if (source === C.airRaid && c.code === C.skip && this.extra(C.arsenal)) return -25;
    }
    if (c.location === L.MZ) {
      const guarded = guardBossCostScore(c, source, x => BOSSES.has(x.code));
      if (guarded !== undefined) return guarded;
      if (this.rank4s().length <= 2 && c.level === 4 && this.main && !disabled(c)) return -45;
      if (c.code === C.arsenal) return -190;
      return disabled(c) ? 150 : 44 - atk(c) / 90;
    }
    if (c.location === L.SZ) return this.chains.some(e => e.owner === 0 && e.card !== source && e.card === c.code &&
      e.sequence === c.sequence && e.location === L.SZ && !((c.type ?? 0) & 0xe0000)) ? 235 :
      SETTABLE.has(c.code) ? -20 : 106;
    if (c.location === L.GY) {
      if (c.code === C.mimicry && this.own && this.main && !this.obs.drawLocked && !this.used(C.mimicry, 0, L.GY)) return -75;
      if (rrXyz(c) && (this.rumReach || IMMUNE.has(c.code))) return -165;
      if (c.code === C.wing && !this.used(C.wing, 0, L.GY) || c.code === C.bloom && !this.used(C.bloom, 0, L.GY)) return -53;
      return this.used(c.code, 0, L.GY) ? 169 : 105;
    }
    const duplicate = this.hand.some(x => !same(c, x) && x.code === c.code);
    if (source === C.droplet && (c.code === C.wing || c.code === C.mimicry) && !this.used(c.code, 0, L.GY))
      return c.code === C.wing ? 219 : 208;
    if (duplicate) return 156;
    if ((RUM.has(c.code) || c.code === C.tribute) && (this.main || this.state.phase === END)) return -85;
    if (HAND_TRAPS.has(c.code)) return this.used(c.code, 0, L.HAND) ? 127 : 83;
    return 131 - this.handValue(c) / 2;
  }

  private copyValue(c: Card, host = this.board.find(x => x.code === C.rising)) {
    const remaining = mats(host ?? cardOf(C.rising, L.MZ)).length - 3;
    if (host && remaining < 0) return -Infinity;
    if (c.code === C.revolution) {
      const profitable = this.monsters.some(x => this.revolutionZero(x) && !reflects(x) && host &&
        publicBattleAttackValue(host, { ...x, attack: 0, defense: 0 }, this.ctx) > 0 &&
        (this.battleValue(host, x) <= 0 || ((x.position ?? 1) & P.ATTACK) &&
          atk(host) >= this.state.lp[1] && atk(host) - atk(x) < this.state.lp[1]));
      if (profitable) return 255;
      return this.monsters.length >= 2 && remaining >= 1 ? 195 : 78;
    }
    if (host && remaining < 1) return 70;
    if (c.code === C.ultimate) return this.canBattle ? 220 : 70;
    if (c.code === C.arsenal) return this.deckLeft(C.tribute) && this.board.length < 5 ? 167 : 70;
    if (c.code === C.satellite) return this.monsters.some(x => !this.immune(x)) ? 149 : 60;
    return c.code === C.brave || c.code === C.force ? 138 : 54;
  }

  private recover(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    if (xyz(c)) {
      if (c.code === C.arsenal && this.kPlan && this.ready(C.launch)) return 249;
      if (source === C.magician) return rrXyz(c) && !IMMUNE.has(c.code) ?
        130 + Number(this.rumReach && this.grave.some(x => !same(x, c) && rank(x) + rank(c) === 13)) * 65 : 80;
      if (IMMUNE.has(c.code)) return this.destination(c.code, source);
      return 112 + atk(c) / 75;
    }
    return this.handValue(c) + Number(c.code === C.tribute && source !== C.strangle) * 35;
  }

  private source() {
    const desc = this.p.description || 0;
    const explicit = resolvePromptCardCode(this.p);
    const described = Math.floor(desc / 16);
    const named = !!PRINTED[described] || this.cards.some(x => x.code === described);
    const solving = this.obs.solving, intent = this.obs.intent, top = this.obs.chain.at(-1);
    const selecting = oneOf(this.p.opcode, 15, 26, 143);
    const hint = typeof this.p.hint === 'number' ? this.p.hint : this.obs.hint;
    const confirmed = selecting ? (solving?.controller === 0 ? solving :
      top?.controller === 0 && (hint === H.destroy && top.code === C.rusty ||
        top.code === C.phantomForce && [H.banish, H.target, H.summon, C.phantomForce * 16 + 1].includes(hint)) ? top : undefined) : undefined;
    const actor = confirmed?.code || explicit || (named ? described : 0) ||
      (this.p.opcode === 143 && hint === C.phantomForce * 16 + 1 ? C.phantomForce : 0) ||
      solving?.code || intent?.card.code || this.obs.hintSource || top?.code || 0;
    const link = confirmed || solving;
    const actorDesc = desc || (link && link.code === actor ? link.desc : intent && intent.card.code === actor ? intent.desc : 0);
    const copied = Math.floor(actorDesc / 16);
    const code = actor === C.rising && RR.has(copied) && printedRank(copied) ? copied : actor;
    const index = effectIndex(code, actorDesc);
    const location = this.p.card?.location || (link && link.code === actor ? link.location :
      intent && intent.card.code === actor ? intent.card.location : undefined);
    return { code, index, location };
  }

  private selectionScore(c: Card, code: number, index: number, location: number | undefined, hint: number, material: boolean) {
    const enemy = c.controller === 1;
    const ownLink = this.obs.solving ?? this.obs.chain.at(-1);
    if (material) return this.material(c, code);
    if (hint === H.detach || hint === H.detachFrom || c.location & L.OVERLAY) return this.detach(c, code);
    if (hint === H.discard || hint === H.release || code === C.droplet && hint === H.grave ||
        hint === H.banish && (code === C.phantomForce || code === C.skip || code === C.raidForce)) return this.cost(c, code);
    if (code === C.rising && (index === 1 || c.location === L.GY && hint === H.target)) {
      const host = this.board.find(x => x.code === C.rising && (ownLink?.code !== C.rising || x.sequence === ownLink.sequence));
      // The native targeting prompt follows payment of the three materials.
      const beforeCost = host && { ...host, overlays: [...mats(host), 0, 0, 0] };
      return !enemy && rrXyz(c) ? this.copyValue(c, beforeCost) : -Infinity;
    }
    if (code === C.claw && hint === H.self)
      return !enemy && rrXyz(c) ? Number(!this.immune(c)) * 120 + atk(c) / 100 : -Infinity;
    if (code === C.called) {
      if (!enemy) return -Infinity;
      const foe = [...this.chains].reverse().find(e => e.owner === 1);
      if (foe && foe.card === c.code && foe.location === c.location && foe.sequence === c.sequence) return 520;
      if (foe?.targets?.some(t => same(c, t))) return 480;
      return foe?.card === c.code ? 400 : publicGraveRemovalValue(c, this.ctx);
    }
    if (code === C.droplet || code === C.imperm || code === C.veiler || code === C.fog && c.location === L.MZ ||
        code === C.glorious && c.location !== L.GY && c.location !== L.BANISHED)
      return enemy ? this.negate(c, [...this.chains].reverse().find(e => e.owner === 1), code !== C.droplet) : -Infinity;
    if (code === C.satellite && c.location === L.MZ || (code === C.rebellion || code === C.requiem) && hint === H.face) {
      const active = this.atkLink;
      if (!enemy) return -Infinity;
      if (this.immune(c) || this.reflectsDamage(c)) return code === C.rebellion && this.pPlan && this.ready(C.launch) ? 10 : -Infinity;
      return 80 + atk(c) / 20 + Number(!!active && [active.attacker, active.target].some(a => a && same(a, c))) * 180;
    }
    if (code === C.cloak && hint === H.face && c.location === L.MZ)
      return !enemy && !this.immune(c) && c.code !== C.cloak ? 70 + Math.max(0, this.attackValue({ ...c, attack: atk(c) + 800 })) / 4 : -Infinity;
    if (code === C.sp) {
      if (enemy) return c.location === L.GY ? publicGraveRemovalValue(c, this.ctx) : this.remove(c, 'banish');
      if (index === 1 && !this.immune(c)) {
        const liveTargets = this.chains.filter(e => e.owner === 1 && !e.disabled)
          .flatMap(e => e.targets ?? [])
          .filter(t => t.controller === 0 && t.location === L.MZ);
        const saved = this.obs.spProtect.turn === this.state.turn ? this.obs.spProtect.targets : [];
        const protect = liveTargets.length ? liveTargets : saved;
        if (protect.some(t => same(c, t)))
          return 420 + Number(BOSSES.has(c.code)) * 120 + atk(c) / 100;
        return guardBossCostScore(c, code, x => BOSSES.has(x.code)) ?? 82;
      }
      return index === 0 ? -170 : -Infinity;
    }
    if (hint === H.destroy || code === C.typhon || code === C.cyclone) {
      if (enemy) return this.remove(c, code === C.typhon ? 'return' : code === C.cyclone ? 'banish' : 'destroy', code !== C.typhon) +
        ((code === C.airRaid || code === C.revolution) && face(c) && this.remove(c) > 0 ?
          atk(c) / (code === C.airRaid ? 32 : 64) + Number(atk(c) / (code === C.airRaid ? 1 : 2) >= this.state.lp[1]) * 280 : 0);
      if ((code === C.rusty || code === C.iron) && c.code === C.iron && face(c) && this.canPopOwnIron()) return 60;
      if (ownLink?.controller === 1 || code === C.typhon) return this.cost(c, code);
      return this.immune(c) ? 0 : -Infinity;
    }
    if (hint === H.grave && c.location === L.DECK) return !enemy ? this.dump(c, code) : -Infinity;
    if (code === C.pain && c.location === L.MZ)
      return !enemy && RR.has(c.code) && this.painDamage(c) < this.state.lp[0] ?
        Number(c.level === 4) * 300 + Number(c.level === 5 && this.extra(C.brave)) * 250 - this.painDamage(c) / 10 : -Infinity;
    if (code === C.noir && c.location === L.MZ) {
      const compatible = this.deck.main.filter(id => RR.has(id) && this.deckLeft(id) &&
        (cardOf(id, L.DECK).level ?? 0) > 0 && cardOf(id, L.DECK).level !== c.level);
      return !enemy ? Math.max(0, ...compatible.map(id => this.handValue(cardOf(id, L.HAND)))) : -Infinity;
    }
    if (code === C.replica && c.location === L.MZ)
      return !enemy && this.deckLeft(c.code) ? this.handValue(c) + Number(c.level === 4) * 70 : -Infinity;
    if (hint === H.equip && c.location === L.MZ && (code === C.mace || RR.has(c.code))) {
      if (enemy) return -260 - atk(c) / 100;
      if (this.immune(c)) return 4;
      const gain = Math.max(0, this.attackValue({ ...c, attack: atk(c) + 1000 }));
      return 75 + gain / 4 + atk(c) / 100 + Number(BOSSES.has(c.code)) * 25;
    }
    if (code === C.launch && (location === L.GY || hint === H.material)) {
      if (enemy || c.code === C.arsenal && this.kPlan || c.code === C.rebellion && this.pPlan || this.immune(c)) return -Infinity;
      return c.location === L.HAND ? this.cost(c, code) : this.host(c) + Number(c.code === C.requiem) * 145;
    }
    if (hint === H.deck && code === C.roost)
      return !enemy ? (c.location === L.BANISHED ? 160 : 90) + Number(this.obs.isImproperXyz(c)) * 120 -
        Number(rrXyz(c) && this.rumReach) * 70 - Number(oneOf(c.code, C.wing, C.bloom, C.vulture)) * 40 : -Infinity;
    if (c.location === L.EXTRA)
      return !enemy && (code !== C.airRaid || c.code === C.revolution) ? this.destination(c.code, code, this.obs.subjects) : -Infinity;
    if (hint === H.set || hint === H.hand && !((c.type ?? 0) & 1))
      return enemy ? -Infinity : this.spellValue(c.code, code) - Number(this.ready(c.code)) * 145;
    // The core has already checked revival eligibility for these offered instances.
    if (hint === H.summon && (c.location === L.GY || c.location === L.BANISHED)) return this.recover(c, code);
    if (!enemy && (c.location === L.DECK || c.location === L.HAND)) {
      if (hint === H.summon) {
        if (!this.legalSummon(c)) return -Infinity;
        if (code === C.wise) return (c.level === 4 ? 150 : 60) + this.dump(c, C.tribute) / 4;
        if (code === C.arsenal) return this.handValue(c) + Number(c.code === C.tribute && !this.used(C.tribute, 0)) * 95;
        return this.handValue(c) + Number(c.level === 4 && code !== C.replica) * 45;
      }
      if (hint === H.hand) return this.searchMonster(c, code);
      if (code === C.simorgh && c.code === C.simorgh) return 105;
    }
    if (!enemy && hint === H.hand) return this.recover(c, code);
    if (ownLink?.controller === 1 && !enemy) return this.cost(c, code);
    return -Infinity;
  }

  private pickRoutes(cards: Card[], selected: Card[], code: number, min: number, max: number) {
    if (cards.length && cards.every(c => c.location === L.EXTRA)) {
      const bases = this.obs.subjects;
      const route = this.routes(code, bases.length ? bases : undefined, cards.map(c => c.code), this.obs.rumCost, [], 99, true)[0];
      if (route) return { indices: [cards.findIndex(c => c.code === route.target)], code: route.target };
      // A target chosen by the core can have moved (grave revival before stacking). The offered Extra group still fixes legality.
      if (!bases.length && oneOf(code, C.shave, C.death, C.skip, C.raidForce, C.revolutionForce)) {
        const allowed = best(cards, c => this.destination(c.code, code))[0];
        if (allowed && Number.isFinite(allowed.score)) return { indices: [allowed.index], code: allowed.card.code };
      }
      return undefined;
    }
    const route = this.routes(code, cards, undefined, this.obs.rumCost, selected, max, true)
      .find(r => r.base.length >= min && r.base.length <= max);
    if (!route) return undefined;
    const indices = route.base.flatMap(x => cards.indexOf(x) >= 0 ? [cards.indexOf(x)] : []);
    if (this.p.opcode === 26 && this.p.finishable && !indices.length) {
      this.obs.subjects = route.base;
      this.obs.rememberRankSelection(code);
      return { indices: [], code: route.target };
    }
    if (this.p.opcode === 26 && !indices.length) return undefined;
    this.obs.subjects = route.base;
    this.obs.rememberRankSelection(code);
    return { indices, code: route.target };
  }

  private forcedSelectionValue(c: Card, code: number, hint: number, material: boolean) {
    if (c.location === L.EXTRA) return (this.destination(c.code, code, this.obs.subjects) || 0);
    if (c.controller === 1) return hint === H.equip ? -600 : 80 + this.remove(c);
    if (hint === H.destroy && this.immune(c)) return 240;
    if (material || hint === H.destroy) {
      if (BOSSES.has(c.code)) return -450;
      if (c.code === C.rebellion && this.pPlan) return -340;
      if (c.code === C.wise || c.code === C.rusty || c.code === C.brave) return -260;
      if (c.location === L.SZ && RUM.has(c.code)) return -320;
      if (c.location === L.SZ && SETTABLE.has(c.code)) return -210;
    }
    return this.cost(c, code);
  }

  private select() {
    const source = this.source(), hint = typeof this.p.hint === 'number' ? this.p.hint : this.obs.hint;
    const { code, index, location } = source;
    const op = this.p.opcode;
    if (!Array.isArray(this.p.cards)) this.fail('missing selection candidates');
    const cards = this.p.cards!.map(c => this.detail(c));
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!num(min, 0, 255) || !num(max, 0, 255) || op !== 20 && min > max)
      this.fail('invalid selection bounds');
    if (op === 15 && (hint === H.attack || this.obs.intent?.action === 'attack') &&
        isBattleAttackTargetPrompt(this.own, this.battle, this.chains.length, min, max, cards)) {
      const attacker = this.atkLink?.attacker ?? this.obs.intent?.card;
      if (!attacker || attacker.location !== L.MZ) this.fail('missing attacker');
      const target = best(cards, c => this.battleValue(attacker, c))[0];
      if (target.score <= 0 && this.p.cancelable) {
        this.obs.refusedAttacks.add(attacker.sequence);
        return this.emit({ cancel: true }, '放弃无安全目标的攻击', attacker.code);
      }
      this.obs.attack = { attacker, target: target.card };
      return this.emit({ indices: [target.index] }, target.score > 0 ? '攻击有收益的对象' : '选择强制战斗中损失最低的对象', target.card.code);
    }
    const pool = [...cards, ...selected];
    const detach = hint === H.detach || hint === H.detachFrom || pool.length > 0 && pool.every(c => c.location & L.OVERLAY);
    const allOwnField = pool.length > 0 && pool.every(c => c.controller === 0 && c.location === L.MZ);
    const summon = this.obs.intent?.action === 'special';
    const material = !detach && (op === 20 || allOwnField &&
      (hint === H.material || hint === H.link || summon && !hint || op === 26 && !code));
    const gyAlternate = location === L.GY || (code === C.skip || code === C.raidForce) && index === 1;
    const rumSelection = !detach && !material && !gyAlternate && !oneOf(hint, H.banish, H.grave, H.hand, H.set) &&
      (RUM.has(code) || code === C.knight) &&
      (pool.length > 0 && pool.every(c => xyz(c) && !(c.location & L.OVERLAY)) ||
        code === C.risingForce && !cards.length && selected.length > 0);
    if (rumSelection) {
      const picked = this.pickRoutes(cards, selected, code, min, max);
      if (picked) {
        if (op === 26 && !picked.indices.length) return this.emit({ cancel: true }, '确认阶级合计与场上素材', picked.code);
        if (cards[picked.indices[0]]?.location === L.EXTRA) this.obs.summonCode = picked.code;
        return this.emit({ indices: op === 26 ? picked.indices.slice(0, 1) : picked.indices }, '选择与升阶终点匹配的素材或怪兽',
          cards[picked.indices[0]]?.code ?? picked.code);
      }
      if (this.p.cancelable && (op !== 26 || !this.p.finishable))
        return this.emit({ cancel: true }, '退出当前无法接续的可选升阶', code);
    }
    if (!pool.length && min > 0) this.fail('empty required selection');
    const score = (c: Card) => detach ? this.detach(c, code) :
      rumSelection && c.location === L.MZ && code === C.phantomForce ?
        180 + Number(c.code === C.rebellion && this.pPlan && this.obs.rumCost === 1) * 80 - (BOSSES.has(c.code) ? 55 : 0) :
        this.selectionScore(c, code, index, location, hint, material);
    const ranked = best(cards, score);
    const completion = material && isLinkSummon(code) && (selected.length || this.obs.intent?.action === 'special' || hint === H.link) ?
      this.linkMaterials(code, cards, selected) : undefined;
    const forced = () => [...ranked].sort((a, b) => {
      const aFinite = Number.isFinite(a.score), bFinite = Number.isFinite(b.score);
      if (aFinite !== bFinite) return aFinite ? -1 : 1;
      const delta = aFinite ? b.score - a.score : 0;
      return delta || this.forcedSelectionValue(b.card, code, hint, material) -
        this.forcedSelectionValue(a.card, code, hint, material) || a.index - b.index;
    });
    if (op === 26) {
      const goal = code === C.bloom && location === L.GY ? Math.min(max, 2) : min;
      if (this.p.finishable && selected.length >= goal)
        return this.emit({ cancel: true }, '提交已完成的卡片组合', selected[0]?.code);
      if (this.p.finishable && (material && isLinkSummon(code) || !ranked.some(x => x.score > 0)))
        return this.emit({ cancel: true }, '提交原核认可的卡片组合', selected[0]?.code);
      const candidate = ranked.find(x => x.score > 0 &&
        (!(material && isLinkSummon(code)) || completion?.some(c => same(c, x.card))));
      if (candidate && selected.length < max)
        return this.emit({ indices: [candidate.index] }, '选择能完成当前组合的素材或对象', candidate.card.code);
      if (this.p.finishable) return this.emit({ cancel: true }, '提交原核认可的卡片组合', selected[0]?.code);
      if (this.p.cancelable) {
        if (material && this.obs.intent?.action === 'special') this.obs.cancelledSummons.add(this.summonKey(code));
        return this.emit({ cancel: true }, '取消会损失关键组件的可选召唤或效果', code);
      }
      const required = selected.length < max ? forced()[0] : undefined;
      if (required) return this.emit({ indices: [required.index] }, '从原核候选中选取损耗最低的必选素材', required.card.code);
      const undo = best(selected, c => -score(c))[0];
      if (undo) return this.emit({ indices: [cards.length + undo.index] }, '调整已选素材以完成原核选择', undo.card.code);
      return this.fail('empty mandatory toggle');
    }
    if (op === 20) {
      const cap = Math.min(max, ranked.length);
      const maxFinite = ranked.reduce((bestScore, x) => Number.isFinite(x.score) ? Math.max(bestScore, x.score) : bestScore, 0);
      const base = maxFinite + 1;
      const byTribute = new Map<number, number>();
      const pool = ranked.filter(x => {
        const t = x.card.tribute ?? 1;
        const seen = byTribute.get(t) ?? 0;
        if (seen >= cap) return false;
        byTribute.set(t, seen + 1);
        return true;
      });
      const suffixMax = new Array<number>(pool.length + 1).fill(0);
      for (let i = pool.length - 1; i >= 0; i--) suffixMax[i] = suffixMax[i + 1]! + Math.max(0, pool[i]!.card.tribute ?? 1);
      let bestCombo: typeof pool | undefined;
      let bestNegInf = Infinity;
      let bestCost = Infinity;
      let bestSum = Infinity;
      const picked: typeof pool = [];
      const search = (start: number, sum: number, negInf: number, cost: number) => {
        if (picked.length > 0 && sum >= min) {
          const better = !bestCombo || negInf < bestNegInf || negInf === bestNegInf && (
            cost < bestCost || cost === bestCost && (picked.length < bestCombo.length ||
              picked.length === bestCombo.length && sum < bestSum));
          if (better) {
            bestCombo = [...picked];
            bestNegInf = negInf;
            bestCost = cost;
            bestSum = sum;
          }
          return;
        }
        if (picked.length >= cap || start >= pool.length || sum + suffixMax[start]! < min) return;
        for (let i = start; i < pool.length; i++) {
          const item = pool[i]!;
          const isNegInf = item.score === -Infinity;
          const nextNegInf = negInf + Number(isNegInf);
          const nextCost = cost + (isNegInf ? 0 : base - item.score);
          if (nextNegInf > bestNegInf || nextNegInf === bestNegInf && nextCost > bestCost) continue;
          picked.push(item);
          search(i + 1, sum + (item.card.tribute ?? 1), nextNegInf, nextCost);
          picked.pop();
        }
      };
      search(0, 0, 0, 0);
      if (!bestCombo) this.fail('tribute count cannot be met');
      return this.emit({ indices: bestCombo.map(x => x.index) }, '按解放值提交素材', bestCombo[0]?.card.code);
    }
    if (ranked.length < min) this.fail('native selection has fewer candidates than required');
    if (ranked.filter(x => x.score > 0).length < min && this.p.cancelable)
      return this.emit({ cancel: true }, '保留可选效果的素材和终场资源', code);
    let amount = min;
    if (code === C.droplet && hint === H.grave) {
      const threats = this.monsters.filter(c => face(c) && this.negate(c, this.foeLink, false) >= 55).length;
      amount = Math.max(min, Math.min(max, threats, ranked.filter(x => x.score >= 70).length));
    } else if (!min && ranked[0]?.score > 0 && max > 0) amount = 1;
    const picked = forced().slice(0, amount);
    if (rumSelection && code === C.phantomForce && picked[0]?.card.location === L.MZ) {
      this.obs.subjects = picked.map(x => x.card);
      this.obs.rememberRankSelection(code);
    }
    if (code === C.rising && picked[0]?.card.location === L.GY && rrXyz(picked[0].card))
      this.obs.copyTarget = picked[0].card;
    if (hint === H.summon || picked[0]?.card.location === L.EXTRA) this.obs.summonCode = picked[0]?.card.code ?? 0;
    return this.emit({ indices: picked.map(x => x.index) }, detach ? '取除收益较高且保留终场效果的素材' :
      '选择符合当前效果和资源计划的卡', picked[0]?.card.code);
  }

  private commandScore(choice: Choice) {
    const act = action(choice, this.p.opcode);
    if (!act) this.fail(`unknown command ${choice.value}`);
    const c = choice.card && this.detail(choice.card);
    switch (act) {
      case 'pass': return 0;
      case 'end': return 55;
      case 'main2': return 54;
      case 'shuffle': return -Infinity;
      case 'battle':
        if (!this.canBattle) return -Infinity;
        if (this.battleLethal) return 400;
        return this.board.some(x => ((x.position ?? 1) & P.ATTACK) && this.attackValue(x) > 0) ? 87 : -Infinity;
      case 'setMonster': return this.board.length || !c || HAND_TRAPS.has(c.code) && this.hand.length > 1 ? -Infinity :
        (c.defense ?? 0) >= 1300 ? 58 : -Infinity;
      case 'position': return this.canBattle && c && (c.position ?? 1) & P.DEFENSE && this.attackValue(c) > 0 ? 91 : -Infinity;
    }
    if (!c || c.controller !== 0) return this.fail(`invalid card for ${act}`);
    switch (act) {
      case 'attack': {
        const value = this.attackValue(c, !!c.direct);
        return value > 0 ? 55 + value : -Infinity;
      }
      case 'activate': return this.respond(c, description(choice));
      case 'normal':
        return guardNormalSummon(c.code, c.level ?? 0) ?? (HAND_TRAPS.has(c.code) ||
          !this.canPayTax([L.HAND], false, false) ? -Infinity : this.handValue(c, true));
      case 'flip': return RR.has(c.code) ? 140 : -Infinity;
      case 'special':
        if (!this.legalSummon(c)) return -Infinity;
        const decisive = c.location === L.EXTRA && this.canBattle && !this.monsters.length && !this.obs.noDirectAttack &&
          atk(c) >= this.state.lp[1] && !this.battleLethal;
        const interruption = c.location === L.EXTRA && oneOf(c.code, C.requiem, C.nightmare) && !this.live(c.code);
        if (!this.canPayTax([c.location], decisive || interruption)) return -Infinity;
        return c.location === L.EXTRA ? this.extraScore(c) : this.handValue(c);
      case 'setSpell':
        if (!SETTABLE.has(c.code) || this.has(this.backrow, c.code)) return -Infinity;
        if (c.code === C.shade && this.own && this.rank4s().length === 1 && !this.grave.some(x => x.type! & 4)) return 180;
        if (c.code === C.risingForce || c.code === C.launch) return this.routes(c.code)[0] || this.kPlan || this.pPlan ? 132 : 101;
        if (oneOf(c.code, C.claw, C.glorious, C.gust, C.imperm, C.fog, C.limit)) return 112;
        if (c.code === C.evenly && !this.board.length && !this.backrow.length) return -Infinity;
        return 80;
      default: return this.fail('unhandled command');
    }
  }

  private command() {
    if (!this.choices.length && !(this.p.opcode === 16 && this.p.cancelable && !this.p.forced)) this.fail('empty native menu');
    const forced = this.p.forced || this.choices.some(x => x.card?.forced);
    const list = this.choices.some(x => x.card?.forced) ? this.choices.filter(x => x.card?.forced) : this.choices;
    const scored = best(list, c => this.commandScore(c));
    let chosen = scored.find(x => forced ? !!x.card.card : x.score >= 0)?.card;
    if (!chosen && (this.p.opcode === 16 || this.p.opcode === 13) && this.p.cancelable && !forced)
      return this.emit({ cancel: true }, '保留当前窗口的连锁资源');
    if (!chosen && this.p.opcode === 10 && !this.choices.some(c => ['end', 'main2'].includes(action(c, 10) ?? ''))) {
      chosen = best(this.choices.filter(c => action(c, 10) === 'attack' && !!c.card),
        c => Math.max(...this.monsters.map(x => this.battleValue(this.detail(c.card!), x))))[0]?.card;
    }
    if (!chosen && this.p.opcode === 11) {
      chosen = this.choices.find(c => action(c, 11) === 'battle') ??
        this.choices.find(c => action(c, 11) === 'shuffle') ?? scored[0]?.card;
    }
    if (!chosen) this.fail('native menu has no supported legal decision');
    const act = action(chosen, this.p.opcode)!;
    this.obs.clearSelection();
    this.obs.intent = chosen.card ? { action: act, card: this.detail(chosen.card), desc: description(chosen) } : undefined;
    if (chosen.card && act === 'attack') this.obs.attack = { attacker: chosen.card };
    if (act === 'normal') this.obs.normal = true;
    const reasons: Record<Action, string> = {
      normal: '通常召唤展开组件', special: '执行当前可成立的额外或手卡路线', setMonster: '盖放防御怪兽',
      position: '转为有收益的攻击表示', setSpell: '准备对手回合的干扰或升阶', activate: '发动当前路线所需的效果',
      battle: '进入可获利的战斗阶段', attack: '选择可获利的攻击者', main2: '进入主要阶段二',
      end: '完成本回合可用路线', pass: '保留连锁资源', shuffle: '洗切手卡', flip: '反转展开素材',
    };
    return this.emit({ value: chosen.value }, forced ? '处理原核强制发动' : reasons[act], chosen.card?.code);
  }

  private yesNo() {
    const { code, index, location } = this.source();
    if (!code || !PRINTED[code]) {
      return this.fail(`unknown yes/no source ${code}, description=${this.p.description}`);
    }
    const c = this.p.card ? this.detail(this.p.card) : this.cards.find(x => x.controller === 0 && x.code === code &&
      (location === undefined || x.location === location)) ?? cardOf(code, location ?? L.MZ);
    const yes = this.p.opcode === 13 && this.p.description === C.typhon * 16 ?
      this.obs.intent?.action === 'special' && this.obs.intent.card.code === C.typhon :
      code === C.airRaid && index === 0 ? this.extraScore(cardOf(code, L.EXTRA)) > 80 :
      this.respond(c, this.p.description ?? (index >= 0 ? code * 16 + index : 0)) > 0;
    return this.emit({ value: Number(yes) }, yes ? '采用当前窗口有收益的效果' : '保留当前窗口的效果资源', code);
  }

  private option() {
    const ids = this.choices.map(description);
    if (!ids.length) this.fail('empty native option menu');
    const noir = ids.every(x => effectIndex(C.noir, x) === 0 || effectIndex(C.noir, x) === 1);
    const preferred = noir ? best(this.choices, x => this.levelShift(effectIndex(C.noir, description(x)) === 0 ? 1 : -1))[0]?.card :
      this.choices.length === 1 && ids[0] > 0 ? this.choices[0] : undefined;
    if (!preferred) this.fail(`unknown option descriptions ${ids.join(',')}`);
    return this.emit({ value: preferred!.value }, '选择能补齐超量素材的等级分支', noir ? C.noir : this.source().code);
  }

  private announceNumber() {
    const { code } = this.source();
    const offered = this.choices.map(c => ({ choice: c, count: /^\d+$/.test(c.label) ? Number(c.label) : 0 }));
    if (!offered.length || offered.some(c => !num(c.count, 1, 99))) return this.fail('invalid native numeric declaration');
    if (code !== C.phantomForce && offered.length > 1) this.fail('unknown numeric declaration');
    const route = code === C.phantomForce ? this.routes(code).find(r => offered.some(o => o.count === r.cost)) : undefined;
    const option = offered.find(o => o.count === route?.cost) ?? best(offered, o => -o.count)[0].card;
    if (code === C.phantomForce) {
      this.obs.rumCost = option.count;
      this.obs.rememberRankSelection(code);
    }
    return this.emit({ value: option.choice.value }, '按原核索引宣言当前路线的升阶差值', code);
  }

  private announceCrossout() {
    if (this.source().code !== C.crossout) this.fail('unknown card declaration');
    const filters = this.p.filters ?? [];
    const exact = filters.filter((id, i) => num(id, 1, 0x3fffffff) && filters[i + 1] === 0x40000100);
    const confirmed = this.p.announceCards?.map(c => c.code) ?? [];
    const candidates = exact.length ? exact : confirmed.length ? confirmed.filter(id => this.deckLeft(artworkCode(id))) :
      this.deck.main.filter(id => this.deckLeft(id));
    const link = [...this.chains].reverse().find(e => e.owner === 1);
    const card = best(candidates, id => {
      const code = artworkCode(id);
      if (link?.card === code) return 1000;
      return Number(this.monsters.some(c => c.code === code)) * 120 + Number(HAND_TRAPS.has(code)) * 65 -
        this.handValue(cardOf(code, L.HAND)) / 10;
    })[0]?.card;
    if (!card) return this.fail('Crossout has no legal declaration');
    return this.emit({ value: card }, '优先宣言对手发动且卡组仍有的卡名', artworkCode(card));
  }

  private places() {
    const places = this.p.places ?? [], count = Math.max(1, this.p.count ?? 1);
    if (!num(count, 1, places.length)) this.fail('invalid native places');
    const { code } = this.source();
    const summon = this.obs.summonCode || code;
    const links = this.board.filter(x => x.code === C.rusty || x.code === C.wise);
    const arrows = (c: Card) => {
      const markers = c.linkMarker ?? PRINTED[c.code]?.[3] ?? 0;
      const column = c.sequence === 5 ? 1 : c.sequence === 6 ? 3 : c.sequence;
      const offsets = c.sequence >= 5 ? [0x1, 0x2, 0x4] : [0x8, 0, 0x20];
      return offsets.flatMap((mask, i) => markers & mask ? [column + i - 1] : []);
    };
    const linked = links.flatMap(arrows), rusty = links.filter(c => c.code === C.rusty).flatMap(arrows);
    const activeRusty = this.live(C.rusty) && this.bestRemoval() > 0 && !this.used(C.rusty, 0);
    const ranked = best(places, x => {
      if (x.controller === 0 && x.location === L.SZ && this.obs.impermColumns.has(x.sequence)) return -1000;
      const col = this.spells.find(y => y.sequence + x.sequence === 4);
      return -Math.abs(x.sequence - 2) + (x.location === L.MZ ?
        x.sequence >= 5 ? (summon === C.wise || summon === C.rusty ? 30 : -12) :
          rusty.includes(x.sequence) && activeRusty && printedRank(summon) ? 22 :
            linked.includes(x.sequence) && !printedRank(summon) ? -5 : 0 :
        code === C.imperm && col ? 14 : col && !face(col) ? -12 : 0);
    });
    return this.emit({ indices: ranked.slice(0, count).map(x => x.index) }, '选择可利用连接箭头或纵列的区域', code);
  }

  private sum() {
    const cards = this.p.cards, mandatory = this.p.mandatory ?? [];
    const min = this.p.min ?? 0, target = this.p.target, mode = this.p.mode ?? 0;
    if (!cards || !num(target) || !num(min) || !num(mode, 0, 1) || !num(this.p.max ?? 0))
      return this.fail('malformed native sum');
    if (!mandatory.length && cards.length && cards.every(c => c.controller === 0 && c.location === L.GY)) {
      const indices = solveSelectSum(this.p);
      if (indices) return this.emit({ indices }, '提交满足原核数值的墓地素材', this.source().code);
      return this.fail('no valid native sum combination');
    }
    const max = Math.min(cards.length, this.p.max || cards.length);
    const weights = (c: Card) => {
      const n = (c.parameter ?? c.level ?? 0) >>> 0;
      return n & 0x80000000 ? [n & 0x7fffffff] : n >>> 16 ? [n & 0xffff, n >>> 16] : [n];
    };
    const code = this.source().code;
    const candidates = best(cards.map(c => this.detail(c)), c => this.material(c, code)).filter(x => Number.isFinite(x.score));
    if (mandatory.some(c => !Number.isFinite(this.material(this.detail(c), code)))) this.fail('invalid mandatory material');
    let picked: { indices: number[]; score: number } | undefined;
    const visit = (start: number, indices: number[], values: number[][], score: number) => {
      let sums = new Set([0]);
      for (const group of values) sums = new Set([...sums].flatMap(s => group.map(w => s + w)));
      if ((!mode && sums.has(target) && indices.length >= min) ||
          mode && Math.max(...sums) >= target && indices.length >= min) {
        if (!picked || indices.length < picked.indices.length || indices.length === picked.indices.length && score > picked.score)
          picked = { indices, score };
        return;
      }
      if (indices.length >= max || picked && indices.length >= picked.indices.length || Math.min(...sums) > target && !mode) return;
      for (let i = start; i < candidates.length; i++) {
        const x = candidates[i];
        visit(i + 1, [...indices, x.index], [...values, weights(x.card)], score + x.score);
      }
    };
    visit(0, [], mandatory.map(weights), 0);
    if (!picked) return this.fail('no valid native sum combination');
    return this.emit({ indices: picked.indices }, '提交满足原核数值的素材', code);
  }

  private emit(answer: NativeAnswer, reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private fail(reason: string): never {
    throw new Error(`RaidraptorPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn}, phase=${this.state.phase})`);
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0)
      this.fail('native RETRY or invalid prompt owner');
    if (this.p.opcode === 13 && (this.p.description === 30 || this.p.description === 31)) {
      const attacker = this.atkLink?.attacker;
      const direct = this.p.description === 31;
      const yes = !!attacker && attacker.controller === 0 && this.own && this.battle &&
        this.attackValue(attacker, direct) > 0;
      if (!yes && !direct && attacker?.controller === 0) this.obs.refusedAttacks.add(attacker.sequence);
      return this.emit({ value: Number(yes) }, yes ? direct ? '战斗回卷后直接攻击' : '战斗回卷后继续攻击' :
        '战斗回卷后放弃攻击', attacker?.code);
    }
    const cards = this.p.cards ?? [];
    const code = this.source().code;
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 13: return this.choices.some(x => x.card) ? this.command() : this.yesNo();
      case 12: case 30: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.select();
      case 18: case 24: return this.places();
      case 19: {
        const c = this.p.card ? this.detail(this.p.card) : cardOf(this.obs.summonCode || code, L.MZ);
        const useful = this.canBattle && this.attackValue(c) > 0;
        const pos = publicBattlePosition(c, this.cards, useful);
        const result = [pos, pos === P.ATTACK ? P.DEFENSE : P.ATTACK, 8, 2].find(x => this.choices.some(v => v.value === x));
        if (result === undefined) this.fail('missing legal native position');
        return this.emit({ value: result }, '选择进攻或保护展开素材的表示', code);
      }
      case 21: case 25: {
        if (!cards.length) this.fail('empty native order');
        return this.emit({ indices: best(cards, c => c.code === C.rising || c.code === C.satellite ? 40 :
          c.code === C.wise ? 80 : this.handValue(this.detail(c)) / 10).map(x => x.index) }, '排列触发或回收的卡片顺序', code);
      }
      case 22: {
        let left = this.p.count ?? -1;
        if (!num(left, 0, 65535)) this.fail('invalid counter count');
        const counts = cards.map(c => {
          if (!num(c.available, 0, 65535)) return this.fail('invalid counter availability');
          const n = Math.min(c.available, left);
          left -= n;
          return n;
        });
        if (left) this.fail('not enough available counters');
        return this.emit({ counts }, '分配原核指定数量的指示物', code);
      }
      case 23: return this.sum();
      case 132:
        if (!this.choices.some(c => c.value === 1)) this.fail('missing rock-paper-scissors menu');
        return this.emit({ value: 1 }, '猜拳选择石头');
      case 140: case 141: {
        const count = this.p.count ?? 1;
        if (!num(count, 1, this.choices.length)) this.fail('invalid declaration count');
        const ranked = best(this.choices, x => this.monsters.filter(c => face(c) &&
          ((this.p.opcode === 140 ? c.race ?? 0 : c.attribute ?? 0) & x.value)).length);
        return this.emit({ indices: ranked.slice(0, count).map(x => x.index) }, '宣言与可见怪兽相关的种族或属性', code);
      }
      case 142: return this.announceCrossout();
      case 143: return this.announceNumber();
      default: return this.fail('unsupported native opcode');
    }
  }
}

function validCard(c: Card) {
  return !!c && num(c.code, 0, 0x7fffffff) && validPlace(c) &&
    (c.overlays === undefined || Array.isArray(c.overlays) && c.overlays.every(x => num(x, 0, 0x7fffffff)));
}
function validPlace(c: Place) {
  return !!c && num(c.controller, 0, 1) && num(c.location, 0, 255) && num(c.sequence, 0, 255);
}

export class RaidraptorPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: RaidraptorDeck;
  private readonly variant: Variant;
  private readonly observation = new Observation();
  private readonly recent: { turn: number; opcode: number; code?: number; reason: string }[] = [];
  private decisions = 0;

  constructor(deck: RaidraptorDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids => Array.isArray(ids) &&
      ids.every(code => num(code, 1, 0x7ffffffe)))) throw new Error('RaidraptorPilot: invalid deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = this.deck.extra.includes(C.kali) ? 'kaliyuga' : this.deck.extra.includes(C.requiem) ? 'phantom' :
      this.deck.extra.includes(C.airRaid) && this.deck.extra.includes(C.arc) ? 'tournament' : 'meta';
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) || !num(state.turn) ||
        !num(state.turnPlayer, 0, 1) || !num(state.phase, 0, END) || !Array.isArray(state.lp) ||
        state.lp.length !== 2 || !state.lp.every(x => num(x)) || messages !== undefined && !Array.isArray(messages))
      throw new Error('RaidraptorPilot: invalid native state');
    const view = artworkView(state), p = view.prompt;
    if (p) {
      const list = (xs?: Card[]) => xs === undefined || Array.isArray(xs) && xs.every(validCard);
      if (!num(p.opcode, 1, 255) || !list(p.cards) || !list(p.selected) || !list(p.mandatory) || !list(p.announceCards) ||
          p.card !== undefined && !validCard(p.card) || p.places !== undefined &&
          (!Array.isArray(p.places) || !p.places.every(validPlace)) ||
          p.filters !== undefined && (!Array.isArray(p.filters) || !p.filters.every(x => num(x, -0x80000000))) ||
          p.choices !== undefined && (!Array.isArray(p.choices) || !p.choices.every(x => !!x &&
            typeof x.label === 'string' && num(x.value, -1) && (!x.card || validCard(x.card)))))
        throw new Error('RaidraptorPilot: malformed native prompt');
    }
    this.observation.observe(view.turn, messages);
    if (!p) return null;
    const d = this.cardPolicy.answer(view, messages) ??
      new Policy(view, p, this.observation, this.deck, this.variant).answer();
    this.decisions++;
    this.recent.push({ turn: view.turn, opcode: p.opcode, code: d.code, reason: d.reason });
    if (this.recent.length > 32) this.recent.shift();
    return d;
  }

  status() {
    const o = this.observation;
    return { program: 'raidraptor' as const, variant: this.variant, decisions: this.decisions, turn: Math.max(0, o.turn),
      locks: { darkOnly: o.darkOnly, raidraptorOnly: o.rrOnly, xyzExtraOnly: o.xyzOnly, arcAttacksOnly: o.arcOnly,
        drawLocked: o.drawLocked, dominusHandLock: o.dominusHandLock }, trace: this.recent.map(x => ({ ...x })) };
  }
}
