import type { NativeCard, NativePrompt } from './NativeDuelClient';
import { addressKey, visibleCard } from './SourceCardAddress';

type LiveCardIndex = ReadonlyMap<string, NativeCard>;
export interface DisplayContext {
  viewer: number;
  liveIndex: LiveCardIndex;
  deckKnowledge?: ReadonlyMap<string, number>;
  revealedKnowledge?: ReadonlyMap<string, number>;
  prompt?: NativePrompt | null;
  catalog?: ReadonlyMap<number, { name: string; desc: string }>;
}

const dynamicFields = [
  'attack', 'defense', 'baseAttack', 'baseDefense', 'level', 'rank', 'link', 'linkMarker',
  'type', 'attribute', 'race', 'lscale', 'rscale', 'alias', 'renamed', 'status',
] as const;

export function buildLiveCardIndex(cards: readonly NativeCard[]): LiveCardIndex {
  return new Map(cards.map(card => [addressKey(card), card]));
}

/** Only a matching entity in this presentation frame can fill a sparse wire reference. */
export function resolveLiveCardReference<T extends NativeCard>(card: T, liveIndex: LiveCardIndex): T {
  // SELECT_SUM supplies PLAYER_NONE, OVERLAY and the material index only.
  // Bind to a host only when that index and print identify it unambiguously.
  if (card.code > 0 && card.controller === 2 && card.location === 128 && card.position === undefined) {
    const hosts = [...liveIndex.values()].filter(host => host.overlays?.[card.sequence] === card.code);
    if (hosts.length !== 1) return card;
    const [host] = hosts;
    return { ...card, controller: host.controller, location: host.location | 128,
      sequence: host.sequence, position: card.sequence };
  }
  if (!(card.code > 0) || !card.location || (card.location & (128 | 2048))) return card;
  const live = liveIndex.get(addressKey(card));
  if (!live || live === card || live.code !== card.code) return card;

  const resolved = { ...card };
  if (!card.position && live.position !== undefined) resolved.position = live.position;
  for (const key of dynamicFields) {
    if (live[key] !== undefined) Object.assign(resolved, { [key]: live[key] });
  }
  if (!card.name && live.name) resolved.name = live.name;
  if (!card.description && live.description) resolved.description = live.description;
  return resolved;
}

function inspectResolved(card: NativeCard, ctx: DisplayContext): boolean {
  if (!Number.isSafeInteger(card.code) || card.code <= 0) return false;
  if (card.location === 0 || (card.location & (128 | 2048))) return true;
  if (card.location === 1) {
    if (ctx.deckKnowledge?.get(addressKey(card)) === card.code) return true;
    const p = ctx.prompt;
    if (card.controller !== ctx.viewer || p?.player !== ctx.viewer || ![15, 20, 23, 26].includes(p.opcode)) return false;
    return [p.cards, p.selected, p.mandatory].some(group =>
      group?.some(c => c.code === card.code && addressKey(c) === addressKey(card)));
  }
  if (ctx.revealedKnowledge?.get(addressKey(card)) === card.code) return true;
  return visibleCard(card, ctx.viewer);
}

export function canInspectLiveCard(card: NativeCard, ctx: DisplayContext): boolean {
  return inspectResolved(resolveLiveCardReference(card, ctx.liveIndex), ctx);
}

// The expand dialog copies the projected print. Keep its grant local to that
// copy, seat and address. Raw snapshots and serialized cards carry no grant.
const displayGrant = Symbol('displayGrant');
export function hasDisplayGrant(card: NativeCard, viewer: number) {
  return (card as NativeCard & { [displayGrant]?: string })[displayGrant] === grantKey(card, viewer);
}
function grantKey(card: NativeCard, viewer: number) {
  return viewer + '/' + addressKey(card) + '/' + card.code;
}

export function projectDisplayCard(card: NativeCard, ctx: DisplayContext): NativeCard {
  const resolved = resolveLiveCardReference(card, ctx.liveIndex);
  if (!inspectResolved(resolved, ctx)) {
    // Selection arithmetic still needs the wire contributions, never the hidden card's stats.
    const { controller, location, sequence, position, available, tribute, parameter } = resolved;
    return { controller, location, sequence, position, available, tribute, parameter, code: 0, name: '未公开卡片' };
  }
  const origin = ctx.catalog?.get(resolved.code);
  const display = !origin || (resolved.name && resolved.description) ? resolved
    : { ...resolved, name: resolved.name || origin.name, description: resolved.description || origin.desc };
  const opponentHand = resolved.location === 2 && resolved.controller !== ctx.viewer;
  if (!resolved.location || (resolved.location & 2048) || (!opponentHand && visibleCard(resolved, ctx.viewer))) return display;
  return Object.assign({ ...display }, { [displayGrant]: grantKey(display, ctx.viewer) });
}
