import { CardPolicy } from './SharedCardPolicy.ts';
import { summonDrawCost } from './MalissDrawPressurePolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_HANDTRAPS, guardBossCostScore, guardGenericEffectYn,
  guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt,
  isMaterialSelectionPrompt, parseNativeMessages, REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode,
  SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';
import type { GuardrailCard, NativeMessage, ParsedNativeEvent } from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue, publicOpponentFusionMaterial,
} from './SharedOpponentEvaluation.ts';
import type { RemovalMode } from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicEffectClearsBackrow, publicEffectSpecialSummons, publicFieldEffectAlreadyNegated,
  publicEffectThreatensFieldTarget, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
} from './SharedPublicEffects.ts';
import type { PublicEffect, PublicTarget } from './SharedPublicEffects.ts';
import { drawHandTrapScore, expandFieldFirstSelection, HAND_TRAPS, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import type { UtilityFrame } from './SharedUtilityPolicy.ts';

export const MILLENNIUM_EXODIA_CARDS = {
  lavaGolem: 102380, // 熔岩魔神
  blazeCannon: 402416, // 魔神火焰炮
  shield: 1164211, // 千年王朝之盾
  shadowHat: 1528054, // 影法师 大礼帽野兔
  phoenix: 2857636, // 梦幻崩影·凤凰
  firewall: 5043010, // 防火龙
  leftArm: 7902349, // 被封印者的左腕
  rightLeg: 8124921, // 被封印者的右足
  dharc: 8264361, // 暗影之暗灵使 达克
  imperm: 10045474, // 无限泡影
  garura: 11765832, // 共命之翼 迦楼罗
  ash: 14558127, // 灰流丽
  ashAlt: 14558128, // 灰流丽
  teddy: 21501961, // 恐依的情侣款凶熊！！
  exxod: 23617756, // 愤怒之业火 魔神火炎炮
  rivalry: 24207889, // 千查万别
  tactics: 25311006, // 三战之才
  sp: 29301450, // S：P小夜骑士
  head: 33396948, // 被封印的艾克佐迪亚
  ankh: 37613663, // 千年十字
  unicorn: 38342335, // 梦幻崩影·独角兽
  sengenjin: 38775407, // 从千年长眠中觉醒的原人
  sebek: 39767432, // 塞贝克的魔导士
  deceit: 41763141, // 蜃欺龙
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  leftLeg: 44519536, // 被封印者的左足
  azurune: 44822037, // 碑像天使-亚兹卢恩死月弓碑
  selene: 45819647, // 神圣魔皇后 塞勒涅
  superPoly: 48130397, // 超融合
  hiita: 48815792, // 灼热之火灵使 希塔
  blackLuster: 49202162, // 混沌之战士 混沌战士
  heart: 54475145, // 宿心的青眼龙
  mudragon: 54757758, // 沼地的泥龙王
  ogre: 59438930, // 幽鬼兔
  punisher: 60465049, // 念力终结处刑者
  temple: 63017368, // 石版神殿
  ip: 65741786, // I：P百变莱娜
  village: 68462976, // 魔法族之里
  dragostapelia: 69946549, // 捕食植物 犀角龙
  rightArm: 70903634, // 被封印者的右腕
  moon: 71818935, // 闭锁天之月
  starving: 72578374, // 空隙之原星龙
  gaia: 73129314, // 宿魂的暗黑骑士 盖亚
  setRotation: 73468603, // 舞台旋转
  terraforming: 73628505, // 星球改造
  golem: 74169516, // 守护千年珍宝的石人
  omega: 74586817, // PSY骨架王·Ω
  cerberus: 75452921, // 梦幻崩影·地狱犬
  exodia: 83257450, // 幻之召唤神 艾克佐迪亚
  prosperity: 84211599, // 金满而谦虚之壶
  accesscode: 86066372, // 访问码语者
  shifter: 91800273, // 次元吸引者
  typhon: 93039339, // 灾厄之星 提·丰
  droll: 94145021, // 小丑与锁鸟
  anima: 94259633, // 纳祭之魔·阿尼玛
  theseus: 96334243, // 忒修斯魔栖物
  aussa: 97661969, // 崔嵬之地灵使 奥丝
  underworld: 98127546, // 闭锁世界的冥神
} as const;

const C = MILLENNIUM_EXODIA_CARDS;
const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA, OVERLAY } = SHARED_LOC;
const { FACE_UP, ATTACK, DEFENSE } = SHARED_POS;
const MONSTER = 1, SPELL = 2, TRAP = 4, EFFECT = 0x20, FUSION = 0x40, TUNER = 0x1000;
const SYNCHRO = 0x2000, TOKEN = 0x4000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const SPELLCASTER = 2, DRAGON = 8192, LIGHT = 16, DARK = 32;
const MP1 = 0x04, MP2 = 0x100, END = 0x200, BATTLE = 0xf8;
const PASS = '不连锁／继续', END_TURN = '结束回合', BATTLE_PHASE = '进入战斗阶段', MAIN_TWO = '进入主要阶段 2';
const SPECIAL = '特殊召唤', NORMAL = '通常召唤', ACTIVATE = '发动', CHAIN = '连锁发动', ATTACK_COMMAND = '攻击';
const SET_BACKROW = '覆盖魔法／陷阱', SET_MONSTER = '覆盖怪兽', CHANGE_POSITION = '改变表示形式', SHUFFLE = '洗切手牌';
const COMMANDS = new Set([PASS, END_TURN, BATTLE_PHASE, MAIN_TWO, SPECIAL, NORMAL, ACTIVATE, CHAIN,
  ATTACK_COMMAND, SET_BACKROW, SET_MONSTER, CHANGE_POSITION, SHUFFLE]);
const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, add: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceup: 514,
  equip: 518, detach: 519, control: 520, confirm: 526, place: 527, tribute: 531, link: 533,
  attack: 549, target: 551, operate: 574, disable: 573,
} as const;
const BLOCK = -1000;
const TRIGGER_CONFIRM = 221;
const PLACE_IN_SPELL_ZONE_CONFIRM = 97;
const STANDARD_NORMAL_SUMMON = 1;
const TIMING_MAIN_END = 0x04, TIMING_END_PHASE = 0x20;
const P = new Set<number>([C.head, C.leftArm, C.rightArm, C.leftLeg, C.rightLeg]);
const TABLETS = new Set<number>([C.sengenjin, C.shield, C.golem]);
const MILLENNIUM = new Set<number>([...TABLETS, C.heart, C.gaia]);
const BOSSES = new Set<number>([C.exodia, C.gaia, C.sp, C.dragostapelia, C.punisher, C.underworld, C.typhon]);
const FIELDS = new Set<number>([C.temple, C.village]);
const CHARMERS = new Map<number, number>([[C.aussa, 1], [C.hiita, 4], [C.dharc, DARK]]);
const FUSION_SOURCES = new Set<number>([C.superPoly]);
const NON_MATERIAL = new Set<number>([C.temple, C.ankh, C.exxod, C.blazeCannon, C.gaia, C.sp, C.imperm]);
const MATERIAL_HINTS = new Set<number>([H.release, H.tribute, H.fusion, H.synchro, H.xyz, H.link]);
const YUBEL = new Set([78371393, 4779091, 31764700, 90829280, 80453041, 47172959]);
const NIGHTMARE_PAIN = 65261141;
const YUBEL_GUARDIAN = 47172959;
const REFLECTORS = new Set([...REFLECT_DAMAGE_MONSTERS, YUBEL_GUARDIAN, 6327734, 18377261, 54862960, 57566760, 75771170, 81260679]);
const catalog = new Map<number, string>(Object.entries(C).map(([name, code]) => [code, name]));

// Printed values are used for sparse prompt cards. Live query stats take precedence.
type Printed = readonly [type: number, level: number, attack: number, defense: number, race: number, attribute: number];
const PRINTED: Readonly<Partial<Record<number, Printed>>> = {
  [C.lavaGolem]: [0x2000021, 8, 3000, 2500, 8, 4],
  [C.blazeCannon]: [0x10002, 0, 0, 0, 0, 0],
  [C.shield]: [0x21, 5, 0, 3000, 1, 1],
  [C.shadowHat]: [0x4000021, 2, 1500, 0, 33554432, 16],
  [C.phoenix]: [0x4000021, 2, 1900, 0, 8, 4],
  [C.firewall]: [0x4000021, 4, 2500, 0, 16777216, 16],
  [C.leftArm]: [0x11, 1, 200, 300, 2, 32],
  [C.rightLeg]: [0x11, 1, 200, 300, 2, 32],
  [C.dharc]: [0x4000021, 2, 1850, 0, 2, 32],
  [C.imperm]: [0x4, 0, 0, 0, 0, 0],
  [C.garura]: [0x61, 6, 1500, 2400, 512, 32],
  [C.ash]: [0x1021, 3, 0, 1800, 16, 4],
  [C.teddy]: [0x10002, 0, 0, 0, 0, 0],
  [C.exxod]: [0x4, 0, 0, 0, 0, 0],
  [C.rivalry]: [0x20004, 0, 0, 0, 0, 0],
  [C.tactics]: [0x2, 0, 0, 0, 0, 0],
  [C.sp]: [0x4000021, 2, 1600, 0, 1, 32],
  [C.head]: [0x21, 3, 1000, 1000, 2, 32],
  [C.ankh]: [0x2, 0, 0, 0, 0, 0],
  [C.unicorn]: [0x4000021, 3, 2200, 0, 8, 32],
  [C.sengenjin]: [0x21, 8, 2750, 2500, 32768, 1],
  [C.sebek]: [0x4000021, 2, 2000, 0, 64, 2],
  [C.deceit]: [0x61, 5, 1000, 2500, 8192, 8],
  [C.fuwalos]: [0x21, 4, 100, 600, 512, 8],
  [C.leftLeg]: [0x11, 1, 200, 300, 2, 32],
  [C.azurune]: [0x20004, 4, 1800, 1800, 4, 16],
  [C.selene]: [0x4000021, 3, 1850, 0, 2, 16],
  [C.superPoly]: [0x10002, 0, 0, 0, 0, 0],
  [C.hiita]: [0x4000021, 2, 1850, 0, 2, 4],
  [C.blackLuster]: [0x4000021, 3, 3000, 0, 1, 1],
  [C.heart]: [0x21, 8, 3000, 2500, 8192, 16],
  [C.mudragon]: [0x61, 4, 1900, 1600, 8388608, 2],
  [C.ogre]: [0x1021, 3, 0, 1800, 1048576, 16],
  [C.punisher]: [0x2021, 11, 3500, 3500, 1048576, 16],
  [C.temple]: [0x80002, 0, 0, 0, 0, 0],
  [C.ip]: [0x4000021, 2, 800, 0, 16777216, 32],
  [C.village]: [0x80002, 0, 0, 0, 0, 0],
  [C.dragostapelia]: [0x61, 8, 2700, 1900, 1024, 32],
  [C.rightArm]: [0x11, 1, 200, 300, 2, 32],
  [C.moon]: [0x4000021, 2, 1200, 0, 8, 16],
  [C.starving]: [0x61, 8, 2500, 2500, 8192, 16],
  [C.gaia]: [0x21, 6, 2300, 2100, 1, 1],
  [C.setRotation]: [0x10002, 0, 0, 0, 0, 0],
  [C.terraforming]: [0x2, 0, 0, 0, 0, 0],
  [C.golem]: [0x21, 6, 2000, 2200, 256, 1],
  [C.omega]: [0x2021, 8, 2800, 2200, 1048576, 16],
  [C.cerberus]: [0x4000021, 2, 1600, 0, 8, 1],
  [C.exodia]: [0x61, 10, -2, 0, 2, 32],
  [C.prosperity]: [0x2, 0, 0, 0, 0, 0],
  [C.accesscode]: [0x4000021, 4, 2300, 0, 16777216, 32],
  [C.shifter]: [0x21, 6, 1200, 2200, 2, 32],
  [C.typhon]: [0x800021, 12, 2900, 2900, 8, 32],
  [C.droll]: [0x21, 1, 0, 0, 2, 8],
  [C.anima]: [0x4000021, 1, 0, 0, 2, 32],
  [C.theseus]: [0x1041, 5, 2200, 1800, 16, 2],
  [C.aussa]: [0x4000021, 2, 1850, 0, 2, 1],
  [C.underworld]: [0x4000021, 5, 3000, 0, 8, 16],
};

export type MillenniumExodiaDeck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = GuardrailCard & {
  attribute?: number; race?: number; status?: number; alias?: number; direct?: boolean;
  description?: number; forced?: boolean; tribute?: number; parameter?: number;
  overlays?: readonly number[]; available?: number; setcode?: string | number;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; description?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; forced?: boolean; cancelable?: boolean; finishable?: boolean;
  code?: number; description?: number; hint?: number | string; min?: number; max?: number; count?: number;
  cards?: Card[]; selected?: Card[]; mandatory?: Card[]; card?: Card; choices?: Choice[];
  places?: PublicTarget[]; mode?: number; target?: number; timing?: number[];
  filters?: number[]; announceCards?: Card[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type Trace = Omit<Decision, 'answer'> & { turn: number; opcode: number };
type Chain = Extract<ParsedNativeEvent, { kind: 'chaining' }> & {
  negated?: boolean; resolved?: boolean; targets: PublicTarget[];
};
type Source = { code: number; desc: number; owner: number };
type Intent = { kind: 'activate' | 'summon' | 'attack' | 'set'; card: Card; desc: number };

const faceup = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => !!(c.disabled || (c.status ?? 0) & 1);
const sameSlot = (a: PublicTarget, b: PublicTarget) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const atk = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? PRINTED[c.code]?.[2] ?? 0);
const type = (c: Card) => c.type || PRINTED[c.code]?.[0] || 0;
const level = (c: Card) => (type(c) & 0x4800000) ? 0 : (c.level ?? PRINTED[c.code]?.[1] ?? 0);
const xyzRank = (c: Card) => (type(c) & 0x800000) ? ((c as Card & { rank?: number }).rank || c.level || PRINTED[c.code]?.[1] || 0) : 0;
const linkRating = (c: Card) => (type(c) & 0x4000000) ? ((c as Card & { link?: number }).link || c.level || PRINTED[c.code]?.[1] || 0) : 0;
const field = (c: Card) => c.location === MZ || c.location === SZ;
const protectedBoss = (c: GuardrailCard) => BOSSES.has(c.code);
const name = (code: number) => catalog.has(code) ? `${catalog.get(code)} (${code})` : String(code);
const effectId = (code: number, index: number) => code * 16 + index;
const effectIndex = (code: number, desc: number) => Math.floor(desc / 16) === code ? desc % 16 : -1;
const description = (c: Choice) => c.descriptionId ?? c.card?.description ?? c.description ?? 0;
const rank = <T>(pool: readonly T[], evaluate: (item: T) => number) => pool
  .map((item, index) => ({ item, index, score: evaluate(item) }))
  .sort((a, b) => b.score - a.score || a.index - b.index);
const readBytes = (raw: string) => Uint8Array.from(raw.match(/../g) ?? [], b => Number.parseInt(b, 16));

function withPrinted(c: Card): Card {
  const values = PRINTED[c.code];
  const trapMonster = c.code === C.azurune && c.location === MZ;
  return {
    ...c, type: trapMonster ? MONSTER | EFFECT | TRAP : type(c), level: level(c),
    attack: atk(c), defense: c.defense ?? values?.[3], race: c.race || values?.[4],
    attribute: c.attribute || values?.[5], link: c.link || (type(c) & LINK ? values?.[1] : undefined),
    status: (c.status ?? 0) | Number(!!c.disabled),
  };
}
const ownCard = (code: number, location: number, sequence = 0) => withPrinted({ code, location, sequence, controller: 0 });

class Memory {
  turn = -1;
  cursor = 0;
  hint = 0;
  solving = 0;
  private building = 0;
  chain: Chain[] = [];
  intent?: Intent;
  lastAttacker?: Card;
  battlePair?: { attacker: PublicTarget; defender?: PublicTarget };
  readonly draws = new Map<number, number>();
  readonly impermColumns = new Set<number>();
  readonly spentBreakers = new Set<number>();
  lastSelection?: Card;
  pendingSummon?: Card;
  lastEnemySummon?: Card;
  lastOwnSummon?: Card;
  used = new Set<string>();
  enemyUsed = new Set<string>();
  paidTablets = 0;
  redirectUntil = -1;
  summonLocked = false;
  ankhActivated = false;
  heartUsed = false;
  normalUsed = false;
  lavaSummoned = false;
  foeMonsterEffect = false;
  searchLocked = false;
  drawLocked = false;
  damageHalved = false;
  noDirectAttacks = false;
  cannonSlot?: PublicTarget;
  cannonLocked = false;
  fusionOnly = false;
  declinedSpMaterials?: string;
  decisions = 0;
  trace: Trace[] = [];

  get redirect() { return this.redirectUntil >= 0 && this.turn <= this.redirectUntil; }

  observe(state: State, history: readonly NativeMessage[]) {
    if (history.length < this.cursor || state.turn < this.turn) throw new Error('MillenniumExodiaPilot: expected cumulative native history');
    const batch = artworkMessages(history.slice(this.cursor));
    const firstTurn = state.turn - batch.filter(m => m.opcode === 40).length;
    if (firstTurn !== this.turn) this.resetTurn(firstTurn);
    if (batch.length) this.hint = 0;
    for (const msg of batch) {
      const bytes = readBytes(msg.raw);
      if (bytes[0] !== msg.opcode || bytes.length * 2 !== msg.raw.length)
        throw new Error('MillenniumExodiaPilot: malformed native message');
      const data = new DataView(bytes.buffer);
      if (msg.opcode === 1) throw new Error('MillenniumExodiaPilot: native RETRY');
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0)
        this.hint = data.getUint32(3, true);
      const address = (offset: number): PublicTarget => ({
        controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2],
      });
      if (msg.opcode === 2 && bytes.length === 7 && bytes[1] === 11) {
        const trap = this.chain.find(c => c.chainIndex === this.solving);
        if (trap?.code === C.imperm && !trap.negated && trap.sequence < 5 &&
            data.getUint32(3, true) === 1 << (8 + trap.sequence))
          this.impermColumns.add(trap.controller === 0 ? trap.sequence : 4 - trap.sequence);
      }
      if (msg.opcode === 110 && bytes.length === 9)
        this.battlePair = { attacker: address(1), defender: bytes[6] === MZ ? address(5) : undefined };
      if (msg.opcode === 114) this.battlePair = undefined;
      for (const event of parseNativeMessages([msg])) this.observeEvent(event, msg.opcode);
      if (msg.opcode === 71 && bytes[1] === this.building) this.building = 0;
      if (msg.opcode === 83 && bytes.length === 2 + bytes[1] * 4) {
        const link = this.chain.find(c => c.chainIndex === (this.building || this.solving));
        if (link) {
          for (let offset = 2; offset < bytes.length; offset += 4)
            link.targets.push({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
        }
      }
      if ([60, 62, 64].includes(msg.opcode) && bytes.length === 9) {
        const code = data.getUint32(1, true) & 0x7fffffff;
        this.pendingSummon = { code, controller: bytes[5], location: bytes[6], sequence: bytes[7], position: bytes[8] };
        if (msg.opcode === 62 && this.intent?.kind === 'summon' && this.intent.card.code === code) {
          if (code === C.lavaGolem) this.normalUsed = this.lavaSummoned = true;
          if (code === C.typhon) this.summonLocked = true;
        }
      }
      if ([61, 63, 65].includes(msg.opcode)) {
        if (this.pendingSummon?.controller === 1) this.lastEnemySummon = this.pendingSummon;
        if (this.pendingSummon?.controller === 0) this.lastOwnSummon = this.pendingSummon;
        if (msg.opcode === 61 && this.pendingSummon?.controller === 0) this.normalUsed = true;
        this.pendingSummon = undefined;
        if (this.intent?.kind === 'summon') this.intent = undefined;
      }
      if (msg.opcode === 100 && bytes.length === 6 && bytes[1] === 0 && data.getUint32(2, true) === 2000 &&
        this.intent && TABLETS.has(this.intent.card.code) && this.intent.card.location === SZ) this.paidTablets++;
      if (msg.opcode === 50 && bytes.length === 17 && this.cannonSlot &&
        sameSlot(this.cannonSlot, { controller: bytes[5], location: bytes[6], sequence: bytes[7] })) this.cannonSlot = undefined;
    }
    this.cursor = history.length;
  }

  private resetTurn(turn: number) {
    this.turn = turn;
    this.hint = this.building = this.solving = this.paidTablets = 0;
    this.chain = [];
    this.intent = this.lastAttacker = this.lastSelection = this.pendingSummon = this.lastEnemySummon = this.lastOwnSummon = undefined;
    this.declinedSpMaterials = this.battlePair = undefined;
    this.draws.clear();
    this.impermColumns.clear();
    this.spentBreakers.clear();
    this.used.clear();
    this.enemyUsed.clear();
    this.summonLocked = this.normalUsed = this.lavaSummoned = this.foeMonsterEffect = false;
    this.searchLocked = this.drawLocked = this.damageHalved = this.noDirectAttacks = this.cannonLocked = this.fusionOnly = false;
  }

  private observeEvent(event: ParsedNativeEvent, opcode: number) {
    switch (event.kind) {
      case 'new_turn': this.resetTurn(this.turn + 1); break;
      case 'chain_end':
        this.chain = [];
        this.building = this.solving = 0;
        this.lastSelection = undefined;
        if (this.intent?.kind === 'activate') this.intent = undefined;
        break;
      case 'chaining': {
        const chain: Chain = { ...event, targets: [] };
        this.chain.push(chain);
        this.building = event.chainIndex;
        const index = effectIndex(event.code, event.desc);
        // The field spell's initial activation and its placement ignition have separate limits.
        if (event.code !== C.temple || index >= 0)
          (event.controller === 0 ? this.used : this.enemyUsed).add(`${event.code}:${Math.max(0, index)}`);
        if (event.controller === 1 && (event.location === MZ || !!((PRINTED[event.code]?.[0] ?? 0) & MONSTER)))
          this.foeMonsterEffect = true;
        if (event.controller === 0 && event.code === C.heart && event.location === GY) this.heartUsed = true;
        break;
      }
      case 'chain_solving':
        this.building = 0;
        this.solving = event.chainIndex;
        break;
      case 'chain_negated': {
        const link = this.chain.find(x => x.chainIndex === event.chainIndex);
        if (link) {
          link.negated = true;
          // Heart's duel flag survives effect negation but the summon restriction needs resolution.
          if (opcode === 76 && link.code === C.ankh && link.controller === 0) this.ankhActivated = true;
        }
        break;
      }
      case 'chain_solved': {
        const link = this.chain.find(x => x.chainIndex === (event.chainIndex || this.solving));
        if (link && !link.negated && !link.resolved) this.resolve(link);
        if (link) link.resolved = true;
        this.solving = 0;
        break;
      }
    }
  }

  private resolve(link: Chain) {
    if (link.code === C.droll) this.searchLocked = this.drawLocked = true;
    if (link.code === C.shifter) this.redirectUntil = this.turn + 1;
    if (link.controller !== 0) {
      if (isDrawTax(link.code)) this.draws.set(link.code, (this.draws.get(link.code) ?? 0) + 1);
      return;
    }
    if (link.code === C.sp && effectIndex(link.code, link.desc) === 0 ||
        link.code === C.dragostapelia && link.location === MZ) this.spentBreakers.add(link.code);
    if (link.code === C.ankh) this.ankhActivated = this.summonLocked = true;
    if (link.code === C.prosperity) this.damageHalved = this.drawLocked = true;
    if (link.code === C.sp && effectIndex(link.code, link.desc) === 0) this.noDirectAttacks = true;
    if (link.code === C.deceit && effectIndex(link.code, link.desc) === 1) this.fusionOnly = true;
    if (link.code === C.exodia && link.desc === effectId(C.blazeCannon, 1)) this.cannonLocked = true;
    if (link.code === C.blazeCannon && this.lastSelection?.code === C.exodia) this.cannonSlot = this.lastSelection;
  }
}

class Policy {
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly grave: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGrave: Card[];
  private readonly library: Card[];
  private readonly extra: Card[];
  private readonly frame: UtilityFrame;
  private readonly ownTurn: boolean;
  private readonly main: boolean;
  private readonly battle: boolean;
  private readonly end: boolean;

  constructor(private readonly state: State, private readonly p: Prompt, private readonly memory: Memory, deck: MillenniumExodiaDeck) {
    this.cards = state.cards.map(withPrinted);
    const zone = (controller: number, location: number) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(0, HAND);
    this.board = zone(0, MZ);
    this.backrow = zone(0, SZ);
    this.grave = zone(0, GY);
    this.foes = zone(1, MZ);
    this.foeBackrow = zone(1, SZ);
    this.foeGrave = zone(1, GY);
    this.library = this.remaining(deck.main, DECK);
    this.extra = this.remaining(deck.extra, EXTRA);
    this.ownTurn = state.turnPlayer === 0;
    this.main = this.ownTurn && (state.phase === MP1 || state.phase === MP2);
    this.battle = !!(state.phase & BATTLE);
    this.end = state.phase === END;
    const chains = memory.chain.filter(c => !c.resolved).map(c => {
      const current = this.cards.find(x => x.code === c.code && x.controller === c.controller &&
        x.location === c.location && x.sequence === c.sequence);
      return {
        card: c.code, owner: c.controller, sequence: c.sequence, location: c.location,
        description: c.desc, effect: Math.max(0, effectIndex(c.code, c.desc)), key: String(c.chainIndex),
        targets: c.targets, disabled: c.negated || !!current && disabled(current),
      };
    });
    this.frame = { cards: this.cards, chains, used: memory.used, enemyUsed: memory.enemyUsed,
      turn: state.turn, turnPlayer: state.turnPlayer, phase: state.phase, lp: state.lp };
  }

  private remaining(ids: readonly number[], location: number) {
    const known = this.cards.filter(c => c.controller === 0 && c.location === location && c.code);
    const copies = [...ids];
    const remove = (id: number) => {
      const index = copies.indexOf(id);
      if (index >= 0) copies.splice(index, 1);
    };
    for (const c of this.cards) {
      if (c.controller !== 0 || c.location === DECK || c.location === EXTRA) continue;
      if (location === EXTRA ? !!((PRINTED[c.code]?.[0] ?? type(c)) & EXTRA_TYPES) : true) remove(c.code);
      if (c.location !== OVERLAY) for (const code of c.overlays ?? []) remove(code);
    }
    for (const c of known) remove(c.code);
    return [...known, ...copies.map((code, index) => ownCard(code, location, index))];
  }

  private detail(c: Card) { return withPrinted(publicSelectionDetails(c, this.cards)); }
  private has(cards: readonly Card[], code: number) { return cards.some(c => c.code === code); }
  private used(code: number, index: number) { return this.memory.used.has(`${code}:${index}`); }
  private onBoard(code: number) { return this.board.some(c => c.code === code && faceup(c) && !disabled(c)); }
  private activeField(code: number) { return this.backrow.some(c => c.code === code && faceup(c) && !disabled(c)); }
  private enemies() { return [...this.foes, ...this.foeBackrow]; }
  private room() { return this.board.filter(c => c.sequence < 5).length < 5; }
  private backroom() { return 5 - this.backrow.filter(c => c.sequence < 5).length; }
  private openSpells() { return !this.activeField(C.village) || this.board.some(c => faceup(c) && c.race === SPELLCASTER); }
  private villageOnline() { return this.board.some(c => faceup(c) && c.race === SPELLCASTER) &&
    !this.foes.some(c => faceup(c) && c.race === SPELLCASTER); }
  private inChain(code: number) { return this.frame.chains.some(e => e.owner === 0 && e.card === code); }
  private enemyChain() {
    const last = this.frame.chains.at(-1);
    return last?.owner === 1 && !last.disabled ? last : undefined;
  }
  private effectType(e: PublicEffect) {
    const copies = this.cards.filter(c => c.code === e.card && c.controller === e.owner);
    const visible = copies.find(c => c.location === e.location && c.sequence === e.sequence) ??
      copies.find(c => c.location === GY || field(c) && faceup(c));
    if (e.location === MZ) return MONSTER;
    return (visible && type(visible)) || PRINTED[e.card]?.[0] || (e.location === SZ ? SPELL | TRAP : 0);
  }
  private threat(e: PublicEffect) { return assessPublicEffect(e, this.frame).priority; }
  private removal(c: Card, mode: RemovalMode = 'destroy', targeted = false) {
    const context = { ...this.frame, mode, targeted };
    return c.location === GY ? publicGraveRemovalValue(c, context) :
      publicFieldRemovalValue(c, this.memory.enemyUsed, context);
  }
  private bestRemoval(pool: readonly Card[], mode: RemovalMode = 'destroy', targeted = false) {
    return Math.max(0, ...pool.map(c => this.removal(c, mode, targeted)));
  }
  private pieceReady(equip = false) {
    const available = [...this.library, ...this.hand, ...(equip ? [] : [...this.board, ...this.backrow].filter(faceup))];
    return [...P].every(code => this.has(available, code));
  }
  private ankhRoute() {
    return !this.memory.summonLocked && this.pieceReady() && this.has(this.extra, C.exodia);
  }
  private ankhAccess() {
    return this.ankhRoute() && (this.has(this.hand, C.ankh) || this.has(this.backrow, C.ankh) ||
      !this.memory.searchLocked && this.has(this.library, C.ankh) && (
        this.has(this.hand, C.heart) && !this.used(C.heart, 0) ||
        [...this.hand, ...this.backrow].some(c => TABLETS.has(c.code) && !this.used(c.code, 1)) ||
        this.has(this.hand, C.temple) || this.activeField(C.temple)));
  }
  private boardRisk() {
    return this.foes.filter(c => !!((c.position ?? ATTACK) & ATTACK)).reduce((sum, c) => sum + atk(c), 0);
  }
  private canPayTablet(c: Card) {
    if (this.has(this.hand, C.ankh)) return true;
    const after = this.state.lp[0] - 2000;
    if (after < 2500 || this.memory.paidTablets >= 2) return false;
    if (!this.ownTurn || this.boardRisk() >= after && !this.ankhRoute()) return false;
    if (this.memory.paidTablets === 0) return true;
    // A second payment must directly put Ankh in hand and leave a buffer for the boss's upkeep.
    return after >= 4000 && c.code === C.shield && !this.memory.searchLocked && this.has(this.library, C.ankh);
  }
  private tabletValue(code: number) {
    if (this.used(code, 1)) return 0;
    const handAnkh = this.has(this.hand, C.ankh);
    const canFindAnkh = !this.memory.searchLocked && this.has(this.library, C.ankh);
    if (code === C.shield) return !handAnkh && canFindAnkh ? 350 : 167;
    if (code === C.golem) return !this.activeField(C.temple) && !this.has(this.hand, C.temple) &&
      this.has(this.library, C.temple) ? 273 : 228;
    if (code === C.sengenjin) return 300;
    if (code === C.heart) return !handAnkh && canFindAnkh && !this.used(code, 0) ? 365 : 55;
    if (code === C.gaia) return !this.memory.normalUsed && !this.has(this.hand, code) &&
      this.gaiaCondition() && !this.memory.redirect ? 280 : 60;
    return 0;
  }
  private gaiaCondition() {
    return this.cards.some(c => field(c) && faceup(c) && !(type(c) & 0x4800000) && level(c) >= 5 &&
      !!((PRINTED[c.code]?.[0] ?? type(c)) & MONSTER));
  }
  private gaiaCost(c: Card) {
    return c.controller === 0 && field(c) && c.code !== C.gaia && faceup(c) && !(type(c) & 0x4800000) && level(c) >= 5 &&
      !!((PRINTED[c.code]?.[0] ?? type(c)) & MONSTER);
  }
  private retain(c: Card) {
    if (c.code === C.exodia) return 500;
    if (protectedBoss(c)) return disabled(c) ? 110 : 245;
    if (P.has(c.code)) return this.has(this.extra, C.exodia) && this.ankhRoute() ? 235 : 92;
    if (c.code === C.ankh) return this.hand.filter(x => x.code === C.ankh).length > 1 ? 80 : 260;
    if (c.code === C.exxod) return this.onBoard(C.exodia) ? 200 : 80;
    if (c.code === C.heart && (this.has(this.hand, C.ankh) || this.used(c.code, 0))) return this.memory.redirect ? 45 : 28;
    if (TABLETS.has(c.code)) return this.used(c.code, 1) || this.board.some(x => x.code === c.code) ? 72 : 145;
    if (c.code === C.temple || c.code === C.village) return this.activeField(c.code) ? 50 : 145;
    if (c.code === C.blazeCannon) return this.onBoard(C.exodia) && this.state.turn > 1 ? 125 : 49;
    if (c.code === C.prosperity && this.state.turn > 1) return 52;
    if (c.code === C.shifter && (this.grave.length || this.memory.redirect)) return 25;
    if (c.code === C.azurune && c.location === MZ) return 150;
    return GENERIC_HANDTRAPS.has(c.code) ? 120 : 82 + atk(c) / 100;
  }
  private discardRoom(except: Card) {
    return this.hand.some(c => !sameSlot(c, except) && this.retain(c) < 225);
  }

  private fusionPair(code: number, a: Card, b: Card) {
    if (!a.attribute || !b.attribute || !a.race || !b.race) return false;
    if (code === C.garura) return a.attribute === b.attribute && a.race === b.race && a.code !== b.code;
    if (code === C.mudragon) return a.attribute === b.attribute && a.race !== b.race;
    if (code === C.dragostapelia) return !!(type(a) & FUSION) && b.attribute === DARK ||
      !!(type(b) & FUSION) && a.attribute === DARK;
    if (code === C.starving) return a.race === DRAGON && b.race === DRAGON && !!((a.attribute | b.attribute) & (LIGHT | DARK));
    if (code === C.deceit) return a.attribute === b.attribute && a.race === b.race && level(a) > 0 && level(b) > 0 && level(a) !== level(b);
    if (code === C.theseus) return !!(type(a) & TUNER) && !!(type(b) & TUNER);
    return false;
  }
  private fusionMaterials() {
    return [...this.foes.filter(publicOpponentFusionMaterial), ...this.board.filter(c => faceup(c) && !protectedBoss(c) && !P.has(c.code))];
  }
  private polyMaterialValue(c: Card) {
    return c.controller === 1 ? 65 + this.removal(c, 'send') : 30 - this.retain(c);
  }
  private fusionValue(code: number, a: Card, b: Card) {
    const payoff = code === C.dragostapelia ? 45 : code === C.garura ? (this.memory.redirect ? 12 : 28) :
      code === C.starving && [a, b].some(c => c.controller === 0 && c.attribute && c.attribute & (LIGHT | DARK)) ? 35 : 18;
    return this.polyMaterialValue(a) + this.polyMaterialValue(b) + payoff;
  }
  private bestFusion(code: number, pool = this.fusionMaterials()) {
    let best = BLOCK;
    for (const [i, a] of pool.entries()) {
      for (const b of pool.slice(i + 1)) {
        if (a.controller === 0 && b.controller === 0 || !this.fusionPair(code, a, b)) continue;
        best = Math.max(best, this.fusionValue(code, a, b));
      }
    }
    return best;
  }
  private polyScore(c: Card) {
    if (this.memory.summonLocked || !this.discardRoom(c) || this.inChain(C.superPoly)) return BLOCK;
    if (c.location === HAND && (!this.ownTurn || !this.openSpells())) return BLOCK;
    const best = Math.max(BLOCK, ...this.extra.filter(x => type(x) & FUSION).map(x => this.bestFusion(x.code)));
    if (best < 105) return BLOCK;
    if (this.memory.lastAttacker && this.ownTurn && this.battle && this.safeAttack(this.memory.lastAttacker) && best < 210) return BLOCK;
    return (this.main ? 230 : 132) + Math.min(165, best / 2);
  }

  private wipeScore() {
    if (!this.board.some(c => c.code === C.exodia && faceup(c)) || this.inChain(C.exxod)) return BLOCK;
    const foes = this.enemies(), e = this.enemyChain();
    const worthwhile = foes.filter(c => this.removal(c, 'destroy') >= 35);
    const threat = this.bestRemoval(foes);
    if (e && publicEffectClearsBackrow(e) && worthwhile.length) return 330;
    if (this.battle && this.foes.length && (this.boardRisk() >= this.state.lp[0] ||
      this.ownTurn && this.board.some(c => this.safeAttack(c, [], true)))) return 295;
    if (worthwhile.length >= 2 && (this.ownTurn || this.end || !e || publicEffectSpecialSummons(e))) return 257;
    if (threat >= 100 && (this.end || this.battle || this.main || this.boardRisk() >= this.state.lp[0])) return 240;
    return BLOCK;
  }

  private crossScore() {
    if (!this.main || !this.openSpells() || !this.ankhRoute()) return BLOCK;
    // Ankh also clears face-up monster cards placed in the spell/trap zones.
    const returned = [...this.board, ...this.backrow].filter(c => faceup(c) && !MILLENNIUM.has(c.code) &&
      c.code !== C.exodia && !!((PRINTED[c.code]?.[0] ?? type(c)) & MONSTER));
    if (returned.some(c => c.location === MZ && this.retain(c) >= 200 && !disabled(c) && !this.redeemBreaker(c))) return BLOCK;
    if (this.state.lp[0] <= 1000) {
      if (this.state.phase !== MP1 || this.state.turn <= 1) return BLOCK;
      const exodia = withPrinted({ code: C.exodia, controller: 0, location: MZ, sequence: 0, position: ATTACK, attack: this.state.lp[0] });
      const kept = this.board.filter(c => !returned.some(r => sameSlot(r, c)) && ((c.position ?? ATTACK) & ATTACK) !== 0);
      const canWinNow = !this.foes.length
        ? !this.memory.noDirectAttacks &&
          (this.battleDamage(exodia) + kept.reduce((s, c) => s + this.battleDamage(this.projectedAttacker(c)), 0)) >= this.state.lp[1]
        : this.battleTargets(this.foes).some(f => this.battleDamage(exodia, f) >= this.state.lp[1]);
      if (!canWinNow) return BLOCK;
    }
    if (this.state.phase === MP1 && this.state.turn > 1 &&
      returned.some(c => c.location === MZ && this.safeAttack(c) && atk(c) >= 1500) &&
      (this.openDamage() >= this.state.lp[1] || !this.foes.length && this.onBoard(C.exodia))) return 35;
    return this.onBoard(C.exodia) ? (this.state.phase === MP2 && this.state.lp[0] >= 5000 && !returned.length ? 115 : BLOCK) : 325;
  }

  private redeemBreaker(c: Card): boolean {
    if (this.state.turn <= 1 || this.onBoard(C.exodia) || this.state.lp[0] <= 1000 ||
        !this.memory.spentBreakers.has(c.code)) return false;
    if (c.code === C.sp) {
      return this.used(C.sp, 1) || !this.foes.some(x => faceup(x) && this.removal(x, 'banish', true) >= 65);
    }
    return c.code === C.dragostapelia && !this.foes.some(x => faceup(x) && !disabled(x) &&
      (type(x) & EFFECT) && this.removal(x, 'banish', true) >= 65);
  }

  private taxed(score: number, source: number, payoff = false, normal = false): number {
    if (score <= 0 || this.memory.searchLocked || !this.memory.draws.size) return score;
    const draws = summonDrawCost(this.memory.draws, source, normal);
    if (!draws) return score;
    if (!payoff && (this.onBoard(C.exodia) || this.onBoard(C.gaia))) return BLOCK;
    return score - draws * (payoff ? 38 : 100);
  }

  private handTrap(c: Card, enemy?: PublicEffect) {
    const phaseAllowed = guardHandTrapPhase(c.code, this.ownTurn, this.state.phase, this.end);
    if (c.code === C.shifter) {
      // The first opposing draw/standby window denies grave setup before a cost can be paid.
      const window = this.state.phase <= MP1 && (this.state.phase < MP1 || !this.ownTurn ||
        this.state.turn === 1 && this.grave.length === 0);
      return c.location === HAND && window && !this.memory.redirect && !this.grave.length && !this.inChain(c.code) &&
        !this.frame.chains.some(e => e.card === C.shifter) && !(enemy && this.state.phase === MP1 && this.threat(enemy) < 60)
        ? (this.state.phase < MP1 ? 323 : 245) : BLOCK;
    }
    if (isDrawTax(c.code) && c.code !== HAND_TRAPS.maxx) {
      const approachingEnd = !!((this.p.timing?.[1] ?? 0) & (TIMING_MAIN_END | TIMING_END_PHASE));
      if (c.location !== HAND || approachingEnd || this.used(c.code, 0) || this.inChain(c.code)) return BLOCK;
      return drawHandTrapScore(c, this.frame, { drawLocked: this.memory.drawLocked, ownDrawTaxActive: false,
        opponentDrawTaxActive: this.memory.draws.size > 0, canContinueWithoutSearch: this.has(this.hand, C.ankh) }) ?? BLOCK;
    }
    if (c.code === HAND_TRAPS.maxx && (this.end || this.state.phase === MP2 || this.ownTurn)) return BLOCK;
    if (c.code === C.droll) {
      return c.location === HAND && phaseAllowed && this.state.phase <= MP1 && !this.memory.searchLocked && !this.memory.redirect &&
        !this.inChain(c.code) ? 187 : BLOCK;
    }
    if (!GENERIC_HANDTRAPS.has(c.code)) return undefined;
    if (enemy && (publicProtocolProtection(enemy, this.frame) || publicFieldEffectAlreadyNegated(enemy, this.cards))) return BLOCK;
    if (c.code === C.imperm && c.location === HAND && (this.board.length || this.backrow.length)) return BLOCK;
    const score = standardHandTrapScore(c, this.frame, {
      stopDraw: () => this.ankhAccess(), protectBoard: this.onBoard(C.exodia), preserveLightRoute: false,
      priorityFieldTargets: BOSSES, breakingBoard: this.state.turn > 1, minimumAshThreat: 60, minimumFieldThreat: 60,
    });
    return score ?? BLOCK;
  }

  private activation(c: Card, desc: number): number {
    const i = effectIndex(c.code, desc);
    const enemy = this.enemyChain();
    const trigger = desc === TRIGGER_CONFIRM || this.p.opcode === 12 && desc === 0;
    const available = !this.inChain(c.code);
    if (!available || disabled(c) && c.location === MZ ||
        c.location === SZ && this.memory.impermColumns.has(c.sequence)) return BLOCK;
    if (this.memory.cannonLocked && c.code !== C.exodia) return BLOCK;
    const handTrap = this.handTrap(c, enemy);
    if (handTrap !== undefined) return handTrap;
    const freelySummon = !this.memory.summonLocked && this.room();
    if (TABLETS.has(c.code)) {
      if (trigger && c.location === MZ && this.activeField(C.temple)) return this.backroom() > 0 ? 230 : BLOCK;
      if (!this.main || this.memory.summonLocked) return BLOCK;
      if (c.location === HAND) {
        if (this.backroom() <= 0 || this.used(c.code, 0) || this.used(c.code, 1)) return BLOCK;
        return this.has(this.hand, C.ankh) && freelySummon ? 334 + this.tabletValue(c.code) / 20 : this.tabletValue(c.code) + 32;
      }
      if (c.location === SZ && freelySummon && !this.used(c.code, 1) && this.canPayTablet(c)) {
        const free = this.has(this.hand, C.ankh);
        // Keep enough room for Exodia and skip unnecessary payments on an established board.
        if (!free && this.onBoard(C.exodia) && !(c.code === C.shield && this.state.lp[0] > 6000)) return BLOCK;
        if (!free && this.board.filter(x => x.sequence < 5).length >= 4 && this.ankhAccess()) return BLOCK;
        const score = free && this.state.phase === MP2 && c.code === C.golem && !this.activeField(C.temple) ? 355 :
          free ? 357 + this.tabletValue(c.code) / 10 : this.tabletValue(c.code);
        const taxed = this.taxed(score, SZ, !free && c.code === C.shield);
        const canSummonExodia = free && this.ankhRoute();
        if (canSummonExodia && taxed < score) {
          const gaiaLine = c.code === C.sengenjin && this.has(this.library, C.gaia) && !this.has(this.hand, C.gaia) &&
            !this.memory.normalUsed && !this.memory.searchLocked && this.room() &&
            [...this.board, ...this.backrow].some(x => !sameSlot(x, c) && this.gaiaCost(x)) &&
            this.foes.some(x => faceup(x) && !disabled(x) && !!(type(x) & EFFECT));
          return gaiaLine && summonDrawCost(this.memory.draws, SZ) === 1 ? taxed : BLOCK;
        }
        return taxed;
      }
      return BLOCK;
    }
    const guard = guardGenericEffectYn(c.code, desc, {
      hasFoeFaceUpMonster: this.foes.some(faceup), hasFoeAnyCard: this.enemies().length > 0, foeGyLength: this.foeGrave.length,
    });
    if (guard === false && !(c.code === C.sp && i === 1 && enemy?.targets?.some(t => t.controller === 0))) return BLOCK;
    switch (c.code) {
      case C.heart:
        if (c.location === HAND) return this.main && !this.memory.searchLocked && !this.has(this.hand, C.ankh) &&
          this.has(this.library, C.ankh) && !this.used(c.code, 0) ? 445 : BLOCK;
        if (c.location !== GY || !freelySummon || this.memory.heartUsed || this.memory.redirect ||
          !(this.memory.ankhActivated || this.onBoard(C.exodia))) return BLOCK;
        // The native trigger is the summon event. Current ATK and level include Gaia's modifier.
        return this.taxed(
          this.foes.some(x => faceup(x) && (level(x) >= 8 || atk(x) >= 3000)) ||
            !!this.memory.lastEnemySummon && !this.foes.length ? 327 : BLOCK,
          GY,
        );
      case C.ankh: return this.taxed(this.crossScore(), EXTRA, true);
      case C.temple: {
        if (!this.main || !this.openSpells() || this.memory.summonLocked) return BLOCK;
        if (this.activeField(C.village) && this.villageOnline()) return BLOCK;
        const canPlace = this.backroom() >= 2 && !this.used(c.code, 0) && this.hand.some(x => type(x) & MONSTER) &&
          this.library.some(x => TABLETS.has(x.code) && !this.used(x.code, 1)) &&
          (this.has(this.hand, C.ankh) || this.state.lp[0] >= 4500 && this.memory.paidTablets < 2);
        if (c.location === SZ && faceup(c)) return i === 0 && canPlace ? 365 : BLOCK;
        return canPlace && !this.activeField(C.temple) ? 348 : BLOCK;
      }
      case C.terraforming:
        return this.main && this.openSpells() && !this.memory.searchLocked &&
          this.library.some(x => FIELDS.has(x.code) && !this.activeField(x.code) && !this.has(this.hand, x.code)) ?
          (this.has(this.library, C.temple) && !this.has(this.hand, C.temple) && !this.activeField(C.temple) ? 356 : 185) : BLOCK;
      case C.setRotation:
        return this.main && this.openSpells() && this.has(this.library, C.temple) && this.has(this.library, C.village) &&
          !this.activeField(C.village) && !this.activeField(C.temple) && !this.has(this.hand, C.temple) &&
          !this.has(this.hand, C.village) && this.hand.some(x => type(x) & MONSTER) ? 236 : BLOCK;
      case C.village:
        return this.main && this.villageOnline() && !this.activeField(C.village) ?
          (this.ankhAccess() && !this.onBoard(C.exodia) ? 86 : 255) : BLOCK;
      case C.exodia:
        if (desc === effectId(C.blazeCannon, 1)) return this.equipScore(c);
        if (i === 0 || trigger && this.battle) return this.exodiaBoost(c) ? 360 : BLOCK;
        if (i === 2 || trigger && this.end)
          return this.end && this.backroom() > 0 && this.library.some(x => x.code === C.exxod) ? 350 : BLOCK;
        if (i === 3) return 360;
        if (i === 1) return enemy && !!(this.effectType(enemy) & (SPELL | TRAP)) &&
          !publicProtocolProtection(enemy, this.frame) && this.threat(enemy) >= 55 ? 312 : BLOCK;
        return BLOCK;
      case C.exxod:
        if (c.location === GY) {
          const lost = this.cards.filter(x => x.controller === 0 && P.has(x.code) && (x.location === GY || x.location === BANISHED));
          const recover = [...P].filter(code => !this.has(this.hand, code));
          return lost.length && (!this.main || !this.onBoard(C.exodia)) || recover.length === 1 && !this.memory.searchLocked ? 165 : BLOCK;
        }
        return this.wipeScore();
      case C.blazeCannon:
        return this.openSpells() && this.onBoard(C.exodia) && !this.memory.cannonSlot &&
          !(this.ownTurn && this.state.phase === MP1 && !this.foeBackrow.length && this.openDamage() >= this.state.lp[1]) &&
          (this.main && (this.state.turn > 1 || this.pieceReady(true)) || this.ownTurn && this.battle && this.foes.length > 0) ?
          (this.main && this.state.turn > 1 ? 221 : 72) : BLOCK;
      case C.gaia:
        return c.location === MZ && enemy && !!(this.effectType(enemy) & MONSTER) && !this.memory.redirect &&
          !publicProtocolProtection(enemy, this.frame) && this.threat(enemy) >= 60 &&
          [...this.backrow, ...this.board].some(x => this.gaiaCost(x) && x.code !== C.exodia) ? 275 : BLOCK;
      case C.superPoly: return this.taxed(this.polyScore(c), EXTRA, true);
      case C.tactics:
        if (!this.main || !this.openSpells()) return BLOCK;
        if (this.state.turn > 1 && this.foes.some(x => faceup(x) && this.removal(x, 'send') >= 60)) return 308;
        return this.memory.foeMonsterEffect || this.p.opcode === 11 ? (!this.memory.drawLocked ? 247 : 137) : BLOCK;
      case C.teddy:
        return this.openSpells() && this.bestRemoval(this.foes) >= (this.ownTurn ? 55 : 85) ? (this.main ? 340 : 209) : BLOCK;
      case C.prosperity:
        return this.main && this.openSpells() && !this.memory.searchLocked && this.extra.length >= 3 &&
          !(this.state.turn > 1 && (this.openDamage() >= this.state.lp[1] || this.onBoard(C.exodia))) ?
          (this.ankhAccess() ? 146 : 340) : BLOCK;
      case C.rivalry: {
        const clash = this.foes.some((x, index) => faceup(x) && x.race && this.foes.slice(index + 1).some(y => faceup(y) && x.race === y.race));
        const conflicts = this.board.some((x, index) => faceup(x) && x.race && this.board.slice(index + 1).some(y => faceup(y) && x.race === y.race));
        return !conflicts && (clash || !this.ownTurn && this.board.length && !this.activeField(C.rivalry) && !this.foes.length && !this.end) ? 182 : BLOCK;
      }
      case C.azurune:
        if (c.location === GY || i === 1) return 225;
        if (c.location === MZ)
          return this.pendingOpposingSummon() && !this.frame.chains.length && !this.memory.redirect ? 280 : BLOCK;
        return freelySummon && (!this.ownTurn && (!this.end || this.onBoard(C.shadowHat)) ||
          this.ownTurn && this.battle && this.state.phase === 0x08 && this.foes.length === 0) ?
          this.taxed(164, SZ, !this.ownTurn && this.onBoard(C.shadowHat) && this.bestRemoval(this.foeBackrow, 'destroy', true) >= 65) : BLOCK;
      case C.shadowHat:
        if (i === 0 || trigger && this.memory.lastOwnSummon?.code === c.code)
          return this.backroom() > 0 && this.has(this.library, C.azurune) ? 208 : BLOCK;
        return this.bestRemoval(this.foeBackrow, 'destroy', true) > 0 ? 223 : BLOCK;
      case C.sp:
        if (i === 0 || trigger && !enemy) {
          return Math.max(this.bestRemoval(this.enemies(), 'banish', true), this.bestRemoval(this.foeGrave, 'banish', true)) >= 40 &&
            !(this.state.phase === MP1 && this.openDamage() >= this.state.lp[1]) ? 240 : BLOCK;
        }
        return enemy && this.foes.some(x => faceup(x) && this.removal(x, 'banish', true) >= 45) &&
          (this.threat(enemy) >= 80 || enemy.targets?.some(t => t.controller === 0)) ? 218 : BLOCK;
      case C.ip:
        if (this.ownTurn || ![MP1, MP2].includes(this.state.phase) || !freelySummon) return BLOCK;
        return this.taxed(Math.max(this.ipDestination(C.sp, c), this.ipDestination(C.unicorn, c)), EXTRA, true);
      case C.garura: return c.location === GY && !this.memory.drawLocked ? 184 : BLOCK;
      case C.dragostapelia:
        return enemy && enemy.location === MZ && !!(this.effectType(enemy) & MONSTER) &&
          this.foes.some(x => x.code === enemy.card && faceup(x) && !disabled(x) && this.removal(x, 'banish', true) > 0) &&
          this.threat(enemy) >= 60 ? 269 : BLOCK;
      case C.mudragon:
        return this.mudragonWindow(c, enemy);
      case C.starving:
        return i === 1 ? BLOCK : this.bestRemoval(this.enemies(), 'destroy', true) > 0 ? 216 : BLOCK;
      case C.deceit:
        return c.location === GY && freelySummon && this.extra.some(x => x.code !== C.exodia && !!(type(x) & FUSION)) &&
          (!this.ankhAccess() || !this.ownTurn) ? this.taxed(140, EXTRA) : BLOCK;
      case C.phoenix:
        return this.discardRoom(c) && this.bestRemoval(this.foeBackrow, 'destroy', true) > 0 ? 230 : BLOCK;
      case C.cerberus:
        return this.discardRoom(c) && this.bestRemoval(this.foes.filter(x => x.sequence < 5), 'destroy', true) > 0 ? 221 : BLOCK;
      case C.unicorn:
        return this.discardRoom(c) && this.bestRemoval(this.enemies(), 'return', true) > 0 ? 228 : BLOCK;
      case C.typhon:
        return this.bestRemoval(this.foes, 'return') >= 40 ? 227 : BLOCK;
      case C.accesscode:
        return i === 0 || trigger || this.bestRemoval(this.enemies()) > 0 ? 290 : BLOCK;
      case C.punisher:
        return i === 1 || trigger && this.battle ? 258 :
          this.state.lp[0] > 2400 && this.board.some(x => x.code !== c.code && this.canUseAsMaterial(x)) &&
          this.bestRemoval(this.enemies(), 'banish', true) >= 60 ? 249 : BLOCK;
      case C.omega:
        if (c.location === GY) return this.bestRemoval(this.foeGrave, 'return', true) > 0 ? 193 : BLOCK;
        if (i === 1) return this.cards.some(x => x.controller === 0 && x.location === BANISHED && !P.has(x.code)) ? 150 : BLOCK;
        return !this.ownTurn || this.state.turn === 1 ? 164 : BLOCK;
      case C.underworld:
        return i === 1 ? enemy && enemy.location === GY && publicEffectSpecialSummons(enemy) ? 253 : BLOCK :
          this.foes.some(x => faceup(x) && !disabled(x)) ? 236 : BLOCK;
      case C.blackLuster: return 201;
      case C.sebek: return i === 1 && this.state.lp[0] <= 1000 && this.state.lp[1] > 1000 ? BLOCK : 165;
      case C.anima: return this.bestRemoval(this.foes, 'send', true) > 0 ? 217 : BLOCK;
      case C.moon: return freelySummon && this.has(this.extra, C.underworld) && this.foes.some(faceup) ? 173 : BLOCK;
      case C.selene: {
        if (i !== 1 || !freelySummon) return BLOCK;
        const handSpellcaster = this.hand.some(x => x.race === SPELLCASTER && !P.has(x.code));
        const gySpellcaster = this.grave.some(x => x.race === SPELLCASTER && !P.has(x.code));
        if (!handSpellcaster && !gySpellcaster) return BLOCK;
        const origin = gySpellcaster && (!handSpellcaster || summonDrawCost(this.memory.draws, GY) <= summonDrawCost(this.memory.draws, HAND)) ? GY : HAND;
        return this.taxed(176, origin);
      }
      case C.firewall:
        return i === 0 && this.bestRemoval([...this.foes, ...this.foeGrave], 'return', true) >= 45 ? 207 : BLOCK;
      default: {
        const attribute = CHARMERS.get(c.code);
        if (attribute && c.location === GY) return 145;
        if (attribute && freelySummon && this.foeGrave.some(x => x.attribute === attribute && atk(x) >= 1200))
          return this.taxed(212, GY);
        return BLOCK;
      }
    }
  }

  private ipDestination(code: number, ip: Card): number {
    if (!this.has(this.extra, code)) return BLOCK;
    const bodies = this.board.filter(c => !sameSlot(c, ip) && this.canUseAsMaterial(c));
    if (code === C.sp && bodies.some(c => type(c) & EFFECT) &&
        Math.max(this.bestRemoval(this.enemies(), 'banish', true), this.bestRemoval(this.foeGrave, 'banish', true) - 20) >= 55)
      return 215;
    if (code === C.unicorn && bodies.some(c => c.code !== ip.code && !(type(c) & TOKEN)) &&
        this.discardRoom(ip) && this.bestRemoval(this.enemies(), 'return', true) >= 65) return 211;
    return BLOCK;
  }

  private mudragonWindow(c: Card, enemy?: PublicEffect): number {
    const alreadyTargeted = (x: Card) => this.frame.chains.some(e =>
      e.owner === 1 && !e.disabled && !e.resolved && e.targets?.some(t => sameSlot(t, x)));
    const protect = this.board.some(x => faceup(x) && !disabled(x) && !sameSlot(x, c) &&
      x.attribute && x.attribute !== c.attribute && this.retain(x) >= 200 && !alreadyTargeted(x));
    if (enemy) {
      // Changing attribute cannot cancel an already-declared targeting effect;
      // only chain when an opposing effect checks attribute on resolution (e.g. Gozen Match).
      if (enemy.card === 53334471 && protect) return 225;
      return BLOCK;
    }
    const knownTargeting = this.foes.some(x => faceup(x) && !disabled(x) &&
      ([C.sp, C.dragostapelia, 32909498, 1966438].includes(x.code) ||
       [0, 1, 2].some(effect => publicEffectThreatensFieldTarget({ card: x.code, location: MZ, effect })))) ||
      this.foeBackrow.some(x => x.code === C.imperm) || this.cards.some(x => x.controller === 1 && x.location === HAND && x.code === C.imperm);
    return [MP1, MP2].includes(this.state.phase) && knownTargeting && protect ? 230 : BLOCK;
  }

  private pendingOpposingSummon() {
    return this.memory.pendingSummon?.controller === 1;
  }
  private equipScore(c: Card) {
    if (!this.main || !this.pieceReady(true) || this.state.lp[0] <= 1) return BLOCK;
    const relevant = this.foeBackrow.filter(x => x.sequence < 5);
    const ownLoss = this.backrow.filter(x => x.sequence < 5).reduce((sum, x) => sum + this.retain(x), 0);
    const boosted = { ...c, attack: atk(c) + 10000 + Math.floor(this.state.lp[0] / 2) };
    const lethal = this.state.phase === MP1 && this.state.turn > 1 && (this.foes.length ?
      this.battleTargets(this.foes).some(x => !(this.nightmarePain && faceup(x) && YUBEL.has(x.code)) &&
        this.battleDamage(boosted, x, true) >= this.state.lp[1]) :
      !this.memory.noDirectAttacks && this.damage(atk(boosted)) >= this.state.lp[1]);
    if (lethal) return 345;
    if (this.state.lp[0] <= 2000) return BLOCK;
    return relevant.length >= 2 && this.state.lp[0] >= 5000 && ownLoss < 150 ? 345 : BLOCK;
  }

  private canUseAsMaterial(c: Card) {
    return c.controller === 0 && c.location === MZ && faceup(c) && !protectedBoss(c) &&
      !(P.has(c.code) && this.ankhRoute()) && !(c.code === C.shadowHat && this.used(c.code, 0));
  }
  private monsterZoneLayout() {
    return [...this.board, ...this.foes].map(c => [c.controller, c.sequence, c.code, c.position, c.type].join(':')).sort().join(',');
  }
  private normalScore(c: Card, desc: number) {
    if (!this.main || this.memory.summonLocked || this.memory.normalUsed || c.code === C.shifter || c.code === C.lavaGolem) return BLOCK;
    const gaia = c.code === C.gaia && this.gaiaCondition() && this.room() && (effectIndex(c.code, desc) === 0 || desc === 0);
    const guard = guardNormalSummon(c.code, level(c), gaia);
    if (guard !== undefined) return guard;
    return gaia && (!this.memory.redirect || this.state.turn > 1) ? 391 : BLOCK;
  }
  private specialScore(c: Card) {
    const score = this.specialValue(c);
    const payoff = this.foes.length > 0 && [C.lavaGolem, C.sp, C.underworld, C.accesscode].some(code => code === c.code);
    return this.taxed(score, c.location, payoff);
  }
  private specialValue(c: Card) {
    if (this.memory.summonLocked) return BLOCK;
    if (c.code === C.lavaGolem) {
      const best = rank(this.foes, x => this.removal(x, 'send'));
      return this.main && !this.memory.normalUsed && !this.memory.lavaSummoned && best.length >= 2 &&
        (best[0].score >= 70 && best[1].score >= 35 || best[0].score + best[1].score >= 115) &&
        (this.ankhAccess() || this.state.lp[0] > 3000 || this.boardRisk() > 3000) ? 492 : BLOCK;
    }
    if (c.location !== EXTRA || this.memory.fusionOnly && !(type(c) & FUSION)) return BLOCK;
    const turnGuard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (turnGuard !== undefined) return turnGuard;
    const materials = this.board.filter(x => this.canUseAsMaterial(x));
    const modeled = materials.filter(x => !!(type(x) & EFFECT));
    const normalLinks = modeled.filter(x => !(type(x) & LINK));
    const resolvingIp = this.memory.solving !== 0 && this.memory.chain.some(x => x.chainIndex === this.memory.solving && x.code === C.ip);
    const ip = resolvingIp && this.board.find(x => x.code === C.ip && faceup(x));
    if (ip && (c.code === C.sp || c.code === C.unicorn)) return this.ipDestination(c.code, ip);
    const back = this.bestRemoval(this.foeBackrow, 'destroy', true);
    const remove = this.bestRemoval(this.enemies(), 'banish', true);
    // Keep the primary engine intact. Temporary removal and tribute lines are scored before Ankh.
    switch (c.code) {
      case C.shadowHat: return modeled.length >= 2 && this.has(this.library, C.azurune) && this.backroom() > 0 &&
        !this.ankhAccess() && !this.onBoard(C.shadowHat) ? 238 : BLOCK;
      case C.ip: return normalLinks.length >= 2 && modeled.length >= 3 && !this.ankhAccess() &&
        !this.onBoard(C.ip) && this.has(this.extra, C.sp) ? 199 : BLOCK;
      case C.sp: return modeled.length >= 2 && !this.onBoard(C.sp) &&
        this.memory.declinedSpMaterials !== this.monsterZoneLayout() && (resolvingIp ||
        modeled.some(x => !!(type(x) & EXTRA_TYPES)) && remove >= 68) ? 342 : BLOCK;
      case C.phoenix: return materials.length >= 2 && back >= 57 && this.discardRoom(c) ? 343 : BLOCK;
      case C.cerberus: return this.state.turn > 1 && materials.length >= 2 && this.discardRoom(c) &&
        this.bestRemoval(this.foes.filter(x => x.sequence < 5), 'destroy', true) >= 65 ? 338 : BLOCK;
      case C.unicorn: return materials.length >= 2 && this.discardRoom(c) &&
        (resolvingIp || this.bestRemoval(this.enemies(), 'return', true) >= 75) ? 345 : BLOCK;
      case C.underworld: return modeled.length >= 3 && this.foes.some(x => faceup(x) && this.removal(x, 'send') >= 65) ? 439 : BLOCK;
      case C.typhon: return this.state.turn > 1 && !this.ankhAccess() && !this.onBoard(C.exodia) &&
        (materials.length || this.board.some(x => faceup(x) && disabled(x))) &&
        this.bestRemoval(this.foes, 'return') >= 65 ? 200 : BLOCK;
      case C.punisher: return this.state.turn > 1 && !this.ankhAccess() && materials.length >= 2 &&
        (remove >= 65 || this.state.lp[0] < this.state.lp[1]) ? 280 : BLOCK;
      case C.omega: return materials.length >= 2 && !this.ankhAccess() && (!this.ownTurn || this.state.turn === 1) ? 171 : BLOCK;
      case C.blackLuster: return materials.length >= 3 && !this.ankhAccess() && materials.some(x => level(x) >= 7) ? 211 : BLOCK;
      case C.accesscode: return this.state.turn > 1 && modeled.some(x => (x.link ?? 0) >= 2) && modeled.length >= 2 &&
        (this.bestRemoval(this.enemies(), 'destroy', false) >= 65 ||
          !this.foes.length && this.openDamage() < this.state.lp[1]) ? 371 : BLOCK;
      case C.anima: return this.state.turn > 1 && !this.ankhAccess() && materials.some(x => level(x) === 1 && !(type(x) & TOKEN)) &&
        this.foes.some(x => x.sequence === 5 || x.sequence === 6) ? 205 : BLOCK;
      default: {
        const attribute = CHARMERS.get(c.code);
        if (attribute) return this.state.turn > 1 && !this.ankhAccess() && materials.some(x => x.attribute === attribute) &&
          this.foeGrave.some(x => x.attribute === attribute && atk(x) >= 1700) ? 181 : BLOCK;
        if (c.code === C.selene) return this.state.turn > 1 && this.has(this.extra, C.accesscode) && materials.some(x => x.race === SPELLCASTER) &&
          materials.some(x => (x.link ?? 0) >= 2) && this.enemies().length > 0 ? 191 : BLOCK;
        if (c.code === C.moon) return this.state.turn > 1 && modeled.length >= 3 && this.has(this.extra, C.underworld) &&
          this.foes.filter(faceup).length >= 2 ? 197 : BLOCK;
        if (c.code === C.sebek) return this.state.turn > 1 && !this.ankhAccess() && this.state.lp[0] <= 3000 && modeled.length >= 2 &&
          modeled.every(x => atk(x) < 2000) && !this.foes.length ? 197 : BLOCK;
        if (c.code === C.firewall) return this.state.turn > 1 && materials.length >= 3 && !this.ankhAccess() &&
          materials.some(x => !!(type(x) & LINK)) && this.foes.length === 0 && this.state.lp[1] <= 2500 ? 197 : BLOCK;
        return BLOCK;
      }
    }
  }

  private damage(amount: number) { return this.memory.damageHalved ? Math.floor(amount / 2) : amount; }
  private projectedAttacker(c: Card): Card {
    if (c.code === C.exodia && !this.used(c.code, 0) && !disabled(c))
      return { ...c, attack: atk(c) + this.state.lp[0] };
    if (c.code === C.punisher && !this.used(c.code, 1) && !this.battle && !disabled(c))
      return { ...c, attack: atk(c) + Math.abs(this.state.lp[0] - this.state.lp[1]) };
    return c;
  }
  private reflects(c: Card) { return faceup(c) && REFLECTORS.has(c.code) && !disabled(c); }
  private get nightmarePain(): boolean {
    return this.foeBackrow.some(c => c.code === NIGHTMARE_PAIN && faceup(c) && !disabled(c));
  }

  private battleTargets(foes: readonly Card[] = this.foes): readonly Card[] {
    if (!this.nightmarePain) return foes;
    const forced = foes.filter(c => faceup(c) && YUBEL.has(c.code));
    return forced.length ? forced : foes;
  }

  private exodiaBoost(c: Card): boolean {
    const combat = this.memory.battlePair;
    if (!combat?.defender) return true;
    const other = sameSlot(c, combat.attacker) ? combat.defender :
      sameSlot(c, combat.defender) ? combat.attacker : undefined;
    const foe = other && this.foes.find(x => sameSlot(x, other));
    if (!foe) return true;
    return this.combatLoss(c, foe, atk(c) + this.state.lp[0], sameSlot(c, combat.attacker)) <=
      this.combatLoss(c, foe, atk(c), sameSlot(c, combat.attacker));
  }

  private safeAttack(c: Card, foes = this.foes, direct = !!c.direct) {
    const targets = this.battleTargets(foes);
    direct &&= targets === foes;
    foes = [...targets];
    if (!foes.length && this.memory.noDirectAttacks) return false;
    const attacker = this.projectedAttacker(c);
    const safe = (x: Card) => !this.reflects(x) && !(this.nightmarePain && faceup(x) && YUBEL.has(x.code));
    return canSafelyAttackTarget(attacker, foes.filter(safe), x => x,
      (direct && !this.memory.noDirectAttacks) || !foes.length) &&
      (foes.length === 0 || direct && !this.memory.noDirectAttacks || foes.some(x => safe(x) &&
        publicBattleAttackValue(attacker, x, { cards: this.cards }) > 0 &&
        (atk(attacker) !== atk(x) || !protectedBoss(c) || !!((x.position ?? 0) & 12))));
  }
  private battleDamage(c: Card, target?: Card, pierce = this.memory.cannonSlot ? sameSlot(c, this.memory.cannonSlot) : false) {
    if (target && this.reflects(target)) return 0;
    const defending = !!((target?.position ?? ATTACK) & 12);
    if (defending && !pierce) return 0;
    const power = target ? target.code ? (defending ? target.defense ?? 0 : atk(target)) : 1850 : 0;
    return this.damage(Math.max(0, atk(c) - power) * (c.code === C.garura && !disabled(c) ? 2 : 1));
  }
  private openDamage() {
    if (this.foes.length || this.memory.noDirectAttacks) return 0;
    return this.board.filter(c => !!((c.position ?? ATTACK) & ATTACK)).reduce((sum, c) =>
      sum + this.battleDamage(this.projectedAttacker(c)), 0);
  }
  private battleValue(attacker: Card, target: Card) {
    const projected = this.projectedAttacker(attacker);
    if (this.reflects(target) || !this.safeAttack(attacker, [target], false)) return BLOCK;
    const damage = this.battleDamage(projected, target);
    return (damage >= this.state.lp[1] ? 1000 : 0) + damage / 45 +
      publicBattleAttackValue(projected, target, { cards: this.cards });
  }
  private combatLoss(c: Card, target: Card, power: number, attacking = true): number {
    const opponentDefending = attacking && !!((target.position ?? ATTACK) & 12);
    const opponentPower = target.code ? opponentDefending ? target.defense ?? 0 : atk(target) : 1850;
    const ownDefending = !attacking && !!((c.position ?? ATTACK) & 12);
    const ownPower = ownDefending ? c.defense ?? 0 : power;
    const pain = this.nightmarePain && faceup(target) && YUBEL.has(target.code);
    const guardian = faceup(target) && !disabled(target) && target.code === YUBEL_GUARDIAN;
    const reflected = this.reflects(target) && (guardian ? !ownDefending :
      [31764700, 57566760, 75771170, 81260679, 6327734, 18377261, 54862960].includes(target.code) ||
      attacking && !opponentDefending && [78371393, 4779091].includes(target.code));
    const damage = (ownDefending ? 0 : Math.max(0, opponentPower - ownPower)) +
      (pain && !opponentDefending ? Math.max(0, ownPower - opponentPower) : 0) + (reflected ? ownPower : 0);
    const lost = guardian || !opponentDefending && opponentPower > 0 && opponentPower >= ownPower;
    return damage + (damage >= this.state.lp[0] ? 100000 : 0) + (lost ? this.retain(c) : 0);
  }

  private battleLoss(c: Card, target: Card): number {
    const decline = this.combatLoss(c, target, atk(c));
    return Math.min(decline, this.combatLoss(c, target, atk(this.projectedAttacker(c))));
  }
  private bestPosition(c: Card) {
    if (c.code === C.exodia || type(c) & LINK) return ATTACK;
    if (c.code === C.shield || c.code === C.lavaGolem) return DEFENSE;
    if (this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 && this.safeAttack(c)) return ATTACK;
    return (c.defense ?? 0) > atk(c) ? DEFENSE : ATTACK;
  }
  private setBackrow(c: Card) {
    if (this.backroom() <= 0) return BLOCK;
    if (c.code === C.imperm) return this.board.length && !this.battle ? 100 : this.backroom() > 2 && this.backrow.length ? 98 : BLOCK;
    if (c.code === C.exxod) return this.onBoard(C.exodia) || this.ankhAccess() ? 109 : BLOCK;
    if (c.code === C.superPoly) return this.discardRoom(c) && this.extra.some(x => x.code !== C.exodia && (type(x) & FUSION)) ? 105 : BLOCK;
    if (c.code === C.azurune || c.code === C.rivalry) return 102;
    return BLOCK;
  }

  private command() {
    const choices = this.p.choices ?? [];
    const cardless = new Set([PASS, END_TURN, MAIN_TWO, BATTLE_PHASE, SHUFFLE]);
    if (!choices.length || choices.some(o => !COMMANDS.has(o.label) || !Number.isInteger(o.value) ||
      !cardless.has(o.label) && !o.card))
      this.fail('empty or unrecognized native commands');
    const order = rank(choices, o => {
      const c = o.card && this.detail(o.card);
      switch (o.label) {
        case PASS: case END_TURN: return 0;
        case MAIN_TWO: return 1;
        case ACTIVATE: case CHAIN: return c ? this.activation(c, description(o)) : BLOCK;
        case NORMAL: return c ? this.taxed(this.normalScore(c, description(o)), HAND, false, true) : BLOCK;
        case SPECIAL: return c ? this.specialScore(c) : BLOCK;
        case SET_BACKROW: return c ? this.setBackrow(c) : BLOCK;
        case BATTLE_PHASE:
          if (this.ownTurn && this.state.turn > 1 && this.state.phase === MP1 && this.openDamage() >= this.state.lp[1]) return 1200;
          return this.ownTurn && this.state.turn > 1 && this.board.some(x => !!((x.position ?? ATTACK) & ATTACK) &&
            faceup(x) && this.safeAttack(x)) ? 142 : BLOCK;
        case ATTACK_COMMAND: {
          if (!c || !this.safeAttack(c)) return BLOCK;
          const targets = this.battleTargets();
          const direct = (c.direct && targets === this.foes || !targets.length) && !this.memory.noDirectAttacks;
          const attacker = this.projectedAttacker(c);
          const damage = direct ? this.battleDamage(attacker) : 0;
          return 155 + Math.max(damage >= this.state.lp[1] ? 1000 + damage / 45 : damage / 50,
            ...targets.map(x => this.battleValue(c, x)));
        }
        case CHANGE_POSITION:
          if (c && this.ownTurn && this.state.phase === MP1 && !((type(c) ?? 0) & LINK) &&
              (c.position ?? ATTACK) & ATTACK && this.battleTargets() !== this.foes && !this.safeAttack(c)) return 185;
          return c && c.code !== C.shield && this.state.phase === MP1 && this.state.turn > 1 &&
          !((c.position ?? 0) & ATTACK) && this.safeAttack(c) ? 174 : BLOCK;
        case SET_MONSTER: case SHUFFLE: return BLOCK;
        default: return this.fail('unsupported native command');
      }
    });
    let best = order.find(x => x.item.card?.forced) ?? order[0];
    let reason = '';
    if (best.score < 0 && !best.item.card?.forced) {
      if (this.p.opcode === 10 && !choices.some(x => x.label === MAIN_TWO || x.label === END_TURN)) {
        const required = rank(choices.filter(x => x.label === ATTACK_COMMAND && x.card), x =>
          -Math.min(...this.battleTargets().map(y => this.battleLoss(this.detail(x.card!), y)), this.foes.length ? Infinity : 0))[0];
        if (required) {
          best = { item: required.item, index: required.index, score: 0 };
          reason = 'Required attack with least projected loss';
        }
      } else if (this.p.opcode === 11) {
        const battle = order.find(x => x.item.label === BATTLE_PHASE);
        if (battle) {
          best = { ...battle, score: 0 };
          reason = 'Required transition to battle phase';
        }
      }
      if (best.score < 0) this.fail('no safe native action or legal pass');
    }
    const o = best.item;
    const card = o.card ? this.detail(o.card) : undefined;
    if (card) {
      const kind = o.label === ATTACK_COMMAND ? 'attack' : o.label === SPECIAL || o.label === NORMAL ? 'summon' :
        o.label === SET_BACKROW || o.label === SET_MONSTER ? 'set' : 'activate';
      this.memory.intent = { kind, card, desc: description(o) };
      this.memory.lastSelection = undefined;
      if (kind === 'attack') this.memory.lastAttacker = card;
    } else if (this.p.opcode !== 16) this.memory.intent = undefined;
    return this.emit({ value: o.value }, (reason || o.label) + (card ? ' ' + name(card.code) : ''), card?.code);
  }

  private source(): Source {
    const solving = this.memory.chain.find(e => e.chainIndex === this.memory.solving);
    const explicit = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? this.p.card?.description;
    const described = Math.floor((desc ?? 0) / 16);
    const intent = this.memory.intent;
    if (explicit) return { code: explicit, desc: desc ?? (solving?.code === explicit ? solving.desc : intent?.desc) ?? 0,
      owner: this.p.card?.controller ?? (solving?.code === explicit ? solving.controller : 0) };
    if (catalog.has(described)) return { code: described, desc: desc!, owner: 0 };
    if (solving) return { code: solving.code, desc: solving.desc, owner: solving.controller };
    if (intent && intent.kind !== 'attack') return { code: intent.card.code, desc: intent.desc, owner: intent.card.controller };
    return { code: 0, desc: 0, owner: 0 };
  }

  private yesNo() {
    const p = this.p, source = this.source(), desc = p.description ?? source.desc;
    const i = effectIndex(source.code, desc);
    const attacker = this.memory.lastAttacker;
    let yes: boolean;
    if (p.opcode === 12 && desc === PLACE_IN_SPELL_ZONE_CONFIRM) {
      const card = p.card && this.detail(p.card);
      if (!card || card.controller !== 0 || card.location !== MZ || !faceup(card) || !MILLENNIUM.has(card.code))
        this.fail('unrecognized Millennium monster for Temple destruction replacement');
      yes = this.templeReplacement(card);
    } else if (p.opcode === 13 && desc === 30) {
      yes = !!attacker && this.safeAttack(this.detail(attacker));
    } else if (p.opcode === 13 && TABLETS.has(source.code) && i === 2) {
      yes = true;
    } else if (p.opcode === 13 && TABLETS.has(source.code) && i === 3) {
      yes = !this.memory.searchLocked && (source.code === C.sengenjin || source.code === C.shield ||
        !this.has(this.hand, C.temple) || !this.activeField(C.temple));
    } else if (p.opcode === 13 && desc === effectId(C.teddy, 2)) {
      // Revealing the matching spell trades the opponent's removal for LP.
      yes = true;
    } else if (p.opcode === 13 && this.memory.solving && this.memory.chain.some(x => x.chainIndex === this.memory.solving && x.code === C.superPoly)) {
      // The regular Super Polymerization procedure uses the face-up field pair planned by this pilot.
      yes = false;
    } else {
      const c = p.card ? this.detail(p.card) : this.cards.find(x => x.controller === 0 && x.code === source.code);
      if (!c || !catalog.has(c.code) || c.controller !== 0 || i < 0 && desc !== TRIGGER_CONFIRM && desc !== 0 &&
        !(c.code === C.exodia && desc === effectId(C.blazeCannon, 1)))
        this.fail(`unrecognized optional effect ${name(source.code)} with description ${desc}`);
      yes = this.activation(c, desc) > 0;
      if (yes) this.memory.intent = { kind: 'activate', card: c, desc };
    }
    const value = Number(yes);
    if (p.choices && !p.choices.some(x => x.value === value)) this.fail('missing native yes/no response');
    if (p.opcode === 12 && desc === PLACE_IN_SPELL_ZONE_CONFIRM)
      return this.emit({ value }, `${yes ? 'Place' : 'Decline placing'} ${name(source.code)} with Temple after destruction`, source.code);
    return this.emit({ value }, desc === 30 ? (yes ? 'Continue attack after replay' : 'Stop attack after replay') :
      `${yes ? 'Accept' : 'Decline'} ${name(source.code)} effect ${desc}`, desc === 30 ? attacker?.code : source.code);
  }

  private templeReplacement(c: Card) {
    const free = this.backroom();
    if (!this.activeField(C.temple) || free <= 0) return false;
    if (c.code === C.heart && !this.memory.heartUsed && !this.memory.redirect) return false;
    if (free >= 2) return true;
    // Keep Exodia's first set available and use the final slot only for a tablet that can leave it on our next turn.
    const needsExxodSlot = this.board.some(x => x.code === C.exodia && faceup(x)) &&
      !this.has(this.backrow, C.exxod) && this.has(this.library, C.exxod);
    return TABLETS.has(c.code) && !needsExxodSlot && !this.has(this.backrow, c.code) &&
      (this.has(this.hand, C.ankh) || this.state.lp[0] >= 4500);
  }

  private option() {
    const choices = this.p.choices ?? [];
    const source = this.source();
    const optionIds = choices.map(o => o.descriptionId ?? o.description ?? Number(o.label));
    if (!choices.length || optionIds.some(x => !Number.isSafeInteger(x))) this.fail('invalid native options');
    const gaiaProcedure = effectId(C.gaia, 0);
    if (source.code === C.gaia || optionIds.includes(gaiaProcedure)) {
      const free = choices[optionIds.indexOf(gaiaProcedure)];
      if (!free || optionIds.some(id => id !== STANDARD_NORMAL_SUMMON && id !== gaiaProcedure) || !Number.isInteger(free.value))
        this.fail(`unrecognized Gaia summon options (${optionIds.join(', ')})`);
      return this.emit({ value: free.value }, `Normal Summon ${name(C.gaia)} without Tributing`, C.gaia);
    }
    const described = Math.floor(optionIds[0] / 16);
    const code = catalog.has(described) ? described : source.code;
    const order = rank(choices, o => {
      const id = o.descriptionId ?? o.description ?? Number(o.label);
      const i = effectIndex(code, id);
      switch (code) {
        case C.prosperity:
          return i === 0 ? 100 : i === 1 ? (!this.ankhAccess() && this.extra.length >= 9 && this.state.turn === 1 ? 110 : 30) : BLOCK;
        case C.tactics:
          if (i === 0) return !this.memory.drawLocked ? (this.ankhAccess() ? 120 : 200) : BLOCK;
          if (i === 1) return this.bestRemoval(this.foes, 'send') + (this.state.turn > 1 ? 115 : 45);
          return i === 2 ? 80 : BLOCK;
        case C.exxod:
          if (i === 1) return !this.memory.searchLocked && [...P].filter(x => !this.has(this.hand, x)).length === 1 ? 210 : 92;
          return i === 2 ? 155 : BLOCK;
        case C.blackLuster:
          if (i === 1) return 100;
          if (i === 2) return 70;
          return i === 3 ? this.bestRemoval(this.enemies(), 'banish') + 50 : BLOCK;
        default: return BLOCK;
      }
    });
    if (order[0].score <= BLOCK) this.fail(`unrecognized option for ${name(code)} (${optionIds.join(', ')})`);
    return this.emit({ value: order[0].item.value }, `Choose effect ${optionIds[order[0].index]} of ${name(code)}`, code);
  }

  private searchValue(c: Card, source: number, hint: number): number {
    if (source === C.exodia && hint === H.set) return c.code === C.exxod ? 250 : BLOCK;
    if (source === C.shadowHat && hint === H.set) return c.code === C.azurune ? 250 : BLOCK;
    if (source === C.exxod) {
      if (!P.has(c.code)) return BLOCK;
      if (hint === H.recycle) return (c.location === BANISHED ? 120 : 100) - Number(this.has(this.hand, c.code)) * 20;
      return this.has(this.hand, c.code) ? 5 : 125 + Number(c.location === GY) * 25;
    }
    if (source === C.heart || source === C.shield) return c.code === C.ankh ? 260 : BLOCK;
    if (source === C.golem) return c.code === C.temple ? 255 : BLOCK;
    if (source === C.sengenjin || source === C.temple) {
      if (!MILLENNIUM.has(c.code)) return BLOCK;
      // The Dragon finds Ankh for zero LP. Shield is the direct second choice.
      if (source === C.sengenjin && c.code === C.heart && !this.has(this.hand, C.ankh) &&
        !this.has(this.hand, C.heart) && !this.used(C.heart, 0) && !this.memory.searchLocked &&
        this.has(this.library, C.ankh)) return 420;
      if (source === C.sengenjin && c.code === C.gaia && !this.has(this.hand, C.gaia) && !this.memory.normalUsed &&
        this.gaiaCondition() && this.has(this.hand, C.ankh) && !this.memory.redirect) return 396;
      if (c.code === C.heart || c.code === C.gaia) return source === C.temple ? 15 : 45;
      return this.tabletValue(c.code) - (this.has(this.hand, c.code) || this.backrow.some(x => x.code === c.code) ? 170 : 0);
    }
    if (source === C.setRotation) {
      const own = hint !== effectId(C.setRotation, 1) && this.memory.lastSelection?.code !== C.temple;
      return c.code === (own ? C.temple : C.village) ? 275 : FIELDS.has(c.code) ? 110 : BLOCK;
    }
    if (c.code === C.ankh) return this.ankhRoute() && !this.has(this.hand, c.code) ? 420 : 92;
    if (c.code === C.temple) return !this.activeField(c.code) && !this.has(this.hand, c.code) ? 319 : 85;
    if (c.code === C.heart) return !this.has(this.hand, C.ankh) && this.has(this.library, C.ankh) &&
      !this.used(c.code, 0) ? 348 : 104;
    if (c.code === C.village) return this.onBoard(C.exodia) || this.ankhAccess() ? 235 : 92;
    if (TABLETS.has(c.code)) return this.tabletValue(c.code) - Number(this.has(this.hand, c.code)) * 130;
    if (c.code === C.superPoly) return this.bestRemoval(this.foes, 'send') >= 65 && this.foes.length >= 2 ? 267 : 130;
    if (c.code === C.exxod) return this.onBoard(C.exodia) ? 195 : 71;
    if (P.has(c.code)) return [...P].filter(x => this.has(this.hand, x)).length === 4 && !this.has(this.hand, c.code) ? 500 : 30;
    return this.retain(c);
  }

  private materialScore(c: Card, source: Source, selected: readonly Card[]) {
    const code = source.code;
    if (code === C.lavaGolem) return c.controller === 1 && c.location === MZ ? 150 + this.removal(c, 'send') : BLOCK;
    if (code === C.superPoly) {
      if (c.controller === 0 && (protectedBoss(c) || P.has(c.code))) return -800;
      return this.polyMaterialValue(c);
    }
    if (c.controller === 1) return code === C.underworld && !selected.some(x => x.controller === 1) ? 255 + this.removal(c, 'send') : BLOCK;
    if (code === C.sp && !this.canUseAsMaterial(c)) return BLOCK;
    const guard = code === C.sp ? undefined : guardBossCostScore(c, code, protectedBoss);
    if (guard !== undefined) return guard;
    if (c.code === C.shadowHat && this.used(c.code, 0)) return BLOCK;
    if (c.code === C.ip && code !== C.ip && this.memory.solving && this.memory.chain.some(x => x.chainIndex === this.memory.solving && x.code === C.ip)) return 242;
    if (c.code === C.garura && !this.memory.redirect && !this.memory.drawLocked) return 180;
    if (c.code === C.shield) return 152;
    if (c.code === C.golem && this.ankhAccess()) return -110;
    return 156 - this.retain(c) + (type(c) & LINK ? (c.link ?? 0) * 21 : 0) -
      (P.has(c.code) && this.ankhRoute() ? 250 : 0);
  }

  private extraCost(c: Card) {
    const copies = this.extra.filter(x => x.code === c.code).length;
    if (c.code === C.exodia) return copies > 1 ? 80 : -500;
    if (this.has(this.hand, C.superPoly) && (type(c) & FUSION)) return 30;
    if (c.code === C.shadowHat && this.has(this.library, C.azurune) || c.code === C.sp && this.has(this.extra, C.ip)) return 40;
    if ([C.theseus, C.deceit, C.selene, C.moon, C.firewall].some(x => x === c.code)) return 185;
    return 140 - this.specialScore(c) / 30;
  }

  private selectionScore(c: Card, source: Source, hint: number, material: boolean, selected: readonly Card[]) {
    const id = source.code;
    if (source.owner === 1) {
      if (id === C.teddy && hint === H.confirm) return c.code === C.teddy ? 210 : BLOCK;
      // Opposing effects such as Evenly Matched require the pilot to choose its own losses.
      if (c.controller === 0) return 100 - this.retain(c);
      if (c.location === HAND) return 0; // The opponent's hidden hand has no public identity.
      return this.removal(c, 'send');
    }
    if (id === C.ankh) return c.location === EXTRA ? c.code === C.exodia ? 260 : BLOCK : P.has(c.code) ?
      (c.location === DECK ? 180 : 145) - Number(selected.some(x => x.code === c.code)) * 220 : BLOCK;
    if (id === C.temple && c.location === HAND) {
      if (P.has(c.code)) return 270;
      if (TABLETS.has(c.code) && this.has(this.hand, C.ankh) && !this.used(c.code, 1)) return 230;
      if (c.code === C.heart && !this.has(this.hand, C.ankh)) return 10;
      return 200 - this.retain(c);
    }
    if (TABLETS.has(id) && c.location === HAND && hint === H.confirm) return c.code === C.ankh ? 310 : BLOCK;
    if (id === C.blazeCannon) return c.code === C.exodia && c.controller === 0 ? 240 + atk(c) / 100 : BLOCK;
    if (id === C.exodia && source.desc === effectId(C.blazeCannon, 1)) return P.has(c.code) ? 200 : BLOCK;
    if (id === C.gaia && c.controller === 0 && field(c))
      return this.gaiaCost(c) ? (c.code === C.heart && c.location === SZ ? 248 : 183 - this.retain(c)) : BLOCK;
    if (id === C.prosperity && c.location === EXTRA) return this.extraCost(c);
    if (id === C.superPoly && c.location === EXTRA) return this.bestFusion(c.code);
    if (id === C.superPoly && c.location === HAND || hint === H.discard) return c.controller === 0 ? 130 - this.retain(c) : BLOCK;
    if (material) return this.materialScore(c, source, selected);
    if (id === C.sp && effectIndex(id, source.desc) === 1 && (hint === H.banish || hint === H.target || this.p.opcode === 26)) {
      if (selected.some(x => x.controller === c.controller)) return BLOCK;
      return c.controller === 0 ? guardBossCostScore(c, id, protectedBoss) ?? 100 - this.retain(c) :
        160 + this.removal(c, 'banish', true);
    }
    if (id === C.sp && effectIndex(id, source.desc) !== 1)
      return c.controller === 1 ? this.removal(c, 'banish', true) : BLOCK;
    if (hint === H.detach || c.location & OVERLAY) return 150 - this.retain(c);
    if (id === C.azurune && c.controller === 0) return c.code === C.azurune ? 140 : 170 - this.retain(c);
    if (id === C.imperm || id === C.dragostapelia || hint === H.disable) {
      const enemy = this.enemyChain();
      return c.controller === 1 ? publicNegationTargetValue(c, { ...this.frame, targeted: true }) +
        (enemy && c.code === enemy.card && c.location === enemy.location && c.sequence === enemy.sequence ? 190 : 0) : BLOCK;
    }
    if (c.location === DECK || c.location === HAND && (id === C.teddy || hint === H.add) ||
      id === C.exxod || id === C.setRotation || hint === H.add || hint === H.set) return this.searchValue(c, id, hint);
    if (id === C.accesscode && c.controller === 0) {
      if (hint === H.target) return (c.link ?? 0) * 75;
      if (hint === H.banish) return 150 - this.retain(c) + Number(c.location === GY) * 95;
    }
    if (id === C.ip && c.location === EXTRA) return this.specialScore(c);
    if (id === C.deceit && c.location === EXTRA) return c.code === C.exodia ? BLOCK : (c.defense ?? 0) / 10;
    if (hint === H.summon || CHARMERS.has(id) && c.location === GY || id === C.selene) {
      return (protectedBoss(c) && c.controller === 0 ? 180 : 0) + atk(c) / 15;
    }
    if (id === C.omega && c.location === BANISHED) return 115 + Number(c.controller === 0) * 30 + Number(c.code === C.heart) * 35;
    if (c.controller === 1) {
      const mode = hint === H.banish || [C.sp, C.blackLuster, C.punisher].some(x => x === id) ? 'banish' :
        hint === H.bounce || hint === H.recycle || hint === H.control || [C.typhon, C.unicorn, C.firewall].some(x => x === id) ? 'return' :
        hint === H.send || id === C.anima ? 'send' : 'destroy';
      return 95 + this.removal(c, mode, ![C.typhon, C.teddy, C.accesscode, C.tactics].some(x => x === id)) +
        (hint === H.control ? atk(c) / 35 : 0);
    }
    if (hint === H.confirm && c.code === C.ankh) return 250;
    return guardBossCostScore(c, id, protectedBoss) ?? (50 - this.retain(c));
  }

  private select() {
    const p = this.p, source = this.source(), hint = Number(p.hint) || this.memory.hint;
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const selected = (p.selected ?? []).map(c => this.detail(c));
    const min = p.min ?? 1, max = p.max ?? min;
    if (!Array.isArray(p.cards) || !Number.isInteger(min) || !Number.isInteger(max) ||
      min < 0 || max < 0 || p.opcode !== 20 && p.opcode !== 26 && max < min) this.fail('invalid native selection bounds');
    const attacker = this.memory.lastAttacker;
    if (p.opcode === 15 && attacker && (hint === H.attack || !hint && !source.code) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.battle, this.memory.chain.length, min, max, pool)) {
      const c = this.detail(attacker);
      const best = rank(pool, x => this.battleValue(c, x))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${name(best.item.code)} for ${name(c.code)}`, best.item.code);
      if (p.cancelable) return this.emit({ cancel: true }, 'Cancel attack against unsafe offered targets', c.code);
      const required = rank(pool, x => -this.battleLoss(c, x))[0];
      return this.emit({ indices: [required.index] }, `Required attack target with least projected loss: ${name(required.item.code)}`, required.item.code);
    }
    const intent = this.memory.intent;
    const summonIntent = intent?.kind === 'summon';
    const spLinkMaterials = p.opcode === 26 && source.code === C.sp && source.owner === 0 &&
      (hint === H.link || !hint && summonIntent && intent.card.code === C.sp && intent.card.location === EXTRA);
    const fusionMaterials = source.code === C.superPoly && pool.length > 0 &&
      pool.every(c => c.location === MZ) && hint !== H.target;
    const material = p.opcode === 20 || MATERIAL_HINTS.has(hint) || fusionMaterials || spLinkMaterials ||
      isMaterialSelectionPrompt(p.opcode, source.code, pool, NON_MATERIAL, FUSION_SOURCES) &&
      (summonIntent || source.code === C.ip && pool.every(x => x.location === MZ));
    if (!source.code && !Object.values(H).some(x => x === hint) && !material) this.fail('unrecognized selection source and hint');
    const knownHint = Object.values(H).some(x => x === hint);
    if (source.owner === 0 && source.code && !catalog.has(source.code) && !knownHint && !material)
      this.fail(`unrecognized selection effect ${name(source.code)} with hint ${hint}`);
    if (!material && source.code === C.sp && source.owner === 0 && effectIndex(C.sp, source.desc) !== 1 &&
        expandFieldFirstSelection(p, hint) && !pool.some(c => c.controller === 1 && this.removal(c, 'banish', true) >= 40))
      return this.emit({ cancel: true }, 'Open full S:P target list', C.sp);
    const scoring = (c: Card) => this.selectionScore(c, source, hint, material, selected);
    const order = rank(pool, scoring);
    const reason = `${material ? 'Materials' : 'Selection'} for ${name(source.code)} (hint ${hint})`;
    const fusion = this.memory.lastSelection?.location === EXTRA ? this.memory.lastSelection.code : 0;
    const candidates = fusionMaterials && fusion ? this.fusionCandidates(pool, selected, fusion) : undefined;
    if (p.opcode === 26) {
      const paired = !material && source.code === C.sp && effectIndex(source.code, source.desc) === 1;
      const best = candidates ? order.find(x => candidates.includes(x.index)) : order[0];
      if (spLinkMaterials && (selected.some(c => protectedBoss(c)) || !p.finishable && (!best || best.score <= BLOCK))) {
        if (!p.finishable && p.cancelable) {
          this.memory.declinedSpMaterials = this.monsterZoneLayout();
          return this.emit({ cancel: true }, 'Cancel S:P Link Summon without using a protected monster', C.sp);
        }
        this.fail('cannot complete S:P Link Summon without using a protected monster');
      }
      if (p.finishable && (!best || material || max > 0 && selected.length >= max ||
        paired && (selected.some(c => c.controller === 0) && selected.some(c => c.controller === 1) ||
          shouldStopPairedUnselect(selected, pool, protectedBoss)) || best.score <= 0))
        return this.emit({ cancel: true }, `Finish ${reason} with ${selected.length} selected`, source.code);
      if (!best || best.score <= BLOCK) {
        if (p.cancelable && selected.length === 0 && (material || paired))
          return this.emit({ cancel: true }, `Decline optional ${reason} with no viable candidate`, source.code);
        this.fail(`cannot complete ${reason}`);
      }
      this.remember(best.item);
      return this.emit({ indices: [best.index] }, `${reason}: ${name(best.item.code)}`, best.item.code);
    }
    if (p.opcode === 20) {
      const indices = this.tributes(pool, min, max, scoring);
      return this.emit({ indices }, `${reason}: ${indices.map(i => name(pool[i].code)).join(', ')}`, source.code);
    }
    if (fusionMaterials && fusion && min === 2 && max >= 2) {
      const pair = this.bestOfferedPair(pool, fusion);
      if (!pair) this.fail(`no compatible pair for ${name(fusion)}`);
      return this.emit({ indices: pair }, `${reason}: fuse ${pair.map(i => name(pool[i].code)).join(' and ')}`, fusion);
    }
    let eligible = candidates ? order.filter(x => candidates.includes(x.index)) : order;
    if (source.code === C.prosperity && pool.every(x => x.location === EXTRA)) {
      const last = eligible.findLast(x => x.item.code === C.exodia);
      if (last && eligible.length > min) eligible = eligible.filter(x => x !== last);
    }
    if (source.code === C.ankh && pool.some(x => x.location !== EXTRA))
      eligible = eligible.filter((x, index) => eligible.findIndex(y => y.item.code === x.item.code) === index);
    eligible = eligible.filter(x => x.score > BLOCK);
    const allUseful = source.code === C.exxod && hint === H.recycle || source.code === C.starving && hint === H.destroy;
    const count = allUseful ? Math.max(min, Math.min(max, eligible.filter(x => x.score > 85).length)) : min;
    if (eligible.length < count) this.fail(`insufficient admissible candidates for ${reason}`);
    const picks = eligible.slice(0, count);
    if (picks.length === 1) this.remember(picks[0].item);
    return this.emit({ indices: picks.map(x => x.index) }, `${reason}: ${picks.map(x => name(x.item.code)).join(', ')}`, picks[0]?.item.code);
  }

  private remember(c: Card) {
    // Fusion scripts retain the monster chosen in the Extra Deck across repeated material offers.
    if (this.memory.lastSelection?.location !== EXTRA || c.location !== MZ) this.memory.lastSelection = c;
  }
  private bestOfferedPair(pool: readonly Card[], fusion: number) {
    let best = -Infinity, indices: number[] | undefined;
    for (const [i, a] of pool.entries()) {
      for (let j = i + 1; j < pool.length; j++) {
        const b = pool[j];
        if (!this.fusionPair(fusion, a, b)) continue;
        const score = this.materialScore(a, { code: C.superPoly, desc: 0, owner: 0 }, []) +
          this.materialScore(b, { code: C.superPoly, desc: 0, owner: 0 }, []);
        if (score > best) { best = score; indices = [i, j]; }
      }
    }
    return indices;
  }
  private fusionCandidates(pool: readonly Card[], selected: readonly Card[], fusion: number) {
    if (selected.length >= 2) return [];
    if (selected.length) return pool.flatMap((c, i) => this.fusionPair(fusion, c, selected[0]) ? [i] : []);
    const best = this.bestOfferedPair(pool, fusion);
    return best ?? (pool.length === 1 ? [0] : []);
  }

  private tributes(pool: readonly Card[], min: number, max: number, score: (c: Card) => number) {
    type Group = { indices: number[]; score: number; weight: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], score: 0, weight: 0 }]]);
    for (const [index, card] of pool.entries()) {
      const next = new Map(groups), value = score(card);
      if (value <= BLOCK) continue;
      for (const g of groups.values()) {
        if (g.indices.length >= max) continue;
        const weight = Math.min(min, g.weight + (card.tribute ?? 1));
        const key = `${g.indices.length + 1}:${weight}`;
        if (g.score + value > (next.get(key)?.score ?? -Infinity))
          next.set(key, { indices: [...g.indices, index], score: g.score + value, weight });
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => g.weight === min)
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal release group of weight ${min}`);
    return best.indices;
  }

  private sum() {
    const p = this.p, target = p.target, mode = p.mode ?? 0;
    if (target === undefined || !Number.isInteger(target) || target <= 0 || mode !== 0 && mode !== 1)
      this.fail('invalid native material sum');
    const mandatory = (p.mandatory ?? []).map(c => this.detail(c));
    const pool = (p.cards ?? []).map(c => this.detail(c));
    const max = Math.min(63 - mandatory.length, mode === 1 ? pool.length : (p.max || pool.length));
    const min = p.min ?? 0;
    const source = this.source();
    type Group = { indices: number[]; sum: number; floor: number; smallest: number; score: number };
    let groups = new Map<string, Group>([['0:0', { indices: [], sum: 0, floor: 0, smallest: Infinity, score: 0 }]]);
    for (const [index, c] of [...mandatory, ...pool].entries()) {
      const fixed = index < mandatory.length;
      const parameter = (c.parameter ?? level(c)) >>> 0;
      const low = parameter & 0x80000000 ? parameter & 0x7fffffff : parameter & 0xffff;
      const high = parameter & 0x80000000 ? low : (parameter >>> 16) || low;
      const next = fixed ? new Map<string, Group>() : new Map(groups);
      for (const g of groups.values()) {
        if (!fixed && g.indices.length >= max) continue;
        for (const value of mode === 0 && low !== high ? [low, high] : [Math.max(low, high)]) {
          const sum = g.sum + value, floor = g.floor + Math.min(low, high), smallest = Math.min(g.smallest, low, high);
          if (mode === 0 ? sum > target : floor - smallest >= target) continue;
          const indices = fixed ? g.indices : [...g.indices, index - mandatory.length];
          const score = g.score + (fixed ? 0 : this.materialScore(c, source, []));
          const key = mode === 0 ? `${indices.length}:${sum}` : `${indices.length}:${sum}:${floor}:${smallest}`;
          if (score > (next.get(key)?.score ?? -Infinity)) next.set(key, { indices, sum, floor, smallest, score });
        }
      }
      groups = next;
    }
    const best = [...groups.values()].filter(g => mode === 1 ? g.sum >= target :
      g.sum === target && (g.indices.length >= min || !g.indices.length && mandatory.length > 0))
      .sort((a, b) => a.indices.length - b.indices.length || b.score - a.score)[0];
    if (!best) this.fail(`no legal group for native material sum ${target}`);
    return this.emit({ indices: best.indices }, `Material sum ${target} for ${name(source.code)}`, source.code);
  }

  private places() {
    const source = this.source(), places = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    const selection = this.memory.lastSelection;
    if (!Number.isInteger(count) || places.length < count) this.fail('insufficient offered zones');
    const order = rank(places, zone => {
      if (this.p.opcode === 24) return Number(zone.controller === 1) * 55 + Number(zone.location === MZ) * 20 - Math.abs(zone.sequence - 2);
      const enemy = source.code === C.lavaGolem || source.code === C.setRotation && selection?.code === C.village;
      if (zone.controller !== Number(enemy)) return -200;
      if (zone.location === MZ) return zone.sequence >= 5 ?
        ((PRINTED[selection?.code ?? source.code]?.[0] ?? 0) & LINK ? 90 : 22) : 40 - Math.abs(zone.sequence - 2);
      if (zone.location === SZ && zone.sequence === 5 && (FIELDS.has(source.code) || source.code === C.setRotation)) return 65;
      if (zone.controller === 0 && zone.location === SZ && this.memory.impermColumns.has(zone.sequence)) return -1000;
      const column = this.foeBackrow.find(c => c.sequence === 4 - zone.sequence && !faceup(c));
      return 40 - Math.abs(zone.sequence - 2) + (column ? (source.code === C.imperm ? 28 : -20) : 0);
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Choose ${count} offered zone(s) for ${name(source.code)}`, source.code);
  }

  private position() {
    const code = resolvePromptCardCode(this.p);
    const offered = this.p.card ?? this.memory.lastSelection;
    const c = offered?.code === code ? this.detail(offered) :
      this.board.find(x => x.code === code) ?? ownCard(code, MZ);
    const preferred = this.bestPosition(c);
    const value = [preferred, preferred === ATTACK ? DEFENSE : ATTACK, 8, 2]
      .find(pos => this.p.choices?.some(x => x.value === pos));
    if (value === undefined) this.fail('missing legal battle position');
    return this.emit({ value }, `Choose battle position ${value} for ${name(code)}`, code);
  }

  private counters() {
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    let remaining = this.p.count ?? -1;
    if (!Number.isInteger(remaining) || remaining < 0 ||
      pool.some(c => !Number.isInteger(c.available) || c.available! < 0)) this.fail('invalid counter request');
    const counts = pool.map(() => 0);
    for (const x of rank(pool, c => c.controller === 1 ? 250 : 180 - this.retain(c))) {
      counts[x.index] = Math.min(remaining, x.item.available!);
      remaining -= counts[x.index];
    }
    if (remaining) this.fail('insufficient offered counters');
    return this.emit({ counts }, 'Allocate the required counters');
  }

  private flags() {
    const source = this.source();
    const key = this.p.opcode === 140 ? 'race' : 'attribute';
    const choices = this.p.choices ?? [], count = this.p.count ?? 1;
    if (!Number.isInteger(count) || count <= 0 || count > choices.length) this.fail('invalid race or attribute request');
    const order = rank(choices, o => {
      const match = (c: Card) => faceup(c) && !!((c[key] ?? 0) & o.value);
      if (source.code !== C.mudragon) return this.board.filter(match).length * 20;
      const mudragon = this.board.find(x => x.code === C.mudragon);
      return this.board.filter(x => x !== mudragon && match(x)).reduce((score, x) =>
        score + (disabled(x) ? 10 : Math.max(15, this.retain(x) / 4)) +
          Number(x.code === C.exodia || x.code === C.gaia) * 60, 0);
    });
    return this.emit({ indices: order.slice(0, count).map(x => x.index) }, `Declare ${key} for ${name(source.code)}`, source.code);
  }

  private declaration() {
    const filters = this.p.filters ?? [];
    const eligible = (c: Card) => {
      if (!filters.length) return true;
      const stack: number[] = [];
      const pop = () => stack.pop() ?? this.fail('announcement stack underflow');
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
        } else if (op >= 0x40000102 && op <= 0x40000104) stack.push(Number(!!(pop() & [type(c), c.race ?? 0, c.attribute ?? 0][op - 0x40000102])));
        else if ((op & 0xffff0000) === 0x40000000) this.fail(`unsupported announcement operator ${op}`);
        else stack.push(op | 0);
      }
      if (stack.length !== 1) this.fail('malformed announcement filter');
      return stack[0] !== 0;
    };
    const seen = new Set([...this.foes, ...this.foeGrave].map(c => c.code));
    const best = rank((this.p.announceCards ?? []).filter(eligible), c => (seen.has(artworkCode(c.code)) ? 90 : 0) -
      (this.library.some(x => x.code === artworkCode(c.code)) ? 35 : 0))[0];
    if (!best) this.fail('no legal announcement name');
    return this.emit({ value: best.item.code }, `Declare ${name(artworkCode(best.item.code))}`, artworkCode(best.item.code));
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('native RETRY or wrong prompt owner');
    switch (p.opcode) {
      case 10: case 11: case 16: return this.command();
      case 12: case 13: return this.yesNo();
      case 14: return this.option();
      case 15: case 20: case 26: return this.select();
      case 18: case 24: return this.places();
      case 19: return this.position();
      case 21: case 25: {
        const source = this.source(), pool = (p.cards ?? []).map(c => this.detail(c));
        if (!pool.length) this.fail('empty native sort');
        const sorted = rank(pool, c => p.opcode === 21 ? this.activation(c, c.description ?? TRIGGER_CONFIRM) :
          this.searchValue(c, source.code, Number(p.hint) || this.memory.hint));
        return this.emit({ indices: sorted.map(c => c.index) }, p.opcode === 21 ?
          'Order simultaneous effects' : 'Order cards by route value', source.code);
      }
      case 22: return this.counters();
      case 23: return this.sum();
      case 132: {
        const value = p.choices?.find(x => x.value === 2)?.value;
        if (value === undefined) this.fail('missing opening hand gesture');
        return this.emit({ value }, 'Choose scissors');
      }
      case 140: case 141: return this.flags();
      case 142: return this.declaration();
      case 143: {
        const best = rank(p.choices ?? [], o => this.foes.filter(x => faceup(x) && level(x) === Number(o.label)).length)[0];
        if (!best) this.fail('missing numeric declarations');
        return this.emit({ value: best.item.value }, `Declare number ${best.item.label}`);
      }
      default: this.fail('unsupported native opcode');
    }
  }

  private fail(reason: string): never {
    throw new Error(`MillenniumExodiaPilot: ${reason} (opcode ${this.p.opcode}, turn ${this.state.turn})`);
  }
  private emit(answer: Answer, reason: string, code?: number): Decision { return { answer, reason, code }; }
}

export class MillenniumExodiaPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: MillenniumExodiaDeck;
  private readonly memory = new Memory();

  constructor(deck: MillenniumExodiaDeck) {
    this.deck = artworkDeck({ ...deck, side: deck.side?.map(artworkCode) });
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    if (!Number.isInteger(state.turn) || state.turn < 0 || ![0, 1].includes(state.turnPlayer) ||
      !Number.isInteger(state.phase) || state.lp.length !== 2 || state.lp.some(lp => !Number.isFinite(lp) || lp < 0))
      throw new Error('MillenniumExodiaPilot: malformed visible duel state');
    const view = artworkView(state), prompt = view.prompt!;
    if (typeof prompt.hint === 'number' && prompt.hint >= 10000) prompt.hint = artworkDescription(prompt.hint);
    prompt.announceCards = state.prompt.announceCards; // Announcements respond with the physical passcode.
    this.memory.observe(view, history);
    const decision = this.cardPolicy.answer(view, history) ??
      new Policy(view, prompt, this.memory, this.deck).answer();
    this.memory.decisions++;
    this.memory.trace.push({ turn: view.turn, opcode: prompt.opcode, reason: decision.reason, code: decision.code });
    if (this.memory.trace.length > 32) this.memory.trace.shift();
    return decision;
  }

  status() {
    const m = this.memory;
    return {
      program: 'millenniumexodia' as const, turn: m.turn, decisions: m.decisions,
      paidTablets: m.paidTablets, ankhActivated: m.ankhActivated, heartUsed: m.heartUsed,
      locks: { summonLocked: m.summonLocked, normalUsed: m.normalUsed, redirect: m.redirect,
        searchLocked: m.searchLocked, drawLocked: m.drawLocked, damageHalved: m.damageHalved,
        noDirectAttacks: m.noDirectAttacks, cannonLocked: m.cannonLocked, fusionOnly: m.fusionOnly },
      trace: m.trace.map(x => ({ ...x })),
    };
  }
}
