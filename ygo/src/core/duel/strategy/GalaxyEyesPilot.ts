import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusGain, zeusMaterial, zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  SHARED_LOC as L, SHARED_POS as P, REFLECT_DAMAGE_MONSTERS, GENERIC_HANDTRAPS,
  guardBossCostScore, guardGenericEffectYn, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages,
  resolvePromptCardCode, shouldStopPairedUnselect, type GuardrailCard, type GuardrailPrompt,
  type NativeMessage, type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectMovesFromGrave,
  publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation, sharedCounterRegistry,
  type PublicEffect,
} from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, type UtilityFrame } from './SharedUtilityPolicy.ts';

export const GALAXY_EYES_CARDS = {
  summoner: 863795, // 银河召唤师
  photonHundred: 897409, // 银河百式
  masquerade: 2061963, // No.104 假面魔蹈士 闪光
  cipherBlade: 2530830, // 银河眼光波刃龙
  solflare: 3356494, // 银河眼煌星龙
  seventhTachyon: 7477101, // 时空之七皇
  transmigration: 8038143, // 时空转生
  lord: 8165596, // No.90 银河眼光子卿
  raigeki: 12580477, // 雷击
  habakiri: 13332685, // 天羽羽斩之巳剑
  ash: 14558127, // 灰流丽
  seyfert: 15381421, // 辉光龙 赛弗特龙
  shining38: 16110708, // 闪光No.38 银河巨神
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterAlt: 18144507, // 鹰身女妖的羽毛扫
  saji: 18176525, // 巳剑之尊 佐士
  schwarz: 18294799, // 无限龙 施瓦西龙
  cipher: 18963306, // 银河眼光波龙
  galaxyWar: 19316241, // 银河战龙
  murakumo: 19899073, // 天丛云之巳剑
  c103: 20785975, // 混沌No.103 神葬零娘 暮永
  seventhAscension: 23153227, // 七皇升格
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  seals: 24361622, // 天球之圣刻印
  records: 24461358, // 朽坏的祭仪要录
  talents: 25311006, // 三战之才
  draco: 26973555, // 未来No.0 未来龙皇 霍普
  roar: 28331069, // 超银河眼光子龙-光子咆哮
  cipherX: 28346136, // 银河眼极光波龙
  draglubion: 28400508, // No.97 龙影神 引力子龙
  prime: 31801517, // No.62 银河眼光子龙皇
  differentGround: 31849106, // 异次元竞技场
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  thrust: 35269904, // 三战之号
  ascensionDragon: 35614780, // 光与升华之龙
  armor: 39030163, // 银河眼重铠光子龙
  aramasa: 40543231, // 巳剑之尊 麁正
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  vanisher: 43147039, // 光子驱逐者
  gold: 44698398, // 神影金龙 光速子龙
  prayers: 45171524, // 巳剑劝请
  tachyonPrimal: 45710945, // 银河眼时源龙
  soldier: 46659709, // 银河战士
  delta: 47051709, // 光子三角翼飞机
  c62: 48348921, // 混沌No.62 超银河眼光子龙皇
  kaiju: 48770333, // 雷击坏兽 雷鸣龙王
  starSeraph: 49678559, // No.102 光天使 辉环
  mirror: 49721684, // 巳剑之神镜
  photonRadiance: 54725177, // 银河眼辉光子龙
  futsu: 55397172, // 布都御魂之巳剑
  numeron: 57314798, // No.100 源数龙
  seventhSword: 57734012, // 升阶魔法-七皇之剑
  expedition: 60222582, // 银河远征
  afterglow: 62968263, // 银河眼残光龙
  hopeHarbinger: 63767246, // No.38 希望魁龙 银河巨神
  f0: 65305468, // 未来No.0 未来皇 霍普
  thrasher: 65367484, // 光子斩击者
  slayer: 66236707, // 械刀婪魔皇断
  c107: 68396121, // 混沌No.107 超银河眼时空龙
  spiral: 71083002, // 歼灭之时空螺旋
  protostar: 72578374, // 空隙之原星龙
  cloudcage: 72705654, // 时空云笼
  emperor: 73478096, // 光子皇帝
  ritual: 81560239, // 巳剑降临
  eternal: 82162616, // 永远的银河
  kusanagi: 82782870, // 巳剑之尊 草那艺
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  galaxyPhoton: 85747929, // 银河光子龙
  tachyon: 88177324, // No.107 银河眼时空龙
  orbital: 89132148, // 光子轨道
  smallWorld: 89558743, // 小世界现象
  zeus: 90448279, // 天霆号 阿宙斯
  orbital7: 91714772, // 银河防卫机器人·轨道 7
  shifter: 91800273, // 次元吸引者
  satellite: 92362073, // 银河卫龙
  photon: 93717133, // 银河眼光子龙
  manju: 95492061, // 万手神
  turtle: 95727991, // 弹射龟
  veiler: 97268402, // 效果遮蒙者
  jumper: 97639441, // 光子跳跃者
  galaxyTrance: 63956833, // 银河天翔
  lightningStorm: 14532163, // 闪电风暴
  fissure: 81674782, // 次元的裂缝
  lavaGolem: 102380, // 熔岩魔神
  bulge: 88774734, // 螺旋龙 核球龙
  driver: 49036338, // PSY骨架驱动者
  cunningPot: 98476659, // 怠慢之壶
  ogre: 59438930, // 幽鬼兔
  droll: 94145021, // 小丑与锁鸟
  gamma: 38814750, // PSY骨架装备·γ
  imperm: 10045474, // 无限泡影
} as const;

const C = GALAXY_EYES_CARDS;
const HARPIE_DUSTER = artworkCode(C.duster);

// Printed data is needed for sparse native candidates, Small World and Seventh Tachyon.
type Print = readonly [type: number, level: number, attack: number, defense: number, race: number, attribute: number, setcode: string];
const PRINTED: Readonly<Record<number, Print>> = {
  [C.summoner]: [0x21, 4, 1600, 1400, 0x2, 0x10, '123'],
  [C.photonHundred]: [0x20002, 0, 0, 0, 0x0, 0x0, '123'],
  [C.masquerade]: [0x800021, 4, 2700, 1200, 0x2, 0x10, '31653960'],
  [C.cipherBlade]: [0x800021, 9, 3200, 2800, 0x2000, 0x10, '15011963'],
  [C.solflare]: [0x4000021, 2, 2000, 5, 0x2000, 0x10, '4219'],
  [C.seventhTachyon]: [0x2, 0, 0, 0, 0x0, 0x0, '24445364'],
  [C.transmigration]: [0x100004, 0, 0, 0, 0x0, 0x0, '436'],
  [C.lord]: [0x800021, 8, 2500, 3000, 0x1, 0x10, '365348716616'],
  [C.raigeki]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.habakiri]: [0xa1, 8, 2400, 1800, 0x80000, 0x20, '451'],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4, '0'],
  [C.seyfert]: [0x21, 4, 1800, 0, 0x2000, 0x10, '0'],
  [C.shining38]: [0x800021, 9, 3000, 2500, 0x2000, 0x10, '8061000'],
  [HARPIE_DUSTER]: [0x2, 0, 0, 0, 0x0, 0x0, '100'],
  [C.saji]: [0x21, 4, 1000, 1700, 0x80000, 0x20, '451'],
  [C.schwarz]: [0x21, 8, 2000, 0, 0x2000, 0x20, '0'],
  [C.cipher]: [0x800021, 8, 3000, 2500, 0x2000, 0x10, '283447419'],
  [C.galaxyWar]: [0x21, 4, 1500, 1000, 0x2000, 0x10, '123'],
  [C.murakumo]: [0xa1, 8, 3200, 800, 0x80000, 0x20, '451'],
  [C.c103]: [0x800021, 5, 2800, 2400, 0x4, 0x2, '4168'],
  [C.seventhAscension]: [0x2, 0, 0, 0, 0x0, 0x0, '373'],
  [C.called]: [0x10002, 0, 0, 0, 0x0, 0x0, '0'],
  [C.droplet]: [0x10002, 0, 0, 0, 0x0, 0x0, '285'],
  [C.seals]: [0x4000021, 2, 0, 5, 0x2000, 0x10, '105'],
  [C.records]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.talents]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.draco]: [0x800021, 1, 3000, 2000, 0x1, 0x10, '545194056'],
  [C.roar]: [0x800021, 8, 4500, 3000, 0x2000, 0x10, '5574779'],
  [C.cipherX]: [0x800021, 10, 4000, 3000, 0x2000, 0x10, '15011963'],
  [C.draglubion]: [0x800021, 8, 3000, 3000, 0x2000, 0x20, '72'],
  [C.prime]: [0x800021, 8, 4000, 3000, 0x2000, 0x10, '365348716616'],
  [C.differentGround]: [0x4, 0, 0, 0, 0x0, 0x0, '0'],
  [C.magnamhut]: [0x21, 6, 2500, 2000, 0x2000, 0x20, '392'],
  [C.thrust]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.ascensionDragon]: [0x21, 8, 2600, 2100, 0x2000, 0x10, '0'],
  [C.armor]: [0x800021, 8, 4000, 3500, 0x2000, 0x10, '5574779'],
  [C.aramasa]: [0x21, 4, 1200, 900, 0x80000, 0x20, '451'],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8, '434'],
  [C.vanisher]: [0x2000021, 4, 2000, 0, 0x1, 0x10, '85'],
  [C.gold]: [0x800021, 8, 2500, 3000, 0x2000, 0x10, '0'],
  [C.prayers]: [0x10002, 0, 0, 0, 0x0, 0x0, '451'],
  [C.tachyonPrimal]: [0x21, 8, 3000, 2500, 0x2000, 0x10, '28577915'],
  [C.soldier]: [0x21, 5, 2000, 0, 0x20, 0x10, '123'],
  [C.delta]: [0x21, 4, 1800, 900, 0x20, 0x10, '85'],
  [C.c62]: [0x800021, 8, 4000, 3000, 0x2000, 0x10, '365348720712'],
  [C.kaiju]: [0x21, 9, 3300, 2100, 0x1000, 0x10, '211'],
  [C.starSeraph]: [0x800021, 4, 2500, 2000, 0x4, 0x10, '8781896'],
  [C.mirror]: [0x82, 0, 0, 0, 0x0, 0x0, '451'],
  [C.photonRadiance]: [0x21, 8, 3000, 2500, 0x2000, 0x10, '5574779'],
  [C.futsu]: [0xa1, 8, 2000, 3400, 0x80000, 0x20, '451'],
  [C.numeron]: [0x800021, 1, 0, 0, 0x2000, 0x10, '21626952'],
  [C.seventhSword]: [0x2, 0, 0, 0, 0x0, 0x0, '24445077'],
  [C.expedition]: [0x2, 0, 0, 0, 0x0, 0x0, '123'],
  [C.afterglow]: [0x21, 8, 3000, 2500, 0x2000, 0x10, '4219'],
  [C.hopeHarbinger]: [0x800021, 8, 3000, 2500, 0x2000, 0x10, '8061000'],
  [C.f0]: [0x800021, 1, 0, 0, 0x1, 0x10, '545194056'],
  [C.thrasher]: [0x2000021, 4, 2100, 0, 0x1, 0x10, '85'],
  [C.slayer]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.c107]: [0x800021, 9, 4500, 3000, 0x2000, 0x10, '1873419112520'],
  [C.spiral]: [0x10002, 0, 0, 0, 0x0, 0x0, '436'],
  [C.protostar]: [0x61, 8, 2500, 2500, 0x2000, 0x10, '0'],
  [C.cloudcage]: [0x21, 4, 300, 250, 0x2000, 0x10, '436'],
  [C.emperor]: [0x21, 8, 2800, 1000, 0x1, 0x10, '85'],
  [C.ritual]: [0x82, 0, 0, 0, 0x0, 0x0, '451'],
  [C.eternal]: [0x4, 0, 0, 0, 0x0, 0x0, '123'],
  [C.kusanagi]: [0x21, 4, 1600, 400, 0x80000, 0x20, '451'],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2, '434'],
  [C.galaxyPhoton]: [0x800021, 4, 2000, 0, 0x2000, 0x10, '5570683'],
  [C.tachyon]: [0x800021, 8, 3000, 2500, 0x2000, 0x10, '1873419108424'],
  [C.orbital]: [0x21, 4, 500, 2000, 0x20, 0x10, '85'],
  [C.smallWorld]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.zeus]: [0x800021, 12, 3000, 3000, 0x20, 0x10, '0'],
  [C.orbital7]: [0x21, 8, 2000, 2000, 0x20, 0x10, '123'],
  [C.shifter]: [0x21, 6, 1200, 2200, 0x2, 0x20, '0'],
  [C.satellite]: [0x4000021, 2, 2000, 5, 0x2000, 0x20, '123'],
  [C.photon]: [0x21, 8, 3000, 2500, 0x2000, 0x10, '276496469'],
  [C.manju]: [0x21, 4, 1400, 1000, 0x4, 0x10, '0'],
  [C.turtle]: [0x21, 5, 1000, 2000, 0x40, 0x2, '0'],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10, '0'],
  [C.jumper]: [0x21, 4, 0, 0, 0x1, 0x10, '85'],
  [C.galaxyTrance]: [0x2, 0, 0, 0, 0x0, 0x0, '123'],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.fissure]: [0x20002, 0, 0, 0, 0x0, 0x0, '0'],
  [C.lavaGolem]: [0x2000021, 8, 3000, 2500, 0x8, 0x4, '0'],
  [C.bulge]: [0x21, 8, 2500, 2500, 0x2000, 0x20, '0'],
  [C.driver]: [0x11, 6, 2500, 0, 0x100000, 0x10, '193'],
  [C.cunningPot]: [0x2, 0, 0, 0, 0x0, 0x0, '0'],
  [C.ogre]: [0x1021, 3, 0, 1800, 0x100000, 0x10, '0'],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8, '0'],
  [C.gamma]: [0x2001021, 2, 1000, 0, 0x100000, 0x10, '4289'],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0, '0'],
};

export interface GalaxyEyesDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  alias?: number;
  setcode?: string;
  overlays?: readonly number[];
  baseDefense?: number;
  status?: number;
  direct?: boolean;
  forced?: boolean;
  description?: number | string;
  renamed?: boolean;
  available?: number;
  parameter?: number;
  tribute?: number;
}

interface Choice {
  label: string;
  value: number;
  card?: Card | null;
  descriptionId?: number;
}

interface Prompt extends GuardrailPrompt {
  choices?: Choice[];
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  places?: Place[];
  announceCards?: Card[];
  filters?: number[];
  count?: number;
  mode?: number;
  target?: number;
  hint?: string | number;
  forced?: boolean;
  toM2?: boolean;
  toEp?: boolean;
}

interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: number[];
  cards: Card[];
  counts?: Record<string, number>[];
  prompt?: Prompt | null;
}

type Decision = { answer: NativeAnswer; reason: string; code?: number };
type Action = 'normal' | 'special' | 'activate' | 'position' | 'setMonster' | 'setSpell' |
  'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'shuffle';
type Intent = { code: number; description: number; card?: Card; action: Action };
type Chaining = Extract<ParsedNativeEvent, { kind: 'chaining' }>;
type Link = Chaining & { impermColumn?: number; oath?: number; copiedSword?: boolean; negated?: boolean; resolved?: boolean; targets?: Place[] };

const MONSTER = 1, SPELL = 2, TRAP = 4, FUSION = 0x40, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | 0x2000 | XYZ | LINK;
const LIGHT = 0x10, DARK = 0x20, DRAGON = 0x2000, REPTILE = 0x80000;
const MP1 = 4, BATTLE = 0xf8, MP2 = 0x100, END = 0x200;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506,
  deck: 507, summon: 509, set: 510, fusion: 511, xyz: 513, face: 514, equip: 518,
  detach: 519, control: 520, replace: 521, reveal: 526, detachFrom: 532, link: 533,
  attack: 549, target: 551, operate: 574,
} as const;

const NUMBERS: Readonly<Record<number, number>> = {
  [C.numeron]: 100, [C.starSeraph]: 102, [C.c103]: 103, [C.masquerade]: 104,
  [C.tachyon]: 107, [C.c107]: 107, [C.prime]: 62, [C.c62]: 62, [C.hopeHarbinger]: 38,
  [C.shining38]: 38, [C.lord]: 90, [C.draglubion]: 97,
};
const SEVENTH_REVEALS = new Set<number>([C.starSeraph, C.masquerade, C.c103, C.tachyon, C.c107]);
const TERMINALS = new Set<number>([
  C.lord, C.hopeHarbinger, C.tachyon, C.gold, C.draco, C.seals, C.solflare, C.murakumo, C.futsu,
  C.draglubion, C.numeron, C.prime, C.c62, C.c107, C.roar, C.zeus, C.cipherX,
]);
const RITUALS = new Set<number>([C.habakiri, C.murakumo, C.futsu]);
const TRIBUTE_TRIGGERS = new Set<number>([...RITUALS, C.aramasa, C.saji, C.kusanagi]);
const HAND_TRAPS = new Set<number>([
  ...GENERIC_HANDTRAPS, C.shifter, C.gamma, C.magnamhut,
]);
const STARTERS = new Set<number>([
  C.schwarz, C.seventhTachyon, C.seventhAscension, C.photonHundred, C.delta, C.seyfert,
  C.orbital7, C.habakiri, C.aramasa, C.saji, C.manju, C.records, C.prayers,
]);
const NON_MATERIAL = new Set<number>([
  C.orbital7, C.habakiri, C.prayers, C.droplet, C.slayer, C.seventhTachyon, C.smallWorld,
  C.photonHundred, C.draglubion, C.gold, C.roar, C.hopeHarbinger, C.tachyonPrimal, C.prime,
  C.c62, C.c107, C.turtle, C.armor, C.shining38, C.solflare, C.seals, C.zeus, C.lord,
  C.spiral, C.cipher, C.cipherBlade, C.cipherX, C.jumper, C.orbital, C.galaxyPhoton,
  C.summoner, C.galaxyWar, C.numeron, C.talents, C.cunningPot,
]);
const FUSION_SOURCES = new Set<number>([C.ascensionDragon]);
const MIKANKO_REFLECT = new Set([6327734, 11161666, 18377261, 54862960, 57566760, 75771170, 81260679]);
const REACTIVE_BACKROW = new Set<number>([
  C.transmigration, C.eternal, C.spiral, C.called, C.droplet, C.prayers, C.imperm, C.differentGround,
]);
const SWORD_UPGRADES: Readonly<Record<number, number>> = { [C.tachyon]: C.c107 };
const asEffect = (code: number, index: number) => code * 16 + index;
const EMPEROR_NORMAL_SUMMON = asEffect(C.emperor, 1);
const effectIndex = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : -1;
const integer = (x: unknown, min = 0, max = 0xffffffff): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max;
const oneOf = (value: number, ids: readonly number[]) => ids.includes(value);
const sameSlot = (a: Place, b: Place) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const faceUp = (c: Card) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === L.MZ || c.location === L.SZ;
const level = (c: Card) => (c.level ?? 0) & 0xff;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const hasType = (c: Card, type: number) => !!((c.type ?? 0) & type);
function isSetCard(packed: string, query: number) {
  for (let bits = BigInt.asUintN(64, BigInt(packed)); bits; bits >>= 16n) {
    const code = Number(bits & 0xffffn);
    if ((code & 0xfff) === (query & 0xfff) && (code & query & 0xf000) === (query & 0xf000)) return true;
  }
  return false;
}

// The CLI runs directly under Node, where the UI declaration module's
// extensionless imports are unavailable. Evaluate the Percy filter words here.
function declarable(card: Card, filters: readonly number[]) {
  if (!filters.length) return true;
  const stack: number[] = [];
  for (const word of filters) {
    const op = word | 0;
    if (op >= 0x40000000 && op <= 0x40000005) {
      if (stack.length < 2) continue;
      const b = stack.pop()!, a = stack.pop()!;
      if (op === 0x40000003 && !b) return false;
      stack.push([() => a + b, () => a - b, () => Math.imul(a, b), () => a / b,
        () => Number(!!a && !!b), () => Number(!!a || !!b)][op - 0x40000000]() | 0);
    } else if (op === 0x40000006 || op === 0x40000007 || op >= 0x40000100 && op <= 0x40000104) {
      if (!stack.length) continue;
      const value = stack.pop()!;
      switch (op) {
        case 0x40000006: stack.push(-value | 0); break;
        case 0x40000007: stack.push(Number(!value)); break;
        case 0x40000100: stack.push(Number(value === card.code)); break;
        case 0x40000101: stack.push(Number(isSetCard(card.setcode ?? '0', value))); break;
        case 0x40000102: stack.push(Number(!!((card.type ?? 0) & value))); break;
        case 0x40000103: stack.push(Number(!!((card.race ?? 0) & value))); break;
        case 0x40000104: stack.push(Number(!!((card.attribute ?? 0) & value))); break;
      }
    } else stack.push(op);
  }
  return stack.length === 1 && stack[0] !== 0 &&
    (card.code === 78734254 || card.code === 13857930 || !card.alias && !hasType(card, 0x4000));
}

const set = (code: number, archetype: number) => isSetCard(PRINTED[code]?.[6] ?? '0', archetype);
const photon = (code: number) => set(code, 0x55);
const galaxy = (code: number) => set(code, 0x7b);
const galaxyEyes = (code: number) => set(code, 0x107b);
const boardName = (c: Card) => c.renamed && c.alias ? artworkCode(c.alias) : c.code;
const tachyon = (code: number) => code === C.tachyon || code === C.c107;
const boss = (c: GuardrailCard) => TERMINALS.has(c.code);
const slotKey = (c: Place) => `${c.controller}:${c.location}:${c.sequence}`;
const fallbackRank = (code: number) => PRINTED[code]?.[0] & XYZ ? PRINTED[code][1] : 0;
const xyzRank = (c: Card) => c.rank || fallbackRank(c.code);
const deckCard = (code: number, location: number = L.DECK): Card =>
  facts({ code, controller: 0, location, sequence: 0 });

function facts(c: Card): Card {
  const p = PRINTED[c.code];
  if (!p) return c;
  return {
    ...c, type: c.type ?? p[0], level: c.level ?? (p[0] & EXTRA_TYPES && !(p[0] & FUSION) ? 0 : p[1]),
    rank: c.rank ?? (p[0] & XYZ ? p[1] : 0), attack: c.attack ?? p[2],
    defense: c.defense ?? p[3], race: c.race ?? p[4], attribute: c.attribute ?? p[5],
    baseAttack: c.baseAttack ?? p[2], baseDefense: c.baseDefense ?? p[3], setcode: c.setcode ?? p[6],
  };
}

function actionOf(choice: Choice, opcode: number): Action | undefined {
  if (opcode === 16) return choice.value === -1 ? 'pass' : choice.card ? 'activate' : undefined;
  if (opcode === 10) {
    const commands: Action[] = ['activate', 'attack', 'main2', 'end'];
    const command = commands[choice.value & 0xffff];
    return (command === 'activate' || command === 'attack') === !!choice.card ? command : undefined;
  }
  if (choice.card) {
    if (choice.label.includes('通常召唤')) return 'normal';
    if (choice.label.includes('特殊召唤')) return 'special';
    if (choice.label.includes('发动')) return 'activate';
    if (choice.label.startsWith('攻击')) return 'attack';
    if (choice.label.includes('覆盖魔法') || choice.label.includes('盖放魔法')) return 'setSpell';
    if (choice.label.includes('覆盖怪兽') || choice.label.includes('放置')) return 'setMonster';
    if (choice.label.includes('表示形式')) return 'position';
    const commands: Action[] = ['normal', 'special', 'position', 'setMonster', 'setSpell', 'activate'];
    return commands[choice.value & 0xffff];
  }
  if (choice.label.includes('战斗阶段') || opcode === 11 && choice.value === 6) return 'battle';
  if (choice.label.includes('主要阶段 2')) return 'main2';
  if (choice.label.includes('结束回合') || choice.value === 7) return 'end';
  return opcode === 11 && choice.value === 8 ? 'shuffle' : undefined;
}

const rawByte = (raw: string, offset: number) => Number.parseInt(raw.slice(offset * 2, offset * 2 + 2), 16);
const rawU32 = (raw: string, offset: number) => (
  rawByte(raw, offset) | rawByte(raw, offset + 1) << 8 | rawByte(raw, offset + 2) << 16 | rawByte(raw, offset + 3) << 24
) >>> 0;

enum Lock {
  XyzExtra = 1, DragonXyzExtra = 2, DragonSpecial = 4, LightSpecial = 8,
  GalaxySummons = 16, NoSpecial = 32,
}

function summonLock(code: number, index: number, location: number) {
  switch (code) {
    case C.seventhTachyon: return Lock.XyzExtra;
    case C.schwarz: return Lock.DragonXyzExtra;
    case C.ascensionDragon: return index === 0 && location === L.HAND ? Lock.DragonSpecial : 0;
    case C.orbital7: return index === 0 && oneOf(location, [L.HAND, L.MZ]) ? Lock.LightSpecial : 0;
    case C.galaxyWar:
    case C.delta: return Lock.LightSpecial;
    case C.galaxyTrance: return Lock.GalaxySummons;
    case C.draglubion: return Lock.NoSpecial;
    default: return 0;
  }
}

function permits(c: Card, locks: number, fromExtra = c.location === L.EXTRA) {
  if (locks & Lock.NoSpecial) return false;
  if (fromExtra && locks & Lock.XyzExtra && !hasType(c, XYZ)) return false;
  if (fromExtra && locks & Lock.DragonXyzExtra && !(hasType(c, XYZ) && c.race === DRAGON)) return false;
  if (locks & Lock.DragonSpecial && c.race !== DRAGON) return false;
  if (locks & Lock.LightSpecial && c.attribute !== LIGHT) return false;
  return !(locks & Lock.GalaxySummons) || photon(c.code) || galaxy(c.code);
}

function ordered<T>(items: readonly T[], score: (item: T, index: number) => number) {
  return items.map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

// Candidate lists used for materials are small. The sum solver below uses DP for
// hand/Extra lists instead of enumerating every combination in a full deck.
function groups<T>(items: readonly T[], size: number, visit: (group: readonly T[]) => void) {
  const picked: T[] = [];
  function search(from: number) {
    if (picked.length === size) return visit(picked);
    for (let i = from; i <= items.length - size + picked.length; i++) {
      picked.push(items[i]);
      search(i + 1);
      picked.pop();
    }
  }
  search(0);
}

class Observation {
  private cursor = 0;
  impermColumns = new Set<number>();
  private setBackrow = new Set<string>();
  private activatingSetImperm?: number;
  turn = 0;
  chain: Link[] = [];
  solving?: Link;
  intent?: Intent;
  locks = 0;
  drawLocked = false;
  drawTaxes = new Map<number, number>();
  taxDraws = 0;
  private pendingSummonOrigins: number[] = [];
  private pendingNormal = false;
  banishGraveUntil = -1;
  skipBattleTurn = -1;
  battleOnly?: Place;
  draglubionTarget = 0;
  noDirectExcept = 0;
  noDirectSlots = new Set<string>();
  vanisherTurn = -1;
  halveDamage = false;
  latestSpecials: Card[] = [];
  private pendingSpecials: Card[] = [];
  attacker?: Card;
  defender?: Place;
  declinedAttacks = new Set<string>();
  hint = 0;
  hintedCode = 0;
  picked?: Card;
  reveal?: Card;
  levelTarget?: Card;
  stage = 0;
  ritualTarget?: Card;
  private materialState = '';
  readonly cancelledSummons = new Set<number>();
  readonly cancelledRituals = new Map<number, Set<number>>();
  usingEmperorNormal = false;
  emperorNormalUsed = false;
  ordinaryNormalUsed = false;
  ownNormals: Card[] = [];
  ownSpecials: { card: Card; fromExtra: boolean }[] = [];
  foeSpecials = 0;
  used = new Set<string>();
  habakiriUsed = false;
  swordUsed = false;
  seenXyzBattle = false;
  readonly confirmed = new PublicConfirmedSelection();
  confirmedExtra: number[] = [];
  readonly named = new PublicNamedNegation();
  private readonly summonOrigins = new Map<string, number>();

  start(intent?: Intent) {
    this.intent = intent;
    this.picked = undefined;
    this.reveal = undefined;
    this.levelTarget = undefined;
    this.stage = 0;
    this.ritualTarget = undefined;
    this.usingEmperorNormal = false;
    this.hint = 0;
    this.hintedCode = 0;
  }

  private newTurn(turn: number) {
    this.turn = turn;
    this.chain = [];
    this.solving = undefined;
    this.locks = 0;
    this.drawLocked = false;
    this.drawTaxes.clear();
    this.taxDraws = 0;
    this.pendingSummonOrigins = [];
    this.pendingNormal = false;
    this.impermColumns.clear();
    this.activatingSetImperm = undefined;
    this.battleOnly = undefined;
    this.halveDamage = false;
    this.latestSpecials = [];
    this.pendingSpecials = [];
    this.confirmedExtra = [];
    this.draglubionTarget = 0;
    this.noDirectExcept = 0;
    this.noDirectSlots.clear();
    this.attacker = undefined;
    this.defender = undefined;
    this.declinedAttacks.clear();
    this.ownNormals = [];
    this.emperorNormalUsed = false;
    this.ordinaryNormalUsed = false;
    this.ownSpecials = [];
    this.foeSpecials = 0;
    this.used.clear();
    this.seenXyzBattle = false;
    this.summonOrigins.clear();
    this.start();
  }

  read(state: State, history: readonly NativeMessage[]) {
    if (state.turn < this.turn || history.length < this.cursor)
      throw new Error('GalaxyEyesPilot: native turn or cumulative message history regressed');
    const batch = artworkMessages(history.slice(this.cursor));
    let newTurns = batch.filter(x => x.opcode === 40).length;
    if (state.turn !== this.turn && !newTurns) this.newTurn(state.turn);
    for (const message of batch) {
      const { opcode, raw } = message;
      if (!/^(?:[0-9a-f]{2})+$/i.test(raw) || rawByte(raw, 0) !== opcode)
        throw new Error('GalaxyEyesPilot: malformed native observation');
      if (opcode === 40 && newTurns > 0) {
        const turn = state.turn - --newTurns;
        if (turn > this.turn) this.newTurn(turn);
      }
      if ([31, 32, 33, 39, 50, 74].includes(opcode))
        this.confirmed.observe(opcode, Uint8Array.from(raw.match(/../g) ?? [], x => parseInt(x, 16)));
      if (opcode === 31 && rawByte(raw, 1) === 0) {
        const extra: number[] = [];
        for (let i = 4; i + 6 < raw.length / 2; i += 7) {
          if (rawByte(raw, i + 4) === 1 && rawByte(raw, i + 5) === L.EXTRA)
            extra.push(rawU32(raw, i) & 0x7fffffff);
        }
        if (extra.length) this.confirmedExtra = extra;
      }
      if ([32, 74].includes(opcode)) this.confirmedExtra = [];
      if (opcode === 50 && raw.length >= 34) {
        const previous = { controller: rawByte(raw, 5), location: rawByte(raw, 6), sequence: rawByte(raw, 7) };
        const next = { controller: rawByte(raw, 9), location: rawByte(raw, 10), sequence: rawByte(raw, 11) };
        if (previous.controller === 0 && previous.location === L.MZ && !sameSlot(previous, next)) {
          this.summonOrigins.delete(slotKey(previous));
          this.noDirectSlots.delete(slotKey(previous));
        }
        if (next.controller === 0 && next.location === L.MZ && previous.location !== L.MZ)
          this.summonOrigins.set(slotKey(next), previous.location);
        if (next.location === L.BANISHED && this.solving)
          this.named.observeBanish(this.solving.code, artworkCode(rawU32(raw, 1) & 0x7fffffff), previous.location, this.turn);
      }
      if (opcode === 2 && raw.length === 14 && rawByte(raw, 2) === 0) {
        const kind = rawByte(raw, 1);
        if (kind === 3) this.hint = rawU32(raw, 3);
        if (kind === 2 || kind === 10) this.hintedCode = rawU32(raw, 3);
      }
      if ([60, 62, 64].includes(opcode) && raw.length >= 18) this.summoning(state, opcode, raw);
      if (opcode === 61 || opcode === 65) {
        if (opcode === 61 && this.pendingNormal) this.taxDraws += this.drawCost([L.HAND], true);
        this.pendingNormal = false;
      }
      if (opcode === 63) {
        this.latestSpecials = this.pendingSpecials;
        if (this.pendingSpecials.length) this.taxDraws += this.drawCost(this.pendingSummonOrigins);
        this.pendingSpecials = [];
        this.pendingSummonOrigins = [];
      }
      if (opcode === 110 && raw.length >= 18) {
        const controller = rawByte(raw, 1);
        const sequence = rawByte(raw, 3);
        const attacker = state.cards.find(c => c.controller === controller && c.location === L.MZ && c.sequence === sequence);
        this.attacker = attacker && { ...attacker, direct: sameSlot(attacker, this.attacker ?? attacker) && this.attacker?.direct };
        this.defender = rawByte(raw, 6) ? { controller: rawByte(raw, 5), location: rawByte(raw, 6), sequence: rawByte(raw, 7) } : undefined;
      }
      if (opcode === 111 && this.attacker?.controller === 0 && hasType(this.attacker, XYZ)) this.seenXyzBattle = true;
      // MSG_BECOME_TARGET can occur during the native activation-cost prompts.
      if (opcode === 83 && raw.length >= 4 && this.chain.length) {
        const link = this.chain.at(-1);
        if (link) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < rawByte(raw, 1); i++) {
            const t = { controller: rawByte(raw, 2 + 4 * i), location: rawByte(raw, 3 + 4 * i), sequence: rawByte(raw, 4 + 4 * i) };
            if (!targets.some(x => x.controller === t.controller && x.location === t.location && x.sequence === t.sequence)) targets.push(t);
          }
          link.targets = targets;
        }
      }
      if (opcode === 50 && raw.length >= 34) {
        const from = rawByte(raw, 6), to = rawByte(raw, 10);
        if (from === L.SZ) this.setBackrow.delete(`${rawByte(raw, 5)}:${rawByte(raw, 7)}`);
        if (to === L.SZ) {
          const key = `${rawByte(raw, 9)}:${rawByte(raw, 11)}`;
          if (rawByte(raw, 12) & 10) this.setBackrow.add(key);
          else this.setBackrow.delete(key);
        }
      }
      if (opcode === 54 && raw.length >= 18 && rawByte(raw, 6) === L.SZ)
        this.setBackrow.add(`${rawByte(raw, 5)}:${rawByte(raw, 7)}`);
      if (opcode === 53 && raw.length >= 20 && rawByte(raw, 6) === L.SZ &&
          rawByte(raw, 8) & 10 && rawByte(raw, 9) & 5 &&
          artworkCode(rawU32(raw, 1) & 0x7fffffff) === C.imperm)
        this.activatingSetImperm = rawByte(raw, 7);
      if (opcode === 2 && raw.length === 14 && rawByte(raw, 1) === 11 && this.solving?.code === C.imperm) {
        const mask = rawU32(raw, 3);
        for (let col = 0; col < 5; col++) {
          if (mask === 1 << (8 + col)) this.solving.impermColumn = this.solving.controller === 0 ? col : 4 - col;
        }
      }
      for (const event of parseNativeMessages([message])) this.apply(event, opcode);
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === L.SZ && ((c.position ?? 0) & 10))
      .map(c => `${c.controller}:${c.sequence}`));
    this.cursor = history.length;
    // Candidate toggles change the prompt while the actual cards stay in
    // place. Only a different game position makes a cancelled summon fresh.
    const materialState = JSON.stringify([state.turn, state.turnPlayer, state.phase, state.lp, state.cards
      .filter(c => field(c) || c.location === L.GY || c.controller === 0 && oneOf(c.location, [L.HAND, L.BANISHED, L.EXTRA]))
      .map(c => [c.controller, c.location, c.sequence, c.code, c.position, level(c), atk(c), disabled(c), c.overlays ?? []].join(':'))
      .sort()]);
    if (this.materialState !== materialState) {
      this.materialState = materialState;
      this.cancelledSummons.clear();
      this.cancelledRituals.clear();
    }
  }

  private summoning(state: State, opcode: number, raw: string) {
    const code = rawU32(raw, 1) & 0x7fffffff;
    const controller = rawByte(raw, 5);
    const sequence = rawByte(raw, 7);
    const c = state.cards.find(x => x.controller === controller && x.location === L.MZ && x.sequence === sequence && x.code === code);
    const card = facts(c ?? { code, controller, location: L.MZ, sequence });
    if (opcode === 60) this.pendingNormal = controller === 0;
    if (controller === 1) {
      if (opcode === 62) this.foeSpecials++;
      return;
    }
    if (opcode === 60) {
      if (this.usingEmperorNormal || this.ordinaryNormalUsed && card.attribute === LIGHT)
        this.emperorNormalUsed = true;
      else this.ordinaryNormalUsed = true;
      this.usingEmperorNormal = false;
      this.ownNormals.push(card);
      return;
    }
    if (opcode !== 62) return;
    const from = this.summonOrigins.get(slotKey(card));
    const fromExtra = from !== undefined ? from === L.EXTRA : hasType(card, EXTRA_TYPES) &&
      (this.intent?.card?.location === L.EXTRA && this.intent.code === code || !this.solving ||
        oneOf(this.solving.code, [C.gold, C.draglubion, C.eternal, C.seventhSword, C.ascensionDragon, C.cipherX]));
    this.ownSpecials.push({ card, fromExtra });
    this.pendingSpecials.push(card);
    this.pendingSummonOrigins.push(from ?? (fromExtra ? L.EXTRA : this.intent?.card?.code === code ? this.intent.card.location : 0));
    if (code === C.vanisher) this.vanisherTurn = this.turn;
    if (this.solving?.code === C.draglubion) {
      this.draglubionTarget = code;
      this.battleOnly = card;
    }
    if (this.solving?.code === C.prayers) this.noDirectSlots.add(slotKey(card));
  }

  private apply(event: ParsedNativeEvent, opcode: number) {
    switch (event.kind) {
      case 'new_turn': return;
      case 'chaining': {
        const link: Link = { ...event, code: event.code & 0x7fffffff };
        const wasSet = event.location === L.SZ && this.setBackrow.delete(`${event.controller}:${event.sequence}`);
        if (link.code === C.imperm && link.location === L.SZ && link.sequence < 5 &&
            (wasSet || this.activatingSetImperm === link.sequence))
          link.impermColumn = link.controller === 0 ? link.sequence : 4 - link.sequence;
        this.activatingSetImperm = undefined;
        this.chain.push(link);
        if (link.controller === 0) {
          link.copiedSword = link.code === C.seventhAscension && link.location === L.GY &&
            this.intent?.code === link.code && this.picked?.code === C.seventhSword;
          if (this.intent?.code !== link.code) this.start({ code: link.code, description: link.desc, action: 'activate' });
          const index = effectIndex(link.code, link.desc);
          this.used.add(`${link.code}:${index}`);
          if (link.code === C.schwarz || link.code === C.galaxyWar || link.code === C.galaxyTrance)
            link.oath = summonLock(link.code, index, link.location);
          if (link.code === C.habakiri && index === 0) this.habakiriUsed = true;
        }
        return;
      }
      case 'chain_solving':
        this.solving = this.chain.find(c => c.chainIndex === event.chainIndex);
        return;
      case 'chain_negated': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          if (opcode === 75) link.oath = undefined;
        }
        return;
      }
      case 'chain_solved': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex) ?? this.solving;
        if (link && !link.resolved) {
          link.resolved = true;
          if (!link.negated) {
            if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
            this.resolved(link);
          }
          else this.locks |= link.oath ?? 0;
          // Schwarz, Galaxy War and Trance register their restrictions as
          // activation costs. Effect negation (76) retains those costs.
        }
        this.solving = undefined;
        return;
      }
      case 'chain_end':
        this.locks |= this.chain.reduce((mask, link) => mask | (link.oath ?? 0), 0);
        this.chain = [];
        this.solving = undefined;
        this.pendingSpecials = [];
        this.pendingSummonOrigins = [];
        this.start();
        return;
      case 'move':
        // A different card reusing a zone must not inherit an attack exception.
        if (event.prevController === 0 && event.prevLocation === L.MZ && event.newLocation !== L.MZ) {
          if (event.code === this.draglubionTarget) this.battleOnly = undefined;
        }
        return;
      case 'sp_summoning':
        // The raw summon observer above accepts both Percy and extended payloads.
        return;
    }
  }

  private resolved(link: Link) {
    const index = effectIndex(link.code, link.desc);
    if (link.code === C.droll) this.drawLocked = true;
    if (link.code === C.shifter) this.banishGraveUntil = Math.max(this.banishGraveUntil, this.turn + 1);
    if (link.code === C.differentGround) this.banishGraveUntil = Math.max(this.banishGraveUntil, this.turn);
    if (link.controller !== 0) {
      if (isDrawTax(link.code)) this.drawTaxes.set(link.code, (this.drawTaxes.get(link.code) ?? 0) + 1);
      return;
    }
    this.locks |= summonLock(link.code, index, link.location);
    if (link.code === C.cipher) this.noDirectExcept = C.cipher;
    if (link.code === C.satellite && index === 0) this.halveDamage = true;
    if (link.code === C.jumper && index === 0 && link.location === L.HAND) this.skipBattleTurn = this.turn + 1;
    if (link.code === C.seventhSword || link.copiedSword) this.swordUsed = true;
  }

  drawCost(origins: readonly number[], normal = false) {
    if (!origins.length || this.drawLocked) return 0;
    const copies = (code: number) => this.drawTaxes.get(code) ?? 0;
    return (origins.includes(L.HAND) ? copies(C.purulia) : 0) + (normal ? 0 : copies(23434538) +
      (origins.some(x => x === L.DECK || x === L.EXTRA) ? copies(C.fuwalos) : 0) +
      (origins.some(x => x === L.GY || x === L.BANISHED) ? copies(DRAW_HAND_TRAPS.nyalus) : 0));
  }

  publicLinks(): PublicEffect[] {
    return this.chain.filter(c => !c.resolved).map(c => ({
      card: c.code, description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)),
      location: c.location, sequence: c.sequence, owner: c.controller, key: String(c.chainIndex),
      disabled: c.negated, targets: c.targets,
    }));
  }
}

class Policy {
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly gy: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly enemies: Card[];
  private readonly foeSpells: Card[];
  private readonly foeGrave: Card[];
  private readonly chains: PublicEffect[];
  private readonly top: PublicEffect | undefined;
  private readonly enemyEffect: PublicEffect | undefined;
  private readonly ownTurn: boolean;
  private readonly battle: boolean;
  private readonly canBattle: boolean;
  private readonly prompt: Prompt;
  private readonly choices: Choice[];
  private readonly commandOpcode: number;
  private readonly cards: Card[];
  private readonly selected: Card[];
  private readonly hint: number;
  private readonly graveOpen: boolean;

  constructor(
    private readonly state: State, private readonly obs: Observation, private readonly deck: GalaxyEyesDeck,
    private readonly physicalPrompt: Prompt,
  ) {
    this.own = this.state.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === L.HAND);
    this.gy = this.own.filter(c => c.location === L.GY);
    this.board = this.own.filter(c => c.location === L.MZ);
    this.backrow = this.own.filter(c => c.location === L.SZ);
    this.foes = this.state.cards.filter(c => c.controller === 1 && field(c));
    this.enemies = this.foes.filter(c => c.location === L.MZ);
    this.foeSpells = this.foes.filter(c => c.location === L.SZ);
    this.foeGrave = this.state.cards.filter(c => c.controller === 1 && c.location === L.GY);
    this.chains = this.obs.publicLinks();
    this.top = this.chains.at(-1);
    this.enemyEffect = this.top?.owner === 1 && !this.top.disabled ? this.top : undefined;
    this.ownTurn = this.state.turnPlayer === 0;
    this.battle = !!(this.state.phase & BATTLE);
    this.canBattle = this.ownTurn && this.state.turn > 1 && this.obs.skipBattleTurn !== this.state.turn &&
    this.state.phase !== MP2 && this.state.phase !== END;
    this.prompt = this.state.prompt!;
    this.choices = [...(this.prompt.choices ?? [])];
    const { opcode, toM2, toEp } = this.prompt;
    const legacyBattle = opcode === 11 && (toM2 || this.choices.some(c =>
      c.label === '攻击' || c.label === '直接攻击' || !c.card && oneOf(c.value, [2, 3])) ||
      this.battle && !this.choices.some(c => c.card ? (c.value & 0xffff) > 1 : oneOf(c.value, [6, 7, 8])));
    this.commandOpcode = legacyBattle ? 10 : opcode;
    if (legacyBattle) {
      if (toM2 && !this.choices.some(c => !c.card && c.value === 2))
        this.choices.push({ value: 2, label: '进入主要阶段 2' });
      if (toEp && !this.choices.some(c => !c.card && c.value === 3))
        this.choices.push({ value: 3, label: '结束回合' });
    }
    this.cards = (this.prompt.cards ?? []).map(c => this.detail(c));
    this.selected = (this.prompt.selected ?? []).map(c => this.detail(c));
    this.hint = (Number(this.prompt.hint) || this.obs.hint);
    this.graveOpen = this.obs.banishGraveUntil < this.state.turn &&
    !this.state.cards.some(c => c.location === L.SZ && c.code === C.fissure && faceUp(c) && !disabled(c));
  }

  private detail(c: Card) {
    return facts(publicSelectionDetails(this.obs.confirmed.card(c), this.state.cards));
  }

  private fail(message: string): never {
    throw new Error(`GalaxyEyesPilot: ${message}; opcode=${this.prompt.opcode} source=${this.source().code} hint=${this.hint}`);
  }

  private emit(answer: NativeAnswer, reason: string, code = this.source().code): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private source(): Intent {
    const explicit = resolvePromptCardCode(this.prompt);
    const desc = this.prompt.description ?? 0;
    const cardDesc = Number(this.prompt.card?.description ?? 0);
    const described = desc > 10000 ? Math.floor(desc / 16) : 0;
    const solving = this.obs.solving?.controller === 0 ? this.obs.solving : undefined;
    const code = explicit || described || solving?.code || this.obs.hintedCode || this.obs.intent?.code || 0;
    const card = this.prompt.card;
    const matches = (source: Place | undefined) => !card || !!source && sameSlot(source, card);
    const link = code === solving?.code && matches(solving) ? solving : card && this.obs.chain.findLast(c =>
      c.code === code && matches(c) && !c.negated && !c.resolved);
    const intent = this.obs.intent?.code === code && matches(this.obs.intent.card) ? this.obs.intent : undefined;
    const description = effectIndex(code, desc) >= 0 && desc > 0 ? desc :
      effectIndex(code, cardDesc) >= 0 && cardDesc > 0 ? cardDesc : link?.desc || intent?.description || desc;
    return { code, description, action: intent?.action ?? 'activate', card: card ?? intent?.card };
  }

  private has(code: number, cards = this.hand) {
    return cards.some(c => c.code === code);
  }

  private stock(code: number, extra = false) {
    const location = extra ? L.EXTRA : L.DECK;
    const known = this.own.filter(c => c.location === location);
    if (known.some(c => c.code === code)) return true;
    // The runner usually exposes the own Extra Deck, whereas Main Deck may be omitted.
    if (known.some(c => c.code > 0)) return false;
    const ids = extra ? this.deck.extra : this.deck.main;
    const external = this.own.filter(c => c.code === code && c.location !== location).length;
    return ids.filter(id => id === code).length > external + this.state.cards
      .flatMap(c => c.controller === 0 ? c.overlays ?? [] : []).filter(id => id === code).length;
  }

  private monsterOnDeck(predicate: (c: Card) => boolean) {
    return this.deck.main.some(id => this.stock(id) && predicate(deckCard(id)));
  }

  private tachyonReady() {
    return this.board.some(c => faceUp(c) && tachyon(boardName(c)));
  }

  private hasTransmigration() {
    return this.has(C.transmigration) || this.has(C.transmigration, this.backrow);
  }

  private dragonXyz() {
    return this.state.cards.some(c => c.location === L.MZ && faceUp(c) && c.race === DRAGON && hasType(c, XYZ));
  }

  private levelBodies(lv: number) {
    return this.board.filter(c => faceUp(c) && level(c) === lv && !boss(c));
  }

  private canSummon(c: Card, locks = this.obs.locks, fromExtra = c.location === L.EXTRA) {
    return permits(c, locks, fromExtra);
  }

  private lockFits(code: number, index: number, location: number) {
    const lock = summonLock(code, index, location);
    if (code === C.schwarz || code === C.galaxyWar || code === C.galaxyTrance) {
      if (this.obs.ownSpecials.some(x => !permits(x.card, lock, x.fromExtra))) return false;
      if (code === C.galaxyTrance && this.obs.ownNormals.some(c => !photon(c.code) && !galaxy(c.code))) return false;
    }
    if (code === C.schwarz) return permits(deckCard(code), this.obs.locks, false);
    return true;
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, undefined, { mode, targeted, cards: this.state.cards, chains: this.chains });
  }

  private graveThreat(c: Card) {
    return publicGraveRemovalValue(c, { cards: this.state.cards, chains: this.chains, mode: 'banish' });
  }

  private lethalBurn(c: Card) {
    return this.board.some(x => x.code === C.turtle && !disabled(x) && !sameSlot(c, x)) &&
      Math.floor(atk(c) / 2) >= this.state.lp[1];
  }

  private spend(c: Card) {
    if (c.location === L.MZ && boss(c) && !disabled(c)) return 230;
    if (c.location === L.MZ) return 20 + atk(c) / 150 + (level(c) === 8 ? 10 : 0);
    if (c.location === L.SZ) return faceUp(c) && c.code === C.photonHundred ? 12 : 37;
    if (c.location === L.EXTRA) return Math.max(10, this.extraScore(c.code, false) / 3);
    if (c.location === L.HAND) {
      const duplicate = this.hand.filter(x => x.code === c.code).length > 1;
      return Math.max(5, this.search(c, 0) / 2 - (duplicate ? 45 : 0));
    }
    return c.location === L.GY && TRIBUTE_TRIGGERS.has(c.code) ? 30 : 12;
  }

  private dump(c: Card) {
    if (!this.graveOpen) return -100;
    if (c.code === C.emperor) {
      const live = [...this.board, ...this.gy].some(x => x.code !== C.emperor && (photon(x.code) || galaxy(x.code)));
      return live && this.canSummon(c, this.obs.locks, false) ? 210 : 30;
    }
    if (c.code === C.jumper) return this.obs.drawLocked ? 12 : 195;
    if (c.code === C.orbital7) return this.canSummon(c, this.obs.locks, false) ? 173 : 45;
    if (c.code === C.cloudcage) return 147;
    if (c.code === C.galaxyWar && this.canSummon(c, this.obs.locks, false)) return 133;
    if (c.code === C.photon) return this.has(C.photonRadiance) || this.has(C.summoner) ? 135 : 90;
    if (c.code === C.afterglow) return 85;
    if (c.code === C.seyfert) return 80;
    if (set(c.code, 0x1c3)) return 69;
    return 35;
  }

  private search(c: Card, source: number) {
    const code = c.code;
    const duplicate = this.has(code);
    const r8 = this.levelBodies(8).length;
    const r4 = this.levelBodies(4).length;
    const lightLock = this.obs.locks & Lock.LightSpecial;
    const canExtend = this.canSummon(c, this.obs.locks, false);
    const normalOpen = !this.obs.ordinaryNormalUsed || c.attribute === LIGHT && !this.obs.emperorNormalUsed &&
      (this.has(C.emperor, this.board) || this.obs.ownSpecials.some(x => x.card.code === C.emperor));
    let score: number;
    switch (code) {
      case C.schwarz: score = !this.enemies.some(x => faceUp(x) && atk(x) >= 2000) && this.board.length ? 88 : 180;
        if (!canExtend || !this.lockFits(code, 0, L.HAND)) score -= 95;
        break;
      case C.seventhTachyon: score = this.bestReveal() ? 143 : 25; break;
      case C.seventhAscension: score = this.stock(C.seventhTachyon) || this.swordAvailable() && this.stock(C.seventhSword) ? 130 : 35; break;
      case C.photonHundred: score = this.graveOpen && !this.has(code, this.backrow) ? 143 : 47; break;
      case C.delta: score = normalOpen ? this.stock(code) ? 146 : 75 : 47; break;
      case C.seyfert: score = normalOpen && this.stock(C.cloudcage) ? 144 : normalOpen ? 111 : 66; break;
      case C.orbital7: score = !this.obs.used.has(`${code}:0`) && this.graveOpen ? 153 : 81; break;
      case C.cloudcage: score = this.stock(C.tachyonPrimal) ? 163 : 97; break;
      case C.tachyonPrimal: score = (this.dragonXyz() ? 174 : r8 >= 2 ? 156 : 105) - (!canExtend ? 65 : 0); break;
      case C.afterglow: score = (this.board.some(x => galaxyEyes(x.code)) ? 165 : r8 >= 2 ? 131 : 87) - (!canExtend ? 65 : 0); break;
      case C.ascensionDragon: score = this.stock(C.protostar, true) &&
        this.canSummon(c, this.obs.locks, false) ? (r8 ? 162 : 126) : 67; break;
      case C.photonRadiance: score = this.enemies.some(x => faceUp(x) && atk(x) >= 2000) &&
        this.board.some(x => !boss(x) && atk(x) >= 2000) ? 157 : 82; break;
      case C.soldier: score = this.graveOpen && this.hand.some(x => x.attribute === LIGHT && x.code !== code) ?
        this.has(C.jumper) || this.has(C.emperor) ? 160 : 116 : 70; break;
      case C.expedition: score = this.board.some(x => level(x) >= 5 && (photon(x.code) || galaxy(x.code))) ? 172 : 111; break;
      case C.transmigration: score = this.tachyonReady() ? 195 : this.stock(C.tachyon, true) ? 139 : 107; break;
      case C.spiral: score = this.enemies.some(disabled) || this.gy.some(x => NUMBERS[x.code] && x.race === DRAGON) ? 134 : 87; break;
      case C.orbital: score = this.board.some(x => photon(x.code) || galaxy(x.code)) ? 145 : 100; break;
      case C.vanisher: score = this.board.some(x => photon(x.code) || galaxy(x.code)) ? (r4 > 0 ? 150 : 120) : 76; break;
      case C.thrasher: score = !this.board.length && this.canSummon(c, this.obs.locks, false) ? 120 : 48; break;
      case C.galaxyWar: score = !this.lockFits(code, 0, L.HAND) ? 35 : r4 || this.stock(C.delta) ? 128 : 85; break;
      case C.summoner: score = normalOpen && this.gy.some(x => photon(x.code) || galaxy(x.code)) ? 146 : 81; break;
      case C.photon: score = this.has(C.afterglow) || this.has(C.soldier) ? 130 : 88; break;
      case C.emperor: score = 78; break;
      case C.jumper: score = this.has(C.soldier) ? 134 : 84; break;
      case C.eternal: score = this.levelBodies(4).length >= 2 || this.has(C.galaxyPhoton, this.board) ? 140 : 70; break;
      case C.habakiri: score = this.habakiriAvailable() ? 189 : 91; break;
      case C.murakumo: score = !lightLock && this.hasRitualAccess() ? 168 : 103; break;
      case C.futsu: score = this.gy.some(x => x.race === REPTILE) && !lightLock ? 145 : 94; break;
      case C.saji: score = normalOpen && !this.hasRitualAccess() ? 147 : 120; break;
      case C.aramasa: score = normalOpen && this.habakiriAvailable() && !this.has(C.habakiri) ? 159 : 118; break;
      case C.kusanagi: score = this.gy.some(x => set(x.code, 0x1c3)) ? 126 : 75; break;
      case C.ritual:
      case C.mirror: score = this.hand.some(x => x.race === REPTILE) || this.board.some(x => x.race === REPTILE) ? 168 : 127; break;
      case C.prayers: score = this.hand.some(x => x.race === REPTILE) || this.board.some(x => x.race === REPTILE) ? 167 : 137; break;
      case C.records: score = this.has(C.habakiri) ? 101 : 154; break;
      case C.seventhSword: score = this.swordAvailable() ? 143 : 2; break;
      case C.magnamhut: score = this.foeGrave.some(x => this.graveThreat(x) > 0) ? 125 : 82; break;
      case C.droplet: score = this.enemies.some(c => faceUp(c) && !disabled(c)) ? 149 : 105; break;
      case C.imperm:
      case C.veiler:
      case C.ash: score = 101; break;
      case C.called: score = this.foeGrave.length ? 121 : 105; break;
      case C.raigeki: score = this.enemies.length > 0 ? 161 + this.enemies.length * 7 : 36; break;
      case HARPIE_DUSTER: score = this.foeSpells.length ? 165 + this.foeSpells.length * 7 : 36; break;
      case C.lightningStorm: score = this.foes.length && ![...this.board, ...this.backrow].some(faceUp) ? 168 : 55; break;
      case C.slayer: score = this.foes.some(faceUp) && ![...this.board, ...this.backrow].length ? 167 : 57; break;
      case C.talents: score = this.enemies.length && !this.obs.drawLocked ? 144 : 90; break;
      default: score = HAND_TRAPS.has(code) ? 84 : hasType(c, MONSTER) ? 54 : 60;
    }
    // Orbital's on-field equip is a search, but taking it off the field may
    // remove the second Level 4. Keep distinct cards before duplicate starters.
    return score - (duplicate && source !== C.orbital7 ? 64 : 0);
  }

  private habakiriAvailable() {
    return !this.obs.habakiriUsed && !(this.obs.locks & (Lock.DragonSpecial | Lock.LightSpecial | Lock.NoSpecial | Lock.GalaxySummons));
  }

  private hasRitualAccess() {
    return this.hand.some(c => oneOf(c.code, [C.ritual, C.mirror, C.prayers]));
  }

  private swordAvailable() {
    return !this.obs.swordUsed && this.stock(C.c107, true) && (this.stock(C.tachyon, true) || this.has(C.tachyon, this.gy));
  }

  private revealTargets(c: Card) {
    return [...new Set(this.deck.main)].filter(code => {
      const target = deckCard(code);
      return this.stock(code) && hasType(target, MONSTER) && level(target) === xyzRank(c) &&
        (target.race === c.race || target.attribute === c.attribute);
    });
  }

  private revealScore(c: Card) {
    if (!SEVENTH_REVEALS.has(c.code)) return -Infinity;
    return Math.max(-Infinity, ...this.revealTargets(c).map(code => {
      const target = deckCard(code);
      const score = code === C.seventhTachyon ? 0 : this.search(target, C.seventhTachyon);
      return score + (STARTERS.has(code) && !this.has(code) ? 18 : 0);
    }));
  }

  private bestReveal() {
    return [...new Set(this.deck.extra)].some(code => this.stock(code, true) && SEVENTH_REVEALS.has(code) &&
      this.revealTargets(deckCard(code, L.EXTRA)).length > 0);
  }

  private smallWorldAdjacent(a: number, b: number) {
    const x = PRINTED[a], y = PRINTED[b];
    return !!x && !!y && [1, 2, 3, 4, 5].filter(i => x[i] === y[i]).length === 1;
  }

  private smallWorldPath(source: number, bridge?: number) {
    const deck = [...new Set(this.deck.main)].filter(code => this.stock(code) && hasType(deckCard(code), MONSTER));
    return Math.max(-Infinity, ...deck.filter(code => (!bridge || code === bridge) && this.smallWorldAdjacent(source, code))
      .flatMap(mid => deck.filter(end => end !== mid && this.smallWorldAdjacent(mid, end))
        .map(end => this.search(deckCard(end), C.smallWorld) - this.search(deckCard(mid), C.smallWorld) / 8)));
  }

  private r8Exists(code: number, locks = this.obs.locks) {
    return this.stock(code, true) && permits(deckCard(code, L.EXTRA), locks);
  }

  private r8AllowsBorrowed(code: number) {
    return this.canSummon(deckCard(code, L.EXTRA)) && this.extraScore(code, false) >= 100;
  }

  private numberAvailable(code: number) {
    return this.stock(code, true) || this.has(code, this.gy);
  }

  private draglubionPair() {
    return Object.keys(NUMBERS).map(Number).filter(id => id !== C.draglubion && deckCard(id).race === DRAGON &&
      this.numberAvailable(id));
  }

  private numeronAttack() {
    const rankOnBoard = [...this.board, ...this.enemies].reduce((acc, c) => acc + xyzRank(c), 0);
    return 1000 * (1 + rankOnBoard + (this.has(C.draglubion, this.board) ? 0 : 8));
  }

  private numeronLine() {
    const origin = this.stock(C.numeron, true) ? L.EXTRA : L.GY;
    if (!this.canBattle || this.draglubionPair().length < 2 || !this.numberAvailable(C.numeron) ||
        !this.canSummon(deckCard(C.numeron, origin))) return { lethal: false, breakthrough: false };
    const attack = this.numeronAttack();
    const target = this.enemies.length === 1 ? this.enemies[0] : undefined;
    const damage = this.enemies.length === 0 ? attack : target && !this.reflect(target) ?
      this.projectedDamage({ ...deckCard(C.numeron), attack }, target) : 0;
    const lethal = !this.foeSpells.length && damage * (this.obs.halveDamage ? 0.5 : 1) >= this.state.lp[1];
    const breakthrough = !this.enemies.some(x => this.reflect(x)) && this.enemies.some(x =>
      attack > this.battlePower(x) && this.removal(x, 'destroy', false) >= 75 &&
      !this.board.some(y => this.battleTarget(this.battleStats(y), x) > 0) &&
      !this.levelBodies(8).some(y => this.battleTarget(y, x) > 0));
    return { lethal, breakthrough };
  }

  private battlePower(c: Card) {
    return !c.code ? 1850 : (c.position ?? P.ATTACK) & P.ATTACK ? atk(c) : c.defense ?? 0;
  }

  private projectedDamage(attacker: Card, defender?: Card) {
    if (!defender) return atk(attacker);
    if (!(defender.position === undefined || defender.position & P.ATTACK)) return 0;
    return Math.max(0, atk(attacker) - (defender.attack ?? (defender.code ? 0 : 1850)));
  }

  private reflect(c: Card) {
    // Some Mikanko only reflect while equipped. A conservative policy also
    // avoids blind probing if the Equip/target association is hidden.
    return faceUp(c) && !disabled(c) && (REFLECT_DAMAGE_MONSTERS.has(c.code) ||
      c.code === 80453041 || MIKANKO_REFLECT.has(c.code));
  }

  private battleTarget(attacker: Card, defender: Card) {
    if (this.reflect(defender)) return -Infinity;
    if (boss(attacker) && ((defender.position ?? P.ATTACK) & P.ATTACK) && atk(attacker) === atk(defender))
      return -Infinity;
    if (disabled(defender)) defender = { ...defender, status: (defender.status ?? 0) | 1 };
    const value = publicBattleAttackValue(attacker, defender, { cards: this.state.cards });
    return value > 0 ? value : -Infinity;
  }

  private forcedBattleTarget(defender: Card, attacker?: Card) {
    const reflecting = this.reflect(defender);
    const defensePosition = !!((defender.position ?? P.ATTACK) & (P.DEFENSE | 8));
    const power = !defender.code ? 1850 : defensePosition ? defender.defense ?? 0 : atk(defender);
    if (!attacker) return -(reflecting ? 10000 : 0) - power;
    const strength = atk(attacker);
    const damage = reflecting ? Math.max(strength, defensePosition ? 0 : power - strength) : Math.max(0, power - strength);
    const losesAttacker = !defensePosition && strength <= power;
    const destroysDefender = !reflecting && (strength > power || !defensePosition && strength === power);
    return -Number(damage >= this.state.lp[0]) * 100000 - damage -
      (losesAttacker ? this.spend(attacker) * 2 : 0) +
      (destroysDefender ? Math.max(25, this.removal(defender, 'destroy', false)) : 0) -
      Number(reflecting) * 25;
  }

  private forcedAttackScore(attacker: Card) {
    return this.enemies.length ? Math.max(...this.enemies.map(c => this.forcedBattleTarget(c, attacker))) : atk(attacker);
  }

  private battleScore(c: Card, foes = this.enemies, direct = c.direct ?? false) {
    if (c.code === C.vanisher && this.obs.vanisherTurn === this.state.turn) return -Infinity;
    if (c.code === C.thrasher && this.board.some(x => !sameSlot(c, x))) return -Infinity;
    if (this.obs.locks & Lock.NoSpecial && this.obs.draglubionTarget &&
      (!this.obs.battleOnly || this.obs.battleOnly.sequence !== c.sequence || this.obs.draglubionTarget !== c.code)) return -Infinity;
    if (this.obs.declinedAttacks.has(slotKey(c))) return -Infinity;
    const directAllowed = !this.obs.noDirectSlots.has(slotKey(c)) &&
      (!this.obs.noDirectExcept || this.obs.noDirectExcept === c.code);
    const attacker = this.battleStats(c);
    if ((!foes.length || direct) && directAllowed) {
      const damage = this.battleDamage(c);
      if (damage > 0) return (damage >= this.state.lp[1] ? 700 : direct ? 105 : 60) + damage / 100;
    }
    return Math.max(-Infinity, ...foes.map(x => {
      const value = this.battleTarget(attacker, x);
      if (value <= 0 || !Number.isFinite(value)) return -Infinity;
      const damage = this.battleDamage(c, x);
      return damage >= this.state.lp[1] ? 700 + damage / 100 : 82 + value / 4 - atk(attacker) / 1800;
    }));
  }

  private afterglowReady(c: Card) {
    return !disabled(c) && this.graveOpen && c.overlays?.includes(C.afterglow) &&
      !this.obs.used.has(`${C.afterglow}:1`) && (this.stock(C.photon) || this.has(C.photon));
  }

  private battleDamage(c: Card, defender?: Card) {
    const power = this.battleStats(c);
    const half = c.code === C.prime && !disabled(c) && !c.overlays?.includes(C.photon) && !this.afterglowReady(c);
    return Math.floor(this.projectedDamage(power, defender) / (half ? 2 : 1) / (this.obs.halveDamage ? 2 : 1));
  }

  private battleStats(c: Card) {
    return c.code === C.prime && !disabled(c) && c.overlays?.length ? { ...c, attack: this.primeAttack(c) } : c;
  }

  private primeAttack(c: Card) {
    const rankSum = [...this.board, ...this.enemies].reduce((sum, x) => sum + xyzRank(x), 0);
    const doubles = this.afterglowReady(c);
    return (atk(c) + 200 * rankSum) * (doubles ? 2 : 1);
  }

  private lethalOnBoard() {
    if (!this.canBattle || this.foeSpells.length) return false;
    const attackers = this.board.filter(c => faceUp(c) && ((c.position ?? P.ATTACK) & P.ATTACK) &&
      Number.isFinite(this.battleScore(c)));
    if (this.enemies.length) return this.enemies.length === 1 && attackers.some(c =>
      Number.isFinite(this.battleTarget(this.battleStats(c), this.enemies[0])) && this.battleDamage(c, this.enemies[0]) >= this.state.lp[1]);
    return attackers.reduce((sum, c) => sum + this.battleDamage(c), 0) >= this.state.lp[1];
  }

  private upgradeBases(code: number) {
    return this.board.filter(c => faceUp(c) && this.canOverlay(code, c));
  }

  private canOverlay(code: number, c: Card) {
    switch (code) {
      case C.c62: return c.code === C.prime;
      case C.shining38: return c.code === C.hopeHarbinger;
      case C.draco: return c.code === C.f0;
      case C.cipherBlade: return xyzRank(c) === 8 && galaxyEyes(boardName(c));
      case C.armor: return c.code !== C.armor && hasType(c, XYZ) && galaxyEyes(boardName(c)) && c.code !== C.cipherBlade;
      case C.cipherX: return oneOf(boardName(c), [C.cipher, C.cipherBlade]);
      case C.roar: return xyzRank(c) === 8;
      case C.zeus: return hasType(c, XYZ) && c.code !== C.cipherBlade;
      default: return false;
    }
  }

  private mayUpgrade(code: number, c: Card) {
    if (code === C.zeus) return this.state.phase === MP2 && !!c.overlays?.length &&
      zeusGain(this.state.cards, c, x => this.spend(x) / 2) >= (boss(c) && !disabled(c) ? 115 : 60);
    if (!boss(c) || disabled(c)) return true;
    if (this.upgradeBases(code).some(x => !boss(x) || disabled(x))) return false;
    if (code === C.c62 || code === C.draco) return true;
    if (code === C.shining38) return this.canBattle && this.foeSpells.length > 0;
    if (code === C.roar && c.code === C.gold) return !this.tachyonReady() &&
      !this.stock(C.tachyon, true) && this.stock(C.photon) && this.canBattle;
    return this.canBattle && oneOf(code, [C.armor, C.cipherBlade]) &&
      this.foes.some(c => this.reflect(c) || this.removal(c) >= 90) &&
      !oneOf(c.code, [C.numeron, C.c107, C.c62, C.draco]);
  }

  private futureMaterial(c: Card) {
    if (!faceUp(c) || !xyzRank(c) || NUMBERS[c.code] || c.code === C.cipherBlade ||
      c.code === C.f0 || c.code === C.draco) return false;
    if (!boss(c) || disabled(c)) return true;
    if (c.code === C.gold) return (c.overlays?.length ?? 0) < 2 && !this.canGoldUpgrade();
    if (c.code === C.roar) return (c.overlays?.length ?? 0) < 3;
    return false;
  }

  private futureGroup(size: number) {
    const materials = this.board.filter(c => this.futureMaterial(c));
    return materials.some(c => materials.filter(x => xyzRank(x) === xyzRank(c)).length >= size);
  }

  private extraScore(code: number, route = true): number {
    const bases = this.upgradeBases(code);
    if (route && bases.length && !bases.some(c => this.mayUpgrade(code, c))) return -Infinity;
    const attacking = this.canBattle;
    const r8 = this.levelBodies(8);
    const attackable = this.enemies.filter(c => !this.reflect(c));
    const boardNeedsRemoval = this.enemies.length > 0 || this.foeSpells.length > 0;
    const liveTachyon = this.tachyonReady() && !this.has(C.tachyon, this.board.filter(disabled));
    const wantsCounter = (this.hasTransmigration() || this.stock(C.transmigration)) && !liveTachyon;
    const r8Ready = r8.length >= 2;
    switch (code) {
      case C.gold:
        if (!attacking && !this.has(code, this.board)) {
          if (wantsCounter && !this.hasTransmigration() && this.r8Exists(C.tachyon) && !this.obs.drawLocked) return 229;
          if (!this.r8Exists(C.lord) && this.r8Exists(C.hopeHarbinger) &&
            !this.has(C.hopeHarbinger, this.board) && !this.obs.drawLocked) return 211;
        }
        return wantsCounter && this.stock(C.tachyon, true) ? 205 : this.has(code, this.board) ? 104 : 158;
      case C.lord: return this.has(code, this.board.filter(c => !disabled(c))) ? 78 : !attacking ? 202 : 155;
      case C.hopeHarbinger:
        return this.has(code, this.board.filter(c => !disabled(c))) ? 76 : !attacking ?
          this.stock(C.lord, true) && this.r8Exists(C.lord) ? 192 : 218 : 156;
      case C.tachyon:
        if (wantsCounter && this.hasTransmigration()) return !attacking ? 239 : 205;
        if (wantsCounter && this.has(C.tachyonPrimal) && !this.obs.drawLocked) return !attacking ? 221 : 190;
        return attacking && this.enemies.some(c => faceUp(c) && !disabled(c)) ? 179 : 138;
      case C.draglubion: {
        if (this.draglubionPair().length < 2) return route ? -Infinity : 109;
        const line = this.numeronLine();
        if (line.lethal) return 271;
        if (line.breakthrough) return 171;
        return 103;
      }
      case C.prime: {
        const glow = r8.some(c => c.code === C.afterglow) && (this.stock(C.photon) || this.has(C.photon));
        const photonReady = r8.some(c => c.code === C.photon);
        if (attacking && glow && !this.enemies.some(c => this.reflect(c))) return 259;
        if (attacking && (glow || photonReady || this.r8Exists(C.c62))) return 194;
        return 111;
      }
      case C.c62: {
        const prime = bases.find(c => c.code === C.prime);
        if (route && !prime && (r8.filter(c => c.attribute === LIGHT).length < 3 || !attacking)) return -Infinity;
        if (prime?.overlays?.includes(C.afterglow) && this.canBattle && this.enemies.length === 0) {
          // No.62 can trigger Afterglow on a direct attack. CNo.62 can
          // trigger it only at the start of battle, but needs a useful window.
          return 151;
        }
        return attacking ? 222 + Math.min(3, this.enemies.length) * 8 : 99;
      }
      case C.c107: return attacking && boardNeedsRemoval ? 224 : wantsCounter ? 183 : 122;
      case C.shining38: return this.foeSpells.length ? 245 :
        this.canBattle && this.enemies.length && this.state.lp[1] <= 1700 ? 210 : -Infinity;
      case C.cipher: return attacking && attackable.some(faceUp) || attacking && this.enemies.some(faceUp) ? 235 : 94;
      case C.armor: return this.foes.some(faceUp) ? 229 : attacking && !this.enemies.length ? 140 : 84;
      case C.cipherBlade: return boardNeedsRemoval ? 236 : -Infinity;
      case C.cipherX: return attacking && !boardNeedsRemoval ? 159 : bases.length && !boss(bases[0]) ? 165 : 86;
      case C.roar:
        if (bases.some(base => this.mayUpgrade(code, base) &&
            this.roarNegation({ ...base, code }, base) >= 65 &&
            ((base.overlays?.length ?? 0) >= 2 || this.monsterOnDeck(x => photon(x.code)) && (base.overlays?.length ?? 0) >= 1))) return 251;
        return this.stock(C.photon) && (attacking || !r8Ready && bases.length > 0) ?
          (attacking && this.stock(C.orbital7) ? 191 : 155) : 94;
      case C.galaxyPhoton: return this.has(code, this.board) ? this.stock(C.f0, true) ? 174 : 88 : 200;
      case C.f0: return this.stock(C.draco, true) && this.futureGroup(2) ? 224 : -Infinity;
      case C.draco: return bases.length || this.futureGroup(3) ? 249 : -Infinity;
      case C.seals:
        return !attacking && !r8Ready && !this.has(code, this.board) ? 171 : 86;
      case C.solflare: {
        const recovery = this.gy.some(c => hasType(c, MONSTER) && (photon(c.code) || galaxy(c.code)));
        const ammo = this.has(C.photon) || this.hand.some(c => photon(c.code) &&
          this.hand.some(x => !sameSlot(c, x) && galaxy(x.code)));
        return !r8Ready && (recovery || ammo) && !this.has(code, this.board) ? 167 : 92;
      }
      case C.satellite: return !r8Ready && this.swordAvailable() &&
        this.stock(C.seventhSword) && !this.has(code, this.board) ? 158 : 78;
      case C.protostar: return this.foes.length ? 214 : 76;
      case C.zeus: return this.state.phase === MP2 && boardNeedsRemoval && (this.seenXyzAttack() || bases.length > 0) ? 206 : 82;
      case C.masquerade: return attacking && this.enemies.length > 0 && this.levelBodies(4).length >= 3 ? 154 : 59;
      case C.starSeraph: return attacking && attackable.some(faceUp) ? 162 : 62;
      case C.c103: return this.enemies.some(c => faceUp(c) && c.attack !== c.baseAttack) ? 169 : 64;
      case C.numeron: return attacking && this.board.some(c => xyzRank(c) >= 8) ? 184 : 57;
      default: return -Infinity;
    }
  }

  private seenXyzAttack() {
    return this.obs.seenXyzBattle || !!this.obs.attacker && hasType(this.obs.attacker, XYZ);
  }

  private liveEnemy() {
    return this.enemyEffect && !publicFieldEffectAlreadyNegated(this.enemyEffect, this.state.cards) &&
      !publicProtocolProtection(this.enemyEffect, this.context()) ? this.enemyEffect : undefined;
  }

  private context() {
    return { cards: this.state.cards, chains: this.chains, turnPlayer: this.state.turnPlayer,
      phase: this.state.phase, lp: this.state.lp };
  }

  private threat() {
    const enemy = this.liveEnemy();
    return enemy ? assessPublicEffect(enemy, this.context()).priority : 0;
  }

  private chainType(effect: PublicEffect) {
    const actual = this.state.cards.find(c => c.controller === effect.owner && c.code === effect.card &&
      c.location === effect.location && c.sequence === effect.sequence) ??
      this.state.cards.find(c => c.controller === effect.owner && c.code === effect.card);
    return actual?.type ?? PRINTED[effect.card]?.[0] ?? (effect.location === L.SZ ? 0 : MONSTER);
  }

  private lordSearch() {
    // Preserve the chain window for the monster negate when both are offered.
    // Search in a neutral window and use a spare search on the opponent's end phase.
    if (this.ownTurn || this.top?.owner === 0 || this.enemyEffect) return -Infinity;
    if (!this.obs.drawLocked && (this.state.phase === END || this.foes.length > 0)) return 156;
    return this.state.phase === END ? 130 : -Infinity;
  }

  private halfDamageBenefit() {
    const c = this.obs.attacker;
    if (!c || c.controller === 0) return false;
    const defender = this.board.find(c => this.obs.defender && sameSlot(c, this.obs.defender));
    return atk(c) - (defender ? ((defender.position ?? 0) & P.ATTACK ? atk(defender) : 0) : 0)
      >= this.state.lp[0];
  }

  private attacksImmediatelyThreaten() {
    return this.halfDamageBenefit() || this.enemies.reduce((sum, c) => sum + atk(c), 0) >= this.state.lp[0] ||
      this.obs.defender !== undefined && this.board.some(c => boss(c) && sameSlot(c, this.obs.defender!));
  }

  private graveInterrupt() {
    const enemy = this.liveEnemy();
    return this.foeGrave.some(c => this.graveThreat(c) >= 78 || enemy?.card === c.code ||
      enemy !== undefined && publicEffectMovesFromGrave(enemy) && this.graveThreat(c) >= 55);
  }

  private hasDropletCost(droplet: Card) {
    return [...this.hand, ...this.board, ...this.backrow].some(c => !sameSlot(c, droplet) &&
      Number.isFinite(this.material(c, C.droplet)));
  }

  private prayersCanSummon() {
    return this.board.filter(c => c.sequence < 5).length < 5 && [...this.hand, ...this.gy].some(c =>
      TRIBUTE_TRIGGERS.has(c.code) && this.canSummon(c, this.obs.locks, false));
  }

  private prayersCanSearch() {
    return !this.obs.drawLocked && this.monsterOnDeck(c => TRIBUTE_TRIGGERS.has(c.code));
  }

  private prayersTributes() {
    return [...this.hand, ...this.board].filter(c => c.race === REPTILE &&
      Number.isFinite(this.material(c, C.prayers)));
  }

  private liveInterruption(c: Card) {
    if (!faceUp(c) || disabled(c)) return false;
    const used = (index: number) => this.obs.used.has(`${c.code}:${index}`);
    const materials = c.overlays?.length ?? Number(boss(c));
    switch (c.code) {
      case C.lord: case C.draco: return materials > 0 && !used(0);
      case C.hopeHarbinger: return !used(0);
      case C.tachyon: return this.hasTransmigration();
      case C.c107: return this.hasTransmigration() || this.ownTurn && !used(0) &&
        this.foes.some(x => faceUp(x) && !disabled(x));
      case C.seals: return !used(0);
      case C.solflare: return !used(1) && (this.has(C.photon) ||
        this.hand.some(x => photon(x.code) && this.hand.some(y => !sameSlot(x, y) && galaxy(y.code))));
      case C.roar: return materials >= 3 && this.board.some(x => !sameSlot(x, c) && hasType(x, XYZ));
      case C.murakumo: return !used(1) && this.opponentHand() === 0;
      default: return false;
    }
  }

  private opponentHand() {
    return this.state.counts?.[1]?.hand ?? this.state.cards.filter(x => x.controller === 1 && x.location === L.HAND).length;
  }

  private murakumoValue(summoning: boolean) {
    const hand = this.opponentHand();
    const wipe = summoning && !this.obs.used.has(`${C.murakumo}:0`) ?
      this.enemies.reduce((sum, x) => sum + Math.max(0, this.removal(x, 'destroy', false)), 0) : 0;
    if (summoning) return wipe + (this.obs.used.has(`${C.murakumo}:1`) ? 0 : hand === 0 ? 108 : hand === 1 ? 54 : 15);
    const followup = this.board.some(x => x.code !== C.murakumo && this.liveInterruption(x));
    return (hand === 0 ? 72 : hand === 1 ? 44 + Number(followup) * 22 : 6) + this.threat();
  }

  private roarTribute(c: Card, roar: Card, replaced?: Card) {
    if (c.controller !== 0 || c.location !== L.MZ || !hasType(c, XYZ) || !faceUp(c) ||
        sameSlot(c, roar) || replaced && sameSlot(c, replaced)) return -Infinity;
    return 110 - this.spend(c) / 3 - (this.liveInterruption(c) ? 125 : 0);
  }

  private roarNegation(roar: Card, replaced?: Card) {
    const ownMain = this.ownTurn && (this.state.phase === MP1 || this.state.phase === MP2);
    const enemy = this.liveEnemy();
    const tribute = ordered(this.board, x => this.roarTribute(x, roar, replaced))[0];
    if (!tribute || tribute.score <= 0) return -Infinity;
    const gain = this.foes.filter(x => faceUp(x) && !disabled(x)).reduce((sum, x) => {
      const responding = enemy?.card === x.code && enemy.location === x.location && enemy.sequence === x.sequence;
      const lock = ownMain && (oneOf(x.code, [82732705, 58921041, 53334471, 24207889, 61740673, 23516703, 90846359]) || this.reflect(x));
      const continuous = x.location === L.SZ && hasType(x, 0x20000 | 0x80000);
      return sum + (lock ? 150 : responding ? this.threat() + 36 : x.location === L.MZ || continuous ?
        Math.min(70, Math.max(0, this.removal(x, 'send', false)) / 2) : 0);
    }, 0);
    const loss = this.board.filter(x => !sameSlot(x, roar) && !sameSlot(x, tribute.item) &&
      (!replaced || !sameSlot(x, replaced)) && this.liveInterruption(x)).length * 105;
    return gain - loss - (110 - tribute.score);
  }

  private unblockedSpell(c: Card) {
    if (c.location === L.SZ) return !this.obs.impermColumns.has(c.sequence);
    if (c.location !== L.HAND || !hasType(c, SPELL | TRAP) || hasType(c, 0x80000)) return true;
    return [0, 1, 2, 3, 4].some(seq => !this.obs.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq));
  }

  private taxScore(score: number, cost: number, payoff = false) {
    if (score <= 0 || !cost || !this.ownTurn) return score;
    if (this.lethalOnBoard()) return -Infinity;
    if (payoff && this.numeronLine().lethal) return score;
    const budget = this.obs.drawTaxes.has(23434538) ? 3 : 2;
    if (this.board.some(c => this.liveInterruption(c)) || this.obs.taxDraws + cost > budget ||
        !payoff && this.obs.taxDraws + cost >= budget) return -Infinity;
    return score - cost * (payoff ? 24 : 53) - this.obs.taxDraws * 19;
  }

  private effectTax(c: Card, desc: number) {
    if (!this.obs.drawTaxes.size || this.obs.drawLocked) return 0;
    const index = effectIndex(c.code, desc);
    const cost = (...origins: number[]) => this.obs.drawCost(origins);
    switch (c.code) {
      case C.schwarz: case C.gamma: return cost(L.HAND) + cost(L.DECK);
      case C.delta: return cost(this.has(C.delta) ? L.HAND : L.DECK);
      case C.galaxyWar: return c.location === L.HAND ? cost(L.HAND) : 0;
      case C.galaxyTrance: return cost(L.DECK, L.GY);
      case C.summoner: return index === 1 ? 0 : cost(L.GY);
      case C.magnamhut: return c.location === L.HAND ? cost(L.HAND) : 0;
      case C.bulge: return c.location === L.MZ ? 0 : cost(c.location);
      case C.soldier: case C.jumper: case C.afterglow: case C.tachyonPrimal:
        return c.location === L.HAND && index <= 0 ? cost(L.HAND) : 0;
      case C.orbital7: case C.emperor: return c.location === L.GY ? cost(L.GY) : 0;
      case C.cloudcage: return c.location === L.HAND ? cost(L.HAND) : index === 2 || c.location === L.GY ? 0 :
        Math.min(this.stock(C.tachyonPrimal) ? cost(L.DECK) : Infinity, this.has(C.tachyonPrimal, this.gy) ? cost(L.GY) : Infinity);
      case C.expedition: return cost(L.DECK);
      case C.habakiri: return c.location === L.HAND && index !== 2 ? cost(L.DECK) : 0;
      case C.prayers: return this.prayersCanSearch() ? 0 : Math.min(...[...this.hand, ...this.gy]
        .filter(x => TRIBUTE_TRIGGERS.has(x.code) && this.canSummon(x, this.obs.locks, false)).map(x => cost(x.location)));
      case C.gold: return index === 1 ? cost(L.EXTRA) : 0;
      case C.draglubion: return cost(this.stock(C.numeron, true) ? L.EXTRA : L.GY);
      case C.futsu: return index === 0 && c.location === L.MZ ? cost(L.GY) : 0;
      case C.ritual: case C.mirror: return c.location !== L.GY ? cost(L.HAND) : 0;
    }
    const entry = sharedCounterRegistry.effects.find(e => e.card === c.code &&
      (!e.locations || e.locations.includes(c.location)) && (e.descriptions ? e.descriptions.includes(desc) :
        e.effect === index || e.descriptionZero && desc === 0));
    const origins = entry?.tags.flatMap(tag => {
      switch (tag) {
        case 'hand_special': return [L.HAND];
        case 'deck_special': return [L.DECK];
        case 'extra_special': return [L.EXTRA];
        case 'grave_special': return [L.GY];
        case 'banished_special': return [L.BANISHED];
        case 'token_special': return [0];
        default: return [];
      }
    }) ?? [];
    return cost(...origins);
  }

  private ritualMaterialScore(target: Card, source: number) {
    const handMode = source === C.ritual && target.location === L.HAND;
    const pool = [...this.hand, ...this.board].filter(c => c.race === REPTILE && level(c) > 0 &&
      !sameSlot(c, target));
    if (handMode) {
      const listed = this.own.filter(c => c.location === L.DECK && c.code > 0);
      const deck = listed.length ? listed : this.deck.main.filter(id => this.stock(id)).map(id => deckCard(id));
      pool.push(...deck.filter(c => c.race === REPTILE && level(c) > 0));
    }
    const ranked = ordered(pool, c => this.material(c, source)).filter(x => Number.isFinite(x.score));
    const targetLevel = level(target);
    const exact = source === C.ritual;
    let best = -Infinity;
    // The native card offer still decides legality. This estimate keeps
    // commitments that can be paid without spending an established terminal.
    for (let count = 1; count <= Math.min(handMode ? 2 : 4, ranked.length); count++) {
      groups(ranked, count, group => {
        const total = group.reduce((n, x) => n + level(x.item), 0);
        if (exact ? total !== targetLevel : total < targetLevel) return;
        best = Math.max(best, group.reduce((sum, x) => sum + x.score, 0) / count - count * 10);
      });
    }
    return best;
  }

  private ritualChoiceScore(c: Card, source: number) {
    if (!this.canSummon(c, this.obs.locks, false)) return -Infinity;
    const materials = this.ritualMaterialScore(c, source);
    const valuable = c.code === C.murakumo ? 160 : c.code === C.futsu ?
      140 + Number(this.gy.some(x => x.race === REPTILE && x.code !== C.futsu)) * 15 : 110;
    return valuable - Number(this.has(c.code, this.board)) * 75 +
      (Number.isFinite(materials) ? 130 + materials / 4 : 0);
  }

  private canStartRitual(source: number) {
    const candidates = [...this.hand, ...(source === C.mirror ? this.gy : this.deck.main
      .filter(id => RITUALS.has(id) && this.stock(id)).map(id => deckCard(id)))];
    return candidates.some(c => RITUALS.has(c.code) && this.canSummon(c, this.obs.locks, false) &&
      Number.isFinite(this.ritualMaterialScore(c, source)));
  }

  private effectScore(c: Card, desc: number) {
    if (!this.unblockedSpell(c)) return -Infinity;
    const score = this.effectValue(c, desc);
    if (score <= 0) return score;
    const payoff = c.code === C.draglubion && this.numeronLine().lethal ||
      c.code === C.gold && effectIndex(c.code, desc) === 1 || c.code === C.seventhSword;
    return this.taxScore(score, this.effectTax(c, desc), payoff);
  }

  private effectValue(c: Card, desc: number) {
    const code = c.code;
    const index = effectIndex(code, desc);
    const enemy = this.liveEnemy();
    const enemyMonster = enemy && this.chainType(enemy) & MONSTER;
    const enemyField = enemy && oneOf(enemy.location, [L.MZ, L.SZ]);
    const threat = this.threat();
    const ownMain = this.ownTurn && (this.state.phase === MP1 || this.state.phase === MP2);
    const activeFoes = this.enemies.filter(x => faceUp(x) && !disabled(x));
    const openZones = this.board.filter(x => x.sequence < 5).length < 5;
    const canBody = this.canSummon(c, this.obs.locks, false);
    const graveTarget = this.gy.some(x => hasType(x, MONSTER) && this.canSummon(x, this.obs.locks, false));
    if (disabled(c) && field(c) || this.obs.named.active(code, this.state.turn) && hasType(c, MONSTER)) return -Infinity;
    if (!this.lockFits(code, index, c.location)) return -Infinity;
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.enemies.some(faceUp), hasFoeAnyCard: this.foes.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guarded === false) return -Infinity;
    switch (code) {
      case C.ash: return enemy && (isDrawTax(enemy.card) || threat >= 35) ? 193 + threat / 12 : -Infinity;
      case C.veiler:
      case C.imperm: {
        const target = activeFoes.find(x => x.code === enemy?.card && x.sequence === enemy.sequence);
        if (enemy?.location === L.MZ && target && publicMonsterTargetable(target, this.context()) && threat >= 35 &&
          (code === C.imperm || !this.ownTurn && this.state.phase === MP1 || !this.ownTurn && this.state.phase === MP2))
          return 211 + threat / 12;
        return code === C.imperm && ownMain && !this.top && activeFoes.some(x => publicNegationTargetValue(x, this.context()) >= 85) ?
          234 : -Infinity;
      }
      case C.ogre:
        return enemyField && this.foes.some(x => x.code === enemy.card && x.sequence === enemy.sequence &&
          faceUp(x) && this.removal(x) >= 68) ? 201 : -Infinity;
      case C.fuwalos:
      case C.purulia:
      case DRAW_HAND_TRAPS.nyalus: {
        const frame: UtilityFrame = { ...this.context(), used: this.obs.used, turn: this.state.turn, lp: [...this.state.lp] };
        return this.top?.owner !== 0 ? drawHandTrapScore(c, frame, { drawLocked: this.obs.drawLocked,
          ownDrawTaxActive: false, opponentDrawTaxActive: this.obs.drawTaxes.size > 0, canContinueWithoutSearch: false }) ?? -Infinity : -Infinity;
      }
      case C.droll: return !this.ownTurn && !this.obs.drawLocked && this.state.phase !== END ? 190 : -Infinity;
      case C.shifter:
        return !this.ownTurn && this.graveOpen && this.gy.length === 0 &&
          !this.hand.some(x => oneOf(x.code, [C.photonHundred, C.orbital7, C.jumper, C.prayers, C.habakiri])) ? 175 : -Infinity;
      case C.gamma: return enemyMonster && !this.board.length && canBody &&
        !publicActivationNegationProtected(enemy, this.context()) ? 239 : -Infinity;
      case C.called:
        return enemyMonster && this.foeGrave.some(x => x.code === enemy.card) ? 247 :
          this.graveInterrupt() && (enemy && (enemy.location === L.GY || publicEffectMovesFromGrave(enemy)) ||
          this.state.phase === END && !this.ownTurn) ? 185 : -Infinity;
      case C.magnamhut:
        if (c.location === L.MZ || this.state.phase === END && this.obs.hintedCode === C.magnamhut) return 177;
        return canBody && openZones && (this.graveInterrupt() || ownMain && this.foeGrave.some(x => this.graveThreat(x) > 0) ||
          !this.ownTurn && this.state.phase === END && this.foeGrave.some(x => x.attribute === LIGHT || x.attribute === DARK)) ? 199 : -Infinity;
      case C.droplet: {
        const target = activeFoes.find(x => x.code === enemy?.card && x.sequence === enemy.sequence);
        return this.hasDropletCost(c) && this.graveOpen && (enemy?.location === L.MZ && target && threat >= 35 ||
          ownMain && !this.top && activeFoes.some(x => this.reflect(x) || publicNegationTargetValue(x, { ...this.context(), targeted: false }) >= 70))
          ? 254 : -Infinity;
      }
      case C.differentGround:
        return !this.ownTurn && this.graveOpen && enemy && (enemy.location === L.GY || publicEffectMovesFromGrave(enemy) ||
          threat >= 80 && this.obs.foeSpecials >= 1) ? 198 : -Infinity;
      case C.fissure:
        return ownMain && !this.has(C.photonHundred) && !this.has(C.habakiri) && !this.has(C.orbital7) ? 130 : -Infinity;
      case C.raigeki:
        return ownMain && this.enemies.some(x => this.reflect(x) || this.removal(x, 'destroy', false) > 0) ? 300 : -Infinity;
      case HARPIE_DUSTER:
        return ownMain && this.foeSpells.length ? 303 + this.foeSpells.length : -Infinity;
      case C.lightningStorm:
        return ownMain && (this.foeSpells.length || this.enemies.some(x => (x.position ?? 0) & P.ATTACK)) ? 292 : -Infinity;
      case C.slayer:
        return ownMain && !this.top && this.foes.some(x => faceUp(x) && this.removal(x, 'return') > 0) &&
          (this.hand.length >= 2 || this.deck.extra.length >= 6) ? 310 : -Infinity;
      case C.thrust:
        return ownMain && !this.obs.drawLocked && this.deck.main.some(id => this.stock(id) && this.thrustTarget(id)) ?
          this.enemies.length ? 274 : 165 : -Infinity;
      case C.talents:
        return ownMain && (this.enemies.length || !this.obs.drawLocked || (this.state.counts?.[1]?.hand ?? 1) > 0) ? 267 : -Infinity;
      case C.cunningPot:
        return ownMain && !this.obs.drawLocked && this.foes.length ? 198 + this.foes.length : -Infinity;

      case C.schwarz:
        return ownMain && canBody && openZones && (this.board.length === 0 || this.enemies.some(x => faceUp(x) && atk(x) >= 2000)) ?
          (this.has(C.habakiri) && this.habakiriAvailable() && this.enemies.some(x => atk(x) >= 2000) ? 221 : 261) : -Infinity;
      case C.seventhTachyon:
        return ownMain && !this.obs.drawLocked && this.hand.length >= 1 && this.bestReveal() ?
          (this.board.length === 0 && !this.has(C.schwarz) && this.r8Exists(C.tachyon) &&
            this.canSummon(deckCard(C.schwarz), this.obs.locks, false) && this.stock(C.schwarz) ? 263 :
            this.hand.some(x => x.code !== code && STARTERS.has(x.code)) ? 219 : 260) : -Infinity;
      case C.seventhAscension:
        if (c.location === L.GY || index === 1) return ownMain && this.graveOpen && this.has(C.seventhSword) &&
          this.swordAvailable() && this.r8Exists(C.c107) && this.enemies.some(x => hasType(x, EXTRA_TYPES)) ? 268 : -Infinity;
        if (!ownMain) return -Infinity;
        if (!this.obs.drawLocked && this.stock(C.seventhTachyon) && this.bestReveal()) return 256;
        return this.stock(C.seventhSword) && this.swordAvailable() ? 217 : -Infinity;
      case C.seventhSword:
        return this.ownTurn && this.swordAvailable() && this.r8Exists(C.c107) ? 282 : -Infinity;
      case C.smallWorld: return ownMain && !this.obs.drawLocked && this.hand.some(x => this.smallWorldPath(x.code) - this.spend(x) > 75) ? 216 : -Infinity;
      case C.photonHundred: {
        const extraStrip = c.location === L.SZ && (index > 0 || faceUp(c));
        return extraStrip ? 230 : ownMain && this.graveOpen &&
          this.monsterOnDeck(x => (photon(x.code) || galaxy(x.code)) && this.dump(x) >= 75) ? 252 : -Infinity;
      }
      case C.seyfert:
        if (c.location === L.GY) return !this.obs.drawLocked && this.gy.some(x => x.race === DRAGON && level(x) === 8) ? 190 : -Infinity;
        return ownMain && this.graveOpen && !this.obs.drawLocked &&
          (this.stock(C.cloudcage) || this.hand.some(x => x.race === DRAGON && level(x) === 8)) ? 219 : -Infinity;
      case C.ascensionDragon:
        if (c.location === L.HAND) {
          const safeBanish = this.stock(C.protostar, true) || this.deck.extra.some(id =>
            this.stock(id, true) && hasType(deckCard(id, L.EXTRA), FUSION) && level(deckCard(id, L.EXTRA)) === 8);
          return ownMain && canBody && openZones && safeBanish ? 232 : -Infinity;
        }
        if (index === 2) return this.attacksImmediatelyThreaten() ? 212 : -Infinity;
        return ownMain && this.foes.length > 0 && this.r8Exists(C.protostar) &&
          [...this.hand, ...this.board].filter(x => x.race === DRAGON && (!field(x) || !boss(x))).length >= 2 &&
          !this.lethalOnBoard() ? 204 : -Infinity;
      case C.protostar:
        return c.location === L.BANISHED || index === 1 ?
          this.board.some(x => x.race === DRAGON && level(x) === 4 && faceUp(x)) ? 206 : -Infinity :
          this.foes.length > 0 ? 213 : -Infinity;
      case C.orbital7:
        if (c.location === L.GY || index === 1) return canBody && openZones ? 230 : -Infinity;
        return ownMain && this.graveOpen && !this.obs.drawLocked &&
          this.monsterOnDeck(x => photon(x.code)) && this.monsterOnDeck(x => galaxy(x.code)) ? 245 : -Infinity;
      case C.soldier:
        if (c.location === L.HAND && index !== 1) return canBody && ownMain && this.graveOpen &&
          this.hand.some(x => x.attribute === LIGHT && x.code !== code) ? 225 : -Infinity;
        return !this.obs.drawLocked ? 212 : -Infinity;
      case C.delta:
        return openZones && this.canSummon(deckCard(code), this.obs.locks, false) &&
          (this.hand.filter(x => x.code === code).length > 0 || this.stock(code)) ? 229 : -Infinity;
      case C.galaxyWar:
        if (index === 1 || c.location === L.MZ) return ownMain && this.levelBodies(4).some(x =>
          !sameSlot(x, c) && x.attribute === LIGHT) && this.levelBodies(8).length < 2 &&
          this.deck.extra.some(id => fallbackRank(id) === 8 && this.r8Exists(id, this.obs.locks | Lock.LightSpecial)) &&
          !this.lethalOnBoard() ? 236 : -Infinity;
        return canBody && openZones ? 224 : -Infinity;
      case C.summoner:
        if (index === 1) return ownMain && this.levelBodies(4).length === 1 && this.r8Exists(C.galaxyPhoton) &&
          this.levelBodies(8).length < 2 && this.board.some(x => x.attribute === LIGHT && level(x) !== 4 && !boss(x)) ? 176 : -Infinity;
        return this.gy.some(x => x.code !== C.summoner && hasType(x, MONSTER) && (photon(x.code) || galaxy(x.code)) &&
          this.canSummon(x, this.obs.locks, false)) && openZones ? 223 : -Infinity;
      case C.vanisher: return !this.obs.drawLocked && this.stock(C.photon) ? 224 : -Infinity;
      case C.orbital:
        if (c.location === L.SZ || index === 1) return this.graveOpen && !this.obs.drawLocked ? 232 : -Infinity;
        return ownMain && this.board.some(x => !sameSlot(x, c) && (photon(x.code) || galaxy(x.code))) &&
          (c.location !== L.MZ || this.levelBodies(4).length < 2) ? 215 : -Infinity;
      case C.emperor:
        return c.location === L.GY && canBody && openZones &&
          [...this.board, ...this.gy].some(x => x.code !== code && (photon(x.code) || galaxy(x.code))) ? 223 : -Infinity;
      case C.jumper:
        return c.location === L.HAND ? !this.ownTurn && canBody && this.attacksImmediatelyThreaten() ? 197 : -Infinity :
          !this.obs.drawLocked ? 216 : -Infinity;
      case C.expedition:
        return ownMain && openZones && this.monsterOnDeck(x => level(x) >= 5 && (photon(x.code) || galaxy(x.code)) &&
          this.canSummon(x, this.obs.locks, false)) ? 225 : -Infinity;
      case C.galaxyTrance:
        return ownMain && this.state.lp[0] > 2000 && this.gy.some(x => photon(x.code) && level(x) > 0) ? 221 : -Infinity;
      case C.bulge:
        return canBody && (c.location !== L.MZ ? ownMain && openZones : ownMain && this.levelBodies(8).length < 2 &&
          this.board.filter(x => level(x) > 0 && faceUp(x) && !boss(x)).length >= 2 && !this.lethalOnBoard()) ? 220 : -Infinity;
      case C.afterglow:
        return c.location === L.HAND ? canBody && openZones && this.board.some(x => galaxyEyes(x.code)) ? 226 : -Infinity :
          (this.stock(C.photon) || this.has(C.photon)) &&
          (this.battle || openZones && this.canSummon(deckCard(C.photon), this.obs.locks, false) || this.board.some(x => hasType(x, XYZ))) ? 247 : -Infinity;
      case C.tachyonPrimal:
        if (index === 2) return this.obs.attacker?.controller === 0 ? 190 : -Infinity;
        if (c.location !== L.HAND || index === 1) return !this.obs.drawLocked ? 227 : -Infinity;
        return canBody && openZones && this.dragonXyz() && !this.battle &&
          (ownMain || !this.ownTurn && (!this.enemyEffect || this.state.phase === END)) ? 222 : -Infinity;
      case C.cloudcage:
        if (index === 2 || c.location === L.GY) return this.board.some(x => x.race === DRAGON && hasType(x, XYZ)) ? 193 : -Infinity;
        if (c.location === L.HAND) return canBody && openZones ? 225 : -Infinity;
        return this.stock(C.tachyonPrimal) || this.has(C.tachyonPrimal, this.gy) ? 231 : -Infinity;
      case C.photonRadiance:
        return (ownMain || !this.ownTurn && this.state.phase === MP1 || !this.ownTurn && this.state.phase === MP2) &&
          this.canSummon(deckCard(C.photon), this.obs.locks, false) && (this.stock(C.photon) || this.has(C.photon, this.gy)) &&
          (this.enemies.some(x => faceUp(x) && hasType(x, EXTRA_TYPES) && this.removal(x, 'banish', false) > 0) ||
            this.stock(C.photonHundred) && this.has(C.photonHundred, this.backrow) || this.has(C.afterglow) ||
            this.has(C.orbital7, this.gy)) ? 223 : -Infinity;
      case C.photon: {
        const other = this.obs.attacker?.controller === 0 ? this.enemies.find(x => this.obs.defender && sameSlot(x, this.obs.defender)) :
          this.obs.attacker?.controller === 1 ? this.obs.attacker : undefined;
        return this.battle && other && (this.reflect(other) || atk(other) >= atk(c) || !this.ownTurn &&
          this.attacksImmediatelyThreaten()) ? 211 : -Infinity;
      }

      case C.manju: return !this.obs.drawLocked && this.monsterOnDeck(x => RITUALS.has(x.code)) ? 216 :
        !this.obs.drawLocked && (this.stock(C.ritual) || this.stock(C.mirror)) ? 212 : -Infinity;
      case C.habakiri:
        return c.location === L.HAND && index !== 2 ? ownMain && this.habakiriAvailable() && openZones &&
          this.monsterOnDeck(x => TRIBUTE_TRIGGERS.has(x.code) && x.code !== code) ?
          (this.has(C.schwarz) && this.board.length === 0 && !this.enemies.some(x => faceUp(x) && atk(x) >= 2000) ? 231 : 250) : -Infinity :
          !this.obs.drawLocked ? 229 : -Infinity;
      case C.aramasa:
      case C.saji: return !this.obs.drawLocked ? 224 : -Infinity;
      case C.kusanagi: return [...this.gy, ...this.own.filter(x => x.location === L.BANISHED)].some(x => x.code !== code &&
        set(x.code, 0x1c3)) ? 218 : -Infinity;
      case C.murakumo:
        if (index === 1) return enemy && this.murakumoValue(false) >= 95 && !this.obs.chain.some(x => x.controller === 0 &&
          oneOf(x.code, [C.transmigration, C.draco, C.lord, C.hopeHarbinger]) && !x.resolved && !x.negated) ?
          166 + this.murakumoValue(false) / 2 : -Infinity;
        if (index === 2 || c.location === L.GY) return !this.obs.drawLocked ? 228 : -Infinity;
        return this.enemies.some(x => this.reflect(x) || this.removal(x, 'destroy', false) > 0) ? 270 : -Infinity;
      case C.futsu:
        if (index === 1 || c.location === L.GY) return !this.obs.drawLocked ? 223 : -Infinity;
        return openZones && graveTarget ? 230 : -Infinity;
      case C.prayers: {
        const search = this.prayersCanSearch();
        const summon = this.state.lp[0] > 800 && this.prayersCanSummon();
        if (!search && !summon) return -Infinity;
        if (ownMain && !this.top) return summon && this.prayersTributes().length ? 235 : 225;
        const hasDisruption = summon && [...this.gy, ...this.hand].some(x =>
          x.code === C.murakumo && !this.has(x.code, this.board) && this.murakumoValue(true) >= 100 ||
          x.code === C.futsu && !this.has(x.code, this.board) && this.foes.length > 0);
        return !this.ownTurn && this.top?.owner !== 0 &&
          (hasDisruption && (this.foes.length > 0 || this.state.phase === END || this.opponentHand() === 0) ||
            search && this.state.phase === END) ? 218 : -Infinity;
      }
      case C.ritual:
      case C.mirror:
        return c.location === L.GY ? 155 :
          ownMain && this.habakiriAvailableOrUsed() && this.canStartRitual(code) ? 234 : -Infinity;
      case C.records:
        return c.location === L.GY ? 182 : ownMain && !this.obs.drawLocked &&
          (this.stock(C.ritual) || this.has(C.ritual) || this.stock(C.mirror) || this.has(C.mirror)) ? 243 : -Infinity;

      case C.galaxyPhoton:
        if (index === 1) {
          const candidates = this.obs.latestSpecials.length ? this.board.filter(x =>
            this.obs.latestSpecials.some(y => sameSlot(x, y) && x.code === y.code)) : this.board;
          return this.ownTurn && candidates.some(x => this.levelChange(x, true) > 40) ? 217 : -Infinity;
        }
        return !this.obs.drawLocked || this.graveOpen ? 237 : -Infinity;
      case C.gold:
        return index === 1 ? this.canGoldUpgrade() ? 227 : -Infinity : !this.obs.drawLocked ? 241 : -Infinity;
      case C.lord:
        return index === 1 || index < 0 && !enemyMonster ? this.lordSearch() :
          enemyMonster && threat >= 30 ? 245 + threat / 14 : -Infinity;
      case C.hopeHarbinger:
        if (index === 1) {
          const power = (c.position ?? P.ATTACK) & P.DEFENSE ? c.defense ?? 0 : atk(c);
          return !this.ownTurn && this.obs.attacker?.controller === 1 && power > atk(this.obs.attacker) &&
            (!this.obs.defender || !sameSlot(c, this.obs.defender)) ? 211 : -Infinity;
        }
        if (index === 2) return this.board.some(x => hasType(x, XYZ)) ? 207 : -Infinity;
        return enemy?.location === L.SZ && (!(this.chainType(enemy) & TRAP)) && threat >= 27 ? 247 : -Infinity;
      case C.draco:
      case C.masquerade:
        if (code === C.masquerade && index === 1) return ownMain ? 101 : -Infinity;
        return enemyMonster && threat >= 28 && !publicActivationNegationProtected(enemy, this.context()) ? 250 : -Infinity;
      case C.transmigration: {
        if (c.location === L.HAND && !this.tachyonReady() || !this.board.some(x => faceUp(x) && galaxyEyes(boardName(x)))) return -Infinity;
        const useful = this.chains.filter(x => x.owner === 1 && !x.disabled &&
          !publicActivationNegationProtected(x, this.context()) && !publicFieldEffectAlreadyNegated(x, this.state.cards));
        return useful.length >= 2 || useful.length && this.top?.owner === 1 &&
          (threat >= 45 || this.canBattle || !enemyMonster) ? 278 + useful.length * 4 : -Infinity;
      }
      case C.seals:
        if (c.location !== L.MZ || index === 1) return openZones && !(this.obs.locks & Lock.NoSpecial) ? 230 : -Infinity;
        return !this.ownTurn && this.foes.some(x => faceUp(x) && this.removal(x, 'return', false) >= 60) &&
          (enemyField || this.obs.foeSpecials > 0 || this.state.phase === END) ? 203 : -Infinity;
      case C.solflare:
        if (index === 0) return !this.obs.drawLocked && this.gy.some(x => hasType(x, MONSTER) && (photon(x.code) || galaxy(x.code))) ? 210 : -Infinity;
        return !this.ownTurn && activeFoes.some(x => this.removal(x) >= 75) &&
          (this.has(C.photon) || this.hand.some(x => photon(x.code) &&
            this.hand.some(y => !sameSlot(x, y) && galaxy(y.code)))) ? 199 : -Infinity;
      case C.spiral:
        if (index === 0) return this.enemies.some(disabled) || this.foeSpells.some(disabled) ? 244 : -Infinity;
        if (index === 1) return this.gy.some(x => set(x.code, 0x1b4) && x.code !== code) ? 184 : -Infinity;
        return openZones && this.gy.some(x => NUMBERS[x.code] && x.race === DRAGON &&
          this.canSummon(x, this.obs.locks, false)) ? 213 : -Infinity;
      case C.eternal: {
        const ranks = this.board.filter(x => hasType(x, XYZ) && !boss(x)).map(xyzRank);
        return this.deck.extra.some(id => this.r8Exists(id) && (photon(id) || galaxy(id)) &&
          ranks.includes(fallbackRank(id) - 4)) && (this.ownTurn || this.foes.length > 0 || this.state.phase === END) ? 206 : -Infinity;
      }
      case C.draglubion: {
        if (!ownMain || this.draglubionPair().length < 2 || this.lethalOnBoard()) return -Infinity;
        const summon = this.draglubionPair().filter(x => this.canSummon(deckCard(x, this.stock(x, true) ? L.EXTRA : L.GY)));
        const line = this.numeronLine();
        if (line.lethal) return 285;
        if (line.breakthrough) return 169;
        return !this.canBattle && summon.some(x => x === C.hopeHarbinger && !this.has(x, this.board) ||
          x === C.tachyon && this.hasTransmigration() && !this.tachyonReady()) &&
          this.levelBodies(8).length < 2 && !this.has(C.tachyonPrimal) ? 153 : -Infinity;
      }
      case C.numeron:
        if (index === 1) return this.enemies.length > this.board.filter(boss).length &&
          this.enemies.some(x => this.removal(x, 'destroy', false) > 0) ? 231 : -Infinity;
        if (index === 2 || c.location === L.GY) return !this.ownTurn && !this.board.length &&
          !this.hand.length && !this.backrow.length && this.attacksImmediatelyThreaten() ? 224 : -Infinity;
        return ownMain && (atk(c) <= 0 || this.canBattle) ? 282 : -Infinity;
      case C.prime:
        if (index === 1 || c.location === L.GY || c.location === L.BANISHED) return 225;
        return this.battle && (!this.obs.attacker || this.obs.attacker.controller === 0 ||
          sameSlot(c, this.obs.defender ?? c) && atk(this.obs.attacker) >= atk(c)) ? 249 : -Infinity;
      case C.c62:
        return this.ownTurn && this.battle && (this.enemies.length >= 2 ||
          c.overlays?.includes(C.afterglow) && (this.stock(C.photon) || this.has(C.photon))) ? 251 : -Infinity;
      case C.tachyon: {
        if (!this.ownTurn || !this.battle) return -Infinity;
        const enemyNegated = this.enemies.filter(x => faceUp(x) && !disabled(x));
        if (!enemyNegated.length) return -Infinity;
        const ownOther = this.board.filter(x => faceUp(x) && !disabled(x) && !sameSlot(x, c));
        const ownLiveInterrupts = ownOther.filter(x => this.liveInterruption(x));
        if (!ownLiveInterrupts.length) {
          return enemyNegated.some(x => this.reflect(x) || x.baseAttack !== undefined && atk(x) !== x.baseAttack ||
            this.removal(x) >= 72) && ownOther.filter(boss).length <= 1 ? 233 : -Infinity;
        }
        const enemyGain = enemyNegated.reduce((sum, x) => {
          const neg = Math.max(0, publicNegationTargetValue(x, { ...this.context(), targeted: false }));
          const drop = x.baseAttack !== undefined && atk(x) > x.baseAttack ? Math.min(80, (atk(x) - x.baseAttack) / 25) : 0;
          return sum + Math.max(this.reflect(x) ? 140 : 0, neg + drop);
        }, 0);
        const ownLoss = ownLiveInterrupts.length * 135 +
          ownOther.filter(x => boss(x) && !this.liveInterruption(x)).length * 45;
        const readyAttackers = this.board.filter(x => faceUp(x) && ((x.position ?? P.ATTACK) & P.ATTACK) !== 0);
        const atkAfter = (x: Card) => sameSlot(x, c) ? atk(x) : (x.baseAttack ?? atk(x));
        const clearsReflectLethal = enemyNegated.some(x => this.reflect(x)) &&
          readyAttackers.length >= this.enemies.length &&
          this.enemies.every(e => {
            const stat = ((e.position ?? P.ATTACK) & P.ATTACK) !== 0 ? (e.baseAttack ?? atk(e)) : (e.defense ?? 0);
            return readyAttackers.some(a => atkAfter(a) > stat);
          }) &&
          readyAttackers.reduce((s, a) => s + atkAfter(a), 0) -
            this.enemies.reduce((s, e) => s + (((e.position ?? P.ATTACK) & P.ATTACK) !== 0 ? (e.baseAttack ?? atk(e)) : 0), 0) >= this.state.lp[1];
        return clearsReflectLethal || enemyGain - ownLoss >= 50 ? 233 : -Infinity;
      }
      case C.c107:
        if (index === 1) return ownMain && this.enemies.length >= 2 &&
          this.board.filter(x => !boss(x) && !sameSlot(x, c)).length >= 2 ? 205 : -Infinity;
        return ownMain && this.foes.some(x => faceUp(x) && !disabled(x)) &&
          (this.board.filter(x => boss(x) && !sameSlot(x, c)).length <= 1 || this.enemies.some(x => this.reflect(x))) ? 260 : -Infinity;
      case C.roar:
        if (index === 0) return this.stock(C.photon) || this.monsterOnDeck(x => photon(x.code)) ? 224 : -Infinity;
        return (c.overlays?.length ?? 3) >= 3 && (enemyField || ownMain) && this.roarNegation(c) >= 65 ?
          215 + this.roarNegation(c) / 5 : -Infinity;
      case C.cipher: return this.enemies.some(x => faceUp(x) && this.removal(x, 'return') > 0) ? 253 : -Infinity;
      case C.armor: return index === 1 ? 166 : this.foes.some(x => faceUp(x) && this.removal(x) > 0) ? 248 : -Infinity;
      case C.cipherBlade: return c.location === L.GY || index === 2 ? this.has(C.cipher, this.gy) ? 205 : -Infinity :
        this.foes.some(x => this.removal(x) > 0 && (!faceUp(x) || publicMonsterTargetable(x, this.context()))) ? 246 : -Infinity;
      case C.cipherX: return index === 2 ? this.gy.some(x => hasType(x, XYZ) && x.race === DRAGON && xyzRank(x) <= 9) ? 202 : -Infinity :
        !this.lethalOnBoard() && (this.board.filter(x => x.attribute === LIGHT && boss(x)).length > 0 || this.foes.length) ? 167 : -Infinity;
      case C.shining38:
        return index === 3 ? ownMain && this.enemies.length > 0 &&
          1500 + 200 * Math.max(0, (c.overlays?.length ?? 1) - 1) >= this.state.lp[1] ? 255 : -Infinity :
          this.foeSpells.length > 0 ? 249 : -Infinity;
      case C.c103: return activeFoes.some(x => x.attack !== x.baseAttack && this.removal(x, 'banish') > 0) ||
        c.location === L.GY && index === 1 ? 213 : -Infinity;
      case C.starSeraph: return activeFoes.some(x => publicMonsterTargetable(x, this.context())) ? 211 : -Infinity;
      case C.f0: return this.battle && this.enemies.some(x => !this.reflect(x)) ? 211 : -Infinity;
      case C.satellite:
        if (index === 1) return !this.ownTurn && this.state.phase === END &&
          this.swordAvailable() && this.stock(C.seventhSword) ? 243 : -Infinity;
        return this.battle && this.board.some(x => this.satelliteGain(x) > 0) ? 224 : -Infinity;
      case C.zeus: {
        if (zeusReload(desc)) return 193;
        const gain = zeusGain(this.state.cards, c, x => this.spend(x) / 2);
        return zeusWipe(c, this.chains, gain >= 60 && (!this.top || this.top.owner === 1)) ? 248 : -Infinity;
      }
      case C.kaiju: return this.ownTurn && this.enemies.length > 0 ? 245 : -Infinity;
      case C.turtle: return this.ownTurn && this.board.some(x => this.lethalBurn(x)) ? 301 : -Infinity;
      case C.lavaGolem:
      case C.driver:
      case C.thrasher: return -Infinity; // Rule summons, mandatory burn, or no effect activation.
      default: return -Infinity;
    }
  }

  private canGoldUpgrade() {
    return this.r8Exists(C.tachyon) && (!this.tachyonReady() &&
      (this.hasTransmigration() || this.stock(C.transmigration) && this.has(C.tachyonPrimal)) || this.canBattle) ||
      this.r8Exists(C.hopeHarbinger) && !this.has(C.hopeHarbinger, this.board) ||
      this.r8Exists(C.cipher) && this.canBattle && this.enemies.some(faceUp);
  }

  private satelliteGain(c: Card) {
    if (c.race !== DRAGON || c.attribute !== LIGHT || !NUMBERS[c.code] || !hasType(c, XYZ)) return -Infinity;
    if (!this.ownTurn && !this.attacksImmediatelyThreaten()) return -Infinity;
    const after = NUMBERS[c.code] * 100;
    if (!this.ownTurn) return this.obs.defender && sameSlot(c, this.obs.defender) && this.obs.attacker &&
      after > atk(this.obs.attacker) && atk(c) <= atk(this.obs.attacker) ? after - atk(c) : -Infinity;
    if (this.enemies.some(x => this.reflect(x))) return -Infinity;
    if (!this.enemies.length && after / 2 >= this.state.lp[1] && atk(c) < this.state.lp[1]) return after - atk(c);
    const max = Math.max(0, ...this.enemies.map(x => Math.max(atk(x), x.defense ?? 0)));
    return after > max && atk(c) <= max ? after - atk(c) : -Infinity;
  }

  private thrustTarget(id: number) {
    const c = deckCard(id);
    return id !== C.thrust && hasType(c, SPELL | TRAP) && !(c.type! & (0x80 | 0x10000 | 0x20000 | 0x40000 | 0x80000 | 0x100000));
  }

  private habakiriAvailableOrUsed() {
    return !(this.obs.locks & (Lock.LightSpecial | Lock.DragonSpecial | Lock.NoSpecial | Lock.GalaxySummons));
  }

  private command() {
    const entries = this.choices.map(choice => {
      const action = actionOf(choice, this.commandOpcode);
      if (!action) this.fail(`unknown command ${choice.label}/${choice.value}`);
      const card = choice.card ? this.detail(choice.card) : undefined;
      const description = choice.descriptionId ?? (typeof choice.card?.description === 'number' ? choice.card.description : 0);
      return { choice, action, card, description };
    });
    const forced = entries.filter(x => x.choice.card?.forced);
    const legal = forced.length ? forced : entries;
    const ranks = ordered(legal, x => this.commandScore(x.action, x.card, x.description));
    let pick: (typeof ranks)[number] | undefined = ranks[0];
    if (!Number.isFinite(pick?.score) && !forced.length && !(this.prompt.forced && entries.length === 1)) {
      if (this.commandOpcode === 11) pick = ranks.find(x => x.item.action === 'battle');
      else if (this.commandOpcode === 10) pick = ordered(ranks.filter(x => x.item.action === 'attack' && x.item.card), x =>
        this.forcedAttackScore(this.battleStats(x.item.card!)))[0]?.item;
      else pick = undefined;
    }
    if (!pick) this.fail('no appropriate offered command');
    const { choice, action, card, description } = pick.item;
    if (card && action === 'attack') {
      this.obs.attacker = card;
      this.obs.defender = undefined;
    }
    if (card && !['setSpell', 'setMonster', 'position'].includes(action))
      this.obs.start({ code: card.code, action, description, card });
    if (action === 'battle' || action === 'main2' || action === 'end') this.obs.start();
    return this.emit({ value: choice.value }, `${choice.label} ${card?.code ?? ''}`.trim(), card?.code ?? 0);
  }

  private commandScore(action: Action, c?: Card, desc = 0): number {
    if (action === 'pass' || action === 'end' || action === 'main2') return action === 'main2' ? 2 : 1;
    if (action === 'battle') {
      if (!this.canBattle) return -Infinity;
      if (this.lethalOnBoard()) return 350;
      const attackers = this.board.filter(c => !c.position || c.position & P.ATTACK);
      return attackers.some(c => Number.isFinite(this.battleScore(c))) ||
        this.board.some(c => !disabled(c) && (
          c.code === C.tachyon && this.enemies.some(x => this.reflect(x)) && (c.overlays?.length ?? 0) > 0 ||
          c.code === C.c62 && c.overlays?.includes(C.afterglow)
        )) ? 75 : -Infinity;
    }
    if (!c) return -Infinity;
    if (action === 'attack') return this.canBattle ? this.battleScore(c) : -Infinity;
    if (action === 'activate') return this.effectScore(c, desc);
    if (action === 'normal') {
      if (this.lethalOnBoard() || this.taxScore(150, this.obs.drawCost([L.HAND], true)) <= 0) return -Infinity;
      if (this.obs.locks & Lock.GalaxySummons && !galaxy(c.code) && !photon(c.code) ||
        HAND_TRAPS.has(c.code) || guardNormalSummon(c.code, level(c)) !== undefined) return -Infinity;
      switch (c.code) {
        case C.delta: return this.stock(C.delta) || this.hand.filter(x => x.code === c.code).length > 1 ? 212 : 94;
        case C.seyfert: return this.stock(C.cloudcage) && this.graveOpen ? 208 : 122;
        case C.summoner: return this.gy.some(x => x.code !== C.summoner && (galaxy(x.code) || photon(x.code))) ? 216 : 109;
        case C.manju: return this.has(C.habakiri) ? 182 : 208;
        case C.aramasa: return this.habakiriAvailable() && !this.has(C.habakiri) ? 214 : 180;
        case C.saji: return !this.hasRitualAccess() ? 210 : 178;
        case C.kusanagi: return this.gy.some(x => set(x.code, 0x1c3)) ? 206 : 90;
        case C.orbital: return this.board.some(x => photon(x.code) || galaxy(x.code)) ? 125 : 80;
        case C.galaxyWar: return this.levelBodies(4).some(x => x.attribute === LIGHT) && this.lockFits(c.code, 1, L.MZ) ? 194 : 95;
        case C.jumper:
        case C.cloudcage: return this.levelBodies(4).length === 1 && this.r8Exists(C.galaxyPhoton) ? 165 : -Infinity;
        default: return -Infinity;
      }
    }
    if (action === 'special') {
      if (!this.canSummon(c)) return -Infinity;
      if (c.location === L.EXTRA || hasType(c, EXTRA_TYPES)) {
        const generic = guardTurnOneExtraSummon(c.code, this.state.turn);
        if (generic !== undefined || this.lethalOnBoard() || this.obs.cancelledSummons.has(c.code)) return -Infinity;
        if (c.code === C.solflare || c.code === C.seals) {
          const pool = this.board.filter(x => faceUp(x) && Number.isFinite(this.material(x, c.code)) &&
            (c.code === C.solflare ? x.attribute === LIGHT : x.race === DRAGON));
          if (pool.length < 2 || c.code === C.solflare && !pool.some(x => atk(x) >= 2000)) return -Infinity;
        }
        const rank = fallbackRank(c.code);
        const bases = this.upgradeBases(c.code);
        if (bases.length && !bases.some(x => this.mayUpgrade(c.code, x)) ||
          c.code === C.zeus && !bases.length) return -Infinity;
        // An actual native offer proves legal material exists. Preserve a
        // live boss if the only printed substitute would consume it.
        if (!bases.length && (rank === 4 || rank === 8) &&
          this.board.some(x => boss(x) && level(x) === rank) && this.levelBodies(rank).length < 2) return -Infinity;
        return this.taxScore(this.extraScore(c.code), this.obs.drawCost([L.EXTRA]),
          [C.lord, C.hopeHarbinger, C.seals, C.draco, C.tachyon, C.numeron, C.draglubion].some(x => x === c.code));
      }
      if (!oneOf(c.code, [C.kaiju, C.lavaGolem, C.photonRadiance]) &&
          this.taxScore(150, this.obs.drawCost([c.location])) <= 0) return -Infinity;
      switch (c.code) {
        case C.thrasher: return this.board.length === 0 && (this.hand.some(x => level(x) === 4 && x.code !== c.code) || this.canBattle) ? 226 : 131;
        case C.vanisher: return this.board.some(x => photon(x.code) || galaxy(x.code)) ? 231 : -Infinity;
        case C.photonRadiance: return this.enemies.some(x => faceUp(x) && atk(x) >= 2000) &&
          this.board.some(x => faceUp(x) && atk(x) >= 2000 && !boss(x)) ? 262 : -Infinity;
        case C.photon: return this.board.filter(x => atk(x) >= 2000 && !boss(x)).length >= 2 &&
          (this.has(C.afterglow) || this.has(C.photonHundred, this.backrow) || this.has(C.orbital7, this.gy)) &&
          this.levelBodies(8).length < 2 && !this.lethalOnBoard() ? 193 : -Infinity;
        case C.kaiju: return this.enemies.some(x => this.reflect(x) || this.removal(x, 'send', false) >= 100) ?
          287 : this.enemies.some(x => x.code === C.kaiju) ? 172 : -Infinity;
        case C.lavaGolem: return !this.obs.ownNormals.length && this.enemies.length >= 2 &&
          this.enemies.filter(x => this.reflect(x) || this.removal(x, 'send', false) >= 75).length >= 2 ? 286 : -Infinity;
        default: return -Infinity;
      }
    }
    if (action === 'position') {
      if (!this.canBattle || !faceUp(c)) return -Infinity;
      return (c.position ?? P.ATTACK) & P.DEFENSE && Number.isFinite(this.battleScore(c)) ? 91 : -Infinity;
    }
    if (action === 'setSpell') {
      if (!REACTIVE_BACKROW.has(c.code) || !this.unblockedSpell(c)) return -Infinity;
      if (c.code === C.transmigration) return this.tachyonReady() ? 0 : 57;
      if (c.code === C.eternal && !this.has(C.galaxyPhoton, this.board)) return -Infinity;
      if (c.code === C.spiral && !this.gy.some(x => x.race === DRAGON && NUMBERS[x.code])) return -Infinity;
      if (c.code === C.imperm && !this.board.length && !this.backrow.length) return -Infinity;
      return 52;
    }
    if (action === 'setMonster' && !this.board.length && !HAND_TRAPS.has(c.code)) {
      return c.code === C.orbital || c.code === C.kusanagi || c.code === C.delta ? 15 : -Infinity;
    }
    return -Infinity;
  }

  private chooseValue(value: number, reason: string, code = this.source().code) {
    if (this.choices.length && !this.choices.some(c => c.value === value)) this.fail(`illegal choice value ${value}`);
    return this.emit({ value }, reason, code);
  }

  private yesNo() {
    const src = this.source();
    const desc = src.description;
    const { code } = src;
    const i = effectIndex(code, desc);
    const c = this.prompt.card ? this.detail(this.prompt.card) :
      src.card ?? this.own.find(x => x.code === code && x.location !== L.DECK && x.location !== L.EXTRA) ?? deckCard(code);
    let yes: boolean;
    if (this.prompt.opcode === 13 && this.prompt.description === C.zeus * 16)
      return this.chooseValue(Number(this.state.phase === MP2), '确认天霆号叠放');
    const battleDesc = this.prompt.description;
    if (this.prompt.opcode === 30 || battleDesc === 30 || battleDesc === 31) {
      const attacker = this.obs.attacker;
      yes = !!attacker && Number.isFinite(this.battleScore(attacker, this.enemies, battleDesc === 31 || !!attacker.direct));
      if (!yes && attacker && battleDesc !== 31) this.obs.declinedAttacks.add(slotKey(attacker));
      return this.chooseValue(Number(yes), yes ? '继续可获益的攻击' : '停止危险攻击');
    }
    if (this.prompt.opcode === 13) {
      let handled = true;
      switch (code) {
        case C.photonHundred:
          yes = i === 0 && this.graveOpen && this.monsterOnDeck(x => (photon(x.code) || galaxy(x.code)) && this.dump(x) > 55);
          break;
        case C.gold: yes = i === 2 && this.deck.extra.some(x => galaxy(x) && this.stock(x, true)); break;
        case C.photonRadiance: yes = i === 2 && this.enemies.some(x => faceUp(x) && hasType(x, EXTRA_TYPES) &&
          this.removal(x, 'banish', false) > 0); break;
        case C.roar: {
          const roar = this.board.find(x => x.code === C.roar && !disabled(x));
          const needsMaterial = roar && (roar.overlays?.length ?? 0) < 3 && this.roarNegation(roar) >= 65;
          yes = i === 1 && !needsMaterial && this.board.filter(x => x.sequence < 5).length < 5 &&
            (!this.obs.picked || this.canSummon(this.obs.picked, this.obs.locks, false)) &&
            this.taxScore(150, this.obs.drawCost([L.DECK])) > 0;
          break;
        }
        case C.cipherX: yes = i === 4 && !!this.obs.picked && this.canSummon(deckCard(this.obs.picked.code, L.EXTRA)) &&
          this.extraScore(this.obs.picked.code) > 145; break;
        case C.habakiri:
        case C.futsu:
          yes = i === (code === C.habakiri ? 3 : 2) && this.habakiriAvailableOrUsed() && this.board.length < 6;
          break;
        case C.murakumo:
          if (i === 3) yes = this.hand.some(x => this.spend(x) < 50) &&
            (this.chains.some(x => x.owner === 0 && x.card !== C.murakumo) || this.attacksImmediatelyThreaten());
          else yes = i === 4 && this.habakiriAvailableOrUsed() && this.board.length < 6;
          break;
        case C.prayers: {
          if (i === 1) yes = this.prayersTributes().some(x => TRIBUTE_TRIGGERS.has(x.code)) &&
            (this.prayersCanSearch() || this.state.lp[0] > 800 && this.prayersCanSummon());
          else if (i === 2) yes = this.prayersCanSearch() || this.state.lp[0] <= 800;
          else if (i === 3) yes = this.state.lp[0] > 800 && this.prayersCanSummon() &&
            (!this.prayersCanSearch() || [...this.hand, ...this.gy].some(x => TRIBUTE_TRIGGERS.has(x.code) &&
              this.canSummon(x, this.obs.locks, false) && this.taxScore(150, this.obs.drawCost([x.location])) > 0));
          else yes = i === 4 && this.prayersCanSummon();
          break;
        }
        case C.solflare: yes = i === 2 && this.has(C.photon); break;
        case C.seventhSword: yes = i === 0 && this.swordAvailable(); break;
        case C.aramasa:
        case C.saji:
        case C.kusanagi: yes = this.board.some(x => x.race === REPTILE && boss(x)); break;
        case C.f0:
        case C.starSeraph: yes = true; break; // Native destruction replacement preserves the Xyz.
        default: handled = false; yes = false;
      }
      if (handled) return this.chooseValue(Number(yes), yes ? '接受当前效果的可选处理' : '跳过当前效果的可选处理', code);
      if (!code || !PRINTED[code]) this.fail(`unrecognized SELECT_YESNO description ${desc}`);
    }
    if (!code || !PRINTED[code]) this.fail(`unrecognized effect confirmation ${desc}`);
    yes = this.effectScore(c, desc) > 0;
    if (yes) this.obs.start({ code, description: desc, card: c, action: 'activate' });
    return this.chooseValue(Number(yes), yes ? '接受有收益的诱发效果' : '保留资源或阻抗窗口', code);
  }

  private option() {
    const ids = this.choices.map(c => c.descriptionId ?? (/^\d+$/.test(c.label) ? Number(c.label) : c.value));
    const src = this.source().code;
    const includes = (code: number) => ids.some(x => effectIndex(code, x) >= 0);
    const fx = (code: number, ...indices: number[]) => indices.map(i => asEffect(code, i));
    let ranks: number[];
    if (ids.includes(EMPEROR_NORMAL_SUMMON)) ranks = [EMPEROR_NORMAL_SUMMON, 1];
    else if (includes(C.tachyonPrimal)) ranks = fx(C.tachyonPrimal, 3); // Never donate a body or attach to an opposing Xyz.
    else if (includes(C.seventhAscension)) {
      const swordToTop = this.obs.picked?.code === C.seventhSword && !this.enemies.some(x => hasType(x, EXTRA_TYPES));
      ranks = swordToTop || this.obs.drawLocked ? [...fx(C.seventhAscension, 2), 1190] : [1190, ...fx(C.seventhAscension, 2)];
    }
    else if (includes(C.talents)) {
      const steal = this.canBattle && this.enemies.some(x => faceUp(x) &&
        (this.reflect(x) || x.race === DRAGON && level(x) === 8 || this.removal(x, 'return') > 90));
      ranks = fx(C.talents, ...(steal ? [1, 0, 2] : this.obs.drawLocked ? [2, 1, 0] : [0, 2, 1]));
    } else if (includes(C.lightningStorm)) {
      const attack = this.enemies.filter(x => (x.position ?? 0) & P.ATTACK).reduce((sum, c) => sum + this.removal(c, 'destroy', false), 0);
      const backrow = this.foeSpells.reduce((sum, c) => sum + this.removal(c, 'destroy', false), 0);
      ranks = fx(C.lightningStorm, ...(backrow >= attack ? [1, 0] : [0, 1]));
    } else if (includes(C.photonHundred)) {
      const revealed = this.obs.confirmedExtra;
      const useful = !revealed.length || revealed.some(code => NUMBERS[code] && this.r8AllowsBorrowed(code));
      ranks = fx(C.photonHundred, ...(useful && this.board.length < 5 && !(this.obs.locks & Lock.NoSpecial) ?
        [2, 1, 3] : [1, 3]));
    } else if (includes(C.ritual)) {
      const fromHand = this.hand.filter(x => RITUALS.has(x.code));
      const fromDeck = this.deck.main.filter(id => RITUALS.has(id) && this.stock(id)).map(id => deckCard(id));
      const best = (pool: Card[]) => Math.max(-Infinity, ...pool.map(c => this.ritualChoiceScore(c, C.ritual) +
        (c.location === L.HAND && Number.isFinite(this.ritualMaterialScore(c, C.ritual)) ? 55 : 0)));
      ranks = fx(C.ritual, ...(best(fromHand) >= best(fromDeck) ? [2, 1] : [1, 2]));
    } else if (includes(C.lord)) {
      const selected = this.obs.picked;
      const lord = this.board.find(x => x.code === C.lord);
      const attach = this.obs.drawLocked || !(lord?.overlays?.length) ||
        selected?.code === C.photon && !lord.overlays.some(photon) && !this.has(C.afterglow);
      ranks = attach ? [...fx(C.lord, 2), 1190] : [1190, ...fx(C.lord, 2)];
    } else if (includes(C.afterglow)) {
      const target = this.board.find(x => x.code === C.c62 || x.code === C.prime);
      const retainDamage = target && !target.overlays?.includes(C.photon);
      ranks = retainDamage || this.obs.locks & Lock.NoSpecial || this.board.length >= 6 ||
        this.taxScore(150, this.obs.drawCost([this.obs.picked?.location ?? L.DECK])) <= 0 ? [...fx(C.afterglow, 2), 1152] :
        [1152, ...fx(C.afterglow, 2)];
    } else if (src === C.galaxyPhoton && (ids.includes(1190) || ids.includes(1191))) {
      const c = this.obs.picked;
      const dump = this.obs.drawLocked || !!c && this.dump(c) > this.search(c, src) + 22;
      ranks = dump ? [1191, 1190] : [1190, 1191];
    } else if (src === C.thrust || ids.includes(1190) && ids.includes(1153)) ranks = [1190, 1153];
    else if (src === C.seventhAscension) ranks = [1190, asEffect(src, 2)];
    else if (src === C.emperor || ids.includes(96) && ids.includes(97)) ranks = [96, 97];
    else if (src === C.spiral && includes(C.spiral)) ranks = fx(C.spiral, 0, 2, 1);
    else this.fail(`unrecognized option descriptions ${ids.join(',')}`);
    const index = ranks.map(id => ids.indexOf(id)).find(i => i >= 0);
    if (index === undefined) this.fail(`recognized option unavailable: ${ids.join(',')}`);
    if (ids[index] === EMPEROR_NORMAL_SUMMON) {
      this.obs.usingEmperorNormal = true;
      return this.chooseValue(this.choices[index].value, '使用光子皇帝的追加通常召唤', C.emperor);
    }
    return this.chooseValue(this.choices[index].value, `选择效果选项 ${ids[index]}`, src);
  }

  private material(c: Card, source: number) {
    if (c.controller === 1) {
      if (oneOf(source, [C.kaiju, C.lavaGolem, C.photonRadiance]))
        return 175 + (this.reflect(c) ? 160 : 0) + this.removal(c, 'send', false) - atk(c) / 250;
      if (source === C.prayers && c.race === REPTILE)
        return 220 + this.removal(c, 'send', false);
      return -Infinity;
    }
    if (source === C.roar && c.controller === 0 && c.location === L.MZ && this.source().action !== 'special' &&
        effectIndex(C.roar, this.source().description) !== 0) {
      const roar = this.board.find(x => x.code === C.roar) ?? { ...c, code: C.roar, sequence: -1 };
      return this.roarTribute(c, roar);
    }
    if ((source === C.f0 || source === C.draco) && c.location === L.MZ) {
      if (source === C.draco && c.code === C.f0) return 275;
      if (!this.futureMaterial(c) || this.selected.some(x => xyzRank(x) !== xyzRank(c))) return -Infinity;
      const capacity = this.board.filter(x => this.futureMaterial(x) && xyzRank(x) === xyzRank(c)).length;
      return 160 + capacity * 15 - (boss(c) ? 25 : 0);
    }
    if (source === C.zeus && c.location === L.MZ) return this.canOverlay(source, c) && this.mayUpgrade(source, c) ?
      zeusMaterial(c) - this.spend(c) / 2 : -Infinity;
    if (source === C.turtle && this.lethalBurn(c)) return 350 + atk(c) / 100;
    if (c.location === L.MZ && boss(c) && this.canOverlay(source, c) && this.mayUpgrade(source, c))
      return 160 + (c.overlays?.length ?? 0) * 10;
    if (c.location === L.MZ && boss(c) && !disabled(c)) {
      if (source === C.prayers || source === C.ritual || source === C.mirror || source === C.habakiri) {
        // Tribute triggers can recycle a ritual from hand, but an established
        // Murakumo/Futsu remains on board unless the core forces that cost.
        return -Infinity;
      }
      if (source !== C.seals || c.code !== C.seals) return -Infinity;
    }
    if (source === C.seals && c.code === C.seals) return 250;
    if (source === C.armor || source === C.cipherBlade || source === C.cipherX || source === C.shining38 ||
      source === C.roar || source === C.c62 || source === C.draco) {
      if (this.canOverlay(source, c)) return 145 + (c.overlays?.length ?? 0) * 10;
    }
    const protectedCost = guardBossCostScore(c, source, x => boss(x) && !disabled(x));
    if (protectedCost !== undefined) return protectedCost <= -250 ? -Infinity : protectedCost;
    if (oneOf(source, [C.ritual, C.mirror, C.prayers, C.habakiri])) {
      if (c.race !== REPTILE) return source === C.habakiri ? 45 - this.spend(c) : -Infinity;
      if (TRIBUTE_TRIGGERS.has(c.code)) {
        if (c.code === C.saji && !this.obs.used.has(`${C.saji}:0`)) return 192;
        if (c.code === C.aramasa && !this.obs.used.has(`${C.aramasa}:0`)) return 185;
        if (c.code === C.kusanagi && this.gy.some(x => set(x.code, 0x1c3) && x.code !== C.kusanagi)) return 180;
        if (RITUALS.has(c.code)) return c.location === L.HAND ? 220 : c.location === L.DECK ? 163 : 142;
      }
    }
    if (source === C.prime || source === C.c62 || source === C.lord) {
      if (c.code === C.afterglow) return source === C.lord ? 183 : 250;
      if (c.code === C.photon) return source === C.c62 ? 92 : 160;
      if (source === C.lord && galaxy(c.code)) return 148;
    }
    if (source === C.seyfert && c.code === C.seyfert) return 166;
    if (oneOf(source, [C.soldier, C.droplet, C.solflare])) return 95 - this.spend(c) + this.dump(c) / 3;
    if (c.code === C.orbital7 || c.code === C.cloudcage || c.code === C.vanisher) return 124;
    return 95 - this.spend(c);
  }

  private detach(c: Card, source: number) {
    if (c.controller !== 0) return -Infinity;
    if (oneOf(source, [C.c62, C.prime])) {
      if (c.code === C.afterglow && (this.stock(C.photon) || this.has(C.photon))) return 305;
      if (c.code === C.photon) return -35;
    }
    if (source === C.lord) {
      if (c.code === C.afterglow && (this.stock(C.photon) || this.has(C.photon))) return 263;
      return 125 + (galaxy(c.code) ? 62 : 0) - (photon(c.code) ? 26 : 0) + this.dump(c) / 12;
    }
    if (c.code === C.tachyon && source === C.c107) return -30;
    return 130 + this.dump(c) / 8 - (c.code === C.afterglow && !this.battle ? 40 : 0);
  }

  private summonTarget(c: Card, source: number) {
    if (c.controller !== 0 || !this.canSummon(c)) return -Infinity;
    const taxPenalty = this.obs.drawCost([c.location]) * 80;
    const finish = (score: number) => Number.isFinite(score) ? score - taxPenalty : score;
    if (c.location === L.EXTRA) return finish(this.extraScore(c.code, false));
    if (source === C.schwarz) {
      if (c.code === C.tachyonPrimal && this.stock(C.transmigration) && !this.has(C.tachyonPrimal))
        return finish(127); // Its search is negated on field, so preserve a live copy in hand.
      if (c.code === C.photon && (this.has(C.photonHundred, this.backrow) || this.has(C.orbital7, this.gy))) return finish(230);
      if (c.code === C.afterglow && this.canBattle) return finish(227);
      if (c.code === C.photon && this.canBattle) return finish(216);
      return finish(153 + atk(c) / 100 - (c.code === C.schwarz ? 100 : 0));
    }
    if (source === C.habakiri) {
      if (c.code === C.saji && !this.hasRitualAccess()) return finish(250);
      if (c.code === C.aramasa && !this.has(C.murakumo)) return finish(239);
      if (c.code === C.kusanagi && this.gy.some(x => set(x.code, 0x1c3))) return finish(232);
    }
    if (oneOf(source, [C.ritual, C.mirror, C.prayers, C.futsu])) {
      if (c.code === C.murakumo && !this.has(c.code, this.board)) return finish(178 + Math.min(152, this.murakumoValue(true)));
      if (c.code === C.futsu && !this.has(c.code, this.board)) return finish(235);
      if (c.code === C.habakiri) return finish(217);
      if (c.code === C.saji && !this.hasRitualAccess()) return finish(217);
      if (c.code === C.aramasa) return finish(194);
    }
    if (source === C.seals) {
      if (c.code === C.tachyonPrimal && !this.obs.drawLocked && this.stock(C.transmigration)) return finish(267);
      if (c.code === C.photonRadiance && this.stock(C.photon)) return finish(249);
      if (c.code === C.cloudcage && this.stock(C.tachyonPrimal)) return finish(233);
    }
    if (source === C.roar) {
      if (c.code === C.photon && (this.has(C.orbital7, this.gy) || this.has(C.photonHundred, this.backrow) ||
        this.has(C.afterglow))) return finish(256);
      if (c.code === C.emperor) return finish(199);
      if (c.code === C.vanisher && this.stock(C.photon)) return finish(204);
    }
    if (source === C.expedition || source === C.summoner) {
      if (c.code === C.afterglow && this.canBattle) return finish(230);
      if (c.code === C.tachyonPrimal && this.stock(C.transmigration) && !this.has(C.transmigration)) return finish(233);
      if (c.code === C.photon && (this.has(C.photonHundred, this.backrow) || this.has(C.orbital7, this.gy))) return finish(238);
      if (c.code === C.vanisher && this.stock(C.photon)) return finish(215);
      if (c.code === C.emperor) return finish(202);
    }
    return finish(110 + level(c) * 8 + atk(c) / 200 + (c.location === L.GY ? 8 : 0));
  }

  private draglubionSelection(c: Card, attach: boolean) {
    if (c.controller !== 0 || c.code === C.draglubion || !NUMBERS[c.code] || c.race !== DRAGON) return -Infinity;
    if (attach) {
      if (c.code === this.obs.draglubionTarget) return -Infinity;
      // Preserve CNo.62, No.107 for the Rank-Up pair and Hope for the turn back.
      return c.code === C.prime ? 260 : c.code === C.c103 ? 240 : 170 - this.extraScore(c.code, false) / 5;
    }
    if (!this.canSummon(c)) return -Infinity;
    if (this.canBattle && c.code === C.numeron) return 350;
    if (c.code === C.hopeHarbinger) return 255;
    if (tachyon(c.code) && this.has(C.transmigration)) return 252;
    return 120 + atk(c) / 50;
  }

  private selectionScore(c: Card, source: number) {
    const hint = this.hint;
    const index = effectIndex(source, this.source().description);
    if (c.location & L.OVERLAY || hint === H.detach) return this.detach(c, source);
    if (source === C.roar && index !== 0 && this.source().action !== 'special' && c.controller === 0 && c.location === L.MZ) {
      const roar = this.board.find(x => x.code === C.roar) ?? { ...c, code: C.roar, sequence: -1 };
      return this.roarTribute(c, roar);
    }
    if (source === C.roar && c.location === L.DECK && photon(c.code)) return this.summonTarget(c, source);
    if (oneOf(source, [C.ritual, C.mirror]) && hint === H.summon) {
      if (this.obs.cancelledRituals.get(source)?.has(c.code)) return -Infinity;
      return this.ritualChoiceScore(c, source);
    }
    if (source === C.afterglow && c.code === C.photon && oneOf(c.location, [L.DECK, L.HAND]))
      return (this.canSummon(c, this.obs.locks, false) || this.board.some(x => hasType(x, XYZ))) ? 240 : -Infinity;
    if (oneOf(source, [C.kaiju, C.lavaGolem, C.photonRadiance]) && hint === H.release)
      return this.material(c, source);
    if (source === C.draglubion) return this.draglubionSelection(c, hint === H.xyz || this.obs.stage > 0);
    if (source === C.seventhTachyon) {
      if (c.location === L.EXTRA) return this.revealScore(c);
      if (c.location === L.HAND)
        return (c.code === C.seventhSword && this.swordAvailable() ? 355 : 115 - this.spend(c)) -
          (this.obs.picked?.code === c.code && this.hand.filter(x => x.code === c.code).length <= 1 ? 90 : 0);
      return !this.obs.reveal || this.revealTargets(this.obs.reveal).includes(c.code) ?
        this.search(c, source) : -Infinity;
    }
    if (source === C.smallWorld) {
      if (c.location === L.HAND) return this.smallWorldPath(c.code) - this.spend(c) / 2;
      if (this.obs.stage === 1 && this.obs.reveal) return this.smallWorldPath(this.obs.reveal.code, c.code);
      return this.search(c, source);
    }
    if (source === C.orbital7 && index !== 1) {
      if (hint === H.hand || this.obs.stage > 0 && this.prompt.opcode !== 26) return this.search(c, source) -
        (c.code === C.jumper || c.code === C.emperor ? 58 : 0);
      const previous = this.selected[0];
      const validPair = !previous || ((photon(previous.code) && galaxy(c.code)) || (galaxy(previous.code) && photon(c.code)));
      if (!validPair) return -Infinity;
      const partners = previous ? [previous] : this.cards.filter(x => x !== c &&
        (photon(x.code) && galaxy(c.code) || galaxy(x.code) && photon(c.code)));
      return Math.max(-Infinity, ...partners.map(x => Math.max(this.search(c, source) + this.dump(x),
        this.search(x, source) + this.dump(c))));
    }
    if (source === C.photonHundred) {
      if (c.controller === 1 && c.location === L.EXTRA)
        return hint === H.summon ? Math.max(25, this.extraScore(c.code, false)) + atk(c) / 40 :
          this.removal({ ...c, location: L.MZ, position: P.ATTACK }, 'banish', false) + atk(c) / 100;
      return this.dump(c);
    }
    if (source === C.slayer) {
      if (c.controller === 1 && field(c)) return this.removal(c, 'return');
      if (field(c)) return -Infinity;
      return c.location === L.HAND ? 145 - this.spend(c) : 105 - this.spend(c);
    }
    if (source === C.droplet) {
      if (c.controller === 1) {
        if (!faceUp(c) || disabled(c)) return -Infinity;
        const matchingLink = this.enemyEffect && c.code === this.enemyEffect.card && c.sequence === this.enemyEffect.sequence;
        return Number(matchingLink) * 220 + publicNegationTargetValue(c, { ...this.context(), targeted: false }) +
          (this.reflect(c) ? 115 : 0);
      }
      if (c.location === L.MZ && boss(c)) return -Infinity;
      return this.material(c, source) + (c.location === L.SZ && this.chains.some(x => x.owner === 0 &&
        x.card === c.code && x.sequence === c.sequence) ? 100 : 0);
    }
    if (source === C.gold && c.location === L.EXTRA) {
      if (hint === H.xyz) return c.code === C.c62 ? 239 : c.code === C.prime ? 231 : 170 - this.spend(c);
      if (!this.canSummon(c)) return -Infinity;
      if (c.code === C.tachyon && !this.tachyonReady() && (this.hasTransmigration() ||
        this.stock(C.transmigration) && this.has(C.tachyonPrimal))) return 285;
      if (c.code === C.cipher && this.canBattle && this.enemies.some(faceUp)) return 253;
      if (c.code === C.hopeHarbinger && !this.has(C.hopeHarbinger, this.board)) return 248;
      return this.extraScore(c.code, false);
    }
    if (source === C.seventhAscension) {
      if (c.location === L.HAND && hint === H.grave) return c.code === C.seventhSword ? 260 : -Infinity;
      if (c.location === L.DECK && c.code === C.seventhSword)
        return this.enemies.some(x => hasType(x, EXTRA_TYPES)) && this.swordAvailable() ? 187 : 112;
    }
    if (oneOf(source, [C.seventhSword, C.seventhAscension]) && oneOf(c.location, [L.GY, L.EXTRA])) {
      return (SWORD_UPGRADES[c.code] || c.code === C.c107) && this.canSummon(c) ? 260 : -Infinity;
    }
    if (source === C.records && (hint === H.reveal || c.code === C.ritual || c.code === C.mirror))
      return c.code === C.ritual ? 200 : 180;
    if (oneOf(source, [C.called, C.magnamhut]) && c.location === L.GY && (hint === H.banish || c.controller === 1))
      return c.controller === 1 ? 115 + this.graveThreat(c) + Number(c.code === this.enemyEffect?.card) * 250 :
        this.graveOpen && !TRIBUTE_TRIGGERS.has(c.code) ? 15 - this.dump(c) / 20 : -Infinity;
    if (source === C.galaxyPhoton && c.location === L.DECK)
      return Math.max(this.obs.drawLocked ? -Infinity : this.search(c, source), this.dump(c) - 15);
    if (source === C.galaxyPhoton && c.location === L.MZ) return this.levelChange(c, true);
    if (source === C.galaxyWar && c.location === L.MZ) return c.controller === 0 && !boss(c) &&
      c.attribute === LIGHT && level(c) === 4 ? 123 - this.spend(c) : -Infinity;
    if (source === C.summoner && c.location === L.MZ) return this.levelChange(c, false);
    if (source === C.protostar && c.controller === 0 && c.location === L.MZ)
      return !boss(c) && c.race === DRAGON && level(c) === 4 ? 175 : -Infinity;
    if (source === C.satellite && c.location === L.MZ) return this.satelliteGain(c);
    if (source === C.satellite && c.location === L.DECK)
      return c.code === C.seventhSword && this.swordAvailable() ? 350 : this.search(c, source);
    if (source === C.seals && c.controller === 0 && hint === H.bounce) return !boss(c) ? 18 - this.spend(c) / 5 : -Infinity;
    if (source === C.talents && c.location === L.HAND && c.controller === 1) return c.code ? this.search(c, source) : 0;
    if (source === C.cunningPot && c.location === L.HAND) return 95 - this.spend(c);
    if (source === C.afterglow && c.location === L.MZ)
      return c.controller === 0 && hasType(c, XYZ) ? oneOf(c.code, [C.prime, C.c62]) ? 280 : atk(c) / 30 : -Infinity;
    if (source === C.eternal && c.location === L.MZ)
      return c.controller === 0 && hasType(c, XYZ) && !boss(c) ? 200 + (c.overlays?.length ?? 0) * 4 : -Infinity;
    if (source === C.cloudcage && c.location === L.MZ) {
      if (c.controller !== 0) return -Infinity;
      return (c.code === C.gold || c.code === C.tachyon || c.code === C.lord ? 175 : 140) - (c.overlays?.length ?? 0) * 8;
    }
    if (source === C.orbital && c.location === L.MZ && c.controller === 0) return 140 + (boss(c) ? 22 : 0);
    if (source === C.armor && c.location === L.SZ && c.controller === 0 && (index === 1 || hint === H.equip)) return 170;
    if (source === C.zeus && !field(c)) return c.location === L.DECK ? 160 - this.search(c, source) / 4 : 95 - this.spend(c);
    if (source === C.ascensionDragon && hint === H.banish)
      return c.code === C.protostar ? 275 : 100 - this.spend(c);
    if (source === C.ascensionDragon && c.location === L.EXTRA) return c.code === C.protostar ? 250 : -Infinity;
    if (source === C.hopeHarbinger && c.location === L.MZ && c.controller === 0) return hasType(c, XYZ) ? 120 + atk(c) / 80 : -Infinity;

    if (c.controller === 1 && field(c)) {
      if (oneOf(source, [C.veiler, C.imperm, C.starSeraph])) {
        if (!faceUp(c) || disabled(c) || !publicMonsterTargetable(c, this.context())) return -Infinity;
        return (c.code === this.enemyEffect?.card && c.sequence === this.enemyEffect.sequence ? 220 : 0) +
          publicNegationTargetValue(c, this.context()) + (this.reflect(c) ? 110 : 0);
      }
      if (oneOf(source, [C.kaiju, C.lavaGolem, C.photonRadiance]) && this.source().action === 'special')
        return this.material(c, source);
      if (source === C.c103 || source === C.photonRadiance || hint === H.banish) return this.removal(c, 'banish', source !== C.photonRadiance);
      if (source === C.seals || source === C.cipher || source === C.talents || hint === H.bounce || hint === H.control)
        return this.removal(c, 'return', source !== C.seals && source !== C.talents);
      return this.removal(c) + (this.reflect(c) ? 65 : 0);
    }
    if (hint === H.summon || source === C.schwarz || source === C.expedition ||
      source === C.cloudcage && oneOf(c.location, [L.DECK, L.GY]) ||
      source === C.futsu && index === 0 || source === C.habakiri && index === 0 && c.location === L.DECK)
      return this.summonTarget(c, source);
    if (hint === H.release || hint === H.xyz || hint === H.link || hint === H.fusion ||
      this.source().action === 'special' && c.location === L.MZ)
      return this.material(c, source);
    if (source === C.soldier && c.location === L.HAND || hint === H.discard)
      return this.material(c, source);
    if (hint === H.grave) return c.location === L.DECK ? this.dump(c) : this.material(c, source);
    if (hint === H.deck && c.location === L.HAND) return 125 - this.spend(c);
    if (source === C.thrust && !this.enemies.length && !this.foeSpells.length) {
      if (c.code === C.imperm) return 250;
      if (c.code === C.eternal && this.has(C.galaxyPhoton, this.board)) return 240;
      if (c.code === C.differentGround) return 225;
    }
    if (c.controller === 0 && oneOf(c.location, [L.GY, L.DECK, L.BANISHED, L.HAND]))
      return this.search(c, source);
    return -Infinity;
  }

  private levelChange(c: Card, either: boolean) {
    if (c.controller !== 0 || c.attribute !== LIGHT || !level(c) || boss(c)) return -Infinity;
    const desired = this.desiredLevel(c, either);
    if (level(c) === desired) return 32;
    return this.board.some(x => !sameSlot(x, c) && !boss(x) && faceUp(x) && level(x) === desired) ? 200 : 18;
  }

  private desiredLevel(c: Card, either = true) {
    if (!either) return 4;
    const rest = this.board.filter(x => !sameSlot(x, c) && !boss(x) && faceUp(x));
    if (level(c) !== 8 && rest.some(x => level(x) === 8)) return 8;
    if (level(c) !== 4 && rest.some(x => level(x) === 4) && this.r8Exists(C.galaxyPhoton)) return 4;
    return 8;
  }

  private attackSelection() {
    const current = this.obs.attacker;
    const attacker = current ? this.battleStats(this.detail(current)) :
      this.board.length === 1 ? this.battleStats(this.board[0]) : undefined;
    const best = attacker && ordered(this.cards, c => this.battleTarget(attacker, c))[0];
    if (!best || !Number.isFinite(best.score)) {
      if (this.prompt.cancelable) {
        if (attacker) this.obs.declinedAttacks.add(slotKey(attacker));
        return this.emit({ cancel: true }, '取消无安全目标的攻击', attacker?.code);
      }
      const forced = ordered(this.cards, c => this.forcedBattleTarget(c, attacker))[0];
      if (!forced) this.fail('mandatory attack target prompt has no candidates');
      return this.emit({ indices: [forced.index] }, `强制攻击时选择损失最小的对象 ${forced.item.code}`, attacker?.code);
    }
    return this.emit({ indices: [best.index] }, `攻击目标 ${best.item.code}`, attacker?.code);
  }

  private remember(picks: readonly Card[], code: number) {
    const pick = picks[0];
    if (!pick) return;
    if (code === C.seventhTachyon && pick.location === L.EXTRA) this.obs.reveal = pick;
    if (code === C.smallWorld) {
      if (pick.location === L.HAND) this.obs.reveal = pick;
    }
    if (code === C.draglubion && this.hint !== H.xyz && pick.location !== L.OVERLAY &&
      oneOf(pick.location, [L.EXTRA, L.GY])) this.obs.draglubionTarget = pick.code;
    if (code === C.galaxyPhoton && pick.location === L.MZ) this.obs.levelTarget = pick;
    if (oneOf(code, [C.ritual, C.mirror]) && this.hint === H.summon) this.obs.ritualTarget = pick;
    if (!(pick.location & L.OVERLAY)) this.obs.picked = pick;
    this.obs.stage++;
  }

  private forcedSelectionScore(c: Card, source: number) {
    if (oneOf(source, [C.ritual, C.mirror]) && this.hint === H.summon) return this.ritualChoiceScore(c, source);
    if (c.controller === 1) {
      if (source === C.droplet) return atk(c) / 100 + Number(this.reflect(c)) * 100;
      return this.removal(c, this.hint === H.bounce ? 'return' : 'destroy', false);
    }
    const liveTerminal = field(c) && boss(c) && !disabled(c);
    const liveMaterial = liveTerminal ? (c.overlays?.length ?? 0) * 14 : 0;
    return -this.spend(c) * 2 - Number(liveTerminal) * 100 - liveMaterial -
      (field(c) ? atk(c) / 50 : 0) + (TRIBUTE_TRIGGERS.has(c.code) && this.hint === H.release ? 30 : 0);
  }

  private cancelSelection(src: Intent, reason: string) {
    const summon = this.obs.intent ?? src;
    if (summon.action === 'special' && (summon.card?.location === L.EXTRA || !!(PRINTED[summon.code]?.[0] & EXTRA_TYPES)))
      this.obs.cancelledSummons.add(summon.code);
    const target = this.obs.ritualTarget;
    if (target && oneOf(src.code, [C.ritual, C.mirror])) {
      const rejected = this.obs.cancelledRituals.get(src.code) ?? new Set<number>();
      rejected.add(target.code);
      this.obs.cancelledRituals.set(src.code, rejected);
    }
    return this.emit({ cancel: true }, reason, src.code);
  }

  private selection() {
    const p = this.prompt;
    const src = this.source();
    const { code } = src;
    const min = p.min ?? 1;
    const max = p.max ?? min;
    if (!integer(min, 0, 63) || !integer(max, p.opcode === 20 ? Math.min(min, 1) : min, 63) || !p.cards)
      this.fail('malformed native card selection');
    if (this.hint === H.attack || isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.chains.length,
      min, max, this.cards)) return this.attackSelection();
    if (!code && !this.hint && p.opcode !== 20) this.fail('card selection has no observed source or hint');
    const material = isMaterialSelectionPrompt(p.opcode, code, this.cards, NON_MATERIAL, FUSION_SOURCES);
    const ritual = oneOf(code, [C.ritual, C.mirror]) && (material || this.hint === H.release);
    const materials = this.hint !== H.summon && (src.action === 'special' || (material && (ritual || !NON_MATERIAL.has(code))) ||
      [H.release, H.link, H.fusion].some(h => h === this.hint));
    const costs = this.cards.every(c => c.controller === 0 && oneOf(c.location, [L.HAND, L.MZ, L.SZ]));
    const choose = (c: Card) => materials ? this.material(c, code) : this.selectionScore(c, code);
    const scores = ordered(this.cards, choose);
    const ranked = scores.filter(x => Number.isFinite(x.score));
    const unsafe = () => scores.filter(x => !Number.isFinite(x.score))
      .map(x => ({ ...x, score: this.forcedSelectionScore(x.item, code) })).sort((a, b) => b.score - a.score);
    if (p.opcode === 26) {
      const n = this.selected.length;
      if (p.finishable && (n >= (ritual ? 1 : Math.max(1, min)) ||
        shouldStopPairedUnselect(this.selected, this.cards, boss))) {
        // Group.SelectSubGroup supplies a finish flag only when its Lua
        // predicate is met, including exact-level ritual tributes.
        return this.emit({ cancel: true }, '确认当前逐张选择');
      }
      // An already resolving ritual reopens monster selection on cancel.
      // Take a legal tribute offered by the core when safe candidates run out.
      const pick = ranked[0] ?? (!p.cancelable || ritual ? unsafe()[0] : undefined);
      if (!pick) {
        if (p.finishable) return this.emit({ cancel: true }, '确认当前逐张选择');
        if (p.cancelable) return this.cancelSelection(src, '取消缺少安全素材的逐张选择');
        if (this.selected.length) return this.emit({ indices: [this.cards.length + this.selected.length - 1] },
          '撤回一个已选素材以继续选择');
        this.fail('mandatory toggle prompt has no candidates');
      }
      // Selecting a card adds it; the eventual finish prompt does not repeat
      // this ranker's evaluation of an already selected card.
      if (this.hint === H.summon || src.action === 'special' && pick.item.controller === 1)
        this.remember([pick.item], code);
      return this.emit({ indices: [pick.index] }, `${ranked.length ? '逐张选择' : '继续必选素材'} ${pick.item.code}`, code);
    }
    if (p.opcode === 20) {
      const possible = this.tributeIndices(ranked, min, max) ?? (!p.cancelable ?
        this.tributeIndices([...ranked, ...unsafe().map(x => ({ ...x, score: x.score - 10000 }))], min, max) : undefined);
      if (possible) return this.emit({ indices: possible }, '选择满足解放权重的素材', code);
    } else {
      let count = Math.max(1, min);
      if (code === C.slayer && this.cards.every(c => field(c))) {
        const cost = this.hand.filter(c => c.code !== C.slayer).length;
        const excessExtra = this.deck.extra.filter(id => this.stock(id, true)).length;
        const offensive = ranked.filter(x => x.item.controller === 1 && x.score >= 50).length;
        count = Math.max(min, Math.min(max, offensive, Math.max(1, cost + Number(excessExtra >= 12 && offensive > cost))));
      }
      if (oneOf(code, [C.shining38, C.protostar]) && this.cards.every(c => c.controller === 1 && field(c)))
        count = Math.max(min, Math.min(max, ranked.filter(x => x.score > 0).length));
      if (code === C.droplet && costs) {
        const needed = this.enemies.filter(c => faceUp(c) && !disabled(c) &&
          (this.reflect(c) || publicNegationTargetValue(c, { ...this.context(), targeted: false }) >= 85)).length;
        count = Math.max(min, Math.min(max, Math.max(1, needed), ranked.filter(x => this.spend(x.item) < 65).length));
      }
      if (min === 0 && (!ranked.length || ranked[0].score <= 0)) count = 0;
      if (count <= max && ranked.length >= count) {
        let picks = ranked.slice(0, count);
        if (code === C.orbital7 && count === 2 && this.cards.every(c => c.location === L.DECK)) {
          let best = -Infinity;
          groups(ranked, 2, pair => {
            const [a, b] = pair.map(x => x.item);
            if (!(photon(a.code) && galaxy(b.code) || galaxy(a.code) && photon(b.code))) return;
            const score = Math.max(this.search(a, code) + this.dump(b), this.search(b, code) + this.dump(a));
            if (score > best) { best = score; picks = [...pair]; }
          });
          if (!Number.isFinite(best)) this.fail('Orbital 7 could not pair Galaxy and Photon monsters');
        }
        this.remember(picks.map(x => x.item), code);
        return this.emit({ indices: picks.map(x => x.index) }, `选卡 ${picks.map(x => x.item.code).join(',')}`, code);
      }
    }
    if (p.cancelable) return this.cancelSelection(src, '取消会损失终端或无合适对象的操作');
    if (p.opcode === 15 && this.cards.length >= min) {
      const picks = [...ranked, ...unsafe()].slice(0, min);
      this.remember(picks.map(x => x.item), code);
      return this.emit({ indices: picks.map(x => x.index) }, `完成必选卡片 ${picks.map(x => x.item.code).join(',')}`, code);
    }
    this.fail('native selection cannot meet required count');
  }

  private tributeIndices(ranked: ReturnType<typeof ordered<Card>>, min: number, max: number) {
    let best: { indices: number[]; score: number } | undefined;
    for (let n = 1; n <= Math.min(max, ranked.length, 5); n++) {
      groups(ranked, n, g => {
        if (g.reduce((sum, x) => sum + (x.item.tribute ?? 1), 0) < min) return;
        const score = g.reduce((sum, x) => sum + x.score, 0) / n - n * 60;
        if (!best || score > best.score) best = { score, indices: g.map(x => x.index) };
      });
    }
    return best?.indices;
  }

  private sum() {
    const p = this.prompt;
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const source = this.source().code;
    const { mode, target } = p;
    if (!integer(target, 1, 65535) || mode !== 0 && mode !== 1 || !p.cards) this.fail('malformed native sum prompt');
    type Path = { sum: number; count: number; smallest: number; score: number; indices: number[] };
    const min = mode === 0 ? p.min ?? 0 : 0;
    const max = Math.min(p.max || this.cards.length, Math.max(0, 63 - mandatory.length));
    let paths = new Map<string, Path>([['0:0:0', { sum: 0, count: 0, smallest: 0, score: 0, indices: [] }]]);
    [...mandatory, ...this.cards].forEach((card, i) => {
      const required = i < mandatory.length;
      const safe = source === C.slayer ? this.selectionScore(card, source) : this.material(card, source);
      const cost = Number.isFinite(safe) ? safe : -10000 + this.forcedSelectionScore(card, source);
      const next = required ? new Map<string, Path>() : new Map(paths);
      const param = card.parameter ?? (source === C.slayer ? (card.location === L.EXTRA ? 1 : 6) : level(card));
      for (const value of new Set(param & 0x80000000 ? [param & 0x7fffffff] : [param & 0xffff, param >>> 16])) {
        if (!value || !Number.isFinite(cost)) continue;
        for (const prev of paths.values()) {
          const sum = prev.sum + value;
          const count = required ? prev.count : prev.count + 1;
          const smallest = required ? prev.smallest : (prev.smallest ? Math.min(prev.smallest, value) : value);
          if (!required && count > max || (mode === 0 ? sum > target : !required && sum - smallest >= target)) continue;
          const score = required ? prev.score : prev.score + cost - (source === C.slayer ? (card.location === L.EXTRA ? 90 : 45) : 240);
          const key = `${sum}:${count}:${mode === 1 ? smallest : 0}`;
          if (score > (next.get(key)?.score ?? -Infinity))
            next.set(key, { sum, count, smallest, score, indices: required ? prev.indices : [...prev.indices, i - mandatory.length] });
        }
      }
      paths = next;
    });
    const valid = [...paths.values()].filter(x =>
      (x.count >= min || mandatory.length > 0 && x.count === 0) && (mode === 0 ? x.sum === target : x.sum >= target),
    ).sort((a, b) => b.score - a.score || a.count - b.count)[0];
    if (!valid) this.fail('no safe materials satisfy the native sum');
    return this.emit({ indices: valid.indices }, `选取满足数值 ${target} 的素材`, source);
  }

  private position() {
    const c = this.prompt.card ? this.detail(this.prompt.card) : deckCard(resolvePromptCardCode(this.prompt) || this.source().code, L.MZ);
    let preferred: number = publicBattlePosition(c, this.state.cards, this.canBattle, !this.enemies.length);
    if (this.canBattle && (c.code === C.numeron || Number.isFinite(this.battleScore(c)) || c.code === C.c62)) preferred = P.ATTACK;
    if (!this.canBattle && (c.defense ?? 0) >= atk(c)) preferred = P.DEFENSE;
    const value = [preferred, preferred === P.ATTACK ? P.DEFENSE : P.ATTACK, 8, 2].find(x => this.choices.some(c => c.value === x));
    if (value === undefined) this.fail('no offered position');
    return this.chooseValue(value, '选择进攻或守备表示', c.code);
  }

  private places() {
    const places = this.prompt.places ?? [];
    const count = Math.max(1, this.prompt.count ?? 1);
    if (!integer(count, 1, places.length)) this.fail('invalid native place count');
    const code = this.source().code;
    const disallow = this.prompt.opcode === 24;
    const ranks = ordered(places, c => {
      const opposing = c.controller === 1;
      const blocked = c.location === L.SZ && this.obs.impermColumns.has(opposing ? 4 - c.sequence : c.sequence);
      if (disallow) return Number(opposing) * 100 + (c.location === L.MZ ? 15 : 0) - Math.abs(c.sequence - 2);
      const opponentSummon = code === C.kaiju || code === C.lavaGolem;
      const preferredEmz = c.location === L.MZ && code === C.seals && c.sequence >= 5;
      return Number(opposing === opponentSummon) * 100 + Number(preferredEmz) * 50 -
        (c.location === L.MZ && c.sequence >= 5 && !preferredEmz ? 12 : 0) -
        (blocked ? 1000 : 0) - (c.location === L.SZ && this.foeSpells.some(x => x.sequence + c.sequence === 4) ? 20 : 0) -
        Math.abs(c.sequence - 2);
    });
    return this.emit({ indices: ranks.slice(0, count).map(r => r.index) }, '选择原核提供的区域', code);
  }

  private declaration() {
    const p = this.physicalPrompt;
    const candidates = p.announceCards ?? p.cards ?? this.deck.main.map(code => deckCard(code));
    const legal = candidates.filter(c => {
      const f = facts({ ...c, code: artworkCode(c.code) });
      return c.code > 0 && declarable({ ...f, code: c.code }, p.filters ?? []);
    });
    const pick = ordered(legal, c => Number(c.code === this.enemyEffect?.card) * 300 +
      this.search(facts({ ...c, code: artworkCode(c.code) }), this.source().code))[0];
    if (!pick) this.fail('no legal card declaration');
    return this.emit({ value: pick.item.code }, `宣言卡名 ${artworkCode(pick.item.code)}`);
  }

  private number() {
    const offered = this.choices.map(c => ({ value: c.value, number: Number(c.label) }));
    const src = this.source().code;
    if (!offered.length || offered.some(x => !integer(x.number))) this.fail('malformed number declaration');
    const target = this.obs.levelTarget ?? this.obs.picked;
    const desired = src === C.galaxyPhoton ? (target ? this.desiredLevel(target) : 8) : src === C.seyfert ?
      ordered(offered, n => this.deck.main.reduce((best, id) => {
        const c = deckCard(id);
        return this.stock(id) && c.race === DRAGON && level(c) === n.number ? Math.max(best, this.search(c, src)) : best;
      }, -Infinity))[0].item.number : undefined;
    const picked = offered.find(x => x.number === desired) ?? (offered.length === 1 ? offered[0] : undefined);
    if (!picked) this.fail(`unrecognized number choice ${offered.map(x => x.number).join(',')}`);
    return this.chooseValue(picked.value, `选择数值 ${picked.number}`);
  }

  answer(): Decision {
    const p = this.prompt;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('native RETRY or wrong prompt owner');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        if (!p.cards) this.fail('missing native sort candidates');
        const indices = ordered(this.cards, c => p.opcode === 21 ?
          (c.code === C.tachyonPrimal || c.code === C.gold ? 230 : c.code === C.murakumo ? 210 : 150) :
          this.search(c, this.source().code)).map(x => x.index);
        return this.emit({ indices }, '安排原核触发或卡片顺序');
      }
      case 22: {
        let remaining = p.count ?? -1;
        if (!integer(remaining) || !p.cards) this.fail('invalid counter count');
        const counts = this.cards.map(c => {
          if (!integer(c.available)) this.fail('missing available counter count');
          const count = Math.min(remaining, c.available);
          remaining -= count;
          return count;
        });
        if (remaining) this.fail('insufficient counters');
        return this.emit({ counts }, '分配所需指示物');
      }
      case 23: return this.sum();
      case 132: return this.chooseValue(1, '选择石头');
      case 140: case 141: {
        const count = p.count ?? 1;
        if (!integer(count, 1, this.choices.length)) this.fail('invalid race or attribute count');
        const attr = p.opcode === 141;
        return this.emit({ indices: ordered(this.choices, o =>
          this.enemies.filter(c => faceUp(c) && !!((attr ? c.attribute ?? 0 : c.race ?? 0) & o.value)).length)
          .slice(0, count).map(x => x.index) }, '宣言相关种族或属性');
      }
      case 142: return this.declaration();
      case 143: return this.number();
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class GalaxyEyesPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly observation = new Observation();
  private readonly deck: GalaxyEyesDeck;
  private readonly trace: { turn: number; opcode: number; reason: string; code?: number }[] = [];
  private decisions = 0;

  constructor(deck: GalaxyEyesDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(section =>
      Array.isArray(section) && section.every(id => integer(id, 1, 0x7ffffffe))))
      throw new Error('GalaxyEyesPilot: expected Main, Extra and optional Side Deck IDs');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, messages: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(state.cards) || !integer(state.turn) || !integer(state.turnPlayer, 0, 1) ||
      !integer(state.phase, 0, END) || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x)))
      throw new Error('GalaxyEyesPilot: malformed visible native state');
    const view = artworkView(state);
    view.cards = view.cards.map(facts);
    this.observation.read(view, messages);
    if (!view.prompt || !state.prompt) return null;
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, this.observation, this.deck, state.prompt).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: view.prompt.opcode, reason: decision.reason, code: decision.code });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const o = this.observation;
    return {
      program: 'galaxy' as const,
      turn: o.turn,
      decisions: this.decisions,
      locks: {
        xyzExtra: !!(o.locks & Lock.XyzExtra), dragonXyzExtra: !!(o.locks & Lock.DragonXyzExtra),
        dragonSpecial: !!(o.locks & Lock.DragonSpecial), lightSpecial: !!(o.locks & Lock.LightSpecial),
        galaxySummons: !!(o.locks & Lock.GalaxySummons), noSpecial: !!(o.locks & Lock.NoSpecial),
        drawLocked: o.drawLocked, skipBattleTurn: o.skipBattleTurn,
      },
      opponentSpecialSummons: o.foeSpecials,
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
