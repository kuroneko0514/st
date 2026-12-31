import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import * as T from 'three';
import * as vue from 'vue';
import ts from 'typescript';

registerHooks({ resolve(s,c,next) {
  try { return next(s,c); } catch (e) {
    if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) return next(s+'.ts',c);
    throw e;
  }
} });
const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const data = p => JSON.parse(read('assets/'+p+'.json'));
function isolated(path, deps) {
  const js = ts.transpileModule(read('src/core/'+path+'.ts'), { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  }}).outputText;
  const exports = {};
  new Function('require', 'exports', js)(name => name === 'three' ? T : deps[name] ?? {}, exports);
  return exports;
}
const S = await import('../src/core/renderer/SourceGraveMaterial.ts');
const G = await import('../src/core/renderer/GraveSceneInputs.ts');
const native = await import('../src/core/renderer/SourceNativeFieldMaterial.ts');
const { GraveShadows } = await import('../src/core/renderer/GraveShadows.ts');
const { CardModelLibrary, createCardModelIO } = await import('../src/core/cards/CardModelLibrary.ts');
const { CardModelRuntime } = await import('../src/core/cards/CardModelRuntime.ts');
const { SourceDuelCinematics } = await import('../src/core/renderer/SourceDuelCinematics.ts');
const { SourceDuelShaderWarmup } = await import('../src/core/renderer/SourceDuelShaderWarmup.ts');
const R = await import('../src/core/resources/ResourceLoader.ts');
const M = await import('../src/core/resources/ResourceMedia.ts');
const backing = await import('../src/core/resources/TextureBacking.ts');
const K = await import('../src/core/resources/Ktx2TextureSupport.ts');
const { DuelScene3D } = isolated('renderer/DuelScene3D', {
  './GraveSceneInputs': G, './SourceGraveMaterial': S, './SourceNativeFieldMaterial': native,
  './SourceFieldDepth': { writesFieldDepth: () => true, renderSourceFieldDepth(renderer, scene, camera) { renderer.render(scene, camera); } },
});
const tick = () => delay(0);
function fakeRenderer() {
  let target = null, face = 2, mip = 3, scissor = true, mask = false, depth = .4;
  const clears = [], draws = [];
  const gl = { DEPTH_WRITEMASK: 0, DEPTH_CLEAR_VALUE: 1, DEPTH_BUFFER_BIT: 256,
    getParameter: k => k ? depth : mask, depthMask: v => mask = v, clearDepth: v => depth = v,
    clear(bit) { assert.equal(bit, 256); clears.push([target, depth, mask, scissor]); } };
  return { clears, draws, autoClear: true, getContext: () => gl,
    getRenderTarget: () => target, getActiveCubeFace: () => face, getActiveMipmapLevel: () => mip,
    setRenderTarget(t, f=0, m=0) { target = t; face = f; mip = m; },
    getScissorTest: () => scissor, setScissorTest: v => scissor = v,
    state: () => [target, face, mip, scissor, mask, depth],
    getSize(v) { return v.set(800,600); }, getDrawingBufferSize(v) { return this.getSize(v); },
    extensions: { has: () => false }, render() { draws.push(target); }, clearDepth() {}, clear() {},
  };
}
function board() {
  const shadows = new GraveShadows();
  shadows.setEnabled(false);
  return Object.assign(Object.create(DuelScene3D.prototype), {
    renderer: fakeRenderer(), scene: new T.Scene(), camera: new T.PerspectiveCamera(45, 4/3,.1,500),
    sourceClock: 0, fieldClock: 0, depthScale: .25, renderQuality: 'potato', offscreenPassInterval: 12,
    sourceViewport: new T.Vector2(), opaqueTexelSize: new T.Vector4(),
    sourceViewProjection: new T.Matrix4(), lastDepthVP: new T.Matrix4(), retiredTargets: [],
    graveShadows: shadows, graveShadow: G.createDisabledGraveShadow(), graveMainLight: G.createSourceGraveMainLight(),
    sceneReflection: { inputs: x => x }, graveSlots: { current() {}, pickTargets: [] },
    sourceTimeMaterials: new Set(), scrollableMaterials: new Set(), depthTransparentObjects: new Set(), dynamicAssets: new Map(),
    hiddenDepthObjects: [], transparentCards: [], fieldPickTargets: [], cardModels: { collectTransparentObjects: () => [], updateScene() {} },
    gpuProfile: { measure: (_,f) => f() }, bindingsDirty: true,
  });
}
const doc = data('field-peripherals/field-peripherals');
const programs = data('data/source_field_peripheral_shaders');
const guides = Object.keys(doc.materials).filter(k => doc.materials[k].rule.material_name.includes('Luminous'));
const textured = Object.keys(doc.materials).filter(k => /^MT_PlayableGuide_c001_(near|far)$/.test(doc.materials[k].rule.material_name));
await S.ensureGraveShadersForFormKeys([...guides, ...textured].map(k => doc.materials[k].form_key));
function guideLibrary(texture = new T.Texture({width:8,height:8})) {
  const lib = new CardModelLibrary('field-peripherals', {}, 0, 'field-peripherals.json.gz');
  lib.document = doc;
  for (const k of textured)
    for (const record of Object.values(doc.materials[k].textures)) lib.textures.set(record.image.path, texture);
  return lib;
}
function bitmapIO(t) {
  const images = [];
  const previous = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async (input, opts) => {
    const flipped = (input.orientation === 'flipY') !== (opts?.imageOrientation === 'flipY');
    const bitmap = { width:32, height:32, orientation:flipped ? 'flipY' : 'none', closes:0, close() { this.closes++; this.width = this.height = 0; } };
    images.push(bitmap);
    return bitmap;
  };
  t.after(() => { if (previous) globalThis.createImageBitmap = previous; else delete globalThis.createImageBitmap; });
  const driver = { ...K, isPreferKtx2Enabled: () => false };
  const media = isolated('resources/ResourceMedia', { vue, './TextureBacking': backing, './Ktx2TextureSupport': driver,
    './ResourceLoader': { ...R, managedResourceURL: () => true, resourceFetch: async () => new Response('pixels'),
      resolveManagedKtx2URL: async () => 'compressed' } });
  return { media, driver, images, loader: new media.ResourceTextureLoader() };
}

test('R1 real registered grave sampler keeps every sampler property and version after upload closes the bitmap', async t => {
  const {loader} = bitmapIO(t);
  const tex = await loader.loadAsync('a');
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  S.setSourceFastTextureSampling(true);
  S.setSourceAnisotropy(8);
  const b = board(); b.prepareSourceShaders(0,true);
  const lib = guideLibrary(tex);
  lib.material(textured[0], b.graveInputs());
  S.setSourceAnisotropy(4);
  assert.equal(tex.anisotropy,4);
  tex.onUpdate();
  const snapshot = () => [tex.version,tex.generateMipmaps,tex.minFilter,tex.magFilter,tex.anisotropy];
  const before = snapshot();
  assert.equal(M.getTextureBackingState(tex),'closed');
  S.setSourceAnisotropy(2);
  const active = new T.CanvasTexture({width:16,height:16});
  const cards = Object.assign(Object.create(CardModelRuntime.prototype), {ownedTextures:new Map([['closed',tex],['live',active]])});
  cards.setQuality('high');
  assert.equal(active.anisotropy,16);
  assert.equal(M.getTextureBackingState(active),'canvas');
  assert.equal(M.getTextureBackingState(new T.DataTexture()),'data');
  lib.material(textured[1], b.graveInputs());
  assert.deepEqual(snapshot(),before);
  tex.dispose();
  assert.equal(M.getTextureBackingState(tex),'disposed');
});
test('R2 preload clone survives root disposal and orientation change, late clone re-decodes closed pixel storage', async t => {
  const {loader,media} = bitmapIO(t);
  const done = Promise.withResolvers();
  const root = loader.load('a', done.resolve, undefined, done.reject);
  const clone = root.clone();
  await done.promise;
  root.onUpdate();
  root.dispose();
  assert.equal(clone.image.closes,0);
  clone.flipY = false;
  await tick();
  assert.equal(clone.image.orientation,'none');
  assert.equal(clone.image.closes,0);
  clone.dispose();
  const fresh = await loader.loadAsync('b');
  fresh.onUpdate();
  const late = fresh.clone();
  await tick();
  assert.equal(late.image.width,32);
  assert.equal(fresh.image.width,0);
  assert.notEqual(fresh.source,late.source);
  late.onUpdate();
  assert.equal(late.image.closes,1);
  await media.restoreResourceTextures();
  assert.ok(M.canReuploadTexture(late) && M.canReuploadTexture(fresh));
  const shared = fresh.clone();
  fresh.onUpdate();
  assert.equal(shared.image.closes,0);
  shared.onUpdate();
  assert.equal(shared.image.closes,1);
  await media.restoreResourceTextures();
  assert.equal(shared.image.width,32);
  assert.equal(fresh.image.width,32);
});
test('R3 closed root restores as KTX2 with immutable upload flags, including clones', async t => {
  const {loader,driver,media} = bitmapIO(t);
  const tex = await loader.loadAsync('c');
  tex.onUpdate();
  Object.assign(driver,{isPreferKtx2Enabled:()=>true,hasHardwareKtx2Support:()=>true,isValidKtx2Buffer:()=>true,
    ktx2OrientationMatches:()=>true,parseKtx2Buffer:async()=>new T.CompressedTexture([],16,16)});
  await media.restoreResourceTextures();
  for (const item of [tex,tex.clone()]) {
    assert.equal(M.getTextureBackingState(item),'compressed');
    assert.ok(M.canReuploadTexture(item));
    item.generateMipmaps = item.flipY = true;
    assert.equal(item.generateMipmaps || item.flipY,false);
  }
});
test('R4 warmup builds all variants before upload and never repeats a closed upload', async t => {
  const {loader} = bitmapIO(t);
  const tex = await loader.loadAsync('d'), events = [];
  const lib = { document:{prefabs:{a:{},b:{}}}, textures:new Map([['tex',tex]]),
    create(name) { events.push(name); return {group:new T.Group(),prefab:{},particles:[],dispose(){}}; } };
  const warm = new SourceDuelShaderWarmup();
  const renderer = Object.assign(fakeRenderer(),{info:{},async compileAsync(){},initTexture(x){if(x===tex){events.push('upload');x.onUpdate();}}});
  assert.ok(await warm.prepare(renderer,new T.PerspectiveCamera(),new T.Scene(),[lib],()=>({})));
  assert.deepEqual(events,['a','b','upload']);
  warm.dispose();
});
test('R5 potato far depth is legal, clear restores GL and renderer state, context reset clears again', () => {
  const b = board(), r = b.renderer;
  b.prepareSourceShaders(0,true);
  const target = b.sourceDepthTarget, depth = target.depthTexture;
  assert.deepEqual([target.width,target.height,depth.type,depth.compareFunction,depth.minFilter,depth.magFilter,depth.wrapS,depth.wrapT,depth.generateMipmaps],
    [1,1,T.UnsignedIntType,null,T.NearestFilter,T.NearestFilter,T.ClampToEdgeWrapping,T.ClampToEdgeWrapping,false]);
  assert.deepEqual(r.clears,[[target,1,true,false]]);
  assert.deepEqual(r.state(),[null,2,3,true,false,.4]);
  assert.equal(r.autoClear,true);
  b.prepareSourceShaders(0,true);
  assert.equal(r.clears.length,1);
  b.invalidateFieldCaptures(); b.prepareSourceShaders(0,true);
  assert.equal(r.clears.length,2);
  assert.deepEqual(r.draws,[]);
});
test('R6 both real PlayableGuide Luminous programs bind potato depth and exact texels', () => {
  const b = board(); b.prepareSourceShaders(0,true);
  const inputs = b.graveInputs(), lib = guideLibrary();
  assert.equal(guides.length,2);
  for(const key of guides) {
    const form = programs[doc.materials[key].form_key];
    assert.ok(JSON.stringify(form.passes).includes('_CameraDepthTexture'));
    assert.throws(()=>lib.material(key,{...inputs,textures:{}}),/default texture/);
    const mat = lib.material(key,inputs);
    assert.ok(mat.userData.requiresSceneDepth);
    assert.ok(Object.values(mat.uniforms).some(u=>u.value===b.sourceDepthTarget.depthTexture));
    assert.deepEqual(inputs.vectors._CameraDepthTexture_TexelSize.toArray(),[1,1,1,1]);
  }
});

test('R7 all six native refraction fields bind drawn scene color, refresh after camera/size changes and throttle', async () => {
  await native.ensureNativeFieldPrograms();
  const forms = data('data/source_field_native_programs').forms;
  for (const id of ['006','007','035','038','042','048']) {
    const name = 'Mat_'+id, rules = data('mats/'+name+'/source_materials_near');
    const key = Object.keys(rules).find(k => forms[native.nativeFieldBinding(name,'near',k)?.form]?.scene_color);
    assert.ok(key,name);
    const rule = { ...rules[key], native_field:native.nativeFieldBinding(name,'near',key) };
    const tex = Object.fromEntries(Object.keys(rule.textures).map(k=>[k,new T.Texture({width:4,height:4})]));
    const mat = native.sourceNativeFieldMaterial(rule,tex);
    assert.equal(mat.userData.requiresSceneColor,true,name);
    const b = board();
    b.prepareSourceShaders(0,true);
    assert.equal(b.hasOpaqueCapture,false);
    b.sourceTimeMaterials.add(mat);
    mat.visible = false;
    b.prepareSourceShaders(0);
    assert.equal(b.renderer.draws.length,0);
    mat.visible = true;
    b.prepareSourceShaders(0);
    assert.deepEqual(b.renderer.draws,[b.sourceOpaqueTarget]);
    assert.equal(mat.uniforms.sourceOpaque.value,b.renderer.draws[0].texture);
    assert.deepEqual(mat.uniforms.sourceOpaqueTexelSize.value.toArray(),[1/100,1/75,100,75]);
    b.prepareSourceShaders(0);
    assert.equal(b.renderer.draws.length,1);
    b.camera.position.x += 1;
    b.prepareSourceShaders(0);
    b.renderer.getDrawingBufferSize = v=>v.set(640,480);
    b.prepareSourceShaders(0);
    assert.equal(b.renderer.draws.length,3);
    assert.equal(mat.uniforms.sourceOpaque.value,b.renderer.draws[2].texture);
    mat.dispose();
  }
});
test('R8 black hole arriving after a no-consumer frame forces capture even with an existing RT', async () => {
  const {SourceCardEffectPresentation} = await import('../src/core/renderer/SourceCardEffectPresentation.ts');
  const fx = Object.assign(Object.create(SourceCardEffectPresentation.prototype),{entries:[]});
  const b = board();
  b.cinematics = {cardEffects:fx,blueEyesFinal:{},specialFinal:{}};
  b.prepareSourceShaders(0,true);
  assert.ok(b.sourceOpaqueTarget);
  const view = {materials:[{userData:{requiresSceneColor:true}}],particles:[],trails:[],renderObjects:[]};
  fx.entries.push({name:'Ef04342',view});
  b.prepareSourceShaders(0);
  assert.equal(b.hasOpaqueCapture,true);
  fx.entries.length=0;
  b.prepareSourceShaders(0);
  assert.equal(b.hasOpaqueCapture,false);
  fx.entries.push({name:'Ef04342',view});
  b.prepareSourceShaders(0);
  assert.equal(b.renderer.draws.length,2);
});
test('R9 cinematic stage clears depth once per context then resizes and refreshes before retirement', () => {
  const stage = {scene:new T.Scene(),root:new T.Group(),camera:new T.PerspectiveCamera()};
  const mesh = new T.Mesh();
  mesh.material.userData.requiresSceneDepth = true;
  stage.root.add(mesh);
  const overlay={render(){}}, r=fakeRenderer();
  const fx=Object.assign(Object.create(SourceDuelCinematics.prototype),{
    framebuffer:new T.Vector2(),viewport:new T.Vector2(),entries:[],spines:[],elapsed:0,
    light:G.createSourceGraveMainLight(),shadow:G.createDisabledGraveShadow(),
    stages:new Map([['demo',stage]]),blueEyesFinal:overlay,specialFinal:overlay,phaseBanner:overlay,attack:overlay,
  });
  fx.setQuality('potato'); fx.render(r); fx.render(r);
  assert.equal(r.clears.length,1);
  assert.deepEqual(fx.inputs(stage).vectors._CameraDepthTexture_TexelSize.toArray(),[1,1,1,1]);
  fx.resetDepthInitialization(); fx.render(r);
  assert.equal(r.clears.length,2);
  let retired = 0;
  stage.depth.addEventListener('dispose',()=>retired++);
  fx.setQuality('balanced'); fx.render(r);
  assert.equal(retired,1);
  assert.deepEqual(fx.inputs(stage).vectors._CameraDepthTexture_TexelSize.toArray(),[1/400,1/300,400,300]);
});
test('R10 frozen grave, guide, card and pooled shader rebind before old attachment disposal without advancing clocks', () => {
  const b = board();
  b.prepareSourceShaders(0,true);
  const old = b.sourceDepthTarget, calls = [];
  const mat = guideLibrary().material(guides[0],b.graveInputs());
  const uniform = Object.values(mat.uniforms).find(u=>u.value===old.depthTexture);
  const record = name => scene=>{
    assert.equal(scene.textures._CameraDepthTexture,b.sourceDepthTarget.depthTexture);
    calls.push(name);
  };
  b.graveSlots.current=side=>({refreshSceneInputs:record(side),update(){assert.fail('time advanced');}});
  b.peripherals={refreshSceneInputs:record('guide')};
  b.cardModels.updateScene=record('cards');
  old.addEventListener('dispose',()=>{
    assert.equal(uniform.value,b.sourceDepthTarget.depthTexture);
    calls.push('disposed');
  });
  b.renderQuality='balanced'; b.invalidateFieldCaptures(); b.prepareSourceShaders(0,true);
  assert.deepEqual(calls,['near','far','guide','cards','disposed']);
  b.renderQuality='potato'; b.invalidateFieldCaptures(); b.prepareSourceShaders(0);
  assert.equal(uniform.value,b.sourceDepthTarget.depthTexture);
  assert.equal(uniform.value.image.width,1);
});
test('R11 shadows retain previous RT until bindings refresh, then clear disabled target again on restore', () => {
  const b = board(), order=[];
  b.prepareSourceShaders(0,true);
  const shadow=b.graveShadows;
  shadow.setEnabled(true);
  shadow.target.addEventListener('dispose',()=>order.push('released'));
  shadow.setEnabled(false);
  assert.deepEqual(order,[]);
  b.cardModels.updateScene=()=>order.push('rebound');
  b.invalidateFieldCaptures(); b.prepareSourceShaders(0,true);
  assert.deepEqual(order,['rebound','released']);
  assert.equal(shadow.target.width,1);
  shadow.resetInitialization();
  let count=0; b.renderer.clear=()=>count++;
  shadow.ensureInitialized(b.renderer); shadow.ensureInitialized(b.renderer);
  assert.equal(count,1);
});
test('R12 zero budget clears live systems immediately, resumes visible loops only and preserves control particles',async()=>{
  const {SourceParticles,setParticleQuality}=await import('../src/core/renderer/SourceParticles.ts');
  const sample=data('mats/Mat_006/particles_near').find(p=>p.config.looping && p.config.playOnAwake && !p.config.SubModule?.enabled);
  assert.ok(sample);
  setParticleQuality('high');
  const make = () => new SourceParticles(new T.Group(),new T.Group(),structuredClone(sample),new T.PlaneGeometry(),new T.MeshBasicMaterial());
  const loop=make(),control=make(),stopped=make();
  for (const p of [loop,control,stopped]) { p.play(); p.particles.push({}); }
  control.onBirth=()=>{};
  stopped.stop(true);
  loop.mesh={count:1};
  setParticleQuality('potato');
  assert.equal(loop.mesh.count,0);
  assert.equal(loop.playing,false);
  assert.equal(control.particles.length,1);
  assert.equal(control.playing,true);
  setParticleQuality('high');
  assert.equal(loop.playing,true);
  assert.equal(stopped.playing,false);
  loop.mesh=undefined;
  for (const p of [loop,control,stopped]) p.dispose();
});
test('R13 transcode timeout and abort reject independently and late worker replies are disposed',async()=>{
  const gates=[];
  class Driver {
    workerConfig={etc2Supported:true};
    setTranscoderPath(){} detectSupport(){} dispose(){}
    parse(_,loaded){gates.push(loaded);}
  }
  const k=isolated('resources/Ktx2TextureSupport',{'three/examples/jsm/loaders/KTX2Loader.js':{KTX2Loader:Driver}});
  await k.initKtx2Support({},'/');
  const buf=new ArrayBuffer(8);
  await assert.rejects(k.parseKtx2Buffer(buf,undefined,5),/超时/);
  const ac=new AbortController(),pending=k.parseKtx2Buffer(buf,ac.signal); ac.abort();
  await assert.rejects(pending,{name:'AbortError'});
  const stale=k.parseKtx2Buffer(buf);
  k.disposeKtx2Support();
  await assert.rejects(stale,{name:'AbortError'});
  let freed=0;
  for(const load of gates)load({dispose(){freed++;}});
  assert.equal(freed,3);
});

const root='https://fixtures.invalid/assets/';
function fixture(t,files) {
  const catalog={},calls=[];
  for(const [name,content] of Object.entries(files)) catalog[name]=[Buffer.byteLength(content),createHash('sha256').update(content).digest('hex')];
  R.registerResourceCatalogs({assets:root,runtime:root+'runtime/'},{assets:async()=>catalog,runtime:async()=>({})});
  t.mock.method(globalThis,'fetch',async url=>{
    const name=url.slice(root.length);
    calls.push(name);
    assert.ok(name in files);
    return new Response(files[name]);
  });
  t.after(()=>{R.disposeResourceLoader(); R.setResourceCacheBudget(64); R.setResourceConcurrency(4);});
  return calls;
}
test('R14 8 MiB leased BGM plus pinned CSS and two reactive images converge across repeated trims, release on unmount',async t=>{
  const calls=fixture(t,{bgm:Buffer.alloc(8*1024**2),css:'css',a:'a',b:'b'});
  R.setResourceCacheBudget(8);
  const bgm=await R.acquireResourceObjectURL(root+'bgm');
  const css=await R.resourceObjectURL(root+'css',{pin:true});
  const scope=vue.effectScope(), pulse=vue.ref(0);
  let visible,renders=0;
  scope.run(()=>vue.watchEffect(()=>{
    void pulse.value;
    renders++;
    visible=['a','b'].map(k=>M.resourceImageURL(root+k));
  }));
  for(let i=0;i<50 && !visible.every(Boolean);i++)await delay(5);
  assert.ok(visible.every(Boolean));
  const first=visible;
  for(let i=0;i<8;i++){
    R.trimResourceObjectURLs(0); pulse.value++; await tick();
    assert.deepEqual(visible,first);
  }
  assert.ok(renders>=9);
  assert.deepEqual(calls.sort(),['a','b','bgm','css']);
  scope.stop(); R.trimResourceObjectURLs(0);
  assert.ok(first.every(url=>!R.touchResourceObjectURL(url)));
  assert.ok(R.touchResourceObjectURL(bgm.url) && R.touchResourceObjectURL(css));
  bgm.release();
});
test('R15 module failure preserves cause, cancels queued model work and leaves other consumers of the shared hash alive',async t=>{
  fixture(t,{shared:'{}',queued:'{"value":2}'});
  R.setResourceConcurrency(1);
  const started=Promise.withResolvers(), gate=Promise.withResolvers(),calls=[];
  globalThis.fetch.mock.mockImplementation(async (url,{signal})=>{
    calls.push(url);
    if(url.endsWith('/shared')){started.resolve(signal);await gate.promise;return new Response('{}');}
    return new Response('{"value":2}');
  });
  const old=new AbortController(), stats=R.beginSceneAttempt(old.signal);
  const io=createCardModelIO(old.signal,false);
  const first=io.document(root+'shared');
  const underlying=await started.promise;
  const queued=io.document(root+'queued');
  const fresh=new AbortController(), next=R.beginSceneAttempt(fresh.signal);
  const survivor=createCardModelIO(fresh.signal,false).document(root+'shared');
  await tick();
  assert.equal(R.resourceProgress().queued,1);
  const cause=Error('fixture/missing-mesh');
  const cancelled=Promise.allSettled([first,queued]);
  await assert.rejects(R.trackSceneStep(old,'场地加载完成',Promise.reject(cause)),e=>e.cause===cause && /场地.*missing-mesh/.test(e.message));
  assert.ok((await cancelled).every(x=>x.status==='rejected'));
  assert.equal(underlying.aborted,false);
  gate.resolve();
  assert.deepEqual(await survivor,{});
  assert.deepEqual(calls,[root+'shared']);
  assert.equal(stats.inspect().cancelledReads,2);
  assert.equal(next.inspect().cancelledReads,0);
  assert.notEqual(stats.initAttemptId,next.initAttemptId);
  assert.deepEqual(await createCardModelIO(fresh.signal,false).document(root+'queued'),{value:2});
});
test('R16 attempt counters separate real requests, prepared index, repeated reads and cache hits without rewriting hot entries',async t=>{
  fixture(t,{item:'hello'});
  const ac=new AbortController(), stats=R.beginSceneAttempt(ac.signal);
  const rows=new Map();let puts=0;
  const old=globalThis.caches;
  globalThis.caches={open:async()=>({match:async k=>rows.get(k)?.clone(),put:async(k,r)=>{puts++;rows.set(k,r);},keys:async()=>[]})};
  t.after(()=>{if(old)globalThis.caches=old;else delete globalThis.caches;ac.abort();});
  for(let i=0;i<4;i++)await (await R.resourceFetch(root+'item',{signal:ac.signal})).text();
  R.recordPreparedCacheHits(Array(12287).fill('test'));
  const info=stats.inspect();
  assert.deepEqual([info.logicalReads,info.uniqueHashes,info.networkAttempts,info.diskHits,info.preparedIndexHits,puts],[4,1,1,3,12287,1]);
  assert.deepEqual(info.topRepeatedResources,[{path:root+'item',count:4}]);
  const code=read('src/components/NativeDuelControls.vue');
  const detail=code.slice(code.indexOf('const initDetailText'),code.indexOf('async function prepareStart'));
  const label=new Function('computed','resProgress','props',ts.transpileModule(detail+'\nreturn initDetailText;',{
    compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)(fn=>fn(),{value:{active:3,queued:11,loaded:12287}},
    {appearanceBusy:true,initProgress:{completed:4,total:10}});
  assert.match(label,/核心模块 4 \/ 10.*14 项处理中/);
  assert.doesNotMatch(label,/12287|12301/);
});
test('R17 full, half and quarter cache slots never alias and public faces remain visible only until privacy changes',async t=>{
  const {NativeCardFaces}=await import('../src/core/duel/NativeCardFaces.ts');
  const faces=new NativeCardFaces(true),previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({translate(){},scale(){},drawImage(){}}),toDataURL(){return this.width+'x'+this.height;}})};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document;});
  faces.render=async()=>({});faces.isCompletePrint=()=>true;
  const card={id:'x',code:42,controller:0,location:4,position:1};
  const keys=[];
  for(const scale of [1,.5,.25]){faces.setResolutionScale(scale);keys.push(await faces.getFieldFace(card));}
  assert.equal(new Set(keys).size,3);
  assert.equal(await faces.get(card),keys[0]);
  assert.equal(faces.cache.size,3);
  const original=new T.Texture(),hidden=new T.Texture(),late=new T.Texture(),request=Promise.withResolvers(),seen=[];
  const model=Object.assign(Object.create(CardModelRuntime.prototype),{faceEpoch:1,loaded:true,faceViewer:0,state:{cards:[card]},
    finishes:{enabled:true,refresh(){},finish:()=>1},faces:new Map([['x',{code:42,viewer:0,texture:original}]]),
    library:{document:{unknown_front:'?'},textures:new Map([['?',hidden]])},
    resolver:()=>request.promise,applyFace:(_,tex)=>seen.push(tex),loadCachedTexture:async()=>late});
  model.refreshFaces(); await tick(); assert.equal(seen.at(-1),original);
  card.position=2; model.syncFaces();
  assert.equal(seen.at(-1),hidden);
  request.resolve('old');await tick();
  assert.equal(seen.at(-1),hidden);
  card.position=1; model.refreshFaces();await tick();
  assert.equal(seen.at(-1),late);
});
test('R18 old cinematic face promise cannot replace a newer generation, disposal evicts only the current face',async()=>{
  const a=Promise.withResolvers(), b=Promise.withResolvers(), responses=[a,b];
  const fx=Object.assign(Object.create(SourceDuelCinematics.prototype),{faceGeneration:0,deckGeneration:0,
    faces:new Map(),cutinEnabled:false,input:x=>x,cards:{faceTexture:()=>responses.shift().promise}});
  const old=fx.prepareCard({code:1},true);fx.resetFaceCache();
  const fresh=fx.prepareCard({code:1},true), tex=new T.Texture();
  b.resolve(tex);await fresh;
  a.resolve(new T.Texture());await old;
  assert.equal(fx.faces.get(1).deref(),tex);
  tex.dispose();assert.equal(fx.faces.size,0);
});
test('R19 detached color-reading meshes do not trigger opaque capture and FieldModelLoader.dispose releases orphan caches', async () => {
  const b = board();
  const mat = new T.ShaderMaterial();
  mat.userData.requiresSceneColor = true;
  const group = new T.Group();
  const mesh = new T.Mesh(new T.BoxGeometry(), mat);
  group.add(mesh);
  b.colorReaders = new WeakMap();
  b.registerDynamicAssets(group);
  assert.equal(b.activeColorReader(mat), false);
  b.scene.add(group);
  assert.equal(b.activeColorReader(mat), true);
  b.scene.remove(group);
  assert.equal(b.activeColorReader(mat), false);
  b.unregisterDynamicAssets(group);
  assert.equal(b.colorReaders.has(mat), false);
  mesh.geometry.dispose();
  mat.dispose();

  const { FieldModelLoader } = isolated('renderer/FieldModelLoader', {
    'three/examples/jsm/loaders/OBJLoader.js': { OBJLoader: class {} },
    '../resources/ResourceMedia': M,
    '../resources/ResourceConfig': { assetURL: p => p },
  });
  const loader = new FieldModelLoader(new AbortController().signal);
  let disposedTextures = 0, disposedBuiltin = 0, disposedMaterials = 0, disposedSkins = 0;
  const orphanTex = new T.Texture(); orphanTex.addEventListener('dispose', () => disposedTextures++);
  const builtinTex = new T.Texture(); builtinTex.userData.nativeBuiltin = true; builtinTex.addEventListener('dispose', () => disposedBuiltin++);
  const orphanMat = new T.MeshBasicMaterial({ map: orphanTex }); orphanMat.addEventListener('dispose', () => disposedMaterials++);
  const skinGeom = new T.BufferGeometry(); skinGeom.addEventListener('dispose', () => disposedSkins++);
  loader.textureCache.set('orphan', orphanTex);
  loader.textureCache.set('builtin', builtinTex);
  loader.materialCache.set('mat', orphanMat);
  loader.skinCache.set('skin', Promise.resolve({ geometry: skinGeom, inverses: [] }));
  loader.dispose();
  await tick();
  assert.deepEqual([disposedTextures, disposedBuiltin, disposedMaterials, disposedSkins], [1, 0, 1, 1]);
  assert.equal(loader.textureCache.size + loader.materialCache.size + loader.skinCache.size, 0);
});
