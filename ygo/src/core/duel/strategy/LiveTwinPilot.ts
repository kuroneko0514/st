import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusBase, zeusMaterial, zeusReload, zeusThreat, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, type GuardrailCard, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectRevivesFromGrave, publicEffectSpecialSummons, publicFieldEffectAlreadyNegated,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  boardSpellScore, calledEffectTarget, calledRevivalTargetInstance, controlTrapScore,
  DRAW_HAND_TRAPS, drawHandTrapScore, expandFieldFirstSelection, HAND_TRAPS, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const LIVETWIN_CARDS = {
  carrot: 2311090, // 卫星闪灵·萝卜精灵
  requiem: 2463794, // 刻魔的镇魂棺
  bao: 4731783, // 无光之影 阿-宝·阿·库
  deal: 6636319, // 邪恶★双子 姬丝基勒·交易
  entrance: 8083925, // 直播☆双子入口页
  cyclone: 8267140, // 宇宙旋风
  evilKisikil: 9205573, // 邪恶★双子 姬丝基勒
  imperm: 10045474, // 无限泡影
  rex: 11464648, // 刻魔 赫赫君王
  raigeki: 12580477, // 雷击
  jet: 13533678, // 卫星闪灵·喷流灵
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  starter: 15443125, // 卫星闪灵启辉器
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  chaosAngel: 22850702, // 混沌之双翼
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talent: 25311006, // 三战之才
  sanct: 26434972, // 刻魔的怜歌
  nibiru: 27204311, // 原始生命态 尼比鲁
  absorber: 28143384, // 大气吸收者
  redTears: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  unchained: 29479265, // 破械双王神 来迎
  sanctity: 32991300, // 刻魔的神圣棺
  thrust: 35269904, // 三战之号
  liveKisikil: 36326160, // 直播☆双子 姬丝基勒
  evilLilla: 36609518, // 邪恶★双子 璃拉
  centaurea: 36776089, // 神骑 矢车菊圣人马
  snitch: 37582948, // 直播☆双子麻烦桑
  unicorn: 38342335, // 梦幻崩影·独角兽
  strike: 40605147, // 神之通告
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  necroquip: 45445571, // 死灵公爵
  fusionLacrima: 46640168, // 刻魔 落泪之日
  emp: 48017189, // EM：P猫型手雷
  sequence: 49867899, // 刻魔的大圣棺
  frost: 54257392, // 直播☆双子 姬丝基勒·霜精
  gigantic: 54498517, // 巨大喷流卫星闪灵
  ogre: 59438930, // 幽鬼兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  password: 61976639, // 秘密口令句
  kisikilLilla: 62098216, // 邪恶★双子星 姬丝基勒·璃拉
  gryphon: 65330383, // 梦幻崩影·狮鹫
  ip: 65741786, // I：P百变莱娜
  doubleCross: 68250822, // 卫星闪灵双人交叉金臂勾
  deathcaster: 71607202, // 魔界特派员 死亡主播
  downerd: 72167543, // 扫兴书呆魔术师
  rap: 72233469, // 璃拉说唱
  sprind: 72329844, // 卫星闪灵迅妖龙炮
  belle: 73642296, // 屋敷童
  liveLilla: 73810864, // 直播☆双子 璃拉
  red: 75922381, // 卫星闪灵·红色精灵
  blue: 76145933, // 卫星闪灵·蓝色喷流灵
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  treat: 81078880, // 直播☆双子 璃拉·糖果
  desirae: 82135803, // 刻魔 震怒之日
  sweet: 82699999, // 直播☆双子 璃拉·甜蜜
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  smashers: 88836438, // 卫星闪灵粉碎者群集
  zeus: 90448279, // 天霆号 阿宙斯
  sunny: 93672138, // 邪恶★双子克星 麻烦·桑妮
  mirror: 93860227, // 优丽的灵镜姬
  droll: 94145021, // 小丑与锁鸟
  veiler: 97268402, // 效果遮蒙者
  lurrie: 97651498, // 魔轰神 路里
  underworld: 98127546, // 闭锁世界的冥神
  tract: 98567237, // 刻魔的咏圣
  paradise: 99989863, // 刻魔的乐园
} as const;

export type LiveTwinDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };

const C = LIVETWIN_CARDS;
const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, FUSION = 64;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const FIEND = 8, LIGHT = 16, DARK = 32, PROPERLY_SUMMONED = 8;
const PENDING_DESTRUCTION = 0x1000 | 0x4000;
const MAIN = 4, MAIN2 = 0x100, END = 0x200;
const BLOCK = -10000;

type Printed = readonly [type: number, levelOrRating: number, attack?: number, defense?: number, race?: number, attribute?: number];
const PRINTED: Readonly<Record<number, Printed>> = {
  [C.carrot]: [0x21, 2, 1000, 1900, 4096, 4],
  [C.requiem]: [0x4000021, 1, 600, 0, 8, 16],
  [C.bao]: [0x4000021, 4, 2800, 0, 8, 32],
  [C.deal]: [0x4000021, 1, 100, 0, 8, 16],
  [C.entrance]: [0x10002, 0],
  [C.cyclone]: [0x10002, 0],
  [C.evilKisikil]: [0x4000021, 2, 1100, 0, 8, 16],
  [C.imperm]: [0x4, 0],
  [C.rex]: [0x61, 9, 3000, 3600, 8, 16],
  [C.raigeki]: [0x2, 0],
  [C.jet]: [0x21, 2, 1300, 700, 4096, 32],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.starter]: [0x10002, 0],
  [artworkCode(C.duster)]: [0x2, 0],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 8, 32],
  [C.called]: [0x10002, 0],
  [C.droplet]: [0x10002, 0],
  [C.talent]: [0x2, 0],
  [C.sanct]: [0x4, 0],
  [C.nibiru]: [0x21, 11, 3000, 600, 256, 16],
  [C.absorber]: [0x61, 6, 2100, 2600, 8, 8],
  [C.redTears]: [0x21, 4, 1200, 1200, 8, 16],
  [C.sp]: [0x4000021, 2, 1600, 0, 1, 32],
  [C.unchained]: [0x4000021, 4, 3000, 0, 8, 32],
  [C.sanctity]: [0x4000021, 3, 1800, 0, 8, 16],
  [C.thrust]: [0x2, 0],
  [C.liveKisikil]: [0x21, 2, 500, 0, 16777216, 16],
  [C.evilLilla]: [0x4000021, 2, 1100, 0, 8, 32],
  [C.centaurea]: [0x800021, 2, 2000, 0, 32768, 16],
  [C.snitch]: [0x20002, 0],
  [C.unicorn]: [0x4000021, 3, 2200, 0, 8, 32],
  [C.strike]: [0x100004, 0],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.necroquip]: [0x61, 6, 2000, 1700, 8, 32],
  [C.fusionLacrima]: [0x61, 6, 2400, 2400, 8, 16],
  [C.emp]: [0x21, 2, 800, 0, 16777216, 32],
  [C.sequence]: [0x4000021, 2, 1200, 0, 8, 16],
  [C.frost]: [0x21, 2, 500, 0, 64, 16],
  [C.gigantic]: [0x800021, 2, 1600, 1600, 4096, 32],
  [C.ogre]: [0x1021, 3, 0, 1800, 1048576, 16],
  [C.engraver]: [0x21, 6, 1800, 2400, 8, 16],
  [C.password]: [0x2, 0],
  [C.kisikilLilla]: [0x2000021, 8, 2200, 2200, 8, 32],
  [C.gryphon]: [0x4000021, 4, 2500, 0, 8, 16],
  [C.ip]: [0x4000021, 2, 800, 0, 16777216, 32],
  [C.doubleCross]: [0x4, 0],
  [C.deathcaster]: [0x4000021, 2, 1000, 0, 8, 32],
  [C.downerd]: [0x800021, 4, 2100, 200, 2, 32],
  [C.rap]: [0x20002, 0],
  [C.sprind]: [0x4000021, 2, 1400, 0, 4096, 4],
  [C.belle]: [0x1021, 3, 0, 1800, 16, 1],
  [C.liveLilla]: [0x21, 2, 500, 0, 16777216, 32],
  [C.red]: [0x21, 2, 1200, 1800, 4096, 4],
  [C.blue]: [0x21, 2, 1100, 1000, 4096, 32],
  [C.caesar]: [0x800021, 6, 2800, 1800, 8, 2],
  [C.treat]: [0x21, 2, 500, 0, 16, 32],
  [C.desirae]: [0x61, 9, 2800, 2400, 8, 16],
  [C.sweet]: [0x21, 2, 500, 0, 2, 32],
  [C.purulia]: [0x21, 4, 100, 600, 64, 2],
  [C.smashers]: [0x10002, 0],
  [C.zeus]: [0x800021, 12, 3000, 3000, 32, 16],
  [C.sunny]: [0x4000021, 4, 3300, 0, 8, 16],
  [C.mirror]: [0x61, 6, 2000, 2000, 8, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.veiler]: [0x1021, 1, 0, 0, 2, 16],
  [C.lurrie]: [0x21, 1, 200, 400, 8, 16],
  [C.underworld]: [0x4000021, 5, 3000, 0, 8, 16],
  [C.tract]: [0x2, 0],
  [C.paradise]: [0x4, 0],
};

type Card = GuardrailCard & {
  race?: number; attribute?: number; status?: number; overlays?: number[]; alias?: number; setcode?: number | string;
  direct?: boolean; forced?: boolean; description?: number; tribute?: number; parameter?: number;
  available?: number; targetable?: boolean; destructible?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; code?: number; description?: number;
  hint?: string | number; min?: number; max?: number; count?: number; mode?: number; target?: number;
  cancelable?: boolean; finishable?: boolean; card?: Card; cards?: Card[]; selected?: Card[];
  mandatory?: Card[]; choices?: Choice[]; places?: PublicTarget[]; filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; phase: number; turnPlayer: number; lp: number[]; cards: Card[];
  counts?: Record<string, number>[]; prompt?: Prompt | null;
};
type Reply = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Reply; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };
type Chain = PublicEffect & { index: number; targets: PublicTarget[]; activationNegated?: boolean };
type Source = { code: number; effect: number; hostile: boolean };
type Lock = 'fiendExtra' | 'evilExtra' | 'fiendAll' | 'rankTwo' | 'noDirectAttack';

const codes = (...values: number[]) => new Set(values);
const KISIKIL = codes(C.liveKisikil, C.frost, C.deal, C.evilKisikil);
const LILLA = codes(C.liveLilla, C.treat, C.sweet, C.evilLilla);
const LIVE = codes(C.liveKisikil, C.liveLilla, C.frost, C.treat, C.sweet);
const EVIL = codes(C.deal, C.evilKisikil, C.evilLilla, C.sunny, C.kisikilLilla);
const TWIN_LINKS = codes(C.evilKisikil, C.evilLilla);
const TWIN_SPELLS = codes(C.password, C.snitch, C.entrance, C.rap);
const SPRIGHT_BODIES = codes(C.blue, C.jet, C.red, C.carrot);
const SPRIGHT = codes(...SPRIGHT_BODIES, C.starter, C.smashers, C.doubleCross, C.gigantic, C.sprind);
const FIENDSMITH = codes(C.engraver, C.redTears, C.tract, C.requiem, C.sequence, C.sanctity,
  C.desirae, C.fusionLacrima, C.rex, C.paradise, C.sanct);
const FIEND_LINKS = codes(C.requiem, C.sequence, C.sanctity);
const FUSION_EFFECTS = codes(C.sequence, C.tract, C.sanct);
const HANDTRAPS = codes(...GENERIC_HANDTRAPS, C.sweet);
const STARTER_EFFECTS = codes(C.liveKisikil, C.liveLilla, C.snitch, C.entrance, C.tract, C.requiem,
  C.sequence, C.blue, C.jet, C.gigantic, C.starter);
const TERMINALS = codes(C.sunny, C.caesar, C.desirae, C.rex, C.bao, C.unchained, C.underworld,
  C.ip, C.sp, C.gryphon, C.zeus, C.red, C.carrot);
const LOVING_DEFENDER = 47172959;
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, LOVING_DEFENDER, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const NIGHTMARE_PAIN = 65261141;
const YUBEL_MONSTERS = codes(78371393, 4779091, 31764700, 90829280, 80453041, LOVING_DEFENDER);
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, equip: 518, detach: 519, control: 520, replacement: 521, tribute: 531, detachFrom: 532, link: 533,
  attack: 549, target: 551, negate: 573, operate: 574, fieldFirst: 575,
};
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const NON_MATERIAL = codes(C.sunny, C.evilKisikil, C.evilLilla, C.engraver, C.redTears, C.requiem, C.sanctity,
  C.desirae, C.fusionLacrima, C.rex, C.paradise, C.droplet, C.smashers, C.doubleCross, C.starter,
  C.gigantic, C.sprind, C.zeus, C.sp, C.bao, C.red, C.carrot, C.deathcaster, C.absorber);
const SELECT_HINTS = codes(...Object.values(H), 516, 517, 520, 521, 522, 523, 524, 525, 526, 527, 528, 529,
  530, 532, 534, 535, 536, 537, 539, 540, 541, 542, 543, 544, 545, 546, 547, 548, 551, 552, 553, 554,
  555, 556, 560, 561, 562, 563, 564, 565, 566, 567, 568, 569, 570, 571, 572, 573);
const NATIVE_OPCODES = codes(2, 3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26,
  30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 50, 53, 54, 55, 56, 60, 61, 62, 63, 64, 65,
  70, 71, 72, 73, 74, 75, 76, 80, 81, 83, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 110, 111,
  112, 113, 114, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170);
const PACKET_LENGTH: Partial<Record<number, number>> = {
  40: 2, 50: 17, 60: 9, 61: 1, 62: 9, 63: 1, 64: 9, 65: 1, 70: 17, 71: 2, 72: 2,
  73: 2, 74: 1, 75: 2, 76: 2, 93: 9, 110: 9,
};
const LABEL = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const NAMES = new Map<number, string>(Object.entries(C)
  .filter(([, code]) => code === artworkCode(code)).map(([name, code]) => [code, name]));
const name = (code: number) => NAMES.get(code) ?? String(code);
const entire = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const slot = (card: PublicTarget) => `${card.controller}:${card.location}:${card.sequence}`;
const sameSlot = (a: PublicTarget, b: PublicTarget) => slot(a) === slot(b);
const face = (c: Card) => Boolean((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => Boolean(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const type = (c: Card, mask: number) => Boolean((c.type ?? 0) & mask);
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => type(c, LINK | XYZ) ? 0 : c.level ?? 0;
const two = (c: Card) => level(c) === 2 || c.rank === 2 || c.link === 2;
const lightFiend = (c: Card) => c.race === FIEND && c.attribute === LIGHT;
const caesarMaterial = (c: Card) => c.controller === 0 && c.location === MZ && c.race === FIEND && level(c) === 6;
const revivable = (c: Card) => !type(c, FUSION | LINK | XYZ | SYNCHRO) || c.status === undefined ||
  Boolean(c.status & PROPERLY_SUMMONED);
const boss = (c: GuardrailCard) => TERMINALS.has(c.code) && !c.disabled;
const effect = (code: number, desc: number) => code > 0 && desc >>> 4 === code ? desc & 15 : -1;
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);
const hasCard = (pool: readonly Card[], code: number) => pool.some(c => c.code === code);
const validCard = (c: Card) => c && entire(c.code, 0, 0x7fffffff) && entire(c.controller, 0, 1) &&
  entire(c.location, 0, 255) && entire(c.sequence, 0, 255);
const fail = (reason: string): never => { throw new Error(`LiveTwinPilot: ${reason}`); };

function printed(c: Card): Card {
  const [mask, rating, attack, defense, race, attribute] = PRINTED[c.code] ?? [];
  return {
    ...c, type: c.type || mask, level: c.level || rating, race: c.race || race, attribute: c.attribute || attribute,
    rank: c.rank || (mask & XYZ ? rating : undefined), link: c.link || (mask & LINK ? rating : undefined),
    attack: c.attack ?? c.baseAttack ?? attack, defense: c.defense ?? defense,
    status: c.disabled ? (c.status ?? 0) | 1 : c.status,
  };
}

class Memory {
  turn = 0;
  cursor = 0;
  hint = 0;
  chains: Chain[] = [];
  solving = 0;
  building = 0;
  intent?: Intent;
  attacker?: Card;
  requiredAttack = false;
  pendingSummon?: Card;
  recentSummon?: Card;
  summonTarget?: number;
  normalUsed = false;
  readonly enemyDrawTaxes: number[] = [];
  ownDrawTaxActive = false;
  calledTarget?: PublicTarget & { code: number };
  calledCode?: number;
  readonly impermColumns = new Set<number>();
  drawLocked = false;
  thrustTarget?: Card;
  lastOpponentSearch = false;
  sweetLock = false;
  locks = new Set<Lock>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacked = new Set<string>();
  equips = new Map<string, PublicTarget>();
  readonly called = new PublicNamedNegation();
  readonly confirmed = new PublicConfirmedSelection();

  private reset(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.building = 0;
    this.chains = [];
    this.intent = this.attacker = this.pendingSummon = this.recentSummon = undefined;
    this.requiredAttack = false;
    this.summonTarget = undefined;
    this.normalUsed = this.lastOpponentSearch = false;
    this.locks.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.attacked.clear();
    this.enemyDrawTaxes.length = 0;
    this.ownDrawTaxActive = false;
    this.calledTarget = this.calledCode = undefined;
    this.impermColumns.clear();
    this.drawLocked = false;
    this.thrustTarget = undefined;
  }

  private chain(index: number) {
    return this.chains[index - 1] ?? fail(`invalid native chain link ${index}`);
  }

  source() {
    return this.chains[(this.solving || this.building) - 1];
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) fail('expected cumulative native history');
    const batch = history.slice(this.cursor);
    const start = state.turn - batch.filter(m => m?.opcode === 40).length;
    if (start < this.turn) fail('native turn moved backwards');
    for (const msg of batch) {
      if (!msg || !NATIVE_OPCODES.has(msg.opcode) || typeof msg.raw !== 'string' ||
          !/^(?:[\da-f]{2})+$/i.test(msg.raw) || Number.parseInt(msg.raw.slice(0, 2), 16) !== msg.opcode)
        fail(`invalid native message opcode ${msg?.opcode}`);
    }

    if (start !== this.turn) this.reset(start);
    if (batch.length && !(state.prompt?.opcode === 26 && batch.every(m => m.opcode === 26))) this.hint = 0;
    for (const msg of artworkMessages(batch)) {
      const bytes = Uint8Array.from(msg.raw.match(/../g)!, x => Number.parseInt(x, 16));
      const size = PACKET_LENGTH[msg.opcode];
      if (size && bytes.length !== size || msg.opcode === 2 && ![1, 7].includes(bytes.length) ||
          msg.opcode === 83 && bytes.length !== 2 + bytes[1] * 4)
        fail(`malformed native message opcode ${msg.opcode}`);
      this.confirmed.observe(msg.opcode, bytes);
      const view = new DataView(bytes.buffer);
      const address = (at: number): PublicTarget => {
        if (!entire(bytes[at], 0, 1)) fail(`invalid native controller in opcode ${msg.opcode}`);
        return { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] };
      };
      if (msg.opcode === 2 && bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
      if (msg.opcode === 2 && bytes[1] === 11 && this.solving) {
        const link = this.chain(this.solving);
        const zone = view.getUint32(3, true);
        if (link.card === C.imperm && !link.disabled && link.sequence !== undefined && link.sequence < 5 &&
            (zone === 1 << (link.sequence + 8) || link.owner === 1 && zone === 1 << (link.sequence + 24)))
          this.impermColumns.add(link.owner === 0 ? link.sequence : 4 - link.sequence);
      }
      if (msg.opcode === 71) this.building = 0;
      if (msg.opcode === 83 && this.source()) {
        for (let at = 2; at < bytes.length; at += 4) this.source()!.targets.push(address(at));
      }
      if (msg.opcode === 93) this.equips.set(slot(address(1)), address(5));
      if (msg.opcode === 50) {
        const previous = address(5);
        this.attacked.delete(slot(previous));
        this.equips.delete(slot(previous));
        for (const [gear, wearer] of this.equips) if (sameSlot(wearer, previous)) this.equips.delete(gear);
        if (previous.controller === 0 && previous.location === MZ && (view.getUint32(1, true) & 0x7fffffff) === C.sweet)
          this.sweetLock = false;
      }
      if (msg.opcode === 53 && bytes.length === 10 && bytes[5] === 0 && bytes[6] === MZ &&
          (view.getUint32(1, true) & 0x7fffffff) === C.sweet && !(bytes[9] & FACE_UP)) this.sweetLock = false;
      if (msg.opcode === 60 || msg.opcode === 62) {
        this.pendingSummon = printed({ ...address(5), code: view.getUint32(1, true) & 0x7fffffff, position: bytes[8] });
        this.recentSummon = this.pendingSummon;
      }
      if (msg.opcode === 61 || msg.opcode === 63) {
        if (msg.opcode === 61 && this.pendingSummon?.controller === 0) this.normalUsed = true;
        this.pendingSummon = undefined;
        if (this.intent?.kind === 'summon' || this.intent?.kind === 'set') this.intent = undefined;
      }
      if (msg.opcode === 110) this.attacked.add(slot(address(1)));
      if (msg.opcode === 114) {
        this.attacker = undefined;
        this.requiredAttack = false;
      }
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn': this.reset(this.turn + 1); break;
          case 'chaining': {
            if (event.chainIndex !== this.chains.length + 1 || !entire(event.controller, 0, 1))
              fail('invalid native chain address');
            // MSG_CHAINING carries the original card address before the chain-display address.
            const chain: Chain = {
              card: event.code, owner: event.controller, location: bytes[6] || event.location,
              sequence: event.sequence, description: event.desc, effect: Math.max(0, effect(event.code, event.desc)),
              key: String(event.chainIndex), index: event.chainIndex, targets: [],
            };
            this.chains.push(chain);
            this.building = chain.index;
            const used = chain.owner === 0 ? this.used : this.enemyUsed;
            used.add(`${chain.card}:${chain.effect}`);
            used.add(`${chain.card}:${chain.effect}:${chain.location}`);
            used.add(`${chain.card}:zone:${chain.location}`);
            break;
          }
          case 'chain_solving':
            this.solving = this.chain(event.chainIndex).index;
            this.building = 0;
            this.summonTarget = undefined;
            break;
          case 'chain_negated': {
            const chain = this.chain(event.chainIndex);
            chain.disabled = true;
            chain.activationNegated = msg.opcode === 75;
            break;
          }
          case 'chain_solved': {
            const chain = this.chain(event.chainIndex || this.solving);
            if (!chain.disabled) {
              if (chain.card === C.gigantic) this.locks.add('rankTwo');
              if (isDrawTax(chain.card)) {
                if (chain.owner === 1) this.enemyDrawTaxes.push(chain.card);
                else this.ownDrawTaxActive = true;
              }
              if (chain.card === C.droll) this.drawLocked = true;
            }
            if (chain.owner === 0 && !chain.disabled) {
              if (TWIN_LINKS.has(chain.card) && chain.effect === 1) this.locks.add('fiendExtra');
              if (chain.card === C.entrance) this.locks.add('evilExtra');
              if (chain.card === C.deathcaster && chain.effect === 0) this.locks.add('fiendAll');
              if (chain.card === C.starter) this.locks.add('rankTwo');
              if (chain.card === C.sp && chain.effect === 0) this.locks.add('noDirectAttack');
            }
            chain.resolved = true;
            this.solving = 0;
            this.summonTarget = undefined;
            break;
          }
          case 'chain_end':
            this.chains = [];
            this.building = this.solving = 0;
            this.summonTarget = undefined;
            this.thrustTarget = undefined;
            this.calledTarget = this.calledCode = undefined;
            if (this.intent?.kind === 'activate') this.intent = undefined;
            break;
          case 'move': {
            const chain = this.chains[this.solving - 1];
            if (chain && event.newLocation === BANISHED)
              this.called.observeBanish(chain.card, event.code, event.prevLocation, this.turn);
            if (event.prevController === 1 && event.newController === 1 &&
                event.prevLocation === DECK && event.newLocation === HAND && !(event.reason & 0x2000000))
              this.lastOpponentSearch = true;
            if (chain?.owner === 0 && chain.card === C.sweet && chain.location === GY && event.code === C.sweet &&
                event.newController === 0 && event.newLocation === MZ) this.sweetLock = true;
            break;
          }
        }
      }
    }
    this.cursor = history.length;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly field: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly gy: Card[];
  private readonly foeField: Card[];
  private readonly foes: Card[];
  private readonly foeGy: Card[];
  private readonly chains: Chain[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly main: boolean;
  private readonly battle: boolean;
  private readonly slots: number;
  private readonly choices: Choice[];
  private readonly hint: number;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory,
    private readonly deck: LiveTwinDeck) {
    this.cards = state.cards.map(printed);
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === HAND);
    this.field = this.own.filter(field);
    this.board = this.field.filter(c => c.location === MZ && face(c));
    this.backrow = this.field.filter(c => c.location === SZ);
    this.gy = this.own.filter(c => c.location === GY);
    this.foeField = this.cards.filter(c => c.controller === 1 && field(c));
    this.foes = this.foeField.filter(c => c.location === MZ);
    this.foeGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.ownTurn = state.turnPlayer === 0;
    this.main = state.phase === MAIN || state.phase === MAIN2;
    this.battle = state.phase >= 0x08 && state.phase <= 0x80;
    this.slots = 5 - this.field.filter(c => c.location === MZ && c.sequence < 5).length;
    this.choices = p.choices ?? [];
    this.hint = Number(p.hint) || m.hint;
    this.chains = m.chains.filter(x => !x.resolved);
    this.frame = { cards: this.cards, chains: this.chains, used: m.used, enemyUsed: m.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private fail(reason: string): never {
    return fail(`${reason} (opcode ${this.p.opcode}, turn ${this.state.turn}, hint ${this.hint})`);
  }

  private emit(answer: Reply, reason: string, code?: number): Decision { return { answer, reason, code }; }
  private details(c: Card) { return printed(publicSelectionDetails(this.m.confirmed.card(c), this.cards)); }
  private has(code: number, location: number) { return this.own.some(c => c.code === code && c.location === location); }
  private live(code: number) { return this.board.some(c => c.code === code && !disabled(c)); }
  private used(code: number, offset = 0) { return this.m.used.has(`${code}:${offset}`); }
  private enemy() { const top = this.chains.at(-1); return top?.owner === 1 && !top.disabled ? top : undefined; }

  private remaining(code: number, zone: number) {
    const visible = this.own.filter(c => c.location === zone);
    if (hasCard(visible, code)) return true;
    const count = this.state.counts?.[0]?.[zone];
    if (count === 0 || visible.length && (count === undefined || count === visible.length)) return false;
    const list = zone === EXTRA ? this.deck.extra : this.deck.main;
    return list.filter(id => id === code).length >
      this.own.filter(c => c.code === code && c.location !== zone && c.location !== OVERLAY).length +
      this.board.reduce((n, c) => n + (c.overlays?.filter(id => id === code).length ?? 0), 0);
  }

  private inDeck(code: number) { return this.remaining(code, DECK); }
  private inExtra(code: number) { return this.remaining(code, EXTRA); }

  private copiesInDeck(family: ReadonlySet<number>) {
    return [...family].some(code => this.inDeck(code));
  }

  private recruitable(code: number, fromHand = false) {
    return (this.inDeck(code) || fromHand && this.has(code, HAND)) &&
      this.canSummon(printed({ code, controller: 0, location: DECK, sequence: 0 }), false);
  }

  private starterRecruitable(code: number) {
    return this.recruitable(code) && this.state.lp[0] > (PRINTED[code]?.[2] ?? 0);
  }

  private canSummon(c: Card, extra = c.location === EXTRA) {
    if (this.m.locks.has('rankTwo') && !two(c)) return false;
    if (this.m.locks.has('fiendAll') && c.race !== FIEND) return false;
    if (!extra) return true;
    if (this.m.locks.has('evilExtra') && !EVIL.has(c.code)) return false;
    const sweet = this.m.sweetLock && this.board.some(x => x.code === C.sweet);
    return !(this.m.locks.has('fiendExtra') || sweet) || c.race === FIEND;
  }

  private extraAllowed(code: number) {
    return this.inExtra(code) && this.canSummon(printed({ code, controller: 0, location: EXTRA, sequence: 0 }));
  }

  private ownStarter(code: number) {
    if (![C.liveKisikil, C.liveLilla].some(x => x === code) || this.used(code)) return false;
    const partner = code === C.liveKisikil ? LILLA : KISIKIL;
    return this.copiesInDeck(partner) || this.hand.some(c => partner.has(c.code));
  }

  private readyNormal() {
    return !this.m.normalUsed && !this.field.some(c => c.location === MZ) &&
      this.hand.some(c => this.ownStarter(c.code));
  }

  private readySearch() {
    return [C.snitch, C.password, C.entrance].some(code => this.has(code, HAND) && !this.used(code));
  }

  private hasTwinLine() {
    return !this.live(C.sunny) && (this.board.some(c => KISIKIL.has(c.code) || LILLA.has(c.code)) ||
      this.readyNormal());
  }

  private twinGrave(family: ReadonlySet<number>) {
    return this.gy.filter(c => family.has(c.code) && revivable(c) && this.canSummon(c, false));
  }

  private twinPairWithBoard() {
    return [C.evilKisikil, C.evilLilla].every(code => hasCard(this.board, code) ||
      this.gy.some(c => c.code === code && revivable(c)));
  }

  private activeFiendsmithRoute() {
    return this.extraAllowed(C.sequence) && (this.board.some(lightFiend) ||
      this.gy.some(c => c.code === C.engraver) && this.gy.some(c => c.code !== C.engraver && lightFiend(c))) ||
      this.live(C.sequence);
  }

  private sprightFinishSoon() {
    if (!this.extraAllowed(C.sunny) || this.live(C.sunny)) return false;
    const bodies = this.board.filter(x => face(x) && (!boss(x) || TWIN_LINKS.has(x.code)));
    const linkOnBoard = bodies.some(x => TWIN_LINKS.has(x.code));
    const firstLinkReady = bodies.length >= 2 || bodies.some(x => TWIN_LINKS.has(x.code) &&
      (this.twinGrave(x.code === C.evilKisikil ? LILLA : KISIKIL).length || this.chains.some(e =>
        e.owner === 0 && e.card === x.code && e.effect === 1 && !e.disabled)));
    const twinRoute = firstLinkReady &&
      [C.evilKisikil, C.evilLilla].every(id => this.live(id) || this.extraAllowed(id)) &&
      [KISIKIL, LILLA].every(family => bodies.some(x => family.has(x.code)) || this.twinGrave(family).length) &&
      (linkOnBoard || [C.evilKisikil, C.evilLilla].some(id => !this.used(id, 1)));
    if (!twinRoute) return false;
    if (bodies.filter(x => TWIN_LINKS.has(x.code)).length === 2) return true;
    const available = (code: number) => this.live(code) || this.has(code, HAND) || this.recruitable(code);
    const starter = this.has(C.starter, HAND) && !this.used(C.starter) &&
      [C.red, C.carrot].some(id => this.starterRecruitable(id));
    const cross = this.has(C.doubleCross, HAND) || this.has(C.doubleCross, SZ) ||
      !this.used(C.jet) && available(C.jet) && this.inDeck(C.doubleCross);
    const handBodies = this.hand.filter(x => SPRIGHT_BODIES.has(x.code) && this.canSummon(x, false)).length;
    const fieldBodies = this.board.filter(x => two(x) && !boss(x)).length;
    const recruit = !this.used(C.gigantic) && [...SPRIGHT_BODIES].some(id => this.recruitable(id));
    const afterOverlay = Math.max(0, fieldBodies - Number(!this.live(C.gigantic)) * 2) + 1 +
      handBodies + Number(recruit) + Number(starter);
    const negates = [C.red, C.carrot].filter(available).length;
    const fundedNegates = Math.max(0, Math.min(negates, afterOverlay - negates));
    const sprightInvestment = starter || handBodies > 0 || this.board.some(x => SPRIGHT_BODIES.has(x.code)) ||
      this.has(C.doubleCross, HAND) || this.has(C.doubleCross, SZ);
    return !sprightInvestment || fundedNegates + Number(cross) < 2;
  }

  private drawCost(...origins: number[]) {
    if (this.m.drawLocked) return 0;
    return origins.reduce((n, loc) => n + this.m.enemyDrawTaxes.filter(code =>
      code === HAND_TRAPS.maxx || code === DRAW_HAND_TRAPS.purulia && loc === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (loc === DECK || loc === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (loc === GY || loc === BANISHED)).length, 0);
  }

  private taxed(score: number, payoff: number, ...origins: number[]) {
    if (score <= 0) return score;
    const cost = this.drawCost(...origins);
    if (!cost) return score;
    return payoff >= cost * (this.liveNegate() || this.live(C.sunny) ? 105 : 70) ? score - 25 * cost : BLOCK;
  }

  private enemyCard(e: PublicEffect) {
    return this.foeField.find(c => c.code === e.card && c.location === e.location && c.sequence === e.sequence);
  }

  private threat(e: PublicEffect | undefined) {
    if (!e || publicProtocolProtection(e, this.frame) || publicFieldEffectAlreadyNegated(e, this.cards)) return 0;
    const priority = assessPublicEffect(e, this.frame).priority;
    if (publicEffectClearsBoard(e) || e.card === C.raigeki || e.card === artworkCode(C.duster))
      return Math.max(priority, 110);
    return STARTER_EFFECTS.has(e.card) || e.card === C.redTears && e.location === MZ ?
      Math.max(priority, 90) : priority;
  }

  private threatened(c: Card) {
    return this.chains.some(e => e.owner === 1 && !e.disabled && (e.targets.some(t => sameSlot(t, c)) ||
      publicEffectClearsBoard(e) && c.location === MZ));
  }

  private doubleCrossRevivalTarget(c: Card) {
    return c.controller === 1 && c.location === GY && this.chains.some(e =>
      e.owner === 1 && publicEffectRevivesFromGrave(e) && e.targets.some(t => sameSlot(t, c)));
  }

  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (c.controller !== 1 || targeted && c.targetable === false || mode === 'destroy' && c.destructible === false)
      return BLOCK;
    const context = { ...this.frame, mode, targeted };
    const value = c.location === GY ? publicGraveRemovalValue(c, context) :
      publicFieldRemovalValue(c, this.m.enemyUsed, context);
    if (value <= 0 || !face(c)) return value;
    if (c.location === SZ && c.code === NIGHTMARE_PAIN && !disabled(c)) return value + 110;
    if (c.location === MZ && YUBEL_MONSTERS.has(c.code)) return value + (mode === 'destroy' ? 16 : 75);
    return value;
  }

  private removalWindow(mode: RemovalMode, targeted = false, pool = this.foeField) {
    return pool.some(c => this.removal(c, mode, targeted) > 0);
  }

  private nightmarePain() {
    return this.foeField.some(c => c.location === SZ && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
  }

  private yubelObstruction(mode: RemovalMode, targeted = false, pool = this.foeField) {
    return pool.some(c => face(c) && !disabled(c) &&
      (c.location === SZ && c.code === NIGHTMARE_PAIN || c.location === MZ && YUBEL_MONSTERS.has(c.code)) &&
      this.removal(c, mode, targeted) > 0);
  }

  private negateValue(c: Card, targeted = true) {
    if (targeted && c.targetable === false) return BLOCK;
    const enemy = this.enemy();
    const value = publicNegationTargetValue(c, { ...this.frame, targeted });
    const pain = c.controller === 1 && c.location === SZ && c.code === NIGHTMARE_PAIN && face(c) && !disabled(c);
    return (pain && value >= 0 ? Math.max(value, 160) : value) +
      (enemy && this.enemyCard(enemy) === c && this.threat(enemy) >= 55 ? 80 : 0);
  }

  private handtrap(c: Card) {
    const code = c.code;
    const enemy = this.enemy();
    const priority = this.threat(enemy);
    const previous = this.chains.at(-2);
    const protectStarter = previous?.owner === 0 && (LIVE.has(previous.card) || TWIN_SPELLS.has(previous.card) ||
      FIENDSMITH.has(previous.card));
    if (this.m.called.active(code, this.state.turn)) return BLOCK;
    if (code === C.sweet) return this.ownTurn && enemy && priority >= 55 && protectStarter &&
      (LIVE.has(previous!.card) || TWIN_SPELLS.has(previous!.card)) ? 255 : BLOCK;
    if ([C.fuwalos, C.purulia, C.droll].some(x => x === code)) {
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END)) return BLOCK;
      if (code === C.droll) {
        const shared = drawHandTrapScore(c, this.frame, {
          drawLocked: this.m.drawLocked,
          ownDrawTaxActive: this.m.ownDrawTaxActive,
          opponentDrawTaxActive: this.m.enemyDrawTaxes.length > 0,
          canContinueWithoutSearch: false,
        });
        if (shared !== undefined && shared <= 0) return BLOCK;
        return !this.battle &&
          (this.m.lastOpponentSearch || this.p.opcode === 12 || this.p.opcode === 16) ? 196 : BLOCK;
      }
      return !this.field.length && this.state.phase <= MAIN && (!this.chains.length ||
        Boolean(enemy && !this.foeField.filter(x => x.location === MZ).length)) &&
        !this.used(code) ? (code === C.fuwalos ? 216 : 182) : BLOCK;
    }
    if (code === C.veiler || code === C.imperm) {
      if (code === C.veiler && (this.ownTurn || !this.main)) return BLOCK;
      if (code === C.imperm && c.location === HAND && this.field.length) return BLOCK;
      const target = enemy && this.enemyCard(enemy);
      if (target?.location === MZ && priority >= 60 && this.negateValue(target) > 75) return 221;
      return code === C.imperm && this.ownTurn && this.main && !this.chains.length &&
        this.foes.some(x => this.negateValue(x) >= 95) ? 231 : BLOCK;
    }
    if (code === C.belle)
      return enemy && priority >= 60 && !publicActivationNegationProtected(enemy, this.frame) ? 213 : BLOCK;
    if (code === C.ogre) {
      const target = enemy && this.enemyCard(enemy);
      if (!target || this.removal(target, 'destroy') <= 0) return BLOCK;
    }
    if (code === C.ash && priority < 60 && !protectStarter) return BLOCK;
    return standardHandTrapScore(c, this.frame, {
      stopDraw: () => this.ownTurn && (this.hasTwinLine() || this.readySearch() || this.activeFiendsmithRoute()),
      protectBoard: this.board.length > 0, preserveLightRoute: this.activeFiendsmithRoute(),
      priorityFieldTargets: TERMINALS, minimumAshThreat: protectStarter ? 0 : 60, minimumFieldThreat: 60,
    }) ?? BLOCK;
  }

  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined || HANDTRAPS.has(c.code)) return guard ?? BLOCK;
    if (this.ownStarter(c.code) && !this.field.some(x => x.location === MZ))
      return c.code === C.liveKisikil && this.extraAllowed(C.deal) ? 455 : 441;
    if (LIVE.has(c.code) && this.hasTwinLine() && this.slots > 0) return 255;
    if (c.code === C.redTears && !this.readyNormal()) return 405;
    if (lightFiend(c) && this.extraAllowed(C.requiem) && !this.readyNormal()) return 321;
    if (!this.field.some(x => x.location === MZ) && SPRIGHT_BODIES.has(c.code) &&
      (this.hand.some(x => x.code !== c.code && SPRIGHT_BODIES.has(x.code)) || this.has(C.starter, HAND))) return 325;
    return BLOCK;
  }

  private liveNegate() {
    return this.board.some(c => [C.red, C.carrot].some(code => c.code === code) && !disabled(c) &&
      !this.used(c.code, 1) && this.board.some(x => !sameSlot(c, x) && two(x) && !boss(x)));
  }

  private canFuse() {
    return [C.fusionLacrima, C.desirae, C.rex, C.absorber, C.necroquip].some(code => this.extraAllowed(code));
  }

  private ipTarget(c: Card) {
    if (!this.canSummon(c)) return BLOCK;
    const threatened = this.board.some(x => this.threatened(x));
    if (c.code === C.sunny && this.twinPairWithBoard()) return 295;
    if (c.code === C.sp && (this.removalWindow('banish', true, [...this.foeField, ...this.foeGy]) || threatened)) return 280;
    if (c.code === C.underworld && this.foes.some(x => this.removal(x, 'send') >= 90)) return 300;
    if (c.code === C.unicorn && this.hand.length && this.removalWindow('return', true)) return 270;
    if (c.code === C.unchained && this.foeField.length) return 253;
    if (c.code === C.bao && this.hand.length && (this.foeField.length || this.gy.some(revivable))) return 245;
    return BLOCK;
  }

  private canLinkWithSpare(rating: number, min: number, spendBoss = false) {
    const pool = this.board.filter(c => spendBoss || !boss(c));
    const sums = Array.from({ length: rating + 1 }, () => new Set<number>());
    sums[0].add(0);
    for (const c of pool) {
      for (let count = rating - 1; count >= 0; count--) {
        for (const total of sums[count]) {
          if (total + 1 <= rating) sums[count + 1].add(total + 1);
          if (c.link && total + c.link <= rating) sums[count + 1].add(total + c.link);
        }
      }
    }
    return sums.some((values, count) => count >= min && values.has(rating));
  }

  private special(c: Card) {
    const score = this.baseSpecial(c);
    const code = c.code;
    if (this.ownTurn && code === C.gigantic && this.sprightFinishSoon()) return BLOCK;
    const extra = c.location === EXTRA;
    const payoff = code === C.sunny || code === C.caesar ? 170 :
      code === C.sp && this.removalWindow('banish', true) ? 190 :
      code === C.gigantic ? 155 : TWIN_LINKS.has(code) ? (this.live(C.sunny) ? 40 : 135) :
      code === C.red || code === C.carrot ? this.board.some(x => two(x) && !boss(x)) ? 125 : 45 : 70;
    const next = code === C.gigantic ? [DECK] :
      TWIN_LINKS.has(code) && !this.board.some(x => TWIN_LINKS.has(x.code)) ? [GY, EXTRA, GY, EXTRA] : [];
    return this.taxed(score, payoff, extra ? EXTRA : c.location, ...next);
  }

  private baseSpecial(c: Card) {
    if (!this.canSummon(c)) return BLOCK;
    const code = c.code;
    if (c.location !== EXTRA) {
      if (!this.ownTurn) return BLOCK;
      if ([C.frost, C.treat].some(id => id === code)) {
        const partner = code === C.frost ? LILLA : KISIKIL;
        return this.board.some(x => partner.has(x.code)) && (!this.live(C.sunny) || this.extraAllowed(C.gigantic)) ? 407 : BLOCK;
      }
      if (SPRIGHT_BODIES.has(code)) {
        if (this.readyNormal()) return BLOCK;
        if (code === C.blue || code === C.jet) return 421;
        return this.board.some(x => two(x)) && !this.live(code) ? 415 : BLOCK;
      }
      if (code === C.emp) return this.slots > 0 && (!this.live(C.sunny) || this.board.length > 1) ? 392 : BLOCK;
      if (code === C.kisikilLilla) return this.foeField.length >= 3 && !this.live(C.sunny) &&
        this.board.filter(x => type(x, LINK) && !boss(x)).length >= 2 ? 288 : BLOCK;
      return BLOCK;
    }
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    switch (code) {
      case C.deal:
        return !this.live(C.sunny) && !this.live(C.deal) && !this.used(C.deal) &&
          (this.inDeck(C.sweet) || this.inDeck(C.liveLilla) || this.inDeck(C.treat)) &&
          (this.board.length > 1 || this.inDeck(C.sweet) || this.has(C.sweet, GY)) ? 396 : BLOCK;
      case C.evilKisikil:
      case C.evilLilla: {
        const partner = code === C.evilKisikil ? LILLA : KISIKIL;
        const other = code === C.evilKisikil ? C.evilLilla : C.evilKisikil;
        if (this.live(C.sunny) || this.live(code) ||
            this.board.filter(x => !boss(x)).length < 2) return BLOCK;
        const already = this.board.some(x => partner.has(x.code));
        const revival = this.twinGrave(partner).length > 0 || already;
        if (!revival && !this.live(other)) return BLOCK;
        if (this.live(other) && !this.used(other, 1) && this.board.length > 1 && this.board.some(x => x.code !== other))
          return 378;
        return (code === C.evilKisikil ? 365 : 359) + (this.live(other) ? 24 : 0) -
          (this.used(code, 1) && !this.live(other) ? 45 : 0);
      }
      case C.sunny:
        if (this.live(code)) return BLOCK;
        if (this.twinPairWithBoard()) return 389;
        return this.state.turn > 1 && this.foeField.length && hasCard(this.board, C.evilLilla) &&
          this.twinGrave(KISIKIL).length ? 285 : BLOCK;
      case C.requiem:
        if (this.live(code) || this.used(code) || !this.board.some(x => lightFiend(x) && !boss(x)) ||
            ![C.redTears, C.engraver].some(x => this.recruitable(x, true))) return BLOCK;
        // Lurrie becomes Requiem fuel while Deal and Sweet keep the Twin line alive.
        return this.extraAllowed(C.caesar) && this.live(C.lurrie) && this.hasTwinLine() &&
          this.recruitable(C.redTears, true) ? 409 : 379;
      case C.sequence:
        return !this.live(code) && !this.used(code) && this.canFuse() && this.canLinkWithSpare(2, 2) &&
          (this.gy.some(lightFiend) || this.board.filter(lightFiend).length >= 2) ? 385 : BLOCK;
      case C.caesar: return !this.live(code) ? 388 : BLOCK;
      case C.sanctity:
        return !this.live(code) && this.canLinkWithSpare(3, 2) &&
          (this.live(C.desirae) || this.live(C.rex) ||
            this.gy.some(x => lightFiend(x) && !type(x, LINK) && revivable(x))) ? 322 : BLOCK;
      case C.mirror:
        return !this.live(code) && !this.live(C.desirae) && !this.live(C.rex) &&
          (this.activeFiendsmithRoute() || this.state.turn > 1 && this.projectedLethal([c])) ? 273 : BLOCK;
      case C.necroquip:
        return !this.live(code) && this.extraAllowed(C.caesar) &&
          (hasCard(this.board, C.engraver) || hasCard(this.board, C.fusionLacrima) || this.has(C.engraver, GY)) ? 374 : BLOCK;
      case C.gigantic:
        return !this.live(code) && !this.used(code) && [...SPRIGHT_BODIES, ...LIVE].some(x => this.recruitable(x)) ? 397 : BLOCK;
      case C.sprind: {
        const funded = this.board.some(x => x.overlays?.length);
        const spare = this.board.filter(x => !boss(x) && !x.overlays?.length && !TWIN_LINKS.has(x.code));
        return !this.live(code) && this.canLinkWithSpare(2, 2) &&
          (funded && spare.length >= 2 && (this.liveNegate() || this.board.length >= 3) ||
            !funded && spare.length >= 3 && this.inDeck(C.emp)) ? 298 : BLOCK;
      }
      case C.ip: {
        const disposable = this.board.filter(x => !type(x, LINK) && !boss(x));
        const extraBodies = disposable.filter(x => !LIVE.has(x.code) && !FIENDSMITH.has(x.code) &&
          x.code !== C.gigantic && !x.overlays?.length);
        return !this.live(code) && disposable.length >= 2 && this.board.filter(x => !boss(x)).length >= 3 &&
          [C.sp, C.underworld, C.unicorn, C.unchained, C.bao].some(x => this.extraAllowed(x)) ?
          (extraBodies.length >= 2 && this.hasTwinLine() ? 377 : 242) : BLOCK;
      }
      case C.sp:
        return !this.live(code) && this.canLinkWithSpare(2, 2) &&
          (this.removalWindow('banish', true, [...this.foeField, ...this.foeGy]) ||
            this.board.filter(x => !boss(x)).length >= 3) ?
          (this.foeField.some(x => this.removal(x, 'banish', true) >= 92) ? 372 : 264) : BLOCK;
      case C.unchained:
        if (this.live(code) || !this.removalWindow('destroy', true)) return BLOCK;
        if (this.yubelObstruction('destroy', true) && this.canLinkWithSpare(4, 2, this.nightmarePain())) return 432;
        return this.canLinkWithSpare(4, 2) ? 277 : BLOCK;
      case C.bao:
        return !this.live(code) && this.canLinkWithSpare(4, 2) && this.hand.length > 0 &&
          (this.foeField.length || this.gy.some(x => revivable(x) && (x.attribute === LIGHT || x.attribute === DARK))) ? 278 : BLOCK;
      case C.unicorn:
        if (!this.hand.length || !this.removalWindow('return', true)) return BLOCK;
        if (this.yubelObstruction('return', true) && this.canLinkWithSpare(3, 2, true)) return 514;
        return this.canLinkWithSpare(3, 2) ? 276 : BLOCK;
      case C.gryphon: return !this.live(code) && this.canLinkWithSpare(4, 2) && !this.live(C.sunny) ? 249 : BLOCK;
      case C.underworld: return this.foes.some(x => this.removal(x, 'send') >= 85) ? 329 : BLOCK;
      case C.deathcaster:
        return !this.live(code) && this.canLinkWithSpare(2, 2) && this.hand.length && this.gy.some(x => x.race === FIEND && revivable(x) &&
          (TWIN_LINKS.has(x.code) || x.code === C.engraver || x.code === C.redTears)) ? 268 : BLOCK;
      case C.chaosAngel:
        return this.state.turn > 1 && this.removalWindow('banish', true) ? 312 : BLOCK;
      case C.centaurea:
        return this.state.turn > 1 && this.state.phase === MAIN && (this.extraAllowed(C.zeus) ||
          this.foes.some(x => this.removal(x, 'return') >= 80)) ? 261 : BLOCK;
      case C.downerd: return this.extraAllowed(C.zeus) && this.state.phase === MAIN2 ? 352 : BLOCK;
      case C.zeus: return this.state.phase === MAIN2 && !this.live(code) &&
        this.board.some(x => zeusBase(x) && this.wipe('send', x, true)) ? 348 : BLOCK;
      default: return BLOCK;
    }
  }

  private gearOn(c: Card) {
    return this.backrow.filter(x => FIEND_LINKS.has(x.code) && this.m.equips.has(slot(x)) &&
      sameSlot(this.m.equips.get(slot(x))!, c));
  }

  private fuelFor(c: Card) {
    return this.gy.some(x => lightFiend(x) && !sameSlot(x, c));
  }

  private reserveEngraverForCaesar() {
    if (!this.extraAllowed(C.caesar) || ![C.absorber, C.necroquip].some(x => this.extraAllowed(x)) ||
        this.used(C.sequence)) return false;
    const availableFuel = (c: Card) => c.code !== C.engraver && !TWIN_LINKS.has(c.code) && lightFiend(c);
    if (this.live(C.sequence)) return this.gy.filter(availableFuel).length >= 3;
    return this.extraAllowed(C.sequence) && this.canLinkWithSpare(2, 2) &&
      this.gy.filter(availableFuel).length + Math.min(2, this.board.filter(availableFuel).length) >= 3;
  }

  private canTag(c: Card) {
    const k = this.twinGrave(KISIKIL), l = this.twinGrave(LILLA);
    const slots = this.slots + Number(c.sequence < 5);
    const pair = slots >= 2 && hasCard(k, C.evilKisikil) && hasCard(l, C.evilLilla);
    if (!k.length && !l.length || slots <= 0) return BLOCK;
    if (this.threatened(c)) return pair ? 270 : 190;
    if (!pair) return BLOCK;
    if (this.ownTurn) {
      if ((this.main || this.battle) && this.yubelObstruction('destroy', true) &&
          !this.used(C.evilLilla)) return 449;
      if (this.battle && this.m.attacked.has(slot(c)) && this.projectedLethal(
        [...k.filter(x => x.code === C.evilKisikil).slice(0, 1), ...l.filter(x => x.code === C.evilLilla).slice(0, 1)]))
        return 355;
      return this.main && this.state.turn > 1 && this.foes.some(x => this.removal(x, 'destroy', true) >= 92) ? 247 : BLOCK;
    }
    const enemy = this.enemy();
    if (!this.removalWindow('destroy', true)) return BLOCK;
    if (this.state.phase === END || this.battle) return 221;
    if (this.main && (this.foeField.some(x => this.removal(x, 'destroy', true) >= 72) ||
        enemy && this.threat(enemy) >= 77)) return 219;
    return BLOCK;
  }

  private sunnyCostAvailable() {
    return this.inDeck(C.kisikilLilla) || this.has(C.kisikilLilla, HAND) ||
      this.board.some(c => EVIL.has(c.code) && !boss(c));
  }

  private revivalPriority(c: Card) {
    switch (c.code) {
      case C.evilKisikil: return this.used(c.code) ? 170 : 264;
      case C.evilLilla: return this.removalWindow('destroy', true) && !this.used(c.code) ? 278 : 249;
      case C.sunny: return 248;
      case C.desirae: return 235;
      case C.engraver: return this.board.some(x => level(x) === 6 && lightFiend(x)) ? 262 : 245;
      case C.redTears: return this.used(c.code) ? 169 : 252;
      case C.sweet: return 158;
      case C.deal: return this.used(c.code) ? 136 : 214;
      case C.frost: case C.treat: return 147;
      default: return 130 + atk(c) / 100;
    }
  }

  private activation(c: Card, desc: number): number {
    const score = this.baseActivation(c, desc);
    if (score <= 0 || this.drawCost(HAND, DECK, EXTRA, GY) === 0) return score;
    const code = c.code, offset = effect(code, desc);
    if (code === C.liveKisikil || code === C.liveLilla) {
      const partner = code === C.liveKisikil ? LILLA : KISIKIL;
      const origins = [...(this.copiesInDeck(partner) ? [DECK] : []),
        ...(this.hand.some(x => partner.has(x.code)) ? [HAND] : [])];
      return Math.max(BLOCK, ...origins.map(loc => this.taxed(score, 100, loc)));
    }
    if (code === C.requiem && c.location === MZ && offset !== 1) {
      const monsters = [C.redTears, C.engraver];
      const sources = [HAND, DECK].filter(loc => monsters.some(id =>
        loc === HAND ? this.has(id, HAND) : this.recruitable(id)));
      return Math.max(BLOCK, ...sources.map(loc => this.taxed(score, 115, loc)));
    }
    if (code === C.entrance || code === C.gigantic || code === C.starter)
      return this.taxed(score, code === C.gigantic || code === C.starter ? 140 : 90, DECK);
    if (code === C.sequence && c.location === MZ && offset !== 1 || code === C.tract && c.location === GY ||
        code === C.sanct) return this.taxed(score, 150, EXTRA);
    if (TWIN_LINKS.has(code) && offset === 1)
      return this.taxed(score, !this.ownTurn && (this.threatened(c) || this.removalWindow('destroy', true)) ? 170 :
        this.extraAllowed(C.sunny) ? 140 : 50, GY, ...(this.ownTurn && this.extraAllowed(C.sunny) && !this.twinPairWithBoard() ? [EXTRA] : []));
    if (code === C.sunny && c.location === MZ && offset !== 1)
      return this.taxed(score, this.threatened(c) || this.removalWindow('destroy', true) ? 215 : 45, GY);
    if (c.location === GY && [C.sweet, C.lurrie, C.engraver, C.redTears].some(id => id === code) ||
        code === C.deathcaster || code === C.sanctity) return this.taxed(score, 85, GY);
    return score;
  }

  private spEvadeValue(c: Card) {
    return c.location === MZ && face(c) && c.targetable !== false &&
      c.controller === 0 && this.threatened(c) ? 130 + this.retain(c) : 0;
  }

  private baseActivation(c: Card, desc: number): number {
    const code = c.code;
    const offset = effect(code, desc);
    const enemy = this.enemy();
    const priority = this.threat(enemy);
    const previous = this.chains.at(-2);
    if (disabled(c) || this.m.called.active(code, this.state.turn) ||
        c.location === SZ && this.m.impermColumns.has(c.sequence)) return BLOCK;
    if (code === C.thrust) {
      const visible = this.own.filter(x => x.location === DECK);
      const pool = visible.length ? visible : [...new Set(this.deck.main)].filter(id => this.inDeck(id))
        .map(id => printed({ code: id, location: DECK, sequence: 0, controller: 0 }));
      return pool.some(x => this.thrustValue(x).score > 0) ? 205 : BLOCK;
    }
    if (HANDTRAPS.has(code) && (code !== C.sweet || c.location === HAND)) return this.handtrap(c);
    const generalGuard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.foeField.length > 0, foeGyLength: this.foeGy.length,
    });
    if (generalGuard === false && !(code === C.sp && offset === 1)) return BLOCK;
    const spell = boardSpellScore(c, this.frame, { drawLocked: false, drawProhibited: false, ownValue: x =>
      this.retain(printed({ ...x, sequence: x.sequence ?? 0 })) });
    if (spell !== undefined) {
      if (code === C.cyclone && this.state.lp[0] <= 1000) return BLOCK;
      if (spell > 0 && (code === C.cyclone || code === artworkCode(C.duster)) && this.nightmarePain()) return 535;
      return spell;
    }
    if (code === C.strike) return controlTrapScore(c, this.frame, TERMINALS, codes(...LIVE, ...TWIN_LINKS),
      0, this.m.pendingSummon, this.m.recentSummon) ?? BLOCK;

    switch (code) {
      case C.liveKisikil: case C.liveLilla:
        return this.ownStarter(code) && this.slots > 0 ? 500 : BLOCK;
      case C.snitch:
        return c.location !== SZ || !face(c) || desc === 0 ? (this.readyNormal() ? 271 : 447) : BLOCK;
      case C.password:
        return this.copiesInDeck(TWIN_SPELLS) ? (this.readyNormal() || this.has(C.snitch, HAND) ? 267 : 451) : BLOCK;
      case C.entrance:
        return this.ownTurn && this.main && this.slots > 0 && this.hand.some(x => x.code !== code) &&
          (!this.readyNormal() || this.m.normalUsed) && !this.live(C.sunny) &&
          this.copiesInDeck(LIVE) ? (this.activeFiendsmithRoute() ? 267 : 427) : BLOCK;
      case C.frost: return c.location === GY ? 318 : BLOCK;
      case C.treat: return c.location === GY && this.foes.some(x => face(x) && atk(x) > 0) ? 198 : BLOCK;
      case C.sweet:
        return c.location === GY && this.ownTurn && this.slots > 0 && this.canSummon(c, false) &&
          this.board.some(x => KISIKIL.has(x.code)) && !this.live(C.sunny) ?
          (this.extraAllowed(C.gigantic) && this.board.length > 1 ? 292 :
            this.board.filter(x => KISIKIL.has(x.code)).length === 1 && this.board.some(x => LILLA.has(x.code)) ? 392 : 377) : BLOCK;
      case C.deal:
        return this.ownTurn && !this.used(code) && (this.inDeck(C.sweet) ||
          this.inDeck(C.liveLilla) && this.inDeck(C.treat) || this.board.length >= 2 &&
          this.inExtra(C.evilLilla) && this.deck.extra.filter(x => x === C.evilLilla).length > 1) ? 441 : BLOCK;
      case C.evilKisikil: case C.evilLilla: {
        const partner = code === C.evilKisikil ? LILLA : KISIKIL;
        if (offset !== 1)
          return code === C.evilKisikil ? 395 : this.removalWindow('destroy', true) ? 340 : BLOCK;
        if (!this.main || this.board.some(x => partner.has(x.code)) || this.slots <= 0 ||
            !this.twinGrave(partner).length) return BLOCK;
        if (!this.ownTurn) {
          if (code === C.evilKisikil && !this.removalWindow('destroy', true) && !this.threatened(c))
            return BLOCK;
          return 212;
        }
        // Engine actions that establish non-Fiend interaction outrank this activation.
        return this.sprightFinishSoon() ? 269 : 334;
      }
      case C.sunny:
        return c.location === GY || offset === 1 ?
          this.ownTurn && this.sunnyCostAvailable() && this.removalWindow('send') ?
            (this.yubelObstruction('send') ? 552 : 366) : BLOCK : this.canTag(c);
      case C.kisikilLilla: return this.foeField.length > 2 ? 326 : BLOCK;
      case C.rap: return c.location === SZ && face(c) ? 327 : this.live(C.sunny) || this.board.some(x => EVIL.has(x.code)) ? 112 : BLOCK;
      case C.engraver:
        if (c.location === HAND) return this.inDeck(C.tract) && !this.has(C.tract, HAND) ? 461 :
          this.inDeck(C.paradise) && (this.live(C.desirae) || this.live(C.rex)) ? 312 : BLOCK;
        if (c.location === GY) return this.slots > 0 && this.canSummon(c, false) && this.fuelFor(c) &&
          (this.extraAllowed(C.sequence) || this.extraAllowed(C.caesar) || this.ownTurn && this.state.turn > 1) ?
          (this.reserveEngraverForCaesar() ? 343 : 411) : BLOCK;
        return this.removalWindow('send', true, this.foes) &&
          this.backrow.some(x => FIEND_LINKS.has(x.code) && this.m.equips.has(slot(x))) ?
          (this.yubelObstruction('send', true, this.foes) ? 511 : 333) : BLOCK;
      case C.tract:
        if (c.location === GY || offset === 1) return this.canFuse() && this.ownTurn &&
          !this.live(C.desirae) && !this.live(C.caesar) && !this.live(C.rex) ? 351 : BLOCK;
        return this.inDeck(C.lurrie) && !this.readyNormal() ? 432 :
          this.copiesInDeck(codes(C.engraver, C.redTears, C.lurrie)) && !this.readyNormal() ? 335 : BLOCK;
      case C.lurrie: return c.location === GY ? 452 : BLOCK;
      case C.redTears:
        if (c.location === GY || offset === 1) return !this.ownTurn &&
          this.gy.some(x => FIEND_LINKS.has(x.code) && revivable(x) && this.canSummon(x, false)) ?
          (this.state.phase === END || this.threatened(c) ? 229 : 165) : BLOCK;
        return this.copiesInDeck(FIENDSMITH) ? 468 : BLOCK;
      case C.requiem:
        if (c.location === GY || offset === 1) return this.ownTurn && this.board.some(x => lightFiend(x) &&
          !type(x, LINK) && (x.code === C.desirae || x.code === C.rex ||
            this.extraAllowed(C.necroquip) && x.code === C.redTears)) ? 366 : BLOCK;
        return this.main && [C.redTears, C.engraver].some(x => this.recruitable(x, true)) &&
          (this.ownTurn || this.threatened(c) || this.state.phase === MAIN2) ? 473 : BLOCK;
      case C.sequence:
        if (c.location === GY || offset === 1) return this.ownTurn && this.board.some(x =>
          lightFiend(x) && !type(x, LINK) && (x.code === C.desirae || x.code === C.rex)) ? 427 : BLOCK;
        return this.ownTurn && this.canFuse() ? 419 : BLOCK;
      case C.sanctity:
        return this.gy.some(x => lightFiend(x) && !type(x, LINK) && revivable(x) && this.canSummon(x, false)) &&
          (this.ownTurn || this.threatened(c) || this.state.phase === END || this.main && this.threatened(
            this.board.find(x => x.code === C.desirae) ?? c)) ? 357 : BLOCK;
      case C.desirae:
        if (c.location === GY || offset === 1) return this.removalWindow('send', true) && this.fuelFor(c) ?
          (this.yubelObstruction('send', true) ? 517 : 339) : BLOCK;
        if (this.ownTurn && this.nightmarePain() && this.gearOn(c).length) return 502;
        return this.gearOn(c).length && (enemy && this.enemyCard(enemy) && priority >= 72 ||
          this.ownTurn && !this.chains.length && this.foes.some(x => this.negateValue(x, false) >= 94)) ? 239 : BLOCK;
      case C.fusionLacrima:
        if (offset === 1) return this.fuelFor(c) ? (this.state.lp[1] <= 1200 ? 900 : 349) : BLOCK;
        return this.slots > 0 || !this.has(C.engraver, HAND) ? 422 : BLOCK;
      case C.rex:
        return c.location === GY || offset === 1 ? (this.gy.some(x => x.code !== code && FIENDSMITH.has(x.code)) ||
          this.has(C.engraver, BANISHED) ? 371 : BLOCK) : this.hand.length && this.copiesInDeck(FIENDSMITH) ? 359 : BLOCK;
      case C.caesar:
        if (c.location === GY || offset === 2 || c.overlays?.length === 0) return BLOCK;
        return enemy && priority >= 60 && !publicActivationNegationProtected(enemy, this.frame) &&
          (publicEffectSpecialSummons(enemy) || this.p.opcode === 16) ? 248 : BLOCK;
      case C.absorber:
        return c.location !== GY && offset !== 1 || this.ownTurn && this.slots > 0 &&
          this.gy.filter(x => x.code !== code && lightFiend(x) && level(x) >= 6).length >= 2 &&
          !this.live(C.caesar) ? 344 : BLOCK;
      case C.necroquip:
        return c.location === GY || (offset === 1 || offset === -1) &&
          this.hand.some(x => this.normal(x) > 0) ? 326 : BLOCK;
      case C.mirror: return 305;
      case C.paradise: {
        if (c.location === GY || offset === 1) return this.removalWindow('send', true) && this.inExtra(C.desirae) ||
          this.inExtra(C.rex) && this.gy.some(x => FIENDSMITH.has(x.code)) ? 313 : BLOCK;
        const keep = this.board.find(x => lightFiend(x) && level(x) >= 7);
        return keep && this.wipe('send', keep) ? 243 : BLOCK;
      }
      case C.sanct: return c.location === GY && this.canFuse() && !this.live(C.desirae) &&
        !this.live(C.caesar) && !this.live(C.rex) ? 343 : BLOCK;
      case C.starter:
        return this.slots > 0 && !this.readyNormal() && [...SPRIGHT_BODIES].some(x => this.starterRecruitable(x)) &&
          !this.sprightFinishSoon() && (this.ownTurn && this.main || !this.ownTurn &&
            (this.state.phase === END || this.main && (enemy || this.foes.length > 0))) ? 403 : BLOCK;
      case C.blue: return this.copiesInDeck(codes(C.jet, C.red, C.carrot)) ? 485 : BLOCK;
      case C.jet: return this.copiesInDeck(codes(C.starter, C.doubleCross, C.smashers)) ? 483 : BLOCK;
      case C.gigantic:
        return this.ownTurn && this.main && !this.sprightFinishSoon() && this.slots > 0 &&
          [...SPRIGHT_BODIES, ...LIVE].some(x => this.recruitable(x)) ?
          (this.recruitable(C.blue) && !this.used(C.blue) && !this.has(C.blue, HAND) ? 438 : 412) : BLOCK;
      case C.red: case C.carrot: {
        const source = enemy && this.enemyCard(enemy);
        const knownType = source?.type ?? (enemy ? PRINTED[enemy.card]?.[0] : undefined);
        const monsterEffect = knownType ? Boolean(knownType & MONSTER) : enemy?.location !== SZ;
        return enemy && Boolean(monsterEffect) === (code === C.red) && priority >= 62 &&
          this.board.some(x => !sameSlot(x, c) && two(x) &&
            (!boss(x) || SPRIGHT_BODIES.has(x.code) && priority >= 96)) ? 227 : BLOCK;
      }
      case C.sprind:
        return offset === 1 ? this.removalWindow('return', true, this.foes) ? 218 : BLOCK :
          this.inDeck(C.emp) || this.inDeck(C.frost) || this.inDeck(C.liveLilla) ? 381 : BLOCK;
      case C.smashers:
        if (offset >= 0 && offset !== 2 || !this.removalWindow('banish') ||
            !this.board.some(x => two(x) && !boss(x))) return BLOCK;
        return this.ownTurn && this.yubelObstruction('banish') ? 496 : 217;
      case C.doubleCross:
        if (offset <= 0 && this.board.some(x => x.rank === 2) &&
            this.foeGy.some(x => this.doubleCrossRevivalTarget(x))) return 266;
        if (offset === 2) return Boolean(enemy && enemy.targets.some(x => x.location === GY)) ||
          this.state.phase === END && this.gy.some(x => TWIN_LINKS.has(x.code) && revivable(x)) ? 207 : BLOCK;
        return this.foes.some(x => face(x) && this.removal(x, 'send', true) > 0) &&
          (this.ownTurn || priority >= 66 || this.state.phase === END || this.battle) ? 228 : BLOCK;
      case C.emp: return this.removalWindow('return', true) ? this.yubelObstruction('return', true) ? 475 : 227 : BLOCK;
      case C.ip:
        return !this.ownTurn && this.main && (this.foeField.length || this.board.some(x => this.threatened(x))) &&
          this.deck.extra.some(id => this.extraAllowed(id) &&
            this.ipTarget(printed({ code: id, controller: 0, location: EXTRA, sequence: 0 })) > 0) &&
          this.board.some(x => x.code !== C.ip && !boss(x)) ? 216 : BLOCK;
      case C.sp: {
        if (offset !== 1) return !this.projectedLethal() &&
          (this.removalWindow('banish', true) || this.removalWindow('banish', true, this.foeGy)) ? 323 : BLOCK;
        const targetableOwn = this.board.filter(x => face(x) && x.targetable !== false);
        const saveTerminal = targetableOwn.length >= 2 &&
          targetableOwn.some(x => this.spEvadeValue(x) > 0 && boss(x)) &&
          targetableOwn.some(x => x.code === C.sp || !boss(x) || this.threatened(x));
        return enemy && (this.board.filter(x => this.spEvadeValue(x) > 0).length >= 2 || saveTerminal ||
          this.foes.some(x => face(x) && this.removal(x, 'banish', true) >= 55) &&
          (priority >= 72 || this.threatened(c))) ? 217 : BLOCK;
      }
      case C.unicorn:
        return this.hand.length && this.removalWindow('return', true) ?
          (this.yubelObstruction('return', true) ? 514 : 322) : BLOCK;
      case C.unchained:
        return this.removalWindow('destroy', true) ? (this.yubelObstruction('destroy', true) ? 482 : 303) : BLOCK;
      case C.underworld:
        return offset === 1 ? enemy && priority >= 55 && !publicActivationNegationProtected(enemy, this.frame) &&
          (publicEffectRevivesFromGrave(enemy) || this.p.opcode === 16) ? 241 : BLOCK :
          this.foes.some(x => this.negateValue(x, false) > 0) ? 327 : BLOCK;
      case C.bao:
        if (offset === 1) return 324;
        return this.hand.length && (this.removalWindow('destroy') ||
          this.threatened(c) && this.gy.some(x => (x.attribute === LIGHT || x.attribute === DARK) && revivable(x))) ? 225 : BLOCK;
      case C.gryphon:
        return this.hand.length && this.gy.some(x => type(x, SPELL | TRAP)) ? 319 : BLOCK;
      case C.deathcaster:
        return this.ownTurn && this.hand.length && this.gy.some(x => x.race === FIEND && revivable(x) &&
          (TWIN_LINKS.has(x.code) || x.code === C.engraver || x.code === C.redTears)) &&
          !this.live(C.sunny) ? 301 : BLOCK;
      case C.chaosAngel: return this.removalWindow('banish', true) ? 332 : BLOCK;
      case C.centaurea: return 229;
      case C.downerd: return 100;
      case C.zeus: return zeusReload(desc) ? 315 : zeusWipe(c, this.chains, this.wipe('send', c, true)) ? 251 : BLOCK;
      case C.called: return calledEffectTarget(c, this.frame) || calledRevivalTargetInstance(c, this.frame) ?
        (previous?.owner === 0 ? 245 : 218) : BLOCK;
      case C.droplet: return this.foes.some(x => this.negateValue(x, false) >= (this.ownTurn ? 91 : 110)) &&
        this.own.some(x => !sameSlot(x, c) && (x.location === HAND && this.retain(x) < 110 ||
          field(x) && !boss(x) && !sameSlot(x, c))) ? 235 : BLOCK;
      case C.talent: return this.ownTurn && this.main ? (this.foes.length ? 287 : 286) : BLOCK;
      default: return BLOCK;
    }
  }

  private wipe(mode: RemovalMode, keep: Card, zeus = false) {
    const gain = this.foeField.reduce((n, c) => n + (zeus ? zeusThreat(c, this.removal(c, mode)) :
      Math.max(0, this.removal(c, mode))), 0);
    const cost = this.field.filter(c => !sameSlot(c, keep)).reduce((n, c) => n + this.retain(c) / 2, 0);
    return gain >= 80 && (gain - cost >= 60 || this.threatened(keep) && gain > cost);
  }

  private retain(c: Card) {
    if (c.code === C.lurrie && this.canSummon(c, false)) return 4;
    if (c.code === C.sweet && (this.used(c.code) || this.board.some(x => KISIKIL.has(x.code)))) return 22;
    if (c.code === C.kisikilLilla || c.code === C.engraver && this.fuelFor(c)) return 26;
    if (boss(c) && c.location === MZ && !disabled(c)) return 245;
    if (c.location === HAND && this.hand.filter(x => x.code === c.code).length > 1) return 35;
    if (c.code === C.rap || c.code === C.snitch && c.location === SZ && face(c)) return 30;
    if (TWIN_LINKS.has(c.code)) return disabled(c) ? 29 : 116;
    if (LIVE.has(c.code)) return c.location === HAND && this.ownStarter(c.code) ? 134 : 60;
    if (HANDTRAPS.has(c.code) || c.code === C.called || c.code === C.strike) return 112;
    return 40 + atk(c) / 80 + (FIENDSMITH.has(c.code) || SPRIGHT.has(c.code) ? 24 : 0);
  }

  private twinSearch(c: Card) {
    if (c.code === C.sweet) return this.has(C.sweet, HAND) ? 170 : 325;
    if (this.ownStarter(c.code) && !this.m.normalUsed && !this.field.some(x => x.location === MZ) && !this.readyNormal())
      return c.code === C.liveKisikil ? 412 : 398;
    if (c.code === C.frost) return this.has(C.frost, HAND) ? 124 : 292;
    if (c.code === C.treat) return this.has(C.treat, HAND) ? 113 : 263;
    return this.has(c.code, HAND) ? 122 : 251;
  }

  private sprightSearch(c: Card) {
    switch (c.code) {
      case C.blue: return this.used(C.blue) || this.has(C.blue, HAND) || this.live(C.blue) ? 160 : 350;
      case C.jet: return this.used(C.jet) || this.has(C.jet, HAND) || this.live(C.jet) ? 164 : 334;
      case C.red: return this.live(C.red) || this.has(C.red, HAND) ? 125 : 312;
      case C.carrot: return this.live(C.carrot) || this.has(C.carrot, HAND) ? 125 : 302;
      case C.starter: return !this.live(C.sunny) && !this.used(C.starter) && !this.has(C.starter, HAND) &&
        this.slots > 0 && [...SPRIGHT_BODIES].some(x => this.starterRecruitable(x)) ? 342 : 204;
      case C.doubleCross: return this.board.some(two) || this.extraAllowed(C.gigantic) ? 321 : 225;
      case C.smashers: return 288;
      default: return LIVE.has(c.code) ? (this.board.some(x => KISIKIL.has(x.code) || LILLA.has(x.code)) ? 270 : 245)
        + (c.code === C.liveLilla && this.board.some(x => KISIKIL.has(x.code)) ||
          c.code === C.liveKisikil && this.board.some(x => LILLA.has(x.code)) ? 20 : 0) : 95;
    }
  }

  private giganticRecruit(c: Card) {
    const baseline = this.sprightSearch(c);
    if (!LIVE.has(c.code)) return baseline;
    const kisikil = KISIKIL.has(c.code);
    const family = kisikil ? KISIKIL : LILLA;
    if (this.board.some(x => family.has(x.code))) return baseline;
    const partner = kisikil ? LILLA : KISIKIL;
    const opposite = this.board.some(x => partner.has(x.code)) || this.twinGrave(partner).length > 0;
    const link = kisikil ? C.evilKisikil : C.evilLilla;
    const protectedBoard = this.live(C.red) || this.live(C.carrot) ||
      this.hand.some(x => x.code === C.red || x.code === C.carrot);
    return opposite && protectedBoard && !this.live(link) && this.extraAllowed(link) ?
      365 + Number(c.code === C.liveKisikil || c.code === C.liveLilla) * 5 : baseline;
  }

  private fusionChoice(c: Card) {
    if (!this.canSummon(c)) return BLOCK;
    const sixOnField = this.board.some(caesarMaterial);
    const canReviveEngraver = this.has(C.engraver, GY) && !this.used(C.engraver, 2);
    const canPair = this.extraAllowed(C.caesar) && (sixOnField || canReviveEngraver);
    const spareFuel = this.gy.filter(x => lightFiend(x) && !TWIN_LINKS.has(x.code) && x.code !== C.engraver).length;
    if (c.code === C.fusionLacrima) return canPair ? 407 : 332;
    if (c.code === C.desirae) return this.backrow.length < 5 &&
      (this.live(C.sequence) || this.gy.some(x => FIEND_LINKS.has(x.code))) ? 386 : 267;
    if (c.code === C.rex) return this.has(C.paradise, HAND) || this.has(C.paradise, SZ) ? 411 : 293;
    if (c.code === C.absorber) return canPair && (sixOnField || spareFuel >= 3) ? 409 : 254;
    if (c.code === C.necroquip) return canPair && (sixOnField || spareFuel >= 3) ? 401 : 278;
    return BLOCK;
  }

  private source(): Source {
    const chain = this.m.source();
    const intent = this.m.intent;
    const explicit = resolvePromptCardCode(this.p);
    const described = this.p.description && this.p.description >= 0x10000 ? this.p.description >>> 4 : 0;
    const code = explicit || described || (this.m.solving ? chain?.card : undefined) ||
      (intent?.kind !== 'attack' ? intent?.card.code : undefined) || chain?.card || 0;
    const chainDesc = chain?.card === code ? chain.description : undefined;
    const desc = this.p.description ?? (this.m.solving ? chainDesc : undefined) ??
      (intent?.card.code === code ? intent.desc : undefined) ?? chainDesc ?? 0;
    return { code, effect: effect(code, desc), hostile: chain?.card === code && chain.owner === 1 && intent?.card.code !== code };
  }

  private isMaterial(source: Source, pool: readonly Card[]) {
    const { code } = source;
    if (this.p.opcode === 20) return true;
    if (code === C.doubleCross) return false;
    if (MATERIAL_HINTS.has(this.hint)) return true;
    if (this.p.opcode !== 26) return false;
    if (pool.length && pool.every(c => c.location === EXTRA)) return false;
    const native = isMaterialSelectionPrompt(this.p.opcode, code, pool, NON_MATERIAL, FUSION_EFFECTS);
    // SELECT_UNSELECT_CARD serves both summon procedures and ordinary effects.
    // The summon intent supplies the destination for otherwise hintless toggles.
    return Boolean(native && (this.m.summonTarget || this.m.intent?.kind === 'summon' ||
      !this.m.solving && this.m.intent?.kind !== 'activate' && code &&
      (PRINTED[code]?.[0] ?? 0) & (LINK | XYZ | FUSION | SYNCHRO)));
  }

  private material(c: Card, destination: number, picked: readonly Card[] = []) {
    if (c.controller === 1) return destination === C.underworld && c.location === MZ ?
      420 + Math.max(0, this.removal(c, 'send')) : BLOCK;
    if (destination === C.sunny) {
      if (TWIN_LINKS.has(c.code)) return 395 - Number(hasCard(picked, c.code)) * 144;
      return boss(c) ? -260 : 175 - this.retain(c) / 3;
    }
    if (destination === C.caesar) return caesarMaterial(c) ? 305 - this.retain(c) / 4 : BLOCK;
    if (destination === C.gigantic) return 195 + (c.link === 2 ? 48 : 0) -
      (TWIN_LINKS.has(c.code) && !this.used(c.code, 1) ? 116 : 0) -
      (LIVE.has(c.code) ? 80 : 0) -
      (boss(c) ? 168 : 0);
    if (destination === C.deal) return KISIKIL.has(c.code) ? 260 - this.retain(c) : BLOCK;
    if (TWIN_LINKS.has(destination)) {
      const match = destination === C.evilKisikil ? KISIKIL : LILLA;
      const opposite = destination === C.evilKisikil ? C.evilLilla : C.evilKisikil;
      if (c.code === opposite && !this.used(destination, 1)) return 263;
      if (boss(c)) return -330;
      return 240 - this.retain(c) / 2 + (match.has(c.code) && !picked.some(x => match.has(x.code)) ? 92 : 0) +
        (c.code === C.deal && this.used(C.deal) ? 32 : 0);
    }
    if (destination === C.desirae && c.code === C.engraver) return 420;
    if ([C.fusionLacrima, C.absorber, C.necroquip].some(id => id === destination) && c.code === C.engraver &&
        c.location === GY && this.extraAllowed(C.caesar)) return 34;
    if (destination === C.sprind && c.overlays?.length) return -247;
    if (destination === C.rex && c.code === C.fusionLacrima) return 326;
    if (destination === C.zeus) return this.wipe('send', c, true) ? zeusMaterial(c) : BLOCK;
    if (destination === C.downerd)
      return type(c, XYZ) ? 230 + (c.overlays?.length ?? 0) * 62 - (boss(c) ? 160 : 0) : BLOCK;
    if (destination === C.sequence && lightFiend(c)) return 250 - this.retain(c) / 2;
    if (destination === C.requiem && c.code === C.lurrie) return 308;
    if ((destination === C.ip || destination === C.sp) && this.hasTwinLine() &&
        (TWIN_LINKS.has(c.code) || LIVE.has(c.code) || c.code === C.gigantic)) return -245;
    if (this.m.solving && this.m.source()?.card === C.ip && c.code === C.ip) return 410;
    if (boss(c) && field(c)) return -270;
    if (c.location === GY && c.code === C.requiem) return this.live(C.desirae) ? 140 : 158;
    if (c.location === GY && c.code === C.lurrie) return 272;
    if (c.location === GY && c.code === C.redTears) return 233;
    if (c.code === C.necroquip || c.code === C.mirror || c.code === C.rex && c.location === GY) return 240;
    return 200 - this.retain(c) / 2;
  }

  private thrustValue(c: Card) {
    const handLegal = this.foes.length > 0 && !this.m.drawLocked;
    const setLegal = this.backrow.filter(x => x.sequence < 5).length < 5;
    let add = BLOCK, set = BLOCK;
    if (handLegal) {
      if (c.code === C.raigeki && this.removalWindow('destroy', false, this.foes)) add = 383;
      if (c.code === artworkCode(C.duster) && this.foeField.some(x => x.location === SZ)) add = 385;
      if (c.code === C.password && !this.readyNormal() && !this.readySearch() && !this.board.length) add = 370;
      if (c.code === C.tract && this.extraAllowed(C.requiem) && !this.has(C.tract, HAND) && !this.used(C.tract)) add = 363;
      if (type(c, TRAP) && !this.has(c.code, HAND)) add = c.code === C.imperm ? 315 : 150;
      if (add === BLOCK && type(c, SPELL)) add = this.has(c.code, HAND) ? 105 : 155;
    }
    if (setLegal && !this.has(c.code, SZ)) {
      if (c.code === C.imperm) set = 330;
      else if (c.code === C.paradise) set = this.gy.some(x => FIENDSMITH.has(x.code)) ? 335 : 215;
      else if (type(c, SPELL)) set = 140;
      else if (type(c, TRAP)) set = 190;
    }
    if (c.type !== SPELL && c.type !== TRAP) return { score: BLOCK, set: BLOCK, add: BLOCK };
    return { score: Math.max(add, set), set, add };
  }

  private search(c: Card, source: number) {
    switch (source) {
      case C.password:
        if (c.code === C.snitch) return this.has(C.snitch, HAND) || this.has(C.snitch, SZ) ? 146 : 390;
        if (c.code === C.entrance) return this.m.normalUsed && !this.board.length ? 370 : 286;
        if (c.code === C.kisikilLilla) return this.has(C.sunny, GY) ? 324 : 124;
        return c.code === C.rap ? 187 : 80;
      case C.snitch: return this.twinSearch(c);
      case C.liveKisikil: case C.liveLilla: {
        const name = source === C.liveKisikil ? LILLA : KISIKIL;
        if (!name.has(c.code) || !this.canSummon(c, false)) return BLOCK;
        if (c.code === C.sweet) return 152;
        if (c.location === HAND) return 111;
        return (c.code === C.liveKisikil ? 341 : c.code === C.liveLilla ? 329 : 303);
      }
      case C.entrance:
        if (c.code === C.liveKisikil || c.code === C.liveLilla) {
          if (!this.field.some(x => x.location === MZ) && this.ownStarter(c.code))
            return c.code === C.liveKisikil ? 397 : 388;
        }
        return c.code === C.frost || c.code === C.treat ? 279 : 244;
      case C.engraver: return c.code === C.tract ? 402 : c.code === C.paradise ? 284 : 230;
      case C.tract:
        if (c.code === C.lurrie) return this.extraAllowed(C.requiem) && this.canSummon(c, false) &&
          !this.has(C.lurrie, HAND) ? 403 : 211;
        if (c.code === C.engraver) return this.has(C.engraver, GY) ? 248 : 331;
        return this.has(C.redTears, HAND) ? 240 : 319;
      case C.requiem:
        if (c.code === C.redTears && !this.used(C.redTears)) return 391 + Number(c.location === DECK) * 15;
        if (c.code === C.engraver && !this.live(C.engraver)) return 353;
        return 175;
      case C.redTears:
        if (c.code === C.engraver) return !this.has(C.engraver, GY) ? 399 : 245;
        if (c.code === C.paradise) return 321;
        if (c.code === C.tract) return this.used(C.tract, 1) ? 230 : 309;
        return 205;
      case C.sprind:
        return c.code === C.emp ? 345 : c.code === C.frost ? 313 : c.code === C.sweet ? 304 : 160;
      case C.blue: case C.jet: return this.sprightSearch(c);
      case C.starter: {
        const cost = PRINTED[c.code]?.[2] ?? atk(c);
        return cost < this.state.lp[0] ? this.sprightSearch(c) : -900 - cost;
      }
      case C.gigantic: return this.giganticRecruit(c);
      case C.deal:
        if (c.code === C.sweet) return 432;
        if (c.location === EXTRA) return 32;
        return c.code === C.treat ? 375 : 330;
      case C.thrust: return this.thrustValue(c).score;
      case C.rex: case C.absorber:
        if (c.code === C.desirae) return this.removalWindow('send', true) && this.fuelFor(c) ? 411 : 167;
        if (c.code === C.engraver) return this.has(C.engraver, GY) ? 185 : 390;
        if (c.code === C.redTears) return 345;
        if (c.code === C.requiem || c.code === C.sequence) return 314;
        return 240;
      case C.paradise:
        if (c.code === C.desirae) return this.removalWindow('send', true) && this.fuelFor(c) ? 402 : 240;
        if (c.code === C.rex) return 359;
        return c.code === C.engraver && !this.has(C.engraver, GY) ? 340 : 254;
      default: return this.retain(c);
    }
  }

  private selectionScore(c: Card, source: Source, pool: readonly Card[], picked: readonly Card[], material: boolean) {
    const { code, effect: offset, hostile } = source;
    const h = this.hint;
    if (hostile) return c.controller === 0 ? 230 - this.retain(c) : 180 - Math.max(0, this.removal(c, 'send'));
    const destination = this.m.summonTarget ?? code;
    if (material) return this.material(c, destination, picked);
    if (code === C.doubleCross) {
      // Mode 0 targets a monster first, then chooses a Rank 2 to carry it on resolution.
      if (offset === 0 && (h === H.faceUp || this.m.solving))
        return c.controller === 0 && c.location === MZ && c.rank === 2 && face(c) ?
          (c.code === C.gigantic ? 320 : 245) : BLOCK;
      if (c.controller === 1)
        return c.location === GY ? this.removal(c, 'banish') + Number(this.doubleCrossRevivalTarget(c)) * 600 :
          this.removal(c, 'send', true);
      if (h === H.xyz || offset === 0) return -this.retain(c);
    }
    if (h === H.discard && c.controller === 0 && c.location === HAND) return 270 - this.retain(c);
    if (pool.every(x => x.location === EXTRA)) {
      if (FUSION_EFFECTS.has(code)) return this.fusionChoice(c);
      if (code === C.ip) return this.ipTarget(c);
    }
    if (code === C.sunny) {
      if (c.location === GY && c.controller === 0 && offset !== 1)
        return revivable(c) && this.canSummon(c, false) &&
          !picked.some(x => KISIKIL.has(c.code) ? KISIKIL.has(x.code) : LILLA.has(x.code)) ? this.revivalPriority(c) : BLOCK;
      if (c.controller === 1) return this.removal(c, 'send');
      const cost = !this.m.solving && pool.every(x => x.controller === 0) && EVIL.has(c.code);
      if (cost && c.code === C.kisikilLilla) return 430 + Number(c.location === DECK) * 30;
      return cost && !boss(c) && this.removalWindow('send') ? 260 - this.retain(c) : BLOCK;
    }
    if (code === C.evilLilla && (offset === 0 || h === H.destroy || pool.some(x => x.controller === 1)))
      return this.removal(c, 'destroy', true);
    if (code === C.deal) return c.controller === 0 ? this.search(c, code) : BLOCK;
    if (code === C.sp) {
      if (offset === 1) {
        if (c.location !== MZ || !face(c) || c.targetable === false) return BLOCK;
        if (c.controller === 1) {
          const value = this.removal(c, 'banish', true);
          return value > 0 ? value + 120 : value;
        }
        return this.spEvadeValue(c) || (boss(c) && c.code !== C.sp ? BLOCK : 170 - this.retain(c) / 4);
      }
      if (c.controller === 1) return this.removal(c, 'banish', true);
      if (offset !== 1 && !(picked.length || this.p.min === 2)) return BLOCK;
      return this.threatened(c) ? 310 :
        (boss(c) && c.code !== C.sp ? BLOCK :
          guardBossCostScore(c, code, boss) ?? (c.location === MZ && face(c) ? 170 : BLOCK));
    }
    if (code === C.smashers) {
      if (c.controller === 1) return this.removal(c, 'banish');
      if (c.location === HAND || c.location === GY)
        return SPRIGHT.has(c.code) ? 260 - this.retain(c) + (c.location === GY ? 65 : 0) : BLOCK;
      return two(c) && !boss(c) && this.foeField.length ? 231 - this.retain(c) / 2 : BLOCK;
    }
    if (code === C.engraver && offset === 1 && h === H.send) {
      if (c.controller === 0 && c.location === SZ && FIEND_LINKS.has(c.code))
        return 270 - (c.link ?? 1) * 20;
      return c.location === MZ ? this.removal(c, 'send', true) : BLOCK;
    }
    if (code === C.red || code === C.carrot) {
      if (c.controller !== 0 || !two(c)) return BLOCK;
      // Lilla is reusable interruption if its partner can revive it again.
      if (c.code === C.evilLilla && this.live(C.evilKisikil) && !this.used(C.evilKisikil, 1) &&
          !this.used(C.evilLilla) && this.foeField.length >= 2) return 284;
      return guardBossCostScore(c, code, boss) ?? 235 - this.retain(c) + Number((c.link === 2 || c.rank === 2) &&
        Boolean(this.enemy() && this.threat(this.enemy()) >= 75)) * 20;
    }
    if (h === H.detach || c.location === OVERLAY || h === H.detachFrom ||
        (code === C.gigantic || code === C.caesar || code === C.zeus || code === C.sprind) &&
        pool.every(x => x.controller === 0 && x.location === MZ && type(x, XYZ))) {
      if (c.code === C.fusionLacrima) return 300;
      if (c.code === C.engraver && !this.used(c.code, 2)) return 288;
      if (code === C.gigantic && type(c, LINK | XYZ | FUSION | SYNCHRO)) return 65;
      return 240 - this.retain(c) / 2;
    }
    if (code === C.imperm || code === C.veiler || code === C.desirae && offset !== 1 ||
        code === C.droplet && c.controller === 1 || h === H.negate && c.controller === 1) {
      if (c.controller !== 1) return BLOCK;
      const enemy = this.enemy();
      return this.negateValue(c, code !== C.desirae && code !== C.droplet) +
        (enemy && c.code === enemy.card && c.location === enemy.location && c.sequence === enemy.sequence ? 110 : 0);
    }
    if (code === C.called) {
      if (c.controller !== 1 || c.location !== GY) return BLOCK;
      const own = this.own.find(x => x.code === C.called && (x.location === HAND || x.location === SZ)) ??
        printed({ code: C.called, controller: 0, location: SZ, sequence: 0 });
      const activeChains = this.frame.chains.at(-1)?.card === C.called && this.frame.chains.at(-1)?.owner === 0
        ? this.frame.chains.slice(0, -1)
        : this.frame.chains;
      const targetFrame = { ...this.frame, chains: activeChains };
      const revival = this.m.calledTarget ?? calledRevivalTargetInstance(own, targetFrame);
      if (revival) {
        return this.removal(c, 'banish') + (sameSlot(c, revival) && c.code === revival.code ? 900 : c.code === revival.code ? 100 : 0);
      }
      const named = this.m.calledCode ?? calledEffectTarget(own, targetFrame);
      return this.removal(c, 'banish') + (named === c.code ? 600 : 0);
    }
    if (code === C.paradise && h === H.faceUp)
      return c.controller === 0 && lightFiend(c) ? this.retain(c) : BLOCK;
    if (h === H.equip) {
      if (code === C.mirror) return c.controller === 0 ? 200 + atk(c) / 100 : BLOCK;
      return c.controller === 0 && lightFiend(c) && !type(c, LINK) ?
        (c.code === C.desirae ? 420 : c.code === C.rex ? 370 : 180) : BLOCK;
    }
    if ((code === C.redTears && h === H.send || code === C.paradise || code === C.rex && offset !== 1 ||
        code === C.absorber && h === H.send || code === C.sprind && offset !== 1) &&
        (c.location === DECK || c.location === EXTRA)) return c.controller === 0 ? this.search(c, code) : BLOCK;
    if (c.controller === 0 && (c.location === DECK || h === H.add && c.location === BANISHED ||
        [C.liveKisikil, C.liveLilla, C.requiem].some(x => x === code) && c.location === HAND && h === H.summon)) {
      const value = this.search(c, code);
      const recruits = [C.liveKisikil, C.liveLilla, C.requiem].some(x => x === code) && h !== H.add;
      return value - (recruits && value > 0 ? this.drawCost(c.location) * 125 : 0);
    }
    if (c.controller === 0 && (c.location === GY || c.location === BANISHED)) {
      if (h === H.set) return c.code === C.imperm || c.code === C.strike ? 330 : this.retain(c);
      if (h === H.recycle || h === H.banish && code !== C.called) {
        if (c.code === C.lurrie) return 356;
        if (c.code === C.redTears && this.used(c.code, 1)) return 325;
        if (c.code === C.requiem && (this.live(C.desirae) || this.inExtra(C.desirae))) return 131;
        return 252 - this.retain(c) / 2;
      }
      if (!revivable(c) && h === H.summon || h === H.summon && !this.canSummon(c, false)) return BLOCK;
      return this.revivalPriority(c);
    }
    if (c.controller === 1) {
      if (code === C.talent && c.location === HAND) return (STARTER_EFFECTS.has(c.code) ? 140 : 0) + this.retain(c);
      if ([C.unchained, C.bao].some(x => x === code) || h === H.destroy) return this.removal(c, 'destroy', code !== C.bao);
      if (h === H.banish || code === C.chaosAngel || code === C.cyclone) return this.removal(c, 'banish', true);
      if (h === H.recycle || h === H.bounce || code === C.unicorn || code === C.emp) return this.removal(c, 'return', true);
      if (h === H.control || code === C.talent) return c.location === HAND ? this.retain(c) : this.removal(c, 'send') + atk(c) / 40;
      return this.removal(c, 'send', code === C.desirae);
    }
    if (h === H.destroy || h === H.banish || h === H.bounce || h === H.control ||
        code === C.unchained || code === C.unicorn || code === C.emp || code === C.bao && h !== H.recycle && h !== H.discard)
      return BLOCK;
    if (h === H.normal) return this.normal(c);
    if (h === H.discard || h === H.release || h === H.replacement || h === H.send || code === C.droplet ||
        h === H.recycle && c.location === HAND)
      return code === C.droplet && boss(c) && field(c) ? BLOCK : guardBossCostScore(c, code, boss) ?? 250 - this.retain(c);
    return 170 - this.retain(c) / 4;
  }

  private reflects(defender: Card) {
    return face(defender) && (this.nightmarePain() && YUBEL_MONSTERS.has(defender.code) ||
      !disabled(defender) && REFLECTORS.has(defender.code));
  }

  private battleTargets() {
    const forced = this.nightmarePain() ? this.foes.filter(x => face(x) && YUBEL_MONSTERS.has(x.code)) : [];
    return forced.length ? forced : this.foes;
  }

  private battleTarget(attacker: Card, defender: Card) {
    if (this.reflects(defender)) return BLOCK;
    const value = publicBattleAttackValue(attacker, defender, this.frame);
    if (value > 0) {
      if (face(defender) && (defender.position ?? ATTACK) & ATTACK && atk(attacker) === atk(defender) &&
          this.retain(attacker) >= 100) return BLOCK;
      return value;
    }
    // Centaurea can attack up to bounce a monster. Require both a usable
    // material and a survivable attack-position damage bill.
    if (attacker.code === C.centaurea && (attacker.overlays?.length ?? 0) > 0 &&
        this.removal(defender, 'return') >= 72 && this.battleLoss(attacker, defender) < this.state.lp[0] / 3) return 18;
    return BLOCK;
  }

  private battleLoss(attacker: Card, target: Card) {
    const attacking = Boolean((target.position ?? ATTACK) & ATTACK);
    const power = attacking ? atk(target) : target.code ? target.defense ?? 0 : 1850;
    const incoming = Math.max(0, power - atk(attacker));
    if (face(target) && !disabled(target) && target.code === LOVING_DEFENDER) return atk(attacker);
    return this.reflects(target) && attacking ? Math.abs(atk(attacker) - power) : incoming;
  }

  private safeBattle(c: Card) {
    const direct = (c.direct || !this.foes.length) && !this.m.locks.has('noDirectAttack');
    if (!this.foes.length) return direct && atk(c) > 0;
    const targets = this.battleTargets();
    return canSafelyAttackTarget(c, targets, x => x, direct) &&
      (direct || targets.some(x => this.battleTarget(c, x) > 0)) ||
      targets.some(x => (disabled(x) || c.code === C.centaurea) && this.battleTarget(c, x) > 0);
  }

  private attackers() {
    return this.board.filter(c => ((c.position ?? ATTACK) & ATTACK) && !this.m.attacked.has(slot(c)) && atk(c) > 0);
  }

  private projectedLethal(extra: readonly Card[] = [], excluded?: Card) {
    if (!this.ownTurn || this.state.turn <= 1 || this.m.locks.has('noDirectAttack') && !this.foes.length) return false;
    const attackers = [...this.attackers().filter(c => !excluded || !sameSlot(c, excluded)), ...extra];
    // Against hidden defenders or reflectors, only count a known direct attack.
    if (this.foes.some(x => !face(x) || !x.code || this.reflects(x))) {
      return !this.m.locks.has('noDirectAttack') &&
        attackers.filter(c => c.direct).reduce((n, c) => n + atk(c), 0) >= this.state.lp[1];
    }
    const memo = new Map<number, number>();
    const damage = (a: number, d: number): number => {
      if (!a) return 0;
      const key = a * 128 + d;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let best = 0;
      for (const [i, attacker] of attackers.entries()) {
        const bit = 1 << i;
        if (!(a & bit)) continue;
        if ((!d || attacker.direct) && !this.m.locks.has('noDirectAttack'))
          best = Math.max(best, atk(attacker) + damage(a ^ bit, d));
        for (const [j, defender] of this.foes.entries()) {
          if (!(d & (1 << j)) || this.battleTarget(attacker, defender) <= 0 ||
              this.removal(defender, 'destroy') <= 0) continue;
          const hits = (defender.position ?? ATTACK) & ATTACK ? atk(attacker) - atk(defender) : 0;
          const power = (defender.position ?? ATTACK) & ATTACK ? atk(defender) : defender.defense ?? 0;
          if (atk(attacker) > power) best = Math.max(best, hits + damage(a ^ bit, d ^ (1 << j)));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage((1 << attackers.length) - 1, (1 << this.foes.length) - 1) >= this.state.lp[1];
  }

  private command() {
    if (!this.choices.length) this.fail('no native command choices');
    const forced = this.choices.filter(x => x.card?.forced);
    if (this.p.forced && !forced.length) this.fail('forced chain has no forced candidates');
    const phaseExit = this.choices.some(x => x.label === LABEL.main2 || x.label === LABEL.end);
    const mustEnterBattle = this.p.opcode === 11 && this.ownTurn && this.state.phase === MAIN &&
      !phaseExit && this.choices.some(x => x.label === LABEL.battle);
    const offeredAttacks = this.ownTurn && (this.p.opcode === 10 || this.p.opcode === 11);
    const legal = this.choices.map(o => {
      const c = o.card ? this.details(o.card) : undefined;
      const own = () => c?.controller === 0 ? c : this.fail(`missing controlled card for ${o.label}`);
      let score: number;
      switch (o.label) {
        case LABEL.pass: case LABEL.end: score = 0; break;
        case LABEL.main2: score = 1; break;
        case LABEL.shuffle: score = BLOCK; break;
        case LABEL.battle:
          score = mustEnterBattle ? 0 : BLOCK;
          if (this.ownTurn && this.state.turn > 1 && this.state.phase === MAIN) {
            if (this.projectedLethal()) score = 980;
            else if (this.attackers().some(x => this.safeBattle(x))) score = 165;
          }
          break;
        case LABEL.activate: case LABEL.chain: score = this.activation(own(), description(o)); break;
        case LABEL.normal: score = this.ownTurn && this.main ? this.normal(own()) : BLOCK; break;
        case LABEL.special: score = this.ownTurn && this.main ? this.special(own()) : BLOCK; break;
        case LABEL.attack: {
          const attacker = own();
          if (!offeredAttacks || !this.safeBattle(attacker)) score = BLOCK;
          else if ((attacker.direct || !this.foes.length) && !this.m.locks.has('noDirectAttack'))
            score = 308 + atk(attacker) / 100 + (atk(attacker) >= this.state.lp[1] ? 1000 : 0);
          else score = 289 + Math.max(...this.battleTargets().map(x => this.battleTarget(attacker, x))) - atk(attacker) / 125;
          break;
        }
        case LABEL.repos:
          if (mustEnterBattle && this.nightmarePain() && ((own().position ?? ATTACK) & ATTACK) &&
              !type(own(), LINK) && !this.safeBattle(own())) score = 82 + atk(own()) / 100;
          else score = this.ownTurn && this.state.turn > 1 && this.main && !((own().position ?? ATTACK) & ATTACK) &&
            face(own()) && this.safeBattle({ ...own(), position: ATTACK }) ? 181 + atk(own()) / 140 : BLOCK;
          break;
        case LABEL.setSpell: {
          const card = own();
          score = this.ownTurn && this.main && !this.chains.length &&
            (type(card, TRAP) || type(card, 0x10000) && card.code !== C.entrance) &&
            !(card.code === C.imperm && !this.field.length) ? 61 : BLOCK;
          break;
        }
        case LABEL.setMonster: score = BLOCK; break;
        default: this.fail(`unknown native command ${o.label}`);
      }
      return { o, c, score };
    });
    let best = rank(legal.filter(x => !forced.length || x.o.card?.forced), x => x.score)[0]?.item;
    if (!best) this.fail('no legal native command');
    let minimizingLoss = false;
    if (!forced.length && best.score < 0) {
      const attacks = legal.filter(x => x.o.label === LABEL.attack && x.c);
      if (!offeredAttacks || phaseExit || !attacks.length) this.fail('no safe native command or legal pass');
      const targets = this.battleTargets();
      const damage = (attacker: Card) => attacker.direct || !targets.length ? 0 :
        Math.min(...targets.map(target => this.battleLoss(attacker, target)));
      attacks.sort((a, b) => damage(a.c!) - damage(b.c!) || atk(a.c!) - atk(b.c!));
      best = attacks[0];
      minimizingLoss = true;
    }
    const { o, c } = best;
    if (c && (o.label === LABEL.activate || o.label === LABEL.chain)) {
      this.m.intent = { kind: 'activate', card: c, desc: description(o) };
      if (c.code === C.called) {
        this.m.calledTarget = calledRevivalTargetInstance(c, this.frame);
        this.m.calledCode = calledEffectTarget(c, this.frame) ?? this.m.calledTarget?.code;
      }
    }
    else if (c && (o.label === LABEL.special || o.label === LABEL.normal || o.label === LABEL.setSpell))
      this.m.intent = { kind: o.label === LABEL.setSpell ? 'set' : 'summon', card: c, desc: 0 };
    else if (c && o.label === LABEL.attack) {
      this.m.attacker = c;
      this.m.requiredAttack = !phaseExit;
      this.m.intent = { kind: 'attack', card: c, desc: 0 };
    } else if (o.label !== LABEL.pass) {
      this.m.intent = undefined;
      this.m.attacker = undefined;
      this.m.requiredAttack = false;
    }
    const reason = minimizingLoss ? `Required attack with ${name(c!.code)} minimizes damage` :
      o.label === LABEL.battle && best.score === 980 ? 'Enter Battle Phase for projected lethal' :
      o.label === LABEL.battle && mustEnterBattle ? 'Enter mandatory Battle Phase' :
      o.label === LABEL.main2 ? 'Stop Battle Phase and preserve remaining monsters' :
      o.label === LABEL.pass ? 'Pass the chain and retain interaction' :
      o.label === LABEL.end ? 'End with the available interaction and follow-up' :
      `${o.label} ${c ? name(c.code) : ''}`.trim();
    return this.emit({ value: o.value }, reason, c?.code);
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MAIN2) }, 'Confirm Zeus overlay', C.zeus);
    const source = this.source(), code = source.code;
    const desc = this.p.description ?? this.m.source()?.description ?? this.m.intent?.desc ?? 0;
    const c = this.p.card ? this.details(this.p.card) : this.own.find(x => x.code === code && field(x)) ??
      this.own.find(x => x.code === code);
    if (this.p.opcode === 12 && code === C.deathcaster && desc === 96) {
      const monsters = this.field.filter(x => x.location === MZ);
      const destruction = this.m.solving ? this.m.source() : this.enemy();
      const marked = monsters.filter(x => (x.status ?? 0) & PENDING_DESTRUCTION);
      const protectedMonsters = marked.length ? marked : monsters.filter(x => x.destructible !== false &&
        destruction && !destruction.disabled && (destruction.targets.some(t => sameSlot(t, x)) ||
          destruction.owner === 1 && publicEffectClearsBoard(destruction)));
      const saved = protectedMonsters.reduce((sum, x) => sum + this.retain(x), 0);
      const value = Number(monsters.some(x => ((x.race ?? 0) & FIEND) &&
        !protectedMonsters.some(y => sameSlot(x, y)) && this.retain(x) < saved));
      if (this.choices.length && !this.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
      return this.emit({ value }, value ? 'Tribute a Fiend to prevent more costly destruction' :
        'Decline Deathcaster replacement because no expendable Fiend saves more value', code);
    }
    let accept: boolean;
    if (this.p.opcode === 13 && desc === 30) {
      if (!this.m.attacker) this.fail('attack replay without a declared attacker');
      const current = this.board.find(x => sameSlot(x, this.m.attacker!) && x.code === this.m.attacker!.code);
      accept = Boolean(current && (this.m.requiredAttack || this.safeBattle(current)));
      if (!accept) this.m.attacker = undefined;
    } else if (this.p.opcode === 13 && desc === 31) {
      const current = this.m.attacker
        ? this.board.find(x => sameSlot(x, this.m.attacker!) && x.code === this.m.attacker!.code)
        : (this.p.card ? this.details(this.p.card) : (this.attackers().length === 1 ? this.attackers()[0] : undefined));
      accept = Boolean(current && !this.m.locks.has('noDirectAttack') && atk(current) > 0 &&
        (!this.foes.length || atk(current) >= this.state.lp[1] ||
          !this.battleTargets().some(x => this.battleTarget(current, x) > 0)));
    } else if (this.p.opcode === 13 && this.m.solving && this.m.summonTarget && FUSION_EFFECTS.has(this.m.source()?.card ?? 0)) {
      // Prefer the usual fusion procedure to the optional material shortcut.
      accept = false;
    } else if (this.p.opcode === 13 && code === C.snitch) {
      accept = this.copiesInDeck(LIVE);
    } else if (this.p.opcode === 13 && code === C.necroquip && source.effect === 0) {
      const duke = c ?? this.board.find(x => x.code === C.necroquip);
      const lethalWithoutDuke = duke && this.projectedLethal([], duke);
      accept = this.state.lp[0] > 500 && Boolean(duke && !lethalWithoutDuke &&
        (this.projectedLethal() || this.state.lp[0] > 1000 || this.board.length === 1 && this.foes.length === 0));
    } else if (this.p.opcode === 13 && [C.red, C.carrot].some(id => id === code) && source.effect === 2) {
      const react = this.chains.at(-2);
      const target = react && this.enemyCard(react);
      accept = Boolean(target && this.removal(target, 'destroy') > 0);
    } else if (this.p.opcode === 13 && code === C.caesar && source.effect === 1) {
      accept = Boolean(this.board.filter(x => x.code === C.caesar).length > 1);
    } else if (this.p.opcode === 13 && (code === C.unicorn || code === C.gryphon) && source.effect === 1) {
      accept = this.own.some(x => x.location === DECK);
    } else if (c && PRINTED[code] && !source.hostile) {
      accept = this.activation(c, desc) > 0;
    } else {
      this.fail(`unrecognized yes/no question ${desc} for ${name(code)}`);
    }
    const value = Number(accept);
    if (this.choices.length && !this.choices.some(x => x.value === value))
      this.fail('missing native yes/no response');
    if (accept && c && this.p.opcode === 12) {
      this.m.intent = { kind: 'activate', card: c, desc };
      if (c.code === C.called) {
        this.m.calledTarget = calledRevivalTargetInstance(c, this.frame);
        this.m.calledCode = calledEffectTarget(c, this.frame) ?? this.m.calledTarget?.code;
      }
    }
    return this.emit({ value }, desc === 30 ? (accept ? 'Continue attack replay' : 'Stop unsafe attack replay') :
      desc === 31 ? (accept ? 'Take safe direct attack' : 'Decline direct attack') :
      `${accept ? 'Accept' : 'Decline'} ${name(code)} effect ${source.effect}`, code || undefined);
  }

  private option() {
    const source = this.source();
    const id = (o: Choice) => Number(o.descriptionId ?? o.label);
    const score = (o: Choice) => {
      const key = id(o), offset = effect(source.code, key);
      switch (source.code) {
        case C.talent:
          if (offset === 1) return this.foes.some(c => this.removal(c, 'send', true) >= 90 && atk(c) > 1500) ? 310 : 149;
          if (offset === 0) return 280;
          if (offset === 2) return this.live(C.sunny) || this.live(C.desirae) || this.live(C.caesar) ? 300 : 210;
          break;
        case C.thrust: {
          const card = this.m.thrustTarget;
          if (!card) this.fail('Thrust option has no selected card');
          const plan = this.thrustValue(card);
          // Native options are authoritative if only one result is offered.
          if (key === 1153) return plan.set === BLOCK ? -1 : plan.set;
          if (key === 1190) return plan.add === BLOCK ? -1 : plan.add;
          break;
        }
        case C.fusionLacrima:
          if (key === 1152) return this.slots > 0 ? 290 : 90;
          if (key === 1190) return 210;
          break;
        case C.mirror:
          if (offset === 1) return this.live(C.desirae) || this.extraAllowed(C.necroquip) ? 292 : 220;
          if (offset === 2) return 277;
          break;
        case C.bao:
          if (offset === 2) return this.removalWindow('destroy') && !this.board.some(x => x.code === C.bao &&
            this.threatened(x)) ? 320 : 155;
          if (offset === 3) return 260;
          break;
      }
      return BLOCK;
    };
    const best = rank(this.choices, score)[0];
    if (!best || best.score === BLOCK) this.fail(`unrecognized native options for ${name(source.code)}`);
    return this.emit({ value: best.item.value }, `Choose ${id(best.item)} for ${name(source.code)}`, source.code);
  }

  private requiredSelectionValue(c: Card, material: boolean) {
    if (c.controller === 1) return this.removal(c, 'send');
    if (c.location === EXTRA) return this.canSummon(c) ? Math.max(this.fusionChoice(c), atk(c) / 100) : BLOCK;
    if (!material && this.hint === H.summon) return this.revivalPriority(c);
    return -this.retain(c);
  }

  private selection() {
    const { p } = this;
    if (!p.cards) this.fail('selection has no native card list');
    const pool = p.cards.map(x => this.details(x));
    const picked = (p.selected ?? []).map(x => this.details(x));
    const { min = 1, max = min } = p;
    // Tribute prompts measure the minimum in tribute value and the maximum in cards.
    if (!entire(min, 0, 255) || !entire(max, p.opcode === 20 ? 0 : min, 255)) this.fail('invalid selection bounds');
    const source = this.source();
    if (p.opcode === 15 && this.m.attacker && (this.hint === H.attack || !source.code && !this.hint) &&
        isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.m.chains.length, min, max, pool)) {
      const attacker = this.board.find(x => sameSlot(x, this.m.attacker!) && x.code === this.m.attacker!.code);
      if (!attacker) this.fail('attack target selection without a live attacker');
      const best = rank(pool, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0)
        return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${name(attacker.code)}`, best.item.code);
      if (p.cancelable && !this.m.requiredAttack) {
        this.m.attacker = undefined;
        return this.emit({ cancel: true }, 'Cancel attack because all legal targets are unsafe', attacker.code);
      }
      const least = rank(pool, c => -this.battleLoss(attacker, c) * 2 - Number(this.reflects(c)))[0];
      return this.emit({ indices: [least.index] }, `Required attack on ${least.item.code} minimizes loss`, least.item.code);
    }
    if (!source.code && !SELECT_HINTS.has(this.hint) && p.opcode !== 20)
      this.fail('selection has no known source or hint');
    const material = this.isMaterial(source, pool);
    const offered = rank(pool, c => this.selectionScore(c, source, pool, picked, material))
      .filter(x => p.opcode !== 26 || !picked.some(c => sameSlot(c, x.item) && c.code === x.item.code));
    const reason = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} (hint ${this.hint})`;
    const safe = offered.filter(x => x.score > BLOCK);
    if (safe.length < min && expandFieldFirstSelection(p, this.hint) && [C.sp, C.called].some(x => x === source.code))
      return this.emit({ cancel: true }, 'Expand field-first selection to find an opposing graveyard card', source.code);
    const committed = this.m.source()?.card === source.code || this.m.intent?.kind === 'activate' &&
      this.m.intent.card.code === source.code || p.opcode === 26 && picked.length > 0;
    // Native offers establish legality. Once an effect is committed, leaving
    // a cost or target unanswered does not undo that activation.
    const required = !p.cancelable || committed;
    const ranked = required ? [...safe, ...rank(offered.filter(x => x.score <= BLOCK), x =>
      this.requiredSelectionValue(x.item, material)).map(x => x.item)] : safe;
    const sunnyRevival = source.code === C.sunny && source.effect !== 1 &&
      [...pool, ...picked].every(c => c.controller === 0 && c.location === GY);
    const extend = (c: Card | undefined) => Boolean(c && (
      sunnyRevival && picked.length < 2 && picked.every(x => KISIKIL.has(x.code) !== KISIKIL.has(c.code)) ||
      source.code === C.droplet && c.controller === 0 && picked.length < this.foes.filter(x =>
        this.negateValue(x, false) >= 95).length && !boss(c) && this.retain(c) <= 77 ||
      source.code === C.desirae && c.controller === 1 && this.negateValue(c, false) >= 92));
    const remember = (c: Card | undefined) => {
      if (source.code === C.thrust && c?.location === DECK) this.m.thrustTarget = c;
      if (c?.location === EXTRA && !material && (FUSION_EFFECTS.has(source.code) || source.code === C.ip))
        this.m.summonTarget = c.code;
    };
    if (p.opcode === 26) {
      const best = ranked[0];
      if (p.finishable && !extend(safe[0]?.item)) return this.emit({ cancel: true }, `Finish ${reason}`, source.code);
      if (!best) this.fail(`no legal candidate for ${reason}`);
      remember(best.item);
      return this.emit({ indices: [best.index] }, `${reason}: ${name(best.item.code)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
      for (const { item, index, score } of ranked) {
        const weight = item.tribute ?? 1;
        if (!entire(weight, 1, 255)) this.fail('invalid tribute weight');
        for (const [total, group] of [...groups]) {
          if (group.indices.length >= max) continue;
          const next = Math.min(min, total + weight), count = group.indices.length + 1, value = group.score + score;
          const current = groups.get(next);
          if (!current || count < current.indices.length || count === current.indices.length && value > current.score)
            groups.set(next, { indices: [...group.indices, index], score: value });
        }
      }
      const group = groups.get(min);
      if (!group) this.fail('no legal tribute combination');
      return this.emit({ indices: group.indices }, reason, source.code);
    }
    if (ranked.length < min)
      this.fail(`insufficient ${required ? 'offered' : 'safe'} native candidates for ${reason}`);
    let chosen = ranked.slice(0, min);
    if (sunnyRevival && max >= 2) {
      const k = ranked.find(x => KISIKIL.has(x.item.code)), l = ranked.find(x => LILLA.has(x.item.code));
      if (k && l) chosen = [k, l];
      else if (min >= 2) this.fail('Sunny revival requires one Kisikil and one Lilla');
    }
    if (source.code === C.sp && (source.effect === 1 || min === 2) && min === 2) {
      const own = ranked.find(x => x.item.controller === 0), foe = ranked.find(x => x.item.controller === 1);
      const partner = ranked.find(x => x !== own && x.score > BLOCK) ??
        (required ? foe ?? ranked.find(x => x !== own) : undefined);
      if (!own || !partner) this.fail('S:P needs two targets including a friendly monster');
      chosen = [own, partner];
    }
    if (source.code === C.desirae && source.effect !== 1 && max > min)
      chosen = ranked.slice(0, Math.min(max, Math.max(min, ranked.filter(x => x.score > 76).length)));
    remember(chosen[0]?.item);
    const names = chosen.map(x => name(x.item.code)).join(', ');
    return this.emit({ indices: chosen.map(x => x.index) }, names ? `${reason}: ${names}` :
      `${reason}: no targets required`, chosen[0]?.item.code ?? source.code);
  }

  private place() {
    const pool = this.p.places;
    const count = this.p.count || 1;
    if (!Array.isArray(pool) || !entire(count, 1, pool.length) || pool.some(x => !x || !entire(x.controller, 0, 1) ||
      x.location !== MZ && x.location !== SZ || !entire(x.sequence, 0, x.location === MZ ? 6 : 7)) ||
      new Set(pool.map(slot)).size !== pool.length) this.fail('invalid native zone choices');
    const code = this.m.summonTarget ?? this.source().code;
    const pick = rank(pool, x => {
      const col = 9 - Math.abs(x.sequence - 2);
      if (this.p.opcode === 24) return Number(x.controller === 1) * 100 + Number(x.location === MZ) * 30 + col;
      if (x.controller === 1) return -50 + col;
      if (x.location === MZ && x.sequence >= 5) return (PRINTED[code]?.[0] ?? 0) & LINK ? 75 : 0;
      if (x.location === SZ && this.m.impermColumns.has(x.sequence)) return col - 1000;
      if (x.location === SZ && code === C.imperm)
        return col + (this.foeField.some(c => c.location === SZ && c.sequence === 4 - x.sequence) ? 18 : 0);
      return col - (x.location === SZ && this.foeField.some(c => c.location === SZ && c.sequence === 4 - x.sequence && !face(c)) ? 16 : 0);
    }).slice(0, count);
    return this.emit({ indices: pick.map(x => x.index) }, `Choose native zone ${pick.map(x => slot(x.item)).join(', ')}`, code);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.source().code;
    const c = this.p.card ? this.details(this.p.card) : printed({ code, controller: 0, location: MZ, sequence: 0 });
    if (this.choices.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid native position');
    const canAttack = this.ownTurn && this.state.turn > 1 && this.state.phase !== MAIN2 && this.safeBattle(c);
    const preferDefense = !canAttack && (atk(c) < (c.defense ?? 0) ||
      c.code === C.nibiru && !this.ownTurn && this.foes.some(x => atk(x) > atk(c)));
    const positions = preferDefense ? [DEFENSE, ATTACK, 8, 2] : [ATTACK, DEFENSE, 8, 2];
    const value = positions.find(pos => this.choices.some(x => x.value === pos));
    if (value === undefined) this.fail('no legal native position');
    return this.emit({ value: value! }, `Choose position ${value} for ${name(code)}`, code);
  }

  private sum() {
    const { p } = this, { target } = p;
    const mode = p.mode ?? 0, min = p.min ?? 0;
    if (!entire(target, 1) || !entire(mode, 0, 1) || !entire(min, 0, 63) || !p.cards)
      return this.fail('invalid material sum');
    const mandatory = (p.mandatory ?? []).map(x => this.details(x));
    const pool = p.cards.map(x => this.details(x));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : p.max || pool.length);
    if (!entire(max, 0, 63)) this.fail('invalid material sum bounds');
    const destination = this.m.summonTarget ?? this.source().code;
    type Group = { indices: number[]; score: number; total: number; minimum: number; least: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, total: 0, minimum: 0, least: Infinity }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      if (!entire(c.parameter)) return this.fail('missing material sum parameter');
      const fixed = index < mandatory.length;
      const weight = c.parameter;
      const low = weight & 0x80000000 ? weight & 0x7fffffff : weight & 0xffff;
      const high = weight & 0x80000000 ? low : (weight >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const total = g.total + value, minimum = g.minimum + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode === 0 ? total > target : minimum - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const rating = fixed ? 0 : this.material(c, destination);
          if (rating <= BLOCK) continue;
          const score = g.score + rating;
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${minimum}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score, total, minimum, least });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group reaches ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${name(destination)}`, destination);
  }

  private orderedCards() {
    const cards = this.p.cards?.map(c => this.details(c));
    if (!cards?.length || cards.length > 255) return this.fail('invalid native ordering candidates');
    const order = rank(cards, c => this.p.opcode === 25 ? this.retain(c) :
      c.code === C.evilLilla ? 390 : c.code === C.redTears || LIVE.has(c.code) ? 330 :
        c.code === C.evilKisikil ? 220 : 185);
    return this.emit({ indices: order.map(x => x.index) }, this.p.opcode === 21 ?
      'Order mandatory and simultaneous triggers' : 'Order cards by follow-up value');
  }

  private counters() {
    const { cards, count } = this.p;
    if (!cards?.length || !entire(count, 0, 0xffff) || cards.some(c => !entire(c.available, 0, 0xffff)))
      return this.fail('invalid native counter allocation');
    let left = count;
    const counts = cards.map(() => 0);
    for (const { item, index } of rank(cards, c => c.controller === 1 ? 300 - atk(c) / 100 : 180 - this.retain(c))) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) this.fail('native counter capacity is insufficient');
    return this.emit({ counts }, `Allocate ${count} counters`);
  }

  private declaration() {
    const { filters, announceCards } = this.p;
    if (!Array.isArray(filters) || filters.some(x => !entire(x)) ||
        !Array.isArray(announceCards) || !announceCards.every(validCard))
      return this.fail('invalid native declaration filter or catalog');

    // The core tests the physical passcode and its printed attributes.
    const matches = (c: Card) => {
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('malformed native declaration filter');
      for (const op of filters) {
        if (op >= 0x40000000 && op <= 0x40000005) {
          const b = pop(), a = pop();
          if (op === 0x40000003 && !b) this.fail('division by zero in native declaration filter');
          const math = [a + b, a - b, Math.imul(a, b), a / b, Number(Boolean(a && b)), Number(Boolean(a || b))];
          stack.push(math[op - 0x40000000] | 0);
        } else if (op === 0x40000006) stack.push(-pop() | 0);
        else if (op === 0x40000007) stack.push(Number(!pop()));
        else if (op === 0x40000100) stack.push(Number(pop() === c.code));
        else if (op === 0x40000101) {
          const set = pop();
          let found = false;
          for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
            const tag = Number(packed & 0xffffn);
            if ((tag & 0xfff) === (set & 0xfff) && (tag & set & 0xf000) === (set & 0xf000)) found = true;
          }
          stack.push(Number(found));
        } else if (op >= 0x40000102 && op <= 0x40000104) {
          stack.push(pop() & ([c.type, c.race, c.attribute][op - 0x40000102] ?? 0));
        } else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported native declaration operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) this.fail('malformed native declaration filter');
      return Boolean(stack[0]);
    };

    const owned = new Set([...this.deck.main, ...this.deck.extra]);
    const source = this.source();
    const opponentEffect = this.chains.findLast(x => x.owner === 1 && x.card !== source.code);
    const candidates = announceCards.filter(c => c.code > 0 && !c.alias && !type(c, TOKEN) && matches(c));
    const best = rank(candidates, c => {
      const code = artworkCode(c.code);
      if (source.hostile) return owned.has(code) ? 0 : 100;
      if (code === opponentEffect?.card) return 300;
      return this.foeField.some(x => x.code === code) ? 200 : owned.has(code) ? 40 : 0;
    })[0];
    if (!best) return this.fail('no card meets the native declaration filter');
    const code = artworkCode(best.item.code);
    return this.emit({ value: best.item.code }, `Declare ${name(code)} for ${name(source.code)}`, code);
  }

  private flags() {
    const { count } = this.p;
    if (!entire(count, 1, this.choices.length) || this.choices.some(x => !entire(x.value, 1) || (x.value & (x.value - 1))))
      return this.fail('invalid native declaration flags');
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const order = rank(this.choices, o => this.foes.filter(x => (x[key] ?? 0) & o.value).length * 100 -
      this.board.filter(x => (x[key] ?? 0) & o.value).length);
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${key}`);
  }

  answer() {
    const { p } = this;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    if ([p.cards, p.selected, p.mandatory].some(pool => pool !== undefined &&
      (!Array.isArray(pool) || !pool.every(validCard))) || p.card && !validCard(p.card)) this.fail('malformed native candidates');
    if (!Array.isArray(this.choices) || this.choices.some(o => !o || !entire(o.value, -0x80000000) ||
      typeof o.label !== 'string' || o.card && !validCard(o.card)) ||
      new Set(this.choices.map(o => o.value)).size !== this.choices.length) this.fail('malformed native choices');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.place();
      case 19: return this.position();
      case 21: case 25: return this.orderedCards();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const scissors = this.choices.find(x => x.value === 2);
        if (!scissors) return this.fail('missing native rock-paper-scissors response');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors: scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declaration();
      case 143: {
        const order = rank(this.choices, o => this.foes.filter(c => level(c) === Number(o.descriptionId ?? o.label)).length);
        if (!order.length) return this.fail('empty number declaration');
        const { item } = order[0];
        return this.emit({ value: item.value }, `Declare number ${item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class LiveTwinPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: LiveTwinDeck;
  private readonly memory = new Memory();
  private readonly trace: Array<{ turn: number; opcode: number; code?: number; reason: string }> = [];
  private decisions = 0;

  constructor(deck: LiveTwinDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => entire(id, 1, 0x7fffffff))))
      fail('expected physical Main, Extra and optional Side Deck passcodes');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !entire(state.turn) || !entire(state.turnPlayer, 0, 1) || !entire(state.phase, 0, END) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => Number.isFinite(x) && x >= 0))
      fail('invalid visible native state');
    if (!state.prompt) return null;
    const { announceCards, ...prompt } = state.prompt;
    const view = artworkView({ ...state, prompt });
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, { ...view.prompt, announceCards }, this.memory, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: view.prompt.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'livetwin' as const, turn: m.turn, decisions: this.decisions,
      variant: this.deck.extra.includes(C.gigantic) ? 'spright' : this.deck.extra.includes(C.rex) ? 'meta' :
        this.deck.extra.includes(C.sequence) ? 'fiendsmith' : 'pure',
      locks: {
        fiendExtra: m.locks.has('fiendExtra') || m.sweetLock,
        evilExtra: m.locks.has('evilExtra'), fiendAll: m.locks.has('fiendAll'), rankTwo: m.locks.has('rankTwo'),
      },
      terminals: {
        twinRemoval: C.sunny, negateSpecialSummon: C.caesar, negateFaceUpCards: C.desirae,
        negateMonster: C.red, negateSpellTrap: C.carrot, quickLink: C.ip, quickBanish: C.sp,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
