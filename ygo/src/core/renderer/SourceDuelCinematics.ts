import { cinematicOpcodes, fieldEventSuffix, type FieldEventCursor } from './SourceDuelConfirmations';
import { deferredResource } from '../resources/DeferredResource';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { nativeCardSwap, swapMappedCards } from '../duel/NativeCardSwap';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import type { CardModelRuntime } from '../cards/CardModelRuntime';
import { showsCardFront, type DuelCardInput } from '../cards/DuelCardRuntime';
import type { Card } from '../deck/DeckEditorModel';
import type { NativeState, NativeCard } from '../duel/NativeDuelClient';
import { materialKind, materialPlan, chainPlan, cutinBackground, type SummonKind } from '../duel/SourceCinematicPlan';
import { SourceMonsterCutins, type SourceCutinView } from './SourceMonsterCutin';
import { clearFarDepth, graveSceneInputs, sourceFramebufferSize, createSourceGraveMainLight, createDisabledGraveShadow } from './GraveSceneInputs';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { fieldBgmPlayer } from '../audio/FieldBgmPlayer';
import cutinLayout from '../../../assets/monster-cutins/namebar-layout.json' with { type: 'json' };
import cutinScene from '../../../assets/monster-cutins/scene-contract.json' with { type: 'json' };
import { nativeToss, diceAngles, type NativeToss } from '../duel/SourceToss';
import { SourceAttackPresentation } from './SourceAttackPresentation';
import { SourceCardEffectPresentation, originalCardEffectCodes } from './SourceCardEffectPresentation';
import { SourcePhaseBanner } from './SourcePhaseBanner';
import { NativeCardRelations } from '../duel/NativeCardRelations';
import { addressKey } from '../duel/NativeDuelClient';
import { SourceBlueEyesFinalAttack, blueEyesFinalTiming } from './SourceBlueEyesFinalAttack';
import { SourceSpecialFinalAttack, sourceFinalFamily } from './SourceSpecialFinalAttack';
import { SourceCinematicMeshTextures } from './SourceCinematicMeshTextures';
import { SourceExodiaSpine } from './SourceExodiaSpine';
import { applyRestoredSpriteScalers, restoredCinematicInputs } from './SourceRestoredSpriteScaler';

type OptionalEffect = 'cutin' | 'toss' | 'restored' | 'digits' | 'exodia' | 'blue' | 'special' | 'effects';
type Event = NonNullable<NativeState['fieldEvents']>[number];
type Entry = { view: CardModelView; life: number; time: number; stage: Stage; start: number; exodia?: ReturnType<SourceExodiaSpine['attach']>; meshTextures?: SourceCinematicMeshTextures };
const STAGE_IDLE_MS = 30_000;
type Stage = { scene: THREE.Scene; root: THREE.Group; camera: THREE.PerspectiveCamera | THREE.OrthographicCamera; depth?: THREE.WebGLRenderTarget; retired?: THREE.WebGLRenderTarget[]; farCleared?: boolean; lastUsed: number; warming: number };
type CinematicCard = NativeCard & { reason?: number };

/** Source Timeline scene, independently projected by ScreenEffect's authored camera.
 * Wire events own sequencing; the web debug preview uses the same entry points. */
export class SourceDuelCinematics {
  readonly library: CardModelLibrary;
  readonly tossLibrary: CardModelLibrary;
  readonly restoredLibrary: CardModelLibrary;
  readonly cutins: SourceMonsterCutins;
  readonly attack: SourceAttackPresentation;
  readonly cardEffects: SourceCardEffectPresentation;
  readonly phaseBanner: SourcePhaseBanner;
  readonly blueEyesFinal: SourceBlueEyesFinalAttack;
  readonly specialFinal: SourceSpecialFinalAttack;
  readonly exodiaSpine: SourceExodiaSpine;
  onFinalAttackCardVisibility?: (card: NativeCard, visible: boolean) => void;
  onFinalAttackCamera?: (offset: THREE.Vector3) => void;
  onFinalAttackShake?: () => void;
  private blueEyesFinalSelected = false;
  handlesBattle(event: Event) { return event.opcode === 111 && this.blueEyesFinalSelected; }
  private chainRelations = new NativeCardRelations();
  chainResolveDelay = 0;
  onCardEffectNegate?: (chain: number) => void;
  readonly ready: Promise<void>;
  private loaded = false;
  private disposed = false;
  private epoch = 0;
  private elapsed = 0;
  private viewport = new THREE.Vector2(1280, 720);
  private framebuffer = new THREE.Vector2(1280, 720);
  private light = createSourceGraveMainLight();
  private shadow = createDisabledGraveShadow();
  private stages = new Map<string, Stage>();
  private hiddenStageMeshes?: THREE.Mesh[];
  private entries: Entry[] = [];
  private spines: Array<{ view: SourceCutinView; stage: Stage; time: number }> = [];
  private pending: Array<{ time: number; run: () => void; view?: CardModelView }> = [];
  private summon?: { view: CardModelView; unit?: CardModelView; strong: number };
  onSummonSkip?: (seconds: number) => void;
  private catalog: ReadonlyMap<number, Card> = new Map();
  private faces = new Map<number, WeakRef<THREE.Texture>>();
  private faceGeneration = 0;
  resetFaceCache() { this.faceGeneration++; this.faces.clear(); }
  private eventCursor?: FieldEventCursor;
  private preparedViewer?: number;
  private materials: CinematicCard[] = [];
  private chain: CinematicCard[] = [];
  private resolvingCode = 0;
  private pendulumTargets: CinematicCard[] = [];
  private addresses = new Map<string, CinematicCard>();
  private previewing = false;
  private previewStop?: number;
  private faults = new Set<string>();
  private gaps = new Map<string, string[]>();
  private history: Array<{ kind: string; name: string; time: number }> = [];
  prepareCutinRender?: (view: Pick<SourceCutinView, 'group'>, textures: THREE.Texture[]) => Promise<void>;
  private cutinRenderReady = new Map<number, Promise<void>>();
  private deckKeys?: Set<number>;
  // Avoid rewarming a budget victim on every unchanged field snapshot.
  private budgetVictims = new Set<number>();
  private cutinGeneration = 0;
  public cutinEnabled = true;
  public cardEffectsEnabled = true;
  public summonEffectsEnabled = true;

  public setPresentationOptions(options: {
    cutinEnabled?: boolean;
    cardEffectsEnabled?: boolean;
    summonEffectsEnabled?: boolean;
  }): void {
    if (options.cutinEnabled !== undefined && options.cutinEnabled !== this.cutinEnabled) {
      this.cutinEnabled = Boolean(options.cutinEnabled);
      if (!this.cutinEnabled) this.unloadCutins();
    }
    if (options.cardEffectsEnabled !== undefined && options.cardEffectsEnabled !== this.cardEffectsEnabled) {
      this.cardEffectsEnabled = Boolean(options.cardEffectsEnabled);
      if (!this.cardEffectsEnabled) this.cardEffects.clear();
    }
    if (options.summonEffectsEnabled !== undefined) {
      this.summonEffectsEnabled = Boolean(options.summonEffectsEnabled);
    }
  }

  /** Immediately release cached Spine cut-in views, templates, and atlas VRAM. */
  public unloadCutins(): void {
    this.cutinGeneration++;
    for (const s of this.spines) this.releaseCutin(s.view);
    this.spines = [];
    for (const view of this.warmCutins.values()) view.dispose();
    this.warmCutins.clear();
    for (const templates of this.cutinTemplates.values()) {
      for (const template of templates.values()) {
        this.reusable.delete(template);
        this.entries = this.entries.filter(e => e.view !== template);
        template.dispose();
      }
    }
    this.cutinTemplates.clear();
    this.cutinRenderReady.clear();
    this.budgetVictims.clear();
    this.cutins.evictAll();
  }
  private deckGeneration = 0;
  private static readonly atlasBudget = 96 * 1024 * 1024;
  private warmCutins = new Map<number, SourceCutinView>();
  get animating() {
    return !!(this.entries.length || this.spines.length || this.pending.length || this.pendulumGate ||
      this.attack.animating || this.phaseBanner.animating || this.cardEffects.animating ||
      this.blueEyesFinal.animating || this.specialFinal.animating);
  }
  private get restoredReady() {
    return this.available.has('restored') || this.available.has('special') ||
      this.available.has('exodia') || this.available.has('effects');
  }
  get fieldShaderLibraries() {
    const libraries: CardModelLibrary[] = [];
    if (this.available.has('effects')) libraries.push(this.cardEffects.library);
    if (this.restoredReady) libraries.push(this.restoredLibrary);
    return libraries;
  }
  get overlayShaderLibraries() {
    const libraries = [this.library, this.attack.library, this.phaseBanner.library];
    if (this.restoredReady) libraries.push(this.restoredLibrary);
    if (this.available.has('toss')) libraries.push(this.tossLibrary);
    if (this.available.has('blue')) libraries.push(this.blueEyesFinal.library);
    return libraries;
  }
  shaderWarmupInputs(library: CardModelLibrary, scene: ReturnType<typeof graveSceneInputs>) {
    if ([this.library, this.restoredLibrary, this.tossLibrary, this.cardEffects.library].includes(library))
      return restoredCinematicInputs(scene);
    return library === this.blueEyesFinal.library
      ? { ...scene, vectors: { ...scene.vectors, _isFade: new THREE.Vector4() } } : scene;
  }
  private cutinTemplates = new Map<number, Map<string, CardModelView>>();
  private reusable = new Set<CardModelView>();
  coinEnabled = true;
  diceEnabled = true;
  tossViewer = 0;
  onToss?: (results: NativeToss[]) => void;
  private tossTexts: Array<{ value: NativeToss; until: number }> = [];
  constructor(
    private cards: CardModelRuntime,
    base = assetURL('duel-presentation'),
    library?: CardModelLibrary,
    cutins?: SourceMonsterCutins,
    tossLibrary?: CardModelLibrary,
  ) {
    this.library = library ?? new CardModelLibrary(base, undefined, 68, 'cinematics.json.gz');
    this.tossLibrary = tossLibrary ?? new CardModelLibrary(base, this.library.io, 4, 'toss.json.gz');
    this.restoredLibrary = new CardModelLibrary(base.replace(/duel-presentation$/, 'cinematics-28'), this.library.io, 65, 'cinematics-28.json.gz');
    this.exodiaSpine = new SourceExodiaSpine(this.restoredLibrary);
    this.cutins = cutins ?? new SourceMonsterCutins();
    this.attack = new SourceAttackPresentation(base.replace(/duel-presentation$/, 'attack-presentation'), this.library.io);
    this.phaseBanner = new SourcePhaseBanner(base.replace(/duel-presentation$/, 'phase-banner-presentation'), this.library.io);
    this.blueEyesFinal = new SourceBlueEyesFinalAttack(
      new CardModelLibrary(base.replace(/duel-presentation$/, 'blue-eyes-final'), this.library.io, 5, 'blue-eyes-final.json.gz'),
      cards.group, () => cards.presentationCamera(), () => cards.presentationInputs());
    this.blueEyesFinal.onCardVisibility = (card, visible) => this.onFinalAttackCardVisibility?.(card, visible);
    this.blueEyesFinal.onCamera = offset => this.onFinalAttackCamera?.(offset);
    this.blueEyesFinal.onShake = () => this.onFinalAttackShake?.();
    this.specialFinal = new SourceSpecialFinalAttack(this.restoredLibrary,
      cards.group, () => cards.presentationCamera(), () => cards.presentationInputs());
    this.specialFinal.onCardVisibility = (card, visible) => this.onFinalAttackCardVisibility?.(card, visible);
    this.specialFinal.onCamera = offset => this.onFinalAttackCamera?.(offset);
    this.specialFinal.onShake = () => this.onFinalAttackShake?.();
    this.cardEffects = new SourceCardEffectPresentation(cards.group, () => cards.presentationInputs(),
      new CardModelLibrary(base.replace(/duel-presentation$/, 'card-effects'), this.library.io, 3, 'card-effects.json.gz'), this.restoredLibrary);
    this.cardEffects.onNegate = resolution => {
      this.chainRelations.markResolutionDisabled(resolution.chain);
      this.onCardEffectNegate?.(resolution.chain);
    };
    this.ready = deferredResource(async () => {
      await Promise.all([this.library.load(), this.attack.ready, this.phaseBanner.ready]);
      if (this.disposed) return;
      this.bindOffsets();
      this.loaded = true;
    });
  }
  private bindOffsets() {
    const document = this.library.document;
    const prefabs = { ...document.prefabs };
    for (const [name, prefab] of Object.entries(prefabs)) {
      const animations = prefab.animations.map(clip => {
        if (!clip.track || !clip.binding_root?.root_object_id) return clip;
        const offset = (cutinLayout.track_offsets as Record<string, NonNullable<typeof clip.infinite_offset>>)[clip.track];
        return offset ? { ...clip, infinite_offset: { ...offset, root: clip.binding_root.root_object_id } } : clip;
      });
      prefabs[name] = { ...prefab, animations };
    }
    this.library.document = { ...document, prefabs };
  }
  private optional = new Map<OptionalEffect, Promise<boolean>>();
  private available = new Set<OptionalEffect>();
  private minimal = false;
  private async loadOptional(kind: OptionalEffect) {
    switch (kind) {
      case 'cutin': return this.cutins.ready;
      case 'toss': return this.tossLibrary.load();
      case 'restored': return this.restoredLibrary.load();
      case 'blue': return this.blueEyesFinal.ready;
      case 'special': return this.specialFinal.ready;
      case 'exodia': return this.exodiaSpine.ready;
      case 'effects': await Promise.all([this.cardEffects.ready, this.restoredLibrary.load()]); return;
      case 'digits': {
        const base = this.restoredLibrary.base + '/';
        const digits = await this.library.io.document(base + 'pendulum-digits.json') as Record<string, { file: string }>;
        await Promise.all(Object.entries(digits).map(async ([key, entry]) => {
          if (this.disposed || this.pendulumDigits.has(key)) return;
          const texture = await this.library.io.texture(base + entry.file);
          if (this.disposed) texture.dispose();
          else this.pendulumDigits.set(key, texture);
        }));
      }
    }
  }
  private ensureLoaded(kind: OptionalEffect): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    const current = this.optional.get(kind);
    if (current) return current;
    const request = this.loadOptional(kind).then(() => {
      if (this.disposed) return false;
      this.available.add(kind);
      return true;
    }).catch(error => {
      this.optional.delete(kind);
      if (!this.disposed) this.fault(kind + ': ' + String(error));
      return false;
    });
    this.optional.set(kind, request);
    return request;
  }
  private async prepareOptional(events: Event[], state: NativeState, codes: Set<number>) {
    const requested = new Set<OptionalEffect>();
    if (this.cutinEnabled && codes.size) requested.add('cutin');
    if (this.summonEffectsEnabled && events.some(e => e.opcode === 83 || e.opcode === 62)) {
      requested.add('restored');
      if (events.some(e => e.opcode === 83)) requested.add('digits');
    }
    if (this.cardEffectsEnabled && events.some(e => e.opcode === 70 || e.opcode === 72) &&
        [...codes, ...this.chain.map(c => c.code)].some(code => (originalCardEffectCodes as readonly number[]).includes(code)))
      requested.add('effects');
    if (!this.minimal) {
      if (events.some(e => (this.coinEnabled && e.opcode === 130) || (this.diceEnabled && e.opcode === 131))) requested.add('toss');
      if (state.winner?.reason === 0x10 && this.exodiaSpine) requested.add('exodia');
      if (state.winner?.reason === 0x11 && this.restoredLibrary) requested.add('restored');
      if (events.some(e => e.opcode === 110 || e.opcode === 111)) {
        for (const code of [...codes, ...Array.from(this.addresses.values(), c => c.code)]) {
          const family = sourceFinalFamily(code);
          if (family) requested.add(family === 'BlueEyes' ? 'blue' : 'special');
        }
      }
    }
    await Promise.all([...requested].map(kind => this.ensureLoaded(kind)));
  }
  private fault(error: unknown) {
    const message = String(error);
    if (!this.faults.has(message)) console.warn('[SourceDuelCinematics]', message);
    this.faults.add(message);
  }
  setCatalog(catalog: ReadonlyMap<number, Card>) {
    this.catalog = catalog;
    this.attack.state.catalog = catalog;
  }
  seedState(state: NativeState) {
    this.seedCards(state.cards); this.attack.state.seed(state);
    this.chainRelations.sync(state);
    this.phaseBanner.seedState(state);
  }
  seedCards(cards: NativeCard[]) {
    this.addresses = new Map(cards.map(c => [`${c.controller}/${c.location}/${c.sequence}`, { ...c }]));
  }
  private data(card: NativeCard): CinematicCard {
    const p = this.catalog.get(card.code);
    return {
      ...card,
      name: card.name || p?.name || '',
      type: card.type ?? p?.type ?? 1,
      level: [card.level, card.rank, card.link].some(v => v !== undefined)
        ? Math.max(card.level ?? 0, card.rank ?? 0, card.link ?? 0) : (p?.level ?? 0) & 255,
      attribute: card.attribute ?? p?.attribute ?? 0,
      attack: card.attack ?? p?.atk,
      defense: card.defense ?? p?.def,
    };
  }
  private input(card: NativeCard): DuelCardInput {
    return { ...card, controller: card.controller as 0 | 1, id: 'cinematic:' + card.code, position: 1 };
  }
  async prepare(state: NativeState) {
    await this.ready;
    if (!this.loaded || this.disposed) return;
    const codes = new Set(state.cards.filter(c => showsCardFront(c, this.tossViewer)).map(c => c.code));
    if (state.winner?.reason === 0x10) [33396948, 7902349, 70903634, 44519536, 8124921].forEach(c => codes.add(c));
    if (state.winner?.reason === 0x11) codes.add(95308449);
    const previous = this.preparedViewer === this.tossViewer ? this.eventCursor : undefined;
    const { cursor, events } = fieldEventSuffix(state, previous);
    this.preparedViewer = this.tossViewer;
    this.eventCursor = cursor;
    for (const e of events) {
      if (!cinematicOpcodes.has(e.opcode) || e.raw.length < 10) continue;
      const raw = e.raw;
      // MSG_MOVE destination GPS ends in its battle position. A set or returned
      // card can have a known code without ever displaying the printed side.
      if (e.opcode === 50 && raw.length >= 26 && !showsCardFront({
        code: 1, controller: parseInt(raw.slice(18, 20), 16), location: parseInt(raw.slice(20, 22), 16),
        position: parseInt(raw.slice(24, 26), 16),
      }, this.tossViewer)) continue;
      codes.add(parseInt(raw.slice(8, 10) + raw.slice(6, 8) + raw.slice(4, 6) + raw.slice(2, 4), 16) & 0x7fffffff);
    }
    await this.prepareOptional(events, state, codes);
    if (this.disposed) return;
    const cards = new Map(state.cards.map(c => [c.code, c]));
    const shouldPrepare = (code: number) => {
      if (!code) return false;
      if (!this.faces.get(code)?.deref()) return true;
      if (!this.cutinEnabled || !this.cutins.has(code)) return false;
      const key = this.cutins.originalCode(code);
      return !this.budgetVictims.has(key) && !this.cutinRenderReady.has(key);
    };
    await Promise.all(
      [...codes]
        .filter(shouldPrepare)
        .map(code =>
          this.prepareCard(
            this.data(
              cards.get(code) ?? { code, name: '', controller: 0, location: 4, sequence: 2 },
            ),
          ),
        ),
    );
  }
  async prepareDeck(codes: readonly number[], notify: (done: number, total: number) => void, signal: AbortSignal) {
    await this.ready;
    signal.throwIfAborted();
    if (this.cutinEnabled && codes.length) await this.ensureLoaded('cutin');
    signal.throwIfAborted();
    const generation = ++this.deckGeneration;
    this.budgetVictims.clear();
    this.deckKeys = new Set(codes.map(code => this.cutins.originalCode(code)));
    this.trimCutins(true);
    let completed = 0; notify(completed, codes.length);
    for (const code of codes) {
      if (signal.aborted || this.disposed || generation !== this.deckGeneration) throw new DOMException('开局准备已取消', 'AbortError');
      await this.prepareCard(this.data({ code, name: '', controller: 0, location: 4, sequence: 2 }), true, signal);
      signal.throwIfAborted();
      if (this.disposed || generation !== this.deckGeneration) throw new DOMException('开局准备已取消', 'AbortError');
      this.trimCutins();
      notify(++completed, codes.length);
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
  }
  /** Non-blocking frame-budgeted deck & Cutin warmup during Turn 1 thinking (Cutin aces first). */
  async prepareDeckBackground(codes: readonly number[], signal: AbortSignal): Promise<void> {
    await this.ready;
    if (signal.aborted || this.disposed) return;
    if (this.cutinEnabled && codes.length) await this.ensureLoaded('cutin');
    signal.throwIfAborted();
    const generation = ++this.deckGeneration;
    this.budgetVictims.clear();
    this.deckKeys = new Set(codes.map(code => this.cutins.originalCode(code)));
    this.trimCutins(true);
    // Only background-warm monsters that actually have Cutins (typically 1-4 aces); ordinary card faces draw lazily on first sight.
    const cutinOnly = this.cutinEnabled ? codes.filter(code => this.cutins.has(code)) : [];
    const yieldGap = () =>
      new Promise<void>(resolve => {
        if (signal.aborted) { resolve(); return; }
        const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
        const timer = setTimeout(done, 250);
        signal.addEventListener('abort', done, { once: true });
      });
    for (const code of cutinOnly) {
      if (signal.aborted || this.disposed || generation !== this.deckGeneration) return;
      try {
        await this.prepareCutin({ code, name: '', controller: 0, location: 4, sequence: 2 }, signal);
      } catch {
        if (signal.aborted || this.disposed || generation !== this.deckGeneration) return;
      }
      if (signal.aborted || this.disposed || generation !== this.deckGeneration) return;
      this.trimCutins();
      await yieldGap();
    }
  }
  private trimCutins(deckChanged = false) {
    const sizes = this.cutins.atlasBytes;
    if (!sizes?.size) return;
    let bytes = 0;
    for (const size of sizes.values()) bytes += size;
    const active = new Set(this.spines.map(s => s.view.code));
    for (const [key, size] of sizes) {
      const obsolete = deckChanged && this.deckKeys && !this.deckKeys.has(key);
      if (!obsolete && bytes <= SourceDuelCinematics.atlasBudget && sizes.size <= 16) continue;
      if (active.has(key) || (this.prepareCutinRender && this.cutinRenderReady.has(key) && !this.warmCutins.has(key))) continue;
      const templates = this.cutinTemplates.get(key);
      if (templates && [...templates.values()].some(t => this.entries.some(e => e.view === t))) continue;
      this.warmCutins.get(key)?.dispose();
      this.warmCutins.delete(key);
      for (const template of templates?.values() ?? []) {
        this.reusable.delete(template);
        template.dispose();
      }
      this.cutinTemplates.delete(key);
      this.cutinRenderReady.delete(key);
      if (!obsolete) this.budgetVictims.add(key);
      this.cutins.evict(key);
      bytes -= size;
    }
  }
  private async prepareCard(card: NativeCard, strict = false, signal?: AbortSignal) {
    const generation = this.deckGeneration, faceGeneration = this.faceGeneration;
    const fail = (error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.fault(error);
      if (strict) throw error;
    };
    await Promise.all([
      this.cutinEnabled !== false && this.cutins.has(card.code) ? this.prepareCutin(card, signal).catch(error => { if (signal?.aborted) throw error; this.fault(error); }) : undefined,
      this.cards
        .faceTexture(this.input(card))
        .then(t => {
          if (!t || this.disposed || signal?.aborted || generation !== this.deckGeneration || faceGeneration !== this.faceGeneration || this.faces.get(card.code)?.deref() === t) return;
          const code = card.code, ref = new WeakRef(t);
          this.faces.set(code, ref);
          const invalidate = () => {
            if (this.faces.get(code) === ref) this.faces.delete(code);
            t.removeEventListener('dispose', invalidate);
          };
          t.addEventListener('dispose', invalidate);
        })
        .catch(fail),
    ]);
  }
  private async prepareCutin(card: NativeCard, signal?: AbortSignal): Promise<void> {
    const code = card.code, key = this.cutins.originalCode(code);
    const cutinGeneration = this.cutinGeneration;
    const existing = this.cutinRenderReady.get(key);
    const epoch = this.epoch, generation = this.deckGeneration;
    const check = () => {
      signal?.throwIfAborted();
      if (this.cutinEnabled === false || cutinGeneration !== this.cutinGeneration ||
          this.disposed || epoch !== this.epoch || generation !== this.deckGeneration)
        throw new DOMException('演出准备已取消', 'AbortError');
    };
    check();
    if (existing) {
      try { await existing; check(); return; }
      catch (error) {
        check();
        // Another deck may have owned the pending compile for this alias.
        if (error instanceof DOMException && error.name === 'AbortError' && this.cutinRenderReady.get(key) !== existing)
          return this.prepareCutin(card, signal);
        throw error;
      }
    }
    const pending = (async () => {
      await this.cutins.prepare(code);
      check();
      if (!this.prepareCutinRender) return;
      const view = await this.cutins.create(code);
      if (!view) { check(); throw Error('Missing cut-in ' + code); }
      const templates = new Map<string, CardModelView>();
      try {
        check();
        const textures = await this.cutins.renderTextures(code);
        check();
        // Spine allocates batches/materials as animated attachments appear.
        // Prepare their actual variants on a private view, never the visible one.
        for (let i = 0; i < 4; i++) {
          if (i) view.update(view.duration / 4);
          await this.prepareCutinRender(view, textures);
          check();
        }
        if (typeof document !== 'undefined') {
          for (const name of [
            cutinBackground(card.attribute ?? 0),
            'SummonMonster_Name_near',
            'SummonMonster_Name_far',
            'SummonMonster_Thunder_power',
          ]) {
            const prefab = this.library.document.prefabs[name],
              stage = this.stage(prefab.screen_effect),
              template = this.library.create(name, this.inputs(stage));
            templates.set(name, template);
            if (name.startsWith('SummonMonster_Name'))
              this.namebar(template, { ...this.data(card), controller: name.endsWith('near') ? 0 : 1 });
            for (const p of template.particles)
              if (!p.unsupportedModules.length) p.prepareCompile(p.source.config.InitialModule.maxNumParticles);
            template.update(0.75, stage.camera, this.inputs(stage));
            const glyphs: THREE.Texture[] = [];
            template.group.traverse(n => {
              if (n.userData.cinematicText) glyphs.push(n.userData.cinematicText.texture);
            });
            stage.warming++;
            try {
              await this.prepareCutinRender(template, glyphs);
            } finally {
              stage.warming--;
            }
            check();
            template.reset();
          }
        }
        check();
        this.cutinTemplates.set(key, templates);
        for (const template of templates.values()) this.reusable.add(template);
        this.warmCutins.set(key, view);
      } catch (error) {
        for (const template of templates.values()) template.dispose();
        view.dispose();
        throw error;
      }
    })();
    this.cutinRenderReady.set(key, pending);
    try {
      await pending;
      check();
      this.budgetVictims.delete(key);
      this.trimCutins();
    } catch (error) {
      if (this.cutinRenderReady.get(key) === pending) {
        this.cutinRenderReady.delete(key);
        if (!this.spines.some(s => s.view.code === key)) this.cutins.evict(key);
      }
      throw error;
    }
  }
  private stage(effect?: CardModelView['prefab']['screen_effect']): Stage {
    const position = effect?.cameraPosition ?? { x: 0, y: 0, z: -10 },
      angle = effect?.cameraAngle ?? { x: 0, y: 0, z: 0 };
    const key = JSON.stringify([position, angle, effect?.cameraViewType, effect?.camera2DSize]);
    let stage = this.stages.get(key);
    if (!stage) {
      const scene = new THREE.Scene(),
        root = new THREE.Group(),
        camera = effect?.cameraViewType === 0 ? new THREE.OrthographicCamera(
          -(effect.camera2DSize * this.viewport.x / this.viewport.y), effect.camera2DSize * this.viewport.x / this.viewport.y,
          effect.camera2DSize, -effect.camera2DSize,
          cutinScene.cameras.cameraDuelOverlayEffect3D.near, cutinScene.cameras.cameraDuelOverlayEffect3D.far,
        ) : new THREE.PerspectiveCamera(
          cutinScene.cameras.cameraDuelOverlayEffect3D.fov,
          this.viewport.x / this.viewport.y,
          cutinScene.cameras.cameraDuelOverlayEffect3D.near,
          cutinScene.cameras.cameraDuelOverlayEffect3D.far,
        );
      root.scale.z = -1;
      scene.add(root);
      camera.position.set(position.x, position.y, -position.z);
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler((angle.x * Math.PI) / 180, (angle.y * Math.PI) / 180, (angle.z * Math.PI) / 180, 'YXZ'),
      );
      camera.quaternion.set(-q.x, -q.y, q.z, q.w);
      camera.updateMatrixWorld(true);
      stage = { scene, root, camera, lastUsed: 0, warming: 0 };
      this.stages.set(key, stage);
    }
    return stage;
  }
  private depthScale = 1;
  setQuality(quality: 'high' | 'balanced' | 'performance' | 'low' | 'potato') {
    this.minimal = quality === 'low' || quality === 'potato';
    this.depthScale = quality === 'potato' ? 0 : quality === 'low' || quality === 'performance' ? 0.25 : quality === 'balanced' ? 0.5 : 1;
  }
  releaseIdleStageTargets(target: THREE.WebGLRenderTarget | null = null, idleMs = 0) {
    const now = performance.now();
    for (const stage of this.stages.values()) {
      if (!stage.depth || stage.warming || stage.depth === target || stage.root.children.length ||
          now - stage.lastUsed < idleMs || this.entries.some(entry => entry.stage === stage) ||
          this.spines.some(spine => spine.stage === stage)) continue;
      this.releaseRetiredDepth(stage);
      stage.depth.dispose();
      stage.depth = undefined;
    }
  }
  resetDepthInitialization() {
    for (const stage of this.stages.values()) stage.farCleared = false;
  }
  private releaseRetiredDepth(stage: Stage) {
    for (const old of stage.retired ?? []) old.dispose();
    stage.retired = undefined;
  }
  private stageDepth(stage: Stage) {
    stage.lastUsed = performance.now();
    const scale = this.depthScale ?? 1;
    const x = Math.max(1, Math.round(this.framebuffer.x * scale));
    const y = Math.max(1, Math.round(this.framebuffer.y * scale));
    if (!stage.depth || stage.depth.width !== x || stage.depth.height !== y) {
      if (stage.depth) (stage.retired ??= []).push(stage.depth);
      stage.farCleared = false;
      const depth = new THREE.WebGLRenderTarget(x, y);
      depth.depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedIntType);
      depth.depthTexture.minFilter = depth.depthTexture.magFilter = THREE.NearestFilter;
      depth.depthTexture.generateMipmaps = false;
      depth.depthTexture.compareFunction = null;
      depth.depthTexture.wrapS = depth.depthTexture.wrapT = THREE.ClampToEdgeWrapping;
      stage.depth = depth;
    }
    return stage.depth;
  }
  private inputs(stage: Stage) {
    const scene = graveSceneInputs(
      stage.camera,
      this.light,
      this.elapsed,
      this.framebuffer,
      this.shadow,
      this.stageDepth(stage).depthTexture!,
    );
    return restoredCinematicInputs(scene);
  }
  /** Called only by a real new-session entry, after the four deck models enter. */
  async startDuel() {
    await this.ready;
    if (!this.loaded || this.disposed) throw Error('Original DuelTextStart is not ready');
    if (!this.summonEffectsEnabled || this.minimal || !await this.ensureLoaded('restored')) return 0;
    try { return this.spawn('DuelTextStart', undefined, 0, undefined, this.restoredLibrary).prefab.duration; }
    catch (error) { this.fault(error); return 0; }
  }
  private specialWin(reason: number) {
    if (reason !== 0x10 && reason !== 0x11) return 0;
    const exodia = reason === 0x10;
    if (this.minimal || !this.available.has(exodia ? 'exodia' : 'restored')) return 0;
    const view = this.spawn(exodia ? 'SummonSpecialWin4027' : 'SpecialWinCommonCard01', undefined, 0, undefined, this.restoredLibrary);
    const codes = exodia ? [33396948, 7902349, 70903634, 44519536, 8124921] : [95308449];
    for (let i = 0; i < codes.length; i++) {
      const scope = view.element(exodia ? 'DummyCard' + (i ? i + 1 : '') : 'DummyCard01');
      this.front(view, scope, { code: codes[i], name: '', controller: 0, location: 0, sequence: 0 });
      if (!exodia) view.element('DummyCardModel_front', scope).traverse(node => {
        if (node instanceof THREE.Mesh) node.renderOrder = 4000;
      });
    }
    if (!exodia) for (const node of view.objects.values()) if (node.name === 'White') node.visible = false;
    return view.prefab.duration;
  }
  private showPendulum() {
    const scales = this.pendulumTargets;
    const view = this.spawn('SummonPendulum01', 4, 0, undefined, this.restoredLibrary);
    const scope = view.element('SummonPendulumShowCard');
    scales.forEach((card, i) => {
      this.front(view, view.element('DummyCard0' + (i + 1), scope), card);
      const print = this.catalog.get(card.code),
        scale = i ? card.rscale ?? (print?.level ?? 0) >>> 16 & 255 : card.lscale ?? (print?.level ?? 0) >>> 24 & 255;
      const prefix = i ? 'RPendulumNum00' : 'LPendulumNum00';
      for (const suffix of ['', 'A']) {
        if (scale < 10) {
          this.hide(view, prefix + 'Ones' + suffix, scope); this.hide(view, prefix + 'Tens' + suffix, scope);
          this.setPendulumDigit(view, view.element(prefix + 'Digit' + suffix, scope), i, scale);
        } else {
          this.hide(view, prefix + 'Digit' + suffix, scope);
          this.setPendulumDigit(view, view.element(prefix + 'Tens' + suffix, scope), i, 1);
          this.setPendulumDigit(view, view.element(prefix + 'Ones' + suffix, scope), i, scale - 10);
        }
      }
    });
    const gate = this.restoredLibrary.create('SummonPendulumScaleSet', this.cards.presentationInputs());
    this.cards.group.add(gate.group);
    if (scales[0].controller !== 0) gate.group.rotation.y = Math.PI;
    this.pendulumGate = { view: gate, time: 0, clock: 0, meshTextures:new SourceCinematicMeshTextures(gate) };
    this.pendulumTargets = [];
    return 4;
  }
  private pendulumGate?: { view: CardModelView; time: number; clock: number; meshTextures: SourceCinematicMeshTextures };
  get requiresFieldDepth() { return this.pendulumGate?.view.requiresSceneDepth ?? false; }
  private pendulumDigits = new Map<string, THREE.Texture>();
  private setPendulumDigit(view: CardModelView, node: THREE.Object3D, side: number, value: number) {
    const texture = this.pendulumDigits.get((side ? 'R' : 'L') + value);
    if (!texture) throw Error('Missing original pendulum scale texture ' + side + '/' + value);
    view.setTextureWithin(node, texture, '_MainTex');
  }
  private spawn(name: string, life?: number, start = 0, prepared?: CardModelView, library = this.library) {
    const prefab = library.document.prefabs[name];
    if (!prefab) throw Error('Missing source cinematic ' + name);
    const stage = this.stage(prefab.screen_effect),
      view = prepared ?? library.create(name, this.inputs(stage));
    if (prepared) view.reset();
    for (const sprite of prefab.sprites ?? []) {
      const order = (cutinLayout.renderers as Record<string, { sortingOrder: number }>)[sprite.object]?.sortingOrder;
      const mesh = view.objects.get(sprite.node)?.userData.visualObject as THREE.Mesh | undefined;
      if (mesh && order !== undefined) mesh.renderOrder = 3000 + order;
    }
    const entry: Entry = { view, stage, life: life ?? prefab.duration, time: start, start };
    try {
      if (name === 'SummonSpecialWin4027') entry.exodia = this.exodiaSpine.attach(view);
      else if (library === this.restoredLibrary) entry.meshTextures = new SourceCinematicMeshTextures(view);
      if (start > 0) {
        view.seek(start); // Skip intermediate resolve frames without simulation.
        view.update(0, stage.camera, this.inputs(stage), entry.exodia?.update);
      }
    } catch (error) {
      entry.exodia?.dispose();
      entry.meshTextures?.dispose();
      view.dispose();
      throw error;
    }
    stage.root.add(view.group);
    for (const d of view.deferred) this.gaps.set(d.path, d.modules);
    this.entries.push(entry);
    this.history.push({ kind: this.previewing ? 'preview' : 'core', name, time: this.elapsed });
    this.history = this.history.slice(-24);
    for (const sound of prefab.audio ?? [])
      if (sound.start >= start)
        this.later(sound.start - start, () => {
          if (this.entries.some(e => e.view === view))
            void fieldSoundPlayer.playSound(
              sound.name,
              1,
              () => !this.disposed && this.entries.some(e => e.view === view),
              { scaled: true },
            );
        }, view);
    return view;
  }
  private face(view: CardModelView, node: THREE.Object3D, card: NativeCard, property = '_MainTex') {
    const texture = this.faces.get(card.code)?.deref();
    if (texture) view.setTextureWithin(node, texture, property);
    else if (card.code) {
      const epoch = this.epoch;
      void this.cards.faceTexture(this.input(card)).then(face => {
        if (face && epoch === this.epoch && this.entries.some(entry => entry.view === view))
          view.setTextureWithin(node, face, property);
      }).catch(error => this.fault(error));
    }
  }
  private front(view: CardModelView, scope: THREE.Object3D, card: NativeCard) {
    const front = view.element('DummyCardModel_front', scope);
    // TimelineHelper.RefreshCardFace replaces the placeholder material; additive
    // overlays keep their authored material and only receive the face texture.
    view.replaceFront(this.cards.presentationMaterial(card.code), front);
    this.face(view, front, card);
  }
  private hide(view: CardModelView, label: string, scope?: THREE.Object3D) {
    view.hideElement(label, scope);
  }
  private later(delay: number, run: () => void, view?: CardModelView) {
    this.pending.push({ time: this.elapsed + delay, run, view });
  }
  private remove(view: CardModelView) {
    if (this.summon?.view === view) this.summon = undefined;
    this.entries.find(e=>e.view===view)?.exodia?.dispose();
    this.entries.find(e=>e.view===view)?.meshTextures?.dispose();
    if (this.reusable.has(view)) view.group.removeFromParent();
    else view.dispose();
    this.entries = this.entries.filter(e => e.view !== view);
    if (this.reusable.has(view)) this.trimCutins(true);
  }
  private number(view: CardModelView, letter: string, side: string, n: number) {
    const prefix = 'ChainNum' + letter + side + '_',
      digits = this.library.document.chain_digits!;
    if (n < 10) {
      this.hide(view, prefix + 'Ones');
      this.hide(view, prefix + 'Tens');
      view.setSprite(view.element(prefix + 'Digit'), digits[n]);
    } else {
      this.hide(view, prefix + 'Digit');
      view.setSprite(view.element(prefix + 'Ones'), digits[n % 10]);
      view.setSprite(view.element(prefix + 'Tens'), digits[Math.floor(n / 10) % 10]);
    }
  }
  private showChain(resolve?: number) {
    const plan = chainPlan(this.chain.length, resolve);
    if (!plan) return 0;
    const view = this.spawn(plan.name, undefined, plan.start),
      letters = ['D', 'C', 'B', 'A'];
    if (resolve === undefined && plan.count >= 4)
      for (const side of ['L', 'R']) {
        view.muteTrack(side + 'CardLightSetScaleC03', true);
        view.muteTrack(side + 'CardLightSetScaleC04', false);
      }
    if (plan.start) this.hide(view, 'ResolveTextSet');
    for (let i = 0; i < plan.layers; i++) {
      const card = this.chain[plan.count - 1 - i],
        letter = letters[i],
        side = card.controller === 0 ? 'L' : 'R',
        other = side === 'L' ? 'R' : 'L';
      this.hide(view, `ChainCardSet${letter}${other}Offset`);
      this.front(view, view.element(`DummyChainCard${letter}${side}`), card);
      this.number(view, letter, side, plan.count - i);
      if (i > 0) {
        const newer = this.chain[plan.count - i],
          next = letters[i - 1];
        for (const [from, to] of [
          ['L', 'R'],
          ['R', 'L'],
        ])
          if (card.controller === newer.controller || (newer.controller === 0 ? from === 'L' : from === 'R'))
            this.hide(view, `ChainStraight${letter}${from}to${next}${to}`);
      }
    }
    if (resolve === undefined && plan.count === 3) {
      for (const s of ['L', 'R']) {
        this.hide(view, 'ChainCardSetA' + s + 'Offset');
        this.hide(view, 'ChainStraightA' + s + 'toB' + (s === 'L' ? 'R' : 'L'));
      }
    }
    if (resolve === undefined && plan.count >= 3) {
      this.later(0.0166, () => void fieldSoundPlayer.playSound('SE_DUELCHAIN_STACK02', 1, undefined, { scaled: true }));
      this.later(
        0.767,
        () =>
          void fieldSoundPlayer.playSound(
            'SE_DUEL_CHAIN_NUMEFF_0' + (plan.count === 3 ? 1 : plan.count === 4 ? 2 : 3),
            1,
            undefined,
            { scaled: true },
          ),
      );
    }
    return view.prefab.duration - plan.start;
  }
  private showMaterials(kind: SummonKind, card: CinematicCard) {
    const materials = this.materials.slice(),
      count = materials.length,
      plan = materialPlan(kind, count, card.level ?? 1, this.resolvingCode);
    const view = this.spawn(plan.main),
      strong = view.prefab.track_labels?.StrongSummon ?? 3.5,
      start = view.prefab.track_labels?.StartCard ?? 3.5;
    let unit: CardModelView | undefined;
    if (plan.unit) {
      const library = this.restoredLibrary.document?.prefabs[plan.unit] ? this.restoredLibrary : this.library;
      unit = this.spawn(plan.unit, Math.min(strong, library.document.prefabs[plan.unit].duration), 0, undefined, library);
      for (let i = 0; i < Math.min(count, plan.maximum); i++) {
        this.front(unit, unit.element('DummyCard' + String(i + 1).padStart(2, '0')), materials[i]);
        if (kind === 'synchro')
          this.hide(unit, `Synchro${(materials[i].type ?? 0) & 0x1000 ? '01' : '00'}Card0${i + 1}`);
      }
    }
    this.summon = { view, unit, strong };
    if (kind === 'fusion') {
      if (count > 0 && [48130397, 74063034, 74063035].includes(this.resolvingCode)) {
        this.hide(view, 'BlackNormal');
        view.element('BlackSSummon').visible = true;
      }
      for (const label of ['CardModel', 'PostFusion']) this.face(view, view.element(label), card, '_CardFrameA');
      const assign = (label: string, amount: number, from: number) => {
        for (let i = 0; i < Math.min(amount, 6); i++)
          if (materials[from + i])
            this.face(view, view.element(label), materials[from + i], '_CardFrame' + 'ABCDEF'[i]);
      };
      if (count < 5) {
        assign('FusionCard01', count, 0);
        if (count > 1) assign('FusionCard02', count, 0);
      } else {
        for (let i = 0; i < Math.min(count, 6); i++) assign('FusionCard0' + (i + 1), 1, i);
        if (count === 5) assign('FusionCardAll', 5, 0);
      }
    } else {
      const cap = { synchro: 'Synchro', xyz: 'XYZ', link: 'Link', ritual: 'Ritual' }[kind];
      const scope = kind === 'xyz' ? view.root : view.element('Summon' + cap + 'Post' + cap),
        dummy = view.element('DummyCard' + cap, scope);
      this.front(view, dummy, card);
      if (kind !== 'xyz') this.face(view, view.element('DummyCard' + cap + 'Add', scope), card);
      if (kind === 'synchro') {
        const tuner =
            materials.filter(m => (m.type ?? 0) & 0x1000).reduce((n, m) => n + (m.level ?? 0), 0) ||
            (materials[0]?.level ?? 0),
          non = (card.level ?? 0) - tuner;
        for (let i = 1; i < 12; i++) {
          const suffix = String(i).padStart(2, '0');
          if (i !== non) {
            this.hide(view, 'NumberNonTuner' + suffix);
            this.hide(view, 'SynchroStarLevel' + suffix);
          }
          if (i !== tuner) this.hide(view, 'NumberTuner' + suffix);
        }
        const circle = (card.level ?? 0) < 5 ? 1 : (card.level ?? 0) < 9 ? 2 : 3;
        for (let i = 1; i <= 3; i++) if (i !== circle) this.hide(view, 'SynchroCircle0' + i);
      }
      if (kind === 'ritual' && count < 4) {
        const keep = count === 1 ? 1 : count === 2 ? 2 : 3;
        for (let i = 1; i <= 3; i++) if (i !== keep) this.hide(view, 'RitualTrailIn0' + i);
      }
      if (kind === 'ritual' && count === 4) this.hide(view, 'RitualTrailIn02');
      if (kind === 'ritual' && count === 5) this.hide(view, 'RitualTrailIn01');
      if (kind === 'link') this.linkMarkers(view, card);
    }
    this.materials = [];
    this.later(start, () => {
      view.samplePose(start);
      const cap = { fusion: 'Fusion', synchro: 'Synchro', xyz: 'XYZ', link: 'Link', ritual: 'Ritual' }[kind];
      const scope = ['synchro', 'link', 'ritual'].includes(kind)
        ? view.element('Summon' + cap + 'Post' + cap)
        : view.root;
      const dummy = view.element(kind === 'fusion' ? 'PostFusionPosDummy' : 'DummyCard' + cap, scope);
      view.group.updateWorldMatrix(true, true);
      const stage = this.entries.find(e => e.view === view)?.stage;
      if (!stage) return;
      const position = stage.root.worldToLocal(dummy.getWorldPosition(new THREE.Vector3())),
        q = new THREE.Quaternion();
      for (let n: THREE.Object3D | null = dummy; n && n !== stage.root; n = n.parent) q.premultiply(n.quaternion);
      const euler = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      q.setFromEuler(new THREE.Euler(-euler.x, euler.y + Math.PI, -euler.z, 'YXZ'));
      const type = card.type ?? 0,
        level = card.level ?? 0,
        heavy = level > 6 || (!!(type & 0x800000) && level > 3) || (!!(type & 0x4000000) && level > 2);
      if (!this.previewing) this.cards.prepareSummonOrigin(this.input(card), position, q, heavy);
    }, view);
    if (this.cutinEnabled && this.cutins.has(card.code))
      this.later(start, () => {
        void this.showCutin(card).catch(e => this.fault(e));
      }, view);
    // StartCardSequence owns the final field flight; reserve the original
    // cut-in interval before NativeDuelPlayback starts the landing move.
    return start + (this.cutinEnabled && this.cutins.has(card.code) ? 1.6 : 0.5);
  }
  /** TimelineHelper's left-down branch seeks this summon only, then releases its message wait. */
  skipSummon(): boolean {
    const summon = this.summon,
      entry = summon && this.entries.find(e => e.view === summon.view);
    if (!summon || !entry || this.previewing || entry.time >= summon.strong) return false;
    const advance = summon.strong - entry.time;
    if (summon.unit && this.entries.some(e => e.view === summon.unit)) this.remove(summon.unit);
    this.pending = this.pending.filter(p => {
      if (p.view === summon.unit || (p.view === summon.view && p.time < this.elapsed + advance)) return false;
      if (p.view === summon.view) p.time -= advance;
      return true;
    });
    entry.time = summon.strong;
    summon.view.seek(summon.strong);
    fieldSoundPlayer.resetSESource();
    this.onSummonSkip?.(advance);
    return true;
  }
  private linkMarkers(view: CardModelView, card: NativeCard) {
    const print = this.catalog.get(card.code),
      rating = card.level ?? 1;
    let remaining = print?.def ?? 0;
    for (let trail = 1; trail <= Math.min(rating, 3); trail++) {
      const scope = view.element('LinkTrailIn0' + trail),
        need = rating > (trail === 1 ? 5 : trail === 2 ? 4 : 3) ? 2 : 1;
      let found = 0;
      for (const [bit, n] of [
        [128, 2],
        [64, 1],
        [8, 4],
        [1, 6],
        [2, 7],
        [4, 8],
        [32, 5],
        [256, 3],
      ]) {
        if (found < need && remaining & bit) {
          remaining -= bit;
          found++;
        } else {
          this.hide(view, 'LinkTrailG0' + n, scope);
          this.hide(view, `Marker0${trail}_0${n}`);
        }
      }
    }
  }
  private async showCutin(card: CinematicCard) {
    if (!this.cutinEnabled || !this.cutins.has(card.code)) return 0;
    const epoch = this.epoch, generation = this.cutinGeneration,
      warm = this.warmCutins.get(this.cutins.originalCode(card.code)),
      spine = warm && !this.spines.some(s => s.view === warm) ? warm : await this.cutins.create(card.code);
    if (!spine) return 0;
    if (!this.cutinEnabled || generation !== this.cutinGeneration || epoch !== this.epoch || this.disposed) {
      this.releaseCutin(spine);
      return 0;
    }
    spine.reset();
    const stage = this.stage(spine.screenEffect);
    stage.root.add(spine.group);
    this.spines.push({ view: spine, stage, time: 0 });
    fieldBgmPlayer.playBgmKeyCard();
    const templates = this.cutinTemplates.get(this.cutins.originalCode(card.code)),
      background = cutinBackground(card.attribute ?? 0),
      name = 'SummonMonster_Name_' + (card.controller === 0 ? 'near' : 'far');
    this.spawn(background, 1.6, 0, templates?.get(background));
    const prepared = templates?.get(name),
      bar = this.spawn(name, 1.6, 0, prepared);
    const textKey = JSON.stringify([card.name, card.type, card.level, card.attack, card.defense]);
    if (!prepared || prepared.root.userData.cutinTextKey !== textKey) this.namebar(bar, card);
    this.spawn('SummonMonster_Thunder_power', 1.6, 0, templates?.get('SummonMonster_Thunder_power'));
    return 1.6;
  }
  private namebar(view: CardModelView, card: CinematicCard) {
    view.restoreHiddenElements();
    view.root.userData.cutinTextKey = JSON.stringify([card.name, card.type, card.level, card.attack, card.defense]);
    const link = !!((card.type ?? 0) & 0x4000000),
      xyz = !!((card.type ?? 0) & 0x800000),
      level = card.level ?? 0;
    if (link && level >= 1 && level <= 6 && this.library.document.link_digits) {
      view.setSprite(view.element('LINK1', view.element('Icon_LINK')), this.library.document.link_digits[level - 1]);
    }
    for (const label of ['Icon_Level', 'Icon_Level_Odd', 'Icon_Rank', 'Icon_Rank_Odd', 'Icon_LINK']) {
      const keep = link ? 'Icon_LINK' : (xyz ? 'Icon_Rank' : 'Icon_Level') + (level % 2 ? '_Odd' : '');
      if (label !== keep) this.hide(view, label);
      else if (!link) {
        const scope = view.element(label);
        for (let i = level + 1; i < 14; i++) this.hide(view, 'Icon' + i, scope);
      }
    }
    this.text(view, 'Monster_Name_TMP', card.name, 34);
    this.text(view, 'Monster_Para', `ATK ${card.attack ?? '?'}${link ? '' : ` DEF ${card.defense ?? '?'}`}`, 16);
  }
  private text(view: CardModelView, label: string, value: string, size: number) {
    const node = view.element(label),
      existing = node.userData.cinematicText,
      canvas = existing ? (existing.texture.image as HTMLCanvasElement) : document.createElement('canvas');
    const source = view.prefab.labels?.find(l => l.node === node.userData.sourceObjectId)?.tree;
    const rect = (cutinLayout.labels as Record<string, { size: number[] }>)[node.userData.sourceObjectId]?.size;
    const height = rect?.[1] ?? (source?.m_FontSize ?? size) * 0.1 * (source?.m_CharacterSize ?? 1),
      width = rect?.[0] ?? height * 12;
    canvas.width = 2048;
    canvas.height = Math.max(64, Math.ceil((canvas.width * height) / width));
    const context = canvas.getContext('2d')!;
    context.font = `${rect ? ((source?.m_fontSize ?? size) * 0.1 * canvas.height) / height : canvas.height * 0.7}px MDSourceUI, sans-serif`;
    context.fillStyle = 'white';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(value, canvas.width / 2, canvas.height / 2, canvas.width);
    if (existing) {
      existing.texture.needsUpdate = true;
      return;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.name = 'BrowserText:' + label;
    mesh.renderOrder = 3021;
    node.add(mesh);
    // Browser glyphs follow the original TMP node and Timeline; the glyph
    // rasterizer is deliberately recorded as a web adaptation in diagnostics.
    node.userData.cinematicText = { texture, material, geometry: mesh.geometry };
  }
  event(event: Event, state: NativeState, next?: Event) {
    if (!this.loaded || this.disposed) return 0;
    if (event.index >= 0 && this.previewing) this.clear();
    const toss = nativeToss(event);
    if (toss) {
      try { return this.showToss(toss); }
      catch (error) { this.fault(error); this.showTossText(toss); return 0; }
    }
    const b = [5, 50, 70, 72, 83, 110, 111].includes(event.opcode)
      ? Uint8Array.from(event.raw.match(/../g) ?? [], v => parseInt(v, 16)) : new Uint8Array(0),
      v = new DataView(b.buffer);
    const gps = (i: number) => ({ controller: b[i], location: b[i + 1], sequence: b[i + 2], position: b[i + 3] });
    const code = b.length >= 5 ? v.getUint32(1, true) & 0x7fffffff : 0;
    const card = (at: number) =>
      this.data({ ...gps(at), code, name: state.cards.find(c => c.code === code)?.name ?? '' });
    try {
      if (event.opcode === 5) return this.specialWin(b[2]);
      if (event.opcode === 83 && this.chain.length === 0 && [4, 256].includes(state.phase)) {
        for (let i = 0; i < b[1]; i++) {
          const address = gps(2 + i * 4), known = this.addresses.get(addressKey(address));
          if (known && address.location === 8 && [0, 4].includes(address.sequence) &&
              !((address.position ?? 0) & 10) && (known.type ?? this.catalog.get(known.code)?.type ?? 0) & 0x1000000)
            this.pendulumTargets.push({ ...this.data(known), ...address });
        }
        if (this.pendulumTargets.length === 2 && this.pendulumTargets[0].controller === this.pendulumTargets[1].controller) {
          if (!this.summonEffectsEnabled || !this.available.has('restored') || !this.available.has('digits')) {
            this.pendulumTargets = [];
            return 0;
          }
          return this.showPendulum();
        }
      }
      const specialBattle = this.handlesBattle(event);
      this.attack.event(event);
      if (event.opcode === 110) {
        const source = this.addresses.get(addressKey(gps(1)));
        const family = sourceFinalFamily(source?.code ?? 0);
        this.blueEyesFinalSelected = !this.minimal && !!family && this.available.has(family === 'BlueEyes' ? 'blue' : 'special') &&
          this.attack.inspect().active.some(banner => banner.name === 'DuelFinalBlow' && !banner.ending);
      }
      if ([10, 41, 112].includes(event.opcode)) this.blueEyesFinalSelected = false;
      if (event.opcode === 111) {
        this.blueEyesFinalSelected = false;
        if (specialBattle) {
          const source = this.addresses.get(addressKey(gps(1)))!,
            model = this.cards.presentationCards().find(c => addressKey(c) === addressKey(source))!,
            origin = this.cards.interactionAnchor(model.id)!.position.clone(),
            to = gps(14), targetCard = this.cards.presentationCards().find(c => addressKey(c) === addressKey(to)),
            target = to.location ? this.cards.interactionAnchor(targetCard!.id)!.position.clone()
              : new THREE.Vector3(0, 15, source.controller === 0 ? 25 : -25);
          const family = sourceFinalFamily(source.code)!;
          if (family === 'BlueEyes') {
            this.blueEyesFinal.play(source, origin, target, this.faces.get(source.code)?.deref(), this.cards.presentationBack(model.id));
            return next?.opcode === 91 ? blueEyesFinalTiming.hit : blueEyesFinalTiming.complete;
          }
          const timing = this.specialFinal.play(family, source, origin, target, this.faces.get(source.code)?.deref(), this.cards.presentationBack(model.id));
          return next?.opcode === 91 ? timing.hit : timing.end;
        }
      }
      this.chainRelations.event(event);
      if (event.opcode === 40 || event.opcode === 41) return this.phaseBanner.event(event);
      const swap = nativeCardSwap(event);
      if (swap) swapMappedCards(this.addresses, swap, (card, move) => ({ ...card, ...move.to, code: move.code }));
      if (event.opcode === 50 && b.length === 17) {
        const from = gps(5),
          to = gps(9),
          reason = v.getUint32(13, true),
          source = this.addresses.get(`${from.controller}/${from.location}/${from.sequence}`);
        this.addresses.delete(`${from.controller}/${from.location}/${from.sequence}`);
        this.addresses.set(`${to.controller}/${to.location}/${to.sequence}`, card(9));
        if (from.location !== to.location && reason & 8 && !(from.location & 128))
          this.materials.push({ ...this.data(source ?? card(5)), reason });
        if (to.location === 4 && from.location !== 4 && to.position & 5) {
          const target = card(9),
            kind = materialKind(target.type ?? 0, this.materials[0]?.reason ?? reason);
          if (reason & 0x800 && kind && this.materials.length) {
            if (this.summonEffectsEnabled) return this.showMaterials(kind, target);
            this.materials = [];
            if (this.cutinEnabled && this.cutins.has(code)) {
              void this.showCutin(target).catch(e => this.fault(e));
              return 1.6;
            }
            return 0;
          }
          if ((from.location === 2 || reason & 0x800) && this.cutinEnabled && this.cutins.has(code)) {
            void this.showCutin(target).catch(e => this.fault(e));
            return 1.6;
          }
        }
      } else if (event.opcode === 70) this.chain.push(card(5));
      else if (event.opcode === 71) return this.showChain();
      else if (event.opcode === 72) {
        this.resolvingCode = this.chainRelations.activationCode(b[1]) ?? 0;
        this.chainResolveDelay = this.showChain(b[1]);
        if (!this.cardEffectsEnabled || !this.available.has('effects') || !(originalCardEffectCodes as readonly number[]).includes(this.resolvingCode)) return this.chainResolveDelay;
        const coreIndex = event.coreIndex ?? event.index;
        const following = (state.fieldEvents ?? []).filter(e => (e.coreIndex ?? e.index) > coreIndex);
        const cards = this.cards.presentationCards(),
          resolution = this.chainRelations.resolution(b[1], cards, following);
        if (!resolution) return this.chainResolveDelay;
        const target = cards.find(c => resolution.targets[0] && addressKey(c) === addressKey(resolution.targets[0])),
          targetPosition = target && this.cards.interactionAnchor(target.id)?.position.clone();
        return this.chainResolveDelay + this.cardEffects.resolve({ ...resolution, enabled: true, targetPosition }, this.chainResolveDelay);
      }
      else if (event.opcode === 74) {
        this.resolvingCode = 0;
        this.chain = [];
        this.materials = [];
      }
    } catch (e) {
      this.fault(e);
    }
    return 0;
  }
  private showTossText(toss: NativeToss) {
    this.tossTexts.push({ value: toss, until: this.elapsed + 3 });
    this.onToss?.(this.tossTexts.map(t => t.value));
  }
  private showToss(toss: NativeToss) {
    const coin = toss.kind === 'coin', life = coin ? 3 : 2;
    const text = () => this.showTossText(toss);
    if (this.minimal || !this.available.has('toss') || !(coin ? this.coinEnabled : this.diceEnabled)) { text(); return 0; }
    // LocalPlayer controls colors/models, while wire player remains absolute in the text.
    const side = toss.player === this.tossViewer ? 0 : 1;
    const variant = Math.floor(Math.random() * 2) + 1; // Original cosmetic variation, never a result roll.
    const epoch = this.epoch;
    void fieldSoundPlayer.playSound(coin ? 'SE_COIN_THROW' : 'SE_DICE_ROLL', 1, () => !this.disposed && epoch === this.epoch, { scaled: true });
    toss.values.forEach((value, i) => {
      const view = this.spawn(coin ? `DuelCoinToss118000${variant}` : side ? 'DuelDiceEn' : 'DuelDice', life, 0, undefined, this.tossLibrary);
      view.group.position.x = -(toss.values.length - 1) * (coin ? 8 : 5) + i * (coin ? 16 : 10);
      if (coin) {
        const target = view.element(side ? 'Red' : 'Blue');
        target.visible = true;
        view.hideElement(side ? 'Blue' : 'Red');
        if (value === 0) this.later(1.2, () => target.rotation.set(0, Math.PI, 0));
      } else {
        const [x, y, z] = diceAngles[value - 1];
        view.element('DiceNumber').rotation.set(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180, 'ZXY');
      }
      this.later(coin ? 2 : 0.6, () => {
        void fieldSoundPlayer.playSound(coin ? value ? 'SE_COIN_DECIDE' : 'SE_COIN_DECIDE_02' : 'SE_DICE_DECIDE', 1,
          () => !this.disposed && this.entries.some(e => e.view === view), { scaled: true });
      });
    });
    this.later(coin ? 2 : 0.6, text);
    return life;
  }
  async preview(kind: string, state: NativeState, count = 2, code = 89631139, side = 0, stop?: number) {
    this.clear();
    const epoch = this.epoch;
    await this.ready;
    if (!this.loaded || epoch !== this.epoch) return;
    this.previewing = true;
    if (kind === 'toss-recorded') {
      if (!this.minimal && (this.coinEnabled || this.diceEnabled)) await this.ensureLoaded('toss');
      if (epoch !== this.epoch || this.disposed) return;
      this.previewStop = stop === undefined ? undefined : this.elapsed + Math.max(0, stop);
      this.tossViewer = side;
      const toss = state.fieldEvents?.map(nativeToss).filter(t => t !== null).at(-1);
      if (toss) this.showToss(toss);
      return;
    }
    const target = this.data({ code, name: '', controller: side, location: 4, sequence: 2, position: 1 });
    const codes = [...new Set([code, ...state.cards.filter(c => c.code).map(c => c.code)])];
    const materials = Array.from({ length: count }, (_, i) =>
      this.data({
        ...target,
        code: codes[i % codes.length],
        type: i === 0 ? 0x1001 : 1,
        level: i === 0 ? 2 : Math.max(1, (target.level ?? 8) - 2),
      }),
    );
    if (this.cutinEnabled) await this.ensureLoaded('cutin');
    if (this.summonEffectsEnabled) await this.ensureLoaded('restored');
    await Promise.all([target, ...materials].map(c => this.prepareCard(c)));
    if (epoch !== this.epoch || this.disposed) return;
    this.previewStop = stop === undefined ? undefined : this.elapsed + Math.max(0, stop);
    try {
      if (kind === 'cutin') await this.showCutin(target);
      else if (kind === 'chain-stack' || kind === 'chain-resolve') {
        this.chain = Array.from({ length: Math.max(2, count) }, (_, i) => ({
          ...materials[i % materials.length],
          controller: (i + side) % 2,
        }));
        this.showChain(kind === 'chain-resolve' ? this.chain.length : undefined);
      } else {
        this.materials = materials;
        target.level = kind === 'link' ? Math.min(count, 6) : 8;
        this.showMaterials(kind as SummonKind, target);
      }
    } catch (e) {
      this.fault(e);
    }
  }
  update(dt: number) {
    if (this.disposed || !this.loaded) return;
    if (this.previewStop !== undefined) dt = Math.max(0, Math.min(dt, this.previewStop - this.elapsed));
    if (dt === 0) return;
    this.elapsed += dt;
    this.attack.update(dt);
    this.cardEffects.update(dt, () => this.cards.presentationCamera());
    this.phaseBanner.update(dt);
    this.blueEyesFinal.update(dt);
    this.specialFinal.update(dt);
    if (this.pendulumGate) {
      const gate = this.pendulumGate; gate.time += dt;
      const loop = (gate.view.prefab as typeof gate.view.prefab & { loop_track_clips: Array<{ start: number; duration: number; native_end_margin: number }> }).loop_track_clips[0];
      if (gate.time < 3.5 && gate.clock > loop.start + loop.duration - loop.native_end_margin) {
        gate.clock = loop.start; gate.view.seek(loop.start);
      }
      for (const sound of gate.view.prefab.audio ?? []) if (sound.start >= gate.clock && sound.start < gate.clock + dt)
        void fieldSoundPlayer.playSound(sound.name, 1, () => !!this.pendulumGate, { scaled: true });
      gate.view.update(dt, this.cards.presentationCamera(), this.cards.presentationInputs());
      gate.clock += dt;
      if (gate.time >= 4) { gate.meshTextures.dispose(); gate.view.dispose(); this.pendulumGate = undefined; }
    }
    const visibleTexts = this.tossTexts.filter(t => t.until > this.elapsed);
    if (visibleTexts.length !== this.tossTexts.length) {
      this.tossTexts = visibleTexts;
      this.onToss?.(visibleTexts.map(t => t.value));
    }
    const due = this.pending.filter(p => p.time <= this.elapsed);
    this.pending = this.pending.filter(p => p.time > this.elapsed);
    for (const p of due)
      try {
        p.run();
      } catch (e) {
        this.fault(e);
      }
    for (const e of [...this.entries]) {
      e.time += dt;
      if (e.time >= e.life) {
        this.remove(e.view);
        continue;
      }
      e.view.update(dt, e.stage.camera, this.inputs(e.stage), e.exodia?.update);
    }
    for (const s of [...this.spines]) {
      s.time += dt;
      if (s.time >= s.view.duration) {
        this.releaseCutin(s.view);
        this.spines = this.spines.filter(v => v !== s);
        this.trimCutins(true);
      } else s.view.update(dt);
    }
  }
  private fitCutinBackgroundParticles(view: CardModelView, aspect: number) {
    if (!view.name.startsWith('SummonMonster_Bg')) return;
    for (const particle of view.particles) {
      const mesh = particle.renderObject;
      if (!mesh || !particle.source.path.endsWith('/flame_re')) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      const nativeAspect = (box.max.x - box.min.x) / (box.max.y - box.min.y);
      // The original border mesh is authored for 16:9. Keep its overscan in X
      // on wider web viewports, without stretching the monster or changing alpha.
      mesh.scale.x = Math.max(1, aspect / nativeAspect);
      mesh.updateMatrixWorld(true);
    }
  }
  render(renderer: THREE.WebGLRenderer) {
    renderer.getSize(this.viewport);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    const target = renderer.getRenderTarget();
    sourceFramebufferSize(renderer, this.framebuffer);
    try {
      this.releaseIdleStageTargets(target, STAGE_IDLE_MS);
      for (const stage of this.stages.values()) {
        if (stage.root.children.length) {
          if (stage.camera instanceof THREE.PerspectiveCamera) stage.camera.aspect = this.viewport.x / this.viewport.y;
          else {
            const halfHeight = (stage.camera.top - stage.camera.bottom) / 2;
            stage.camera.left = -halfHeight * this.viewport.x / this.viewport.y;
            stage.camera.right = halfHeight * this.viewport.x / this.viewport.y;
          }
          stage.camera.updateProjectionMatrix();
          const inputs = this.inputs(stage);
          if (this.depthScale === 0 && !stage.farCleared) {
            clearFarDepth(renderer, stage.depth!);
            stage.farCleared = true;
          }
          for (const e of this.entries) if (e.stage === stage) e.view.updateScene(inputs);
          this.releaseRetiredDepth(stage);
          // Three allocates the framebuffer on first bind. A stage with no depth readers
          // only needs the input descriptor while constructing its materials.
          const hidden = this.hiddenStageMeshes ??= [];
          let needsDepth = false;
          stage.root.traverseVisible(o => {
            if (!(o instanceof THREE.Mesh)) return;
            const materials = Array.isArray(o.material) ? o.material : [o.material];
            const reads = materials.some(m => m.visible && m.userData.requiresSceneDepth);
            if (reads) needsDepth = true;
            if (reads || materials.every(m => !m.visible || !m.depthWrite)) hidden.push(o);
          });
          if (needsDepth && this.depthScale !== 0) {
            try {
              for (const o of hidden) o.visible = false;
              renderer.setRenderTarget(stage.depth!);
              renderer.clear(true, true, false);
              renderer.render(stage.scene, stage.camera);
            } finally {
              for (const o of hidden) o.visible = true;
              hidden.length = 0;
              renderer.setRenderTarget(target);
            }
          } else hidden.length = 0;
          for (const e of this.entries) if (e.stage === stage) {
            applyRestoredSpriteScalers(e.view, stage.camera, stage.root);
            this.fitCutinBackgroundParticles(e.view, this.viewport.x / this.viewport.y);
          }
          renderer.clearDepth();
          renderer.render(stage.scene, stage.camera);
        }
      }
    } finally {
      renderer.setRenderTarget(target);
      renderer.autoClear = autoClear;
    }
    this.blueEyesFinal.render(renderer);
    this.specialFinal.render(renderer);
    this.attack.render(renderer);
    this.phaseBanner.render(renderer);
  }
  inspect() {
    return {
      toss: { coinEnabled: this.coinEnabled, diceEnabled: this.diceEnabled, viewer: this.tossViewer,
        results: this.tossTexts.map(t => t.value) },
      ready: this.loaded,
      attack: this.attack.inspect(),
      cardEffects: this.cardEffects.inspect(),
      phaseBanner: this.phaseBanner.inspect(),
      blueEyesFinal: this.blueEyesFinal.inspect(),
      specialFinal: this.specialFinal.inspect(),
      pendulum: this.pendulumGate && { time: this.pendulumGate.time, clock: this.pendulumGate.clock, name: this.pendulumGate.view.name },
      active: this.entries.map(e => ({
        name: e.view.name,
        time: e.time,
        life: e.life,
        exodia: e.exodia?.inspect(), meshTextures:e.meshTextures?.inspect(),
        particles: e.view.particles.reduce((n, p) => n + p.inspect().count, 0),
      })),
      cutins: this.spines.map(s => s.view.inspect()),
      availableCutins: this.cutins.available(),
      chain: this.chain.length,
      materials: this.materials.length,
      pending: this.pending.length,
      faults: [...this.faults],
      deferred: [...this.gaps].map(([path, modules]) => ({ path, modules })),
      webText: 'Canvas glyphs on original TMP nodes',
      history: this.history,
    };
  }
  clear() {
    this.eventCursor = undefined;
    this.summon = undefined;
    this.attack.clear();
    this.cardEffects.clear();
    this.phaseBanner.clear();
    this.blueEyesFinal.clear();
    this.specialFinal.clear();
    this.blueEyesFinalSelected = false;
    this.chainRelations.clear();
    this.chainResolveDelay = 0;
    this.tossTexts = [];
    this.onToss?.([]);
    this.epoch++;
    this.cards.clearSummonOrigins();
    for (const e of this.entries) this.remove(e.view);
    this.entries = [];
    for (const s of this.spines) this.releaseCutin(s.view);
    this.spines = [];
    this.trimCutins(true);
    this.pending = [];
    this.materials = [];
    this.chain = [];
    this.resolvingCode = 0;
    this.pendulumTargets = [];
    this.pendulumGate?.meshTextures.dispose(); this.pendulumGate?.view.dispose(); this.pendulumGate = undefined;
    this.previewing = false;
    this.previewStop = undefined;
  }
  private releaseCutin(view: SourceCutinView) {
    if ([...this.warmCutins.values()].includes(view)) view.group.removeFromParent();
    else view.dispose();
  }
  dispose() {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;
    for (const view of this.warmCutins.values()) view.dispose();
    this.warmCutins.clear();
    for (const view of this.reusable) view.dispose();
    this.reusable.clear();
    this.cutinTemplates.clear();
    this.cutinRenderReady.clear();
    this.budgetVictims.clear();
    this.library.dispose();
    this.tossLibrary.dispose();
    this.attack.dispose();
    this.cardEffects.dispose();
    this.phaseBanner.dispose();
    this.blueEyesFinal.dispose();
    this.specialFinal.dispose();
    for (const texture of this.pendulumDigits.values()) texture.dispose();
    this.pendulumDigits.clear();
    this.restoredLibrary.dispose();
    this.cutins.dispose();
    this.shadow.dispose();
    this.faces.clear();
    for (const s of this.stages.values()) { this.releaseRetiredDepth(s); s.depth?.dispose(); }
    this.stages.clear();
  }
}
