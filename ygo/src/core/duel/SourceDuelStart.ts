import type { NativeCard, NativeState } from './NativeDuelClient';

/** Original initial membership recorded before new_card/start_duel. This is a
 * presentation seed, not a fabricated Start packet or a replacement core state. */
export function sourceDuelStartState(state: NativeState): NativeState {
  const cards: NativeCard[] = [], counts: Record<string, number>[] = [];
  for (const controller of [0, 1]) {
    const [deck, extra] = state.sourceInitialCounts![controller];
    counts.push({ 1: deck, 2: 0, 4: 0, 8: 0, 16: 0, 32: 0, 64: extra });
    for (const [location, count] of [[1, deck], [64, extra]])
      for (let sequence = 0; sequence < count; sequence++)
        cards.push({ code: 0, name: '', controller, location, sequence, position: 8 });
  }
  const { coreMessageCount: _core, sourceEventViewer: _viewer, ...original } = state;
  return { ...original, cards, counts, turn: 0, phase: 0, prompt: null, winner: null,
    fieldEvents: [], sourceQueries: [], sourceSelections: [], sourceResponses: [],
    messageCount: 0, responseCount: 0 };
}
