import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import * as THREE from 'three';

registerHooks({ resolve(name, ctx, next) {
  try { return next(name, ctx); } catch (error) {
    if (name.startsWith('.') && !/\.[a-z]+$/i.test(name)) return next(name + '.ts', ctx);
    throw error;
  }
} });
const read = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const compile = code => ts.transpileModule(code, { compilerOptions: {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
} }).outputText;
function isolated(path, imports = {}, globals = {}, extra = '') {
  const exports = {};
  new Function('require', 'exports', ...Object.keys(globals), compile(read('core/' + path + '.ts') + '\n' + extra))(
    name => name === 'three' ? THREE : imports[name] ?? {}, exports, ...Object.values(globals));
  return exports;
}
function methods(component, names, scope, initial = '') {
  const file = ts.createSourceFile('test.ts', read('components/' + component + '.vue')
    .split('<script setup lang="ts">')[1].split('</script>')[0], ts.ScriptTarget.Latest);
  const selected = file.statements.filter(s => ts.isFunctionDeclaration(s) && names.includes(s.name.text));
  assert.equal(selected.length, names.length);
  return new Function(...Object.keys(scope), compile(initial + '\n' + selected.map(s => s.getText(file)).join('\n')) +
    '\nreturn {' + names.join(',') + '};')(...Object.values(scope));
}
function storage(t) {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v),
  } });
  t.after(() => before ? Object.defineProperty(globalThis, 'localStorage', before) : delete globalThis.localStorage);
}
const prefs = await import('../src/core/duel/DuelPreferences.ts');

test('board restores both sides without opening setup, editor refresh only changes the near protector', async t => {
  storage(t);
  prefs.saveAccessory(1, 'mate', 77);
  prefs.saveAccessory(1, 'stand', 88);
  prefs.saveAccessory(0, 'protector', 99);
  const saved = prefs.readAccessories();
  const choices = [{}, {}], backs = [0, 0];
  const scene = {
    peripherals: { inspect: () => ({ choices }), async replace(side, kind, id) { choices[side][kind] = id; } },
    cardModels: { protectors: { choices: backs }, async setProtector(side,id) { backs[side] = id; } },
  };
  const savedAppearance = { near: 'A', far: 'B' };
  const { restoreAccessories, saveAppearance } = methods('DuelBoard3D', ['restoreAccessories', 'saveAppearance'], {
    ...prefs, savedAppearance, protectorRevision: { value: 0 }, mounted: true, nativeState: null, scene3D: scene, mateModelPrefab: String, standPrefab: String,
    protectorItems: [99, 100, 1070001].map(id => ({ id })),
  });
  await restoreAccessories(scene);
  assert.deepEqual(choices[1], { mate: 77, stand: 88 });
  assert.equal(backs[0], 99);
  choices[1].mate = 999;
  backs[1] = 555;
  prefs.saveAccessory(0, 'stand', 111);
  prefs.saveAccessory(0, 'protector', 100);
  await restoreAccessories(scene, true);
  assert.deepEqual(backs, [100, 555]);
  assert.deepEqual(prefs.readAccessories()[1], saved[1]);
  saveAppearance({ near: 'C' });
  assert.equal(prefs.readDuelPreference(prefs.FIELD_APPEARANCE_KEY).far, 'B');
  assert.match(read('components/DuelBoard3D.vue'), /await scene.ready;[^{}]*await restoreAccessories\(scene\)/);
  for (const name of ['MateSettings', 'ProtectorSettings'])
    assert.doesNotMatch(read('components/' + name + '.vue').split('onMounted(async')[1], /await (?:change|.*\.replace|.*\.setProtector)\(/);
});

test('verified late hot pack stays staged until reconnect and quarantine is scoped to its source', async t => {
  storage(t);
  const hot = await import('../src/core/duel/HotUpdateManager.ts');
  const decks = await import('../src/core/duel/browser/OpponentDeckMatcher.ts');
  hot._resetHotUpdateManagerForTests();
  t.after(hot._resetHotUpdateManagerForTests);
  const initial = hot.freezeHotUpdate();
  const files = new Map();
  const ref = (file, obj) => {
    const body = JSON.stringify(obj);
    files.set(file, body);
    return { file, bytes: Buffer.byteLength(body), sha256: createHash('sha256').update(body).digest('hex') };
  };
  const manifest = { version: 'new', schema: hot.HOT_UPDATE_SCHEMA, contractVersion: hot.HOT_UPDATE_CONTRACT_VERSION,
    worker: ref('worker.mjs', 'worker'), chunks: { 'c.mjs': ref('c.mjs', 'code') }, data: {
      pilotCatalog: ref('p.json', [{ ...initial.pilotCatalog[0], id: 'new' }]),
      deckLibrary: ref('d.json', [{ ...decks.DECK_LIBRARY[0], id: 'new', pilotId: 'new' }]),
      pilotPresets: ref('s.json', [{ ...initial.deckPresets[0], id: 'new' }]),
    } };
  files.set('manifest.json', JSON.stringify(manifest));
  t.mock.method(globalThis, 'fetch', async name => new Response(files.get(new URL(name).pathname.split('/').at(-1))));
  await hot.checkAndApplyHotUpdate({ force: true });
  assert.equal(hot.getActiveHotWorkerSpec(), null);
  initial.release();
  await hot.ensureHotUpdatesReady();
  const frozen = hot.freezeHotUpdate();
  assert.deepEqual([frozen.manifestVersion, frozen.workerSpec.version, frozen.pilotCatalog[0].id, frozen.deckPresets[0].id],
    ['new', 'new', 'new', 'new']);
  assert.notEqual(initial.pilotCatalog[0].id, 'new');
  frozen.release();
  hot.markHotWorkerFailed('new', frozen.workerSpec.baseUrls);
  hot.updateHotUpdateSettings({ enabled: true, customBaseUrl: 'https://second.invalid/' });
  await hot.checkAndApplyHotUpdate({ force: true });
  assert.equal(hot.getActiveHotWorkerSpec().baseUrls[0], 'https://second.invalid/');
  for (const code of ['E_INPUT', 'E_RESOURCE', 'E_TIMEOUT', 'E_HOT_WORKER'])
    assert.equal(hot.hotWorkerIncompatible({ code, message: 'network failure' }), false);
  assert.equal(hot.hotWorkerIncompatible(new DOMException('cancelled', 'AbortError')), false);
  assert.equal(hot.hotWorkerIncompatible({ code: 'E_PROTOCOL' }), true);
  assert.equal(hot.hotWorkerIncompatible({ code: 'E_HOT_WORKER', message: 'SHA-256 mismatch: worker' }), true);
});

test('host launch acknowledgements are explicit, idempotent and restricted to parent', () => {
  const sent = [], parent = { postMessage: data => sent.push(data) }, state = {}, pendingLaunchDirective = {};
  const { onHostMessage } = methods('NativeDuelControls', ['onHostMessage'], {
    state, window: { parent }, location: { origin: 'same' }, parseHostMessage: x => x, pendingLaunchDirective,
    interrupted: {}, reportExport: null, captureBattleReportChat: () => ({ key: 'x' }), refreshChatTarget: () => ({ key: 'x' }),
  }, 'let lastLaunchRequestId = 0, lastAck;');
  const send = (id, source = parent) => onHostMessage({ origin: 'same', source, data: {
    type: 'mdpro3-duel:launch-directive', targetKey: 'x', requestId: id } });
  send(1, {}); send(1);
  state.value = { session: 'current' };
  send(2); send(2); send(1);
  assert.deepEqual(sent.map(x => x.status), ['accepted','rejected-active-session','rejected-active-session','cancelled']);
  assert.equal(pendingLaunchDirective.value.requestId, 1);
  const host = read('extension/index.ts');
  assert.match(host, /sessionExists \?\? duelActive/);
  assert.match(host, /if \(pendingAppearance\)[^}]*open-appearance/);
  assert.match(read('App.vue'), /event.source !== window.parent/);
});

test('first texture waits for the probe and stale completion is disposed without affecting new counters', async t => {
  const gate = Promise.withResolvers(), started = Promise.withResolvers(), late = Promise.withResolvers();
  let generation = 1, freed = 0, reads = 0;
  const driver = { isPreferKtx2Enabled: () => true, hasHardwareKtx2Support: () => true,
    ktx2Generation: () => generation, waitForKtx2Probe: () => gate.promise, isValidKtx2Buffer: () => true,
    readKtx2Orientation() {}, ktx2OrientationMatches: () => true, parseKtx2Buffer: () => { started.resolve(); return late.promise; } };
  const media = isolated('resources/ResourceMedia', { vue: { shallowReactive: x => x }, './Ktx2TextureSupport': driver,
    './ResourceLoader': { onResourceLoaderDispose() {}, resolveManagedKtx2URL: async () => 'x',
      resourceFetch: async () => { reads++; return new Response('bytes'); } } }, {}, 'export { tryLoadKtx2Texture };');
  const pending = media.tryLoadKtx2Texture('x', false);
  await Promise.resolve();
  assert.equal(reads, 0);
  gate.resolve(); await started.promise;
  generation++;
  late.resolve({ dispose() { freed++; } });
  assert.equal(await pending, null);
  assert.equal(freed, 1);
  driver.parseKtx2Buffer = async () => ({ ok: true });
  assert.ok((await media.tryLoadKtx2Texture('x', false)).ok);
  t.mock.method(console, 'warn', () => {});
  driver.parseKtx2Buffer = async () => { throw Error('transcode'); };
  assert.equal(await media.tryLoadKtx2Texture('x', false), null);
  assert.deepEqual(media.inspectKtx2(), { generation: 2, hits: 1, fallbacks: 1, transcodeFailed: 1 });
});

const { SourceDuelCinematics } = isolated('renderer/SourceDuelCinematics', {
  '../../../assets/monster-cutins/namebar-layout.json': { __esModule: true, default: { track_offsets: { track: { x: 1 } } } },
});
test('offset binding leaves frozen source clips untouched and large documents bypass the byte LRU', async () => {
  const clip = Object.freeze({ track: 'track', binding_root: { root_object_id: 'node' } });
  const document = Object.freeze({ prefabs: { model: { animations: [clip] } } });
  const library = { document };
  SourceDuelCinematics.prototype.bindOffsets.call({ library });
  assert.equal(clip.infinite_offset, undefined);
  assert.equal(library.document.prefabs.model.animations[0].infinite_offset.root, 'node');
  let reads = 0;
  const models = isolated('cards/CardModelLibrary', { './SourceCardMotion': { sourceCardMotionContract: { ambient_flat: [0,0,0] } }, '../resources/ResourceLoader': {
    async resourceFetch(url) { reads++; return new Response(JSON.stringify({ url })); },
  } });
  const io = new models.CardModelLibrary('test').io;
  models.setDocumentBudget(70);
  await Promise.all([io.document('a'), io.document('a')]);
  await io.document('b'); await io.document('a'); await io.document('c'); await io.document('a');
  assert.equal(reads, 3);
  await io.document('b');
  assert.equal(reads, 4);
  await io.document('x'.repeat(500));
  assert.equal(models.inspectDocumentCache().count, 2);
  models.setDocumentBudget(0);
  assert.equal(models.inspectDocumentCache().bytes, 0);
});

test('disabled peripheral package discards mate-only geometry and materials before loading', async () => {
  const { SourcePeripheralLibrary } = isolated('renderer/SourcePeripheralMaterial', { '../cards/CardModelLibrary': { CardModelLibrary: class {} } });
  const prefab = key => ({ renderers: [{ geometry: key, materials: [key, 'shared'] }], systems: [] });
  const doc = { prefabs: { M09755_Model: prefab('mate'), AvatarStand_002_near: prefab('stand') },
    materials: { mate: {}, stand: {}, shared: {} } };
  const select = subset => SourcePeripheralLibrary.prototype.selectDocument.call({ defaultSubset: subset }, doc);
  assert.deepEqual(Object.keys(select('board').materials), ['stand','shared']);
  assert.deepEqual(Object.keys(select('mate').prefabs), ['M09755_Model']);
  const { SourceDuelPeripherals } = isolated('renderer/SourceDuelPeripherals');
  const p = Object.assign(Object.create(SourceDuelPeripherals.prototype), { requests: [{ mate: 0 }], ready: Promise.resolve(),
    matesEnabled: false, choices: [{}], mates: [], stands: [], prepared: [{}], premium: [], forms: [], effectLibraries: [],
    randomDelay: [], colliders: [], fields: [], clearEffects() {}, library: { fork() { assert.fail('disabled mate loaded'); } } });
  assert.equal(await p.replace(0, 'mate', 42, 'M42'), true);
  assert.equal(p.choices[0].mate, 42);
  assert.equal(p.colliders.length, 0);
});

test('optional failures stay local, concurrent toss loads share work and text survives', async t => {
  t.mock.method(console, 'warn', () => {});
  let calls = 0, shown;
  const fx = Object.assign(Object.create(SourceDuelCinematics.prototype), {
    optional: new Map(), available: new Set(), faults: new Set(), coinEnabled: true, elapsed: 0, tossTexts: [],
    tossLibrary: { async load() { calls++; throw Error('offline'); } }, onToss: value => { shown = value; },
  });
  assert.deepEqual(await Promise.all([fx.ensureLoaded('toss'), fx.ensureLoaded('toss')]), [false, false]);
  assert.equal(calls, 1);
  const toss = { kind: 'coin', values: [1] };
  assert.equal(fx.showToss(toss), 0);
  assert.deepEqual(shown, [toss]);
  fx.setQuality('low');
  await fx.prepareOptional([{ opcode: 130 }], {}, new Set());
  assert.equal(calls, 1);
  const core = read('core/renderer/SourceDuelCinematics.ts').split('this.ready = deferredResource')[1].split('this.loaded = true')[0];
  assert.doesNotMatch(core, /tossLibrary|blueEyesFinal|specialFinal|exodiaSpine|cutins\.ready/);
});

test('five tiers preserve HD detail and cap height, thinking throttles and wakes immediately', async () => {
  const { DuelScene3D } = isolated('renderer/DuelScene3D', {}, { window: { devicePixelRatio: 2 }, navigator: { userAgent: 'Android' } });
  const scene = Object.assign(Object.create(DuelScene3D.prototype), {
    container: { clientHeight: 1440 }, contextLost: true, camera: new THREE.PerspectiveCamera(),
    idlePosition: new THREE.Vector3(), idleRotation: new THREE.Quaternion(), idleFov: 0,
    nativePresentation: true, cardModels: {}, cinematics: {},
  });
  for (const [quality, fps, scale, height] of [['high',0,1], ['balanced',0,1], ['performance',20,.5], ['low',12,.5,540], ['potato',8,.25,384]]) {
    const settings = prefs.resolveEffectivePerformanceSettings(prefs.devicePerformanceSettings('high'), new URLSearchParams({ quality }), true);
    assert.equal(settings.cardScale, scale);
    scene.renderQuality = quality;
    scene.renderScale = settings.renderScale;
    scene.applyPixelRatioBounds();
    if (height) {
      assert.equal(scene.drsMaxDpr * 1440, height);
      assert.deepEqual([settings.maxFps, settings.antialias, settings.cutinEnabled, settings.matesEnabled], [30,false,false,false]);
    }
    scene.wake(0); scene.thinkingCap(0);
    assert.equal(scene.thinkingCap(1199), 0);
    assert.equal(scene.thinkingCap(1200), fps);
    scene.lastRenderedAt = 1200;
    scene.wake(1201);
    if (fps) assert.equal(scene.lastRenderedAt, 0);
    assert.equal(scene.thinkingCap(1201), 0);
    scene.camera.position.x++;
    assert.equal(scene.thinkingCap(3000), 0);
    scene.cardModels.animating = true;
    assert.equal(scene.thinkingCap(5000), 0);
    scene.cardModels.animating = false;
  }
  const { NativeCardFaces } = await import('../src/core/duel/NativeCardFaces.ts');
  const faces = new NativeCardFaces(true);
  faces.setResolutionScale(.25);
  faces.texture = (_, scale) => [Math.round(724 * scale), Math.round(1054 * scale)];
  assert.deepEqual(faces.getFieldFace({ code: 1 }), [181,264]);
  assert.deepEqual(faces.get({ code: 1 }), [724,1054]);
});

test('decoration buffers double with actual occupancy and preserve control emissions', () => {
  const { SourceParticles, setParticleQuality } = isolated('renderer/SourceParticles', {
    './SourceRenderQueue': { applySourceRenderQueue() {} },
  });
  const p = Object.assign(Object.create(SourceParticles.prototype), { material: new THREE.MeshBasicMaterial(),
    geometry: new THREE.PlaneGeometry(), object: new THREE.Object3D(), group: new THREE.Group(), custom: [], particles: [],
    prepareAllocatedMaterial() {}, source: { config: { InitialModule: { maxNumParticles: 900 } } } });
  setParticleQuality('low');
  assert.deepEqual([p.particleLimit,p.budget.rate,p.budget.prewarm], [48,.15,10]);
  for (const [length,capacity] of [[1,16],[17,32],[18,32],[33,48]]) {
    p.particles.length = length; p.allocate();
    assert.equal(p.mesh.instanceMatrix.count, capacity);
    assert.equal(p.group.children.length, 1);
  }
  setParticleQuality('potato');
  assert.equal(p.particleLimit, 0);
  p.onBirth = () => {};
  assert.equal(p.particleLimit, 900);
  p.releaseMesh(); p.geometry.dispose(); p.material.dispose();
});

test('retained frames expose their own prefix and log slots only span the viewport plus overscan', () => {
  const { NativeFieldBridge } = isolated('duel/NativeFieldBridge');
  const bridge = new NativeFieldBridge({}, {}), frames = [], events = [];
  bridge.previous = { fieldEvents: events }; bridge.lp = [1,2]; bridge.onFrame = f => frames.push(f);
  for (let index = 0; index < 500; index++) { events.push({ index }); bridge.publishFrame(); }
  assert.equal(frames[5].fieldEvents.length, 6);
  assert.equal(frames[499].fieldEvents.at(-1).index, 499);
  frames[5].fieldEvents.pop();
  assert.equal(events.length, 500);
  const source = read('components/SourceDuelLogPanel.vue');
  const code = source.slice(source.indexOf('const visibleItems ='), source.indexOf('async function snapToLatest'));
  const visible = new Function('computed','props','layout','rowScale','scrollTop','viewportHeight', compile(code) + '\nreturn visibleItems;');
  const items = events.map(e => ({ top: e.index * 20, height: 20 }));
  const rows = visible(fn => fn(), { showing: true }, { value: { items } }, { value: 1 }, { value: 6000 }, { value: 400 });
  assert.equal(rows.length, 38);
  assert.equal(rows[0].top, 5820);
});


test('a retiring renderer cannot dispose the replacement probe or its loader', async () => {
  let disposed = 0;
  class Loader {
    workerConfig = { etc2Supported: true };
    setTranscoderPath() {}
    detectSupport() {}
    dispose() { disposed++; }
  }
  const ktx = isolated('resources/Ktx2TextureSupport', {
    'three/examples/jsm/loaders/KTX2Loader.js': { KTX2Loader: Loader },
  });
  const a = {}, b = {};
  const first = ktx.initKtx2Support(a, '/');
  const replacement = ktx.initKtx2Support(b, '/');
  const generation = ktx.ktx2Generation();
  ktx.disposeKtx2Support(a);
  await Promise.all([first, replacement]);
  assert.equal(ktx.ktx2Generation(), generation);
  assert.equal(ktx.hasHardwareKtx2Support(), true);
  ktx.disposeKtx2Support(b);
  assert.equal(disposed, 1);
  assert.equal(ktx.hasHardwareKtx2Support(), false);
});

test('field client starts with the selected version, keeps it after resource errors and retires it on protocol errors', async () => {
  const hot = await import('../src/core/duel/HotUpdateManager.ts');
  const starts = [], failed = [];
  let version = 'A', failure, releases = 0;
  const { BrowserFieldClient } = isolated('duel/browser/BrowserFieldClient', {
    '../../resources/ResourceConfig': { assetURL: String, resourceReceipt() {} },
    '../../resources/ResourceLoader': { resourceFetch: async () => ({ ok: true, json: () => [] }) },
    '../DuelStartSeed': { validDuelSeed: () => true },
    './BrowserDuelClient': { BrowserDuelClient: class {
      async start(payload, worker) {
        starts.push([payload.strategy, worker?.().version]);
        if (failure && worker) throw failure;
        return { session: 'game' };
      }
      dispose() {}
    } },
    './BrowserWorkerFactory': { createHotBrowserWorker: spec => spec },
    '../HotUpdateManager': {
      hotWorkerIncompatible: hot.hotWorkerIncompatible,
      freezeHotUpdate: () => Object.freeze({ workerSpec: { version, baseUrls: ['origin'] },
        pilotCatalog: [{ id: version, aliases: ['alias'] }],
        deckPresets: [{ id: version, deck: version, ydk: version }], release() { releases++; } }),
      markHotWorkerFailed: (...args) => failed.push(args),
    },
  });
  const client = new BrowserFieldClient('local');
  const start = () => client.start(['a','b'], 'pilot', 1, false, 'alias');
  await client.connect();
  version = 'B';
  failure = { code: 'E_RESOURCE' };
  await assert.rejects(start(), failure);
  assert.equal(failed.length, 0);
  failure = { code: 'E_PROTOCOL' };
  await start();
  assert.deepEqual(failed, [['A', ['origin']]]);
  failure = null;
  await client.connect();
  await start();
  assert.deepEqual(starts, [['A','A'],['A','A'],['A',undefined],['B','B']]);
  client.dispose();
  assert.equal(releases, 2);
});
