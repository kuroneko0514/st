import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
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
function isolated(path, imports = {}, globals = {}) {
  const exports = {};
  new Function('require', 'exports', ...Object.keys(globals), compile(read('core/' + path + '.ts')))(
    name => name === 'three' ? THREE : imports[name] ?? {}, exports, ...Object.values(globals));
  return exports;
}
function controls(names, deps) {
  const file = ts.createSourceFile('controls.ts', read('components/NativeDuelControls.vue')
    .split('<script setup lang="ts">')[1].split('</script>')[0], ts.ScriptTarget.Latest);
  const methods = file.statements.filter(s => ts.isFunctionDeclaration(s) && names.includes(s.name.text));
  assert.equal(methods.length, names.length);
  return new Function(...Object.keys(deps), compile(methods.map(s => s.getText(file)).join('\n')) +
    '\nreturn {' + names.join(',') + '};')(...Object.values(deps));
}

test('playback distinguishes completion, cancelled waits and failed packets, with legacy rejection', async () => {
  const { NativeDuelPlayback } = isolated('duel/NativeDuelPlayback');
  const gate = Promise.withResolvers();
  const p = new NativeDuelPlayback({}, () => gate.promise);
  const next = { fieldEvents: [{ index: 0, opcode: 40, raw: '28' }] };
  assert.equal((await p.start({}, {}, 0, [])).status, 'completed');
  const old = p.start({}, next, 0, []);
  p.cancel();
  assert.equal((await old).status, 'cancelled');
  gate.resolve();
  await Promise.resolve();
  assert.equal(p.result.status, 'cancelled');
  next.fieldEvents[0].raw = '29';
  assert.equal((await p.startResult({}, next, 0, [])).status, 'failed');
  await assert.rejects(p.start({}, next, 0, []), /opcode mismatch/);
  const invalid = await p.startResult({}, { fieldEvents: {} }, 0, []);
  assert.equal(invalid.status, 'failed');
  assert.equal(p.playing, false);
});

test('cancelled/failed presentations keep the authoritative frame and cannot submit an automatic response', async () => {
  for (const status of ['cancelled', 'failed', 'throw', 'completed']) {
    const events = [], interrupted = {}, state = { value: { session: 'old', prompt: { id: 1 } } };
    const next = { session: 'new', prompt: { id: 2 } };
    const ref = () => ({ value: null });
    const { apply } = controls(['apply', 'applyFrame'], {
      state, interrupted, disposed: false, notice: ref(), error: ref(), viewPlayer: { value: 0 }, view: ref(),
      preview: ref(), inspected: ref(), aim: ref(), selected: ref(), counters: ref(), sourceList: ref(),
      fieldCandidate: ref(), manualSetupEdited: ref(), sourcePromptState: x => x,
      selectionLifecycle: { attach: x => x, frame: x => x }, sourceAutomaticSelection: () => ({}),
      props: { async present(next, viewer, resync, onFrame) {
        onFrame({ session: 'preview' });
        if (status === 'throw') throw Error('prepare');
        return { status };
      } },
      emit: type => events.push(type), respond: async prompt => {
        events.push(prompt.id); return { session: 'new', winner: { player: 0 } };
      },
    });
    await apply(next);
    if (status === 'completed') {
      assert.deepEqual(events, ['state', 2, 'state']);
      assert.equal(interrupted.value, null);
    } else {
      assert.deepEqual(events, []);
      assert.equal(interrupted.value, next);
      assert.equal(state.value.session, 'old');
      assert.equal(state.value.prompt, null);
    }
  }
});

test('launch token checked after Worker startup, stale session alone discarded, resource failure invalidates old UI', async () => {
  for (const failure of [false, true]) {
    const started = Promise.withResolvers(), gate = Promise.withResolvers(), log = [];
    let live = true;
    const client = { sessionInvalidated: failure, start(...args) {
      assert.equal(args.at(-1).blindBox, true);
      started.resolve(); return gate.promise;
    }, discardSession(id) { log.push(id); } };
    const { startSession } = controls(['startSession'], {
      capabilities: { value: {} }, props: {}, duelStartSeed: () => 1, seed: {}, directiveInput: {},
      deckNames: { value: [] }, CUSTOM_DUEL_DECK: 'custom', startingDuel: {}, client,
      prepareStart: async () => ({ commit: () => log.push('commit'), rollback: () => log.push('release') }),
      currentLaunch: () => live, disposed: false, pendingAutoStart: {}, pendingLaunchDirective: {}, setup: {},
      invalidateSession: () => log.push('invalid'),
    });
    const job = startSession([], 'pilot', 'auto', { blindBox: true }, null, {});
    await started.promise;
    if (failure) {
      gate.reject(Error('assets'));
      await assert.rejects(job, /assets/);
      assert.deepEqual(log, ['invalid', 'release']);
    } else {
      live = false;
      gate.resolve({ session: 'stale' });
      await job;
      assert.deepEqual(log, ['stale', 'release']);
    }
  }
});

test('a thrown frame faults once and stops scheduling, suspend/resume are idempotent', t => {
  const frames = new Map();
  let id = 0, errors = 0;
  const { DuelScene3D } = isolated('renderer/DuelScene3D', {}, {
    requestAnimationFrame: fn => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: id => frames.delete(id),
  });
  const scene = Object.assign(Object.create(DuelScene3D.prototype), {
    hostVisible: true, animationFrameId: null, renderer: { getRenderTarget: () => null },
    cinematics: { releaseIdleStageTargets() {} }, pendingResize: null, pendingPixelRatio: null,
    contextGeneration: 0, onRecoveryError: () => errors++, frameProfile: { begin() { throw Error('GPU'); } },
  });
  t.mock.method(console, 'error', () => {});
  scene.startLoop();
  scene.suspend();
  assert.equal(frames.size, 0);
  scene.resume(); scene.resume();
  assert.equal(frames.size, 1);
  const frame = frames.get(id); frames.clear();
  frame(20); frame(40); scene.resume();
  assert.equal(scene.faulted, true);
  assert.equal(errors, 1);
  assert.equal(frames.size, 0);
});

test('effective profiles retain URL guards and monotone offscreen relief across toggle changes', async () => {
  const prefs = await import('../src/core/duel/DuelPreferences.ts');
  const saved = prefs.devicePerformanceSettings('performance', false);
  assert.equal(saved.antialias, false);
  assert.equal(prefs.devicePerformanceSettings('balanced', true).antialias, false);
  assert.equal(prefs.devicePerformanceSettings('balanced', false).antialias, true);
  assert.equal(prefs.resolveEffectivePerformanceSettings(saved, new URLSearchParams()).cardScale, 0.5);
  const search = '?cardTexRes=half&ktx2=0&mates=0&cutin=0&drs=0&maxFps=30';
  const effective = prefs.resolveEffectivePerformanceSettings(prefs.devicePerformanceSettings('high'), new URLSearchParams(search));
  assert.deepEqual([effective.cardScale, effective.preferKtx2, effective.matesEnabled, effective.cutinEnabled,
    effective.drs, effective.maxFps], [0.5, false, false, false, false, 30]);
  const calls = [];
  const { DuelScene3D } = isolated('renderer/DuelScene3D', {
    '../duel/DuelPreferences': prefs, '../resources/ResourceMedia': { setTextureResolutionScale() {} },
    '../duel/NativeCardFaces': { nativeCardFaces: { getResolutionScale: () => 0.5 } },
    '../resources/Ktx2TextureSupport': { setPreferKtx2: x => calls.push(x) },
  }, { window: { location: { search: '?mates=0&ktx2=0' } } });
  const scene = Object.assign(Object.create(DuelScene3D.prototype), {
    renderQuality: 'performance', autoReliefLevel: 1, maxFps: 30, renderScale: saved.renderScale, drsEnabled: true,
    cinematics: { setPresentationOptions() {} }, peripherals: { setMatesEnabled: x => calls.push(x) },
  });
  scene.constrainOffscreenPasses();
  scene.applyPerformanceSettings({ ...saved, matesEnabled: true });
  assert.deepEqual([scene.depthScale, scene.offscreenPassInterval, scene.autoReliefLevel], [0.25, 12, 1]);
  assert.deepEqual(calls, [false, false]);
});

test('unknown saves are fenced until a persisted marker appears, explicit failures allow retry', async () => {
  const { createNativeTavernChatHost, sendDuelBattleReport } = isolated('duel/DuelBattleReportChat', {
    './TavernChatBridge': { nativeChatTargetKey: ctx => ctx.chatId, unpersistedNativeEntries: new WeakSet() },
    './DuelBattleReport': { battleReportMessage: report => report.text },
  });
  let attempts = 0;
  const ctx = { chatId: 'A', chat: [], addOneMessage() {}, async saveChat() {
    if (++attempts === 1) throw Error('timeout');
    if (attempts === 2) throw Object.assign(Error('before dispatch'), { persisted: false });
  } };
  const host = createNativeTavernChatHost(() => ctx);
  const send = session => sendDuelBattleReport({ session, text: 'draft' }, '', host.target(), host);
  await assert.rejects(send('1'), { status: 'unknown' });
  await assert.rejects(send('1'), { status: 'unknown' });
  assert.equal(attempts, 1);
  assert.equal(ctx.chat.length, 0);
  ctx.chat.push({ extra: { mdpro3_battle_report: { session: '1' } } });
  assert.equal(await send('1'), 'already-sent');
  await assert.rejects(send('2'), /before dispatch/);
  assert.equal(await send('2'), 'sent');
});

test('disk trim respects overlapping leases and idempotent candidate rollback', async () => {
  const io = await import('../src/core/resources/ResourceIO.ts');
  const rows = new Set(['old', 'both', 'candidate'].map(k => 'https://mdpro3.invalid/sha256/' + k));
  const cache = { keys: async () => [...rows], delete: async k => rows.delete(k),
    match: async () => new Response('', { headers: { 'x-mdpro3-bytes': '1' } }) };
  const release = io.setActiveResourceHashes(['old', 'both']);
  const rollback = io.setActiveResourceHashes(['candidate', 'both']);
  rollback(); rollback();
  await io.trimResourceCache(0, 0, cache);
  assert.equal(rows.size, 2);
  release();
  await io.trimResourceCache(0, 0, cache);
  assert.equal(rows.size, 0);
});

test('field faces scale independently of verified details, and face-down models defer generation', async () => {
  const document = { createElement: () => ({
    getContext: () => ({ translate() {}, scale() {}, drawImage() {} }),
    toDataURL() { return this.width + 'x' + this.height; },
  }) };
  const { nativeCardFaces: faces } = isolated('duel/NativeCardFaces', {
    '../resources/ResourceConfig': { assetURL: path => path },
  }, { document });
  faces.render = async () => { const canvas = {}; faces.completePrints.add(canvas); return canvas; };
  faces.setResolutionScale(0.5);
  const card = { code: 42, location: 4, position: 8, controller: 0 };
  const [field, detail] = await Promise.all([faces.getFieldFace(card), faces.get(card)]);
  assert.deepEqual([field, detail], ['362x527', '724x1054']);
  assert.equal(faces.isCompleteTexture(field, 42), false);
  assert.equal(faces.isCompleteTexture(detail, 42), true);
  const { showsCardFront } = await import('../src/core/cards/DuelCardRuntime.ts');
  const { CardModelRuntime } = isolated('cards/CardModelRuntime');
  assert.equal(showsCardFront(card), false);
  assert.equal(showsCardFront({ ...card, location: 2 }), true);
  assert.equal(showsCardFront({ ...card, location: 2, controller: 1 }), false);
  assert.equal(showsCardFront({ ...card, location: 2, controller: 1 }, 1), true);
  assert.equal(showsCardFront({ ...card, position: 1 }), true);
  const texture = new THREE.Texture();
  const model = Object.assign(Object.create(CardModelRuntime.prototype), { ownedTextures: new Map([['c', texture]]) });
  model.setQuality('performance');
  assert.equal(texture.anisotropy, 8);
  const version = texture.version;
  model.setQuality('performance');
  assert.equal(texture.version, version);
});

test('disabled shadow placeholder survives scaling and gets initialized once per context', async () => {
  const { GraveShadows } = await import('../src/core/renderer/GraveShadows.ts');
  const shadows = new GraveShadows();
  shadows.setEnabled(false);
  const placeholder = shadows.inputs.texture;
  shadows.setResolutionScale(0.5);
  assert.equal(shadows.target.width, 1);
  assert.equal(shadows.inputs.texture, placeholder);
  let clears = 0;
  const renderer = { getRenderTarget() {}, getActiveCubeFace() {}, getActiveMipmapLevel() {},
    getScissorTest() {}, setScissorTest() {}, setRenderTarget() {}, clear() { clears++; } };
  shadows.ensureInitialized(renderer); shadows.ensureInitialized(renderer);
  shadows.resetInitialization(); shadows.ensureInitialized(renderer);
  assert.equal(clears, 2);
  shadows.setEnabled(true);
  assert.equal(shadows.target.width, 1024);
  shadows.dispose();
});

test('warmup really uploads shared eager textures once and defers overlays', async () => {
  const { SourceDuelShaderWarmup } = await import('../src/core/renderer/SourceDuelShaderWarmup.ts');
  const warm = new SourceDuelShaderWarmup(), uploaded = [];
  const lib = texture => ({ textures: new Map([['key', texture]]), document: { prefabs: {} } });
  const a = new THREE.Texture(), b = new THREE.Texture();
  await warm.prepare({ getRenderTarget() {}, setRenderTarget() {}, async compileAsync() {}, info: {},
    initTexture(t) { uploaded.push(t); } }, new THREE.PerspectiveCamera(), new THREE.Scene(),
    [lib(a), lib(a)], () => ({}), [lib(b)], undefined, [], { deferOverlayTextures: true });
  assert.equal(warm.inspect().fault, '');
  assert.equal(uploaded.filter(t => t === a).length, 1);
  assert.equal(uploaded.includes(b), false);
  warm.dispose();
});

test('stage depth uses visible readers only, exact texels and short idle retirement', async () => {
  const inputs = await import('../src/core/renderer/GraveSceneInputs.ts');
  const { SourceDuelCinematics } = isolated('renderer/SourceDuelCinematics', { './GraveSceneInputs': inputs });
  const overlay = { render() {} };
  const stage = { scene: new THREE.Scene(), root: new THREE.Group(), camera: new THREE.PerspectiveCamera() };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  stage.root.add(mesh);
  const fx = Object.assign(Object.create(SourceDuelCinematics.prototype), {
    framebuffer: new THREE.Vector2(), viewport: new THREE.Vector2(), entries: [], spines: [],
    stages: new Map([['demo', stage]]), blueEyesFinal: overlay, specialFinal: overlay, phaseBanner: overlay, attack: overlay,
    inputs(stage) { this.stageDepth(stage); },
  });
  let passes = 0;
  const renderer = { getSize: v => v.set(800, 600), getDrawingBufferSize: v => v.set(800, 600),
    getRenderTarget: () => null, setRenderTarget() {}, clearDepth() {}, clear() { passes++; }, render() {} };
  fx.setQuality('performance'); fx.render(renderer);
  assert.equal(passes, 0);
  mesh.material.userData.requiresSceneDepth = true;
  fx.render(renderer);
  assert.equal(passes, 1);
  assert.deepEqual([stage.depth.width, stage.depth.height], [200, 150]);
  fx.setQuality('balanced'); fx.render(renderer);
  assert.equal(stage.depth.depthTexture.image.width, 400);
  stage.root.clear();
  stage.lastUsed -= 30_001;
  fx.render(renderer);
  assert.equal(stage.depth, undefined);
  mesh.geometry.dispose(); mesh.material.dispose();
});

test('decorative particles have a budget, controllers retain ticks and only the last prewarm step renders', () => {
  const { SourceParticles, setParticleQuality } = isolated('renderer/SourceParticles');
  const steps = [];
  const p = Object.assign(Object.create(SourceParticles.prototype), {
    material: { userData: {} }, source: { config: { InitialModule: { maxNumParticles: 900 },
      prewarm: true, looping: true, lengthInSec: 4, simulationSpeed: 1 } },
    updateStep(delta, camera, render) { steps.push(render); },
  });
  setParticleQuality('performance');
  assert.deepEqual([p.particleLimit, p.budget.rate, p.budget.burst], [96, 0.4, 0.5]);
  p.prewarm({});
  assert.equal(steps.length, 30);
  assert.equal(steps.filter(Boolean).length, 1);
  assert.ok(steps.at(-1));
  p.birthListener = () => {};
  assert.deepEqual([p.particleLimit, p.budget.rate], [900, 1]);
  steps.length = 0;
  p.prewarm({});
  assert.equal(steps.length, 240);
});

test('action anchor reads only the requested address and hand count', async () => {
  const { DuelCardRuntime } = await import('../src/core/cards/DuelCardRuntime.ts');
  const cards = new DuelCardRuntime({});
  const address = { controller: 0, location: 2, sequence: 1 };
  cards.cards.set('a', { ...address, sequence: 0 });
  cards.cards.set('b', { ...address, id: 'b' });
  cards.cards.set('c', { ...address, controller: 1 });
  cards.inspect = () => assert.fail('full snapshot');
  const { current, handCount } = cards.actionAnchor(address);
  assert.deepEqual([current.id, handCount], ['b', 2]);
});

test('PCM trimming drops aliases, budget shrinks immediately, hidden preloads do no work', async () => {
  const { fieldSoundPlayer: player } = await import('../src/core/audio/FieldSoundPlayer.ts');
  const buffer = { length: 64, numberOfChannels: 1 };
  player.rememberBuffer('a', 'first', buffer);
  player.bufferCache.set('alias', buffer);
  player.setPcmBudget(100);
  assert.deepEqual([player.pcmBytes, player.bufferCache.size, player.urlBuffers.size], [0, 0, 0]);
  player.audioCtx = { state: 'running' };
  player.loadBuffer = () => assert.fail('aborted preload');
  await player.preload(['SE_DUEL_SELECT'], AbortSignal.abort());
  player.audioCtx = null;
});

test('avatar caps draws, pauses on hide and does not keep a renderer for snapshots', async () => {
  const props = { frame: 'a', active: true, snapshot: false, fps: 15 };
  const draws = [], frames = new Map(), watchers = [];
  let id = 0, disposed = 0, mount, unmount;
  const globals = {
    ref: value => ({ value }), withDefaults: () => props, defineProps: () => props,
    onMounted: f => { mount = f; }, onBeforeUnmount: f => { unmount = f; },
    watch: (source, f) => watchers.push({ source, f }),
    requestAnimationFrame: fn => { frames.set(id, fn); return id++; },
    cancelAnimationFrame: key => frames.delete(key),
    avatarSnapshot: async () => 'data:snapshot',
    createAvatarScene: () => ({ load: async () => true, draw: t => draws.push(t), dispose: () => disposed++ }),
  };
  new Function(...Object.keys(globals), compile(read('components/SourceAvatar.vue')
    .split('<script setup lang="ts">')[1].split('</script>')[0]))(...Object.values(globals));
  const activate = active => {
    props.active = active;
    watchers.find(w => !Array.isArray(w.source)).f(active);
  };
  const frame = t => {
    assert.equal(frames.size, 1);
    const [key, draw] = [...frames][0];
    frames.delete(key); draw(t);
  };
  await mount();
  activate(false);
  assert.equal(frames.size, 0);
  activate(true); activate(true);
  frame(100); frame(120); frame(167);
  assert.deepEqual(draws, [0, 100, 167]);
  props.snapshot = true;
  await watchers.find(w => Array.isArray(w.source)).f();
  assert.equal(disposed, 1);
  assert.equal(frames.size, 0);
  unmount();
});

test('depth consumers follow mate transitions, hidden ancestors, stands and expired effects', () => {
  const { SourceDuelPeripherals } = isolated('renderer/SourceDuelPeripherals');
  const model = { view: { group: new THREE.Group(), requiresSceneDepth: true } };
  const parent = new THREE.Group();
  parent.add(model.view.group);
  const runtime = Object.assign(Object.create(SourceDuelPeripherals.prototype), {
    matesEnabled: true, mates: [model], forms: [new Map([[1, model]])], stands: [], guides: [], effects: [],
  });
  assert.equal(runtime.requiresSceneDepth, true);
  parent.visible = false;
  assert.equal(runtime.requiresSceneDepth, false);
  parent.visible = true;
  runtime.matesEnabled = false;
  assert.equal(runtime.requiresSceneDepth, false);
  runtime.stands.push(model);
  assert.equal(runtime.requiresSceneDepth, true);
  runtime.stands.pop();
  runtime.effects.push({ life: 0, view: model });
  assert.equal(runtime.requiresSceneDepth, false);
  runtime.effects[0].life = 1;
  assert.equal(runtime.requiresSceneDepth, true);
});

test('browser field adapter sends blindBox explicitly and cannot resume a failed replacement', async () => {
  const payloads = [];
  const { BrowserFieldClient } = isolated('duel/browser/BrowserFieldClient', {
    '../DuelStartSeed': { validDuelSeed: () => true },
    '../../resources/ResourceConfig': { resourceReceipt: () => ({}) },
    '../HotUpdateManager': { getActiveHotWorkerSpec: () => null },
  });
  const field = Object.assign(Object.create(BrowserFieldClient.prototype), {
    multiStrategy: true, run: 0, worker: { async start(payload) {
      payloads.push(payload);
      if (payloads.length === 2) throw Error('asset failed');
      return { session: 'current' };
    } },
  });
  await field.start(['a', 'b'], 'manual', 1, false, 'auto', { blindBox: true });
  assert.equal(payloads[0].blindBox, true);
  field.discardSession('obsolete');
  assert.equal(field.sessionInvalidated, false);
  await assert.rejects(field.start(['a', 'b'], 'manual', 1, false), /asset failed/);
  assert.equal(field.sessionInvalidated, true);
  assert.equal((await field.state()).prompt, null);
  assert.ok(!payloads[1].blindBox);
});
