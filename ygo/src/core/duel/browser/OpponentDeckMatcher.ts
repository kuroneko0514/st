import library from './DeckLibrary.json' with { type: 'json' };
import {
  normalizeFirstPlayer,
  normalizeStrengthTier,
  parseDuelDirective,
  type DuelFirstPlayer,
  type DuelStrengthTier,
  type ParsedDuelDirective,
} from './DuelDirective';

export interface OpponentDeckEntry {
  readonly id: string;
  readonly pilotId: string;
  readonly name: string;
  readonly archetype: string;
  readonly strength: DuelStrengthTier;
  readonly aliases: readonly string[];
  readonly tags: readonly string[];
  /** When set, this deck is strictly reserved for matching opponent character names. */
  readonly exclusiveOpponents?: readonly string[];
  readonly source: string;
  readonly ydk: string;
}

const BUILTIN_DECK_LIBRARY: readonly OpponentDeckEntry[] = library as unknown as readonly OpponentDeckEntry[];
const liveDeckLibrary: OpponentDeckEntry[] = [...BUILTIN_DECK_LIBRARY];
export const DECK_LIBRARY: readonly OpponentDeckEntry[] = liveDeckLibrary;

let deckLibraryVersion = 0;
const deckLibraryListeners = new Set<() => void>();

export function getDeckLibraryVersion(): number {
  return deckLibraryVersion;
}

export function onDeckLibraryChange(listener: () => void): () => void {
  deckLibraryListeners.add(listener);
  return () => {
    deckLibraryListeners.delete(listener);
  };
}

function cleanKeywords(values: unknown): string[] {
  return Array.isArray(values) ? values.filter((v): v is string => typeof v === 'string' && !!v.trim()) : [];
}

/** Hot-swap the active opponent DeckLibrary in place so story directives and random draws use updated decks without reinstalling the extension. */
export function applyHotDeckLibrary(entries: readonly OpponentDeckEntry[], activate?: () => boolean): boolean {
  if (!Array.isArray(entries) || entries.length === 0) return false;
  const valid: OpponentDeckEntry[] = [];
  const seen = new Set<string>();
  for (const item of entries) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      seen.has(item.id) ||
      typeof item.pilotId !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.ydk !== 'string' ||
      !item.ydk.trim() ||
      !Array.isArray(item.aliases) ||
      !Array.isArray(item.tags)
    ) {
      return false;
    }
    seen.add(item.id);
    valid.push({
      ...item,
      archetype: typeof item.archetype === 'string' ? item.archetype : '',
      aliases: cleanKeywords(item.aliases),
      tags: cleanKeywords(item.tags),
      ...(item.exclusiveOpponents !== undefined && { exclusiveOpponents: cleanKeywords(item.exclusiveOpponents) }),
    });
  }
  return replaceDeckLibrary(valid, activate);
}

export function resetHotDeckLibrary(activate?: () => boolean): void {
  replaceDeckLibrary(BUILTIN_DECK_LIBRARY, activate);
}

// Stage decks before PilotCatalog publishes its synchronous change event. A rejected
// catalog never publishes either event and leaves the previous array contents intact.
function replaceDeckLibrary(entries: readonly OpponentDeckEntry[], activate?: () => boolean): boolean {
  const previous = liveDeckLibrary.splice(0, liveDeckLibrary.length, ...entries);
  deckLibraryVersion++;
  let committed = false;
  try {
    committed = activate ? activate() : true;
    if (!committed) return false;
  } finally {
    if (!committed) {
      liveDeckLibrary.splice(0, liveDeckLibrary.length, ...previous);
      deckLibraryVersion--;
    }
  }
  for (const listener of deckLibraryListeners) {
    try { listener(); } catch { /* ignore listener errors */ }
  }
  return true;
}

export type OpponentMatchReason = 'exact' | 'alias' | 'tag' | 'character' | 'random' | 'fallback';

export interface OpponentDeckSearchOptions {
  deckQuery?: string;
  opponentName?: string;
  strength?: DuelStrengthTier | string;
}

export interface OpponentDeckSearchResult {
  pool: readonly OpponentDeckEntry[];
  matchedBy: OpponentMatchReason;
  requestedStrength?: DuelStrengthTier;
  strengthMatched: boolean;
  tokens: readonly string[];
}

export interface OpponentDeckPickOptions extends OpponentDeckSearchOptions {
  firstPlayer?: DuelFirstPlayer | string;
  /** Avoid picking this exact deck ID when the candidate pool has at least 2 entries. */
  excludeDeckId?: string;
  /** Optional custom RNG returning [0, 1) for deterministic tests. */
  rng?: () => number;
}

export interface OpponentDeckPickResult {
  entry: OpponentDeckEntry;
  opponentName?: string;
  poolSize: number;
  matchedBy: OpponentMatchReason;
  requestedStrength?: DuelStrengthTier;
  strengthMatched: boolean;
  requestedFirstPlayer: DuelFirstPlayer;
  resolvedFirstPlayer: 'player' | 'opponent';
}

function norm(text: string): string {
  if (typeof text !== 'string') return '';
  return text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}☆★+|]+/gu, '');
}

function tokenize(query: string | undefined): string[] {
  if (!query) return [];
  return query
    .trim()
    .normalize('NFKC')
    .split(/[\s,、/+|;:·・]+/)
    .map(t => t.trim())
    .filter(t => norm(t));
}

const RANDOM_KEYWORDS = new Set(['随机', '任意', '随便', '盲盒', 'all', 'any', 'random']);

function isRandomQuery(tokens: readonly string[]): boolean {
  return tokens.length === 0 || (tokens.length === 1 && RANDOM_KEYWORDS.has(norm(tokens[0])));
}

function defaultRng(): number {
  try {
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
  } catch {
    return Math.random();
  }
}

function matchesExclusiveOpponent(entry: OpponentDeckEntry, opponentName: string | undefined): boolean {
  if (!entry.exclusiveOpponents?.length) return false;
  const normOpp = norm(opponentName ?? '');
  if (!normOpp) return false;
  return entry.exclusiveOpponents.some(name => {
    const target = norm(name);
    return Boolean(target && (normOpp === target || normOpp.includes(target)));
  });
}

function isEntryAllowedForOpponent(entry: OpponentDeckEntry, opponentName: string | undefined): boolean {
  if (!entry.exclusiveOpponents?.length) return true;
  return matchesExclusiveOpponent(entry, opponentName);
}

interface ScoredEntry {
  entry: OpponentDeckEntry;
  score: number;
  kind: OpponentMatchReason;
  tier: 1 | 2 | 3;
  effectiveHits: number;
}

function scoreEntries(
  entries: readonly OpponentDeckEntry[],
  tokens: readonly string[],
  fullNorm: string,
  sourceKind: 'query' | 'character',
  opponentName?: string,
): ScoredEntry[] {
  const scored: ScoredEntry[] = [];
  const normTokens = tokens.map(norm).filter(Boolean);
  if (!normTokens.length) return scored;

  for (const entry of entries) {
    const normAliases = entry.aliases.map(norm);
    const normTags = entry.tags.map(norm);
    const normName = norm(entry.name);
    const normArch = norm(entry.archetype);

    let score = 0;
    let kind: OpponentMatchReason = sourceKind === 'character' ? 'character' : 'tag';
    let tokenHits = 0;
    let exactTokenHits = 0;
    let hasNameOrAliasHit = false;
    const wholeExact = Boolean(
      fullNorm && (normName === fullNorm || normArch === fullNorm || normAliases.includes(fullNorm)),
    );

    // Whole-query exact match against deck name or registered archetype aliases.
    if (fullNorm && (normName === fullNorm || normArch === fullNorm)) {
      score += 140;
      kind = sourceKind === 'character' ? 'character' : 'exact';
      hasNameOrAliasHit = true;
    } else if (fullNorm && normAliases.includes(fullNorm)) {
      score += 120;
      kind = sourceKind === 'character' ? 'character' : 'alias';
      hasNameOrAliasHit = true;
    }

    for (const tok of normTokens) {
      let best = 0;
      if (tok === normName || tok === normArch || normAliases.includes(tok)) {
        exactTokenHits++;
      }
      if (normAliases.includes(tok)) {
        best = 100;
        hasNameOrAliasHit = true;
        if (kind === 'tag') kind = 'alias';
      } else if (normTags.includes(tok)) {
        best = 45;
      } else if (tok.length >= 2 && normAliases.some(a => a.includes(tok) || tok.includes(a) && a.length >= 2)) {
        best = 70;
        hasNameOrAliasHit = true;
        if (kind === 'tag') kind = 'alias';
      } else if (tok.length >= 2 && normName.includes(tok)) {
        best = 40;
        hasNameOrAliasHit = true;
      } else if (tok.length >= 2 && normTags.some(t => t.includes(tok) || (tok.includes(t) && t.length >= 2))) {
        best = 22;
      }
      if (best > 0) {
        score += best;
        tokenHits++;
      }
    }

    const exclusiveHit = matchesExclusiveOpponent(entry, opponentName);
    if (sourceKind === 'character' && score === 0 && exclusiveHit) {
      score = 45;
      tokenHits = normTokens.length;
    }
    if (score === 0) continue;
    // Reward decks that satisfy every requested keyword (e.g., "半龙女仆 星辰" or "妹卡 融合").
    if (normTokens.length > 1 && tokenHits === normTokens.length) {
      score += 60;
      if (kind === 'alias' || kind === 'tag') kind = 'exact';
    }
    const effectiveHits = wholeExact ? Math.max(tokenHits, normTokens.length) : tokenHits;
    const tier: 1 | 2 | 3 =
      wholeExact || exactTokenHits === normTokens.length || (normTokens.length > 1 && tokenHits === normTokens.length)
        ? 3
        : hasNameOrAliasHit
          ? 2
          : 1;
    // Prefer a character's exclusive signature deck on matching queries without breaking explicit strength or sub-variant selection.
    if (exclusiveHit) score += 20;
    scored.push({ entry, score, kind, tier, effectiveHits });
  }

  return scored.sort((a, b) => b.score - a.score);
}

function applyStrengthFilter(
  pool: readonly OpponentDeckEntry[],
  strength: DuelStrengthTier | undefined,
): { pool: readonly OpponentDeckEntry[]; strengthMatched: boolean } {
  if (!strength) return { pool, strengthMatched: true };
  const narrowed = pool.filter(entry => entry.strength === strength);
  if (narrowed.length > 0) return { pool: narrowed, strengthMatched: true };
  // Never drop the requested deck archetype just because that exact strength slice is empty.
  return { pool, strengthMatched: false };
}

function selectScoredPool(
  scored: readonly ScoredEntry[],
  requestedStrength: DuelStrengthTier | undefined,
  forcedKind?: OpponentMatchReason,
): { pool: readonly OpponentDeckEntry[]; matchedBy: OpponentMatchReason; strengthMatched: boolean } {
  const top = scored[0];
  const topBand = scored.filter(item => item.score >= top.score - 5);
  if (!requestedStrength) {
    return {
      pool: topBand.map(item => item.entry),
      matchedBy: forcedKind ?? top.kind,
      strengthMatched: true,
    };
  }
  const sameTier = scored.filter(
    item =>
      item.effectiveHits >= top.effectiveHits &&
      (forcedKind === 'character' && top.tier >= 2 ? item.tier >= 2 : item.tier === top.tier),
  );
  const strengthHits = sameTier.filter(item => item.entry.strength === requestedStrength);
  if (strengthHits.length > 0) {
    const strengthTop = strengthHits[0].score;
    const strengthBand = strengthHits.filter(item => item.score >= strengthTop - 5);
    return {
      pool: strengthBand.map(item => item.entry),
      matchedBy: forcedKind ?? strengthBand[0].kind,
      strengthMatched: true,
    };
  }
  return {
    pool: topBand.map(item => item.entry),
    matchedBy: forcedKind ?? top.kind,
    strengthMatched: false,
  };
}

export function searchOpponentDecks(options: OpponentDeckSearchOptions): OpponentDeckSearchResult {
  const requestedStrength = normalizeStrengthTier(options.strength);
  const tokens = tokenize(options.deckQuery);
  const eligible = DECK_LIBRARY.filter(entry => isEntryAllowedForOpponent(entry, options.opponentName));

  if (!isRandomQuery(tokens)) {
    const scored = scoreEntries(eligible, tokens, norm(options.deckQuery ?? ''), 'query', options.opponentName);
    if (scored.length > 0) {
      const selected = selectScoredPool(scored, requestedStrength);
      return {
        pool: selected.pool,
        matchedBy: selected.matchedBy,
        requestedStrength,
        strengthMatched: selected.strengthMatched,
        tokens,
      };
    }
  }

  // Fallback to opponent character name when deck query is omitted/random or had zero hits.
  const charTokens = tokenize(options.opponentName);
  if (charTokens.length > 0) {
    const charScored = scoreEntries(eligible, charTokens, norm(options.opponentName ?? ''), 'character', options.opponentName);
    if (charScored.length > 0) {
      const selected = selectScoredPool(charScored, requestedStrength, 'character');
      return {
        pool: selected.pool,
        matchedBy: selected.matchedBy,
        requestedStrength,
        strengthMatched: selected.strengthMatched,
        tokens: charTokens,
      };
    }
  }

  const base = applyStrengthFilter(eligible, requestedStrength);
  return {
    pool: base.pool,
    matchedBy: isRandomQuery(tokens) ? 'random' : 'fallback',
    requestedStrength,
    strengthMatched: base.strengthMatched,
    tokens,
  };
}

export function pickRandomOpponentDeck(options: OpponentDeckPickOptions): OpponentDeckPickResult {
  const rng = options.rng ?? defaultRng;
  const search = searchOpponentDecks(options);
  const candidates =
    options.excludeDeckId && search.pool.length > 1
      ? search.pool.filter(entry => entry.id !== options.excludeDeckId)
      : search.pool;
  if (!candidates.length) throw Error('没有可用的对手卡组');
  const draw = rng();
  const index = Number.isFinite(draw) ? Math.floor(draw * candidates.length) : 0;
  const entry = candidates[Math.max(0, Math.min(index, candidates.length - 1))];

  const requestedFirstPlayer = normalizeFirstPlayer(options.firstPlayer);
  const resolvedFirstPlayer: 'player' | 'opponent' =
    requestedFirstPlayer === 'random' ? (rng() < 0.5 ? 'player' : 'opponent') : requestedFirstPlayer;

  return {
    entry,
    opponentName: options.opponentName?.trim() || undefined,
    poolSize: search.pool.length,
    matchedBy: search.matchedBy,
    requestedStrength: search.requestedStrength,
    strengthMatched: search.strengthMatched,
    requestedFirstPlayer,
    resolvedFirstPlayer,
  };
}

export function resolveDuelDirective(
  textOrDirective: string | ParsedDuelDirective,
  extra?: { excludeDeckId?: string; rng?: () => number },
): (OpponentDeckPickResult & { directive: ParsedDuelDirective }) | null {
  const directive = typeof textOrDirective === 'string' ? parseDuelDirective(textOrDirective) : textOrDirective;
  if (!directive) return null;
  const picked = pickRandomOpponentDeck({
    deckQuery: directive.deckQuery,
    opponentName: directive.opponentName,
    strength: directive.strength,
    firstPlayer: directive.firstPlayer,
    excludeDeckId: extra?.excludeDeckId,
    rng: extra?.rng,
  });
  return { ...picked, directive };
}
