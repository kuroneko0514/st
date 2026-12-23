import pack from '../../../assets/prerelease/cards.json' with { type: 'json' };
import type { Card } from '../deck/DeckEditorModel';

export const prereleaseCards = pack.cards as Card[];
export const prereleaseIdentity = { version: pack.version, sha256: pack.package_sha256 };
const ids = new Set(prereleaseCards.map(card => card.id));

/** Existing resource releases retain precedence; saved deck identities stay intact. */
export function withPrereleaseCards(cards: Card[]): Card[] {
  const present = new Set(cards.map(card => card.id));
  return [...cards, ...prereleaseCards.filter(card => !present.has(card.id))];
}

export function prereleaseArtURL(code: number): string | undefined {
  if (!ids.has(code)) return undefined;
  // Webpack's URL context can inline the asset as a data-URL string. String()
  // works for that output as well as the native URL used by unbundled tools.
  return String(new URL(`../../../assets/prerelease/art/${code}.webp`, import.meta.url));
}
