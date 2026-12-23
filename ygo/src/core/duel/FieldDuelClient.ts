import { NativeDuelClient, type DuelStartCapabilities, type DuelStartOptions, type NativeAnswer, type NativeInfo, type NativePrompt, type NativeState } from './NativeDuelClient';
import type { DuelBattleReportInput } from './DuelBattleReport';
import { BrowserFieldClient } from './browser/BrowserFieldClient';
import { runtimeURL } from '../resources/ResourceConfig';
declare const __MDPRO3_LOCAL_WORKER__: string;

export type { DuelStartOptions } from './NativeDuelClient';

export interface FieldDuelClient {
  readonly capabilities: DuelStartCapabilities;
  connect(): Promise<NativeInfo>;
  deck(name: string): Promise<string>;
  state(): Promise<NativeState>;
  start(
    decks: string[],
    opponent: 'manual' | 'pilot' | 'windbot',
    seed: number,
    noShuffle: boolean,
    strategy?: string,
    extra?: DuelStartOptions,
  ): Promise<NativeState>;
  respond(prompt: NativePrompt, answer: NativeAnswer): Promise<NativeState>;
  export(): Promise<DuelBattleReportInput>;
  dispose(): unknown;
}

// The worker validates the latest prompt, but two clicks can arrive before its first reply.
class BrowserFieldSession extends BrowserFieldClient {
  private sending = false;
  override async respond(prompt: NativePrompt, answer: NativeAnswer) {
    if (this.sending) throw Error('已有决斗请求正在处理');
    this.sending = true;
    try {
      return await super.respond(prompt, answer);
    } finally {
      this.sending = false;
    }
  }
}

/** Explicit browser entry keeps the existing native-service route available as the baseline. */
export function createFieldDuelClient(): FieldDuelClient {
  if (new URLSearchParams(location.search).get('engine') === 'browser') {
    const packaged = typeof __MDPRO3_LOCAL_WORKER__ === 'string';
    return new BrowserFieldSession(new URL(typeof __MDPRO3_LOCAL_WORKER__ === 'string'
      ? __MDPRO3_LOCAL_WORKER__ : runtimeURL('duel-worker.mjs'), location.href), packaged);
  }
  return new NativeDuelClient();
}
