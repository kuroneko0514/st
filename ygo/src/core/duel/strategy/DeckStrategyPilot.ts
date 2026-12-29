import { artworkDeck } from './SharedArtwork.ts';
import {
  matchDeckPilot,
  type DeckPilotMatchOptions,
  type DeckPilotMatchResult,
  type PilotDeck,
} from './PilotRegistry.ts';
import { UnifiedPilotAdapter, type UnifiedDeckPilot } from './UnifiedPilotAdapter.ts';
import { MalissReferencePilot } from './MalissReferencePilot.ts';
import { SharedDefaultPilot } from './SharedDefaultPilot.ts';
import { ComboAssistedPilot, filterDeckComboModules } from './ComboAssistedPilot.ts';
import type { ComboModule } from './ComboModuleContracts.ts';
import type { ComboRouteRow } from './ComboRouteLibrary.ts';

export {
  PILOT_CATALOG,
  PILOT_REGISTRY,
  findPilotCatalogEntry,
  matchDeckPilot,
  matchDeckPilotCatalog,
} from './PilotRegistry.ts';

export interface DeckStrategyPilotOptions {
  comboModules?: readonly ComboModule[];
  planningRows?: readonly ComboRouteRow[];
  includePrimitives?: boolean;
}

/** Only used after the host has explicitly requested automatic play. Manual
 * duels and the independent HERO entry are not switched into automation. */
export function createDeckStrategyPilot(
  deck: { main: number[]; extra: number[] },
  programId?: string,
  options?: DeckStrategyPilotOptions,
) {
  deck = artworkDeck(deck);
  if (deck.main.some(c => [32061192, 69272449, 96676583, 20938824, 68337209].includes(c))) {
    return new MalissReferencePilot(deck, programId);
  }
  if (programId) throw Error('A named Maliss reference requires a Maliss component');
  return createFallbackPilot(deck, options);
}

function createFallbackPilot(deck: { main: number[]; extra: number[] }, options?: DeckStrategyPilotOptions) {
  deck = artworkDeck(deck);
  if (options?.comboModules?.length) {
    const matched = filterDeckComboModules(deck, options.comboModules, {
      includePrimitives: options.includePrimitives,
    });
    if (matched.length) {
      return new ComboAssistedPilot(deck, {
        modules: matched,
        planningRows: options.planningRows,
        includePrimitives: options.includePrimitives,
      });
    }
  }
  return new SharedDefaultPilot(deck);
}

export interface AsyncDeckStrategyPilotOptions extends DeckStrategyPilotOptions, DeckPilotMatchOptions {
  programId?: string;
  seat?: UnifiedDeckPilot['seat'];
  /** Bypass specialist matching and run the fallback chain (ComboAssistedPilot -> SharedDefaultPilot). */
  forceDefault?: boolean;
  /** Disable SharedDefaultPilot safety fallback (intended for strict offline diagnostic harnesses). */
  disableFallback?: boolean;
  /** Optional protocol validator (e.g. responseBytes) so malformed specialist responses degrade cleanly to fallback. */
  validateAnswer?: (prompt: any, answer: any) => void;
}

export async function createDeckStrategyPilotAsync(
  deck: PilotDeck,
  options?: AsyncDeckStrategyPilotOptions,
): Promise<{ pilot: UnifiedDeckPilot; match: DeckPilotMatchResult }> {
  const pilotDeck = { main: [...deck.main], extra: [...deck.extra] };
  const seat = options?.seat;

  if (options?.forceDefault) {
    const inspected = matchDeckPilot(deck);
    const raw = createFallbackPilot(pilotDeck, options);
    const tier = raw instanceof ComboAssistedPilot ? 'combo' : 'default';
    return {
      pilot: new UnifiedPilotAdapter(raw, { pilotId: tier, tier, seat, forwardObservations: false }),
      match: {
        entry: null,
        matchedId: null,
        score: 0,
        confidence: 'none',
        reason: 'Forced default pilot',
        candidates: inspected.candidates,
      },
    };
  }

  const match = matchDeckPilot(deck, options);
  const { entry } = match;
  if (entry) {
    const raw = entry.acceptsProgramId
      ? new (await entry.load())(pilotDeck, options?.programId)
      : new (await entry.load())(pilotDeck);
    const useFallback = !options?.disableFallback;
    return {
      pilot: new UnifiedPilotAdapter(raw, {
        pilotId: entry.id,
        tier: 'specialist',
        seat,
        // The registered pilots consume cumulative native history in answer().
        // Their internal observe methods take different arguments.
        forwardObservations: false,
        fallback: useFallback ? new SharedDefaultPilot(pilotDeck) : undefined,
        catchFallbackErrors: useFallback,
        validateAnswer: useFallback ? options?.validateAnswer : undefined,
      }),
      match,
    };
  }

  const raw = createFallbackPilot(pilotDeck, options);
  const tier = raw instanceof ComboAssistedPilot ? 'combo' : 'default';
  return { pilot: new UnifiedPilotAdapter(raw, { pilotId: tier, tier, seat, forwardObservations: false }), match };
}
