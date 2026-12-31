import { addressKey, placeZone, type NativeCard, type NativeState } from './NativeDuelClient';
import { nativeDisabledPlaces, type DisabledPlace } from './SourceDisabledPlaces';
import { buildLiveCardIndex, resolveLiveCardReference } from './SourceCardReference';
import { sourceSumSelectable } from './SourceSelection';

export type InteractionAddress = Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>;
export interface NativeInteractionState {
  response: string | null;
  disabledPlaces: DisabledPlace[];
  places: Array<{ zone: string; card: InteractionAddress; selected: boolean }>;
  cards: Array<{
    card: InteractionAddress;
    selected: boolean;
    selectable: boolean;
    preselected?: boolean;
    amount?: number;
  }>;
  inspected: InteractionAddress | null;
  aim: InteractionAddress | null;
  counter: boolean;
}
export const emptyInteractionState = (): NativeInteractionState => ({
  response: null,
  disabledPlaces: [],
  places: [],
  cards: [],
  inspected: null,
  aim: null,
  counter: false,
});
export function nativeInteractionState(
  state: NativeState | null,
  indices: number[],
  counters: number[],
  inspected: InteractionAddress | null,
  aim: InteractionAddress | null,
  busy: boolean,
  viewer = state?.sourceEventViewer,
): NativeInteractionState {
  const result = emptyInteractionState();
  result.disabledPlaces = nativeDisabledPlaces(state);
  if (!state || busy || state.winner || state.fault) return result;
  const p = state.prompt;
  if (p && viewer !== undefined && p.player !== viewer) return result;
  result.response = p?.id ?? null;
  result.inspected = inspected;
  result.aim = aim;
  result.counter = p?.kind === 'counters';
  if (p?.kind === 'places')
    result.places = (p.places ?? []).flatMap((card, i) => {
      const zone = placeZone(card);
      return zone ? [{ zone, card, selected: indices.includes(i) }] : [];
    });
  if (p && ['cards', 'tribute', 'sum', 'toggle', 'sort', 'counters'].includes(p.kind)) {
    const liveIndex = buildLiveCardIndex(state.cards);
    const geometry = (card: NativeCard): InteractionAddress => {
      const { controller, location, sequence, position } = resolveLiveCardReference(card, liveIndex);
      return { controller, location, sequence, position: position ?? 1 };
    };
    const candidates = [...(p.cards ?? []), ...(p.selected ?? [])];
    result.cards = candidates.map((card, i) => {
      const preselected = p.kind === 'toggle' && i >= (p.cards?.length ?? 0);
      const selected =
        p.kind === 'counters'
          ? (counters[i] ?? 0) > 0
          : indices.includes(i) || preselected;
      const limit = [15, 20].includes(p.opcode) && p.max !== undefined && p.max > 1 && indices.length >= p.max;
      return {
        card: geometry(card),
        selected,
        selectable: preselected || (!selected && !limit && sourceSumSelectable(p, indices, i)),
        preselected,
        amount: p.kind === 'counters' ? (counters[i] ?? 0) : undefined,
      };
    });
    for (const card of p.mandatory ?? [])
      if (!result.cards.some(c => addressKey(c.card) === addressKey(card)))
        result.cards.push({ card: geometry(card), selected: true, selectable: false, preselected: true });
  }
  return result;
}
