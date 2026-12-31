import type { NativeAnswer, NativePrompt, NativeState } from '../NativeDuelClient';
import { createBrowserWorker, releaseBrowserWorker } from './BrowserWorkerFactory';
import { setWorkerResourceProgress, endWorkerResourceProgress } from '../../resources/ResourceLoader';
import { BROWSER_DUEL_PROTOCOL, BrowserDuelError, type BrowserDuelContext, type BrowserDuelMethod,
  type BrowserDuelMethods, type BrowserDuelPort, type BrowserDuelReply, type BrowserDuelRequest,
  sameCursor, historyKeys, type HistoryCursor, type BrowserDuelStart } from './BrowserDuelContract';

type Pending = { method: BrowserDuelMethod; full: boolean; resolve(value: unknown): void; reject(error: Error): void; timer: ReturnType<typeof setTimeout> };
const REQUEST_TIMEOUT_MS: Record<BrowserDuelMethod, number> = {
  start: 120_000, respond: 30_000, state: 10_000, export: 30_000,
};
/** One worker realm per duel. Session changes cancel old calls before a new realm exists. */
export class BrowserDuelClient implements BrowserDuelPort {
  // BrowserFieldClient rebuilds the payload on each start, including hot-worker fallback.
  fieldBlindBox = false;
  private worker?: Worker;
  private runId = '';
  private nextId = 0;
  private pending = new Map<number, Pending>();
  private cursor?: HistoryCursor;
  private latest?: NativeState;
  private revision = 0;
  private runtime?: BrowserDuelReply['runtime'];
  private created = 0;
  private terminated = 0;
  private ignoredReplies = 0;
  constructor(private workerUrl: URL, private context: BrowserDuelContext,
    private makeWorker: (url: URL) => Worker = createBrowserWorker) {
    if (!context) throw new BrowserDuelError('E_CONTEXT', 'A nonempty duel context is required');
  }
  inspect() { return { context: this.context, runId: this.runId, workerActive: !!this.worker,
    pending: this.pending.size, revision: this.revision, session: this.latest?.session,
    runtime: this.runtime, created: this.created, terminated: this.terminated, ignoredReplies: this.ignoredReplies }; }
  private stop(code: string, message: string) {
    endWorkerResourceProgress();
    const worker = this.worker, count = this.pending.size;
    this.worker = undefined; this.runId = ''; this.cursor = undefined; this.latest = undefined; this.revision = 0; this.runtime = undefined;
    for (const request of this.pending.values()) {
      clearTimeout(request.timer);
      request.reject(new BrowserDuelError(code, message));
    }
    this.pending.clear();
    if (worker) { worker.onmessage = null; worker.onerror = null; worker.onmessageerror = null; worker.terminate(); releaseBrowserWorker(worker); this.terminated++; }
    return { terminated: !!worker, rejectedRequests: count };
  }
  dispose() { return this.stop('E_DISPOSED', 'The duel worker was disposed'); }
  bindContext(context: BrowserDuelContext) {
    if (!context) throw new BrowserDuelError('E_CONTEXT', 'A nonempty duel context is required');
    if (context === this.context) return;
    this.stop('E_CONTEXT_CHANGED', 'The chat or character context changed'); this.context = context;
  }
  async start(input: BrowserDuelStart, overrideMakeWorker?: (url: URL) => Worker): Promise<NativeState> {
    if (input.blindBox === undefined && this.fieldBlindBox) input = { ...input, blindBox: true };
    const anonymousName = input.blindBox === true ? input.opponentName?.trim() || '神秘对手' : undefined;
    this.stop('E_REPLACED', 'A new duel replaced the old worker');
    setWorkerResourceProgress();
    let worker: Worker | undefined;
    try {
      const runId = crypto.randomUUID(), nextWorker = (overrideMakeWorker ?? this.makeWorker)(this.workerUrl), context = this.context;
      worker = nextWorker;
      this.worker = nextWorker; this.runId = runId; this.created++;
      nextWorker.onmessage = ({ data }: MessageEvent<BrowserDuelReply>) => {
        if (this.worker !== nextWorker || this.runId !== runId || data?.runId !== runId || data?.context !== context) { this.ignoredReplies++; return; }
        if (data.protocol !== BROWSER_DUEL_PROTOCOL) { this.stop('E_PROTOCOL', 'Worker protocol mismatch'); return; }
        if ('resourceProgress' in data) { setWorkerResourceProgress((data as any).resourceProgress); return; }
        const request = this.pending.get(data.requestId);
        if (!request) { this.ignoredReplies++; return; }
        this.pending.delete(data.requestId);
        clearTimeout(request.timer);
        this.runtime = data.runtime;
        if (!data.ok) { request.reject(new BrowserDuelError(data.error?.code ?? 'E_WORKER', data.error?.message ?? 'Worker request failed')); return; }
        if (data.revision < this.revision) { request.reject(new BrowserDuelError('E_REVISION', 'An obsolete state revision arrived')); return; }
        if (request.method === 'export') { request.resolve(data.result); return; }
        let state = data.result as NativeState;
        // Older hot workers may ignore blindBox. Keep their snapshots safe for the UI too.
        if (anonymousName && state?.ai && state.ai.name !== anonymousName) {
          state = { ...state, ai: { ...state.ai, name: anonymousName } };
        }
        const recover = () => {
          if (request.full) request.reject(new BrowserDuelError('E_HISTORY', 'Invalid full duel history'));
          else this.call('state', undefined, true).then(request.resolve, request.reject);
        };
        // Once negotiated, a reply without its cursor cannot be assumed complete.
        if (this.cursor && !data.history) return recover();
        if (data.history) {
          const { from, end } = data.history;
          const previous = this.latest;
          const valid = state?.session && Array.isArray(state.cards) && end?.runId === runId && end.revision === data.revision && (end.viewer === 0 || end.viewer === 1)
            && (!from || (!request.full && end.viewer === from.viewer && this.cursor && sameCursor(from, this.cursor)
              && previous?.session === state?.session && data.revision === from.revision + Number(request.method === 'respond')))
            && state?.messageCount === end.fieldEvents && historyKeys.every(key => {
              const rows = state[key], start = from?.[key] ?? 0;
              return (!from || previous?.[key]?.length === start) && Array.isArray(rows)
                && start + rows.length === end[key] && rows.every((row, i) => row?.index === start + i);
            })
            // Worker projection always maps the human to UI seat zero, even when the opponent starts.
            && (state.opponent === 'manual' || state.sourceQueries?.every(q => q.viewer === 0));
          if (!valid) return recover();
          if (from && previous) {
            // Keep previously delivered snapshots immutable for replay and animation consumers.
            state = { ...state, fieldEvents: previous.fieldEvents!.concat(state.fieldEvents!),
              sourceQueries: previous.sourceQueries!.concat(state.sourceQueries!),
              sourceResponses: previous.sourceResponses!.concat(state.sourceResponses!) };
          }
        }
        this.revision = data.revision;
        if (state?.session && Array.isArray(state.cards) && Array.isArray(state.fieldEvents)) {
          this.latest = state;
          this.cursor = data.history?.end;
        }
        request.resolve(state);
      };
      const failed = () => { if (this.worker === nextWorker) this.stop('E_WORKER', 'The duel worker failed or returned uncloneable data'); };
      nextWorker.onerror = failed; nextWorker.onmessageerror = failed;
      return await this.call('start', input);
    } catch (error) {
      if (worker && this.worker === worker) this.stop('E_START_FAILED', 'Worker initialization failed');
      throw error;
    } finally {
      if (!this.worker || this.worker === worker) endWorkerResourceProgress();
    }
  }
  private call<M extends BrowserDuelMethod>(method: M, input: BrowserDuelMethods[M]['input'], full = false): Promise<BrowserDuelMethods[M]['output']> {
    const worker = this.worker;
    if (!worker) return Promise.reject(new BrowserDuelError('E_NOT_STARTED', 'No active duel worker'));
    const requestId = ++this.nextId;
    const request: BrowserDuelRequest = { protocol: BROWSER_DUEL_PROTOCOL, requestId,
      runId: this.runId, context: this.context, method, input };
    if (!full && this.cursor && (method === 'respond' || method === 'state')) request.cursor = this.cursor;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.worker !== worker || !this.pending.has(requestId)) return;
        const detail = method === 'respond' ? '操作结果未知。请重新开局。' : '请重新开局。';
        this.stop('E_TIMEOUT', `决斗 Worker 请求超时（${method}）。${detail}`);
      }, REQUEST_TIMEOUT_MS[method]);
      this.pending.set(requestId, { method, full, resolve: value => resolve(value as BrowserDuelMethods[M]['output']), reject, timer });
      try { worker.postMessage(request); }
      catch (error) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(new BrowserDuelError('E_CLONE', String(error)));
      }
    });
  }
  state() { return this.call('state', undefined); }
  respond(prompt: NativePrompt, answer: NativeAnswer) {
    if (!this.worker) return Promise.reject(new BrowserDuelError('E_NOT_STARTED', 'No active duel worker'));
    if (!this.latest?.prompt || prompt.id !== this.latest.prompt.id || prompt.player !== this.latest.prompt.player
      || (this.latest.opponent !== 'manual' && prompt.player !== 0))
      return Promise.reject(new BrowserDuelError('E_STALE_PROMPT', 'The player question belongs to an obsolete state or session'));
    return this.call('respond', { id: prompt.id, answer });
  }
  export(input: { format: 'proof' | 'full' } = { format: 'proof' }) { return this.call('export', input); }
}
