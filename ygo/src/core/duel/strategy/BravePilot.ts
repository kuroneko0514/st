import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusBase, zeusThreat, zeusWipe } from './SharedZeusPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import { HORUS_BODIES, horusActivation, horusSelection } from './SharedHorusEngine.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldFollowupValue, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalInterruptionValue, publicRemovalWindowValue,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectSpecialSummons,
  publicEffectClearsBoard, publicEffectThreatensFieldTarget,
  publicNegationTargetValue, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { calledEffectTarget, DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, graveInterruptionTargetValue, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

// CARDS_MANIFEST.md, the supplied sideboards, and optional route cards verified in the local Chinese cards.cdb.
export const BRAVE_CARDS = {
  lavaGolem: 102380, // 熔岩魔神
  nightmare: 359563, // 入魔梦魇骑士
  gryphon: 2563463, // 流离的狮鹫骑手
  phoenix: 2857636, // 梦幻崩影·凤凰
  rite: 3285551, // 阿拉弥赛亚之仪
  adventurerToken: 3285552, // 勇者衍生物
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  photonLord: 8165596, // No.90 银河眼光子卿
  dharc: 8264361, // 暗影之暗灵使 达克
  cosmic: 8267140, // 宇宙旋风
  imperm: 10045474, // 无限泡影
  numberOne: 10666000, // No.1 感染蝇王 巴力·西卜
  duamutef: 11335209, // 荷鲁斯的祝福-多姆泰夫
  garura: 11765832, // 共命之翼 迦楼罗
  lightningStorm: 14532163, // 闪电风暴
  ash: 14558127, // 灰流丽
  evenly: 15693423, // 颉颃胜负
  place: 16269385, // 调皮宝贝屋
  sarcophagus: 16528181, // 王之棺
  dodo: 17382973, // 调皮宝贝喔喔鸡
  duster: 18144506, // 鹰身女妖的羽毛扫
  dusterArt: 18144507, // 鹰身女妖的羽毛扫
  lampsies: 18236002, // 调皮宝贝·火灯娃
  rocket: 18514525, // 调皮宝贝火箭
  lys: 18832779, // 海造贼-双翼之光照号
  moerk: 20248754, // 海造贼-静寂之暗夜号
  conquistador: 20590515, // 黄金乡的征服者
  scarlet: 20612097, // 红化血染之黄金国永生药
  chaosAngel: 22850702, // 混沌之双翼
  maxx: 23434538, // 增殖的G
  heavyStormDuster: 23924608, // 沙尘之大风暴
  tcboo: 24207889, // 千查万别
  called: 24224830, // 墓穴的指名者
  droplet: 24299458, // 禁忌的一滴
  talent: 25311006, // 三战之才
  scales: 25538345, // 幻影骑士团 破洞鳞甲
  fogBlade: 25542642, // 幻影雾剑
  meow: 25725326, // 调皮宝贝喵喵猫
  bardiche: 26692769, // 幻影骑士团 锈蚀月刃斧
  walls: 26984177, // 王墓的石壁
  nibiru: 27204311, // 原始生命态 尼比鲁
  raider: 28781003, // 袭击队骑士
  sp: 29301450, // S：P小夜骑士
  waterEnchantress: 30680659, // 圣殿的水遣
  whitebeard: 31374201, // 海造贼-白胡子机关士
  cursed: 31434645, // 被诅咒的黄金国度
  rocksies: 31440046, // 调皮宝贝·岩石娃
  rota: 32807846, // 增援
  fenrir: 32909498, // 俱舍怒威族·芬里尔狼
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  adventurerTokenAlt: 34690954, // 勇者衍生物
  boots: 36426778, // 幻影骑士团 无声靴
  unicorn: 38342335, // 梦幻崩影·独角兽
  dracoback: 38745520, // 骑龙 驮龙
  journey: 39568067, // 命运之旅路
  solemn: 41420027, // 神之宣告
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  pranks: 43664494, // 调皮宝贝捣蛋记
  prankToken: 43664495, // 调皮宝贝衍生物
  bowWow: 43886072, // 调皮宝贝汪汪狗
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  brandedFusion: 44362883, // 烙印融合
  weather: 44509529, // 调皮宝贝气象机
  retaliatingC: 46502744, // 应战的G
  hapi: 47330808, // 荷鲁斯的先导-哈碧
  superPoly: 48130397, // 超融合
  fusionDestiny: 52947044, // 融合命运
  taketomborg: 53932291, // 疾行机人 竹蜻蜓电子人
  mudragon: 54757758, // 沼地的泥龙王
  bluebeard: 55349375, // 海造贼-蓝胡子海技士
  dropsies: 55725117, // 调皮宝贝·水滴娃
  gustav: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  goldenLandForever: 56984514, // 永久辉煌的黄金乡
  cherubini: 58699500, // 彼岸的黑天使 基路伯
  antiSpell: 58921041, // 魔封的芳香
  ogre: 59438930, // 幽鬼兔
  almiraj: 60303245, // 转生炎兽 独角兔
  dpe: 60461804, // 命运英雄 毁灭凤凰人
  dogwood: 60643553, // 儚无水木
  breakSword: 62709239, // 幻影骑士团 断碎剑
  celestial: 63362460, // 命运英雄 神性人
  gloves: 63821877, // 幻影骑士团 破手套
  arcRebellion: 64276752, // 弧叛逆超量龙
  crossout: 65681983, // 抹杀之指名者
  ip: 65741786, // I：P百变莱娜
  fiend: 66472129, // 深海恶魔
  blackbeard: 67647362, // 海造贼-黑胡子船长
  albaz: 68468459, // 阿不思的落胤
  redbeard: 68769900, // 海造贼-红胡子航海士
  dragostapelia: 69946549, // 捕食植物 犀角龙
  verte: 70369116, // 捕食植物 食虫粉衣凤梨森蚺
  lubellion: 70534340, // 神炎龙 赫界龙
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  vampire: 73082255, // 真血公 吸血鬼
  terraforming: 73628505, // 星球改造
  qebeh: 74725513, // 荷鲁斯的加护-凯布山纳夫
  pandemonium: 79059098, // 调皮宝贝的大暴走
  scarlight: 80666118, // 红莲魔龙·右红痕
  fansies: 81119816, // 调皮宝贝·脉冲娃
  terrortop: 81275020, // 疾行机人 贝陀螺集合体
  goldenhair: 81344070, // 海造贼-金头发训练生
  foolish: 81439173, // 愚蠢的埋葬
  foolishArt: 81439174, // 愚蠢的埋葬
  dasher: 81866673, // 命运英雄 冲刺人
  butler: 81997228, // 调皮宝贝屋子管家
  pankratops: 82385847, // 恐龙摔跤手·潘克拉辛角龙
  skillDrain: 82732705, // 技能抽取
  barrier: 83326048, // 次元障壁
  baronne: 84815190, // 鲜花女男爵
  imsety: 84941194, // 荷鲁斯的荣光-伊姆塞特
  jord: 85969517, // 海造贼-庄重之大地号
  plunderToken: 85969518, // 海造贼衍生物
  accesscode: 86066372, // 访问码语者
  albion: 87746184, // 烙印龙 白界龙
  cloak: 90432163, // 幻影骑士团 沾尘袍
  zeus: 90448279, // 天霆号 阿宙斯
  bagooska: 90590303, // No.41 泥睡魔兽 睡梦貘
  rivalry: 90846359, // 群雄割据
  blackeyes: 91642007, // 海造贼-黑翼水先人
  shipyarrrd: 93031067, // 海造贼-据点
  typhon: 93039339, // 灾厄之星 提·丰
  huaquero: 93191801, // 黄金乡的盗墓者
  dingirsu: 93854893, // 宵星之机神 丁吉尔苏
  brann: 94253655, // 海造贼-豪速之烈火号
  eldlich: 95440946, // 黄金卿 黄金国巫妖
  veiler: 97268402, // 效果遮蒙者
  econ: 98045062, // 敌人操纵器
  wing: 98431356, // 幻影翼
  spider: 98978921, // 连接蜘蛛
} as const;

const C = { ...BRAVE_CARDS, savage: 27548199 } as const;
const PRINTED: Readonly<Record<number, readonly [type: number, levelOrRank: number, attribute: number, race: number, attack: number, defense: number]>> = {
  [C.lavaGolem]: [0x2000021, 8, 4, 8, 3000, 2500],
  [C.nightmare]: [0x800021, 4, 32, 8, 950, 1950],
  [C.gryphon]: [0x21, 7, 8, 512, 2000, 2800],
  [C.phoenix]: [0x4000021, 2, 4, 8, 1900, 0],
  [C.rite]: [0x2, 0, 0, 0, 0, 0],
  [C.adventurerToken]: [0x4011, 4, 1, 4, 2000, 2000],
  [C.druiswurm]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.photonLord]: [0x800021, 8, 16, 1, 2500, 3000],
  [C.dharc]: [0x4000021, 2, 32, 2, 1850, 0],
  [C.cosmic]: [0x10002, 0, 0, 0, 0, 0],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.numberOne]: [0x800021, 8, 32, 8, 3000, 2500],
  [C.duamutef]: [0x21, 8, 2, 16384, 0, 0],
  [C.garura]: [0x61, 6, 32, 512, 1500, 2400],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.ash]: [0x1021, 3, 4, 16, 0, 1800],
  [C.evenly]: [0x4, 0, 0, 0, 0, 0],
  [C.place]: [0x80002, 0, 0, 0, 0, 0],
  [C.sarcophagus]: [0x20002, 0, 0, 0, 0, 0],
  [C.dodo]: [0x4000021, 2, 8, 4096, 2000, 0],
  [C.lampsies]: [0x21, 3, 4, 128, 1500, 500],
  [C.rocket]: [0x61, 5, 4, 128, 2000, 0],
  [C.lys]: [0x61, 8, 16, 8, 2000, 2000],
  [C.moerk]: [0x800021, 4, 32, 8, 1000, 2500],
  [C.conquistador]: [0x20004, 5, 16, 16, 500, 1800],
  [C.scarlet]: [0x4, 0, 0, 0, 0, 0],
  [C.chaosAngel]: [0x2021, 10, 32, 8, 3500, 2800],
  [C.maxx]: [0x21, 2, 1, 2048, 500, 200],
  [C.heavyStormDuster]: [0x4, 0, 0, 0, 0, 0],
  [C.tcboo]: [0x20004, 0, 0, 0, 0, 0],
  [C.called]: [0x10002, 0, 0, 0, 0, 0],
  [C.duster]: [0x2, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.talent]: [0x2, 0, 0, 0, 0, 0],
  [C.scales]: [0x21, 3, 32, 1, 600, 1600],
  [C.fogBlade]: [0x20004, 0, 0, 0, 0, 0],
  [C.meow]: [0x4000021, 1, 1, 256, 1000, 0],
  [C.bardiche]: [0x4000021, 3, 32, 1, 2100, 0],
  [C.walls]: [0x80002, 0, 0, 0, 0, 0],
  [C.nibiru]: [0x21, 11, 16, 256, 3000, 600],
  [C.raider]: [0x800021, 4, 32, 1, 2000, 0],
  [C.sp]: [0x4000021, 2, 32, 1, 1600, 0],
  [C.waterEnchantress]: [0x21, 3, 2, 2, 1500, 1200],
  [C.whitebeard]: [0x1021, 4, 2, 8, 1500, 1000],
  [C.cursed]: [0x20002, 0, 0, 0, 0, 0],
  [C.rocksies]: [0x21, 4, 1, 256, 1500, 1500],
  [C.rota]: [0x2, 0, 0, 0, 0, 0],
  [C.fenrir]: [0x21, 7, 1, 1048576, 2400, 2400],
  [C.magnamhut]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.adventurerTokenAlt]: [0x4011, 4, 1, 4, 2000, 2000],
  [C.boots]: [0x21, 3, 32, 1, 200, 1200],
  [C.unicorn]: [0x4000021, 3, 32, 8, 2200, 0],
  [C.dracoback]: [0x40002, 0, 0, 0, 0, 0],
  [C.journey]: [0x20002, 0, 0, 0, 0, 0],
  [C.solemn]: [0x100004, 0, 0, 0, 0, 0],
  [C.fuwalos]: [0x21, 4, 8, 512, 100, 600],
  [C.prankToken]: [0x4011, 1, 4, 128, 0, 0],
  [C.pranks]: [0x20002, 0, 0, 0, 0, 0],
  [C.bowWow]: [0x4000021, 2, 4, 128, 2000, 0],
  [C.mirrorjade]: [0x61, 8, 32, 8388608, 3000, 2500],
  [C.brandedFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.weather]: [0x61, 5, 2, 64, 2000, 0],
  [C.retaliatingC]: [0x21, 4, 1, 2048, 1400, 1400],
  [C.hapi]: [0x21, 8, 8, 32768, 2400, 1600],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.fusionDestiny]: [0x2, 0, 0, 0, 0, 0],
  [C.taketomborg]: [0x21, 3, 8, 32, 600, 1200],
  [C.mudragon]: [0x61, 4, 2, 8388608, 1900, 1600],
  [C.bluebeard]: [0x21, 4, 2, 8, 500, 1000],
  [C.dropsies]: [0x21, 2, 2, 64, 1000, 1000],
  [C.gustav]: [0x800021, 10, 1, 32, 3000, 3000],
  [C.goldenLandForever]: [0x100004, 0, 0, 0, 0, 0],
  [C.cherubini]: [0x4000021, 2, 32, 4, 500, 0],
  [C.antiSpell]: [0x20004, 0, 0, 0, 0, 0],
  [C.ogre]: [0x1021, 3, 16, 1048576, 0, 1800],
  [C.almiraj]: [0x4000021, 1, 4, 16777216, 0, 0],
  [C.dpe]: [0x61, 8, 32, 1, 2500, 2100],
  [C.dogwood]: [0x1021, 3, 2, 16, 0, 1800],
  [C.breakSword]: [0x800021, 3, 32, 1, 2000, 1000],
  [C.celestial]: [0x21, 4, 32, 1, 1600, 1400],
  [C.gloves]: [0x21, 3, 32, 1, 1000, 500],
  [C.arcRebellion]: [0x800021, 5, 32, 8192, 3000, 2500],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.ip]: [0x4000021, 2, 32, 16777216, 800, 0],
  [C.fiend]: [0x21, 4, 2, 8, 1500, 1000],
  [C.blackbeard]: [0x4000021, 2, 2, 8, 1600, 0],
  [C.albaz]: [0x21, 4, 32, 8192, 1800, 0],
  [C.redbeard]: [0x21, 4, 2, 8, 1000, 1000],
  [C.dragostapelia]: [0x61, 8, 32, 1024, 2700, 1900],
  [C.verte]: [0x4000021, 2, 32, 1024, 500, 0],
  [C.lubellion]: [0x61, 8, 16, 8192, 2500, 3000],
  [C.baldrake]: [0x21, 6, 32, 8192, 2500, 2000],
  [C.vampire]: [0x800021, 8, 32, 16, 3000, 2800],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.qebeh]: [0x21, 8, 1, 512, 2500, 2000],
  [C.pandemonium]: [0x10002, 0, 0, 0, 0, 0],
  [C.scarlight]: [0x2021, 8, 32, 8192, 3000, 2500],
  [C.fansies]: [0x21, 1, 8, 4096, 0, 2000],
  [C.terrortop]: [0x21, 3, 8, 32, 1200, 600],
  [C.goldenhair]: [0x1021, 4, 2, 8, 0, 2000],
  [C.foolish]: [0x2, 0, 0, 0, 0, 0],
  [C.dasher]: [0x21, 6, 32, 1, 2100, 1000],
  [C.butler]: [0x61, 10, 8, 4096, 3000, 3000],
  [C.pankratops]: [0x21, 7, 1, 65536, 2600, 0],
  [C.skillDrain]: [0x20004, 0, 0, 0, 0, 0],
  [C.barrier]: [0x4, 0, 0, 0, 0, 0],
  [C.baronne]: [0x2021, 10, 8, 1, 3000, 2400],
  [C.savage]: [0x2021, 8, 32, 8192, 3000, 2500],
  [C.imsety]: [0x21, 8, 32, 2, 3000, 1800],
  [C.jord]: [0x1002021, 8, 1, 8, 1500, 3000],
  [C.plunderToken]: [0x4011, 4, 0, 8, 0, 0],
  [C.accesscode]: [0x4000021, 4, 32, 16777216, 2300, 0],
  [C.albion]: [0x61, 8, 32, 8192, 2500, 2000],
  [C.cloak]: [0x21, 3, 32, 1, 800, 1000],
  [C.zeus]: [0x800021, 12, 16, 32, 3000, 3000],
  [C.bagooska]: [0x800021, 4, 1, 8, 2100, 2000],
  [C.rivalry]: [0x20004, 0, 0, 0, 0, 0],
  [C.blackeyes]: [0x21, 4, 2, 8, 1000, 1000],
  [C.shipyarrrd]: [0x80002, 0, 0, 0, 0, 0],
  [C.typhon]: [0x800021, 12, 32, 8, 2900, 2900],
  [C.huaquero]: [0x20004, 5, 16, 16, 1800, 1500],
  [C.dingirsu]: [0x800021, 8, 32, 32, 2600, 2100],
  [C.brann]: [0x2021, 8, 4, 8, 2500, 1000],
  [C.eldlich]: [0x21, 10, 16, 16, 2500, 2800],
  [C.veiler]: [0x1021, 1, 16, 2, 0, 0],
  [C.econ]: [0x10002, 0, 0, 0, 0, 0],
  [C.wing]: [0x4, 0, 0, 0, 0, 0],
  [C.spider]: [0x4000021, 1, 1, 16777216, 1000, 0],
};

export type BraveDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  alias?: number; description?: number; direct?: boolean; forced?: boolean; attribute?: number;
  race?: number; status?: number; tribute?: number; available?: number; parameter?: number;
  overlays?: number[]; specialSummoned?: boolean; setcode?: number | string; counters?: Record<number, number>;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = GuardrailPrompt & {
  card?: Card; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; forced?: boolean;
  choices?: Choice[]; places?: PublicTarget[]; hint?: number | string; count?: number;
  target?: number; mode?: number; filters?: number[]; announceCards?: Card[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[];
  counts?: Record<string, number>[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & { negated?: boolean; resolved?: boolean; setImperm?: boolean; targets?: PublicTarget[] };
type Intent = { kind: 'effect' | 'extra' | 'special' | 'normal' | 'attack' | 'set'; card: Card; desc: number };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, FUSION = 0x40, TUNER = 0x1000, SYNCHRO = 0x2000;
const TOKEN = 0x4000, XYZ = 0x800000, PENDULUM = 0x1000000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const LIGHT = 16, DARK = 32, FIEND = 8, ZOMBIE = 16;
const STANDBY = 2, MP1 = 4, MP2 = 0x100, END = 0x200, BLOCK = -1000;
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513,
  equip: 518, detach: 519, control: 520, toField: 527, tribute: 531, link: 533, attack: 549, target: 551,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};
const codes = (...values: number[]) => new Set(values);
const PK = codes(C.scales, C.boots, C.cloak, C.gloves);
const PK_TRAPS = codes(C.fogBlade, C.wing);
const KIDS = codes(C.lampsies, C.fansies, C.dropsies, C.rocksies);
const BUTLER_NAMES = [C.lampsies, C.fansies, C.dropsies];
const PRANK = codes(...KIDS, C.place, C.pranks, C.pandemonium, C.meow, C.dodo, C.bowWow, C.butler, C.rocket, C.weather);
const SAILORS = codes(C.whitebeard, C.redbeard, C.bluebeard, C.goldenhair, C.blackeyes);
const SHIPS = codes(C.moerk, C.brann, C.lys, C.jord);
const PLUNDER = codes(...SAILORS, ...SHIPS, C.blackbeard, C.shipyarrrd, C.plunderToken);
const GOLD_LAND = codes(C.conquistador, C.huaquero);
const BOSSES = codes(C.gryphon, C.photonLord, C.bardiche, C.baronne, C.savage, C.eldlich, C.butler, C.dpe, C.blackbeard,
  ...SHIPS, C.mirrorjade, C.sp, C.zeus, C.typhon, C.bagooska, C.dingirsu, C.nightmare, C.fenrir, C.arcRebellion);
const FUSION_SOURCES = codes(C.superPoly, C.pandemonium, C.albaz, C.brandedFusion, C.albion, C.lubellion, C.fusionDestiny);
const NON_MATERIAL = codes(C.sp, C.droplet, C.dpe, C.bardiche, C.sarcophagus, C.imsety, C.hapi, C.eldlich, C.evenly,
  C.tcboo, C.rivalry, C.econ, C.blackbeard, C.cherubini, C.pranks, C.bowWow, C.butler);
const HAND_TRAPS = codes(...GENERIC_HANDTRAPS, C.dogwood, C.retaliatingC);
const BYSTIALS = codes(C.magnamhut, C.druiswurm, C.baldrake);
// Printed identities verified in the same card database.
const YUBEL = codes(78371393, 4779091, 31764700, 90829280, 80453041, 47172959);
const YUBEL_CONTACT_DAMAGE = codes(78371393, 4779091, 31764700, 47172959);
const MIKANKO = codes(6327734, 18377261, 54862960, 57566760, 75771170, 81260679);
const NIGHTMARE_PAIN = 65261141;
// Blue-Eyes protection relevant to the stalled Prank-Kids matchup.
const BLUE_EYES_CHAOS = codes(20654247, 55410871);
const BLUE_EYES_JET = 30576089;
const names = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));
const nameOf = (code: number) => names.has(code) ? `${names.get(code)} (${code})` : String(code);
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => desc >>> 4 === code ? desc & 15 : -1;
const choiceDesc = (o: Choice) => o.descriptionId ?? o.card?.description ?? 0;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const field = (c: Card) => c.location === MZ || c.location === SZ;
const attack = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const level = (c: Card) => c.level || PRINTED[c.code]?.[1] || 0;
const attribute = (c: Card) => c.attribute || PRINTED[c.code]?.[2] || 0;
const race = (c: Card) => c.race || PRINTED[c.code]?.[3] || 0;
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const linkRating = (c: Card) => type(c) & LINK ? c.link || PRINTED[c.code]?.[1] || 1 : 0;
const darkXyz = (c: Card) => attribute(c) === DARK && !!(type(c) & XYZ);
const monster = (c: Card) => !!(type(c) & MONSTER);
const boss = (c: GuardrailCard) => BOSSES.has(c.code) && !disabled(c);
const token = (c: Card) => !!(type(c) & TOKEN);
const adventurer = (c: Card) => c.code === C.adventurerToken || c.code === C.adventurerTokenAlt;
const slot = (a: PublicTarget, b: PublicTarget) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const includes = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function details(c: Card): Card {
  const data = PRINTED[c.code];
  return { ...c, type: type(c), level: c.level ?? data?.[1], attribute: attribute(c), race: race(c),
    attack: c.attack ?? c.baseAttack ?? data?.[4], defense: c.defense ?? data?.[5] };
}
const candidate = (code: number, location: number): Card => details({ code, location, controller: 0, sequence: 0 });
const usedKey = (code: number, location: number, index: number) => `${code}:${location}:${index}`;
const plunderLockEffect = (code: number, loc: number) =>
  code === C.whitebeard && loc === GY || code === C.goldenhair && loc === GY || code === C.blackeyes && loc === HAND;

function variantOf(deck: BraveDeck) {
  if (deck.extra.includes(C.blackbeard)) return 'plunder';
  if (deck.extra.includes(C.meow)) return 'prankkids';
  if (deck.main.includes(C.eldlich)) return 'eldlich_horus';
  if (deck.extra.includes(C.bardiche)) return 'pk_horus';
  return 'brave';
}

class Memory {
  turn = -1;
  cursor = 0;
  private phase = -1;
  private cancelledExtraBoard?: string;
  readonly cancelledExtraSummons = new Set<number>();
  hint = 0;
  hintCard = 0;
  hintDescription = 0;
  chain: Chain[] = [];
  solving = 0;
  intent?: Intent;
  lastAttacker?: Card;
  lastEnemySpecial?: number;
  lastSummoned?: Card;
  numberOneSummonSequence?: number;
  normalSlots = new Map<number, number>();
  specialSlots = new Map<number, number>();
  used = new Set<string>();
  revived = new Set<number>();
  selected: Card[] = [];
  summons = [0, 0];
  coffinMills = 0;
  waterCommitted = false;
  riteLock = false;
  normalEffectUsed = false;
  normalCommitted = false;
  plunderOnly = false;
  fiendExtraOnly = false;
  darkOnly = false;
  zombieOnly = false;
  prankOnly = false;
  fusionExtraOnly = false;
  heroOnly = false;
  summonLocked = false;
  drawTaxes = new Map<number, number>();
  taxedSummons = 0;
  private summonOrigins = new Map<number, number>();
  private pendingDraws: number[] = [];
  private setBackrow = new Set<string>();
  impermColumns = new Set<number>();
  arcAttacker?: Card;
  searchLocked = false;
  extraSummoned = false;
  nonFusionExtraSummoned = false;
  private fusionExtraCommitted = false;
  private brandedFusionOathLinks = new Set<number>();
  private pendingBatchOrigins = new Set<number>();
  private pendingNormalOrigin?: number;
  ipLinkTarget = 0;
  ipLinkMaterials?: { target: number; chosen: Card[] };
  baronneSpent = false;
  spDirectLock = false;
  declaredAttribute = 0;
  fusionTarget = 0;
  decisions = 0;
  trace: Trace[] = [];

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor) throw new Error('BravePilot: expected cumulative native history');
    const batch = history.slice(this.cursor);
    const before = state.turn - batch.filter(m => m.opcode === 40).length;
    if (before !== this.turn) this.resetTurn(before);
    if (this.phase !== state.phase ||
        this.cancelledExtraSummons.size && this.cancelledExtraBoard !== this.extraSummonBoard(state))
      this.clearCancelledExtraSummons();
    this.phase = state.phase;
    this.hint = this.hintCard = this.hintDescription = 0;
    for (const msg of batch) {
      // MSG_SPSUMMONING is nine bytes in the local core. The shared parser expects ten.
      const native = msg.opcode === 62 && msg.raw.length === 18 ? { ...msg, raw: msg.raw + '00' } : msg;
      const bytes = Uint8Array.from(msg.raw.match(/../g) ?? [], x => Number.parseInt(x, 16));
      const data = new DataView(bytes.buffer);
      // Completed summons and attack declarations confirm progress even if the visible board ends up unchanged.
      if ([61, 63, 65, 110].includes(msg.opcode) && bytes.length === (msg.opcode === 110 ? 9 : 1))
        this.clearCancelledExtraSummons();
      if ([61, 63, 65].includes(msg.opcode) && bytes.length === 1) {
        this.ipLinkMaterials = undefined;
        this.ipLinkTarget = 0;
      }
      if (msg.opcode === 2 && bytes.length === 7) {
        const payload = data.getUint32(3, true);
        if (bytes[2] === 0) {
          if (bytes[1] === 3) this.hint = payload;
          if (bytes[1] === 10) this.hintCard = artworkCode(payload);
          if (bytes[1] === 2) this.hintDescription = artworkDescription(payload);
        }
        if (bytes[1] === 11 && this.solving) {
          const link = this.chain.find(c => c.chainIndex === this.solving);
          if (link && !link.negated && link.code === C.imperm) {
            const viewer = bytes[2];
            for (let i = 0; i < 5; i++) {
              if (payload & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
              if (payload & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
            }
          }
        }
      }
      if (msg.opcode === 41) this.numberOneSummonSequence = undefined;
      if (msg.opcode === 40) this.hint = this.hintCard = this.hintDescription = 0;
      if (msg.opcode === 75 && bytes[1]) {
        const failed = this.chain.find(c => c.chainIndex === bytes[1]);
        if (failed?.controller === 0 && failed.code === C.rite) this.riteLock = false;
        if (failed?.controller === 0 && failed.code === C.brandedFusion && this.brandedFusionOathLinks.delete(bytes[1]))
          this.fusionExtraOnly = this.fusionExtraCommitted || this.brandedFusionOathLinks.size > 0;
      }
      if (msg.opcode === 53 && bytes.length >= 10 && bytes[6] === SZ && bytes[8] & 0xa)
        this.setBackrow.add(`${bytes[5]}:${bytes[7]}`);
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4 && !this.solving) {
        const link = this.chain.at(-1);
        if (link && !link.resolved) for (let i = 2; i < bytes.length; i += 4)
          (link.targets ??= []).push({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      }
      if (msg.opcode === 110 && bytes.length === 9 && bytes[1] === 0) {
        const attacker = state.cards.find(c => c.controller === 0 && c.location === bytes[2] && c.sequence === bytes[3]);
        if (attacker) this.lastAttacker = details(attacker);
      }
      if (msg.opcode === 61 && this.pendingNormalOrigin !== undefined) {
        this.taxedSummons += this.drawCost(this.pendingNormalOrigin, false);
        this.pendingNormalOrigin = undefined;
      }
      if (msg.opcode === 63) {
        this.taxedSummons += this.batchDrawCost(this.pendingBatchOrigins, true);
        this.pendingBatchOrigins.clear();
        this.pendingDraws = [];
      }
      if (msg.opcode === 50 && bytes.length >= 17) {
        const prevSlot = bytes[7], nextSlot = bytes[11];
        const fromField = bytes[5] === 0 && bytes[6] === MZ;
        const toField = bytes[9] === 0 && bytes[10] === MZ;
        if (toField && !fromField) this.summonOrigins.set(nextSlot, bytes[6]);
        if (fromField && this.arcAttacker?.sequence === prevSlot)
          this.arcAttacker = { ...this.arcAttacker, sequence: toField ? nextSlot : -1 };
        if (bytes[6] === SZ) this.setBackrow.delete(`${bytes[5]}:${prevSlot}`);
        if (bytes[10] === SZ && bytes[12] & 0xa) this.setBackrow.add(`${bytes[9]}:${nextSlot}`);
        for (const origins of [this.normalSlots, this.specialSlots]) {
          const code = fromField ? origins.get(prevSlot) : undefined;
          if (fromField) origins.delete(prevSlot);
          if (toField) {
            origins.delete(nextSlot);
            if (code !== undefined) origins.set(nextSlot, code);
          }
        }
        if (fromField && artworkCode(data.getUint32(1, true) & 0x7fffffff) === C.baronne && !toField)
          this.baronneSpent = false;
      }
      if ([54, 60, 62].includes(msg.opcode) && bytes.length >= 9 && bytes[6] === MZ && bytes[5] <= 1) {
        const code = artworkCode(data.getUint32(1, true) & 0x7fffffff);
        if (msg.opcode === 60) this.summons[bytes[5]]++;
        if (bytes[5] === 0) {
          if (msg.opcode === 60 || msg.opcode === 54) this.normalCommitted = true;
          this.normalSlots.delete(bytes[7]);
          this.specialSlots.delete(bytes[7]);
          (msg.opcode === 62 ? this.specialSlots : this.normalSlots).set(bytes[7], code);
          this.lastSummoned = { ...candidate(code, MZ), sequence: bytes[7] };
          if (msg.opcode === 60) {
            this.pendingNormalOrigin = this.summonOrigins.get(bytes[7]) ?? HAND;
          }
          if (msg.opcode === 62) {
            const source = this.summonOrigins.get(bytes[7]) ??
              (this.intent?.card.code === code ? this.intent.card.location : 0);
            this.pendingBatchOrigins.add(source);
            const printedType = PRINTED[code]?.[0] ?? state.cards.find(c => c.code === code && c.controller === 0)?.type ?? 0;
            if ((source === EXTRA || source === 0 && (printedType & EXTRA_TYPES) !== 0) &&
                (printedType & EXTRA_TYPES) !== 0 && !(printedType & FUSION))
              this.nonFusionExtraSummoned = true;
          }
          this.summonOrigins.delete(bytes[7]);
          if (msg.opcode === 62 && code === C.numberOne) this.numberOneSummonSequence = bytes[7];
        }
      }
      for (const event of parseNativeMessages([native])) this.observeEvent(event);
    }
    this.setBackrow = new Set(state.cards.filter(c => c.location === SZ && !face(c))
      .map(c => `${c.controller}:${c.sequence}`));
    if (state.prompt && state.prompt.opcode !== 26 &&
        !(state.prompt.opcode === 15 && (state.prompt.code === C.ip ||
          this.solving && this.chain.find(c => c.chainIndex === this.solving)?.code === C.ip))) {
      this.ipLinkMaterials = undefined;
      this.ipLinkTarget = 0;
    }
    this.cursor = history.length;
  }

  cancelExtraSummon(state: State, code: number) {
    if (this.intent?.kind !== 'extra' || this.intent.card.code !== code) return;
    this.cancelledExtraSummons.add(code);
    this.cancelledExtraBoard = this.extraSummonBoard(state);
    this.intent = undefined;
  }

  private extraSummonBoard(state: State) {
    const cards = state.cards.filter(c => field(c) || [HAND, GY, BANISHED].some(loc => loc === c.location))
      .map(c => JSON.stringify([c.controller, c.location, c.location === HAND ? 0 : c.sequence, c.code,
        c.position, c.type, c.level, c.attack, c.defense, c.status, c.disabled, c.overlays])).sort();
    return JSON.stringify([state.lp, cards]);
  }

  private clearCancelledExtraSummons() {
    this.cancelledExtraSummons.clear();
    this.cancelledExtraBoard = undefined;
  }

  normalOrigin(c: Card) {
    return this.normalSlots.get(c.sequence) === c.code ||
      this.intent?.kind === 'normal' && this.intent.card.code === c.code && this.specialSlots.get(c.sequence) !== c.code;
  }

  usedEffect(code: number, location: number, index: number) {
    return this.used.has(usedKey(code, location, index)) || this.used.has(usedKey(code, location, -1));
  }

  private observeEvent(event: ParsedNativeEvent) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        if (this.brandedFusionOathLinks.size > 0) this.fusionExtraCommitted = true;
        this.brandedFusionOathLinks.clear();
        this.fusionExtraOnly = this.fusionExtraCommitted;
        this.chain = [];
        this.solving = 0;
        this.intent = undefined;
        this.selected = [];
        break;
      case 'chaining': {
        this.clearCancelledExtraSummons();
        const setImperm = event.code === C.imperm && event.location === SZ && event.sequence < 5 &&
          this.setBackrow.delete(`${event.controller}:${event.sequence}`);
        const link = { ...event, setImperm };
        this.chain.push(link);
        if (event.controller !== 0) break;
        const { code, location } = event;
        const index = effectIndex(code, event.desc);
        this.used.add(usedKey(code, location, index));
        if (code === C.numberOne && event.sequence === this.numberOneSummonSequence && index === 1)
          this.numberOneSummonSequence = undefined;
        if (code === C.rite) { this.riteLock = true; this.waterCommitted = false; }
        if (code === C.waterEnchantress && index === 1) this.waterCommitted = true;
        if (location === MZ && this.normalOrigin({ ...candidate(code, MZ), sequence: event.sequence })) this.normalEffectUsed = true;
        if (code === C.sarcophagus && this.intent?.kind === 'effect' && this.intent.card.code === code &&
            this.intent.card.location === SZ && face(this.intent.card) && index !== 1) this.coffinMills++;
        if (code === C.baronne && index === 1) this.baronneSpent = true;
        // The core starts the Branded Fusion turn restriction at activation.
        if (code === C.brandedFusion) {
          this.brandedFusionOathLinks.add(event.chainIndex);
          this.fusionExtraOnly = true;
        }
        break;
      }
      case 'chain_solving': this.solving = event.chainIndex; break;
      case 'chain_negated': {
        const link = this.chain.find(c => c.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          if (link.controller === 0 && link.code === C.waterEnchantress) this.waterCommitted = false;
        }
        break;
      }
      case 'chain_solved': {
        const link = this.chain.find(c => c.chainIndex === (event.chainIndex || this.solving));
        if (link && !link.negated) this.resolve(link);
        if (link && link.controller === 0 && link.code === C.brandedFusion && this.brandedFusionOathLinks.has(link.chainIndex)) {
          this.fusionExtraCommitted = true;
          this.fusionExtraOnly = true;
        }
        if (link) link.resolved = true;
        this.solving = 0;
        break;
      }
      case 'sp_summoning':
        if (event.controller !== 0 && event.controller !== 1) break;
        this.summons[event.controller]++;
        if (event.controller === 1) { this.lastEnemySpecial = event.code; break; }
        if (this.intent?.kind === 'extra' && this.intent.card.code === event.code) {
          this.extraSummoned = true;
          if (event.code === C.typhon) this.summonLocked = true;
          this.intent = undefined;
        }
        if (this.intent?.kind === 'special' && this.intent.card.code === event.code && HORUS_BODIES.has(event.code))
          this.revived.add(event.code);
        break;
    }
  }

  drawCost(location: number, special = true) {
    if (this.searchLocked) return 0;
    const tax = location === HAND ? DRAW_HAND_TRAPS.purulia :
      special && (location === DECK || location === EXTRA) ? C.fuwalos :
      special && (location === GY || location === BANISHED) ? DRAW_HAND_TRAPS.nyalus : 0;
    return (special ? this.drawTaxes.get(C.maxx) ?? 0 : 0) + (this.drawTaxes.get(tax) ?? 0);
  }

  batchDrawCost(origins: ReadonlySet<number>, special = true) {
    if (this.searchLocked || !origins.size) return 0;
    return (special ? this.drawTaxes.get(C.maxx) ?? 0 : 0) +
      (origins.has(HAND) ? this.drawTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0 : 0) +
      (special && (origins.has(DECK) || origins.has(EXTRA)) ? this.drawTaxes.get(C.fuwalos) ?? 0 : 0) +
      (special && (origins.has(GY) || origins.has(BANISHED)) ? this.drawTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
  }

  private resolve(link: Chain) {
    const { code, controller, location } = link;
    if (code === 94145021) this.searchLocked = true; // 抽牌与检索均受锁鸟影响
    if (controller === 1) {
      if (isDrawTax(code)) this.drawTaxes.set(code, (this.drawTaxes.get(code) ?? 0) + 1);
      return;
    }
    if (code === C.arcRebellion) this.arcAttacker = { ...candidate(code, MZ), sequence: link.sequence };
    if (code === C.sp && effectIndex(code, link.desc) === 0) this.spDirectLock = true;
    if (plunderLockEffect(code, location)) this.plunderOnly = true;
    if (code === C.fiend) this.fiendExtraOnly = true;
    if (code === C.breakSword && effectIndex(code, link.desc) === 1) this.darkOnly = true;
    if (code === C.scarlet && location !== GY) this.zombieOnly = true;
    if (code === C.pandemonium) this.prankOnly = true;
    if (code === C.fusionDestiny) this.heroOnly = true;
    if (code === C.lubellion || code === C.brandedFusion) {
      this.fusionExtraCommitted = true;
      this.fusionExtraOnly = true;
    }
    if (FUSION_SOURCES.has(code) || code === C.verte) this.extraSummoned = true;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.clearCancelledExtraSummons();
    this.chain = [];
    this.solving = 0;
    this.intent = undefined;
    this.lastAttacker = this.lastSummoned = undefined;
    this.numberOneSummonSequence = undefined;
    this.spDirectLock = false;
    this.nonFusionExtraSummoned = this.fusionExtraCommitted = false;
    this.brandedFusionOathLinks.clear();
    this.pendingBatchOrigins.clear();
    this.pendingNormalOrigin = undefined;
    this.ipLinkTarget = 0;
    this.ipLinkMaterials = undefined;
    this.lastEnemySpecial = undefined;
    this.used.clear();
    this.revived.clear();
    this.selected = [];
    this.summons = [0, 0];
    this.coffinMills = this.declaredAttribute = this.fusionTarget = 0;
    this.waterCommitted = this.riteLock = this.normalEffectUsed = false;
    this.normalCommitted = false;
    this.plunderOnly = this.fiendExtraOnly = this.darkOnly = this.zombieOnly = false;
    this.prankOnly = this.fusionExtraOnly = this.heroOnly = this.summonLocked = false;
    this.searchLocked = this.extraSummoned = false;
    this.drawTaxes.clear();
    this.impermColumns.clear();
    this.arcAttacker = undefined;
    this.taxedSummons = 0;
    this.summonOrigins.clear();
    this.pendingDraws = [];
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly gy: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly frame: UtilityFrame;
  private readonly ours: boolean;
  private readonly battle: boolean;
  private readonly main: boolean;
  private readonly variant: ReturnType<typeof variantOf>;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly m: Memory, deck: BraveDeck) {
    this.cards = state.cards.map(details);
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.backrow = zone(SZ);
    this.gy = zone(GY);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGy = zone(GY, 1);
    this.library = this.remaining(zone(DECK), deck.main, DECK);
    this.extra = this.remaining(zone(EXTRA), deck.extra, EXTRA);
    this.ours = state.turnPlayer === 0;
    this.battle = state.phase >= 8 && state.phase <= 0x80;
    this.main = state.phase === MP1 || state.phase === 0x100;
    this.variant = variantOf(deck);
    const chains: PublicEffect[] = m.chain.filter(c => !c.resolved && !c.negated).map(c => ({
      card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
      description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
      targets: c.targets,
      disabled: this.cards.some(x => x.controller === c.controller && x.code === c.code &&
        x.location === c.location && x.sequence === c.sequence && disabled(x)),
    }));
    this.frame = { cards: this.cards, chains, used: m.used, turn: state.turn,
      turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(visible: Card[], list: readonly number[], location: number) {
    const count = this.state.counts?.[0]?.[String(location)];
    if (count === 0 || visible.length && (count === undefined || count === visible.length)) return visible;
    const copies = new Map<number, number>();
    for (const c of this.cards) {
      if (c.controller === 0 && c.location !== location && !!(type(c) & EXTRA_TYPES) === (location === EXTRA))
        copies.set(c.code, (copies.get(c.code) ?? 0) + 1);
      for (const code of c.overlays ?? [])
        if (!!(PRINTED[code]?.[0] & EXTRA_TYPES) === (location === EXTRA))
          copies.set(code, (copies.get(code) ?? 0) + 1);
    }
    const estimate = list.filter(code => {
      const remaining = copies.get(code) ?? 0;
      copies.set(code, remaining - 1);
      return remaining <= 0;
    }).map(code => candidate(code, location));
    return estimate.length ? estimate : visible;
  }

  private detail(c: Card) { return details(publicSelectionDetails(c, this.cards)); }
  private live(code: number) { return [...this.board, ...this.backrow].some(c => c.code === code && face(c) && !disabled(c)); }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private spellRoom() { return this.backrow.filter(c => c.sequence < 5).length < 5; }
  private tokenUp() { return this.board.some(c => adventurer(c) && face(c)); }
  private canSearch() { return !this.m.searchLocked; }
  private taxed(source: number, payoff = false) {
    const cost = this.m.drawCost(source);
    if (!cost || !this.ours) return false;
    const endboard = this.board.some(c => face(c) && !disabled(c) && boss(c)) ||
      this.butlerReady() && includes(this.backrow, C.pandemonium);
    return payoff ? endboard && (this.state.turn === 1 || !this.foes.length) || this.m.taxedSummons + cost > 3 :
      endboard || this.m.taxedSummons + cost > (this.state.turn === 1 || !this.foes.length ? 1 : 2);
  }

  private kidExtension(code: number) {
    return this.room() && [...this.library, ...this.hand].some(c => KIDS.has(c.code) &&
      c.code !== code && this.specialAllowed(c) && !this.taxed(c.location));
  }
  private coffin() { return this.live(C.sarcophagus) || this.live(C.walls); }
  private lastEnemy() {
    const last = this.frame.chains.at(-1);
    return last?.owner === 1 && !last.disabled ? last : undefined;
  }
  private context() { return { cards: this.cards, chains: this.frame.chains }; }
  private removal(c: Card, mode: RemovalMode, targeted = false) {
    if (this.variant === 'prankkids' && face(c) && !disabled(c) && BLUE_EYES_CHAOS.has(c.code) &&
        (targeted || mode === 'destroy')) return 0;
    if (this.variant === 'prankkids' && mode === 'destroy' && this.foes.some(x =>
      x.code === BLUE_EYES_JET && !slot(x, c) && face(x) && !disabled(x))) return 0;
    return publicFieldRemovalValue(c, undefined, { ...this.context(), mode, targeted, proactive: this.ours });
  }
  private bestRemoval(mode: RemovalMode, pool: readonly Card[] = this.enemies(), targeted = false) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private zeusWipe(c: Card) {
    const threats = this.enemies().filter(x => this.removal(x, 'send') > 0);
    if (!threats.length) return BLOCK;
    const gain = threats.reduce((sum, x) => sum + zeusThreat(x, this.removal(x, 'send')), 0);
    const lost = [...this.board, ...this.backrow].filter(x => !slot(x, c)).reduce((sum, x) => {
      const resolving = this.frame.chains.some(link => link.owner === 0 && link.card === x.code &&
        link.location === x.location && link.sequence === x.sequence);
      return sum + (resolving && x.location === SZ && !(type(x) & (0x20000 | 0x40000 | 0x80000 | 0x1000000))
        ? 0 : this.retain(x) / 5);
    }, 0);
    const interruption = Math.max(...threats.map(x => publicRemovalInterruptionValue(x, { ...this.context(), mode: 'send' })));
    const opensLethal = !this.m.spDirectLock && this.ours && this.state.phase === MP1 && this.state.turn > 1 && this.foes.length > 0 &&
      this.foes.every(x => threats.includes(x)) && face(c) && !!((c.position ?? 0) & ATTACK) &&
      attack(c) >= this.state.lp[1];
    return opensLethal || gain >= 80 && gain > lost + 30 || interruption >= 100 && gain + interruption > lost + 30 ? 288 : BLOCK;
  }

  private liveQuickBanish(pool: readonly Card[]) {
    if (this.ours || this.state.phase === END || this.battle) return this.bestRemoval('banish', pool, true) > 0;
    return pool.some(c => publicRemovalWindowValue(c, this.m.used, { ...this.context(), mode: 'banish', targeted: true }) >= 55);
  }
  private specialAllowed(c: Card) {
    return !this.m.summonLocked &&
      (!this.m.plunderOnly || PLUNDER.has(c.code)) &&
      (!this.m.prankOnly || PRANK.has(c.code) || c.code === C.prankToken) &&
      (!this.m.darkOnly || attribute(c) === DARK) &&
      (!this.m.zombieOnly || race(c) === ZOMBIE) &&
      (!this.m.heroOnly || c.code === C.dpe || c.code === C.dasher || c.code === C.celestial) &&
      (c.location !== EXTRA || (!this.m.fiendExtraOnly || race(c) === FIEND) &&
        (!this.m.fusionExtraOnly || !!(type(c) & FUSION)));
  }
  private canRite() {
    return this.ours && this.main && !this.tokenUp() && !this.m.normalEffectUsed &&
      !this.m.riteLock && this.room() && this.specialAllowed(candidate(C.adventurerToken, MZ));
  }
  private riteAccess() {
    if (!this.canRite()) return false;
    return includes(this.hand, C.rite) || this.canSearch() &&
      (includes(this.library, C.rite) || includes(this.gy, C.rite)) &&
      ([...this.hand, ...this.gy].some(c => c.code === C.waterEnchantress && !this.m.usedEffect(c.code, c.location, 1)) ||
        this.live(C.journey) && includes(this.library, C.waterEnchantress) || this.m.waterCommitted);
  }
  private girlSearchAvailable() { return includes(this.library, C.rite) || includes(this.gy, C.rite); }
  private holdPlunderLock() { return this.riteAccess() || !this.m.fiendExtraOnly && this.usefulOffArchetype(); }
  private usefulOffArchetype() {
    return this.state.turn > 1 && this.foes.length > 1 && includes(this.extra, C.scarlight) &&
      this.board.some(c => type(c) & TUNER) && this.board.some(c => !(type(c) & TUNER) && level(c) === 4);
  }
  private retain(c: Card) {
    if (c.location === MZ && boss(c)) return disabled(c) ? 132 : 305;
    if (adventurer(c)) return this.live(C.gryphon) || this.live(C.dracoback) ? 255 : 128;
    if (token(c)) return 8;
    if (c.code === C.rite) return this.tokenUp() ? 32 : 240;
    if (c.code === C.waterEnchantress) return this.tokenUp() || includes(this.hand, C.rite) ? 100 : 227;
    if (c.code === C.gryphon) return this.tokenUp() || this.riteAccess() ? 230 : 111;
    if (c.code === C.dracoback) return c.location === SZ && this.tokenUp() ? 195 : 50;
    if (c.code === C.journey) return this.live(C.journey) && c.location === HAND ? 53 : 181;
    if (c.code === C.imsety && c.location === HAND && !this.coffin()) return 222;
    if (c.code === C.sarcophagus || c.code === C.walls) return this.coffin() && c.location === HAND ? 54 : 214;
    if (c.code === C.fogBlade || c.code === C.scarlet || HAND_TRAPS.has(c.code)) return 155;
    if (KIDS.has(c.code)) return 148 + (this.live(C.bowWow) && [C.lampsies, C.fansies, C.dropsies].some(x => x === c.code) ? 30 : 0);
    if (SAILORS.has(c.code)) return c.code === C.whitebeard ? 159 : 132;
    if (PK.has(c.code)) return c.code === C.scales ? 176 : 125;
    return 102 + attack(c) / 100;
  }
  private fodder(c: Card) {
    const duplicates = c.location === HAND ? this.hand.filter(x => x.code === c.code).length > 1 : false;
    let value = 110 - this.retain(c) + (duplicates ? 55 : 0);
    if (c.location === HAND || field(c) || c.location & OVERLAY) {
      if (c.code === C.dracoback && c.location === HAND && this.tokenUp()) value += 230;
      if (c.code === C.waterEnchantress && !this.tokenUp() && this.girlSearchAvailable()) value += 90;
      if (HORUS_BODIES.has(c.code) && this.coffin() && !includes(this.gy, c.code)) value += 155;
      if (PK.has(c.code) && !this.m.usedEffect(c.code, GY, 1)) value += 110;
      if (PK_TRAPS.has(c.code) && this.gy.some(x => PK.has(x.code))) value += 62;
      if (c.code === C.eldlich && c.location === HAND && !includes(this.gy, C.eldlich) && this.backrow.length) value += 100;
      if (GOLD_LAND.has(c.code) || c.code === C.scarlet) value += 115;
      if (c.code === C.dasher || c.code === C.celestial && includes(this.gy, C.dasher)) value += 110;
      if (c.code === C.whitebeard && !this.holdPlunderLock() && !this.m.usedEffect(c.code, GY, 1)) value += 160;
      if (c.code === C.bluebeard || c.code === C.goldenhair && !this.holdPlunderLock()) value += 78;
      if (c.code === C.blackeyes && this.backrow.some(x => SAILORS.has(x.code))) value += 140;
    }
    return value;
  }
  private horusContext() {
    return { graveAvailable: true, drawLocked: this.m.searchLocked, allowExtend: !this.taxed(GY),
      reserveEmptyField: this.reserveEvenly(), ownValue: (c: { code: number }) => this.retain(candidate(c.code, HAND)) };
  }
  private reserveEvenly() {
    return this.ours && this.state.turn > 1 && includes(this.hand, C.evenly) && this.enemies().length >= 3 &&
      this.board.length + this.backrow.length === 0 && this.state.phase === MP1;
  }
  private goldUp() { return this.board.some(c => c.code === C.eldlich && face(c)); }
  private gustavLethal() {
    return this.state.lp[1] <= 2000 &&
      !this.cards.some(c => face(c) && !disabled(c) &&
        (c.code === C.typhon && c.location === MZ || c.code === C.skillDrain && c.location === SZ));
  }
  private typhonMaterial(c: Card) {
    return c.controller === 0 && c.location === MZ && face(c) && !token(c) && !boss(c) &&
      (!adventurer(c) || !this.live(C.gryphon)) ?
      270 + ((type(c) & XYZ) ? (c.overlays?.length ?? 0) * 25 : 0) - this.retain(c) / 5 : BLOCK;
  }
  private kidAvailable(code: number) {
    return [...this.library, ...this.hand].some(c => KIDS.has(c.code) && c.code !== code && this.specialAllowed(c));
  }
  private butlerReady() {
    const materials = [...this.hand, ...this.board];
    return includes(this.extra, C.butler) && BUTLER_NAMES.every(code => includes(materials, code));
  }
  private hasPandemonium() { return includes([...this.hand, ...this.backrow], C.pandemonium); }
  private bowCanSupplyButler() {
    if (!includes(this.backrow, C.pandemonium) || !includes(this.extra, C.butler)) return false;
    const available = [...this.hand, ...this.board];
    const missing = BUTLER_NAMES.filter(code => !includes(available, code));
    return missing.length <= 2 && missing.every(code => includes(this.gy, code));
  }
  private weatherFallback() {
    if (!includes(this.extra, C.weather) || !this.specialAllowed(candidate(C.weather, EXTRA)) || this.live(C.weather)) return false;
    const materials = [...this.hand, ...this.board.filter(face)].filter(c => KIDS.has(c.code));
    return materials.length >= 2 && new Set([...materials, ...this.kidsInGrave()].map(c => c.code)).size >= 2;
  }
  private prankDiscardValue(c: Card) {
    const count = this.hand.filter(x => x.code === c.code).length;
    if (count > 1) return this.fodder(c);
    if (c.code === C.place && !this.live(C.place) && !this.m.normalCommitted &&
        !this.hand.some(x => KIDS.has(x.code)) && this.library.some(x => KIDS.has(x.code))) return -280;
    if (c.code === C.pandemonium && !includes(this.backrow, c.code) && includes(this.extra, C.butler)) return -290;
    if (c.code === C.fusionDestiny && !this.live(C.dpe) && includes(this.extra, C.dpe) &&
        !this.hand.some(x => KIDS.has(x.code) || x.code === C.place)) return -245;
    if (KIDS.has(c.code) && !this.hand.some(x => !slot(x, c) && KIDS.has(x.code)) && !this.m.normalCommitted) return -250;
    return this.fodder(c);
  }
  private kidsInGrave() { return this.gy.filter(c => KIDS.has(c.code)); }
  private recoverPranksBeforeBowWow() {
    return this.live(C.dodo) && !this.m.usedEffect(C.dodo, MZ, 1) &&
      includes(this.extra, C.bowWow) && includes(this.gy, C.pranks) && this.kidsInGrave().length >= 1 &&
      !includes([...this.hand, ...this.backrow], C.pranks) &&
      !includes(this.board, C.prankToken) && !this.butlerReady() &&
      !BUTLER_NAMES.some(code => includes(this.hand, code)) &&
      includes([...this.hand, ...this.backrow], C.pandemonium);
  }
  private butlerSweep() {
    const targets = this.foes.filter(x => this.removal(x, 'destroy') > 0);
    if (!targets.length) return false;
    const enemy = this.lastEnemy();
    const attackThreat = Math.max(0, ...targets.filter(x => (x.position ?? 0) & ATTACK).map(attack));
    const ownPower = Math.max(0, ...this.board.filter(x => face(x) && x.code !== C.butler).map(attack));
    const meow = [...this.gy, ...this.board].some(x => x.code === C.meow && (x.location === GY || face(x)));
    if (!this.ours && this.battle && attackThreat >= Math.max(1700, ownPower)) return true;
    if (targets.length >= 2 || this.bestRemoval('destroy', targets) >= 85) return true;
    if (this.ours) return this.state.phase === MP1 && attackThreat >= 2500 && attackThreat >= ownPower;
    return enemy?.location === MZ && targets.some(x => x.code === enemy.card &&
      x.sequence === enemy.sequence && attack(x) >= 2400) && meow;
  }
  private accesscodePower(c: Card) {
    return Math.max(attack(c), (PRINTED[C.accesscode]?.[4] ?? 2300) +
      Math.max(0, ...this.board.filter(x => face(x) && !boss(x) && x.code !== C.accesscode).map(linkRating)) * 1000);
  }
  private plunderCycleCost(c: Card) {
    const interaction = HAND_TRAPS.has(c.code) || c.code === C.droplet || c.code === C.called;
    if (c.code === C.fuwalos && (this.board.length || this.backrow.length) && this.hand.some(x =>
      x.code === C.droplet || x.code === C.imperm || x.code === C.veiler || x.code === C.ash)) return this.fodder(c) + 85;
    if (interaction && this.hand.filter(x => x.code === c.code).length === 1) return this.fodder(c) - 85;
    if (c.code === C.redbeard && this.spellRoom() && !this.m.usedEffect(c.code, GY, 1) &&
        this.board.some(x => SHIPS.has(x.code) && face(x) && !disabled(x))) return this.fodder(c) + 100;
    const fundedShip = this.board.some(x => face(x) && !disabled(x) && SHIPS.has(x.code));
    if (fundedShip && PLUNDER.has(c.code) && this.hand.filter(x => PLUNDER.has(x.code)).length === 1 &&
        (c.code !== C.whitebeard || this.m.usedEffect(c.code, GY, 1))) return this.fodder(c) - 60;
    return this.fodder(c);
  }
  private plunderAmmo() { return this.hand.filter(c => PLUNDER.has(c.code)); }
  private lethalAttackThreat(c: Card) {
    return !this.ours && this.battle && !!((c.position ?? 0) & ATTACK) && attack(c) >= this.state.lp[0];
  }
  private idleFiend(c: Card, enemy = this.lastEnemy()) {
    return this.variant === 'plunder' && c.code === C.fiend &&
      !(enemy?.card === c.code && enemy.location === c.location && enemy.sequence === c.sequence) &&
      !this.lethalAttackThreat(c);
  }
  private plunderTagBody(c: Card) {
    return this.board.some(x => !slot(x, c) && face(x) && !!(type(x) & 0x20) && !boss(x));
  }
  private holdSoloJordTag(c: Card, ships: readonly Card[]) {
    return ships.length > 0 && ships.every(x => x.code === C.jord) && !this.plunderTagBody(c) &&
      this.plunderAmmo().length > 0 && !this.lastEnemy() && this.state.phase !== END &&
      (this.ours || !this.battle);
  }
  private captainUp() { return this.board.some(c => c.code === C.blackbeard && face(c) && !disabled(c)); }
  private jordCanBridge() {
    return !this.captainUp() && includes(this.extra, C.blackbeard) &&
      this.specialAllowed(candidate(C.blackbeard, EXTRA)) &&
      this.board.some(x => x.code !== C.jord && face(x) && (SAILORS.has(x.code) || x.code === C.plunderToken));
  }
  private arcCanFinish(material?: Card, removed: readonly Card[] = []) {
    if (!this.ours || this.state.turn === 1 || !this.main) return false;
    const power = 3000 + [...this.board, ...this.foes].filter(c => face(c) &&
      !(material && slot(c, material)) && !removed.some(x => slot(c, x)))
      .reduce((sum, c) => sum + Math.max(0, c.baseAttack ?? PRINTED[c.code]?.[4] ?? attack(c)), 0);
    return !this.foes.length ? !this.m.spDirectLock && power >= this.state.lp[1] :
      this.attackTargets().some(c => face(c) && !!((c.position ?? 0) & ATTACK) &&
        !this.reflects(c) && power - attack(c) >= this.state.lp[1]);
  }

  private raiderCanFinish(spare: readonly Card[], selected: readonly Card[] = []) {
    const fours = spare.filter(c => level(c) === 4 && !(type(c) & (XYZ | LINK | TOKEN)));
    return fours.some((a, i) => fours.slice(i + 1).some(b => selected.every(c => slot(c, a) || slot(c, b)) &&
      this.arcCanFinish(undefined, [a, b])));
  }

  private shipTagValue(ship: Card, sailor: Card) {
    const ammo = this.plunderAmmo().length > 0;
    const enemy = this.lastEnemy();
    const danger = this.foes.filter(c => face(c) && !!((c.position ?? 0) & ATTACK))
      .reduce((sum, c) => sum + attack(c), 0);
    if (ship.code === C.lys && (ammo && (this.protectionScore(C.lys, true) > 0 ||
          this.main && this.foes.some(c => face(c) && !disabled(c) && publicNegationTargetValue(c, this.frame) >= 85)) ||
        this.main && this.backrow.some(x => face(x) && PLUNDER.has(x.code) && monster(x) && this.specialAllowed(x)))) return 310;
    if (ship.code === C.moerk && ammo && this.liveQuickBanish(this.foes.filter(c => face(c) && !!(type(c) & 0x20)))) return 320;
    if (ship.code === C.brann && ammo && this.liveQuickBanish(this.foeBackrow)) return 315;
    if (ship.code === C.jord && this.canSearch() && this.gy.some(c => PLUNDER.has(c.code))) return 281;
    const threatened = enemy && (publicEffectClearsBoard(enemy) || publicEffectThreatensFieldTarget(enemy) &&
      enemy.targets?.some(x => slot(x, sailor)));
    return threatened || this.battle && danger >= this.state.lp[0] ? 238 : BLOCK;
  }

  private shipScore(c: Card) {
    if (!this.specialAllowed(c)) return BLOCK;
    const ammo = this.hand.some(x => PLUNDER.has(x.code));
    const negate = this.lastEnemy();
    if (c.code === C.lys) return 185 + (ammo ? 90 : 0) + (negate && monster(candidate(negate.card, negate.location)) ? 14 : 0);
    if (c.code === C.moerk) return 152 + (ammo && this.bestRemoval('banish', this.foes.filter(x => face(x) && !!(type(x) & 0x20)), true) ? 103 : 0);
    if (c.code === C.brann) {
      const target = this.bestRemoval('banish', this.foeBackrow, true);
      return 158 + (ammo && target > 0 ? 105 + target / 2 : 0);
    }
    if (c.code === C.jord) return 216;
    return 80;
  }
  private matchingShips() {
    const attrs = [...this.foes.filter(face), ...this.foeGy.filter(monster)].reduce((mask, c) => mask | attribute(c), 0);
    return this.extra.filter(c => SHIPS.has(c.code) && !!(attribute(c) & attrs) && this.specialAllowed(c));
  }
  private synergyAttribute(attr: number) {
    const available = this.extra.filter(c => SHIPS.has(c.code) && this.specialAllowed(c));
    const score = Math.max(0, ...available.filter(c => attribute(c) === attr).map(c => this.shipScore(c)));
    return score + (attr === LIGHT ? 7 : 0) - (this.matchingShips().some(c => attribute(c) === attr) ? 35 : 0);
  }
  private protectionScore(code: number, monstersOnly = false) {
    const enemy = this.lastEnemy();
    if (!enemy || publicActivationNegationProtected(enemy, this.frame)) return BLOCK;
    if (monstersOnly && enemy.location === SZ && !monster(candidate(enemy.card, SZ))) return BLOCK;
    const visibleSource = this.cards.find(c => c.controller === 1 && c.code === enemy.card && c.location === enemy.location);
    if (monstersOnly && (visibleSource && !monster(visibleSource) || enemy.location === SZ)) return BLOCK;
    if (enemy.card === C.ash || enemy.card === C.veiler || enemy.card === C.imperm ||
        enemy.card === C.nibiru || enemy.card === C.maxx || enemy.card === C.fuwalos)
      return 310 + (code === C.gryphon ? 18 : 0);
    const assessment = assessPublicEffect(enemy, this.frame);
    if (assessment.priority < 55 || this.battle && assessment.priority < 75) return BLOCK;
    return 145 + assessment.priority + (code === C.gryphon ? 12 : 0);
  }

  private handTrap(c: Card) {
    const enemy = this.lastEnemy();
    // Ash is a legal answer to an opposing chain on our turn. The shared
    // phase guard controls deployment windows for hand traps we fire proactively.
    const phaseAllowed = guardHandTrapPhase(c.code, this.ours, this.state.phase, this.state.phase === END);
    const droll = drawHandTrapScore(c, this.frame, { drawLocked: this.m.searchLocked, ownDrawTaxActive: false,
      opponentDrawTaxActive: this.m.drawTaxes.size > 0,
      canContinueWithoutSearch: this.hand.some(x => x.code === C.fusionDestiny) || this.hasPandemonium() && this.butlerReady() ||
        this.coffin() && this.gy.some(x => HORUS_BODIES.has(x.code)) || this.board.filter(x => !boss(x)).length >= 2 });
    if (droll !== undefined && (phaseAllowed || this.ours && c.code === DRAW_HAND_TRAPS.droll)) return droll;
    if (!phaseAllowed && !(this.ours && !!enemy && (c.code === C.ash || c.code === C.imperm || c.code === C.ogre))) return BLOCK;
    if (c.code === C.maxx || c.code === C.fuwalos || c.code === C.dogwood)
      return !this.ours && this.state.phase <= MP1 && (!this.frame.chains.length || !!enemy) ? 181 : BLOCK;
    if (c.code === C.veiler) {
      return enemy?.location === MZ && this.main && this.foes.some(x => x.code === enemy.card && face(x) && !disabled(x)) ? 230 : BLOCK;
    }
    if (c.code === C.retaliatingC) return enemy && publicEffectSpecialSummons(enemy) ? 210 : BLOCK;
    return standardHandTrapScore(c, this.frame, {
      stopDraw: () => this.riteAccess() || this.hand.some(x => KIDS.has(x.code) || PK.has(x.code)),
      protectBoard: this.board.some(boss), preserveLightRoute: false, priorityFieldTargets: BOSSES,
    }) ?? BLOCK;
  }

  private activation(c: Card, desc: number): number {
    const code = c.code, i = effectIndex(code, desc), loc = c.location;
    const enemy = this.lastEnemy();
    if (loc === MZ && (disabled(c) || (this.m.riteLock || this.riteAccess()) && this.m.normalOrigin(c))) return BLOCK;
    if (HAND_TRAPS.has(code)) return this.handTrap(c);
    switch (code) {
      case C.waterEnchantress:
        if (i === 0) return this.tokenUp() && this.room() && this.specialAllowed(c) && !this.taxed(HAND) ? 140 : BLOCK;
        if (i === 2 || loc === MZ) return this.tokenUp() ? 108 : BLOCK;
        return this.canSearch() && this.riteAccess() && !includes(this.hand, C.rite) && this.girlSearchAvailable() ? 370 : BLOCK;
      case C.rite: return this.canRite() ? 365 : BLOCK;
      case C.journey:
        if (loc === HAND || !face(c)) return !this.live(code) && this.spellRoom() ? 351 : BLOCK;
        if (i === 1 || desc === 221) return includes(this.library, C.dracoback) && (this.tokenUp() && this.spellRoom() || this.canSearch()) ? 358 : BLOCK;
        return this.canSearch() && (this.tokenUp() && !this.live(C.gryphon) && !includes(this.hand, C.gryphon) && includes(this.library, C.gryphon) ||
          this.riteAccess() && !includes(this.hand, C.rite) && includes(this.library, C.waterEnchantress)) ? 352 : BLOCK;
      case C.gryphon:
        if (loc === MZ || i === 1) return this.tokenUp() ? this.protectionScore(code) : BLOCK;
        if (!this.room() || !this.specialAllowed(c)) return BLOCK;
        if (this.tokenUp()) return 355;
        // An empty board is also legal. Spend Gryphon early only to absorb a threatening attack.
        return !this.ours && this.main && !this.board.length &&
          this.foes.filter(x => face(x) && !!((x.position ?? 0) & ATTACK)).reduce((n, x) => n + attack(x), 0) >= this.state.lp[0] - 800 ?
          155 : BLOCK;
      case C.dracoback:
        if (loc === GY || loc === HAND || !face(c)) return this.tokenUp() && this.spellRoom() ? 330 : BLOCK;
        return this.tokenUp() && this.bestRemoval('return', this.enemies(), true) > 0 ? 336 : BLOCK;

      case C.sarcophagus: {
        if (loc === SZ && face(c) && i === 1) return 275;
        if (loc === SZ && face(c) && desc === 221 && this.p.opcode === 12 && this.battle)
          return this.bestRemoval('send', this.foes) > 0 ? 287 : BLOCK;
        if (loc === SZ && face(c)) {
          const fresh = this.library.some(x => HORUS_BODIES.has(x.code) && !includes(this.gy, x.code) && !includes(this.board, x.code) && !this.m.revived.has(x.code));
          const bodies = this.board.filter(x => HORUS_BODIES.has(x.code)).length +
          this.gy.filter(x => HORUS_BODIES.has(x.code) && !this.m.revived.has(x.code)).length;
          const cheap = this.hand.some(x => this.fodder(x) >= 70);
          return fresh && this.m.coffinMills < 4 && !this.taxed(GY) && this.hand.length &&
            (bodies < 2 || cheap && bodies < 4 || this.bestRemoval('send') >= 86 && this.hand.length >= 3) ? 279 : BLOCK;
        }
        return horusActivation(c, i, this.frame, this.horusContext()) ?? BLOCK;
      }
      case C.imsety:
        if (loc === HAND) return this.hand.some(x => !slot(x, c)) && includes(this.library, C.sarcophagus) &&
          (!this.coffin() || !this.gy.some(x => HORUS_BODIES.has(x.code))) &&
          (horusActivation(c, i, this.frame, this.horusContext()) ?? BLOCK) > 0 ? 298 : BLOCK;
        return this.bestRemoval('send') > 0 ? 256 : BLOCK;
      case C.hapi: case C.duamutef: case C.qebeh:
        return horusActivation(c, i, this.frame, this.horusContext()) ?? BLOCK;
      case C.walls:
        if (loc === HAND || !face(c)) return !this.live(code) ? 289 : BLOCK;
        return i === 1 ? this.canSearch() ? 230 : BLOCK : this.canSearch() && includes(this.library, C.imsety) &&
          !includes(this.hand, C.imsety) && this.hand.length > 0 ? 296 : BLOCK;

      case C.scales:
        if (loc === GY || i === 1) return this.room() && this.specialAllowed(c) ? 308 : BLOCK;
        return this.hand.length && this.library.some(x => PK.has(x.code) || PK_TRAPS.has(x.code)) ? 259 : BLOCK;
      case C.boots:
        if (loc === GY) return this.canSearch() && this.library.some(x => PK_TRAPS.has(x.code)) ? 278 : BLOCK;
        return this.board.some(x => PK.has(x.code)) && this.room() && this.specialAllowed(c) ? 267 : BLOCK;
      case C.cloak:
        if (loc === GY) return this.canSearch() && this.library.some(x => PK.has(x.code)) ? 283 : BLOCK;
        return this.ours && this.state.turn > 1 && this.foes.length > 0 && this.board.some(x => x.code !== code && attribute(x) === DARK) ? 83 : BLOCK;
      case C.gloves:
        if (loc !== GY) return 180;
        return this.library.some(x => (PK.has(x.code) || PK_TRAPS.has(x.code)) && !includes(this.gy, x.code)) ? 247 : BLOCK;
      case C.bardiche:
        if (i === 0 || desc === 221) return this.bestRemoval('destroy', this.enemies(), true) > 0 ||
          this.board.some(x => x.code === C.breakSword && this.breakSwordRebuild(x)) ? 260 : BLOCK;
        return this.spellRoom() && this.library.some(x => PK.has(x.code)) && this.library.some(x => PK_TRAPS.has(x.code)) ? 325 : BLOCK;
      case C.cherubini:
        return this.library.some(x => level(x) === 3 && [C.cloak, C.boots, C.scales, C.gloves, C.waterEnchantress].some(id => id === x.code)) ? 299 : BLOCK;
      case C.fogBlade:
        if (loc === GY) return this.room() && !this.taxed(GY) && this.gy.some(x => PK.has(x.code) && this.specialAllowed(x)) ? 232 : BLOCK;
        return enemy?.location === MZ && this.foes.some(x => x.code === enemy.card && !disabled(x)) ? 242 : BLOCK;
      case C.wing:
        if (loc === GY) return this.room() && !this.taxed(GY) && this.gy.some(x => PK.has(x.code) && this.specialAllowed(x)) ? 230 : BLOCK;
        return !this.ours && this.battle && this.board.some(x => face(x) && (boss(x) || attack(x) >= 1700)) ? 125 : BLOCK;
      case C.breakSword:
        if (loc === GY || i === 1) return this.room() && !this.taxed(GY) && this.gy.filter(x => PK.has(x.code)).length >= 2 &&
          !(this.riteAccess() && !this.m.riteLock) ? 289 : BLOCK;
        return this.bestRemoval('destroy', this.enemies(), true) > 0 &&
          (this.variant === 'pk_horus' && this.breakSwordRebuild(c) || this.gy.some(x => PK.has(x.code)) || this.fodder(c) > 0 ||
            [...this.board, ...this.backrow].some(x => !slot(x, c) && this.fodder(x) >= 46)) ? 259 : BLOCK;
      case C.raider: return includes(this.extra, C.arcRebellion) && this.specialAllowed(candidate(C.arcRebellion, EXTRA)) ?
        this.arcCanFinish(c) ? 423 : 246 : BLOCK;
      case C.arcRebellion: return this.arcCanFinish(c) ? 425 :
        this.foes.some(face) || this.ours && this.state.turn > 1 && this.board.length >= 2 ? 262 : BLOCK;
      case C.photonLord: return i === 1 ? this.canSearch() ? 158 : BLOCK : this.protectionScore(code, true);
      case C.savage:
        if (i === 1) return c.counters?.[0x4b] === 0 ? BLOCK : this.protectionScore(code);
        return this.gy.some(x => linkRating(x) > 0) && this.spellRoom() ? 330 : BLOCK;
      case C.vampire:
        return !this.taxed(DECK) && this.room() && (this.state.counts?.[0]?.[String(DECK)] ?? this.library.length) > 4 ? 254 : BLOCK;
      case C.zeus:
        if (i === 1) return zeusWipe(c, this.frame.chains, this.zeusWipe(c) > 0) ? 288 : BLOCK;
        // The destruction trigger is a free attachment from hand, Deck or Extra Deck.
        if (i === 2 || this.p.opcode === 12 && desc === 221) return 195;
        return BLOCK;
      case C.typhon: return this.bestRemoval('return', this.foes) > 0 ? 250 : BLOCK;
      case C.baronne:
        if (i === 1 || enemy && this.p.opcode === 16) return this.m.baronneSpent ? BLOCK : this.protectionScore(code);
        if (i === 2) return this.m.baronneSpent && this.gy.some(x => monster(x) && level(x) <= 9 && this.specialAllowed(x)) ? 228 : BLOCK;
        return this.bestRemoval('destroy', this.enemies(), true) > 0 ? 263 : BLOCK;

      case C.fenrir:
        if (loc === HAND) return !this.board.length && this.specialAllowed(c) ? 389 : BLOCK;
        if (i === 1) return this.canSearch() && includes(this.library, code) ? 271 : BLOCK;
        return this.bestRemoval('banish', this.enemies().filter(face), true) > 0 ? 285 : BLOCK;
      case C.cursed:
        if (loc === GY) return this.library.some(x => x.code === C.eldlich || GOLD_LAND.has(x.code)) ? 242 : BLOCK;
        if (loc === HAND || !face(c)) return !this.live(code) && this.state.lp[0] > 800 && this.spellRoom() ? 268 : BLOCK;
        return this.canSearch() && this.state.lp[0] > 800 && this.library.some(x => x.code === C.eldlich || GOLD_LAND.has(x.code)) ? 265 : BLOCK;
      case C.eldlich:
        if (loc === GY) return this.specialAllowed(c) && this.room() && this.backrow.some(x => !this.criticalBackrow(x)) ? 260 : BLOCK;
        return this.hand.some(x => !slot(c, x) && !!(type(x) & (SPELL | TRAP))) && this.bestRemoval('send', this.enemies(), true) >= 35 ? 273 : BLOCK;
      case C.scarlet:
        if (loc === GY) return this.spellRoom() && this.library.some(x => GOLD_LAND.has(x.code)) ? 221 : BLOCK;
        return this.room() && this.specialAllowed(candidate(C.eldlich, GY)) &&
          [...this.library, ...this.gy].some(x => x.code === C.eldlich && !this.taxed(x.location, true)) &&
          (!this.ours || !this.riteAccess() && !this.hand.some(x => x.code === C.imsety) &&
            !this.gy.some(x => HORUS_BODIES.has(x.code) && this.coffin() && !this.m.revived.has(x.code))) ? 238 : BLOCK;
      case C.conquistador: case C.huaquero:
        if (loc === GY) return this.spellRoom() && includes(this.library, C.scarlet) ? 213 : BLOCK;
        if (!this.room() || !this.specialAllowed(candidate(C.eldlich, MZ))) return BLOCK;
        if (code === C.conquistador && this.goldUp() && this.bestRemoval('destroy', this.enemies().filter(face)) > 0) return 238;
        if (code === C.huaquero && this.goldUp() && this.foeGy.some(x => graveInterruptionTargetValue(x, this.frame) > 0)) return 252;
        return !this.ours && this.state.phase === END ? 114 : BLOCK;
      case C.goldenLandForever: return this.goldUp() && this.board.some(x => race(x) === ZOMBIE && x.code !== C.eldlich) ? this.protectionScore(code) : BLOCK;
      case C.superPoly: {
        const payoff = this.liveSuperPoly();
        if (payoff <= 0 || !this.hand.some(x => !slot(x, c))) return BLOCK;
        // Two opposing materials can remove a negate before we expose Rite or Imsety.
        return this.variant === 'pk_horus' && this.ours && this.main && payoff >= 390 ? 377 : 244 + payoff / 20;
      }
      case C.evenly: return this.enemies().length - this.board.length - this.backrow.filter(x => x.code !== code).length >= 2 ? 338 : BLOCK;
      case C.gustav: return this.gustavLethal() ? 460 : 340;
      case C.dingirsu: return this.bestRemoval('send') >= 35 || this.cards.some(x => x.controller === 0 && x.location === BANISHED && race(x) === 32) ? 258 : BLOCK;
      case C.numberOne: {
        const trigger = this.p.opcode === 12 && desc === 221;
        const summoned = this.m.numberOneSummonSequence === c.sequence;
        if (i === 0 || trigger && this.state.phase === STANDBY && !summoned)
          return this.foeGy.length ? 195 + Math.max(...this.foeGy.map(x => publicGraveRemovalValue(x, this.frame))) / 10 : BLOCK;
        if (i === 1 || trigger) {
          // Legal Extra Deck candidates are revealed by the core at resolution.
          const revealed = this.cards.filter(x => x.controller === 1 && x.location === EXTRA && x.code);
          return 244 + Math.max(0, ...revealed.map(x => this.numberOneExtraValue(x))) / 20;
        }
        if (i === 2) {
          const gain = Math.max(0, ...this.enemies().map(x => this.numberOneDestroyValue(x)));
          return gain > 0 ? 261 + gain / 10 : BLOCK;
        }
        return BLOCK;
      }

      case C.place:
        if (loc === HAND || !face(c)) return !this.live(code) && this.canSearch() ? 319 : BLOCK;
        return 186;
      case C.lampsies: case C.fansies: case C.dropsies: case C.rocksies:
        return loc === GY && (this.kidExtension(code) || code === C.lampsies && this.state.lp[1] <= 500) ? 330 : BLOCK;
      case C.dodo:
        if (i === 0 || desc === 221 && !this.m.usedEffect(code, MZ, 0)) {
          if (!this.canSearch() || !this.library.some(x => PRANK.has(x.code) && !monster(x))) return BLOCK;
          const kidCanExtend = this.p.opcode === 16 && this.room() && this.p.choices?.some(o =>
            o.card?.controller === 0 && o.card.location === GY && KIDS.has(o.card.code) && this.kidAvailable(o.card.code));
          // With the fusion spell already secured, let the summon trigger sit below Dodo's search.
          return this.hasPandemonium() && kidCanExtend ? 320 : 332;
        }
        if (this.canSearch() && this.recoverPranksBeforeBowWow()) return 304;
        return this.canSearch() && this.gy.filter(x => PRANK.has(x.code) && !(type(x) & LINK)).length >= 2 &&
          !this.butlerReady() && (this.kidsInGrave().length >= 2 || includes(this.gy, C.pandemonium)) ? 261 : BLOCK;
      case C.pranks:
        if (loc === HAND || !face(c)) return !this.live(code) && this.spellRoom() ? 265 : BLOCK;
        if (i === 1 || this.state.phase === END) return this.canSearch() && this.gy.filter(x => PRANK.has(x.code) && x.code !== code).length >= 3 ? 237 : BLOCK;
        return this.room() && !this.taxed(0) && this.hand.some(x => PRANK.has(x.code) && x.code !== C.pandemonium) &&
          this.board.some(x => PRANK.has(x.code)) && this.board.filter(x => PRANK.has(x.code)).length < 3 ? 273 : BLOCK;
      case C.bowWow:
        return !this.ours && this.canSearch() && this.gy.filter(x => PRANK.has(x.code) && !(type(x) & LINK)).length >= 2 &&
          (!this.butlerReady() || this.enemies().some(x => !!(type(x) & EXTRA_TYPES))) ? 289 : BLOCK;
      case C.pandemonium: {
        if (!this.main || this.m.heroOnly || this.m.plunderOnly || this.m.fiendExtraOnly) return BLOCK;
        if (this.ours && this.riteAccess()) return BLOCK;
        if (this.butlerReady() && this.specialAllowed(candidate(C.butler, EXTRA)))
          return !this.ours ? 277 : this.state.turn > 1 && !this.taxed(EXTRA, true) &&
            this.foes.some(x => this.removal(x, 'destroy') >= 35) ? 280 + this.foes.length * 14 : BLOCK;
        if (!this.ours && !this.bowCanSupplyButler() && this.weatherFallback() &&
            (this.foes.some(x => face(x) && attack(x) >= 1500) || !!enemy && publicEffectSpecialSummons(enemy))) return 255;
        const kids = [...this.hand, ...this.board].filter(x => PRANK.has(x.code) && monster(x) && !token(x));
        return this.ours && !this.taxed(EXTRA) && new Set(kids.map(x => x.code)).size >= 2 && this.board.filter(x => PRANK.has(x.code)).length < 2 ? 196 : BLOCK;
      }
      case C.butler:
        if (loc === GY || i === 1) return this.room() && this.gy.some(x => monster(x) && this.specialAllowed(x)) ? 255 : BLOCK;
        return this.butlerSweep() ? 276 : BLOCK;
      case C.rocket:
        return i === 0 && desc !== 221 || this.gy.filter(x => KIDS.has(x.code)).length < 2 ? BLOCK : this.room() ? 246 : BLOCK;
      case C.weather: return !this.ours && this.room() && this.gy.filter(x => KIDS.has(x.code)).length >= 2 ? 238 : BLOCK;
      case C.fusionDestiny:
        return !this.live(C.dpe) && includes(this.extra, C.dpe) && this.specialAllowed(candidate(C.dpe, EXTRA)) &&
          !this.riteAccess() && !this.taxed(EXTRA, true) && !this.offeredPrankExtension() ?
          185 + Math.max(0, this.bestRemoval('destroy')) / 4 : BLOCK;
      case C.dpe: {
        if (loc === GY) return 278;
        if (!this.bestRemoval('destroy') || this.m.usedEffect(code, MZ, 0)) return BLOCK;
        const spare = [...this.board, ...this.backrow].some(x => !slot(x, c) && !boss(x) && !this.criticalBackrow(x));
        return spare || this.bestRemoval('destroy') >= 65 ? 241 : BLOCK;
      }
      case C.dasher: return this.room() && !this.taxed(HAND) ? 193 : BLOCK;
      case C.celestial: return this.canSearch() && !this.hand.length && this.library.length > 2 ? 234 : BLOCK;

      case C.shipyarrrd:
        if (loc === HAND || !face(c) && loc === SZ) return !this.live(code) ? 290 : BLOCK;
        if (loc === GY) return this.backrow.some(x => SAILORS.has(x.code)) && !this.live(code) ? 230 : BLOCK;
        return this.canSearch() && this.hand.some(x => this.plunderCycleCost(x) >= -30 ||
          !this.board.length && !this.hand.some(y => SAILORS.has(y.code)) && this.fodder(x) >= -50) &&
          this.library.some(x => PLUNDER.has(x.code)) ? 264 : BLOCK;
      case C.whitebeard: case C.redbeard:
        if (loc === MZ) return !this.ours && this.spellRoom() && this.room() ?
          Math.max(BLOCK, ...this.matchingShips().map(ship => this.shipTagValue(ship, c))) : BLOCK;
        if (code === C.whitebeard) return !this.holdPlunderLock() && this.room() && !this.taxed(DECK) &&
          this.library.some(x => SAILORS.has(x.code) && x.code !== code && this.specialAllowed(x)) ? 296 : BLOCK;
        return this.board.some(x => PLUNDER.has(x.code)) && this.spellRoom() ? 263 : BLOCK;
      case C.bluebeard:
        if (loc === HAND) return this.room() && this.specialAllowed(c) && !this.taxed(HAND) &&
          this.board.some(x => PLUNDER.has(x.code) && x.code !== code) ? 271 : BLOCK;
        return this.canSearch() && this.hand.some(x => this.plunderCycleCost(x) >= 20) ? 228 : BLOCK;
      case C.goldenhair:
        return this.specialAllowed(c) && this.room() && !this.taxed(loc) &&
          (loc === GY ? !this.holdPlunderLock() && this.hand.some(x => this.fodder(x) >= -35) :
            [...this.hand, ...this.backrow, ...this.board].some(x => x.code !== code && PLUNDER.has(x.code) && !boss(x))) ? 269 : BLOCK;
      case C.blackeyes:
        if (loc === GY) return this.room() && this.backrow.some(x => SAILORS.has(x.code) && this.specialAllowed(x)) ? 276 : BLOCK;
        return !this.holdPlunderLock() && this.room() && this.specialAllowed(c) && !this.taxed(HAND) &&
          this.gy.some(x => SAILORS.has(x.code) && x.code !== code) ? 263 : BLOCK;
      case C.blackbeard:
        if (this.holdSoloJordTag(c, this.matchingShips())) return BLOCK;
        // Keep the captain's damage for an open Battle Phase when the tag would consume a live body.
        if (this.ours && this.state.phase === MP1 && this.enemies().length === 0 &&
            (c.position ?? 0) & ATTACK && attack(c) > 0 &&
            !this.plunderTagBody(c)) return BLOCK;
        return this.canSearch() && this.spellRoom() && this.matchingShips().length > 0 &&
          (this.ours || !this.frame.chains.length || !!enemy) ? 287 : BLOCK;
      case C.moerk:
        if (this.p.opcode === 12 && desc === 96) return loc === MZ && face(c) ? 308 : BLOCK;
        return this.hand.some(x => PLUNDER.has(x.code)) && this.liveQuickBanish(this.foes.filter(x => face(x) && !!(type(x) & 0x20))) ? 266 : BLOCK;
      case C.brann:
        return this.hand.some(x => PLUNDER.has(x.code)) && this.liveQuickBanish(this.foeBackrow) ? 268 : BLOCK;
      case C.lys: {
        const ammo = this.plunderAmmo();
        if (i === 1) {
          const negate = ammo.length ? this.protectionScore(code, true) : BLOCK;
          return negate > 0 ? negate + 70 : BLOCK;
        }
        if (!this.main || !this.room()) return BLOCK;
        const inBackrow = this.backrow.some(x => face(x) && PLUNDER.has(x.code) &&
          !!(PRINTED[x.code]?.[0] & MONSTER) && this.specialAllowed(x));
        if (!this.ours && ammo.length <= 1) {
          // The equipped crew and the last discard pay for separate effects.
          const rearm = this.backrow.some(x => x.code === C.blackbeard && face(x) && this.specialAllowed(x)) &&
            !this.captainUp() && this.matchingShips().some(x => x.code !== C.jord);
          const underPressure = ammo.length === 0 && inBackrow && this.foes.filter(x => face(x) && !!((x.position ?? 0) & ATTACK))
            .reduce((sum, x) => sum + attack(x), 0) >= this.state.lp[0];
          return rearm || underPressure ? 244 : BLOCK;
        }
        return inBackrow || !this.taxed(HAND) && ammo.some(x => SAILORS.has(x.code) && this.specialAllowed(x)) ? 244 : BLOCK;
      }
      case C.jord:
        if (loc === SZ) return this.room() && this.foes.filter(x => x.sequence < 5).length < 5 &&
          this.specialAllowed(candidate(C.plunderToken, MZ)) && this.extra.some(x => SHIPS.has(x.code) && x.code !== code) ? 304 : BLOCK;
        if (i === 3) return this.canSearch() && this.room() && this.gy.some(x => PLUNDER.has(x.code)) &&
          (this.captainUp() || this.jordCanBridge() || this.board.some(x => x.code === C.redbeard || x.code === C.whitebeard)) &&
          this.extra.some(x => SHIPS.has(x.code) && x.code !== code) ? 278 : BLOCK;
        return this.canSearch() && this.library.some(x => PLUNDER.has(x.code)) ? 265 : BLOCK;
      case C.fiend:
        return !this.riteAccess() && !this.m.plunderOnly && !this.taxed(EXTRA) && this.hand.some(x => !slot(x, c)) &&
          (this.matchingShips().length === 0 || !this.board.length) && this.extra.some(x => SHIPS.has(x.code) && this.specialAllowed(x)) ? 254 : BLOCK;

      default: return this.supportActivation(c, i);
    }
  }

  private criticalBackrow(c: Card) {
    if (!face(c)) return false;
    return c.code === C.journey && this.tokenUp() || c.code === C.dracoback && this.tokenUp() ||
      (c.code === C.sarcophagus || c.code === C.walls) &&
        [...this.gy, ...this.board].some(x => HORUS_BODIES.has(x.code)) ||
      c.code === C.shipyarrrd && this.variant === 'plunder';
  }

  private dharcBridge() {
    if (this.variant !== 'pk_horus' || !this.spellRoom() || !includes(this.extra, C.bardiche) ||
        !this.specialAllowed(candidate(C.bardiche, EXTRA)) || !this.library.some(x => PK.has(x.code)) ||
        !this.library.some(x => PK_TRAPS.has(x.code))) return false;
    const bodies = this.board.filter(x => face(x) && !!(type(x) & 0x20) && !boss(x) &&
      (!adventurer(x) || !this.live(C.gryphon)));
    if (!this.foeGy.some(c => this.dharcTarget(c))) return false;
    return bodies.some((a, i) => bodies.slice(i + 1).some(b => (attribute(a) === DARK || attribute(b) === DARK) &&
      [5, 6].some(zone => !this.foes.some(x => x.sequence === 11 - zone) &&
        !this.board.some(x => x.sequence === zone && x !== a && x !== b) &&
        [zone === 5 ? 0 : 2, zone === 5 ? 2 : 4].some(seq =>
          !this.board.some(x => x.sequence === seq && x !== a && x !== b)))));
  }

  private dharcTarget(c: Card) {
    return monster(c) && attribute(c) === DARK && this.specialAllowed(c) &&
      (!(type(c) & EXTRA_TYPES) || c.specialSummoned !== false);
  }

  private offeredPrankExtension() {
    return this.p.choices?.some(o => {
      if (!o.card) return false;
      const c = this.detail(o.card);
      if (o.label === L.special && [C.meow, C.dodo, C.bowWow].some(id => id === c.code)) return this.special(c) > 0;
      return o.label === L.normal && KIDS.has(c.code) && !this.taxed(EXTRA) && this.normal(c) > 200;
    }) ?? false;
  }

  private pendingPrankExtension() {
    const bodies = this.board.filter(x => PRANK.has(x.code) || x.code === C.prankToken);
    const normalAvailable = !this.m.normalCommitted && !this.board.some(x => this.m.normalOrigin(x)) &&
      this.hand.some(x => KIDS.has(x.code) && this.kidAvailable(x.code));
    const link = bodies.some(x => KIDS.has(x.code) && this.kidAvailable(x.code));
    return !this.live(C.bowWow) && (
      includes(this.extra, C.meow) && this.specialAllowed(candidate(C.meow, EXTRA)) && (normalAvailable || link) ||
      bodies.length >= 2 && (includes(this.extra, C.dodo) && !this.live(C.dodo) ||
        includes(this.extra, C.bowWow) && !this.recoverPranksBeforeBowWow() &&
          includes([...this.hand, ...this.backrow], C.pandemonium)) ||
      this.recoverPranksBeforeBowWow());
  }

  private supportActivation(c: Card, i: number): number {
    const code = c.code, loc = c.location, enemy = this.lastEnemy();
    switch (code) {
      case C.foolish:
        return this.library.some(x => this.mill(x, code) >= 160) ? 312 : BLOCK;
      case C.rota:
        if (this.variant === 'pk_horus' && this.ours && this.main && this.state.turn > 1 && this.foes.length &&
            this.canSearch() && !this.hand.some(x => PK.has(x.code)) && !this.board.some(x => PK.has(x.code)) &&
            this.library.some(x => x.code === C.scales || x.code === C.cloak)) return 310;
        return this.canSearch() && this.library.some(x => PK.has(x.code)) ? 290 : BLOCK;
      case C.terraforming:
        return this.canSearch() && this.library.some(x => [C.walls, C.place, C.shipyarrrd].some(id => id === x.code) && !this.live(x.code) && !includes(this.hand, x.code)) ? 307 : BLOCK;
      case C.terrortop:
        if (loc === HAND) return !this.board.length && this.specialAllowed(c) ? 383 : BLOCK;
        return this.canSearch() && includes(this.library, C.taketomborg) && !includes(this.hand, C.taketomborg) ? 371 : BLOCK;
      case C.taketomborg: return this.room() && this.specialAllowed(c) && this.board.some(x => x.code === C.terrortop) ? 298 : BLOCK;
      case C.brandedFusion:
        return !this.m.nonFusionExtraSummoned && !this.riteAccess() &&
          this.extra.some(x => (x.code === C.albion || x.code === C.lubellion) && this.specialAllowed(x)) && [...this.library, ...this.hand, ...this.board].some(x => x.code === C.albaz) ? 223 : BLOCK;
      case C.verte:
        return this.state.lp[0] > 2000 && this.ours && this.main && !this.riteAccess() && !this.m.summonLocked &&
          (includes(this.library, C.fusionDestiny) && includes(this.extra, C.dpe) && this.specialAllowed(candidate(C.dpe, EXTRA)) ||
            includes(this.library, C.superPoly) && this.liveSuperPoly() > 0) ?
          i === 0 ? this.liveSuperPoly() > 0 && !includes(this.library, C.fusionDestiny) ? 184 : BLOCK : 188 : BLOCK;
      case C.albaz: return loc === MZ && this.hand.length && this.foes.some(face) &&
        this.extra.some(x => this.specialAllowed(x) && this.foes.some(y => this.fusionPair(x.code, c, y))) ? 301 : BLOCK;
      case C.albion: case C.lubellion:
        return loc === GY ? this.spellRoom() && includes(this.library, C.brandedFusion) ? 244 : BLOCK :
          (code !== C.lubellion || this.hand.length) && this.extra.some(x => x.code !== code && !!(type(x) & FUSION) && this.specialAllowed(x)) ? 296 : BLOCK;
      case C.mirrorjade:
        return loc === GY || loc === BANISHED ? 270 :
          this.extra.some(x => x.code === C.albion || x.code === C.lubellion) && this.bestRemoval('banish', this.foes) > 0 &&
          (!this.ours || this.bestRemoval('banish', this.foes) >= 80 || this.battle) ? 275 : BLOCK;
      case C.dragostapelia: return enemy?.location === MZ && this.foes.some(x => x.code === enemy.card && face(x) && !disabled(x)) ? 249 : BLOCK;
      case C.garura: return this.canSearch() && this.library.length > 0 ? 240 : BLOCK;
      case C.mudragon: return enemy && this.board.some(x => x.code !== code && boss(x) && attribute(x) !== attribute(c)) ? 180 : BLOCK;
      case C.chaosAngel:
        return this.bestRemoval('banish', this.enemies(), true) > 0 ? 264 : BLOCK;
      case C.scarlight: {
        const foe = this.foes.filter(x => face(x) && !!(type(x) & 0x20) && attack(x) <= attack(c));
        const loss = this.board.filter(x => !slot(x, c) && face(x) && attack(x) <= attack(c) && !this.m.normalOrigin(x));
        return foe.length * 500 >= this.state.lp[1] || foe.length > loss.length || foe.length && !loss.some(boss) && foe.some(boss) ? 266 : BLOCK;
      }
      case C.phoenix: return this.hand.length && this.bestRemoval('destroy', this.foeBackrow, true) > 0 ? 287 : BLOCK;
      case C.unicorn: return this.hand.length && this.bestRemoval('return', this.enemies(), true) > 0 ? 288 : BLOCK;
      case C.sp:
        if (i === 1) {
          const enemyTargetsOurs = enemy && this.board.some(x => x.code === C.sp && face(x));
          return enemyTargetsOurs && this.foes.some(face) ? 245 : BLOCK;
        }
        if (this.directLethal()) return BLOCK;
        return this.enemies().length || this.foeGy.length ? 268 : BLOCK;
      case C.ip:
        return !this.ours && this.board.some(x => x.code !== code && !boss(x) && !token(x)) &&
          this.extra.some(x => (x.code === C.sp || x.code === C.unicorn) && this.specialAllowed(x)) &&
          (this.enemies().length >= 2 || !!enemy || this.state.phase === END) ? 235 : BLOCK;
      case C.dharc: return loc === GY ? this.canSearch() && this.library.some(x => attribute(x) === DARK) ? 236 : BLOCK :
        this.room() && !this.taxed(GY) && this.foeGy.some(x => this.dharcTarget(x)) ? 248 : BLOCK;
      case C.almiraj: return loc === GY ? this.room() && this.specialAllowed(c) ? 126 : BLOCK :
        !this.ours && this.board.some(x => x.code !== code && boss(x)) && !!enemy ? 174 : BLOCK;
      case C.accesscode:
        if (i === 0 || i < 0 && this.p.opcode === 12) return 303;
        return this.bestRemoval('destroy') > 0 &&
          [...this.gy, ...this.board].some(x => x.code !== code && linkRating(x) > 0) ? 303 : BLOCK;
      case C.nightmare: return !this.ours && this.foes.some(x => face(x) && !(type(x) & LINK) &&
        (x.code === this.m.lastEnemySpecial || !!(type(x) & EXTRA_TYPES) || attack(x) >= 2400)) ? 252 : BLOCK;
      case C.bagooska: return i === 0 && this.ours ? 190 : BLOCK;
      case C.talent: return (this.canSearch() && this.library.length > 2 || this.foes.some(face) ||
        (this.state.counts?.[1]?.[String(HAND)] ?? 1) > 0) ? 241 : BLOCK;
      case C.called: return calledEffectTarget(c, this.frame) !== undefined || this.foeGy.some(x => graveInterruptionTargetValue(x, this.frame) >= 100) ? 329 : BLOCK;
      case C.crossout: return enemy && includes(this.library, enemy.card) &&
        (HAND_TRAPS.has(enemy.card) || assessPublicEffect(enemy, this.frame).priority >= 90) ? 323 : BLOCK;
      case C.droplet: {
        const cheap = [...this.hand, ...this.board, ...this.backrow].some(x => !slot(x, c) &&
          !this.criticalBackrow(x) && !boss(x) && this.fodder(x) > -50);
        if (cheap && this.variant === 'pk_horus' && this.ours && this.main && !this.frame.chains.length &&
            this.foes.some(x => face(x) && !disabled(x) && !!(type(x) & 0x20) &&
              publicNegationTargetValue(x, this.frame) >= 88)) return 374;
        return cheap && this.foes.some(x => face(x) && !disabled(x) &&
          !this.idleFiend(x, enemy) &&
          (x.code === enemy?.card || publicNegationTargetValue(x, this.frame) >= 85 || this.ours && attack(x) >= 2400 ||
            this.variant === 'plunder' && this.lethalAttackThreat(x))) ? 224 : BLOCK;
      }
      case C.econ:
        return this.foes.some(x => face(x) && !(type(x) & LINK) && (this.battle || this.ours && attack(x) >= 2300)) ||
          this.bestRemoval('return', this.foes, true) >= 85 && this.board.some(x => !boss(x) && this.fodder(x) >= 0) ? 223 : BLOCK;
      case C.tcboo: case C.rivalry: {
        const ownRaces = this.board.filter(face).map(race).filter(Boolean);
        const enemyRaces = this.foes.filter(face).map(race).filter(Boolean);
        const tax = (list: number[]) => code === C.tcboo ? list.length - new Set(list).size : new Set(list).size - 1;
        const clashes = this.variant === 'eldlich_horus' && code === C.tcboo && this.goldUp();
        return !clashes && tax(enemyRaces) > Math.max(0, tax(ownRaces)) ? 271 :
          !this.ours && this.state.phase !== END && enemyRaces.length > 0 && !this.board.length ? 144 : BLOCK;
      }
      case C.skillDrain: return this.state.lp[0] > 1000 && enemy?.location === MZ &&
        this.foes.some(x => face(x) && !disabled(x)) && (!this.board.some(x => boss(x) && x.code !== C.eldlich) || this.foes.length > this.board.length + 1) ? 237 : BLOCK;
      case C.antiSpell: return !this.ours && this.state.phase <= MP1 && !this.hand.some(x => type(x) & SPELL && this.retain(x) >= 165) ? 164 : BLOCK;
      case C.solemn: return this.state.lp[0] < 1800 ? BLOCK : (enemy ? this.protectionScore(code) :
        !this.ours && this.foes.some(x => x.code === this.m.lastEnemySpecial && !!(type(x) & EXTRA_TYPES)) ? 234 : BLOCK);
      case C.barrier: return !this.ours && (enemy && publicEffectSpecialSummons(enemy) || this.foes.some(x => !!(type(x) & (XYZ | SYNCHRO | FUSION | PENDULUM)))) ? 232 : BLOCK;
      case C.cosmic: case C.heavyStormDuster: case C.duster:
        return (code !== C.cosmic || this.state.lp[0] > 1000) && this.bestRemoval(code === C.cosmic ? 'banish' : 'destroy', this.foeBackrow, code !== C.duster) > 0 &&
          (this.ours || this.foeBackrow.some(x => face(x) && !!(type(x) & (0x20000 | 0x40000 | 0x80000))) ||
            this.state.phase === END && code === C.heavyStormDuster) ? 219 : BLOCK;
      case C.lightningStorm: return ![...this.board, ...this.backrow].some(face) && (this.foeBackrow.length || this.foes.some(x => (x.position ?? 0) & ATTACK)) ? 341 : BLOCK;
      case C.pankratops: return this.bestRemoval('destroy', this.enemies(), true) > 0 ? 239 : BLOCK;
      case C.magnamhut: case C.druiswurm: case C.baldrake:
        if (loc === HAND) return this.room() && !this.taxed(HAND) && this.specialAllowed(c) &&
          (this.foeGy.some(x => monster(x) && !!(attribute(x) & (LIGHT | DARK))) ||
            this.gy.some(x => monster(x) && !!(attribute(x) & (LIGHT | DARK)) && this.retain(x) < 150)) ? 211 : BLOCK;
        return code === C.magnamhut ? this.canSearch() ? 222 : BLOCK :
          this.foes.some(x => face(x) && !!(type(x) & EXTRA_TYPES)) ? 240 : BLOCK;
      default: return BLOCK;
    }
  }

  private normal(c: Card) {
    const guard = guardNormalSummon(c.code, level(c));
    if (guard !== undefined) return guard;
    if (this.m.prankOnly && !KIDS.has(c.code) || this.reserveEvenly()) return BLOCK;
    const locked = this.m.riteLock || this.riteAccess();
    if (KIDS.has(c.code)) return includes(this.extra, C.meow) && this.specialAllowed(candidate(C.meow, EXTRA)) &&
      this.kidAvailable(c.code) && !this.live(C.bowWow) ? 305 + this.kidValue(c) / 20 : this.butlerReady() ? BLOCK : this.state.turn > 1 ? 66 : BLOCK;
    if (c.code === C.scales) {
      if (!locked && this.hand.some(x => !slot(x, c))) return 305;
      return includes(this.hand, C.boots) || this.board.some(x => face(x) && level(x) === 3 && !token(x)) ? 241 : BLOCK;
    }
    if (PK.has(c.code)) {
      if (includes(this.hand, C.boots) && (c.code !== C.boots || this.hand.filter(x => x.code === C.boots).length > 1)) return 252;
      if (this.board.some(x => face(x) && level(x) === 3 && !token(x))) return 258;
      return !locked && c.code === C.cloak && this.state.turn > 1 ? 93 : c.code === C.gloves && this.riteAccess() ? BLOCK : 61;
    }
    if (SAILORS.has(c.code)) {
      if (c.code === C.whitebeard) return 272 + (includes(this.hand, C.bluebeard) ? 33 : 0);
      if (c.code === C.redbeard) return 263 + (includes(this.hand, C.bluebeard) ? 30 : 0);
      return this.board.some(x => PLUNDER.has(x.code)) ? 256 : c.code === C.goldenhair ? 236 : 218;
    }
    if (c.code === C.albaz) {
      const fieldAlbaz = { ...c, location: MZ, position: ATTACK };
      return !locked && this.foes.some(face) && this.hand.some(x => !slot(x, c)) &&
        this.extra.some(x => this.specialAllowed(x) && this.foes.some(y => this.fusionPair(x.code, fieldAlbaz, y))) ? 309 : BLOCK;
    }
    if (c.code === C.terrortop) return !locked && this.canSearch() && !includes(this.hand, C.taketomborg) &&
      includes(this.library, C.taketomborg) ? 258 : BLOCK;
    if (c.code === C.waterEnchantress) return this.board.some(x => level(x) === 3 && !token(x)) && this.state.turn > 1 &&
      (this.tokenUp() || !this.riteAccess()) ? 130 : BLOCK;
    return BLOCK;
  }

  private special(c: Card): number {
    if (!this.specialAllowed(c) || this.reserveEvenly()) return BLOCK;
    if (c.location === EXTRA) return this.m.cancelledExtraSummons.has(c.code) ? BLOCK : this.extraSummon(c);
    if (!this.room() || this.taxed(c.location) || c.location === GY && this.m.revived.has(c.code)) return BLOCK;
    if (HORUS_BODIES.has(c.code)) return this.coffin() ? 275 + (c.code === C.imsety ? 4 : 0) : BLOCK;
    if (c.code === C.fenrir) return !this.board.length ? 395 : BLOCK;
    if (c.code === C.terrortop) return !this.board.length ? 391 : BLOCK;
    if (c.code === C.taketomborg || c.code === C.boots || c.code === C.gryphon) return this.activation(c, 0);
    if (c.code === C.pankratops) return this.foes.length > this.board.length ? 270 : BLOCK;
    if (c.code === C.lavaGolem) {
      const best = ranked(this.foes, x => this.removal(x, 'send')).slice(0, 2);
      return best.length === 2 && best.reduce((sum, item) => sum + item.score, 0) >= 150 ? 345 : BLOCK;
    }
    return BLOCK;
  }

  private extraSummon(c: Card) {
    const code = c.code, turnOne = this.state.turn === 1;
    const bridge = code === C.dharc && turnOne && this.dharcBridge();
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined && !bridge) return guard;
    const levelTen = (x: Card) => face(x) && level(x) === 10 && !(type(x) & (XYZ | LINK | TOKEN));
    if (code === C.gustav && this.gustavLethal()) return this.board.filter(levelTen).length >= 2 ? 450 : BLOCK;
    const payoff = [C.photonLord, C.baronne, C.bardiche, C.bowWow, C.bagooska, C.nightmare].some(id => id === code);
    if (this.taxed(EXTRA, payoff) && !(code === C.raider && this.raiderCanFinish(this.board.filter(x => face(x) && !boss(x)))))
      return BLOCK;
    const spare = this.board.filter(x => face(x) && !boss(x) && (!adventurer(x) || !this.live(C.gryphon)));
    const mainKids = spare.filter(x => KIDS.has(x.code));
    const prankBodies = spare.filter(x => PRANK.has(x.code) || x.code === C.prankToken);
    const enemy = this.enemies().length;
    switch (code) {
      case C.meow: return this.m.drawCost(EXTRA) && this.m.drawCost(DECK) &&
        !this.hasPandemonium() && this.p.choices?.some(o => o.label === L.activate && o.card?.code === C.fusionDestiny) ?
        BLOCK : mainKids.some(x => this.kidAvailable(x.code) && !this.m.usedEffect(x.code, GY, 0)) ? 337 : BLOCK;
      case C.dodo: return prankBodies.length >= 2 && !this.live(C.dodo) && (!this.butlerReady() || !includes(this.backrow, C.pandemonium)) ? 335 : BLOCK;
      case C.bowWow: return !this.recoverPranksBeforeBowWow() && prankBodies.length >= 2 && !this.live(code) &&
        (this.kidsInGrave().length >= 2 || this.butlerReady()) &&
        (includes(this.hand, C.pandemonium) || includes(this.backrow, C.pandemonium)) ? 282 : BLOCK;
      case C.blackbeard: return spare.length >= 2 && spare.some(x => PLUNDER.has(x.code)) && !this.captainUp() ? 280 + (this.matchingShips().length ? 24 : 0) : BLOCK;
      case C.jord: return spare.length >= 2 && !this.live(code) && this.canSearch() &&
        (this.gy.some(x => PLUNDER.has(x.code)) || spare.some(x => SAILORS.has(x.code))) ? 293 : BLOCK;
      case C.brann: return !turnOne && this.foeBackrow.length && this.hand.some(x => PLUNDER.has(x.code)) && spare.length >= 2 ? 300 : BLOCK;
      case C.moerk: return !turnOne && this.bestRemoval('banish', this.foes.filter(x => face(x) && !!(type(x) & 0x20)), true) > 0 &&
        this.hand.some(x => PLUNDER.has(x.code)) && spare.length >= 2 ? 304 : BLOCK;
      case C.cherubini: return !this.live(code) && spare.filter(x => level(x) === 3).length >= 2 &&
        this.library.some(x => x.code === C.waterEnchantress && !this.tokenUp() || PK.has(x.code)) ? 302 : BLOCK;
      case C.bardiche: {
        const dark = spare.filter(x => attribute(x) === DARK);
        const materials = dark.length >= 3 || dark.length >= 2 && dark.some(x => linkRating(x) === 2);
        return !this.live(code) && materials && this.library.some(x => PK.has(x.code)) &&
          this.library.some(x => PK_TRAPS.has(x.code)) ? 313 : BLOCK;
      }
      case C.breakSword: {
        const knights = spare.filter(x => PK.has(x.code) && level(x) === 3);
        // The unnumbered set effect and the explicitly numbered destruction trigger are separate.
        const bardicheCanDestroy = !this.m.used.has(usedKey(C.bardiche, MZ, 0)) &&
          this.board.some(x => x.code === C.bardiche && x.sequence >= 5 && face(x) && !disabled(x));
        if (this.variant === 'pk_horus' && !turnOne && knights.length >= 2 && !this.riteAccess() &&
            this.bestRemoval('destroy', this.enemies(), true) >= 65) return 317;
        return this.foes.length || this.foeBackrow.length ||
          knights.length >= 2 && bardicheCanDestroy ? 267 : BLOCK;
      }
      case C.raider: return !turnOne && this.foes.some(face) && includes(this.extra, C.arcRebellion) ?
        this.raiderCanFinish(spare) ? 424 : 292 : BLOCK;
      case C.photonLord: return spare.filter(x => level(x) === 8).length >= 2 && !this.live(code) ? 271 : BLOCK;
      case C.vampire: return spare.filter(x => level(x) === 8).length >= 2 && !this.live(code) && this.library.length > 4 ?
        turnOne ? 223 : this.variant === 'pk_horus' && this.foes.length > 0 && this.library.some(x => PK.has(x.code)) ? 282 : 259 : BLOCK;
      case C.dingirsu: return spare.filter(x => level(x) === 8).length >= 2 && this.bestRemoval('send') >= 40 ? 295 : BLOCK;
      case C.numberOne: return spare.filter(x => level(x) === 8).length >= 2 && !turnOne && this.foes.length ? 252 : BLOCK;
      case C.gustav:
        return !turnOne && !this.board.some(x => face(x) && boss(x)) && spare.filter(levelTen).length >= 2 ? 245 : BLOCK;
      case C.zeus: return this.state.phase === MP2 && this.board.some(x => zeusBase(x) &&
        this.zeusWipe(x) > 0) ? 303 : BLOCK;
      case C.typhon: {
        if (turnOne || this.state.lp[1] > 2000 && this.board.some(x => face(x) && boss(x)) ||
            this.bestRemoval('return', this.foes) < 65) return BLOCK;
        const highestAttack = Math.max(...this.board.filter(face).map(attack));
        return spare.some(x => attack(x) === highestAttack && this.typhonMaterial(x) > 0) ||
          spare.filter(x => level(x) === 12 && !(type(x) & (XYZ | LINK | TOKEN))).length >= 2 ? 225 : BLOCK;
      }
      case C.nightmare: return !this.live(code) && spare.length >= 2 && (turnOne || this.foes.length) ? 247 : BLOCK;
      case C.bagooska: return !this.board.some(boss) && spare.length >= 2 && (turnOne || this.foes.length >= 2) ? 245 : BLOCK;
      case C.baronne: return spare.length >= 2 && !this.live(code) ? 296 : BLOCK;
      case C.savage: return spare.length >= 2 && !this.live(code) && this.spellRoom() &&
        this.gy.some(x => linkRating(x) > 0) ? 294 : BLOCK;
      case C.chaosAngel: return spare.length >= 2 && enemy ? 286 : BLOCK;
      case C.scarlight: return spare.length >= 2 && this.foes.length >= 2 && !this.captainUp() ? 299 : BLOCK;
      case C.sp:
        if (this.variant === 'pk_horus' && !turnOne) {
          const bodies = spare.filter(x => face(x) && !!(type(x) & 0x20));
          if (bodies.length < 2) return BLOCK;
          if (bodies.some(x => !!(type(x) & EXTRA_TYPES)) &&
              (this.bestRemoval('banish', this.enemies(), true) >= 72 ||
                this.foeGy.some(x => publicGraveRemovalValue(x, this.context()) >= 85))) return 320;
          return bodies.some(x => HORUS_BODIES.has(x.code)) ? BLOCK : (enemy || this.foeGy.length) ? 215 : BLOCK;
        }
        return spare.length >= 2 && (enemy || this.foeGy.length) ? 251 : BLOCK;
      case C.ip: return turnOne && spare.length >= 3 && includes(this.extra, C.sp) ? 210 : BLOCK;
      case C.phoenix: return spare.length >= 2 && this.hand.length && this.bestRemoval('destroy', this.foeBackrow, true) >= 35 ? 259 : BLOCK;
      case C.unicorn: return spare.length >= 2 && this.hand.length && this.bestRemoval('return', this.enemies(), true) >= 70 ? 260 : BLOCK;
      case C.dharc: return bridge ? 323 : spare.length >= 2 && this.foeGy.some(x => monster(x) && attribute(x) === DARK && this.specialAllowed(x)) ? 220 : BLOCK;
      case C.accesscode: {
        if (spare.filter(x => !!(type(x) & 0x20) && !token(x)).length < 2) return BLOCK;
        const power = this.accesscodePower(c);
        if (!this.foes.length && power >= this.state.lp[1] ||
            this.foes.some(x => !this.reflects(x) && face(x) && !!((x.position ?? 0) & ATTACK) &&
              power - attack(x) >= this.state.lp[1])) return 399;
        const canClear = this.bestRemoval('destroy') > 0 && [...this.gy, ...spare].some(x => linkRating(x) > 0);
        const canBreakStall = this.foes.some(x => this.battleTarget({ ...c, attack: power }, x) > 0 &&
          !spare.some(body => this.battleTarget(body, x) > 0));
        return canClear || canBreakStall || enemy >= 2 ? 295 : BLOCK;
      }
      case C.verte: return spare.length >= 2 && !this.pendingPrankExtension() &&
        includes(this.library, C.fusionDestiny) && includes(this.extra, C.dpe) && this.state.lp[0] > 2000 ? 188 : BLOCK;
      case C.spider: return spare.some(x => token(x)) && !this.live(C.gryphon) &&
        (this.variant === 'pk_horus' && spare.some(x => attribute(x) === DARK) ||
          this.variant === 'eldlich_horus' && this.foes.some(face) && includes(this.extra, C.sp)) ? 181 : BLOCK;
      case C.almiraj: return spare.some(x => SAILORS.has(x.code) && attack(x) <= 1000) &&
        (!this.captainUp() && this.hand.some(x => PLUNDER.has(x.code)) || this.riteAccess()) ? 168 : BLOCK;
      default: return BLOCK;
    }
  }

  private fusionPair(code: number, a: Card, b: Card) {
    if (slot(a, b) || !face(a) || !face(b) || !monster(a) || !monster(b) || token(a) || token(b)) return false;
    const either = (fn: (x: Card, y: Card) => boolean) => fn(a, b) || fn(b, a);
    switch (code) {
      case C.garura: return a.code !== b.code && !!race(a) && race(a) === race(b) && attribute(a) === attribute(b);
      case C.mudragon: return !!attribute(a) && attribute(a) === attribute(b) && race(a) !== race(b);
      case C.dragostapelia: return either((x, y) => !!(type(x) & FUSION) && attribute(y) === DARK);
      case C.mirrorjade: return either((x, y) => x.code === C.albaz && !!(type(y) & EXTRA_TYPES));
      case C.albion: return either((x, y) => x.code === C.albaz && attribute(y) === LIGHT);
      case C.lubellion: return either((x, y) => x.code === C.albaz && attribute(y) === DARK);
      default: return false;
    }
  }

  private liveSuperPoly(target?: number) {
    const bodies = [...this.board, ...this.foes].filter(x => face(x) && monster(x));
    const legal = this.extra.filter(x => this.specialAllowed(x) && (target === undefined || x.code === target));
    return Math.max(0, ...legal.flatMap(f => bodies.flatMap((a, index) =>
      bodies.slice(index + 1).filter(b => (a.controller === 1 || b.controller === 1) && this.fusionPair(f.code, a, b))
        .map(b => [a, b].reduce((score, x) => score + (x.controller === 1 ? 130 + this.removal(x, 'send') :
          boss(x) ? -260 : this.fodder(x) - 25), 0)))));
  }

  private reflects(c: Card) {
    return face(c) && (
      YUBEL.has(c.code) && (!disabled(c) || this.nightmarePain()) ||
      MIKANKO.has(c.code) && !disabled(c)
    );
  }
  private directLethal() {
    if (!this.ours || this.state.turn <= 1 || this.state.phase >= 0x100 || this.m.spDirectLock || this.foes.length > 0)
      return false;
    const total = this.board
      .filter(x => face(x) && !!((x.position ?? 0) & ATTACK) && this.safeAttack(x))
      .reduce((n, x) => n + attack(x), 0);
    return total >= this.state.lp[1];
  }
  private nightmarePain() { return this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !disabled(c)); }
  private attackTargets() {
    const forced = this.nightmarePain() ? this.foes.filter(c => face(c) && YUBEL.has(c.code)) : [];
    return forced.length ? forced : this.foes;
  }
  private battleTarget(attacker: Card, foe: Card) {
    if (this.reflects(foe)) return BLOCK;
    const value = publicBattleAttackValue(attacker, foe, this.context());
    if ((this.variant === 'pk_horus' || this.variant === 'prankkids') && value > 0 &&
        face(foe) && !!((foe.position ?? 0) & ATTACK) && attack(attacker) - attack(foe) >= this.state.lp[1])
      return 500 + value;
    if (this.live(C.sarcophagus) && HORUS_BODIES.has(attacker.code) && !this.m.usedEffect(C.sarcophagus, SZ, 1))
      return Math.max(value, this.removal(foe, 'send'));
    return value;
  }
  private safeAttack(c: Card) {
    if (this.live(C.cursed) && race(c) !== ZOMBIE || this.m.arcAttacker &&
        (!slot(this.m.arcAttacker, c) || c.code !== C.arcRebellion)) return false;
    if (this.m.spDirectLock && (!this.foes.length || c.direct)) return false;
    const targets = this.attackTargets();
    const fair = targets.filter(x => !this.reflects(x));
    const direct = !!c.direct && targets === this.foes;
    return (direct || !targets.length || fair.length > 0) && canSafelyAttackTarget(c, fair, x => x, direct) ||
      fair.some(x => this.battleTarget(c, x) > 0);
  }
  private battleLoss(c: Card, target: Card) {
    const defending = !!((target.position ?? 0) & 12);
    if (this.reflects(target) && YUBEL.has(target.code)) {
      const reflected = this.nightmarePain() && !defending ? Math.max(0, attack(c) - attack(target)) : 0;
      const burns = !disabled(target) && YUBEL_CONTACT_DAMAGE.has(target.code) &&
        (!defending || target.code === 31764700 || target.code === 47172959);
      return reflected + (burns ? attack(c) + (target.code === 47172959 ? this.retain(c) : 0) : 0);
    }
    if (this.reflects(target)) return Math.max(0, attack(c) - (defending ? target.defense ?? 0 : attack(target)));
    if (defending) return Math.max(0, (target.defense ?? (target.code ? 0 : 1850)) - attack(c));
    const delta = attack(target) - attack(c);
    return delta < 0 ? 0 : delta + this.retain(c);
  }

  private commandScore(o: Choice, c?: Card): number {
    switch (o.label) {
      case L.end: return 0;
      case L.main2: return 2;
      case L.pass: return 0;
      case L.shuffle: return BLOCK;
      case L.battle: {
        if (this.state.turn === 1) return BLOCK;
        if (this.reserveEvenly()) return 420;
        const safe = this.board.filter(x => face(x) && !!((x.position ?? 0) & ATTACK) && this.safeAttack(x));
        const total = safe.reduce((n, x) => n + attack(x), 0);
        if (!this.foes.length && total >= this.state.lp[1]) return 440;
        if (safe.some(c => this.attackTargets().some(x => this.battleTarget(c, x) >= 500))) return 440;
        return safe.length ? 24 : BLOCK;
      }
    }
    if (!c) return this.fail(`native command "${o.label}" has no card`);
    if (this.reserveEvenly() && (o.label === L.setSpell || o.label === L.setMonster || o.label === L.normal ||
      o.label === L.special || o.label === L.activate && ![C.duster, C.lightningStorm].some(x => x === c.code))) return BLOCK;
    switch (o.label) {
      case L.activate: case L.chain:
        if (c.location === SZ && this.m.impermColumns.has(c.sequence) && type(c) & (SPELL | TRAP)) return BLOCK;
        return this.activation(c, choiceDesc(o));
      case L.normal: return this.normal(c);
      case L.special: return this.special(c);
      case L.attack:
        if (!this.safeAttack(c)) return BLOCK;
        return this.foes.length && !c.direct ? 50 + Math.max(...this.attackTargets().map(x => this.battleTarget(c, x))) / 10 - attack(c) / 1500 :
          70 + attack(c) / 30;
      case L.repos:
        return !(type(c) & LINK) && c.code !== C.bagooska && face(c) && !(c.position! & ATTACK) &&
          this.ours && this.state.phase === MP1 && this.state.turn > 1 && this.safeAttack(c) ? 78 : BLOCK;
      case L.setSpell:
        return this.spellRoom() && !includes(this.backrow, c.code) &&
          (type(c) & TRAP && ![C.imperm, C.evenly].some(x => x === c.code) ||
           c.code === C.imperm && this.board.length > 0 ||
           [C.called, C.crossout, C.superPoly, C.pandemonium, C.droplet, C.econ, C.cosmic].some(x => x === c.code)) ?
          (c.code === C.pandemonium && this.live(C.bowWow) ? 59 : 25) : BLOCK;
      case L.setMonster:
        return this.state.turn > 1 && !this.board.length && !HAND_TRAPS.has(c.code) &&
          guardNormalSummon(c.code, level(c)) === undefined && (c.defense ?? 0) >= 1600 && !this.riteAccess() ? 13 : BLOCK;
      default: return this.fail(`unsupported native command label "${o.label}"`);
    }
  }

  private recordEffect(c: Card, desc: number) {
    this.m.fusionTarget = 0;
    this.m.intent = { kind: 'effect', card: c, desc };
    if (c.code === C.rite) this.m.riteLock = true;
    if (c.code === C.waterEnchantress && effectIndex(c.code, desc) !== 0 && c.location !== MZ) this.m.waterCommitted = true;
    if (c.location === MZ && this.m.normalOrigin(c)) this.m.normalEffectUsed = true;
  }

  private command() {
    const choices = this.p.choices ?? [];
    const forced = this.p.opcode === 16 && !!this.p.forced;
    const forcedChoices = forced ? choices.filter(o => o.card?.forced) : [];
    const available = forced ? forcedChoices.length ? forcedChoices : choices.filter(o => o.label !== L.pass) : choices;
    const top = ranked(available, o => this.commandScore(o, o.card ? this.detail(o.card) : undefined))[0];
    if (!top) return this.fail('no legal native command');
    let choice = top.item, reason: string | undefined;
    if (!forced && top.score <= 0 && this.p.opcode === 10 && !choices.some(x => x.label === L.main2 || x.label === L.end)) {
      const required = ranked(choices.filter(x => x.label === L.attack && x.card), x =>
        -Math.min(...this.attackTargets().map(c => this.battleLoss(this.detail(x.card!), c)), Number.MAX_SAFE_INTEGER))[0];
      if (required) { choice = required.item; reason = 'Required attack · minimize projected loss'; }
    }
    if (!forced && top.score <= 0 && this.p.opcode === 11 && !choices.some(x => x.label === L.end)) {
      const required = choices.find(x => x.label === L.battle);
      if (required) { choice = required; reason = 'Required battle phase'; }
    }
    if (top.score <= BLOCK && !forced && !reason) return this.fail('no viable command or native pass');
    const card = choice.card ? this.detail(choice.card) : undefined;
    if (this.p.opcode !== 16 || choice.label !== L.pass) {
      this.m.intent = undefined;
      this.m.selected = [];
    }
    if (card && (choice.label === L.activate || choice.label === L.chain)) this.recordEffect(card, choiceDesc(choice));
    if (card && [L.special, L.normal, L.attack, L.setMonster, L.setSpell].some(x => x === choice.label)) {
      const kind = choice.label === L.normal ? 'normal' : choice.label === L.attack ? 'attack' :
        choice.label === L.special ? card.location === EXTRA ? 'extra' : 'special' : 'set';
      this.m.intent = { kind, card, desc: choiceDesc(choice) };
      if (kind === 'attack') this.m.lastAttacker = card;
      if (kind === 'normal' || choice.label === L.setMonster) this.m.normalCommitted = true;
    }
    return this.emit({ value: choice.value }, `${reason ?? choice.label}${card ? ' · ' + nameOf(card.code) : ''}`, card?.code);
  }

  private source() {
    const explicit = resolvePromptCardCode(this.p);
    const description = this.p.description ?? this.p.card?.description ?? 0;
    const fromDesc = description >>> 4;
    if (explicit || names.has(fromDesc))
      return { code: explicit || fromDesc, desc: description || this.m.intent?.desc || 0, opponent: this.p.card?.controller === 1 };
    const resolving = this.m.chain.find(c => c.chainIndex === this.m.solving);
    if (resolving) return { code: resolving.code, desc: resolving.desc, opponent: resolving.controller === 1 };
    const hinted = this.m.hintCard || this.m.hintDescription >>> 4;
    if (hinted && names.has(hinted))
      return { code: hinted, desc: this.m.hintDescription, opponent: false };
    const intent = this.m.intent;
    if (intent && intent.kind !== 'attack') return { code: intent.card.code, desc: intent.desc, opponent: false };
    return { code: 0, desc: description, opponent: false };
  }

  private effectYesNo() {
    const { code, desc, opponent } = this.source();
    const p = this.p;
    if (p.opcode === 13 && p.description === C.typhon * 16)
      return this.emit({ value: Number(this.m.intent?.kind === 'extra' && this.m.intent.card.code === C.typhon) },
        'Confirm chosen TY-PHON overlay', C.typhon);
    if (p.opcode === 13 && p.description === C.zeus * 16)
      return this.emit({ value: Number(this.state.phase === MP2 && this.board.some(zeusBase)) }, 'Confirm Zeus overlay', C.zeus);
    if (p.opcode === 13 && (desc === 30 || desc === 31)) {
      const last = this.m.lastAttacker;
      const attacker = last && this.board.find(c => slot(c, last) && c.code === last.code);
      const yes = !!attacker && this.ours && this.battle &&
        this.safeAttack(desc === 31 ? { ...attacker, direct: true } : { ...attacker, direct: false });
      const value = Number(yes);
      if (p.choices?.length && !p.choices.some(o => o.value === value)) return this.fail('missing native replay response');
      if (yes && attacker) this.m.intent = { kind: 'attack', card: attacker, desc: 0 };
      return this.emit({ value }, yes ? 'Continue safe attack' : 'Decline unsafe attack replay', attacker?.code);
    }
    const card = p.card ? this.detail(p.card) : this.cards.find(c => c.controller === 0 && c.code === code) ??
      (this.m.lastSummoned?.code === code ? this.m.lastSummoned : candidate(code, MZ));
    const i = effectIndex(code, desc);
    const allowed = !(card.location === MZ && (this.m.riteLock || this.riteAccess()) && this.m.normalOrigin(card));
    let yes = false;
    let reason = 'optional effect has no strategic value';
    if (!opponent && allowed) {
      const guard = guardGenericEffectYn(code, desc, {
        hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGy.length,
      });
      if (guard === false) reason = 'shared target guard';
      else if (p.opcode === 12) {
        yes = this.activation(card, desc) > 0;
        reason = 'trigger value';
        if (yes && !this.m.solving) this.recordEffect(card, desc);
      } else {
        const optional = this.optionalEffect(code, i, desc);
        if (optional !== undefined) {
          yes = optional;
          reason = 'resolution follow-up value';
        }
      }
    } else reason = opponent ? 'opposing optional effect' : 'preserve the Rite line and its Normal Summon restriction';
    const value = Number(yes);
    if (p.choices?.length && !p.choices.some(x => x.value === value)) return this.fail('missing native yes/no response');
    return this.emit({ value }, `${yes ? 'Accept' : 'Decline'} ${nameOf(code)} · ${reason}`, code || undefined);
  }

  private optionalEffect(code: number, i: number, desc: number): boolean | undefined {
    switch (code) {
      case C.rite: return i === 0 && !this.live(C.journey) && this.spellRoom() && includes(this.library, C.journey);
      case C.imsety: return i === 2 && this.canSearch() && this.library.length > 0;
      case C.eldlich: return i === 2 && this.room() && this.specialAllowed(candidate(C.eldlich, HAND));
      case C.conquistador: return i === 2 && this.bestRemoval('destroy', this.enemies().filter(face)) > 0;
      case C.huaquero: return i === 2 && this.foeGy.some(x => graveInterruptionTargetValue(x, this.frame) > 0);
      case C.place: return i === 0 && this.canSearch() && this.library.some(x => KIDS.has(x.code));
      case C.lampsies: case C.dropsies: case C.fansies: case C.rocksies:
        return this.kidExtension(code);
    }
    if (code === C.lys || code === C.brann || code === C.moerk)
      return this.canSearch() && this.library.some(x => PLUNDER.has(x.code));
    if (code === C.jord) return i === 2 && this.room() && this.library.some(x => SAILORS.has(x.code) && this.specialAllowed(x)) && !this.taxed(DECK);
    if (code === C.fiend) return i === 3 && this.room() && [...this.gy, ...this.hand].some(x =>
      race(x) === FIEND && level(x) <= 4 && attribute(x) !== this.m.declaredAttribute && this.specialAllowed(x));
    if (code === C.vampire) return this.room() && !this.taxed(GY);
    if (code === C.phoenix || code === C.unicorn) return i === 1 && this.canSearch() && this.library.length > 0;
    if (desc === effectId(C.meow, 0)) return this.state.turnPlayer === 1 && includes(this.gy, C.meow);
    // Fusion scripts ask whether to use the alternate (substitute or effect-granted) material.
    return undefined;
  }

  private option() {
    const options = (this.p.choices ?? []).map(choice => {
      const raw = choice.descriptionId ?? (/^\d+$/.test(choice.label) ? Number(choice.label) : 0);
      const desc = Number.isInteger(raw) && raw >= 0 && raw <= 0xffffffff ? artworkDescription(raw) : 0;
      return { choice, desc };
    });
    if (!options.length) return this.fail('empty option prompt');
    const sources = new Set(options.map(o => o.desc >>> 4).filter(id => id > 0 && names.has(id)));
    const source = this.source().code;
    const code = sources.size === 1 ? [...sources][0] : source;
    let preference: number[] = [];
    const modes = (...indices: number[]) => indices.map(i => effectId(code, i));
    switch (code) {
      case C.journey:
        preference = this.tokenUp() && this.spellRoom() ? [effectId(code, 2), 1190] : [1190, effectId(code, 2)];
        break;
      case C.talent:
        preference = this.foes.some(x => face(x) && (this.removal(x, 'return') >= 86 || attack(x) >= 2400)) ? modes(1, 0, 2) :
          this.canSearch() && this.library.length > 2 ? modes(0, 2, 1) : modes(2, 1, 0);
        break;
      case C.econ: {
        const cheap = this.board.some(x => !boss(x) && this.fodder(x) >= 25);
        preference = cheap && this.foes.some(x => face(x) && this.removal(x, 'return', true) >= 80) ? modes(1, 0) : modes(0, 1);
        break;
      }
      case C.hapi:
        preference = this.m.selected.length && this.m.selected.every(x => x.controller === 0 && !(type(x) & EXTRA_TYPES)) ?
          modes(2, 3) : modes(3, 2);
        break;
      case C.photonLord:
        preference = [effectId(code, 2), 1190];
        break;
      case C.dingirsu:
        preference = this.bestRemoval('send') >= 35 ? modes(1, 2) : modes(2, 1);
        break;
      case C.albion:
        preference = this.ours && this.main && !this.m.extraSummoned && this.canSearch() ? [1190, 1153] : [1153, 1190];
        break;
      case C.lightningStorm:
        preference = this.foeBackrow.length >= this.foes.filter(x => (x.position ?? 0) & ATTACK).length ? modes(1, 0) : modes(0, 1);
        break;
      case C.fiend: {
        const attr = this.m.declaredAttribute;
        const revive = [...this.gy, ...this.hand].some(x => x.code !== code && SAILORS.has(x.code) && level(x) <= 4 && attribute(x) !== attr && this.specialAllowed(x));
        const captain = this.board.some(x => [C.blackbeard, C.redbeard, C.whitebeard].some(id => id === x.code));
        const canRig = this.extra.some(x => SHIPS.has(x.code) && attribute(x) === attr && this.specialAllowed(x));
        preference = canRig && (revive || captain) ? modes(2, 1) : modes(1, 2);
        break;
      }
      case C.barrier: {
        const types = new Map([[1057, 0x80], [1056, FUSION], [1063, SYNCHRO], [1073, XYZ], [1074, PENDULUM]]);
        // The script also offers index-aligned system strings for the five Extra Deck types.
        const legal = options.filter(o => types.has(o.desc));
        preference = ranked(legal, o => {
          const mask = types.get(o.desc)!;
          return this.foes.filter(x => face(x) && type(x) & mask).length * 45 -
            this.board.filter(x => face(x) && type(x) & mask).length * 32 + (mask === FUSION ? 6 : 0);
        }).map(x => x.item.desc);
        break;
      }
    }
    if (sources.size > 1 && options.every(o => o.desc >= 0x10000) &&
        options.some(o => names.has(o.desc >>> 4))) {
      // The core orders simultaneous optional triggers through the same opcode.
      // Put a valuable search/summon lower in the chain when another trigger can cover it.
      const pick = ranked(options, o => this.triggerOrder(o.desc))[0].item;
      return this.emit({ value: pick.choice.value }, `Order simultaneous triggers · ${nameOf(pick.desc >>> 4)}`, pick.desc >>> 4);
    }
    for (const desc of preference) {
      const hit = options.find(o => o.desc === desc);
      if (hit) return this.emit({ value: hit.choice.value }, `Choose ${nameOf(code)} mode · ${desc}`, code);
    }
    if (options.length === 1) return this.emit({ value: options[0].choice.value }, `Only legal option · ${options[0].choice.label}`, code || undefined);
    return this.fail(`unrecognized option for ${nameOf(code)} [${options.map(o => o.desc || o.choice.label).join(', ')}]`);
  }

  private triggerOrder(desc: number) {
    const code = desc >>> 4;
    if (code === C.dodo) return this.hasPandemonium() ? 320 : 365;
    if (code === C.scales || code === C.whitebeard || KIDS.has(code)) return 350;
    if (code === C.journey) return 230;
    const c = this.cards.find(x => x.controller === 0 && x.code === code);
    return c ? this.activation(c, desc) : 0;
  }

  private mill(c: Card, source: number) {
    if (source === C.sarcophagus) {
      if (!HORUS_BODIES.has(c.code) || includes(this.board, c.code) || includes(this.gy, c.code) || this.m.revived.has(c.code)) return BLOCK;
      return c.code === C.imsety ? 310 : c.code === C.hapi && includes(this.extra, C.photonLord) ? 303 : c.code === C.duamutef ? 300 : 290;
    }
    if (source === C.mirrorjade) return c.code === C.albion ? 330 : c.code === C.lubellion ? 220 : 100;
    if (source === C.fansies) {
      if (c.code === C.pranks && !this.live(C.pranks) && !includes(this.hand, c.code) && !includes(this.gy, c.code)) return 330;
      if (c.code === C.pandemonium) return this.library.filter(x => x.code === c.code).length > 1 ? 285 : 100;
      if (KIDS.has(c.code) && !includes(this.gy, c.code)) return c.code === C.rocksies ? 275 : 245;
      return PRANK.has(c.code) ? 185 : 0;
    }
    if (source === C.cursed) return c.code === C.eldlich && !includes(this.gy, c.code) ? 330 :
      GOLD_LAND.has(c.code) && !this.m.usedEffect(c.code, GY, 1) ? 270 : 0;
    if (c.code === C.waterEnchantress && !this.tokenUp() && this.canRite() && !includes(this.hand, C.rite) &&
        ![...this.hand, ...this.gy].some(x => x.code === c.code) && this.girlSearchAvailable()) return 360;
    if (c.code === C.boots && !this.m.usedEffect(c.code, GY, 1) && this.library.some(x => PK_TRAPS.has(x.code)))
      return source === C.bardiche && includes(this.hand, C.scales) ? 296 : 320;
    if (c.code === C.cloak && !this.m.usedEffect(c.code, GY, 1) && this.canSearch() && !includes(this.gy, c.code))
      return source === C.bardiche && !includes(this.hand, C.boots) && !this.gy.some(x => x.code === C.scales) ? 328 : 310;
    if (c.code === C.scales && !includes(this.gy, c.code) && this.gy.some(x => PK.has(x.code) || PK_TRAPS.has(x.code))) return 325;
    if (c.code === C.gloves && !includes(this.gy, c.code) && !this.m.usedEffect(c.code, GY, 1)) return 273;
    if (PK_TRAPS.has(c.code) && this.gy.some(x => PK.has(x.code)) && !this.m.usedEffect(c.code, GY, -1)) return 284;
    if (c.code === C.eldlich && !includes(this.gy, c.code)) return this.backrow.length ? 298 : 169;
    if (HORUS_BODIES.has(c.code) && this.coffin() && !includes(this.gy, c.code)) return 300;
    if (c.code === C.dasher && !includes(this.gy, c.code)) return 180;
    return 0;
  }

  private searchValue(c: Card, source: number) {
    if (source === C.waterEnchantress) return c.code === C.rite ? 440 + (c.location === GY ? 15 : 0) : BLOCK;
    if (source === C.rite) return c.code === C.journey ? 440 : BLOCK;
    if (source === C.journey) {
      if (c.code === C.dracoback) return 420;
      if (c.code === C.gryphon && this.tokenUp() && !includes(this.hand, c.code) && !this.live(c.code)) return 410;
      return c.code === C.waterEnchantress && !this.tokenUp() ? 400 : 100;
    }
    if (source === C.dodo) return c.code === C.pandemonium && !includes(this.hand, c.code) && !includes(this.backrow, c.code) ?
      422 : c.code === C.pranks && !this.live(c.code) && !includes(this.hand, c.code) ? 355 : c.code === C.place ? 267 : 125;
    if (source === C.boots || source === C.bardiche) return c.code === C.fogBlade && !includes(this.backrow, c.code) ? 379 : c.code === C.wing &&
      this.gy.some(x => PK.has(x.code)) ? 317 : 155;
    if (source === C.cloak || source === C.rota) {
      if (c.code === C.scales && !includes(this.hand, c.code) && !includes(this.gy, c.code) && !(this.m.riteLock || this.riteAccess())) return 330;
      if (c.code === C.boots && ([...this.hand, ...this.board].some(x => PK.has(x.code) && x.code !== c.code) ||
        this.gy.some(x => x.code === C.scales))) return 350;
    }
    if (source === C.walls) return c.code === C.imsety && !includes(this.hand, c.code) ? 345 : HORUS_BODIES.has(c.code) ? 260 : 0;
    if (source === C.cursed) return c.code === C.eldlich && !this.goldUp() && !includes(this.gy, c.code) && !includes(this.hand, c.code) ?
      379 : c.code === C.conquistador && !includes(this.backrow, c.code) ? 342 : c.code === C.huaquero ? 326 : 110;
    if (source === C.scarlet) return c.code === C.conquistador && !includes(this.backrow, c.code) ? 320 : c.code === C.huaquero ? 306 : 110;
    if (GOLD_LAND.has(source)) return c.code === C.scarlet ? 350 : 0;
    if (source === C.terraforming) {
      if (c.code === C.place) return !this.hand.some(x => KIDS.has(x.code)) ? 346 : 289;
      if (c.code === C.walls) return this.coffin() ? 104 : 339;
      if (c.code === C.shipyarrrd) return this.live(c.code) ? 85 : 334;
    }
    if (source === C.place) return this.kidValue(c) + (includes(this.hand, c.code) ? -100 : 0);
    if (PLUNDER.has(source)) return this.sailorValue(c, false);
    return this.retain(c);
  }

  private kidValue(c: Card) {
    if (!KIDS.has(c.code)) return 0;
    const available = [...this.hand, ...this.board];
    const required = c.code !== C.rocksies && !includes(available, c.code);
    const spent = this.m.usedEffect(c.code, GY, c.code === C.rocksies ? 0 : -1);
    const boost = { [C.fansies]: 48, [C.dropsies]: 31, [C.lampsies]: 19, [C.rocksies]: 4 };
    const completesButler = this.live(C.bowWow) && includes(this.extra, C.butler) &&
      includes([...this.hand, ...this.backrow], C.pandemonium) &&
      BUTLER_NAMES.every(name => name === c.code || includes(available, name) || includes(this.gy, name));
    const readyName = c.code !== C.rocksies && completesButler && required;
    return 200 + (boost[c.code as keyof typeof boost] ?? 0) + (required ? 43 : 0) - (spent ? 70 : 0) + (readyName ? 110 : 0);
  }

  private sailorValue(c: Card, summon: boolean) {
    if (c.code === C.shipyarrrd) return this.live(c.code) || includes(this.hand, c.code) ? 122 : 339;
    if (!SAILORS.has(c.code)) return SHIPS.has(c.code) ? this.shipScore(c) : 0;
    const duplicate = includes(this.hand, c.code) || includes(this.board, c.code);
    const tuner = this.board.some(x => type(x) & TUNER && face(x));
    const synchro = !tuner && this.board.some(x => level(x) === 4 && face(x));
    return (c.code === C.whitebeard ? 275 : c.code === C.blackeyes && this.gy.some(x => SAILORS.has(x.code)) ? 289 :
      c.code === C.bluebeard && this.board.some(x => SAILORS.has(x.code) && x.code !== c.code) ? 282 :
      c.code === C.redbeard ? 254 : c.code === C.goldenhair ? 246 : 220) - (duplicate && c.location === DECK ? 70 : 0) +
      (summon && (tuner && !(type(c) & TUNER) && level(c) === 4 || synchro && !!(type(c) & TUNER) && level(c) === 4) ? 85 : 0) +
      (summon && c.location === SZ ? 42 : 0);
  }

  private revival(c: Card, source: number) {
    if (!monster(c) || !this.specialAllowed(c)) return BLOCK;
    if (source === C.scarlet) return c.code === C.eldlich ? 410 - 60 * this.m.drawCost(c.location) : BLOCK;
    if (KIDS.has(c.code)) return this.kidValue(c) + (c.location === DECK ? 35 : 0) -
      (this.taxed(c.location) ? 500 : this.m.drawCost(c.location) * 55);
    if (PLUNDER.has(c.code)) return this.sailorValue(c, true);
    if (c.code === C.eldlich) return 308;
    if (c.code === C.dpe) return 399;
    if (source === C.breakSword && PK.has(c.code)) return c.code === C.scales ? 330 : c.code === C.cloak ? 290 : 278;
    if (PK.has(c.code)) return c.code === C.scales ? 294 : 268;
    if (HORUS_BODIES.has(c.code)) return 246 - (this.coffin() && !this.m.revived.has(c.code) ? 66 : 0);
    return 115 + attack(c) / 30;
  }

  private material(c: Card, source: number, picked: readonly Card[], hint: number) {
    if (source === C.lavaGolem) return this.removal(c, 'send');
    if (source === C.zeus && type(c) & XYZ) return 340 + (c.overlays?.length ?? 0) * 55;
    if (source === C.typhon) return this.typhonMaterial(c);
    if (source === C.gustav && this.gustavLethal() && c.controller === 0 && c.location === MZ)
      return 310 + (GOLD_LAND.has(c.code) ? 60 : 0) - this.retain(c) / 5 - attack(c) / 100;
    if (FUSION_SOURCES.has(source) || source === C.verte) {
      if (source === C.pandemonium)
        return !KIDS.has(c.code) ? this.m.fusionTarget === C.butler ? BLOCK : this.fodder(c) :
          (c.location === MZ ? 365 : 295) + (this.m.fusionTarget === C.butler && c.code === C.rocksies ? -500 : 0) +
          (picked.some(x => x.code === c.code) ? -500 : 0);
      if (source === C.fusionDestiny || this.m.fusionTarget === C.dpe)
        return c.code === C.dasher || c.code === C.celestial ? 320 + (c.location === DECK ? 35 : 0) : BLOCK;
      if (source === C.brandedFusion && c.location === DECK) {
        if (c.code === C.albaz) return 410;
        if (c.code === C.eldlich && attribute(c) === LIGHT && !includes(this.gy, c.code)) return 330;
        if (HORUS_BODIES.has(c.code) && this.coffin() && !includes(this.gy, c.code)) return 323;
        if (c.code === C.waterEnchantress && !this.tokenUp() && this.girlSearchAvailable()) return 315;
        return 200 - this.retain(c) / 5;
      }
      if (this.m.fusionTarget && picked.length && !picked.some(x => this.fusionPair(this.m.fusionTarget, c, x))) return BLOCK;
      if (c.controller === 1) return this.removal(c, 'send') + 195;
      if (source === C.albaz && c.code === C.albaz) return 350;
      if (c.code === C.lubellion || c.code === C.albion && source === C.lubellion) return 289;
      if (c.code === C.albaz && c.location === GY) return 350;
    }
    if ((boss(c) || c.code === C.accesscode) && !disabled(c)) return -450;
    if (adventurer(c) && this.live(C.gryphon)) return -420;
    if (source === C.raider && this.raiderCanFinish(this.board.filter(x => face(x) && !boss(x)), [...picked, c]))
      return 490 - this.retain(c) / 6;
    if (source === C.bardiche && attribute(c) === DARK && linkRating(c) === 2 &&
        !picked.some(x => attribute(x) === DARK && linkRating(x) === 2)) return 378;
    if (source === C.sp && this.variant === 'pk_horus' && type(c) & EXTRA_TYPES &&
        !picked.some(x => !!(type(x) & EXTRA_TYPES))) return 310;
    if (source === C.accesscode && linkRating(c) > 0) return 270 + linkRating(c) * 55;
    if (source === C.bowWow && c.code === C.prankToken) return 455;
    if (source === C.almiraj && SAILORS.has(c.code)) return 280;
    if (source === C.blackbeard || SHIPS.has(source)) {
      if (c.code === C.whitebeard && !this.holdPlunderLock()) return 350;
      if (c.code === C.blackeyes && this.backrow.some(x => SAILORS.has(x.code))) return 335;
      if (c.code === C.bluebeard) return 295;
      if (SAILORS.has(c.code)) return 227 - (c.code === C.redbeard && !this.ours ? 35 : 0);
    }
    if (source === C.dodo || source === C.bowWow || source === C.meow) {
      if (c.code === C.meow || c.code === C.prankToken) return 412;
      if (c.code === C.dodo && source === C.bowWow) return 346;
      if (KIDS.has(c.code)) return 295 + this.kidValue(c) / 12;
    }
    if (PK.has(c.code)) return 235 + this.fodder(c) / 4;
    if (HORUS_BODIES.has(c.code)) {
      const strictR8 = hint === H.xyz && PRINTED[source]?.[1] === 8;
      if (!strictR8 && this.board.filter(x => HORUS_BODIES.has(x.code)).length === 2 && includes(this.extra, C.photonLord)) return 65;
      return 165 - attack(c) / 130;
    }
    return 120 + this.fodder(c) - attack(c) / 130;
  }

  private breakSwordRebuild(c: Card) {
    return this.gy.filter(x => PK.has(x.code) && level(x) === 3).length +
      (c.overlays?.filter(id => PK.has(id) && level(candidate(id, GY)) === 3).length ?? 0) >= 2;
  }

  private numberOneExtraValue(c: Card) {
    return (boss(c) ? 80 : 0) + publicFieldFollowupValue({ ...c, location: MZ, position: ATTACK }) + attack(c) / 100
      - publicGraveRemovalValue({ ...c, location: GY }) / 2;
  }

  private numberOneDestroyValue(c: Card) {
    const removal = this.removal(c, 'destroy', true);
    const damage = Math.floor(attack(c) / 2);
    if (removal <= 0 || c.location !== MZ || !face(c)) return removal;
    return removal + (damage >= this.state.lp[1] ? 3000 : damage / 30);
  }

  private selectionScore(c: Card, source: number, desc: number, hint: number, picked: readonly Card[], material: boolean): number {
    const loc = c.location, own = c.controller === 0;
    const i = effectIndex(source, desc);
    if (own && source === C.zeus && (i === 2 || hint === H.detach) &&
        [HAND, DECK, EXTRA].some(location => location === loc)) {
      return this.fodder({ ...c, location: OVERLAY }) - (loc === HAND ? 35 : 0) -
        (loc === EXTRA && boss(c) ? 120 : 0);
    }
    if (loc & OVERLAY || hint === H.detach) {
      const food = this.fodder({ ...c, location: OVERLAY });
      return source === C.arcRebellion && darkXyz(c) ? food - 280 : food;
    }
    if (!own && source === C.numberOne) {
      if (loc === EXTRA) return this.numberOneExtraValue(c);
      if (loc === GY) return publicGraveRemovalValue(c, this.frame);
      if (field(c) && (i === 2 || hint === H.destroy)) return this.numberOneDestroyValue(c);
    }
    if (loc === EXTRA && !material) {
      if (!own) return this.retain(c) + attack(c) / 40;
      if (!this.specialAllowed(c) && source !== C.mirrorjade && source !== C.accesscode) return BLOCK;
      if (source === C.superPoly) return this.liveSuperPoly(c.code) + (c.code === C.garura ? 20 : c.code === C.dragostapelia ? 17 : 0);
      if (source === C.mirrorjade) return this.mill(c, source);
      if (source === C.pandemonium) return c.code === C.butler && this.butlerReady() ? 448 : c.code === C.rocket && this.ours ? 290 : c.code === C.weather ? 230 : 10;
      if (source === C.brandedFusion) return (c.code === C.lubellion && includes(this.extra, C.mirrorjade) && this.hand.length ? 370 :
        c.code === C.albion ? 340 : c.code === C.lubellion ? 300 : 20);
      if (source === C.albaz || source === C.lubellion || source === C.albion) return c.code === C.mirrorjade ? 409 :
        c.code === C.lubellion || c.code === C.albion ? 300 : c.code === C.dragostapelia ? 280 : 100;
      if (source === C.fusionDestiny || source === C.verte) return c.code === C.dpe ? 399 : 95;
      if (source === C.ip) return c.code === C.sp ? 322 : c.code === C.unicorn ? 269 : 80;
      if (SHIPS.has(c.code)) {
        const sailor = this.board.find(x => x.code === source);
        const tag = sailor && [C.whitebeard, C.redbeard].some(x => x === source) ? this.shipTagValue(c, sailor) : 0;
        return Math.max(0, tag) + this.shipScore(c) + (this.matchingShips().some(x => x.code === c.code) ? 80 : 0);
      }
      return this.extraSummon(c);
    }
    if (material) return this.material(c, source, picked, hint);
    
    if (source === C.rite || source === C.waterEnchantress && (loc === DECK || loc === GY)) return this.searchValue(c, source);
    if ((source === C.journey || source === C.dracoback) && own && loc === MZ && (hint === H.equip || hint === H.toField))
      return adventurer(c) ? 450 : BLOCK;
    if (source === C.photonLord && loc === DECK) return this.retain(c);
    if (source === C.dingirsu && own && loc === BANISHED) return race(c) === 32 ? 320 : 0;
    if (source === C.bowWow && own && hint === effectId(C.meow, 0) && (this.live(C.butler) || this.bowCanSupplyButler()) &&
        (c.code === C.bowWow || c.code === C.meow)) return c.code === C.bowWow ? 470 : 90;
    if (source === C.meow && own && loc === GY || c.code === C.meow && own && (loc === GY || loc === MZ && face(c)) &&
      [C.butler, C.dodo, C.bowWow, C.rocket, C.weather].some(x => x === source)) return 425;
    if (source === C.savage && own && loc === GY) return linkRating(c) * 100 + attack(c) / 100;
    if (source === C.accesscode && own && (loc === GY || loc === MZ)) {
      if (hint === H.target || i === 0) return linkRating(c) * 100;
      if (c.code === C.accesscode || !linkRating(c)) return BLOCK;
      return loc === GY ? 290 - this.retain(c) / 10 : this.fodder(c);
    }
    if (source === C.breakSword && own && field(c) && hint === H.destroy) {
      if (c.code === C.breakSword) return this.breakSwordRebuild(c) ? 375 : 75;
      if (boss(c) || this.criticalBackrow(c)) return -420;
      return 180 + this.fodder(c);
    }
    if (source === C.bardiche && own && field(c) && hint === H.destroy)
      return c.code === C.breakSword && this.breakSwordRebuild(c) ? 52 : -450;
    if (source === C.cherubini && own && loc === MZ) return c.code === source ? 320 : this.retain(c);
    if (loc === DECK) {
      if (FUSION_SOURCES.has(source) && hint === H.fusion) return this.material(c, source, picked, hint);
      if (source === C.bardiche) return hint === H.set || PK_TRAPS.has(c.code) && hint !== H.send ? this.searchValue(c, source) : this.mill(c, source);
      if (hint === H.send || [C.sarcophagus, C.cherubini, C.foolish, C.gloves, C.fansies].some(x => x === source))
        return this.mill(c, source);
      if (hint === H.summon || source === C.scarlet && i !== 1 && !GOLD_LAND.has(c.code)) return this.revival(c, source);
      return this.searchValue(c, source);
    }
    if (!own && loc === GY) {
      if (source === C.called && calledEffectTarget(candidate(C.called, SZ), this.frame) === c.code) return 450;
      if (hint === H.summon || source === C.dharc || source === C.vampire) return this.revival(c, source);
      if (source === C.hapi) return publicGraveRemovalValue(c, this.context()) - 25;
      return Math.max(graveInterruptionTargetValue(c, this.frame), publicGraveRemovalValue(c, this.context()));
    }
    if (!own && field(c)) {
      if (source === C.fogBlade || source === C.veiler || source === C.imperm || source === C.droplet || source === C.dragostapelia) {
        const enemy = this.lastEnemy();
        if (source === C.droplet && this.idleFiend(c, enemy)) return -140;
        return publicNegationTargetValue(c, this.frame) + (enemy?.card === c.code && enemy.sequence === c.sequence ? 140 : 0);
      }
      if (source === C.sp && i !== 0 && picked.some(x => x.controller === 1)) return -420;
      const mode = hint === H.destroy || source === C.dpe || source === C.conquistador ? 'destroy' :
        hint === H.banish || [C.moerk, C.brann, C.fenrir, C.sp, C.mirrorjade, C.chaosAngel].some(x => x === source) ? 'banish' :
        hint === H.bounce || hint === H.control || [C.dracoback, C.unicorn, C.econ, C.typhon].some(x => x === source) ? 'return' : 'send';
      const target = ![C.dpe, C.dingirsu, C.mirrorjade, C.eldlich, C.conquistador, C.typhon].some(x => x === source);
      return this.removal(c, mode, target) + (source === C.nightmare && c.code === this.m.lastEnemySpecial ? 60 : 0);
    }
    if (!own) return this.retain(c);
    if (source === C.lys && loc === SZ && hint === H.summon && face(c) && PLUNDER.has(c.code))
      return c.code === C.blackbeard && !this.captainUp() ? 445 : SHIPS.has(c.code) ? 388 : this.sailorValue(c, true);
    if (hint === H.summon || source === C.eldlich && monster(c) && loc === HAND ||
        loc === GY && [C.scarlet, C.fogBlade, C.wing, C.vampire, C.dpe].some(x => x === source)) return this.revival(c, source);
    if (source === C.gryphon && loc === MZ) return adventurer(c) ? 400 : BLOCK;
    if (source === C.blackbeard && loc === MZ || source === C.redbeard && loc === MZ && hint !== H.summon) {
      if (source === C.redbeard) return SHIPS.has(c.code) && face(c) && !disabled(c) ? 360 + this.shipScore(c) / 4 : this.retain(c);
      if (c.code === C.blackbeard) return this.board.some(x => SAILORS.has(x.code) && !boss(x)) ? 230 : 360;
      return SAILORS.has(c.code) ? 390 - this.retain(c) / 4 : boss(c) || adventurer(c) ? -400 : 65;
    }
    if (loc === GY || loc === BANISHED) {
      if (source === C.hapi) return (type(c) & EXTRA_TYPES) ? 150 : 220 + this.retain(c) / 3;
      if (source === C.rocksies) return this.fodder(c);
      if (source === C.pranks && this.state.phase === END)
        return c.code === C.meow && !this.live(C.butler) && !this.live(C.bowWow) ? 315 : c.code === C.meow ? -350 :
          c.code === C.pandemonium && !includes(this.hand, c.code) ? 265 : this.kidValue(c);
      if (source === C.dodo || source === C.bowWow) {
        if (c.code === C.pandemonium && !includes(this.hand, c.code) && !includes(this.backrow, c.code)) return 415;
        if (c.code === C.pranks && !this.live(c.code) && !includes(this.hand, c.code))
          return source === C.dodo && this.recoverPranksBeforeBowWow() ? 465 : 320;
        const missing = (c.code === C.lampsies || c.code === C.dropsies || c.code === C.fansies) &&
          !includes([...this.hand, ...this.board, ...picked], c.code);
        return (missing ? 160 : 0) + this.kidValue(c);
      }
      if (BYSTIALS.has(source)) return this.fodder(c) - 25;
      if (PLUNDER.has(source)) return this.sailorValue(c, false);
      return this.searchValue(c, source);
    }
    if (source === C.breakSword && own && loc === MZ) return this.fodder(c);
    if (loc === HAND && this.variant === 'prankkids' &&
        (source === C.journey && hint === H.send || source === C.pranks && hint === H.discard || source === C.rocksies))
      return this.prankDiscardValue(c);
    if (loc === HAND && hint === H.discard && (source === C.shipyarrrd || source === C.bluebeard))
      return this.plunderCycleCost(c);
    if (loc === HAND && hint === H.send && source === C.journey && this.variant === 'pk_horus' &&
        !this.hand.some(x => PK.has(x.code) && !slot(x, c)) &&
        !this.board.some(x => PK.has(x.code)) && !this.gy.some(x => x.code === C.scales) &&
        (c.code === C.scales || c.code === C.boots)) return this.fodder(c) - 110;
    if (source === C.lubellion && loc === HAND) return this.fodder(c);
    if (source === C.walls && loc === HAND) return this.fodder(c) - (HORUS_BODIES.has(c.code) ? 130 : 0);
    if (source === C.goldenhair && (loc === HAND || field(c))) {
      if (c.code === C.whitebeard && this.holdPlunderLock()) return -350;
      return this.fodder(c) + (loc === SZ && SAILORS.has(c.code) ? 40 : 0);
    }
    if (source === C.shipyarrrd && loc === SZ && SAILORS.has(c.code)) return this.sailorValue(c, false);
    if (source === C.dpe && field(c)) {
      if (c.code === C.dpe) return 148;
      if (this.criticalBackrow(c) || boss(c)) return -420;
      return 168 + this.fodder(c);
    }
    if (source === C.eldlich && loc === SZ) return this.criticalBackrow(c) ? -460 : this.fodder(c) + (c.code === C.cursed ? 125 : 0);
    if (source === C.droplet && loc === SZ && this.criticalBackrow(c)) return -460;
    if (source === C.sp && i !== 0 && picked.some(x => x.controller === 0)) return -420;
    if (source === C.sarcophagus || source === C.imsety && loc === HAND) {
      const shared = horusSelection(c, source, hint, this.frame, this.horusContext());
      if (this.variant === 'pk_horus' && loc === HAND && c.code === C.rota && this.canSearch() &&
          !this.hand.some(x => !slot(x, c) && (PK.has(x.code) || x.code === C.rota)) &&
          this.library.some(x => PK.has(x.code))) return -180;
      return (shared ?? 0) / 4 + this.fodder(c);
    }
    const guard = guardBossCostScore(c, source, x => boss(x));
    if (guard !== undefined) return guard;
    return this.fodder(c);
  }

  private selectCards() {
    const p = this.p;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const { code: rawCode, desc, opponent } = this.source();
    const hint = Number(p.hint) || this.m.hint;
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 || p.opcode !== 20 && max < min)
      return this.fail(`invalid selection bounds ${min}.. ${max}`);
    const priorIp = this.m.ipLinkMaterials;
    const ipContinuation = p.opcode === 26 && !opponent && !!priorIp &&
      selected.length === priorIp.chosen.length && selected.every(c => priorIp.chosen.some(x => slot(x, c))) &&
      (!rawCode || rawCode === C.ip || rawCode === priorIp.target) &&
      pool.every(c => c.location === MZ);
    const ipFirstRound = p.opcode === 26 && !opponent && rawCode === C.ip &&
      pool.length > 0 && pool.every(c => c.location === MZ);
    const code = ipContinuation && priorIp!.target ? priorIp!.target :
      ipFirstRound && this.m.ipLinkTarget ? this.m.ipLinkTarget : rawCode;
    const attacking = this.m.intent?.kind === 'attack' || hint === H.attack;
    if (p.opcode === 15 && !opponent && attacking && isBattleAttackTargetPrompt(this.ours, this.battle, this.frame.chains.length, min, max, pool)) {
      const current = this.m.lastAttacker;
      const attacker = current ? this.board.find(c => slot(c, current)) ?? current :
        this.board.find(c => !!((c.position ?? 0) & ATTACK));
      if (!attacker) return this.fail('battle target without an observed attacker');
      const best = ranked(pool, c => this.battleTarget(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${nameOf(best.item.code)} for ${nameOf(attacker.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, `Cancel attack · no safe target for ${nameOf(attacker.code)}`, attacker.code);
      const required = ranked(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [required.index] }, `Required attack target ${nameOf(required.item.code)} · minimize projected loss`, required.item.code);
    }
    if (p.opcode === 15 && !opponent && code === C.sp && effectIndex(code, desc) !== 1 && p.cancelable &&
        pool.length > 0 && pool.every(c => field(c))) {
      const hasWorthwhileField = pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) > 0);
      if (pool.every(c => c.controller === 0) || !hasWorthwhileField && this.foeGy.length > 0)
        return this.emit({ cancel: true }, 'Advance S:P Little Knight field-first prompt to GY targets', code);
    }
    const explicitMaterial = [H.fusion, H.synchro, H.xyz, H.link, H.tribute].includes(hint);
    const materialGuard = isMaterialSelectionPrompt(p.opcode, code, pool, NON_MATERIAL, FUSION_SOURCES);
    const inherentSummon = !opponent && this.m.intent?.kind === 'extra' && this.m.intent.card.code === code;
    const unhintedMaterials = inherentSummon && !hint && (!pool.length || pool.some(c => c.location === MZ));
    const material = ipContinuation || ipFirstRound || explicitMaterial || p.opcode === 20 || unhintedMaterials || materialGuard &&
      (inherentSummon || FUSION_SOURCES.has(code) && hint !== H.discard && hint !== H.send &&
        (pool.length > 0 && pool.every(c => c.location === MZ) || p.opcode === 26) ||
        !code && hint === 0 && pool.some(c => c.location === MZ));
    const label = `${material ? 'Materials' : 'Selection'} for ${nameOf(code)} · hint ${hint || 'none'}`;
    const clearIp = () => { this.m.ipLinkMaterials = undefined; this.m.ipLinkTarget = 0; };
    const cancel = (reason: string) => {
      if (material && inherentSummon) this.m.cancelExtraSummon(this.state, code);
      if (ipContinuation || ipFirstRound) clearIp();
      return this.emit({ cancel: true }, `Cancel ${label} · ${reason}`, code);
    };
    const targets = selected.length ? selected : material && FUSION_SOURCES.has(code) ? this.m.selected : [];
    const score = (c: Card, picked = targets) => this.selectionScore(c, code, desc, hint, picked, material);
    const order = ranked(pool, c => score(c));
    if (p.opcode === 20) {
      const indices = this.tribute(pool, min, max, c => score(c));
      return this.emit({ indices }, `Tribute ${indices.map(i => this.targetName(pool[i])).join(', ')} for ${nameOf(code)}`, code);
    }
    if (p.opcode === 26) {
      const paired = code === C.sp && effectIndex(code, desc) !== 0 ||
        code === C.breakSword && hint === H.destroy;
      const best = order[0];
      if (p.finishable && (material || !best || selected.length >= max ||
        paired && (shouldStopPairedUnselect(selected, pool, boss) ||
          selected.some(x => x.controller === 0) && selected.some(x => x.controller === 1)) ||
        selected.length >= min && best.score <= 0)) {
        if (ipContinuation || ipFirstRound) clearIp();
        return this.emit({ cancel: true }, `Finish ${label} · ${selected.length} selected`, code);
      }
      if (!best) {
        if (p.cancelable && selected.length === 0 && (code || hint))
          return cancel('no offered candidate');
        return this.fail('toggle prompt has no available selection or finish');
      }
      if (p.cancelable && !p.finishable && selected.length === 0 && best.score <= -300 && (code || hint))
        return cancel('preserve protected resources');
      if (ipContinuation || ipFirstRound) {
        this.m.ipLinkMaterials = { target: code || C.ip, chosen: [...selected, best.item] };
      } else if (rawCode === C.ip && !opponent && best.item.location === EXTRA && (type(best.item) & LINK)) {
        this.m.ipLinkTarget = best.item.code;
        this.m.ipLinkMaterials = { target: best.item.code, chosen: [] };
      }
      return this.emit({ indices: [best.index] }, `${label} · pick ${this.targetName(best.item)}`, best.item.code);
    }
    if (code === C.evenly && (opponent || this.frame.chains.some(x => x.owner === 1 && x.card === code)) &&
        pool.every(c => c.controller === 0 && field(c))) {
      if (pool.length < min) return this.fail('insufficient native Evenly Matched choices');
      const loss = (removed: Card[]) => {
        const kept = [...this.board, ...this.backrow].filter(c => !removed.some(x => slot(c, x)));
        return removed.reduce((sum, c) => sum + this.retain(c) + (boss(c) && face(c) ? 280 : 0), 0) -
          (kept.some(c => c.code === C.gryphon) && kept.some(adventurer) ? 250 : 0) -
          (kept.some(c => c.code === C.journey) && kept.some(adventurer) ? 90 : 0);
      };
      const groups: { indices: number[]; loss: number }[] = [];
      const visit = (start: number, indices: number[]) => {
        if (indices.length === min) { groups.push({ indices, loss: loss(indices.map(i => pool[i])) }); return; }
        for (let i = start; i <= pool.length - (min - indices.length); i++) visit(i + 1, [...indices, i]);
      };
      visit(0, []);
      return this.emit({ indices: groups.sort((a, b) => a.loss - b.loss)[0].indices }, 'Preserve the strongest remaining field', code);
    }
    if (pool.length < min) return this.fail(`selection requires ${min} of ${pool.length} offered cards`);
    if (rawCode === C.ip && !opponent && min === 1 && pool.every(c => c.location === EXTRA)) {
      const chosen = order[0];
      if (type(chosen.item) & LINK) {
        this.m.ipLinkTarget = chosen.item.code;
        this.m.ipLinkMaterials = { target: chosen.item.code, chosen: [] };
      }
      return this.emit({ indices: [chosen.index] }, `${label} · pick ${this.targetName(chosen.item)}`, chosen.item.code);
    }
    let count = min;
    if (code === C.droplet && !opponent && pool[0]?.controller === 0) {
      const enemy = this.lastEnemy();
      const useful = this.foes.filter(x => face(x) && !disabled(x) &&
        !this.idleFiend(x, enemy) &&
        (attack(x) >= 2400 || publicNegationTargetValue(x, this.frame) >= 85)).length;
      count = Math.max(min, Math.min(max, useful, order.filter(x => x.score >= 0).length));
    }
    if (code === C.heavyStormDuster && pool.every(x => x.controller === 1)) count = Math.min(max, pool.length);
    const indices: number[] = [];
    let remaining = [...pool.keys()];
    if (material && code === C.superPoly && count === 2 && this.m.fusionTarget && targets.length === 0) {
      const pairs = pool.flatMap((a, index) => pool.slice(index + 1).flatMap((b, offset) =>
        this.fusionPair(this.m.fusionTarget, a, b) ? [{ indices: [index, index + offset + 1], score: score(a, []) + score(b, []) }] : []));
      const best = pairs.sort((a, b) => b.score - a.score)[0];
      if (best) indices.push(...best.indices);
    }
    while (indices.length < count) {
      const next = ranked(remaining, index => score(pool[index], [...targets, ...indices.map(i => pool[i])]))[0];
      if (!next) return this.fail(`insufficient candidates for ${label}`);
      indices.push(next.item);
      remaining = remaining.filter(i => i !== next.item);
    }
    const picked = indices.map(i => pool[i]);
    if (p.cancelable && picked.length && picked.every(c => score(c) <= -300) && (code || hint))
      return cancel('preserve protected resources');
    if (FUSION_SOURCES.has(code) && picked.length === 1 && picked[0].location === EXTRA && !material) {
      this.m.fusionTarget = picked[0].code;
      this.m.selected = [];
    } else {
      this.m.selected = material && FUSION_SOURCES.has(code) ? [...targets, ...picked] : picked;
    }
    return this.emit({ indices }, `${label} · ${picked.map(c => this.targetName(c)).join(', ') || 'choose none'}`, picked[0]?.code);
  }

  private targetName(c: Card) { return `${c.controller === 0 ? 'own' : 'opponent'} ${nameOf(c.code)}`; }

  private tribute(pool: readonly Card[], min: number, max: number, score: (c: Card) => number) {
    type Group = { indices: number[]; score: number; weight: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, weight: 0 }]]);
    for (const [index, c] of pool.entries()) {
      const next = new Map(groups);
      for (const g of groups.values()) {
        if (g.indices.length >= max) continue;
        const weight = Math.min(min, g.weight + (c.tribute ?? 1));
        const indices = [...g.indices, index];
        const value = g.score + score(c);
        const key = `${indices.length}:${weight}`;
        if (value > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, score: value, weight });
      }
      groups = next;
    }
    // Extra tributes consume bodies even when their individual material score is high.
    const best = ranked([...groups.values()].filter(g => g.weight >= min), g => g.score - g.indices.length * 170)[0];
    if (!best) return this.fail(`no native tribute group reaches release value ${min}`);
    return best.item.indices;
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode ?? 0;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1)
      return this.fail('malformed native sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const limit = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (p.max || pool.length));
    const source = this.source().code;
    type Group = { indices: number[]; total: number; floor: number; least: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const a = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const b = parameter & 0x80000000 ? a : parameter >>> 16 || a;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= limit) continue;
        for (const amount of mode === 0 && a !== b ? [a, b] : [Math.max(a, b)]) {
          const total = g.total + amount, floor = g.floor + Math.min(a, b), least = Math.min(g.least, a, b);
          if (mode === 0 ? total > target : floor - least >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.material(c, source, [], H.synchro));
          const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, total, floor, least, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.total >= target :
      g.total === target && (g.indices.length >= (p.min ?? 0) || !g.indices.length && mandatory.length))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) return this.fail(`no legal material group for native sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${nameOf(source)} · ${best.indices.map(i => nameOf(pool[i].code)).join(', ')}`, source);
  }

  private places() {
    const code = this.source().code || this.m.lastSummoned?.code || 0;
    const rawCount = this.p.count ?? 1;
    const count = Math.max(1, rawCount);
    const order = ranked(this.p.places ?? [], place => {
      if (this.p.opcode === 24) return (place.controller === 1 ? 30 : 0) + (place.location === MZ ? 15 : 0) - Math.abs(place.sequence - 2);
      if (place.controller === 1) return -50;
      if (place.location === MZ) {
        const c = code ? candidate(code, MZ) : this.m.lastSummoned ?? candidate(0, MZ);
        if (type(c) & LINK && place.sequence >= 5) return 70;
        const linkBonus = this.board.some(x => x.code === C.bardiche &&
          (x.sequence === 5 && [0, 2].includes(place.sequence) || x.sequence === 6 && [2, 4].includes(place.sequence)));
        return 30 - Math.abs(place.sequence - 2) + (linkBonus ? 30 : 0);
      }
      if (place.location === SZ && place.sequence === 5 && [C.place, C.shipyarrrd, C.walls].some(x => x === code)) return 65;
      if (place.location === SZ && this.m.impermColumns.has(place.sequence)) return -100;
      const oppositeSet = this.foeBackrow.some(x => x.sequence === 4 - place.sequence && !face(x));
      return 25 - Math.abs(place.sequence - 2) - (oppositeSet ? 15 : 0);
    });
    if (!Number.isInteger(rawCount) || rawCount < 0 || order.length < count) return this.fail(`invalid native place count ${rawCount}`);
    const selected = order.slice(0, count);
    return this.emit({ indices: selected.map(x => x.index) }, `Choose native zone(s) ${selected.map(x => `${x.item.controller}/${x.item.location}/${x.item.sequence}`).join(', ')}`, code);
  }

  private position() {
    const code = resolvePromptCardCode(this.p) || this.m.lastSummoned?.code || this.m.intent?.card.code || 0;
    const c = this.m.intent?.card.code === code ? this.m.intent.card : candidate(code, MZ);
    const shipyardBonus = this.variant === 'plunder' && PLUNDER.has(code) && this.live(C.shipyarrrd) ?
      500 * this.backrow.filter(x => x.sequence < 5 && face(x) && PLUNDER.has(x.code)).length : 0;
    const attacker = shipyardBonus ? { ...c, attack: Math.max(attack(c), (c.baseAttack ?? PRINTED[code]?.[4] ?? attack(c)) +
      shipyardBonus) } : c;
    const canAttack = this.ours && this.state.turn > 1 && this.state.phase === MP1 && this.safeAttack(attacker);
    const wanted = c.code === C.bagooska && this.ours && !this.foes.length || c.code === C.gryphon && !canAttack ? DEFENSE :
      type(c) & LINK || canAttack ? ATTACK : publicBattlePosition(c, this.cards, false);
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => this.p.choices?.some(o => o.value === pos));
    if (value === undefined) return this.fail('no offered position');
    return this.emit({ value }, `Position ${value} for ${nameOf(code)}`, code);
  }

  private counters() {
    const { count } = this.p;
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    if (count === undefined || !Number.isInteger(count) || count < 0) return this.fail('malformed counter count');
    const counts = pool.map(() => 0);
    let remaining = count;
    for (const { index, item } of ranked(pool, c => c.controller === 1 ? 200 + this.retain(c) : -this.retain(c))) {
      const available = item.available ?? 0;
      if (!Number.isInteger(available) || available < 0) return this.fail('malformed counter capacity');
      counts[index] = Math.min(available, remaining);
      remaining -= counts[index];
    }
    if (remaining) return this.fail('native counter capacities cannot meet the requested count');
    return this.emit({ counts }, `Allocate ${count} counters within native capacities`);
  }

  private declareFlags() {
    const { code } = this.source();
    const count = this.p.count ?? 1;
    const valueOf = this.p.opcode === 140 ? race : attribute;
    const order = ranked(this.p.choices ?? [], o => {
      if (this.p.opcode === 141 && (code === C.jord || code === C.fiend))
        return this.synergyAttribute(o.value) + (code === C.fiend && this.gy.some(x => SAILORS.has(x.code) && attribute(x) !== o.value) ? 18 : 0);
      const own = this.board.filter(x => face(x) && valueOf(x) & o.value);
      const foes = this.foes.filter(x => face(x) && valueOf(x) & o.value);
      return code === C.mudragon ? own.reduce((sum, c) => sum + this.retain(c) / 4, 0) - foes.length * 23 :
        foes.length * 35 - own.length * 18;
    });
    if (!Number.isInteger(count) || count < 1 || order.length < count) return this.fail('invalid native race/attribute options');
    const best = order.slice(0, count);
    if (this.p.opcode === 141 && (code === C.fiend || code === C.jord)) this.m.declaredAttribute = best[0].item.value;
    return this.emit({ indices: best.map(x => x.index) }, `Declare ${this.p.opcode === 141 ? 'attribute' : 'race'} for ${nameOf(code)}`, code);
  }

  private declareCard() {
    const { code } = this.source();
    const enemy = this.lastEnemy();
    if (code === C.crossout && enemy && includes(this.library, enemy.card)) {
      const declared = this.p.announceCards?.find(c => c.code === enemy.card) ?? candidate(enemy.card, DECK);
      if (this.matchesDeclaration(declared, this.p.filters ?? []))
        return this.emit({ value: declared.code }, `Declare ${nameOf(enemy.card)} to answer opposing chain`, enemy.card);
    }
    const filters = this.p.filters ?? [];
    const pool = (this.p.announceCards ?? [...this.cards, ...this.library]).filter(c => c.code > 0 &&
      !c.alias && !token(c) && this.matchesDeclaration(c, filters));
    const choice = ranked(pool, c => {
      const id = artworkCode(c.code);
      return (enemy?.card === id ? 170 : 0) + this.foes.filter(x => x.code === id && face(x)).length * 100 +
        this.foeGy.filter(x => x.code === id).length * 25 - this.hand.filter(x => x.code === id).length * 60;
    })[0];
    if (!choice) return this.fail('native announcement yielded no declarable card');
    return this.emit({ value: choice.item.code }, `Declare ${nameOf(artworkCode(choice.item.code))}`, artworkCode(choice.item.code));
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
      else if ((op & 0xffff0000) === 0x40000000) return this.fail(`unsupported announcement operator ${op}`);
      else stack.push(op | 0);
    }
    if (stack.length !== 1) return this.fail('malformed announcement filter');
    return stack[0] !== 0;
  }

  answer(): Decision {
    if (this.p.retry || this.p.player !== undefined && this.p.player !== 0) return this.fail('invalid prompt owner or native RETRY');
    switch (this.p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.effectYesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.selectCards();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const cards = (this.p.cards ?? []).map(c => this.detail(c));
        const sorted = ranked(cards, c => this.p.opcode === 21 ? this.triggerOrder(c.description || effectId(c.code, 0)) :
          this.searchValue(c, this.source().code));
        if (!sorted.length) return this.fail('empty native sort');
        return this.emit({ indices: sorted.map(c => c.index) }, this.p.opcode === 21 ? 'Order simultaneous chain effects' : 'Order cards by follow-up value');
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const scissors = this.p.choices?.find(o => o.value === 2);
        if (!scissors) return this.fail('missing opening rock-paper-scissors response');
        return this.emit({ value: scissors.value }, 'Opening rock-paper-scissors · scissors');
      }
      case 140: case 141: return this.declareFlags();
      case 142: return this.declareCard();
      case 143: {
        const best = ranked(this.p.choices ?? [], o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length)[0];
        if (!best) return this.fail('missing native number choice');
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: return this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`BravePilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class BravePilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: BraveDeck;
  private readonly memory = new Memory();

  constructor(deck: BraveDeck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    view.prompt!.announceCards = state.prompt.announceCards;
    this.memory.observe(view, history);
    const planned = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt!, this.memory, this.deck).answer();
    this.memory.decisions++;
    this.memory.trace.push({ turn: state.turn, opcode: state.prompt.opcode, reason: planned.reason, code: planned.code });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return planned;
  }

  status() {
    const m = this.memory;
    return {
      program: 'brave' as const, variant: variantOf(this.deck), turn: m.turn, decisions: m.decisions,
      locks: { rite: m.riteLock, waterCommitted: m.waterCommitted, normalEffectUsed: m.normalEffectUsed,
        plunderOnly: m.plunderOnly, fiendExtraOnly: m.fiendExtraOnly, darkOnly: m.darkOnly, zombieOnly: m.zombieOnly,
        prankOnly: m.prankOnly, fusionExtraOnly: m.fusionExtraOnly, heroOnly: m.heroOnly, summonLocked: m.summonLocked,
        searchLocked: m.searchLocked },
      trace: [...m.trace],
    };
  }
}
