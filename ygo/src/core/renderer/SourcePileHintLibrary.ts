import data from '../../../assets/data/source_pile_hint_assets.json' with { type: 'json' };
import { CardModelLibrary, type CardModelIO } from '../cards/CardModelLibrary';

/** PlaceSelector.ShowHint / DuelBGManager.ShowBgHint, shipped with the client so
 * the pinned remote media release does not need a new upload. */
export function sourcePileHintLibrary(io: CardModelIO): CardModelLibrary {
  const base = 'embedded/duel-presentation';
  const documents = data.documents as Record<string, unknown>;
  const textures = data.textures as Record<string, string>;
  const path = (url: string) => url.slice(base.length + 1);
  return new CardModelLibrary(base, {
    async document(url) {
      const value = documents[path(url)];
      if (!value) throw Error('Missing embedded original pile hint: ' + path(url));
      return value;
    },
    texture(url) {
      const value = textures[path(url)];
      if (!value) throw Error('Missing embedded original pile texture: ' + path(url));
      return io.texture(value);
    },
  }, 2, 'pile-hints.json');
}
