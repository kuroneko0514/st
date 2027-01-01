import type { NativeState, SourceDuelQuery } from './NativeDuelClient';

const triggers = new Set([34, 35, 36, 32, 33, 37, 38, 61, 63, 65, 73, 74, 75, 76, 111, 114, 161, 162, 90, 54]);
const flags: Record<number, number> = { 4: 0x91fff, 8: 0x681fff, 16: 0x81fff, 2: 0x181fff, 64: 0x81fff, 32: 0x81fff };
const integer = (n: number) => Number.isSafeInteger(n) && n >= 0;

/** CoreWrapper's after-Flush queries are separate from immutable core packets.
 * UI-only indices include queries; coreIndex/sourceQueryIndex retain provenance.
 * Already projected playback prefixes never carry a future side-input payload. */
export function sourceDuelOrderedState(state: NativeState | null, viewer = 0): NativeState | null {
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid ordered source viewer');
  if (!state) return state;
  if (state.sourceEventViewer !== undefined) {
    if (state.sourceEventViewer !== viewer)
      throw Error('Ordered source frame requires original input to change viewer');
    if (state.sourceQueries !== undefined || state.sourceSelections !== undefined || state.sourceResponses !== undefined)
      throw Error('Ordered source frame requires original input without raw side inputs');
    return state;
  }
  if (!(state.sourceQueries?.length || state.sourceSelections?.length || state.sourceResponses?.length) || !state.session) return state;
  const core = state.fieldEvents ?? [];
  if (!core.length) throw Error('Ordered source queries require core history');
  for (let i = 0; i < core.length; i++)
    if (core[i].index !== i || core[i].coreIndex !== undefined || core[i].sourceQueryIndex !== undefined)
      throw Error('Ordered source queries require an original complete core prefix');
  const cutoff = core.at(-1)!.index, byAnchor = new Map<number, SourceDuelQuery[]>(), ids = new Set<number>();
  for (const query of state.sourceQueries ?? []) {
    if (query.viewer !== viewer || query.afterIndex > cutoff) continue;
    const anchor = core[query.afterIndex], plan = [[0, 4], [1, 4], [0, 8], [1, 8], [0, 16], [1, 16],
      [viewer, 2], [viewer, 64], [viewer, 32]][query.ordinal];
    if (!integer(query.index) || !integer(query.afterIndex) || !integer(query.chunkIndex) || ids.has(query.index)
      || !anchor || !triggers.has(anchor.opcode) || anchor.opcode !== query.triggerOpcode || !plan
      || plan[0] !== query.player || plan[1] !== query.location || query.flags !== flags[query.location] || query.cache !== 0
      || !/^(?:[\da-f]{2}){3,}$/i.test(query.raw)
      || query.raw.slice(0, 6).toLowerCase() !== [6, query.player, query.location].map(b => b.toString(16).padStart(2, '0')).join(''))
      throw Error('Invalid ordered source query metadata');
    ids.add(query.index);
    const records = byAnchor.get(query.afterIndex) ?? [];
    records.push(query); byAnchor.set(query.afterIndex, records);
  }
  const lifecycle = new Map<number, Array<{ order: number; sourceSelection?: NonNullable<NativeState['sourceSelections']>[number];
    sourceResponse?: NonNullable<NativeState['sourceResponses']>[number] }>>();
  const append = (anchor: number, item: NonNullable<ReturnType<typeof lifecycle.get>>[number]) => {
    const list = lifecycle.get(anchor) ?? []; list.push(item); lifecycle.set(anchor, list);
  };
  const mounted = new Set<number>(), completed = new Set<number>();
  for (const record of state.sourceSelections ?? []) {
    if (record.viewer !== viewer || record.afterIndex > cutoff) continue;
    if (!integer(record.index) || mounted.has(record.index) || !integer(record.afterIndex)
      || !integer(record.responseCount) || !record.card?.id || !core[record.afterIndex])
      throw Error('Invalid ordered source selection metadata');
    mounted.add(record.index);
    append(record.afterIndex, { order: 2 * record.responseCount, sourceSelection: record });
  }
  for (const record of state.sourceResponses ?? []) {
    if (record.phase !== 'completed' || record.player !== viewer || record.afterIndex > cutoff) continue;
    if (!integer(record.index) || !integer(record.responseIndex) || completed.has(record.responseIndex)
      || !integer(record.afterIndex) || !core[record.afterIndex] || record.messageCount !== record.afterIndex + 1
      || record.boundary !== 'set_responseb_returned' || !record.id || !/^(?:[\da-f]{2})+$/i.test(record.raw))
      throw Error('Invalid ordered source response metadata');
    completed.add(record.responseIndex);
    append(record.afterIndex, { order: 2 * record.responseIndex + 1, sourceResponse: record });
  }
  const fieldEvents: NonNullable<NativeState['fieldEvents']> = [];
  for (const event of core) {
    fieldEvents.push({ ...event, index: fieldEvents.length, coreIndex: event.index });
    const records = byAnchor.get(event.index) ?? [];
    records.sort((a, b) => a.ordinal - b.ordinal);
    records.forEach((query, ordinal) => {
      if (query.ordinal !== ordinal) throw Error('Invalid ordered source query sequence');
      fieldEvents.push({ index: fieldEvents.length, opcode: 6, raw: query.raw,
        coreIndex: event.index, sourceQueryIndex: query.index });
    });
    for (const item of (lifecycle.get(event.index) ?? []).sort((a, b) => a.order - b.order)) {
      const { order: _order, ...record } = item;
      fieldEvents.push({ index: fieldEvents.length, opcode: 0, raw: '', coreIndex: event.index, ...record });
    }
  }
  const { sourceQueries: _sourceQueries, sourceSelections: _sourceSelections, sourceResponses: _sourceResponses, ...rest } = state;
  return { ...rest, fieldEvents, messageCount: fieldEvents.length,
    coreMessageCount: cutoff + 1, sourceEventViewer: viewer };
}
