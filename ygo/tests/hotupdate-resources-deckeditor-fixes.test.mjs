import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createPinia } from 'pinia';
import ts from 'typescript';
import * as vue from 'vue';
import { compileScript, parse } from 'vue/compiler-sfc';

registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); }
    catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
  load(url, context, next) {
    if (/\/source_(fog|field)_shaders\.json$/.test(url)) {
      return { format: 'module', source: 'export default ' + readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return next(url, context);
  },
});

const hot = await import('../src/core/duel/HotUpdateManager.ts');
const pilots = await import('../src/core/duel/strategy/PilotCatalog.ts');
const decks = await import('../src/core/duel/browser/OpponentDeckMatcher.ts');
const io = await import('../src/core/resources/ResourceIO.ts');
const loader = await import('../src/core/resources/ResourceLoader.ts');
const ktx = await import('../src/core/resources/Ktx2TextureSupport.ts');
const { ResourceTextureLoader, resourceImageURL } = await import('../src/core/resources/ResourceMedia.ts');
const { NativeCardFaces } = await import('../src/core/duel/NativeCardFaces.ts');
const { CardModelRuntime } = await import('../src/core/cards/CardModelRuntime.ts');
const model = await import('../src/core/deck/DeckEditorModel.ts');
const { useDeckEditorStore } = await import('../src/core/deck/DeckEditorStore.ts');
const finishes = await import('../src/core/deck/SourceCardFinish.ts');

const digest = body => createHash('sha256').update(body).digest('hex');
const turn = () => new Promise(resolve => setImmediate(resolve));
const assets = 'https://assets.test/';
const file = (name, body) => ({ url: assets + name, bytes: Buffer.byteLength(body), sha256: digest(body) });

function stub(t, key, value, getter = false) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, ...(getter ? { get: value } : { writable: true, value }) });
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, key, prior);
    else delete globalThis[key];
  });
}

function storage(t) {
  const data = new Map();
  stub(t, 'localStorage', { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) });
  return data;
}

function hotFixture(t) {
  const data = storage(t);
  stub(t, 'caches', undefined);
  hot._resetHotUpdateManagerForTests();
  t.after(hot._resetHotUpdateManagerForTests);
  return data;
}

function pack(version, overrides = {}) {
  const files = new Map();
  function ref(file, content) {
    const body = typeof content === 'string' ? content : JSON.stringify(content);
    files.set(file, body);
    return { file, bytes: Buffer.byteLength(body), sha256: digest(body) };
  }
  const manifest = {
    version, schema: hot.HOT_UPDATE_SCHEMA, contractVersion: hot.HOT_UPDATE_CONTRACT_VERSION,
    worker: ref('worker.mjs', '//' + version),
    chunks: { 'chunk.mjs': ref('chunk.mjs', 'export default ' + JSON.stringify(version)) },
    data: {
      pilotCatalog: ref('pilots.json', overrides.pilots ?? [{ ...pilots.PILOT_CATALOG[0], id: version }]),
      deckLibrary: ref('decks.json', overrides.decks ?? [{ ...decks.DECK_LIBRARY[0], id: version, pilotId: version }]),
      pilotPresets: ref('presets.json', [{ ...hot.getActivePilotPresets()[0], id: version }]),
    },
  };
  files.set('manifest.json', JSON.stringify(manifest));
  return { files, response: url => new Response(files.get(new URL(url).pathname.split('/').at(-1))) };
}

test('#21 concurrent checks share work and a later normal check makes a fresh request', async t => {
  hotFixture(t);
  const a = pack('A');
  let checks = 0;
  stub(t, 'fetch', async url => {
    if (url.includes('manifest.json')) checks++;
    return a.response(url);
  });
  await Promise.all([hot.checkAndApplyHotUpdate(), hot.checkAndApplyHotUpdate()]);
  assert.equal(checks, 1);
  assert.equal((await hot.checkAndApplyHotUpdate()).state, 'updated');
  assert.equal(checks, 2);
});

for (const enabled of [false, true]) {
  test('#22 pending download cannot publish after ' + (enabled ? 'source change' : 'disable'), async t => {
    const data = hotFixture(t);
    const a = pack('A'), b = pack('B');
    const started = Promise.withResolvers(), release = Promise.withResolvers();
    stub(t, 'fetch', async url => {
      if (url.startsWith(assets)) return b.response(url);
      if (url.endsWith('/chunk.mjs')) {
        started.resolve();
        await release.promise;
      }
      return a.response(url);
    });
    const old = hot.checkAndApplyHotUpdate();
    await started.promise;
    hot.updateHotUpdateSettings({ enabled, customBaseUrl: assets });
    if (enabled) assert.equal((await hot.checkAndApplyHotUpdate()).version, 'B');
    release.resolve();
    await old;
    const status = hot.getHotUpdateStatus();
    assert.equal(status.enabled, enabled);
    assert.equal(status.state, enabled ? 'updated' : 'disabled');
    assert.equal(status.version, enabled ? 'B' : 'builtin');
    assert.equal(hot.getActiveHotWorkerSpec()?.version, enabled ? 'B' : undefined);
    assert.equal(JSON.parse(data.get(hot.HOT_UPDATE_MANIFEST_STORAGE_KEY) ?? 'null')?.manifest.version, enabled ? 'B' : undefined);
  });
}

test('#23 failed replacements preserve A including observer-visible versions and the offline manifest', async t => {
  const data = hotFixture(t);
  let source = pack('A');
  const versions = () => [
    pilots.PILOT_CATALOG[0].id, decks.DECK_LIBRARY[0].id,
    hot.getActivePilotPresets()[0].id, hot.getActiveHotWorkerSpec()?.version,
  ];
  const events = [];
  const off = pilots.onPilotCatalogChange(() => events.push(versions()));
  stub(t, 'fetch', async url => source.response(url));
  try {
    assert.equal((await hot.checkAndApplyHotUpdate()).version, 'A');
    const expected = ['A', 'A', 'A', 'A'];
    for (const bad of [{ decks: [] }, { pilots: [] }, { pilots: [{ ...pilots.PILOT_CATALOG[0], aliases: [null] }] },
      'worker.mjs', 'chunk.mjs', 'presets.json']) {
      source = pack('B', bad);
      if (typeof bad === 'string') source.files.set(bad, 'corrupt');
      const status = await hot.checkAndApplyHotUpdate();
      assert.equal(status.state, 'cached');
      assert.equal(status.version, 'A');
      assert.deepEqual(versions(), expected);
      assert.equal(JSON.parse(data.get(hot.HOT_UPDATE_MANIFEST_STORAGE_KEY)).manifest.version, 'A');
    }
    assert.deepEqual(events, [expected]);
  } finally { off(); }
  hot.markHotWorkerFailed('A');
  assert.equal(hot.getActiveHotWorkerSpec(), null);
  assert.notEqual(pilots.PILOT_CATALOG[0].id, 'A');
  assert.notEqual(decks.DECK_LIBRARY[0].id, 'A');
});

for (const path of ['manifest.json', 'worker.mjs']) {
  test('#25 stalled ' + path + ' body aborts and fails over after headers', async t => {
    hotFixture(t);
    const a = pack('A'), started = Promise.withResolvers();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const mirrors = [];
    stub(t, 'fetch', async (url, { signal }) => {
      if (url.includes(path)) {
        mirrors.push(url);
        if (mirrors.length === 1) {
          const stall = () => {
            started.resolve(signal);
            return new Promise(() => {});
          };
          return { ok: true, json: stall, arrayBuffer: stall };
        }
      }
      return a.response(url);
    });
    const pending = hot.checkAndApplyHotUpdate({ timeoutMs: 50 });
    const signal = await started.promise;
    t.mock.timers.tick(50);
    assert.equal(signal.aborted, true);
    assert.equal((await pending).version, 'A');
    assert.ok(mirrors[1].startsWith(hot.DEFAULT_HOT_UPDATE_BASES[1]));
  });
}

test('#02 SecurityError on the storage getters leaves online operation available', async t => {
  hot._resetHotUpdateManagerForTests();
  t.after(hot._resetHotUpdateManagerForTests);
  t.mock.method(console, 'warn', () => {});
  const denied = () => { throw new DOMException('private mode', 'SecurityError'); };
  stub(t, 'localStorage', denied, true);
  stub(t, 'caches', denied, true);
  const a = pack('A');
  stub(t, 'fetch', async url => url === assets + 'img' ? new Response('ok') : a.response(url));
  assert.equal(await io.openResourceCache(), undefined);
  assert.equal(await (await io.readVerifiedResource(file('img', 'ok'))).text(), 'ok');
  assert.equal((await hot.checkAndApplyHotUpdate()).version, 'A');
  hot.updateHotUpdateSettings({ enabled: false, customBaseUrl: '' });
  assert.equal((await hot.checkAndApplyHotUpdate()).state, 'disabled');
});

test('#24 malformed archetypes and keyword elements cannot break opponent search', t => {
  t.after(() => decks.resetHotDeckLibrary());
  assert.ok(decks.applyHotDeckLibrary([{
    ...decks.DECK_LIBRARY[0], archetype: 77, aliases: [false, null, ' ', 'valid'],
    tags: [9, {}, 'tag'], exclusiveOpponents: [undefined, [], 'hero'],
  }]));
  const result = decks.searchOpponentDecks({ deckQuery: 'valid', opponentName: 'hero' });
  assert.equal(result.pool.length, 1);
  assert.deepEqual(result.pool[0].aliases, ['valid']);
  assert.deepEqual(result.pool[0].tags, ['tag']);
  assert.deepEqual(result.pool[0].exclusiveOpponents, ['hero']);
});

function resources(t, files) {
  stub(t, 'caches', undefined);
  const catalog = Object.fromEntries(files.map(f => [f.url.slice(assets.length), [f.bytes, f.sha256]]));
  loader.registerResourceCatalogs({ assets, runtime: assets + 'runtime/' }, { assets: async () => catalog, runtime: async () => ({}) });
  t.after(() => loader.disposeResourceLoader());
}

test('#04 disposing a loader rejects every pending parse, frees late results and restores the WebP path', async t => {
  const bytes = new Uint8Array(80);
  bytes.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 13, 10, 26, 10]);
  resources(t, [file('art.ktx2', bytes), file('art.webp', 'webp')]);
  stub(t, 'fetch', async url => new Response(url.endsWith('ktx2') ? bytes : 'webp'));
  const image = { width: 4, height: 4, close() {} };
  stub(t, 'createImageBitmap', async () => image);
  const started = Promise.withResolvers(), late = Promise.withResolvers();
  ktx.setKtx2TestDriver({ parse: () => { started.resolve(); return late.promise; } });
  t.after(() => ktx.disposeKtx2Support());
  const fallback = new ResourceTextureLoader().loadAsync(assets + 'art.webp');
  await started.promise;
  const checks = [1, 2].map(() => assert.rejects(ktx.parseKtx2Buffer(bytes.buffer), { name: 'AbortError' }));
  ktx.disposeKtx2Support();
  await Promise.all(checks);
  const texture = await fallback;
  assert.equal(texture.image, image);
  texture.dispose();
  let freed = 0;
  late.resolve({ dispose() { freed++; } });
  await turn();
  assert.equal(freed, 3);
});

test('#27 unsigned or untrusted corrupted cache entries are evicted and repaired while signed trustCache warm hits stay fast', async t => {
  const spec = file('x', 'good');
  let row = new Response('evil'), deletes = 0, reads = 0;
  const cache = {
    async match() { return row?.clone(); },
    async put(_, response) { row = response; },
    async delete() { deletes++; row = undefined; },
  };
  stub(t, 'fetch', async () => { reads++; return new Response('good'); });
  for (let i = 0; i < 2; i++) {
    const response = await io.readVerifiedResource(spec, { trustCache: true, cache });
    assert.equal(await response.text(), 'good');
  }
  assert.equal(deletes, 1);
  assert.equal(reads, 1);
});

test('#28 ordinary string URLs obey 64 MiB LRU while explicit pins survive until teardown', async t => {
  const files = ['a', 'b', 'c', 'd'].map(name => file(name, name));
  resources(t, files);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const revoked = [];
  let id = 0;
  t.mock.method(URL, 'createObjectURL', blob => {
    // Virtual size exercises the real accounting without allocating 80 MiB.
    Object.defineProperty(blob, 'size', { value: 20 * 1024 ** 2 });
    return 'blob:' + ++id;
  });
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url));
  stub(t, 'fetch', async url => new Response(url.at(-1)));
  const get = async (index, pin = false) => {
    const object = await loader.resourceObjectURL(files[index].url, { pin });
    t.mock.timers.tick(1);
    return object;
  };
  const pinned = await get(0, true), b = await get(1), c = await get(2);
  assert.equal(await get(1), b);
  const d = await get(3);
  assert.deepEqual(revoked, [c]);
  assert.equal(loader.resourceMemoryUsage().objectBytes, 60 * 1024 ** 2);
  loader.trimResourceObjectURLs(0);
  assert.deepEqual(revoked, [c, b, d]);
  loader.disposeResourceLoader();
  assert.deepEqual(revoked, [c, b, d, pinned]);
});

test('#28 reactive image lookups reacquire revoked ObjectURLs', async t => {
  const spec = file('icon', 'icon');
  resources(t, [spec]);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  stub(t, 'fetch', async () => new Response('icon'));
  assert.equal(resourceImageURL(spec.url), undefined);
  const first = await loader.resourceObjectURL(spec.url);
  assert.equal(resourceImageURL(spec.url), first);
  t.mock.timers.tick(1);
  loader.trimResourceObjectURLs(0);
  assert.equal(resourceImageURL(spec.url), undefined);
  const next = await loader.resourceObjectURL(spec.url);
  assert.notEqual(next, first);
  assert.equal(resourceImageURL(spec.url), next);
});

for (const cancel of ['prepare', 'fetch', 'both', 'neither']) {
  test('#39 prepare and fetch share a download, cancel ' + cancel, async t => {
    const spec = file('asset', 'body');
    resources(t, [spec]);
    const started = Promise.withResolvers(), response = Promise.withResolvers();
    let calls = 0;
    stub(t, 'fetch', async (_, { signal }) => {
      calls++;
      started.resolve(signal);
      signal.addEventListener('abort', () => response.reject(signal.reason), { once: true });
      return response.promise;
    });
    const pre = new AbortController(), visible = new AbortController();
    const fetchAsset = () => loader.resourceFetch(spec.url, { signal: visible.signal });
    const prepare = () => loader.prepareResource(spec, pre.signal);
    const first = cancel === 'fetch' ? fetchAsset() : prepare();
    const signal = await started.promise;
    const second = cancel === 'fetch' ? prepare() : fetchAsset();
    const settled = Promise.allSettled(cancel === 'fetch' ? [second, first] : [first, second]);
    await turn();
    assert.equal(calls, 1);
    if (cancel === 'prepare' || cancel === 'both') pre.abort();
    if (cancel === 'fetch' || cancel === 'both') visible.abort();
    await turn();
    assert.equal(signal.aborted, cancel === 'both');
    response.resolve(new Response('body'));
    const [p, f] = await settled;
    if (pre.signal.aborted) assert.equal(p.reason.name, 'AbortError');
    else {
      assert.equal(p.status, 'fulfilled');
      assert.equal(await (await loader.resourceFetch(spec.url)).text(), 'body');
    }
    if (visible.signal.aborted) assert.equal(f.reason.name, 'AbortError');
    else assert.equal(await f.value.text(), 'body');
    assert.equal(calls, 1);
    assert.equal(loader.resourceMemoryUsage().flightBytes, 0);
  });
}

test('#29 incomplete prints, rejected resolvers and failed textures retry for the same card', async t => {
  let renders = 0;
  const faces = new NativeCardFaces();
  faces.render = async () => {
    const canvas = {};
    if (++renders > 1) faces.completePrints.add(canvas);
    return canvas;
  };
  stub(t, 'document', { createElement: () => ({
    getContext: () => ({ translate() {}, scale() {}, drawImage() {} }),
    toDataURL: () => 'data:image/png;base64,' + renders,
  }) });
  t.mock.method(console, 'warn', () => {});
  const card = { id: 'one', code: 123, controller: 0 };
  const fallback = {}, success = {};
  let attempts = 0;
  const runtime = Object.assign(Object.create(CardModelRuntime.prototype), {
    state: { cards: [card] }, finishes: { refresh() {}, finish: () => 0 },
    faceEpoch: 1, faces: new Map(), library: { document: { unknown_front: 'back' }, textures: new Map([['back', fallback]]) },
    resolver: () => faces.get(card), applyFace() {},
    loadCachedTexture: async () => {
      if (++attempts === 1) throw Error('decode failed');
      return success;
    },
  });
  const sync = async () => { runtime.syncFaces(); await turn(); };
  await sync();
  assert.equal(faces.cache.has(card.code), false);
  assert.equal(runtime.faces.has(card.id), false);
  assert.equal(attempts, 0);
  await sync();
  assert.equal(runtime.faces.has(card.id), false);
  assert.equal(renders, 2);
  runtime.resolver = async () => { throw Error('offline'); };
  await sync();
  assert.equal(runtime.faces.has(card.id), false);
  runtime.resolver = () => faces.get(card);
  await sync();
  assert.equal(runtime.faces.get(card.id).texture, success);
  assert.equal(renders, 2);
  assert.equal(attempts, 2);
});

const filename = 'DeckEditor.vue';
const source = readFileSync(new URL('../src/components/' + filename, import.meta.url), 'utf8');
const { descriptor } = parse(source, { filename });
const script = compileScript(descriptor, { id: 'track-b' });
const editorCode = ts.transpileModule(script.content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function card(id, props = {}) {
  return { id, alias: 0, name: String(id), type: 1, level: 1, atk: 0, def: 0, desc: '', ...props };
}

function editor(t) {
  const data = storage(t);
  const store = useDeckEditorStore(createPinia());
  store.ready = true;
  store.cards = [card(1), card(2)];
  store.load({ ...model.emptyDeck(), main: [2, 1] });
  const cleanup = [];
  const modules = {
    vue: { ...vue, provide() {}, onMounted() {}, onUnmounted: fn => cleanup.push(fn) },
    './DeckCard.vue': {},
    '../core/resources/ResourceConfig': { assetURL: path => path },
    '../core/resources/ResourceMedia': { resourceImageURL: url => url },
    '../core/deck/DeckEditorStore': { useDeckEditorStore: () => store },
    '../core/deck/DeckFinishRenderer': {},
    '../core/deck/DeckEditorModel': model,
    '../core/deck/SourceCardFinish': finishes,
  };
  const exports = {};
  const scope = vue.effectScope();
  const dom = { removeEventListener() {} };
  runInNewContext(editorCode, {
    exports, require: id => modules[id], Error, localStorage, console,
    document: dom, window: dom, setTimeout, clearTimeout,
    HTMLInputElement: class {}, HTMLTextAreaElement: class {}, HTMLSelectElement: class {},
  });
  const ui = scope.run(() => exports.default.setup({}, { expose() {}, emit() {} }));
  t.after(() => { scope.stop(); for (const dispose of cleanup) dispose(); });
  return { store, ui, data };
}

test('#30 editing and history tolerate empty names while saving requires one', async t => {
  const { ui, store } = editor(t);
  store.deck.name = '';
  ui.sortDeck();
  assert.deepEqual(store.deck.main, [1, 2]);
  ui.shuffle();
  ui.remove('main', 0);
  ui.add(card(1));
  ui.clearDeck();
  assert.deepEqual(store.deck.main, []);
  store.undo();
  assert.equal(store.deck.main.length, 2);
  store.redo();
  assert.equal(store.deck.name, '');
  await assert.rejects(store.save(), /卡组名称/);
  ui.duplicate();
  assert.match(store.deck.name, /复制/);
});

test('#31 only a successful save writes the matching protector, never discard, undo or deck switch', async t => {
  const { ui, store, data } = editor(t);
  const globalKey = 'mdpro3-protector-appearance', covers = 'mdpro3-st.deck-covers.v1';
  const pick = () => ui.selectProtector({ id: 1070055, name: 'test' });
  await store.save();
  pick();
  assert.equal(data.has(globalKey), false);
  assert.equal(data.has(covers), false);
  ui.guard(() => {});
  await ui.leave(false);
  assert.equal(ui.pendingProtectorCover, null);
  assert.equal(store.deck.protector, 1070001);
  pick();
  store.load(model.emptyDeck('next'));
  assert.equal(ui.pendingProtectorCover, null);
  await ui.save();
  pick();
  store.undo();
  await ui.save();
  assert.equal(data.has(globalKey), false);
  assert.equal(data.has(covers), false);
  pick();
  store.deck.name = '';
  assert.equal(await ui.save(), false);
  assert.equal(data.has(globalKey), false);
  store.deck.name = 'ok';
  assert.equal(await ui.save(), true);
  assert.deepEqual(JSON.parse(data.get(globalKey)), [1070055, 1070001]);
  assert.equal(JSON.parse(data.get(covers))[store.selectedKey].id, 1070055);
});

test('#32 an open modal blocks Delete and Ctrl+Z on the actual component keyboard handler', t => {
  const { ui, store } = editor(t);
  ui.sortDeck();
  ui.focusCard(1, 'main', 0);
  ui.dialog.value = { open: true };
  const key = key => ui.keyboard({ key, ctrlKey: key === 'z', target: {}, preventDefault() {} });
  key('Delete');
  assert.deepEqual(store.deck.main, [1, 2]);
  key('z');
  assert.deepEqual(store.deck.main, [1, 2]);
  ui.dialog.value.open = false;
  key('Delete');
  assert.deepEqual(store.deck.main, [2]);
});

test('#40 LINK arrows never contribute to DEF filters or either sort direction', t => {
  const { ui, store } = editor(t);
  const link = card(3, { type: 0x4000001, def: 256 });
  store.cards = [link, card(1, { def: 50 }), card(2, { def: 300 })];
  for (const [sort, ids] of [['defUp', [1, 2, 3]], ['defDown', [2, 1, 3]]]) {
    ui.sort.value = sort;
    assert.deepEqual(ui.filtered.value.map(c => c.id), ids);
  }
  ui.filter.defense = '>=50';
  assert.deepEqual(ui.filtered.value.map(c => c.id), [2, 1]);
  assert.equal(model.compareDefense(link, { ...link, def: 1 }, 1), 0);
});

test('#41 removing the last favorite on page two clamps to page one', async t => {
  const { ui, store } = editor(t);
  store.cards = Array.from({ length: 91 }, (_, i) => card(i + 1));
  store.favorites = store.cards.map(c => c.id);
  ui.activeTab.value = 'bookmark';
  await vue.nextTick();
  ui.page.value = 1;
  assert.equal(ui.pageCards.value.length, 1);
  store.toggleFavorite(91);
  await vue.nextTick();
  assert.equal(ui.pageCount.value, 1);
  assert.equal(ui.page.value, 0);
  assert.equal(ui.pageCards.value.length, 90);
});

test('#42 optional mate_base round-trips separately from mate and playable sections', () => {
  const deck = model.parseYdk('#main\n1\n#mate\n#17\n#mate_base\n#0\n!side\n2');
  assert.equal(deck.mate_base, 0);
  assert.equal(deck.mate, 17);
  assert.deepEqual(deck.side, [2]);
  assert.deepEqual(model.parseYdk(model.writeYdk(deck)), deck);
  assert.doesNotMatch(model.writeYdk(model.emptyDeck()), /#mate_base/);
});
