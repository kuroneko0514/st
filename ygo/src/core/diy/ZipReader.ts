/**
 * Zero-dependency browser & Node ZIP reader tailored for YGOPro / MDPro3 .ypk / .zip packages.
 * Supports Stored (0) and Deflate (8), ZIP64, UTF-8/GB18030 entry names, CRC-32 verification,
 * path-traversal rejection, and decompression bomb budgets.
 */

export interface ZipEntryMeta {
  /** Normalized forward-slash relative path without leading slash or ./ */
  readonly name: string;
  /** Original path before optional single-root stripping. */
  readonly rawName: string;
  readonly method: number;
  readonly flags: number;
  readonly crc32: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly localHeaderOffset: number;
}

export interface ZipReadLimits {
  readonly maxArchiveBytes?: number;
  readonly maxEntries?: number;
  readonly maxEntryBytes?: number;
  readonly maxTotalUncompressedBytes?: number;
}

export const DEFAULT_ZIP_LIMITS: Required<ZipReadLimits> = {
  maxArchiveBytes: 80 * 1024 * 1024,
  maxEntries: 8192,
  maxEntryBytes: 32 * 1024 * 1024,
  maxTotalUncompressedBytes: 160 * 1024 * 1024,
};

const SIG_EOCD = 0x06054b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const SIG_ZIP64_EOCD = 0x06064b50;
const SIG_CEN = 0x02014b50;
const SIG_LOC = 0x04034b50;

const RESERVED_TOP_DIRS = new Set([
  'script',
  'pics',
  'art',
  'art2',
  'picture',
  'expansions',
  'data',
  'deck',
  'field',
  'closeup',
  'overframe',
  'sound',
  'video',
]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function decodeEntryName(raw: Uint8Array, utf8Flag: boolean): string {
  if (utf8Flag) return new TextDecoder('utf-8').decode(raw);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(raw);
    } catch {
      return new TextDecoder('utf-8').decode(raw);
    }
  }
}

function sanitizeZipPath(rawPath: string): string | null {
  if (!rawPath || rawPath.includes('\0')) return null;
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.endsWith('/')) return null;
  const segments = normalized.split('/').filter(seg => seg.length > 0 && seg !== '.');
  if (!segments.length) return null;
  for (const seg of segments) {
    if (seg === '..') throw new Error(`压缩包包含不安全的路径：${rawPath.slice(0, 120)}`);
  }
  return segments.join('/');
}

function readUint64AsSafeNumber(view: DataView, offset: number, label: string): number {
  const val = view.getBigUint64(offset, true);
  if (val > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(`压缩包 ${label} 超出安全范围`);
  }
  return Number(val);
}

// ---------------------------------------------------------------------------
// Minimal RFC 1951 raw DEFLATE fallback for environments without DecompressionStream
// ---------------------------------------------------------------------------

const LENGTH_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LENGTH_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface HuffmanTable {
  readonly maxBits: number;
  readonly counts: Int32Array;
  readonly symbols: Int32Array;
}

function buildHuffman(lengths: Int32Array, count: number): HuffmanTable {
  const counts = new Int32Array(16);
  let maxBits = 0;
  for (let i = 0; i < count; i++) {
    const len = lengths[i];
    if (len > 15) throw new Error('DEFLATE 哈夫曼码长非法');
    if (len > 0) {
      counts[len]++;
      if (len > maxBits) maxBits = len;
    }
  }
  const offsets = new Int32Array(16);
  let total = 0;
  for (let bits = 1; bits <= 15; bits++) {
    offsets[bits] = total;
    total += counts[bits];
  }
  const symbols = new Int32Array(total);
  for (let sym = 0; sym < count; sym++) {
    const len = lengths[sym];
    if (len > 0) symbols[offsets[len]++] = sym;
  }
  return { maxBits, counts, symbols };
}

const FIXED_LIT = (() => {
  const lens = new Int32Array(288);
  lens.fill(8, 0, 144);
  lens.fill(9, 144, 256);
  lens.fill(7, 256, 280);
  lens.fill(8, 280, 288);
  return buildHuffman(lens, 288);
})();

const FIXED_DIST = (() => {
  const lens = new Int32Array(32);
  lens.fill(5);
  return buildHuffman(lens, 32);
})();

export function inflateRawSync(input: Uint8Array, maxBytes: number): Uint8Array {
  let bytePos = 0;
  let bitBuf = 0;
  let bitCount = 0;

  const ensureBits = (n: number) => {
    while (bitCount < n) {
      if (bytePos >= input.length) throw new Error('DEFLATE 数据意外截断');
      bitBuf |= input[bytePos++] << bitCount;
      bitCount += 8;
    }
  };
  const readBits = (n: number): number => {
    if (n === 0) return 0;
    ensureBits(n);
    const val = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCount -= n;
    return val;
  };
  const decodeSym = (table: HuffmanTable): number => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= table.maxBits; len++) {
      code = (code << 1) | readBits(1);
      const c = table.counts[len];
      if (code - c < first) return table.symbols[index + (code - first)];
      index += c;
      first = (first + c) << 1;
    }
    throw new Error('DEFLATE 哈夫曼编码无效');
  };

  let out = new Uint8Array(Math.min(Math.max(input.length * 2, 256), Math.max(256, maxBytes)));
  let outLen = 0;

  const ensureCap = (need: number) => {
    if (need > maxBytes) throw new Error(`解压后文件体积超过上限 (${maxBytes} 字节)`);
    if (need <= out.length) return;
    let nextCap = out.length;
    while (nextCap < need) nextCap = Math.min(maxBytes, nextCap * 2);
    const next = new Uint8Array(nextCap);
    next.set(out.subarray(0, outLen));
    out = next;
  };

  let finalBlock = 0;
  while (!finalBlock) {
    finalBlock = readBits(1);
    const blockType = readBits(2);
    if (blockType === 0) {
      bitBuf = 0;
      bitCount = 0;
      if (bytePos + 4 > input.length) throw new Error('DEFLATE 未压缩块头截断');
      const len = input[bytePos] | (input[bytePos + 1] << 8);
      const nlen = input[bytePos + 2] | (input[bytePos + 3] << 8);
      bytePos += 4;
      if ((len ^ 0xffff) !== nlen) throw new Error('DEFLATE 未压缩块长度校验失败');
      if (bytePos + len > input.length) throw new Error('DEFLATE 未压缩块数据截断');
      ensureCap(outLen + len);
      out.set(input.subarray(bytePos, bytePos + len), outLen);
      bytePos += len;
      outLen += len;
    } else if (blockType === 1 || blockType === 2) {
      let litTable = FIXED_LIT;
      let distTable = FIXED_DIST;
      if (blockType === 2) {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLens = new Int32Array(19);
        for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = readBits(3);
        const clTable = buildHuffman(clLens, 19);
        const allLens = new Int32Array(hlit + hdist);
        let idx = 0;
        while (idx < allLens.length) {
          const sym = decodeSym(clTable);
          if (sym < 16) {
            allLens[idx++] = sym;
          } else if (sym === 16) {
            if (idx === 0) throw new Error('DEFLATE 动态码表引用无效');
            const repeat = readBits(2) + 3;
            const prev = allLens[idx - 1];
            if (idx + repeat > allLens.length) throw new Error('DEFLATE 码长表越界');
            allLens.fill(prev, idx, idx + repeat);
            idx += repeat;
          } else if (sym === 17) {
            const repeat = readBits(3) + 3;
            if (idx + repeat > allLens.length) throw new Error('DEFLATE 码长表越界');
            idx += repeat;
          } else if (sym === 18) {
            const repeat = readBits(7) + 11;
            if (idx + repeat > allLens.length) throw new Error('DEFLATE 码长表越界');
            idx += repeat;
          } else {
            throw new Error('DEFLATE 动态码表符号无效');
          }
        }
        litTable = buildHuffman(allLens.subarray(0, hlit), hlit);
        distTable = buildHuffman(allLens.subarray(hlit), hdist);
      }

      while (true) {
        const sym = decodeSym(litTable);
        if (sym < 256) {
          ensureCap(outLen + 1);
          out[outLen++] = sym;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          if (lenIdx < 0 || lenIdx >= LENGTH_BASE.length) throw new Error('DEFLATE 长度符号越界');
          const length = LENGTH_BASE[lenIdx] + readBits(LENGTH_EXTRA[lenIdx]);
          const distIdx = decodeSym(distTable);
          if (distIdx < 0 || distIdx >= DIST_BASE.length) throw new Error('DEFLATE 距离符号越界');
          const distance = DIST_BASE[distIdx] + readBits(DIST_EXTRA[distIdx]);
          if (distance > outLen) throw new Error('DEFLATE 回溯距离越界');
          ensureCap(outLen + length);
          for (let i = 0; i < length; i++) {
            out[outLen] = out[outLen - distance];
            outLen++;
          }
        }
      }
    } else {
      throw new Error(`DEFLATE 遇到保留块类型 (${blockType})`);
    }
  }
  return out.subarray(0, outLen);
}

async function inflateRawBounded(compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'function') {
    try {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      const writePromise = writer.write(new Uint8Array(compressed)).then(() => writer.close());
      const reader = ds.readable.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            total += value.byteLength;
            if (total > maxBytes) {
              await reader.cancel();
              throw new Error(`解压后文件体积超过上限 (${maxBytes} 字节)`);
            }
            chunks.push(value);
          }
        }
        await writePromise;
      } catch (error) {
        await writePromise.catch(() => undefined);
        throw error;
      }
      const joined = new Uint8Array(total);
      let at = 0;
      for (const chunk of chunks) {
        joined.set(chunk, at);
        at += chunk.byteLength;
      }
      return joined;
    } catch (error) {
      if (error instanceof Error && /超过上限/.test(error.message)) throw error;
      // Fallback to pure-JS inflate if runtime does not support 'deflate-raw'.
    }
  }
  return inflateRawSync(compressed, maxBytes);
}

export class ZipArchive {
  readonly entries: readonly ZipEntryMeta[];
  private readonly byName = new Map<string, ZipEntryMeta>();
  private readonly bytes: Uint8Array;
  private readonly view: DataView;
  private readonly limits: Required<ZipReadLimits>;
  private totalExtracted = 0;

  private constructor(bytes: Uint8Array, entries: ZipEntryMeta[], limits: Required<ZipReadLimits>) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.entries = entries;
    this.limits = limits;
    for (const entry of entries) {
      this.byName.set(entry.name.toLowerCase(), entry);
    }
  }

  static open(input: Uint8Array | ArrayBuffer, limits: ZipReadLimits = {}): ZipArchive {
    const resolvedLimits: Required<ZipReadLimits> = { ...DEFAULT_ZIP_LIMITS, ...limits };
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.byteLength < 22) throw new Error('文件过小，不是有效的 ZIP / YPK 压缩包');
    if (bytes.byteLength > resolvedLimits.maxArchiveBytes) {
      throw new Error(`卡包体积超过上限（最大 ${Math.round(resolvedLimits.maxArchiveBytes / 1048576)} MB）`);
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // Locate End of Central Directory record.
    const minEocd = Math.max(0, bytes.byteLength - 65557);
    let eocdPos = -1;
    for (let pos = bytes.byteLength - 22; pos >= minEocd; pos--) {
      if (view.getUint32(pos, true) === SIG_EOCD) {
        const commentLen = view.getUint16(pos + 20, true);
        if (pos + 22 + commentLen === bytes.byteLength) {
          eocdPos = pos;
          break;
        }
      }
    }
    if (eocdPos < 0) throw new Error('未找到 ZIP 结束目录头，请确认文件是标准的 .ypk 或 .zip 压缩包');

    let entryCount = view.getUint16(eocdPos + 10, true);
    let cdSize = view.getUint32(eocdPos + 12, true);
    let cdOffset = view.getUint32(eocdPos + 16, true);

    // Optional ZIP64 EOCD support.
    if (entryCount === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      const locPos = eocdPos - 20;
      if (locPos >= 0 && view.getUint32(locPos, true) === SIG_ZIP64_LOCATOR) {
        const z64Pos = readUint64AsSafeNumber(view, locPos + 8, 'ZIP64 目录偏移');
        if (z64Pos + 56 > bytes.byteLength || view.getUint32(z64Pos, true) !== SIG_ZIP64_EOCD) {
          throw new Error('ZIP64 目录头损坏');
        }
        entryCount = readUint64AsSafeNumber(view, z64Pos + 32, 'ZIP64 条目数');
        cdSize = readUint64AsSafeNumber(view, z64Pos + 40, 'ZIP64 中央目录大小');
        cdOffset = readUint64AsSafeNumber(view, z64Pos + 48, 'ZIP64 中央目录偏移');
      }
    }

    if (entryCount > resolvedLimits.maxEntries) {
      throw new Error(`压缩包条目过多（${entryCount} > ${resolvedLimits.maxEntries}）`);
    }
    if (cdOffset + cdSize > bytes.byteLength) {
      throw new Error('压缩包中央目录越界或已损坏');
    }

    const rawEntries: Array<Omit<ZipEntryMeta, 'name'>> = [];
    let pos = cdOffset;
    const cdEnd = cdOffset + cdSize;
    for (let i = 0; i < entryCount && pos < cdEnd; i++) {
      if (pos + 46 > bytes.byteLength || view.getUint32(pos, true) !== SIG_CEN) {
        throw new Error('压缩包中央目录条目签名损坏');
      }
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const crc = view.getUint32(pos + 16, true);
      let compressedSize = view.getUint32(pos + 20, true);
      let uncompressedSize = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      let localHeaderOffset = view.getUint32(pos + 42, true);

      const headerEnd = pos + 46 + nameLen + extraLen + commentLen;
      if (headerEnd > bytes.byteLength) throw new Error('压缩包中央目录条目截断');

      const nameBytes = bytes.subarray(pos + 46, pos + 46 + nameLen);
      const decodedName = decodeEntryName(nameBytes, (flags & 0x800) !== 0);

      // Parse ZIP64 extra field if needed.
      if (uncompressedSize === 0xffffffff || compressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
        let ex = pos + 46 + nameLen;
        const exEnd = ex + extraLen;
        while (ex + 4 <= exEnd) {
          const id = view.getUint16(ex, true);
          const sz = view.getUint16(ex + 2, true);
          ex += 4;
          if (id === 0x0001 && ex + sz <= exEnd) {
            let cur = ex;
            if (uncompressedSize === 0xffffffff && cur + 8 <= ex + sz) {
              uncompressedSize = readUint64AsSafeNumber(view, cur, '条目原始大小');
              cur += 8;
            }
            if (compressedSize === 0xffffffff && cur + 8 <= ex + sz) {
              compressedSize = readUint64AsSafeNumber(view, cur, '条目压缩大小');
              cur += 8;
            }
            if (localHeaderOffset === 0xffffffff && cur + 8 <= ex + sz) {
              localHeaderOffset = readUint64AsSafeNumber(view, cur, '条目偏移');
            }
            break;
          }
          ex += sz;
        }
      }

      pos = headerEnd;
      const safePath = sanitizeZipPath(decodedName);
      if (!safePath) continue; // Directory entry
      if (safePath.startsWith('__MACOSX/')) continue;

      rawEntries.push({
        rawName: safePath,
        method,
        flags,
        crc32: crc,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
      });
    }

    // Auto-strip a single non-reserved wrapper directory (e.g. "MyDiyPack/cards.cdb").
    let stripPrefix = '';
    if (rawEntries.length > 0 && rawEntries.every(entry => entry.rawName.includes('/'))) {
      const firstRoot = rawEntries[0].rawName.split('/')[0];
      if (
        firstRoot &&
        !RESERVED_TOP_DIRS.has(firstRoot.toLowerCase()) &&
        rawEntries.every(entry => entry.rawName.startsWith(firstRoot + '/'))
      ) {
        stripPrefix = firstRoot + '/';
      }
    }

    const entries: ZipEntryMeta[] = rawEntries.map(entry => ({
      ...entry,
      name: stripPrefix ? entry.rawName.slice(stripPrefix.length) : entry.rawName,
    }));

    return new ZipArchive(bytes, entries, resolvedLimits);
  }

  find(path: string): ZipEntryMeta | undefined {
    return this.byName.get(path.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase());
  }

  async readBytes(entry: ZipEntryMeta): Promise<Uint8Array> {
    if ((entry.flags & 1) !== 0) {
      throw new Error(`不支持加密压缩包条目：${entry.name}`);
    }
    if (entry.uncompressedSize > this.limits.maxEntryBytes) {
      throw new Error(`文件 ${entry.name} 体积超过上限`);
    }
    const loc = entry.localHeaderOffset;
    if (loc + 30 > this.bytes.byteLength || this.view.getUint32(loc, true) !== SIG_LOC) {
      throw new Error(`压缩包条目头损坏：${entry.name}`);
    }
    const localNameLen = this.view.getUint16(loc + 26, true);
    const localExtraLen = this.view.getUint16(loc + 28, true);
    const dataStart = loc + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + entry.compressedSize;
    if (dataEnd > this.bytes.byteLength) {
      throw new Error(`压缩包条目数据截断：${entry.name}`);
    }

    const compressed = this.bytes.subarray(dataStart, dataEnd);
    const remainingBudget = Math.min(
      this.limits.maxEntryBytes,
      this.limits.maxTotalUncompressedBytes - this.totalExtracted,
    );
    if (remainingBudget < 0) {
      throw new Error('压缩包总解压体积超过安全上限');
    }

    let output: Uint8Array;
    if (entry.method === 0) {
      if (compressed.byteLength > remainingBudget) {
        throw new Error(`文件 ${entry.name} 体积超过解压上限`);
      }
      output = compressed.slice();
    } else if (entry.method === 8) {
      output = await inflateRawBounded(compressed, remainingBudget);
    } else {
      throw new Error(`压缩包条目 ${entry.name} 使用了不支持的压缩算法 (${entry.method})，请使用标准 ZIP (Store/Deflate) 打包`);
    }

    this.totalExtracted += output.byteLength;
    if (crc32(output) !== entry.crc32) {
      throw new Error(`压缩包条目 CRC32 校验失败（文件可能损坏）：${entry.name}`);
    }
    return output;
  }

  async readText(entry: ZipEntryMeta): Promise<string> {
    const bytes = await this.readBytes(entry);
    // Strip UTF-8 BOM if present.
    return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  }
}
