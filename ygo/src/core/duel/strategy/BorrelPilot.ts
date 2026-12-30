import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, SHARED_LOC as L, SHARED_POS as P,
  guardHandTrapPhase, guardNormalSummon, isBattleAttackTargetPrompt, parseNativeMessages, resolvePromptCardCode,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  REFLECT_DAMAGE_MONSTERS, publicBattleAttackValue, publicBattlePosition, publicDoubleAttackTarget, publicFieldRemovalValue,
  publicGraveRemovalValue, publicRemovalWindowValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicChainNegationTargetValue, publicEffectClearsBoard,
  publicEffectMovesFromGrave, publicEffectSpecialSummons, publicEffectThreatensFieldTarget,
  publicEffectOnlyNegatesFieldTargets, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import type { LinkMaterial, LinkMaterialRule } from './SharedLinkMaterials.ts';
import type { NativeAnswer } from '../NativeDuelClient';

export const BORREL_CARDS = {
  oneForOne: 2295440, // 一对一
  trisborrel: 3957130, // 三枪管龙
  fancyBall: 4993187, // W：P变幻舞夜
  berserker: 5041348, // 天威之龙鬼神
  destrudo: 5560911, // 亡龙之战栗-死欲龙
  recharger: 5969957, // 弹丸重填龙
  regenerator: 6556178, // 枪管上膛
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  abyss: 9753964, // 琰魔龙 红莲魔·渊
  imperm: 10045474, // 无限泡影
  romulus: 11969228, // 龙骑兵团骑士-始枪龙骑士
  pisty: 13143275, // 守护龙 毗斯缇
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  seyfert: 15381421, // 辉光龙 赛弗特龙
  chaosAngel: 22850702, // 混沌之双翼
  maxx: 23434538, // 增殖的G
  dillingerous: 23732205, // 德林加凶枪龙
  calledBy: 24224830, // 墓穴的指名者
  seal: 24361622, // 天球之圣刻印
  talent: 25311006, // 三战之才
  loader: 25554552, // 弹丸快装龙
  magna: 26655293, // 马格努姆弹丸龙
  quartet: 27519978, // 四花缭乱之灵使
  savage: 27548199, // 装弹枪管狞猛龙
  disPater: 27572350, // 深渊之神兽 狄斯·帕忒耳
  crimson: 29053656, // 红龙 魁札尔科亚特尔
  sp: 29301450, // S：P小夜骑士
  quickLaunch: 31443476, // 速攻旋转
  silver: 32476603, // 银色弹丸龙
  lubellion: 32731036, // 深渊之兽 赫界龙
  magnahmut: 33854624, // 深渊之兽 玛格巨龙
  regained: 34090915, // 复烙印
  boot: 36668118, // 旋转引导扇区
  doubleTrigger: 38129297, // 双式扳机
  impulse: 40366667, // 灵王的波动
  shrine: 41620959, // 龙之灵庙
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  synchron: 48355999, // 弹丸同调士
  barrage: 53481938, // 弹丸雨幕龙
  levianeer: 55878038, // 混源龙 巨涡始祖神
  ogre: 59438930, // 幽鬼兔
  saronir: 60242223, // 深渊之兽 萨隆魔龙
  collapserpent: 61901281, // 暗黑龙 坍缩星蛇
  ravine: 62265044, // 龙之溪谷
  burningSoul: 65541655, // 真红莲新星龙-燃烧之魂
  ip: 65741786, // I：P百变莱娜
  shroud: 66452432, // 套筒枪管龙
  caliber: 67127799, // 弹丸口径龙
  absorouter: 67748760, // 绝对路由龙
  tracer: 68464358, // 弹丸曳光龙
  noctovision: 70333910, // 暗视龙
  upstart: 70368879, // 成金哥布林
  rda: 70902743, // 红莲魔龙
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  striker: 73539069, // 主动撞针龙
  belle: 73642296, // 屋敷童
  phantazmay: 78661338, // 幻创龙 奇幻龙人神
  phantazmayAlt: 78661339, // 幻创龙 奇幻龙人神
  fullmetal: 80870883, // 真红眼黑重钢龙
  foolish: 81439173, // 愚蠢的埋葬
  fatalflare: 84464389, // 装弹枪管死焰龙
  sword: 85289965, // 刺刀枪管龙
  scarred: 87451661, // 真红莲魔
  reboot: 87607094, // 枪管重启
  redmd: 88264978, // 真红眼暗钢龙
  metamorph: 89812483, // 金属化·强化反射装甲
  triple: 89875646, // 三重枪管旋转
  breach: 90011273, // 后膛枪管龙
  rebellion: 90091224, // 四天之龙 暗叛逆超量龙
  ophion: 91279700, // 入魔龙主 俄菲翁
  blackMetal: 93969023, // 黑钢龙
  droll: 94145021, // 小丑与锁鸟
  destorbim: 94641726, // 岚忌龙 死风布涅
  veiler: 97268402, // 效果遮蒙者
  end: 98630720, // 前托枪管龙
  detonator: 98937206, // 弹丸引爆龙
  wyverburster: 99234526, // 辉白龙 暴源翼龙
  chaosSpace: 99266988, // 混沌领域
} as const;

const C = BORREL_CARDS;

// Printed facts for native candidates that omit query metadata. Field queries override these values.
type Print = readonly [type: number, level: number, attack: number, defenseOrMarkers: number, race: number, attribute: number];
const PRINTED: Readonly<Partial<Record<number, Print>>> = {
  [C.oneForOne]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.trisborrel]: [0x4000021, 3, 2300, 11, 0x2000, 0x20],
  [C.fancyBall]: [0x4000021, 3, 2400, 133, 0x1000000, 0x20],
  [C.berserker]: [0x2021, 8, 3000, 0, 0x800000, 0x20],
  [C.destrudo]: [0x1021, 7, 1000, 3000, 0x2000, 0x20],
  [C.recharger]: [0x21, 4, 0, 2100, 0x2000, 0x20],
  [C.regenerator]: [0x40002, 0, 0, 0, 0x0, 0x0],
  [C.druiswurm]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.abyss]: [0x2021, 9, 3200, 2500, 0x2000, 0x20],
  [C.imperm]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.romulus]: [0x4000021, 2, 1200, 5, 0x2000, 0x8],
  [C.pisty]: [0x4000021, 1, 1000, 32, 0x2000, 0x20],
  [C.ash]: [0x1021, 3, 0, 1800, 0x10, 0x4],
  [C.seyfert]: [0x21, 4, 1800, 0, 0x2000, 0x10],
  [C.chaosAngel]: [0x2021, 10, 3500, 2800, 0x8, 0x20],
  [C.maxx]: [0x21, 2, 500, 200, 0x800, 0x1],
  [C.dillingerous]: [0x4000021, 2, 1600, 130, 0x2000, 0x20],
  [C.calledBy]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.seal]: [0x4000021, 2, 0, 5, 0x2000, 0x10],
  [C.talent]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.loader]: [0x21, 4, 1500, 1500, 0x2000, 0x20],
  [C.magna]: [0x21, 4, 1800, 1200, 0x2000, 0x20],
  [C.quartet]: [0x4000021, 4, 1850, 45, 0x2, 0x10],
  [C.savage]: [0x2021, 8, 3000, 2500, 0x2000, 0x20],
  [C.disPater]: [0x2021, 10, 3500, 3500, 0x2000, 0x20],
  [C.crimson]: [0x2021, 12, 0, 0, 0x2000, 0x20],
  [C.sp]: [0x4000021, 2, 1600, 40, 0x1, 0x20],
  [C.quickLaunch]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.silver]: [0x21, 4, 1900, 100, 0x2000, 0x20],
  [C.lubellion]: [0x2000021, 8, 2500, 3000, 0x2000, 0x10],
  [C.magnahmut]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.regained]: [0x20002, 0, 0, 0, 0x0, 0x0],
  [C.boot]: [0x80002, 0, 0, 0, 0x0, 0x0],
  [C.doubleTrigger]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.impulse]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.shrine]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.fuwalos]: [0x21, 4, 100, 600, 0x200, 0x8],
  [C.synchron]: [0x1021, 1, 0, 0, 0x2000, 0x20],
  [C.barrage]: [0x21, 5, 1500, 1600, 0x2000, 0x20],
  [C.levianeer]: [0x2000021, 8, 3000, 0, 0x2000, 0x20],
  [C.ogre]: [0x1021, 3, 0, 1800, 0x100000, 0x10],
  [C.saronir]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.collapserpent]: [0x2000021, 4, 1800, 1700, 0x2000, 0x20],
  [C.ravine]: [0x80002, 0, 0, 0, 0x0, 0x0],
  [C.burningSoul]: [0x2021, 12, 3500, 3000, 0x2000, 0x20],
  [C.ip]: [0x4000021, 2, 800, 5, 0x1000000, 0x20],
  [C.shroud]: [0x4000021, 5, 3500, 47, 0x2000, 0x20],
  [C.caliber]: [0x1021, 4, 1700, 100, 0x2000, 0x20],
  [C.absorouter]: [0x21, 7, 1200, 2800, 0x2000, 0x20],
  [C.tracer]: [0x1021, 4, 1600, 1000, 0x2000, 0x20],
  [C.noctovision]: [0x21, 7, 0, 2800, 0x2000, 0x20],
  [C.upstart]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.rda]: [0x2021, 8, 3000, 2000, 0x2000, 0x20],
  [C.baldrake]: [0x21, 6, 2500, 2000, 0x2000, 0x20],
  [C.striker]: [0x4000021, 1, 1000, 8, 0x2000, 0x20],
  [C.belle]: [0x1021, 3, 0, 1800, 0x10, 0x1],
  [artworkCode(C.phantazmay)]: [0x21, 7, 2400, 1800, 0x2000, 0x20],
  [C.fullmetal]: [0x2000021, 8, 3400, 2400, 0x20, 0x20],
  [C.foolish]: [0x2, 0, 0, 0, 0x0, 0x0],
  [C.fatalflare]: [0x61, 8, 2500, 2000, 0x2000, 0x20],
  [C.sword]: [0x4000021, 4, 3000, 139, 0x2000, 0x20],
  [C.scarred]: [0x2021, 8, 3000, 2500, 0x2000, 0x20],
  [C.reboot]: [0x100004, 0, 0, 0, 0x0, 0x0],
  [C.redmd]: [0x21, 10, 2800, 2400, 0x2000, 0x20],
  [C.metamorph]: [0x4, 0, 0, 0, 0x0, 0x0],
  [C.triple]: [0x10002, 0, 0, 0, 0x0, 0x0],
  [C.breach]: [0x4000021, 2, 1200, 3, 0x2000, 0x20],
  [C.rebellion]: [0x800021, 4, 2500, 2000, 0x2000, 0x20],
  [C.ophion]: [0x800021, 4, 2550, 1650, 0x2000, 0x20],
  [C.blackMetal]: [0x21, 1, 600, 600, 0x2000, 0x20],
  [C.droll]: [0x21, 1, 0, 0, 0x2, 0x8],
  [C.destorbim]: [0x2021, 11, 3000, 2800, 0x2000, 0x20],
  [C.veiler]: [0x1021, 1, 0, 0, 0x2, 0x10],
  [C.end]: [0x4000021, 5, 3500, 173, 0x2000, 0x20],
  [C.detonator]: [0x21, 7, 1800, 2500, 0x2000, 0x20],
  [C.wyverburster]: [0x2000021, 4, 1700, 1800, 0x2000, 0x10],
  [C.chaosSpace]: [0x2, 0, 0, 0, 0x0, 0x0],
};

export interface BorrelDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}
type Place = Pick<GuardrailCard, 'controller' | 'location' | 'sequence'>;
interface Card extends GuardrailCard {
  attribute?: number;
  race?: number;
  linkMarker?: number;
  status?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: string | number;
  direct?: boolean | number;
  forced?: boolean;
}
interface Choice { label: string; value: number; card?: Card | null; descriptionId?: number }
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  hint?: number | string;
  count?: number;
  mode?: number;
  target?: number;
  forced?: boolean;
}
interface State {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: readonly number[];
  cards: readonly Card[];
  prompt?: Prompt | null;
}
interface Decision { answer: NativeAnswer; reason: string; code?: number }

type Action = 'normal' | 'special' | 'activate' | 'attack' | 'set' | 'setMonster' | 'reposition' |
  'flip' | 'battle' | 'main2' | 'end' | 'pass' | 'shuffle';
type Actor = { code: number; effect: number; card?: Card };
type Intent = Actor & { action: Action };
type LinkContext = { quickSource?: Card; field?: readonly Card[] };
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  resolved?: boolean;
  negated?: boolean;
  hand?: boolean;
  targets?: PublicTarget[];
};
type Variant = 'ocg' | 'rda' | 'bystial' | 'metal';

const DARK = 0x20, LIGHT = 0x10, DRAGON = 0x2000;
const MONSTER = 1, EFFECT = 0x20, TUNER = 0x1000, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const MP1 = 4, MP2 = 256, END = 512;
const H = {
  returnToHand: 249, release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, hand: 506,
  deck: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, face: 514,
  equip: 518, detach: 519, link: 533, attack: 549, target: 551, disable: 573,
};
const ROKKETS = new Set<number>([
  C.barrage, C.loader, C.tracer, C.caliber, C.synchron, C.recharger, C.detonator, C.magna, C.silver,
]);
const BYSTIALS = new Set<number>([C.magnahmut, C.druiswurm, C.saronir, C.baldrake]);
const DEATH_TRIGGERS = new Set<number>([C.barrage, C.magna, C.silver]);
const TERMINALS = new Set<number>([
  C.end, C.shroud, C.sword, C.savage, C.disPater, C.abyss, C.ophion, C.seal, C.fullmetal,
  C.burningSoul, C.crimson, C.chaosAngel, C.destorbim, C.berserker, C.fancyBall, C.sp, C.ip,
]);
const PROTECTED_FROM_POP = new Set<number>([...TERMINALS, C.fatalflare, C.scarred, C.rda]);
const ESTABLISHED_TERMINALS = new Set<number>([
  C.end, C.shroud, C.sword, C.savage, C.disPater, C.abyss, C.seal, C.ophion, C.fullmetal,
  C.burningSoul, C.crimson, C.chaosAngel, C.berserker, C.destorbim,
]);
const PURULIA = 84192580;
const MEOWLS = 87126721;
const DRAW_TAX = [C.maxx, C.fuwalos, PURULIA, MEOWLS];
const PHANTAZMAY = artworkCode(C.phantazmay);
const NIBIRU = 27204311;
const RYZEAL_DETONATOR = 34909328;
const RYZEAL_CARDS = new Set([8633261, 35844557, 34022970, 72238166, 7511613, RYZEAL_DETONATOR, 6798031, 60394026]);
const MIRROR_FORCE = 44095762;
const ATTACK_POSITION_WIPES = new Set([MIRROR_FORCE, 5650082, 47475363]);
const FIELD_WIPES = new Set([53582587, 53129443]); // Torrential Tribute, Dark Hole
const ALBION_SANCTIFIRE = 38811586;
const DARK_LOCK_EFFECTS = new Set<number>([
  C.barrage * 16, C.loader * 16, C.tracer * 16, C.synchron * 16, C.detonator * 16 + 1,
]);

const number = (n: unknown, min = 0, max = 0xffffffff): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const hasType = (c: LinkMaterial, type: number) => !!((c.type ?? 0) & type);
const face = (c: LinkMaterial) => !!((c.position ?? P.FACE_UP) & P.FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const dark = (c: LinkMaterial) => !!((c.attribute ?? 0) & DARK);
const dragon = (c: LinkMaterial) => !!((c.race ?? 0) & DRAGON);
const lightDark = (c: Card) => !!((c.attribute ?? 0) & (DARK | LIGHT));
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level ?? 0;
type Address = Omit<Place, 'sequence'> & { sequence?: number };
const same = (a: Address, b: Address) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const sameCard = (a: LinkMaterial, b: LinkMaterial) => a.code === b.code && same(a, b);
const slot = (c: Address) => c.controller + ':' + c.location + ':' + c.sequence;
const reflects = (c: Card) => face(c) && !disabled(c) && REFLECT_DAMAGE_MONSTERS.has(c.code);
const effectIndex = (code: number, desc: number) => code > 0 && Math.floor(desc / 16) === code ? desc % 16 : -1;
const choiceDesc = (c: Choice) => artworkDescription(c.descriptionId ??
  (typeof c.card?.description === 'number' ? c.card.description : /^\d+$/.test(c.label) ? Number(c.label) : 0));
const rank = <T>(items: readonly T[], score: (c: T) => number) =>
  items.map((card, index) => ({ card, index, score: score(card) })).sort((a, b) => b.score - a.score || a.index - b.index);

function facts(c: Card): Card {
  const print = PRINTED[c.code];
  if (!print) return c;
  const [type, lv, attack, extra, race, attribute] = print;
  const details = type & LINK ? { link: lv, linkMarker: extra } :
    type & XYZ ? { rank: lv, defense: extra } : { level: lv, defense: extra };
  return { type, attack, race, attribute, ...details, ...c };
}

function cardOf(code: number, location: number, sequence = 0): Card {
  return facts({ code, controller: 0, location, sequence });
}

function validPlace(c: unknown): c is Place {
  if (!c || typeof c !== 'object') return false;
  const p = c as Place;
  return number(p.controller, 0, 1) && number(p.location, 1, 255) && number(p.sequence, 0, 255);
}

function validCard(c: unknown): c is Card {
  return validPlace(c) && number((c as Card).code, 0, 0x7fffffff);
}

const actions: Readonly<Record<string, Action>> = {
  通常召唤: 'normal', 特殊召唤: 'special', 反转召唤: 'flip', 发动: 'activate', 连锁发动: 'activate',
  覆盖怪兽: 'setMonster', '覆盖魔法／陷阱': 'set', 改变表示形式: 'reposition',
  进入战斗阶段: 'battle', '进入主要阶段 2': 'main2', 结束回合: 'end', '不连锁／继续': 'pass', 洗切手牌: 'shuffle',
  攻击: 'attack', 直接攻击: 'attack',
};

function actionOf(choice: Choice, opcode: number): Action | undefined {
  if (opcode === 16) return choice.value === -1 && !choice.card ? 'pass' : choice.card ? 'activate' : undefined;
  if (actions[choice.label]) return actions[choice.label];
  const command = choice.value & 0xffff;
  const menu: readonly Action[] = opcode === 11 ?
    ['normal', 'special', 'reposition', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle'] :
    ['activate', 'attack', 'main2', 'end'];
  return menu[command];
}

function fail(reason: string): never {
  throw new Error('BorrelPilot: ' + reason);
}

class Observation {
  turn = -1;
  cursor = 0;
  chain: Chain[] = [];
  solving?: Chain;
  intent?: Intent;
  hint = 0;
  hintSource = 0;
  summon = 0;
  destroyTarget?: Card;
  darkExtra = false;
  summonLock = false;
  impulseLock = false;
  drawTax = new Set<number>();
  taxDraws = 0;
  maxxHasDrawn = false;
  swordDoubleAttack = new Set<string>();
  taxSummons = 0;
  drawLock = false;
  opponentMonsterEffect = false;
  used = new Set<number>();
  tripleModes = new Set<number>();
  impermColumns = new Set<number>();
  summoned = new Set<number>();
  attacks = new Map<string, number>();
  refusedAttacks = new Set<string>();
  noAttack = new Set<string>();
  noLinkMaterial = new Set<string>();
  noDirectAttack = false;
  levianeerAttributes = 0;
  attacking?: Place;
  lastTriggerEvent?: 'enemySummon' | 'banish';
  burnedSoul = false;
  private summonOrigins = new Map<string, { code: number; from: number; summoner: number }>();
  private specialSummoning = new Map<string, { code: number; from: number; summoner: number }>();
  private normalSummoning = false;

  private clearChain() {
    this.chain = [];
    this.solving = this.intent = this.destroyTarget = undefined;
    this.hint = this.hintSource = this.summon = 0;
  }

  private newTurn() {
    this.clearChain();
    this.attacking = this.lastTriggerEvent = undefined;
    this.darkExtra = this.summonLock = this.drawLock = this.opponentMonsterEffect = false;
    this.drawTax.clear();
    this.taxDraws = 0;
    this.maxxHasDrawn = false;
    this.swordDoubleAttack.clear();
    this.taxSummons = 0;
    this.summonOrigins.clear();
    this.specialSummoning.clear();
    this.normalSummoning = false;
    this.used.clear();
    this.tripleModes.clear();
    this.impermColumns.clear();
    this.summoned.clear();
    this.attacks.clear();
    this.refusedAttacks.clear();
    this.noAttack.clear();
    this.noLinkMaterial.clear();
    this.noDirectAttack = false;
    this.levianeerAttributes = 0;
  }

  observe(turn: number, history?: readonly NativeMessage[]) {
    if (!history) {
      if (turn !== this.turn) this.newTurn();
      this.turn = turn;
      return;
    }
    if (history.length < this.cursor) fail('native message history moved backwards');
    const required: Readonly<Partial<Record<number, number>>> = {
      2: 7, 40: 2, 50: 17, 60: 9, 62: 9, 70: 17, 72: 2, 73: 2, 75: 2, 76: 2, 83: 2, 110: 9,
    };
    const pending = history.slice(this.cursor);
    const hidden = (m: NativeMessage) => m.raw.length === 2 && [2, 70, 72, 73, 75, 76].includes(m.opcode);
    // The snapshot may be on the next turn while the batch still starts with the old chain's tail.
    // When that boundary is in the stream, only MSG_NEW_TURN resets the turn.
    if (turn !== this.turn && !pending.some(m => m.opcode === 40)) this.newTurn();
    for (const m of pending) {
      if (!m || !number(m.opcode, 1, 255) || typeof m.raw !== 'string' ||
          !/^(?:[\da-f]{2})+$/i.test(m.raw) || parseInt(m.raw.slice(0, 2), 16) !== m.opcode)
        fail('malformed native message');
      // A projected message may retain just the opcode.
      if (hidden(m)) continue;
      if (m.raw.length / 2 < (required[m.opcode] ?? 1)) fail('truncated native opcode ' + m.opcode);
    }
    for (const m of artworkMessages(pending)) {
      if (hidden(m)) {
        if (m.opcode === 72 || m.opcode === 73) this.solving = undefined;
        continue;
      }
      const bytes = Uint8Array.from(m.raw.match(/../g)!, x => parseInt(x, 16));
      const view = new DataView(bytes.buffer);
      const word = (at: number) => view.getUint32(at, true);
      const at = (i: number): Place => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      if (m.opcode === 2 && bytes[2] === 0) {
        if (bytes[1] === 3) this.hint = word(3);
        if (bytes[1] === 2 || bytes[1] === 10) this.hintSource = artworkCode(word(3));
      }
      if (m.opcode === 2 && bytes[1] === 11 && this.solving?.code === C.imperm &&
          this.solving.controller === 1 && this.solving.location === L.SZ) {
        const column = this.solving.sequence;
        // HINT_ZONE is emitted only after the set Impermanence applies its column effect.
        if (column < 5 && word(3) === 1 << (column + 8)) this.impermColumns.add(4 - column);
      }
      if (m.opcode === 83) {
        if (bytes.length !== 2 + bytes[1] * 4) fail('invalid native target group');
        const link = this.solving ?? this.chain.at(-1);
        if (link) {
          const targets = link.targets ??= [];
          for (let i = 0; i < bytes[1]; i++) {
            const target = at(2 + i * 4);
            if (!targets.some(x => same(x, target))) targets.push(target);
          }
        }
      }
      if (m.opcode === 110) {
        this.attacking = at(1);
        const key = slot(this.attacking);
        this.attacks.set(key, (this.attacks.get(key) ?? 0) + 1);
      }
      if (m.opcode === 114) this.attacking = undefined;
      if (m.opcode === 50) {
        const from = at(5), to = at(9), resolving = this.solving?.code;
        if (to.location === L.BANISHED && bytes[12] & P.FACE_UP) this.lastTriggerEvent = 'banish';
        if (from.location === L.MZ) {
          this.summonOrigins.delete(slot(from));
          this.specialSummoning.delete(slot(from));
        }
        if (from.location === L.MZ) {
          const count = this.attacks.get(slot(from));
          const doubleAttack = this.swordDoubleAttack.delete(slot(from));
          this.attacks.delete(slot(from));
          if (to.location === L.MZ && from.controller === to.controller) {
            if (count) this.attacks.set(slot(to), count);
            if (doubleAttack) this.swordDoubleAttack.add(slot(to));
          }
        }
        const noAttack = from.location === L.MZ && this.noAttack.delete(slot(from));
        const noLink = from.location === L.MZ && this.noLinkMaterial.delete(slot(from));
        if (to.controller === 0 && to.location === L.MZ) {
          if (word(13) & 0x800) this.summonOrigins.set(slot(to), {
            code: artworkCode(word(1) & 0x7fffffff), from: from.location, summoner: this.solving?.controller ?? to.controller,
          });
          if (resolving === C.quickLaunch && from.location === L.DECK ||
              resolving === C.detonator && from.location === L.SZ || noAttack && from.controller === to.controller)
            this.noAttack.add(slot(to));
          if (this.solving?.desc === C.romulus * 16 + 1 && from.location === L.HAND ||
              noLink && from.controller === to.controller) this.noLinkMaterial.add(slot(to));
        }
      }
      if (m.opcode === 60) this.normalSummoning = bytes[5] === 0;
      if (m.opcode === 61) {
        if (this.normalSummoning) this.taxDraws += this.drawCost([L.HAND], false);
        this.normalSummoning = false;
      }
      if (m.opcode === 62 && bytes[5] === 0) {
        const code = artworkCode(word(1) & 0x7fffffff), key = slot(at(5));
        const origin = this.summonOrigins.get(key);
        this.summonOrigins.delete(key);
        this.specialSummoning.set(key, origin?.code === code ? origin : {
          code, from: 0, summoner: this.solving?.controller ?? 0,
        });
      }
      if ((m.opcode === 60 || m.opcode === 62) && bytes[5] === 1) this.lastTriggerEvent = 'enemySummon';
      if (m.opcode === 63 && this.specialSummoning.size) {
        const group = [...this.specialSummoning.values()];
        const origins = group.filter(x => x.summoner === 0).map(x => x.from);
        this.maxxHasDrawn ||= origins.length > 0 && this.drawTax.has(C.maxx) && !this.drawLock;
        this.taxDraws += this.drawCost(origins);
        if (this.drawTax.size) this.taxSummons += group.length;
        for (const x of group) this.summoned.add(x.code);
        this.specialSummoning.clear();
      }
      for (const e of parseNativeMessages([m])) {
        if (e.kind === 'new_turn') this.newTurn();
        if (e.kind === 'chaining') {
          if (!number(e.controller, 0, 1) || !e.chainIndex || this.chain.some(x => x.chainIndex === e.chainIndex))
            fail('invalid native chain address');
          const hand = e.location === L.HAND || this.intent?.code === e.code && this.intent.card?.location === L.HAND;
          this.chain.push({ ...e, hand });
          this.hint = this.hintSource = 0;
          if (e.controller === 0) {
            this.used.add(e.desc || e.code * 16);
            if (e.code === C.burningSoul && effectIndex(e.code, e.desc) === 0) this.burnedSoul = true;
          } else if (PRINTED[e.code]?.[0] === undefined || (PRINTED[e.code]![0] & MONSTER)) {
            this.opponentMonsterEffect = true;
          }
        }
        if (e.kind === 'chain_solving') {
          this.solving = this.chain.find(x => x.chainIndex === e.chainIndex);
        }
        if (e.kind === 'chain_negated' || e.kind === 'chain_solved') {
          const link = this.chain.find(x => x.chainIndex === e.chainIndex);
          if (link) {
            if (e.kind === 'chain_negated') link.negated = true;
            else {
              if (!link.resolved && !link.negated) this.resolve(link);
              link.resolved = true;
            }
          }
          if (e.kind === 'chain_solved' && this.solving?.chainIndex === e.chainIndex) this.solving = undefined;
        }
        if (e.kind === 'chain_end') this.clearChain();
      }
    }
    this.turn = turn;
    this.cursor = history.length;
  }

  drawCost(origins: readonly number[], special = true) {
    if (!origins.length || this.drawLock) return 0;
    return (special && this.drawTax.has(C.maxx) ? 1 : 0) +
      (this.drawTax.has(PURULIA) && origins.includes(L.HAND) ? 1 : 0) +
      (special && this.drawTax.has(C.fuwalos) && origins.some(loc => loc === L.DECK || loc === L.EXTRA) ? 1 : 0) +
      (special && this.drawTax.has(MEOWLS) && origins.some(loc => loc === L.GY || loc === L.BANISHED) ? 1 : 0);
  }

  private resolve(link: Chain) {
    if (link.code === C.droll) this.drawLock = true;
    if (link.controller === 1) {
      if (DRAW_TAX.includes(link.code)) this.drawTax.add(link.code);
      return;
    }
    if (DARK_LOCK_EFFECTS.has(link.desc)) this.darkExtra = true;
    if (link.code === C.impulse && link.hand) this.impulseLock = true;
    if (link.desc === C.crimson * 16) this.summonLock = true;
    if (link.desc === C.sp * 16) this.noDirectAttack = true;
    if (link.desc === C.sword * 16) this.swordDoubleAttack.add(slot(link));
    if (link.code === C.levianeer && link.location === L.MZ) this.noAttack.add(slot(link));
  }

  hasUsed(code: number, index = 0) { return this.used.has(code * 16 + index); }
}

const DIRECTIONS = [
  [1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
  [64, -1, 1], [128, 0, 1], [256, 1, 1],
];
function coordinates(c: Place): [number, number] {
  if (c.sequence < 5) return [c.controller === 0 ? c.sequence : 4 - c.sequence, c.controller === 0 ? 0 : 2];
  return [(c.sequence === 5) === (c.controller === 0) ? 1 : 3, 1];
}

function arrowsTo(c: Card, place: Place): boolean {
  if (!hasType(c, LINK) || !face(c) || c.location !== L.MZ || place.location !== L.MZ) return false;
  const [x, y] = coordinates(c), [tx, ty] = coordinates(place), d = c.controller === 0 ? 1 : -1;
  return DIRECTIONS.some(([bit, dx, dy]) => !!((c.linkMarker ?? 0) & bit) && x + d * dx === tx && y + d * dy === ty);
}

function subsets<T>(pool: readonly T[], max: number, visit: (group: readonly T[]) => void) {
  const group: T[] = [];
  function walk(start: number) {
    visit(group);
    if (group.length >= max) return;
    for (let i = start; i < pool.length; i++) {
      group.push(pool[i]);
      walk(i + 1);
      group.pop();
    }
  }
  walk(0);
}

function selectVariant(deck: BorrelDeck): Variant {
  if (deck.main.includes(C.blackMetal) || deck.main.includes(C.metamorph)) return 'metal';
  if (deck.extra.includes(C.scarred) || deck.extra.includes(C.crimson)) return 'rda';
  if (deck.main.includes(C.seyfert) || deck.main.includes(C.lubellion)) return 'bystial';
  return 'ocg';
}

class Policy {
  private readonly p: Prompt;
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly removed: Card[];
  private readonly enemies: Card[];
  private readonly monsters: Card[];
  private readonly chains: PublicEffect[];
  private readonly own: boolean;
  private readonly choices: Choice[];
  private readonly hint: number;

  constructor(private readonly s: State, prompt: Prompt, private readonly obs: Observation,
              private readonly deck: BorrelDeck, private readonly variant: Variant) {
    this.p = prompt;
    this.cards = s.cards.map(facts);
    const ownAt = (loc: number) => this.cards.filter(c => c.controller === 0 && c.location === loc);
    this.hand = ownAt(L.HAND);
    this.board = ownAt(L.MZ);
    this.backrow = ownAt(L.SZ);
    this.grave = ownAt(L.GY);
    this.removed = ownAt(L.BANISHED);
    this.enemies = this.cards.filter(c => c.controller === 1 && (c.location === L.MZ || c.location === L.SZ));
    this.monsters = this.enemies.filter(c => c.location === L.MZ);
    this.own = this.s.turnPlayer === 0;
    this.choices = prompt.choices ?? [];
    this.hint = typeof prompt.hint === 'number' && prompt.hint ? prompt.hint : obs.hint;
    this.chains = obs.chain.filter(x => !x.resolved).map(x => ({
      card: x.code, effect: Math.max(0, effectIndex(x.code, x.desc)), description: x.desc, owner: x.controller,
      location: x.location, sequence: x.sequence, key: String(x.chainIndex), disabled: x.negated, targets: x.targets,
    }));
  }

  private detail(c: Card) { return facts(publicSelectionDetails(c, this.cards)); }
  private get main() { return this.s.phase === MP1 || this.s.phase === MP2; }
  private get battle() { return this.s.phase >= 8 && this.s.phase <= 128; }
  private get freeMainZones() { return 5 - this.board.filter(c => c.sequence < 5).length; }
  private get context() {
    return { cards: this.cards, chains: this.chains, turnPlayer: this.s.turnPlayer, phase: this.s.phase, lp: this.s.lp };
  }
  private liveEnemyEffect(link: PublicEffect) {
    return link.owner === 1 && !link.disabled && !publicFieldEffectAlreadyNegated(link, this.cards);
  }
  private get foeLink() {
    const link = this.chains.at(-1);
    return link && this.liveEnemyEffect(link) ? link : undefined;
  }
  private get foeSource() {
    const e = this.foeLink;
    return e && this.enemies.find(c => c.code === e.card && c.location === e.location && c.sequence === e.sequence);
  }
  private clearsMonsters(link: PublicEffect) {
    return publicEffectClearsBoard(link) || link.location === L.SZ &&
      (FIELD_WIPES.has(link.card) || ATTACK_POSITION_WIPES.has(link.card));
  }
  private fieldThreat(link: PublicEffect, c: Card) {
    if (c.location === L.MZ && this.clearsMonsters(link))
      return !ATTACK_POSITION_WIPES.has(link.card) || !!((c.position ?? P.ATTACK) & P.ATTACK);
    return (publicEffectThreatensFieldTarget(link) || publicEffectOnlyNegatesFieldTargets(link) ||
      link.card === C.imperm) && !!link.targets?.some(t => same(t, c));
  }
  private pendingFieldThreat(c: Card) {
    return this.chains.some(link => this.liveEnemyEffect(link) && this.fieldThreat(link, c));
  }
  private get foeGrave() { return this.cards.filter(c => c.controller === 1 && c.location === L.GY); }
  private has(code: number, cards: readonly Card[] = this.hand) { return cards.some(c => c.code === code); }
  private live(code: number) { return this.board.some(c => c.code === code && face(c) && !disabled(c)); }
  private interruption(c: Card) { return TERMINALS.has(c.code) && !disabled(c) && face(c); }
  private retainedTerminal(c: LinkMaterial) {
    return c.controller === 0 && c.location === L.MZ && face(c) && ESTABLISHED_TERMINALS.has(c.code);
  }

  private deckLeft(code: number) {
    const known = this.cards.filter(c => c.controller === 0 && c.code === code);
    if (known.some(c => c.location === L.DECK)) return true;
    const outside = known.filter(c => c.location !== L.DECK && c.location !== L.EXTRA).length +
      this.cards.filter(c => c.controller === 0).reduce((n, c) => n + (c.overlays ?? []).filter(id => id === code).length, 0);
    return this.deck.main.filter(id => id === code).length > outside;
  }

  private inExtra(code: number) {
    const outside = this.cards.filter(c => c.controller === 0 && c.code === code && c.location !== L.EXTRA).length;
    return this.has(code, this.cards.filter(c => c.controller === 0 && c.location === L.EXTRA)) ||
      this.deck.extra.filter(id => id === code).length > outside;
  }

  private legalSummon(c: Card) {
    if (this.obs.summonLock) return false;
    if (c.location === L.EXTRA && this.obs.darkExtra && c.attribute && !dark(c)) return false;
    if (this.live(C.pisty) && c.race && !dragon(c)) return false;
    return level(c) < 5 || !this.cards.some(x => x.location === L.MZ && x.code === C.ophion &&
      face(x) && !disabled(x) && (x.overlays?.length ?? 0) > 0);
  }

  private hasBoardInterruption() {
    return this.board.some(c => {
      if (!this.interruption(c)) return c.code === C.rebellion && face(c) && !disabled(c) &&
        !!c.overlays?.length && this.inExtra(C.ophion) && !this.ryzealOpponent();
      switch (c.code) {
        case C.seal: return c.sequence >= 5;
        case C.ophion: return !!c.overlays?.length;
        case C.end: return this.grave.some(x => ROKKETS.has(x.code));
        case C.shroud: return this.board.some(x => ROKKETS.has(x.code) && this.popValue(x, C.shroud) > 0);
        case C.savage: return this.backrow.some(x => face(x) && hasType(x, LINK));
        case C.disPater: return this.disPaterInterruption();
        case C.fancyBall: return this.enemyLinkMaterial();
        case C.ip: case C.sword: case C.burningSoul: case C.chaosAngel: return false;
        default: return true;
      }
    });
  }

  private drawTaxScore(value: number, origins: readonly number[], payoff = false, special = true) {
    if (value <= 0 || !origins.length || !this.own || this.obs.drawLock || !this.obs.drawTax.size || this.lethal()) return value;
    const cost = this.obs.drawCost(origins, special);
    const resolving = this.obs.solving;
    let draws = this.obs.taxDraws, summons = this.obs.taxSummons;
    for (const link of this.obs.chain) {
      if (link.resolved || link.negated || link === resolving) continue;
      if (link.controller === 1) {
        if (link.code === ALBION_SANCTIFIRE && effectIndex(link.code, link.desc) === 0) summons++;
        continue;
      }
      const source = this.cards.find(c => c.code === link.code && same(c, link)) ?? cardOf(link.code, link.location);
      const queued = this.activationTax(source, effectIndex(link.code, link.desc)).origins;
      draws += this.obs.drawCost(queued);
      if (queued.length) summons++;
    }
    if (special && (summons >= 4 || summons >= 3 && !payoff && this.hasBoardInterruption())) return -1;
    if (!cost) return value;
    if (draws + cost > 4) return -1;
    const traps = [...this.hand, ...this.backrow].some(c => [C.imperm, C.impulse, C.reboot, C.calledBy].some(id => id === c.code) ||
      c.code === C.metamorph && this.bestMetalTribute() > -50);
    if (payoff) return this.hasBoardInterruption() && draws + cost > 2 && !this.foeLink ? -1 : value - cost * 12;
    if (this.hasBoardInterruption() || draws + cost > 2 || traps && draws >= 1) return -1;
    return Math.min(value - cost * 26, 186);
  }

  private summonBatchLimit() {
    return this.own && this.obs.drawTax.size && !this.obs.drawLock ? Math.min(this.freeMainZones, 4 - this.obs.taxSummons) : this.freeMainZones;
  }

  private remove(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    const value = publicFieldRemovalValue(c, undefined, { ...this.context, mode, targeted });
    return value > 0 ? value + Number(reflects(c)) * 40 : value;
  }
  private negate(c: Card, targeted = true) {
    if (c.controller !== 1 || !face(c) || disabled(c)) return -100;
    if (c.location === L.SZ) {
      const source = this.chains.find(x => x.owner === 1 && !x.disabled && !x.resolved &&
        x.location === c.location && x.sequence === c.sequence && x.card === c.code);
      if (source && (hasType(c, 0xe0000) || assessPublicEffect(source, this.context).removalStops))
        return 200 + assessPublicEffect(source, this.context).priority;
      return hasType(c, 0xe0000) ? Math.max(0, this.remove(c, 'return', targeted) - 15) : 0;
    }
    if (targeted) return publicChainNegationTargetValue(c, this.context);
    const source = this.chains.find(x => x.owner === 1 && !x.disabled && !x.resolved &&
      x.location === c.location && x.sequence === c.sequence && x.card === c.code && !publicProtocolProtection(x, this.context));
    return source ? 200 + assessPublicEffect(source, this.context).priority :
      publicNegationTargetValue(c, { ...this.context, targeted: false });
  }
  private bestRemoval(mode: RemovalMode = 'destroy', targeted = true) {
    return Math.max(0, ...this.enemies.map(c => this.remove(c, mode, targeted)));
  }

  private popValue(c: Card, source: number) {
    if (c.controller !== 0 || !face(c) || PROTECTED_FROM_POP.has(c.code) ||
        source === C.striker && c.location !== L.MZ ||
        source === C.shroud && (c.location !== L.MZ || !ROKKETS.has(c.code))) return -Infinity;
    if (source === C.tracer && this.chains.some(e => e.owner === 1 && publicEffectThreatensFieldTarget(e) &&
        e.targets?.some(x => same(x, c)))) return 270;
    if (c.code === C.striker && source === C.striker) {
      if (this.has(C.recharger, this.grave)) return 140;
      return this.hand.some(x => x.code === C.caliber || x.code === C.detonator) && !this.board.some(x =>
        x.code !== C.striker && face(x) && hasType(x, LINK) && dark(x)) ? 44 : 108;
    }
    if (c.code === C.barrage && source !== C.tracer && !this.obs.hasUsed(C.barrage, 1) &&
        this.deck.main.some(id => ROKKETS.has(id) && id !== C.barrage && this.deckLeft(id)))
      return 145;
    if (c.code === C.blackMetal) return 130;
    if (c.location === L.SZ) {
      if (c.code === C.regenerator) return -100;
      if (c.code === C.metamorph || c.code === C.regained) return -85;
      if (c.code === C.boot) return this.obs.hasUsed(C.boot) || this.obs.hasUsed(C.boot, 1) ||
        !this.hand.some(x => ROKKETS.has(x.code)) ? 122 : 16;
      if (hasType(c, LINK) && this.live(C.detonator)) return -45;
      return 100;
    }
    if ([C.magna, C.silver].some(id => id === c.code)) return 115;
    if (c.code === C.druiswurm && this.monsters.some(x => this.remove(x, 'send') > 0)) return 115;
    if (c.code === C.saronir && this.deckLeft(C.lubellion)) return 100;
    if (c.code === C.dillingerous && !this.obs.hasUsed(C.dillingerous, 1)) return 100;
    if (c.code === C.tracer && source === C.tracer) return this.board.some(x => !same(x, c) && hasType(x, TUNER)) ? 30 : 5;
    if (c.code === C.pisty && !this.obs.hasUsed(C.pisty) && this.pistyZone()) return -80;
    if (disabled(c)) return 91;
    return 45 - atk(c) / 125 - Number(hasType(c, TUNER)) * 20;
  }

  private handValue(c: Card) {
    const duplicates = this.hand.filter(x => x.code === c.code).length;
    if (c.code === C.absorouter) return this.obs.hasUsed(C.absorouter) ? 62 : -20;
    if (c.code === C.lubellion || c.code === C.saronir) return this.obs.hasUsed(c.code) ? 56 : 18;
    if (c.code === C.destrudo) return this.obs.hasUsed(c.code) ? 20 : 32;
    if (c.code === C.fullmetal) return this.has(C.metamorph, this.backrow) ? 15 : 115;
    if (c.code === C.metamorph) return this.has(C.fullmetal) || this.deckLeft(C.fullmetal) ? 104 : 15;
    if (c.code === C.detonator) return this.board.some(x => dark(x) && dragon(x) && hasType(x, LINK)) ? 103 : 24;
    if (c.code === C.barrage) return this.obs.hasUsed(c.code) ? 30 : 130;
    if (c.code === C.blackMetal || c.code === C.seyfert) return duplicates > 1 ? 82 : 130;
    if (c.code === C.quickLaunch) return 141;
    if ([C.tracer, C.loader].some(id => id === c.code)) return duplicates > 1 ? 81 : 126;
    if (c.code === C.redmd) return 126;
    if (c.code === C.boot) return (this.hand.some(x => ROKKETS.has(x.code)) ? 105 : 53) - (duplicates - 1) * 40;
    if (c.code === C.doubleTrigger) return this.fusionReady() ? 128 : 66;
    if (c.code === C.triple || c.code === C.ravine || c.code === C.chaosSpace) return duplicates > 1 ? 39 : 101;
    if ([C.imperm, C.impulse, C.ash].some(id => id === c.code)) return duplicates > 1 ? 80 : 112;
    if (GENERIC_HANDTRAPS.has(c.code)) return this.obs.impulseLock && !!((c.attribute ?? 0) & 0x19) ? 4 : 82;
    if (ROKKETS.has(c.code) || BYSTIALS.has(c.code)) return 85 - (duplicates - 1) * 20;
    return this.has(c.code, this.backrow) ? 20 : 50;
  }

  private graveCost(c: Card) {
    if (c.controller === 1) return 165 + publicGraveRemovalValue(c, this.context);
    if (c.code === C.destrudo && !this.obs.hasUsed(c.code)) return -95;
    if (c.code === C.scarred && this.inExtra(C.burningSoul) || c.code === C.rda && this.inExtra(C.burningSoul)) return -90;
    if (c.code === C.redmd || c.code === C.lubellion) return -90;
    if (c.code === C.loader && !this.obs.hasUsed(c.code, 1)) return 28;
    if (ROKKETS.has(c.code)) {
      const stranded = this.grave.filter(x => ROKKETS.has(x.code)).length === 1;
      return stranded ? -105 : c.code === C.tracer && !this.obs.hasUsed(c.code) ? -58 : 12;
    }
    if (hasType(c, LINK)) {
      if (this.inExtra(C.savage) && !this.grave.some(x => hasType(x, LINK) && (x.link ?? 0) > (c.link ?? 0))) return -88;
      if (this.fusionReady() && !this.grave.some(x => hasType(x, LINK) && !same(x, c))) return -72;
    }
    return (hasType(c, LINK) ? 35 : 80) + Number(GENERIC_HANDTRAPS.has(c.code)) * 20;
  }

  private materialValue(c: Card, destination: number) {
    if (c.controller === 1) return 145 + this.remove(c, 'send', false);
    if (c.code === C.rda) return 240;
    if (this.interruption(c)) {
      if (c.code === C.ip && this.obs.solving?.code === C.ip) return 105;
      if (c.code === C.fancyBall && this.obs.solving?.code === C.fancyBall) return 108;
      return -230;
    }
    if (c.code === C.scarred && this.inExtra(C.rda) && hasType(cardOf(destination, L.EXTRA), SYNCHRO)) return 177;
    if (c.code === C.fatalflare) return this.bestRemoval() > 0 ? 148 : 99;
    if (c.code === C.redmd && this.obs.hasUsed(C.redmd) && !this.has(C.metamorph, this.backrow)) return 108;
    if (c.code === C.blackMetal || c.code === C.noctovision || c.code === C.druiswurm) return 145;
    if (c.code === C.striker) return 124;
    if (c.code === C.dillingerous) return this.obs.hasUsed(c.code, 1) ? 112 : 132;
    if (c.code === C.pisty) return !this.obs.hasUsed(c.code) && this.pistyZone() ? -30 : 142;
    if (c.code === C.barrage && !this.obs.hasUsed(c.code, 1) && (this.live(C.breach) || destination === C.breach))
      return 12;
    if (hasType(cardOf(destination, L.EXTRA), LINK) && this.disPaterReady() &&
        (this.levelFourTuner(c) || this.levelSixDragon(c))) return 18;
    if (c.code === C.tracer && !this.obs.hasUsed(c.code) && this.freeMainZones && this.deckRokket(C.tracer))
      return this.darkBridge() && destination === C.romulus ? 76 : 42;
    if (disabled(c)) return 122;
    return 100 - atk(c) / 150 - Number(hasType(c, TUNER) && !hasType(cardOf(destination, L.EXTRA), SYNCHRO)) * 28;
  }

  private darkBridge() {
    if (this.obs.darkExtra || this.obs.summonLock || this.variant !== 'bystial' && this.variant !== 'metal') return false;
    const dragons = this.board.filter(c => face(c) && dragon(c) && !this.interruption(c));
    if (dragons.length >= 2) return !this.obs.drawLock && this.inExtra(C.romulus) && this.deckLeft(C.ravine) &&
      !this.has(C.ravine, this.hand) && !this.has(C.ravine, this.backrow) && !this.obs.hasUsed(C.romulus) ||
      this.inExtra(C.seal) && !this.live(C.seal) && !this.obs.summoned.has(C.seal);
    return false;
  }

  private deckRokket(except = 0) {
    return this.deck.main.some(id => ROKKETS.has(id) && id !== except && this.deckLeft(id));
  }
  private levelFourTuner(c: Card) { return level(c) === 4 && hasType(c, TUNER); }
  private levelSixDragon(c: Card) { return level(c) === 6 && dragon(c) && !hasType(c, TUNER); }
  private disPaterReady() {
    return this.inExtra(C.disPater) && this.legalSummon(cardOf(C.disPater, L.EXTRA)) &&
      this.board.some(c => face(c) && this.levelFourTuner(c)) && this.board.some(c => face(c) && this.levelSixDragon(c));
  }

  private rokketExtender() {
    if (this.has(C.quickLaunch) && this.deckRokket()) return true;
    if (this.hand.some(c => c.code === C.caliber || c.code === C.detonator || c.code === C.absorouter) &&
        this.board.some(c => face(c) && (ROKKETS.has(c.code) || hasType(c, LINK) && dark(c)))) return true;
    return this.has(C.triple) && this.grave.some(dragon) && this.deckRokket() ||
      this.has(C.boot, this.backrow) && !this.obs.hasUsed(C.boot) && this.hand.some(c => ROKKETS.has(c.code));
  }
  private fusionReady() {
    return this.inExtra(C.fatalflare) && this.legalSummon(cardOf(C.fatalflare, L.EXTRA)) &&
      this.grave.some(c => dark(c) && hasType(c, LINK)) && this.grave.some(c => dark(c) && ROKKETS.has(c.code));
  }
  private pendingSavageEquip() {
    if (!this.obs.chain.some(link => !link.resolved && !link.negated && link.controller === 0 &&
      link.desc === C.savage * 16 && this.board.some(c => c.code === C.savage && same(c, link) && face(c) && !disabled(c)))) return;
    return rank(this.grave.filter(c => hasType(c, LINK)), c => c.link ?? 0)[0]?.card;
  }

  private safeTripleModes(equip: Card) {
    const dragons = this.grave.filter(c => dragon(c) && !sameCard(c, equip)).length;
    return [
      this.deckRokket(),
      this.grave.some(c => hasType(c, 0x80000)),
      this.foeGrave.some(c => hasType(c, MONSTER)),
    ].flatMap((payoff, i) => payoff && dragons > i && !this.obs.tripleModes.has(i + 1) ? [i + 1] : []);
  }
  private pistyZone() {
    return Array.from({ length: 5 }, (_, i) => cardOf(0, L.MZ, i)).some(x =>
      !this.board.some(c => same(c, x)) && this.cards.filter(c => arrowsTo(c, x)).length >= 2);
  }

  private linkRule(code: number): LinkMaterialRule | undefined {
    const rating = cardOf(code, L.EXTRA).link;
    if (!rating) return;
    const darkDragon = (c: LinkMaterial) => dark(c) && dragon(c);
    const base: LinkMaterialRule = { rating, min: 2, eligible: c => hasType(c, EFFECT) };
    switch (code) {
      case C.striker: case C.pisty:
        return { rating, min: 1, max: 1, eligible: c => dragon(c) && 'level' in c && number(c.level, 1, 4) };
      case C.romulus:
        return { rating, min: 2, max: 2, eligible: c => !!((c.race ?? 0) & (DRAGON | 0x200)) && !hasType(c, 0x4000) };
      case C.seal:
        return { rating, min: 2, max: 2, eligible: dragon };
      case C.breach: case C.trisborrel:
        return { rating, min: 2, max: code === C.breach ? 2 : 3, eligible: darkDragon,
          group: group => group.some(c => ROKKETS.has(c.code)) };
      case C.dillingerous:
        return { rating, min: 2, max: 2, eligible: darkDragon };
      case C.ip:
        return { rating, min: 2, max: 2, eligible: c => !hasType(c, LINK) };
      case C.sp:
        return { ...base, max: 2 };
      case C.end: case C.shroud: case C.sword:
        return { ...base, min: 3 };
      case C.quartet:
        return { rating, min: 2 };
      default: return base;
    }
  }

  private linkGroup(code: number, pool: readonly Card[], selected: readonly Card[] = [],
                    { quickSource, field = this.cards }: LinkContext = {}) {
    const rule = this.linkRule(code);
    if (!rule) return;
    const fancy = quickSource?.code === C.fancyBall || this.obs.solving?.code === C.fancyBall ||
      this.obs.intent?.code === C.fancyBall;
    const candidates = [...selected, ...pool];
    const spare = candidates.filter(c => !this.retainedTerminal(c) || selected.some(x => sameCard(x, c)));
    const rules: LinkMaterialRule = {
      ...rule,
      eligible: c => face(c) && c.location === L.MZ && (c.controller === 0 || fancy && !!c.link && c.link <= 2) &&
        !this.obs.noLinkMaterial.has(slot(c)) &&
        (!rule.eligible || rule.eligible(c)),
      group: group => selected.every(c => group.some(x => sameCard(x, c))) &&
        (!quickSource || quickSource.code !== C.ip || group.some(x => sameCard(x, quickSource))) &&
        (!rule.group || rule.group(group)) && hasLinkSummonZone(field, group) &&
        (!group.some(c => c.controller === 1) ||
          group.filter(c => c.controller === 1).length === 1 && group.some(c => c.code === C.fancyBall && c.controller === 0)),
    };
    const value = (c: Card) => this.materialValue(c, code) / 2 - 75;
    const onField = field.filter(c => c.controller === 0 && c.location === L.MZ && face(c));
    const remainder = (group: readonly LinkMaterial[]) => onField.filter(c => !group.some(x => same(x, c)));
    const preserveAbyss = this.variant === 'rda' && this.own && this.s.turn === 1 && code === C.end &&
      this.inExtra(C.abyss) && this.legalSummon(cardOf(C.abyss, L.EXTRA)) && !!this.synchroGroup(C.abyss, onField);
    const metal = this.variant === 'metal' && this.own;
    const desiredSupport = metal ? this.metalSupport(onField, code) : 0;
    const choose = (offered: readonly Card[]) => {
      const planPreserving = (keep: (group: readonly LinkMaterial[]) => boolean) =>
        planLinkMaterials<Card>(offered, { ...rules, group: chosen => rules.group!(chosen) && keep(chosen) }, value);
      if (preserveAbyss) {
        const group = planPreserving(chosen => !!this.synchroGroup(C.abyss, remainder(chosen)));
        if (group) return group;
      }
      for (let count = desiredSupport; count > 0; count--) {
        const group = planPreserving(chosen => this.metalSupport(remainder(chosen), code) >= count);
        if (group) return group;
      }
      const retained = onField.filter(c =>
        (code === C.shroud ? ROKKETS.has(c.code) : code === C.breach &&
        c.code === C.barrage && !disabled(c) && !this.obs.hasUsed(c.code, 1)));
      if (retained.length) {
        const group = planPreserving(chosen => retained.some(c => !chosen.some(x => sameCard(x, c))));
        if (group) return group;
      }
      return planLinkMaterials<Card>(offered, rules, value);
    };
    return choose(spare) ?? (spare.length !== candidates.length ? choose(candidates) : undefined);
  }

  private quickLinkSource(code: number) {
    const resolving = this.obs.solving;
    if (resolving?.code === code)
      return this.board.find(c => c.code === code && same(c, resolving));
    return this.board.find(c => c.code === code && face(c));
  }

  private quickLinkDestination(c: Card, source: Card) {
    const pool = source.code === C.fancyBall ? [...this.board, ...this.monsters] : this.board;
    const group = this.linkGroup(c.code, pool, [], { quickSource: source });
    const spent = group?.filter(x => x.controller === 0 && !sameCard(source, x) &&
      (this.retainedTerminal(x) || x.code === C.sp)) ?? [];
    const rival = group?.find(x => x.controller === 1);
    const threats = this.bestRemoval('banish');
    const upgrade = c.code === C.end && (this.grave.some(x => ROKKETS.has(x.code)) ||
      group?.some(x => ROKKETS.has(x.code))) ||
      c.code === C.shroud && this.board.some(x => ROKKETS.has(x.code) && !group?.some(y => same(x, y)));
    let value = this.terminalValue(c.code);
    if (c.code === C.sp && group?.some(x => hasType(x, LINK | SYNCHRO | XYZ | 0x40)) && threats > 0)
      value += 78 + Math.min(130, threats) * 0.7;
    if (c.code === C.fancyBall) value += 24;
    if (upgrade) value += 30;
    if (rival) value += 75 + Math.max(0, this.remove(rival, 'send', false)) / 2;
    return { group, spent, value: value - spent.length * 165 };
  }

  private quickLinkReady(source: Card) {
    if (source.location !== L.MZ || !face(source) || disabled(source) || !this.main || this.own) return false;
    return this.deck.extra.some(id => {
      if (![C.sp, C.fancyBall, C.end, C.shroud, C.seal, C.sword].some(code => code === id) || !this.inExtra(id)) return false;
      const c = cardOf(id, L.EXTRA);
      if (!this.legalSummon(c)) return false;
      const plan = this.quickLinkDestination(c, source);
      return !!plan.group && !plan.spent.length && plan.value >= 165;
    });
  }

  private validSynchro(code: number, group: readonly Card[]) {
    const tuners = group.filter(c => hasType(c, TUNER));
    if (code === C.burningSoul) return group.length === 3 && tuners.length === 2;
    if (code === C.abyss) return group.length === 2 && tuners.length === 1 &&
      group.some(c => hasType(c, SYNCHRO) && dragon(c) && dark(c) && !hasType(c, TUNER));
    if (code === C.disPater && group.some(c => !hasType(c, TUNER) && !dragon(c))) return false;
    if (code === C.scarred && group.some(c => !hasType(c, TUNER) && !dark(c))) return false;
    return group.length >= 2 && (tuners.length === 1 ||
      code === C.chaosAngel && !tuners.length && group.some(lightDark));
  }

  private synchroGroup(code: number, pool: readonly Card[], required?: Card) {
    const target = level(cardOf(code, L.EXTRA));
    let best: Card[] | undefined, bestValue = -Infinity;
    subsets(pool.filter(c => face(c) && level(c) > 0 && level(c) < target), 5, group => {
      if (required && !group.some(c => sameCard(c, required))) return;
      if (group.reduce((n, c) => n + level(c), 0) !== target || !this.validSynchro(code, group)) return;
      const value = group.reduce((n, c) => n + this.materialValue(c, code) / 2 - 75, 0);
      if (value > bestValue) { best = [...group]; bestValue = value; }
    });
    return best;
  }

  private rdaOutlet(board: readonly Card[]) {
    const slot = Array.from({ length: 5 }, (_, i) => i).find(i => !board.some(c => c.sequence === i));
    if (slot === undefined) return false;
    const rda = cardOf(C.rda, L.MZ, slot);
    const spare = board.filter(c => !this.retainedTerminal(c));
    const field = [...board, rda, ...this.monsters];
    return this.deck.extra.some(id => {
      if (id === C.rda || !this.inExtra(id)) return false;
      const destination = cardOf(id, L.EXTRA);
      if (!this.legalSummon(destination)) return false;
      if (hasType(destination, SYNCHRO))
        return !!this.synchroGroup(id, [...spare, rda], rda);
      return hasType(destination, LINK) && !!this.linkGroup(id, spare, [rda], { field });
    });
  }

  private crimsonTargets() {
    return rank(this.grave.filter(c => dragon(c) && hasType(c, SYNCHRO) && this.legalSummon(c) &&
      (c.status === undefined || c.status & 8)), c => this.originalAttack(c))
      .slice(0, this.freeMainZones).map(x => x.card);
  }

  private originalAttack(c: Card) {
    return Math.max(0, c.baseAttack ?? PRINTED[c.code]?.[2] ?? atk(c));
  }

  private crimsonLethal() {
    if (!this.own || this.s.turn < 2 || this.s.phase !== MP1 || this.monsters.length || this.obs.noDirectAttack) return false;
    const revived = this.crimsonTargets();
    if (!revived.length) return false;
    const existing = this.board.filter(c => face(c) && ((c.position ?? 1) & P.ATTACK) &&
      !this.obs.attacks.has(slot(c)) && !this.obs.noAttack.has(slot(c)));
    const fieldDamage = existing.filter(c => c.code !== C.crimson).reduce((n, c) => n + atk(c), 0);
    const revivalDamage = revived.reduce((n, c) => n + this.originalAttack(c), 0);
    const crimson = existing.some(c => c.code === C.crimson && !disabled(c));
    const crimsonDamage = crimson ? revivalDamage + this.board.filter(c => c.code !== C.crimson && face(c) &&
      hasType(c, SYNCHRO)).reduce((n, c) => n + this.originalAttack(c), 0) : 0;
    return fieldDamage + revivalDamage + crimsonDamage >= this.s.lp[1];
  }

  private canReviveWithCrimson() {
    const revived = this.crimsonTargets();
    if (this.obs.summonLock || !revived.length) return false;
    return this.crimsonLethal() || !this.grave.some(c => c.code === C.rda && this.legalSummon(c) &&
      (c.status === undefined || c.status & 8));
  }

  private terminalValue(code: number) {
    const goingSecond = this.s.turn > 1 && this.own && this.s.phase === MP1;
    const removal = this.bestRemoval();
    switch (code) {
      case C.end: return goingSecond ? 252 : 251;
      case C.shroud: return goingSecond ? 252 : this.board.some(c => ROKKETS.has(c.code)) ? 246 : 224;
      case C.sword: return goingSecond ? 272 : 92;
      case C.savage: return this.grave.some(c => hasType(c, LINK)) ? 238 : 76;
      case C.scarred: return this.inExtra(C.abyss) && (this.has(C.synchron) || this.has(C.veiler) ||
        this.board.some(c => level(c) === 1 && hasType(c, TUNER))) ? 234 : 198;
      case C.rda: return 136;
      case C.abyss: return 247;
      case C.disPater: return this.disPaterInterruption() ? 254 : 228;
      case C.crimson: return this.grave.some(c => hasType(c, SYNCHRO) && dragon(c)) ? 248 : 123;
      case C.burningSoul: return goingSecond ? 246 : 217;
      case C.chaosAngel: return removal > 0 ? 252 : 187;
      case C.destorbim: return removal > 0 ? 249 : 180;
      case C.berserker: return goingSecond ? 238 : 196;
      case C.seal: return 225;
      case C.ophion: return this.ryzealOpponent() ? 105 : this.own && this.board.some(c => this.interruption(c)) ? 235 : 208;
      case C.rebellion:
        if (this.ryzealOpponent()) return goingSecond && removal > 0 ? 174 : 55;
        return goingSecond && removal > 0 ? 241 : this.inExtra(C.ophion) ? 212 : 55;
      case C.fancyBall: return this.enemyLinkMaterial() ? 217 : 149;
      case C.sp: return goingSecond && removal > 0 ? 215 : 123;
      case C.ip: return 123;
      case C.quartet: return 107;
      case C.fatalflare: return 215;
      default: return 0;
    }
  }

  private special(c: Card) {
    if (!this.legalSummon(c)) return -900;
    if (c.location !== L.EXTRA) {
      let score = 0;
      switch (c.code) {
        case C.redmd:
          if (this.board.some(x => dragon(x) && face(x) && !this.interruption(x)))
            score = this.grave.some(x => dragon(x) && x.code !== C.redmd) ? this.variant === 'metal' ? 241 : 208 : 90;
          break;
        case C.lubellion:
          if (this.board.some(x => dragon(x) && dark(x) && face(x) && level(x) >= 6 && !this.interruption(x)))
            score = this.deckLeft(C.regained) ? 196 : 128;
          break;
        case C.caliber: case C.detonator: case C.absorouter: score = 181; break;
        case C.wyverburster: case C.collapserpent: score = 188; break;
        case C.levianeer: {
          const fuel = this.grave.filter(x => lightDark(x) && this.graveCost(x) > 0);
          score = fuel.length >= 3 ? this.bestRemoval() > 0 ? 227 : 160 : this.bestRemoval() >= 100 ? 164 : -1;
          break;
        }
      }
      return this.drawTaxScore(score, [c.location]);
    }

    const onBoard = this.board.filter(face);
    let score = this.terminalValue(c.code);
    let group: readonly Card[] | undefined;
    if (hasType(c, LINK)) {
      group = this.linkGroup(c.code, onBoard);
      if (onBoard.length && !group) return -850;
      if (group?.some(x => this.retainedTerminal(x))) return -850;
      const left = onBoard.filter(x => !group?.some(y => same(x, y)));
      switch (c.code) {
        case C.striker:
          score = this.deckLeft(C.boot) && !this.has(C.boot) && !this.has(C.boot, this.backrow) &&
            !this.obs.hasUsed(C.striker) ? 198 : 89;
          if (group?.some(x => x.code === C.blackMetal) && this.deckLeft(C.redmd)) score = 227;
          if (this.variant === 'ocg' && !this.fusionReady() && this.inExtra(C.fatalflare) &&
              !this.grave.some(x => dark(x) && hasType(x, LINK)) && left.some(x => ROKKETS.has(x.code)) &&
              (this.inExtra(C.breach) || this.inExtra(C.trisborrel))) score += 36;
          if (this.has(C.caliber) || this.has(C.detonator) || this.has(C.noctovision)) score += 8;
          if (score >= 198 && this.own && this.variant === 'ocg' && this.fundedDetonator() &&
              onBoard.length === 1 && group?.some(x => x.code === C.tracer)) score += 38;
          break;
        case C.pisty: score = this.pistyPotential(group ?? []) ? 199 : 20; break;
        case C.romulus:
          score = this.obs.drawLock ? -1 : this.deckLeft(C.ravine) && !this.has(C.ravine) && !this.has(C.ravine, this.backrow) &&
            !this.obs.hasUsed(C.romulus) ? 237 : 110;
          break;
        case C.seal: {
          const remaining = this.cards.filter(x => !group?.some(y => same(x, y)));
          const ownExtra = remaining.some(x => x.location === L.MZ && x.controller === 0 && x.sequence >= 5);
          if (ownExtra) score = 54;
          else if (this.darkBridge() && !left.length && !this.fusionReady() &&
                   !this.hand.some(x => ROKKETS.has(x.code) || x.code === C.quickLaunch || x.code === C.triple))
            score = 233;
          else if (this.darkBridge() && left.length) score += 18;
          break;
        }
        case C.breach:
          score = this.deckLeft(C.doubleTrigger) && !this.has(C.doubleTrigger) ? 208 :
            this.deckLeft(C.triple) && !this.has(C.triple) ? 193 : 126;
          if (left.some(x => x.code === C.barrage && !this.obs.hasUsed(x.code, 1))) score += 38;
          if (this.inExtra(C.fatalflare) && this.deckLeft(C.doubleTrigger) &&
              group?.some(x => ROKKETS.has(x.code)) && group.some(x => hasType(x, LINK))) score += 28;
          break;
        case C.trisborrel:
          score = this.deckLeft(C.doubleTrigger) && !this.has(C.doubleTrigger) ? 210 : 133;
          if (this.inExtra(C.fatalflare) && this.deckLeft(C.doubleTrigger) &&
              group?.some(x => ROKKETS.has(x.code)) && group.some(x => hasType(x, LINK))) score += 29;
          break;
        case C.dillingerous:
          score = left.length || this.hand.some(x => ROKKETS.has(x.code)) ? 159 : 90;
          if (this.variant === 'metal' && this.inExtra(C.shroud) && this.rokketExtender() &&
              (this.live(C.redmd) || this.grave.some(x => x.code === C.blackMetal))) score += 54;
          break;
        case C.sp:
          if (group?.some(x => hasType(x, LINK | SYNCHRO | XYZ | 0x40)) && this.bestRemoval('banish') > 0)
            score += this.own && this.variant === 'ocg' && this.fundedDetonator() ? 115 : 25;
          break;
        case C.shroud:
          if (left.some(x => ROKKETS.has(x.code))) score += this.variant === 'metal' ? 34 : 22;
          else if (!this.battle && !this.monsters.length) score -= 18;
          break;
        case C.end:
          if (!this.grave.some(x => ROKKETS.has(x.code)) && !group?.some(x => ROKKETS.has(x.code))) score -= 27;
          break;
      }
      if (group?.some(x => this.interruption(x))) {
        const upgrade = group.some(x => [C.ip, C.fancyBall, C.sp].some(id => id === x.code)) &&
          [C.end, C.shroud, C.sword].some(id => id === c.code);
        score -= (upgrade ? 33 : 137) * group.filter(x => this.interruption(x)).length;
      }
      if (group?.some(x => this.levelFourTuner(x) || this.levelSixDragon(x)) && this.disPaterReady())
        score -= 66;
      if (group && this.variant === 'ocg' && this.s.turn === 1 && this.inExtra(C.savage) &&
          this.legalSummon(cardOf(C.savage, L.EXTRA)) && this.grave.some(x => hasType(x, LINK)) &&
          this.synchroGroup(C.savage, onBoard) && !this.synchroGroup(C.savage, left))
        score -= 48;
      if (group && (c.code === C.end || c.code === C.shroud || c.code === C.sword)) {
        const rest = left.filter(x => !this.interruption(x));
        if (rest.length >= 2 && this.deck.extra.some(id => this.inExtra(id) &&
          hasType(cardOf(id, L.EXTRA), SYNCHRO) && this.legalSummon(cardOf(id, L.EXTRA)) &&
          this.terminalValue(id) >= 190 && this.synchroGroup(id, rest))) score += 36;
      }
    } else if (hasType(c, SYNCHRO)) {
      group = this.synchroGroup(c.code, onBoard);
      if (c.code === C.rda) {
        const materials = group;
        if (this.obs.drawTax.size || !materials || !this.rdaOutlet(this.board.filter(x => !materials.some(y => same(x, y)))))
          return -850;
      }
      if (c.code === C.disPater && group?.some(x => this.levelFourTuner(x)) && group.some(x => this.levelSixDragon(x)))
        score += this.variant === 'bystial' ? 47 : 18;
      if (c.code === C.savage && group && this.grave.some(x => hasType(x, LINK))) score += 24;
      if (group?.some(x => this.interruption(x))) score -= 115;
      if (c.code === C.burningSoul && !group && this.grave.some(x => x.code === C.rda || x.code === C.scarred)) score += 18;
      if (c.code === C.crimson && this.inExtra(C.burningSoul) && this.grave.some(x => hasType(x, SYNCHRO))) score -= 9;
      if (c.code === C.crimson && this.grave.some(x => x.code === C.rda)) score -= 62;
    }
    if (group && this.own && this.variant === 'metal') {
      const remaining = onBoard.filter(x => !group.some(y => same(x, y)));
      const lostSupport = this.metalSupport(onBoard) - this.metalSupport(remaining, c.code);
      if (lostSupport > 0) score -= 180 * lostSupport;
    }
    if (group?.some(x => x.code === C.rda) && this.live(C.rda)) score += 130;
    if (c.code === C.rebellion && this.board.filter(x => level(x) === 4 && dark(x) &&
      x.code !== C.tracer && x.code !== C.caliber).length < 2 && this.inExtra(C.savage) &&
      this.grave.some(x => hasType(x, LINK))) score -= 26;
    if (this.live(c.code)) score -= 95;
    const payoff = c.code === C.rebellion && this.inExtra(C.ophion) && !this.ryzealOpponent() ||
      c.code === C.savage && this.grave.some(x => hasType(x, LINK)) ||
      c.code === C.disPater && this.disPaterInterruption() ||
      c.code === C.end && (this.grave.some(x => ROKKETS.has(x.code)) || group?.some(x => ROKKETS.has(x.code))) ||
      c.code === C.shroud && onBoard.some(x => ROKKETS.has(x.code) && !group?.some(y => same(x, y))) ||
      [C.seal, C.sp, C.abyss].some(id => id === c.code) || c.code === C.ophion && !this.ryzealOpponent();
    return this.drawTaxScore(score, [L.EXTRA], payoff);
  }

  private pistyPotential(materials: readonly Card[]) {
    const remaining = this.cards.filter(c => !materials.some(m => same(m, c)));
    const body = remaining.some(c => c.controller === 0 && c.location === L.MZ && hasType(c, LINK));
    if (!body) return false;
    return Array.from({ length: 5 }, (_, i) => cardOf(C.pisty, L.MZ, i)).some(c =>
      !remaining.some(x => same(x, c)) && remaining.some(x => arrowsTo(x, c)) &&
      remaining.some(x => arrowsTo(x, cardOf(0, L.MZ, c.sequence + 1)) && c.sequence < 4 &&
        !remaining.some(y => same(y, cardOf(0, L.MZ, c.sequence + 1)))));
  }

  private normal(c: Card) {
    const rda = this.board.find(x => x.code === C.rda && face(x));
    if (rda && level(c) === 1 && hasType(c, TUNER) && this.inExtra(C.abyss) &&
        this.legalSummon(cardOf(C.abyss, L.EXTRA))) return 292;
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    switch (c.code) {
      case C.blackMetal: return this.inExtra(C.striker) && (this.deckLeft(C.redmd) || this.deckLeft(C.fullmetal)) ? 250 : 165;
      case C.seyfert: return this.deckLeft(C.collapserpent) ? 246 : 168;
      case C.synchron: return this.grave.some(x => dragon(x) && dark(x) && level(x) >= 5) ? 231 : 126;
      case C.loader: return this.darkBridge() ? 164 : 192;
      case C.tracer: return this.deckRokket(C.tracer) ? 193 : 163;
      case C.caliber: return 154;
      default: return ROKKETS.has(c.code) ? 151 : -100;
    }
  }

  private bestPop(source: number) {
    return Math.max(-200, ...[...this.board, ...this.backrow].map(c => this.popValue(c, source)));
  }

  private foeThreat() {
    const foe = this.foeLink;
    if (!foe) return 0;
    return Math.max(assessPublicEffect(foe, this.context).priority,
      this.clearsMonsters(foe) && this.board.some(c => this.fieldThreat(foe, c)) || foe.card === NIBIRU ? 144 : 0,
      this.own && DRAW_TAX.includes(foe.card) && this.board.length < 3 ? 110 : 0);
  }

  private chainBanish() {
    const foe = this.foeLink;
    if (!foe) return 0;
    return foe.location === L.GY && this.foeGrave.some(x => x.code === foe.card) && publicEffectMovesFromGrave(foe) ||
      foe.targets?.some(x => x.controller === 1 && x.location === L.GY &&
        this.foeGrave.some(y => same(x, y))) ? 150 : 0;
  }

  private bystialTargets(link: PublicEffect) {
    const targets = (link.targets ?? []).filter(t => t.location === L.GY);
    if (targets.length || link.location !== L.GY || !publicEffectMovesFromGrave(link)) return targets;
    return [{ controller: link.owner, location: link.location, sequence: link.sequence }];
  }

  private bystialResponse(code: number) {
    const response = this.obs.solving?.code === code && this.obs.solving.controller === 0 ? this.obs.solving :
      this.obs.chain.findLast(link => link.controller === 0 && link.code === code && !link.resolved);
    if (!response) return this.foeLink;
    const prior = this.chains.find(link => link.key === String(response.chainIndex - 1));
    return prior && this.liveEnemyEffect(prior) ? prior : undefined;
  }

  private drollAgainstMaxx() {
    if (!this.own || !this.main || this.obs.drawLock || !this.obs.maxxHasDrawn || this.obs.summonLock) return false;
    const heldOrField = (code: number) => this.has(code) || this.has(code, this.backrow) || this.has(code, this.board);
    const launch = this.has(C.quickLaunch) && this.deckRokket();
    const extender = this.freeMainZones > 0 && (launch || this.hand.some(c =>
      (BYSTIALS.has(c.code) && [...this.grave, ...this.foeGrave].some(lightDark) ||
        c.code === C.caliber && this.board.some(x => dark(x) && hasType(x, LINK)) ||
        c.code === C.barrage && this.board.some(x => dark(x) && dragon(x))) && this.legalSummon(c)) ||
      this.live(C.redmd) && [...this.hand, ...this.grave].some(c => c.code !== C.redmd && dragon(c) && this.legalSummon(c)));
    if (!extender) return false;
    const sectorSearch = this.live(C.striker) && this.deckLeft(C.boot) && !heldOrField(C.boot) && !this.obs.hasUsed(C.striker);
    const ravineSearch = this.inExtra(C.romulus) && this.deckLeft(C.ravine) && !heldOrField(C.ravine) &&
      this.board.filter(c => face(c) && dragon(c)).length >= 2;
    const loaderSearch = (this.has(C.loader) || this.live(C.loader)) && !this.obs.hasUsed(C.loader) &&
      (this.deckLeft(C.absorouter) || this.deckLeft(C.detonator));
    return (launch || this.board.filter(c => face(c) && dragon(c)).length >= 2) &&
      (!sectorSearch && !ravineSearch && !loaderSearch || this.obs.taxDraws >= 2 && this.hasBoardInterruption());
  }

  private handTrap(c: Card) {
    if (c.code === C.droll && this.own) return this.drollAgainstMaxx() ? 231 : -1;
    if (!guardHandTrapPhase(c.code, this.own, this.s.phase, this.s.phase === END) &&
        [C.fuwalos, C.droll].some(id => id === c.code)) return -1;
    const foe = this.foeLink, threat = this.foeThreat();
    switch (c.code) {
      case C.maxx: case C.fuwalos: return !this.own && this.s.phase <= MP1 && !this.obs.drawLock ? 186 : -1;
      case C.droll: return !this.own && !this.obs.drawLock ? 191 : -1;
      case C.ash: case C.belle:
        return foe && threat >= 57 && !publicActivationNegationProtected(foe, this.context) ? 141 + threat : -1;
      case C.ogre:
        return foe && this.foeSource && (assessPublicEffect(foe, this.context).removalStops ||
          this.remove(this.foeSource) >= 95) ? 145 + threat : -1;
      case C.imperm: case C.veiler: {
        const source = this.foeSource;
        if (source && this.negate(source) > 0) return 166 + threat;
        if (c.code === C.imperm && this.own && !this.chains.length && this.variant === 'ocg' && this.fundedDetonator())
          return 365;
        return c.code === C.imperm && this.own && !this.chains.length &&
          this.monsters.some(x => this.negate(x) >= 95) ? 225 : -1;
      }
      default: return -1;
    }
  }

  private activation(c: Card, index: number) {
    const value = this.activationValue(c, index);
    if (value <= 0 || !this.own || !this.obs.drawTax.size) return value;
    const { origins, payoff } = this.activationTax(c, index);
    return this.drawTaxScore(value, origins, payoff);
  }

  private activationTax(c: Card, index: number) {
    let payoff = false;
    let origins: number[];
    switch (c.code) {
      case C.barrage: origins = c.location === L.HAND ? [L.HAND] : [L.DECK, L.HAND, L.GY, L.BANISHED]; break;
      case C.tracer: case C.quickLaunch: case C.oneForOne: origins = [L.DECK]; break;
      case C.triple:
        if (this.grave.filter(dragon).length >= 2 &&
            (this.grave.some(x => x.code === C.boot || x.code === C.ravine) ||
             this.grave.filter(dragon).length >= 3 && this.foeGrave.length > 0)) return { origins: [], payoff };
        origins = [L.DECK];
        break;
      case C.breach:
        origins = index === 1 && this.live(C.barrage) && !this.obs.hasUsed(C.barrage, 1) ?
          [L.DECK, L.HAND, L.GY, L.BANISHED] : [];
        break;
      case C.boot: origins = c.location === L.SZ && index >= 0 ? [index === 0 ? L.HAND : L.GY] : []; break;
      case C.pisty: origins = [L.GY, L.BANISHED]; break;
      case C.synchron: case C.recharger: case C.quartet: case C.crimson:
        origins = c.code === C.crimson && index !== 0 ? [] : [L.GY];
        break;
      case C.regenerator: origins = c.location !== L.GY ? [L.GY] : []; break;
      case C.detonator: origins = index === 1 ? [L.SZ] : []; break;
      case C.caliber: origins = [L.HAND]; break;
      case C.redmd: case C.romulus:
        if (c.code === C.romulus && index !== 1) return { origins: [], payoff };
        origins = c.code === C.romulus ? [L.HAND] : [L.HAND, L.GY];
        const untaxed = origins.find(loc => !this.obs.drawCost([loc]) && this.cards.some(x => x.controller === 0 &&
            x.location === loc && dragon(x) && x.code !== C.redmd && this.legalSummon(x) &&
            (loc !== L.HAND || !hasType(x, 0x2000000))));
        if (untaxed !== undefined) origins = [untaxed];
        break;
      case C.destrudo: origins = [c.location]; break;
      case C.noctovision: case PHANTAZMAY: origins = c.location === L.HAND ? [L.HAND] : []; break;
      case C.dillingerous: origins = c.location === L.GY ? [L.GY] : []; break;
      case C.magna: case C.silver: origins = c.location === L.GY ? [L.DECK] : []; break;
      case C.doubleTrigger: case C.scarred: case C.ip:
        origins = [L.EXTRA];
        break;
      case C.rebellion: case C.shroud: case C.fancyBall:
        origins = (c.code === C.shroud ? index === 2 : index === 1) ? [L.EXTRA] : [];
        payoff = c.code === C.rebellion && !!this.foeLink || c.code === C.shroud && index === 2;
        break;
      case C.end: origins = [L.GY]; payoff = !!this.foeSource && this.negate(this.foeSource) > 0; break;
      case C.abyss: origins = index === 1 ? [L.GY] : []; break;
      case C.seal: origins = index === 1 || c.location === L.GY ? [L.DECK, L.HAND] : []; break;
      case C.disPater: case C.destorbim:
        origins = (c.code === C.disPater ? index === -1 : index === 2) ? [L.BANISHED] : [];
        break;
      case C.metamorph:
        origins = [L.DECK, L.HAND, L.GY].filter(loc => this.cards.some(x => x.code === C.fullmetal && x.location === loc) ||
          loc === L.DECK && this.deckLeft(C.fullmetal));
        const untaxedMetal = origins.find(loc => !this.obs.drawCost([loc]));
        if (untaxedMetal !== undefined) origins = [untaxedMetal];
        payoff = true;
        break;
      case C.regained: origins = index === 1 ? [L.GY] : []; break;
      case C.levianeer: origins = this.obs.levianeerAttributes === LIGHT ? [L.GY] : []; break;
      default: origins = BYSTIALS.has(c.code) && c.location === L.HAND ? [L.HAND] : [];
        payoff = origins.length > 0 && this.chainBanish() > 0;
    }
    return { origins, payoff };
  }

  private activationValue(c: Card, index: number) {
    if (c.controller !== 0 || disabled(c) && c.location === L.MZ) return -300;
    if (c.location === L.SZ && hasType(c, 0x6) && this.obs.impermColumns.has(c.sequence)) return -300;
    if (hasType(c, MONSTER) && this.obs.impulseLock && ((c.attribute ?? 0) & 0x19)) return -300;
    if (GENERIC_HANDTRAPS.has(c.code)) return this.handTrap(c);
    const foe = this.foeLink, foeSource = this.foeSource, threat = this.foeThreat();
    const rocketInGrave = this.grave.some(x => ROKKETS.has(x.code));
    const locked = this.darkBridge() && !this.obs.darkExtra;
    const hasSpare = this.freeMainZones > 0 || this.board.some(x => this.popValue(x, c.code) > 30);
    const pop = this.bestPop(c.code);
    const cleanChain = this.chains.length === 0;
    const canExtend = this.freeMainZones > 0 && !this.obs.summonLock;
    if (BYSTIALS.has(c.code)) {
      if (c.location === L.HAND) {
        const hit = foe && this.bystialTargets(foe).some(t => [...this.foeGrave, ...this.grave]
          .some(x => lightDark(x) && same(x, t)));
        if (hit) return 286;
        if (this.own) {
          const fodder = this.foeGrave.some(lightDark) || this.grave.some(x => lightDark(x) && this.graveCost(x) >= 0);
          if (canExtend && fodder && this.variant === 'bystial' && this.inExtra(C.disPater) &&
              this.board.some(x => face(x) && this.levelFourTuner(x))) return 253;
          return canExtend ? fodder ? 184 : this.board.length < 2 ? 133 : 55 : -1;
        }
        return this.s.phase === END && this.foeGrave.some(lightDark) ? 125 : -1;
      }
      if (c.code === C.druiswurm && c.location === L.GY) return this.monsters.some(x => this.remove(x, 'send') > 0) ? 225 : -1;
      if (c.code === C.saronir && c.location === L.GY)
        return this.deckLeft(C.lubellion) || this.deckLeft(C.regained) || [...BYSTIALS].some(id => id !== c.code && this.deckLeft(id)) ? 219 : -1;
      if (c.code === C.magnahmut) return 219;
      return c.code === C.baldrake && this.monsters.some(x => this.remove(x, 'banish') > 0) &&
        this.board.some(x => x.code !== c.code && (lightDark(x) && !this.interruption(x))) ? 205 : -1;
    }
    switch (c.code) {
      case C.barrage:
        return c.location === L.HAND ? canExtend ? locked ? 42 : 210 : -1 : 240;
      case C.loader:
        return c.location === L.GY ? this.board.some(x => face(x) && !dark(x) && dragon(x) && !this.interruption(x)) &&
          (this.inExtra(C.breach) && this.board.some(x => ROKKETS.has(x.code)) ||
            this.inExtra(C.scarred) || this.live(C.fatalflare) && this.bestRemoval() > 0) ? 174 : -1 :
          !this.obs.drawLock ? locked ? -1 : 222 : -1;
      case C.tracer:
        if (!this.deckRokket(C.tracer) || pop <= 5 || !hasSpare || this.obs.summonLock) return -1;
        if (foe && foe.targets?.some(t => t.controller === 0 &&
          [...this.board, ...this.backrow].some(x => same(x, t) && this.popValue(x, c.code) > 5))) return 264;
        if (this.own) {
          if (this.disPaterReady() && this.variant === 'bystial') return 144;
          const onlyMonsters = !this.backrow.some(x => this.popValue(x, c.code) > 5);
          if (!foe && onlyMonsters && (this.fundedDetonator() ||
              this.live(C.barrage) && !this.obs.hasUsed(C.barrage, 1) &&
              (this.live(C.breach) || this.inExtra(C.breach) && this.linkGroup(C.breach, this.board)))) return -1;
          return locked ? 42 : pop >= 85 ? 211 : 168;
        }
        return this.s.phase === END || this.freeMainZones && this.live(C.shroud) && !this.board.some(x =>
          x.code !== C.tracer && ROKKETS.has(x.code)) ? 141 : -1;
      case C.striker:
        return index === 1 ? rocketInGrave && pop >= 45 ? 190 : -1 : this.deckLeft(C.boot) && !this.obs.drawLock ? 242 : -1;
      case C.pisty:
        return this.pistyZone() && this.freeMainZones && !this.obs.summonLock &&
          [...this.grave, ...this.removed].some(x => dragon(x) && (x.code !== C.rda || this.own && this.main &&
            this.rdaOutlet(this.board))) ? 215 : -1;
      case C.breach:
        if (index === 1) {
          const barrage = this.board.some(x => x.code === C.barrage && !disabled(x) && !this.obs.hasUsed(C.barrage, 1));
          const oldRokket = this.board.some(x => x.code === C.magna || x.code === C.silver);
          if (barrage || oldRokket && !cleanChain && this.bestRemoval('send') > 0) return 215;
          return this.attackBoost(c, 500);
        }
        return this.obs.drawLock ? -1 : 227;
      case C.trisborrel:
        return index === 1 ? pop >= 45 && this.grave.some(x => lightDark(x) && dark(x) && dragon(x)) ? 189 : -1 :
          this.obs.drawLock ? -1 : 224;
      case C.quickLaunch: return this.deckRokket() && canExtend && (this.own || this.s.phase === END) ? 207 : -1;
      case C.triple: {
        const equip = this.pendingSavageEquip();
        if (equip && !this.safeTripleModes(equip).length) return -1;
        if (this.own && (canExtend && this.deckRokket() || this.grave.some(x => x.code === C.boot || x.code === C.ravine))) return 180;
        if (this.grave.filter(dragon).length >= 3 && (foe?.targets?.some(t => this.foeGrave.some(x => same(x, t))) ||
          this.foeGrave.some(x => publicGraveRemovalValue(x, this.context) >= 85))) return 222;
        return this.s.phase === END && canExtend && this.deckRokket() ? 139 : -1;
      }
      case C.boot:
        if (c.location === L.HAND || index < 0) return this.hand.some(x => x.code !== C.boot && ROKKETS.has(x.code)) ||
          rocketInGrave && this.monsters.length > this.board.length || this.live(C.tracer) ? 185 : -1;
        return canExtend ? 213 : -1;
      case C.doubleTrigger: return this.fusionReady() && canExtend ? 228 : -1;
      case C.regenerator:
        return this.own && (c.location === L.GY ? !this.obs.drawLock : rocketInGrave && canExtend) ? 198 : -1;
      case C.absorouter:
        return c.location === L.GY && this.deckRokket() && !this.obs.drawLock ? 241 : -1;
      case C.detonator:
        return index === 1 && canExtend ? locked ? 46 : 214 : -1;
      case C.caliber:
        return this.own && this.hand.some(x => x.code === C.barrage && this.obs.hasUsed(C.barrage) ||
          x.code === C.absorouter && !this.board.some(y => y.code !== C.caliber && ROKKETS.has(y.code))) &&
          !this.deck.extra.some(id => hasType(cardOf(id, L.EXTRA), SYNCHRO) && this.inExtra(id) &&
            this.synchroGroup(id, this.board)) ? 173 : -1;
      case C.synchron: return !this.obs.summonLock && !locked ? 226 : -1;
      case C.magna: case C.silver:
        return c.location === L.GY ? this.deckRokket(c.code) && canExtend ? 226 : -1 :
          c.code === C.silver || this.bestRemoval('send', false) > 0 ? 222 : -1;
      case C.recharger:
        return this.grave.some(x => x.code !== C.recharger && dark(x)) && !this.obs.summonLock ? 222 : -1;
      case C.destrudo: {
        if (!canExtend || this.s.lp[0] <= 1200) return -1;
        const targets = this.board.filter(x => face(x) && level(x) >= 1 && level(x) <= 6);
        const best = Math.max(0, ...targets.map(x => this.destrudoTarget(x)));
        return best >= 200 ? 203 : best > 0 && this.board.length >= 2 ? 154 : -1;
      }
      case C.noctovision:
        if (c.location === L.GY) return index === 2 ? foe ? 210 + threat : -1 : this.obs.drawLock ? -1 : 236;
        return canExtend ? 208 : -1;
      case C.dillingerous:
        return c.location === L.GY ? canExtend ? 223 : -1 : this.monsters.some(x => this.remove(x) > 0) ? 169 : -1;
      case PHANTAZMAY:
        if (c.location === L.HAND) return canExtend ? 193 : -1;
        return foe && this.hand.some(x => this.handValue(x) < 90) ? 163 + threat : -1;
      case C.fatalflare:
        if (c.location === L.GY || index === 2) return this.bestRemoval() > 0 ? 225 : -1;
        if (index === 1) {
          const link = [...this.grave, ...this.removed].some(x => dark(x) && hasType(x, LINK) && (x.location === L.GY || face(x)));
          return link ? this.live(C.detonator) || this.has(C.detonator) && this.board.some(x => dark(x) && hasType(x, LINK)) ?
            230 : this.inExtra(C.savage) &&
            !this.removed.some(x => dark(x) && hasType(x, LINK)) && this.grave.filter(x => hasType(x, LINK)).length <= 1 ?
            25 : this.s.turn > 1 ? 166 : 117 : -1;
        }
        return this.deckRokket() && !this.obs.drawLock ? 229 : -1;
      case C.savage:
        if (index === 0 && !foe) return this.grave.some(x => hasType(x, LINK)) ? 251 : -1;
        return foe && threat >= 70 && !publicActivationNegationProtected(foe, this.context) ? 158 + threat : -1;
      case C.end:
        if (!rocketInGrave || this.obs.summonLock) return -1;
        if (foeSource && foeSource.location === L.MZ && this.negate(foeSource) > 0) return 197 + threat;
        if (!cleanChain) return -1;
        if (this.own && this.bestNegate() >= 85) return 225;
        return this.own && this.board.some(x => x.code !== C.end && disabled(x) && !this.interruption(x)) ?
          145 : this.own && this.s.phase === MP1 && this.board.some(x => x.code === C.dillingerous ||
            x.code === C.striker || x.code === C.pisty) && this.freeMainZones ? 123 : -1;
      case C.shroud:
        if (index === 2) return this.obs.summonLock ? -1 : 232;
        if (index !== 1 || !this.board.some(x => ROKKETS.has(x.code) && this.popValue(x, c.code) > 0)) return -1;
        if (foeSource && this.negate(foeSource, false) > 0) return 201 + threat;
        return cleanChain && this.main && this.bestNegate(false) >= (this.own ? 73 : 100) ? 216 : -1;
      case C.sword:
        return index === 1 ? 254 : this.swordWindow(c) ? 244 : -1;
      case C.rebellion:
        return index === 1 ? foe && this.inExtra(C.ophion) && this.ophionUseful(foe) ? 221 + threat : -1 :
          this.bestRemoval() > 0 && pop >= 35 ? 232 : -1;
      case C.ophion: return -1; // These decks have no Infestation card to justify detaching.
      case C.fancyBall:
        return index === 1 ? cleanChain && this.quickLinkReady(c) ? 243 : -1 :
          foe && (foe.location === L.GY || foeSource?.location === L.MZ) && threat >= 66 ? 204 + threat : -1;
      case C.ip:
        return (cleanChain || foe) && this.enemies.length > 0 && this.quickLinkReady(c) ? 163 : -1;
      case C.sp:
        if (index === 1) {
          const removing = foeSource && this.remove(foeSource, 'banish') > 0 &&
            assessPublicEffect(foe!, this.context).removalStops;
          const saving = this.board.some(x => this.interruption(x) && this.pendingFieldThreat(x));
          return removing || saving ? 197 + Math.max(threat, saving ? 105 : 0) : -1;
        }
        if (this.bestRemoval('banish') > 0 || this.foeGrave.some(x => publicGraveRemovalValue(x, this.context) >= 65))
          return this.own && this.lethal() ? -1 : 220;
        return -1;
      case C.quartet: return !this.obs.summonLock && (this.s.phase === MP2 || !this.own || this.s.turn === 1) ? 149 : -1;
      case C.seal:
        if (c.location === L.GY || index === 1) return 240;
        if (this.own || c.sequence < 5) return -1;
        if (this.pendingFieldThreat(c) && this.enemies.some(x => face(x) && this.remove(x, 'return', false) > 0))
          return 285;
        return this.enemies.some(x => face(x) && publicRemovalWindowValue(x, new Set(), {
          ...this.context, mode: 'return', targeted: false,
        }) >= 60) || this.s.phase === END && this.bestRemoval('return', false) >= 65 ? 199 : -1;
      case C.disPater:
        if (!foe) return index < 0 && this.cards.some(x => x.location === L.BANISHED &&
          face(x) && lightDark(x) && this.legalSummon(x) &&
          (x.code !== C.rda || this.own && this.main && this.rdaOutlet(this.board))) &&
          canExtend ? 233 : -1;
        if (index === 0) return threat >= 65 ? 195 + threat : -1;
        return index === 1 && foeSource && this.remove(foeSource) > 0 &&
          (assessPublicEffect(foe, this.context).removalStops || threat >= 95 && this.enemies.length >= 2) ? 159 + threat : -1;
      case C.abyss:
        return index === 1 ? !this.obs.summonLock ? 226 : -1 :
          foeSource && this.negate(foeSource) > 0 ? 188 + threat :
            cleanChain && this.own && this.bestNegate() >= 90 ? 220 : -1;
      case C.scarred:
        return this.own && this.main && this.inExtra(C.rda) && !this.obs.summonLock &&
          !this.obs.drawTax.size && this.rdaOutlet(this.board) ? 247 : -1;
      case C.rda:
        if (index === 1) return this.board.filter(x => x.code !== C.rda && face(x) && !this.obs.attacks.has(slot(x))).length === 0 ? 1 : -1;
        return this.own && this.monsters.some(x => (x.position ?? 0) & 12) ? 220 : -1;
      case C.crimson:
        if (index === 0) return this.canReviveWithCrimson() ? this.crimsonLethal() ? 720 : 249 : -1;
        return foe && threat >= 75 && this.board.some(x => x.code !== C.crimson && dragon(x) && hasType(x, SYNCHRO) &&
          (this.materialValue(x, C.crimson) > 0 || publicEffectClearsBoard(foe))) ? 169 + threat : -1;
      case C.burningSoul: return this.obs.burnedSoul ? -1 : 236;
      case C.chaosAngel: return this.bestRemoval('banish') > 0 ? 236 : -1;
      case C.berserker:
        if (index === 1) return 241;
        return foe && (publicEffectMovesFromGrave(foe) || foeSource && this.remove(foeSource, 'banish') > 0) ? 160 + threat : -1;
      case C.destorbim:
        return index === 2 ? !this.obs.summonLock ? 225 : -1 :
          this.bestRemoval('banish', false) > 0 && (this.own || foeSource || this.s.phase === END) ? 219 : -1;
      case C.blackMetal: return c.location === L.GY ? this.obs.drawLock ? -1 : 253 : this.live(C.redmd) && this.board.length > 2 ? 95 : -1;
      case C.redmd: return canExtend ? this.variant === 'metal' ? 248 : 227 : -1;
      case C.fullmetal:
        if (c.location === L.HAND) return this.deckLeft(C.metamorph) ? 239 : -1;
        // Activation negation can only answer the link the core is currently offering.
        if (!foe || threat < 69 || publicActivationNegationProtected(foe, this.context)) return -1;
        return (this.clearsMonsters(foe) ? 220 : 164) + threat;
      case C.metamorph:
        return this.bestMetalTribute() > -50 && (!this.own && (threat >= 72 || this.s.phase === END ||
          this.board.some(x => this.metalTribute(x) && this.pendingFieldThreat(x))) ||
          this.own && (this.s.phase === MP1 || this.s.phase === MP2)) ? 227 : -1;
      case C.lubellion: return c.location === L.HAND ? this.obs.drawLock ? -1 : 213 : this.deckLeft(C.regained) ? 230 : -1;
      case C.regained:
        if (index === 0 && c.location === L.SZ) return !this.obs.drawLock ? 226 : -1;
        if (index === 1) return canExtend ? 220 : -1;
        return this.has(C.regained, this.backrow) ? -1 : 155;
      case C.seyfert:
        return this.obs.drawLock ? -1 : c.location === L.GY ? 219 : this.seyfertGroup(this.hand.concat(this.board)) ? 223 : 139;
      case C.romulus:
        return index === 1 ? canExtend ? 213 : -1 : this.deckLeft(C.ravine) && !this.obs.drawLock ? 242 : -1;
      case C.ravine:
        if (c.location === L.HAND || index < 0) return this.hand.some(x => x.code !== C.ravine) ? 200 : -1;
        return this.hand.length && (this.deckLeft(C.absorouter) || this.deckLeft(C.saronir) ||
          this.deckLeft(C.destrudo) || this.deckLeft(C.blackMetal) && this.has(C.redmd)) ? 199 : -1;
      case C.wyverburster: case C.collapserpent: return this.obs.drawLock ? -1 : 226;
      case C.levianeer: {
        const attributes = this.obs.levianeerAttributes;
        if (attributes === DARK) return 214;
        if (attributes === LIGHT) return canExtend && this.grave.some(x => hasType(x, MONSTER) && x.code !== C.rda) ? 210 : -1;
        return this.bestRemoval('destroy', false) > 0 ? 230 : -1;
      }
      case C.chaosSpace:
        return !this.obs.drawLock && (c.location === L.GY || this.hand.some(x => hasType(x, MONSTER) && lightDark(x))) ? 201 : -1;
      case C.calledBy: return this.chainBanish() ? 294 :
        foe && this.foeGrave.some(x => x.code === foe.card) ? 270 : this.own &&
          this.foeGrave.some(x => publicGraveRemovalValue(x, this.context) >= 100) ? 159 : -1;
      case C.talent:
        return !this.obs.drawLock || this.monsters.some(x => this.remove(x, 'return', false) >= 55) ||
          this.obs.opponentMonsterEffect ? 215 : -1;
      case C.shrine: case C.foolish: return this.deck.main.some(id => this.deckLeft(id) && this.dump(cardOf(id, L.DECK), c.code) >= 100) ? 202 : 48;
      case C.oneForOne:
        return this.deckLeft(C.blackMetal) && this.hand.some(x => hasType(x, MONSTER)) ?
          this.hand.some(x => hasType(x, MONSTER) && this.discard(x, c.code) >= 48) ? 258 : 177 : -1;
      case C.upstart: return this.obs.drawLock || this.lethal() ? -1 : 253;
      case C.reboot:
        return foe && foe.location === L.SZ && threat >= (c.location === L.HAND ? 92 : 65) &&
          !publicActivationNegationProtected(foe, this.context) ? 168 + threat : -1;
      case C.impulse:
        return foe && (publicEffectSpecialSummons(foe) || assessPublicEffect(foe, this.context).origin === 'default') &&
          threat >= (c.location === L.HAND && this.hand.some(x => [C.veiler, C.ogre, C.droll, C.maxx, C.fuwalos].some(id => id === x.code)) ?
            86 : 60) ? 190 + threat : -1;
      default: return -1;
    }
  }

  private bestNegate(targeted = true) { return Math.max(0, ...this.enemies.map(x => this.negate(x, targeted))); }
  private metalSupport(board: readonly Card[], destination = 0) {
    const armedShroud = (destination === C.shroud || board.some(c => c.code === C.shroud && face(c) && !disabled(c))) &&
      board.some(c => ROKKETS.has(c.code) && this.popValue(c, C.shroud) > 0);
    const armedTrap = (this.has(C.metamorph, this.backrow) || this.has(C.metamorph) ||
      this.has(C.fullmetal) && this.deckLeft(C.metamorph)) &&
      (this.deckLeft(C.fullmetal) || this.has(C.fullmetal) || this.has(C.fullmetal, this.grave)) &&
      board.some(c => this.metalTribute(c));
    return Number(armedShroud) + Number(armedTrap);
  }
  private metalTribute(c: Card) { return face(c) && dragon(c) && level(c) >= 5; }
  private bestMetalTribute() {
    return Math.max(-100, ...this.board.filter(x => this.metalTribute(x)).map(x => this.materialValue(x, 0)));
  }
  private disPaterInterruption() {
    return this.cards.some(c => c.controller === 1 && c.location === L.BANISHED && c.code > 0) ||
      this.removed.some(c => c.code > 0) && !!this.foeLink && !!this.foeSource &&
      this.foeSource.location === L.MZ && assessPublicEffect(this.foeLink, this.context).removalStops &&
      this.remove(this.foeSource) > 0;
  }
  private ryzealOpponent() {
    return this.cards.some(c => c.controller === 1 && RYZEAL_CARDS.has(c.code));
  }
  private fundedDetonator() {
    return this.monsters.some(c => c.code === RYZEAL_DETONATOR && face(c) && !disabled(c) && (c.overlays?.length ?? 0) > 0);
  }
  private enemyLinkMaterial() {
    return this.monsters.some(c => face(c) && (c.link ?? 0) > 0 && (c.link ?? 0) <= 2);
  }
  private ophionUseful(foe: PublicEffect) {
    if (foe.card === NIBIRU) return true;
    if (this.ryzealOpponent()) return false;
    const immediateHighLevel = publicEffectSpecialSummons(foe) && (
      foe.targets?.some(t => this.cards.some(c => same(c, t) && c.controller === 1 && level(c) >= 5)) ||
      [44362883, 95515789, 68468459].includes(foe.card) ||
      this.cards.some(c => c.code === foe.card && c.controller === 1 && c.location !== L.MZ &&
        level(c) >= 5 && same(c, { controller: 1, location: foe.location, sequence: foe.sequence ?? -1 })));
    if (this.own) {
      if (!immediateHighLevel) return false;
      const lockedFollowup = !this.obs.summonLock && (this.hand.some(c => level(c) >= 5 && this.legalSummon(c) &&
        (BYSTIALS.has(c.code) || [C.barrage, C.destrudo, C.redmd].some(code => code === c.code))) ||
        this.deck.extra.some(code => this.inExtra(code) && hasType(cardOf(code, L.EXTRA), SYNCHRO) &&
          level(cardOf(code, L.EXTRA)) >= 5 && !!this.synchroGroup(code, this.board)));
      return !lockedFollowup || this.foeThreat() >= 120;
    }
    return immediateHighLevel || this.monsters.some(x => level(x) >= 5) ||
      publicEffectSpecialSummons(foe) && this.foeThreat() >= 80;
  }

  private swordPositionValue(c: Card, sword: Card) {
    const score = publicDoubleAttackTarget(c, C.sword, new Set(this.board.filter(x => this.obs.attacks.has(slot(x))).map(slot)));
    if (score < 0 || !publicMonsterTargetable(c, this.context)) return -1000;
    if (c.controller === 0) return this.obs.attacks.has(slot(c)) || this.attackValue(c) <= 0 ? score : -1000;
    if (!this.own) return !this.obs.attacking || same(c, this.obs.attacking) ? score : -1000;
    if (!face(c) || reflects(c)) return -1000;
    const spent = this.obs.attacks.get(slot(sword)) ?? 0;
    const after = this.battleValue(sword, { ...c, position: P.DEFENSE });
    if (spent === 1) return after > 0 ? 280 + after : -1000;
    const power = atk(sword);
    const losesDamage = Math.max(0, power - atk(c));
    const firstAttack = Math.max(0, ...this.monsters.filter(x => !same(x, c)).map(x => this.battleValue(sword, x)));
    return firstAttack > 0 && after > 0 && losesDamage < this.s.lp[1] ? 180 + after / 2 - losesDamage / 50 : -1000;
  }

  private swordWindow(sword: Card) {
    if (!this.battle || this.obs.swordDoubleAttack.has(slot(sword)) || (this.obs.attacks.get(slot(sword)) ?? 0) >= 2) return false;
    const spent = this.obs.attacks.get(slot(sword)) ?? 0;
    const candidates = this.own ? [...this.board, ...this.monsters] : this.monsters;
    if (this.own && !spent && (this.monsters.length === 1 && this.attackValue(sword) > 0 ||
        this.monsters.some(x => this.battleValue(sword, x) >= 800))) return false;
    return candidates.some(c => this.swordPositionValue(c, sword) > 0);
  }

  private attackBoost(source: Card, amount: number) {
    if (!this.battle || !this.own) return -1;
    const attacker = this.obs.attacking ? this.board.find(c => same(c, this.obs.attacking!)) : undefined;
    if (!attacker || !dark(attacker) || source.code !== C.breach) return -1;
    return this.monsters.some(x => this.battleValue(attacker, x) <= 0 &&
      this.battleValue({ ...attacker, attack: atk(attacker) + amount }, x) > 0) ? 218 : -1;
  }

  private search(c: Card, source: number) {
    const missing = !this.has(c.code) && !this.has(c.code, this.board);
    if (source === C.blackMetal) return c.code === C.redmd && !this.has(C.redmd) ? 270 :
      c.code === C.fullmetal && this.deckLeft(C.metamorph) ? 255 : 90;
    if (source === C.loader) {
      if (c.code === C.absorouter && missing && !this.obs.hasUsed(c.code)) return 250;
      if (c.code === C.detonator && missing && this.inExtra(C.striker)) return 246;
      if (c.code === C.destrudo && this.variant === 'rda' && missing && !this.obs.hasUsed(c.code)) return 225;
    }
    if (source === C.breach || source === C.trisborrel) {
      if (c.code === C.doubleTrigger)
        return this.fusionReady() ? 260 : this.inExtra(C.fatalflare) && this.grave.some(x => ROKKETS.has(x.code)) ? 232 : 105;
      if (c.code === C.triple) return this.grave.some(dragon) && this.deckRokket() ? 245 : 135;
      if (c.code === C.reboot) return this.s.turn > 1 && this.enemies.some(x => x.location === L.SZ) ? 224 : 132;
      if (c.code === C.regenerator) return this.grave.some(x => ROKKETS.has(x.code)) ? 249 : 160;
    }
    if (source === C.lubellion) {
      if (c.code === C.saronir && this.deckLeft(C.regained) && !this.has(C.lubellion, this.grave)) return 244;
      if (c.code === C.magnahmut && missing) return 235;
      if (c.code === C.druiswurm && this.monsters.length && missing) return 231;
    }
    if (source === C.magnahmut) {
      if (c.code === C.lubellion && missing && !this.has(c.code, this.grave)) return 245;
      if (c.code === C.redmd && missing && this.grave.some(dragon)) return 235;
      if (c.code === C.barrage && missing) return 227;
    }
    if (source === C.seyfert && c.code === C.collapserpent && missing) return 265;
    if (source === C.chaosSpace) {
      if (c.code === C.wyverburster && missing) return 258;
      if (c.code === C.collapserpent && missing) return 250;
      if (c.code === C.lubellion && missing) return 243;
    }
    if (c.code === C.caliber && missing && this.board.some(x => dark(x) && hasType(x, LINK))) return 240;
    if (c.code === C.tracer && missing && !this.obs.hasUsed(c.code)) return 242;
    if (c.code === C.barrage && missing && !this.obs.hasUsed(c.code)) return 237;
    if (c.code === C.detonator && missing && this.board.some(x => dark(x) && hasType(x, LINK))) return 235;
    if (c.code === C.loader && missing && !this.obs.hasUsed(c.code)) return 233;
    if (c.code === C.synchron && missing && this.grave.some(x => dark(x) && dragon(x) && level(x) === 7)) return 230;
    return this.handValue(c) + Number(missing) * 25;
  }

  private dump(c: Card, source: number) {
    if (source === C.saronir) {
      if (c.code === C.lubellion && !this.has(c.code, this.grave)) return 258;
      if (c.code === C.regained && this.live(C.lubellion)) return -20;
      if (BYSTIALS.has(c.code)) return c.code === C.magnahmut && this.has(C.regained, this.backrow) ? 220 : 152;
    }
    if (c.code === C.absorouter && !this.obs.hasUsed(c.code) && !this.obs.drawLock && this.deckRokket()) return 251;
    if (c.code === C.destrudo && !this.obs.hasUsed(c.code) && this.s.lp[0] > 1600) {
      const enabler = this.board.some(x => this.destrudoTarget(x) >= 200);
      return enabler ? 254 : this.variant === 'rda' ? 214 : 184;
    }
    if (c.code === C.saronir && this.deckLeft(C.lubellion)) return 245;
    if (c.code === C.dillingerous && this.freeMainZones) return 224;
    if (c.code === C.recharger && source === C.barrage && !this.grave.some(x => ROKKETS.has(x.code))) return 206;
    if (c.code === C.lubellion) return this.board.some(x => dark(x) && dragon(x) && level(x) >= 6) ? 224 : 120;
    if (c.code === C.blackMetal && this.has(C.redmd)) return 214;
    if (c.code === C.noctovision && this.backrow.some(x => !face(x))) return 168;
    if (ROKKETS.has(c.code)) return 105 + Number(c.code === C.loader) * 13 - Number(this.grave.some(x => ROKKETS.has(x.code))) * 28;
    return 20;
  }

  private recruit(c: Card, source: number) {
    if (c.controller !== 0 && !(source === C.disPater && c.location === L.BANISHED) || !this.legalSummon(c)) return -1000;
    if (source === C.crimson && this.crimsonLethal()) return 120 + this.originalAttack(c) / 10;
    if (c.code === C.rda && (source === C.crimson || !this.own || !this.main || !this.rdaOutlet(this.board))) return -1050;
    if (c.location === L.EXTRA) {
      if (source === C.rebellion) return c.code === C.ophion ? 295 : 50;
      if (source === C.shroud) return c.code === C.sword ? this.own ? 295 : 205 :
        c.code === C.breach ? 231 : c.code === C.trisborrel ? 210 : this.terminalValue(c.code);
      return hasType(c, LINK) ? this.special(c) : this.terminalValue(c.code);
    }
    if (source === C.oneForOne && c.code === C.blackMetal) return 290;
    if (source === C.metamorph && c.code === C.fullmetal) return 290;
    if (source === C.synchron && level(c) === 7 && dark(c) && dragon(c)) return 270 + (c.code === C.absorouter ? 9 : 0);
    if (source === C.abyss && c.code === C.synchron && level(c) === 1) return 240;
    if (source === C.crimson) return this.terminalValue(c.code) + Number(c.code === C.abyss) * 45;
    if (source === C.seal) {
      if (c.code === C.druiswurm) return 252;
      if (c.code === C.magnahmut) return 254;
      if (c.code === C.redmd) return 248;
      if (c.code === C.loader && !this.obs.hasUsed(c.code)) return 244;
      if (c.code === C.barrage) return 226;
    }
    if (source === C.redmd && c.code === C.blackMetal) return this.deckLeft(C.fullmetal) ? 275 : 203;
    if (c.code === C.fatalflare && !this.obs.hasUsed(c.code, 1) &&
        [...this.grave, ...this.removed].some(x => dark(x) && hasType(x, LINK))) return 259;
    if (c.code === C.end && this.live(C.shroud) && DEATH_TRIGGERS.has(c.code)) return 255;
    if ((c.location === L.GY || c.location === L.BANISHED || c.location === L.SZ) && TERMINALS.has(c.code))
      return 247 + this.terminalValue(c.code) / 20;
    if (this.variant === 'ocg' && level(c) === 4 && dark(c) && ROKKETS.has(c.code)) {
      const partner = this.board.some(x => level(x) === 4 && face(x) && this.levelFourTuner(x) !== this.levelFourTuner(c));
      if (partner && this.inExtra(C.savage) && this.grave.some(x => hasType(x, LINK)))
        return c.code === C.loader && !this.obs.hasUsed(c.code) ? 281 : 267;
    }
    if (c.code === C.tracer && !this.live(C.tracer) && !this.obs.hasUsed(c.code)) return 250;
    if (c.code === C.loader && !this.obs.hasUsed(c.code) && !this.darkBridge()) return 228;
    if (c.code === C.barrage && !this.obs.hasUsed(c.code, 1)) return this.live(C.breach) || this.live(C.trisborrel) ? 249 : 219;
    if (c.code === C.synchron && this.variant === 'rda' &&
        this.board.some(x => [C.scarred, C.rda].some(id => id === x.code)) && this.inExtra(C.abyss)) return 265;
    if (c.code === C.caliber || c.code === C.tracer) {
      const hypothetical = [...this.board, { ...c, location: L.MZ, sequence: 7, position: 1 }];
      if (this.inExtra(C.disPater) && this.board.some(x => dragon(x) && !hasType(x, TUNER) && level(x) === 6))
        return 248;
      if (this.inExtra(C.savage) && this.grave.some(x => hasType(x, LINK)) && this.synchroGroup(C.savage, hypothetical))
        return 246;
      return 205;
    }
    if (c.code === C.detonator && this.backrow.some(x => dark(x) && dragon(x))) return 241;
    return 115 + (ROKKETS.has(c.code) ? 36 : 0) + level(c) * 2 + atk(c) / 100 - Number(this.live(c.code)) * 32;
  }

  private effectConfirmationIndex(c: Card, index: number) {
    if (index >= 0) return index;
    // Native SELECT_EFFECTYN can use 221 ("activate trigger?") instead of the Lua Stringid.
    switch (c.code) {
      case C.savage: return this.foeLink ? 1 : 0;
      case C.shroud: return this.s.phase === 8 ? 2 : 1;
      case C.abyss: return this.battle && !this.foeLink ? 1 : 0;
      case C.crimson: return this.foeLink ? 1 : 0;
      case C.romulus: return this.obs.hasUsed(C.romulus) || !this.deckLeft(C.ravine) ? 1 : 0;
      case C.regained: return this.obs.lastTriggerEvent === 'enemySummon' ? 1 : 0;
      default: return index;
    }
  }

  private destrudoTarget(c: Card) {
    if (level(c) < 1 || level(c) > 6 || !face(c)) return -200;
    const body = { ...cardOf(C.destrudo, L.MZ, 7), level: 7 - level(c) };
    const pool = [...this.board.filter(x => x.code !== C.destrudo), body];
    const value = Math.max(0, ...this.deck.extra.filter(id => this.inExtra(id) &&
      hasType(cardOf(id, L.EXTRA), SYNCHRO) && this.legalSummon(cardOf(id, L.EXTRA)) &&
      this.synchroGroup(id, pool)?.includes(body)).map(id => this.terminalValue(id)));
    return value || (level(c) !== 6 ? 30 : 5);
  }

  private discard(c: Card, source: number) {
    if (c.controller !== 0) return this.handValue(c);
    if (source === C.chaosSpace && c.code === C.lubellion && this.deckLeft(C.collapserpent)) return 235;
    if (source === C.seyfert && c.code === C.seyfert && c.location === L.MZ &&
      this.deckLeft(C.collapserpent) && !this.has(C.collapserpent)) return 206;
    if (c.location === L.MZ) return this.materialValue(c, 0) - 100;
    if (c.code === C.saronir && this.deckLeft(C.lubellion)) return 225;
    if (c.code === C.absorouter && !this.obs.hasUsed(c.code) && !this.obs.drawLock) return 232;
    if (c.code === C.destrudo && !this.obs.hasUsed(c.code)) return 156;
    if (source === PHANTAZMAY && c.code === C.fullmetal && !this.has(C.metamorph, this.backrow)) return -175;
    return 100 - this.handValue(c);
  }

  private seyfertGroup(pool: readonly Card[], requiredLevel?: number) {
    const levels = new Map<number, { group: Card[]; score: number }>([[0, { group: [], score: 0 }]]);
    for (const c of pool.filter(x => dragon(x) && level(x) > 0 && (x.location === L.HAND || face(x)))) {
      const lv = PRINTED[c.code]?.[1] ?? level(c);
      for (const [sum, entry] of [...levels]) {
        if (sum + lv > 12) continue;
        const score = entry.score + this.discard(c, C.seyfert) - 65;
        if (score > (levels.get(sum + lv)?.score ?? -Infinity)) levels.set(sum + lv, { group: [...entry.group, c], score });
      }
    }
    return rank([...levels].filter(([lv]) => lv !== 0 && (requiredLevel === undefined || requiredLevel === lv)), ([lv, entry]) => {
      const targets = this.deck.main.map(id => cardOf(id, L.DECK)).filter(c => dragon(c) && level(c) === lv && this.deckLeft(c.code));
      return targets.length ? entry.score + rank(targets, c => this.search(c, C.seyfert))[0].score : -Infinity;
    }).find(x => Number.isFinite(x.score));
  }

  private battleValue(attacker: Card, target: Card) {
    if (reflects(target)) return -1000 - atk(attacker) / 20;
    if (atk(attacker) <= 0) return -1000;
    if (attacker.code === C.sword && !disabled(attacker) && face(target) && !this.obs.hasUsed(C.sword, 1)) {
      const gain = Math.floor(atk(target) / 2);
      attacker = { ...attacker, attack: atk(attacker) + gain };
      target = { ...target, attack: atk(target) - gain };
    }
    const score = publicBattleAttackValue(attacker, target, this.context);
    const defense = !!((target.position ?? P.ATTACK) & 12);
    const delta = atk(attacker) - (target.code ? defense ? target.defense ?? 0 : atk(target) : 1850);
    if (delta === 0 && !defense && this.interruption(attacker) && attacker.code !== C.sword && attacker.code !== C.end) return -1;
    if (score > 0 && !defense && delta >= this.s.lp[1]) return 800 + delta / 100;
    return score > 0 ? score + Number(attacker.code === C.end) * 24 : Math.min(-1, delta / 20);
  }

  private attackKey(c: Card) {
    return [c, ...this.monsters].map(x => [slot(x), x.code, x.position, atk(x), x.defense, disabled(x)].join(':')).join('|');
  }

  private attackValue(c: Card) {
    if (this.obs.noAttack.has(slot(c)) || this.obs.refusedAttacks.has(this.attackKey(c))) return -2000;
    if (!atk(c)) return -1;
    if (!this.monsters.length || c.direct) {
      if (this.obs.noDirectAttack) return -1;
      return atk(c) >= this.s.lp[1] ? 900 + atk(c) / 100 : 75 + atk(c) / 100;
    }
    return Math.max(...this.monsters.map(x => this.battleValue(c, x)));
  }

  private lethal() {
    if (!this.own || this.s.turn < 2 || this.monsters.length || this.obs.noDirectAttack ||
        !(this.s.phase === MP1 || this.battle)) return false;
    return this.board.filter(c => face(c) && ((c.position ?? P.ATTACK) & P.ATTACK) &&
      !this.obs.noAttack.has(slot(c)))
      .reduce((n, c) => n + atk(c) * Math.max(0, (this.obs.swordDoubleAttack.has(slot(c)) ? 2 : 1) -
        (this.obs.attacks.get(slot(c)) ?? 0)), 0) >= this.s.lp[1];
  }

  private actor(): Actor {
    const explicit = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? 0, described = Math.floor(desc / 16);
    const current = this.obs.solving;
    const top = this.obs.chain.at(-1);
    const intent = this.obs.intent;
    const summon = this.obs.summon;
    const materialHint = [H.link, H.synchro, H.xyz].some(x => x === this.hint);
    if (explicit) return { code: explicit, effect: effectIndex(explicit, desc) >= 0 ? effectIndex(explicit, desc) :
      current?.code === explicit ? effectIndex(explicit, current.desc) : intent?.code === explicit ? intent.effect :
        top?.code === explicit ? effectIndex(explicit, top.desc) : -1,
    card: this.p.card && this.detail(this.p.card) };
    if (PRINTED[described]) return { code: described, effect: desc % 16 };
    if (summon && materialHint) return { code: summon, effect: -1 };
    if (current) return { code: current.code, effect: effectIndex(current.code, current.desc),
      card: this.cards.find(x => x.code === current.code && same(x, current)) };
    if (intent) return intent;
    if (top?.code && top.controller === 0 && !top.resolved)
      return { code: top.code, effect: effectIndex(top.code, top.desc) };
    return { code: this.obs.hintSource || top?.code || 0, effect: -1 };
  }

  private command() {
    const op = this.p.opcode;
    if (!this.choices.length) fail('empty command menu for opcode ' + op);
    const commands = this.choices.map(choice => {
      const action = actionOf(choice, op);
      const c = choice.card && this.detail(choice.card);
      const effect = c ? effectIndex(c.code, choiceDesc(choice)) : -1;
      if (!action || c && c.controller !== 0 ||
          !c && !['pass', 'battle', 'main2', 'end', 'shuffle'].includes(action))
        fail('invalid native command ' + choice.label + ' for opcode ' + op);
      let score: number;
      switch (action) {
        case 'activate': score = this.activation(c!, effect); break;
        case 'normal': score = this.drawTaxScore(this.normal(c!), [L.HAND], false, false); break;
        case 'special': score = this.special(c!); break;
        case 'attack': score = this.attackValue(c!); break;
        case 'battle': score = this.lethal() ? 1000 : this.board.some(x => face(x) &&
          ((x.position ?? P.ATTACK) & P.ATTACK) && this.attackValue(x) > 0) ? 38 : -20; break;
        case 'set':
          score = [C.imperm, C.impulse, C.reboot, C.calledBy, C.metamorph].some(id => id === c!.code) ? 60 :
            c!.code === C.quickLaunch && this.deckRokket() ? 29 : c!.code === C.triple && this.grave.some(dragon) ? 23 : -1;
          break;
        case 'reposition':
          score = this.own && this.s.turn > 1 && this.s.phase === MP1 &&
            ((c!.position ?? 0) & P.DEFENSE) && !disabled(c!) && this.attackValue(c!) > 0 ? 146 : -1;
          break;
        case 'flip': score = !GENERIC_HANDTRAPS.has(c!.code) ? 112 : -1; break;
        case 'setMonster':
          score = !this.board.length && this.s.turn > 1 && c!.code === C.blackMetal ? 50 : -1; break;
        case 'main2': score = 4; break;
        case 'end': case 'pass': score = 0; break;
        case 'shuffle': score = -200; break;
      }
      const forced = op === 16 && this.p.forced && choice.card?.forced;
      return { choice, action, c, effect, score: score + (forced ? 4000 : 0) };
    });
    const picked = rank(commands, x => x.score)[0].card;
    if (picked.action === 'special' && picked.c?.code === C.levianeer) this.obs.levianeerAttributes = 0;
    this.obs.intent = picked.c ? { action: picked.action, code: picked.c.code, effect: picked.effect, card: picked.c } : undefined;
    this.obs.destroyTarget = undefined;
    this.obs.summon = picked.c && ['normal', 'special', 'flip'].includes(picked.action) ? picked.c.code : 0;
    const attackRequired = op === 10 && picked.action === 'attack' &&
      !commands.some(x => x.action === 'end' || x.action === 'main2');
    return this.emit({ value: picked.choice.value }, attackRequired && picked.score < 0 ?
      '选择原核要求的攻击中损失最低的一项' : picked.action + ' ' + (picked.c?.code ?? picked.choice.label), picked.c?.code);
  }

  private yesNo() {
    const actor = this.actor();
    const { code, effect } = actor;
    const card = actor.card ?? (this.obs.intent?.code === code ? this.obs.intent.card : undefined) ??
      this.cards.find(x => x.code === code && x.controller === 0 && x.location === L.MZ) ?? cardOf(code, L.MZ);
    let yes: boolean;
    if (this.p.opcode === 13) {
      const desc = this.p.description ?? 0;
      if (desc === 30 || desc === 31) {
        const attacker = this.currentAttacker();
        yes = !!attacker && this.own && this.battle && (desc === 31 ?
          this.attackValue({ ...attacker, direct: true }) > 0 : this.attackValue({ ...attacker, direct: false }) > 0);
        const value = Number(yes);
        if (!this.choices.some(x => x.value === value)) fail('missing native battle yes/no value ' + value);
        return this.emit({ value }, desc === 30 ? yes ? '战斗回卷后继续攻击' : '战斗回卷后放弃攻击' :
          yes ? '选择直接攻击' : '放弃直接攻击', attacker?.code);
      }
      if (desc === 90 || desc === 92 || desc === 98) yes = true;
      else if (desc === 91) yes = !!code && this.normal(card) > 0;
      else if (desc === 93 || desc === 210) yes = false;
      else if (desc === 96) yes = this.foeThreat() >= 70 && this.board.some(x => PROTECTED_FROM_POP.has(x.code));
      else if (desc === 97) yes = !!code && this.backrow.filter(x => x.sequence < 5).length < 5;
      else if (code === C.triple && effect === 4 || code === C.breach && effect === 2)
        yes = !this.obs.summonLock && this.deckRokket() && this.drawTaxScore(180, [L.DECK]) > 0;
      else if (code === C.scarred && effect === 1) yes = this.monsters.some(x => !!((x.position ?? 0) & P.ATTACK));
      else if (code === C.fullmetal && effect === 2 || code === C.metamorph && effect === 2) yes = true;
      else if (code === C.shrine && effect === 0) yes = true;
      else if (code === C.doubleTrigger && this.fusionReady()) yes = false;
      else if (code && PRINTED[code]) yes = this.activation(card, effect) > 0;
      else yes = false;
    } else {
      if (!code) fail('native effect confirmation has no source');
      yes = this.activation(card, this.effectConfirmationIndex(card, effect)) > 0;
      // A foreign card can be activated after taking it with Talent.
      if (!PRINTED[code] && actor.card?.controller === 0 && !disabled(card)) yes = this.bestRemoval() > 0;
    }
    if (yes && this.p.opcode === 12) this.obs.intent = { ...actor, effect: this.effectConfirmationIndex(card, effect), action: 'activate', card };
    const value = Number(yes);
    if (!this.choices.some(x => x.value === value)) fail('missing native yes/no value ' + value);
    return this.emit({ value }, (yes ? '接受' : '保留') + '效果 ' + code + '/' + effect, code);
  }

  private currentAttacker() {
    const intent = this.obs.intent;
    if (intent?.action === 'attack' && intent.card)
      return this.board.find(c => sameCard(c, intent.card!));
    const announced = this.obs.attacking;
    return announced?.controller === 0 ? this.board.find(c => same(c, announced)) : undefined;
  }

  private option() {
    if (!this.choices.length) fail('empty native option menu');
    const opts = this.choices.map(choice => ({ choice, desc: choiceDesc(choice), code: Math.floor(choiceDesc(choice) / 16) }));
    const code = opts[0].code;
    if (!opts.every(o => o.code === code && o.desc > 0)) fail('inconsistent native option menu');
    const equip = code === C.triple ? this.pendingSavageEquip() : undefined;
    const safe = equip ? this.safeTripleModes(equip) : [];
    const preferred = opts.filter(o => safe.includes(o.desc % 16));
    const ranked = rank(preferred.length ? preferred : opts, o => {
      const index = o.desc % 16;
      switch (code) {
        case C.triple:
          if (index === 1) return this.freeMainZones && this.deckRokket() && !this.obs.summonLock ?
            this.drawTaxScore(this.own ? 260 : 182, [L.DECK]) : 31;
          if (index === 2) return this.grave.some(x => x.code === C.boot && !this.has(C.boot, this.backrow) ||
            x.code === C.ravine && !this.has(C.ravine, this.backrow)) ? 184 : 42;
          if (index === 3) return this.foeGrave.some(x => publicGraveRemovalValue(x, this.context) >= 75 ||
            this.foeLink?.targets?.some(t => same(t, x))) ? this.own ? 239 : 280 : 48;
          break;
        case C.doubleTrigger: if (index === 1 || index === 2) return index === 1 ? 250 : 125; break;
        case C.ravine: if (index === 1 || index === 2) return index === 2 ? 245 : 100; break;
        case C.talent:
          if (index === 0) return this.obs.drawLock ? -1 : 217;
          if (index === 1) return this.freeMainZones && this.monsters.some(x => this.remove(x, 'return', false) >= 82) ? 265 : 120;
          if (index === 2) return this.own && !this.monsters.length && this.board.some(x => this.interruption(x)) ? 235 : 160;
          break;
      }
      return -Infinity;
    });
    if (!Number.isFinite(ranked[0].score)) fail('unknown native option descriptions ' + opts.map(x => x.desc).join(','));
    const picked = ranked[0].card;
    if (code === C.triple) this.obs.tripleModes.add(picked.desc % 16);
    return this.emit({ value: picked.choice.value }, '选择效果分支 ' + picked.desc, code);
  }

  private selectionScore(c: Card, actor: Actor, material: boolean) {
    const { code, effect } = actor;
    const enemy = c.controller === 1;
    const hint = this.hint, loc = c.location;
    if (loc & L.OVERLAY) return c.code === C.saronir && this.deckLeft(C.lubellion) ? 230 :
      c.code === C.absorouter && !this.obs.hasUsed(c.code) ? 245 : c.code === C.tracer && !this.obs.hasUsed(c.code) ? 220 :
      100 - this.graveCost(c) / 10;
    if (material) {
      if (code === C.doubleTrigger) return 155 + this.graveCost(c) - Number(hasType(c, LINK) && (c.link ?? 0) > 1) * 10;
      if (code === C.burningSoul && loc === L.GY)
        return 180 + this.graveCost(c) + Number(c.code === C.rda || c.code === C.scarred) * 170;
      return this.materialValue(c, code);
    }
    if (hint === H.discard || loc === L.HAND && (code === C.ravine || code === C.chaosSpace ||
        code === PHANTAZMAY || code === C.oneForOne) && hint !== H.summon)
      return this.discard(c, code);
    if (loc === L.HAND && enemy) return 40;
    if (code === C.tracer && loc === L.MZ && !enemy || [C.striker, C.trisborrel].some(id => id === code) && effect === 1 &&
        (loc === L.MZ || loc === L.SZ) || code === C.shroud && effect === 1 && !enemy && loc === L.MZ)
      return this.popValue(c, code);
    if (code === C.rebellion && effect !== 1 && (loc === L.MZ || loc === L.SZ))
      return enemy ? this.remove(c) : this.popValue(c, code);
    if (code === C.breach && effect === 1 && loc === L.MZ && !enemy) {
      if (c.code === C.barrage && !this.obs.hasUsed(c.code, 1) && this.deckRokket(c.code)) return 270;
      if (DEATH_TRIGGERS.has(c.code) && !this.obs.hasUsed(c.code)) return 226;
      return 115 + (this.obs.attacking && same(c, this.obs.attacking) ? 100 : 0) + atk(c) / 100;
    }
    if (code === C.destrudo && loc === L.MZ && !enemy) return this.destrudoTarget(c);
    if (code === C.sword && loc === L.MZ) {
      const sword = this.board.find(x => x.code === C.sword && (!this.obs.solving || same(x, this.obs.solving)));
      if (sword) return this.swordPositionValue(c, sword);
    }
    if ([C.end, C.shroud, C.abyss, C.imperm, C.veiler].some(id => id === code) &&
        (loc === L.MZ || loc === L.SZ)) {
      if (code === C.imperm && enemy && this.own && !this.foeLink && this.variant === 'ocg' &&
          c.code === RYZEAL_DETONATOR && this.fundedDetonator() && this.negate(c) > 0) return 400;
      if (enemy) return 200 + this.negate(c, code !== C.shroud);
      return code === C.end && c.code !== C.end && hasType(c, EFFECT) && !this.interruption(c) ?
        (disabled(c) ? 96 : 65) + this.materialValue(c, code) / 10 : -400;
    }
    if (code === C.savage && loc === L.GY && !enemy) return (c.link ?? 0) * 150 + atk(c) / 50;
    if (code === C.fatalflare && effect === 1) {
      if (loc === L.MZ) {
        if (c.code === C.end) return 95; // Immune to monster targeting, kept behind valid candidates.
        return c.code === C.detonator ? 245 : 120 + atk(c) / 40;
      }
      if ((loc === L.GY || loc === L.BANISHED) && !enemy) {
        const reload = this.live(C.detonator) ? (c.link ?? 0) * 15 : 0;
        return loc === L.BANISHED ? 240 + reload : 160 + this.graveCost(c) / 2 + reload;
      }
    }
    if (code === C.loader && loc === L.MZ)
      return !enemy && dragon(c) && !dark(c) && !this.interruption(c) ? 210 :
        enemy && this.board.some(x => x.code === C.collapserpent || x.code === C.wyverburster) ? 70 : -100;
    if (code === C.seal && (hint === H.returnToHand || this.obs.solving?.desc === C.seal * 16) &&
        (loc === L.MZ || loc === L.SZ)) {
      return enemy ? 150 + Math.max(0, this.remove(c, 'return', false)) :
        this.retainedTerminal(c) ? -200 : this.handValue(c);
    }
    if (code === C.seal && !enemy && hint !== H.summon && (loc === L.HAND || loc === L.MZ)) {
      if (c.code === C.seal) return 270;
      if (c.code === C.druiswurm && this.monsters.some(x => this.remove(x, 'send') > 0)) return 250;
      return loc === L.HAND ? this.discard(c, code) : this.materialValue(c, code);
    }
    if ((code === C.lubellion || code === C.metamorph || code === C.baldrake || code === C.redmd) && loc === L.MZ && !enemy) {
      if (code === C.metamorph && this.metalTribute(c) && this.pendingFieldThreat(c)) return 275;
      if (c.code === C.druiswurm && this.monsters.some(x => this.remove(x, 'send') > 0)) return 257;
      if (c.code === C.saronir && this.deckLeft(C.lubellion)) return 239;
      if (code === C.redmd) return this.materialValue(c, code) + (c.code === C.striker ? 95 : 0);
      return this.materialValue(c, code);
    }
    if (code === C.crimson && loc === L.MZ && !enemy)
      return this.materialValue(c, code) + Number(c.code === C.rda || c.code === C.scarred) * 90;
    if (code === C.fullmetal && enemy && loc === L.MZ) return (c.baseAttack ?? atk(c)) / 10;
    if (code === C.disPater && loc === L.BANISHED && effect >= 0)
      return enemy ? 180 + publicGraveRemovalValue(c, this.context) : this.graveCost(c) - Number(TERMINALS.has(c.code)) * 125;
    if (code === C.striker && c.code === C.recharger && loc === L.GY && this.obs.destroyTarget?.code === C.striker &&
        this.grave.some(x => dark(x) && x.code !== C.striker && x.code !== C.recharger &&
          this.legalSummon(x) && (TERMINALS.has(x.code) || x.code === C.fatalflare || x.code === C.redmd)))
      return 345;
    if (BYSTIALS.has(code) && loc === L.GY) {
      const response = this.bystialResponse(code);
      return response && this.bystialTargets(response).some(t => same(t, c)) ? 400 : this.graveCost(c);
    }
    if (code === C.calledBy) {
      if (this.chains.some(e => e.owner === 1 && !e.disabled && e.card === c.code)) return 345;
      if (this.chains.some(e => e.owner === 1 && !e.disabled && e.targets?.some(x => same(x, c)))) return 330;
      return this.graveCost(c);
    }
    if (code === C.sp && effect === 1 && loc === L.MZ) {
      const ourTarget = this.chains.some(e => e.owner === 0 && e.card === C.sp && e.effect === 1 &&
        e.targets?.some(t => t.controller === 0));
      if (enemy) return (ourTarget ? 300 : 170) + Math.max(0, this.remove(c, 'banish'));
      if (this.pendingFieldThreat(c)) return 500 + (this.interruption(c) ? 100 : 0) + Number(c.code === C.sp) * 8;
      if (c.code === C.sp) return 260;
      return this.interruption(c) ? -80 : this.materialValue(c, code);
    }
    if (code === C.sp && effect !== 1 && enemy && c.code === RYZEAL_DETONATOR &&
        this.variant === 'ocg' && this.fundedDetonator() && this.remove(c, 'banish') > 0) return 280;
    if (code === C.regained && effect === 0) return enemy ? 70 + publicGraveRemovalValue(c, this.context) :
      (c.code === C.saronir || c.code === C.loader ? 168 : 140) + this.graveCost(c) / 3;
    if (code === C.chaosSpace && loc === L.BANISHED) return this.graveCost(c) + Number(c.code === C.wyverburster) * 28;
    if (code === C.destorbim && loc === L.GY && !enemy) return this.graveCost(c);
    if (hint === H.summon || loc === L.EXTRA || code === C.redmd && (loc === L.HAND || loc === L.GY) ||
        code === C.end && loc === L.GY || code === C.pisty || code === C.detonator && loc === L.SZ)
      return this.recruit(c, code) - (this.own ? this.obs.drawCost([loc]) * 90 : 0);
    if (enemy) {
      if (loc === L.GY || loc === L.BANISHED) return 75 + publicGraveRemovalValue(c, this.context);
      const mode: RemovalMode = code === C.seal ? 'return' :
        [C.sp, C.chaosAngel, C.destorbim, C.baldrake].some(id => id === code) || hint === H.banish ? 'banish' :
          code === C.magna || code === C.druiswurm ? 'send' : 'destroy';
      return this.remove(c, mode, ![C.seal, C.levianeer, C.destorbim, C.talent, C.magna].some(id => id === code));
    }
    if (loc === L.DECK) {
      if (hint === H.grave || [C.barrage, C.foolish, C.shrine, C.saronir].some(id => id === code) ||
          code === C.ravine && hasType(c, MONSTER)) return this.dump(c, code);
      if (code === C.lubellion && c.code === C.regained) return 270;
      if (code === C.fullmetal && c.code === C.metamorph) return 270;
      if (code === C.striker && effect !== 1 && c.code === C.boot) return 270;
      return this.search(c, code);
    }
    if (loc === L.GY && hint === H.hand || loc === L.GY && [C.striker, C.trisborrel, C.burningSoul].some(id => id === code))
      return this.search(c, code) + Number(c.code === C.tracer && code === C.striker) * 25;
    if (loc === L.GY || loc === L.BANISHED) return this.graveCost(c);
    if (loc === L.MZ) return hint === H.destroy ? this.popValue(c, code) : this.materialValue(c, code);
    if (loc === L.SZ) return this.popValue(c, code);
    return this.discard(c, code);
  }

  private selection() {
    const actor = this.actor(), { code, effect } = actor, op = this.p.opcode;
    if (!Array.isArray(this.p.cards)) fail('missing native selection candidates');
    const cards = this.p.cards.map(c => this.detail(c)), selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1, max = this.p.max ?? min;
    if (!number(min, 0, 255) || !number(max, 0, 255) || op !== 20 && min > max) fail('invalid selection bounds');
    if (op === 15 && (this.obs.intent?.action === 'attack' || this.hint === H.attack) &&
        isBattleAttackTargetPrompt(this.own, this.battle, this.chains.length, min, max, cards)) {
      const attacker = this.currentAttacker();
      if (!attacker) fail('attack target prompt has no current attacker');
      const picked = rank(cards, c => this.battleValue(attacker, c))[0];
      if (picked.score <= 0 && this.p.cancelable) {
        this.obs.refusedAttacks.add(this.attackKey(attacker));
        return this.emit({ cancel: true }, '放弃没有安全对象的攻击', attacker.code);
      }
      return this.emit({ indices: [picked.index] }, '选择战斗对象 ' + picked.card.code, picked.card.code);
    }

    const pool = [...selected, ...cards];
    if (op === 15 && (code === C.ip || code === C.fancyBall) && cards.length && cards.every(c => c.location === L.EXTRA)) {
      const source = this.quickLinkSource(code);
      const ranked = rank(cards, c => {
        if (!source) return this.terminalValue(c.code);
        const plan = this.quickLinkDestination(c, source);
        return plan.value + (plan.group ? 500 : 0);
      });
      if (ranked.length < min) fail('native quick Link prompt has fewer candidates than required');
      return this.pick(ranked.slice(0, Math.max(1, min)), code);
    }
    const ownPop = [C.tracer, C.striker, C.trisborrel, C.shroud].some(id => id === code) &&
      (this.hint === H.destroy || (code === C.tracer || effect === 1) &&
        pool.length > 0 && pool.every(c => c.controller === 0 && (c.location === L.MZ || c.location === L.SZ)));
    if (op === 15 && ownPop) {
      const available = rank(cards, c => c.controller === 1 ? 500 + this.remove(c, 'destroy', false) : this.popValue(c, code));
      if (available.filter(x => Number.isFinite(x.score)).length >= min) return this.pick(available.slice(0, min), code);
      if (this.p.cancelable) return this.emit({ cancel: true }, '保留己方终场怪兽', code);
      if (cards.length < min) fail('native destruction prompt has fewer candidates than required');
      const forced = rank(cards, c => {
        if (c.controller === 1) return 500 + this.remove(c, 'destroy', false);
        const expendable = this.popValue(c, code);
        return Number.isFinite(expendable) ? 150 + expendable :
          this.materialValue(c, code) - (disabled(c) ? 0 : 50) - atk(c) / 100;
      });
      return this.pick(forced.slice(0, min), code);
    }
    const inField = pool.length > 0 && pool.every(c => c.location === L.MZ);
    const inGrave = pool.length > 0 && pool.every(c => c.location === L.GY);
    if (op === 15 && code === C.levianeer && inGrave && this.hint === H.banish && min === 3) {
      const ranked = rank(cards, c => this.graveCost(c));
      if (ranked.length < min) fail('native Levianeer cost has fewer candidates than required');
      let group = ranked.slice(0, min), best = -Infinity;
      const removal = this.bestRemoval('destroy', false) > 0;
      subsets(ranked, min, rows => {
        if (rows.length !== min) return;
        const mask = rows.reduce((bits, x) => bits | (x.card.attribute ?? 0), 0);
        const score = rows.reduce((n, x) => n + x.score, 0) +
          (mask === (DARK | LIGHT) ? removal ? 230 : -330 : mask === DARK ? 160 : 115);
        if (score > best) { best = score; group = [...rows]; }
      });
      this.obs.levianeerAttributes = group.reduce((bits, x) => bits | (x.card.attribute ?? 0), 0);
      return this.pick(group, code);
    }
    if (op === 15 && code === C.levianeer && this.hint === H.destroy) {
      const enemy = rank(cards, c => c.controller === 1 ? Math.max(1, this.remove(c, 'destroy', false)) : 0)
        .filter(x => x.score > 0);
      if (enemy.length >= min) return this.pick(enemy.slice(0, Math.max(min, Math.min(max, enemy.length))), code);
      if (this.p.cancelable) return this.emit({ cancel: true }, '保留己方场面', code);
    }
    const material = op === 20 || [H.fusion, H.synchro, H.xyz, H.link].some(x => x === this.hint) ||
      code === C.doubleTrigger && inGrave ||
      this.obs.intent?.action === 'special' && (inField || code === C.burningSoul && inGrave) ||
      this.obs.summon > 0 && inField && (code === C.fancyBall || code === C.ip);
    const rankSource = this.obs.summon || code;
    let ranked = rank(cards, c => this.selectionScore(c, actor, material));
    if (op === 15 && code === C.triple && inGrave) {
      const equip = this.pendingSavageEquip();
      const spare = equip && ranked.filter(x => !sameCard(x.card, equip));
      if (spare && spare.length >= min) ranked = spare;
    }
    if (op === 26) {
      if (code === C.rebellion && effect !== 1 && !material) {
        const ours = selected.filter(c => c.controller === 0).length;
        const theirs = selected.length - ours;
        if (ours !== theirs) ranked = ranked.filter(x => x.card.controller === Number(ours > theirs));
        else if (this.p.finishable && !ranked.some(x => x.card.controller === 0 && x.score >= 65) &&
          !ranked.some(x => x.card.controller === 1 && x.score >= 80 && ranked.some(y => y.card.controller === 0 && y.score >= 50)))
          return this.emit({ cancel: true }, '确认双方数量相同的破坏对象', code);
      }
      if (material && rankSource && hasType(cardOf(rankSource, L.EXTRA), LINK) && inField && cards.length) {
        const quickSource = code === C.ip || code === C.fancyBall ? this.quickLinkSource(code) : undefined;
        const group = this.linkGroup(rankSource, cards, selected, { quickSource });
        if (group) ranked = ranked.filter(x => group.some(c => sameCard(c, x.card)));
      }
      const recruitTogether = code === C.boot || code === C.barrage && (effect === 1 || actor.card?.location === L.MZ);
      if (recruitTogether && this.hint === H.summon) {
        const limit = Math.min(max, this.summonBatchLimit());
        if (selected.length >= limit && this.p.finishable)
          return this.emit({ cancel: true }, '确认同批特殊召唤', code);
        ranked = ranked.filter(x => x.score > 0 && !selected.some(c => code === C.boot ?
          c.code === x.card.code : c.location === x.card.location));
      }
      if (this.p.finishable && (selected.length >= max || !ranked.length || material ||
          !recruitTogether && code !== C.rebellion && selected.length >= min))
        return this.emit({ cancel: true }, '确认原核允许提交的卡片组合', code);
      // The core accepts one toggle at a time. Some procedures advertise max=1
      // even while a larger group is being assembled by Lua.
      if (ranked.length && (!this.p.finishable || selected.length < max)) return this.pick(ranked.slice(0, 1), code);
      if (this.p.finishable) return this.emit({ cancel: true }, '确认已选择的组合', code);
      if (this.p.cancelable) return this.emit({ cancel: true }, '退出当前无法完成的可选组合', code);
      if (selected.length) {
        const undo = rank(selected, c => -this.selectionScore(c, actor, material))[0];
        return this.emit({ indices: [cards.length + undo.index] }, '调整未能完成的原核组合', undo.card.code);
      }
      fail('no legal toggle candidate');
    }
    if (op === 20) {
      let group: typeof ranked | undefined, value = -Infinity;
      subsets(ranked, Math.min(max, 6), rows => {
        if (rows.reduce((n, x) => n + (x.card.tribute ?? 1), 0) < min) return;
        const score = rows.reduce((n, x) => n + x.score / 3 - 140, 0);
        if (score > value) { group = [...rows]; value = score; }
      });
      if (!group) fail('no native tribute group reaches the required value');
      return this.pick(group, code);
    }
    if (ranked.length < min || min > 63) fail('native selection has fewer candidates than required');
    let count = min;
    if (code === C.boot && this.hint === H.summon) {
      const seen = new Set<number>();
      const unique = ranked.filter(x => !seen.has(x.card.code) && !!seen.add(x.card.code));
      if (unique.length >= min) ranked = unique;
      count = Math.max(min, Math.min(max, ranked.length, this.summonBatchLimit()));
    }
    if (code === C.barrage && effect === 1 && this.hint === H.summon) {
      const seen = new Set<number>();
      const unique = ranked.filter(x => !seen.has(x.card.location) && !!seen.add(x.card.location));
      if (unique.length >= min) ranked = unique;
      count = Math.max(min, Math.min(max, ranked.length, this.summonBatchLimit()));
    }
    if (code === C.destorbim && inGrave)
      count = Math.max(min, Math.min(max, ranked.filter(x => x.score >= 12).length,
        this.enemies.filter(c => this.remove(c, 'banish', false) >= 60).length));
    if ((code === C.triple && this.hint === H.deck && ranked.every(x => x.card.controller === 1) || code === C.levianeer &&
        ranked.every(x => x.card.location === L.MZ || x.card.location === L.SZ)) && max > min)
      count = Math.max(min, Math.min(max, ranked.filter(x => x.score >= 35).length));
    if (material && hasType(cardOf(rankSource, L.EXTRA), LINK) && inField) {
      const quickSource = code === C.ip || code === C.fancyBall ? this.quickLinkSource(code) : undefined;
      const group = this.linkGroup(rankSource, cards, [], { quickSource });
      if (group && group.length >= min && group.length <= max)
        return this.pick(ranked.filter(x => group.some(c => sameCard(c, x.card))), code);
    }
    return this.pick(ranked.slice(0, count), code);
  }

  private pick(rows: readonly { card: Card; index: number }[], code: number) {
    if (rows.length > 63) fail('native selected card group exceeds the response size');
    const first = rows[0]?.card;
    if (code === C.striker && this.hint === H.destroy) this.obs.destroyTarget = first;
    if (first?.location === L.EXTRA || this.hint === H.summon && first) this.obs.summon = first.code;
    const codes = rows.map(r => r.card.code);
    return this.emit({ indices: rows.map(r => r.index) }, '为 ' + code + ' 选择 ' + codes.join(', '), first?.code);
  }

  private sum() {
    const pool = this.p.cards, fixed = this.p.mandatory ?? [], target = this.p.target;
    const { mode = 0, min = 0, max = 0 } = this.p;
    if (!pool || !number(target, 1) || !number(min, 0, 63) || !number(max, 0, 255) || !number(mode, 0, 1) ||
        fixed.length > 63) fail('malformed native material sum');
    const limit = Math.min(63 - fixed.length, mode ? pool.length : max || pool.length);
    const actor = this.actor(), { code } = actor;
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let dp = new Map<string, Group>([['0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [i, raw] of [...fixed, ...pool].entries()) {
      const c = this.detail(raw), mandatory = i < fixed.length;
      const param = c.parameter ?? level(c);
      if (!number(param)) fail('invalid native material weight');
      const low = param & 0x80000000 ? param & 0x7fffffff : param & 0xffff;
      const high = param & 0x80000000 ? low : (param >>> 16) || low;
      const next = mandatory ? new Map<string, Group>() : new Map(dp);
      const val = code === C.seyfert ? this.discard(c, code) : this.materialValue(c, code);
      for (const g of dp.values()) {
        if (!mandatory && g.indices.length >= limit) continue;
        for (const weight of mode ? [Math.max(low, high)] : low === high ? [low] : [low, high]) {
          const total = g.total + weight, floor = g.floor + Math.min(low, high), least = Math.min(g.least, low, high);
          if (mode ? floor - least >= target : total > target) continue;
          const indices = mandatory ? g.indices : [...g.indices, i - fixed.length];
          const score = g.score + (mandatory ? 0 : val / 3 - 80);
          const key = mode ? [indices.length, total, floor, least].join(':') : indices.length + ':' + total;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { total, floor, least, indices, score });
        }
      }
      dp = next;
    }
    const best = rank([...dp.values()].filter(g => mode ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && fixed.length)), g => g.score)[0];
    if (!best) fail('no valid native combination for material sum ' + target);
    return this.emit({ indices: best.card.indices }, '提交合计 ' + target + ' 的素材', code);
  }

  private places() {
    const places = this.p.places ?? [], count = Math.max(1, this.p.count ?? 1);
    if (!number(count, 1, places.length) || places.some(x => x.location !== L.MZ && x.location !== L.SZ ||
      x.location === L.MZ && x.sequence > 6 || x.location === L.SZ && x.sequence > 7))
      fail('invalid native place menu');
    const { code } = this.actor(), summon = this.obs.summon || code;
    const isPistyRevival = code === C.pisty && summon !== C.pisty ||
      code === C.pisty && this.live(C.pisty) && this.obs.intent?.action !== 'special';
    const ranked = rank(places, p => {
      const central = 10 - Math.abs(p.sequence - 2) * 2;
      const overlap = this.cards.filter(c => arrowsTo(c, p)).length;
      if (p.controller === 0 && p.location === L.SZ && this.obs.impermColumns.has(p.sequence)) return -1000 + central;
      if (this.p.opcode === 24 && !isPistyRevival) {
        return Number(p.controller === 1) * 100 + Number(p.location === L.MZ) * 40 + overlap * 9 + central;
      }
      if (p.controller !== 0) return -150 + central;
      if (p.location === L.SZ) {
        if (summon === C.boot || summon === C.ravine) return p.sequence === 5 ? 120 : 20;
        const mirrorTrap = this.enemies.some(x => x.location === L.SZ && !face(x) && x.sequence + p.sequence === 4);
        return 50 + central - Number(mirrorTrap) * 35;
      }
      if (isPistyRevival) return 160 + overlap * 35 + central - (this.board.some(x => same(x, p)) ? 160 : 0);
      const piece = cardOf(summon, L.MZ, p.sequence);
      const isLink = hasType(piece, LINK);
      if (isLink) {
        const after = this.cards.filter(x => !same(x, p));
        const pairs = Array.from({ length: 5 }, (_, i) => cardOf(0, L.MZ, i)).filter(x =>
          !same(x, p) && !after.some(c => same(c, x)) && arrowsTo(piece, x) && after.some(c => arrowsTo(c, x))).length;
        const opens = Array.from({ length: 5 }, (_, i) => cardOf(0, L.MZ, i)).filter(x =>
          !after.some(c => same(c, x)) && arrowsTo(piece, x)).length;
        if (summon === C.seal) return 95 + Number(p.sequence >= 5) * 85;
        if (summon === C.pisty) return 125 + pairs * 85 + opens * 20 + central - Number(p.sequence >= 5) * 65;
        const leftRoom = summon === C.striker && p.sequence < 5 && p.sequence > 0 && opens > 0;
        const useOverlap = this.inExtra(C.pisty) || this.live(C.pisty);
        return 110 + Number(p.sequence >= 5) * (summon === C.striker ? 9 : 27) +
          pairs * (useOverlap ? 52 : 8) + opens * 7 + Number(leftRoom) * 10 + central;
      }
      return 100 + central - Number(p.sequence >= 5) * 25 - overlap * 14;
    });
    return this.emit({ indices: ranked.slice(0, count).map(x => x.index) },
      isPistyRevival ? '选择双重连接指向的空怪兽区' : '选择当前召唤或效果的格子', summon);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.obs.summon;
    const c = this.p.card ? this.detail(this.p.card) : cardOf(code, L.MZ);
    const canAttack = this.own && this.s.turn > 1 && this.s.phase !== MP2;
    const preferred = canAttack ? publicBattlePosition(c, this.cards, true) :
      c.code === C.sword || c.code === C.rda ? P.ATTACK : P.DEFENSE;
    const order = preferred === P.ATTACK ? [1, 4, 8, 2] : [4, 1, 8, 2];
    const value = order.find(v => this.choices.some(x => x.value === v));
    if (value === undefined) fail('native position menu has no valid position');
    return this.emit({ value }, '选择表示形式 ' + value, code);
  }

  private numberChoice() {
    const code = this.actor().code;
    if (!this.choices.length || this.choices.some(x => !number(Number(x.label), 1, 99)))
      fail('invalid native number declaration');
    const opts = this.choices.map(choice => ({ choice, level: Number(choice.label) }));
    if (code !== C.seyfert && opts.length !== 1) fail('unexpected native number declaration');
    const pick = rank(opts, o => this.seyfertGroup([...this.hand, ...this.board], o.level)?.score ?? -o.level)[0].card;
    return this.emit({ value: pick.choice.value }, '宣言赛弗特龙检索所需等级 ' + pick.level, code);
  }

  private counters() {
    const cards = this.p.cards, count = this.p.count;
    if (!cards || !number(count, 0, 0xffff) || cards.some(c => !number(c.available, 0, 0xffff)))
      fail('invalid native counter menu');
    const counts = cards.map(() => 0);
    let left = count;
    for (const row of rank(cards, c => Number(c.code !== C.savage) * 200 + (c.available ?? 0))) {
      counts[row.index] = Math.min(left, row.card.available!);
      left -= counts[row.index];
    }
    if (left) fail('native counter menu cannot pay the cost');
    return this.emit({ counts }, '分配 ' + count + ' 个指示物');
  }

  private sort() {
    const cards = this.p.cards;
    if (!cards?.length) fail('empty native sort menu');
    const scores = this.p.opcode === 21 ?
      (c: Card) => c.code === C.blackMetal ? 260 : c.code === C.striker || c.code === C.romulus ? 220 :
        c.code === C.noctovision || c.code === C.dillingerous ? 60 : 140 :
      (c: Card) => this.handValue(this.detail(c));
    return this.emit({ indices: rank(cards, scores).map(x => x.index) }, '排列原核提供的卡片');
  }

  private emit(answer: NativeAnswer, reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  answer(): Decision {
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132:
        if (!this.choices.some(x => x.value === 2)) fail('invalid native opening choice');
        return this.emit({ value: 2 }, '开局猜拳选择剪刀');
      case 143: return this.numberChoice();
      default: return fail('unsupported native opcode ' + this.p.opcode);
    }
  }
}

export class BorrelPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: BorrelDeck;
  private readonly variant: Variant;
  private readonly observation = new Observation();
  private decisions = 0;
  private readonly trace: Array<{ turn: number; opcode: number; code?: number; reason: string }> = [];

  constructor(deck: BorrelDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(id => number(id, 1, 0x7ffffffe)))) fail('expected Main, Extra and optional Side Deck card IDs');
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
    this.variant = selectVariant(this.deck);
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !state.cards.every(validCard) ||
        !number(state.turn, 0) || !number(state.turnPlayer, 0, 1) || !number(state.phase, 0, END) ||
        !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(lp => number(lp)) ||
        messages !== undefined && !Array.isArray(messages))
      fail('invalid visible native state');
    if (state.prompt == null) return null;
    const p = state.prompt;
    if (!number(p.opcode, 1, 255) || p.retry || p.player !== undefined && p.player !== 0 ||
        p.code !== undefined && !number(p.code, 0, 0x7fffffff) ||
        p.description !== undefined && !number(p.description) ||
        p.card !== undefined && !validCard(p.card) ||
        [p.cards, p.selected, p.mandatory].some(x => x !== undefined && (!Array.isArray(x) || !x.every(validCard))) ||
        p.places !== undefined && (!Array.isArray(p.places) || !p.places.every(validPlace)) ||
        p.choices !== undefined && (!Array.isArray(p.choices) || p.choices.some(c => !c || typeof c.label !== 'string' ||
          !number(c.value, -1, 0x7fffffff) || c.card != null && !validCard(c.card) ||
          c.descriptionId !== undefined && !number(c.descriptionId))))
      fail('invalid native prompt or RETRY for opcode ' + p.opcode);
    const view = artworkView(state);
    this.observation.observe(view.turn, messages);
    const decision = this.cardPolicy.answer(view, messages) ??
      new Policy(view, view.prompt!, this.observation, this.deck, this.variant).answer();
    this.decisions++;
    this.trace.push({ turn: view.turn, opcode: p.opcode, code: decision.code, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const obs = this.observation;
    return {
      program: 'borrel' as const, variant: this.variant, turn: Math.max(0, obs.turn), decisions: this.decisions,
      locks: { darkExtra: obs.darkExtra, specialSummon: obs.summonLock, impulse: obs.impulseLock },
      drawTax: { active: [...obs.drawTax], draws: obs.taxDraws },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
