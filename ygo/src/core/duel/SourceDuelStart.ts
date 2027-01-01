import { sourceLogBytes } from './SourceCardAddress';
import type { NativeCard, NativeState } from './NativeDuelClient';

/** Original initial membership recorded before new_card/start_duel. This is a
 * presentation seed, not a fabricated Start packet or a replacement core state. */
export function sourceDuelStartState(state: NativeState): NativeState {
  const lp = [8000, 8000];
  const start = state.fieldEvents?.[0];
  if (start?.opcode === 4) {
    const bytes = sourceLogBytes(start, [18, 19]);
    const view = new DataView(bytes.buffer);
    // The 19-byte variant includes the master rule before both LP values.
    lp[0] = view.getUint32(bytes.length - 16, true);
    lp[1] = view.getUint32(bytes.length - 12, true);
  }
  const cards: NativeCard[] = [], counts: Record<string, number>[] = [];
  for (const controller of [0, 1]) {
    const [deck, extra] = state.sourceInitialCounts![controller];
    counts.push({ 1: deck, 2: 0, 4: 0, 8: 0, 16: 0, 32: 0, 64: extra });
    for (const [location, count] of [[1, deck], [64, extra]])
      for (let sequence = 0; sequence < count; sequence++)
        cards.push({ code: 0, name: '', controller, location, sequence, position: 8 });
  }
  const {
    coreMessageCount: _core,
    sourceEventViewer: _viewer,
    sourceQueries: _queries,
    sourceSelections: _selections,
    sourceResponses: _responses,
    ...original
  } = state;
  return { ...original, cards, counts, lp, lifeChange: undefined, turn: 0, phase: 0, prompt: null, winner: null,
    fieldEvents: [], messageCount: 0, responseCount: 0 };
}
