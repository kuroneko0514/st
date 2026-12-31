import { getCurrentInstance, getCurrentScope, onScopeDispose, onUnmounted, shallowReactive } from 'vue';
import { clearTextureUploaded, closeTextureBitmap, trackTextureLifetime, getTextureBackingState } from './TextureBacking';
export { getTextureBackingState, canReuploadTexture } from './TextureBacking';
import * as THREE from 'three';
import { assetURL, serializeCSSURL, setResourceMediaResolver } from './ResourceConfig';
import {
  managedResourceURL, retainResourceObjectURL, resourceStats,
  onResourceLoaderDispose,
  resolveManagedKtx2URL,
  resourceFetch,
  resourceObjectURL,
  touchResourceObjectURL,
  retryResourceFailures,
} from './ResourceLoader';
import {
  applyCompressedTextureToTarget,
  clearCompressedTextureHooks,
  hasHardwareKtx2Support,
  isCompressedCloneWrapped,
  isKtx2HeaderIncompatible,
  isKtx2TextureUploadCompatible,
  isPreferKtx2Enabled,
  isValidKtx2Buffer,
  ktx2OrientationMatches,
  parseKtx2Buffer, ktx2Generation, waitForKtx2Probe,
  readKtx2Header,
  readKtx2Orientation,
  type Ktx2HeaderInfo,
} from './Ktx2TextureSupport';

const images = shallowReactive(new Map<string, string>()), started = new Set<string>(), failed = new Set<string>();
let mediaEpoch = 0;

// An image can also be read inside a cached computed, so a render that does
// not touch it is not evidence that its URL is no longer in use.
const inactiveViews = new WeakSet<object>();
const viewLeases = new WeakMap<object, Map<string, () => void>>();
function currentViewLeases() {
  const component = getCurrentInstance();
  const scope = component ?? getCurrentScope();
  if (!scope) return;
  let leases = viewLeases.get(scope);
  if (!leases) {
    leases = new Map();
    viewLeases.set(scope, leases);
    const cleanup = () => {
      for (const release of leases!.values()) release();
      leases!.clear();
      inactiveViews.add(leases!);
      viewLeases.delete(scope);
    };
    if (component) onUnmounted(cleanup, component);
    else onScopeDispose(cleanup);
  }
  return leases;
}
function retainForView(url: string, leases = currentViewLeases()) {
  if (leases && !leases.has(url)) {
    const release = retainResourceObjectURL(url);
    if (release) leases.set(url, release);
  }
}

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
    if (touchResourceObjectURL(ready)) {
      retainForView(ready);
      return ready;
    }
    images.delete(url);
    started.delete(url);
  }
  if (!started.has(url)) {
    const epoch = mediaEpoch;
    const leases = currentViewLeases();
    started.add(url);
    void resourceObjectURL(url).then(
      object => {
        if (epoch !== mediaEpoch) return;
        if (leases && !inactiveViews.has(leases)) retainForView(object, leases);
        images.set(url, object);
      },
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

async function withDecodeSlot<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (activeTextureDecodes >= maxTextureDecodeConcurrency) {
    await new Promise<void>((resolve, reject) => {
      const resume = () => { signal?.removeEventListener('abort', cancel); resolve(); };
      const cancel = () => {
        const index = decodeWaiters.indexOf(resume);
        if (index >= 0) decodeWaiters.splice(index, 1);
        reject(signal?.reason);
      };
      decodeWaiters.push(resume);
      if (signal?.aborted) cancel();
      else signal?.addEventListener('abort', cancel, { once: true });
    });
  } else {
    activeTextureDecodes++;
  }
  try {
    signal?.throwIfAborted();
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
  orientation?: 'flipY' | 'none', signal?: AbortSignal,
): Promise<ImageBitmap> {
  const baseOptions = orientation === undefined ? undefined : { imageOrientation: orientation };
  signal?.throwIfAborted();
  resourceStats?.(signal)?.add('bitmapDecodes');
  const bitmap = await createImageBitmap(blob, baseOptions);
  if (signal?.aborted) { bitmap.close(); signal.throwIfAborted(); }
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

const ktx2Headers = new WeakMap<THREE.CompressedTexture, Ktx2HeaderInfo>();

function effectiveCompressedColorSpace(
  handle: THREE.Texture,
  compressed?: THREE.CompressedTexture,
): string {
  const preserve = handle.userData?.preserveColorSpace === true || handle.colorSpace !== THREE.NoColorSpace;
  return preserve ? handle.colorSpace : (compressed?.colorSpace || handle.colorSpace);
}

async function tryLoadKtx2Texture(
  source: string,
  expectedFlipY: boolean,
  signal?: AbortSignal,
  resolveTargetColorSpace?: (compressed?: THREE.CompressedTexture) => string,
): Promise<THREE.CompressedTexture | null> {
  if (!isPreferKtx2Enabled?.()) return null;
  const counters = currentStats();
  const metrics = resourceStats?.(signal);
  const current = () => !signal?.aborted && counters === currentStats() && isPreferKtx2Enabled() && hasHardwareKtx2Support();
  let parsing = false, hit = false;
  try {
    await waitForKtx2Probe?.();
    if (!current()) return null;
    const url = await resolveManagedKtx2URL(source);
    if (!url || !current()) return null;
    metrics?.add('ktx2Reads');
    const response = await resourceFetch(url, { signal });
    if (!response.ok || !current()) return null;
    const buffer = await response.arrayBuffer();
    if (!current() || !isValidKtx2Buffer(buffer) ||
        !ktx2OrientationMatches(readKtx2Orientation(buffer), expectedFlipY)) return null;
    const header = readKtx2Header?.(buffer) ?? null;
    if (header && isKtx2HeaderIncompatible?.(header, undefined, resolveTargetColorSpace?.())) return null;
    parsing = true;
    const texture = await parseKtx2Buffer(buffer, signal);
    if (!current()) { texture.dispose(); return null; }
    const targetColorSpace = resolveTargetColorSpace?.(texture);
    if (isKtx2TextureUploadCompatible && !isKtx2TextureUploadCompatible(texture, header, undefined, targetColorSpace)) {
      texture.dispose();
      console.warn('[ResourceMedia] KTX2 纹理格式或尺寸不兼容 WebGL2 上传，回退至原图:', source, {
        format: texture.format,
        mips: texture.mipmaps?.length ?? 0,
        colorSpace: targetColorSpace,
        header,
      });
      return null;
    }
    if (header && texture && typeof texture === 'object') ktx2Headers.set(texture, header);
    counters.hits++;
    hit = true;
    return texture;
  } catch (error) {
    if (!current() || (error instanceof DOMException && error.name === 'AbortError')) return null;
    if (parsing) { counters.transcodeFailed++; metrics?.add('transcodeFailures'); }
    console.warn('[ResourceMedia] KTX2 纹理加载失败，回退至原图:', source, error);
    return null;
  } finally {
    if (!hit) { counters.fallbacks++; metrics?.add('fallbacks'); }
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
  private signal?: AbortSignal;
  setSignal(signal?: AbortSignal) { this.signal = signal; return this; }
  private decodeFlipY?: boolean;
  setDecodeFlipY(flipY: boolean) { this.decodeFlipY = flipY; return this; }
  private allowKtx2 = true;
  setAllowKtx2(allow: boolean) { this.allowKtx2 = Boolean(allow); return this; }
  override load(url: string, onLoad?: (texture: THREE.Texture<HTMLImageElement>) => void, onProgress?: (event: ProgressEvent) => void, onError?: (error: unknown) => void): THREE.Texture<HTMLImageElement> {
    const signal = this.signal;
    signal?.throwIfAborted();
    const source = this.path + url;
    const flipY = this.decodeFlipY;
    const allowKtx2 = this.allowKtx2;
    if (!managedResourceURL(source)) {
      const texture = super.load(url, onLoad, onProgress, onError);
      trackTextureLifetime?.(texture);
      if (flipY !== undefined) texture.flipY = flipY;
      return texture;
    }
    const texture = new THREE.Texture<HTMLImageElement>();
    trackTextureLifetime?.(texture);
    let disposed = false;

    let isBitmapBacked = false;
    const preLoadClones = new Set<WeakRef<THREE.Texture>>();

    interface BitmapHandleState {
      texture: THREE.Texture;
      desiredFlipY: boolean;
      bitmapFlipY: boolean | null;
      uploadedVersion?: number;
      restoreRef?: WeakRef<RestoreBitmap>;
      closed?: boolean;
      disposed: boolean;
      flipEpoch: number;
      syncQueued: boolean;
    }

    const handleStates = new WeakMap<THREE.Texture, BitmapHandleState>();
    const preLoadCloneStates = new Set<WeakRef<BitmapHandleState>>();
    const rootState: BitmapHandleState = {
      texture,
      desiredFlipY: flipY ?? true,
      bitmapFlipY: null,
      disposed: false,
      flipEpoch: 0,
      syncQueued: false,
    };
    handleStates.set(texture, rootState);

    // A clone sharing Source.data is a real owner. Close a retired image
    // only once the last handle has detached or been disposed.
    const hasClones = () => {
      for (const ref of preLoadClones) {
        const copy = ref.deref();
        if (copy && !handleStates.get(copy)?.disposed) return true;
        preLoadClones.delete(ref);
      }
      return false;
    };
    // A shared bitmap stays readable until every live handle has uploaded
    // its current version. Each handle then has its own context restore recipe.
    const releaseBitmap = (bitmap: ImageBitmap | null) => {
      if (!bitmap || typeof bitmap.close !== 'function') return;
      const users: BitmapHandleState[] = [];
      const collect = (state?: BitmapHandleState) => {
        if (state && !state.disposed && Object.is(state.texture.image, bitmap)) users.push(state);
      };
      collect(rootState);
      for (const ref of preLoadClones) {
        const copy = ref.deref();
        if (copy) collect(handleStates.get(copy));
        else preLoadClones.delete(ref);
      }
      if (users.some(state => state.uploadedVersion !== state.texture.version)) return;
      if (closeTextureBitmap) closeTextureBitmap(bitmap);
      else if (!users.some(state => state.closed)) bitmap.close();
      for (const state of users) {
        state.closed = true;
        state.texture.onUpdate = null;
        if (state.restoreRef) closedTextures.add(state.restoreRef);
      }
    };
    const watchUpload = (state: BitmapHandleState) => {
      state.closed = false;
      state.uploadedVersion = undefined;
      if (state.restoreRef) closedTextures.delete(state.restoreRef);
      state.texture.onUpdate = () => {
        if (!state.disposed && isBitmapBacked) {
          state.uploadedVersion = state.texture.version;
          releaseBitmap(state.texture.image as ImageBitmap);
        }
      };
    };

    const scheduleOrientationSync = (state: BitmapHandleState) => {
      if (!isBitmapBacked || state.disposed || state.bitmapFlipY === null || state.syncQueued) return;
      if ((state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) return;
      if (state.desiredFlipY === state.bitmapFlipY && state.texture.image) return;
      state.syncQueued = true;
      queueMicrotask(() => {
        state.syncQueued = false;
        if (state.disposed || (state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) return;
        if (state.desiredFlipY === state.bitmapFlipY && state.texture.image) return;
        const targetFlipY = state.desiredFlipY;
        const epoch = ++state.flipEpoch;
        void (async () => {
          let next: ImageBitmap | null = null;
          const liveCandidate = state.closed ? null : state.texture.image as ImageBitmap | null;
          const liveOrientation = state.bitmapFlipY;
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
            const response = await resourceFetch(source, { signal });
            if (!response.ok) throw Error('Texture orientation HTTP ' + response.status);
            const blob = await response.blob();
            next = await withDecodeSlot(() =>
              decodeScaledBitmap(blob, source, targetFlipY ? 'flipY' : 'none', signal), signal,
            );
          }
          if (
            signal?.aborted ||
            state.disposed ||
            epoch !== state.flipEpoch ||
            (state.texture as unknown as { isCompressedTexture?: boolean }).isCompressedTexture
          ) {
            next.close?.();
            return;
          }
          const previous = state.texture.image as ImageBitmap | null;
          state.bitmapFlipY = targetFlipY;
          state.texture.source = new THREE.Source(next);
          watchUpload(state);
          releaseBitmap(previous);
          state.texture.needsUpdate = true;
          if (state.desiredFlipY !== state.bitmapFlipY) scheduleOrientationSync(state);
        })().catch(error => {
          if (!signal?.aborted && !state.disposed) console.warn('[ResourceMedia] 纹理方向同步失败', source, error);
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

    const decodeStandaloneBitmap = (state: BitmapHandleState) => {
      if (state.disposed || signal?.aborted) return;
      const targetFlipY = state.desiredFlipY;
      const epoch = ++state.flipEpoch;
      void (async () => {
        const response = await resourceFetch(source, { signal });
        if (!response.ok) throw Error('Texture clone HTTP ' + response.status);
        const blob = await response.blob();
        const bitmap = await withDecodeSlot(() =>
          decodeScaledBitmap(blob, source, targetFlipY ? 'flipY' : 'none', signal), signal,
        );
        if (signal?.aborted || state.disposed || epoch !== state.flipEpoch) {
          bitmap.close?.();
          return;
        }
        isBitmapBacked = true;
        state.bitmapFlipY = targetFlipY;
        state.texture.source = new THREE.Source(bitmap);
        watchUpload(state);
        state.texture.needsUpdate = true;
        if (state.desiredFlipY !== state.bitmapFlipY) scheduleOrientationSync(state);
      })().catch(error => {
        if (!signal?.aborted && !state.disposed) console.warn('[ResourceMedia] 冲突 clone 原图回退失败', source, error);
      });
    };

    const preLoadCloneWrapped = new WeakSet<THREE.Texture>();
    const deescalateCompressedFlipY = (handle: THREE.Texture, desiredFlipY: boolean) => {
      const existing = handleStates.get(handle);
      if (existing?.disposed || signal?.aborted) return;
      const wantsMip =
        handle.minFilter === THREE.LinearMipmapLinearFilter ||
        handle.minFilter === THREE.LinearMipmapNearestFilter ||
        handle.minFilter === THREE.NearestMipmapLinearFilter ||
        handle.minFilter === THREE.NearestMipmapNearestFilter;
      delete (handle as unknown as { isCompressedTexture?: boolean }).isCompressedTexture;
      handle.mipmaps = [];
      handle.format = THREE.RGBAFormat;
      handle.type = THREE.UnsignedByteType;
      delete (handle as unknown as { generateMipmaps?: boolean }).generateMipmaps;
      handle.generateMipmaps = wantsMip;
      delete (handle as unknown as { flipY?: boolean }).flipY;
      handle.source = new THREE.Source(null);
      handle.onUpdate = null;
      clearTextureUploaded?.(handle);
      clearCompressedTextureHooks?.(handle);

      const state: BitmapHandleState = existing ?? {
        texture: handle,
        desiredFlipY,
        bitmapFlipY: null,
        disposed: false,
        flipEpoch: 0,
        syncQueued: false,
      };
      state.desiredFlipY = desiredFlipY;
      state.bitmapFlipY = null;
      state.closed = false;
      state.uploadedVersion = undefined;
      handleStates.set(handle, state);
      installReactiveFlipY(handle, state);
      if (!state.restoreRef) installRecipe(state);
      if (handle !== texture) preLoadClones.add(new WeakRef(handle));
      if (!preLoadCloneWrapped.has(handle)) wrapPreLoadClone(handle);
      decodeStandaloneBitmap(state);
    };

    const wrapPreLoadClone = (target: THREE.Texture) => {
      if (preLoadCloneWrapped.has(target)) return;
      preLoadCloneWrapped.add(target);
      const origClone = target.clone.bind(target);
      target.clone = function () {
        const copy = origClone();
        trackTextureLifetime?.(copy);
        if ((target as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) {
          if (!isCompressedCloneWrapped?.(target) && !(copy as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) {
            applyCompressedTextureToTarget(target as unknown as THREE.CompressedTexture, copy, true);
          }
        } else {
          const parentState = handleStates.get(target) ?? rootState;
          const cloneState: BitmapHandleState = {
            texture: copy,
            desiredFlipY: parentState.desiredFlipY,
            bitmapFlipY: parentState.bitmapFlipY,
            disposed: false,
            flipEpoch: 0,
            syncQueued: false,
          };
          handleStates.set(copy, cloneState);
          installReactiveFlipY(copy, cloneState);
          installRecipe(cloneState);
          if (isBitmapBacked) watchUpload(cloneState);
          preLoadClones.add(new WeakRef(copy));
          if (!isBitmapBacked) preLoadCloneStates.add(new WeakRef(cloneState));
          // A late clone cannot upload a closed Source. Detach before
          // re-decoding, leaving the already uploaded root untouched.
          if (isBitmapBacked && getTextureBackingState?.(copy) === 'closed') {
            copy.source = new THREE.Source(null);
            scheduleOrientationSync(cloneState);
          }
          wrapPreLoadClone(copy);
        }
        return copy;
      } as typeof target.clone;
    };
    wrapPreLoadClone(texture);
    const applyCompressedToTextureAndClones = (
      compressed: THREE.CompressedTexture,
      header: Ktx2HeaderInfo | null,
      ktx2FlipY: boolean,
    ) => {
      // Empty colorSpace is also an explicit request for raw shader samples.
      const compressedOpts = { bakedFlipY: ktx2FlipY, onFlipYConflict: deescalateCompressedFlipY };
      const apply = (handle: THREE.Texture) => applyCompressedTextureToTarget(
        compressed,
        handle,
        handle.userData.preserveColorSpace === true || handle.colorSpace !== THREE.NoColorSpace,
        compressedOpts,
      );
      apply(texture);
      const retainedBitmapClones: Array<WeakRef<THREE.Texture>> = [];
      for (const cloneRef of preLoadClones) {
        const clone = cloneRef.deref();
        const cloneState = clone ? handleStates.get(clone) : undefined;
        if (!clone || !cloneState || cloneState.disposed) continue;
        const cloneCompatible = cloneState.desiredFlipY === ktx2FlipY &&
          (!isKtx2TextureUploadCompatible || isKtx2TextureUploadCompatible(
            compressed, header, undefined, effectiveCompressedColorSpace(clone, compressed),
          ));
        if (cloneCompatible) {
          apply(clone);
        } else {
          // Detach conflicting pre-load clones onto their own original-image decode
          // rather than silently flipping orientation or forcing an incompatible sRGB/linear format.
          clone.source = new THREE.Source(null);
          retainedBitmapClones.push(cloneRef);
          decodeStandaloneBitmap(cloneState);
        }
      }
      preLoadClones.clear();
      for (const ref of retainedBitmapClones) preLoadClones.add(ref);
      preLoadCloneStates.clear();
    };
    const installRecipe = (state: BitmapHandleState) => {
      const handle = state.texture;
      const restore: RestoreBitmap = async current => {
        if (state.disposed || !state.closed || signal?.aborted) return;
        const targetFlipY = state.desiredFlipY;
        const valid = () => !state.disposed && state.closed && current() && !signal?.aborted;
        const compressed = allowKtx2
          ? await tryLoadKtx2Texture(source, targetFlipY, signal, comp => effectiveCompressedColorSpace(handle, comp))
          : null;
        if (compressed) {
          if (!valid()) { compressed.dispose(); return; }
          const header = ktx2Headers.get(compressed) ?? null;
          const stillCompatible = state.desiredFlipY === targetFlipY &&
            (!isKtx2TextureUploadCompatible || isKtx2TextureUploadCompatible(
              compressed, header, undefined, effectiveCompressedColorSpace(handle, compressed),
            ));
          if (stillCompatible) {
            closedTextures.delete(ref);
            state.closed = false;
            handle.source = new THREE.Source(null);
            applyCompressedTextureToTarget(
              compressed,
              handle,
              handle.userData.preserveColorSpace === true || handle.colorSpace !== THREE.NoColorSpace,
              { bakedFlipY: targetFlipY, onFlipYConflict: deescalateCompressedFlipY },
            );
            return;
          }
          compressed.dispose();
        }
        if (!valid()) return;
        const response = await resourceFetch(source, { signal });
        if (!response.ok) throw Error(`Texture restore HTTP ${response.status}: ${source}`);
        const bitmap = await withDecodeSlot(async () =>
          decodeScaledBitmap(await response.blob(), source, targetFlipY ? 'flipY' : 'none', signal), signal,
        );
        if (!valid()) { bitmap.close(); return; }
        state.bitmapFlipY = targetFlipY;
        handle.source = new THREE.Source(bitmap);
        watchUpload(state);
        handle.needsUpdate = true;
        if (state.desiredFlipY !== targetFlipY) scheduleOrientationSync(state);
      };
      const ref = state.restoreRef = new WeakRef(restore);
      recipes.set(handle, restore);
      handle.addEventListener('dispose', () => {
        if (state.disposed) return;
        if (state === rootState) disposed = true;
        state.disposed = true;
        recipes.delete(handle);
        closedTextures.delete(ref);
        if (!state.closed) releaseBitmap(handle.image as ImageBitmap | null);
      });
    };
    installRecipe(rootState);
    this.manager.itemStart(source);
    if (typeof createImageBitmap === 'function') {
      void (async () => {
        const ktx2FlipY = rootState.desiredFlipY;
        const compressed = allowKtx2
          ? await tryLoadKtx2Texture(source, ktx2FlipY, signal, comp => effectiveCompressedColorSpace(texture, comp))
          : null;
        if (signal?.aborted || (disposed && !hasClones())) {
          compressed?.dispose();
          signal?.throwIfAborted();
          return;
        }
        if (compressed) {
          const header = ktx2Headers.get(compressed) ?? null;
          const rootStillCompatible = rootState.desiredFlipY === ktx2FlipY &&
            (!isKtx2TextureUploadCompatible || isKtx2TextureUploadCompatible(
              compressed, header, undefined, effectiveCompressedColorSpace(texture, compressed),
            ));
          if (rootStillCompatible) {
            applyCompressedToTextureAndClones(compressed, header, ktx2FlipY);
            if (!disposed) onLoad?.(texture);
            return;
          }
          compressed.dispose();
        }
        const response = await resourceFetch(source, { signal });
        if (response.ok === false) throw Error(`Texture HTTP ${response.status}: ${source}`);
        const blob = await response.blob();
        signal?.throwIfAborted();
        const decodeFlipY = rootState.desiredFlipY;
        const decoded = await withDecodeSlot(() =>
          decodeScaledBitmap(blob, source, decodeFlipY ? 'flipY' : 'none', signal).then(
            bitmap => ({ kind: 'bitmap' as const, bitmap }),
            err => {
              signal?.throwIfAborted();
              if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') throw err;
              const tempUrl = URL.createObjectURL(blob);
              return new Promise<{ kind: 'image'; image: HTMLImageElement }>((resolve, reject) => {
                const img = new Image();
                img.onload = () => { URL.revokeObjectURL(tempUrl); resolve({ kind: 'image', image: img }); };
                img.onerror = e => { URL.revokeObjectURL(tempUrl); reject(e); };
                img.src = tempUrl;
              });
            },
          ), signal,
        );
        if (signal?.aborted) {
          if (decoded.kind === 'bitmap') decoded.bitmap.close();
          signal.throwIfAborted();
        }
        if (decoded.kind === 'image') {
          if (disposed && !hasClones()) return;
          texture.image = decoded.image;
          texture.needsUpdate = true;
          if (!disposed) onLoad?.(texture);
          return;
        }
        const { bitmap } = decoded;
        if (disposed && !hasClones()) {
          bitmap.close?.();
          return;
        }
        isBitmapBacked = true;
        watchUpload(rootState);
        rootState.bitmapFlipY = decodeFlipY;
        texture.image = bitmap as unknown as HTMLImageElement;
        texture.needsUpdate = true;
        for (const cloneRef of preLoadCloneStates) {
          const cloneState = cloneRef.deref();
          if (cloneState && !cloneState.disposed) {
            watchUpload(cloneState);
            cloneState.bitmapFlipY = decodeFlipY;
            if (cloneState.desiredFlipY !== decodeFlipY) scheduleOrientationSync(cloneState);
          }
        }
        preLoadCloneStates.clear();
        if (!disposed) onLoad?.(texture);
        if (rootState.desiredFlipY !== rootState.bitmapFlipY) {
          scheduleOrientationSync(rootState);
        }
      })()
        .catch(error => { this.manager.itemError(source); onError?.(error); })
        .finally(() => this.manager.itemEnd(source));
      return texture;
    }
    void resourceFetch(source, { signal }).then(response => response.blob()).then(blob => new Promise<HTMLImageElement>((resolve, reject) => {
      signal?.throwIfAborted();
      if (typeof Image === 'undefined') {
        reject(new Error('HTMLImageElement is not available in this environment'));
        return;
      }
      const object = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(object); resolve(image); };
      image.onerror = e => { URL.revokeObjectURL(object); reject(e); };
      image.src = object;
    })).then(image => {
      signal?.throwIfAborted();
      if (disposed && !hasClones()) return;
      texture.image = image; texture.needsUpdate = true;
      if (!disposed) onLoad?.(texture);
    }).catch(error => { this.manager.itemError(source); onError?.(error); })
      .finally(() => this.manager.itemEnd(source));
    return texture;
  }
}
