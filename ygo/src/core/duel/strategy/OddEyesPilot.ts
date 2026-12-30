import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativeAnswer } from '../NativeDuelClient.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages,
  GENERIC_CODES, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode, SHARED_LOC as L, SHARED_POS as P, shouldStopPairedUnselect,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import { hasLinkSummonZone, planLinkMaterials, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import {
  assessPublicEffect, publicEffectClearsBoard, publicEffectMovesFromGrave, publicEffectOnlyNegatesFieldTargets,
  publicEffectSpecialSummons, publicEffectThreatensFieldTarget, publicMonsterTargetable,
  publicSelectionDetails, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  calledRevivalTargetInstance, CONTROL_TRAPS, DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const ODDEYES_CARDS = {
  stargazer: 1186447, // 星读之魔术师-星占之魔术士
  timegraph: 1344018, // 时空之灵摆读阵
  princess: 2772337, // 赐炎之咎姬
  apollousa: 4280258, // 召命之神弓-阿波罗萨
  seer: 4836680, // 娱乐伙伴 异色眼祭司
  ostinato: 9113513, // 固定音型
  imperm: 10045474, // 无限泡影
  zarc: 13331639, // 霸王龙 扎克
  arc: 14105623, // 异色眼霸弧灵摆龙
  gate: 14513273, // 霸王门之魔术师
  ash: 14558127, // 灰流丽
  oaf: 14920218, // 贱龙之魔术师
  oddEyes: 16178681, // 异色眼灵摆龙
  revolution: 16306932, // 超天新龙 异色眼革命龙
  advent: 16494704, // 异色眼降临
  absolute: 16691074, // 异色眼绝零龙
  monkey: 17330916, // 娱乐伙伴 琴键猴
  persona: 21250202, // 异色眼假面龙
  phantasma: 21770839, // 异色眼幻灵龙
  gentrude: 21949879, // 娱乐伙伴 粗鲁先生
  beyond: 22125101, // 轨迹之魔术师
  gaze: 22283204, // 蒂迈欧之眼光
  maxx: 23434538, // 增殖的G
  gravity: 23851033, // 异色眼重力龙
  electrumite: 24094258, // 刚炼装勇士·银金公主
  called: 24224830, // 墓穴的指名者
  talent: 25311006, // 三战之才
  savage: 27548199, // 装弹枪管狞猛龙
  iris: 27813661, // 天空的虹彩
  sp: 29301450, // S：P小夜骑士
  solblaze: 29325276, // 异色眼日焰龙
  rebellionXyz: 30095833, // 霸王黑龙 异色眼叛逆超量龙
  kirin: 31178212, // 威风妖怪·麒麟
  concerto: 31458630, // 幻奏协奏曲
  dragoon: 37818794, // 超魔导龙骑士-真红眼龙骑士
  joker: 40318957, // 娱乐伙伴 骷髅杂技小丑
  starvingVenom: 41209827, // 凶饿毒融合龙
  shrine: 41620959, // 龙之灵庙
  lightwurm: 41908872, // 霸王眷龙 光辉亚龙
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  supremeVenom: 43387895, // 霸王眷龙 凶饿毒
  venom: 45014450, // 霸王紫龙 异色眼猛毒龙
  rebellion: 45627618, // 霸王黑龙 异色眼叛逆龙
  dissolver: 46136942, // 娱乐伙伴 异色眼融解者
  sorcerer: 47075569, // 娱乐伙伴 灵摆魔术家
  oddFusion: 48144509, // 异色眼融合
  starfrost: 48171151, // 星霜之魔术师-宙读之魔术士
  doubleIris: 49684352, // 虹彩之魔术师
  crystalWing: 50954680, // 水晶翼同调龙
  vortex: 53262004, // 异色眼风雷龙
  bacha: 56208713, // 幻奏的音姬 壮丽之巴赫
  wing: 58074177, // 霸王白龙 异色眼辉翼龙
  override: 58083496, // 异色眼超驭龙
  celestial: 58092907, // 娱乐伙伴 天空之魔术师
  ladyange: 58938528, // 娱乐伙伴 天使女士
  destruction: 59400890, // 毁灭之黑魔术师
  ogre: 59438930, // 幽鬼兔
  advance: 61391302, // 异色眼上级龙
  refrain: 64881644, // 幻奏的歌姬 勒弗兰
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  pendulumgraph: 66425726, // 异色眼灵摆读龙
  mirage: 67754901, // 异色眼幻象龙
  darkwurm: 69610326, // 霸王眷龙 暗黑亚龙
  xiangke: 71692913, // 相克之魔术师
  wisdom: 72714461, // 慧眼之魔术师
  harmonizing: 73941492, // 调弦之魔术师
  stargraph: 74850403, // 星霜之灵摆读阵
  fourHeavenly: 75787708, // 四天之龙 异色眼灵摆龙
  astrograph: 76794549, // 宙读之魔术士
  soul: 76840111, // 霸王天龙之魂
  meteorburst: 80696379, // 异色眼陨火龙
  foolish: 81439173, // 愚蠢的埋葬
  clearWing: 82044279, // 幻透翼同调龙
  clearWingAlt: 82044280, // 幻透翼同调龙
  wings: 82190203, // 光翼之龙
  synchron: 82224646, // 娱乐伙伴 异色眼同调士
  valet: 82661461, // 娱乐伙伴 异色眼贴身男仆
  spiral: 82768499, // 螺旋之强袭炸裂
  baronne: 84815190, // 鲜花女男爵
  access: 86066372, // 访问码语者
  raging: 86238081, // 霸王烈龙 异色眼烈火龙
  couplet: 90276649, // 幻奏的歌姬 库普莱
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  exceed: 92812851, // 奇迹之魔导剑士
  typhon: 93039339, // 灾厄之星 提·丰
  phantom: 93149655, // 异色眼幻影龙
  droll: 94145021, // 小丑与锁鸟
  zero: 96227613, // 霸王门 零
  goddess: 98127546, // 闭锁世界的冥神
  overlord: 98452268, // 霸王黑龙 异色眼叛逆龙-霸王
  purplePoison: 48461764, // 紫毒之魔术师
  supremeClearWing: 70771599, // 霸王眷龙 幻透翼
  darkMagician: 46986414, // 黑魔术师
} as const;

const C = ODDEYES_CARDS;

// Printed facts for sparse native candidates. Runtime levels, scales and stats
// take precedence. The last column contains the CDB card-set identifiers.
type Printed = readonly [type: number, level: number, scale: number, attack: number, defense: number,
  attribute: number, race: number, sets: readonly number[]];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.stargazer]: [0x1000021, 5, 1, 1200, 2400, 32, 2, [0x98]],
  [C.princess]: [0x4000021, 3, 0, 2700, 42, 4, 8, []],
  [C.apollousa]: [0x4000021, 4, 0, -2, 135, 8, 4, []],
  [C.seer]: [0x1000021, 6, 1, 100, 1800, 32, 2, [0x9f, 0x99]],
  [C.zarc]: [0x1000061, 12, 1, 4000, 4000, 32, 8192, []],
  [C.arc]: [0x1000011, 7, 8, 2700, 2000, 32, 8192, [0x99, 0x10f2]],
  [C.gate]: [0x1000021, 7, 1, 2500, 2000, 16, 2, [0x10f8, 0x98]],
  [C.ash]: [0x1021, 3, 0, 0, 1800, 4, 16, []],
  [C.oaf]: [0x1000021, 6, 2, 2100, 1400, 8, 2, [0x98]],
  [C.oddEyes]: [0x1000021, 7, 4, 2500, 2000, 32, 8192, [0x99, 0x10f2]],
  [C.revolution]: [0x3000021, 12, 12, -2, -2, 16, 8192, [0x99]],
  [C.absolute]: [0x800021, 7, 0, 2800, 2500, 2, 8192, [0x99]],
  [C.monkey]: [0x1000021, 6, 1, 1000, 2400, 1, 16384, [0x9f]],
  [C.persona]: [0x1000021, 5, 1, 1200, 2400, 32, 8192, [0x99]],
  [C.phantasma]: [0x1000021, 8, 0, 3000, 2500, 32, 8192, [0x99]],
  [C.gentrude]: [0x1000021, 4, 8, 1500, 1000, 32, 8, [0x9f]],
  [C.beyond]: [0x4000021, 2, 0, 1200, 5, 32, 2, [0xf2]],
  [C.maxx]: [0x21, 2, 0, 500, 200, 1, 2048, []],
  [C.gravity]: [0xa1, 7, 0, 2800, 2500, 1, 8192, [0x99]],
  [C.electrumite]: [0x4000021, 2, 0, 1800, 5, 4, 1048576, [0xe1]],
  [C.savage]: [0x2021, 8, 0, 3000, 2500, 32, 8192, [0x10f]],
  [C.sp]: [0x4000021, 2, 0, 1600, 40, 32, 1, []],
  [C.solblaze]: [0x3021, 8, 0, 2000, 2500, 16, 8192, [0x99]],
  [C.rebellionXyz]: [0x1800021, 7, 4, 3000, 2500, 32, 8192, [0x99, 0x13b, 0x2073]],
  [C.kirin]: [0x1000021, 6, 2, 2000, 2000, 8, 2, [0xd0]],
  [C.dragoon]: [0x61, 8, 0, 3000, 2500, 32, 2, [0x6e, 0x3b]],
  [C.joker]: [0x1000021, 4, 8, 1800, 100, 32, 2, [0x9f]],
  [C.starvingVenom]: [0x61, 8, 0, 2800, 2000, 32, 8192, [0x1050, 0x1046]],
  [C.lightwurm]: [0x1001021, 4, 8, 1200, 1800, 16, 8192, [0x20f8]],
  [C.fuwalos]: [0x21, 4, 0, 100, 600, 8, 512, [0x1b2]],
  [C.supremeVenom]: [0x61, 8, 0, 2800, 2000, 32, 8192, [0x20f8, 0x1050]],
  [C.venom]: [0x1000061, 10, 1, 3300, 2500, 32, 8192, [0x99, 0x50]],
  [C.rebellion]: [0x1800021, 7, 4, 3000, 2500, 32, 8192, [0x99, 0x13b]],
  [C.dissolver]: [0x1000021, 8, 4, 2000, 2600, 32, 2, [0x9f, 0x99]],
  [C.sorcerer]: [0x1000021, 4, 2, 1500, 800, 1, 2, [0x9f, 0xf2]],
  [C.starfrost]: [0x1000021, 7, 1, 2500, 2000, 32, 2, [0x98]],
  [C.doubleIris]: [0x1000021, 4, 8, 1500, 1000, 32, 2, [0x98, 0x10f2]],
  [C.crystalWing]: [0x2021, 8, 0, 3000, 2500, 8, 8192, [0x2017]],
  [C.vortex]: [0x61, 7, 0, 2500, 3000, 8, 8192, [0x99]],
  [C.bacha]: [0x61, 7, 0, 2500, 1800, 16, 4, [0x109b]],
  [C.wing]: [0x1002021, 8, 10, 3000, 2500, 32, 8192, [0x99]],
  [C.override]: [0x4000021, 3, 0, 2500, 7, 16, 8192, [0x99]],
  [C.celestial]: [0x1000021, 4, 8, 1500, 1000, 32, 2, [0x9f, 0x98]],
  [C.ladyange]: [0x1000021, 3, 1, 1000, 1500, 16, 4, [0x9f]],
  [C.destruction]: [0x61, 8, 0, 2800, 2600, 32, 2, [0x98]],
  [C.ogre]: [0x1021, 3, 0, 0, 1800, 16, 1048576, []],
  [C.advance]: [0x21, 8, 0, 3000, 2500, 32, 8192, [0x99]],
  [C.refrain]: [0x1000021, 4, 1, 1600, 800, 16, 4, [0x9b]],
  [C.ip]: [0x4000021, 2, 0, 800, 5, 32, 16777216, []],
  [C.pendulumgraph]: [0x10000a1, 7, 4, 2700, 2500, 16, 8192, [0x99, 0x20f2]],
  [C.mirage]: [0x1000021, 3, 8, 1200, 600, 32, 8192, [0x99]],
  [C.darkwurm]: [0x1000021, 4, 5, 1800, 1200, 32, 8192, [0x20f8]],
  [C.xiangke]: [0x1000021, 7, 3, 2500, 500, 32, 2, [0x98]],
  [C.wisdom]: [0x1000021, 4, 5, 1500, 1500, 16, 2, [0x98]],
  [C.harmonizing]: [0x1001021, 4, 8, 0, 0, 32, 2, [0x98]],
  [C.fourHeavenly]: [0x1000021, 7, 4, 2500, 2000, 32, 8192, [0x99, 0x10f2]],
  [C.astrograph]: [0x1000021, 7, 1, 2500, 2000, 32, 2, []],
  [C.meteorburst]: [0x2021, 7, 0, 2500, 2000, 4, 8192, [0x99]],
  [artworkCode(C.clearWing)]: [0x2021, 7, 0, 2500, 2000, 8, 8192, [0xff, 0x2017]],
  [C.synchron]: [0x1001021, 2, 6, 200, 600, 32, 2, [0x9f, 0x99, 0x1017]],
  [C.valet]: [0x1000021, 1, 8, 100, 200, 16, 2, [0x9f, 0x99]],
  [C.baronne]: [0x2021, 10, 0, 3000, 2400, 8, 1, []],
  [C.access]: [0x4000021, 4, 0, 2300, 170, 32, 16777216, [0x101]],
  [C.raging]: [0x1800021, 7, 1, 3000, 2500, 32, 8192, [0x99]],
  [C.couplet]: [0x1000021, 5, 9, 1200, 2000, 16, 4, [0x9b]],
  [C.bagooska]: [0x800021, 4, 0, 2100, 2000, 1, 8, [0x48]],
  [C.exceed]: [0x4000021, 3, 0, 2000, 7, 16, 2, [0xf2]],
  [C.typhon]: [0x800021, 12, 0, 2900, 2900, 32, 8, []],
  [C.phantom]: [0x1000021, 7, 4, 2500, 2000, 32, 8192, [0x99]],
  [C.droll]: [0x21, 1, 0, 0, 0, 8, 2, []],
  [C.zero]: [0x1000021, 7, 0, 0, 0, 32, 8, [0x10f8]],
  [C.goddess]: [0x4000021, 5, 0, 3000, 422, 16, 8, []],
  [C.overlord]: [0x1800021, 7, 4, 3000, 2500, 32, 8192, [0x99, 0x13b]],
  [C.purplePoison]: [0x1000021, 4, 1, 1200, 2100, 32, 2, [0x98, 0x1046]],
  [C.supremeClearWing]: [0x2021, 8, 0, 2500, 2000, 32, 8192, [0x20f8, 0xff]],
};

export interface OddEyesDeck {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
}

type Place = PublicTarget;
interface Card extends GuardrailCard {
  alias?: number;
  attribute?: number;
  race?: number;
  status?: number;
  lscale?: number;
  rscale?: number;
  linkMarker?: number;
  overlays?: readonly number[];
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number | string;
  forced?: boolean;
  direct?: boolean | number;
}
interface Choice {
  label: string;
  value: number;
  card?: Card | null;
  descriptionId?: number;
}
interface Prompt extends GuardrailPrompt {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  places?: Place[];
  filters?: number[];
  forced?: boolean;
  count?: number;
  mode?: number;
  target?: number;
  hint?: number | string;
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
type Variant = 'supreme_ocg' | 'md' | 'melodious' | 'pure';
type Decision = { answer: NativeAnswer; reason: string };
type Action = 'normal' | 'special' | 'pendulum' | 'scale' | 'activate' | 'set' | 'setMonster' |
  'flip' | 'position' | 'attack' | 'battle' | 'main2' | 'end' | 'pass' | 'shuffle';
type Actor = { code: number; index: number; card?: Card };
type Intent = Actor & { action: Action };
type Chain = Extract<ReturnType<typeof parseNativeMessages>[number], { kind: 'chaining' }> & {
  index: number;
  impermColumn?: number;
  lostTarget?: boolean;
  solved?: boolean;
  negated?: boolean;
  targets: Place[];
  destroyedPendulum?: boolean;
};

const T = {
  monster: 1, spell: 2, effect: 0x20, fusion: 0x40, ritual: 0x80, tuner: 0x1000,
  synchro: 0x2000, token: 0x4000, xyz: 0x800000, pendulum: 0x1000000, link: 0x4000000,
};
const FIRE = 4, LIGHT = 16, DARK = 32, DRAGON = 0x2000, SPELLCASTER = 2;
const STANDBY = 2, MAIN1 = 4, MAIN2 = 256, END = 512;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, returnHand: 505, hand: 506, deck: 507,
  summon: 509, fusion: 511, synchro: 512, xyz: 513, detach: 519, ritual: 520, link: 533,
  faceUp: 514, equip: 518, toField: 527, attack: 549, target: 551, fieldOrGrave: 575,
};
const KNOWN_CARDS = new Set<number>(Object.values(C).map(artworkCode));
const LINK_BRIDGES = new Set<number>([C.electrumite, C.beyond, C.exceed, C.override]);
const BOSSES = new Set<number>([
  C.vortex, C.dragoon, C.zarc, C.baronne, C.savage, C.apollousa, C.bagooska, C.crystalWing,
  C.sp, C.kirin, C.typhon, C.access, C.pendulumgraph, C.gravity, C.supremeClearWing, C.goddess,
]);
const OVERRIDE_PROTECTED_XYZ = new Set<number>([C.absolute, C.overlord, C.rebellionXyz]);
const FIELD_EFFECTS_WITH_COST = new Set<number>([C.electrumite, C.override, C.vortex]);
const FUSION_SOURCES = new Set<number>([C.ostinato, C.concerto, C.oddFusion, C.gaze, C.soul, C.starfrost, C.dissolver]);
const NON_MATERIAL = new Set<number>([C.sp, C.timegraph, C.beyond, C.kirin, C.sorcerer, C.absolute, C.electrumite]);
const REMOVAL = new Set<number>([
  C.timegraph, C.beyond, C.sp, C.vortex, C.baronne, C.dragoon, C.rebellionXyz, C.advance, C.kirin,
  C.typhon, C.gravity, C.spiral, C.access, C.wing, C.purplePoison,
]);
const SCALE_REPLACERS = new Set<number>([C.wisdom, C.gate, C.starfrost]);
const LABELS: Readonly<Record<string, Action>> = {
  通常召唤: 'normal', 特殊召唤: 'special', 灵摆召唤: 'pendulum', 灵摆发动: 'scale', 反转召唤: 'flip',
  改变表示形式: 'position', 覆盖怪兽: 'setMonster', '覆盖魔法／陷阱': 'set', 发动: 'activate',
  连锁发动: 'activate', 攻击: 'attack', 直接攻击: 'attack', 进入战斗阶段: 'battle',
  '进入主要阶段 2': 'main2', 结束回合: 'end', '不连锁／继续': 'pass', 洗切手牌: 'shuffle',
};

const fail = (reason: string): never => { throw new Error('OddEyesPilot: ' + reason); };
const same = (a: Place, b: Place): boolean =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const key = (c: Place): string => `${c.controller}:${c.location}:${c.sequence}`;
// The native place menu can address the two Pendulum slots as 6/7.
const spellColumn = (sequence: number): number => sequence === 6 ? 0 : sequence === 7 ? 4 : sequence;
const hasType = (c: Card, mask: number): boolean => !!((c.type ?? 0) & mask);
const face = (c: Card): boolean => !!((c.position ?? P.ATTACK) & P.FACE_UP);
const disabled = (c: Card): boolean => !!c.disabled || !!((c.status ?? 0) & 1);
const pendulum = (c: Card): boolean => hasType(c, T.pendulum) || !!(PRINTED[c.code]?.[0] && PRINTED[c.code]![0] & T.pendulum);
const inPZone = (c: Card): boolean => c.location === L.SZ && (c.sequence === 0 || c.sequence === 4) && face(c) && pendulum(c);
const boss = (c: Card): boolean => BOSSES.has(c.code);
const protectedFromPop = (c: Card): boolean => boss(c) || c.code === C.override;
const protectedFromOverride = (c: Card): boolean => OVERRIDE_PROTECTED_XYZ.has(c.code) ||
  c.location === L.MZ && hasType(c, T.fusion | T.synchro | T.xyz | T.link) &&
  (PRINTED[c.code]?.[3] ?? c.baseAttack ?? c.attack ?? 0) >= 2500;
const isField = (c: Card): boolean => c.location === L.MZ || c.location === L.SZ;
const desc = (value: unknown): number => typeof value === 'number' && Number.isSafeInteger(value) ? artworkDescription(value) : 0;
const choiceDesc = (choice: Choice): number => desc(choice.card?.description) || desc(choice.descriptionId);
const effectIndex = (code: number, description: number): number =>
  code > 0 && Math.floor(description / 16) === code ? description % 16 : -1;
const set = (c: Card, mask: number): boolean =>
  PRINTED[c.code]?.[7].some(id => (id & 0xfff) === (mask & 0xfff) && (id & mask & 0xf000) === (mask & 0xf000)) ?? false;
const magician = (c: Card): boolean => pendulum(c) && set(c, 0x98);
const melodious = (c: Card): boolean => set(c, 0x9b);
const oddEyes = (c: Card): boolean => set(c, 0x99);
const performapal = (c: Card): boolean => set(c, 0x9f);
const overrideFamily = (c: Card): boolean => magician(c) || oddEyes(c) || performapal(c);
const darkSpellcaster = (c: Card): boolean => c.race === SPELLCASTER && c.attribute === DARK;
const darkMagicianBody = (c: Card): boolean =>
  [C.destruction, C.darkMagician].some(id => id === c.code) || c.alias === C.darkMagician;
const usableScale = (c: Card, side: number): number | undefined =>
  c.code === C.monkey || c.code === C.gentrude ? PRINTED[c.code]?.[2] :
    (side === 0 ? c.lscale : c.rscale) ?? PRINTED[c.code]?.[2];

function facts(c: Card): Card {
  const f = PRINTED[c.code];
  if (!f) return c;
  const [type, level, , attack, defense, attribute, race] = f;
  const link = type & T.link ? level : undefined;
  const rank = type & T.xyz ? level : undefined;
  return { type, level: link || rank ? undefined : level, attack, defense: link ? undefined : defense,
    baseAttack: attack, attribute, race, link, rank, linkMarker: link ? defense : undefined, ...c };
}

const printed = (code: number): Card => facts({ code, controller: 0, location: L.DECK, sequence: 0 });
const indexed = <V>(values: readonly V[], score: (value: V) => number) =>
  values.map((card, index) => ({ card, index, score: score(card) })).sort((a, b) => b.score - a.score || a.index - b.index);

function groups<V>(values: readonly V[], min: number, max: number, visit: (group: V[]) => void) {
  const walk = (remaining: number, chosen: V[]) => {
    if (chosen.length >= min) visit(chosen);
    if (chosen.length === max) return;
    for (let i = remaining; i < values.length; i++) walk(i + 1, [...chosen, values[i]]);
  };
  walk(0, []);
}

function point(c: Place): [number, number] {
  return c.sequence < 5 ? [c.controller ? 4 - c.sequence : c.sequence, c.controller ? 2 : 0] :
    [c.sequence === 5 + c.controller ? 1 : 3, 1];
}
const ARROWS = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
  [64, -1, 1], [128, 0, 1], [256, 1, 1]] as const;
function linkedMainZones(c: Card): number[] {
  if (!c.linkMarker || !face(c)) return [];
  const [x, y] = point(c);
  const direction = c.controller ? -1 : 1;
  return ARROWS.flatMap(([bit, dx, dy]) => {
    const col = x + direction * dx;
    return (c.linkMarker! & bit) && y + direction * dy === 0 && col >= 0 && col < 5 ? [col] : [];
  });
}
const mx = (card: Card): boolean => card.location === L.MZ && face(card);
const canReleaseForSoul = (c: Card): boolean =>
  mx(c) && pendulum(c) && c.race === SPELLCASTER && c.baseAttack === 2500 && !boss(c);
const DRAGON_NAMES = [0x10f2, 0x2073, 0x2017, 0x1046] as const;
const zarcType = (c: Card): number => {
  if (c.race !== DRAGON) return 0;
  return Number(hasType(c, T.pendulum)) | Number(hasType(c, T.xyz)) * 2 |
    Number(hasType(c, T.synchro)) * 4 | Number(hasType(c, T.fusion)) * 8;
};

class Observation {
  turn = 0;
  cursor = 0;
  hint = 0;
  hintSource = 0;
  chains: Chain[] = [];
  resolving?: Chain;
  intent?: Intent;
  destination?: Card;
  arriving?: Card;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  taxes = new Map<number, number>();
  taxDraws = 0;
  taxedSpecials = 0;
  recentSpecials: Card[] = [];
  lastSpecialWasPendulum = false;
  scaleLeft = false;
  impermColumns = new Set<number>();
  private disabledMonsters = new Set<string>();
  private disabledFieldEffects = new Map<string, number>();
  accessBanishAttributes = new Set<number>();
  rebellionXyzThisTurn = new Set<string>();
  normal = false;
  pendulumCount = 0;
  beyondLock = false;
  fourLock = false;
  darkOnly = false;
  extraPendulum = false;
  droll = false;
  noDirect = false;
  attacker?: Place;
  defender?: Place;
  attacksMade = new Map<string, number>();
  overlordTriple = new Set<string>();
  piercing = false;
  venomCopy = 0;
  venomTarget?: Card;
  private xyzMaterials = new Set<number>();
  private improperlySent = new Set<number>();
  cancelledAttacks = new Set<string>();
  activatedBaronne = new Set<string>();
  pendulumBodies = new Set<string>();
  solblazeBodies = new Set<string>();
  phantasmaLock = false;
  private pending: Card[] = [];
  private origins = new Map<string, number>();
  private setBackrow = new Set<string>();
  private fromHandBackrow = new Set<string>();
  private flippedImperm?: number;
  private normalPending = false;

  private clearChain() {
    this.chains = [];
    this.resolving = undefined;
    this.hint = this.hintSource = 0;
  }

  private resetTurn() {
    this.clearChain();
    this.intent = this.destination = this.arriving = this.attacker = this.defender = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.taxes.clear();
    this.origins.clear();
    this.cancelledAttacks.clear();
    this.attacksMade.clear();
    this.xyzMaterials.clear();
    this.piercing = false;
    this.venomCopy = 0;
    this.venomTarget = undefined;
    this.pending = [];
    this.taxDraws = this.taxedSpecials = this.pendulumCount = 0;
    this.recentSpecials = [];
    this.lastSpecialWasPendulum = this.scaleLeft = false;
    this.impermColumns.clear();
    this.disabledMonsters.clear();
    this.disabledFieldEffects.clear();
    this.flippedImperm = undefined;
    this.accessBanishAttributes.clear();
    this.rebellionXyzThisTurn.clear();
    this.fromHandBackrow.clear();
    this.normal = this.normalPending = this.beyondLock = this.fourLock = this.darkOnly =
      this.extraPendulum = this.droll = this.noDirect = this.phantasmaLock = false;
  }

  usedEffect(code: number, index: number, location?: number): boolean {
    return this.used.has(`${code}:${index}${location === undefined ? '' : ':' + location}`);
  }

  fieldEffectDisabled(c: Card): boolean {
    const address = key(c);
    return this.disabledMonsters.has(address) || this.disabledFieldEffects.get(address) === c.code;
  }

  drawCost(origins: readonly number[], normal = false): number {
    if (!origins.length || this.droll) return 0;
    const copies = (code: number) => this.taxes.get(code) ?? 0;
    return (origins.includes(L.HAND) ? copies(DRAW_HAND_TRAPS.purulia) : 0) + (normal ? 0 : copies(C.maxx) +
      (origins.some(loc => loc === L.DECK || loc === L.EXTRA) ? copies(C.fuwalos) : 0) +
      (origins.some(loc => loc === L.GY || loc === L.BANISHED) ? copies(DRAW_HAND_TRAPS.nyalus) : 0));
  }

  canRevive(c: Card): boolean { return !this.improperlySent.has(c.code); }

  private resolve(link: Chain) {
    const { code, controller, location, index } = link;
    if (code === C.droll) this.droll = true;
    if (controller === 1 && isDrawTax(code)) this.taxes.set(code, (this.taxes.get(code) ?? 0) + 1);
    if (!link.lostTarget && [C.imperm, GENERIC_CODES.veiler].some(id => id === code)) {
      if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
      const target = link.targets[0];
      if (target?.controller === 0 && target.location === L.MZ) this.disabledMonsters.add(key(target));
    }
    if (controller !== 0) return;
    if (code === C.beyond && index === 0) this.beyondLock = true;
    if (code === C.fourHeavenly && index === 0 && location === L.SZ) this.fourLock = true;
    if (code === C.darkwurm && index === 0 && location === L.SZ) this.darkOnly = true;
    if (code === C.override && index === 0 && link.destroyedPendulum) this.extraPendulum = true;
    if (code === C.sp && index === 0) this.noDirect = true;
    if (code === C.supremeVenom && index <= 0 && !link.lostTarget) {
      this.piercing = true;
      this.venomCopy = this.venomTarget?.code ?? 0;
    }
  }

  observe(turn: number, history?: readonly NativeMessage[]) {
    if (history && history.length < this.cursor) fail('原核消息历史倒退');
    const batch = artworkMessages(history?.slice(this.cursor) ?? []);
    if (turn !== this.turn && !batch.some(m => m.opcode === 40)) this.resetTurn();
    for (const message of batch) {
      const b = Uint8Array.from(message.raw.match(/../g) ?? [], byte => parseInt(byte, 16));
      if (b[0] !== message.opcode) fail('原核消息头与 opcode 不匹配');
      const word = (offset: number) => new DataView(b.buffer).getUint32(offset, true);
      const place = (offset: number): Place => ({ controller: b[offset], location: b[offset + 1], sequence: b[offset + 2] });
      const summoning = () => facts({ code: artworkCode(word(1) & 0x7fffffff), ...place(5), position: b[8] });
      switch (message.opcode) {
        case 2:
          if (b.length >= 7 && b[2] === 0) {
            if (b[1] === 3) this.hint = word(3);
            if (b[1] === 2 || b[1] === 10) this.hintSource = artworkCode(word(3));
          }
          if (b.length >= 7 && b[1] === 11 && this.resolving?.code === C.imperm) {
            const { controller, sequence } = this.resolving;
            if (sequence < 5 && word(3) === 1 << (sequence + 8))
              this.impermColumns.add(controller === 0 ? sequence : 4 - sequence);
          }
          break;
        case 50:
          if (b.length >= 17) {
            const from = place(5), to = place(9);
            const code = artworkCode(word(1) & 0x7fffffff);
            if (!same(from, to) && from.controller === 0 && from.location === L.MZ) {
              this.pending = this.pending.filter(c => !same(c, from));
              this.activatedBaronne.delete(key(from));
              this.disabledMonsters.delete(key(from));
              this.disabledFieldEffects.delete(key(from));
              const summonedXyz = this.rebellionXyzThisTurn.delete(key(from));
              if (summonedXyz && to.controller === 0 && to.location === L.MZ) this.rebellionXyzThisTurn.add(key(to));
              this.cancelledAttacks.delete(key(from));
              const movedPendulum = this.pendulumBodies.delete(key(from));
              const movedSolblaze = this.solblazeBodies.delete(key(from));
              const triple = this.overlordTriple.delete(key(from));
              const attacks = this.attacksMade.get(key(from));
              this.attacksMade.delete(key(from));
              if (to.controller === 0 && to.location === L.MZ) {
                if (movedPendulum) this.pendulumBodies.add(key(to));
                if (movedSolblaze) this.solblazeBodies.add(key(to));
                if (triple) this.overlordTriple.add(key(to));
                if (attacks) this.attacksMade.set(key(to), attacks);
              }
            }
            if (from.controller === 0 && to.controller === 0) {
              if (this.intent?.action === 'special' && this.intent.code === C.overlord && from.location === L.MZ &&
                  (to.location & L.OVERLAY) && printed(code).rank === 7) this.xyzMaterials.add(code);
              if (from.location === L.EXTRA && !(b[8] & P.FACE_UP) && to.location === L.GY) this.improperlySent.add(code);
              if (from.location === L.EXTRA && to.location === L.MZ) this.improperlySent.delete(code);
            }
            if (this.intent?.code === C.access && this.intent.index === 1 && from.controller === 0 &&
              (from.location === L.MZ || from.location === L.GY) && to.location === L.BANISHED && (word(13) & 0x80)) {
              const attribute = printed(artworkCode(word(1) & 0x7fffffff)).attribute;
              if (attribute) this.accessBanishAttributes.add(attribute);
            }
            if (!same(from, to)) for (const link of this.chains) {
              if (!link.solved && [C.imperm, GENERIC_CODES.veiler, C.supremeVenom].some(id => id === link.code) &&
                link.targets.some(t => same(t, from))) link.lostTarget = true;
            }
            if (from.location === L.SZ && !same(from, to)) {
              if (from.controller === 0 && [0, 4].includes(from.sequence) && (b[8] & P.FACE_UP)) this.scaleLeft = true;
              this.setBackrow.delete(key(from));
              this.fromHandBackrow.delete(key(from));
            }
            if (to.location === L.SZ && to.sequence < 5) {
              if (b[12] & P.FACE_DOWN) this.setBackrow.add(key(to));
              else if (from.location === L.HAND) this.fromHandBackrow.add(key(to));
            }
            if (!same(from, to) && to.controller === 0 && to.location === L.MZ) this.origins.set(key(to), from.location);
          }
          break;
        case 53:
          if (b.length >= 10) {
            if (b[9] & P.FACE_DOWN) {
              this.disabledMonsters.delete(key(place(5)));
              this.disabledFieldEffects.delete(key(place(5)));
            }
            // The public flip immediately before MSG_CHAINING identifies a
            // previously set Imperm even if its original set was masked.
            if ((word(1) & 0x7fffffff) === C.imperm && b[6] === L.SZ && b[7] < 5 &&
              (b[8] & P.FACE_DOWN) && (b[9] & P.FACE_UP))
              this.flippedImperm = b[7];
          }
          break;
        case 54:
          if (b.length >= 9 && b[6] === L.SZ && b[7] < 5) this.setBackrow.add(key(place(5)));
          break;
        case 60:
          if (b.length >= 9 && b[5] === 0) {
            this.normalPending = true;
            this.arriving = summoning();
          }
          break;
        case 61:
          if (this.normalPending) {
            this.normal = true;
            this.taxDraws += this.drawCost([L.HAND], true);
            this.recentSpecials = [];
            this.lastSpecialWasPendulum = false;
          }
          this.normalPending = false;
          break;
        case 62:
          if (b.length >= 9 && b[5] === 0) {
            this.arriving = summoning();
            this.pending.push(this.arriving);
            if (this.taxes.size) this.taxedSpecials++;
          }
          break;
        case 63:
          if (this.pending.length) {
            this.recentSpecials = this.pending;
            this.lastSpecialWasPendulum = this.intent?.action === 'pendulum';
            if (this.intent?.action === 'special' && this.intent.code === C.rebellionXyz) {
              for (const card of this.pending) if (card.code === C.rebellionXyz) this.rebellionXyzThisTurn.add(key(card));
            }
            if (this.xyzMaterials.size) for (const card of this.pending) {
              if (card.code === C.overlord) this.overlordTriple.add(key(card));
            }
            this.xyzMaterials.clear();
            this.taxDraws += this.drawCost(this.pending.map(c => this.origins.get(key(c)) ??
              (this.intent?.code === c.code ? this.intent.card?.location ?? 0 : 0)));
            for (const card of this.pending) this.origins.delete(key(card));
            if (this.intent?.action === 'pendulum') {
              this.pendulumCount++;
              for (const card of this.pending) this.pendulumBodies.add(key(card));
              this.beyondLock = this.fourLock = false;
              this.intent = undefined;
            }
            if (this.resolving?.code === C.solblaze && this.resolving.index === 0)
              for (const card of this.pending) this.solblazeBodies.add(key(card));
            this.destination = undefined;
            this.pending = [];
          }
          break;
        case 83: {
          const link = this.resolving ?? this.chains.at(-1);
          if (b.length === 2 + 4 * b[1]) {
            for (let i = 0; link && i < b[1]; i++) link.targets.push(place(2 + i * 4));
          }
          break;
        }
        case 110:
          if (b.length >= 9) {
            this.attacker = place(1);
            this.defender = b[6] ? place(5) : undefined;
            if (this.attacker.controller === 0) {
              const address = key(this.attacker);
              this.attacksMade.set(address, (this.attacksMade.get(address) ?? 0) + 1);
            }
          }
          break;
        case 114:
          this.attacker = this.defender = undefined;
          break;
      }
      for (const event of parseNativeMessages([message])) {
        switch (event.kind) {
          case 'new_turn': this.resetTurn(); break;
          case 'chain_end': this.clearChain(); break;
          case 'chaining': {
            const triggeredPlace = { controller: event.controller, location: b[10] || event.location, sequence: b[11] };
            const address = key(triggeredPlace);
            const fromHand = event.location === L.HAND || this.fromHandBackrow.has(address);
            const setAtAddress = this.setBackrow.delete(address);
            const fromSet = triggeredPlace.location === L.SZ && !fromHand &&
              (setAtAddress || event.code === C.imperm && this.flippedImperm === triggeredPlace.sequence);
            this.flippedImperm = undefined;
            this.fromHandBackrow.delete(address);
            const explicit = effectIndex(event.code, event.desc);
            const index = explicit < 0 && event.controller === 0 && this.intent?.action === 'activate' &&
              this.intent.code === event.code ? this.intent.index : explicit;
            const impermColumn = fromSet && event.code === C.imperm && triggeredPlace.sequence < 5 ?
              (event.controller === 0 ? triggeredPlace.sequence : 4 - triggeredPlace.sequence) : undefined;
            const link: Chain = { ...event, ...triggeredPlace, index, impermColumn, targets: [] };
            this.chains.push(link);
            this.hint = this.hintSource = 0;
            const used = `${event.code}:${index}`;
            if (event.controller === 0) {
              this.used.add(used);
              this.used.add(used + ':' + link.location);
              if (event.code === C.electrumite && index === 2) this.scaleLeft = false;
              if (event.code === C.baronne && index === 1)
                this.activatedBaronne.add(key({ ...link, location: L.MZ }));
              if (event.code === C.phantasma && index === 1) this.phantasmaLock = true;
            } else this.enemyUsed.add(used);
            break;
          }
          case 'chain_solving':
            this.resolving = this.chains.find(c => c.chainIndex === event.chainIndex);
            this.hint = this.hintSource = 0;
            break;
          case 'chain_negated': {
            const link = this.chains.find(c => c.chainIndex === event.chainIndex);
            if (link) {
              link.negated = true;
              // A failure during the monster's own resolution can reveal a
              // field disable. Droplet can also disable a lower link directly.
              if (message.opcode === 76 && link.controller === 0 && link.location === L.MZ &&
                FIELD_EFFECTS_WITH_COST.has(link.code) &&
                (this.resolving === link || this.resolving?.code === GENERIC_CODES.droplet))
                this.disabledFieldEffects.set(key(link), link.code);
            }
            break;
          }
          case 'chain_solved': {
            const link = this.chains.find(c => c.chainIndex === event.chainIndex);
            if (link && !link.solved && !link.negated) this.resolve(link);
            if (link) link.solved = true;
            this.resolving = undefined;
            break;
          }
          case 'move':
            if (event.destroyedByEffect && event.prevController === 0 && this.resolving && pendulum(printed(event.code)))
              this.resolving.destroyedPendulum = true;
            break;
          case 'sp_summoning': break;
        }
      }
    }
    this.turn = turn;
    if (history) this.cursor = history.length;
  }
}

function variantOf(deck: OddEyesDeck): Variant {
  if (deck.extra.includes(C.bacha)) return 'melodious';
  if (deck.extra.includes(C.dragoon)) return 'md';
  if (deck.main.includes(C.arc) && deck.extra.includes(C.override)) return 'pure';
  return 'supreme_ocg';
}

class Policy {
  readonly cards: Card[];
  readonly own: Card[];
  readonly hand: Card[];
  readonly board: Card[];
  readonly spells: Card[];
  readonly grave: Card[];
  readonly faceExtra: Card[];
  readonly foes: Card[];
  readonly foeMonsters: Card[];
  readonly foeGrave: Card[];
  readonly scales: Card[];
  readonly chains: PublicEffect[];
  readonly enemy?: PublicEffect;
  readonly ourTurn: boolean;
  readonly battle: boolean;
  readonly choices: Choice[];

  constructor(readonly state: State, readonly p: Prompt, readonly obs: Observation, readonly deck: OddEyesDeck,
    readonly variant: Variant) {
    this.cards = state.cards.map(c => {
      const card = facts(c);
      return obs.fieldEffectDisabled(card) ? { ...card, disabled: true } : card;
    });
    this.own = this.cards.filter(c => c.controller === 0);
    this.hand = this.own.filter(c => c.location === L.HAND);
    this.board = this.own.filter(mx);
    this.spells = this.own.filter(c => c.location === L.SZ);
    this.grave = this.own.filter(c => c.location === L.GY);
    this.faceExtra = this.own.filter(c => c.location === L.EXTRA && face(c) && pendulum(c));
    this.foes = this.cards.filter(c => c.controller === 1 && isField(c));
    this.foeMonsters = this.foes.filter(c => c.location === L.MZ);
    this.foeGrave = this.cards.filter(c => c.controller === 1 && c.location === L.GY);
    this.scales = this.spells.filter(inPZone).sort((a, b) => a.sequence - b.sequence);
    this.ourTurn = state.turnPlayer === 0;
    this.battle = state.phase > MAIN1 && state.phase < MAIN2;
    this.choices = p.choices ?? [];
    this.chains = obs.chains.filter(c => !c.solved).map(c => ({
      card: c.code, effect: c.index, description: c.desc, owner: c.controller,
      location: c.location, sequence: c.sequence, key: String(c.chainIndex), disabled: c.negated, targets: c.targets,
    }));
    const top = obs.chains.at(-1);
    this.enemy = top?.controller === 1 && !top.solved && !top.negated ? this.chains.at(-1) : undefined;
  }

  private detail(c: Card): Card {
    const card = facts(publicSelectionDetails(c, this.cards));
    if (card.controller === 0 && card.location === L.MZ &&
      (this.obs.fieldEffectDisabled(card) || this.board.some(x => same(x, card) && x.code === card.code && disabled(x))))
      return { ...card, disabled: true };
    return card;
  }
  private has(code: number, where: readonly Card[] = this.hand): boolean { return where.some(c => c.code === code); }
  private used(code: number, n: number, location?: number): boolean { return this.obs.usedEffect(code, n, location); }
  private freeMain(): number { return 5 - this.own.filter(c => c.location === L.MZ && c.sequence < 5).length; }
  private emptyPZones(): number[] { return [0, 4].filter(i => !this.spells.some(c => spellColumn(c.sequence) === i)); }
  private deckHas(code: number, extra = false): boolean {
    const loc = extra ? L.EXTRA : L.DECK;
    if (this.has(code, this.own.filter(c => c.location === loc && (!extra || !face(c))))) return true;
    // Our configured composition gives public remaining copies even when the
    // snapshot omits deck and face-down Extra card identities.
    const copies = (extra ? this.deck.extra : this.deck.main).filter(id => id === code).length;
    const visibleOutside = this.own.filter(c => c.code === code && c.location !== loc &&
      (extra || !hasType(c, T.fusion | T.synchro | T.xyz | T.link))).length;
    return copies > visibleOutside + (extra ? this.faceExtra.filter(c => c.code === code).length : 0);
  }
  private deckPool(extra = false): Card[] {
    return [...new Set(extra ? this.deck.extra : this.deck.main)].filter(c => this.deckHas(c, extra)).map(printed);
  }
  private context() {
    return { cards: this.cards, chains: this.chains, phase: this.state.phase, turnPlayer: this.state.turnPlayer,
      lp: this.state.lp, enemyUsed: this.obs.enemyUsed, plannedSpecialSummons: true };
  }
  private utility(): UtilityFrame {
    return { ...this.context(), cards: this.cards, chains: this.chains, lp: [...this.state.lp],
      turn: this.state.turn, used: this.obs.used };
  }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = true): number {
    if (c.location === L.GY) return publicGraveRemovalValue(c, this.context());
    return publicFieldRemovalValue(c, this.obs.enemyUsed, { ...this.context(), mode, targeted });
  }
  private liveRemoval(mode: RemovalMode = 'destroy', min = 1): boolean {
    return this.foes.filter(c => this.removal(c, mode) > 0).length >= min;
  }

  private scale(c: Card, other?: Card): number | undefined {
    if (c.code === C.monkey && !this.obs.beyondLock && !disabled(c)) return other && performapal(other) ? 1 : 4;
    return usableScale(c, c.sequence === 4 ? 4 : 0);
  }
  currentScales(): number[] {
    return this.scales.map(c => this.scale(c, this.scales.find(other => !same(c, other))) ?? -1);
  }
  private isPendulumBody(c: Card, a: Card, b: Card): boolean {
    const first = this.scale(a, b), second = this.scale(b, a);
    const level = c.level || (hasType(c, T.xyz) &&
      [C.rebellion, C.rebellionXyz, C.raging, C.overlord].some(id => id === c.code) ? 7 : 0);
    if (!hasType(c, T.monster) || first === undefined || second === undefined ||
      level <= Math.min(first, second) || level >= Math.max(first, second)) return false;
    if (c.location === L.EXTRA && (!pendulum(c) || !face(c) ||
      [C.harmonizing, C.pendulumgraph].some(id => id === c.code))) return false;
    if (c.code === C.revolution && c.location !== L.HAND) return false;
    if (c.code === C.gravity) return false;
    const scaleCodes = [a.code, b.code];
    return (!scaleCodes.includes(C.joker) || overrideFamily(c)) &&
      (!scaleCodes.includes(C.revolution) || c.race === DRAGON) &&
      (!scaleCodes.includes(C.couplet) || c.attribute === LIGHT) &&
      (!this.obs.darkOnly || c.attribute === DARK) &&
      (!this.obs.pendulumCount || !this.obs.extraPendulum || overrideFamily(c)) &&
      (!this.fireLocked() || c.attribute === FIRE);
  }
  private fireLocked(): boolean {
    return this.board.some(c => c.code === C.princess && !disabled(c));
  }
  private linkedFree(): number[] {
    const busy = this.own.filter(c => c.location === L.MZ).map(c => c.sequence);
    return [...new Set(this.cards.filter(c => c.location === L.MZ).flatMap(linkedMainZones))].filter(i => !busy.includes(i));
  }
  private extraMonsterZoneFree(): boolean {
    const all = this.cards.filter(c => c.location === L.MZ && c.sequence >= 5);
    return !all.some(c => c.controller === 0) && new Set(all.map(c => point(c)[0])).size < 2;
  }
  private pendulumQuota(): { main: number; extra: number; total: number } {
    const main = this.freeMain(), emz = Number(this.extraMonsterZoneFree());
    return { main, extra: this.linkedFree().length + emz, total: main + emz };
  }
  private bodyValue(c: Card): number {
    if (c.code === C.harmonizing && c.location === L.HAND && this.deckPool().some(x => magician(x) && x.code !== c.code))
      return 290;
    if (c.code === C.fourHeavenly) return this.state.turn > 1 ? 265 : 184;
    if (c.code === C.gate && c.location === L.HAND && !this.used(C.gate, 1)) return 210;
    if (c.code === C.lightwurm && !this.used(c.code, 1)) return 205;
    if (c.code === C.refrain && !this.used(c.code, 1)) return 202;
    if (c.code === C.sorcerer) return 200;
    if (c.code === C.kirin) return 226;
    if (c.code === C.pendulumgraph) return 167;
    if (c.code === C.darkwurm && !this.used(c.code, 1)) return 196;
    if ([C.zero, C.astrograph].some(id => id === c.code)) return 152;
    const level = c.level ?? c.rank ?? 0;
    return (pendulum(c) ? 140 : 25) + (level === 4 || level === 7 ? 35 : 0) +
      Math.max(0, c.attack ?? 0) / 100 + (c.location === L.EXTRA ? 20 : 0);
  }
  private scaleScore(a: Card, b: Card, hand: readonly Card[] = this.hand): number {
    let s = this.scale(a, b), t = this.scale(b, a);
    if (s === undefined || t === undefined || Math.abs(s - t) < 2) return -Infinity;
    if (s > t) [s, t] = [t, s];
    const bodies = [...hand.filter(c => c !== a && c !== b), ...this.faceExtra].filter(c => this.isPendulumBody(c, a, b));
    const goals = [4, 7].filter(level => level > s && level < t).length;
    const restrictions = [a, b].reduce((n, c) => n + (c.code === C.couplet ? 65 : c.code === C.revolution ? 24 : c.code === C.joker ? 8 : 0), 0);
    const useAsBody = (c: Card) => c.location === L.HAND ?
      c.code === C.harmonizing ? 48 : c.code === C.fourHeavenly ? 32 : c.code === C.gate ? 21 : c.code === C.joker ? 12 : 0 : 0;
    return goals * 95 + (t - s) * 3 + Math.min(5, bodies.length) * 24 +
      Math.max(0, ...bodies.map(c => this.bodyValue(c))) / 9 - restrictions - useAsBody(a) - useAsBody(b) +
      Number(a.code === C.arc || b.code === C.arc) * 12;
  }
  private bestPair(open: readonly Card[], fixed: readonly Card[] = this.scales): number {
    if (fixed.length === 2) return this.scaleScore(fixed[0], fixed[1], open);
    if (fixed.length === 1) return Math.max(-Infinity, ...open.filter(pendulum).map(c => this.scaleScore(fixed[0], c, open)));
    let best = -Infinity;
    groups(open.filter(pendulum), 2, 2, ([a, b]) => { best = Math.max(best, this.scaleScore(a, b, open)); });
    return best;
  }
  private replacementPool(code: number): Card[] {
    if (code === C.wisdom) return this.deckPool().filter(c => magician(c) && c.code !== code);
    if (code === C.gate) return [...this.hand, ...this.deckPool()].filter(c => c.code === C.zero);
    if (code === C.starfrost) return [...this.hand, ...this.deckPool()].filter(c => c.code !== code && this.scale(c) === 1);
    return [];
  }
  private prospectivePair(c: Card, available: readonly Card[]): number {
    const otherScales = this.scales;
    let score = this.bestPair(available, [...otherScales, c]);
    // Wisdom-Eye can be deliberately placed at scale 5 only with its legal
    // partner already available and a real replacement remaining in the deck.
    const other = otherScales[0];
    if (other && SCALE_REPLACERS.has(c.code) && !(c.code === C.wisdom && !magician(other) && !performapal(other))) {
      for (const replacement of this.replacementPool(c.code)) score = Math.max(score, this.scaleScore(other, replacement) - 14);
    }
    return score;
  }
  private scaleActivation(c: Card): number {
    if (!this.ourTurn || !this.emptyPZones().some(i => !this.obs.impermColumns.has(i))) return -500;
    const available = this.hand.filter(x => !same(x, c));
    if (c.code === C.zero && this.has(C.gate) && !this.used(C.gate, 0) &&
      !this.has(C.zero, this.scales) && this.taxAllows([L.HAND]) && this.freeMain() &&
      this.scales.every(x => (this.scale(x) ?? -1) > 7)) return 504;
    const pair = this.prospectivePair(c, available);
    const next = this.bestPair(this.hand);
    if (this.scales.length) {
      if (!Number.isFinite(pair) || pair < 125 || pair + 20 < next) return -280;
      if (c.code === C.couplet && this.variant === 'melodious' && !this.has(C.concerto) && this.deckHas(C.concerto) &&
        !this.board.some(x => !melodious(x))) return 496;
      return 322 + pair / 4;
    }
    if (c.code === C.monkey && this.deckPool().some(x => performapal(x) && (x.level ?? 10) <= 4)) return 465;
    if (c.code === C.couplet && !this.has(C.concerto) && this.deckHas(C.concerto) && !this.board.some(x => !melodious(x))) return 501;
    if (this.obs.pendulumCount && !this.obs.extraPendulum) return c.code === C.arc || c.code === C.persona ? 58 : -80;
    if (Number.isFinite(pair) && pair >= 125 && pair + 20 >= next)
      return 310 + pair / 4 + Number(c.code === C.zero && this.has(C.gate)) * 50;
    if (c.code === C.gate && this.replacementPool(C.gate).length && this.hand.filter(x => x.code === C.gate).length >= 2)
      return 491;
    if (c.code === C.fourHeavenly && this.fourSearchViable(c, available)) return 362;
    if (c.code === C.arc && (this.has(C.iris) || this.has(C.iris, this.spells)) &&
      available.some(x => oddEyes(x) && pendulum(x) && (this.scale(x) ?? 9) < 7)) return 375;
    if (this.has(C.beyond, this.board) || this.deckPool(true).some(x => LINK_BRIDGES.has(x.code))) {
      const s = this.scale(c);
      if (s !== undefined && (s < 4 || s > 7) &&
        this.deckPool().some(x => pendulum(x) && this.scaleScore(c, x) >= 190) && available.some(pendulum)) return 86;
    }
    return -150;
  }
  private scaleFromCandidates(c: Card, source: Actor): number {
    const fixed = this.scales.filter(x => !(x.code === source.code &&
      [C.wisdom, C.gate, C.starfrost, C.gentrude].some(id => id === source.code)));
    if (fixed.length >= 2) return -400;
    const n = this.scale(c, fixed[0]);
    const pair = this.bestPair(this.hand.filter(x => !same(x, c)), [...fixed, c]);
    return (Number.isFinite(pair) ? pair : -45) + (n === 0 && this.has(C.gate) ? 90 : 0) +
      (c.code === C.arc && this.variant === 'pure' ? 23 : 0);
  }
  private pendulumCandidates(): Card[] {
    if (this.scales.length !== 2 || this.obs.phantasmaLock ||
      this.obs.pendulumCount >= (this.obs.extraPendulum ? 2 : 1)) return [];
    return [...this.hand, ...this.faceExtra].filter(c => this.isPendulumBody(c, this.scales[0], this.scales[1]));
  }
  private pendulumScore(c: Card): number {
    const quota = this.pendulumQuota();
    const candidates = this.pendulumCandidates();
    if (!inPZone(c) || !candidates.length) return -390;
    const hand = Math.min(quota.main, candidates.filter(x => x.location === L.HAND).length);
    const extra = Math.min(quota.extra, candidates.filter(x => x.location === L.EXTRA).length);
    let best = -390;
    for (let h = 0; h <= hand; h++) for (let e = 0; e <= extra && h + e <= quota.total; e++) {
      const origins = [...Array<number>(h).fill(L.HAND), ...Array<number>(e).fill(L.EXTRA)];
      if (!origins.length || !this.taxAllows(origins)) continue;
      best = Math.max(best, (this.obs.beyondLock || this.obs.fourLock ? 620 : 377) +
        origins.length * 13 - this.obs.drawCost(origins) * 35);
    }
    return best;
  }

  private soulReady(): boolean {
    if (!this.deckHas(C.zarc, true) || !this.board.some(canReleaseForSoul)) return false;
    // The tribute is paid before choosing fusion materials. Count only cards
    // that can replace it in the fusion pool, and require all four named
    // dragon subfamilies if the wipe is the intended interruption.
    const pool = [...this.deckPool(), ...this.deckPool(true), ...this.hand, ...this.board, ...this.grave,
      ...this.faceExtra, ...this.own.filter(c => c.location === L.BANISHED && face(c))]
      .filter(c => c.code !== C.zarc && !(mx(c) && boss(c)));
    return DRAGON_NAMES.every(name => pool.some(c => set(c, name)));
  }
  private shortBoard(): boolean {
    if (this.board.some(c => !disabled(c) && (
      [C.vortex, C.bagooska, C.dragoon, C.baronne, C.savage, C.crystalWing, C.apollousa, C.sp].some(id => id === c.code) &&
      (c.code !== C.vortex || this.faceExtra.length) &&
      (c.code !== C.dragoon || this.hand.length) &&
      (c.code !== C.bagooska || !!((c.position ?? 0) & P.DEFENSE)) &&
      (c.code !== C.savage || this.used(C.savage, 0) || this.spells.some(x => hasType(x, T.link))) &&
      (c.code !== C.baronne || !this.obs.activatedBaronne.has(key(c))) &&
      (c.code !== C.apollousa || (c.attack ?? 0) >= 800)))) return true;
    if ([...this.spells, ...this.hand].some(c => c.code === C.timegraph && this.unblockedBackrow(c) && !disabled(c)) &&
      [...this.scales, ...this.board].some(c => magician(c) && !protectedFromPop(c))) return true;
    return [...this.spells, ...this.hand].some(c => c.code === C.soul) && this.soulReady();
  }
  private taxAllows(origins: readonly number[], payoff = false): boolean {
    return this.taxRoute([origins], payoff);
  }
  private taxRoute(batches: readonly (readonly number[])[], payoff: boolean): boolean {
    if (!this.obs.taxes.size || !this.ourTurn) return true;
    const cost = batches.reduce((total, batch) => total + this.obs.drawCost(batch), 0);
    return !cost || !this.shortBoard() && this.obs.taxDraws + cost <= (payoff ? 3 : 2);
  }

  private princessRoute(materials: readonly Card[]) {
    const grave = this.grave.filter(c => c.attribute === FIRE && this.obs.canRevive(c));
    if (!grave.length) return -270;
    const remaining = this.board.filter(c => !materials.some(m => same(m, c)));
    const zones = [0, 1, 2, 3, 4].filter(seq => !remaining.some(x => x.sequence === seq));
    const princess = { ...printed(C.princess), location: L.MZ,
      sequence: materials.find(x => x.sequence >= 5)?.sequence ?? materials[0].sequence };
    const taker = remaining.find(x => x.code === C.baronne && !disabled(x) && !this.used(C.baronne, 0));
    const unlock = taker && grave.some(c => c.code !== C.ash) && this.deckPool(true).some(c => c.attribute !== FIRE &&
      grave.some(revived => hasType(c, T.synchro | T.xyz) && this.nonLinkPlan(c.code,
        [...remaining, { ...revived, location: L.MZ, sequence: zones.find(x => x !== princess.sequence) ?? -1 }])));
    const outlet = zones.length > Number(princess.sequence < 5) && grave.some(revived => this.deckPool(true).some(c =>
      c.code !== C.princess && c.attribute === FIRE && hasType(c, T.link) && this.linkPlan(c.code,
        [...remaining, princess, { ...revived, location: L.MZ, sequence: zones.find(x => x !== princess.sequence)! }], [], princess)));
    if (unlock || outlet) return 363;
    const fireTerminal = grave.some(c => c.code !== C.ash && (c.code === C.electrumite &&
      this.faceExtra.length && this.bestPop(C.electrumite) >= 130 ||
      this.state.turn > 1 && (c.attack ?? 0) >= 1800 && this.liveRemoval()));
    return fireTerminal && this.state.turn > 1 && this.foes.length && !this.shortBoard() && zones.length > 1 ? 250 : -270;
  }

  private princessToRelease() {
    return this.fireLocked() && this.board.some(c => c.code === C.princess && !disabled(c)) &&
      this.deckPool(true).some(c => c.attribute !== FIRE && hasType(c, T.synchro | T.xyz) &&
        this.nonLinkPlan(c.code, this.board.filter(x => x.code !== C.princess)));
  }

  private spProtects(c: Card) {
    const source = this.actor().code === C.sp ? this.obs.chains.findLastIndex(link =>
      link.controller === 0 && link.code === C.sp && link.index === 1 && !link.solved) : -1;
    const threat = this.enemy ?? (source > 0 ? this.chains.find(link =>
      link.key === String(this.obs.chains[source - 1].chainIndex) && link.owner === 1 && !link.disabled) : undefined);
    return !!threat && mx(c) && c.controller === 0 &&
      (publicEffectClearsBoard(threat) && boss(c) ||
        (publicEffectThreatensFieldTarget(threat) || publicEffectOnlyNegatesFieldTargets(threat)) &&
        threat.targets?.some(t => same(t, c)) === true);
  }

  private materialValue(c: Card, destination: number): number {
    if (c.controller === 1) return destination === C.goddess ? 220 + this.removal(c, 'send', false) : -Infinity;
    if (destination === C.typhon && disabled(c)) return 150;
    if (c.location === L.MZ && protectedFromPop(c)) return -Infinity;
    if (c.code === C.absolute && hasType(printed(destination), T.link) && this.deckHas(C.vortex, true)) return 280;
    if (c.code === C.bacha && this.grave.some(melodious) && !this.used(C.bacha, -1, L.GY)) return 200;
    if (c.code === C.beyond && this.obs.pendulumCount && this.has(C.exceed, this.board)) return 125;
    if (LINK_BRIDGES.has(c.code)) {
      const uniqueFree = linkedMainZones(c).filter(i => this.linkedFree().includes(i));
      if (!this.obs.pendulumCount && this.faceExtra.length && uniqueFree.length && !LINK_BRIDGES.has(destination)) return -Infinity;
      return this.obs.pendulumCount ? 22 : 3;
    }
    if (c.code === C.ip) return destination === C.sp || destination === C.apollousa || destination === C.goddess ? 165 : -30;
    const preservesSoul = canReleaseForSoul(c) && this.board.filter(canReleaseForSoul).length === 1 &&
      (this.has(C.soul) || this.has(C.soul, this.spells)) && !hasType(printed(destination), T.link) && destination !== C.absolute;
    if (preservesSoul) return -Infinity;
    return 95 + Number(pendulum(c)) * 24 - Math.max(0, c.attack ?? 0) / 75 -
      Number(c.code === C.harmonizing && !hasType(printed(destination), T.synchro)) * 60;
  }
  private forcedCost(c: Card, source: number): number {
    const score = guardBossCostScore(c, source, boss);
    if (score !== undefined) return score;
    return (this.hand.filter(x => x.code === c.code).length > 1 ? 160 : 100) - this.bodyValue(c) / 4;
  }
  private linkPlan(code: number, pool = this.board, selected: readonly Card[] = [], mustUse?: Card, zone = true,
    committed = false): Card[] | undefined {
    const rating = printed(code).link;
    if (!rating || this.fireLocked() && printed(code).attribute !== FIRE) return;
    const score = (c: Card) => this.materialRank(c, code, committed);
    const fullPool = [...selected, ...pool.filter(c => !selected.some(x => same(c, x)))]
      .filter(c => mx(c) && Number.isFinite(score(c)));
    const rule: LinkMaterialRule = { rating, min: code === C.goddess ? 4 : 2, group: g => {
      const group = g as readonly Card[];
      if (selected.some(x => !group.some(c => same(c, x))) || mustUse && !group.some(c => same(c, mustUse))) return false;
      if (zone && !hasLinkSummonZone(this.cards, group)) return false;
      if (code === C.electrumite) return group.every(pendulum);
      if (code === C.ip) return group.every(c => !hasType(c, T.link));
      if (code === C.apollousa) return new Set(group.map(c => c.code)).size === group.length &&
        group.every(c => !hasType(c, T.token));
      if (LINK_BRIDGES.has(code)) return group.some(pendulum) && (code === C.override || group.every(c => hasType(c, T.effect)));
      if (code === C.goddess) return group.every(c => hasType(c, T.effect)) &&
        group.filter(c => c.controller === 1).length <= 1;
      return group.every(c => hasType(c, T.effect));
    } };
    return planLinkMaterials(fullPool, rule, c => score(c) - 100 + (code === C.apollousa ? 60 : 0));
  }
  private synchroLegal(cards: readonly Card[], code: number): boolean {
    const tuners = cards.filter(c => hasType(c, T.tuner));
    if (tuners.length !== 1 || cards.length < 2) return false;
    const tuner = tuners[0];
    const others = cards.filter(c => c !== tuner);
    if (cards.some(c => c.code === C.harmonizing) && cards.some(c => !magician(c))) return false;
    if (code === C.crystalWing && !others.every(c => hasType(c, T.synchro))) return false;
    if (code === C.supremeClearWing && !others.every(c => pendulum(c) && c.attribute === DARK)) return false;
    if (code === C.wing && (tuner.attribute !== DARK || others.length !== 1 || !set(others[0], 0x2017))) return false;
    return true;
  }
  private solblazeCost(c: Card, source?: Card): boolean {
    return c.controller === 0 && c.location === L.GY && (!source || !same(source, c)) &&
      hasType(c, T.monster) && hasType(c, T.fusion | T.synchro | T.xyz | T.pendulum);
  }
  private nonLinkPlan(code: number, candidates = this.board, fixed: readonly Card[] = [], committed = false): Card[] | undefined {
    const target = printed(code);
    const value = (c: Card) => this.materialRank(c, code, committed);
    const pool = candidates.filter(c => !fixed.some(m => same(m, c)) && Number.isFinite(value(c)));
    let best: Card[] | undefined;
    let bestScore = -Infinity;
    const consider = (cards: Card[]) => {
      if (cards.some(c => !Number.isFinite(value(c)))) return;
      const score = cards.reduce((n, c) => n + value(c) - 150, 0);
      if (score > bestScore) { best = cards; bestScore = score; }
    };
    if (hasType(target, T.synchro)) {
      groups(pool, Math.max(0, 2 - fixed.length), Math.max(0, 6 - fixed.length), g => {
        const materials = [...fixed, ...g];
        if (materials.reduce((n, c) => n + (c.level ?? 0), 0) === target.level && this.synchroLegal(materials, code))
          consider(materials);
      });
    } else if (hasType(target, T.xyz)) {
      const ordinary = pool.filter(c => c.level === target.rank);
      if (fixed.length <= 2 && fixed.every(c => c.level === target.rank)) groups(ordinary, 2 - fixed.length, 2 - fixed.length, g => {
        const mats = [...fixed, ...g];
        if (mats.some(c => c.code === C.harmonizing) && mats.some(c => !magician(c))) return;
        if (code === C.rebellionXyz && !mats.every(pendulum)) return;
        if ((code === C.rebellion || code === C.raging) && !mats.every(c => c.race === DRAGON)) return;
        consider(mats);
      });
      if (fixed.length <= 1 && code === C.overlord) {
        for (const c of (fixed.length ? fixed : pool).filter(x => hasType(x, T.xyz) && set(x, 0x13b) &&
          !this.obs.rebellionXyzThisTurn.has(key(x)))) consider([c]);
      }
      if (!fixed.length && code === C.typhon) {
        const highest = Math.max(...this.board.map(c => c.attack ?? 0));
        for (const c of pool.filter(x => (x.attack ?? 0) === highest)) consider([c]);
      }
    }
    return best;
  }

  private special(c: Card, required?: Card): number {
    const id = c.code;
    if (this.fireLocked() && c.attribute !== FIRE || this.obs.beyondLock) return -450;
    if (!pendulum(c) && this.board.some(x => this.obs.solblazeBodies.has(key(x)))) return -450;
    const guard = guardTurnOneExtraSummon(id, this.state.turn);
    if (guard !== undefined) return guard;
    if (c.location !== L.EXTRA) return -200;
    if (this.has(id, this.board) && ![C.bacha, C.beyond].some(x => x === id)) return -320;
    if (hasType(c, T.link)) {
      const pool = id === C.goddess ? [...this.board, ...this.foeMonsters] : this.board;
      const plan = this.linkPlan(id, pool, [], required);
      if (!plan) return -460;
      const floatVortex = plan.some(x => x.code === C.absolute) && this.deckHas(C.vortex, true);
      const beforePendulum = !this.obs.pendulumCount && !this.obs.beyondLock;
      const readyScales = this.bestPair(this.hand) >= (this.obs.fourLock ? 135 : 120);
      const usefulBridge = beforePendulum && (this.faceExtra.length || plan.some(pendulum)) &&
        (readyScales || !this.obs.fourLock && this.emptyPZones().length > 0);
      const needArrow = this.linkedFree().length < 2;
      if (!this.taxAllows([L.EXTRA], floatVortex || id === C.apollousa || id === C.sp)) return -370;
      if (floatVortex && this.taxRoute([[L.EXTRA], [L.EXTRA]], true)) {
        return id === C.exceed ? 532 : id === C.sp ? 526 : id === C.apollousa ? 524 : 492;
      }
      if (floatVortex && this.obs.taxes.size && id !== C.sp && id !== C.apollousa) return -330;
      switch (id) {
        case C.electrumite:
          return usefulBridge && needArrow && !this.obs.taxes.size ? 464 :
            this.obs.pendulumCount && this.has(C.astrograph) && !this.used(id, 1) && this.bestPop(id) > 0 ? 324 : -135;
        case C.beyond:
          return usefulBridge && needArrow && !this.obs.taxes.size && !this.has(id, this.board) ? 438 : -180;
        case C.exceed:
          return usefulBridge && needArrow && !this.obs.taxes.size ? 429 :
            this.faceExtra.length && !this.used(id, 0) && (this.ourTurn || this.enemy) ? 366 : -130;
        case C.override:
          return usefulBridge && needArrow && !this.obs.taxes.size ? 451 :
            this.ourTurn && !this.used(id, 0) && this.bestPop(id) > 0 ? 407 : -170;
        case C.apollousa:
          return plan.length >= 3 || required ? 419 + plan.length * 5 :
            this.board.length >= 3 && (!beforePendulum || this.bestPair(this.hand) < 125) ? 382 : -145;
        case C.ip: return beforePendulum && this.bestPair(this.hand) >= 125 ? -90 :
          this.deckHas(C.sp, true) && this.board.length > plan.length ? 360 : -165;
        case C.sp:
          return this.foes.length || this.foeGrave.length || required ? 392 : this.board.length >= 3 ? 315 : -130;
        case C.access: return this.foes.length || this.state.turn > 1 && this.state.phase === MAIN1 ? 445 : -140;
        case C.goddess: return plan.some(x => x.controller === 1 && this.removal(x, 'send', false) >= 65) ? 471 : -230;
        case C.princess: return this.taxRoute([[L.EXTRA], [L.GY]], true) ? this.princessRoute(plan) : -270;
      }
    }
    const payoff = boss(c) || id === C.absolute;
    if (!this.taxAllows([L.EXTRA], payoff)) return -480;
    if (hasType(c, T.synchro | T.xyz)) {
      const plan = this.nonLinkPlan(id);
      if (!plan) return -460;
      switch (id) {
        case C.baronne: return 474;
        case C.savage: return this.grave.some(x => hasType(x, T.link)) ? 477 : -150;
        case C.crystalWing: return 455;
        case C.supremeClearWing: return this.foeMonsters.length ? 490 : 385;
        case C.clearWing: case artworkCode(C.clearWing): return 411;
        case C.solblaze: return this.grave.some(pendulum) || this.faceExtra.length ? 412 : 314;
        case C.wing: return this.foeMonsters.length ? 422 : 290;
        case C.meteorburst: return this.state.turn > 1 || this.deckHas(C.absolute, true) ? 350 : -130;
        case C.bagooska: return this.obs.taxes.size ? 497 :
          this.state.turn === 1 && !this.shortBoard() && (this.obs.pendulumCount || this.bestPair(this.hand) < 125) ? 345 : -200;
        case C.absolute: {
          if (!this.deckHas(C.vortex, true)) return -180;
          if (!this.taxRoute([[L.EXTRA], [L.EXTRA], [L.EXTRA]], true)) return -260;
          const simulated = { ...printed(C.absolute), location: L.MZ, sequence: plan[0].sequence, position: 1 };
          const after = this.board.filter(x => !plan.some(m => same(m, x)));
          const outlet = this.deckPool(true).some(x => hasType(x, T.link) && x.code !== C.ip &&
            !!this.linkPlan(x.code, [...after, simulated], [], simulated, false));
          return outlet ? 456 : this.state.phase === MAIN2 || this.state.turn === 1 && !this.obs.taxes.size ? 316 : -170;
        }
        case C.rebellionXyz: return this.foeMonsters.length && this.state.turn > 1 ? 417 : -165;
        case C.rebellion: return this.deckHas(C.overlord, true) && this.state.turn > 1 ? 408 : -170;
        case C.overlord: return this.state.turn > 1 && plan.length === 1 ? 467 : -190;
        case C.raging: return this.foeMonsters.length >= 2 && this.state.turn > 1 ? 387 : -180;
        case C.typhon: return this.foes.length && this.state.turn > 1 && !this.shortBoard() ? 204 : -260;
        default: return -280;
      }
    }
    if (id === C.destruction) {
      return this.deckHas(C.dragoon, true) && (this.has(C.gaze) || this.deckHas(C.gaze)) &&
        this.board.some(x => !boss(x) && darkSpellcaster(x) && (x.level ?? 0) >= 6) ? 503 : -280;
    }
    if (id === C.supremeVenom && this.ourTurn) {
      const bodies = this.board.filter(x => face(x) && pendulum(x) && (x.attribute ?? printed(x.code).attribute) === DARK && !protectedFromPop(x));
      let best = -280;
      groups(bodies, 2, 2, materials => {
        const field = this.board.filter(x => !materials.some(m => same(m, x)));
        const source = { ...c, location: L.MZ, sequence: materials[0].sequence, position: P.ATTACK };
        const copy = Math.max(0, ...[...field, ...this.foeMonsters, ...this.grave, ...this.foeGrave].map(x => this.venomCopyValue(x, source, field)));
        const lethal = copy > 0 && this.battleLethal([...field, source], this.foeMonsters, true);
        const hasAbsolute = this.deckHas(C.absolute, true) && this.deckHas(C.vortex, true) && materials.every(x => x.level === 7);
        if (lethal) best = Math.max(best, 920);
        else if (copy >= 80) best = Math.max(best, 364 + Math.min(155, copy) - (hasAbsolute ? 50 : 0));
      });
      return best;
    }
    return -280;
  }

  private normal(c: Card): number {
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined) return guard;
    if (!this.ourTurn || this.obs.normal || this.obs.beyondLock) return -320;
    if (this.obs.drawCost([L.HAND], true) && (this.shortBoard() || this.obs.taxDraws + this.obs.drawCost([L.HAND], true) > 2)) return -320;
    if (this.deckHas(C.ostinato) && this.has(C.ostinato) && !this.board.length && !this.obs.taxes.size) return -90;
    switch (c.code) {
      case C.joker: return this.obs.droll ? 187 : 453;
      case C.refrain: return this.deckHas(C.couplet) && !this.obs.droll ? 452 : 190;
      case C.darkwurm: return this.deckHas(C.zero) || this.deckHas(C.gate) ? 429 : 219;
      case C.lightwurm: return this.faceExtra.some(x => set(x, 0xf8)) ? 452 : 230;
      case C.valet: return this.variant === 'pure' ? 419 : 205;
      case C.synchron: return this.grave.some(x => overrideFamily(x) && (x.level ?? 9) <= 3) ? 369 : 168;
      default:
        return pendulum(c) && c.code !== C.harmonizing && (this.board.length || this.state.turn > 1) &&
          (this.bestPair(this.hand) < 125 || c.code !== C.arc && (c.attack ?? 0) >= 1500) ? 170 + (c.attack ?? 0) / 80 : -148;
    }
  }
  private pendingCounter(): number {
    if (!this.enemy || this.enemy.disabled) return -200;
    if (isDrawTax(this.enemy.card)) return this.ourTurn && this.enemyDrawWillMatter(this.enemy.card) ? 191 : -110;
    const value = assessPublicEffect(this.enemy, this.context()).priority;
    return value >= 48 ? 125 + value : -90;
  }
  private calledTarget(candidates: readonly Card[] = this.foeGrave, selecting = false) {
    const chain = this.obs.chains;
    const called = selecting ? chain.findLastIndex(link => link.controller === 0 && link.code === C.called && !link.solved) : -1;
    const respondingTo = called < 0 ? chain : chain.slice(0, called);
    if (!selecting && !this.enemy) return;
    const source = respondingTo.findLast(link => link.controller === 1 && !link.solved && !link.negated);
    if (!source) return;
    const revival = calledRevivalTargetInstance(printed(C.called), {
      cards: [...candidates], chains: this.chains.filter(link => Number(link.key) <= source.chainIndex),
    });
    if (revival) return revival;
    if (!candidates.some(c => c.controller === 1 && c.location === L.GY && c.code === source.code)) return;
    return { code: source.code, controller: 1, location: L.GY, sequence: source.location === L.GY ? source.sequence : -1 };
  }

  private coupletTarget(c: Card): number {
    if (c.controller !== 0 || c.code !== C.refrain || c.location !== L.HAND && c.location !== L.GY ||
        c.location === L.GY && !this.obs.canRevive(c) || this.fireLocked()) return -Infinity;
    const cost = this.obs.drawCost([c.location]);
    return 500 - cost * 100 + Number(c.location === L.GY) * 10;
  }
  private enemyDrawWillMatter(code: number): boolean {
    if (this.shortBoard()) return false;
    return code === C.maxx || this.hand.some(c => c.code === C.ostinato || c.code === C.concerto || c.code === C.shrine) ||
      this.faceExtra.length > 0 || this.board.length >= 2 || this.has(C.gate);
  }
  private handTrap(c: Card): number {
    const id = c.code;
    if ([C.maxx, C.fuwalos, C.droll].some(code => code === id) &&
      !guardHandTrapPhase(id, this.ourTurn, this.state.phase, this.state.phase === END)) return -350;
    if (id === C.fuwalos) return !this.obs.droll && !this.board.length && !this.spells.length ? 174 : -200;
    if (id === C.maxx) return !this.obs.droll && (this.state.phase <= MAIN1 || this.enemy && publicEffectSpecialSummons(this.enemy)) ? 185 : -220;
    if (id === C.droll) return !this.obs.droll && this.state.phase !== END ? 173 : -260;
    if (isDrawTax(id)) return drawHandTrapScore(c, this.utility(), { drawLocked: this.obs.droll,
      ownDrawTaxActive: false, opponentDrawTaxActive: this.obs.taxes.size > 0, canContinueWithoutSearch: false }) ?? -220;
    return standardHandTrapScore(c, this.utility(), {
      stopDraw: () => this.enemyDrawWillMatter(this.enemy?.card ?? C.maxx),
      protectBoard: this.shortBoard(), preserveLightRoute: false, priorityFieldTargets: BOSSES,
      minimumAshThreat: 48, minimumFieldThreat: 55,
    }) ?? -220;
  }
  private fourSearchViable(c: Card, hand = this.hand, allowBeyond = true): boolean {
    if (this.obs.pendulumCount || this.obs.droll || this.obs.fourLock) return false;
    const scales = this.scales.filter(x => x.code !== C.fourHeavenly);
    const candidates = this.deckPool().filter(x => pendulum(x) && (x.baseAttack ?? 2000) <= 1500 && (x.baseAttack ?? 0) >= 0);
    const remaining = hand.filter(x => !same(x, c));
    return candidates.some(x => this.bestPair([...remaining, x], scales) >= 135 &&
      [...remaining, ...this.faceExtra, c].some(y => pendulum(y) && (y.level ?? 0) >= 4)) &&
      (!allowBeyond || !this.obs.beyondLock);
  }
  private beyondSearch(c: Card): boolean {
    if (this.obs.pendulumCount || this.obs.beyondLock || this.obs.droll || (this.state.lp[0] ?? 0) <= 1200 ||
      c.location === L.MZ && c.sequence < 5) return false;
    // Search resolves into a temporary monster-effect and scale lock. A hand
    // starter that still has to trigger is worth more than a redundant search.
    const now = this.bestPair(this.hand);
    const outstanding = !this.obs.normal && this.hand.some(x => (x.code === C.joker || x.code === C.refrain) && this.normal(x) > 0) ||
      this.has(C.gate) && this.has(C.zero, this.scales) && !this.used(C.gate, 0);
    if (now >= 175 || outstanding) return false;
    const candidates = this.deckPool().filter(pendulum);
    return candidates.some(x => {
      const hand = [...this.hand, x];
      const pair = this.bestPair(hand);
      return pair >= 140 && (this.scales.length === 2 ? this.pendulumCandidates().length > 0 :
        this.hand.some(pendulum) || this.faceExtra.length > 0);
    });
  }

  private pop(c: Card, source: number): number {
    if (c.controller !== 0 || !isField(c) || !face(c) || c.code === source) return -Infinity;
    if (protectedFromPop(c) || guardBossCostScore(c, source, protectedFromPop) !== undefined) return -Infinity;
    if (source === C.override && protectedFromOverride(c)) return -Infinity;
    if (source === C.sorcerer) {
      if (inPZone(c) && this.bestPair(this.hand, this.scales.filter(x => !same(x, c))) < 150) return -Infinity;
      if (!inPZone(c) && (c.location !== L.MZ || this.board.length < 2 ||
        LINK_BRIDGES.has(c.code) || c.code === C.ip || (c.attack ?? 0) > 1500)) return -Infinity;
    }
    if (c.code === C.doubleIris && !this.used(c.code, 1) && (this.deckHas(C.timegraph) || this.deckHas(C.stargraph))) return 270;
    if (c.code === C.purplePoison && this.liveRemoval()) return 238;
    const arcLive = c.code !== C.arc && oddEyes(c) && this.has(C.arc, this.scales) && !this.used(C.arc, 0) &&
      this.taxAllows([L.DECK]);
    if (arcLive) {
      const replaceable = source === C.override && inPZone(c) &&
        this.bestPair(this.hand, this.scales.filter(x => !same(x, c))) >= 150;
      return 255 + Number(inPZone(c) && this.obs.pendulumCount > 0) * 10 + Number(replaceable) * 20;
    }
    if (inPZone(c)) {
      const remaining = this.scales.filter(x => !same(x, c));
      const pair = this.bestPair(this.hand, remaining);
      const replacing = source === C.electrumite && this.faceExtra.some(x => x.code !== c.code &&
        this.bestPair([...this.hand, x], remaining) >= 150);
      if (!this.obs.pendulumCount && pair < 150 && !replacing) return -210;
      return pendulum(c) ? 128 + Number(replacing) * 35 : -55;
    }
    if (c.code === C.absolute && this.deckHas(C.vortex, true)) return 229;
    if (LINK_BRIDGES.has(c.code) || c.code === C.ip || c.code === C.stargraph) return -190;
    if (c.code === C.gentrude && this.emptyPZones().length) return 178;
    const score = pendulum(c) && (this.has(C.astrograph) || this.has(C.starfrost) || source === C.electrumite ||
      source === C.override && this.obs.pendulumCount > 0) ? 135 : c.location === L.MZ ? 22 : -115;
    return source === C.override && c.location === L.MZ ? score - Math.max(0, c.attack ?? 0) / 150 : score;
  }
  private bestPop(source: number): number { return Math.max(-Infinity, ...[...this.spells, ...this.board].map(c => this.pop(c, source))); }
  private accessCost(c: Card): number {
    if (c.controller !== 0 || !hasType(c, T.link) || c.attribute && this.obs.accessBanishAttributes.has(c.attribute))
      return -Infinity;
    if (c.location === L.GY) return 450 + Number(c.code !== C.electrumite) * 25;
    if (!mx(c) || c.code === C.access || protectedFromPop(c)) return -Infinity;
    return this.materialValue(c, C.access);
  }
  private quickLink(c: Card): boolean {
    if (!this.foes.length || this.ourTurn) return false;
    const targets = [C.sp, C.apollousa, C.goddess].filter(id => this.deckHas(id, true));
    return targets.some(id => this.linkPlan(id, id === C.goddess ? [...this.board, ...this.foeMonsters] : this.board, [], c)) &&
      (!!this.enemy || this.foeMonsters.some(x => this.removal(x, 'banish') >= 60) || this.state.phase === END);
  }
  private shouldSoul(): boolean {
    const urgent = this.enemy && publicEffectClearsBoard(this.enemy);
    return this.soulReady() && (this.foes.filter(c => this.removal(c, 'destroy', false) > 0).length >= 2 ||
      !!urgent && this.foes.length > 0) && this.taxAllows([L.EXTRA], true);
  }
  private summonEffect(score: number, origins: readonly number[], payoff = false): number {
    return this.freeMain() > 0 && this.taxAllows(origins, payoff) ? score : -260;
  }

  private absoluteRevive(c: Card) {
    return c.controller === 0 && oddEyes(c) && (c.location === L.HAND || c.location === L.GY) &&
      ![C.revolution, C.pendulumgraph, C.gravity, C.phantasma].some(x => x === c.code) &&
      (c.location === L.GY || !hasType(c, T.fusion | T.synchro | T.xyz | T.ritual)) && this.obs.canRevive(c) &&
      (!this.fireLocked() || c.attribute === FIRE) && this.freeMain() > 0 && this.taxAllows([c.location], true);
  }

  private absoluteWindow() {
    if (!this.battle || !this.obs.attacker) return -205;
    const attacker = this.cards.find(c => same(c, this.obs.attacker!));
    if (!attacker) return -205;
    const target = this.cards.find(c => this.obs.defender && same(c, this.obs.defender));
    const summon = [...this.hand, ...this.grave].filter(c => this.absoluteRevive(c));
    if (attacker.controller === 1) {
      const defending = target && !!((target.position ?? P.ATTACK) & P.DEFENSE);
      const opponentPower = Math.max(0, attacker.attack ?? 0);
      const power = target ? (defending ? target.defense : target.attack) ?? 0 : 0;
      const damage = defending ? 0 : opponentPower - power;
      const losesTarget = target && (opponentPower > power || !defending && opponentPower === power);
      const lethal = damage >= this.state.lp[0];
      return lethal || losesTarget && (protectedFromPop(target) || summon.length > 0 && power >= 1500) ?
        388 + (lethal ? 130 : 0) : !target && summon.length && damage >= 1800 ? 317 : -205;
    }
    if (!this.ourTurn || !summon.length || this.battleLethal(this.board, this.foeMonsters, this.obs.piercing,
        { card: attacker, target, counted: true })) return -205;
    const currentDamage = target && !this.safeBattle(attacker, target) ? 0 : this.battleDamage(attacker, target);
    const open = [0, 1, 2, 3, 4].find(i => !this.board.some(c => c.sequence === i))!;
    return Math.max(-205, ...summon.map(c => {
      const body = { ...c, location: L.MZ, sequence: open, position: P.ATTACK };
      const bounce = c.code === C.vortex && this.foeMonsters.some(x => face(x) && (x.position ?? 1) & P.ATTACK &&
        this.removal(x, 'return') >= 65);
      const bodies = [...this.board, body];
      const damage = this.foeMonsters.length ? Math.max(0, ...this.foeMonsters.map(x =>
        this.safeBattle(body, x) ? this.battleDamage(body, x) : 0)) : this.obs.noDirect ? 0 : this.battleDamage(body);
      if (this.battleLethal(bodies) || bounce && (!target || !this.safeBattle(attacker, target))) return 483;
      return damage > currentDamage + 500 ? 388 : -205;
    }));
  }

  private venomCopyValue(c: Card, venom: Card, field = this.board) {
    if (!(c.location === L.GY || c.location === L.MZ && face(c)) || !hasType(c, T.monster) || same(c, venom)) return -Infinity;
    const removal = Math.max(0, ...this.foes.map(x => this.removal(x)));
    switch (c.code) {
      case C.baronne: return 70 + removal;
      case C.revolution: {
        const loss = this.spells.length * 25 + field.filter(x => !same(x, venom)).reduce((sum, x) =>
          sum + (boss(x) ? 170 : 42), 0);
        return 70 + Math.max(0, this.foes.reduce((sum, x) => sum + this.removal(x, 'return', false), 0) - loss) / 2;
      }
      case C.oddEyes: return 65 + Number(this.foeMonsters.some(x => this.battleDamage(venom, x, true) > 0)) * 40;
      default: return 8 + Number(c.controller === 1 && c.location === L.GY) * 7;
    }
  }

  private inferEffect(c: Card, opcode: number): number {
    const trigger = opcode === 12;
    const idle = opcode === 11;
    const fresh = this.obs.recentSpecials.some(x => x.code === c.code && same(x, c));
    const onScale = inPZone(c);
    switch (c.code) {
      case C.electrumite:
        return idle ? 1 : fresh && !this.used(c.code, 0) ? 0 :
          this.obs.scaleLeft || this.used(c.code, 0) ? 2 : 0;
      case C.beyond:
        return fresh ? 0 : this.obs.lastSpecialWasPendulum || c.sequence < 5 || this.used(c.code, 0) ? 1 : 0;
      case C.exceed:
        return trigger || fresh && !this.used(c.code, 0) ? 0 : 1;
      case C.baronne:
        return idle ? 0 : trigger || this.state.phase === STANDBY ? 2 : 1;
      case C.savage:
        return trigger || fresh && !this.used(c.code, 0) && !this.obs.chains.length ? 0 : 1;
      case C.vortex:
        // Its two Lua effects have no Stringid. EffectYn is the summon trigger.
        // An active chain alone supplies no evidence of a summon trigger.
        return (trigger && (!this.obs.chains.length || fresh) || !this.obs.chains.length && fresh) &&
          !this.used(c.code, 0) ? 0 : 1;
      case C.gentrude:
        return onScale ? 0 : idle && c.location === L.EXTRA ? 2 : 1;
      case C.starvingVenom:
        return idle ? 1 : c.location === L.MZ ? 0 : 2;
      case C.stargazer:
        return onScale ? 4 : c.location === L.HAND ? 0 : trigger ? 1 : 2;
      case C.sp:
        return trigger || fresh && !this.obs.chains.length ? 0 : 1;
      case artworkCode(C.clearWing):
        return this.enemy?.location === L.MZ && this.foeMonsters.some(x =>
          x.code === this.enemy?.card && x.sequence === this.enemy.sequence && (x.level ?? 0) >= 5) ? 0 : 1;
      case C.oddEyes:
        return this.state.phase === END ? 1 : 0;
      case C.phantom:
        return onScale ? 0 : 1;
      case C.dissolver:
        return onScale ? 0 : c.location === L.HAND ? 1 : -1;
      case C.phantasma:
        return onScale ? 0 : c.location === L.HAND ? 1 : 2;
      case C.synchron:
        return onScale ? 0 : trigger ? 1 : 2;
      case C.wing:
        return onScale ? 0 : c.location !== L.MZ ? 3 : this.battle ? 2 : 1;
      case C.venom:
        return onScale ? 3 : c.location !== L.MZ ? 2 : idle ? 0 : 1;
      case C.solblaze: case C.princess:
        return c.location === L.GY ? 1 : 0;
      case C.access: case C.goddess:
        return trigger || fresh && !this.used(c.code, 0) && !idle ? 0 : 1;
      case C.supremeClearWing:
        return c.location === L.GY ? 2 : this.battle ? 1 : 0;
      case C.dragoon: case C.override:
        return idle ? 0 : 1;
      case C.rebellionXyz:
        return !onScale && c.location !== L.MZ ? 1 : -1;
      case C.rebellion: case C.raging: case C.overlord:
        return !onScale && c.location !== L.MZ ? 2 : -1;
      case C.ostinato:
        return this.state.phase === END ? 0 : -1;
      case C.typhon: return 1;
      default: return -1; // Location-based and single-effect cases in effect().
    }
  }

  private unblockedBackrow(c: Card): boolean {
    if (c.location === L.SZ) return !this.obs.impermColumns.has(spellColumn(c.sequence));
    if (c.location !== L.HAND || hasType(c, T.monster) || pendulum(c) || c.code === C.iris) return true;
    return [0, 1, 2, 3, 4].some(seq => !this.obs.impermColumns.has(seq) &&
      !this.spells.some(x => spellColumn(x.sequence) === seq));
  }

  private skillDrainDisables(c: Card): boolean {
    return c.location === L.MZ && FIELD_EFFECTS_WITH_COST.has(c.code) &&
      this.cards.some(trap => trap.code === CONTROL_TRAPS.skillDrain && trap.location === L.SZ &&
        face(trap) && !disabled(trap) && !this.obs.impermColumns.has(
          trap.controller === 0 ? spellColumn(trap.sequence) : 4 - spellColumn(trap.sequence)) &&
        !this.obs.chains.some(link => link.code === trap.code && same(link, trap) && !link.solved));
  }

  private effect(c: Card, index: number, strict: boolean): number {
    const id = c.code, loc = c.location;
    const scale = inPZone(c), opponent = !this.ourTurn;
    const search = !this.obs.droll;
    const summons = (score: number, origin = L.DECK as number, payoff = false) => this.summonEffect(score, [origin], payoff);
    const negate = () => this.pendingCounter();
    const yes = (ok: unknown, score: number) => ok ? score : -205;
    const unknown = () => strict && (index >= 0 || !KNOWN_CARDS.has(id)) ?
      fail(`未映射效果 ${id} / ${index} / 区域 ${loc}`) : -490;

    if (disabled(c) && isField(c) || this.skillDrainDisables(c) || !this.unblockedBackrow(c)) return -380;
    if (id === C.ash || id === C.imperm || isDrawTax(id) || id === C.droll || id === C.ogre)
      return this.handTrap(c);
    if (this.obs.beyondLock && (hasType(c, T.monster) || scale) ||
      this.obs.fourLock && loc === L.MZ && hasType(c, T.monster)) return -430;
    const genericGuard = guardGenericEffectYn(id, index < 0 ? 0 : id * 16 + index, {
      hasFoeFaceUpMonster: this.foeMonsters.some(face), hasFoeAnyCard: this.foes.length > 0, foeGyLength: this.foeGrave.length,
    });
    if (genericGuard === false && !(id === C.sp && index === 1)) return -320;
    switch (id) {
      case C.shrine: case C.foolish:
        return yes(!this.board.length && !this.has(C.darkwurm, this.grave) && this.deckHas(C.darkwurm) &&
          !this.used(C.darkwurm, 2) && this.taxAllows([L.GY]), 589);
      case C.darkwurm:
        if (index === 2 || index === -1 && loc === L.GY) return !this.board.length ? summons(583, L.GY) : -260;
        if (index === 1 || index === -1 && loc === L.MZ) return yes(search, 475);
        if (index === 0 || index === -1 && scale) return yes(!this.board.length && !this.scales.some(x => x.code === C.zero) &&
          this.emptyPZones().length && this.deckHas(C.zero) && this.bestPair(this.hand.filter(x => x.code !== C.darkwurm), []) < 135 &&
          this.hand.some(x => x.attribute === DARK && x.level === 4 && pendulum(x)), 336);
        return unknown();
      case C.gate:
        if (index === 0 || index === -1 && loc === L.HAND) return summons(547, L.HAND);
        if (index === 1 || index === -1 && loc === L.MZ) return yes(search, 539);
        if (index === -1 && scale) {
          const other = this.scales.find(x => !same(c, x));
          return yes(this.replacementPool(id).length && (!this.has(C.zero, this.scales)) &&
            (this.deckHas(C.zero) || this.has(C.zero)) &&
            (this.hand.some(x => x.code === C.gate) || !other || this.scaleScore(other, printed(C.zero)) >= 135), 476);
        }
        return unknown();
      case C.zero:
        if (index === 0 || index === -1 && scale) return yes(search && this.deckHas(C.oddFusion) && this.obs.pendulumCount, 158);
        if (index === 1 || index === -1 && loc === L.MZ)
          return yes(this.bestPop(id) >= 135 && this.taxAllows([L.EXTRA]) && !this.has(C.absolute, this.board) &&
            !this.board.some(x => x.code !== id && x.level === 7), 294);
        if (index === 2 || index === -1) return yes(this.emptyPZones().length && this.scaleFromCandidates(c, { code: id, index }) >= 0, 330);
        return unknown();
      case C.joker: return yes(search && (index === 0 || index === -1), 502);
      case C.lightwurm:
        if (index === 0 || index === -1 && scale) return yes(this.obs.pendulumCount && this.has(C.zarc, this.board), summons(265));
        if (index === 1 || index === -1 && loc === L.MZ) return yes(this.faceExtra.some(x => set(x, 0x10f8) || set(x, 0x20f8)), 477);
        if (index === 2 || index === -1 && loc === L.EXTRA) return 499;
        return unknown();
      case C.wisdom:
        if (scale && index === -1) {
          const other = this.scales.find(x => !same(x, c));
          return yes(other && (magician(other) || performapal(other)) && this.replacementPool(id).some(x =>
            this.scaleScore(other, x) > Math.max(135, this.scaleScore(other, c) + 12)), 512);
        }
        if (index === 1) return yes(this.scales.some(x => this.scale(x) !== PRINTED[x.code]?.[2]), 105);
        return unknown();
      case C.oaf:
        if (index === 0 || index === -1 && scale) return yes(this.faceExtra.some(x => magician(x) || oddEyes(x)), 433);
        if (index === 1 || index === -1 && loc === L.MZ) return 420;
        return unknown();
      case C.harmonizing:
        return yes(index <= 0 && this.deckPool().some(x => magician(x) && x.code !== id), summons(614));
      case C.doubleIris:
        if (index === 1 || index === -1 && !scale) return yes(search, 560);
        if (index === 0 || index === -1 && scale) return yes(this.state.turn > 1 &&
          (this.deckHas(C.timegraph) || this.deckHas(C.stargraph) || this.foeMonsters.some(face)) &&
          (this.obs.pendulumCount || this.bestPair(this.hand, this.scales.filter(x => x.code !== id)) >= 145), 417);
        return unknown();
      case C.purplePoison:
        if (index === 1 || index === -1 && !scale) return yes(this.liveRemoval(), 499);
        if (index === 0 || index === -1 && scale) return yes(this.battle, 402);
        return unknown();
      case C.astrograph:
        if (index === 3 || index === -1 && loc === L.HAND) return summons(581, L.HAND);
        if (index === 5 || index === -1 && loc === L.MZ) return yes(this.deckHas(C.zarc, true) &&
          (this.foes.length >= 2 || !this.shortBoard()), 522);
        if (index === 0 || index === -1 && scale) return -240;
        return unknown();
      case C.starfrost:
        if (index === 1 || index === -1 && loc === L.HAND) return summons(576, L.HAND);
        if (index === 2 || index === -1 && loc === L.MZ) {
          const liveFusion = this.deckHas(C.vortex, true) || this.deckHas(C.venom, true) || this.deckHas(C.starvingVenom, true);
          return yes(liveFusion && (opponent ? !!this.enemy && this.foeMonsters.length > 0 : !!this.foeMonsters.length || !this.shortBoard()) &&
            this.taxAllows([L.EXTRA], true), 454);
        }
        if (index === 0 || index === -1 && scale) return yes(this.replacementPool(id).some(x =>
          this.scaleFromCandidates(x, { code: id, index }) > this.bestPair(this.hand) + 10), 334);
        return unknown();
      case C.stargazer:
        if (index === 0 || index === -1 && loc === L.HAND) return summons(448, L.HAND);
        if (index === 1) return yes(search, 530);
        if (index === 2) return yes(this.bestPop(id) > 110, 437);
        if (index === 4 || index === -1 && scale) return negate();
        return unknown();
      case C.wings:
        return yes(search || this.emptyPZones().length && this.deckHas(C.zero), 546);
      case C.stargraph:
        return yes(search || !face(c), loc === L.HAND ? 306 : 440);
      case C.timegraph:
        return yes(this.liveRemoval() && [...this.scales, ...this.board].some(x => magician(x) && !boss(x)) &&
          (this.ourTurn || this.enemy || this.foeMonsters.some(x => this.removal(x) >= 55) || this.state.phase === END), 291);
      case C.soul: return yes(this.shouldSoul(), opponent ? 408 : 510);
      case C.electrumite:
        if (index === 0) return 572;
        if (index === 1) return yes(this.faceExtra.length && this.bestPop(id) > 0, this.obs.pendulumCount ? 447 : 560);
        if (index === 2) return yes(search, 543);
        return unknown();
      case C.beyond:
        if (index === 0) return yes(this.beyondSearch(c), 493);
        if (index === 1) return yes(this.liveRemoval('destroy', 2) || this.liveRemoval() && this.bestPop(id) >= 145, 479);
        return unknown();
      case C.exceed:
        if (index === 0) return yes(this.faceExtra.length, 502);
        if (index === 1) return yes(this.scales.length === 2 && (!opponent || !!this.enemy || this.state.phase === END) &&
          (this.has(C.absolute, this.board) || !opponent || this.hand.some(x => boss(x))), summons(408, L.HAND));
        return unknown();
      case C.absolute:
        if (index === 1 || index === -1 && loc === L.GY)
          return yes(this.deckHas(C.vortex, true) && this.taxAllows([L.EXTRA], true), 631);
        if (index === 0 || index === -1 && loc === L.MZ) return this.absoluteWindow();
        return unknown();
      case C.vortex:
        if (index === 0) return yes((this.p.opcode !== 16 || !this.obs.chains.length) &&
          this.foeMonsters.some(x => face(x) && !!((x.position ?? 1) & P.ATTACK) && this.removal(x, 'return') > 0), 490);
        if (index === 1) return yes(this.obs.chains.at(-1)?.controller === 1 && this.enemy && this.faceExtra.length, negate());
        return unknown();
      case C.baronne:
        if (index === 0) return yes(this.liveRemoval() || this.bestPop(id) >= 230 || this.princessToRelease(), 506);
        if (index === 1) return yes(!this.obs.activatedBaronne.has(key(c)), negate());
        if (index === 2) return yes(this.obs.activatedBaronne.has(key(c)) && this.taxAllows([L.GY], true) &&
          this.grave.some(x => x.code === C.vortex || x.code === C.dragoon || x.code === C.crystalWing), 402);
        return unknown();
      case C.savage:
        if (index === 0) return yes(this.grave.some(x => hasType(x, T.link)), 594);
        if (index === 1) return negate();
        return unknown();
      case C.crystalWing: case C.apollousa:
        return this.enemy ? negate() : -202;
      case artworkCode(C.clearWing): {
        const enemy = this.enemy;
        const source = enemy && this.foes.find(x => x.code === enemy.card &&
          x.location === enemy.location && x.sequence === enemy.sequence);
        const monster = enemy && (hasType(source ?? printed(enemy.card), T.monster) || enemy.location === L.MZ);
        const targets = enemy?.targets;
        const valid = index === 0 ? enemy?.location === L.MZ && (source?.level ?? 0) >= 5 :
          index === 1 && targets?.length === 1 && this.cards.some(x => mx(x) && same(x, targets[0]) && (x.level ?? 0) >= 5);
        return yes(monster && valid, negate());
      }
      case C.supremeClearWing:
        if (index === 0) return yes(this.foeMonsters.some(face), 501);
        if (index === 1) return yes(this.battle && this.foeMonsters.length, 446);
        if (index === 2) return yes(opponent && this.foeMonsters.length, summons(291, L.GY));
        return unknown();
      case C.dragoon:
        if (index === 0) return yes(this.foeMonsters.some(x => this.removal(x, 'destroy', false) > 0), 548);
        if (index === 1) return yes(this.hand.length && (this.enemy?.card !== C.maxx || !this.shortBoard()), negate());
        return unknown();
      case C.destruction: return yes(search && this.deckHas(C.gaze), 625);
      case C.gaze:
        return yes(this.deckHas(C.dragoon, true) && (!opponent || !!this.enemy || this.state.phase === END) &&
          this.taxAllows([L.EXTRA], true), 607);
      case C.zarc:
        if (index === 0 || index === 1 || index === -1) return yes(this.foes.length || scale, 580);
        if (index === 2) return summons(455);
        if (index === 3) return yes(this.emptyPZones().length, 445);
        return unknown();
      case C.ip:
        return yes(this.quickLink(c), 323);
      case C.sp:
        if (index === 0 || index === -1 && this.p.opcode !== 16) return yes(!this.battleLethal(
          this.board, this.foeMonsters, this.obs.piercing, undefined, this.foeMonsters.length === 0) && (this.liveRemoval('banish') ||
          this.foeGrave.some(x => this.removal(x, 'banish') >= 95 || !!this.enemy && publicEffectMovesFromGrave(this.enemy) &&
            this.enemy.targets?.some(t => same(t, x)))), 504);
        if (index === 1 || index === -1) return yes(!!this.enemy &&
          (this.foeMonsters.some(x => mx(x) && this.removal(x, 'banish') >= 40) ||
            this.board.filter(face).length >= 2 && this.board.some(x => this.spProtects(x))), 306);
        return unknown();
      case C.kirin:
        return yes(this.foeMonsters.some(x => this.removal(x, 'return') > 0) &&
          this.board.some(x => pendulum(x) && !boss(x)), opponent ? 319 : 471);
      case C.ostinato:
        if (index === 0 && this.state.phase === END) return yes(this.grave.filter(melodious).length >= 2,
          this.summonEffect(361, [L.GY, L.GY]));
        return yes(!this.board.length && this.deckHas(C.bacha, true) && this.taxAllows([L.EXTRA]), 604);
      case C.concerto:
        if (index === 1 || loc === L.GY) return yes(search, 447);
        return yes(this.deckHas(C.bacha, true) && this.taxAllows([L.EXTRA]) &&
          (this.scales.some(melodious) || this.board.some(melodious) || this.hand.filter(melodious).length >= 2), 540);
      case C.bacha:
        if (loc === L.GY) return yes(this.grave.some(x => melodious(x) && x.code !== id), summons(583, L.GY));
        return yes(this.deckHas(C.refrain) || this.deckHas(C.couplet), summons(619));
      case C.refrain:
        if (index === 0 || index === -1 && scale) return yes(this.has(C.bacha, this.board) && this.deckHas(C.refrain) &&
          this.state.turn > 1 && this.foeMonsters.length, 290);
        if (index === 1 || index === -1 && mx(c)) return yes(search && this.deckHas(C.couplet), 596);
        if (index === 2 || index === -1 && loc === L.EXTRA) return yes(this.emptyPZones().length &&
          (this.scales.length === 0 || this.scaleFromCandidates(c, { code: id, index }) >= 125), 570);
        return unknown();
      case C.couplet:
        if (index === 0 || index === -1 && scale) return yes(search && this.deckHas(C.concerto), 566);
        if (index === 1 || index === -1 && loc === L.HAND)
          return yes(this.freeMain() > 0 && [...this.hand, ...this.grave].some(x =>
            Number.isFinite(this.coupletTarget(x)) && this.taxAllows([x.location])), 585);
        if (index === 2 || index === -1 && loc === L.EXTRA)
          return yes(this.emptyPZones().length && (!this.scales.length ||
            this.scaleFromCandidates(c, { code: id, index }) >= 125 && this.hand.concat(this.faceExtra).some(x => x.attribute === LIGHT)), 520);
        return unknown();
      case C.arc: return yes(scale && this.taxAllows([L.DECK]), summons(602));
      case C.iris: return yes(search && this.bestPop(id) > 0, 510);
      case C.fourHeavenly:
        if (index === 0 || index === -1 && scale) return yes(this.fourSearchViable(c), 463);
        if (index === 1 || index === -1) return 554;
        return unknown();
      case C.revolution:
        if (index === 0 || index === -1 && scale) return yes(this.grave.some(x => x.race === DRAGON &&
          hasType(x, T.fusion | T.synchro | T.xyz)) && (this.obs.pendulumCount || this.bestPair(this.hand, this.scales.filter(x => x.code !== id)) >= 142), summons(480, L.GY));
        if (index === 1 || index === -1 && loc === L.HAND) return yes(search &&
          this.deckPool().some(x => pendulum(x) && x.race === DRAGON && (x.level ?? 0) <= 8), 544);
        if (index === -1 && loc === L.MZ) return yes(this.foes.length >= 2 &&
          this.foes.length > this.board.filter(x => !same(x, c)).length + this.scales.length && !this.board.some(boss), 524);
        return unknown();
      case C.override:
        if (index === 0) return yes(search && this.bestPop(id) > 0, 511);
        if (index === 1) return yes(this.ourTurn && this.hand.length, negate());
        return unknown();
      case C.sorcerer:
        return yes(search && [...this.board, ...this.spells].some(x => this.pop(x, id) >= 22), 558);
      case C.monkey:
        if (scale && index === -1) return yes(search && this.deckPool().some(x => performapal(x) && (x.level ?? 9) <= 4), 539);
        return yes(index <= 0 && this.obs.pendulumCount === 0 && this.bestPair(this.hand) < 125 &&
          this.hand.some(x => x.code !== id && (oddEyes(x) || performapal(x)) && x.level === 8), 252);
      case C.celestial:
        if (index === 0 || index === -1 && scale) return yes(this.taxAllows([L.EXTRA], true), 426);
        if (index === 1 || index === -1) return yes(this.board.some(x => x.code !== id && pendulum(x)) || this.foeMonsters.length, 393);
        return unknown();
      case C.gentrude:
        if (index === 0 || index === -1 && scale) return yes(search, 468);
        if (index === 1) return yes(this.emptyPZones().length && this.deckPool().some(performapal), 519);
        if (index === 2) return yes(this.hand.some(x => pendulum(x) && this.forcedCost(x, id) > 55), 377);
        return unknown();
      case C.ladyange:
        if (index === 0 || index === -1 && scale) return yes(this.battle, 480);
        if (index === 1) return yes(search && this.hand.some(x => performapal(x) && x.code !== id && this.forcedCost(x, id) > 100), 280);
        if (index === 2) return yes(this.emptyPZones().length && this.bestPair(this.hand, [...this.scales, c]) >= 125, 419);
        return unknown();
      case C.valet:
        if (scale) return yes(this.battle, 419);
        if (loc === L.EXTRA || loc === L.GY || loc === L.BANISHED) return yes(this.freeMain() > 0, 386);
        return yes(this.deckPool().some(x => x.code !== id && (performapal(x) || oddEyes(x))), 422);
      case C.oddEyes:
        if (index === 0) return yes(this.battle && this.foeMonsters.length, 421);
        if (index === 1 || index === -1) return yes(this.state.phase === END && search && (!this.obs.pendulumCount ||
          this.has(C.arc, this.scales) || this.emptyPZones().length > 0 || this.hand.some(x => this.scale(x) === 4)), 373);
        return unknown();
      case C.phantasma:
        if (index === 0) return yes(this.faceExtra.some(x => x.race === DRAGON) && this.hand.length, 381);
        if (index === 1) return yes(this.state.turn > 1 && this.foeMonsters.length && !this.pendulumCandidates().length,
          summons(396, L.HAND));
        if (index === 2) return yes(this.battle && this.faceExtra.length, 552);
        return unknown();
      case C.persona:
        return scale || index === 0 ? yes(!this.ourTurn && this.taxAllows([L.EXTRA]), 298) :
          yes(this.foeMonsters.some(x => face(x) && this.removal(x, 'send') > 0), 303);
      case C.mirage: return yes(this.scales.some(x => oddEyes(x) && x.code !== id), 388);
      case C.phantom:
        return yes(index === 1 || this.battle && this.board.some(oddEyes), 441);
      case C.advance:
        return yes(this.foeMonsters.some(x => this.removal(x) > 0), 490);
      case C.xiangke:
        return scale ? yes(this.board.some(x => hasType(x, T.xyz) && !boss(x)) && this.foeMonsters.length &&
          (this.deckHas(C.rebellion, true) || this.deckHas(C.raging, true)), 361) :
          yes(this.enemy?.location === L.MZ && this.foeMonsters.some(x => face(x) && x.attribute === LIGHT), 332);
      case C.seer:
        return scale ? yes(this.grave.some(x => performapal(x) || oddEyes(x)) && (this.obs.pendulumCount ||
          this.bestPair(this.hand, this.scales.filter(x => x.code !== id)) >= 145), 394) :
          yes(!this.fireLocked(), 378);
      case C.synchron:
        if (index === 0) return yes(this.board.some(x => !boss(x) && overrideFamily(x)) &&
          (this.deckHas(C.wing, true) || this.deckHas(artworkCode(C.clearWing), true)), 290);
        if (index === 1) return yes(this.grave.some(x => (x.level ?? 9) <= 3 && overrideFamily(x)), summons(432, L.GY));
        if (index === 2) return yes(this.scales.some(x => (x.level ?? 0) + 2 === 7 && this.deckHas(C.meteorburst, true) ||
          (x.level ?? 0) + 2 === 8 && this.deckHas(C.solblaze, true)), summons(370, L.SZ));
        return unknown();
      case C.advent: {
        const extra = !this.own.some(c => c.location === L.MZ) && this.foeMonsters.length >= 2 ?
          this.own.filter(c => c.location === L.EXTRA && oddEyes(c) && (c.level ?? 0) > 1) : [];
        const materials = [...this.hand, ...this.board].filter(pendulum).concat(extra);
        return yes([...this.hand, ...this.grave].some(x => hasType(x, T.ritual) && x.race === DRAGON &&
          this.taxAllows([x.location], true) && this.ritualPlan(x, materials, [])), 410);
      }
      case C.gravity: return yes(this.foes.some(x => x.location === L.SZ && this.removal(x, 'return', false) > 0), 473);
      case C.pendulumgraph:
        if (index === 0 || index === -1 && scale) return yes(this.state.phase === END && search && (this.deckHas(C.advent) || this.freeMain()), 425);
        // The core offers this response only against a negatable Spell effect, including in the GY.
        if (index === 1) return yes(loc === L.MZ && this.enemy && this.emptyPZones().length, 389);
        return unknown();
      case C.dissolver:
        if (index === 1 || index === -1 && loc === L.HAND) return yes(this.battle, summons(406, L.HAND));
        if (index === 0 && scale || index === -1 && loc === L.MZ)
          return yes(this.taxAllows([L.EXTRA], true) && (this.deckHas(C.vortex, true) || this.deckHas(C.venom, true)), 461);
        return unknown();
      case C.oddFusion: return yes(this.taxAllows([L.EXTRA], true) && this.deckHas(C.vortex, true), 456);
      case C.spiral: return yes((search || this.liveRemoval()) && (this.has(C.arc, this.scales) || this.deckHas(C.arc) ||
        this.faceExtra.some(oddEyes) || this.liveRemoval()), 478);
      case C.starvingVenom:
        if (index === 0) return yes(this.foeMonsters.some(face), 482);
        if (index === 1 || index === 3) return yes(this.foeMonsters.some(x => mx(x) && this.removal(x) >= 45), 420);
        if (index === 2) return yes(this.foeMonsters.length, 535);
        return unknown();
      case C.supremeVenom: {
        const copy = Math.max(0, ...[...this.board, ...this.foeMonsters, ...this.grave, ...this.foeGrave].map(x => this.venomCopyValue(x, c)));
        return yes(loc === L.MZ && this.ourTurn && (copy >= 80 || copy > 0 && !this.battleLethal() &&
          this.battleLethal(this.board, this.foeMonsters, true)), 441);
      }
      case C.venom:
        if (index === 0 || index === 1) return yes(this.foeMonsters.some(face), 466);
        if (index === 2 || index === 3) return yes(this.emptyPZones().length || this.faceExtra.length, 401);
        return unknown();
      case C.rebellionXyz: case C.rebellion: case C.raging: case C.overlord: {
        const recoversScale = id === C.rebellionXyz ? index === 1 : index === 2;
        if (recoversScale) return yes(this.emptyPZones().length || (id === C.rebellion || id === C.raging) &&
          (this.obs.pendulumCount || this.bestPair(this.hand) < 130), 379);
        if (scale) {
          if (id === C.rebellion || id === C.raging) return yes(this.emptyPZones().length, 370);
          const route = id === C.overlord ? [[L.SZ], [L.EXTRA]] : [[L.SZ]];
          return yes((this.obs.pendulumCount || this.bestPair(this.hand) < 135) && this.taxRoute(route, true), 413);
        }
        return yes(this.liveRemoval(), 489);
      }
      case C.meteorburst: return yes(this.obs.pendulumCount || this.scales.length < 2, summons(463, L.SZ));
      case C.solblaze:
        if (index === 0) return yes(this.faceExtra.length && this.taxAllows([L.EXTRA]) &&
          (this.shortBoard() || !this.deckHas(C.vortex, true) || !this.board.some(x => x.code === C.absolute || x.level === 7)), 472);
        if (index === 1) {
          if (loc !== L.GY || this.grave.filter(x => this.solblazeCost(x, c)).length < 2) return -205;
          if (this.foeMonsters.length) return summons(431, L.GY);
          const sequence = [0, 1, 2, 3, 4].find(seq => !this.own.some(x => x.location === L.MZ && x.sequence === seq));
          if (sequence === undefined) return -205;
          const revived = { ...c, location: L.MZ, position: P.ATTACK, sequence };
          const synchro = !this.fireLocked() && !this.obs.beyondLock && !this.obs.fourLock &&
            !this.board.some(x => this.obs.solblazeBodies.has(key(x))) && this.taxRoute([[L.GY], [L.EXTRA]], false) &&
            this.deck.extra.some(code => this.deckHas(code, true) && hasType(printed(code), T.synchro) &&
              this.nonLinkPlan(code, this.board, [revived]));
          return yes(synchro, 431);
        }
        return unknown();
      case C.wing:
        if (index === 0) return yes(this.battle && this.foeMonsters.length, 511);
        if (index === 1 || index === 2) return yes(this.foeMonsters.some(x => face(x) && this.removal(x) > 0), 488);
        if (index === 3) return yes(this.emptyPZones().length, 348);
        return unknown();
      case C.bagooska: return 210;
      case C.access: return index === 0 ? 579 : yes(this.foes.some(x => this.removal(x, 'destroy', false) > 0) &&
        [...this.grave, ...this.board].some(x => Number.isFinite(this.accessCost(x))), 557);
      case C.typhon: return yes(index === 1 && this.foeMonsters.some(x => this.removal(x, 'return', false) > 0), 532);
      case C.goddess: return index === 0 ? yes(this.foeMonsters.some(face), 516) : negate();
      case C.princess:
        if (index === 0) return yes(this.grave.some(x => x.attribute === FIRE), summons(414, L.GY));
        if (index === 1) return yes(this.board.some(x => x.attribute === FIRE && !boss(x)) && this.liveRemoval(), summons(396, L.GY));
        return unknown();
      case C.talent: return yes(search || this.foeMonsters.length || (this.state.counts?.[1]?.hand ?? 0) > 0, 434);
      case C.called:
        return yes(this.calledTarget(), negate() > 0 ? 360 : 314);
      case C.crossout:
        return yes(this.enemy && this.deckHas(this.enemy.card) && negate() > 0, 361);
      default: return unknown();
    }
  }

  private activationScore(c: Card, index: number, description: number, strict: boolean) {
    const copied = c.code === C.supremeVenom && this.obs.venomCopy ? effectIndex(this.obs.venomCopy, description) : -1;
    if (copied >= 0) {
      if (disabled(c) || this.skillDrainDisables(c)) return -380;
      if (this.obs.venomCopy === C.baronne) return this.effect({ ...c, code: C.baronne }, copied, strict);
      if (this.obs.venomCopy === C.revolution) return this.effect({ ...c, code: C.revolution }, -1, strict);
    }
    return this.effect(c, index, strict);
  }

  private actor(): Actor {
    const code = resolvePromptCardCode(this.p);
    const description = this.p.description || desc(this.p.card?.description);
    const dCode = Math.floor(description / 16);
    const intent = this.obs.intent;
    const resolving = this.obs.resolving?.controller === 0 ? this.obs.resolving : undefined;
    const active = resolving ?? this.obs.chains.findLast(x => !x.solved && x.controller === 0);
    const fromChain = (link: Chain): Actor => ({
      code: link.code, index: link.index,
      card: this.own.find(c => c.code === link.code && same(c, link)) ??
        { ...printed(link.code), location: link.location, sequence: link.sequence },
    });
    if (code) {
      const index = effectIndex(code, description);
      return { code, index: index >= 0 ? index : active?.code === code && active.index >= 0 ? active.index :
        intent?.code === code ? intent.index : -1,
        card: this.p.card ? this.detail(this.p.card) : intent?.code === code ? intent.card :
          active?.code === code ? fromChain(active).card : undefined };
    }
    if (KNOWN_CARDS.has(dCode))
      return { code: dCode, index: effectIndex(dCode, description), card: this.own.find(c => c.code === dCode) };
    if (resolving) return fromChain(resolving);
    if (intent && (intent.action === 'special' || intent.action === 'pendulum' || intent.action === 'attack' ||
      !active || active.code === intent.code)) return intent;
    if (active) return fromChain(active);
    if (this.obs.hintSource) return { code: this.obs.hintSource, index: -1 };
    return intent ?? { code: 0, index: -1 };
  }

  private attacker(): Card | undefined {
    return this.obs.intent?.action === 'attack' ? this.obs.intent.card :
      this.board.find(c => this.obs.attacker && same(c, this.obs.attacker));
  }
  private battleDamage(c: Card, foe?: Card, piercing = this.obs.piercing): number {
    const attack = Math.max(0, c.attack ?? 0);
    const multiplier = !disabled(c) && (c.code === C.oddEyes && foe ||
      c.code === C.fourHeavenly && this.obs.pendulumBodies.has(key(c))) ? 2 : 1;
    if (!foe) return attack * multiplier;
    if ((foe.position ?? P.ATTACK) & 12) return piercing ? Math.max(0, attack - (foe.defense ?? 0)) * multiplier : 0;
    return Math.max(0, attack - (foe.attack ?? 0)) * multiplier;
  }

  private publiclyCanAttack(c: Card): boolean {
    return !this.foes.some(card => card.location === L.SZ && face(card) && !disabled(card) &&
      (card.code === 72302403 || // Swords of Revealing Light
        card.code === 44656491 && (c.attack ?? 0) >= 1500 || // Messenger of Peace
        card.code === 85742772 && (c.level ?? 0) >= 4)); // Gravity Bind
  }

  private battleLethal(field = this.board, enemies = this.foeMonsters, piercing = this.obs.piercing,
    first?: { card: Card; target?: Card; counted?: boolean }, allowSetBackrow = false): boolean {
    if (!this.ourTurn || this.state.turn < 2 || this.state.phase >= MAIN2 ||
        !allowSetBackrow && this.foes.some(c => c.location === L.SZ && !face(c)) ||
        enemies.some(c => !c.code || !face(c))) return false;
    const fighters = field.filter(c => ((c.position ?? P.ATTACK) & P.ATTACK) && !this.obs.cancelledAttacks.has(key(c)) &&
      (c.attack ?? 0) > 0 && this.publiclyCanAttack(c));
    const limits = fighters.map(c => Math.max(0, (c.code === C.overlord && !disabled(c) &&
      (this.obs.overlordTriple.has(key(c)) || c.overlays?.some(code => printed(code).rank === 7)) ? 3 : 1) -
      (this.obs.attacksMade.get(key(c)) ?? 0) - Number(!!first && !first.counted && same(c, first.card))));
    let needed = this.state.lp[1];
    let mask = (1 << enemies.length) - 1;
    if (first) {
      const target = enemies.findIndex(c => first.target && same(c, first.target));
      if (first.target && (target < 0 || !this.safeBattle(first.card, first.target)) || !first.target && (mask || this.obs.noDirect)) return false;
      needed -= this.battleDamage(first.card, first.target, piercing);
      if (target >= 0) mask &= ~(1 << target);
    }
    const visited = new Map<string, number>();
    const search = (targets: number, life: number): boolean => {
      if (life <= 0) return true;
      if (!targets) return !this.obs.noDirect && fighters.reduce((total, c, index) => total + limits[index] * this.battleDamage(c), 0) >= life;
      const upperBound = fighters.reduce((total, c, index) => total + limits[index] * Math.max(
        this.obs.noDirect ? 0 : this.battleDamage(c), ...enemies.map((foe, i) => (targets & (1 << i)) ? this.battleDamage(c, foe, piercing) : 0),
      ), 0);
      if (upperBound < life) return false;
      const node = `${targets}:${limits.join('')}`;
      if ((visited.get(node) ?? Infinity) <= life) return false;
      visited.set(node, life);
      for (const [i, attacker] of fighters.entries()) {
        if (!limits[i]) continue;
        limits[i]--;
        for (const [j, defender] of enemies.entries()) {
          if (!(targets & (1 << j)) || !this.safeBattle(attacker, defender)) continue;
          if (search(targets & ~(1 << j), life - this.battleDamage(attacker, defender, piercing))) {
            limits[i]++;
            return true;
          }
        }
        limits[i]++;
      }
      return false;
    };
    return search(mask, needed);
  }

  private safeBattle(c: Card, foe: Card) {
    if (face(foe) && !disabled(foe) && REFLECT_DAMAGE_MONSTERS.has(foe.code)) return false;
    if (boss(c) && !!((foe.position ?? P.ATTACK) & P.ATTACK) && (c.attack ?? 0) === (foe.attack ?? 0)) return false;
    return publicBattleAttackValue(c, foe, this.context()) > 0;
  }

  private battleScore(c: Card, foe: Card): number {
    if (!this.safeBattle(c, foe)) return -950 - Number(boss(c)) * 110 -
      (face(foe) && !disabled(foe) && REFLECT_DAMAGE_MONSTERS.has(foe.code) ? Math.max(0, c.attack ?? 0) / 5 :
        Math.max(0, (foe.attack ?? 0) - (c.attack ?? 0)) / 15);
    return publicBattleAttackValue(c, foe, this.context()) + this.battleDamage(c, foe) / 45 +
      Number(this.battleLethal(this.board, this.foeMonsters, this.obs.piercing, { card: c, target: foe })) * 1000;
  }
  private attackScore(c: Card, direct = false): number {
    if (this.obs.cancelledAttacks.has(key(c))) return -600;
    const directAllowed = !this.obs.noDirect && (direct || this.foeMonsters.length === 0);
    if (directAllowed) {
      const damage = this.battleDamage(c);
      if (damage > 0) return 180 + damage / 40 + Number(damage >= this.state.lp[1]) * 1000;
    }
    if (!this.foeMonsters.length) return -310;
    return Math.max(...this.foeMonsters.map(foe => this.battleScore(c, foe)));
  }
  private setScore(c: Card): number {
    if ([C.timegraph, C.soul, C.imperm, C.called, C.crossout].some(id => id === c.code) &&
      !this.has(c.code, this.spells)) return c.code === C.soul && !this.soulReady() ? 35 : 155;
    if (c.code === C.gaze && this.deckHas(C.dragoon, true) && [...this.board, ...this.grave].some(darkMagicianBody)) return 118;
    return -190;
  }
  private value(value: number, reason: string): Decision {
    if (!this.choices.some(c => c.value === value)) fail(`opcode ${this.p.opcode} 没有值 ${value}`);
    return { answer: { value }, reason };
  }
  private indices(indices: number[], reason: string): Decision { return { answer: { indices }, reason }; }
  private finish(reason: string): Decision {
    if (!this.p.finishable && !this.p.cancelable) fail('当前原核选择无法结束');
    return { answer: { cancel: true }, reason };
  }

  private command(): Decision {
    const op = this.p.opcode;
    const rows = this.choices.map(choice => {
      const c = choice.card ? this.detail(choice.card) : undefined;
      const command = choice.value & 0xffff;
      const description = choiceDesc(choice);
      const exactIndex = c ? effectIndex(c.code, description) : -1;
      const index = c && exactIndex < 0 && description < 4096 ? this.inferEffect(c, op) : exactIndex;
      let action: Action | undefined = op === 16 ? c ? 'activate' : choice.value === -1 ? 'pass' : undefined :
        LABELS[choice.label] ?? (op === 11
          ? (['normal', 'special', 'position', 'setMonster', 'set', 'activate', 'battle', 'end', 'shuffle'] as const)[command]
          : (['activate', 'attack', 'main2', 'end'] as const)[command]);
      if (action === 'special' && c && inPZone(c)) action = 'pendulum';
      if (action === 'activate' && c && op === 11 && c.location === L.HAND && pendulum(c) && description === 1160) action = 'scale';
      if (!action || c && c.controller !== 0 || !c && !['pass', 'end', 'battle', 'main2', 'shuffle'].includes(action))
        return fail('无效原核指令 ' + choice.label);
      let score: number;
      switch (action) {
        case 'activate': score = this.activationScore(c!, index, description, false); break;
        case 'scale': score = this.scaleActivation(c!); break;
        case 'special': score = this.special(c!); break;
        case 'pendulum': score = this.pendulumScore(c!); break;
        case 'normal': score = this.normal(c!); break;
        case 'attack': score = this.attackScore(c!, choice.label === '直接攻击' || !!c!.direct); break;
        case 'set': score = this.setScore(c!); break;
        case 'setMonster':
          score = !this.board.length && this.state.turn > 1 && (c!.defense ?? 0) >= 1800 &&
            !this.hand.some(x => this.normal(x) > 0) && ![C.ash, C.ogre, C.harmonizing].some(id => id === c!.code) ? 29 : -165;
          break;
        case 'flip': score = pendulum(c!) && !boss(c!) ? 198 : -180; break;
        case 'position':
          score = this.ourTurn && this.state.turn > 1 && this.state.phase === MAIN1 && (c!.position ?? 0) === P.DEFENSE &&
            c!.code !== C.bagooska && this.attackScore(c!) > 0 ? 85 : -305;
          break;
        case 'battle':
          score = this.battleLethal() ? 1000 : this.state.turn > 1 &&
            this.board.some(x => !!((x.position ?? 1) & P.ATTACK) && this.attackScore(x) > 0) ? 55 : -75;
          break;
        case 'main2': score = 8; break;
        case 'pass': case 'end': score = 0; break;
        case 'shuffle': score = -490; break;
      }
      return { choice, c, action, index, score };
    });
    const forced = op === 16 && this.p.forced;
    const choices = forced && rows.some(x => x.c?.forced) ? rows.filter(x => x.c?.forced) : rows;
    let row = indexed(choices, x => x.score)[0]?.card;
    if (!row) fail('空的原核指令菜单');
    if (row.score < 0 && !forced) {
      if (op !== 10 || !rows.every(x => x.action === 'attack')) {
        const phaseExit = rows.find(x => x.action === 'end' || x.action === 'battle' || x.action === 'main2');
        if (!phaseExit) return fail('原核菜单没有可执行动作');
        row = phaseExit;
      } else {
        row = indexed(rows, x => Math.max(-Infinity, ...this.foeMonsters.map(foe => this.battleScore(x.c!, foe))))[0].card;
      }
    }
    this.obs.intent = row.c ? { action: row.action, code: row.c.code, index: row.index, card: row.c } : undefined;
    this.obs.destination = row.action === 'special' ? row.c : undefined;
    this.obs.arriving = undefined;
    this.obs.hint = this.obs.hintSource = 0;
    return this.value(row.choice.value, `${row.action} ${row.c?.code ?? row.choice.label}`);
  }

  private yesNo(): Decision {
    const a = this.actor();
    const c = a.card ?? this.own.find(x => x.code === a.code) ?? printed(a.code);
    const description = this.p.description || desc(this.p.card?.description);
    const index = this.p.opcode === 12 && description < 4096 ? this.inferEffect(c, 12) : a.index;
    let yes: boolean;
    if (this.p.opcode === 13 && (description === 30 || description === 31)) {
      const attacker = this.attacker();
      if (!attacker) return fail('战斗确认缺少攻击怪兽');
      yes = this.attackScore(attacker, description === 31) > 0;
    } else if (this.p.opcode === 13 && description === C.typhon * 16) {
      yes = this.obs.intent?.action === 'special' && this.obs.intent.code === C.typhon;
    } else if (this.p.opcode === 13 || this.obs.resolving?.code === a.code) {
      const optional = this.followup(a, description);
      yes = optional ?? (this.activationScore(c, index, description, true) > 0);
    } else {
      yes = this.activationScore(c, index, description, true) > 0;
    }
    if (yes && this.p.opcode === 12 && !this.obs.resolving)
      this.obs.intent = { ...a, index, card: c, action: 'activate' };
    return this.value(Number(yes), `${yes ? '发动' : '保留'} ${a.code}/${index}`);
  }
  private followup(a: Actor, description: number): boolean | undefined {
    const n = effectIndex(a.code, description);
    if (a.code === C.astrograph && n === 4) return !this.obs.droll;
    if (a.code === C.shrine && n === 0) return this.deckHas(C.darkwurm) || this.variant === 'pure' && this.deckHas(C.revolution);
    if (a.code === C.timegraph && n === 1) return this.liveRemoval('send');
    if (a.code === C.oddEyes && n === 2) return !this.obs.droll;
    if (a.code === C.stargazer && n === 3) return this.faceExtra.length > 0;
    if (a.code === C.starfrost && n === 3 || a.code === C.fourHeavenly && n === 2)
      return this.summonEffect(1, [L.EXTRA], false) > 0;
    if (a.code === C.starfrost && n === 4)
      return this.taxAllows([L.EXTRA], true) && (this.deckHas(C.vortex, true) || this.foeMonsters.length > 1);
    if (a.code === C.gentrude && n === 3) return this.scales.some(x => this.bestPair(this.hand, this.scales.filter(y => !same(x, y))) >
      this.bestPair(this.hand) + 20);
    if (a.code === C.ostinato && n === 0) return this.summonEffect(1, [L.GY, L.GY]) > 0;
    if (a.code === C.beyond && description === 96) return this.liveRemoval('destroy', 2);
    if (a.code === C.absolute && n === 2) return [...this.hand, ...this.grave].some(c => this.absoluteRevive(c));
    if (a.code === C.lightwurm && n === 3) return this.board.some(c => pendulum(c) &&
      (c.level ?? 0) !== (a.card?.level ?? 4) && !boss(c)) && this.deckHas(C.absolute, true) &&
      this.board.some(x => x.level === 7 && x.code !== C.lightwurm);
    if (a.code === C.lightwurm && n === 5) return [C.supremeClearWing].some(id => this.deckHas(id, true) && this.nonLinkPlan(id));
    if (a.code === C.overlord && n === 0) return this.nonLinkPlan(C.overlord)?.length === 1;
    if ((a.code === C.rebellionXyz || a.code === C.overlord) && n >= 2) return !this.has(C.vortex, this.grave) || this.grave.length > 1;
    if (a.code === C.pendulumgraph && n === 2) return this.taxAllows([L.EXTRA], true) &&
      (this.deckHas(C.vortex, true) || this.deckHas(C.meteorburst, true));
    return undefined;
  }

  private option(): Decision {
    const a = this.actor();
    const menus = this.choices.map(choice => {
      const description = choiceDesc(choice) || (/^\d+$/.test(choice.label) ? desc(Number(choice.label)) : 0);
      const code = effectIndex(a.code, description) >= 0 || description < 16000 ? a.code : Math.floor(description / 16);
      const n = effectIndex(code, description);
      let score = -Infinity;
      switch (code) {
        case C.talent:
          if (n === 0) score = this.obs.droll ? -30 : 280;
          if (n === 1) score = this.foeMonsters.length && this.freeMain() ?
            240 + Math.max(...this.foeMonsters.map(x => this.removal(x, 'return', false))) : -80;
          if (n === 2) score = this.state.turn === 1 && this.shortBoard() ? 306 : 185;
          break;
        case C.spiral:
          if (n === 0) score = this.liveRemoval() ? 340 : -70;
          if (n === 1) score = this.obs.droll ? -50 : 254;
          break;
        case C.wings:
          if (description === 1190) score = this.obs.droll ? -60 : this.emptyPZones().length ? 190 : 312;
          if (description === 1152) score = this.emptyPZones().length ? 290 : -75;
          break;
        case C.astrograph:
          if (n === 1) score = 255;
          if (n === 2) score = this.taxAllows([L.DECK]) && this.freeMain() ? 290 : -75;
          break;
        case C.seer:
          if (n === 0) score = this.obs.pendulumCount ? 218 : 295;
          if (description === 1191) score = this.has(C.revolution, this.scales) || this.has(C.arc, this.scales) ? 274 : 184;
          break;
        case C.override:
          if (n === 2) score = this.obs.pendulumCount ? 300 : 140;
          break;
      }
      // The original Pendulum procedure offers string 1163 for the regular
      // summon alongside the extra summon effect's description.
      if (this.obs.intent?.action === 'pendulum' && description === 1163) score = this.obs.pendulumCount ? 20 : 320;
      return { choice, score };
    });
    const best = indexed(menus, x => x.score)[0]?.card;
    if (!best || !Number.isFinite(best.score)) return fail('未映射原核选项 ' + this.choices.map(c => c.label).join(', '));
    return this.value(best.choice.value, `选择 ${a.code} 的合法效果分支`);
  }

  private searchValue(c: Card, source: number): number {
    if (c.controller !== 0) return -Infinity;
    const duplicate = this.has(c.code) ? 58 : 0;
    const current = this.bestPair(this.hand);
    const newPair = pendulum(c) ? this.bestPair([...this.hand, c]) : current;
    const completes = newPair >= 135 && newPair > Math.max(135, current + 15);
    let value = pendulum(c) ? 110 + (completes ? 175 + newPair / 8 : 0) : 65;
    switch (c.code) {
      case C.zero: value += this.has(C.gate) && !this.has(C.zero, this.scales) ? 220 : 35; break;
      case C.gate: value += this.has(C.zero, this.scales) || this.has(C.zero) ? 233 : 107; break;
      case C.joker: value += this.obs.normal ? 26 : 130; break;
      case C.lightwurm: value += this.faceExtra.some(x => set(x, 0x10f8) || set(x, 0x20f8)) ? 116 : 68; break;
      case C.harmonizing: value += !this.obs.pendulumCount && this.deckPool().some(x => magician(x) && x.code !== C.harmonizing) ? 165 : 30; break;
      case C.astrograph: value += this.has(C.electrumite, this.board) || this.bestPop(source) > 100 ? 180 : 100; break;
      case C.starfrost: value += this.has(C.iris, this.spells) || this.has(C.arc, this.scales) ? 167 : 90; break;
      case C.arc: value += this.variant === 'pure' && !this.has(C.arc, this.scales) ? 146 : 38; break;
      case C.fourHeavenly: value += this.variant === 'pure' && this.state.turn > 1 ? 170 : 80; break;
      case C.sorcerer: value += this.obs.pendulumCount ? 48 : 102; break;
      case C.monkey: value += !this.used(C.monkey, -1, L.SZ) && !this.has(C.monkey, this.scales) ? 130 : 19; break;
      case C.refrain: value += !this.used(C.refrain, 1) ? 120 : 15; break;
      case C.couplet: value += this.deckHas(C.concerto) && !this.has(C.concerto) ? 160 : 21; break;
      case C.concerto: value += this.deckHas(C.bacha, true) && this.has(C.refrain, [...this.hand, ...this.board, ...this.scales]) ? 284 : 71; break;
      case C.timegraph: value += [...this.scales, ...this.board].some(magician) && !this.has(C.timegraph, this.spells) ? 305 : 95; break;
      case C.stargraph: value += this.has(C.stargraph, this.spells) ? 10 : this.has(C.timegraph, this.spells) ? 215 : 155; break;
      case C.soul: value += this.soulReady() ? 330 : this.deckHas(C.zarc, true) ? 127 : 0; break;
      case C.gaze: value += this.deckHas(C.dragoon, true) && !this.has(C.gaze) ? 410 : 20; break;
      case C.wings: value += !this.has(C.gate) || this.emptyPZones().length > 0 ? 170 : 69; break;
      case C.oddFusion: value += this.deckHas(C.vortex, true) ? 141 : 0; break;
      case C.pendulumgraph: value += this.has(C.advent) || this.deckHas(C.advent) ? 105 : 34; break;
      case C.advent: value += this.has(C.pendulumgraph) || this.has(C.gravity) ? 215 : 44; break;
    }
    if (source === C.electrumite && this.obs.hint === C.electrumite * 16 + 3 && c.code === C.astrograph && !this.has(C.astrograph)) value += 650;
    if (source === C.astrograph && this.obs.hint === C.astrograph * 16 + 7) value += Number(this.deckHas(c.code)) * 400;
    if (source === C.wings && c.code === C.zero && this.has(C.gate) && this.emptyPZones().length) value += 247;
    if (source === C.beyond && this.obs.pendulumCount === 0 && this.scales.length < 2)
      value += newPair >= 135 && newPair > current ? 300 : 0;
    return value - duplicate;
  }

  private summonTarget(c: Card, a: Actor): number {
    const { code } = a;
    if (c.controller !== 0) return -Infinity;
    switch (code) {
      case C.absolute:
        if (c.location === L.HAND || c.location === L.GY) return this.absoluteRevive(c) ?
          this.bodyValue(c) + (c.code === C.vortex && (this.faceExtra.length || this.foeMonsters.some(face)) ? 270 : 0) +
          (this.ourTurn && this.battle ? this.battleDamage(c) / 15 : 0) : -Infinity;
        return c.code === C.vortex ? 850 : c.code === C.wing ? 380 : this.bodyValue(c);
      case C.gaze: return c.code === C.dragoon ? 820 : -Infinity;
      case C.soul: case C.astrograph: return c.code === C.zarc ? 840 : -Infinity;
      case C.ostinato: case C.concerto: return c.code === C.bacha ? 830 : this.bodyValue(c);
      case C.bacha:
        return this.bodyValue(c) + (c.code === C.refrain && !this.used(C.refrain, 1) ? 270 : 0) +
          (c.code === C.couplet && this.emptyPZones().length ? 80 : 0);
      case C.couplet: return this.coupletTarget(c);
      case C.harmonizing: {
        const level = c.level ?? 0;
        const tuner = a.card?.level ?? 4;
        return this.bodyValue(c) +
          Number(level + tuner === 10 && this.deckHas(C.baronne, true)) * 470 +
          Number(level + tuner === 8 && this.deckHas(C.savage, true) && this.grave.some(x => hasType(x, T.link))) * 460 +
          Number(level + tuner === 8 && this.deckHas(C.supremeClearWing, true) && c.attribute === DARK) * 400;
      }
      case C.ip:
        return this.special(c, a.card ?? this.board.find(x => x.code === C.ip));
      case C.arc:
        return this.bodyValue(c) + (c.code === C.fourHeavenly && this.state.turn > 1 ? 125 :
          c.code === C.persona && !this.ourTurn ? 160 : c.code === C.sorcerer ? 178 : c.code === C.dissolver ? 77 : 0);
      case C.starfrost: case C.oddFusion: case C.dissolver:
        return c.code === C.vortex ? 700 : c.code === C.venom ? 460 : c.code === C.starvingVenom && this.foeMonsters.length ? 425 : this.bodyValue(c);
      case C.zero:
        return c.code === C.vortex && this.deckHas(C.absolute, true) ? -50 : this.bodyValue(c) - Number(boss(c)) * 300;
      case C.revolution: case C.baronne:
        return this.bodyValue(c) + (c.code === C.vortex ? 465 : c.code === C.dragoon ? 455 : c.code === C.crystalWing ? 300 : 0);
      case C.advent:
        return c.code === C.gravity && this.foes.some(x => x.location === L.SZ) ? 615 : c.code === C.pendulumgraph ? 595 : 310;
      default: return this.bodyValue(c);
    }
  }
  private fusionValue(c: Card, destination: number, source: number, selected: readonly Card[]): number {
    if (c.controller === 1) return destination === C.starvingVenom ? 280 + this.removal(c, 'send', false) : -Infinity;
    if (mx(c) && boss(c)) return -Infinity;
    if (destination === C.zarc || source === C.soul || source === C.astrograph) {
      // Preserve the live copies first and give the core a dragon from a new
      // category where several copies are interchangeable in its filtered menu.
      const represented = selected.reduce((n, x) => n | zarcType(x), 0);
      const named = DRAGON_NAMES.filter(name => set(c, name) && !selected.some(x => set(x, name))).length;
      return (zarcType(c) & ~represented ? 210 : 35) + named * 245 +
        (c.location === L.GY ? 125 : c.location === L.DECK ? 105 : c.location === L.EXTRA ? 70 : 0) -
        (c.code === C.vortex && c.location === L.EXTRA && !face(c) ? 130 : 0) - this.bodyValue(c) / 7;
    }
    if ([C.ostinato, C.concerto].some(x => x === source)) {
      const spentRefrain = this.used(C.refrain, 1);
      return melodious(c) ? 180 + (c.location === L.DECK ? 125 : c.location === L.SZ ? 95 : c.location === L.HAND ? 25 : 0) +
        (c.code === C.refrain && c.location === L.DECK && spentRefrain ? 46 : 0) +
        (c.code === C.couplet && !selected.some(x => x.code === c.code) ? 55 : 0) -
        (c.code === C.bacha ? 180 : 0) : -Infinity;
    }
    return (c.location === L.EXTRA && face(c) ? 200 : c.location === L.GY ? 184 : 142) -
      (c.code === C.fourHeavenly && mx(c) && this.state.turn > 1 ? 110 : 0) - this.bodyValue(c) / 4;
  }

  private targetValue(c: Card, a: Actor, pool: readonly Card[], hint: number): number {
    const id = a.code;
    if (hint === H.equip && id === C.savage) return c.controller === 0 && hasType(c, T.link) ? 110 + (c.link ?? 0) * 100 : -Infinity;
    if (id === C.called) {
      const target = this.calledTarget(pool, true);
      return c.location === L.GY && c.controller === 1 ? this.removal(c, 'banish') +
        (c.code === target?.code ? 10000 + Number(same(c, target)) * 10000 : 0) : -Infinity;
    }
    if (id === C.advent && hint === H.release)
      return c.controller === 0 && !protectedFromPop(c) ? this.ritualMaterialValue(c) : -Infinity;
    if (hint === H.ritual)
      return c.controller === 0 && hasType(c, T.ritual) ? this.summonTarget(c, a) : -Infinity;
    if (id === C.astrograph && hint === C.astrograph * 16 + 7)
      return (this.deckHas(c.code) ? 400 : 0) + this.searchValue({ ...c, controller: 0, location: L.DECK }, id) / 4;
    if (id === C.access && hint === H.banish) return this.accessCost(c);
    if (id === C.access && hint === H.target) return c.controller === 0 && hasType(c, T.link) ? (c.link ?? 0) * 100 : -Infinity;
    if (id === C.rebellionXyz && hint === H.xyz && c.location === L.GY)
      return c.controller === 0 ? 200 - this.bodyValue(c) / 4 - Number(protectedFromPop(c)) * 350 : -Infinity;
    if (id === C.gate && a.index === 0 && (c.location === L.HAND || c.location === L.EXTRA)) {
      const cut = c.location === L.EXTRA ? 230 : 80;
      return cut + Number(this.has(C.soul) && DRAGON_NAMES.some(name => set(c, name) &&
        !this.grave.some(g => set(g, name)))) * 20 -
        Number(c.code === C.absolute || c.code === C.vortex) * 360 - Number(c.code === C.fourHeavenly && this.variant === 'pure') * 110 -
        (c.attack ?? 0) / 100;
    }
    if (id === C.vortex && c.location === L.EXTRA) {
      return c.controller === 0 && face(c) ? 390 - this.searchValue(c, id) / 3 +
        (c.code === C.harmonizing ? 175 : 0) : -Infinity;
    }
    if (id === C.gaze && (c.location === L.GY || c.location === L.MZ))
      return c.controller === 0 && darkMagicianBody(c) ? 650 + Number(c.location === L.GY) * 38 : -Infinity;
    if (hint === H.toField && c.controller === 0) return this.scaleFromCandidates(c, a);
    if (id === C.wings && hint === H.summon && c.location === L.DECK) return this.scaleFromCandidates(c, a);
    if (hint === H.discard) return c.controller === 0 && c.location === L.HAND ? this.forcedCost(c, id) : -Infinity;
    if (hint === H.detach) return c.controller === 0 ? this.forcedCost(c, id) + Number(pendulum(c) && c.attribute === DARK) * 45 : -Infinity;
    if (hint === H.release && id === C.soul) return canReleaseForSoul(c) ? 550 - this.bodyValue(c) : -Infinity;
    if (hint === H.release && id === C.revolution) return this.materialValue(c, id);
    if (hint === H.grave && (id === C.shrine || id === C.foolish))
      return c.code === C.darkwurm ? 820 : c.code === C.oddEyes || c.code === C.arc && this.deckHas(C.darkwurm) ? 580 : this.bodyValue(c);
    if (hint === H.grave && [C.valet, C.seer, C.refrain].some(x => x === id))
      return c.code === C.refrain && this.has(C.bacha, this.board) ? 570 :
        c.code === C.ladyange || c.code === C.couplet || c.code === C.synchron ? 443 : this.bodyValue(c);
    if ([C.wisdom, C.starfrost, C.gate, C.gentrude, C.rebellion].some(x => x === id) &&
      hint !== H.hand && (id !== C.starfrost || a.index === 0) && (id !== C.gate || a.index < 0) &&
      pool.every(x => x.location === L.DECK || x.location === L.HAND)) return this.scaleFromCandidates(c, a);
    if (hint === H.summon || pool.every(x => x.location === L.EXTRA) &&
      [C.absolute, C.ip, C.gaze, C.starfrost, C.soul, C.revolution, C.ostinato, C.concerto, C.oddFusion, C.dissolver].some(x => x === id))
      return this.summonTarget(c, a);
    if (hint === H.destroy || id === C.iris && c.location === L.MZ ||
      [C.electrumite, C.override, C.sorcerer, C.stargazer].some(x => x === id) && pool.every(isField)) {
      return c.controller === 1 ? 390 + this.removal(c) : this.pop(c, id);
    }
    if (id === C.exceed && a.index === 1) return this.summonTarget(c, a);
    if (id === C.kirin && c.controller === 0) return !boss(c) && pendulum(c) ? 180 - this.bodyValue(c) / 4 : -Infinity;
    if (id === C.sp) {
      if (c.controller === 1) return (a.index !== 1 || mx(c) && face(c)) ?
        this.removal(c, 'banish') + 350 : -Infinity;
      if (a.index !== 1) return -Infinity;
      return mx(c) ? 250 - this.bodyValue(c) / 5 - Number(boss(c) && c.code !== C.sp) * 220 +
        Number(c.code === C.sp) * 150 + Number(this.spProtects(c)) * 700 : -Infinity;
    }
    if (id === C.imperm || id === C.persona || id === C.wing || id === C.ogre) {
      if (c.controller !== 1 || c.location !== L.MZ || !publicMonsterTargetable(c, this.context())) return -Infinity;
      return Number(this.enemy?.card === c.code && this.enemy.sequence === c.sequence) * 400 +
        this.removal(c, 'send') - Number(disabled(c)) * 245;
    }
    if (c.controller === 1 && (REMOVAL.has(id) || id === C.talent || id === C.starvingVenom || id === C.venom))
      return 330 + this.removal(c, id === C.vortex || id === C.typhon || id === C.kirin || id === C.talent ? 'return' :
        hint === H.grave ? 'send' : 'destroy', id !== C.typhon);
    if ([C.timegraph, C.beyond, C.spiral, C.rebellionXyz, C.advance, C.typhon, C.gravity].some(x => x === id) && isField(c))
      return id === C.timegraph && magician(c) && !boss(c) && hint !== H.grave ?
        80 + this.pop(c, id) : -Infinity;
    if (id === C.supremeVenom) return this.venomCopyValue(c, a.card ?? this.board.find(x => x.code === id) ?? printed(id));
    if (id === C.baronne && c.code === C.princess && this.princessToRelease()) return 630;
    if (id === C.xiangke && c.controller === 0 && hasType(c, T.xyz) && !boss(c))
      return c.code === C.absolute && this.deckHas(C.vortex, true) ? 65 : 380 + (c.rank ?? 0);
    if (id === C.talent && c.controller === 1 && c.location === L.HAND) return 250 + this.removal(c, 'return') + this.bodyValue(c);
    if (id === C.lightwurm && [H.target, H.faceUp, C.lightwurm * 16 + 4].some(v => hint === v)) {
      const adapting = hint === C.lightwurm * 16 + 4;
      const preferred = adapting ? c.code === C.lightwurm : c.level === 7;
      return c.controller === 0 && pendulum(c) && !boss(c) ? (preferred ? 400 : 100) : -Infinity;
    }
    if (hint === H.banish && id === C.solblaze)
      return this.solblazeCost(c, a.card) ? 340 - this.searchValue(c, id) / 3 : -Infinity;
    if (hint === H.returnHand && c.controller === 0)
      return this.searchValue(c, id) - Number(boss(c) && mx(c)) * 600;
    if (c.controller === 0 && (hint === H.hand || hint === H.deck || c.location === L.DECK || c.location === L.EXTRA ||
      c.location === L.GY && [C.oaf, C.exceed, C.seer, C.phantasma, C.lightwurm, C.stargazer].some(x => x === id))) return this.searchValue(c, id);
    if ([C.synchron, C.meteorburst, C.mirage, C.phantom, C.ladyange, C.refrain, C.doubleIris, C.absolute].some(x => x === id))
      return c.controller === 0 ? this.bodyValue(c) - Number(boss(c)) * 300 : -Infinity;
    return -Infinity;
  }

  private compulsoryValue(c: Card, source: number, hint: number): number {
    if (hint === H.destroy && source === C.iris && c.controller !== 0) return -1000;
    if (c.controller === 1) return hint === H.release ? -500 : 200 + this.removal(c, hint === H.banish ? 'banish' : 'send');
    const protectedCard = isField(c) && (protectedFromPop(c) ||
      source === C.override && hint === H.destroy && protectedFromOverride(c));
    const reserved = inPZone(c) || isField(c) && LINK_BRIDGES.has(c.code);
    return this.forcedCost(c, source) - Number(protectedCard) * 1000 - Number(reserved) * 170 +
      Number(disabled(c)) * 55 - Math.max(0, c.attack ?? 0) / 100;
  }
  private materialRank(c: Card, code: number, committed: boolean): number {
    const value = this.materialValue(c, code);
    return committed && !Number.isFinite(value) ? -350 + this.compulsoryValue(c, code, H.link) : value;
  }
  private committedSelection(cards: Card[], selected: Card[], count: number, source: number, hint: number): Decision {
    const rank = indexed(cards, c => this.compulsoryValue(c, source, hint));
    if (this.p.opcode === 26) {
      if (this.p.finishable) return this.finish('提交原核已判定合法的选择');
      if (rank.length) return this.indices([rank[0].index], '从原核允许的续选中支付最低代价');
      const undo = indexed(selected, c => -this.compulsoryValue(c, source, hint))[0];
      if (undo) return this.indices([cards.length + undo.index], '撤回代价最高的已选卡以继续');
    } else if (rank.length >= count) {
      return this.indices(rank.slice(0, count).map(x => x.index), '从原核允许的对象中选择最低代价组合');
    }
    return fail(`opcode ${this.p.opcode} 的强制候选数量不足`);
  }
  private ritualMaterialValue(c: Card): number {
    return this.compulsoryValue(c, C.advent, H.release) + (c.location === L.EXTRA ? 170 : 0);
  }
  private ritualPlan(target: Card, cards: readonly Card[], selected: readonly Card[]): Card[] | undefined {
    const level = target.level ?? 0;
    if (!level || selected.some(c => protectedFromPop(c))) return undefined;
    const remaining = cards.filter(c => c.controller === 0 && !protectedFromPop(c) &&
      !same(c, target) && !selected.some(x => same(c, x)) && (c.level ?? 0) > 0);
    let best: Card[] | undefined;
    let bestScore = -Infinity;
    const visit = (at: number, list: Card[], total: number, smallest: number, score: number) => {
      if (total >= level) {
        if (total - smallest < level && (this.freeMain() || list.some(mx)) && score > bestScore) {
          best = list;
          bestScore = score;
        }
        return;
      }
      for (let i = at; i < remaining.length; i++) {
        const c = remaining[i], weight = c.level!;
        visit(i + 1, [...list, c], total + weight, Math.min(smallest, weight), score + this.ritualMaterialValue(c) - 250);
      }
    };
    visit(0, [...selected], selected.reduce((n, c) => n + (c.level ?? 0), 0),
      Math.min(...selected.map(c => c.level ?? 0)), 0);
    return best;
  }

  private pendulumSelection(cards: Card[], selected: Card[], min: number, max: number): Decision {
    if (this.scales.length !== 2) return this.committedSelection(cards, selected, min, 0, H.summon);
    const [a, b] = this.scales;
    const capacity = this.pendulumQuota();
    const extra = selected.filter(c => c.location === L.EXTRA).length;
    const hand = selected.length - extra;
    const limits = (c: Card) => c.location === L.EXTRA ? extra < capacity.extra &&
      (extra < this.linkedFree().length + Number(this.extraMonsterZoneFree())) : hand < capacity.main;
    // The Lua procedure's toggle max is often the size of the next move,
    // rather than the final group length. The three zone quotas are absolute.
    const origins = selected.map(c => c.location);
    const cost = this.obs.drawCost(origins);
    const rows = indexed(cards, c => (c.location === L.HAND || c.location === L.EXTRA) && limits(c) &&
      this.isPendulumBody(c, a, b) && this.taxAllows([...origins, c.location]) ?
      this.bodyValue(c) - (this.obs.drawCost([...origins, c.location]) - cost) * 100 : -Infinity)
      .filter(x => Number.isFinite(x.score));
    if (this.p.opcode === 26) {
      if (this.p.finishable && (!rows.length || selected.length >= capacity.total)) return this.finish('确认灵摆召唤批次');
      if (!rows.length || selected.length >= capacity.total)
        return this.committedSelection(cards, selected, 1, 0, H.summon);
      return this.indices([rows[0].index], '将可召唤的最高收益怪兽加入同一灵摆批次');
    }
    const picked: number[] = [];
    let fromExtra = 0, fromHand = 0;
    for (const row of rows) {
      if (picked.length >= Math.min(max, capacity.total)) break;
      if (row.card.location === L.EXTRA ? fromExtra >= capacity.extra : fromHand >= capacity.main) continue;
      if (!this.taxAllows([...Array<number>(fromExtra).fill(L.EXTRA), ...Array<number>(fromHand).fill(L.HAND), row.card.location])) continue;
      picked.push(row.index);
      if (row.card.location === L.EXTRA) fromExtra++;
      else fromHand++;
    }
    if (picked.length < min) return this.committedSelection(cards, selected, min, 0, H.summon);
    return this.indices(picked, '按主怪兽区及额外卡组名额提交灵摆批次');
  }

  private selection(): Decision {
    const p = this.p, op = p.opcode, a = this.actor(), id = a.code;
    if (!p.cards) return fail(`opcode ${op} 缺少候选卡`);
    const cards = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const pool = [...cards, ...selected];
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < 0 || op !== 20 && min > max)
      return fail(`opcode ${op} 非法数量范围`);
    const hint = typeof p.hint === 'number' ? p.hint : this.obs.hint;
    if (this.obs.intent?.action === 'pendulum') return this.pendulumSelection(cards, selected, min, max);
    const attacker = this.attacker();
    if (op === 15 && attacker && (this.obs.intent?.action === 'attack' || hint === H.attack) &&
      isBattleAttackTargetPrompt(this.ourTurn, this.battle, this.chains.length, min, max, cards)) {
      const best = indexed(cards, c => this.battleScore(attacker, c))[0];
      if (best.score <= 0 && p.cancelable) {
        this.obs.cancelledAttacks.add(key(attacker));
        return this.finish('撤回会反伤或亏损的攻击');
      }
      return this.indices([best.index], '选择实际战斗对象');
    }
    if (op === 20) return this.tributes(cards, min, max);
    const destination = this.obs.destination;
    if (op === 26 && hint === H.release && (id === C.advent || destination && hasType(destination, T.ritual))) {
      if (p.finishable) return this.finish('确认已足额的仪式解放');
      const plan = destination && this.ritualPlan(destination, cards, selected);
      const rows = indexed(cards, c => (!plan || plan.some(x => same(x, c))) && !protectedFromPop(c) ?
        this.ritualMaterialValue(c) : -Infinity).filter(x => Number.isFinite(x.score));
      return rows.length ? this.indices([rows[0].index], '加入可完成仪式等级要求的低代价素材') :
        this.committedSelection(cards, selected, min, id, hint);
    }
    const extraChoice = cards.length > 0 && cards.every(c => c.location === L.EXTRA) && hint !== H.fusion &&
      (hint === H.summon || id === C.ip || FUSION_SOURCES.has(id) || id === C.absolute && a.index === 1);
    const fusion = hint === H.fusion || !extraChoice && FUSION_SOURCES.has(id) && this.obs.resolving?.code === id &&
      (op === 26 || destination && isMaterialSelectionPrompt(op, id, pool, NON_MATERIAL, FUSION_SOURCES)) &&
      hint !== H.target && hint !== H.release && !(id === C.gaze && hint !== H.fusion);
    const summonMaterial = !extraChoice && !!destination && (
      [H.link, H.xyz, H.synchro].some(v => v === hint) ||
      isMaterialSelectionPrompt(op, destination.code, pool, NON_MATERIAL, FUSION_SOURCES) ||
      id === C.ip && hasType(destination, T.link) && pool.length > 0 && pool.every(mx) ||
      this.obs.intent?.action === 'special' && cards.every(mx));
    if (destination && summonMaterial && !fusion) return this.materialSelection(destination, cards, selected, hint);
    if (id === C.sp && a.index !== 1 && cards.length && cards.every(c => c.controller === 0)) {
      if (p.cancelable && hint === H.fieldOrGrave && this.foeGrave.length)
        return this.finish('切换到对方墓地寻找小夜骑士的除外对象');
    }

    const paired = id === C.sp && a.index === 1 && op === 26 && pool.some(c => c.controller === 1) ||
      id === C.timegraph && op === 26 &&
      pool.some(c => c.controller === 0) && pool.some(c => c.controller === 1);
    const ownChosen = selected.filter(c => c.controller === 0).length;
    const foeChosen = selected.length - ownChosen;
    if (op === 26 && paired && p.finishable && (ownChosen === 1 && foeChosen === 1 ||
      shouldStopPairedUnselect(selected, cards, boss))) return this.finish('确认双方各一张对象');
    const rows = indexed(cards, c => {
      if (paired && ownChosen !== foeChosen && c.controller !== Number(ownChosen > foeChosen)) return -Infinity;
      if (paired && !selected.length && c.controller === 0 && cards.some(x => x.controller === 1)) return -Infinity;
      if (fusion) return this.fusionValue(c, destination?.code ?? 0, id, selected);
      if (extraChoice && [C.ip, C.absolute, C.gaze, C.ostinato, C.concerto, C.soul, C.oddFusion, C.dissolver, C.starfrost].some(x => x === id))
        return this.summonTarget(c, a);
      return this.targetValue(c, a, pool, hint);
    }).filter(x => Number.isFinite(x.score));
    if (id === C.override && hint === H.destroy && !rows.length && p.cancelable)
      return this.finish('超驭龙没有安全的破坏对象');
    if (op === 26) {
      const desired = paired ? 2 : fusion && (id === C.soul || destination?.code === C.zarc) ? 4 :
        fusion && destination ? 2 : min;
      if (p.finishable && (selected.length >= desired || !rows.length || fusion))
        return this.finish(fusion ? '确认原核已判定合法的融合素材' : '确认已选效果对象');
      if (!rows.length) return this.committedSelection(cards, selected, min, id, hint);
      if (extraChoice && !fusion) this.obs.destination = rows[0].card;
      if (id === C.supremeVenom && !fusion) this.obs.venomTarget = rows[0].card;
      return this.indices([rows[0].index], fusion ? '加入融合素材' : '加入效果对象');
    }
    const optionalBatch = id === C.rebellionXyz && hint === H.destroy || id === C.sorcerer && hint === H.hand;
    const count = optionalBatch ? Math.max(min, Math.min(max, rows.filter(x => x.score > 0).length)) : min;
    if (count > rows.length) return this.committedSelection(cards, selected, count, id, hint);
    if (count === 1 && (extraChoice || [H.summon, H.ritual].some(x => x === hint) && hasType(rows[0].card, T.ritual)))
      this.obs.destination = rows[0].card;
    if (count === 1 && id === C.supremeVenom && !fusion) this.obs.venomTarget = rows[0].card;
    return this.indices(rows.slice(0, count).map(x => x.index), `为 ${id} 选择 ${count} 张${fusion ? '融合素材' : '效果对象'}`);
  }

  private materialSelection(destination: Card, cards: Card[], selected: Card[], hint: number): Decision {
    const { code } = destination;
    const op = this.p.opcode;
    const link = hasType(destination, T.link);
    const source = this.actor();
    if (code === C.destruction || code === C.supremeVenom) {
      if (op === 26 && this.p.finishable && selected.length > 0) return this.finish('确认额外卡组特殊召唤代价');
      const rows = indexed(cards, c => this.materialValue(c, code)).filter(x => Number.isFinite(x.score));
      const count = op === 26 ? 1 : this.p.min ?? 1;
      if (rows.length < count) return this.committedSelection(cards, selected, count, code, hint);
      return this.indices(rows.slice(0, count).map(x => x.index), '保留终场怪兽并支付特殊召唤代价');
    }
    if (op === 15 && hint === H.synchro && this.p.min === 1 && this.p.max === 1) {
      const rows = indexed(cards, c => {
        const completion = this.nonLinkPlan(code, this.board, [c]);
        return completion ? this.materialValue(c, code) + 10 : -Infinity;
      }).filter(x => Number.isFinite(x.score));
      if (!rows.length) return this.committedSelection(cards, selected, 1, code, hint);
      return this.indices([rows[0].index], '先选能凑齐完整等级的调整');
    }
    const required = source.code === C.ip ? this.board.find(c => c.code === C.ip) : undefined;
    const preferred = link ? this.linkPlan(code, cards, selected, required) : this.nonLinkPlan(code, cards, selected);
    if (op === 26 && this.p.finishable && (!preferred || preferred.length === selected.length))
      return this.finish('确认原核合法的素材组合');
    const plan = preferred ?? (link ? this.linkPlan(code, cards, selected, required, false, true) :
      this.nonLinkPlan(code, cards, selected, true));
    if (!plan) return this.committedSelection(cards, selected, this.p.min ?? 1, code, hint);
    const rows = indexed(cards, c => plan.some(x => same(x, c)) ? this.materialRank(c, code, !preferred) : -Infinity)
      .filter(x => Number.isFinite(x.score));
    if (op === 26) {
      const row = rows[0];
      if (!row) return this.committedSelection(cards, selected, 1, code, hint);
      return this.indices([row.index], '选择可完成素材计划的原核候选');
    }
    if (rows.length < (this.p.min ?? 1) || rows.length > (this.p.max ?? rows.length))
      return this.committedSelection(cards, selected, this.p.min ?? 1, code, hint);
    return this.indices(rows.map(x => x.index), '提交完整额外卡组素材');
  }

  private tributes(cards: Card[], required: number, max: number): Decision {
    let plan: number[] | undefined, best = -Infinity;
    const entries = cards.map((card, index) => ({ card, index }));
    groups(entries, 1, Math.min(max, entries.length), batch => {
      if (batch.reduce((n, x) => n + (x.card.tribute ?? 1), 0) < required) return;
      const score = batch.reduce((n, x) => n + this.forcedCost(x.card, this.actor().code) - 250, 0);
      if (score > best) { best = score; plan = batch.map(x => x.index); }
    });
    if (!plan) return fail('原核候选无法支付解放总量');
    return this.indices(plan, '按解放权重支付最少成本');
  }

  private sum(): Decision {
    const p = this.p;
    const cards = p.cards?.map(c => this.detail(c));
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const target = p.target;
    const mode = p.mode ?? 0;
    const min = p.min ?? 0, max = p.max || 63;
    if (!cards || target === undefined || !Number.isSafeInteger(target) || target < 1 ||
      (mode !== 0 && mode !== 1) || !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min)
      return fail('非法原核等级或素材合计请求');
    const destination = this.obs.destination?.code ?? this.actor().code;
    const synchro = hasType(printed(destination), T.synchro);
    const limit = Math.min(mode ? cards.length : max, 63 - mandatory.length);
    const weights = [...mandatory, ...cards].map(c => {
      const n = c.parameter ?? c.level;
      if (n === undefined || !Number.isSafeInteger(n) || n < 1) return fail('原核素材缺少等级权重');
      const low = n & 0x80000000 ? n & 0x7fffffff : n & 0xffff;
      const high = n & 0x80000000 ? low : n >>> 16 || low;
      return high === low ? [low] : [low, high];
    });
    const candidates = cards.map((c, index) => ({ c, index })).filter(x => Number.isFinite(this.materialValue(x.c, destination)));
    let best: number[] | undefined, bestScore = -Infinity;
    groups(candidates, mode ? 0 : Math.min(min, limit), Math.min(limit, candidates.length), rows => {
      const all = [...mandatory, ...rows.map(x => x.c)];
      if (synchro && !this.synchroLegal(all, destination)) return;
      const values = [...weights.slice(0, mandatory.length), ...rows.map(x => weights[x.index + mandatory.length])];
      if (mode) {
        const floor = values.reduce((n, w) => n + Math.min(...w), 0);
        const ceil = values.reduce((n, w) => n + Math.max(...w), 0);
        if (ceil < target || floor - Math.min(...values.flat()) >= target) return;
      } else {
        let sums = new Set([0]);
        for (const w of values) sums = new Set([...sums].flatMap(n => w.map(v => n + v)).filter(n => n <= target));
        if (!sums.has(target)) return;
      }
      const score = rows.reduce((n, x) => n + this.materialValue(x.c, destination) - 220, 0);
      if (score > bestScore) { best = rows.map(x => x.index); bestScore = score; }
    });
    if (!best) return fail(`素材无法合法达到 ${target}`);
    return this.indices(best, `提交原核合计 ${target}，保留强制素材顺序`);
  }

  private places(): Decision {
    const places = this.p.places, count = Math.max(1, this.p.count ?? 1);
    const a = this.actor(), destination = this.obs.arriving ?? this.obs.destination ?? a.card;
    const intent = this.obs.intent;
    if (!places || !Number.isInteger(count) || count > places.length ||
      places.some(x => ![0, 1].includes(x.controller) || x.sequence < 0 || x.sequence > 7 ||
        x.location !== L.MZ && x.location !== L.SZ)) return fail('原核区位候选无效');
    const asScale = intent?.action === 'scale' || pendulum(destination ?? printed(a.code)) &&
      places.every(x => x.location === L.SZ && [0, 4, 6, 7].includes(x.sequence));
    const pendulumSummon = intent?.action === 'pendulum';
    const fromExtra = pendulumSummon && destination?.location === L.EXTRA;
    const freeLinked = this.linkedFree();
    const bridge = destination && LINK_BRIDGES.has(destination.code);
    const rows = indexed(places, place => {
      const center = 10 - Math.abs(2 - place.sequence);
      const blockedColumn = place.controller === 0 && place.location === L.SZ &&
        this.obs.impermColumns.has(spellColumn(place.sequence)) ? 1000 : 0;
      if (this.p.opcode === 24) return (place.controller === 1 ? 150 : -90) +
        (place.location === L.MZ ? 32 : 0) - (place.controller === 0 && [0, 4].includes(place.sequence) ? 70 : 0) + center - blockedColumn;
      if (place.controller !== 0) return -Infinity;
      if (place.location === L.SZ) {
        if (a.code === C.iris && place.sequence === 5) return 500;
        if (asScale) {
          if (![0, 4, 6, 7].includes(place.sequence)) return -Infinity;
          const c = intent?.card ?? destination ?? printed(a.code);
          const estimated = this.bestPair(this.hand.filter(x => !same(c, x)), [...this.scales, { ...c, sequence: place.sequence }]);
          return 335 + (Number.isFinite(estimated) ? estimated / 3 : 0) - place.sequence / 10 - blockedColumn;
        }
        const mirrored = this.foes.find(c => c.location === L.SZ && c.sequence === 4 - place.sequence);
        return 130 + center + (a.code === C.imperm && mirrored && !face(mirrored) ? 20 : 0) -
          ([0, 4].includes(place.sequence) ? 95 : 0) - blockedColumn;
      }
      if (bridge && destination) {
        const zones = linkedMainZones({ ...destination, ...place, position: 1 });
        const available = zones.filter(i => !this.own.some(c => c.location === L.MZ && c.sequence === i)).length;
        return 220 + available * 75 + Number(place.sequence >= 5 && destination.code === C.beyond) * 29 + center;
      }
      if (pendulumSummon && fromExtra) return center + (place.sequence >= 5 ? 90 : 60 + Number(freeLinked.includes(place.sequence)) * 25);
      return 145 + center - Number(place.sequence >= 5) * 120 - Number(freeLinked.includes(place.sequence)) *
        (this.obs.pendulumCount > 0 && !pendulumSummon ? 4 : 65);
    });
    const best = rows.slice(0, count);
    if (best.some(x => !Number.isFinite(x.score))) return fail('缺少可用的原核区位');
    return this.indices(best.map(x => x.index), this.p.opcode === 24 ? '优先封锁对方战术区位' :
      asScale ? '将刻度放入灵摆区' : '保留连接端及后续灵摆区位');
  }
  private position(): Decision {
    const intended = this.obs.arriving ?? this.obs.destination ?? this.obs.intent?.card;
    const code = resolvePromptCardCode(this.p) || intended?.code || this.actor().code;
    const card = intended?.code === code ? intended : printed(code);
    const canAttack = this.ourTurn && this.state.turn > 1 && this.state.phase < MAIN2;
    const preferred = code === C.bagooska && !(canAttack && this.foeMonsters.length === 0 &&
      this.board.reduce((n, x) => n + Math.max(0, x.attack ?? 0), Math.max(0, card.attack ?? 0)) >= this.state.lp[1])
      ? P.DEFENSE : publicBattlePosition(card, this.cards, canAttack);
    const order = preferred === P.ATTACK ? [1, 4, 8, 2] : [4, 1, 8, 2];
    const choice = order.find(v => this.choices.some(x => x.value === v));
    if (choice === undefined) return fail('没有合法表示形式');
    return this.value(choice, code === C.bagooska ? '按止损或斩杀窗口安排睡梦貘表示' : '按公开战力选择怪兽表示');
  }
  private counters(): Decision {
    const cards = this.p.cards?.map(c => this.detail(c)), count = this.p.count;
    if (!cards || count === undefined || !Number.isSafeInteger(count) || count < 0 ||
      cards.some(c => c.available === undefined || !Number.isSafeInteger(c.available) || c.available < 0))
      return fail('原核计数器支付格式无效');
    const counts = cards.map(() => 0);
    let left = count;
    for (const row of indexed(cards, c => c.controller === 1 ? 500 : this.forcedCost(c, this.actor().code))) {
      counts[row.index] = Math.min(row.card.available!, left);
      left -= counts[row.index];
    }
    if (left) return fail('原核计数器剩余量不足');
    return { answer: { counts }, reason: '优先支付对方或低机会成本位置的指示物' };
  }
  private sort(): Decision {
    if (!this.p.cards?.length) return fail('原核排序缺少候选');
    const rows = indexed(this.p.cards.map(c => this.detail(c)), c => this.p.opcode === 21 ?
      (c.code === C.bacha || c.code === C.harmonizing ? 390 : this.searchValue(c, 0)) :
      this.bodyValue(c));
    return this.indices(rows.map(x => x.index), this.p.opcode === 21 ? '把关键展开效果压在连锁底部' : '按后续资源价值排序');
  }
  private declareCrossout(): Decision {
    const source = this.actor();
    const enemy = this.chains.findLast(x => x.owner === 1 && !x.disabled);
    if (source.code !== C.crossout || !enemy || !this.p.filters?.length) return fail('抹杀宣言缺少连锁或原核卡号列表');
    const filters = this.p.filters;
    for (let i = 0; i < filters.length;) {
      const first = i === 0;
      const code = filters[i++];
      if (code <= 0 || code >= 0x40000000 || filters[i++] !== 0x40000100 ||
        !first && filters[i++] !== 0x40000005) return fail('抹杀的原核宣言过滤器格式不符');
      if (artworkCode(code) === enemy.card) return { answer: { value: code }, reason: '抹杀宣言对方连锁卡的实体卡号' };
    }
    return fail('抹杀的原核列表缺少对方连锁卡');
  }

  answer(): Decision {
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: case 143: return this.option();
      case 15: case 20: case 26: return this.selection();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 142: return this.declareCrossout();
      case 132: return this.value(3, '猜拳出布');
      default: return fail('未支持原核 opcode ' + this.p.opcode);
    }
  }
}

export class OddEyesPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: OddEyesDeck;
  private readonly variant: Variant;
  private readonly obs = new Observation();
  private decisions = 0;
  private readonly trace: Array<{ opcode: number; turn: number; reason: string }> = [];
  private scales: number[] = [];

  constructor(deck: OddEyesDeck) {
    this.deck = artworkDeck(deck);
    this.variant = variantOf(this.deck);
  }

  answer(state: State, messages?: readonly NativeMessage[]): Decision | null {
    if (!state || !Array.isArray(state.cards) || !Array.isArray(state.lp) || state.lp.length !== 2 ||
      !Number.isInteger(state.turn) || ![0, 1].includes(state.turnPlayer)) fail('原核可见状态无效');
    this.obs.observe(state.turn, messages);
    if (!state.prompt) return null;
    if (state.prompt.retry || state.prompt.player !== undefined && state.prompt.player !== 0)
      return fail('收到 RETRY 或非本驾驶位的原核请求');
    const view = artworkView(state);
    const policy = new Policy(view, view.prompt!, this.obs, this.deck, this.variant);
    const decision = this.cardPolicy.answer(view, messages) ?? policy.answer();
    this.scales = policy.currentScales();
    this.decisions++;
    this.trace.push({ opcode: state.prompt.opcode, turn: state.turn, reason: decision.reason });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    return {
      program: 'oddeyes' as const, variant: this.variant, turn: this.obs.turn, decisions: this.decisions,
      scales: [...this.scales], pendulumSummons: this.obs.pendulumCount,
      locks: { beyond: this.obs.beyondLock, fourHeavenly: this.obs.fourLock, darkPendulum: this.obs.darkOnly,
        extraPendulum: this.obs.extraPendulum, draw: this.obs.droll },
      drawTax: { active: [...this.obs.taxes.keys()], draws: this.obs.taxDraws, specials: this.obs.taxedSpecials },
      trace: this.trace.map(x => ({ ...x })),
    };
  }
}
