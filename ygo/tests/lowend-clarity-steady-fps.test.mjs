import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import * as T from 'three';
import ts from 'typescript';
import { parse, compileStyle, compileScript, compileTemplate } from 'vue/compiler-sfc';

// Run on stock Node 24 as well as the project's --experimental-transform-types runner.
const src = new URL('../src/', import.meta.url).href;
registerHooks({
  resolve(name, context, next) {
    try { return next(name, context); } catch (error) {
      if (name.startsWith('.') && !/\.[a-z]+$/i.test(name)) return next(name + '.ts', context);
      throw error;
    }
  },
  load(url, context, next) {
    if (!url.startsWith(src) || !url.endsWith('.ts')) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), {mode:'transform', sourceUrl:url});
    return {format:'module', source, shortCircuit:true};
  },
});
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const prefs = await import('../src/core/duel/DuelPreferences.ts');
const { NativeCardFaces } = await import('../src/core/duel/NativeCardFaces.ts');
const { CardModelRuntime } = await import('../src/core/cards/CardModelRuntime.ts');
const { SourceHandInteraction } = await import('../src/core/cards/SourceHandInteraction.ts');
const { SourceMonsterStatus } = await import('../src/core/renderer/SourceMonsterStatus.ts');
const { trackCardTexture, bindCardTexture } = await import('../src/core/cards/CardModelLibrary.ts');
const win = { devicePixelRatio: 3, location: { search: '' } };
function renderer(name, imports = {}) {
  const out = {};
  const js = ts.transpileModule(read('src/core/renderer/' + name + '.ts'), { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  }}).outputText;
  new Function('exports', 'require', 'window', js)(out, path => path === 'three' ? T : imports[path] ?? {}, win);
  return out[name];
}
const Scene = renderer('DuelScene3D', {
  '../duel/DuelPreferences': prefs,
  './GraveSceneInputs': await import('../src/core/renderer/GraveSceneInputs.ts'),
  './SourceGraveMaterial': {rebindSceneSamplers(){}, setSourceAnisotropy(){}, setSourceFastTextureSampling(){}},
  './SourceParticles': {setParticleQuality(){}},
  './SourceFieldDepth': {renderSourceFieldDepth: (r, s, c) => r.render(s,c)},
  '../field/DuelFieldAPI': { DuelFieldAPI:{ getInstance:()=>({unregisterScene(){}}) } },
  '../resources/Ktx2TextureSupport': {disposeKtx2Support(){}},
  '../resources/ResourceMedia': {async restoreResourceTextures(current){assert.ok(current());}},
  './SourceDuelShaderWarmup': {SourceDuelShaderWarmup:class {dispose(){}}},
  './DuelGpuProfile': {DuelGpuProfile:class {dispose(){}}},
});
const Phase = renderer('SourcePhaseButton', { '../cards/SourceCardMotion': { sourceCardEase: t => t } });
const tiers = ['high', 'balanced', 'performance', 'low', 'potato'];
const scene = extra => Object.assign(Object.create(Scene.prototype), { contextLost: true,
  container: { clientWidth: 850, clientHeight: 390 }, renderScale: 1, autoReliefLevel: 0, ...extra });

test('no idle throttle or FPS override for any explicit cap, even in L2 relief', () => {
  for (const renderQuality of tiers) for (const maxFps of [0,30,60]) {
    const s = scene({ renderQuality, maxFps, renderer: {getPixelRatio:()=>1}, fieldDpr:1, lastRenderedAt: 10, shaderWarmup: { inspect: () => ({ready:true}) },
      autoReliefEmaMs: 99, autoReliefLevel: 1, autoReliefPoorSince: 1, drsLastAdjustAt: 4000,
      graveShadows: { setEnabled(){}, setResolutionScale(){}, setRenderInterval(){} } });
    for (const now of [10,1210,30000]) assert.equal(s.thinkingCap(now), 0);
    s.wake(30001);
    assert.equal(s.lastRenderedAt, 10);
    assert.equal(s.maxFps, maxFps);
    s.updateDynamicResolution(99, 4001);
    assert.equal(s.maxFps, maxFps || 30);
  }
});

test('height and area budgets stay ordered on desktop, tall, ultra-wide and weak HiDPI phones', () => {
  for (const [w,h,dpr] of [[850,390,3],[1280,720,1],[390,850,3],[7680,720,2],[1920,1080,1]]) {
    win.devicePixelRatio = dpr;
    for (const weakGpu of [true,false]) {
      let prev = Infinity, floor = Infinity;
      for (const [i,renderQuality] of tiers.entries()) {
        const profile = prefs.devicePerformanceSettings(renderQuality, true);
        const s = scene({renderQuality,weakGpu,autoReliefDisabled:true,renderScale:profile.renderScale,
          container:{clientHeight:h,clientWidth:w}});
        s.applyPixelRatioBounds();
        const target = (weakGpu ? [1080,720,640,480,360] : [1080,900,720,540,384])[i];
        assert.ok(s.drsMaxDpr <= prev && s.drsMinDpr <= floor && s.drsMaxDpr <= dpr);
        assert.ok(w*h*s.drsMaxDpr**2 <= target**2*2.4 + .01);
        if (w === 850) assert.equal(Math.round(s.drsMaxDpr*h),target);
        prev=s.drsMaxDpr; floor=s.drsMinDpr;
      }
    }
  }
  // Strong desktop 1440p displays stay native crisp in high quality while weak GPUs cap at 1080p.
  for (const [w,h,dpr] of [[2560,1440,1],[1707,960,1.5]]) {
    win.devicePixelRatio = dpr;
    const strong = scene({renderQuality:'high',weakGpu:false,autoReliefDisabled:true,renderScale:1,
      container:{clientHeight:h,clientWidth:w}});
    strong.applyPixelRatioBounds();
    assert.equal(Math.round(strong.drsMaxDpr * h), 1440);
    const weak = scene({renderQuality:'high',weakGpu:true,autoReliefDisabled:true,renderScale:1,
      container:{clientHeight:h,clientWidth:w}});
    weak.applyPixelRatioBounds();
    assert.equal(Math.round(weak.drsMaxDpr * h), 1080);
  }
  win.devicePixelRatio=3;
});

test('legacy defaults migrate once, saved and URL scales remain single, resizing stays deferred', t => {
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  let value;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>value,setItem:(_,v)=>value=v,
  }});
  t.after(()=>old ? Object.defineProperty(globalThis,'localStorage',old) : delete globalThis.localStorage);
  for (const quality of tiers.slice(1)) {
    value=JSON.stringify({quality,renderScale:quality==='balanced'?.75:.5});
    const migrated=prefs.readDuelPerformanceSettings(true);
    assert.equal(migrated.renderScale,1);
    prefs.saveDuelPerformanceSettings({...migrated,renderScale:.5});
    const saved=prefs.readDuelPerformanceSettings(true);
    assert.equal(saved.renderScale,.5);
    const effective=prefs.resolveEffectivePerformanceSettings(saved,new URLSearchParams('renderScale=0.65&drs=0'));
    assert.equal(effective.drs,false);
    const s=scene({weakGpu:true,renderQuality:quality,contextLost:false,autoReliefDisabled:true,
      renderer:{getPixelRatio:()=>3,setPixelRatio(){assert.fail('premature canvas clear');}}});
    s.renderScale=effective.renderScale;
    s.applyPixelRatioBounds(true);
    assert.equal(Math.round(s.pendingPixelRatio*390),Math.round(({balanced:720,performance:640,low:480,potato:360})[quality]*.65));
  }
});

const card = {id:'a',code:42,location:2,controller:0,sequence:0,position:2};
function model(cards=[{...card}]) {
  return Object.assign(Object.create(CardModelRuntime.prototype),{
    quality:'potato', faceViewer:0, faceEpoch:0, faces:new Map(), textures:new Map(), textureOrder:new Map(),
    ownedTextures:new Map(), faceSizes:new WeakMap(), textureSweepDelay:0, textureClock:0,
    statusLabels:new Map(), hudEnabled:true, state:{cards,moves:[]}, cardsById:new Map(cards.map(c=>[c.id,c])),
    finishes:{enabled:false,finish:()=>0,refresh(){},trimNames(){}}, group:new T.Group(), flights:new Map(),
    actions:new Map(),shuffles:new Map(),normal:new Map(),library:{document:{unknown_front:'?'},textures:new Map([['?','hidden']])},
  });
}
test('all five face policies honor viewpoint, both sides field HD, public/hidden cards and explicit texture override',()=>{
  const m=model();
  for (const [i,tier] of tiers.entries()) {
    m.setQuality(tier);
    assert.equal(m.anisotropy, tier === 'high' ? 16 : 8);
    for (const viewer of [0,1]) {
      m.faceViewer=viewer;
      const mine={...card,controller:viewer};
      const opp={...card,controller:1-viewer};
      assert.equal(m.faceScale(mine),1);
      assert.equal(m.faceScale({...mine,location:4}),[1,1,1,1,.5][i]);
      assert.equal(m.faceScale({...mine,location:8}),[1,1,1,1,.5][i]);
      assert.equal(m.faceScale({...opp,location:4}),[1,1,1,1,.5][i]);
      assert.equal(m.faceScale({...opp,location:8}),[1,1,1,1,.5][i]);
      assert.equal(m.faceScale(opp),[1,1,.5,.5,.5][i]);
    }
  }
  m.setQuality('potato',true,.5);
  assert.equal(m.faceScale({...card,location:4}),.5);
});
test('150 ms focus upgrade keeps old face, ignores stale completions and clears private cards immediately',async()=>{
  const m=model(), a=m.state.cards[0], requests=[], shown=[];
  m.loaded=true; m.handSize=9;
  m.applyFace=(_,texture)=>shown.push(texture);
  m.resolver=(_,scale)=>{const r=Promise.withResolvers();requests.push({scale,...r});return r.promise;};
  m.loadCachedTexture=async url=>url;
  m.syncFaces(); await tick(); requests[0].resolve('half'); await tick();
  m.setFaceFocus(a,0); m.setFaceFocus(a,140); m.updateFocus(149); await tick();
  assert.equal(requests.length,1);
  m.updateFocus(150); await tick();
  assert.equal(requests[1].scale,1);
  assert.equal(shown.at(-1),'half');
  requests[1].resolve('full'); await tick();
  assert.equal(shown.at(-1),'full');
  m.hoverFace(null); // Moving to the detail panel must not demote a clicked card.
  assert.equal(m.focusId,a.id);
  m.setFaceFocus(null,300); await tick();
  assert.equal(requests[2].scale,.5);
  assert.equal(shown.at(-1),'full');
  a.controller=1; m.syncFaces();
  assert.equal(shown.at(-1),'hidden');
  requests[2].resolve('late');await tick();
  assert.equal(shown.at(-1),'hidden');
  m.setFaceFocus(a,400);m.updateFocus(600);await tick();
  assert.equal(await m.faceTexture(a),undefined);
  assert.equal(requests.length,3);
  a.position=1;m.syncFaces();await tick();
  assert.equal(requests[3].scale,.5);
  requests[3].resolve('public');await tick();
  a.code=43;m.syncFaces();
  assert.equal(shown.at(-1),'hidden');
});

test('only a public chain reveal can borrow the hidden slot and late actions cannot replace another card',async()=>{
  const hidden={...card,controller:1,code:0};
  const m=model([hidden]), nodes=new Map(), shown=[], pending=[];
  m.loaded=true;
  m.hand=new SourceHandInteraction();
  m.previous=new Map();
  m.normal.set(hidden.id,{root:new T.Group(),front:[],setFace:face=>shown.push(face),node(key){
    if(!nodes.has(key)) nodes.set(key,new T.Group());
    return nodes.get(key);
  }});
  m.resolver=()=>{const r=Promise.withResolvers(); pending.push(r);return r.promise;};
  m.loadCachedTexture=async url=>url;
  const message={...hidden,code:42};
  m.presentAction(message,'activate');
  assert.equal(pending.length,0);
  message.id='effect:42:1/2/0';
  m.presentAction(message,'activate');
  pending[0].resolve('revealed');await tick();
  assert.equal(shown.at(-1),'revealed');
  m.restoreActionFace(m.actions.get(hidden.id));
  assert.equal(shown.at(-1),'hidden');
  m.presentAction(message,'negate');
  hidden.code=73;
  pending[1].resolve('late');await tick();
  assert.equal(shown.at(-1),'hidden');
  assert.equal(m.faces.size,0);
});

test('display settings track committed framebuffer, effective cap and HUD mode through tier changes',()=>{
  const m=model(), phaseButton=Object.assign(Object.create(Phase.prototype),{overlay:false});
  const canvas={width:784,height:360};
  const s=scene({maxFps:30,cardModels:m,renderer:{domElement:canvas},phaseButton});
  for(const renderQuality of tiers){
    s.renderQuality=renderQuality;
    m.setQuality(renderQuality);s.setHudEnabled(true);
    const info=s.displaySettings();
    assert.equal(info.maxFps,30);
    assert.equal(info.drawingBufferWidth,canvas.width);
    assert.equal(info.drawingBufferHeight,canvas.height);
    assert.equal(info.cardFacePolicy.hand,m.faceScale(card));
    assert.equal(info.hudOverlayMode,['low','potato'].includes(renderQuality)?'numbers-and-phase':
      renderQuality==='performance'?'numbers':'3d');
    s.setHudEnabled(false);assert.equal(s.displaySettings().hudOverlayMode,'3d');
    canvas.height+=10;
  }
});

test('byte LRU and HD cap protect cards, in-flight faces and live shader bindings',()=>{
  const m=model();
  const add=(id,full=false)=>{
    const tex=new T.Texture(full?{width:724,height:1054}:{width:362,height:527});
    trackCardTexture(tex);m.ownedTextures.set(id,tex);m.textureOrder.set(id,m.textureClock++);
    m.textures.set(id,Promise.resolve(tex));return tex;
  };
  m.faces.set('a',{texture:add('a')});
  m.flights.set('flight',{sourceTexture:add('f')});
  const shader=new T.ShaderMaterial({uniforms:{face:{value:null}}});
  bindCardTexture(shader,'face',add('bound'));
  for(let i=0;i<50;i++)add(String(i));
  for(let i=0;i<5;i++)add('hd'+i,true);
  m.focusId='a';m.trimFaceTextures(1);
  for(const id of ['a','f','bound']) assert.ok(m.ownedTextures.has(id));
  assert.ok([...m.ownedTextures.values()].reduce((n,t)=>n+m.textureBytes(t),0)<=44*1024**2);
  assert.ok([...m.ownedTextures.keys()].filter(k=>k.startsWith('hd')).length<=2);
  m.focusId=null;m.trimFaceTextures(1);
  assert.ok(![...m.ownedTextures.keys()].some(k=>k.startsWith('hd')));
  shader.dispose();
});

test('quarter output draws at half size before one high-quality downsample and preserves full details',async t=>{
  const old=globalThis.document, copies=[], renders=[];
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  globalThis.document={createElement:()=>({getContext:()=>({imageSmoothingQuality:'low',translate(){},scale(){},
    drawImage(c,x,y,w,h){copies.push([c.width,c.height,w,h,this.imageSmoothingQuality]);}}),
    toDataURL(){return this.width+'x'+this.height;}})};
  const f=new NativeCardFaces(true); f.setResolutionScale(.25); f.pinForDuel([42]);
  f.render=async(_,scale,thumbnail)=>{renders.push([scale,thumbnail]);const c={width:724*scale,height:1054*scale};f.completePrints.add(c);return c;};
  assert.equal(await f.getFieldFace(42),'181x264');
  assert.deepEqual(copies[0],[362,527,181,264,'high']);
  assert.deepEqual(renders[0],[.5,true]);
  assert.equal(await f.getFieldFace(card,.5),'362x527');
  assert.equal(await f.get(card),'724x1054');
  assert.ok(f.isCompleteTexture('724x1054',42));
  assert.equal(await f.getFieldFace(card,.25),'181x264');
  assert.equal(renders.length,3);
});

test('hand pose changes are absolute, local to viewer, ray-pickable and disabled for placement',()=>{
  const cards=Array.from({length:8},(_,sequence)=>({...card,sequence,id:String(sequence),controller:sequence===7?1:0}));
  const m=model(cards); m.handSize=7; m.hand=new SourceHandInteraction();m.hand.setCards(cards,30);m.loaded=true;
  for (const c of cards) {
    const root=new T.Group(), pivot=new T.Group(), offset=new T.Group();
    const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({side:T.DoubleSide}));
    root.add(pivot);pivot.add(offset);offset.add(mesh);m.group.add(root);
    const view={root,group:root,node:name=>name==='Pivot'?pivot:offset,meshes:[mesh]};
    root.position.copy(m.hand.layout.position(c));offset.rotation.z=-.2;
    m.normal.set(c.id,view);m.hand.attach(c.id,view,c);
  }
  m.setFaceFocus(cards[3],0);
  const pose=()=>{m.hand.update(.2);m.applyHandReadability();};
  pose();pose();
  const pivot=id=>m.normal.get(String(id)).node('Pivot');
  assert.equal(pivot(3).scale.x,1.09); assert.equal(pivot(3).position.y,.24);
  assert.ok(pivot(2).position.x<0 && pivot(4).position.x>0);
  assert.equal(pivot(7).scale.x,1);
  const p=pivot(3).getWorldPosition(new T.Vector3());
  const hit=m.pick(new T.Raycaster(p.add(new T.Vector3(0,0,3)),new T.Vector3(0,0,-1)));
  assert.equal(hit.id,'3');
  m.selectingZones=true;pose();assert.equal(pivot(3).scale.x,1);assert.equal(pivot(2).position.x,0);
  m.selectingZones=false;m.quality='high';m.setHandViewport(850,390);pose();assert.ok(pivot(3).scale.x>1);
  m.setHandViewport(1920,1080);pose();assert.equal(pivot(3).scale.x,1);
});

test('DOM phase suppresses collider, particles and per-frame work and restores 3D state',()=>{
  const group=new T.Group(),nodes=new Map();let updates=0, hits=0;
  const node=key=>{if(!nodes.has(key))nodes.set(key,new T.Group());return nodes.get(key);};
  const b=Object.assign(Object.create(Phase.prototype), { view:{group,node,particles:[],requiresSceneDepth:true,
    update(){updates++;}}, inputs:()=>({}), shown:true,active:true,labels:[],collider:{},turnTime:1,
    scaleFrom:[1,.1],hoverFrom:0,hoverTime:1,hoverTarget:0,text:[] });
  const ray={intersectObject(){hits++;return [true];}};
  b.setDomMode(true);b.visible=true;b.setState(5,0,'Battle',true,'02');b.setHint(true);
  b.update(1);assert.equal(group.visible,false);assert.equal(b.hit(ray),false);
  assert.equal(b.requiresSceneDepth,false);assert.equal(updates+hits,0);
  b.setDomMode(false);b.update(1);
  assert.equal(group.visible,true);assert.equal(b.hit(ray),true);assert.equal(updates,1);
  assert.equal(b.requiresSceneDepth,true);assert.deepEqual(b.text,['Battle','Turn 5','02']);
  b.setState(5,0,'Battle',false,'03');assert.equal(b.hit(ray),false);
});

test('status HUD uses actual projected label nodes, tween values, colors, timeline visibility and restores meshes',async t=>{
  const contract=JSON.parse(read('assets/data/source_monster_status_contract.json'));
  const root=new T.Group();
  for(const spec of [...Object.values(contract.labels),...contract.sprites]){
    let parent=root;
    for(const name of spec.path.split('/').slice(1)){
      let n=parent.children.find(child=>child.name===name);
      if(!n){n=new T.Group();n.name=name;parent.add(n);}
      parent=n;
    }
  }
  const old={document:globalThis.document,location:globalThis.location,FontFace:globalThis.FontFace};
  t.after(()=>{for(const [key,value] of Object.entries(old))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
  globalThis.location={href:'http://localhost/'};
  globalThis.FontFace=class{async load(){return this;}};
  let paints=0;
  globalThis.document={fonts:{add(){}},createElement:()=>({getContext:()=>({
    clearRect(){paints++;},save(){},restore(){},translate(){},scale(){},strokeText(){},fillText(){},measureText(s){return {width:s.length*50};},
  })})};
  t.mock.method(T.TextureLoader.prototype,'load',function(_,done){const tex=new T.Texture();done?.(tex);return tex;});
  const label=new SourceMonsterStatus({root});t.after(()=>label.dispose());
  const monster={...card,location:4,position:1,type:0x21,attack:2000,defense:1500,level:4,race:1,attribute:16,overlays:[]};
  const origin={id:42,type:0x21,atk:2000,def:1500,level:4,race:1,attribute:16};
  label.set(monster,origin);await tick();
  const mesh=label.labels.get('TextPowerPoint').mesh;
  label.setDomMode(true);assert.equal(mesh.visible,false);const before=paints;
  const atk=label.node('TextPowerPoint');atk.position.set(.501,.2,0);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);camera.position.z=2;camera.updateMatrixWorld();
  const project=()=>{const out=[];root.updateMatrixWorld();label.appendHud(out,camera,400,200,2);return out;};
  monster.attack=3000;label.set(monster,origin);label.update(.3);
  const power=project().find(l=>l.id===atk.uuid);
  assert.deepEqual([power.x,power.y],[300,80]);
  assert.equal(project().find(l=>l.id===atk.uuid),power);
  atk.userData.sourceTextColor=new T.Vector4(1,1,1,0);
  assert.ok(!project().some(l=>l.id===atk.uuid));
  atk.userData.sourceTextColor.w=1;
  assert.equal(power.parts.map(p=>p.text).join(''),'2750/1500');
  assert.equal(power.parts[0].color,'#00ffff');
  label.node('CardAttackBody').visible=false;assert.ok(!project().some(l=>l.id===atk.uuid));
  label.set(monster,origin);label.update(.3);
  monster.attack=1200;label.set(monster,origin);label.update(.6);
  assert.equal(project().find(l=>l.id===atk.uuid).parts[0].color,'#ff0000');
  root.visible=false;assert.equal(project().length,0);root.visible=true;
  monster.type=0x4000021;monster.link=3;label.set(monster,origin);
  const parts=key=>project().find(l=>l.id===label.node(key).uuid)?.parts.map(p=>p.text).join('');
  assert.equal(parts('TextPowerPoint'),'1200');assert.equal(parts('TextLinkCount'),'3');
  monster.type=0x800021;monster.rank=4;monster.overlays=[{},{}];label.set(monster,origin);
  assert.equal(parts('TextMonsterMaterials'),'2');assert.equal(parts('TextLevel'),'4');
  const pendulum={...monster,location:8,type:0x1000001,lscale:6};
  label.set(pendulum,origin);assert.equal(parts('TextPendulumLeft'),'6');
  label.set({...monster,position:8},origin);assert.equal(project().length,0);
  assert.equal(paints,before);
  label.set(monster,origin);label.setDomMode(false);
  assert.equal(project().length,0);assert.equal(mesh.visible,true);assert.ok(paints>before);
});

test('HUD publishes only changes and clears for overlay cinematics',()=>{
  const events=[],parts=[{text:'42',color:'white'}];
  const stable={id:'1',x:1,y:1,fontSize:14,parts};
  const s=scene({lastHud:[],hudBuffer:[],cinematics:{animating:false},cardModels:{domStatus:true,
    appendStatusHud(out){out.push(stable);}},onStatusHud:rows=>events.push(rows)});
  s.publishStatusHud();s.publishStatusHud();assert.equal(events.length,1);
  s.cinematics.animating=true;s.publishStatusHud();s.publishStatusHud();
  assert.deepEqual(events[1],[]);assert.equal(events.length,2);
  s.cinematics.animating=false;s.publishStatusHud();assert.equal(events.length,3);
  s.cardModels.domStatus=false;s.publishStatusHud();assert.deepEqual(events[3],[]);
});

test('both SFCs compile and expose readable landscape details, non-intercepting HUD and live diagnostics',()=>{
  for(const name of ['DuelBoard3D','SourceDuelUI']){
    const filename=name+'.vue',source=read('src/components/'+filename);
    const {descriptor,errors}=parse(source,{filename});assert.deepEqual(errors,[]);
    const script=compileScript(descriptor,{id:'clarity'});
    assert.deepEqual(compileTemplate({filename,id:'clarity',source:descriptor.template.content,
      compilerOptions:{bindingMetadata:script.bindings}}).errors,[]);
    const css=descriptor.styles.map(style=>{
      const c=compileStyle({filename,id:'data-v-clarity',source:style.content,scoped:style.scoped});
      assert.deepEqual(c.errors,[]);return c.code;
    }).join('\n');
    if(name==='SourceDuelUI'){
      assert.match(css,/max-height: 540px[\s\S]+font-size: clamp\(14px, 3.7vh, 16px\)/);
      assert.match(css,/\.source-status-hud[^{}]*\{[^}]*pointer-events: none/);
      assert.match(css,/\.source-phase\.dom-phase(?:\[[^\]]+\])?:disabled[^{}]*\{[^}]*opacity:\s*0\.9/);
      assert.match(source,/preview && canPreview && !showSetup/);
      assert.match(source,/:disabled="!phaseActive"/);assert.match(source,/sourcePhaseBelow\(props.state\)/);
    }else{
      assert.doesNotMatch(source,/卡面始终|16× 各向异性/);
      for(const k of ['drawingBufferWidth','drawingBufferHeight','fieldBufferWidth','fieldBufferHeight','splitResolutionActive','cardFacePolicy','hudOverlayMode','maxFps'])assert.ok(source.includes('displayInfo.'+k));
    }
  }
});


test('cap normalization and phase accumulation hold 30 FPS on high refresh displays without catch-up',()=>{
  const s=scene({renderQuality:'low'});
  for(const fps of [1,12,24,29,NaN,-1]){
    s.setDynamicResolution(true,fps);
    assert.equal(s.drsTargetFps,30);
    s.setMaxFps(fps);
    assert.equal(s.maxFps,30);
    assert.equal(prefs.resolveEffectivePerformanceSettings({...prefs.devicePerformanceSettings('low'),maxFps:fps},
      new URLSearchParams('maxFps=24')).maxFps,30);
  }
  for(const hz of [60,90,120,144,165]){
    for(const cap of [30,60]){
      s.setMaxFps(cap);
      const ticks=[];
      for(let i=0;i<hz*60;i++) if(s.frameDue(i*1000/hz)) ticks.push(i);
      assert.equal(ticks.length,cap*60,hz+' Hz');
      for(let i=1;i<ticks.length;i++) assert.ok([Math.floor(hz/cap),Math.ceil(hz/cap)].includes(ticks[i]-ticks[i-1]));
      assert.equal(s.frameDue(120000),true);
      assert.equal(s.frameDue(120008),false);
      s.resetFrameClockAfterHidden();
      assert.equal(s.frameDue(120009),true);
      assert.equal(s.frameDue(120016),false);
    }
  }
  // 60 Hz display with +-1.0 ms VSync jitter must never slip 30 FPS down to 20 FPS.
  s.setMaxFps(30);
  const jitterTicks=[];
  for(let i=0;i<60*60;i++) if(s.frameDue(i*(1000/60)+Math.sin(i*1.7)*1.0)) jitterTicks.push(i);
  assert.equal(jitterTicks.length,1800);
  for(let i=1;i<jitterTicks.length;i++) assert.equal(jitterTicks[i]-jitterTicks[i-1],2);

  // Background animations and peripherals must never be artificially throttled below 30 FPS.
  const sceneSrc = read('src/core/renderer/DuelScene3D.ts');
  assert.doesNotMatch(sceneSrc, /environmentElapsed|farFieldStepFrame|farFieldPendingDelta/);
  assert.doesNotMatch(sceneSrc, /const\s+staticField\s*=/);
  const throttles = [];
  const ps = scene({ peripherals: { setAnimationThrottle(v) { throttles.push(v); } } });
  for (const q of tiers) { ps.renderQuality = q; ps.syncPeripheralThrottle(); }
  assert.deepEqual(throttles, [1, 1, 1, 1, 1]);

  s.setMaxFps(0);
  assert.ok(s.frameDue(1) && s.frameDue(2));
});

test('full hand prints until ninth potato card, then only the focused print stays HD', async()=>{
  const cards=Array.from({length:9},(_,i)=>({...card,id:String(i),code:i+1,sequence:i}));
  const m=model(cards);
  const requests=[];
  m.applyFace=()=>{};
  m.resolver=(c,scale)=>{requests.push([c.id,scale]);return c.id+':'+scale;};
  m.loadCachedTexture=async url=>url;
  m.handSize=8;
  for(const quality of ['performance','low','potato']){
    m.setQuality(quality);
    assert.equal(m.facePolicy.hand,1);
    assert.equal(m.faceScale(cards[0]),1);
    m.handSize=9;
    assert.equal(m.faceScale(cards[0]),quality==='potato'?.5:1);
    m.handSize=8;
  }
  m.handSize=9;m.focusId='2';m.syncFaces();await tick();
  assert.equal(requests.filter(([,scale])=>scale===1).length,1);
  assert.equal(m.faces.get('2').texture,'2:1');
  m.handSize=8;m.state.cards.pop();m.syncFaces();await tick();
  assert.ok(m.state.cards.every(c=>m.faces.get(c.id).texture===c.id+':1'));
});

test('GPU cache protects eight HD cards and drops a departed print even below the soft byte limit',()=>{
  const m=model();m.handSize=8;
  for(let i=0;i<8;i++){
    const t=new T.Texture({width:724,height:1054});
    m.faces.set(i,{texture:t});m.ownedTextures.set(i,t);m.textureOrder.set(i,i);
  }
  m.trimFaceTextures(1);
  assert.equal(m.ownedTextures.size,8);
  let released=0;
  m.ownedTextures.get(2).addEventListener('dispose',()=>released++);
  m.faces.delete(2);m.trimFaceTextures(1);
  assert.equal(released,1);assert.equal(m.ownedTextures.size,7);
});

function splitScene(samples=0) {
  const cards=Array.from({length:8},(_,i)=>({...card,id:String(i),sequence:i}));
  cards[1].controller=1; // opponent hand
  cards[2].location=4; // player field monster
  cards[3].controller=1;cards[3].location=4; // opponent field monster
  cards[4].controller=1;cards[4].location=8; // opponent field spell/trap
  cards[6].temporary=true; // temporary normal slot stays in layer 0
  cards[7].location=1; // deck pile stays in layer 0
  const m=model(cards);
  m.actions.set('3',{temporary:false});m.shuffles.set('4',{});m.state.moves=[{cardId:'5'}];
  const board=new T.Scene(),camera=new T.PerspectiveCamera();
  board.background=new T.Color(0x294d78);
  for(const c of cards){
    const group=new T.Group();board.add(group);m.normal.set(c.id,{group});
  }
  const hand=m.normal.get('0').group;
  const halo=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    uniforms:{sourceScreen:{value:new T.Vector2(683,384)},sourceNativeViewport:{value:new T.Vector4(683,384,1,1)}},
  }));
  halo.material.userData.sourceSceneBindings=[{name:'_ScaledScreenParams',uniform:'sourceNativeViewport'}];
  const effects=new T.Group();hand.add(effects);effects.add(halo);
  const flightGroup=new T.Group(), chainBadge=new T.Group(), relationLine=new T.Mesh(), attackLine=new T.Mesh();
  const phaseGroup=new T.Group();
  board.add(flightGroup, chainBadge, relationLine, attackLine, phaseGroup);
  m.flights.set('f0', { model: { group: flightGroup }, dummy: null });
  const overlays={
    chainSpots:{ appendForegroundObjects(out){ out.push(chainBadge); } },
    interactions:{ appendForegroundObjects(out){ out.push(effects); } }, // intentionally nested inside hand to verify dedup
    confirmations:{ appendForegroundObjects(out){ out.push(relationLine); } },
    duelEffects:{ appendForegroundObjects(out){ out.push(attackLine); } },
    phaseButton:{ appendForegroundObjects(out){ out.push(phaseGroup); } },
  };
  let ratio=2.375,target=null,read=null,scissorTest=false;
  const calls=[],vp=new T.Vector4(0,0,850,390),scissor=new T.Vector4(1,2,100,90);
  const gl={
    SAMPLES:1,READ_FRAMEBUFFER:2,COLOR_BUFFER_BIT:3,NEAREST:4,
    getParameter(p){assert.equal(p,this.SAMPLES);return samples;},getContextAttributes:()=>({antialias:false}),
    bindFramebuffer(type,value){assert.equal(type,this.READ_FRAMEBUFFER);read=value;},
    blitFramebuffer(...args){
      assert.ok(samples>0);assert.equal(read,null);
      assert.equal(target.depthBuffer,false);assert.equal(target.samples,0);
      assert.deepEqual(args,[0,0,target.width,target.height,0,0,target.width,target.height,3,4]);
      calls.push('resolve');
    },
  };
  const physical=v=>v.clone().multiplyScalar(ratio).round().toArray();
  const renderer={
    domElement:{width:Math.floor(850*ratio),height:Math.floor(390*ratio),removeEventListener(){}},
    autoClear:true,getPixelRatio:()=>ratio,setPixelRatio(v){ratio=v;this.domElement.width=Math.floor(850*v);this.domElement.height=Math.floor(390*v);},
    getContext:()=>gl, getRenderTarget:()=>target, setRenderTarget(t){target=read=t;},
    getViewport:v=>v.copy(vp),setViewport(...a){a.length===1?vp.copy(a[0]):vp.set(...a);},
    getScissor:v=>v.copy(scissor),setScissor(...a){a.length===1?scissor.copy(a[0]):scissor.set(...a);},
    setScissorTest:value=>scissorTest=value,getScissorTest:()=>scissorTest,
    getDrawingBufferSize:v=>v.set(renderer.domElement.width,renderer.domElement.height),
    extensions:{has:()=>false},clearDepth(){calls.push('clearDepth');},
    copyFramebufferToTexture(t){assert.equal(gl.getParameter(gl.SAMPLES),0);assert.equal(target,null);
      assert.deepEqual(physical(vp),[0,0,t.image.width,t.image.height]);calls.push('copy');},
    render(obj,cam){
      if(obj!==board){
        assert.equal(obj.geometry.attributes.position.count,3);
        assert.equal(obj.material.toneMapped,false);assert.equal(obj.material.depthWrite,false);
        assert.equal(obj.material.depthTest,false);assert.equal(obj.material.uniforms.fieldColor.value.colorSpace,T.NoColorSpace);
        calls.push('triangle');return;
      }
      const layer=cam.layers.mask;
      calls.push({layer,vp:physical(vp),scissor:scissorTest&&physical(scissor),target,
        masks:[...m.normal.values()].map(v=>v.group.layers.mask),
        extraMasks:[flightGroup,chainBadge,relationLine,attackLine,phaseGroup].map(o=>o.layers.mask),
        halo:halo.layers.mask,
        screen:halo.material.uniforms.sourceScreen.value.toArray(),scaled:halo.material.uniforms.sourceNativeViewport.value.toArray(),
        background:board.background,clear:this.autoClear});
    },
    dispose(){},
  };
  const s=scene({contextLost:false,renderer,scene:board,camera,cardModels:m,...overlays,sourceViewport:new T.Vector2(),
    lastViewportWidth:850,lastViewportHeight:390,foregroundLimit:ratio,renderQuality:'potato',liveAntialias:false});
  s.readDefaultSamples();s.commitRatio(384/390);
  return {s,calls,m,halo,renderer,gl,hand,read:()=>read};
}

for(const samples of [0,4]) test('split color path promotes both sides field cards, hands and board overlays with '+samples+' samples',()=>{
  const {s,calls,halo,renderer,hand,read}=splitScene(samples);
  const bg=s.scene.background,info=s.displaySettings();
  assert.equal(info.splitResolutionActive,true);
  assert.deepEqual([info.fieldBufferWidth,info.fieldBufferHeight],[837,384]);
  assert.deepEqual([info.drawingBufferWidth,info.drawingBufferHeight],[2018,926]);
  s.renderBoard();
  const [field,copy,triangle,clear,fg]=calls;
  assert.deepEqual([copy,triangle,clear],[samples?'resolve':'copy','triangle','clearDepth']);
  assert.deepEqual(field.vp,[0,0,837,384]);assert.deepEqual(field.scissor,field.vp);
  assert.deepEqual(field.masks,[2,2,2,2,2,2,1,1]);assert.equal(field.layer,1);assert.equal(field.halo,2);
  assert.deepEqual(field.extraMasks,[2,2,2,2,2]);
  assert.deepEqual(fg.vp,[0,0,2018,926]);assert.equal(fg.layer,2);assert.equal(fg.scissor,false);
  assert.equal(fg.background,null);assert.equal(fg.clear,false);
  assert.deepEqual(fg.screen,[2018,926]);assert.deepEqual(fg.scaled.slice(0,2),fg.screen);
  assert.equal(s.camera.layers.mask,1);assert.equal(hand.layers.mask,1);assert.equal(halo.layers.mask,1);
  assert.deepEqual(halo.material.uniforms.sourceScreen.value.toArray(),[683,384]);
  assert.equal(s.scene.background,bg);assert.equal(renderer.autoClear,true);
  assert.equal(renderer.getRenderTarget(),null);assert.equal(read(),null);
  const resource=()=>s.composite.copy??s.composite.resolve;
  const original=resource();let releases=0;
  original.addEventListener('dispose',()=>releases++);
  s.renderBoard();assert.equal(resource(),original);assert.equal(releases,0);
  s.commitRatio(360/390);s.renderBoard();assert.equal(releases,1);
  const current=resource();let cleaned=0;
  for(const r of [current,s.composite.material,s.composite.geometry])r.addEventListener('dispose',()=>cleaned++);
  s.renderQuality='high';s.commitRatio(2.375);
  assert.equal(cleaned,3);assert.equal(s.composite,undefined);
  calls.length=0;s.renderBoard();
  assert.equal(calls.length,1);assert.equal(calls[0].halo,1);
  assert.equal(s.displaySettings().splitResolutionActive,false);
  s.renderQuality='balanced';s.commitRatio(2.36);assert.equal(s.splitResolutionActive,false);
});

test('an interrupted field, copy, resolve, composite or hand restores all transient state',()=>{
  for(const stage of ['field','copy','resolve','triangle','hand']){
    const {s,gl,halo,hand,renderer,read}=splitScene(stage==='resolve'?4:0);
    hand.layers.mask=9;
    halo.parent.layers.mask=0;
    halo.layers.mask=0x80000004;
    const draw=renderer.render.bind(renderer),bg=s.scene.background;
    const fail=()=>{throw Error('interrupted '+stage);};
    if(stage==='resolve')gl.blitFramebuffer=fail;
    if(stage==='copy')renderer.copyFramebufferToTexture=fail;
    renderer.render=(obj,cam)=>{
      if((obj!==s.scene?'triangle':cam.layers.mask===1?'field':'hand')===stage)fail();
      draw(obj,cam);
    };
    assert.throws(()=>s.renderBoard(),/interrupted/);
    assert.deepEqual([hand.layers.mask,halo.parent.layers.mask,halo.layers.mask],[9,0,0x80000004]);
    assert.equal(s.camera.layers.mask,1);
    assert.equal(renderer.getRenderTarget(),null);assert.equal(read(),null);assert.equal(renderer.autoClear,true);
    assert.equal(renderer.getScissorTest(),false);
    assert.deepEqual(renderer.getViewport(new T.Vector4()).toArray(),[0,0,850,390]);
    assert.deepEqual(renderer.getScissor(new T.Vector4()).toArray(),[1,2,100,90]);
    assert.equal(s.scene.background,bg);assert.equal(s.scene.matrixWorldAutoUpdate,true);
    assert.deepEqual(halo.material.uniforms.sourceNativeViewport.value.toArray(),[683,384,1,1]);
    s.releaseComposite();
  }
});


test('source screen, depth and scene color all track the field budget, not the HD drawing buffer',()=>{
  const {s,renderer}=splitScene();
  const uniforms={};
  for(const name of ['sourceTime','sourceDepth','sourceScreen','sourceViewProjection','sourceZBuffer'])
    uniforms[name]={value:new T.Vector4()};
  uniforms.sourceScreen.value=new T.Vector2();
  uniforms.sourceViewProjection.value=new T.Matrix4();
  const material=new T.ShaderMaterial({uniforms});
  material.userData.requiresSceneColor=true;
  Object.assign(s,{renderQuality:'low',sourceTimeMaterials:new Set([material]),sourceClock:0,fieldClock:0,depthScale:.25,
    sourceViewProjection:new T.Matrix4(),lastDepthVP:new T.Matrix4(),retiredTargets:[],opaqueTexelSize:new T.Vector4(),
    graveShadows:{isEnabled:()=>false,inputs:{params:new T.Vector4()},collectReplacements(){},releaseRetired(){}},
    sceneReflection:{inputs:x=>x},graveMainLight:new T.DirectionalLight(),graveSlots:{current(){},pickTargets:[]},
    hiddenDepthObjects:[],transparentCards:[],fieldPickTargets:[],depthTransparentObjects:new Set(),dynamicAssets:new Map(),
    cardModels:{updateScene(){},collectTransparentObjects:()=>[]},gpuProfile:{measure:(_,fn)=>fn()}});
  const passes=[];
  renderer.render=()=>passes.push(renderer.getRenderTarget());
  s.prepareSourceShaders(0,true);
  assert.deepEqual(uniforms.sourceScreen.value.toArray(),[837,384]);
  assert.deepEqual(s.graveInputs().vectors._ScaledScreenParams.toArray().slice(0,2),[837,384]);
  assert.deepEqual(passes.map(rt=>[rt.width,rt.height]),[[210,96],[210,96]]);
  s.commitRatio(320/390);s.prepareSourceShaders(0,true);
  assert.deepEqual(s.sourceViewport.toArray(),[697,320]);
  assert.deepEqual(passes.slice(2).map(rt=>[rt.width,rt.height]),[[175,80],[175,80]]);
  assert.equal(renderer.domElement.height,926);
  s.sourceDepthTarget.dispose();s.sourceOpaqueTarget.dispose();
});

test('rotation commits a new output DPR and viewport without resizing the old framebuffer first',()=>{
  const {s,renderer,m}=splitScene();
  const sizes=[];
  renderer.domElement.style={};
  renderer.setDrawingBufferSize=(w,h,dpr)=>{
    sizes.push([w,h,dpr]);
    renderer.domElement.width=w*dpr;renderer.domElement.height=h*dpr;
    renderer.getPixelRatio=()=>dpr;
  };
  renderer.setPixelRatio=()=>assert.fail('intermediate allocation');
  s.cameraManager={updateAspect(){}};
  m.hand={setViewport(){}};
  s.foregroundLimit=1.5;
  s.commitRatio(.5,{width:390,height:850});
  assert.deepEqual(sizes,[[390,850,1.5]]);
  assert.deepEqual(renderer.domElement.style,{width:'390px',height:'850px'});
  assert.deepEqual([s.fieldBufferWidth,s.fieldBufferHeight],[195,425]);
  assert.deepEqual([renderer.domElement.width,renderer.domElement.height],[585,1275]);
});

test('context recovery rechecks samples and rebuilds the split pass, teardown frees each generation once',async()=>{
  for(const loss of [true,false]){
    const {s,gl,renderer,m,calls}=splitScene(loss?4:0);
    s.renderBoard();
    const resources=[s.composite.resolve??s.composite.copy,s.composite.material,s.composite.geometry];
    let released=0;
    for(const r of resources)r.addEventListener('dispose',()=>released++);
    const disposable={dispose(){}};
    Object.assign(s,{contextGeneration:0,animationFrameId:null,frameProfile:{capture:{stop(){}}},
      graveWarmups:{},appearanceWarmups:new Set(),dynamicAssets:new Map(),scrollableMaterials:new Set(),
      _shadowCastersScratch:[],sourceTimeMaterials:new Set(),depthTransparentObjects:new Set(),retiredTargets:[],
      zoneMeshes:new Map(),zoneMaterials:new Map(),fieldPickTargets:[],boardGroup:new T.Group()});
    for(const k of ['gpuProfile','shaderWarmup','cinematicWarmup','cameraManager','messages','cutinWarmTarget',
      'cardModels','duelEffects','chainSpots','cinematics','confirmations','interactions','phaseButton','peripherals',
      'cards','graveSlots','graveShadow','graveShadows','sceneReflection','sourceDepthMaterial'])s[k]=disposable;
    let rebuilt=0;
    if(loss){
      s.pauseContext(new Event('webglcontextlost'));
      assert.equal(released,3);assert.equal(s.composite,undefined);
      gl.getParameter=()=>0;
      Object.assign(renderer,{info:{},setTransparentSort(){},setSize(){}});
      Object.assign(s,{initialization:'ready',prepareSourceShaders(){},async prepareSceneShaders(){},
        cameraManager:{...disposable,updateAspect(){}},
        graveShadows:{...disposable,resetInitialization(){},setRenderInterval(){}},
        cardModels:m});
      m.hand={setViewport(){}};
      await s.restoreContext();
      assert.equal(s.recoveryError,undefined);assert.equal(s.recovering,false);
      assert.equal(s.liveAntialias,false);
      calls.length=0;
      s.renderBoard();
      assert.equal(calls[1],'copy');assert.equal(s.composite.resolve,undefined);
      for(const r of [s.composite.copy,s.composite.material,s.composite.geometry])
        r.addEventListener('dispose',()=>rebuilt++);
      s.cardModels=disposable;
    }
    s.dispose();s.dispose();
    assert.equal(rebuilt,loss?3:0);
    assert.equal(released,3);assert.equal(s.composite,undefined);
  }
});

test('split pass preserves custom masks on every hand descendant across repeated draws',()=>{
  const {s,hand,halo,calls}=splitScene(0);
  for(const mask of [5,0,32]){
    hand.layers.mask=mask;
    halo.layers.mask=mask+8;
    s.renderBoard();
    assert.equal(calls.at(-1).halo,2);
    assert.deepEqual([hand.layers.mask,halo.layers.mask],[mask,mask+8]);
  }
  s.releaseComposite();
});

test('paused HUD and quality changes publish phase visibility without a presentation tick',()=>{
  const phaseButton=Object.assign(Object.create(Phase.prototype),{
    overlay:false,shown:true,collider:new T.Object3D(),
  });
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  camera.position.z=2;
  camera.updateMatrixWorld();
  const changes=[];
  const s=scene({presentationPaused:true,phaseButton,camera,hudEnabled:true,cardModels:model(),
    onPhaseReadyChange:ready=>changes.push(ready),applyPixelRatioBounds(){},constrainOffscreenPasses(){},
    invalidateFieldCaptures(){},syncPeripheralThrottle(){},graveShadows:{setEnabled(){},setResolutionScale(){}},
  });
  for(const tier of ['potato','balanced','low','high','potato']) s.setRenderQuality(tier);
  assert.deepEqual(changes,[false,true,false,true,false]);
  s.setHudEnabled(false);
  s.syncPhaseReady();
  assert.deepEqual(changes,[false,true,false,true,false,true]);
  phaseButton.collider.position.x=2;
  s.syncPhaseReady();
  assert.equal(changes.at(-1),false);
  assert.match(read('src/components/DuelBoard3D.vue'),/created\.onPhaseReadyChange = ready => \{\s*if \(scene3D === created\) phaseReady\.value = ready;/);
});

test('temporary public faces survive refresh, reject stale decoded textures and restore the current slot',async()=>{
  for(const slotCode of [0,73]){
    const slot={...card,controller:1,code:slotCode,position:slotCode?1:2};
    const m=model([slot]), nodes=new Map(), shown=[], requests=[];
    const late=Promise.withResolvers();
    const sink={setFace(){}};
    Object.assign(m,{loaded:true,hand:new SourceHandInteraction(),previous:new Map(),statusCatalog:new Map(),
      xyz:sink,tokens:sink,materials:sink,disquiet:{hide(){}},
      resolver(input,scale){
        if(input.code===slotCode) return 'ordinary-'+scale;
        const r=Promise.withResolvers();requests.push({scale,...r});return r.promise;
      },
      loadCachedTexture:async url=>url==='deferred'?late.promise:url,
    });
    m.normal.set(slot.id,{root:new T.Group(),front:[],setFace:face=>shown.push(face),node(key){
      if(!nodes.has(key)) nodes.set(key,new T.Group());
      return nodes.get(key);
    }});
    m.presentAction({...slot,code:42},'confirm');
    requests[0].resolve('quarter');await tick();
    m.refreshFaces();
    requests[1].resolve('deferred');await tick();
    m.setQuality('high');await tick();
    assert.deepEqual(requests.map(r=>r.scale),[.5,.5,1]);
    assert.deepEqual(shown,['quarter']);
    requests[2].resolve('full');await tick();
    late.resolve('obsolete');await tick();
    assert.deepEqual(shown,['quarter','full']);
    m.refreshFaces();await tick();
    m.restoreActionFace(m.actions.get(slot.id));
    requests[3].resolve('after-action');await tick();
    assert.equal(shown.at(-1),slotCode?'ordinary-1':'hidden');
  }
});

test('chain resolution scans later core packets even when earlier queries shifted the display index',async()=>{
  const {NativeCardRelations}=await import('../src/core/duel/NativeCardRelations.ts');
  const Cinematics=renderer('SourceDuelCinematics',{
    '../duel/SourceToss':{nativeToss:()=>null},'../duel/NativeCardSwap':{nativeCardSwap:()=>null},
    './SourceCardEffectPresentation':{originalCardEffectCodes:[42]},
  });
  const relations=new NativeCardRelations(),observed=[];
  relations.event({opcode:70,raw:'462a00000000040001'});
  const c=Object.assign(Object.create(Cinematics.prototype),{
    loaded:true,chainRelations:relations,attack:{event(){}},handlesBattle:()=>false,showChain:()=>0,
    cards:{presentationCards:()=>[{...card,location:4}]},cardEffectsEnabled:true,available:new Set(['effects']),
    cardEffects:{resolve(resolution){observed.push(resolution.currentChainDisabled);return 0;}},
    fault(error){throw error;},
  });
  const resolve={index:12,coreIndex:3,opcode:72,raw:'4801'};
  for(const ordered of [false,true]){
    const fieldEvents=[resolve,{index:4,opcode:76,raw:'4c01'},{index:5,opcode:73,raw:'4901'}];
    if(ordered) for(const e of fieldEvents.slice(1)){ e.coreIndex=e.index; e.index+=9; }
    c.event(resolve,{fieldEvents});
  }
  assert.deepEqual(observed,[true,true]);
});

test('counter sound deduplicates by core packet across viewer-dependent query offsets',()=>{
  const played=[];
  const Effects=renderer('SourceDuelEffects',{
    '../duel/NativeCardSwap':{nativeCardSwap:()=>null},'../duel/SourceSetShuffle':{nativeSetShuffle:()=>null},
    '../audio/FieldSoundPlayer':{fieldSoundPlayer:{playSound:name=>played.push(name)}},
  });
  const fx=Object.assign(Object.create(Effects.prototype),{library:{document:{}},effects:[],
    addresses:new Map([['0/4/0',42]]),counterSoundEpoch:0});
  for(const [index,coreIndex] of [[19,2],[3,3],[21,3],[4,undefined]])
    fx.event({index,coreIndex,opcode:101,raw:'6501000004000100'},{session:'counter'});
  assert.deepEqual(played,Array(3).fill('SE_CARD_COUNTER'));
});
