import { CardPolicy } from './SharedCardPolicy.ts';
import { hasLinkSummonZone, planLinkMaterials } from './SharedLinkMaterials.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, isDrawTax, type UtilityFrame } from './SharedUtilityPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
  type GuardrailCard, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicOpponentFusionMaterial, publicRemovalInterruptionValue, publicRemovalWindowValue,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBoard, publicEffectRevivesFromGrave, publicEffectOnlyNegatesFieldTargets, publicEffectSpecialSummons,
  publicEffectThreatensFieldTarget, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, type PublicEffect,
} from './SharedPublicEffects.ts';

/** Printed identities from the MDPro3 zh-CN card database. */
export const YUMMY = {
  requiem: 2463794, // 刻魔的镇魂棺
  lollipop: 4215180, // 棒棒糖猫☆味美喵
  chainDragon: 4891376, // 锁缚龙 锁镰
  songs: 6325660, // 霆王的闪光
  imperm: 10045474, // 无限泡影
  marshmallow: 10966439, // 棉花糖猫☆味美喵
  garura: 11765832, // 共命之翼 迦楼罗
  preparation: 13048472, // 仪式的事前准备
  habakiri: 13332685, // 天羽羽斩之巳剑
  diabell: 14307929, // 白森林的妖魔 迪亚贝尔
  ash: 14558127, // 灰流丽
  starHam: 15123983, // 明星仓鼠
  saji: 18176525, // 巳剑之尊 佐士
  dotscaper: 18789533, // 点阵图跳离士
  murakumo: 19899073, // 天丛云之巳剑
  debtor: 20934683, // 蓟花之欠债者
  timaeus: 22283204, // 蒂迈欧之眼光
  gravityController: 23656668, // 重力控制者
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  lacrima: 28803166, // 红泪之魔 落泪
  sp: 29301450, // S：P小夜骑士
  surprise: 29369059, // 味美喵☆惊喜奖品
  snatchy: 30581601, // 味美喵★点心抓取猫
  cupcake: 31425736, // 奶油蛋糕杯猫☆味美喵
  cupcakePrize: 31603289, // 奶油蛋糕杯猫★味美喵奖品
  piriReis: 33907039, // 皮里·雷斯地图
  reprodocus: 34989413, // 复制梁龙
  dragoon: 37818794, // 超魔导龙骑士-真红眼龙骑士
  rizette: 38648860, // 白森林的圣徒 莉泽特
  aromasa: 40543231, // 巳剑之尊 麁正
  kuriboh: 41999284, // 连接栗子球
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  prayers: 45171524, // 巳剑劝请
  silvia: 46396218, // 背信圣徒 森厄狼母
  lacrimaFusion: 46640168, // 刻魔 落泪之日
  superPoly: 48130397, // 超融合
  ukanomitsune: 49451215, // 宇迦御狐之御稻成
  mirror: 49721684, // 巳剑之神镜
  sequence: 49867899, // 刻魔的大圣棺
  mourner: 52038441, // 朔夜时雨
  drones: 52340444, // 闪刀机-大黄蜂浮游单元
  mudragon: 54757758, // 沼地的泥龙王
  futsu: 55397172, // 布都御魂之巳剑
  darkMagician: 59400890, // 毁灭之黑魔术师
  ogre: 59438930, // 幽鬼兔
  almiraj: 60303245, // 转生炎兽 独角兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  camellia: 63013339, // 闪刀姬-卡米丽娅
  engage: 63166095, // 闪刀起动-交闪
  kagari: 63288573, // 闪刀姬-燎里
  deception: 66328392, // 罪宝的欺骗
  garden: 66975205, // 味美喵娱乐☆小巧可爱箱庭
  cookiePrize: 67098897, // 曲奇饼猫★味美喵奖品
  cookie: 68810435, // 曲奇饼猫☆味美喵
  diabellstar: 72270339, // 黑魔女 迪亚贝尔斯塔尔
  obedience: 72537897, // 魔兽的怀柔
  vampire: 73082255, // 真血公 吸血鬼
  muRcielago: 73391962, // 告死圣徒 濡血蝠鬼
  belle: 73642296, // 屋敷童
  rciela: 77313225, // 白森林的魔性 濡血蝠
  caesar: 79559912, // DDD 怒涛大王 决策凯撒
  wanted: 80845034, // “罪宝狩猎之恶魔”
  ritual: 81560239, // 巳剑降临
  marcher: 81846453, // 武力军奏
  purulia: 84192580, // 欢聚友伴·抖抖海月水母
  prosperity: 84211599, // 金满而谦虚之壶
  typhon: 93039339, // 灾厄之星 提·丰
  lollipopPrize: 93192592, // 棒棒糖猫★味美喵奖品
  acropolis: 93360904, // 味美喵娱乐★大开胃口火箭
  droll: 94145021, // 小丑与锁鸟
  sanctity: 94845588, // 神圣蓟花
  theseus: 96334243, // 忒修斯魔栖物
  impulse: 97045737, // 圣王的粉碎
  veiler: 97268402, // 效果遮蒙者
  souls: 97631303, // 魔术师双魂
  lurrie: 97651498, // 魔轰神 路里
  tract: 98567237, // 刻魔的咏圣
  mistakenArrest: 4227096, // 误捕
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  lightningStorm: 14532163, // 闪电风暴
  greatPurification: 17954937, // 巳剑大祓
  duster: 18144506, // 鹰身女妖的羽毛扫
  talents: 25311006, // 三战之才
  nibiru: 27204311, // 原始生命态 尼比鲁
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  gamma: 38814750, // PSY骨架装备·γ
  judgment: 41420027, // 神之宣告
  retaliating: 46502744, // 应战的G
  driver: 49036338, // PSY骨架驱动者
  darkRuler: 54693926, // 冥王结界波
  antiSpell: 58921041, // 魔封的芳香
  crossout: 65681983, // 抹杀之指名者
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  delta: 74203495, // PSY骨架装备·δ
  doubleCyclone: 75652080, // 二重旋风
  beastFusion: 76666602, // 吞食圣痕之龙
  solemnNotice: 78114463, // 神之密告
  desirae: 82135803, // 刻魔 震怒之日
  helping: 86762958, // 协助摆位★味美喵！
  meowls: 87126721, // 欢聚友伴·喵喵豹猫
  regrasp: 65853758, // 味美喵★重新抓取
  yummyWay: 56870908, // 味美☆味美☆味美喵
} as const;

// Printed stats for native prompts that carry an ID and slot without query metadata.
const printed: Partial<Record<number, Pick<Card, 'type' | 'level' | 'attack' | 'defense' | 'race' | 'attribute' | 'link' | 'rank'>>> = {
  [YUMMY.requiem]: { type: 0x4000021, link: 1, attack: 600, race: 0x8, attribute: 0x10 },
  [YUMMY.lollipop]: { type: 0x21, level: 1, attack: 600, defense: 1200, race: 0x4000, attribute: 0x10 },
  [YUMMY.chainDragon]: { type: 0x3021, level: 7, attack: 2800, defense: 2100, race: 0x2000, attribute: 0x20 },
  [YUMMY.songs]: { type: 0x4 },
  [YUMMY.imperm]: { type: 0x4 },
  [YUMMY.marshmallow]: { type: 0x21, level: 1, attack: 800, defense: 600, race: 0x4000, attribute: 0x10 },
  [YUMMY.garura]: { type: 0x61, level: 6, attack: 1500, defense: 2400, race: 0x200, attribute: 0x20 },
  [YUMMY.preparation]: { type: 0x2 },
  [YUMMY.habakiri]: { type: 0xa1, level: 8, attack: 2400, defense: 1800, race: 0x80000, attribute: 0x20 },
  [YUMMY.diabell]: { type: 0x2021, level: 8, attack: 2500, defense: 2000, race: 0x2000000, attribute: 0x10 },
  [YUMMY.ash]: { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 0x10, attribute: 0x4 },
  [YUMMY.starHam]: { type: 0x2021, level: 3, attack: 1000, defense: 1200, race: 0x4000, attribute: 0x10 },
  [YUMMY.saji]: { type: 0x21, level: 4, attack: 1000, defense: 1700, race: 0x80000, attribute: 0x20 },
  [YUMMY.dotscaper]: { type: 0x21, level: 1, attack: 0, defense: 2100, race: 0x1000000, attribute: 0x1 },
  [YUMMY.murakumo]: { type: 0xa1, level: 8, attack: 3200, defense: 800, race: 0x80000, attribute: 0x20 },
  [YUMMY.debtor]: { type: 0x10002 },
  [YUMMY.timaeus]: { type: 0x10002 },
  [YUMMY.gravityController]: { type: 0x4000021, link: 1, attack: 1000, race: 0x100000, attribute: 0x20 },
  [YUMMY.called]: { type: 0x10002 },
  [YUMMY.droplet]: { type: 0x10002 },
  [YUMMY.lacrima]: { type: 0x21, level: 4, attack: 1200, defense: 1200, race: 0x8, attribute: 0x10 },
  [YUMMY.sp]: { type: 0x4000021, link: 2, attack: 1600, race: 0x1, attribute: 0x20 },
  [YUMMY.surprise]: { type: 0x10002 },
  [YUMMY.snatchy]: { type: 0x4000021, link: 1, attack: 600, race: 0x4000, attribute: 0x10 },
  [YUMMY.cupcake]: { type: 0x21, level: 1, attack: 0, defense: 1600, race: 0x4000, attribute: 0x10 },
  [YUMMY.cupcakePrize]: { type: 0x3021, level: 2, attack: 0, defense: 2200, race: 0x4000, attribute: 0x10 },
  [YUMMY.piriReis]: { type: 0x2 },
  [YUMMY.reprodocus]: { type: 0x4000021, link: 2, attack: 800, race: 0x10000, attribute: 0x1 },
  [YUMMY.dragoon]: { type: 0x61, level: 8, attack: 3000, defense: 2500, race: 0x2, attribute: 0x20 },
  [YUMMY.rizette]: { type: 0x21, level: 2, attack: 0, defense: 0, race: 0x2000000, attribute: 0x10 },
  [YUMMY.aromasa]: { type: 0x21, level: 4, attack: 1200, defense: 900, race: 0x80000, attribute: 0x20 },
  [YUMMY.kuriboh]: { type: 0x4000021, link: 1, attack: 300, race: 0x1000000, attribute: 0x20 },
  [YUMMY.fuwalos]: { type: 0x21, level: 4, attack: 100, defense: 600, race: 0x200, attribute: 0x8 },
  [YUMMY.prayers]: { type: 0x10002 },
  [YUMMY.silvia]: { type: 0x61, level: 6, attack: 1900, defense: 1500, race: 0x2000000, attribute: 0x20 },
  [YUMMY.lacrimaFusion]: { type: 0x61, level: 6, attack: 2400, defense: 2400, race: 0x8, attribute: 0x10 },
  [YUMMY.superPoly]: { type: 0x10002 },
  [YUMMY.ukanomitsune]: { type: 0x4000021, link: 2, attack: 1500, race: 0x4000, attribute: 0x10 },
  [YUMMY.mirror]: { type: 0x82 },
  [YUMMY.sequence]: { type: 0x4000021, link: 2, attack: 1200, race: 0x8, attribute: 0x10 },
  [YUMMY.mourner]: { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 0x10, attribute: 0x8 },
  [YUMMY.drones]: { type: 0x10002 },
  [YUMMY.mudragon]: { type: 0x61, level: 4, attack: 1900, defense: 1600, race: 0x800000, attribute: 0x2 },
  [YUMMY.futsu]: { type: 0xa1, level: 8, attack: 2000, defense: 3400, race: 0x80000, attribute: 0x20 },
  [YUMMY.darkMagician]: { type: 0x61, level: 8, attack: 2800, defense: 2600, race: 0x2, attribute: 0x20 },
  [YUMMY.ogre]: { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 0x100000, attribute: 0x10 },
  [YUMMY.almiraj]: { type: 0x4000021, link: 1, attack: 0, race: 0x1000000, attribute: 0x4 },
  [YUMMY.engraver]: { type: 0x21, level: 6, attack: 1800, defense: 2400, race: 0x8, attribute: 0x10 },
  [YUMMY.camellia]: { type: 0x4000021, link: 2, attack: 1500, race: 0x20, attribute: 0x20 },
  [YUMMY.engage]: { type: 0x2 },
  [YUMMY.kagari]: { type: 0x4000021, link: 1, attack: 1500, race: 0x20, attribute: 0x4 },
  [YUMMY.deception]: { type: 0x20002 },
  [YUMMY.garden]: { type: 0x80002 },
  [YUMMY.cookiePrize]: { type: 0x3021, level: 2, attack: 1600, defense: 0, race: 0x4000, attribute: 0x10 },
  [YUMMY.cookie]: { type: 0x21, level: 1, attack: 1000, defense: 0, race: 0x4000, attribute: 0x10 },
  [YUMMY.diabellstar]: { type: 0x21, level: 7, attack: 2500, defense: 2000, race: 0x2, attribute: 0x20 },
  [YUMMY.obedience]: { type: 0x2 },
  [YUMMY.vampire]: { type: 0x800021, rank: 8, attack: 3000, defense: 2800, race: 0x10, attribute: 0x20 },
  [YUMMY.muRcielago]: { type: 0x61, level: 6, attack: 2000, defense: 2400, race: 0x2000000, attribute: 0x20 },
  [YUMMY.belle]: { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 0x10, attribute: 0x1 },
  [YUMMY.rciela]: { type: 0x3021, level: 6, attack: 2000, defense: 1500, race: 0x2, attribute: 0x10 },
  [YUMMY.caesar]: { type: 0x800021, rank: 6, attack: 2800, defense: 1800, race: 0x8, attribute: 0x2 },
  [YUMMY.wanted]: { type: 0x10002 },
  [YUMMY.ritual]: { type: 0x82 },
  [YUMMY.marcher]: { type: 0x3021, level: 3, attack: 500, defense: 2200, race: 0x20, attribute: 0x8 },
  [YUMMY.purulia]: { type: 0x21, level: 4, attack: 100, defense: 600, race: 0x40, attribute: 0x2 },
  [YUMMY.prosperity]: { type: 0x2 },
  [YUMMY.typhon]: { type: 0x800021, rank: 12, attack: 2900, defense: 2900, race: 0x8, attribute: 0x20 },
  [YUMMY.lollipopPrize]: { type: 0x3021, level: 2, attack: 1200, defense: 1200, race: 0x4000, attribute: 0x10 },
  [YUMMY.acropolis]: { type: 0x80002 },
  [YUMMY.droll]: { type: 0x21, level: 1, attack: 0, defense: 0, race: 0x2, attribute: 0x8 },
  [YUMMY.sanctity]: { type: 0x2 },
  [YUMMY.theseus]: { type: 0x1041, level: 5, attack: 2200, defense: 1800, race: 0x10, attribute: 0x2 },
  [YUMMY.impulse]: { type: 0x4 },
  [YUMMY.veiler]: { type: 0x1021, level: 1, attack: 0, defense: 0, race: 0x2, attribute: 0x10 },
  [YUMMY.souls]: { type: 0x21, level: 1, attack: 0, defense: 0, race: 0x2, attribute: 0x20 },
  [YUMMY.lurrie]: { type: 0x21, level: 1, attack: 200, defense: 400, race: 0x8, attribute: 0x10 },
  [YUMMY.tract]: { type: 0x2 },
  [YUMMY.mistakenArrest]: { type: 0x10002 },
  [YUMMY.druiswurm]: { type: 0x21, level: 6, attack: 2500, defense: 2000, race: 0x2000, attribute: 0x20 },
  [YUMMY.lightningStorm]: { type: 0x2 },
  [YUMMY.greatPurification]: { type: 0x4 },
  [YUMMY.duster]: { type: 0x2 },
  [YUMMY.talents]: { type: 0x2 },
  [YUMMY.nibiru]: { type: 0x21, level: 11, attack: 3000, defense: 600, race: 0x100, attribute: 0x10 },
  [YUMMY.magnamhut]: { type: 0x21, level: 6, attack: 2500, defense: 2000, race: 0x2000, attribute: 0x20 },
  [YUMMY.gamma]: { type: 0x2001021, level: 2, attack: 1000, defense: 0, race: 0x100000, attribute: 0x10 },
  [YUMMY.judgment]: { type: 0x100004 },
  [YUMMY.retaliating]: { type: 0x21, level: 4, attack: 1400, defense: 1400, race: 0x800, attribute: 0x1 },
  [YUMMY.driver]: { type: 0x11, level: 6, attack: 2500, defense: 0, race: 0x100000, attribute: 0x10 },
  [YUMMY.darkRuler]: { type: 0x2 },
  [YUMMY.antiSpell]: { type: 0x20004 },
  [YUMMY.crossout]: { type: 0x10002 },
  [YUMMY.baldrake]: { type: 0x21, level: 6, attack: 2500, defense: 2000, race: 0x2000, attribute: 0x20 },
  [YUMMY.delta]: { type: 0x2001021, level: 2, attack: 1200, defense: 0, race: 0x100000, attribute: 0x10 },
  [YUMMY.doubleCyclone]: { type: 0x10002 },
  [YUMMY.beastFusion]: { type: 0x61, level: 8, attack: 3000, defense: 2500, race: 0x4000, attribute: 0x20 },
  [YUMMY.solemnNotice]: { type: 0x100004 },
  [YUMMY.desirae]: { type: 0x61, level: 9, attack: 2800, defense: 2400, race: 0x8, attribute: 0x10 },
  [YUMMY.helping]: { type: 0x20004 },
  [YUMMY.meowls]: { type: 0x21, level: 4, attack: 100, defense: 600, race: 0x4000, attribute: 0x1 },
  [YUMMY.regrasp]: { type: 0x20004 },
  [YUMMY.yummyWay]: { type: 0x20002 },
};

type Deck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  race?: number; attribute?: number; status?: number; overlays?: number[]; linkMarker?: number;
  description?: number | string; direct?: boolean; forced?: boolean; parameter?: number;
  tribute?: number; available?: number; alias?: number; renamed?: boolean;
};
type Place = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; effect?: string };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; card?: Card; code?: number; description?: number;
  hint?: string | number; choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[];
  min?: number; max?: number; count?: number; target?: number; mode?: number; places?: Place[];
  cancelable?: boolean; finishable?: boolean; forced?: boolean; filters?: number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null;
  counts?: ReadonlyArray<Readonly<Record<string, number>>> };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Action = { code: number; effect: number; location: number };
type Chain = Action & {
  index: number; owner: number; sequence: number; description: number; targets: Place[];
  settled?: boolean; negated?: boolean; impermColumn?: number;
  directSummons?: { slot: string; code: number }[];
};
type FusionPlan = { target: number; materials: Card[]; score: number };
type BridgePlan = { materials: Card[]; zone: number; pointed: number; extender?: Card };
type Rating = { score: number; reason: string; fusionPlan?: FusionPlan; bridge?: BridgePlan };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };

const C = YUMMY;
const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MAIN_1 = 0x04, BATTLE_START = 0x08, BATTLE_END = 0x80, MAIN_2 = 0x100, END = 0x200;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4, EFFECT = 0x20, TUNER = 0x1000, TOKEN = 0x4000;
const LINK = 0x4000000, SYNCHRO = 0x2000;
const LIGHT = 0x10, DARK = 0x20, BEAST = 0x4000, FIEND = 0x8;
const ALBAZ = 68468459; // Fallen of Albaz
const FUSION_SUBSTITUTES = new Set([
  6205579, 15717011, 30451366, 50259460, 52101615, 53493204, 79109599, 84040113, 88696724, 99426834,
]);
const PROHIBITED_FUSION_MATERIALS = new Set([
  3410461, 13735899, 28226490, 30864377, 33964637, 38811586, 50893987, 65029288, 79229522, 80453041, 87116928,
]);
// The first three Mikanko always reflect. The smaller monsters require an Equip Card.
const MIKANKO_REFLECT = new Set([81260679, 75771170, 57566760]);
const MIKANKO_EQUIPPED = new Set([6327734, 18377261, 54862960]);
const NIGHTMARE_PAIN = 65261141;
const SPIRIT_OF_YUBEL = 90829280;
const YUBEL_LOVING_DEFENDER = 47172959;
const YUBEL_ATTACK_BURN = new Set([78371393, 4779091, 31764700]);
const YUBEL_BATTLE_WALLS = new Set([...YUBEL_ATTACK_BURN, SPIRIT_OF_YUBEL, 80453041, YUBEL_LOVING_DEFENDER]);
const YUBEL_AMBUSH_SOURCES = new Set([9674034, 93729896, 27979109]); // Samsara D Lotus, Nightmare Throne, Eternal Favorite
const YUBEL_YAMA = 24269961;
const MAXX_C = 23434538;
const JUDGMENT_TRAPS = new Set<number>([C.judgment, C.solemnNotice]);
const CATS = new Set<number>([C.cupcake, C.marshmallow, C.cookie, C.lollipop]);
const PRIZES = new Set<number>([C.cupcakePrize, C.lollipopPrize, C.cookiePrize]);
const FIELDS = new Set<number>([C.garden, C.acropolis]);
const YUMMY_BACKROW = new Set<number>([...FIELDS, C.surprise, C.regrasp, C.helping, C.yummyWay]);
const AZAMINA = new Set<number>([C.silvia, C.muRcielago]);
const RITUALS = new Set<number>([C.habakiri, C.murakumo, C.futsu]);
const REPTILES = new Set<number>([...RITUALS, C.aromasa, C.saji]);
const RITUAL_SPELLS = new Set<number>([C.ritual, C.mirror]);
const EXTRA_BOSSES = new Set<number>([
  C.dragoon, C.chainDragon, C.diabell, C.silvia, C.caesar, C.sp, C.desirae, C.typhon,
]);
const DRAW_TRAPS = new Set<number>([C.fuwalos, C.purulia, C.meowls]);
const HAND_TRAPS = new Set<number>([
  ...GENERIC_HANDTRAPS, C.mourner, C.gamma, C.delta, C.retaliating,
]);
const FUSION_SOURCES = new Set<number>([C.superPoly, C.tract, C.sequence, C.rizette]);
const NON_MATERIAL_TOGGLES = new Set<number>([
  C.sp, C.surprise, C.droplet, C.cookie, C.cookiePrize, C.lollipop, C.songs, C.garden, C.acropolis,
  C.regrasp, C.helping, C.talents, C.ukanomitsune,
]);
const SETTABLE_QUICK_PLAYS = new Set<number>([C.called, C.crossout, C.superPoly, C.droplet, C.surprise, C.doubleCyclone]);
const FIELD_NEGATION = new Set<number>([C.imperm, C.veiler, C.mourner, C.desirae]);
const BYSTIALS = new Set<number>([C.magnamhut, C.druiswurm, C.baldrake]);
const HINTS: Readonly<Record<number, string>> = {
  500: '解放', 501: '丢弃', 502: '破坏', 503: '除外', 504: '送去墓地', 505: '返回手卡',
  506: '加入手卡', 507: '返回卡组', 509: '特殊召唤', 510: '盖放', 511: '融合素材', 512: '同调素材',
  513: '超量素材', 518: '装备', 519: '取除', 520: '控制权', 526: '确认', 527: '放置',
  531: '解放', 532: '取除', 533: '连接素材', 549: '攻击的对象', 551: '效果的对象',
};
const isType = (c: Card, mask: number) => Boolean((c.type ?? 0) & mask);
const faceUp = (c: Card) => Boolean((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => Boolean(c.disabled || (c.status ?? 0) & 1);
const sameSlot = (a: Place, b: Place) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const sameCard = (a: Card, b: Card) => sameSlot(a, b) && a.code === b.code;
const currentName = (c: Card) => c.renamed && c.alias ? artworkCode(c.alias) : c.code;
const canUseFusionMaterial = (c: Card) => c.location === MZ && c.code &&
  (c.type === undefined || isType(c, MONSTER)) && !PROHIBITED_FUSION_MATERIALS.has(c.code);
const address = (c: Place) => `${c.controller}:${c.location}:${c.sequence}`;
const attackKey = (c: Card) => `${c.sequence}:${c.code}`;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const isYummyMonster = (code: number) => CATS.has(code) || PRIZES.has(code) || code === C.snatchy;
const isLightBeast = (c: Card) => c.race === BEAST && c.attribute === LIGHT;
const isBoss = (c: GuardrailCard) => EXTRA_BOSSES.has(c.code) || RITUALS.has(c.code) || PRIZES.has(c.code);
const natural = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const effectIndex = (desc: number, code: number) => Math.floor(desc / 16) === code && code > 0 ? desc % 16 : -1;
const rankBy = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const rate = (score: number, reason: string): Rating => ({ score, reason });
const decline = (reason: string): Rating => rate(-1, reason);

class Memory {
  turn = -1;
  cursor = 0;
  decisions = 0;
  trace: Trace[] = [];
  chains = new Map<number, Chain>();
  used = new Set<string>();
  resolving = 0;
  enemyUsed = new Set<string>();
  readonly enemyTaxes = new Map<number, number>();
  readonly arrivalOrigins = new Map<number, number>();
  taxSpecials = 0;
  taxDraws = 0;
  readonly impermColumns = new Set<number>();
  readonly setBackrow = new Set<string>();
  pendingDirectSummon?: { slot: string; code: number };
  readonly directLocks = new Map<string, { code: number; expiresThisTurn: boolean }>();
  bridge?: BridgePlan;
  placedSpell = false;
  noDirect = false;
  halfDamage = false;
  pending?: Action;
  fusionPlan?: FusionPlan;
  summoned?: Card;
  attacker?: Card;
  otherAttackers: Card[] = [];
  attackRequired = false;
  canceledAttacks = new Set<string>();
  battleDefenders = '';
  mode?: number;
  tributeOffered = false;
  beastOnly = false;
  linkLimit = false;
  typhonLock = false;
  typhonAttempt = false;
  drawLocked = false;
  noDraw = false;
  attributeLock = 0;
  mapTarget = 0;
  normalTarget = 0;
  mapTurn = -1;

  observe(turn: number, history: readonly NativeMessage[]) {
    const resetTurn = () => {
      this.used.clear();
      this.enemyUsed.clear();
      this.noDirect = this.halfDamage = false;
      this.enemyTaxes.clear();
      this.arrivalOrigins.clear();
      this.taxSpecials = this.taxDraws = 0;
      this.impermColumns.clear();
      for (const [key, lock] of this.directLocks) if (lock.expiresThisTurn) this.directLocks.delete(key);
      this.bridge = undefined;
      this.placedSpell = false;
      this.closeChain();
      this.attacker = undefined;
      this.otherAttackers = [];
      this.attackRequired = false;
      this.canceledAttacks.clear();
      this.battleDefenders = '';
      this.normalTarget = 0;
      if (turn > this.mapTurn + 1) this.mapTarget = 0;
      this.beastOnly = this.linkLimit = this.typhonLock = this.typhonAttempt = this.drawLocked = this.noDraw = false;
    };
    if (history.length < this.cursor) throw new Error('YummyPilot: native message history must be cumulative');
    if (turn !== this.turn) resetTurn();
    this.turn = turn;
    const observeEffects = (batch: readonly NativeMessage[]) => {
      for (const event of parseNativeMessages(batch)) {
        switch (event.kind) {
          case 'new_turn': resetTurn(); break;
          case 'chain_end': this.closeChain(); break;
          case 'chaining': {
            const index = event.chainIndex || this.chains.size + 1;
            const spell = { controller: event.controller, location: event.location, sequence: event.sequence };
            const impermColumn = event.code === C.imperm && event.location === SZ &&
              event.sequence < 5 && this.setBackrow.delete(address(spell)) ?
              event.controller === 0 ? event.sequence : 4 - event.sequence : undefined;
            const link: Chain = { impermColumn, code: event.code, effect: event.desc === 0 ? 0 : effectIndex(event.desc, event.code),
              index, owner: event.controller, location: event.location, sequence: event.sequence, description: event.desc, targets: [] };
            this.chains.set(index, link);
            if (link.owner === 0) {
              this.used.add(`${link.code}:${link.effect}`);
              this.pending = undefined;
            } else this.enemyUsed.add(`${link.code}:${link.effect}:${link.location}`);
            break;
          }
          case 'chain_solving': this.resolving = event.chainIndex; break;
          case 'chain_negated': {
            const link = this.chains.get(event.chainIndex);
            if (link) link.negated = true;
            break;
          }
          case 'chain_solved': {
            const link = this.chains.get(event.chainIndex || this.resolving);
            if (link) {
              link.settled = true;
              if (!link.negated) this.applyResolvedEffect(link);
              if (link.owner === 0 && link.code === C.superPoly) this.fusionPlan = undefined;
            }
            this.resolving = 0;
            break;
          }
          case 'move':
            if (event.prevController === 1 && event.prevLocation === MZ ||
                event.newController === 1 && event.newLocation === MZ) this.canceledAttacks.clear();
            if (event.newController === 0 && event.newLocation === MZ) {
              this.summoned = undefined;
              if (this.normalTarget === event.code && this.mapTarget === event.code) this.mapTarget = 0;
            }
            break;
          case 'sp_summoning':
            if (event.controller === 0 && event.code === C.typhon) this.typhonAttempt = true;
            break;
        }
      }
    };
    for (const message of history.slice(this.cursor)) {
      observeEffects([message]);
      if (message.opcode === 40) {
        this.ownDrawTax = false;
        this.ownDrawTaxTurn = -1;
        this.attacked.clear();
        this.attackedTurn = -1;
        continue;
      }
      if (message.opcode === 110) {
        const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
        if (bytes.length >= 4 && bytes[1] === 0 && bytes[2] === MZ) {
          this.attacked.add(address({ controller: bytes[1], location: bytes[2], sequence: bytes[3] }));
          this.attackedTurn = -1;
          if (!this.attacker || this.attacker.sequence !== bytes[3])
            this.attacker = { code: 0, controller: 0, location: MZ, sequence: bytes[3] };
        }
        continue;
      }
      if (![2, 50, 53, 54, 60, 62, 63, 83].includes(message.opcode)) continue;
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], byte => Number.parseInt(byte, 16));
      const zone = (offset: number) => ({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
      const link = this.chains.get(this.resolving) ?? [...this.chains.values()].at(-1);
      if (message.opcode === 83) {
        if (bytes.length !== 2 + bytes[1] * 4) throw new Error('YummyPilot: malformed native target packet');
        if (link) for (let offset = 2; offset < bytes.length; offset += 4) link.targets.push(zone(offset));
      } else if (message.opcode === 50 && bytes.length === 17) {
        const from = zone(5), to = zone(9), before = address(from), after = address(to);
        if (from.location === SZ) this.setBackrow.delete(before);
        if (to.location === SZ && bytes[12] & 10) this.setBackrow.add(after);
        if (from.location === MZ && to.location !== MZ) this.attacked.delete(before);
        if (to.controller === 0 && to.location === MZ && from.location !== MZ)
          this.arrivalOrigins.set(to.sequence, from.location || DECK);
        if (from.location === MZ && before !== after) {
          const lock = this.directLocks.get(before);
          this.directLocks.delete(before);
          if (lock && to.location === MZ && (bytes[12] & FACE_UP)) this.directLocks.set(after, lock);
        }
        if (link?.code === C.imperm && from.location === MZ && before !== after &&
            link.targets.some(c => sameSlot(c, from))) link.impermColumn = undefined;
      } else if (message.opcode === 54 && bytes.length >= 9) {
        const set = zone(5);
        if (set.location === SZ) this.setBackrow.add(address(set));
        if (set.location === MZ) this.directLocks.delete(address(set));
      } else if (message.opcode === 53 && bytes.length >= 10 && bytes[6] === MZ && !(bytes[9] & FACE_UP)) {
        this.directLocks.delete(address(zone(5)));
      } else if (message.opcode === 60 && bytes.length >= 9) {
        if (bytes[5] === 0 && !this.drawLocked && this.enemyTaxes.has(C.purulia))
          this.taxDraws += this.enemyTaxes.get(C.purulia) ?? 0;
      } else if (message.opcode === 62 && bytes.length >= 9) {
        this.pendingDirectSummon = undefined;
        if (bytes[5] === 0 && !this.drawLocked && this.enemyTaxes.size > 0) {
          this.taxSpecials++;
          const origin = this.arrivalOrigins.get(bytes[7]) ??
            (EXTRA_BOSSES.has(artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff)) ? EXTRA : DECK);
          this.taxDraws += summonDrawCost(this.enemyTaxes, origin);
        }
        if (bytes[5] === 0) this.arrivalOrigins.delete(bytes[7]);
        if (this.resolving && link?.owner === 0 && !link.negated && bytes[5] === 0 && bytes[6] === MZ &&
            (link.code === C.prayers || link.code === C.surprise)) {
          const code = artworkCode(new DataView(bytes.buffer).getUint32(1, true) & 0x7fffffff);
          if (link.code === C.prayers ? REPTILES.has(code) : isYummyMonster(code)) {
            this.pendingDirectSummon = { slot: address(zone(5)), code };
          }
        }
      } else if (message.opcode === 63) {
        if (this.resolving && link && this.pendingDirectSummon)
          (link.directSummons ??= []).push(this.pendingDirectSummon);
        this.pendingDirectSummon = undefined;
      } else if (message.opcode === 2 && bytes.length === 7 && bytes[1] === 11 && this.resolving &&
          link?.code === C.imperm && link.location === SZ && link.sequence < 5 &&
          new DataView(bytes.buffer).getUint32(3, true) === 1 << (8 + link.sequence)) {
        link.impermColumn = link.owner === 0 ? link.sequence : 4 - link.sequence;
      }
    }
    this.cursor = history.length;
  }

  ownDrawTax = false;
  ownDrawTaxTurn = -1;
  readonly attacked = new Set<string>();
  attackedTurn = -1;

  private applyResolvedEffect(link: Chain) {
    if (link.code === C.droll) this.drawLocked = true;
    if (isDrawTax(link.code)) {
      if (link.owner === 1)
        this.enemyTaxes.set(link.code, (this.enemyTaxes.get(link.code) ?? 0) + 1);
      else {
        this.ownDrawTax = true;
        this.ownDrawTaxTurn = -1;
      }
    }
    if (link.impermColumn !== undefined) this.impermColumns.add(link.impermColumn);
    for (const summon of link.directSummons ?? [])
      this.directLocks.set(summon.slot, { code: summon.code, expiresThisTurn: link.code === C.surprise });
    if (link.owner !== 0) return;
    if (link.code === C.obedience) this.beastOnly = true;
    if (link.code === C.snatchy && link.effect === 0) this.linkLimit = true;
    if (link.code === C.prosperity) this.noDraw = this.halfDamage = true;
    if (link.code === C.sp && link.effect === 0) this.noDirect = true;
    if (link.code === C.impulse && (link.effect === 1 || link.location === HAND)) this.attributeLock |= DARK | 0x06;
    if (link.code === C.songs && (link.effect === 1 || link.location === HAND)) this.attributeLock |= 0x0f;
  }

  refreshBattle(inBattle: boolean, foes: readonly Card[]) {
    const defenders = inBattle ? foes.map(c =>
      `${attackKey(c)}:${c.position}:${atk(c)}:${c.defense}:${disabled(c)}`).sort().join('|') : '';
    if (!inBattle || this.battleDefenders !== defenders) this.canceledAttacks.clear();
    this.battleDefenders = defenders;
  }

  closeChain() {
    this.chains.clear();
    this.resolving = 0;
    this.pending = undefined;
    this.fusionPlan = undefined;
    this.summoned = this.pendingDirectSummon = undefined;
    this.mode = undefined;
    this.tributeOffered = this.placedSpell = false;
  }

  source(): Action | undefined {
    if (this.resolving) return this.chains.get(this.resolving);
    return this.pending ?? [...this.chains.values()].at(-1);
  }

  record(turn: number, opcode: number, decision: Decision) {
    this.decisions += 1;
    this.trace.push({ turn, opcode, reason: decision.reason, code: decision.code });
    if (this.trace.length > 32) this.trace.shift();
  }
}

class Engine {
  readonly cards: Card[];
  readonly hand: Card[];
  readonly field: Card[];
  readonly backrow: Card[];
  readonly gy: Card[];
  readonly extra: Card[];
  readonly foes: Card[];
  readonly foeField: Card[];
  readonly foeGy: Card[];
  readonly chains: PublicEffect[];
  readonly enemyLink?: PublicEffect;
  readonly lowerEnemyLinks: PublicEffect[];
  readonly ownTurn: boolean;
  readonly battle: boolean;
  readonly main: boolean;
  readonly hint: string;

  constructor(readonly state: State, readonly p: Prompt, readonly deck: Deck, readonly mem: Memory) {
    this.cards = state.cards.map(c => this.detail(c, []));
    this.hand = this.zone(HAND);
    this.field = this.zone(MZ);
    if (mem.typhonAttempt && this.has(this.field, C.typhon)) mem.typhonLock = true;
    this.backrow = this.zone(SZ);
    this.gy = this.zone(GY);
    this.extra = this.zone(EXTRA);
    this.foes = this.zone(MZ, 1);
    this.foeField = [...this.foes, ...this.zone(SZ, 1)];
    this.foeGy = this.zone(GY, 1);
    this.ownTurn = state.turnPlayer === 0;
    this.battle = state.phase >= BATTLE_START && state.phase <= BATTLE_END;
    mem.refreshBattle(this.battle, this.foes);
    this.main = state.phase === MAIN_1 || state.phase === MAIN_2;
    this.hint = HINTS[Number(p.hint)] ?? String(p.hint ?? '');
    this.chains = [...mem.chains.values()].filter(c => !c.settled && !c.negated).map(c => ({
      card: c.code, effect: c.effect, owner: c.owner, location: c.location, sequence: c.sequence,
      key: String(c.index), description: c.description, targets: c.targets,
    }));
    const last = [...mem.chains.values()].at(-1);
    this.enemyLink = last?.owner === 1 ? this.chains.find(c => c.key === String(last.index)) : undefined;
    this.lowerEnemyLinks = this.chains.filter(c => c.owner === 1 && (!mem.resolving || Number(c.key) < mem.resolving));
  }

  private zone(location: number, controller = 0) {
    return this.cards.filter(c => c.location === location && c.controller === controller);
  }

  private detail(c: Card, visible = this.cards): Card {
    const full = { ...printed[c.code], ...publicSelectionDetails(c, visible) };
    return { ...full, disabled: disabled(full) };
  }

  private fail(reason: string): never {
    throw new Error(`YummyPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn}, hint=${this.hint || '-'}, source=${this.source().code})`);
  }

  private source(): Action {
    const code = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? 0;
    if (code || desc >= 16 * 10000) {
      const explicit = code || Math.floor(desc / 16);
      const current = this.mem.source();
      if (current?.code === explicit && !desc) return current;
      return { code: explicit, effect: effectIndex(desc, explicit), location: this.p.card?.location ?? 0 };
    }
    return this.mem.source() ?? { code: 0, effect: -1, location: 0 };
  }

  private decision(answer: Answer, reason: string, code?: number): Decision {
    return { answer, reason, ...(code ? { code } : {}) };
  }

  private has(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }
  private copies(cards: readonly Card[], code: number) { return cards.filter(c => c.code === code).length; }
  private used(code: number, effect: number) { return this.mem.used.has(`${code}:${effect}`); }
  private inDeck(code: number) {
    const visibleDeck = this.zone(DECK);
    if (visibleDeck.some(c => c.code)) return this.has(visibleDeck, code);
    const known = this.cards.filter(c => c.controller === 0 && c.location !== DECK && c.location !== EXTRA);
    return this.deck.main.filter(id => id === code).length > this.copies(known, code);
  }
  private hasExtra(code: number) {
    if (this.extra.length || this.state.counts?.[0]?.[EXTRA] === 0) return this.has(this.extra, code);
    return this.deck.extra.filter(id => id === code).length >
      this.cards.filter(c => c.controller === 0 && c.code === code && [MZ, SZ, GY, BANISHED].some(loc => loc === c.location)).length;
  }
  private freeZones() { return 5 - this.field.filter(c => c.sequence < 5).length; }
  private liveFoe() { return this.foes.filter(c => faceUp(c) && !disabled(c)); }
  private liveLink() { return this.field.some(c => faceUp(c) && c.link === 1); }
  private activeSnatchy() { return this.field.some(c => c.code === C.snatchy && !disabled(c) && faceUp(c)); }
  private gardenActive() { return this.backrow.some(c => c.code === C.garden && !disabled(c) && faceUp(c)); }
  private starterInHand() {
    return this.hand.some(c => CATS.has(c.code) || c.code === C.drones && !this.field.some(z => z.sequence < 5));
  }
  private drawAllowed() { return !this.mem.drawLocked && !this.mem.noDraw; }
  private context() { return { cards: this.cards, chains: this.chains, turnPlayer: this.state.turnPlayer,
    phase: this.state.phase, lp: this.state.lp, enemyUsed: this.mem.enemyUsed, plannedSpecialSummons: this.starterInHand() }; }

  private isSource(c: Card, link: PublicEffect) {
    return link.owner === c.controller && link.location === c.location && link.sequence === c.sequence && link.card === c.code;
  }

  private threatened(c: Card, includeNegation = true) {
    return this.lowerEnemyLinks.some(link => link.targets?.some(t => sameSlot(t, c)) &&
      (publicEffectThreatensFieldTarget(link) || includeNegation && publicEffectOnlyNegatesFieldTargets(link)));
  }

  private drawCost(source: number) {
    return this.mem.drawLocked ? 0 : summonDrawCost(this.mem.enemyTaxes, source);
  }

  private establishedInteraction() {
    const livePrize = this.field.some(c => PRIZES.has(c.code) && faceUp(c) && !disabled(c) &&
      !this.used(c.code, 1) && this.gy.some(f => this.revivableYummy(f)));
    const snatchy = this.activeSnatchy() && this.state.lp[0] > 100 &&
      (this.prizeMaterials().length > 0 || this.gardenActive() && this.gy.some(c => CATS.has(c.code))) &&
      [...PRIZES].some(code => this.hasExtra(code));
    return livePrize || snatchy || this.field.some(c => faceUp(c) && !disabled(c) &&
      (EXTRA_BOSSES.has(c.code) && (c.code !== C.dragoon || this.hand.length > 0) ||
        c.code === C.murakumo && !this.used(c.code, 1)));
  }

  private underDrawTax(rating: Rating, source: number, payoff = 0) {
    if (rating.score <= 0 || this.mem.drawLocked || !this.mem.enemyTaxes.size) return rating;
    const draws = this.drawCost(source);
    const established = this.establishedInteraction();
    if (!draws) {
      if (this.ownTurn && !this.lethalBattle() && this.mem.taxSpecials >= (established ? 2 : 3))
        return decline('cap total special summons under the resolved draw tax');
      return rating;
    }
    if (this.ownTurn && !this.lethalBattle()) {
      if (this.mem.taxDraws >= 2 || this.mem.taxSpecials >= 3)
        return decline('stop extending after the draw tax budget is spent');
      if (this.mem.enemyTaxes.has(MAXX_C) && this.mem.taxSpecials >= (payoff >= 140 ? 2 : 1))
        return decline('stop extending under Maxx C');
      if (this.state.turn === 1 && this.mem.taxSpecials >= 2 && payoff < 140)
        return decline('stop Turn 1 extension under draw tax');
    }
    if (draws >= 2 && payoff < 180 || established && payoff < 180 * draws)
      return decline('retain live interruption under the resolved draw tax');
    return { ...rating, score: rating.score - draws * 105 };
  }

  private activationSource(c: Card, effect: number): number | undefined {
    const code = c.code, loc = c.location;
    if (code === C.marshmallow && loc === HAND && effect !== 1 || code === C.rizette && effect === 0 ||
        code === C.diabellstar && loc === HAND && effect === 0 ||
        code === C.souls && loc === HAND || BYSTIALS.has(code) && loc === HAND) return HAND;
    if (code === C.obedience || code === C.acropolis && loc === SZ && effect === 1 ||
        code === C.habakiri && loc === HAND && effect === 0)
      return DECK;
    if (code === C.requiem && loc === MZ && effect !== 1) {
      const available = [C.lacrima, C.engraver];
      const fromHand = this.hand.some(x => available.some(code => code === x.code));
      return fromHand && this.drawCost(HAND) <= this.drawCost(DECK) ||
        !available.some(code => this.inDeck(code)) ? HAND : DECK;
    }
    if (code === C.mirror) {
      if (loc === GY) return undefined;
      const inHand = this.hand.some(x => RITUALS.has(x.code));
      const inGy = this.gy.some(x => RITUALS.has(x.code));
      if (inHand && inGy) return this.drawCost(GY) < this.drawCost(HAND) ? GY : HAND;
      return inGy ? GY : inHand ? HAND : undefined;
    }
    if (code === C.ritual) return loc === GY ? undefined :
      (!this.hand.some(x => RITUALS.has(x.code)) ||
        this.ritualBreaker(code) && !this.has(this.hand, C.murakumo)) ? DECK : HAND;
    if (code === C.snatchy && effect === 1 || code === C.yummyWay || code === C.sequence && loc === MZ && effect !== 1 ||
        code === C.tract && loc === GY || code === C.rizette && effect === 1 || code === C.timaeus ||
        (code === C.debtor || code === C.sanctity) && loc !== GY && effect !== 1 || code === C.superPoly)
      return EXTRA;
    if (code === C.gamma || code === C.delta) {
      return this.has(this.gy, C.driver) && !this.has(this.hand, C.driver) && !this.inDeck(C.driver) ? GY : this.inDeck(C.driver) ? DECK : HAND;
    }
    if (code === C.drones || code === C.nibiru) return 0;
    if (code === C.surprise) {
      if (this.canBounce() && (!this.ownTurn || this.foeField.length >= 2)) return;
      return [...this.gy, ...this.hand].filter(x => this.revivableYummy(x))
        .sort((a, b) => this.drawCost(a.location) - this.drawCost(b.location))[0]?.location;
    }
    if (code === C.prayers) return this.ownTurn && !this.prayersSearch() && this.prayersRevival().length > 0 ? GY : undefined;
    if (code === C.garden && loc === SZ && effect === 1 || PRIZES.has(code) && (effect === 1 || code === C.lollipopPrize) ||
        code === C.lacrima && effect === 1 || code === C.lacrimaFusion && effect !== 1 ||
        code === C.engraver && loc === GY && effect !== 1 || code === C.debtor && loc === GY ||
        code === C.diabell && effect === 1 || code === C.marcher || code === C.vampire ||
        code === C.greatPurification && effect === 1 || code === C.futsu && (loc === MZ || loc === GY) ||
        (code === C.habakiri || code === C.murakumo) && loc === GY ||
        code === C.kuriboh && loc === GY || code === C.almiraj && loc === GY || code === C.lurrie ||
        code === C.dotscaper || code === C.starHam || code === C.retaliating && loc === HAND) return loc === BANISHED ? BANISHED : GY;
    if (code === C.diabellstar && loc === GY) return GY;
    return undefined;
  }

  private revivalInterception(): Card | undefined {
    const chain = this.lowerEnemyLinks.at(-1);
    if (!chain || !publicEffectRevivesFromGrave(chain) || chain.targets?.length !== 1 ||
        publicProtocolProtection(chain, this.context())) return;
    return this.foeGy.find(c => sameSlot(c, chain.targets![0]) && isType(c, MONSTER));
  }

  private utilityFrame(): UtilityFrame {
    return { ...this.context(), cards: this.cards, chains: this.chains, used: this.mem.used,
      enemyUsed: this.mem.enemyUsed, turn: this.state.turn };
  }

  private chainDragonLink(option: number) {
    const entries = [...this.mem.chains.values()];
    const last = entries.at(-1);
    const top = (last?.code === C.chainDragon && last.owner === 0 ? last.index - 1 : last?.index ?? 0);
    const link = this.mem.chains.get(top - (option === 3 ? 1 : 0));
    if (!link || link.owner !== 1 || link.negated || link.settled) return;
    const publicLink = this.chains.find(c => Number(c.key) === link.index);
    if (publicLink && !publicProtocolProtection(publicLink, this.context()) &&
        !publicFieldEffectAlreadyNegated(publicLink, this.cards)) return publicLink;
    return undefined;
  }

  private revivableYummy(c: Card) {
    return isYummyMonster(c.code) && this.summonAllowed(c);
  }

  private enemyThreat() {
    const enemy = this.enemyLink;
    if (!enemy || publicProtocolProtection(enemy, this.context()) || publicFieldEffectAlreadyNegated(enemy, this.cards)) return 0;
    return assessPublicEffect(enemy, this.context()).priority;
  }

  private removal(c: Card, mode: RemovalMode, targeted = true) {
    const context = { ...this.context(), mode, targeted, proactive: this.ownTurn };
    return publicRemovalInterruptionValue(c, context) + (c.location === GY ?
      publicGraveRemovalValue(c, context) : publicFieldRemovalValue(c, this.mem.enemyUsed, context));
  }

  private summonAllowed(c: Card) {
    return !this.mem.typhonLock && (!this.mem.beastOnly || c.race === BEAST) &&
      (!this.mem.linkLimit || (c.link ?? 0) < 3);
  }

  private syncTurnMemory() {
    if (this.mem.ownDrawTax) {
      if (this.mem.ownDrawTaxTurn === -1) this.mem.ownDrawTaxTurn = this.state.turn;
      else if (this.mem.ownDrawTaxTurn !== this.state.turn) {
        this.mem.ownDrawTax = false;
        this.mem.ownDrawTaxTurn = -1;
      }
    }
    if (this.mem.attacked.size) {
      if (this.mem.attackedTurn === -1) this.mem.attackedTurn = this.state.turn;
      else if (this.mem.attackedTurn !== this.state.turn) {
        this.mem.attacked.clear();
        this.mem.attackedTurn = -1;
      }
    }
  }

  private ownDrawTaxActive() {
    this.syncTurnMemory();
    return this.mem.ownDrawTax ||
      [...this.mem.chains.values()].some(link => link.owner === 0 && !link.negated && !link.settled && isDrawTax(link.code));
  }

  private flippableFoe(c: Card) {
    return faceUp(c) && !isType(c, LINK) && !isType(c, 0x4000) &&
      (c as Card & { canSet?: boolean }).canSet !== false &&
      !(!disabled(c) && (c.code === 37818794 || c.code === 55410871)) &&
      publicMonsterTargetable(c, this.context());
  }

  private interruption(c: Card, effect: number): Rating | undefined {
    const code = c.code;
    const threat = this.enemyThreat();
    const enemy = this.enemyLink;
    const canTarget = this.liveFoe().some(f => publicNegationTargetValue(f, this.context()) > 0);
    if (DRAW_TRAPS.has(code)) {
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END) ||
          this.state.phase > MAIN_1 || !this.drawAllowed() || this.used(code, effect)) return decline('save draw hand trap outside the opening window');
      return rate(code === C.purulia ? 198 : 206, 'apply the opponent-turn draw tax before summons');
    }
    if (code === C.droll) {
      const ownTaxActive = this.ownDrawTaxActive();
      if (this.mem.drawLocked || ownTaxActive)
        return decline('preserve own draw tax and avoid locking own draws with Droll');
      const frame: UtilityFrame = {
        cards: this.state.cards,
        chains: [...this.mem.chains.entries()].map(([idx, link]) => ({
          card: link.code, owner: link.owner, location: link.location, sequence: link.sequence,
          effect: link.effect, key: String(idx), targets: link.targets,
          disabled: link.negated, resolved: link.settled,
        })),
        used: new Set<string>(),
        turnPlayer: this.state.turnPlayer,
        phase: this.state.phase,
        turn: this.state.turn,
        lp: this.state.lp,
      };
      const shared = drawHandTrapScore(c, frame, {
        drawLocked: this.mem.drawLocked,
        ownDrawTaxActive: ownTaxActive,
        opponentDrawTaxActive: this.mem.enemyTaxes.size > 0,
        canContinueWithoutSearch: this.establishedInteraction() || this.field.length >= 2,
      });
      if (shared !== undefined) {
        return shared > 0 ? rate(shared, 'stop further searches this turn') : decline('save Droll outside a profitable search window');
      }
      if (!guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END))
        return decline('save Droll outside the opponent search window');
      return rate(235, 'stop further searches this turn');
    }
    if (code === C.ash || code === C.belle || code === C.gamma || code === C.delta) {
      return threat ? rate(198 + threat / 4, 'answer the opposing chain link') : decline('hold the reactive hand trap for an opposing effect');
    }
    if (code === C.ogre) {
      const target = this.foeField.find(f => f.code === enemy?.card && f.location === enemy.location && f.sequence === enemy.sequence);
      return target && threat && this.removal(target, 'destroy') >= 45
        ? rate(201, 'destroy the live opposing effect source') : decline('hold Ogre until destroying the source matters');
    }
    if (FIELD_NEGATION.has(code) && !(code === C.desirae && effect !== 0)) {
      const target = enemy && this.liveFoe().find(f => this.isSource(f, enemy) && publicMonsterTargetable(f, this.context()));
      if (code === C.mourner && !enemy && canTarget && !this.ownTurn) return rate(165, 'negate the newly summoned threat');
      if (target && threat >= 55) return rate(207 + threat / 4, 'negate the monster currently in the chain');
      if (code === C.imperm && this.ownTurn && !enemy &&
          this.liveFoe().some(f => publicNegationTargetValue(f, this.context()) >= 90))
        return rate(326, 'disable a visible endboard interruption before opening');
      return decline('preserve targeted negation for a live opposing monster');
    }
    if (code === C.nibiru) {
      const lost = this.field.reduce((sum, f) => sum + (isBoss(f) ? 80 : 35), 0);
      const cleared = this.foes.reduce((sum, f) => sum + Math.max(0, this.removal(f, 'send', false)), 0);
      return !this.ownTurn && cleared - lost >= 75 ? rate(239, 'clear the opposing board with Nibiru') :
        decline('hold Nibiru until the opposing losses outweigh ours');
    }
    if (code === C.called || code === C.crossout) {
      const frame = this.utilityFrame();
      const matching = code === C.crossout ? Boolean(enemy && this.inDeck(enemy.card)) :
        calledEffectTarget(c, frame) !== undefined || this.foeGy.some(f => f.code === enemy?.card && isType(f, MONSTER));
      if (enemy && threat && matching) return rate(280, 'stop the opposing effect by name');
      if (code === C.called && calledRevivalTargetInstance(c, frame) && this.revivalInterception()) {
        const reserveCat = this.field.some(f => f.code === C.lollipop && faceUp(f) && !disabled(f));
        return rate(reserveCat ? 260 : 285, 'banish the confirmed opposing revival target');
      }
      return decline('hold the named counter for a matching effect');
    }
    if (code === C.impulse || code === C.songs) {
      const blocked = code === C.impulse ? DARK | 0x06 : 0x0f;
      const engineConflict = c.location === HAND && [...this.hand, ...this.field].some(f =>
        ((f.attribute ?? 0) & blocked) !== 0 && (REPTILES.has(f.code) || f.code === C.diabellstar ||
          f.code === C.souls || f.code === C.camellia || f.code === C.kagari));
      const target = Math.max(0, ...this.foes.map(f => this.removal(f, 'banish')));
      if (code === C.impulse && threat >= (engineConflict ? 95 : 65)) return rate(215, 'negate search or draw with Dominus Impulse');
      if (code === C.songs && target >= (engineConflict ? 125 : this.gy.some(f => isType(f, TRAP)) ? 65 : 90))
        return rate(214, 'banish a high-value monster with Dominus Songs');
      return decline(engineConflict ? 'preserve the active side engine from the Dominus attribute lock' : 'hold the Dominus trap for a stronger target');
    }
    if (code === C.chainDragon) {
      const links = [this.chainDragonLink(2), this.chainDragonLink(3)].filter(link => link !== undefined);
      return links.length ? rate(235 + Math.max(...links.map(link => assessPublicEffect(link, this.context()).priority)) / 4,
        'negate an opposing link that Zalen can actually reach') : decline('preserve Zalen when neither chain link is a live opponent effect');
    }
    if (JUDGMENT_TRAPS.has(code) || code === C.greatPurification && effect !== 1 || (code === C.silvia && effect !== 1) || code === C.dragoon && effect !== 0 ||
        code === C.caesar && effect !== 2 || code === C.murakumo && effect === 1) {
      const validWindow = !this.mem.chains.size && JUDGMENT_TRAPS.has(code) && this.state.lp[0] > 1000;
      const interruptsSummon = code === C.caesar && enemy && publicEffectSpecialSummons(enemy);
      if (validWindow || threat >= 55 || interruptsSummon) {
        const handCost = code === C.dragoon || code === C.murakumo;
        return rate((handCost ? 205 : 233) + threat / 4, 'spend an established interruption on the opponent');
      }
      return decline('preserve the endboard interruption');
    }
    return undefined;
  }

  private dropletTarget(c: Card) {
    if (!faceUp(c) || !(c.type === undefined || isType(c, 0x20))) return -300;
    const pending = this.lowerEnemyLinks.findLast(link => this.isSource(c, link) &&
      !publicProtocolProtection(link, this.context()) && !publicFieldEffectAlreadyNegated(link, this.cards));
    const negate = pending ? 160 + assessPublicEffect(pending, this.context()).priority : disabled(c) ? -100 :
      publicNegationTargetValue(c, { ...this.context(), targeted: false });
    if (!this.battle || c.position !== ATTACK) return negate;
    const half = Math.ceil(atk(c) / 2);
    const swings = this.field.some(f => f.position === ATTACK && atk(f) > half && atk(f) < atk(c));
    const incoming = !this.ownTurn && atk(c) >= this.state.lp[0] &&
      (!this.field.length || this.field.some(f => f.position === ATTACK && atk(c) - atk(f) >= this.state.lp[0]));
    return Math.max(negate, incoming ? 310 : swings ? 135 : -100);
  }

  private droplet(c: Card): Rating {
    const targets = this.foes.map(f => this.dropletTarget(f));
    const best = Math.max(0, ...targets);
    const costs = [...this.hand, ...this.field, ...this.backrow].filter(f => !sameSlot(f, c));
    const affordable = costs.some(f => this.cost(f, C.droplet) >= 55);
    if (best >= 210 && (affordable || best >= 280))
      return rate(best >= 300 ? 405 : 263, 'use Droplet on the pending field effect or to prevent lethal damage');
    if (affordable && best >= 90 && this.ownTurn && (this.battle || this.main && !this.chains.length &&
        (this.starterInHand() || this.field.length > 0)))
      return rate(this.battle ? 289 : 389, 'use Droplet to open a live attack or shut off a visible endboard negate');
    return decline('hold Droplet until it can answer a field threat without spending the route');
  }

  private spBanish(c: Card, effect: number): Rating {
    if (effect !== 1) {
      if (!this.foeField.some(f => this.removal(f, 'banish') > 0) && !this.foeGy.some(f => this.removal(f, 'banish') >= 25))
        return decline('keep our own cards when S:P has no worthwhile opposing target');
      if (this.ownTurn && this.state.phase === MAIN_1 && this.lethalBattle())
        return decline('preserve direct attacks for lethal instead of using S:P’s summon effect');
      return rate(321, 'banish an opposing card with S:P');
    }
    const foe = this.foes.filter(f => faceUp(f) && publicMonsterTargetable(f, this.context()));
    const evasion = this.field.some(f => faceUp(f) && (sameSlot(c, f) || isBoss(f)) && this.threatened(f));
    if (!this.enemyLink || this.field.filter(faceUp).length + foe.length < 2)
      return decline('wait for an opposing activation and two legal temporary banish targets');
    if (evasion) return rate(294, 'use S:P to move a confirmed threatened monster out of the way');
    const threat = Math.max(0, ...foe.map(f =>
      publicRemovalWindowValue(f, this.mem.enemyUsed, { ...this.context(), mode: 'banish', targeted: true })));
    if (foe.length && (threat >= 80 || this.battle && !this.ownTurn && this.enemyThreat() >= 55))
      return rate(225 + threat / 5, 'use S:P on an opponent’s payoff or material');
    return decline('hold S:P until there is an opposing monster to remove or a confirmed ally to save');
  }

  private effect(c: Card, effect: number): Rating {
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence))
      return decline('avoid activating magic or traps in a resolved Impermanence column');
    const rating = this.effectBase(c, effect);
    if (rating.score <= 0 || !this.mem.enemyTaxes.size) return rating;
    const origin = this.activationSource(c, effect);
    if (origin === undefined) return rating;
    const payoff = c.code === C.superPoly && (rating.fusionPlan?.score ?? 0) >= 200 ||
      RITUAL_SPELLS.has(c.code) && this.ritualBreaker(c.code) ||
      BYSTIALS.has(c.code) && !!this.revivalInterception() ||
      c.code === C.snatchy && (this.field.some(f => this.threatened(f)) ||
        !this.ownTurn && this.snatchyPrizeValue(C.cookiePrize) >= 145 && this.hasExtra(C.cookiePrize)) ||
      PRIZES.has(c.code) && effect === 1 && this.threatened(c) ||
      c.code === C.yummyWay && effect === 0 && this.foes.length > 0 ? 165 : 0;
    return this.underDrawTax(rating, origin, payoff);
  }

  private effectBase(c: Card, effect: number): Rating {
    const code = c.code;
    const desc = effect < 0 ? 0 : code * 16 + effect;
    const guard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(faceUp), hasFoeAnyCard: this.foeField.length > 0, foeGyLength: this.foeGy.length,
    });
    if (guard === false && !(code === C.sp && effect === 1))
      return decline('shared empty-board effect guard');
    if (disabled(c)) return decline(c.location === MZ ? 'retain the negated monster as material' : 'the offered effect is currently negated');
    if (isType(c, MONSTER) && (((c.attribute ?? 0) & this.mem.attributeLock) || code === this.mem.mapTarget))
      return decline('respect the active monster effect restriction');
    const interrupted = this.interruption(c, effect);
    if (interrupted) return interrupted;
    const zones = this.freeZones();
    const summon = this.summonAllowed(c);
    const foe = this.liveFoe().length;
    switch (code) {
      case C.snatchy:
        if (effect === 0 || effect < 0 && !this.gardenActive())
          return rate(365, 'place a Yummy field and open the revival line');
        if (this.state.lp[0] <= 100 || this.mem.typhonLock || !this.field.some(f => f.code !== code && isYummyMonster(f.code)))
          return decline('reserve LP and the Link-1 until a usable Synchro line');
        if (this.field.some(f => (sameSlot(c, f) || isYummyMonster(f.code)) && this.threatened(f)))
          return rate(300, 'accelerate a Synchro to use the targeted Yummy as material');
        if (!this.ownTurn) {
          const best = Math.max(0, ...[...PRIZES].filter(prize => this.hasExtra(prize))
            .map(prize => this.snatchyPrizeValue(prize)));
          return best >= 125 ? rate(205 + best / 3, 'accelerate into the prize with the strongest follow-up') :
            decline('preserve Snatchy for the next opposing threat');
        }
        if (this.p.opcode === 16 && !this.chains.length && this.main && this.field.some(f => CATS.has(f.code) && faceUp(f)) &&
            [...PRIZES].some(prize => this.hasExtra(prize)))
          return decline('use the inherent Level 2 Synchro summon in the open Main Phase');
        return rate(270, 'convert an available body into a Yummy prize');
      case C.cupcake:
        return !this.mem.drawLocked ? rate(348, 'search a missing Yummy extender') : decline('the current search lock stops Cupcake');
      case C.marshmallow:
        if (c.location === HAND && effect !== 1)
          return summon ? rate(337, 'deploy Marshmallow before the normal summon') : decline('special summons are restricted');
        return rate(320, 'recover or place Yummy backrow');
      case C.cookie:
      case C.lollipop:
        return (code === C.cookie ? this.foes.some(faceUp) : this.foeGy.length)
          ? rate(300, code === C.cookie ? 'weaken or destroy the opposing monster' : 'remove an opposing graveyard resource')
          : decline('preserve the trigger with no opposing target');
      case C.cupcakePrize:
      case C.cookiePrize:
      case C.lollipopPrize:
        if (effect === 1) {
          const targets = this.gy.filter(f => this.revivableYummy(f));
          if ((!zones && c.sequence >= 5) || !targets.length) return decline('keep the prize until there is room to revive');
          if (this.threatened(c) || this.lowerEnemyLinks.some(link => publicEffectClearsBoard(link)))
            return rate(307, 'return the threatened prize and revive through the opposing effect');
          const stage = targets.some(f => f.code === C.snatchy) &&
            (targets.some(f => CATS.has(f.code)) && zones > 0 || this.field.some(f => CATS.has(f.code) && faceUp(f)));
          const awake = targets.some(f => f.code === C.cookie && this.foes.some(foe => faceUp(foe)) ||
            f.code === C.lollipop && this.lowerEnemyLinks.some(link => link.location === GY) ||
            f.code === C.marshmallow && !this.gardenActive() && this.inDeck(C.garden));
          const usable = !this.ownTurn ? stage || awake || targets.length >= 2 && this.enemyThreat() >= 55 :
            stage && (c.code === C.cupcakePrize && this.used(c.code, 0) || !this.activeSnatchy()) && this.enemyThreat() >= 80;
          return usable ? rate(234, 'return the prize to reconnect Snatchy or a live Yummy trigger') :
            decline('keep the prize until revival opens a concrete line');
        }
        if (code === C.cookiePrize) return this.foes.some(f => this.flippableFoe(f))
          ? rate(322, 'turn opposing monsters face-down') : decline('avoid turning our own monsters face-down');
        if (code === C.lollipopPrize) return rate(342, 'rebuild the board with two Yummy bodies');
        return !this.mem.drawLocked ? rate(351, 'search two Yummy monsters and discard a spare') : decline('the search lock stops the prize');
      case C.garden:
      case C.acropolis:
        if (c.location === GY) return rate(174, 'recycle spent Yummy names into the deck and Extra Deck');
        if (code === C.acropolis && effect === 0 && c.location === SZ)
          return this.foeField.length ? rate(315, 'destroy an opposing card after the Synchro summon') : decline('no opposing removal target');
        if (c.location === HAND && code === C.acropolis && (this.gardenActive() && !this.used(C.garden, 1) ||
            !this.field.length && this.starterInHand() && this.inDeck(C.garden)))
          return decline('keep the live revival field');
        return rate(c.location === HAND || !faceUp(c) ? 286 : 330, code === C.garden ? 'establish the field or revive a Level 1 Yummy' : 'develop the removal field or summon after a loss');
      case C.surprise:
        if (this.canBounce() && (!this.ownTurn || this.foeField.length >= 2))
          return rate(319, 'bounce two opposing cards with spare Light Beasts');
        if (!zones || this.mem.typhonLock) return decline('save Surprise for a useful summon window');
        const liveRevival = [...this.hand, ...this.gy].some(f => this.revivableYummy(f));
        const reopens = this.gy.some(f => f.code === C.snatchy) && this.field.some(f => CATS.has(f.code)) ||
          this.activeSnatchy() && liveRevival || this.gy.some(f => f.code === C.cookie) && foe > 0 && this.enemyThreat() >= 55;
        if (liveRevival && (this.ownTurn || reopens))
          return rate(this.ownTurn ? 285 : 236, 'revive or extend with Surprise');
        return decline('save Surprise as a revival or two-card bounce');
      case C.regrasp:
        if (c.location === GY) return this.foes.length && this.field.some(f => isYummyMonster(f.code) && !isBoss(f))
          ? rate(314, 'exchange a spent Yummy for an opposing threat') : decline('save the exchange until a spare Yummy is available');
        return effect < 0 || this.drawAllowed() ? rate(232, 'enable the Synchro draw and hand cycle') : decline('draw restriction stops the hand cycle');
      case C.helping:
        return effect === 1 && this.foeField.length === 0 && !this.enemyLink
          ? decline('hold Yummy deployment for a meaningful bounce')
          : rate(effect === 2 ? 285 : 207, 'cycle a Yummy card or return the opposing resource');
      case C.yummyWay:
        return summon && (effect !== 0 || this.state.lp[0] > 500) ? rate(268, 'develop the Yummy spell into a Link or Synchro') :
          decline('preserve LP or respect the summon restriction');
      case C.obedience:
        return summon && !this.field.length && !this.hasFiendsmithOpening() ?
          rate(344, 'build three Beast bodies before committing the normal summon') : decline('reserve Obedience until the Beast route is compatible');
      case C.piriReis:
        return !this.starterInHand() && this.inDeck(C.cupcake) && this.state.lp[0] > 1000 && !this.mem.drawLocked ?
          rate(345, 'search Cupcake before Main Phase activity and normal summon it') : decline('keep LP when a starter is already available');
      case C.prosperity:
        return !this.starterInHand() && !this.mem.drawLocked ? rate(342, 'excavate for a missing opening play') : decline('keep the Extra Deck intact when the hand already opens');
      case C.engage:
        return !this.mem.drawLocked ? rate(378, 'search Hornet Drones before filling the Main Monster Zones') : decline('the search lock stops Engage');
      case C.drones:
        return !this.mem.beastOnly && !this.mem.typhonLock && this.field.every(f => f.sequence >= 5)
          ? rate(370, 'create the Sky Striker token before filling the Main Monster Zones') : decline('save Hornet Drones for an empty Main Monster Zone');
      case C.kagari:
        return rate(356, 'retrieve Engage or Hornet Drones from the graveyard');
      case C.camellia:
        return c.location === GY && !this.foes.length ? decline('keep Camellia in the graveyard without a target') :
          rate(c.location === GY ? 338 : 304, c.location === GY ? 'trade Camellia for the opponent monster' : 'send a Sky Striker spell for follow-up');
      case C.tract:
        if (c.location === GY || effect === 1)
          return !this.mem.typhonLock && !this.mem.beastOnly ? rate(253, 'fuse with spare Fiendsmith materials') : decline('the summon lock stops Fiendsmith fusion');
        return !this.mem.drawLocked ? rate(351, 'find Lurrie and discard it to start Fiendsmith') : decline('the search lock stops Tract');
      case C.engraver:
        if (effect === 1) return this.foes.length ? rate(318, 'send the equipped Fiendsmith card and an opposing monster') : decline('preserve the equipped card');
        if (c.location === HAND)
          return !this.mem.drawLocked && this.inDeck(C.tract) ? rate(350, 'search Tract before committing a summon') : decline('no live Tract search');
        return summon ? rate(325, 'return a spent LIGHT Fiend to revive Engraver') : decline('Fiendsmith revival is restricted');
      case C.requiem:
        if (effect === 1 || c.location === GY)
          return this.foes.length && this.has(this.field, C.engraver) ? rate(268, 'equip Engraver to enable removal') : decline('keep Requiem available as a graveyard resource');
        return !this.mem.beastOnly && !this.mem.typhonLock ? rate(360, 'tribute Requiem to summon Lacrima or Engraver') : decline('the summon lock stops Requiem');
      case C.sequence:
        if (effect === 1 || c.location === GY) return this.has(this.field, C.engraver) || this.has(this.field, C.lacrimaFusion)
          ? rate(224, 'protect the remaining Fiendsmith body from targeting') : decline('retain the spare Fiendsmith Link');
        return !this.mem.beastOnly && !this.mem.typhonLock ? rate(332, 'fuse from the graveyard without spending field materials') : decline('the summon lock stops Sequence');
      case C.lacrima:
        return rate(effect === 1 ? 228 : 350, effect === 1 ? 'revive a Fiendsmith Link on the opposing turn' : 'send Engraver for the Fiendsmith bridge');
      case C.lacrimaFusion:
        if (effect === 1) return this.state.lp[1] <= 1200 || this.gy.some(f => f.code === C.requiem || f.code === C.sequence)
          ? rate(282, 'recycle a spent Fiendsmith and inflict 1200') : decline('keep the LIGHT Fiend for follow-up');
        return rate(342, 'recover a LIGHT Fiend toward Caesar');
      case C.reprodocus:
        return this.pointedLight().length && this.hasExtra(C.requiem) && !this.mem.beastOnly
          ? rate(326, 'convert a linked LIGHT body into a Fiend for Requiem') : decline('save the declaration until a LIGHT body is linked');
      case C.wanted:
        return c.location === GY ? this.drawAllowed() ? rate(269, 'recycle a Sinful Spoils card and draw') : decline('draw restriction stops WANTED') :
          !this.mem.drawLocked ? rate(345, 'find Diabellstar for the Sinful Spoils line') : decline('the search lock stops WANTED');
      case C.diabellstar:
        return rate(effect === 0 && c.location === HAND ? 300 : 339, 'set Sinful Spoils or recover Diabellstar');
      case C.deception:
        if (c.location === GY || effect > 0) return rate(284, 'recover Deception or apply the LP swing');
        return !this.mem.drawLocked && this.state.cards.some(f => f.controller === 0 && (f.location === HAND || f.location === MZ) && isType(f, MONSTER) && !isBoss(f))
          ? rate(319, 'trade a spare monster for the Azamina spell') : decline('preserve the board and wait for a live Azamina search');
      case C.debtor:
      case C.sanctity:
        if (c.location === GY || effect === 1)
          return rate(238, code === C.sanctity ? 'recycle a spent Azamina to recover Sanctity' : 'revive a properly summoned Azamina');
        return !this.mem.beastOnly && !this.mem.typhonLock ? rate(317, 'turn Sinful Spoils into an Azamina fusion') : decline('the summon lock stops Azamina');
      case C.rizette:
        return effect === 2 ? rate(349, 'search Sinful Spoils after the Synchro bridge') :
          summon ? rate(299, 'deploy or fuse with the White Forest bridge') : decline('the summon lock stops the White Forest bridge');
      case C.rciela:
      case C.muRcielago:
      case C.darkMagician:
        return !this.mem.drawLocked ? rate(338, 'search the next White Forest, Azamina or Timaeus piece') : decline('the search lock stops this bridge');
      case C.souls:
        if (c.location === HAND) return summon ? rate(309, 'deploy Souls and place a Spellcaster in the graveyard') : decline('the summon lock stops Souls');
        return this.drawAllowed() && [...this.hand, ...this.backrow].some(f => this.expendableSpell(f))
          ? rate(294, 'send an expendable spell to draw with Souls') : decline('preserve live backrow and avoid a locked draw');
      case C.timaeus:
        return !this.mem.beastOnly && !this.mem.typhonLock ? rate(334, 'convert the named Dark Magician into Dragoon') : decline('the summon lock stops Timaeus');
      case C.preparation:
        return !this.mem.drawLocked ? rate(350, 'find the ritual spell and Murakumo together') : decline('the search lock stops Pre-Preparation');
      case C.prayers:
        return this.prayersRevival().some(x => x.code === C.murakumo) && !this.ownTurn && this.foes.length >= 2 ?
          rate(388, 'revive a properly summoned Murakumo to clear the opponent board') :
          this.prayersSearch() || this.prayersRevival().length ? rate(348, 'search or revive a live Mitsurugi starter') :
            decline('no live Mitsurugi mode');
      case C.ritual:
      case C.mirror:
        return c.location === GY ? rate(272, 'recycle the Mitsurugi Mirror') :
          !this.mem.beastOnly && !this.mem.typhonLock ? rate(this.ritualBreaker(code) ? 396 : 352, 'ritual summon while tributing searchable reptiles') :
            decline('the summon lock stops Mitsurugi');
      case C.habakiri:
      case C.futsu:
      case C.murakumo:
        if (code === C.murakumo && effect === 0)
          return this.foes.length ? rate(352, 'wipe the opposing monsters after Murakumo is summoned') : decline('no opposing monsters to destroy');
        return rate(c.location === GY ? 353 : 347, 'extend the Mitsurugi line through search, tribute or revival');
      case C.saji:
      case C.aromasa:
        return !this.mem.drawLocked ? rate(354, 'find the missing Mitsurugi card') : decline('the search lock stops the reptile trigger');
      case C.superPoly: {
        const fusionPlan = this.bestSuperPolyPlan(this.extra);
        return fusionPlan && fusionPlan.score >= 115
          ? { ...rate(fusionPlan.score >= 260 ? 417 : 260, 'use Super Polymerization for a positive material trade'), fusionPlan } :
          decline('hold Super Polymerization rather than consume a key body for a low-impact trade');
      }
      case C.droplet:
        return this.droplet(c);
      case C.sp:
        return this.spBanish(c, effect);
      case C.typhon:
        return this.foes.length ? rate(319, 'detach to return an opposing monster') : decline('keep Ty-Phon’s remaining material');
      case C.diabell:
        return effect === 1 ? rate(242, 'revive a Synchro tuner while the opponent is acting') : rate(322, 'recover a live spell or trap');
      case C.starHam:
        return this.hand.length > (c.location === GY ? 2 : 1)
          ? rate(c.location === GY ? 209 : 316, 'rebuild a tuner or the Level 3 Synchro bridge') : decline('preserve the last useful cards in hand');
      case C.greatPurification:
        return !this.mem.beastOnly && !this.mem.typhonLock && zones &&
          this.field.some(f => !isBoss(f) || REPTILES.has(f.code)) ? rate(271, 'revive a reptile and tribute an expendable body') :
          decline('preserve the board until the ritual can be revived safely');
      case C.beastFusion:
        return effect !== 0 || this.foeGy.length || this.zone(BANISHED, 1).length ?
          rate(275, 'recycle an opposing graveyard or banished resource') : decline('leave our own graveyard and banished cards intact');
      case C.dotscaper:
      case C.lurrie:
        return summon && zones ? rate(314, 're-use the released Level 1 extender') : decline('the Level 1 extender cannot be summoned');
      case C.marcher:
      case C.garura:
      case C.ukanomitsune:
      case C.vampire:
        return code === C.garura && !this.drawAllowed() ? decline('draw restriction stops Garura') :
          rate(288, 'take the offered resource trigger or extender');
      case C.retaliating:
        return c.location === HAND && (!summon || this.ownTurn && this.starterInHand()) ?
          decline('avoid cutting off our own graveyard route') : rate(213, 'establish graveyard denial or resolve the Insect search');
      case C.magnamhut:
      case C.druiswurm:
      case C.baldrake:
        if (c.location !== HAND) return rate(272, 'use the Bystial follow-up');
        const reviveTarget = this.revivalInterception();
        if (summon && zones > 0 && reviveTarget && this.bystialTarget(reviveTarget)) {
          const called = [...this.hand, ...this.backrow].some(x => x.code === C.called &&
            (x.location === SZ || this.ownTurn) && !disabled(x));
          return rate(called ? 275 : 291, 'intercept the confirmed LIGHT or DARK revival target');
        }
        return summon && (this.foeGy.some(f => Boolean((f.attribute ?? 0) & (LIGHT | DARK))) ||
            this.ownTurn && zones > 0 && this.gy.some(f => Boolean((f.attribute ?? 0) & (LIGHT | DARK)) && !isYummyMonster(f.code)))
          ? rate(216, 'disrupt a LIGHT or DARK graveyard resource with a Bystial') : decline('keep the graveyard pieces and wait for an opposing target');
      case C.gravityController:
        return this.foes.some(f => f.sequence >= 5) ? rate(305, 'return the opposing Extra Monster Zone threat') : decline('no opposing Extra Monster Zone threat');
      case C.kuriboh:
        return c.location === GY ? this.kuribohRevival(c) :
          !this.ownTurn && this.battle ? rate(258, 'reduce the attacking monster to zero') : decline('hold Linkuriboh for defense');
      case C.almiraj:
        return this.enemyThreat() >= 55 || c.location === GY ? rate(224, 'protect a threatened body or return Almiraj') : decline('hold Almiraj protection');
      case C.mudragon:
        return this.enemyThreat() >= 55 && this.field.some(f => f.code !== code)
          ? rate(186, 'adopt the protected monster’s attribute') : decline('preserve Mudragon’s attribute change for a targeting threat');
      case C.darkRuler:
      case C.lightningStorm:
      case C.duster:
      case C.doubleCyclone:
        return this.foeField.length ? rate(322, 'clear or suppress the opponent board') : decline('no opponent board to break');
      case C.talents:
        return this.drawAllowed() || this.foes.length ? rate(301, 'recover resources or take a threatening body') :
          decline('preserve Talents until a useful mode is available');
      case C.mistakenArrest:
      case C.antiSpell:
        return !this.ownTurn && !this.mem.drawLocked ? rate(193, 'establish a search or spell restriction on their turn') : decline('avoid restricting our own opening');
      case C.dragoon:
      case C.desirae:
        return foe ? rate(316, 'remove an opposing card with the established boss') : decline('no opposing removal target');
      default:
        return guard === true ? rate(210, 'take the shared approved effect') : decline('no scored optional effect for this card');
    }
  }

  private bystialTarget(c: Card) {
    return isType(c, MONSTER) && Boolean((c.attribute ?? 0) & (LIGHT | DARK));
  }

  private prayersSearch() {
    return !this.mem.drawLocked && [...REPTILES].some(code => this.inDeck(code));
  }

  private prayersRevival(afterDamage = false) {
    if (this.mem.beastOnly || this.mem.typhonLock || this.freeZones() <= 0 || !afterDamage && this.state.lp[0] <= 800)
      return [];
    const valley = [...this.backrow, ...this.zone(SZ, 1)].some(c => c.code === 47355498 && faceUp(c) && !disabled(c));
    return [...this.hand, ...(!valley ? this.gy : [])].filter(c => REPTILES.has(c.code) &&
      (!RITUALS.has(c.code) || c.location === GY && (c.status ?? 0) & 8) &&
      this.underDrawTax(rate(300, ''), c.location,
        c.code === C.murakumo && (this.enemyThreat() >= 70 || this.foes.length >= 2) ? 170 : 0).score > 0);
  }

  private prizeMaterials() {
    const pool = this.field.filter(c => faceUp(c) && (!isBoss(c) || this.threatened(c)));
    return pool.flatMap((a, i) => pool.slice(i + 1).filter(b => {
      const tuner = (c: Card) => c.link === 1 || isType(c, TUNER);
      const level = (c: Card) => c.link === 1 ? 1 : c.level ?? 0;
      return tuner(a) !== tuner(b) && level(a) + level(b) === 2 &&
        (isYummyMonster(a.code) || isYummyMonster(b.code));
    }).map(b => [a, b]));
  }

  private snatchyPrizeValue(code: number) {
    const materials = this.prizeMaterials();
    if (!materials.length && !this.mem.resolving) return -100;
    const rocket = this.backrow.some(x => x.code === C.acropolis && faceUp(x) && !disabled(x)) && !this.used(C.acropolis, 0);
    const boardImpact = rocket ? Math.max(0, ...this.foeField.map(x => this.removal(x, 'destroy'))) : 0;
    const retained = materials.some(group => group.every(x => x.code !== C.snatchy)) ? 25 : 0;
    const endangered = materials.some(group => group.some(x => this.threatened(x))) ? 70 : 0;
    const future = !this.used(code, 1) && materials.some(group => [...this.gy, ...group].some(x =>
      [C.cookie, C.lollipop, C.marshmallow, C.snatchy].some(id => id === x.code))) ? 25 : 0;
    const postSummon = this.enemyLink || this.foes.length > 0 || this.state.phase === MAIN_2;
    let gain = 0;
    if (code === C.cookiePrize && !this.used(code, 0))
      gain = this.foes.some(x => faceUp(x) && !isType(x, LINK)) ? 125 + Math.min(35, this.foes.length * 15) : 0;
    if (code === C.cupcakePrize && !this.used(code, 0) && !this.mem.drawLocked &&
        [...CATS].filter(id => this.inDeck(id)).length >= 2 && postSummon)
      gain = 87 + Number(this.hand.length <= 2) * 30;
    if (code === C.lollipopPrize && !this.used(code, 0) && postSummon &&
        materials.some(group => [...this.gy, ...group].filter(x => this.revivableYummy(x)).length >= 2))
      gain = 102 + Number(this.gardenActive() || this.foes.some(x => isType(x, LINK))) * 18;
    return gain + Math.min(110, boardImpact) + retained + endangered + future;
  }

  private ritualBreaker(code: number) {
    if (!this.foes.length || this.used(C.murakumo, 0)) return false;
    const inHand = this.has(this.hand, C.murakumo);
    const inGrave = code === C.mirror && this.has(this.gy, C.murakumo);
    const inDeck = code === C.ritual && this.inDeck(C.murakumo);
    const tribute = [...this.hand, ...this.field].filter(c => REPTILES.has(c.code) && c.code !== C.murakumo);
    if (inHand && code === C.ritual)
      for (const reptile of REPTILES)
        if (reptile !== C.murakumo && this.inDeck(reptile)) tribute.push({ code: reptile, level: printed[reptile]?.level,
          controller: 0, location: DECK, sequence: -1 });
    return (inHand || inGrave || inDeck) && (tribute.some(c => c.level === 8) || tribute.filter(c => c.level === 4).length >= 2);
  }

  private kuribohRevival(c: Card): Rating {
    if (!this.summonAllowed(c)) return decline('save Linkuriboh while summoning is restricted or taxed');
    const candidates = this.field.filter(f => f.level === 1 && !isBoss(f));
    if (candidates.some(f => this.threatened(f, false)))
      return rate(282, 'tribute the confirmed removal target to revive Linkuriboh');
    if (!this.ownTurn && this.battle && candidates.length &&
        this.foes.some(f => f.position === ATTACK && (atk(f) >= this.state.lp[0] || candidates.some(g => atk(f) > atk(g)))))
      return rate(219, 'turn a Level 1 body into battle protection');
    const liveRevive = this.gardenActive() && !this.used(C.garden, 1) &&
      (candidates.some(f => CATS.has(f.code)) || this.gy.some(f => CATS.has(f.code)));
    const extend = this.hand.some(f => [C.cupcake, C.cookie, C.lollipop].some(code => f.code === code));
    const unspentPrize = [...PRIZES].some(code => this.hasExtra(code) && (!this.used(code, 0) || !this.used(code, 1)));
    if (this.ownTurn && this.main && !this.liveLink() && candidates.length &&
        (extend || liveRevive || candidates.length >= 2 && unspentPrize))
      return rate(311, 'revive Linkuriboh to unlock the Garden or Level 2 Synchro bridge');
    return decline('keep the Level 1 body when Linkuriboh opens no new route');
  }

  private canBounce() {
    return this.foeField.length >= 2 && this.field.filter(f => faceUp(f) && isLightBeast(f) && !isBoss(f)).length >= 2;
  }

  private hasFiendsmithOpening() {
    return this.hand.some(c => c.code === C.engraver && this.inDeck(C.tract) ||
      c.code === C.tract && this.inDeck(C.lurrie)) && this.hasExtra(C.requiem);
  }

  private bridgePlan(): BridgePlan | undefined {
    if (!this.hasExtra(C.requiem) || this.field.some(c => faceUp(c) && c.attribute === LIGHT && c.race === FIEND))
      return;
    const board = [...this.field, ...this.foes];
    const mainZones = [0, 1, 2, 3, 4];
    const projected = (c: Card, sequence: number) => ({ ...c, controller: 0, location: MZ, sequence, position: ATTACK });
    const legalZones = (field: Card[]) => {
      const freeMain = mainZones.filter(seq => !field.some(c => c.controller === 0 && c.sequence === seq));
      // Reprodocus needs its downward arrow to point to one of our main zones.
      return [5, 6].filter(zone => freeMain.includes(zone === 5 ? 1 : 3) ||
          field.some(c => c.controller === 0 && c.sequence === (zone === 5 ? 1 : 3) && c.attribute === LIGHT))
        .filter(zone => !field.some(c => c.sequence >= 5 && (c.controller === 0 || c.sequence === 11 - zone)));
    };
    let plan: BridgePlan | undefined;
    let best = -Infinity;
    const spare = this.field.filter(c => faceUp(c) && !isBoss(c));
    const bridge = { code: C.reprodocus, controller: 0, location: EXTRA, sequence: 0, link: 2, linkMarker: 130, type: LINK | MONSTER | EFFECT };
    for (const [index, first] of spare.entries()) for (const second of spare.slice(index + 1)) {
      const materials = [first, second];
      if (!hasLinkSummonZone(board, materials)) continue;
      const field = board.filter(c => !materials.some(x => sameCard(x, c)));
      for (const zone of legalZones(field)) {
        const pointed = zone === 5 ? 1 : 3;
        const occupants = field.filter(c => c.controller === 0);
        const present = occupants.find(c => c.sequence === pointed && c.attribute === LIGHT && faceUp(c) && !isBoss(c));
        const canJump = (c: Card) => c.code !== this.mem.mapTarget && this.summonAllowed(c) && CATS.has(c.code) &&
          c.code !== C.marshmallow && (occupants.some(x => x.link === 1) ||
            occupants.some(x => isType(x, SYNCHRO) && x.level === 2));
        const extender = !present && !occupants.some(x => x.sequence === pointed) ? this.hand.find(canJump) : undefined;
        const third = present ?? (extender && projected(extender, pointed));
        if (!third || !hasLinkSummonZone([...field, projected(bridge, zone), ...(extender ? [third] : [])], [third])) continue;
        const score = Number(!!present) * 45 - materials.reduce((sum, x) => sum + this.keep(x), 0);
        if (score > best) {
          best = score;
          plan = { materials, zone, pointed, extender: extender || undefined };
        }
      }
    }
    return plan;
  }

  private pointedLight() {
    const links = this.field.filter(c => c.code === C.reprodocus && !disabled(c));
    return this.field.filter(c => c.code !== C.reprodocus && c.attribute === LIGHT && !isBoss(c) && faceUp(c) &&
      links.some(link => link.sequence === 5 && c.sequence === 1 || link.sequence === 6 && c.sequence === 3));
  }

  private expendableSpell(c: Card) {
    return isType(c, SPELL | TRAP) && (this.copies(this.hand, c.code) > 1 || c.code === C.deception ||
      FIELDS.has(c.code) && c.location === SZ && (c.code === C.acropolis || this.used(C.garden, 1)) ||
      c.code === C.wanted && c.location === SZ || c.code === C.helping && this.used(c.code, 1));
  }

  private normal(c: Card): Rating {
    const guard = guardNormalSummon(c.code, c.level ?? 0);
    if (guard !== undefined || HAND_TRAPS.has(c.code) || this.mem.typhonLock)
      return rate(guard ?? -250, 'preserve the hand trap or avoid a tribute summon');
    switch (c.code) {
      case C.cupcake: return rate(c.code === this.mem.mapTarget ? 367 : 278, 'normal summon Cupcake and open its search');
      case C.marshmallow:
      case C.cookie:
      case C.lollipop:
        return rate(this.activeSnatchy() && this.field.some(f => CATS.has(f.code)) ? 123 : 261,
          'normal summon a LIGHT Beast for Snatchy or a prize');
      case C.lacrima: return rate(this.hasExtra(C.requiem) && !this.mem.beastOnly ? 300 : 118, 'normal summon Lacrima to start Fiendsmith');
      case C.aromasa:
      case C.saji:
        return this.mem.drawLocked ? decline('preserve the reptile for a ritual tribute') :
          rate(this.hand.some(h => CATS.has(h.code)) && !this.has(this.hand, C.marshmallow) ? 250 : 308,
            'normal summon a Mitsurugi searcher to enable the ritual');
      case C.souls:
      case C.rizette:
      case C.lurrie:
      case C.dotscaper:
      case C.retaliating:
        return !this.activeSnatchy() && (this.hasExtra(C.kuriboh) || this.hasExtra(C.almiraj))
          ? rate(145, 'use a spare normal summon to reach a Link-1 bridge') : decline('preserve the normal summon');
      default: return decline('no useful normal summon line');
    }
  }

  private extraSummon(c: Card): Rating {
    if (this.ownTurn && !this.lethalBattle() && this.drawCost(EXTRA) > 0) {
      const ladderOnly = [C.reprodocus, C.camellia, C.vampire, C.starHam, C.marcher, C.rciela, C.sequence, C.gravityController, C.ukanomitsune].includes(c.code as never);
      const earlyBridge = this.mem.taxSpecials >= 1 && [C.requiem, C.kagari, C.kuriboh, C.almiraj].includes(c.code as never);
      if (ladderOnly || earlyBridge) return decline('skip multi-step Extra Deck ladder under draw tax');
    }
    const rating = this.extraSummonBase(c);
    const immediateTerminal = !this.establishedInteraction() && (EXTRA_BOSSES.has(c.code) || PRIZES.has(c.code) || c.code === C.snatchy);
    const payoff = c.code === C.cookiePrize && this.foes.some(x => faceUp(x) && !isType(x, LINK)) ||
      c.code === C.sp && this.foeField.some(x => this.removal(x, 'banish') >= 90) && !this.lethalBattle() ||
      immediateTerminal ? 145 : 0;
    return this.underDrawTax(rating, c.location, payoff);
  }

  private extraSummonBase(c: Card): Rating {
    const code = c.code;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return rate(guard, 'shared first-turn Extra Deck guard');
    if (!this.summonAllowed(c)) return decline('respect the current special summon restriction');
    if (((c.attribute ?? 0) & this.mem.attributeLock) && (EXTRA_BOSSES.has(code) || code === C.kagari || code === C.camellia))
      return decline('preserve materials when the Dominus lock prevents the Extra Deck payoff');
    const spare = this.field.filter(f => !isBoss(f) && faceUp(f));
    const priorPrizes = this.field.filter(f => PRIZES.has(f.code));
    switch (code) {
      case C.snatchy:
        return this.activeSnatchy() ? decline('keep the existing Snatchy and its Synchro window') :
          rate(365, 'Link Summon Snatchy to place a Yummy field and unlock extenders');
      case C.cupcakePrize:
        return !this.mem.drawLocked && !this.used(code, 0) ? rate(318, 'summon the search prize to refill Yummy resources') :
          rate(141, 'preserve the search prize for an unlocked turn');
      case C.lollipopPrize: {
        const ready = this.gy.filter(f => isYummyMonster(f.code)).length +
          this.field.filter(f => isYummyMonster(f.code) && !isBoss(f)).length;
        return !this.used(code, 0) && ready >= 2 ? rate(priorPrizes.length ? 328 : 306, 'summon the revival prize to rebuild two materials') :
          rate(203, 'establish the revival prize for the next opposing effect');
      }
      case C.cookiePrize:
        return this.foes.some(f => this.flippableFoe(f)) && !this.used(code, 0)
          ? rate(this.ownTurn ? 354 : 374, 'summon the Cookie prize to turn opposing monsters face-down')
          : rate((this.state.turn > 1 && this.gardenActive() ? 214 : 159), 'establish the Cookie prize when its board presence matters');
      case C.requiem: return rate(362, 'convert a LIGHT Fiend into the Fiendsmith starter');
      case C.sequence: return this.gy.filter(f => f.attribute === LIGHT && f.race === FIEND).length + spare.length >= 2
        ? rate(346, 'Link Summon Sequence for graveyard fusion') : decline('preserve the available Fiendsmith bodies');
      case C.caesar: return rate(369, 'convert two Level 6 Fiends into Caesar’s summon negation');
      case C.kagari: return rate(361, 'use the Sky Striker token to recover a spell');
      case C.camellia:
        return spare.length >= 2 && (this.has(this.field, C.kagari) || this.foes.length)
          ? rate(249, 'develop Camellia for a spell mill or removal trade') : decline('save two monsters for the core route');
      case C.reprodocus: {
        const bridge = this.bridgePlan();
        return bridge ? { ...rate(245, 'place Reprodocus where a LIGHT body can become Requiem material'), bridge } :
          decline('reserve the bodies for a prize, Sky Striker or S:P');
      }
      case C.darkMagician:
        return this.inDeck(C.timaeus) || this.has(this.hand, C.timaeus)
          ? rate(355, 'convert a DARK Spellcaster into the Timaeus route') :
            this.field.some(f => f.code === C.diabellstar) ? decline('preserve Diabellstar without Timaeus access') : rate(242, 'establish a large Spellcaster');
      case C.vampire:
        return this.field.filter(f => f.level === 8 && !isBoss(f)).length >= 2 || this.foes.length >= 2 && spare.length > 1
          ? rate(272, 'use spare Level 8 monsters to mill and extend') : decline('preserve the Mitsurugi and Dragoon interruptions');
      case C.starHam:
      case C.marcher:
        return spare.length >= 2 && (this.gy.some(f => isType(f, TUNER)) || code === C.starHam && this.hand.length >= 2)
          ? rate(266, 'build the Level 3 tuner bridge') : decline('save the monsters without a worthwhile revival');
      case C.rciela:
        return spare.length >= 2 && !this.mem.drawLocked && [...this.hand, ...this.backrow].some(f => isType(f, SPELL | TRAP))
          ? rate(292, 'build Rciela to search the White Forest bridge') : decline('save the materials without a search to pay for');
      case C.chainDragon:
      case C.diabell:
        return spare.length >= 2 || this.foes.length > 1
          ? rate(312, 'convert the Synchro bridge into an opponent-turn interaction') : decline('preserve the established threats');
      case C.sp:
        return !this.lethalBattle() && planLinkMaterials(this.field, { rating: 2, min: 2,
          eligible: f => faceUp(f as Card) && !isBoss(f as Card) && (f.code !== C.snatchy || disabled(f as Card)) &&
            Boolean((f.type ?? 0) & EFFECT) && !((f.type ?? 0) & TOKEN),
          group: g => hasLinkSummonZone([...this.field, ...this.foes], g),
        }, f => -this.keep(f)) &&
          (this.foeField.length || this.foeGy.length || !this.activeSnatchy())
          ? rate(this.foeField.length ? 307 : 174, 'turn spare materials into S:P interruption') : decline('preserve the Yummy endboard');
      case C.ukanomitsune:
        return spare.length >= 2 && this.has(this.gy, C.surprise)
          ? rate(251, 'recover Surprise and protect the field spell') : decline('keep the materials without a live quick-play target');
      case C.typhon:
        return this.state.turn > 1 && this.foes.length && !this.field.some(isBoss)
          ? rate(183, 'use Ty-Phon after stronger extension lines are exhausted') : decline('avoid ending our summon sequence for Ty-Phon');
      case C.beastFusion:
        return this.state.turn > 1 && this.foes.length > 0 ? rate(335, 'use the offered alternate fusion to clear an opposing board') :
          decline('preserve Extra Deck space for active routes');
      case C.gravityController:
        return this.field.some(f => f.sequence >= 5 && !isBoss(f)) && this.hand.some(f => CATS.has(f.code))
          ? rate(219, 'turn an Extra Monster Zone body into a Link-1 for hand extenders') :
            this.foes.some(f => f.sequence >= 5) && this.state.phase === MAIN_1 ? rate(172, 'trade with the opposing Extra Monster Zone monster') :
              decline('preserve the Extra Monster Zone body');
      case C.kuriboh:
      case C.almiraj:
        return !this.liveLink() && this.hand.some(f => f.code === C.cupcake || f.code === C.cookie || f.code === C.lollipop)
          ? rate(277, 'make a generic Link-1 to enable the hand Yummy extenders') :
            this.field.some(f => f.code === C.dotscaper || f.code === C.lurrie || isType(f, TOKEN))
              ? rate(163, 'turn a disposable body into defensive Link-1 utility') : decline('keep the body for a stronger summon');
      default:
        return EXTRA_BOSSES.has(code) ? rate(227, 'establish the offered Extra Deck boss') : decline('no useful elective Extra Deck line');
    }
  }

  private choiceEffect(choice: Choice, c: Card) {
    return effectIndex(choice.descriptionId ?? (typeof c.description === 'number' ? c.description : 0), c.code);
  }

  private nightmarePain() {
    return this.foeField.some(c => c.location === SZ && c.code === NIGHTMARE_PAIN && faceUp(c) && !disabled(c));
  }

  private painTargets() {
    return this.nightmarePain() ? this.foes.filter(c => faceUp(c) && YUBEL_BATTLE_WALLS.has(c.code)) : [];
  }

  private spiritAmbush() {
    // Spirit or Yubel revival can enter on declaration and make Nightmare Pain force attacks.
    if (!this.nightmarePain() || this.painTargets().length) return false;
    if (this.state.counts?.[1]?.[HAND] !== 0 && !this.mem.enemyUsed.has(`${SPIRIT_OF_YUBEL}:0:${HAND}`)) return true;
    if (this.foeField.some(c => faceUp(c) && !disabled(c) && YUBEL_AMBUSH_SOURCES.has(c.code))) return true;
    if (this.foeGy.some(c => c.code === YUBEL_YAMA) && this.foes.length > 0) return true;
    const foeHasYubelResource = [...this.foeGy, ...this.zone(BANISHED, 1)].some(c => YUBEL_BATTLE_WALLS.has(c.code));
    return foeHasYubelResource && this.zone(SZ, 1).some(c => !faceUp(c));
  }

  private reflects(c: Card) {
    if (!faceUp(c)) return false;
    const code = artworkCode(c.code);
    return YUBEL_BATTLE_WALLS.has(code) || !disabled(c) && (MIKANKO_REFLECT.has(code) ||
      MIKANKO_EQUIPPED.has(code) && this.zone(SZ, 1).some(f => faceUp(f) && isType(f, 0x40000)));
  }

  private safeBattleTarget(attacker: Card, foe: Card) {
    if (this.reflects(foe)) return false;
    if (!canSafelyAttackTarget(attacker, [foe], c => c)) return false;
    return publicBattleAttackValue(attacker, foe, this.context()) > 0;
  }

  private safeAttack(attacker: Card, direct = Boolean(attacker.direct) || !this.foes.length) {
    if (this.painTargets().length) return false;
    return direct ? this.canDirectAttack(attacker) && canSafelyAttackTarget(attacker, [], c => c, true) :
      this.foes.some(foe => this.safeBattleTarget(attacker, foe));
  }

  private battleLoss(attacker: Card, foe: Card) {
    const power = (foe.position ?? 0) & 12 ? foe.defense ?? 0 : atk(foe);
    const battleDamage = Math.max(0, power - atk(attacker));
    if (!faceUp(foe) || !YUBEL_BATTLE_WALLS.has(foe.code)) return battleDamage + (this.reflects(foe) ? atk(attacker) : 0);
    const pain = this.nightmarePain() ? this.damage(attacker, foe) : 0;
    const burn = !disabled(foe) && (foe.code === YUBEL_LOVING_DEFENDER ||
      Boolean((foe.position ?? 0) & ATTACK) && YUBEL_ATTACK_BURN.has(foe.code));
    return battleDamage + pain + (burn ? atk(attacker) : 0);
  }

  private canDirectAttack(c: Card) {
    return !this.mem.noDirect && this.mem.directLocks.get(address(c))?.code !== c.code;
  }

  private damage(c: Card, foe?: Card) {
    if (!foe && !this.canDirectAttack(c)) return 0;
    const doubled = !disabled(c) && c.code === C.garura || c.code === C.muRcielago &&
      this.field.some(f => f.code === C.silvia && faceUp(f) && !disabled(f));
    const base = foe ? (((foe.position ?? 0) & 12) ? 0 : Math.max(0, atk(c) - atk(foe))) : atk(c);
    return Math.floor(base * (doubled ? 2 : 1) * (this.mem.halfDamage ? 0.5 : 1));
  }

  private battleIndestructible(foe: Card) {
    if (!faceUp(foe) || disabled(foe)) return false;
    const ext = foe as Card & { battleIndestructible?: boolean };
    if (ext.battleIndestructible) return true;
    return [
      31305911, 23205979, 34408491, 65305468, 26973555, 38505587, 81260679,
      78371393, 4779091, 31764700, 90829280, 80453041, 47172959,
      6616912, 7733560, 33015627, 60222213, 8967776, 28929131, 34137269, 74530899, 91712985, 70875955, 92435533,
    ].includes(foe.code);
  }

  private canDestroyByBattle(attacker: Card, foe: Card) {
    if (!this.safeBattleTarget(attacker, foe) || this.battleIndestructible(foe)) return false;
    const power = (foe.position ?? 0) & 12 ? (foe.defense ?? (foe.code ? 0 : 1850)) : atk(foe);
    return atk(attacker) > power;
  }

  private clearDamage(attackers: readonly Card[], foes: readonly Card[] = this.foes): number {
    const indestructible = foes.filter(f => this.battleIndestructible(f));
    if (indestructible.length > 0) {
      const destructible = foes.filter(f => !this.battleIndestructible(f));
      const memo = new Map<number, number>();
      const solve = (idx: number, deadMask: number): number => {
        if (idx >= attackers.length) return 0;
        const key = (idx << destructible.length) | deadMask;
        const cached = memo.get(key);
        if (cached !== undefined) return cached;
        const c = attackers[idx];
        let best = solve(idx + 1, deadMask);
        if (c.direct && this.canDirectAttack(c)) {
          best = Math.max(best, this.damage(c) + solve(idx + 1, deadMask));
        }
        for (const f of indestructible) {
          if (this.safeBattleTarget(c, f))
            best = Math.max(best, this.damage(c, f) + solve(idx + 1, deadMask));
        }
        for (let j = 0; j < destructible.length; j++) {
          if (deadMask & (1 << j)) continue;
          const f = destructible[j];
          if (!this.safeBattleTarget(c, f)) continue;
          const nextMask = this.canDestroyByBattle(c, f) ? (deadMask | (1 << j)) : deadMask;
          best = Math.max(best, this.damage(c, f) + solve(idx + 1, nextMask));
        }
        memo.set(key, best);
        return best;
      };
      return solve(0, 0);
    }
    if (attackers.length < foes.length) return -Infinity;
    let states = new Map<number, number>([[0, 0]]);
    for (const foe of foes) {
      const next = new Map<number, number>();
      for (const [spent, total] of states) {
        attackers.forEach((c, i) => {
          if (spent & (1 << i) || !this.canDestroyByBattle(c, foe)) return;
          const mask = spent | (1 << i);
          const damage = total + this.damage(c, foe) - this.damage(c);
          if (damage > (next.get(mask) ?? -Infinity)) next.set(mask, damage);
        });
      }
      states = next;
      if (!states.size) return -Infinity;
    }
    return attackers.reduce((sum, c) => sum + this.damage(c), 0) + Math.max(...states.values());
  }

  private lethalBattle() {
    this.syncTurnMemory();
    if (!this.ownTurn || this.state.turn <= 1 || this.state.phase >= MAIN_2 ||
        this.painTargets().length || this.spiritAmbush()) return false;
    const ready = this.p.opcode === 10
      ? (this.p.choices ?? [])
          .filter(o => o.label === '攻击' && o.card)
          .map(o => this.detail(o.card!))
          .filter(c => atk(c) > 0 && !this.mem.attacked.has(address(c)))
      : this.field.filter(c => c.position === ATTACK && atk(c) > 0 && !this.mem.attacked.has(address(c)));
    return ready.length > 0 && this.clearDamage(ready) >= this.state.lp[1];
  }

  private battleValue(attacker: Card, foe: Card, others: readonly Card[] = []) {
    if (!this.safeBattleTarget(attacker, foe)) return -Infinity;
    const base = publicBattleAttackValue(attacker, foe, this.context());
    const damage = this.damage(attacker, foe);
    if (damage >= this.state.lp[1]) return base + 900;
    const remaining = this.canDestroyByBattle(attacker, foe) ? this.foes.filter(f => !sameSlot(f, foe)) : this.foes;
    const after = damage + this.clearDamage(others, remaining);
    if (after >= this.state.lp[1]) return base + 650 + Math.min(140, after / 60);
    return base + Math.max(0, after) / 35 - atk(attacker) / 75;
  }

  private attackRating(c: Card, available: readonly Card[] = []) {
    if (this.mem.canceledAttacks.has(attackKey(c))) return decline('skip this attacker until the opposing monster zone changes');
    if (this.spiritAmbush() || !this.safeAttack(c)) return decline('avoid reflection or an unfavorable battle');
    const others = available.filter(f => !sameSlot(f, c));
    if (c.direct || !this.foes.length)
      return rate(230 + this.damage(c) / 30 + (this.damage(c) >= this.state.lp[1] ? 900 : 0), 'attack directly for damage');
    const best = Math.max(...this.foes.map(f => this.battleValue(c, f, others)));
    if (!Number.isFinite(best)) return decline('avoid reflection or an unfavorable battle');
    return rate(Math.max(100, 165 + best), 'attack a safe blocker while preserving remaining damage');
  }

  private setRating(c: Card) {
    if (this.backrow.some(f => f.code === c.code && !faceUp(f))) return decline('preserve the duplicate in hand');
    if (c.code === C.imperm && !this.field.length && !this.backrow.length) return decline('preserve hand-activated Infinite Impermanence');
    if (c.code === C.impulse || c.code === C.songs) return rate(120, 'set Dominus to avoid its hand-activation attribute lock');
    if (isType(c, TRAP) || SETTABLE_QUICK_PLAYS.has(c.code))
      return rate(104, 'set an interruption for the opponent turn');
    return decline('keep the spell in hand');
  }

  private command(): Decision {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(o => !Number.isInteger(o.value))) this.fail('missing or invalid command list');
    const labelCodes = this.p.opcode === 10 ? ['发动', '攻击', '进入主要阶段 2', '结束回合'] :
      ['通常召唤', '特殊召唤', '改变表示形式', '覆盖怪兽', '覆盖魔法／陷阱', '发动', '进入战斗阶段', '结束回合', '洗切手牌'];
    const action = (o: Choice) => this.p.opcode === 16 ? o.value === -1 ? 'pass' : '发动' :
      labelCodes.includes(o.label) ? o.label : this.fail(`unknown command ${o.label}`);
    const attackers = choices.flatMap(o => this.p.opcode === 10 && o.label === '攻击' && o.card ? [this.detail(o.card)] : []);
    const options = choices.map(o => {
      const kind = action(o);
      const c = o.card ? this.detail(o.card) : undefined;
      const effect = c ? this.choiceEffect(o, c) : -1;
      let rating: Rating;
      switch (kind) {
        case '发动': rating = c ? this.effect(c, effect) : this.fail('activation without a card'); break;
        case '通常召唤': rating = c ? this.normal(c) : this.fail('normal summon without a card'); break;
        case '特殊召唤':
          if (!c) this.fail('special summon without a card');
          rating = c.location === EXTRA ? this.extraSummon(c) : this.summonAllowed(c) ?
            this.underDrawTax(rate(CATS.has(c.code) ? c.code === C.cupcake ? 336 : 302 : c.code === C.diabellstar ? 300 : 182,
              CATS.has(c.code) ? 'deploy a Yummy extender from hand using the Link-1 or Level 2 Synchro' : 'deploy an offered side-engine extender'),
            c.location) : decline('respect the summon restriction');
          break;
        case '攻击': rating = c ? this.attackRating(c, attackers) : this.fail('attack without an attacker'); break;
        case '覆盖魔法／陷阱':
          rating = c ? this.setRating(c) : this.fail('set without a card'); break;
        case '改变表示形式': {
          if (!c) this.fail('position change without a card');
          const want = this.desiredPosition(c);
          const favorable = faceUp(c) && c.position !== want && this.field.some(f => sameSlot(f, c));
          const uncover = !faceUp(c) && this.field.some(f => sameSlot(f, c)) && CATS.has(c.code) &&
            (this.liveLink() || this.hasExtra(C.snatchy));
          rating = uncover ? rate(277, 'flip summon a Yummy to restore the Link or Synchro line') : favorable ? rate(125, 'change to a stronger battle position') : decline('keep the current battle position');
          break;
        }
        case '进入战斗阶段':
          rating = this.painTargets().length || this.spiritAmbush() ? decline('skip Battle Phase against Nightmare Pain') :
            this.lethalBattle() ? rate(800, 'enter Battle Phase with visible lethal damage') :
              this.field.some(f => f.position === ATTACK && this.attackRating(f).score > 0) ?
                rate(156, 'enter Battle Phase with a safe attack') : rate(5, 'advance through Battle Phase');
          break;
        case '进入主要阶段 2': rating = rate(45, 'advance to Main Phase 2'); break;
        case '结束回合': rating = rate(15, 'end the turn with available interaction retained'); break;
        case 'pass': rating = rate(0, 'pass and retain optional interaction'); break;
        case '覆盖怪兽':
          rating = c && !this.field.length && !HAND_TRAPS.has(c.code) && (c.defense ?? 0) >= 1600
            ? rate(18, 'set a defensive body when the engine cannot open') : decline('hold the monster in hand');
          break;
        case '洗切手牌': rating = decline('keep the current hand order'); break;
        default: this.fail('unrecognized command');
      }
      return { ...rating, o, c, kind, effect };
    });
    const anyForced = this.p.opcode === 16 && (this.p.forced || options.some(o => o.c?.forced));
    const forced = anyForced ? options.filter(o => o.c?.forced) : [];
    if (anyForced && !forced.length && options.some(o => o.kind === 'pass')) this.fail('forced chain lacks a mandatory option');
    const ordered = rankBy(forced.length ? forced : options, o => o.score);
    const attackRequired = this.p.opcode === 10 && !options.some(o => o.kind === '进入主要阶段 2' || o.kind === '结束回合');
    let pick = ordered[0].item;
    if (pick.score < 0 && !anyForced) {
      const attacks = options.filter(o => o.kind === '攻击');
      const reqBattle = this.p.opcode === 11 && !options.some(o => o.kind === '结束回合') ? options.find(o => o.kind === '进入战斗阶段') : undefined;
      if (reqBattle) {
        pick = { ...reqBattle, reason: 'enter required Battle Phase when End Phase is unavailable' };
      } else if (attackRequired && attacks.length) {
        const requiredTargets = this.painTargets();
        const foes = requiredTargets.length ? requiredTargets : this.foes;
        pick = rankBy(attacks, o => -Math.min(...foes.map(f => this.battleLoss(o.c!, f)), Infinity) - atk(o.c!) / 100000)[0].item;
        pick.reason = 'take the required attack with the lowest reflection exposure';
      } else {
        this.fail(`no acceptable command: ${pick.reason}`);
      }
    }
    if (this.p.opcode !== 16 || pick.kind === '发动') {
      this.mem.pending = undefined;
      this.mem.fusionPlan = pick.fusionPlan;
      this.mem.placedSpell = pick.kind === '覆盖魔法／陷阱' && pick.c?.code === C.imperm;
      if (pick.bridge) this.mem.bridge = pick.bridge;
      if (this.mem.bridge && pick.kind === '特殊召唤' && pick.c?.location === EXTRA &&
          pick.c.code !== C.reprodocus && !this.has(this.field, C.reprodocus)) this.mem.bridge = undefined;
      this.mem.mode = undefined;
      this.mem.tributeOffered = false;
      this.mem.summoned = undefined;
    }
    if (pick.c) {
      if (pick.kind === '攻击') {
        this.mem.attacker = pick.c;
        this.mem.attackRequired = attackRequired;
        this.mem.otherAttackers = attackers.filter(f => !sameSlot(f, pick.c!));
      }
      if (pick.kind === '发动') this.mem.pending = { code: pick.c.code, effect: pick.effect, location: pick.c.location };
      if (pick.kind === '通常召唤') {
        this.mem.normalTarget = pick.c.code;
      }
      if (pick.kind === '特殊召唤' || pick.kind === '通常召唤') {
        this.mem.summoned = pick.c;
      }
    }
    const rejects = ordered.filter(entry => entry.item.c && entry.item.kind === '发动')
      .slice(0, 3).map(entry => `${entry.item.c!.code} ${entry.item.reason}`);
    const reason = pick.kind === 'pass' && rejects.length ? `${pick.reason} | ${rejects.join(' | ')}` :
      anyForced && pick.score <= 0 ? `resolve mandatory trigger: ${pick.reason}` : pick.reason;
    return this.decision({ value: pick.o.value }, reason, pick.c?.code);
  }

  private yesNo(): Decision {
    if (!this.p.choices?.some(c => c.value === 0) || !this.p.choices.some(c => c.value === 1))
      this.fail('malformed yes/no choices');
    const desc = this.p.description ?? 0;
    const { code, effect, location } = this.source();
    const card = this.detail(this.p.card ?? this.cards.find(c => c.controller === 0 && c.code === code && (!location || c.location === location)) ??
      { code, controller: 0, location, sequence: -1 });
    const reply = (yes: boolean, reason: string) => this.decision({ value: Number(yes) }, reason, code);
    const attacker = this.mem.attacker;
    if (desc === 30 || desc === 31) {
      if (!attacker) this.fail('battle confirmation without a remembered attacker');
      const safe = this.safeAttack(this.field.find(c => sameSlot(c, attacker) && c.code === attacker.code) ?? attacker,
        desc === 31 || !this.foes.length);
      if (!safe && desc === 30) this.mem.canceledAttacks.add(attackKey(attacker));
      return reply(safe,
        desc === 31 ? 'confirm the offered direct attack' : 'continue only if the battle replay offers a safe target');
    }
    if (this.p.opcode === 12) {
      const rating = this.effect(card, effect);
      if (rating.score > 0) {
        this.mem.pending = { code, effect, location: card.location };
        this.mem.fusionPlan = rating.fusionPlan;
      }
      return reply(rating.score > 0, rating.reason);
    }
    if (code === C.prayers) {
      switch (effect) {
        case 1: {
          const tribute = [...this.hand, ...this.field].some(c => REPTILES.has(c.code) &&
            (!isBoss(c) || this.inDeck(C.ritual) || this.foes.length > 1 && c.code === C.murakumo));
          this.mem.tributeOffered = tribute;
          return reply(tribute, 'tribute a searchable reptile only if it advances Mitsurugi');
        }
        case 2: return reply(this.prayersSearch() && (this.mem.tributeOffered ||
          !this.prayersRevival().some(c => c.code === C.murakumo && !this.ownTurn && this.foes.length > 0)),
          'choose the search when it is live and a Murakumo wipe can wait');
        case 3: return reply(this.prayersRevival().length > 0,
          'pay 800 only for a legal, useful Mitsurugi summon');
        case 4: return reply(this.prayersRevival(true).length > 0 || !!this.p.cards?.length, 'take the offered Mitsurugi summon');
      }
    }
    if (code === C.murakumo && effect === 3) {
      return reply(this.hand.length > 0 && (this.hand.some(c => this.cost(c, code, true) >= 90) || this.hand.length >= 2),
        'discard an expendable card to preserve our effect through opposing Murakumo');
    }
    if ((code === C.murakumo && effect === 4) || (code === C.habakiri && effect === 3) || (code === C.futsu && effect === 2) ||
        (code === C.songs && effect === 2) || (code === C.vampire && effect === 1) || (code === C.souls && effect === 2)) {
      const origin = code === C.vampire || RITUALS.has(code) ? GY : HAND;
      const payoff = code === C.murakumo && this.foes.length >= 2 ? 165 : 0;
      return reply(this.freeZones() > 0 && !this.mem.typhonLock && (!this.mem.beastOnly || code === C.songs || code === C.vampire) &&
        this.underDrawTax(rate(270, ''), origin, payoff).score > 0,
        'take the offered summon when the zone and draw cost allow it');
    }
    if (code === C.cupcake && effect === 2) {
      const valuable = !this.mem.drawLocked && (!this.starterInHand() || this.inDeck(C.surprise) && !this.has(this.hand, C.surprise));
      return reply(this.drawAllowed() && !valuable, 'draw only if searching a Yummy piece offers less follow-up');
    }
    if (code === C.marshmallow && effect === 2) {
      return reply(!this.gardenActive() && this.inDeck(C.garden) || !this.backrow.some(c => FIELDS.has(c.code)) &&
        this.inDeck(C.acropolis) || this.inDeck(C.regrasp) && this.drawAllowed(),
        'place Yummy backrow to establish a live field or continuing resource');
    }
    if (code === C.cookie && effect === 2) return reply(true, 'use the Synchro revival bonus to destroy the target');
    if (code === C.lollipop && effect === 2) return reply(true, 'banish the opposing graveyard target');
    if (code === C.surprise && effect === 4) return reply(!this.gardenActive() || this.has(this.hand, C.garden),
      'place the recovered Yummy field if it improves the board');
    if (code === C.engage && effect === 0) return reply(this.drawAllowed(), 'take the Sky Striker bonus draw when permitted');
    if (code === C.caesar && effect === 1) return reply(this.foeField.length > 0, 'take the available boost when it has battle value');
    if (code === C.judgment && effect < 0)
      return reply(this.state.lp[0] > 1000, 'pay the offered protection cost if LP allow it');
    if (code === C.typhon && effect === 0) return reply(!this.mem.typhonLock, 'confirm the chosen alternate Xyz summon');
    if (desc === 93 || desc === 210) return reply(false, 'finish the valid native material group');
    if ((desc === 94 || desc === 95) && code) {
      const rating = this.effect(card, effect);
      return reply(rating.score > 0, rating.reason);
    }
    if (!code && desc < 1000) this.fail(`unsupported yes/no confirmation ${desc}`);
    const rating = this.effect(card, effect);
    return reply(rating.score > 0, rating.reason);
  }

  private option(): Decision {
    const choices = this.p.choices;
    if (!choices?.length || choices.some(o => !natural(o.value))) this.fail('invalid effect option list');
    const source = this.source().code;
    const entries = choices.map(o => {
      const parsed = Number(o.label);
      const desc = o.descriptionId ?? (Number.isSafeInteger(parsed) && parsed > 0 ? artworkDescription(parsed) : 0);
      return { o, desc, code: desc >= 16 * 10000 ? Math.floor(desc / 16) : source };
    });
    const code = source || entries.find(x => x.code)?.code || 0;
    const ranked = rankBy(entries, e => {
      if (e.code !== code) return -Infinity;
      const i = effectIndex(e.desc, code);
      switch (code) {
        case C.surprise: return i === 1 ? this.canBounce() ? 400 : 70 : i === 2 ? 300 : i === 3 ? 230 : -Infinity;
        case C.prosperity: return i === 0 ? 300 : i === 1 ? 250 : -Infinity;
        case C.ritual: return i === 2 ? this.hand.some(c => RITUALS.has(c.code)) ? 340 : 260 : i === 1 ? 310 : -Infinity;
        case C.souls: return i === 0 ? 330 : i === 1 ? 100 : -Infinity;
        case C.reprodocus: return i === 0 ? 330 : i === 1 ? 100 : -Infinity;
        case C.chainDragon: {
          if (i !== 2 && i !== 3) return -Infinity;
          const link = this.chainDragonLink(i);
          return link ? 250 + assessPublicEffect(link, this.context()).priority : -1000;
        }
        case C.ukanomitsune: return i === 3 ? 360 : i === 2 ? this.state.lp[1] <= 1500 ? 350 : 230 : i === 1 ? 300 : -Infinity;
        case C.lacrimaFusion: return e.desc === 1152 ? this.freeZones() > 0 ? 330 : 100 : e.desc === 1190 ? 250 : -Infinity;
        case C.talents: return i === 1 ? this.foes.some(c => this.removal(c, 'return') >= 90) ? 370 : 260 :
          i === 0 ? this.drawAllowed() ? 330 : 0 : i === 2 ? 210 : -Infinity;
        case C.lightningStorm: return i === 0 ? 70 * this.foes.filter(c => c.position === ATTACK).length :
          i === 1 ? 65 * (this.foeField.length - this.foes.length) : -Infinity;
        case C.solemnNotice: return i === 2 ? 310 : i === 1 ? 210 : -Infinity;
        default: return -Infinity;
      }
    });
    if (!Number.isFinite(ranked[0].score) && entries.length > 1) this.fail(`uncovered options ${entries.map(e => e.desc || e.o.label).join(',')}`);
    const { o, desc } = ranked[0].item;
    this.mem.mode = effectIndex(desc, code);
    return this.decision({ value: o.value }, `choose ${code || 'native'} mode ${desc || o.label}`, code);
  }

  private catValue(c: Card, revive = false) {
    const handCopies = this.copies(this.hand, c.code);
    const available = !this.used(c.code, 1) ? 38 : 0;
    if (c.code === C.cupcake) return 270 + available - handCopies * (revive ? 0 : 80) - (this.mem.drawLocked ? 120 : 0);
    if (c.code === C.marshmallow) return 245 + available - handCopies * (revive ? 0 : 75) +
      (revive && this.gy.some(f => YUMMY_BACKROW.has(f.code)) ? 35 : 0);
    if (c.code === C.cookie) return 220 + available - handCopies * (revive ? 0 : 60) +
      (revive && this.liveFoe().length ? 105 : 0);
    if (c.code === C.lollipop) return 213 + available - handCopies * (revive ? 0 : 60) +
      (revive && this.foeGy.length ? 83 : 0);
    if (c.code === C.snatchy) return this.activeSnatchy() ? 175 : 345;
    if (PRIZES.has(c.code)) return this.ownTurn ? 194 : 252;
    return 100;
  }

  private fieldValue(c: Card) {
    if (c.code === C.garden) return this.gardenActive() && this.used(C.garden, 1) && this.foeField.length ? 218 : 330;
    if (c.code === C.acropolis) return this.foeField.length && this.gardenActive() ? 335 : 245;
    if (c.code === C.regrasp) return this.drawAllowed() ? 280 : 120;
    return c.code === C.helping ? 245 : 210;
  }

  private search(c: Card, code: number) {
    const duplicate = this.has(this.hand, c.code) ? 70 : 0;
    if (code === C.piriReis) return c.code === C.cupcake ? 490 : c.code === C.souls ? 240 : 70;
    if (code === C.camellia) return c.code === C.drones ? 355 : 330;
    if (code === C.engage || code === C.kagari) return c.code === C.drones
      ? (this.has(this.hand, C.drones) ? 230 : 350) : 300 - duplicate;
    if (code === C.tract) return c.code === C.lurrie ? 600 : c.code === C.lacrima ? 310 - duplicate : 270 - duplicate;
    if (code === C.lacrima) return c.location === DECK ? c.code === C.engraver ? 420 : c.code === C.tract ? 330 : 190 :
      c.code === C.sequence && this.has(this.gy, C.engraver) ? 400 : 270;
    if (code === C.requiem) return c.code === C.lacrima && !this.used(C.lacrima, 0) && this.inDeck(C.engraver)
      ? 430 : c.code === C.engraver ? 380 : 230;
    if (code === C.lacrimaFusion) return c.code === C.engraver ? 480 : c.code === C.lacrima ? 340 : 250;
    if (code === C.rciela) return c.code === C.rizette && !this.used(C.rizette, 0) ? 380 - duplicate :
      c.code === C.souls ? 280 - duplicate : 200;
    if (code === C.wanted) return c.code === C.diabellstar ? 400 : c.code === C.deception ? 330 : 240;
    if (code === C.diabellstar || code === C.rizette || code === C.muRcielago || code === C.deception || code === C.silvia) {
      const needSpoils = [...this.hand, ...this.backrow].some(f => f.code === C.deception || f.code === C.wanted);
      if (c.code === C.deception) return needSpoils ? 260 - duplicate : 400;
      if (c.code === C.wanted) return 345 - duplicate;
      if (c.code === C.sanctity || c.code === C.debtor) return (needSpoils ? 425 : 310) - duplicate;
      if (c.code === C.rizette) return 260 - duplicate;
    }
    if (code === C.darkMagician) return c.code === C.timaeus ? 500 : 240;
    if (code === C.preparation || code === C.saji || code === C.aromasa || REPTILES.has(code) || code === C.prayers || RITUAL_SPELLS.has(code)) {
      if (c.code === C.habakiri) return (c.location === DECK && !this.used(C.habakiri, 0) && !this.has(this.hand, C.habakiri) &&
        !this.hint.includes('特殊召唤') && code !== C.preparation) ? 430 : 295;
      if (c.code === C.murakumo) return 410 - (c.location === DECK && !this.hint.includes('特殊召唤') ? duplicate : 0);
      if (c.code === C.futsu) return 335 + (this.has(this.gy, C.murakumo) && this.foes.length ? 85 : 0) - duplicate;
      if (c.code === C.saji) return (this.hand.some(f => RITUAL_SPELLS.has(f.code)) ? 295 : 405) - duplicate;
      if (c.code === C.aromasa) return (this.hand.some(f => RITUALS.has(f.code)) ? 310 : 400) - duplicate;
      if (c.code === C.ritual) return 415 - duplicate;
      if (c.code === C.mirror) return 315 - duplicate;
      if (c.code === C.prayers) return 349 - duplicate;
      if (c.code === C.greatPurification) return 322 - duplicate;
    }
    if (code === C.snatchy || code === C.marshmallow && this.hint.includes('放置'))
      return this.fieldValue(c) + (c.location === DECK ? 12 : 0);
    if (code === C.marshmallow || code === C.diabell || code === C.ukanomitsune) {
      if (c.code === C.surprise) return 385 - duplicate;
      if (YUMMY_BACKROW.has(c.code)) return this.fieldValue(c) - duplicate;
    }
    if (CATS.has(c.code)) return this.catValue(c);
    if (c.code === C.surprise) return (this.gy.some(f => isYummyMonster(f.code)) && this.liveLink() ? 340 : 252) - duplicate;
    if (c.code === C.garden) return (this.gardenActive() || this.hasExtra(C.snatchy) ? 165 : 278) - duplicate;
    if ([C.obedience, C.engage, C.drones, C.tract, C.engraver, C.wanted, C.preparation, C.prayers].some(n => n === c.code))
      return 265 - duplicate;
    if (YUMMY_BACKROW.has(c.code)) return 190 - duplicate;
    return HAND_TRAPS.has(c.code) ? 174 - duplicate : 128 - duplicate;
  }

  private revival(c: Card, code: number) {
    if (!this.summonAllowed(c)) return -400;
    if (code === C.ritual || code === C.mirror || code === C.futsu || code === C.prayers) return this.search(c, code);
    if (code === C.diabell) {
      if (PRIZES.has(c.code) && this.gy.filter(f => isYummyMonster(f.code)).length >= 2 && !this.used(c.code, 1))
        return 320 + (c.location === GY ? 20 : 0);
      if (c.code === C.chainDragon) return 315;
    }
    if (isYummyMonster(c.code)) return this.catValue(c, true);
    return this.search(c, code) + atk(c) / 100;
  }

  private material(c: Card, code: number) {
    if (c.controller === 1) return 365 + this.removal(c, 'send', false);
    if (code === C.kuriboh)
      return this.threatened(c, false) ? 370 : CATS.has(c.code) && this.gardenActive() ? 255 - this.keep(c) / 2 : 230 - this.keep(c);
    if (code === C.diabellstar) return this.cost(c, code);
    if (RITUAL_SPELLS.has(code) || code === C.prayers || code === C.habakiri || code === C.greatPurification) {
      if (c.code === C.habakiri) return 366;
      if (c.code === C.saji || c.code === C.aromasa) return this.used(c.code, 0) ? 290 : 349;
      if (c.code === C.futsu) return 320;
      if (c.code === C.murakumo) {
        const reusable = !this.used(C.murakumo, 2) && this.freeZones() >= 1;
        return c.location !== MZ ? 344 : reusable ? 302 : 100;
      }
    }
    if (c.location === GY && FUSION_SOURCES.has(code))
      return c.code === C.engraver ? 150 : c.code === C.requiem || c.code === C.lacrima || c.code === C.lurrie ? 330 : 250;
    const keep = this.keep(c);
    if (code === C.sequence && c.code === C.lacrima) return 330;
    if (code === C.snatchy && c.code === C.cupcake && this.used(c.code, 1)) return 265;
    if (PRIZES.has(code) && this.threatened(c)) return 350;
    if (PRIZES.has(code) && c.link === 1) return c.code === C.snatchy ? disabled(c) ? 314 : 195 : 310;
    if ((code === C.chainDragon || code === C.diabell || code === C.rciela || code === C.marcher || code === C.starHam) &&
        (PRIZES.has(c.code) || c.code === C.starHam || c.code === C.marcher)) return 241;
    if (code === C.darkMagician && c.code === C.diabellstar) return 310;
    if (code === C.reprodocus && this.mem.bridge)
      return this.mem.bridge.materials.some(x => sameCard(c, x)) ? 900 : -900;
    if (code === C.reprodocus && !this.pointedLight().length && (c.sequence === 1 || c.sequence === 3) && c.attribute === LIGHT)
      return 170 - keep - 75;
    return 250 - keep;
  }

  private keep(c: Card) {
    if (c.location === MZ && isBoss(c)) return 330;
    if (c.location === MZ && c.code === C.snatchy) return disabled(c) ? 40 : 200;
    if (c.location === HAND && (RITUALS.has(c.code) || RITUAL_SPELLS.has(c.code))) return 145;
    if (c.location === HAND && c.code === C.debtor && this.hasExtra(C.silvia)) return 115;
    if (c.code === C.lurrie || c.code === C.dotscaper || isType(c, TOKEN) || disabled(c)) return 15;
    if (CATS.has(c.code)) {
      if (c.location === HAND) return 100 + (c.code === C.cupcake && !this.used(c.code, 1) ? 60 : 0) -
        (this.copies(this.hand, c.code) > 1 ? 75 : 0);
      return this.used(c.code, 1) ? 33 : 68;
    }
    if (HAND_TRAPS.has(c.code)) return 100;
    if (c.code === C.surprise || c.code === C.tract || c.code === C.garden) return 115;
    if (c.code === C.prayers || c.code === C.preparation && this.inDeck(C.mirror) || c.code === C.sanctity) return 120;
    return 50 + atk(c) / 100;
  }

  private cost(c: Card, code: number, discard = false) {
    const guarded = guardBossCostScore(c, code, isBoss);
    if (guarded !== undefined) return guarded;
    if (discard && c.code === C.lurrie && this.summonAllowed(c)) return 390;
    if (!discard && c.code === C.dotscaper && this.summonAllowed(c) && !this.used(c.code, 0) && !this.used(c.code, 1)) return 350;
    if (discard && code === C.cupcakePrize && c.location === HAND && CATS.has(c.code) && this.used(c.code, 1) &&
        this.hand.some(f => f.code !== c.code && CATS.has(f.code))) return 160;
    if (code === C.droplet) {
      if (c.location === SZ && faceUp(c) && !(isType(c, 0x20000 | 0x40000 | 0x80000) || isType(c, 0x1000000)) &&
          this.chains.some(link => this.isSource(c, link))) return 340;
      if (c.location === SZ && !faceUp(c) && SETTABLE_QUICK_PLAYS.has(c.code) && this.has(this.hand, c.code)) return 205;
      if (this.threatened(c, false)) return 181;
    }
    if (code === C.souls) return this.expendableSpell(c) ? 230 : 35;
    if (c.code === C.deception && c.location === SZ && faceUp(c) || c.code === C.helping || c.code === C.regrasp) return 248;
    if (code === C.droplet && c.location === SZ && this.expendableSpell(c)) return 260;
    if (c.location === HAND && this.copies(this.hand, c.code) > 1) return 207;
    if (c.location === MZ && CATS.has(c.code) && this.gardenActive()) return 160 - this.keep(c);
    if (c.location === HAND && isType(c, SPELL) && this.hand.some(f => CATS.has(f.code)) && this.keep(c) < 70) return 155;
    return 140 - this.keep(c);
  }

  private matchesFusion(target: number, group: Card[]): boolean {
    const [a, b] = group;
    switch (target) {
      case C.garura:
        return Boolean(a.attribute && a.attribute === b.attribute && a.race && a.race === b.race &&
          currentName(a) !== currentName(b));
      case C.mudragon:
        return Boolean(a.attribute && a.attribute === b.attribute && a.race && b.race && a.race !== b.race);
      case C.theseus:
        return isType(a, TUNER) && isType(b, TUNER);
      case C.beastFusion: {
        const lightOrDark = (c: Card) => Boolean((c.attribute ?? 0) & (LIGHT | DARK));
        return group.some(albaz => {
          const substitute = !disabled(albaz) && FUSION_SUBSTITUTES.has(albaz.code);
          if (currentName(albaz) !== ALBAZ && !substitute) return false;
          const [first, second] = group.filter(c => c !== albaz);
          return lightOrDark(first) && isType(second, EFFECT) || lightOrDark(second) && isType(first, EFFECT);
        });
      }
      default:
        return false;
    }
  }

  private fusionMaterialValue(c: Card): number {
    if (c.controller === 0) return this.threatened(c, false) ? 35 : -this.keep(c);
    return 65 + this.removal(c, 'send', false) + publicNegationTargetValue(c, { ...this.context(), targeted: false }) / 2;
  }

  private fusionPlan(target: number, pool: Card[], selected: Card[] = []): FusionPlan | undefined {
    const size = target === C.beastFusion ? 3 : 2;
    const materials = [...selected];
    let best: FusionPlan | undefined;
    const visit = (start: number) => {
      if (materials.length === size) {
        if (!this.matchesFusion(target, materials)) return;
        const bonus = target === C.garura ? 24 : target === C.theseus ? 12 : 8;
        const score = materials.reduce((sum, c) => sum + this.fusionMaterialValue(c), bonus);
        if (!best || score > best.score) best = { target, materials: [...materials], score };
        return;
      }
      for (let i = start; i <= pool.length - (size - materials.length); i++) {
        const c = pool[i];
        if (materials.some(f => sameSlot(f, c))) continue;
        materials.push(c);
        visit(i + 1);
        materials.pop();
      }
    };
    if (selected.length <= size) visit(0);
    return best;
  }

  private bestSuperPolyPlan(extra: Card[]): FusionPlan | undefined {
    const pool = [...this.field, ...this.foes.filter(publicOpponentFusionMaterial)].filter(canUseFusionMaterial);
    const preferred = this.mem.fusionPlan;
    const plans = extra.flatMap(target => {
      if (!this.summonAllowed(target)) return [];
      const plan = this.fusionPlan(target.code, pool);
      return plan ? [plan] : [];
    });
    return plans.sort((a, b) => b.score - a.score ||
      Number(b.target === preferred?.target) - Number(a.target === preferred?.target))[0];
  }

  private selectSuperPoly(pool: Card[], selected: Card[], min: number, max: number): Decision {
    if (pool.length && pool.every(c => c.location === EXTRA && c.controller === 0)) {
      const plan = this.bestSuperPolyPlan(pool);
      const index = plan ? pool.findIndex(c => c.code === plan.target) : -1;
      if (!plan || index < 0 || min > 1 || max < 1) this.fail('no valid Super Polymerization fusion in the native Extra Deck pool');
      this.mem.fusionPlan = plan;
      return this.decision({ indices: [index] }, 'choose the best legal Super Polymerization fusion group', plan.target);
    }

    const remembered = this.mem.fusionPlan;
    if (!remembered) this.fail('missing Super Polymerization fusion target');
    const toggle = this.p.opcode === 26;
    if ([...pool, ...selected].some(c => !canUseFusionMaterial(c)))
      this.fail('invalid Super Polymerization material candidate');
    const available = [...selected, ...pool];
    const fullBoard = [...available, ...[...this.field, ...this.foes.filter(publicOpponentFusionMaterial)]
      .filter(c => canUseFusionMaterial(c) && !available.some(x => sameSlot(x, c)))];
    const rememberedGroup = remembered.materials.map(f => fullBoard.find(c => sameCard(c, f)));
    const matchesRemembered = rememberedGroup.every(c => c !== undefined) &&
      selected.every(c => rememberedGroup.some(f => f && sameCard(c, f))) &&
      this.matchesFusion(remembered.target, rememberedGroup as Card[]);
    const nextInPlan = pool.some(c => remembered.materials.some(f => sameCard(c, f)));
    const completePlan = this.fusionPlan(remembered.target, pool, selected);
    let plan = matchesRemembered && (toggle ? nextInPlan || selected.length === remembered.materials.length :
      remembered.materials.every(c => available.some(x => sameCard(c, x)))) ? remembered : completePlan;
    if (!plan && toggle) {
      plan = pool.flatMap(first => {
        const group = this.fusionPlan(remembered.target, fullBoard, [...selected, first]);
        return group ? [group] : [];
      }).sort((x, y) => y.score - x.score)[0];
    }
    if (!plan) this.fail('no valid Super Polymerization group in the native material pool');
    const indices = pool.flatMap((c, i) =>
      plan.materials.some(f => sameCard(c, f)) && !selected.some(f => sameCard(c, f)) ? [i] : []);
    this.mem.fusionPlan = plan;
    if (toggle) {
      if (this.p.finishable && !indices.length) return this.decision({ cancel: true }, 'confirm the complete fusion group', plan.target);
      if (indices.length) return this.decision({ indices: [indices[0]] }, 'add a material from the planned fusion group', plan.target);
    } else if (indices.length >= min && indices.length <= max) {
      return this.decision({ indices }, 'select the complete planned fusion group', plan.target);
    }
    return this.fail('Super Polymerization group does not satisfy native selection bounds');
  }

  private selectionRating(c: Card, action: Action, pool: readonly Card[], materials: boolean) {
    const { code, effect } = action;
    const hint = this.hint;
    if (c.location === EXTRA && !materials) {
      if (code === C.prosperity) {
        const keep = this.extraSummon(c).score;
        return [C.snatchy, ...PRIZES].some(n => n === c.code) ? -500 : 300 - Math.max(0, keep) / 2;
      }
      if (code === C.debtor || code === C.sanctity || code === C.rizette)
        return c.code === C.muRcielago ? (this.foes.length || this.mem.drawLocked || this.used(c.code, 0) ? 250 : 410) :
          c.code === C.silvia ? 345 : 180;
      if (code === C.sequence || code === C.tract) return c.code === C.lacrimaFusion ? 380 : 330;
      if (code === C.timaeus) return c.code === C.dragoon ? 500 : 160;
      if (code === C.diabell) return this.revival(c, code);
      if (code === C.snatchy && PRIZES.has(c.code) && !this.ownTurn)
        return 200 + this.snatchyPrizeValue(c.code);
      return this.extraSummon(c).score;
    }
    if (!materials && code === C.sp) {
      if (c.controller === 1) return 425 + this.removal(c, 'banish');
      if (effect === 1 && c.location === MZ) return this.threatened(c) ? 520 : c.code === C.sp ? 390 : this.cost(c, code);
      return -500;
    }
    if (!materials && code === C.cookiePrize && effect !== 1 && c.controller === 0 && c.location === MZ) return -350;
    if (!materials && code === C.mirror && c.controller === 0 && RITUALS.has(c.code) &&
        (c.location === HAND || c.location === GY) && !hint.includes('解放')) {
      const base = c.code === C.murakumo ? 320 : c.code === C.habakiri ? 290 : 270;
      return base + (c.location === GY ? 15 : 0) - this.drawCost(c.location) * 150;
    }
    if (c.location === OVERLAY) return 210 - this.keep(c);
    if ((code === C.gamma || code === C.delta) && c.code === C.driver)
      return c.location === GY ? 350 : c.location === DECK ? 300 : 250;
    if (materials) return this.material(c, this.mem.summoned?.code ?? code);
    if (c.controller === 1) {
      if (code === C.droplet) return this.dropletTarget(c);
      if (FIELD_NEGATION.has(code)) {
        if (disabled(c) || !faceUp(c)) return -320;
        const exact = this.lowerEnemyLinks.findLast(link => this.isSource(c, link));
        return (exact ? 200 : 0) + publicNegationTargetValue(c, this.context());
      }
      if (code === C.called && c.code === this.lowerEnemyLinks.at(-1)?.card) return 530;
      const revive = this.revivalInterception();
      if (code === C.lollipop && revive && sameCard(c, revive)) return 450;
      if ((code === C.called || BYSTIALS.has(code)) && revive && sameCard(c, revive) &&
          (code === C.called || this.bystialTarget(c))) return 500;
      if (BYSTIALS.has(code) && c.location === GY) return 180 + this.removal(c, 'banish');
      if (code === C.cookiePrize && !this.flippableFoe(c)) return -350;
      if (c.location === HAND) return this.search(c, 0) + (CATS.has(c.code) ? 45 : 0);
      const mode: RemovalMode = hint.includes('除外') || [C.sp, C.called, C.songs, C.lollipop, C.baldrake].some(n => n === code) ? 'banish' :
        hint.includes('破坏') || [C.acropolis, C.cookie, C.dragoon, C.doubleCyclone, C.ukanomitsune].some(n => n === code) ? 'destroy' :
          hint.includes('送去墓地') || code === C.camellia || code === C.engraver ? 'send' : 'return';
      if (code === C.cookiePrize && disabled(c)) return Math.max(10, this.removal(c, 'return') / 2);
      return 25 + this.removal(c, mode, ![C.typhon, C.dragoon].some(n => n === code));
    }
    if (BYSTIALS.has(code) && c.location === GY) return 120 - this.keep(c);
    if (hint.includes('丢弃') || code === C.cupcakePrize && pool.every(f => f.location === HAND) ||
        code === C.tract && effect !== 1 && pool.every(f => f.location === HAND) ||
        code === C.superPoly && c.location === HAND)
      return this.cost(c, code, true);
    if ((code === C.garden || code === C.acropolis) && (effect === 2 || hint.includes('返回卡组'))) {
      if (c.location === BANISHED) return 380;
      if (PRIZES.has(c.code)) return this.hasExtra(c.code) ? 245 : 367;
      if (c.code === C.snatchy) return this.hasExtra(C.snatchy) ? 160 : 342;
      return 200 - this.catValue(c, true) / 4;
    }
    if (code === C.regrasp && (effect === 0 || hint.includes('返回卡组'))) return 140 - this.keep(c);
    if (code === C.engraver && c.location === GY || code === C.lacrimaFusion && effect === 1 && c.location === GY)
      return c.code === C.requiem || c.code === C.sequence ? 360 : c.code === C.lacrima ? 230 : 290;
    if (code === C.prayers && hint.includes('特殊召唤'))
      return this.revival(c, code) - 120 * this.drawCost(c.location);
    if (code === C.surprise) {
      if (hint.includes('特殊召唤')) return this.revival(c, code) - 120 * this.drawCost(c.location);
      if (c.location === MZ) return this.cost(c, code);
      if (this.mem.mode === 3 || FIELDS.has(c.code)) return this.fieldValue(c);
    }
    if (code === C.yummyWay && c.code === C.snatchy) return 390;
    if (code === C.rizette && effect !== 2 && c.location === HAND) return c.code === C.rizette ? 350 : this.search(c, code);
    if (code === C.diabellstar && (c.location === MZ || c.location === HAND) || code === C.droplet ||
        code === C.souls && c.location !== DECK && !hint.includes('特殊召唤') ||
        code === C.helping && effect === 1 && (c.location === MZ || c.location === SZ) && hint.includes('墓地') ||
        [C.deception, C.rciela, C.diabell].some(n => n === code) && (c.location === HAND || c.location === MZ || c.location === SZ) &&
          !hint.includes('特殊召唤'))
      return this.cost(c, code);
    if (code === C.rciela && c.location === GY) return this.search(c, code);
    if (code === C.almiraj) return isBoss(c) ? 300 : c.code === C.snatchy ? 260 : 200;
    if (code === C.regrasp && c.location === MZ) return 250 - this.keep(c);
    if (code === C.sanctity || code === C.debtor) {
      if (AZAMINA.has(c.code)) return c.location === GY ? 350 : 170;
      if (c.location === HAND || c.location === SZ) return this.cost(c, code);
    }
    if (code === C.wanted && (c.location === BANISHED || c.location === GY))
      return c.code === C.deception && !this.has(this.hand, c.code) ? 320 : 245;
    if (c.location === GY && code === C.timaeus) return 350;
    if (code === C.souls && c.location === DECK) return c.code === C.diabellstar ? 350 : 225;
    if (hint.includes('装备')) return c.code === C.engraver ? 370 : isBoss(c) ? 315 : 170;
    if (hint.includes('放置') || code === C.snatchy && c.location === HAND) return this.fieldValue(c);
    if (code === C.requiem && hint.includes('特殊召唤')) return this.revival(c, code) - 130 * this.drawCost(c.location);
    if (hint.includes('特殊召唤') || isYummyMonster(c.code) && c.location === GY ||
        [C.requiem, C.lacrimaFusion, C.marcher, C.starHam, C.futsu].some(n => n === code) && c.location === GY)
      return this.revival(c, code);
    if (c.location === DECK || c.location === GY || c.location === BANISHED || hint.includes('加入手卡') || hint.includes('盖放'))
      return this.search(c, code);
    if (code === C.doubleCyclone || hint.includes('送去墓地') || hint.includes('解放') || hint.includes('破坏'))
      return this.cost(c, code);
    return 125 - this.keep(c);
  }

  private selectCards(): Decision {
    const p = this.p;
    if (!Array.isArray(p.cards)) this.fail('native selection is missing candidates');
    const toggle = p.opcode === 26;
    if (p.opcode === 20 && isMaterialSelectionPrompt(p.opcode, 0, p.cards, NON_MATERIAL_TOGGLES, FUSION_SOURCES))
      return this.sum(true);
    const pool = p.cards.map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!natural(min) || !natural(max) || max < min || max > 63) this.fail('invalid selection bounds');

    const action = this.source();
    const code = action.code;
    if (code === C.superPoly && (pool.some(c => c.location === EXTRA || c.location === MZ) ||
        selected.some(c => c.location === MZ))) return this.selectSuperPoly(pool, selected, min, max);

    const attacker = this.mem.attacker;
    const isAttackTarget = !toggle && isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.chains.length, min, max, pool) &&
      (this.hint.includes('攻击') || !code || Boolean(attacker && code === attacker.code));
    if (isAttackTarget) {
      const current = (attacker
        ? this.field.find(c => sameSlot(c, attacker) && (!attacker.code || c.code === attacker.code)) ?? (attacker.code ? attacker : undefined)
        : undefined) ??
        this.field.find(c => c.position === ATTACK && !this.mem.attacked.has(address(c))) ??
        this.field.find(c => c.position === ATTACK);
      if (current) {
        const others = this.mem.otherAttackers.flatMap(f => {
          const card = this.field.find(c => sameSlot(c, f) && c.code === f.code);
          return card?.position === ATTACK ? [card] : [];
        });
        const best = rankBy(pool, c => this.battleValue(current, c, others))[0];
        const safe = Number.isFinite(best.score);
        if (!safe && p.cancelable && !this.mem.attackRequired) {
          this.mem.canceledAttacks.add(attackKey(current));
          return this.decision({ cancel: true }, 'cancel the attack because all offered targets are unsafe');
        }
        const pick = safe ? best : rankBy(pool, c => -this.battleLoss(current, c))[0];
        return this.decision({ indices: [pick.index] }, safe ? `battle target ${pick.item.code} passes the safety evaluation` :
          `take required battle target ${pick.item.code} with the lowest risk`, pick.item.code);
      }
    }

    const materials = this.hint.includes('素材') || this.hint.includes('解放') || Boolean(this.mem.summoned && toggle) ||
      (!/丢弃|加入手卡|特殊召唤|送去墓地|返回手卡|除外|放置/.test(this.hint) &&
        !pool.every(c => c.location === EXTRA) && isMaterialSelectionPrompt(p.opcode, code, pool, NON_MATERIAL_TOGGLES, FUSION_SOURCES));
    const ordered = rankBy(pool, c => this.selectionRating(c, action, pool, materials));
    const paired = code === C.surprise && (this.mem.mode === 1 || selected.some(c => c.controller === 1)) || code === C.sp && action.effect === 1;
    if (toggle) {
      if (p.finishable) {
        const pairedDone = paired && shouldStopPairedUnselect(selected, pool, isBoss);
        const enough = selected.length >= Math.max(1, min);
        const best = ordered[0]?.score ?? -Infinity;
        if (pairedDone || materials || !pool.length || selected.length >= max ||
            enough && (!this.wantsExtraTarget(action, pool) || best < 50))
          return this.decision({ cancel: true }, pairedDone ? 'finish the paired removal and keep the remaining bosses' :
            'confirm the finished native toggle selection', code);
      }
      if (!ordered.length) this.fail('non-finishable toggle has no candidates');
      const chosenCodes = new Set(selected.map(c => c.code));
      const pick = code === C.obedience ? ordered.find(c => !chosenCodes.has(c.item.code)) : ordered[0];
      if (!pick) this.fail('Obedience has no distinct remaining Beast name');
      return this.decision({ indices: [pick.index] }, `select ${pick.item.code} for ${code || 'native'} ${materials ? 'material' : 'toggle'}`, pick.item.code);
    }

    if (ordered.length < min) this.fail('native selection has too few candidates');
    if (code === C.sp && p.cancelable && pool.length > 0 && pool.every(c => c.controller === 0 && (c.location === MZ || c.location === SZ)) &&
        this.foeGy.length && action.effect !== 1)
      return this.decision({ cancel: true }, 'expand S:P’s field-first selection to access the opposing graveyard', code);
    if (!code && !this.mem.summoned && !this.hint && (ordered.length !== min || min !== max))
      this.fail('selection has no native hint or known action context');

    let count = Math.min(min, ordered.length);
    if (!materials && this.wantsExtraTarget(action, pool)) {
      const threshold = code === C.droplet && !pool.some(c => c.controller === 1) ? 90 : 50;
      let useful = ordered.filter(c => c.score >= threshold).length;
      if (code === C.droplet && !pool.some(c => c.controller === 1))
        useful = Math.min(useful, Math.max(1, this.foes.filter(c => this.dropletTarget(c) >= 90).length));
      if (code === C.cookiePrize && action.effect !== 1)
        useful = Math.min(useful, ordered.filter(c => c.item.controller === 1 && this.flippableFoe(c.item) && c.score >= threshold).length);
      count = Math.max(count, Math.min(max, useful));
    }
    const unique = [...new Set(ordered.map(c => c.item.code))];
    let chosen = code === C.obedience || code === C.cupcakePrize && pool.every(c => c.location === DECK) && unique.length >= count
      ? unique.slice(0, count).map(id => ordered.find(c => c.item.code === id)!) : ordered.slice(0, count);
    if (code === C.sp && action.effect === 1 && count === 2 && !chosen.some(c => c.item.controller === 0)) {
      const own = ordered.find(c => c.item.controller === 0 && c.item.location === MZ);
      if (!own) this.fail('S:P needs a native target we control');
      chosen = [chosen[0], own];
    }
    if (chosen.length !== count) this.fail('not enough distinct legal cards');
    if (code === C.snatchy && chosen.length === 1 && chosen[0].item.location === EXTRA)
      this.mem.summoned = chosen[0].item;
    if (code === C.piriReis && chosen[0]) {
      this.mem.mapTarget = chosen[0].item.code;
      this.mem.mapTurn = this.state.turn;
    }
    const evasion = code === C.sp && action.effect === 1 && chosen.some(c => c.item.controller === 0 && this.threatened(c.item));
    return this.decision({ indices: chosen.map(x => x.index) },
      evasion ? `temporarily evade the confirmed threat to ${chosen[0].item.code} with S:P` :
        `select ${chosen.map(c => c.item.code).join(',') || 'no optional cards'} for ${(materials ? this.mem.summoned?.code : 0) || code || 'native'} ${materials ? 'materials' : this.hint || 'effect'}`,
      chosen[0]?.item.code);
  }

  private wantsExtraTarget(action: Action, pool: readonly Card[]) {
    return action.code === C.droplet || action.code === C.souls && action.location === MZ ||
      action.code === C.cookiePrize && pool.some(c => c.controller === 1 && this.flippableFoe(c)) ||
      PRIZES.has(action.code) && action.effect === 1 && !this.lowerEnemyLinks.some(publicEffectClearsBoard);
  }

  private sum(tribute = false): Decision {
    const { cards, mandatory, min, max, mode, target } = this.p;
    if (!cards || !natural(min) || !natural(max) || max > (tribute ? 63 : 255) ||
        !tribute && (!mandatory || !natural(target) || !target || mode !== 0 && mode !== 1 || max > 0 && max < min))
      this.fail('malformed native tribute or sum selection');
    const fixed = tribute ? [] : mandatory!;
    const goal = tribute ? min : target!;
    const greater = tribute || mode === 1;
    const limit = Math.min(tribute ? max : max || cards.length, 63 - fixed.length);
    const minimum = tribute ? 0 : min;
    const source = this.mem.summoned?.code ?? this.source().code;
    const values = (c: Card) => {
      if (tribute) return [c.tribute ?? 1];
      const parameter = (c.parameter ?? c.level ?? 0) >>> 0;
      if (parameter & 0x80000000) return [parameter & 0x7fffffff];
      return [...new Set([parameter & 0xffff, parameter >>> 16].filter(n => n > 0))];
    };
    type Group = { total: number; least: number; cost: number; indices: number[] };
    let groups = new Map<string, Group>([['0', { total: 0, least: Infinity, cost: 0, indices: [] }]]);
    const add = (card: Card, index?: number) => {
      const c = this.detail(card);
      if (!tribute && index !== undefined && c.parameter === 0) return;
      const weights = values(c);
      if (!weights.length || weights.some(n => !natural(n) || !n)) this.fail('invalid native material weight');
      const next = index === undefined ? new Map<string, Group>() : new Map(groups);
      for (const previous of groups.values()) {
        const indices = index === undefined ? previous.indices : [...previous.indices, index];
        if (indices.length > limit) continue;
        for (const weight of weights) {
          const total = previous.total + weight;
          const least = Math.min(previous.least, weight);
          if ((!greater && total > goal) || (!tribute && greater && total - least >= goal)) continue;
          const cost = previous.cost + (index === undefined ? 0 : Math.max(8, 400 - this.material(c, source)));
          const key = `${indices.length}:${total}:${!tribute && greater ? least : 0}`;
          if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { total, least, cost, indices });
        }
      }
      groups = next;
    };
    fixed.forEach(c => add(c));
    cards.forEach(add);
    const legal = [...groups.values()].filter(g => (g.indices.length >= minimum ||
      greater && g.indices.length === 0 && fixed.length > 0) && (greater ? g.total >= goal : g.total === goal));
    const best = rankBy(legal, g => -g.cost - g.indices.length / 100 - g.total / 100000)[0]?.item;
    if (!best) this.fail(`no legal material group for native value ${goal}`);
    return this.decision({ indices: best.indices }, `${tribute ? 'pay tribute value' : 'satisfy material sum'} ${goal} using native weights`, source);
  }

  private places(): Decision {
    const { places, count } = this.p;
    const requested = Math.max(1, count ?? 1);
    if (!places || !natural(requested) || requested > places.length || places.some(p =>
      ![0, 1].includes(p.controller) || ![MZ, SZ].some(z => z === p.location) || !natural(p.sequence) || p.sequence >= (p.location === MZ ? 7 : 8)))
      this.fail('malformed native zone selection');
    const action = this.source();
    const summoned = this.mem.summoned;
    const isLink = summoned ? isType(summoned, LINK) : action.code === C.snatchy || action.code === C.yummyWay && this.mem.mode === 1;
    const score = (p: Place) => {
      const preferred = this.p.opcode === 24 ? 1 : 0;
      const own = p.controller === preferred ? 100 : 0;
      const extraZone = p.location === MZ && p.sequence >= 5;
      if (p.location === SZ) {
        const facing = this.foeField.find(x => x.location === SZ && x.sequence === 4 - p.sequence);
        const settingImperm = this.mem.placedSpell;
        return own + (p.sequence >= 5 ? 2 : 12 - Math.abs(p.sequence - 2)) -
          Number(p.controller === 0 && this.mem.impermColumns.has(p.sequence)) * 1000 +
          (p.controller === 0 && facing && !faceUp(facing) ? settingImperm ? 18 : -12 : 0);
      }
      if (summoned?.code === C.reprodocus && this.mem.bridge)
        return own + (p.sequence === this.mem.bridge.zone ? 130 : 0);
      if (p.location === MZ && this.mem.bridge?.extender && summoned &&
          sameCard(summoned, this.mem.bridge.extender) && this.has(this.field, C.reprodocus))
        return own + (p.sequence === this.mem.bridge.pointed ? 130 : 0);
      const pointsAt = this.field.some(c => c.code === C.reprodocus && (c.sequence === 5 && p.sequence === 1 || c.sequence === 6 && p.sequence === 3));
      return own + (extraZone ? isLink ? 40 : 2 : 23 + (pointsAt ? 12 : 0) - Math.abs(p.sequence - 2));
    };
    const selected = rankBy(places, score).slice(0, requested);
    if (summoned?.code === C.reprodocus && this.mem.bridge && selected[0].item.sequence !== this.mem.bridge.zone)
      this.mem.bridge = undefined;
    return this.decision({ indices: selected.map(c => c.index) },
      `${this.p.opcode === 24 ? 'disable' : 'use'} offered zones ${selected.map(x => `${x.item.controller}/${x.item.location}/${x.item.sequence}`).join(',')}`);
  }

  private desiredPosition(c: Card) {
    if (isType(c, LINK)) return ATTACK;
    if ((!this.ownTurn || this.state.turn === 1) && (c.defense ?? 0) >= atk(c)) return DEFENSE;
    if (this.ownTurn && this.state.turn > 1 && (this.battle || this.state.phase === MAIN_1) &&
        atk(c) > 0 && this.safeAttack(c)) return ATTACK;
    return publicBattlePosition(c, this.cards, false);
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p);
    const offered = this.p.choices;
    if (!code || !offered?.length || offered.some(x => ![1, 2, 4, 8].includes(x.value))) this.fail('invalid battle positions');
    const card = this.detail(this.p.card ?? this.field.find(c => c.code === code) ??
      { code, controller: 0, location: MZ, sequence: -1 });
    const wanted = this.desiredPosition(card);
    const position = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(v => offered.some(c => c.value === v));
    if (position === undefined) this.fail('no legal battle position');
    return this.decision({ value: position }, `choose offered battle position ${position}`, code);
  }

  private counters(): Decision {
    const { cards, count } = this.p;
    if (!cards || !natural(count) || cards.some(c => !natural(c.available))) this.fail('malformed counter allocation');
    let left = count;
    const counts = Array<number>(cards.length).fill(0);
    for (const { index, item } of rankBy(cards.map(c => this.detail(c)), c => c.controller === 1 ? 180 : 130 - this.keep(c))) {
      counts[index] = Math.min(left, item.available!);
      left -= counts[index];
    }
    if (left) this.fail('insufficient offered counters');
    return this.decision({ counts }, `allocate exactly ${count} counters within native capacities`);
  }

  private sort(): Decision {
    if (!this.p.cards) this.fail('missing native ordering candidates');
    const score = (c: Card) => {
      if (this.p.opcode === 25) return 0;
      // Put valuable searches lower in the chain when a bonus trigger can cover them.
      if (c.code === C.cupcakePrize || c.code === C.cupcake || c.code === C.saji || c.code === C.aromasa || c.code === C.snatchy) return 300;
      return c.code === C.cookie || c.code === C.lollipop ? 160 : 230;
    };
    return this.decision({ indices: rankBy(this.p.cards, score).map(e => e.index) },
      this.p.opcode === 21 ? 'order simultaneous triggers to protect the opening effect' : 'preserve the native deck ordering');
  }

  private declareFlags(): Decision {
    const { count, choices } = this.p;
    if (!choices || !natural(count) || !count || count > choices.length ||
        choices.some(o => !natural(o.value) || !o.value || (o.value & (o.value - 1)) !== 0))
      this.fail('malformed native race or attribute declaration');
    const source = this.source().code;
    const race = this.p.opcode === 140;
    const score = (o: Choice) => {
      if (source === C.reprodocus && race) return o.value === FIEND ? 300 : 0;
      if (source === C.reprodocus && !race) return o.value === LIGHT ? 300 : 0;
      const key = race ? 'race' : 'attribute';
      return this.field.filter(c => c.code !== C.mudragon && c[key] === o.value).length * 35 -
        this.foes.filter(c => c[key] === o.value).length * 12 + (o.value === LIGHT && !race ? 5 : 0);
    };
    return this.decision({ indices: rankBy(choices, score).slice(0, count).map(x => x.index) },
      source === C.reprodocus ? 'declare the LIGHT Fiend bridge for Requiem' : 'declare the offered race or attribute that protects our board', source);
  }

  private declareCard(): Decision {
    const source = this.source().code;
    const target = this.enemyLink?.card;
    if (source !== C.crossout || !target || !this.inDeck(target)) this.fail('no confirmed native Crossout declaration');
    // Keep the printed deck ID on the wire. The normalized identity is used only to compare names.
    const filters = this.p.filters ?? [];
    const named = filters.filter((word, i) => filters[i + 1] === 0x40000100 && artworkCode(word) === target);
    if (filters.length && !named.length) this.fail('native announcement filters do not admit the opposing name');
    return this.decision({ value: named[0] ?? target }, 'declare the opposing effect’s name for Crossout', target);
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('invalid native owner or RETRY');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: return this.sort();
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const value = p.choices?.find(c => c.value === 2)?.value;
        if (value === undefined) this.fail('missing Native Roshambo choices');
        return this.decision({ value }, 'choose scissors');
      }
      case 140: case 141: return this.declareFlags();
      case 142: return this.declareCard();
      case 143: {
        const choices = p.choices;
        if (!choices?.length || choices.some(c => !natural(c.value) || !natural(Number(c.label))))
          this.fail('malformed native number declaration');
        const pick = rankBy(choices, c => this.liveFoe().filter(f => f.level === Number(c.label)).length)[0];
        return this.decision({ value: pick.item.value }, 'choose an offered number relevant to the opposing board');
      }
      default: return this.fail('unsupported native opcode');
    }
  }
}

export class YummyPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    if (!Array.isArray(deck?.main) || !Array.isArray(deck?.extra) || [...deck.main, ...deck.extra].some(id => !natural(id) || id === 0))
      throw new Error('YummyPilot: configure a valid Main and Extra Deck');
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    this.memory.observe(state.turn, history);
    const view = artworkView(state);
    const prompt = view.prompt!;
    if (this.memory.mapTarget && this.memory.mapTarget === this.memory.normalTarget &&
        view.cards.some(c => c.controller === 0 && c.location === MZ && c.code === this.memory.mapTarget)) {
      this.memory.mapTarget = 0;
    }
    const engine = new Engine(view, prompt, this.deck, this.memory);
    const decision = this.cardPolicy.answer(view, history) ?? engine.answer();
    this.memory.record(state.turn, prompt.opcode, decision);
    return decision;
  }

  status() {
    return { program: 'yummy' as const, turn: this.memory.turn, decisions: this.memory.decisions,
      trace: this.memory.trace.map(row => ({ ...row })) };
  }
}
