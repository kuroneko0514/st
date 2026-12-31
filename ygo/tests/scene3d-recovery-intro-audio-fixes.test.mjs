import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { parse, compileScript } from 'vue/compiler-sfc';
import { computed, reactive, ref, watch, nextTick, toRefs } from 'vue';
import * as THREE from 'three';
import * as clock from '../src/core/renderer/SourceFrameClock.ts';
import * as motion from '../src/core/cards/SourceCardMotion.ts';
import * as life from '../src/core/duel/SourceLifePointMotion.ts';

const ts = createRequire(import.meta.url)('typescript');
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const noop = () => {};
const quiet = { info: noop, debug: noop, warn: noop, error: noop };
const compiled = new Map();
function core(name, imports = {}, env = {}) {
  if (!compiled.has(name)) compiled.set(name, ts.transpileModule(read('src/core/' + name + '.ts'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText);
  const module = { exports: {} };
  function require(key) {
    if (key === 'three') return THREE;
    if (key === './SourceFrameClock') return clock;
    if (key === '../resources/ResourceConfig') return { assetURL: p => 'https://example.test/' + p };
    if (key in imports) return imports[key];
    if (key.endsWith('.json')) return JSON.parse(read(key.replace('../../../', '')));
    return {};
  }
  Function('module', 'exports', 'require', 'console', ...Object.keys(env), compiled.get(name))(
    module, module.exports, require, quiet, ...Object.values(env));
  return module.exports;
}
function scene(deps, env, fields = {}) {
  const { DuelScene3D } = core('renderer/DuelScene3D', deps, env);
  return Object.assign(Object.create(DuelScene3D.prototype), {
    timeScale: 1, duelSpeed: 1, playbackSpeed: 1, hostVisible: true, _nativePresentation: true,
  }, fields);
}
const board = parse(read('src/components/DuelBoard3D.vue')).descriptor;
function part(start, end) {
  const text = board.scriptSetup.content;
  const i = text.indexOf(start), j = text.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return text.slice(i, j);
}
function run(code, result, env) {
  return Function('console', ...Object.keys(env), stripTypeScriptTypes(code, { mode: 'transform' })
    + '\nreturn ' + result)(quiet, ...Object.values(env));
}
const duel = { clock: 'duel' };
function browser() {
  const window = Object.assign(new EventTarget(), {
    requestAnimationFrame: () => 1, cancelAnimationFrame: noop, location: { origin: 'https://example.test' },
  });
  window.parent = window;
  const document = Object.assign(new EventTarget(), { hidden: false });
  const localStorage = { getItem: () => null, setItem: noop };
  window.localStorage = localStorage;
  class Audio extends EventTarget {
    paused = true;
    duration = 4;
    currentTime = 0;
    playbackRate = 1;
    defaultPlaybackRate = 1;
    async play() { this.paused = false; }
    pause() { this.paused = true; }
    load() {}
    removeAttribute() {}
  }
  return { window, document, localStorage, Audio, performance: { now: () => 0 } };
}
const bgm = env => core('audio/FieldBgmPlayer', {}, env).fieldBgmPlayer;
const sound = (env, resolve = async path => path) => core('audio/FieldSoundPlayer', {
  '../resources/ResourceLoader': {
    resourceObjectURL: resolve, resourceFetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }),
  },
}, env).fieldSoundPlayer;

test('#02 storage getter, reads and writes can fail during BGM import and use', () => {
  for (const getter of [true, false]) {
    const env = browser();
    const deny = () => { throw new DOMException('blocked', 'SecurityError'); };
    Object.defineProperty(env.window, 'localStorage', {
      get: getter ? deny : () => ({ getItem: deny, setItem: deny }),
    });
    const player = bgm(env);
    player.setVolume(0);
    player.toggleMute();
    player.setBgmSettings({ mode: 'player' });
    player.previewTrack('normal');
    assert.equal(player.getVolume(), 0.5);
    player.dispose();
  }
});

test('#36 preview of active track immediately publishes playing without restarting', async () => {
  const player = bgm(browser());
  player.previewTrack('normal');
  await Promise.resolve();
  player.audio.currentTime = 11;
  const updates = [];
  player.subscribe(() => updates.push(player.getPreviewStatus()));
  player.previewTrack('normal');
  assert.deepEqual(updates, ['playing']);
  assert.equal(player.audio.currentTime, 11);
  player.dispose();
});

function lostScene(restore) {
  const surface = [];
  const resource = { dispose: noop };
  const s = scene({
    '../resources/Ktx2TextureSupport': { initKtx2Support: noop },
    '../resources/ResourceMedia': { restoreResourceTextures: restore },
    './SourceDuelShaderWarmup': { SourceDuelShaderWarmup: class {} },
    './DuelGpuProfile': { DuelGpuProfile: class {} },
  }, {}, {
    contextGeneration: 0, shaderWarmup: resource, cinematicWarmup: resource, gpuProfile: resource,
    graveWarmups: {}, appearanceWarmups: new Set(), initialization: 'ready',
    renderer: { setSize: (...args) => surface.push(['renderer', ...args]), info: {}, getContext: noop, setTransparentSort: noop },
    container: { clientWidth: 800, clientHeight: 600 },
    cameraManager: { updateAspect: (...args) => surface.push(['camera', ...args]) },
    cardModels: { hand: { setViewport: h => surface.push(['hand', h]) } },
    applyPixelRatioBounds: noop, invalidateFieldCaptures: noop, prepareSourceShaders: noop, prepareSceneShaders: noop,
  });
  s.pauseContext({ preventDefault: noop });
  return { s, surface };
}

test('#03 failed texture restore aborts waiters, reports once and leaves damaged renderer stopped', async () => {
  const failure = Error('texture');
  const { s, surface } = lostScene(async () => { throw failure; });
  const reports = [];
  s.onRecoveryError = e => reports.push(e);
  const waiter = assert.rejects(s.withContext(() => assert.fail('damaged GL')), /texture/);
  await s.restoreContext();
  await waiter;
  assert.equal(s.contextBarrier, undefined);
  assert.equal(s.recovering, false);
  assert.equal(s.contextLost, true);
  assert.deepEqual(reports, [failure]);
  assert.deepEqual(surface, []);
  await assert.rejects(s.withContext(noop), /texture/);
  assert.match(board.scriptSetup.content, /created\.onRecoveryError = [\s\S]*?sceneError\.value/);
  assert.match(board.template.content, /@click="retrySceneInitialization\(\)"/);
});

test('#03 shader restore failure also rejects queued context work', async () => {
  const { s } = lostScene(noop);
  s.prepareSceneShaders = async () => { throw Error('shader'); };
  const waiter = assert.rejects(s.withContext(() => assert.fail('damaged GL')), /shader/);
  await s.restoreContext();
  await waiter;
  assert.equal(s.recovering, false);
  assert.equal(s.contextLost, true);
});

test('#03 retry rebuilds once, resyncs the current seat snapshot and restores zones', async () => {
  const calls = [], sceneError = ref('lost'), nativeState = { session: 'active' };
  const retry = run(part('async function retrySceneInitialization', 'function onResourcesRetried'), 'retrySceneInitialization', {
    mounted: true, sceneError, retryingScene: ref(false), nativeState, tossViewer: ref(1),
    nativeMode: ref(true), presentationPaused: ref(false), scene3D: {}, nativeBridge: {},
    nativeInteraction: { response: 'pick' }, setNativeInteraction: state => calls.push(state.response),
    retryMediaResources: noop, disposeScene: () => calls.push('dispose'), selectableZones: ['far_spell_2'],
    initializeScene() { sceneError.value = ''; calls.push('init'); }, setNativePlaces: z => calls.push(z),
    presentNativeState: (state, seat, resync) => calls.push([state, seat, resync]),
  });
  await Promise.all([retry(), retry()]);
  assert.deepEqual(calls, ['dispose', 'init', [nativeState, 1, true], ['far_spell_2'], 'pick']);
});

test('#14 resize during loss commits the latest surface, camera and hand together', async () => {
  const { s, surface } = lostScene(noop);
  s.container.clientWidth = 450;
  s.container.clientHeight = 880;
  await s.restoreContext();
  assert.equal(s.contextLost, false);
  assert.equal(s.recovering, false);
  assert.deepEqual(surface, [['renderer', 450, 880], ['camera', 450, 880], ['hand', 880]]);
});

test('#05 failed intro restores phase, releases waits, exposes recovery and ignores stale failure', async () => {
  compileScript(board, { id: 'track-d', inlineTemplate: true });
  const gate = Promise.withResolvers();
  const phaseButton = { visible: true }, introActive = ref(false), sceneError = ref('');
  let flushed = 0;
  const env = {
    scene3D: { ready: Promise.resolve(), phaseButton, resetHandInteraction: noop, messages: { setPaused: noop, cancel: noop },
      cinematics: { clear: noop, seedState: noop }, duelEffects: { clear: noop, seedCards: noop }, chainSpots: { clear: noop },
      confirmations: { rebuild: noop, seedCards: noop }, peripherals: { endGuide: noop } },
    nativeBridge: {}, nativeMode: ref(true), tossViewer: ref(0), tossEnabled: ref({}), nativeState: null,
    introActive, sceneError, resumePlayback: noop, setDuelAccelerating: noop, fieldBgmPlayer: { stopBgm: noop },
    playablePrompt: '', closeConfirmation: noop, flushPresentationWaits: () => flushed++,
    nativeFaces: { catalog: () => gate.promise },
  };
  const present = run('let presentEpoch = 0;\n' + part('async function presentNativeState', 'function applyNativeSelection'),
    'presentNativeState', env);
  const stale = present({ session: 'a', cards: [] }, 0, false, noop);
  await Promise.resolve();
  assert.equal(introActive.value, true);
  const current = present({ session: 'b', cards: [] }, 1, false, noop);
  await Promise.resolve();
  assert.equal(phaseButton.visible, false);
  gate.reject(Error('catalog unavailable'));
  await Promise.all([stale, current]);
  assert.equal(flushed, 3);
  assert.equal(introActive.value, false);
  assert.equal(phaseButton.visible, true);
  assert.match(sceneError.value, /重建/);
});

test('#15 required OBJ rejects replacement, debris is optional and material fallback is retried', async () => {
  let attempts = 0;
  const { FieldModelLoader } = core('renderer/FieldModelLoader', {
    '../resources/ResourceLoader': { resourceFetch: async url => {
      if (url.endsWith('.json') && ++attempts === 2) return { ok: true, json: async () => ({ recovered: {} }) };
      return { ok: false, status: 503 };
    } },
    './SourceNativeFieldMaterial': { nativeFieldBinding: noop },
  });
  const loader = Object.assign(Object.create(FieldModelLoader.prototype), {
    rulesCache: new Map(), modelCache: new Map(), modelLoading: new Map(),
  });
  loader.loadNearHalf = () => loader.loadModelMesh('floor', 'path');
  const previous = new THREE.Group();
  const s = scene({}, {}, { nearThemeRequest: 0, nearFieldGroup: previous, fieldModelLoader: loader });
  const result = await s.setNearFieldTheme('Mat_002');
  assert.equal(result.status, 'failed');
  assert.match(result.error.message, /floor.obj/);
  assert.equal(s.nearFieldGroup, previous);
  assert.equal((await loader.loadModelMesh('debris', 'path', true)).children.length, 0);
  await loader.getMaterialRules('Mat_002');
  assert.equal(loader.rulesCache.size, 0);
  assert.deepEqual(await loader.getMaterialRules('Mat_002'), { recovered: {} });
  assert.equal(loader.rulesCache.size, 1);
});

test('#16 disabling and re-enabling Cutin during compile cannot repopulate the new generation', async () => {
  const { SourceDuelCinematics } = core('renderer/SourceDuelCinematics');
  const started = Promise.withResolvers(), gate = Promise.withResolvers();
  let disposed = 0;
  const c = Object.assign(Object.create(SourceDuelCinematics.prototype), {
    cutinGeneration: 0, cutinEnabled: true, warmCutins: new Map(), cutinTemplates: new Map(),
    cutinRenderReady: new Map(), spines: [], budgetVictims: new Set(), reusable: new Set(),
    cutins: { originalCode: n => n, prepare: noop, renderTextures: () => [], evictAll: noop,
      create: () => ({ dispose: () => disposed++ }) },
    prepareCutinRender() { started.resolve(); return gate.promise; },
  });
  const warm = c.prepareCutin({ code: 5 });
  await started.promise;
  c.setPresentationOptions({ cutinEnabled: false });
  c.setPresentationOptions({ cutinEnabled: true });
  gate.resolve();
  await assert.rejects(warm, { name: 'AbortError' });
  assert.equal(disposed, 1);
  for (const map of [c.cutinTemplates, c.warmCutins, c.cutinRenderReady]) assert.equal(map.size, 0);
});

test('#35 pointer drag follows the viewer, captures only their long hand and cancels safely', () => {
  const { SourceHandLayout } = core('cards/SourceHandLayout', { './SourceCardMotion': motion });
  const env = browser(), layout = new SourceHandLayout();
  const cards = [0, 1].flatMap(controller => Array.from({ length: 11 }, (_, sequence) => ({
    id: controller + ':' + sequence, location: 2, controller, sequence,
  })));
  layout.setCards(cards, 30);
  let captured, picked = cards[0];
  const el = Object.assign(new EventTarget(), {
    style: {}, getBoundingClientRect: () => ({ top: 0, left: 0, width: 900, height: 550 }),
    setPointerCapture: id => captured = id, hasPointerCapture: id => id === captured,
    releasePointerCapture: () => captured = undefined,
  });
  const hand = { layout, hover: noop, reveal: noop };
  for (const name of ['begin', 'move', 'end', 'cancel']) hand[name] = layout[name].bind(layout);
  const s = scene({}, env, {
    container: el, cardModels: { hand, pick: () => picked }, cinematics: { tossViewer: 1, skipSummon: () => false },
    mouse: {}, raycaster: { setFromCamera: noop }, confirmations: { select: noop }, fieldPickTargets: [],
    phaseButton: { pointer: noop, hit: noop }, interactions: { hover: noop }, pickZoneAtPointer: noop,
    graveZoneAtPointer: noop, zoneAddress: noop, updateGravePointer: noop,
  });
  s.setupEvents();
  const send = (type, x, pointerId = 7) => el.dispatchEvent(Object.assign(new Event(type), {
    pointerType: 'touch', pointerId, isPrimary: true, clientX: x, clientY: 50, button: 0,
  }));
  send('pointerdown', 10);
  assert.equal(layout.pressing, false);
  picked = cards[11];
  const before = layout.position(picked).x;
  send('pointerdown', 10);
  assert.equal(captured, 7);
  send('pointermove', 20, 9);
  assert.equal(layout.inspect().offset, 0);
  send('pointermove', 110);
  send('pointerup', 110);
  assert.equal(layout.position(picked).x, before + 3.8);
  assert.equal(layout.position(cards[0]).x, -20);
  assert.equal(layout.consumeClick(), true);
  for (const event of ['pointercancel', 'lostpointercapture', 'blur']) {
    send('pointerdown', 10);
    send('pointermove', 180);
    if (event === 'blur') env.window.dispatchEvent(new Event(event));
    else send(event, 180);
    assert.equal(layout.pressing, false);
    assert.equal(captured, undefined);
    assert.equal(layout.inspect().offset, 100);
  }
  s.eventCleanup();
  send('pointerdown', 10);
  assert.equal(layout.pressing, false);
});

test('#17 paused RAF freezes all duel consumers while native message pause alone allows them to advance', () => {
  let frame, dt, bg, paused;
  const steps = {};
  const deps = { '../audio/FieldSoundPlayer': { fieldSoundPlayer: {
    advanceDuelClock: d => dt = d, setPresentationPaused: p => paused = p,
  } } };
  const s = scene(deps, { requestAnimationFrame: fn => { frame = fn; }, performance: { now: () => 0 } }, {
    pendingResize: null, pendingPixelRatio: null, zoneMaterials: [], updateDynamicMaterials: noop,
    frameProfile: { begin: noop, phase: noop, end: noop, capture: {} },
    gpuProfile: { begin: noop, measure: noop }, programProfile: { begin: noop, measure: noop },
    renderer: { info: { reset: noop } }, graveSlots: { current: noop }, graveInputs: noop,
    messages: { isPaused: true, advance: (d, fn) => fn(d) }, prepareSourceShaders: noop, updateDynamicResolution: noop,
    peripherals: { update: (d, u, c, background) => bg = background }, interactions: { update: noop },
  });
  for (const name of ['cameraManager', 'cardModels', 'duelEffects', 'chainSpots', 'cinematics', 'confirmations', 'phaseButton'])
    s[name] = { update: value => steps[name] = value, updateScene: noop, isReady: true };
  s.startLoop();
  s.setPlaybackPaused(true);
  frame(30);
  assert.equal(paused, true);
  assert.equal(dt, 0);
  assert.equal(bg, 0.03);
  assert.equal(Object.keys(steps).length, 7);
  assert.ok(Object.values(steps).every(v => v === 0));
  s.setPlaybackPaused(false);
  frame(60);
  assert.equal(dt, 0.03);
  assert.ok(Object.values(steps).every(v => v === 0.03));
});

function webAudio() {
  const env = browser(), sources = [];
  class AudioContext {
    state = 'running';
    currentTime = 1;
    createGain() { return { gain: {}, connect: noop, disconnect: noop }; }
    createBufferSource() {
      const node = { playbackRate: {}, connect: noop, start: (when, offset = 0) => node.offset = offset };
      sources.push(node);
      return node;
    }
    async suspend() { this.state = 'suspended'; }
    async resume() { this.state = 'running'; }
    async decodeAudioData() { return { duration: 5 }; }
  }
  env.window.AudioContext = AudioContext;
  return { env, sources, player: sound(env) };
}

test('#17 #18 bullet time changes live WebAudio and integrates decode offsets, UI survives pause', async () => {
  const { sources, player } = webAudio();
  const s = scene({ '../audio/FieldSoundPlayer': { fieldSoundPlayer: player } });
  let scale;
  s.onPresentationRate = n => scale = n;
  s.setDuelSpeed(3);
  player.advanceDuelClock(0);
  await player.playSound('SE_DUEL_START', 1, undefined, duel);
  await player.playSound('SE_MENU_DECIDE');
  s.triggerBulletTime(0.1, 1000);
  assert.equal(scale, 0.1);
  assert.equal(sources[0].playbackRate.value, 3 * scale);
  const cold = player.playSound('SE_COST_DAMAGE', 1, undefined, duel);
  player.advanceDuelClock(0.06);
  await cold;
  assert.equal(sources[2].offset, 0.06);
  s.setPlaybackPaused(true);
  assert.equal(player.duelGain.gain.value, 0);
  assert.deepEqual(sources.map(n => n.playbackRate.value), [0, 1, 0]);
  s.setPlaybackPaused(false);
  assert.equal(player.duelGain.gain.value, 1);
  s.updateBulletTime(1);
  assert.equal(scale, 1);
  assert.deepEqual(sources.map(n => n.playbackRate.value), [3, 1, 3]);
});

test('#19 host visibility and document visibility compose without overriding mute or duel pause', async () => {
  const { env, player, sources } = webAudio();
  const music = bgm(env);
  music.previewTrack('normal');
  await player.playSound('SE_DUEL_START', 1, undefined, duel);
  await player.playSound('SE_MENU_DECIDE', 1, undefined, { clock: 'background' });
  const s = scene({
    '../audio/FieldBgmPlayer': { fieldBgmPlayer: music }, '../audio/FieldSoundPlayer': { fieldSoundPlayer: player },
  });
  s.setPlaybackPaused(true);
  s.setHostVisible(false);
  assert.equal(music.audio.paused, true);
  assert.equal(player.audioCtx.state, 'suspended');
  env.document.hidden = true;
  s.setHostVisible(true);
  assert.equal(player.audioCtx.state, 'suspended');
  assert.equal(music.audio.paused, true);
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(music.audio.paused, false);
  assert.equal(player.audioCtx.state, 'running');
  assert.deepEqual(sources.map(n => n.playbackRate.value), [0, 1]);
  music.toggleMute();
  s.setHostVisible(false);
  s.setHostVisible(true);
  assert.equal(music.audio.paused, true);
  music.dispose();
});

test('#20 live HTML volume, mute, extended rates, RangeError fallback and independent pauses', async () => {
  const env = browser(), player = sound(env);
  player.setPlaybackSpeed(5);
  await player.playSound('SE_DUEL_START', 0.5, undefined, duel);
  await player.playSound('SE_MENU_DECIDE', 0.25);
  const [a, b] = player.activeFallbacks.keys();
  assert.equal(a.playbackRate, 5);
  assert.equal(b.playbackRate, 1);
  player.setVolume(0.8);
  assert.deepEqual([a.volume, b.volume], [0.4, 0.2]);
  player.toggleMute();
  assert.ok(a.muted && b.muted);
  player.toggleMute();
  assert.ok(!a.muted && !b.muted);
  const attempts = [];
  Object.defineProperty(a, 'playbackRate', { set(rate) {
    attempts.push(rate);
    if (rate > 4) throw new RangeError();
  } });
  player.setPlaybackSpeed(5);
  assert.deepEqual(attempts, [5, 4]);
  player.setPresentationPaused(true);
  assert.ok(a.paused && !b.paused);
  player.setHostVisible(false);
  assert.ok(a.paused && b.paused);
  player.setHostVisible(true);
  assert.ok(a.paused && !b.paused);
  player.setPresentationPaused(false);
  assert.ok(!a.paused);
  player.resetSESource();
  assert.equal(player.activeFallbacks.size, 0);
});

test('#20 delayed HTML metadata seeks viable clips and discards expired ones', async () => {
  for (const duration of [1, 3]) {
    const env = browser();
    env.Audio = class extends env.Audio { duration = NaN; };
    const player = sound(env, async path => { player.advanceDuelClock(1); return path; });
    player.advanceDuelClock(0);
    await player.playSound('SE_DUEL_START', 1, undefined, duel);
    const [audio] = player.activeFallbacks.keys();
    player.advanceDuelClock(0.25);
    audio.duration = duration;
    audio.onloadedmetadata();
    if (duration === 1) {
      assert.ok(audio.paused);
      assert.equal(player.activeFallbacks.size, 0);
    } else assert.equal(audio.currentTime, 1.25);
    assert.equal(audio.onloadedmetadata, null);
  }
});

test('#37 mate tap cooldown, random idle and trails use background time while battle VFX use duel time', () => {
  const { SourceDuelPeripherals, PeripheralView } = core('renderer/SourceDuelPeripherals');
  const calls = [];
  const view = Object.assign(Object.create(PeripheralView.prototype), {
    defaults: [], runtimes: [], library: { sceneInputs: noop }, view: { update: noop },
    skin: noop, trails: [{ update: delta => calls.push(['trail', delta]) }],
  });
  const p = Object.assign(Object.create(SourceDuelPeripherals.prototype), {
    animationFrame: 0, animationThrottle: 1, guideBusy: [0, 0], guideShowing: [], guideLasted: [],
    inputs: noop, guides: [], premium: [], matesEnabled: true, mates: [view], stands: [], forms: [],
    clock: 0, mateTapTime: [0, 0], randomDelay: [1, 10], mateAction: (side, event) => calls.push([side, event]),
    effects: [{ life: 10, view: { update: d => calls.push(['effect', d]) } }],
  });
  const ray = { intersectObjects: () => [{ object: { userData: { mateSide: 0 } } }] };
  p.update(2.5, 0.5, {}, 0.5);
  p.tap(ray);
  assert.deepEqual(calls, [['trail', 0.5], ['effect', 2.5]]);
  p.update(0, 0.5, {}, 0.5);
  p.tap(ray);
  assert.deepEqual(calls.slice(2), [[0, 'Random'], ['trail', 0.5], ['effect', 0], [0, 'Tap']]);
});

test('#17 #18 #38 LP inherits the board clock, queues unread popups and retargets from the visible count', async () => {
  const src = parse(read('src/components/SourceLifePoints.vue')).descriptor.scriptSetup.content;
  const input = reactive({ session: 'x', player: 1, side: 0, value: 8000, speed: 3, unit: 1, change: undefined });
  const presentation = reactive({ presentationPaused: false, timeScale: 1 });
  const jobs = [], sounds = [];
  const lp = run(src.slice(src.indexOf('const input =')), '{ display, clear }', {
    ...life, watch, computed, reactive, ref, toRefs, onBeforeUnmount: noop, defineProps: () => input,
    inject(key) { assert.equal(key, 'duelPresentation'); return presentation; },
    fieldSoundPlayer: { playSound: name => sounds.push(name) },
    gsap: { to(target, cfg) {
      const job = { target, ...cfg, kill() { this.killed = true; }, timeScale(rate) { this.rate = rate; } };
      jobs.push(job);
      return job;
    } },
  });
  const change = async (id, to) => {
    input.change = { id, player: 1, from: input.value, to, delta: to - input.value };
    input.value = to;
    await nextTick();
  };
  await change(1, 7000);
  input.paused = true;
  await nextTick();
  assert.equal(jobs[0].rate, 3);
  presentation.presentationPaused = true;
  await nextTick();
  assert.equal(jobs[0].rate, 0);
  presentation.timeScale = 0.1;
  presentation.presentationPaused = false;
  await nextTick();
  assert.equal(jobs[0].rate, 3 * 0.1);
  await change(2, 6000);
  assert.equal(jobs.length, 1);
  jobs[0].target.time = 2;
  jobs[0].onUpdate();
  jobs[0].onComplete();
  assert.equal(jobs.length, 2);
  jobs[1].target.time = 1.6;
  jobs[1].onUpdate();
  const visible = lp.display.value;
  assert.ok(visible > 6000 && visible < 7000);
  await change(3, 7500);
  assert.equal(jobs[1].killed, true);
  assert.equal(jobs[2].target.countFrom, visible);
  assert.equal(jobs[2].target.from, 6000);
  assert.equal(lp.display.value, visible);
  assert.deepEqual(sounds, ['SE_LP_COUNT_PLAYER', 'SE_LP_COUNT_PLAYER']);
  lp.clear();
});

test('#43 camera shortcut ignores repeats, composition and already handled keys', () => {
  let toggles = 0;
  const key = run(part('function handleKeyDown', 'function mountScene'), 'handleKeyDown', {
    props: { active: true }, nativeMode: ref(true), toggleCameraView: () => toggles++,
  });
  const space = { code: 'Space', preventDefault: noop };
  for (const flag of ['repeat', 'isComposing', 'defaultPrevented']) key({ ...space, [flag]: true });
  assert.equal(toggles, 0);
  key(space);
  assert.equal(toggles, 1);
});
