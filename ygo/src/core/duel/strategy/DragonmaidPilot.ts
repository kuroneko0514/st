import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkView } from './SharedArtwork.ts';
import {
  canSafelyAttackTarget, GENERIC_CODES, GENERIC_HANDTRAPS, guardBossCostScore,
  guardGenericEffectYn, guardHandTrapPhase, guardNormalSummon, guardTurnOneExtraSummon,
  isBattleAttackTargetPrompt, isMaterialSelectionPrompt, parseNativeMessages,
  REFLECT_DAMAGE_MONSTERS, resolvePromptCardCode, SHARED_LOC, SHARED_POS, shouldStopPairedUnselect,
  type GuardrailCard, type GuardrailPrompt, type NativeMessage,
} from './SharedPilotGuardrails.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue,
  publicGraveRemovalValue, publicOpponentFusionMaterial, publicRequiredAttack,
  type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicMonsterTargetable, publicNegationTargetValue,
  publicSelectionDetails, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget,
  DRAW_HAND_TRAPS, HAND_TRAPS, NAMED_COUNTERS, isDrawTax, graveInterruptionScore, graveInterruptionTargetValue,
  standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const DRAGONMAID_CARDS = {
  faimena: 1498449, // 星辰炮手 宝瓶魔
  requiem: 2463794, // 刻魔的镇魂棺
  albaLenatus: 3410461, // 深渊龙 白界转生龙
  flame: 5431722, // 星辰的吼炎
  ketu: 6153210, // 计都星辰
  deployment: 6498706, // 融合派兵
  druiswurm: 6637331, // 深渊之兽 德鲁伊鳞虫
  returnOfDragonLords: 6853254, // 复活之福音
  mululu: 7375867, // 星辰龙 天蝎龙
  imperm: 10045474, // 无限泡影
  garura: 11765832, // 共命之翼 迦楼罗
  stern: 12163590, // 半龙女仆·星夜龙女
  laundry: 13171876, // 半龙女仆·洗衣龙女
  book: 14087893, // 月之书
  ash: 14558127, // 灰流丽
  welcome: 14625090, // 半龙女仆的迎接
  sendOff: 15754711, // 半龙女仆的送行
  lorpar: 15848542, // 半龙女仆·天风龙女
  kitchen: 16960120, // 半龙女仆·蒸馏室龙女
  retribution: 17751597, // 烙印断罪
  lightDarkLord: 19652159, // 光与暗之龙王
  seals: 24361622, // 天球之圣刻印
  crow: 24508238, // D.D.乌鸦
  sheou: 24799107, // 半龙女仆·耀光龙女
  granguignol: 24915933, // 赫焉龙 大木偶剧场龙
  talents: 25311006, // 三战之才
  albionShrouded: 25451383, // 黑衣龙 白界龙
  lacrima: 28803166, // 红泪之魔 落泪
  littleKnight: 29301450, // S：P小夜骑士
  yummy: 30581601, // 味美喵★点心抓取猫
  rahu: 32548318, // 罗睺星辰
  chamber: 32600024, // 半龙女仆·寝室龙女
  lubellion: 32731036, // 深渊之兽 赫界龙
  arthalion: 33760966, // 星辰爪龙 巨蟹摩羯龙魔
  magnamhut: 33854624, // 深渊之兽 玛格巨龙
  regained: 34090915, // 复烙印
  brandedWhite: 34995106, // 白之烙印
  lightDragon: 35614780, // 光与升华之龙
  changeover: 40110009, // 半龙女仆的更衣
  nurse: 40398073, // 半龙女仆·育婴龙女
  starvingVenom: 41209827, // 凶饿毒融合龙
  house: 41232647, // 半龙女仆·龙女管家
  shrine: 41620959, // 龙之灵庙
  tinkhec: 42055234, // 半龙女仆·赤焰龙女
  spirit: 42097666, // 青色眼睛的精灵
  fuwalos: 42141493, // 欢聚友伴·茸茸长尾山雀
  pan: 44482554, // 星辰龙 摩羯龙
  guardragon: 47393199, // 崩界的守护龙
  superPoly: 48130397, // 超融合
  lady: 48658295, // 半龙女仆·贴身龙女
  nudyarl: 49575521, // 半龙女仆·苍河龙女
  sequence: 49867899, // 刻魔的大圣棺
  mudragon: 54757758, // 沼地的泥龙王
  tidying: 57416183, // 半龙女仆的整理
  ogre: 59438930, // 幽鬼兔
  engraver: 60764609, // 刻印群魔的刻魔锻冶师
  darkDragon: 62002838, // 暗与消灭之龙
  albaz: 68468459, // 阿不思的落胤
  goliath: 69072185, // 无形噬体·虚饰
  horn: 69932023, // 星辰的裂角
  filia: 70538272, // 妖龙之禁姬
  urgula: 70871153, // 星辰龙 狮子龙
  closedMoon: 71818935, // 闭锁天之月
  quaeritis: 72272462, // 死狱乡演员·奎里蒂斯
  khaos: 72578374, // 空隙之原星龙
  baldrake: 72656408, // 深渊之兽 巴尔德鸟龙兽
  striker: 73539069, // 主动撞针龙
  lukias: 75003700, // 星辰枪手 巨蟹魔
  ernus: 76782778, // 半龙女仆·地慈龙女
  downtime: 77515704, // 半龙女仆的休息
  hospitality: 78231355, // 半龙女仆的盛情
  gulamel: 79755671, // 星辰法宫 狮子宝瓶龙魔
  fullmetal: 80870883, // 真红眼黑重钢龙
  desirae: 82135803, // 刻魔 震怒之日
  albion: 87746184, // 烙印龙 白界龙
  darknessMetal: 88264978, // 真红眼暗钢龙
  parlor: 88453933, // 半龙女仆·客厅龙女
  maxMetalmorph: 89812483, // 金属化·强化反射装甲
  secreterion: 89851827, // 圣秘之龙骑士
  furious: 92892239, // 装弹枪管狂怒龙
  cartesia: 95515789, // 赫之圣女 卡尔特西娅
  veiler: 97268402, // 效果遮蒙者
  lurrie: 97651498, // 魔轰神 路里
  tract: 98567237, // 刻魔的咏圣
} as const;

const D = DRAGONMAID_CARDS;
const CHAIN_HOLE = 9581215;
const CALLED_BY = NAMED_COUNTERS.called;
const GHOST_MOURNER = 52038441;
// These cards are supported when a deck includes them.
const branded = {
  fusion: 44362883, // 烙印融合
  quem: 45883110, // 引导的圣女 奎姆
  lubellion: 70534340, // 神炎龙 赫界龙
  mirrorjade: 44146295, // 冰剑龙 幻冰龙
  aluber: 62962630, // 死狱乡的导化 阿鲁伯
  beast: 32756828, // 烙印之兽
} as const;

export type DragonmaidDeck = {
  main: readonly number[];
  extra: readonly number[];
  side?: readonly number[];
};

type Card = GuardrailCard & {
  attribute?: number;
  race?: number;
  status?: number;
  alias?: number;
  setcode?: string | number;
  parameter?: number;
  tribute?: number;
  available?: number;
  description?: number;
  direct?: boolean;
  forced?: boolean;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number; forced?: boolean };
type Prompt = Omit<GuardrailPrompt, 'card' | 'cards' | 'selected'> & {
  card?: Card;
  cards?: Card[];
  selected?: Card[];
  choices?: Choice[];
  places?: PublicTarget[];
  count?: number;
  hint?: string | number;
  forced?: boolean;
  announceCards?: Card[];
  filters?: number[];
  mandatory?: Card[];
  target?: number;
  mode?: number;
  timing?: readonly number[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt | null };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };

const { DECK, HAND, MZ, SZ, GY, BANISHED, EXTRA } = SHARED_LOC;
const { ATTACK, DEFENSE, FACE_UP, FACE_DOWN } = SHARED_POS;
const MONSTER = 0x1, SPELL = 0x2, FUSION = 0x40;
const DRAGON = 0x2000, FIEND = 0x8, SPELLCASTER = 0x2, LIGHT = 0x10, DARK = 0x20;
const TIMING_MAIN_END = 0x4;
const MAIN1 = 0x4, BATTLE_START = 0x8, BATTLE_END = 0x80, MAIN2 = 0x100, END = 0x200;
const HINT = {
  release: 500, discard: 501, destroy: 502, banish: 503, send: 504, bounce: 505, search: 506,
  recycle: 507, summon: 509, set: 510, fusion: 511, synchro: 512, xyz: 513, faceUp: 514,
  equip: 518, control: 520, reveal: 526, place: 527, self: 529, opponent: 530, link: 533,
  attack: 549, negate: 573, operate: 574, fieldFirst: 575,
} as const;

const small = new Set<number>([D.chamber, D.parlor, D.kitchen, D.nurse, D.laundry]);
const large = new Set<number>([D.stern, D.lorpar, D.tinkhec, D.ernus, D.nudyarl]);
const maids = new Set<number>([...small, ...large, D.lady, D.house, D.sheou]);
const maidSpells = new Set<number>([D.hospitality, D.changeover, D.tidying, D.welcome, D.sendOff, D.downtime]);
const bystials = new Set<number>([D.magnamhut, D.druiswurm, D.baldrake]);
const dracotails = new Set<number>([D.lukias, D.faimena, D.mululu, D.pan, D.urgula]);
const dracotailTraps = new Set<number>([D.flame, D.horn]);
const fiends = new Set<number>([D.engraver, D.lacrima, D.lurrie, D.closedMoon, D.requiem, D.sequence, D.desirae]);
const links = new Set<number>([D.seals, D.striker, D.spirit, D.yummy, D.closedMoon, D.requiem, D.sequence, D.littleKnight]);
const disruptions = new Set<number>([
  D.sheou, D.seals, D.desirae, D.filia, D.furious, D.fullmetal, D.goliath, D.lightDarkLord,
  D.littleKnight, D.gulamel, D.secreterion, branded.mirrorjade,
]);
const backrowDisruptions = new Set<number>([D.tidying, D.imperm, D.flame, D.horn, D.guardragon,
  D.book, CALLED_BY, D.retribution, D.maxMetalmorph, D.superPoly, branded.beast]);
const fusions = new Set<number>([
  D.lady, D.sheou, D.house, D.filia, D.furious, D.khaos, D.secreterion, D.arthalion, D.gulamel,
  D.desirae, D.albion, D.albaLenatus, D.granguignol, D.mudragon, D.garura, D.starvingVenom,
  D.lightDarkLord, D.quaeritis, branded.lubellion, branded.mirrorjade,
]);
const fusionSources = new Set<number>([
  D.changeover, D.lady, D.sequence, D.tract, D.rahu, D.mululu, D.faimena, D.ketu, D.albaz,
  D.cartesia, D.brandedWhite, D.albion, D.darkDragon, D.lightDragon, D.superPoly, branded.fusion, branded.lubellion,
]);
const nonMaterialToggles = new Set<number>([D.arthalion, D.tidying, D.littleKnight, D.guardragon, D.desirae,
  D.khaos, D.secreterion, D.furious, D.fullmetal, D.retribution]);
const nightmarePain = 65261141;
const yubel = new Set<number>([
  ...[...REFLECT_DAMAGE_MONSTERS].filter(code => code !== 80312545),
  80453041, // 于贝尔幻影
  47172959, // 于贝尔-永远之爱的守护者
]);
const mikanko = new Set<number>([6327734, 18377261, 54862960, 57566760, 75771170, 81260679]);
const yubelBattleBurn = new Set<number>([78371393, 4779091, 31764700, 47172959]);
const reflectors = new Set([
  ...yubel, ...mikanko,
]);
const knownCards = new Set<number>([CALLED_BY, ...Object.values(D), ...Object.values(branded), ...Object.values(GENERIC_CODES)]);

// Material prompts can carry only a physical reference. Use printed data for
// Dragonmaid pairs when a complete field query is unavailable.
const maidFacts = new Map<number, readonly [level: number, attribute: number, attack: number, defense: number]>([
  [D.chamber, [4, DARK, 500, 1800]], [D.stern, [9, DARK, 2800, 1800]],
  [D.parlor, [3, 0x8, 500, 1700]], [D.lorpar, [8, 0x8, 2700, 1700]],
  [D.kitchen, [3, 0x4, 500, 1700]], [D.tinkhec, [8, 0x4, 2700, 1700]],
  [D.laundry, [2, 0x2, 500, 1600]], [D.nudyarl, [7, 0x2, 2600, 1600]],
  [D.nurse, [2, 0x1, 500, 1600]], [D.ernus, [7, 0x1, 2600, 1600]],
  [D.lady, [8, DARK, 2000, 3000]], [D.house, [9, LIGHT, 3000, 2000]], [D.sheou, [10, LIGHT, 3500, 2000]],
]);
const maidPartner = new Map<number, number>([
  [D.chamber, D.stern], [D.parlor, D.lorpar], [D.kitchen, D.tinkhec], [D.nurse, D.ernus], [D.laundry, D.nudyarl],
]);
const level = (c: Card) => c.level || maidFacts.get(c.code)?.[0] || 0;
const attribute = (c: Card) => c.attribute || maidFacts.get(c.code)?.[1] || 0;
const attack = (c: Card) => c.attack ?? c.baseAttack ?? maidFacts.get(c.code)?.[2] ?? 0;
const battleDamage = (c: Card, damage: number) => damage * (c.code === D.garura && !disabled(c) ? 2 : 1);
const defense = (c: Card) => c.defense ?? maidFacts.get(c.code)?.[3] ?? 0;
const face = (c: Card) => !!((c.position ?? ATTACK) & FACE_UP);
const disabled = (c: Card) => c.disabled || !!((c.status ?? 0) & 1);
const isFusion = (c: Card) => fusions.has(c.code) || !!((c.type ?? 0) & FUSION);
const isDragon = (c: Card) => c.race ? !!(c.race & DRAGON) : maids.has(c.code) || bystials.has(c.code) ||
  [D.darknessMetal, D.goliath, D.albaz, D.albionShrouded].some(code => c.code === code);
const isLightFiend = (c: Card) => fiends.has(c.code) || !!(attribute(c) & LIGHT) && !!((c.race ?? 0) & FIEND);
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const sameSlot = (a: PublicTarget, b: PublicTarget) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const descCode = (desc: number) => Math.floor(desc / 16);
const choiceDesc = (choice: Choice) => choice.descriptionId ?? (typeof choice.card?.description === 'number' ? choice.card.description : Number(choice.label) || 0);
const effectIndex = (code: number, desc: number) => descCode(desc) === code ? desc % 16 : -1;
const rank = <T>(items: readonly T[], score: (item: T) => number) => items.map((item, index) => ({
  item, index, score: score(item),
})).sort((a, b) => b.score - a.score || a.index - b.index);
const countIsValid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

type Source = { code: number; description: number; location: number; kind: 'activate' | 'summon' };
type ObservedChain = PublicEffect & { index: number; description: number; sequence: number; activationNegated?: boolean };

class Memory {
  turn = -1;
  cursor = 0;
  chains: ObservedChain[] = [];
  resolving = 0;
  pending?: Source;
  fusionTarget = 0;
  selectedCard = 0;
  attacker?: Card;
  battle?: { attacker: PublicTarget; defender?: PublicTarget };
  readonly impermColumns = new Set<number>();
  readonly drawTaxes: number[] = [];
  drawLocked = false;
  ownDrawTax = false;
  compulsoryAttack = false;
  recentSpecialSummon?: PublicTarget & { code: number };
  used = new Set<string>();
  enemyUsed = new Set<string>();
  fusionLocked = false;
  nonFusionSummoned = false;
  dragonLocked = false;
  directLocked = false;
  decisions = 0;
  trace: { turn: number; opcode: number; reason: string; code?: number }[] = [];

  private reset() {
    this.chains = [];
    this.resolving = 0;
    this.pending = undefined;
    this.fusionTarget = 0;
    this.selectedCard = 0;
    this.attacker = undefined;
    this.battle = undefined;
    this.impermColumns.clear();
    this.drawTaxes.length = 0;
    this.drawLocked = this.ownDrawTax = false;
    this.compulsoryAttack = false;
    this.recentSpecialSummon = undefined;
    this.used.clear();
    this.enemyUsed.clear();
    this.fusionLocked = false;
    this.nonFusionSummoned = false;
    this.dragonLocked = false;
    this.directLocked = false;
  }

  observe(state: State, history: readonly NativeMessage[]) {
    if (this.turn !== state.turn || history.length < this.cursor && history.length > 0) this.reset();
    this.turn = state.turn;
    if (!history.length) return;
    let start = history.length < this.cursor ? 0 : this.cursor;
    for (let i = history.length - 1; i >= start; i--) {
      if (history[i].opcode !== 40) continue;
      this.reset();
      start = i + 1;
      break;
    }
    const batch = history.slice(start);
    this.cursor = history.length;
    for (const msg of batch) {
      // The core identifies the cost/target before the new chain link is announced.
      if (msg.opcode === 83 && msg.raw.length >= 4) {
        const owner = this.resolving ? this.chains.find(c => c.index === this.resolving) : this.chains.at(-1);
        if (!owner || this.pending && !this.resolving) continue;
        const addresses: PublicTarget[] = [];
        for (let at = 4; at + 8 <= msg.raw.length; at += 8) {
          const [controller, location, sequence] = msg.raw.slice(at, at + 6).match(/../g)!.map(x => parseInt(x, 16));
          addresses.push({ controller, location, sequence });
        }
        owner.targets = [...(owner.targets ?? []), ...addresses];
      }
      if (msg.opcode === 2 && msg.raw.slice(2, 4) === '0b' && msg.raw.length === 14) {
        const link = this.chains.find(c => c.index === this.resolving);
        if (link?.owner === 1 && link.card === D.imperm && !link.disabled && link.sequence < 5) {
          const bytes = Uint8Array.from(msg.raw.match(/../g)!, byte => parseInt(byte, 16));
          if (new DataView(bytes.buffer).getUint32(3, true) === 1 << (link.sequence + 8))
            this.impermColumns.add(4 - link.sequence);
        }
      }
      if (msg.opcode === 110 && msg.raw.length >= 18) {
        const address = (offset: number): PublicTarget => {
          const [controller, location, sequence] = msg.raw.slice(offset, offset + 6).match(/../g)!.map(x => parseInt(x, 16));
          return { controller, location, sequence };
        };
        const defender = address(10);
        this.battle = { attacker: address(2), defender: defender.location ? defender : undefined };
      }
      if (msg.opcode === 114) this.battle = undefined;
      if (msg.opcode === 110 && msg.raw.length >= 10) {
        const [controller, location, sequence] = msg.raw.slice(2, 8).match(/../g)!.map(x => parseInt(x, 16));
        const address = { controller, location, sequence };
        if (controller !== 0 || !this.attacker || !sameSlot(this.attacker, address)) {
          this.attacker = controller === 0 ? state.cards.find(c => sameSlot(c, address)) : undefined;
        }
      }
      if (msg.opcode === 60) this.recentSpecialSummon = undefined;
      for (const e of parseNativeMessages([msg])) {
        switch (e.kind) {
          case 'chaining': {
            const effect = effectIndex(e.code, e.desc);
            const key = `${e.code}:${effect}:${e.location}`;
            this.chains.push({ index: e.chainIndex, card: e.code, owner: e.controller, location: e.location,
              sequence: e.sequence, effect, key, description: e.desc });
            if (e.controller === 0) {
              this.used.add(key);
              this.pending = undefined;
              this.fusionTarget = 0;
            } else {
              this.enemyUsed.add(key);
            }
            break;
          }
          case 'chain_solving':
            this.resolving = e.chainIndex;
            this.fusionTarget = 0;
            this.selectedCard = 0;
            break;
          case 'chain_solved': {
            const link = this.chains.find(c => c.index === e.chainIndex);
            if (link) {
              link.resolved = true;
              if (!link.disabled) {
                if (isDrawTax(link.card)) {
                  if (link.owner === 1) this.drawTaxes.push(link.card);
                  else this.ownDrawTax = true;
                }
                if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
              }
              this.fusionLocked ||= link.owner === 0 && !link.activationNegated &&
                (link.card === branded.fusion || link.card === D.deployment);
              if (link.owner === 0 && !link.disabled) {
                this.fusionLocked ||= link.card === D.rahu || link.card === branded.lubellion ||
                  link.card === D.mululu && link.location === MZ && link.effect === 0;
                this.dragonLocked ||= (link.card === D.lightDragon || link.card === D.darkDragon)
                  && link.location === HAND;
                this.directLocked ||= link.card === D.littleKnight && link.effect === 0;
              }
            }
            this.resolving = 0;
            break;
          }
          case 'chain_negated': {
            const link = this.chains.find(c => c.index === e.chainIndex);
            if (link) {
              link.disabled = true;
              link.activationNegated ||= msg.opcode === 75;
            }
            break;
          }
          case 'chain_end':
            this.chains = [];
            this.resolving = 0;
            this.pending = undefined;
            this.fusionTarget = 0;
            break;
          case 'move':
            if (e.prevLocation === EXTRA && e.newLocation === MZ && e.newController === 0 && !fusions.has(e.code)) {
              this.nonFusionSummoned = true;
            }
            break;
          case 'sp_summoning':
            this.recentSpecialSummon = { code: e.code, controller: e.controller,
              location: parseInt(msg.raw.slice(12, 14), 16), sequence: parseInt(msg.raw.slice(14, 16), 16) };
            break;
          case 'new_turn':
            break;
        }
      }
    }
  }

  source(): Source | undefined {
    const link = this.chains.find(c => c.index === this.resolving);
    if (link) return { code: link.card, description: link.description, location: link.location, kind: 'activate' };
    if (this.pending) return this.pending;
    const top = this.chains.at(-1);
    return top && { code: top.card, description: top.description, location: top.location, kind: 'activate' };
  }

  record(opcode: number, reason: string, code?: number) {
    this.decisions++;
    this.trace.push({ turn: this.turn, opcode, reason, code });
    if (this.trace.length > 32) this.trace.shift();
  }
}

class Policy {
  private readonly p: Prompt;
  private readonly cards: Card[];
  private readonly hand: Card[];
  private readonly board: Card[];
  private readonly gy: Card[];
  private readonly banished: Card[];
  private readonly backrow: Card[];
  private readonly foes: Card[];
  private readonly foeBackrow: Card[];
  private readonly foeGy: Card[];
  private readonly ownTurn: boolean;
  private readonly fighting: boolean;
  private readonly frame: UtilityFrame;
  private readonly extra: readonly number[];

  constructor(private readonly state: State, private readonly physical: Prompt, private readonly memory: Memory,
    private readonly deck: DragonmaidDeck) {
    this.p = state.prompt!;
    this.cards = state.cards;
    const zone = (location: number, controller = 0) => this.cards.filter(c => c.controller === controller && c.location === location);
    this.hand = zone(HAND);
    this.board = zone(MZ);
    this.gy = zone(GY);
    this.banished = zone(BANISHED);
    this.backrow = zone(SZ);
    this.foes = zone(MZ, 1);
    this.foeBackrow = zone(SZ, 1);
    this.foeGy = zone(GY, 1);
    this.ownTurn = state.turnPlayer === 0;
    this.fighting = state.phase >= BATTLE_START && state.phase <= BATTLE_END;
    this.frame = { cards: this.cards, chains: memory.chains.filter(c => !c.resolved), used: memory.used,
      enemyUsed: memory.enemyUsed, turnPlayer: state.turnPlayer, phase: state.phase, turn: state.turn, lp: state.lp };
    const visibleExtra = zone(EXTRA);
    this.extra = visibleExtra.length ? visibleExtra.map(c => c.code) :
      deck.extra.filter((code, index) => deck.extra.slice(0, index + 1).filter(id => id === code).length >
        [...this.board, ...this.gy, ...this.banished].filter(c => c.code === code).length);
  }

  private fail(reason: string): never {
    throw new Error(`DragonmaidPilot: ${reason} (opcode=${this.p.opcode}, turn=${this.state.turn})`);
  }

  private emit(answer: Answer, reason: string, code?: number): Decision {
    this.memory.record(this.p.opcode, reason, code);
    return { answer, reason };
  }

  private detail(c: Card): Card {
    const known = publicSelectionDetails(c, this.cards);
    return { ...known, level: level(known), attribute: attribute(known), attack: attack(known), defense: defense(known) };
  }

  private choices(): Choice[] {
    const choices = this.p.choices ?? [];
    if (!choices.length || choices.some(c => !Number.isSafeInteger(c.value))
      || new Set(choices.map(c => c.value)).size !== choices.length) this.fail('invalid native choices');
    return choices;
  }

  private yesNo(yes: boolean, reason: string, code: number): Decision {
    const value = Number(yes);
    if (this.p.choices?.length && !this.choices().some(c => c.value === value)) this.fail('illegal yes/no response');
    return this.emit({ value }, reason, code);
  }

  private inDeck(code: number): boolean {
    const visible = this.cards.filter(c => c.controller === 0 && c.location === DECK && c.code);
    if (visible.length) return has(visible, code);
    return this.deck.main.filter(id => id === code).length > [...this.hand, ...this.board, ...this.gy, ...this.backrow, ...this.banished]
      .filter(c => c.code === code).length;
  }

  private active(code: number): boolean {
    return this.board.some(c => c.code === code && face(c) && !disabled(c));
  }

  private used(code: number, effect: number, location: number = MZ) {
    return this.memory.used.has(`${code}:${effect}:${location}`);
  }

  private starter(c: Card): number {
    const code = c.code;
    const spent = this.used(code, 0) ? 48 : 0;
    switch (code) {
      case D.parlor:
        return (this.extra.includes(D.lady) && this.inDeck(D.lorpar) ? 200 : 155) - spent;
      case D.chamber:
        return (this.extra.includes(D.lady) && this.inDeck(D.stern) ? 198 : 168) - spent;
      case D.kitchen:
        return (this.extra.includes(D.lady) && this.inDeck(D.tinkhec) ? 187 : 144) - spent;
      case D.nurse:
        return (this.gy.some(x => small.has(x.code) && x.code !== D.nurse) ? 205 :
          this.extra.includes(D.lady) && this.inDeck(D.ernus) ? 145 : 66) - spent;
      case D.laundry:
        return 112 - spent;
      case D.lukias:
        return (!has(this.hand, D.rahu) && !has(this.hand, D.faimena) && !has(this.hand, D.mululu) ? 181 : 151) - spent;
      case D.lacrima:
        return (this.inDeck(D.engraver) && this.extra.includes(D.sequence) ? 184 : 131) - spent;
      case branded.aluber:
        return (this.inDeck(branded.fusion) ? 207 : 147) - spent;
      case branded.quem:
        return (this.inDeck(D.albaz) ? 160 : 90) - spent;
      case D.albaz:
        return this.albazLine(this.hand.filter(x => !sameSlot(x, c)).length) ? 172 : 18;
      case D.mululu:
        return this.hand.some(x => x.code !== D.mululu && this.isMonster(x)) ? 145 : 38;
      case D.cartesia:
        return this.extra.includes(D.granguignol) && this.hand.some(x => x.code !== code && (attribute(x) & (LIGHT | DARK))) ? 159 : 40;
      default:
        return 0;
    }
  }

  private albazMaterialsReady(): boolean {
    return this.foes.filter(publicOpponentFusionMaterial).some(c =>
      this.extra.some(id =>
        id === D.albion && !!(attribute(c) & LIGHT) ||
        id === branded.lubellion && !!(attribute(c) & DARK) ||
        id === D.albaLenatus && isDragon(c) ||
        id === branded.mirrorjade && !!((c.type ?? 0) & (FUSION | 0x2000 | 0x800000 | 0x4000000))));
  }

  private albazLine(discards: number): boolean {
    return discards > 0 && this.albazMaterialsReady();
  }

  private deploymentAlbazValue(discards: number): number {
    if (this.albazLine(discards)) return 270;
    const materialFactsMissing = this.foes.some(c => publicOpponentFusionMaterial(c) && !attribute(c) && !c.race && !c.type);
    return !this.cartesiaLine() && (this.albazMaterialsReady() || materialFactsMissing) ? 210 : 145;
  }

  private cartesiaLine(): boolean {
    return this.extra.includes(D.granguignol) && [...this.hand, ...this.board].some(c =>
      c.code !== D.cartesia && this.isMonster(c) && (c.location !== MZ || face(c)) &&
      !!(attribute(c) & (LIGHT | DARK)) && this.keep(c) < 180);
  }

  private drawCost(...origins: number[]): number {
    if (this.memory.drawLocked) return 0;
    return origins.reduce((draws, loc) => draws + this.memory.drawTaxes.filter(code =>
      code === HAND_TRAPS.maxx || code === DRAW_HAND_TRAPS.purulia && loc === HAND ||
      code === DRAW_HAND_TRAPS.fuwalos && (loc === DECK || loc === EXTRA) ||
      code === DRAW_HAND_TRAPS.nyalus && (loc === GY || loc === BANISHED)).length, 0);
  }

  private taxed(score: number, value: number, ...origins: number[]): number {
    const cost = this.drawCost(...origins);
    if (!cost || score <= 0) return score;
    return value >= cost * (this.hasDisruption() ? 100 : 75) ? score - 25 * cost : -110;
  }

  private isMonster(c: Card): boolean {
    if (c.type !== undefined) return !!(c.type & MONSTER);
    return !!c.code && !maidSpells.has(c.code) && !backrowDisruptions.has(c.code) &&
      ![D.brandedWhite, D.rahu, D.ketu, D.tract, D.deployment, D.shrine, D.regained, D.talents,
        D.returnOfDragonLords, branded.fusion].some(code => code === c.code);
  }

  private contactPair(a: Card, b: Card): boolean {
    return maids.has(a.code) && maids.has(b.code) && a.location !== b.location &&
      [a.location, b.location].every(loc => loc === MZ || loc === GY) &&
      a.controller === 0 && b.controller === 0 && !!(attribute(a) & attribute(b)) && level(a) !== level(b);
  }

  private contactReady(): boolean {
    return this.extra.includes(D.lady) && this.board.some(c => this.gy.some(g => this.contactPair(c, g)));
  }

  private recruitValue(c: Card): number {
    const score = this.starter(c);
    if (small.has(c.code)) return score + (has(this.board, c.code) ? -55 : 28);
    if (c.code === D.stern) return this.gy.some(g => small.has(g.code)) ? 167 : 120;
    if (c.code === D.darknessMetal) return this.gy.some(g => isDragon(g) && g.code !== c.code) ? 196 : 110;
    if (c.code === D.goliath) {
      const standbyFusion = this.active(D.lady) && this.ladyCanFuseSafely();
      return this.ownTurn ? 0 : standbyFusion ? 70 : this.active(D.sheou) ? 110 : 187;
    }
    if (c.code === D.magnamhut || c.code === D.baldrake) return 132;
    return score || 53 + attack(c) / 100;
  }

  private sealsRecruitScore(c: Card): number {
    const value = this.recruitValue(c);
    return value - this.drawCost(c.location) * (this.hasDisruption() ? 200 : 150);
  }

  private hasDisruption(): boolean {
    return this.board.some(c => disruptions.has(c.code) && !disabled(c)) ||
      this.backrow.some(c => backrowDisruptions.has(c.code));
  }

  private keep(c: Card): number {
    if (c.location === MZ && disruptions.has(c.code) && face(c) && !disabled(c)) return 350;
    if (c.code === D.lady && c.location === MZ && !disabled(c)) return 110;
    if (c.code === D.house && c.location === MZ && !disabled(c)) return 115;
    if (c.code === D.druiswurm && c.location === MZ && this.foes.length) return 0;
    if (c.code === D.lurrie && c.location === HAND) return 0;
    if (c.code === D.stern && c.location === HAND && this.gy.some(g => small.has(g.code))) return 110;
    const duplicate = [...this.hand, ...this.board].some(o => o.code === c.code && !sameSlot(o, c));
    if (small.has(c.code)) return (c.location === MZ ? 55 : 100) - (duplicate ? 40 : 0);
    if (c.code === D.changeover || c.code === D.rahu || c.code === branded.fusion) return duplicate ? 39 : 145;
    if (c.code === D.retribution && c.location === HAND) return 15;
    if (c.code === D.tidying && c.location === HAND && !this.board.some(isDragon)) return 32;
    if (GENERIC_HANDTRAPS.has(c.code) || c.code === D.crow) return duplicate ? 40 : 98;
    return 32 + Math.max(0, attack(c)) / 100 - (duplicate ? 25 : 0);
  }

  private enemyRemoval(c: Card, mode: RemovalMode, targeted = true): number {
    if (c.controller !== 1) return -this.keep(c);
    if (c.location === GY) return publicGraveRemovalValue(c, this.frame);
    if (![MZ, SZ].some(loc => c.location === loc)) return -60;
    const score = publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.frame, mode, targeted });
    if (score <= 0) return score;
    const relief = this.ownTurn && this.compulsoryTargets().length && c.code === nightmarePain && face(c) ? 135 : 0;
    return score + relief + (face(c) && c.location === MZ ? Math.max(0, attack(c)) / 100 : 0);
  }

  private enemyEffect(): PublicEffect | undefined {
    const top = this.frame.chains.at(-1);
    return top?.owner === 1 && !top.disabled ? top : undefined;
  }

  private threat(): number {
    const effect = this.enemyEffect();
    return effect ? assessPublicEffect(effect, this.frame).priority : 0;
  }

  private goodEnemyMonster(): boolean {
    return this.foes.some(c => face(c) && !disabled(c) && publicMonsterTargetable(c, this.frame));
  }

  private negationValue(c: Card, targeted: boolean): number {
    if (c.location !== SZ) return publicNegationTargetValue(c, { ...this.frame, targeted });
    if (!face(c) || disabled(c) || targeted && !publicMonsterTargetable(c, this.frame)) return 0;
    if (this.ownTurn && c.code === nightmarePain && this.compulsoryTargets().length) return 260;
    const active = this.enemyEffect();
    if (active?.location === SZ && active.sequence === c.sequence && active.card === c.code) return 50 + this.threat();
    return publicFieldRemovalValue(c, this.memory.enemyUsed, { ...this.frame, mode: 'return', targeted });
  }

  private accessibleLarge(source: Card): Card[] {
    const targetLevel = source.code === D.nurse || source.code === D.laundry ? 7 : 8;
    return [...this.hand, ...this.gy].filter(c => source.code === D.chamber
      ? level(c) >= 7 && (large.has(c.code) || c.location === GY && maids.has(c.code) &&
        isFusion(c) && Boolean((c.status ?? 0) & 8))
      : large.has(c.code) && level(c) === targetLevel);
  }

  private tagScore(c: Card): number {
    if (small.has(c.code)) {
      const replacements = this.accessibleLarge(c);
      if (!replacements.length) return -1;
      return Math.max(...replacements.map(m => {
        const damage = this.ownTurn ? this.attackValue(m) : 0;
        return this.taxed(!this.ownTurn || this.active(D.house) ? 186 : damage > 0 ? 183 : 45,
          damage >= 1000 ? 1000 : m.code === D.house ? 110 : damage > 0 ? 80 : 35, m.location);
      }));
    }
    const targetLevel = level(c) >= 9 ? 4 : level(c) - 5;
    const targets = this.hand.filter(m => small.has(m.code) && (c.code === D.stern || level(m) === targetLevel));
    if (!targets.length) return -1;
    if (this.active(D.house) && this.foes.length) return 182;
    if (!this.ownTurn && this.board.length === 1 && this.foes.length && !targets.some(m => this.starter(m) >= 150 && !this.used(m.code, 0))) return -1;
    return this.taxed(targets.some(m => !this.used(m.code, 0)) ? 158 : this.ownTurn ? 97 : -1,
      this.active(D.house) ? 125 : this.hasDisruption() ? 45 : 75, HAND);
  }

  private compulsoryTargets(): Card[] {
    return this.foeBackrow.some(c => c.code === nightmarePain && face(c) && !disabled(c))
      ? this.foes.filter(c => face(c) && yubel.has(c.code)) : [];
  }

  private canBoostAttack(c: Card): boolean {
    return this.ownTurn && maids.has(c.code) && face(c) && has(this.hand, D.tinkhec) && !this.used(D.tinkhec, 0, HAND);
  }

  private plannedBattleTarget(attacker: Card, foe: Card): number {
    const base = this.battleTargetScore(attacker, foe);
    if (base > 0 || !this.canBoostAttack(attacker)) return base;
    const boosted = this.battleTargetScore({ ...attacker, attack: attack(attacker) + 2000 }, foe);
    const power = (foe.position ?? ATTACK) & 12 ? defense(foe) : attack(foe);
    return boosted > 0 && attack(attacker) + 2000 > power ? boosted : base;
  }

  private attackValue(c: Card): number {
    const compulsory = this.compulsoryTargets();
    const targets = compulsory.length ? compulsory : this.foes;
    const direct = !this.memory.directLocked && !compulsory.length && (!targets.length || c.direct);
    if (!this.canBoostAttack(c) && !canSafelyAttackTarget(c, targets.filter(x => !face(x) || !reflectors.has(x.code)),
      x => this.detail(x), !!direct)) return -1;
    if (direct) {
      const damage = battleDamage(c, attack(c));
      const boosted = this.canBoostAttack(c) ? damage + 2000 : damage;
      return boosted >= this.state.lp[1] ? 1000 + boosted : 180 + damage / 100;
    }
    return Math.max(-1, ...targets.map(foe => this.plannedBattleTarget(c, foe)));
  }

  private battleTargetScore(attacker: Card, foe: Card): number {
    if (face(foe) && reflectors.has(foe.code)) return -10000;
    if (face(foe) && ((foe.position ?? ATTACK) & ATTACK) && attack(attacker) === attack(foe) &&
      disruptions.has(attacker.code) && !disabled(attacker)) return -125;
    const score = publicBattleAttackValue(attacker, foe, this.frame);
    if (score <= 0) return score - Math.max(0, (foe.position ?? ATTACK) & 12 ? defense(foe) - attack(attacker) : attack(foe) - attack(attacker));
    const damage = !((foe.position ?? ATTACK) & 12) && face(foe) ? battleDamage(attacker, attack(attacker) - attack(foe)) : 0;
    return damage >= this.state.lp[1] ? 1000 + damage : score + 100;
  }

  private battleLoss(c: Card, target: Card): number {
    const atk = Math.max(0, attack(c));
    const defending = !!((target.position ?? ATTACK) & 12);
    const power = target.code ? defending ? defense(target) : attack(target) : 1850;
    let damage = Math.max(0, power - atk);
    if (face(target) && yubel.has(target.code)) {
      if (this.compulsoryTargets().length) damage += Math.max(0, atk - power);
      if (!disabled(target) && yubelBattleBurn.has(target.code) && (!defending || target.code === 47172959)) damage += atk;
    } else if (face(target) && mikanko.has(target.code) && !disabled(target)) {
      damage += Math.max(0, atk - power);
    }
    // Keep LP first. Prefer losing a spent body over a live interruption at equal damage.
    const losesBody = !defending && power >= atk || target.code === 47172959 && !disabled(target);
    return damage * 10000 + (losesBody ? this.keep(c) : 0) + atk / 10000;
  }

  private forcedAttackLoss(c: Card): number {
    const compulsory = this.compulsoryTargets();
    const targets = compulsory.length ? compulsory : this.foes;
    return targets.length ? Math.min(...targets.map(target => this.battleLoss(c, target))) : Math.max(0, attack(c));
  }

  private liveAttacker(): Card | undefined {
    const declared = this.memory.attacker;
    if (!declared) return;
    const current = this.board.find(c => sameSlot(c, declared) && c.code === declared.code && ((c.position ?? ATTACK) & ATTACK));
    return current && { ...this.detail(current), direct: declared.direct };
  }

  private battleScore(): number {
    if (this.state.turn === 1) return -1;
    const attackers = this.board.filter(c => face(c) && !!((c.position ?? ATTACK) & ATTACK));
    const tagged = this.board.filter(c => face(c) && small.has(c.code) && !this.used(c.code, 1))
      .flatMap(c => this.accessibleLarge(c));
    const damage = attackers.reduce((n, c) => n + battleDamage(c, attack(c)), 0);
    const burst = attackers.some(c => this.canBoostAttack(c) && attack(c) + 2000 >= this.state.lp[1]);
    if (!this.foes.length && !this.memory.directLocked && (damage >= this.state.lp[1] || burst)) return 1000;
    if (attackers.some(c => this.attackValue(c) > 0) || tagged.some(c => this.attackValue(c) > 0)) return 90;
    return -1;
  }

  private normalScore(c: Card): number {
    const guard = guardNormalSummon(c.code, level(c));
    return guard ?? (this.starter(c) || -20);
  }

  private linkBeforeLock(): boolean {
    return (this.choices().some(o => o.label === '特殊召唤' && o.card?.code === D.seals && this.specialScore(this.detail(o.card)) > 0)
      || this.choices().some(o => o.label === '特殊召唤' && o.card &&
        [D.requiem, D.sequence, D.closedMoon].some(code => code === o.card?.code) && this.specialScore(this.detail(o.card)) > 0));
  }

  private specialScore(c: Card): number {
    const code = c.code;
    const guard = guardTurnOneExtraSummon(code, this.state.turn);
    if (guard !== undefined) return guard;
    if (c.location === EXTRA && this.memory.fusionLocked && !isFusion(c)) return -500;
    if ((this.memory.dragonLocked || this.active(D.spirit)) && !isDragon(c)) return -500;
    const fodder = this.board.filter(c => face(c) && this.keep(c) < 150);
    switch (code) {
      case D.lady: {
        const pair = this.board.find(c => this.keep(c) < 300 && this.gy.some(g => this.contactPair(c, g)));
        const freshRecruit = [...small].some(id => this.inDeck(id) && !this.used(id, 0));
        return pair ? this.taxed(235, this.hasSheouMaterials(false) ? 180 :
          this.hasDisruption() ? 45 : freshRecruit ? 120 : 65, EXTRA, ...(freshRecruit ? [DECK] : [])) : -150;
      }
      case D.albaLenatus:
        return this.board.some(c => c.code === D.albaz || c.code === D.albionShrouded) &&
          this.foes.some(c => publicOpponentFusionMaterial(c) && isDragon(c)) ? 250 : -100;
      case D.seals: {
        const bodies = fodder.filter(isDragon);
        if (this.active(code) || bodies.length < 2) return -100;
        if (bodies.filter(c => c.code !== D.lady).length < 2 && !this.active(D.sheou) &&
          this.banished.some(c => large.has(c.code)) && !this.foes.length) return -35;
        return has(this.hand, branded.fusion) || has(this.hand, D.rahu) || has(this.hand, D.deployment)
          ? 226 : 179;
      }
      case D.striker:
        return !has(this.board, D.striker) && this.extra.includes(D.seals) && fodder.some(c => small.has(c.code))
          && !this.contactReady() && (this.hand.some(c => bystials.has(c.code)) ||
            has(this.gy, D.tidying) && this.board.length === 1 || has(this.hand, D.darknessMetal)) ? 164 : -90;
      case D.requiem:
        return this.extra.includes(D.sequence) && !has(this.board, code) && fodder.some(isLightFiend) &&
          [D.engraver, D.lacrima].some(id => this.inDeck(id) || has(this.hand, id)) && !this.used(code, 0) ? 232 : -90;
      case D.closedMoon:
        return this.extra.includes(D.requiem) && this.extra.includes(D.sequence) &&
          fodder.length >= 2 && !fodder.some(isLightFiend) && !this.contactReady() &&
          (has(this.gy, D.engraver) || has(this.hand, D.engraver) || this.inDeck(D.lacrima)) ? 172 : -105;
      case D.sequence:
        return this.extra.includes(D.desirae) && fodder.length >= 2 && fodder.some(isLightFiend) &&
          ([...this.gy, ...fodder].filter(isLightFiend).length >= 3) &&
          has([...this.gy, ...fodder], D.engraver) && !this.active(D.desirae) ? 218 : -100;
      case D.littleKnight:
        return this.active(code) || fodder.length < 2 ? -90 :
          this.foes.length || this.foeBackrow.length ? 199 : this.hasDisruption() ? -40 : 138;
      case D.lubellion:
        return !this.active(code) && fodder.some(c => isDragon(c) && (attribute(c) & DARK) && level(c) >= 6) &&
          (this.inDeck(D.regained) || this.inDeck(branded.beast)) ? 206 : -60;
      case D.darknessMetal:
        return fodder.some(isDragon) && this.gy.some(c => isDragon(c) && c.code !== code) ? 212 : -60;
      default:
        return -100;
    }
  }

  private relievesCompulsoryBattle(c: Card, effect: number): boolean {
    if (!this.ownTurn || this.state.phase !== MAIN1 && !this.fighting || !this.compulsoryTargets().length) return false;
    const fodder = this.board.some(x => isDragon(x) && this.keep(x) < 180 && !sameSlot(x, c));
    const onlyYubel = this.compulsoryTargets().length === 1;
    switch (c.code) {
      case D.flame: return this.foeBackrow.some(x => x.code === nightmarePain && this.negationValue(x, true) > 0);
      case D.desirae: return c.location === MZ && effect === 0;
      case D.tidying: return c.location === SZ && effect !== 1 && fodder;
      case D.filia:
      case D.furious: return c.location === MZ && fodder;
      case D.book: return onlyYubel;
      case D.horn: return onlyYubel && this.compulsoryTargets().some(x => (x.position ?? ATTACK) & ATTACK);
      default: return false;
    }
  }

  private redDragonBattleValue(c: Card): number {
    const battle = this.memory.battle;
    if (!battle || c.controller !== 0 || !maids.has(c.code) || !face(c)) return 0;
    const attacker = this.cards.find(x => sameSlot(x, battle.attacker));
    const defender = battle.defender && this.cards.find(x => sameSlot(x, battle.defender!));
    if (!attacker) return 0;
    if (attacker.controller === 0 && sameSlot(c, attacker)) {
      const boosted = { ...c, attack: attack(c) + 2000 };
      if (!defender) return !this.memory.directLocked && attack(c) < this.state.lp[1] &&
        attack(boosted) >= this.state.lp[1] ? 1000 : 0;
      const after = this.battleTargetScore(boosted, defender);
      const before = this.battleTargetScore(c, defender);
      return after > 0 && (before <= 0 || before < 1000 && after >= 1000) ? 300 + after : 0;
    }
    if (!defender || attacker.controller !== 1 || !sameSlot(c, defender) || !((c.position ?? ATTACK) & ATTACK)) return 0;
    return attack(attacker) >= attack(c) && attack(attacker) < attack(c) + 2000 ? 500 : 0;
  }

  private littleKnightThreat(c: Card, link: PublicEffect): number {
    const targeted = link.targets?.some(target => sameSlot(target, c));
    return targeted || publicEffectClearsBoard(link) ? 175 + this.keep(c) : 0;
  }

  private littleKnightTarget(c: Card, link: PublicEffect): number {
    if (c.controller === 0) return this.littleKnightThreat(c, link) || 80 - this.keep(c);
    return this.enemyRemoval(c, 'banish');
  }

  private calledTarget(c: Card) {
    const frame = { ...this.frame, chains: this.frame.chains.filter(link => link.owner !== 0 || link.card !== CALLED_BY) };
    const name = drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
    return name === undefined ? calledRevivalTargetInstance(c, frame) :
      this.foeGy.find(g => g.code === name && this.isMonster(g));
  }

  private activation(c: Card, desc: number): number {
    const code = c.code;
    const loc = c.location;
    if (loc === SZ && this.memory.impermColumns.has(c.sequence)) return -500;
    const effect = effectIndex(code, desc);
    const enemy = this.enemyEffect();
    const enemyField = [...this.foes, ...this.foeBackrow];
    const canNegate = enemy && !publicActivationNegationProtected(enemy, this.frame);
    const grave = [...this.gy, ...this.banished];
    const waitingOnOwnLink = this.frame.chains.at(-1)?.owner === 0;
    const guard = guardGenericEffectYn(code, desc, {
      hasFoeFaceUpMonster: this.foes.some(face), hasFoeAnyCard: !!enemyField.length, foeGyLength: this.foeGy.length,
    });
    if (guard === false && !(code === D.littleKnight && effect === 1 && enemy)) return -500;
    if (disabled(c) && loc === MZ) return -350;
    if (guard && code !== D.littleKnight) return 175;
    if (!waitingOnOwnLink && this.relievesCompulsoryBattle(c, effect)) return 272;
    if (code === GHOST_MOURNER) {
      const summon = this.memory.recentSpecialSummon;
      const recentFoe = summon?.controller === 1 ? this.foes.find(c => c.code === summon.code && sameSlot(c, summon)) : undefined;
      return additionalHandTrapScore(c, this.frame, {}, recentFoe) ?? -80;
    }
    if (GENERIC_HANDTRAPS.has(code)) {
      const drawTrap = drawHandTrapScore(c, this.frame, { drawLocked: this.memory.drawLocked, ownDrawTaxActive: this.memory.ownDrawTax,
        opponentDrawTaxActive: this.memory.drawTaxes.length > 0, canContinueWithoutSearch: this.hasDisruption() });
      if (drawTrap !== undefined && code !== D.fuwalos) return drawTrap;
      if (isDrawTax(code) && !guardHandTrapPhase(code, this.ownTurn, this.state.phase, this.state.phase === END)) return -500;
      if (code === D.fuwalos) return !this.ownTurn && !this.board.length && !this.backrow.length &&
        !waitingOnOwnLink && (this.state.phase < MAIN1 || !this.foes.length || enemy && publicEffectSpecialSummons(enemy)) ? 175 : -180;
      return standardHandTrapScore(c, this.frame, {
        stopDraw: () => this.ownTurn && !this.hasDisruption(), protectBoard: this.hasDisruption(), preserveLightRoute: false,
        priorityFieldTargets: disruptions, minimumAshThreat: 60, minimumFieldThreat: 65,
      }) ?? additionalHandTrapScore(c, this.frame) ?? -80;
    }
    if (small.has(code)) {
      if (effect === 1 || effect < 0 && this.state.phase === BATTLE_START) return this.tagScore(c);
      if (code === D.nurse) return this.gy.some(g => g.code !== code && small.has(g.code)) ? 219 : -50;
      return 220;
    }
    if (large.has(code)) {
      if (loc === MZ || effect === 1) return this.tagScore(c);
      switch (code) {
        case D.stern:
          return grave.some(g => g.code !== code && maids.has(g.code) && (!isFusion(g) || g.status === undefined || g.status & 8))
            ? 221 : -50;
        case D.ernus:
          return !waitingOnOwnLink && this.hand.some(x => small.has(x.code) && !this.used(x.code, 0)) ? 185 : -40;
        case D.nudyarl:
          return this.foeGy.some(g => this.isMonster(g) && graveInterruptionTargetValue(g, this.frame) >= 80) ? 177 : -60;
        case D.lorpar:
          // It prevents later activations. It does not negate the current chain link.
          return this.ownTurn && !waitingOnOwnLink && this.goodEnemyMonster() && this.foes.some(
            f => face(f) && this.enemyRemoval(f, 'send') >= 100) ? 153 : -45;
        case D.tinkhec:
          return this.fighting && this.board.some(m => this.redDragonBattleValue(m) > 0) ? 187 : -50;
      }
    }
    if (bystials.has(code) && loc === HAND) {
      const removal = this.foeGy.some(x => graveInterruptionTargetValue(x, this.frame) >= 110);
      if (this.taxed(200, removal ? 150 : this.hasDisruption() ? 50 : 85, HAND) <= 0) return -100;
      const best = graveInterruptionScore(c, this.frame, this.ownTurn) ?? -1;
      if (!this.ownTurn) return this.foes.length && !waitingOnOwnLink
        ? Math.max(best, this.state.phase === END && this.foeGy.some(g => this.isMonster(g) && (attribute(g) & (LIGHT | DARK))) ? 112 : -1)
        : -100;
      if (best > 0) return best + (this.extra.includes(D.seals) && this.board.some(isDragon) ? 56 : 30);
      const spare = this.gy.some(g => this.isMonster(g) && (attribute(g) & (LIGHT | DARK)) && this.banishOwnValue(g) > 0);
      return spare && (this.hasSheouMaterials(false) || this.inDeck(D.regained) || this.extra.includes(D.seals) ||
        code === D.magnamhut || this.state.turn > 1) ? 181 : -80;
    }
    if (dracotails.has(code)) {
      if (loc === GY && effect === this.dracotailMaterialEffect(code)) return 233;
      if (loc === GY && code === D.urgula && effect === 1)
        return this.gy.some(x => x.code === D.faimena || x.code === D.lukias) ? 222 : -80;
      if (code === D.lukias) return 225;
      if (code === D.faimena || code === D.mululu) {
        if (code === D.mululu && this.ownTurn && this.memory.nonFusionSummoned) return -200;
        if (waitingOnOwnLink) return -80;
        const pressure = this.foes.some(x => this.arthalionTarget(x) >= 75);
        if (!this.ownTurn) {
          const openBackrow = this.backrow.filter(x => x.sequence < 5).length < 5;
          const spentMaterial = this.board.some(x => dracotails.has(x.code) && this.keep(x) < 150 && face(x));
          const handMaterials = this.hand.filter(x => !sameSlot(x, c) && this.isMonster(x));
          const recipe = handMaterials.length > 0 && (spentMaterial ||
            handMaterials.length > 1 && handMaterials.some(x => dracotails.has(x.code)));
          const canSet = [D.flame, D.horn].some(id => this.inDeck(id) && !has(this.backrow, id));
          const followup = this.hand.some(x => [D.rahu, D.ketu, D.mululu, D.lukias].some(id => id === x.code));
          const closingMain = this.p.timing?.some(timing => timing & TIMING_MAIN_END) ?? this.state.phase === MAIN2;
          const lateSetup = code === D.faimena && !enemy && closingMain && !this.active(D.gulamel) &&
            this.extra.includes(D.gulamel) && openBackrow && canSet && recipe && (spentMaterial || followup);
          return pressure || enemy && publicEffectClearsBoard(enemy) || lateSetup ? this.taxed(220, 125, EXTRA) : -65;
        }
        if (pressure && !this.used(D.arthalion, 0) && this.extra.includes(D.arthalion)) return this.taxed(218, 190, EXTRA);
        if (code === D.faimena && this.active(D.gulamel) && this.hand.filter(x => x.code === D.faimena).length <= 1) return -75;
        return this.taxed(this.active(D.gulamel) && this.gy.some(x => this.arthalionTarget(x) >= 130) ? 204 : 172,
          !this.hasDisruption() && this.extra.includes(D.gulamel) ? 145 : 55, EXTRA);
      }
      return 170;
    }
    switch (code) {
      case D.sheou:
        if (effect === 0 || effect < 0 && this.state.phase === 0x2 && !enemy) return 227;
        if (!canNegate) return -80;
        return (this.threat() >= 78 || publicEffectClearsBoard(enemy) || publicEffectClearsBackrow(enemy)) &&
          (this.extra.includes(D.house) || this.threat() >= 108) ? 251 : -90;
      case D.house:
        return effect === 1 ? this.goodEnemyMonster() || this.foes.some(f => publicMonsterTargetable(f, this.frame)) ? 224 : -100 : 221;
      case D.lady:
        if (effect !== 1) return this.taxed(230, this.hasDisruption() ? 35 : 80, DECK);
        return this.ladyCanFuseSafely() ? this.taxed(227, this.active(D.sheou) ? 50 : 165, EXTRA) : -120;
      case D.seals:
        if (loc !== MZ || effect === 1) {
          const hand = this.hand.filter(x => isDragon(x) && x.code !== D.fullmetal);
          const deck = this.deck.main.filter(id => this.inDeck(id)).map(id => ({ ...c, code: id, location: DECK, race: undefined }));
          const dragons = deck.filter(isDragon);
          const best = Math.max(-110, ...[...hand, ...dragons].map(target =>
            this.taxed(229, this.hasDisruption() ? 55 : 120, target.location)));
          // The Deck can contain generic Dragons without visible metadata. The native mandatory
          // trigger still resolves and supplies its exact candidates.
          return dragons.length || hand.length ? best : this.taxed(229, this.hasDisruption() ? 55 : 120, DECK);
        }
        if (this.ownTurn || waitingOnOwnLink) return -95;
        return enemyField.some(c => face(c) && this.enemyRemoval(c, 'return', false) >= 80) ||
          this.state.phase === END && enemyField.some(face) || this.fighting && this.foes.some(face) ? 213 : -80;
      case D.hospitality: {
        const targets = [...this.hand, ...this.gy].filter(x => maids.has(x.code) &&
          (!isFusion(x) || x.location === GY && !!((x.status ?? 0) & 8)));
        const score = this.hand.some(x => small.has(x.code) && !this.used(x.code, 0)) && this.board.length === 0 ||
          this.gy.some(g => small.has(g.code)) ? 211 : 166;
        return Math.max(-110, ...targets.map(x => this.taxed(score, x.code === D.sheou ? 180 :
          this.hasDisruption() ? 50 : small.has(x.code) ? 100 : 75, x.location)));
      }
      case D.tidying:
        if (loc === GY || effect === 1) {
          if (waitingOnOwnLink) return -55;
          const score = this.ownTurn ? 211 : this.state.phase === END || this.board.length === 0 || !!enemy ? 174 : -65;
          return Math.max(-110, ...[...this.hand, ...this.gy].filter(x => maids.has(x.code))
            .map(x => this.taxed(score, this.hasDisruption() ? 35 : 85, x.location)));
        }
        if (!enemyField.length && !this.foeGy.length || !this.board.some(x => isDragon(x) && this.keep(x) < 300)) return -145;
        if (waitingOnOwnLink) return -65;
        return this.active(D.house) && this.foes.length || enemyField.some(x => this.enemyRemoval(x, 'return') >= 85)
          || this.foeGy.some(x => graveInterruptionTargetValue(x, this.frame) >= 100) ? 206 : -65;
      case D.changeover:
        if (loc === GY || effect === 1) {
          if (has(this.hand, D.changeover)) return -50;
          const safe = this.board.some(m => maids.has(m.code) && this.keep(m) < 150 && m.code !== D.house && m.code !== D.lady);
          return safe && (this.hasSheouMaterials(true) || this.board.length >= 2 && this.ownTurn ||
            this.active(D.house) && this.foes.length || this.canResummonMaid()) ? 187 : -70;
        }
        if (this.hasSheouMaterials(false) && !this.active(D.sheou))
          return this.taxed(215, this.hasDisruption() ? 85 : 165, EXTRA);
        return this.hasDisruption() && !this.foes.length ? -70 : this.taxed(164, this.hasDisruption() ? 55 : 110, EXTRA);
      case D.shrine:
        if (this.contactReady()) return 127;
        return this.board.some(m => small.has(m.code) && this.inDeck(maidPartner.get(m.code) ?? 0)) ||
          this.hand.some(m => small.has(m.code) && this.inDeck(maidPartner.get(m.code) ?? 0)) ||
          has(this.hand, D.hospitality) || has(this.hand, D.stern) ? 207 : 159;
      case D.returnOfDragonLords:
        return loc === GY ? 213 : 187;
      case D.welcome:
        return effect >= 0 ? 205 : this.board.length >= 2 ? 132 : -15;
      case D.sendOff:
        return !waitingOnOwnLink && (enemy && publicEffectClearsBoard(enemy) || this.ownTurn && this.board.some(m =>
          small.has(m.code) && this.used(m.code, 0) && this.hand.some(h => h.code !== m.code && small.has(h.code) && !this.used(h.code, 0))))
          ? 178 : -35;
      case D.downtime:
        if (effect === 1 && !this.foeBackrow.length) return -100;
        return (this.active(D.house) && this.foes.length || effect === 1 && this.foeBackrow.length || this.state.phase === END) &&
          this.board.some(c => maids.has(c.code) && this.keep(c) < 200) && !waitingOnOwnLink ? 168 : -35;
      case D.darknessMetal:
        return loc === HAND ? this.specialScore(c) : 216;
      case D.magnamhut:
        return 226;
      case D.druiswurm:
        return this.foes.length ? 220 : -25;
      case D.baldrake:
        return !this.ownTurn && !waitingOnOwnLink && this.goodEnemyMonster() &&
          this.board.some(x => !sameSlot(c, x) && this.keep(x) < 150 && (attribute(x) & (LIGHT | DARK))) ? 222 : -100;
      case D.lubellion:
        return loc === HAND ? 204 : loc === MZ ? 230 : 202;
      case D.regained:
        return effect >= 0 || this.gy.some(c => bystials.has(c.code)) || this.hand.some(c => bystials.has(c.code)) ? 203 : 104;
      case branded.beast:
        return this.state.phase === END && loc === SZ && has(this.gy, D.regained) ? 195 :
          enemyField.length && this.board.some(c => isDragon(c) && this.keep(c) < 180) && !waitingOnOwnLink ? 192 : -90;
      case CALLED_BY:
        return this.calledTarget(c) ? 250 : -120;
      case D.crow:
        return waitingOnOwnLink ? -70 : graveInterruptionScore(c, this.frame) ?? -1;
      case D.engraver:
        if (loc === GY) return this.gy.some(g => g.code !== code && isLightFiend(g)) ? 221 : -80;
        if (loc === MZ) return this.goodEnemyMonster() && this.backrow.some(x => fiends.has(x.code)) ? 225 : -75;
        return this.inDeck(D.tract) ? 225 : -65;
      case D.lacrima:
        return loc === GY ? !this.ownTurn && (this.state.phase === END || !this.board.length) ? 188 : -40 : 226;
      case D.lurrie:
        return 226;
      case D.tract:
        if (loc === GY) return this.extra.includes(D.desirae) && !this.active(D.desirae) ? 200 : -65;
        return 226;
      case D.requiem:
        if (effect === 1) return this.active(D.desirae) && !has(this.backrow, code) ? 231 : -90;
        return 232;
      case D.sequence:
        if (effect === 1) return this.active(D.desirae) && !has(this.backrow, code) ? 233 : -90;
        return !this.active(D.desirae) ? this.taxed(232, this.hasDisruption() ? 75 : 165, EXTRA) : -90;
      case D.desirae:
        if (loc === GY || effect === 1) return enemyField.length ? 215 : -60;
        return !waitingOnOwnLink && enemyField.some(c =>
          this.negationValue(c, false) >= (this.threat() >= 72 ? 65 : this.ownTurn ? 100 : Infinity)) ? 232 : -100;
      case D.rahu:
        return this.linkBeforeLock() ? 147 : this.active(D.gulamel) ? 235 : 210;
      case D.ketu:
        return this.active(D.gulamel) ? 240 : 214;
      case D.horn:
        return this.foes.some(c => ((c.position ?? ATTACK) & ATTACK) && this.enemyRemoval(c, 'return') >= 75) &&
          !waitingOnOwnLink ? 204 : -85;
      case D.flame:
        return !waitingOnOwnLink && this.foeBackrow.some(target =>
          !!((target.type ?? 0) & SPELL) && this.negationValue(target, true) >=
            (enemy?.location === SZ && enemy.card === target.code && enemy.sequence === target.sequence ? 110 : 90)) ? 218 : -90;
      case D.arthalion:
        return loc === GY || [...this.foes, ...this.foeGy, ...this.gy].some(target => this.arthalionTarget(target) > 0) ? 231 : -65;
      case D.gulamel:
        return loc === GY || enemyField.some(c => this.enemyRemoval(c, 'destroy') > 0) ? 222 : -65;
      case branded.fusion:
      case D.deployment:
        if (this.memory.nonFusionSummoned) return -500;
        // The lock spells require a Fusion-only turn, including earlier summons.
        return this.linkBeforeLock() ? (code === branded.fusion ? 220 : 164) : code === branded.fusion ? 228 : 209;
      case branded.quem:
      case branded.aluber:
        return 222;
      case D.brandedWhite:
        return loc === GY ? 207 : 211;
      case D.albaz:
        if (this.extra.includes(D.albaLenatus) && this.foes.filter(x => isDragon(x) && publicOpponentFusionMaterial(x)).length >= 2 &&
          this.ownTurn && loc === MZ) return -75;
        return this.albazLine(this.hand.length) ? this.taxed(230, 190, EXTRA) : -95;
      case branded.lubellion:
        return this.extra.some(id => id === branded.mirrorjade || id === D.albion || id === D.filia) && this.hand.length ? 232 : -90;
      case D.albion:
        return 229;
      case branded.mirrorjade:
        return loc === GY || loc === BANISHED ? 234 :
          !waitingOnOwnLink && this.foes.some(c => this.enemyRemoval(c, 'banish', false) > 0) ? 223 : -115;
      case D.albaLenatus:
        return loc === GY ? 219 : -65;
      case D.granguignol:
        return 224;
      case D.albionShrouded:
        return has(this.gy, D.retribution) && !has(this.hand, D.brandedWhite) || this.inDeck(D.retribution) ||
          has(this.hand, D.retribution) || loc === HAND && this.inDeck(D.albaz) ? 204 : -65;
      case D.retribution:
        return loc === GY ? 220 : canNegate && this.threat() >= 75 ? 225 : -100;
      case D.cartesia:
        if (loc === GY) return 213;
        if (loc === HAND) return this.taxed(213, this.cartesiaLine() ? 165 : 50, HAND, ...(this.cartesiaLine() ? [EXTRA] : []));
        return !waitingOnOwnLink && (this.ownTurn || enemy || this.foes.length) ?
          this.taxed(202, enemy && publicEffectClearsBoard(enemy) ? 180 : this.cartesiaLine() ? 135 : 65, EXTRA) : -80;
      case D.khaos:
        return loc === BANISHED ? (this.foes.length || !this.hasDisruption() ? 166 : -55) : enemyField.length ? 225 : -100;
      case D.filia:
        return loc === GY ? this.board.some(x => isDragon(x) && this.keep(x) < 180) ? 205 : -90 :
          !waitingOnOwnLink && (enemyField.length && this.board.some(x => isDragon(x) && x.code !== code && this.keep(x) < 180)
            || this.foeGy.some(g => graveInterruptionTargetValue(g, this.frame) >= 83)) ? 212 : -100;
      case D.furious:
        return loc === GY ? 175 : enemyField.length && this.board.some(x => this.keep(x) < 150 && x.code !== code) &&
          !waitingOnOwnLink ? 215 : -95;
      case D.littleKnight:
        if (effect === 1) {
          if (!enemy) return -100;
          const ownTargets = this.board.filter(x => face(x) && publicMonsterTargetable(x, this.frame));
          const opposing = this.foes.some(x => face(x) && publicMonsterTargetable(x, this.frame) && this.littleKnightTarget(x, enemy) > 0);
          return ownTargets.length && (opposing || ownTargets.length >= 2 &&
            ownTargets.some(x => this.littleKnightThreat(x, enemy) > 0)) ? 213 : -100;
        }
        if (this.ownTurn && this.state.phase === MAIN1 && this.state.turn > 1 && this.battleScore() > 0 &&
            !enemyField.some(x => x.location === MZ && !this.board.some(a => this.battleTargetScore(a, x) > 0)))
          return -100;
        return enemyField.some(x => this.enemyRemoval(x, 'banish') > 0) ||
          this.foeGy.some(g => graveInterruptionTargetValue(g, this.frame) >= 80) ? 210 : -100;
      case D.guardragon:
        return enemyField.length >= 2 && this.board.some(c => isDragon(c) && this.keep(c) < 150) && !waitingOnOwnLink ? 205 : -100;
      case D.book:
        return this.goodEnemyMonster() && !waitingOnOwnLink && (this.fighting || this.threat() >= 70 || this.ownTurn) ? 186 : -90;
      case D.superPoly:
        return this.foes.filter(publicOpponentFusionMaterial).length >= (this.ownTurn ? 1 : 2) && this.hand.length >= 1 ? 218 : -100;
      case D.lightDragon:
      case D.darkDragon:
        if (loc === HAND) return !this.extra.includes(D.desirae) || this.active(D.desirae) ? 183 : 147;
        if (effect === 2) return this.fighting || this.goodEnemyMonster() ? 221 : -100;
        return this.hasSheouMaterials(false) || !this.hasDisruption() || this.foes.length ? 208 : -90;
      case D.fullmetal:
        return loc === HAND ? 208 : canNegate && this.threat() >= 70 ? 244 : -90;
      case D.maxMetalmorph:
        return !waitingOnOwnLink && this.board.some(c => isDragon(c) && level(c) >= 5 && this.keep(c) < 180) ? 214 : -100;
      case D.lightDarkLord:
      case D.garura:
      case D.secreterion:
        return 200;
      case D.talents:
        return 211;
      case D.quaeritis:
        if (effect === 1 || loc !== MZ) return 216;
        return !waitingOnOwnLink && this.foes.some(c => face(c) && attack(c) >= 1500 && (!isFusion(c) || level(c) < 8)) &&
          (this.fighting || this.ownTurn && this.state.phase === MAIN1) ? 183 : -90;
      case D.starvingVenom:
        return effect === 2 || loc === GY || this.foes.some(face) ? 185 : -85;
      case D.mudragon:
        return enemy && this.board.length > 1 && this.threat() >= 95 ? 145 : -85;
      case D.striker:
        return -80;
      case D.spirit:
      case D.yummy:
      case D.closedMoon:
      case D.goliath:
        return -130;
      default:
        return -120;
    }
  }

  private canResummonMaid(): boolean {
    return has(this.hand, D.hospitality) || has(this.hand, D.ernus) || has(this.gy, D.tidying);
  }

  private ladyCanFuseSafely(): boolean {
    const materials = [...this.board.filter(c => this.keep(c) < 300), ...this.banished.filter(face)];
    return materials.some(a => materials.some(b => {
      if (sameSlot(a, b) || !isDragon(a) || !isDragon(b)) return false;
      if ((maids.has(a.code) || maids.has(b.code)) && level(b) >= 5 &&
        this.extra.includes(D.sheou) && !this.active(D.sheou)) return true;
      if ((maids.has(a.code) || maids.has(b.code)) && this.extra.includes(D.house) && !this.active(D.house)) return true;
      if (isFusion(a) && level(b) >= 7 && this.extra.includes(D.filia) && !this.active(D.filia)) return true;
      return this.foes.length > 0 && this.extra.includes(D.furious) && !!(attribute(a) & attribute(b) & DARK);
    }));
  }

  private hasSheouMaterials(allowRecoveringSource: boolean): boolean {
    if (!this.extra.includes(D.sheou)) return false;
    const bodies = [...this.hand, ...this.board].filter(c => this.keep(c) < 300);
    return bodies.some(m => maids.has(m.code) && bodies.some(d =>
      !sameSlot(d, m) && isDragon(d) && level(d) >= 5 &&
      (!allowRecoveringSource || d.location === HAND || this.board.length >= 2)));
  }

  private banishOwnValue(c: Card): number {
    if (this.contactReady() && this.board.some(m => this.contactPair(m, c))) return -145;
    if (fiends.has(c.code) && this.extra.includes(D.desirae) || c.code === D.albaz && this.extra.includes(D.albion)) return -120;
    if (small.has(c.code)) return this.active(D.lady) && this.banished.some(g => large.has(g.code)) ? 94 : -32;
    if (large.has(c.code)) return this.active(D.lady) || has(this.hand, D.stern) ? 71 : -5;
    return 32 + (has(this.backrow, D.regained) ? 40 : 0);
  }

  private idleScore(o: Choice): number {
    const c = o.card && this.detail(o.card);
    switch (o.label) {
      case '通常召唤': return c ? this.normalScore(c) : this.fail('normal summon lacks a card');
      case '特殊召唤': return c ? this.specialScore(c) : this.fail('special summon lacks a card');
      case '发动': return c ? this.activation(c, choiceDesc(o)) : this.fail('activation lacks a card');
      case '攻击': return c ? this.attackValue(c) : this.fail('attack lacks a card');
      case '进入战斗阶段': return this.battleScore();
      case '进入主要阶段 2': return 1;
      case '结束回合': return 0;
      case '覆盖魔法／陷阱':
        if (!c) return this.fail('spell/trap set lacks a card');
        if (c.code === D.downtime) return this.board.some(m => maids.has(m.code) && this.keep(m) < 150) ? 61 : -25;
        if (c.code === D.tidying && !this.board.some(isDragon)) return -25;
        if (c.code === D.imperm && !this.board.length && !this.backrow.length) return -5;
        if (c.code === D.superPoly && this.hand.length < 2) return -10;
        return backrowDisruptions.has(c.code) && !has(this.backrow, c.code) ? 76 : -25;
      case '覆盖怪兽':
        if (!c) return this.fail('monster set lacks a card');
        if (c.code === D.albaz && this.extra.includes(D.albaLenatus) &&
          this.foes.filter(x => isDragon(x) && publicOpponentFusionMaterial(x)).length >= 2) return 177;
        return !this.board.length && !GENERIC_HANDTRAPS.has(c.code) && !guardNormalSummon(c.code, level(c)) &&
          (small.has(c.code) || defense(c) >= 1500) ? 15 : -55;
      case '改变表示形式':
        if (!c) return this.fail('position change lacks a card');
        if ((c.position ?? ATTACK) & FACE_DOWN) return this.starter(c) || -80;
        if (this.state.phase === MAIN1 && (c.position ?? ATTACK) === DEFENSE && this.attackValue(c) > 0) return 98;
        return this.state.phase === MAIN2 && (c.position ?? ATTACK) === ATTACK && defense(c) > attack(c) && !links.has(c.code) ? 30 : -80;
      case '洗切手牌': return -500;
      default: return this.fail(`unsupported idle command ${o.label}`);
    }
  }

  private command(): Decision {
    const choices = this.choices();
    if (this.p.opcode === 11 || this.p.opcode === 10) return this.phaseCommand(choices);
    const forced = choices.filter(o => o.card && (o.forced || o.card.forced));
    const pool = forced.length ? forced : choices;
    const best = rank(pool, o => {
      if (o.label === '不连锁／继续' || o.value === -1 && !o.card) {
        if (this.p.forced) this.fail('pass in a mandatory chain');
        return 0;
      }
      if (!o.card || o.label !== '连锁发动' && o.label !== '发动') this.fail('invalid chain command');
      return this.activation(this.detail(o.card), choiceDesc(o));
    })[0];
    const c = best.item.card;
    if (c && best.score <= 0 && !this.p.forced && !forced.length) this.fail('optional chain has no legal pass');
    if (c) {
      this.memory.pending = { code: c.code, location: c.location, description: choiceDesc(best.item), kind: 'activate' };
      this.memory.fusionTarget = 0;
    }
    return this.emit({ value: best.item.value }, c ? `连锁发动 ${c.code} (${best.score})` : '保留当前阻抗，继续结算', c?.code);
  }

  private phaseCommand(choices: Choice[]): Decision {
    this.memory.pending = undefined;
    this.memory.attacker = undefined;
    this.memory.compulsoryAttack = false;
    const best = rank(choices, o => this.idleScore(o))[0];
    let picked = best.item;
    let reason = picked.card ? `${picked.label} ${picked.card.code} (${best.score})` : picked.label;
    if (best.score < 0) {
      const attack = publicRequiredAttack(choices, o => -this.forcedAttackLoss(this.detail(o.card!)));
      // SELECT_IDLECMD advertises entering Battle Phase, while SELECT_BATTLECMD
      // carries the actual attackers. Nightmare Pain can remove the End option.
      const enterBattle = this.p.opcode === 11 && this.ownTurn && this.state.phase === MAIN1 &&
        choices.find(o => o.label === '进入战斗阶段');
      if (attack) {
        picked = attack;
        this.memory.compulsoryAttack = true;
        reason = `强制攻击 ${attack.card!.code}，选择预计伤害最低的合法攻击`;
      } else if (enterBattle) {
        picked = enterBattle;
        reason = '原核要求进入战斗阶段，等待合法攻击指令';
      } else {
        this.fail('no productive command or legal phase exit');
      }
    }
    const c = picked.card;
    if (picked.label === '攻击' && c) {
      // A regular attack offered on an empty field does not confer the ability
      // to attack directly if a new defender appears during replay.
      this.memory.attacker = { ...this.detail(c), direct: !!c.direct && this.foes.length > 0 };
    } else if (c && (picked.label === '发动' || picked.label === '特殊召唤' || picked.label === '通常召唤')) {
      this.memory.pending = { code: c.code, location: c.location, description: choiceDesc(picked),
        kind: picked.label === '发动' ? 'activate' : 'summon' };
      this.memory.fusionTarget = 0;
    }
    return this.emit({ value: picked.value }, reason, c?.code);
  }

  private effectYesNo(): Decision {
    const desc = this.p.description ?? this.p.card?.description ?? 0;
    const code = resolvePromptCardCode(this.p) || descCode(desc);
    if (!knownCards.has(code)) this.fail(`unscored effect confirmation for ${code}`);
    const c = this.p.card ? this.detail(this.p.card) : this.cards.find(c => c.controller === 0 && c.code === code) ??
      { code, controller: 0, location: MZ, sequence: 0 };
    const score = this.activation(c, desc);
    if (score > 0) {
      this.memory.pending = { code, description: desc, location: c.location, kind: 'activate' };
      this.memory.fusionTarget = 0;
    }
    return this.yesNo(score > 0, `效果 ${code} ${score > 0 ? '发动' : '保留'} (${score})`, code);
  }

  private confirmation(): Decision {
    const desc = this.p.description ?? 0;
    if (desc === 30) {
      const attacker = this.liveAttacker();
      const proceed = !!attacker && this.ownTurn && this.fighting && this.attackValue(attacker) > 0;
      this.memory.attacker = proceed ? attacker : undefined;
      if (!proceed) this.memory.compulsoryAttack = false;
      return this.yesNo(proceed, proceed ? '攻击回卷继续，当前有安全且有利的攻击' :
        attacker ? '攻击回卷停止，当前没有安全且有利的攻击' : '攻击回卷停止，原攻击怪兽已无法攻击', attacker?.code ?? 0);
    }
    const code = resolvePromptCardCode(this.p) || descCode(desc) || this.memory.source()?.code || 0;
    const effect = effectIndex(code, desc);
    let yes: boolean;
    switch (code) {
      case D.pan: yes = effect !== 2 || this.foes.length > 0; break;
      case D.urgula: yes = effect !== 2 || this.foeBackrow.length > 0; break;
      case D.mululu: yes = effect !== 2 || this.goodEnemyMonster(); break;
      case D.horn:
      case D.flame: yes = true; break;
      case D.ketu: yes = this.foes.length > 0 && this.hasSafeKetuFusion(); break;
      case D.shrine: yes = [...large, D.albaz, D.albionShrouded, D.lubellion].some(c => this.inDeck(c)); break;
      case D.hospitality: yes = true; break;
      case D.faimena: yes = true; break;
      case D.maxMetalmorph: yes = true; break;
      case D.fullmetal: yes = this.foes.some(c => ((c.position ?? ATTACK) & ATTACK) && (c.baseAttack ?? attack(c)) > 0); break;
      case D.goliath: yes = false; break;
      case D.superPoly:
      case D.changeover:
      case D.brandedWhite:
      case D.cartesia:
      case D.lady:
      case D.darkDragon:
      case D.lightDragon:
      case D.rahu:
      case D.albion:
      case D.albaz:
      case D.sequence:
      case branded.lubellion:
        // Fusion auxiliary asks whether to use the alternate materials (e.g. Rahu's Deck).
        yes = true;
        break;
      default: return this.fail(`unscored yes/no description ${desc} (source ${code})`);
    }
    return this.yesNo(yes, `可选效果 ${code} ${yes ? '接受' : '放弃'}`, code);
  }

  private option(): Decision {
    const options = this.choices();
    const source = this.memory.source()?.code || descCode(choiceDesc(options[0]));
    const best = rank(options, o => {
      const desc = choiceDesc(o);
      const effect = effectIndex(source, desc);
      switch (source) {
        case CHAIN_HOLE:
          if (desc === 1213) return 110;
          if (desc === 1214) return 90;
          break;
        case D.talents:
          if (effect === 0) return 80;
          if (effect === 1) return this.foes.length && (this.battleScore() > 0 || !this.hasDisruption()) ? 110 : 50;
          if (effect === 2) return this.state.turn === 1 && this.hasDisruption() ? 100 : 65;
          break;
        case D.downtime:
          if (effect === 0) return 90;
          if (effect === 1) return this.foeBackrow.some(c => this.enemyRemoval(c, 'return') >= 90) ? 110 : 65;
          break;
        case D.albion:
          if (desc === 1190) return 100; // Add to hand.
          if (desc === 1153) return this.memory.selectedCard === D.retribution ? 115 : 85;
          break;
        case D.quaeritis:
          if (desc === 1152) return this.foes.some(publicOpponentFusionMaterial) ? 115 : 85;
          if (desc === 1190) return 100;
          break;
      }
      return -Infinity;
    })[0];
    if (best.score === -Infinity && options.length !== 1) this.fail(`unscored options for ${source}: ${options.map(choiceDesc).join(',')}`);
    return this.emit({ value: best.item.value }, `效果选项 ${choiceDesc(best.item)} (${source})`, source);
  }

  private hint(): number {
    const p = this.p;
    const value = Number(p.hint);
    if (Number.isFinite(value)) return value;
    const hint = String(p.hint ?? '');
    const texts: readonly (readonly [string, number])[] = [
      ['攻击的对象', HINT.attack], ['融合素材', HINT.fusion], ['连接素材', HINT.link], ['同调素材', HINT.synchro],
      ['超量素材', HINT.xyz], ['特殊召唤', HINT.summon], ['加入手', HINT.search], ['返回手', HINT.bounce],
      ['返回卡组', HINT.recycle], ['回到卡组', HINT.recycle], ['送去墓地', HINT.send], ['送入墓地', HINT.send],
      ['自己的卡', HINT.self], ['对方的卡', HINT.opponent], ['先选场', HINT.fieldFirst], ['场上的卡（按取消', HINT.fieldFirst],
      ['盖放', HINT.set], ['放置', HINT.place], ['解放', HINT.release], ['丢弃', HINT.discard], ['破坏', HINT.destroy],
      ['除外', HINT.banish], ['表侧表示', HINT.faceUp], ['无效', HINT.negate], ['装备', HINT.equip],
      ['确认', HINT.reveal], ['操作', HINT.operate], ['控制权', HINT.control],
    ];
    return texts.find(([text]) => hint.includes(text))?.[1] ?? 0;
  }

  private searchValue(code: number): number {
    const held = has(this.hand, code);
    switch (code) {
      case D.hospitality:
        return held ? 70 : this.hand.some(c => small.has(c.code) && !this.used(c.code, 0)) ||
          this.gy.some(c => small.has(c.code)) ? 235 : 173;
      case D.changeover:
        return held ? 45 : this.hasSheouMaterials(false) && !this.active(D.sheou) ? 252 :
          this.board.some(c => maids.has(c.code)) && !has(this.gy, code) ? 189 : 125;
      case D.tidying:
        return held || has(this.backrow, code) ? 62 : this.board.some(isDragon) ? 207 : 103;
      case D.stern:
        return held ? 100 : this.gy.some(c => maids.has(c.code)) || this.banished.some(c => maids.has(c.code)) ? 236 : 155;
      case D.ernus:
        return !held && this.hand.some(c => small.has(c.code)) ? 204 : 113;
      case D.sendOff: return 90;
      case D.welcome: return 85;
      case D.downtime: return 79;
      default: return held ? 70 : 125;
    }
  }

  private dracotailSearch(code: number): number {
    const duplicate = has(this.hand, code) || has(this.board, code);
    if (duplicate) return code === D.faimena ? 105 : 63;
    const bodyInHand = this.hand.some(c => this.isMonster(c) && c.code !== code);
    const fusionInReach = this.extra.includes(D.arthalion) || this.extra.includes(D.gulamel);
    switch (code) {
      case D.lukias: return this.used(code, 0) ? 110 : bodyInHand && has(this.hand, D.rahu) ? 205 : 233;
      case D.faimena: return fusionInReach && bodyInHand && (this.active(D.gulamel) || this.hasDisruption()) ? 252 : 221;
      case D.mululu: return this.memory.nonFusionSummoned ? 110 : bodyInHand ? 227 : 165;
      case D.pan: return this.foes.length ? 195 : 145;
      case D.urgula: return this.foeBackrow.length ? 196 : 142;
      default: return 70;
    }
  }

  private dracotailMaterialEffect(code: number): number {
    return code === D.lukias || code === D.mululu || code === D.faimena ? 1 : 0;
  }

  private usedDracotailSpell(code: number): boolean {
    return this.used(code, -1, SZ) || this.used(code, 0, SZ);
  }

  private dracotailSet(code: number): number {
    if (has(this.backrow, code) || has(this.hand, code)) return 40;
    if (code === D.rahu) return this.ownTurn && !this.usedDracotailSpell(code) ? 270 : 140;
    if (code === D.horn) return this.foes.some(c => (c.position ?? ATTACK) & ATTACK) ? 245 : 210;
    if (code === D.flame) return this.foeBackrow.some(c => face(c) && (c.type ?? 0) & SPELL) ? 254 : 205;
    if (code === D.ketu) return this.ownTurn && !this.usedDracotailSpell(code) && this.foes.length ? 249 : 155;
    return 40;
  }

  private dracotailRecycle(c: Card): number {
    if (c.code === D.rahu) return this.inDeck(D.rahu) ? 225 : 260;
    if (dracotailTraps.has(c.code)) return has(this.backrow, c.code) ? 188 : 248;
    if (c.code === D.ketu) return 217;
    if (c.code === D.arthalion || c.code === D.gulamel) {
      // Recurring Fusion monsters in the graveyard are still live resources.
      return c.location === GY ? 25 : 153;
    }
    if (c.code === D.faimena && c.location === GY && has(this.gy, D.urgula)) return 65;
    return 125;
  }

  private arthalionTarget(c: Card): number {
    if (c.controller === 1) {
      if (c.location === MZ) {
        const value = this.enemyRemoval(c, 'return');
        return value >= 60 ? value + 100 : value;
      }
      return c.location === GY && graveInterruptionTargetValue(c, this.frame) >= 100 ? 60 : -120;
    }
    if (c.location !== GY || !this.isMonster(c) || isFusion(c) || links.has(c.code)) return -140;
    if (c.code === D.faimena && !has(this.hand, c.code)) return 150;
    if (c.code === D.lukias && !has(this.hand, c.code)) return 118;
    if (small.has(c.code)) return has(this.hand, c.code) ? 22 : 108;
    if (GENERIC_HANDTRAPS.has(c.code)) return has(this.hand, c.code) ? 35 : 100;
    if (c.code === D.mululu || c.code === D.lorpar || bystials.has(c.code)) return has(this.hand, c.code) ? 20 : 80;
    return -40;
  }

  private hasSafeKetuFusion(): boolean {
    if (!this.active(D.sheou) && this.hasSheouMaterials(false)) return true;
    const bodies = [...this.hand, ...this.board].filter(c => this.isMonster(c) && this.keep(c) < 280);
    return bodies.some(a => dracotails.has(a.code) && bodies.some(b => !sameSlot(a, b) &&
      (a.location === HAND || b.location === HAND))) &&
      (this.extra.includes(D.arthalion) || !this.active(D.gulamel) && this.extra.includes(D.gulamel));
  }

  private dumpValue(c: Card, code: number): number {
    if (code === D.lacrima) return c.code === D.engraver && !has(this.gy, D.engraver) ? 270 :
      c.code === D.tract && this.extra.includes(D.desirae) ? 220 : 85;
    if (code === D.kitchen) {
      if (large.has(c.code) && this.board.some(m => this.contactPair(m, { ...c, location: GY }))) return 290;
      if (c.code === D.stern && has(this.hand, D.changeover) && this.hasSheouMaterials(false)) return 30;
      return large.has(c.code) ? 190 : 130 - this.keep(c);
    }
    if (code === D.granguignol || code === branded.mirrorjade) {
      if (c.code === D.albion) return this.inDeck(D.retribution) || this.inDeck(D.brandedWhite) || this.inDeck(branded.fusion) ? 250 : 150;
      if (c.code === D.garura) return 231;
      if (c.code === D.granguignol) return this.extra.includes(D.quaeritis) ? 208 : 145;
      if (c.code === D.albionShrouded) return 198;
      return 110 - this.keep(c);
    }
    if (code === D.albionShrouded || code === branded.quem) {
      if (c.code === D.retribution) return has(this.gy, D.brandedWhite) || has(this.gy, branded.fusion) ? 270 : 225;
      if (c.code === D.albaz) return has(this.gy, D.albaz) ? 155 : 245;
      return 135 - this.keep(c);
    }
    const asGrave = { ...c, location: GY };
    if (this.extra.includes(D.lady) && this.board.some(b => this.contactPair(b, asGrave))) return 280;
    if (c.code === D.tidying) return this.gy.some(g => small.has(g.code)) || this.hand.some(g => small.has(g.code)) ? 240 : 133;
    if (c.code === D.changeover) return has(this.hand, D.changeover) ? 104 : this.canResummonMaid() ||
      has(this.hand, D.stern) || this.hasSheouMaterials(true) ? 239 : 155;
    if (c.code === D.lubellion && this.inDeck(D.regained)) return 218;
    if (large.has(c.code)) {
      if (this.hand.some(h => maidPartner.get(h.code) === c.code) && !has(this.gy, c.code)) return 235;
      return (c.code === D.stern ? 199 : 175) - (has(this.gy, c.code) ? 65 : 0);
    }
    if (c.code === D.parlor || c.code === D.chamber) return 206 - (has(this.gy, c.code) ? 63 : 0);
    if (c.code === D.albaz && !has(this.gy, c.code)) return 195;
    return 115 + (small.has(c.code) ? 35 : 0) - this.keep(c) / 3;
  }

  private extraValue(c: Card, source: number): number {
    const code = c.code;
    if (source === D.faimena && !this.ownTurn && code === D.gulamel &&
        (this.p.timing?.some(timing => timing & TIMING_MAIN_END) || this.state.phase === MAIN2) &&
        !this.foes.some(x => this.arthalionTarget(x) >= 75) && [D.flame, D.horn].some(id => this.inDeck(id))) return 320;
    if (source === D.deployment) {
      if ([D.albion, D.albaLenatus, branded.mirrorjade, branded.lubellion].some(x => x === code))
        return this.deploymentAlbazValue(this.hand.length - Number(has(this.hand, D.deployment)));
      if (code === D.granguignol) return this.cartesiaLine() ? 255 : 185;
    }
    if (source === branded.fusion) {
      if (code === branded.lubellion) return this.extra.includes(branded.mirrorjade) && this.hand.length ? 285 : 222;
      if (code === D.albion) return 264;
    }
    if (source === D.superPoly) {
      if (code === D.garura) return 252;
      if (code === D.starvingVenom) return this.foes.filter(x => face(x) && attribute(x) & DARK).length >= 2 ? 257 : 226;
      if (code === D.mudragon) return 223;
    }
    switch (code) {
      case D.sheou: return this.active(code) ? 165 : this.extra.includes(D.house) ? 295 : 237;
      case D.house: return source === D.sheou ? 300 : this.active(code) ? 86 : this.board.some(m => small.has(m.code)) ? 212 : 177;
      case D.desirae: return 280;
      case branded.mirrorjade: return this.active(code) ? 125 : 279;
      case D.albaLenatus: return this.foes.filter(c => isDragon(c) && publicOpponentFusionMaterial(c)).length >= 2 ? 270 : 192;
      case D.albion: return this.extra.includes(branded.mirrorjade) ? 268 : 218;
      case branded.lubellion: return 229;
      case D.granguignol: return 243;
      case D.arthalion:
        if (!this.used(code, 0) && this.foes.some(x => this.arthalionTarget(x) >= 75)) return 318;
        if (!this.used(code, 0) && this.gy.some(x => this.arthalionTarget(x) >= 100)) return 269;
        return this.active(code) ? 164 : 211;
      case D.gulamel: {
        if (this.active(code)) return 156;
        const hasTrigger = this.backrow.some(x => dracotailTraps.has(x.code)) || this.inDeck(D.horn) || this.inDeck(D.flame) ||
          has(this.hand, D.rahu) || has(this.hand, D.ketu);
        return hasTrigger ? 287 : 219;
      }
      case D.filia: return this.active(code) ? 119 : this.foes.length || this.foeGy.length ? 248 : 209;
      case D.khaos: return this.foes.length || this.foeBackrow.length ? 278 : 90;
      case D.furious: return this.foes.length || this.foeBackrow.length ? 237 : 165;
      case D.secreterion: return this.foes.some(f => [(f.race ?? 0) & DRAGON, (f.race ?? 0) & SPELLCASTER].some(Boolean)) ? 245 : 181;
      case D.lightDarkLord: return this.hasDisruption() ? 139 : 219;
      case D.garura: return 145;
      case D.mudragon: return 137;
      default: return 125 + attack(c) / 100;
    }
  }

  private materialScore(c: Card, src: Source | undefined, selected: readonly Card[]): number {
    const code = src?.code;
    if (c.controller === 1) return 385 + this.enemyRemoval(c, 'send', false);
    const guard = guardBossCostScore(c, code ?? 0, x => disruptions.has(x.code) && !disabled(x));
    if (guard !== undefined && guard < 0 && !disabled(c)) return guard;
    if (code === D.lady && src?.kind === 'summon') {
      const compatible = selected.length ? selected.some(p => this.contactPair(c, p)) :
        [...this.board, ...this.gy].some(p => this.contactPair(c, p));
      return compatible ? 260 - this.keep(c) + (c.location === MZ && this.used(c.code, 0) ? 25 : 0) : -500;
    }
    if (code === D.albaLenatus && src?.kind === 'summon' && c.code === D.albaz) return 270;
    if (code === D.seals && c.code === D.lady && this.banished.some(x => large.has(x.code))) return -125;
    if (code === D.littleKnight && (isFusion(c) || links.has(c.code)) && this.foes.length) return 230 - this.keep(c);
    if (code === D.sequence && src?.kind === 'summon' && c.code === D.engraver) return 245;
    if (code === D.requiem && c.code === D.lacrima) return 230;
    if ((code === D.sequence || code === D.tract) && src?.kind !== 'summon' && c.code === D.engraver) return 260;
    if (code === branded.fusion && c.code === D.albaz) return 280;
    if (code === branded.fusion && c.location === DECK) {
      if (c.code === D.retribution) return 0;
      if (c.code === D.lubellion) return 240;
      if (c.code === D.albionShrouded) return 235;
      if (c.code === D.cartesia) return 225;
    }
    if ((code === D.albion || code === branded.lubellion) && c.code === D.albaz) return 245;
    if (this.memory.fusionTarget === branded.mirrorjade && isFusion(c) && c.code !== branded.mirrorjade) return 220 - this.keep(c);
    if (this.liveDracotailMaterial(c, code, selected)) {
      const removal = c.code === D.pan && this.foes.some(x => this.enemyRemoval(x, 'destroy') >= 75) ||
        c.code === D.urgula && this.foeBackrow.some(x => this.enemyRemoval(x, 'destroy') >= 55);
      const preservesHand = c.location === DECK ? 46 : c.location === MZ && this.used(c.code, 0) ? 26 : 0;
      const keepFaimena = c.code === D.faimena && c.location === HAND && !this.used(c.code, 0, HAND) &&
        this.hand.filter(x => x.code === D.faimena).length <= 1 ? 185 : 0;
      return 205 + preservesHand + (removal ? 40 : 0) - this.keep(c) / 3 - keepFaimena;
    }
    if (code === D.lady && src?.kind === 'activate' && c.location === BANISHED) return 250;
    if (this.memory.fusionTarget === D.sheou && large.has(c.code) && !selected.some(m => level(m) >= 5 && isDragon(m)))
      return 206 - this.keep(c) / 2;
    if (c.location === DECK) return 190 + this.dumpValue(c, code ?? 0) / 5;
    if (c.location === BANISHED) return 180;
    if (c.location === GY) return 155 - this.keep(c) / 3;
    if (c.code === D.druiswurm && c.location === MZ && this.foes.length) return 240;
    return 139 - this.keep(c);
  }

  private liveDracotailMaterial(c: Card, code: number | undefined, selected: readonly Card[]): boolean {
    return c.controller === 0 && dracotails.has(c.code) && [HAND, MZ, DECK].some(loc => c.location === loc) &&
      code !== undefined && fusionSources.has(code) && code !== D.lady && code !== D.sequence &&
      code !== D.albion && code !== branded.lubellion && !this.used(c.code, this.dracotailMaterialEffect(c.code), GY) &&
      !selected.some(x => x.code === c.code);
  }

  private extraArthalionMaterial(c: Card, source: number, selected: readonly Card[]): boolean {
    if (this.memory.fusionTarget !== D.arthalion || selected.length !== 2 || this.used(D.arthalion, 0) ||
      !this.liveDracotailMaterial(c, source, selected) || c.code === D.faimena && c.location === HAND) return false;
    const paid = selected.filter(m => this.liveDracotailMaterial(m, source, [])).length;
    const openZones = 5 - this.backrow.filter(x => x.sequence < 5 && x.code !== source).length;
    const availableTraps = Math.min(openZones, [...dracotailTraps].filter(code =>
      this.inDeck(code) && !has(this.backrow, code) && !has(this.hand, code)).length);
    const extraBounce = c.location === HAND && this.foes.filter(x => this.arthalionTarget(x) >= 75).length >
      selected.filter(x => x.location === HAND).length;
    return c.location === DECK && paid < availableTraps || extraBounce;
  }

  private selectionScore(c: Card, src: Source | undefined, hint: number, selected: readonly Card[], materials: boolean): number {
    const code = src?.code ?? 0;
    const effect = effectIndex(code, src?.description ?? 0);
    if (hint === HINT.discard || hint === HINT.release) {
      if (code === D.seals && c.code === D.seals && c.location === MZ) return 300;
      if (code === D.maxMetalmorph && (!isDragon(c) || level(c) < 5)) return -450;
      if (hint === HINT.discard && c.code === D.lurrie) return 290;
      if (hint === HINT.discard && code === D.albaz && c.code === D.brandedWhite) return 280;
      return 165 - this.keep(c);
    }
    if (code === CHAIN_HOLE && hint === HINT.banish && c.controller === 0)
      return c.location === DECK ? 300 : c.location === HAND ? 100 - this.keep(c) / 10 : -Infinity;
    if (code === D.fullmetal && src?.location === MZ && hint === HINT.faceUp && c.controller === 1 && c.location === MZ) {
      const damage = c.baseAttack ?? attack(c);
      return damage + Number(damage >= this.state.lp[1]) * 10000;
    }
    if (code === D.seals && hint === HINT.summon && c.controller === 0 &&
        (c.location === HAND || c.location === DECK))
      return this.sealsRecruitScore(c);
    if (c.controller === 0 && c.location === EXTRA) {
      if (hint === HINT.send) return this.dumpValue(c, code);
      if (hint === HINT.banish && (code === D.lightDragon || code === D.darkDragon)) {
        if (c.code === D.khaos && this.board.some(x => isDragon(x) && level(x) === 4 && (attribute(x) & (LIGHT | DARK)))) return 295;
        return c.code === D.lady ? (this.extra.filter(id => id === c.code).length > 1 ? 180 : 20) : 180 - this.extraValue(c, code) / 3;
      }
      return this.extraValue(c, code);
    }
    if (materials) return this.materialScore(c, src, selected);
    if (code === CALLED_BY) {
      const target = this.calledTarget({ code, controller: 0, location: src!.location, sequence: 0 });
      return target && sameSlot(c, target) && c.code === target.code ? 500 :
        c.controller === 1 && c.location === GY ? graveInterruptionTargetValue(c, this.frame) : -500;
    }
    if (code === D.tinkhec && c.location === MZ) return this.redDragonBattleValue(c) || -500;
    if (code === D.arthalion && effect !== 1) return this.arthalionTarget(c);
    if (c.controller === 0 && (c.location === GY || c.location === BANISHED)) {
      if (dracotailTraps.has(code) && hint === HINT.recycle) return this.dracotailRecycle(c);
      if (code === D.urgula && effect === 1) return c.code === D.faimena ? 255 : this.dracotailSearch(c.code);
    }
    if (c.controller === 1) {
      if (hint === HINT.negate || code === D.imperm || code === D.veiler || code === D.desirae && effect !== 1) {
        return this.negationValue(c, code !== D.desirae);
      }
      if (c.location === GY && (code === D.crow || bystials.has(code) || code === D.nudyarl)) return graveInterruptionTargetValue(c, this.frame);
      const mode: RemovalMode = hint === HINT.bounce || hint === HINT.fieldFirst || code === D.tidying || code === D.arthalion ||
        code === D.seals || code === D.horn ? 'return' : hint === HINT.banish || code === D.littleKnight || code === D.filia ||
        code === branded.mirrorjade ? 'banish' : hint === HINT.send ? 'send' : 'destroy';
      const value = this.enemyRemoval(c, mode, code !== D.seals && code !== branded.mirrorjade && code !== D.desirae);
      if (value > 0 && this.ownTurn && [D.book, D.horn, D.filia, D.furious, D.tidying].some(id => code === id)) {
        const compulsory = this.compulsoryTargets();
        if (compulsory.length === 1 && sameSlot(c, compulsory[0]) && c.code === compulsory[0].code) return value + 100;
      }
      return value;
    }
    if (c.location === DECK) {
      if (hint === HINT.send || [D.parlor, D.shrine, D.lacrima, D.albionShrouded, D.granguignol, branded.quem].some(id => id === code))
        return this.dumpValue(c, code);
      if ((code === D.lukias && (hint === HINT.set || effect === 1)) || hint === HINT.set ||
        (dracotails.has(code) && (dracotailTraps.has(c.code) || c.code === D.rahu || c.code === D.ketu))) {
        if (code === D.fullmetal) return c.code === D.maxMetalmorph ? 300 : 0;
        return this.dracotailSet(c.code);
      }
      if (code === D.lukias || code === D.ketu) return this.dracotailSearch(c.code);
      if (code === D.chamber || code === D.downtime || code === D.welcome) return this.searchValue(c.code);
      if (code === D.kitchen) {
        const partner = c.code === maidPartner.get(D.kitchen) && !has(this.gy, c.code) && this.extra.includes(D.lady);
        return partner ? 280 : this.recruitValue(c);
      }
      if (code === D.engraver) return c.code === D.tract ? 285 : 100;
      if (code === D.tract) return c.code === D.lurrie && this.extra.includes(D.requiem) ? 265 : c.code === D.lacrima ? 224 : 180;
      if (code === D.lubellion) {
        if (c.code === D.regained) return has(this.backrow, c.code) ? 50 : 285;
        if (c.code === branded.beast) return has(this.backrow, c.code) ? 55 : 273;
        return c.code === D.magnamhut ? 260 : c.code === D.druiswurm ? 230 : 190;
      }
      if (code === D.albion || code === D.albaLenatus || code === branded.aluber) {
        if (c.code === branded.fusion) return has(this.hand, c.code) ? 125 : 285;
        if (c.code === D.retribution) return this.hasDisruption() ? 235 : 210;
        if (c.code === D.brandedWhite) return 250;
      }
      if (code === D.requiem) return c.code === D.lacrima && !this.used(D.lacrima, 0) ? 270 : c.code === D.engraver ? 248 : 140;
      if (code === D.magnamhut && c.code === D.stern) return this.searchValue(c.code) + 35;
      if (code === D.deployment && c.code === D.albaz)
        return this.deploymentAlbazValue(this.hand.length - Number(has(this.hand, D.deployment)));
      if (code === D.deployment && c.code === D.cartesia) return this.cartesiaLine() ? 255 : 185;
      return maidSpells.has(c.code) ? this.searchValue(c.code) : this.recruitValue(c);
    }
    if (code === D.kitchen && c.location === HAND) return this.dumpValue(c, code);
    if (code === D.lacrima && c.location === GY) return c.code === D.sequence && this.active(D.desirae) ? 245 : c.code === D.requiem ? 220 : 175;
    if (code === D.engraver && c.location === GY || code === D.desirae && c.location === GY && hint === HINT.recycle) {
      if (c.code === D.closedMoon) return 255;
      if (c.code === D.lurrie) return 196;
      if (c.code === D.requiem || c.code === D.sequence) return 135;
      return 172 - this.keep(c);
    }
    if (bystials.has(code) && c.location === GY && hint !== HINT.summon) return this.banishOwnValue(c);
    if (c.location === MZ) {
      if (hint === HINT.equip) return c.code === D.desirae ? 260 : -100;
      if (code === D.house && effect === 0) {
        return this.gy.concat(this.hand).filter(g => maids.has(g.code) && Math.abs(level(g) - level(c)) === 1)
          .reduce((n, g) => Math.max(n, this.recruitValue(g)), -90);
      }
      const guard = guardBossCostScore(c, code, b => disruptions.has(b.code) && !disabled(b));
      if (guard !== undefined) return guard;
      if (code === D.khaos) return 75 + attack(c) / 30;
      if (c.code === D.druiswurm && hint !== HINT.bounce && this.foes.length) return 210;
      if ([D.tidying, D.changeover, D.sendOff, D.downtime, D.filia, D.arthalion].some(id => id === code)) {
        return (small.has(c.code) ? 154 : 66) + (disabled(c) ? 45 : 0) - this.keep(c) +
          (this.active(D.house) && c.code !== D.house && isDragon(c) ? 35 : 0);
      }
      return -this.keep(c);
    }
    if (code === D.regained && effect === 0 && c.location === BANISHED) {
      return (this.active(D.lady) && maids.has(c.code) ? 55 : 190) - this.keep(c) / 3;
    }
    if (code === D.retribution && c.location === GY && hint !== HINT.search) return 150 - this.keep(c);
    if (code === D.requiem) return c.code === D.lacrima && !this.used(D.lacrima, 0) ? 270 : c.code === D.engraver ? 248 : 140;
    if (code === D.deployment && c.code === D.cartesia) return this.extra.includes(D.granguignol) ? 245 : 145;
    if (code === D.hospitality && hint === HINT.send) return this.dumpValue(c, code);
    if (code === D.retribution && c.location === GY && hint === HINT.search) return c.code === branded.fusion ? 270 : 230;
    if (hint === HINT.search && maidSpells.has(c.code)) return this.searchValue(c.code);
    if (this.fighting && small.has(code) && hint === HINT.summon && (large.has(c.code) || isFusion(c))) {
      const pressure = this.ownTurn ? this.attackValue(c) : 0;
      return 175 + attack(c) / 50 + Number(pressure > 0) * 50 + Number(c.code === D.house) * 36 +
        Number(pressure >= 1000) * 400 - this.drawCost(c.location) * 125;
    }
    if (c.location === SZ && hint === HINT.send) return 140 - this.keep(c);
    return this.recruitValue(c) + (c.location === GY && hint === HINT.summon ? 22 : 0) -
      (hint === HINT.summon ? 125 * this.drawCost(c.location) : 0);
  }

  private selectCards(): Decision {
    const pool = (this.p.cards ?? []).map(c => this.detail(c));
    const selected = (this.p.selected ?? []).map(c => this.detail(c));
    const min = this.p.min ?? 1;
    const max = this.p.max ?? min;
    const hint = this.hint();
    const src = this.memory.source() ?? (this.p.code || this.p.description ? {
      code: this.p.code || descCode(this.p.description ?? 0), description: this.p.description ?? 0,
      location: this.p.card?.location ?? 0, kind: 'activate' as const,
    } : undefined);
    const code = src?.code ?? 0;
    if (!countIsValid(min) || !countIsValid(max) || max < min && this.p.opcode !== 20)
      this.fail('invalid selection bounds');

    const attackPrompt = this.p.opcode === 15 && !src &&
      (hint === HINT.attack || hint === 0 && !!this.memory.attacker) &&
      isBattleAttackTargetPrompt(this.ownTurn, this.fighting, this.frame.chains.length, min, max, pool);
    if (attackPrompt) {
      const current = this.memory.attacker;
      const attacker = current ? this.liveAttacker() :
        rank(this.board.filter(c => face(c) && ((c.position ?? ATTACK) & ATTACK)), attack)[0]?.item;
      if (!attacker) this.fail('attack target without an attacker');
      const best = rank(pool, c => this.plannedBattleTarget(attacker, c))[0];
      if (best.score > 0) return this.emit({ indices: [best.index] }, `Battle target ${best.item.code} for ${attacker.code}`, best.item.code);
      if (this.p.cancelable && !this.memory.compulsoryAttack) return this.emit({ cancel: true }, '取消不利攻击', attacker.code);
      const least = rank(pool, c => -this.battleLoss(attacker, c))[0];
      return this.emit({ indices: [least.index] }, '强制攻击，选择预计伤害最低的合法目标', least.item.code);
    }

    if (code === D.littleKnight && effectIndex(code, src?.description ?? 0) === 1 &&
        hint === HINT.banish && pool.every(c => c.location === MZ)) {
      const link = this.frame.chains.findLast(c => c.owner === 1 && !c.resolved && !c.disabled);
      if (!link || min !== 1 || max !== 1 || !pool.length)
        this.fail('missing S:P Little Knight chain or temporary banish target');
      const protects = pool.some(c => c.controller === 0 && this.littleKnightThreat(c, link) > 0);
      const best = rank(pool, c => c.controller === 0 && protects && c.code === D.littleKnight
        ? 1000 : this.littleKnightTarget(c, link))[0];
      return this.emit({ indices: [best.index] }, '选择小夜的临时除外对象', best.item.code);
    }

    const costHint = hint === HINT.release || hint === HINT.discard ||
      hint === HINT.send && (code === D.granguignol || code === branded.mirrorjade);
    const naturalMaterials = [HINT.fusion, HINT.link, HINT.synchro, HINT.xyz].some(h => hint === h);
    const selectionPool = [...pool, ...selected];
    const materials = selectionPool.length > 0 && (src?.kind === 'summon' && ([D.lady, D.albaLenatus, D.lubellion, D.darknessMetal].some(x => x === code) ||
      links.has(code)) || naturalMaterials || !costHint && (this.p.opcode === 20 || this.p.opcode === 26 ||
      this.memory.fusionTarget !== 0) && isMaterialSelectionPrompt(this.p.opcode, code, selectionPool, nonMaterialToggles, fusionSources));
    const score = (c: Card) => this.selectionScore(c, src, hint, selected, materials);
    const ranked = rank(pool, score);
    const best = ranked[0];

    if (this.p.opcode === 26) {
      const paired = code === D.littleKnight || code === D.guardragon || code === D.furious;
      const extraArthalion = materials && this.p.finishable && selected.length < max
        ? ranked.find(row => this.extraArthalionMaterial(row.item, code, selected)) : undefined;
      if (extraArthalion) return this.emit({ indices: [extraArthalion.index] },
        `星辰爪龙追加素材 ${extraArthalion.item.code}，换取盖放或第二个回手目标`, extraArthalion.item.code);
      const finishMaterials = materials && (code !== D.albaLenatus || !best || best.item.controller !== 1);
      const finished = this.p.finishable && (finishMaterials || !pool.length || selected.length >= max || !best || best.score <= 0 ||
        paired && shouldStopPairedUnselect(selected, pool, c => disruptions.has(c.code)));
      if (finished) return this.emit({ cancel: true }, `完成选择 ${code}（已选 ${selected.length} 张）`, code);
      if (!best) this.fail('empty toggle selection without a legal finish');
      if (!selected.length && this.p.cancelable && best.score <= 0 && !materials)
        return this.emit({ cancel: true }, `放弃不利的可取消目标 ${code}`, code);
      return this.emit({ indices: [best.index] }, `${materials ? '素材' : '目标'} ${best.item.code}（效果 ${code}）`, best.item.code);
    }
    if (this.p.opcode === 20) {
      const groups = ranked.map(r => ({ ...r, weight: r.item.tribute ?? 1 }));
      const indices = this.weightedSelection(groups, 0, max, min, true);
      return this.emit({ indices }, `解放素材 ${indices.map(i => pool[i].code).join(',')}`, code);
    }
    if (!best) {
      if (min === 0 && this.p.cards) return this.emit({ indices: [] }, '合法的空选组', code);
      this.fail('empty target selection');
    }
    if (hint === HINT.fieldFirst && this.p.cancelable && !pool.some(c => c.controller === 1))
      return this.emit({ cancel: true }, `转为选择墓地资源 ${code}`, code);
    if (!materials && this.p.cancelable && best.score <= 0) {
      return this.emit({ cancel: true }, `放弃不利的可取消目标 ${code}`, code);
    }
    if (pool.length < min) this.fail('too few candidates for selection');
    const useful = materials ? min : ranked.filter(c => c.score > 0).length;
    const count = Math.min(max, Math.max(min, useful));
    const indices = ranked.slice(0, count).map(r => r.index);
    this.memory.selectedCard = count === 1 ? best.item.code : 0;
    if (count === 1 && best.item.location === EXTRA && fusionSources.has(code) &&
      (hint === HINT.summon || pool.every(c => c.location === EXTRA) && hint !== HINT.send)) this.memory.fusionTarget = best.item.code;
    return this.emit({ indices }, `${materials ? '素材' : '目标'} ${indices.map(i => pool[i].code).join(',')}（效果 ${code}）`, code);
  }

  private weightedSelection(pool: readonly { index: number; score: number; weight: number | readonly number[] }[],
    min: number, max: number, target: number, atLeast: boolean, start: readonly number[] = [0]): number[] {
    if (![min, max, target].every(countIsValid) || max < min) this.fail('invalid material sum bounds');
    const values = (w: number | readonly number[]) => typeof w === 'number' ? [w] : w;
    const memo = new Map<string, { indices: number[]; score: number } | null>();
    const solve = (at: number, total: number, count: number): { indices: number[]; score: number } | null => {
      if (count >= min && (total === target || atLeast && total >= target)) return { indices: [], score: 0 };
      if (at >= pool.length || count >= max || !atLeast && total > target) return null;
      const key = `${at}:${total}:${count}`;
      if (memo.has(key)) return memo.get(key)!;
      const item = pool[at];
      let best = solve(at + 1, total, count);
      for (const weight of values(item.weight)) {
        const next = solve(at + 1, total + weight, count + 1);
        // Prefer one fewer body unless it replaces a protected card.
        const score = item.score - 190 + (next?.score ?? 0);
        if (next && (!best || score >= best.score)) best = { indices: [item.index, ...next.indices], score };
      }
      memo.set(key, best);
      return best;
    };
    const best = start.map(n => solve(0, n, 0)).filter(r => r !== null).sort((a, b) => b.score - a.score)[0];
    if (!best) this.fail('no legal material total');
    return best.indices;
  }

  private selectSum(): Decision {
    const cards = (this.p.cards ?? []).map(c => this.detail(c));
    const mandatory = (this.p.mandatory ?? []).map(c => this.detail(c));
    const weights = (c: Card) => {
      const n = (c.parameter ?? level(c)) >>> 0;
      if (n & 0x80000000) return [n & 0x7fffffff];
      return n >>> 16 ? [n & 0xffff, n >>> 16] : [n & 0xffff];
    };
    const start = mandatory.reduce((sums, c) => [...new Set(sums.flatMap(n => weights(c).map(w => n + w)))], [0]);
    const target = this.p.target;
    if (!countIsValid(target) || this.p.mode !== 0 && this.p.mode !== 1) this.fail('invalid SELECT_SUM target or mode');
    const pool = cards.map((c, index) => ({ index, score: this.materialScore(c, this.memory.source(), mandatory), weight: weights(c) }));
    const total = target;
    if (mandatory.length && (this.p.mode || !this.p.min) && start.includes(total)) return this.emit({ indices: [] }, `已有必选素材满足总和 ${total}`);
    const indices = this.weightedSelection(pool, this.p.mode ? 0 : this.p.min ?? 0, this.p.max || cards.length,
      total, !!this.p.mode, start);
    if (!indices.length && !mandatory.length) this.fail('empty material group');
    return this.emit({ indices }, `选择满足总和 ${total} 的素材`);
  }

  private places(): Decision {
    const places = this.p.places ?? [];
    const count = Math.max(1, this.p.count ?? 1);
    if (!countIsValid(count) || places.length < count) this.fail('insufficient legal places');
    const source = this.memory.source();
    const picks = rank(places, p => {
      if (this.p.opcode === 24) return p.controller === 1 ? 20 + this.foes.filter(c => c.sequence === p.sequence).length : 0;
      if (p.location === MZ && p.sequence >= 5) return source && links.has(source.code) ? 25 : 4;
      if (p.location === SZ) return 12 - 1000 * Number(p.controller === 0 && this.memory.impermColumns.has(p.sequence)) -
        20 * this.foeBackrow.filter(c => c.sequence === 4 - p.sequence && !face(c)).length;
      return 18 - Math.abs(p.sequence - 2);
    }).slice(0, count);
    return this.emit({ indices: picks.map(p => p.index) }, '选择合法区域并保留额外怪兽区');
  }

  private position(): Decision {
    const code = resolvePromptCardCode(this.p);
    const c = this.detail(this.p.card ?? this.cards.find(c => c.controller === 0 && c.code === code) ??
      { code, controller: 0, location: MZ, sequence: 0 });
    const wanted = publicBattlePosition(c, this.cards, this.ownTurn && this.state.turn > 1, !this.foes.length);
    const choices = this.choices();
    const value = [wanted, wanted === ATTACK ? DEFENSE : ATTACK, 8, 2].find(pos => choices.some(o => o.value === pos));
    if (value === undefined) this.fail('no legal monster position');
    return this.emit({ value }, `选择 ${code} 的表示形式 ${value}`, code);
  }

  private counters(): Decision {
    let count = this.p.count;
    const cards = this.p.cards;
    if (!countIsValid(count) || !cards?.length || cards.some(c => !countIsValid(c.available) || c.available > 0xffff))
      this.fail('invalid counter prompt');
    const counts = cards.map(() => 0);
    for (const { index, item } of rank(cards, c => c.controller === 1 ? 50 : 0)) {
      counts[index] = Math.min(count, item.available!);
      count -= counts[index];
    }
    if (count !== 0) this.fail('insufficient counters');
    return this.emit({ counts }, `取除 ${this.p.count} 个指示物`);
  }

  private declarationMatches(card: Card, filters: readonly number[]): boolean {
    if (!filters.length) return true;
    const stack: number[] = [];
    const pop = () => stack.pop() ?? this.fail('malformed card declaration filter');
    for (const word of filters) {
      if (!Number.isSafeInteger(word) || word < -0x80000000 || word > 0xffffffff) this.fail('invalid declaration word');
      const op = word | 0;
      if (op >= 0x40000000 && op <= 0x40000005) {
        const right = pop(), left = pop();
        if (op === 0x40000003 && (!right || left === -0x80000000 && right === -1)) this.fail('invalid declaration division');
        stack.push([(left + right) | 0, (left - right) | 0, Math.imul(left, right),
          (left / right) | 0, Number(!!left && !!right), Number(!!left || !!right)][op - 0x40000000]);
      } else if (op === 0x40000006) {
        stack.push(-pop() | 0);
      } else if (op === 0x40000007) {
        stack.push(Number(!pop()));
      } else if (op === 0x40000100) {
        stack.push(Number(card.code === pop()));
      } else if (op === 0x40000101) {
        const query = pop();
        let matches = false;
        for (let packed = BigInt.asUintN(64, BigInt(card.setcode ?? 0)); packed; packed >>= 16n) {
          const set = Number(packed & 0xffffn);
          if ((set & 0xfff) === (query & 0xfff) && (set & query & 0xf000) === (query & 0xf000)) matches = true;
        }
        stack.push(Number(matches));
      } else if (op >= 0x40000102 && op <= 0x40000104) {
        const stat = [card.type ?? 0, card.race ?? 0, attribute(card)][op - 0x40000102];
        stack.push(Number(!!(stat & pop())));
      } else if ((op & 0xffff0000) === 0x40000000) {
        this.fail(`unsupported declaration operator ${op}`);
      } else {
        stack.push(op);
      }
    }
    if (stack.length !== 1) this.fail('malformed card declaration filter');
    return !!stack[0] && (!card.alias && !((card.type ?? 0) & 0x4000) || card.code === 78734254 || card.code === 13857930);
  }

  answer(): Decision {
    const p = this.p;
    if (p.retry || p.player !== undefined && p.player !== 0) this.fail('native RETRY or wrong prompt owner');
    switch (p.opcode) {
      case 10:
      case 11:
      case 16: return this.command();
      case 12: return this.effectYesNo();
      case 13: return this.confirmation();
      case 14: return this.option();
      case 15:
      case 20:
      case 26: return this.selectCards();
      case 18:
      case 24: return this.places();
      case 19: return this.position();
      case 21:
      case 25: {
        if (!p.cards?.length) this.fail('empty sort group');
        const ordered = rank(p.cards.map(c => this.detail(c)), c => p.opcode === 21
          ? this.activation(c, c.description ?? 0) : this.searchValue(c.code));
        return this.emit({ indices: ordered.map(o => o.index) }, p.opcode === 21 ? '选择连锁顺序' : '优先回收可展开的卡');
      }
      case 22: return this.counters();
      case 23: return this.selectSum();
      case 132: {
        const choices = this.choices();
        const picked = choices.find(o => o.value === 2) ?? choices[0];
        return this.emit({ value: picked.value }, '选择剪刀石头布');
      }
      case 140:
      case 141: {
        const choices = this.choices();
        const count = p.count ?? 1;
        if (!countIsValid(count) || !count || choices.length < count) this.fail('invalid declaration count');
        const stat = p.opcode === 140 ? (c: Card) => c.race ?? 0 : attribute;
        const protect = this.memory.source()?.code === D.mudragon;
        const picks = rank(choices, o => {
          const own = this.board.filter(c => stat(c) & o.value).reduce((n, c) => n + this.keep(c), 0);
          const enemy = this.foes.filter(c => face(c) && (stat(c) & o.value)).length * 60;
          return protect ? own - enemy : enemy - own;
        });
        return this.emit({ indices: picks.slice(0, count).map(o => o.index) }, '按公开场面宣言种族或属性');
      }
      case 142: {
        const cards = p.announceCards ?? [];
        if (!cards.length) this.fail('card declaration has no candidates');
        const best = rank(cards, c => this.foes.some(f => f.code === c.code) ? this.searchValue(c.code) + 250 :
          this.deck.main.includes(c.code) ? this.searchValue(c.code) : 0).find(({ index }) => {
          const printed = this.physical.announceCards?.[index];
          return !!printed && this.declarationMatches(printed, p.filters ?? []);
        });
        if (!best) this.fail('card declaration has no legal candidate');
        const code = this.physical.announceCards?.[best.index]?.code;
        if (!countIsValid(code) || code <= 0 || code >= 0x7fffffff) this.fail('illegal declaration card');
        return this.emit({ value: code }, `宣言卡片 ${best.item.code}`, best.item.code);
      }
      case 143: {
        const best = rank(this.choices(), o => this.foes.filter(c => face(c) && level(c) === Number(o.label)).length)[0];
        return this.emit({ value: best.item.value }, `宣言数字 ${best.item.label}`);
      }
      default: return this.fail(`unsupported opcode ${p.opcode}`);
    }
  }
}

export class DragonmaidPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: DragonmaidDeck;
  private readonly memory = new Memory();

  constructor(deck: DragonmaidDeck) {
    for (const ids of [deck.main, deck.extra, deck.side ?? []]) {
      if (!Array.isArray(ids) || ids.some(id => !countIsValid(id) || id === 0 || id >= 0x7fffffff))
        throw new Error('DragonmaidPilot: invalid deck card ID');
    }
    this.deck = { ...artworkDeck(deck), side: deck.side?.map(artworkCode) };
  }

  answer(state: State, history: readonly NativeMessage[] = []): Decision | null {
    if (!state.prompt) return null;
    if (!countIsValid(state.turn) || ![0, 1].includes(state.turnPlayer) || !countIsValid(state.phase) ||
      !Array.isArray(state.cards) || !Array.isArray(state.lp) || state.lp.length !== 2 ||
      state.lp.some(n => !countIsValid(n))) throw new Error('DragonmaidPilot: invalid visible duel state');
    const view = artworkView(state);
    // Option labels on older transports carry the raw description ID as text.
    if (view.prompt?.opcode === 14) {
      for (const choice of view.prompt.choices ?? []) {
        if (choice.descriptionId === undefined && /^\d+$/.test(choice.label)) choice.descriptionId = artworkDescription(Number(choice.label));
      }
    }
    this.memory.observe(view, history);
    return this.cardPolicy.answer(view, history) ??
      new Policy(view, state.prompt, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'dragonmaid' as const, turn: this.memory.turn, decisions: this.memory.decisions,
      trace: this.memory.trace.map(row => ({ ...row })) };
  }
}
