import { knownRuntimeFile } from '../../resources/ResourceLoader';
import { readVerifiedResource } from '../../resources/ResourceIO';

const bootstrapURLs = new WeakMap<Worker, string>();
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
