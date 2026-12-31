import * as THREE from 'three';

export interface Ktx2Capabilities {
  initialized: boolean;
  supported: boolean;
  astc: boolean;
  bptc: boolean;
  etc2: boolean;
  etc1: boolean;
  dxt: boolean;
  pvrtc: boolean;
  transcoderPath: string;
}

export type Ktx2Orientation = 'ru' | 'rd' | 'unknown';

interface Ktx2LoaderLike {
  setTranscoderPath(path: string): this;
  detectSupport(renderer: THREE.WebGLRenderer): this;
  parse(
    buffer: ArrayBuffer,
    onLoad: (texture: THREE.CompressedTexture) => void,
    onError?: (error: unknown) => void,
  ): void;
  dispose(): void;
  workerConfig?: {
    astcSupported?: boolean;
    bptcSupported?: boolean;
    etc2Supported?: boolean;
    etc1Supported?: boolean;
    dxtSupported?: boolean;
    pvrtcSupported?: boolean;
  } | null;
}

const KTX2_MAGIC = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];

let loaderGeneration = 0;
let contextOwner: THREE.WebGLRenderer | undefined;
let probe: Promise<void> | undefined;
let finishProbe: (() => void) | undefined;
export function ktx2Generation() { return loaderGeneration; }
export function waitForKtx2Probe() { return probe; }
const pendingParses = new Set<(error: unknown) => void>();
let preferKtx2 = true;
let activeLoader: Ktx2LoaderLike | null = null;
let loaderPending: Promise<Ktx2LoaderLike | null> | null = null;
let activeTranscoderPath = './basis/';
let customParser: ((buffer: ArrayBuffer) => Promise<THREE.CompressedTexture>) | null = null;
let capabilities: Ktx2Capabilities = {
  initialized: false,
  supported: false,
  astc: false,
  bptc: false,
  etc2: false,
  etc1: false,
  dxt: false,
  pvrtc: false,
  transcoderPath: activeTranscoderPath,
};

export function setPreferKtx2(enabled: boolean): void {
  preferKtx2 = Boolean(enabled);
}

export function isPreferKtx2Enabled(): boolean {
  return preferKtx2;
}

export function getKtx2Capabilities(): Readonly<Ktx2Capabilities> {
  return { ...capabilities };
}

export function hasHardwareKtx2Support(): boolean {
  return Boolean(customParser) || (capabilities.initialized && capabilities.supported);
}

/** Map a PNG/WebP/JPG texture URL to its sibling .ktx2 variant URL (preserving query/hash if any). */
export function ktx2VariantURL(url: string): string | undefined {
  if (!url || /^(blob:|data:)/.test(url)) return undefined;
  const match = url.match(/^([^?#]+?)(\.(?:png|webp|jpe?g))([?#].*)?$/i);
  if (!match) return undefined;
  return `${match[1]}.ktx2${match[3] ?? ''}`;
}

/** Validate the 12-byte KTX2 file identifier. */
export function isValidKtx2Buffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 80) return false;
  const header = new Uint8Array(buffer, 0, 12);
  for (let i = 0; i < KTX2_MAGIC.length; i++) {
    if (header[i] !== KTX2_MAGIC[i]) return false;
  }
  return true;
}

/**
 * Inspect the optional `KTXorientation` key/value metadata from a KTX2 header.
 * `'ru'` = right/up (GL bottom-up, matches Three.js `flipY = true`);
 * `'rd'` = right/down (top-down, matches Unity/Spine `flipY = false`).
 */
export function readKtx2Orientation(buffer: ArrayBuffer): Ktx2Orientation {
  if (!isValidKtx2Buffer(buffer)) return 'unknown';
  const view = new DataView(buffer);
  const kvdByteOffset = view.getUint32(56, true);
  const kvdByteLength = view.getUint32(60, true);
  if (!kvdByteOffset || !kvdByteLength || kvdByteOffset + kvdByteLength > buffer.byteLength) return 'unknown';
  const bytes = new Uint8Array(buffer, kvdByteOffset, kvdByteLength);
  const decoder = new TextDecoder('utf-8');
  let pos = 0;
  while (pos + 4 <= bytes.length) {
    const entryLen = new DataView(buffer, kvdByteOffset + pos, 4).getUint32(0, true);
    pos += 4;
    if (!entryLen || pos + entryLen > bytes.length) break;
    const entry = bytes.subarray(pos, pos + entryLen);
    const nul = entry.indexOf(0);
    if (nul > 0) {
      const key = decoder.decode(entry.subarray(0, nul));
      if (key === 'KTXorientation') {
        const value = decoder.decode(entry.subarray(nul + 1)).replace(/\0+$/, '').toLowerCase();
        if (value.startsWith('ru')) return 'ru';
        if (value.startsWith('rd')) return 'rd';
      }
    }
    pos += (entryLen + 3) & ~3;
  }
  return 'unknown';
}

/** Check whether a KTX2 container's stored orientation matches the requested Three.js flipY contract. */
export function ktx2OrientationMatches(orientation: Ktx2Orientation, expectedFlipY: boolean): boolean {
  if (orientation === 'unknown') return true;
  return expectedFlipY ? orientation === 'ru' : orientation === 'rd';
}

function defaultTranscoderPath(): string {
  if (typeof window !== 'undefined' && typeof (window as { __MDPRO3_BASIS_PATH__?: unknown }).__MDPRO3_BASIS_PATH__ === 'string') {
    return (window as unknown as { __MDPRO3_BASIS_PATH__: string }).__MDPRO3_BASIS_PATH__;
  }
  if (typeof location !== 'undefined' && /^https?:/.test(location.href)) {
    return new URL('./basis/', location.href).href;
  }
  return './basis/';
}

export async function initKtx2Support(
  renderer: THREE.WebGLRenderer,
  transcoderPath = defaultTranscoderPath(),
): Promise<Readonly<Ktx2Capabilities>> {
  activeTranscoderPath = transcoderPath;
  disposeKtx2Support();
  contextOwner = renderer;
  const generation = loaderGeneration;
  loaderPending = (async () => {
    let loader: Ktx2LoaderLike | undefined;
    try {
      const mod = await import('three/examples/jsm/loaders/KTX2Loader.js');
      if (generation !== loaderGeneration) return null;
      loader = new mod.KTX2Loader() as unknown as Ktx2LoaderLike;
      loader.setTranscoderPath(transcoderPath);
      loader.detectSupport(renderer);
      const cfg = loader.workerConfig ?? {};
      const supported = Boolean(
        cfg.astcSupported || cfg.bptcSupported || cfg.etc2Supported || cfg.dxtSupported || cfg.pvrtcSupported || cfg.etc1Supported,
      );
      capabilities = {
        initialized: true,
        supported,
        astc: Boolean(cfg.astcSupported),
        bptc: Boolean(cfg.bptcSupported),
        etc2: Boolean(cfg.etc2Supported),
        etc1: Boolean(cfg.etc1Supported),
        dxt: Boolean(cfg.dxtSupported),
        pvrtc: Boolean(cfg.pvrtcSupported),
        transcoderPath,
      };
      if (!supported) {
        loader.dispose();
        return null;
      }
      activeLoader = loader;
      return loader;
    } catch (error) {
      loader?.dispose();
      if (generation !== loaderGeneration) return null;
      capabilities = {
        initialized: true,
        supported: false,
        astc: false,
        bptc: false,
        etc2: false,
        etc1: false,
        dxt: false,
        pvrtc: false,
        transcoderPath,
      };
      console.warn('[Ktx2TextureSupport] KTX2Loader 初始化失败，自动回退 PNG/WebP', error);
      return null;
    }
  })();
  // A single deadline per context, even when hundreds of textures arrive together.
  const pending = loaderPending;
  probe = new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      if (finishProbe === finish) finishProbe = undefined;
      resolve();
    };
    const timer = setTimeout(finish, 1200);
    finishProbe = finish;
    void pending.then(finish, finish);
  });
  await probe;
  return getKtx2Capabilities();
}

export function parseKtx2Buffer(buffer: ArrayBuffer, signal?: AbortSignal, timeoutMs = 15_000): Promise<THREE.CompressedTexture> {
  return new Promise((resolve, reject) => {
    const generation = loaderGeneration;
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      return pendingParses.delete(fail);
    };
    const fail = (error: unknown) => {
      if (finish()) reject(error);
    };
    const loaded = (texture: THREE.CompressedTexture) => {
      if (generation === loaderGeneration && finish()) resolve(texture);
      else texture.dispose();
    };
    const abort = () => fail(signal?.reason);
    const timer = setTimeout(() => fail(Error('KTX2 转码超时')), timeoutMs);
    pendingParses.add(fail);
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort, { once: true });
    try {
      if (customParser) {
        void customParser(buffer).then(loaded, fail);
      } else if (activeLoader) {
        activeLoader.parse(buffer, loaded, fail);
      } else if (loaderPending) {
        void loaderPending.then(loader => {
          if (!pendingParses.has(fail)) return;
          if (!loader) throw new Error('当前 GPU 不支持硬件压缩纹理');
          loader.parse(buffer, loaded, fail);
        }).catch(fail);
      } else {
        fail(new Error('KTX2Loader 尚未初始化'));
      }
    } catch (error) {
      fail(error);
    }
  });
}

const compressedCloneWrapped = new WeakSet<THREE.Texture>();

/**
 * Copy GPU-compressed mipmaps and metadata onto a synchronously-created THREE.Texture handle
 * so callers keep their existing Texture reference without RGBA8 CPU decompression.
 */
export function applyCompressedTextureToTarget(
  source: THREE.CompressedTexture,
  target: THREE.Texture,
  preserveCallerColorSpace = false,
): void {
  const mutable = target as unknown as THREE.CompressedTexture & { isCompressedTexture: boolean };
  mutable.isCompressedTexture = true;
  mutable.image = source.image;
  mutable.mipmaps = source.mipmaps;
  mutable.format = source.format;
  mutable.type = source.type;
  // Preserve explicit caller minFilter (e.g. THREE.LinearFilter / THREE.NearestFilter).
  // Only adjust Three.js's default LinearMipmapLinearFilter when the compressed container has a single mip.
  if (mutable.minFilter === THREE.LinearMipmapLinearFilter && source.mipmaps.length <= 1) {
    mutable.minFilter = THREE.LinearFilter;
  }
  mutable.premultiplyAlpha = source.premultiplyAlpha;
  // WebGL compressedTexImage2D forbids gl.generateMipmap and ignores UNPACK_FLIP_Y_WEBGL
  // (mip chain and orientation are baked into the KTX2 container). Lock both flags to false
  // so post-load callers setting flipY = true or generateMipmaps = true never trigger WebGL2 errors.
  Object.defineProperty(mutable, 'generateMipmaps', {
    get: () => false,
    set: () => {},
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(mutable, 'flipY', {
    get: () => false,
    set: () => {},
    configurable: true,
    enumerable: true,
  });
  if (!preserveCallerColorSpace && target.userData.preserveColorSpace !== true && source.colorSpace) {
    mutable.colorSpace = source.colorSpace;
  }
  // Ensure cloning a KTX2-upgraded THREE.Texture preserves isCompressedTexture and property locks
  // (THREE.Texture.prototype.copy() does not copy own isCompressedTexture or accessors).
  if (!compressedCloneWrapped.has(target)) {
    compressedCloneWrapped.add(target);
    const origClone = target.clone.bind(target);
    target.clone = function () {
      const copy = origClone();
      applyCompressedTextureToTarget(target as unknown as THREE.CompressedTexture, copy, true);
      return copy;
    } as typeof target.clone;
  }
  mutable.needsUpdate = true;
}

export function disposeKtx2Support(owner?: THREE.WebGLRenderer): void {
  if (owner && owner !== contextOwner) return;
  contextOwner = undefined;
  loaderGeneration++;
  finishProbe?.();
  probe = undefined;
  // WorkerPool.dispose terminates workers without settling queued transcodes.
  const error = new DOMException('KTX2Loader disposed', 'AbortError');
  for (const reject of pendingParses) reject(error);
  customParser = null;
  activeLoader?.dispose();
  activeLoader = null;
  loaderPending = null;
  capabilities = {
    initialized: false,
    supported: false,
    astc: false,
    bptc: false,
    etc2: false,
    etc1: false,
    dxt: false,
    pvrtc: false,
    transcoderPath: activeTranscoderPath,
  };
}

/** Test hook to inject a deterministic KTX2 parser and simulated GPU capabilities without WebGL2. */
export function setKtx2TestDriver(
  driver: {
    capabilities?: Partial<Ktx2Capabilities>;
    parse?: (buffer: ArrayBuffer) => Promise<THREE.CompressedTexture>;
  } | null,
): void {
  disposeKtx2Support();
  if (!driver) return;
  customParser = driver.parse ?? null;
  capabilities = {
    initialized: true,
    supported: true,
    astc: true,
    bptc: true,
    etc2: true,
    etc1: false,
    dxt: false,
    pvrtc: false,
    transcoderPath: activeTranscoderPath,
    ...driver.capabilities,
  };
}
