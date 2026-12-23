import { shallowReactive } from 'vue';
import * as THREE from 'three';
import { assetURL, serializeCSSURL, setResourceMediaResolver } from './ResourceConfig';
import {
  managedResourceURL,
  onResourceLoaderDispose,
  resourceFetch,
  resourceObjectURL,
  retryResourceFailures,
} from './ResourceLoader';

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
  if (!ready && !started.has(url)) {
    const epoch = mediaEpoch;
    started.add(url);
    void resourceObjectURL(url).then(
      object => { if (epoch === mediaEpoch) images.set(url, object); },
      () => { if (epoch === mediaEpoch) failed.add(url); },
    );
  }
  return ready;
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
    return serializeCSSURL(await resourceObjectURL(new URL(assetURL(path), pageBase()).href));
  }));
  let index = 0;
  return css.replace(/url\(\s*(?:(["'])(mdpro3-asset:[\s\S]*?)\1|(mdpro3-asset:[^\s)]+))\s*\)/g, () => replacements[index++]);
}
// Only uploaded, closed bitmaps need decoding. The texture owns the callback,
// so the recovery registry cannot keep an abandoned texture or its image alive.
type RestoreBitmap = (current: () => boolean) => Promise<void>;
const recipes = new WeakMap<THREE.Texture, RestoreBitmap>();
const closedTextures = new Set<WeakRef<RestoreBitmap>>();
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
    if (flipY !== undefined) texture.flipY = flipY;
    let disposed = false;
    let cloned = false;
    const origClone = texture.clone.bind(texture);
    texture.clone = function () {
      cloned = true;
      return origClone();
    } as typeof texture.clone;
    this.manager.itemStart(source);
    if (typeof createImageBitmap === 'function') {
      let activeBitmap: ImageBitmap | null = null;
      let closed = false;
      let flipping = false;
      const restore: RestoreBitmap = async current => {
        if (disposed || !closed) return;
        const response = await resourceFetch(source);
        if (!response.ok) throw Error(`Texture restore HTTP ${response.status}: ${source}`);
        const bitmap = await createImageBitmap(await response.blob(), {
          imageOrientation: texture.flipY ? 'flipY' : 'none',
        });
        if (disposed || !closed || !current()) { bitmap.close(); return; }
        closedTextures.delete(ref);
        closed = false;
        activeBitmap = bitmap;
        texture.image = bitmap as unknown as HTMLImageElement;
        texture.onUpdate = uploaded;
        texture.needsUpdate = true;
      };
      const ref = new WeakRef(restore);
      // Retain the recipe until disposal, including while onUpdate is null.
      recipes.set(texture, restore);
      const uploaded = () => {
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
      };
      texture.addEventListener('dispose', () => {
        disposed = true;
        recipes.delete(texture);
        closedTextures.delete(ref);
        closeBitmap();
      });
      void resourceFetch(source)
        .then(r => {
          if (r.ok === false) throw Error(`Texture HTTP ${r.status}: ${source}`);
          return r.blob();
        })
        .then(b =>
          createImageBitmap(b, flipY === undefined ? undefined : { imageOrientation: flipY ? 'flipY' : 'none' }).then(
            bitmap => ({ kind: 'bitmap' as const, bitmap }),
            err => {
              if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') throw err;
              const tempUrl = URL.createObjectURL(b);
              return new Promise<{ kind: 'image'; image: HTMLImageElement }>((resolve, reject) => {
                const img = new Image();
                img.onload = () => { URL.revokeObjectURL(tempUrl); resolve({ kind: 'image', image: img }); };
                img.onerror = e => { URL.revokeObjectURL(tempUrl); reject(e); };
                img.src = tempUrl;
              });
            },
          ),
        )
        .then(decoded => {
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
          activeBitmap = bitmap;
          texture.image = bitmap as unknown as HTMLImageElement;
          texture.onUpdate = uploaded;
          texture.needsUpdate = true;
          onLoad?.(texture);
          if (flipY === undefined && typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) {
            queueMicrotask(() => queueMicrotask(() => {
              if (closed || disposed || !texture.flipY || activeBitmap !== bitmap) return;
              flipping = true;
              void createImageBitmap(bitmap, { imageOrientation: 'flipY' })
                .then(flipped => {
                  flipping = false;
                  if (closed || disposed || activeBitmap !== bitmap) {
                    flipped.close?.();
                    return;
                  }
                  activeBitmap = flipped;
                  bitmap.close?.();
                  texture.image = flipped as unknown as HTMLImageElement;
                  texture.needsUpdate = true;
                }, () => {
                  flipping = false;
                });
            }));
          }
        })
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
