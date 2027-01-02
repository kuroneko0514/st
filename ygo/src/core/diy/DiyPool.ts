/**
 * Worker-side DIY card pool overlay.
 * Appends player-imported DIY card records (80-byte OCGCore ABI), Lua scripts, and texts
 * on top of the verified base + prerelease card pool without mutating base resources.
 */

import type { Card } from '../deck/DeckEditorModel';

export interface DiyWorkerCard extends Card {
  readonly strings?: readonly string[];
  readonly ruleCode?: number;
}

export interface DiyWorkerPool {
  readonly version: string;
  readonly cards: readonly DiyWorkerCard[];
  readonly scripts: Readonly<Record<string, string>>;
  readonly systemStrings?: Readonly<Record<number, string>>;
  /** When false (default), base cards and base scripts retain precedence and are never overwritten. */
  readonly allowOverrideBase?: boolean;
}

const CORE_PROTECTED_SCRIPTS = new Set([
  'script/constant.lua',
  'script/utility.lua',
  'script/procedure.lua',
]);

const encoder = new TextEncoder();

async function digest(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hash = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

function concatenate(parts: Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  return joined;
}

function normalizeScriptName(raw: string): string | null {
  const cleaned = raw.replace(/\\/g, '/').replace(/^\.?\//, '').trim();
  if (!cleaned || cleaned.includes('..') || !cleaned.toLowerCase().endsWith('.lua')) return null;
  return cleaned;
}

function encodeCardRecord(card: DiyWorkerCard, hasOwnScript: boolean): Uint8Array {
  const record = new Uint8Array(80);
  const view = new DataView(record.buffer);
  // If a DIY card sets an alias (treated as same name by rules) AND ships its own distinct script,
  // place the rules-name in rule_code (offset 76) and leave alias (offset 4) zero so OCGCore loads
  // script/c<id>.lua rather than script/c<alias>.lua.
  const explicitRuleCode = card.ruleCode && card.ruleCode > 0 ? card.ruleCode >>> 0 : 0;
  const id = card.id >>> 0;
  const alias = card.alias >>> 0;
  const type = card.type >>> 0;
  const isAltArt = alias > 0 && alias < id + 20 && id < alias + 20;
  const isRulesName = alias > 0 && alias !== id && (hasOwnScript || id === 5405695 || ((type & 0x4000) === 0 && !isAltArt));
  const useRuleCode = explicitRuleCode || (isRulesName ? alias : 0);

  view.setUint32(0, id, true);
  view.setUint32(4, useRuleCode ? 0 : alias, true);

  let setcode = 0n;
  try {
    const raw = BigInt(card.setcode || '0');
    setcode = raw < 0n ? BigInt.asUintN(64, raw) : BigInt.asUintN(64, raw);
  } catch {
    setcode = 0n;
  }
  const words: number[] = [];
  for (; setcode; setcode >>= 16n) {
    const word = Number(setcode & 0xffffn);
    if (word) words.push(word);
  }
  words.slice(0, 16).forEach((word, i) => view.setUint16(8 + 2 * i, word, true));

  const level = card.level >>> 0;
  const isLink = (type & 0x4000000) !== 0;

  view.setUint32(40, type, true);
  view.setUint32(44, level & 0xff, true);
  view.setUint32(48, card.attribute >>> 0, true);
  view.setUint32(52, card.race >>> 0, true);
  view.setInt32(56, card.atk | 0, true);
  view.setInt32(60, isLink ? 0 : card.def | 0, true);
  view.setUint32(64, (level >>> 24) & 0xff, true);
  view.setUint32(68, (level >>> 16) & 0xff, true);
  view.setUint32(72, isLink ? card.def >>> 0 : 0, true);
  view.setUint32(76, useRuleCode, true);
  return record;
}

/** Merge player-imported DIY cards and Lua scripts into the worker core assets. */
export async function withDiyPool(assets: any, diyPool?: DiyWorkerPool | null) {
  if (!diyPool) return assets;
  const rawCards = Array.isArray(diyPool.cards) ? diyPool.cards : [];
  const rawScripts = diyPool.scripts && typeof diyPool.scripts === 'object' ? diyPool.scripts : {};
  if (rawCards.length === 0 && Object.keys(rawScripts).length === 0) return assets;
  if (assets.data.manifest.diy?.version === diyPool.version) return assets;

  const allowOverride = diyPool.allowOverrideBase === true;
  const baseCards = new Uint8Array(assets.data.cards);
  if (baseCards.length % 80) throw new Error('基础卡库记录长度不正确');

  const records: Uint8Array[] = [baseCards];
  const scripts: Uint8Array[] = [assets.data.scripts];
  const scriptIndex: Record<string, [number, number, string]> = { ...assets.data.manifest.scripts };
  const indices = new Map<number, number>(assets.data.indices);
  const texts = {
    ...assets.texts,
    system: { ...(assets.texts?.system ?? {}), ...(diyPool.systemStrings ?? {}) },
    cards: { ...(assets.texts?.cards ?? {}) },
  };

  // Normalize incoming scripts first so card encoding knows which IDs own custom scripts.
  const incomingScripts = new Map<string, string>();
  for (const [rawName, source] of Object.entries(rawScripts)) {
    if (typeof source !== 'string') continue;
    const normalized = normalizeScriptName(rawName);
    if (!normalized) continue;
    if (CORE_PROTECTED_SCRIPTS.has(normalized.toLowerCase())) continue;
    incomingScripts.set(normalized, source);
  }

  const addedIds: number[] = [];
  const skippedIds: number[] = [];
  const botRows: string[] = [];

  for (const card of rawCards) {
    const id = Number(card.id);
    if (!Number.isInteger(id) || id <= 0 || id > 0x7fffffff) continue;
    const exists = indices.has(id);
    if (exists && !allowOverride) {
      skippedIds.push(id);
      continue;
    }
    const ownScriptName = `script/c${id}.lua`;
    const hasOwnScript = incomingScripts.has(ownScriptName);
    const record = encodeCardRecord(card, hasOwnScript);

    if (exists) {
      const at = indices.get(id)!;
      baseCards.set(record, at);
    } else {
      indices.set(id, baseCards.length + (records.length - 1) * 80);
      records.push(record);
    }
    addedIds.push(id);

    const cardStrings = Array.from({ length: 16 }, (_, i) => String(card.strings?.[i] ?? ''));
    texts.cards[id] = {
      name: String(card.name ?? `DIY 卡片 ${id}`),
      description: String(card.desc ?? ''),
      strings: cardStrings,
    };
    const setcodeToken = /^-?\d+$/.test(String(card.setcode ?? '0')) ? String(card.setcode) : '0';
    botRows.push(
      JSON.stringify([
        id,
        card.ot >>> 0,
        card.alias >>> 0,
        '__SETCODE__',
        card.type >>> 0,
        card.atk | 0,
        card.def | 0,
        card.level >>> 0,
        card.race >>> 0,
        card.attribute >>> 0,
        card.name ?? '',
        card.desc ?? '',
      ]).replace('"__SETCODE__"', setcodeToken),
    );
  }

  let offset = assets.data.scripts.length;
  const addedScripts: string[] = [];
  for (const [name, source] of incomingScripts) {
    if (scriptIndex[name] && !allowOverride) continue;
    const bytes = encoder.encode(source);
    const hash = await digest(bytes);
    scriptIndex[name] = [offset, bytes.length, hash];
    scripts.push(bytes);
    offset += bytes.length;
    addedScripts.push(name);
  }

  const cards = concatenate(records);
  const scriptBytes = concatenate(scripts);
  const manifest = {
    ...assets.data.manifest,
    cardCount: indices.size,
    scripts: scriptIndex,
    scriptsBytes: scriptBytes.length,
    cardsSha256: await digest(cards),
    scriptsSha256: await digest(scriptBytes),
    diy: {
      version: diyPool.version,
      addedCount: addedIds.length,
      skippedCount: skippedIds.length,
      scriptCount: addedScripts.length,
    },
  };

  let cardsJson = assets.cardsJson;
  if (typeof assets.cardsJson === 'string') {
    const baseJson = assets.cardsJson.trim();
    if (!baseJson.startsWith('[') || !baseJson.endsWith(']')) throw new Error('卡库 JSON 格式不正确');
    cardsJson = botRows.length
      ? baseJson.slice(0, -1) + (/^\[\s*\]$/.test(baseJson) ? '' : ',') + botRows.join(',') + ']'
      : assets.cardsJson;
  }

  return {
    ...assets,
    data: { ...assets.data, cards, scripts: scriptBytes, indices, manifest },
    texts,
    ...(cardsJson !== undefined ? { cardsJson } : {}),
  };
}
