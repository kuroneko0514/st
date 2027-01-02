/**
 * Browser-side IndexedDB store & live reactive overlay for player-imported DIY (.ypk/.zip/.cdb) card packs.
 * Coordinates card catalog merging, ObjectURL lifecycle for artwork, custom strings/setnames/counters,
 * cross-tab sync, and serializable worker payloads.
 */

import type { Card } from '../deck/DeckEditorModel';
import type { CdbCardRow } from './SqliteCdbReader';
import {
  parseDiyPackage,
  type DiyArtMode,
  type DiySetNameEntry,
  type ParsedDiyArt,
  type ParsedDiyPack,
} from './YpkParser';
import type { DiyWorkerCard, DiyWorkerPool } from './DiyPool';
import { builtinDiyArtUrl, getBuiltinDiyPacks } from './BuiltinDiyPacks';

export interface DiyPackRecord {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly sha256: string;
  readonly builtin?: boolean;
  readonly enabled: boolean;
  readonly importedAt: number;
  readonly cards: readonly CdbCardRow[];
  readonly scripts: Readonly<Record<string, string>>;
  readonly setNames: readonly DiySetNameEntry[];
  readonly counters: Readonly<Record<number, string>>;
  readonly systemStrings: Readonly<Record<number, string>>;
  readonly artMeta: Readonly<Record<number, { mode: DiyArtMode; mime: string }>>;
  readonly warnings: readonly string[];
}

export interface DiyPackSummary {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly sha256: string;
  readonly builtin?: boolean;
  readonly enabled: boolean;
  readonly importedAt: number;
  readonly cardCount: number;
  readonly scriptCount: number;
  readonly artCount: number;
  readonly setNameCount: number;
  readonly warnings: readonly string[];
}

export interface DiyArtAsset {
  readonly url: string;
  readonly mode: DiyArtMode;
}

interface StoredArtEntry {
  readonly key: string; // `${packId}:${code}`
  readonly packId: string;
  readonly code: number;
  readonly mode: DiyArtMode;
  readonly mime: string;
  readonly bytes: Uint8Array;
}

const DB_NAME = 'mdpro3-st-diy-packs-v1';
const DB_VERSION = 1;
const STORE_PACKS = 'packs';
const STORE_ART = 'art';
const SYNC_CHANNEL = 'mdpro3-st-diy-sync-v1';

// In-memory state (works identically when IndexedDB is unavailable, e.g. in tests or restricted sandboxes)
let includeBuiltinPacks = true;
let loaded = false;
let loadPromise: Promise<void> | undefined;
let packs = new Map<string, DiyPackRecord>();
let memoryArt = new Map<string, StoredArtEntry>(); // fallback & active blob cache
let activeCards: Card[] = [];
let activeCardMap = new Map<number, Card>();
let activeCardIdSet = new Set<number>();
let activeScripts: Record<string, string> = {};
let activeSetNames: DiySetNameEntry[] = [];
let activeCounters: Record<number, string> = {};
let activeSystemStrings: Record<number, string> = {};
let activeDescriptions: Record<number, string> = {};
let activeArtMap = new Map<number, DiyArtAsset>();
let activePoolVersion = '';
let activeWorkerCards: DiyWorkerCard[] = [];
const ownedObjectUrls = new Set<string>();
const listeners = new Set<() => void>();
let syncChannel: BroadcastChannel | undefined;

function emitChange(broadcast = false) {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch (error) {
      console.warn('[DiyCardStore] listener failed', error);
    }
  }
  if (broadcast && syncChannel) {
    try {
      syncChannel.postMessage({ type: 'diy-packs-changed', version: activePoolVersion });
    } catch {
      /* ignore channel errors */
    }
  }
}

function initSyncChannel() {
  if (syncChannel || typeof BroadcastChannel !== 'function' || typeof window === 'undefined') return;
  try {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL);
    syncChannel.onmessage = event => {
      if (event.data?.type === 'diy-packs-changed') {
        void reloadDiyCardsFromStorage();
      }
    };
  } catch {
    /* ignore unavailable BroadcastChannel */
  }
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PACKS)) {
          db.createObjectStore(STORE_PACKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_ART)) {
          const store = db.createObjectStore(STORE_ART, { keyPath: 'key' });
          store.createIndex('byPack', 'packId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 请求失败'));
  });
}

function idbTxDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB 事务中止'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB 事务失败'));
  });
}

function revokeOwnedUrls() {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    ownedObjectUrls.clear();
    return;
  }
  for (const url of ownedObjectUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      /* ignore */
    }
  }
  ownedObjectUrls.clear();
}

function createArtUrl(bytes: Uint8Array, mime: string): string {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob === 'function') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const url = URL.createObjectURL(new Blob([copy.buffer], { type: mime }));
    ownedObjectUrls.add(url);
    return url;
  }
  // Node / headless fallback: data URL
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return `data:${mime};base64,${btoa(binary)}`;
}

async function optimizeImageForStorage(item: ParsedDiyArt): Promise<{ bytes: Uint8Array; mime: string }> {
  if (
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function' ||
    typeof Blob === 'undefined'
  ) {
    return { bytes: item.bytes, mime: item.mime };
  }
  const maxW = item.mode === 'full' ? 724 : 512;
  const maxH = item.mode === 'full' ? 1054 : 512;
  // Already small enough and compact format: skip re-encoding
  if (
    item.bytes.byteLength <= 180 * 1024 &&
    item.width &&
    item.height &&
    item.width <= maxW &&
    item.height <= maxH
  ) {
    return { bytes: item.bytes, mime: item.mime };
  }
  try {
    const copy = new Uint8Array(item.bytes.byteLength);
    copy.set(item.bytes);
    const bitmap = await createImageBitmap(new Blob([copy.buffer], { type: item.mime }));
    try {
      const scale = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { bytes: item.bytes, mime: item.mime };
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, w, h);
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(b => resolve(b), 'image/webp', 0.88),
      );
      if (blob && blob.size > 0 && blob.size < item.bytes.byteLength * 1.15) {
        return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type || 'image/webp' };
      }
    } finally {
      bitmap.close();
    }
  } catch {
    // Keep original bytes if browser decode/re-encode fails
  }
  return { bytes: item.bytes, mime: item.mime };
}

function rebuildActiveSnapshot() {
  revokeOwnedUrls();
  const ordered = [...packs.values()]
    .filter(p => p.enabled)
    .sort((a, b) => a.importedAt - b.importedAt || a.id.localeCompare(b.id));

  const cardMap = new Map<number, Card>();
  const workerCardMap = new Map<number, DiyWorkerCard>();
  const scripts: Record<string, string> = {};
  const setNameMap = new Map<number, string>();
  const counters: Record<number, string> = {};
  const systemStrings: Record<number, string> = {};
  const descriptions: Record<number, string> = {};
  const artMap = new Map<number, DiyArtAsset>();

  for (const pack of ordered) {
    for (const row of pack.cards) {
      const card: Card = {
        id: row.id,
        alias: row.alias,
        name: row.name,
        desc: row.desc,
        type: row.type,
        atk: row.atk,
        def: row.def,
        level: row.level,
        race: row.race,
        attribute: row.attribute,
        ot: row.ot,
        category: row.category,
        setcode: row.setcode,
      };
      cardMap.set(row.id, card);
      workerCardMap.set(row.id, { ...card, strings: [...row.strings] });
      for (let i = 0; i < 16; i++) {
        const text = row.strings[i];
        if (text) descriptions[row.id * 16 + i] = text;
      }
      const artEntry = memoryArt.get(`${pack.id}:${row.id}`);
      if (artEntry) {
        artMap.set(row.id, {
          url: createArtUrl(artEntry.bytes, artEntry.mime),
          mode: artEntry.mode,
        });
      } else if (pack.builtin) {
        const builtinUrl = builtinDiyArtUrl(row.id);
        if (builtinUrl) {
          artMap.set(row.id, {
            url: builtinUrl,
            mode: pack.artMeta[row.id]?.mode ?? 'art',
          });
        }
      }
    }
    for (const [path, source] of Object.entries(pack.scripts)) {
      scripts[path] = source;
    }
    for (const entry of pack.setNames) {
      setNameMap.set(entry.code, entry.name);
    }
    Object.assign(counters, pack.counters);
    Object.assign(systemStrings, pack.systemStrings);
  }

  activeCardMap = cardMap;
  activeCards = [...cardMap.values()];
  activeCardIdSet = new Set(cardMap.keys());
  activeWorkerCards = [...workerCardMap.values()];
  activeScripts = scripts;
  activeSetNames = [...setNameMap.entries()].map(([code, name]) => ({ code, name }));
  activeCounters = counters;
  activeSystemStrings = systemStrings;
  activeDescriptions = descriptions;
  activeArtMap = artMap;
  activePoolVersion = ordered.map(p => `${p.id}:${p.sha256.slice(0, 12)}`).join('|');
}

function ensureBuiltinPacksMerged() {
  if (!includeBuiltinPacks) return;
  for (const builtinPack of getBuiltinDiyPacks()) {
    const existing = packs.get(builtinPack.id);
    packs.set(builtinPack.id, {
      ...builtinPack,
      enabled: existing ? existing.enabled : builtinPack.enabled,
    });
  }
}

async function reloadDiyCardsFromStorage(): Promise<void> {
  const db = await openDb();
  if (!db) {
    loaded = true;
    ensureBuiltinPacksMerged();
    rebuildActiveSnapshot();
    emitChange(false);
    return;
  }
  try {
    const tx = db.transaction([STORE_PACKS, STORE_ART], 'readonly');
    const [storedPacks, storedArt] = await Promise.all([
      idbRequest<DiyPackRecord[]>(tx.objectStore(STORE_PACKS).getAll()),
      idbRequest<StoredArtEntry[]>(tx.objectStore(STORE_ART).getAll()),
    ]);
    await idbTxDone(tx);
    packs = new Map(storedPacks.map(p => [p.id, p]));
    memoryArt = new Map(
      storedArt.map(a => [
        a.key,
        {
          ...a,
          bytes: a.bytes instanceof Uint8Array ? a.bytes : new Uint8Array(a.bytes as unknown as ArrayBuffer),
        },
      ]),
    );
    loaded = true;
    ensureBuiltinPacksMerged();
    rebuildActiveSnapshot();
    emitChange(false);
  } catch (error) {
    console.warn('[DiyCardStore] Failed to hydrate DIY packs from IndexedDB', error);
    loaded = true;
    ensureBuiltinPacksMerged();
    rebuildActiveSnapshot();
    emitChange(false);
  } finally {
    db.close();
  }
}

export function ensureDiyCardsLoaded(): Promise<void> {
  initSyncChannel();
  if (loaded) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = reloadDiyCardsFromStorage().finally(() => {
      loadPromise = undefined;
    });
  }
  return loadPromise;
}

export function subscribeDiyPool(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDiyPacks(): DiyPackSummary[] {
  return [...packs.values()]
    .sort((a, b) => b.importedAt - a.importedAt || a.name.localeCompare(b.name))
    .map(p => ({
      id: p.id,
      name: p.name,
      fileName: p.fileName,
      sha256: p.sha256,
      builtin: p.builtin === true,
      enabled: p.enabled,
      importedAt: p.importedAt,
      cardCount: p.cards.length,
      scriptCount: Object.keys(p.scripts).length,
      artCount: Object.keys(p.artMeta).length,
      setNameCount: p.setNames.length,
      warnings: p.warnings,
    }));
}

export function getActiveDiyCards(): readonly Card[] {
  return activeCards;
}

export function getActiveDiyCard(code: number): Card | undefined {
  return activeCardMap.get(code);
}

export function isDiyCard(code: number): boolean {
  return activeCardIdSet.has(code);
}

export function getActiveDiyCardIdSet(): ReadonlySet<number> {
  return activeCardIdSet;
}

export function getDiyPackCardIds(packId: string): ReadonlySet<number> {
  const pack = packs.get(packId);
  return new Set(pack ? pack.cards.map(c => c.id) : []);
}

export function getActiveDiyCardCount(): number {
  return activeCards.length;
}

export function getActiveDiyPoolVersion(): string {
  return activePoolVersion;
}

/** Merge active DIY cards after base/prerelease cards (base cards keep precedence). */
export function withActiveDiyCards(cards: Card[]): Card[] {
  if (!activeCards.length) return cards;
  const present = new Set(cards.map(card => card.id));
  const additions = activeCards.filter(card => !present.has(card.id));
  return additions.length ? [...cards, ...additions] : cards;
}

export function diyArtAsset(code: number): DiyArtAsset | undefined {
  return activeArtMap.get(code);
}

export function diySetNames(): readonly DiySetNameEntry[] {
  return activeSetNames;
}

export function diyCounterName(type: number): string | undefined {
  return activeCounters[type];
}

export function diyDescription(id: number): string | undefined {
  return id < 10000 ? activeSystemStrings[id] : activeDescriptions[id];
}

export function buildActiveDiyWorkerPool(): DiyWorkerPool | undefined {
  if (!activeWorkerCards.length && Object.keys(activeScripts).length === 0) return undefined;
  return {
    version: activePoolVersion || 'diy-memory',
    cards: activeWorkerCards.map(c => ({ ...c, strings: c.strings ? [...c.strings] : undefined })),
    scripts: { ...activeScripts },
    ...(Object.keys(activeSystemStrings).length ? { systemStrings: { ...activeSystemStrings } } : {}),
  };
}

export async function importDiyPackageBytes(
  input: Uint8Array | ArrayBuffer,
  fileName: string,
  options?: { name?: string },
): Promise<DiyPackSummary> {
  await ensureDiyCardsLoaded();
  const parsed: ParsedDiyPack = await parseDiyPackage(input, fileName);
  const importedAt = Date.now();
  const artEntries: StoredArtEntry[] = [];
  const artMeta: Record<number, { mode: DiyArtMode; mime: string }> = {};

  for (const item of parsed.art) {
    const optimized = await optimizeImageForStorage(item);
    artMeta[item.code] = { mode: item.mode, mime: optimized.mime };
    artEntries.push({
      key: `${parsed.id}:${item.code}`,
      packId: parsed.id,
      code: item.code,
      mode: item.mode,
      mime: optimized.mime,
      bytes: optimized.bytes,
    });
  }

  const record: DiyPackRecord = {
    id: parsed.id,
    name: (options?.name?.trim() || parsed.name).slice(0, 80),
    fileName: parsed.fileName,
    sha256: parsed.sha256,
    enabled: true,
    importedAt,
    cards: parsed.cards,
    scripts: parsed.scripts,
    setNames: parsed.setNames,
    counters: parsed.counters,
    systemStrings: parsed.systemStrings,
    artMeta,
    warnings: parsed.warnings,
  };

  const db = await openDb();
  if (db) {
    try {
      const tx = db.transaction([STORE_PACKS, STORE_ART], 'readwrite');
      const packStore = tx.objectStore(STORE_PACKS);
      const artStore = tx.objectStore(STORE_ART);
      // Remove any previous art entries for the same pack ID before writing updated ones.
      const oldKeys = await idbRequest<IDBValidKey[]>(artStore.index('byPack').getAllKeys(record.id));
      for (const k of oldKeys) artStore.delete(k);
      packStore.put(record);
      for (const entry of artEntries) artStore.put(entry);
      await idbTxDone(tx);
    } finally {
      db.close();
    }
  }

  // Update in-memory mirrors
  for (const key of [...memoryArt.keys()]) {
    if (key.startsWith(`${record.id}:`)) memoryArt.delete(key);
  }
  for (const entry of artEntries) memoryArt.set(entry.key, entry);
  packs.set(record.id, record);
  rebuildActiveSnapshot();
  emitChange(true);
  return getDiyPacks().find(p => p.id === record.id)!;
}

export async function importDiyPackageFile(file: File): Promise<DiyPackSummary> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return importDiyPackageBytes(bytes, file.name);
}

export async function setDiyPackEnabled(packId: string, enabled: boolean): Promise<boolean> {
  await ensureDiyCardsLoaded();
  const existing = packs.get(packId);
  if (!existing) return false;
  if (existing.enabled === enabled) return true;
  const updated: DiyPackRecord = { ...existing, enabled };
  const db = await openDb();
  if (db) {
    try {
      const tx = db.transaction([STORE_PACKS], 'readwrite');
      tx.objectStore(STORE_PACKS).put(updated);
      await idbTxDone(tx);
    } finally {
      db.close();
    }
  }
  packs.set(packId, updated);
  rebuildActiveSnapshot();
  emitChange(true);
  return true;
}

export async function removeDiyPack(packId: string): Promise<boolean> {
  await ensureDiyCardsLoaded();
  const existing = packs.get(packId);
  if (!existing || existing.builtin) return false;
  const db = await openDb();
  if (db) {
    try {
      const tx = db.transaction([STORE_PACKS, STORE_ART], 'readwrite');
      tx.objectStore(STORE_PACKS).delete(packId);
      const artStore = tx.objectStore(STORE_ART);
      const keys = await idbRequest<IDBValidKey[]>(artStore.index('byPack').getAllKeys(packId));
      for (const k of keys) artStore.delete(k);
      await idbTxDone(tx);
    } finally {
      db.close();
    }
  }
  packs.delete(packId);
  for (const key of [...memoryArt.keys()]) {
    if (key.startsWith(`${packId}:`)) memoryArt.delete(key);
  }
  rebuildActiveSnapshot();
  emitChange(true);
  return true;
}

export async function clearAllDiyPacks(): Promise<void> {
  await ensureDiyCardsLoaded();
  const db = await openDb();
  if (db) {
    try {
      const tx = db.transaction([STORE_PACKS, STORE_ART], 'readwrite');
      tx.objectStore(STORE_PACKS).clear();
      tx.objectStore(STORE_ART).clear();
      await idbTxDone(tx);
    } finally {
      db.close();
    }
  }
  packs.clear();
  memoryArt.clear();
  ensureBuiltinPacksMerged();
  rebuildActiveSnapshot();
  emitChange(true);
}

/** Internal test helper to cleanly reset module state without leaving stale ObjectURLs. */
export function _resetDiyCardStoreForTests(options?: { includeBuiltin?: boolean }): void {
  revokeOwnedUrls();
  if (syncChannel) {
    try { syncChannel.close(); } catch { /* ignore */ }
    syncChannel = undefined;
  }
  includeBuiltinPacks = options?.includeBuiltin === true;
  loaded = false;
  loadPromise = undefined;
  packs.clear();
  memoryArt.clear();
  activeCards = [];
  activeCardMap.clear();
  activeCardIdSet.clear();
  activeWorkerCards = [];
  activeScripts = {};
  activeSetNames = [];
  activeCounters = {};
  activeSystemStrings = {};
  activeDescriptions = {};
  activeArtMap.clear();
  activePoolVersion = '';
}
