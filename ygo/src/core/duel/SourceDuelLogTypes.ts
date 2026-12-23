/** GPS4: Overlay position is its material index, not a face-up/down bit mask. */
export interface SourceLogAddress { controller: number; location: number; sequence: number; position: number }
export type SourceLogCatalog = ReadonlyMap<number, { name: string; type?: number }>;
export interface SourceLogCard extends SourceLogAddress {
  id: string; code: number; name: string; type?: number; cacheFrom?: SourceLogAddress; forSelect?: boolean;
}
export interface SourceLogSingleCardRow {
  kind: 'card'; index: number; opcode: number; card: SourceLogCard; code: number; name: string;
  from: SourceLogAddress | null; to: SourceLogAddress; reason: string;
  boxed: boolean; indent: boolean; side: '我方' | '对方'; text: string;
}
export interface SourceLogHeaderRow {
  kind: 'header'; text: string; boxed: boolean; indent?: boolean;
  prefab?: 'DuelLogText' | 'DuelLogText2';
  chain?: { index: number; card: SourceLogCard };
}
export type SourceLogRow = SourceLogSingleCardRow | SourceLogHeaderRow;
export interface SourceLogCardEntry {
  index: number; opcode: number; kind: 'move' | 'summon' | 'chain' | 'reveal' | 'random'; text: string;
  safeCards: SourceLogCard[]; rows: SourceLogRow[]; group?: string; turn?: number; phase?: number;
}
export const sourceLogAddressKey = (p: Pick<SourceLogAddress, 'controller' | 'location' | 'sequence'> & Partial<SourceLogAddress>) =>
  `${p.controller}/${p.location}/${p.sequence}${p.location & 128 ? '/' + p.position : ''}`;
export function sourceLogLocation(p: SourceLogAddress, viewer = 0): string {
  const location = p.location & 128 ? '超量素材' : ({ 0: '场外', 1: '卡组', 2: '手牌', 4: '怪兽区', 8: '魔陷区',
    16: '墓地', 32: '除外区', 64: '额外卡组' } as Record<number, string>)[p.location] ?? `区域${p.location}`;
  return `${p.controller === viewer ? '我方' : '对方'}${location}`;
}
/** Text is a projection of the source card row; GPS, pose and grouping stay available to UI. */
export function sourceLogSingleCard(index: number, opcode: number, card: SourceLogCard,
  from: SourceLogAddress | null, to: SourceLogAddress, reason: string,
  options: { viewer?: number; boxed?: boolean; indent?: boolean } = {}): SourceLogSingleCardRow {
  const address = (p: SourceLogAddress): SourceLogAddress => ({ controller: p.controller, location: p.location, sequence: p.sequence, position: p.position });
  const viewer = options.viewer ?? 0, safe = { ...card, ...address(to) }, side = to.controller === viewer ? '我方' : '对方';
  const route = from ? `${sourceLogLocation(from, viewer)} → ${sourceLogLocation(to, viewer)}` : sourceLogLocation(to, viewer);
  return { kind: 'card', index, opcode, card: safe, code: safe.code, name: safe.name, from: from && address(from),
    to: address(to), reason, boxed: !!options.boxed, indent: !!options.indent, side,
    text: `${reason}${reason ? ' · ' : ''}${safe.code ? safe.name || `卡片 ${safe.code}` : '未知卡片'} · ${route}` };
}
