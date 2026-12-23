import { checkedResourceURL, checkResourcePath, PROGRAM_VERSION, readResourceDescriptor, readResourceCatalog, type ResourceReceipt } from './ResourceManifest';
import { registerResourceCatalogs, warmRuntimeCatalog } from './ResourceLoader';

declare const __MDPRO3_RESOURCE_VERSION__: string | undefined;
export interface ResourceOptions {
  assetRoot?: string;
  runtimeRoot?: string;
  manifestURL?: string;
  version?: string;
}
declare global { interface Window { __MDPRO3_RESOURCES__?: ResourceOptions } }
const LEGACY_ASSETS = '/ygo/assets/';
const LEGACY_RUNTIME = '/browser-duel/';
let options: ResourceOptions | undefined, selected: ResourceOptions = {}, receipt: ResourceReceipt | undefined;
let initializing: Promise<ReturnType<typeof resourceState>> | undefined;
let assetPacks: Array<{ prefix: string; root: string }> = [];
let mediaURL: (url: string) => string | undefined = url => url;
export function setResourceMediaResolver(resolve: typeof mediaURL) { mediaURL = resolve; }
function pageURL() {
  return typeof document !== 'undefined' && /^https?:/.test(document.baseURI ?? '') ? document.baseURI
    : typeof location !== 'undefined' && /^https?:/.test(location.href) ? location.href : 'http://localhost/';
}
export function resourceRoot(root: string, base = pageURL()) {
  const url = checkedResourceURL(root, base);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return root.startsWith('/') && !root.startsWith('//') ? url.pathname : url.href;
}
export function configureResourceRoots(input: ResourceOptions) {
  if (input.manifestURL !== undefined) checkedResourceURL(input.manifestURL, pageURL());
  if (input.version !== undefined && !/^[a-zA-Z0-9._-]+$/.test(input.version)) throw Error('资源版本无效');
  options = { ...input, assetRoot: resourceRoot(input.assetRoot ?? LEGACY_ASSETS),
    runtimeRoot: resourceRoot(input.runtimeRoot ?? LEGACY_RUNTIME) };
  selected = { ...input };
  initializing = undefined;
  receipt = undefined;
  assetPacks = [];
}
function configured() {
  if (!options) {
    const host = typeof window !== 'undefined' ? window.__MDPRO3_RESOURCES__ ?? {} : {};
    const query = new URL(pageURL()).searchParams;
    const picked = { ...host };
    for (const key of ['assetRoot', 'runtimeRoot', 'manifestURL', 'version'] as const)
      if (query.has(key)) picked[key] = query.get(key)!;
    configureResourceRoots(picked);
  }
  return options!;
}
function resourceURL(root: string, path: string) {
  checkResourcePath(path);
  const absolute = new URL(path, new URL(root, pageURL()));
  return root.startsWith('/') && !root.startsWith('//') ? absolute.pathname + absolute.search + absolute.hash : absolute.href;
}
export function assetURL(path = '') {
  const base = configured().assetRoot!;
  path = path.replace(/^\/ygo\/assets(?:\/|$)/, '').replace(/^assets\//, '');
  const pack = assetPacks.find(pack => path === pack.prefix.slice(0,-1) || path.startsWith(pack.prefix));
  return pack ? resourceURL(pack.root, path.slice(pack.prefix.length)) : resourceURL(base, path);
}
export function runtimeURL(path = '') { return resourceURL(configured().runtimeRoot!, path); }
export function serializeCSSURL(url: string): string {
  // Terminate hex escapes so a following hex digit stays part of the URL.
  const escaped = url.replace(/['"\\()\r\n\f]/g, ch =>
    ch === '\r' || ch === '\n' || ch === '\f' ? '\\' + ch.charCodeAt(0).toString(16) + ' ' : '\\' + ch);
  return 'url("' + escaped + '")';
}
/** CSS and inline background URLs share the same root, including @font-face descriptors. */
export function assetStyles(css: string) {
  return css.replace(/url\(\s*(?:(["'])(mdpro3-asset:[\s\S]*?)\1|(mdpro3-asset:[^\s)]+))\s*\)/g,
    (_whole, _quote, quoted: string | undefined, unquoted: string | undefined) =>
      serializeCSSURL(mediaURL(assetURL((quoted ?? unquoted!).slice('mdpro3-asset:'.length))) ?? ''));
}
export async function initializeResources() {
  const c = configured();
  if (initializing) return initializing;
  receipt = undefined;
  initializing = initialize(c).finally(() => {
    if (options === c) initializing = undefined;
  });
  return initializing;
}

async function initialize(c: ResourceOptions) {
  if (!c.manifestURL) return resourceState(); // Existing local/native previews retain their original entry.
  const manifestURL = new URL(c.manifestURL, pageURL()).href;
  const expected = typeof __MDPRO3_RESOURCE_VERSION__ === 'undefined' ? c.version : __MDPRO3_RESOURCE_VERSION__;
  const descriptor = await readResourceDescriptor(manifestURL, expected);
  if (c.version && c.version !== descriptor.version) throw Error('指定的资源版本与清单不一致。');
  const ensureCurrent = () => {
    if (options !== c) throw new DOMException('资源配置已切换', 'AbortError');
  };
  ensureCurrent();
  const assetRoot = selected.assetRoot ? c.assetRoot! : resourceRoot(new URL(descriptor.roots.assets, manifestURL).href);
  const runtimeRoot = selected.runtimeRoot ? c.runtimeRoot! : resourceRoot(new URL(descriptor.roots.runtime, manifestURL).href);
  const packs = selected.assetRoot ? [] : (descriptor.assetPacks ?? []).map(pack => ({
    prefix: pack.prefix, root: resourceRoot(new URL(pack.root, manifestURL).href),
  }));
  const roots = { assets: new URL(assetRoot, pageURL()).href, runtime: new URL(runtimeRoot, pageURL()).href };
  const assets = readResourceCatalog(manifestURL, descriptor, 'assets');
  const runtime = readResourceCatalog(manifestURL, descriptor, 'runtime');
  await Promise.all([assets, runtime]);
  ensureCurrent();
  registerResourceCatalogs(roots, { assets: () => assets, runtime: () => runtime }, packs);
  await warmRuntimeCatalog();
  ensureCurrent();
  Object.assign(c, { assetRoot, runtimeRoot });
  assetPacks = packs;
  receipt = { manifestURL, version: descriptor.version, programVersion: descriptor.programVersion,
    assetRoot: roots.assets, runtimeRoot: roots.runtime };
  return resourceState();
}
export function resourceReceipt() { return receipt ? { ...receipt } : undefined; }
export function resourceState() { return { ...configured(), ...receipt, programVersion: PROGRAM_VERSION, manifestValidated: !!receipt }; }
