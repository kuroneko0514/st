import { artworkCode, artworkDescription, artworkMessages } from './SharedArtwork.ts';
import { publicBattleAttackValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard } from './SharedUtilityPolicy.ts';

export { REFLECT_DAMAGE_MONSTERS } from './SharedOpponentEvaluation.ts';

export const SHARED_LOC = {
  DECK: 0x01,
  HAND: 0x02,
  MZ: 0x04,
  SZ: 0x08,
  GY: 0x10,
  BANISHED: 0x20,
  EXTRA: 0x40,
  OVERLAY: 0x80,
} as const;

export const SHARED_POS = {
  FACE_UP: 0x5,
  FACE_DOWN: 0xa,
  ATTACK: 0x1,
  DEFENSE: 0x4,
} as const;

export const GENERIC_CODES = {
  // Handtraps
  ash: 14558127,
  maxx: 23434538,
  veiler: 97268402,
  imperm: 10045474,
  nibiru: 27204311,
  belle: 73642296,
  ogre: 59438930,
  droll: 94145021,
  fuwalos: 42141493,
  purulia: 84192580,
  meowls: 87126721,

  // Common Extra Deck Staples & Sub-engines
  spLittleKnight: 29301450,
  ipMasquerena: 65741786,
  dharc: 8264361,
  selene: 45819647,
  accesscode: 86066372,
  doomedDragon: 58071334,
  bigGabonga: 34001672,
  grandBreakout: 29111045,
  droplet: 24299458,
} as const;

export const GENERIC_HANDTRAPS = new Set<number>([
  GENERIC_CODES.ash,
  GENERIC_CODES.maxx,
  GENERIC_CODES.veiler,
  GENERIC_CODES.imperm,
  GENERIC_CODES.nibiru,
  GENERIC_CODES.belle,
  GENERIC_CODES.ogre,
  GENERIC_CODES.droll,
  GENERIC_CODES.fuwalos,
  GENERIC_CODES.purulia,
  GENERIC_CODES.meowls,
]);

export type GuardrailCard = {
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
  disabled?: boolean;
};

export type GuardrailPrompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  cancelable?: boolean;
  finishable?: boolean;
  min?: number;
  max?: number;
  code?: number;
  description?: number;
  card?: GuardrailCard;
  cards?: GuardrailCard[];
  selected?: GuardrailCard[];
};

export type NativeMessage = { opcode: number; raw: string };

export function isValidNativeMessage(message: unknown): message is NativeMessage {
  const { opcode, raw } = (message ?? {}) as Partial<NativeMessage>;
  return typeof raw === 'string' && raw.length % 2 === 0 && /^[0-9a-f]+$/i.test(raw) &&
    Number.parseInt(raw.slice(0, 2), 16) === opcode;
}

export type ParsedNativeEvent =
  | { kind: 'new_turn' }
  | { kind: 'chain_end' }
  | { kind: 'chain_solving'; chainIndex: number }
  | { kind: 'chain_solved'; chainIndex: number }
  | { kind: 'chain_negated'; chainIndex: number }
  | {
      kind: 'chaining';
      code: number;
      controller: number;
      location: number;
      sequence: number;
      desc: number;
      chainIndex: number;
    }
  | {
      kind: 'move';
      code: number;
      prevController: number;
      prevLocation: number;
      newController: number;
      newLocation: number;
      reason: number;
      destroyedByEffect: boolean;
    }
  | {
      kind: 'sp_summoning';
      code: number;
      controller: number;
    };

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function readU32(raw: Uint8Array, at: number): number {
  return (raw[at] | (raw[at + 1] << 8) | (raw[at + 2] << 16) | (raw[at + 3] << 24)) >>> 0;
}

/**
 * Canonical OCGCore native message parser.
 * Guarantees raw[0] opcode prefix offset is ALWAYS handled correctly across all pilots.
 */
export function parseNativeMessages(history: readonly NativeMessage[], startIndex = 0): ParsedNativeEvent[] {
  const slice = artworkMessages(history.slice(startIndex).filter(isValidNativeMessage));
  const out: ParsedNativeEvent[] = [];
  for (const msg of slice) {
    const raw = hexToBytes(msg.raw);
    if (msg.opcode === 40) {
      out.push({ kind: 'new_turn' });
    } else if (msg.opcode === 70 && raw.length >= 17) {
      // raw[0]=70, code=u32(1), ctrl=raw[9], loc=raw[6]||raw[10], seq=raw[7], desc=u32(12), idx=raw[16]
      out.push({
        kind: 'chaining',
        code: artworkCode(readU32(raw, 1) & 0x7fffffff),
        controller: raw[9],
        location: raw[6] || raw[10],
        sequence: raw[7],
        desc: artworkDescription(readU32(raw, 12)),
        chainIndex: raw[16],
      });
    } else if (msg.opcode === 72 && raw.length >= 2) {
      out.push({ kind: 'chain_solving', chainIndex: raw[1] });
    } else if (msg.opcode === 73) {
      out.push({ kind: 'chain_solved', chainIndex: raw[1] ?? 0 });
    } else if (msg.opcode === 74) {
      out.push({ kind: 'chain_end' });
    } else if ((msg.opcode === 75 || msg.opcode === 76) && raw.length >= 2) {
      out.push({ kind: 'chain_negated', chainIndex: raw[1] });
    } else if (msg.opcode === 50 && raw.length >= 17) {
      // raw[0]=50, code=u32(1), prevCtrl=raw[5], prevLoc=raw[6], newCtrl=raw[9], newLoc=raw[10], reason=u32(13)
      const reason = readU32(raw, 13);
      out.push({
        kind: 'move',
        code: artworkCode(readU32(raw, 1) & 0x7fffffff),
        prevController: raw[5],
        prevLocation: raw[6],
        newController: raw[9],
        newLocation: raw[10],
        reason,
        destroyedByEffect: (reason & 0x1) !== 0 && (reason & 0x40) !== 0,
      });
    } else if (msg.opcode === 62 && raw.length >= 9) {
      out.push({
        kind: 'sp_summoning',
        code: artworkCode(readU32(raw, 1) & 0x7fffffff),
        controller: raw[5],
      });
    }
  }
  return out;
}

/**
 * Always resolves card code for opcode 12/13 (EffectYn / YesNo) where OCGCore may put code in prompt.card.code.
 */
export function resolvePromptCardCode(p: GuardrailPrompt): number {
  return p.code || p.card?.code || 0;
}

/**
 * Strict check for Battle Phase attack target selection.
 * Prevents misclassifying opponent Battle Phase multi-target effects (e.g. Forbidden Droplet) as attack targets.
 */
export function isBattleAttackTargetPrompt(
  isOwnTurn: boolean,
  isBattlePhase: boolean,
  chainLength: number,
  min: number,
  max: number,
  pool: readonly GuardrailCard[],
): boolean {
  return isOwnTurn
    && isBattlePhase
    && chainLength === 0
    && min === 1
    && max === 1
    && pool.length > 0
    && pool.every(c => c.controller === 1 && c.location === SHARED_LOC.MZ);
}

/**
 * Determines whether an opcode 20/26 prompt is selecting Summon/Fusion/Link/Xyz materials.
 */
export function isMaterialSelectionPrompt(
  opcode: number,
  src: number,
  pool: readonly GuardrailCard[],
  nonMaterialUnselectSources: ReadonlySet<number>,
  fusionSources: ReadonlySet<number>,
): boolean {
  if (opcode === 20) return true;
  if (opcode === 26) {
    if (nonMaterialUnselectSources.has(src)) return false;
    return !pool.every(c => c.location === SHARED_LOC.DECK || c.location === SHARED_LOC.EXTRA);
  }
  if (fusionSources.has(src)) {
    return !pool.every(c => c.location === SHARED_LOC.EXTRA);
  }
  return false;
}

/**
 * Stops paired unselect prompts (e.g., pop equal own + opponent cards) once >= 1 full pair is chosen
 * and no non-boss own cards remain in `remaining`.
 */
export function shouldStopPairedUnselect(
  selected: readonly GuardrailCard[],
  remaining: readonly GuardrailCard[],
  isBoss: (c: GuardrailCard) => boolean,
): boolean {
  if (selected.length < 2 || selected.length % 2 !== 0) return false;
  return !remaining.some(c => c.controller === 0 && !isBoss(c));
}

/**
 * Shared safe-attack evaluation that integrates SharedOpponentEvaluation and blocks reflect-damage suicides (Yubel).
 */
export function canSafelyAttackTarget<T extends GuardrailCard>(
  attacker: T,
  foes: readonly T[],
  toUtility: (c: T) => UtilityCard,
  canDirectAttack = false,
  context?: Parameters<typeof publicBattleAttackValue>[2],
): boolean {
  const atk = Math.max(0, attacker.attack ?? attacker.baseAttack ?? 0);
  if (atk <= 0) return false;
  if (foes.length === 0 || canDirectAttack) return true;
  const uAtk = toUtility(attacker);
  for (const foe of foes) {
    if (publicBattleAttackValue(uAtk, { ...foe, ...toUtility(foe) }, context) > 0) return true;
  }
  return false;
}

/**
 * Guards Normal Summon against handtrap bodies and accidental Lv5+ Tribute Summons.
 * Returns a negative override score if blocked, or undefined to let deck logic score normally.
 */
export function guardNormalSummon(code: number, level: number, allowTributeSummon = false): number | undefined {
  if (!allowTributeSummon && level >= 5) return -300;
  if (GENERIC_HANDTRAPS.has(code)) return -250;
  return undefined;
}

/**
 * Guards generic handtraps (Mulcharmy Fuwalos/Purulia, Droll) against wasting them in Battle/End Phase.
 */
export function guardHandTrapPhase(code: number, isOwnTurn: boolean, phase: number, isEndPhase: boolean): boolean {
  if (code === GENERIC_CODES.maxx || code === GENERIC_CODES.veiler) {
    return !isOwnTurn;
  }
  if (code === GENERIC_CODES.fuwalos || code === GENERIC_CODES.purulia || code === GENERIC_CODES.meowls) {
    return !isOwnTurn && phase <= 0x04;
  }
  if (code === GENERIC_CODES.droll) {
    return !isEndPhase && phase !== 0x200;
  }
  return true;
}

/**
 * Guards generic Extra Deck / staple EffectYn triggers from self-sabotaging on an empty opponent board.
 * Returns boolean override if guarded, or undefined to fall through to deck-specific logic.
 */
export function guardGenericEffectYn(
  code: number,
  desc: number,
  ctx: { hasFoeFaceUpMonster: boolean; hasFoeAnyCard: boolean; foeGyLength: number },
): boolean | undefined {
  if (code === GENERIC_CODES.doomedDragon) {
    return ctx.hasFoeFaceUpMonster ? undefined : false;
  }
  if (code === GENERIC_CODES.bigGabonga && desc === GENERIC_CODES.bigGabonga * 16 + 1) {
    return ctx.hasFoeFaceUpMonster ? undefined : false;
  }
  if (code === GENERIC_CODES.spLittleKnight && (desc === GENERIC_CODES.spLittleKnight * 16 || desc === 0)) {
    return ctx.hasFoeAnyCard || ctx.foeGyLength > 0 ? undefined : false;
  }
  return undefined;
}

/**
 * Guards generic Turn-1 Extra Deck summons (Accesscode, Selene, Dharc) that provide zero Turn-1 disruption.
 */
export function guardTurnOneExtraSummon(code: number, turn: number): number | undefined {
  if (turn !== 1) return undefined;
  if (code === GENERIC_CODES.accesscode || code === GENERIC_CODES.selene || code === GENERIC_CODES.dharc) {
    return -250;
  }
  return undefined;
}

/**
 * Guards generic cost/target selection so on-board endboard bosses are never fed to S:P / Grand Breakout / Droplet.
 */
export function guardBossCostScore(
  c: GuardrailCard,
  src: number,
  isBoss: (card: GuardrailCard) => boolean,
): number | undefined {
  if (src === GENERIC_CODES.spLittleKnight && c.controller === 0) {
    if (c.code === GENERIC_CODES.spLittleKnight) return 260;
    if (isBoss(c)) return -350;
    return 190;
  }
  if (src === GENERIC_CODES.grandBreakout && c.controller === 0) {
    if (isBoss(c)) return -350;
    return 220 - Math.max(0, c.attack ?? 0) / 20;
  }
  if (c.controller === 0 && c.location === SHARED_LOC.MZ && isBoss(c)) {
    return -300;
  }
  return undefined;
}

export function finiteScore(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Solves MSG_SELECT_TRIBUTE (opcode 20): finds a card index group of length <= max
 * whose tribute weights sum to at least min, preferring fewer cards then higher score.
 */
export function solveWeightedTribute<T extends { tribute?: number }>(
  cards: readonly T[],
  min = 1,
  max?: number,
  score: (card: T, index: number) => number = () => 0,
): number[] | undefined {
  if (!cards.length || (min > 0 && max !== undefined && max <= 0)) return undefined;
  const need = Math.max(1, min);
  const limit = Math.min(cards.length, Math.max(1, max ?? cards.length));
  const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const weight = Math.max(1, card.tribute ?? 1);
    const value = finiteScore(score(card, i));
    for (const [total, g] of [...groups]) {
      if (g.indices.length >= limit) continue;
      const key = Math.min(need, total + weight);
      const next = { indices: [...g.indices, i], score: g.score + value };
      const old = groups.get(key);
      if (!old || next.indices.length < old.indices.length ||
          (next.indices.length === old.indices.length && next.score > old.score)) {
        groups.set(key, next);
      }
    }
  }
  return groups.get(need)?.indices;
}

/** Tribute min measures weight, max limits physical cards. Mandatory cards,
 * when supplied separately, are already committed and have no response index. */
export function solveSelectTribute<T extends { tribute?: number }>(
  prompt: { cards?: readonly T[]; mandatory?: readonly T[]; min?: number; max?: number; cancelable?: boolean },
  score: (card: T, index: number) => number = () => 0,
): number[] | undefined {
  const required = prompt.mandatory ?? [];
  const limit = prompt.max === undefined ? undefined : prompt.max - required.length;
  if (limit !== undefined && limit < 0) return undefined;
  const need = (prompt.min ?? 1) - required.reduce((n, c) => n + Math.max(1, c.tribute ?? 1), 0);
  return need <= 0 ? [] : solveWeightedTribute(prompt.cards ?? [], need, limit, score);
}

export function validSumParameter(parameter: number): boolean {
  return Number.isInteger(parameter) && parameter >= -0x80000000 && parameter <= 0xffffffff;
}

/**
 * Solves MSG_SELECT_SUM (opcode 23) for both exact-sum (mode=0) and at-least (mode=1),
 * supporting max=0 (unlimited), bit-31 single-scalar parameters, dual 16-bit parameters,
 * and mandatory-only selections when the optional minimum permits them.
 */
export function solveSelectSum<T extends { parameter?: number; level?: number }>(
  prompt: {
    cards?: readonly T[];
    mandatory?: readonly T[];
    target?: number;
    min?: number;
    max?: number;
    mode?: number;
  },
  score: (card: T, index: number) => number = () => 0,
  // Optional deck-specific comparison across group sizes (monotone in score at fixed size).
  groupScore?: (score: number, count: number) => number,
): number[] | undefined {
  const cards = prompt.cards ?? [];
  const mandatory = prompt.mandatory ?? [];
  const target = prompt.target ?? 0;
  const min = prompt.min ?? 0;
  const max = prompt.max ?? 0;
  const mode = prompt.mode ?? 0;
  if (!Number.isInteger(target) || target <= 0 || !Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 ||
      (mode === 0 && max > 0 && max < min) || (mode !== 0 && mode !== 1)) {
    return undefined;
  }
  const cap = mode === 0 && max > 0 ? Math.min(max, cards.length) : cards.length;
  type SumState = { indices: number[]; total: number; floor: number; least: number; score: number };
  let sums = new Map<string, SumState>([['0', { indices: [], total: 0, floor: 0, least: Infinity, score: 0 }]]);
  for (const [i, card] of [...mandatory, ...cards].entries()) {
    const fixed = i < mandatory.length;
    const parameter = card.parameter ?? card.level ?? 1;
    if (!validSumParameter(parameter)) return undefined;
    const raw = parameter >>> 0;
    const scalar = (raw & 0x80000000) !== 0;
    const low = scalar ? (raw & 0x7fffffff) : (raw & 0xffff);
    const high = scalar ? 0 : (raw >>> 16);
    if (!low && !high) {
      if (fixed) return undefined;
      continue;
    }
    const values = mode === 0 ? [...new Set([low, high].filter(Boolean))] : [Math.max(low, high)];
    const idx = i - mandatory.length;
    const points = fixed ? 0 : finiteScore(score(card, idx));
    const minVal = high ? Math.min(low, high) : low;
    const next = fixed ? new Map<string, SumState>() : new Map(sums);
    for (const sum of sums.values()) {
      if (!fixed && sum.indices.length >= cap) continue;
      for (const value of values) {
        const total = sum.total + value;
        const floor = sum.floor + minVal;
        const least = Math.min(sum.least, minVal);
        if (mode === 0 ? total > target : floor - least >= target) continue;
        const indices = fixed ? sum.indices : [...sum.indices, idx];
        const nextScore = sum.score + points;
        const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
        if (nextScore > (next.get(key)?.score ?? -Infinity)) {
          next.set(key, { indices, total, floor, least, score: nextScore });
        }
      }
    }
    sums = next;
  }
  const rank = (s: SumState) => groupScore?.(s.score, s.indices.length) ?? 0;
  const best = [...sums.values()]
    .filter(s => mode === 0
      ? s.total === target && s.indices.length >= min
      : s.total >= target)
    .sort((a, b) => rank(b) - rank(a) || a.indices.length - b.indices.length || b.score - a.score)[0];
  return best?.indices;
}
