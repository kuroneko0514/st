import { type Card } from './DeckEditorModel';
import { cardStarCount } from './CardFaceLayout';
import type { CardFinish } from './SourceCardFinish';
import type { FinishMaterial, TextureRecord } from './DeckFinishShader';

export type FinishCatalog = { materials: Record<string, FinishMaterial>; overrides: Record<string, TextureRecord> };
export type CardFinishMaterialOptions = { fullCustomArt?: boolean };
/** MaterialLoader.GetCardMaterial and its Gold/Millennium overrides. */
export function cardFinishMaterial(
  catalog: FinishCatalog,
  card: Card,
  finish: CardFinish,
  options?: CardFinishMaterialOptions,
): FinishMaterial {
  const original = catalog.materials[finish === 2 ? 'ShineStyleUI' : 'RoyalStyleUI'];
  const m = { ...original, floats: { ...original.floats }, colors: { ...original.colors }, textures: { ...original.textures } };
  if (finish === 8) {
    Object.assign(m.floats, { _CardDistortion01: 1.2, _Kira01_01Tile: .25, _Kira01_01Power: 3 });
    Object.assign(m.colors, { _KiraColor02: [.5, .5, 0, 0], _CubemapColor: [.7, .7, 0, 0] });
  }
  if (finish === 16) {
    m.textures._HighlightNormal = catalog.overrides.CardKiraNormal03_Millennium;
    Object.assign(m.floats, { _Kira01_01Tile: .25, _Kira01_02Tile: 0, _RanbowPower: .5 });
    const t = card.type;
    m.colors._KiraColor02 = t & 0x1000000 ? [.3099,.1633,.2753,0] : t & 2 ? [0,.8867,1,0]
      : t & 4 ? [1,0,1,0] : t & 0x10 ? [1,.6,0,0] : t & 0x40 ? [1,0,1,0]
        : t & 0x80 ? [0,.2,1,0] : t & 0x2000 ? [.4,.4,.4,0] : t & 0x800000 ? [.1,.1,.1,0]
          : t & 0x4000000 ? [0,.4,1,0] : [1,.2357,0,0];
    m.colors._CubemapColor = t & 2 ? [0,1,1,1] : t & 4 ? [1,0,.5,1]
      : card.attribute & (16|64) ? [1,1,0,1] : card.attribute & 32 ? [1,0,1,1]
        : card.attribute & 2 ? [0,1,1,1] : card.attribute & 4 ? [1,0,0,1]
          : card.attribute & 1 ? [.8,.8,.8,1] : card.attribute & 8 ? [0,1,0,1] : [1,1,0,1];
  }
  m.floats._AttributeTile = card.type & 2 ? 7 : card.type & 4 ? 8 : ({16:0,32:1,2:2,4:3,1:4,8:5,64:6}[card.attribute] ?? 0);
  const stars = options?.fullCustomArt ? 0 : cardStarCount(card);
  m.floats._LevelRankValue = stars ? stars * (card.type & 0x800000 ? -1 : 1) : 0;
  const suffix = card.type & 0x4000000 ? 'Link' : card.type & 0x1000000 ? 'Pendulum' : '';
  if (suffix) {
    m.textures._CardMask = catalog.overrides[`cardFrameMask${suffix}`];
    m.textures._MainNormal = catalog.overrides[`cardNormal${suffix}`];
    if (suffix === 'Link' && finish === 2) m.floats._LinkOn_Off = 1;
  }
  // Simplified Chinese has no attribute ruby (Language.AttributeNeedRuby).
  m.colors._AttributeSize_Pos = [10.64,14.87,-4.048,-6.25];
  return m;
}
