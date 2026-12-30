import { CardPolicy } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  GENERIC_HANDTRAPS, SHARED_LOC, SHARED_POS,
  guardBossCostScore, guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon,
  guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, GuardrailPrompt, NativeMessage } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicNegationTargetValue,
} from './SharedPublicEffects.ts';
import type { PublicEffect } from './SharedPublicEffects.ts';
import { DRAW_HAND_TRAPS, drawHandTrapScore, isDrawTax, type UtilityCard } from './SharedUtilityPolicy.ts';
import { solveSelectSum as selectNativeSum } from './SharedPilotGuardrails.ts';

export const AG_CARDS = {
  // Core Ancient Gear Main Deck
  golem: 83104731, // 古代的机械巨人
  darkGolem: 64603182, // 古代的机械暗黑巨人
  wyvern: 17663375, // 古代的机械飞龙
  frame: 1278431, // 古代的机械素体
  box: 60953949, // 古代的机械箱
  statue: 32762201, // 古代的机械像
  commander: 27483935, // 古代的机械司令
  tanker: 91098230, // 古代的机械战车兵
  dragon: 75892194, // 古代的机械龙
  advance: 4064925, // 古代的进军
  geartown: 37694547, // 齿车街
  catapult: 44052074, // 古代的机械射出机
  fortress: 70147689, // 古代的机械要塞
  fusion: 64061284, // 古代的机械融合
  duel: 53541822, // 古代的机械竞斗

  // Core Ancient Gear Extra Deck
  ballista: 10547580, // 古代的机械弩士
  chaosGiant: 51788412, // 古代的机械混沌巨人
  ultimateGolem: 12652643, // 古代的机械究极巨人
  megatonGolem: 37663536, // 古代的机械超巨人
  howitzer: 87182127, // 古代的机械魔神

  // Trains / Earth Machine / Therion / Clockwork Sub-engines
  regulus: 10604644, // 兽带斗神“王者”轩辕十四
  clockworkNight: 84797028, // 机械驱动之夜
  clockworkKnight: 41739381, // 机械驱动的骑士
  urgentSchedule: 25274141, // 紧急行车时间表
  specialSchedule: 52782439, // 特别行车时间表
  revolvingSwitchyard: 76136345, // 回转调车
  derricrane: 13647631, // 重机货列车 起重货车
  bulletTrain: 45116390, // 重装骑士 通天双层列车
  nightExpressKnight: 81101309, // 夜光列车 蓝色旅人列车
  scrapRecycler: 4334811, // 废铁回收员
  tapeMeasureKnight: 43471513, // 钢卷尺骑士
  karakuriFrog: 23384666, // 机巧蛙-磐盾多迩具久
  gustavMax: 56910167, // 超重型炮塔列车 古斯塔夫最大炮
  liebe: 38354018, // 超重型炮塔列车 冲天火箭炮
  gustavRocket: 92359409, // 超重型炮塔列车 古斯塔夫火箭大炮
  cyberDragonNova: 58069384, // 电子龙·新星
  cyberDragonInfinity: 10443957, // 电子龙·无限
  sargas: 11132674, // 巨大喷流“冠军”尾宿五
  merrymaker: 48285768, // 护宝炮妖欢乐制造机
  qliphortGenius: 22423493, // 机壳守护神 路径灵

  // Super Poly & Fusion Extra Deck
  superPoly: 48130397, // 超融合
  garura: 11765832, // 共命之翼 迦楼罗
  mudragon: 54757758, // 沼地的泥龙王
  starvingVenom: 41209827, // 凶饿毒融合龙
  fourHeavensVenom: 27118421, // 四天之龙 凶饿毒融合龙
  dragostapelia: 69946549, // 捕食植物 犀角龙
  triphyoverutum: 79864860, // 捕食植物 露松藤三头龙
  ambulo: 70369116, // 捕食植物 食虫粉衣凤梨森蚺
  proxyFMagician: 12450071, // 代理F魔术师
  crossSheep: 50277355, // 交织绵羊

  // Generic Extra & Staples & Handtraps
  spLittleKnight: 29301450, // S：P小夜骑士
  ipMasquerena: 65741786, // I：P百变莱娜
  wpNight: 4993187, // W：P变幻舞夜
  ggGamer: 15778492, // 玩游戏玩家GG
  baguoska: 90590303, // No.41 泥睡魔兽 睡梦貘
  dugares: 66011101, // No.60 刻不知之杜加雷斯
  tyPhon: 93039339, // 灾厄之星 提·丰
  ash: 14558127, // 灰流丽
  maxx: 23434538, // 增殖的G
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  droll: 94145021, // 小丑与锁鸟
  imperm: 10045474, // 无限泡影
  calledBy: 24224830, // 墓穴的指名者
  crossout: 65681983, // 抹杀之指名者
  droplet: 24299458, // 禁忌的一滴
  ttt: 25311006, // 三战之才
  lightningStorm: 14532163, // 闪电风暴
  harpiesFeatherDuster: 18144506, // 鹰身女妖的羽毛扫
  heavyStorm: 19613556, // 大风暴
  purulia: 84192580, // 欢聚友伴·扑扑海月水母
  overloadFusion: 3659803, // 超载融合
  forbiddenCrown: 98829635, // 禁忌的圣冠
  dominusPurge: 97045737, // 圣王的粉碎
  jizukiru: 63941210, // 坏星坏兽 席兹奇埃鲁
  citadel: 87074380, // 机甲上校
  phantasmGate: 33017964, // 幻魔之扉
  limiterRemoval: 23171610, // 限制解除
} as const;

const C = AG_CARDS;
const LOC = SHARED_LOC;
const POS = SHARED_POS;

const MAIN1 = 0x04;
const BATTLE_START = 0x08;
const BATTLE = 0x80;
const MAIN2 = 0x100;
const END = 0x200;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_FUSION = 0x40;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;

export type AncientGearDeck = {
  main: number[];
  extra: number[];
  side?: number[];
};

export type Card = GuardrailCard & {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  type?: number;
  level?: number;
  rank?: number;
  link?: number;
  attack?: number;
  defense?: number;
  baseAttack?: number;
  race?: number;
  attribute?: number;
  disabled?: boolean;
  description?: number;
  value?: number;
  parameter?: number;
  available?: number;
  materials?: number;
  overlays?: Card[];
  status?: number;
  equipped?: boolean;
  equipTarget?: { controller: number; location: number; sequence: number };
  direct?: boolean;
};

export type PlaceEntry = {
  index: number;
  controller: number;
  location: number;
  sequence: number;
};

export type Choice = {
  index?: number;
  value: number;
  label: string;
  code?: number;
  card?: Card;
  description?: number;
  descriptionId?: number;
};

export type Prompt = GuardrailPrompt & {
  opcode: number;
  player?: number;
  retry?: boolean;
  cancelable?: boolean;
  finishable?: boolean;
  min?: number;
  max?: number;
  count?: number;
  sum?: number;
  target?: number;
  hint?: number | string;
  mode?: number;
  code?: number;
  description?: number;
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  choices?: Choice[];
  positions?: number[];
  places?: Array<number | PlaceEntry>;
  announceCards?: Card[];
  activatable?: Card[];
  summonable?: Card[];
  spsummonable?: Card[];
  msetable?: Card[];
  ssetable?: Card[];
  reposable?: Card[];
  attackable?: Card[];
  toBattle?: boolean;
  toEnd?: boolean;
  toMain2?: boolean;
};

export type State = {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: [number, number];
  cards: Card[];
  prompt?: Prompt | null;
};

export type Decision = {
  code: number;
  answer: Record<string, unknown>;
  reason: string;
};

type Trace = { code: number; reason: string; turn: number; opcode: number };

type ChainLink = {
  index: number;
  code: number;
  controller: number;
  location: number;
  sequence: number;
  desc: number;
  negated?: boolean;
  solved?: boolean;
};

function integer(v: unknown, min = -Infinity, max = Infinity): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
}

function validCard(c: unknown): c is Card {
  if (!c || typeof c !== 'object') return false;
  const x = c as Partial<Card>;
  return integer(x.code, 0) && integer(x.controller, 0, 1) && integer(x.location, 0) && integer(x.sequence, 0);
}

const ATTR_EARTH = 0x1;
const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;
const EFFECT = 0x20;
const TOKEN = 0x4000;
const CONTINUOUS_SPELL = 0x20002;
const RACE_MACHINE = 0x20;

// [type, level/rank/link, attribute, race, atk, def]
const CARD_META: Record<number, readonly [number, number, number, number, number, number]> = {
  [C.golem]: [0x21, 8, ATTR_EARTH, RACE_MACHINE, 3000, 3000],
  [C.darkGolem]: [0x21, 8, ATTR_EARTH, RACE_MACHINE, 3000, 3000],
  [C.wyvern]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 1700, 1200],
  [C.frame]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 1600, 500],
  [C.box]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 500, 2000],
  [C.statue]: [0x21, 2, ATTR_EARTH, RACE_MACHINE, 500, 800],
  [C.commander]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 500, 2000],
  [C.tanker]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 1300, 1300],
  [C.dragon]: [0x21, 5, ATTR_EARTH, RACE_MACHINE, 500, 2500],
  [C.advance]: [0x20002, 0, 0, 0, 0, 0],
  [C.geartown]: [0x80002, 0, 0, 0, 0, 0],
  [C.catapult]: [0x2, 0, 0, 0, 0, 0],
  [C.fortress]: [0x20002, 0, 0, 0, 0, 0],
  [C.fusion]: [0x2, 0, 0, 0, 0, 0],
  [C.duel]: [0x20004, 0, 0, 0, 0, 0],
  [C.ballista]: [0x4000021, 2, ATTR_EARTH, RACE_MACHINE, 1500, 0],
  [C.chaosGiant]: [0x61, 10, ATTR_DARK, RACE_MACHINE, 4500, 3000],
  [C.ultimateGolem]: [0x61, 10, ATTR_EARTH, RACE_MACHINE, 4400, 3400],
  [C.megatonGolem]: [0x61, 9, ATTR_EARTH, RACE_MACHINE, 3300, 3300],
  [C.howitzer]: [0x61, 8, ATTR_EARTH, RACE_MACHINE, 1000, 1800],
  [C.regulus]: [0x21, 8, ATTR_EARTH, RACE_MACHINE, 2800, 1600],
  [C.clockworkNight]: [0x20002, 0, 0, 0, 0, 0],
  [C.clockworkKnight]: [0x4000021, 1, ATTR_EARTH, RACE_MACHINE, 500, 0],
  [C.urgentSchedule]: [0x10002, 0, 0, 0, 0, 0],
  [C.specialSchedule]: [0x2, 0, 0, 0, 0, 0],
  [C.revolvingSwitchyard]: [0x80002, 0, 0, 0, 0, 0],
  [C.derricrane]: [0x21, 10, ATTR_EARTH, RACE_MACHINE, 2800, 2000],
  [C.bulletTrain]: [0x21, 10, ATTR_EARTH, RACE_MACHINE, 500, 3000],
  [C.nightExpressKnight]: [0x21, 10, ATTR_EARTH, RACE_MACHINE, 2500, 2500],
  [C.scrapRecycler]: [0x21, 3, ATTR_EARTH, RACE_MACHINE, 900, 1200],
  [C.tapeMeasureKnight]: [0x21, 4, ATTR_EARTH, RACE_MACHINE, 1800, 500],
  [C.karakuriFrog]: [0x21, 3, ATTR_EARTH, RACE_MACHINE, 1450, 1450],
  [C.gustavMax]: [0x800021, 10, ATTR_EARTH, RACE_MACHINE, 3000, 3000],
  [C.liebe]: [0x800021, 10, ATTR_EARTH, RACE_MACHINE, 3800, 3000],
  [C.gustavRocket]: [0x800021, 10, ATTR_EARTH, RACE_MACHINE, 5000, 3000],
  [C.cyberDragonNova]: [0x800021, 5, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.cyberDragonInfinity]: [0x800021, 6, ATTR_LIGHT, RACE_MACHINE, 2100, 1600],
  [C.sargas]: [0x800021, 8, 0x4, RACE_MACHINE, 2800, 1500],
  [C.merrymaker]: [0x800021, 4, 0x4, RACE_MACHINE, 1100, 2000],
  [C.qliphortGenius]: [0x4000021, 2, ATTR_EARTH, RACE_MACHINE, 1800, 0],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.garura]: [0x61, 6, ATTR_DARK, 0x200, 1500, 2400],
  [C.mudragon]: [0x61, 4, 0x2, 0x800000, 1900, 1600],
  [C.starvingVenom]: [0x61, 8, ATTR_DARK, 0x2000, 2800, 2000],
  [C.fourHeavensVenom]: [0x61, 8, ATTR_DARK, 0x2000, 2800, 2000],
  [C.dragostapelia]: [0x61, 8, ATTR_DARK, 0x400, 2700, 1900],
  [C.triphyoverutum]: [0x61, 9, ATTR_DARK, 0x400, 3000, 3000],
  [C.ambulo]: [0x4000021, 2, ATTR_DARK, 0x400, 500, 0],
  [C.proxyFMagician]: [0x4000021, 2, 0x4, 0x1000000, 1400, 0],
  [C.crossSheep]: [0x4000021, 2, ATTR_EARTH, 0x4000, 700, 0],
  [C.spLittleKnight]: [0x4000021, 2, ATTR_DARK, 0x1, 1600, 0],
  [C.ipMasquerena]: [0x4000021, 2, ATTR_DARK, 0x1000000, 800, 0],
  [C.wpNight]: [0x4000021, 3, ATTR_DARK, 0x1000000, 2400, 0],
  [C.ggGamer]: [0x800021, 4, ATTR_EARTH, RACE_MACHINE, 2600, 2000],
  [C.baguoska]: [0x800021, 4, ATTR_EARTH, 0x8, 2100, 2000],
  [C.dugares]: [0x800021, 4, 0x4, 0x8, 1200, 1200],
  [C.tyPhon]: [0x800021, 12, ATTR_DARK, 0x8, 2900, 2900],
  [C.ash]: [0x1021, 3, 0x4, 0x10, 0, 1800],
  [C.maxx]: [0x21, 2, ATTR_EARTH, 0x800, 500, 200],
  [C.fuwalos]: [0x21, 4, 0x8, 0x200, 100, 600],
  [C.droll]: [0x21, 1, 0x8, 0x2, 0, 0],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.calledBy]: [0x10002, 0, 0, 0, 0, 0],
  [C.crossout]: [0x10002, 0, 0, 0, 0, 0],
  [C.droplet]: [0x10002, 0, 0, 0, 0, 0],
  [C.ttt]: [0x2, 0, 0, 0, 0, 0],
  [C.lightningStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.harpiesFeatherDuster]: [0x2, 0, 0, 0, 0, 0],
  [C.heavyStorm]: [0x2, 0, 0, 0, 0, 0],
  [C.purulia]: [0x21, 4, 0x2, 0x4000, 100, 600],
  [C.overloadFusion]: [0x2, 0, 0, 0, 0, 0],
  [C.forbiddenCrown]: [0x10002, 0, 0, 0, 0, 0],
  [C.dominusPurge]: [0x4, 0, 0, 0, 0, 0],
  [C.jizukiru]: [0x21, 10, ATTR_LIGHT, RACE_MACHINE, 3300, 2600],
  [C.citadel]: [0x21, 10, ATTR_EARTH, RACE_MACHINE, 3000, 2500],
  [C.phantasmGate]: [0x2, 0, 0, 0, 0, 0],
  [C.limiterRemoval]: [0x10002, 0, 0, 0, 0, 0],
};

const AG_MONSTER_CODES = new Set<number>([
  C.golem, C.darkGolem, C.wyvern, C.frame, C.box, C.statue,
  C.commander, C.tanker, C.dragon, C.ballista, C.chaosGiant,
  C.ultimateGolem, C.megatonGolem, C.howitzer,
]);

const BOSS_CODES = new Set<number>([
  C.chaosGiant, C.ultimateGolem, C.megatonGolem, C.howitzer,
  C.liebe, C.gustavRocket, C.regulus, C.cyberDragonInfinity,
  C.sargas, C.spLittleKnight, C.wpNight, C.baguoska, C.tyPhon,
  C.dragostapelia, C.triphyoverutum, C.starvingVenom, C.fourHeavensVenom,
]);

const NON_MATERIAL_UNSELECT_SOURCES = new Set<number>([
  C.droplet, C.ballista, C.qliphortGenius, C.spLittleKnight, C.liebe, C.darkGolem,
]);

const FUSION_SOURCES = new Set<number>([
  C.fusion, C.duel, C.superPoly, C.overloadFusion, C.proxyFMagician, C.ambulo, C.fourHeavensVenom,
]);

class Observation {
  equips = new Map<string, Pick<Card, "controller" | "location" | "sequence">>();
  turn = 0;
  processed = 0;
  chain: ChainLink[] = [];
  resolving?: ChainLink;
  usedThisTurn = new Set<number>();
  noSetLock = false;
  fortressActive = false;
  oppSpecialSummons = 0;
  drollActive = false;
  zeroBattleDamage = false;
  advanceTributeFree = false;
  ownDrawTaxActive = false;
  enemyTaxes = new Map<number, number>();
  fortressLock = false;
  noDirect = false;
  pendingSummon = 0;
  ggName = 0;
  dominusLock = false;
  copiedFusion = 0;
  superPolyResult = 0;
  ambuloDark?: Card;
  ambuloTarget?: Card;
  sargasTarget?: Card;
  machineExtraLock = false;
  pendingCode = 0;
  lastAttacker?: Card;
  cancelledSummons = new Set<number>();
  cancelledSpSummons = new Set<number>();

  private resetTurnState() {
    this.usedThisTurn.clear();
    this.cancelledSummons.clear();
    this.cancelledSpSummons.clear();
    this.noSetLock = false;
    this.fortressActive = false;
    this.oppSpecialSummons = 0;
    this.drollActive = false;
    this.zeroBattleDamage = false;
    this.advanceTributeFree = false;
    this.ownDrawTaxActive = false;
    this.enemyTaxes.clear();
    this.fortressLock = this.noDirect = false;
    this.pendingSummon = this.copiedFusion = this.superPolyResult = this.ggName = 0;
    this.ambuloDark = this.ambuloTarget = this.sargasTarget = undefined;
    this.machineExtraLock = false;
    this.pendingCode = 0;
    this.lastAttacker = undefined;
    this.chain = [];
    this.resolving = undefined;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (state.turn !== this.turn) {
      this.turn = state.turn;
      this.resetTurnState();
    }
    if (history.length < this.processed) this.processed = 0;
    for (const message of history.slice(this.processed)) {
      if (message.opcode !== 50 && message.opcode !== 93 && message.opcode !== 95) continue;
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
      const slot = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const key = (c: ReturnType<typeof slot>) => `${c.controller}:${c.location}:${c.sequence}`;
      if (message.opcode === 93 && bytes.length === 9) this.equips.set(key(slot(1)), slot(5));
      if (message.opcode === 95 && bytes.length === 5) this.equips.delete(key(slot(1)));
      if (message.opcode === 50 && bytes.length >= 17) {
        const from = key(slot(5));
        if (this.ambuloDark && from === key(this.ambuloDark)) this.ambuloDark = undefined;
        if (from !== key(slot(9))) {
          this.equips.delete(from);
          for (const [equip, target] of this.equips) if (key(target) === from) this.equips.delete(equip);
        }
      }
    }
    const events = parseNativeMessages(history.slice(this.processed));
    this.processed = history.length;
    for (const ev of events) {
      if (ev.kind === 'new_turn') {
        this.resetTurnState();
      } else if (ev.kind === 'chain_end') {
        this.chain = [];
        this.resolving = undefined;
        this.pendingCode = this.copiedFusion = this.superPolyResult = 0;
        this.ambuloTarget = undefined;
      } else if (ev.kind === 'chain_solving') {
        this.resolving = this.chain.find(l => l.index === ev.chainIndex);
      } else if (ev.kind === 'chain_solved') {
        const link = this.chain.find(l => l.index === ev.chainIndex);
        if (link) {
          link.solved = true;
          if (!link.negated) {
            if (isDrawTax(link.code)) {
              if (link.controller === 1) this.enemyTaxes.set(link.code, (this.enemyTaxes.get(link.code) ?? 0) + 1);
              else this.ownDrawTaxActive = true;
            }
            if (link.code === C.droll) this.drollActive = true;
            if (link.controller === 0 && link.code === C.spLittleKnight && link.desc === C.spLittleKnight * 16) this.noDirect = true;
            if (link.controller === 0 && link.code === C.dominusPurge && link.location === LOC.HAND) this.dominusLock = true;
            if (link.controller === 0 && link.code === C.ambulo && link.desc === C.ambulo * 16) this.ambuloDark = this.ambuloTarget;
            if (link.controller === 0 && link.code === C.nightExpressKnight && link.location === LOC.GY) this.machineExtraLock = true;
            if (link.controller === 0 && link.code === C.fortress && link.location === LOC.GY) this.fortressLock = true;
            if (link.controller === 0 && link.code === C.advance) {
              if (link.desc === C.advance * 16 || link.desc === C.advance * 16 + 1) {
                this.advanceTributeFree = true;
              } else {
                this.noSetLock = true;
              }
            }
          }
        }
        if (this.resolving?.index === ev.chainIndex) this.resolving = undefined;
      } else if (ev.kind === 'chain_negated') {
        const link = this.chain.find(l => l.index === ev.chainIndex);
        if (link) link.negated = true;
      } else if (ev.kind === 'chaining') {
        this.chain.push({
          index: ev.chainIndex,
          code: ev.code,
          controller: ev.controller,
          location: ev.location,
          sequence: ev.sequence,
          desc: ev.desc,
        });
        if (ev.controller === 0) {
          this.pendingSummon = 0;
          this.usedThisTurn.add(ev.code);
          if (this.pendingCode === ev.code) this.pendingCode = 0;
          if (ev.code === C.wyvern || ev.code === C.darkGolem) {
            this.noSetLock = true;
          }
          if (ev.code === C.fortress) {
            this.fortressActive = true;
          }
          if (ev.code === C.revolvingSwitchyard && ev.desc === C.revolvingSwitchyard * 16) {
            this.zeroBattleDamage = true;
          }
        }
      } else if (ev.kind === 'sp_summoning') {
        if (ev.controller === 1) this.oppSpecialSummons++;
      }
    }
  }
}

class Policy {
  private readonly s: State;
  private readonly p: Prompt;
  private readonly obs: Observation;
  private readonly deck: AncientGearDeck;
  private readonly me: number;
  private readonly opp: number;
  private readonly isOwnTurn: boolean;
  private readonly isMain1: boolean;
  private readonly isMain2: boolean;
  private readonly isBattlePhase: boolean;
  private readonly isEndPhase: boolean;
  private readonly hand: Card[];
  private readonly myMonsters: Card[];
  private readonly myBackrow: Card[];
  private readonly myGy: Card[];
  private readonly myBanished: Card[];
  private readonly foes: Card[];
  private readonly foeFaceUpMonsters: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly libraryCodes: number[];
  private readonly extraCodes: number[];
  private readonly uCards: UtilityCard[];
  private readonly publicChains: PublicEffect[];

  constructor(state: State, prompt: Prompt, obs: Observation, deck: AncientGearDeck) {
    this.s = state;
    this.p = prompt;
    this.obs = obs;
    this.deck = deck;
    this.me = prompt.player ?? 0;
    this.opp = 1 - this.me;
    this.isOwnTurn = state.turnPlayer === this.me;
    this.isMain1 = state.phase === MAIN1;
    this.isMain2 = state.phase === MAIN2;
    this.isBattlePhase = state.phase >= BATTLE_START && state.phase <= BATTLE;
    this.isEndPhase = state.phase === END;

    const inZone = (ctrl: number, loc: number) =>
      state.cards.filter(c => c.controller === ctrl && c.location === loc);
    this.hand = inZone(this.me, LOC.HAND);
    this.myMonsters = inZone(this.me, LOC.MZ);
    this.myBackrow = inZone(this.me, LOC.SZ);
    this.myGy = inZone(this.me, LOC.GY);
    this.myBanished = inZone(this.me, LOC.BANISHED);
    this.foes = inZone(this.opp, LOC.MZ);
    this.foeFaceUpMonsters = this.foes.filter(c => this.isFaceUp(c));
    this.foeBackrow = inZone(this.opp, LOC.SZ);
    this.foeGy = inZone(this.opp, LOC.GY);

    this.libraryCodes = this.computeRemaining(this.deck.main, false);
    this.extraCodes = this.computeRemaining(this.deck.extra, true);
    this.uCards = state.cards.map(c => this.toUtility(c));
    this.publicChains = obs.chain.filter(l => !l.negated && !l.solved).map(l => ({
      card: l.code,
      owner: l.controller,
      location: l.location,
      sequence: l.sequence,
      description: l.desc,
      effect: Math.floor(l.desc / 16) === l.code ? l.desc % 16 : 0,
      key: String(l.index),
    }));
  }

  private emit(answer: Record<string, unknown>, reason: string, code = 0): Decision {
    return { code, answer, reason };
  }

  private fail(msg: string): Decision {
    throw new Error(`AncientGearPilot(op=${this.p.opcode}): ${msg}`);
  }

  private computeRemaining(sourceList: readonly number[], isExtra: boolean): number[] {
    const visible = this.s.cards.filter(
      c => c.controller === this.me && c.location === (isExtra ? LOC.EXTRA : LOC.DECK) && c.code > 0,
    );
    if (visible.length > 0) return visible.map(c => c.code);
    const seen = new Map<number, number>();
    for (const c of this.s.cards) {
      if (c.controller === this.me && c.location !== LOC.DECK && c.location !== LOC.EXTRA) {
        seen.set(c.code, (seen.get(c.code) ?? 0) + 1);
      }
      for (const ov of c.overlays ?? []) {
        if (ov.code > 0) seen.set(ov.code, (seen.get(ov.code) ?? 0) + 1);
      }
    }
    const out: number[] = [];
    for (const code of sourceList) {
      const cnt = seen.get(code) ?? 0;
      if (cnt > 0) {
        seen.set(code, cnt - 1);
      } else {
        out.push(code);
      }
    }
    return out;
  }

  private cardType(c: GuardrailCard): number {
    return c.type ?? CARD_META[c.code]?.[0] ?? 0;
  }

  private cardLevel(c: GuardrailCard): number {
    return c.level ?? c.rank ?? c.link ?? CARD_META[c.code]?.[1] ?? 0;
  }

  private cardAttr(c: GuardrailCard): number {
    const raw = (c as Partial<Card>).attribute;
    return raw ?? CARD_META[c.code]?.[2] ?? 0;
  }

  private cardRace(c: GuardrailCard): number {
    if (c.location === LOC.MZ && this.isFaceUp(c) && this.hasLiveFaceUp(C.clockworkNight)) {
      return RACE_MACHINE;
    }
    const raw = (c as Partial<Card>).race;
    return raw ?? CARD_META[c.code]?.[3] ?? 0;
  }

  private cardAtk(c: GuardrailCard): number {
    return Math.max(0, c.attack ?? c.baseAttack ?? CARD_META[c.code]?.[4] ?? 0);
  }

  private cardDef(c: GuardrailCard): number {
    return Math.max(0, c.defense ?? CARD_META[c.code]?.[5] ?? 0);
  }

  private isFaceUp(c: GuardrailCard): boolean {
    return ((c.position ?? POS.ATTACK) & POS.FACE_UP) !== 0;
  }

  private isMonster(c: GuardrailCard): boolean {
    return (this.cardType(c) & TYPE_MONSTER) !== 0;
  }

  private isSpell(c: GuardrailCard): boolean {
    return (this.cardType(c) & TYPE_SPELL) !== 0;
  }

  private isTrap(c: GuardrailCard): boolean {
    return (this.cardType(c) & TYPE_TRAP) !== 0;
  }

  private isExtraMonster(c: GuardrailCard): boolean {
    return (this.cardType(c) & (TYPE_FUSION | TYPE_XYZ | TYPE_LINK)) !== 0;
  }

  private toUtility(c: Card) {
    return {
      code: c.code,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position,
      type: this.cardType(c),
      attribute: this.cardAttr(c),
      race: this.cardRace(c),
      attack: this.cardAtk(c),
      defense: this.cardDef(c),
      status: c.disabled ? 1 : c.status,
      equipped: c.equipped,
      equipTarget: c.equipTarget ?? this.obs.equips.get(`${c.controller}:${c.location}:${c.sequence}`),
    };
  }

  private hasLiveFaceUp(code: number, ctrl?: number): boolean {
    return this.s.cards.some(
      c =>
        c.code === code &&
        (ctrl === undefined || c.controller === ctrl) &&
        (c.location === LOC.MZ || c.location === LOC.SZ) &&
        this.isFaceUp(c) &&
        !c.disabled,
    );
  }

  private inHand(code: number): boolean {
    return this.hand.some(c => c.code === code);
  }

  private inDeck(code: number): boolean {
    return this.libraryCodes.includes(code);
  }

  private inExtra(code: number): boolean {
    return this.extraCodes.includes(code);
  }

  private inGy(code: number): boolean {
    return this.myGy.some(c => c.code === code);
  }

  private hasFieldGolem(): boolean {
    return this.myMonsters.some(c => this.isFaceUp(c) && (c.code === C.golem || c.code === C.darkGolem));
  }

  private isBoss(c: GuardrailCard, src = 0): boolean {
    if (BOSS_CODES.has(c.code)) return true;
    if (c.code === C.gustavMax) {
      const overlays = (c as Partial<Card>).overlays?.length ?? (c as Partial<Card>).materials ?? 0;
      return overlays > 0 && !this.obs.usedThisTurn.has(C.gustavMax);
    }
    if ((c.code === C.golem || c.code === C.darkGolem) && c.location === LOC.MZ) {
      if (src === C.fusion || src === C.duel) return false;
      if (this.inHand(C.fusion) || this.hasLiveFaceUp(C.duel, this.me)) return true;
      return this.cardAtk(c) >= 3000;
    }
    return false;
  }

  private activeSourceCode(): number {
    return resolvePromptCardCode(this.p) || this.obs.resolving?.code || this.obs.pendingCode ||
      this.obs.chain.findLast(l => !l.solved && !l.negated)?.code || 0;
  }

  private oppTopChain(): PublicEffect | undefined {
    const top = this.publicChains.at(-1);
    return top && top.owner === this.opp ? top : undefined;
  }

  private fusionPlans(darkened?: Card) {
    const field = [...this.foeFaceUpMonsters, ...this.myMonsters.filter(c => this.isFaceUp(c) && !this.isBoss(c))];
    const isDark = (c: Card) => c === darkened || c.code === darkened?.code && c.controller === darkened.controller &&
      c.sequence === darkened.sequence || this.cardAttr(c) === ATTR_DARK;
    const plans: { code: number; cards: Card[]; score: number }[] = [];
    const add = (code: number, cards: Card[], bonus = 0) => {
      if (!this.inExtra(code)) return;
      const enemies = cards.filter(c => c.controller === this.opp);
      if (!enemies.length || enemies.length === 1 && this.removalScore(enemies[0], 'send', false) < 85 &&
          this.cardAtk(enemies[0]) < 2500) return;
      const score = enemies.length * 100 + enemies.reduce((sum, c) => sum + Math.max(0, this.removalScore(c, 'send', false)), 0) -
        (cards.length - enemies.length) * 45 + bonus;
      plans.push({ code, cards, score });
    };
    for (const [i, a] of field.entries()) {
      for (const [j, b] of field.entries()) {
        if (j <= i) continue;
        const attrA = isDark(a) ? ATTR_DARK : this.cardAttr(a);
        const attrB = isDark(b) ? ATTR_DARK : this.cardAttr(b);
        const raceA = this.cardRace(a), raceB = this.cardRace(b);
        if (attrA && attrA === attrB && raceA && raceB) {
          if (raceA !== raceB) add(C.mudragon, [a, b]);
          else if (a.code !== b.code) add(C.garura, [a, b], 15);
        }
        if (isDark(a) && isDark(b)) {
          if (!((this.cardType(a) | this.cardType(b)) & TOKEN)) add(C.starvingVenom, [a, b], 15);
          add(C.fourHeavensVenom, [a, b], 25);
          for (const c of field.slice(j + 1)) if (isDark(c)) add(C.triphyoverutum, [a, b, c], 22);
        }
        if (isDark(a) && (this.cardType(b) & TYPE_FUSION) || isDark(b) && (this.cardType(a) & TYPE_FUSION)) {
          add(C.dragostapelia, [a, b], 30);
        }
      }
    }
    return plans.sort((a, b) => b.score - a.score);
  }

  private canProfitablySuperPoly(): boolean {
    return this.hand.some(c => c.code !== C.superPoly) && this.fusionPlans(this.obs.ambuloDark).length > 0;
  }

  private ambuloTarget() {
    if (!this.inDeck(C.superPoly) || this.fusionPlans(this.obs.ambuloDark).length ||
      (this.s.lp[this.me] ?? 8000) <= 2000) return undefined;
    return [...this.foeFaceUpMonsters, ...this.myMonsters.filter(c => this.isFaceUp(c))].filter(c =>
      this.cardAttr(c) !== ATTR_DARK && this.fusionPlans(c).length)
      .sort((a, b) => this.fusionPlans(b)[0].score - this.fusionPlans(a)[0].score)[0];
  }

  private positionShiftValue() {
    if (!this.isOwnTurn || !this.isMain1 || this.s.turn === 1) return -100;
    const flipped = this.foes.map(c => ({ ...c, position: POS.ATTACK }));
    return this.battleDamage(this.myMonsters, flipped) > this.battleDamage() ? 237 : -100;
  }

  private ggRoute() {
    if (!this.foes.length && !this.foeGy.some(c => this.isMonster(c))) return 0;
    if ((this.inExtra(C.cyberDragonNova) || this.inGy(C.cyberDragonNova)) && this.inExtra(C.cyberDragonInfinity)) return C.cyberDragonInfinity;
    if ((this.inExtra(C.gustavMax) || this.inGy(C.gustavMax)) && this.inExtra(C.gustavRocket) && this.hand.length) return C.gustavRocket;
    return 0;
  }

  private clockworkCost(c: Card) {
    return c.location === LOC.SZ && this.isFaceUp(c) && (this.cardType(c) & CONTINUOUS_SPELL) === CONTINUOUS_SPELL &&
      c.code !== C.clockworkNight && c.code !== C.fortress;
  }

  private clockworkScore(c: Card, desc: number) {
    if (desc !== C.clockworkKnight * 16 + 1) {
      return !this.obs.drollActive && !this.inHand(C.clockworkNight) && !this.hasLiveFaceUp(C.clockworkNight, this.me) &&
        this.inDeck(C.clockworkNight) && this.myBackrow.some(x => this.clockworkCost(x) ||
          x.code === C.fortress && this.isFaceUp(x)) ? 224 : -180;
    }
    return this.myMonsters.some(m => m.sequence !== c.sequence && (this.cardRace(m) & RACE_MACHINE) && !this.isBoss(m)) &&
      this.myGy.some(m => this.cardAtk(m) <= 1000 && (this.cardRace(m) & RACE_MACHINE)) ? 210 : -180;
  }

  private useFortress() {
    const targets = [...this.hand, ...this.myGy].filter(c => AG_MONSTER_CODES.has(c.code));
    if (!targets.length || this.myMonsters.length >= 5) return false;
    const regulus = this.inHand(C.regulus) && this.myGy.some(c => this.cardRace(c) & RACE_MACHINE);
    const rails = this.inExtra(C.gustavMax) && this.myMonsters.filter(c => this.cardLevel(c) === 10).length >= 2 ||
      this.inExtra(C.ggGamer) && this.ggRoute() && this.myMonsters.filter(c => this.cardLevel(c) === 4).length >= 2;
    return !(regulus || rails) || !this.isOwnTurn || !this.myMonsters.length && targets.some(c => c.code === C.howitzer);
  }

  private taxScore(score: number, ...origins: number[]) {
    if (score <= 0 || this.obs.drollActive || !origins.length) return score;
    const taxes = this.obs.enemyTaxes;
    const draws = (taxes.get(C.maxx) ?? 0) +
      (taxes.get(C.fuwalos) ?? 0) * Number(origins.some(z => z === LOC.DECK || z === LOC.EXTRA)) +
      (taxes.get(C.purulia) ?? 0) * Number(origins.includes(LOC.HAND)) +
      (taxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0) * Number(origins.some(z => z === LOC.GY || z === LOC.BANISHED));
    if (!draws || score >= 380) return score;
    return this.myMonsters.some(m => this.isBoss(m) && !m.disabled) ? -140 : score - draws * 105;
  }

  private activationOrigins(c: Card): number[] {
    switch (c.code) {
      case C.fusion: case C.duel: case C.superPoly: case C.overloadFusion: case C.ambulo: case C.proxyFMagician: return [LOC.EXTRA];
      case C.catapult: return c.location !== LOC.GY ? [LOC.DECK] : [];
      case C.statue: return c.location === LOC.MZ ? [LOC.HAND, LOC.DECK] : [];
      case C.tanker: return [LOC.HAND, LOC.GY];
      case C.regulus: return c.location === LOC.HAND ? [LOC.HAND] : [];
      case C.clockworkKnight: return c.description === c.code * 16 + 1 ? [LOC.GY] : [];
      case C.nightExpressKnight: case C.specialSchedule: return c.location === LOC.GY ? [LOC.GY, LOC.BANISHED] : [];
      case C.urgentSchedule: return [LOC.DECK];
      case C.citadel: return c.location === LOC.GY ? [LOC.GY] : [];
      default: return [];
    }
  }

  private spScore(desc: number, threat?: PublicEffect) {
    if (desc !== C.spLittleKnight * 16 + 1) {
      if (this.isMain1 && this.isOwnTurn && this.battleDamage() >= this.s.lp[this.opp]) return -150;
      return this.foes.length || this.foeBackrow.length || !this.isOwnTurn && this.foeGy.length ? 225 : -150;
    }
    if (!threat) return -150;
    const wipes = publicEffectClearsBoard(threat) || threat.location === LOC.SZ &&
      [53129443, 12580477, 53582587].includes(threat.card);
    if (wipes && this.myMonsters.filter(c => this.isFaceUp(c)).length >= 2 &&
      this.myMonsters.some(c => this.isBoss(c) && c.code !== C.spLittleKnight)) return 267;
    return this.foeFaceUpMonsters.some(c => !c.disabled) ? 220 : -150;
  }

  private removalScore(c: Card, mode: 'destroy' | 'banish' | 'return' | 'send' = 'destroy', targeted = true): number {
    return publicFieldRemovalValue(this.toUtility(c), undefined, {
      mode,
      targeted,
      cards: this.uCards,
      chains: this.publicChains,
      proactive: this.isOwnTurn,
    });
  }

  private battleDamage(attackers = this.myMonsters, foes = this.foes, multiplier = 1): number {
    if (this.obs.zeroBattleDamage) return 0;
    const team = attackers.filter(m => ((m.position ?? POS.ATTACK) & POS.ATTACK) !== 0);
    const attack = (m: Card) => this.cardAtk(m) * (this.cardRace(m) & RACE_MACHINE ? multiplier : 1);
    const memo = new Map<string, number>();
    const damage = (available: number, blockers: number, usedGiants: number): number => {
      const key = `${available}:${blockers}:${usedGiants}`;
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
      let result = 0;
      for (const [i, m] of team.entries()) {
        if (!(available & 1 << i)) continue;
        const giant = !m.disabled && m.code === C.chaosGiant;
        const next = available ^ (1 << i);
        if (!blockers && !this.obs.noDirect && !(usedGiants & 1 << i)) result = Math.max(result, attack(m) + damage(next, 0, usedGiants));
        for (const [j, f] of foes.entries()) {
          if (!(blockers & 1 << j) || !this.isFaceUp(f) || !this.battleSafe({ ...m, attack: attack(m) }, f)) continue;
          const defense = Boolean((f.position ?? 1) & 12);
          const power = defense ? this.cardDef(f) : this.cardAtk(f);
          if (attack(m) <= power) continue;
          const pierce = !m.disabled && (giant || m.code === C.golem || m.code === C.ultimateGolem);
          const hit = !defense || pierce ? attack(m) - power : 0;
          result = Math.max(result, hit + damage(giant ? available : next, blockers ^ (1 << j), giant ? usedGiants | 1 << i : usedGiants));
        }
      }
      memo.set(key, result);
      return result;
    };
    return damage((1 << team.length) - 1, (1 << foes.length) - 1, 0);
  }

  private battleSafe(m: Card, target: Card) {
    if (this.isFaceUp(target)) {
      const inAtk = ((target.position ?? POS.ATTACK) & POS.ATTACK) !== 0;
      const myAtk = this.cardAtk(m);
      if (inAtk && myAtk < this.cardAtk(target)) return false;
      if (!inAtk && myAtk < this.cardDef(target)) return false;
    }
    return publicBattleAttackValue(this.toUtility(m), this.toUtility(target), { cards: this.uCards }) > 0;
  }

  private forcedAttackScore(attacker: Card, target: Card): number {
    const atk = this.cardAtk(attacker);
    const inAtk = ((target.position ?? POS.ATTACK) & POS.ATTACK) !== 0;
    const rawVal = publicBattleAttackValue(this.toUtility(attacker), this.toUtility(target), { cards: this.uCards });
    const reflectsDamage = inAtk && atk > this.cardAtk(target) && rawVal < 0;
    const lpLoss = reflectsDamage
      ? atk
      : inAtk
        ? Math.max(0, this.cardAtk(target) - atk)
        : Math.max(0, this.cardDef(target) - atk);
    const myLp = this.s.lp[this.me] ?? 8000;
    const lethal = lpLoss >= myLp;
    const bodyLoss = (this.isBoss(attacker) ? 400 : 100) + atk / 20;
    return (lethal ? -100000 : 0) - lpLoss * 2 - bodyLoss;
  }

  private sargasHasTarget(): boolean {
    const hasOppTarget = [...this.foes, ...this.foeBackrow].some(
      x => Math.max(this.removalScore(x, 'destroy', true), this.removalScore(x, 'return', true)) > 0,
    );
    return hasOppTarget || (this.hasLiveFaceUp(C.geartown, this.me) && this.myMonsters.length < 5);
  }

  private canAttack(m: Card, direct = false) {
    return this.cardAtk(m) > 0 && (!this.obs.noDirect && (!this.foes.length || direct && !m.disabled) ||
      this.foes.some(f => this.battleSafe(m, f)));
  }

  private asYesNoValue(decision: Decision): Decision {
    if ('yes' in decision.answer) {
      const value = Number(Boolean(decision.answer.yes));
      const choices = this.p.choices ?? [];
      const finalValue = choices.length > 0 && !choices.some(o => o.value === value) ? choices[0].value : value;
      return { ...decision, answer: { value: finalValue } };
    }
    return decision;
  }

  private choiceCard(ch: Choice): Card | null {
    if (!ch.card) return null;
    const matched = this.s.cards.find(
      c =>
        c.controller === ch.card!.controller &&
        c.location === ch.card!.location &&
        c.sequence === ch.card!.sequence &&
        (c.code === ch.card!.code || c.code === 0),
    );
    const merged: Card = matched ? { ...matched, ...ch.card } : { ...ch.card };
    const explicitDesc = ch.descriptionId ?? ch.description ?? ch.card?.description;
    if (explicitDesc !== undefined && merged.description === undefined) {
      merged.description = explicitDesc;
    }
    return merged;
  }

  answer(): Decision {
    if (this.p.retry || (this.p.player !== undefined && this.p.player !== 0)) {
      return this.fail('invalid prompt owner or native RETRY');
    }
    switch (this.p.opcode) {
      case 10:
        return this.battleCmd();
      case 11:
        return this.idleCmd();
      case 12:
        return this.asYesNoValue(this.effectYn());
      case 13:
      case 30:
        return this.asYesNoValue(this.yesNo());
      case 14:
        return this.option();
      case 15:
        return this.selectCard();
      case 16:
        return this.chain();
      case 18:
      case 24:
        return this.places();
      case 19:
        return this.position();
      case 20:
        return this.tribute();
      case 21:
      case 25:
        return this.sort();
      case 22:
        return this.counter();
      case 23:
        return this.sum();
      case 26:
        return this.unselect();
      case 132: {
        const list = this.p.choices ?? [];
        const scissors = list.find(x => x.value === 2) ?? list[0];
        return this.emit({ value: scissors?.value ?? 2 }, 'rps-scissors');
      }
      case 140:
      case 141:
        return this.flags();
      case 142:
        return this.declareCard();
      case 143:
        return this.declareNumber();
      default:
        return this.fail(`unsupported opcode ${this.p.opcode}`);
    }
  }

  private idleCmd(): Decision {
    this.obs.pendingCode = this.obs.pendingSummon = 0;
    const choices = this.p.choices ?? [];
    if (choices.length === 0) return this.fail('empty idle choices');

    type Cand = {
      value: number;
      score: number;
      code: number;
      reason: string;
      order: number;
    };
    const candidates: Cand[] = [];
    const oppLp = this.s.lp[this.opp] ?? 8000;
    let toBattleChoice: Choice | undefined;
    let toEndChoice: Choice | undefined;

    for (let i = 0; i < choices.length; i++) {
      const ch = choices[i];
      if (ch.label === '进入战斗阶段') {
        toBattleChoice = ch;
        continue;
      }
      if (ch.label === '结束回合') {
        toEndChoice = ch;
        continue;
      }
      const c = this.choiceCard(ch);
      if (!c) continue;

      if (ch.label === '发动') {
        const score = this.taxScore(this.scoreIdleActivate(c), ...this.activationOrigins(c));
        if (score > 0) candidates.push({ value: ch.value, score, code: c.code, reason: `activate-${c.code}`, order: i });
      } else if (ch.label === '特殊召唤') {
        const score = this.taxScore(this.scoreIdleSpSummon(c), c.location);
        if (score > 0) candidates.push({ value: ch.value, score, code: c.code, reason: `spsummon-${c.code}`, order: i });
      } else if (ch.label === '通常召唤') {
        const score = this.scoreIdleNormalSummon(c);
        if (score > 0) candidates.push({ value: ch.value, score, code: c.code, reason: `summon-${c.code}`, order: i });
      } else if (ch.label === '变更表示形式') {
        const score = this.scoreIdleReposition(c);
        if (score > 0) candidates.push({ value: ch.value, score, code: c.code, reason: `reposition-${c.code}`, order: i });
      } else if (ch.label === '覆盖魔法／陷阱') {
        const score = this.scoreIdleSetSpellTrap(c);
        if (score > 0) candidates.push({ value: ch.value, score, code: c.code, reason: `sset-${c.code}`, order: i });
      } else if (ch.label === '覆盖怪兽') {
        if (this.s.turn === 1 && this.myMonsters.length === 0 && !GENERIC_HANDTRAPS.has(c.code)) {
          candidates.push({ value: ch.value, score: 15, code: c.code, reason: `mset-${c.code}`, order: i });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score || a.order - b.order);
    const top = candidates[0];

    // Direct lethal shortcut on open opponent monster board
    if (
      this.isMain1 &&
      toBattleChoice &&
      oppLp > 0 &&
      this.battleDamage() >= oppLp &&
      (!top || top.score < 380)
    ) {
      if (this.foeBackrow.length === 0 || this.obs.fortressActive || this.myMonsters.some(m => m.code === C.chaosGiant || m.code === C.howitzer)) {
        return this.emit({ value: toBattleChoice.value }, 'open-board-lethal');
      }
    }

    if (top) {
      this.obs.pendingCode = top.code;
      if (top.reason.startsWith('spsummon-')) this.obs.pendingSummon = top.code;
      return this.emit({ value: top.value }, top.reason, top.code);
    }

    if (this.isMain1 && toBattleChoice && !this.obs.zeroBattleDamage) {
      const canAttackProfitably = this.myMonsters.some(
        m =>
          ((m.position ?? POS.ATTACK) & POS.ATTACK) !== 0 &&
          this.canAttack(m),
      );
      if (canAttackProfitably || (this.foes.length > 0 && this.hasLiveFaceUp(C.duel, this.me))) {
        return this.emit({ value: toBattleChoice.value }, 'enter-battle');
      }
    }

    if (toEndChoice) {
      return this.emit({ value: toEndChoice.value }, 'end-turn');
    }
    if (toBattleChoice) {
      return this.emit({ value: toBattleChoice.value }, 'fallback-battle');
    }
    return this.emit({ value: choices[choices.length - 1].value }, 'idle-fallback');
  }

  private hasSkillDrain(): boolean {
    return this.hasLiveFaceUp(82732705);
  }

  private resolveBoardCard(c: Card): Card {
    const matched = this.s.cards.find(
      x => x.controller === c.controller && x.location === c.location && x.sequence === c.sequence && (!c.code || x.code === c.code),
    );
    return matched ? { ...c, ...matched, disabled: Boolean(c.disabled || matched.disabled) } : c;
  }

  private scoreIdleActivate(c: Card): number {
    const code = c.code;
    const desc = c.description ?? 0;
    const resolved = this.resolveBoardCard(c);
    if ((resolved.location === LOC.MZ || resolved.location === LOC.SZ) && resolved.disabled) return -500;
    if (resolved.location === LOC.MZ && this.hasSkillDrain() && code !== C.howitzer && code !== C.ballista && code !== C.wyvern && code !== C.statue && code !== C.frame && code !== C.clockworkKnight && code !== C.spLittleKnight && code !== C.regulus) {
      return -500;
    }
    if (this.obs.dominusLock && this.isMonster(c) && (this.cardAttr(c) & 0x26)) return -170;
    const oppLp = this.s.lp[this.opp] ?? 8000;

    if (GENERIC_HANDTRAPS.has(code) && c.location === LOC.HAND) {
      if (!guardHandTrapPhase(code, this.isOwnTurn, this.s.phase, this.isEndPhase)) return -500;
      if (code === C.imperm) {
        return this.foeFaceUpMonsters.some(m => !m.disabled && publicNegationTargetValue(this.toUtility(m), { cards: this.uCards, targeted: true }) >= 85)
          ? 290
          : -100;
      }
      return -300;
    }

    // Immediate burn lethal / burn damage
    if (code === C.gustavMax) return oppLp <= 2000 || this.battleDamage() + 2000 >= oppLp ? 390 : 255;
    if (code === C.howitzer) return oppLp <= 1000 || this.battleDamage() + 1000 >= oppLp ? 385 : 246;

    // Going-2nd board breakers BEFORE committing face-up continuous spells
    if (code === C.lightningStorm) {
      return this.foeBackrow.length > 0 || this.foeFaceUpMonsters.some(m => ((m.position ?? 0) & POS.ATTACK) !== 0)
        ? 298
        : -100;
    }
    if (code === C.harpiesFeatherDuster) {
      return this.foeBackrow.length > 0 ? 297 : -100;
    }
    if (code === C.heavyStorm) {
      const ownValuableBackrow = this.myBackrow.filter(b => b.code !== C.geartown && b.code !== C.fortress).length;
      if (this.foeBackrow.length > 0 && ownValuableBackrow === 0) return 296;
      if (this.myBackrow.some(b => b.code === C.geartown) && ownValuableBackrow === 0 && this.myMonsters.length < 4) return 240;
      return -150;
    }

    // Step 1: Fortress -> Geartown -> Catapult -> Advance -> Statue
    if (code === C.fortress && c.location === LOC.HAND) {
      if (this.hasLiveFaceUp(C.fortress, this.me)) {
        return this.inHand(C.catapult) && this.myMonsters.length === 0 && !this.hasLiveFaceUp(C.geartown, this.me) ? 276 : -50;
      }
      return 286;
    }

    if (code === C.geartown && c.location === LOC.HAND) {
      if (this.hasLiveFaceUp(C.geartown, this.me)) return -400;
      if (this.inHand(C.catapult) || this.inGy(C.catapult) || this.inHand(C.tanker) || this.inHand(C.advance)) return 282;
      return 232;
    }

    if (code === C.catapult) {
      if (c.location === LOC.HAND || c.location === LOC.SZ) {
        const hasGoodPop = this.hasLiveFaceUp(C.geartown, this.me) || this.hasLiveFaceUp(C.fortress, this.me) || this.hasLiveFaceUp(C.advance, this.me);
        return hasGoodPop ? 280 : -150;
      }
      if (c.location === LOC.GY) {
        const hasTokenPop = this.hasLiveFaceUp(C.geartown, this.me) || (this.hasLiveFaceUp(C.advance, this.me) && this.myMonsters.length < 5);
        return hasTokenPop ? 243 : -150;
      }
    }

    if (code === C.urgentSchedule && (c.location === LOC.HAND || c.location === LOC.SZ)) {
      return this.foes.length > this.myMonsters.length ? 274 : -50;
    }

    if (code === C.advance) {
      if (c.location === LOC.HAND) {
        return this.obs.drollActive ? -100 : 270;
      }
      if (c.location === LOC.SZ) {
        // Advance (2): tribute 1 monster -> draw 1 & free Lv5+ AG summon
        if (this.obs.drollActive) return -200;
        const hasExpendable = this.myMonsters.some(m => !this.isBoss(m) && !(this.inHand(C.fusion) && (m.code === C.golem || m.code === C.darkGolem) && this.myMonsters.filter(x => x.code === C.golem || x.code === C.darkGolem).length === 1));
        return hasExpendable ? 236 : -250;
      }
    }

    if (code === C.statue && c.location === LOC.MZ) {
      return 266;
    }

    if (code === C.ballista && c.location === LOC.MZ) {
      const hasPop = this.myBackrow.some(b => b.code === C.geartown || b.code === C.fortress || b.code === C.advance);
      const zeroed = this.foeFaceUpMonsters.filter(f => this.cardAtk(f) > 0 || this.cardDef(f) > 0);
      const hasThreat = zeroed.length > 0;
      if (hasPop && this.isMain1 && this.battleDamage() < oppLp && zeroed.some(f =>
        this.battleDamage(this.myMonsters, this.foes.map(x => x === f ? { ...f, attack: 0, defense: 0 } : x)) >= oppLp)) return 381;
      return hasPop && hasThreat ? 262 : hasPop && this.hasLiveFaceUp(C.geartown, this.me) ? 248 : -120;
    }

    if (code === C.commander) {
      if (c.location === LOC.MZ) return 254;
      if (c.location === LOC.GY) return this.inHand(C.duel) ? 250 : -50;
    }

    if (code === C.frame && c.location === LOC.MZ) {
      if (this.obs.drollActive || this.hand.length === 0) return -150;
      return 247;
    }

    if (code === C.tanker && c.location === LOC.MZ) {
      if (this.hasLiveFaceUp(C.geartown, this.me)) return 252;
      if (this.hasLiveFaceUp(C.fortress, this.me) && (this.hand.some(h => AG_MONSTER_CODES.has(h.code)) || this.myGy.some(g => AG_MONSTER_CODES.has(g.code)))) {
        return 225;
      }
      if (this.isMain1 && this.myBackrow.some(b => b.code === C.advance) && this.myMonsters.some(m => m.code === C.golem || m.code === C.darkGolem || m.code === C.ultimateGolem)) {
        return 195;
      }
      return -150;
    }

    if (code === C.clockworkNight) {
      if (c.location === LOC.HAND) return this.hasLiveFaceUp(C.clockworkNight, this.me) ? -100 : 244;
      if (c.location === LOC.GY) return !this.obs.drollActive && this.hand.length >= 1 ? 206 : -100;
    }

    if (code === C.clockworkKnight && c.location === LOC.MZ) return this.clockworkScore(c, desc);

    if (code === C.regulus && c.location === LOC.HAND) {
      return 242;
    }

    if (code === C.sargas && c.location === LOC.MZ) {
      if (desc === C.sargas * 16 + 2) return this.sargasHasTarget() ? 256 : -120;
      if (desc === C.sargas * 16 + 1 || desc === 0) return this.obs.drollActive ? -100 : 258;
      return -120;
    }

    if (code === C.specialSchedule) {
      if (c.location === LOC.HAND) return this.obs.drollActive ? -100 : 239;
      if (c.location === LOC.GY) {
        const hasLv10Target = [...this.myGy, ...this.myBanished].some(
          x => (this.cardRace(x) & RACE_MACHINE) !== 0 && this.cardLevel(x) === 10,
        );
        const hasCheapSend = this.myBackrow.some(b => b.code === C.geartown || b.code === C.advance) || this.myMonsters.some(m => !this.isBoss(m));
        return hasLv10Target && hasCheapSend && this.myMonsters.length < 5 ? 194 : -180;
      }
    }

    if (code === C.nightExpressKnight) {
      if (c.location === LOC.HAND) return this.obs.drollActive ? -100 : 237;
      if (c.location === LOC.GY) {
        const machine = this.myGy.some(x => x.sequence !== c.sequence && this.cardAttr(x) === ATTR_EARTH &&
          (this.cardRace(x) & RACE_MACHINE));
        const nonMachinePlan = this.inDeck(C.superPoly) && this.fusionPlans().some(x => this.cardRace({ ...c, code: x.code }) !== RACE_MACHINE);
        return this.myMonsters.length <= 3 && machine && !nonMachinePlan ? 196 : -50;
      }
    }

    if (code === C.revolvingSwitchyard) {
      if (c.location === LOC.HAND) {
        if (this.hasLiveFaceUp(C.geartown, this.me) || this.hasLiveFaceUp(C.revolvingSwitchyard, this.me)) return -200;
        return 202;
      }
      if (c.location === LOC.SZ) {
        return !this.obs.drollActive && this.hand.length >= 1 ? 200 : -100;
      }
    }

    if (code === C.bulletTrain && c.location === LOC.MZ) {
      return 234;
    }

    if (code === C.tapeMeasureKnight) {
      if (c.location === LOC.HAND) return 212;
      if (c.location === LOC.MZ) return 208;
    }

    if (code === C.scrapRecycler && c.location === LOC.MZ) {
      return this.obs.drollActive ? -100 : 190;
    }

    if (code === C.karakuriFrog && c.location === LOC.GY) {
      return this.myMonsters.length < 5 ? 192 : -50;
    }

    if (code === C.ggGamer && c.location === LOC.MZ) return desc === c.code * 16 ?
      this.positionShiftValue() : this.ggRoute() ? 235 : -150;

    if (code === C.cyberDragonInfinity && c.location === LOC.MZ) {
      const canAbsorb = this.foeFaceUpMonsters.some(
        f => ((f.position ?? 0) & POS.ATTACK) !== 0 && this.removalScore(f, 'send', true) > 0,
      );
      return canAbsorb ? 264 : -300;
    }

    if (code === C.cyberDragonNova && c.location === LOC.MZ) {
      return this.inExtra(C.cyberDragonInfinity) ? -50 : 150;
    }

    if (code === C.liebe && c.location === LOC.MZ) {
      const wantPopGeartown = this.hasLiveFaceUp(C.geartown, this.me) && this.myMonsters.length < 5;
      return this.foeBackrow.length > 0 || wantPopGeartown ? 226 : -150;
    }

    if (code === C.dugares && c.location === LOC.MZ) {
      if (this.s.turn >= 2 && this.isMain1 && this.myMonsters.some(m => this.cardAtk(m) >= 3000)) return 230;
      return !this.obs.drollActive ? 185 : -100;
    }

    if (code === C.tyPhon && c.location === LOC.MZ) {
      return !effectDisabled(c) && this.foes.length > 0 ? 260 : -200;
    }

    if (code === C.qliphortGenius && c.location === LOC.MZ) {
      const ownCheap = this.myBackrow.some(b => b.code === C.advance || b.code === C.fortress) ||
        this.myMonsters.some(m => m.sequence !== c.sequence && !this.isBoss(m));
      const foeTarget = this.foeFaceUpMonsters.some(f => !f.disabled && publicNegationTargetValue(this.toUtility(f), { cards: this.uCards, targeted: true }) >= 70);
      return ownCheap && foeTarget ? 215 : -200;
    }

    if (code === C.fusion) {
      if (this.hasFieldGolem()) return 216;
      if (this.s.turn >= 2 && this.inExtra(C.chaosGiant)) return 178;
      if (this.s.turn === 1 && this.inExtra(C.howitzer)) return 172;
      return 155;
    }

    if (code === C.duel && c.location === LOC.SZ) {
      return this.foes.length > 0 && this.hasFieldGolem() ? 228 : -100;
    }

    if (code === C.proxyFMagician && c.location === LOC.MZ) {
      const nonBossCount = this.myMonsters.filter(m => !this.isBoss(m)).length;
      return nonBossCount >= 2 ? 170 : -150;
    }

    if (code === C.ambulo && c.location === LOC.MZ) {
      if (desc === C.ambulo * 16) return this.ambuloTarget() ? 220 : -120;
      const poly = this.inDeck(C.superPoly) && this.fusionPlans(this.obs.ambuloDark).length;
      const own = this.inDeck(C.fusion) && (this.hasFieldGolem() || this.myMonsters.filter(m => AG_MONSTER_CODES.has(m.code)).length >= 3);
      return (this.s.lp[this.me] ?? 8000) > 2000 && (poly || own) ? (poly ? 197 : 165) : -200;
    }

    if (code === C.overloadFusion) return this.inExtra(C.chaosGiant) &&
      [...this.myGy, ...this.myMonsters.filter(m => !this.isBoss(m))].filter(m => AG_MONSTER_CODES.has(m.code)).length >= 4 ? 235 : -160;
    if (code === C.phantasmGate) return this.foes.reduce((sum, f) => sum + Math.max(0, this.removalScore(f, 'destroy', false)), 0) >= 110 ? 290 : -150;
    if (code === C.forbiddenCrown) return this.foeFaceUpMonsters.some(f => !f.disabled &&
      publicNegationTargetValue(this.toUtility(f), { cards: this.uCards }) >= 90) && this.battleDamage() < oppLp ? 272 : -150;
    if (code === C.limiterRemoval) return this.battleDamage(this.myMonsters, this.foes, 2) >= oppLp &&
      this.battleDamage() < oppLp ? 384 : -150;

    if (code === C.superPoly) {
      return this.canProfitablySuperPoly() ? 275 : -300;
    }

    if (code === C.droplet) {
      const highThreat = this.foeFaceUpMonsters.some(
        f => !f.disabled && publicNegationTargetValue(this.toUtility(f), { cards: this.uCards, targeted: false }) >= 90,
      );
      const hasFodder = this.hand.filter(h => h.code !== C.droplet).length > 0 ||
        this.myBackrow.some(b => b.code === C.advance || b.code === C.geartown);
      return highThreat && hasFodder ? 288 : -200;
    }

    if (code === C.ttt) {
      if (this.foes.length > 0 && this.myMonsters.length < 5) return 284;
      if (!this.obs.drollActive) return 268;
      return this.s.turn === 1 ? 210 : -100;
    }

    if (code === C.calledBy || code === C.crossout || code === C.imperm) {
      return -200;
    }

    if (code === C.starvingVenom && c.location === LOC.MZ) {
      return this.foeFaceUpMonsters.some(f => this.cardLevel(f) >= 5) ? 205 : -100;
    }

    if (code === C.dragostapelia && c.location === LOC.MZ) {
      return this.foeFaceUpMonsters.some(f => !f.disabled && this.cardLevel(f) >= 2) ? 220 : -100;
    }

    if (code === C.mudragon && c.location === LOC.MZ) {
      return 180;
    }

    if (code === C.triphyoverutum && c.location === LOC.GY) {
      return this.myMonsters.length < 5 ? 204 : -50;
    }

    return 120;
  }

  private scoreIdleNormalSummon(c: Card): number {
    const code = c.code;
    if (this.obs.cancelledSummons.has(code)) return -500;
    const lv = this.cardLevel(c);
    const nonBossCount = this.myMonsters.filter(m => !this.isBoss(m)).length;
    const freeAgTribute =
      this.obs.advanceTributeFree && (code === C.golem || code === C.darkGolem || code === C.dragon);
    const geartownSingleTribute =
      this.hasLiveFaceUp(C.geartown, this.me) && nonBossCount >= 1 && (code === C.darkGolem || code === C.golem);
    const dragonFree =
      code === C.dragon &&
      this.myMonsters.every(m => (this.cardRace(m) & RACE_MACHINE) !== 0 && (this.cardAttr(m) & ATTR_EARTH) !== 0);
    if (code === C.nightExpressKnight) {
      if (!this.isOwnTurn || !this.isMain1 || this.foes.length || this.s.turn === 1) return -300;
      const discardable = this.myMonsters.filter(m => !this.isBoss(m)).sort((a, b) => this.cardAtk(a) - this.cardAtk(b));
      const [first, second] = discardable;
      const after = [...this.myMonsters.filter(m => m !== first && m !== second), { ...c, position: POS.ATTACK }];
      if (first && second && this.battleDamage() < this.s.lp[this.opp] &&
        this.battleDamage(after) >= this.s.lp[this.opp]) return 388;
      return -300;
    }
    const allowTribute = dragonFree || freeAgTribute || geartownSingleTribute;

    const guarded = guardNormalSummon(code, lv, allowTribute);
    if (guarded !== undefined) return guarded;

    if (code === C.wyvern) return this.obs.usedThisTurn.has(C.wyvern) ? 140 : 232;
    if (code === C.darkGolem) return this.obs.usedThisTurn.has(C.darkGolem) ? 195 : 230;
    if (code === C.tanker) {
      const hasTarget = this.hand.some(h => h.code !== C.tanker && AG_MONSTER_CODES.has(h.code)) ||
        (this.foes.length > 0 && this.myGy.some(g => AG_MONSTER_CODES.has(g.code)));
      return hasTarget ? 226 : 155;
    }
    if (code === C.commander) return 222;
    if (code === C.frame) return !this.obs.usedThisTurn.has(C.frame) && this.hand.length >= 2 ? 220 : 150;
    if (code === C.scrapRecycler) return 218;
    if (code === C.bulletTrain) return 214;
    if (code === C.golem) return this.inHand(C.fusion) || this.hasLiveFaceUp(C.duel, this.me) ? 212 : 175;
    if (code === C.karakuriFrog) return 206;
    if (code === C.tapeMeasureKnight) return 196;
    if (code === C.dragon) return 190;
    if (code === C.statue) return 188;
    if (code === C.box) return this.myMonsters.some(m => (this.cardRace(m) & RACE_MACHINE) !== 0) ? 165 : 110;
    return 125;
  }

  private scoreIdleSpSummon(c: Card): number {
    const code = c.code;
    if (this.obs.cancelledSpSummons.has(code) || this.obs.fortressLock && !AG_MONSTER_CODES.has(code) ||
      c.location === LOC.EXTRA && this.obs.machineExtraLock && !(this.cardRace(c) & RACE_MACHINE)) return -500;
    if (code === C.jizukiru) return this.foeFaceUpMonsters.some(f => this.removalScore(f, 'send', false) >= 105) ? 282 : -160;
    if (c.location === LOC.EXTRA) {
      const turnOneGuard = guardTurnOneExtraSummon(code, this.s.turn);
      if (turnOneGuard !== undefined) return turnOneGuard;
    }

    const nonBossBodies = this.myMonsters.filter(m => !this.isBoss(m));
    const earthMachineFodder = nonBossBodies.filter(
      m =>
        (this.cardRace(m) & RACE_MACHINE) !== 0 &&
        (this.cardAttr(m) & ATTR_EARTH) !== 0 &&
        !(this.inHand(C.fusion) && (m.code === C.golem || m.code === C.darkGolem) && this.myMonsters.filter(x => x.code === C.golem || x.code === C.darkGolem).length === 1),
    );

    if (code === C.statue && c.location === LOC.HAND) return 265;

    // Zero-cost Xyz rank-ups
    if (code === C.cyberDragonInfinity) return 268;
    if (code === C.sargas && this.myMonsters.some(m => m.code === C.merrymaker)) return 260;
    if (code === C.gustavRocket && this.obs.ggName === C.gustavMax && this.myMonsters.some(m => m.code === C.ggGamer))
      return this.hand.length ? 254 : -120;
    if (code === C.gustavRocket && this.myMonsters.some(m => m.code === C.gustavMax)) {
      const usedGustav = this.obs.usedThisTurn.has(C.gustavMax) ||
        this.myMonsters.some(m => m.code === C.gustavMax && ((m.overlays?.length ?? m.materials ?? 0) === 0));
      return usedGustav && this.hand.length >= 1 ? 252 : -120;
    }

    // Core Link-1 / Link-2 engine
    if (code === C.ballista) {
      if (this.obs.usedThisTurn.has(C.ballista)) return -150;
      return earthMachineFodder.length >= 2 ? 224 : -180;
    }
    if (code === C.clockworkKnight) {
      if (this.obs.usedThisTurn.has(C.clockworkKnight)) return -150;
      const hasSmallNonLink = nonBossBodies.some(m => (this.cardType(m) & TYPE_LINK) === 0 && (m.baseAttack ?? CARD_META[m.code]?.[4] ?? this.cardAtk(m)) <= 1000);
      const hasContSpell = this.inDeck(C.clockworkNight) && this.myBackrow.some(b => this.clockworkCost(b) ||
        b.code === C.fortress && this.isFaceUp(b));
      return hasSmallNonLink && (hasContSpell || this.myGy.some(g => this.isMonster(g) && this.cardAtk(g) <= 1000)) ? 218 : -150;
    }

    // Rank 10 Trains
    const lv10Fodder = nonBossBodies.filter(m => this.cardLevel(m) === 10 && (this.cardType(m) & (TYPE_XYZ | TYPE_LINK)) === 0);
    if (code === C.gustavMax) {
      return lv10Fodder.length >= 2 ? ((this.s.lp[this.opp] ?? 8000) <= 2000 ? 380 : 228) : -150;
    }
    if (code === C.liebe) {
      return lv10Fodder.length >= 2 && (this.obs.usedThisTurn.has(C.gustavMax) || !this.inExtra(C.gustavMax)) ? 220 : lv10Fodder.length >= 2 ? 198 : -150;
    }

    // Rank 4 / 5 / 8 Xyz
    const lv4Fodder = nonBossBodies.filter(m => this.cardLevel(m) === 4 && (this.cardType(m) & (TYPE_XYZ | TYPE_LINK)) === 0);
    if (code === C.merrymaker) {
      return lv4Fodder.length >= 2 && this.inExtra(C.sargas) && this.inDeck(C.regulus) && !this.obs.drollActive ? 221 : -150;
    }
    if (code === C.ggGamer) {
      const machineFodder = lv4Fodder.filter(m => this.cardRace(m) & RACE_MACHINE);
      return machineFodder.length >= 2 && this.ggRoute() ? 219 : -150;
    }
    if (code === C.cyberDragonNova) {
      const lv5Fodder = nonBossBodies.filter(m => this.cardLevel(m) === 5 && (this.cardType(m) & (TYPE_XYZ | TYPE_LINK)) === 0);
      return lv5Fodder.length >= 2 && this.inExtra(C.cyberDragonInfinity) ? 225 : -150;
    }
    if (code === C.baguoska) {
      if (this.s.turn === 1 || this.isMain2) {
        const hasOtherLinkOrTower = this.myMonsters.some(m => m.code === C.chaosGiant || m.code === C.howitzer);
        return lv4Fodder.length >= 2 && !hasOtherLinkOrTower ? 186 : -120;
      }
      return -200;
    }
    if (code === C.dugares) {
      if (this.s.turn >= 2 && this.isMain1 && lv4Fodder.length >= 2 && this.myMonsters.some(m => m.code === C.chaosGiant || m.code === C.ultimateGolem)) {
        return 192;
      }
      return -180;
    }

    // Utility Links
    if (code === C.spLittleKnight) {
      if (this.s.turn >= 2 && this.isMain1 && this.foes.length === 0) return -250;
      const hasExtraFodder = nonBossBodies.some(m => this.isExtraMonster(m));
      const hasTarget = this.foes.length > 0 || this.foeBackrow.length > 0 || this.foeGy.length > 0;
      return nonBossBodies.length >= 2 && hasExtraFodder && hasTarget ? (this.isMain2 || this.s.turn === 1 ? 188 : 174) : -180;
    }
    if (code === C.ipMasquerena) {
      return (this.s.turn === 1 || this.isMain2) && nonBossBodies.filter(m => (this.cardType(m) & TYPE_LINK) === 0).length >= 2 && this.inExtra(C.spLittleKnight)
        ? 182
        : -180;
    }
    if (code === C.wpNight) {
      return (this.s.turn === 1 || this.isMain2) && nonBossBodies.length >= 3 ? 180 : -200;
    }
    if (code === C.qliphortGenius) {
      const machineFodder = nonBossBodies.filter(m => (this.cardRace(m) & RACE_MACHINE) !== 0);
      return machineFodder.length >= 2 && this.foeFaceUpMonsters.length > 0 && !this.inExtra(C.ballista) ? 168 : -200;
    }
    if (code === C.ambulo) {
      const canPay = (this.s.lp[this.me] ?? 8000) > 2000;
      const wantFusion = this.inDeck(C.fusion) && (this.hasFieldGolem() || nonBossBodies.length >= 3);
      const wantSuperPoly = this.inDeck(C.superPoly) && (this.fusionPlans().length || this.ambuloTarget());
      return canPay && nonBossBodies.length >= 2 && (wantFusion || wantSuperPoly) ? 164 : -220;
    }
    if (code === C.tyPhon) {
      const recovery = this.myMonsters.length === 1 && effectDisabled(this.myMonsters[0]) &&
        this.battleDamage() < this.s.lp[this.opp] && this.foes.some(f => this.cardAtk(f) >= this.cardAtk(this.myMonsters[0]));
      if ((this.isMain2 || this.isMain1 && recovery) && this.foes.some(f => this.cardAtk(f) >= 3000) &&
          this.myMonsters.every(m => !this.isBoss(m) || effectDisabled(m))) {
        return 176;
      }
      return -250;
    }

    return -120;
  }

  private scoreIdleReposition(c: Card): number {
    const inDef = ((c.position ?? 0) & POS.DEFENSE) !== 0;
    if (c.code === C.baguoska) {
      return inDef ? -200 : this.isMain2 || this.s.turn === 1 ? 160 : -100;
    }
    if (inDef && this.isMain1 && this.cardAtk(c) >= 1600) {
      return this.canAttack(c) ? 145 : -50;
    }
    if (!inDef && (this.isMain2 || this.s.turn === 1) && this.cardAtk(c) <= 1000 && (this.cardType(c) & TYPE_LINK) === 0) {
      return 120;
    }
    return -100;
  }

  private scoreIdleSetSpellTrap(c: Card): number {
    if (!this.isSpell(c) && !this.isTrap(c)) return -500;
    if (this.obs.noSetLock) return -500;
    if (this.inHand(C.advance) && !this.obs.usedThisTurn.has(C.advance)) return -400;
    if (this.myBackrow.length >= 4) return -200;

    // Only set Quick-Play spells & Traps at end of turn / MP2 (or Turn 1 after plays)
    if (c.code === C.duel) return 55;
    if (c.code === C.imperm) return 52;
    if (c.code === C.superPoly) return this.hand.length >= 2 ? 50 : -50;
    if (c.code === C.calledBy || c.code === C.crossout || c.code === C.droplet) return 48;
    if (c.code === C.urgentSchedule) {
      return this.s.turn === 1 || this.isMain2 ? 44 : -100;
    }
    return -100;
  }

  private battleCmd(): Decision {
    this.obs.pendingCode = 0;
    const choices = this.p.choices ?? [];
    if (choices.length === 0) return this.fail('empty battle choices');

    const attackChoices = choices.filter(ch => ch.label === '攻击');
    const actChoices = choices.filter(ch => ch.label === '发动');
    const toMain2Choice = choices.find(ch => ch.label.replaceAll(' ', '') === '进入主要阶段2');
    const toEndChoice = choices.find(ch => ch.label === '结束回合' || ch.label === '进入结束阶段');

    let bestAct: { choice: Choice; card: Card; score: number } | undefined;
    for (const ch of actChoices) {
      const c = this.choiceCard(ch);
      if (!c) continue;
      let s = -100;
      if (c.code === C.duel && this.foes.length > 0 && this.hasFieldGolem()) s = 280;
      else if (c.code === C.superPoly && this.canProfitablySuperPoly() && attackChoices.length === 0) s = 240;
      else if (c.code === C.limiterRemoval && this.battleDamage() < this.s.lp[this.opp] &&
        this.battleDamage(this.myMonsters, this.foes, 2) >= this.s.lp[this.opp]) s = 390;
      else if (c.code === C.droplet && this.foeFaceUpMonsters.some(f => !f.disabled && this.cardAtk(f) >= 3500)) s = 210;
      if (s > 0 && (!bestAct || s > bestAct.score)) {
        bestAct = { choice: ch, card: c, score: s };
      }
    }
    if (bestAct) {
      this.obs.pendingCode = bestAct.card.code;
      return this.emit({ value: bestAct.choice.value }, `battle-activate-${bestAct.card.code}`, bestAct.card.code);
    }

    if (!this.obs.zeroBattleDamage && attackChoices.length > 0) {
      let bestAtk: { choice: Choice; card: Card; score: number } | undefined;
      for (const ch of attackChoices) {
        const atkCard = this.choiceCard(ch);
        if (!atkCard) continue;
        const directCapable = Boolean((atkCard as { direct?: boolean }).direct);
        if (!this.canAttack(atkCard, directCapable)) continue;
        let score = 100 + this.cardAtk(atkCard) / 50;
        if (atkCard.code === C.chaosGiant && this.foes.length >= 2) score += 120;
        else if (this.foes.length > 0) score = 200 - this.cardAtk(atkCard) / 100;
        if (!bestAtk || score > bestAtk.score) {
          bestAtk = { choice: ch, card: atkCard, score };
        }
      }
      if (bestAtk) {
        this.obs.lastAttacker = bestAtk.card;
        this.obs.pendingCode = bestAtk.card.code;
        return this.emit({ value: bestAtk.choice.value }, `attack-${bestAtk.card.code}`, bestAtk.card.code);
      }
    }

    if (toMain2Choice) return this.emit({ value: toMain2Choice.value }, 'to-main2');
    if (toEndChoice) return this.emit({ value: toEndChoice.value }, 'battle-to-end');
    if (attackChoices.length > 0) {
      let forcedBest: { choice: Choice; card: Card; score: number } | undefined;
      for (const ch of attackChoices) {
        const atkCard = this.choiceCard(ch);
        if (!atkCard) continue;
        const score = this.foes.length > 0
          ? Math.max(...this.foes.map(f => this.forcedAttackScore(atkCard, f)))
          : this.cardAtk(atkCard);
        if (!forcedBest || score > forcedBest.score) {
          forcedBest = { choice: ch, card: atkCard, score };
        }
      }
      if (forcedBest) {
        this.obs.lastAttacker = forcedBest.card;
        this.obs.pendingCode = forcedBest.card.code;
        return this.emit({ value: forcedBest.choice.value }, `forced-attack-${forcedBest.card.code}`, forcedBest.card.code);
      }
    }
    return this.emit({ value: choices[choices.length - 1].value }, 'battle-fallback');
  }

  private effectYn(): Decision {
    const code = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? 0;
    if (this.p.card) {
      const resolved = this.resolveBoardCard(this.p.card);
      if (resolved.location === LOC.MZ && (resolved.disabled || (this.hasSkillDrain() && code === C.tanker))) {
        return this.emit({ yes: false }, `disabled-effectyn-${code}`, code);
      }
    }

    if (code === C.spLittleKnight) return this.emit({ yes: this.spScore(desc, this.oppTopChain()) > 0 }, 'sp-effect-yn', code);
    const guarded = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foeFaceUpMonsters.length > 0,
      hasFoeAnyCard: this.foes.length > 0 || this.foeBackrow.length > 0,
      foeGyLength: this.foeGy.length,
    });
    if (guarded !== undefined) {
      return this.emit({ yes: guarded }, `guard-effectyn-${code}`, code);
    }

    // Revolving Switchyard (1): sets opponent battle damage to 0 for rest of turn!
    if (code === C.revolvingSwitchyard && (desc === 0 || desc === C.revolvingSwitchyard * 16)) {
      const ok = this.s.turn === 1 || !this.isOwnTurn || this.isMain2;
      return this.emit({ yes: ok }, `switchyard-yn-${ok}`, code);
    }

    // Fortress (3): locks Special Summons into AG for rest of turn
    if (code === C.fortress) {
      const hasAgTarget = this.useFortress() && this.taxScore(215, LOC.HAND, LOC.GY) > 0;
      return this.emit({ yes: hasAgTarget }, `fortress-yn-${hasAgTarget}`, code);
    }

    if (code === C.clockworkKnight) {
      const knight = this.p.card ?? this.myMonsters.find(m => m.code === code);
      return this.emit({ yes: Boolean(knight && this.clockworkScore(knight, desc) > 0) }, 'clockwork-knight', code);
    }

    if (code === C.ggGamer && desc === code * 16) return this.emit({ yes: this.positionShiftValue() > 0 }, 'gg-position', code);

    // Derricrane (2): pop 1 opponent card
    if (code === C.derricrane && this.locationIsGy(this.p.card)) {
      const hasFoe = this.foes.length > 0 || this.foeBackrow.length > 0;
      return this.emit({ yes: hasFoe }, `derricrane-pop-${hasFoe}`, code);
    }

    // Sargas (+2): pop/bounce 1 card on field (never activate without a worthwhile target)
    if (code === C.sargas && desc === C.sargas * 16 + 2) {
      const ok = this.sargasHasTarget();
      return this.emit({ yes: ok }, `sargas-pop-${ok}`, code);
    }

    // Search triggers under Droll
    if (
      this.obs.drollActive &&
      (code === C.wyvern || code === C.darkGolem || code === C.box || code === C.ballista || code === C.liebe)
    ) {
      return this.emit({ yes: false }, `droll-skip-${code}`, code);
    }

    // Regulus / Infinity / Gustav Rocket / Dragon / WP Night / S:P2 negates & interruptions via EffectYn
    if (
      code === C.regulus &&
      this.p.card?.location === LOC.MZ
    ) {
      const oppLink = this.oppTopChain();
      const shouldNegate = Boolean(
        oppLink && (publicEffectClearsBoard(oppLink) || assessPublicEffect(oppLink, { cards: this.uCards }).priority >= 70),
      );
      return this.emit({ yes: shouldNegate }, `regulus-yn-${shouldNegate}`, code);
    }

    return this.emit({ yes: true }, `effectyn-yes-${code}`, code);
  }

  private yesNo(): Decision {
    const code = this.activeSourceCode();

    // Special Schedule optional opponent token summon
    if (code === C.specialSchedule) {
      const enableUrgent =
        !this.obs.usedThisTurn.has(C.urgentSchedule) &&
        this.foes.length <= this.myMonsters.length &&
        (this.inHand(C.urgentSchedule) || this.inHand(C.statue));
      return this.emit({ yes: enableUrgent }, `special-schedule-token-${enableUrgent}`, code);
    }

    // GG Gamer optional copy name from GY Machine Xyz
    if (code === C.ggGamer) {
      const canRankUp = (this.inGy(C.cyberDragonNova) && this.inExtra(C.cyberDragonInfinity)) ||
        (this.inGy(C.gustavMax) && this.inExtra(C.gustavRocket) && this.hand.length >= 1);
      return this.emit({ yes: canRankUp }, `gg-copy-${canRankUp}`, code);
    }

    // Tape Measure Knight optional level modulation
    if (code === C.tapeMeasureKnight) {
      const wantMod = this.myMonsters.some(
        m => m.code !== C.tapeMeasureKnight && (this.cardLevel(m) === 10 || this.cardLevel(m) === 8 || this.cardLevel(m) === 5),
      );
      return this.emit({ yes: wantMod }, `tape-level-${wantMod}`, code);
    }

    // Gustav Rocket End Phase detach vs destroy
    if (code === C.gustavRocket) {
      return this.emit({ yes: true }, 'gustav-rocket-detach', code);
    }

    // Battle replay confirmation (opcode 30 or desc 30/31): only continue attack if safe
    if (this.p.opcode === 30 || this.p.description === 30 || this.p.description === 31) {
      const last = this.obs.lastAttacker;
      const att = last && this.myMonsters.find(x => x.code === last.code && x.sequence === last.sequence);
      const safe = Boolean(att && (this.p.description === 31 ?
        !this.obs.noDirect && (!this.foes.length || last?.direct && !att.disabled) : this.canAttack(att, last?.direct)));
      return this.emit({ yes: safe }, `battle-replay-${safe}`, code);
    }

    return this.emit({ yes: true }, `yesno-accept-${code}`, code);
  }

  private option(): Decision {
    const choices = this.p.choices ?? [];
    if (choices.length === 0) return this.emit({ value: 0 }, 'option-empty');

    const src = this.activeSourceCode();
    let bestPos = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < choices.length; i++) {
      const ch = choices[i];
      const desc = ch.descriptionId ?? ch.description ?? ch.card?.description ?? (/^\d+$/.test(ch.label) ? Number(ch.label) : ch.value);
      const label = ch.label ?? '';
      let score = 10 - i;

      if (src === C.lightningStorm || Math.floor(desc / 16) === C.lightningStorm) {
        const isBackrow = desc === C.lightningStorm * 16 + 1 || label.includes('魔法') || label.includes('陷阱');
        if (isBackrow) {
          score = this.foeBackrow.length >= 1 ? 200 + this.foeBackrow.length * 20 : -50;
        } else {
          const scaryAtk = this.foeFaceUpMonsters.filter(m => ((m.position ?? 0) & POS.ATTACK) !== 0 && this.removalScore(m) >= 85).length;
          score = this.foeBackrow.length === 0 ? 220 : 120 + scaryAtk * 35;
        }
      } else if (src === C.ttt || Math.floor(desc / 16) === C.ttt) {
        if (desc === C.ttt * 16 + 1 || label.includes('控制权')) {
          const stealable = this.foes.some(m => this.cardAtk(m) >= 2000 || this.removalScore(m) >= 80);
          score = stealable && this.myMonsters.length < 5 ? 250 : -50;
        } else if (desc === C.ttt * 16 || label.includes('抽')) {
          score = !this.obs.drollActive ? 210 : -200;
        } else {
          score = this.s.turn === 1 ? 180 : 100;
        }
      } else if (src === C.dugares || Math.floor(desc / 16) === C.dugares) {
        if (desc === C.dugares * 16 + 2 || label.includes('2倍') || label.includes('攻击力')) {
          score = this.s.turn >= 2 && this.isMain1 && this.myMonsters.some(m => this.cardAtk(m) >= 3000) ? 260 : 40;
        } else if (desc === C.dugares * 16 || label.includes('抽')) {
          score = !this.obs.drollActive ? 200 : -100;
        } else {
          score = 150;
        }
      } else if (src === C.gustavRocket || Math.floor(desc / 16) === C.gustavRocket) {
        if (label.includes('破坏') && !label.includes('无效')) score = -300;
        else if (label.includes('取除') || i === 0) score = 250;
      } else if (src === C.sargas || Math.floor(desc / 16) === C.sargas) {
        const isReturn = desc === C.sargas * 16 + 4 || label.includes('手卡') || label.includes('弹回');
        const isDestroy = desc === C.sargas * 16 + 3 || label.includes('破坏');
        const target = this.obs.sargasTarget;
        if (target) {
          if (target.controller === this.me) {
            const wantPopOwn = target.code === C.geartown || target.code === C.fortress;
            if (isDestroy) score = wantPopOwn ? 260 : 60;
            else if (isReturn) score = wantPopOwn ? 80 : 200;
          } else {
            const destroyVal = this.removalScore(target, 'destroy', true);
            const returnVal = this.removalScore(target, 'return', true);
            if (isReturn) score = 200 + returnVal + (returnVal >= destroyVal ? 15 : 0);
            else if (isDestroy) score = 200 + destroyVal;
          }
        } else if (isReturn) {
          score = 220;
        } else if (isDestroy) {
          score = this.hasLiveFaceUp(C.geartown, this.me) && this.foes.length === 0 ? 250 : 180;
        }
      } else if (src === C.revolvingSwitchyard || Math.floor(desc / 16) === C.revolvingSwitchyard) {
        if (desc === C.revolvingSwitchyard * 16 + 1 || i === 1) score = 240;
        else score = this.s.turn === 1 ? 150 : -100;
      } else if (src === C.ambulo || Math.floor(desc / 16) === C.ambulo) {
        score = desc === C.ambulo * 16 + 1 || i === 1 ? 240 : 40;
      } else if (
        (src === C.darkGolem || src === C.golem || src === C.dragon || src === C.nightExpressKnight) &&
        choices.length >= 2
      ) {
        // Prefer reduced/no-tribute summon branch (Advance / Geartown / Dragon / Night Express) over standard 2-tribute!
        const descCard = Math.floor(desc / 16);
        if (descCard === C.advance || label.includes('不用解放') || label.includes('不解放')) score = 300;
        else if (descCard === C.dragon || descCard === C.nightExpressKnight) score = 280;
        else if (descCard === C.geartown) score = 250;
        else if (i > 0) score = 220;
        else score = 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestPos = i;
      }
    }

    const picked = choices[bestPos];
    return this.emit({ value: picked.value }, `option-${src}-${picked.value}`, src);
  }

  private chain(): Decision {
    const choices = this.p.choices ?? [];
    if (choices.length === 0) return this.fail('empty chain choices');

    const passChoice = choices.find(ch => ch.value === -1 || ch.label.includes('不连锁'));
    const chainChoices = choices.filter(ch => ch !== passChoice);
    if (chainChoices.length === 0) {
      return this.emit({ value: passChoice?.value ?? -1 }, 'chain-empty');
    }

    const oppTop = this.oppTopChain();
    const chainTop = this.publicChains.at(-1);
    let best: { choice: Choice; card: Card; score: number } | undefined;

    for (const ch of chainChoices) {
      const c = this.choiceCard(ch);
      if (!c) continue;
      const score = this.scoreChainCandidate(c, oppTop, chainTop);
      if (!best || score > best.score) {
        best = { choice: ch, card: c, score };
      }
    }

    if (!best || best.score <= 0) {
      if (passChoice) {
        return this.emit({ value: passChoice.value }, 'chain-pass');
      }
      const forced = best ?? { choice: chainChoices[0], card: this.choiceCard(chainChoices[0])!, score: 0 };
      this.obs.pendingCode = forced.card?.code ?? 0;
      return this.emit({ value: forced.choice.value }, 'chain-forced', forced.card?.code ?? 0);
    }

    this.obs.pendingCode = best.card.code;
    return this.emit({ value: best.choice.value }, `chain-${best.card.code}`, best.card.code);
  }

  private scoreChainCandidate(c: Card, oppTop: PublicEffect | undefined, chainTop: PublicEffect | undefined): number {
    const code = c.code;
    if (this.obs.dominusLock && this.isMonster(c) && (this.cardAttr(c) & 0x26)) return -170;

    // Enforce handtrap phase guardrail
    if (GENERIC_HANDTRAPS.has(code)) {
      if (!guardHandTrapPhase(code, this.isOwnTurn, this.s.phase, this.isEndPhase)) {
        // Exception: Ash against opponent's Maxx "C" / Fuwalos on our turn!
        if (!(code === C.ash && this.isOwnTurn && oppTop && isDrawTax(oppTop.card))) {
          return -500;
        }
      }
    }

    // Never negate or disrupt our own chain link!
    const isReactiveNegate =
      code === C.ash || code === C.imperm || code === C.calledBy || code === C.crossout ||
      code === C.regulus || code === C.cyberDragonInfinity || code === C.gustavRocket ||
      code === C.dragon || code === C.wpNight || code === C.triphyoverutum;

    if (isReactiveNegate && !oppTop) {
      // Allow set Imperm on opponent Main Phase if high-value target exists
      if (code === C.imperm && !this.isOwnTurn && !chainTop) {
        return this.foeFaceUpMonsters.some(
          f => !f.disabled && publicNegationTargetValue(this.toUtility(f), { cards: this.uCards, targeted: true }) >= 95,
        )
          ? 185
          : -100;
      }
      return -400;
    }

    const oppAssessment = oppTop
      ? assessPublicEffect(oppTop, {
          cards: this.uCards,
          chains: this.publicChains,
          turnPlayer: this.s.turnPlayer,
          phase: this.s.phase,
          lp: this.s.lp,
          plannedSpecialSummons: true,
        })
      : undefined;
    const oppPriority = oppAssessment?.priority ?? 0;
    const clearsBoard = oppTop ? publicEffectClearsBoard(oppTop) : false;
    const spSummons = oppTop ? publicEffectSpecialSummons(oppTop) : false;
    if (isDrawTax(code) || code === C.droll) {
      const score = drawHandTrapScore(c, { cards: this.uCards, chains: this.publicChains, used: new Set(),
        turn: this.s.turn, turnPlayer: this.s.turnPlayer, lp: this.s.lp, phase: this.s.phase }, {
        drawLocked: this.obs.drollActive, ownDrawTaxActive: this.obs.ownDrawTaxActive, opponentDrawTaxActive: this.obs.enemyTaxes.size > 0,
        canContinueWithoutSearch: this.myMonsters.length > 1,
      });
      if (score !== undefined) return score;
      return !this.isOwnTurn && !this.obs.drollActive && !this.obs.ownDrawTaxActive &&
        (spSummons || !chainTop && this.s.phase <= MAIN1) ? 245 : -160;
    }
    if (code === C.fortress && c.location === LOC.GY) return this.useFortress() ? this.taxScore(215, LOC.HAND, LOC.GY) : -150;
    if (code === C.ggGamer && c.description === code * 16) return this.positionShiftValue();
    if (code === C.clockworkKnight) return this.clockworkScore(c, c.description ?? 0);
    if (code === C.citadel) {
      if (c.location === LOC.GY) return this.taxScore(215, LOC.GY);
      const value = (m: Card) => this.foeFaceUpMonsters.filter(f => this.cardAtk(f) <= this.cardAtk(m))
        .reduce((sum, f) => sum + Math.max(0, this.removalScore(f, 'destroy', false)), 0);
      return this.myMonsters.some(m => (this.cardRace(m) & RACE_MACHINE) && !this.isBoss(m) && value(m) >= 100) ? 252 : -150;
    }
    if (code === C.dominusPurge) {
      const futureDark = this.inHand(C.superPoly) || this.inDeck(C.superPoly) && this.inExtra(C.ambulo);
      return oppTop && oppPriority >= 70 && (c.location === LOC.SZ || oppPriority >= 90 ||
        !futureDark && !this.myMonsters.some(m => this.cardAttr(m) & 0x26)) ? 228 : -160;
    }
    if (code === C.forbiddenCrown) return oppTop?.location === LOC.MZ && oppPriority >= 75 ? 237 : -150;
    if (code === C.limiterRemoval) return this.isOwnTurn && this.isBattlePhase ? this.scoreIdleActivate(c) : -150;
    const actProtected = oppTop ? publicActivationNegationProtected(oppTop, { cards: this.uCards }) : false;

    if (code === C.ash) {
      if (!oppTop || actProtected) return -300;
      if (this.isOwnTurn && isDrawTax(oppTop.card)) return 295;
      return clearsBoard || spSummons || oppPriority >= 70 ? 230 : -100;
    }

    if (code === C.calledBy) {
      if (!oppTop) return -300;
      const inOppGy = this.foeGy.some(g => g.code === oppTop.card && this.isMonster(g));
      if (inOppGy && (oppPriority >= 70 || oppTop.card === C.ash || oppTop.card === C.maxx || oppTop.card === C.droll || oppTop.card === C.fuwalos)) {
        return 285;
      }
      return -200;
    }

    if (code === C.crossout) {
      if (!oppTop || !this.inDeck(oppTop.card)) return -400;
      if (oppPriority >= 75 || oppTop.card === C.ash || oppTop.card === C.maxx || oppTop.card === C.imperm || oppTop.card === C.droll || oppTop.card === C.fuwalos) {
        return 280;
      }
      return -200;
    }

    if (code === C.imperm) {
      if (!oppTop || oppTop.location !== LOC.MZ) return -200;
      return clearsBoard || oppPriority >= 75 ? 225 : -100;
    }

    if (code === C.dragon) {
      if (!oppTop) return -300;
      const cheapCost = this.inDeck(C.golem) || this.hand.some(h => !this.isBoss(h)) || this.myMonsters.some(m => !this.isBoss(m));
      return cheapCost && (clearsBoard || oppPriority >= 65) ? 265 : -150;
    }

    if (code === C.gustavRocket) {
      if (!oppTop) return -300;
      return clearsBoard || oppPriority >= 65 ? 262 : -100;
    }

    if (code === C.cyberDragonInfinity) {
      if (!oppTop || actProtected) return -300;
      return clearsBoard || oppPriority >= 70 ? 260 : -100;
    }

    if (code === C.regulus) {
      if (!oppTop) return -300;
      return clearsBoard || oppPriority >= 70 ? 258 : -100;
    }

    if (code === C.wpNight) {
      if (!oppTop) return -300;
      if (c.description === C.wpNight * 16 + 1 || !chainTop) {
        return !this.isOwnTurn && this.foeFaceUpMonsters.some(f => (this.cardType(f) & TYPE_LINK) !== 0 && this.cardLevel(f) <= 2) ? 210 : -150;
      }
      return clearsBoard || oppPriority >= 75 ? 250 : -100;
    }

    if (code === C.triphyoverutum) {
      return !this.isOwnTurn ? 270 : -200;
    }

    if (code === C.spLittleKnight) return this.spScore(c.description ?? 0, oppTop);

    if (code === C.ipMasquerena) {
      if (this.isOwnTurn) return -300;
      const nonBoss = this.myMonsters.filter(m => !this.isBoss(m));
      return nonBoss.length >= 2 && (this.foes.length > 0 || this.foeBackrow.length > 0) ? 205 : -150;
    }

    if (code === C.duel) {
      if (this.foes.length > 0 && this.hasFieldGolem()) {
        if (this.isBattlePhase || !this.isOwnTurn || clearsBoard) return 248;
      }
      return -150;
    }

    if (code === C.superPoly) {
      if (chainTop && chainTop.owner === this.me) return -250;
      return this.canProfitablySuperPoly() && (!this.isOwnTurn || Boolean(oppTop)) ? 242 : -250;
    }

    if (code === C.droplet) {
      if (!oppTop || oppTop.location !== LOC.MZ || oppPriority < 85) return -250;
      const hasCheapCost = this.hand.some(h => h.code !== C.droplet && !GENERIC_HANDTRAPS.has(h.code)) ||
        this.myBackrow.some(b => b.code === C.catapult || b.code === C.fusion || b.code === C.advance);
      return hasCheapCost ? 238 : -200;
    }

    if (code === C.urgentSchedule) {
      return !this.isOwnTurn && this.isEndPhase === false && this.foes.length > this.myMonsters.length && Boolean(oppTop)
        ? 180
        : -150;
    }

    if (code === C.dragostapelia || code === C.fourHeavensVenom) {
      return !this.isOwnTurn && oppTop && oppTop.location === LOC.MZ && oppPriority >= 70 ? 222 : -150;
    }

    // Own trigger effects in chain (Box, Derricrane, Geartown, Wyvern, Dark Golem, etc.)
    if (
      code === C.box || code === C.geartown || code === C.derricrane ||
      code === C.wyvern || code === C.darkGolem || code === C.ballista ||
      code === C.tanker || code === C.commander || code === C.liebe
    ) {
      if (this.obs.drollActive && (code === C.box || code === C.wyvern || code === C.darkGolem || code === C.ballista || code === C.liebe)) {
        return -200;
      }
      return 220;
    }

    return -100;
  }

  private selectCard(): Decision {
    const pool = this.p.cards ?? [];
    if (pool.length === 0) {
      return this.p.cancelable ? this.emit({ cancel: true }, 'select-empty-cancel') : this.emit({ indices: [] }, 'select-empty');
    }

    const min = Math.max(0, this.p.min ?? 1);
    const max = Math.max(min, this.p.max ?? (min || 1));

    // Strict Battle Phase attack target isolation
    if (isBattleAttackTargetPrompt(this.isOwnTurn, this.isBattlePhase, this.obs.chain.length, min, max, pool)) {
      return this.selectBattleTarget(pool);
    }

    const src = this.activeSourceCode();
    const materialSource = src === C.ambulo && this.obs.copiedFusion ? this.obs.copiedFusion : src;
    const isMat = this.obs.pendingSummon === src && src > 0 || this.p.hint === 533 ||
      isMaterialSelectionPrompt(this.p.opcode, materialSource, pool, NON_MATERIAL_UNSELECT_SOURCES, FUSION_SOURCES) &&
      !(src === C.ambulo && !this.obs.copiedFusion);
    const scored = pool.map((card, idx) => ({
      idx,
      card,
      score: isMat ? this.scoreMaterialCard(card, materialSource, []) : this.scoreEffectTargetOrCost(card, src, pool),
    }));
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

    if (scored[0].score < -150 && this.p.cancelable) {
      return this.emit({ cancel: true }, `select-cancel-${src}`, src);
    }

    const chosen: number[] = [];
    const chosenCodes = new Set<number>();
    for (const item of scored) {
      if (chosen.length >= max) break;
      if (chosen.length < min) {
        chosen.push(item.idx);
        chosenCodes.add(item.card.code);
        continue;
      }
      // Multi-select up to max when profitable
      if (src === C.darkGolem && item.card.location === LOC.DECK && !chosenCodes.has(item.card.code) && item.score > 0) {
        chosen.push(item.idx);
        chosenCodes.add(item.card.code);
      } else if (src === C.frame && item.card.location === LOC.HAND && item.score > 50) {
        chosen.push(item.idx);
      } else if ((src === C.droplet || src === C.liebe) && item.card.controller === this.opp && item.score >= 70) {
        chosen.push(item.idx);
      }
    }

    const selected = pool[chosen[0]];
    if (src === C.sargas && selected && (selected.location === LOC.MZ || selected.location === LOC.SZ)) {
      this.obs.sargasTarget = selected;
    }
    if (src === C.ambulo && selected?.location === LOC.DECK) this.obs.copiedFusion = selected.code;
    if (src === C.ggGamer && selected?.location === LOC.GY &&
      (selected.code === C.gustavMax || selected.code === C.cyberDragonNova)) this.obs.ggName = selected.code;
    if (src === C.ambulo && !this.obs.copiedFusion && selected?.location === LOC.MZ && this.ambuloTarget()) this.obs.ambuloTarget = selected;
    if ((materialSource === C.superPoly || src === C.fourHeavensVenom) && selected?.location === LOC.EXTRA) this.obs.superPolyResult = selected.code;
    return this.emit({ indices: chosen }, `select-${src}`, src);
  }

  private selectBattleTarget(pool: readonly Card[]): Decision {
    const attacker =
      this.obs.lastAttacker ??
      this.myMonsters.filter(m => ((m.position ?? 0) & POS.ATTACK) !== 0).sort((a, b) => this.cardAtk(b) - this.cardAtk(a))[0];
    const uAtk = attacker ? this.toUtility(attacker) : undefined;

    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const foe = this.resolveBoardCard(pool[i]);
      let score = 0;
      if (uAtk) {
        score = this.battleSafe(attacker!, foe)
          ? publicBattleAttackValue(uAtk, this.toUtility(foe), { cards: this.uCards })
          : -1000;
        if (score > 0 && attacker?.code === C.chaosGiant && !attacker.disabled && ((foe.position ?? 0) & 12)) {
          score += Math.max(0, this.cardAtk(attacker) - this.cardDef(foe)) / 30;
        }
      } else {
        score = 100 - this.cardAtk(foe) / 50;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestScore <= 0 && this.p.cancelable) return this.emit({ cancel: true }, 'unsafe-battle-target');
    if (bestScore <= 0 && attacker) {
      let forcedIdx = 0;
      let forcedScore = -Infinity;
      for (let i = 0; i < pool.length; i++) {
        const s = this.forcedAttackScore(attacker, this.resolveBoardCard(pool[i]));
        if (s > forcedScore) {
          forcedScore = s;
          forcedIdx = i;
        }
      }
      return this.emit({ indices: [forcedIdx] }, 'forced-battle-target-min-loss', attacker.code);
    }
    return this.emit({ indices: [bestIdx] }, 'battle-target', attacker?.code ?? 0);
  }

  private unselect(): Decision {
    const pool = this.p.cards ?? [];
    const selected = this.p.selected ?? [];
    const src = this.activeSourceCode();

    if (pool.length === 0) {
      return this.emit({ cancel: true }, 'unselect-empty', src);
    }

    // Paired own+opponent stop check (e.g. Ballista / S:P / Qliphort Genius)
    if (!this.obs.pendingSummon && this.p.finishable && shouldStopPairedUnselect(selected, pool, c => this.isBoss(c, src))) {
      return this.emit({ cancel: true }, `unselect-stop-paired-${src}`, src);
    }

    // Droplet cost stop check: only send as many cards as worthwhile opponent effect monsters
    if (src === C.droplet && this.p.finishable && pool.every(c => c.controller === this.me)) {
      const worthFoes = Math.max(
        1,
        this.foeFaceUpMonsters.filter(
          f => !f.disabled && publicNegationTargetValue(this.toUtility(f), { cards: this.uCards, targeted: false }) >= 70,
        ).length,
      );
      if (selected.length >= Math.min(2, worthFoes)) {
        return this.emit({ cancel: true }, 'droplet-cost-enough', src);
      }
    }

    // Liebe S/T pop stop check: finish once all opponent backrow + own Geartown are chosen
    if (src === C.liebe && this.p.finishable && selected.length >= 1) {
      const hasMoreGood = pool.some(c => c.controller === this.opp || c.code === C.geartown);
      if (!hasMoreGood) return this.emit({ cancel: true }, 'liebe-stop', src);
    }

    // Dark Golem search up to 2 cards from Deck: pick 2 distinct cards before finishing
    const materialSource = src === C.ambulo && this.obs.copiedFusion ? this.obs.copiedFusion : src;
    const isMat = this.obs.pendingSummon === src && src > 0 || this.p.hint === 533 ||
      isMaterialSelectionPrompt(this.p.opcode, materialSource, pool, NON_MATERIAL_UNSELECT_SOURCES, FUSION_SOURCES) &&
      !(src === C.ambulo && !this.obs.copiedFusion);
    const scored = pool.map((card, idx) => ({
      idx,
      card,
      score: isMat ? this.scoreMaterialCard(card, materialSource, selected) : this.scoreEffectTargetOrCost(card, src, pool, selected),
    }));
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

    const best = scored[0];
    if (this.p.finishable) {
      const minNeed = this.p.min ?? 1;
      const maxAllow = this.p.max ?? 99;
      if (selected.length >= maxAllow) {
        return this.emit({ cancel: true }, `unselect-max-${src}`, src);
      }
      if (best.score <= 0 && selected.length >= minNeed) {
        return this.emit({ cancel: true }, `unselect-finish-${src}`, src);
      }
    }

    if (best.score < -150 && selected.length === 0 && this.p.cancelable) {
      if (src) this.obs.cancelledSpSummons.add(src);
      return this.emit({ cancel: true }, `unselect-cancel-${src}`, src);
    }

    return this.emit({ indices: [best.idx] }, `unselect-pick-${best.card.code}`, src);
  }

  private scoreMaterialCard(c: Card, src: number, selected: readonly GuardrailCard[]): number {
    if (src === C.tyPhon && effectDisabled(c)) return 280;
    if (src === C.superPoly && c.location === LOC.HAND) {
      const redundant = this.hand.filter(x => x.code === c.code).length > 1;
      return c.code === C.superPoly ? -300 : 130 + Number(redundant) * 50 -
        Number(GENERIC_HANDTRAPS.has(c.code)) * 40 - Number(c.code === C.fusion) * 75;
    }
    // Super Poly: strongly prefer eating opponent's monsters and protect our bosses!
    if (src === C.superPoly || src === C.fourHeavensVenom) {
      const plan = this.fusionPlans(this.obs.ambuloDark).find(p =>
        (!this.obs.superPolyResult || p.code === this.obs.superPolyResult) &&
        [...selected, c].every(m => p.cards.some(x => x.controller === m.controller && x.location === m.location && x.sequence === m.sequence)));
      if (plan) return 520 + plan.score + (c.controller === this.opp ? 10 : 0);
      if (c.controller === this.opp) {
        return 420 + Math.max(0, this.removalScore(c, 'send', false));
      }
      if (this.isBoss(c, src)) return -500;
      return 45 - this.cardAtk(c) / 100;
    }

    // Ancient Gear Fusion: pick 1 on-field Golem/Dark Golem first to unlock 3 Deck materials!
    if (src === C.overloadFusion) return AG_MONSTER_CODES.has(c.code) ? c.location === LOC.GY ? 340 : this.isBoss(c) ? -400 : 210 : -400;
    if (src === C.fusion) {
      if (c.location === LOC.DECK) {
        if (c.code === C.commander && !this.inGy(C.commander)) return 390;
        if (c.code === C.darkGolem || c.code === C.golem) return 375;
        if (c.code === C.tanker || c.code === C.frame || c.code === C.wyvern) return 360;
        return 340;
      }
      const alreadyHasFieldGolem = selected.some(
        s => s.location === LOC.MZ && (s.code === C.golem || s.code === C.darkGolem),
      );
      if (c.location === LOC.MZ && (c.code === C.golem || c.code === C.darkGolem) && !alreadyHasFieldGolem) {
        return 330;
      }
      if (this.isBoss(c, src)) return -420;
      if (c.location === LOC.HAND) return 140;
      return 110 - this.cardAtk(c) / 50;
    }

    // Ancient Gear Duel: pick 1 on-field Golem/Dark Golem + 2 GY AG monsters!
    if (src === C.duel) {
      if (c.location === LOC.GY) {
        if (c.code === C.commander && this.inHand(C.duel)) return 260;
        return 380;
      }
      const alreadyHasFieldGolem = selected.some(
        s => s.location === LOC.MZ && (s.code === C.golem || s.code === C.darkGolem),
      );
      if (c.location === LOC.MZ && (c.code === C.golem || c.code === C.darkGolem) && !alreadyHasFieldGolem) {
        return 330;
      }
      if (this.isBoss(c, src)) return -420;
      return 90;
    }

    // Direct Xyz rank-ups (Infinity on Nova/GG, Sargas on Merrymaker, Gustav Rocket on Gustav Max)
    if (src === C.cyberDragonInfinity && (c.code === C.cyberDragonNova || c.code === C.ggGamer)) return 400;
    if (src === C.sargas && c.code === C.merrymaker) return 400;
    if (src === C.gustavRocket && (c.code === C.gustavMax || c.code === C.ggGamer)) return 400;

    if (c.controller === this.opp) return 360 + Math.max(0, this.removalScore(c, 'send', false));
    if (this.isBoss(c, src)) return -400;

    // Preserve sole on-field Golem/Dark Golem if Ancient Gear Fusion is in hand
    if (
      (c.code === C.golem || c.code === C.darkGolem) &&
      c.location === LOC.MZ &&
      this.inHand(C.fusion) &&
      this.myMonsters.filter(m => m.code === C.golem || m.code === C.darkGolem).length === 1
    ) {
      return -220;
    }

    // S:P Little Knight needs >= 1 Extra Deck monster material to enable (1) banish
    if (src === C.spLittleKnight && selected.length === 0 && this.isExtraMonster(c)) {
      return 275;
    }

    if (c.code === C.derricrane && (src === C.gustavMax || src === C.liebe)) return 280;
    if (c.code === C.box || c.code === C.scrapRecycler || c.code === C.statue) return 245;
    if (c.code === C.wyvern || c.code === C.frame || c.code === C.commander || c.code === C.tanker) return 225;
    if (c.code === C.ballista || c.code === C.clockworkKnight) return 215;
    return 180 - this.cardAtk(c) / 50;
  }

  private scoreEffectTargetOrCost(
    c: Card,
    src: number,
    pool: readonly Card[],
    selected: readonly GuardrailCard[] = [],
  ): number {
    // Extra Deck Fusion / Xyz target selection (Fusion, Duel, Super Poly, Verte)
    if (pool.every(x => x.location === LOC.EXTRA) && src !== C.ggGamer) {
      return this.scoreExtraFusionTarget(c, src === C.ambulo && this.obs.copiedFusion ? this.obs.copiedFusion : src);
    }

    if (src === C.ambulo && !this.obs.copiedFusion && c.location === LOC.MZ) {
      const target = this.ambuloTarget();
      return target && c.controller === target.controller && c.sequence === target.sequence ? 500 : -150;
    }
    if (src === C.clockworkKnight && c.location === LOC.SZ) return this.clockworkCost(c) ? 300 : c.code === C.fortress ? 150 : -350;
    if (src === C.citadel && c.location === LOC.MZ && c.controller === this.me) return this.isBoss(c) ? -400 :
      this.foeFaceUpMonsters.filter(f => this.cardAtk(f) <= this.cardAtk(c))
        .reduce((sum, f) => sum + Math.max(0, this.removalScore(f, 'destroy', false)), 0);
    if (src === C.forbiddenCrown && c.location === LOC.MZ) return c.controller === this.opp ?
      publicNegationTargetValue(this.toUtility(c), { cards: this.uCards }) +
        (this.oppTopChain()?.sequence === c.sequence && this.oppTopChain()?.card === c.code ? 200 : 0) : -400;
    if (src === C.jizukiru && c.location === LOC.MZ) return c.controller === this.opp ? this.removalScore(c, 'send', false) : -400;

    // GG Gamer foolish from Extra/Deck or copy from GY
    if (src === C.ggGamer) {
      if (c.location === LOC.EXTRA) {
        if (c.code === C.cyberDragonNova && this.inExtra(C.cyberDragonInfinity)) return 395;
        if (c.code === C.gustavMax && this.inExtra(C.gustavRocket) && this.hand.length >= 1) return 350;
        return 80;
      }
      if (c.location === LOC.GY) {
        if (c.code === C.cyberDragonNova && this.inExtra(C.cyberDragonInfinity)) return 395;
        if (c.code === C.gustavMax && this.inExtra(C.gustavRocket)) return 350;
        return 60;
      }
    }

    // Verte Anaconda sending Fusion Spell from Deck
    if (src === C.ambulo && c.location === LOC.DECK) {
      if (c.code === C.fusion && (this.hasFieldGolem() || this.myMonsters.filter(m => AG_MONSTER_CODES.has(m.code)).length >= 3)) return 380;
      if (c.code === C.superPoly && this.fusionPlans(this.obs.ambuloDark).length) return 410;
      return 150;
    }

    // Crossout Designator banishing declared card from Deck
    if (src === C.crossout && c.location === LOC.DECK) {
      const oppTop = this.oppTopChain();
      return oppTop && c.code === oppTop.card ? 400 : 50;
    }

    // Deck searches / Deck summons / Deck foolish
    if (c.location === LOC.DECK && c.controller === this.me) {
      return this.scoreDeckPick(c, src, selected);
    }

    // Opponent cards (removal / negation / control-take / graveyard banish)
    if (c.controller === this.opp) {
      if (c.location === LOC.GY) {
        const oppTop = this.oppTopChain();
        if (src === C.calledBy && oppTop && c.code === oppTop.card) return 420;
        return 120 + publicGraveRemovalValue(this.toUtility(c), { cards: this.uCards, chains: this.publicChains });
      }
      if (src === C.imperm || src === C.droplet || src === C.qliphortGenius || src === C.dragostapelia || src === C.fourHeavensVenom) {
        if (c.disabled) return -200;
        const oppTop = this.oppTopChain();
        const chainBonus = oppTop && oppTop.card === c.code && oppTop.location === c.location && oppTop.sequence === c.sequence ? 140 : 0;
        return 100 + chainBonus + publicNegationTargetValue(this.toUtility(c), { cards: this.uCards, targeted: src !== C.droplet });
      }
      if (src === C.ballista) {
        return 120 + this.cardAtk(c) / 20 + Math.max(0, this.removalScore(c, 'destroy', true));
      }
      if (src === C.cyberDragonInfinity) {
        return ((c.position ?? 0) & POS.ATTACK) !== 0 ? 180 + Math.max(0, this.removalScore(c, 'send', true)) : -200;
      }
      if (src === C.sargas) {
        return 140 + Math.max(0, this.removalScore(c, 'destroy', true), this.removalScore(c, 'return', true));
      }
      const mode = src === C.spLittleKnight ? 'banish' : src === C.tyPhon ? 'return' : 'destroy';
      return 140 + Math.max(0, this.removalScore(c, mode, src !== C.droplet && src !== C.tyPhon));
    }

    // Own Xyz overlay detach (prefer Derricrane to trigger free pop!)
    if ((c.location & LOC.OVERLAY) !== 0) {
      if (c.code === C.derricrane) return 350;
      if (c.code === C.commander && !this.inGy(C.commander)) return 260;
      return 180;
    }

    // Own GY selections (revive / equip / recycle)
    if (c.location === LOC.GY && c.controller === this.me) {
      if (src === C.regulus) {
        if (c.code === C.commander && this.inHand(C.duel)) return 40;
        return 220;
      }
      if (c.code === C.darkGolem || c.code === C.golem) return 290;
      if (c.code === C.ultimateGolem || c.code === C.megatonGolem) return 260;
      if (c.code === C.wyvern && !this.obs.usedThisTurn.has(C.wyvern)) return 275;
      if (c.code === C.derricrane || c.code === C.bulletTrain || c.code === C.nightExpressKnight) return 255;
      if (c.code === C.statue || c.code === C.box || c.code === C.commander) return 230;
      return 150;
    }

    // Own field self-pop / cost (Catapult, Ballista, Tanker, Clockwork Knight, Special Schedule, Droplet, S:P)
    if (c.location === LOC.SZ && c.controller === this.me) {
      if (src === C.spLittleKnight) return -220;
      if (c.code === C.geartown) {
        if (src === C.sargas) return this.foes.length === 0 && this.foeBackrow.length === 0 ? 380 : 60;
        return 380;
      }
      if (c.code === C.fortress && (src === C.catapult || src === C.ballista || src === C.tanker)) {
        if (!this.useFortress()) return 75;
        const hasAgRevive = this.hand.some(h => AG_MONSTER_CODES.has(h.code)) || this.myGy.some(g => AG_MONSTER_CODES.has(g.code));
        return hasAgRevive ? 290 : 190;
      }
      if (c.code === C.advance) return 245;
      if (c.code === C.urgentSchedule && !this.isFaceUp(c)) return 260;
      if (c.code === C.duel || c.code === C.clockworkNight) return -180;
      return 140;
    }

    // Apply shared boss-protection guardrail for own field monsters
    const bossGuard = guardBossCostScore(c, src, card => this.isBoss(card, src));
    if (bossGuard !== undefined && c.location === LOC.MZ) {
      // Allow Regulus to send itself from MZ to negate opponent's critical effect
      if (src === C.regulus && c.code === C.regulus) return 195;
      return bossGuard;
    }

    // Own hand discards / summons from hand
    if (c.location === LOC.HAND && c.controller === this.me) {
      if (src === C.tanker || src === C.fortress || src === C.geartown || src === C.statue || src === C.bulletTrain || src === C.frame && pool.every(x => AG_MONSTER_CODES.has(x.code))) {
        // Summoning from hand!
        if (c.code === C.darkGolem && !this.obs.usedThisTurn.has(C.darkGolem)) return 340;
        if (c.code === C.golem) return 310;
        if (c.code === C.derricrane || c.code === C.bulletTrain) return 270;
        if (c.code === C.wyvern && !this.obs.usedThisTurn.has(C.wyvern)) return 265;
        return 190;
      }
      if (src === C.commander && c.code === C.duel) return 350;
      // Discard cost scoring (Dark Golem, Frame, Super Poly, Droplet, Switchyard, Gustav Rocket, Clockwork Night)
      if (c.code === C.commander && !this.inGy(C.commander)) return 285;
      if (c.code === C.clockworkNight && !this.inGy(C.clockworkNight) && this.hasLiveFaceUp(C.clockworkNight, this.me)) return 275;
      if (c.code === C.catapult && !this.inGy(C.catapult) && this.myMonsters.length > 0) return 265;
      if (c.code === C.nightExpressKnight && !this.inGy(C.nightExpressKnight)) return 255;
      if (c.code === C.karakuriFrog && !this.inGy(C.karakuriFrog)) return 250;
      if (c.code === C.golem && this.hasFieldGolem()) return 240;
      if (c.code === C.geartown && this.hasLiveFaceUp(C.geartown, this.me)) return 225;
      if (c.code === C.box) return 215;
      if (c.code === C.fusion && this.inHand(C.fusion) && this.hand.filter(h => h.code === C.fusion).length === 1) return 30;
      if (GENERIC_HANDTRAPS.has(c.code)) return 95;
      return 135;
    }

    if (c.location === LOC.MZ && c.controller === this.me) {
      if (this.isBoss(c, src)) return -320;
      return 160 - this.cardAtk(c) / 40;
    }

    return 100;
  }

  private scoreExtraFusionTarget(c: Card, src: number): number {
    if (src === C.superPoly || src === C.fourHeavensVenom) {
      const plan = this.fusionPlans(this.obs.ambuloDark).find(p => p.code === c.code);
      if (plan) return 450 + plan.score;
      if (c.code === C.triphyoverutum && this.foeFaceUpMonsters.filter(f => (this.cardAttr(f) & ATTR_DARK) !== 0).length >= 3) return 395;
      if (c.code === C.dragostapelia) return 365;
      if (c.code === C.fourHeavensVenom) return 355;
      if (c.code === C.starvingVenom) return 350;
      if (c.code === C.garura) return 345;
      if (c.code === C.mudragon) return 340;
    }
    if (src === C.duel) {
      if (c.code === C.ultimateGolem) return 390;
      if (c.code === C.megatonGolem) return 340;
    }
    if (c.code === C.chaosGiant) return this.s.turn === 1 && this.foes.length === 0 ? 335 : 400;
    if (c.code === C.howitzer) return this.s.turn === 1 && this.foes.length === 0 ? 355 : 220;
    if (c.code === C.ultimateGolem) return 330;
    if (c.code === C.megatonGolem) return 290;
    return 150;
  }

  private scoreDeckPick(c: Card, src: number, selected: readonly GuardrailCard[]): number {
    const code = c.code;
    const alreadyPicked = selected.some(s => s.code === code);
    if (alreadyPicked) return -150;

    // Commander (1) / Dragon (2) / Scrap Recycler / Tape Measure foolish from Deck to GY
    if (src === C.commander || src === C.dragon) {
      return code === C.golem ? 400 : 120;
    }
    if (src === C.scrapRecycler || src === C.tapeMeasureKnight) {
      if (code === C.commander && !this.inGy(C.commander) && this.inHand(C.duel)) return 360;
      if (code === C.nightExpressKnight && !this.inGy(C.nightExpressKnight)) return 350;
      if (code === C.karakuriFrog && !this.inGy(C.karakuriFrog)) return 330;
      if (code === C.derricrane || code === C.bulletTrain) return 290;
      return 200;
    }

    // Special Summon from Deck: Catapult (1), Geartown (2), Statue (2), Urgent Schedule (1), Switchyard (1)
    if (src === C.catapult || src === C.geartown || src === C.statue) {
      if (code === C.darkGolem && !this.obs.usedThisTurn.has(C.darkGolem)) return 395;
      if (code === C.wyvern && !this.obs.usedThisTurn.has(C.wyvern)) return 365;
      if (code === C.statue && !this.obs.usedThisTurn.has(C.statue)) return 355;
      if (code === C.tanker && !this.obs.usedThisTurn.has(C.tanker)) return 335;
      if (code === C.golem) return 320;
      if (code === C.frame) return 290;
      return 200;
    }

    if (src === C.urgentSchedule) {
      if (this.cardLevel(c) <= 4) {
        if (code === C.statue) return 350;
        if (code === C.wyvern || code === C.box || code === C.commander) return 330;
        return 260;
      }
      if (code === C.bulletTrain) return 370;
      if (code === C.derricrane || code === C.nightExpressKnight) return 355;
      if (code === C.darkGolem) return 335;
      return 260;
    }

    // Box (1): search 500 ATK/DEF EARTH Machine
    if (src === C.box) {
      if (code === C.statue && !this.inHand(C.statue) && !this.obs.usedThisTurn.has(C.statue)) return 385;
      if (code === C.commander && !this.inHand(C.commander) && !this.obs.usedThisTurn.has(C.commander)) return 365;
      if (code === C.frame && !this.inHand(C.frame)) return 335;
      if (code === C.bulletTrain && !this.inHand(C.bulletTrain)) return 320;
      if (code === C.tapeMeasureKnight) return 300;
      return 240;
    }

    // Advance (1): search AG Spell/Trap
    if (src === C.advance) {
      if (code === C.catapult && !this.inHand(C.catapult) && !this.obs.usedThisTurn.has(C.catapult) && this.myMonsters.length === 0 && (this.hasLiveFaceUp(C.geartown, this.me) || this.hasLiveFaceUp(C.fortress, this.me) || this.inHand(C.geartown))) {
        return 395;
      }
      if (code === C.fortress && !this.hasLiveFaceUp(C.fortress, this.me) && !this.inHand(C.fortress)) return 370;
      if (code === C.fusion && !this.inHand(C.fusion)) return 360;
      if (code === C.duel && !this.inHand(C.duel) && !this.hasLiveFaceUp(C.duel, this.me)) return 340;
      return 220;
    }

    // Ballista (1): search Geartown (to immediately place & pop!) or Box (for +1 search!)
    if (src === C.ballista) {
      const hasPopReady = this.hasLiveFaceUp(C.geartown, this.me) || this.hasLiveFaceUp(C.fortress, this.me);
      if (code === C.geartown && !hasPopReady && !this.inHand(C.geartown)) return 390;
      if (code === C.box && !this.obs.usedThisTurn.has(C.box)) return 385;
      if (code === C.geartown && !this.inHand(C.geartown)) return 340;
      if (code === C.statue && !this.inHand(C.statue)) return 320;
      return 220;
    }

    // Wyvern (1) / Dark Golem (2) / Frame (1): general AG searches
    if (src === C.wyvern || src === C.darkGolem || src === C.frame) {
      if (code === C.box && src === C.wyvern && !this.obs.usedThisTurn.has(C.box) && (this.inHand(C.fusion) || this.hasFieldGolem())) {
        return 385;
      }
      if (code === C.advance && !this.inHand(C.advance) && !this.obs.usedThisTurn.has(C.advance)) return 382;
      if (code === C.catapult && !this.inHand(C.catapult) && !this.obs.usedThisTurn.has(C.catapult) && this.myMonsters.length === 0) return 380;
      if (code === C.fusion && !this.inHand(C.fusion)) return 378;
      if (code === C.box && !this.obs.usedThisTurn.has(C.box) && !this.inHand(C.box)) return 372;
      if (code === C.statue && !this.inHand(C.statue) && !this.obs.usedThisTurn.has(C.statue)) return 365;
      if (code === C.duel && !this.inHand(C.duel) && (this.inGy(C.commander) || this.inHand(C.commander) || this.s.turn === 1)) return 358;
      if (code === C.fortress && !this.hasLiveFaceUp(C.fortress, this.me) && !this.inHand(C.fortress)) return 352;
      if (code === C.geartown && !this.hasLiveFaceUp(C.geartown, this.me) && !this.inHand(C.geartown)) return 345;
      if (code === C.tanker && !this.inHand(C.tanker)) return 330;
      if (code === C.golem && !this.inHand(C.golem)) return 315;
      return 240;
    }

    // Sargas / Clockwork Night / Liebe / Switchyard searches
    if (code === C.regulus && !this.inHand(C.regulus)) return 390;
    if (code === C.derricrane && !this.inHand(C.derricrane)) return 375;
    if (code === C.bulletTrain && !this.inHand(C.bulletTrain)) return 360;
    if (code === C.urgentSchedule && !this.inHand(C.urgentSchedule)) return 380;
    if (code === C.clockworkNight && !this.inHand(C.clockworkNight)) return 380;
    if (code === C.revolvingSwitchyard && !this.inHand(C.revolvingSwitchyard)) return 370;
    if (code === C.wyvern && !this.inHand(C.wyvern)) return 350;
    if (code === C.statue && !this.inHand(C.statue)) return 345;
    return 200;
  }

  private tribute(): Decision {
    const pool = (this.p.cards ?? []) as (Card & { tribute?: number })[];
    if (pool.length === 0) {
      return this.p.cancelable ? this.emit({ cancel: true }, 'tribute-empty') : this.emit({ indices: [] }, 'tribute-none');
    }
    const min = Math.max(1, this.p.min ?? 1);
    const max = Math.max(1, this.p.max ?? pool.length);
    const src = this.activeSourceCode();
    const items = pool.map((card, idx) => {
      const release = Math.max(1, card.tribute ?? card.value ?? 1);
      const isBoss = this.isBoss(card, src);
      return {
        idx,
        release,
        isBoss,
        score: isBoss ? -400 : 220 - this.cardAtk(card) / 30 + release * 20,
      };
    });

    let best: { indices: number[]; bosses: number; score: number } | undefined;
    const picked: number[] = [];
    const dfs = (start: number, relSum: number, bossCount: number, scoreSum: number) => {
      if (relSum >= min) {
        const candidate = { indices: [...picked], bosses: bossCount, score: scoreSum };
        if (
          !best ||
          candidate.bosses < best.bosses ||
          (candidate.bosses === best.bosses && candidate.indices.length < best.indices.length) ||
          (candidate.bosses === best.bosses && candidate.indices.length === best.indices.length && candidate.score > best.score)
        ) {
          best = candidate;
        }
        return;
      }
      if (picked.length >= max) return;
      for (let i = start; i < items.length; i++) {
        const it = items[i];
        picked.push(it.idx);
        dfs(i + 1, relSum + it.release, bossCount + Number(it.isBoss), scoreSum + it.score);
        picked.pop();
      }
    };
    dfs(0, 0, 0, 0);

    if (!best) {
      return this.p.cancelable ? this.emit({ cancel: true }, 'tribute-no-legal', src) : this.emit({ indices: [] }, 'tribute-none', src);
    }
    if (best.bosses > 0 && this.p.cancelable) {
      if (src) this.obs.cancelledSummons.add(src);
      return this.emit({ cancel: true }, 'tribute-protect-boss', src);
    }
    return this.emit({ indices: best.indices }, `tribute-${src}`, src);
  }

  private sum(): Decision {
    const src = this.activeSourceCode();
    const { target, sum, cards = [], mandatory = [], max } = this.p;
    const withParameter = (c: Card) => ({ ...c, parameter: c.parameter ?? c.value });
    const indices = selectNativeSum({
      ...this.p, target: target ?? sum,
      max: Math.min(max || cards.length, 63 - mandatory.length),
      cards: cards.map(withParameter), mandatory: mandatory.map(withParameter),
    }, c => this.isBoss(c, src) ? -400 : 200 - this.cardAtk(c) / 40);
    if (!indices || indices.length + mandatory.length > 63) return this.fail('no legal SELECT_SUM group');
    return this.emit({ indices }, `sum-${src}`, src);
  }

  private position(): Decision {
    const choices = this.p.choices ?? [];
    const avail = choices.length > 0
      ? choices.map(c => c.value)
      : (this.p.positions && this.p.positions.length > 0 ? this.p.positions : [POS.ATTACK]);
    const code = resolvePromptCardCode(this.p);
    const atkPos = avail.find(p => (p & POS.ATTACK) !== 0);
    const defPos = avail.find(p => (p & POS.DEFENSE) !== 0);

    // Bagooska & low-ATK utility bodies prefer Defense Position
    if (
      code === C.baguoska || code === C.statue || code === C.box ||
      code === C.commander || code === C.scrapRecycler || code === C.bulletTrain ||
      code === C.dragon || code === C.merrymaker || code === C.ipMasquerena
    ) {
      return this.emit({ value: defPos ?? avail[0] }, `pos-def-${code}`, code);
    }

    // Core attackers & bosses prefer Attack Position
    if (
      code === C.chaosGiant || code === C.ultimateGolem || code === C.megatonGolem ||
      code === C.golem || code === C.darkGolem || code === C.wyvern || code === C.frame ||
      code === C.liebe || code === C.gustavMax || code === C.gustavRocket ||
      code === C.regulus || code === C.cyberDragonInfinity || code === C.sargas ||
      code === C.ggGamer || code === C.tyPhon || code === C.starvingVenom ||
      code === C.fourHeavensVenom || code === C.dragostapelia || code === C.triphyoverutum
    ) {
      return this.emit({ value: atkPos ?? avail[0] }, `pos-atk-${code}`, code);
    }

    const baseCard: Card = this.p.card
      ? (this.p.card as Card)
      : { code, controller: this.me, location: LOC.MZ, sequence: 0 };
    const preferred = publicBattlePosition(
      this.toUtility(baseCard),
      this.uCards,
      this.isOwnTurn && this.s.phase <= BATTLE,
      false,
    );
    const matched = avail.find(p => (p & preferred) !== 0) ?? atkPos ?? defPos ?? avail[0];
    return this.emit({ value: matched }, `pos-eval-${code}`, code);
  }

  private places(): Decision {
    const avail = this.p.places ?? [];
    const need = Math.max(1, this.p.count ?? this.p.min ?? 1);
    if (avail.length === 0) {
      return this.emit({ indices: Array.from({ length: need }, (_, i) => i) }, 'places-fallback');
    }

    const foeSetCols = new Set(
      this.foeBackrow.filter(b => !this.isFaceUp(b)).map(b => 4 - b.sequence),
    );
    if (typeof avail[0] === 'object' && avail[0] !== null) {
      const entries = (avail as PlaceEntry[]).map((x, idx) => ({
        x,
        idx: integer(x.index, 0) ? x.index : idx,
      }));
      const ranked = [...entries].sort((a, b) => {
        const scoreOf = (x: PlaceEntry) => {
          const center = 10 - Math.abs(x.sequence - 2);
          if (this.p.opcode === 24) return (x.controller === 1 ? 100 : 0) + (x.location === LOC.MZ ? 30 : 0) + center;
          const safeCol = foeSetCols.has(x.sequence) ? -20 : 15;
          return (x.controller === 0 ? 100 : 0) + safeCol + center;
        };
        return scoreOf(b.x) - scoreOf(a.x) || a.idx - b.idx;
      });
      return this.emit({ indices: ranked.slice(0, Math.min(need, ranked.length)).map(e => e.idx) }, 'places-pick');
    }

    const nums = avail as number[];
    const ranked = [...nums].sort((a, b) => {
      const aSafe = foeSetCols.has(a) ? 0 : 1;
      const bSafe = foeSetCols.has(b) ? 0 : 1;
      if (aSafe !== bSafe) return bSafe - aSafe;
      return a - b;
    });
    return this.emit({ indices: ranked.slice(0, Math.min(need, ranked.length)) }, 'places-pick');
  }

  private counter(): Decision {
    const pool = (this.p.cards ?? []) as Card[];
    let rem = Math.max(1, this.p.count ?? this.p.min ?? 1);
    if (pool.length === 0) return this.emit({ counts: [rem] }, 'counter-fallback');

    const counts = new Array<number>(pool.length).fill(0);
    for (let i = 0; i < pool.length && rem > 0; i++) {
      const cap = Math.max(0, pool[i].available ?? pool[i].value ?? pool[i].materials ?? rem);
      const take = Math.min(rem, cap);
      counts[i] = take;
      rem -= take;
    }
    if (rem > 0) counts[0] += rem;
    return this.emit({ counts }, 'counter-distribute');
  }

  private sort(): Decision {
    const pool = (this.p.cards ?? []) as Card[];
    const order = pool
      .map((c, idx) => ({ idx, score: this.cardAtk(c) + (AG_MONSTER_CODES.has(c.code) ? 500 : 0) }))
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
      .map(x => x.idx);
    return this.emit({ indices: order }, 'sort-cards');
  }

  private flags(): Decision {
    const choices = this.p.choices ?? [];
    const need = Math.max(1, this.p.count ?? this.p.min ?? 1);
    if (choices.length === 0) {
      return this.emit({ indices: [0] }, 'flags-fallback');
    }

    const scored = choices.map((ch, idx) => {
      let score = 10;
      if (this.p.opcode === 141) {
        const ownMatch = this.myMonsters.filter(m => this.isFaceUp(m) && (this.cardAttr(m) & ch.value) !== 0).length;
        score += ownMatch * 50 + (ch.value === ATTR_EARTH ? 25 : ch.value === ATTR_DARK ? 20 : 0);
      } else {
        score += ch.value === RACE_MACHINE ? 100 : 0;
      }
      return { idx: integer(ch.index, 0) ? ch.index : idx, score };
    });
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    return this.emit({ indices: scored.slice(0, Math.min(need, scored.length)).map(x => x.idx) }, 'flags-pick');
  }

  private declareCard(): Decision {
    const oppTop = this.oppTopChain();
    const catalog = this.p.announceCards ?? [];
    if (oppTop && this.inDeck(oppTop.card)) {
      return this.emit({ value: oppTop.card }, `declare-crossout-${oppTop.card}`, C.crossout);
    }
    for (let i = this.obs.chain.length - 1; i >= 0; i--) {
      const link = this.obs.chain[i];
      if (link.controller === this.opp && this.inDeck(link.code)) {
        return this.emit({ value: link.code }, `declare-chain-${link.code}`, C.crossout);
      }
    }
    const fallback =
      catalog.find(c => c.code === C.ash)?.code ??
      catalog[0]?.code ??
      this.p.choices?.[0]?.value ??
      this.p.cards?.[0]?.code ??
      (this.inDeck(C.ash) ? C.ash : this.libraryCodes[0] ?? C.golem);
    return this.emit({ value: fallback }, 'declare-card-fallback');
  }

  private declareNumber(): Decision {
    const val = this.p.choices?.[0]?.value ?? this.p.min ?? 10;
    return this.emit({ value: val }, 'declare-number');
  }

  private locationIsGy(card?: GuardrailCard): boolean {
    return !card || card.location === LOC.GY;
  }
}

export class AncientGearPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: AncientGearDeck;
  private readonly observation = new Observation();
  private readonly trace: Trace[] = [];
  private decisions = 0;

  constructor(deck: AncientGearDeck) {
    if (!deck || ![deck.main, deck.extra, deck.side ?? []].every(ids =>
      Array.isArray(ids) && ids.every(code => integer(code, 1, 0x7fffffff)))) {
      throw new Error('AncientGearPilot: expected physical Main, Extra and optional Side Deck passcodes');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state || !Array.isArray(history) || !Array.isArray(state.cards) || !state.cards.every(validCard)
      || !integer(state.turn) || !integer(state.turnPlayer, 0, 1) || !integer(state.phase, 0, END)
      || !Array.isArray(state.lp) || state.lp.length !== 2 || !state.lp.every(x => integer(x))) {
      throw new Error('AncientGearPilot: invalid visible native state');
    }
    const prompt = state.prompt;
    if (!prompt) return null;
    const view = artworkView(state) as State;
    if (view.prompt?.opcode === 14) {
      for (const entry of view.prompt.choices ?? []) {
        if (/^\d+$/.test(entry.label)) entry.label = String(artworkDescription(Number(entry.label)));
      }
    }
    this.observation.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, view.prompt!, this.observation, this.deck).answer();
    this.decisions++;
    this.trace.push({ code: decision.code, reason: decision.reason, turn: view.turn, opcode: prompt.opcode });
    if (this.trace.length > 32) this.trace.shift();
    return decision;
  }

  status() {
    const { turn, noSetLock, fortressActive, oppSpecialSummons } = this.observation;
    return {
      program: 'ancientgear' as const,
      turn,
      decisions: this.decisions,
      locks: { noSetLock, fortressActive },
      oppSpecialSummons,
      terminals: {
        chaosGiant: C.chaosGiant,
        ultimateGolem: C.ultimateGolem,
        megatonGolem: C.megatonGolem,
        howitzer: C.howitzer,
        ballista: C.ballista,
        liebe: C.liebe,
        gustavMax: C.gustavMax,
        regulus: C.regulus,
        infinity: C.cyberDragonInfinity,
      },
      trace: this.trace.map(entry => ({ ...entry })),
    };
  }
}
