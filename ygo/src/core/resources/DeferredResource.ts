/** A repeatable lazy Promise. An optional signal cancels the shared resource for all callers. */
export function deferredResource<T>(load: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  let pending: Promise<T> | undefined;
  const start = () => pending ??= Promise.resolve().then(() => {
    signal?.throwIfAborted();
    if (!signal) return load();
    let abort: () => void;
    return new Promise<T>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      load().then(resolve, reject);
    }).finally(() => signal.removeEventListener('abort', abort));
  }).catch(error => { pending = undefined; throw error; });
  return {
    then: (yes, no) => start().then(yes, no),
    catch: no => start().catch(no),
    finally: done => start().finally(done),
    [Symbol.toStringTag]: 'Promise',
  } as Promise<T>;
}
