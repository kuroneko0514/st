import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

const hooks = registerHooks({
  resolve(s, context, next) {
    if (s.startsWith('.') && !/\.[a-z0-9]+$/i.test(s)) return next(s + '.ts', context);
    return next(s, context);
  },
});
const config = await import('../src/extension/config.ts');
const bridge = await import('../src/extension/duelCardBridge.ts');
const extUpdate = await import('../src/extension/extensionUpdate.ts');
const { nativeChatTargetKey } = await import('../src/core/duel/TavernChatBridge.ts');
hooks.deregister();

const origin = 'https://destiny-record.gokoururi.org';
const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('detectInstalledExtension parses third-party folder name and fingerprinted entry filename', () => {
  assert.deepEqual(
    extUpdate.detectInstalledExtension('https://host.test/scripts/extensions/third-party/st-ygo/index.1.0.0.abc12345.js'),
    { folderName: 'st-ygo', entryFile: 'index.1.0.0.abc12345.js' },
  );
  assert.deepEqual(
    extUpdate.detectInstalledExtension('https://host.test/scripts/extensions/third-party/st-ygo/game/index.html'),
    { folderName: 'st-ygo', entryFile: '' },
  );
  assert.deepEqual(
    extUpdate.detectInstalledExtension('https://host.test/scripts/extensions/third-party/mdpro3-duel/index.1.0.0.9999aaaa.js'),
    { folderName: 'mdpro3-duel', entryFile: 'index.1.0.0.9999aaaa.js' },
  );
});

test('checkExtensionUpdate prefers SillyTavern Git version API and respects up-to-date vs update-available', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, method: init?.method, body: init?.body, headers: init?.headers });
    if (url === '/api/extensions/discover') {
      return new Response(JSON.stringify([{ type: 'local', name: 'third-party/st-ygo' }]), { status: 200 });
    }
    if (url === '/api/extensions/version') {
      return new Response(
        JSON.stringify({
          currentBranchName: 'main',
          currentCommitHash: '1234567890abcdef',
          isUpToDate: false,
          remoteUrl: 'https://github.com/kuroneko0514/st-ygo',
        }),
        { status: 200 },
      );
    }
    throw new Error('Unexpected fetch: ' + url);
  };
  const result = await extUpdate.checkExtensionUpdate({
    moduleUrl: `${origin}/scripts/extensions/third-party/st-ygo/index.1.0.0.aaaaaaaa11111111.js`,
    extensionVersion: '1.0.0',
    builtAt: '2027-01-01T12:00:00Z',
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'csrf-1' }),
    fetchImpl,
  });
  assert.equal(result.state, 'update-available');
  assert.equal(result.hasUpdate, true);
  assert.equal(result.canSelfUpdate, true);
  assert.equal(result.method, 'git');
  assert.equal(result.global, false);
  assert.equal(result.shortCommitHash, '1234567');
  const verReq = requests.find(r => r.url === '/api/extensions/version');
  assert.equal(verReq.headers['X-CSRF-Token'], 'csrf-1');
  assert.deepEqual(JSON.parse(verReq.body), { extensionName: 'st-ygo', global: false });
});

test('checkExtensionUpdate falls back to remote manifest on 403/non-git and prevents false positives on newer local dev builds', async () => {
  // 1) Local dev build (2027-01-02) is NEWER than remote build-info (2027-01-01) -> no false update prompt.
  const newerLocal = await extUpdate.checkExtensionUpdate({
    moduleUrl: `${origin}/scripts/extensions/third-party/mdpro3-duel/index.1.0.0.bbbbbbbb22222222.js`,
    extensionVersion: '1.0.0',
    builtAt: '2027-01-02T00:00:00Z',
    remoteBases: ['https://mirror.invalid/'],
    fetchImpl: async url => {
      if (url === '/api/extensions/discover') return new Response(JSON.stringify([{ type: 'global', name: 'third-party/mdpro3-duel' }]));
      if (url === '/api/extensions/version') return new Response('Forbidden', { status: 403 });
      if (url.startsWith('https://mirror.invalid/manifest.json')) {
        return new Response(JSON.stringify({ version: '1.0.0', js: 'index.1.0.0.aaaaaaaa11111111.js' }));
      }
      if (url.startsWith('https://mirror.invalid/build-info.json')) {
        return new Response(JSON.stringify({ extensionVersion: '1.0.0', builtAt: '2027-01-01T00:00:00Z' }));
      }
      return new Response('', { status: 404 });
    },
  });
  assert.equal(newerLocal.state, 'up-to-date');
  assert.equal(newerLocal.hasUpdate, false);
  assert.equal(newerLocal.canSelfUpdate, false);

  // 2) Remote build (2027-01-03) is NEWER than local (2027-01-01) -> update-available detected cleanly.
  const newerRemote = await extUpdate.checkExtensionUpdate({
    moduleUrl: `${origin}/scripts/extensions/third-party/mdpro3-duel/index.1.0.0.aaaaaaaa11111111.js`,
    extensionVersion: '1.0.0',
    builtAt: '2027-01-01T00:00:00Z',
    remoteBases: ['https://mirror.invalid/'],
    fetchImpl: async url => {
      if (url === '/api/extensions/discover') return new Response(JSON.stringify([{ type: 'global', name: 'third-party/mdpro3-duel' }]));
      if (url === '/api/extensions/version') return new Response(JSON.stringify({ currentCommitHash: '', isUpToDate: true }));
      if (url.startsWith('https://mirror.invalid/manifest.json')) {
        return new Response(JSON.stringify({ version: '1.0.0', js: 'index.1.0.0.cccccccc33333333.js' }));
      }
      if (url.startsWith('https://mirror.invalid/build-info.json')) {
        return new Response(JSON.stringify({ extensionVersion: '1.0.0', builtAt: '2027-01-03T00:00:00Z' }));
      }
      return new Response('', { status: 404 });
    },
  });
  assert.equal(newerRemote.state, 'update-available');
  assert.equal(newerRemote.hasUpdate, true);
  assert.equal(newerRemote.canSelfUpdate, false);
  assert.match(newerRemote.message, /ccccccc/);
});

test('applyExtensionUpdate handles updated, already up-to-date, 403 blocked, and manual non-git errors', async () => {
  const updated = await extUpdate.applyExtensionUpdate({
    extensionName: 'st-ygo',
    global: false,
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response(JSON.stringify({ shortCommitHash: '9f8e7d6', isUpToDate: false })),
  });
  assert.equal(updated.state, 'updated');
  assert.equal(updated.needsReload, true);
  assert.equal(updated.shortCommitHash, '9f8e7d6');

  const upToDate = await extUpdate.applyExtensionUpdate({
    extensionName: 'st-ygo',
    global: false,
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response(JSON.stringify({ shortCommitHash: '9f8e7d6', isUpToDate: true })),
  });
  assert.equal(upToDate.state, 'up-to-date');
  assert.equal(upToDate.needsReload, false);

  const blocked = await extUpdate.applyExtensionUpdate({
    extensionName: 'st-ygo',
    global: true,
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response('Forbidden', { status: 403 }),
  });
  assert.equal(blocked.state, 'blocked');
  assert.equal(blocked.canSelfUpdate, false);

  const manual = await extUpdate.applyExtensionUpdate({
    extensionName: 'mdpro3-duel',
    global: true,
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response('Internal Server Error', { status: 500 }),
  });
  assert.equal(manual.state, 'manual');
  assert.equal(manual.canSelfUpdate, false);
});

test('host index.ts bridges status bar update check, guards active duels, applies update, and gates reload-host', async t => {
  const replies = [];
  let reloaded = 0;
  let applyCalls = 0;
  const window = new EventTarget();
  const child = { postMessage() {}, parent: window };
  const statusBar = { postMessage: msg => replies.push(msg), parent: window };
  const popup = { postMessage() {} };
  popup.parent = popup;

  const ctx = {
    chatId: 'chat-1',
    chat: [],
    extensionSettings: {},
    saveSettingsDebounced() {},
    getRequestHeaders: () => ({ 'X-CSRF-Token': 'tok' }),
    eventTypes: {},
    eventSource: { on() {}, removeListener() {} },
  };
  let frame;
  class Element extends EventTarget {
    children = [];
    dataset = {};
    append(...items) { for (const item of items) { item.parent = this; this.children.push(item); } }
    remove() { this.parent.children = this.parent.children.filter(c => c !== this); }
    setAttribute() {}
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    closest() { return null; }
    querySelector() { return null; }
    querySelectorAll() { return []; }
  }
  const panel = new Element();
  const document = Object.assign(new EventTarget(), {
    body: new Element(),
    querySelector: () => panel,
    querySelectorAll: () => [],
    createElement(tag) {
      const el = new Element();
      if (tag === 'iframe') { frame = el; frame.contentWindow = child; }
      return el;
    },
  });
  Object.assign(window, {
    crypto,
    isSecureContext: true,
    frames: [statusBar],
    location: { origin, protocol: 'https:', reload: () => { reloaded++; } },
    SillyTavern: { getContext: () => ctx },
    localStorage: { getItem: () => null },
    caches: undefined,
    setTimeout: () => 0,
    clearTimeout() {},
  });

  let source = read('src/extension/index.ts')
    .replace(/^import [\s\S]*? from '[^']+';/gm, '')
    .replace(/^export /gm, '')
    .replace('import.meta.url', JSON.stringify(origin + '/scripts/extensions/third-party/st-ygo/index.1.0.0.aaaa1111.js'));
  const js = stripTypeScriptTypes(source, { mode: 'transform' });
  const api = Function(
    ...Object.keys({
      ...config, ...bridge, nativeChatTargetKey,
      EXTENSION_REPO_URL: extUpdate.EXTENSION_REPO_URL,
      detectInstalledExtension: extUpdate.detectInstalledExtension,
      checkExtensionUpdate: async () => ({
        state: 'update-available', hasUpdate: true, canSelfUpdate: true, needsReload: false,
        method: 'git', extensionName: 'st-ygo', global: false, currentVersion: '1.0.0 (1111111)',
        latestVersion: 'GitHub 最新版', repoUrl: extUpdate.EXTENSION_REPO_URL, checkedAt: Date.now(),
        message: '发现新版本',
      }),
      applyExtensionUpdate: async () => {
        applyCalls++;
        return {
          state: 'updated', hasUpdate: false, canSelfUpdate: true, needsReload: true,
          method: 'git', extensionName: 'st-ygo', global: false, currentVersion: '1.0.0 (1111111)',
          latestVersion: '2222222', shortCommitHash: '2222222', repoUrl: extUpdate.EXTENSION_REPO_URL,
          checkedAt: Date.now(), message: '已更新，请刷新',
        };
      },
      window, document, location: window.location, Element, HTMLElement: Element, HTMLDialogElement: Element,
      Worker: class {}, MutationObserver: class { observe() {} disconnect() {} },
    }),
    js + '\nreturn { onActivate, onDisable };',
  )(
    ...Object.values({
      ...config, ...bridge, nativeChatTargetKey,
      EXTENSION_REPO_URL: extUpdate.EXTENSION_REPO_URL,
      detectInstalledExtension: extUpdate.detectInstalledExtension,
      checkExtensionUpdate: async () => ({
        state: 'update-available', hasUpdate: true, canSelfUpdate: true, needsReload: false,
        method: 'git', extensionName: 'st-ygo', global: false, currentVersion: '1.0.0 (1111111)',
        latestVersion: 'GitHub 最新版', repoUrl: extUpdate.EXTENSION_REPO_URL, checkedAt: Date.now(),
        message: '发现新版本',
      }),
      applyExtensionUpdate: async () => {
        applyCalls++;
        return {
          state: 'updated', hasUpdate: false, canSelfUpdate: true, needsReload: true,
          method: 'git', extensionName: 'st-ygo', global: false, currentVersion: '1.0.0 (1111111)',
          latestVersion: '2222222', shortCommitHash: '2222222', repoUrl: extUpdate.EXTENSION_REPO_URL,
          checkedAt: Date.now(), message: '已更新，请刷新',
        };
      },
      window, document, location: window.location, Element, HTMLElement: Element, HTMLDialogElement: Element,
      Worker: class {}, MutationObserver: class { observe() {} disconnect() {} },
    }),
  );
  t.after(api.onDisable);
  api.onActivate();

  const send = (src, data, msgOrigin = origin) =>
    window.dispatchEvent(Object.assign(new Event('message'), { origin: msgOrigin, source: src, data }));
  const flush = () => new Promise(resolve => setImmediate(resolve));

  // Unrelated popup cannot check or reload
  send(popup, { type: 'mdpro3-duel:check-update', force: true });
  send(popup, { type: 'mdpro3-duel:reload-host' });
  await flush();
  assert.equal(replies.length, 0);
  assert.equal(reloaded, 0);

  // Status bar checks update -> receives update-available
  send(statusBar, { type: 'mdpro3-duel:check-update', force: true });
  await flush();
  assert.equal(replies.at(-1)?.type, 'mdpro3-duel:update-status');
  assert.equal(replies.at(-1)?.status.state, 'update-available');

  // Reload is strictly rejected BEFORE an update actually succeeded
  send(statusBar, { type: 'mdpro3-duel:reload-host' });
  assert.equal(reloaded, 0);

  // Open a duel session and mark it active -> trigger-update must refuse while duel is active
  send(statusBar, { type: 'mdpro3-duel:open-appearance' });
  send(child, { type: 'mdpro3-duel:session-state', exists: true, foreground: true });
  send(statusBar, { type: 'mdpro3-duel:trigger-update' });
  await flush();
  assert.equal(applyCalls, 0);
  assert.equal(replies.at(-1)?.status.state, 'duel-active');

  // Close duel -> trigger-update succeeds -> reload-host is now permitted
  send(child, { type: 'mdpro3-duel:close' });
  send(statusBar, { type: 'mdpro3-duel:trigger-update' });
  await flush();
  assert.equal(applyCalls, 1);
  assert.equal(replies.at(-1)?.status.state, 'updated');
  assert.equal(replies.at(-1)?.status.needsReload, true);

  send(statusBar, { type: 'mdpro3-duel:reload-host' });
  assert.equal(reloaded, 1);
});

test('built rolecard status_bar.html includes update badge, button, banner, and compiles cleanly', () => {
  const html = read('card/duel-omniverse-city/dist/web/status_bar.html');
  assert.ok(html.includes('id="sumUpdateBadge"'));
  assert.ok(html.includes('id="btnExtUpdate"'));
  assert.ok(html.includes('id="extUpdateBanner"'));
  assert.ok(html.includes('id="btnExtUpdateNow"'));
  assert.ok(html.includes('id="updateCenterOverlay"'));
  assert.ok(html.includes('id="btnCheckAllUpdates"'));
  assert.ok(html.includes('id="ucHotEnabled"'));
  assert.ok(html.includes('mdpro3-duel:check-hot-update'));
  assert.ok(html.includes('mdpro3-duel:check-update'));
  assert.ok(html.includes('mdpro3-duel:trigger-update'));
  assert.ok(html.includes('mdpro3-duel:reload-host'));
  assert.ok(html.includes('getExtensionStatus'));
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'status_bar.html must contain inline script');
  new vm.Script(scriptMatch[1]);
});
