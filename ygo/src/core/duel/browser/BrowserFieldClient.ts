import { resourceFetch } from '../../resources/ResourceLoader';
import { assetURL, resourceReceipt } from '../../resources/ResourceConfig';
import { BrowserDuelClient } from './BrowserDuelClient';
import { selectionError, type NativeAnswer, type NativeInfo, type NativePrompt, type NativeState } from '../NativeDuelClient';
import type { DuelBattleReportInput } from '../DuelBattleReport';
import type { DuelStartOptions, FieldDuelClient } from '../FieldDuelClient';
import { findPilotCatalogEntry } from '../strategy/PilotCatalog';
import { validDuelSeed } from '../DuelStartSeed';
import { klona } from 'klona';
import { createHotBrowserWorker } from './BrowserWorkerFactory';
import {
  ensureHotUpdatesReady, freezeHotUpdate, hotWorkerIncompatible,
  getActiveHotWorkerSpec,
  getActivePilotPresets,
  markHotWorkerFailed,
} from '../HotUpdateManager';
import { buildActiveDiyWorkerPool, ensureDiyCardsLoaded } from '../../diy/DiyCardStore';

/** Adapts static deck resources, the 85-archetype TS Pilot preset catalog, and the worker port to the field UI. */
export class BrowserFieldClient implements FieldDuelClient {
  private worker: BrowserDuelClient;
  private decks = new Map<string, string>();
  private started = false;
  private run = 0;
  private controller = new AbortController();
  private snapshot?: ReturnType<typeof freezeHotUpdate>;
  private incompatibleWorker?: NonNullable<ReturnType<typeof getActiveHotWorkerSpec>>;

  constructor(workerUrl: URL, private multiStrategy = true) {
    this.worker = new BrowserDuelClient(workerUrl, 'local-field');
  }

  get capabilities() {
    return { firstPlayer: true, opponentName: true, strategy: this.multiStrategy };
  }

  async connect(): Promise<NativeInfo> {
    this.snapshot?.release();
    this.snapshot = undefined;
    this.controller.abort();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const read = async (url: string) => {
      const result = await resourceFetch(url, { signal });
      if (!result.ok) throw Error(`卡组资源加载失败 (${result.status})`);
      return result;
    };
    const [samples] = await Promise.all([
      read(assetURL('deck-editor/samples.json')).then(r => r.json()),
      this.multiStrategy && typeof window !== 'undefined'
        ? ensureHotUpdatesReady().catch(() => undefined)
        : Promise.resolve(undefined),
      ensureDiyCardsLoaded().catch(() => undefined),
    ]);
    signal.throwIfAborted();
    this.decks = new Map((samples as Array<{ name: string; ydk: string }>).map(s => [s.name + '.ydk', s.ydk]));
    this.incompatibleWorker = undefined;
    const snapshot = this.snapshot = freezeHotUpdate();
    const presets = snapshot.deckPresets;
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
        const entry = this.snapshot
          ? this.snapshot.pilotCatalog.find(item => item.id === resolvedStrategy || item.aliases.includes(resolvedStrategy))
          : findPilotCatalogEntry(resolvedStrategy);
        if (!entry) throw Error('独立 AI 策略不存在：' + resolvedStrategy);
        resolvedStrategy = entry.id;
      }
      const presets = this.snapshot?.deckPresets ?? getActivePilotPresets();
      if (!this.multiStrategy && resolvedStrategy !== 'auto' && resolvedStrategy !== presets[0].id) {
        throw Error('旧版远端 Worker 仅支持自动匹配或青眼策略');
      }
    }
    await ensureDiyCardsLoaded().catch(() => undefined);
    const diyPool = buildActiveDiyWorkerPool();
    const startPayload = {
      decks: [decks[0], decks[1]] as [string, string],
      opponent: normalizedOpponent as 'manual' | 'pilot',
      strategy: resolvedStrategy,
      firstPlayer: extra?.firstPlayer,
      opponentName: extra?.opponentName,
      ...(extra?.blindBox ? { blindBox: true } : {}),
      ...(diyPool ? { diyPool } : {}),
      seed,
      noShuffle,
      resources: resourceReceipt(),
    };
    const frozen = this.snapshot;
    const hotSpec = this.multiStrategy ? (frozen ? frozen.workerSpec : getActiveHotWorkerSpec()) : null;
    const run = ++this.run;
    this.session = undefined;
    this.started = false;
    let state: NativeState;
    if (hotSpec && hotSpec !== this.incompatibleWorker) {
      try {
        state = await this.worker.start(startPayload, () => createHotBrowserWorker(hotSpec));
      } catch (error) {
        if (run !== this.run) throw new DOMException('决斗已结束或被替换', 'AbortError');
        const cardsUnsupportedByOldHotWorker =
          /原版数据库缺少卡片|Card missing from pinned CDB/i.test(String(error));
        if (!hotWorkerIncompatible(error) && !cardsUnsupportedByOldHotWorker) throw error;
        console.warn('[MDPro3-ST] Hot-updated duel worker failed; falling back to built-in worker', hotSpec.version, error);
        if (!cardsUnsupportedByOldHotWorker) {
          markHotWorkerFailed(hotSpec.version, hotSpec.baseUrls);
          if (frozen && this.snapshot === frozen) this.incompatibleWorker = hotSpec;
        }
        try {
          state = await this.worker.start(startPayload);
        } catch (fallbackError) {
          if (run !== this.run) throw new DOMException('决斗已结束或被替换', 'AbortError');
          if (startPayload.strategy !== 'auto' && /Unsupported pilot strategy/i.test(String(fallbackError))) {
            state = await this.worker.start({ ...startPayload, strategy: 'auto' });
          } else {
            throw fallbackError;
          }
        }
      }
    } else {
      state = await this.worker.start(startPayload);
    }
    if (run !== this.run) throw new DOMException('决斗已结束或被替换', 'AbortError');
    this.session = state.session;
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

  // Retire only the worker that belongs to this launch. Keep the connected deck catalog.
  discardSession(session: string) {
    if (this.session !== session) return;
    this.session = undefined;
    this.started = false;
    this.run++;
    this.worker.dispose();
  }

  private session?: string;
  get sessionInvalidated() { return !this.started && this.run > 0; }

  dispose() {
    this.snapshot?.release();
    this.snapshot = undefined;
    this.session = undefined;
    this.run++;
    this.incompatibleWorker = undefined;
    this.decks.clear();
    this.controller.abort();
    this.started = false;
    return this.worker.dispose();
  }
}
