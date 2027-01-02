/**
 * Zero-dependency read-only SQLite 3 parser tailored for YGOPro / MDPro3 *.cdb card databases.
 * Reads sqlite_master, datas, and texts tables directly from SQLite B-Trees (including overflow
 * pages and 64-bit signed integer setcodes via BigInt) with zero WASM / Node dependency.
 */

export interface CdbCardRow {
  readonly id: number;
  readonly ot: number;
  readonly alias: number;
  readonly setcode: string;
  readonly type: number;
  readonly atk: number;
  readonly def: number;
  readonly level: number;
  readonly race: number;
  readonly attribute: number;
  readonly category: number;
  readonly name: string;
  readonly desc: string;
  readonly strings: readonly string[];
}

export interface CdbParseResult {
  readonly cards: CdbCardRow[];
  readonly warnings: string[];
}

type SqliteValue = null | bigint | number | string | Uint8Array;

interface TableSchema {
  readonly name: string;
  readonly rootPage: number;
  readonly columns: string[];
  readonly rowidAliasIndex: number;
}

const SQLITE_MAGIC = 'SQLite format 3\0';
const MAX_TREE_DEPTH = 32;
const MAX_OVERFLOW_PAGES = 4096;

function readVarint(bytes: Uint8Array, offset: number): { value: bigint; next: number } {
  let value = 0n;
  for (let i = 0; i < 8; i++) {
    if (offset + i >= bytes.length) throw new Error('SQLite varint 数据截断');
    const b = bytes[offset + i];
    value = (value << 7n) | BigInt(b & 0x7f);
    if ((b & 0x80) === 0) return { value, next: offset + i + 1 };
  }
  if (offset + 8 >= bytes.length) throw new Error('SQLite 9字节 varint 数据截断');
  value = (value << 8n) | BigInt(bytes[offset + 8]);
  return { value, next: offset + 9 };
}

function readSignedBigIntBE(bytes: Uint8Array, offset: number, width: number): bigint {
  if (offset + width > bytes.length) throw new Error('SQLite 整数列截断');
  let raw = 0n;
  for (let i = 0; i < width; i++) {
    raw = (raw << 8n) | BigInt(bytes[offset + i]);
  }
  const bits = BigInt(width * 8);
  const signBit = 1n << (bits - 1n);
  return (raw & signBit) !== 0n ? raw - (1n << bits) : raw;
}

function decodeSqliteText(bytes: Uint8Array, encoding: number): string {
  if (bytes.byteLength === 0) return '';
  if (encoding === 2) return new TextDecoder('utf-16le').decode(bytes);
  if (encoding === 3) return new TextDecoder('utf-16be').decode(bytes);
  return new TextDecoder('utf-8').decode(bytes);
}

function unquoteIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' && last === '"') || (first === '`' && last === '`') || (first === '[' && last === ']')) {
      return trimmed.slice(1, -1).trim();
    }
  }
  return trimmed;
}

/** Extract column names and INTEGER PRIMARY KEY alias index from a CREATE TABLE statement. */
export function parseCreateTableColumns(sql: string): { columns: string[]; rowidAliasIndex: number } {
  const open = sql.indexOf('(');
  const close = sql.lastIndexOf(')');
  if (open < 0 || close <= open) return { columns: [], rowidAliasIndex: -1 };
  const body = sql.slice(open + 1, close);

  const defs: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quote) {
      current += ch;
      if (ch === quote) {
        if (body[i + 1] === quote) {
          current += body[++i];
        } else {
          quote = null;
        }
      } else if (quote === '[' && ch === ']') {
        quote = null;
      }
      continue;
    }
    if (ch === '-' && body[i + 1] === '-') {
      while (i < body.length && body[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && body[i + 1] === '*') {
      i += 2;
      while (i < body.length && !(body[i] === '*' && body[i + 1] === '/')) i++;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`' || ch === '[') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
      continue;
    }
    if (ch === ',' && depth === 0) {
      if (current.trim()) defs.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) defs.push(current.trim());

  const columns: string[] = [];
  let rowidAliasIndex = -1;
  const tableConstraintRe = /^(?:constraint|primary\s+key|unique|check|foreign\s+key)\b/i;

  for (const def of defs) {
    if (tableConstraintRe.test(def)) {
      const pkMatch = /^primary\s+key\s*\(\s*([^,\s)]+)\s*\)/i.exec(def);
      if (pkMatch) {
        const pkCol = unquoteIdentifier(pkMatch[1]).toLowerCase();
        const idx = columns.indexOf(pkCol);
        if (idx >= 0 && rowidAliasIndex < 0) rowidAliasIndex = idx;
      }
      continue;
    }
    const colMatch = /^(\[[^\]]+\]|"[^"]+"|`[^`]+`|[a-zA-Z_][a-zA-Z0-9_$]*)\s*([\s\S]*)$/.exec(def);
    if (!colMatch) continue;
    const name = unquoteIdentifier(colMatch[1]).toLowerCase();
    const rest = colMatch[2];
    const colIndex = columns.length;
    columns.push(name);
    if (/\binteger\b[\s\S]*\bprimary\s+key\b/i.test(rest) && !/\bdesc\b/i.test(rest)) {
      rowidAliasIndex = colIndex;
    }
  }
  return { columns, rowidAliasIndex };
}

class SqliteReader {
  private readonly view: DataView;
  private readonly pageSize: number;
  private readonly usableSize: number;
  private readonly encoding: number;
  private readonly pageCount: number;

  constructor(private readonly bytes: Uint8Array) {
    if (bytes.byteLength < 100) throw new Error('CDB 文件过小，不是有效的 SQLite 数据库');
    const magic = new TextDecoder('ascii').decode(bytes.subarray(0, 16));
    if (magic !== SQLITE_MAGIC) throw new Error('CDB 文件头校验失败，不是有效的 SQLite 3 数据库');
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const rawPageSize = this.view.getUint16(16, false);
    this.pageSize = rawPageSize === 1 ? 65536 : rawPageSize;
    if (this.pageSize < 512 || this.pageSize > 65536 || (this.pageSize & (this.pageSize - 1)) !== 0) {
      throw new Error(`CDB 页大小非法 (${this.pageSize})`);
    }
    const reserved = bytes[20];
    this.usableSize = this.pageSize - reserved;
    if (this.usableSize < 480) throw new Error('CDB 可用页空间非法');
    this.encoding = this.view.getUint32(56, false) || 1;
    this.pageCount = Math.floor(bytes.byteLength / this.pageSize);
    if (this.pageCount < 1) throw new Error('CDB 数据库不包含有效数据页');
  }

  private pageStart(pageNo: number): number {
    if (pageNo < 1 || pageNo > this.pageCount) {
      throw new Error(`CDB 页号越界：${pageNo} / ${this.pageCount}`);
    }
    return (pageNo - 1) * this.pageSize;
  }

  private readOverflowPayload(
    initialSlice: Uint8Array,
    totalLength: number,
    firstOverflowPage: number,
  ): Uint8Array {
    const out = new Uint8Array(totalLength);
    out.set(initialSlice, 0);
    let written = initialSlice.byteLength;
    let nextPage = firstOverflowPage;
    const seen = new Set<number>();
    const chunkSize = this.usableSize - 4;

    while (written < totalLength && nextPage !== 0) {
      if (seen.has(nextPage) || seen.size >= MAX_OVERFLOW_PAGES) {
        throw new Error('CDB 溢出页链存在循环或超出上限');
      }
      seen.add(nextPage);
      const start = this.pageStart(nextPage);
      nextPage = this.view.getUint32(start, false);
      const take = Math.min(totalLength - written, chunkSize);
      out.set(this.bytes.subarray(start + 4, start + 4 + take), written);
      written += take;
    }
    if (written !== totalLength) {
      throw new Error(`CDB 溢出页数据不完整 (${written} / ${totalLength})`);
    }
    return out;
  }

  private decodeRecord(payload: Uint8Array): SqliteValue[] {
    const headerVar = readVarint(payload, 0);
    const headerLen = Number(headerVar.value);
    if (headerLen < headerVar.next || headerLen > payload.byteLength) {
      throw new Error('CDB 记录头长度非法');
    }
    const types: bigint[] = [];
    let pos = headerVar.next;
    while (pos < headerLen) {
      const st = readVarint(payload, pos);
      types.push(st.value);
      pos = st.next;
    }

    const values: SqliteValue[] = [];
    let dataPos = headerLen;
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    for (const st of types) {
      if (st === 0n) {
        values.push(null);
      } else if (st === 1n) {
        values.push(readSignedBigIntBE(payload, dataPos, 1));
        dataPos += 1;
      } else if (st === 2n) {
        values.push(readSignedBigIntBE(payload, dataPos, 2));
        dataPos += 2;
      } else if (st === 3n) {
        values.push(readSignedBigIntBE(payload, dataPos, 3));
        dataPos += 3;
      } else if (st === 4n) {
        values.push(readSignedBigIntBE(payload, dataPos, 4));
        dataPos += 4;
      } else if (st === 5n) {
        values.push(readSignedBigIntBE(payload, dataPos, 6));
        dataPos += 6;
      } else if (st === 6n) {
        values.push(readSignedBigIntBE(payload, dataPos, 8));
        dataPos += 8;
      } else if (st === 7n) {
        if (dataPos + 8 > payload.byteLength) throw new Error('CDB 浮点列截断');
        values.push(view.getFloat64(dataPos, false));
        dataPos += 8;
      } else if (st === 8n) {
        values.push(0n);
      } else if (st === 9n) {
        values.push(1n);
      } else if (st >= 12n) {
        const len = Number((st - (st % 2n === 0n ? 12n : 13n)) / 2n);
        if (dataPos + len > payload.byteLength) throw new Error('CDB 变长列截断');
        const slice = payload.subarray(dataPos, dataPos + len);
        dataPos += len;
        values.push(st % 2n === 0n ? slice : decodeSqliteText(slice, this.encoding));
      } else {
        throw new Error(`CDB 遇到未支持的记录类型 (${st})`);
      }
    }
    return values;
  }

  readTable(rootPage: number): Array<{ rowid: bigint; values: SqliteValue[] }> {
    const rows: Array<{ rowid: bigint; values: SqliteValue[] }> = [];
    const visited = new Set<number>();

    const walk = (pageNo: number, depth: number) => {
      if (depth > MAX_TREE_DEPTH) throw new Error('CDB B-Tree 层级过深');
      if (visited.has(pageNo)) throw new Error(`CDB 页 ${pageNo} 存在循环引用`);
      visited.add(pageNo);

      const pageStart = this.pageStart(pageNo);
      const headerStart = pageNo === 1 ? pageStart + 100 : pageStart;
      const pageType = this.bytes[headerStart];
      const cellCount = this.view.getUint16(headerStart + 3, false);

      if (pageType === 0x05) {
        // Interior Table B-Tree page
        const ptrBase = headerStart + 12;
        for (let i = 0; i < cellCount; i++) {
          const cellRel = this.view.getUint16(ptrBase + i * 2, false);
          const cellPos = pageStart + cellRel;
          const leftChild = this.view.getUint32(cellPos, false);
          walk(leftChild, depth + 1);
        }
        const rightMost = this.view.getUint32(headerStart + 8, false);
        walk(rightMost, depth + 1);
      } else if (pageType === 0x0d) {
        // Leaf Table B-Tree page
        const ptrBase = headerStart + 8;
        const U = this.usableSize;
        const X = U - 35;
        const M = Math.floor(((U - 12) * 32) / 255) - 23;

        for (let i = 0; i < cellCount; i++) {
          const cellRel = this.view.getUint16(ptrBase + i * 2, false);
          const cellPos = pageStart + cellRel;
          const payloadSizeVar = readVarint(this.bytes, cellPos);
          const P = Number(payloadSizeVar.value);
          const rowidVar = readVarint(this.bytes, payloadSizeVar.next);
          const payloadStart = rowidVar.next;

          let payload: Uint8Array;
          if (P <= X) {
            if (payloadStart + P > pageStart + this.pageSize) {
              throw new Error('CDB 页内记录数据越界');
            }
            payload = this.bytes.subarray(payloadStart, payloadStart + P);
          } else {
            const K = M + ((P - M) % (U - 4));
            const localLen = K <= X ? K : M;
            if (payloadStart + localLen + 4 > pageStart + this.pageSize) {
              throw new Error('CDB 溢出记录头越界');
            }
            const overflowPage = this.view.getUint32(payloadStart + localLen, false);
            payload = this.readOverflowPayload(
              this.bytes.subarray(payloadStart, payloadStart + localLen),
              P,
              overflowPage,
            );
          }
          rows.push({ rowid: rowidVar.value, values: this.decodeRecord(payload) });
        }
      } else {
        throw new Error(`CDB 页 ${pageNo} 不是表 B-Tree 页 (0x${pageType.toString(16)})`);
      }
    };

    walk(rootPage, 0);
    return rows;
  }

  readSchema(): Map<string, TableSchema> {
    const tables = new Map<string, TableSchema>();
    const masterRows = this.readTable(1);
    for (const row of masterRows) {
      const [typeVal, nameVal, , rootPageVal, sqlVal] = row.values;
      if (typeof typeVal !== 'string' || typeVal.toLowerCase() !== 'table') continue;
      if (typeof nameVal !== 'string' || typeof sqlVal !== 'string') continue;
      const rootPage = typeof rootPageVal === 'bigint' ? Number(rootPageVal) : Number(rootPageVal ?? 0);
      if (!Number.isInteger(rootPage) || rootPage < 1) continue;
      const { columns, rowidAliasIndex } = parseCreateTableColumns(sqlVal);
      tables.set(nameVal.toLowerCase(), {
        name: nameVal.toLowerCase(),
        rootPage,
        columns,
        rowidAliasIndex,
      });
    }
    return tables;
  }
}

function asInt32(value: SqliteValue | undefined, fallback = 0): number {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'bigint') return Number(BigInt.asIntN(32, value));
  if (typeof value === 'number') return Number.isFinite(value) ? (value | 0) : fallback;
  if (typeof value === 'string') {
    const n = Number(value.trim());
    return Number.isFinite(n) ? (n | 0) : fallback;
  }
  return fallback;
}

function asUint32(value: SqliteValue | undefined, fallback = 0): number {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'bigint') return Number(BigInt.asUintN(32, value));
  if (typeof value === 'number') return Number.isFinite(value) ? (value >>> 0) : fallback;
  if (typeof value === 'string') {
    const n = Number(value.trim());
    return Number.isFinite(n) ? (n >>> 0) : fallback;
  }
  return fallback;
}

function asSetcodeString(value: SqliteValue | undefined): string {
  if (value === null || value === undefined) return '0';
  if (typeof value === 'bigint') {
    return (value < 0n ? BigInt.asUintN(64, value) : value).toString();
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? BigInt.asUintN(64, BigInt(Math.trunc(value))).toString() : '0';
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const parsed = BigInt(trimmed);
      return (parsed < 0n ? BigInt.asUintN(64, parsed) : parsed).toString();
    }
    if (/^0x[\da-f]+$/i.test(trimmed)) {
      return BigInt.asUintN(64, BigInt(trimmed)).toString();
    }
  }
  return '0';
}

function asText(value: SqliteValue | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'bigint' || typeof value === 'number') return String(value);
  return '';
}

function getColumnValue(
  row: { rowid: bigint; values: SqliteValue[] },
  schema: TableSchema,
  colMap: ReadonlyMap<string, number>,
  columnName: string,
  fallbackIndex: number,
): SqliteValue | undefined {
  const index = colMap.get(columnName) ?? fallbackIndex;
  if (index < 0) return undefined;
  const val = row.values[index];
  if (val === null && index === schema.rowidAliasIndex) return row.rowid;
  return val;
}

const DEFAULT_DATAS_COLS = ['id', 'ot', 'alias', 'setcode', 'type', 'atk', 'def', 'level', 'race', 'attribute', 'category'];
const DEFAULT_TEXTS_COLS = [
  'id', 'name', 'desc',
  'str1', 'str2', 'str3', 'str4', 'str5', 'str6', 'str7', 'str8',
  'str9', 'str10', 'str11', 'str12', 'str13', 'str14', 'str15', 'str16',
];

export function parseSqliteCdb(input: Uint8Array | ArrayBuffer): CdbParseResult {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const reader = new SqliteReader(bytes);
  const schema = reader.readSchema();
  const datasSchema = schema.get('datas');
  const textsSchema = schema.get('texts');
  if (!datasSchema || !textsSchema) {
    throw new Error('CDB 缺少标准 datas 或 texts 数据表');
  }

  const datasColMap = new Map(datasSchema.columns.map((c, i) => [c, i]));
  const textsColMap = new Map(textsSchema.columns.map((c, i) => [c, i]));
  const warnings: string[] = [];

  const textMap = new Map<number, { name: string; desc: string; strings: string[] }>();
  for (const row of reader.readTable(textsSchema.rootPage)) {
    const id = asUint32(getColumnValue(row, textsSchema, textsColMap, 'id', 0));
    if (id <= 0 || id > 0x7fffffff) continue;
    const name = asText(getColumnValue(row, textsSchema, textsColMap, 'name', 1));
    const desc = asText(getColumnValue(row, textsSchema, textsColMap, 'desc', 2));
    const strings = Array.from({ length: 16 }, (_, idx) =>
      asText(getColumnValue(row, textsSchema, textsColMap, `str${idx + 1}`, 3 + idx)),
    );
    textMap.set(id, { name, desc, strings });
  }

  const cards: CdbCardRow[] = [];
  const seenIds = new Set<number>();
  let missingTextCount = 0;

  for (const row of reader.readTable(datasSchema.rootPage)) {
    const id = asUint32(getColumnValue(row, datasSchema, datasColMap, 'id', 0));
    if (id <= 0 || id > 0x7fffffff || seenIds.has(id)) continue;
    seenIds.add(id);
    const text = textMap.get(id);
    if (!text) missingTextCount++;

    const getD = (name: string) =>
      getColumnValue(row, datasSchema, datasColMap, name, DEFAULT_DATAS_COLS.indexOf(name));

    cards.push({
      id,
      ot: asUint32(getD('ot'), 4),
      alias: asUint32(getD('alias'), 0),
      setcode: asSetcodeString(getD('setcode')),
      type: asUint32(getD('type'), 0),
      atk: asInt32(getD('atk'), 0),
      def: asInt32(getD('def'), 0),
      level: asUint32(getD('level'), 0),
      race: asUint32(getD('race'), 0),
      attribute: asUint32(getD('attribute'), 0),
      category: asUint32(getD('category'), 0),
      name: text?.name || `DIY 卡片 ${id}`,
      desc: text?.desc || '',
      strings: text?.strings ?? Array.from({ length: 16 }, () => ''),
    });
  }

  if (missingTextCount > 0) {
    warnings.push(`有 ${missingTextCount} 张卡片缺少 texts 文本记录，已使用默认占位名称。`);
  }

  return { cards, warnings };
}
