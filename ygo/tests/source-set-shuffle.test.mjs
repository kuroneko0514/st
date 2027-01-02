import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import * as THREE from 'three';
registerHooks({resolve(s,c,next){try{return next(s,c);}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e;}},
  load(u,c,next){if(/source_(fog|field)_shaders\.json$/.test(u))return{format:'module',source:'export default '+readFileSync(new URL(u),'utf8'),shortCircuit:true};return next(u,c);}});
const {nativeSetShuffle,erasedSetCard}=await import('../src/core/duel/SourceSetShuffle.ts');
const {NativeDuelPlayback}=await import('../src/core/duel/NativeDuelPlayback.ts');
const {NativeFieldBridge}=await import('../src/core/duel/NativeFieldBridge.ts');
const {projectCards,addressKey}=await import('../src/core/duel/NativeDuelClient.ts');
const {DuelCardRuntime}=await import('../src/core/cards/DuelCardRuntime.ts');
const {DuelCardAPI}=await import('../src/core/cards/DuelCardAPI.ts');
const {CardModelRuntime}=await import('../src/core/cards/CardModelRuntime.ts');
const {CardModelLibrary}=await import('../src/core/cards/CardModelLibrary.ts');
const {graveSceneInputs,createDisabledGraveShadow}=await import('../src/core/renderer/GraveSceneInputs.ts');
const {nativeCardRecords}=await import('../src/core/duel/SourceCardHints.ts');
const {SourceDuelConfirmations}=await import('../src/core/renderer/SourceDuelConfirmations.ts');
const {SourceDuelEffects}=await import('../src/core/renderer/SourceDuelEffects.ts');
const fixtures=JSON.parse(readFileSync('tests/fixtures/native-shuffle-set.json','utf8'));
const sink={setCounts(){},setHint(){},showHint(){return false;},playEffect(){return false;},cancelEffects(){}};
const field={reset(){},damage(){},recover(){},lpUpdate(){},win(){}};
const io={async document(p){const b=readFileSync(p);return JSON.parse(p.endsWith('.gz')?gunzipSync(b):b);},async texture(){return new THREE.Texture();}};
const event=(raw,index=0)=>({raw,index,opcode:36});

test('actual Mummy/Hats messages preserve both players and hidden destinations; malformed addresses stop',()=>{
  for(const f of Object.values(fixtures)){
    const moves=nativeSetShuffle(f.shuffle[0]);assert.equal(moves.length,f.shuffle[0].raw.slice(4,6)==='02'?2:3);
    for(const m of moves){assert.deepEqual(m.to,m.from);assert.equal(m.from.position,8);assert.equal(m.from.code,0);}
    const b=Buffer.from(f.shuffle[0].raw,'hex');
    for(const bad of [b.subarray(0,-1),Buffer.from([36,4,0]),Buffer.from([36,4,9])])assert.throws(()=>nativeSetShuffle(event(bad.toString('hex'))));
    const bad=Buffer.from(b);bad[3]=2;assert.throws(()=>nativeSetShuffle(event(bad.toString('hex'))));
    bad.set(b);bad[7]=bad[3];bad[8]=bad[4];bad[9]=bad[5];bad[10]=bad[6];assert.throws(()=>nativeSetShuffle(event(bad.toString('hex'))));
  }
  assert.equal(nativeSetShuffle({opcode:50,raw:''}),null);
  assert.deepEqual(erasedSetCard({controller:1,location:4,sequence:2,position:8,code:99,name:'old',attack:2500,status:1,description:'old'}),
    {controller:1,location:4,sequence:2,position:8,code:0,name:''});
});

test('explicit destination cycles move concurrently, erase all old data first, and hold exactly .4 seconds',async()=>{
  const f=fixtures['42994702-p0'],b=Buffer.from(f.shuffle[0].raw,'hex'),old=nativeSetShuffle(f.shuffle[0]);
  old.forEach((m,i)=>b.set([m.from.controller,m.from.location,old[1-i].from.sequence,8],3+old.length*4+i*4));
  const e=event(b.toString('hex'),f.before.messageCount),snapshots=[],moves=[],callbacks=[];
  const previous={...f.before,cards:f.before.cards.map(c=>c.location===4?{...c,position:8}:c)};
  const p=new NativeDuelPlayback({dispatch(d){snapshots.push(structuredClone(d));},beginMove(m){moves.push(m);const cb={travel(){callbacks.push('travel');},complete(){callbacks.push('complete');}};return cb;}},()=>0);
  const done=p.start(previous,{...previous,fieldEvents:[e],messageCount:e.index+1},0);
  assert.equal(moves.length,2);assert.deepEqual(callbacks,['travel','travel']);
  const first=snapshots[0].cards.filter(c=>c.location===4);
  assert.ok(first.every(c=>c.code===0&&c.name===''&&!c.disabled));
  moves.forEach((m,i)=>{assert.equal(m.to.sequence,old[1-i].from.sequence);assert.deepEqual(m.motion,{duration:.2,height:10,gather:[0,5,-12]});});
  p.tick(.399);assert.equal(callbacks.length,2);p.tick(.001);await done;assert.equal(callbacks.length,4);
  const final=snapshots.at(-1).cards;
  moves.forEach(m=>assert.equal(final.find(c=>c.id===m.cardId).sequence,m.to.sequence));
});

test('four real-core streams reach exact snapshots, clear records on 36 and resync does not replay history',async()=>{
  for(const f of Object.values(fixtures))for(const viewer of [0,1]){
    const runtime=new DuelCardRuntime(sink),api=new DuelCardAPI();api.bind(runtime);
    const bridge=new NativeFieldBridge(api,field),frames=[];bridge.onFrame=s=>frames.push(structuredClone(s));
    bridge.apply(f.before,viewer);
    const done=bridge.present(f.after,viewer);
    for(let i=0;i<2000&&bridge.playback.playing;i++)bridge.playback.tick(1/60);
    await done;
    assert.deepEqual(runtime.inspect().cards.map(c=>({...c,buttons:[]})),projectCards(f.after,viewer).map(c=>({...c,position:c.position??1,buttons:[]})));
    assert.ok(frames.some(s=>s.fieldEvents.at(-1)?.opcode===36));
    const oldHistory=bridge.playback.inspect().history.length;
    await bridge.present(f.after,viewer,true);assert.equal(bridge.playback.inspect().history.length,oldHistory);
    assert.equal(runtime.inspect().moves.length,0);
    const at=f.shuffle[0].index,source=nativeSetShuffle(f.shuffle[0])[0].from;
    const hint={index:at-1,opcode:160,raw:Buffer.from([160,source.controller,4,source.sequence,8,3,7,0,0,0]).toString('hex')};
    assert.equal(nativeCardRecords({...f.after,fieldEvents:[hint,f.shuffle[0]]},new Map()).size,0);
    bridge.clear();runtime.dispose();
  }
});

test('source renderer gathers at .2, returns by .4, clears face/disabled and discards late old texture',async()=>{
  for(const viewer of [0,1]){
    const f=fixtures['42994702-p'+viewer],runtime=new DuelCardRuntime(sink),api=new DuelCardAPI();api.bind(runtime);
    const cards=projectCards(f.before,viewer).filter(c=>c.location===4).map(c=>({...c,position:8,disabled:true}));
    api.dispatch({type:'snapshot',cards});
    const camera=new THREE.PerspectiveCamera(),shadow=createDisabledGraveShadow(),depth=new THREE.DepthTexture(640,480);
    const model=new CardModelRuntime(runtime,new THREE.Group(),camera,()=>graveSceneInputs(camera,new THREE.DirectionalLight(),0,new THREE.Vector2(640,480),shadow,depth),new CardModelLibrary('assets/cards',io));
    await model.ready;
    assert.equal(model.inspect().fault,null);
    let release;model.setFaceResolver(()=>new Promise(r=>release=r));await Promise.resolve();
    const p=new NativeDuelPlayback(api,()=>0),e=f.shuffle[0];
    const previous={...f.before,cards:cards.map(c=>({...c,name:c.name??''})),messageCount:e.index};
    const done=p.start(previous,{...previous,fieldEvents:[e],messageCount:e.index+1},viewer);
    assert.equal(runtime.inspect().moves.length,2);
    assert.ok(runtime.inspect().cards.every(c=>c.code===0&&c.name===''&&!c.disabled));
    model.update(.2);for(const flight of model.flights.values())assert.ok(flight.model.root.position.distanceTo(new THREE.Vector3(0,5,viewer?12:-12))<1e-6);
    model.update(.2);for(const flight of model.flights.values())assert.ok(flight.model.root.position.distanceTo(flight.target)<1e-6);
    release?.('late-old-face');await new Promise(r=>setImmediate(r));
    assert.ok([...model.faces.values()].every(v=>v.texture===null));
    p.tick(.4);await done;assert.equal(model.flights.size,0);
    model.dispose();runtime.dispose();shadow.dispose();depth.dispose();
  }
});

test('real Hats control handover still plays shuffle and reprojects private faces before any movement',async()=>{
  for(const owner of [0,1]){
    const f=fixtures['81210420-p'+owner],runtime=new DuelCardRuntime(sink),api=new DuelCardAPI();api.bind(runtime);
    const bridge=new NativeFieldBridge(api,field),seen=[];bridge.onEvent=e=>{seen.push(e.opcode);return 0;};bridge.apply(f.before,owner);
    let first;const original=api.dispatch.bind(api);api.dispatch=e=>{if(!first)first=structuredClone(e);return original(e);};
    const done=bridge.present(f.after,1-owner);
    assert.equal(first.type,'snapshot');
    assert.ok(first.cards.filter(c=>c.controller===owner&&c.location===2).every(c=>c.code===0));
    for(let i=0;i<2000&&bridge.playback.playing;i++)bridge.playback.tick(1/60);
    await done;assert.ok(seen.includes(36));assert.equal(runtime.inspect().moves.length,0);
    runtime.dispose();
  }
});

test('resync during the .2 second gather cancels the old batch and never revives its erased identities',async()=>{
  const f=fixtures['42994702-p0'],runtime=new DuelCardRuntime(sink),api=new DuelCardAPI();api.bind(runtime);
  const bridge=new NativeFieldBridge(api,field);bridge.apply(f.before,0);
  const old=bridge.present(f.after,0);
  for(let i=0;i<1000&&!runtime.inspect().moves.some(m=>m.id.includes(':36:'));i++)bridge.playback.tick(1/120);
  assert.equal(runtime.inspect().moves.length,2);assert.ok(runtime.inspect().cards.filter(c=>c.location===4).every(c=>c.code===0));
  await bridge.present(f.after,0,true);await old;
  const restored=runtime.inspect().cards;assert.equal(runtime.inspect().moves.length,0);
  bridge.playback.tick(10);assert.deepEqual(runtime.inspect().cards,restored);assert.equal(runtime.inspect().moves.length,0);
  runtime.dispose();
});

test('confirmation/effect address caches erase old identity on 36 and reject reuse after shuffle',()=>{
  const f=fixtures['42994702-p0'],selected=nativeSetShuffle(f.shuffle[0]);
  const c=new SourceDuelConfirmations(new THREE.Group(),{},()=>({}),{load:()=>new Promise(()=>{})});
  const effects=new SourceDuelEffects({document:{prefabs:{}}},new THREE.Group(),()=>({}));
  selected.forEach(m=>{c.addresses.set(addressKey(m.from),{...m.from,code:123,name:'old',attack:999});effects.addresses.set(addressKey(m.from),123);});
  c.event(f.shuffle[0],f.after);effects.event(f.shuffle[0],f.after);
  assert.ok([...c.addresses.values()].every(x=>x.code===0&&x.name===''&&x.attack===undefined));
  assert.ok([...effects.addresses.values()].every(x=>x===0));
});

test('spell/trap zone SHUFFLE_SET_CARD accepts native POS_FACEDOWN (0x0a / 10) and rejects face-up positions',()=>{
  // Real ocgcore MSG_SHUFFLE_SET_CARD emitted when 来自活死人的呼声 (80749819) sets 3 copies of 活死人的呼声 (97077563).
  const raw='2408030108000a0108010a0108020a000000000000000000000000';
  const moves=nativeSetShuffle(event(raw,52));
  assert.equal(moves.length,3);
  moves.forEach((m,i)=>{
    assert.deepEqual(m.from,{controller:1,location:8,sequence:i,position:10,code:0,name:''});
    assert.deepEqual(m.to,m.from);
  });
  for(const badPos of [0,1,4,5]){
    const bad=Buffer.from(raw,'hex');
    bad[6]=badPos;
    assert.throws(()=>nativeSetShuffle(event(bad.toString('hex'))),/Invalid native shuffled card address/);
  }
});
