import { zeusReload, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_CODES, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicOpponentFusionMaterial, publicRemovalWindowValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectMovesFromGrave,
  publicFieldEffectAlreadyNegated, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, graveInterruptionTargetValue, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

export const GRAVEKEEPER_CARDS = {
  clara: 1482001, // 副语术士克拉拉与洛希卡
  instantFusion: 1845204, // 简易融合
  phoenix: 2857636, // 梦幻崩影·凤凰
  mst: 5318639, // 旋风
  redEyesFusion: 6172122, // 真红眼融合
  imperm: 10045474, // 无限泡影
  blueEyesTyrant: 11443677, // 青眼暴君龙
  garura: 11765832, // 共命之翼 迦楼罗
  mindCastler: 12172567, // 心灵王车易位法师
  arcaneCrown: 13735899, // 奥秘之龙冠
  bookOfMoon: 14087893, // 月之书
  lightningStorm: 14532163, // 闪电风暴
  ash: 14558127, // 灰流丽
  commandant: 17393207, // 守墓的司令官
  spiritualistReviver: 21663205, // 守墓的神职
  called: 24224830, // 墓穴的指名者
  spy: 24317029, // 守墓的侦察者
  oracle: 25524823, // 守墓的审神者
  ancientFairy: 25862681, // 古代妖精龙
  descendant: 30213599, // 守墓的末裔
  rite: 30450531, // 降灵的仪式
  moonlightRose: 33698022, // 月华龙 黑蔷薇
  ashenFusion: 35035985, // 灰灭堕变者
  crackdown: 36975314, // 大逮捕
  guard: 37101832, // 守墓的番兵
  throne: 37561138, // 王家长眠之谷的玉座
  dragoon: 37818794, // 超魔导龙骑士-真红眼龙骑士
  unicorn: 38342335, // 梦幻崩影·独角兽
  solemnStrike: 40605147, // 神之通告
  starvingVenom: 41209827, // 凶饿毒融合龙
  solemnJudgment: 41420027, // 神之宣告
  millenniumEyes: 41578483, // 千年眼纳祭神
  selene: 45819647, // 神圣魔皇后 塞勒涅
  darkMagician: 46986414, // 黑魔术师
  lovingDefender: 47172959, // 于贝尔-永远之爱的守护者
  necrovalley: 47355498, // 王家长眠之谷
  superPoly: 48130397, // 超融合
  extravagance: 49238328, // 强欲而金满之壶
  darkMagicians: 50237654, // 超魔导师-黑魔术师徒
  torrential: 53582587, // 激流葬
  mudragon: 54757758, // 沼地的泥龙王
  temple: 56773577, // 王家长眠之谷的神殿
  shaman: 58139128, // 守墓的祈祷师
  spiritualist: 58657303, // 守墓的灵术师
  antiSpell: 58921041, // 魔封的芳香
  thousandEyes: 63519819, // 千眼纳祭神
  spearSoldier: 63695531, // 守墓的长枪兵
  crozoad: 66532962, // 精灵 克罗佐
  wyvern: 67300516, // 真红眼飞龙
  dragostapelia: 69946549, // 捕食植物 犀角龙
  hiddenTemples: 70000776, // 王家长眠之谷的祭殿
  upstart: 70368879, // 成金哥布林
  verte: 70369116, // 捕食植物 食虫粉衣凤梨森蚺
  weeWitch: 71384012, // 见习魔娘
  trapeze: 72167543, // 扫兴书呆魔术师
  swords: 72302403, // 光之护封剑
  royalTribute: 72405967, // 王家的牲祭
  blackRose: 73580471, // 黑蔷薇龙
  terraforming: 73628505, // 星球改造
  redEyes: 74677422, // 真红眼黑龙
  gardenRose: 76524506, // 花园蔷薇花神
  supernatural: 79206925, // 守墓的异能者
  triphyoverutum: 79864860, // 捕食植物 露松藤三头龙
  skillDrain: 82732705, // 技能抽取
  dualAvatarMagus: 83340560, // 伟大的双演员法师
  quintet: 84433295, // 五阵魔术师
  grampulse: 85252081, // 超级量子机兽 脉冲虎鲸
  nobleman: 85646474, // 守墓的使徒
  metaverse: 89208725, // 虚拟世界
  imperialTomb: 90434657, // 王家长眠之谷的王墓
  zeus: 90448279, // 天霆号 阿宙斯
  rivalry: 90846359, // 群雄割据
  dayBreaker: 91336701, // 魔导耀士 破晓者
  insight: 92353449, // 真红眼看破
  recruiter: 93023479, // 守墓的召唤师
  veiler: 97268402, // 效果遮蒙者
  duality: 98645731, // 强欲而谦虚之壶
  stele: 99523325, // 守墓的石板
  priestess: 3381441, // 守墓的巫女
  highPriest: 3825890, // 守墓的大神官
  cosmic: 8267140, // 宇宙旋风
  evenly: 15693423, // 颉颃胜负
  duster: 18144506, // 鹰身女妖的羽毛扫
  ambusher: 22134079, // 守墓的伏兵
  assailant: 25262697, // 守墓的暗杀者
  watcher: 26084285, // 守墓的监视者
  aerialEater: 28143384, // 大气吸收者
  heretic: 46955770, // 守墓的异端者
  curse: 50712728, // 守墓的咒术师
  darkRuler: 54693926, // 冥王结界波
  multilayer: 58570206, // 多层融合
  chief: 62473983, // 守墓之长
  gravekeeperTrap: 98715423, // 守墓的陷阱
  cannonholder: 99877698, // 守墓的重炮手
  magicalized: 11827244, // 圆融魔术
  manWithMark: 97522863, // 带刻印者
  verdict: 60411677, // 裁决的阿努比斯
  templeOfKings: 29762407, // 王家的神殿
  apophisDeity: 85888377, // 淀神 阿匹卜
  apophisSerpent: 95561146, // 阿匹卜之蛇神
  apophisEmbodiment: 28649820, // 阿匹卜之化神
  divineSerpent: 97800311, // 圣神蛇 阿匹卜
  anubisJudgment: 59576447, // 阿努比斯的审判
  anubisCurse: 55256016, // 阿努比斯的裁决
  serket: 34926568, // 守护兽 塞勒凯特
} as const;

const C = GRAVEKEEPER_CARDS;
// Printed type, level, attribute, race, ATK and DEF for prompts with compact card records.
const PRINTED: Readonly<Partial<Record<number, readonly [number, number, number, number, number, number]>>> = {
  [C.clara]: [0x4000021, 1, 1, 2, 0, 128],
  [C.instantFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 160],
  [C.mst]: [0x10002, 0, 0, 0, 0, 0],
  [C.redEyesFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.blueEyesTyrant]: [0x61, 8, 16, 8192, 3400, 2900],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.mindCastler]: [0x2021, 6, 32, 1048576, 1500, 2600],
  [C.arcaneCrown]: [0x61, 8, 16, 2, 3000, 1500],
  [C.bookOfMoon]: [0x10002, 0, 0, 0, 0, 0],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.commandant]: [0x21, 4, 1, 2, 1600, 1500],
  [C.spiritualistReviver]: [0x21, 3, 32, 2, 500, 1500],
  [C.called]: [0x10002, 0, 0, 0, 0, 0],
  [C.spy]: [0x200021, 4, 32, 2, 1200, 2000],
  [C.oracle]: [0x21, 10, 32, 2, 2000, 1500],
  [C.ancientFairy]: [0x2021, 7, 16, 8192, 2100, 3000],
  [C.descendant]: [0x21, 4, 32, 2, 1500, 1200],
  [C.rite]: [0x4, 0, 0, 0, 0, 0],
  [C.moonlightRose]: [0x2021, 7, 16, 8192, 2400, 1800],
  [C.ashenFusion]: [0x61, 8, 32, 128, 2900, 2400],
  [C.crackdown]: [0x20004, 0, 0, 0, 0, 0],
  [C.guard]: [0x200021, 4, 32, 2, 1000, 1900],
  [C.throne]: [0x2, 0, 0, 0, 0, 0],
  [C.dragoon]: [0x61, 8, 32, 2, 3000, 2500],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 42],
  [C.solemnStrike]: [0x100004, 0, 0, 0, 0, 0],
  [C.starvingVenom]: [0x61, 8, 32, 8192, 2800, 2000],
  [C.solemnJudgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.millenniumEyes]: [0x61, 1, 32, 2, 0, 0],
  [C.selene]: [0x4000021, 3, 16, 2, 1850, 7],
  [C.darkMagician]: [0x11, 7, 32, 2, 2500, 2100],
  [C.lovingDefender]: [0x61, 12, 32, 8, 0, 0],
  [C.necrovalley]: [0x80002, 0, 0, 0, 0, 0],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.extravagance]: [0x2, 0, 0, 0, 0, 0],
  [C.darkMagicians]: [0x61, 8, 32, 2, 2800, 2300],
  [C.torrential]: [0x4, 0, 0, 0, 0, 0],
  [C.mudragon]: [0x61, 4, 2, 8388608, 1900, 1600],
  [C.temple]: [0x20004, 0, 0, 0, 0, 0],
  [C.shaman]: [0x21, 6, 32, 2, 1500, 1500],
  [C.spiritualist]: [0x21, 4, 32, 2, 1500, 1500],
  [C.antiSpell]: [0x20004, 0, 0, 0, 0, 0],
  [C.thousandEyes]: [0x61, 1, 32, 2, 0, 0],
  [C.spearSoldier]: [0x21, 4, 32, 2, 1500, 1000],
  [C.crozoad]: [0x1061, 4, 32, 2, 1000, 2800],
  [C.wyvern]: [0x21, 4, 8, 8192, 1800, 1600],
  [C.dragostapelia]: [0x61, 8, 32, 1024, 2700, 1900],
  [C.hiddenTemples]: [0x20002, 0, 0, 0, 0, 0],
  [C.upstart]: [0x2, 0, 0, 0, 0, 0],
  [C.verte]: [0x4000021, 2, 32, 1024, 500, 5],
  [C.weeWitch]: [0x4000021, 2, 32, 2, 1400, 5],
  [C.trapeze]: [0x800021, 4, 32, 2, 2100, 200],
  [C.swords]: [0x2, 0, 0, 0, 0, 0],
  [C.royalTribute]: [0x2, 0, 0, 0, 0, 0],
  [C.blackRose]: [0x2021, 7, 4, 8192, 2400, 1800],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.redEyes]: [0x11, 7, 32, 8192, 2400, 2000],
  [C.gardenRose]: [0x3021, 5, 16, 1024, 800, 1600],
  [C.supernatural]: [0x61, 7, 32, 2, 2000, 2000],
  [C.triphyoverutum]: [0x61, 9, 32, 1024, 3000, 3000],
  [C.skillDrain]: [0x20004, 0, 0, 0, 0, 0],
  [C.dualAvatarMagus]: [0x61, 8, 16, 2, 0, 2600],
  [C.quintet]: [0x61, 12, 32, 2, 4500, 4500],
  [C.grampulse]: [0x800021, 3, 2, 32, 1800, 2800],
  [C.nobleman]: [0x21, 3, 32, 2, 1000, 1000],
  [C.metaverse]: [0x4, 0, 0, 0, 0, 0],
  [C.imperialTomb]: [0x100004, 0, 0, 0, 0, 0],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.rivalry]: [0x20004, 0, 0, 0, 0, 0],
  [C.dayBreaker]: [0x4000021, 2, 16, 2, 1600, 5],
  [C.insight]: [0x2, 0, 0, 0, 0, 0],
  [C.recruiter]: [0x21, 3, 32, 2, 1200, 1500],
  [C.veiler]: [0x1021, 1, 16, 2, 0, 0],
  [C.duality]: [0x2, 0, 0, 0, 0, 0],
  [C.stele]: [0x2, 0, 0, 0, 0, 0],
  [C.priestess]: [0x21, 3, 32, 2, 1000, 1500],
  [C.highPriest]: [0x21, 8, 32, 2, 2000, 1800],
  [C.cosmic]: [0x10002, 0, 0, 0, 0, 0],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.ambusher]: [0x21, 4, 32, 2, 1700, 0],
  [C.assailant]: [0x21, 4, 32, 2, 1500, 1500],
  [C.watcher]: [0x21, 4, 32, 2, 1000, 1000],
  [C.aerialEater]: [0x61, 6, 8, 8, 2100, 2600],
  [C.heretic]: [0x21, 4, 32, 2, 1800, 1500],
  [C.curse]: [0x21, 3, 32, 2, 800, 800],
  [C.darkRuler]: [0x2, 0, 0, 0, 0, 0],
  [C.multilayer]: [0x2, 0, 0, 0, 0, 0],
  [C.chief]: [0x21, 5, 32, 2, 1900, 1200],
  [C.gravekeeperTrap]: [0x20004, 0, 0, 0, 0, 0],
  [C.cannonholder]: [0x21, 4, 32, 2, 1400, 1200],
  [C.magicalized]: [0x2, 0, 0, 0, 0, 0],
  [C.manWithMark]: [0x21, 4, 1, 2, 1000, 1000],
  [C.verdict]: [0x2000021, 10, 1, 8, 3000, 0],
  [C.templeOfKings]: [0x20002, 0, 0, 0, 0, 0],
  [C.apophisDeity]: [0x20004, 0, 0, 0, 0, 0],
  [C.apophisSerpent]: [0x20004, 0, 0, 0, 0, 0],
  [C.apophisEmbodiment]: [0x20004, 0, 0, 0, 0, 0],
  [C.divineSerpent]: [0x61, 6, 1, 524288, 2800, 2600],
  [C.anubisJudgment]: [0x100004, 0, 0, 0, 0, 0],
  [C.anubisCurse]: [0x100004, 0, 0, 0, 0, 0],
  [C.serket]: [0x2000021, 6, 1, 4, 2500, 2000],
};

export type GravekeeperDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };

type Card = GuardrailCard & {
  race?: number; attribute?: number; status?: number; direct?: boolean; forced?: boolean;
  description?: number; parameter?: number; tribute?: number; available?: number; overlays?: number[];
  alias?: number; setcode?: number | string;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; cancelable?: boolean; finishable?: boolean;
  code?: number; description?: number; hint?: number | string; min?: number; max?: number; mode?: number;
  target?: number; count?: number; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; card?: Card;
  places?: PublicTarget[]; choices?: Choice[]; announceCards?: Card[]; filters?: number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null; counts?: Record<string, number>[] };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set' | 'position'; card: Card; desc: number };
type Link = PublicEffect & { index: number; description: number; negated?: boolean };
type Source = { code: number; desc: number; opponent?: boolean };

const { DECK, HAND, MZ, SZ, GY, EXTRA, BANISHED, OVERLAY } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP } = SHARED_POS;
const MONSTER = 1, TRAP = 4, NORMAL = 0x10, EFFECT = 0x20, FUSION = 0x40;
const TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, CONTINUOUS = 0x20000;
const XYZ = 0x800000, LINK = 0x4000000;
const SPELLCASTER = 2, DRAGON = 8192, FIEND = 8, PYRO = 128, DARK = 32;
const MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -1000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, normal: 508, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  faceUp: 514, control: 520, equip: 518, detach: 519, tribute: 531, link: 533, attack: 549,
  disable: 573, operate: 574, toField: 527,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const labels = new Set<string>(Object.values(L));
const cardCommands = new Set<string>([L.activate, L.chain, L.normal, L.special, L.repos, L.setMonster, L.setSpell, L.attack]);
const codes = (...values: number[]) => new Set(values);
const GRAVEKEEPERS = codes(C.commandant, C.spiritualistReviver, C.spy, C.oracle, C.descendant, C.guard, C.shaman,
  C.spiritualist, C.spearSoldier, C.supernatural, C.nobleman, C.recruiter, C.priestess, C.highPriest,
  C.ambusher, C.assailant, C.watcher, C.heretic, C.curse, C.chief, C.cannonholder);
const VALLEY_CARDS = codes(C.necrovalley, C.throne, C.temple, C.hiddenTemples, C.imperialTomb);
const APOPHIS = codes(C.apophisSerpent, C.apophisDeity, C.apophisEmbodiment);
const FLIPS = codes(C.spy, C.guard, C.ambusher);
const BOSSES = codes(C.supernatural, C.dragoon, C.quintet, C.oracle, C.millenniumEyes, C.dragostapelia,
  C.triphyoverutum, C.divineSerpent, C.zeus, C.blueEyesTyrant, C.gardenRose);
const FUSION_SOURCES = codes(C.spiritualist, C.superPoly, C.redEyesFusion, C.verte, C.magicalized, C.multilayer, C.instantFusion);
const MATERIAL_HINTS = codes(H.fusion, H.synchro, H.xyz, H.link, H.tribute);
const NON_MATERIAL = codes(C.dragoon, C.descendant, C.oracle, C.shaman, C.recruiter, C.divineSerpent, C.zeus,
  C.apophisDeity, C.apophisSerpent, C.temple, C.imperialTomb, GENERIC_CODES.spLittleKnight);
const YUBEL = codes(78371393, 4779091, 31764700, 90829280, 80453041, 47172959);
const REFLECTORS = codes(...REFLECT_DAMAGE_MONSTERS, C.lovingDefender, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [artworkCode(code), name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => desc >>> 4 === code ? desc & 15 : -1;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const slot = (c: PublicTarget) => `${c.controller}:${c.location}:${c.sequence}`;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[4] ?? 0);
const level = (c: Card) => c.level || PRINTED[c.code]?.[1] || 0;
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const isBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? 0;

function printed(c: Card): Card {
  const data = PRINTED[c.code];
  const trapMonster = c.location === MZ && APOPHIS.has(c.code) && !(type(c) & MONSTER);
  return {
    ...c, type: trapMonster ? MONSTER | NORMAL | TRAP : type(c),
    level: c.level || (trapMonster ? c.code === C.apophisDeity ? 6 : 4 : data?.[1]),
    attribute: c.attribute || (trapMonster ? 1 : data?.[2]), race: c.race || (trapMonster ? 524288 : data?.[3]),
    position: c.position ?? ATTACK, status: (c.status ?? 0) | (c.disabled ? 1 : 0),
    attack: c.attack ?? c.baseAttack ?? (trapMonster ? c.code === C.apophisDeity ? 2000 : 1600 : data?.[4]),
    defense: c.defense ?? (trapMonster ? c.code === C.apophisDeity ? 2200 : 1800 : data?.[5]),
  };
}

const candidate = (code: number, location: number, sequence = 0) => printed({ code, location, sequence, controller: 0 });

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  solving = 0;
  chain: Link[] = [];
  targets: PublicTarget[] = [];
  intent?: Intent;
  lastAttacker?: Card;
  fusionTarget = 0;
  pendingSummon?: { code: number; controller: number; special: boolean };
  ownSummons = 0;
  ownSpecialSummons = 0;
  normalUsed = false;
  fusionOnly = false;
  specialLocked = false;
  synchroOnly = false;
  battleLocked = false;
  drawLocked = false;
  searchLocked = false;
  noDamage = false;
  readonly drawTaxes = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  used = new Set<string>();
  enemyUsed = new Set<string>();
  attacks = new Set<string>();
  decisions = 0;
  trace: { turn: number; opcode: number; reason: string; code?: number }[] = [];

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.solving = this.ownSummons = this.ownSpecialSummons = this.fusionTarget = 0;
    this.chain = [];
    this.targets = [];
    this.intent = this.lastAttacker = this.pendingSummon = undefined;
    this.normalUsed = this.fusionOnly = this.specialLocked = this.synchroOnly = this.battleLocked = false;
    this.drawLocked = this.searchLocked = this.noDamage = false;
    this.used.clear();
    this.enemyUsed.clear();
    this.attacks.clear();
    this.drawTaxes.clear();
    this.impermColumns.clear();
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('GravekeeperPilot: expected cumulative native history');
    const batch = artworkMessages(history.slice(this.cursor));
    const startTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (startTurn !== this.turn) this.resetTurn(startTurn);
    if (batch.length) this.hint = 0;
    for (const msg of batch) {
      const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
      const view = new DataView(bytes.buffer);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0)
        this.hint = view.getUint32(3, true);
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11 && this.solving) {
        const link = this.chain.find(x => x.index === this.solving);
        if (link && !link.negated && link.card === C.imperm) {
          const mask = view.getUint32(3, true);
          const viewer = bytes[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
        }
      }
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const link = this.solving ? this.chain.find(x => x.index === this.solving) : this.chain.at(-1);
        if (link && (this.solving || !link.resolved)) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < bytes[1]; i++) {
            const target = { controller: bytes[2 + i * 4], location: bytes[3 + i * 4], sequence: bytes[4 + i * 4] };
            if (!targets.some(t => slot(t) === slot(target))) targets.push(target);
          }
          link.targets = targets;
        }
      }
      if ([60, 62, 64].includes(msg.opcode) && bytes.length >= 9) {
        this.pendingSummon = { code: view.getUint32(1, true) & 0x7fffffff, controller: bytes[5], special: msg.opcode === 62 };
        if (bytes[5] === 0 && msg.opcode === 60) this.normalUsed = true;
        // A summon attempt already spends the native activity count used by Red-Eyes Fusion.
        if (bytes[5] === 0 && msg.opcode !== 64) this.ownSummons++;
        if (bytes[5] === 0 && msg.opcode === 62) this.ownSpecialSummons++;
      }
      if ([61, 63, 65].includes(msg.opcode)) {
        this.pendingSummon = undefined;
        if (this.intent?.kind === 'summon' || this.intent?.kind === 'position') this.intent = undefined;
      }
      if (msg.opcode === 54 && bytes.length >= 9 && bytes[5] === 0 && bytes[6] === MZ) this.normalUsed = true;
      if (msg.opcode === 50 && bytes.length === 17 && bytes[6] === MZ)
        this.attacks.delete(slot({ controller: bytes[5], location: MZ, sequence: bytes[7] }));
      if (msg.opcode === 110 && bytes.length >= 5)
        this.attacks.add(slot({ controller: bytes[1], location: bytes[2], sequence: bytes[3] }));
      for (const event of parseNativeMessages([msg])) {
        switch (event.kind) {
          case 'new_turn': this.resetTurn(this.turn + 1); break;
          case 'chain_end':
            this.chain = [];
            this.targets = [];
            this.solving = this.fusionTarget = 0;
            if (this.intent?.kind === 'activate') this.intent = undefined;
            break;
          case 'chaining': {
            const effect = effectIndex(event.code, event.desc);
            this.chain.push({
              card: event.code, owner: event.controller, location: event.location, sequence: event.sequence,
              effect: Math.max(0, effect), description: event.desc, key: String(event.chainIndex), index: event.chainIndex,
              targets: [],
            });
            (event.controller === 0 ? this.used : this.enemyUsed).add(`${event.code}:${effect}:${event.location}`);
            break;
          }
          case 'chain_solving': this.solving = event.chainIndex; break;
          case 'chain_negated': {
            const link = this.chain.find(x => x.index === event.chainIndex);
            if (link) {
              link.negated = true;
              // MSG_CHAIN_DISABLED keeps activation costs and restrictions.
              if (msg.opcode === 76) this.restrict(link, true);
            }
            break;
          }
          case 'chain_solved': {
            const link = this.chain.find(x => x.index === (event.chainIndex || this.solving));
            if (link) {
              if (!link.negated) {
                this.restrict(link);
                if (link.owner === 1 && isDrawTax(link.card))
                  this.drawTaxes.set(link.card, (this.drawTaxes.get(link.card) ?? 0) + 1);
                if (link.card === GENERIC_CODES.droll) this.searchLocked = this.drawLocked = true;
                if (link.owner === 0 && link.card === C.darkRuler) this.noDamage = true;
              }
              link.resolved = true;
            }
            this.solving = 0;
            break;
          }
        }
      }
    }
    this.cursor = history.length;
  }

  private restrict(link: Link, disabledEffect = false) {
    if (link.owner !== 0) return;
    if (link.card === C.redEyesFusion) this.fusionOnly = true;
    if (link.card === C.duality) this.specialLocked = true;
    if (link.card === C.ancientFairy && link.effect === 0) this.battleLocked = true;
    if (disabledEffect) return;
    if (link.card === C.verte && link.effect === 1) this.specialLocked = true;
    if (link.card === C.gardenRose && link.effect === 0) this.synchroOnly = true;
    if (link.card === C.extravagance) this.drawLocked = true;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly battle: boolean;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory, deck: GravekeeperDeck) {
    this.cards = state.cards.map(printed);
    const zone = (location: number, player = 0) => this.cards.filter(c => c.location === location && c.controller === player);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.grave = zone(GY);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGrave = zone(GY, 1);
    this.library = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.ownTurn = state.turnPlayer === 0;
    this.battle = state.phase >= 8 && state.phase <= 0x80;
    const chains = m.chain.filter(c => !c.resolved && !c.negated).map(c => ({
      ...c, disabled: this.cards.some(x => x.controller === c.owner && x.code === c.card &&
        x.location === c.location && x.sequence === c.sequence && disabled(x)),
    }));
    this.frame = { cards: this.cards, chains, used: m.used, enemyUsed: m.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(known: Card[], list: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[location];
    if (count === 0 || known.length && (count === undefined || count === known.length)) return known;
    const spent = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller !== 0 || c.location === DECK || c.location === EXTRA) continue;
      for (const code of [c.code, ...c.overlays ?? []]) spent.set(code, (spent.get(code) ?? 0) + 1);
    }
    return list.filter(code => {
      const n = spent.get(code) ?? 0;
      if (n > 0) spent.set(code, n - 1);
      return n <= 0;
    }).map((code, index) => candidate(code, location, index));
  }

  private detail(c: Card) { return printed(publicSelectionDetails(c, this.cards)); }
  private has(pool: readonly Card[], code: number) { return pool.some(c => c.code === code); }
  private live(c: Card) { return face(c) && !disabled(c); }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private foeHand() { return this.state.counts?.[1]?.[HAND]; }
  private valley() {
    return this.cards.some(c => c.location === SZ && c.code === C.necrovalley && face(c)) ||
      !this.cards.some(c => c.location === SZ && c.sequence === 5 && face(c)) &&
      this.cards.some(c => c.location === MZ && c.code === C.priestess && this.live(c));
  }
  private activeValley() {
    return this.cards.some(c => c.location === SZ && c.code === C.necrovalley && this.live(c));
  }
  private graveLocked(player = 0) {
    return this.activeValley() &&
      !this.cards.some(c => c.controller === player && c.location === MZ && c.code === C.chief && this.live(c));
  }
  private keeper() { return [...this.board, ...this.foes].some(c => GRAVEKEEPERS.has(c.code) && face(c)); }
  private templeLock() { return [...this.backrow, ...this.foeBackrow].some(c => c.code === C.hiddenTemples && this.live(c)); }
  private canSpecial(code: number, fromExtra = false) {
    return !this.m.specialLocked && !this.m.fusionOnly && (!this.templeLock() || GRAVEKEEPERS.has(code)) &&
      (!fromExtra || !this.m.synchroOnly || !!((PRINTED[code]?.[0] ?? 0) & SYNCHRO));
  }
  private room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private backroom() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private enemyChain() {
    const last = this.frame.chains.at(-1);
    return last?.owner === 1 && !last.disabled && !publicProtocolProtection(last, this.frame) ? last : undefined;
  }
  private threat() {
    const enemy = this.enemyChain();
    if (!enemy || publicFieldEffectAlreadyNegated(enemy, this.cards)) return 0;
    if (enemy.location === GY && !GRAVEKEEPERS.has(enemy.card) &&
      this.foeGrave.some(c => c.code === enemy.card && !!(type(c) & MONSTER)) &&
      [...this.board, ...this.foes].some(c => c.code === C.shaman && this.live(c))) return 0;
    if (this.graveLocked(1) && publicEffectMovesFromGrave(enemy)) return 0;
    return assessPublicEffect(enemy, this.frame).priority;
  }
  private endangered() {
    const enemy = this.enemyChain();
    if (!enemy) return false;
    return enemy.targets?.some(t => t.controller === 0 && (t.location === MZ || t.location === SZ)) ||
      publicEffectClearsBackrow(enemy) && this.backrow.length > 0 || publicEffectClearsBoard(enemy) && this.board.length > 0;
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true) {
    return publicFieldRemovalValue(c, this.m.enemyUsed, { mode, targeted, cards: this.cards, chains: this.frame.chains });
  }
  private bestRemoval(pool = this.enemies(), mode: RemovalMode = 'destroy', targeted = true) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private removeNow(c: Card, mode: RemovalMode = 'destroy') {
    return publicRemovalWindowValue(c, this.m.enemyUsed, { mode, targeted: true, cards: this.cards, chains: this.frame.chains });
  }
  private wipeWorth(includeBackrow: boolean, mode: RemovalMode = 'destroy', spent: readonly Card[] = []) {
    const foes = includeBackrow ? this.enemies() : this.foes;
    const own = includeBackrow ? [...this.board, ...this.backrow] : this.board;
    const protectedValley = this.valley() && this.board.some(c => c.code === C.supernatural && this.live(c));
    const gain = foes.reduce((sum, c) => sum + Math.max(0, this.removal(c, mode, false)), 0);
    const loss = own.filter(c => !spent.some(x => slot(x) === slot(c))).reduce((sum, c) => sum + (mode === 'destroy' && protectedValley &&
      (c.code === C.supernatural || c.location === SZ && c.sequence === 5) ? 0 : this.retain(c) * 0.65), 0);
    return foes.length > 0 && gain - loss >= 45;
  }

  private searchable(code: number) { return !this.m.searchLocked && this.has(this.library, code); }
  private valleyAccess() {
    return this.valley() || this.has(this.hand, C.necrovalley) ||
      this.searchable(C.necrovalley) && (this.has(this.hand, C.commandant) || this.has(this.hand, C.terraforming));
  }
  private fusionPartner(card?: Card) {
    return [...this.hand, ...this.board].some(c => GRAVEKEEPERS.has(c.code) && (!card || slot(c) !== slot(card)));
  }
  private reviveTargets() {
    return this.grave.filter(c => GRAVEKEEPERS.has(c.code) && level(c) === 4 && !(type(c) & FUSION));
  }
  private retain(c: Card) {
    if (field(c) && (isBoss(c) || c.code === C.necrovalley || c.code === C.hiddenTemples)) return disabled(c) ? 95 : 250;
    if (c.code === C.necrovalley) return this.valley() ? 65 : 158;
    if (c.location === HAND && this.hand.filter(x => x.code === c.code).length > 1) return 35;
    if (c.code === C.stele && !this.grave.filter(x => GRAVEKEEPERS.has(x.code) && !(type(x) & FUSION)).slice(1).length) return 32;
    if (c.code === C.redEyesFusion && this.has(this.board, C.dragoon)) return 33;
    if (c.code === C.redEyes || c.code === C.darkMagician) return this.has(this.board, C.dragoon) ? 33 : 70;
    if (c.code === C.recruiter && c.location === MZ && !this.m.searchLocked) return 20;
    if (c.code === C.wyvern && c.location === HAND) return 43;
    if (c.code === C.spiritualist || c.code === C.throne || c.code === C.imperialTomb ||
      c.code === C.commandant && !this.valleyAccess()) return 135;
    if (c.code === C.hiddenTemples || c.code === C.rite || c.code === C.royalTribute) return this.valleyAccess() ? 95 : 45;
    if (FLIPS.has(c.code) && !face(c)) return 100;
    if (c.location === MZ) return 55 + attack(c) / 85;
    return type(c) & TRAP || GENERIC_HANDTRAPS.has(c.code) ? 102 : 80;
  }

  private dragoonReady(copied = false) {
    const materials = [...this.hand, ...this.board, ...this.library];
    return this.has(this.extra, C.dragoon) && !this.has(this.board, C.dragoon) && this.canSpecial(C.dragoon, true) &&
      this.has(materials, C.darkMagician) && this.has(materials, C.redEyes) &&
      (copied ? this.has(this.library, C.redEyesFusion) && this.state.lp[0] > 2000 : this.m.ownSummons === 0);
  }
  private verteRoute() {
    return this.dragoonReady(true) && this.has(this.extra, C.verte) && this.verteBodies() >= 2;
  }
  private verteBodies() {
    const bodies = this.board.filter(c => face(c) && (type(c) & EFFECT) && !isBoss(c));
    const onlyTheseKeepers = this.keeperInteraction() &&
      !this.board.some(c => GRAVEKEEPERS.has(c.code) && face(c) && !bodies.includes(c));
    return bodies.length - Number(onlyTheseKeepers && bodies.some(c => GRAVEKEEPERS.has(c.code)));
  }
  private canDevelopVerte() {
    if (!this.dragoonReady(true) || !this.has(this.extra, C.verte)) return false;
    if (this.verteBodies() >= 2) return true;
    const normal = (this.p.choices ?? []).filter(o => o.label === L.normal).map(o => o.card && this.detail(o.card))
      .filter((c): c is Card => !!c && level(c) <= 4 && !!(type(c) & EFFECT) &&
        !GENERIC_HANDTRAPS.has(c.code) && !FLIPS.has(c.code));
    const throne = this.has(this.hand, C.throne) && !this.m.normalUsed;
    const reviver = normal.some(c => c.code === C.spiritualistReviver) ||
      throne && (this.has(this.hand, C.spiritualistReviver) || this.searchable(C.spiritualistReviver));
    const revival = reviver && this.room() && this.reviveTargets().length > 0;
    // Preserve a keeper for Tomb and a separate discard for Dragoon.
    const discard = this.hand.filter(c => ![C.redEyesFusion, C.necrovalley, C.imperialTomb].some(code => code === c.code));
    const canFund = discard.length >= (throne && !normal.some(c => c.code === C.spiritualistReviver) ? 2 : 1);
    return canFund && (normal.length > 0 && this.verteBodies() === 1 ||
      revival && (!this.keeperInteraction() || this.verteBodies() >= 1) ||
      throne && this.hand.filter(c => level(c) <= 4 && GRAVEKEEPERS.has(c.code) && !FLIPS.has(c.code)).length >= 2);
  }
  private extravaganceDraw() {
    const n = this.extra.length;
    if (n < 3 || !this.drawAvailable(1)) return 0;
    const instant = this.has(this.hand, C.instantFusion) && this.state.lp[0] > 1000;
    const critical: [number, number][] = [
      [C.supernatural, 140], [C.dragoon, 140],
      [C.thousandEyes, instant && this.instantValue(C.thousandEyes) > 0 ? 365 : 0],
      [C.millenniumEyes, instant && this.instantValue(C.millenniumEyes) > 0 ? 330 : 0],
    ];
    const value = (cut: number) => 105 * cut / 3 - critical.reduce((loss, [code, weight]) => {
      const copies = this.extra.filter(c => c.code === code).length;
      if (!copies || !weight) return loss;
      let probability = 1;
      for (let index = 0; index < copies; index++) probability *= Math.max(0, cut - index) / (n - index);
      const routeRisk = weight >= 300 ? probability * probability : 0;
      return loss + (probability + routeRisk) * weight + (probability >= 0.6 ? weight / 2 : 0);
    }, 0);
    const three = value(3), six = n >= 6 && this.drawAvailable(2) ? value(6) : -Infinity;
    return six > Math.max(0, three) ? 2 : three > 0 ? 1 : 0;
  }
  private drawAvailable(count: number) {
    return !this.m.drawLocked && (this.state.counts?.[0]?.[DECK] ?? this.library.length) >= count;
  }
  private royalTribute() {
    if (!this.valley() || this.foeHand() === 0) return BLOCK;
    const own = this.hand.filter(c => type(c) & MONSTER);
    const foe = this.foeHand() ?? (this.state.turn === 1 ? 5 : 3);
    const ownCost = own.reduce((sum, c) => sum + (this.retain(c) >= 100 ? 1.6 : 0.85), 0);
    if (ownCost >= foe * 0.65) return BLOCK;
    // Normal summons, grave recovery and fusion go first. If no such action is offered,
    // a spare monster can be traded against a sufficiently large opposing hand.
    return own.length === 0 ? 328 : 115;
  }

  private quintetMaterials(source: number, anchor?: Card) {
    const fieldSpellcasters = this.board.filter(c => race(c) === SPELLCASTER && c.code !== C.quintet);
    const banishableGrave = this.graveLocked() ? [] : this.grave.filter(c => race(c) === SPELLCASTER && c.code !== C.quintet);
    if (source === C.magicalized) return [...banishableGrave, ...fieldSpellcasters];
    const hand = this.hand.filter(c => race(c) === SPELLCASTER);
    if (source === C.multilayer) {
      return [...fieldSpellcasters, ...hand, ...this.extra.filter(c => race(c) === SPELLCASTER && c.code !== C.quintet)];
    }
    return anchor ? [anchor, ...fieldSpellcasters.filter(c => slot(c) !== slot(anchor)), ...hand] : [...fieldSpellcasters, ...hand];
  }
  private quintetReady(source: number, anchor?: Card) {
    if (!this.has(this.extra, C.quintet) || !this.canSpecial(C.quintet, true) || this.has(this.board, C.quintet)) return false;
    const pool = this.quintetMaterials(source, anchor).filter(c => !isBoss(c) || c.location === GY || c.location === EXTRA);
    const ordinary = new Set(pool.filter(c => c.location !== EXTRA).map(c => c.code));
    const needed = Math.max(0, 5 - ordinary.size);
    const extra = rank(pool.filter(c => c.location === EXTRA && !ordinary.has(c.code)), c => -attack(c))
      .filter((e, i, entries) => entries.findIndex(other => other.item.code === e.item.code) === i);
    return needed <= this.foes.length && needed <= extra.length &&
      extra.slice(0, needed).reduce((sum, e) => sum + attack(e.item), 0) < this.state.lp[0];
  }
  private quintetPayoff() {
    return this.enemies().length >= 2 || this.bestRemoval(this.enemies(), 'destroy', false) >= 55 ||
      this.ownTurn && this.state.turn > 1 && !this.m.battleLocked && !this.m.noDamage && this.state.lp[1] <= 4500;
  }

  private superPolyTargets() {
    return [...this.foes.filter(publicOpponentFusionMaterial), ...this.board.filter(c => face(c) &&
      c.code !== C.quintet && c.code !== C.arcaneCrown)];
  }

  private superPolyMaterials(code: number, group: readonly Card[]) {
    const [a, b] = group;
    if (!a || !b) return false;
    const sameAttribute = attribute(a) !== 0 && attribute(a) === attribute(b);
    const sameRace = race(a) !== 0 && race(a) === race(b);
    const pair = (first: (c: Card) => boolean, second: (c: Card) => boolean) =>
      first(a) && second(b) || first(b) && second(a);
    switch (code) {
      case C.garura: return sameAttribute && sameRace && a.code !== b.code;
      case C.mudragon: return sameAttribute && race(a) !== 0 && race(b) !== 0 && !sameRace;
      case C.starvingVenom: return group.every(c => attribute(c) === DARK && !(type(c) & TOKEN));
      case C.dragostapelia: return pair(c => !!(type(c) & FUSION), c => attribute(c) === DARK);
      case C.triphyoverutum: return group.length === 3 && group.every(c => attribute(c) === DARK);
      case C.arcaneCrown: return pair(c => race(c) === SPELLCASTER, c => race(c) === DRAGON);
      case C.ashenFusion: return group.every(c => race(c) === PYRO);
      case C.aerialEater: return sameAttribute && group.every(c => race(c) === FIEND);
      case C.crozoad: return pair(c => !!(type(c) & (FUSION | SYNCHRO | XYZ | LINK)), c => race(c) === SPELLCASTER);
      case C.darkMagicians: return pair(c => c.code === C.darkMagician || c.code === 38033121, c => race(c) === SPELLCASTER);
      case C.blueEyesTyrant: return pair(c => c.code === 89631139, c => race(c) === DRAGON);
      case C.lovingDefender: return group.some(c => [78371393, 4779091, 31764700, 90829280, 80312545].includes(c.code)) &&
        group.every(c => type(c) & EFFECT);
      case C.supernatural: return group.every(c => GRAVEKEEPERS.has(c.code));
      case C.dualAvatarMagus: return group.every(c => !(type(c) & EFFECT));
      default: return false;
    }
  }

  private superPolyScore(code?: number) {
    const pool = this.superPolyTargets();
    let best = BLOCK;
    const score = (group: Card[]) => group.reduce((sum, c) => sum +
      (c.controller === 1 ? 45 + Math.max(0, this.removal(c, 'send', false)) : -this.retain(c)), 0);
    for (const target of this.extra) {
      if (code !== undefined && code !== target.code || !this.canSpecial(target.code, true)) continue;
      const size = target.code === C.triphyoverutum ? 3 : 2;
      for (const [i, a] of pool.entries()) {
        for (const [j, b] of pool.entries()) {
          if (j <= i) continue;
          const groups = size === 2 ? [[a, b]] : pool.slice(j + 1).map(c => [a, b, c]);
          for (const group of groups) {
            if (group.some(c => c.controller === 1) && this.superPolyMaterials(target.code, group))
              best = Math.max(best, score(group) + (isBoss(target) ? 28 : 0));
          }
        }
      }
    }
    return best;
  }

  private taxScore(score: number, source: number, payoff = 0) {
    if (score <= 0 || this.m.drawLocked || this.isLethal()) return score;
    const draws = summonDrawCost(this.m.drawTaxes, source);
    if (!draws) return score;
    const established = this.keeperInteraction() || this.protectedValley() ||
      this.board.some(c => c.code === C.dragoon && this.live(c) && this.hand.length > 0);
    if (established && payoff < draws * 120) return BLOCK;
    return score - draws * (established ? 110 : 65);
  }

  private activation(c: Card, desc: number): number {
    const score = this.activationBase(c, desc);
    if (score <= 0 || !this.m.drawTaxes.size) return score;
    const i = effectIndex(c.code, desc);
    switch (c.code) {
      case C.spiritualistReviver: case C.rite: case C.chief: case C.wyvern:
        return this.taxScore(score, GY, this.endangered() ? 180 : 0);
      case C.spy: case C.nobleman: return this.taxScore(score, DECK);
      case C.redEyesFusion: case C.verte:
        return c.code === C.verte && i === 0 ? score : this.taxScore(score, EXTRA, this.hand.length > 1 ? 170 : 80);
      case C.spiritualist:
        return this.taxScore(score, EXTRA, !this.protectedValley() && this.activeValley() ? 160 : 0);
      case C.instantFusion: case C.superPoly: case C.magicalized: case C.multilayer:
        return this.taxScore(score, EXTRA, this.bestRemoval() >= 75 ? 170 : 0);
      case C.ancientFairy: return i === 0 ? this.taxScore(score, HAND) : score;
      case C.selene: return this.taxScore(score, this.graveLocked() ? HAND : GY);
      case C.gardenRose: case C.aerialEater: case C.triphyoverutum: case C.darkMagicians:
        return c.location === GY ? this.taxScore(score, GY) : score;
      case C.apophisSerpent: case C.apophisDeity: case C.apophisEmbodiment:
        return c.location === SZ ? this.taxScore(score, SZ, this.endangered() || this.apophisNegate() ? 170 : 0) : score;
      case C.templeOfKings: return i === 0 && c.location === SZ && face(c) ? this.taxScore(score, EXTRA) : score;
      default: return score;
    }
  }

  private calledRevivalTarget(): (PublicTarget & { code: number }) | undefined {
    const chains = this.frame.chains;
    let topEnemy = -1;
    for (let i = chains.length - 1; i >= 0; i--) {
      if (chains[i].owner === 1 && !chains[i].disabled && !chains[i].resolved) { topEnemy = i; break; }
    }
    if (topEnemy < 0) return undefined;
    return calledRevivalTargetInstance(
      candidate(C.called, SZ),
      { cards: this.cards.map(x => ({ ...x, type: type(x) })), chains: chains.slice(0, topEnemy + 1) },
    );
  }

  private activationBase(c: Card, desc: number): number {
    const code = c.code, i = effectIndex(code, desc), loc = c.location;
    const initial = loc === HAND || loc === SZ && !face(c);
    if (c.controller !== 0 || disabled(c) && field(c) && !initial) return BLOCK;
    if (loc === SZ && c.sequence < 5 && this.m.impermColumns.has(c.sequence)) return BLOCK;
    if (loc === HAND && (type(c) & 0x6) && !(type(c) & 0x80000) && this.m.impermColumns.size > 0 &&
      ![0, 1, 2, 3, 4].some(seq => !this.m.impermColumns.has(seq) && !this.backrow.some(x => x.sequence === seq)))
      return BLOCK;
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guarded === false) return BLOCK;
    const enemy = this.enemyChain(), threat = this.threat();
    const opponentSummon = this.m.pendingSummon?.controller === 1;
    const canSearch = !this.m.searchLocked;
    if (code !== C.zeus && this.frame.chains.some(link => link.owner === 0 && link.card === code && link.effect === Math.max(0, i)))
      return BLOCK;
    if (GENERIC_HANDTRAPS.has(code)) {
      if (code !== C.ash && code !== C.imperm && !guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END))
        return BLOCK;
      if (code === C.veiler) return enemy?.location === MZ && this.state.phase === MP1 && threat >= 60 ? 227 : BLOCK;
      if (code === GENERIC_CODES.belle) return enemy && threat && publicEffectMovesFromGrave(enemy) ? 231 : BLOCK;
      const draw = drawHandTrapScore(c, this.frame, {
        drawLocked: this.m.drawLocked, ownDrawTaxActive: false, opponentDrawTaxActive: this.m.drawTaxes.size > 0, canContinueWithoutSearch: false,
      });
      if (draw !== undefined) return draw > 0 ? draw : BLOCK;
      if (code === C.imperm && this.frame.chains.length && !enemy || code === C.ash && !threat) return BLOCK;
      const score = standardHandTrapScore(c, this.frame, {
        stopDraw: () => this.fusionPartner() || this.dragoonReady(), protectBoard: this.board.length > 0,
        preserveLightRoute: false, priorityFieldTargets: BOSSES, minimumFieldThreat: 60, minimumAshThreat: 60,
        breakingBoard: this.ownTurn,
      });
      return score && score > 0 ? score + 30 : BLOCK;
    }
    switch (code) {
      case C.extravagance: return this.state.phase === MP1 && this.extravaganceDraw() ? 435 : BLOCK;
      case C.garura: return loc === GY && this.drawAvailable(1) ? 235 : BLOCK;
      case C.duality:
        return canSearch && !this.m.ownSpecialSummons && !this.m.fusionOnly && !this.has(this.board, C.spiritualist) &&
          !(this.valleyAccess() && this.has(this.hand, C.spiritualist) && this.fusionPartner(candidate(C.spiritualist, EXTRA))) &&
          !(this.has(this.hand, C.redEyesFusion) && this.dragoonReady()) ? 365 : BLOCK;
      case C.upstart: return this.drawAvailable(1) && !this.isLethal() ? 366 : BLOCK;
      case C.commandant: case C.terraforming:
        return !this.activeValley() && !this.has(this.hand, C.necrovalley) && this.searchable(C.necrovalley) ? 381 : BLOCK;
      case C.necrovalley:
        if (this.activeValley() || this.frame.chains.some(e => e.owner === 0 && e.card === code)) return BLOCK;
        if (this.has(this.hand, C.magicalized) && this.quintetPayoff() && this.quintetReady(C.magicalized) &&
          new Set(this.quintetMaterials(C.magicalized).filter(x => x.location === MZ).map(x => x.code)).size < 5) return 245;
        return 378;
      case C.throne:
        if (this.bestThroneSummon() > 0) return 369;
        if (!canSearch || !this.library.some(x => GRAVEKEEPERS.has(x.code) && !this.has(this.hand, x.code))) return BLOCK;
        if (this.valleyAccess() && this.hand.filter(x => GRAVEKEEPERS.has(x.code) && level(x) <= 4 && !FLIPS.has(x.code)).length >= 2 &&
          (this.has(this.hand, C.spiritualist) || this.canDevelopVerte())) return 130;
        return 369;
      case C.spiritualist:
        if (!this.valley()) return BLOCK;
        if (this.quintetPayoff() && this.quintetReady(code, c)) return 345;
        return this.canSpecial(C.supernatural, true) && this.has(this.extra, C.supernatural) && this.fusionPartner(c) ? 344 : BLOCK;
      case C.supernatural:
        return canSearch && this.library.some(x => GRAVEKEEPERS.has(x.code) || VALLEY_CARDS.has(x.code)) ? 317 : BLOCK;
      case C.spiritualistReviver:
        return this.room() && this.reviveTargets().some(x => this.canSpecial(x.code)) ? 332 : BLOCK;
      case C.spy: case C.nobleman:
        return this.room() && this.library.some(x => GRAVEKEEPERS.has(x.code) && this.canSpecial(x.code) &&
          (code === C.spy ? attack(x) <= 1500 : x.code !== C.nobleman)) ? 326 : BLOCK;
      case C.guard: return this.bestRemoval(this.foes, 'return') > 0 ? 288 : BLOCK;
      case C.descendant:
        return this.board.some(x => GRAVEKEEPERS.has(x.code) && face(x) && slot(x) !== slot(c) && !isBoss(x)) &&
          this.bestRemoval() >= 45 ? 321 : BLOCK;
      case C.recruiter:
        return canSearch && this.library.some(x => GRAVEKEEPERS.has(x.code) && (x.defense ?? 0) <= 1500) ? 314 : BLOCK;
      case C.stele:
        return this.grave.filter(x => GRAVEKEEPERS.has(x.code) && !(type(x) & FUSION)).length >= 2 ? 346 : BLOCK;
      case C.rite:
        return this.room() && this.grave.some(x => GRAVEKEEPERS.has(x.code) && this.canSpecial(x.code)) &&
          (this.ownTurn || this.endangered() || !this.board.length || this.state.phase === END) ? 293 : BLOCK;
      case C.temple:
        if (loc === GY || i === 1) return this.backroom() > 0 && this.library.some(x => VALLEY_CARDS.has(x.code) && x.code !== code) ? 304 : BLOCK;
        if (!this.backrow.some(x => x.sequence === 5) && (this.has(this.grave, C.necrovalley) || this.has(this.hand, C.necrovalley)))
          return 355;
        return initial && !this.backrow.some(x => x.code === code && face(x)) &&
          (this.valley() && this.keeper() || this.state.phase === END || this.endangered()) ? 172 : BLOCK;
      case C.imperialTomb:
        return this.valley() && this.keeper() && (threat >= 57 || this.endangered()) ? 385 : BLOCK;
      case C.hiddenTemples:
        return this.valley() && this.keeper() && !this.templeLock() ? 105 : BLOCK;
      case C.royalTribute: return this.royalTribute();
      case C.insight:
        return this.searchable(C.redEyesFusion) && !this.has(this.hand, C.redEyesFusion) && !this.has(this.board, C.dragoon) &&
          !(this.verteRoute() && this.library.filter(x => x.code === C.redEyesFusion).length === 1) &&
          (this.has(this.library, C.wyvern) || this.hand.filter(x => x.code === C.redEyes).length +
            this.library.filter(x => x.code === C.redEyes).length > 1) &&
          (this.dragoonReady() || this.dragoonReady(true)) ? 362 : BLOCK;
      case C.redEyesFusion: {
        const keeperLine = this.valleyAccess() && (
          this.keeperInteraction() || this.has(this.extra, C.supernatural) &&
          [...this.hand, ...this.board].some(x => x.code === C.spiritualist && this.fusionPartner(x)) ||
          this.has(this.hand, C.imperialTomb) && this.hand.some(x => GRAVEKEEPERS.has(x.code) && level(x) <= 4));
        return this.dragoonReady() && !this.canDevelopVerte() &&
          !(keeperLine && (this.hand.length <= 2 || !this.m.drawLocked && summonDrawCost(this.m.drawTaxes, EXTRA) > 0))
          ? (keeperLine ? 190 : 359) : BLOCK;
      }
      case C.verte:
        if (i === 0) return this.has(this.hand, C.superPoly) && this.bestRemoval(this.foes) > 85 ? 100 : BLOCK;
        return this.dragoonReady(true) ? 337 : BLOCK;
      case C.dragoon:
        if (i === 1 || i < 0 && enemy) return this.hand.length && (threat >= 70 || this.endangered()) ? 365 : BLOCK;
        return this.bestRemoval(this.foes, 'destroy', false) >= 30 ? 341 : BLOCK;
      case C.wyvern:
        return loc === GY && !this.graveLocked() && !this.m.normalUsed && this.room() &&
          this.grave.some(x => x.code === C.redEyes && this.canSpecial(x.code)) ? 188 : BLOCK;
      case C.magicalized: case C.multilayer:
        return this.quintetPayoff() && this.quintetReady(code) ? 397 : BLOCK;
      case C.ancientFairy:
        if (i === 1) {
          const enemyField = this.foeBackrow.filter(x => x.sequence === 5 && face(x));
          if (this.backrow.some(x => x.sequence === 5 && x.code === C.necrovalley) && !this.protectedValley())
            return this.has(this.hand, C.magicalized) && this.has(this.extra, C.quintet) && this.quintetPayoff() &&
              new Set([...this.grave, ...this.board].filter(x => race(x) === SPELLCASTER).map(x => x.code)).size >= 5 ? 357 : BLOCK;
          return enemyField.length || this.backrow.some(x => x.sequence === 5) && this.searchable(C.necrovalley) ? 350 : BLOCK;
        }
        return i === 0 && !this.isLethal() && (!this.ownTurn || this.state.turn === 1 || !this.safeBoardAttack()) &&
          this.room() && this.hand.some(x => type(x) & MONSTER && level(x) <= 4 && this.canSpecial(x.code) && !GENERIC_HANDTRAPS.has(x.code)) ? 300 : BLOCK;
      case C.gardenRose:
        if (i === 1) return this.synchroFollowup(c) ? 302 : BLOCK;
        return this.foeBackrow.some(x => x.sequence === 5 && face(x) && x.code !== C.necrovalley && this.removal(x) > 0) ? 291 : BLOCK;
      case C.blackRose: return this.wipeWorth(true, 'destroy', [c]) ? 341 : BLOCK;
      case C.moonlightRose:
        return this.bestRemoval(this.foes.filter(x => face(x) && level(x) >= 5), 'return') > 0 ? 299 : BLOCK;
      case C.mindCastler:
        return this.bestRemoval(this.foes.filter(face), 'return') >= 65 && (i !== 1 || this.board.some(face)) ? 282 : BLOCK;
      case C.quintet: return this.bestRemoval(this.enemies(), 'destroy', false) > 0 ? 382 : BLOCK;
      case C.instantFusion:
        return this.state.lp[0] > 1000 && this.extra.some(x => this.canSpecial(x.code, true) && this.instantValue(x.code) > 0) ?
          (this.bestRemoval(this.foes.filter(face), 'return') > 0 ? 352 : 347) : BLOCK;
      case C.superPoly:
        return this.hand.some(x => slot(x) !== slot(c) && this.retain(x) < 150) && this.superPolyScore() >= 70 ? 348 : BLOCK;
      case C.thousandEyes:
        return this.bestRemoval(this.foes, 'return') > 0 && this.backroom() > 0 ? 330 : BLOCK;
      case C.millenniumEyes:
        return enemy && threat >= 60 && (enemy.location === MZ || !this.graveLocked(1)) &&
          [...this.foes, ...(!this.graveLocked(1) ? this.foeGrave : [])].some(x => x.code === enemy.card) ? 372 : BLOCK;
      case C.dragostapelia:
        return enemy?.location === MZ && threat >= 60 || this.ownTurn && this.bestRemoval(this.foes.filter(face)) >= 75 ? 279 : BLOCK;
      case C.triphyoverutum: return loc === GY ? !this.graveLocked() && this.canSpecial(code) && this.room() ? 185 : BLOCK :
        opponentSummon ? 374 : BLOCK;
      case C.crozoad: return !this.ownTurn && this.battle && this.foes.some(x => attack(x) > 0) ? 287 : BLOCK;
      case C.starvingVenom: return loc === GY ? this.bestRemoval(this.foes, 'destroy', false) > 0 ? 275 : BLOCK :
        this.foes.some(x => face(x) && attack(x) > 0) ? 267 : BLOCK;
      case C.arcaneCrown: return this.foes.some(x => this.removal(x, 'banish') >= 70 &&
        !this.board.some(y => this.live(y) && (isBoss(y) || attack(y) >= 2000) && race(x) === race(y))) ? 309 : BLOCK;
      case C.ashenFusion: return loc === MZ && (!this.graveLocked() && this.has(this.grave, C.necrovalley) || this.foes.some(x => race(x) === PYRO)) ? 261 : BLOCK;
      case C.darkMagicians: return loc === GY ? this.canSpecial(C.darkMagician) && this.room() ? 251 : BLOCK : this.drawAvailable(1) ? 289 : BLOCK;
      case C.blueEyesTyrant:
        return this.backroom() > 0 && !this.graveLocked() && this.grave.some(x => type(x) & TRAP) ? 261 : BLOCK;
      case C.lovingDefender: case C.curse: return 340;
      case C.dualAvatarMagus: return this.canSpecial(C.apophisSerpent) && this.room() &&
        this.cards.some(x => x.controller === 0 && (x.location === BANISHED && face(x) || !this.graveLocked() && x.location === GY) &&
          (type(x) & MONSTER) && !(type(x) & EFFECT)) ? 223 : BLOCK;
      case C.apophisSerpent: case C.apophisDeity: case C.apophisEmbodiment:
        if (loc === GY) return code === C.apophisSerpent && this.searchable(C.apophisEmbodiment) ? 286 : BLOCK;
        return this.room() && this.canSpecial(code) && (this.ownTurn || this.state.phase === END || this.endangered() ||
          this.battle && !this.board.length || code === C.apophisDeity && this.apophisNegate()) ? 290 : BLOCK;
      case C.divineSerpent:
        return i === 0 ? !this.graveLocked() && this.backroom() > 0 && this.grave.some(x => APOPHIS.has(x.code)) ? 301 : BLOCK :
          this.bestRemoval() >= 30 ? 316 : BLOCK;
      case C.manWithMark:
        return this.library.some(x => [C.templeOfKings, C.apophisSerpent, C.anubisJudgment].some(id => id === x.code)) ? 322 : BLOCK;
      case C.templeOfKings:
        return initial && !this.backrow.some(x => x.code === code && face(x)) ? 310 :
          i === 1 && this.backrow.some(x => !face(x) && type(x) & TRAP) ? 300 :
          i === 0 && this.has(this.board, C.serket) && this.canSpecial(C.divineSerpent) ? 271 : BLOCK;
      case C.verdict:
        return loc === HAND ? this.searchable(C.manWithMark) && !this.has(this.hand, C.manWithMark) ? 330 : BLOCK :
          this.bestRemoval() > 0 ? 302 : BLOCK;
      case C.anubisJudgment: case C.anubisCurse:
        return threat >= 60 && (code === C.anubisJudgment || this.endangered() && this.hand.length > 0) ? 366 : BLOCK;
      case C.serket: return this.searchable(C.templeOfKings) || this.battle && this.foes.length > 0 ? 269 : BLOCK;
      case C.metaverse:
        return this.searchable(C.necrovalley) && !this.activeValley() &&
          (!this.has(this.hand, C.necrovalley) || !this.ownTurn) ? 345 : BLOCK;
      case C.solemnJudgment: case C.solemnStrike: {
        if (opponentSummon && this.m.pendingSummon) {
          if (code === C.solemnStrike) return this.m.pendingSummon.special ? 356 : BLOCK;
          const pending = this.m.pendingSummon;
          const baseMon = this.cards.find(x => x.controller === 1 && x.location === MZ && x.code === pending.code) ??
            this.cards.find(x => x.controller === 1 && x.code === pending.code);
          const mon = baseMon
            ? { ...baseMon, location: MZ, position: ATTACK }
            : printed({ code: pending.code, controller: 1, location: MZ, sequence: 0, position: ATTACK });
          const score = Math.max(
            this.removal(mon, 'destroy', false),
            publicNegationTargetValue(mon, this.frame),
            (type(mon) & (FUSION | SYNCHRO | XYZ | LINK)) ? 85 : 0,
            attack(mon) >= 2400 ? 85 : attack(mon) >= 1800 ? 60 : 0,
          );
          const halfLp = Math.ceil(this.state.lp[0] / 2);
          const threshold = halfLp >= 3000 ? (pending.special ? 60 : 75) : (pending.special ? 50 : 60);
          return score >= threshold || (!this.board.length && attack(mon) >= this.state.lp[0]) ? 356 : BLOCK;
        }
        return threat >= 82 || this.endangered() ? 356 : BLOCK;
      }
      case C.called:
        return !this.graveLocked(1) && (!!this.calledRevivalTarget() || enemy && threat >= 60 &&
          (calledEffectTarget(c, this.frame) || this.has(this.foeGrave, enemy.card))) ? 377 : BLOCK;
      case C.torrential: return this.wipeWorth(false) ? 355 : BLOCK;
      case C.crackdown: case C.bookOfMoon:
        return this.foes.some(x => face(x) && (code === C.crackdown || !(type(x) & LINK)) &&
          (this.removeNow(x, 'return') >= 65 || !this.ownTurn && this.battle && this.removal(x, 'return') >= 45)) ? 297 : BLOCK;
      case C.mst: case C.cosmic:
        return this.foeBackrow.some(x => this.removal(x, code === C.cosmic ? 'banish' : 'destroy') >= 40 &&
          (this.ownTurn && !enemy || this.removeNow(x) >= 60)) ? 310 : BLOCK;
      case C.rivalry:
        return this.board.filter(face).every(x => race(x) === SPELLCASTER) &&
          !this.verteRoute() && (this.foes.filter(face).some(x => race(x) !== SPELLCASTER) || this.state.phase === END) ? 260 : BLOCK;
      case C.antiSpell:
        return !this.ownTurn && this.state.phase < MP1 && (this.valley() || !this.valleyAccess()) &&
          ![C.redEyesFusion, C.magicalized, C.multilayer].some(id => this.has(this.hand, id)) ? 270 : BLOCK;
      case C.skillDrain: {
        if (this.state.lp[0] <= 1000) return BLOCK;
        const foeEffects = this.foes.filter(x => this.live(x) && (type(x) & EFFECT));
        if (!foeEffects.length) return BLOCK;
        const ownEffects = this.board.filter(x => this.live(x) && (type(x) & EFFECT));
        const ownLoss = ownEffects.reduce((sum, x) => {
          if (x.code === C.dragoon) return sum + 140 + (this.hand.length > 0 ? 50 : 0);
          if (x.code === C.supernatural) return sum + (this.activeValley() ? 145 : 95);
          if (isBoss(x)) return sum + 105;
          if (GRAVEKEEPERS.has(x.code)) return sum + 45;
          return sum + 25;
        }, 0);
        const foeGain = foeEffects.reduce((sum, x) =>
          sum + Math.max(35, publicNegationTargetValue(x, this.frame)), 0) +
          (enemy?.location === MZ && threat >= 60 ? Math.min(80, threat) : 0);
        const net = foeGain - ownLoss;
        return (threat >= 60 || this.battle) && (ownLoss === 0
          ? foeEffects.length > 0
          : net >= 60 && foeEffects.length >= ownEffects.length) ? 261 : BLOCK;
      }
      case C.swords: return this.foes.length > 0 && !this.safeBoardAttack() ? 154 : BLOCK;
      case C.lightningStorm:
        return this.foeBackrow.length || this.foes.some(x => face(x) && (x.position ?? 0) & ATTACK) ? 413 : BLOCK;
      case C.duster: return this.foeBackrow.length ? 411 : BLOCK;
      case C.darkRuler: return this.foes.filter(x => this.live(x) && type(x) & EFFECT).length >= 2 ? 410 : BLOCK;
      case C.evenly: return this.enemies().length >= this.board.length + this.backrow.length + 2 ? 347 : BLOCK;
      case C.zeus:
        return zeusReload(desc) ? 260 : zeusWipe(c, this.frame.chains, this.wipeWorth(true, 'send', [c])) ? 370 : BLOCK;
      case C.phoenix: return this.hand.length && this.bestRemoval(this.foeBackrow) > 0 ? 307 : BLOCK;
      case C.unicorn: return this.hand.length && this.bestRemoval(this.enemies(), 'return') > 0 ? 308 : BLOCK;
      case C.dayBreaker: return i === 3 ? this.bestRemoval() > 0 ? 303 : BLOCK : 280;
      case C.grampulse: return i === 1 ? 277 : this.bestRemoval(this.foeBackrow) > 0 ? 303 : BLOCK;
      case C.trapeze: return this.battle && !this.ownTurn && this.foes.some(x => face(x) && attack(x) > 0) ? BLOCK :
        loc === GY && this.room() && this.canSpecial(C.trapeze) || this.ownTurn && this.state.turn > 1 && this.m.attacks.size > 0 ? 262 : BLOCK;
      case C.selene: return this.room() && [...this.hand, ...(!this.graveLocked() ? this.grave : [])]
        .some(x => race(x) === SPELLCASTER && this.canSpecial(x.code) && !GENERIC_HANDTRAPS.has(x.code)) ? 273 : BLOCK;
      case C.aerialEater: return loc === GY ? !this.graveLocked() && this.room() && this.canSpecial(code) ? 181 : BLOCK :
        this.library.some(x => race(x) === FIEND) ? 225 : BLOCK;
      case C.chief: return this.room() && this.grave.some(x => GRAVEKEEPERS.has(x.code) && this.canSpecial(x.code)) ? 285 : BLOCK;
      case C.ambusher: return (loc === GY ? this.grave.some(x => VALLEY_CARDS.has(x.code)) : this.foeGrave.length > 0) ? 247 : BLOCK;
      case C.assailant: return this.valley() && this.battle && this.foes.some(x => face(x) && !(type(x) & LINK)) ? 240 : BLOCK;
      case C.watcher: return threat >= 60 ? 299 : BLOCK;
      case C.cannonholder:
        return this.state.lp[1] <= 700 && this.board.some(x => GRAVEKEEPERS.has(x.code) && x.code !== code && !isBoss(x)) ? 380 : BLOCK;
      case C.oracle: return loc === MZ && (i === 6 || !desc) ? 270 : BLOCK;
      case C.shaman: return BLOCK; // Continuous effects have no activation prompt.
      case C.highPriest: return 270;
      case C.gravekeeperTrap: return i === 1 ? canSearch && this.hand.some(x => this.retain(x) < 100) ? 272 : BLOCK :
        i === 2 ? 210 : initial ? 160 : BLOCK;
      default: return guarded === true ? 185 : BLOCK;
    }
  }

  private protectedValley() {
    return this.board.some(x => x.code === C.supernatural && this.live(x));
  }

  private apophisNegate() {
    return this.backrow.some(x => face(x) && (type(x) & (TRAP | CONTINUOUS)) === (TRAP | CONTINUOUS)) &&
      this.enemies().some(x => publicNegationTargetValue(x, this.frame) > 40);
  }

  private instantValue(code: number) {
    if (code === C.thousandEyes) return this.bestRemoval(this.foes, 'return') >= 50 && this.backroom() > 0 ? 200 : BLOCK;
    // Millennium-Eyes protects our combo for this turn. It is destroyed in the End Phase.
    if (code === C.millenniumEyes) return this.ownTurn && this.valleyAccess() &&
      [...this.hand, ...this.board].some(c => c.code === C.spiritualist && this.fusionPartner(c)) ? 150 : BLOCK;
    if (code === C.mudragon) return this.ownTurn && this.has(this.hand, C.redEyesFusion) && this.has(this.extra, C.verte) &&
      this.board.some(x => face(x) && type(x) & EFFECT) ? 120 : BLOCK;
    return BLOCK;
  }

  private synchroFollowup(c: Card) {
    const partner = rank(this.board.filter(x => slot(x) !== slot(c) && face(x) && !(type(x) & TUNER) && level(x) === 2),
      x => -this.retain(x))[0]?.item;
    return !!partner && (this.has(this.extra, C.blackRose) && this.wipeWorth(true, 'destroy', [c, partner]) ||
      this.has(this.extra, C.moonlightRose) && this.foes.some(x => level(x) >= 5 && this.removal(x, 'return') > 0));
  }

  private normal(c: Card, extraNormal = false) {
    if (this.m.fusionOnly) return BLOCK;
    const tribute = (c.code === C.oracle || c.code === C.shaman || c.code === C.highPriest || c.code === C.chief) &&
      this.board.some(x => GRAVEKEEPERS.has(x.code) && !isBoss(x) && face(x)) &&
      (c.code === C.oracle && this.foes.length > 0 || c.code === C.chief && this.reviveTargets().length > 0 ||
        c.code === C.highPriest && this.grave.filter(x => GRAVEKEEPERS.has(x.code)).length >= 4 ||
        c.code === C.shaman && (this.valley() || this.foeGrave.some(x => !GRAVEKEEPERS.has(x.code) && !!(type(x) & EFFECT))));
    const guard = guardNormalSummon(c.code, level(c), tribute);
    if (guard !== undefined) return guard;
    if (this.dragoonReady() && this.has(this.hand, C.redEyesFusion) && !this.canDevelopVerte() && !extraNormal) return BLOCK;
    if (tribute) return 177;
    const code = c.code;
    if (code === C.spiritualist) return this.valleyAccess() && this.fusionPartner(c) ? 335 : 163;
    if (code === C.spiritualistReviver) return this.reviveTargets().length && this.canSpecial(C.spiritualist) ? 336 : 139;
    if (code === C.descendant) return this.board.some(x => GRAVEKEEPERS.has(x.code) && face(x) && !isBoss(x)) &&
      this.bestRemoval() >= 45 ? 326 : 156;
    if (code === C.manWithMark) return this.searchable(C.templeOfKings) || this.searchable(C.apophisSerpent) || this.searchable(C.anubisJudgment) ? 332 : 164;
    if (code === C.commandant && !this.valleyAccess() && this.searchable(C.necrovalley)) return BLOCK;
    if (FLIPS.has(code)) return this.valley() && this.has(this.hand, C.hiddenTemples) && !this.keeper() &&
      !this.has(this.hand, C.spiritualist) && (this.state.turn === 1 || !this.foes.length) ? 163 : BLOCK;
    if (code === C.nobleman) return this.state.turn > 1 && this.foes.length === 0 ? 150 : BLOCK;
    if (code === C.wyvern) return this.m.ownSummons && this.dragoonReady(true) && this.board.some(x => face(x) && type(x) & EFFECT) ? 191 : 110;
    if (GRAVEKEEPERS.has(code)) {
      if (this.m.normalUsed && !extraNormal && this.has(this.hand, C.throne)) return 180;
      return this.valley() ? 192 + attack(c) / 100 : 153 + attack(c) / 100;
    }
    return BLOCK;
  }

  private bestThroneSummon() {
    if (this.m.fusionOnly) return BLOCK;
    const normalStillOffered = this.p.opcode === 11 && this.p.choices?.some(o => o.label === L.normal && o.card &&
      GRAVEKEEPERS.has(o.card.code) && this.normal(this.detail(o.card)) > 0);
    if (normalStillOffered && !this.m.normalUsed) return BLOCK;
    return Math.max(BLOCK, ...this.hand.filter(c => GRAVEKEEPERS.has(c.code)).map(c => this.normal(c, true)));
  }

  private xyzStack(c: Card, viaTrapeze = false) {
    return (c.overlays?.length ?? 0) + (viaTrapeze ? 2 : 1);
  }
  private zeusBases(viaTrapeze = false) {
    return this.board.filter(c => face(c) && (type(c) & XYZ) &&
      (!viaTrapeze || c.code === C.grampulse || level(c) > 0 && level(c) <= 3));
  }

  private special(c: Card) {
    return this.taxScore(this.specialBase(c), c.location,
      c.code === C.zeus || c.code === C.blackRose ? 190 : 0);
  }

  private specialBase(c: Card) {
    const code = c.code;
    const extra = c.location === EXTRA || !!(type(c) & (FUSION | SYNCHRO | XYZ | LINK));
    if (!this.canSpecial(code, extra)) return BLOCK;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    const spare = this.board.filter(x => face(x) && !isBoss(x));
    const surplus = spare.length >= 2 && (!this.keeperInteraction() || spare.length >= 3 ||
      this.board.some(x => !spare.includes(x) && GRAVEKEEPERS.has(x.code) && face(x)));
    switch (code) {
      case C.verte: return this.verteRoute() ? 333 : BLOCK;
      case C.divineSerpent: return spare.filter(x => APOPHIS.has(x.code)).length >= 2 &&
        (!this.graveLocked() || this.bestRemoval() >= 70) ? 312 : BLOCK;
      case C.verdict: return !this.graveLocked() && this.room() &&
        new Set(this.grave.filter(x => x.code === C.templeOfKings || type(x) & TRAP).map(x => x.code)).size >= 3 ? 290 : BLOCK;
      case C.serket: return this.backrow.some(x => x.code === C.templeOfKings && face(x)) ? 277 : BLOCK;
      case C.ancientFairy: {
        const canSwap = this.foeBackrow.some(x => x.sequence === 5) || this.has(this.hand, C.magicalized) && this.valley();
        const canExtend = this.hand.some(x => level(x) <= 4 && GRAVEKEEPERS.has(x.code)) && !this.safeBoardAttack();
        return surplus && (canSwap || canExtend) ? 297 : BLOCK;
      }
      case C.blackRose: return this.wipeWorth(true) ? 325 : BLOCK;
      case C.moonlightRose: return surplus && this.bestRemoval(this.foes.filter(x => face(x) && level(x) >= 5), 'return') >= 45 ? 324 : BLOCK;
      case C.gardenRose: return surplus && (this.foeBackrow.some(x => x.sequence === 5 && x.code !== C.necrovalley) ||
        this.board.some(x => face(x) && !(type(x) & TUNER) && level(x) === 2) && this.foes.length > 0) ? 282 : BLOCK;
      case C.mindCastler: return surplus && this.bestRemoval(this.foes.filter(face), 'return') >= 70 ? 320 : BLOCK;
      case C.zeus: {
        const clears = Math.max(0, ...this.zeusBases().filter(x => this.wipeWorth(true, 'send', [x]))
          .map(x => Math.floor(this.xyzStack(x) / 2)));
        return this.state.phase === MP2 && clears ? 310 + clears * 14 : BLOCK;
      }
      case C.phoenix: return surplus && this.hand.length && this.bestRemoval(this.foeBackrow) >= 45 ? 323 : BLOCK;
      case C.unicorn: return surplus && this.hand.length && this.bestRemoval(this.enemies(), 'return') >= 75 ? 308 : BLOCK;
      case C.grampulse: return surplus && this.bestRemoval(this.foeBackrow) >= 45 ? 319 : BLOCK;
      case C.crozoad: return surplus && this.enemies().length > 0 && !this.safeBoardAttack() ? 222 : BLOCK;
      case C.dayBreaker: return surplus && this.state.turn > 1 && this.bestRemoval() >= 75 &&
        this.hand.some(x => this.canSpecial(x.code) && race(x) === SPELLCASTER) ? 188 : BLOCK;
      case C.selene: return surplus && this.state.turn > 1 && this.room() && this.foes.length &&
        [...this.hand, ...(!this.graveLocked() ? this.grave : [])].some(x => x.code === C.spiritualist || x.code === C.descendant) ? 175 : BLOCK;
      case C.clara:
        return this.state.phase === MP2 && spare.some(x => x.code === C.recruiter) && !this.keeperInteraction() &&
          this.m.used.has(`${C.recruiter}:-1:${GY}`) === false ? 155 : BLOCK;
      case C.trapeze: {
        const bases = this.zeusBases(true);
        if (this.state.phase === MP2 && bases.length && this.has(this.extra, C.zeus) &&
          this.zeusBases().some(x => this.m.attacks.has(slot(x))) && bases.some(x => this.wipeWorth(true, 'send', [x]))) {
          const clears = (via: boolean) => Math.max(0, ...(via ? bases : this.zeusBases())
            .map(x => Math.floor(this.xyzStack(x, via) / 2)));
          if (clears(true) > clears(false)) return 355;
        }
        return surplus && this.state.turn > 1 && this.foes.length > 0 && !this.safeBoardAttack() ? 125 : BLOCK;
      }
      case C.weeWitch:
        return surplus && this.state.turn > 1 && this.foes.length > 0 && !this.safeBoardAttack() ? 125 : BLOCK;
      default: return BLOCK;
    }
  }

  private keeperInteraction() {
    return this.valley() && this.keeper() &&
      (this.has(this.backrow, C.imperialTomb) || this.has(this.hand, C.imperialTomb) || this.templeLock());
  }

  private setMonster(c: Card) {
    if (guardNormalSummon(c.code, level(c)) !== undefined || !GRAVEKEEPERS.has(c.code) ||
      this.dragoonReady() && this.has(this.hand, C.redEyesFusion)) return BLOCK;
    if (c.code === C.spy && this.library.some(x => GRAVEKEEPERS.has(x.code) && attack(x) <= 1500)) return 220;
    if (c.code === C.guard && this.foes.length) return 214;
    if (c.code === C.nobleman || c.code === C.recruiter || c.code === C.guard || c.code === C.ambusher)
      return this.board.length ? 129 : 179;
    return BLOCK;
  }

  private setSpell(c: Card) {
    if (!(type(c) & TRAP) && !(type(c) & 0x10000)) return BLOCK;
    if (!this.backroom() || this.backrow.some(x => x.code === c.code && x.sequence < 5) && c.code !== C.solemnStrike) return BLOCK;
    if (this.hand.length === 1 && this.board.some(x => x.code === C.dragoon && this.live(x))) return BLOCK;
    if (c.code === C.called && this.graveLocked(1)) return BLOCK;
    if (c.code === C.superPoly && !this.hand.some(x => slot(x) !== slot(c))) return BLOCK;
    if (c.code === C.imperialTomb) return this.valleyAccess() || this.has(this.grave, C.necrovalley) ? 174 : 104;
    if (APOPHIS.has(c.code) || c.code === C.anubisJudgment || c.code === C.solemnStrike || c.code === C.imperm) return 161;
    return 125;
  }

  private reflects(c: Card) { return face(c) && !disabled(c) && REFLECTORS.has(c.code); }
  private battleValue(attacker: Card, target: Card) {
    if (this.reflects(target)) return BLOCK;
    const value = publicBattleAttackValue(attacker, target, { cards: this.cards });
    // Equal ATK is usually a bad trade for a control piece.
    if (face(target) && (target.position ?? 0) & ATTACK && attack(attacker) === attack(target) &&
      (isBoss(attacker) || this.removal(target) < this.retain(attacker))) return BLOCK;
    return value;
  }
  private battleTargets(pool: readonly Card[] = this.foes) {
    const forced = this.foeBackrow.some(c => c.code === 65261141 && this.live(c)) &&
      this.foes.some(c => face(c) && YUBEL.has(c.code));
    return forced ? pool.filter(c => face(c) && YUBEL.has(c.code)) : pool;
  }
  private safeBattle(c: Card, foes = this.battleTargets(), direct = !!c.direct) {
    direct &&= foes === this.foes;
    if (this.m.battleLocked || !canSafelyAttackTarget(c, foes, x => x, direct)) return false;
    return direct || !foes.length || foes.some(x => this.battleValue(c, x) > 0);
  }
  private safeBoardAttack() {
    return this.board.some(c => face(c) && ((c.position ?? 0) & ATTACK) && this.safeBattle(c));
  }
  private isLethal() {
    if (!this.ownTurn || this.state.turn === 1 || this.m.battleLocked || this.m.noDamage) return false;
    const attackers = this.board.filter(c => face(c) && ((c.position ?? 0) & ATTACK) && !this.m.attacks.has(slot(c)));
    const targets = this.battleTargets();
    if (targets !== this.foes || targets.some(c => !face(c)) || attackers.length < targets.length) return false;
    let states = new Map<number, number>([[0, 0]]);
    for (const target of targets) {
      const next = new Map<number, number>();
      const defending = !!((target.position ?? 0) & (DEFENSE | 8));
      const stat = defending ? target.defense ?? 0 : attack(target);
      for (const [spent, total] of states) {
        for (const [index, attacker] of attackers.entries()) {
          if (spent & (1 << index) || this.battleValue(attacker, target) <= 0 || attack(attacker) <= stat) continue;
          const pierces = !disabled(attacker) && (attacker.code === C.spearSoldier || attacker.code === C.trapeze);
          const damage = total + (!defending || pierces ? attack(attacker) - stat : 0) - attack(attacker);
          const mask = spent | (1 << index);
          if (damage > (next.get(mask) ?? -Infinity)) next.set(mask, damage);
        }
      }
      states = next;
    }
    return attackers.reduce((damage, card) => damage + attack(card), 0) + Math.max(...states.values()) >= this.state.lp[1];
  }
  private battleLoss(c: Card, target: Card) {
    if (this.reflects(target)) return 10000 + attack(c);
    const defending = !!((target.position ?? 0) & (DEFENSE | 8));
    const power = target.code ? defending ? target.defense ?? 0 : attack(target) : 1850;
    return Math.max(0, power - attack(c)) + (defending || power < attack(c) ? 0 : this.retain(c) * 5);
  }
  private bestPosition(c: Card) {
    if (type(c) & LINK) return ATTACK;
    if (c.code === C.spy || c.code === C.guard) return 8;
    if (c.code === C.millenniumEyes || c.code === C.thousandEyes || c.code === C.gardenRose) return DEFENSE;
    const canAttack = this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 && this.safeBattle(c);
    return publicBattlePosition(c, this.cards, canAttack);
  }

  private command() {
    const options = this.p.choices ?? [];
    if (!options.length || options.some(o => !labels.has(o.label) || !Number.isInteger(o.value) ||
      cardCommands.has(o.label) && (!o.card || o.card.controller !== 0))) this.fail('invalid native commands');
    const order = rank(options, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      switch (o.label) {
        case L.pass: case L.end: return 0;
        case L.main2: return 2;
        case L.battle: return this.state.turn > 1 && !this.m.battleLocked &&
          (this.safeBoardAttack() || this.has(this.hand, C.evenly) && this.enemies().length >= this.board.length + this.backrow.length + 2) ?
          this.isLethal() ? 340 : 74 : BLOCK;
        case L.activate: case L.chain: return c ? this.activation(c, description(o)) : BLOCK;
        case L.normal: return c ? this.normal(c) : BLOCK;
        case L.special: return c ? this.special(c) : BLOCK;
        case L.setMonster: return c ? this.setMonster(c) : BLOCK;
        case L.setSpell: return c ? this.setSpell(c) : BLOCK;
        case L.repos:
          if (!c) return BLOCK;
          if (!face(c)) return FLIPS.has(c.code) && (c.code !== C.guard || this.foes.length > 0) ? 230 : BLOCK;
          return c.position === DEFENSE && this.bestPosition(c) === ATTACK ? 98 : BLOCK;
        case L.attack:
          return c && this.safeBattle(c) ? 140 + (c.direct && this.battleTargets() === this.foes || !this.foes.length ? attack(c) / 30 :
            Math.max(...this.battleTargets().map(x => this.battleValue(c, x))) - attack(c) / 160) : BLOCK;
        default: return BLOCK;
      }
    });
    const required = order.find(x => x.item.card?.forced);
    const best = required ?? order[0];
    let choice = best.item;
    let reason = choice.label;
    if (best.score < 0 && !required && !this.p.forced) {
      const requiredAttack = this.p.opcode === 10 && publicRequiredAttack(options, o => {
        const c = this.detail(o.card!);
        return this.foes.length ? -Math.min(...this.battleTargets().map(x => this.battleLoss(c, x))) : 0;
      });
      const advance = this.p.opcode === 11 && options.find(o => o.label === L.battle);
      if (requiredAttack) {
        choice = requiredAttack;
        reason = 'Required attack · minimize projected loss';
      } else if (advance) {
        choice = advance;
        reason = 'Required battle phase · native end turn unavailable';
      } else this.fail('no scored command or legal pass');
    }
    const card = choice.card ? this.detail(choice.card) : undefined;
    if (card) {
      const kind = choice.label === L.attack ? 'attack' : choice.label === L.normal || choice.label === L.special ? 'summon' :
        choice.label === L.setSpell || choice.label === L.setMonster ? 'set' : choice.label === L.repos ? 'position' : 'activate';
      this.m.intent = { kind, card, desc: description(choice) };
      this.m.fusionTarget = 0;
      if (kind === 'attack') this.m.lastAttacker = card;
    } else if (this.p.opcode !== 16) this.m.intent = undefined;
    if (choice.label === L.end) {
      if (this.valley() && this.keeper() && (this.has(this.backrow, C.imperialTomb) || this.templeLock()))
        reason += ' · hold Necrovalley and Gravekeeper interaction';
      if (this.hand.length && this.board.some(x => x.code === C.dragoon && this.live(x))) reason += ' · reserve Dragoon discard';
    }
    return this.emit({ value: choice.value }, reason + (card ? ' ' + nameOf(card.code) : ''), card?.code);
  }

  private source(): Source {
    const resolving = this.m.chain.find(c => c.index === this.m.solving);
    if (resolving) return { code: resolving.card, desc: resolving.description, opponent: resolving.owner === 1 };
    const explicit = resolvePromptCardCode(this.p);
    if (explicit) return { code: explicit, desc: this.p.description ?? this.m.intent?.desc ?? 0, opponent: this.p.card?.controller === 1 };
    const described = (this.p.description ?? 0) >>> 4;
    if (names.has(described) || GENERIC_HANDTRAPS.has(described)) return { code: described, desc: this.p.description! };
    const intent = this.m.intent;
    return intent && intent.kind !== 'attack' ? { code: intent.card.code, desc: intent.desc } : { code: 0, desc: 0 };
  }

  private yesNo() {
    if (this.p.opcode === 13 && this.p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2) }, 'Confirm Zeus overlay', C.zeus);
    const source = this.source(), desc = this.p.description ?? source.desc;
    const described = desc >>> 4;
    const code = resolvePromptCardCode(this.p) || (names.has(described) ? described : source.code);
    const card = this.p.card ? this.detail(this.p.card) : this.cards.find(c => c.controller === 0 && c.code === code) ?? candidate(code, MZ);
    const i = effectIndex(code, desc);
    const replay = this.p.opcode === 13 && desc === 30;
    let yes: boolean | undefined;
    if (replay) {
      const last = this.m.lastAttacker;
      const attacker = last && this.board.find(c => c.code === last.code && slot(c) === slot(last));
      yes = !!attacker && this.safeBattle(attacker, this.battleTargets(), false);
    } else if (this.p.opcode === 13) {
      if (code === C.ancientFairy && i === 2) yes = this.searchable(C.necrovalley) && !this.has(this.hand, C.necrovalley);
      if (code === C.apophisDeity && i === 0) yes = this.apophisNegate();
      if (code === C.apophisSerpent && i === 1) yes = this.backroom() > 0 && this.library.some(c => APOPHIS.has(c.code) && c.code !== code);
      if (code === C.anubisJudgment && i === 1) yes = this.bestRemoval(this.foes, 'destroy', false) > 0;
      if (code === C.anubisCurse && i === 0) yes = this.bestRemoval(this.foes.filter(face)) > 0;
      if (code === C.oracle && i === 5) yes = this.foes.length > 0;
      if (code === C.crozoad && i === 1) yes = this.foes.some(c => c.code === this.m.chain.at(-1)?.card || this.removal(c, 'return') >= 45);
      if (code === C.darkMagicians && i === 0) yes = this.backroom() > 0;
      if (code === C.templeOfKings && i === 1) yes = this.backrow.some(c => !face(c) && type(c) & TRAP);
      if (yes === undefined && FUSION_SOURCES.has(source.code) && i >= 0 && described !== source.code)
        yes = false; // Decline a named fusion replacement unless that route is modeled.
    }
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
    });
    if (yes === undefined && guarded !== undefined) yes = guarded;
    if (yes === undefined && !source.opponent && (names.has(code) || GENERIC_HANDTRAPS.has(code)) &&
      (this.p.opcode === 12 || i >= 0)) yes = this.activation(card, desc) > 0;
    if (yes === undefined) this.fail(`unrecognized optional effect ${nameOf(code)} description ${desc}`);
    const value = Number(yes);
    if (this.p.choices?.length && !this.p.choices.some(c => c.value === value)) this.fail('missing native yes/no response');
    if (yes && this.p.opcode === 12) {
      this.m.intent = { kind: 'activate', card, desc };
      this.m.fusionTarget = 0;
    }
    const reason = replay ? yes ? 'Continue attack after battle replay' : 'Stop attack after battle replay' :
      `${yes ? 'Accept' : 'Decline'} optional effect ${nameOf(code)} · description ${desc}`;
    return this.emit({ value }, reason, replay ? this.m.lastAttacker?.code : code);
  }

  private option() {
    const source = this.source().code;
    const options = (this.p.choices ?? []).map(choice => {
      const raw = choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : NaN);
      if (!Number.isInteger(raw) || raw < 0 || raw > 0xffffffff || !Number.isInteger(choice.value)) this.fail('invalid native option');
      const desc = artworkDescription(raw);
      return { choice, desc, code: desc >>> 4, index: desc & 15 };
    });
    if (!options.length) this.fail('empty option prompt');
    if (options.every(x => x.desc === 1213 || x.desc === 1214)) {
      const negated = [...this.frame.chains].reverse().find(x => x.owner === 0 && x.card !== 9581215);
      const spareInDeck = negated
        ? this.has(this.library, negated.card)
        : this.library.some(x => Boolean(type(x) & MONSTER));
      const order = spareInDeck ? [1213, 1214] : [1214, 1213];
      const pick = order.map(desc => options.find(x => x.desc === desc)).find(x => x !== undefined)!;
      return this.emit({ value: pick.choice.value }, `Choose Chain Hole penalty ${pick.desc}`, source || 9581215);
    }
    const cardSources = new Set(options.map(x => x.code).filter(code => names.has(code)));
    if (cardSources.size > 1 && options.every(x => names.has(x.code))) {
      // The more useful effect goes on the lower link, covered by the other simultaneous trigger.
      const best = rank(options, x => this.activation(this.cards.find(c => c.controller === 0 && c.code === x.code) ??
        candidate(x.code, MZ), x.desc))[0].item;
      return this.emit({ value: best.choice.value }, `Order simultaneous effect ${nameOf(best.code)}`, best.code);
    }
    const code = cardSources.size === 1 ? [...cardSources][0] : source;
    const modes = (...indices: number[]) => options.every(x => x.code === code && indices.includes(x.index));
    let preferred: readonly number[] | undefined;
    switch (code) {
      case C.throne:
        if (modes(0, 1)) preferred = (this.bestThroneSummon() >= 230 || this.m.searchLocked ? [1, 0] : [0, 1]).map(i => effectId(code, i));
        break;
      case C.extravagance:
        if (modes(0, 1)) preferred = (this.extravaganceDraw() === 2 ? [1, 0] : [0, 1]).map(i => effectId(code, i));
        break;
      case C.lightningStorm:
        if (modes(0, 1)) {
          const value = (pool: Card[]) => pool.reduce((sum, c) => sum + this.removal(c, 'destroy', false), 0);
          const monsters = this.foes.filter(c => face(c) && !!((c.position ?? 0) & ATTACK));
          preferred = (value(monsters) >= value(this.foeBackrow) ? [0, 1] : [1, 0]).map(i => effectId(code, i));
        }
        break;
      case C.oracle:
        if (modes(2, 3, 4)) {
          const faceDown = this.foes.filter(c => !face(c)).length;
          preferred = (faceDown >= 2 ? [3, 4, 2] : this.foes.some(face) ? [4, 3, 2] : [3, 2, 4]).map(i => effectId(code, i));
        }
        break;
      case C.metaverse:
        if (options.every(x => x.desc === 1190 || x.desc === 1150)) preferred = this.valley() ? [1190, 1150] : [1150, 1190];
        break;
      case C.manWithMark:
        if (options.every(x => x.desc === 1190 || x.desc === 1191)) preferred = this.m.searchLocked ? [1191, 1190] : [1190, 1191];
        break;
      case C.templeOfKings:
        if (modes(0, 1)) preferred = [effectId(code, 1), effectId(code, 0)];
        break;
    }
    const pick = preferred?.map(desc => options.find(x => x.desc === desc)).find(x => x !== undefined);
    if (!pick) this.fail(`unrecognized option for ${nameOf(code)} [${options.map(x => x.desc).join(', ')}]`);
    return this.emit({ value: pick.choice.value }, `Choose ${nameOf(code)} mode ${pick.desc}`, code);
  }

  private searchValue(c: Card, source: number) {
    const code = c.code;
    const have = this.has(this.hand, code) || this.backrow.some(x => x.code === code);
    if (source === C.insight) return code === C.redEyesFusion ? 350 : BLOCK;
    const lockAccess = this.activeValley() || this.has(this.hand, C.necrovalley);
    if (code === C.necrovalley) return lockAccess ? 128 : 365;
    if (code === C.commandant && !have && !lockAccess && this.searchable(C.necrovalley)) return 355;
    if (code === C.terraforming && !have && !lockAccess && this.searchable(C.necrovalley)) return 350;
    if (code === C.throne && !have) return 300;
    if (code === C.redEyesFusion && !have && this.dragoonReady()) return 343;
    if (code === C.imperialTomb) return have ? 145 : this.valley() && this.keeper() ? 345 : 240;
    if (code === C.spiritualist && !have && this.has(this.extra, C.supernatural)) return this.valleyAccess() ? 341 : 264;
    if (code === C.hiddenTemples && !have) return this.valley() && this.keeper() && !this.verteRoute() ? 325 : 175;
    if (code === C.royalTribute && !have) return this.royalTribute() > 0 && this.hand.every(x => !(type(x) & MONSTER)) ? 327 : 145;
    if (code === C.spiritualistReviver && !have && this.reviveTargets().length) return 337;
    if (code === C.spy && !have) return !this.board.length ? 280 : 249;
    if (code === C.descendant && !have && this.bestRemoval() > 65) return 296;
    if (code === C.guard && !have && this.foes.length) return 265;
    if (code === C.temple && !have) return this.has(this.grave, C.necrovalley) && !this.valley() ? 338 : 218;
    if (code === C.apophisDeity && !have) return 321;
    if (code === C.apophisSerpent && !have) return 334;
    if (code === C.templeOfKings && !have) return 328;
    if (code === C.anubisJudgment && !have) return 306;
    return this.retain(c) + (have ? -45 : 55);
  }

  private summonValue(c: Card, source: number, normal = false) {
    if (c.location === EXTRA) {
      if (source === C.superPoly) return this.superPolyScore(c.code);
      if (source === C.instantFusion) return this.instantValue(c.code);
      if (c.code === C.dragoon && (source === C.redEyesFusion || source === C.verte)) return 450;
      if (c.code === C.quintet) return this.quintetPayoff() && this.quintetReady(source) ? 427 : 75;
      if (c.code === C.supernatural) return 380;
      if (source === C.gardenRose) return c.code === C.blackRose && this.wipeWorth(true) ? 390 :
        c.code === C.moonlightRose && this.bestRemoval(this.foes, 'return') > 0 ? 375 : 100;
      return this.special(c);
    }
    if (normal) return this.normal(c, true);
    if (c.code === C.spiritualist && this.valley() && this.has(this.extra, C.supernatural) &&
      (this.fusionPartner(c) || this.board.some(x => x.code === C.spy))) return 360;
    if (c.code === C.spiritualistReviver && this.reviveTargets().length) return 349;
    if (c.code === C.descendant && this.bestRemoval() >= 45 && this.board.some(x => GRAVEKEEPERS.has(x.code) && !isBoss(x))) return 341;
    if (c.code === C.spy && (source === C.nobleman || !this.valley())) return 328;
    if (c.code === C.guard && source === C.nobleman && this.foes.length) return 317;
    if (c.code === C.recruiter) return 303;
    return this.retain(c) + (face(c) ? attack(c) / 25 : 0);
  }

  private material(c: Card, source: number, selected: readonly Card[]) {
    const target = this.m.fusionTarget;
    if ((source === C.zeus || source === C.trapeze) && c.controller === 0 && (type(c) & XYZ))
      return 280 + Math.floor(this.xyzStack(c, source === C.trapeze) / 2) * 100 - this.retain(c) / 2;
    if (source === C.superPoly && c.controller === 1) return 340 + this.removal(c, 'send', false);
    if (c.controller === 1) return 280 + this.removal(c, 'send', false);
    if (source === C.magicalized && c.location === GY && this.graveLocked()) return BLOCK;
    if (source === C.redEyesFusion || source === C.verte && target === C.dragoon) {
      if (c.code === C.darkMagician || c.code === C.redEyes) return 350 + (c.location === DECK ? 70 : c.location === HAND ? 40 : 0);
    }
    if (target === C.quintet || source === C.magicalized || source === C.multilayer) {
      if (selected.some(x => x.code === c.code)) return BLOCK;
      if (c.location === GY) return 365 - this.retain(c) / 5;
      if (c.location === EXTRA) return 180 - this.extraCost(c) - attack(c) / 30;
      return 275 - this.retain(c);
    }
    const guarded = guardBossCostScore(c, source, isBoss);
    if (guarded !== undefined) return guarded;
    if (c.code === C.necrovalley || c.code === C.hiddenTemples) return BLOCK;
    if (source === C.spiritualist && c.code === source && c.location === MZ) return 395;
    if (source === C.divineSerpent && APOPHIS.has(c.code)) return 270 - (c.code === C.apophisDeity ? 55 : 0);
    if (c.location === DECK) return 210;
    if (c.location === GY) return 190 - this.retain(c) / 2;
    if (c.code === C.recruiter && c.location === MZ && !this.m.searchLocked) return 250;
    const protectLastKeeper = this.keeperInteraction() && GRAVEKEEPERS.has(c.code) && face(c) && c.location === MZ &&
      this.board.filter(x => GRAVEKEEPERS.has(x.code) && face(x)).length === 1 &&
      ![C.spiritualist, C.descendant].some(x => x === source);
    return 220 - this.retain(c) - (protectLastKeeper ? 180 : 0);
  }

  private extraCost(c: Card) {
    const copies = this.extra.filter(x => x.code === c.code).length;
    if (c.code === C.supernatural) return copies <= 1 ? 300 : 180;
    if (c.code === C.dragoon || c.code === C.verte) return 240;
    if (c.code === C.quintet && (this.has(this.hand, C.magicalized) || this.has(this.library, C.magicalized) ||
      this.has(this.library, C.multilayer))) return 220;
    if (c.code === C.thousandEyes || c.code === C.millenniumEyes)
      return this.has(this.hand, C.instantFusion) && this.instantValue(c.code) > 0 ? 320 :
        this.has(this.library, C.instantFusion) ? 185 : 48;
    if (c.code === C.dragostapelia && this.has(this.hand, C.superPoly)) return 190;
    return isBoss(c) ? 100 : 35;
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const code = source.code;
    const opponent = c.controller === 1;
    if (material) return this.material(c, code, selected);
    if (code === C.extravagance && c.location === EXTRA) return 300 - this.extraCost(c);
    if (code === C.temple && (hint === H.toField || c.code === C.necrovalley && c.location !== DECK))
      return c.code === C.necrovalley ? c.location === GY ? 350 : 340 : BLOCK;
    if (code === C.insight && hint === H.send) return c.code === C.wyvern ? 350 : c.location === DECK ? 90 : 85;
    if (code === C.verte && hint === H.send) return c.code === C.redEyesFusion && this.dragoonReady(true) ? 350 : BLOCK;
    if (code === C.called || code === C.millenniumEyes) {
      const revival = code === C.called ? this.calledRevivalTarget() : undefined;
      if (opponent && revival && slot(c) === slot(revival) && c.code === revival.code) return 600;
      const last = this.frame.chains.filter(x => x.owner === 1).at(-1);
      if (opponent && code === C.called && c.location === GY && last?.targets?.some(t => slot(t) === slot(c))) return 550;
      const target = code === C.called
        ? (revival?.code ?? calledEffectTarget(candidate(code, SZ), this.frame) ?? last?.card)
        : last?.card;
      if (opponent) {
        if (code === C.called && last?.location === GY && last.sequence === c.sequence && c.code === last.card) return 520;
        return c.code === target ? 450 : c.location === GY ? graveInterruptionTargetValue(c, this.frame) : 70;
      }
      return BLOCK;
    }
    if (code === C.apophisDeity && (hint === H.disable || opponent))
      return opponent ? publicNegationTargetValue(c, { ...this.frame, targeted: false }) +
        (this.frame.chains.some(x => x.owner === 1 && x.card === c.code && x.sequence === c.sequence) ? 160 : 0) : BLOCK;
    if (code === C.divineSerpent && hint === H.set && selected.some(x => x.code === c.code)) return BLOCK;
    if (code === C.verdict && hint === H.recycle) {
      if (selected.some(x => x.code === c.code)) return BLOCK;
      return c.code === C.templeOfKings ? 64 : 215 - this.retain(c);
    }
    if (code === C.mindCastler && hint === H.control && !opponent) return 250 - this.retain(c);
    if (code === C.gardenRose && !opponent && c.location === SZ && c.code === C.necrovalley) return BLOCK;
    if (code === GENERIC_CODES.spLittleKnight && effectIndex(code, source.desc) !== 0 &&
      selected.some(x => x.controller === c.controller)) return BLOCK;
    if (hint === H.discard || hint === H.release || hint === H.detach || hint === 521 || c.location & OVERLAY) {
      if (opponent) return BLOCK;
      return guardBossCostScore(c, code, isBoss) ?? 240 - this.retain(c);
    }
    if (opponent) {
      if (hint === H.disable || code === C.imperm || code === C.veiler || code === C.dragostapelia)
        return publicNegationTargetValue(c, this.frame) +
          (this.frame.chains.some(x => x.owner === 1 && x.card === c.code && x.sequence === c.sequence) ? 160 : 0);
      if (c.location === GY) return publicGraveRemovalValue(c, { cards: this.cards, chains: this.frame.chains });
      const mode = hint === H.banish ? 'banish' : hint === H.bounce || hint === H.control || code === C.thousandEyes ||
        code === C.crackdown || code === C.bookOfMoon ? 'return' : hint === H.send ? 'send' : 'destroy';
      return this.removal(c, mode, ![C.dragoon, C.apophisDeity].some(x => x === code));
    }
    if (c.location === EXTRA || hint === H.summon || hint === H.normal ||
      c.location === GY && [C.spiritualistReviver, C.rite, C.chief, C.divineSerpent, C.blueEyesTyrant].some(x => x === code))
      return this.summonValue(c, code, hint === H.normal);
    if (hint === H.add || hint === H.set || hint === H.operate || c.location === DECK ||
      c.location === GY && [C.stele, C.temple, C.ambusher, C.ashenFusion].some(x => x === code))
      return this.searchValue(c, code);
    if (hint === H.destroy || hint === H.banish || hint === H.send || hint === H.bounce || source.opponent)
      return guardBossCostScore(c, code, isBoss) ?? 150 - this.retain(c);
    return 90 - this.retain(c);
  }

  private selection() {
    const p = this.p, source = this.source(), hint = Number(p.hint) || this.m.hint;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || p.opcode !== 20 && max !== 0 && max < min)
      this.fail('invalid native selection bounds');
    const attacker = this.m.lastAttacker;
    if (p.opcode === 15 && attacker && (hint === H.attack || !hint && !source.code && this.m.intent?.kind === 'attack') &&
      !source.code && isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.m.chain.length, min, max, pool)) {
      const legal = new Set(this.battleTargets(pool));
      const best = rank(pool, c => legal.has(c) ? this.battleValue(attacker, c) : BLOCK)[0];
      if (best.score > 0)
        return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      if (p.cancelable && this.battleTargets() === this.foes) return this.emit({ cancel: true }, 'Cancel attack · all offered targets are unsafe', attacker.code);
      const required = rank(pool, c => legal.has(c) ? -this.battleLoss(attacker, c) : -Infinity)[0];
      return this.emit({ indices: [required.index] }, `Required attack target ${nameOf(required.item.code)} · minimize damage`, required.item.code);
    }
    const knownHint = hint >= 500 && hint <= 533 || [549, 550, 551, 556, 560, 568, 573, 574, 575].includes(hint);
    const fusionMaterials = FUSION_SOURCES.has(source.code) && ![H.discard, H.send, H.destroy, H.add, H.summon, H.set, H.faceUp].includes(hint) &&
      !(source.code === C.superPoly && !this.m.fusionTarget && pool.every(x => x.location === HAND)) &&
      (this.m.fusionTarget > 0 || pool.some(c => c.location !== EXTRA));
    const recognized = isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES);
    const summonIntent = this.m.intent?.kind === 'summon';
    const contactRelease = hint === H.release && summonIntent && (type(this.m.intent!.card) & FUSION) !== 0;
    const material = p.opcode === 20 || MATERIAL_HINTS.has(hint) && !(source.code === C.zeus && hint === H.xyz && pool.some(c => c.location & OVERLAY)) ||
      contactRelease || recognized && (fusionMaterials || summonIntent && !hint);
    if (!source.code && !knownHint && !material || hint && !knownHint && !material)
      this.fail(`unrecognized selection source ${nameOf(source.code)} and hint ${hint}`);
    const score = (c: Card) => this.selectionScore(c, source, hint, material, selected);
    const ordered = rank(pool, score);
    const reason = `${material ? 'Materials' : 'Selection'} for ${nameOf(source.code)} · hint ${hint || 'none'}`;
    const describe = (c: Card) => `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`;
    const best = ordered[0];
    if (p.opcode === 26) {
      const maxSelected = max || pool.length + selected.length;
      const paired = source.code === GENERIC_CODES.spLittleKnight && effectIndex(source.code, source.desc) !== 0;
      const quintet = this.m.fusionTarget === C.quintet || source.code === C.magicalized || source.code === C.multilayer;
      const enough = selected.length >= Math.max(min, quintet ? 5 : 0);
      const additionalOpponentMaterial = this.m.fusionTarget === C.lovingDefender && best?.item.controller === 1;
      const completedPair = paired && (selected.some(c => c.controller === 0) && selected.some(c => c.controller === 1) ||
        shouldStopPairedUnselect(selected, pool, isBoss));
      if (p.finishable && enough && (!best || selected.length >= maxSelected || material && !additionalOpponentMaterial ||
        completedPair || best.score <= 0))
        return this.emit({ cancel: true }, `Finish ${reason} · ${selected.length} selected`, source.code);
      if (!best) this.fail(`no candidate for ${reason}`);
      if (material && best.score <= BLOCK) {
        if (p.cancelable && selected.length === 0)
          return this.emit({ cancel: true }, `Cancel ${reason} · chosen route has no usable materials`, source.code);
        this.fail(`no usable material for ${reason}`);
      }
      this.rememberFusion(best.item, source.code, material);
      return this.emit({ indices: [best.index] }, `${reason} · pick ${describe(best.item)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const indices = this.tribute(pool, min, max, score);
      return this.emit({ indices }, `Tribute ${indices.map(i => describe(pool[i])).join(', ')} for ${nameOf(source.code)}`, source.code);
    }
    const multiple = source.code === C.apophisDeity || source.code === C.divineSerpent && hint === H.set;
    const eligible = source.code === C.divineSerpent && hint === H.set ? ordered.filter((x, i) =>
      ordered.findIndex(y => y.item.code === x.item.code) === i) : ordered;
    const count = multiple ? Math.max(min, Math.min(max, eligible.filter(x => x.score >= 40).length)) : min;
    const chosen = eligible.slice(0, count);
    if (chosen.length < min) this.fail(`insufficient candidates for ${reason}`);
    if (chosen.length === 1) this.rememberFusion(chosen[0].item, source.code, material);
    return this.emit({ indices: chosen.map(x => x.index) }, `${reason} · ${chosen.map(x => describe(x.item)).join(', ') || 'choose none'}`, chosen[0]?.item.code);
  }

  private rememberFusion(c: Card, source: number, material: boolean) {
    if (!material && FUSION_SOURCES.has(source) && c.controller === 0 && c.location === EXTRA && type(c) & FUSION)
      this.m.fusionTarget = c.code;
  }

  private tribute(pool: Card[], min: number, max: number, score: (c: Card) => number) {
    type Group = { indices: number[]; weight: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], weight: 0, score: 0 }]]);
    for (const [index, card] of pool.entries()) {
      const next = new Map(groups);
      for (const group of groups.values()) {
        if (group.indices.length >= max) continue;
        const weight = Math.min(min, group.weight + (card.tribute ?? 1));
        const key = `${group.indices.length + 1}:${weight}`;
        const value = group.score + score(card);
        if (value > (next.get(key)?.score ?? -Infinity))
          next.set(key, { indices: [...group.indices, index], weight, score: value });
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => g.weight === min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no tribute combination reaches release value ${min}`);
    return best.indices;
  }

  private sum() {
    const { target, min = 0, mode = 0 } = this.p;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || ![0, 1].includes(mode) ||
      !Number.isInteger(min) || min < 0 || this.p.max !== undefined && (!Number.isInteger(this.p.max) || this.p.max < 0 || (this.p.max > 0 && this.p.max < min)))
      this.fail('malformed native material sum');
    const source = this.source().code;
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    const maximum = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (this.p.max || pool.length));
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0:0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const param = (c.parameter ?? level(c)) >>> 0;
      const low = param & 0x80000000 ? param & 0x7fffffff : param & 0xffff;
      const high = param & 0x80000000 ? low : (param >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const group of groups.values()) {
        if (!fixed && group.indices.length >= maximum) continue;
        const values = mode === 0 && low !== high ? [low, high] : [Math.max(low, high)];
        for (const value of values) {
          const total = group.total + value, floor = group.floor + Math.min(low, high);
          const least = Math.min(group.least, low, high);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? group.indices : [...group.indices, index - mandatory.length];
          const score = group.score + (fixed ? 0 : this.material(c, source, []));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source)} · ${best.indices.map(i => nameOf(pool[i].code)).join(', ')}`, source);
  }

  private choosePlaces() {
    const count = this.p.count || 1;
    const source = this.source().code;
    const options = this.p.places ?? [];
    const ranked = rank(options, x => {
      if (this.p.opcode === 24) return Number(x.controller === 1) * 50 + Number(x.location === MZ) * 20 - Math.abs(x.sequence - 2);
      if (x.controller === 1) return -50;
      if (x.location === SZ && x.sequence === 5 && [C.necrovalley, C.temple, C.metaverse].some(id => id === source)) return 80;
      if (x.location === MZ && x.sequence >= 5) return ((PRINTED[source]?.[0] ?? 0) & LINK) ? 55 : 12;
      const imperm = x.controller === 0 && x.location === SZ && x.sequence < 5 && this.m.impermColumns.has(x.sequence);
      const opposingSet = x.location === SZ && this.foeBackrow.some(c => c.sequence === 4 - x.sequence && !face(c));
      return 30 - Math.abs(x.sequence - 2) - (opposingSet ? 10 : 0) - (imperm ? 200 : 0);
    });
    if (!Number.isInteger(count) || count < 1 || count > ranked.length) this.fail('invalid native zone count');
    const chosen = ranked.slice(0, count);
    return this.emit({ indices: chosen.map(x => x.index) }, `Choose native zone(s) ${chosen.map(x => slot(x.item)).join(', ')}`, source);
  }

  private choosePosition() {
    const id = resolvePromptCardCode(this.p) || this.source().code;
    const card = this.p.card ? this.detail(this.p.card) : candidate(id, MZ);
    const wanted = this.bestPosition(card);
    const fallback = wanted === 8 ? DEFENSE : wanted === DEFENSE ? ATTACK : DEFENSE;
    const value = [wanted, fallback, ATTACK, DEFENSE, 8, 2].find(pos => this.p.choices?.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal battle position');
    return this.emit({ value }, `Position ${value} for ${nameOf(id)}`, id);
  }

  private allocateCounters() {
    const count = this.p.count, cards = (this.p.cards ?? []).map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0 ||
      cards.some(c => !Number.isInteger(c.available) || c.available! < 0)) this.fail('invalid counter request');
    const counts = cards.map(() => 0);
    let remaining = count;
    for (const x of rank(cards, c => c.controller === 1 ? 250 + this.removal(c, 'send') : 180 - this.retain(c))) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('insufficient offered counter capacity');
    return this.emit({ counts }, `Allocate ${count} native counters`);
  }

  private declarationFlags() {
    const count = this.p.count ?? 1;
    const attr = this.p.opcode === 141;
    const valueOf = attr ? attribute : race;
    const order = rank(this.p.choices ?? [], o => this.board.filter(c => face(c) && (valueOf(c) & o.value)).length * 45 +
      this.foes.filter(c => face(c) && (valueOf(c) & o.value)).length * 5);
    if (!Number.isInteger(count) || count <= 0 || count > order.length) this.fail('missing native race or attribute options');
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${attr ? 'attribute' : 'race'}`, this.source().code);
  }

  private matchesDeclaration(c: Card, filters: readonly number[]) {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('announcement filter stack underflow');
    for (const op of filters) {
      if (op >= 0x40000000 && op <= 0x40000005) {
        const b = pop(), a = pop();
        if (op === 0x40000003 && (!b || a === -2147483648 && b === -1)) return false;
        stack.push([(a + b) | 0, (a - b) | 0, Math.imul(a, b), (a / b) | 0, Number(!!a && !!b), Number(!!a || !!b)][op - 0x40000000]);
      } else if (op === 0x40000006) stack.push(-pop() | 0);
      else if (op === 0x40000007) stack.push(Number(!pop()));
      else if (op === 0x40000100) stack.push(Number(pop() === c.code));
      else if (op === 0x40000101) {
        const set = pop();
        let matched = false;
        for (let packed = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); packed; packed >>= 16n) {
          const chunk = Number(packed & 0xffffn);
          if ((chunk & 0xfff) === (set & 0xfff) && (chunk & set & 0xf000) === (set & 0xf000)) matched = true;
        }
        stack.push(Number(matched));
      } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), race(c), attribute(c)][op - 0x40000102])));
      else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  private announceCard() {
    const visible = [...this.foes.filter(face), ...this.foeGrave, ...this.foeBackrow.filter(face)];
    const pool = this.p.announceCards ?? [...visible, ...this.library];
    const valid = pool.filter(c => c.code > 0 && !c.alias && !(type(c) & TOKEN) && this.matchesDeclaration(c, this.p.filters ?? []));
    const best = rank(valid, c => visible.filter(x => x.code === artworkCode(c.code))
      .reduce((sum, x) => sum + (x.location === GY ? 75 : this.removal(x)), 0) +
      (this.has(this.library, artworkCode(c.code)) ? 0 : 1))[0];
    if (!best) this.fail('no legal announced card');
    return this.emit({ value: best.item.code }, `Declare physical card ${nameOf(artworkCode(best.item.code))}`, artworkCode(best.item.code));
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) this.fail('invalid prompt owner or native RETRY');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.choosePlaces();
      case 19: return this.choosePosition();
      case 21: case 25: {
        const pool = (this.p.cards ?? []).map(c => this.detail(c));
        const source = this.source().code;
        if (!pool.length) this.fail('empty native sort');
        const ordered = rank(pool, c => this.p.opcode === 21 ? this.activation(c, c.description ?? 0) : this.searchValue(c, source));
        return this.emit({ indices: ordered.map(x => x.index) }, this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order native cards by resource value', source);
      }
      case 22: return this.allocateCounters();
      case 23: return this.sum();
      case 132: {
        const choice = this.p.choices?.find(x => x.value === 2);
        if (!choice) this.fail('missing opening rock-paper-scissors response');
        return this.emit({ value: choice.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.declarationFlags();
      case 142: return this.announceCard();
      case 143: {
        const ordered = rank(this.p.choices ?? [], o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length);
        if (!ordered.length || ordered.some(x => !Number.isInteger(x.item.value) || !/^\d+$/.test(x.item.label))) this.fail('invalid native numbers');
        return this.emit({ value: ordered[0].item.value }, `Declare number ${ordered[0].item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`GravekeeperPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class GravekeeperPilot {
  private readonly deck: GravekeeperDeck;
  private readonly memory = new Memory();

  constructor(deck: GravekeeperDeck) {
    this.deck = artworkDeck({ ...deck, side: deck.side?.map(artworkCode) });
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    const prompt = view.prompt!;
    // Card declaration is the one wire response that needs the physical ID.
    prompt.announceCards = state.prompt.announceCards;
    this.memory.observe(view, history);
    const decision = new Policy(view, prompt, this.memory, this.deck).answer();
    const m = this.memory;
    m.decisions++;
    m.trace.push({ turn: view.turn, opcode: prompt.opcode, reason: decision.reason, code: decision.code });
    if (m.trace.length > 32) m.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'gravekeeper' as const, turn: m.turn, decisions: m.decisions,
      locks: {
        fusionOnly: m.fusionOnly, specialLocked: m.specialLocked, synchroOnly: m.synchroOnly,
        battleLocked: m.battleLocked, drawLocked: m.drawLocked, searchLocked: m.searchLocked,
      },
      trace: m.trace.map(x => ({ ...x })),
    };
  }
}
