import { nativeEffectCode, offeredFlags } from './SharedNativePolicy.ts';
import { artworkCode, artworkDeck } from './SharedArtwork.ts';
import {
  bossRng,
  OMNISCIENT_HANDTRAPS,
  OMNISCIENT_REAL_BACKROW_TRAPS,
  type BossOpeningContext,
  type BossRuntimeHooks,
  type OmniscientView,
} from './BossPilotContract.ts';
import { SkyStrikerPilot } from './SkyStrikerPilot.ts';
import { buildSkyStrikerBossIntelDrawLua, SKYSTRIKER_BOSS_LUA_SCRIPT_NAME } from './SkyStrikerBossDestinyDraw.ts';

export const SKYSTRIKER_BOSS_CARDS = {
  raye: 26077387,         // 闪刀姬-零衣
  roze: 37351133,         // 闪刀姬-露世
  engage: 63166095,       // 闪刀起动-交闪
  linkage: 9726840,       // 闪刀起动-连刀
  lemnisgate: 34433770,   // 闪刀亚式-双纽闪门
  widowAnchor: 98338152,  // 闪刀机-黑寡妇抓锚
  sharkCannon: 51227866,  // 闪刀机-虎鲨加农炮
  multirole: 24010609,    // 闪刀机关-多任务战刀机
  hornetDrones: 52340444, // 闪刀机-大黄蜂浮游单元
  eagleBooster: 25733157, // 闪刀机-鹰式推进器
  afterburners: 99550630, // 闪刀术式-烈火再燃
  jammingWaves: 25955749, // 闪刀术式-妨害波纹
  areaZero: 50005218,     // 闪刀空域-零区
  herculesBase: 97616504, // 闪刀机构-大力神基地
  rota: 32807846,         // 增援
  upstart: 70368879,      // 成金哥布林
  talents: 25311006,      // 三战之才
  calledBy: 24224830,     // 墓穴的指名者
  duster: 18144506,       // 鹰身女妖的羽毛扫
  lightningStorm: 14532163, // 闪电风暴
  potOfDesires: 35261759, // 强欲而贪欲之壶
  raigeki: 12580477,      // 雷击
  changeOfHeart: 4031928, // 心变
  droplet: 24299458,      // 禁忌的一滴
  thrust: 35269904,       // 三战之号
  solemnJudgment: 41420027, // 神之宣告
  dimensionalFissure: 81674782, // 次元的裂缝
  dimensionalBarrier: 83326048, // 次元障壁
  dimensionShifter: 91800273, // 次元吸引者（大宇宙人）
  imperm: 10045474,       // 无限泡影
  ash: 14558127,          // 灰流丽
  maxx: 23434538,         // 增殖的G
  // Extra Deck
  zero: 76072561,         // 闪刀姬=零露
  kagari: 63288573,       // 闪刀姬-燎里
  shizuku: 90673288,      // 闪刀姬-雫空
  hayate: 8491308,        // 闪刀姬-飒天
  kaina: 12421694,        // 闪刀姬-魁奈
  amatsukami: 25072579,   // 试号闪刀姬-天津
  camellia: 63013339,     // 闪刀姬-卡米丽娅
  azalea: 98462037,       // 闪刀姬-阿泽莉娅
  engageZero: 17217034,   // 合体术式-交闪零式
  dharc: 8264361,         // 暗影之暗灵使 达克
  selene: 45819647,       // 神圣魔皇后 塞勒涅
  accesscode: 86066372,   // 访问码语者
  zeke: 75147529,         // 闪刀姬-泽克
  sp: 29301450,           // S：P小夜骑士
} as const;

const CORE_STARTERS = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.engage,
  SKYSTRIKER_BOSS_CARDS.raye,
  SKYSTRIKER_BOSS_CARDS.linkage,
  SKYSTRIKER_BOSS_CARDS.rota,
  SKYSTRIKER_BOSS_CARDS.hornetDrones,
]);

const HANDTRAPS = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.ash,
  SKYSTRIKER_BOSS_CARDS.maxx,
  SKYSTRIKER_BOSS_CARDS.imperm,
]);

const QUICK_DISRUPTIONS = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.solemnJudgment,
  SKYSTRIKER_BOSS_CARDS.dimensionalBarrier,
  SKYSTRIKER_BOSS_CARDS.widowAnchor,
  SKYSTRIKER_BOSS_CARDS.droplet,
  SKYSTRIKER_BOSS_CARDS.sharkCannon,
  SKYSTRIKER_BOSS_CARDS.linkage,
  SKYSTRIKER_BOSS_CARDS.lemnisgate,
  SKYSTRIKER_BOSS_CARDS.eagleBooster,
  SKYSTRIKER_BOSS_CARDS.imperm,
  SKYSTRIKER_BOSS_CARDS.calledBy,
]);

const SPELL_FUEL = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.upstart,
  SKYSTRIKER_BOSS_CARDS.potOfDesires,
  SKYSTRIKER_BOSS_CARDS.engage,
  SKYSTRIKER_BOSS_CARDS.multirole,
  SKYSTRIKER_BOSS_CARDS.areaZero,
  SKYSTRIKER_BOSS_CARDS.rota,
  SKYSTRIKER_BOSS_CARDS.afterburners,
  SKYSTRIKER_BOSS_CARDS.jammingWaves,
  SKYSTRIKER_BOSS_CARDS.thrust,
  SKYSTRIKER_BOSS_CARDS.talents,
]);

const BOARD_BREAKERS = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.lightningStorm,
  SKYSTRIKER_BOSS_CARDS.droplet,
  SKYSTRIKER_BOSS_CARDS.duster,
  SKYSTRIKER_BOSS_CARDS.widowAnchor,
  SKYSTRIKER_BOSS_CARDS.afterburners,
  SKYSTRIKER_BOSS_CARDS.jammingWaves,
  SKYSTRIKER_BOSS_CARDS.thrust,
  SKYSTRIKER_BOSS_CARDS.talents,
]);

const DROPLET_SAFE_DISCARD_PRIORITY = new Set<number>([
  SKYSTRIKER_BOSS_CARDS.upstart,
  SKYSTRIKER_BOSS_CARDS.areaZero,
  SKYSTRIKER_BOSS_CARDS.jammingWaves,
  SKYSTRIKER_BOSS_CARDS.afterburners,
  SKYSTRIKER_BOSS_CARDS.eagleBooster,
  SKYSTRIKER_BOSS_CARDS.lightningStorm,
  SKYSTRIKER_BOSS_CARDS.duster,
  SKYSTRIKER_BOSS_CARDS.potOfDesires,
  SKYSTRIKER_BOSS_CARDS.roze,
  SKYSTRIKER_BOSS_CARDS.ash,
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
 * Composes Sky Striker Intelligence Boss's opening 5-card hand strictly from her own 40-card deck:
 * - Going 1st: 1 core starter + 1 spell-fuel/draw + 2 quick disruptions + 1 anti-handtrap/handtrap.
 * - Going 2nd: 2 distinct handtraps + 3 starters/breakers (at least 1 core starter).
 */
export function composeSkyStrikerBossOpeningDeck(main: readonly number[], context: BossOpeningContext): number[] {
  const remaining = [...main];
  const next = bossRng((context.seed ^ (context.goesFirst ? 0x243f6a88 : 0x85a308d3)) >>> 0);
  const opening: number[] = [];
  const used = new Set<number>();

  if (context.goesFirst) {
    const s1 = pickFromPool(
      remaining,
      c => c === SKYSTRIKER_BOSS_CARDS.engage || c === SKYSTRIKER_BOSS_CARDS.raye,
      used,
      next,
      true,
    ) ?? pickFromPool(remaining, c => CORE_STARTERS.has(c), used, next, true);
    if (s1 !== undefined) opening.push(s1);

    const fuel = pickFromPool(remaining, c => SPELL_FUEL.has(c), used, next, true);
    if (fuel !== undefined) opening.push(fuel);

    for (let k = 0; k < 2; k++) {
      const q = pickFromPool(remaining, c => QUICK_DISRUPTIONS.has(c), used, next, true);
      if (q !== undefined) opening.push(q);
    }

    const anti = pickFromPool(
      remaining,
      c => c === SKYSTRIKER_BOSS_CARDS.calledBy || HANDTRAPS.has(c) || c === SKYSTRIKER_BOSS_CARDS.multirole,
      used,
      next,
      true,
    );
    if (anti !== undefined) opening.push(anti);
  } else {
    // Going 2nd (Balanced Pure Sky Striker + Control Toolbox): 2 distinct handtraps + 3 starters/breakers
    for (let k = 0; k < 2; k++) {
      const ht = pickFromPool(remaining, c => HANDTRAPS.has(c), used, next, true);
      if (ht !== undefined) opening.push(ht);
    }

    const s1 = pickFromPool(remaining, c => CORE_STARTERS.has(c), used, next, true);
    if (s1 !== undefined) opening.push(s1);

    for (let k = 0; k < 2; k++) {
      const s = pickFromPool(
        remaining,
        c => !HANDTRAPS.has(c) && (CORE_STARTERS.has(c) || QUICK_DISRUPTIONS.has(c) || SPELL_FUEL.has(c) || c === SKYSTRIKER_BOSS_CARDS.duster),
        used,
        next,
        true,
      );
      if (s !== undefined) opening.push(s);
    }
  }

  shuffleInPlace(remaining, next);
  while (opening.length < 5 && remaining.length > 0) opening.push(remaining.shift()!);
  return [...opening, ...remaining];
}

interface ChoiceItem {
  value: number;
  label?: string;
  card?: { code: number; controller?: number; location?: number; sequence?: number; position?: number; attack?: number };
}

interface BossPrompt {
  opcode: number;
  card?: ChoiceItem['card'];
  description?: number;
  count?: number;
  player?: number;
  code?: number;
  min?: number;
  max?: number;
  choices?: ChoiceItem[];
  cards?: Array<{ code: number; controller: number; location: number; sequence: number; position?: number; attack?: number }>;
}

interface BossState {
  turn?: number;
  turnPlayer?: number;
  phase?: number;
  lp?: [number, number];
  cards?: Array<{ code: number; controller: number; location: number; sequence: number; position?: number; attack?: number }>;
  prompt?: BossPrompt;
  omniscient?: OmniscientView;
}

const TEARLAMENTS_CLUES = new Set<number>([
  572850, 73956664, 37961969, 74078255, 32909498, 92731385, 77103950, 74920585, 84330567,
]);

function resolvingCardCode(history: readonly unknown[]): number {
  for (let i = history.length - 1; i >= Math.max(0, history.length - 25); i--) {
    const m = history[i] as { opcode?: number; raw?: string } | undefined;
    if (m?.opcode === 70 && typeof m.raw === 'string' && m.raw.length >= 10) {
      const b1 = parseInt(m.raw.slice(2, 4), 16);
      const b2 = parseInt(m.raw.slice(4, 6), 16);
      const b3 = parseInt(m.raw.slice(6, 8), 16);
      const b4 = parseInt(m.raw.slice(8, 10), 16);
      return ((b1 | (b2 << 8) | (b3 << 16) | (b4 << 24)) >>> 0);
    }
  }
  return 0;
}

interface FullIntel {
  readonly oppHasAsh: boolean;
  readonly oppHasImpermOrVeiler: boolean;
  readonly oppIsTearlaments: boolean;
  readonly oppRealBackrowSequences: ReadonlySet<number>;
  readonly oppBluffBackrowSequences: ReadonlySet<number>;
  readonly oppHandCount: number;
}

function analyzeFullIntel(view?: OmniscientView): FullIntel {
  const handCodes = new Set<number>();
  for (const c of view?.opponentHand ?? []) handCodes.add(artworkCode(c.code));
  const extraCodes = new Set<number>();
  for (const c of view?.opponentExtra ?? []) extraCodes.add(artworkCode(c.code));

  const realSeqs = new Set<number>();
  const bluffSeqs = new Set<number>();
  for (const s of view?.opponentSetSpells ?? []) {
    if (OMNISCIENT_REAL_BACKROW_TRAPS.has(artworkCode(s.code))) realSeqs.add(s.sequence);
    else bluffSeqs.add(s.sequence);
  }
  const oppIsTearlaments =
    [...handCodes].some(c => TEARLAMENTS_CLUES.has(c)) ||
    [...extraCodes].some(c => TEARLAMENTS_CLUES.has(c));
  return {
    oppHasAsh: handCodes.has(OMNISCIENT_HANDTRAPS.ash),
    oppHasImpermOrVeiler: handCodes.has(OMNISCIENT_HANDTRAPS.imperm) || handCodes.has(OMNISCIENT_HANDTRAPS.veiler),
    oppIsTearlaments,
    oppRealBackrowSequences: realSeqs,
    oppBluffBackrowSequences: bluffSeqs,
    oppHandCount: view?.opponentHand.length ?? 0,
  };
}

export class SkyStrikerBossPilot {
  private readonly base: SkyStrikerPilot;
  readonly bossHooks: BossRuntimeHooks;

  constructor(deck: { main: number[]; extra: number[] }) {
    const normalized = artworkDeck(deck);
    this.base = new SkyStrikerPilot(normalized);
    this.bossHooks = {
      omniscient: true,
      composeOpeningDeck: composeSkyStrikerBossOpeningDeck,
      buildPreloadScripts: ({ bossSeat }) => ({
        [SKYSTRIKER_BOSS_LUA_SCRIPT_NAME]: buildSkyStrikerBossIntelDrawLua(bossSeat),
      }),
    };
  }

  answer(state: unknown, history: readonly unknown[] = []): { answer: unknown; reason?: string } | null {
    const s = state as BossState;
    const p = s?.prompt;
    if (!p) return this.base.answer(state as never, history as never) ?? null;

    const intel = analyzeFullIntel(s.omniscient);
    const cards = s.cards ?? [];

    if (p.opcode === 11 && Array.isArray(p.choices)) {
      const override = this.decideMainPhase(p, cards, intel);
      if (override) return override;
    }

    if (p.opcode === 16 && Array.isArray(p.choices)) {
      const override = this.decideChain(s, p, cards, intel);
      if (override) return override;
    }

    if (p.opcode === 12 || p.opcode === 13) {
      const override = this.decideYesNo(p);
      if (override) return override;
    }

    if (p.opcode === 14 && Array.isArray(p.choices) && p.choices.length > 0) {
      const override = this.decideOption(p, cards, intel, history);
      if (override) return override;
    }

    if (p.opcode === 15 && Array.isArray(p.cards) && p.cards.length > 0) {
      const override = this.decideSelectCard(s, p, cards, intel, history);
      if (override) return override;
    }

    let baseDecision: { answer: unknown; reason?: string } | undefined;
    try {
      baseDecision = this.base.answer(state as never, history as never);
    } catch (err) {
      if ((p.opcode === 12 || p.opcode === 13) && String(err).includes('unrecognized')) {
        const pCode = nativeEffectCode(p);
        const isOwn = Object.values(SKYSTRIKER_BOSS_CARDS).includes(pCode as never);
        return { answer: { value: Number(isOwn) }, reason: `skystrikerboss_safe_yn_${pCode}` };
      }
      throw err;
    }

    // Before leaving Main Phase, set all quick Sky Striker disruptions & traps in hand
    if (p.opcode === 11 && Array.isArray(p.choices) && baseDecision?.answer && typeof baseDecision.answer === 'object') {
      const val = (baseDecision.answer as { value?: number }).value;
      if (val === 6 || val === 7) {
        const setTrap = this.pickQuickSpellToSet(p.choices, cards);
        if (setTrap) return setTrap;
      }
    }

    if (!baseDecision && (p.opcode === 140 || p.opcode === 141))
      return { answer: offeredFlags(p), reason: 'declare the requested native flags' };
    return baseDecision ?? null;
  }

  private decideMainPhase(
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: FullIntel,
  ): { answer: { value: number }; reason: string } | null {
    const choices = p.choices ?? [];

    // 0. Universal Control Toolbox: activate Dimensional Fissure immediately (spells still go to GY!)
    const hasFissureOnField = cards.some(
      c => c.controller === 0 && c.location === 8 && artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.dimensionalFissure,
    );
    if (!hasFissureOnField) {
      const fissure = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.dimensionalFissure && ch.label?.includes('发动'),
      );
      if (fissure) return { answer: { value: fissure.value }, reason: 'skystrikerboss_activate_dimensional_fissure' };
    }

    // 1. Always fire Upstart Goblin / Pot of Desires first (instant GY spell + triggers Intelligence Deck-Top Draw!)
    const upstart = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.upstart && ch.label?.includes('发动'),
    );
    if (upstart) return { answer: { value: upstart.value }, reason: 'skystrikerboss_upstart_intel_draw' };

    const myDeckCount = cards.filter(c => c.controller === 0 && c.location === 1).length;
    if (myDeckCount >= 14) {
      const desires = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.potOfDesires && ch.label?.includes('发动'),
      );
      if (desires) return { answer: { value: desires.value }, reason: 'skystrikerboss_pot_of_desires_draw' };
    }

    // 1b. Board clear with Lightning Storm (when we control no face-up cards) / Raigeki / Change of Heart
    const oppMonsters = cards.filter(c => c.controller === 1 && c.location === 4);
    const oppAtkMonsters = oppMonsters.filter(m => ((m.position ?? 1) & 0x1) !== 0);
    if (intel.oppRealBackrowSequences.size >= 1 || (!intel.oppIsTearlaments && oppAtkMonsters.length >= 1)) {
      const storm = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.lightningStorm && ch.label?.includes('发动'),
      );
      if (storm) return { answer: { value: storm.value }, reason: 'skystrikerboss_lightning_storm' };
    }
    if (oppMonsters.length >= 1) {
      if (!intel.oppIsTearlaments) {
        const raigeki = choices.find(
          ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.raigeki && ch.label?.includes('发动'),
        );
        if (raigeki) return { answer: { value: raigeki.value }, reason: 'skystrikerboss_raigeki_wipe' };
      }

      const coh = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.changeOfHeart && ch.label?.includes('发动'),
      );
      if (coh) return { answer: { value: coh.value }, reason: 'skystrikerboss_change_of_heart' };
    }

    // 1c. Safe Forbidden Droplet: only activate when opponent has a serious threat AND we have spare discard fodder!
    const myHand = cards.filter(c => c.controller === 0 && c.location === 2);
    const hasSafeFodder = myHand.some(c => DROPLET_SAFE_DISCARD_PRIORITY.has(artworkCode(c.code)));
    if (hasSafeFodder && (oppMonsters.length >= 2 || oppMonsters.some(m => (m.attack ?? 0) >= 2400))) {
      const droplet = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.droplet && ch.label?.includes('发动'),
      );
      if (droplet) return { answer: { value: droplet.value }, reason: 'skystrikerboss_safe_droplet' };
    }

    // 2. Full-intel backrow sniping: Duster if >= 2 real backrow threats, Jamming Waves if >= 1 real backrow threat
    if (intel.oppRealBackrowSequences.size >= 2) {
      const duster = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.duster && ch.label?.includes('发动'),
      );
      if (duster) return { answer: { value: duster.value }, reason: 'skystrikerboss_intel_duster_real_backrow' };
    }
    if (intel.oppRealBackrowSequences.size >= 1) {
      const jamming = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.jammingWaves && ch.label?.includes('发动'),
      );
      if (jamming) return { answer: { value: jamming.value }, reason: 'skystrikerboss_intel_jamming_real_backrow' };
    }

    // 3. Full-intel Ash-blossom baiting: lead with ROTA before Engage if opponent holds Ash
    if (intel.oppHasAsh) {
      const rota = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.rota && ch.label?.includes('发动'),
      );
      if (rota) return { answer: { value: rota.value }, reason: 'skystrikerboss_intel_bait_ash_with_rota' };
    }

    // 4. Prioritize Accesscode Talker / Sky Striker Ace = Zero Link Summons
    const summonAccess = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.accesscode && ch.label?.includes('特殊召唤'),
    );
    if (summonAccess) return { answer: { value: summonAccess.value }, reason: 'skystrikerboss_summon_accesscode_otk' };

    const summonZero = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.zero && ch.label?.includes('特殊召唤'),
    );
    if (summonZero) return { answer: { value: summonZero.value }, reason: 'skystrikerboss_summon_zero' };

    // 4c. Textbook 2025-2026 going-1st Linkage -> Sky Striker Ace = Zero bridge!
    // Only bridge when we have a Link-1 on field, Zero in Extra, and NO monsters clogging Main Monster Zones.
    const myMainMonsters = cards.filter(c => c.controller === 0 && c.location === 4 && c.sequence < 5);
    const hasZeroOnField = cards.some(c => c.controller === 0 && c.location === 4 && artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.zero);
    const hasZeroInExtra = cards.some(c => c.controller === 0 && c.location === 64 && artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.zero);
    const hasLink1OnField = cards.some(
      c => c.controller === 0 && c.location === 4 &&
        [SKYSTRIKER_BOSS_CARDS.kagari, SKYSTRIKER_BOSS_CARDS.hayate, SKYSTRIKER_BOSS_CARDS.shizuku].includes(artworkCode(c.code) as never),
    );
    if (myMainMonsters.length === 0 && !hasZeroOnField && hasZeroInExtra && hasLink1OnField) {
      const linkage = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.linkage && ch.label?.includes('发动'),
      );
      if (linkage) return { answer: { value: linkage.value }, reason: 'skystrikerboss_linkage_into_zero' };
    }

    // 5. Activate Lemnisgate if opponent has >= 1 threatening card on field and we can bounce
    const oppOnField = cards.filter(c => c.controller === 1 && (c.location === 4 || c.location === 8)).length;
    if (oppOnField >= 1) {
      const lemnis = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.lemnisgate && ch.label?.includes('发动'),
      );
      if (lemnis) return { answer: { value: lemnis.value }, reason: 'skystrikerboss_activate_lemnisgate' };
    }

    return null;
  }

  private pickQuickSpellToSet(
    choices: ChoiceItem[],
    cards: NonNullable<BossState['cards']>,
  ): { answer: { value: number }; reason: string } | null {
    const myBackrow = cards.filter(c => c.controller === 0 && c.location === 8).length;
    if (myBackrow >= 5) return null;
    const priority = [
      SKYSTRIKER_BOSS_CARDS.solemnJudgment,
      SKYSTRIKER_BOSS_CARDS.dimensionalBarrier,
      SKYSTRIKER_BOSS_CARDS.widowAnchor,
      SKYSTRIKER_BOSS_CARDS.imperm,
      SKYSTRIKER_BOSS_CARDS.sharkCannon,
      SKYSTRIKER_BOSS_CARDS.lemnisgate,
      SKYSTRIKER_BOSS_CARDS.linkage,
      SKYSTRIKER_BOSS_CARDS.calledBy,
      SKYSTRIKER_BOSS_CARDS.eagleBooster,
    ];
    for (const code of priority) {
      const setChoice = choices.find(
        ch => ch.card && artworkCode(ch.card.code) === code && QUICK_DISRUPTIONS.has(code) && ch.label?.includes('盖放'),
      );
      if (setChoice) return { answer: { value: setChoice.value }, reason: `skystrikerboss_set_quick_${code}` };
    }
    return null;
  }

  private decideChain(
    s: BossState,
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: FullIntel,
  ): { answer: { value: number }; reason: string } | null {
    const choices = p.choices ?? [];

    // -1. Dimension Shifter (大宇宙人): strictly fire when facing Tearlaments!
    const shifter = choices.find(ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.dimensionShifter);
    if (shifter && intel.oppIsTearlaments) {
      return { answer: { value: shifter.value }, reason: 'skystrikerboss_shifter_vs_tearlaments' };
    }

    // 0. Universal Control Toolbox: Dimensional Barrier (locks Fusion/Xyz/Synchro) & Solemn Judgment
    const myLp = s.lp?.[0] ?? 8000;
    const dBarrier = choices.find(ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.dimensionalBarrier);
    if (dBarrier && s.turnPlayer === 1) {
      return { answer: { value: dBarrier.value }, reason: 'skystrikerboss_flip_dimensional_barrier' };
    }
    const solemn = choices.find(ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.solemnJudgment);
    if (solemn && myLp >= 1500) {
      return { answer: { value: solemn.value }, reason: 'skystrikerboss_solemn_judgment' };
    }

    // 1. Sky Striker Ace = Zero:
    //    - On our turn: ONLY fire Effect 1 (on-summon search, desc === 76072561*16); NEVER self-tribute in Main Phase
    //      (which would summon Raye+Roze into Main Monster Zones and brick all Sky Striker Spells!).
    //    - On opponent's turn: fire Effect 2 to tribute Zero -> summon Raye+Roze & pop 1 opponent card!
    const zeroSearch = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.zero &&
        (ch.card as { description?: number }).description === SKYSTRIKER_BOSS_CARDS.zero * 16,
    );
    if (zeroSearch) {
      return { answer: { value: zeroSearch.value }, reason: 'skystrikerboss_zero_on_summon_search' };
    }
    const zeroTribute = choices.find(
      ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.zero && s.turnPlayer === 1,
    );
    if (zeroTribute) {
      const oppCards = cards.filter(c => c.controller === 1 && (c.location === 4 || c.location === 8)).length;
      if (oppCards >= 1) {
        return { answer: { value: zeroTribute.value }, reason: 'skystrikerboss_zero_opp_turn_pop' };
      }
    }

    // 2. Trial Sky Striker Ace - Amatsu: rewrite opponent 2000+ ATK monster effect
    const amatsu = choices.find(ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.amatsukami);
    if (amatsu) {
      return { answer: { value: amatsu.value }, reason: 'skystrikerboss_amatsu_rewrite' };
    }

    // 3. Lemnisgate GY Quick Link summon or bounce on opponent turn
    const lemnis = choices.find(ch => ch.card && artworkCode(ch.card.code) === SKYSTRIKER_BOSS_CARDS.lemnisgate);
    if (lemnis && s.turnPlayer === 1) {
      return { answer: { value: lemnis.value }, reason: 'skystrikerboss_lemnisgate_chain' };
    }

    return null;
  }

  private decideYesNo(p: BossPrompt): { answer: { value: number }; reason: string } | null {
    const code = nativeEffectCode(p);
    if (
      code === SKYSTRIKER_BOSS_CARDS.zero ||
      code === SKYSTRIKER_BOSS_CARDS.lemnisgate ||
      code === SKYSTRIKER_BOSS_CARDS.amatsukami ||
      code === SKYSTRIKER_BOSS_CARDS.camellia ||
      code === SKYSTRIKER_BOSS_CARDS.azalea ||
      code === SKYSTRIKER_BOSS_CARDS.engageZero ||
      code === SKYSTRIKER_BOSS_CARDS.accesscode
    ) {
      return { answer: { value: 1 }, reason: `skystrikerboss_duad_yes_${code}` };
    }
    return null;
  }

  private decideOption(
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: FullIntel,
    history: readonly unknown[],
  ): { answer: { value: number }; reason: string } | null {
    const code = artworkCode(p.code || resolvingCardCode(history));
    const choices = p.choices ?? [];
    if (code === SKYSTRIKER_BOSS_CARDS.lightningStorm && choices.length === 2) {
      // Lightning Storm: index 0 (14532163*16+0) = destroy Attack Position monsters; index 1 (+1) = destroy Spells/Traps
      const oppAtkMonsters = cards.filter(c => c.controller === 1 && c.location === 4 && ((c.position ?? 1) & 0x1) !== 0).length;
      const preferBackrow = intel.oppIsTearlaments || intel.oppRealBackrowSequences.size >= 2 || oppAtkMonsters === 0;
      const chosen = preferBackrow ? choices[1] : choices[0];
      return { answer: { value: chosen.value }, reason: preferBackrow ? 'skystrikerboss_storm_backrow' : 'skystrikerboss_storm_monsters' };
    }
    // Dimensional Barrier: always 5 options in fixed OCGCore order [0:Ritual, 1:Fusion, 2:Synchro, 3:Xyz, 4:Pendulum]
    if (code === SKYSTRIKER_BOSS_CARDS.dimensionalBarrier || choices.length === 5) {
      const oppAll = new Set<number>([
        ...cards.filter(c => c.controller === 1).map(c => artworkCode(c.code)),
        ...(intel.oppIsTearlaments ? [572850] : []),
      ]);
      const idx = intel.oppIsTearlaments
        ? 1 // Fusion
        : [...oppAll].some(c => [34909328, 8633261, 72238166, 97616504, 34022970].includes(c))
          ? 3 // Xyz
          : [...oppAll].some(c => [21140872, 91642007, 42542842, 74018812].includes(c))
            ? 2 // Synchro
            : 1; // Fusion default
      const chosen = choices[idx] ?? choices[0];
      return { answer: { value: chosen.value }, reason: `skystrikerboss_dbarrier_idx_${idx}` };
    }
    return null;
  }

  private decideSelectCard(
    s: BossState,
    p: BossPrompt,
    cards: NonNullable<BossState['cards']>,
    intel: FullIntel,
    history: readonly unknown[],
  ): { answer: { indices: number[] }; reason: string } | null {
    const list = p.cards ?? [];
    const promptCode = artworkCode(p.code || resolvingCardCode(history));
    const need = p.min ?? 1;

    // -1. Safe Forbidden Droplet cost selection: send ONLY 1-2 safe spare spells/monsters, NEVER core Raye/Engage/Zero!
    if (promptCode === SKYSTRIKER_BOSS_CARDS.droplet && list.every(c => c.controller === 0)) {
      const scored = list
        .map((c, i) => {
          const cd = artworkCode(c.code);
          let score = 0;
          if (DROPLET_SAFE_DISCARD_PRIORITY.has(cd)) score += 20;
          if (c.location === 8) score += 10; // already-resolving or spare spell on field
          if (cd === SKYSTRIKER_BOSS_CARDS.engage || cd === SKYSTRIKER_BOSS_CARDS.raye || cd === SKYSTRIKER_BOSS_CARDS.zero) score -= 50;
          return { i, score };
        })
        .sort((a, b) => b.score - a.score);
      const oppEffectMonsters = cards.filter(c => c.controller === 1 && c.location === 4).length;
      const pickCount = Math.max(need, Math.min(p.max ?? 1, oppEffectMonsters, 2, scored.filter(x => x.score >= 0).length || need));
      return {
        answer: { indices: scored.slice(0, pickCount).map(x => x.i) },
        reason: 'skystrikerboss_droplet_safe_cost',
      };
    }

    // 0. Engage! going-1st 1-card combo routing: Hornet Drones -> Kagari -> Engage -> Linkage -> Zero!
    if (promptCode === SKYSTRIKER_BOSS_CARDS.engage && need === 1 && list.every(c => c.controller === 0 && c.location === 1)) {
      const myMonsters = cards.filter(c => c.controller === 0 && c.location === 4);
      const hasZeroInExtra = cards.some(c => c.controller === 0 && c.location === 64 && artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.zero);
      const hasLinkageInHand = cards.some(c => c.controller === 0 && c.location === 2 && artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.linkage);
      if ((s.turn ?? 1) === 1 && myMonsters.length === 0) {
        const dronesIdx = list.findIndex(c => artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.hornetDrones);
        if (dronesIdx >= 0) return { answer: { indices: [dronesIdx] }, reason: 'skystrikerboss_engage_t1_hornet_drones' };
      }
      if (myMonsters.length >= 1 && hasZeroInExtra && !hasLinkageInHand) {
        const linkIdx = list.findIndex(c => artworkCode(c.code) === SKYSTRIKER_BOSS_CARDS.linkage);
        if (linkIdx >= 0) return { answer: { indices: [linkIdx] }, reason: 'skystrikerboss_engage_fetch_linkage_for_zero' };
      }
    }

    // 0b. Linkage Extra Deck summon selection: Main Phase -> Ace = Zero; Battle Phase -> Kagari / Zero OTK!
    if (promptCode === SKYSTRIKER_BOSS_CARDS.linkage && need === 1 && list.every(c => c.controller === 0 && c.location === 64)) {
      const inBattle = (s.phase ?? 0) >= 8 && (s.phase ?? 0) <= 128;
      const order = inBattle
        ? [SKYSTRIKER_BOSS_CARDS.kagari, SKYSTRIKER_BOSS_CARDS.zero, SKYSTRIKER_BOSS_CARDS.hayate, SKYSTRIKER_BOSS_CARDS.shizuku]
        : [SKYSTRIKER_BOSS_CARDS.zero, SKYSTRIKER_BOSS_CARDS.kagari, SKYSTRIKER_BOSS_CARDS.shizuku, SKYSTRIKER_BOSS_CARDS.hayate];
      for (const want of order) {
        const idx = list.findIndex(c => artworkCode(c.code) === want);
        if (idx >= 0) return { answer: { indices: [idx] }, reason: `skystrikerboss_linkage_summon_${want}` };
      }
    }

    // 0c. Triple Tactics Thrust search priority: Engage! -> Feather Duster -> Talents -> Afterburners
    if (promptCode === SKYSTRIKER_BOSS_CARDS.thrust && need === 1 && list.every(c => c.controller === 0 && c.location === 1)) {
      const order = intel.oppRealBackrowSequences.size >= 2
        ? [SKYSTRIKER_BOSS_CARDS.duster, SKYSTRIKER_BOSS_CARDS.engage, SKYSTRIKER_BOSS_CARDS.talents]
        : [SKYSTRIKER_BOSS_CARDS.engage, SKYSTRIKER_BOSS_CARDS.afterburners, SKYSTRIKER_BOSS_CARDS.talents, SKYSTRIKER_BOSS_CARDS.duster];
      for (const want of order) {
        const idx = list.findIndex(c => artworkCode(c.code) === want);
        if (idx >= 0) return { answer: { indices: [idx] }, reason: `skystrikerboss_thrust_search_${want}` };
      }
    }

    // 1. Sky Striker Ace = Zero search priority (location=1 deck or 16 GY)
    if (promptCode === SKYSTRIKER_BOSS_CARDS.zero && need === 1 && list.every(c => c.controller === 0 && (c.location === 1 || c.location === 16))) {
      const oppMonsters = cards.filter(c => c.controller === 1 && c.location === 4).length;
      const priority = oppMonsters >= 1
        ? [SKYSTRIKER_BOSS_CARDS.engage, SKYSTRIKER_BOSS_CARDS.widowAnchor, SKYSTRIKER_BOSS_CARDS.lemnisgate, SKYSTRIKER_BOSS_CARDS.linkage, SKYSTRIKER_BOSS_CARDS.afterburners]
        : [SKYSTRIKER_BOSS_CARDS.lemnisgate, SKYSTRIKER_BOSS_CARDS.widowAnchor, SKYSTRIKER_BOSS_CARDS.engage, SKYSTRIKER_BOSS_CARDS.linkage, SKYSTRIKER_BOSS_CARDS.multirole];
      for (const want of priority) {
        const idx = list.findIndex(c => artworkCode(c.code) === want);
        if (idx >= 0) return { answer: { indices: [idx] }, reason: `skystrikerboss_zero_search_${want}` };
      }
    }

    // 2. Full-intel backrow sniping: always pick a REAL trap over a bluff when selecting opponent face-down S/T
    if (need === 1 && intel.oppRealBackrowSequences.size > 0) {
      const hasOppBackrow = list.some(c => c.controller === 1 && c.location === 8);
      const hasBluff = list.some(c => c.controller === 1 && c.location === 8 && intel.oppBluffBackrowSequences.has(c.sequence));
      if (hasOppBackrow && hasBluff) {
        const realIdx = list.findIndex(
          c => c.controller === 1 && c.location === 8 && intel.oppRealBackrowSequences.has(c.sequence),
        );
        if (realIdx >= 0) {
          return { answer: { indices: [realIdx] }, reason: 'skystrikerboss_intel_snipe_real_backrow' };
        }
      }
    }

    return null;
  }
}
