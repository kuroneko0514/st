import { z } from 'zod';

/** Port of MDPro3 Deck.cs, DeckView.cs and CardsManager.ComparisonOfCard. */
export const sections = ['main', 'extra', 'side'] as const;
export type Section = (typeof sections)[number];
export interface Card {
  id: number;
  alias: number;
  name: string;
  desc: string;
  type: number;
  atk: number;
  def: number;
  level: number;
  race: number;
  attribute: number;
  ot: number;
  category: number;
  setcode: string;
}
const maxCardId = 2147483647;
const sectionCapacity = 1000;
const cardId = z.number().int().positive().max(maxCardId);
const ids = z.array(cardId).max(sectionCapacity);
const metadataId = z.string().max(1024, 'YDK 标识符长度不能超过 1024').default('');
export const DeckSchema = z.object({
  name: z.string().trim().min(1).max(100),
  main: ids,
  extra: ids,
  side: ids,
  pickup: z.array(z.number().int().min(0).max(maxCardId)).max(3).default([0, 0, 0]),
  protector: z.number().int().default(1070001),
  case: z.number().int().default(1080001),
  field: z.number().int().default(1090001),
  grave: z.number().int().default(1100001),
  stand: z.number().int().default(1110001),
  mate: z.number().int().default(1000001),
  mate_base: z.number().int().optional(),
  deckId: metadataId,
  userId: metadataId,
});
const DraftSchema = DeckSchema.extend({ name: z.string().max(100) });
export type Deck = z.infer<typeof DeckSchema>;
export interface Banlist {
  name: string;
  quantities: Record<number, number>;
  whitelist: boolean;
}
export const noBanlist: Banlist = { name: '无（N/A）', quantities: {}, whitelist: false };
export const emptyDeck = (name = '新卡组'): Deck => DeckSchema.parse({ name, main: [], extra: [], side: [] });
export const cloneDeck = (deck: Deck): Deck => DraftSchema.parse(deck);
export const isExtra = (c: Card) => (c.type & (0x40 | 0x2000 | 0x800000 | 0x4000000)) !== 0;
export const cardLevel = (c: Card) => c.level & 0xff;
export const cardScale = (c: Card) => (c.level >>> 24) & 0xff;
export const identity = (c: Card, db?: ReadonlyMap<number, Card>): number => {
  let id = c.alias || c.id;
  if (!db || !c.alias) return id;
  let hops = 0;
  while (hops++ < 4) {
    const parent = db.get(id);
    if (!parent || !parent.alias || parent.alias === id) break;
    id = parent.alias;
  }
  return id;
};
/** DeckView.GetCardByData: exact print first, then the first alias across deck order. */
export function findCardForRemoval(deck: Deck, card: Card, db: Map<number, Card>): { section: Section; index: number } | null {
  let alias: { section: Section; index: number } | null = null;
  const targetKey = identity(card, db);
  for (const section of sections) for (let index = 0; index < deck[section].length; index++) {
    const id = deck[section][index];
    if (id === card.id) return { section, index };
    const candidate = db.get(id);
    if (!alias && candidate && identity(candidate, db) === targetKey) alias = { section, index };
  }
  return alias;
}
export const quantity = (c: Card, ban: Banlist, db?: ReadonlyMap<number, Card>) => ban.quantities[identity(c, db)] ?? (ban.whitelist ? 0 : 3);
export const countCard = (deck: Deck, card: Card, db: Map<number, Card>) => {
  const targetKey = identity(card, db);
  return sections.reduce(
    (n, s) =>
      n +
      deck[s].filter(id => {
        const c = db.get(id);
        return c ? identity(c, db) === targetKey : id === targetKey;
      }).length,
    0,
  );
};

export function parseBanlists(text: string, db?: ReadonlyMap<number, Card>): Banlist[] {
  const result: Banlist[] = [];
  let current: Banlist | undefined;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    const line = raw.trim();
    if (line.startsWith('!')) {
      current = { name: line.slice(1).trim(), quantities: {}, whitelist: false };
      result.push(current);
    } else if (current && line === '$whitelist') current.whitelist = true;
    else if (current) {
      const match = /^(\d+)\s+([0-3])(?:\s|$)/.exec(line);
      if (match) {
        const id = Number(match[1]);
        const card = db?.get(id);
        const key = card ? identity(card, db) : id;
        const limit = Number(match[2]);
        current.quantities[key] = Math.min(current.quantities[key] ?? limit, limit);
      }
    }
  }
  return [noBanlist, ...result];
}

const metadata = ['protector', 'case', 'field', 'grave', 'stand', 'mate', 'mate_base'] as const;
function decodeBase64Uint32LE(encoded: string): number[] {
  const normalized = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!normalized) return [];
  if (normalized.length % 4 === 1) throw Error('无效的 YDKE Base64 编码');
  if (normalized.length > Math.ceil(sectionCapacity * 4 / 3) * 4)
    throw Error(`YDKE 每个分区最多 ${sectionCapacity} 张卡片`);
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  if (binary.length % 4 !== 0) throw Error('YDKE 编码字节长度不是 4 的倍数');
  if (binary.length > sectionCapacity * 4) throw Error(`YDKE 每个分区最多 ${sectionCapacity} 张卡片`);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i += 4) {
    const id = view.getUint32(i, true);
    if (!cardId.safeParse(id).success) throw Error(`YDKE 含无效卡片密码：${id}`);
    out.push(id);
  }
  return out;
}

export function parseYdke(url: string, name = '导入卡组'): Deck {
  const trimmed = url.trim();
  if (!trimmed.startsWith('ydke://')) throw Error('不是有效的 ydke:// 卡组链接');
  const parts = trimmed.slice('ydke://'.length).split('!');
  if (parts.length < 3) throw Error('YDKE 链接缺少 main/extra/side 分段');
  const deck = emptyDeck(name);
  deck.main = decodeBase64Uint32LE(parts[0]);
  deck.extra = decodeBase64Uint32LE(parts[1]);
  deck.side = decodeBase64Uint32LE(parts[2]);
  if (!deck.main.length && !deck.extra.length && !deck.side.length) throw Error('YDKE 内容未包含有效卡组');
  return DeckSchema.parse(deck);
}

export function parseYdk(text: string, name = '导入卡组'): Deck {
  if (text.length > 1024 * 1024) throw Error('YDK 文件超过 1 MB');
  const trimmed = text.trim();
  if (trimmed.startsWith('ydke://')) return parseYdke(trimmed, name);
  const deck = emptyDeck(name);
  let section = '';
  let hasSection = false;
  const withoutBom = text.replace(/^\uFEFF/, '');
  const lines =
    !/[\r\n]/.test(withoutBom) && /(?:^|\\n)\s*(?:#main|#extra|!side)\b/.test(withoutBom)
      ? withoutBom.split(/\\r\\n|\\n/)
      : withoutBom.split(/\r\n|\r|\n/);
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (line.startsWith('###')) {
      deck.userId = line.slice(3);
      continue;
    }
    if (line.startsWith('##')) {
      deck.deckId = line.slice(2);
      continue;
    }
    if (/^#(main|extra|pickup|protector|case|field|grave|stand|mate|mate_base)$/.test(line) || line === '!side') {
      section = line.slice(1);
      if (sections.includes(section as Section)) hasSection = true;
      if (section === 'pickup') deck.pickup = [];
      continue;
    }
    if (!line || /^#(?![+-]?\d)/.test(line)) continue;
    const value = line.replace(/^#/, '');
    const id = /^-?\d+$/.test(value) ? Number(value) : NaN;
    const fail = (reason: string) => Error(`YDK 第 ${index + 1} 行：${reason}（${line}）`);
    if (sections.includes(section as Section)) {
      if (!cardId.safeParse(id).success) throw fail('无效卡片密码');
      const cards = deck[section as Section];
      if (cards.length >= sectionCapacity) throw fail(`每个分区最多 ${sectionCapacity} 张卡片`);
      cards.push(id);
    } else if (section === 'pickup') {
      if (id !== 0 && !cardId.safeParse(id).success) throw fail('无效展示卡片密码');
      if (deck.pickup.length >= 3) throw fail('最多 3 张展示卡片');
      deck.pickup.push(id);
    } else if (metadata.includes(section as (typeof metadata)[number])) {
      if (!Number.isSafeInteger(id)) throw fail('无效外观设置编号');
      deck[section as (typeof metadata)[number]] = id;
    } else {
      throw fail('内容须位于 YDK 分区内');
    }
  }
  if (!hasSection) throw Error('未找到 YDK 的 #main、#extra 或 !side 分区');
  while (deck.pickup.length < 3) deck.pickup.push(0);
  return DeckSchema.parse(deck);
}
export function writeYdk(deck: Deck): string {
  const lines = ['#created by MDPro3'];
  if (deck.deckId) lines.push('##' + deck.deckId.replace(/[\r\n]/g, ''));
  if (deck.userId) lines.push('###' + deck.userId.replace(/[\r\n]/g, ''));
  for (const s of sections) lines.push(s === 'side' ? '!side' : '#' + s, ...deck[s].map(String));
  lines.push('#pickup', ...deck.pickup.map(id => '#' + id));
  for (const key of metadata) if (deck[key] !== undefined) lines.push('#' + key, '#' + deck[key]);
  return lines.join('\n') + '\n';
}

export function targetError(card: Card, section: Section): string | null {
  if (section === 'main' && isExtra(card)) return '无法将该卡片加入主卡组';
  if (section === 'extra' && !isExtra(card)) return '无法将该卡片加入额外卡组';
  if (card.type & 0x4000) return '衍生物不能加入卡组';
  return null;
}
function ensureSectionCapacity(deck: Deck, section: Section) {
  if (deck[section].length >= sectionCapacity) throw Error(`每个分区最多 ${sectionCapacity} 张卡片`);
}
export function addCard(
  deck: Deck,
  card: Card,
  db: Map<number, Card>,
  ban: Banlist,
  section?: Section,
  index?: number,
): Deck {
  const limit = quantity(card, ban, db);
  if (countCard(deck, card, db) >= limit)
    throw Error(limit === 0 ? '无法将禁止卡片放入卡组' : `卡组中同名卡片不得超过 ${limit} 张`);
  const preferred = isExtra(card) ? 'extra' : 'main';
  const target = section ?? (deck[preferred].length < (preferred === 'main' ? 60 : 15) ? preferred : 'side');
  const error = targetError(card, target);
  if (error) throw Error(error);
  ensureSectionCapacity(deck, target);
  cardId.parse(card.id);
  // DeckView uses 60/15 to choose a default target, but explicitly allows oversized manual drops.
  // Deck.Check reports legality separately; imported decks also remain intact.
  const next = cloneDeck(deck);
  next[target].splice(Math.max(0, Math.min(index ?? next[target].length, next[target].length)), 0, card.id);
  return next;
}
export function moveCard(
  deck: Deck,
  from: Section,
  index: number,
  to: Section,
  db: Map<number, Card>,
  at?: number,
): Deck {
  const id = deck[from][index];
  if (id === undefined) throw Error('卡片位置已变更');
  const card = db.get(id);
  if (!card) throw Error(`卡片 ${id} 不在当前数据库中`);
  const error = targetError(card, to);
  if (error) throw Error(error);
  if (from !== to) ensureSectionCapacity(deck, to);
  const next = cloneDeck(deck);
  next[from].splice(index, 1);
  const target = at === undefined ? next[to].length : at - (from === to && at > index ? 1 : 0);
  next[to].splice(Math.max(0, Math.min(target, next[to].length)), 0, id);
  return next;
}
export function compareCards(a: Card, b: Card, query = ''): number {
  if (a.name === query && b.name !== query) return -1;
  if (b.name === query && a.name !== query) return 1;
  return (
    (a.type & 7) - (b.type & 7) ||
    (a.type & 0x58020f0) - (b.type & 0x58020f0) ||
    cardLevel(b) - cardLevel(a) ||
    b.atk - a.atk ||
    a.attribute - b.attribute ||
    a.race - b.race ||
    a.category - b.category ||
    a.id - b.id
  );
}
export function validateDeck(deck: Deck, db: Map<number, Card>, ban: Banlist): string[] {
  const errors: string[] = [];
  if (deck.main.length < 40 || deck.main.length > 60) errors.push('主卡组须为 40–60 张');
  if (deck.extra.length > 15) errors.push('额外卡组不得超过 15 张');
  if (deck.side.length > 15) errors.push('副卡组不得超过 15 张');
  const counts = new Map<number, number>();
  for (const section of sections) for (const id of deck[section]) {
    const card = db.get(id);
    const key = card ? identity(card, db) : id;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const section of sections)
    for (const id of deck[section]) {
      const card = db.get(id);
      if (!card) {
        errors.push(`未知卡片：${id}`);
        continue;
      }
      const error = targetError(card, section);
      if (error) errors.push(`${card.name}：${error}`);
      const key = identity(card, db);
      const count = counts.get(key);
      if (count === undefined) continue;
      counts.delete(key);
      const limit = quantity(card, ban, db);
      if (count > limit)
        errors.push(`${card.name}：超过禁限数量 ${limit}`);
    }
  return [...new Set(errors)];
}
export interface CardFilter {
  query: string;
  type: number;
  race: number;
  attribute: number;
  level: string;
  attack: string;
  defense: string;
  scale: string;
  limit: string;
  pool: number;
}
export const emptyFilter = (): CardFilter => ({
  query: '',
  type: 0,
  race: 0,
  attribute: 0,
  level: '',
  attack: '',
  defense: '',
  scale: '',
  limit: '',
  pool: 0,
});
export function matchNumber(value: number, expression: string): boolean {
  const trimmed = expression.trim();
  if (!trimmed) return true;
  if (trimmed === '?') return value < 0;
  const m = /^(?:(>=|<=|>|<|=)\s*)?(-?\d+)$/.exec(trimmed);
  if (!m) return false;
  const n = Number(m[2]);
  return m[1] === '>'
    ? value > n
    : m[1] === '<'
      ? value < n
      : m[1] === '>='
        ? value >= n
        : m[1] === '<='
          ? value <= n
          : value === n;
}
interface CardSearchIndex {
  id: number;
  name: string;
  desc: string;
  idText: string;
  normName: string;
  normDesc: string;
}
const searchIndexCache = new WeakMap<Card, CardSearchIndex>();
function getCardSearchIndex(c: Card): CardSearchIndex {
  let cached = searchIndexCache.get(c);
  if (!cached || cached.id !== c.id || cached.name !== c.name || cached.desc !== c.desc) {
    cached = {
      id: c.id,
      name: c.name,
      desc: c.desc,
      idText: String(c.id),
      normName: c.name.normalize('NFKC').toLocaleLowerCase(),
      normDesc: c.desc.normalize('NFKC').toLocaleLowerCase(),
    };
    searchIndexCache.set(c, cached);
  }
  return cached;
}
let lastRawQuery = '';
let lastNormQuery = '';
function normalizeSearchQuery(query: string): string {
  if (query === lastRawQuery) return lastNormQuery;
  lastRawQuery = query;
  lastNormQuery = query.normalize('NFKC').toLocaleLowerCase().trim();
  return lastNormQuery;
}

export function compareDefense(a: Card, b: Card, direction: 1 | -1): number {
  const linkA = !!(a.type & 0x4000000);
  const linkB = !!(b.type & 0x4000000);
  if (linkA || linkB) return Number(linkA) - Number(linkB);
  return (a.def - b.def) * direction;
}

export function matchesCard(c: Card, f: CardFilter, ban: Banlist, diyIds?: ReadonlySet<number>): boolean {
  if (c.type & 0x4000) return false;
  if (f.type && (c.type & f.type) !== f.type) return false;
  if (f.race && (c.race & f.race) === 0) return false;
  if (f.attribute && c.attribute !== f.attribute) return false;
  if (f.defense.trim() && (c.type & 0x4000000)) return false;
  if (f.scale.trim() && !(c.type & 0x1000000)) return false;
  if (f.pool === -1) {
    if (!diyIds?.has(c.id)) return false;
  } else if (f.pool === 4) {
    if (!(c.ot & 4) && !diyIds?.has(c.id)) return false;
  } else if (f.pool && !(c.ot & f.pool)) {
    return false;
  }
  if (f.limit !== '' && quantity(c, ban) !== Number(f.limit)) return false;
  if (
    !matchNumber(cardLevel(c), f.level) ||
    !matchNumber(c.atk, f.attack) ||
    !matchNumber(c.def, f.defense) ||
    !matchNumber(cardScale(c), f.scale)
  )
    return false;
  const q = normalizeSearchQuery(f.query);
  if (!q) return true;
  const idx = getCardSearchIndex(c);
  return idx.idText === q || idx.normName.includes(q) || idx.normDesc.includes(q);
}
export const typeNames: Array<[number, string]> = [
  [1, '怪兽'],
  [2, '魔法'],
  [4, '陷阱'],
  [0x10, '通常'],
  [0x20, '效果'],
  [0x40, '融合'],
  [0x80, '仪式'],
  [0x1000, '调整'],
  [0x2000, '同调'],
  [0x800000, '超量'],
  [0x1000000, '灵摆'],
  [0x4000000, '连接'],
  [0x10000, '速攻'],
  [0x20000, '永续'],
  [0x40000, '装备'],
  [0x80000, '场地'],
  [0x100000, '反击'],
];
export const attributeNames: Array<[number, string]> = [
  [1, '地'],
  [2, '水'],
  [4, '炎'],
  [8, '风'],
  [16, '光'],
  [32, '暗'],
  [64, '神'],
];
export const raceNames = [
  '战士',
  '魔法师',
  '天使',
  '恶魔',
  '不死',
  '机械',
  '水',
  '炎',
  '岩石',
  '鸟兽',
  '植物',
  '昆虫',
  '雷',
  '龙',
  '兽',
  '兽战士',
  '恐龙',
  '鱼',
  '海龙',
  '爬虫类',
  '念动力',
  '幻神兽',
  '创造神',
  '幻龙',
  '电子界',
  '幻想魔',
];
export function describeRace(race: number): string {
  if (!Number.isInteger(race) || race <= 0) return '未知族';
  const matched: string[] = [];
  for (let i = 0; i < raceNames.length; i++) {
    if (((race >>> i) & 1) !== 0) matched.push(raceNames[i]);
  }
  return matched.length ? `${matched.join('／')}族` : '未知族';
}
export const describeType = (c: Card) =>
  typeNames
    .filter(([bit]) => (c.type & bit) !== 0)
    .map(([, name]) => name)
    .join('／');
export function frameNumber(c: Card): number {
  const special: Record<number, number> = {
    10000000: 4,
    10000010: 6,
    10000020: 5,
    69890967: 20,
    6007213: 21,
    32491822: 22,
  };
  const specialFrame = special[identity(c)];
  if (specialFrame !== undefined) return specialFrame;
  const t = c.type;
  if (t & 0x1000000) return t & 0x800000 ? 15 : t & 0x2000 ? 16 : t & 0x40 ? 17 : t & 0x80 ? 19 : t & 0x10 ? 13 : 14;
  return t & 0x4000000
    ? 18
    : t & 0x800000
      ? 12
      : t & 0x2000
        ? 10
        : t & 0x80 && t & 1
          ? 2
          : t & 0x40
            ? 3
            : t & 0x4000
              ? 9
              : t & 0x10
                ? 0
                : t & 2
                  ? 7
                  : t & 4
                    ? 8
                    : 1;
}
