/** CardList.RefreshScrollView / GetCardXPosition / GetCardYPosition (desktop).
 * The original uses canonical sequence order and places the newest at the top.
 * In triple view, retain its modulo columns and its extra trailing row exactly. */
export function sourceCardListLayout(
  count: number,
  single: boolean,
  source: { singleWidth: number; tripleWidth: number; templateSize: { x: number; y: number } },
) {
  const { x, y } = source.templateSize;
  return {
    width: single ? source.singleWidth : source.tripleWidth,
    height: y * (single ? count : Math.floor(count / 3) + 1),
    positions: Array.from({ length: count }, (_, i) => ({
      x: single ? 0 : ((i % 3) - 1) * x,
      y: y * (single ? count - 1 - i : Math.floor((count - 1 - i) / 3)),
    })),
  };
}

export function sourceCardListIcon(location: number, opponent: boolean) {
  if (!location) return 'listInfo';
  const kind =
    location & 1 ? 'Deck' : location & 64 ? 'Extra' : location & 16 ? 'Grave' : location & 32 ? 'Removed' : 'Xyz';
  return `list${opponent ? 'Op' : 'My'}${kind}`;
}
