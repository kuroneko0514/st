import { openResourceCache, readResourceMetadata, readVerifiedResource } from './ResourceIO';
export const RESOURCE_SCHEMA = 'mdpro3-resources-1' as const;
export const PROGRAM_VERSION = 'mdpro3-w10-1' as const;
export interface ResourceDescriptor {
  schema: typeof RESOURCE_SCHEMA;
  programVersion: string;
  version: string;
  roots: { assets: string; runtime: string };
  /** Immutable additional directories; entries remain in the hashed assets catalog. */
  assetPacks?: Array<{ prefix: string; root: string }>;
  catalogs: Record<'assets' | 'runtime', { url: string; sha256: string; files: number; bytes: number }>;
}
export interface ResourceReceipt { manifestURL: string; version: string; programVersion: string; assetRoot?: string; runtimeRoot?: string }
function validHash(value: unknown) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

// Check before URL parsing can silently collapse encoded dot segments.
export function checkResourcePath(path: string) {
  const invalid = () => Error('资源路径无效：' + path);
  if (path.startsWith('/') || path.trim() !== path) throw invalid();
  for (const part of path.split('/')) {
    let decoded: string;
    try { decoded = decodeURIComponent(part); } catch { throw invalid(); }
    if (decoded === '.' || decoded === '..' || /[\\/?:#%]|\p{Cc}/u.test(decoded)) throw invalid();
  }
}

export function checkedResourceURL(value: string, base?: string, legacyRoot = false) {
  const invalid = () => Error('资源地址必须是有效的 HTTP(S) 地址，不能包含凭据、查询参数或片段。');
  if (typeof value !== 'string' || !value || value.trim() !== value || value.startsWith('//')
      || /[\\?#]|\p{Cc}/u.test(value)) throw invalid();
  const absolute = /^https?:\/\/[^/\s]+/i.exec(value);
  if (!absolute && /^[a-z][a-z0-9+.-]*:/i.test(value)) throw invalid();
  let path = value.slice(absolute?.[0].length ?? 0).replace(/^\//, '');
  // Release packs may reference a sibling release's immutable base directories.
  if (legacyRoot && /^\.\.\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\/[^/]/.test(value)) path = path.slice(3);
  checkResourcePath(path.replace(/^\.\//, ''));
  const url = new URL(value, base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw invalid();
  return url;
}

function checkCatalog(c: ResourceDescriptor['catalogs']['assets']) {
  if (!c || !validHash(c.sha256) || !Number.isSafeInteger(c.files) || c.files < 0
      || !Number.isSafeInteger(c.bytes) || c.bytes < 0) throw Error('资源清单不完整。');
  checkedResourceURL(c.url, 'https://manifest.invalid/');
}

export function validateResourceDescriptor(value: unknown, version?: string): ResourceDescriptor {
  const d = value as ResourceDescriptor;
  if (d?.schema !== RESOURCE_SCHEMA || d.programVersion !== PROGRAM_VERSION)
    throw Error('资源与程序版本不兼容，请使用同一发行版本。');
  if (typeof d.version !== 'string' || !/^[a-zA-Z0-9._-]+$/.test(d.version) || (version !== undefined && d.version !== version))
    throw Error('资源版本不匹配，请检查资源地址与发行清单。');
  for (const key of ['assets', 'runtime'] as const) {
    if (!d.catalogs || !d.roots) throw Error('资源清单不完整。');
    checkCatalog(d.catalogs[key]);
    checkedResourceURL(d.roots[key], 'https://manifest.invalid/', Boolean(d.assetPacks?.length));
  }
  if (d.assetPacks !== undefined) {
    if (!Array.isArray(d.assetPacks) || d.assetPacks.some((pack, index, packs) =>
      !pack || typeof pack.prefix !== 'string' || !/^(?:[a-zA-Z0-9._-]+\/)+$/.test(pack.prefix) ||
      pack.prefix.split('/').some(p => p === '.' || p === '..') || typeof pack.root !== 'string' || !pack.root ||
      packs.some((other, otherIndex) => otherIndex !== index && typeof other?.prefix === 'string' && pack.prefix.startsWith(other.prefix))))
      throw Error('附加资源目录不完整或路径重叠。');
    for (const pack of d.assetPacks) checkedResourceURL(pack.root, 'https://manifest.invalid/', true);
  }
  return d;
}
export async function readResourceDescriptor(manifestURL: string, version?: string) {
  checkedResourceURL(manifestURL);
  return readResourceMetadata(manifestURL, version ? PROGRAM_VERSION + ':' + version : undefined,
    value => validateResourceDescriptor(value, version));
}
export async function resourceDigest(data: BufferSource) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export async function readResourceCatalog(manifestURL: string, descriptor: ResourceDescriptor, kind: 'assets' | 'runtime') {
  checkedResourceURL(manifestURL);
  if (descriptor.schema !== RESOURCE_SCHEMA || descriptor.programVersion !== PROGRAM_VERSION)
    throw Error('资源与程序版本不兼容，请使用同一发行版本。');
  const catalog = descriptor.catalogs[kind];
  checkCatalog(catalog);
  const url = checkedResourceURL(catalog.url, manifestURL).href;
  const response = await readVerifiedResource({ url, sha256: catalog.sha256 },
    { cache: await openResourceCache() });
  const bytes = await response.arrayBuffer();
  const entries = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, [number, string]>;
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw Error('资源目录内容不完整：' + kind);
  for (const path of Object.keys(entries)) {
    if (!path || path.endsWith('/') || path.includes('//')) throw Error('资源目录路径无效');
    checkResourcePath(path);
  }
  const values = Object.values(entries);
  if (values.length !== catalog.files || values.some(v => !Array.isArray(v) || v.length !== 2
    || !Number.isSafeInteger(v[0]) || v[0] < 0 || !validHash(v[1]))
    || values.reduce((sum, v) => sum + v[0], 0) !== catalog.bytes) throw Error('资源目录内容不完整：' + kind);
  return entries;
}
