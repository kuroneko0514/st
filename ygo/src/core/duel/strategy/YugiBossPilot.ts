import { nativeEffectCode } from './SharedNativePolicy.ts';
import { artworkCode, artworkDeck } from './SharedArtwork.ts';
import type { NativeMessage } from './SharedPilotGuardrails.ts';
import {
  bossRng,
  OMNISCIENT_HANDTRAPS,
  OMNISCIENT_REAL_BACKROW_TRAPS,
  type BossOpeningContext,
  type BossRuntimeHooks,
  type OmniscientView,
} from './BossPilotContract.ts';
import { ShiningSarcophagusPilot } from './ShiningSarcophagusPilot.ts';
import { buildYugiBossDestinyPrintLua, YUGI_BOSS_LUA_SCRIPT_NAME } from './YugiBossDestinyPrint.ts';

export const YUGI_BOSS_CARDS = {
  sarcophagus: 79791878,      // 光之黄金柜
  apprentice: 2501624,        // 魔术师的徒弟-黑魔术少女
  gadgetTrio: 92110878,       // 三色零件
  futureSilence: 78679226,    // 对未来的沉默
  ties: 32270212,             // 同伴的牵绊
  silentMagician: 65726770,   // 沉默魔术师·零
  silentSwordsman: 39321065,  // 沉默剑士·零
  gandoraG: 2333466,          // 破坏龙 甘多拉·禁忌
  gandoraX: 71525232,         // 破灭龙 甘多拉·交错
  blackMagician: 342673,      // 黑色魔术师-黑魔术师
  archfiend: 53008933,        // 恶魔光来
  marshmallon: 38505587,      // 增量棉花糖
  gaze: 22283204,             // 蒂迈欧之眼光
  destruction: 59400890,      // 毁灭之黑魔术师
  dragoon: 37818794,          // 超魔导龙骑士-真红眼龙骑士
  turnSilence: 5786513,       // 时间沉默
  darkMagicMirror: 59016454,  // 黑魔术防护罩 -反射镜力-
  stronghold: 27157727,       // 隐藏城 堡垒
  magicCylinder: 62279055,    // 魔法筒
  solemnJudgment: 41420027,   // 神之宣告
  dimensionalFissure: 81674782, // 次元的裂缝
  dimensionShifter: 91800273, // 次元吸引者（大宇宙人）
  dimensionalBarrier: 83326048, // 次元障壁
  soulRelease: 5758500,       // 魂之解放
  imperm: 10045474,           // 无限泡影
  ash: 14558127,              // 灰流丽
  maxx: 23434538,             // 增殖的G
  veiler: 97268402,           // 效果遮蒙者
  calledBy: 24224830,         // 墓穴的指名者
  talents: 25311006,          // 三战之才
  potOfGreed: 55144522,       // 强欲之壶
  raigeki: 12580477,          // 雷击
  changeOfHeart: 4031928,     // 心变
} as const;

const CORE_STARTERS = new Set<number>([
  YUGI_BOSS_CARDS.apprentice,
  YUGI_BOSS_CARDS.sarcophagus,
  YUGI_BOSS_CARDS.gadgetTrio,
  YUGI_BOSS_CARDS.futureSilence,
]);

const FIRST_ANTI_HANDTRAPS = new Set<number>([
  YUGI_BOSS_CARDS.calledBy,
  YUGI_BOSS_CARDS.ash,
  YUGI_BOSS_CARDS.talents,
]);

const SECOND_HANDTRAPS = new Set<number>([
  YUGI_BOSS_CARDS.ash,
  YUGI_BOSS_CARDS.maxx,
  YUGI_BOSS_CARDS.imperm,
  YUGI_BOSS_CARDS.veiler,
]);

const HEAVY_TRAPS_TO_SET = new Set<number>([
  YUGI_BOSS_CARDS.dimensionalBarrier,
  YUGI_BOSS_CARDS.solemnJudgment,
  YUGI_BOSS_CARDS.darkMagicMirror,
  YUGI_BOSS_CARDS.magicCylinder,
  YUGI_BOSS_CARDS.stronghold,
  YUGI_BOSS_CARDS.turnSilence,
  YUGI_BOSS_CARDS.imperm,
  YUGI_BOSS_CARDS.gaze,
  YUGI_BOSS_CARDS.calledBy,
]);

const TEARLAMENTS_MAIN_MONSTERS = new Set<number>([
  572850,   // 珠泪哀歌族·梅洛人鱼
  73956664, // 珠泪哀歌族·塞壬人鱼
  37961969, // 珠泪哀歌族·小美人鱼
  74078255, // 珠泪哀歌族·雷诺哈特
  32909498, // 珠泪哀歌族·俱舍怒威族
]);

const FUSION_ARCHETYPE_CLUES = new Set<number>([
  572850, 73956664, 37961969, 74078255, 32909498, 92731385, 77103950, 74920585, // Tearlaments
  68468459, 44362883, 62962630, 36637374, 48130397, 24094653, // Branded / Fusion
]);

const XYZ_ARCHETYPE_CLUES = new Set<number>([
  34909328, 8633261, 72238166, 97616504, 34022970, // Ryzeal
  32909498, 32909499, 68304193, 78534861, 31149212, // Kashtira
]);

const SYNCHRO_ARCHETYPE_CLUES = new Set<number>([
  21140872, 91642007, 42542842, 74018812, 95477924, // Tenpai
  37192109, 25050038, // Swordsoul / Centur-Ion
]);

const FIRST_ENGINE_POOL = new Set<number>([
  YUGI_BOSS_CARDS.apprentice,
  YUGI_BOSS_CARDS.sarcophagus,
  YUGI_BOSS_CARDS.gadgetTrio,
  YUGI_BOSS_CARDS.futureSilence,
  YUGI_BOSS_CARDS.ties,
  YUGI_BOSS_CARDS.gaze,
  YUGI_BOSS_CARDS.silentMagician,
  YUGI_BOSS_CARDS.blackMagician,
  YUGI_BOSS_CARDS.turnSilence,
  YUGI_BOSS_CARDS.dimensionalBarrier,
  YUGI_BOSS_CARDS.solemnJudgment,
  YUGI_BOSS_CARDS.darkMagicMirror,
  YUGI_BOSS_CARDS.magicCylinder,
  YUGI_BOSS_CARDS.imperm,
]);

const SECOND_PLAYMAKER_POOL = new Set<number>([
  YUGI_BOSS_CARDS.apprentice,
  YUGI_BOSS_CARDS.sarcophagus,
  YUGI_BOSS_CARDS.gadgetTrio,
  YUGI_BOSS_CARDS.futureSilence,
  YUGI_BOSS_CARDS.gandoraG,
  YUGI_BOSS_CARDS.ties,
  YUGI_BOSS_CARDS.gaze,
  YUGI_BOSS_CARDS.archfiend,
  YUGI_BOSS_CARDS.talents,
  YUGI_BOSS_CARDS.calledBy,
]);

const HIGH_VALUE_NEGATE_SPELLS = new Set<number>([
  18144506, // 鹰身女妖的羽毛扫
  14532163, // 闪电风暴
  12580477, // 雷击
  53129443, // 黑洞
  54693926, // 冥王结界波
  24299458, // 禁忌的一滴
  48130397, // 超融合
  25311006, // 三战之才
  24224830, // 墓穴的指名者
  19613556, // 大岚
  8267140,  // 宇宙旋风
  43898403, // 双龙卷
  83764718, // 死者苏生
]);

function shuffleInPlace<T>(items: T[], next: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function pickFromPool(
  remaining: number[],
  predicate: (code: number) => boolean,
  pickedCodes: Set<number>,
  next: () => number,
  preferDistinct = true,
): number | undefined {
  const candidates: number[] = [];
  for (let i = 0; i < remaining.length; i++) {
    const code = artworkCode(remaining[i]);
    if (!predicate(code)) continue;
    if (preferDistinct && pickedCodes.has(code)) continue;
    candidates.push(i);
  }
  if (!candidates.length && preferDistinct) {
    return pickFromPool(remaining, predicate, pickedCodes, next, false);
  }
  if (!candidates.length) return undefined;
  const idx = candidates[Math.floor(next() * candidates.length)];
  const [chosen] = remaining.splice(idx, 1);
  pickedCodes.add(artworkCode(chosen));
  return chosen;
}

/**
 * Composes Little Yugi Boss's opening 5-card hand while keeping the remaining 35 cards shuffled:
 * - Going 1st: 4 complementary engine/trap cards (at least 1 core starter + 1 trap/disruption) + 1 anti-handtrap.
 * - Going 2nd: 2 distinct handtraps + 3 complementary starters/breakers (at least 1 core starter).
 */
export function composeYugiBossOpeningDeck(main: readonly number[], context: BossOpeningContext): number[] {
  const remaining = [...main];
  const next = bossRng((context.seed ^ (context.goesFirst ? 0x51a7c301 : 0x9e3779b9)) >>> 0);
  const opening: number[] = [];
  const used = new Set<number>();

  if (context.goesFirst) {
    // 1 anti-handtrap (prefer Called by the Grave / Ash / Talents)
    const anti = pickFromPool(remaining, c => FIRST_ANTI_HANDTRAPS.has(c), used, next, true);
    if (anti !== undefined) opening.push(anti);

    // Starter 1: guaranteed core starter (prefer Apprentice or Shining Sarcophagus)
    const s1 = pickFromPool(
      remaining,
      c => c === YUGI_BOSS_CARDS.apprentice || c === YUGI_BOSS_CARDS.sarcophagus,
      used,
      next,
      true,
    ) ?? pickFromPool(remaining, c => CORE_STARTERS.has(c), used, next, true);
    if (s1 !== undefined) opening.push(s1);

    // Starter 2: second distinct core starter or extender
    const s2 = pickFromPool(
      remaining,
      c => CORE_STARTERS.has(c) || c === YUGI_BOSS_CARDS.ties || c === YUGI_BOSS_CARDS.gaze,
      used,
      next,
      true,
    );
    if (s2 !== undefined) opening.push(s2);

    // Heavy-trap slot 3: guaranteed signature trap/quick-play disruption (prefer Dimensional Barrier / Solemn / Turn Silence)
    const t1 = pickFromPool(
      remaining,
      c => c === YUGI_BOSS_CARDS.dimensionalBarrier || c === YUGI_BOSS_CARDS.solemnJudgment ||
        c === YUGI_BOSS_CARDS.turnSilence || c === YUGI_BOSS_CARDS.darkMagicMirror ||
        c === YUGI_BOSS_CARDS.magicCylinder || c === YUGI_BOSS_CARDS.imperm,
      used,
      next,
      true,
    );
    if (t1 !== undefined) opening.push(t1);

    // Slot 4: another distinct engine or trap card
    const s4 = pickFromPool(remaining, c => FIRST_ENGINE_POOL.has(c), used, next, true);
    if (s4 !== undefined) opening.push(s4);
  } else {
    // Going 2nd: 2 distinct handtraps
    for (let k = 0; k < 2; k++) {
      const ht = pickFromPool(remaining, c => SECOND_HANDTRAPS.has(c), used, next, true);
      if (ht !== undefined) opening.push(ht);
    }

    // 3 starters / board breakers (at least 1 core starter)
    const s1 = pickFromPool(remaining, c => CORE_STARTERS.has(c), used, next, true);
    if (s1 !== undefined) opening.push(s1);

    for (let k = 0; k < 2; k++) {
      const s = pickFromPool(remaining, c => SECOND_PLAYMAKER_POOL.has(c), used, next, true);
      if (s !== undefined) opening.push(s);
    }
  }

  shuffleInPlace(remaining, next);
  while (opening.length < 5 && remaining.length > 0) {
    opening.push(remaining.shift()!);
  }
  return [...opening, ...remaining];
}

interface ChoiceItem {
  value: number;
  label?: string;
  card?: { code: number; controller?: number; location?: number; sequence?: number; position?: number; attack?: number };
  description?: number;
}

interface BossPrompt {
  opcode: number;
  card?: ChoiceItem['card'];
  description?: number;
  player?: number;
  code?: number;
  min?: number;
  max?: number;
  cancelable?: boolean;
  choices?: ChoiceItem[];
  cards?: Array<{ code: number; controller: number; location: number; sequence: number; position?: number; attack?: number }>;
}

interface BossState {
  turn?: number;
  turnPlayer?: number;
  phase?: number;
  lp?: [number, number];
  cards?: Array<{ code: number; controller: number; location: number; sequence: number; position?: number; attack?: number; level?: number }>;
  prompt?: BossPrompt;
  omniscient?: OmniscientView;
}

interface OmniscientIntel {
  readonly oppHasAsh: boolean;
  readonly oppHasMaxx: boolean;
  readonly oppHasImperm: boolean;
  readonly oppHasVeiler: boolean;
  readonly oppHasNibiru: boolean;
  readonly oppHasDroll: boolean;
  readonly oppHandCodes: ReadonlySet<number>;
  readonly oppRealBackrowSequences: ReadonlySet<number>;
  readonly oppBluffBackrowSequences: ReadonlySet<number>;
  readonly oppHandCount: number;
}

function analyzeOmniscient(view?: OmniscientView): OmniscientIntel {
  const handCodes = new Set<number>();
  for (const c of view?.opponentHand ?? []) handCodes.add(artworkCode(c.code));

  const realSeqs = new Set<number>();
  const bluffSeqs = new Set<number>();
  for (const s of view?.opponentSetSpells ?? []) {
    const code = artworkCode(s.code);
    if (OMNISCIENT_REAL_BACKROW_TRAPS.has(code)) realSeqs.add(s.sequence);
    else bluffSeqs.add(s.sequence);
  }

  return {
    oppHasAsh: handCodes.has(OMNISCIENT_HANDTRAPS.ash),
    oppHasMaxx: handCodes.has(OMNISCIENT_HANDTRAPS.maxx) || handCodes.has(OMNISCIENT_HANDTRAPS.fuwalos),
    oppHasImperm: handCodes.has(OMNISCIENT_HANDTRAPS.imperm),
    oppHasVeiler: handCodes.has(OMNISCIENT_HANDTRAPS.veiler),
    oppHasNibiru: handCodes.has(OMNISCIENT_HANDTRAPS.nibiru),
    oppHasDroll: handCodes.has(OMNISCIENT_HANDTRAPS.droll),
    oppHandCodes: handCodes,
    oppRealBackrowSequences: realSeqs,
    oppBluffBackrowSequences: bluffSeqs,
    oppHandCount: view?.opponentHand.length ?? 0,
  };
}

export class YugiBossPilot {
  private readonly base: ShiningSarcophagusPilot;
  readonly bossHooks: BossRuntimeHooks;

  constructor(deck: { main: number[]; extra: number[] }) {
    const normalized = artworkDeck(deck);
    this.base = new ShiningSarcophagusPilot(normalized);
    this.bossHooks = {
      omniscient: true,
      composeOpeningDeck: composeYugiBossOpeningDeck,
      buildPreloadScripts: ({ bossSeat, seed }) => ({
        [YUGI_BOSS_LUA_SCRIPT_NAME]: buildYugiBossDestinyPrintLua(bossSeat, seed ?? 0),
      }),
    };
  }

  answer(state: unknown, history: readonly NativeMessage[] = []): { answer: unknown; reason?: string } | null {
    const s = state as BossState;
    const p = s?.prompt;
    if (!p) return this.base.answer(state as never, history);

    const intel = analyzeOmniscient(s.omniscient);
    const cards = s.cards ?? [];

    // 1. Main Phase (opcode 11): Destiny-printed staples, omniscient Ash-baiting, and heavy-trap setting
    if (p.opcode === 11 && Array.isArray(p.choices)) {
      const override = this.decideMainPhase(s, p, cards, intel);
      if (override) return override;
    }

    // 2. Chain / Quick-Effect window (opcode 16): Heavy-trap + omniscient precision disruption
    if (p.opcode === 16 && Array.isArray(p.choices)) {
      const override = this.decideChain(s, p, cards, intel);
      if (override) return override;
    }

    // 2b. Yes/No prompts (opcode 12 / 13) for Little Yugi Boss signature & Destiny-printed cards
    if (p.opcode === 12 || p.opcode === 13) {
      const override = this.decideYesNo(p);
      if (override) return override;
    }

    // 2c. Option selection (opcode 14): Omniscient Dimensional Barrier declaration
    if (p.opcode === 14 && Array.isArray(p.choices) && p.choices.length > 0) {
      const override = this.decideOption(p, cards, intel);
      if (override) return override;
    }

    // 3. Card selection (opcode 15): Omniscient targeting (Soul Release GY banish, snipe real backrow, steal strongest)
    if (p.opcode === 15 && Array.isArray(p.cards) && p.cards.length > 0) {
      const override = this.decideSelectCard(p, intel);
      if (override) return override;
    }

    let baseDecision: { answer: unknown; reason?: string } | null;
    try {
      baseDecision = this.base.answer(state as never, history);
    } catch (err) {
      if ((p.opcode === 12 || p.opcode === 13) && String(err).includes('unrecognized yes/no')) {
        const pCode = nativeEffectCode(p);
        const isOwnBossCard = Object.values(YUGI_BOSS_CARDS).includes(pCode as never);
        return { answer: { value: Number(isOwnBossCard) }, reason: `yugiboss_safe_yn_${pCode}` };
      }
      throw err;
    }

    // 4. Before leaving Main Phase (battle=6 / end=7), ensure all heavy traps in hand are set!
    if (p.opcode === 11 && Array.isArray(p.choices) && baseDecision?.answer && typeof baseDecision.answer === 'object') {
      const val = (baseDecision.answer as { value?: number }).value;
      if (val === 6 || val === 7) {
        const setTrap = this.pickHeavyTrapToSet(p.choices, cards);
        if (setTrap) return setTrap;
      }
    }

    return baseDecision;
  }

  private decideMainPhase(
    s: BossState,
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: OmniscientIntel,
  ): { answer: { value: number }; reason: string } | null {
    const choices = p.choices ?? [];
    const oppMonsters = cards.filter(c => c.controller === 1 && c.location === 4);
    const mySarcOnField = cards.some(c => c.controller === 0 && c.location === 8 && artworkCode(c.code) === YUGI_BOSS_CARDS.sarcophagus);

    // Instant Dimensional Fissure (anti-Tearlaments / GY floodgate + pumps Gandora-G)
    const hasFissureOnField = cards.some(
      c => c.controller === 0 && c.location === 8 && artworkCode(c.code) === YUGI_BOSS_CARDS.dimensionalFissure,
    );
    if (!hasFissureOnField) {
      const fissure = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.dimensionalFissure && ch.label?.includes('发动'),
      );
      if (fissure) return { answer: { value: fissure.value }, reason: 'yugiboss_activate_dimensional_fissure' };
    }

    // Instant Pot of Greed (from Destiny Print)
    const pot = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.potOfGreed && ch.label?.includes('发动'));
    if (pot) return { answer: { value: pot.value }, reason: 'yugiboss_destiny_pot_of_greed' };

    // Instant Soul Release (DM classic GY banish — crushes Tearlaments & pumps Gandora-G!)
    const oppGyCount = cards.filter(c => c.controller === 1 && c.location === 16).length;
    if (oppGyCount >= 2) {
      const soulRelease = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.soulRelease && ch.label?.includes('发动'),
      );
      if (soulRelease) return { answer: { value: soulRelease.value }, reason: 'yugiboss_destiny_soul_release' };
    }

    // Instant Raigeki when opponent controls monsters
    if (oppMonsters.length >= 1) {
      const raigeki = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.raigeki && ch.label?.includes('发动'));
      if (raigeki) return { answer: { value: raigeki.value }, reason: 'yugiboss_destiny_raigeki' };
    }

    // Instant Change of Heart when opponent controls a face-up threat
    if (oppMonsters.some(m => (m.attack ?? 0) >= 1800 || oppMonsters.length >= 1)) {
      const coh = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.changeOfHeart && ch.label?.includes('发动'));
      if (coh) return { answer: { value: coh.value }, reason: 'yugiboss_destiny_change_of_heart' };
    }

    // DSOD Gandora-X when opponent has a monster whose ATK is high or lethal
    const maxOppAtk = oppMonsters.reduce((best, m) => Math.max(best, m.attack ?? 0), 0);
    const oppLp = s.lp?.[1] ?? 8000;
    if (oppMonsters.length >= 1 && (maxOppAtk >= oppLp || maxOppAtk >= 2400)) {
      const gx = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.gandoraX && (ch.label?.includes('召唤') || ch.label?.includes('特殊召唤')),
      );
      if (gx) return { answer: { value: gx.value }, reason: 'yugiboss_destiny_gandora_x' };
    }

    // Omniscient Ash-blossom baiting: if opponent holds Ash, lead with Shining Sarcophagus or Future Silence
    // instead of pitching a card for Magician's Apprentice right into Ash!
    if (intel.oppHasAsh && !mySarcOnField) {
      const directSarc = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.sarcophagus && ch.label?.includes('发动'),
      );
      if (directSarc) return { answer: { value: directSarc.value }, reason: 'yugiboss_omniscient_bait_ash_with_sarc' };

      const futureSilence = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.futureSilence && ch.label?.includes('发动'),
      );
      const apprentice = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.apprentice && ch.label?.includes('特殊召唤'),
      );
      if (futureSilence && apprentice) {
        return { answer: { value: futureSilence.value }, reason: 'yugiboss_omniscient_bait_ash_with_future_silence' };
      }
    }

    // Prioritize Dark Magician of Destruction summon before Ties That Bind locks the Extra Deck
    const summonDestruction = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.destruction && ch.label?.includes('特殊召唤'),
    );
    if (summonDestruction) {
      return { answer: { value: summonDestruction.value }, reason: 'yugiboss_prioritize_destruction_before_ties_lock' };
    }

    // Prioritize Gaze of Timaeus to summon Dragoon immediately on Main Phase 1 before Ties That Bind
    const myDragoonOnField = cards.some(c => c.controller === 0 && c.location === 4 && artworkCode(c.code) === YUGI_BOSS_CARDS.dragoon);
    if (!myDragoonOnField) {
      const gaze = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.gaze && ch.label?.includes('发动'),
      );
      if (gaze) return { answer: { value: gaze.value }, reason: 'yugiboss_gaze_into_dragoon' };
    }

    return null;
  }

  private pickHeavyTrapToSet(
    choices: ChoiceItem[],
    cards: NonNullable<BossState['cards']>,
  ): { answer: { value: number }; reason: string } | null {
    const myBackrowCount = cards.filter(c => c.controller === 0 && c.location === 8).length;
    if (myBackrowCount >= 5) return null;

    const priority = [
      YUGI_BOSS_CARDS.dimensionalBarrier,
      YUGI_BOSS_CARDS.solemnJudgment,
      YUGI_BOSS_CARDS.turnSilence,
      YUGI_BOSS_CARDS.darkMagicMirror,
      YUGI_BOSS_CARDS.magicCylinder,
      YUGI_BOSS_CARDS.imperm,
      YUGI_BOSS_CARDS.gaze,
      YUGI_BOSS_CARDS.calledBy,
      YUGI_BOSS_CARDS.stronghold,
    ];
    for (const targetCode of priority) {
      const setChoice = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === targetCode && HEAVY_TRAPS_TO_SET.has(targetCode) && ch.label?.includes('盖放'),
      );
      if (setChoice) return { answer: { value: setChoice.value }, reason: `yugiboss_set_heavy_trap_${targetCode}` };
    }
    return null;
  }

  private decideChain(
    s: BossState,
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: OmniscientIntel,
  ): { answer: { value: number }; reason: string } | null {
    const choices = p.choices ?? [];
    const myLp = s.lp?.[0] ?? 8000;
    const oppLp = s.lp?.[1] ?? 8000;
    const oppMonsters = cards.filter(c => c.controller === 1 && c.location === 4);
    const maxOppAtk = oppMonsters.reduce((best, m) => Math.max(best, m.attack ?? 0), 0);

    // -1. Dimension Shifter (大宇宙人): drop immediately to shut down Tearlaments / GY decks for 2 turns!
    const shifter = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.dimensionShifter);
    if (shifter) {
      return { answer: { value: shifter.value }, reason: 'yugiboss_drop_dimension_shifter' };
    }

    // 0. Dimensional Barrier: omniscient floodgate lock on opponent's turn!
    const dBarrier = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.dimensionalBarrier);
    if (dBarrier && s.turnPlayer === 1 && this.inferOpponentBarrierType(cards, intel) !== null) {
      return { answer: { value: dBarrier.value }, reason: 'yugiboss_omniscient_dimensional_barrier' };
    }

    // 1. Magic Cylinder: lethal burn or stop a big attacker (>= 1800 ATK or would kill us)
    const cylinder = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.magicCylinder);
    if (cylinder && (maxOppAtk >= oppLp || maxOppAtk >= 1800 || maxOppAtk >= myLp)) {
      return { answer: { value: cylinder.value }, reason: 'yugiboss_magic_cylinder_counter' };
    }

    // 2. Dark Magic Mirror Force: wipe opponent's Attack Position monsters (avoid triggering Tearlaments main monsters unless lethal)
    const mirror = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.darkMagicMirror);
    const hasOnlyTearFloaters = oppMonsters.length > 0 && oppMonsters.every(m => TEARLAMENTS_MAIN_MONSTERS.has(artworkCode(m.code)));
    if (mirror && oppMonsters.length >= 1 && (!hasOnlyTearFloaters || maxOppAtk >= myLp)) {
      return { answer: { value: mirror.value }, reason: 'yugiboss_dark_magic_mirror_force' };
    }

    // 3. Stronghold the Hidden Fortress: flip to summon a high-ATK wall on opponent's turn
    const stronghold = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.stronghold);
    if (stronghold && s.turnPlayer === 1) {
      return { answer: { value: stronghold.value }, reason: 'yugiboss_stronghold_fortress' };
    }

    // 4. Solemn Judgment: omniscient precision negate (never waste below 1000 LP unless lethal)
    const solemn = choices.find(ch => ch.card && artworkCode(ch.card.code) === YUGI_BOSS_CARDS.solemnJudgment);
    if (solemn && myLp >= 1500) {
      const oppHasBoardBreaker = [...intel.oppHandCodes].some(code => HIGH_VALUE_NEGATE_SPELLS.has(code));
      // If opponent has few follow-ups left in hand, or we are on opponent's turn, negate decisively!
      if (s.turnPlayer === 1 && (!oppHasBoardBreaker || intel.oppHandCount <= 3)) {
        return { answer: { value: solemn.value }, reason: 'yugiboss_omniscient_solemn_judgment' };
      }
      // On our turn, negate opponent's disruption traps/quick-plays
      if (s.turnPlayer === 0) {
        return { answer: { value: solemn.value }, reason: 'yugiboss_solemn_protect_turn' };
      }
    }

    return null;
  }

  private decideYesNo(p: BossPrompt): { answer: { value: number }; reason: string } | null {
    const code = nativeEffectCode(p);
    if (
      code === YUGI_BOSS_CARDS.gandoraX ||
      code === YUGI_BOSS_CARDS.stronghold ||
      code === YUGI_BOSS_CARDS.darkMagicMirror ||
      code === YUGI_BOSS_CARDS.magicCylinder ||
      code === YUGI_BOSS_CARDS.dimensionalBarrier ||
      code === YUGI_BOSS_CARDS.soulRelease
    ) {
      return { answer: { value: 1 }, reason: `yugiboss_signature_yes_${code}` };
    }
    return null;
  }

  private inferOpponentBarrierType(
    cards: NonNullable<BossState['cards']>,
    intel: OmniscientIntel,
  ): 'fusion' | 'xyz' | 'synchro' | 'ritual' | null {
    const oppCodes = new Set<number>(intel.oppHandCodes);
    for (const c of cards) {
      if (c.controller === 1) oppCodes.add(artworkCode(c.code));
    }
    let fusionHits = 0, xyzHits = 0, synchroHits = 0;
    for (const code of oppCodes) {
      if (FUSION_ARCHETYPE_CLUES.has(code)) fusionHits++;
      if (XYZ_ARCHETYPE_CLUES.has(code)) xyzHits++;
      if (SYNCHRO_ARCHETYPE_CLUES.has(code)) synchroHits++;
    }
    if (fusionHits >= 1 && fusionHits >= xyzHits && fusionHits >= synchroHits) return 'fusion';
    if (xyzHits >= 1 && xyzHits >= synchroHits) return 'xyz';
    if (synchroHits >= 1) return 'synchro';
    return null;
  }

  private decideOption(
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: OmniscientIntel,
  ): { answer: { value: number }; reason: string } | null {
    const choices = p.choices ?? [];
    // OCGCore system string IDs for Dimensional Barrier:
    // 1057=Ritual, 1056=Fusion, 1063=Synchro, 1073=Xyz, 1074=Pendulum
    const values = choices.map(c => c.value);
    const isBarrierById = values.includes(1056) && values.includes(1073);
    const labels = choices.map(c => String(c.label ?? ''));
    const isBarrierByLabel =
      labels.some(l => l.includes('融合') || /fusion/i.test(l)) &&
      labels.some(l => l.includes('超量') || /xyz/i.test(l));
    if (!isBarrierById && !isBarrierByLabel) return null;

    const target = this.inferOpponentBarrierType(cards, intel) ?? 'fusion';
    const targetIdMap: Record<typeof target, number> = {
      fusion: 1056,
      synchro: 1063,
      xyz: 1073,
      ritual: 1057,
    };
    const byId = choices.find(c => c.value === targetIdMap[target]);
    if (byId) {
      return { answer: { value: byId.value }, reason: `yugiboss_dimensional_barrier_${target}` };
    }
    const matchers: Record<typeof target, RegExp> = {
      fusion: /融合|fusion/i,
      xyz: /超量|xyz/i,
      synchro: /同调|synchro/i,
      ritual: /仪式|ritual/i,
    };
    const byLabel = choices.find(c => matchers[target].test(String(c.label ?? '')));
    if (byLabel) {
      return { answer: { value: byLabel.value }, reason: `yugiboss_dimensional_barrier_${target}` };
    }
    return null;
  }

  private decideSelectCard(
    p: BossPrompt,
    intel: OmniscientIntel,
  ): { answer: { indices: number[] }; reason: string } | null {
    const list = p.cards ?? [];
    const promptCode = p.code ? artworkCode(p.code) : 0;

    // Soul Release: banish up to 5 cards strictly from opponent's GY (prefer Tearlaments/monsters)
    if (promptCode === YUGI_BOSS_CARDS.soulRelease) {
      const oppGy = list
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.controller === 1 && c.location === 16)
        .sort((a, b) => {
          const aScore = (TEARLAMENTS_MAIN_MONSTERS.has(artworkCode(a.c.code)) ? 10 : 0) + ((a.c.attack ?? -1) >= 0 ? 5 : 1);
          const bScore = (TEARLAMENTS_MAIN_MONSTERS.has(artworkCode(b.c.code)) ? 10 : 0) + ((b.c.attack ?? -1) >= 0 ? 5 : 1);
          return bScore - aScore;
        });
      const maxPick = Math.min(p.max ?? 5, oppGy.length);
      if (maxPick >= (p.min ?? 1)) {
        return {
          answer: { indices: oppGy.slice(0, maxPick).map(x => x.i) },
          reason: 'yugiboss_soul_release_banish_opp_gy',
        };
      }
    }

    // Change of Heart / Archfiend's Advent: steal the highest-ATK opponent monster
    if (promptCode === YUGI_BOSS_CARDS.changeOfHeart || promptCode === YUGI_BOSS_CARDS.archfiend) {
      let bestIdx = -1;
      let bestAtk = -1;
      list.forEach((c, i) => {
        if (c.controller === 1 && c.location === 4) {
          const atk = c.attack ?? 0;
          if (atk > bestAtk) {
            bestAtk = atk;
            bestIdx = i;
          }
        }
      });
      if (bestIdx >= 0) {
        return { answer: { indices: [bestIdx] }, reason: 'yugiboss_steal_strongest_monster' };
      }
    }

    // Omniscient backrow targeting: when selecting among opponent face-down spells/traps,
    // snipe a REAL trap and never waste removal on a bluff!
    const needCount = p.min ?? 1;
    if (needCount === 1 && intel.oppRealBackrowSequences.size > 0) {
      const hasOppBackrow = list.some(c => c.controller === 1 && c.location === 8);
      const hasBluff = list.some(c => c.controller === 1 && c.location === 8 && intel.oppBluffBackrowSequences.has(c.sequence));
      if (hasOppBackrow && hasBluff) {
        const realIdx = list.findIndex(
          c => c.controller === 1 && c.location === 8 && intel.oppRealBackrowSequences.has(c.sequence),
        );
        if (realIdx >= 0) {
          return { answer: { indices: [realIdx] }, reason: 'yugiboss_omniscient_snipe_real_backrow' };
        }
      }
    }

    return null;
  }
}
