/**
 * Parses YGOPro / MDPro3 / KoishiPro / YGOMobile .ypk / .zip (and standalone .cdb) DIY packages.
 * Extracts cards (*.cdb), effect/helper scripts (script/*.lua), artwork (art/* or pics/*),
 * and strings.conf metadata (!setname, !counter, !system), with compatibility diagnostics.
 */

import { parseSqliteCdb, type CdbCardRow } from './SqliteCdbReader';
import { ZipArchive, type ZipEntryMeta } from './ZipReader';

export type DiyArtMode = 'art' | 'full';

export interface ParsedDiyArt {
  readonly code: number;
  readonly bytes: Uint8Array;
  readonly mime: string;
  readonly mode: DiyArtMode;
  readonly sourcePath: string;
  readonly width?: number;
  readonly height?: number;
}

export interface DiySetNameEntry {
  readonly code: number;
  readonly name: string;
}

export interface ParsedDiyPack {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly sha256: string;
  readonly cards: readonly CdbCardRow[];
  readonly scripts: Readonly<Record<string, string>>;
  readonly art: readonly ParsedDiyArt[];
  readonly setNames: readonly DiySetNameEntry[];
  readonly counters: Readonly<Record<number, string>>;
  readonly systemStrings: Readonly<Record<number, string>>;
  readonly warnings: readonly string[];
}

const IMAGE_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const CORE_PROTECTED_SCRIPTS = new Set([
  'script/constant.lua',
  'script/utility.lua',
  'script/procedure.lua',
]);

// Effect card types that normally require an own script unless aliased.
const SCRIPTED_CARD_MASK = 2 | 4 | 0x20 | 0x40 | 0x2000 | 0x800000 | 0x1000000 | 0x4000000;

const EDOPRO_SCRIPT_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\bGetID\s*\(/, label: 'GetID()' },
  { re: /\bDuel\.LoadScript\s*\(/, label: 'Duel.LoadScript()' },
  { re: /\bCard\.LoadScript\s*\(/, label: 'Card.LoadScript()' },
  { re: /\b(?:Auxiliary|aux)\.AddLinkProcedure\b/, label: 'EDOPro Link helper' },
  { re: /\b(?:Synchro|Xyz|Fusion|Link|Ritual|Pendulum)\.AddProcedure\b/, label: 'EDOPro Proc namespace' },
];

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

/** Pure binary header inspection for PNG, JPEG, and WebP dimensions (zero DOM dependency). */
export function probeImageDimensions(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.byteLength < 12) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height at offsets 16 and 20
  if (
    bytes.byteLength >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { width, height };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.byteLength >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    if (chunk === 'VP8X' && bytes.byteLength >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    } else if (chunk === 'VP8 ' && bytes.byteLength >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunk === 'VP8L' && bytes.byteLength >= 25 && bytes[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >>> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // JPEG: FF D8 ... SOF0..SOF3 / SOF5..SOF7 / SOF9..SOF11 / SOF13..SOF15
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let pos = 2;
    while (pos + 4 < bytes.byteLength) {
      if (bytes[pos] !== 0xff) {
        pos++;
        continue;
      }
      while (pos < bytes.byteLength && bytes[pos] === 0xff) pos++;
      if (pos >= bytes.byteLength) break;
      const marker = bytes[pos++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (pos + 2 > bytes.byteLength) break;
      const segLen = view.getUint16(pos, false);
      if (segLen < 2 || pos + segLen > bytes.byteLength) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && pos + 7 <= bytes.byteLength) {
        const height = view.getUint16(pos + 3, false);
        const width = view.getUint16(pos + 5, false);
        if (width > 0 && height > 0) return { width, height };
      }
      pos += segLen;
    }
  }
  return undefined;
}

/**
 * Determine whether an image from a YPK should be rendered as a full pre-framed card ('full')
 * or cropped/framed artwork ('art').
 * - Entries inside art/ or Picture/Art/ are always pure artwork ('art').
 * - Entries inside pics/ with standard Yu-Gi-Oh card aspect ratio (59:86 ≈ 0.686, tolerance 0.55..0.78)
 *   are treated as complete framed cards ('full') so custom frames & text don't double-render.
 * - Square or wide artwork dropped into pics/ falls back to 'art' and gets MDPro3 framing.
 */
export function inferDiyArtMode(
  sourceKind: 'art' | 'pics',
  dimensions?: { width: number; height: number },
): DiyArtMode {
  if (sourceKind === 'art') return 'art';
  if (!dimensions || dimensions.height <= 0) return 'full';
  const ratio = dimensions.width / dimensions.height;
  return ratio >= 0.55 && ratio <= 0.78 ? 'full' : 'art';
}

export function parseStringsConf(text: string): {
  setNames: DiySetNameEntry[];
  counters: Record<number, string>;
  systemStrings: Record<number, string>;
} {
  const setNames: DiySetNameEntry[] = [];
  const seenSetCodes = new Set<number>();
  const counters: Record<number, string> = {};
  const systemStrings: Record<number, string> = {};

  for (const rawLine of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('!')) continue;
    const match = /^!(\S+)\s+(\S+)\s+([\s\S]+)$/.exec(line);
    if (!match) continue;
    const region = match[1].toLowerCase();
    const rawCode = match[2];
    const value = match[3].trim();
    if (!value) continue;
    const parsed = /^0x[\da-f]+$/i.test(rawCode) ? parseInt(rawCode, 16) : Number(rawCode);
    if (!Number.isSafeInteger(parsed) || parsed < 0) continue;

    if (region === 'setname') {
      if (!seenSetCodes.has(parsed)) {
        seenSetCodes.add(parsed);
        setNames.push({ code: parsed, name: value });
      }
    } else if (region === 'counter') {
      counters[parsed] = value;
    } else if (region === 'system') {
      systemStrings[parsed] = value;
    }
  }
  return { setNames, counters, systemStrings };
}

function classifyScriptEntry(name: string): string | null {
  const lower = name.toLowerCase();
  if (!lower.endsWith('.lua')) return null;
  // Standard: script/c12345.lua or expansions/script/c12345.lua
  const match = /(?:^|\/)script\/(.+\.lua)$/i.exec(name);
  if (match) return `script/${match[1]}`;
  // Fallback: top-level c12345.lua inside simple DIY archives
  if (/^c\d+\.lua$/i.test(name)) return `script/${name}`;
  return null;
}

function classifyImageEntry(name: string): { code: number; kind: 'art' | 'pics'; priority: number; mime: string } | null {
  const extMatch = /(\.[a-z0-9]+)$/i.exec(name);
  if (!extMatch) return null;
  const mime = IMAGE_MIME[extMatch[1].toLowerCase()];
  if (!mime) return null;

  const lower = name.toLowerCase();
  if (/(?:^|\/)(?:thumbnail|thumbnails|field|closeup|video)\//i.test(lower)) return null;

  // Priority: higher wins when multiple images exist for the same card ID.
  // Dedicated MDPro3 art/ beats generic pics/ so cards get crisp native HD frames when pure art is supplied.
  const artMatch = /(?:^|\/)(?:picture\/art2?|art2?|pics\/art)\/(\d+)\.[a-z0-9]+$/i.exec(name);
  if (artMatch) {
    const code = Number(artMatch[1]);
    if (code > 0 && code <= 0x7fffffff) {
      const priority = /art2\//i.test(lower) ? 4 : 3;
      return { code, kind: 'art', priority, mime };
    }
  }
  const picsMatch = /(?:^|\/)pics\/(\d+)\.[a-z0-9]+$/i.exec(name);
  if (picsMatch) {
    const code = Number(picsMatch[1]);
    if (code > 0 && code <= 0x7fffffff) {
      return { code, kind: 'pics', priority: 2, mime };
    }
  }
  // Bare "<id>.jpg/png/webp" at archive root
  const rootMatch = /^(\d+)\.[a-z0-9]+$/i.exec(name);
  if (rootMatch) {
    const code = Number(rootMatch[1]);
    if (code > 0 && code <= 0x7fffffff) {
      return { code, kind: 'pics', priority: 1, mime };
    }
  }
  return null;
}

function isSqliteBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 16) return false;
  return new TextDecoder('ascii').decode(bytes.subarray(0, 16)) === 'SQLite format 3\0';
}

function defaultPackName(fileName: string): string {
  const clean = fileName.replace(/^.*[\\/]/, '').replace(/\.(?:ypk|zip|cdb)$/i, '').trim();
  return (clean || 'DIY 扩展卡包').slice(0, 80);
}

export async function parseDiyPackage(
  input: Uint8Array | ArrayBuffer,
  fileName: string,
): Promise<ParsedDiyPack> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0) throw new Error('导入的文件为空');
  const sha256 = await sha256Hex(bytes);
  const name = defaultPackName(fileName);
  const warnings: string[] = [];

  // Standalone .cdb import support
  if (isSqliteBytes(bytes)) {
    const parsed = parseSqliteCdb(bytes);
    warnings.push(...parsed.warnings);
    if (parsed.cards.length === 0) throw new Error('该 .cdb 数据库中没有读取到有效卡片');
    warnings.push('单独导入的 .cdb 不含 Lua 脚本与卡图：通常怪兽可直接使用，效果卡需通过完整 .ypk 卡包提供脚本。');
    return {
      id: `diy-${sha256.slice(0, 16)}`,
      name,
      fileName,
      sha256,
      cards: parsed.cards,
      scripts: {},
      art: [],
      setNames: [],
      counters: {},
      systemStrings: {},
      warnings,
    };
  }

  const archive = ZipArchive.open(bytes);
  const sortedEntries = [...archive.entries].sort((a, b) => a.name.localeCompare(b.name));

  // 1. Parse all *.cdb files
  const cdbEntries = sortedEntries.filter(e => e.name.toLowerCase().endsWith('.cdb'));
  if (cdbEntries.length === 0) {
    throw new Error('卡包内未找到任何 .cdb 卡片数据库文件');
  }
  const cardById = new Map<number, CdbCardRow>();
  for (const entry of cdbEntries) {
    try {
      const cdbBytes = await archive.readBytes(entry);
      const parsed = parseSqliteCdb(cdbBytes);
      for (const card of parsed.cards) cardById.set(card.id, card);
      for (const w of parsed.warnings) warnings.push(`${entry.name}: ${w}`);
    } catch (error) {
      throw new Error(`读取数据库 ${entry.name} 失败：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const cards = [...cardById.values()].sort((a, b) => a.id - b.id);
  if (cards.length === 0) {
    throw new Error('卡包中的 .cdb 未包含任何有效卡片记录');
  }

  // 2. Parse all Lua scripts
  const scripts: Record<string, string> = {};
  const edoproHints = new Set<string>();
  const edoproScriptIds: string[] = [];
  for (const entry of sortedEntries) {
    const scriptPath = classifyScriptEntry(entry.name);
    if (!scriptPath) continue;
    const normalizedLower = scriptPath.toLowerCase();
    if (CORE_PROTECTED_SCRIPTS.has(normalizedLower)) {
      warnings.push(`已跳过核心系统脚本 ${scriptPath}（避免破坏引擎基础规则）。`);
      continue;
    }
    const source = await archive.readText(entry);
    scripts[scriptPath] = source;
    for (const { re, label } of EDOPRO_SCRIPT_PATTERNS) {
      if (re.test(source)) {
        edoproHints.add(label);
        if (edoproScriptIds.length < 5) edoproScriptIds.push(scriptPath);
        break;
      }
    }
  }

  if (edoproHints.size > 0) {
    warnings.push(
      `检测到 ${edoproScriptIds.join('、')} 等脚本使用了 EDOPro 专属语法（${[...edoproHints].join(' / ')}）；本扩展基于 YGOPro / MDPro3 内核，对局发动这些卡时可能触发 Lua 脚本错误。`,
    );
  }

  // Check missing scripts for scripted cards
  const scriptLowerSet = new Set(Object.keys(scripts).map(k => k.toLowerCase()));
  const missingScriptIds: number[] = [];
  for (const card of cards) {
    const needsScript = (card.type & SCRIPTED_CARD_MASK) !== 0 && (card.type & 0x4000) === 0;
    if (!needsScript) continue;
    const own = `script/c${card.id}.lua`;
    const aliased = card.alias ? `script/c${card.alias}.lua` : '';
    if (!scriptLowerSet.has(own) && (!aliased || !scriptLowerSet.has(aliased))) {
      // Only warn if card has no alias (aliased cards might intentionally reuse a base DB script)
      if (!card.alias) missingScriptIds.push(card.id);
    }
  }
  if (missingScriptIds.length > 0) {
    const preview = missingScriptIds.slice(0, 5).join(', ');
    warnings.push(
      `有 ${missingScriptIds.length} 张效果/魔陷卡在包内缺少对应的 script/c<卡密>.lua（如 ${preview}${missingScriptIds.length > 5 ? ' 等' : ''}），若非复用基础卡脚本，对局中可能无效果。`,
    );
  }

  // 3. Parse optional strings.conf / *.conf (excluding lflist)
  const setNames: DiySetNameEntry[] = [];
  const seenSetCodes = new Set<number>();
  const counters: Record<number, string> = {};
  const systemStrings: Record<number, string> = {};
  for (const entry of sortedEntries) {
    const lower = entry.name.toLowerCase();
    if (!lower.endsWith('.conf') || lower.includes('lflist')) continue;
    try {
      const confText = await archive.readText(entry);
      const parsed = parseStringsConf(confText);
      for (const item of parsed.setNames) {
        if (!seenSetCodes.has(item.code)) {
          seenSetCodes.add(item.code);
          setNames.push(item);
        }
      }
      Object.assign(counters, parsed.counters);
      Object.assign(systemStrings, parsed.systemStrings);
    } catch {
      warnings.push(`跳过无法读取的配置文件：${entry.name}`);
    }
  }

  // 4. Extract card artwork (keep best candidate per card ID present in this pack)
  const selectedImages = new Map<
    number,
    { entry: ZipEntryMeta; kind: 'art' | 'pics'; priority: number; mime: string }
  >();
  for (const entry of sortedEntries) {
    const classified = classifyImageEntry(entry.name);
    if (!classified) continue;
    // Keep images belonging to cards defined in this pack (or alt-art if needed, cap unrelated junk)
    if (!cardById.has(classified.code)) continue;
    const prev = selectedImages.get(classified.code);
    if (!prev || classified.priority > prev.priority) {
      selectedImages.set(classified.code, {
        entry,
        kind: classified.kind,
        priority: classified.priority,
        mime: classified.mime,
      });
    }
  }

  const art: ParsedDiyArt[] = [];
  for (const [code, meta] of selectedImages) {
    try {
      const imgBytes = await archive.readBytes(meta.entry);
      const dimensions = probeImageDimensions(imgBytes);
      const mode = inferDiyArtMode(meta.kind, dimensions);
      art.push({
        code,
        bytes: imgBytes,
        mime: meta.mime,
        mode,
        sourcePath: meta.entry.name,
        width: dimensions?.width,
        height: dimensions?.height,
      });
    } catch {
      warnings.push(`卡图读取失败，已跳过：${meta.entry.name}`);
    }
  }

  return {
    id: `diy-${sha256.slice(0, 16)}`,
    name,
    fileName,
    sha256,
    cards,
    scripts,
    art,
    setNames,
    counters,
    systemStrings,
    warnings,
  };
}
