import pack from '../../../assets/prerelease/cards.json' with { type: 'json' };
import stringsPack from '../../../assets/prerelease/strings.json' with { type: 'json' };
import lflistPack from '../../../assets/prerelease/lflist.json' with { type: 'json' };
import type { Card } from '../deck/DeckEditorModel';

export const prereleaseCards = pack.cards as Card[];
export const prereleaseIdentity = { version: pack.version, sha256: pack.package_sha256 };
const ids = new Set(prereleaseCards.map(card => card.id));
const artAliases = ((pack as { art_aliases?: Record<string, number> }).art_aliases ?? {}) as Record<string, number>;
const explicitArtIds = (pack as { art_ids?: number[] }).art_ids;
const artIds = new Set<number>(Array.isArray(explicitArtIds) ? explicitArtIds : prereleaseCards.map(card => card.id));
export const supersededPrereleaseIds: ReadonlySet<number> = new Set(
  Object.keys((pack as { superseded_ids?: Record<string, number> }).superseded_ids ?? {}).map(Number),
);
export const prereleaseLflistText: string = typeof lflistPack?.text === 'string' ? lflistPack.text : '';
export const prereleaseSetNames: readonly { code: number; name: string }[] = Array.isArray(stringsPack?.setNames)
  ? stringsPack.setNames
  : [];
const prereleaseCounters = (stringsPack?.counters ?? {}) as Record<string, string>;
const prereleaseSystem = (stringsPack?.system ?? {}) as Record<string, string>;
const prereleaseDescriptions = (stringsPack?.descriptions ?? {}) as Record<string, string>;

export function isSupersededPrereleaseCard(code: number): boolean {
  return supersededPrereleaseIds.has(code);
}

export function prereleaseCounterName(type: number): string | undefined {
  return prereleaseCounters[String(type)];
}

export function prereleaseDescription(id: number): string | undefined {
  return id < 10000 ? prereleaseSystem[String(id)] : prereleaseDescriptions[String(id)];
}

/** Existing resource releases retain precedence; saved deck identities stay intact. */
export function withPrereleaseCards(cards: Card[]): Card[] {
  const present = new Set(cards.map(card => card.id));
  return [...cards, ...prereleaseCards.filter(card => !present.has(card.id))];
}

export function prereleaseArtURL(code: number): string | undefined {
  if (!ids.has(code)) return undefined;
  const target = artAliases[String(code)] ?? code;
  if (!artIds.has(target)) return undefined;
  // Webpack's URL context emits or inlines the asset per build rule. String()
  // works for both asset/resource URLs and data-URL outputs.
  return String(new URL(`../../../assets/prerelease/art/${target}.webp`, import.meta.url));
}
