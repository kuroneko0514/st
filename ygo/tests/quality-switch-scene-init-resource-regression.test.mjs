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
    ktx2OrientationMatches:()=>true,parseKtx2Buffer:async()=>new T.CompressedTexture(makeMips(16,16,16,1),16,16,T.RGBA_BPTC_Format)});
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

function buildKtx2HeaderBuffer(width, height, levelCount, orientation = 'rd', extra = {}) {
  const magic = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
  const enc = new TextEncoder();
  const key = enc.encode('KTXorientation\0'), val = enc.encode(orientation + '\0');
  const entryLen = key.length + val.length, padded = (entryLen + 3) & ~3;
  const buf = new ArrayBuffer(80 + 4 + padded), u8 = new Uint8Array(buf), view = new DataView(buf);
  u8.set(magic, 0);
  view.setUint32(20, width, true);
  view.setUint32(24, height, true);
  view.setUint32(28, extra.depth ?? 0, true);
  view.setUint32(32, extra.layerCount ?? 0, true);
  view.setUint32(36, extra.faceCount ?? 1, true);
  view.setUint32(40, levelCount, true);
  view.setUint32(56, 80, true);
  view.setUint32(60, 4 + padded, true);
  view.setUint32(80, entryLen, true);
  u8.set(key, 84);
  u8.set(val, 84 + key.length);
  return buf;
}

function makeMips(w, h, blockBytes, count = 1) {
  const mips = [];
  for (let i = 0; i < count; i++) {
    const mw = Math.max(1, w >> i), mh = Math.max(1, h >> i);
    mips.push({ width: mw, height: mh, data: new Uint8Array(Math.ceil(mw / 4) * Math.ceil(mh / 4) * blockBytes) });
  }
  return mips;
}

test('R20 KTX2 format, extension, and header guard enforces real WebGL2 rules and falls back cleanly to PNG', async t => {
  const badHeader = K.readKtx2Header(buildKtx2HeaderBuffer(136, 214, 8, 'rd'));
  assert.deepEqual([badHeader.width, badHeader.height, badHeader.levelCount, badHeader.rawLevelCount], [136, 214, 8, 8]);
  const desktopCaps = {
    initialized: true, supported: true, astc: false, bptc: true, etc2: false, etc1: false,
    dxt: true, dxtSrgb: true, rgtc: false, pvrtc: false, maxTextureSize: 4096, transcoderPath: './basis/',
  };
  const mobileCaps = { ...desktopCaps, bptc: false, dxt: false, dxtSrgb: false, etc2: true };
  const etc1OnlyCaps = { ...desktopCaps, bptc: false, dxt: false, dxtSrgb: false, etc1: true, etc2: false };
  const dxtNoSrgbCaps = { ...desktopCaps, bptc: false, dxt: true, dxtSrgb: false };
  assert.equal(K.isKtx2HeaderIncompatible(badHeader, desktopCaps), true);
  assert.equal(K.isKtx2HeaderIncompatible(badHeader, mobileCaps), false);
  const goodHeader = K.readKtx2Header(buildKtx2HeaderBuffer(512, 512, 10, 'rd'));
  assert.equal(K.isKtx2HeaderIncompatible(goodHeader, desktopCaps), false);
  assert.equal(K.isKtx2HeaderIncompatible(goodHeader, dxtNoSrgbCaps, T.SRGBColorSpace), true);
  assert.equal(K.isKtx2HeaderIncompatible(goodHeader, dxtNoSrgbCaps, T.NoColorSpace), false);
  assert.equal(K.isKtx2HeaderIncompatible(K.readKtx2Header(buildKtx2HeaderBuffer(8192, 512, 1, 'rd')), desktopCaps), true);
  assert.equal(K.isKtx2HeaderIncompatible(K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 1, 'rd', { faceCount: 6 })), desktopCaps), true);
  assert.equal(K.isKtx2HeaderIncompatible(K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 1, 'rd', { layerCount: 2 })), desktopCaps), true);
  assert.equal(K.isKtx2HeaderIncompatible(K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 1, 'rd', { depth: 2 })), desktopCaps), true);

  // Post-transcode validation catches non-4-aligned BC7/S3TC, mismatched headers/mips, unknown formats, and GPU ext gaps
  const badBc7 = new T.CompressedTexture(makeMips(136, 214, 16, 8), 136, 214, T.RGBA_BPTC_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(badBc7, badHeader, desktopCaps), false);
  const badDxt = new T.CompressedTexture(makeMips(205, 215, 16, 8), 205, 215, T.RGBA_S3TC_DXT5_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(badDxt, null, desktopCaps), false);
  const goodBc7 = new T.CompressedTexture(makeMips(512, 512, 16, 10), 512, 512, T.RGBA_BPTC_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(goodBc7, goodHeader, desktopCaps), true);
  const goodNonPot4Aligned = new T.CompressedTexture(makeMips(88, 232, 16, 8), 88, 232, T.RGBA_BPTC_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(goodNonPot4Aligned, null, desktopCaps), true);
  // Single-mip padded Basis output (136x214 header -> 136x216 mip0) stays legal
  const singleMipHeader = K.readKtx2Header(buildKtx2HeaderBuffer(136, 214, 1, 'rd'));
  const paddedSingleBc7 = new T.CompressedTexture(makeMips(136, 216, 16, 1), 136, 216, T.RGBA_BPTC_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(paddedSingleBc7, singleMipHeader, desktopCaps), true);
  // Header/mip inconsistencies & unknown/unvalidated formats rejected
  const header16 = K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 1, 'rd'));
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture(makeMips(8, 8, 16, 1), 8, 8, T.RGBA_BPTC_Format), header16, desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture(makeMips(16, 16, 16, 2), 16, 16, T.RGBA_BPTC_Format), K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 3, 'rd')), desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture(makeMips(16, 16, 16, 2), 16, 16, T.RGBA_BPTC_Format), header16, desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture(makeMips(16, 16, 16, 2), 16, 16, T.RGBA_BPTC_Format), K.readKtx2Header(buildKtx2HeaderBuffer(16, 16, 0, 'rd')), desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([], 16, 16, T.RGBA_BPTC_Format), null, desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([{ width: 16, height: 16, data: new Uint8Array(1) }], 16, 16, T.RGBA_ASTC_6x6_Format), null, { ...mobileCaps, astc: true }), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([{ width: 16, height: 16, data: new Uint8Array(1) }], 16, 16, T.RGBA_PVRTC_4BPPV1_Format), null, { ...mobileCaps, pvrtc: true }), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([{ width: 16, height: 16, data: new Uint8Array(1) }], 16, 16, T.RGBAFormat), null, desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([{ width: 16, height: 16, data: new Uint8Array(16 * 16 * 4) }], 16, 16, T.RGBAFormat), header16, desktopCaps), true);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([{ width: 8, height: 8, data: new Uint8Array(12) }], 8, 8, T.RGBA_BPTC_Format), null, desktopCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(new T.CompressedTexture([
    { width: 16, height: 16, data: new Uint8Array(256) },
    { width: 12, height: 8, data: new Uint8Array(96) },
  ], 16, 16, T.RGBA_BPTC_Format), null, desktopCaps), false);
  // Real Three.js GPU extension rules: ETC1 requires WEBGL_compressed_texture_etc (ETC2); S3TC sRGB requires s3tc_srgb
  const etc1Tex = new T.CompressedTexture(makeMips(16, 16, 8, 1), 16, 16, T.RGB_ETC1_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(etc1Tex, null, etc1OnlyCaps), false);
  assert.equal(K.isKtx2TextureUploadCompatible(etc1Tex, null, mobileCaps), true);
  const dxt5Tex = new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_S3TC_DXT5_Format);
  assert.equal(K.isKtx2TextureUploadCompatible(dxt5Tex, null, dxtNoSrgbCaps, T.SRGBColorSpace), false);
  assert.equal(K.isKtx2TextureUploadCompatible(dxt5Tex, null, dxtNoSrgbCaps, T.NoColorSpace), true);
  assert.equal(K.isKtx2TextureUploadCompatible(dxt5Tex, null, desktopCaps, T.SRGBColorSpace), true);

  // initKtx2Support rejects ETC1-only renderer without ETC2 extension and records dxtSrgb accurately
  class ExtDriver {
    constructor(cfg) { this.workerConfig = cfg; }
    setTranscoderPath() {} detectSupport() {} dispose() {}
    parse() {}
  }
  const kIso = isolated('resources/Ktx2TextureSupport', {
    'three/examples/jsm/loaders/KTX2Loader.js': {
      KTX2Loader: class extends ExtDriver { constructor() { super({ etc1Supported: true, etc2Supported: false, dxtSupported: true }); } },
    },
  });
  const capsNoSrgb = await kIso.initKtx2Support({
    extensions: { has: name => name === 'WEBGL_compressed_texture_etc1' || name === 'WEBGL_compressed_texture_s3tc' },
    capabilities: { maxTextureSize: 4096 },
  }, '/');
  assert.deepEqual([capsNoSrgb.etc1, capsNoSrgb.etc2, capsNoSrgb.dxt, capsNoSrgb.dxtSrgb, capsNoSrgb.maxTextureSize], [false, false, true, false, 4096]);
  kIso.disposeKtx2Support();

  // End-to-end ResourceTextureLoader: (1) pre-transcode header reject skips parse completely; (2) post-transcode DXT+sRGB mismatch disposes & falls back to PNG
  const { media } = bitmapIO(t);
  let parseCalls = 0, disposedBad = 0;
  const badBuf = buildKtx2HeaderBuffer(136, 214, 8, 'rd');
  const srgbBuf = buildKtx2HeaderBuffer(16, 16, 1, 'rd');
  K.setKtx2TestDriver({
    capabilities: { astc: false, bptc: false, etc2: false, dxt: true, dxtSrgb: false },
    parse: async () => {
      parseCalls++;
      const ct = new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_S3TC_DXT5_Format);
      ct.addEventListener('dispose', () => disposedBad++);
      return ct;
    },
  });
  t.after(() => K.setKtx2TestDriver(null));
  const media2 = isolated('resources/ResourceMedia', {
    vue, './TextureBacking': backing, './Ktx2TextureSupport': K,
    './ResourceLoader': {
      ...R,
      managedResourceURL: () => true,
      resolveManagedKtx2URL: async u => u.replace(/\.png$/, '.ktx2'),
      resourceFetch: async url => {
        if (url.endsWith('chain-number-1.ktx2')) return new Response(badBuf);
        if (url.endsWith('field-srgb.ktx2')) return new Response(srgbBuf);
        return new Response('png-bytes');
      },
    },
  });
  const texPreReject = await new media2.ResourceTextureLoader().setDecodeFlipY(false).loadAsync('https://example.test/chain-number-1.png');
  assert.equal(parseCalls, 0, 'pre-transcode header reject must skip Basis transcoding');
  assert.equal(Boolean(texPreReject.isCompressedTexture), false);
  assert.equal(texPreReject.image.width, 32);

  // sRGB target without dxtSrgb also rejects cleanly before/after transcode and falls back to PNG
  const loaderSrgb = new media2.ResourceTextureLoader().setDecodeFlipY(false);
  const doneSrgb = Promise.withResolvers();
  const texSrgb = loaderSrgb.load('https://example.test/field-srgb.png', doneSrgb.resolve, undefined, doneSrgb.reject);
  texSrgb.colorSpace = T.SRGBColorSpace;
  await doneSrgb.promise;
  assert.equal(Boolean(texSrgb.isCompressedTexture), false);
  assert.equal(texSrgb.image.width, 32);
  // Post-transcode reject when texture colorSpace is only revealed via compressed texture's own colorSpace
  K.setKtx2TestDriver({
    capabilities: { astc: false, bptc: false, etc2: false, dxt: true, dxtSrgb: false },
    parse: async () => {
      parseCalls++;
      const ct = new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_S3TC_DXT5_Format);
      ct.colorSpace = T.SRGBColorSpace;
      ct.addEventListener('dispose', () => disposedBad++);
      return ct;
    },
  });
  const texPostReject = await new media2.ResourceTextureLoader().setDecodeFlipY(false).loadAsync('https://example.test/field-srgb.png');
  assert.equal(parseCalls, 1);
  assert.equal(disposedBad, 1);
  assert.equal(Boolean(texPostReject.isCompressedTexture), false);
  assert.equal(media2.inspectKtx2().hits, 0);
  void media;
  texPreReject.dispose();
  texSrgb.dispose();
  texPostReject.dispose();
});

test('R21 shared-Source KTX2 upload lock, CardModelRuntime/NativeField guards, callback chaining, and flipY-conflict clone isolation', async t => {
  S.setSourceFastTextureSampling(true);
  S.setSourceAnisotropy(8);
  const b = board(); b.prepareSourceShaders(0, true);
  const comp = new T.CompressedTexture(makeMips(16, 16, 16, 5), 16, 16, T.RGBA_BPTC_Format);
  const target = new T.Texture();
  target.colorSpace = T.NoColorSpace;
  target.wrapS = target.wrapT = T.RepeatWrapping;
  target.minFilter = T.LinearMipmapLinearFilter;
  target.magFilter = T.LinearFilter;
  let customUpdates = 0;
  target.onUpdate = () => { customUpdates++; };
  // P2-2: applying twice must preserve original onUpdate callback
  K.applyCompressedTextureToTarget(comp, target, true);
  K.applyCompressedTextureToTarget(comp, target, true);

  // Clone BEFORE GPU upload shares the same THREE.Source (real Three.js WebGLTextures cache-hit scenario)
  const sharedClone = target.clone();
  assert.equal(sharedClone.source, target.source);
  assert.equal(sharedClone.version, 2, 'clone should only run compressed upgrade once (not double-wrapped)');

  const lib = guideLibrary(target);
  lib.material(textured[0], b.graveInputs());
  // Register sharedClone in SourceGraveMaterial too
  const cloneLib = guideLibrary(sharedClone);
  cloneLib.material(textured[1], b.graveInputs());

  // Before GPU upload: anisotropy can still adjust freely
  S.setSourceAnisotropy(4);
  assert.equal(target.anisotropy, 4);
  assert.equal(sharedClone.anisotropy, 4);

  // Upload ONLY root (Three.js WebGLTextures cache hit skips sharedClone.onUpdate!)
  target.onUpdate(target);
  assert.equal(customUpdates, 1, 'preserved custom onUpdate must fire');
  assert.equal(backing.isTextureUploaded(target), true);
  assert.equal(backing.isTextureUploaded(sharedClone), true, 'shared THREE.Source clone must inherit upload lock');
  assert.equal(backing.canMutateTextureAnisotropy(sharedClone), false);

  const snap = x => [x.version, x.anisotropy, x.minFilter, x.generateMipmaps];
  const beforeRoot = snap(target), beforeClone = snap(sharedClone);
  for (const next of [2, 8, 4, 2, 8]) S.setSourceAnisotropy(next);
  // CardModelRuntime.setQuality must also obey canMutateTextureAnisotropy
  const cards = Object.assign(Object.create(CardModelRuntime.prototype), {
    ownedTextures: new Map([['root', target], ['clone', sharedClone]]),
  });
  cards.setQuality('high');
  assert.deepEqual(snap(target), beforeRoot);
  assert.deepEqual(snap(sharedClone), beforeClone);

  // P1-4B: SourceNativeFieldMaterial must not clone an already-uploaded compressed texture solely for anisotropy change
  await native.ensureNativeFieldPrograms();
  const matRules = data('mats/Mat_006/source_materials_near');
  const matKey = Object.keys(matRules).find(k => {
    const binding = native.nativeFieldBinding('Mat_006', 'near', k);
    return binding?.sampler_states && Object.values(binding.sampler_states).some(s => !s.comparison && s.m_WrapU === 0 && s.m_WrapV === 0 && s.m_FilterMode !== 0);
  });
  assert.ok(matKey);
  const rule = { ...matRules[matKey], native_field: native.nativeFieldBinding('Mat_006', 'near', matKey) };
  S.setSourceAnisotropy(2);
  const texMap = Object.fromEntries(Object.keys(rule.textures).map(k => [k, target]));
  const nativeMat = native.sourceNativeFieldMaterial(rule, texMap);
  const boundTextures = Object.values(nativeMat.uniforms).map(u => u.value).filter(v => v?.isTexture);
  assert.ok(boundTextures.length > 0 && boundTextures.every(v => v === target), 'must reuse uploaded KTX2 base without anisotropy clone');
  nativeMat.dispose();

  // Disposing one clone must NOT unlock the surviving shared-Source root
  sharedClone.dispose();
  assert.equal(backing.isTextureUploaded(target), true);
  assert.equal(backing.canMutateTextureAnisotropy(target), false);

  // Context loss/restore unlocks both Texture and Source
  backing.resetUploadedTextures();
  assert.equal(backing.isTextureUploaded(target), false);
  S.setSourceAnisotropy(8);
  assert.equal(target.anisotropy, 8);
  target.dispose();

  // P1-4C: pre-load clone with opposite flipY detaches to independent PNG decode instead of silent upside-down KTX2
  const { media } = bitmapIO(t);
  const ktxRd = buildKtx2HeaderBuffer(16, 16, 1, 'rd');
  K.setKtx2TestDriver({
    capabilities: { astc: false, bptc: true, etc2: false, dxt: false, dxtSrgb: false },
    parse: async () => new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_BPTC_Format),
  });
  t.after(() => K.setKtx2TestDriver(null));
  const mediaFlip = isolated('resources/ResourceMedia', {
    vue, './TextureBacking': backing, './Ktx2TextureSupport': K,
    './ResourceLoader': {
      ...R,
      managedResourceURL: () => true,
      resolveManagedKtx2URL: async u => u.replace(/\.png$/, '.ktx2'),
      resourceFetch: async u => u.endsWith('.ktx2') ? new Response(ktxRd) : new Response('png-bytes'),
    },
  });
  const doneRoot = Promise.withResolvers();
  const root = new mediaFlip.ResourceTextureLoader().setDecodeFlipY(false).load('https://example.test/orient.png', doneRoot.resolve, undefined, doneRoot.reject);
  const flippedClone = root.clone();
  flippedClone.flipY = true;
  await doneRoot.promise;
  for (let i = 0; i < 20 && !flippedClone.image; i++) await delay(5);
  assert.equal(Boolean(root.isCompressedTexture), true);
  assert.equal(Boolean(flippedClone.isCompressedTexture), false, 'opposite-flipY clone must not be forced into root KTX2');
  assert.equal(flippedClone.image?.orientation, 'flipY');
  assert.notEqual(flippedClone.source, root.source);
  // Verify post-load clone from ResourceTextureLoader does not double-run applyCompressedTextureToTarget (P2-2)
  const postLoadClone = root.clone();
  assert.equal(postLoadClone.source, root.source);
  assert.equal(postLoadClone.version, 2, 'ResourceTextureLoader post-load compressed clone must only upgrade once');
  postLoadClone.dispose();
  void media;
  flippedClone.dispose();
  root.dispose();
});

test('R22 all 5 DuelChain prefabs and ChainSpot sprites disable KTX2 (via createCardModelIO + restore) and lock fixed sampling across quality switches', async t => {
  const cinDoc = data('duel-presentation/cinematics');
  const spotDoc = data('duel-presentation/chain-spots');
  const chainPrefabs = ['DuelChainStack01', 'DuelChainStack02', 'DuelChainResolve01', 'DuelChainResolve02', 'DuelChainResolve03'];
  const seen = new Map();
  const dummyGeometry = {
    coordinates: 'Unity local; no additional mirroring applied',
    vertex_count: 3,
    attributes: {
      position: [[0, 0, 0], [1, 0, 0], [0, 1, 0]],
      normal: [[0, 0, 1], [0, 0, 1], [0, 0, 1]],
      uv0: [[0, 0], [1, 0], [0, 1]],
    },
    index: [0, 1, 2],
    groups: [{ start: 0, count: 3, materialIndex: 0 }],
  };
  const makeIo = () => ({
    async document(url) {
      if (url.endsWith('cinematics.json')) return cinDoc;
      if (url.endsWith('chain-spots.json')) return spotDoc;
      return dummyGeometry;
    },
    async texture(url, flipY, options) {
      seen.set(url, { flipY, allowKtx2: options?.allowKtx2 ?? true });
      const tex = new T.Texture({ width: 16, height: 16 });
      tex.flipY = flipY;
      return tex;
    },
  });
  S.setSourceFastTextureSampling(true);
  S.setSourceAnisotropy(8);

  // Full 5 Chain prefabs (no cropping to Stack01 only)
  const cinLib = new CardModelLibrary('/duel-presentation', makeIo(), 0, 'cinematics.json');
  cinLib.selectDocument = d => {
    const selectedPrefabs = Object.fromEntries(chainPrefabs.map(name => [name, d.prefabs[name]]));
    const matKeys = new Set();
    for (const prefab of Object.values(selectedPrefabs)) {
      for (const r of prefab.renderers) for (const k of r.materials) matKeys.add(k);
      for (const s of prefab.sprites) for (const k of s.materials) matKeys.add(k);
      for (const sys of prefab.systems) for (const k of sys.materials) matKeys.add(k);
    }
    return {
      ...d,
      prefabs: selectedPrefabs,
      materials: Object.fromEntries(Object.entries(d.materials).filter(([k]) => matKeys.has(k))),
    };
  };
  await cinLib.load();
  const b = board(); b.prepareSourceShaders(0, true);
  let protectedSlots = 0;
  const digitTex = cinLib.textures.get(cinDoc.chain_digits[1].image);
  assert.ok(digitTex && digitTex.userData.fixedSpriteSampling === true);
  const snapshots = new Map();
  for (const name of chainPrefabs) {
    const view = cinLib.create(name, b.graveInputs());
    for (const sprite of cinDoc.prefabs[name].sprites) {
      protectedSlots++;
      const img = typeof sprite.image === 'string' ? sprite.image : sprite.image?.path;
      if (img === cinDoc.unknown_front) {
        const node = view.objects.get(sprite.node);
        assert.ok(node, `${name}:${sprite.node} node must exist`);
        view.setSprite(node, cinDoc.chain_digits[1]);
      } else {
        assert.equal(seen.get('/duel-presentation/' + img)?.allowKtx2, false, `${name}:${img} must disable KTX2`);
        const tex = cinLib.textures.get(img);
        assert.equal(tex.userData.fixedSpriteSampling, true);
        assert.equal(tex.generateMipmaps, false);
        assert.equal(tex.minFilter, T.LinearFilter);
        assert.equal(tex.anisotropy, 1);
        snapshots.set(img, [tex.version, tex.minFilter, tex.generateMipmaps, tex.anisotropy]);
      }
    }
    for (const next of [2, 4, 8, 2, 8]) S.setSourceAnisotropy(next);
    view.dispose();
  }
  for (const [img, before] of snapshots) {
    const tex = cinLib.textures.get(img);
    assert.deepEqual([tex.version, tex.minFilter, tex.generateMipmaps, tex.anisotropy], before);
  }
  assert.equal(seen.get('/duel-presentation/' + cinDoc.unknown_front)?.allowKtx2, true);
  cinLib.dispose();

  // ChainSpot library
  const spotLib = new CardModelLibrary('/duel-presentation', makeIo(), 1, 'chain-spots.json');
  await spotLib.load();
  for (const sprite of spotDoc.prefabs.ChainSpot.sprites) {
    protectedSlots++;
    const img = typeof sprite.image === 'string' ? sprite.image : sprite.image?.path;
    assert.equal(seen.get('/duel-presentation/' + img)?.allowKtx2, false);
    assert.equal(spotLib.textures.get(img).userData.fixedSpriteSampling, true);
  }
  assert.equal(protectedSlots, 194, 'must cover all 194 Chain + ChainSpot sprite slots');
  spotLib.dispose();

  // Verify real createCardModelIO forwards { allowKtx2: false } and survives context restore as PNG
  const ktxBuf = buildKtx2HeaderBuffer(16, 16, 1, 'rd');
  const pngBytes = new Uint8Array([1, 2, 3, 4]);
  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  const ioRoot = 'https://chain-io.invalid/assets/';
  R.registerResourceCatalogs(
    { assets: ioRoot, runtime: ioRoot + 'runtime/' },
    {
      assets: async () => ({
        'duel-presentation/sprites/protected.png': [pngBytes.byteLength, sha(pngBytes)],
        'ktx2/duel-presentation/sprites/protected.ktx2': [ktxBuf.byteLength, sha(new Uint8Array(ktxBuf))],
      }),
      runtime: async () => ({}),
    },
    [{ prefix: 'ktx2/', root: ioRoot + 'releases/ktx2/' }],
  );
  t.after(() => R.disposeResourceLoader());
  const prevBitmap = globalThis.createImageBitmap;
  globalThis.createImageBitmap = async () => ({
    width: 32, height: 32, closes: 0,
    close() { this.closes++; this.width = this.height = 0; },
  });
  t.after(() => { if (prevBitmap) globalThis.createImageBitmap = prevBitmap; else delete globalThis.createImageBitmap; });
  t.mock.method(globalThis, 'fetch', async url => new Response(String(url).endsWith('.ktx2') ? ktxBuf : pngBytes));
  let ktxCalls = 0;
  K.setPreferKtx2(true);
  K.setKtx2TestDriver({
    capabilities: { astc: false, bptc: true, etc2: false, dxt: false, dxtSrgb: false },
    parse: async () => { ktxCalls++; return new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_BPTC_Format); },
  });
  t.after(() => K.setKtx2TestDriver(null));
  const realIo = createCardModelIO(undefined, false);
  const pngTex = await realIo.texture(ioRoot + 'duel-presentation/sprites/protected.png', false, { allowKtx2: false });
  assert.equal(ktxCalls, 0);
  assert.equal(Boolean(pngTex.isCompressedTexture), false);
  pngTex.onUpdate();
  assert.equal(backing.getTextureBackingState(pngTex), 'closed');
  await M.restoreResourceTextures();
  assert.equal(ktxCalls, 0);
  assert.equal(Boolean(pngTex.isCompressedTexture), false);
  assert.equal(pngTex.image.width, 32);
  assert.equal(backing.canReuploadTexture(pngTex), true);
  pngTex.dispose();
});

test('R23 filtered DuelChain shader warmup handles pre-closed bitmaps, second pass, reverse filter, and deferOverlayTextures', async t => {
  const { loader } = bitmapIO(t);
  const d0 = await loader.loadAsync('d0'), d1 = await loader.loadAsync('d1'), other = await loader.loadAsync('other');
  // Pre-close d0 BEFORE warmup starts to prove closed bitmaps are never re-uploaded
  d0.onUpdate();
  assert.equal(backing.getTextureBackingState(d0), 'closed');

  const uploaded = [];
  const lib = {
    document: {
      prefabs: { DuelChainStack01: {}, SummonFusion01: {} },
      chain_digits: [{ image: 'digits/0.png' }, { image: 'digits/1.png' }],
    },
    textures: new Map([['digits/0.png', d0], ['digits/1.png', d1], ['other.png', other]]),
    create() { return { group: new T.Group(), prefab: {}, materials: [], particles: [], trails: [], dispose() {} }; },
  };
  const renderer = Object.assign(fakeRenderer(), {
    info: {},
    async compileAsync() {},
    initTexture(x) { uploaded.push(x); x.onUpdate?.(); },
  });

  // Pass 1: DuelChain filter uploads open d1, skips pre-closed d0 and unrelated other
  const warm1 = new SourceDuelShaderWarmup();
  assert.ok(await warm1.prepare(
    renderer, new T.PerspectiveCamera(), new T.Scene(), [], () => ({}), [lib], (_, s) => s, [],
    { compactViews: true, skipOverlayOffscreen: true, prefabFilter: (_l, name) => name.startsWith('DuelChain') },
  ));
  const trackedUploads = () => uploaded.filter(x => [d0, d1, d2, other].includes(x));
  assert.deepEqual(uploaded.filter(x => [d0, d1, other].includes(x)), [d1]);
  assert.equal(backing.getTextureBackingState(d1), 'closed');
  warm1.dispose();

  // Pass 2: second independent warmup must NOT re-upload now-closed d0 or d1
  const warm2 = new SourceDuelShaderWarmup();
  assert.ok(await warm2.prepare(
    renderer, new T.PerspectiveCamera(), new T.Scene(), [], () => ({}), [lib], (_, s) => s, [],
    { compactViews: true, skipOverlayOffscreen: true, prefabFilter: (_l, name) => name.startsWith('DuelChain') },
  ));
  assert.deepEqual(uploaded.filter(x => [d0, d1, other].includes(x)), [d1]);
  warm2.dispose();

  // Reverse filter (excludes DuelChain) and deferOverlayTextures=true must not upload chain_digits
  const d2 = await loader.loadAsync('d2');
  lib.document.chain_digits.push({ image: 'digits/2.png' });
  lib.textures.set('digits/2.png', d2);
  const warmRev = new SourceDuelShaderWarmup();
  assert.ok(await warmRev.prepare(
    renderer, new T.PerspectiveCamera(), new T.Scene(), [], () => ({}), [lib], (_, s) => s, [],
    { compactViews: true, skipOverlayOffscreen: true, prefabFilter: (_l, name) => !name.startsWith('DuelChain') },
  ));
  assert.deepEqual(trackedUploads(), [d1], 'reverse filter excluding DuelChain must not force chain_digits upload');
  warmRev.dispose();

  const warmDeferred = new SourceDuelShaderWarmup();
  assert.ok(await warmDeferred.prepare(
    renderer, new T.PerspectiveCamera(), new T.Scene(), [], () => ({}), [lib], (_, s) => s, [],
    { compactViews: true, skipOverlayOffscreen: true, deferOverlayTextures: true, prefabFilter: (_l, name) => name.startsWith('DuelChain') },
  ));
  assert.deepEqual(trackedUploads(), [d1], 'deferOverlayTextures must not eagerly upload chain_digits');
  warmDeferred.dispose();

  d0.dispose(); d1.dispose(); d2.dispose(); other.dispose();
});

test('R24 post-load KTX2 clone flipY=true de-escalates to upright PNG (PhaseButton/Exodia/CinematicMesh) while keeping root KTX2 intact', async t => {
  const { media } = bitmapIO(t);
  const ktxRd = buildKtx2HeaderBuffer(16, 16, 1, 'rd');
  const ktxRu = buildKtx2HeaderBuffer(16, 16, 1, 'ru');
  K.setKtx2TestDriver({
    capabilities: { astc: false, bptc: true, etc2: false, dxt: false, dxtSrgb: false },
    parse: async () => new T.CompressedTexture(makeMips(16, 16, 16, 1), 16, 16, T.RGBA_BPTC_Format),
  });
  t.after(() => K.setKtx2TestDriver(null));
  const mediaPost = isolated('resources/ResourceMedia', {
    vue, './TextureBacking': backing, './Ktx2TextureSupport': K,
    './ResourceLoader': {
      ...R,
      managedResourceURL: () => true,
      resolveManagedKtx2URL: async u => u.replace(/\.png$/, '.ktx2'),
      resourceFetch: async u => {
        if (u.endsWith('upright.ktx2')) return new Response(ktxRu);
        if (u.endsWith('.ktx2')) return new Response(ktxRd);
        return new Response('png-bytes');
      },
    },
  });

  // 1) 'rd' KTX2 (bakedFlipY=false): post-load clone sets flipY=true -> clone de-escalates to upright ImageBitmap, root stays KTX2!
  const root = await new mediaPost.ResourceTextureLoader().setDecodeFlipY(false).loadAsync('https://example.test/phase-atlas.png');
  assert.equal(Boolean(root.isCompressedTexture), true);
  assert.equal(root.flipY, false);
  const phaseClone = root.clone();
  assert.equal(Boolean(phaseClone.isCompressedTexture), true);
  phaseClone.flipY = true;
  assert.equal(Boolean(phaseClone.isCompressedTexture), false, 'post-load flipY=true on rd KTX2 clone must de-escalate to PNG');
  assert.equal(phaseClone.flipY, true);
  assert.notEqual(phaseClone.source, root.source);
  for (let i = 0; i < 20 && !phaseClone.image; i++) await delay(5);
  assert.equal(phaseClone.image?.orientation, 'flipY');
  assert.equal(Boolean(root.isCompressedTexture), true, 'shared root must remain KTX2 untouched');
  assert.equal(root.flipY, false);
  // Context restore must keep phaseClone upright PNG (never reverting to 'rd' KTX2)
  phaseClone.onUpdate?.();
  assert.equal(backing.getTextureBackingState(phaseClone), 'closed');
  await mediaPost.restoreResourceTextures();
  assert.equal(Boolean(phaseClone.isCompressedTexture), false);
  assert.equal(phaseClone.flipY, true);
  assert.equal(phaseClone.image?.orientation, 'flipY');

  // 2) 'ru' KTX2 (bakedFlipY=true): same-orientation flipY=true must remain KTX2 with flipY=false (zero WebGL2 warning)
  const uprightRoot = await new mediaPost.ResourceTextureLoader().setDecodeFlipY(true).loadAsync('https://example.test/upright.png');
  assert.equal(Boolean(uprightRoot.isCompressedTexture), true);
  uprightRoot.flipY = true;
  assert.equal(Boolean(uprightRoot.isCompressedTexture), true, 'same-orientation flipY=true on ru KTX2 must stay compressed');
  assert.equal(uprightRoot.flipY, false);

  // 3) CardModelLibrary models.json disables KTX2 for PhaseButton_c001's exclusive atlas while keeping library.textures flipY=false
  const modelsDoc = data('duel-presentation/models');
  const seen = new Map();
  const dummyGeometry = {
    coordinates: 'Unity local; no additional mirroring applied',
    vertex_count: 3,
    attributes: { position: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], normal: [[0, 0, 1], [0, 0, 1], [0, 0, 1]], uv0: [[0, 0], [1, 0], [0, 1]] },
    index: [0, 1, 2],
    groups: [{ start: 0, count: 3, materialIndex: 0 }],
  };
  const modelsLib = new CardModelLibrary('/duel-presentation', {
    async document(url) { return url.endsWith('models.json') ? modelsDoc : dummyGeometry; },
    async texture(url, flipY, options) {
      seen.set(url, { flipY, allowKtx2: options?.allowKtx2 ?? true });
      const tex = new T.Texture({ width: 16, height: 16 });
      tex.flipY = flipY;
      return tex;
    },
  }, 0, 'models.json');
  modelsLib.selectDocument = d => {
    const keepPrefabs = { PhaseButton_c001: d.prefabs.PhaseButton_c001, fxp_hit_guard_001: d.prefabs.fxp_hit_guard_001 };
    const matKeys = new Set();
    for (const p of Object.values(keepPrefabs)) {
      for (const r of p.renderers ?? []) for (const k of r.materials ?? []) matKeys.add(k);
      for (const s of p.systems ?? []) for (const k of s.materials ?? []) matKeys.add(k);
    }
    return { ...d, prefabs: keepPrefabs, materials: Object.fromEntries(Object.entries(d.materials).filter(([k]) => matKeys.has(k))) };
  };
  await modelsLib.load();
  const phaseAtlas = 'shared/20/20d97f1130e4492581b870f3b85a2226a9731eb4256f7d6a1bcdc138be57ae8e.png';
  const sharedFx = 'shared/d0/d0fb55b22cf2ca0488497f2b25e99ae529aba7fa8c57b3d7615efd7b5c24746a.png';
  assert.equal(seen.get('/duel-presentation/' + phaseAtlas)?.allowKtx2, false);
  assert.equal(seen.get('/duel-presentation/' + phaseAtlas)?.flipY, false);
  assert.equal(seen.get('/duel-presentation/' + sharedFx)?.allowKtx2, true);
  modelsLib.dispose();
  void media;
  phaseClone.dispose();
  root.dispose();
  uprightRoot.dispose();
});
