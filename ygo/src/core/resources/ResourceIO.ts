export interface ResourceFile { url: string; sha256?: string; bytes?: number }
export interface ResourceReadOptions { persistent?: boolean; attempts?: number; timeoutMs?: number; signal?: AbortSignal; cache?: Cache; trustCache?: boolean }
export type ResourceNotice = (event: string, detail?: unknown) => void;
/** Self-contained so the same verified reader can bootstrap a cached module Worker. */
export async function readVerifiedResource(file: ResourceFile, options: ResourceReadOptions = {}, notice: ResourceNotice = () => {}): Promise<Response> {
  const cacheName = 'mdpro3-resources-v1';
  const key = 'https://mdpro3.invalid/sha256/' + file.sha256;
  const verify = async (response: Response) => {
    const bytes = await response.arrayBuffer();
    if (file.bytes !== undefined && bytes.byteLength !== file.bytes) throw Error('资源长度不符：' + file.url);
    if (file.sha256) {
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
      if (hash !== file.sha256) throw Error('资源哈希不符：' + file.url);
    }
    const headers = new Headers(response.headers); headers.set('x-mdpro3-bytes', String(bytes.byteLength));
    headers.set('x-mdpro3-used', String(Date.now()));
    return new Response(bytes, { headers, status: 200 });
  };
  let cache: Cache | undefined = options.cache;
  if (file.sha256 && options.persistent !== false) {
    try {
      if (!cache && typeof caches !== 'undefined') cache = await caches.open(cacheName);
      const hit = await cache?.match(key);
      if (hit) {
        const refresh = async (result: Response) => {
          // Do not rewrite the whole cached body on every hit. The timestamp
          // persisted with the entry also coalesces touches across workers.
          const last = Number(hit.headers.get('x-mdpro3-used'));
          if (last > 0 && Date.now() - last < 60_000) {
            notice('hit');
            return result;
          }
          const headers = new Headers(result.headers);
          headers.set('x-mdpro3-used', String(Date.now()));
          const refreshed = new Response(result.body, { headers });
          try { await cache!.put(key, refreshed.clone()); }
          catch (error) { notice('storage', String(error)); }
          notice('hit');
          return refreshed;
        };
        const recorded = hit.headers.get('x-mdpro3-bytes');
        if (options.trustCache && recorded !== null && (file.bytes === undefined || Number(recorded) === file.bytes)) {
          return refresh(hit);
        }
        try { return refresh(await verify(hit)); }
        catch { notice('corrupt'); await cache?.delete(key); }
      }
    } catch (error) { notice('storage', String(error)); cache = undefined; }
  }
  const attempts = options.attempts ?? 3;
  // Allow 20s to connect plus transfer time at 256 KiB/s, bounded at five minutes.
  // Keep this inside the reader: its source also bootstraps module Workers.
  const bytes = Number.isFinite(file.bytes) && file.bytes! > 0 ? file.bytes! : 0;
  const timeoutMs = options.timeoutMs ?? Math.min(300000, 20000 + Math.ceil(bytes / 262144 * 1000));
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (options.signal?.aborted) throw new DOMException('资源请求已取消', 'AbortError');
    const controller = new AbortController();
    const cancel = () => controller.abort(); options.signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => controller.abort(new DOMException(
      `资源下载超时（${timeoutMs / 1000} 秒）：${file.url}`, 'TimeoutError')), timeoutMs);
    let retryable = true;
    try {
      notice('network', { attempt });
      // Local extension files may require the host's Basic Auth; external assets stay credential-free.
      const response = await fetch(file.url, {
        signal: controller.signal, credentials: 'same-origin', mode: 'cors', cache: 'default', referrerPolicy: 'no-referrer',
      });
      if (!response.ok) {
        retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        throw Error(`资源加载失败 (${response.status})：${file.url}`);
      }
      options.signal?.throwIfAborted();
      const result = await verify(response);
      options.signal?.throwIfAborted();
      if (cache) {
        try { await cache.put(key, result.clone()); notice('stored'); }
        catch (error) { notice('storage', String(error)); } // Verified bytes remain usable after quota/private-mode errors.
      }
      notice('loaded'); return result;
    } catch (error) {
      last = error;
      if (options.signal?.aborted || !retryable || attempt + 1 === attempts) break;
      notice('retry', { attempt: attempt + 1, error: String(error) });
      await new Promise<void>((resolve, reject) => {
        const abort = () => { clearTimeout(wait); reject(new DOMException('资源请求已取消', 'AbortError')); };
        const wait = setTimeout(() => { options.signal?.removeEventListener('abort', abort); resolve(); }, 150 * 2 ** attempt);
        options.signal?.addEventListener('abort', abort, { once: true });
      });
    } finally { clearTimeout(timer); options.signal?.removeEventListener('abort', cancel); }
  }
  throw last instanceof Error ? last : Error(String(last));
}

const RESOURCE_CACHE_NAME = 'mdpro3-resources-v1';
const RESOURCE_CACHE_KEY_PREFIX = 'https://mdpro3.invalid/sha256/';
const openedResourceCaches = new WeakMap<CacheStorage, Promise<Cache | undefined>>();
let storagePersistRequested = false;

/** Reuse a single Cache handle per CacheStorage instance to avoid repeated caches.open() overhead. */
export function openResourceCache(): Promise<Cache | undefined> {
  try {
    const storage = globalThis.caches;
    if (!storage) return Promise.resolve(undefined);
    if (!storagePersistRequested && typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
      storagePersistRequested = true;
      void navigator.storage.persist().catch(() => {});
    }
    let pending = openedResourceCaches.get(storage);
    if (!pending) {
      pending = storage.open(RESOURCE_CACHE_NAME).catch(() => {
        if (openedResourceCaches.get(storage) === pending) openedResourceCaches.delete(storage);
        return undefined;
      });
      openedResourceCaches.set(storage, pending);
    }
    return pending;
  } catch {
    return Promise.resolve(undefined);
  }
}

/** Read the set of already-persisted SHA-256 keys in one CacheStorage scan for warm-start preload. */
export async function readCachedResourceHashes(cache?: Cache): Promise<Set<string> | undefined> {
  const target = cache ?? await openResourceCache();
  if (!target) return undefined;
  try {
    const keys = await target.keys();
    const hashes = new Set<string>();
    for (const request of keys) {
      const url = typeof request === 'string' ? request : request.url;
      if (url.startsWith(RESOURCE_CACHE_KEY_PREFIX)) hashes.add(url.slice(RESOURCE_CACHE_KEY_PREFIX.length));
    }
    return hashes;
  } catch {
    return undefined;
  }
}

/** Immutable exact pins reuse validated local metadata; other releases never substitute for the pin. */
export async function readResourceMetadata<T>(url: string, pin: string | undefined, validate: (value: unknown) => T): Promise<T> {
  const key = 'https://mdpro3.invalid/manifest/' + encodeURIComponent(url) + '/' + encodeURIComponent(pin ?? 'unpinned');
  let cache: Cache | undefined;
  try { if (pin && typeof caches !== 'undefined') cache = await caches.open('mdpro3-metadata-v1'); } catch { /* Network remains usable. */ }
  const hit = await cache?.match(key).catch(() => undefined);
  if (hit) {
    try { return validate(await hit.json()); }
    catch { await cache?.delete(key).catch(() => false); }
  }
  const response = await readVerifiedResource({ url }, { persistent: false });
  const value = validate(await response.clone().json());
  try { await cache?.put(key, response); } catch { /* Optional offline metadata storage. */ }
  return value;
}

// Each in-flight launch owns its pins until the session is published or rolled back.
const hashLeases = new Set<Set<string>>();
function isPinned(hash: string) {
  for (const lease of hashLeases) if (lease.has(hash)) return true;
  return false;
}
export function setActiveResourceHashes(hashes: Iterable<string>) {
  const lease = new Set(hashes);
  hashLeases.add(lease);
  return () => { hashLeases.delete(lease); lease.clear(); };
}
export function releaseResourceLeases() {
  for (const lease of hashLeases) lease.clear();
  hashLeases.clear();
}
function idle(delay: number) {
  return new Promise<void>(resolve => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), { timeout: delay || 500 });
    else {
      const timer = setTimeout(resolve, delay);
      if (delay) (timer as unknown as { unref?: () => void }).unref?.();
    }
  });
}
const scheduled = new WeakSet<Cache>();
const dirty = new WeakSet<Cache>();
let trimSuspended = 0;
let pendingTrimCache: Cache | undefined;

/** Pause automatic cache-trim scans during bulk preload so flash I/O is not contested. */
export function suspendResourceTrim(): () => void {
  trimSuspended++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    trimSuspended = Math.max(0, trimSuspended - 1);
    if (trimSuspended === 0 && pendingTrimCache) {
      const target = pendingTrimCache;
      pendingTrimCache = undefined;
      scheduleResourceTrim(target);
    }
  };
}

export function scheduleResourceTrim(cache: Cache) {
  // The host owns the active duel pins. A dedicated worker shares its disk cache,
  // but cannot see those pins and must not run a competing sweep.
  if (typeof self !== 'undefined' && 'importScripts' in self) return;
  if (trimSuspended > 0) {
    pendingTrimCache = cache;
    return;
  }
  dirty.add(cache);
  if (scheduled.has(cache)) return;
  scheduled.add(cache);
  void idle(5000).then(() => {
    dirty.delete(cache);
    return trimResourceCache(undefined, undefined, cache);
  }).catch(error => console.warn('[ResourceIO] 缓存裁剪失败', error))
    .finally(() => {
      scheduled.delete(cache);
      if (dirty.has(cache)) scheduleResourceTrim(cache);
    });
}

export async function trimResourceCache(maxBytes = 512 * 1024 * 1024, maxEntries = 4096, target?: Cache) {
  const cache = target ?? await openResourceCache();
  if (!cache) return;
  const rows: Array<{ key: string; bytes: number; used: number }> = [];
  let operations = 0;
  for (const request of await cache.keys()) {
    const key = typeof request === 'string' ? request : request.url;
    // Only signed resource rows (content-addressed or flat) count toward this budget.
    if (/^https:\/\/mdpro3\.invalid\/(?:manifest|metadata)(?:[/?#]|$)/.test(key)) continue;
    if (!key.startsWith(RESOURCE_CACHE_KEY_PREFIX) && !/^https:\/\/mdpro3\.invalid\/[^/]+$/.test(key)) continue;
    if (++operations % 32 === 0) await idle(0);
    const response = await cache.match(key);
    if (!response?.headers.has('x-mdpro3-bytes')) continue;
    rows.push({ key, bytes: Number(response.headers.get('x-mdpro3-bytes')) || 0,
      used: Number(response.headers.get('x-mdpro3-used')) || 0 });
  }
  rows.sort((a, b) => a.used - b.used);
  let bytes = rows.reduce((sum, row) => sum + row.bytes, 0), count = rows.length;
  for (const row of rows) {
    if (bytes <= maxBytes && count <= maxEntries) break;
    if (++operations % 32 === 0) await idle(0);
    const hash = row.key.slice(RESOURCE_CACHE_KEY_PREFIX.length);
    if (isPinned(hash)) continue;
    const latest = await cache.match(row.key);
    if (!latest || isPinned(hash) || Number(latest.headers.get('x-mdpro3-used')) > row.used) continue;
    if (await cache.delete(row.key)) { bytes -= row.bytes; count--; }
  }
  return { bytes, entries: count };
}
