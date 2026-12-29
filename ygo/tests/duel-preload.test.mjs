import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){try{return next(s,c);}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e;}}});
const {duelCardCodes,duelPreloadPlan,duelPreloadSoundNames,prepareDuelBytes,streamBackgroundDuelFiles}=await import('../src/core/resources/DuelPreload.ts');
const {configureResourceRoots}=await import('../src/core/resources/ResourceConfig.ts');
const {registerResourceCatalogs,prepareResource,resourceFetch,resourceProgress,disposeResourceLoader}=await import('../src/core/resources/ResourceLoader.ts');
const {resourceDigest}=await import('../src/core/resources/ResourceManifest.ts');
const deck='#main\n123\n123\n#extra\n456\n!side\n789\n';
test('both decks and extra/side cards are deduplicated without treating cosmetic IDs as cards',()=>{
 assert.deepEqual(duelCardCodes([deck,deck+'#field\n1090001\n']),[123,456,789]);
});
test('plan selects common duel data, selected mats/art, exact BGM and avoids full library or duplicate compression',()=>{
 configureResourceRoots({assetRoot:'https://cdn.test/assets/',runtimeRoot:'https://cdn.test/runtime/'});
 const paths=['duel-presentation/cinematics.json','duel-presentation/cinematics.json.gz','deck-editor/art/123.webp',
  'deck-editor/art/999.webp','cards/closeups/123.png','cards/closeups/999.png','audio/bgm/BGM_A.ogg','audio/bgm/BGM_B.ogg',
  'mats/Mat_001/manifest.json','mats/Mat_002/manifest.json','audio/se_field/SE_FIELD_MAT001_PHASE1_P.ogg','audio/se_field/SE_FIELD_MAT002_PHASE1_P.ogg'];
 const cat=Object.fromEntries(paths.map((p,i)=>[p,[i+1,String(i+1).padStart(64,'0')]]));
 const runtime={'core-host.mjs':[1,'a'.repeat(64)],'windbot/main.js':[2,'b'.repeat(64)],'windbot/main.js.gz':[3,'c'.repeat(64)]};
 const selected=duelPreloadPlan(cat,runtime,[123],['Mat_001'],['BGM_A'],false).map(f=>f.path);
 for(const path of ['duel-presentation/cinematics.json.gz','deck-editor/art/123.webp','cards/closeups/123.png','audio/bgm/BGM_A.ogg','mats/Mat_001/manifest.json','core-host.mjs'])assert.ok(selected.includes(path),path);
 for(const path of ['duel-presentation/cinematics.json','deck-editor/art/999.webp','cards/closeups/999.png','audio/bgm/BGM_B.ogg','mats/Mat_002/manifest.json','windbot/main.js','windbot/main.js.gz','audio/se_field/SE_FIELD_MAT002_PHASE1_P.ogg'])assert.ok(!selected.includes(path),path);
 assert.ok(!duelPreloadPlan({},runtime,[],[],[],true).some(f=>f.path==='windbot/main.js'));
});
test('verified prepared bytes survive cache unavailability and avoid later network reads',async()=>{
 disposeResourceLoader();globalThis.caches=undefined;
 const text='verified',hash=await resourceDigest(new TextEncoder().encode(text));let calls=0;
 registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{assets:async()=>({'test.txt':[text.length,hash]}),runtime:async()=>({})});
 globalThis.fetch=async()=>{calls++;return new Response(text);};
 await prepareResource({url:'https://cdn.test/assets/test.txt',bytes:text.length,sha256:hash},new AbortController().signal);
 globalThis.fetch=async()=>{throw Error('offline');};
 assert.equal(await(await resourceFetch('https://cdn.test/assets/test.txt')).text(),text);assert.equal(calls,1);
 disposeResourceLoader();
});
test('failed preparation rejects and never advances to core start; retry can use the same start gate',async()=>{
 const text='ok',hash=await resourceDigest(new TextEncoder().encode(text));let startCalls=0;
 configureResourceRoots({assetRoot:'https://cdn.test/assets/',runtimeRoot:'https://cdn.test/runtime/'});
 registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{assets:async()=>({'duel-ui/a.png':[2,hash]}),runtime:async()=>({})});
 globalThis.fetch=async()=>new Response('',{status:404});
 await assert.rejects(prepareDuelBytes([deck],[],[],false,()=>{},new AbortController().signal).then(()=>startCalls++));assert.equal(startCalls,0);
 globalThis.fetch=async()=>new Response(text);const progress=[];
 await prepareDuelBytes([deck],[],[],false,p=>progress.push(p),new AbortController().signal).then(()=>startCalls++);
 assert.equal(startCalls,1);assert.equal(progress.at(-1).completed,progress.at(-1).total);disposeResourceLoader();
});
test('cancelling preparation aborts the active download and prevents core start',async()=>{
 let started;const ready=new Promise(resolve=>started=resolve);let aborted=false,core=false;
 const hash='f'.repeat(64);registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{assets:async()=>({'duel-ui/a.png':[2,hash]}),runtime:async()=>({})});
 globalThis.fetch=(_url,{signal})=>new Promise((_resolve,reject)=>{signal.addEventListener('abort',()=>{aborted=true;reject(new DOMException('cancel','AbortError'));},{once:true});started();});
 const controller=new AbortController(),pending=prepareDuelBytes([deck],[],[],false,()=>{},controller.signal).then(()=>core=true);
 await ready;controller.abort();await assert.rejects(pending);assert.equal(core,false);assert.equal(aborted,true);disposeResourceLoader();
});
test('warm-start preload skips body reads and SHA-256 rehashing for persisted entries while still fetching missing files',async()=>{
 disposeResourceLoader();
 const rows=new Map();let opens=0,matches=0,keysCalls=0,fetches=0,digests=0;
 const cache={
  async match(key){matches++;return rows.get(String(key.url??key))?.clone();},
  async put(key,response){rows.set(String(key.url??key),response.clone());},
  async delete(key){return rows.delete(String(key.url??key));},
  async keys(){keysCalls++;return [...rows.keys()].map(k=>new Request(k));},
 };
 const savedCaches=globalThis.caches,savedFetch=globalThis.fetch,origDigest=crypto.subtle.digest.bind(crypto.subtle);
 const cachedText='already-verified',missingText='newly-added';
 const cachedHash=await resourceDigest(new TextEncoder().encode(cachedText));
 const missingHash=await resourceDigest(new TextEncoder().encode(missingText));
 rows.set('https://mdpro3.invalid/sha256/'+cachedHash,new Response(cachedText,{headers:{'x-mdpro3-bytes':String(cachedText.length)}}));
 globalThis.caches={async open(){opens++;return cache;}};
 crypto.subtle.digest=(...args)=>{digests++;return origDigest(...args);};
 globalThis.fetch=async url=>{fetches++;assert.ok(String(url).endsWith('duel-ui/new.png'));return new Response(missingText);};
 try {
  configureResourceRoots({assetRoot:'https://cdn.test/assets/',runtimeRoot:'https://cdn.test/runtime/'});
  registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{
   assets:async()=>({'duel-ui/warm.png':[cachedText.length,cachedHash],'duel-ui/new.png':[missingText.length,missingHash]}),
   runtime:async()=>({}),
  });
  const beforeHits=resourceProgress().hits,progress=[];
  await prepareDuelBytes([deck],[],[],false,p=>progress.push(p),new AbortController().signal);
  assert.equal(opens,1);assert.equal(keysCalls,1);
  // Only missing file fetched and hashed; warm entry skipped body match & SHA-256.
  assert.equal(fetches,1);assert.equal(digests,1);assert.equal(matches,1);
  assert.equal(resourceProgress().hits-beforeHits,1);
  assert.equal(progress.at(-1).completed,2);assert.equal(progress.at(-1).total,2);
  // Subsequent resourceFetch on warm entry uses trusted cache without rehashing.
  assert.equal(await(await resourceFetch('https://cdn.test/assets/duel-ui/warm.png')).text(),cachedText);
  assert.equal(digests,1);assert.equal(fetches,1);
 } finally {
  crypto.subtle.digest=origDigest;globalThis.caches=savedCaches;globalThis.fetch=savedFetch;disposeResourceLoader();
 }
});
test('quota denial during preload retains verified bytes in memory for later offline fetch',async()=>{
 disposeResourceLoader();
 const cache={async match(){return undefined;},async put(){throw new DOMException('quota','QuotaExceededError');},async delete(){return false;},async keys(){return [];}};
 const savedCaches=globalThis.caches,savedFetch=globalThis.fetch;
 const text='quota-fallback',hash=await resourceDigest(new TextEncoder().encode(text));
 globalThis.caches={async open(){return cache;}};
 globalThis.fetch=async()=>new Response(text);
 try {
  registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{assets:async()=>({'duel-ui/q.png':[text.length,hash]}),runtime:async()=>({})});
  await prepareResource({url:'https://cdn.test/assets/duel-ui/q.png',bytes:text.length,sha256:hash},new AbortController().signal);
  globalThis.fetch=async()=>{throw Error('offline');};
  assert.equal(await(await resourceFetch('https://cdn.test/assets/duel-ui/q.png')).text(),text);
 } finally {
  globalThis.caches=savedCaches;globalThis.fetch=savedFetch;disposeResourceLoader();
 }
});
test('plan includes previously missed runtime-required files, selected appearance assets, and full sound names across wav/shared hashes',()=>{
 configureResourceRoots({assetRoot:'https://cdn.test/assets/',runtimeRoot:'https://cdn.test/runtime/'});
 const dupGraveHash='1'.repeat(64);
 const dupChainHash='2'.repeat(64);
 const cat={
  'duel-presentation/interactions.json':[10,'a1'.repeat(32)],
  'duel-presentation/interactions.json.gz':[5,'a2'.repeat(32)],
  'mats/Mat_001/source_materials_near.json':[11,'a3'.repeat(32)],
  'mats/Mat_001/source_materials_far.json':[12,'a4'.repeat(32)],
  'mats/Mat_002/source_materials_near.json':[13,'a5'.repeat(32)],
  'cinematics-28/exodia-spine/source.json':[14,'a6'.repeat(32)],
  'deck-editor/cards.json':[15,'a7'.repeat(32)],
  'deck-editor/samples.json':[16,'a8'.repeat(32)],
  'deck-editor/finish/programs.json':[17,'a9'.repeat(32)],
  'deck-editor/finish/overrides/CardMask_L.png':[18,'aa'.repeat(32)],
  'deck-editor/finish/RoyalStyleUI-progVertex.asm.txt':[19,'ab'.repeat(32)],
  'monster-cutins/manifest.json':[20,'ac'.repeat(32)],
  'card-expand/layout.json':[21,'ad'.repeat(32)],
  'card-picture-save/layout.json':[22,'ae'.repeat(32)],
  'graves/Grave_activation_Grave.json':[23,'af'.repeat(32)],
  'graves/Grave_activation_Exclude.json':[24,'b0'.repeat(32)],
  'graves/shared/00/mesh.json':[25,'b1'.repeat(32)],
  'graves/Grave_002_near.json':[26,'b2'.repeat(32)],
  'graves/Grave_003_near.json':[27,'b3'.repeat(32)],
  'grave-kits/shaders.json':[28,'b4'.repeat(32)],
  'grave-kits/Grave_004_far.json.gz':[29,'b5'.repeat(32)],
  'grave-kits/Grave_005_far.json.gz':[30,'b6'.repeat(32)],
  'protectors/shared/34/348e9e141745239ece21b3a591aad98467982a90d6ea4157e90b2bcb82fe9e40.png':[31,'b7'.repeat(32)],
  'protectors/shared/00/unused.png':[32,'b8'.repeat(32)],
  'mates/catalog.json':[33,'b9'.repeat(32)],
  'mates/shaders.json':[34,'ba'.repeat(32)],
  'mates/M04041_Model.json.gz':[35,'bb'.repeat(32)],
  'mates/M07188_Model.json.gz':[36,'bc'.repeat(32)],
  'mates/AvatarStand_003_near.json.gz':[37,'bd'.repeat(32)],
  'mates/AvatarStand_001_near.json.gz':[38,'be'.repeat(32)],
  'audio/se_grave/SE_CEMETARY_ABSORB.wav':[39,dupGraveHash],
  'audio/se_grave/SE_EXCLUSION_ABSORB.wav':[39,dupGraveHash],
  'audio/se_duel/SE_DUELCHAIN_STACK01.ogg':[40,dupChainHash],
  'audio/se_duel/SE_DUELCHAIN_STACK02.ogg':[40,dupChainHash],
  'mates/audio/SE_M04041_c.ogg':[41,'bf'.repeat(32)],
  'mates/audio/SE_M07188_c.ogg':[42,'c0'.repeat(32)],
 };
 const appearance={graves:['Grave_002','Grave_004'],protectors:[1070001],mates:[1000003],stands:[1110002]};
 const selected=duelPreloadPlan(cat,{},[],['Mat_001'],[],false,appearance).map(f=>f.path);
 for(const path of [
  'duel-presentation/interactions.json',
  'mats/Mat_001/source_materials_near.json',
  'mats/Mat_001/source_materials_far.json',
  'cinematics-28/exodia-spine/source.json',
  'deck-editor/cards.json',
  'deck-editor/samples.json',
  'deck-editor/finish/programs.json',
  'deck-editor/finish/overrides/CardMask_L.png',
  'monster-cutins/manifest.json',
  'card-expand/layout.json',
  'card-picture-save/layout.json',
  'graves/Grave_activation_Grave.json',
  'graves/Grave_activation_Exclude.json',
  'graves/shared/00/mesh.json',
  'graves/Grave_002_near.json',
  'grave-kits/shaders.json',
  'grave-kits/Grave_004_far.json.gz',
  'protectors/shared/34/348e9e141745239ece21b3a591aad98467982a90d6ea4157e90b2bcb82fe9e40.png',
  'mates/catalog.json',
  'mates/shaders.json',
  'mates/M04041_Model.json.gz',
  'mates/AvatarStand_003_near.json.gz',
 ])assert.ok(selected.includes(path),path);
 for(const path of [
  'duel-presentation/interactions.json.gz',
  'mats/Mat_002/source_materials_near.json',
  'deck-editor/finish/RoyalStyleUI-progVertex.asm.txt',
  'graves/Grave_003_near.json',
  'grave-kits/Grave_005_far.json.gz',
  'protectors/shared/00/unused.png',
  'mates/M07188_Model.json.gz',
  'mates/AvatarStand_001_near.json.gz',
 ])assert.ok(!selected.includes(path),path);
 const sounds=duelPreloadSoundNames(cat,['Mat_001'],appearance);
 for(const name of ['SE_CEMETARY_ABSORB','SE_EXCLUSION_ABSORB','SE_DUELCHAIN_STACK01','SE_DUELCHAIN_STACK02','SE_M04041_c'])
  assert.ok(sounds.includes(name),name);
 assert.ok(!sounds.includes('SE_M07188_c'),'unrelated mate audio should not be decoded into Web Audio');
});

test('two distinct mats skip opposite-side dead files and prepareDuelBytes splits core vs priority background stream',async()=>{
 disposeResourceLoader();
 const rows=new Map();
 const cache={
  async match(key){return rows.get(String(key.url??key))?.clone();},
  async put(key,response){rows.set(String(key.url??key),response.clone());},
  async delete(key){return rows.delete(String(key.url??key));},
  async keys(){return [...rows.keys()].map(k=>new Request(k));},
 };
 const savedCaches=globalThis.caches,savedFetch=globalThis.fetch;
 globalThis.caches={async open(){return cache;}};
 const files={
  'mats/Mat_001/source_materials_near.json':'m1-near',
  'mats/Mat_001/source_materials_far.json':'m1-far',
  'mats/Mat_001/damage_animations_near.json':'m1-dmg',
  'mats/Mat_004/source_materials_far.json':'m4-far',
  'mats/Mat_004/source_materials_near.json':'m4-near',
  'deck-editor/art/123.webp':'art-123',
  'duel-ui/layout.json':'ui-layout',
  'duel-ui/Texture/Icons_Counter/c1.png':'counter-icon',
  'audio/bgm/BGM_A.ogg':'bgm-a',
  'cards/closeups/123.png':'closeup-123',
  'cinematics-28/link/a.json':'cin-link',
 };
 const cat={};
 for(const [p,txt] of Object.entries(files)) cat[p]=[txt.length,await resourceDigest(new TextEncoder().encode(txt))];
 const rtText='wasm-core';
 const runtime={'ocgcore.wasm':[rtText.length,await resourceDigest(new TextEncoder().encode(rtText))]};
 const fetched=[];
 globalThis.fetch=async url=>{
  const s=String(url);fetched.push(s);
  for(const [p,txt] of Object.entries(files)) if(s.endsWith(p)) return new Response(txt);
  if(s.endsWith('ocgcore.wasm')) return new Response(rtText);
  return new Response('',{status:404});
 };
 try{
  configureResourceRoots({assetRoot:'https://cdn.test/assets/',runtimeRoot:'https://cdn.test/runtime/'});
  registerResourceCatalogs({assets:'https://cdn.test/assets/',runtime:'https://cdn.test/runtime/'},{assets:async()=>cat,runtime:async()=>runtime});
  const res=await prepareDuelBytes([deck],['Mat_001','Mat_004'],['BGM_A'],false,()=>{},new AbortController().signal);
  const blockingPaths=res.files.map(f=>f.path);
  const bgPaths=res.backgroundFiles.map(f=>f.path);
  // Core files block; opposite mat sides excluded completely; heavy/secondary assets deferred in priority order.
  for(const p of ['ocgcore.wasm','deck-editor/art/123.webp','duel-ui/layout.json','mats/Mat_001/source_materials_near.json','mats/Mat_004/source_materials_far.json'])
   assert.ok(blockingPaths.includes(p),`expected blocking: ${p}`);
  for(const p of ['mats/Mat_001/source_materials_far.json','mats/Mat_004/source_materials_near.json'])
   assert.ok(!blockingPaths.includes(p)&&!bgPaths.includes(p),`opposite side must be skipped: ${p}`);
  for(const p of ['cards/closeups/123.png','audio/bgm/BGM_A.ogg','cinematics-28/link/a.json','mats/Mat_001/damage_animations_near.json','duel-ui/Texture/Icons_Counter/c1.png'])
   assert.ok(bgPaths.includes(p),`expected background: ${p}`);
  assert.ok(bgPaths.indexOf('cards/closeups/123.png')<bgPaths.indexOf('duel-ui/Texture/Icons_Counter/c1.png'),'priority 1 must precede priority 3');
  // Stream background files cleanly into CacheStorage.
  await streamBackgroundDuelFiles(res.backgroundFiles,new AbortController().signal);
  assert.equal(rows.size,blockingPaths.length+bgPaths.length);
 }finally{
  globalThis.caches=savedCaches;globalThis.fetch=savedFetch;disposeResourceLoader();
 }
});
