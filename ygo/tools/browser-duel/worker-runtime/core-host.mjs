import { resourceFetch, resourceModuleURL } from '@mdpro3/ResourceLoader';
import { runtimeURL } from '@mdpro3/ResourceConfig';

import { DATA_LOCK } from './data-lock.mjs';

export function hex(bytes) { return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''); }
export async function sha256(bytes) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))); }
async function read(path) {
  const response=await resourceFetch(runtimeURL(path));
  if(!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}
export async function loadCoreData() {
  const [manifestBytes,cards,scripts]=await Promise.all(['data-manifest.json','cards.bin','scripts.bin'].map(read));
  if(await sha256(manifestBytes)!==DATA_LOCK.manifestSha256) throw new Error('Core data manifest hash mismatch');
  const manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
  if(manifest.databaseSha256!==DATA_LOCK.databaseSha256 || manifest.scriptZipSha256!==DATA_LOCK.scriptZipSha256) throw new Error('Core input version mismatch');
  if(await sha256(cards)!==manifest.cardsSha256 || await sha256(scripts)!==manifest.scriptsSha256) throw new Error('Core data bytes hash mismatch');
  if(cards.length!==manifest.cardCount*80 || scripts.length!==manifest.scriptsBytes) throw new Error('Core data length mismatch');
  const indices=new Map();const view=new DataView(cards.buffer,cards.byteOffset,cards.byteLength);
  for(let at=0;at<cards.length;at+=80) indices.set(view.getUint32(at,true),at);
  if(indices.size!==manifest.cardCount) throw new Error('Duplicate card identity');
  return {manifest,cards,scripts,indices};
}

export class CoreHost {
  static async create(data, extraScripts={}) {
    const {default:createOcgcore}=await import(/* webpackIgnore: true */ await resourceModuleURL(runtimeURL('ocgcore.mjs'))); const module=await createOcgcore({ locateFile: name => runtimeURL(name), wasmBinary:new Uint8Array(await (await resourceFetch(runtimeURL('ocgcore.wasm'))).arrayBuffer()) });
    return new CoreHost(module,data,extraScripts);
  }
  constructor(module,data,extraScripts) {
    this.module=module;this.data=data;this.handles=new Set();this.scriptBuffers=new Map();
    this.logs=[];this.missingScripts=new Set();this.disposed=false;this.scriptBytes=0;
    this.extras=new Map(Object.entries(extraScripts).map(([name,text])=>[name,new TextEncoder().encode(text)]));
    for(const name of this.extras.keys()) if(data.manifest.scripts[name]) throw new Error('Test script would replace original script');
    if(module._w04_card_bytes()!==80 || module._w04_rule_offset()!==76 || module._w04_response_bytes()!==256 || module._w04_pointer_bytes()!==4) throw new Error('Core WASM ABI mismatch');
    this.outputCapacity=1024*1024;
    this.output=module._malloc(this.outputCapacity);this.logBuffer=module._malloc(4096);this.response=module._malloc(256);
    this.callbacks=[
      module.addFunction((code,target)=>{
        module.HEAPU8.fill(0,target,target+80);
        const offset=data.indices.get(code>>>0);
        if(offset!==undefined) module.HEAPU8.set(data.cards.subarray(offset,offset+80),target);
        return 0;
      },'iii'),
      module.addFunction((namePointer,lengthPointer)=>{
        const name=module.UTF8ToString(namePointer).replace(/\\/g,'/').replace(/^\.\//,'');
        if(name.split('/').includes('..')) { module.HEAP32[lengthPointer>>2]=0;return 0; }
        if(!this.scriptBuffers.has(name)) {
          const entry=data.manifest.scripts[name];
          const bytes=this.extras.get(name) ?? (entry?data.scripts.subarray(entry[0],entry[0]+entry[1]):null);
          if(!bytes) {this.missingScripts.add(name);module.HEAP32[lengthPointer>>2]=0;return 0;}
          const pointer=module._malloc(bytes.length+1);
          if(!pointer) throw new Error('Script allocation failed');
          module.HEAPU8.set(bytes,pointer);module.HEAPU8[pointer+bytes.length]=0;
          this.scriptBuffers.set(name,{pointer,length:bytes.length});this.scriptBytes+=bytes.length+1;
        }
        const entry=this.scriptBuffers.get(name);module.HEAP32[lengthPointer>>2]=entry.length;return entry.pointer;
      },'iii'),
      module.addFunction((duel,kind)=>{
        module._get_log_message(duel,this.logBuffer);
        this.logs.push({kind,message:module.UTF8ToString(this.logBuffer)});return 0;
      },'iii'),
    ];
    module._set_card_reader(this.callbacks[0]);module._set_script_reader(this.callbacks[1]);module._set_message_handler(this.callbacks[2]);
  }
  requireHandle(handle) {
    if(this.disposed) throw new Error('Core host has been disposed');
    if(!this.handles.has(handle)) throw new Error('Unknown or destroyed duel handle');
  }
  createDuel(seed) {
    if(this.disposed) throw new Error('Core host has been disposed');
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff) throw new RangeError('Seed must be uint32');
    const handle=this.module._create_duel(seed);
    if(!handle) throw new Error('Core returned a null duel');
    this.handles.add(handle);return handle;
  }
  startDuel(handle,decks,options) {
    this.requireHandle(handle);
    if(!Array.isArray(decks)||decks.length!==2) throw new Error('Exactly two loaded decks required');
    for(let player=0;player<2;player++) {
      this.module._set_player_info(handle,player,8000,5,1);
      for(const [section,location] of [['main',1],['extra',64]]) {
        for(const code of [...decks[player][section]].reverse()) {
          if(!this.data.indices.has(code)) throw new Error(`Card missing from pinned CDB: ${code}`);
          this.module._new_card(handle,code,player,player,location,0,8);
        }
      }
    }
    this.module._start_duel(handle,options);
  }
  process(handle) {
    this.requireHandle(handle);
    const status=this.module._process(handle)>>>0;
    const length=status&0x0fffffff;
    if(length>this.outputCapacity) throw new Error('Core message exceeds allocated output buffer');
    const actual=this.module._get_message(handle,this.output);
    if(actual!==length) throw new Error('Core process/get_message sizes differ');
    return {status,bytes:this.module.HEAPU8.slice(this.output,this.output+length)};
  }
  respond(handle,bytes) {
    this.requireHandle(handle);
    if(!(bytes instanceof Uint8Array)||bytes.length===0||bytes.length>256) throw new RangeError('Response requires 1..256 bytes');
    this.module.HEAPU8.fill(0,this.response,this.response+256);
    this.module.HEAPU8.set(bytes,this.response);this.module._set_responseb(handle,this.response);
  }
  count(handle,player,location) {this.requireHandle(handle);return this.module._query_field_count(handle,player,location);}
  preload(handle,name) {
    this.requireHandle(handle);const bytes=new TextEncoder().encode(name+'\0');const ptr=this.module._malloc(bytes.length);
    try {this.module.HEAPU8.set(bytes,ptr);return this.module._preload_script(handle,ptr);} finally {this.module._free(ptr);}
  }
  endDuel(handle) {this.requireHandle(handle);this.module._end_duel(handle);this.handles.delete(handle);}
  memory() {
    return {wasmMemoryBytes:this.module.HEAPU8.buffer.byteLength,nativeAllocatorUsed:this.module._w04_heap_used(),
      activeDuels:this.handles.size,scriptBuffers:this.scriptBuffers.size,scriptBufferBytes:this.scriptBytes,
      callbackSlots:this.disposed?0:this.callbacks.length,disposed:this.disposed};
  }
  loadedScripts() {return Object.fromEntries([...this.scriptBuffers].map(([name])=>[name,this.data.manifest.scripts[name]?.[2]??'acceptance-only test script']));}
  dispose() {
    if(this.disposed)return;
    for(const handle of [...this.handles]) this.endDuel(handle);
    for(const {pointer} of this.scriptBuffers.values()) this.module._free(pointer);
    this.scriptBuffers.clear();this.scriptBytes=0;
    this.module._free(this.output);this.module._free(this.logBuffer);this.module._free(this.response);
    this.module._set_card_reader(0);this.module._set_script_reader(0);this.module._set_message_handler(0);
    for(const slot of this.callbacks)this.module.removeFunction(slot);
    this.disposed=true;
  }
}
