import { resourceFetch } from '../resources/ResourceLoader';
import { assetURL } from "../resources/ResourceConfig";
import { resourceObjectURL } from '../resources/ResourceLoader';
/**
 * MDPro3 决斗场高保真原生音频驱动器 (FieldSoundPlayer)
 * 严格 1:1 对齐 MDPro3 原厂 AudioManager.cs 架构逻辑：
 * 1. 移植原厂 lastSE 0.1s 同名音效去重防重叠机制，彻底消除双重回声与相位梳状滤波
 * 2. 采用现代 Web Audio API (AudioContext) 提供 0ms 零延迟原生混音与满格动力声场
 * 3. 对齐原厂 SettingServant.cs 默认 SE 音量 0.7f (70%)，支持本地持久化与实时动态调节
 * 4. 内置 AudioBuffer 内存池与已失效资源 (404) 探测拦截表，杜绝无效网络轰炸
 * 5. 具备手势初次解锁与 HTMLAudioElement 降级保障
 */

import soundNames from '../../../assets/audio/se_field/manifest.json' with { type: 'json' };
import graveSounds from '../../../assets/audio/se_grave/manifest.json' with { type: 'json' };
import duelSounds from '../../../assets/audio/se_duel/manifest.json' with { type: 'json' };
import interactionSounds from '../../../assets/audio/se_interaction/manifest.json' with { type: 'json' };
import tossSounds from '../../../assets/audio/se_toss/manifest.json' with { type: 'json' };
import chainSpotSounds from '../../../assets/audio/se_chain_spots/manifest.json' with { type: 'json' };
import xyzSounds from '../../../assets/audio/se_xyz/manifest.json' with { type: 'json' };
import attackSounds from '../../../assets/audio/se_attack/manifest.json' with { type: 'json' };
import positionSounds from '../../../assets/audio/se_position/manifest.json' with { type: 'json' };
import cardEffectSounds from '../../../assets/audio/se_card_effect/manifest.json' with { type: 'json' };
import phaseSounds from '../../../assets/audio/se_phase/manifest.json' with { type: 'json' };
import breakReleaseSounds from '../../../assets/audio/se_break_release/manifest.json' with { type: 'json' };
import tokenOverlaySounds from '../../../assets/audio/se_token_overlay/manifest.json' with { type: 'json' };
import materialFinalSounds from '../../../assets/audio/se_material_final/manifest.json' with { type: 'json' };
import cardStatusSounds from '../../../assets/card-status/audio/manifest.json' with { type: 'json' };
import peripheralSounds from '../../../assets/field-peripherals/audio/manifest.json' with { type: 'json' };
import mateSounds from '../../../assets/mates/audio/manifest.json' with { type: 'json' };
const packagedSounds = new Set([
  ...Object.keys(mateSounds),
  ...Object.keys(peripheralSounds),
  ...Object.keys(cardStatusSounds),
  ...soundNames,
  ...Object.keys(graveSounds),
  ...Object.keys(duelSounds),
  ...Object.keys(interactionSounds),
  ...Object.keys(tossSounds),
  ...Object.keys(chainSpotSounds),
  ...Object.keys(xyzSounds),
  ...Object.keys(attackSounds),
  ...Object.keys(positionSounds),
  ...Object.keys(cardEffectSounds),
  ...Object.keys(phaseSounds),
  ...Object.keys(breakReleaseSounds),
  ...Object.keys(tokenOverlaySounds),
  ...Object.keys(materialFinalSounds),
]);

function sourceSoundAssetPath(soundName: string): string | null {
  if (!packagedSounds.has(soundName)) return null;
  const peripheral = (peripheralSounds as Record<string, { file: string }>)[soundName];
  if (peripheral) return `field-peripherals/audio/${peripheral.file}`;
  const mate = (mateSounds as Record<string, { file: string }>)[soundName];
  if (mate) return `mates/audio/${mate.file}`;
  const cardStatus = (cardStatusSounds as Record<string, { file: string }>)[soundName];
  if (cardStatus) return `card-status/audio/${cardStatus.file}`;
  const materialFinal = (materialFinalSounds as Record<string, { file: string }>)[soundName];
  if (materialFinal) return `audio/se_material_final/${materialFinal.file}`;
  const breakRelease = (breakReleaseSounds as Record<string, { file: string }>)[soundName];
  if (breakRelease) return `audio/se_break_release/${breakRelease.file}`;
  const tokenOverlay = (tokenOverlaySounds as Record<string, { file: string }>)[soundName];
  if (tokenOverlay) return `audio/se_token_overlay/${tokenOverlay.file}`;
  const phase = (phaseSounds as Record<string, { file: string }>)[soundName];
  if (phase) return `audio/se_phase/${phase.file}`;
  const cardEffect = (cardEffectSounds as Record<string, { file: string }>)[soundName];
  if (cardEffect) return `audio/se_card_effect/${cardEffect.file}`;
  const position = (positionSounds as Record<string, { file: string }>)[soundName];
  if (position) return `audio/se_position/${position.file}`;
  const attack = (attackSounds as Record<string, { file: string }>)[soundName];
  if (attack) return `audio/se_attack/${attack.file}`;
  const xyz = (xyzSounds as Record<string, { file: string }>)[soundName];
  if (xyz) return `audio/se_xyz/${xyz.file}`;
  const chainSpot = (chainSpotSounds as Record<string, { file: string }>)[soundName];
  if (chainSpot) return `audio/se_chain_spots/${chainSpot.file}`;
  const toss = (tossSounds as Record<string, { file: string }>)[soundName];
  if (toss) return `audio/se_toss/${toss.file}`;
  const interaction = (interactionSounds as Record<string, { file: string }>)[soundName];
  if (interaction) return `audio/se_interaction/${interaction.file}`;
  const duel = (duelSounds as Record<string, { file: string }>)[soundName];
  if (duel) return `audio/se_duel/${duel.file}`;
  const grave = (graveSounds as Record<string, { file: string }>)[soundName];
  return grave ? `audio/se_grave/${grave.file}` : `audio/se_field/${soundName}.ogg`;
}

export function sourceSoundURL(basePath: string, soundName: string): string | null {
  const rel = sourceSoundAssetPath(soundName);
  if (!rel) return null;
  const cleanBase = basePath.replace(/\/+$/, '');
  const defaultBase = assetURL('audio/se_field').replace(/\/+$/, '');
  if (!cleanBase || cleanBase === defaultBase) return assetURL(rel);
  if (/\/audio\/se_field$/.test(cleanBase)) {
    return `${cleanBase.replace(/\/audio\/se_field$/, '')}/${rel}`;
  }
  if (/\/se_field$/.test(cleanBase) && rel.startsWith('audio/')) {
    return `${cleanBase.replace(/\/se_field$/, '')}/${rel.slice('audio/'.length)}`;
  }
  return rel.startsWith('audio/se_field/')
    ? `${cleanBase}/${rel.slice('audio/se_field/'.length)}`
    : `${cleanBase}/${rel}`;
}

let soundNamesByAssetPath: Map<string, string[]> | undefined;
function buildSoundAssetPathIndex(): Map<string, string[]> {
  if (!soundNamesByAssetPath) {
    soundNamesByAssetPath = new Map();
    for (const name of packagedSounds) {
      const rel = sourceSoundAssetPath(name);
      if (!rel) continue;
      const list = soundNamesByAssetPath.get(rel);
      if (list) list.push(name);
      else soundNamesByAssetPath.set(rel, [name]);
    }
  }
  return soundNamesByAssetPath;
}

const CORE_PRELOAD_SE_RE = /^SE_(?:DUEL_|COST_DAMAGE|PHASE_|SYS_|INTERACTION_|CARD_|ATTACK_)/i;

function isPermanentFetchStatus(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

function isPermanentSoundFailure(error: unknown): boolean {
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'AbortError' || name === 'TimeoutError') return false;
  return name === 'EncodingError' || name === 'NotSupportedError' || isMissingSoundResource(error);
}

function isMissingSoundResource(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  if (msg.includes('资源未列入当前版本清单')) return true;
  const statusMatch = msg.match(/(?:资源加载失败\s*\(|HTTP\s+)(\d{3})\b/i);
  if (statusMatch) return isPermanentFetchStatus(Number(statusMatch[1]));
  return false;
}

/** Map asset catalog paths (e.g. .ogg/.wav, including multi-alias files) to all packaged sound names. */
export function soundNamesForAssetPaths(paths: Iterable<string>): string[] {
  const index = buildSoundAssetPathIndex();
  const names = new Set<string>();
  for (const path of paths) {
    const matched = index.get(path);
    if (matched) for (const name of matched) names.add(name);
  }
  return [...names];
}

type SoundClock = 'duel' | 'background' | 'ui';
type SoundOptions = { scaled?: boolean; clock?: SoundClock };

const SE_VOLUME_STORAGE_KEY = 'mdpro3_se_volume';
const SE_MUTED_STORAGE_KEY = 'mdpro3_se_muted';
const DEFAULT_SE_VOLUME = 0.7;

function getSoundStorage(): Storage | undefined {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Storage may be blocked in restricted iframes.
  }
  return undefined;
}

function readSoundPreference(key: string): string | null {
  try { return getSoundStorage()?.getItem(key) ?? null; }
  catch { return null; }
}

function writeSoundPreference(key: string, value: string): void {
  try { getSoundStorage()?.setItem(key, value); }
  catch (error) { console.debug('[FieldSoundPlayer] Audio setting or cleanup failed', error); }
}

export class FieldSoundPlayer {
  private static instance: FieldSoundPlayer;
  private pcmBudget = 24 * 1024 * 1024;
  private static readonly MAX_CONCURRENT_DECODES = 4;
  private static readonly MAX_PRELOAD_SOUNDS = 24;
  private customBasePath: string | null = null;

  // 原厂 SettingServant.cs: SEVol 默认 0.7f
  private masterVolume = DEFAULT_SE_VOLUME;
  private isMuted = false;
  private listeners = new Set<() => void>();

  // 原厂 AudioManager.cs 0.1s 去重节流记录
  private lastSound = new Map<SoundClock, { name: string; seconds: number }>();
  private duelEpoch = 0;
  private duelClockSeconds = 0;
  private lastWallTime = performance.now();
  private sceneDriven = false;

  // Web Audio 上下文与缓存
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duelGain: GainNode | null = null;
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private loadingPromises: Map<string, Promise<AudioBuffer | null>> = new Map();
  private urlBuffers: Map<string, AudioBuffer> = new Map();
  private urlLoading: Map<string, Promise<{ buffer: AudioBuffer | null; permanent: boolean }>> = new Map();
  private invalidSounds: Set<string> = new Set();
  private unsupportedDecodes = new Set<string>();
  private pcmBytes = 0;
  private activeDecodes = 0;
  private decodeQueue: Array<() => void> = [];

  // 降级 HTMLAudio 缓存池
  private audioPool: Map<string, HTMLAudioElement[]> = new Map();
  private fallbackRequests = new WeakMap<HTMLAudioElement, symbol>();
  private activeSources = new Set<AudioBufferSourceNode>();
  private scaledSources = new Set<AudioBufferSourceNode>();
  private scaledFallbackAudios = new Set<HTMLAudioElement>();
  private playbackSpeed = 1;
  private seEpoch = 0;
  private lifetime = 0;
  private static readonly MAX_FALLBACK_SOURCES = 16;
  private presentationPaused = false;
  private hostVisible = true;
  private activeFallbacks = new Map<HTMLAudioElement, { volumeScale: number; clock: SoundClock; suspended: boolean }>();
  private get hidden() { return !this.hostVisible || (typeof document !== 'undefined' && document.hidden); }

  private setFallbackRate(audio: HTMLAudioElement, rate: number) {
    // Basic media shims lack HTMLMediaElement's extended rate controls.
    const safeRate = Math.max(0.5, Math.min(4, rate));
    try {
      audio.playbackRate = 'defaultPlaybackRate' in audio || 'preservesPitch' in audio
        ? Math.max(0.0625, Math.min(5, rate)) : safeRate;
    } catch {
      try { audio.playbackRate = safeRate; }
      catch (error) { console.debug('[FieldSoundPlayer] HTMLAudio playbackRate unsupported', error); }
    }
  }
  private maxPoolSizePerSound = 4;
  private isUnlocked = false;
  private suspendedByVisibility = false;
  private unlockHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private storageHandler: ((event: StorageEvent) => void) | null = null;

  private constructor() {
    this.restoreStoredSettings();
    this.initAudioContext();
    this.setupGestureUnlock();
    this.setupVisibilityLifecycle();
    this.setupStorageSync();
  }

  public static getInstance(): FieldSoundPlayer {
    if (!this.instance) {
      this.instance = new FieldSoundPlayer();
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
        console.warn('[FieldSoundPlayer] Listener failed', error);
      }
    }
  }

  /**
   * 恢复本地保存的音效音量与静音偏好
   */
  private restoreStoredSettings(): void {
    try {
      const storedVol = readSoundPreference(SE_VOLUME_STORAGE_KEY);
      if (storedVol !== null) {
        const val = parseFloat(storedVol);
        if (!isNaN(val) && val >= 0 && val <= 1) {
          this.masterVolume = val;
        }
      }
      const storedMute = readSoundPreference(SE_MUTED_STORAGE_KEY);
      if (storedMute !== null) {
        this.isMuted = storedMute === 'true';
      }
    } catch (error) {
      console.warn('[FieldSoundPlayer] Could not read preferences', error);
    }
  }

  private setupStorageSync(): void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const onStorage = (event: StorageEvent) => {
      let changed = false;
      if (event.key === null) {
        if (Math.abs(this.masterVolume - DEFAULT_SE_VOLUME) > 1e-4) {
          this.masterVolume = DEFAULT_SE_VOLUME;
          changed = true;
        }
        if (this.isMuted) {
          this.isMuted = false;
          changed = true;
        }
      } else if (event.key === SE_VOLUME_STORAGE_KEY) {
        const nextVol = event.newValue === null ? DEFAULT_SE_VOLUME : parseFloat(event.newValue);
        if (Number.isFinite(nextVol) && nextVol >= 0 && nextVol <= 1 && Math.abs(nextVol - this.masterVolume) > 1e-4) {
          this.masterVolume = nextVol;
          changed = true;
        }
      } else if (event.key === SE_MUTED_STORAGE_KEY) {
        const muted = event.newValue === 'true';
        if (muted !== this.isMuted) {
          this.isMuted = muted;
          changed = true;
        }
      }
      if (changed) {
        this.syncVolume();
        this.notify();
      }
    };
    this.storageHandler = onStorage;
    window.addEventListener('storage', onStorage);
  }

  private initAudioContext(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.masterVolume;
        this.masterGain.connect(this.audioCtx.destination);
        this.duelGain = this.audioCtx.createGain();
        this.duelGain.connect(this.masterGain);
      }
    } catch (e) {
      console.warn('[FieldSoundPlayer] Web Audio API init failed, falling back to HTMLAudio:', e);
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
    const unlock = () => {
      this.isUnlocked = true;
      if (this.audioCtx && this.audioCtx.state === 'suspended' && !this.hidden && !this.suspendedByVisibility) {
        void this.audioCtx.resume().catch(error => console.debug('[FieldSoundPlayer] Audio context state change failed', error));
      }
      this.removeUnlockListeners();
    };
    this.unlockHandler = unlock;
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    window.addEventListener('click', unlock, { once: true, passive: true });
  }

  private setupVisibilityLifecycle(): void {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    this.visibilityHandler = () => this.syncVisibility();
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.syncVisibility();
  }

  public setHostVisible(visible: boolean): void {
    this.hostVisible = visible;
    this.syncVisibility();
  }

  private syncVisibility() {
    if (this.suspendedByVisibility === this.hidden) return;
    this.duelTime();
    this.suspendedByVisibility = this.hidden;
    if (this.hidden) {
      this.seEpoch++;
      this.lastSound.clear();
      this.clearFallback();
      this.trimPcm(0);
    }
    this.syncVolume();
    this.syncSources();
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed') return;
    // Queue resume even when suspend has not settled yet.
    if (this.hidden && ctx.state === 'running' && ctx.suspend) {
      this.resumeOnVisible = true;
      void ctx.suspend().catch(error => console.debug('[FieldSoundPlayer] suspend failed', error));
    } else if (!this.hidden && this.resumeOnVisible) {
      this.resumeOnVisible = false;
      void ctx.resume().catch(error => console.debug('[FieldSoundPlayer] resume failed', error));
    }
  }
  private resumeOnVisible = false;

  private syncVolume() {
    const muted = this.isMuted || this.hidden;
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : this.masterVolume;
    for (const [audio, { volumeScale }] of this.activeFallbacks) {
      audio.muted = muted;
      audio.volume = Math.max(0, Math.min(1, volumeScale * this.masterVolume));
    }
  }

  public setPresentationPaused(paused: boolean) {
    if (this.presentationPaused === paused) return;
    this.duelTime();
    this.presentationPaused = paused;
    // A source held at rate zero can still output its last sample.
    if (this.duelGain) this.duelGain.gain.value = paused ? 0 : 1;
    this.syncSources();
  }

  public setBasePath(path: string): void {
    this.customBasePath = path ? path.replace(/\/+$/, '') : null;
  }

  public getBasePath(): string {
    return this.customBasePath ?? assetURL('audio/se_field').replace(/\/+$/, '');
  }

  private resolveSoundUrl(soundName: string): string | null {
    const rel = sourceSoundAssetPath(soundName);
    if (!rel) return null;
    return this.customBasePath ? sourceSoundURL(this.customBasePath, soundName) : assetURL(rel);
  }

  public getIsUnlocked(): boolean {
    return this.isUnlocked;
  }

  /**
   * 设置主音效音量 (0.0 ~ 1.0) 并持久化
   */
  public setVolume(vol: number): void {
    if (!Number.isFinite(vol)) return;
    this.masterVolume = Math.max(0, Math.min(1, vol));
    writeSoundPreference(SE_VOLUME_STORAGE_KEY, this.masterVolume.toFixed(2));
    this.syncVolume();
    this.notify();
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public setMuted(muted: boolean): boolean {
    this.isMuted = Boolean(muted);
    writeSoundPreference(SE_MUTED_STORAGE_KEY, String(this.isMuted));
    this.syncVolume();
    this.notify();
    return this.isMuted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.isMuted);
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  /** Before a scene takes over, integrate wall time in segments at the previous rate. */
  private duelTime(): number {
    if (!this.sceneDriven) {
      const now = performance.now();
      if (!this.presentationPaused && !this.suspendedByVisibility) this.duelClockSeconds += Math.max(0, now - this.lastWallTime) * this.playbackSpeed / 1000;
      this.lastWallTime = now;
    }
    return this.duelClockSeconds;
  }

  public advanceDuelClock(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) return;
    this.sceneDriven = true;
    if (!this.presentationPaused && !this.hidden) this.duelClockSeconds += deltaSeconds;
  }

  /** Unknown HTML media durations cannot safely be sought. null means the cue has expired. */
  private duelOffset(requestedDuelTime: number, duration: number): number | null {
    if (!Number.isFinite(duration) || duration <= 0) return 0;
    const offset = this.duelTime() - requestedDuelTime;
    if (duration <= 0.5) return offset > 0.25 ? null : 0;
    if (offset >= duration) return null;
    return offset > 0.04 ? offset : 0;
  }

  /**
   * 同步决斗演出加速倍率，实时调节所有决斗时间轴音效的播放速率以保持音画同步
   */
  public setPlaybackSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0) return;
    this.duelTime();
    this.playbackSpeed = speed;
    this.syncSources();
  }

  private syncSources() {
    const speed = this.presentationPaused || this.hidden ? 0 : this.playbackSpeed;
    const now = this.audioCtx?.currentTime;
    for (const source of this.scaledSources) {
      try {
        if (source.playbackRate) {
          if (typeof source.playbackRate.setValueAtTime === 'function' && Number.isFinite(now)) {
            source.playbackRate.setValueAtTime(speed, now!);
          } else {
            source.playbackRate.value = speed;
          }
        }
      } catch (error) {
        console.debug('[FieldSoundPlayer] Could not update playbackRate', error);
      }
    }
    for (const [audio, entry] of this.activeFallbacks) {
      const duel = entry.clock === 'duel';
      if (duel) this.setFallbackRate(audio, this.playbackSpeed);
      const suspend = this.hidden || (duel && this.presentationPaused);
      if (suspend === entry.suspended) continue;
      entry.suspended = suspend;
      if (suspend) audio.pause();
      else void audio.play().catch(error => {
        if (this.activeFallbacks.get(audio) !== entry || entry.suspended) return;
        this.finishFallback(audio);
        console.debug('[FieldSoundPlayer] HTMLAudio resume failed', error);
      });
    }
  }

  public getPlaybackSpeed(): number {
    return this.playbackSpeed;
  }

  private estimateBufferBytes(buf: AudioBuffer): number {
    const len = Number.isFinite(buf.length) && buf.length > 0 ? buf.length : 0;
    const ch = Number.isFinite(buf.numberOfChannels) && buf.numberOfChannels > 0 ? buf.numberOfChannels : 2;
    return len * ch * 4;
  }

  private touchUrlBuffer(url: string, buf: AudioBuffer): void {
    if (this.urlBuffers.has(url)) {
      this.urlBuffers.delete(url);
      this.urlBuffers.set(url, buf);
    }
  }

  private rememberBuffer(url: string, soundName: string, buf: AudioBuffer): void {
    const bytes = this.estimateBufferBytes(buf);
    if (bytes > this.pcmBudget) return;
    const prev = this.urlBuffers.get(url);
    if (prev) {
      this.pcmBytes = Math.max(0, this.pcmBytes - this.estimateBufferBytes(prev));
      this.urlBuffers.delete(url);
    }
    this.urlBuffers.set(url, buf);
    this.pcmBytes += bytes;
    this.bufferCache.set(soundName, buf);
    this.trimPcm();
  }

  public setPcmBudget(bytes: number) {
    if (!Number.isFinite(bytes)) return;
    this.pcmBudget = Math.max(0, bytes);
    this.trimPcm();
  }
  public trimPcm(limit = this.pcmBudget) {
    while (this.pcmBytes > limit && this.urlBuffers.size) {
      const oldestUrl = this.urlBuffers.keys().next().value;
      if (oldestUrl === undefined) break;
      const evicted = this.urlBuffers.get(oldestUrl);
      this.urlBuffers.delete(oldestUrl);
      if (evicted) {
        this.pcmBytes = Math.max(0, this.pcmBytes - this.estimateBufferBytes(evicted));
        for (const [k, v] of this.bufferCache) {
          if (v === evicted) this.bufferCache.delete(k);
        }
      }
    }
  }

  private async acquireDecodeSlot(): Promise<void> {
    if (this.activeDecodes >= FieldSoundPlayer.MAX_CONCURRENT_DECODES) {
      await new Promise<void>(resolve => this.decodeQueue.push(resolve));
    } else {
      this.activeDecodes++;
    }
  }

  private releaseDecodeSlot(): void {
    const next = this.decodeQueue.shift();
    if (next) next();
    else this.activeDecodes = Math.max(0, this.activeDecodes - 1);
  }

  /**
   * 加载并解码指定音效为 AudioBuffer
   */
  private async loadBuffer(soundName: string): Promise<AudioBuffer | null> {
    if (!packagedSounds.has(soundName)) return null;
    if (this.invalidSounds.has(soundName)) {
      return null;
    }
    const url = this.resolveSoundUrl(soundName);
    if (!url || this.unsupportedDecodes.has(url)) return null;

    if (this.bufferCache.has(soundName)) {
      const hit = this.bufferCache.get(soundName)!;
      this.touchUrlBuffer(url, hit);
      return hit;
    }
    if (this.loadingPromises.has(soundName)) {
      return this.loadingPromises.get(soundName)!;
    }

    const cachedByUrl = this.urlBuffers.get(url);
    if (cachedByUrl) {
      this.touchUrlBuffer(url, cachedByUrl);
      this.bufferCache.set(soundName, cachedByUrl);
      return cachedByUrl;
    }

    const ctx = this.audioCtx, lifetime = this.lifetime;
    if (!ctx) return null;
    const epoch = this.seEpoch;
    const stale = () => ctx !== this.audioCtx || lifetime !== this.lifetime || ctx.state === 'closed' ||
      this.hidden || epoch !== this.seEpoch;
    const loadPromise = (async () => {
      try {
        let decodePromise = this.urlLoading.get(url);
        if (!decodePromise) {
          decodePromise = (async () => {
            await this.acquireDecodeSlot();
            try {
              if (stale()) return { buffer: null, permanent: false };
              const res = await resourceFetch(url);
              if (!res.ok) return { buffer: null, permanent: isPermanentFetchStatus(res.status) };
              const arrayBuf = await res.arrayBuffer();
              if (stale()) return { buffer: null, permanent: false };
              try {
                const decoded = await ctx.decodeAudioData(arrayBuf);
                return { buffer: decoded, permanent: false };
              } catch (error) {
                if (!stale() && isPermanentSoundFailure(error)) this.unsupportedDecodes.add(url);
                console.warn('[FieldSoundPlayer] Web Audio decode failed', soundName, error);
                return { buffer: null, permanent: false };
              }
            } finally {
              this.releaseDecodeSlot();
            }
          })()
            .catch(error => {
              console.warn('[FieldSoundPlayer] Sound resource load failed', soundName, error);
              return { buffer: null, permanent: isMissingSoundResource(error) };
            })
            .finally(() => {
              this.urlLoading.delete(url);
            });
          this.urlLoading.set(url, decodePromise);
        }
        const { buffer: decoded, permanent } = await decodePromise;
        if (stale()) return null;
        if (!decoded) {
          if (permanent) this.invalidSounds.add(soundName);
          return null;
        }
        this.rememberBuffer(url, soundName, decoded);
        return decoded;
      } finally {
        this.loadingPromises.delete(soundName);
      }
    })();

    this.loadingPromises.set(soundName, loadPromise);
    return loadPromise;
  }

  private startWebAudioBuffer(
    buffer: AudioBuffer,
    volumeScale: number,
    scaled: boolean,
    requestedDuelTime?: number,
  ): boolean {
    if (!this.audioCtx || !this.masterGain) return false;
    const rate = scaled ? (this.presentationPaused ? 0 : this.playbackSpeed) : 1;
    const offset = scaled && requestedDuelTime !== undefined ? this.duelOffset(requestedDuelTime, buffer.duration) : 0;
    if (offset === null) return false;
    const source = this.audioCtx.createBufferSource();
    source.buffer = buffer;
    if (source.playbackRate) {
      if (typeof source.playbackRate.setValueAtTime === 'function' && Number.isFinite(this.audioCtx.currentTime)) {
        source.playbackRate.setValueAtTime(rate, this.audioCtx.currentTime);
      } else {
        source.playbackRate.value = rate;
      }
    }
    const gainNode = this.audioCtx.createGain();
    gainNode.gain.value = Math.max(0, Math.min(1, volumeScale));
    source.connect(gainNode);
    gainNode.connect(scaled && this.duelGain ? this.duelGain : this.masterGain);
    if (offset > 0) source.start(0, offset);
    else source.start(0);
    this.activeSources.add(source);
    if (scaled) this.scaledSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      this.scaledSources.delete(source);
      source.disconnect();
      gainNode.disconnect();
    };
    return true;
  }

  /**
   * 播放场地原版音效
   * 严格 1:1 遵循 MDPro3 AudioManager.PlaySE:
   * - 0.1s 同名音效拦截（决斗加速音效按倍率折算，匹配 Unity Time.time）
   * - 遵循 masterVolume 与 volumeScale 调节
   * - 支持多音轨微秒级零延迟混音，决斗演出音效随加速倍率同步播放速率与冷加载偏移
   */
  public async playSound(
    soundName: string,
    volumeScale: number = 1.0,
    isCurrent: () => boolean = () => true,
    options?: SoundOptions,
  ): Promise<boolean> {
    const clock = options?.clock ?? (options?.scaled ? 'duel' : 'ui');
    const scaled = clock === 'duel';
    const epoch = this.seEpoch, duelEpoch = this.duelEpoch;
    const current = () => !this.hidden && !this.lifetime && epoch === this.seEpoch &&
      (!scaled || duelEpoch === this.duelEpoch) && isCurrent();
    if (typeof window === 'undefined' || !packagedSounds.has(soundName) || this.invalidSounds.has(soundName)) return false;
    if (this.isMuted || this.masterVolume <= 0 || !current()) return false;

    const seconds = scaled ? this.duelTime() : performance.now() / 1000;
    const last = this.lastSound.get(clock);
    if (last?.name === soundName && seconds - last.seconds < 0.1 - 1e-9) return false;

    // Reserve while loading to suppress concurrent duplicates. Only successful starts keep the slot.
    const request = { name: soundName, seconds };
    this.lastSound.set(clock, request);
    let started = false;
    try {
      if (this.audioCtx && this.masterGain) {
        try {
          const cached = this.audioCtx.state === 'running' && this.bufferCache.get(soundName);
          if (cached) {
            const url = this.resolveSoundUrl(soundName);
            if (url) this.touchUrlBuffer(url, cached);
            started = this.startWebAudioBuffer(cached, volumeScale, scaled);
            return started;
          }
          if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
          if (!current()) return false;
          const buffer = await this.loadBuffer(soundName);
          if (!current() || this.invalidSounds.has(soundName)) return false;
          if (buffer && this.audioCtx && this.masterGain) {
            started = this.startWebAudioBuffer(buffer, volumeScale, scaled, seconds);
            return started;
          }
        } catch (error) {
          console.warn('[FieldSoundPlayer] Web Audio playback failed, trying HTMLAudio', soundName, error);
        }
      }

      if (!current()) return false;
      started = await this.playFallback(soundName, volumeScale, current, clock, seconds);
      return started;
    } finally {
      if (!started && this.lastSound.get(clock) === request) this.lastSound.delete(clock);
    }
  }

  public async preload(names: string[], signal?: AbortSignal): Promise<void> {
    if (!this.audioCtx || this.audioCtx.state === 'closed') return;
    const unique = [...new Set(names.filter(name => packagedSounds.has(name) && !this.invalidSounds.has(name)))];
    let selected = unique;
    if (unique.length > FieldSoundPlayer.MAX_PRELOAD_SOUNDS) {
      const priority = unique.filter(name => CORE_PRELOAD_SE_RE.test(name));
      const rest = unique.filter(name => !CORE_PRELOAD_SE_RE.test(name));
      selected = [...priority, ...rest].slice(0, FieldSoundPlayer.MAX_PRELOAD_SOUNDS);
    }
    let cursor = 0;
    const workers = Math.min(FieldSoundPlayer.MAX_CONCURRENT_DECODES, selected.length);
    await Promise.all(
      Array.from({ length: workers }, async () => {
        for (;;) {
          if (signal?.aborted) return;
          const next = selected[cursor++];
          if (!next) return;
          await this.loadBuffer(next);
        }
      }),
    );
  }

  private stopSources(sources: Set<AudioBufferSourceNode>): void {
    for (const source of sources) {
      try {
        source.stop();
      } catch (error) {
        console.debug('[FieldSoundPlayer] Could not stop audio source', error);
      }
      this.activeSources.delete(source);
    }
    sources.clear();
  }

  /** A resync or suspended scene invalidates pending cues without cutting UI or field audio. */
  public stopDuelSounds(): void {
    this.duelEpoch++;
    this.lastSound.delete('duel');
    this.sceneDriven = false;
    this.lastWallTime = performance.now();
    this.stopSources(this.scaledSources);
    for (const audio of this.scaledFallbackAudios) {
      this.finishFallback(audio);
    }
    this.scaledFallbackAudios.clear();
  }

  /** AudioManager.ResetSESource toggles the SE source; BGM has its own player. */
  public resetSESource(): void {
    this.seEpoch++;
    this.lastSound.clear();
    this.stopSources(this.activeSources);
    this.scaledSources.clear();
    for (const audio of this.activeFallbacks.keys()) this.finishFallback(audio);
    for (const pool of this.audioPool.values()) for (const audio of pool) {
      audio.pause();
      audio.currentTime = 0;
    }
  }

  private finishFallback(audio: HTMLAudioElement) {
    this.fallbackRequests.delete(audio);
    this.activeFallbacks.delete(audio);
    this.scaledFallbackAudios.delete(audio);
    audio.onended = audio.onerror = audio.onloadedmetadata = null;
    audio.pause();
  }

  private releaseFallback(audio: HTMLAudioElement) {
    this.finishFallback(audio);
    // Object URLs are shared and revoked by ResourceLoader.
    audio.removeAttribute?.('src');
    audio.load?.();
  }

  private clearFallback() {
    for (const pool of this.audioPool.values()) for (const audio of pool) this.releaseFallback(audio);
    this.audioPool.clear();
  }

  public dispose(): void {
    this.lifetime++;
    this.playbackSpeed = 1;
    this.resetSESource();
    this.removeUnlockListeners();
    if (this.visibilityHandler && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.storageHandler && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', this.storageHandler);
      this.storageHandler = null;
    }
    this.listeners.clear();
    while (this.decodeQueue.length) {
      this.decodeQueue.shift()?.();
    }
    this.activeDecodes = 0;
    this.suspendedByVisibility = false;
    this.clearFallback();
    this.bufferCache.clear();
    this.urlBuffers.clear();
    this.loadingPromises.clear();
    this.urlLoading.clear();
    this.unsupportedDecodes.clear();
    this.pcmBytes = 0;
    if (this.masterGain) {
      try {
        this.duelGain?.disconnect();
        this.duelGain = null;
        this.masterGain.disconnect();
      } catch (error) {
        console.debug('[FieldSoundPlayer] Audio setting or cleanup failed', error);
      }
      this.masterGain = null;
    }
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      if (ctx.state !== 'closed') {
        if (typeof ctx.close === 'function') void ctx.close().catch(error => console.debug('[FieldSoundPlayer] Audio context state change failed', error));
        else if (typeof ctx.suspend === 'function') void ctx.suspend().catch(error => console.debug('[FieldSoundPlayer] Audio context state change failed', error));
      }
    }
  }

  private async playFallback(
    soundName: string,
    volumeScale: number,
    isCurrent: () => boolean,
    clock: SoundClock,
    requestedDuelTime = this.duelTime(),
  ): Promise<boolean> {
    const url = this.resolveSoundUrl(soundName);
    if (!url || typeof Audio === 'undefined') return false;
    if (this.hidden || !isCurrent()) return false;
    const scaled = clock === 'duel';
    const idle = (a: HTMLAudioElement) => !this.fallbackRequests.has(a) &&
      !this.activeFallbacks.get(a)?.suspended && (a.paused || a.ended);
    const pool = this.audioPool.get(soundName) ?? [];
    let audio = pool.find(idle);
    // Reserve synchronously before resolving the shared URL.
    if (!audio && pool.length >= this.maxPoolSizePerSound) {
      audio = pool.find(a => !this.fallbackRequests.has(a));
      if (!audio) return false;
    }
    let fresh = false;
    if (!audio) {
      let count = 0;
      for (const entries of this.audioPool.values()) count += entries.length;
      if (count >= FieldSoundPlayer.MAX_FALLBACK_SOURCES) {
        let evicted = false;
        for (const [key, entries] of this.audioPool) {
          const index = entries.findIndex(idle);
          if (index < 0) continue;
          this.releaseFallback(entries.splice(index, 1)[0]);
          if (!entries.length) this.audioPool.delete(key);
          evicted = true;
          break;
        }
        if (!evicted) return false;
      }
      audio = new Audio();
      pool.push(audio);
      this.audioPool.set(soundName, pool);
      fresh = true;
    }

    if (this.activeFallbacks.has(audio)) this.finishFallback(audio);
    const request = Symbol(soundName);
    this.fallbackRequests.set(audio, request);
    try {
      if (fresh) {
        const resolved = await resourceObjectURL(url);
        if (!isCurrent() || this.hidden || this.fallbackRequests.get(audio) !== request) return false;
        audio.preload = 'auto';
        audio.src = resolved;
        fresh = false;
      }
      if (!isCurrent() || this.hidden) return false;
      const entry = { volumeScale, clock, suspended: scaled && this.presentationPaused };
      const element = audio;
      const seek = () => {
        const offset = scaled ? this.duelOffset(requestedDuelTime, element.duration) : 0;
        if (offset === null) return false;
        element.currentTime = offset;
        return true;
      };
      if (!seek()) return false;
      this.activeFallbacks.set(audio, entry);
      if (scaled) this.scaledFallbackAudios.add(audio);
      this.syncVolume();
      this.setFallbackRate(audio, scaled ? this.playbackSpeed : 1);
      const finish = () => {
        if (this.activeFallbacks.get(element) === entry) this.finishFallback(element);
      };
      audio.onended = audio.onerror = finish;
      if (scaled && !Number.isFinite(audio.duration)) {
        audio.onloadedmetadata = () => {
          if (this.activeFallbacks.get(element) !== entry) return;
          element.onloadedmetadata = null;
          try { if (!seek()) finish(); } catch { finish(); }
        };
      }
      if (!entry.suspended) await audio.play();
      if (this.activeFallbacks.get(audio) !== entry) return false;
      if (entry.suspended) audio.pause();
      else if (!isCurrent()) { finish(); return false; }
      return true;
    } catch (err) {
      if (this.fallbackRequests.get(audio) !== request) return false;
      if (this.activeFallbacks.get(audio)?.suspended) return true;
      this.finishFallback(audio);
      console.warn('[FieldSoundPlayer] HTMLAudio playback failed', soundName, err);
      const mediaCode = audio.error?.code;
      if (isCurrent() && (isPermanentSoundFailure(err) || mediaCode === 3 || mediaCode === 4)) {
        this.invalidSounds.add(soundName);
      }
      return false;
    } finally {
      if (this.fallbackRequests.get(audio) === request) this.fallbackRequests.delete(audio);
      if (fresh && this.audioPool.get(soundName) === pool && pool.includes(audio)) {
        pool.splice(pool.indexOf(audio), 1);
        if (!pool.length) this.audioPool.delete(soundName);
        this.releaseFallback(audio);
      }
    }
  }
}

export const fieldSoundPlayer = FieldSoundPlayer.getInstance();
