import type { NativeState } from './NativeDuelClient';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { sourceLogCardTimeline } from './SourceDuelLogCards';
import { nativeCoreDeckKnowledge, nativeRevealedCards, updateRevealedCards } from './SourceDeckKnowledgeCore';

export { nativeRevealedCards, updateRevealedCards };

/** Rebuild the client's Deck card data, not the omniscient native query.
 * DuelMessage confirmations retain SetCode until ShuffleDeck erases it.
 * Replaying history also restores this knowledge after a browser refresh. */
export function nativeDeckKnowledge(state: NativeState | null, player = 0): Map<string, number> {
  if (!state?.session) return new Map();
  if (state.sourceEventViewer !== undefined && state.sourceEventViewer !== player) return new Map();
  const ordered = sourceDuelOrderedState(state, player);
  if (!ordered) return new Map();
  const all = ordered.fieldEvents ?? [];
  let start = all.length;
  while (start && all[start - 1].opcode !== 4) start--;
  const history = all.slice(start);
  const timeline = history.some(e => e.sourceSelection) ? sourceLogCardTimeline(ordered, player) : undefined;
  return nativeCoreDeckKnowledge(ordered, player, timeline ? index => timeline.cleanupAt(index)?.erasedCards : undefined);
}
