import type { NativeAnswer, NativePrompt, NativeState } from '../NativeDuelClient';
import type { ResourceReceipt } from '../../resources/ResourceManifest';
import type { DiyWorkerPool } from '../../diy/DiyPool';

export const BROWSER_DUEL_PROTOCOL = 'mdpro3-worker-1' as const;
/** Opaque ownership key supplied by the UI host. No Tavern API is assumed. */
export type BrowserDuelContext = string;
export type BrowserDuelOpponent = 'pilot' | 'manual';
export type BrowserDuelFirstPlayer = 'player' | 'opponent' | 'random';
export interface BrowserDuelStart {
  seed: number;
  opponent?: BrowserDuelOpponent | 'windbot';
  /** 'auto' (default) auto-matches the opponent deck; 'default' uses SharedDefaultPilot; or a registered pilot ID/alias. */
  strategy?: string;
  /** Who takes Turn 1. Defaults to 'player' for deterministic compatibility. */
  firstPlayer?: BrowserDuelFirstPlayer;
  /** Optional display name for the opposing duelist (e.g., from <ygo-duel> directive). */
  opponentName?: string;
  /** Omit the matched deck and strategy from the displayed opponent name. */
  blindBox?: boolean;
  /** Original YDK input. Rules/database validation stays at the worker boundary. */
  decks?: readonly [string, string];
  noShuffle?: boolean;
  /** Opt-in, bounded player-zero reference pilot; unsupported windows remain manual. */
  heroReference?: boolean;
  /** Optional registered reference ID for reproducible NPC/scenario openings. */
  heroReferenceProgram?: string;
  /** Optional player-imported DIY (.ypk/.cdb) cards and Lua scripts overlaid in the worker. */
  diyPool?: DiyWorkerPool;
  resources?: ResourceReceipt;
}
export interface BrowserDuelMethods {
  start: { input: BrowserDuelStart; output: NativeState };
  respond: { input: { id: string; answer: NativeAnswer }; output: NativeState };
  state: { input: undefined; output: NativeState };
  export: { input: { format: 'proof' | 'full' }; output: unknown };
}
export type BrowserDuelMethod = keyof BrowserDuelMethods;
export interface HistoryCursor {
  runId: string;
  revision: number;
  viewer: number;
  fieldEvents: number;
  sourceQueries: number;
  sourceResponses: number;
}
export const historyKeys = ['fieldEvents', 'sourceQueries', 'sourceResponses'] as const;
export function sameCursor(a: HistoryCursor, b: HistoryCursor) {
  return a.runId === b.runId && a.revision === b.revision && a.viewer === b.viewer
    && historyKeys.every(key => a[key] === b[key]);
}
export interface BrowserDuelRequest {
  cursor?: HistoryCursor;
  protocol: typeof BROWSER_DUEL_PROTOCOL;
  requestId: number;
  runId: string;
  context: BrowserDuelContext;
  method: BrowserDuelMethod;
  input: unknown;
}
export interface BrowserDuelReply {
  history?: { from?: HistoryCursor; end: HistoryCursor };
  protocol: typeof BROWSER_DUEL_PROTOCOL;
  requestId: number;
  runId: string;
  context: BrowserDuelContext;
  revision: number;
  ok: boolean;
  result?: unknown;
  error?: { code: string; message: string };
  runtime?: { realm: 'worker'; hasDocument: false; workerName: string; resources?: ResourceReceipt };
}
export class BrowserDuelError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = 'BrowserDuelError'; }
}
export interface BrowserDuelPort {
  start(input: BrowserDuelStart): Promise<NativeState>;
  respond(prompt: NativePrompt, answer: NativeAnswer): Promise<NativeState>;
  state(): Promise<NativeState>;
  export(input?: { format: 'proof' | 'full' }): Promise<unknown>;
  bindContext(context: BrowserDuelContext): void;
  dispose(): { terminated: boolean; rejectedRequests: number };
}
