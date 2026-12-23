import type { CardActionRequest, DuelCardEvent, DuelCardRuntime, DuelCardView } from './DuelCardRuntime';
import type { DuelMessageSession } from './DuelMessageSession';
import type { CardModelRuntime, CardFaceResolver } from './CardModelRuntime';

/** An explicit producer boundary, exposed beside window.DuelField. No global
 * postMessage listener, polling, or synthetic engine/animation timer. */
export class DuelCardAPI {
  private runtime?: DuelCardRuntime;
  private messages?: DuelMessageSession;
  private models?: CardModelRuntime;
  private faceResolver: CardFaceResolver | null = null;
  private unbindState?: () => void;
  private stateListeners = new Set<(state: DuelCardView | null) => void>();
  private actionListeners = new Set<(request: CardActionRequest) => void>();

  bind(runtime: DuelCardRuntime, messages?: DuelMessageSession, models?: CardModelRuntime): () => void {
    if (this.runtime) throw new Error('A DuelCards scene is already bound');
    this.runtime = runtime;
    this.messages = messages;
    this.models = models;
    models?.setFaceResolver(this.faceResolver);
    runtime.onActionRequest = request => {
      if (!this.actionListeners.size) return false;
      for (const listener of [...this.actionListeners]) listener({ ...request });
      return true;
    };
    this.unbindState = runtime.subscribe(state => this.notify(state));
    return () => {
      if (this.runtime !== runtime) return;
      this.unbindState?.();
      this.unbindState = undefined;
      runtime.onActionRequest = undefined;
      this.runtime = undefined;
      this.messages = undefined;
      this.models = undefined;
      this.notify(null);
    };
  }
  dispatch(event: DuelCardEvent): boolean {
    if (!this.runtime) throw new Error('DuelCards scene is not ready');
    return this.runtime.dispatch(event);
  }
  /** Give the actual animation producer owner-bound callbacks. The caller maps
   * its source SequenceFrom, MoveStartAction, SequenceTo and MoveEndAction here.
   * A new scene cannot receive callbacks retained by the old producer. */
  beginMove(command: Omit<Extract<DuelCardEvent, { type: 'move-begin' }>, 'type'>) {
    const owner = this.runtime;
    if (!owner) throw new Error('DuelCards scene is not ready');
    if (!owner.dispatch({ ...command, type: 'move-begin' })) return null;
    const id = command.id;
    const send = (event: DuelCardEvent) => this.runtime === owner && owner.dispatch(event);
    return {
      depart: () => send({ type: 'move-depart', id }),
      travel: () => send({ type: 'move-travel', id }),
      arrive: (nextMessageIsMovingToSamePile = false) =>
        send({ type: 'move-arrive', id, nextMessageIsMovingToSamePile }),
      complete: () => send({ type: 'move-complete', id }),
      cancel: () => send({ type: 'move-cancel', id }),
    };
  }
  getState(): DuelCardView | null {
    return this.runtime?.inspect() ?? null;
  }
  loadReplay(bytes: Uint8Array, nearPlayer: 0 | 1 = 0): void {
    if (!this.messages) throw new Error('Duel message session is not ready');
    this.messages.loadRecord(bytes, nearPlayer);
  }
  receiveGameMessage(bytes: Uint8Array): void {
    if (!this.messages) throw new Error('Duel message session is not ready');
    this.messages.receiveGameMessage(bytes);
  }
  getMessages() {
    return this.messages?.inspect() ?? null;
  }
  /** Supply complete face images for the source 3D front material. */
  setFaceResolver(resolver: CardFaceResolver | null): void {
    this.faceResolver = resolver;
    this.models?.setFaceResolver(resolver);
  }
  getModels() {
    return this.models?.inspect() ?? null;
  }
  async modelsReady(): Promise<void> {
    await this.models?.ready;
  }
  onChanged(listener: (state: DuelCardView | null) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => this.stateListeners.delete(listener);
  }
  onAction(listener: (request: CardActionRequest) => void): () => void {
    this.actionListeners.add(listener);
    return () => this.actionListeners.delete(listener);
  }
  private notify(state: DuelCardView | null): void {
    for (const listener of [...this.stateListeners]) {
      try {
        listener(state ? structuredClone(state) : null);
      } catch (error) {
        console.error('[DuelCards] API listener failed', error);
      }
    }
  }
}
export const duelCardAPI = new DuelCardAPI();
if (typeof window !== 'undefined') (window as unknown as { DuelCards: DuelCardAPI }).DuelCards = duelCardAPI;
