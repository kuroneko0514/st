export type CardArtShape = 'square' | 'overframe' | 'tall' | 'wide';

export interface CardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardLinkMarkerBox extends CardRect {
  bit: number;
  file: string;
}

export interface CardStarBox extends CardRect {
  kind: 'level' | 'rank';
  file: 'GUI_T_Icon1_Other_Level.png' | 'GUI_T_Icon1_Other_Rank.png';
}

/** SpecialCards.cs LevelZeroMonsters (matched through original/alias ID). */
export const LEVEL_ZERO_MONSTER_IDS: ReadonlySet<number> = new Set([
  1686814, 90884403, 26973555, 43490025, 65305468, 52653092, 41522092,
]);

export function cardStarCount(card: { id: number; alias?: number; type: number; level?: number }): number {
  if (!(card.type & 1) || (card.type & 0x4000000)) return 0;
  if (LEVEL_ZERO_MONSTER_IDS.has(card.alias || card.id)) return 0;
  const raw = (card.level ?? 0) & 0xff;
  return Math.max(0, Math.min(raw, card.type & 0x800000 ? 13 : 12));
}

/** Exact CardBuilderOCG.prefab Level / Rank 50x50 icon rects in 724x1054 card space
 * (Level/Rank row x=37, y=128, w=650, h=50). Matches ShineStyleUI/RoyalStyleUI
 * _LevelRankValue UV bounds (<0.5px) so foil star highlights align cleanly. */
export function cardStarBoxes(card: { id: number; alias?: number; type: number; level?: number }): CardStarBox[] {
  const count = cardStarCount(card);
  if (!count) return [];
  const xyz = !!(card.type & 0x800000);
  const kind: 'level' | 'rank' = xyz ? 'rank' : 'level';
  const file = xyz ? 'GUI_T_Icon1_Other_Rank.png' : 'GUI_T_Icon1_Other_Level.png';
  const boxes: CardStarBox[] = [];
  for (let i = 0; i < count; i++) {
    const x = xyz ? (count > 12 ? 37 : 62) + i * 50 : 662 - (i + 1) * 50;
    boxes.push({ x, y: 128, w: 50, h: 50, kind, file });
  }
  return boxes;
}

/** Classify card artwork geometry by natural aspect ratio:
 * - Full-card Over-Frame (e.g. 220x320, ratio ~0.6875 vs 724/1054 = 0.6869)
 * - Pendulum tall (e.g. 251x320, ratio ~0.784 vs 610/782 = 0.780)
 * - Square (e.g. 320x320, ratio 1.0)
 * - Pendulum wide (e.g. 606x455, ratio ~1.33)
 */
export function classifyCardArtShape(width: number, height: number): CardArtShape {
  if (!(width > 0) || !(height > 0)) return 'square';
  const ratio = width / height;
  if (ratio <= 0.72) return 'overframe';
  if (ratio < 0.95) return 'tall';
  if (ratio > 1.05) return 'wide';
  return 'square';
}

/** Exact CardBuilderOCG.prefab Illust_* rects in 724x1054 card space. */
export function cardArtBox(pendulum: boolean, shape: CardArtShape): CardRect {
  if (shape === 'overframe') return { x: 0, y: 0, w: 724, h: 1054 };
  if (!pendulum) return { x: 90, y: 196, w: 544, h: 544 };
  if (shape === 'wide') return { x: 50.9, y: 189.42, w: 622.2, h: 467.16 };
  if (shape === 'tall') return { x: 50.9, y: 190.4, w: 622.2, h: 797.64 };
  return { x: 50.9, y: 188.9, w: 622.2, h: 622.2 };
}

/** Exact CardDescColumnMask2 / CardDescColumnMaskP2 description box in 724x1054 space. */
export function overframeDescBox(pendulum: boolean): CardRect {
  return pendulum
    ? { x: 42, y: 651, w: 641, h: 350 }
    : { x: 40, y: 776, w: 644, h: 227 };
}

/** Exact CardBuilderOCG.prefab LinkMarker rects in 724x1054 space, preserving
 * non-centered Unity pivots (Top/Bottom pivot.y=1, Left pivot.x=1, Right pivot.x=0)
 * and authored scales (Top/Bottom scale.x=1.02, Left/Right scale.y=1.01). */
export const CARD_LINK_MARKERS: readonly CardLinkMarkerBox[] = [
  { bit: 1, file: 'arrow-left-down-on', x: 52, y: 694, w: 85, h: 85 },
  { bit: 2, file: 'arrow-down-on', x: 244.547, y: 740, w: 234.906, h: 50.5 },
  { bit: 4, file: 'arrow-right-down-on', x: 588, y: 694, w: 85, h: 85 },
  { bit: 8, file: 'arrow-left-on', x: 40.3, y: 322.665, w: 50, h: 289.87 },
  { bit: 32, file: 'arrow-right-on', x: 634, y: 322.665, w: 51, h: 289.87 },
  { bit: 64, file: 'arrow-left-up-on', x: 52, y: 156.5, w: 85, h: 85 },
  { bit: 128, file: 'arrow-up-on', x: 244.547, y: 145, w: 234.906, h: 50.5 },
  { bit: 256, file: 'arrow-right-up-on', x: 588, y: 156.5, w: 85, h: 85 },
];
