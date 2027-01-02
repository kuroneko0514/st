import { DEFAULT_MANIFEST, EXTENSION_ID, EXTENSION_VERSION, RESOURCE_VERSION, readSettings, validateManifestURL } from './config.js';
import { readDuelCardDirective, readActivePlayerDeckName, syncDuelCardsInRoot } from './duelCardBridge';
import {
  applyExtensionUpdate,
  checkExtensionUpdate,
  detectInstalledExtension,
  EXTENSION_REPO_URL,
  type ExtensionUpdateStatus,
} from './extensionUpdate';
import type { DuelLaunchRequest } from '../core/duel/browser/DuelDirective';
import { nativeChatTargetKey, type NativeTavernContext } from '../core/duel/TavernChatBridge';

interface HostContext extends NativeTavernContext {
  extensionSettings: Record<string, unknown>;
  saveSettingsDebounced: () => void;
  getRequestHeaders?: () => Record<string, string>;
  eventSource?: { on?: (event: string, listener: (...args: unknown[]) => void) => void; removeListener?: (event: string, listener: (...args: unknown[]) => void) => void };
  eventTypes?: Record<string, string>;
}
interface GameWindow extends Window { __MDPRO3_DISPOSE_GAME__?: () => void }
type HostWindow = Window & { SillyTavern?: { getContext: () => HostContext } };
let cleanup: (() => void) | undefined;
// Replaced by the build; the displayed extension version can stay unchanged.
declare const __MDPRO3_EXTENSION_BUILD__: string;
declare const __MDPRO3_EXTENSION_BUILT_AT__: string;
const BUILD_ID = typeof __MDPRO3_EXTENSION_BUILD__ === 'string' ? __MDPRO3_EXTENSION_BUILD__ : '__MDPRO3_BUILD_ID__';
const BUILT_AT = typeof __MDPRO3_EXTENSION_BUILT_AT__ === 'string' ? __MDPRO3_EXTENSION_BUILT_AT__ : '';

function context(): HostContext {
  const host = (window as HostWindow).SillyTavern?.getContext?.();
  if (!host?.extensionSettings || typeof host.saveSettingsDebounced !== 'function')
    throw Error('MDPro3 需要 SillyTavern 1.18.0 或更新版本的设置接口。');
  return host;
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag); node.textContent = text; return node;
}

function cacheStorage(): CacheStorage | undefined {
  try { return window.caches; }
  catch { return undefined; }
}

/** Called by the host's manifest hook. No game, network or model request at activation. */
export function onActivate(): void {
  if (cleanup) return;
  const host = context();
  const container = document.querySelector('#extensions_settings2') ?? document.querySelector('#extensions_settings');
  if (!container) throw Error('未找到酒馆扩展设置区域；请在页面加载完成后重试。');
  const lifetime = new AbortController();
  const listen = <T extends EventTarget>(target: T, type: string, handler: EventListener) =>
    target.addEventListener(type, handler, { signal: lifetime.signal });
  const panel = element('section'); panel.id = 'mdpro3-duel-settings';
  const details = element('details'); details.open = true;
  details.append(element('summary', `MDPro3 决斗 · ${EXTENSION_VERSION}`));
  const body = element('div'); body.className = 'mdpro3-duel-settings-body';
  const launch = element('button', '打开决斗'); launch.type = 'button'; launch.className = 'menu_button';
  const label = element('label', '资源清单地址'); label.htmlFor = 'mdpro3-duel-manifest';
  const input = element('input'); input.id = label.htmlFor; input.type = 'url'; input.className = 'text_pole'; input.spellcheck = false;
  input.value = readSettings(host.extensionSettings[EXTENSION_ID]).manifestURL;
  const save = element('button', '保存地址'), reset = element('button', '恢复默认地址');
  save.type = reset.type = 'button';
  save.className = reset.className = 'menu_button mdpro3-duel-btn';
  const status = element('p', '打开时加载游戏；收起会保留本局，结束并关闭会释放游戏。');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const row = element('div'); row.className = 'mdpro3-duel-settings-actions'; row.append(save, reset);
  const updateBox = element('div'); updateBox.className = 'mdpro3-duel-update-box';
  const updateActions = element('div'); updateActions.className = 'mdpro3-duel-settings-actions';
  const updateBtn = element('button', '检查扩展与热更新'); updateBtn.type = 'button'; updateBtn.className = 'menu_button mdpro3-duel-btn mdpro3-duel-update-btn';
  const updateInfo = element('small', `扩展本体：${EXTENSION_VERSION}`);
  updateInfo.setAttribute('role', 'status'); updateInfo.setAttribute('aria-live', 'polite');
  const hotUpdateInfo = element('small', '策略与规则热更新：内置离线版');
  const readHotUpdateSummary = () => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('mdpro3-duel-hot-update-manifest-v1') : null;
      if (!raw) return '策略与规则热更新：内置最新版（自动同步）';
      const parsed = JSON.parse(raw) as { manifest?: { version?: string }; sourceLabel?: string };
      const ver = parsed?.manifest?.version;
      const src = parsed?.sourceLabel;
      return ver ? `策略与规则热更新：${ver}${src ? `（${src}）` : ''}` : '策略与规则热更新：内置最新版（自动同步）';
    } catch {
      return '策略与规则热更新：内置最新版（自动同步）';
    }
  };
  const renderHotUpdateSummary = () => { hotUpdateInfo.textContent = readHotUpdateSummary(); };
  renderHotUpdateSummary();
  updateActions.append(updateBtn);
  updateBox.append(updateActions, updateInfo, hotUpdateInfo);
  body.append(element('small', '作者：千叶の堕天圣'), launch, label, input, row,
    element('small', `资源版本：${RESOURCE_VERSION}。地址变更在结束并重新打开后生效。`), status, updateBox);
  details.append(body); panel.append(details);

  let dialog: HTMLDialogElement | undefined, frame: HTMLIFrameElement | undefined;
  let header: HTMLElement | undefined, headerToggle: HTMLButtonElement | undefined;
  let frameStandaloneDeck = false;
  let duelActive = false;
  let sessionExists: boolean | undefined;
  let pendingAppearance = false;
  let pendingDeckOpen = false;
  let pendingDeckKey: string | undefined;
  const hasSession = () => sessionExists ?? duelActive;
  let gameLifetime: AbortController | undefined;
  let lastFocus: HTMLElement | null = null;
  let pendingLaunchDirective: DuelLaunchRequest | undefined;
  let nextLaunchRequestId = 0;
  let frameReady = false;
  const gameEntryHref = new URL('./game/index.html', import.meta.url).href;
  let prewarmTimer: number | undefined;
  let prewarmController: AbortController | undefined;
  let updateAutoTimer: number | undefined;
  let updateInflight: Promise<ExtensionUpdateStatus> | undefined;
  const updateSubscribers = new Set<Window>();
  const hasUpdater = typeof checkExtensionUpdate === 'function' && typeof applyExtensionUpdate === 'function';
  const detectedExt = typeof detectInstalledExtension === 'function'
    ? detectInstalledExtension(gameEntryHref)
    : { folderName: 'st-ygo', entryFile: '' };
  let updateState: ExtensionUpdateStatus = {
    state: 'idle',
    hasUpdate: false,
    canSelfUpdate: false,
    needsReload: false,
    method: 'none',
    extensionName: detectedExt.folderName,
    global: true,
    currentVersion: EXTENSION_VERSION,
    latestVersion: '',
    repoUrl: typeof EXTENSION_REPO_URL === 'string' ? EXTENSION_REPO_URL : 'https://github.com/kuroneko0514/st-ygo',
    checkedAt: 0,
    message: `当前版本：${EXTENSION_VERSION}`,
  };
  const renderUpdatePanel = () => {
    updateBtn.className = 'menu_button mdpro3-duel-btn mdpro3-duel-update-btn'
      + (updateState.hasUpdate ? ' has-update' : '')
      + (updateState.needsReload ? ' needs-reload' : '');
    updateBtn.disabled = updateState.state === 'checking' || updateState.state === 'updating';
    if (updateState.state === 'checking') updateBtn.textContent = '正在检查更新…';
    else if (updateState.state === 'updating') updateBtn.textContent = '正在更新扩展…';
    else if (updateState.needsReload) updateBtn.textContent = '更新完成 · 刷新酒馆生效';
    else if (updateState.hasUpdate) updateBtn.textContent = '发现新版本 · 点击更新';
    else updateBtn.textContent = '检查扩展与热更新';
    updateInfo.textContent = updateState.message || `扩展本体：${EXTENSION_VERSION}`;
    renderHotUpdateSummary();
  };
  const notifyUpdateSubscribers = (target?: MessageEventSource | null) => {
    const payload = { type: 'mdpro3-duel:update-status', status: { ...updateState } };
    if (target && 'postMessage' in target && target !== window) {
      try { (target as Window).postMessage(payload, location.origin); } catch {}
    }
    for (const sub of [...updateSubscribers]) {
      if (sub === target) continue;
      if ((sub as { closed?: boolean }).closed) { updateSubscribers.delete(sub); continue; }
      try { sub.postMessage(payload, location.origin); }
      catch { updateSubscribers.delete(sub); }
    }
  };
  const publishUpdateState = (next: ExtensionUpdateStatus, target?: MessageEventSource | null) => {
    updateState = next;
    renderUpdatePanel();
    notifyUpdateSubscribers(target);
    return updateState;
  };
  const runExtensionUpdateCheck = async (force = false, target?: MessageEventSource | null): Promise<ExtensionUpdateStatus> => {
    if (!hasUpdater) return updateState;
    if (updateState.needsReload) {
      notifyUpdateSubscribers(target);
      return updateState;
    }
    if (!force && updateState.checkedAt > 0 && Date.now() - updateState.checkedAt < 10 * 60 * 1000 && updateState.state !== 'error') {
      notifyUpdateSubscribers(target);
      return updateState;
    }
    if (updateInflight) {
      const done = await updateInflight;
      notifyUpdateSubscribers(target);
      return done;
    }
    publishUpdateState({ ...updateState, state: 'checking', message: '正在检查 MDPro3 扩展更新…' }, target);
    const task = (async () => {
      const current = (() => { try { return context(); } catch { return host; } })();
      const result = await checkExtensionUpdate({
        moduleUrl: gameEntryHref,
        extensionVersion: EXTENSION_VERSION,
        buildId: BUILD_ID,
        builtAt: BUILT_AT,
        getRequestHeaders: current.getRequestHeaders,
        signal: lifetime.signal,
      });
      if (lifetime.signal.aborted) return updateState;
      return publishUpdateState(result, target);
    })().finally(() => {
      if (updateInflight === task) updateInflight = undefined;
    });
    updateInflight = task;
    return task;
  };
  const runExtensionUpdateApply = async (target?: MessageEventSource | null): Promise<ExtensionUpdateStatus> => {
    if (!hasUpdater) return updateState;
    if (updateState.needsReload) {
      notifyUpdateSubscribers(target);
      return updateState;
    }
    if (hasSession()) {
      return publishUpdateState({
        ...updateState,
        state: 'duel-active',
        message: '当前正在决斗中，请先结束决斗后再更新扩展。',
      }, target);
    }
    if (updateInflight) {
      const done = await updateInflight;
      notifyUpdateSubscribers(target);
      return done;
    }
    publishUpdateState({ ...updateState, state: 'updating', message: '正在拉取最新 MDPro3 扩展…' }, target);
    const task = (async () => {
      const current = (() => { try { return context(); } catch { return host; } })();
      if (updateState.checkedAt === 0) {
        const pre = await checkExtensionUpdate({
          moduleUrl: gameEntryHref,
          extensionVersion: EXTENSION_VERSION,
          buildId: BUILD_ID,
          builtAt: BUILT_AT,
          getRequestHeaders: current.getRequestHeaders,
          signal: lifetime.signal,
        });
        if (lifetime.signal.aborted) return updateState;
        updateState = pre;
      }
      const result = await applyExtensionUpdate({
        extensionName: updateState.extensionName,
        global: updateState.global,
        currentVersion: updateState.currentVersion,
        getRequestHeaders: current.getRequestHeaders,
        signal: lifetime.signal,
      });
      if (lifetime.signal.aborted) return updateState;
      return publishUpdateState(result, target);
    })().finally(() => {
      if (updateInflight === task) updateInflight = undefined;
    });
    updateInflight = task;
    return task;
  };
  const prewarmedManifests = new Set<string>();
  const cancelIdlePrewarm = () => {
    if (prewarmTimer !== undefined) { window.clearTimeout(prewarmTimer); prewarmTimer = undefined; }
    prewarmController?.abort();
    prewarmController = undefined;
  };
  const runIdlePrewarm = async (manifestURL: string, signal: AbortSignal) => {
    const caches = cacheStorage();
    if (signal.aborted || dialog || !caches || typeof fetch !== 'function' || !window.crypto?.subtle) return;
    if (location.protocol === 'https:' && new URL(manifestURL).protocol === 'http:') return;
    if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => {});
    }
    const RES_CACHE = 'mdpro3-resources-v1';
    const META_CACHE = 'mdpro3-metadata-v1';
    const KEY_PREFIX = 'https://mdpro3.invalid/sha256/';
    const [resCache, metaCache] = await Promise.all([
      caches.open(RES_CACHE).catch(() => undefined),
      caches.open(META_CACHE).catch(() => undefined),
    ]);
    if (!resCache || signal.aborted || dialog) return;
    const hexDigest = async (buf: ArrayBuffer) =>
      [...new Uint8Array(await window.crypto.subtle.digest('SHA-256', buf))].map(n => n.toString(16).padStart(2, '0')).join('');
    const ensureCached = async (url: string, sha256: string, expectedBytes?: number) => {
      if (signal.aborted || dialog) return;
      const key = KEY_PREFIX + sha256;
      if (await resCache.match(key)) return;
      const resp = await fetch(url, { signal, credentials: 'same-origin', mode: 'cors', cache: 'default', referrerPolicy: 'no-referrer' });
      if (!resp.ok || signal.aborted) return;
      const bytes = await resp.arrayBuffer();
      if (signal.aborted) return;
      if (expectedBytes !== undefined && bytes.byteLength !== expectedBytes) return;
      if (await hexDigest(bytes) !== sha256) return;
      const headers = new Headers(resp.headers);
      headers.set('x-mdpro3-bytes', String(bytes.byteLength));
      headers.set('x-mdpro3-used', String(Date.now()));
      await resCache.put(key, new Response(bytes, { headers, status: 200 })).catch(() => {});
    };
    const metaKey = 'https://mdpro3.invalid/manifest/' + encodeURIComponent(manifestURL) + '/' + encodeURIComponent('mdpro3-w10-1:' + RESOURCE_VERSION);
    let descriptor: { version?: string; programVersion?: string; roots?: { assets: string; runtime: string }; catalogs?: Record<'assets' | 'runtime', { url: string; sha256: string; bytes: number }> } | undefined;
    const metaHit = await metaCache?.match(metaKey).catch(() => undefined);
    if (metaHit) {
      descriptor = await metaHit.json().catch(() => undefined);
    }
    if (!descriptor) {
      const r = await fetch(manifestURL, { signal, credentials: 'same-origin', mode: 'cors', cache: 'default', referrerPolicy: 'no-referrer' });
      if (!r.ok || signal.aborted) return;
      const txt = await r.text();
      descriptor = JSON.parse(txt);
      if (descriptor?.version === RESOURCE_VERSION && descriptor?.programVersion === 'mdpro3-w10-1' && metaCache) {
        await metaCache.put(metaKey, new Response(txt, { headers: { 'content-type': 'application/json' }, status: 200 })).catch(() => {});
      }
    }
    if (!descriptor?.roots || !descriptor.catalogs || signal.aborted || dialog) return;
    const readCatalog = async (kind: 'assets' | 'runtime') => {
      const cat = descriptor!.catalogs![kind];
      const url = new URL(cat.url, manifestURL).href;
      await ensureCached(url, cat.sha256);
      const hit = await resCache.match(KEY_PREFIX + cat.sha256);
      return hit ? (await hit.json() as Record<string, [number, string]>) : undefined;
    };
    const [runtimeCat, assetsCat] = await Promise.all([readCatalog('runtime'), readCatalog('assets')]);
    if (!runtimeCat || signal.aborted || dialog) return;
    const existingKeys = new Set(
      (await resCache.keys().catch(() => [])).map(req => req.url).filter(u => u.startsWith(KEY_PREFIX)).map(u => u.slice(KEY_PREFIX.length)),
    );
    const runtimeRoot = new URL(descriptor.roots.runtime, manifestURL).href;
    const assetsRoot = new URL(descriptor.roots.assets, manifestURL).href;
    const queue: Array<{ url: string; sha256: string; bytes: number }> = [];
    for (const [rel, [bytes, sha256]] of Object.entries(runtimeCat)) {
      if (rel.endsWith('.gz') || rel.startsWith('windbot/') || existingKeys.has(sha256)) continue;
      queue.push({ url: new URL(rel, runtimeRoot).href, sha256, bytes });
    }
    if (assetsCat) {
      const coreAssets = [
        'deck-editor/cards.json',
        'deck-editor/samples.json',
        'duel-ui/layout.json',
        'duel-presentation/interactions.json',
        'duel-presentation/models.json.gz',
        'duel-presentation/cinematics.json.gz',
        'monster-cutins/manifest.json',
        'mates/catalog.json',
        'cards/models.json',
        'cards/closeups.json',
        'cards/UnknownCard.png',
        'cards/position.json.gz',
      ];
      const coreSet = new Set(coreAssets);
      for (const [rel, entry] of Object.entries(assetsCat)) {
        if (existingKeys.has(entry[1])) continue;
        const isCore =
          coreSet.has(rel) ||
          rel.startsWith('native-card-faces/') ||
          rel.startsWith('cards/shared/') ||
          rel.startsWith('cards/position/');
        if (!isCore || rel.endsWith('provenance.json') || (rel.endsWith('.json') && assetsCat[rel + '.gz'])) continue;
        queue.push({ url: new URL(rel, assetsRoot).href, sha256: entry[1], bytes: entry[0] });
      }
    }
    if (!queue.length) {
      prewarmedManifests.add(manifestURL);
      return;
    }
    // Prewarm smaller core files first, then scripts.bin, at gentle concurrency 3 so chat browsing stays smooth.
    queue.sort((a, b) => a.bytes - b.bytes);
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (;;) {
        if (signal.aborted || dialog) return;
        const item = queue[cursor++];
        if (!item) return;
        try { await ensureCached(item.url, item.sha256, item.bytes); }
        catch { if (signal.aborted) return; }
      }
    }));
    if (!signal.aborted && !dialog) {
      prewarmedManifests.add(manifestURL);
      console.info('[MDPro3-ST] Story-reading core runtime prewarm completed', { cached: queue.length });
    }
  };
  const scheduleIdlePrewarm = () => {
    if (lifetime.signal.aborted || dialog || prewarmController || prewarmTimer !== undefined) return;
    if (!cacheStorage() || typeof fetch !== 'function' || !window.crypto?.subtle) return;
    if (typeof document.querySelector !== 'function' || !document.querySelector('[data-ygo-duel-card]')) return;
    const manifestURL = readSettings(context().extensionSettings[EXTENSION_ID]).manifestURL;
    if (prewarmedManifests.has(manifestURL)) return;
    prewarmTimer = window.setTimeout(() => {
      prewarmTimer = undefined;
      if (lifetime.signal.aborted || dialog || prewarmController || prewarmedManifests.has(manifestURL)) return;
      const ctrl = new AbortController();
      prewarmController = ctrl;
      void runIdlePrewarm(manifestURL, ctrl.signal).catch(() => {}).finally(() => {
        if (prewarmController === ctrl) prewarmController = undefined;
      });
    }, 1500);
  };
  const syncRenderedDuelCards = () => {
    const current = (() => {
      try { return context(); }
      catch (error) { console.warn('[MDPro3-ST] 当前聊天读取失败', error); return host; }
    })();
    syncDuelCardsInRoot(document, {
      playerDeck: readActivePlayerDeckName(),
      playerName: typeof current.name1 === 'string' ? current.name1 : undefined,
      duelRunning: hasSession(),
      chat: current.chat ?? [],
    });
    scheduleIdlePrewarm();
  };
  const postHostVisibility = (visible: boolean) => {
    if (!frameReady || !frame?.contentWindow) return;
    try {
      frame.contentWindow.postMessage({ type: 'mdpro3-duel:host-visibility', visible }, location.origin);
    } catch (error) {
      console.warn('[MDPro3-ST] 无法同步决斗可见状态', error);
    }
  };
  const setHeaderExpanded = (expanded: boolean) => {
    if (!header || !headerToggle) return;
    header.dataset.expanded = expanded ? 'true' : 'false';
    headerToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    headerToggle.setAttribute('aria-label', expanded ? '收起 MDPro3 决斗栏' : '展开 MDPro3 决斗栏');
    headerToggle.textContent = expanded ? '‹' : '☰';
  };
  const setDuelActive = (active: boolean) => {
    if (!dialog) return;
    if (active) setHeaderExpanded(false);
    duelActive = active;
    dialog.setAttribute('data-duel-active', active ? 'true' : 'false');
    syncRenderedDuelCards();
  };
  const minimize = () => {
    if (!dialog) return;
    setHeaderExpanded(false);
    dialog.close(); launch.textContent = '继续决斗';
    postHostVisibility(false);
    status.textContent = '决斗已收起，本局和音频继续运行。';
    syncRenderedDuelCards();
    lastFocus?.focus();
  };
  const end = () => {
    gameLifetime?.abort(); gameLifetime = undefined;
    pendingLaunchDirective = undefined;
    frameReady = false;
    frameStandaloneDeck = false;
    duelActive = false;
    sessionExists = undefined;
    pendingAppearance = false;
    pendingDeckOpen = false;
    pendingDeckKey = undefined;
    if (frame) {
      try { (frame.contentWindow as GameWindow | null)?.__MDPRO3_DISPOSE_GAME__?.(); }
      catch (error) { console.warn('[MDPro3-ST] Game cleanup failed; removing its browsing context', error); }
      frame.remove(); frame = undefined;
    }
    header = undefined; headerToggle = undefined;
    dialog?.close(); dialog?.remove(); dialog = undefined;
    launch.textContent = '打开决斗'; status.textContent = '本局已结束并关闭。重新打开将创建新的游戏。';
    if (!lifetime.signal.aborted) {
      syncRenderedDuelCards();
      lastFocus?.focus();
    }
  };
  const saveAddress = (value: string) => {
    try {
      const manifestURL = validateManifestURL(value), current = context();
      current.extensionSettings[EXTENSION_ID] = { ...readSettings(current.extensionSettings[EXTENSION_ID]), manifestURL };
      current.saveSettingsDebounced(); input.value = manifestURL;
      status.textContent = frame ? '地址已保存；结束并重新打开后生效，本局继续使用原地址。' : '地址已保存。';
    } catch (error) { status.textContent = error instanceof Error ? error.message : String(error); }
  };
  const postFrameContext = () => {
    try {
      const targetKey = nativeChatTargetKey(context());
      if (pendingLaunchDirective?.targetKey !== targetKey) pendingLaunchDirective = undefined;
      if (!frameReady || !frame?.contentWindow) return;
      if (pendingLaunchDirective) frame.contentWindow.postMessage(pendingLaunchDirective, location.origin);
      frame.contentWindow.postMessage({ type: 'mdpro3-duel:chat-updated', targetKey }, location.origin);
      postHostVisibility(Boolean(dialog?.open));
    } catch (error) {
      console.warn('[MDPro3-ST] 无法同步决斗窗口', error);
    }
  };
  const notifyFrameChatUpdated = () => {
    syncRenderedDuelCards();
    postFrameContext();
  };
  const hostEvents: Array<[string, () => void]> = [];
  const showDuelWindow = (current: HTMLDialogElement) => {
    if (!current.open) {
      setHeaderExpanded(false);
      current.showModal();
    }
    postHostVisibility(true);
    launch.textContent = '继续决斗';
    status.textContent = '游戏已打开。首次使用会按需下载并校验资源。';
  };
  const openDuelWindow = (action: 'resume' | 'appearance' | 'deck' | 'launch', directiveText?: string, targetKey?: string, deckKey?: string) => {
    const openDeckEditor = action === 'deck';
    cancelIdlePrewarm();
    try {
      if (!window.isSecureContext || !window.crypto?.subtle || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined')
        throw Error('游戏需要 HTTPS 或 localhost 安全环境，以及 WebAssembly、Worker 和 SHA-256 支持。');
      if (typeof HTMLDialogElement === 'undefined' || typeof HTMLDialogElement.prototype.showModal !== 'function')
        throw Error('当前浏览器缺少对话框支持，请升级浏览器后重试。');
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : launch;
      if (dialog && action === 'resume') return showDuelWindow(dialog);
      if (dialog && frameStandaloneDeck && !openDeckEditor) {
        end();
      }
      if (!dialog) {
        const manifestURL = readSettings(context().extensionSettings[EXTENSION_ID]).manifestURL;
        if (location.protocol === 'https:' && new URL(manifestURL).protocol === 'http:')
          throw Error('HTTPS 酒馆无法加载 HTTP 资源，请使用 HTTPS 资源清单。');
        dialog = element('dialog'); dialog.id = 'mdpro3-duel-window'; dialog.setAttribute('aria-label', 'MDPro3 决斗');
        header = element('header');
        headerToggle = element('button', '☰');
        headerToggle.type = 'button';
        headerToggle.className = 'mdpro3-header-toggle';
        headerToggle.title = '展开或收起顶部栏';
        const hide = element('button', '收起'), stop = element('button', '结束并关闭');
        hide.type = stop.type = 'button'; stop.title = '释放游戏、音频和对局 Worker；本局不保留';
        header.append(headerToggle, element('strong', 'MDPro3 决斗'), hide, stop);
        setHeaderExpanded(false);
        setDuelActive(false);
        frame = element('iframe'); frame.title = 'MDPro3 游戏'; frame.allow = 'autoplay; fullscreen'; frame.allowFullscreen = true;
        const url = new URL(gameEntryHref);
        const params: Record<string, string> = { duel: '1', engine: 'browser', hosted: '1', launchAck: 'status', manifestURL, extensionVersion: EXTENSION_VERSION, build: BUILD_ID };
        if (openDeckEditor) params.standalone = '1';
        else if (directiveText && targetKey) params.autostart = '1';
        url.search = new URLSearchParams(params).toString();
        if (openDeckEditor) url.hash = '#deck';
        frameStandaloneDeck = openDeckEditor;
        pendingAppearance = action === 'appearance';
        pendingDeckOpen = openDeckEditor && deckKey !== undefined;
        pendingDeckKey = openDeckEditor ? deckKey : undefined;
        frame.src = url.href;
        dialog.append(header, frame); document.body.append(dialog);
        gameLifetime = new AbortController();
        headerToggle.addEventListener('click', () => setHeaderExpanded(header?.dataset.expanded !== 'true'), { signal: gameLifetime.signal });
        hide.addEventListener('click', minimize, { signal: gameLifetime.signal });
        stop.addEventListener('click', end, { signal: gameLifetime.signal });
        dialog.addEventListener('cancel', event => { event.preventDefault(); minimize(); }, { signal: gameLifetime.signal });
        dialog.addEventListener('pointerdown', event => {
          if (header?.dataset.expanded === 'true' && event.target instanceof Node && !header.contains(event.target)) {
            setHeaderExpanded(false);
          }
        }, { signal: gameLifetime.signal });
        window.addEventListener('blur', () => {
          if (document.activeElement === frame) setHeaderExpanded(false);
        }, { signal: gameLifetime.signal });
        const landscapeMedia = typeof window.matchMedia === 'function'
          ? window.matchMedia('(orientation: landscape) and (max-height: 540px), (orientation: landscape) and (pointer: coarse) and (max-height: 620px)')
          : undefined;
        landscapeMedia?.addEventListener?.('change', () => setHeaderExpanded(false), { signal: gameLifetime.signal });
      } else if (openDeckEditor && frame?.contentWindow) {
        pendingAppearance = false;
        if (frameReady) {
          pendingDeckOpen = false;
          pendingDeckKey = undefined;
          const payload = deckKey !== undefined
            ? { type: 'mdpro3-duel:open-deck-editor', deckKey }
            : { type: 'mdpro3-duel:open-deck-editor' };
          frame.contentWindow.postMessage(payload, location.origin);
        } else {
          pendingDeckOpen = true;
          pendingDeckKey = deckKey;
        }
      } else if (action === 'appearance' && frame?.contentWindow) {
        pendingDeckOpen = false;
        pendingDeckKey = undefined;
        pendingAppearance = !frameReady;
        if (frameReady) frame.contentWindow.postMessage({ type: 'mdpro3-duel:open-appearance' }, location.origin);
      }
      showDuelWindow(dialog);
      if (directiveText && targetKey) {
        pendingLaunchDirective = {
          type: 'mdpro3-duel:launch-directive', requestId: ++nextLaunchRequestId, directive: directiveText, targetKey,
        };
      }
      notifyFrameChatUpdated();
    } catch (error) { status.textContent = error instanceof Error ? error.message : String(error); }
  };
  let cardSyncTimer: number | undefined;
  const scheduleCardSync = () => {
    if (lifetime.signal.aborted || cardSyncTimer !== undefined) return;
    cardSyncTimer = window.setTimeout(() => {
      cardSyncTimer = undefined;
      syncRenderedDuelCards();
    }, 80);
  };
  const chatRoot = document.querySelector('#chat');
  const cardObserver = typeof MutationObserver !== 'undefined' && chatRoot
    ? new MutationObserver(scheduleCardSync)
    : undefined;
  const dispose = () => {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    cancelIdlePrewarm();
    if (updateAutoTimer !== undefined) { window.clearTimeout(updateAutoTimer); updateAutoTimer = undefined; }
    updateSubscribers.clear();
    if (cardSyncTimer !== undefined) { window.clearTimeout(cardSyncTimer); cardSyncTimer = undefined; }
    cardObserver?.disconnect();
    for (const [eventName, fn] of hostEvents) {
      try { host.eventSource?.removeListener?.(eventName, fn); }
      catch (error) { console.warn('[MDPro3-ST] 宿主事件解绑失败', error); }
    }
    hostEvents.length = 0;
    try { end(); }
    finally { panel.remove(); cleanup = undefined; }
  };
  try {
    container.append(panel);
    listen(save, 'click', () => saveAddress(input.value));
    listen(reset, 'click', () => saveAddress(DEFAULT_MANIFEST));
    listen(launch, 'click', () => openDuelWindow('resume'));
    listen(updateBtn, 'click', () => {
      if (updateState.needsReload) {
        if (hasSession()) {
          publishUpdateState({ ...updateState, state: 'duel-active', message: '请先结束当前决斗，再刷新页面使更新生效。' });
          return;
        }
        window.location.reload();
        return;
      }
      if (updateState.hasUpdate && updateState.canSelfUpdate) {
        void runExtensionUpdateApply();
      } else {
        void runExtensionUpdateCheck(true);
        if (frameReady && frame?.contentWindow) {
          try { frame.contentWindow.postMessage({ type: 'mdpro3-duel:check-hot-update' }, location.origin); } catch {}
        }
      }
    });
    if (hasUpdater && typeof fetch === 'function' && typeof window.setTimeout === 'function') {
      updateAutoTimer = window.setTimeout(() => {
        updateAutoTimer = undefined;
        if (!lifetime.signal.aborted) void runExtensionUpdateCheck(false);
      }, 3500);
    }
    listen(document, 'click', event => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-ygo-duel-launch]') : null;
      if (!target) return;
      event.preventDefault();
      const card = target.closest<HTMLElement>('[data-ygo-duel-card]');
      try {
        const current = context();
        const targetKey = nativeChatTargetKey(current);
        const directive = readDuelCardDirective(card, current.chat ?? []);
        if (!directive || !targetKey) return;
        if (hasSession()) openDuelWindow('resume');
        else openDuelWindow('launch', directive.raw, targetKey);
      } catch (error) { console.warn('[MDPro3-ST] 决斗卡片指令读取失败', error); }
    });
    listen(window, 'storage', () => {
      syncRenderedDuelCards();
      renderHotUpdateSummary();
    });
    if (host.eventSource?.on && host.eventTypes) {
      for (const key of ['MESSAGE_RECEIVED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'CHAT_CHANGED']) {
        const eventName = host.eventTypes[key];
        if (!eventName) continue;
        hostEvents.push([eventName, notifyFrameChatUpdated]);
        host.eventSource.on(eventName, notifyFrameChatUpdated);
      }
    }
    cardObserver?.observe(chatRoot!, { childList: true, subtree: true });
    syncRenderedDuelCards();
    function parseFrameMessage(data: unknown) {
      if (!data || typeof data !== 'object' || Object.getPrototypeOf(data) !== Object.prototype) return;
      const { type, targetKey, requestId, active, exists, foreground, status } = data as Record<string, unknown>;
      const size = Reflect.ownKeys(data).length;
      if (!Object.hasOwn(data, 'type')) return;
      if (type === 'mdpro3-duel:minimize' || type === 'mdpro3-duel:close' || type === 'mdpro3-duel:ready') {
        if (size === 1) return { type } as const;
      } else if (type === 'mdpro3-duel:duel-active' && size === 2 &&
          Object.hasOwn(data, 'active') && typeof active === 'boolean') {
        return { type, active } as const;
      } else if (type === 'mdpro3-duel:session-state' && size === 3 && typeof exists === 'boolean' &&
          typeof foreground === 'boolean' && Object.hasOwn(data, 'exists') && Object.hasOwn(data, 'foreground')) {
        return { type, exists, foreground } as const;
      } else if (type === 'mdpro3-duel:launch-ack' && ((size === 3 && !Object.hasOwn(data, 'status')) ||
          (size === 4 && Object.hasOwn(data, 'status') && typeof status === 'string' &&
            ['accepted', 'rejected-active-session', 'cancelled', 'failed'].includes(status))) &&
          Object.hasOwn(data, 'targetKey') && Object.hasOwn(data, 'requestId') &&
          typeof targetKey === 'string' && targetKey.length > 0 && targetKey.length <= 2048 &&
          typeof requestId === 'number' && Number.isSafeInteger(requestId) && requestId > 0) {
        return { type, targetKey, requestId, status } as const;
      }
      return undefined;
    }
    function isTrustedNavigationSource(source: MessageEventSource | null): boolean {
      if (!source) return false;
      if (source === window || source === frame?.contentWindow) return true;
      if (!('postMessage' in source)) return false;
      // Same-origin descendant iframes (direct or nested Tavern Helper status bar / opening page)
      // may request opening the deck editor or appearance panel even while an existing frame is minimized.
      try {
        let cur = (source as Window).parent;
        for (let depth = 0; cur && depth < 16; depth++) {
          if (cur === window) return true;
          if (cur === cur.parent) break;
          cur = cur.parent;
        }
      } catch {
        return false;
      }
      return !window.frames?.length && !('parent' in source);
    }
    function parseNavigationMessage(data: unknown):
      | { type: 'mdpro3-duel:open-deck-editor'; deckKey?: string }
      | { type: 'mdpro3-duel:open-appearance' }
      | { type: 'mdpro3-duel:check-update'; force?: boolean }
      | { type: 'mdpro3-duel:trigger-update' }
      | { type: 'mdpro3-duel:reload-host' }
      | { type: 'mdpro3-duel:check-hot-update' }
      | undefined {
      if (!data || typeof data !== 'object' || Object.getPrototypeOf(data) !== Object.prototype) return undefined;
      if (!Object.hasOwn(data, 'type')) return undefined;
      const keys = Reflect.ownKeys(data);
      const { type, deckKey, force } = data as Record<string, unknown>;
      if (type === 'mdpro3-duel:open-deck-editor') {
        if (keys.length === 1) return { type };
        if (keys.length === 2 && Object.hasOwn(data, 'deckKey') && typeof deckKey === 'string' && deckKey.length <= 256) {
          return { type, deckKey };
        }
        return undefined;
      }
      if (type === 'mdpro3-duel:open-appearance' && keys.length === 1) {
        return { type };
      }
      if (type === 'mdpro3-duel:check-update') {
        if (keys.length === 1) return { type, force: false };
        if (keys.length === 2 && Object.hasOwn(data, 'force') && typeof force === 'boolean') {
          return { type, force };
        }
        return undefined;
      }
      if (type === 'mdpro3-duel:trigger-update' && keys.length === 1) {
        return { type };
      }
      if (type === 'mdpro3-duel:reload-host' && keys.length === 1) {
        return { type };
      }
      if (type === 'mdpro3-duel:check-hot-update' && keys.length === 1) {
        return { type };
      }
      return undefined;
    }
    listen(window, 'message', event => {
      const message = event as MessageEvent;
      if (message.origin !== location.origin) return;
      const source = message.source;
      if (!isTrustedNavigationSource(source)) return;
      const nav = parseNavigationMessage(message.data);
      if (nav?.type === 'mdpro3-duel:open-deck-editor') {
        openDuelWindow('deck', undefined, undefined, nav.deckKey);
        return;
      }
      if (nav?.type === 'mdpro3-duel:open-appearance') {
        openDuelWindow('appearance');
        return;
      }
      if (nav?.type === 'mdpro3-duel:check-update') {
        if (source && source !== window && 'postMessage' in source) updateSubscribers.add(source as Window);
        void runExtensionUpdateCheck(Boolean(nav.force), source);
        return;
      }
      if (nav?.type === 'mdpro3-duel:trigger-update') {
        if (source && source !== window && 'postMessage' in source) updateSubscribers.add(source as Window);
        void runExtensionUpdateApply(source);
        return;
      }
      if (nav?.type === 'mdpro3-duel:reload-host') {
        if (updateState.needsReload && !hasSession()) {
          window.location.reload();
        } else if (hasSession()) {
          publishUpdateState({ ...updateState, state: 'duel-active', message: '请先结束当前决斗，再刷新页面使更新生效。' }, source);
        }
        return;
      }
      if (nav?.type === 'mdpro3-duel:check-hot-update') {
        if (frameReady && frame?.contentWindow) {
          try { frame.contentWindow.postMessage({ type: 'mdpro3-duel:check-hot-update' }, location.origin); } catch {}
        }
        return;
      }
      if (!frame?.contentWindow || message.source !== frame.contentWindow) return;
      const data = parseFrameMessage(message.data);
      if (data?.type === 'mdpro3-duel:minimize') minimize();
      else if (data?.type === 'mdpro3-duel:close') end();
      else if (data?.type === 'mdpro3-duel:duel-active') setDuelActive(data.active);
      else if (data?.type === 'mdpro3-duel:session-state') {
        sessionExists = data.exists;
        dialog?.setAttribute('data-session-exists', String(data.exists));
        setDuelActive(data.foreground);
      } else if (data?.type === 'mdpro3-duel:ready') {
        frameReady = true;
        if (pendingDeckOpen) {
          const deckKey = pendingDeckKey;
          pendingDeckOpen = false;
          pendingDeckKey = undefined;
          const payload = deckKey !== undefined
            ? { type: 'mdpro3-duel:open-deck-editor', deckKey }
            : { type: 'mdpro3-duel:open-deck-editor' };
          frame.contentWindow.postMessage(payload, location.origin);
        } else if (pendingAppearance) {
          pendingAppearance = false;
          frame.contentWindow.postMessage({ type: 'mdpro3-duel:open-appearance' }, location.origin);
        }
        postFrameContext();
      } else if (data?.type === 'mdpro3-duel:launch-ack' &&
          pendingLaunchDirective && data.targetKey === pendingLaunchDirective.targetKey &&
          data.requestId === pendingLaunchDirective.requestId) {
        pendingLaunchDirective = undefined;
        if (data.status === 'rejected-active-session') {
          sessionExists = true;
          status.textContent = '已有对局或待发送战报，未启动新局。';
          syncRenderedDuelCards();
        } else if (data.status === 'cancelled' || data.status === 'failed') status.textContent = '启动请求已取消或失败。';
      }
    });
    cleanup = dispose;
    listen(window, 'pagehide', dispose);
    console.info('[MDPro3-ST] Extension activated', EXTENSION_VERSION);
  } catch (error) {
    dispose();
    throw error;
  }
}
export function onEnable(): void { onActivate(); }
export function onDisable(): void { cleanup?.(); }
export function onDelete(): void { cleanup?.(); }
export function onClean(): void { cleanup?.(); }
export function onUpdate(): void { cleanup?.(); }
