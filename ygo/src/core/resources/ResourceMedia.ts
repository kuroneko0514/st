import { shallowReactive } from 'vue';
import * as THREE from 'three';
import { assetURL, serializeCSSURL, setResourceMediaResolver } from './ResourceConfig';
import {
  managedResourceURL,
  onResourceLoaderDispose,
  resolveManagedKtx2URL,
  resourceFetch,
  resourceObjectURL,
  touchResourceObjectURL,
  retryResourceFailures,
} from './ResourceLoader';
import {
  applyCompressedTextureToTarget,
  hasHardwareKtx2Support,
  isPreferKtx2Enabled,
  isValidKtx2Buffer,
  ktx2OrientationMatches,
  parseKtx2Buffer, ktx2Generation, waitForKtx2Probe,
  readKtx2Orientation,
} from './Ktx2TextureSupport';

const images = shallowReactive(new Map<string, string>()), started = new Set<string>(), failed = new Set<string>();
let mediaEpoch = 0;

export function clearResourceMediaCache() {
  mediaEpoch++;
  images.clear();
  started.clear();
  failed.clear();
}
onResourceLoaderDispose(clearResourceMediaCache);

function pageBase() {
  return typeof location !== 'undefined' && /^https?:/.test(location.href) ? location.href : 'http://localhost/';
}
function absolute(url: string) {
  return /^(blob:|data:)/.test(url) ? url : new URL(url, pageBase()).href;
}
/** Vue tracks the Map lookup; the first render requests only visible image URLs. */
export function resourceImageURL(input?: string | null): string | undefined {
  if (!input) return undefined;
  if (!managedResourceURL(input)) return input;
  const url = absolute(input);
  const ready = images.get(url);
  if (ready) {
    if (touchResourceObjectURL(ready)) return ready;
    images.delete(url);
    started.delete(url);
  }
  if (!started.has(url)) {
    const epoch = mediaEpoch;
    started.add(url);
    void resourceObjectURL(url).then(
      object => { if (epoch === mediaEpoch) images.set(url, object); },
      () => { if (epoch === mediaEpoch) failed.add(url); },
    );
  }
  return undefined;
}
/** Reactive inline CSS follows the same verified image lifetime as Vue img/src. */
export function resourceCSSURL(input?: string | null): string {
  const url = resourceImageURL(input);
  return url ? serializeCSSURL(url) : 'none';
}
export function installResourceMedia() { setResourceMediaResolver(url => resourceImageURL(url)); }
export async function retryMediaResources() {
  const result = await retryResourceFailures();
  const epoch = mediaEpoch;
  for (const url of [...failed]) {
    failed.delete(url); started.delete(url);
    void resourceObjectURL(url).then(
      object => { if (epoch === mediaEpoch) images.set(url, object); },
      () => { if (epoch === mediaEpoch) failed.add(url); },
    );
  }
  return result;
}
export async function loadResourceFont(name: string, path: string) {
  const url = await resourceObjectURL(/^https?:|^blob:/.test(path) ? path : new URL(assetURL(path), pageBase()).href);
  return new FontFace(name, serializeCSSURL(url)).load();
}
export async function resolveResourceCSS(css: string): Promise<string> {
  const matches = [...css.matchAll(/url\(\s*(?:(["'])(mdpro3-asset:[\s\S]*?)\1|(mdpro3-asset:[^\s)]+))\s*\)/g)];
  const replacements = await Promise.all(matches.map(async match => {
    const path = (match[2] ?? match[3]).slice('mdpro3-asset:'.length);
    // Installed stylesheets keep the literal URL and cannot request a replacement after eviction.
    return serializeCSSURL(await resourceObjectURL(new URL(assetURL(path), pageBase()).href, { pin: true }));
  }));
  let index = 0;
  return css.replace(/url\(\s*(?:(["'])(mdpro3-asset:[\s\S]*?)\1|(mdpro3-asset:[^\s)]+))\s*\)/g, () => replacements[index++]);
}
// Only uploaded, closed bitmaps need decoding. The texture owns the callback,
// so the recovery registry cannot keep an abandoned texture or its image alive.
type RestoreBitmap = (current: () => boolean) => Promise<void>;
const recipes = new WeakMap<THREE.Texture, RestoreBitmap>();
const closedTextures = new Set<WeakRef<RestoreBitmap>>();

// MDPro3 globalTextureMipmapLimit equivalent: optional half-resolution bitmap decoding (saves ~75% texture VRAM).
let textureResolutionScale: 0.5 | 1 = 1;
const MIN_DOWNSCALE_DIMENSION = 256;
const NO_DOWNSCALE_PATTERN = /(?:^|\/)(?:lut|ramp|curve|mask|font|glyph|digit|noise|normal|nrm|bump|ui-atlas|atlas|pendulum|duel-presentation|phase-button|card-finish)/i;

export function setTextureResolutionScale(scale: 0.5 | 1): void {
  textureResolutionScale = scale === 0.5 ? 0.5 : 1;
}

export function getTextureResolutionScale(): 0.5 | 1 {
  return textureResolutionScale;
}

export function shouldDownscaleTextureURL(url: string, scale = textureResolutionScale): boolean {
  return scale < 1 && !NO_DOWNSCALE_PATTERN.test(url);
}

// Bound simultaneous ImageBitmap decodes so mobile devices (8GB RAM + Termux) avoid transient decode spikes.
const defaultDecodeConcurrency = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 2 : 4;
let maxTextureDecodeConcurrency = defaultDecodeConcurrency;
let activeTextureDecodes = 0;
const decodeWaiters: Array<() => void> = [];

export function setTextureDecodeConcurrency(limit: number): void {
  maxTextureDecodeConcurrency = Math.max(1, Math.min(8, Math.floor(limit)));
  while (activeTextureDecodes < maxTextureDecodeConcurrency && decodeWaiters.length) {
    activeTextureDecodes++;
    decodeWaiters.shift()!();
  }
}

export function getTextureDecodeConcurrency(): number {
  return maxTextureDecodeConcurrency;
}

async function withDecodeSlot<T>(run: () => Promise<T>): Promise<T> {
  if (activeTextureDecodes >= maxTextureDecodeConcurrency) {
    await new Promise<void>(resolve => decodeWaiters.push(resolve));
  } else {
    activeTextureDecodes++;
  }
  try {
    return await run();
  } finally {
    activeTextureDecodes--;
    if (decodeWaiters.length && activeTextureDecodes < maxTextureDecodeConcurrency) {
      activeTextureDecodes++;
      decodeWaiters.shift()!();
    }
  }
}

async function decodeScaledBitmap(
  blob: Blob,
  source: string,
  orientation?: 'flipY' | 'none',
): Promise<ImageBitmap> {
  const baseOptions = orientation === undefined ? undefined : { imageOrientation: orientation };
  const bitmap = await createImageBitmap(blob, baseOptions);
  if (!shouldDownscaleTextureURL(source)) return bitmap;
  const maxDim = Math.max(bitmap.width || 0, bitmap.height || 0);
  if (maxDim < MIN_DOWNSCALE_DIMENSION) return bitmap;
  const targetWidth = Math.max(128, Math.round(bitmap.width * textureResolutionScale));
  const targetHeight = Math.max(128, Math.round(bitmap.height * textureResolutionScale));
  if (targetWidth >= bitmap.width && targetHeight >= bitmap.height) return bitmap;
  try {
    const resized = await createImageBitmap(bitmap, {
      resizeWidth: targetWidth,
      resizeHeight: targetHeight,
      resizeQuality: 'medium',
    });
    bitmap.close?.();
    return resized;
  } catch {
    return bitmap;
  }
}

let stats = { generation: -1, hits: 0, fallbacks: 0, transcodeFailed: 0 };
function currentStats() {
  const generation = ktx2Generation?.() ?? 0;
  if (stats.generation !== generation) stats = { generation, hits: 0, fallbacks: 0, transcodeFailed: 0 };
  return stats;
}
export function inspectKtx2() { return { ...currentStats() }; }

async function tryLoadKtx2Texture(source: string, expectedFlipY: boolean): Promise<THREE.CompressedTexture | null> {
  if (!isPreferKtx2Enabled?.()) return null;
  const counters = currentStats();
  const current = () => counters === currentStats() && isPreferKtx2Enabled() && hasHardwareKtx2Support();
  let parsing = false, hit = false;
  try {
    await waitForKtx2Probe?.();
    if (!current()) return null;
    const url = await resolveManagedKtx2URL(source);
    if (!url || !current()) return null;
    const response = await resourceFetch(url);
    if (!response.ok || !current()) return null;
    const buffer = await response.arrayBuffer();
    if (!current() || !isValidKtx2Buffer(buffer) ||
        !ktx2OrientationMatches(readKtx2Orientation(buffer), expectedFlipY)) return null;
    parsing = true;
    const texture = await parseKtx2Buffer(buffer);
    if (!current()) { texture.dispose(); return null; }
    counters.hits++;
    hit = true;
    return texture;
  } catch (error) {
    if (!current() || (error instanceof DOMException && error.name === 'AbortError')) return null;
    if (parsing) counters.transcodeFailed++;
    console.warn('[ResourceMedia] KTX2 纹理加载失败，回退至原图:', source, error);
    return null;
  } finally {
    if (!hit) counters.fallbacks++;
  }
}

export async function restoreResourceTextures(current: () => boolean = () => true) {
  const pending = [...closedTextures];
  await Promise.all(Array.from({ length: Math.min(4, pending.length) }, async () => {
    while (current() && pending.length) {
      const ref = pending.pop()!;
      const restore = ref.deref();
      if (restore) await restore(current);
      else closedTextures.delete(ref);
    }
  }));
}

/** Preserve TextureLoader's synchronous texture handle while bytes arrive through the verified reader. */
export class ResourceTextureLoader extends THREE.TextureLoader {
  private decodeFlipY?: boolean;
  setDecodeFlipY(flipY: boolean) { this.decodeFlipY = flipY; return this; }
  override load(url: string, onLoad?: (texture: THREE.Texture<HTMLImageElement>) => void, onProgress?: (event: ProgressEvent) => void, onError?: (error: unknown) => void): THREE.Texture<HTMLImageElement> {
    const source = this.path + url;
    const flipY = this.decodeFlipY;
    if (!managedResourceURL(source)) {
      const texture = super.load(url, onLoad, onProgress, onError);
      if (flipY !== undefined) texture.flipY = flipY;
      return texture;
    }
    const texture = new THREE.Texture<HTMLImageElement>();
    let disposed = false;
    let cloned = false;
    let isBitmapBacked = false;
    const preLoadClones = new Set<WeakRef<THREE.Texture>>();

    interface BitmapHandleState {
      texture: THREE.Texture;
      isClone: boolean;
      desiredFlipY: boolean;
      bitmapFlipY: boolean | null;
      ownBitmap: ImageBitmap | null;
      disposed: boolean;
      flipEpoch: number;
      syncQueued: boolean;
    }

    const handleStates = new WeakMap<THREE.Texture, BitmapHandleState>();
    const preLoadCloneStates = new Set<WeakRef<BitmapHandleState>>();
    const rootState: BitmapHandleState = {
      texture,
      isClone: false,
      desiredFlipY: flipY ?? true,
      bitmapFlipY: null,
      ownBitmap: null,
      disposed: false,
      flipEpoch: 0,
      syncQueued: false,
    };
    handleStates.set(texture, rootState);

    let activeBitmap: ImageBitmap | null = null;
    const retainedBitmaps = new Set<ImageBitmap>();
    let closed = false;
    let flipping = false;
    let uploaded: (() => void) | null = null;

    const scheduleOrientationSync = (state: BitmapHandleState) => {
      if (!isBitmapBacked || state.disposed || state.bitmapFlipY === null || state.syncQueued) return;
      if ((state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) return;
      if (state.desiredFlipY === state.bitmapFlipY) return;
      state.syncQueued = true;
      queueMicrotask(() => {
        state.syncQueued = false;
        if (state.disposed || (state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) return;
        if (state.desiredFlipY === state.bitmapFlipY) return;
        const targetFlipY = state.desiredFlipY;
        const epoch = ++state.flipEpoch;
        if (!state.isClone) flipping = true;
        void (async () => {
          let next: ImageBitmap | null = null;
          const liveCandidate = state.ownBitmap ?? rootState.ownBitmap;
          const liveOrientation = state.ownBitmap ? state.bitmapFlipY : rootState.bitmapFlipY;
          if (
            liveCandidate &&
            liveOrientation !== null &&
            typeof createImageBitmap === 'function' &&
            liveCandidate.width > 0 &&
            liveCandidate.height > 0
          ) {
            try {
              next =
                targetFlipY === liveOrientation
                  ? await createImageBitmap(liveCandidate)
                  : await createImageBitmap(liveCandidate, { imageOrientation: 'flipY' });
            } catch {
              next = null;
            }
          }
          if (!next) {
            const response = await resourceFetch(source);
            if (!response.ok) return;
            const blob = await response.blob();
            next = await withDecodeSlot(() =>
              decodeScaledBitmap(blob, source, targetFlipY ? 'flipY' : 'none'),
            );
          }
          if (!state.isClone) flipping = false;
          if (
            state.disposed ||
            epoch !== state.flipEpoch ||
            (state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture
          ) {
            next.close?.();
            return;
          }
          const prevOwn = state.ownBitmap;
          state.ownBitmap = next;
          state.bitmapFlipY = targetFlipY;
          const TextureSourceCtor =
            (THREE as unknown as { TextureSource?: typeof THREE.Source }).TextureSource ?? THREE.Source;
          if (state.isClone) {
            prevOwn?.close?.();
            state.texture.source = new TextureSourceCtor(next as unknown as HTMLImageElement);
          } else {
            closed = false;
            activeBitmap = next;
            if (prevOwn && prevOwn !== next) {
              if (cloned) retainedBitmaps.add(prevOwn);
              else prevOwn.close?.();
            }
            // Always assign a fresh THREE.Source when cloned so flipping the original never
            // mutates any clone's shared Source.data behind its back.
            if (cloned) state.texture.source = new TextureSourceCtor(next as unknown as HTMLImageElement);
            else state.texture.image = next as unknown as HTMLImageElement;
            if (uploaded) state.texture.onUpdate = uploaded;
          }
          state.texture.needsUpdate = true;
          if (state.desiredFlipY !== state.bitmapFlipY) scheduleOrientationSync(state);
        })().catch(() => {
          if (!state.isClone) flipping = false;
        });
      });
    };

    const installReactiveFlipY = (target: THREE.Texture, state: BitmapHandleState) => {
      if (typeof createImageBitmap !== 'function') {
        target.flipY = state.desiredFlipY;
        return;
      }
      Object.defineProperty(target, 'flipY', {
        get: () => state.desiredFlipY,
        set: (value: boolean) => {
          const next = Boolean(value);
          if (next === state.desiredFlipY) return;
          state.desiredFlipY = next;
          state.flipEpoch++;
          scheduleOrientationSync(state);
        },
        configurable: true,
        enumerable: true,
      });
    };
    installReactiveFlipY(texture, rootState);

    const wrapPreLoadClone = (target: THREE.Texture) => {
      const origClone = target.clone.bind(target);
      target.clone = function () {
        cloned = true;
        const copy = origClone();
        if ((target as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) {
          applyCompressedTextureToTarget(target as unknown as THREE.CompressedTexture, copy, true);
        } else {
          const parentState = handleStates.get(target) ?? rootState;
          const cloneState: BitmapHandleState = {
            texture: copy,
            isClone: true,
            desiredFlipY: parentState.desiredFlipY,
            bitmapFlipY: parentState.bitmapFlipY,
            ownBitmap: null,
            disposed: false,
            flipEpoch: 0,
            syncQueued: false,
          };
          handleStates.set(copy, cloneState);
          installReactiveFlipY(copy, cloneState);
          copy.addEventListener('dispose', () => {
            cloneState.disposed = true;
            cloneState.ownBitmap?.close?.();
            cloneState.ownBitmap = null;
          });
          preLoadClones.add(new WeakRef(copy));
          if (!isBitmapBacked) preLoadCloneStates.add(new WeakRef(cloneState));
          wrapPreLoadClone(copy);
        }
        return copy;
      } as typeof target.clone;
    };
    wrapPreLoadClone(texture);
    const applyCompressedToTextureAndClones = (compressed: THREE.CompressedTexture) => {
      // Empty colorSpace is also an explicit request for raw shader samples.
      const apply = (handle: THREE.Texture) => applyCompressedTextureToTarget(
        compressed, handle, handle.userData.preserveColorSpace === true || handle.colorSpace !== THREE.NoColorSpace,
      );
      apply(texture);
      for (const cloneRef of preLoadClones) {
        const clone = cloneRef.deref();
        if (clone) {
          apply(clone);
        }
      }
      preLoadClones.clear();
      preLoadCloneStates.clear();
    };
    this.manager.itemStart(source);
    if (typeof createImageBitmap === 'function') {
      const restore: RestoreBitmap = async current => {
        if (disposed || !closed) return;
        const compressed = await tryLoadKtx2Texture(source, flipY ?? texture.flipY);
        if (compressed) {
          if (disposed || !closed || !current()) { compressed.dispose(); return; }
          closedTextures.delete(ref);
          closed = false;
          applyCompressedToTextureAndClones(compressed);
          return;
        }
        const response = await resourceFetch(source);
        if (!response.ok) throw Error(`Texture restore HTTP ${response.status}: ${source}`);
        const targetFlipY = rootState.desiredFlipY;
        const bitmap = await withDecodeSlot(async () =>
          decodeScaledBitmap(await response.blob(), source, targetFlipY ? 'flipY' : 'none'),
        );
        if (disposed || !closed || !current()) { bitmap.close(); return; }
        closedTextures.delete(ref);
        closed = false;
        activeBitmap = bitmap;
        rootState.ownBitmap = bitmap;
        rootState.bitmapFlipY = targetFlipY;
        texture.image = bitmap as unknown as HTMLImageElement;
        texture.onUpdate = uploaded;
        texture.needsUpdate = true;
        if (rootState.desiredFlipY !== rootState.bitmapFlipY) scheduleOrientationSync(rootState);
      };
      const ref = new WeakRef(restore);
      // Retain the recipe until disposal, including while onUpdate is null.
      recipes.set(texture, restore);
      uploaded = () => {
        if (!flipping && !cloned && !disposed) {
          closeBitmap();
          closedTextures.add(ref);
        }
      };
      const closeBitmap = () => {
        if (closed) return;
        closed = true;
        texture.onUpdate = null;
        activeBitmap?.close?.();
        activeBitmap = null;
        rootState.ownBitmap = null;
      };
      texture.addEventListener('dispose', () => {
        disposed = true;
        rootState.disposed = true;
        recipes.delete(texture);
        closedTextures.delete(ref);
        preLoadClones.clear();
        preLoadCloneStates.clear();
        closeBitmap();
        for (const bmp of retainedBitmaps) bmp.close?.();
        retainedBitmaps.clear();
      });
      void (async () => {
        const compressed = await tryLoadKtx2Texture(source, flipY ?? true);
        if (disposed) {
          compressed?.dispose();
          return;
        }
        if (compressed) {
          applyCompressedToTextureAndClones(compressed);
          onLoad?.(texture);
          return;
        }
        const response = await resourceFetch(source);
        if (response.ok === false) throw Error(`Texture HTTP ${response.status}: ${source}`);
        const blob = await response.blob();
        const decodeFlipY = rootState.desiredFlipY;
        const decoded = await withDecodeSlot(() =>
          decodeScaledBitmap(blob, source, decodeFlipY ? 'flipY' : 'none').then(
            bitmap => ({ kind: 'bitmap' as const, bitmap }),
            err => {
              if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') throw err;
              const tempUrl = URL.createObjectURL(blob);
              return new Promise<{ kind: 'image'; image: HTMLImageElement }>((resolve, reject) => {
                const img = new Image();
                img.onload = () => { URL.revokeObjectURL(tempUrl); resolve({ kind: 'image', image: img }); };
                img.onerror = e => { URL.revokeObjectURL(tempUrl); reject(e); };
                img.src = tempUrl;
              });
            },
          ),
        );
        if (decoded.kind === 'image') {
          if (disposed) return;
          texture.image = decoded.image;
          texture.needsUpdate = true;
          onLoad?.(texture);
          return;
        }
        const { bitmap } = decoded;
        if (disposed) {
          bitmap.close?.();
          return;
        }
        isBitmapBacked = true;
        activeBitmap = bitmap;
        rootState.ownBitmap = bitmap;
        rootState.bitmapFlipY = decodeFlipY;
        texture.image = bitmap as unknown as HTMLImageElement;
        texture.onUpdate = uploaded;
        texture.needsUpdate = true;
        for (const cloneRef of preLoadCloneStates) {
          const cloneState = cloneRef.deref();
          if (cloneState && !cloneState.disposed) {
            cloneState.bitmapFlipY = decodeFlipY;
            if (cloneState.desiredFlipY !== decodeFlipY) scheduleOrientationSync(cloneState);
          }
        }
        preLoadCloneStates.clear();
        onLoad?.(texture);
        if (rootState.desiredFlipY !== rootState.bitmapFlipY) {
          scheduleOrientationSync(rootState);
        }
      })()
        .catch(error => { this.manager.itemError(source); onError?.(error); })
        .finally(() => this.manager.itemEnd(source));
      return texture;
    }
    texture.addEventListener('dispose', () => { disposed = true; });
    void resourceObjectURL(source).then(object => new Promise<HTMLImageElement>((resolve, reject) => {
      if (typeof Image === 'undefined') {
        reject(new Error('HTMLImageElement is not available in this environment'));
        return;
      }
      const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = object;
    })).then(image => {
      if (disposed) return;
      texture.image = image; texture.needsUpdate = true; onLoad?.(texture);
    }).catch(error => { this.manager.itemError(source); onError?.(error); })
      .finally(() => this.manager.itemEnd(source));
    return texture;
  }
}
