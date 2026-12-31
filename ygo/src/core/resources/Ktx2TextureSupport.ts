import * as THREE from 'three';
import { clearTextureUploaded, markTextureUploaded, trackTextureLifetime } from './TextureBacking';

export interface Ktx2HeaderInfo {
  width: number;
  height: number;
  depth: number;
  layerCount: number;
  faceCount: number;
  levelCount: number;
  rawLevelCount: number;
}

export interface Ktx2Capabilities {
  initialized: boolean;
  supported: boolean;
  astc: boolean;
  bptc: boolean;
  etc2: boolean;
  etc1: boolean;
  dxt: boolean;
  dxtSrgb: boolean;
  rgtc: boolean;
  pvrtc: boolean;
  maxTextureSize: number;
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
  dxtSrgb: false,
  rgtc: false,
  pvrtc: false,
  maxTextureSize: 0,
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

/** Read level-0 dimensions and mip count from an 80-byte KTX2 file header (null if unspecified). */
export function readKtx2Header(buffer: ArrayBuffer): Ktx2HeaderInfo | null {
  if (!isValidKtx2Buffer(buffer)) return null;
  const view = new DataView(buffer);
  const width = view.getUint32(20, true);
  const height = view.getUint32(24, true);
  if (!width || !height) return null;
  const rawLevelCount = view.getUint32(40, true);
  return {
    width,
    height,
    depth: view.getUint32(28, true),
    layerCount: view.getUint32(32, true),
    faceCount: view.getUint32(36, true),
    levelCount: Math.max(1, rawLevelCount),
    rawLevelCount,
  };
}

type CompressedFormatSpec = {
  blockBytes: number;
  strictFourAlign: boolean;
  family: 's3tc' | 'bptc' | 'rgtc' | 'etc2' | 'astc';
};

// Conservative whitelist matching Three.js 0.186 WebGLUtils.convert() & Basis transcoder targets.
// Note: Three.js routes RGB_ETC1_Format through WEBGL_compressed_texture_etc (ETC2), not etc1 alone.
const SUPPORTED_COMPRESSED_FORMATS = new Map<number, CompressedFormatSpec>([
  [THREE.RGB_S3TC_DXT1_Format, { blockBytes: 8, strictFourAlign: true, family: 's3tc' }],
  [THREE.RGBA_S3TC_DXT1_Format, { blockBytes: 8, strictFourAlign: true, family: 's3tc' }],
  [THREE.RGBA_S3TC_DXT3_Format, { blockBytes: 16, strictFourAlign: true, family: 's3tc' }],
  [THREE.RGBA_S3TC_DXT5_Format, { blockBytes: 16, strictFourAlign: true, family: 's3tc' }],
  [THREE.RGBA_BPTC_Format, { blockBytes: 16, strictFourAlign: true, family: 'bptc' }],
  [THREE.RGB_BPTC_SIGNED_Format, { blockBytes: 16, strictFourAlign: true, family: 'bptc' }],
  [THREE.RGB_BPTC_UNSIGNED_Format, { blockBytes: 16, strictFourAlign: true, family: 'bptc' }],
  [THREE.RED_RGTC1_Format, { blockBytes: 8, strictFourAlign: true, family: 'rgtc' }],
  [THREE.SIGNED_RED_RGTC1_Format, { blockBytes: 8, strictFourAlign: true, family: 'rgtc' }],
  [THREE.RED_GREEN_RGTC2_Format, { blockBytes: 16, strictFourAlign: true, family: 'rgtc' }],
  [THREE.SIGNED_RED_GREEN_RGTC2_Format, { blockBytes: 16, strictFourAlign: true, family: 'rgtc' }],
  [THREE.RGB_ETC1_Format, { blockBytes: 8, strictFourAlign: false, family: 'etc2' }],
  [THREE.RGB_ETC2_Format, { blockBytes: 8, strictFourAlign: false, family: 'etc2' }],
  [THREE.RGBA_ETC2_EAC_Format, { blockBytes: 16, strictFourAlign: false, family: 'etc2' }],
  [THREE.RGBA_ASTC_4x4_Format, { blockBytes: 16, strictFourAlign: false, family: 'astc' }],
]);

function capsSupportFormat(
  spec: CompressedFormatSpec,
  caps: Readonly<Ktx2Capabilities>,
  isSrgb: boolean,
): boolean {
  if (!caps.initialized) return true;
  switch (spec.family) {
    case 's3tc': return isSrgb ? Boolean(caps.dxtSrgb) : Boolean(caps.dxt);
    case 'bptc': return Boolean(caps.bptc);
    case 'rgtc': return Boolean(caps.rgtc);
    case 'etc2': return Boolean(caps.etc2);
    case 'astc': return Boolean(caps.astc);
  }
}

/**
 * Fast pre-transcode reject when the KTX2 header dimensions, container kind, or target color space
 * are known to be incompatible with every compressed format available on the active GPU.
 */
export function isKtx2HeaderIncompatible(
  header: Ktx2HeaderInfo | null | undefined,
  caps: Readonly<Ktx2Capabilities> = capabilities,
  targetColorSpace?: THREE.ColorSpace | string,
): boolean {
  if (!header) return false;
  // Project ResourceTextureLoader only upgrades 2D Texture handles (no 3D/array/cubemap).
  if (header.depth > 0 || header.layerCount > 0 || header.faceCount !== 1) return true;
  if (caps.maxTextureSize > 0 && (header.width > caps.maxTextureSize || header.height > caps.maxTextureSize)) return true;
  if (!caps.initialized || !caps.supported) return false;
  const nonFourAligned = header.width % 4 !== 0 || header.height % 4 !== 0;
  if (header.levelCount > 1 && nonFourAligned && !caps.etc2 && !caps.astc) return true;
  if (targetColorSpace === THREE.SRGBColorSpace && caps.dxt && !caps.dxtSrgb && !caps.astc && !caps.bptc && !caps.etc2) {
    return true;
  }
  if (!caps.astc && !caps.bptc && !caps.dxt && !caps.etc2) return true;
  return false;
}

/**
 * Validate a transcoded 2D CompressedTexture before WebGL2 texStorage2D/compressedTexSubImage2D upload.
 * Enforces a conservative format whitelist, real Three.js GPU extension requirements (including ETC1->ETC2
 * and S3TC sRGB), header/mip consistency, MAX_TEXTURE_SIZE, and exact block/pixel byte lengths so callers
 * fall back cleanly to PNG instead of sampling incomplete black (0,0,0,1) textures.
 */
export function isKtx2TextureUploadCompatible(
  texture: THREE.CompressedTexture | null | undefined,
  header?: Ktx2HeaderInfo | null,
  caps: Readonly<Ktx2Capabilities> = capabilities,
  targetColorSpace?: THREE.ColorSpace | string,
): boolean {
  if (!texture || typeof texture !== 'object') return false;
  const tagged = texture as unknown as {
    isCompressedTexture?: boolean;
    isCompressedArrayTexture?: boolean;
    isCompressedCubeTexture?: boolean;
    isDataTexture?: boolean;
    isData3DTexture?: boolean;
  };
  if (!tagged.isCompressedTexture) return false;
  if (tagged.isCompressedArrayTexture || tagged.isCompressedCubeTexture || tagged.isDataTexture || tagged.isData3DTexture) {
    return false;
  }
  const mipmaps = texture.mipmaps;
  if (!Array.isArray(mipmaps) || mipmaps.length === 0) return false;
  const base = mipmaps[0];
  const baseW = base?.width ?? 0;
  const baseH = base?.height ?? 0;
  if (!Number.isInteger(baseW) || !Number.isInteger(baseH) || baseW <= 0 || baseH <= 0) return false;
  if (caps.maxTextureSize > 0 && (baseW > caps.maxTextureSize || baseH > caps.maxTextureSize)) return false;
  const maxLevels = Math.floor(Math.log2(Math.max(baseW, baseH))) + 1;
  if (mipmaps.length > maxLevels) return false;

  const format = texture.format as number;
  const isRgbaFallback = format === THREE.RGBAFormat;
  const spec = isRgbaFallback ? undefined : SUPPORTED_COMPRESSED_FORMATS.get(format);
  if (!isRgbaFallback && !spec) return false;

  const effectiveColorSpace = targetColorSpace ?? texture.colorSpace ?? THREE.NoColorSpace;
  const isSrgb = effectiveColorSpace === THREE.SRGBColorSpace;
  if (spec && !capsSupportFormat(spec, caps, isSrgb)) return false;

  const rgbaBytesPerPixel = isRgbaFallback
    ? (texture.type === THREE.HalfFloatType ? 8 : (texture.type === THREE.UnsignedByteType || texture.type === undefined ? 4 : 0))
    : 0;
  if (isRgbaFallback && rgbaBytesPerPixel === 0) return false;

  if (header) {
    if (header.depth > 0 || header.layerCount > 0 || header.faceCount !== 1) return false;
    const rawLevels = header.rawLevelCount ?? header.levelCount;
    if (rawLevels > 0 && mipmaps.length !== rawLevels) return false;
    if (rawLevels === 0 && mipmaps.length !== 1) return false;
    if (mipmaps.length > 1) {
      if (baseW !== header.width || baseH !== header.height) return false;
    } else if (spec) {
      const padW = Math.ceil(header.width / 4) * 4;
      const padH = Math.ceil(header.height / 4) * 4;
      if ((baseW !== header.width && baseW !== padW) || (baseH !== header.height && baseH !== padH)) return false;
    } else {
      if (baseW !== header.width || baseH !== header.height) return false;
    }
  }

  if (spec?.strictFourAlign) {
    if (baseW % 4 !== 0 || baseH % 4 !== 0) return false;
    if (header && mipmaps.length > 1 && (header.width % 4 !== 0 || header.height % 4 !== 0)) return false;
  }

  for (let i = 0; i < mipmaps.length; i++) {
    const mip = mipmaps[i];
    const expectedW = Math.max(1, baseW >> i);
    const expectedH = Math.max(1, baseH >> i);
    if (!mip || mip.width !== expectedW || mip.height !== expectedH) return false;
    if (!ArrayBuffer.isView(mip.data) || mip.data.byteLength <= 0) return false;
    const expectedBytes = spec
      ? Math.ceil(mip.width / 4) * Math.ceil(mip.height / 4) * spec.blockBytes
      : mip.width * mip.height * rgbaBytesPerPixel;
    if (mip.data.byteLength !== expectedBytes) return false;
  }
  return true;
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
      const hasExtFn = typeof renderer?.extensions?.has === 'function';
      const hasExt = (name: string) => (hasExtFn ? Boolean(renderer.extensions.has(name)) : true);
      const astc = Boolean(cfg.astcSupported) && hasExt('WEBGL_compressed_texture_astc');
      const bptc = Boolean(cfg.bptcSupported) && hasExt('EXT_texture_compression_bptc');
      const etc2 = Boolean(cfg.etc2Supported) && hasExt('WEBGL_compressed_texture_etc');
      // Three.js WebGLUtils.convert() maps RGB_ETC1_Format through WEBGL_compressed_texture_etc (ETC2).
      const etc1 = Boolean(cfg.etc1Supported) && etc2;
      const dxt = Boolean(cfg.dxtSupported) && hasExt('WEBGL_compressed_texture_s3tc');
      const dxtSrgb = dxt && (hasExtFn ? Boolean(renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb')) : true);
      const rgtc = hasExtFn ? Boolean(renderer.extensions.has('EXT_texture_compression_rgtc')) : false;
      const pvrtc = Boolean(cfg.pvrtcSupported) && hasExt('WEBGL_compressed_texture_pvrtc');
      const maxTextureSize = typeof renderer?.capabilities?.maxTextureSize === 'number' && renderer.capabilities.maxTextureSize > 0
        ? renderer.capabilities.maxTextureSize : 0;
      const supported = Boolean(astc || bptc || etc2 || dxt);
      capabilities = {
        initialized: true,
        supported,
        astc,
        bptc,
        etc2,
        etc1,
        dxt,
        dxtSrgb,
        rgtc,
        pvrtc,
        maxTextureSize,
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
        dxtSrgb: false,
        rgtc: false,
        pvrtc: false,
        maxTextureSize: 0,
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
const originalOnUpdate = new WeakMap<THREE.Texture, (tex: THREE.Texture) => void>();

export interface CompressedTargetOptions {
  bakedFlipY?: boolean;
  onFlipYConflict?: (handle: THREE.Texture, desiredFlipY: boolean) => void;
}

export function isCompressedCloneWrapped(texture: THREE.Texture): boolean {
  return compressedCloneWrapped.has(texture);
}

export function clearCompressedTextureHooks(texture: THREE.Texture): void {
  originalOnUpdate.delete(texture);
}

/**
 * Copy GPU-compressed mipmaps and metadata onto a synchronously-created THREE.Texture handle
 * so callers keep their existing Texture reference without RGBA8 CPU decompression.
 */
export function applyCompressedTextureToTarget(
  source: THREE.CompressedTexture,
  target: THREE.Texture,
  preserveCallerColorSpace = false,
  options?: CompressedTargetOptions,
): void {
  const mutable = target as unknown as THREE.CompressedTexture & { isCompressedTexture: boolean };
  trackTextureLifetime?.(target);
  clearTextureUploaded?.(target);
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
  // so same-orientation callers setting flipY never trigger WebGL2 warnings, while explicit
  // opposite-orientation requests (e.g. PhaseButton/Exodia/CinematicMesh clone.flipY = true on
  // an 'rd' KTX2) can de-escalate that handle cleanly back to original PNG decoding.
  Object.defineProperty(mutable, 'generateMipmaps', {
    get: () => false,
    set: () => {},
    configurable: true,
    enumerable: true,
  });
  Object.defineProperty(mutable, 'flipY', {
    get: () => false,
    set: (value: boolean) => {
      const desired = Boolean(value);
      if (options?.onFlipYConflict && options.bakedFlipY !== undefined && desired !== options.bakedFlipY) {
        options.onFlipYConflict(target, desired);
      }
    },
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
      if ((target as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) {
        applyCompressedTextureToTarget(target as unknown as THREE.CompressedTexture, copy, true, options);
      }
      return copy;
    } as typeof target.clone;
  }
  const prevOnUpdate = target.onUpdate as (((tex: THREE.Texture) => void) & { __mdpro3UploadHook?: boolean }) | null;
  if (typeof prevOnUpdate === 'function' && !prevOnUpdate.__mdpro3UploadHook) {
    originalOnUpdate.set(target, prevOnUpdate);
  } else if (prevOnUpdate === null) {
    originalOnUpdate.delete(target);
  }
  target.onUpdate = Object.assign(
    function (this: THREE.Texture, tex?: THREE.Texture) {
      const currentTex = (tex ?? target) as THREE.Texture;
      markTextureUploaded?.(currentTex);
      const baseOnUpdate = originalOnUpdate.get(target);
      if (typeof baseOnUpdate === 'function') baseOnUpdate.call(this, currentTex);
    },
    { __mdpro3UploadHook: true },
  );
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
    dxtSrgb: false,
    rgtc: false,
    pvrtc: false,
    maxTextureSize: 0,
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
  const dxt = Boolean(driver.capabilities?.dxt ?? false);
  capabilities = {
    initialized: true,
    supported: true,
    astc: true,
    bptc: true,
    etc2: true,
    etc1: false,
    dxt,
    dxtSrgb: driver.capabilities?.dxtSrgb ?? dxt,
    rgtc: false,
    pvrtc: false,
    maxTextureSize: 0,
    transcoderPath: activeTranscoderPath,
    ...driver.capabilities,
  };
}
