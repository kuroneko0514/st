import { loadCoreData } from './core-host.mjs';
import { BrowserWorkerSession } from './BrowserWorkerSession';
import { BROWSER_DUEL_PROTOCOL, sameCursor, type HistoryCursor, type BrowserDuelRequest } from './BrowserDuelContract';
import { PROGRAM_VERSION, readResourceDescriptor, type ResourceReceipt } from '../../resources/ResourceManifest';
import { configureResourceRoots, initializeResources, runtimeURL } from '../../resources/ResourceConfig';
import { onResourceProgress, resourceFetch, resourceProgress } from '../../resources/ResourceLoader';
import { withPrereleasePool } from './PrereleasePool';
import { withDiyPool } from '../../diy/DiyPool';

let game: BrowserWorkerSession | undefined, revision = 0, owner: { runId: string; context: string } | undefined;
let queue = Promise.resolve();
const scope = self as unknown as DedicatedWorkerGlobalScope;
const runtime = {
  realm: 'worker' as const,
  hasDocument: false as const,
  workerName: scope.name,
  resources: undefined as ResourceReceipt | undefined,
};

function failure(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

async function loadCoreWorkerAssets() {
  const [data, textsResponse] = await Promise.all([
    loadCoreData(),
    resourceFetch(runtimeURL('texts.json')),
  ]);
  if (!textsResponse.ok) throw new Error(`texts.json: HTTP ${textsResponse.status}`);
  const texts = await textsResponse.json();
  return { data, texts };
}

async function execute(request: BrowserDuelRequest, from?: HistoryCursor) {
  if (request.protocol !== BROWSER_DUEL_PROTOCOL) throw failure('E_PROTOCOL', 'Worker protocol mismatch');
  if (owner && (owner.runId !== request.runId || owner.context !== request.context)) {
    throw failure('E_CONTEXT', 'Worker ownership differs');
  }
  if (request.method === 'start') {
    if (game) throw failure('E_BUSY', 'This worker already owns a duel');
    owner = { runId: request.runId, context: request.context };
    let unbindProgress: (() => void) | undefined;
    try {
      const input = request.input as any;
      if (input?.resources) {
        if (input.resources.programVersion !== PROGRAM_VERSION) {
          throw failure('E_RESOURCES', 'Resource receipt program version mismatch');
        }
        unbindProgress = onResourceProgress(() => scope.postMessage({
          protocol: BROWSER_DUEL_PROTOCOL,
          runId: request.runId,
          context: request.context,
          resourceProgress: resourceProgress(),
        }));
        const d = await readResourceDescriptor(input.resources.manifestURL, input.resources.version);
        runtime.resources = { manifestURL: input.resources.manifestURL, version: d.version, programVersion: d.programVersion };
        configureResourceRoots(input.resources);
        await initializeResources();
      }
      let assets = await withPrereleasePool(await loadCoreWorkerAssets());
      if (input?.diyPool) {
        assets = await withDiyPool(assets, input.diyPool);
      }
      game = await BrowserWorkerSession.create(assets, input);
      revision++;
      return game.nativeState();
    } catch (error) {
      if (!game) owner = undefined;
      throw error;
    } finally {
      unbindProgress?.();
    }
  }
  if (!game) throw failure('E_NOT_STARTED', 'Worker has no active duel');
  if (request.method === 'state') return game.nativeState(from);
  if (request.method === 'export') {
    const format = (request.input as any)?.format;
    if (format !== 'proof' && format !== 'full') throw failure('E_PROTOCOL', 'Unknown export format');
    return { ...await game.contractExport(format), resources: runtime.resources };
  }
  if (request.method === 'respond') {
    const { id, answer } = request.input as any;
    if (!game.prompt || id !== game.prompt.id || (game.opponent !== 'manual' && game.prompt.player !== game.humanCoreSeat)) {
      throw failure('E_STALE_PROMPT', 'The player prompt is obsolete');
    }
    const beforeResponses = game.responses.length;
    const beforeMessages = game.messages.length;
    try {
      const state = await game.respond(id, answer, from);
      revision++;
      return state;
    } catch (error) {
      if (game.fault && (game.responses.length > beforeResponses || game.messages.length > beforeMessages)) {
        revision++;
        return game.nativeState(from);
      }
      throw failure(game.fault ? 'E_RUNTIME' : 'E_ANSWER', String(error));
    }
  }
  throw failure('E_PROTOCOL', 'Unknown worker method');
}

scope.onmessage = ({ data: request }: MessageEvent<BrowserDuelRequest>) => {
  queue = queue.then(async () => {
    if (!request || typeof request !== 'object') {
      console.error('[MDPro3 Worker] E_REQUEST_FORMAT');
      return;
    }
    try {
      const from = game && request.cursor && (request.method === 'state' || request.method === 'respond')
        && sameCursor(request.cursor, game.historyCursor(request.runId, revision)) ? request.cursor : undefined;
      const result = await execute(request, from);
      const history = game && request.method !== 'export'
        ? { from, end: game.historyCursor(request.runId, revision) } : undefined;
      scope.postMessage({
        protocol: BROWSER_DUEL_PROTOCOL,
        requestId: request.requestId,
        runId: request.runId,
        context: request.context,
        revision,
        ok: true,
        history,
        result,
        runtime,
      });
    } catch (error) {
      const detail = error as Error & { code?: string };
      console.error('[MDPro3 Worker] E_REQUEST');
      scope.postMessage({
        protocol: BROWSER_DUEL_PROTOCOL,
        requestId: request?.requestId,
        runId: request.runId,
        context: request.context,
        revision,
        ok: false,
        error: { code: detail?.code ?? 'E_RUNTIME', message: String(detail?.message ?? error) },
        runtime,
      });
    }
  }).catch(() => console.error('[MDPro3 Worker] E_POST_RESULT'));
};
