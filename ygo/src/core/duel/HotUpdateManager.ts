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

declare const __MDPRO3_EXTENSION_BUILT_AT__: string | undefined;

function getBuiltinBuiltAtMs(): number {
  const raw = typeof __MDPRO3_EXTENSION_BUILT_AT__ === 'string' ? __MDPRO3_EXTENSION_BUILT_AT__ : '';
  if (!raw) return Number.NaN;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Return true when a hot-update manifest was built on or before the currently
 * installed extension bundle, meaning the built-in worker/data already includes
 * (or supersedes) that hot-update pack.
 */
export function isHotManifestOlderThanBuiltin(
  manifest: Pick<HotUpdateManifest, 'builtAt'>,
  builtinBuiltAtMs = getBuiltinBuiltAtMs(),
): boolean {
  if (!Number.isFinite(builtinBuiltAtMs) || !manifest.builtAt) return false;
  const manifestMs = Date.parse(manifest.builtAt);
  if (!Number.isFinite(manifestMs)) return false;
  return manifestMs <= builtinBuiltAtMs;
}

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

export function resolveHotUpdateBases(settings: DuelHotUpdateSettings = settingsForSession()): string[] {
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
  try {
    return await globalThis.caches?.open(HOT_UPDATE_CACHE_NAME);
  } catch {
    return undefined;
  }
}

async function fetchWithTimeout<T>(url: string, timeoutMs: number, cache: RequestCache, read: (response: Response) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new DOMException('Hot update request timed out', 'TimeoutError');
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });
  try {
    const body = fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache,
      signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status} (${url})`);
      return read(response);
    });
    return await Promise.race([body, timeout]);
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
      const bytes = await fetchWithTimeout(base + fileRef.file, timeoutMs, 'default', response => response.arrayBuffer());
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
const workerKey = (version: string, bases: readonly string[]) => JSON.stringify([bases[0], version]);
const connections = new Set<symbol>();
type Candidate = { pack: Awaited<ReturnType<typeof prepareManifest>>; bases: string[]; sourceLabel: string };
let candidate: Candidate | undefined;

// Publication is atomic with the mutable deck matcher and pilot name index.
// A late check can verify/download a pack, but cannot publish through a connected selector.
export function freezeHotUpdate() {
  const owner = Symbol();
  connections.add(owner);
  const workerSpec = getActiveHotWorkerSpec();
  return Object.freeze({
    manifestVersion: activeManifest?.version ?? 'builtin',
    workerSpec,
    pilotCatalog: Object.freeze(PILOT_CATALOG.slice()),
    deckPresets: Object.freeze(activePresets.slice()),
    release() { connections.delete(owner); },
  });
}
export function hotWorkerIncompatible(error: unknown) {
  const { code, message, name } = (error ?? {}) as { code?: string; message?: string; name?: string };
  if (name === 'AbortError') return false;
  return code === 'E_PROTOCOL' || (code === 'E_HOT_WORKER' &&
    /SyntaxError|missing hot duel worker message handler|unlisted hot-update chunk|(?:size|sha-?256|hash) mismatch|does not provide an export/i.test(message ?? ''));
}
function publishCandidate() {
  if (connections.size || !candidate) return;
  const { pack, bases, sourceLabel } = candidate;
  candidate = undefined;
  try {
    activatePack(pack, bases);
    saveStoredManifest(pack.manifest, bases, sourceLabel);
    setStatus({ state: 'updated', version: pack.manifest.version, sourceLabel, error: '' });
  } catch (error) { console.warn('[HotUpdate] 候选版本无效，保留现有版本', error); }
}
let configGeneration = 0;
let hydration: Promise<HotUpdateStatus> | undefined;
let sessionSettings: DuelHotUpdateSettings | undefined;

function settingsForSession() {
  return sessionSettings ?? readDuelHotUpdateSettings();
}

function invalidateChecks() {
  configGeneration++;
  candidate = undefined;
  inflightCheck = null;
  hydration = undefined;
}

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
  const settings = settingsForSession();
  if (!settings.enabled || !activeManifest || !activeBaseUrls.length) return null;
  if (failedWorkerVersions.has(workerKey(activeManifest.version, activeBaseUrls))) return null;
  return {
    version: activeManifest.version,
    baseUrls: [...activeBaseUrls],
    worker: activeManifest.worker,
    chunks: activeManifest.chunks,
  };
}

export function markHotWorkerFailed(version: string, bases: readonly string[] = activeBaseUrls): void {
  if (!version) return;
  failedWorkerVersions.add(workerKey(version, bases));
  if (bases[0] === activeBaseUrls[0] && version === activeManifest?.version) resetHotUpdatesToBuiltin();
}

export function resetHotUpdatesToBuiltin(): void {
  invalidateChecks();
  activeManifest = null;
  activeBaseUrls = [];
  activePresets = BUILTIN_PRESETS;
  resetHotDeckLibrary(() => {
    resetHotPilotCatalog();
    return true;
  });
  const settings = settingsForSession();
  setStatus({
    state: settings.enabled ? 'builtin' : 'disabled',
    enabled: settings.enabled,
    version: 'builtin',
    sourceLabel: settings.enabled ? '内置离线版' : '已关闭热更新（内置版）',
    error: '',
  });
}

async function prepareManifest(
  manifest: HotUpdateManifest,
  baseUrls: readonly string[],
  cache: Cache | undefined,
  current: () => boolean,
  timeoutMs = 8000,
) {
  const read = (ref: HotFileRef) => readVerifiedHotBytes(ref, baseUrls, cache, timeoutMs);
  const [catalogBytes, deckBytes, presetBytes] = await Promise.all([
    read(manifest.data.pilotCatalog),
    read(manifest.data.deckLibrary),
    manifest.data.pilotPresets ? read(manifest.data.pilotPresets) : null,
  ]);
  const decoder = new TextDecoder();
  const catalog = JSON.parse(decoder.decode(catalogBytes)) as PilotMetadata[];
  const decks = JSON.parse(decoder.decode(deckBytes)) as OpponentDeckEntry[];
  const presets = presetBytes ? JSON.parse(decoder.decode(presetBytes)) : BUILTIN_PRESETS;
  if (!isValidPresetList(presets)) throw new Error('Invalid hot-update pilot presets payload');
  // PilotCatalog constructs its name index after replacing the live array.
  if (!Array.isArray(catalog) || catalog.some(item => !Array.isArray(item?.aliases) ||
      item.aliases.some((alias: unknown) => typeof alias !== 'string'))) {
    throw new Error('Invalid hot-update pilot aliases');
  }

  // Verify every executable before publication, with bounded concurrency and no retained chunk buffers.
  const files = [manifest.worker, ...Object.entries(manifest.chunks).map(([file, meta]) =>
    ({ file, sha256: meta.sha256, bytes: meta.bytes }))];
  let index = 0;
  await Promise.all(Array.from({ length: Math.min(6, files.length) }, async () => {
    while (current() && index < files.length) await read(files[index++]);
  }));
  return { manifest, catalog, decks, presets };
}

function activatePack(pack: Awaited<ReturnType<typeof prepareManifest>>, bases: readonly string[]) {
  const { manifest, catalog, decks, presets } = pack;
  if (failedWorkerVersions.has(workerKey(manifest.version, bases))) throw Error('Hot worker previously failed');
  const previous = { activeManifest, activeBaseUrls, activePresets };
  if (!applyHotDeckLibrary(decks, () => {
    activeManifest = manifest;
    activeBaseUrls = [...bases];
    activePresets = presets;
    let committed = false;
    try {
      committed = applyHotPilotCatalog(catalog);
      return committed;
    } finally {
      if (!committed) ({ activeManifest, activeBaseUrls, activePresets } = previous);
    }
  })) throw Error('Invalid hot-update deck library or pilot catalog payload');
}

/** Restore the whole pack offline. Concurrent checks must wait for the same hydration. */
export function hydrateCachedHotUpdate(): Promise<HotUpdateStatus> {
  if (!settingsForSession().enabled) {
    resetHotUpdatesToBuiltin();
    return Promise.resolve(getHotUpdateStatus());
  }
  if (activeManifest) return Promise.resolve(getHotUpdateStatus());
  if (hydration) return hydration.then(getHotUpdateStatus);
  return hydration = hydrate(configGeneration);
}

async function hydrate(generation: number): Promise<HotUpdateStatus> {
  const current = () => generation === configGeneration && settingsForSession().enabled;
  const stored = parseStoredManifest();
  if (!stored || !resolveHotUpdateBases().includes(stored.baseUrls[0])) return getHotUpdateStatus();
  if (isHotManifestOlderThanBuiltin(stored.manifest)) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(HOT_UPDATE_MANIFEST_STORAGE_KEY);
    } catch { /* ignore storage errors */ }
    return getHotUpdateStatus();
  }
  try {
    const pack = await prepareManifest(stored.manifest, [], await openHotCache(), current);
    if (!current()) return getHotUpdateStatus();
    if (connections.size) {
      candidate = { pack, bases: stored.baseUrls, sourceLabel: stored.sourceLabel };
      return getHotUpdateStatus();
    }
    activatePack(pack, stored.baseUrls);
    if (!current()) return getHotUpdateStatus();
    return setStatus({
      state: 'cached',
      enabled: true,
      version: stored.manifest.version,
      sourceLabel: `${stored.sourceLabel}（本地缓存）`,
      error: '',
    });
  } catch {
    return getHotUpdateStatus();
  }
}

/** Fetch the latest hot-update manifest across R2 -> jsDelivr -> GitHub Raw, verify SHA-256, and live-apply. */
export async function checkAndApplyHotUpdate(options?: { force?: boolean; timeoutMs?: number }): Promise<HotUpdateStatus> {
  const settings = settingsForSession();
  if (!settings.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  if (inflightCheck && !options?.force) return inflightCheck;

  const generation = configGeneration;
  const current = () => generation === configGeneration && inflightCheck === task && settingsForSession().enabled;
  const run = (async (): Promise<HotUpdateStatus> => {
    await hydrateCachedHotUpdate();
    const bases = resolveHotUpdateBases(settings);
    const cache = await openHotCache();
    if (!current()) return getHotUpdateStatus();
    setStatus({ state: 'checking', enabled: true, error: '' });

    const bust = options?.force ? String(Date.now()) : String(Math.floor(Date.now() / 60_000));
    let fetchedManifest: HotUpdateManifest | null = null;
    let winningBase = '';
    let lastErr = '';

    for (let i = 0; i < bases.length; i++) {
      if (!current()) return getHotUpdateStatus();
      const base = bases[i];
      const perMirrorTimeout = options?.timeoutMs ?? (i === 0 && base.includes('kuroneko521.cc.cd') ? 3500 : 5500);
      try {
        const json = await fetchWithTimeout(`${base}manifest.json?t=${bust}`, perMirrorTimeout, 'no-store', r => r.json());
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

    if (!current()) return getHotUpdateStatus();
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

    if (isHotManifestOlderThanBuiltin(fetchedManifest)) {
      if (activeManifest) {
        activeManifest = null;
        activeBaseUrls = [];
        activePresets = BUILTIN_PRESETS;
        resetHotDeckLibrary(() => {
          resetHotPilotCatalog();
        });
      }
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(HOT_UPDATE_MANIFEST_STORAGE_KEY);
      } catch { /* ignore storage errors */ }
      return setStatus({
        state: 'builtin',
        enabled: true,
        version: 'builtin',
        sourceLabel: `内置版已是最新（已含 ${fetchedManifest.version}）`,
        checkedAt: Date.now(),
        error: '',
      });
    }

    try {
      const pack = await prepareManifest(fetchedManifest, orderedBases, cache, current, options?.timeoutMs ?? 10_000);
      if (!current()) return getHotUpdateStatus();
      if (connections.size) {
        candidate = { pack, bases: orderedBases, sourceLabel };
        return setStatus({ state: activeManifest ? 'cached' : 'builtin', checkedAt: Date.now(),
          sourceLabel: sourceLabel + '（新包下次连接生效）', error: '' });
      }
      activatePack(pack, orderedBases);
      if (!current()) return getHotUpdateStatus();
      saveStoredManifest(fetchedManifest, orderedBases, sourceLabel);
      return setStatus({
        state: 'updated',
        enabled: true,
        version: fetchedManifest.version,
        sourceLabel,
        checkedAt: Date.now(),
        error: '',
      });
    } catch (error) {
      if (!current()) return getHotUpdateStatus();
      const msg = error instanceof Error ? error.message : String(error);
      return setStatus({
        state: activeManifest ? 'cached' : 'error',
        enabled: true,
        checkedAt: Date.now(),
        error: `热更新包校验失败（已保持安全版本）：${msg}`,
      });
    }
  })();

  const task: Promise<HotUpdateStatus> = run.finally(() => {
    if (inflightCheck === task) inflightCheck = null;
  });
  inflightCheck = task;
  return task;
}

/** Called on duel app boot/connect: immediately restores cached pack, then awaits network check up to waitMs without ever blocking offline play. */
export async function ensureHotUpdatesReady(options?: { waitMs?: number }): Promise<HotUpdateStatus> {
  const settings = settingsForSession();
  if (!settings.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  if (!connections.size && activeBaseUrls.length && !resolveHotUpdateBases(settings).includes(activeBaseUrls[0])) {
    // The old custom source is no longer trusted. Retain any verified candidate from the new source.
    const staged = candidate;
    resetHotUpdatesToBuiltin();
    candidate = staged;
  }
  publishCandidate();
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
  sessionSettings = { enabled: next.enabled, customBaseUrl: next.customBaseUrl.trim().slice(0, 512) };
  saveDuelHotUpdateSettings(sessionSettings);
  if (!next.enabled) {
    resetHotUpdatesToBuiltin();
    return getHotUpdateStatus();
  }
  invalidateChecks();
  return setStatus({
    state: activeManifest ? 'cached' : 'builtin',
    enabled: true,
    error: '',
    sourceLabel: activeManifest ? currentStatus.sourceLabel : '内置离线版',
  });
}

/** Internal test helper to reset module-level hot-update state cleanly. */
export function _resetHotUpdateManagerForTests(): void {
  sessionSettings = undefined;
  invalidateChecks();
  connections.clear();
  failedWorkerVersions.clear();
  activeManifest = null;
  activeBaseUrls = [];
  activePresets = BUILTIN_PRESETS;
  resetHotDeckLibrary(() => {
    resetHotPilotCatalog();
    return true;
  });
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
