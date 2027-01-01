import { isProxy } from 'vue';
import { klona } from 'klona';
import type { NativeCard, NativeState, SourceDuelSelection } from './NativeDuelClient';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { releaseSourceLogTimelines, sourceLogCardTimeline } from './SourceDuelLogCards';

/** Session-local evidence of actual PopupDuelSelectCardItem.Start equivalents.
 * Hide/unmount never edits this ledger. A code match cannot substitute for an entity. */
export class SourceDuelSelectionLifecycle {
  private session = '';
  private records: SourceDuelSelection[] = [];
  private input?: NativeState;
  private justMounted = new Set<number>();
  readonly unresolved: Array<{ afterIndex: number; viewer: number; location: number; reason: string }> = [];
  get revision() { return this.records.length; }
  attach(state: NativeState): NativeState {
    if (state.sourceEventViewer !== undefined) throw Error('Selection lifecycle requires raw input');
    if (isProxy(state)) state = klona(state);
    if (state.session !== this.session) {
      releaseSourceLogTimelines(this.session);
      this.session = state.session; this.records = []; this.justMounted.clear(); this.unresolved.length = 0;
    }
    this.input = state;
    return this.snapshot()!;
  }
  snapshot(): NativeState | undefined {
    return this.input && { ...this.input, sourceSelections: [...this.records] };
  }
  start(state: NativeState | null, viewer: number, card: NativeCard, pendingResponseCount?: number): boolean {
    if (!state?.session || state.session !== this.session) return false;
    const view = sourceDuelOrderedState(state, viewer)!, last = view.fieldEvents?.at(-1);
    if (!last) return false;
    const afterIndex = last.coreIndex ?? last.index;
    const entity = card.location === 0x800 ? undefined
      : sourceLogCardTimeline(view, viewer).cardAt(last.index, { ...card, position: card.position ?? 0 }, 'after');
    if (!entity) {
      const reason = card.location === 0x800 ? 'Search virtual GameCard not represented' : 'No chronological stable GameCard identity';
      if (!this.unresolved.some(r => r.afterIndex === afterIndex && r.viewer === viewer && r.location === card.location && r.reason === reason))
        this.unresolved.push({ afterIndex, viewer, location: card.location, reason });
      return false;
    }
    const future = this.input?.sourceResponses?.filter(r => r.phase === 'completed' && r.afterIndex >= afterIndex);
    const responseCount = pendingResponseCount ?? (future?.length ? Math.min(...future.map(r => r.responseIndex)) : state.responseCount);
    if (this.records.some(r => r.viewer === viewer && r.afterIndex === afterIndex
      && r.responseCount === responseCount && r.card.id === entity.id)) return false;
    this.justMounted.add(this.records.length);
    this.records.push({ index: this.records.length, afterIndex, responseCount, viewer, card: { ...entity } });
    return true;
  }
  clear() {
    releaseSourceLogTimelines(this.session);
    this.session = '';
    this.input = undefined;
    this.records = [];
    this.justMounted.clear();
    this.unresolved.length = 0;
  }
  /** Rebuild only a displayed prefix; never bring later raw packets into a frame. */
  frame(state: NativeState, viewer: number): NativeState {
    if (isProxy(state)) state = klona(state);
    const derived = state.sourceEventViewer !== undefined;
    if (derived) sourceDuelOrderedState(state, state.sourceEventViewer);
    if (!this.input || state.session !== this.session) return state;
    if (!this.justMounted.size && state.sourceEventViewer === viewer) return state;
    const hasInputs = this.records.length || this.input.sourceSelections?.length
      || this.input.sourceQueries?.length || this.input.sourceResponses?.length;
    if (!hasInputs && !derived) return state;
    const events = state.fieldEvents ?? [];
    const cutoff = events.at(-1)?.coreIndex ?? events.at(-1)?.index ?? -1;
    if (cutoff < 0 && state.messageCount === 0) {
      const { sourceQueries: _q, sourceSelections: _s, sourceResponses: _r, ...rest } = state;
      return { ...rest, fieldEvents: [], coreMessageCount: 0, sourceEventViewer: viewer };
    }
    // IDs describe the displayed prefix of just one seat. A different seat
    // must project all of its own side inputs up to the same core boundary.
    const sameView = state.sourceEventViewer === viewer;
    const queries = new Set(events.flatMap(e => e.sourceQueryIndex === undefined ? [] : [e.sourceQueryIndex]));
    const responses = new Set(events.flatMap(e => e.sourceResponse ? [e.sourceResponse.index] : []));
    const selections = new Set(events.flatMap(e => e.sourceSelection ? [e.sourceSelection.index] : []));
    const visibleResponse = Math.max(-1, ...events.filter(e => e.coreIndex === cutoff && e.sourceResponse)
      .map(e => e.sourceResponse!.responseIndex));
    const raw = { ...state, sourceEventViewer: undefined, coreMessageCount: undefined,
      fieldEvents: this.input.fieldEvents?.filter(e => e.index <= cutoff),
      sourceQueries: this.input.sourceQueries?.filter(q => !sameView || queries.has(q.index)),
      sourceResponses: this.input.sourceResponses?.filter(r => !sameView || responses.has(r.index)),
      sourceSelections: this.records.filter(r => !sameView || r.afterIndex < cutoff || selections.has(r.index)
        || this.justMounted.has(r.index) || (r.afterIndex === cutoff && r.responseCount <= visibleResponse)) };
    const result = sourceDuelOrderedState(raw, viewer)!;
    this.justMounted.clear();
    if (!derived || result !== raw) return result;
    const { sourceQueries: _q, sourceResponses: _r, sourceSelections: _s, ...rest } = result;
    return { ...rest, sourceEventViewer: viewer, coreMessageCount: cutoff + 1,
      fieldEvents: result.fieldEvents?.map((e, index) => ({ ...e, index, coreIndex: e.index })),
      messageCount: result.fieldEvents?.length ?? 0 };
  }
}
