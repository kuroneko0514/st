export interface BrowserDeck { main: number[]; extra: number[]; side: number[] }
/** Same YDK/quantity/type/alias checks as the original local native host; no new banlist policy. */
export function browserDeck(text: string, data: { cards: Uint8Array; indices: Map<number, number> }): BrowserDeck {
  if (typeof text !== 'string' || text.length > 100000) throw Error('Invalid YDK');
  const deck: BrowserDeck = { main: [], extra: [], side: [] };
  // undefined precedes the first header (bare IDs are invalid), null skips metadata.
  let section: keyof BrowserDeck | null | undefined;
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).map(s => s.trim())) {
    if (['#main', '#extra', '!side'].includes(line)) section = line.slice(1) as keyof BrowserDeck;
    else if (/^#(pickup|protector|case|field|grave|stand|mate|mate_base)$/.test(line)) section = null;
    else if (section !== null && line && !/^[#!]/.test(line)) {
      if (!section || !/^\d{1,10}$/.test(line)) throw Error('Invalid YDK line: ' + line.slice(0, 60));
      const code = Number(line);
      if (!code || code > 0xffffffff) throw Error('Invalid YDK card ID: ' + line);
      deck[section].push(code);
    }
  }
  if (deck.main.length < 40 || deck.main.length > 60 || deck.extra.length > 15 || deck.side.length > 15)
    throw Error('原项目卡组数量要求：主卡组 40–60，额外／副卡组各不超过 15');
  const view = new DataView(data.cards.buffer, data.cards.byteOffset, data.cards.byteLength), counts = new Map<number, number>();
  for (const [section, codes] of Object.entries(deck)) for (const code of codes) {
    const at = data.indices.get(code);
    if (at === undefined) throw Error(`原版数据库缺少卡片 ${code} (${section})`);
    if (!Number.isSafeInteger(at) || at < 0 || at % 80 || at + 80 > view.byteLength || view.getUint32(at, true) !== code)
      throw Error(`卡片索引无效：${code} (${section})`);
    const type = view.getUint32(at + 40, true);
    const alias = view.getUint32(at + 4, true) || view.getUint32(at + 76, true) || code;
    if (type & 0x4000) throw Error('衍生物不能加入卡组');
    const extra = !!(type & (0x40 | 0x2000 | 0x800000 | 0x4000000));
    if (section !== 'side' && extra !== (section === 'extra')) throw Error(`卡片区域不符：${code}`);
    counts.set(alias, (counts.get(alias) ?? 0) + 1);
  }
  if ([...counts.values()].some(n => n > 3)) throw Error('同名卡最多三张');
  return deck;
}
