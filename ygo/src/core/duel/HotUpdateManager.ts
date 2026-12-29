import builtinPresets from './browser/PilotPresets.json' with { type: 'json' };
import {
  readDuelHotUpdateSettings,
  saveDuelHotUpdateSettings,
  type DuelHotUpdateSettings,
} from './DuelPreferences';
import {
  PILOT_CATALOG,
  applyHotPilotCatalog,
  resetHotPilotCatalog,
  type PilotMetadata,
} from './strategy/PilotCatalog';
import {
  DECK_LIBRARY,
  applyHotDeckLibrary,
  resetHotDeckLibrary,
  type OpponentDeckEntry,
} from './browser/OpponentDeckMatcher';

export const HOT_UPDATE_SCHEMA = 'mdpro3-hot-update-1';
export const HOT_UPDATE_CONTRACT_VERSION = 1;
export const HOT_UPDATE_CACHE_NAME = 'mdpro3-hot-updates-v1';
export const HOT_UPDATE_CACHE_KEY_PREFIX = 'https://mdpro3.hot-update.invalid/sha256/';
export const HOT_UPDATE_MANIFEST_STORAGE_KEY = 'mdpro3-duel-hot-update-manifest-v1';

export const DEFAULT_HOT_UPDATE_BASES = [
  'https://assets.kuroneko521.cc.cd/hot-updates/',
  'https://cdn.jsdelivr.net/gh/kuroneko0514/st@hot-updates/',
  'https://raw.githubusercontent.com/kuroneko0514/st/hot-updates/',
] as const;

export interface HotFileRef {
  readonly file: string;
  readonly sha256: string;
  readonly bytes: number;
}

export interface HotChunkMeta {
  readonly sha256: string;
  readonly bytes: number;
}

export interface HotUpdateManifest {
  readonly schema: typeof HOT_UPDATE_SCHEMA;
  readonly contractVersion: number;
  readonly version: string;
  readonly commit?: string;
  readonly builtAt?: string;
  readonly counts?: {
    readonly pilots?: number;
    readonly decks?: number;
    readonly presets?: number;
    readonly chunks?: number;
  };
  readonly worker: HotFileRef;
  readonly chunks: Readonly<Record<string, HotChunkMeta>>;
  readonly data: {
    readonly pilotCatalog: HotFileRef;
    readonly deckLibrary: HotFileRef;
    readonly pilotPresets?: HotFileRef;
  };
}

export interface HotWorkerSpec {
  readonly version: string;
  readonly baseUrls: readonly string[];
  readonly worker: HotFileRef;
  readonly chunks: Readonly<Record<string, HotChunkMeta>>;
}

export interface PilotPresetEntry {
  readonly id: string;
  readonly name: string;
  readonly deck: string;
  readonly ydk: string;
}

export type HotUpdateState = 'idle' | 'checking' | 'updated' | 'cached' | 'builtin' | 'disabled' | 'error';

export interface HotUpdateStatus {
  state: HotUpdateState;
  enabled: boolean;
  version: string;
  sourceLabel: string;
  pilotCount: number;
  deckCount: number;
  checkedAt: number;
  error: string;
}

const SAFE_FILE_RE = /^[a-zA-Z0-9._-]+$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const MAX_HOT_FILE_BYTES = 32 * 1024 * 1024;

function isValidHotFileRef(value: unknown): value is HotFileRef {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.file === 'string' &&
    SAFE_FILE_RE.test(v.file) &&
    typeof v.sha256 === 'string' &&
    SHA256_RE.test(v.sha256) &&
    typeof v.bytes === 'number' &&
    Number.isSafeInteger(v.bytes) &&
    v.bytes > 0 &&
    v.bytes <= MAX_HOT_FILE_BYTES
  );
}

export function validateHotUpdateManifest(raw: unknown): HotUpdateManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (m.schema !== HOT_UPDATE_SCHEMA) return null;
  if (m.contractVersion !== HOT_UPDATE_CONTRACT_VERSION) return null;
  if (typeof m.version !== 'string' || !m.version.trim() || m.version.length > 128) return null;
  if (!isValidHotFileRef(m.worker)) return null;
  if (!m.chunks || typeof m.chunks !== 'object' || Array.isArray(m.chunks)) return null;
  const chunks = m.chunks as Record<string, unknown>;
  for (const [name, meta] of Object.entries(chunks)) {
    if (!SAFE_FILE_RE.test(name) || !meta || typeof meta !== 'object') return null;
    const item = meta as Record<string, unknown>;
    if (
      typeof item.sha256 !== 'string' ||
      !SHA256_RE.test(item.sha256) ||
      typeof item.bytes !== 'number' ||
      !Number.isSafeInteger(item.bytes) ||
      item.bytes <= 0 ||
      item.bytes > MAX_HOT_FILE_BYTES
    ) {
      return null;
    }
  }
  if (!m.data || typeof m.data !== 'object') return null;
  const data = m.data as Record<string, unknown>;
  if (!isValidHotFileRef(data.pilotCatalog)) return null;
  if (!isValidHotFileRef(data.deckLibrary)) return null;
  if (data.pilotPresets !== undefined && !isValidHotFileRef(data.pilotPresets)) return null;
  return raw as HotUpdateManifest;
}

export function normalizeHotUpdateBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    if (typeof location !== 'undefined' && location.protocol === 'https:' && url.protocol === 'http:') return null;
    url.search = '';
    url.hash = '';
    if (url.pathname.endsWith('/manifest.json')) {
      url.pathname = url.pathname.slice(0, -'manifest.json'.length);
    }
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url.href;
  } catch {
    return null;
  }
}

export function describeHotUpdateSource(baseUrl: string): string {
  if (!baseUrl) return '本地缓存';
  if (baseUrl.includes('kuroneko521.cc.cd')) return 'R2 镜像';
  if (baseUrl.includes('jsdelivr.net')) return 'jsDelivr (GitHub)';
  if (baseUrl.includes('githubusercontent.com') || baseUrl.includes('github.io')) return 'GitHub 直连';
  try {
    return new URL(baseUrl).host;
  } catch {
    return '自定义源';
  }
}

export function resolveHotUpdateBases(settings: DuelHotUpdateSettings = readDuelHotUpdateSettings()): string[] {
  const urls: string[] = [];
  const custom = normalizeHotUpdateBaseUrl(settings.customBaseUrl);
  if (custom) urls.push(custom);
  for (const base of DEFAULT_HOT_UPDATE_BASES) {
    if (!urls.includes(base)) urls.push(base);
  }
  return urls;
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function openHotCache(): Promise<Cache | undefined> {
  if (typeof caches === 'undefined') return undefined;
  try {
    return await caches.open(HOT_UPDATE_CACHE_NAME);
  } catch {
    return undefined;
  }
}

async function fetchWithTimeout(url: string, timeoutMs: number, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Hot update request timed out', 'TimeoutError')), timeoutMs);
  try {
    return await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readVerifiedHotBytes(
  fileRef: HotFileRef,
  baseUrls: readonly string[],
  cache: Cache | undefined,
  timeoutMs = 8000,
): Promise<ArrayBuffer> {
  const cacheKey = HOT_UPDATE_CACHE_KEY_PREFIX + fileRef.sha256;
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const bytes = await hit.arrayBuffer();
        if (bytes.byteLength === fileRef.bytes && (await sha256Hex(bytes)) === fileRef.sha256) {
          return bytes;
        }
        await cache.delete(cacheKey);
      }
    } catch {
      /* fall through to network */
    }
  }

  let lastError: unknown = new Error(`Hot update file unavailable: ${fileRef.file}`);
  for (const base of baseUrls) {
    try {
      const response = await fetchWithTimeout(base + fileRef.file, timeoutMs, { cache: 'default' });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status} (${base + fileRef.file})`);
        continue;
      }
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== fileRef.bytes) {
        lastError = new Error(`Size mismatch for ${fileRef.file}: ${bytes.byteLength} !== ${fileRef.bytes}`);
        continue;
      }
      const actualHash = await sha256Hex(bytes);
      if (actualHash !== fileRef.sha256) {
        lastError = new Error(`SHA-256 mismatch for ${fileRef.file}`);
        continue;
      }
      if (cache) {
        try {
          await cache.put(
            cacheKey,
            new Response(bytes, {
              status: 200,
              headers: {
                'content-type': fileRef.file.endsWith('.json') ? 'application/json' : 'text/javascript',
                'x-mdpro3-hot-sha256': fileRef.sha256,
              },
            }),
          );
        } catch {
          /* ignore quota errors */
        }
      }
      return bytes;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function parseStoredManifest(): { manifest: HotUpdateManifest; baseUrls: string[]; sourceLabel: string } | null {
  try {
    const raw = localStorage.getItem(HOT_UPDATE_MANIFEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { manifest?: unknown; baseUrls?: unknown; sourceLabel?: unknown };
    const manifest = validateHotUpdateManifest(parsed?.manifest);
    if (!manifest) return null;
    const baseUrls = Array.isArray(parsed.baseUrls)
      ? parsed.baseUrls.filter((u): u is string => typeof u === 'string' && Boolean(normalizeHotUpdateBaseUrl(u)))
      : [];
    return {
      manifest,
      baseUrls: baseUrls.length ? baseUrls : resolveHotUpdateBases(),
      sourceLabel: typeof parsed.sourceLabel === 'string' && parsed.sourceLabel ? parsed.sourceLabel : '本地缓存',
    };
  } catch {
    return null;
  }
}

function saveStoredManifest(manifest: HotUpdateManifest, baseUrls: readonly string[], sourceLabel: string): void {
  try {
    localStorage.setItem(
      HOT_UPDATE_MANIFEST_STORAGE_KEY,
      JSON.stringify({ manifest, baseUrls: [...baseUrls], sourceLabel }),
    );
  } catch {
    /* ignore storage errors */
  }
}

function isValidPresetList(raw: unknown): raw is PilotPresetEntry[] {
  return (
    Array.isArray(raw) &&
    raw.length > 0 &&
    raw.every(
      item =>
        item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string' &&
        typeof (item as Record<string, unknown>).name === 'string' &&
        typeof (item as Record<string, unknown>).deck === 'string' &&
        typeof (item as Record<string, unknown>).ydk === 'string',
    )
  );
}

const BUILTIN_PRESETS: readonly PilotPresetEntry[] = builtinPresets as unknown as readonly PilotPresetEntry[];
let activePresets: readonly PilotPresetEntry[] = BUILTIN_PRESETS;
let activeManifest: HotUpdateManifest | null = null;
let activeBaseUrls: string[] = [];
const failedWorkerVersions = new Set<string>();
let hydrated = false;
let inflightCheck: Promise<HotUpdateStatus> | null = null;

const statusListeners = new Set<(status: HotUpdateStatus) => void>();
let currentStatus: HotUpdateStatus = {
  state: 'builtin',
  enabled: true,
  version: 'builtin',
  sourceLabel: '内置离线版',
  pilotCount: PILOT_CATALOG.length,
  deckCount: DECK_LIBRARY.length,
  checkedAt: 0,
  error: '',
};

function setStatus(next: Partial<HotUpdateStatus>): HotUpdateStatus {
  currentStatus = {
    ...currentStatus,
    ...next,
    pilotCount: PILOT_CATALOG.length,
    deckCount: DECK_LIBRARY.length,
  };
  for (const listener of statusListeners) {
    try { listener(currentStatus); } catch { /* ignore listener errors */ }
  }
  return currentStatus;
}

export function getHotUpdateStatus(): HotUpdateStatus {
  return { ...currentStatus, pilotCount: PILOT_CATALOG.length, deckCount: DECK_LIBRARY.length };
}

export function onHotUpdateStatus(listener: (status: HotUpdateStatus) => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getActivePilotPresets(): readonly PilotPresetEntry[] {
  return activePresets;
}

export function getActiveHotWorkerSpec(): HotWorkerSpec | null {
  const settings = readDuelHotUpdateSettings();
  if (!settings.enabled || !activeManifest || !activeBaseUrls.length) return null;
  if (failedWorkerVersions.has(activeManifest.version)) return null;
  return {
    version: activeManifest.version,
    baseUrls: [...activeBaseUrls],
    worker: activeManifest.worker,
    chunks: activeManifest.chunks,
  };
}

export function markHotWorkerFailed(version: string): void {
  if (version) failedWorkerVersions.add(version);
}

export function resetHotUpdatesToBuiltin(): void {
  activeManifest = null;
  activeBaseUrls = [];
  activePresets = BUILTIN_PRESETS;
  resetHotPilotCatalog();
  resetHotDeckLibrary();
  const settings = readDuelHotUpdateSettings();
  setStatus({
    state: settings.enabled ? 'builtin' : 'disabled',
    enabled: settings.enabled,
    version: 'builtin',
    sourceLabel: settings.enabled ? '内置离线版' : '已关闭热更新（内置版）',
    error: '',
  });
}

async function applyVerifiedManifestData(
  manifest: HotUpdateManifest,
  baseUrls: readonly string[],
  sourceLabel: string,
  cache: Cache | undefined,
  fromCacheOnly: boolean,
  timeoutMs = 8000,
): Promise<boolean> {
  const readList = fromCacheOnly ? [] : baseUrls;
  const decoder = new TextDecoder();
  const [catalogBytes, deckBytes, presetBytes] = await Promise.all([
    readVerifiedHotBytes(manifest.data.pilotCatalog, readList, cache, timeoutMs),
    readVerifiedHotBytes(manifest.data.deckLibrary, readList, cache, timeoutMs),
    manifest.data.pilotPresets
      ? readVerifiedHotBytes(manifest.data.pilotPresets, readList, cache, timeoutMs)
      : Promise.resolve(null),
  ]);
  const parsedCatalog = JSON.parse(decoder.decode(catalogBytes)) as PilotMetadata[];
  const parsedDecks = JSON.parse(decoder.decode(deckBytes)) as OpponentDeckEntry[];
  const parsedPresets = presetBytes ? JSON.parse(decoder.decode(presetBytes)) : null;
  if (parsedPresets !== null && !isValidPresetList(parsedPresets)) {
    throw new Error('Invalid hot-update pilot presets payload');
  }
  if (!applyHotPilotCatalog(parsedCatalog)) {
    throw new Error('Invalid hot-update pilot catalog payload');
  }
  if (!applyHotDeckLibrary(parsedDecks)) {
    resetHotPilotCatalog();
    throw new Error('Invalid hot-update deck library payload');
  }
  activePresets = parsedPresets ?? BUILTIN_PRESETS;
  activeManifest = manifest;
  activeBaseUrls = [...baseUrls];
  return true;
}

/** Synchronously/fast hydrate the last verified hot-update pack from CacheStorage with zero network wait. */
export async function hydrateCachedHotUpdate(): Promise<HotUpdateStatus> {
  const settings = readDuelHotUpdateSettings();
  if (!settings.enabled) {
    hydrated = true;
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  if (hydrated) return getHotUpdateStatus();
  hydrated = true;
  const stored = parseStoredManifest();
  if (!stored) {
    return setStatus({ state: 'builtin', enabled: true, version: 'builtin', sourceLabel: '内置离线版', error: '' });
  }
  try {
    const cache = await openHotCache();
    await applyVerifiedManifestData(stored.manifest, stored.baseUrls, stored.sourceLabel, cache, true);
    return setStatus({
      state: 'cached',
      enabled: true,
      version: stored.manifest.version,
      sourceLabel: `${stored.sourceLabel}（本地缓存）`,
      error: '',
    });
  } catch {
    return setStatus({ state: 'builtin', enabled: true, version: 'builtin', sourceLabel: '内置离线版', error: '' });
  }
}

/** Fetch the latest hot-update manifest across R2 -> jsDelivr -> GitHub Raw, verify SHA-256, and live-apply. */
export async function checkAndApplyHotUpdate(options?: { force?: boolean; timeoutMs?: number }): Promise<HotUpdateStatus> {
  const settings = readDuelHotUpdateSettings();
  if (!settings.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  if (inflightCheck && !options?.force) return inflightCheck;

  const run = (async (): Promise<HotUpdateStatus> => {
    await hydrateCachedHotUpdate();
    const bases = resolveHotUpdateBases(settings);
    const cache = await openHotCache();
    setStatus({ state: 'checking', enabled: true, error: '' });

    const bust = options?.force ? String(Date.now()) : String(Math.floor(Date.now() / 60_000));
    let fetchedManifest: HotUpdateManifest | null = null;
    let winningBase = '';
    let lastErr = '';

    for (let i = 0; i < bases.length; i++) {
      const base = bases[i];
      const perMirrorTimeout = options?.timeoutMs ?? (i === 0 && base.includes('kuroneko521.cc.cd') ? 3500 : 5500);
      try {
        const resp = await fetchWithTimeout(`${base}manifest.json?t=${bust}`, perMirrorTimeout, { cache: 'no-store' });
        if (!resp.ok) {
          lastErr = `${describeHotUpdateSource(base)}: HTTP ${resp.status}`;
          continue;
        }
        const json = await resp.json();
        const valid = validateHotUpdateManifest(json);
        if (!valid) {
          lastErr = `${describeHotUpdateSource(base)}: 清单版本或格式不兼容`;
          continue;
        }
        fetchedManifest = valid;
        winningBase = base;
        break;
      } catch (error) {
        lastErr = `${describeHotUpdateSource(base)}: ${error instanceof Error ? error.message : String(error)}`;
      }
    }

    if (!fetchedManifest) {
      return setStatus({
        state: activeManifest ? 'cached' : 'error',
        enabled: true,
        checkedAt: Date.now(),
        error: activeManifest ? `检查更新失败（已沿用缓存 ${activeManifest.version}）：${lastErr}` : `无法连接热更新源（已使用内置版）：${lastErr}`,
      });
    }

    // Prioritize the mirror that actually responded cleanly, keeping all others as failover.
    const orderedBases = [winningBase, ...bases.filter(b => b !== winningBase)];
    const sourceLabel = describeHotUpdateSource(winningBase);

    try {
      await applyVerifiedManifestData(fetchedManifest, orderedBases, sourceLabel, cache, false, options?.timeoutMs ?? 10_000);
      saveStoredManifest(fetchedManifest, orderedBases, sourceLabel);
      // Warm duel-worker entry asynchronously so the next duel starts immediately from CacheStorage.
      void readVerifiedHotBytes(fetchedManifest.worker, orderedBases, cache, 20_000).catch(() => {});
      return setStatus({
        state: 'updated',
        enabled: true,
        version: fetchedManifest.version,
        sourceLabel,
        checkedAt: Date.now(),
        error: '',
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return setStatus({
        state: activeManifest ? 'cached' : 'error',
        enabled: true,
        checkedAt: Date.now(),
        error: `热更新包校验失败（已保持安全版本）：${msg}`,
      });
    }
  })();

  inflightCheck = run.finally(() => {
    if (inflightCheck === run) inflightCheck = null;
  });
  return run;
}

/** Called on duel app boot/connect: immediately restores cached pack, then awaits network check up to waitMs without ever blocking offline play. */
export async function ensureHotUpdatesReady(options?: { waitMs?: number }): Promise<HotUpdateStatus> {
  const settings = readDuelHotUpdateSettings();
  if (!settings.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  await hydrateCachedHotUpdate();
  const waitMs = options?.waitMs ?? (activeManifest ? 400 : 1800);
  const checkPromise = checkAndApplyHotUpdate();
  if (waitMs <= 0) return getHotUpdateStatus();
  await Promise.race([
    checkPromise,
    new Promise<void>(resolve => setTimeout(resolve, waitMs)),
  ]);
  return getHotUpdateStatus();
}

export function updateHotUpdateSettings(next: DuelHotUpdateSettings): HotUpdateStatus {
  saveDuelHotUpdateSettings(next);
  if (!next.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  return setStatus({ enabled: true, error: '' });
}

/** Internal test helper to reset module-level hot-update state cleanly. */
export function _resetHotUpdateManagerForTests(): void {
  hydrated = false;
  inflightCheck = null;
  failedWorkerVersions.clear();
  activeManifest = null;
  activeBaseUrls = [];
  activePresets = BUILTIN_PRESETS;
  resetHotPilotCatalog();
  resetHotDeckLibrary();
  currentStatus = {
    state: 'builtin',
    enabled: true,
    version: 'builtin',
    sourceLabel: '内置离线版',
    pilotCount: PILOT_CATALOG.length,
    deckCount: DECK_LIBRARY.length,
    checkedAt: 0,
    error: '',
  };
}
