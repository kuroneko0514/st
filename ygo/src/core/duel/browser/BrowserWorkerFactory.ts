import { knownRuntimeFile } from '../../resources/ResourceLoader';
import { readVerifiedResource } from '../../resources/ResourceIO';
import {
  HOT_UPDATE_CACHE_KEY_PREFIX,
  HOT_UPDATE_CACHE_NAME,
  type HotWorkerSpec,
} from '../HotUpdateManager';

const bootstrapURLs = new WeakMap<Worker, string>();

/** Boot a hot-updated remote duel-worker module with SHA-256 verification, CacheStorage persistence, and lazy verified pilot chunk loading. */
export function createHotBrowserWorker(spec: HotWorkerSpec): Worker {
  const code = `const SPEC = ${JSON.stringify(spec)};
const CACHE_NAME = ${JSON.stringify(HOT_UPDATE_CACHE_NAME)};
const KEY_PREFIX = ${JSON.stringify(HOT_UPDATE_CACHE_KEY_PREFIX)};
let messages = [];
const enqueue = e => messages.push(e);
self.onmessage = enqueue;
let cachePromise;
const openCache = () => {
  if (typeof caches === 'undefined') return Promise.resolve(undefined);
  return cachePromise ??= caches.open(CACHE_NAME).catch(() => undefined);
};
const sha256Hex = async bytes => {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
};
const readHotText = async (fileName, meta) => {
  if (!meta || typeof meta.sha256 !== 'string' || typeof meta.bytes !== 'number') {
    throw Error('Unlisted hot-update chunk: ' + fileName);
  }
  const cache = await openCache();
  const key = KEY_PREFIX + meta.sha256;
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const bytes = await hit.arrayBuffer();
        if (bytes.byteLength === meta.bytes && await sha256Hex(bytes) === meta.sha256) {
          return new TextDecoder().decode(bytes);
        }
        await cache.delete(key);
      }
    } catch {}
  }
  let lastErr = Error('Hot chunk unavailable: ' + fileName);
  for (const base of SPEC.baseUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const resp = await fetch(base + fileName, {
        mode: 'cors', credentials: 'omit', cache: 'default', referrerPolicy: 'no-referrer', signal: controller.signal,
      });
      if (!resp.ok) { lastErr = Error('HTTP ' + resp.status + ': ' + fileName); continue; }
      const bytes = await resp.arrayBuffer();
      if (bytes.byteLength !== meta.bytes) { lastErr = Error('Size mismatch: ' + fileName); continue; }
      if (await sha256Hex(bytes) !== meta.sha256) { lastErr = Error('SHA-256 mismatch: ' + fileName); continue; }
      if (cache) {
        try { await cache.put(key, new Response(bytes, { status: 200, headers: { 'content-type': 'text/javascript' } })); } catch {}
      }
      return new TextDecoder().decode(bytes);
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
};
const rewriteChunkImports = source =>
  source.replace(/\\bimport\\s*\\(\\s*(['"])\\.\\/([a-zA-Z0-9._-]+\\.mjs)\\1\\s*\\)/g, 'self.__mdpro3ImportHotChunk("$2")');
const chunkCache = new Map();
self.__mdpro3ImportHotChunk = fileName => {
  let pending = chunkCache.get(fileName);
  if (!pending) {
    pending = (async () => {
      const meta = SPEC.chunks[fileName];
      const source = rewriteChunkImports(await readHotText(fileName, meta));
      const blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      try { return await import(blobUrl); } finally { URL.revokeObjectURL(blobUrl); }
    })().catch(err => { chunkCache.delete(fileName); throw err; });
    chunkCache.set(fileName, pending);
  }
  return pending;
};
(async () => {
  const workerSource = rewriteChunkImports(await readHotText(SPEC.worker.file, SPEC.worker));
  const entry = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  try { await import(entry); } finally { URL.revokeObjectURL(entry); }
  const handler = self.onmessage;
  if (typeof handler !== 'function' || handler === enqueue) throw Error('Missing hot duel worker message handler');
  for (const event of messages) handler.call(self, event);
  messages = [];
})().catch(error => {
  const fail = event => {
    const r = event.data;
    if (r && r.protocol) {
      self.postMessage({ protocol: r.protocol, requestId: r.requestId, runId: r.runId, context: r.context, revision: 0, ok: false, error: { code: 'E_HOT_WORKER', message: String(error) } });
    }
  };
  self.onmessage = fail;
  for (const event of messages) fail(event);
  messages = [];
});`;
  return bootstrapWorker(code);
}

/** Module Worker entry URLs are same-origin; a local blob module can import a CORS-enabled remote entry. */
export function createBrowserWorker(url: URL): Worker {
  const file = knownRuntimeFile(url.href);
  if (file) {
    if (!file.sha256) throw Error('Missing SHA-256 for duel worker entry');
    const code = `const read=${readVerifiedResource.toString()};
      let messages=[];const enqueue=e=>messages.push(e);self.onmessage=enqueue;
      (async()=>{const response=await read(${JSON.stringify(file)},{trustCache: false});
        const entry=URL.createObjectURL(new Blob([await response.text()],{type:'text/javascript'}));
        try {await import(entry);} finally {URL.revokeObjectURL(entry);}
        const handler=self.onmessage;
        if(typeof handler!=='function'||handler===enqueue)throw Error('Missing duel worker message handler');
        for(const event of messages)handler.call(self,event);messages=[];
      })().catch(error=>{const fail=event=>{const r=event.data;self.postMessage({protocol:r.protocol,requestId:r.requestId,runId:r.runId,context:r.context,revision:0,ok:false,error:{code:'E_RESOURCES',message:String(error)}});};
        self.onmessage=fail;for(const event of messages)fail(event);messages=[];});`;
    return bootstrapWorker(code);
  }
  if (url.origin === location.origin) return new Worker(url, { type: 'module', name: 'MDPro3 duel' });
  return bootstrapWorker(`import ${JSON.stringify(url.href)};`);
}

function bootstrapWorker(code: string) {
  const bootstrap = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    const worker = new Worker(bootstrap, { type: 'module', name: 'MDPro3 duel' });
    bootstrapURLs.set(worker, bootstrap);
    worker.addEventListener?.('error', releaseOnError);
    worker.addEventListener?.('messageerror', releaseOnError);
    return worker;
  } catch (error) {
    URL.revokeObjectURL(bootstrap);
    throw error;
  }
}

function releaseOnError(this: Worker) {
  releaseBrowserWorker(this);
}

export function releaseBrowserWorker(worker: Worker) {
  const url = bootstrapURLs.get(worker);
  if (!url) return;
  bootstrapURLs.delete(worker);
  worker.removeEventListener?.('error', releaseOnError);
  worker.removeEventListener?.('messageerror', releaseOnError);
  URL.revokeObjectURL(url);
}
