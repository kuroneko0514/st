import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('source_duel_message_contract.json')) {
      return { url: 'data:application/json,{"batch_limit":3,"timing":{"from_pile":0.1,"near_hand_move":0.2,"normal_move":0.2,"to_pile":0.1,"near_hand_appeal":0.1}}', shortCircuit: true };
    }
    try {
      return next(specifier, context);
    } catch (error) {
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

const { SourceSkinningBounds } = await import('../src/core/renderer/SourceSkinningBounds.ts');
const { DuelMessageSession } = await import('../src/core/cards/DuelMessageSession.ts');
const { SourceDuelShaderWarmup } = await import('../src/core/renderer/SourceDuelShaderWarmup.ts');

test('DuelMessageSession.advance idle fast-path calls simulate strictly once and skips notify', () => {
  const api = { dispatch() {}, beginMove() { return null; }, getState() { return { cards: [], disposed: false }; } };
  const session = new DuelMessageSession(api);
  let notifications = 0;
  const off = session.subscribe(() => { notifications++; });
  notifications = 0; // ignore initial subscribe sync

  const steps = [];
  for (let i = 0; i < 60; i++) {
    session.advance(1 / 60, dt => steps.push(dt));
  }
  assert.equal(steps.length, 60, 'idle advance must invoke simulate strictly once per frame');
  assert.ok(steps.every(dt => Math.abs(dt - 1 / 60) < 1e-12));
  assert.equal(notifications, 0, 'idle advance must not trigger per-frame listener/history clones');
  assert.ok(Math.abs(session.inspect().time - 1.0) < 1e-9);
  off();
  session.dispose();
});

test('SourceSkinningBounds.getConservative encloses exact skinned bounds and is orders of magnitude faster', () => {
  const vertexCount = 11366; // matches one M09755 Rescue Rabbit mate
  const boneCount = 40;
  const positions = new Float32Array(vertexCount * 3);
  const skinIndex = new Uint16Array(vertexCount * 4);
  const skinWeight = new Float32Array(vertexCount * 4);

  let seed = 1337;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  for (let i = 0; i < vertexCount; i++) {
    const b0 = Math.floor(rand() * boneCount);
    const b1 = (b0 + 1 + Math.floor(rand() * (boneCount - 1))) % boneCount;
    const w0 = 0.25 + rand() * 0.75;
    const w1 = 1 - w0;
    positions[i * 3] = (rand() - 0.5) * 4;
    positions[i * 3 + 1] = rand() * 6;
    positions[i * 3 + 2] = (rand() - 0.5) * 4;
    skinIndex[i * 4] = b0;
    skinIndex[i * 4 + 1] = b1;
    skinWeight[i * 4] = w0;
    skinWeight[i * 4 + 1] = w1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));

  const mesh = new THREE.Mesh(geometry);
  mesh.position.set(12, 0.5, -8);
  mesh.rotation.set(0.1, 0.4, -0.05);
  mesh.scale.set(-1, 1, 1);
  mesh.updateMatrixWorld(true);

  const matrices = Array.from({ length: boneCount }, () => new THREE.Matrix4());
  const bounds = new SourceSkinningBounds(mesh, geometry, matrices);

  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  const randomizePose = () => {
    for (let b = 0; b < boneCount; b++) {
      pos.set((rand() - 0.5) * 2, (rand() - 0.5) * 2, (rand() - 0.5) * 2);
      euler.set((rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2);
      quat.setFromEuler(euler);
      matrices[b].compose(pos, quat, scale);
    }
    bounds.invalidate();
  };

  // Correctness: conservative box must strictly enclose exact float32 vertex box across 10 poses
  for (let p = 0; p < 10; p++) {
    randomizePose();
    const exact = bounds.get();
    const fast = bounds.getConservative();
    for (const axis of ['x', 'y', 'z']) {
      assert.ok(fast.min[axis] <= exact.min[axis] + 1e-4, `pose ${p} min.${axis}: ${fast.min[axis]} <= ${exact.min[axis]}`);
      assert.ok(fast.max[axis] >= exact.max[axis] - 1e-4, `pose ${p} max.${axis}: ${fast.max[axis]} >= ${exact.max[axis]}`);
    }
  }

  // Benchmark: 60 frames of exact vs conservative on 11,366 vertices / 40 bones
  const frames = 60;
  const t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    bounds.invalidate();
    bounds.get();
  }
  const exactMs = (performance.now() - t0) / frames;

  const t1 = performance.now();
  for (let f = 0; f < frames; f++) {
    bounds.invalidate();
    bounds.getConservative();
  }
  const fastMs = (performance.now() - t1) / frames;

  console.log(`[bench] 11,366 verts / 40 bones: exact=${exactMs.toFixed(3)}ms/frame vs conservative=${fastMs.toFixed(4)}ms/frame (${(exactMs / Math.max(fastMs, 1e-6)).toFixed(0)}x faster)`);
  assert.ok(fastMs < exactMs, `expected conservative faster than exact, got exact=${exactMs}ms fast=${fastMs}ms`);
  geometry.dispose();
});

test('DuelScene3D runs prepareSourceShaders once per frame outside simulate and uses half-res depth', () => {
  const source = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  const simStart = source.indexOf('const simulate = (step: number) => {');
  const simEnd = source.indexOf('else simulate(delta);', simStart);
  assert.ok(simStart > 0 && simEnd > simStart);
  const simBlock = source.slice(simStart, simEnd);
  assert.ok(!simBlock.includes('prepareSourceShaders('), 'prepareSourceShaders must not run inside simulate() substeps');
  const afterSim = source.slice(simEnd, source.indexOf('this.programProfile.measure', simEnd));
  assert.ok(afterSim.includes('this.prepareSourceShaders(delta);'), 'prepareSourceShaders must run once per frame after simulate');
  assert.ok(source.includes('private depthScale = 0.5;'));
  assert.ok(source.includes('public setRenderQuality('));
  assert.ok(source.includes('alpha: false'));
  assert.ok(source.includes('createInstancedZoneBorderMaterial'));
  assert.ok(source.includes('updateDynamicResolution'));
});

test('SourceDuelShaderWarmup compactViews + skipOverlayOffscreen + deferOverlayTextures + O(N) reflection', async () => {
  const warmup = new SourceDuelShaderWarmup();
  const fieldScene = new THREE.Scene();
  const overlayTex = new THREE.Texture();
  let initTexCalls = 0, disposedViews = 0, disposedMats = 0, reflectCalls = 0;
  const compileTargets = [];
  const sharedProg = { id: 42, cacheKey: 'shared-prog-42', getUniforms() { reflectCalls++; } };
  const matProps = new WeakMap();

  const overlayLib = {
    textures: new Map([['cinematic.png', overlayTex]]),
    document: { prefabs: { p1: {}, p2: {}, p3: {}, p4: {} } },
    create() {
      const mat = new THREE.MeshBasicMaterial();
      mat.addEventListener('dispose', () => disposedMats++);
      matProps.set(mat, { currentProgram: sharedProg });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), mat);
      const group = new THREE.Group();
      group.add(mesh);
      return {
        group,
        meshes: [mesh],
        materials: [mat],
        objects: new Map(),
        prefab: {},
        particles: [],
        dispose() {
          disposedViews++;
          for (const m of this.materials) m.dispose();
          mesh.geometry.dispose();
        },
      };
    },
  };

  let currentTarget = null;
  const renderer = {
    info: { programs: [sharedProg] },
    properties: { get: m => matProps.get(m) ?? {} },
    initTexture(t) { if (t === overlayTex) initTexCalls++; },
    getRenderTarget: () => currentTarget,
    setRenderTarget: v => { currentTarget = v; },
    compileAsync(scene) {
      let hasOverlay = false;
      scene.traverse(o => { if (o.isMesh && matProps.has(o.material)) hasOverlay = true; });
      if (hasOverlay) compileTargets.push(currentTarget);
      return Promise.resolve();
    },
  };

  await warmup.prepare(renderer, new THREE.PerspectiveCamera(), fieldScene, [], () => ({}), [overlayLib], (_l, s) => s, [], {
    compactViews: true,
    skipOverlayOffscreen: true,
    deferOverlayTextures: true,
  });

  assert.equal(warmup.inspect().fault, '');
  assert.equal(reflectCalls, 1, 'each WebGLProgram must be reflected at most once (O(N))');
  assert.equal(initTexCalls, 0, 'deferOverlayTextures must skip eager GPU upload for overlay textures');
  assert.deepEqual(compileTargets, [null], 'skipOverlayOffscreen must compile overlay library only for screen output');
  assert.equal(disposedViews, 4, 'all 4 temporary CardModelViews must be disposed immediately after compile');
  assert.equal(warmup.inspect().retainedViews, 0);
  assert.equal(warmup.inspect().retainedMaterials, 1, 'retain only 1 material for the shared program');
  assert.equal(disposedMats, 3, '3 duplicate materials disposed immediately; 1 retained for program refcount');

  warmup.dispose();
  assert.equal(disposedMats, 4, 'final retained material disposed on warmup.dispose()');
  overlayTex.dispose();
});

test('DXBC shader packs and 15 MiB native field programs stay unloaded until explicitly needed', async () => {
  const {
    ensureGraveShadersForFormKeys,
    isGraveShaderPackLoaded,
    hasGraveShaderInPack,
  } = await import('../src/core/renderer/SourceShaderPacks.ts');
  const { sourceGraveProgram } = await import('../src/core/renderer/SourceGraveMaterial.ts');
  const {
    ensureNativeFieldPrograms,
    isNativeFieldProgramsLoaded,
    nativeFieldBinding,
  } = await import('../src/core/renderer/SourceNativeFieldMaterial.ts');

  // Fresh module state: zero packs eagerly loaded, Mat_001/002 never trigger the 15 MiB native field chunk
  assert.equal(isNativeFieldProgramsLoaded(), false);
  assert.equal(nativeFieldBinding('Mat_001', 'near', 'any'), undefined);
  assert.equal(isNativeFieldProgramsLoaded(), false);
  assert.equal(isGraveShaderPackLoaded('cinematics_28'), false);
  assert.equal(isGraveShaderPackLoaded('grave'), false);

  // Loading one card shader formKey only loads the 'card' pack, leaving 'cinematics_28' unloaded
  const indexDoc = JSON.parse(readFileSync(new URL('../assets/data/source_grave_shader_index.json', import.meta.url), 'utf8'));
  const cardKey = indexDoc.memberships.card[0];
  assert.ok(cardKey);
  assert.equal(hasGraveShaderInPack('card', cardKey), true);
  assert.equal(sourceGraveProgram(cardKey), undefined);
  await ensureGraveShadersForFormKeys([cardKey]);
  assert.equal(isGraveShaderPackLoaded('card'), true);
  assert.equal(isGraveShaderPackLoaded('cinematics_28'), false);
  assert.ok(sourceGraveProgram(cardKey), 'requested card shader program must resolve after lazy load');

  // Dynamic R2 shader registries (grave-kits/shaders.json, mates/shaders.json) resolve via sourceGraveProgram
  const { registerDynamicGravePrograms } = await import('../src/core/renderer/SourceShaderPacks.ts');
  const dynamicKey = 'dynamic-r2-grave-kit-shader-key';
  assert.equal(sourceGraveProgram(dynamicKey), undefined);
  registerDynamicGravePrograms({ [dynamicKey]: { name: 'Shader Graphs/DynamicGraveTest', shader_form_key: dynamicKey } });
  assert.equal(sourceGraveProgram(dynamicKey)?.name, 'Shader Graphs/DynamicGraveTest');

  // Native field programs load cleanly on demand
  await ensureNativeFieldPrograms();
  assert.equal(isNativeFieldProgramsLoaded(), true);
});

test('DuelScene3D skips GPU rendering while hidden/minimized and cancels RAF first in dispose', () => {
  const sceneSrc = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  const extSrc = readFileSync(new URL('../src/extension/index.ts', import.meta.url), 'utf8');

  assert.match(sceneSrc, /if \(this\.recovering \|\| this\.pageHidden \|\| !this\.hostVisible\)/);
  assert.match(sceneSrc, /document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(sceneSrc, /data\?\.type === 'mdpro3-duel:host-visibility'/);
  assert.match(sceneSrc, /if \(!this\.disposed\) this\.animationFrameId = requestAnimationFrame\(loop\)/);
  assert.match(extSrc, /type: 'mdpro3-duel:host-visibility', visible/);

  const disposeStart = sceneSrc.indexOf('public dispose(): void {');
  const cancelIdx = sceneSrc.indexOf('cancelAnimationFrame(this.animationFrameId)', disposeStart);
  const rendererDisposeIdx = sceneSrc.indexOf('this.renderer.dispose();', disposeStart);
  const finallyIdx = sceneSrc.indexOf('} finally {', disposeStart);
  assert.ok(disposeStart > 0 && cancelIdx > disposeStart && cancelIdx < rendererDisposeIdx, 'cancelAnimationFrame must run before teardown');
  assert.ok(finallyIdx > rendererDisposeIdx, 'dispose must unregister scene and clear container in finally');
});

test('CardModelRuntime includes xyz.inLibrary in shaderLibraries and exposes protector/finish warmupObjects cleanly', async () => {
  const { SourceCardProtectors } = await import('../src/core/cards/SourceCardProtectors.ts');
  const { SourceCardFinish3D } = await import('../src/core/cards/SourceCardFinish3D.ts');
  const { CardModelLibrary } = await import('../src/core/cards/CardModelLibrary.ts');
  const { graveSceneInputs, createDisabledGraveShadow } = await import('../src/core/renderer/GraveSceneInputs.ts');

  const runtimeSrc = readFileSync(new URL('../src/core/cards/CardModelRuntime.ts', import.meta.url), 'utf8');
  assert.match(runtimeSrc, /this\.shaderLibraries\.push\(this\.xyz\.inLibrary\)/);
  const sceneSrc = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /\.\.\.this\.cardModels\.warmupObjects\(\)/);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 1000);
  const inputs = () => graveSceneInputs(camera, new THREE.DirectionalLight(0xffffff, 1), 0, new THREE.Vector2(640, 480), createDisabledGraveShadow(), new THREE.DepthTexture(640, 480, THREE.UnsignedIntType));
  const tex = () => new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);

  const prot = new SourceCardProtectors(inputs, async () => tex());
  await prot.ready;
  assert.deepEqual(prot.warmupObjects().map(o => o.name), ['ProtectorWarmup:1070001:card', 'ProtectorWarmup:1070001:deck']);
  prot.dispose();
  assert.equal(prot.warmupObjects().length, 0);

  const finishDoc = JSON.parse(readFileSync(new URL('../assets/card-finish/materials.json', import.meta.url), 'utf8'));
  const progDoc = JSON.parse(readFileSync(new URL('../assets/deck-editor/finish/programs.json', import.meta.url), 'utf8'));
  const finishIO = {
    document: async (url) => url.endsWith('programs.json') ? progDoc : url.endsWith('materials.json') ? finishDoc : { schema_version: 1, prefabs: {}, materials: {}, unknown_front: 'u.png' },
    texture: async () => tex(),
  };
  const normalLib = new CardModelLibrary('mock/cards', finishIO, 0, 'models.json');
  await normalLib.load();
  const finishLib = new CardModelLibrary('mock/card-finish', finishIO, 0, 'materials.json');
  const finishes = new SourceCardFinish3D(finishLib, normalLib, inputs);
  await finishes.ready;
  assert.deepEqual(finishes.warmupObjects().map(o => o.name), ['CardFinishWarmup:ShineStyle3D', 'CardFinishWarmup:RoyalStyle3D']);
  finishes.dispose();
  assert.equal(finishes.warmupObjects().length, 0);
  normalLib.dispose();
});

test('DuelScene3D preserves HiDPI physical sharpness in high quality on compact viewports and tracks ResizeObserver', () => {
  const sceneSrc = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /private physicalHeightDprCap\(targetPhysicalHeight: number, nativeDpr: number, cssH: number/);
  assert.match(sceneSrc, /new ResizeObserver\(\(\) => onResize\(\)\)/);
  assert.match(sceneSrc, /resizeObserver\?\.disconnect\(\)/);
  assert.match(sceneSrc, /drawingBuffer: \[this\.renderer\.domElement\.width, this\.renderer\.domElement\.height\]/);
  assert.doesNotMatch(sceneSrc, /gpuTierCapDpr = 1\.0/, 'must not flat-cap weak GPUs to 1.0 DPR on compact HiDPI screens');
});

test('Hardware texture sampling replaces 4x software texelFetch/shadow loops and scales GraveShadows cleanly', async () => {
  const {
    resolveSourceShaderHelpers,
    setSourceFastTextureSampling,
    getSourceFastTextureSampling,
  } = await import('../src/core/renderer/SourceGraveMaterial.ts');
  const { GraveShadows } = await import('../src/core/renderer/GraveShadows.ts');

  const rawHelpers = `
vec4 sourceMin(vec4 a,vec4 b){return mix(mix(min(a,b),a,isnan(b)),b,isnan(a));}
vec4 sourceRepeatTexel(sampler2D image,ivec2 p,ivec2 size){return texelFetch(image,((p%size)+size)%size,0);}
vec4 sourceSampleRepeatL0(sampler2D image,vec2 uv){
  ivec2 size=textureSize(image,0);return sourceRepeatTexel(image,ivec2(0),size);
}
float sourceSampleCompareL0(sampler2DShadow image,vec2 uv,float reference){
  return texture(image,vec3(uv,reference));
}
`;
  const orig = getSourceFastTextureSampling();
  try {
    setSourceFastTextureSampling(false);
    assert.equal(resolveSourceShaderHelpers(rawHelpers, false), rawHelpers);

    setSourceFastTextureSampling(true);
    const frag = resolveSourceShaderHelpers(rawHelpers, false);
    assert.doesNotMatch(frag, /texelFetch|sourceRepeatTexel/);
    assert.match(frag, /sourceSampleRepeatL0\(sampler2D image,vec2 uv\)\{return texture\(image,uv\);\}/);
    assert.match(frag, /sourceSampleCompareL0\(sampler2DShadow image,vec2 uv,float reference\)\{return texture\(image,vec3\(uv,reference\)\);\}/);

    const vert = resolveSourceShaderHelpers(rawHelpers, true);
    assert.match(vert, /sourceSampleRepeatL0\(sampler2D image,vec2 uv\)\{return textureLod\(image,uv,0\.0\);\}/);
  } finally {
    setSourceFastTextureSampling(orig);
  }

  const shadows = new GraveShadows();
  assert.equal(shadows.target.width, 2048);
  assert.equal(shadows.inputs.texture.image.width, 2048);
  shadows.setResolutionScale(0.5);
  assert.equal(shadows.target.width, 1024);
  assert.equal(shadows.target.height, 1024);
  assert.equal(shadows.inputs.texture.image.width, 1024, 'depthTexture must resize with WebGLRenderTarget');
  assert.equal(shadows.inputs.texture.image.height, 1024);
  assert.equal(shadows.target.depthTexture, shadows.inputs.texture);
  shadows.dispose();
});

test('GraveShadows.setEnabled(false) skips shadow passes and static cb arrays scalarize cleanly in fast mode', async () => {
  const { GraveShadows } = await import('../src/core/renderer/GraveShadows.ts');
  const {
    setSourceFastTextureSampling,
    getSourceFastTextureSampling,
  } = await import('../src/core/renderer/SourceGraveMaterial.ts');
  const { sourceFieldMaterial } = await import('../src/core/renderer/SourceFieldMaterial.ts');
  const { cardSceneInputs } = await import('../src/core/cards/CardModelLibrary.ts');

  // 1) GraveShadows.setEnabled(false) performs zero clears/draws and sets params.x = 0
  const shadows = new GraveShadows();
  let clears = 0, renders = 0;
  const mockRenderer = {
    target: null, face: 0, mip: 0, autoClear: false,
    viewport: new THREE.Vector4(0, 0, 100, 100), scissor: new THREE.Vector4(0, 0, 100, 100), scissorTest: false,
    getRenderTarget() { return this.target; }, getActiveCubeFace() { return this.face; }, getActiveMipmapLevel() { return this.mip; },
    getViewport(o) { return o.copy(this.viewport); }, getScissor(o) { return o.copy(this.scissor); }, getScissorTest() { return this.scissorTest; },
    setRenderTarget(t, f = 0, m = 0) { this.target = t; this.face = f; this.mip = m; },
    setViewport(v) { this.viewport.copy(v); }, setScissor(v) { this.scissor.copy(v); }, setScissorTest(v) { this.scissorTest = v; },
    clear() { clears++; }, render() { renders++; },
  };
  const cam = new THREE.PerspectiveCamera(30, 1, 0.3, 200);
  cam.position.set(0, 20, 15);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  const caster = new THREE.Mesh(new THREE.BoxGeometry());
  shadows.setEnabled(false);
  shadows.render(mockRenderer, cam, [caster]);
  assert.equal(clears, 0, 'disabled GraveShadows must not clear render target');
  assert.equal(renders, 0, 'disabled GraveShadows must not invoke shadow draw');
  assert.equal(shadows.inputs.params.x, 0, 'disabled GraveShadows must zero shadow strength');
  shadows.setEnabled(true);
  shadows.render(mockRenderer, cam, [caster]);
  assert.equal(clears, 1);
  assert.equal(renders, 1);
  assert.ok(shadows.inputs.params.x > 0);
  shadows.dispose();
  caster.geometry.dispose();

  // 2) SourceFieldMaterial scalarizes vec4 cb0[84]/cb1[16] loops when fast sampling is enabled
  const fieldPrograms = JSON.parse(readFileSync(new URL('../assets/data/source_field_shaders.json', import.meta.url), 'utf8'));
  const firstShader = Object.keys(fieldPrograms)[0];
  const prog = fieldPrograms[firstShader];
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const textures = Object.fromEntries(prog.textures.map(t => [t.name, tex]));
  const rule = { shader: firstShader, floats: {}, colors: {}, textures: {}, render_state: { src: 5, dst: 10, zWrite: 0, cull: 2 } };
  const prevFast = getSourceFastTextureSampling();
  try {
    setSourceFastTextureSampling(false);
    const exactMat = sourceFieldMaterial(rule, textures);
    assert.match(exactMat.fragmentShader, /vec4 cb0\[84\]/);
    exactMat.dispose();

    setSourceFastTextureSampling(true);
    const fastMat = sourceFieldMaterial(rule, textures);
    assert.doesNotMatch(fastMat.fragmentShader, /vec4 cb0\[84\]/);
    assert.doesNotMatch(fastMat.fragmentShader, /for\(int i=0;i<84;i\+\+\)/);
    assert.match(fastMat.fragmentShader, /vec4 cb\d+_\d+=vec4\(0\.0\);/);
    fastMat.dispose();
  } finally {
    setSourceFastTextureSampling(prevFast);
    tex.dispose();
  }

  // 3) cardSceneInputs memoizes per frame input object without reallocating vectors
  const baseScene = { vectors: { _Time: new THREE.Vector4() }, matrices: {}, textures: {} };
  const first = cardSceneInputs(baseScene);
  const second = cardSceneInputs(baseScene);
  assert.equal(first, second, 'identical scene input object must return memoized cardSceneInputs');

  // 4) DuelScene3D decouples forceCapture from hasDepthConsumer, resizes depthTexture cleanly, and probes weak GPU before MSAA
  const sceneSrc = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /const forceCapture = forceDepth;/);
  assert.match(sceneSrc, /const hasDepthConsumer = Boolean\(/);
  assert.match(sceneSrc, /!forceCapture &&/);
  assert.match(sceneSrc, /this\.sourceDepthTarget\.depthTexture = nextDepth;/);
  assert.match(sceneSrc, /probeWeakGpuRenderer\(\)/);
  assert.match(sceneSrc, /this\.graveShadows\.setEnabled\(shadowsEnabled\)/);
  assert.match(sceneSrc, /requestedMaxFpsRaw !== null && requestedMaxFpsRaw !== ''/, 'missing ?maxFps must not coerce Number(null) to 0 and clobber saved maxFps');
});

test('DuelScene3D defers canvas resize/pixelRatio mutations before render and binds capture targets post-capture (no black flicker)', () => {
  const sceneSrc = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');

  // 1) updateDynamicResolution runs after renderer.render() and must never call setPixelRatio() synchronously.
  const drsStart = sceneSrc.indexOf('private updateDynamicResolution(');
  const drsEnd = sceneSrc.indexOf('public getRenderQuality(', drsStart);
  assert.ok(drsStart > 0 && drsEnd > drsStart);
  const drsBlock = sceneSrc.slice(drsStart, drsEnd);
  assert.doesNotMatch(drsBlock, /this\.renderer\.setPixelRatio\(/, 'DRS must defer pixelRatio changes to avoid wiping a freshly rendered canvas');
  assert.match(drsBlock, /this\.pendingPixelRatio = next;/);
  assert.match(drsBlock, /this\.applyPixelRatioBounds\(true\);/);

  // 2) onResize defers setSize/setPixelRatio when the RAF loop is active and skips no-op ResizeObserver fires.
  const resizeStart = sceneSrc.indexOf('const onResize = () => {');
  const resizeEnd = sceneSrc.indexOf('const resizeObserver =', resizeStart);
  assert.ok(resizeStart > 0 && resizeEnd > resizeStart);
  const resizeBlock = sceneSrc.slice(resizeStart, resizeEnd);
  assert.match(resizeBlock, /this\.applyPixelRatioBounds\(this\.loopStarted\);/);
  assert.match(resizeBlock, /this\.pendingResize = \{ width: w, height: h \};/);

  // 3) Pending pixelRatio/resize is flushed at the start of loop() strictly BEFORE prepareSourceShaders() & renderer.render().
  const loopStart = sceneSrc.indexOf('const loop = (currentTime: number) => {');
  const prepIdx = sceneSrc.indexOf('this.prepareSourceShaders(delta);', loopStart);
  const flushIdx = sceneSrc.indexOf('this.pendingResize !== null', loopStart);
  assert.ok(loopStart > 0 && flushIdx > loopStart && flushIdx < prepIdx, 'pending surface resize/DPR must flush before render');

  // 4) prepareSourceShaders binds sourceDepth / _CameraOpaqueTexture strictly AFTER capture passes finish.
  const psStart = sceneSrc.indexOf('private prepareSourceShaders(');
  const psEnd = sceneSrc.indexOf('private contextGeneration =', psStart);
  assert.ok(psStart > 0 && psEnd > psStart);
  const psBlock = sceneSrc.slice(psStart, psEnd);
  const depthPassIdx = psBlock.indexOf('renderSourceFieldDepth(');
  const bindDepthIdx = psBlock.indexOf('material.uniforms.sourceDepth.value = this.sourceDepthTarget?.depthTexture ?? null;');
  const bindOpaqueIdx = psBlock.indexOf('nativeScene.textures._CameraOpaqueTexture = this.sourceOpaqueTarget.texture;');
  assert.ok(depthPassIdx > 0 && bindDepthIdx > depthPassIdx && bindOpaqueIdx > depthPassIdx,
    'sourceDepth and _CameraOpaqueTexture must bind strictly after opaque/depth capture passes');
});

test('Mat_049 native shader pack includes all 4 previously unadapted shaders (grenyado, alpha, circle, plasma)', t => {
  const packUrl = new URL('../assets/data/source_field_native_programs.json', import.meta.url);
  if (!existsSync(packUrl)) {
    t.skip('generated native field shader pack not present in this checkout');
    return;
  }
  const nativePrograms = JSON.parse(readFileSync(packUrl, 'utf8'));
  const required = [
    'Mat_049/far/fxm_Mat049_grenyado01',
    'Mat_049/far/MT_Mat_049_04_2_far',
    'Mat_049/far/MT_Mat_049_04_5_far',
    'Mat_049/far/fxm_Mat049_circle01',
    'Mat_049/far/fxm_Plasuma_arc_01_b',
    'Mat_049/near/fxm_Mat049_grenyado01',
    'Mat_049/near/MT_Mat_049_04_2_near',
    'Mat_049/near/fxm_Mat049_circle01',
    'Mat_049/near/fxm_Plasuma_arc_01_b',
  ];
  for (const key of required) {
    const binding = nativePrograms.bindings[key];
    assert.ok(binding, `Missing native binding for ${key}`);
    assert.ok(nativePrograms.forms[binding.form], `Missing native form ${binding.form} for ${key}`);
  }
});

test('native field sweep keeps all 50 audited material bindings and their input profiles', t => {
  const packUrl = new URL('../assets/data/source_field_native_programs.json', import.meta.url);
  if (!existsSync(packUrl)) return t.skip('generated native field shader pack not present in this checkout');
  const { forms, bindings } = JSON.parse(readFileSync(packUrl, 'utf8'));
  const hdr = 'VFX_Shader/Particle/fxs_SimpleHDR_MASKplus_01_v14_k';
  const expected = {
    Mat_005: { 'Shader Graphs/fxs_BG_mgm_003': 2 },
    Mat_015: { 'Shader Graphs/fxs_mat015_UnlitRecieveShadow_alpha': 2, 'Shader Graphs/fxs_mat015_seaweed_001': 2 },
    Mat_018: { 'Shader Graphs/fxs_Mat018_Glitch_01': 2, [hdr]: 4 },
    Mat_019: { 'Shader Graphs/fxs_BG_mat019_waterfall': 2 },
    Mat_021: { 'Shader Graphs/fxs_mat021_slash_001_b': 2 },
    Mat_024: { [hdr]: 2 },
    Mat_027: { fxs_Mat027_UnlitRecieveShadow_alpha: 2, 'VFX_Shader/Particle/fxs_ParticleColorTexture_01_v14_b': 2 },
    Mat_034: { 'Shader Graphs/fxs_mat034_simpleAlpha': 1 },
    Mat_036: { 'Shader Graphs/fxs_mat036_flash02': 1 },
    Mat_039: {
      'Shader Graphs/MT_Mat039_ch01': 2,
      'Shader Graphs/fxs_Mat039_SpeedLine': 2,
      'Shader Graphs/fxs_Mat039_UnlitOpaque': 2,
      'Shader Graphs/fxs_Mat039_UnlitRecieveShadow_alpha': 3,
      'Shader Graphs/fxs_Mat039_UnlitRecieveShadow_softparticle': 4,
    },
    Mat_041: {
      'Shader Graphs/fxs_Mat041_UnlitOpaque': 2,
      'Shader Graphs/fxs_Mat041_alp_soft': 8,
      'Shader Graphs/fxs_Mat041_slash_001': 1,
    },
    Mat_802: { 'Shader Graphs/UnlitRecieveShadow_vc': 2 },
  };
  const packed = new Set(['fxs_BG_mgm_003', 'fxs_Mat018_Glitch_01', 'fxs_mat021_slash_001_b', 'fxs_Mat041_slash_001']);
  const seen = new Set();
  for (const [mat, shaders] of Object.entries(expected)) {
    const counts = {};
    for (const side of ['near', 'far']) {
      const rules = JSON.parse(readFileSync(new URL(`../assets/mats/${mat}/source_materials_${side}.json`, import.meta.url), 'utf8'));
      for (const [name, { shader }] of Object.entries(rules)) {
        if (!Object.hasOwn(shaders, shader)) continue;
        const id = `${mat}/${side}/${name}`;
        if (mat === 'Mat_024' && name === 'fxm_mat024_tex_01_k') {
          assert.equal(bindings[id]?.particle_uv_alias, true, id);
          continue;
        }
        assert.equal(bindings[id]?.shader, shader, id);
        const form = forms[bindings[id].form];
        assert.equal(form?.name, shader, id);
        if (packed.has(shader.split('/').at(-1))) {
          assert.equal(form.particle_packed_texcoords, true, id);
          assert.equal(form.static_uvs, undefined, id);
        }
        counts[shader] = (counts[shader] ?? 0) + 1;
        seen.add(form.key);
      }
    }
    assert.deepEqual(counts, shaders, mat);
  }
  assert.equal(seen.size, 20);
  for (const [id, stage, name] of [
    ['Mat_019/near/fxm_BG_Mat019_waterfall', 'progVertex', 'UnityPerDraw'],
    ['Mat_034/far/MT_Mat_034_11_far', 'progFragment', 'UnityPerMaterial'],
    ['Mat_039/near/MT_Mat_039_01_2_near', 'progFragment', 'UnityPerMaterial'],
  ]) {
    const { uniform_bindings, constant_binding_proof: { constant } } = forms[bindings[id].form].stages[stage];
    assert.deepEqual(constant.native_only_slots, { [name]: 1 }, id);
    assert.deepEqual(constant.decoded.resources, [{ name, kind: 'buffer', index: 1 }], id);
    const fields = constant.decoded.buffers.find(b => b.name === name).fields;
    assert.deepEqual(uniform_bindings.filter(f => f.buffer === 1).map(f => [f.name, f.offset]),
      fields.map(f => [f.name, f.data[5]]), id);
  }
});

test('field archive resolves all 26 remaining bindings with their verified mesh, particle and mip profiles', t => {
  const requiredFiles = [
    'data/source_field_native_programs.json',
    'data/source_field_native_acceptance.json',
    'data/source_field_static_tangents.json',
  ];
  if (requiredFiles.some(path => !existsSync(new URL('../assets/' + path, import.meta.url)))) {
    return t.skip('generated native field shader / tangent archives not present in this checkout');
  }
  const read = path => JSON.parse(readFileSync(new URL('../assets/' + path, import.meta.url), 'utf8'));
  const { forms, bindings } = read('data/source_field_native_programs.json');
  const { archive_extension: extension } = read('data/source_field_native_acceptance.json');
  const table = read('data/source_field_static_tangents.json');
  const loader = readFileSync(new URL('../src/core/renderer/FieldModelLoader.ts', import.meta.url), 'utf8');
  assert.match(loader, /import\(\s*\/\* webpackChunkName: "field-static-tangents" \*\/.*source_field_static_tangents\.json/);
  assert.deepEqual(Object.keys(table), ['Mat_024', 'Mat_025', 'Mat_038', 'Mat_040']);
  const records = Object.values(table).flatMap(sides => Object.values(sides).flatMap(Object.values));
  assert.equal(records.length, 24);
  assert.equal(records.reduce((n, row) => n + row.vertexCount, 0), 3224);
  for (const row of records) {
    assert.equal(row.tangent.length, row.vertexCount * 4);
    assert.ok(row.tangent.every((v, i) => Number.isFinite(v) && (i % 4 !== 3 || Math.abs(v) === 1)));
  }
  for (const side of ['near', 'far']) {
    for (const [mat, name, shader, profile] of [
      ['012', 'Default-Particle', 'Legacy Shaders/Particles/Alpha Blended Premultiply', 'mips'],
      ['012', 'fxm_BG_Mat_012_crack_03', 'Shader Graphs/fxs_BG_Mat012_crack', 'uv2'],
      ['014', 'fxn_BG_Mat014_smoke2', 'Shader Graphs/fxs_BG_Mat014_smoke2', 'mips'],
      ['019', 'fxm_BG_Mat019_explosion', 'Shader Graphs/fxs_BG_mat019_explosion', 'alias'],
      ['021', 'fxm_mat021_fire_001_k', 'VFX_Shader/fxs_AlphaStep_TC_01_b', 'alias'],
      ['024', 'fxm_mat024_crl_01_b', 'Shader Graphs/fxs_mat024_crystal_01', 'crystal'],
      ['024', 'fxm_mat024_tex_01_k', 'VFX_Shader/Particle/fxs_SimpleHDR_MASKplus_01_v14_k', 'alias'],
      ['025', 'MT_Mat_025_parallax_' + side, 'Shader Graphs/fxs_Mat025_parallax', 'static'],
      ['038', 'MT_Mat_038_glass_crack', 'Shader Graphs/fxs_mat038_glass_crack', 'static'],
      ['040', 'fxm_BG_mat040_Decals_' + side, 'Shader Graphs/fxs_BG_mat040_decal01', 'static'],
      ['040', 'fxm_BG_mat040_explosion', 'Shader Graphs/fxs_BG_mat040_explosion', 'uv2'],
      ['040', 'fxm_BG_mat040_logo2', 'Shader Graphs/fxs_BG_mat040_logo2', 'alias'],
      ['040', 'fxm_BG_mat040_logo3', 'Shader Graphs/fxs_BG_mat040_logo3', 'alias'],
    ]) {
      const id = `Mat_${mat}/${side}/${name}`;
      const binding = bindings[id];
      assert.ok(extension.bindings.includes(id) && !(id in extension.differences), id);
      assert.equal(binding?.shader, shader, id);
      const form = forms[binding.form];
      assert.equal(form.name, shader, id);
      if (profile === 'static') assert.equal(form.static_tangent, true, id);
      if (profile === 'crystal') assert.equal(form.particle_tangent, true, id);
      if (profile === 'crystal' || profile === 'uv2') assert.equal(form.particle_packed_texcoords, true, id);
      if (profile === 'alias') assert.equal(binding.particle_uv_alias, true, id);
      if (profile === 'mips') {
        assert.equal(binding.texture_settings['Default-Particle.webp'].mip_count, 7);
        assert.equal(Buffer.from(form.particle_mips_rgba, 'base64').length, 21844);
      }
    }
  }
});
