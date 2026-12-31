import { scheduleResourceTrim, releaseResourceLeases, openResourceCache, readVerifiedResource, type ResourceFile } from './ResourceIO';

type Catalog = Record<string, [number, string]>;
type State = { active: number; queued: number; loaded: number; hits: number; network: number; retries: number; corrupt: number; storageWarning: string; failures: Record<string, string> };
let roots: { assets: string; runtime: string } | undefined;
let catalogs: { assets: () => Promise<Catalog>; runtime: () => Promise<Catalog> } | undefined;
let assetPacks: Array<{ prefix: string; root: string }> = [];
// Worker progress remains a separate cumulative snapshot. A scene owns its own counters.
export class SceneResourceStats {
  private reads = new Map<string, { path: string; count: number }>();
  private counts = {
    logicalReads: 0, networkAttempts: 0, diskHits: 0, memoryHits: 0, preparedIndexHits: 0,
    bitmapDecodes: 0, ktx2Reads: 0, fallbacks: 0, failures: 0, transcodeFailures: 0,
    objectUrlEvictions: 0, cancelledReads: 0,
  };
  private finished = false;
  constructor(readonly initAttemptId: number) {}
  finish() {
    this.finished = true;
    if (currentAttempt === this) currentAttempt = undefined;
  }
  add(key: keyof SceneResourceStats['counts'], n = 1) { if (!this.finished) this.counts[key] += n; }
  read(file: ResourceFile) {
    if (this.finished) return;
    const hash = file.sha256 ?? file.url;
    const row = this.reads.get(hash) ?? { path: file.url.split(/[?#]/)[0], count: 0 };
    row.count++;
    this.reads.set(hash, row);
    this.add('logicalReads');
  }
  inspect() {
    return { initAttemptId: this.initAttemptId, ...this.counts, uniqueHashes: this.reads.size,
      ktx2Fallbacks: this.counts.fallbacks, ktx2Failures: this.counts.transcodeFailures,
      topRepeatedResources: [...this.reads.values()].filter(row => row.count > 1)
        .sort((a, b) => b.count - a.count).slice(0, 12).map(row => ({ ...row })) };
  }
}
export async function trackSceneStep<T>(controller: AbortController, stage: string, task: Promise<T>): Promise<T> {
  try {
    const value = await task;
    controller.signal.throwIfAborted();
    return value;
  } catch (cause) {
    if (!controller.signal.aborted) {
      const module = stage.replace(/(就绪|加载完成)$/, '');
      controller.abort(new Error(module + ' · ' + (cause instanceof Error ? cause.message : String(cause)), { cause }));
    }
    // Every sibling reports the original module failure, even if its cancellation wins the race.
    throw controller.signal.reason;
  }
}
let attemptSequence = 0;
let currentAttempt: SceneResourceStats | undefined;
const attempts = new WeakMap<AbortSignal, SceneResourceStats>();
export function beginSceneAttempt(signal: AbortSignal) {
  const stats = new SceneResourceStats(++attemptSequence);
  attempts.set(signal, stats);
  currentAttempt = stats;
  signal.addEventListener('abort', () => { if (currentAttempt === stats) currentAttempt = undefined; }, { once: true });
  return stats;
}
export function resourceStats(signal?: AbortSignal | null) {
  return signal ? attempts.get(signal) ?? currentAttempt : currentAttempt;
}

type SharedRead = {
  controller: AbortController;
  consumers: number;
  result: Promise<{ response: Response; persisted: boolean }>;
};
const pending = new Map<string, SharedRead>(), failures = new Map<string, ResourceFile>();
const MiB = 1024 * 1024;
const flightLimit = 32 * MiB;
let preparedLimit = 64 * MiB, objectLimit = 64 * MiB;
export function setResourceCacheBudget(mib: number) {
  if (!Number.isFinite(mib) || mib < 0) return;
  // Keep verified offline bytes and leased URLs valid. Limit new retention and evict idle URLs.
  preparedLimit = objectLimit = Math.floor(mib * MiB);
  trimResourceObjectURLs();
}
let preparedBytes = 0, flightBytes = 0, objectBytes = 0;
type Prepared = { blob: Blob; owners?: Set<Set<string>> };
const prepared = new Map<string, Prepared>();
function sharePrepared(entry: Prepared, hash: string, added?: Set<string>) {
  if (!added) entry.owners = undefined;
  else if (entry.owners) {
    entry.owners.add(added);
    added.add(hash);
  }
}
export function commitPrepared(added: Set<string>) {
  for (const hash of added) {
    const entry = prepared.get(hash);
    if (entry?.owners?.has(added)) entry.owners = undefined;
  }
  added.clear();
}
export function resourceMemoryUsage() { return { preparedBytes, flightBytes, objectBytes }; }
export function rollbackPrepared(added: Set<string>) {
  for (const hash of added) {
    const entry = prepared.get(hash);
    if (!entry || !entry.owners?.delete(added) || entry.owners.size) continue;
    prepared.delete(hash);
    preparedBytes -= entry.blob.size;
  }
  added.clear();
}
type Waiter = { bytes: number; start(): void };
// HTTP/2 multiplexes small files cleanly at 6 concurrent fetches; large bodies stay bounded by flightLimit (32 MiB).
const defaultFetchConcurrency = 6;
let maxConcurrentFetches = defaultFetchConcurrency;
export function setResourceConcurrency(limit: number) {
  maxConcurrentFetches = Math.max(1, Math.min(8, Math.floor(limit)));
  drain();
}
export function getResourceConcurrency() {
  return maxConcurrentFetches;
}
function drain() {
  while (waiting.length && active < maxConcurrentFetches && flightBytes + waiting[0].bytes <= flightLimit) {
    const next = waiting.shift()!;
    active++;
    flightBytes += next.bytes;
    next.start();
  }
  emit();
}
async function withBudget<T>(file: ResourceFile, signal: AbortSignal, read: () => Promise<T>) {
  signal.throwIfAborted();
  // Large or unknown bodies occupy the whole budget; FIFO avoids starving them.
  const bytes = file.bytes !== undefined && file.bytes >= 0 && file.bytes < flightLimit / 2
    ? Math.max(1, file.bytes) : flightLimit;
  await new Promise<void>((resolve, reject) => {
    const cancel = () => {
      waiting.splice(waiting.indexOf(waiter), 1);
      reject(signal.reason);
      drain();
    };
    const waiter = { bytes, start() { signal.removeEventListener('abort', cancel); resolve(); } };
    signal.addEventListener('abort', cancel, { once: true });
    waiting.push(waiter);
    drain();
  });
  try {
    signal.throwIfAborted();
    return await read();
  } finally { active--; flightBytes -= bytes; drain(); }
}
const listeners = new Set<() => void>(), waiting: Waiter[] = [];
const disposeHooks = new Set<() => void>();
let workerState: ReturnType<typeof resourceProgress> | undefined;
let active = 0, disposed = false;
let runtimeCatalog: Catalog | undefined, lifetime = new AbortController();
const state: State = { active: 0, queued: 0, loaded: 0, hits: 0, network: 0, retries: 0, corrupt: 0, storageWarning: '', failures: {} };
function emit() { state.active = active; state.queued = waiting.length; for (const listener of listeners) listener(); }
function readNotice(event: string, detail?: unknown) {
  if (event === 'hit') state.hits++;
  else if (event === 'network') state.network++;
  else if (event === 'retry') state.retries++;
  else if (event === 'corrupt') state.corrupt++;
  else if (event === 'storage') state.storageWarning = String(detail);
  else return;
  emit();
}
export function resourceProgress(): State {
  return { ...state, active: state.active + (workerState?.active ?? 0), queued: state.queued + (workerState?.queued ?? 0),
    loaded: state.loaded + (workerState?.loaded ?? 0), hits: state.hits + (workerState?.hits ?? 0),
    network: state.network + (workerState?.network ?? 0), retries: state.retries + (workerState?.retries ?? 0),
    corrupt: state.corrupt + (workerState?.corrupt ?? 0), storageWarning: state.storageWarning || workerState?.storageWarning || '',
    failures: { ...workerState?.failures, ...state.failures } };
}
export function setWorkerResourceProgress(value?: State) { workerState = value ? { ...value, failures: { ...value.failures } } : undefined; emit(); }
export function endWorkerResourceProgress() { if (workerState) { workerState.active = 0; workerState.queued = 0; emit(); } }
export function onResourceProgress(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function onResourceLoaderDispose(hook: () => void) { disposeHooks.add(hook); return () => { disposeHooks.delete(hook); }; }
export function registerResourceCatalogs(nextRoots: { assets: string; runtime: string }, next: NonNullable<typeof catalogs>, packs: typeof assetPacks = []) {
  roots = nextRoots; catalogs = next; disposed = false;
  assetPacks = packs.map(pack => ({ ...pack }));
  runtimeCatalog = undefined; lifetime = new AbortController();
  failures.clear(); state.failures = {};
}
export async function warmRuntimeCatalog() { if (catalogs) runtimeCatalog = await catalogs.runtime(); }
export async function resourceCatalog(kind: 'assets' | 'runtime') { return catalogs ? catalogs[kind]() : undefined; }
/** Record already-persisted duel files verified on write without re-reading their bodies on warm start. */
export function recordPreparedCacheHits(urls: readonly string[]) {
  if (!urls.length) return;
  currentAttempt?.add('preparedIndexHits', urls.length);
  state.hits += urls.length;
  state.loaded += urls.length;
  for (const url of urls) {
    failures.delete(url);
    delete state.failures[url];
  }
  emit();
}
/** Keep verified duel bytes usable even if persistent storage is unavailable or evicted. */
export async function prepareResource(file: ResourceFile, signal: AbortSignal, retain = true, options?: { cache?: Cache; added?: Set<string> }) {
  signal = AbortSignal.any([signal, lifetime.signal]);
  signal.throwIfAborted();
  const hash = file.sha256;
  currentAttempt?.read(file);
  const previous = hash && prepared.get(hash);
  if (previous) {
    currentAttempt?.add('memoryHits');
    sharePrepared(previous, hash!, options?.added);
    return;
  }
  const { response, persisted } = await sharedRead(file, signal, options?.cache);
  signal.throwIfAborted();
  if (retain && hash && !persisted && (file.bytes ?? 0) <= preparedLimit - preparedBytes) {
    const blob = await response.clone().blob();
    signal.throwIfAborted();
    const existing = prepared.get(hash);
    if (existing) sharePrepared(existing, hash, options?.added);
    else if (blob.size <= preparedLimit - preparedBytes) {
      prepared.set(hash, { blob, owners: options?.added && new Set([options.added]) });
      preparedBytes += blob.size;
      options?.added?.add(hash);
      emit();
    }
  }
}
export function knownRuntimeFile(url: string): ResourceFile | undefined {
  if (!roots || !url.startsWith(roots.runtime) || !runtimeCatalog) return undefined;
  const entry = runtimeCatalog[decodeURIComponent(url.slice(roots.runtime.length))];
  return entry ? { url, bytes: entry[0], sha256: entry[1] } : undefined;
}
export function managedResourceURL(url: string) {
  if (!roots || /^(blob:|data:)/.test(url)) return false;
  url = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/').href;
  return [...Object.values(roots), ...assetPacks.map(pack => pack.root)].some(root => url.startsWith(root));
}
/** Resolve the logical relative asset path inside catalogs.assets() for a managed asset URL. */
export function managedAssetRelativePath(url: string): string | undefined {
  if (!roots || /^(blob:|data:)/.test(url)) return undefined;
  const resolved = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/').href;
  for (const pack of assetPacks) {
    if (!resolved.startsWith(pack.root)) continue;
    return pack.prefix + decodeURIComponent(resolved.slice(pack.root.length).split(/[?#]/)[0]);
  }
  if (resolved.startsWith(roots.assets)) {
    return decodeURIComponent(resolved.slice(roots.assets.length).split(/[?#]/)[0]);
  }
  return undefined;
}
/** Pure catalog membership lookup (zero network I/O), used for optional variants like .ktx2. */
export async function hasManagedAsset(url: string): Promise<boolean> {
  if (!roots || !catalogs || /^(blob:|data:)/.test(url)) return false;
  const relative = managedAssetRelativePath(url);
  if (!relative) return false;
  return Boolean((await catalogs.assets())[relative]);
}
/**
 * Resolve a cataloged `.ktx2` variant URL for any managed image URL (zero network I/O).
 * Checks the dedicated `ktx2/` asset pack first (immutable delta release), then a sibling `.ktx2`.
 */
export async function resolveManagedKtx2URL(sourceUrl: string): Promise<string | undefined> {
  if (!roots || !catalogs || /^(blob:|data:)/.test(sourceUrl)) return undefined;
  const relative = managedAssetRelativePath(sourceUrl);
  if (!relative) return undefined;
  const ktx2Rel = relative.replace(/\.(?:png|webp|jpe?g)$/i, '.ktx2');
  if (ktx2Rel === relative) return undefined;
  const catalog = await catalogs.assets();
  const packedKey = 'ktx2/' + ktx2Rel;
  if (catalog[packedKey]) {
    const pack = assetPacks.find(p => p.prefix === 'ktx2/');
    return new URL(pack ? ktx2Rel : packedKey, pack ? pack.root : roots.assets).href;
  }
  if (catalog[ktx2Rel]) {
    const siblingPack = assetPacks.find(p => ktx2Rel.startsWith(p.prefix));
    return new URL(siblingPack ? ktx2Rel.slice(siblingPack.prefix.length) : ktx2Rel, siblingPack ? siblingPack.root : roots.assets).href;
  }
  return undefined;
}
export async function resourceFile(url: string): Promise<ResourceFile | undefined> {
  if (!roots || !catalogs) return undefined;
  url = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/').href;
  for (const pack of assetPacks) {
    if (!url.startsWith(pack.root)) continue;
    const relative = pack.prefix+decodeURIComponent(url.slice(pack.root.length).split(/[?#]/)[0]);
    const entry = (await catalogs.assets())[relative];
    if (!entry) throw Error('资源未列入当前版本清单：' + relative);
    return { url, bytes: entry[0], sha256: entry[1] };
  }
  for (const kind of ['assets', 'runtime'] as const) {
    if (!url.startsWith(roots[kind])) continue;
    const relative = decodeURIComponent(url.slice(roots[kind].length).split(/[?#]/)[0]);
    const entry = (await catalogs[kind]())[relative];
    if (!entry) throw Error('资源未列入当前版本清单：' + relative);
    return { url, bytes: entry[0], sha256: entry[1] };
  }
  return undefined;
}
async function limited(file: ResourceFile, signal: AbortSignal, suppliedCache?: Cache, stats = currentAttempt) {
  return withBudget(file, signal, async () => {
    try {
      let persisted = false;
      const cache = suppliedCache ?? await openResourceCache();
      const result = await readVerifiedResource(file, { signal, cache, trustCache: true }, (event, detail) => {
        if (event === 'hit' || event === 'stored') persisted = true;
        if (cache && event === 'stored') scheduleResourceTrim(cache);
        if (event === 'hit') stats?.add('diskHits');
        if (event === 'network') stats?.add('networkAttempts');
        readNotice(event, detail);
      });
      signal.throwIfAborted();
      state.loaded++; failures.delete(file.url); delete state.failures[file.url];
      if (workerState) delete workerState.failures[file.url];
      return { response: result, persisted };
    } catch (error) {
      if (!signal.aborted) { failures.set(file.url, file); state.failures[file.url] = String(error); }
      throw error;
    }
  });
}
async function sharedRead(file: ResourceFile, signal: AbortSignal, cache?: Cache, stats = currentAttempt) {
  signal.throwIfAborted();
  const key = file.sha256 ? 'sha256:' + file.sha256 : 'url:' + file.url;
  let entry = pending.get(key);
  if (!entry) {
    const controller = new AbortController();
    const lifetimeSignal = AbortSignal.any([controller.signal, lifetime.signal]);
    const result = limited(file, lifetimeSignal, cache, stats).finally(() => {
      if (pending.get(key) === entry) pending.delete(key);
    });
    entry = { controller, consumers: 0, result };
    pending.set(key, entry);
  }
  entry.consumers++;
  try {
    return await raceAbort(entry.result, signal);
  } finally {
    if (--entry.consumers === 0 && pending.get(key) === entry) {
      pending.delete(key);
      entry.controller.abort();
    }
  }
}
function raceAbort<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException('资源请求已取消', 'AbortError'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('资源请求已取消', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      error => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}
export async function resourceFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    typeof location !== 'undefined' && /^https?:/.test(location.href) ? location.href : 'http://localhost/').href;
  const request = typeof input === 'string' || input instanceof URL ? undefined : input;
  if ((init?.method ?? request?.method ?? 'GET').toUpperCase() !== 'GET') return fetch(input, init);
  const caller = init?.signal ?? request?.signal;
  const stats = resourceStats(caller);
  const lifetimeSignal = lifetime.signal;
  let file: ResourceFile | undefined;
  try { file = await raceAbort(resourceFile(url), caller); }
  catch (error) {
    stats?.add(caller?.aborted ? 'cancelledReads' : 'failures');
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      failures.set(url, { url }); state.failures[url] = String(error); emit();
    }
    throw error;
  }
  if (!file) return fetch(input, init);
  stats?.read(file);
  try {
    const signal = caller ? AbortSignal.any([caller, lifetimeSignal]) : lifetimeSignal;
    signal.throwIfAborted();
    const ready = prepared.get(file.sha256!);
    if (ready) { stats?.add('memoryHits'); ready.owners = undefined; state.hits++; state.loaded++; emit(); return new Response(ready.blob); }
    const { response } = await sharedRead(file, signal, undefined, stats);
    signal.throwIfAborted();
    return response.clone();
  } catch (error) {
    stats?.add(caller?.aborted || lifetimeSignal.aborted ? 'cancelledReads' : 'failures');
    throw error;
  }
}
type ObjectEntry = { pending: Promise<string>; refs: number; pinned: boolean; bytes: number; url?: string };
const blobs = new Map<string, ObjectEntry>();
const objectHashes = new Map<string, string>();
/** A reactive image lookup may outlive the underlying ObjectURL. Refresh its LRU position only if still live. */
export function touchResourceObjectURL(url: string): boolean {
  const hash = objectHashes.get(url);
  if (!hash) return false;
  const entry = blobs.get(hash)!;
  blobs.delete(hash);
  blobs.set(hash, entry);
  return true;
}
export function trimResourceObjectURLs(limit = objectLimit) {
  // Pinned styles, playing audio and mounted views can temporarily exceed
  // the soft cap. Only unleased entries are eviction candidates.
  if (objectBytes <= limit) return;
  for (const [hash, entry] of blobs) {
    if (objectBytes <= limit) break;
    if (entry.refs || entry.pinned || !entry.url) continue;
    currentAttempt?.add('objectUrlEvictions');
    blobs.delete(hash);
    objectHashes.delete(entry.url);
    objectBytes -= entry.bytes;
    URL.revokeObjectURL(entry.url);
  }
}
const modules = new Map<string, Promise<string>>();
/** Restore each verified glue module's owning URL when executing it from a local Blob. */
export function resourceModuleURL(url: string) {
  if (!managedResourceURL(url)) return Promise.resolve(url);
  let pending = modules.get(url);
  if (!pending) {
    pending = resourceFetch(url).then(r => r.text()).then(source => {
      const resolved = source.replaceAll('import.meta.url', JSON.stringify(url));
      const object = URL.createObjectURL(new Blob([resolved], { type: 'text/javascript' }));
      if (disposed) { URL.revokeObjectURL(object); throw Error('运行资源已卸载'); }
      return object;
    }).catch(error => { modules.delete(url); throw error; });
    modules.set(url, pending);
  }
  return pending;
}
/** Keep a string URL alive through assignment to img/audio.src. Longer users should acquire a lease. */
export async function resourceObjectURL(url: string, options: { pin?: boolean } = {}) {
  const lease = await acquireResourceObjectURL(url, options.pin);
  if (!options.pin) setTimeout(lease.release, 0);
  return lease.url;
}
export function retainResourceObjectURL(url: string) {
  const hash = objectHashes.get(url);
  const entry = hash && blobs.get(hash);
  if (!entry) return;
  entry.refs++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.refs--;
    trimResourceObjectURLs();
  };
}
export async function acquireResourceObjectURL(url: string, pin = false) {
  if (!managedResourceURL(url)) return { url, release() {} };
  const signal = lifetime.signal;
  const file = await resourceFile(url);
  signal.throwIfAborted();
  const hash = file!.sha256!;
  let entry = blobs.get(hash);
  if (!entry) {
    const pending = resourceFetch(file!.url).then(r => r.blob()).then(blob => {
      signal.throwIfAborted();
      entry!.url = URL.createObjectURL(blob);
      objectHashes.set(entry!.url, hash);
      entry!.bytes = blob.size;
      objectBytes += blob.size;
      trimResourceObjectURLs();
      return entry!.url;
    }).catch(error => {
      if (blobs.get(hash) === entry) blobs.delete(hash);
      throw error;
    });
    entry = { pending, refs: 0, pinned: false, bytes: 0 };
  }
  blobs.delete(hash);
  blobs.set(hash, entry);
  entry.pinned ||= pin;
  if (!pin) entry.refs++;
  const object = await entry.pending;
  signal.throwIfAborted();
  let released = false;
  return { url: object, release() {
    if (released || pin) return;
    released = true;
    entry.refs--;
    trimResourceObjectURLs();
  } };
}
export async function retryResourceFailures() {
  const urls = [...new Set([...failures.keys(), ...Object.keys(workerState?.failures ?? {})])];
  const results = await Promise.allSettled(urls.map(url => resourceFetch(url)));
  return { total: urls.length, failed: results.filter(r => r.status === 'rejected').length };
}
export function disposeResourceLoader() {
  disposed = true;
  currentAttempt = undefined;
  lifetime.abort();
  for (const entry of blobs.values()) if (entry.url) URL.revokeObjectURL(entry.url);
  pending.clear();
  objectBytes = preparedBytes = 0;
  releaseResourceLeases();
  for (const object of modules.values()) void object.then(url => URL.revokeObjectURL(url), () => {});
  modules.clear();
  prepared.clear();
  blobs.clear();
  objectHashes.clear();
  listeners.clear();
  for (const hook of disposeHooks) {
    try { hook(); } catch { /* ignore hook error */ }
  }
}
