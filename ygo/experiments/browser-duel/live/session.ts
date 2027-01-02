import { CoreHost,loadCoreData,sha256 } from './core-host.mjs';
import { createWindbot } from './windbot/client.mjs';
import { Reader,splitMessages,responseBytes,privateMessage,privateQuery,hex,unhex,intBytes,type Prompt } from './protocol.mjs';
import { HostRandom } from './random.mjs';

export const locations=[1,2,4,8,16,32,64];
const queryFlags=0xe90fff,aiFlags=0xefffff;
async function read(path:string){const response=await fetch(path);if(!response.ok)throw new Error(`${path}: HTTP ${response.status}`);return response.text();}
export async function loadAssets(){
  const [data,cardsJson,deckText,dialogsJson,texts]=await Promise.all([loadCoreData(),read('windbot/cards.json'),read('windbot/deck.ydk'),read('windbot/dialogs.json'),read('texts.json').then(JSON.parse)]);
  return {data,cardsJson,deckText,dialogsJson,texts};
}
function parseDeck(text:string){
  const deck={main:[]as number[],extra:[]as number[],side:[]as number[]};let section='';
  for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim())){
    if(['#main','#extra','!side'].includes(line))section=line.slice(1);
    else if(/^\d+$/.test(line)){if(!(section in deck))throw new Error('Invalid deck section');deck[section as keyof typeof deck].push(Number(line));}
  }if(deck.main.length!==40||deck.extra.length!==15)throw new Error('Pinned Blue-Eyes deck differs');return deck;
}

export class LiveDuel {
  host:any;bot:any;duel!:number;seed:number;coreSeed:number;decks:any[];session=crypto.randomUUID();
  messages:any[]=[];chunks:any[]=[];responses:any[]=[];operations:any[]=[];aiTrace:any[]=[];aiQueries:any[]=[];
  prompt:Prompt|null=null;previousPrompt:Prompt|null=null;winner:any=null;fault:string|null=null;
  turn=0;turnPlayer=0;phase=1;lp=[8000,8000];hint='';aiCursor=0;disposed=false;aiDecisions=0;chainOpening=false;
  summonOptionsPending=false;optionIndices:number[]|null=null;
  static async start(assets:Awaited<ReturnType<typeof loadAssets>>,seed:number){
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Seed must be uint32');
    const game=new LiveDuel(assets,seed);
    try {
      game.host=await CoreHost.create(assets.data);
      game.bot=await createWindbot({cardsJson:assets.cardsJson,deckText:assets.deckText,dialogsJson:assets.dialogsJson,seed:seed&0x7fffffff});
      game.duel=game.host.createDuel(game.coreSeed);game.host.startDuel(game.duel,game.decks,5<<16);
      await game.pump();
      const initial=new Uint8Array(19),v=new DataView(initial.buffer);initial.set([4,1,5]);v.setInt32(3,8000,true);v.setInt32(7,8000,true);
      [40,15,40,15].forEach((n,i)=>v.setUint16(11+i*2,n,true));await game.exchange([initial]);
      await game.advanceAI();return game;
    }catch(error){game.dispose();throw error;}
  }
  constructor(public assets:Awaited<ReturnType<typeof loadAssets>>,seed:number){
    this.seed=seed;const rng=new HostRandom(seed);this.coreSeed=rng.next();
    this.decks=[parseDeck(assets.deckText),parseDeck(assets.deckText)];for(const deck of this.decks)rng.shuffle(deck.main);
  }
  describe(value:number){if(value<10000)return this.assets.texts.system[value]??`提示 ${value}`;return this.assets.texts.cards[value>>>4]?.strings[value&15]??`效果 ${value}`;}
  name(code:number){return this.assets.texts.cards[code]?.name??`卡片 ${code}`;}
  decorate(card:any){return {...card,name:this.name(card.code),description:this.assets.texts.cards[card.code]?.description??''};}
  query(player:number,location:number,flags:number){
    const m=this.host.module,size=m._query_field_card(this.duel,player,location,flags,this.host.output,0);
    if(size<0||size>=this.host.outputCapacity)throw new Error('Invalid core query size');return m.HEAPU8.slice(this.host.output,this.host.output+size);
  }
  querySnapshot(){
    const m=this.host.module,p=this.host.output,size=m._query_field_info(this.duel,p);
    if(size<0||size>=this.host.outputCapacity)throw new Error('Invalid field info size');
    const snapshot={fieldInfo:hex(m.HEAPU8.slice(p,p+size)),counts:[]as number[],fields:[]as string[]};
    for(let player=0;player<2;player++)for(const loc of locations){snapshot.counts.push(this.host.count(this.duel,player,loc));snapshot.fields.push(hex(this.query(player,loc,queryFlags)));}
    return snapshot;
  }
  record(message:any){
    const raw=unhex(message.raw),v=new DataView(raw.buffer),op=message.opcode;
    if([91,92,94,100].includes(op)){
      const seat=raw[1];
      if(seat!==0&&seat!==1)throw new Error('Invalid LP seat');
      const n=v.getUint32(2,true);
      this.lp[seat]=op===94?n:Math.max(0,this.lp[seat]+(op===92?n:-n));
    }
    message.index=this.messages.length;this.messages.push(message);
    if(op===40){this.turn++;this.turnPlayer=raw[1];}
    if(op===41)this.phase=v.getUint16(1,true);
    this.chainOpening=op===70;
    if(op===5){this.winner={player:raw[1],reason:raw[2]};this.prompt=null;}
    if(op===2&&raw[1]===3)this.hint=this.describe(v.getUint32(3,true));
    if(message.prompt){this.prompt={...message.prompt,id:`${this.session}:${message.index}`};}
    if(op===1){if(!this.previousPrompt)throw new Error('Native RETRY without a pending question');this.prompt={...this.previousPrompt,id:`${this.session}:retry:${message.index}`,retry:true};}
  }
  send(raw:Uint8Array,actor:'player'|'windbot'|'automatic',answer?:any){
    if(!this.prompt||this.winner||this.disposed)throw new Error('No active native question');
    let coreRaw=raw;
    if(this.prompt.opcode===14&&this.optionIndices){
      const index=raw.length===4?new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true):-1;
      if(index<0||index>=this.optionIndices.length)throw Error('Invalid summon option index');
      coreRaw=intBytes(this.optionIndices[index]);
    }
    const entry={kind:'response',prompt:this.prompt.opcode,player:this.prompt.player,raw:hex(raw),actor,answer,
      ...(hex(coreRaw)!==hex(raw)?{coreRaw:hex(coreRaw)}:{}),messageCount:this.messages.length,id:this.prompt.id,retry:!!this.prompt.retry};
    this.host.respond(this.duel,coreRaw);this.operations.push(entry);this.responses.push(entry);
    this.summonOptionsPending=this.prompt.opcode===11&&raw.length===4&&(new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true)&0xffff)===1;
    this.optionIndices=null;
    if(actor==='windbot')this.aiDecisions++;
    this.previousPrompt=this.prompt;this.prompt=null;
  }
  orderOptions(bytes:Uint8Array){
    const pending=this.summonOptionsPending;this.summonOptionsPending=false;this.optionIndices=null;
    // Original procedure enumeration uses unordered_set<effect*>. Sanctuary's
    // original strategy expects normal Link first and the same-name route second.
    if(!pending||bytes.length!==11||bytes[0]!==14||bytes[2]!==2)return bytes;
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),values=[v.getUint32(3,true),v.getUint32(7,true)],order=[1166,1295111*16];
    if(!order.every(id=>values.includes(id)))return bytes;
    this.optionIndices=order.map(id=>values.indexOf(id));
    const wire=bytes.slice(),w=new DataView(wire.buffer);order.forEach((id,i)=>w.setUint32(3+i*4,id,true));return wire;
  }
  async pump(){
    for(let budget=0;budget<20000;budget++){
      // Automatic ADD_CHAIN cost hints follow CHAINING before any intervening question.
      const native=this.host.process(this.duel),actual={...native,bytes:this.orderOptions(native.bytes)};
      const costHint=this.chainOpening&&!(actual.status&0x30000000)&&actual.bytes.length===7&&actual.bytes[0]===2&&actual.bytes[1]===4;
      const snapshot=costHint?null:this.querySnapshot();
      this.operations.push({kind:'process',status:actual.status,raw:hex(actual.bytes),...(hex(native.bytes)!==hex(actual.bytes)?{coreRaw:hex(native.bytes)}:{}),stateSha256:snapshot===null?null:await sha256(new TextEncoder().encode(JSON.stringify(snapshot)))});
      if(actual.bytes.length){const chunk={status:actual.status,raw:hex(actual.bytes)};this.chunks.push(chunk);for(const message of splitMessages(actual.bytes))this.record(message);}
      if(this.host.logs.length){
        const counts=new Map<string,number>();
        for(const x of this.host.logs){const m=String((x as {message:string}).message);counts.set(m,(counts.get(m)??0)+1);}
        throw new Error([...counts.entries()].map(([m,n])=>n>1?`${m} (×${n})`:m).join('\n'));
      }
      if(this.prompt?.opcode===16&&!this.prompt.choices.some(c=>c.card)){this.send(intBytes(-1),'automatic');continue;}
      if(this.prompt||this.winner)return;
      if(actual.status&0x20000000)throw new Error('Core ended without a native WIN');
      if(budget%32===0)await new Promise(resolve=>setTimeout(resolve,0));
    }throw new Error('Native process budget exceeded');
  }
  async exchange(messages:Uint8Array[]):Promise<Uint8Array[]>{
    const packets=messages.map(raw=>'01'+hex(raw)),replies=this.bot.exchange(packets).map((s:string)=>s.toLowerCase());
    const rows=this.aiQueries.filter(x=>x.exchange===this.aiTrace.length).map(({player,location,flags,source,masked})=>({player,location,flags,source,masked}));
    const digest=(value:any)=>sha256(new TextEncoder().encode(JSON.stringify(value)));
    const [packetSha256,queriesSha256]=await Promise.all([digest(packets),digest(rows)]);
    this.aiTrace.push({afterMessage:this.messages.length,packets,replies,packetSha256,queriesSha256});return replies.map(unhex);
  }
  updates(){
    const packets:Uint8Array[]=[];
    for(let player=0;player<2;player++)for(const loc of locations){
      if(loc===1||(loc===2&&player===0))continue;
      const source=this.query(player,loc,aiFlags),masked=privateQuery(source,player,loc);
      if(masked){const packet=new Uint8Array(3+masked.length);packet.set([6,player,loc]);packet.set(masked,3);packets.push(packet);
        this.aiQueries.push({exchange:this.aiTrace.length,afterMessage:this.messages.length,player,location:loc,flags:aiFlags,source:hex(source),masked:hex(masked)});}
    }return packets;
  }
  async advanceAI(){
    for(let budget=0;budget<256;budget++){
      const events=this.messages.slice(this.aiCursor);this.aiCursor=this.messages.length;const pending=this.prompt;
      const packets:Uint8Array[]=[];
      for(const event of events){if(event.prompt||event.opcode===1)continue;const raw=privateMessage(unhex(event.raw));if(raw)packets.push(raw);}
      packets.push(...this.updates());
      if(pending?.player===1){
        if(pending.retry)throw new Error('Original core rejected WindBot response');
        const message=this.messages.find(m=>m.index===Number(pending.id.split(':').at(-1)));if(!message)throw new Error('Missing live AI prompt');packets.push(unhex(message.raw));
      }
      const replies=await this.exchange(packets);
      if(replies.some(r=>r[0]===0x14)){this.winner={player:0,reason:0,source:'windbot_surrender'};this.prompt=null;return;}
      const answers=replies.filter(r=>r[0]===1).map(r=>r.slice(1));
      if(!pending||pending.player!==1){if(answers.length)throw new Error('WindBot answered outside its question');return;}
      if(answers.length!==1||!answers[0].length||answers[0].length>256)throw new Error('WindBot did not return exactly one bounded response');
      this.send(answers[0],'windbot');await this.pump();await new Promise(resolve=>setTimeout(resolve,0));
    }throw new Error('AI action budget exceeded');
  }
  async respond(id:string,answer:any){
    if(!this.prompt||this.prompt.id!==id||this.prompt.player!==0||this.fault||this.disposed)throw new Error('Stale or unavailable player question');
    const raw=responseBytes(this.prompt,answer); // Encoding errors preserve the pending prompt.
    try{this.send(raw,'player',answer);await this.pump();await this.advanceAI();}
    catch(error){this.fault=String(error);throw error;}
    return this.state();
  }
  state(){
    const cards:any[]=[],counts:Record<number,number>[]=[{},{}];
    if(!this.disposed)for(let player=0;player<2;player++)for(const loc of locations){
      counts[player][loc]=this.host.count(this.duel,player,loc);const r=new Reader(this.query(player,loc,queryFlags));
      while(r.at<r.data.length){const length=r.u32();if(length<4||length-4>r.data.length-r.at)throw new Error('Invalid card query row');if(length===4)continue;
        const q=new Reader(r.take(length-4)),flags=q.u32(),card:any={};
        for(const [bit,key]of [[1,'code'],[2,'address'],[4,'alias'],[8,'type'],[16,'level'],[32,'rank'],[64,'attribute'],[128,'race'],[256,'attack'],[512,'defense'],[1024,'baseAttack'],[2048,'baseDefense']]as const)if(flags&bit)card[key]=q.u32();
        if(flags&0x10000){
          const count=q.u32();
          // Field snapshots encode each monster's overlay count as a single byte.
          if(count>Math.floor((q.data.length-q.at)/4)||count>0xff)throw new Error('Invalid overlay count');
          card.overlays=Array.from({length:count},()=>q.u32());
        }
        if(flags&0x80000)card.status=q.u32();if(flags&0x200000)card.lscale=q.u32();if(flags&0x400000)card.rscale=q.u32();if(flags&0x800000){card.link=q.u32();card.linkMarker=q.u32();}
        if(q.at!==q.data.length)throw new Error('Unconsumed card query bytes');const address=card.address;delete card.address;
        Object.assign(card,{controller:address&255,location:(address>>>8)&255,sequence:(address>>>16)&255,position:address>>>24});
        for(const key of ['attack','defense','baseAttack','baseDefense'])if(card[key]>=0x80000000)card[key]-=0x100000000;cards.push(this.decorate(card));
      }
    }
    const prompt=this.prompt?structuredClone(this.prompt):null;
    if(prompt){prompt.hint=prompt.description?this.describe(prompt.description):this.hint;
      for(const key of ['cards','selected','mandatory'])if(prompt[key])prompt[key]=prompt[key].map((c:any)=>this.decorate(c));
      if(prompt.card)prompt.card=this.decorate(prompt.card);
      prompt.choices=prompt.choices.map(c=>({...c,card:c.card?this.decorate(c.card):null,effect:c.card?.description?this.describe(c.card.description):undefined}));
    }
    return {session:this.session,turn:this.turn,turnPlayer:this.turnPlayer,phase:this.phase,lp:[...this.lp],cards,counts,prompt,winner:this.winner,fault:this.fault,
      messageCount:this.messages.length,responseCount:this.responses.length,opponent:'windbot',ai:{name:'WindBot · 青眼白龙',decisions:this.aiDecisions},
      events:this.messages.slice(-40).map(m=>({index:m.index,opcode:m.opcode}))};
  }
  export(){return {schema:'mdpro3-browser-live-1',snapshotPolicy:'defer-chain-opening-hint-v1',optionOrderPolicy:'sanctuary-link-v1',session:this.session,seed:this.seed,coreSeed:this.coreSeed,options:5<<16,decks:this.decks,
    provenance:{runtime:'browser',core:'W-04 accepted WASM',strategy:'W-03 original Blue-Eyes',fixedReplayInputs:false},
    operations:this.operations,chunks:this.chunks,messages:this.messages,responses:this.responses,aiTrace:this.aiTrace,aiQueries:this.aiQueries,
    scriptHashes:this.host?.loadedScripts(),luaLogs:this.host?.logs,aiDiagnostics:this.bot?.diagnostics(),state:this.state(),memory:this.host?.memory()};}
  proof(){
    const state=this.state();const {cards,...summary}=state;
    return {schema:'mdpro3-browser-live-proof-1',snapshotPolicy:'defer-chain-opening-hint-v1',optionOrderPolicy:'sanctuary-link-v1',session:this.session,seed:this.seed,coreSeed:this.coreSeed,options:5<<16,decks:this.decks,
      provenance:{runtime:'browser',core:'W-04 accepted WASM',strategy:'W-03 original Blue-Eyes',fixedReplayInputs:false},
      operations:this.operations,aiTrace:this.aiTrace.map(({afterMessage,replies,packetSha256,queriesSha256})=>({afterMessage,replies,packetSha256,queriesSha256})),
      scriptHashes:this.host.loadedScripts(),luaLogs:this.host.logs,aiDiagnostics:this.bot.diagnostics(),state:summary,memory:this.host.memory()};
  }
  dispose(){if(this.disposed)return;this.bot?.dispose();this.host?.dispose();this.disposed=true;}
}
