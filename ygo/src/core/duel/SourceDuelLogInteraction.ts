import type { NativeCard, NativeState } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import { sourceDuelOrderedState } from './SourceDuelOrderedEvents';
import { hiddenOpponentCard, sourceLogBytes, sourceLogCardTimeline } from './SourceDuelLogCards';
import { sourceLogAddressKey, type SourceLogAddress, type SourceLogCard } from './SourceDuelLogTypes';

export type SourceDuelLogInspectRequest = { mode: 'snapshot'; card: SourceLogCard }
  | { mode: 'chain'; card: SourceLogCard; index: number }
  | { mode: 'counter'; card: SourceLogCard; index: number; capturedGPS: SourceLogAddress };
type PreviewRequest = SourceLogAddress & { code: number };
type Catalog = ReadonlyMap<number, Card>;
const sameGPS = (a: SourceLogAddress, b: Pick<NativeCard, 'controller' | 'location' | 'sequence' | 'position'>) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence && a.position === b.position;

/** DuelLog's Show(null, null, code, gps) uses printed data, never a card now at that GPS.
 * CardsManager.Get tries code..code-9, then a positive-ID unknown placeholder.
 * null means CardDescription.Show's origin.Id==0 early return: retain the old preview. */
export function sourceDuelLogPreview(request: PreviewRequest, catalog: Catalog = new Map()): NativeCard | null {
  if (!Number.isSafeInteger(request.code) || request.code <= 0 || request.code > 0x7fffffff) return null;
  let print: Card | undefined;
  for (let i = 0; i < 10 && !print; i++) print = catalog.get(request.code - i);
  const level = (print?.level ?? 0) & 255, type = print?.type ?? 0, markers = print?.def ?? 0;
  return { code: print?.id ?? request.code, name: print?.name?.trim() || '未知卡片',
    description: print?.desc ?? String(request.code), alias: print?.alias ?? 0, type,
    race: print?.race ?? 0, attribute: print?.attribute ?? 0,
    attack: print?.atk ?? 0, defense: print?.def ?? 0,
    baseAttack: print?.atk ?? 0, baseDefense: print?.def ?? 0,
    level, rank: type & 0x800000 ? level : 0,
    link: type & 0x4000000 ? (markers & 0x1ef).toString(2).split('1').length - 1 : 0,
    linkMarker: markers, lscale: (print?.level ?? 0) >>> 24 & 255, rscale: (print?.level ?? 0) >>> 16 & 255,
    controller: request.controller, location: request.location, sequence: request.sequence, position: request.position };
}

/** Chain-band listeners capture a GameCard (Show(card, null)), not a frozen GPS.
 * Prove its event-time identity, follow that physical id, and enrich only its matching
 * current code/GPS. Erased or missing identities never fall back to the old slot. */
export function sourceDuelLogInspect(request: SourceDuelLogInspectRequest, state: NativeState | null,
  viewer = 0, catalog: Catalog = new Map()): NativeCard | null {
  if (request.mode === 'snapshot') return hiddenOpponentCard(request.card, viewer)
    ? null : sourceDuelLogPreview(request.card, catalog);
  state = sourceDuelOrderedState(state, viewer);
  if (!state?.session || !state.fieldEvents?.length) return null;
  const event = state.fieldEvents.find(e => e.index === request.index);
  const counter = request.mode === 'counter';
  if (!event || !(counter ? [101, 102] : [70, 72]).includes(event.opcode)) return null;
  if (counter) {
    const b = sourceLogBytes(event, [8]);
    if (!sameGPS({ controller: b[3], location: b[4], sequence: b[5], position: 1 }, request.capturedGPS)) return null;
  }
  const timeline = sourceLogCardTimeline(state, viewer, catalog), ref = request.card;
  const witness = timeline.cardById(request.index, ref.id, counter ? 'before' : 'after');
  if (!witness || witness.code !== ref.code || !sameGPS(witness, ref)) return null;
  if (request.mode === 'counter' && sourceLogAddressKey(witness) !== sourceLogAddressKey(request.capturedGPS)) return null;
  const last = state.fieldEvents.at(-1)!.index, current = timeline.cardById(last, ref.id, 'after');
  if (!current?.location || timeline.cardAt(last, current, 'after')?.id !== ref.id) return null;
  // Counter captures GameCard for its current ID, but Show(null,...) keeps the original GPS/printed data.
  if (request.mode === 'counter') return sourceDuelLogPreview({ ...request.capturedGPS, code: current.code }, catalog);
  const printed = sourceDuelLogPreview(current, catalog);
  if (!printed) return null;
  const occupant = state.cards.find(c => sourceLogAddressKey(c) === sourceLogAddressKey(current));
  // A contradictory query cannot establish this object's current data.
  if (occupant && occupant.code !== current.code) return null;
  if (!occupant || !sameGPS(current, occupant)) return { ...printed, type: current.type ?? printed.type };
  const preview = { ...printed };
  for (const field of ['alias', 'race', 'renamed', 'name', 'description', 'attack', 'defense', 'type', 'attribute',
    'level', 'rank', 'lscale', 'rscale', 'baseAttack', 'baseDefense', 'link', 'linkMarker', 'status'] as const) {
    const value = occupant[field];
    if (value !== undefined) Object.assign(preview, { [field]: value });
  }
  if (occupant.overlays) preview.overlays = [...occupant.overlays];
  return preview;
}
