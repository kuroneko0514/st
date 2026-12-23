import { assetURL } from "../resources/ResourceConfig";
import { acquireResourceObjectURL } from '../resources/ResourceLoader';
import bgmContract from '../../../assets/audio/bgm/source-contract.json' with { type: 'json' };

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

export class FieldBgmPlayer {
  private static instance: FieldBgmPlayer;

  private currentMatId: string = 'Mat_001';
  private currentBgmName: string = '';
  private activeBgmName = '';
  private pendingBgm?: { name: string; url: string; release?: () => void };
  private releaseActive?: () => void;
  private deferredBgm = '';
  private playToken = 0;
  private disposed = false;
  private bgmState: 0 | 1 | 2 = 0; // 0: Normal, 1: KeyCard, 2: Climax
  private isUnlocked: boolean = false;
  private isMuted: boolean = false;

  // 原厂 SettingServant.cs: BgmVol 默认 0.7f
  private masterVolume: number = 0.7;

  // 全局唯一受控音频实例 (对齐原厂 AudioManager.cs 中的 private static AudioSource bgm)
  private audio: HTMLAudioElement | null = null;
  private loadToken: number = 0;
  private transitionToken: number = 0;
  private fadeAnimationId: number | null = null;

  private currentBgms: string[] = [];
  private reserved?: { mat: string; tracks: string[] };
  public reserveDuelBgm(mat: string): string[] {
    if (this.reserved?.mat !== mat) this.reserved = { mat, tracks: sourceFieldBgms(mat) };
    return [...this.reserved.tracks];
  }
  private loopFrame: number | null = null;
  private unlockHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private onPlayHandler: (() => void) | null = null;
  private onTimeUpdateHandler: (() => void) | null = null;

  private constructor() {
    this.restoreStoredSettings();
    this.initSingleAudio();
    this.setupGestureUnlock();
    this.setupVisibilityLifecycle();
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
      if (this.loopFrame === null && typeof window.requestAnimationFrame === 'function') {
        this.loopFrame = window.requestAnimationFrame(loop);
      }
    };
    this.onTimeUpdateHandler = () => this.updateLoop();
    this.audio.addEventListener('play', this.onPlayHandler);
    this.audio.addEventListener('timeupdate', this.onTimeUpdateHandler);
    this.audio.preload = 'none';
    this.audio.volume = 0;
  }

  /**
   * 恢复本地保存的音量与静音偏好
   */
  private restoreStoredSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      const storedVol = localStorage.getItem('mdpro3_bgm_volume');
      if (storedVol !== null) {
        const val = parseFloat(storedVol);
        if (!isNaN(val) && val >= 0 && val <= 1) {
          this.masterVolume = val;
        }
      }
      const storedMute = localStorage.getItem('mdpro3_bgm_muted');
      if (storedMute !== null) {
        this.isMuted = storedMute === 'true';
      }
    } catch (error) {
      console.warn('[FieldBgmPlayer] Could not read preferences', error);
    }
  }

  private removeUnlockListeners(): void {
    if (!this.unlockHandler || typeof window === 'undefined' || typeof window.removeEventListener !== 'function') return;
    window.removeEventListener('pointerdown', this.unlockHandler);
    window.removeEventListener('keydown', this.unlockHandler);
    window.removeEventListener('click', this.unlockHandler);
    this.unlockHandler = null;
  }

  private setupGestureUnlock(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    if (this.unlockHandler || this.disposed) return;
    const unlock = () => {
      this.isUnlocked = true;
      this.removeUnlockListeners();
      if (this.audio?.paused) this.playAudio();
    };
    this.unlockHandler = unlock;
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    window.addEventListener('click', unlock, { once: true, passive: true });
  }

  private setupVisibilityLifecycle(): void {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    const onVisibilityChange = () => this.syncPlayback();
    this.visibilityHandler = onVisibilityChange;
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  private get suspended() {
    return this.disposed || this.isMuted || this.masterVolume === 0 || (typeof document !== 'undefined' && document.hidden);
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

  public playBgmNormal(matName: string): void {
    this.currentMatId = matName;
    this.currentBgms = this.reserved?.mat === matName ? this.reserved.tracks : sourceFieldBgms(matName);
    this.reserved = undefined;
    this.bgmState = this.currentBgms.length === 1 ? 2 : 0;
    this.switchBgm(this.currentBgms[0]);
  }

  public playBgmKeyCard(): void {
    if (this.bgmState > 0) return;
    this.bgmState = this.currentBgms.length === 2 ? 2 : 1;
    if (this.currentBgms.length > 1) this.switchBgm(this.currentBgms[1]);
  }

  public playBgmClimax(): void {
    if (this.bgmState === 2) return;
    this.bgmState = 2;
    if (this.currentBgms.length >= 2) this.switchBgm(this.currentBgms[Math.min(2, this.currentBgms.length - 1)]);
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
    this.pendingBgm?.release?.();
    this.currentBgmName = '';
    this.pendingBgm = undefined;
    if (!this.audio) return;
    this.cancelFadeAnimation();
    const token = ++this.transitionToken;

    if (this.audio.paused || this.suspended) {
      this.audio.pause();
      this.cancelLoopFrame();
      this.clearSource();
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
  }

  /**
   * 原厂标准平滑切歌 (Fade-Out 0.15s -> Swap Source -> Fade-In 0.15s)
   * 单一实例内顺序执行，保证绝无重叠可能！
   */
  private switchBgm(bgmName: string): void {
    if (this.disposed) return;
    const req = ++this.loadToken;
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
    void acquireResourceObjectURL(assetURL(`audio/bgm/${bgmName}.ogg`)).then(({ url, release }) => {
      if (this.loadToken !== req) release();
      else this.switchReadyBgm(bgmName, url, release);
    }, error => {
      if (this.loadToken === req) console.warn('[MDPro3 resources] BGM load failed', error);
    });
  }

  private playAudio(): void {
    if (!this.audio || !this.isUnlocked || this.suspended || !this.currentBgmName || !this.activeBgmName) return;
    const token = ++this.playToken;
    const audio = this.audio;
    void audio.play().then(() => {
      // A late start must never pause a newer track on the same element.
      if (this.suspended || this.audio !== audio) audio.pause();
    }, error => {
      if (token !== this.playToken) return;
      if (error?.name === 'NotAllowedError') {
        this.isUnlocked = false;
        this.setupGestureUnlock();
      } else console.warn('[FieldBgmPlayer] Playback failed', error);
    });
  }

  private switchReadyBgm(bgmName: string, targetUrl: string, release?: () => void): void {
    if (!this.audio && !this.disposed) this.initSingleAudio();
    if (!this.audio || (this.activeBgmName === bgmName && this.currentBgmName === bgmName && !this.audio.paused && !this.pendingBgm)) {
      release?.();
      return;
    }
    this.pendingBgm?.release?.();
    this.pendingBgm = { name: bgmName, url: targetUrl, release };
    this.currentBgmName = bgmName;
    const token = ++this.transitionToken;
    this.cancelFadeAnimation();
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
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('mdpro3_bgm_volume', this.masterVolume.toFixed(2));
      } catch (error) {
        console.warn('[FieldBgmPlayer] Could not save preferences', error);
      }
    }
    if (wasSilent !== (this.masterVolume === 0)) this.syncPlayback();
    else if (this.audio && !this.suspended && this.fadeAnimationId === null) {
      this.audio.volume = this.masterVolume;
    }
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  /**
   * 切换静音
   */
  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('mdpro3_bgm_muted', String(this.isMuted));
      } catch (error) {
        console.warn('[FieldBgmPlayer] Could not save preferences', error);
      }
    }
    this.syncPlayback();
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
    this.playToken++;
    this.deferredBgm = '';
    this.pendingBgm?.release?.();
    this.currentBgmName = '';
    this.pendingBgm = undefined;
    this.reserved = undefined;
    if (typeof window !== 'undefined' && (window as any).__BGM_PLAYER__ === this) {
      delete (window as any).__BGM_PLAYER__;
    }
    if (this.audio) {
      if (this.onPlayHandler) this.audio.removeEventListener('play', this.onPlayHandler);
      if (this.onTimeUpdateHandler) this.audio.removeEventListener('timeupdate', this.onTimeUpdateHandler);
      this.onPlayHandler = null;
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
