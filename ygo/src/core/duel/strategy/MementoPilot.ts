import type { NativePrompt } from '../NativeDuelClient.ts';
import { sourceFieldSendable, sourceSelectionSum } from '../SourceSelection.ts';
import { solveSelectSum as selectNativeSum } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  sharedCounterRegistry, type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicFieldRemovalValue, publicGraveRemovalValue,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget,
  standardHandTrapScore, isDrawTax, drawHandTrapScore, expandFieldFirstSelection, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import {
  guardBossCostScore, guardGenericEffectYn,
  guardNormalSummon, guardTurnOneExtraSummon, isBattleAttackTargetPrompt, isMaterialSelectionPrompt,
  parseNativeMessages, resolvePromptCardCode, shouldStopPairedUnselect,
} from './SharedPilotGuardrails.ts';

export const MM = {
  // Core Memento Main Monsters
  combinedCreation: 23288411,  // 冥骸合龙-莫忘冥地王灵 (Lv11 5000/2000)
  hornedDragon: 55272555,      // 莫忘角魔龙 (Lv8 2850/2350)
  tatsunootoshigo: 81677154,   // 莫忘海马兽 (Lv5 1350/1600)
  akihiron: 54207171,          // 莫忘卡库塔斯 (Lv5 1700/1400)
  darkBlade: 18165869,         // 莫忘战士 暗黑之剑 (Lv4 1800/1500)
  angwitch: 54550967,          // 莫忘天魔女 (Lv3 800/1000)
  shleepy: 50042011,           // 莫忘催眠羊 (Lv3 800/1000)
  ghattic: 52918032,           // 莫忘阁楼怪 (Lv2 550/400)
  goblin: 17943271,            // 莫忘哥布林 (Lv1 400/400)
  mace: 81945676,              // 莫忘心钥精 (Lv1 400/300)

  // Core Memento Spells / Traps
  mementomictlan: 43338320,    // 冥骸府-莫忘冥府 (Field Spell)
  boneParty: 80722024,         // 莫忘骨头派对 (Quick-Play)
  mementoFusion: 66518509,     // 冥骸融合-莫忘融合 (Quick-Play)
  fractureDance: 43215738,     // 莫忘骨折舞 (Trap)
  craniumBurst: 79600447,      // 莫忘颅骨爆发 (Trap)
  boneBack: 16227633,          // 莫忘骨头回归 (Trap)

  // Core Memento Extra Fusions
  creationKing: 14529511,      // 冥骸王-莫忘冥府王灵 (Lv9 Fusion 3000/2000)
  twinDragon: 19181420,        // 莫忘双头龙 (Lv7 Fusion 2800/2100)

  // Goblin Biker Axis
  dagg: 24079759,              // 百鬼罗刹 特攻达格 (Lv3 1600/0)
  grandEntrance: 90711610,     // 百鬼罗刹大参上 (Normal Spell)
  grandBreakout: 29111045,     // 百鬼罗刹大收监 (Quick-Play)
  bigGabonga: 34001672,        // 百鬼罗刹 巨魁加邦加 (R3 2100/0)
  armorTorpedo: 94151981,      // 超量铠甲·鱼雷式 (R3 2500/800)
  utopicFuture: 65305468,      // 未来No.0 未来皇 霍普
  utopicDraco: 26973555,       // 未来No.0 未来龙皇 霍普 (3000/2000)
  aeroShark: 5014629,          // 潜航母舰 航空鲨 (R3)

  // Fiendsmith Axis
  engraver: 60764609,          // 刻印群魔的刻魔锻冶师
  lacrimaCrimson: 28803166,    // 红泪之魔 落泪
  lurrie: 97651498,            // 魔轰神 路里
  tract: 98567237,             // 刻魔的咏圣
  requiem: 2463794,            // 刻魔的镇魂棺
  sequence: 49867899,          // 刻魔的大圣棺
  agnumday: 32991300,          // 刻魔的神圣棺
  desirae: 82135803,           // 刻魔 震怒之日
  moonClosedHeaven: 71818935,  // 闭锁天之月
  necroquip: 45445571,         // 死灵公爵
  lacrimaMirror: 93860227,       // 优丽的灵镜姬
  highCaesar: 79559912,        // DDD 怒涛大王 决策凯撒
  baphometFusion: 69601012,    // 幻兽魔王 巴风特

  // Millennium Axis
  sengenjin: 38775407,         // 从千年长眠中觉醒的原人 (Lv8 2750/2500)
  golem: 74169516,             // 守护千年珍宝的石人 (Lv6 2000/2200)
  wedjuTemple: 63017368,       // 石版神殿 (Field Spell)
  doomedDragon: 58071334,      // 蛇眼原罪龙 (Lv8 Fusion 3000/2500)
  zombieVampire: 73082255,     // 真血公 吸血鬼 (R8 3000/2800)
  dingirsu: 93854893,          // 宵星之机神 丁吉尔苏 (R8 2600/2100)

  // Shared Extra Toolbox
  guardianChimera: 11321089,   // 守护者·奇美拉 (Lv9 3300/3300)
  dragostapelia: 69946549,     // 捕食植物 犀角龙 (Lv8 2700/1900)
  garura: 11765832,            // 共命之翼 迦楼罗
  mudragon: 54757758,          // 沼地的泥龙王
  zoroaFusion: 37260677,       // 龙王绝火 琐罗亚
  artemis: 34755994,           // 圣魔之少女 阿耳特弥斯
  almiraj: 60303245,           // 转生炎兽 独角兔
  crossSheep: 50277355,        // 交织绵羊
  proxyF: 12450071,            // 代理F魔术师
  ipMasquerena: 65741786,      // I:P百变莱娜
  spLittleKnight: 29301450,    // S:P小夜骑士
  dharc: 8264361,              // 暗影之暗灵使 达克
  selene: 45819647,            // 神圣魔皇后 塞勒涅
  accesscode: 86066372,        // 访问码语者
  underworldGoddess: 98127546, // 闭锁世界的冥神
  typhon: 93039339,            // 灾厄之星 提·丰
  geomathematician: 52119435,  // 转晶之矿物协调者
  heraldMirage: 46935289,      // 虚光之宣告者
  dagda: 69840739,             // 古遗物-恒常剑
  bucephalus: 10019086,        // 铁兽式强袭机动兵装改"牛头伯劳2"
  garuraAlt: 93125329,         // 金云兽-马龙
  aggregator: 9940036,         // 分体论聚合员

  // Generic Spells & Handtraps
  superPoly: 48130397,         // 超融合
  droplet: 24299458,           // 禁忌的一滴
  talent: 25311006,            // 三战之才
  prosperity: 84211599,        // 金满而谦虚之壶
  oneForOne: 2295440,          // 一对一
  rota: 32807846,              // 增援
  called: 24224830,            // 墓穴的指名者
  ash: 14558127,               // 灰流丽
  maxx: 23434538,              // 增殖的G
  veiler: 97268402,            // 效果遮蒙者
  imperm: 10045474,            // 无限泡影
  nibiru: 27204311,            // 原始生命态 尼比鲁
  belle: 73642296,             // 屋敷童
  ogre: 59438930,              // 幽鬼兔
  droll: 94145021,             // 小丑与锁鸟
  fuwalos: 42141493,           // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580,           // 欢聚友伴·抖抖海月水母
} as const;

const DECK = 0x01;
const HAND = 0x02;
const MZ = 0x04;
const SZ = 0x08;
const GY = 0x10;
const BANISHED = 0x20;
const EXTRA = 0x40;
const OVERLAY = 0x80;

const FACE_UP = 0x5;
const FACE_DOWN = 0xa;
const ATTACK = 0x1;
const DEFENSE = 0x4;

const TYPE_MONSTER = 0x1;
const TYPE_SPELL = 0x2;
const TYPE_TRAP = 0x4;
const TYPE_FUSION = 0x40;
const TYPE_SYNCHRO = 0x2000;
const TYPE_TOKEN = 0x4000;
const TYPE_XYZ = 0x800000;
const TYPE_LINK = 0x4000000;

const ATTR_LIGHT = 0x10;
const ATTR_DARK = 0x20;
const RACE_FIEND = 0x8;
const RACE_SPELLCASTER = 0x2;

const id = (code: number, offset: number) => code * 16 + offset;

const L = {
  activate: '发动',
  chain: '连锁发动',
  pass: '不连锁／继续',
  normal: '通常召唤',
  special: '特殊召唤',
  repos: '改变表示形式',
  setMonster: '覆盖怪兽',
  setSpell: '覆盖魔法／陷阱',
  attack: '攻击',
  battle: '进入战斗阶段',
  main2: '进入主要阶段 2',
  end: '结束回合',
  shuffle: '洗切手牌',
} as const;

type Deck = { main: readonly number[]; extra: readonly number[]; side?: readonly number[] };
type Card = {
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
  alias?: number;
  setcode?: string | number;
  parameter?: number;
  tribute?: number;
  description?: number;
  materials?: number;
  overlay?: Card[];
  overlays?: number[];
  disabled?: boolean;
  status?: number;
  available?: number;
};

type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
const cardDescription = (card?: Card | null) => typeof card?.description === 'number' ? card.description : 0;
const choiceDescription = (choice: Choice) => choice.descriptionId ?? cardDescription(choice.card);

type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  cancelable?: boolean;
  finishable?: boolean;
  forced?: boolean;
  code?: number;
  description?: number;
  hint?: number | string;
  min?: number;
  max?: number;
  count?: number;
  target?: number;
  mode?: number;
  flag?: number;
  phase?: number;
  places?: PublicTarget[];
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  card?: Card;
  filters?: number[];
  announceCards?: Card[];
  counterType?: number;
};

type State = {
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: number[];
  counts?: Record<string, number>[];
  cards: Card[];
  prompt?: Prompt | null;
};

type Message = { opcode: number; raw: string };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string; code?: number };
type ChainEntry = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  desc: number;
  chainIndex: number;
  resolved?: boolean;
  targets?: PublicTarget[];
};

const MEMENTO_MAIN_MONSTERS = new Set<number>([
  MM.combinedCreation, MM.hornedDragon, MM.tatsunootoshigo, MM.akihiron,
  MM.darkBlade, MM.angwitch, MM.shleepy, MM.ghattic, MM.goblin, MM.mace,
]);

const MEMENTO_FUSIONS = new Set<number>([MM.creationKing, MM.twinDragon]);

const MEMENTO_SPELLS_TRAPS = new Set<number>([
  MM.mementomictlan, MM.boneParty, MM.mementoFusion,
  MM.fractureDance, MM.craniumBurst, MM.boneBack,
]);

const MEMENTO_BASE_LEVEL: Record<number, number> = {
  [MM.goblin]: 1,
  [MM.mace]: 1,
  [MM.ghattic]: 2,
  [MM.angwitch]: 3,
  [MM.shleepy]: 3,
  [MM.darkBlade]: 4,
  [MM.tatsunootoshigo]: 5,
  [MM.akihiron]: 5,
  [MM.twinDragon]: 7,
  [MM.hornedDragon]: 8,
  [MM.creationKing]: 9,
  [MM.combinedCreation]: 11,
  [MM.dagg]: 3,
  [MM.sengenjin]: 8,
  [MM.golem]: 6,
  [MM.engraver]: 6,
};

const isMementoMonster = (code: number) => MEMENTO_MAIN_MONSTERS.has(code) || MEMENTO_FUSIONS.has(code);
const isMementoCard = (code: number) => isMementoMonster(code) || MEMENTO_SPELLS_TRAPS.has(code);
const isHandTrap = (code: number) =>
  code === MM.ash || code === MM.maxx || code === MM.veiler || code === MM.imperm
  || code === MM.nibiru || code === MM.belle || code === MM.ogre || code === MM.droll
  || code === MM.fuwalos || code === MM.purulia;

const isMonster = (c: Card) => ((c.type ?? 0) & TYPE_MONSTER) !== 0;
const isSpell = (c: Card) => ((c.type ?? 0) & TYPE_SPELL) !== 0;
const isTrap = (c: Card) => ((c.type ?? 0) & TYPE_TRAP) !== 0;
const isExtraType = (c: Card) => ((c.type ?? 0) & (TYPE_FUSION | TYPE_SYNCHRO | TYPE_XYZ | TYPE_LINK)) !== 0;
const isLink = (c: Card) => ((c.type ?? 0) & TYPE_LINK) !== 0;
const isXyz = (c: Card) => ((c.type ?? 0) & TYPE_XYZ) !== 0;
const isFusion = (c: Card) => ((c.type ?? 0) & TYPE_FUSION) !== 0;
const isFaceUp = (c: Card) => ((c.position ?? 0) & FACE_UP) !== 0;
const isFaceDown = (c: Card) => ((c.position ?? 0) & FACE_DOWN) !== 0;
const isDefense = (c: Card) => ((c.position ?? 0) & DEFENSE) !== 0;
const isLightFiend = (c: Card) => ((c.attribute ?? 0) & ATTR_LIGHT) !== 0 && ((c.race ?? 0) & RACE_FIEND) !== 0;
const atkOf = (c: Card) => Math.max(0, c.attack ?? c.baseAttack ?? 0);
const defOf = (c: Card) => Math.max(0, c.defense ?? 0);
const lvOf = (c: Card) => ((c.type ?? 0) & 0x4800000) ? 0 : Math.max(0, c.level ?? MEMENTO_BASE_LEVEL[c.code] ?? 0);
const raceOf = (c: Card) => c.race ?? 0;
const attrOf = (c: Card) => c.attribute ?? 0;
const keyOf = (c: Card) => `${c.controller}:${c.location}:${c.sequence}`;

const bytes = (hex: string) => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};
const u32 = (raw: Uint8Array, at: number) =>
  (raw[at] | (raw[at + 1] << 8) | (raw[at + 2] << 16) | (raw[at + 3] << 24)) >>> 0;

function ranked<T>(items: readonly T[], score: (item: T, index: number) => number): { item: T; index: number; score: number }[] {
  return items
    .map((item, index) => ({ item, index, score: score(item, index) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

class Memory {
  readonly enemyDrawTaxes = new Set<number>();
  readonly impermColumns = new Set<number>();
  readonly disabledMonsters = new Set<string>();
  readonly arrivalOrigins = new Map<number, number>();
  taxSpecials = 0;
  taxDraws = 0;
  directAttackLocked = false;
  drawLocked = false;
  ownDrawTax = false;
  calledTarget?: { code: number; instance?: PublicTarget };
  turn = 0;
  processed = 0;
  chain: ChainEntry[] = [];
  resolvingIndex = 0;
  negatedChains = new Set<number>();
  ownUsedEffectsTurn = new Set<string>();
  destroyedOwnMonsterTurn = -1;
  twinDragonSummonedTurn = -1;
  creationKingSummonedTurn = -1;
  lastActivatedSource = 0;
  lastActivatedDesc = 0;
  lastActivatedTurn = -1;
  lastAttacker: Card | undefined = undefined;
  battle?: { attacker: PublicTarget; defender: PublicTarget };
  equipTargets = new Map<string, PublicTarget>();
  breakoutDetach = 0;
  trace: { turn: number; opcode: number; reason: string; code?: number }[] = [];

  observe(state: State, history: readonly Message[]) {
    if (state.turn !== this.turn) {
      this.turn = state.turn;
      this.enemyDrawTaxes.clear();
      this.impermColumns.clear();
      this.disabledMonsters.clear();
      this.arrivalOrigins.clear();
      this.taxSpecials = this.taxDraws = 0;
      this.directAttackLocked = false;
      this.drawLocked = this.ownDrawTax = false;
      this.calledTarget = undefined;
      this.ownUsedEffectsTurn.clear();
      this.negatedChains.clear();
      this.chain = [];
      this.resolvingIndex = 0;
      this.lastAttacker = undefined;
    }
    const incoming = history.slice(this.processed);
    this.processed = history.length;
    for (const message of incoming) {
      if (message.opcode === 83 && !this.resolvingIndex) {
        const raw = bytes(message.raw);
        const count = raw[1];
        const link = this.chain.at(-1);
        if (link && !link.resolved && raw.length === 2 + count * 4) {
          const targets = [...(link.targets ?? [])];
          for (let i = 0; i < count; i++) {
            const target = { controller: raw[2 + i * 4], location: raw[3 + i * 4], sequence: raw[4 + i * 4] };
            if (!targets.some(t => t.controller === target.controller && t.location === target.location && t.sequence === target.sequence)) {
              targets.push(target);
            }
          }
          link.targets = targets;
        }
      }
      if (message.opcode === 93 && message.raw.length === 18) {
        const raw = bytes(message.raw);
        this.equipTargets.set(`${raw[1]}:${raw[2]}:${raw[3]}`, { controller: raw[5], location: raw[6], sequence: raw[7] });
      }
      if (message.opcode === 95 && message.raw.length === 10) {
        const raw = bytes(message.raw);
        this.equipTargets.delete(`${raw[1]}:${raw[2]}:${raw[3]}`);
      }
      if (message.opcode === 50 && message.raw.length >= 34) {
        const raw = bytes(message.raw);
        const fromKey = `${raw[5]}:${raw[6]}:${raw[7]}`, toKey = `${raw[9]}:${raw[10]}:${raw[11]}`;
        if (fromKey !== toKey) {
          if (raw[6] === SZ) this.equipTargets.delete(fromKey);
          if (raw[6] === MZ) {
            this.disabledMonsters.delete(fromKey);
            for (const [k, t] of this.equipTargets) {
              if (`${t.controller}:${t.location}:${t.sequence}` === fromKey) this.equipTargets.delete(k);
            }
          }
          if (raw[9] === 0 && raw[10] === MZ && raw[6] !== MZ) {
            this.arrivalOrigins.set(raw[11], raw[6] || DECK);
          }
        }
      }
      if (message.opcode === 53 && message.raw.length >= 20) {
        const raw = bytes(message.raw);
        if (raw[9] & 10) {
          const targetKey = `${raw[5]}:${raw[6]}:${raw[7]}`;
          this.disabledMonsters.delete(targetKey);
          this.equipTargets.delete(targetKey);
          for (const [k, t] of this.equipTargets) {
            if (`${t.controller}:${t.location}:${t.sequence}` === targetKey) this.equipTargets.delete(k);
          }
        }
      }
      if (message.opcode === 60 && message.raw.length >= 18) {
        const raw = bytes(message.raw);
        if (raw[5] === 0 && !this.drawLocked && this.enemyDrawTaxes.has(MM.purulia)) this.taxDraws++;
      }
      if (message.opcode === 2 && message.raw.length >= 14 && message.raw.slice(2, 4) === '0b') {
        const link = this.chain.find(e => e.chainIndex === this.resolvingIndex);
        const mask = u32(bytes(message.raw), 3);
        if (link?.code === MM.imperm && link.controller === 1 && link.location === SZ && link.sequence < 5 &&
          !this.negatedChains.has(link.chainIndex) && mask === 1 << (8 + link.sequence)) {
          this.impermColumns.add(4 - link.sequence);
        }
      }
      if (message.opcode === 110 && message.raw.length === 18) {
        const raw = bytes(message.raw);
        this.battle = {
          attacker: { controller: raw[1], location: raw[2], sequence: raw[3] },
          defender: { controller: raw[5], location: raw[6], sequence: raw[7] },
        };
      }
      if ([40, 41, 112, 113, 114].includes(message.opcode)) {
        this.lastAttacker = undefined;
        this.battle = undefined;
      }
      const [ev] = parseNativeMessages([message]);
      if (!ev) continue;
      if (ev.kind === 'new_turn') {
        this.enemyDrawTaxes.clear();
        this.impermColumns.clear();
        this.disabledMonsters.clear();
        this.arrivalOrigins.clear();
        this.taxSpecials = this.taxDraws = 0;
        this.directAttackLocked = false;
        this.drawLocked = this.ownDrawTax = false;
      }
      if (ev.kind === 'new_turn' || ev.kind === 'chain_end') {
        this.chain = [];
        this.resolvingIndex = 0;
        this.negatedChains.clear();
      } else if (ev.kind === 'chaining') {
        const chainIndex = ev.chainIndex || (this.chain.length + 1);
        this.chain.push({ code: ev.code, controller: ev.controller, location: ev.location, sequence: ev.sequence, desc: ev.desc, chainIndex });
        if (ev.controller === 0) {
          this.ownUsedEffectsTurn.add(`${ev.code}:${ev.location}:${ev.desc}`);
          this.ownUsedEffectsTurn.add(`${ev.code}:${ev.desc}`);
          this.ownUsedEffectsTurn.add(`${ev.code}:any`);
          this.lastActivatedSource = ev.code;
          this.lastActivatedDesc = ev.desc;
          this.lastActivatedTurn = state.turn;
        }
      } else if (ev.kind === 'chain_solving') {
        this.resolvingIndex = ev.chainIndex;
      } else if (ev.kind === 'chain_solved') {
        const link = this.chain.find(e => e.chainIndex === (ev.chainIndex || this.resolvingIndex));
        if (link) link.resolved = true;
        if (link && !this.negatedChains.has(link.chainIndex)) {
          if (isDrawTax(link.code)) {
            if (link.controller === 1) this.enemyDrawTaxes.add(link.code);
            else this.ownDrawTax = true;
          }
          if (link.code === MM.droll) this.drawLocked = true;
          if (link.controller === 0 && link.code === MM.spLittleKnight && link.desc === id(link.code, 0)) {
            this.directAttackLocked = true;
          }
        }
        this.resolvingIndex = 0;
      } else if (ev.kind === 'chain_negated') {
        this.negatedChains.add(ev.chainIndex);
        if (message.opcode === 76 && this.resolvingIndex === ev.chainIndex) {
          const link = this.chain.find(e => e.chainIndex === ev.chainIndex);
          if (link && link.controller === 0 && link.location === MZ) {
            this.disabledMonsters.add(`${link.controller}:${link.location}:${link.sequence}`);
          }
        }
      } else if (ev.kind === 'move') {
        if (ev.prevController === 0 && (ev.prevLocation === MZ || ev.prevLocation === HAND) && ev.destroyedByEffect) {
          this.destroyedOwnMonsterTurn = state.turn;
        }
      } else if (ev.kind === 'sp_summoning') {
        if (ev.controller === 0) {
          const seq = (ev as { sequence?: number }).sequence ?? -1;
          if (!this.drawLocked && this.enemyDrawTaxes.size > 0) {
            this.taxSpecials++;
            const origin = this.arrivalOrigins.get(seq) ?? 0;
            const taxes = this.enemyDrawTaxes;
            this.taxDraws += Number(taxes.has(MM.maxx)) +
              Number(origin === HAND && taxes.has(MM.purulia)) +
              Number((origin === DECK || origin === EXTRA) && taxes.has(MM.fuwalos)) +
              Number((origin === GY || origin === BANISHED) && taxes.has(87126721));
          }
          this.arrivalOrigins.delete(seq);
          if (ev.code === MM.twinDragon) this.twinDragonSummonedTurn = state.turn;
          if (ev.code === MM.creationKing) this.creationKingSummonedTurn = state.turn;
        }
      }
    }
  }

  resolvingEntry(): ChainEntry | undefined {
    if (this.resolvingIndex > 0) {
      const exact = this.chain.find(e => e.chainIndex === this.resolvingIndex);
      if (exact) return exact;
    }
    return this.chain[this.chain.length - 1];
  }

  topOpponentChain(): ChainEntry | undefined {
    for (let i = this.chain.length - 1; i >= 0; i -= 1) {
      if (this.chain[i].controller === 1) return this.chain[i];
    }
    return undefined;
  }

  record(turn: number, opcode: number, reason: string, code?: number) {
    this.trace.push({ turn, opcode, reason, code });
    if (this.trace.length > 200) this.trace.shift();
  }
}

class Engine {
  private readonly state: State;
  private readonly raw: State;
  private readonly mem: Memory;
  private readonly deck: Deck;
  private readonly p: Prompt;
  private readonly cards: Card[];
  private readonly byKey = new Map<string, Card>();
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly backrow: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly extra: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly foeBanished: Card[];

  constructor(state: State, rawState: State, mem: Memory, deck: Deck) {
    this.state = state;
    this.raw = rawState;
    this.mem = mem;
    this.deck = deck;
    if (!state.prompt) throw new Error('MementoPilot: missing prompt');
    this.p = state.prompt;
    this.cards = (state.cards ?? []).map(c => ({
      ...c,
      disabled: Boolean(c.disabled || ((c.status ?? 0) & 1) ||
        (c.controller === 0 && c.location === MZ && mem.disabledMonsters.has(`${c.controller}:${c.location}:${c.sequence}`))),
    }));
    for (const c of this.cards) this.byKey.set(keyOf(c), c);
    this.hand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.board = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.backrow = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.gy = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.banished = this.cards.filter(c => c.controller === 0 && c.location === BANISHED);
    this.extra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.foes = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.foeBackrow = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.foeGy = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.foeBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    if (code === MM.called && [10, 11, 12, 16].includes(this.p.opcode) && 'value' in answer &&
      (this.p.opcode !== 12 || answer.value === 1)) this.rememberCalledTarget();
    this.mem.record(this.state.turn, this.p.opcode, reason, code);
    return { answer, reason, code };
  }

  private fail(reason: string): never {
    throw new Error(`MementoPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn})`);
  }

  private options(): Choice[] {
    return this.p.choices ?? [];
  }

  private detail(c: Card): Card {
    const known = this.byKey.get(keyOf(c));
    const disabled = Boolean(
      c.disabled || known?.disabled || ((c.status ?? 0) & 1) || ((known?.status ?? 0) & 1) ||
      (c.controller === 0 && c.location === MZ && this.mem.disabledMonsters.has(`${c.controller}:${c.location}:${c.sequence}`)),
    );
    return known
      ? { ...known, ...c, code: c.code || known.code, attack: c.attack ?? known.attack, level: c.level ?? known.level, type: c.type ?? known.type, race: c.race ?? known.race, attribute: c.attribute ?? known.attribute, disabled }
      : { ...c, disabled };
  }

  private countIn(arr: readonly Card[], code: number): number {
    return arr.filter(c => c.code === code).length;
  }

  private hasIn(arr: readonly Card[], code: number): boolean {
    return arr.some(c => c.code === code);
  }

  private isOwnTurn(): boolean {
    return this.state.turnPlayer === 0;
  }

  private isBattlePhase(): boolean {
    return this.state.phase >= 0x08 && this.state.phase <= 0x20;
  }

  private isEndPhase(): boolean {
    return this.state.phase === 0x200;
  }

  private deckHas(code: number): boolean {
    return this.deck.main.includes(code) || this.deck.extra.includes(code);
  }

  private hasSetCard(code: number): boolean {
    return this.backrow.some(c => c.code === code && isFaceDown(c));
  }

  private hasActiveField(): boolean {
    return this.backrow.some(c => c.code === MM.mementomictlan && isFaceUp(c) && !c.disabled);
  }

  private hasCombinedCreationOnBoard(): boolean {
    return this.board.some(c => c.code === MM.combinedCreation && isFaceUp(c) && !c.disabled);
  }

  private distinctMementoMonstersInGy(): Set<number> {
    const s = new Set<number>();
    for (const c of this.gy) {
      if (isMementoMonster(c.code) && c.code !== MM.combinedCreation) s.add(c.code);
    }
    return s;
  }

  private distinctMementoMonstersInHandOrGy(): Set<number> {
    const s = this.distinctMementoMonstersInGy();
    for (const c of this.hand) {
      if (isMementoMonster(c.code) && c.code !== MM.combinedCreation) s.add(c.code);
    }
    return s;
  }

  private ownFaceUpMementoMonsters(): Card[] {
    return this.board.filter(c => isMementoMonster(c.code) && isFaceUp(c));
  }

  private hasNonMementoFaceUpMonster(): boolean {
    return this.board.some(c => isFaceUp(c) && !isMementoMonster(c.code));
  }

  private hasFoeMonster(): boolean {
    return this.foes.length > 0;
  }

  private hasFoeFaceUpMonster(): boolean {
    return this.foes.some(c => isFaceUp(c));
  }

  private hasFoeNonDisabledMonster(): boolean {
    return this.foes.some(c => isFaceUp(c) && !c.disabled);
  }

  private hasFoeSpellTrap(): boolean {
    return this.foeBackrow.length > 0;
  }

  private hasFoeAnyCard(): boolean {
    return this.foes.length > 0 || this.foeBackrow.length > 0;
  }

  private ownSpellZoneMonsters(): Card[] {
    return this.backrow.filter(c => isFaceUp(c) && isMonster(c));
  }

  private activeSourceCode(): number {
    const entry = this.mem.resolvingEntry();
    if (entry && entry.controller === 0) return entry.code;
    if (this.p.code) return this.p.code;
    if (this.mem.lastActivatedTurn === this.state.turn) return this.mem.lastActivatedSource;
    return 0;
  }

  private activeSourceDesc(): number {
    const entry = this.mem.resolvingEntry();
    if (entry && entry.controller === 0) return entry.desc;
    if (this.p.description) return this.p.description;
    if (this.mem.lastActivatedTurn === this.state.turn) return this.mem.lastActivatedDesc;
    return 0;
  }

  private toUtilityCard(c: Card): UtilityCard & { equipped?: boolean; equippedTo?: PublicTarget; equipTarget?: PublicTarget } {
    const ext = c as Card & { equipped?: boolean; equippedTo?: PublicTarget; equipTarget?: PublicTarget; status?: number };
    const key = `${c.controller}:${c.location}:${c.sequence}`;
    const trackedTarget = c.location === SZ ? this.mem.equipTargets.get(key) : undefined;
    const equipTarget = ext.equipTarget ?? ext.equippedTo ?? trackedTarget;
    const isEquipped = Boolean(ext.equipped) || (c.location === MZ && [...this.mem.equipTargets.values()].some(t =>
      t.controller === c.controller && t.location === c.location && t.sequence === c.sequence));
    return {
      code: c.code,
      alias: c.alias,
      controller: c.controller,
      location: c.location,
      sequence: c.sequence,
      position: c.position ?? FACE_UP,
      type: c.type ?? 0,
      attribute: attrOf(c),
      attack: atkOf(c),
      defense: defOf(c),
      race: raceOf(c),
      status: c.disabled ? 1 : (ext.status ?? 0),
      ...(isEquipped ? { equipped: true } : {}),
      ...(equipTarget ? { equipTarget, equippedTo: equipTarget } : {}),
    };
  }

  private toPublicEffect(e: ChainEntry): PublicEffect {
    const decoded = e.desc >= e.code * 16 && e.desc < e.code * 16 + 16 ? e.desc - e.code * 16 : 0;
    return {
      card: e.code,
      effect: decoded,
      location: e.location,
      owner: e.controller,
      key: `${e.controller}:${e.code}:${e.location}:${e.sequence}:${e.desc}`,
      description: e.desc,
      sequence: e.sequence,
      resolved: e.resolved,
      targets: e.targets,
      disabled: this.mem.negatedChains.has(e.chainIndex),
    };
  }

  private activeOpponentChain(): ChainEntry | undefined {
    for (let i = this.mem.chain.length - 1; i >= 0; i--) {
      const e = this.mem.chain[i];
      if (e.controller === 1 && !e.resolved && !this.mem.negatedChains.has(e.chainIndex)) return e;
    }
    return undefined;
  }

  private utilityFrame(): UtilityFrame {
    return {
      cards: this.cards.map(c => this.toUtilityCard(c)),
      chains: this.mem.chain.map(e => this.toPublicEffect(e)),
      used: this.mem.ownUsedEffectsTurn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      turn: this.state.turn,
      lp: [this.state.lp[0] ?? 8000, this.state.lp[1] ?? 8000],
      plannedSpecialSummons: this.hand.some(c => isMementoMonster(c.code) || c.code === MM.boneParty || c.code === MM.mementoFusion || c.code === MM.sengenjin || c.code === MM.dagg),
    };
  }

  private topOpponentThreatScore(): number {
    const topOpp = this.activeOpponentChain();
    if (!topOpp) return 0;
    const eff = this.toPublicEffect(topOpp);
    const assessed = assessPublicEffect(eff, this.utilityFrame());
    let score = assessed.priority;
    if (publicEffectClearsBoard(eff)) score += 35;
    if (publicEffectClearsBackrow(eff)) score += 25;
    if (publicEffectSpecialSummons(eff)) score += 20;
    return score;
  }

  private attackTargetValue(attacker: Card, target: Card): number {
    return publicBattleAttackValue(this.toUtilityCard(attacker), this.toUtilityCard(target), {
      cards: this.cards.map(c => this.toUtilityCard(c)),
    });
  }

  private canProfitablyAttack(attacker: Card): boolean {
    const direct = !this.mem.directAttackLocked && (this.foes.length === 0 ||
      isMementoMonster(attacker.code) && lvOf(attacker) >= 9 && this.mem.ownUsedEffectsTurn.has(`${MM.akihiron}:any`));
    return atkOf(attacker) > 0 && (direct || this.foes.some(c => this.attackTargetValue(attacker, c) > 0));
  }

  private breakoutDetachCount(): number {
    const match = (target: PublicTarget) => this.cards.find(c =>
      c.controller === target.controller && c.location === target.location && c.sequence === target.sequence);
    const battle = this.mem.battle;
    if (!battle) return 0;
    const attacker = match(battle.attacker);
    const defender = match(battle.defender);
    if (!attacker || !defender || !isFaceUp(defender)) return 0;
    const budget = this.board.filter(c => c.code === MM.bigGabonga)
      .reduce((sum, c) => sum + (c.materials ?? c.overlays?.length ?? c.overlay?.length ?? 0), 0);
    if (attacker.controller === 1) {
      const power = isDefense(defender) ? defOf(defender) : atkOf(defender);
      const difference = atkOf(attacker) - power + Number(!isDefense(defender));
      const needed = Math.max(0, Math.ceil(difference / 1000));
      return (this.isEndboardBoss(defender) || atkOf(attacker) - power >= this.state.lp[0]) && needed <= budget ? needed : 0;
    }
    if (isDefense(defender)) return 0;
    const win = Math.max(0, Math.ceil((atkOf(defender) - atkOf(attacker) + 1) / 1000));
    const lethal = Math.ceil((this.state.lp[1] + atkOf(defender) - atkOf(attacker)) / 1000);
    if (lethal > 0 && lethal <= budget && atkOf(attacker) >= this.state.lp[1]) return lethal;
    return win > 0 && win <= budget && this.attackTargetValue(attacker, { ...defender, attack: Math.max(0, atkOf(defender) - win * 1000) }) > 0 ? win : 0;
  }

  // ==================== IDLE COMMAND (MAIN PHASE) ====================
  private taxedSummon(c: Card, inherent: boolean, desc = 0): boolean {
    if (!this.isOwnTurn() || this.mem.drawLocked || this.mem.enemyDrawTaxes.size === 0) return false;
    if (this.state.turn > 1 && c.code === MM.accesscode && this.state.lp[1] <= 5300) return false;
    const effectOrigins: Readonly<Record<number, number>> = {
      [MM.boneParty]: DECK, [MM.mementoFusion]: EXTRA, [MM.sequence]: EXTRA,
      [MM.requiem]: DECK, [MM.engraver]: GY, [MM.sengenjin]: SZ,
      [MM.golem]: SZ, [MM.angwitch]: GY, [MM.ghattic]: GY,
      [MM.twinDragon]: GY, [MM.combinedCreation]: GY, [MM.tatsunootoshigo]: HAND,
      [MM.shleepy]: HAND, [MM.akihiron]: GY,
      [MM.darkBlade]: DECK, [MM.oneForOne]: DECK, [MM.grandBreakout]: DECK,
      [MM.dagg]: HAND, [MM.mementomictlan]: GY, [MM.crossSheep]: GY,
      [MM.proxyF]: EXTRA, [MM.zombieVampire]: GY, [MM.selene]: GY,
      [MM.dharc]: GY, [MM.superPoly]: EXTRA,
    };
    let origin = inherent ? c.location : effectOrigins[c.code];
    if (!inherent) {
      if (c.code === MM.engraver && c.location !== GY) return false;
      if (c.code === MM.mementoFusion && c.location === GY) return false;
      if (c.code === MM.tatsunootoshigo && c.location !== HAND) return false;
      if (c.code === MM.ghattic && c.location !== GY) return false;
      if (c.code === MM.twinDragon && c.location !== GY && desc !== id(MM.twinDragon, 1)) return false;
      if (c.code === MM.akihiron && c.location !== GY && desc !== id(MM.akihiron, 2)) return false;
      if (c.code === MM.angwitch && desc === id(MM.angwitch, 0)) return false;
      if (c.code === MM.darkBlade && desc === id(MM.darkBlade, 0)) return false;
      if (c.code === MM.dagg && c.location !== HAND) return false;
      if (c.code === MM.boneParty && c.location === GY) return false;
      if (c.code === MM.grandBreakout && c.location === GY) return false;
      if (c.code === MM.mementomictlan && (c.location === HAND || desc === id(MM.mementomictlan, 2) || this.isEndPhase())) return false;
      if (c.code === MM.shleepy) {
        if (desc === id(MM.shleepy, 2) || c.location === GY) return false;
        origin = desc === id(MM.shleepy, 1) || c.location === MZ ? EXTRA : HAND;
      }
    }
    if (!origin) return false;
    const taxes = this.mem.enemyDrawTaxes;
    const taxed = taxes.has(MM.maxx) || origin === HAND && taxes.has(MM.purulia) ||
      (origin === DECK || origin === EXTRA) && taxes.has(MM.fuwalos) ||
      (origin === GY || origin === BANISHED) && taxes.has(87126721);
    const hasBoss = this.board.some(m => !m.disabled && this.isEndboardBoss(m));
    const hasTrapBackup = this.backrow.some(m => m.code === MM.boneParty || m.code === MM.craniumBurst) ||
      (this.state.turn === 1 && this.board.length > 0 && this.hand.some(h => h.code === MM.boneParty || h.code === MM.craniumBurst));
    const directPayoff = inherent
      ? this.isEndboardBoss(c)
      : c.code === MM.mementoFusion || c.code === MM.superPoly ||
        (c.code === MM.shleepy && origin === EXTRA) || c.code === MM.combinedCreation;
    if (!taxed) {
      if (this.state.turn === 1 && this.mem.taxSpecials >= (directPayoff && !hasBoss ? 4 : 3)) return true;
      return false;
    }
    if (hasBoss || hasTrapBackup) return true;
    const ladderOnly = inherent && [MM.requiem, MM.sequence, MM.moonClosedHeaven, MM.crossSheep, MM.proxyF, MM.zombieVampire, MM.armorTorpedo, MM.almiraj].includes(c.code as never);
    if (ladderOnly) return true;
    if (taxes.has(MM.maxx)) {
      return this.mem.taxSpecials >= (directPayoff ? 2 : 1);
    }
    return this.mem.taxDraws >= 2 || this.mem.taxSpecials >= (directPayoff ? 3 : 2);
  }

  private rememberCalledTarget(): void {
    const frame = this.utilityFrame();
    const called = frame.cards.find(c => c.code === MM.called && c.controller === 0 && (c.location === SZ || c.location === HAND));
    if (!called) return;
    const code = drawInterruptionCounterTarget(called, frame) ?? calledEffectTarget(called, frame);
    const instance = code === undefined ? calledRevivalTargetInstance(called, frame) : undefined;
    this.mem.calledTarget = code !== undefined ? { code } : instance ? { code: instance.code, instance } : undefined;
  }

  private scoreLittleKnight(c: Card, desc: number): number {
    if (c.location !== MZ || c.disabled) return -100;
    const top = this.mem.chain.at(-1);
    if (desc === id(c.code, 0)) {
      const onField = this.foes.length + this.foeBackrow.length;
      const directDamage = this.board.filter(m => isFaceUp(m) && !isDefense(m)).reduce((sum, m) => sum + atkOf(m), 0);
      if (this.isOwnTurn() && this.state.turn > 1 && this.foes.length === 0 && directDamage >= this.state.lp[1]) return -100;
      return onField || this.foeGy.some(g => publicGraveRemovalValue(g) >= 40) ? 230 : -100;
    }
    if (desc !== id(c.code, 1) || top?.controller !== 1 || top.resolved || this.mem.negatedChains.has(top.chainIndex) ||
      !this.foes.some(isFaceUp) && !(top.targets?.some(target => target.controller === 0 && target.location === MZ) &&
        this.board.filter(isFaceUp).length >= 2)) return -100;
    return 215;
  }

  private idleCommand(): Decision {
    const opts = this.options();
    if (!opts.length) this.fail('empty idle options');
    const scored = ranked(opts, o => this.scoreIdleChoice(o));
    const best = scored[0];
    if (!best) this.fail('no idle choice');
    if (best.item.card) {
      this.mem.lastActivatedSource = best.item.card.code;
      this.mem.lastActivatedDesc = choiceDescription(best.item);
      this.mem.lastActivatedTurn = this.state.turn;
    }
    return this.emit({ value: best.item.value }, `idle: ${best.item.label} (${best.item.card?.code ?? 0}) score=${best.score.toFixed(1)}`, best.item.card?.code);
  }

  private scoreIdleChoice(o: Choice): number {
    const label = o.label;
    const c = o.card ? this.detail(o.card) : undefined;
    const desc = choiceDescription(o);

    if (label === L.battle) {
      if (this.state.turn === 1) return -500;
      const attackers = this.board.filter(m => isFaceUp(m) && !isDefense(m) && this.canProfitablyAttack(m));
      if (attackers.length === 0) return -300;
      const totalAtk = attackers.reduce((sum, m) => sum + atkOf(m), 0);
      // Lethal on open board: go straight to Battle Phase before risking traps/self-pops!
      if (this.foes.length === 0 && totalAtk >= this.state.lp[1]) return 500;
      return 12;
    }
    if (label === L.end) {
      return 5;
    }
    if (label === L.shuffle) return -1000;
    if (label === L.setMonster) {
      if (this.board.length === 0 && this.hand.some(h => isMonster(h))) return -20;
      return -200;
    }
    if (label === L.setSpell) {
      if (!c) return -100;
      if (c.code === MM.mementoFusion || c.code === MM.boneParty || c.code === MM.superPoly || c.code === MM.droplet || c.code === MM.called || c.code === MM.grandBreakout) {
        if (this.hasSetCard(c.code)) return -30;
        // Set quick-plays after main combo is done (score slightly above battle/end = 15..18)
        return 16;
      }
      if (isTrap(c)) return 20;
      return -150;
    }
    if (label === L.repos) {
      if (!c) return -100;
      if (this.state.turn > 1 && this.state.phase === 0x04 && isDefense(c) && atkOf(c) >= 1600 && this.canProfitablyAttack(c)) {
        return 22;
      }
      if (this.state.turn === 1 && !isDefense(c) && atkOf(c) <= 1000 && defOf(c) >= atkOf(c)) {
        return 8;
      }
      return -80;
    }
    if (label === L.normal && c) return this.scoreIdleNormalSummon(c);
    if (label === L.special && c) return this.scoreIdleSpecialSummon(c);
    if (label === L.activate && c) return this.scoreIdleActivate(c, c.location, desc);
    return -50;
  }

  private scoreIdleNormalSummon(c: Card): number {
    const guarded = guardNormalSummon(c.code, lvOf(c), false);
    if (guarded !== undefined) return guarded;

    // Prefer Tatsunootoshigo special summon before normal summoning non-Memento monsters
    const hasTatsuInHand = this.hasIn(this.hand, MM.tatsunootoshigo) && !this.hasNonMementoFaceUpMonster();
    const nonMementoPenalty = hasTatsuInHand && !isMementoMonster(c.code) ? -90 : 0;

    switch (c.code) {
      case MM.angwitch: return 230;
      case MM.darkBlade: return 215;
      case MM.dagg: return 205 + nonMementoPenalty;
      case MM.shleepy: {
        // Good if we have another Memento monster in hand/board to fuse
        const otherMemento = this.hand.filter(h => isMementoMonster(h.code) && h !== c).length + this.ownFaceUpMementoMonsters().length;
        return otherMemento >= 1 ? 195 : 110;
      }
      case MM.mace: return 175;
      case MM.goblin: return 170;
      case MM.ghattic: return this.gy.some(g => isMementoCard(g.code) && g.code !== MM.ghattic) ? 165 : 95;
      case MM.ash:
      case MM.fuwalos:
      case MM.purulia:
      case MM.droll:
      case MM.veiler:
      case MM.maxx:
      case MM.belle:
      case MM.ogre:
        // NEVER waste handtraps as normal summon bodies! Keep them in hand to disrupt opponent!
        return -250;
      default:
        return isMementoMonster(c.code) ? 130 : (60 + nonMementoPenalty);
    }
  }

  private scoreIdleSpecialSummon(c: Card): number {
    if (this.taxedSummon(c, true)) return -300;
    // 1. Memento Boss: Combined Creation (5000 ATK)
    if (c.code === MM.combinedCreation) {
      const distinct = this.distinctMementoMonstersInHandOrGy().size;
      if (distinct >= 5) {
        if (this.mem.destroyedOwnMonsterTurn === this.state.turn &&
          this.options().some(o => o.label === L.activate && o.card?.code === MM.mementoFusion &&
            o.card.location !== GY && this.mementoFusionPayoff() > 0)) return 170;
        if (this.distinctMementoMonstersInGy().size >= 5) return 315;
        return 195;
      }
      return -100;
    }
    // 2. Horned Dragon free body from hand (Lv8)
    if (c.code === MM.hornedDragon) return 225;

    // 3. Millennium Doomed Dragon (Snake-Eye Doomed Dragon)
    // Note: Monsters placed in SZ as Continuous Spells lose TYPE_MONSTER bit; trust engine legality!
    if (c.code === MM.doomedDragon) {
      return 276;
    }

    // 4. Fiendsmith Extra Chain
    if (c.code === MM.requiem) {
      return 255;
    }
    if (c.code === MM.sequence) {
      const gyFiends = this.gy.filter(g => (g.race ?? 0) & RACE_FIEND).length;
      return gyFiends >= 1 ? 238 : 120;
    }
    if (c.code === MM.moonClosedHeaven) {
      if (!this.hasIn(this.extra, MM.requiem)) return -80;
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      return expendable.length >= 2 ? 145 : -80;
    }
    if (c.code === MM.highCaesar) {
      return 268;
    }
    if (c.code === MM.lacrimaMirror || c.code === MM.necroquip) {
      const equipped = this.backrow.some(m => isMonster(m) ||
        [MM.requiem, MM.sequence, MM.agnumday].some(code => code === m.code));
      if (!equipped) return -90;
      if (this.hasIn(this.extra, MM.highCaesar) && this.board.some(m => lvOf(m) === 6 && ((m.race ?? 0) & RACE_FIEND))) return 245;
      return c.code === MM.necroquip && this.hand.some(isLightFiend) ? 225 : 205;
    }

    // 5. Goblin Biker Extra Chain (R3 -> Utopic Draco Future)
    if (c.code === MM.bigGabonga) {
      return !this.hasIn(this.board, MM.bigGabonga) ? 235 : 40;
    }
    if (c.code === MM.armorTorpedo) {
      return !this.hasIn(this.board, MM.armorTorpedo) && this.hasIn(this.extra, MM.utopicFuture) ? 195 : 65;
    }
    if (c.code === MM.utopicDraco) return 285;
    if (c.code === MM.utopicFuture) {
      return this.hasIn(this.extra, MM.utopicDraco) ? 275 : 130;
    }

    // 6. Millennium Rank 8s
    if (c.code === MM.zombieVampire) {
      // Great starter/extender in Millennium Memento!
      const lv8s = this.board.filter(m => isFaceUp(m) && lvOf(m) === 8 && m.code !== MM.combinedCreation);
      return lv8s.length >= 2 ? 272 : -50;
    }
    if (c.code === MM.dingirsu) {
      return this.hasFoeAnyCard() ? 245 : 140;
    }

    // 7. Generic Link / Xyz Toolbox (shared Turn-1 guardrail + cleanup logic)
    const t1Guard = guardTurnOneExtraSummon(c.code, this.state.turn);
    if (t1Guard !== undefined) return t1Guard;
    if (c.code === MM.accesscode) {
      return (this.hasFoeAnyCard() || this.state.lp[1] <= 5300) ? 265 : 55;
    }
    if (c.code === MM.selene) {
      const hasSpellcasterGy = this.gy.some(g => ((g.race ?? 0) & RACE_SPELLCASTER) !== 0);
      const totalSpells = this.gy.filter(isSpell).length + this.foeGy.filter(isSpell).length + this.backrow.filter(isSpell).length + this.foeBackrow.filter(isSpell).length;
      if (hasSpellcasterGy && totalSpells >= 3 && this.hasIn(this.extra, MM.accesscode)) return 210;
      return -40;
    }
    if (c.code === MM.spLittleKnight) {
      if (this.hasIn(this.board, MM.spLittleKnight)) return -60;
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      if (this.hasFoeAnyCard() && expendable.length >= 2) return 150;
      if (this.state.turn === 1 && expendable.length >= 2) return 62;
      return -50;
    }
    if (c.code === MM.ipMasquerena) {
      if (this.hasIn(this.board, MM.ipMasquerena) || !this.hasIn(this.extra, MM.spLittleKnight)) return -80;
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      return (this.state.turn === 1 && expendable.length >= 2) ? 68 : -50;
    }
    if (c.code === MM.crossSheep) {
      if (this.hasIn(this.board, MM.crossSheep)) return -100;
      const canFuseSoon = this.hasIn(this.hand, MM.mementoFusion) || this.hasIn(this.hand, MM.shleepy) || this.hasIn(this.board, MM.shleepy);
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      return (canFuseSoon && expendable.length >= 2) ? 165 : -60;
    }
    if (c.code === MM.proxyF) {
      if (this.hasIn(this.board, MM.proxyF)) return -100;
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      return (expendable.length >= 3 && (this.hasIn(this.extra, MM.twinDragon) || this.hasIn(this.extra, MM.creationKing))) ? 140 : -60;
    }
    if (c.code === MM.dharc) {
      if (this.state.turn === 1) return -250;
      const oppDarkGy = this.foeGy.some(g => isMonster(g) && ((g.attribute ?? 0) & ATTR_DARK) !== 0);
      const expendable = this.board.filter(m => !this.isEndboardBoss(m));
      return (oppDarkGy && expendable.length >= 2) ? 148 : -120;
    }
    if (c.code === MM.almiraj) {
      return this.board.length === 1 && this.board[0].code === MM.ghattic ? 40 : -120;
    }
    if (c.code === MM.typhon) {
      const bigFoe = this.foes.some(f => isFaceUp(f) && atkOf(f) >= 3000);
      return (this.state.turn > 1 && bigFoe && this.board.length <= 1) ? 95 : -180;
    }
    if (c.code === MM.underworldGoddess) {
      return (this.state.turn > 1 && this.foes.some(f => isFaceUp(f) && atkOf(f) >= 3000)) ? 170 : -120;
    }
    if (c.code === MM.artemis) return -150;
    if (c.code === MM.geomathematician) return -150;
    if (c.code === MM.dagda) return -150;

    return -30;
  }

  private isEndboardBoss(c: Card): boolean {
    return c.code === MM.combinedCreation
      || c.code === MM.creationKing
      || c.code === MM.highCaesar
      || c.code === MM.utopicDraco
      || c.code === MM.dragostapelia
      || c.code === MM.spLittleKnight
      || c.code === MM.ipMasquerena
      || c.code === MM.accesscode
      || c.code === MM.guardianChimera
      || c.code === MM.zoroaFusion
      || c.code === MM.dingirsu
      || c.code === MM.doomedDragon;
  }

  private scoreIdleActivate(c: Card, loc: number, desc: number): number {
    if (loc === MZ && c.disabled) return -300;
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MM.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false, desc)) return -300;
    // 1. Millennium Engine (do BEFORE normal summon or Tatsunootoshigo? Wait: Tatsunootoshigo needs no non-Memento face-up monster!
    // So if we have Tatsunootoshigo in hand and no non-Memento monster on board, summon Tatsunootoshigo FIRST!)
    const tatsuWaiting = this.hasIn(this.hand, MM.tatsunootoshigo) && !this.hasNonMementoFaceUpMonster() && !this.mem.ownUsedEffectsTurn.has(`${MM.tatsunootoshigo}:${id(MM.tatsunootoshigo, 0)}`);
    const millenniumInHand = this.hasIn(this.hand, MM.sengenjin) || this.hasIn(this.hand, MM.golem) || this.hasIn(this.hand, MM.wedjuTemple);

    if (c.code === MM.tatsunootoshigo && loc === HAND) return 320;
    if (c.code === MM.mementomictlan && loc === HAND) return millenniumInHand ? 242 : 310;
    if (c.code === MM.rota && loc === HAND) return 305;
    if (c.code === MM.oneForOne && loc === HAND) return this.hand.filter(isMonster).length >= 2 ? 295 : 180;
    if (c.code === MM.grandEntrance && loc === HAND) return 290;
    if (c.code === MM.prosperity && loc === HAND) return 285;
    if (c.code === MM.tract && loc === HAND) return 280;

    // Millennium spells/placements (place Sengenjin/Golem -> SS -> Wedju Temple -> Doomed Dragon -> Zombie Vampire!)
    if (c.code === MM.sengenjin && loc === HAND) return tatsuWaiting ? 140 : 284;
    if (c.code === MM.sengenjin && loc === SZ) return tatsuWaiting ? 135 : 282;
    if (c.code === MM.golem && loc === HAND) return tatsuWaiting ? 130 : 278;
    if (c.code === MM.golem && loc === SZ) return tatsuWaiting ? 128 : 276;
    if (c.code === MM.wedjuTemple && loc === HAND) {
      // Don't overwrite active Mementomictlan on Turn 2+ when we already have bosses on board!
      if (this.state.turn > 1 && this.hasActiveField() && this.board.some(m => this.isEndboardBoss(m))) return -40;
      return tatsuWaiting ? 125 : 274;
    }
    if (c.code === MM.wedjuTemple && loc === SZ) return tatsuWaiting ? 122 : 272;

    // Core Memento Field & GY Ignition Effects
    if (c.code === MM.creationKing && loc === GY) {
      // Banish from GY to search Mementomictlan
      return !this.hasActiveField() && !this.hasIn(this.hand, MM.mementomictlan) ? 295 : 180;
    }
    if (c.code === MM.tatsunootoshigo && loc === MZ) {
      // Pop self (Lv5) to mill up to Lv5 distinct Memento monsters (Ghattic + Shleepy / Goblin / Mace)
      return 282;
    }
    if (c.code === MM.darkBlade && loc === MZ) {
      // Pop a Memento to SS Lv3 or lower (Angwitch!) from deck
      return 275;
    }
    if (c.code === MM.angwitch && loc === MZ) {
      // Pop a Memento to SS Lv2 or lower (Ghattic/Goblin/Mace) from GY
      return 268;
    }
    if (c.code === MM.mace && loc === MZ) {
      // Pop a Memento to search any Memento card
      return 262;
    }
    if (c.code === MM.goblin && loc === MZ) {
      // Pop a Memento to send up to 2 Memento cards to GY
      return 258;
    }
    if (c.code === MM.mementoFusion && loc === GY) {
      // Banish from GY, pop 1 own monster to search Memento Spell/Trap
      // NEVER pop lone Twin Dragon if GY has no Lv6-or-lower Memento to revive (would leave empty board!)
      const hasSmallExpendable = this.board.some(m => !this.isEndboardBoss(m) && m.code !== MM.twinDragon);
      const hasTwinWithRevive = this.hasIn(this.board, MM.twinDragon)
        && this.gy.some(g => isMementoMonster(g.code) && lvOf(g) >= 1 && lvOf(g) <= 6);
      return (hasSmallExpendable || hasTwinWithRevive) ? 248 : -60;
    }
    if (c.code === MM.mementoFusion && (loc === HAND || loc === SZ)) return this.mementoFusionPayoff();
    if (c.code === MM.boneParty && (loc === HAND || loc === SZ)) {
      // Pop hand/field Memento to search/SS another Memento
      const hasMementoTarget = this.hand.some(h => isMementoMonster(h.code)) || this.ownFaceUpMementoMonsters().some(m => !this.isEndboardBoss(m));
      return hasMementoTarget ? 255 : -50;
    }
    if (c.code === MM.boneParty && loc === GY) {
      // Grant piercing to a Memento monster in Main Phase 1 if opponent has defense monster
      if (this.state.turn > 1 && this.state.phase === 0x04 && this.foes.some(isDefense) && this.ownFaceUpMementoMonsters().length > 0) {
        return 190;
      }
      return -100;
    }
    if (c.code === MM.creationKing && loc === MZ) {
      // Pop own Memento + opp cards: only use in own main phase if opponent has threats AND we have expendable Memento
      const expendable = this.ownFaceUpMementoMonsters().filter(m => !this.isEndboardBoss(m));
      if (this.hasFoeAnyCard() && expendable.length >= 1) return 220;
      if (this.foes.some(f => isFaceUp(f) && atkOf(f) >= 3000) && this.ownFaceUpMementoMonsters().length >= 1) return 180;
      return -80;
    }

    // Goblin Biker Activations
    if (c.code === MM.grandBreakout && (loc === HAND || loc === SZ)) {
      // Tribute 1 monster to SS Goblin (Memento Goblin or Dagg!) from deck
      const hasExpendable = this.board.some(m => !this.isEndboardBoss(m));
      return hasExpendable ? 238 : -80;
    }
    if (c.code === MM.dagg && loc === HAND) return 245;
    if (c.code === MM.grandEntrance && loc === GY) return 215;
    if (c.code === MM.armorTorpedo && loc === MZ) return 242; // Detach 2 draw 1!

    // Fiendsmith Activations
    if (c.code === MM.engraver && loc === HAND) return 274;
    if (c.code === MM.engraver && loc === GY) return 246;
    if (c.code === MM.requiem && loc === MZ) return 272;
    if (c.code === MM.requiem && loc === GY) return 140;
    if (c.code === MM.sequence && loc === MZ) return 260;
    if (c.code === MM.lacrimaMirror && loc === MZ) return this.scoreChainActivate(c, desc, this.utilityFrame());
    if (c.code === MM.necroquip && loc === MZ) return 235;
    if (c.code === MM.necroquip && loc === GY) return 185;

    // Millennium / Extra Activations
    if (c.code === MM.zombieVampire && loc === MZ) return 264;
    if (c.code === MM.proxyF && loc === MZ) return 232;
    if (c.code === MM.dharc && loc === MZ) return 228;
    if (c.code === MM.selene && loc === MZ) return 226;
    if (c.code === MM.accesscode && loc === MZ) return this.hasFoeAnyCard() ? 250 : -100;
    if (c.code === MM.dragostapelia && loc === MZ) return this.hasFoeNonDisabledMonster() ? 215 : -80;
    if (c.code === MM.zoroaFusion && loc === MZ) return 210;

    // Board Breakers & Spells
    if (c.code === MM.talent && loc === HAND) return 265;
    if (c.code === MM.superPoly && (loc === HAND || loc === SZ)) {
      return this.foes.filter(isFaceUp).length >= 2 ? 290 : -120;
    }
    if (c.code === MM.droplet && (loc === HAND || loc === SZ)) {
      // Going second: use Droplet proactively against big negates/bosses (ATK >= 2400 or Extra monster) when we have fodder
      const bossThreat = this.foes.some(f => isFaceUp(f) && !f.disabled && (atkOf(f) >= 2400 || isExtraType(f)));
      return (this.state.turn > 1 && bossThreat && this.hand.length >= 2) ? 285 : -150;
    }
    if (c.code === MM.called && (loc === HAND || loc === SZ)) {
      return this.foeGy.some(isMonster) && this.state.turn > 1 ? 65 : -120;
    }
    if (c.code === MM.goblin && loc === HAND) {
      // Discard Goblin for targeting protection only when opponent has targeting threats or in opp turn
      return -100;
    }

    // Never waste handtraps in own main phase
    if (isHandTrap(c.code)) return -300;
    return 50;
  }

  // ==================== BATTLE COMMAND ====================
  private battleCommand(): Decision {
    this.mem.lastAttacker = undefined;
    const opts = this.options();
    if (!opts.length) this.fail('empty battle options');
    const scored = ranked(opts, o => {
      if (o.label === L.attack && o.card) {
        const c = this.detail(o.card);
        if (!this.canProfitablyAttack(c)) return -200;
        // Attack with lower ATK first if clearing monsters, or Combined Creation directly
        if (this.foes.length === 0) return 200 + atkOf(c) / 100;
        return 180 + atkOf(c) / 100;
      }
      if (o.label === L.activate && o.card) {
        const c = this.detail(o.card);
        if (c.code === MM.grandBreakout && c.location === GY) return this.breakoutDetachCount() > 0 ? 250 : -100;
        if (c.code === MM.droplet && this.foes.some(f => isFaceUp(f) && atkOf(f) >= 2500)) return 140;
        return -100;
      }
      if (o.label === L.main2) return 20;
      if (o.label === L.end) return 10;
      return -50;
    });
    const best = scored[0];
    if (best.item.card) {
      this.mem.lastActivatedSource = best.item.card.code;
      this.mem.lastActivatedDesc = choiceDescription(best.item);
      this.mem.lastActivatedTurn = this.state.turn;
      if (best.item.label === L.attack) this.mem.lastAttacker = this.detail(best.item.card);
    }
    return this.emit({ value: best.item.value }, `battle: ${best.item.label} (${best.item.card?.code ?? 0})`, best.item.card?.code);
  }

  // ==================== CHAIN COMMAND ====================
  private chainCommand(): Decision {
    const opts = this.options();
    const passOpt = opts.find(o => o.label === L.pass || o.value === -1);
    const actOpts = opts.filter(o => o !== passOpt);
    if (!actOpts.length) {
      if (passOpt) return this.emit({ value: passOpt.value }, 'chain pass (no actions)');
      this.fail('no chain options');
    }

    const frame = this.utilityFrame();
    const scored = ranked(actOpts, o => {
      const c = o.card ? this.detail(o.card) : undefined;
      if (!c) return -100;
      return this.scoreChainActivate(c, choiceDescription(o), frame);
    });

    const best = scored[0];
    if (best && (best.score > 0 || !passOpt || this.p.forced)) {
      if (best.item.card) {
        this.mem.lastActivatedSource = best.item.card.code;
        this.mem.lastActivatedDesc = choiceDescription(best.item);
        this.mem.lastActivatedTurn = this.state.turn;
      }
      return this.emit({ value: best.item.value }, `chain: ${best.item.card?.code ?? 0} score=${best.score.toFixed(1)}`, best.item.card?.code);
    }
    return this.emit({ value: passOpt!.value }, `chain pass (best=${best?.item.card?.code ?? 0}:${best?.score.toFixed(1) ?? 'none'})`);
  }

  private scoreChainActivate(c: Card, desc: number, frame: UtilityFrame): number {
    if (c.location === MZ && c.disabled) return -300;
    if (c.location === SZ && this.mem.impermColumns.has(c.sequence)) return -300;
    if (c.code === MM.spLittleKnight) return this.scoreLittleKnight(c, desc);
    if (this.taxedSummon(c, false, desc)) return -300;
    const topOpp = this.activeOpponentChain();
    const oppThreat = this.topOpponentThreatScore();
    const topChain = this.mem.chain.findLast(e => !e.resolved);
    const oppActing = topOpp !== undefined;
    const directOpp = topChain !== undefined && topChain.controller === 1 && !this.mem.negatedChains.has(topChain.chainIndex);

    // 1. Always-trigger Memento / Engine Trigger Effects (on-summon / on-destroy / on-GY)
    if (c.code === MM.angwitch && desc === id(MM.angwitch, 0)) return 260;
    if (c.code === MM.darkBlade && desc === id(MM.darkBlade, 0)) {
      // Discard 1 Memento to pop opp S/T
      return (this.hasFoeSpellTrap() && this.hand.some(h => isMementoCard(h.code))) ? 190 : -40;
    }
    if (c.code === MM.ghattic) return 265; // Both GY self-SS and on-summon GY add
    if (c.code === MM.shleepy) {
      // 0: hand SS when own monster destroyed; 1: on-summon fuse; 2: on-destroy mill
      if (desc === id(MM.shleepy, 2)) return 270;
      if (desc === id(MM.shleepy, 1)) return 262;
      if (desc === id(MM.shleepy, 0)) return this.isOwnTurn() ? 255 : 185;
      return 240;
    }
    if (c.code === MM.akihiron) {
      // 0: direct attack; 1: on-destroy add; 2: GY SS when Memento destroyed
      if (desc === id(MM.akihiron, 1)) return 260;
      if (desc === id(MM.akihiron, 2)) return 252;
      if (desc === id(MM.akihiron, 0)) return this.state.turn > 1 && this.isOwnTurn() ? 210 : -40;
      return 200;
    }
    if (c.code === MM.twinDragon) return 272; // On-fusion pop+search2 / on-destroy revive
    if (c.code === MM.creationKing && desc === id(MM.creationKing, 0)) return 275; // On-fusion mill 3
    if (c.code === MM.mementomictlan) {
      // Field ② revive on destroy, ③ End Phase set Memento S/T from GY
      return 250;
    }
    if (c.code === MM.combinedCreation) {
      // ② Opp activates effect -> SS 1 Memento from hand/GY!
      return 245;
    }
    if (c.code === MM.hornedDragon) {
      // ② On-destroy pop 3 face-up cards including own Memento: only if opp has >= 2 face-up cards
      const foeFaceUp = this.foes.filter(isFaceUp).length + this.foeBackrow.filter(isFaceUp).length;
      return foeFaceUp >= 2 ? 195 : -120;
    }

    // Sub-engine mandatory/value triggers
    if (c.code === MM.dagg && c.location === MZ) return 255;
    if (c.code === MM.bigGabonga && c.location === MZ) {
      if (desc === id(MM.bigGabonga, 1)) {
        return this.foes.some(f => isFaceUp(f) && publicMonsterTargetable(this.toUtilityCard(f), frame)) ? 250 : -120;
      }
      return 250;
    }
    if (c.code === MM.doomedDragon) return this.hasFoeFaceUpMonster() ? 248 : -120;
    if (c.code === MM.dingirsu) return 246;
    if (c.code === MM.guardianChimera) return 268;
    if (c.code === MM.baphometFusion) return 245;
    if (c.code === MM.crossSheep) return 258;
    if (c.code === MM.proxyF) return 242;
    if (c.code === MM.accesscode) return 260;
    if (c.code === MM.garura && c.location === GY) return 265;
    if (c.code === MM.aggregator && c.location === GY) return this.hasFoeAnyCard() ? 215 : -80;
    if (c.code === MM.garuraAlt && c.location === GY) return this.hasFoeAnyCard() ? 215 : -80;

    // 2. Boss Negates & Interruption Effects (Opponent's turn or direct chain)
    if (c.code === MM.highCaesar) {
      if (directOpp) return 230 + oppThreat;
      return -100;
    }
    if (c.code === MM.utopicDraco) {
      if (directOpp) return 235 + oppThreat;
      return -100;
    }
    if (c.code === MM.zoroaFusion) {
      if (directOpp) return 225 + oppThreat;
      return -100;
    }
    if (c.code === MM.dragostapelia) {
      if (!this.isOwnTurn() && this.hasFoeNonDisabledMonster()) {
        if (oppActing && oppThreat >= 40) return 185 + oppThreat;
        if (this.isBattlePhase()) return 145;
      }
      return -80;
    }
    if (c.code === MM.mace && c.location === HAND) {
      // Opponent's Main Phase: discard Mace to steal 1 face-up opp monster!
      if (!this.isOwnTurn() && this.hasFoeFaceUpMonster()) {
        const bestFoe = Math.max(...this.foes.filter(isFaceUp).map(f => atkOf(f) + (isExtraType(f) ? 1000 : 0)), 0);
        if (bestFoe >= 2000 || (oppActing && oppThreat >= 50) || this.foes.filter(isFaceUp).length >= 2) {
          return 210;
        }
      }
      return -80;
    }
    if (c.code === MM.goblin && c.location === HAND) {
      // Protect Mementos from targeting only when an active opponent chain targets a valuable own Memento monster
      const targetedMemento = this.mem.chain.some(e =>
        e.controller === 1 && !e.resolved && !this.mem.negatedChains.has(e.chainIndex) &&
        Boolean(e.targets?.some(t => this.ownFaceUpMementoMonsters().some(m =>
          m.controller === t.controller && m.location === t.location && m.sequence === t.sequence &&
          (this.isEndboardBoss(m) || atkOf(m) >= 800)))));
      if (oppActing && targetedMemento) return 165;
      return -100;
    }
    if (c.code === MM.creationKing && c.location === MZ && !this.isOwnTurn()) {
      // On opponent's turn, Creation King ② is the only field quick-effect (pop own Memento + equal opponent cards!)
      if (this.hasFoeAnyCard()) {
        const expendable = this.ownFaceUpMementoMonsters().filter(m => !this.isEndboardBoss(m));
        if (expendable.length >= 1 && (oppThreat >= 35 || this.foes.length >= 1 || this.foeBackrow.length >= 2 || this.isBattlePhase() || this.isEndPhase())) {
          return 215;
        }
        // Even if only Creation King / Combined Creation is on board, pop Creation King + opponent boss/key starter when threatened!
        if (this.foes.some(f => isFaceUp(f) && (atkOf(f) >= 2400 || isExtraType(f))) || oppThreat >= 70) {
          return 185;
        }
      }
      return -120;
    }
    if (c.code === MM.grandBreakout && c.location === GY && desc === id(c.code, 1)) {
      return this.breakoutDetachCount() > 0 ? 240 : -100;
    }
    if (c.code === MM.lacrimaMirror && c.location === MZ && desc === id(c.code, 0)) return 226;
    if (c.code === MM.ipMasquerena) {
      if (!this.isOwnTurn() && this.hasIn(this.extra, MM.spLittleKnight)) {
        const expendable = this.board.filter(m => m !== c && !this.isEndboardBoss(m));
        if (expendable.length >= 1 && (oppThreat >= 45 || this.foes.length >= 1 || this.isBattlePhase())) {
          return 188;
        }
      }
      return -120;
    }

    // 3. Quick-Play Spells in Opponent's Turn (Memento Fusion / Bone Party / Super Poly / Droplet / Called)
    if (c.code === MM.mementoFusion && c.location !== GY) {
      const payoff = this.mementoFusionPayoff();
      return payoff > 0 && (this.isOwnTurn() || payoff >= 220 || this.hasFoeAnyCard()) ? payoff : -100;
    }
    if (c.code === MM.boneParty && !this.isOwnTurn()) {
      // Dodge targeting or summon Shleepy / Angwitch on opp turn (also enables GY shuffle for Memento Fusion!)
      if (oppActing && oppThreat >= 45 && this.ownFaceUpMementoMonsters().length >= 1) return 170;
      if (this.isEndPhase() && this.ownFaceUpMementoMonsters().some(m => !this.isEndboardBoss(m))) return 140;
      return -120;
    }
    if (c.code === MM.superPoly) {
      if (!this.isOwnTurn() && this.foes.filter(isFaceUp).length >= 2 && this.hand.length >= 1) {
        return 220;
      }
      return -120;
    }
    if (c.code === MM.droplet) {
      if (!this.isOwnTurn() && this.hasFoeNonDisabledMonster() && (oppThreat >= 45 || this.isBattlePhase())) {
        return 185;
      }
      // On own turn, chain Droplet to opponent's monster negation / disruption on board!
      if (this.isOwnTurn() && oppActing && this.hasFoeNonDisabledMonster() && oppThreat >= 40) {
        return 195;
      }
      return -120;
    }
    if (c.code === MM.called) {
      const uc = this.toUtilityCard(c);
      if (drawInterruptionCounterTarget(uc, frame)) return 235;
      if (calledEffectTarget(uc, frame)) return 225;
      return calledRevivalTargetInstance(uc, frame) ? 220 : -120;
    }

    if (isDrawTax(c.code) || c.code === MM.droll) {
      if (this.isEndPhase() || c.code !== MM.droll && this.state.phase === 0x100) return -180;
      if (c.code === MM.maxx) return standardHandTrapScore(this.toUtilityCard(c), frame, {
        stopDraw: () => false, protectBoard: false, preserveLightRoute: false, priorityFieldTargets: new Set(),
      }) ?? -180;
      const score = drawHandTrapScore(this.toUtilityCard(c), frame, {
        drawLocked: this.mem.drawLocked, ownDrawTaxActive: this.mem.ownDrawTax,
        opponentDrawTaxActive: this.mem.enemyDrawTaxes.size > 0, canContinueWithoutSearch: this.hasCombinedCreationOnBoard(),
      }) ?? -180;
      const pending = frame.chains.at(-1);
      if (score <= 0 || !isDrawTax(c.code) || !pending || pending.owner !== 1 || pending.resolved || pending.disabled) return score;
      const effect = sharedCounterRegistry.effects.find(entry => entry.card === pending.card &&
        (!entry.locations || entry.locations.includes(pending.location)) &&
        (entry.descriptions?.includes(pending.description ?? -1) ||
          pending.description === id(entry.card, entry.effect) || entry.descriptionZero && pending.description === 0));
      const origins = effect?.tags.filter(tag => ['deck_special', 'extra_special', 'hand_special', 'grave_special',
        'banished_special'].includes(tag));
      if (!origins?.length) return score;
      const coverage = c.code === MM.fuwalos ? ['deck_special', 'extra_special'] :
        c.code === MM.purulia ? ['hand_special'] : ['grave_special', 'banished_special'];
      return origins.every(tag => coverage.includes(tag)) ? score + 90 :
        origins.every(tag => !coverage.includes(tag)) ? -180 : score;
    }
    if (isHandTrap(c.code)) {
      const uc = this.toUtilityCard(c);
      if (c.code === MM.ash || c.code === MM.imperm || c.code === MM.nibiru) {
        const std = standardHandTrapScore(uc, frame, {
          stopDraw: () => this.hand.some(x => isMementoMonster(x.code) || x.code === MM.boneParty || x.code === MM.mementoFusion),
          protectBoard: this.hasCombinedCreationOnBoard() || this.hasIn(this.board, MM.creationKing),
          preserveLightRoute: false,
          priorityFieldTargets: new Set<number>(),
        });
        if (std !== undefined) return std;
      } else {
        const add = additionalHandTrapScore(uc, frame);
        if (add !== undefined) return add;
      }
      if (c.code === MM.ash && directOpp && oppThreat >= 40) return 170;
      return -100;
    }

    return -60;
  }

  // ==================== EFFECT_YN / YESNO / OPTION ====================
  private effectYn(): Decision {
    const code = resolvePromptCardCode(this.p);
    const desc = this.p.description ?? cardDescription(this.p.card);
    const opts = this.options();
    const yes = opts.find(o => o.value === 1) ?? opts[0];
    const no = opts.find(o => o.value === 0) ?? opts[opts.length - 1];
    if (!yes || !no) this.fail('missing yes/no options');

    if (this.p.opcode === 12 && this.p.card && this.p.card.location === MZ && this.detail(this.p.card).disabled) {
      return this.emit({ value: no.value }, `skip disabled field trigger ${code}`, code);
    }

    if (this.p.opcode === 13 && (desc === 30 || desc === 31)) {
      const attacker = this.mem.lastAttacker;
      const use = !!attacker && (desc === 31 ? !this.mem.directAttackLocked && atkOf(attacker) > 0 : this.canProfitablyAttack(attacker));
      return this.emit({ value: use ? yes.value : no.value }, 'reassess battle confirmation');
    }
    if (code === MM.spLittleKnight) {
      const card = this.p.card ?? this.board.find(m => m.code === code);
      const use = !!card && this.scoreLittleKnight(card, desc || id(code, 0)) > 0;
      return this.emit({ value: use ? yes.value : no.value }, `S:P confirmation=${use}`, code);
    }

    const genericGuard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.hasFoeFaceUpMonster(),
      hasFoeAnyCard: this.hasFoeAnyCard(),
      foeGyLength: this.foeGy.length,
    });
    if (genericGuard !== undefined) {
      return this.emit({ value: genericGuard ? yes.value : no.value }, `shared effectYn guard (${code})=${genericGuard}`, code);
    }

    // Never show Millennium Ankh (we don't run it; paying 2000 LP is the right path)
    if ((code === MM.sengenjin || code === MM.golem) && desc === id(code, 2)) {
      return this.emit({ value: no.value }, `decline confirm Ankh for ${code}`, code);
    }
    // Always accept search for Millennium Sengenjin / Golem
    if ((code === MM.sengenjin || code === MM.golem) && desc === id(code, 3)) {
      return this.emit({ value: yes.value }, `accept Millennium search for ${code}`, code);
    }
    // Always accept Memento triggers except Horned Dragon when opp has < 2 face-up cards
    if (code === MM.hornedDragon) {
      const foeFaceUp = this.foes.filter(isFaceUp).length + this.foeBackrow.filter(isFaceUp).length;
      return this.emit({ value: foeFaceUp >= 2 ? yes.value : no.value }, `horned dragon pop check foeFaceUp=${foeFaceUp}`, code);
    }
    if (code === MM.akihiron && desc === id(MM.akihiron, 0)) {
      const use = this.state.turn > 1 && this.isOwnTurn();
      return this.emit({ value: use ? yes.value : no.value }, `akihiron direct attack=${use}`, code);
    }
    if (code === MM.darkBlade && desc === id(MM.darkBlade, 0)) {
      const use = this.hasFoeSpellTrap() && this.hand.some(h => isMementoCard(h.code));
      return this.emit({ value: use ? yes.value : no.value }, `dark blade S/T pop=${use}`, code);
    }
    if (code === MM.doomedDragon) {
      const use = this.hasFoeFaceUpMonster();
      return this.emit({ value: use ? yes.value : no.value }, `doomed dragon place=${use}`, code);
    }
    if (code === MM.bigGabonga && desc === id(MM.bigGabonga, 1)) {
      // ② Attach a face-up monster on field as Xyz material: ONLY if opponent has a targetable face-up monster!
      const use = this.foes.some(f => isFaceUp(f) && publicMonsterTargetable(this.toUtilityCard(f), this.utilityFrame()));
      return this.emit({ value: use ? yes.value : no.value }, `big gabonga attach=${use}`, code);
    }
    if ([MM.shleepy, MM.ghattic, MM.twinDragon, MM.akihiron, MM.tatsunootoshigo, MM.mementomictlan, MM.crossSheep, MM.combinedCreation].includes(code as never)) {
      const triggerCard = this.p.card ??
        (code === MM.ghattic && desc === id(MM.ghattic, 1) ? this.gy.find(x => x.code === code) : undefined) ??
        (code === MM.twinDragon && desc === id(MM.twinDragon, 1) ? this.gy.find(x => x.code === code) : undefined) ??
        (code === MM.shleepy && desc === id(MM.shleepy, 0) ? this.hand.find(x => x.code === code) : undefined) ??
        this.cards.find(x => x.controller === 0 && x.code === code && [HAND, MZ, SZ, GY].includes(x.location)) ??
        { code, controller: 0, location: code === MM.mementomictlan ? SZ : code === MM.crossSheep || code === MM.combinedCreation ? MZ : desc === id(MM.shleepy, 0) || code === MM.tatsunootoshigo ? HAND : GY, sequence: 0 };
      if (this.taxedSummon(triggerCard, false, desc)) {
        return this.emit({ value: no.value }, `skip taxed trigger ${code}`, code);
      }
    }
    if (code === MM.grandBreakout && desc === id(code, 1)) {
      this.mem.breakoutDetach = this.breakoutDetachCount();
      return this.emit({ value: this.mem.breakoutDetach > 0 ? yes.value : no.value }, 'budget Goblin Biker detach', code);
    }
    if (code === MM.grandEntrance) {
      // Yes to detach Xyz material to SS goblin or add from GY
      return this.emit({ value: yes.value }, 'accept grand entrance bonus', code);
    }
    if (code === MM.combinedCreation || code === MM.twinDragon || code === MM.creationKing || code === MM.angwitch || code === MM.ghattic || code === MM.shleepy || code === MM.mementomictlan || code === MM.dagg || code === MM.bigGabonga || code === MM.crossSheep || code === MM.guardianChimera || code === MM.baphometFusion || code === MM.garura || code === MM.dingirsu) {
      return this.emit({ value: yes.value }, `accept trigger ${code}`, code);
    }
    return this.emit({ value: yes.value }, `default effectYn yes (${code})`, code);
  }

  private option(): Decision {
    const opts = this.options();
    const optVal = (o: Choice) => artworkDescription(o.descriptionId ?? (/^\d+$/.test(o.label) ? Number(o.label) : o.value));
    if (this.activeSourceCode() === MM.lacrimaMirror || opts.some(o =>
      optVal(o) === id(MM.lacrimaMirror, 1) || optVal(o) === id(MM.lacrimaMirror, 2))) {
      const equip = opts.find(o => optVal(o) === id(MM.lacrimaMirror, 1));
      const draw = opts.find(o => optVal(o) === id(MM.lacrimaMirror, 2));
      const best = this.mem.drawLocked || this.mem.ownUsedEffectsTurn.has(`${MM.prosperity}:any`) ? equip : draw ?? equip;
      if (!best) this.fail('no legal Lacrima mode');
      return this.emit({ value: best.value }, 'Lacrima equip or draw', MM.lacrimaMirror);
    }
    if (!opts.length) this.fail('empty select option');
    const src = this.activeSourceCode();

    // Bone Party: 1190 = Add to Hand, 1152 = Special Summon in Defense Position
    if (src === MM.boneParty) {
      const ssOpt = opts.find(o => o.descriptionId === 1152 || /特殊召唤|Special Summon/i.test(o.label));
      const addOpt = opts.find(o => o.descriptionId === 1190 || /手卡|Hand/i.test(o.label));
      const deckTaxed = this.isOwnTurn() && !this.mem.drawLocked &&
        (this.mem.enemyDrawTaxes.has(MM.maxx) || this.mem.enemyDrawTaxes.has(MM.fuwalos));
      if (deckTaxed && addOpt) {
        return this.emit({ value: addOpt.value }, 'bone party: add to hand under draw tax', src);
      }
      if (this.board.length < 5) {
        if (ssOpt) return this.emit({ value: ssOpt.value }, 'bone party: prefer special summon', src);
        if (opts.length >= 2) return this.emit({ value: opts[1].value }, 'bone party: prefer special summon [1]', src);
      }
      if (addOpt) return this.emit({ value: addOpt.value }, 'bone party: add to hand', src);
    }

    // Dingirsu: send 1 opp card to GY vs attach banished Machine
    if (src === MM.dingirsu) {
      const sendOpt = opts.find(o => /墓地|graveyard|send/i.test(o.label));
      if (sendOpt && this.hasFoeAnyCard()) return this.emit({ value: sendOpt.value }, 'dingirsu: send opp card', src);
    }

    // Triple Tactics Talent: draw 2 vs take control vs look at hand
    if (src === MM.talent) {
      const stealOpt = opts.find(o => /控制权|control/i.test(o.label));
      const drawOpt = opts.find(o => /抽|draw/i.test(o.label));
      if (this.state.turn > 1 && this.foes.some(f => isFaceUp(f) && atkOf(f) >= 2500) && stealOpt) {
        return this.emit({ value: stealOpt.value }, 'talent: steal boss', src);
      }
      if (drawOpt) return this.emit({ value: drawOpt.value }, 'talent: draw 2', src);
    }

    // Pot of Prosperity: banish 3 vs 6 -> prefer 6 if extra >= 10 else 3
    if (src === MM.prosperity) {
      const opt6 = opts.find(o => /6/.test(o.label));
      const opt3 = opts.find(o => /3/.test(o.label));
      if (opt6 && this.extra.length >= 10) return this.emit({ value: opt6.value }, 'prosperity: banish 6', src);
      if (opt3) return this.emit({ value: opt3.value }, 'prosperity: banish 3', src);
    }

    return this.emit({ value: opts[0].value }, `option default[0] for ${src}`, src);
  }

  // ==================== CARD SELECTION (opcodes 15, 20, 26) ====================
  private selectCards(): Decision {
    const p = this.p;
    const src = this.activeSourceCode();
    const hint = Number(p.hint ?? 0);
    const pool = (p.cards ?? []).map(c => this.detail(c));

    if (p.opcode === 26) {
      // MSG_SELECT_UNSELECT_CARD
      const selected = (p.selected ?? []).map(c => this.detail(c));
      if (p.finishable && this.shouldFinishUnselectable(src, hint, selected, pool)) {
        return this.emit({ cancel: true }, `finish unselect for ${src} (selected=${selected.length})`, src);
      }
      if (!pool.length) {
        if (p.cancelable || p.finishable) return this.emit({ cancel: true }, `finish empty unselect for ${src}`, src);
        this.fail('no selectable cards in opcode 26');
      }
      const isMat = this.isMaterialContext(src, pool);
      const best = ranked(pool, c => this.scoreCardSelection(c, src, hint, selected, isMat))[0];
      return this.emit({ indices: [best.index] }, `unselect pick ${best.item.code} for ${src} (score=${best.score.toFixed(1)})`, best.item.code);
    }

    if (p.opcode === 20) return this.selectTributes(pool, src, hint);
    if (!pool.length) {
      if (p.cancelable) return this.emit({ cancel: true }, `cancel empty select for ${src}`, src);
      this.fail('empty card selection pool');
    }

    const min = Math.max(0, p.min ?? 1);
    const max = Math.max(min, p.max ?? min);

    if (this.activeSourceCode() === MM.spLittleKnight && this.activeSourceDesc() === id(MM.spLittleKnight, 0) &&
      expandFieldFirstSelection(this.p, Number(this.p.hint ?? 0)) && pool.every(c => c.controller === 0) &&
      this.foeGy.some(g => publicGraveRemovalValue(g) >= 40)) {
      return this.emit({ cancel: true }, 'expand S:P selection to the opponent graveyard');
    }
    const attacker = this.mem.lastAttacker;
    if (p.opcode === 15 && attacker &&
      isBattleAttackTargetPrompt(this.isOwnTurn(), this.isBattlePhase(), this.mem.chain.length, min, max, pool)) {
      const best = ranked(pool, c => this.attackTargetValue(attacker, c))[0];
      if (best.score <= 0 && p.cancelable) return this.emit({ cancel: true }, 'cancel attack without a safe target');
      return this.emit({ indices: [best.index] }, `battle target ${best.item.code}`, best.item.code);
    }
    this.mem.lastAttacker = undefined;

    const isMat = this.isMaterialContext(src, pool);
    const scored = ranked(pool, c => this.scoreCardSelection(c, src, hint, [], isMat));

    // Decide how many to pick between min and max
    let take = min;
    const desc = this.activeSourceDesc();
    const kingMill = src === MM.creationKing && (desc === 0 || desc === id(MM.creationKing, 0));
    if (max > min) {
      if (src === MM.grandBreakout && desc === id(src, 1)) {
        take = Math.max(min, Math.min(max, this.mem.breakoutDetach || this.breakoutDetachCount()));
      } else if (src === MM.twinDragon && pool.every(c => c.location === DECK)) {
        take = Math.min(max, 2); // Always search 2 Mementos!
      } else if (src === MM.goblin && pool.every(c => c.location === DECK)) {
        take = Math.min(max, 2); // Always send 2 Mementos!
      } else if (kingMill && pool.every(c => c.location === DECK || c.location === EXTRA)) {
        take = Math.min(max, 3); // Always mill 3!
      } else if (src === MM.creationKing && pool.some(c => c.controller === 1)) {
        const goodCount = scored.filter(x => x.score > 20).length;
        take = Math.max(min, Math.min(max, goodCount));
      } else if (src === MM.droplet) {
        const threats = Math.max(1, this.foes.filter(f => isFaceUp(f) && !f.disabled && atkOf(f) >= 2000).length);
        take = Math.max(min, Math.min(max, threats));
      } else if (src === MM.guardianChimera && pool.some(c => c.controller === 1)) {
        take = Math.min(max, pool.filter(c => c.controller === 1).length);
      } else {
        const positive = scored.filter(x => x.score > 40).length;
        take = Math.max(min, Math.min(max, isMat ? min : positive));
      }
    }

    // Cancel if cancelable and all candidates are harmful
    if (p.cancelable && min === 1 && scored[0].score < -50 && !isMat && !pool.every(c => c.controller === 0 && c.location === EXTRA)) {
      return this.emit({ cancel: true }, `cancel harmful select for ${src}`, src);
    }

    // Deduplicate card names when searching/milling with Twin Dragon / Goblin / Tatsunootoshigo / Creation King
    const chosen: number[] = [];
    const seenCodes = new Set<number>();
    const needDistinct = (src === MM.twinDragon || src === MM.goblin || src === MM.tatsunootoshigo || kingMill)
      && pool.every(c => c.location === DECK || c.location === EXTRA);
    for (const entry of scored) {
      if (chosen.length >= take) break;
      if (needDistinct && seenCodes.has(entry.item.code)) continue;
      chosen.push(entry.index);
      seenCodes.add(entry.item.code);
    }
    for (const entry of scored) {
      if (chosen.length >= min) break;
      if (!chosen.includes(entry.index)) chosen.push(entry.index);
    }
    if (chosen.length === 0 && p.cancelable) {
      return this.emit({ cancel: true }, `cancel select for ${src}`, src);
    }
    return this.emit({ indices: chosen }, `select ${chosen.map(i => pool[i]?.code).join(',')} for ${src}`, pool[chosen[0]]?.code);
  }

  private selectTributes(pool: Card[], src: number, hint: number): Decision {
    const min = this.p.min ?? 1;
    const max = Math.min(this.p.max ?? pool.length, pool.length);
    const scored = pool.map(c => ({
      tribute: c.tribute ?? 1,
      value: this.scoreCardSelection(c, src, hint, [], true),
      boss: c.controller === 0 && this.isEndboardBoss(c),
    }));
    let best: { indices: number[]; bosses: number; value: number } | undefined;
    const picked: number[] = [];
    const search = (start: number, release: number, bosses: number, value: number) => {
      if (release >= min) {
        if (!best || bosses < best.bosses || (bosses === best.bosses &&
          (picked.length < best.indices.length || (picked.length === best.indices.length && value > best.value)))) {
          best = { indices: [...picked], bosses, value };
        }
        return;
      }
      if (picked.length >= max) return;
      for (let i = start; i < scored.length; i++) {
        const candidate = scored[i];
        picked.push(i);
        search(i + 1, release + candidate.tribute, bosses + Number(candidate.boss), value + candidate.value);
        picked.pop();
      }
    };
    search(0, 0, 0, 0);
    if (!best) {
      if (this.p.cancelable) return this.emit({ cancel: true }, 'cancel tribute selection');
      this.fail(`no legal tribute group with release value ${min} and at most ${max} cards`);
    }
    return this.emit({ indices: best.indices }, `select tributes with release value at least ${min}`, src);
  }

  private isMaterialContext(src: number, pool: readonly Card[]): boolean {
    return isMaterialSelectionPrompt(
      this.p.opcode,
      src,
      pool,
      new Set<number>([MM.tatsunootoshigo, MM.twinDragon, MM.combinedCreation, MM.creationKing, MM.goblin]),
      new Set<number>([MM.mementoFusion, MM.shleepy, MM.superPoly, MM.sequence, MM.proxyF]),
    );
  }

  private shouldFinishUnselectable(src: number, _hint: number, selected: Card[], remaining: Card[]): boolean {
    // 1. Tatsunootoshigo mill (total level <= destroyed monster level): keep picking good distinct Mementos until none left
    if (src === MM.tatsunootoshigo && remaining.every(c => c.location === DECK)) {
      return remaining.length === 0;
    }
    // 2. Combined Creation summon (5 distinct Mementos): engine sets cancelable=true only when valid (5 selected), finish immediately!
    if (src === MM.combinedCreation && selected.length >= 5) {
      return true;
    }
    // 3. Memento Fusion / Shleepy / Sequence / Proxy F / Super Poly fusion materials: stop as soon as engine marks cancelable (enough materials)
    if (src === MM.mementoFusion || src === MM.shleepy || src === MM.superPoly || src === MM.sequence || src === MM.proxyF) {
      if (selected.length >= 2) return true;
    }
    // 4. Creation King ② pop: via SharedPilotGuardrails paired stop
    if (src === MM.creationKing && shouldStopPairedUnselect(selected, remaining, c => this.isEndboardBoss(c))) {
      return true;
    }
    // 5. Default: if cancelable and selected >= 2 and remaining are all low-score
    if (selected.length >= 1) {
      const bestRem = Math.max(...remaining.map(c => this.scoreCardSelection(c, src, 0, selected, this.isMaterialContext(src, remaining))), -999);
      if (bestRem < 0) return true;
    }
    return false;
  }

  private scoreCardSelection(c: Card, src: number, _hint: number, selected: readonly Card[], isMaterialCtx: boolean): number {
    if (src === MM.spLittleKnight && this.activeSourceDesc() === id(src, 1)) {
      const link = this.mem.chain.findLast(e => e.controller === 1 && !e.resolved);
      const targeted = link?.targets?.some(target => c.controller === target.controller &&
        c.location === target.location && c.sequence === target.sequence);
      if (c.controller === 1) return 500 + publicFieldRemovalValue(c);
      if (targeted) return 450;
      if (c.code === src) return 400;
      return -250 - atkOf(c) / 20;
    }
    if (src === MM.called && c.controller === 1 && c.location === GY && this.mem.calledTarget) {
      const target = this.mem.calledTarget;
      return c.code === target.code && (!target.instance || c.sequence === target.instance.sequence) ? 1000 : -200;
    }
    // A. Choosing Extra Deck monster to summon (Memento Fusion, Shleepy, Super Poly, Sequence, Proxy F)
    if (c.location === EXTRA && (src === MM.mementoFusion || src === MM.shleepy || src === MM.superPoly || src === MM.sequence || src === MM.proxyF)) {
      return this.scoreExtraSummonTarget(c, src);
    }

    // B. Choosing Extra Deck cards to banish for Pot of Prosperity
    if (c.location === EXTRA && src === MM.prosperity) {
      return this.scoreProsperityBanish(c);
    }

    // C. Choosing Deck / Extra cards to mill (Creation King ①, Tatsunootoshigo ②, Goblin ②, Shleepy ③, Baphomet)
    if ((c.location === DECK || c.location === EXTRA) && (src === MM.creationKing || src === MM.tatsunootoshigo || src === MM.goblin || src === MM.shleepy || src === MM.baphometFusion)) {
      return this.scoreMillTarget(c, src, selected);
    }

    // D. Choosing Deck cards to search or Special Summon
    if (c.location === DECK) {
      return this.scoreDeckSearchOrSummon(c.code, src);
    }

    // E. Choosing GY/Banished cards to add/SS/set (Ghattic, Angwitch②, Akihiron②, Mementomictlan, Twin Dragon③, Combined Creation②, Cross-Sheep, Selene)
    if (c.controller === 0 && (c.location === GY || c.location === BANISHED) && !isMaterialCtx && src !== MM.combinedCreation) {
      return this.scoreOwnGyRecovery(c, src);
    }

    // F. Combined Creation: picking 5 distinct Mementos from Hand/GY to shuffle back
    if (src === MM.combinedCreation && (c.location === GY || c.location === HAND)) {
      if (this.activeSourceDesc() === id(src, 1)) {
        if (c.code === MM.akihiron && this.isOwnTurn() && this.foes.length > 0 &&
          !this.mem.directAttackLocked && this.state.lp[1] <= 5000) return 310;
        return this.scoreOwnGyRecovery(c, src);
      }
      // Strongly prefer shuffling from GY over Hand!
      let s = c.location === GY ? 180 : 30;
      if (c.code === MM.mace || c.code === MM.goblin) s -= (c.location === HAND ? 60 : 0);
      if (this.countIn(this.gy, c.code) >= 2) s += 30;
      if (c.location === GY && [MM.ghattic, MM.twinDragon, MM.creationKing].some(code => code === c.code) &&
        this.countIn(this.gy, c.code) === 1) s -= 55;
      if (c.code === MM.ghattic || c.code === MM.akihiron) s += 10;
      return s;
    }

    // G. Choosing opponent cards (removal / steal / negate / Called by the Grave)
    if (c.controller === 1) {
      if (c.location === GY) {
        return publicGraveRemovalValue(c as unknown as PublicCard) + 60;
      }
      if (c.location === MZ || c.location === SZ) {
        let s = publicFieldRemovalValue(c as unknown as PublicCard) + 100;
        if (src === MM.mace || src === MM.talent) s += atkOf(c) / 20;
        if (src === MM.dragostapelia && c.disabled) s -= 150;
        return s;
      }
      return 80;
    }

    // H. Choosing own card to DESTROY (Tatsunootoshigo, Dark Blade, Angwitch, Mace, Goblin, Bone Party, Twin Dragon, Creation King, Memento Fusion②)
    if (c.controller === 0 && (src === MM.tatsunootoshigo || src === MM.darkBlade || src === MM.angwitch || src === MM.mace || src === MM.goblin || src === MM.boneParty || src === MM.twinDragon || src === MM.creationKing || src === MM.mementoFusion) && !isMaterialCtx) {
      return this.scoreOwnDestroyTarget(c, src);
    }

    // I. Choosing Fusion / Link / Xyz / Tribute / Discard materials
    if (isMaterialCtx) {
      return this.scoreMaterial(c, src, selected);
    }

    // J. Default own hand/board discard/cost (Super Poly, Droplet, One for One, Dark Blade①, Wedju Temple)
    if (c.controller === 0 && (c.location === HAND || c.location === MZ || c.location === SZ)) {
      return this.scoreCostCard(c, src);
    }

    return 10;
  }

  private guardianChimeraMix(requireMemento = true): { legal: boolean; bossFree: boolean } {
    const handMats = this.hand.filter(c => isMonster(c) || isMementoMonster(c.code));
    const fieldMats = this.board.filter(c => isFaceUp(c) && (isMonster(c) || isMementoMonster(c.code)));
    const pool = [...handMats, ...fieldMats];
    let legal = false;
    let bossFree = false;
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        if (pool[i].code === pool[j].code) continue;
        for (let k = j + 1; k < pool.length; k++) {
          const a = pool[i], b = pool[j], c = pool[k];
          if (c.code === a.code || c.code === b.code) continue;
          const triple = [a, b, c];
          if (!triple.some(x => x.location === HAND) || !triple.some(x => x.location === MZ)) continue;
          if (requireMemento && !triple.some(x => isMementoMonster(x.code))) continue;
          legal = true;
          if (!triple.some(x => x.location === MZ && this.isEndboardBoss(x))) bossFree = true;
        }
      }
    }
    return { legal, bossFree };
  }

  private mementoFusionPayoff(): number {
    const canUseGrave = this.mem.destroyedOwnMonsterTurn === this.state.turn;
    const pool = [...this.hand, ...this.board.filter(isFaceUp), ...(canUseGrave ? this.gy : [])];
    const materials = pool.filter(c => isMonster(c) || isMementoMonster(c.code));
    const extra = (code: number) => this.hasIn(this.extra, code) || this.deck.extra.includes(code) && !this.extra.length;
    let best = -80;
    for (const [index, a] of materials.entries()) for (const b of materials.slice(index + 1)) {
      if (!isMementoMonster(a.code) && !isMementoMonster(b.code)) continue;
      const bosses = [a, b].filter(c => c.location === MZ && this.isEndboardBoss(c)).length;
      const mementos = isMementoMonster(a.code) && isMementoMonster(b.code);
      const drago = extra(MM.dragostapelia) && (isFusion(a) && ((b.attribute ?? 0) & 0x20) !== 0 ||
        isFusion(b) && ((a.attribute ?? 0) & 0x20) !== 0);
      if (mementos && extra(MM.twinDragon)) best = Math.max(best, 235 - bosses * 95);
      if (mementos && extra(MM.creationKing)) {
        const third = materials.filter(c => c !== a && c !== b && isMementoMonster(c.code))
          .sort((x, y) => Number(x.location === MZ && this.isEndboardBoss(x)) - Number(y.location === MZ && this.isEndboardBoss(y)))[0];
        if (third) best = Math.max(best, 252 - (bosses + Number(third.location === MZ && this.isEndboardBoss(third))) * 90);
      }
      if (drago) best = Math.max(best, (this.hasFoeNonDisabledMonster() ? 265 : 195) - bosses * 75);
    }
    if (extra(MM.guardianChimera) && this.hasFoeAnyCard()) {
      const chimera = this.guardianChimeraMix(true);
      if (chimera.bossFree) best = Math.max(best, 270);
    }
    return best;
  }

  private scoreExtraSummonTarget(c: Card, src: number): number {
    if (src === MM.superPoly) {
      if (c.code === MM.garura) return 260;
      if (c.code === MM.mudragon) return 250;
      if (c.code === MM.dragostapelia) return 245;
      return 200;
    }
    if (src === MM.sequence) {
      if (c.code === MM.desirae) return 275;
      if (c.code === MM.necroquip || c.code === MM.lacrimaMirror) return -200;
      return 180;
    }
    // Memento Fusion / Shleepy / Proxy F
    const chimeraReady = this.hand.length === 0
      ? this.board.some(m => isFaceUp(m) && !this.isEndboardBoss(m))
      : this.guardianChimeraMix(src === MM.mementoFusion || src === MM.shleepy).bossFree;
    if (!this.isOwnTurn()) {
      if (c.code === MM.guardianChimera && this.hasFoeAnyCard()) return chimeraReady ? 300 : -100;
      if (c.code === MM.creationKing) return 285;
      if (c.code === MM.dragostapelia && this.hasFoeNonDisabledMonster()) return 270;
      if (c.code === MM.twinDragon) return 240;
    }
    // Own turn: Twin Dragon first (if not summoned this turn) -> Creation King -> Dragostapelia -> Guardian Chimera
    if (c.code === MM.twinDragon) {
      return this.mem.twinDragonSummonedTurn !== this.state.turn ? 310 : 170;
    }
    if (c.code === MM.creationKing) {
      return this.mem.creationKingSummonedTurn !== this.state.turn ? 295 : 220;
    }
    if (c.code === MM.dragostapelia) return 245;
    if (c.code === MM.guardianChimera) return (this.hasFoeAnyCard() && chimeraReady) ? 260 : -80;
    if (c.code === MM.baphometFusion) return 230;
    if (c.code === MM.zoroaFusion) return 215;
    return 150;
  }

  private scoreProsperityBanish(c: Card): number {
    // Higher score = MORE willing to banish
    if (c.code === MM.creationKing) return this.countIn(this.extra, MM.creationKing) >= 2 ? 40 : -200;
    if (c.code === MM.twinDragon) return -250;
    if (c.code === MM.spLittleKnight) return -180;
    if (c.code === MM.bigGabonga) return -150;
    if (c.code === MM.utopicDraco || c.code === MM.utopicFuture) return -140;
    if (c.code === MM.dragostapelia || c.code === MM.guardianChimera) return -80;
    if (c.code === MM.bucephalus || c.code === MM.garuraAlt || c.code === MM.aggregator || c.code === MM.dagda || c.code === MM.geomathematician || c.code === MM.aeroShark) return 200;
    return 100;
  }

  private scoreMillTarget(c: Card, src: number, selected: readonly Card[]): number {
    const alreadyGy = this.hasIn(this.gy, c.code);
    const alreadySel = selected.some(s => s.code === c.code);
    if (alreadySel) return -500;

    // Creation King ①: mill 3 Memento cards from Deck/Extra!
    if (src === MM.creationKing) {
      // Top priority: mill a spare Creation King from Extra so we can banish it to search Mementomictlan!
      if (c.code === MM.creationKing && c.location === EXTRA && !this.hasActiveField() && !this.hasIn(this.hand, MM.mementomictlan) && !this.hasIn(this.gy, MM.creationKing)) {
        return 350;
      }
      if (c.code === MM.mementoFusion && !this.hasIn(this.gy, MM.mementoFusion) && !this.hasIn(this.hand, MM.mementoFusion)) {
        return 290;
      }
      if (c.code === MM.ghattic && !alreadyGy) return 310; // Ghattic SS itself when sent by Memento monster!
      if (c.code === MM.akihiron && !alreadyGy) return 275;
      if (c.code === MM.combinedCreation && !alreadyGy && !this.hasIn(this.hand, MM.combinedCreation)) return 260;
      if (c.code === MM.shleepy && !alreadyGy) return 255;
      if (c.code === MM.goblin && !alreadyGy) return 245;
      if (c.code === MM.mace && !alreadyGy) return 240;
      if (c.code === MM.angwitch && !alreadyGy) return 230;
      if (c.code === MM.darkBlade && !alreadyGy) return 225;
      if (c.code === MM.hornedDragon && !alreadyGy) return 220;
      return alreadyGy ? 40 : 180;
    }

    // Tatsunootoshigo ②: mill Memento monsters with total Lv <= 5!
    // Best combos: Ghattic (Lv2) + Shleepy (Lv3) = 5, or Ghattic (Lv2) + Goblin (Lv1) + Mace (Lv1) = 4
    // NEVER mill Lv5 Tatsunootoshigo first if Lv2 Ghattic + Lv3 Shleepy/Goblin/Mace are available!
    if (src === MM.tatsunootoshigo) {
      if (c.code === MM.ghattic && !alreadyGy) return 360;
      if (c.code === MM.shleepy && !alreadyGy) return 310;
      if (c.code === MM.goblin && !alreadyGy) return 295;
      if (c.code === MM.mace && !alreadyGy) return 290;
      if (c.code === MM.angwitch && !alreadyGy) return 230;
      if (c.code === MM.darkBlade && !alreadyGy) return 210;
      if (c.code === MM.akihiron && !alreadyGy) return 150;
      if (c.code === MM.tatsunootoshigo) return 20;
      return alreadyGy ? 10 : 120;
    }

    // Goblin ② / Shleepy ③
    if (c.code === MM.ghattic && !alreadyGy) return 320;
    if (c.code === MM.mementoFusion && !this.hasIn(this.gy, MM.mementoFusion) && !this.hasIn(this.hand, MM.mementoFusion)) return 300;
    if (c.code === MM.akihiron && !alreadyGy) return 270;
    if (c.code === MM.combinedCreation && !alreadyGy && !this.hasIn(this.hand, MM.combinedCreation)) return 260;
    if (c.code === MM.boneParty && !this.hasIn(this.gy, MM.boneParty)) return 230;
    if (c.code === MM.mementomictlan && !this.hasActiveField() && !this.hasIn(this.gy, MM.mementomictlan)) return 220;
    return alreadyGy ? 40 : 190;
  }

  private scoreDeckSearchOrSummon(code: number, src: number): number {
    // Millennium searches: if Golem was ALREADY used this turn, Sengenjin MUST search another Sengenjin
    // so we can place it in SZ -> immediately summon Snake-Eye Doomed Dragon -> Rank 8 Zombie Vampire!
    if (src === MM.sengenjin) {
      const usedGolem = this.mem.ownUsedEffectsTurn.has(`${MM.golem}:any`);
      if (usedGolem) {
        if (code === MM.sengenjin) return 320;
        if (code === MM.golem) return 100;
      }
      return code === MM.golem ? 300 : 180;
    }
    if (src === MM.golem) return code === MM.wedjuTemple ? 300 : 150;
    if (src === MM.wedjuTemple) {
      if (code === MM.sengenjin && !this.hasIn(this.board, MM.sengenjin)) return 280;
      if (code === MM.golem) return 260;
      return 150;
    }

    // Goblin Biker searches / summons
    if (src === MM.grandBreakout) {
      // Prefer Memento Goblin if we want Memento combo, or Dagg if we need R3!
      if (code === MM.goblin) return 290;
      if (code === MM.dagg) return 260;
      return 150;
    }
    if (src === MM.dagg) {
      if (code === MM.grandBreakout && !this.hasIn(this.hand, MM.grandBreakout)) return 280;
      if (code === MM.grandEntrance) return 260;
      return 150;
    }
    if (src === MM.grandEntrance || src === MM.bigGabonga) {
      if (code === MM.dagg && !this.hasIn(this.hand, MM.dagg)) return 285;
      if (code === MM.goblin) return 265;
      return 150;
    }

    // ROTA / One for One
    if (src === MM.rota) {
      if (code === MM.darkBlade && !this.hasIn(this.hand, MM.darkBlade)) return 290;
      if (code === MM.dagg) return 260;
      return 150;
    }
    if (src === MM.oneForOne) {
      if (code === MM.goblin) return 290;
      if (code === MM.mace) return 280;
      return 150;
    }

    // Memento Spell/Trap Search (Memento Fusion ② / Mace ②)
    // Prefer Memento Fusion first if we haven't fused Creation King yet (Creation King ③ can search Mementomictlan for free!)
    if (code === MM.mementoFusion) {
      if (!this.hasIn(this.hand, MM.mementoFusion) && this.mem.creationKingSummonedTurn !== this.state.turn) return 320;
      return !this.hasIn(this.hand, MM.mementoFusion) ? 305 : 140;
    }
    if (code === MM.mementomictlan) {
      return !this.hasActiveField() && !this.hasIn(this.hand, MM.mementomictlan) ? 300 : 80;
    }
    if (code === MM.boneParty) {
      return !this.hasIn(this.hand, MM.boneParty) ? 295 : 150;
    }

    // Memento Monster Search / Summon (Angwitch ①, Dark Blade ②, Bone Party ①, Twin Dragon ①, Mace ②)
    const usedTatsu = this.mem.ownUsedEffectsTurn.has(`${MM.tatsunootoshigo}:any`);
    const usedAngwitch = this.mem.ownUsedEffectsTurn.has(`${MM.angwitch}:any`);
    const usedShleepy = this.mem.ownUsedEffectsTurn.has(`${MM.shleepy}:any`);
    const usedBlade = this.mem.ownUsedEffectsTurn.has(`${MM.darkBlade}:any`);

    if (src === MM.darkBlade) {
      // SS Lv3 or lower from Deck -> Angwitch is the absolute best target!
      if (code === MM.angwitch && !usedAngwitch) return 325;
      if (code === MM.shleepy && !usedShleepy) return 280;
      if (code === MM.goblin) return 260;
      if (code === MM.mace) return 255;
      return 180;
    }
    if (code === MM.combinedCreation) {
      const distinct = this.distinctMementoMonstersInHandOrGy().size;
      if (!this.hasIn(this.hand, MM.combinedCreation) && !this.hasIn(this.gy, MM.combinedCreation) && distinct >= 3) return 335;
      return (!this.hasIn(this.hand, MM.combinedCreation) && !this.hasIn(this.gy, MM.combinedCreation)) ? 240 : 60;
    }
    if (code === MM.tatsunootoshigo) {
      if (usedTatsu) return 85;
      return !this.hasIn(this.hand, MM.tatsunootoshigo) && !this.hasNonMementoFaceUpMonster() ? 320 : 195;
    }
    if (code === MM.angwitch) {
      if (usedAngwitch) return 105;
      return !this.hasIn(this.hand, MM.angwitch) && !this.hasIn(this.board, MM.angwitch) ? 312 : 175;
    }
    if (code === MM.mace) {
      // Mace in hand with Combined Creation = opponent-turn monster steal!
      if (!this.hasIn(this.hand, MM.mace) && (this.hasCombinedCreationOnBoard() || this.hasIn(this.hand, MM.combinedCreation) || this.hasIn(this.gy, MM.combinedCreation))) return 310;
      return !this.hasIn(this.hand, MM.mace) ? 265 : 130;
    }
    if (code === MM.hornedDragon) {
      return this.distinctMementoMonstersInGy().size >= 3 && !this.hasIn(this.hand, MM.hornedDragon) ? 305 : 135;
    }
    if (code === MM.shleepy) {
      if (usedShleepy) return 115;
      return !this.hasIn(this.hand, MM.shleepy) ? 298 : 165;
    }
    if (code === MM.darkBlade) {
      if (usedBlade) return 100;
      return !this.hasIn(this.hand, MM.darkBlade) ? 285 : 155;
    }
    if (code === MM.goblin) {
      return !this.hasIn(this.hand, MM.goblin) ? 260 : 130;
    }
    if (code === MM.akihiron) return 210;
    if (code === MM.ghattic) return 200;

    // Pot of Prosperity excavated card pick
    if (src === MM.prosperity) {
      if (code === MM.angwitch || code === MM.tatsunootoshigo || code === MM.boneParty || code === MM.mementoFusion || code === MM.darkBlade) return 300;
      if (code === MM.grandBreakout || code === MM.grandEntrance || code === MM.dagg) return 270;
      if (code === MM.sengenjin || code === MM.ash || code === MM.called || code === MM.droplet) return 240;
      return 120;
    }

    return 100;
  }

  private scoreOwnGyRecovery(c: Card, src: number): number {
    // Mementomictlan ③ End Phase set from GY
    if (src === MM.mementomictlan && (isSpell(c) || isTrap(c))) {
      if (c.code === MM.mementoFusion) return 300;
      if (c.code === MM.boneParty) return 280;
      return 200;
    }
    // Ghattic ① / Akihiron ② add Memento card from GY to hand
    if (src === MM.ghattic || src === MM.akihiron) {
      if (c.code === MM.mementoFusion && !this.hasIn(this.hand, MM.mementoFusion)) return 310;
      if (c.code === MM.boneParty && !this.hasIn(this.hand, MM.boneParty)) return 295;
      if (c.code === MM.mementomictlan && !this.hasActiveField() && !this.hasIn(this.hand, MM.mementomictlan)) return 290;
      if (c.code === MM.shleepy && !this.hasIn(this.hand, MM.shleepy)) return 280;
      if (c.code === MM.mace && this.hasCombinedCreationOnBoard()) return 275;
      if (c.code === MM.combinedCreation && !this.hasIn(this.hand, MM.combinedCreation)) return 260;
      if (c.code === MM.angwitch || c.code === MM.tatsunootoshigo) return 250;
      return 180;
    }
    // Revive Memento monster (Angwitch ②, Twin Dragon ③, Combined Creation ②, Mementomictlan ②, Cross-Sheep)
    if (c.code === MM.creationKing) return 310;
    if (c.code === MM.twinDragon) return 285;
    if (c.code === MM.angwitch) return 275;
    if (c.code === MM.shleepy) return 270;
    if (c.code === MM.darkBlade) return 260;
    if (c.code === MM.ghattic) return 255;
    if (c.code === MM.mace) return 245;
    if (c.code === MM.goblin) return 240;
    if (c.code === MM.akihiron) return 230;
    if (c.code === MM.tatsunootoshigo) return 225;
    return 150 + atkOf(c) / 20;
  }

  private scoreOwnDestroyTarget(c: Card, src: number): number {
    // A spent mill effect cannot replace a live disruption.
    if (this.isEndboardBoss(c) && c.location === MZ) return -300;
    if (src === MM.tatsunootoshigo) {
      // Tatsunootoshigo mills up to destroyed monster's original Level! Pop Lv5+ (Tatsunootoshigo self or Akihiron/Twin Dragon)
      if (c.code === MM.tatsunootoshigo) return 320;
      if (c.code === MM.akihiron) return 300;
      if (c.code === MM.hornedDragon) return 290;
      if (c.code === MM.twinDragon && this.gy.some(g => isMementoMonster(g.code) && lvOf(g) <= 6)) return 305;
      return lvOf(c) * 40;
    }
    // Never destroy our endboard bosses if we have anything else!
    if (c.code === MM.combinedCreation) return -300;
    if (c.code === MM.creationKing) return src === MM.creationKing ? -150 : -220;
    if (this.isEndboardBoss(c)) return -250;

    // Best cards to pop: cards with ON-DESTROY floating effects!
    if (c.code === MM.shleepy) return 310;       // Mills a Memento card!
    if (c.code === MM.twinDragon) return 295;    // Revives Lv6 or lower Memento!
    if (c.code === MM.akihiron) return 285;      // Recovers GY/banished Memento!
    if (c.code === MM.ghattic) return 250;       // Already did its job
    if (c.code === MM.goblin) return 245;
    if (c.code === MM.mace) return 240;
    if (c.code === MM.angwitch) return 220;
    if (c.code === MM.darkBlade) return 215;
    if (c.code === MM.tatsunootoshigo) return 210;
    // If popping from hand (Bone Party / Twin Dragon), spare duplicates or Combined Creation (puts it in GY!)
    if (c.location === HAND && c.code === MM.combinedCreation) return 265;
    return 150 - atkOf(c) / 20;
  }

  private scoreMaterial(c: Card, src: number, _selected: readonly Card[]): number {
    // 1. Always prefer opponent monsters as materials (Super Poly / Underworld Goddess)
    if (c.controller === 1) return 400 + atkOf(c) / 10;

    // 2. For Memento Fusion: strongly prefer GY materials over field/hand!
    if (src === MM.mementoFusion) {
      if (c.location === GY) {
        let s = 300;
        if (this.countIn(this.gy, c.code) >= 2) s += 30;
        if (c.code === MM.combinedCreation) s -= 120; // Keep Combined Creation in GY to summon it!
        return s;
      }
      if (c.location === HAND) return 180 - (c.code === MM.combinedCreation ? 80 : 0);
      if (c.location === MZ) return this.isEndboardBoss(c) ? -200 : 140;
    }

    // 3. For Sequence GY fusion
    if (src === MM.sequence) {
      return c.location === GY ? 250 : 100;
    }

    // 4. For Link/Xyz/Tribute materials on board: never eat bosses!
    if (this.isEndboardBoss(c)) return -250;
    if (c.code === MM.requiem || c.code === MM.moonClosedHeaven) return 240;
    if (c.code === MM.ghattic || c.code === MM.goblin || c.code === MM.mace || c.code === MM.angwitch || c.code === MM.darkBlade) return 210;
    if (c.code === MM.sengenjin || c.code === MM.golem) return 200;
    if (c.code === MM.dagg || c.code === MM.bigGabonga || c.code === MM.armorTorpedo) return 195;
    return 150 - atkOf(c) / 20;
  }

  private scoreCostCard(c: Card, src: number): number {
    // Necroquip Princess ② extra normal summon: NEVER summon handtraps!
    if (src === MM.necroquip && c.location === HAND) {
      if (isHandTrap(c.code) || lvOf(c) >= 5) return -300;
      return isMementoMonster(c.code) ? 280 : 120;
    }
    // Wedju Temple: place a monster from hand to S/Z (prefer a spare monster or Memento/Millennium)
    if (src === MM.wedjuTemple && c.location === HAND) {
      if (c.code === MM.sengenjin || c.code === MM.golem) return 260;
      if (c.code === MM.combinedCreation) return -100;
      return isHandTrap(c.code) ? 80 : 180;
    }
    const bossCostGuard = guardBossCostScore(c, src, card => this.isEndboardBoss(card));
    if (bossCostGuard !== undefined) return bossCostGuard;
    if (src === MM.droplet && c.location === SZ) return 280;
    if (c.location === HAND && (c.code === MM.ghattic || c.code === MM.akihiron || c.code === MM.combinedCreation)) return 260;
    if (c.code === MM.mementoFusion && this.countIn(this.hand, MM.mementoFusion) >= 2) return 250;
    if (isMementoMonster(c.code) && this.countIn(this.hand, c.code) >= 2) return 240;
    if (c.code === MM.mementoFusion) return 190; // Still usable in GY!
    if (isHandTrap(c.code)) return 90;
    return 140;
  }

  // ==================== PLACES / POSITION / COUNTERS / SUM / ANNOUNCE ====================
  private places(): Decision {
    const count = Math.max(1, this.p.count ?? 1);
    const rankedPlaces = ranked(this.p.places ?? [], pl => {
      if (this.p.opcode === 18 && pl.controller === 0 && pl.location === SZ &&
        this.mem.impermColumns.has(pl.sequence)) return -1000;
      const opponentZone = this.p.opcode === 24 && pl.controller === 1 ? 100 : 0;
      if (pl.location === MZ && (pl.sequence === 5 || pl.sequence === 6)) return opponentZone + 30;
      if (pl.location === MZ) return opponentZone + 20 - Math.abs(pl.sequence - 2);
      if (pl.location === SZ) return opponentZone + 15 - Math.abs(pl.sequence - 2);
      return opponentZone + 10;
    });
    const distinct = new Set<string>();
    const indices = rankedPlaces.filter(({ item }) => {
      const key = `${item.controller}:${item.location}:${item.sequence}`;
      if (distinct.has(key)) return false;
      distinct.add(key);
      return true;
    }).slice(0, count).map(({ index }) => index);
    if (indices.length !== count) this.fail(`SELECT_PLACE requires ${count} distinct legal zones`);
    return this.emit({ indices }, `select ${count} legal zones`);
  }

  private position(c: Card): number {
    if (isLink(c)) return ATTACK;
    if (this.state.turn === 1 && atkOf(c) <= 1800 && defOf(c) >= atkOf(c)) return DEFENSE;
    if (c.code === MM.angwitch || c.code === MM.shleepy || c.code === MM.ghattic || c.code === MM.mace || c.code === MM.goblin) {
      return this.state.turn === 1 ? DEFENSE : ATTACK;
    }
    return atkOf(c) >= defOf(c) ? ATTACK : DEFENSE;
  }

  private counters(): Decision {
    const count = this.p.count ?? 1;
    const group = (this.p.cards ?? []).map(c => this.detail(c));
    if (!group.length) this.fail('empty counter group');
    const counts = new Array<number>(group.length).fill(0);
    let left = count;
    const order = ranked(group, c => (c.controller === 1 ? 100 : -100) + atkOf(c) / 10);
    for (const entry of order) {
      if (left <= 0) break;
      const cap = Math.max(0, entry.item.available ?? left);
      const put = Math.min(left, cap);
      counts[entry.index] = put;
      left -= put;
    }
    return this.emit({ counts }, `distribute ${count} counters`);
  }

  private selectSum(): Decision {
    const prompt = this.p;
    const native = prompt as unknown as NativePrompt;
    const score = () => 0;
    const indices = selectNativeSum(prompt, score);
    if (indices && sourceFieldSendable(native, indices))
      return this.emit({ indices }, `select sum target=${prompt.target}`);

    // The client accepts either whole column. The core solver can also mix columns.
    if (!prompt.mode && indices) {
      const columnCandidates = [0, 1].map(column => {
        const project = (card: Card) => {
          const oneCard = { cards: [card] } as unknown as NativePrompt;
          return { parameter: (sourceSelectionSum(oneCard, [0])[column] | 0x80000000) >>> 0 };
        };
        return selectNativeSum({
          ...prompt,
          cards: prompt.cards?.map(project),
          mandatory: prompt.mandatory?.map(project),
        }, score);
      }).filter((candidate): candidate is number[] => candidate !== undefined && sourceFieldSendable(native, candidate));
      const best = columnCandidates.sort((a, b) => a.length - b.length)[0];
      if (best) return this.emit({ indices: best }, `select sum target=${prompt.target}`);
    }
    this.fail(`no legal SELECT_SUM group for target ${prompt.target}`);
  }

  private announcement(): Decision {
    const candidates = this.p.announceCards ?? [];
    if (!candidates.length) return this.emit({ value: MM.ash }, 'announce default Ash');
    const pref = [MM.ash, MM.maxx, MM.imperm, MM.nibiru, MM.droll];
    for (const code of pref) {
      const hit = candidates.find(c => c.code === code);
      if (hit) return this.emit({ value: hit.code }, `announce ${hit.code}`, hit.code);
    }
    return this.emit({ value: candidates[0].code }, `announce fallback ${candidates[0].code}`, candidates[0].code);
  }

  // ==================== MAIN DISPATCH ====================
  answer(): Decision {
    const p = this.p;
    if (p.retry || (p.player !== undefined && p.player !== 0)) {
      this.fail('invalid native prompt owner or RETRY');
    }
    switch (p.opcode) {
      case 10:
        return this.battleCommand();
      case 11:
        return this.idleCommand();
      case 12:
        return this.effectYn();
      case 13:
        return this.effectYn();
      case 14:
        return this.option();
      case 15:
      case 20:
      case 26:
        return this.selectCards();
      case 16:
        return this.chainCommand();
      case 18:
      case 24:
        return this.places();
      case 19: {
        const code = p.code ?? 0;
        const c = this.cards.find(x => x.controller === 0 && x.code === code) ?? ({ code, controller: 0, location: MZ, sequence: 0 } as Card);
        const opts = this.options();
        const wanted = this.position(c);
        const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(v => opts.some(o => o.value === v));
        if (value === undefined) this.fail('no legal battle position');
        return this.emit({ value }, `choose position ${value} for ${code}`, code);
      }
      case 21:
      case 25: {
        const group = (p.cards ?? []).map(c => this.detail(c));
        if (!group.length) this.fail('empty sort group');
        const frame = this.utilityFrame();
        const order = ranked(group, c => p.opcode === 25 ? this.scoreDeckSearchOrSummon(c.code, 0) : this.scoreChainActivate(c, 0, frame)).map(x => x.index);
        return this.emit({ indices: order }, 'sort chain/cards');
      }
      case 22:
        return this.counters();
      case 23:
        return this.selectSum();
      case 132: {
        const value = this.options().find(o => o.value === 2)?.value ?? this.options()[0]?.value ?? 1;
        return this.emit({ value }, 'choose rock-paper-scissors');
      }
      case 140:
      case 141: {
        const count = p.count ?? 1;
        const opts = this.options();
        const stat = p.opcode === 140 ? raceOf : attrOf;
        const indices = ranked(opts, o =>
          this.foes.filter(c => stat(c) === o.value).length * 2
          - this.board.filter(c => stat(c) === o.value).length,
        ).slice(0, count).map(x => x.index);
        return this.emit({ indices }, 'declare race/attribute');
      }
      case 142:
        return this.announcement();
      case 143: {
        const opt = ranked(this.options(), o => this.foes.filter(c => lvOf(c) === Number(o.label)).length)[0];
        return this.emit({ value: opt?.item.value ?? 0 }, 'declare number');
      }
      default:
        this.fail(`unsupported opcode ${p.opcode}`);
    }
  }
}

export class MementoPilot {
  private readonly deck: Deck;
  private readonly memory = new Memory();

  constructor(deck: Deck) {
    this.deck = artworkDeck(deck);
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state.prompt) return null;
    const view = artworkView(state);
    this.memory.observe(view, history);
    return new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return {
      program: 'memento' as const,
      decisions: this.memory.trace.length,
      turn: this.memory.turn,
      trace: this.memory.trace.slice(-32),
    };
  }
}
