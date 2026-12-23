import { resourceFetch } from '../../resources/ResourceLoader';
import { assetURL, resourceReceipt } from '../../resources/ResourceConfig';
import { BrowserDuelClient } from './BrowserDuelClient';
import { selectionError, type NativeAnswer, type NativeInfo, type NativePrompt, type NativeState } from '../NativeDuelClient';
import type { DuelBattleReportInput } from '../DuelBattleReport';
import type { DuelStartOptions, FieldDuelClient } from '../FieldDuelClient';
import { findPilotCatalogEntry } from '../strategy/PilotCatalog';
import { validDuelSeed } from '../DuelStartSeed';
import { klona } from 'klona';
import presets from './PilotPresets.json' with { type: 'json' };

/** Adapts static deck resources, the 85-archetype TS Pilot preset catalog, and the worker port to the field UI. */
export class BrowserFieldClient implements FieldDuelClient {
  private worker: BrowserDuelClient;
  private decks = new Map<string, string>();
  private started = false;
  private run = 0;
  private controller = new AbortController();

  constructor(workerUrl: URL, private multiStrategy = true) {
    this.worker = new BrowserDuelClient(workerUrl, 'local-field');
  }

  get capabilities() {
    return { firstPlayer: true, opponentName: true, strategy: this.multiStrategy };
  }

  async connect(): Promise<NativeInfo> {
    this.controller.abort();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const read = async (url: string) => {
      const result = await resourceFetch(url, { signal });
      if (!result.ok) throw Error(`卡组资源加载失败 (${result.status})`);
      return result;
    };
    const samples = await read(assetURL('deck-editor/samples.json')).then(r => r.json());
    signal.throwIfAborted();
    this.decks = new Map((samples as Array<{ name: string; ydk: string }>).map(s => [s.name + '.ydk', s.ydk]));
    const available = this.multiStrategy ? presets : presets.slice(0, 1);
    for (const preset of available) this.decks.set(preset.deck, preset.ydk);
    return {
      token: '',
      decks: [...this.decks.keys()],
      ai_deck: presets[0].deck,
      field_client: true,
      bots: available.map(({ id, name, deck }) => ({ id, name, deck })),
    };
  }

  async deck(name: string) {
    const text = this.decks.get(name);
    if (text === undefined) throw Error('卡组不存在：' + name);
    return text;
  }

  async state(): Promise<NativeState> {
    if (this.started && this.worker.inspect().workerActive) return this.worker.state();
    return {
      session: '',
      turn: 0,
      turnPlayer: 0,
      phase: 1,
      lp: [8000, 8000],
      cards: [],
      counts: [{}, {}],
      prompt: null,
      winner: null,
      fault: null,
      messageCount: 0,
      responseCount: 0,
      opponent: 'pilot',
      ai: null,
      fieldEvents: [],
    };
  }

  async start(
    decks: string[],
    opponent: 'manual' | 'pilot' | 'windbot',
    seed: number,
    noShuffle: boolean,
    strategy = 'auto',
    extra?: DuelStartOptions,
  ) {
    if (decks.length !== 2) throw Error('Exactly two decks required');
    if (!validDuelSeed(seed)) throw Error('决斗种子必须是非零 uint32');
    const normalizedOpponent = opponent === 'manual' ? 'manual' : 'pilot';
    let resolvedStrategy = (strategy ?? 'auto').trim() || 'auto';
    if (normalizedOpponent === 'pilot') {
      if (resolvedStrategy !== 'auto' && resolvedStrategy !== 'default') {
        const entry = findPilotCatalogEntry(resolvedStrategy);
        if (!entry) throw Error('独立 AI 策略不存在：' + resolvedStrategy);
        resolvedStrategy = entry.id;
      }
      if (!this.multiStrategy && resolvedStrategy !== 'auto' && resolvedStrategy !== presets[0].id) {
        throw Error('旧版远端 Worker 仅支持自动匹配或青眼策略');
      }
    }
    const run = ++this.run;
    this.started = false;
    const state = await this.worker.start({
      decks: [decks[0], decks[1]],
      opponent: normalizedOpponent,
      strategy: resolvedStrategy,
      firstPlayer: extra?.firstPlayer,
      opponentName: extra?.opponentName,
      seed,
      noShuffle,
      resources: resourceReceipt(),
    });
    if (run !== this.run) throw new DOMException('决斗已结束或被替换', 'AbortError');
    this.started = true;
    return state;
  }

  async respond(prompt: NativePrompt, answer: NativeAnswer) {
    const error = selectionError(prompt, answer);
    if (error) throw Error(error);
    return this.worker.respond(prompt, klona(answer));
  }

  async export() {
    return this.worker.export({ format: 'full' }) as Promise<DuelBattleReportInput>;
  }

  proof() {
    return this.worker.export({ format: 'proof' });
  }

  inspect() {
    return this.worker.inspect();
  }

  dispose() {
    this.run++;
    this.decks.clear();
    this.controller.abort();
    this.started = false;
    return this.worker.dispose();
  }
}
