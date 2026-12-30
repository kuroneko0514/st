import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  isBattleAttackTargetPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC as L, SHARED_POS as POS, type GuardrailCard, type GuardrailPrompt, type NativeMessage, type ParsedNativeEvent,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicMonsterEffectTax, publicRemovalInterruptionValue, publicRemovalWindowValue, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicChainNegationTargetValue, publicEffectClearsBoard,
  publicEffectFusionSummons, publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicEffectUsesOpponentFieldMaterials,
  publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue, publicProtocolProtection,
  publicSelectionDetails, type PublicEffect,
} from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, drawHandTrapScore } from './SharedUtilityPolicy.ts';

export const SPEEDROID_CARDS = {
  wingSynchron: 2254222, // 疾行机人 辉翼同调士
  kitedrake: 5772618, // 高速疾行机人 风筝龙兽
  segway: 8284390, // 疾行机人 56飞机
  imperm: 10045474, // 无限泡影
  glider: 10732060, // 高速疾行机人 滑翔骑手2飞镖式
  magicalizedFusion: 11827244, // 圆融魔术
  roulette: 12148078, // 疾行机人轮盘
  ash: 14558127, // 灰流丽
  winterBell: 14577226, // 风魔女-冬铃
  redEye: 16725505, // 疾行机人 赤目骰子
  chimes: 19362568, // 冰风之副歌
  freezeBell: 20246864, // 风魔女-冻铃
  blazar: 21123811, // 宇宙耀变龙
  hagoita: 21516908, // 高速疾行机人 马赫羽子板
  spellbook: 23314220, // 冰火之魔导书
  cork: 23361526, // 高速疾行机人 软木塞-10
  maxx: 23434538, // 增殖的G
  calledBy: 24224830, // 墓穴的指名者
  talent: 25311006, // 三战之才
  crystalBell: 25793414, // 风魔女-水晶钟
  nibiru: 27204311, // 原始生命态 尼比鲁
  scratch: 29114773, // 疾行机人刮刮乐
  accelStardust: 30983281, // 加速同调星尘龙
  thrust: 35269904, // 三战之号
  chanbara: 42110604, // 高速疾行机人 比剑骑手
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  iceBell: 43722862, // 风魔女-冰铃
  stardust: 44508094, // 星尘龙
  fuki: 50482813, // 疾行机人 吹持童子
  crystalWing: 50954680, // 水晶翼同调龙
  doubleYoyo: 53054833, // 疾行机人 双球悠悠
  taketomborg: 53932291, // 疾行机人 竹蜻蜓电子人
  fourWinds: 54603525, // 四天之龙 幻透翼同调龙
  dupligate: 58543073, // 疾行机人复制之门
  daiko: 59640711, // 疾行机人 电电大公
  crystalClear: 59765225, // 水晶幻透翼同调龙
  charge: 64880894, // 星尘充能战士
  clackernel: 65155517, // 疾行机人 碰碰球上校
  crossout: 65681983, // 抹杀之指名者
  clearWingTrap: 66002986, // 疾行机人/幻透翼奇手
  gtr: 69191257, // 翠铝之机龙
  harmonizer: 70088809, // 调和之天救龙
  snowBell: 70117860, // 风魔女-雪铃
  glassBell: 71007216, // 风魔女-玻璃铃
  gom: 72813401, // 高速疾行机人 GOM枪
  diamondBell: 73667937, // 风魔女-钻石钟
  terrortop: 81275020, // 疾行机人 贝陀螺集合体
  clearWing: 82044279, // 幻透翼同调龙
  clearWingAlt: 82044280, // 幻透翼同调龙
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  over: 84343351, // 水晶幻透翼突破同调龙
  blizzardBell: 84851250, // 风魔女-雪暴铃
  dama: 85482105, // 疾行机人 达磨打落人
  rider: 86154370, // 高速疾行机人/幻透翼骑手
  wynn: 86395581, // 风灵媒师 薇茵
  puzzle: 86943389, // 高速疾行机人 快刀乱破智游
  hound: 86976918, // 疾行机人 机械手猎犬
  recovery: 88204302, // 疾行再生
  fastDragon: 90036274, // 幻透翼疾速龙
  malong: 93125329, // 金云兽-马龙
  droll: 94145021, // 小丑与锁鸟
  bell: 96156729, // 风魔女的铃音
  marble: 96708940, // 疾行机人 弹珠机器
  turbo: 96945958, // 疾行机人 涡轮歌牌
  kendama: 97007933, // 高速疾行机人 魔剑玉
  veiler: 97268402, // 效果遮蒙者
} as const;
const C = SPEEDROID_CARDS;
const BARONNE = 84815190; // 鲜花女男爵，供自定义牌表使用。
const CHENGYING = 96633955;
const IRON_WALL = 30459350;
const RYZEAL_CROSS = 6798031;

// Printed type, level, ATK, DEF, race and attribute from the local card database.
const PRINTED: Partial<Record<number, readonly [number, number, number, number, number, number]>> = {
  [C.wingSynchron]: [0x1001021, 5, 1500, 1000, 0x20, 0x8],
  [C.kitedrake]: [0x2021, 8, 3000, 2800, 0x20, 0x8],
  [C.segway]: [0x21, 5, 1800, 0, 0x20, 0x8],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.glider]: [0x3021, 5, 1600, 2200, 0x20, 0x8],
  [C.magicalizedFusion]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.roulette]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.winterBell]: [0x2021, 7, 2400, 2000, 0x2, 0x8],
  [C.redEye]: [0x1021, 1, 100, 100, 0x20, 0x8],
  [C.chimes]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.freezeBell]: [0x21, 3, 1200, 1200, 0x2, 0x8],
  [C.blazar]: [0x2021, 12, 4000, 4000, 0x2000, 0x8],
  [C.hagoita]: [0x2021, 5, 2000, 1000, 0x20, 0x8],
  [C.spellbook]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.cork]: [0x3021, 3, 500, 1000, 0x20, 0x8],
  [C.maxx]: [0x21, 2, 500, 200, 0x800, 0x1],
  [C.calledBy]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.talent]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.crystalBell]: [0x61, 8, 2800, 2400, 0x2, 0x8],
  [C.nibiru]: [0x21, 11, 3000, 600, 0x100, 0x10],
  [C.scratch]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.accelStardust]: [0x2021, 8, 2500, 2000, 0x2000, 0x8],
  [C.thrust]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.chanbara]: [0x2021, 5, 2000, 1000, 0x20, 0x8],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.iceBell]: [0x21, 3, 1000, 1000, 0x2, 0x8],
  [C.stardust]: [0x2021, 8, 2500, 2000, 0x2000, 0x8],
  [C.fuki]: [0x1021, 4, 1000, 1000, 0x20, 0x8],
  [C.crystalWing]: [0x2021, 8, 3000, 2500, 0x2000, 0x8],
  [C.doubleYoyo]: [0x21, 4, 1400, 1400, 0x20, 0x8],
  [C.taketomborg]: [0x21, 3, 600, 1200, 0x20, 0x8],
  [C.fourWinds]: [0x2021, 7, 2500, 2000, 0x2000, 0x8],
  [C.dupligate]: [0x4, 1, 0, 0, 0x20, 0x8],
  [C.daiko]: [0x1021, 3, 1000, 1000, 0x20, 0x8],
  [C.crystalClear]: [0x2021, 10, 3000, 2500, 0x2000, 0x8],
  [C.charge]: [0x2021, 6, 2000, 1300, 0x1, 0x8],
  [C.clackernel]: [0x1000021, 2, 200, 1800, 0x20, 0x8],
  [C.crossout]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.clearWingTrap]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.gtr]: [0x2021, 9, 2700, 1800, 0x20, 0x8],
  [C.harmonizer]: [0x1021, 7, 2500, 2000, 0x2000, 0x20],
  [C.snowBell]: [0x1021, 1, 100, 100, 0x2, 0x8],
  [C.glassBell]: [0x1021, 4, 1500, 1500, 0x2, 0x8],
  [C.gom]: [0x4000021, 2, 1000, 5, 0x20, 0x8],
  [C.diamondBell]: [0x2021, 8, 2800, 2400, 0x2, 0x8],
  [C.terrortop]: [0x21, 3, 1200, 600, 0x20, 0x8],
  [artworkCode(C.clearWing)]: [0x2021, 7, 2500, 2000, 0x2000, 0x8],
  [C.purulia]: [0x21, 4, 100, 600, 0x40, 0x2],
  [C.over]: [0x2021, 12, 3500, 3000, 0x2000, 0x8],
  [C.blizzardBell]: [0x1021, 5, 1800, 1800, 0x2, 0x8],
  [C.dama]: [0x1021, 4, 200, 1600, 0x20, 0x8],
  [C.rider]: [0x2021, 11, 3500, 2000, 0x20, 0x8],
  [C.wynn]: [0x21, 5, 1850, 1500, 0x2, 0x8],
  [C.puzzle]: [0x2021, 4, 1300, 1600, 0x20, 0x8],
  [C.hound]: [0x21, 3, 800, 800, 0x20, 0x8],
  [C.recovery]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.fastDragon]: [0x1002021, 7, 2500, 2000, 0x2000, 0x8],
  [C.malong]: [0x3021, 6, 2200, 1000, 0x2000, 0x10],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.bell]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.marble]: [0x1000021, 2, 200, 100, 0x20, 0x8],
  [C.turbo]: [0x1021, 3, 800, 1200, 0x20, 0x8],
  [C.kendama]: [0x2021, 6, 2200, 1600, 0x20, 0x8],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [BARONNE]: [0x2021, 10, 3000, 2400, 0x1, 0x8],
  [CHENGYING]: [0x2021, 10, 3000, 3000, 0x800000, 0x2],
};

export interface SpeedroidDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  status?: number;
  summonType?: number;
  description?: number | string;
  direct?: boolean;
  forced?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
  overlays?: readonly number[];
  lscale?: number;
  rscale?: number;
  linkMarker?: number;
}

type Place = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
interface Prompt extends Omit<GuardrailPrompt, 'card'> {
  card?: Card | null;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  announceCards?: Card[];
  filters?: number[];
  mode?: number;
  target?: number;
  count?: number;
  forced?: boolean;
  hint?: string | number;
}

interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  counts?: readonly Record<string, number>[];
  prompt?: Prompt | null;
}

type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Action = 'normal' | 'special' | 'activate' | 'attack' | 'battle' | 'main2' | 'end' |
  'setSpell' | 'setMonster' | 'position' | 'pass' | 'shuffle';
type Source = { code: number; desc: number; card?: Card; action?: Action };
type Link = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { impermColumn?: number; disabled?: boolean; resolved?: boolean; targets?: Place[] };

const CLEAR_WING = artworkCode(C.clearWing);
const WIND = 8, MACHINE = 0x20, SPELLCASTER = 2;
const MONSTER = 1, SPELL_TRAP = 6, FUSION = 0x40, TUNER = 0x1000, SYNCHRO = 0x2000;
const XYZ = 0x800000, PENDULUM = 0x1000000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const MAIN2 = 0x100, END = 0x200;
const H = {
  discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505, hand: 506, summon: 509,
  synchro: 512, face: 514, link: 533, attack: 549, target: 551,
} as const;
const YUBEL = new Set([78371393, 4779091, 31764700, 90829280, 80453041, 47172959]);
const NIGHTMARE_PAIN = 65261141;
const MONSTER_WIPES = new Set([12580477, 53129443]); // Raigeki, Dark Hole
const SPEEDROID_MONSTERS = new Set<number>([
  C.wingSynchron, C.segway, C.redEye, C.fuki, C.doubleYoyo, C.taketomborg, C.daiko, C.clackernel,
  C.terrortop, C.dama, C.hound, C.marble, C.turbo, C.kitedrake, C.glider, C.hagoita, C.cork, C.chanbara,
  C.gom, C.rider, C.puzzle, C.kendama,
]);
const SPEEDROID_SPELLS = new Set<number>([C.roulette, C.scratch, C.recovery, C.dupligate, C.clearWingTrap]);
const WITCHES = new Set<number>([C.iceBell, C.glassBell, C.snowBell, C.freezeBell, C.blizzardBell,
  C.winterBell, C.diamondBell, C.crystalBell]);
const CLEAR_WINGS = new Set<number>([CLEAR_WING, C.fourWinds, C.fastDragon, C.crystalClear, C.over, C.rider]);
const SYNCHRO_BRIDGES = new Set<number>([CLEAR_WING, C.fourWinds, C.fastDragon, C.stardust]);
const SYNCHRO_UPGRADES = new Set<number>([C.over, C.blazar, C.crystalClear, C.crystalWing]);
const TERMINALS = new Map<number, number>([
  [C.blazar, 158], [C.over, 153], [BARONNE, 133], [C.crystalWing, 124], [C.crystalClear, 119],
  [C.rider, 96], [C.fastDragon, 93], [C.diamondBell, 89], [C.fourWinds, 86], [CLEAR_WING, 72],
  [C.stardust, 70], [C.crystalBell, 60], [CHENGYING, 103],
]);
const STAPLES = new Set<number>([C.ash, C.veiler, C.droll, C.imperm, C.nibiru, C.maxx, C.fuwalos, C.purulia]);
const SETTABLE = new Set<number>([C.imperm, C.calledBy, C.crossout, C.chimes, C.dupligate, C.clearWingTrap]);
const NO_SCORE = -Infinity;
const id = (code: number, effect: number) => code * 16 + effect;
const effectIndex = (code: number, desc: number) => desc >= id(code, 0) && desc < id(code, 16) ? desc % 16 : 0;
const integer = (n: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const validPlace = (p: Place) => !!p && integer(p.controller, 0, 1) && integer(p.location, 0, 255) && integer(p.sequence, 0, 255);
const validCard = (c: Card) => validPlace(c) && integer(c.code, 0, 0x7fffffff);
const slot = (c: Place) => `${c.controller}:${c.location}:${c.sequence}`;
const sameCard = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const face = (c: Card) => !!((c.position ?? POS.ATTACK) & POS.FACE_UP);
const disabled = (c: Card) => c.disabled ?? !!((c.status ?? 0) & 1);
const type = (c: Card) => c.type ?? PRINTED[c.code]?.[0] ?? 0;
const level = (c: Card) => type(c) & (XYZ | LINK) ? 0 : (c.level ?? PRINTED[c.code]?.[1] ?? 0) & 0xff;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[2] ?? 0);
const defense = (c: Card) => Math.max(0, c.defense ?? PRINTED[c.code]?.[3] ?? 0);
const race = (c: Card) => c.race ?? PRINTED[c.code]?.[4] ?? 0;
const attribute = (c: Card) => c.attribute ?? PRINTED[c.code]?.[5] ?? 0;
const wind = (c: Card) => !!(attribute(c) & WIND);
const tuner = (c: Card) => !!(type(c) & TUNER);
const synchro = (c: Card) => !!(type(c) & SYNCHRO);
const pendulum = (c: Card) => !!(type(c) & PENDULUM);
const boss = (c: GuardrailCard) => TERMINALS.has(c.code) || c.code === C.kitedrake;
const speedroid = (c: Card) => SPEEDROID_MONSTERS.has(c.code);
const ownMonster = (c: Card) => c.controller === 0 && c.location === L.MZ;
const gomMaterial = (c: Card) => ownMonster(c) && face(c) && wind(c) && !boss(c);
const backrow = (c: Card) => c.location === L.SZ || c.location === 0x100 || c.location === 0x200;
const spellColumn = (sequence: number) => sequence === 6 ? 0 : sequence === 7 ? 4 : sequence;
const SCALE: Readonly<Record<number, number>> = { [C.clackernel]: 8, [C.wingSynchron]: 4, [C.marble]: 1 };
const printed = (code: number, location: number = L.MZ, sequence = 0): Card =>
  ({ code, controller: 0, location, sequence, position: POS.ATTACK });
const publicCard = (c: Card) => ({
  ...c, position: c.position ?? POS.ATTACK, type: type(c), attack: attack(c), defense: defense(c),
  level: level(c), attribute: attribute(c), race: race(c), status: (c.status ?? 0) | Number(disabled(c)),
});
const descOf = (choice: Choice) => artworkDescription(choice.descriptionId ??
  (typeof choice.card?.description === 'number' ? choice.card.description : /^\d+$/.test(choice.label) ? Number(choice.label) : 0));
const rawByte = (raw: string, offset: number) => Number.parseInt(raw.slice(2 * offset, 2 * offset + 2), 16);
const rawU32 = (raw: string, offset: number) =>
  (rawByte(raw, offset) | rawByte(raw, offset + 1) << 8 | rawByte(raw, offset + 2) << 16 | rawByte(raw, offset + 3) << 24) >>> 0;
const address = (raw: string, offset: number): Place => ({
  controller: rawByte(raw, offset), location: rawByte(raw, offset + 1), sequence: rawByte(raw, offset + 2),
});
const ranked = <T>(items: readonly T[], score: (c: T, index: number) => number) =>
  items.map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
const bestScore = <T>(items: readonly T[], score: (c: T) => number) =>
  Math.max(0, ...items.map(score));

function actionOf(choice: Choice, opcode: number): Action | undefined {
  if (opcode === 16) return choice.value === -1 ? 'pass' : choice.card ? 'activate' : undefined;
  if (choice.card) {
    const label = choice.label;
    if (label.includes('通常召唤')) return 'normal';
    if (label.includes('特殊召唤')) return 'special';
    if (label.includes('发动')) return 'activate';
    if (/^(直接)?攻击/.test(label)) return 'attack';
    if (label.includes('覆盖魔法') || label.includes('盖放魔法')) return 'setSpell';
    const actions: Action[] = opcode === 11
      ? ['normal', 'special', 'position', 'setMonster', 'setSpell', 'activate'] : ['activate', 'attack'];
    return actions[choice.value & 0xffff];
  }
  const tails: Partial<Record<number, Action>> = opcode === 11
    ? { 6: 'battle', 7: 'end', 8: 'shuffle' } : { 2: 'main2', 3: 'end' };
  return tails[choice.value];
}

function combinations<T>(pool: readonly T[], min: number, max: number, visit: (group: readonly T[]) => void) {
  const group: T[] = [];
  function walk(start: number) {
    if (group.length >= min) visit(group);
    if (group.length === max) return;
    for (let i = start; i < pool.length; i++) {
      group.push(pool[i]);
      walk(i + 1);
      group.pop();
    }
  }
  if (min <= max) walk(0);
}

function synchroRecipe(code: number, materials: readonly Card[]) {
  if (materials.length < 2) return false;
  const tuners = materials.filter(tuner);
  const bodies = materials.filter(c => !tuner(c));
  switch (code) {
    case C.over:
      return bodies.length === 1 && bodies[0].code === CLEAR_WING &&
        (tuners.length >= 2 || tuners.some(synchro));
    case C.crystalClear:
      return tuners.length === 1 && synchro(tuners[0]) && bodies.length === 1 && CLEAR_WINGS.has(bodies[0].code);
    case C.blazar:
      return tuners.length === 1 && bodies.length >= 2 && materials.every(synchro);
    case C.crystalWing:
      return tuners.length === 1 && bodies.length >= 1 && bodies.every(synchro);
    case C.rider:
      return materials.length === 2 && tuners.length === 1 && wind(tuners[0]) && wind(bodies[0]) && synchro(bodies[0]);
    case C.kitedrake: case C.glider:
      return tuners.length === 1 && wind(tuners[0]) && race(tuners[0]) === MACHINE && bodies.length >= 1;
    case C.fastDragon: case C.winterBell: case C.diamondBell:
      return tuners.length === 1 && bodies.length >= 1 && bodies.every(wind);
    default:
      return tuners.length === 1 && bodies.length >= 1;
  }
}

function canSpendMaterial(card: Card, target: number) {
  if (!ownMonster(card) || !face(card)) return false;
  if (target === C.gom) return gomMaterial(card);
  if (!boss(card)) return true;
  const code = card.code;
  if (!SYNCHRO_BRIDGES.has(code)) return false;
  if (target === C.over) return code === CLEAR_WING;
  if (target === C.crystalClear) return CLEAR_WINGS.has(code);
  if (target === C.blazar || target === C.crystalWing || target === C.rider) return true;
  return code !== C.fastDragon && target === BARONNE;
}

function summonGroups(code: number, field: readonly Card[]): Card[][] {
  const target = printed(code);
  const pool = field.filter(c => canSpendMaterial(c, code));
  const result: Card[][] = [];
  if (code === C.gom) {
    combinations(pool, 2, 2, group => result.push([...group]));
  } else if (synchro(target)) {
    combinations(pool.filter(c => level(c) > 0 && level(c) < level(target)), 2, pool.length, group => {
      if (group.reduce((sum, c) => sum + level(c), 0) === level(target) && synchroRecipe(code, group)) result.push([...group]);
    });
  }
  return result;
}

type Restriction = 'wind' | 'iceExtra' | 'synchroExtra' | 'windEffects' | 'harmonizer';
type DrawEffects = { maxx: number; fuwalos: number; purulia: number };
type Lock = { kind: Restriction; until: number; chain?: number; onResolution: boolean };
function restriction(code: number, effect: number): { kind: Restriction; onResolution: boolean } | undefined {
  switch (code) {
    case C.iceBell: return effect === 0 ? { kind: 'iceExtra', onResolution: false } : undefined;
    case C.gom: return effect === 0 ? { kind: 'synchroExtra', onResolution: true } : undefined;
    case C.turbo: case C.wynn: return effect === 0 ? { kind: 'windEffects', onResolution: true } : undefined;
    case C.harmonizer: return { kind: 'harmonizer', onResolution: true };
    case C.cork: case C.bell: return { kind: 'wind', onResolution: false };
    case C.taketomborg: case C.glassBell: case C.marble: case C.hagoita:
    case C.dama: case C.clackernel: case C.wingSynchron: case C.segway:
      return effect === (code === C.hagoita ? 1 : 0) ? { kind: 'wind', onResolution: true } : undefined;
  }
  return undefined;
}

function asPublic(link: Link): PublicEffect {
  return { card: link.code, effect: effectIndex(link.code, link.desc), description: link.desc,
    location: link.location, owner: link.controller, sequence: link.sequence, key: String(link.chainIndex),
    disabled: link.disabled, resolved: link.resolved, targets: link.targets };
}

class Observations {
  turn = 0;
  private cursor = 0;
  impermColumns = new Set<number>();
  private setBackrow = new Set<string>();
  private activatingSetImperm?: number;
  chain: Link[] = [];
  solving?: Link;
  intent?: Source;
  target = 0;
  hint = 0;
  picked?: Card;
  materials: Card[] = [];
  private movedMaterials: Card[] = [];
  corkMaterials?: Card[];
  gomLevel = 0;
  gomFirst?: Card;
  die = 0;
  normalUsed = false;
  drawEffects: DrawEffects = { maxx: 0, fuwalos: 0, purulia: 0 };
  nyalus = 0;
  drawsGiven = 0;
  private summonOrigins = new Set<number>();
  private pendingNonWindSpecial = false;
  nonWindSpecial = false;
  baronneSpent = false;
  attacker?: Card;
  defender?: Place;
  pendingSummon?: Card;
  specialOrigins = new Map<string, number>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  revealedEffects = new Set<number>();
  rejectedSummons = new Map<number, string>();
  locks: Lock[] = [];
  protectedSlots = new Map<string, { code: number; effect: boolean; battle: boolean }>();

  drawCost(origins: readonly number[], normal = false) {
    if (this.used.has('droll-resolved')) return 0;
    return (normal ? 0 : this.drawEffects.maxx +
      (origins.some(location => location === L.DECK || location === L.EXTRA) ? this.drawEffects.fuwalos : 0) +
      (origins.some(location => location === L.GY || location === L.BANISHED) ? this.nyalus : 0)) +
      (origins.includes(L.HAND) ? this.drawEffects.purulia : 0);
  }

  start(intent?: Source) {
    this.intent = intent;
    this.target = intent?.action === 'special' && intent.card?.location === L.EXTRA ? intent.code : 0;
    this.hint = 0;
    this.picked = undefined;
    this.materials = [];
    this.movedMaterials = [];
    this.gomLevel = 0;
    this.gomFirst = undefined;
    this.die = 0;
  }

  private newTurn(turn: number) {
    this.turn = turn;
    this.chain = [];
    this.solving = undefined;
    this.start();
    this.normalUsed = false;
    this.drawEffects = { maxx: 0, fuwalos: 0, purulia: 0 };
    this.nyalus = 0;
    this.drawsGiven = 0;
    this.impermColumns.clear();
    this.activatingSetImperm = undefined;
    this.summonOrigins.clear();
    this.pendingNonWindSpecial = false;
    this.nonWindSpecial = false;
    this.used.clear();
    this.enemyUsed.clear();
    this.revealedEffects.clear();
    this.rejectedSummons.clear();
    this.attacker = undefined;
    this.defender = undefined;
    this.pendingSummon = undefined;
    this.locks = this.locks.filter(lock => lock.until >= turn);
  }

  private register(link: Link, resolved: boolean, ownTurn: boolean) {
    const rule = restriction(link.code, effectIndex(link.code, link.desc));
    if (!rule || rule.onResolution !== resolved) return;
    const until = rule.kind === 'harmonizer' ? this.turn + (ownTurn ? 2 : 1) : this.turn;
    this.locks.push({ ...rule, until, chain: resolved ? undefined : link.chainIndex });
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (state.turn < this.turn || history.length < this.cursor) throw new Error('SpeedroidPilot: cumulative native history regressed');
    const fresh = history.slice(this.cursor);
    for (const { opcode, raw } of fresh) {
      if (typeof raw !== 'string' || !/^(?:[0-9a-f]{2})+$/i.test(raw) || rawByte(raw, 0) !== opcode)
        throw new Error('SpeedroidPilot: malformed native message');
      const lengths: Partial<Record<number, number>> = { 2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 64: 9, 70: 17,
        72: 2, 73: 2, 75: 2, 76: 2, 110: 9 };
      const length = lengths[opcode];
      if (length !== undefined && raw.length !== length * 2 && !(opcode === 2 && raw.length === 2))
        throw new Error(`SpeedroidPilot: malformed native message ${opcode}`);
      if (opcode === 131 && (raw.length < 6 || raw.length !== 6 + 2 * rawByte(raw, 2)))
        throw new Error('SpeedroidPilot: malformed dice result');
      if (opcode === 83 && (raw.length < 4 || raw.length !== 4 + 8 * rawByte(raw, 1)))
        throw new Error('SpeedroidPilot: malformed native target list');
    }
    let turns = fresh.filter(m => m.opcode === 40).length;
    let ownTurn = state.turnPlayer === 0;
    if (!turns && state.turn !== this.turn) this.newTurn(state.turn);
    for (const message of artworkMessages(fresh)) {
      const { raw, opcode } = message;
      if (opcode === 40) {
        const turn = state.turn - --turns;
        if (turn > this.turn) this.newTurn(turn);
        ownTurn = rawByte(raw, 1) === 0;
      }
      if (opcode === 2 && raw.length === 14 && rawByte(raw, 1) === 3 && rawByte(raw, 2) === 0)
        this.hint = rawU32(raw, 3);
      if (opcode === 2 && raw.length === 14 && rawByte(raw, 1) === 10 && rawU32(raw, 3) === RYZEAL_CROSS)
        this.revealedEffects.add(RYZEAL_CROSS);
      // TOSS_DICE carries the player and the number of results before the dice values.
      if (opcode === 131 && rawByte(raw, 2) === 1) this.die = rawByte(raw, 3);
      if (opcode === 110) {
        const from = address(raw, 1);
        const card = state.cards.find(c => slot(c) === slot(from));
        this.attacker = card && { ...card, direct: this.attacker && sameCard(card, this.attacker) && this.attacker.direct };
        const to = address(raw, 5);
        this.defender = to.location ? to : undefined;
      }
      if (opcode === 83) {
        const link = this.solving ?? this.chain.at(-1);
        if (link && !link.resolved) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < rawByte(raw, 1); i++) {
            const target = address(raw, 2 + i * 4);
            if (!targets.some(t => slot(t) === slot(target))) targets.push(target);
          }
          link.targets = targets;
        }
      }
      if ([60, 62, 64].includes(opcode)) {
        const c = { code: artworkCode(rawU32(raw, 1) & 0x7fffffff), ...address(raw, 5) };
        this.pendingSummon = c;
        if (opcode === 62 && c.controller === 0) {
          const origin = this.specialOrigins.get(slot(c)) ?? (this.intent?.code === c.code ? this.intent.card?.location : undefined);
          this.summonOrigins.add(origin ?? 0);
          const visible = state.cards.find(x => sameCard(c, x));
          if (attribute(visible ?? c) && !wind(visible ?? c)) this.pendingNonWindSpecial = true;
        }
        if (opcode === 60 && c.controller === 0 && !(this.solving?.code === C.gom || this.intent?.code === C.gom))
          this.normalUsed = true;
        if (opcode === 62 && c.controller === 0 && synchro(c)) {
          const materials = this.movedMaterials.length ? this.movedMaterials : this.materials;
          if (c.code === C.cork) this.corkMaterials = materials.length ? [...materials] : undefined;
          const effect = materials.some(x => x.code === C.snowBell) && wind(c);
          const battle = materials.some(x => x.code === C.freezeBell) && wind(c);
          if (effect || battle) this.protectedSlots.set(slot(c), { code: c.code, effect, battle });
          this.movedMaterials = [];
          this.materials = [];
        }
      }
      if (opcode === 61 && this.pendingSummon?.controller === 0) this.drawsGiven += this.drawCost([L.HAND], true);
      if (opcode === 63 && this.summonOrigins.size) {
        this.drawsGiven += this.drawCost([...this.summonOrigins]);
        this.nonWindSpecial ||= this.pendingNonWindSpecial;
      }
      if ([61, 63, 65, 74].includes(opcode)) {
        this.pendingSummon = undefined;
        this.summonOrigins.clear();
        this.pendingNonWindSpecial = false;
      }
      if (opcode === 50) {
        const from = address(raw, 5), to = address(raw, 9), code = artworkCode(rawU32(raw, 1) & 0x7fffffff);
        if (from.location === L.MZ && slot(from) !== slot(to)) {
          this.specialOrigins.delete(slot(from));
          this.protectedSlots.delete(slot(from));
          if (from.controller === 0 && code === BARONNE) this.baronneSpent = false;
        }
        if (to.location === L.MZ && from.location !== L.MZ) this.specialOrigins.set(slot(to), from.location);
        if (from.controller === 0 && (rawU32(raw, 13) & 0x80008) === 0x80008)
          this.movedMaterials.push({ code, ...from });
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
      for (const event of parseNativeMessages([message])) {
        switch (event.kind) {
          case 'chaining':
            const wasSet = event.location === L.SZ && this.setBackrow.delete(`${event.controller}:${event.sequence}`);
            if (event.code === C.imperm && event.location === L.SZ && event.sequence < 5 &&
                (wasSet || this.activatingSetImperm === event.sequence))
              (event as Link).impermColumn = event.controller === 0 ? event.sequence : 4 - event.sequence;
            this.activatingSetImperm = undefined;
            this.chain.push(event);
            if (event.controller === 0) {
              const index = effectIndex(event.code, event.desc);
              this.used.add(`${event.code}:${index}`);
              if (event.code === BARONNE && index === 1) this.baronneSpent = true;
              this.register(event, false, ownTurn);
            } else this.enemyUsed.add(`${event.code}:${effectIndex(event.code, event.desc)}:${event.location}`);
            break;
          case 'chain_solving':
            this.solving = this.chain.find(c => c.chainIndex === event.chainIndex);
            break;
          case 'chain_negated': {
            const link = this.chain.find(c => c.chainIndex === event.chainIndex);
            if (link) link.disabled = true;
            if (opcode === 75) this.locks = this.locks.filter(lock => lock.chain !== event.chainIndex);
            break;
          }
          case 'chain_solved': {
            const link = this.chain.find(c => c.chainIndex === event.chainIndex);
            if (link && !link.disabled && !link.resolved) {
              if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
              if (link.controller === 0) this.register(link, true, ownTurn);
              else if (link.code === C.maxx) this.drawEffects.maxx++;
              else if (link.code === C.fuwalos) this.drawEffects.fuwalos++;
              else if (link.code === C.purulia) this.drawEffects.purulia++;
              else if (link.code === DRAW_HAND_TRAPS.nyalus) this.nyalus++;
              if (link.code === C.droll) this.used.add('droll-resolved');
            }
            if (link) link.resolved = true;
            if (this.solving === link) this.solving = undefined;
            break;
          }
          case 'chain_end':
            this.chain = [];
            this.solving = undefined;
            this.locks = this.locks.map(lock => ({ ...lock, chain: undefined }));
            this.start();
            break;
        }
      }
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === L.SZ && ((c.position ?? 0) & 10))
      .map(c => `${c.controller}:${c.sequence}`));
    this.cursor = history.length;
  }
}

interface Position {
  field: Card[];
  grave: Card[];
  hand: readonly Card[];
  extra: number[];
  used: ReadonlySet<number>;
  windOnly: boolean;
  normal: boolean;
}

class Policy {
  private readonly own: Card[];
  private readonly hand: Card[];
  private readonly field: Card[];
  private readonly grave: Card[];
  private readonly enemies: Card[];
  private readonly foes: Card[];
  private readonly publicCards: ReturnType<typeof publicCard>[];
  private readonly choices: Choice[];
  private readonly pool: Card[];
  private readonly selected: Card[];
  private readonly source: Source;
  private readonly chains: PublicEffect[];
  private readonly ownTurn: boolean;
  private readonly free: number;
  private readonly goingSecond: boolean;
  private readonly quasar: boolean;
  private readonly masterDuel: boolean;
  private readonly hint: number;
  private readonly routeCache = new Map<string, number>();

  constructor(private readonly s: State, private readonly p: Prompt, private readonly obs: Observations,
    private readonly deck: SpeedroidDeck) {
    this.own = s.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === L.HAND);
    this.field = this.own.filter(c => c.location === L.MZ);
    this.grave = this.own.filter(c => c.location === L.GY);
    this.enemies = s.cards.filter(c => c.controller === 1 && (c.location === L.MZ || backrow(c)));
    this.foes = this.enemies.filter(c => c.location === L.MZ);
    this.publicCards = s.cards.map(publicCard);
    this.choices = p.choices ?? [];
    this.pool = (p.cards ?? []).map(c => this.detail(c));
    this.selected = (p.selected ?? []).map(c => this.detail(c));
    this.ownTurn = s.turnPlayer === 0;
    this.free = this.mainZones(this.field);
    this.goingSecond = this.ownTurn && s.turn > 1 && s.phase < MAIN2;
    this.quasar = deck.extra.includes(C.blazar);
    this.masterDuel = deck.main.includes(C.harmonizer);
    this.chains = obs.chain.map(asPublic);
    this.hint = typeof p.hint === 'number' ? p.hint : obs.hint;
    const fromDescription = Math.floor((p.description ?? 0) / 16);
    const current = obs.solving ?? obs.intent ?? obs.chain.at(-1);
    const code = resolvePromptCardCode({ ...p, card: p.card ?? undefined }) ||
      (PRINTED[fromDescription] ? fromDescription : 0) || current?.code || 0;
    this.source = {
      code, desc: p.description ?? (current?.code === code ? current.desc : undefined) ?? 0,
      card: p.card ?? (obs.intent?.code === code ? obs.intent.card : undefined),
      action: obs.intent?.code === code ? obs.intent.action : undefined,
    };
  }

  private detail(card: Card) { return publicSelectionDetails(card, this.s.cards); }

  private fail(message: string): never {
    throw new Error(`SpeedroidPilot T${this.s.turn} opcode ${this.p.opcode} source ${this.source.code}: ${message}`);
  }

  private emit(answer: Answer, reason: string, code = this.source.code): Decision {
    return { answer, reason, code: code || undefined };
  }

  private value(value: number, reason: string, code = this.source.code) {
    if (!this.choices.some(c => c.value === value)) this.fail(`native choice ${value} was not offered`);
    return this.emit({ value }, reason, code);
  }

  private has(code: number, cards = this.hand) {
    return cards.some(c => c.code === code);
  }

  private used(code: number, index = 0) { return this.obs.used.has(`${code}:${index}`); }

  private inventory(location: typeof L.DECK | typeof L.EXTRA) {
    const visible = this.own.filter(c => c.location === location);
    const count = this.s.counts?.[0]?.[String(location)];
    if (visible.length || count === 0) return visible.filter(c => c.code && (location === L.DECK || (type(c) & EXTRA_TYPES) !== 0));
    const list = (location === L.DECK ? this.deck.main : this.deck.extra).map((code, index) => printed(code, location, index));
    for (const c of this.own) {
      const index = list.findIndex(x => x.code === c.code);
      if (index >= 0) list.splice(index, 1);
    }
    return list;
  }

  private extra() { return this.inventory(L.EXTRA).map(c => c.code); }

  private mainZones(field: readonly Card[]) { return 5 - field.filter(c => c.sequence < 5).length; }

  private summonBoardKey() {
    return this.field.map(c => [slot(c), c.code, level(c), type(c), attribute(c), face(c), disabled(c)].join(':')).sort().join('|');
  }

  private banishOpen() {
    return !this.s.cards.some(c => c.code === IRON_WALL && backrow(c) && face(c) && !disabled(c));
  }

  private lock(kind: Restriction) { return this.obs.locks.some(lock => lock.kind === kind); }

  private permits(c: Card, fromExtra = c.location === L.EXTRA) {
    return (!this.lock('wind') || wind(c)) &&
      (!fromExtra || (!this.lock('iceExtra') || wind(c) && level(c) >= 5 && !(type(c) & LINK)) &&
        (!this.lock('synchroExtra') || synchro(c)));
  }

  private body(c: Card, field: readonly Card[], lv = level(c), extra = false): Card | undefined {
    const firstFree = [0, 1, 2, 3, 4, ...(extra ? [5, 6] : [])]
      .find(sequence => !field.some(x => x.sequence === sequence));
    if (firstFree === undefined) return;
    return { ...c, controller: 0, location: L.MZ, level: lv, sequence: firstFree, position: POS.ATTACK };
  }

  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(publicCard(c), this.obs.enemyUsed,
      { mode, targeted, cards: this.publicCards, chains: this.chains.filter(x => !x.resolved),
        revealedEffects: this.obs.revealedEffects, proactive: this.ownTurn });
  }

  private removalWindow(c: Card, mode: RemovalMode) {
    const context = { mode, targeted: true, cards: this.publicCards,
      chains: this.chains.filter(x => !x.resolved), revealedEffects: this.obs.revealedEffects };
    return Math.max(publicRemovalWindowValue(publicCard(c), this.obs.enemyUsed, context),
      publicRemovalInterruptionValue(publicCard(c), context));
  }

  private context() {
    return { chains: this.chains, cards: this.publicCards, turnPlayer: this.s.turnPlayer,
      phase: this.s.phase, lp: this.s.lp, enemyUsed: this.obs.enemyUsed,
      plannedSpecialSummons: this.free > 0 && !(this.drawPressure() > 0 && this.drawStop()) };
  }

  private liveEnemy() {
    // An activation negate can only answer the current link. An earlier
    // opposing link cannot justify negating a friendly effect on top of it.
    const top = this.chains.at(-1);
    if (top?.owner !== 1 || top.disabled || top.resolved || publicFieldEffectAlreadyNegated(top, this.publicCards)) return;
    return top;
  }

  private counteredEnemy() {
    const code = this.source.code;
    const own = this.obs.chain.findLast(link => link.controller === 0 && link.code === code && !link.resolved);
    if (!own) return this.liveEnemy();
    const previous = this.obs.chain.find(link => link.chainIndex === own.chainIndex - 1);
    return previous?.controller === 1 ? asPublic(previous) : undefined;
  }

  private enemyCard(effect: PublicEffect) {
    return this.s.cards.find(c => c.controller === 1 && c.code === effect.card &&
      c.location === effect.location && c.sequence === effect.sequence) ??
      { ...printed(effect.card, effect.location), controller: 1 };
  }

  private threat(effect = this.liveEnemy()) {
    if (!effect || publicProtocolProtection(effect, this.context())) return 0;
    const assessed = assessPublicEffect(effect, this.context());
    const stopsOurStarter = this.ownTurn && this.chains.some(c => c.owner === 0 && !c.disabled) &&
      [C.ash, C.veiler, C.imperm, C.nibiru, C.droll, C.maxx, C.fuwalos].some(code => code === effect.card);
    const endangersBoss = effect.targets?.some(t => this.field.some(c => boss(c) && slot(c) === slot(t)));
    const fusionThreat = publicEffectUsesOpponentFieldMaterials(effect) && this.field.some(boss)
      ? 35 : publicEffectFusionSummons(effect) ? 15 : 0;
    return assessed.priority + fusionThreat + (endangersBoss ? 32 : 0) + (stopsOurStarter ? 65 : 0);
  }

  private negation(code: number, index: number) {
    const enemy = this.liveEnemy();
    if (!enemy) return NO_SCORE;
    const threat = this.threat(enemy);
    if (threat <= 0) return NO_SCORE;
    const activation = code !== C.ash && code !== C.chimes;
    if (activation && publicActivationNegationProtected(enemy, this.context())) return NO_SCORE;
    const target = this.enemyCard(enemy);
    const monster = !!(type(target) & MONSTER) || [L.HAND, L.MZ, L.DECK, L.EXTRA, L.BANISHED].some(
      location => enemy.location === location) && !(type(target) & SPELL_TRAP);
    switch (code) {
      case C.ash: return threat >= 33 ? 162 + threat / 4 +
        (this.ownTurn && [C.maxx, C.fuwalos, C.purulia].some(code => code === enemy.card) ? 52 : 0) : NO_SCORE;
      case C.chimes: return threat >= 25 ? 167 + threat / 4 : NO_SCORE;
      case C.crystalWing: return monster && threat >= 28 ? 177 + threat / 4 : NO_SCORE;
      case C.crystalClear: return index === 1 && !monster && threat >= 25 ? 187 + threat / 4 : NO_SCORE;
      case CLEAR_WING: return monster && threat >= 26 ? 183 + threat / 4 : NO_SCORE;
      case C.stardust: return threat >= 25 ? 176 + threat / 4 : NO_SCORE;
      case C.over: case BARONNE: case C.blazar: return threat >= 44 ? 149 + threat / 4 : NO_SCORE;
      default: return NO_SCORE;
    }
  }

  private extraValue(code: number) {
    const finish = TERMINALS.get(code);
    if (code === C.blazar && this.quasar) return 210;
    if (code === C.crystalClear && this.masterDuel) return 132;
    if (code === C.rider) {
      const options = this.extra().filter(id => id !== code && level(printed(id)) === 7 && wind(printed(id)) && synchro(printed(id)));
      return (new Set(options).size >= 2 ? 111 : 76) + (this.goingSecond && this.enemies.length ? 25 : 0);
    }
    if (finish !== undefined) {
      if (code === C.fastDragon && this.foes.some(c => this.isExtraMonster(c))) return finish + 21;
      if (code === C.fourWinds && this.foes.some(c => face(c) && this.removal(c, 'destroy', false) > 45)) return finish + 32;
      if (code === C.diamondBell && this.field.some(c => c.code === C.snowBell)) return finish + 12;
      return finish;
    }
    switch (code) {
      case C.kitedrake: return this.enemies.length ? 82 + Math.min(73, this.kiteValue()) : 32;
      case C.chanbara: return this.goingSecond && !this.foes.length
        ? (this.s.lp[1] <= 4600 ? 170 : 94) : this.goingSecond ? 67 : 24;
      case C.glider: return 57;
      case C.cork: return 63;
      case C.gtr: return 63;
      case C.accelStardust: return 64;
      case C.winterBell: return this.extra().includes(C.diamondBell) || this.extra().includes(C.crystalWing) ? 56 : 40;
      case C.malong: return this.enemies.length ? 54 : 36;
      case C.hagoita: return 42;
      case C.charge: return 58;
      case C.puzzle: return 37;
      case C.kendama: return this.goingSecond ? 53 : 30;
      case C.gom: return 49;
      default: return 0;
    }
  }

  private boardValue(field: readonly Card[]) {
    const copies = new Map<number, number>();
    return field.reduce((value, c) => {
      const count = copies.get(c.code) ?? 0;
      copies.set(c.code, count + 1);
      const weight = boss(c) ? this.extraValue(c.code) : synchro(c) || c.code === C.gom ? this.extraValue(c.code) / 2 : 8;
      return value + weight * (disabled(c) ? 0.26 : count > 0 ? 0.78 : 1);
    }, 0);
  }

  private addGrave(field: readonly Card[], c: Card) {
    const sequence = Math.max(-1, ...field.map(x => x.sequence)) + 1;
    const base = PRINTED[c.code] ? printed(c.code, L.GY, sequence) : { ...c, location: L.GY, sequence };
    return [...field, base];
  }

  private position(): Position {
    return { field: this.field, grave: this.grave, hand: this.hand, extra: this.extra(), normal: this.ownTurn && !this.obs.normalUsed,
      windOnly: this.lock('wind'),
      used: new Set([C.cork, C.glider, C.gtr, C.accelStardust, C.daiko, C.hagoita, C.dama].filter(code =>
        this.used(code, code === C.hagoita || code === C.dama ? 1 : 0))) };
  }

  private canAdjust(c: Card) {
    return c.code !== C.redEye && speedroid(c) && face(c) && level(c) > 0 && !boss(c);
  }

  private redEyePositions(pos: Position) {
    return pos.field.filter(c => this.canAdjust(c)).flatMap(c =>
      [1, 2, 3, 4, 5, 6].filter(lv => lv !== level(c)).map(lv => ({
        ...pos, field: pos.field.map(x => sameCard(c, x) ? { ...x, level: lv } : x),
      })));
  }

  private afterSummon(pos: Position, code: number, group: readonly Card[]): Position[] {
    const remaining = pos.field.filter(c => !group.some(x => sameCard(x, c)));
    const summon = this.body(printed(code, L.EXTRA), remaining, level(printed(code)), true);
    if (!summon) return [];
    const field = [...remaining, summon];
    const grave = group.filter(c => !pendulum(c)).reduce((end, c) => this.addGrave(end, c), pos.grave);
    const extra = [...pos.extra];
    extra.splice(extra.indexOf(code), 1);
    const next: Position = { ...pos, field, grave, extra };
    if (pos.used.has(code)) return [next];
    const used = new Set([...pos.used, code]);
    if (code === C.cork && !this.obs.nonWindSpecial && !group.some(c => !speedroid(c) || pendulum(c)) &&
        this.mainZones(field) >= group.length) {
      const revived = group.reduce((board, c) => [...board, this.body(printed(c.code), board)!], field);
      // The same materials reappear with their printed levels and fresh effects.
      const revivedPosition = { ...next, field: revived, used, windOnly: true, grave: grave.slice(0, pos.grave.length) };
      const adjusted = group.some(c => c.code === C.redEye) ? this.redEyePositions(revivedPosition) : [];
      return [revivedPosition, ...adjusted, next];
    }
    let candidates: Card[] = [];
    let sends: Position[] = [];
    if (code === C.glider) candidates = grave.filter(c => !tuner(c) && wind(c) && synchro(c) && level(c) <= 7);
    if (code === C.accelStardust) candidates = grave.filter(c => tuner(c) && level(c) <= 2);
    if (code === C.gtr) {
      const tuners = this.inventory(L.DECK).filter(c => tuner(c) && race(c) === MACHINE);
      if (field.some(c => PRINTED[c.code] && level(c) !== PRINTED[c.code]?.[1])) candidates = tuners;
      sends = ranked(tuners, c => this.dump(c)).slice(0, 2).map(({ item }) =>
        ({ ...next, used, grave: this.addGrave(grave, item) }));
    }
    return [next, ...sends, ...ranked(candidates, c => this.reviveBase(c)).slice(0, 3).flatMap(({ item }) => {
      const revived = this.body(item, field);
      if (!revived || pos.windOnly && !wind(item) || !this.permits(item, false)) return [];
      const revival = { ...next, used, field: [...field, revived], grave: grave.filter(c => !sameCard(item, c)) };
      return item.code === C.redEye ? [revival, ...this.redEyePositions(revival)] : [revival];
    })];
  }

  private routeExtensions(pos: Position): Position[] {
    const paths: Position[] = [];
    if (this.mainZones(pos.field) < 1) return paths;
    const deploy = (c: Card, effect = 0, normal = false, lockWind = false, cost?: Card) => {
      if (!normal && (!this.permits(c, false) || pos.windOnly && !wind(c))) return;
      const add = this.body(c, pos.field);
      if (!add) return;
      const next = { ...pos, field: [...pos.field, add],
        hand: pos.hand.filter(x => !sameCard(x, c)), grave: pos.grave.filter(x => !sameCard(x, c) && (!cost || !sameCard(x, cost))),
        used: effect ? new Set([...pos.used, effect]) : pos.used,
        normal: normal ? false : pos.normal, windOnly: pos.windOnly || lockWind };
      paths.push(next);
      if (c.code === C.redEye) paths.push(...this.redEyePositions(next));
    };
    // These are visible resources with predictable levels. Unknown searches
    // and roulette outcomes are left to the actual native prompts.
    const distinct = (cards: readonly Card[]) => [...new Map(cards.map(c => [c.code, c])).values()];
    if (pos.normal) {
      const normals = distinct(pos.hand.filter(c => speedroid(c) && level(c) <= 4 &&
        (c.code === C.redEye || !tuner(c))));
      for (const c of normals.slice(0, 3)) deploy(c, 0, true);
    }
    if (pos.field.some(c => face(c) && wind(c))) {
      for (const code of [C.turbo, C.taketomborg]) {
        const c = pos.hand.find(x => x.code === code);
        if (c && !pos.used.has(code) && !this.used(code)) deploy(c, code);
      }
    }
    const hagoita = pos.grave.find(c => c.code === C.hagoita);
    if (hagoita && !pos.used.has(C.hagoita) && pos.field.some(c => face(c) && tuner(c) && speedroid(c)))
      deploy(hagoita, C.hagoita, false, true);
    const daiko = pos.grave.find(c => c.code === C.daiko);
    if (daiko && !pos.used.has(C.daiko)) {
      const tuners = distinct([...pos.grave, ...pos.hand].filter(c => c.code !== C.daiko && speedroid(c) && tuner(c)));
      for (const c of ranked(tuners, c => this.reviveBase(c)).slice(0, 2)) deploy(c.item, C.daiko, false, false, daiko);
    }
    return paths;
  }

  private route(pos: Position, depth: number, extensions = 0): number {
    const present = this.boardValue(pos.field);
    if (!depth) return present;
    const key = JSON.stringify([depth, extensions, pos.normal, pos.windOnly, pos.extra, [...pos.used].sort(),
      pos.field.map(c => [c.code, c.sequence, level(c), type(c), disabled(c), face(c)]),
      pos.grave.map(c => [c.code, c.sequence, level(c), type(c)]), pos.hand.map(c => c.code)]);
    const known = this.routeCache.get(key);
    if (known !== undefined) return known;
    if (this.routeCache.size >= 4000) return present;
    let best = present;
    if (extensions && !pos.field.some(c => c.code === C.blazar)) {
      for (const next of this.routeExtensions(pos)) {
        best = Math.max(best, present * 0.19 + this.route(next, depth, extensions - 1) * 0.81);
      }
    }
    for (const code of new Set(pos.extra)) {
      const c = printed(code, L.EXTRA);
      if (!synchro(c) || pos.windOnly && !wind(c) || !this.permits(c)) continue;
      for (const materials of summonGroups(code, pos.field)) {
        for (const next of this.afterSummon(pos, code, materials)) {
          // Discount upgrades that require another action and are interruptible.
          best = Math.max(best, present * 0.13 + this.route(next, depth - 1, extensions) * 0.87);
        }
      }
    }
    this.routeCache.set(key, best);
    return best;
  }

  private plannedBoard(pos: Position, depth = 2) {
    if (!this.ownTurn || this.drawPressure()) return this.route(pos, depth);
    if (this.quasar && pos.extra.includes(C.blazar)) return this.route(pos, Math.max(depth, 3), 2);
    const canUpgrade = pos.extra.includes(C.over) || pos.extra.includes(C.crystalClear);
    return this.route(pos, depth, canUpgrade && pos.field.some(x => synchro(x)) ? 1 : 0);
  }

  private summonGain(code: number, required: readonly Card[] = [], exact?: readonly Card[]) {
    const pos = this.position();
    if (!this.permits(printed(code, L.EXTRA))) return NO_SCORE;
    // The current command is authoritative for a visible Extra Deck card.
    if (!pos.extra.includes(code)) pos.extra.push(code);
    const groups = exact ? [exact] : summonGroups(code, pos.field)
      .filter(group => required.every(c => group.some(x => sameCard(x, c))));
    const base = this.boardValue(pos.field);
    let best = NO_SCORE;
    for (const group of groups) {
      for (const next of this.afterSummon(pos, code, group)) {
        const improvement = this.plannedBoard(next) - base;
        const removalBonus = code === C.kitedrake ? this.kiteValue() * 0.55
          : code === C.fourWinds ? bestScore(this.foes, c => face(c) ? this.removal(c, 'destroy', false) * 0.22 : 0)
          : code === BARONNE ? bestScore(this.enemies, c => this.removal(c) * 0.18) : 0;
        const protection = group.some(c => c.code === C.snowBell) && boss(printed(code)) ? 13 : 0;
        const followup = (code === C.cork ? 26 : code === C.glider || code === C.gtr || code === C.charge ? 13 : 5) +
          group.filter(c => c.code === C.dama && !this.used(C.dama, 1) || c.code === C.malong && this.enemies.length > 0).length * 13;
        const quasarPiece = this.quasar && pos.extra.includes(C.blazar) && [C.cork, C.puzzle, C.hagoita, C.glider, C.charge]
          .some(piece => piece === code) && !pos.field.some(c => c.code === code && !group.some(x => sameCard(c, x))) ? 9 : 0;
        best = Math.max(best, improvement + removalBonus + protection + followup + quasarPiece);
      }
    }
    return best;
  }

  private bodyGain(c: Card, lv = level(c), replaces?: Card, normal = false) {
    const pos = this.position();
    if (replaces) {
      pos.field = pos.field.filter(x => !sameCard(x, replaces));
      pos.grave = this.addGrave(pos.grave, replaces);
    }
    const add = this.body(c, pos.field, lv);
    if (!add || !normal && !this.permits(c, false)) return 0;
    const next = { ...pos, field: [...pos.field, add], normal: pos.normal && !normal,
      hand: pos.hand.filter(x => !sameCard(x, c)), grave: pos.grave.filter(x => !sameCard(x, c)) };
    const variations = c.code === C.redEye && !disabled(c) ? this.redEyePositions(next) : [];
    const score = Math.max(this.plannedBoard(next), ...variations.map(x => this.plannedBoard(x)));
    return Math.max(0, score - this.boardValue(pos.field));
  }

  private levelGain(c: Card, lv: number) {
    if (lv < 1 || lv === level(c)) return 0;
    const pos = this.position();
    const next = { ...pos, field: pos.field.map(x => sameCard(x, c) ? { ...x, level: lv } : x) };
    return this.plannedBoard(next) - this.plannedBoard(pos) + this.openedUpgrade(pos.field, next.field, c, pos.extra);
  }

  private openedUpgrade(before: readonly Card[], after: readonly Card[], changed: Card, extra = this.extra()) {
    if (!this.maySpendDraws([L.EXTRA], true)) return 0;
    return Math.max(0, ...extra.filter(code => SYNCHRO_UPGRADES.has(code) && this.permits(printed(code, L.EXTRA)) &&
      summonGroups(code, after).some(group => group.some(c => sameCard(c, changed))) && !summonGroups(code, before).length)
      .map(code => code === C.blazar ? 43 : code === C.over ? 33 : 27));
  }

  private shift(c: Card, levels: readonly number[]) {
    return Math.max(...levels.map(lv => this.levelGain(c, lv)));
  }

  private reviveBase(c: Card) {
    if (boss(c)) return this.extraValue(c.code) + 55;
    if (c.code === C.redEye && this.field.some(x => this.canAdjust(x))) return 126;
    if (c.code === C.terrortop && !this.used(C.terrortop) && !this.lockedSearch()) return 126;
    if (c.code === C.snowBell) return 105;
    if (c.code === C.hagoita) return 91;
    return 60 + (tuner(c) ? 19 : 0) + attack(c) / 300;
  }

  private revive(c: Card) {
    return this.permits(c, false) ? this.reviveBase(c) + this.bodyGain(c) * 0.65 : NO_SCORE;
  }

  private lockedSearch() {
    return this.obs.used.has('droll-resolved');
  }

  private drawPressure() {
    const { maxx, fuwalos, purulia } = this.obs.drawEffects;
    return this.lockedSearch() ? 0 : maxx + fuwalos + purulia + this.obs.nyalus;
  }

  private drawStop(field = this.field) {
    const active = field.filter(c => face(c) && !disabled(c));
    if (active.some(c => [C.over, C.blazar, C.crystalWing, C.crystalClear, C.fastDragon, CLEAR_WING, C.stardust, BARONNE]
      .some(code => code === c.code))) return true;
    if (active.some(c => c.code === C.rider) && this.riderTargets().some(c => this.riderTargetValue(c) >= 85))
      return true;
    const traps = this.own.filter(c => c.location === L.HAND || backrow(c));
    return traps.some(c => c.code === C.imperm ||
      c.code === C.clearWingTrap && active.some(x => wind(x) && synchro(x)) ||
      c.code === C.dupligate && this.grave.some(wind) ||
      c.code === C.chimes && active.some(x => WITCHES.has(x.code)));
  }

  private maySpendDraws(origins: readonly number[], establishesStop = false, normal = false) {
    if (!this.ownTurn || !this.drawPressure()) return true;
    const cost = this.obs.drawCost(origins, normal);
    if (!cost) return true;
    const ready = this.drawStop();
    const limit = this.drawPressure() >= 2 ? 2 : 3;
    if (ready) return this.goingSecond && establishesStop && this.obs.drawsGiven + cost <= limit;
    // A final direct Synchro can cross the budget once to avoid ending with
    // only material bodies. An extender must leave room for that finish.
    return establishesStop ? this.obs.drawsGiven <= limit : this.obs.drawsGiven + cost <= limit;
  }

  private effectOrigins(c: Card, index: number): readonly number[] {
    switch (c.code) {
      case C.iceBell: case C.freezeBell: case C.dama: case C.segway: case C.turbo:
        return c.location === L.HAND && index === 0 ? [L.HAND] : [];
      case C.snowBell: case C.harmonizer: return c.location === L.HAND ? [L.HAND] : [];
      case C.taketomborg: case C.bell: case C.roulette: return [L.DECK];
      case C.daiko: {
        const tuners = [...this.hand, ...this.grave].filter(x => x.code !== C.daiko && speedroid(x) && tuner(x) && this.permits(x, false));
        return [...new Set(tuners.map(x => x.location))];
      }
      case C.doubleYoyo: return [L.GY];
      case C.glider: case C.accelStardust: return index === 0 ? [L.GY] : c.code === C.accelStardust ? [L.EXTRA] : [];
      case C.hagoita: case C.kendama: case C.dupligate: return index === 1 ? [L.GY] : [];
      case C.recovery: case C.chimes: return index === 0 ? [L.GY] : [];
      case C.wingSynchron: case C.magicalizedFusion: return index === 0 ? [L.EXTRA] : [];
      case C.fastDragon: return index === 0 ? [L.SZ] : [];
      case C.over: case C.hound: case C.rider: return index === 1 ? [L.EXTRA] : [];
      case C.clackernel: return index === 1 ? [...new Set([...this.grave, ...this.hand, ...this.inventory(L.DECK)]
        .filter(x => x.code === C.clackernel && !sameCard(c, x)).map(x => x.location))] : [];
      case C.wynn: return index === 1 ? [L.HAND] : [];
      case C.winterBell: return index === 1 ? [L.HAND] : [];
      case BARONNE: case C.crystalBell: return index === 2 || c.code === C.crystalBell && index === 1 ? [L.GY] : [];
      default: return [];
    }
  }

  private normal(c: Card, additional = false) {
    const forced = guardNormalSummon(c.code, level(c), c.code === C.blizzardBell &&
      this.field.every(x => face(x) && WITCHES.has(x.code)));
    if (forced !== undefined || !this.ownTurn || this.free < 1 || this.obs.normalUsed && !additional) return NO_SCORE;
    if (!this.maySpendDraws([L.HAND], false, true)) return NO_SCORE;
    const gain = this.bodyGain(c, level(c), undefined, true) * 0.65;
    if (!disabled(c)) {
      switch (c.code) {
        case C.terrortop: return 119 + gain;
        case C.marble: return 115 + gain;
        case C.hound: return 104 + gain;
        case C.doubleYoyo: return (this.grave.some(x => speedroid(x) && level(x) <= 3) ? 126 : 48) + gain;
        case C.glassBell: return 126 + gain;
        case C.redEye: return (this.field.some(x => this.canAdjust(x)) ? 128 : 18) + gain;
        case C.fuki: return (this.field.some(wind) ? 95 : 42) + gain;
      }
    }
    if (speedroid(c) || WITCHES.has(c.code)) return (gain > 0 ? 73 + gain : 18 + attack(c) / 100);
    return NO_SCORE;
  }

  private search(c: Card, source: number) {
    const duplicates = this.hand.filter(x => x.code === c.code).length;
    let value: number;
    switch (c.code) {
      case C.terrortop: value = this.field.length === 0 ? 160 : this.obs.normalUsed ? 65 : 117; break;
      case C.taketomborg: value = this.field.some(wind) && !this.used(C.taketomborg)
        ? (this.field.some(x => speedroid(x) && !tuner(x)) ? 158 : 136) : 79; break;
      case C.redEye: value = !this.obs.normalUsed && this.field.some(x => speedroid(x) && !tuner(x)) ? 138 : 76; break;
      case C.daiko: value = this.grave.some(x => speedroid(x) && tuner(x) && x.code !== c.code) ? 99 : 73; break;
      case C.dama: value = this.used(C.dama) ? 63 : 126; break;
      case C.doubleYoyo: value = !this.obs.normalUsed && this.grave.some(x => speedroid(x) && level(x) <= 3) ? 140 : 74; break;
      case C.hound: value = this.obs.normalUsed ? 71 : 112; break;
      case C.marble: value = this.obs.normalUsed ? 62 : 120; break;
      case C.turbo: value = this.field.some(wind) ? 137 : 82; break;
      case C.segway: value = this.field.some(wind) ? 113 : 65; break;
      case C.wingSynchron: value = this.has(C.clackernel, this.own.filter(backrow)) ||
        this.has(C.marble, this.own.filter(backrow)) ? 153 : 77; break;
      case C.clackernel: value = this.has(C.wingSynchron) || this.grave.some(x => speedroid(x) || SPEEDROID_SPELLS.has(x.code)) ? 126 : 75; break;
      case C.fuki: value = this.field.some(wind) ? 94 : 68; break;
      case C.iceBell: value = this.field.length === 0 && !this.used(C.iceBell) ? 166 : 72; break;
      case C.snowBell: value = this.field.filter(wind).length >= 2 && this.field.every(wind) ? 165 : 110; break;
      case C.freezeBell: value = this.field.length && this.field.every(x => WITCHES.has(x.code)) ? 140 : 78; break;
      case C.glassBell: value = this.obs.normalUsed ? 89 : 128; break;
      case C.blizzardBell: value = this.has(C.freezeBell) && this.field.every(x => WITCHES.has(x.code)) ? 111 : 66; break;
      case C.recovery: value = this.grave.some(speedroid) && this.free && !this.used(C.recovery) ? 144 : 90; break;
      case C.scratch: value = this.hand.some(x => speedroid(x) || SPEEDROID_SPELLS.has(x.code)) && !this.used(C.scratch) ? 123 : 84; break;
      case C.roulette: value = !this.used(C.roulette) && this.hand.length > 1 && this.free ? 108 : 76; break;
      case C.dupligate: value = this.grave.some(c => synchro(c) && wind(c)) ? 108 : 83; break;
      case C.clearWingTrap: value = this.field.some(c => wind(c) && synchro(c)) ? 128 : 68; break;
      case C.talent: value = !this.used(C.talent) ? 127 : 45; break;
      case C.imperm: value = 96; break;
      default: value = STAPLES.has(c.code) ? 91 : 64;
    }
    if (source === C.glassBell && c.code === C.snowBell && !duplicates && this.field.filter(wind).length >= 2) value += 30;
    if (this.drawPressure() && !duplicates) {
      if (c.code === C.clearWingTrap && this.field.some(x => wind(x) && synchro(x))) value += 75;
      if (c.code === C.dupligate && this.grave.some(wind)) value += 40;
      if (c.code === C.roulette && !this.maySpendDraws([L.DECK]) ||
          c.code === C.recovery && !this.maySpendDraws([L.GY])) value -= 55;
    }
    return value - 57 * duplicates - (this.used(c.code) && ![C.redEye, C.snowBell, C.taketomborg].some(code => code === c.code) ? 24 : 0);
  }

  private dump(c: Card) {
    switch (c.code) {
      case C.daiko: return this.used(C.daiko) ? 45 : this.grave.some(x => speedroid(x) && tuner(x) && x.code !== c.code) ? 163 : 128;
      case C.turbo: return this.goingSecond && this.field.length > 1 ? 128 : 77;
      case C.dupligate: return this.field.some(x => level(x) > 1) ? 154 : 88;
      case C.clearWingTrap: return this.field.some(x => synchro(x) && wind(x)) ? 139 : 64;
      case C.recovery: return this.s.turn > 1 ? 102 : 67;
      case C.redEye: return this.has(C.doubleYoyo) || this.grave.some(x => x.code === C.daiko) ? 116 : 63;
      case C.hound: return 92;
      case C.winterBell: return 98;
      case C.hagoita: return 137;
      case C.glider: return this.field.some(x => CLEAR_WINGS.has(x.code)) ? 132 : 81;
      case C.malong: return this.enemies.length ? 159 : 70;
      default: return 35;
    }
  }

  private spend(c: Card) {
    if (ownMonster(c) && boss(c)) return NO_SCORE;
    if (c.location === L.HAND) return 148 - this.search(c, this.source.code) + this.dump(c) / 3;
    return 91 - this.dump(c) / 4 - attack(c) / 120 + (disabled(c) ? 28 : 0);
  }

  private turboCost(c: Card) {
    if (c.controller !== 0 || c.location !== L.GY || !speedroid(c) || !(type(c) & MONSTER)) return NO_SCORE;
    return 130 - this.reviveBase(c) / 2 - (boss(c) ? 150 : c.code === C.daiko && !this.used(C.daiko) ? 45 : 0);
  }

  private segwayTarget(c: Card) {
    if (c.controller !== 1 || c.location !== L.MZ || !face(c) || !attack(c) ||
        !publicMonsterTargetable(publicCard(c), this.context())) return NO_SCORE;
    const weakened = { ...c, attack: Math.max(0, attack(c) - 600) };
    const opensAttack = this.field.some(x => (x.position ?? POS.ATTACK) === POS.ATTACK &&
      this.battleTarget(x, weakened) > 0 && this.battleTarget(x, c) <= 0);
    return 40 + attack(c) / 60 + (opensAttack ? 80 : 0) - ((c.position ?? POS.ATTACK) === POS.DEFENSE ? 30 : 0);
  }

  private gomPair(a: Card, b: Card) {
    if (!speedroid(a) || !speedroid(b) || a.code === b.code) return NO_SCORE;
    // Either card may be the one sent to the GY. Reward the weaker outcome first.
    const first = this.search(a, C.gom) + this.dump(b) * 0.62;
    const second = this.search(b, C.gom) + this.dump(a) * 0.62;
    return Math.min(first, second) * 0.75 + Math.max(first, second) * 0.25;
  }

  private gomPairValue(lv: number, available = this.inventory(L.DECK)) {
    let best = NO_SCORE;
    combinations(available.filter(speedroid), 2, 2, ([a, b]) => {
      if (level(a) + level(b) === lv) best = Math.max(best, this.gomPair(a, b));
    });
    return best;
  }

  private gomCost(c: Card) {
    if (!synchro(c) || !wind(c)) return NO_SCORE;
    const copies = this.extra().filter(code => code === c.code).length;
    // A second copy costs little. The unique bridge to Over and every unique
    // end-board card stay in the Extra Deck while there is a usable alternative.
    if (copies <= 1 && boss(c)) return NO_SCORE;
    const reserve = copies > 1 ? 0 : c.code === C.cork ? 125
      : c.code === C.glider ? 85 : c.code === C.gtr ? 62 : c.code === C.hagoita ? 54 : 20;
    const quasarReserve = this.quasar && copies <= 1 && this.extra().includes(C.blazar) &&
      [C.cork, C.hagoita, C.puzzle].some(code => code === c.code) ? 85 : 0;
    return this.gomPairValue(level(c)) - reserve - quasarReserve;
  }

  private corkRevives() {
    const materials = this.obs.corkMaterials;
    if (!materials) return this.free >= 2 && this.grave.filter(speedroid).length >= 2;
    const available = [...this.grave];
    return materials.length >= 2 && this.free >= materials.length && materials.every(c => {
      const match = available.findIndex(x => x.code === c.code && speedroid(x));
      if (match < 0) return false;
      available.splice(match, 1);
      return true;
    });
  }

  private corkRevivalValue() {
    if (!this.corkRevives() || !this.maySpendDraws([L.GY])) return 0;
    const materials = this.obs.corkMaterials;
    if (!materials) return 145;
    const pos = this.position(), grave = [...pos.grave];
    let field = pos.field;
    for (const material of materials) {
      const index = grave.findIndex(c => c.code === material.code);
      const body = this.body(printed(material.code), field);
      if (index < 0 || !body) return 0;
      grave.splice(index, 1);
      field = [...field, body];
    }
    const next = { ...pos, field, grave, windOnly: true, used: new Set([...pos.used, C.cork]) };
    const routes = materials.some(c => c.code === C.redEye) ? [next, ...this.redEyePositions(next)] : [next];
    const gain = Math.max(...routes.map(x => this.plannedBoard(x))) - this.boardValue(pos.field);
    return 108 + Math.max(0, Math.min(120, gain));
  }

  private isExtraMonster(c: Card) {
    const origin = this.obs.specialOrigins.get(slot(c));
    return origin === undefined ? !!(type(c) & EXTRA_TYPES) : origin === L.EXTRA;
  }

  private reflects(c: Card) {
    const pain = this.enemies.some(x => x.code === NIGHTMARE_PAIN && face(x) && !disabled(x));
    return face(c) && (REFLECT_DAMAGE_MONSTERS.has(c.code) && !disabled(c) || pain && YUBEL.has(c.code));
  }

  private battleTarget(attacker: Card, defender: Card) {
    if (this.reflects(defender)) return NO_SCORE;
    const defenderPower = (defender.position ?? POS.ATTACK) & 12 ? defense(defender) : attack(defender);
    const extraAttack = attacker.code === C.chanbara && !disabled(attacker) ? 200
      : attacker.code === C.crystalWing && !disabled(attacker) && level(defender) >= 5 && face(defender) ? attack(defender)
      : attacker.code === C.puzzle && !disabled(attacker) && this.isExtraMonster(defender) ? attack(attacker) : 0;
    const power = attack(attacker) + extraAttack;
    const protectedAttacker = this.obs.protectedSlots.get(slot(attacker));
    if (face(defender) && (power < defenderPower || power === defenderPower &&
        ((defender.position ?? POS.ATTACK) & 12 || boss(attacker) &&
          !(protectedAttacker?.code === attacker.code && protectedAttacker.battle)))) return NO_SCORE;
    const value = publicBattleAttackValue({ ...publicCard(attacker), attack: power }, publicCard(defender),
      { cards: this.publicCards });
    if (value <= 0) return NO_SCORE;
    const piercing = attacker.code === C.kendama && !disabled(attacker);
    const damage = (defender.position ?? POS.ATTACK) & 12 && !piercing ? 0 : power - defenderPower;
    return (damage >= this.s.lp[1] ? 400 : 0) + value + this.removal(defender, 'destroy', false) / 5;
  }

  private swing(c: Card, direct = c.direct ?? false) {
    const power = attack(c) + (c.code === C.chanbara && !disabled(c) ? 200 : 0);
    if (!this.ownTurn || this.s.turn < 2 || power <= 0) return NO_SCORE;
    if (direct || !this.foes.length) return power >= this.s.lp[1] ? 430 : 77 + power / 60;
    return Math.max(...this.foes.map(target => this.battleTarget(c, target)));
  }

  private directDamage(windBoost = 0) {
    return this.field.filter(c => (c.position ?? POS.ATTACK) === POS.ATTACK).reduce((total, c) => {
      const power = attack(c) + (wind(c) ? windBoost : 0);
      return total + (c.code === C.chanbara && !disabled(c) ? power * 2 + 600 : power);
    }, 0);
  }

  private lethal() {
    return this.goingSecond && !this.foes.length && this.directDamage() >= this.s.lp[1];
  }

  private kiteValue() {
    const negate = this.enemies.filter(c => face(c) && !disabled(c)).reduce((total, c) =>
      total + publicNegationTargetValue(publicCard(c), { ...this.context(), targeted: false }) * 0.28 +
        (this.reflects(c) ? 45 : 0), 0);
    const wipe = this.enemies.reduce((total, c) => total + Math.max(0, this.removal(c, 'destroy', false)) * 0.36, 0) -
      this.own.filter(c => (ownMonster(c) && c.code !== C.kitedrake || backrow(c)) && face(c))
        .reduce((total, c) => total + (boss(c) ? 170 : 23), 0) - this.own.filter(c => backrow(c) && !face(c)).length * 27;
    return Math.max(0, negate, wipe);
  }

  private kitedrakeWipe() {
    if (this.field.some(c => c.code !== C.kitedrake && boss(c))) return false;
    const wipe = this.enemies.reduce((total, c) => total + Math.max(0, this.removal(c, 'destroy', false)) +
      (this.reflects(c) ? 48 : 0), 0);
    const ownLoss = this.own.filter(c => (ownMonster(c) || backrow(c)) && c.code !== C.kitedrake).reduce((total, c) =>
      total + (boss(c) ? 200 : c.code === C.dama && !this.used(C.dama, 1) ? 14 : 47), 0);
    const negate = this.enemies.filter(c => face(c) && !disabled(c)).reduce((total, c) =>
      total + Math.max(0, publicNegationTargetValue(publicCard(c), { ...this.context(), targeted: false })) +
        (this.reflects(c) ? 74 : 0), 0);
    return wipe > ownLoss + negate * 0.82;
  }

  private bestRevival(cards: readonly Card[]) { return bestScore(cards.filter(c => this.permits(c, false)), c => this.revive(c)); }

  private extraEffectAllowed(c: Card) {
    if (this.lock('windEffects') && (type(c) & MONSTER) && !wind(c) && !backrow(c)) return false;
    return !(this.lock('harmonizer') && c.location === L.MZ && !synchro(c) &&
      (type(c) & EXTRA_TYPES || this.obs.specialOrigins.get(slot(c)) === L.EXTRA));
  }

  private quickGain(c: Card, accel = false) {
    const base = this.boardValue(this.field);
    if (accel) {
      if (!this.extra().includes(C.stardust) || !this.permits(printed(C.stardust, L.EXTRA))) return 0;
      const pos = this.position();
      const rest = pos.field.filter(x => !sameCard(c, x));
      const replacement = this.body(printed(C.stardust), rest, 8, true);
      if (!replacement) return 0;
      pos.field = [...rest, replacement];
      pos.extra = pos.extra.filter(code => code !== C.stardust);
      return this.route(pos, 1) - base;
    }
    return bestScore([...this.hand, ...this.grave], x => this.fourWindsTuner(x, c));
  }

  private threatened(c: Card, enemy = this.liveEnemy()) {
    return !!enemy && (publicEffectThreatensFieldTarget(enemy) || MONSTER_WIPES.has(enemy.card) || publicEffectClearsBoard(enemy)) &&
      (enemy.targets?.some(t => slot(t) === slot(c)) || MONSTER_WIPES.has(enemy.card) || publicEffectClearsBoard(enemy));
  }

  private extraSummonZones(field: readonly Card[]) {
    const haveExtra = field.some(x => x.sequence >= 5);
    const foeExtra = this.foes.filter(x => x.sequence >= 5).length;
    return this.mainZones(field) + Number(!haveExtra && foeExtra < 2);
  }

  private riderTargets() {
    return this.inventory(L.EXTRA).filter(c => level(c) === 7 && wind(c) && synchro(c) && this.permits(c));
  }

  private riderTargetValue(c: Card) {
    const removal = c.code === C.fourWinds && this.foes.some(x => face(x) && (type(x) & 0x20) &&
      this.removal(x, 'destroy', false) > 0) ? 55 : 0;
    return this.extraValue(c.code) + removal;
  }

  private riderWindow(c: Card) {
    if (this.ownTurn || ![4, MAIN2].includes(this.s.phase)) return NO_SCORE;
    const room = Math.min(2, this.extraSummonZones(this.field.filter(x => !sameCard(x, c))));
    const targets = ranked(this.riderTargets(), x => this.riderTargetValue(x));
    const picks = targets.filter((x, i) => i === targets.findIndex(y => x.item.code === y.item.code)).slice(0, room);
    if (!picks.length) return NO_SCORE;
    const live = picks.reduce((value, pick) => value + pick.score, 0);
    const targeted = this.threatened(c) && !publicEffectClearsBoard(this.liveEnemy()!);
    return live >= this.extraValue(C.rider) + 30 || targeted ? 166 + Math.min(55, live / 5) : NO_SCORE;
  }

  private fourWindsTuner(c: Card, source?: Card) {
    if (c.controller !== 0 || ![L.HAND, L.GY].some(loc => loc === c.location) || !tuner(c) || !wind(c) ||
        level(c) > 4 || !this.permits(c, false) || !this.maySpendDraws([c.location])) return NO_SCORE;
    const body = this.body({ ...c, disabled: true }, this.field);
    if (!body) return NO_SCORE;
    const next = [...this.field, body];
    const gain = Math.max(0, ...this.extra().filter(code => wind(printed(code)) && synchro(printed(code)) &&
      this.permits(printed(code, L.EXTRA))).flatMap(code => summonGroups(code, next).filter(g => g.some(x => sameCard(x, body)))
      .map(group => this.extraValue(code) - this.boardValue(group) + (source && group.some(x => sameCard(x, source)) &&
        this.threatened(source) ? Math.min(40, this.extraValue(source.code) / 2) : 0))));
    const followUp = gain > 20 || c.code === C.cork || defense(c) >= 1400 ||
      this.field.some(x => !tuner(x) && wind(x) && this.extra().some(code => synchro(printed(code)) &&
        level(x) + level(c) === level(printed(code))));
    const threatened = source && this.threatened(source);
    return gain + (followUp ? this.reviveBase(c) / 5 + defense(c) / 160 : 0) +
      (threatened && !publicEffectClearsBoard(this.liveEnemy()!) ? 24 : 0) - this.obs.drawCost([c.location]) * 14;
  }

  private harmonizerRevealCount(pool = this.inventory(L.EXTRA)) {
    const available = pool.filter(synchro);
    const destroy = this.foes.some(x => this.removal(x, 'destroy', false) >= 60);
    if (available.length >= 5 && destroy) return 5;
    const malong = available.some(x => x.code === C.malong) &&
      this.enemies.some(x => face(x) && this.removal(x, 'return') >= 50);
    return available.length >= 3 && (malong || available.some(x => this.extCost(x) > 70)) ? 3 : 1;
  }

  private unblockedSpell(c: Card, scale = false) {
    if (backrow(c)) return !this.obs.impermColumns.has(spellColumn(c.sequence));
    if (c.location !== L.HAND || !scale && !(type(c) & SPELL_TRAP) || type(c) & 0x80000) return true;
    const occupied = this.own.filter(backrow);
    return (scale ? [0, 4] : [0, 1, 2, 3, 4]).some(seq => !this.obs.impermColumns.has(seq) &&
      !occupied.some(x => spellColumn(x.sequence) === seq));
  }

  private effect(c: Card, desc: number): number {
    if (!this.extraEffectAllowed(c) || c.location === L.MZ && disabled(c) || !this.unblockedSpell(c)) return NO_SCORE;
    if (c.code === C.crystalBell && desc === id(C.winterBell, 0)) return this.winterBurnValue();
    const index = effectIndex(c.code, desc);
    const origins = this.effectOrigins(c, index);
    if (origins.length && !origins.some(location => this.maySpendDraws([location]))) return NO_SCORE;
    const enemy = this.liveEnemy(), threat = this.threat(enemy);
    const foeRemovable = bestScore(this.enemies, x => this.removal(x));
    const deck = this.inventory(L.DECK);
    const hand = c.location === L.HAND;
    const trigger = c.location === L.MZ || c.location === L.GY || c.location === L.EXTRA || c.location === L.BANISHED;
    const allowance = guardGenericEffectYn(c.code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies.length > 0,
      foeGyLength: this.s.cards.filter(x => x.controller === 1 && x.location === L.GY).length,
    });
    if (allowance === false) return NO_SCORE;
    switch (c.code) {
      case CHENGYING:
        if (!this.banishOpen() || c.controller !== 0) return NO_SCORE;
        if (desc === 96) return this.grave.length ? 200 : NO_SCORE;
        return (desc === 221 || desc === id(CHENGYING, 0)) && this.enemies.length &&
          this.s.cards.some(x => x.controller === 1 && x.location === L.GY) ? 223 : NO_SCORE;
      case C.terrortop: return this.lockedSearch() ? NO_SCORE : 248;
      case C.iceBell: return index === 0 && hand ? this.field.length === 0 && this.free && this.permits(c, false) ? 310 : NO_SCORE : 221;
      case C.glassBell: return this.lockedSearch() ? NO_SCORE : 247;
      case C.snowBell: return hand && this.permits(c, false) ? 187 + this.bodyGain(c) * 0.24 : NO_SCORE;
      case C.freezeBell:
        return index === 0 ? this.permits(c, false) && this.free ? 150 + this.bodyGain(c) * 0.26 : NO_SCORE
          : this.levelGain(c, level(c) + 1) > 5 ? 209 : NO_SCORE;
      case C.blizzardBell:
        return this.s.lp[1] <= 500 || hand && this.has(C.diamondBell, this.field)
          ? 180 : hand && this.obs.normalUsed ? 70 : NO_SCORE;
      case C.taketomborg: {
        if (!trigger || this.used(C.taketomborg)) return NO_SCORE;
        const available = deck.filter(x => tuner(x) && speedroid(x));
        const gain = bestScore(available, x => this.bodyGain(x, level(x), c));
        if (available.some(x => x.code === C.redEye) && this.field.some(x => !sameCard(x, c) && speedroid(x) && !tuner(x))) return 235;
        return gain > 0 ? 155 + gain * 0.55 : NO_SCORE;
      }
      case C.redEye: return this.field.some(x => this.canAdjust(x) &&
        this.shift(x, [1, 2, 3, 4, 5, 6]) > 4) ? 249 : NO_SCORE;
      case C.dama:
        if (index === 1) return !this.lockedSearch() ? 249 : NO_SCORE;
        if (!this.permits(c, false) || !this.free) return NO_SCORE;
        return (this.field.length === 0 && this.has(C.terrortop) ? 35 : 143) + this.bodyGain(c) * 0.4;
      case C.segway:
        if (hand && index === 0) return this.permits(c, false) && this.free ? 149 + this.bodyGain(c) * 0.4 : NO_SCORE;
        return c.location === L.MZ && this.foes.some(x => this.segwayTarget(x) > 0) ? 157 : NO_SCORE;
      case C.marble: return backrow(c) && index === 0 && !desc ? 112 : this.lockedSearch() && c.location === L.MZ ? NO_SCORE : 239;
      case C.hound:
        if (index === 0) return 240;
        return this.free && this.grave.some(x => x.code !== C.hound && speedroid(x) && this.extra().some(code =>
          code !== x.code && speedroid(printed(code)) && synchro(printed(code)) && level(printed(code)) === level(x)))
          ? 126 : NO_SCORE;
      case C.doubleYoyo: return this.free ? 222 + this.bestRevival(this.grave.filter(x => speedroid(x) && level(x) <= 3)) * 0.35 : NO_SCORE;
      case C.fuki:
        if (index === 0) return this.lockedSearch() ? NO_SCORE : 211;
        return bestScore(this.field.filter(x => wind(x) && level(x) >= 3), x => this.levelGain(x, level(x) - 2)) > 5 ? 206 : NO_SCORE;
      case C.daiko:
        return this.free && this.bestRevival([...this.grave, ...this.hand].filter(x => speedroid(x) && tuner(x) && x.code !== c.code))
          ? 191 : NO_SCORE;
      case C.turbo: {
        if (hand && index === 0) return this.free && this.permits(c, false) ? 162 + this.bodyGain(c) * 0.45 : NO_SCORE;
        if (c.location !== L.GY || !this.goingSecond || this.lethal()) return NO_SCORE;
        const costs = this.grave.filter(x => !sameCard(x, c) && Number.isFinite(this.turboCost(x)));
        if (!costs.length) return NO_SCORE;
        if (!this.foes.length) return this.directDamage(800) >= this.s.lp[1] ? 275 : NO_SCORE;
        return costs.some(x => !boss(x)) && this.field.some(x => wind(x) && (x.position ?? POS.ATTACK) === POS.ATTACK &&
          this.foes.some(y => this.battleTarget({ ...x, attack: attack(x) + 800 }, y) >
            Math.max(0, this.battleTarget(x, y)))) ? 189 : NO_SCORE;
      }
      case C.cork: return this.corkRevives() && this.maySpendDraws([L.GY]) ||
        !this.lockedSearch() && deck.some(x => SPEEDROID_SPELLS.has(x.code)) ? 259 : NO_SCORE;
      case C.gom:
        if (index === 0) return this.hand.some(x => wind(x) && this.normal(x, true) > 60) ? 184 : NO_SCORE;
        return bestScore(this.inventory(L.EXTRA), x => this.gomCost(x)) > 0 ? 230 : NO_SCORE;
      case C.glider:
        if (index === 0) return this.free ? 246 : NO_SCORE;
        return !this.ownTurn && this.field.some(x => x.code === CLEAR_WING && !disabled(x)) &&
          this.foes.some(x => face(x) && level(x) > 0 && level(x) < 5) ? 176 : NO_SCORE;
      case C.hagoita:
        if (index === 1) return this.free && this.permits(c, false) ? 191 + this.bodyGain(c) * 0.27 : NO_SCORE;
        return this.hagoitaGain(c) > 15 ? 210 : NO_SCORE;
      case C.kendama:
        if (index === 1) return this.free && this.permits(c, false) && (this.obs.normalUsed || !this.hand.some(x => this.normal(x) > 45))
          ? 114 + this.bodyGain(c) * 0.55 : NO_SCORE;
        return this.s.lp[1] <= 500 ? 380 : this.goingSecond && !this.lethal() ? 111 : NO_SCORE;
      case C.chanbara: return index === 0 || !this.lockedSearch() ? 233 : NO_SCORE;
      case C.puzzle: return index === 0 || !this.lockedSearch() ? 212 : NO_SCORE;
      case C.kitedrake: return index === 0
        ? this.kiteValue() > 10 && (this.foes.some(face) || this.enemies.some(c => backrow(c) && face(c)) ||
          this.kitedrakeWipe()) ? 265 : NO_SCORE : !this.lockedSearch() ? 221 : NO_SCORE;
      case C.fastDragon: {
        if (index === 0) {
          const bodies = this.field.filter(x => face(x) && level(x) > 0 && !boss(x));
          const hasPair = bodies.some(a => speedroid(a) && tuner(a) &&
            bodies.some(b => !sameCard(a, b) && !tuner(b) && level(a) + level(b) === 7));
          return hasPair && this.summonGain(C.fastDragon) > 22 ? 190 : NO_SCORE;
        }
        if (index === 2) return 169;
        return this.fieldNegate(c, enemy, threat);
      }
      case CLEAR_WING: return this.negation(c.code, index);
      case C.crystalWing: return this.negation(c.code, index);
      case C.crystalClear: {
        if (index === 1) return this.negation(c.code, index);
        if (index === 2) return !this.lockedSearch() ? 224 : NO_SCORE;
        if (!enemy || !(type(this.enemyCard(enemy)) & MONSTER || enemy.location === L.MZ || enemy.location === L.HAND)) return NO_SCORE;
        const aimedHere = enemy.targets?.some(t => slot(t) === slot(c));
        return aimedHere || publicEffectUsesOpponentFieldMaterials(enemy) || publicEffectClearsBoard(enemy) || this.s.phase >= 8 && this.s.phase < MAIN2 &&
          attack(this.enemyCard(enemy)) >= 1700 ? 202 : NO_SCORE;
      }
      case C.over: return index === 1 ? 245 : this.negation(c.code, index);
      case C.blazar:
        if (index === 0) return this.negation(c.code, index);
        if (index === 1) return this.obs.pendingSummon?.controller === 1 &&
          (this.isExtraMonster(this.obs.pendingSummon) || attack(this.obs.pendingSummon) >= 2300) ? 182 : NO_SCORE;
        if (index === 2 && this.obs.attacker?.controller === 1) {
          const def = this.obs.defender && this.field.find(x => slot(x) === slot(this.obs.defender!));
          const incoming = attack(this.obs.attacker);
          return !def && incoming > 0 || def && (boss(def) || incoming - attack(def) >= this.s.lp[0]) ? 183 : NO_SCORE;
        }
        return NO_SCORE;
      case BARONNE:
        if (index === 0) return foeRemovable > 10 ? 202 : NO_SCORE;
        if (index === 1) return !this.obs.baronneSpent ? this.negation(c.code, index) : NO_SCORE;
        return this.obs.baronneSpent && this.grave.some(x => level(x) <= 9 && this.permits(x, false) &&
          (boss(x) || this.ownTurn && this.revive(x) >= 150)) ? 136 : NO_SCORE;
      case C.rider:
        if (index === 0) return this.grave.some(wind) &&
          (foeRemovable > 10 || this.grave.filter(x => synchro(x) && !boss(x)).length >= 2) ? 205 : NO_SCORE;
        return index === 1 ? this.riderWindow(c) : NO_SCORE;
      case C.fourWinds: {
        if (index === 0) return this.foes.some(x => face(x) && (type(x) & 0x20) && this.removal(x, 'destroy', false) > 0) ? 251 : NO_SCORE;
        const value = enemy && this.free && !(publicEffectClearsBoard(enemy) && this.quickGain(c) < 55) ? this.quickGain(c) : 0;
        return value >= 17 ? 140 + Math.min(62, value / 2) : NO_SCORE;
      }
      case C.gtr: return index === 0 || foeRemovable > 10 ? 246 : NO_SCORE;
      case C.charge: return this.lockedSearch() ? NO_SCORE : 222;
      case C.malong:
        if (index === 1) return this.enemies.some(x => face(x) && this.removal(x, 'return') > 0) ? 225 : NO_SCORE;
        return this.shift(c, [level(c) - 1, level(c) + 1]) > 8 ? 201 : NO_SCORE;
      case C.harmonizer: {
        const pool = this.inventory(L.EXTRA).filter(synchro);
        if (enemy?.location !== L.MZ || !this.free || !this.permits(c, false) || !pool.length) return NO_SCORE;
        const count = this.harmonizerRevealCount(pool);
        const bounce = count >= 3 && pool.some(x => x.code === C.malong) ?
          Math.max(0, ...this.enemies.filter(face).map(x => this.removal(x, 'return'))) : 0;
        const destroy = count >= 5 ? Math.max(0, ...this.foes.map(x => this.removal(x, 'destroy', false))) : 0;
        const lockLoss = this.field.filter(x => !disabled(x) && !synchro(x) &&
          (type(x) & EXTRA_TYPES || this.obs.specialOrigins.get(slot(x)) === L.EXTRA)).length * 55 +
          Number(this.inventory(L.EXTRA).some(x => x.code === C.gom) && this.field.filter(gomMaterial).length >= 2) * 15;
        const gain = this.bodyGain(c) + bounce * 0.9 + destroy * 0.7 - lockLoss;
        return gain >= 57 ? 130 + Math.min(95, gain / 2) : NO_SCORE;
      }
      case C.accelStardust:
        if (index === 0) return this.free && this.bestRevival(this.grave.filter(x => tuner(x) && level(x) <= 2)) ? 244 : NO_SCORE;
        return this.quickGain(c, true) >= 28 ? 179 + this.quickGain(c, true) / 3 : NO_SCORE;
      case C.stardust: return index === 1 || desc === 221 && c.location === L.GY && this.s.phase === 512 ?
        239 : this.negation(c.code, index);
      case C.winterBell:
        if (index === 0) return this.winterBurnValue();
        return this.free && this.hand.some(x => (speedroid(x) || WITCHES.has(x.code)) && this.bodyGain(x) >= 35) ? 143 : NO_SCORE;
      case C.diamondBell:
        if (desc === id(C.diamondBell, 0)) return this.grave.some(x => WITCHES.has(x.code) && attack(x) > 0) ? 209 : NO_SCORE;
        return this.enemies.some(x => (x.location !== L.MZ || publicMonsterTargetable(publicCard(x), this.context())) &&
          this.removal(x) > 5) ? 209 : NO_SCORE;
      case C.crystalBell:
        if (index > 0) return this.free > 1 ? 216 : NO_SCORE;
        return this.copyTargets().some(x => this.copyValue(x) > 36) ? 145 : NO_SCORE;
      case C.wynn:
        if (index === 1) return this.free && this.permits(c, false) ? 129 : NO_SCORE;
        return !this.lockedSearch() && this.hand.some(x => !sameCard(c, x) && wind(x)) &&
          (this.field.length === 0 && !this.has(C.terrortop) && !this.has(C.iceBell) || !this.obs.normalUsed && this.hand.length >= 3)
          ? 198 : NO_SCORE;
      case C.bell:
        return this.free && this.field.some(x => WITCHES.has(x.code)) && this.permits(printed(C.glassBell), false)
          ? 195 : NO_SCORE;
      case C.spellbook:
        return !this.lockedSearch() && this.field.some(x => race(x) === SPELLCASTER && !boss(x) &&
          (disabled(x) || this.boardValue(this.field) > 70 || this.s.turn > 1))
          ? 133 : !this.lockedSearch() && this.hand.filter(x => x.code === C.spellbook).length > 1 ? 149 : NO_SCORE;
      case C.magicalizedFusion:
        return this.permits(printed(C.crystalBell, L.EXTRA)) && this.extra().includes(C.crystalBell) &&
          this.grave.some(x => x.code === C.winterBell) && [...this.grave, ...this.field].filter(x => WITCHES.has(x.code) && !boss(x)).length >= 2
          ? 139 : NO_SCORE;
      case C.chimes: return index === 1 ? this.negation(c.code, index)
        : this.free && (this.ownTurn || this.s.phase === END) && this.bestRevival(this.grave.filter(x => WITCHES.has(x.code))) ? 143 : NO_SCORE;
      case C.recovery: return index === 1 ? !this.lockedSearch() ? 174 : NO_SCORE
        : this.free && this.bestRevival(this.grave.filter(speedroid)) ? 187 : NO_SCORE;
      case C.scratch:
        return !this.lockedSearch() && this.hand.some(x => !sameCard(c, x) && (speedroid(x) || SPEEDROID_SPELLS.has(x.code))) &&
          deck.some(x => speedroid(x) && this.search(x, C.scratch) > 80)
          ? (this.field.length === 0 && !this.has(C.terrortop) && !this.has(C.iceBell) ? 233 : 144) : NO_SCORE;
      case C.roulette:
        return this.ownTurn && this.free && this.s.lp[0] > 3000 && this.hand.some(x => !sameCard(c, x)) && !this.lethal()
          ? (this.field.length ? 118 : 141) : NO_SCORE;
      case C.dupligate: {
        if (index === 1) return this.free && this.permits(printed(c.code), false) && this.field.some(x => !boss(x) && level(x) > 1)
          ? 191 : NO_SCORE;
        if (publicMonsterEffectTax(this.publicCards, this.obs.revealedEffects)) return 282;
        const value = bestScore(this.enemies, x => this.ownTurn ? this.removal(x, 'return') : this.removalWindow(x, 'return'));
        return value >= (this.ownTurn ? 50 : 79) ? 147 + value / 2 : NO_SCORE;
      }
      case C.clearWingTrap:
        if (index === 1) return this.field.some(x => wind(x) && synchro(x) &&
          (enemy?.targets?.some(t => slot(x) === slot(t)) || boss(x) && enemy &&
            (publicEffectClearsBoard(enemy) || MONSTER_WIPES.has(enemy.card)) &&
            !(MONSTER_WIPES.has(enemy.card) && this.obs.protectedSlots.get(slot(x))?.effect))) ? 199 : NO_SCORE;
        if (publicMonsterEffectTax(this.publicCards, this.obs.revealedEffects)) return 283;
        if (this.ownTurn) return foeRemovable > 10 ? 145 + foeRemovable / 3 : NO_SCORE;
        const opportunity = bestScore(this.enemies, x => this.removalWindow(x, 'destroy'));
        return opportunity >= 79 ? 145 + opportunity / 2 : NO_SCORE;
      case C.clackernel:
        if (index === 1) return this.free && this.permits(c, false) ? 231 : NO_SCORE;
        if (index === 2) return this.obs.attacker && this.obs.defender &&
          [this.obs.attacker, this.field.find(x => slot(x) === slot(this.obs.defender!))].some(x =>
            x?.controller === 0 && CLEAR_WINGS.has(x.code)) ? 214 : NO_SCORE;
        return this.permits(c, false) && deck.some(x => x.code === C.wingSynchron || x.code === C.marble) ? 217 : NO_SCORE;
      case C.wingSynchron: return index === 1 || this.extra().includes(CLEAR_WING) ? 245 : NO_SCORE;
      case C.ash: return this.negation(c.code, index);
      case C.imperm: case C.veiler: return this.fieldNegate(c, enemy, threat);
      case C.droll:
        if (this.ownTurn && this.drawPressure() && this.obs.drawsGiven > 0) return 202;
        return guardHandTrapPhase(c.code, this.ownTurn, this.s.phase, this.s.phase === END) ? 184 : NO_SCORE;
      case C.maxx:
        return !this.lockedSearch() && !this.ownTurn && (this.s.phase <= 4 || enemy && publicEffectSpecialSummons(enemy)) ?
          155 + threat / 4 : NO_SCORE;
      case C.fuwalos: case C.purulia: case DRAW_HAND_TRAPS.nyalus:
        return drawHandTrapScore(c, { ...this.context(), cards: this.publicCards, chains: this.chains, turn: this.s.turn,
          turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: [...this.s.lp], used: this.obs.used },
          { drawLocked: this.lockedSearch(), ownDrawTaxActive: false, opponentDrawTaxActive: this.drawPressure() > 0,
            canContinueWithoutSearch: true }) ?? NO_SCORE;
      case C.nibiru:
        return !this.field.some(boss) && this.foes.length >= 2 && (this.s.phase === MAIN2 || threat >= 55 ||
          this.foes.some(x => this.isExtraMonster(x))) ? 182 : NO_SCORE;
      case C.calledBy:
        return enemy && enemy.location !== L.SZ && this.s.cards.some(x => x.controller === 1 && x.location === L.GY &&
          x.code === enemy.card) && threat >= 29 ? 197 + threat / 5 : NO_SCORE;
      case C.crossout:
        return enemy && deck.some(x => x.code === enemy.card) && threat >= 42 ? 199 + threat / 5 : NO_SCORE;
      case C.talent: return this.ownTurn ? 199 : NO_SCORE;
      case C.thrust: return this.ownTurn && deck.some(x => [C.scratch, C.talent, C.recovery, C.imperm].some(code => code === x.code))
        ? 171 : NO_SCORE;
    }
    return NO_SCORE;
  }

  private fieldNegate(c: Card, enemy: PublicEffect | undefined, threat: number) {
    const candidates = this.foes.filter(x => face(x) && !disabled(x) && publicMonsterTargetable(publicCard(x), this.context()) &&
      (c.code !== C.fastDragon || this.isExtraMonster(x)));
    if (enemy?.location === L.MZ && candidates.some(x => x.code === enemy.card && x.sequence === enemy.sequence) && threat >= 27)
      return (c.code === C.fastDragon ? 191 : 181) + threat / 4;
    if (this.goingSecond && candidates.some(x => this.reflects(x) ||
      publicNegationTargetValue(publicCard(x), { ...this.context(), targeted: true }) >= 84)) return 177;
    return NO_SCORE;
  }

  private hagoitaGain(c: Card) {
    if (!this.ownTurn) return this.field.some(x => x.code === CLEAR_WING) &&
      this.foes.some(x => face(x) && level(x) === 4) ? 22 : 0;
    const pos = this.position();
    const before = this.route(pos, 1);
    pos.field = pos.field.filter(x => !sameCard(c, x)).map(x => ({ ...x, level: level(x) + 1 }));
    pos.grave = this.addGrave(pos.grave, c);
    return this.route(pos, 2) - before;
  }

  private copyTargets() { return this.s.cards.filter(c => c.location === L.GY && !!(type(c) & MONSTER)); }

  private winterBurnValue() {
    if (this.grave.some(c => WITCHES.has(c.code) && level(c) * 200 >= this.s.lp[1])) return 352;
    if (this.field.some(c => c.code === C.diamondBell && !disabled(c)) &&
        this.enemies.some(c => this.removal(c) > 10)) return 234;
    return 164;
  }

  private copyValue(c: Card) {
    if (c.code === C.winterBell && this.grave.some(x => WITCHES.has(x.code))) {
      const burn = this.winterBurnValue();
      return burn >= 352 ? 250 : burn === 234 ? 181 : 112;
    }
    if (c.code === C.kendama && this.grave.some(x => race(x) === MACHINE)) return this.s.lp[1] <= 500 ? 190 : 72;
    if (c.code === C.fuki && this.field.some(wind) && !this.lockedSearch()) return 89;
    if (c.code === C.chanbara && this.goingSecond) return 153;
    if (c.code === C.puzzle && this.goingSecond && this.foes.some(x => this.isExtraMonster(x))) return 101;
    return 10;
  }

  private special(c: Card) {
    if (this.ownTurn && this.pendulumCommand(c)) {
      const faceExtra = this.own.filter(x => x.location === L.EXTRA && face(x) && pendulum(x));
      const plan = this.pendulumPlan([...this.hand, ...faceExtra], [], 1, 7);
      return plan ? 155 + plan.score : NO_SCORE;
    }
    if (!this.ownTurn || !this.permits(c)) return NO_SCORE;
    if (c.location === L.EXTRA && (synchro(c) || c.code === C.gom)) {
      if (this.obs.rejectedSummons.get(c.code) === this.summonBoardKey()) return NO_SCORE;
      if (c.code === C.gom && (this.field.filter(gomMaterial).length < 2 || this.lock('harmonizer') ||
          !this.inventory(L.EXTRA).some(x => this.gomCost(x) > 0))) return NO_SCORE;
      if (c.code === C.kitedrake && !this.enemies.length) return NO_SCORE;
      if (c.code === C.chanbara && !this.goingSecond && !this.has(C.blazar, this.inventory(L.EXTRA))) return NO_SCORE;
      const finishes = this.drawPressure() && (boss(c) && c.code !== C.fourWinds ||
        wind(c) && synchro(c) && this.own.some(x => x.code === C.clearWingTrap && (x.location === L.HAND || backrow(x))) ||
        c.code === C.chanbara && this.goingSecond && !this.foes.length && this.s.lp[1] <= 4600);
      if (!this.maySpendDraws([L.EXTRA], !!finishes)) return NO_SCORE;
      const gain = this.summonGain(c.code);
      if (!Number.isFinite(gain)) return NO_SCORE;
      const upgrade = SYNCHRO_UPGRADES.has(c.code);
      if (upgrade && gain <= 0) return NO_SCORE;
      return 71 + Math.min(182, gain) - (this.drawPressure() ? this.obs.drawCost([L.EXTRA]) * 24 : 0);
    }
    if (!this.free || !this.maySpendDraws([c.location])) return NO_SCORE;
    if (c.code === C.terrortop && c.location === L.HAND && !this.field.length) return 293;
    if (c.code === C.taketomborg && c.location === L.HAND && this.field.some(wind)) return 191 + this.bodyGain(c) * 0.22;
    return NO_SCORE;
  }

  private pendulumCommand(c: Card) {
    return pendulum(c) && (backrow(c) || c.location === L.EXTRA && face(c));
  }

  private pendulumZones() {
    const occupiedExtra = this.field.some(c => c.sequence >= 5);
    const emz = Number(!occupiedExtra && this.foes.filter(c => c.sequence >= 5).length < 2);
    const arrows = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
      [64, -1, 1], [128, 0, 1], [256, 1, 1]];
    const linked = new Set<number>();
    for (const c of [...this.field, ...this.foes]) {
      if (!face(c) || !(type(c) & LINK)) continue;
      const markers = c.linkMarker ?? PRINTED[c.code]?.[3] ?? 0;
      const side = c.controller === 0 ? 1 : -1;
      const x = c.sequence < 5 ? c.controller === 0 ? c.sequence : 4 - c.sequence : c.sequence === 5 + c.controller ? 1 : 3;
      const y = c.sequence < 5 ? c.controller * 2 : 1;
      for (const [marker, dx, dy] of arrows) {
        const target = x + side * dx;
        if (markers & marker && y + side * dy === 0 && integer(target, 0, 4) &&
            !this.field.some(m => m.sequence === target)) linked.add(target);
      }
    }
    return { main: this.free, extra: linked.size + emz, total: this.free + emz };
  }

  private pendulumPlan(pool: readonly Card[], selected: readonly Card[], min: number, max: number) {
    const slots = this.pendulumZones();
    const scales = this.own.filter(c => backrow(c) && face(c) && pendulum(c) &&
      [0, 4].includes(spellColumn(c.sequence))).sort((a, b) => spellColumn(a.sequence) - spellColumn(b.sequence));
    if (scales.length !== 2 || spellColumn(scales[0].sequence) === spellColumn(scales[1].sequence)) return undefined;
    const a = scales[0].lscale ?? SCALE[scales[0].code], b = scales[1].rscale ?? SCALE[scales[1].code];
    const legal = (c: Card) => c.controller === 0 && (type(c) & MONSTER) && level(c) > Math.min(a, b) && level(c) < Math.max(a, b) &&
      (c.location === L.HAND || c.location === L.EXTRA && face(c) && pendulum(c)) && this.permits(c);
    if (!selected.every(legal)) return undefined;
    const choices = pool.map((c, index) => ({ c, index })).filter(({ c }) => legal(c));
    let best: { indices: number[]; score: number } | undefined;
    combinations(choices, Math.max(0, min - selected.length), Math.min(max, slots.total) - selected.length, group => {
      const cards = [...selected, ...group.map(x => x.c)];
      if (!cards.length || cards.filter(x => x.location === L.HAND).length > slots.main ||
          cards.filter(x => x.location === L.EXTRA).length > slots.extra) return;
      const origins = cards.map(x => x.location);
      if (!this.maySpendDraws(origins)) return;
      const score = cards.reduce((sum, c) => sum + Math.max(10, this.reviveBase(c) / 4), 0) -
        this.obs.drawCost(origins) * 54;
      if (!best || score > best.score) best = { indices: group.map(x => x.index), score };
    });
    return best;
  }

  private selectPendulum(min: number, max: number, toggle: boolean) {
    const plan = this.pendulumPlan(this.pool, this.selected, min, max);
    if (toggle) {
      if (plan?.indices.length) return this.emit({ indices: [plan.indices[0]] }, 'Add monster to the permitted Pendulum batch');
      if (plan && this.p.finishable) return this.emit({ cancel: true }, 'Confirm Pendulum batch');
      if (this.selected.length) {
        const recoverable = this.selected.findIndex((_, index) => this.pendulumPlan(this.pool,
          this.selected.filter((_, i) => index !== i), min, max));
        return this.emit({ indices: [this.pool.length + Math.max(0, recoverable)] }, 'Remove monster from an unsafe Pendulum batch');
      }
      return this.withdrawToggle('No safe Pendulum batch');
    }
    if (plan) return this.emit({ indices: plan.indices }, 'Select Pendulum batch by summon origin');
    if (this.p.cancelable) return this.emit({ cancel: true }, 'Decline an unaffordable Pendulum batch');
    return this.fail('no safe legal Pendulum batch for required native count');
  }

  private scaleScore(c: Card) {
    if (!pendulum(c) || c.location !== L.HAND || !this.unblockedSpell(c, true)) return NO_SCORE;
    const scales = this.own.filter(x => backrow(x) && face(x) && pendulum(x));
    if (scales.length >= 2 || scales.some(x => x.code === c.code)) return NO_SCORE;
    if (c.code === C.wingSynchron && scales.some(x => level(x) === 2 && wind(x)) && this.extra().includes(CLEAR_WING)) return 238;
    if (level(c) === 2 && scales.some(x => x.code === C.wingSynchron) && this.extra().includes(CLEAR_WING)) return 234;
    if (c.code === C.clackernel && this.grave.some(x => speedroid(x) || SPEEDROID_SPELLS.has(x.code)) &&
      this.inventory(L.DECK).some(x => x.code === C.wingSynchron)) return 178;
    if (c.code === C.wingSynchron && (this.has(C.clackernel) || this.has(C.marble) && this.obs.normalUsed)) return 151;
    if (c.code === C.marble && this.has(C.wingSynchron) && this.obs.normalUsed) return 159;
    return NO_SCORE;
  }

  private command() {
    if (!this.choices.length) return this.fail('empty native command choices');
    const must = this.p.opcode === 16 && (this.p.forced || this.choices.some(x => x.card?.forced));
    const individuallyForced = this.choices.some(x => x.card?.forced);
    const entries = this.choices.map(choice => ({ choice, action: actionOf(choice, this.p.opcode),
      card: choice.card ? this.detail(choice.card) : undefined }));
    const best = ranked(entries, ({ choice, action, card: c }) => {
      if (must && (action !== 'activate' || individuallyForced && !choice.card?.forced)) return NO_SCORE;
      switch (action) {
        case 'activate': {
          if (!c) return NO_SCORE;
          const desc = descOf(choice);
          const playingScale = c.location === L.HAND && pendulum(c) &&
            (!desc || desc === 1160 || desc === 1163 || desc === 1164);
          const score = playingScale ? this.scaleScore(c) : this.effect(c, desc);
          return must && score === NO_SCORE ? 1 : score;
        }
        case 'normal': return c ? this.normal(c) : NO_SCORE;
        case 'special': return c ? this.special(c) : NO_SCORE;
        case 'attack': return c && !this.obs.used.has(`declined:${slot(c)}`) ? this.swing(c) : NO_SCORE;
        case 'battle':
          if (this.lethal()) return 312;
          return this.field.some(x => ((x.position ?? POS.ATTACK) & POS.ATTACK) && this.swing(x) > 0) ? 66
            : this.p.opcode === 11 && this.ownTurn ? 1 : NO_SCORE;
        case 'setSpell':
          return c && SETTABLE.has(c.code) && this.ownTurn && this.unblockedSpell(c) ?
            c.code === C.imperm && this.own.length === this.hand.length ? 22 : 42 : NO_SCORE;
        case 'position':
          return c && this.goingSecond && face(c) && c.position === POS.DEFENSE && this.swing(c) > 0 ? 59 : NO_SCORE;
        case 'setMonster':
          return c && (speedroid(c) || WITCHES.has(c.code)) && !this.field.length && defense(c) >= 1500 ? 21 : NO_SCORE;
        case 'pass': return 0;
        case 'main2': return 14;
        case 'end': return 10;
        case 'shuffle': return this.p.opcode === 11 && this.ownTurn ? -1 : NO_SCORE;
        default: return NO_SCORE;
      }
    })[0];
    if (!Number.isFinite(best.score)) {
      if (this.p.opcode === 10 && !entries.some(x => x.action === 'end' || x.action === 'main2')) {
        // Nightmare Pain can make an otherwise losing attack mandatory.
        const forced = this.enemies.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c));
        const attacker = forced ? ranked(entries.filter(x => x.action === 'attack' && x.card),
          x => -(x.card ? attack(x.card) : 0))[0]?.item : undefined;
        if (attacker?.card) {
          this.obs.attacker = attacker.card;
          this.obs.defender = undefined;
          return this.emit({ value: attacker.choice.value }, 'Perform compulsory attack with lowest exposure', attacker.card.code);
        }
      }
      return this.fail('no safe native command');
    }
    const { choice, action, card } = best.item;
    if (card && action === 'attack') {
      this.obs.start();
      this.obs.attacker = card;
      this.obs.defender = undefined;
    } else if (card && action && ['normal', 'special', 'activate'].includes(action)) {
      this.obs.start({ code: card.code, card, desc: descOf(choice), action });
      if (action === 'normal') this.obs.normalUsed = true;
    } else if (action !== 'pass') {
      this.obs.start();
      this.obs.attacker = undefined;
      this.obs.defender = undefined;
    }
    return this.emit({ value: choice.value }, `${choice.label}${card ? ' ' + card.code : ''}`, card?.code ?? 0);
  }

  private yesNo() {
    const { code, desc } = this.source;
    const index = effectIndex(code, desc);
    let yes: boolean;
    if (this.p.opcode === 30 || this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const attacker = this.obs.attacker;
      yes = !!attacker && this.swing(this.detail(attacker), desc === 31 || !!attacker.direct) > 0;
      if (attacker && !yes) this.obs.used.add(`declined:${slot(attacker)}`);
    } else if (this.p.opcode === 13 && code === C.iceBell && index === 1) {
      yes = this.free > 0 && this.maySpendDraws([L.DECK]) && this.inventory(L.DECK).some(x => WITCHES.has(x.code));
    } else if (this.p.opcode === 13 && ((code === C.dama || code === C.rider) && index === 2)) {
      yes = this.enemies.some(x => (code !== C.dama || x.location === L.MZ) && this.removal(x, 'destroy', false) > 0);
    } else if (this.p.opcode === 13 && (code === C.fourWinds && index === 2 || code === C.accelStardust && index === 2)) {
      const picked = this.obs.picked;
      const tuner = code === C.fourWinds && picked ? this.field.find(x => x.code === picked.code && disabled(x)) : undefined;
      const gain = tuner ? Math.max(0, ...this.extra().filter(x => synchro(printed(x)) && wind(printed(x)))
        .map(x => this.summonGain(x, [tuner]))) : this.route(this.position(), 1) - this.boardValue(this.field);
      yes = this.maySpendDraws([L.EXTRA], true) && gain > 18;
    } else {
      if (!PRINTED[code]) return this.fail(`unknown effect confirmation ${desc}`);
      const c = this.source.card ?? this.own.find(x => x.code === code && x.location !== L.DECK) ?? printed(code);
      yes = this.effect(this.detail(c), desc) > 0;
      if (yes) this.obs.start({ code, desc, card: c, action: 'activate' });
    }
    return this.value(Number(yes), yes ? 'Accept useful native effect' : 'Decline low-value native effect', code);
  }

  private option() {
    if (!this.choices.length) return this.fail('empty option prompt');
    const { code } = this.source;
    const selected = this.obs.picked;
    if (code === C.blizzardBell || code === C.gom && selected?.code === C.blizzardBell) {
      // The native Normal Summon menu offers the standard procedure (1) first.
      const procedure = this.choices.find(c => descOf(c) === id(C.blizzardBell, 0));
      if (procedure) return this.value(procedure.value, 'Normal Summon Blizzard Bell without tribute', C.blizzardBell);
    }
    const options = ranked(this.choices, choice => {
      const desc = descOf(choice);
      switch (code) {
        case C.cork: {
          if (desc === id(code, 1) || /加入手卡|search/i.test(choice.label))
            return this.lockedSearch() ? 12 : this.drawPressure() && this.drawStop() ? 145 : 80;
          if (desc === id(code, 2) || /特殊召唤|revive/i.test(choice.label))
            return this.corkRevivalValue() || 24;
          break;
        }
        case C.kitedrake:
          if (desc === id(code, 1) || /破坏|destroy/i.test(choice.label)) return this.kitedrakeWipe() ? 190 : NO_SCORE;
          if (desc === id(code, 2) || /无效|negate/i.test(choice.label)) return 140;
          break;
        case C.gtr:
          if (desc === 1191) return selected ? this.dump(selected) : 75;
          if (desc === 1152) return this.free && selected && this.permits(selected, false) && this.maySpendDraws([L.DECK])
            ? 75 + this.bodyGain(selected) : NO_SCORE;
          break;
        case C.talent:
          if (desc === id(code, 0)) return this.lockedSearch() ? 15 : 145;
          if (desc === id(code, 1)) return this.free && this.foes.some(c => face(c) && attack(c) >= 2500) ? 177 : 64;
          if (desc === id(code, 2)) return this.field.some(boss) && !this.goingSecond ? 153 : 111;
          break;
        case C.thrust:
          if (desc === 1153) return 83;
          if (desc === 1190) return 154;
          break;
        case C.malong: {
          const dragon = this.field.find(x => x.code === code);
          if (dragon && (desc === id(code, 2) || desc === id(code, 3)))
            return 100 + this.levelGain(dragon, level(dragon) + (desc === id(code, 2) ? 1 : -1));
          break;
        }
        case C.redEye: {
          const target = selected ?? ranked(this.field.filter(c => this.canAdjust(c)), c => this.shift(c, [1, 2, 3, 4, 5, 6]))[0]?.item;
          if (target && integer(desc, 1, 6)) {
            const tie = desc === 2 && this.extra().includes(C.cork) && !this.used(C.cork) &&
              speedroid(target) && !synchro(target) && !pendulum(target) && !this.lock('iceExtra') ? 19 : 0;
            return 100 + this.levelGain(target, desc) + tie - (desc === level(target) ? 2 : 0);
          }
          break;
        }
        case C.gom:
          if (desc === id(code, 0)) return 120;
          if (desc === 1 || /通常召唤/.test(choice.label)) return 101;
          break;
      }
      return NO_SCORE;
    });
    const best = options[0];
    if (Number.isFinite(best.score)) return this.value(best.item.value, `Choose option ${best.item.label} for ${code}`);
    if (this.choices.length === 1 && code !== C.kitedrake) return this.value(best.item.value, 'Accept sole native option');
    return this.fail('unrecognized or unsafe native option');
  }

  private materialTarget() {
    if (this.obs.target) return this.obs.target;
    return synchro(printed(this.source.code)) || this.source.code === C.gom ? this.source.code : 0;
  }

  private materialScore(c: Card, target: number) {
    if (!canSpendMaterial(c, target)) return NO_SCORE;
    return 40 + (boss(c) ? -95 : this.spend(c)) + (c.code === C.dama && !this.used(C.dama, 1) ? 40 : 0) +
      (c.code === C.snowBell && wind(printed(target)) && boss(printed(target)) ? 23 : 0);
  }

  private extCost(c: Card) {
    const copies = this.extra().filter(code => code === c.code).length;
    return this.dump(c) + (copies > 1 ? 30 : 0) - (boss(c) ? copies > 1 ? 50 : 330 : c.code === C.cork ? 100 : 0);
  }

  private selectionScore(c: Card) {
    const { code: src, desc } = this.source;
    const index = effectIndex(src, desc);
    if (src === C.turbo && c.location === L.GY) return this.turboCost(c);
    if (src === C.segway && c.location === L.MZ) return this.segwayTarget(c);
    if (this.hint === H.destroy && c.controller === 0) return NO_SCORE;
    if (c.controller === 1) {
      if (src === C.talent && c.location === L.HAND) return 100;
      if (c.location === L.GY) {
        if (src === C.crystalBell) return this.copyValue(c);
        const enemy = src === C.calledBy ? this.counteredEnemy() : this.liveEnemy();
        const base = publicGraveRemovalValue(publicCard(c), this.context());
        if (src === C.calledBy && enemy) {
          if (enemy.targets?.some(t => slot(t) === slot(c))) return base + 600;
          if (enemy.location === L.GY && enemy.owner === c.controller &&
              enemy.sequence === c.sequence && enemy.card === c.code) return base + 500;
          if (enemy.card === c.code) return base + 250;
          const targetedGy = enemy.targets?.find(t => t.controller === 1 && t.location === L.GY);
          const targetedCode = targetedGy && this.s.cards.find(x => slot(x) === slot(targetedGy))?.code;
          if (targetedCode && c.code === targetedCode) return base + 250;
          return base;
        }
        return base + (enemy?.card === c.code ? 250 : 0);
      }
      if (src === C.fastDragon || src === C.imperm || src === C.veiler) {
        if (!publicMonsterTargetable(publicCard(c), this.context())) return NO_SCORE;
        return publicChainNegationTargetValue(publicCard(c), this.context()) +
          (this.reflects(c) ? 91 : 0) + (src === C.fastDragon ? attack(c) / 50 : 0);
      }
      if (src === C.dupligate) return 40 + Math.max(this.removal(c, 'return'), this.removalWindow(c, 'return'));
      if (src === C.clearWingTrap) return 40 + Math.max(this.removal(c), this.removalWindow(c, 'destroy'));
      return (src === C.dupligate || src === C.malong || this.hint === H.bounce ? this.removal(c, 'return')
        : src === CHENGYING ? this.removal(c, 'banish', false)
        : src === C.talent ? this.removal(c, 'send', false) + attack(c) / 18
        : this.removal(c, 'destroy', ![C.kitedrake, C.fourWinds, C.harmonizer, C.dama, C.rider].some(code => code === src))) + 40;
    }
    if (src === C.gom) {
      if (index === 0 && (c.location === L.HAND || c.location === L.MZ)) return this.normal(c, true);
      if (c.location === L.EXTRA) return this.gomCost(c);
      if (c.location === L.DECK) {
        const first = this.obs.gomFirst;
        if (first) return !this.obs.gomLevel || level(first) + level(c) === this.obs.gomLevel ? this.gomPair(first, c) : NO_SCORE;
        return Math.max(...this.inventory(L.DECK).filter(x => !this.obs.gomLevel || level(x) + level(c) === this.obs.gomLevel)
          .map(x => this.gomPair(c, x)));
      }
    }
    if (src === C.redEye && c.location === L.MZ) {
      return this.canAdjust(c) ? 100 + this.shift(c, [1, 2, 3, 4, 5, 6]) : NO_SCORE;
    }
    if (src === C.fuki && c.location === L.MZ)
      return !boss(c) ? 95 + this.levelGain(c, level(c) - 2) : NO_SCORE;
    if (src === C.dupligate && c.location === L.MZ)
      return !boss(c) ? 105 + this.levelGain(c, level(c) - 1) : NO_SCORE;
    if (src === C.clearWingTrap && ownMonster(c)) {
      const target = this.liveEnemy()?.targets?.some(t => slot(t) === slot(c));
      return (target ? 200 : 0) + (boss(c) ? 140 : 50);
    }
    if (src === C.crystalBell && c.location === L.GY && index === 0)
      return desc === id(C.winterBell, 0) ? level(c) * 20 : this.copyValue(c);
    if (src === C.winterBell && index === 0 && c.location === L.GY) return level(c) * 20;
    if (src === C.diamondBell && c.location === L.GY) return attack(c) / 18 + 10;
    if (src === C.spellbook || src === C.scratch && c.location === L.HAND ||
        src === C.wynn && c.location === L.HAND || src === C.roulette && c.location === L.HAND && this.hint !== H.summon)
      return this.spend(c);
    if (src === C.harmonizer && c.location === L.EXTRA) {
      if (!synchro(c)) return NO_SCORE;
      const malong = c.code === C.malong && this.enemies.some(x => face(x) && this.removal(x, 'return') >= 50);
      return this.hint === H.grave ? this.extCost(c) + (malong ? 100 : 0) :
        85 + Math.max(0, this.extCost(c)) * 0.35 + (malong ? 60 : 0);
    }
    if (src === C.hound && c.location === L.GY) {
      const matches = this.extra().filter(code => code !== c.code && level(printed(code)) === level(c) && speedroid(printed(code)));
      return matches.length ? 95 + bestScore(matches, code => this.extraValue(code) / 3) - this.reviveBase(c) / 3 : NO_SCORE;
    }
    if (src === C.rider && c.location === L.GY)
      return 120 - this.reviveBase(c) / 2 + (synchro(c) ? 22 : 0) - (c.code === C.daiko && !this.used(C.daiko) ? 37 : 0);
    if (src === C.glider && c.location === L.GY) {
      const revived = this.body(c, this.field);
      return revived ? this.revive(c) + this.openedUpgrade(this.field, [...this.field, revived], revived) : NO_SCORE;
    }
    if (src === C.fourWinds && (c.location === L.HAND || c.location === L.GY)) return this.fourWindsTuner(c);
    if ((src === C.clackernel && index === 1 || src === C.daiko) &&
        [L.HAND, L.GY, L.DECK].some(location => c.location === location))
      return this.revive(c) - this.obs.drawCost([c.location]) * 65;
    const cost = guardBossCostScore(c, src, boss);
    if (c.location === L.EXTRA) {
      if (src === C.rider) return this.permits(c) && synchro(c) && wind(c) && level(c) === 7 &&
        !this.selected.some(x => x.code === c.code) ? this.riderTargetValue(c) : NO_SCORE;
      if (src === C.fourWinds || src === C.accelStardust && c.code !== C.stardust) return this.summonGain(c.code);
      if (src === C.accelStardust && c.code === C.stardust || src === C.wingSynchron && c.code === CLEAR_WING) return 200;
      if (src === C.hound) return boss(c) ? this.extraValue(c.code) * 0.4 : 72;
      if (src === C.over) return c.code === C.fourWinds && this.foes.length ? 175 : this.extraValue(c.code);
      if (src === C.magicalizedFusion && this.hint === H.summon) return c.code === C.crystalBell ? 150 : NO_SCORE;
      return this.hint === H.grave || this.hint === H.banish ? this.extCost(c) : this.extraValue(c.code);
    }
    if (src === C.magicalizedFusion && (ownMonster(c) || c.location === L.GY))
      return cost !== undefined ? NO_SCORE : c.code === C.winterBell ? 250 : this.spend(c);
    if (src === C.gtr && index === 1 || this.hint === H.banish && c.location === L.GY ||
        c.location === L.GY && [C.kendama, C.clackernel, C.dupligate].some(code => src === code)) {
      if (boss(c)) return NO_SCORE;
      return 130 - this.reviveBase(c) / 2 - (c.code === C.daiko && !this.used(C.daiko) ? 45 : 0);
    }
    if (cost !== undefined) return NO_SCORE;
    if (c.location === L.DECK) {
      if (this.hint === H.grave || src === C.hound || src === C.dama && index === 0 || src === C.wingSynchron && index === 1)
        return this.dump(c);
      if (src === C.gtr) return Math.max(this.dump(c), this.revive(c) * 0.62);
      if (src === C.clackernel && index === 0) return c.code === C.wingSynchron && this.extra().includes(CLEAR_WING) ? 170 : this.search(c, src);
      if (src === C.iceBell || src === C.bell) return c.code === C.glassBell && !this.used(C.glassBell) && !this.lockedSearch() ? 240
        : c.code === C.snowBell && this.has(C.glassBell, this.field) ? 178 : this.revive(c);
      if (src === C.taketomborg || src === C.roulette || this.hint === H.summon) {
        const replace = src === C.taketomborg ? this.field.find(x => x.code === src) : undefined;
        return this.reviveBase(c) + this.bodyGain(c, level(c), replace) * 0.65;
      }
      return this.search(c, src);
    }
    if (c.location === L.GY || c.location === L.HAND) {
      if (src === C.recovery && index === 1 || src === C.puzzle || this.hint === H.hand) return this.search(c, src);
      return this.revive(c);
    }
    if (c.location === L.BANISHED) return this.search(c, src);
    return this.spend(c);
  }

  private remember(cards: readonly Card[], material = false) {
    if (cards.length) this.obs.picked = cards[0];
    if (material) this.obs.materials = [...cards];
    const src = this.source.code;
    if (src === C.gom && cards[0]?.location === L.EXTRA) this.obs.gomLevel = level(cards[0]);
    if (src === C.gom && cards[0]?.location === L.DECK) this.obs.gomFirst ??= cards[0];
    if ([C.fourWinds, C.accelStardust].some(code => src === code) && cards[0]?.location === L.EXTRA &&
        cards[0].code !== C.stardust) this.obs.target = cards[0].code;
  }

  private isMaterial(target: number) {
    if ([H.synchro, H.link].some(hint => this.hint === hint)) return true;
    if (!target || this.hint === H.summon || this.hint === H.banish || this.hint === H.grave) return false;
    if (this.obs.solving && ![C.fourWinds, C.accelStardust].some(code => this.obs.solving?.code === code)) return false;
    return this.obs.target !== 0 || this.source.action === 'special' ||
      this.p.opcode === 26 && (synchro(printed(target)) || target === C.gom) &&
      [...this.pool, ...this.selected].every(ownMonster);
  }

  private attackSelection(min: number, max: number) {
    const attacker = this.obs.attacker;
    if (!attacker || attacker.controller !== 0 || this.pool.some(c => c.controller !== 1 || c.location !== L.MZ) ||
        min !== 1 || max !== 1) this.fail('malformed attack target prompt');
    const best = ranked(this.pool, c => this.battleTarget(this.detail(attacker), c))[0];
    if (best && Number.isFinite(best.score)) {
      this.obs.defender = best.item;
      return this.emit({ indices: [best.index] }, `Attack target ${best.item.code}`, attacker.code);
    }
    if (this.p.cancelable) {
      this.obs.used.add(`declined:${slot(attacker)}`);
      return this.emit({ cancel: true }, 'Withdraw attack with no safe target', attacker.code);
    }
    if (this.pool.length) {
      const pick = ranked(this.pool, c => -(this.reflects(c) ? attack(attacker) : Math.max(0, attack(c) - attack(attacker))))[0];
      return this.emit({ indices: [pick.index] }, 'Limit damage from compulsory attack', attacker.code);
    }
    return this.fail('no safe attack target in mandatory prompt');
  }

  private rouletteGroup(min: number, max: number) {
    const die = this.obs.die;
    if (!integer(die, 1, 6)) this.fail('Roulette summon selection has no observed die result');
    let best: { score: number; indices: number[] } | undefined;
    const pool = this.pool.map((card, index) => ({ card, index }))
      .filter(({ card }) => speedroid(card) && this.permits(card, false));
    combinations(pool, Math.max(0, min - this.selected.length), Math.min(2, max, this.free) - this.selected.length, group => {
      const cards = [...this.selected, ...group.map(e => e.card)];
      if (cards.reduce((sum, c) => sum + level(c), 0) !== die) return;
      const pos = this.position();
      let field = pos.field;
      for (const c of cards) {
        const add = this.body({ ...c, disabled: true }, field);
        if (!add) return;
        field = [...field, add];
      }
      const score = this.route({ ...pos, field }, 2) + cards.length * 16 - this.obs.drawCost(cards.map(c => c.location)) * 55 +
        cards.reduce((sum, c) => sum + this.dump(c) / 6 + (c.location === L.DECK ? 13 : 0), 0);
      if (!best || score > best.score) best = { score, indices: group.map(e => e.index) };
    });
    return best?.indices;
  }

  private withdrawToggle(reason: string, target = 0): Decision {
    if (!this.p.cancelable || this.p.finishable) return this.fail(reason);
    if (target) {
      this.obs.rejectedSummons.set(target, this.summonBoardKey());
      this.obs.start();
    }
    return this.emit({ cancel: true }, reason, target || this.source.code);
  }

  private materialToggle(target: number) {
    const unsafe = this.selected.findIndex(c => !canSpendMaterial(c, target));
    if (unsafe >= 0) {
      // The core interprets -1 as confirmation whenever finishable is set.
      if (this.p.finishable) return this.emit({ indices: [this.pool.length + unsafe] }, 'Unselect protected material', target);
      return this.withdrawToggle('Withdraw summon with protected material', target);
    }
    if (this.p.finishable) {
      this.remember(this.selected, true);
      return this.emit({ cancel: true }, 'Confirm completed native material selection', target);
    }
    const scored = ranked(this.pool, c => this.materialScore(c, target)).filter(x => Number.isFinite(x.score));
    if (!scored.length) return this.withdrawToggle('No safe candidate for incremental material selection', target);
    // Synchro mix procedures offer one role at a time. A 1/1 prompt does
    // not constrain the total material count or enumerate future roles.
    const isSynchro = synchro(printed(target));
    const available = [...new Map((isSynchro ? [...this.field, ...this.selected, ...this.pool] :
      [...this.selected, ...this.pool]).map(c => [slot(c), c])).values()];
    const plans = ranked(summonGroups(target, available).filter(group =>
      this.selected.every(c => group.some(x => sameCard(c, x))) &&
      scored.some(row => group.some(x => sameCard(row.item, x)))), group =>
      group.reduce((sum, c) => sum + this.materialScore(c, target), 0) / group.length + this.summonGain(target, [], group));
    const plan = plans[0]?.item;
    // The native candidate already passed the Lua role and level checks
    // when a completion is unavailable in the visible board approximation.
    const next = plan ? scored.find(x => plan.some(c => sameCard(c, x.item))) : target === C.gom ? undefined : scored[0];
    if (!next) return this.withdrawToggle('No safe completion for incremental material selection', target);
    this.remember([...this.selected, next.item], true);
    return this.emit({ indices: [next.index] }, `Add material ${next.item.code} for ${target}`, target);
  }

  private toggle(min: number, max: number, material: boolean, target: number) {
    if (material) return this.materialToggle(target);
    const src = this.source.code;
    const scored = ranked(this.pool, c => this.selectionScore(c));
    const count = this.selected.length;
    const canFinish = this.p.finishable === true;
    if (src === C.roulette && this.hint !== H.discard) {
      const indices = this.rouletteGroup(min, max);
      if (!indices) return this.withdrawToggle('No safe selection matching the Roulette result');
      if (!indices.length && canFinish) return this.emit({ cancel: true }, 'Confirm exact Roulette level total');
      if (indices.length) return this.emit({ indices: [indices[0]] }, 'Add monster for exact Roulette level total');
      return this.fail('Roulette total reached without finish permission');
    } else if (src === C.magicalizedFusion && this.pool.every(c => c.location !== L.EXTRA)) {
      const unsafe = this.selected.findIndex(c => ownMonster(c) && boss(c));
      if (unsafe >= 0) {
        if (canFinish) return this.emit({ indices: [this.pool.length + unsafe] }, 'Unselect protected Fusion material');
        return this.withdrawToggle('Withdraw Fusion with protected material');
      }
      if (canFinish && this.selected.some(c => c.code === C.winterBell) && count >= 2)
        return this.emit({ cancel: true }, 'Confirm Winter Bell and Windwitch Fusion materials');
    } else {
      let desired = Math.max(min, 1);
      if (src === C.harmonizer && this.hint !== H.grave && [...this.pool, ...this.selected].every(c => c.location === L.EXTRA)) {
        desired = Math.max(min, this.harmonizerRevealCount([...this.pool, ...this.selected]));
      }
      if (src === C.rider && [...this.pool, ...this.selected].every(c => c.location === L.EXTRA)) desired = 2;
      if (canFinish && (count >= Math.min(desired, max) || !Number.isFinite(scored[0]?.score))) {
        this.remember(this.selected);
        return this.emit({ cancel: true }, 'Confirm completed native selection');
      }
    }
    if (count >= max || !Number.isFinite(scored[0]?.score)) return this.withdrawToggle('No safe card to add to native selection');
    return this.emit({ indices: [scored[0].index] }, `Add ${scored[0].item.code} to native selection`);
  }

  private mandatorySelectionScore(c: Card) {
    if (c.controller === 1) return 300 + (c.location === L.MZ || backrow(c) ? this.removal(c) : 0);
    if (ownMonster(c) && boss(c)) return -300 - this.extraValue(c.code);
    if (c.location === L.EXTRA) return this.extCost(c);
    if (c.location === L.GY) return -this.reviveBase(c) - (this.dump(c) / 2);
    return this.spend(c);
  }

  private selection() {
    const { min = 1, max = min } = this.p;
    const toggle = this.p.opcode === 26;
    const tribute = this.p.opcode === 20;
    const mandatory = this.p.opcode === 15 && !this.p.cancelable;
    const limit = toggle ? 255 : 63;
    if (!this.p.cards || !integer(min, tribute ? 1 : 0, limit) || !integer(max, tribute ? 1 : min, limit) ||
        mandatory && this.pool.length < min || toggle && (!this.p.selected ||
          this.pool.some(card => this.selected.some(c => sameCard(c, card)))))
      return this.fail('malformed native card selection');
    if (this.source.action === 'special' && this.source.card && this.pendulumCommand(this.source.card))
      return this.selectPendulum(min, max, toggle);
    const battle = this.s.phase >= 8 && this.s.phase < MAIN2;
    if (this.hint === H.attack || this.obs.attacker &&
      isBattleAttackTargetPrompt(this.ownTurn, battle, this.chains.length, min, max, this.pool) &&
      (!this.source.code || this.source.action === 'attack') &&
      ![H.face, H.summon, H.destroy, H.target, H.banish].some(hint => hint === this.hint)) {
      return this.attackSelection(min, max);
    }
    const target = this.materialTarget();
    const material = this.isMaterial(target);
    if (!this.source.code && !this.hint && !material && !mandatory && this.p.opcode !== 20) {
      if (toggle) return this.withdrawToggle('No observed source for incremental selection');
      return this.fail('missing native selection source');
    }
    if (toggle) return this.toggle(min, max, material, target);
    if (!material && this.source.code === C.roulette && this.hint === H.summon) {
      const indices = this.rouletteGroup(min, max);
      if (indices) {
        this.remember(indices.map(i => this.pool[i]));
        return this.emit({ indices }, 'Select monsters matching the Roulette result');
      }
      if (!mandatory) return this.fail('no legal group matching the Roulette result');
    }
    const viable = ranked(this.pool, c => {
      if (this.p.opcode === 20) return ownMonster(c) && !boss(c) ? this.spend(c) : NO_SCORE;
      if (!material) return this.selectionScore(c);
      const safe = this.materialScore(c, target);
      if (!Number.isFinite(safe) || !target) return safe;
      return safe + this.summonGain(target, [c]);
    }).filter(entry => Number.isFinite(entry.score));
    if (this.p.opcode === 20) {
      if (this.pool.some(c => c.tribute !== undefined && !integer(c.tribute, 1, 63))) this.fail('malformed tribute weight');
      let result: number[] | undefined;
      let score = NO_SCORE;
      combinations(viable, 1, Math.min(viable.length, max, 7), group => {
        if (group.reduce((sum, c) => sum + (c.item.tribute ?? 1), 0) < min) return;
        const value = group.reduce((sum, c) => sum + c.score, 0) / group.length - group.length * 50;
        if (value > score) {
          score = value;
          result = group.map(c => c.index);
        }
      });
      if (!result) return this.fail('no safe legal tribute group');
      return this.emit({ indices: result }, 'Pay required tribute weight');
    }
    let wanted = Math.max(min, 1);
    const src = this.source.code;
    if (src === C.rider && this.pool.every(c => c.location === L.EXTRA || c.location === L.GY) ||
        [C.clearWingTrap, C.rider, C.gtr].some(code => code === src) && this.pool.every(c => c.controller === 1)) wanted = max;
    if (src === C.gtr && effectIndex(src, this.source.desc) === 1 && this.pool.every(c => c.location === L.GY))
      wanted = Math.min(max, Math.max(min, this.enemies.filter(x => this.removal(x) > 0).length));
    if (src === C.harmonizer && this.hint !== H.grave && this.pool.every(c => c.location === L.EXTRA))
      wanted = Math.max(min, this.harmonizerRevealCount(this.pool));
    if (min === 0 && (!viable.length || viable[0].score <= 0)) wanted = 0;
    const uniqueRiderTargets = src === C.rider && this.pool.every(c => c.location === L.EXTRA);
    const picks = (uniqueRiderTargets
      ? viable.filter((x, index) => index === viable.findIndex(y => x.item.code === y.item.code)) : viable)
      .slice(0, Math.min(wanted, max));
    if (picks.length < min) {
      if (!mandatory) return this.fail('no safe group for required native card count');
      const rest = ranked(this.pool, (c, index) => picks.some(x => x.index === index) ? NO_SCORE : this.mandatorySelectionScore(c));
      const fallback = rest.slice(0, min - picks.length);
      const selected = [...picks, ...fallback];
      this.remember(selected.map(x => x.item), material);
      return this.emit({ indices: selected.map(x => x.index) },
        `Complete mandatory selection with least loss for ${src}`);
    }
    this.remember(picks.map(x => x.item), material);
    return this.emit({ indices: picks.map(x => x.index) }, `Select ${picks.map(x => x.item.code).join(', ')} for ${src}`);
  }

  private materialSum() {
    const { target, mode = 0, min = 0, max = 0 } = this.p;
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    if (!this.p.cards || !integer(target, 1, 0xffff) || !integer(mode, 0, 1) || !integer(min, 0, 63) ||
        !integer(max, 0, 255) || mode === 0 && max > 0 && max < min || mandatory.length > 63)
      return this.fail('malformed SELECT_SUM prompt');
    // Queued Synchro effects can issue SELECT_SUM after CHAIN_END clears
    // the intent. The native total can identify a unique remaining target.
    const matching = new Set(this.extra().filter(code => {
      const c = printed(code, L.EXTRA);
      return synchro(c) && level(c) === target && this.permits(c);
    }));
    const summon = this.materialTarget() || (mode === 0 && matching.size === 1 ? [...matching][0] : 0);
    const weights = [...mandatory, ...this.pool].map(c => {
      const p = c.parameter ?? level(c);
      if (!integer(p, -0x80000000, 0xffffffff)) this.fail('malformed SELECT_SUM parameter');
      const u = p >>> 0;
      const scalar = (u & 0x80000000) !== 0;
      const low = scalar ? (u & 0x7fffffff) : (u & 0xffff), high = scalar ? 0 : (u >>> 16);
      if (!low) this.fail('SELECT_SUM material has no positive primary value');
      return high && high !== low ? [low, high] : [low];
    });
    if (mandatory.some(c => !canSpendMaterial(c, summon))) return this.fail('protected or opposing mandatory material');
    const pool = this.pool.map((card, index) => ({ card, index })).filter(x => canSpendMaterial(x.card, summon));
    if (pool.length + mandatory.length > 7) return this.fail('too many on-field Synchro materials');
    const solveSum = (
      candidates: { card: Card; index: number }[],
      enforceRecipe: boolean,
    ): { indices: number[]; cards: Card[]; score: number } | undefined => {
      let picked: { indices: number[]; cards: Card[]; score: number } | undefined;
      const limit = Math.min(63 - mandatory.length, candidates.length, mode === 0 && max ? max : candidates.length);
      const lower = mode === 0 ? (mandatory.length > 0 ? 0 : min) : 0;
      combinations(candidates, lower, limit, group => {
        if (mode === 0 && group.length > 0 && group.length < min) return;
        const cards = [...mandatory, ...group.map(x => x.card)];
        if (!cards.length || (enforceRecipe && summon && group.length > 0 && synchro(printed(summon)) && !synchroRecipe(summon, cards))) return;
        const params = [...weights.slice(0, mandatory.length), ...group.map(x => weights[x.index + mandatory.length])];
        const mins = params.map(values => Math.min(...values));
        const valid = mode === 1
          ? params.reduce((sum, values) => sum + Math.max(...values), 0) >= target &&
            mins.reduce((sum, value) => sum + value, 0) - Math.min(...mins) < target
          : params.reduce((totals, values) => new Set([...totals].flatMap(total =>
            values.map(value => total + value).filter(value => value <= target))), new Set([0])).has(target);
        if (!valid) return;
        const score = cards.reduce((sum, c) => sum + this.materialScore(c, summon), 0) / cards.length - cards.length * 12 +
          (summon ? this.summonGain(summon, [], cards) : 0);
        if (Number.isFinite(score) && (!picked || score > picked.score)) picked = { indices: group.map(x => x.index), cards, score };
      });
      return picked;
    };
    const allPool = this.pool.map((card, index) => ({ card, index }));
    const best = solveSum(pool, true) ?? (!this.materialTarget() ? solveSum(allPool, false) : undefined);
    if (!best) return this.fail(`no safe legal SELECT_SUM group for ${target}`);
    this.remember(best.cards, true);
    return this.emit({ indices: best.indices }, `Choose materials for ${summon} with total ${target}`, summon);
  }

  private places() {
    const places = this.p.places;
    const count = Math.max(1, this.p.count ?? 1);
    if (!places || !places.every(validPlace) || !integer(count, 1, places.length)) return this.fail('malformed zone selection');
    const extra = this.obs.intent?.card?.location === L.EXTRA;
    const options = ranked(places, place => {
      const column = spellColumn(place.sequence);
      const blocked = place.location === L.SZ && this.obs.impermColumns.has(place.controller === 0 ? column : 4 - column);
      if (this.p.opcode === 24) return place.controller * 100 + (place.location === L.MZ ? 40 : 0) -
        (blocked ? 20 : 0) - Math.abs(place.sequence - 2);
      if (place.controller !== 0) return -100;
      if (extra && place.location === L.MZ && place.sequence >= 5) return 50;
      const opposingSet = this.enemies.some(c => backrow(c) && !face(c) && c.sequence === 4 - place.sequence);
      return (blocked ? -1000 : 0) + (opposingSet && place.location === L.SZ ? -20 : 0) - Math.abs(place.sequence - 2);
    });
    return this.emit({ indices: options.slice(0, count).map(x => x.index) }, 'Choose native placement');
  }

  private positionChoice() {
    const c = this.source.card ?? printed(this.source.code);
    const preferred = publicBattlePosition(publicCard(this.detail(c)), this.publicCards,
      this.goingSecond && this.swing(c) > 0);
    const order = preferred === 1 ? [1, 4, 8, 2] : [4, 1, 8, 2];
    const value = order.find(pos => this.choices.some(x => x.value === pos));
    return value === undefined ? this.fail('no legal native battle position') : this.value(value, 'Choose battle position', c.code);
  }

  private declare() {
    if (this.source.code !== C.crossout) return this.fail('unknown card declaration');
    const deckCodes = new Set(this.inventory(L.DECK).map(c => c.code));
    const filters = this.p.filters ?? [];
    const explicit = filters.filter((_, index) => filters[index + 1] === 0x40000100);
    const offered = (this.p.announceCards ?? []).map(c => c.code);
    const allowed = explicit.length ? explicit : offered;
    const pickAllowed = (target: number) =>
      allowed.length ? (allowed.find(code => code === target) ?? allowed.find(code => artworkCode(code) === target)) : target;
    const enemy = this.counteredEnemy();
    const candidates: number[] = [];
    if (enemy && deckCodes.has(enemy.card)) candidates.push(enemy.card);
    for (const c of this.foes) if (deckCodes.has(c.code)) candidates.push(c.code);
    for (const c of this.s.cards) if (c.controller === 1 && deckCodes.has(c.code)) candidates.push(c.code);
    for (const code of deckCodes) candidates.push(code);
    for (const target of candidates) {
      const match = pickAllowed(target);
      if (match !== undefined) return this.emit({ value: match }, `Declare card ${target} for Crossout`, target);
    }
    if (allowed.length) return this.emit({ value: allowed[0] }, `Declare fallback card ${allowed[0]} for Crossout`, allowed[0]);
    return this.fail('Crossout has no valid opposing name');
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('native RETRY or incorrect prompt owner');
    if (this.choices.some(c => !c || !integer(c.value, -1, 0xffffffff) || typeof c.label !== 'string' ||
        c.card != null && !validCard(c.card))) return this.fail('invalid native choice');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: case 30: return this.yesNo();
      case 14: case 143: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.positionChoice();
      case 21: case 25: {
        if (!this.p.cards || !this.pool.length) return this.fail('no native sort candidates');
        const order = ranked(this.pool, c => this.p.opcode === 21 ? c.code === C.cork ? 250 :
          c.code === C.glider || c.code === C.terrortop ? 230 : c.code === C.dama ? 125 : 170 : this.search(c, this.source.code));
        return this.emit({ indices: order.map(x => x.index) }, 'Order native card candidates');
      }
      case 22: {
        let remaining = this.p.count;
        if (!this.p.cards || !integer(remaining, 0, 0xffff)) return this.fail('malformed native counter allocation');
        const counts = this.pool.map(c => {
          if (!integer(c.available, 0, 0xffff)) this.fail('malformed available counter count');
          const take = Math.min(c.available, remaining!);
          remaining! -= take;
          return take;
        });
        if (remaining) return this.fail('insufficient native counters');
        return this.emit({ counts }, 'Allocate required counters');
      }
      case 23: return this.materialSum();
      case 132: return this.value(2, 'Choose scissors');
      case 140: case 141: {
        const count = this.p.count;
        if (!integer(count, 1, this.choices.length)) return this.fail('malformed race or attribute declaration');
        const property = this.p.opcode === 140 ? race : attribute;
        const order = ranked(this.choices, choice => this.foes.filter(c => !!(property(c) & choice.value)).length);
        return this.emit({ indices: order.slice(0, count).map(x => x.index) }, 'Declare matching visible race or attribute');
      }
      case 142: return this.declare();
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class SpeedroidPilot {
  private readonly deck: SpeedroidDeck;
  private readonly observations = new Observations();
  private readonly trace: { turn: number; opcode: number; code?: number; reason: string }[] = [];
  private decisions = 0;

  constructor(deck: SpeedroidDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7ffffffe)))) {
      throw new Error('SpeedroidPilot: expected physical Main, Extra and optional Side Deck IDs');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, messages: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(n => integer(n, -0x7fffffff, 0x7fffffff)) ||
        !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END) || !Array.isArray(messages))
      throw new Error('SpeedroidPilot: invalid visible native state');
    const view = artworkView(state);
    const p = view.prompt;
    if (p && (!integer(p.opcode, 0, 255) || p.card != null && !validCard(p.card) ||
        [p.cards, p.selected, p.mandatory, p.announceCards].some(cards =>
          cards !== undefined && (!Array.isArray(cards) || !cards.every(validCard))) ||
        p.choices !== undefined && !Array.isArray(p.choices))) {
      throw new Error('SpeedroidPilot: invalid native prompt');
    }
    // Announcement filters carry physical passcodes. Project only the strategic view.
    if (p?.announceCards && state.prompt?.announceCards) p.announceCards = state.prompt.announceCards;
    this.observations.observe(view, messages);
    if (!p) return null;
    const decision = new Policy(view, p, this.observations, this.deck).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const obs = this.observations;
    return {
      program: 'speedroid' as const,
      turn: obs.turn,
      decisions: this.decisions,
      drawPressure: { ...obs.drawEffects, drawsGiven: obs.drawsGiven },
      locks: [...new Set(obs.locks.map(lock => lock.kind))],
      terminals: [...new Set(this.deck.extra.filter(code => boss(printed(code))))],
      deck: { main: [...this.deck.main], extra: [...this.deck.extra], side: [...(this.deck.side ?? [])] },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
