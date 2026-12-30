import { CardPolicy } from './SharedCardPolicy.ts';
import { isBattleAttackTargetPrompt, REFLECT_DAMAGE_MONSTERS } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicEffectThreatensFieldTarget, sharedCounterRegistry, publicFieldEffectAlreadyNegated, publicMonsterTargetable, publicNegationTargetValue,
  publicProtocolProtection, publicSelectionDetails, PublicConfirmedSelection, PublicNamedNegation,
  type PublicCard, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue, publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget, DRAW_HAND_TRAPS, isDrawTax, standardHandTrapScore, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const TENPAI = {
  // Core Tenpai / Sangen main deck
  paidra: 39931513,         // 天杯龙 白龙 (Lv3 FIRE Dragon)
  chundra: 91810826,        // 天杯龙 中龙 (Lv4 FIRE Dragon Tuner)
  fadra: 65326118,          // 天杯龙 发龙 (Lv3 FIRE Dragon)
  genroku: 23657016,        // 幻禄之天杯龙 (Lv3 FIRE Dragon)
  summoning: 30336082,      // 杯满的灿幻庄 (Field Spell)
  kaimen: 66730191,         // 灿幻开门 (Quick-Play Spell)
  // Core Tenpai / Dragon Synchro & Link Extra deck
  bident: 82570174,         // 灿幻升龙 双叉戟龙军王 (Lv7 FIRE Dragon Synchro Tuner)
  transcendent: 18969888,   // 灿幻超龙 三超戟龙军王 (Lv10 FIRE Dragon Synchro)
  trident: 39402797,        // 三叉戟龙军王 (Lv10 FIRE Dragon Synchro)
  blackRose: 73580471,      // 黑蔷薇龙 (Lv7 FIRE Dragon Synchro)
  moonlight: 33698022,      // 月华龙 黑蔷薇 (Lv7 LIGHT Dragon Synchro)
  samurai: 40509732,        // 鬼动武者 (Lv7 EARTH Machine Synchro)
  baronne: 84815190,        // 鲜花女男爵 (Lv10 WIND Warrior Synchro)
  chengying: 96633955,      // 相剑大公-承影 (Lv10 WATER Wyrm Synchro)
  spheres: 24361622,        // 天球之圣刻印 (Link-2 LIGHT Dragon)
  hiita: 48815792,          // 灼热之火灵使 希塔 (Link-2 FIRE Spellcaster)
  promethean: 2772337,      // 赐炎之咎姬 (Link-3 FIRE Fiend)
  spLittleKnight: 29301450, // S:P小夜骑士 (Link-2 DARK Warrior)
  // Handtraps, Board-Breakers & Secondary Engines
  maxx: 23434538,           // 增殖的G
  ash: 14558127,            // 灰流丽
  veiler: 97268402,         // 效果遮蒙者
  ogre: 59438930,           // 幽鬼兔
  droll: 94145021,          // 小丑与锁鸟
  nibiru: 27204311,         // 原始生命态 尼比鲁
  imperm: 10045474,         // 无限泡影
  called: 24224830,         // 墓穴的指名者
  crossout: 65681983,       // 抹杀之指名者
  duster: 18144506,         // 鹰身女妖的羽毛扫
  heavyStorm: 19613556,     // 大风暴
  lightningStorm: 14532163, // 闪电风暴
  raigeki: 12580477,        // 雷击
  darkHole: 53129443,       // 黑洞
  droplet: 24299458,        // 禁忌的一滴
  talents: 25311006,        // 三战之才
  prosperity: 84211599,     // 金满而谦虚之壶
  terraforming: 73628505,   // 星球改造
  magnamhut: 33854624,      // 深渊之兽 玛格巨龙
  druiswurm: 6637331,       // 深渊之兽 德鲁伊鳞虫
  fuwalos: 42141493,        // 欢聚友伴·茸茸长尾山雀
} as const;

const C = TENPAI;
const DECK = 1, HAND = 2, MZ = 4, SZ = 8, GY = 16, BANISHED = 32, EXTRA = 64;
const MONSTER = 0x1, SPELL = 0x2, TRAP = 0x4;
const SYNCHRO = 0x2000, LINK = 0x4000000, TUNER = 0x1000, EXTRA_TYPES = 0x40 | 0x2000 | 0x800000 | 0x4000000;
const MAIN1 = 4, BATTLE_START = 8, BATTLE_STEP = 16, DAMAGE = 32, DAMAGE_CAL = 64, BATTLE = 128, MAIN2 = 256, END = 512;

const H = {
  release: 500, discard: 501, destroy: 502, banish: 503, grave: 504, bounce: 505,
  hand: 506, deck: 507, special: 509, synchro: 512, xyz: 513, faceup: 514, equip: 518, control: 520, toField: 527, attack: 549, fieldFirst: 575,
};
const L = {
  activate: '发动', chain: '连锁发动', pass: '不连锁／继续', normal: '通常召唤', special: '特殊召唤',
  repos: '改变表示形式', setMonster: '覆盖怪兽', setSpell: '覆盖魔法／陷阱', attack: '攻击',
  battle: '进入战斗阶段', main2: '进入主要阶段 2', end: '结束回合', shuffle: '洗切手牌',
};

const TENPAI_MONSTERS = new Set<number>([C.paidra, C.chundra, C.fadra, C.genroku]);
const FIRE_DRAGON_SYNCHROS = new Set<number>([C.bident, C.transcendent, C.trident, C.blackRose]);
const DRAGON_SYNCHROS = new Set<number>([C.bident, C.transcendent, C.trident, C.blackRose, C.moonlight]);
const HANDTRAPS = new Set<number>([C.maxx, C.ash, C.veiler, C.ogre, C.droll, C.nibiru, C.imperm, C.fuwalos]);
const BOARD_BREAKERS = new Set<number>([C.duster, C.heavyStorm, C.lightningStorm, C.raigeki, C.darkHole, C.droplet, C.talents]);
const SETTABLE_INTERACTION = new Set<number>([C.imperm, C.called, C.crossout, C.droplet]);
const BYSTIALS = new Set<number>([C.magnamhut, C.druiswurm]);

// Exact Lua Stringid descriptions for Battle Phase Synchro effects
const PAIDRA_BP_SYNCHRO_DESC = 50091196 * 16 + 1;
const CHUNDRA_BP_SYNCHRO_DESC = 91810826 * 16 + 2;
const FADRA_BP_SYNCHRO_DESC = 65326118 * 16 + 2;
const BP_SYNCHRO_DESCS = new Set<number>([PAIDRA_BP_SYNCHRO_DESC, CHUNDRA_BP_SYNCHRO_DESC, FADRA_BP_SYNCHRO_DESC]);

type Card = PublicCard & {
  sequence: number;
  alias?: number; renamed?: boolean; defense?: number; baseAttack?: number; description?: number;
  link?: number; linkMarker?: number; tribute?: number; parameter?: number; available?: number;
  direct?: boolean; forced?: boolean; disabled?: boolean; setcode?: number | string; counters?: Record<string, number>;
  overlaySequence?: number; specialSummoned?: boolean; equipped?: boolean; equippedTo?: PublicTarget; equipTarget?: PublicTarget;
};
type Choice = { label: string; value: number; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; kind?: string; player?: number; retry?: boolean; description?: number; code?: number; card?: Card;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; timing?: number[]; min?: number; max?: number; count?: number; counterType?: number;
  mode?: number; target?: number; forced?: boolean; finishable?: boolean; cancelable?: boolean;
  filters?: number[]; announceCards?: Card[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  fault?: string | null; counts?: Record<string, number>[];
};
type Message = { opcode?: number; raw?: string; [key: string]: unknown };
type ChainEntry = PublicEffect & {
  index: number;
  player: number;
  code: number;
  target?: PublicTarget | null; impermColumn?: number; destroyed?: number;
  negated?: boolean;
};
type Decision = {
  program: 'tenpai';
  reason: string;
  answer: Record<string, unknown>;
};

class Memory {
  turn = 0;
  lastActionCode = 0;
  lastActionDesc = 0;
  lastActionLoc = 0;
  lastActionSeq = -1;
  lastAttacker?: Card;
  directLocked = false;
  halfDamage = false;
  drawLocked = false;
  drawTaxes = new Map<number, number>();
  taxedSummons = 0;
  summonOrigins = new Map<number, number>();
  pendingDraws = 0;
  attackCounts = new Map<string, number>();
  bonusAttacks = new Map<number, number>();
  equipped = new Map<string, string>();
  impermColumns = new Set<number>();
  setBackrow = new Set<string>();
  calledTarget?: PublicTarget & { code: number };
  calledCode?: number;
  attackDeclarationsThisTurn = 0;
  attackedKeys = new Set<string>();
  dragonLockedTurn = -1;
  normalUsed = false;
  solving = 0;
  usedPaidraSearchTurn = 0;
  usedChundraDeckSSTurn = 0;
  usedFadraReviveTurn = 0;
  usedSummoningSearchTurn = 0;
  usedKaimenTurn = 0;
  usedProsperityTurn = 0;
  usedBidentDuel = false;
  usedTranscendentDuel = false;
  chain: ChainEntry[] = [];
  attackingCard: { controller: number; sequence: number; code: number; attack: number } | null = null;
  attackTarget: { controller: number; sequence: number; code: number } | null = null;
  namedNegations = new PublicNamedNegation();
  confirmedSelections = new PublicConfirmedSelection();
  processedMessages = 0;
  retryGuard = new Map<string, number>();

  drawCost(loc: number) {
    const zoneTax = loc === DECK || loc === EXTRA ? C.fuwalos : loc === HAND ? DRAW_HAND_TRAPS.purulia :
      loc === GY || loc === BANISHED ? DRAW_HAND_TRAPS.nyalus : 0;
    return this.drawLocked ? 0 : (this.drawTaxes.get(C.maxx) ?? 0) + (this.drawTaxes.get(zoneTax) ?? 0);
  }

  resetTurn(turn: number) {
    if (this.turn !== turn) {
      this.turn = turn;
      this.chain = [];
      this.normalUsed = false;
      this.solving = 0;
      this.attackingCard = null;
      this.attackTarget = null;
      this.attackDeclarationsThisTurn = 0;
      this.attackedKeys.clear();
      this.attackCounts.clear();
      this.lastAttacker = undefined;
      this.directLocked = this.halfDamage = this.drawLocked = false;
      this.drawTaxes.clear();
      this.summonOrigins.clear();
      this.taxedSummons = this.pendingDraws = 0;
      this.bonusAttacks.clear();
      this.impermColumns.clear();
      this.calledTarget = this.calledCode = undefined;
      this.retryGuard.clear();
    }
  }
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)) >>> 0;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '0' + hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  return out;
}

function cardKey(c?: { controller?: number; location?: number; sequence?: number; code?: number } | null): string {
  if (!c) return '';
  return `${c.controller ?? -1}:${c.location ?? 0}:${c.sequence ?? -1}:${c.code ?? 0}`;
}

function zoneKey(c: PublicTarget): string {
  return `${c.controller}:${c.location}:${c.sequence}`;
}

function disabled(c: Card): boolean {
  return !!(c.disabled || (c.status ?? 0) & 1);
}

const LOVING_DEFENDER = 47172959;
const equippedMikanko = new Set([18377261, 54862960, 6327734]);
const knownFire = new Set<number>([C.ash, C.hiita, C.promethean]);
const protectedTerminal = new Set<number>([C.baronne, C.transcendent, C.trident, C.spheres, C.chengying, C.spLittleKnight]);

function isFaceUp(c?: Card | null): boolean {
  return !!c && ((c.position ?? 0) & 0x5) !== 0;
}

function isAttackPos(c?: Card | null): boolean {
  return !!c && ((c.position ?? 1) & 0x3) !== 0;
}

function isMonster(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & MONSTER) !== 0;
}

function isSpell(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & SPELL) !== 0;
}

function isTrap(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & TRAP) !== 0;
}

function isSynchro(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & SYNCHRO) !== 0;
}

function isLink(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & LINK) !== 0;
}

function isTuner(c?: Card | null): boolean {
  return !!c && ((c.type ?? 0) & TUNER) !== 0;
}

function isFireDragon(c?: Card | null): boolean {
  if (!c) return false;
  if (TENPAI_MONSTERS.has(c.code) || FIRE_DRAGON_SYNCHROS.has(c.code)) return true;
  return (c.attribute ?? 0) === 0x04 && (c.race ?? 0) === 0x2000;
}

function isDragon(c?: Card | null): boolean {
  if (!c) return false;
  if (TENPAI_MONSTERS.has(c.code) || DRAGON_SYNCHROS.has(c.code) || c.code === C.spheres || BYSTIALS.has(c.code)) return true;
  return (c.race ?? 0) === 0x2000;
}

function isBattlePhase(phase: number): boolean {
  return phase === BATTLE_START || phase === BATTLE_STEP || phase === DAMAGE || phase === DAMAGE_CAL || phase === BATTLE;
}

function isMainPhase(phase: number): boolean {
  return phase === MAIN1 || phase === MAIN2;
}

function effectiveAtk(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.attack ?? c.baseAttack ?? 0);
}

function effectiveDef(c?: Card | null): number {
  if (!c) return 0;
  return Math.max(0, c.defense ?? 0);
}

function battleStat(c?: Card | null): number {
  if (!c) return 0;
  if (!isFaceUp(c)) return 1500;
  return isAttackPos(c) ? effectiveAtk(c) : effectiveDef(c);
}

function descIndex(code: number, desc?: number): number {
  if (!desc || desc < 16) return desc ?? 0;
  const base = code * 16;
  if (desc >= base && desc < base + 16) return desc - base;
  return desc;
}

function integer(x: unknown): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= 0;
}

class Engine {
  private readonly prompt: Prompt;
  private readonly cards: Card[];
  private readonly ownMZ: Card[];
  private readonly ownSZ: Card[];
  private readonly ownHand: Card[];
  private readonly ownGY: Card[];
  private readonly ownExtra: Card[];
  private readonly oppMZ: Card[];
  private readonly oppSZ: Card[];
  private readonly oppGY: Card[];
  private readonly oppBanished: Card[];

  constructor(
    private readonly state: State,
    private readonly rawState: State,
    private readonly memory: Memory,
    private readonly deck: { main: number[]; extra: number[] },
  ) {
    this.prompt = state.prompt!;
    this.cards = state.cards ?? [];
    this.ownMZ = this.cards.filter(c => c.controller === 0 && c.location === MZ);
    this.ownSZ = this.cards.filter(c => c.controller === 0 && c.location === SZ);
    this.ownHand = this.cards.filter(c => c.controller === 0 && c.location === HAND);
    this.ownGY = this.cards.filter(c => c.controller === 0 && c.location === GY);
    this.ownExtra = this.cards.filter(c => c.controller === 0 && c.location === EXTRA);
    this.oppMZ = this.cards.filter(c => c.controller === 1 && c.location === MZ);
    this.oppSZ = this.cards.filter(c => c.controller === 1 && c.location === SZ);
    this.oppGY = this.cards.filter(c => c.controller === 1 && c.location === GY);
    this.oppBanished = this.cards.filter(c => c.controller === 1 && c.location === BANISHED);
  }

  private ownDeckCount(): number {
    return this.state.counts?.[0]?.deck ?? this.state.counts?.[0]?.['1'] ?? 20;
  }

  private oppHandCount(): number {
    return this.state.counts?.[1]?.hand ?? this.state.counts?.[1]?.['2'] ?? 0;
  }

  private hasFaceUpSummoning(): boolean {
    return this.ownSZ.some(s => s.code === C.summoning && isFaceUp(s));
  }

  private hasOwnFaceUpCard(): boolean {
    return this.ownMZ.some(isFaceUp) || this.ownSZ.some(isFaceUp);
  }

  private hasOwnFireDragonOnField(): boolean {
    return this.ownMZ.some(m => isFaceUp(m) && isFireDragon(m));
  }

  private hasOwnTenpaiInHand(): boolean {
    return this.ownHand.some(h => TENPAI_MONSTERS.has(h.code));
  }

  private hasOwnFireDragonInGY(): boolean {
    return this.ownGY.some(g => TENPAI_MONSTERS.has(g.code) || FIRE_DRAGON_SYNCHROS.has(g.code));
  }

  private hasOwnLv4OrLowerFireDragonInGY(): boolean {
    return this.ownGY.some(g => TENPAI_MONSTERS.has(g.code));
  }

  private isDragonLocked(): boolean {
    return this.memory.dragonLockedTurn === this.state.turn;
  }

  private hasPaidraProtection(): boolean {
    return this.ownMZ.some(m => m.code === C.paidra && isFaceUp(m) && !disabled(m));
  }

  private hasFadraProtection(): boolean {
    return this.ownMZ.some(m => m.code === C.fadra && isFaceUp(m) && !disabled(m));
  }

  private hasTranscendentOnField(): boolean {
    return this.ownMZ.some(m => m.code === C.transcendent && isFaceUp(m));
  }

  private oppMaxBattleStat(): number {
    let best = 0;
    for (const m of this.oppMZ) {
      best = Math.max(best, battleStat(m));
    }
    return best;
  }

  private oppAttackCount(): number {
    return this.oppMZ.filter(m => isFaceUp(m) && isAttackPos(m)).length;
  }

  private oppNegateThreatCount(): number {
    let count = 0;
    for (const m of this.oppMZ) {
      if (!isFaceUp(m)) continue;
      if (m.disabled) continue;
      const val = publicNegationTargetValue(m);
      if (val >= 70 || effectiveAtk(m) >= 2400) count++;
    }
    return count;
  }

  private ownUnattackedTenpaiCount(): number {
    return this.ownMZ.filter(m => isFaceUp(m) && isAttackPos(m) && !this.memory.attackedKeys.has(cardKey(m))).length;
  }

  private utilityFrame(): UtilityFrame {
    return {
      turn: this.state.turn,
      turnPlayer: this.state.turnPlayer,
      phase: this.state.phase,
      lp: this.state.lp,
      cards: this.cards,
      chains: this.memory.chain,
      used: new Set<string>(),
      plannedSpecialSummons: this.hasOwnFireDragonOnField() || this.hasOwnTenpaiInHand() || this.ownHand.some(h => h.code === C.kaimen || h.code === C.summoning),
    };
  }

  private resolveCard(ref?: Card | null): Card | undefined {
    if (!ref) return undefined;
    const full = this.cards.find(
      c => c.controller === ref.controller && c.location === ref.location && c.sequence === ref.sequence,
    );
    if (!full) return ref;
    return {
      ...full,
      description: ref.description ?? full.description,
      direct: ref.direct ?? full.direct,
      parameter: ref.parameter ?? full.parameter,
      tribute: ref.tribute ?? full.tribute,
    };
  }

  private decide(reason: string, answer: Record<string, unknown>, trackCard?: Card | null, trackDesc?: number): Decision {
    if (trackCard) {
      this.memory.lastActionCode = trackCard.code;
      this.memory.lastActionLoc = trackCard.location ?? 0;
      this.memory.lastActionSeq = trackCard.sequence ?? -1;
      this.memory.lastActionDesc = trackDesc ?? trackCard.description ?? 0;
      if (trackCard.code === C.called && [10, 11, 12, 16].includes(this.prompt.opcode)) {
        const frame = this.utilityFrame();
        const rev = calledRevivalTargetInstance(trackCard, frame);
        this.memory.calledTarget = rev;
        this.memory.calledCode =
          drawInterruptionCounterTarget(trackCard, frame) ??
          calledEffectTarget(trackCard, frame) ??
          rev?.code;
      }
    }
    return { program: 'tenpai', reason, answer };
  }

  answer(): Decision {
    if (this.prompt.retry || this.prompt.player !== undefined && this.prompt.player !== 0)
      throw new Error('TenpaiPilot: invalid prompt owner or native RETRY');
    const op = this.prompt.opcode;
    switch (op) {
      case 10: return this.selectBattle();
      case 11: return this.selectIdle();
      case 12: return this.selectEffectYn();
      case 13: return this.selectYesNo();
      case 14: return this.selectOption();
      case 15: return this.selectCards();
      case 16: return this.selectChain();
      case 18: return this.selectPlace();
      case 19: return this.selectPosition();
      case 20: return this.selectCards(); // MSG_SELECT_TRIBUTE
      case 21: return this.selectOrder(); // MSG_SORT_CHAIN
      case 22: return this.selectCounter();
      case 23: return this.selectSum();
      case 24: return this.selectPlace(); // MSG_SELECT_DISFIELD
      case 25: return this.selectOrder();
      case 26: return this.selectCards(); // MSG_SELECT_UNSELECT_CARD
      case 140: return this.announceRaceOrAttrib();
      case 141: return this.announceRaceOrAttrib();
      case 142: return this.announceCard();
      case 143: return this.announceNumber();
      default: throw new Error(`TenpaiPilot: unsupported native opcode ${op}`);
    }
  }

  // ==================== IDLE (MAIN PHASE 1 / 2) ====================

  private selectIdle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) throw new Error(`TenpaiPilot: empty native command prompt ${this.prompt.opcode}`);

    const isTurn1 = this.state.turn === 1;
    const isMain1 = this.state.phase === MAIN1;
    const isMain2 = this.state.phase === MAIN2;

    let best: { choice: Choice; score: number; reason: string } | null = null;
    const consider = (choice: Choice, score: number, reason: string) => {
      if (!best || score > best.score) best = { choice, score, reason };
    };

    for (const ch of choices) {
      const lbl = ch.label;
      const card = this.resolveCard(ch.card);
      const desc = ch.descriptionId ?? ch.card?.description;
      const code = card?.code ?? 0;

      if (lbl === L.shuffle) continue;

      if (lbl === L.battle) {
        // Enter Battle Phase whenever we have lethal/attackers on Main 1 (turn >= 2)
        if (!isTurn1 && isMain1 && this.ownMZ.some(m => isFaceUp(m) && isAttackPos(m))) {
          if (this.battleLethal()) {
            consider(ch, 2100, 'enter-battle-confirmed-lethal');
            continue;
          }
          // Score below board breakers & main starters, above setting traps/doing nothing
          const hasKaimenInHand = this.ownHand.some(h => h.code === C.kaimen);
          const hasTenpai = this.ownMZ.some(m => isFaceUp(m) && (TENPAI_MONSTERS.has(m.code) || DRAGON_SYNCHROS.has(m.code)));
          const base = hasTenpai ? 480 : 320;
          consider(ch, base + (hasKaimenInHand ? 35 : 0), 'enter-battle-otk');
        }
        continue;
      }

      if (lbl === L.end) {
        consider(ch, 10, 'end-turn');
        continue;
      }

      if (lbl === L.activate && card) {
        const s = this.scoreMainActivate(card, desc);
        const cost = this.summonOrigin(card, desc);
        const score = s.score - (cost ? this.summonPenalty(cost) : 0);
        if (score > 0) consider(ch, score, s.reason);
        continue;
      }

      if (lbl === L.normal && card) {
        const s = this.scoreNormalSummon(card);
        if (s.score > 0) consider(ch, s.score, s.reason);
        continue;
      }

      if (lbl === L.special && card) {
        const s = this.scoreMainSpecialSummon(card);
        const score = s.score - this.summonPenalty(card.location);
        if (score > 0) consider(ch, score, s.reason);
        continue;
      }

      if (lbl === L.repos && card) {
        // Switch own Tenpai/Synchro to Attack Position on Main 1 when going for battle
        if (!isTurn1 && isMain1 && !isAttackPos(card) && (TENPAI_MONSTERS.has(code) || effectiveAtk(card) >= 1500)) {
          consider(ch, 560, `repos-atk-${code}`);
        } else if ((isTurn1 || isMain2) && isAttackPos(card) && effectiveAtk(card) <= 1000 && effectiveDef(card) > effectiveAtk(card)) {
          consider(ch, 80, `repos-def-${code}`);
        }
        continue;
      }

      if (lbl === L.setSpell && card) {
        // Set defensive traps/quick-plays on Turn 1 or Main 2 (NOT before Lightning Storm!)
        const hasLightningStormInHand = this.ownHand.some(h => h.code === C.lightningStorm) && !this.hasOwnFaceUpCard() && (this.oppMZ.length + this.oppSZ.length > 0);
        if (hasLightningStormInHand && isMain1 && !isTurn1) continue;
        if (isTurn1 || isMain2 || (isMain1 && !this.hasOwnTenpaiInHand() && this.ownMZ.length === 0)) {
          if (SETTABLE_INTERACTION.has(code)) {
            // Keep 1 Imperm in hand only if we have no field; if we have field, set Imperm!
            if (code === C.imperm && this.ownMZ.length === 0 && this.ownSZ.length === 0) continue;
            consider(ch, isMain2 || isTurn1 ? 140 : 60, `set-backrow-${code}`);
          } else if (code === C.kaimen && isTurn1 && !this.ownSZ.some(s => s.code === C.kaimen)) {
            // Setting Kaimen on Turn 1 allows emergency defense on opponent's Battle Phase
            consider(ch, 95, 'set-kaimen-t1');
          }
        }
        continue;
      }

      if (lbl === L.setMonster && card) {
        // Never set monsters unless Turn 1 with zero Tenpai plays and only a handtrap we don't want to NS
        if (isTurn1 && this.ownMZ.length === 0 && !this.hasOwnTenpaiInHand() && !HANDTRAPS.has(code)) {
          consider(ch, 30, `set-monster-${code}`);
        }
        continue;
      }
    }

    const picked = best ?? { choice: choices[0]!, score: 0, reason: 'idle-default' };
    if (picked.choice.card?.code === C.kaimen && picked.choice.label === L.activate) {
      this.memory.usedKaimenTurn = this.state.turn;
    }
    if (picked.choice.card?.code === C.summoning && picked.choice.label === L.activate && picked.choice.card.location === SZ) {
      this.memory.usedSummoningSearchTurn = this.state.turn;
    }
    if (picked.choice.card?.code === C.prosperity && picked.choice.label === L.activate) {
      this.memory.usedProsperityTurn = this.state.turn;
    }
    return this.decide(picked.reason, { value: picked.choice.value }, picked.choice.card, picked.choice.descriptionId);
  }

  private scoreMainActivate(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location;
    const isTurn1 = this.state.turn === 1;
    const isMain1 = this.state.phase === MAIN1;
    const isMain2 = this.state.phase === MAIN2;

    if (loc === SZ && this.memory.impermColumns.has(card.sequence)) return { score: -30, reason: 'avoid-imperm-column' };
    // NEVER randomly dump handtraps in our own Main Phase!
    if (HANDTRAPS.has(code) && loc === HAND) return { score: -100, reason: 'hold-handtrap' };

    // 1. Board Breakers FIRST on Main 1 (going second / Turn >= 2)
    if (!isTurn1 && isMain1) {
      // Lightning Storm must be activated BEFORE placing any face-up card!
      if (code === C.lightningStorm && !this.hasOwnFaceUpCard() && (this.oppSZ.length > 0 || this.oppAttackCount() > 0)) {
        return { score: 1120, reason: 'breaker-lightning-storm' };
      }
      // Harpie's Feather Duster when opponent has backrow
      if (code === C.duster && this.oppSZ.length > 0) {
        return { score: 1100, reason: 'breaker-duster' };
      }
      // Heavy Storm when opponent has backrow and we don't lose face-up Summoning
      if (code === C.heavyStorm && this.oppSZ.length > 0 && !this.hasFaceUpSummoning() && this.ownSZ.length <= this.oppSZ.length) {
        return { score: 1080, reason: 'breaker-heavy-storm' };
      }
      // Raigeki when opponent has monsters
      if (code === C.raigeki && this.oppMZ.length > 0) {
        return { score: 1050, reason: 'breaker-raigeki' };
      }
      // Dark Hole when opponent has monsters and we have no monsters yet
      if (code === C.darkHole && this.oppMZ.length > 0 && this.ownMZ.length === 0) {
        return { score: 1040, reason: 'breaker-dark-hole' };
      }
      // Forbidden Droplet when opponent has dangerous effect monsters and we have spare non-starter cards
      if (code === C.droplet && this.oppNegateThreatCount() > 0) {
        if (this.hasDropletPayment(card)) {
          return { score: 980, reason: 'breaker-droplet-main' };
        }
      }
      // Triple Tactics Talent
      if (code === C.talents) {
        return { score: 960, reason: 'breaker-talents' };
      }
    }

    // Pot of Prosperity (only when we need starters, e.g., no Paidra/Chundra/Summoning/Kaimen)
    if (code === C.prosperity && loc === HAND) {
      const hasStarter = this.ownHand.some(h => h.code === C.paidra || h.code === C.summoning || h.code === C.kaimen || h.code === C.genroku);
      if (!hasStarter) return { score: 990, reason: 'prosperity-dig-starter' };
      if (isTurn1) return { score: 910, reason: 'prosperity-t1' };
      // Warning: Prosperity halves opponent's damage for the rest of the turn! Avoid if we can OTK!
      return { score: -50, reason: 'skip-prosperity-preserve-otk' };
    }

    // Terraforming -> ALWAYS search Sangen Summoning before summoning monsters!
    if (code === C.terraforming && loc === HAND) {
      if (!this.hasFaceUpSummoning() && !this.ownHand.some(h => h.code === C.summoning)) {
        return { score: 970, reason: 'terraforming-summoning' };
      }
      return { score: 200, reason: 'terraforming-thin' };
    }

    // 2. Sangen Summoning (Field Spell): activate from hand BEFORE monsters so FIRE Dragons are unaffected in MP1!
    if (code === C.summoning && loc === HAND) {
      if (!this.hasFaceUpSummoning()) {
        return { score: 950, reason: 'play-sangen-summoning' };
      }
      return { score: -20, reason: 'already-have-summoning' };
    }
    // Sangen Summoning search effect on field
    if (code === C.summoning && loc === SZ) {
      if (this.ownHand.length >= 1) {
        return { score: 920, reason: 'summoning-search' };
      }
      return { score: -20, reason: 'summoning-no-discard' };
    }

    // 3. Tenpai Dragon Chundra hand SS (when we have a FIRE Dragon on field)
    if (code === C.chundra && loc === HAND && this.hasOwnFireDragonOnField()) {
      return { score: 850, reason: 'chundra-hand-ss' };
    }

    // 4. Tenpai Dragon Genroku on field: tribute self ONLY if we don't already have a 4+3 Synchro pair!
    if (code === C.genroku && loc === MZ) {
      const genrokuIsTuner = isTuner(card);
      const hasLv3Partner = this.ownMZ.some(m => m !== card && (m.code === C.paidra || m.code === C.fadra))
        || this.ownHand.some(h => h.code === C.paidra || h.code === C.fadra);
      if (genrokuIsTuner && (card.level ?? 3) === 4 && hasLv3Partner) {
        return { score: -20, reason: 'keep-genroku-lv4-tuner' };
      }
      if (isMain1 || isTurn1) {
        return { score: 870, reason: 'genroku-tribute-summon' };
      }
      return { score: -10, reason: 'genroku-hold-m2' };
    }

    // 5. Sangen Kaimen in Main Phase:
    // ONLY activate in Main Phase if:
    // (a) Turn 1 and we need a starter/2nd dragon for Hieratic Spheres
    // (b) Main 1 and we have NO Tenpai monster on field AND no Paidra/Genroku/Fadra to normal summon
    // Otherwise SAVE Kaimen for Battle Phase where it applies BOTH effects!
    if (code === C.kaimen && (loc === HAND || loc === SZ)) {
      const hasNormalableTenpai = !this.memory.normalUsed && this.ownHand.some(h => TENPAI_MONSTERS.has(h.code));
      if (isTurn1) {
        if (this.ownMZ.length < 2 && !this.ownMZ.some(m => m.code === C.spheres)) {
          return { score: 820, reason: 'kaimen-t1-setup' };
        }
        return { score: -20, reason: 'kaimen-save-t1' };
      }
      if (isMain1) {
        if (!this.hasOwnFireDragonOnField() && !hasNormalableTenpai) {
          return { score: 890, reason: 'kaimen-mp1-find-starter' };
        }
        // If Sangen Summoning is up (MP1 immunity!) and opponent has interaction (monsters/backrow),
        // use Kaimen in MP1 to reach 4+3 -> Bident -> Transcendent BEFORE entering Battle Phase!
        const oppHasInteraction = this.oppMZ.length > 0 || this.oppSZ.length > 0;
        const hasSynchroPairOnBoard = this.ownMZ.some(m => isTuner(m) && isFireDragon(m)) && this.ownMZ.some(m => !isTuner(m) && isFireDragon(m));
        if (this.hasFaceUpSummoning() && oppHasInteraction && !this.hasTranscendentOnField() && !hasSynchroPairOnBoard && this.hasOwnFireDragonOnField()) {
          return { score: 840, reason: 'kaimen-mp1-summoning-climb' };
        }
        return { score: -10, reason: 'kaimen-hold-for-bp' };
      }
      return { score: -20, reason: 'kaimen-hold-m2' };
    }

    // 6. Bystials (Magnamhut / Druiswurm) from hand
    if (BYSTIALS.has(code) && loc === HAND) {
      if (isTurn1 && this.ownMZ.length < 2) return { score: 780, reason: `bystial-ss-${code}` };
      if (!isTurn1 && isMain1) return { score: 760, reason: `bystial-ss-${code}` };
      return { score: -10, reason: 'bystial-hold' };
    }

    // 7. Baronne de Fleur destroy 1 card on Main Phase
    if (code === C.baronne && loc === MZ) {
      const d = descIndex(code, desc);
      // d === 0 is usually destroy 1 card on field; d === 2 is standby tag-out
      if (d === 0 && (this.oppMZ.length > 0 || this.oppSZ.length > 0)) {
        return { score: 880, reason: 'baronne-pop-opp' };
      }
      return { score: -20, reason: 'baronne-hold' };
    }

    // 8. Hiita / Promethean Princess on field
    if (code === C.hiita && loc === MZ && this.hiitaTargets().length && this.hasMonsterSpace()) {
      return { score: 810, reason: 'hiita-steal-fire' };
    }
    if (code === C.promethean && loc === MZ && this.hasOwnFireDragonInGY() && this.hasMonsterSpace()) {
      return { score: 830, reason: 'promethean-revive-fire' };
    }

    // 9. Called by the Grave / Crossout in Main Phase: hold for chain unless opponent has threatening GY card
    if (code === C.called || code === C.crossout) {
      return { score: -30, reason: 'hold-called-crossout' };
    }

    return { score: -10, reason: `idle-skip-${code}` };
  }

  private scoreNormalSummon(card: Card): { score: number; reason: string } {
    const code = card.code;
    const isTurn1 = this.state.turn === 1;
    const isMain2 = this.state.phase === MAIN2;

    if (isMain2) {
      // Only NS in Main 2 if we can make Spheres/Baronne/SP
      if (TENPAI_MONSTERS.has(code) && this.ownMZ.length >= 1) return { score: 260, reason: `ns-m2-${code}` };
      return { score: -20, reason: 'skip-ns-m2' };
    }

    // Paidra is the #1 Normal Summon starter (searches Summoning or Kaimen!)
    if (code === C.paidra) return { score: 860, reason: 'ns-paidra' };
    // Fadra when GY has a FIRE Dragon to revive
    if (code === C.fadra && this.hasOwnLv4OrLowerFireDragonInGY()) return { score: 840, reason: 'ns-fadra-revive' };
    // Genroku (can tribute self to summon Paidra from Deck!)
    if (code === C.genroku) return { score: 830, reason: 'ns-genroku' };
    // Chundra (if no other Tenpai in hand, NS Chundra and crash/attack into BP!)
    if (code === C.chundra) return { score: 800, reason: 'ns-chundra' };
    // Fadra even with empty GY (still a FIRE Dragon to enable hand Chundra / BP plays)
    if (code === C.fadra) return { score: 770, reason: 'ns-fadra' };

    // On Turn 1 with no Tenpai, don't waste Ash/Maxx C as normal summon
    if (isTurn1) return { score: -50, reason: 'no-ns-handtrap-t1' };
    // Going second with a Lv7 non-Tuner on board & legal Lv10 Synchro in Extra Deck
    if (isTuner(card) && (card.level ?? 0) === 3 && this.canMakeLv10WithTuner(card)) {
      return { score: 620, reason: 'ns-tuner-for-lv10' };
    }
    return { score: -40, reason: `skip-ns-${code}` };
  }

  private canMakeLv10WithTuner(tunerCard: Card): boolean {
    const lv7NonTuners = this.ownMZ.filter(
      m => isFaceUp(m) && (m.level ?? 0) === 7 && !isTuner(m) && m.code !== C.bident,
    );
    if (!lv7NonTuners.length) return false;
    const dragonTuner = isDragon(tunerCard);
    const hasLv7NonTunerDragon = lv7NonTuners.some(isDragon);
    const dragonOnlySynchros = new Set<number>([C.transcendent, C.trident]);
    const genericLv10 = new Set<number>([C.baronne, C.chengying]);
    const compatible = (code: number, c?: Card) => {
      if (this.isDragonLocked() && !isDragon(c ?? { code, controller: 0, location: EXTRA, sequence: 0 })) return false;
      if (dragonOnlySynchros.has(code)) return dragonTuner && hasLv7NonTunerDragon;
      if (c) return isSynchro(c) && (c.level ?? 0) === 10;
      return genericLv10.has(code);
    };
    if (this.ownExtra.length > 0) return this.ownExtra.some(e => compatible(e.code, e));
    if (this.deck.extra.length > 0) {
      const outside = this.cards.filter(c => c.controller === 0 && c.location !== EXTRA).map(c => c.code);
      return this.deck.extra.some(code => {
        const copies = this.deck.extra.filter(x => x === code).length;
        const used = outside.filter(x => x === code).length;
        return copies > used && compatible(code);
      });
    }
    return !this.isDragonLocked();
  }

  private blackRoseWorth() {
    const enemy = [...this.oppMZ, ...this.oppSZ];
    if (enemy.length < 2 || this.battleLethal()) return false;
    const gain = enemy.reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c, undefined,
      { ...this.utilityFrame(), mode: 'destroy' })), 0);
    const loss = [...this.ownMZ, ...this.ownSZ].reduce((sum, c) => sum +
      (protectedTerminal.has(c.code) && isFaceUp(c) && !disabled(c) ? 145 : c.code === C.blackRose ? 36 :
        c.code === C.summoning && isFaceUp(c) ? 65 : 33), 0);
    return gain > loss + 25 || !this.ownMZ.some(c => protectedTerminal.has(c.code)) &&
      this.state.turnPlayer === 1 && this.oppMZ.reduce((sum, c) => sum + effectiveAtk(c), 0) >= this.state.lp[0];
  }

  private hasMonsterSpace() { return this.ownMZ.filter(c => c.sequence < 5).length < 5; }

  private freeExtraZone() {
    return !this.ownMZ.some(c => c.sequence >= 5) && this.oppMZ.filter(c => c.sequence >= 5).length < 2;
  }

  private hiitaTargets() {
    return this.oppGY.filter(c => (c.attribute === 4 || isFireDragon(c) || knownFire.has(c.code)) &&
      (!(c.type && c.type & EXTRA_TYPES) || c.specialSummoned !== false));
  }

  private scoreMainSpecialSummon(card: Card): { score: number; reason: string } {
    const code = card.code;
    const isTurn1 = this.state.turn === 1;
    const isMain1 = this.state.phase === MAIN1;
    const isMain2 = this.state.phase === MAIN2;

    if (this.isDragonLocked() && !isDragon(card) || this.ownMZ.some(c =>
        c.code === C.promethean && isFaceUp(c) && !disabled(c)) &&
        !(card.attribute === 4 || isFireDragon(card))) return { score: -30, reason: 'respect-summon-lock' };
    if (!this.isDragonLocked() && !this.battleLethal()) {
      const bodies = this.ownMZ.filter(m => isFaceUp(m) && !protectedTerminal.has(m.code));
      const princessAvailable = this.ownExtra.some(c => c.code === C.promethean) ||
        !this.ownExtra.length && this.deck.extra.includes(C.promethean);
      const revive = this.hasOwnFireDragonInGY() || bodies.some(m => isFireDragon(m) && !(m.type && m.type & LINK));
      if (code === C.hiita && !isTurn1 && isMain1 && this.freeExtraZone() && this.hiitaTargets().length &&
          princessAvailable && revive && bodies.length >= 2 && bodies.some(m => m.attribute === 4 || isFireDragon(m)))
        return { score: 935, reason: 'link-hiita-to-promethean' };
      if (code === C.promethean && bodies.some(m => m.code === C.hiita) && bodies.length >= 2 && revive)
        return { score: 945, reason: 'link-promethean-revive-tenpai' };
    }

    // 1. Going First (Turn 1) or Main Phase 2: build defensive endboard!
    if (isTurn1 || isMain2) {
      // Hieratic Seal of the Heavenly Spheres is the #1 Turn 1 endboard for Tenpai!
      if (code === C.spheres && !this.ownMZ.some(m => m.code === C.spheres)) {
        // Don't link away Baronne or Transcendent!
        const nonBossDragons = this.ownMZ.filter(m => isDragon(m) && m.code !== C.transcendent && m.code !== C.trident && m.code !== C.baronne);
        if (nonBossDragons.length >= 2) {
          const extraZone = this.freeExtraZone() || nonBossDragons.some(m => m.sequence >= 5);
          return extraZone ? { score: 740, reason: 'ss-spheres-endboard' } : { score: -20, reason: 'hold-for-spheres-emz' };
        }
      }
      // Baronne de Fleur (Lv10 Omni-Negate!)
      if (code === C.baronne && !this.isDragonLocked()) {
        return { score: 790, reason: 'ss-baronne-endboard' };
      }
      // Sangenpai Bident Dragion -> revives a Lv3/4 -> steps into Baronne or Spheres!
      if (code === C.bident && this.hasOwnFireDragonInGY() && !this.ownMZ.some(m => m.code === C.spheres || m.code === C.baronne)) {
        return { score: 700, reason: 'ss-bident-t1-bridge' };
      }
      // S:P Little Knight on Turn 1 / Main 2 if we can't make Spheres or Baronne
      if (code === C.spLittleKnight && !this.isDragonLocked() && !this.ownMZ.some(m => m.code === C.spheres || m.code === C.baronne || m.code === C.transcendent)) {
        const disposable = this.ownMZ.filter(m => !isSynchro(m) && m.code !== C.spheres);
        if (disposable.length >= 2) return { score: 660, reason: 'ss-sp-endboard' };
      }
      // Swordsoul Supreme Sovereign - Chengying
      if (code === C.chengying && !this.isDragonLocked() && !this.ownMZ.some(m => m.code === C.baronne)) {
        return { score: 680, reason: 'ss-chengying-endboard' };
      }
      return { score: -30, reason: `skip-ss-t1-m2-${code}` };
    }

    // 2. Going Second Main Phase 1:
    if (isMain1) {
      const oppHasInteraction = this.oppMZ.length > 0 || this.oppSZ.length > 0;
      // Sangenpai Transcendent Dragion in MP1 locks opponent out of ALL Battle Phase effects!
      if (code === C.transcendent && !this.hasTranscendentOnField()) {
        return { score: 840, reason: 'ss-transcendent-mp1-lock' };
      }
      // Under Sangen Summoning (MP1 immunity!) OR when opponent has interaction, climb into Bident -> revive Lv3 -> Transcendent in MP1!
      if (code === C.bident && !this.hasTranscendentOnField() && (this.hasFaceUpSummoning() || oppHasInteraction)) {
        return { score: 810, reason: 'ss-bident-mp1-to-transcendent' };
      }
      // Black Rose Dragon to nuke a huge opponent board ONLY if we still have Kaimen/follow-up in hand!
      if (code === C.blackRose && this.blackRoseWorth() && this.ownHand.some(h => h.code === C.kaimen)) {
        return { score: 770, reason: 'ss-black-rose-wipe' };
      }
      // Black Rose Moonlight Dragon to bounce a massive/untargetable-by-battle threat (>= 2600 ATK)
      if (code === C.moonlight && this.oppMZ.some(m => isFaceUp(m) && battleStat(m) >= 2700) && this.ownMZ.length >= 3) {
        return { score: 690, reason: 'ss-moonlight-bounce' };
      }
      // Baronne de Fleur in MP1 to pop 1 and protect OTK if we have spare Lv7+Lv3 and not dragon-locked
      if (code === C.baronne && !this.isDragonLocked() && this.oppMZ.length + this.oppSZ.length >= 1 && this.ownMZ.length >= 3) {
        return { score: 720, reason: 'ss-baronne-mp1' };
      }
      // S:P Little Knight to banish a stubborn boss/backrow when we don't have Synchro access
      if (code === C.spLittleKnight && !this.isDragonLocked() && (this.oppMZ.length > 0 || this.oppSZ.length > 0) && !this.ownMZ.some(m => isTuner(m))) {
        const nonBoss = this.ownMZ.filter(m => !isSynchro(m));
        if (nonBoss.length >= 2) return { score: 650, reason: 'ss-sp-mp1-banish' };
      }
      // Otherwise KEEP our main-deck Tenpai Dragons on field so they attack FIRST and Synchro in Battle Phase!
      return { score: -20, reason: `save-for-bp-synchro-${code}` };
    }

    return { score: -20, reason: `skip-ss-${code}` };
  }

  // ==================== BATTLE PHASE ====================

  private selectBattle(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) throw new Error(`TenpaiPilot: empty native command prompt ${this.prompt.opcode}`);

    let best: { choice: Choice; score: number; reason: string } | null = null;
    const consider = (choice: Choice, score: number, reason: string) => {
      if (!best || score > best.score) best = { choice, score, reason };
    };

    const attackChoices = choices.filter(c => c.label === L.attack && c.card);
    const lethalAttacks = this.battleLethal(attackChoices.map(c => this.resolveCard(c.card)!));
    const hasProfitableAttack = attackChoices.some(c => this.scoreAttack(this.resolveCard(c.card)!) > 0);

    for (const ch of choices) {
      const lbl = ch.label;
      const card = this.resolveCard(ch.card);
      const code = card?.code ?? 0;

      if (lbl === L.attack && card) {
        const sc = this.scoreAttack(card);
        if (sc > 0) consider(ch, (lethalAttacks ? 1200 : 0) + sc, `atk-${code}`);
        continue;
      }

      if (lbl === L.activate && card) {
        // Sangen Kaimen in Battle Phase: ACTIVATE ASAP for BOTH search + SS!
        if (code === C.kaimen) {
          consider(ch, 1050 - this.summonPenalty(HAND), 'bp-kaimen-double');
          continue;
        }
        // GY Bident / Transcendent revive after 3+ attacks!
        if (code === C.bident && card.location === GY && this.revivalWorth(card)) {
          consider(ch, 1020 - this.summonPenalty(GY), 'bp-bident-gy-revive');
          continue;
        }
        if (code === C.transcendent && card.location === GY && this.revivalWorth(card)) {
          consider(ch, 1030 - this.summonPenalty(GY), 'bp-transcendent-gy-revive');
          continue;
        }
        // Genroku on field: tribute to summon Paidra/Chundra from Deck!
        if (code === C.genroku && card.location === MZ) {
          consider(ch, 980 - this.summonPenalty(DECK), 'bp-genroku-tribute');
          continue;
        }
        // Battle Phase Synchro effects (Paidra / Chundra / Fadra):
        // Prefer attacking FIRST with all profitable attackers, THEN Synchro climb!
        if (TENPAI_MONSTERS.has(code) && card.location === MZ) {
          if (!hasProfitableAttack) {
            consider(ch, 940 - this.summonPenalty(EXTRA), `bp-synchro-after-attacks-${code}`);
          } else {
            // Even if attacks exist, if opponent has a wall we can't beat over (and no Chundra/Fadra safe crash), Synchro now!
            const canBeatWall = this.ownMZ.some(m => isFaceUp(m) && isAttackPos(m) && effectiveAtk(m) >= this.oppMaxBattleStat());
            if (!canBeatWall && this.oppMZ.length > 0 && !this.hasFadraProtection() && !this.hasPaidraProtection()) {
              consider(ch, 910, `bp-synchro-over-wall-${code}`);
            } else {
              consider(ch, 300, `bp-synchro-wait-${code}`);
            }
          }
          continue;
        }
        // Forbidden Droplet in BP to halve a huge opponent monster
        if (code === C.droplet && this.hasDropletPayment(card) && this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400)) {
          consider(ch, 960, 'bp-droplet-halve');
          continue;
        }
        continue;
      }

      if (lbl === L.main2) {
        consider(ch, 20, 'enter-main2');
        continue;
      }
      if (lbl === L.end) {
        consider(ch, 10, 'bp-end-turn');
        continue;
      }
    }

    const picked = best ?? { choice: choices[0]!, score: 0, reason: 'bp-default' };
    if (picked.choice.label === L.attack && picked.choice.card) {
      this.memory.lastAttacker = this.resolveCard(picked.choice.card);
      this.memory.attackedKeys.add(cardKey(picked.choice.card));
    }
    if (picked.choice.card?.code === C.kaimen && picked.choice.label === L.activate) {
      this.memory.usedKaimenTurn = this.state.turn;
    }
    if (picked.choice.card?.code === C.bident && picked.choice.card.location === GY) {
      this.memory.usedBidentDuel = true;
    }
    if (picked.choice.card?.code === C.transcendent && picked.choice.card.location === GY) {
      this.memory.usedTranscendentDuel = true;
    }
    return this.decide(picked.reason, { value: picked.choice.value }, picked.choice.card, picked.choice.descriptionId);
  }

  private damage(value: number) {
    return Math.floor(value * (this.memory.halfDamage ? 0.5 : 1));
  }

  private reflects(c: Card) {
    if (!isFaceUp(c) || disabled(c)) return false;
    return REFLECT_DAMAGE_MONSTERS.has(c.code) || c.code === LOVING_DEFENDER || equippedMikanko.has(c.code) &&
      (c.equipped || [...this.memory.equipped.values()].includes(zoneKey(c)) || this.cards.some(gear =>
        gear.location === SZ && isFaceUp(gear) &&
        [gear.equippedTo, gear.equipTarget].some(target => target && zoneKey(target) === zoneKey(c))));
  }

  private targets(foes = this.oppMZ) {
    const pain = this.oppSZ.some(c => c.code === 65261141 && isFaceUp(c) && !disabled(c));
    const yubel = pain ? foes.filter(c => isFaceUp(c) &&
      [78371393, 4779091, 31764700, 47172959, 90829280, 80453041].includes(c.code)) : [];
    return yubel.length ? yubel : foes;
  }

  private combat(attacker: Card, target: Card) {
    const attack = effectiveAtk(attacker), stat = battleStat(target);
    const defending = !isAttackPos(target);
    const delta = attack - stat;
    if (this.reflects(target)) return { hit: 0, harm: Math.max(attack, Math.abs(delta)), clear: false, lost: true, safe: false };
    const fire = isFireDragon(attacker);
    const protectedByPaidra = fire && this.hasPaidraProtection();
    const protectedByFadra = fire && this.hasFadraProtection();
    const harm = protectedByPaidra ? 0 : Math.max(0, -delta);
    const lost = !defending && delta <= 0 && !protectedByFadra;
    const clear = isFaceUp(target) && (defending ? delta > 0 : delta >= 0 && attack > 0) &&
      !(!disabled(target) && [83764718, 77571454, 48451029, LOVING_DEFENDER].includes(target.code));
    const piercing = disabled(attacker) ? 0 : attacker.code === 55410871 ? 2 : attacker.code === 1546123 ? 1 : 0;
    const hit = isFaceUp(target) ? this.damage(Math.max(0, delta) * (defending ? piercing : 1)) : 0;
    const liveTrigger = this.ownMZ.some(m => m.code === C.chundra && isFaceUp(m) && !disabled(m)) &&
      this.memory.usedChundraDeckSSTurn !== this.state.turn &&
      (!this.memory.drawCost(DECK) || this.memory.taxedSummons < 2) ||
      this.ownMZ.some(m => m.code === C.fadra && isFaceUp(m) && !disabled(m)) &&
      this.memory.usedFadraReviveTurn !== this.state.turn && this.hasOwnLv4OrLowerFireDragonInGY();
    const safe = harm < this.state.lp[0] && (hit >= this.state.lp[1] || !lost && (clear || hit > 0 ||
      !isFaceUp(target) && attack >= 1500 || fire && liveTrigger && (harm === 0 || this.state.lp[0] > harm + 1200)));
    return { hit, harm, lost, clear, safe };
  }

  private targetScore(attacker: Card, target: Card) {
    if (!this.targets().some(c => zoneKey(c) === zoneKey(target))) return -20000;
    const result = this.combat(attacker, target);
    if (!result.safe) return -10000 - result.harm - (result.lost ? 1500 : 0);
    if (result.hit >= this.state.lp[1]) return 1250;
    return (result.clear ? 850 : !isFaceUp(target) ? 700 : 740) + result.hit / 25 - result.harm / 30;
  }

  private directAllowed(attacker: Card, foes = this.oppMZ) {
    return !this.memory.directLocked && (!foes.length || !!attacker.direct && this.targets(foes) === foes);
  }

  private scoreAttack(attacker: Card): number {
    if (!this.directAllowed(attacker)) return Math.max(-1000, ...this.targets().map(t => this.targetScore(attacker, t)));
    if (this.damage(effectiveAtk(attacker)) >= this.state.lp[1]) return 1250;
    if (attacker.code === C.chundra && !disabled(attacker) && this.memory.usedChundraDeckSSTurn !== this.state.turn) return 930;
    return attacker.code === C.paidra ? 910 : attacker.code === C.fadra ? 900 : 800 + effectiveAtk(attacker) / 100;
  }

  private remainingStrikes(c: Card) {
    const bonus = c.code === C.trident ? this.memory.bonusAttacks.get(c.sequence) ?? 0 : 0;
    return Math.max(0, 1 + bonus - (this.memory.attackCounts.get(zoneKey(c)) ?? 0));
  }

  private battleLethal(attackers = this.ownMZ) {
    return this.state.turn > 1 && this.state.turnPlayer === 0 &&
      this.projectDamage(attackers) >= this.state.lp[1];
  }

  private projectDamage(attackers: Card[], defenders = this.oppMZ, extraStrikes?: { sequence: number; strikes: number }) {
    const fighters = attackers.filter(c => isFaceUp(c) && isAttackPos(c) && effectiveAtk(c) > 0);
    const strikes = fighters.map(c => extraStrikes && c.sequence === extraStrikes.sequence ?
      extraStrikes.strikes : this.remainingStrikes(c));
    const memo = new Map<string, number>();
    const damage = (left: number[], foes: Card[]): number => {
      if (!foes.length) return this.memory.directLocked ? 0 :
        fighters.reduce((sum, c, i) => sum + this.damage(effectiveAtk(c)) * left[i], 0);
      const key = left.join(',') + '/' + foes.map(c => c.sequence).join(',');
      const previous = memo.get(key);
      if (previous !== undefined) return previous;
      const targets = this.targets(foes);
      let best = 0;
      for (const [i, c] of fighters.entries()) {
        if (!left[i]) continue;
        const next = left.map((n, j) => j === i ? n - 1 : n);
        if (this.directAllowed(c, foes)) best = Math.max(best, this.damage(effectiveAtk(c)) + damage(next, foes));
        for (const t of targets) {
          const hit = this.combat(c, t);
          if (hit.safe && !hit.harm && !hit.lost && isFaceUp(t) && (hit.clear || hit.hit > 0))
            best = Math.max(best, hit.hit + damage(next, hit.clear ? foes.filter(x => x !== t) : foes));
        }
      }
      memo.set(key, best);
      return best;
    };
    return damage(strikes, defenders);
  }

  private summonOrigin(card: Card, desc?: number) {
    const d = descIndex(card.code, desc);
    if (card.code === C.genroku) return card.location === MZ ? DECK : HAND;
    if (BYSTIALS.has(card.code) && card.location === HAND || card.code === C.chundra && card.location === HAND) return HAND;
    if (card.code === C.chundra && card.location === MZ &&
        (d === 1 || isBattlePhase(this.state.phase) && (this.state.phase === DAMAGE || this.state.phase === DAMAGE_CAL)))
      return DECK;
    if (TENPAI_MONSTERS.has(card.code) && BP_SYNCHRO_DESCS.has(desc ?? 0)) return EXTRA;
    if (card.code === C.spheres && card.location === GY) return this.ownHand.some(isDragon) ? HAND : DECK;
    if ([C.fadra, C.bident, C.hiita, C.promethean].some(id => id === card.code) || card.code === C.transcendent && card.location === GY)
      return card.code !== C.fadra || d === 0 ? GY : 0;
    return 0;
  }

  private summonPenalty(location: number) {
    if (this.state.turnPlayer !== 0) return 0;
    const draws = this.memory.drawCost(location);
    if (!draws) return 0;
    if (this.battleLethal()) return 1500;
    const endboard = this.ownMZ.some(c => protectedTerminal.has(c.code) && isFaceUp(c) && !disabled(c));
    return endboard && (this.state.turn === 1 || this.state.phase === MAIN2) ? 1250 :
      draws * (this.memory.taxedSummons >= 3 ? 340 : this.memory.taxedSummons >= 1 ? 130 : 60);
  }

  private spBanishWorth() {
    if (this.battleLethal()) return false;
    const field = [...this.oppMZ, ...this.oppSZ].some(c =>
      (c.location !== MZ || publicMonsterTargetable(c, this.utilityFrame())) &&
      publicFieldRemovalValue(c, undefined, { ...this.utilityFrame(), mode: 'banish', targeted: true }) > 0);
    if (field) return true;
    const grave = Math.max(0, ...this.oppGY.filter(c => c.code).map(c => publicGraveRemovalValue(c, this.utilityFrame())));
    return grave >= (this.state.turnPlayer === 0 && this.state.phase === MAIN1 && this.state.turn > 1 ? 160 : 65);
  }

  private spDodgeWorth() {
    const enemy = this.memory.chain.findLast(c => c.owner === 1 && !c.disabled);
    const threat = enemy && (publicEffectClearsBoard(enemy) ||
      publicEffectThreatensFieldTarget(enemy) && enemy.targets?.some(t => this.ownMZ.some(c => zoneKey(c) === zoneKey(t))));
    return threat || this.state.turnPlayer === 1 && isBattlePhase(this.state.phase) &&
      this.memory.attackingCard?.controller === 1;
  }

  private revivalWorth(c: Card) {
    if (!this.hasMonsterSpace() || c.code === C.bident && this.memory.usedBidentDuel ||
        c.code === C.transcendent && this.memory.usedTranscendentDuel) return false;
    if (this.state.turnPlayer === 0) return isBattlePhase(this.state.phase) && !this.battleLethal();
    const targets = c.code === C.bident ? this.oppSZ : [...this.oppMZ, ...this.oppSZ];
    if (targets.some(x => publicFieldRemovalValue(x, undefined, { ...this.utilityFrame(), mode: 'destroy' }) >= 85)) return true;
    const future = this.oppMZ.filter(m => isFaceUp(m) && isAttackPos(m) &&
      !(this.memory.attackCounts.get(zoneKey(m)) ?? 0));
    const pressure = future.reduce((sum, m) => sum + effectiveAtk(m), 0);
    return !!future.length && (!this.ownMZ.length && pressure >= this.state.lp[0] ||
      pressure >= Math.max(1800, this.state.lp[0] / 2) && future.some(m => effectiveAtk(m) <= effectiveAtk(c)));
  }

  // ==================== CHAIN (QUICK EFFECTS & HANDTRAPS) ====================

  private selectChain(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) throw new Error(`TenpaiPilot: empty native command prompt ${this.prompt.opcode}`);
    const passChoice = choices.find(c => c.label === L.pass);

    let best: { choice: Choice; score: number; reason: string } | null = null;
    for (const ch of choices) {
      if (ch.label === L.pass || !ch.card) continue;
      const fullCard = this.resolveCard(ch.card)!;
      const desc = ch.descriptionId ?? ch.card.description;
      const res = this.scoreChain(fullCard, desc);
      const source = this.summonOrigin(fullCard, desc);
      const score = res.score - (source ? this.summonPenalty(source) : 0);
      if (score > 0 && (!best || score > best.score)) {
        best = { choice: ch, score, reason: res.reason };
      }
    }

    if (best) {
      const card = best.choice.card!;
      if (card.code === C.kaimen) this.memory.usedKaimenTurn = this.state.turn;
      if (card.code === C.paidra && (card.location === MZ) && !isBattlePhase(this.state.phase)) {
        this.memory.usedPaidraSearchTurn = this.state.turn;
      }
      if (card.code === C.chundra && isBattlePhase(this.state.phase) && (this.state.phase === DAMAGE || this.state.phase === DAMAGE_CAL)) {
        this.memory.usedChundraDeckSSTurn = this.state.turn;
      }
      if (card.code === C.bident && card.location === GY) this.memory.usedBidentDuel = true;
      if (card.code === C.transcendent && card.location === GY) this.memory.usedTranscendentDuel = true;
      return this.decide(best.reason, { value: best.choice.value }, card, best.choice.descriptionId);
    }

    if (passChoice) return this.decide('chain-pass', { value: passChoice.value });
    return this.decide('chain-forced', { value: choices[0]!.value }, choices[0]!.card, choices[0]!.descriptionId);
  }

  private scoreChain(card: Card, desc?: number): { score: number; reason: string } {
    const code = card.code;
    const loc = card.location;
    if (loc === SZ && this.memory.impermColumns.has(card.sequence)) return { score: -40, reason: 'avoid-imperm-column' };
    const ownTurn = this.state.turnPlayer === 0;
    const inBP = isBattlePhase(this.state.phase);
    const inDamage = this.state.phase === DAMAGE || this.state.phase === DAMAGE_CAL;
    const lastChain = this.memory.chain[this.memory.chain.length - 1];
    const oppChaining = !!lastChain && lastChain.player === 1 && !lastChain.negated;

    const ownBpSynchroInChain = this.memory.chain.some(e => e.player === 0 && !e.negated && BP_SYNCHRO_DESCS.has(e.description ?? 0));

    // 1. Core Tenpai Triggers (ALWAYS fire!)
    // Paidra on-summon search (desc !== PAIDRA_BP_SYNCHRO_DESC)
    if (code === C.paidra && loc === MZ) {
      const isBpSynchro = desc === PAIDRA_BP_SYNCHRO_DESC || (inBP && descIndex(code, desc) !== 0 && !inDamage);
      if (!isBpSynchro) {
        return { score: 990, reason: 'chain-paidra-search' };
      }
      if (ownBpSynchroInChain) return { score: -50, reason: 'skip-dup-bp-synchro' };
      if (ownTurn && this.shouldBpSynchroInChain()) {
        return { score: 910, reason: 'chain-paidra-bp-synchro' };
      }
      if (!ownTurn && this.oppMZ.length > 0) {
        return { score: 850, reason: 'chain-paidra-opp-bp-synchro' };
      }
      return { score: -20, reason: 'hold-paidra-bp-synchro' };
    }

    // Chundra damage step summon from Deck (desc index 1) or BP Synchro (desc index 2)
    if (code === C.chundra && loc === MZ && inBP) {
      const d = descIndex(code, desc);
      if (inDamage || d === 1) return { score: 995, reason: 'chain-chundra-damage-ss' };
      if (ownBpSynchroInChain) return { score: -50, reason: 'skip-dup-bp-synchro' };
      if (ownTurn && this.shouldBpSynchroInChain()) {
        return { score: 905, reason: 'chain-chundra-bp-synchro' };
      }
      if (!ownTurn && this.oppMZ.length > 0) {
        return { score: 845, reason: 'chain-chundra-opp-bp-synchro' };
      }
      return { score: -20, reason: 'hold-chundra-bp-synchro' };
    }

    // Fadra on-summon / damage-step GY revive (desc index 0) or BP Synchro (desc index 2)
    if (code === C.fadra && loc === MZ) {
      const d = descIndex(code, desc);
      if (!inBP || inDamage || d === 0) return { score: 985, reason: 'chain-fadra-revive' };
      if (ownBpSynchroInChain) return { score: -50, reason: 'skip-dup-bp-synchro' };
      if (ownTurn && this.shouldBpSynchroInChain()) {
        return { score: 900, reason: 'chain-fadra-bp-synchro' };
      }
      if (!ownTurn && this.oppMZ.length > 0) {
        return { score: 840, reason: 'chain-fadra-opp-bp-synchro' };
      }
      return { score: -20, reason: 'hold-fadra-bp-synchro' };
    }

    // Genroku added to hand -> ALWAYS SS as Tuner!
    if (code === C.genroku && loc === HAND) {
      return { score: 980, reason: 'chain-genroku-hand-ss' };
    }
    // Genroku on field quick tribute -> trigger in our BP, or dodge opponent removal/targeting!
    if (code === C.genroku && loc === MZ) {
      if (ownTurn && inBP) return { score: 950, reason: 'chain-genroku-bp-tribute' };
      if (!ownTurn && (oppChaining || inBP)) return { score: 880, reason: 'chain-genroku-opp-tribute' };
      return { score: -20, reason: 'hold-genroku-field' };
    }

    // Sangen Summoning BP destroyed -> ALWAYS double Synchro ATK!
    if (code === C.summoning && (loc === GY || loc === BANISHED)) {
      return { score: 998, reason: 'chain-summoning-double-atk' };
    }

    // Sangen Kaimen in Battle Phase!
    if (code === C.kaimen && (loc === HAND || loc === SZ)) {
      if (ownTurn && inBP && !inDamage) {
        return { score: 975, reason: 'chain-kaimen-own-bp' };
      }
      if (!ownTurn && inBP && this.ownMZ.length === 0) {
        // Emergency chump-block / Paidra search on opponent's Battle Phase!
        return { score: 860, reason: 'chain-kaimen-opp-bp-defend' };
      }
      return { score: -30, reason: 'hold-kaimen-chain' };
    }

    // Extra Deck triggers (ALWAYS fire!)
    if (code === C.bident && loc === MZ) return { score: 990, reason: 'chain-bident-revive' };
    if (code === C.bident && loc === GY && this.revivalWorth(card)) return { score: 965, reason: 'chain-bident-gy-bp' };
    if (code === C.transcendent && loc === MZ) return { score: 985, reason: 'chain-transcendent-atk-pos' };
    if (code === C.transcendent && loc === GY && this.revivalWorth(card)) return { score: 970, reason: 'chain-transcendent-gy-bp' };
    if (code === C.trident && loc === MZ) {
      const poppable = this.tridentPlan(card).length;
      if (poppable >= 1) return { score: 992, reason: 'chain-trident-multi-atk' };
      return { score: -20, reason: 'skip-trident-no-fodder' };
    }
    if (code === C.blackRose && loc === MZ) {
      if (this.blackRoseWorth()) return { score: 975, reason: 'chain-black-rose-nuke' };
      return { score: -20, reason: 'skip-black-rose-empty' };
    }
    if (code === C.moonlight && loc === MZ) return { score: 970, reason: 'chain-moonlight-bounce' };
    if (code === C.spLittleKnight && loc === MZ) {
      const index = descIndex(code, desc);
      if (index === 0 && this.spBanishWorth()) return { score: 950, reason: 'chain-sp-banish' };
      if (index === 1 && this.spDodgeWorth()) return { score: 900, reason: 'chain-sp-dodge' };
      return { score: -20, reason: 'hold-sp' };
    }

    // Hieratic Seal of the Heavenly Spheres!
    if (code === C.spheres) {
      // ② Trigger when tributed (GY/Banished) -> ALWAYS summon from Deck!
      if (loc === GY || loc === BANISHED) return { score: 995, reason: 'chain-spheres-tributed-ss' };
      // ① Quick Effect on opponent's turn: bounce 1 face-up card! (NEVER waste in Draw/Standby Phase!)
      if (loc === MZ && !ownTurn) {
        const oppFaceUp = [...this.oppMZ, ...this.oppSZ].filter(isFaceUp);
        const isDrawOrStandby = this.state.phase === 1 || this.state.phase === 2;
        if (oppFaceUp.length > 0 && (!isDrawOrStandby || (oppChaining && publicEffectClearsBoard(lastChain)))) {
          const maxThreat = Math.max(...oppFaceUp.map(c => publicFieldRemovalValue(c, new Set(), { mode: 'return' })));
          const underAttack = inBP && this.memory.attackingCard?.controller === 1;
          const underClear = oppChaining && publicEffectClearsBoard(lastChain);
          const oppHasBoss = this.oppMZ.some(m => isFaceUp(m) && (effectiveAtk(m) >= 2200 || ((m.type ?? 0) & EXTRA_TYPES) !== 0));
          if (underAttack || underClear || oppHasBoss || (isMainPhase(this.state.phase) && maxThreat >= 45) || this.state.phase === END) {
            return { score: 930, reason: 'chain-spheres-bounce' };
          }
        }
      }
      return { score: -20, reason: 'hold-spheres' };
    }

    // Baronne de Fleur Omni-Negate!
    if (code === C.baronne && loc === MZ && oppChaining) {
      const assess = assessPublicEffect(lastChain);
      if (assess.priority >= 35 || publicEffectClearsBoard(lastChain) || publicEffectClearsBackrow(lastChain) || publicEffectSpecialSummons(lastChain)) {
        return { score: 960, reason: 'chain-baronne-negate' };
      }
      return { score: -10, reason: 'baronne-save-negate' };
    }

    // Bystials (Magnamhut / Druiswurm) quick summon on opponent's turn
    if (BYSTIALS.has(code) && loc === HAND && !ownTurn) {
      if (oppChaining || this.oppMZ.length >= 1) {
        return { score: 860, reason: `chain-bystial-${code}` };
      }
      return { score: -10, reason: 'hold-bystial' };
    }
    if (code === C.magnamhut && (loc === MZ || loc === GY)) {
      return { score: 970, reason: 'chain-magnamhut-search' };
    }
    if (code === C.druiswurm && loc === GY) {
      return { score: 970, reason: 'chain-druiswurm-send' };
    }

    // Shared Handtraps (Maxx C, Ash, Veiler, Imperm, Ogre, Droll, Nibiru, Fuwalos)
    if (HANDTRAPS.has(code)) {
      const frame = this.utilityFrame();
      // Special: Ash Blossom countering opponent's Maxx C / Fuwalos on our turn!
      if (code === C.ash && ownTurn && oppChaining && (lastChain.code === C.maxx || lastChain.code === C.fuwalos)) {
        return { score: 990, reason: 'chain-ash-counter-draw' };
      }
      if ((code === C.maxx || code === C.fuwalos) && !ownTurn) {
        const late = this.state.phase === MAIN2 || this.state.phase === END;
        const registered = oppChaining && sharedCounterRegistry.effects.find(e => e.card === lastChain.code &&
          (!e.locations || e.locations.includes(lastChain.location)) &&
          (e.descriptions?.includes(lastChain.description ?? 0) ||
            lastChain.description === lastChain.code * 16 + e.effect || e.descriptionZero && lastChain.description === 0));
        const zones = registered ? registered.tags.filter(tag => tag.endsWith('_special')) : [];
        const fuwalosHit = zones.length > 0 && zones.every(tag => tag === 'deck_special' || tag === 'extra_special');
        if (this.memory.drawLocked || code === C.fuwalos && this.state.phase !== MAIN1 ||
            late && (!oppChaining || !publicEffectSpecialSummons(lastChain) ||
              !this.memory.chain.some(e => e !== lastChain && e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e))))
          return { score: -20, reason: `hold-${code}` };
        if (oppChaining && (code === C.fuwalos ? fuwalosHit : publicEffectSpecialSummons(lastChain)))
          return { score: 940, reason: `chain-${code}-on-ss` };
        if (!oppChaining && this.state.phase === MAIN1 && this.oppMZ.some(c => isFaceUp(c) && !disabled(c)))
          return { score: 880, reason: `chain-${code}-mp1` };
        return { score: -20, reason: `hold-${code}` };
      }
      // Special: Nibiru when opponent has >= 2 monsters and high threat or end of Main Phase
      if (code === C.nibiru && !ownTurn) {
        if (this.oppMZ.length >= 2 && (this.oppMZ.length >= 3 || this.state.phase === BATTLE_START || this.oppNegateThreatCount() >= 1)) {
          return { score: 935, reason: 'chain-nibiru-wipe' };
        }
        if (this.oppMZ.length >= 2 && oppChaining) {
          return { score: 890, reason: 'chain-nibiru-interrupt' };
        }
        return { score: -20, reason: 'hold-nibiru' };
      }
      // Standard SharedUtilityPolicy scoring for Ash, Veiler, Imperm, Ogre, Droll
      const ht = standardHandTrapScore(card, frame, {
        stopDraw: () => this.hasOwnFireDragonOnField() || this.hasOwnTenpaiInHand() || this.ownHand.some(h => h.code === C.kaimen || h.code === C.summoning),
        protectBoard: this.ownMZ.some(m => m.code === C.spheres || m.code === C.baronne || m.code === C.transcendent),
        preserveLightRoute: false,
        priorityFieldTargets: new Set<number>(),
      }) ?? -1;
      if (ht > 0) return { score: 780 + Math.min(180, ht), reason: `chain-handtrap-${code}` };
      // Fallback for Imperm/Veiler on opponent's key monster during our turn or opponent's Main Phase
      if ((code === C.imperm || code === C.veiler) && oppChaining) {
        const assess = assessPublicEffect(lastChain);
        if (assess.priority >= 45 && lastChain.location === MZ) {
          return { score: 870, reason: `chain-negate-${code}` };
        }
      }
      return { score: -30, reason: `hold-handtrap-${code}` };
    }

    // Called by the Grave
    if (code === C.called) {
      const frame = this.utilityFrame();
      const counter = drawInterruptionCounterTarget(card, frame);
      if (counter) return { score: 985, reason: 'chain-called-counter-handtrap' };
      const effTarget = calledEffectTarget(card, frame);
      if (effTarget) return { score: 920, reason: 'chain-called-gy-effect' };
      const revTarget = calledRevivalTargetInstance(card, frame);
      if (revTarget) return { score: 870, reason: 'chain-called-gy-revive' };
      return { score: -30, reason: 'hold-called' };
    }

    // Forbidden Droplet in chain (dodge targeting / halve attacker in BP / negate boss)
    if (code === C.droplet) {
      if (!this.hasDropletPayment(card)) return { score: -30, reason: 'hold-droplet-protect-board' };
      if (ownTurn && inBP && this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2200)) {
        return { score: 930, reason: 'chain-droplet-bp' };
      }
      if (!ownTurn && oppChaining && this.oppNegateThreatCount() >= 1 && this.ownHand.length >= 2) {
        return { score: 860, reason: 'chain-droplet-opp' };
      }
      return { score: -30, reason: 'hold-droplet' };
    }

    return { score: -40, reason: `chain-hold-${code}` };
  }

  private shouldBpSynchroInChain(): boolean {
    // NEVER Synchro in BATTLE_START (phase 8) if we still have unattacked monsters that can attack!
    if (this.state.phase === BATTLE_START && this.ownUnattackedTenpaiCount() > 0) {
      // Only exception: we already have Bident (Lv7) + Lv3 non-tuner and opponent has a >= 2600 wall we can't beat
      const hasBidentAndLv3 = this.ownMZ.some(m => m.code === C.bident && isFaceUp(m))
        && this.ownMZ.some(m => (m.code === C.paidra || m.code === C.fadra || m.code === C.genroku) && isFaceUp(m));
      if (hasBidentAndLv3 && this.oppMaxBattleStat() >= 2600) return true;
      return false;
    }
    // Synchro in Battle Phase chain once all our attack-position monsters have attacked!
    if (this.ownUnattackedTenpaiCount() === 0) return true;
    // Or if we can't beat opponent's wall and have no safe Chundra/Fadra attack
    if (this.oppMZ.length > 0) {
      const maxOwn = Math.max(0, ...this.ownMZ.filter(isFaceUp).map(effectiveAtk));
      const canTriggerChundra = this.ownMZ.some(m => m.code === C.chundra && isFaceUp(m)) && this.memory.usedChundraDeckSSTurn !== this.state.turn;
      if (maxOwn < this.oppMaxBattleStat() && !this.hasFadraProtection() && !canTriggerChundra) return true;
    }
    return false;
  }

  private tridentPopCandidates(): Card[] {
    const out: Card[] = [];
    // #1 Priority: face-up Sangen Summoning (doubles Trident Dragion ATK to 6000!)
    for (const s of this.ownSZ) {
      if (s.code === C.summoning && isFaceUp(s)) out.push(s);
    }
    // #2: other spells/traps we don't urgently need (except unactivated Kaimen)
    for (const s of this.ownSZ) {
      if (s.code !== C.summoning && s.code !== C.kaimen) out.push(s);
    }
    // #3: already-attacked low-ATK monsters (excluding Trident itself and Transcendent)
    for (const m of this.ownMZ) {
      if (protectedTerminal.has(m.code)) continue;
      if (this.memory.attackedKeys.has(cardKey(m)) || effectiveAtk(m) < 2500) {
        out.push(m);
      }
    }
    return out;
  }

  private tridentPlan(dragon: Card, candidates = this.tridentPopCandidates()) {
    if (this.state.turnPlayer !== 0 || this.state.turn === 1 || !candidates.length) return [];
    if (dragon.attack === undefined && dragon.baseAttack === undefined) dragon = { ...dragon, attack: 3000 };
    const existing = [...this.ownMZ.filter(c => cardKey(c) !== cardKey(dragon)), dragon];
    const base = this.projectDamage(existing);
    if (base >= this.state.lp[1]) return [];
    const groups = candidates.flatMap((a, i) => [[a], ...candidates.slice(i + 1).map(b => [a, b])]);
    const projected = groups.map(group => {
      const doubles = group.some(c => c.code === C.summoning) && isBattlePhase(this.state.phase);
      const fighters = existing.filter(c => !group.some(x => cardKey(x) === cardKey(c))).map(c =>
        cardKey(c) === cardKey(dragon) && doubles ? { ...c, attack: 2 * effectiveAtk(c) } : c);
      return { group, damage: this.projectDamage(fighters, this.oppMZ, {
        sequence: dragon.sequence, strikes: this.remainingStrikes(dragon) + group.length,
      }) };
    });
    const lethal = projected.filter(x => x.damage >= this.state.lp[1]).sort((a, b) => a.group.length - b.group.length);
    return lethal[0]?.group ?? projected.sort((a, b) => b.damage - a.damage || a.group.length - b.group.length)
      .find(x => x.damage > base && (x.damage - base >= 2000 ||
        !x.group.some(c => c.location === SZ && SETTABLE_INTERACTION.has(c.code))))?.group ?? [];
  }

  // ==================== CONFIRMATIONS & OPTIONS ====================

  private selectEffectYn(): Decision {
    const card = this.prompt.card;
    const code = card?.code ?? this.prompt.code ?? this.memory.lastActionCode;
    const desc = this.prompt.description ?? card?.description;
    const resolved = card ? this.resolveCard(card) : undefined;

    if (code === C.spLittleKnight) {
      const index = descIndex(code, desc);
      return this.decide('effyn-sp', { value: Number(index === 0 ? this.spBanishWorth() :
        index === 1 && this.spDodgeWorth()) }, card, this.prompt.description);
    }
    if ((code === C.bident || code === C.transcendent) && resolved?.location === GY) {
      const base = code === C.transcendent ? 970 : 965;
      const yes = this.revivalWorth(resolved) && base - this.summonPenalty(GY) > 0;
      return this.decide('effyn-dragion-revive', { value: Number(yes) }, card, desc);
    }
    // Core Tenpai / Dragon Synchro / Spheres triggers (respect draw-tax budget for summoning triggers!)
    if (code === C.paidra || code === C.chundra || code === C.fadra || code === C.genroku ||
        code === C.summoning || code === C.bident || code === C.transcendent || code === C.moonlight ||
        code === C.spheres || code === C.magnamhut || code === C.druiswurm) {
      const origin = resolved ? this.summonOrigin(resolved, desc) : 0;
      if (origin) {
        const base =
          code === C.chundra ? 995 :
          code === C.bident ? 990 :
          code === C.fadra ? 985 :
          code === C.genroku ? 980 : 960;
        if (base - this.summonPenalty(origin) <= 0) {
          return this.decide(`effyn-tax-no-${code}`, { value: 0 }, card, desc);
        }
      }
      return this.decide(`effyn-yes-${code}`, { value: 1 }, card, desc);
    }
    if (code === C.trident) {
      const yes = card && this.tridentPlan(this.resolveCard(card)!).length ? 1 : 0;
      return this.decide(`effyn-trident-${yes}`, { value: yes }, card);
    }
    if (code === C.blackRose) {
      const yes = Number(this.blackRoseWorth());
      return this.decide(`effyn-blackrose-${yes}`, { value: yes }, card);
    }
    if (code === C.baronne) {
      // Baronne Standby return to Extra: only if negate is already spent and we have a Lv9 or lower in GY
      if (this.state.phase === 2) return this.decide('effyn-baronne-standby-no', { value: 0 }, card);
      return this.decide('effyn-baronne-yes', { value: 1 }, card);
    }
    return this.decide(`effyn-default-yes-${code}`, { value: 1 }, card);
  }

  private selectYesNo(): Decision {
    const desc = this.prompt.description ?? 0;
    // Attack replay confirmation (desc 30/31)
    if (desc === 30 || desc === 31) {
      const attacker = this.memory.lastAttacker && this.resolveCard(this.memory.lastAttacker);
      const yes = this.state.turnPlayer === 0 && !!attacker &&
        (desc === 31 ? this.directAllowed({ ...attacker, direct: true }) : this.scoreAttack({ ...attacker, direct: false }) > 0);
      return this.decide('yesno-attack-replay', { value: Number(yes) });
    }
    const kaimenMode = descIndex(C.kaimen, desc);
    if (desc >>> 4 === C.kaimen && (kaimenMode === 1 || kaimenMode === 2)) {
      const inBattle = isBattlePhase(this.state.phase);
      const hasStarter = this.ownHand.some(h => TENPAI_MONSTERS.has(h.code));
      const canDeployWithoutKaimen = hasStarter && (!this.memory.normalUsed ||
        this.hasOwnFireDragonOnField() && this.ownHand.some(h => h.code === C.chundra));
      // The first question chooses search over a hand summon. In battle, search can be followed by both.
      const yes = kaimenMode === 2 || inBattle ||
        (!this.ownHand.some(isFireDragon) || canDeployWithoutKaimen);
      return this.decide(kaimenMode === 2 ? 'yesno-kaimen-extra-summon' :
        yes ? 'yesno-kaimen-search' : 'yesno-kaimen-summon-from-hand', { value: Number(yes) });
    }
    const resolving = this.memory.chain.find(e => e.index === this.memory.solving && e.player === 0 && !e.negated);
    const code = this.prompt.code || this.prompt.card?.code || resolving?.code || this.memory.lastActionCode;

    // Genroku: "Increase this card's Level by 1?" -> YES whenever we have or can get a Lv3 non-tuner (Paidra/Fadra)!
    if (code === C.genroku) {
      const hasLv3 = this.ownMZ.some(m => m.code === C.paidra || m.code === C.fadra)
        || this.ownHand.some(h => h.code === C.paidra || h.code === C.fadra)
        || this.ownGY.some(g => g.code === C.paidra || g.code === C.fadra)
        || this.ownHand.some(h => h.code === C.kaimen);
      const yes = hasLv3 ? 1 : 0;
      return this.decide(`yesno-genroku-lv4-${yes}`, { value: yes });
    }
    // Bident / Transcendent GY revive follow-up: "Destroy 1 Spell/Trap (or 1 card) on the field?"
    if (code === C.bident) {
      const hasTarget = (isBattlePhase(this.state.phase) && this.hasFaceUpSummoning()) || this.oppSZ.length > 0;
      return this.decide(`yesno-bident-pop-${hasTarget ? 1 : 0}`, { value: hasTarget ? 1 : 0 });
    }
    if (code === C.transcendent) {
      const hasTarget = (isBattlePhase(this.state.phase) && this.hasFaceUpSummoning()) || this.oppMZ.length > 0 || this.oppSZ.length > 0;
      return this.decide(`yesno-transcendent-pop-${hasTarget ? 1 : 0}`, { value: hasTarget ? 1 : 0 });
    }
    if ((resolving?.code === C.kaimen || this.prompt.code === C.kaimen || this.prompt.card?.code === C.kaimen) &&
        desc !== 30 && desc !== 31)
      throw new Error(`TenpaiPilot: unknown Sangen Kaimen confirmation ${desc}`);
    return this.decide('yesno-default-yes', { value: 1 });
  }

  private selectOption(): Decision {
    const choices = this.prompt.choices ?? [];
    if (choices.length === 0) return this.decide('option-0', { value: 0 });
    const optionDesc = (ch: Choice): number | undefined => {
      const raw = ch.descriptionId ?? ch.card?.description ?? (/^\d+$/.test(ch.label) ? Number(ch.label) : undefined);
      return typeof raw === 'number' && Number.isFinite(raw) ? artworkDescription(raw) : undefined;
    };
    const firstDesc = optionDesc(choices[0]!);
    const code = this.prompt.code || (firstDesc !== undefined && firstDesc >= 16 ? firstDesc >>> 4 : 0) || this.memory.lastActionCode;

    // Paidra: 0 = Add to hand, 1 = Set on field -> ALWAYS add to hand (0) unless Droll locked!
    if (code === C.paidra && choices.length >= 2) {
      return this.decide('option-paidra-add', { value: choices[0]!.value });
    }

    // Lightning Storm: 0 = Destroy all Attack Position monsters, 1 = Destroy all Spells/Traps
    // Tenpai crushes monsters in Battle Phase, so ALWAYS prioritize wiping backrow when opponent has Spells/Traps!
    if (code === C.lightningStorm && choices.length >= 2) {
      const oppAtk = this.oppAttackCount();
      const oppBack = this.oppSZ.length;
      const pickBackrow = oppBack > 0 && (oppAtk <= 2 || oppBack >= 2);
      const pick = pickBackrow ? choices[1]! : choices[0]!;
      return this.decide(`option-lstorm-${pickBackrow ? 'backrow' : 'monsters'}`, { value: pick.value });
    }

    // Triple Tactics Talent: +0 = Draw 2, +1 = Take control, +2 = Handrip (matched by descriptionId, never positional index!)
    if (code === C.talents) {
      const findTalent = (offset: number, keyword: string) =>
        choices.find(ch => optionDesc(ch) === C.talents * 16 + offset) ??
        choices.find(ch => optionDesc(ch) === undefined && ch.label.includes(keyword));
      const draw2 = findTalent(0, '抽');
      const steal = findTalent(1, '控制');
      const handrip = findTalent(2, '手卡');
      const hasBossToSteal = this.oppMZ.some(m => isFaceUp(m) && effectiveAtk(m) >= 2400);
      if (this.state.turn > 1 && hasBossToSteal && steal) {
        return this.decide('option-talents-steal', { value: steal.value });
      }
      if (!this.memory.drawLocked && draw2) {
        return this.decide('option-talents-draw2', { value: draw2.value });
      }
      if (this.state.turn > 1 && steal && this.oppMZ.some(isFaceUp)) {
        return this.decide('option-talents-steal', { value: steal.value });
      }
      if (handrip) {
        return this.decide('option-talents-handrip', { value: handrip.value });
      }
      const fallback = draw2 ?? steal ?? handrip ?? choices[0]!;
      return this.decide('option-talents-fallback', { value: fallback.value });
    }

    // Pot of Prosperity: 0 = banish 3, 1 = banish 6 -> pick banish 6 if extra >= 12!
    if (code === C.prosperity && choices.length >= 2) {
      const pick = this.ownExtra.length >= 12 ? choices[1]! : choices[0]!;
      return this.decide('option-prosperity', { value: pick.value });
    }

    return this.decide('option-first', { value: choices[0]!.value });
  }

  // ==================== POSITION, PLACES, COUNTERS, ANNOUNCE ====================

  private selectPosition(): Decision {
    const code = this.prompt.code ?? this.prompt.card?.code ?? this.memory.lastActionCode;
    const opts = this.prompt.choices ?? [];
    const legalValues = opts.length > 0 ? opts.map(o => o.value) : [1, 4, 8, 2].filter(v => ((this.prompt.mode ?? 5) & v) !== 0);
    const has = (v: number) => legalValues.includes(v);

    // Tenpai wants ATTACK position (1) on our turn for OTK; DEF (4) on Turn 1 or opponent's turn for small bodies!
    let wanted = 1;
    if (this.state.turn === 1 || this.state.turnPlayer === 1) {
      if (code === C.genroku || code === C.paidra || code === C.chundra || code === C.fadra) {
        wanted = 4;
      }
    } else if (code === C.genroku && !isBattlePhase(this.state.phase)) {
      wanted = 4;
    }

    const picked = [wanted, wanted === 1 ? 4 : 1, 8, 2].find(has) ?? legalValues[0] ?? 1;
    return this.decide(`pos-${picked}`, { value: picked });
  }

  private selectPlace(): Decision {
    const places = this.prompt.places ?? [];
    if (places.length === 0) return this.decide('place-empty', { indices: [] });
    const count = Math.max(1, this.prompt.count ?? 1);
    if (!Number.isInteger(count) || places.length < count) throw new Error('TenpaiPilot: insufficient native places');
    const source = this.prompt.code || this.prompt.card?.code || this.memory.lastActionCode;
    const scored = places.map((p, idx) => {
      let sc = p.controller === 0 ? 100 : 0;
      if (this.prompt.opcode === 24) {
        sc = (p.controller === 1 ? 100 : 0) + (p.location === MZ ? 30 : 0);
      } else if (p.location === MZ) {
        // Put Links (Spheres / SP / Hiita / Promethean) in EMZ (seq >= 5) when available
        sc += p.sequence >= 5 && [C.spheres, C.hiita, C.promethean].some(id => id === source) ? 70 : p.sequence < 5 ? 40 : 25;
      } else {
        const oppSameCol = this.oppSZ.some(s => s.sequence === (4 - (p.sequence ?? 0)));
        sc += (p.sequence < 5 ? 40 : 0) + (oppSameCol ? -12 : 10) -
          (this.memory.impermColumns.has(p.sequence) ? 200 : 0);
      }
      return { idx, sc };
    });
    scored.sort((a, b) => b.sc - a.sc || a.idx - b.idx);
    return this.decide('place-select', { indices: scored.slice(0, Math.min(count, scored.length)).map(s => s.idx) });
  }

  private selectCounter(): Decision {
    const count = this.prompt.count ?? 1;
    const cards = this.prompt.cards ?? [];
    const counts = cards.map(() => 0);
    let rem = count;
    for (let i = 0; i < cards.length && rem > 0; i++) {
      const avail = Math.max(0, cards[i]!.available ?? rem);
      const take = Math.min(avail, rem);
      counts[i] = take;
      rem -= take;
    }
    return this.decide('counters-select', { counts });
  }

  private selectOrder(): Decision {
    const cards = this.prompt.cards ?? [];
    return this.decide('order-default', { indices: cards.map((_, i) => i) });
  }

  private announceCard(): Decision {
    const announce = this.prompt.announceCards ?? [];
    const pick = announce.find(c => c.code === C.ash || c.code === C.maxx) ?? announce[0];
    return this.decide('announce-card', { value: pick?.code ?? C.ash });
  }

  private announceRaceOrAttrib(): Decision {
    const choices = this.prompt.choices ?? [];
    const count = Math.max(1, this.prompt.count ?? 1);
    if (this.prompt.kind === 'bits' || (this.prompt.count !== undefined && this.prompt.kind !== 'choice')) {
      return this.decide('announce-attr-race', { indices: Array.from({ length: Math.min(count, choices.length) }, (_, i) => i) });
    }
    return this.decide('announce-attr-race', { value: choices[0]?.value ?? 1 });
  }

  private announceNumber(): Decision {
    const choices = this.prompt.choices ?? [];
    return this.decide('announce-num', { value: choices[0]?.value ?? 0 });
  }

  // ==================== SELECT SUM (SYNCHRO MATERIALS!) ====================

  private selectSum(): Decision {
    const { cards = [], mandatory = [], target = 0, mode = 0, min = 0, max = 0 } = this.prompt;
    if (!cards.length && mandatory.length) {
      return this.decide('sum-mandatory-only', { indices: [] });
    }
    if (!target) {
      const take = Math.max(1, min);
      return this.decide('sum-fallback', { indices: Array.from({ length: Math.min(take, cards.length) }, (_, i) => i) });
    }

    type Sum = { total: number; floor: number; least: number; picks: number[]; score: number };
    let partial = new Map<string, Sum>([['0', { total: 0, floor: 0, least: Infinity, picks: [], score: 0 }]]);
    const cap = Math.min(63 - mandatory.length, mode || !max ? cards.length : max);

    for (const [i, raw] of [...mandatory, ...cards].entries()) {
      const fixed = i < mandatory.length;
      const p = raw.parameter ?? raw.level ?? 1;
      const low = p >= 0x80000000 ? p & 0x7fffffff : p & 0xffff;
      const high = p >= 0x80000000 ? low : p >>> 16;
      const choices = [...new Set([low, high].filter(n => n > 0))];
      if (!choices.length) choices.push(Math.max(1, raw.level ?? 1));

      const next = fixed ? new Map<string, Sum>() : new Map(partial);
      const pref = fixed ? 0 : this.scoreSynchroMaterial(raw);
      for (const old of partial.values()) {
        if (!fixed && old.picks.length >= cap) continue;
        for (const amount of mode ? [Math.max(...choices)] : choices) {
          const total = old.total + amount;
          const smallest = mode ? Math.min(...choices) : amount;
          const floor = old.floor + smallest;
          const least = Math.min(old.least, smallest);
          if (mode ? floor - least >= target : total > target) continue;
          const picks = fixed ? old.picks : [...old.picks, i - mandatory.length];
          const score = old.score + (fixed ? 0 : pref - 50);
          const key = `${picks.length}:${total}:${mode ? `${floor}:${least}` : ''}`;
          if (score > (next.get(key)?.score ?? -Infinity)) {
            next.set(key, { total, floor, least, picks, score });
          }
        }
      }
      partial = next;
    }

    const valid = [...partial.values()].filter(x =>
      mode ? x.total >= target : x.total === target && (x.picks.length >= min || (!x.picks.length && mandatory.length > 0))
    );
    valid.sort((a, b) => b.score - a.score);
    if (valid.length > 0) {
      return this.decide('sum-synchro-dp', { indices: valid[0]!.picks });
    }
    // Safe fallback
    const take = Math.max(1, min);
    return this.decide('sum-safe-fallback', { indices: Array.from({ length: Math.min(take, cards.length) }, (_, i) => i) });
  }

  private scoreSynchroMaterial(c: Card): number {
    // Prefer using already-attacked monsters and smaller Tenpai monsters as Synchro material!
    let sc = 500;
    if (this.memory.attackedKeys.has(cardKey(c))) sc += 250;
    if (c.code === C.bident) sc += 180; // Bident revives itself from GY after 3 attacks!
    if (c.code === C.genroku) sc += 150;
    if (c.code === C.fadra) sc += 120;
    if (c.code === C.paidra) sc += 100;
    if (c.code === C.chundra) sc += 90;
    if (c.code === C.transcendent || c.code === C.trident || c.code === C.baronne) sc -= 400;
    return sc;
  }

  // ==================== SELECT CARDS & TOGGLE (OPCODE 15, 20, 26) ====================

  private selectCards(): Decision {
    const cards = this.prompt.cards ?? [];
    const selected = this.prompt.selected ?? [];
    const min = this.prompt.min ?? 1, nativeMax = this.prompt.max ?? min;
    if (!Number.isInteger(min) || !Number.isInteger(nativeMax) || min < 0 ||
        (this.prompt.opcode === 26 ? nativeMax < 0 : this.prompt.opcode === 20 ? nativeMax < Math.min(min, 1) : nativeMax < min))
      throw new Error('TenpaiPilot: malformed native card-selection bounds');
    const max = Math.max(min, nativeMax);
    const hint = typeof this.prompt.hint === 'number' ? this.prompt.hint : 0;
    const resolving = this.memory.chain.find(e => e.index === this.memory.solving && e.player === 0 && !e.negated);
    const act = this.prompt.code || this.prompt.card?.code || resolving?.code || this.memory.lastActionCode;

    if (act === C.spLittleKnight && this.spEffectIndex() === 0 && this.prompt.cancelable && hint === H.fieldFirst &&
        cards.every(c => c.controller === 0) && this.spBanishWorth())
      return this.decide('sp-expand-target-pool-to-graveyard', { cancel: true });

    if (this.prompt.opcode === 26) {
      return this.selectToggleCard(cards, selected, min, max, act, hint);
    }

    if (this.prompt.opcode === 20) {
      const resolvedTributes = cards.map(c => this.resolveCard(c) ?? c);
      const items = resolvedTributes.map((c, i) => ({
        i,
        weight: Math.max(1, c.tribute ?? 1),
        score: this.scoreSelectCard(c, act, hint, resolvedTributes),
      }));
      let best: { indices: number[]; score: number } | null = null;
      const picked: number[] = [];
      const dfs = (start: number, totalWeight: number, totalScore: number) => {
        if (totalWeight >= min) {
          if (!best || picked.length < best.indices.length ||
              (picked.length === best.indices.length && totalScore > best.score)) {
            best = { indices: [...picked], score: totalScore };
          }
          return;
        }
        if (picked.length >= nativeMax) return;
        for (let idx = start; idx < items.length; idx++) {
          const it = items[idx]!;
          picked.push(it.i);
          dfs(idx + 1, totalWeight + it.weight, totalScore + it.score);
          picked.pop();
        }
      };
      dfs(0, 0, 0);
      const chosen = ((): { indices: number[]; score: number } | null => best)();
      if (!chosen) {
        if (this.prompt.cancelable) return this.decide('tribute-cancel', { cancel: true });
        throw new Error(`TenpaiPilot: insufficient candidates for selection (${cards.length}/${min})`);
      }
      return this.decide(`tribute-${act || 'generic'}`, { indices: chosen.indices });
    }

    if (cards.length < min) throw new Error(`TenpaiPilot: insufficient candidates for selection (${cards.length}/${min})`);
    if (cards.length === 0) return this.decide('select-empty', { indices: [] });

    // 1. Battle Phase attack target selection
    const lastAttack = this.memory.lastAttacker;
    if (this.prompt.opcode === 15 && (hint === H.attack || !hint && lastAttack?.code === act) &&
        isBattleAttackTargetPrompt(this.state.turnPlayer === 0, isBattlePhase(this.state.phase),
          this.memory.chain.length, min, max, cards)) {
      const attacker = lastAttack && this.ownMZ.find(c => cardKey(c) === cardKey(lastAttack));
      if (!attacker) throw new Error('TenpaiPilot: missing attack instance');
      const ranked = cards.map((c, i) => {
        const target = this.resolveCard(c) ?? c;
        const score = this.targetScore(attacker, target);
        const result = this.combat(attacker, target);
        if (score <= 0 || result.harm || result.lost) return { i, score };
        const remaining = this.ownMZ.filter(m => cardKey(m) !== cardKey(attacker) || this.remainingStrikes(m) > 1);
        const defenders = result.clear ? this.oppMZ.filter(m => zoneKey(m) !== zoneKey(target)) : this.oppMZ;
        const lethal = result.hit + this.projectDamage(remaining, defenders, {
          sequence: attacker.sequence, strikes: Math.max(0, this.remainingStrikes(attacker) - 1),
        }) >= this.state.lp[1];
        return { i, score: score + (lethal ? 900 : 0) };
      })
        .sort((a, b) => b.score - a.score);
      if (ranked[0].score <= 0 && this.prompt.cancelable) return this.decide('cancel-unsafe-attack', { cancel: true });
      return this.decide('select-battle-target', { indices: [ranked[0].i] });
    }

    // 2. Selecting which Synchro Monster to summon during Battle Phase Tenpai Synchro effect!
    if (cards.every(c => c.controller === 0 && c.location === EXTRA)) {
      const ranked = cards.map((rawC, i) => {
        const c = this.resolveCard(rawC) ?? rawC;
        return { i, c, sc: this.scoreExtraPick(c, act) };
      });
      ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);
      const take = Math.min(min, ranked.length);
      return this.decide('select-extra-pick', { indices: ranked.slice(0, take).map(r => r.i) });
    }

    // 3. Score each candidate contextually
    const resolvedCards = cards.map(c => this.resolveCard(c) ?? c);
    if (act === C.trident && hint === H.destroy && resolvedCards.every(c => c.controller === 0)) {
      const source = this.ownMZ.find(c => c.code === C.trident);
      if (source) {
        const legal = this.tridentPopCandidates().filter(c => resolvedCards.some(x => cardKey(c) === cardKey(x)));
        const group = this.tridentPlan(source, legal);
        const picks = group.map(c => resolvedCards.findIndex(x => cardKey(c) === cardKey(x)));
        if (picks.length >= min) return this.decide('select-minimal-trident-material', { indices: picks.slice(0, max) });
        if (this.prompt.cancelable) return this.decide('decline-unprofitable-trident-destruction', { cancel: true });
      }
    }
    const ranked = resolvedCards.map((c, i) => ({ i, c, sc: this.scoreSelectCard(c, act, hint, resolvedCards) }));
    ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);

    let take = min;
    if (act === C.droplet && cards.every(c => c.controller === 1 && c.location === MZ)) {
      // At resolution the core sets both bounds to the actual number sent as cost.
      if (min !== max || min === 0) throw new Error('TenpaiPilot: invalid Forbidden Droplet target count');
    } else if (act === C.droplet && max > min) {
      const threats = this.oppNegateThreatCount() || this.oppMZ.filter(isFaceUp).length;
      take = Math.max(min, Math.min(threats, max, ranked.filter(c => c.sc > 0).length));
    } else {
      while (take < max && take < ranked.length && ranked[take]!.sc > 0) take++;
    }

    const indices = ranked.slice(0, Math.min(take, ranked.length)).map(r => r.i);
    if (indices.length === 0 && min === 0 && this.prompt.cancelable) {
      return this.decide('select-cancel', { cancel: true });
    }
    return this.decide(`select-${act || 'generic'}`, { indices });
  }

  private selectToggleCard(cards: Card[], selected: Card[], min: number, max: number, act: number, hint: number): Decision {
    if (act === C.spLittleKnight && this.spEffectIndex() === 1 && selected.length >= 2 && this.prompt.finishable)
      return this.decide('toggle-finish-sp', { cancel: true });
    if (act === C.droplet && cards.every(c => c.controller === 0) && this.prompt.finishable &&
        selected.length >= Math.max(min, this.oppNegateThreatCount()))
      return this.decide('toggle-finish-droplet-cost', { cancel: true });
    if (this.prompt.finishable && selected.length >= min) {
      if (selected.length >= max) return this.decide('toggle-finish-max', { cancel: true });
      const bestRem = cards.reduce((m, c) => Math.max(m, this.scoreSelectCard(c, act, hint, cards)), -Infinity);
      if (bestRem <= 0) return this.decide('toggle-finish-done', { cancel: true });
    }
    if (cards.length === 0) return this.decide('toggle-finish-empty', { cancel: true });
    const ranked = cards.map((c, i) => ({ i, sc: act === C.spLittleKnight && this.spEffectIndex() === 1 &&
      selected.some(x => x.controller === c.controller) ? -12000 : this.scoreSelectCard(c, act, hint, cards) }));
    ranked.sort((a, b) => b.sc - a.sc || a.i - b.i);
    return this.decide(`toggle-pick-${act || 'generic'}`, { indices: [ranked[0]!.i] });
  }

  private scoreExtraPick(c: Card, act: number): number {
    const code = c.code;
    // Pot of Prosperity banish cost from Extra Deck: banish least-needed Synchros/Links!
    if (act === C.prosperity) {
      if (code === C.samurai) return 1000;
      if (code === C.chengying) return 960;
      if (code === C.hiita) return 940;
      if (code === C.promethean) return 920;
      if (code === C.moonlight) return 880;
      if (code === C.blackRose) return 860;
      if (code === C.spLittleKnight) return 820;
      if (code === C.spheres) return 750;
      if (code === C.baronne) return 700;
      if (code === C.trident) return 400;
      if (code === C.transcendent) return 200;
      if (code === C.bident) return 100;
      return 600;
    }

    // Battle Phase / Main Phase Synchro target choice!
    const inBP = isBattlePhase(this.state.phase);
    const hasSummoning = this.hasFaceUpSummoning();
    const oppLP = this.state.lp[1] ?? 8000;

    if (inBP) {
      // Trident Dragion with Sangen Summoning on field = 6000 x 3 = 18000 instant OTK!
      if (code === C.trident && (hasSummoning || this.tridentPopCandidates().length >= 2) && this.oppMZ.length <= 2) {
        return 1080;
      }
      // Transcendent Dragion locks opponent BP & forces Attack Position!
      if (code === C.transcendent && !this.hasTranscendentOnField()) {
        return 1050;
      }
      // Bident Dragion revives a FIRE Dragon from GY -> extends into Lv10!
      if (code === C.bident) {
        return 1020;
      }
      if (code === C.trident && oppLP <= 6000) return 1000;
      if (code === C.transcendent) return 960;
      if (code === C.moonlight && this.oppMZ.length > 0) return 900;
      if (code === C.samurai) return 850;
      if (code === C.baronne) return 820;
      return 700 + effectiveAtk(c) / 100;
    }

    // Main Phase Synchro pick
    if (code === C.baronne) return 1000;
    if (code === C.transcendent) return 960;
    if (code === C.bident) return 940;
    if (code === C.blackRose && this.blackRoseWorth()) return 920;
    if (code === C.moonlight && this.oppMZ.length > 0) return 880;
    return 700 + effectiveAtk(c) / 100;
  }

  private spEffectIndex() {
    const link = this.memory.chain.findLast(e => e.owner === 0 && e.code === C.spLittleKnight);
    return descIndex(C.spLittleKnight, this.prompt.description ?? link?.description ?? this.memory.lastActionDesc);
  }

  private hasDropletPayment(source: Card) {
    return [...this.ownHand, ...this.ownSZ, ...this.ownMZ].some(c =>
      cardKey(c) !== cardKey(source) && this.dropletCost(c) > 0);
  }

  private dropletCost(c: Card) {
    if (c.location === HAND) return this.scoreDiscardCost(c);
    if (c.location === SZ) {
      const resolving = this.memory.chain.some(e => e.owner === 0 && e.location === SZ && e.sequence === c.sequence);
      return resolving && c.code !== C.summoning && c.code !== C.droplet ? 1250 :
        c.code === C.summoning || c.code === C.kaimen ? -450 : 250;
    }
    if (protectedTerminal.has(c.code) && isFaceUp(c) && !disabled(c)) {
      const lone = this.oppMZ.length === 1 && isFaceUp(this.oppMZ[0]) ? this.oppMZ[0] : undefined;
      if (!lone) return -5000;
      const halved = { ...lone, attack: Math.floor(effectiveAtk(lone) / 2), disabled: true };
      const survivors = this.ownMZ.filter(m => cardKey(m) !== cardKey(c));
      const lethal = this.state.turnPlayer === 0 && !this.battleLethal() &&
        this.projectDamage(survivors, [halved]) >= this.state.lp[1];
      const attacking = this.state.turnPlayer === 1 && this.memory.attackingCard?.controller === 1 &&
        this.memory.attackingCard.sequence === lone.sequence;
      const target = this.memory.attackTarget;
      const targetPower = target && this.ownMZ.find(m => m.sequence === target.sequence && isAttackPos(m));
      const hit = target ? targetPower ? effectiveAtk(lone) - effectiveAtk(targetPower) : 0 : effectiveAtk(lone);
      const survival = attacking && hit >= this.state.lp[0] &&
        (effectiveAtk(halved) < this.state.lp[0] || survivors.some(m => battleStat(m) >= effectiveAtk(halved)));
      return lethal || survival ? 80 : -5000;
    }
    return this.memory.attackedKeys.has(cardKey(c)) ? 380 : 180 - effectiveAtk(c) / 20;
  }

  private scoreSelectCard(c: Card, act: number, hint: number, all: Card[]): number {
    const code = c.code;
    const loc = c.location;

    if (act === C.droplet && c.controller === 0 && [HAND, MZ, SZ].includes(loc)) return this.dropletCost(c);
    if (act === C.spLittleKnight && c.controller === 0) {
      if (this.spEffectIndex() !== 1) return -5000;
      return loc === MZ && code === C.spLittleKnight ? 1450 : protectedTerminal.has(code) ? -300 : 90;
    }
    if (act === C.hiita && c.controller === 1 && loc === GY)
      return this.hiitaTargets().some(t => zoneKey(t) === zoneKey(c)) ? 800 + effectiveAtk(c) / 10 : -500;

    // 1. Opponent field target (negate / destroy / banish / bounce / steal)
    if (c.controller === 1 && (loc === MZ || loc === SZ)) {
      if (act === C.imperm || act === C.veiler || act === C.droplet) {
        if (c.disabled) return -100;
        const last = this.memory.chain[this.memory.chain.length - 1];
        const isChainSource = !!last && last.player === 1 && last.location === loc && last.sequence === c.sequence;
        return (isChainSource ? 900 : 400) + publicNegationTargetValue(c) * 10 + effectiveAtk(c) / 100;
      }
      const mode = act === C.spheres || act === C.moonlight ? 'return' : act === C.spLittleKnight ? 'banish' : 'destroy';
      return 500 + publicFieldRemovalValue(c, new Set(), { mode }) * 15 + effectiveAtk(c) / 100;
    }

    // 2. Opponent GY target (Called by the Grave / Bystials / S:P / Hiita)
    if (c.controller === 1 && loc === GY) {
      if (act === C.called) {
        const chains = this.memory.chain.at(-1)?.code === C.called && this.memory.chain.at(-1)?.owner === 0
          ? this.memory.chain.slice(0, -1)
          : this.memory.chain;
        const calledCard = this.ownSZ.find(x => x.code === C.called) ??
          this.ownHand.find(x => x.code === C.called) ??
          { code: C.called, controller: 0, location: SZ, sequence: 0 };
        const targetFrame = { ...this.utilityFrame(), chains };
        const revTarget = this.memory.calledTarget ?? calledRevivalTargetInstance(calledCard, targetFrame);
        if (revTarget) {
          if (zoneKey(c) === zoneKey(revTarget) && c.code === revTarget.code) return 1500;
          if (c.code === revTarget.code) return 700;
        }
        const named = this.memory.calledCode ??
          drawInterruptionCounterTarget(calledCard, targetFrame) ??
          calledEffectTarget(calledCard, targetFrame);
        if (named !== undefined && code === named) return 1200;
        const last = chains[chains.length - 1];
        if (last && last.player === 1 && last.code === code) return 1200;
      }
      return 500 + publicGraveRemovalValue(c) * 20 + effectiveAtk(c) / 100;
    }

    // 3. Deck search / Deck SS (robust even if an intervening chain overwrote lastActionCode!)
    if (c.controller === 0 && loc === DECK) {
      // Searching "Sangen" Spell/Trap (Paidra)
      if (code === C.summoning || code === C.kaimen) {
        const hasSummoning = this.hasFaceUpSummoning() || this.ownHand.some(h => h.code === C.summoning);
        const inBP = isBattlePhase(this.state.phase);
        if ((inBP || hasSummoning) && code === C.kaimen) return 1050;
        if (!hasSummoning && !inBP && code === C.summoning) return 1020;
        if (code === C.kaimen) return 950;
        return 900;
      }

      const hasPaidra = this.ownMZ.some(m => m.code === C.paidra) || this.ownHand.some(h => h.code === C.paidra);
      const hasChundra = this.ownMZ.some(m => m.code === C.chundra) || this.ownHand.some(h => h.code === C.chundra);
      const hasFadra = this.ownMZ.some(m => m.code === C.fadra) || this.ownHand.some(h => h.code === C.fadra);
      const hasGYFire = this.hasOwnLv4OrLowerFireDragonInGY();

      if (act === C.chundra) {
        // Chundra damage step SS from Deck:
        // If we are crashing into a bigger monster and don't have Fadra, summon Fadra IMMEDIATELY to prevent battle destruction!
        if (this.oppMaxBattleStat() >= 1500 && !this.hasFadraProtection() && code === C.fadra) return 1080;
        if (this.memory.usedPaidraSearchTurn !== this.state.turn && code === C.paidra) return 1050;
        if (hasGYFire && code === C.fadra) return 1030;
        if (code === C.paidra) return 980;
        if (code === C.fadra) return 950;
        if (code === C.genroku) return 900;
      }
      if (act === C.genroku || act === C.spheres) {
        if (this.memory.usedPaidraSearchTurn !== this.state.turn && code === C.paidra) return 1080;
        if (!hasChundra && code === C.chundra) return 1050;
        if (code === C.paidra) return 1020;
        if (hasGYFire && code === C.fadra) return 990;
        if (code === C.chundra) return 960;
        return 700;
      }
      if (!hasPaidra && this.ownMZ.length === 0 && code === C.paidra) return 1050;
      if (!hasChundra && code === C.chundra) return 1020;
      if (hasGYFire && code === C.fadra) return 990;
      if (code === C.genroku) return 970;
      if (code === C.paidra) return 950;
      if (!hasFadra && code === C.fadra) return 930;
      return 700;
    }

    // 5. Sangen Kaimen SS from Hand
    if (act === C.kaimen && loc === HAND) {
      if (code === C.paidra && this.memory.usedPaidraSearchTurn !== this.state.turn) return 1050;
      if (code === C.chundra) return 1020;
      if (code === C.fadra && this.hasOwnLv4OrLowerFireDragonInGY()) return 990;
      if (code === C.paidra) return 960;
      if (code === C.fadra) return 920;
      if (code === C.genroku) return 880;
      return 500;
    }

    // 6. Bident / Fadra / Promethean GY revive
    if (c.controller === 0 && loc === GY) {
      // CRITICAL: Bident Dragion is a Lv7 TUNER! Revive a Lv3 NON-TUNER (Paidra/Fadra/Genroku) so 7+3=10 (Transcendent/Trident)!
      const bidentOnBoard = act === C.bident || this.ownMZ.some(m => m.code === C.bident && isFaceUp(m));
      if (bidentOnBoard && act !== C.fadra) {
        if (code === C.paidra && this.memory.usedPaidraSearchTurn !== this.state.turn) return 1090;
        if (code === C.fadra) return 1070;
        if (code === C.paidra) return 1060;
        if (code === C.genroku) return 1000;
        if (code === C.chundra) return 650; // Tuner + Tuner cannot Synchro!
        return 600 + effectiveAtk(c) / 100;
      }
      // Fadra (Lv3 non-tuner) revives Lv4 Tuner Chundra FIRST so 4+3=7!
      if (code === C.chundra) return 1050;
      if (code === C.paidra && this.memory.usedPaidraSearchTurn !== this.state.turn) return 1030;
      if (code === C.paidra) return 990;
      if (code === C.fadra) return 970;
      if (code === C.genroku) return 930;
      if (code === C.bident) return 900;
      return 600 + effectiveAtk(c) / 100;
    }

    // 7. Sangen Summoning (GY) doubling ATK of our Dragon Synchro!
    if (act === C.summoning && c.controller === 0 && loc === MZ && isSynchro(c)) {
      if (code === C.trident) return 1200; // 6000 x 3 = 18000!
      if (code === C.transcendent) return 1100; // 6000!
      if (code === C.bident) return 1000; // 5200!
      return 800 + effectiveAtk(c) / 10;
    }

    // 8. Trident Dragion popping own cards (up to 2)
    if (act === C.trident && c.controller === 0) {
      if (code === C.summoning && loc === SZ && isFaceUp(c)) return 1200; // Doubles Trident ATK!
      if (loc === SZ && code !== C.kaimen) return 850;
      if (loc === MZ && !protectedTerminal.has(c.code)) {
        if (this.memory.attackedKeys.has(cardKey(c)) || effectiveAtk(c) < 2500) return 700 - effectiveAtk(c) / 10;
        return -200;
      }
      return -300;
    }

    // 9. Bident / Transcendent GY revive follow-up destroy 1 card!
    if ((act === C.bident || act === C.transcendent) && hint === H.destroy) {
      if (c.controller === 0 && code === C.summoning && loc === SZ && isFaceUp(c) && isBattlePhase(this.state.phase)) {
        return 1150; // Pop own Summoning in BP to double ATK!
      }
      if (c.controller === 1) {
        return 900 + publicFieldRemovalValue(c, new Set(), { mode: 'destroy' }) * 15;
      }
      return -500;
    }

    // 10. Hieratic Spheres tribute cost (tribute ITSELF so its ② effect triggers!)
    if (act === C.spheres && c.controller === 0 && (hint === H.release || loc === MZ || loc === HAND)) {
      if (code === C.spheres && loc === MZ) return 1200;
      if (loc === HAND) return 300;
      return 200;
    }

    // 11. Discard / Send to GY cost (Sangen Summoning discard, Forbidden Droplet cost)
    if (hint === H.discard || (act === C.summoning && loc === HAND)) {
      return this.scoreDiscardCost(c);
    }

    // 12. Link / Extra Deck material selection on own field
    if (c.controller === 0 && loc === MZ && all.every(x => x.controller === 0 && x.location === MZ)) {
      if (code === C.baronne || code === C.transcendent || code === C.trident || code === C.spheres) return -500;
      if (this.memory.attackedKeys.has(cardKey(c))) return 900;
      if (code === C.genroku) return 860;
      if (code === C.fadra) return 820;
      if (code === C.paidra) return 800;
      if (code === C.chundra) return 760;
      return 600 - effectiveAtk(c) / 100;
    }

    return 500 + effectiveAtk(c) / 1000;
  }

  private scoreDiscardCost(c: Card): number {
    const code = c.code;
    // Duplicate board breakers or dead spells first!
    const dupCount = this.ownHand.filter(h => h.code === code).length;
    if (code === C.lightningStorm && this.hasOwnFaceUpCard()) return 1050; // Dead once face-up card exists!
    if (code === C.darkHole && this.ownMZ.length > 0) return 1020;
    if (code === C.summoning && this.hasFaceUpSummoning()) return 1000;
    if (code === C.duster && this.oppSZ.length === 0) return 980;
    if (code === C.heavyStorm && this.oppSZ.length === 0) return 970;
    if (code === C.raigeki && this.oppMZ.length === 0) return 950;
    if (dupCount >= 2 && BOARD_BREAKERS.has(code)) return 920;
    if (code === C.fadra && !this.hasOwnLv4OrLowerFireDragonInGY()) return 860;
    if (dupCount >= 2 && TENPAI_MONSTERS.has(code)) return 820;
    if (code === C.genroku && this.ownHand.some(h => h.code === C.paidra || h.code === C.chundra)) return 750;
    if (HANDTRAPS.has(code)) return 450 + (dupCount >= 2 ? 200 : 0);
    if (code === C.chundra && this.hasOwnFireDragonOnField()) return 50; // NEVER discard free SS Chundra!
    if (code === C.kaimen) return 80;
    if (code === C.chundra || code === C.paidra) return 120;
    return 500;
  }


}

function ingestMessages(memory: Memory, messages: readonly Message[]) {
  for (const msg of messages.slice(memory.processedMessages)) {
    if (!msg || typeof msg.raw !== 'string') continue;
    const op = msg.opcode ?? 0;
    const b = hexToBytes(msg.raw);

    if (op === 2 && b.length === 7 && b[1] === 11 && memory.solving) {
      const link = memory.chain.find(e => e.index === memory.solving);
      const zone = readU32(b, 3);
      if (link && link.code === C.imperm && !link.negated && link.location === SZ &&
          link.sequence !== undefined && link.sequence < 5 &&
          (zone === (1 << (link.sequence + 8)) || link.owner === 1 && zone === (1 << (link.sequence + 24)))) {
        link.impermColumn = link.owner === 0 ? link.sequence : 4 - link.sequence;
      }
    } else if (op === 40) {
      memory.resetTurn(memory.turn + 1);
    } else if ((op === 60 || op === 54) && b.length >= 9 && b[5] === 0 && b[6] === MZ) {
      memory.normalUsed = true;
    } else if (op === 50 && b.length >= 17) {
      const prev = zoneKey({ controller: b[5], location: b[6], sequence: b[7] });
      memory.equipped.delete(prev);
      if (b[6] === MZ) {
        for (const [gear, host] of memory.equipped) if (host === prev) memory.equipped.delete(gear);
        const attacks = memory.attackCounts.get(prev);
        memory.attackCounts.delete(prev);
        const added = memory.bonusAttacks.get(b[7]);
        if (b[5] === 0) memory.bonusAttacks.delete(b[7]);
        if (b[5] === b[9] && b[10] === MZ) {
          if (attacks) memory.attackCounts.set(zoneKey({ controller: b[9], location: MZ, sequence: b[11] }), attacks);
          if (added && b[9] === 0) memory.bonusAttacks.set(b[11], added);
        }
      }
      if (b[6] === SZ) memory.setBackrow.delete(prev);
      if (b[10] === SZ && b[12] & 10)
        memory.setBackrow.add(zoneKey({ controller: b[9], location: SZ, sequence: b[11] }));
      if (b[9] === 0 && b[10] === MZ && b[6] !== MZ) {
        memory.summonOrigins.set(b[11], b[6]);
        memory.attackedKeys.delete(cardKey({ controller: 0, location: MZ, sequence: b[11], code: artworkCode(readU32(b, 1) & 0x7fffffff) }));
      }
      const resolving = memory.chain.find(e => e.index === memory.solving);
      if (resolving?.code === C.trident && resolving.owner === 0 && b[5] === 0 &&
          (readU32(b, 13) & 1) && [MZ, SZ].includes(b[6])) resolving.destroyed = (resolving.destroyed ?? 0) + 1;
    } else if (op === 62 && b.length >= 9 && b[5] === 0) {
      memory.pendingDraws += memory.drawCost(memory.summonOrigins.get(b[7]) ?? 0);
      memory.summonOrigins.delete(b[7]);
    } else if (op === 63) {
      memory.taxedSummons += memory.pendingDraws;
      memory.pendingDraws = 0;
    } else if (op === 53 && b.length >= 10 && b[6] === SZ && b[8] & 10) {
      memory.setBackrow.add(zoneKey({ controller: b[5], location: SZ, sequence: b[7] }));
    } else if (op === 93 && b.length === 9) {
      memory.equipped.set(zoneKey({ controller: b[1], location: b[2], sequence: b[3] }),
        zoneKey({ controller: b[5], location: b[6], sequence: b[7] }));
    } else if (op === 95 && b.length === 5) {
      memory.equipped.delete(zoneKey({ controller: b[1], location: b[2], sequence: b[3] }));
    } else if (op === 83 && b.length === 2 + b[1] * 4) {
      const link = memory.chain.find(e => e.index === memory.solving) ?? memory.chain.at(-1);
      if (link) for (let i = 2; i < b.length; i += 4)
        link.targets = [...(link.targets ?? []), { controller: b[i], location: b[i + 1], sequence: b[i + 2] }];
    } else if (op === 70 && b.length >= 17) {
      const code = artworkCode(readU32(b, 1) & 0x7fffffff);
      const location = b[6] || b[10] || 0;
      const sequence = b[7] ?? 0;
      const owner = b[9] ?? 0;
      const desc = artworkDescription(readU32(b, 12));
      const index = b[16] ?? (memory.chain.length + 1);
      memory.chain.push({
        index,
        player: owner,
        owner,
        code,
        card: code,
        effect: descIndex(code, desc),
        location,
        sequence,
        description: desc,
        negated: false,
        disabled: false,
        key: `${index}:${code}:${location}:${sequence}`,
      });
    } else if (op === 72 && b.length >= 2) {
      memory.solving = b[1]!;
    } else if (op === 73 && b.length >= 2) {
      const idx = b[1]!;
      const link = memory.chain.find(e => e.index === idx);
      if (link?.player === 0 && !link.negated && link.location === MZ &&
          (link.code === C.genroku && link.description === C.genroku * 16 + 1 ||
            link.code === C.bident && link.description === C.bident * 16))
        memory.dragonLockedTurn = memory.turn;
      if (link && !link.negated) {
        if (link.owner === 1 && isDrawTax(link.code)) memory.drawTaxes.set(link.code, (memory.drawTaxes.get(link.code) ?? 0) + 1);
        if (link.code === C.droll) memory.drawLocked = true;
        if (link.impermColumn !== undefined)
          memory.impermColumns.add(link.impermColumn);
        if (link.owner === 0) {
          if (link.code === C.spLittleKnight && link.effect === 0) memory.directLocked = true;
          if (link.code === C.prosperity) memory.halfDamage = true;
          if (link.code === C.trident && link.destroyed && link.sequence !== undefined)
            memory.bonusAttacks.set(link.sequence, Math.min(2, link.destroyed));
        }
      }
      memory.chain = memory.chain.filter(e => e.index !== idx);
      memory.solving = 0;
    } else if (op === 74) {
      memory.chain = [];
      memory.solving = 0;
      memory.calledTarget = memory.calledCode = undefined;
    } else if ((op === 75 || op === 76) && b.length >= 2) {
      const idx = b[1] ?? 0;
      const entry = memory.chain.find(e => e.index === idx);
      if (entry) {
        entry.negated = true;
        entry.disabled = true;
      }
    } else if (op === 110 && b.length >= 9) {
      // MSG_ATTACK = 110 (raw[0] is opcode header)
      const ac = b[1] ?? 0;
      const as = b[3] ?? 0;
      const key = zoneKey({ controller: ac, location: b[2], sequence: as });
      if (memory.attackingCard?.controller !== ac || memory.attackingCard.sequence !== as) {
        memory.attackDeclarationsThisTurn += 1;
        memory.attackCounts.set(key, (memory.attackCounts.get(key) ?? 0) + 1);
      }
      memory.attackingCard = { controller: ac, sequence: as, code: 0, attack: 0 };
      if (b[6]) {
        memory.attackTarget = { controller: b[5] ?? 0, sequence: b[7] ?? 0, code: 0 };
      } else {
        memory.attackTarget = null;
      }
    } else if (op === 111 || op === 113 || op === 114) {
      memory.attackingCard = null;
      memory.attackTarget = null;
    }
  }
  memory.processedMessages = messages.length;
}

export class TenpaiPilot {
  private readonly cardPolicy = new CardPolicy();
  private readonly deck: { main: number[]; extra: number[] };
  private readonly memory = new Memory();

  constructor(deck: { main?: number[]; extra?: number[] } = {}) {
    const normalized = artworkDeck({ main: deck.main ?? [], extra: deck.extra ?? [] });
    this.deck = { main: normalized.main, extra: normalized.extra };
  }

  answer(state: State, history: readonly Message[] = []): Decision | null {
    if (!state?.prompt) return null;
    const newTurns = history.slice(this.memory.processedMessages).filter(msg => msg.opcode === 40).length;
    this.memory.resetTurn(state.turn - newTurns);
    const normalizedMessages = artworkMessages(history as never);
    ingestMessages(this.memory, normalizedMessages as readonly Message[]);
    const view = artworkView(state as never) as unknown as State;
    this.memory.setBackrow = new Set(view.cards.filter(c => c.location === SZ && !isFaceUp(c)).map(zoneKey));
    if (this.memory.attackingCard) {
      const atkCard = (view.cards ?? []).find(
        c => c.controller === this.memory.attackingCard!.controller && c.location === MZ && c.sequence === this.memory.attackingCard!.sequence,
      );
      if (atkCard) {
        this.memory.attackingCard.code = atkCard.code;
        this.memory.attackingCard.attack = effectiveAtk(atkCard);
        if (atkCard.controller === 0) {
          this.memory.lastAttacker = atkCard;
          this.memory.attackedKeys.add(cardKey(atkCard));
        }
      }
    }
    const quick = this.cardPolicy.answer(view, history);
    if (quick) return { ...quick, program: 'tenpai' };
    return new Engine(view, state, this.memory, this.deck).answer();
  }

  status() {
    return { program: 'tenpai' as const };
  }
}
