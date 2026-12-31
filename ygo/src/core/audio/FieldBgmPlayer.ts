import { assetURL } from "../resources/ResourceConfig";
import { acquireResourceObjectURL } from '../resources/ResourceLoader';
import { DEFAULT_FIXED_BGM_SET_ID, getBgmSetById } from './BgmCatalog';
import bgmContract from '../../../assets/audio/bgm/source-contract.json' with { type: 'json' };

export type BgmSelectionMode = 'balanced' | 'player' | 'opponent' | 'fixed';

export interface DuelBgmSettings {
  mode: BgmSelectionMode;
  fixedSetId: string;
}

export interface ResolvedDuelBgm {
  tracks: string[];
  sourceMat: string;
  sourceSide: 'player' | 'opponent' | 'fixed';
  setId?: string;
}

const BGM_SETTINGS_STORAGE_KEY = 'mdpro3-bgm-settings';
const BGM_SETTINGS_EVENT = 'mdpro3-duel:bgm-settings-changed';
const VALID_BGM_MODES = new Set<BgmSelectionMode>(['balanced', 'player', 'opponent', 'fixed']);
const SILENT_UNLOCK_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export type BgmPreviewStatus = 'idle' | 'loading' | 'playing' | 'error';

function readPreference(key: string): string | null {
  try { return typeof window === 'undefined' ? null : window.localStorage?.getItem(key) ?? null; }
  catch { return null; }
}

function writePreference(key: string, value: string): void {
  try { if (typeof window !== 'undefined') window.localStorage?.setItem(key, value); }
  catch { /* Storage may be blocked in an embedded game. Keep the in-memory settings. */ }
}

function defaultFixedSetId(): string {
  return typeof DEFAULT_FIXED_BGM_SET_ID === 'string' && DEFAULT_FIXED_BGM_SET_ID ? DEFAULT_FIXED_BGM_SET_ID : 'std_03';
}

export function normalizeDuelBgmSettings(input: unknown): DuelBgmSettings {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const mode = typeof raw.mode === 'string' && VALID_BGM_MODES.has(raw.mode as BgmSelectionMode)
    ? (raw.mode as BgmSelectionMode)
    : 'balanced';
  const candidateId = typeof raw.fixedSetId === 'string' ? raw.fixedSetId : '';
  const validFixed = candidateId && (typeof getBgmSetById !== 'function' || Boolean(getBgmSetById(candidateId)));
  return {
    mode,
    fixedSetId: validFixed ? candidateId : defaultFixedSetId(),
  };
}

const tracks = (index: number) => ['NORMAL', 'KEYCARD', 'CLIMAX'].map(kind => `BGM_DUEL_${kind}_${String(index).padStart(2, '0')}`);
/** AudioManager.GetBgmsByFieldId: source probability and ordered field lists. */
export function sourceFieldBgms(matName: string, random: () => number = Math.random): string[] {
  const id = Number(matName.substring(4, 7));
  if (random() < bgmContract.rateChance) return [...bgmContract.rate];
  const mapped = (bgmContract.fields as Record<string, number>)[id];
  if (mapped) return tracks(mapped);
  const choices = id === 8 ? Object.values(bgmContract.colosseum) : id === 18 ? Object.values(bgmContract.cyberse) : undefined;
  if (choices) return [...choices[Math.floor(random() * choices.length)]];
  const special = (bgmContract.special as Record<string, string[]>)[id];
  if (special) return [...special];
  return tracks(bgmContract.common[Math.floor(random() * bgmContract.common.length)]);
}

/**
 * Resolve the duel BGM track set according to user selection mode:
 * - 'balanced' (default): 50% opponent field / 50% player field
 * - 'player': always player (near) field
 * - 'opponent': always opponent (far) field
 * - 'fixed': user-selected BGM set (keeps its Normal -> KeyCard -> Climax progression)
 */
export function resolveDuelBgms(
  nearMat: string,
  farMat?: string,
  settings?: Partial<DuelBgmSettings>,
  random: () => number = Math.random,
): ResolvedDuelBgm {
  const normalized = normalizeDuelBgmSettings(settings);
  if (normalized.mode === 'fixed' && typeof getBgmSetById === 'function') {
    const fixedSet = getBgmSetById(normalized.fixedSetId);
    if (fixedSet && fixedSet.tracks.length > 0) {
      return {
        tracks: [...fixedSet.tracks],
        sourceMat: nearMat,
        sourceSide: 'fixed',
        setId: fixedSet.id,
      };
    }
  }
  const hasFar = typeof farMat === 'string' && farMat.length > 0;
  let sourceSide: 'player' | 'opponent' = 'player';
  if (normalized.mode === 'opponent' && hasFar) {
    sourceSide = 'opponent';
  } else if (normalized.mode === 'balanced' && hasFar) {
    sourceSide = random() < 0.5 ? 'opponent' : 'player';
  }
  const sourceMat = sourceSide === 'opponent' && hasFar ? farMat! : nearMat;
  return {
    tracks: sourceFieldBgms(sourceMat, random),
    sourceMat,
    sourceSide,
  };
}

export class FieldBgmPlayer {
  private static instance: FieldBgmPlayer;

  private currentMatId: string = 'Mat_001';
  private currentFarMatId: string = '';
  private currentSourceMat: string = 'Mat_001';
  private currentSourceSide: 'player' | 'opponent' | 'fixed' = 'player';
  private bgmSettings: DuelBgmSettings = normalizeDuelBgmSettings(undefined);
  private currentBgmName: string = '';
  private desiredBgmName = '';
  private activeBgmName = '';
  private previewTrackName = '';
  private previewSavedBgm = '';
  private previewStatus: BgmPreviewStatus = 'idle';
  private pendingBgm?: { name: string; url: string; release?: () => void };
  private releaseActive?: () => void;
  private deferredBgm = '';
  private playToken = 0;
  private disposed = false;
  private bgmState: 0 | 1 | 2 = 0; // 0: Normal, 1: KeyCard, 2: Climax
  private isUnlocked: boolean = false;
  private hasBlessedAudio: boolean = false;
  private isMuted: boolean = false;

  // 原厂 SettingServant.cs: BgmVol 默认 0.7f
  private masterVolume: number = 0.7;

  // 全局唯一受控音频实例 (对齐原厂 AudioManager.cs 中的 private static AudioSource bgm)
  private audio: HTMLAudioElement | null = null;
  private loadToken: number = 0;
  private transitionToken: number = 0;
  private fadeAnimationId: number | null = null;

  private currentBgms: string[] = [];
  private reserved?: { key: string; resolved: ResolvedDuelBgm };
  private listeners = new Set<() => void>();

  private reservationKey(nearMat: string, farMat?: string): string {
    return `${nearMat}|${farMat ?? ''}|${this.bgmSettings.mode}|${this.bgmSettings.fixedSetId}`;
  }

  public reserveDuelBgm(nearMat: string, farMat?: string): string[] {
    if (farMat) this.currentFarMatId = farMat;
    const key = this.reservationKey(nearMat, farMat);
    if (this.reserved?.key !== key) {
      this.reserved = { key, resolved: resolveDuelBgms(nearMat, farMat, this.bgmSettings) };
    }
    return [...this.reserved.resolved.tracks];
  }

  private loopFrame: number | null = null;
  private unlockHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private storageHandler: ((event: StorageEvent) => void) | null = null;
  private onPlayHandler: (() => void) | null = null;
  private onPlayingHandler: (() => void) | null = null;
  private onErrorHandler: (() => void) | null = null;
  private onTimeUpdateHandler: (() => void) | null = null;

  private constructor() {
    this.restoreStoredSettings();
    this.initSingleAudio();
    this.setupGestureUnlock();
    this.setupVisibilityLifecycle();
    this.setupStorageSync();
    if (typeof window !== 'undefined') {
      (window as any).__BGM_PLAYER__ = this;
    }
  }

  public static getInstance(): FieldBgmPlayer {
    if (!this.instance) {
      this.instance = new FieldBgmPlayer();
    }
    return this.instance;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        console.warn('[FieldBgmPlayer] Listener failed', error);
      }
    }
  }

  private cancelLoopFrame(): void {
    if (this.loopFrame !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.loopFrame);
    }
    this.loopFrame = null;
  }

  /**
   * 初始化唯一全局音频实例
   */
  private initSingleAudio(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this.audio = new Audio();
    this.audio.loop = false;
    const loop = () => {
      if (!this.audio || this.audio.paused) { this.loopFrame = null; return; }
      this.updateLoop();
      this.loopFrame = window.requestAnimationFrame(loop);
    };
    this.onPlayHandler = () => {
      if (!this.audio || this.audio.paused || this.suspended) return;
      if (this.fadeAnimationId === null && this.audio.volume === 0 && this.masterVolume > 0 && this.activeBgmName) {
        this.audio.volume = this.masterVolume;
      }
      if (this.loopFrame === null && typeof window.requestAnimationFrame === 'function') {
        this.loopFrame = window.requestAnimationFrame(loop);
      }
    };
    this.onPlayingHandler = () => {
      if (this.activeBgmName) this.hasBlessedAudio = true;
      if (this.previewTrackName && this.activeBgmName === this.previewTrackName && this.previewStatus !== 'playing') {
        this.previewStatus = 'playing';
        this.notify();
      }
    };
    this.onErrorHandler = () => {
      if (this.previewTrackName && this.activeBgmName === this.previewTrackName && this.previewStatus !== 'error') {
        this.previewStatus = 'error';
        this.notify();
      }
    };
    this.onTimeUpdateHandler = () => this.updateLoop();
    this.audio.addEventListener('play', this.onPlayHandler);
    this.audio.addEventListener('playing', this.onPlayingHandler);
    this.audio.addEventListener('error', this.onErrorHandler);
    this.audio.addEventListener('timeupdate', this.onTimeUpdateHandler);
    this.audio.preload = 'none';
    this.audio.volume = 0;
  }

  /**
   * 恢复本地保存的音量、静音与选曲偏好
   */
  private restoreStoredSettings(): void {
    try {
      const storedVol = readPreference('mdpro3_bgm_volume');
      if (storedVol !== null) {
        const val = parseFloat(storedVol);
        if (!isNaN(val) && val >= 0 && val <= 1) {
          this.masterVolume = val;
        }
      }
      const storedMute = readPreference('mdpro3_bgm_muted');
      if (storedMute !== null) {
        this.isMuted = storedMute === 'true';
      }
      const storedSettings = readPreference(BGM_SETTINGS_STORAGE_KEY);
      if (storedSettings !== null) {
        this.bgmSettings = normalizeDuelBgmSettings(JSON.parse(storedSettings));
      }
    } catch (error) {
      console.warn('[FieldBgmPlayer] Could not read preferences', error);
    }
  }

  private setupStorageSync(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const onStorage = (event: StorageEvent) => {
      if (this.disposed) return;
      if (event.key === BGM_SETTINGS_STORAGE_KEY) {
        try {
          const parsed = normalizeDuelBgmSettings(event.newValue ? JSON.parse(event.newValue) : undefined);
          if (parsed.mode !== this.bgmSettings.mode || parsed.fixedSetId !== this.bgmSettings.fixedSetId) {
            this.bgmSettings = parsed;
            this.reserved = undefined;
            this.notify();
          }
        } catch (error) {
          console.warn('[FieldBgmPlayer] Could not sync BGM settings', error);
        }
      } else if (event.key === 'mdpro3_bgm_volume' && event.newValue !== null) {
        const val = parseFloat(event.newValue);
        if (Number.isFinite(val) && val >= 0 && val <= 1 && Math.abs(val - this.masterVolume) > 1e-4) {
          const wasSilent = this.masterVolume === 0;
          this.masterVolume = val;
          if (wasSilent !== (this.masterVolume === 0)) this.syncPlayback();
          else if (this.audio && !this.suspended && this.fadeAnimationId === null) {
            this.audio.volume = this.masterVolume;
          }
          this.notify();
        }
      } else if (event.key === 'mdpro3_bgm_muted' && event.newValue !== null) {
        const muted = event.newValue === 'true';
        if (muted !== this.isMuted) {
          this.isMuted = muted;
          this.syncPlayback();
          this.notify();
        }
      }
    };
    this.storageHandler = onStorage;
    window.addEventListener('storage', onStorage);
  }

  private removeUnlockListeners(): void {
    if (!this.unlockHandler || typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return;
    window.removeEventListener('pointerdown', this.unlockHandler, true);
    window.removeEventListener('keydown', this.unlockHandler, true);
    window.removeEventListener('click', this.unlockHandler, true);
    this.unlockHandler = null;
  }

  private blessAudioElement(): void {
    if (!this.audio || this.hasBlessedAudio || this.activeBgmName || this.audio.src) return;
    if (typeof HTMLAudioElement === 'undefined' || !(this.audio instanceof HTMLAudioElement)) return;
    const audio = this.audio;
    try {
      audio.volume = 0;
      audio.src = SILENT_UNLOCK_WAV;
      const playRes = audio.play();
      if (playRes && typeof playRes.then === 'function') {
        void playRes.then(() => {
          this.hasBlessedAudio = true;
          if (audio === this.audio && !this.activeBgmName) {
            audio.pause();
            audio.removeAttribute?.('src');
            audio.load?.();
          }
        }, () => {
          if (audio === this.audio && !this.activeBgmName) {
            audio.removeAttribute?.('src');
            audio.load?.();
          }
        });
      }
    } catch {
      // Ignore environments with stub Audio elements
    }
  }

  private setupGestureUnlock(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    if (this.unlockHandler || this.disposed) return;
    const unlock = () => {
      this.isUnlocked = true;
      this.removeUnlockListeners();
      if (this.audio && this.activeBgmName) {
        if (this.audio.paused) this.playAudio();
      } else {
        this.blessAudioElement();
      }
    };
    this.unlockHandler = unlock;
    window.addEventListener('pointerdown', unlock, { once: true, passive: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true, capture: true });
    window.addEventListener('click', unlock, { once: true, passive: true, capture: true });
  }

  private setupVisibilityLifecycle(): void {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    const onVisibilityChange = () => this.syncPlayback();
    this.visibilityHandler = onVisibilityChange;
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  private hostVisible = true;
  public setHostVisible(visible: boolean): void {
    if (this.hostVisible === visible) return;
    this.hostVisible = visible;
    this.syncPlayback();
  }

  private get suspended() {
    return this.disposed || !this.hostVisible || this.isMuted || this.masterVolume === 0 || (typeof document !== 'undefined' && document.hidden);
  }

  private syncPlayback() {
    if (this.disposed) return;
    if (this.suspended) {
      this.playToken++;
      this.transitionToken++;
      this.cancelFadeAnimation();
      this.cancelLoopFrame();
      if (this.audio) {
        this.audio.volume = 0;
        this.audio.pause();
        if (!this.currentBgmName) this.clearSource();
      }
    } else if (this.deferredBgm) {
      this.switchBgm(this.deferredBgm);
    } else if (this.pendingBgm) {
      this.commitPendingBgm(this.transitionToken);
    } else if (this.audio && this.currentBgmName) {
      this.audio.volume = this.masterVolume;
      if (this.audio.paused) this.playAudio();
    }
  }

  private clearSource() {
    if (this.audio && this.activeBgmName) {
      this.audio.removeAttribute?.('src');
      this.audio.load?.();
    }
    this.releaseActive?.();
    this.releaseActive = undefined;
    this.activeBgmName = '';
  }

  public getBgmIndexByMat(matName: string): number | undefined {
    return (bgmContract.fields as Record<string, number>)[Number(matName.substring(4, 7))];
  }

  private trackForStage(tracksList: readonly string[], state: 0 | 1 | 2): string {
    if (!tracksList.length) return '';
    if (state === 0) return tracksList[0];
    if (state === 1) return tracksList[Math.min(1, tracksList.length - 1)];
    return tracksList[Math.min(2, tracksList.length - 1)];
  }

  public playBgmNormal(matName: string, farMatName?: string): void {
    this.previewTrackName = '';
    this.previewSavedBgm = '';
    this.previewStatus = 'idle';
    this.currentMatId = matName;
    if (farMatName) this.currentFarMatId = farMatName;
    const effectiveFar = farMatName ?? (this.currentFarMatId || undefined);
    const key = this.reservationKey(matName, effectiveFar);
    const resolved = this.reserved?.key === key
      ? this.reserved.resolved
      : resolveDuelBgms(matName, effectiveFar, this.bgmSettings);
    this.reserved = undefined;
    this.currentBgms = [...resolved.tracks];
    this.currentSourceMat = resolved.sourceMat;
    this.currentSourceSide = resolved.sourceSide;
    this.bgmState = this.currentBgms.length === 1 ? 2 : 0;
    this.switchBgm(this.currentBgms[0]);
    this.notify();
  }

  public playBgmKeyCard(): void {
    if (this.bgmState > 0) return;
    this.bgmState = this.currentBgms.length === 2 ? 2 : 1;
    if (this.currentBgms.length > 1) {
      const target = this.currentBgms[1];
      if (this.previewTrackName) {
        this.previewSavedBgm = target;
      } else {
        this.switchBgm(target);
      }
      this.notify();
    }
  }

  public playBgmClimax(): void {
    if (this.bgmState === 2) return;
    this.bgmState = 2;
    if (this.currentBgms.length >= 2) {
      const target = this.currentBgms[Math.min(2, this.currentBgms.length - 1)];
      if (this.previewTrackName) {
        this.previewSavedBgm = target;
      } else {
        this.switchBgm(target);
      }
      this.notify();
    }
  }

  public getBgmSettings(): DuelBgmSettings {
    return { ...this.bgmSettings };
  }

  public setBgmSettings(next: Partial<DuelBgmSettings>, options?: { applyNow?: boolean }): DuelBgmSettings {
    const normalized = normalizeDuelBgmSettings({ ...this.bgmSettings, ...next });
    const changed = normalized.mode !== this.bgmSettings.mode || normalized.fixedSetId !== this.bgmSettings.fixedSetId;
    this.bgmSettings = normalized;
    if (changed) this.reserved = undefined;

    if (typeof window !== 'undefined') {
      try {
        writePreference(BGM_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
        if (typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent(BGM_SETTINGS_EVENT, { detail: normalized }));
        }
      } catch (error) {
        console.warn('[FieldBgmPlayer] Could not save BGM settings', error);
      }
    }

    if (options?.applyNow) {
      const hasDuelPlayback = Boolean(
        this.previewTrackName
          ? (this.previewSavedBgm || this.currentBgms.length > 0)
          : (this.desiredBgmName || this.currentBgmName || this.deferredBgm || this.currentBgms.length > 0),
      );
      if (hasDuelPlayback) {
        const resolved = resolveDuelBgms(
          this.currentMatId,
          this.currentFarMatId || undefined,
          this.bgmSettings,
        );
        this.currentBgms = [...resolved.tracks];
        this.currentSourceMat = resolved.sourceMat;
        this.currentSourceSide = resolved.sourceSide;
        const target = this.trackForStage(this.currentBgms, this.bgmState);
        if (target) {
          if (this.previewTrackName) {
            this.previewSavedBgm = target;
          } else {
            this.switchBgm(target);
          }
        }
      }
    }

    this.notify();
    return { ...this.bgmSettings };
  }

  /**
   * 试听指定 BGM 曲目；若当前正在播放对局 BGM，会在停止试听后无缝恢复。
   */
  public previewTrack(trackName: string): void {
    if (this.disposed || !trackName) return;
    if (!this.previewTrackName) {
      this.previewSavedBgm =
        this.desiredBgmName ||
        this.currentBgmName ||
        this.deferredBgm ||
        this.trackForStage(this.currentBgms, this.bgmState);
    }
    this.previewTrackName = trackName;
    this.previewStatus = 'loading';
    this.isUnlocked = true;
    this.removeUnlockListeners();
    if (this.isMuted) {
      this.isMuted = false;
      writePreference('mdpro3_bgm_muted', 'false');
    }
    if (this.masterVolume === 0) {
      this.masterVolume = 0.5;
      writePreference('mdpro3_bgm_volume', this.masterVolume.toFixed(2));
    }
    if (this.activeBgmName === trackName && this.currentBgmName === trackName &&
        !this.pendingBgm && !this.deferredBgm &&
        this.audio && !this.audio.paused && !this.audio.ended) {
      this.loadToken++;
      this.desiredBgmName = trackName;
      this.previewStatus = 'playing';
      this.notify();
      return;
    }
    const directUrl = assetURL(`audio/bgm/${trackName}.ogg`);
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(directUrl)) {
      // Stream directly inside the user click gesture so preview starts immediately via HTTP Range without waiting for a full 6MB Blob download.
      this.loadToken++;
      this.deferredBgm = '';
      this.desiredBgmName = trackName;
      this.switchReadyBgm(trackName, directUrl);
    } else {
      this.switchBgm(trackName);
    }
    this.notify();
  }

  /**
   * 停止试听；默认自动切回试听前的对局 BGM（若有）。
   */
  public stopPreview(restoreDuelBgm = true): void {
    if (!this.previewTrackName) return;
    const restore = this.previewSavedBgm;
    this.previewTrackName = '';
    this.previewSavedBgm = '';
    this.previewStatus = 'idle';
    if (restoreDuelBgm && restore && !this.disposed) {
      this.switchBgm(restore);
    } else {
      this.stopBgm();
    }
    this.notify();
  }

  public getPreviewTrackName(): string {
    return this.previewTrackName;
  }

  public getPreviewStatus(): BgmPreviewStatus {
    return this.previewStatus;
  }

  public getCurrentSourceSide(): 'player' | 'opponent' | 'fixed' {
    return this.currentSourceSide;
  }

  public getCurrentSourceMat(): string {
    return this.currentSourceMat;
  }

  public getCurrentFarMatId(): string {
    return this.currentFarMatId;
  }

  private updateLoop(): void {
    if (!this.audio) return;
    const loop = (bgmContract.loops as Record<string, { start: number; end: number }>)[this.activeBgmName];
    if (loop) {
      if (this.audio.currentTime > loop.end) this.audio.currentTime = loop.start;
      return;
    }
    const duration = this.audio.duration;
    if (!Number.isFinite(duration) || duration <= 1) return;
    if (this.audio.currentTime > duration - 1) this.audio.currentTime = 0;
  }

  /**
   * 停止播放音乐 (对齐 AudioManager.cs#StopBGM，0.5s 缓动静音淡出)
   */
  public stopBgm(): void {
    this.loadToken++;
    this.playToken++;
    this.deferredBgm = '';
    this.desiredBgmName = '';
    this.previewTrackName = '';
    this.previewSavedBgm = '';
    this.previewStatus = 'idle';
    this.pendingBgm?.release?.();
    this.currentBgmName = '';
    this.pendingBgm = undefined;
    if (!this.audio) {
      this.notify();
      return;
    }
    this.cancelFadeAnimation();
    const token = ++this.transitionToken;

    if (this.audio.paused || this.suspended) {
      this.audio.pause();
      this.cancelLoopFrame();
      this.clearSource();
      this.notify();
      return;
    }
    const startVol = this.audio.volume;
    const startTime = performance.now();
    const duration = 500; // 0.5s 原厂淡出

    const fadeStep = () => {
      if (!this.audio || this.transitionToken !== token) return;
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1.0, elapsed / duration);
      this.audio.volume = this.isMuted ? 0 : Math.min(this.masterVolume, startVol) * (1 - progress);

      if (progress < 1.0) {
        this.fadeAnimationId = window.requestAnimationFrame(fadeStep);
      } else {
        this.audio.pause();
        this.clearSource();
        this.cancelLoopFrame();
        this.fadeAnimationId = null;
      }
    };

    this.fadeAnimationId = window.requestAnimationFrame(fadeStep);
    this.notify();
  }

  /**
   * 原厂标准平滑切歌 (Fade-Out 0.15s -> Swap Source -> Fade-In 0.15s)
   * 单一实例内顺序执行，保证绝无重叠可能！
   */
  private switchBgm(bgmName: string): void {
    if (this.disposed) return;
    const req = ++this.loadToken;
    this.desiredBgmName = bgmName;
    this.deferredBgm = '';
    if (this.pendingBgm) {
      this.pendingBgm.release?.();
      this.pendingBgm = undefined;
      this.currentBgmName = this.activeBgmName;
      this.transitionToken++;
      this.cancelFadeAnimation();
      if (this.audio) this.audio.volume = this.suspended ? 0 : this.masterVolume;
    }
    if (this.suspended) {
      this.deferredBgm = bgmName;
      return;
    }
    const targetUrl = assetURL(`audio/bgm/${bgmName}.ogg`);
    void acquireResourceObjectURL(targetUrl).then(({ url, release }) => {
      if (this.loadToken !== req) release();
      else this.switchReadyBgm(bgmName, url, release);
    }, error => {
      if (this.loadToken !== req) return;
      console.warn('[MDPro3 resources] BGM load failed', error);
      if (/^https?:\/\//i.test(targetUrl)) {
        this.switchReadyBgm(bgmName, targetUrl);
      }
    });
  }

  private playAudio(): void {
    if (!this.audio || !this.isUnlocked || this.suspended || !this.currentBgmName || !this.activeBgmName) return;
    const token = ++this.playToken;
    const audio = this.audio;
    void audio.play().then(() => {
      // A late start must never pause a newer track on the same element.
      if (this.suspended || this.audio !== audio) {
        audio.pause();
        return;
      }
      this.hasBlessedAudio = true;
      if (this.fadeAnimationId === null && audio.volume === 0 && this.masterVolume > 0) {
        audio.volume = this.masterVolume;
      }
      if (this.previewTrackName && this.activeBgmName === this.previewTrackName && this.previewStatus !== 'playing') {
        this.previewStatus = 'playing';
        this.notify();
      }
    }, error => {
      if (token !== this.playToken) return;
      if (error?.name === 'NotAllowedError') {
        this.isUnlocked = false;
        this.hasBlessedAudio = false;
        this.setupGestureUnlock();
      } else {
        console.warn('[FieldBgmPlayer] Playback failed', error);
        if (this.previewTrackName && this.activeBgmName === this.previewTrackName) {
          this.previewStatus = 'error';
          this.notify();
        }
      }
    });
  }

  private switchReadyBgm(bgmName: string, targetUrl: string, release?: () => void): void {
    if (!this.audio && !this.disposed) this.initSingleAudio();
    if (!this.audio || (this.activeBgmName === bgmName && this.currentBgmName === bgmName && !this.audio.paused && !this.pendingBgm)) {
      if (this.audio && !this.suspended && this.fadeAnimationId === null && this.audio.volume === 0 && this.masterVolume > 0) {
        this.audio.volume = this.masterVolume;
      }
      release?.();
      return;
    }
    this.pendingBgm?.release?.();
    this.pendingBgm = { name: bgmName, url: targetUrl, release };
    this.currentBgmName = bgmName;
    const token = ++this.transitionToken;
    this.cancelFadeAnimation();
    this.notify();
    if (this.suspended) return;

    if (this.audio.paused || this.audio.volume <= 0.01) {
      this.commitPendingBgm(token);
      return;
    }
    const volume = this.audio.volume, start = performance.now();
    const fadeOut = () => {
      if (!this.audio || this.transitionToken !== token) return;
      const progress = Math.min(1, (performance.now() - start) / 150);
      this.audio.volume = this.isMuted ? 0 : Math.min(volume, this.masterVolume) * (1 - progress);
      if (progress < 1) this.fadeAnimationId = window.requestAnimationFrame(fadeOut);
      else this.commitPendingBgm(token);
    };
    this.fadeAnimationId = window.requestAnimationFrame(fadeOut);
  }

  private commitPendingBgm(token: number): void {
    if (!this.audio || !this.pendingBgm || this.transitionToken !== token) return;
    if (this.suspended) return;
    const { url, name, release } = this.pendingBgm;
    this.playToken++;
    this.audio.pause();
    this.audio.src = url;
    this.releaseActive?.();
    this.releaseActive = release;
    this.audio.currentTime = 0;
    this.audio.volume = 0;
    this.activeBgmName = name;
    this.pendingBgm = undefined;
    this.playAudio();
    this.startFadeIn(token, 150);
  }

  private startFadeIn(token: number, duration: number): void {
    const start = performance.now();
    const fadeIn = () => {
      if (!this.audio || this.transitionToken !== token) return;
      const progress = Math.min(1, (performance.now() - start) / duration);
      this.audio.volume = this.isMuted ? 0 : this.masterVolume * progress;
      this.fadeAnimationId = progress < 1 ? window.requestAnimationFrame(fadeIn) : null;
    };
    this.fadeAnimationId = window.requestAnimationFrame(fadeIn);
  }

  private cancelFadeAnimation(): void {
    if (this.fadeAnimationId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.fadeAnimationId);
      this.fadeAnimationId = null;
    }
  }

  /**
   * 设置主 BGM 音量 (0.0 ~ 1.0) 并持久化
   */
  public setVolume(vol: number): void {
    if (!Number.isFinite(vol)) return;
    const wasSilent = this.masterVolume === 0;
    this.masterVolume = Math.max(0, Math.min(1, vol));
    writePreference('mdpro3_bgm_volume', this.masterVolume.toFixed(2));
    if (wasSilent !== (this.masterVolume === 0)) this.syncPlayback();
    else if (this.audio && !this.suspended && this.fadeAnimationId === null) {
      this.audio.volume = this.masterVolume;
    }
    this.notify();
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  /**
   * 切换静音
   */
  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    writePreference('mdpro3_bgm_muted', String(this.isMuted));
    this.syncPlayback();
    this.notify();
    return this.isMuted;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loadToken++;
    this.transitionToken++;
    this.cancelFadeAnimation();
    this.cancelLoopFrame();
    this.removeUnlockListeners();
    if (this.visibilityHandler && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.storageHandler && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', this.storageHandler);
      this.storageHandler = null;
    }
    this.playToken++;
    this.deferredBgm = '';
    this.desiredBgmName = '';
    this.previewTrackName = '';
    this.previewSavedBgm = '';
    this.previewStatus = 'idle';
    this.pendingBgm?.release?.();
    this.currentBgmName = '';
    this.pendingBgm = undefined;
    this.reserved = undefined;
    this.listeners.clear();
    if (typeof window !== 'undefined' && (window as any).__BGM_PLAYER__ === this) {
      delete (window as any).__BGM_PLAYER__;
    }
    if (this.audio) {
      if (this.onPlayHandler) this.audio.removeEventListener('play', this.onPlayHandler);
      if (this.onPlayingHandler) this.audio.removeEventListener('playing', this.onPlayingHandler);
      if (this.onErrorHandler) this.audio.removeEventListener('error', this.onErrorHandler);
      if (this.onTimeUpdateHandler) this.audio.removeEventListener('timeupdate', this.onTimeUpdateHandler);
      this.onPlayHandler = null;
      this.onPlayingHandler = null;
      this.onErrorHandler = null;
      this.onTimeUpdateHandler = null;
      this.audio.pause();
      this.clearSource();
      this.audio = null;
    }
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public getCurrentBgmName(): string {
    return this.currentBgmName;
  }

  public getCurrentMatId(): string {
    return this.currentMatId;
  }
}

export const fieldBgmPlayer = FieldBgmPlayer.getInstance();
