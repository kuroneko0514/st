/**
 * Contracts for dedicated Boss Pilots with optional omniscient inspection
 * (reading opponent hand and face-down set cards), opening hand composition,
 * and OCGCore Lua preload hooks (e.g. anime-accurate Destiny Print).
 *
 * Ordinary non-boss pilots omit `bossHooks` entirely and remain untouched.
 */

export interface OmniscientCard {
  readonly code: number;
  readonly location: number;
  readonly sequence: number;
  readonly position: number;
  readonly attack?: number;
  readonly defense?: number;
}

export interface OmniscientView {
  /** Opponent's complete hand (true card codes). */
  readonly opponentHand: readonly OmniscientCard[];
  /** Opponent's face-down monsters on field (true card codes). */
  readonly opponentSetMonsters: readonly OmniscientCard[];
  /** Opponent's face-down spells/traps on field (true card codes). */
  readonly opponentSetSpells: readonly OmniscientCard[];
  /** Opponent's top 3 cards in Main Deck (true card codes, top-most first). */
  readonly opponentDeckTop?: readonly OmniscientCard[];
  /** Opponent's complete Extra Deck (true card codes). */
  readonly opponentExtra?: readonly OmniscientCard[];
}

export interface BossOpeningContext {
  /** True when the Boss takes Turn 1 (Core seat 0). */
  readonly goesFirst: boolean;
  /** Deterministic uint32 seed for this duel session. */
  readonly seed: number;
}

export interface BossPreloadContext {
  readonly bossSeat: 0 | 1;
  readonly humanSeat: 0 | 1;
  readonly seed?: number;
}

export interface BossRuntimeHooks {
  /** Enables real-time opponent hand + face-down set card inspection. */
  readonly omniscient?: boolean;
  /** Reorders the Boss main deck so indices 0..4 form the desired opening hand. */
  readonly composeOpeningDeck?: (main: readonly number[], context: BossOpeningContext) => number[];
  /** Supplies extra Lua scripts (filename -> Lua source) to preload into OCGCore before startDuel. */
  readonly buildPreloadScripts?: (context: BossPreloadContext) => Record<string, string>;
}

/** Well-known handtrap codes for omniscient mind-reading heuristics. */
export const OMNISCIENT_HANDTRAPS = {
  ash: 14558127,       // 灰流丽
  maxx: 23434538,      // 增殖的G
  imperm: 10045474,    // 无限泡影
  veiler: 97268402,    // 效果遮蒙者
  nibiru: 27204311,    // 原始生命态 尼比鲁
  droll: 94145021,     // 小丑与锁鸟
  ghostOgre: 59438930, // 幽鬼兔
  ghostBelle: 73642296,// 屋敷童
  fuwalos: 42141493,   // 欢聚友伴·茸茸长尾山雀
  purulia: 84192580,   // 欢聚友伴·抖抖海月水母
  dominusImpulse: 40366667, // 灵王的波动
  dominusPurge: 97045737,   // 圣王的粉碎
} as const;

/** Real backrow threats that are NOT bluffs when set face-down. */
export const OMNISCIENT_REAL_BACKROW_TRAPS = new Set<number>([
  10045474, // 无限泡影
  41420027, // 神之宣告
  40605147, // 神之通告
  84749824, // 神之警告
  24224830, // 墓穴的指名者
  65681983, // 抹杀之指名者
  83326048, // 次元障壁
  82732705, // 技能抽取
  24207889, // 千查万别
  90411554, // 御前试合
  53334471, // 群雄割据
  77515704, // 龙之束缚
  48130397, // 超融合
  24299458, // 禁忌的一滴
  97045737, // 圣王的粉碎
  40366667, // 灵王的波动
  62279055, // 魔法筒
  44095762, // 神圣防护罩 -反射镜力-
  59016454, // 黑魔术防护罩 -反射镜力-
  29401950, // 奈落的落穴
  53582587, // 激流葬
  97268402, // 效果遮蒙者
  4206964,  // 陷阱无力化
  21074344, // 天龙雪狱
  99188141, // 事务回滚
  5786513,  // 时间沉默
]);

/** Deterministic PRNG helper (Mulberry32) for Boss opening hand composition. */
export function bossRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}
