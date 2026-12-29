// Transport-only port of the accepted native wire.py and local_ai.py.
// Layout authority: original MDPro3 DuelMessage + W-01/W-05 captured core bytes.
export type Ref = {code:number;controller:number;location:number;sequence:number;[key:string]:any};
export type Prompt = {opcode:number;kind:string;choices:any[];player:number;[key:string]:any};
export const hex=(bytes:Uint8Array)=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export function unhex(text:string){
  if(typeof text!=='string'||text.length%2||/[^0-9a-f]/i.test(text))throw new Error('Invalid hexadecimal input');
  return Uint8Array.from(text.match(/../g)??[],x=>parseInt(x,16));
}
export class Reader {
  at=0;
  constructor(public data:Uint8Array){}
  take(n:number){if(n<0||this.at+n>this.data.length)throw new Error('Truncated native message');const v=this.data.slice(this.at,this.at+n);this.at+=n;return v;}
  u8(){return this.take(1)[0];}
  u16(){const b=this.take(2);return new DataView(b.buffer).getUint16(0,true);}
  u32(){const b=this.take(4);return new DataView(b.buffer).getUint32(0,true);}
  card(gps=true,parameter=false):Ref{const c:Ref={code:this.u32()&0x7fffffff,controller:this.u8(),location:this.u8(),sequence:this.u8()};if(gps)c.position=this.u8();if(parameter)c.parameter=this.u32();return c;}
}
const prompts=new Set([10,11,12,13,14,15,16,18,19,20,21,22,23,24,25,26,132,140,141,142,143]);
const fixed:Record<number,number>={1:0,2:6,3:0,5:2,32:1,34:1,35:1,37:0,38:6,40:1,41:2,50:16,53:9,54:8,55:16,56:4,60:8,61:0,62:8,63:0,64:8,65:0,70:16,71:1,72:1,73:1,74:0,75:1,76:1,91:5,92:5,93:8,94:5,95:4,96:8,97:8,100:5,101:7,102:7,110:8,111:26,112:0,113:0,114:0,120:8,133:1,160:9,165:6,170:4};
function readPrompt(op:number,r:Reader):Prompt {
  const p:Prompt={opcode:op,kind:'choice',choices:[],player:0};
  const many=(n:number,fn:()=>any)=>Array.from({length:n},fn);
  if(op===23){p.kind='cards';p.mode=r.u8();p.player=r.u8();p.target=r.u32();p.min=r.u8();p.max=r.u8();p.mandatory=many(r.u8(),()=>r.card(false,true));p.cards=many(r.u8(),()=>r.card(false,true));return p;}
  p.player=r.u8();const choice=(label:string,value:number,card:any=null)=>p.choices.push({label,value,card});
  if(op===10||op===11){
    const groups:any[]=op===10?[[0,'发动',true],[1,'攻击','attack']]:[[0,'通常召唤',false],[1,'特殊召唤',false],[2,'改变表示形式',false],[3,'覆盖怪兽',false],[4,'覆盖魔法／陷阱',false],[5,'发动',true]];
    for(const [action,label,extra]of groups){const count=r.u8();for(let i=0;i<count;i++){const c=r.card(false);if(extra===true)c.description=r.u32();if(extra==='attack')c.direct=!!r.u8();choice(label,action|(i<<16),c);}}
    const tail:any[]=op===11?[['进入战斗阶段',6],['结束回合',7],['洗切手牌',8]]:[['进入主要阶段 2',2],['结束回合',3]];
    for(const [label,value]of tail)if(r.u8())choice(label,value);
  }else if(op===12||op===13){if(op===12)p.card=r.card();p.description=r.u32();choice('是／发动',1);choice('否',0);
  }else if(op===14||op===143){const n=r.u8();for(let i=0;i<n;i++)choice(String(r.u32()),i);
  }else if(op===15||op===20){p.kind='cards';p.cancelable=!!r.u8();p.min=r.u8();p.max=r.u8();p.cards=many(r.u8(),()=>r.card());if(op===20)for(const c of p.cards){c.tribute=c.position;delete c.position;}
  }else if(op===26){p.kind='toggle';p.finishable=!!r.u8();p.cancelable=!!r.u8();p.min=r.u8();p.max=r.u8();p.cards=many(r.u8(),()=>r.card());p.selected=many(r.u8(),()=>r.card());
  }else if(op===16){const n=r.u8();p.specialCount=r.u8();p.timing=[r.u32(),r.u32()];p.forced=false;for(let i=0;i<n;i++){const flag=r.u8(),forced=!!r.u8(),c=r.card();Object.assign(c,{flag,forced,description:r.u32()});p.forced||=forced;choice('连锁发动',i,c);}if(!p.forced)choice('不连锁／继续',-1);
  }else if(op===18||op===24){p.kind='places';p.count=r.u8();p.blocked=r.u32();p.places=[];for(let bit=0;bit<32;bit++){const sequence=bit%8,location=bit%16<8?4:8;if(!(p.blocked&(1<<bit))&&sequence<(location===4?7:8))p.places.push({controller:p.player^(bit>>4),location,sequence});}
  }else if(op===19){p.code=r.u32();const mask=r.u8();for(const [value,label]of [[1,'表侧攻击'],[2,'里侧攻击'],[4,'表侧守备'],[8,'里侧守备']]as const)if(mask&value)choice(label,value);
  }else if(op===22){p.kind='counters';p.counterType=r.u16();p.count=r.u16();p.cards=many(r.u8(),()=>({...r.card(false),available:r.u16()}));
  }else if(op===21||op===25){p.kind='sort';p.cards=many(r.u8(),()=>r.card(false));
  }else if(op===140||op===141){p.kind='bits';p.count=r.u8();p.mask=r.u32();for(let bit=0;bit<32;bit++)if(p.mask&(1<<bit))choice(String(2**bit),2**bit);
  }else if(op===142){p.kind='announce';p.filters=many(r.u8(),()=>r.u32());
  }else if(op===132){for(const [value,label]of [[1,'石头'],[2,'剪刀'],[3,'布']]as const)choice(label,value);}
  return p;
}
export function splitMessages(data:Uint8Array){
  const r=new Reader(data),messages:Array<{opcode:number;raw:string;prompt:Prompt|null}>=[];
  while(r.at<data.length){const start=r.at,op=r.u8(),prompt=prompts.has(op)?readPrompt(op,r):null;
    if(!prompt){
      if(op in fixed)r.take(fixed[op]);
      else if(op===31){r.u8();r.u8();r.take(r.u8()*7);}
      else if([30,42,80,81].includes(op)){r.u8();r.take(r.u8()*([80,81].includes(op)?4:7));}
      else if([33,39,90].includes(op)){r.u8();r.take(r.u8()*4);}
      else if(op===83)r.take(r.u8()*4);
      else if(op===36){r.u8();r.take(r.u8()*8);}
      else if(op===130||op===131){r.u8();r.take(r.u8());}
      else if(op===163||op===164)r.take(r.u16()+1);
      else if(op===162){r.u8();for(let p=0;p<2;p++){r.take(4);for(let i=0;i<7;i++)if(r.u8())r.take(2);for(let i=0;i<8;i++)if(r.u8())r.take(1);r.take(6);}r.take(r.u8()*15);}
      else throw new Error(`Unsupported native opcode ${op} at byte ${start}`);
    }
    messages.push({opcode:op,raw:hex(data.slice(start,r.at)),prompt});
  }return messages;
}
export function intBytes(value:number){const bytes=new Uint8Array(4);new DataView(bytes.buffer).setUint32(0,value>>>0,true);return bytes;}
export function responseBytes(p:Prompt,answer:{value?:number;indices?:number[];counts?:number[];cancel?:boolean}){
  if(answer.cancel){if(!(p.cancelable||p.finishable||p.kind==='sort'))throw new Error('This native prompt cannot be canceled');return p.kind==='sort'?new Uint8Array([255]):intBytes(-1);}
  if(p.kind==='choice'){if(!Number.isInteger(answer.value)||!p.choices.some(c=>c.value===answer.value))throw new Error('Choice does not belong to current prompt');return intBytes(answer.value!);}
  const indices=answer.indices??[];
  const size=p.kind==='places'?p.places.length:p.kind==='bits'?p.choices.length:
    ['cards','toggle','sort'].includes(p.kind)?p.cards.length+(p.kind==='toggle'?(p.selected??[]).length:0):0;
  if(!Array.isArray(indices)||indices.length>size||indices.length>255)throw new Error('Invalid selected indices');
  for(let i=0;i<indices.length;i++){
    if(!Object.prototype.hasOwnProperty.call(indices,i)||!Number.isInteger(indices[i])||indices[i]<0||indices[i]>=size||indices[i]>255)
      throw new Error('Invalid selected indices');
  }
  if(new Set(indices).size!==indices.length)throw new Error('Invalid selected indices');
  let result:Uint8Array;
  if(['cards','toggle','sort'].includes(p.kind)){
    if(p.opcode===15&&(indices.length<p.min||indices.length>p.max))throw new Error('Select the requested number of cards');
    if(p.kind==='toggle'&&indices.length!==1)throw new Error('Select one toggle');
    if(p.kind==='sort'){if(indices.length!==size)throw new Error('Sort every native candidate');result=Uint8Array.from({length:size},(_,i)=>indices.indexOf(i));}
    else{const mandatory=p.opcode===23?Array.from({length:(p.mandatory??[]).length},(_,i)=>i):[];result=Uint8Array.from([indices.length+mandatory.length,...mandatory,...indices]);}
  }else if(p.kind==='places'){if(indices.length!==Math.max(1,p.count))throw new Error('Select requested native places');result=Uint8Array.from(indices.flatMap(i=>{const c=p.places[i];return[c.controller,c.location,c.sequence];}));
  }else if(p.kind==='bits'){if(indices.length!==p.count)throw new Error('Select requested flags');result=intBytes(indices.reduce((n,i)=>n+p.choices[i].value,0));
  }else if(p.kind==='counters'){
    const counts=answer.counts;
    if(!Array.isArray(counts)||counts.length!==p.cards.length)throw new Error('Invalid counter allocation');
    if(counts.length>128)throw new Error('Response exceeds native buffer');
    result=new Uint8Array(counts.length*2);
    const view=new DataView(result.buffer);
    let total=0;
    for(let i=0;i<counts.length;i++){
      if(!Object.prototype.hasOwnProperty.call(counts,i))throw new Error('Invalid counter allocation');
      const n=counts[i];
      if(!Number.isInteger(n)||n<0||n>p.cards[i].available)throw new Error('Invalid counter allocation');
      total+=n;
      view.setUint16(i*2,n,true);
    }
    if(total!==p.count)throw new Error('Invalid counter allocation');
  }else if(p.kind==='announce'){if(!Number.isInteger(answer.value)||answer.value!<=0||answer.value!>=0x7fffffff)throw new Error('Invalid declared card code');result=intBytes(answer.value!);
  }else throw new Error('Unsupported native question');
  if(!result.length||result.length>256)throw new Error('Response exceeds native buffer');return result;
}
export function privateMessage(bytes:Uint8Array,viewer=1){
  const raw=bytes.slice(),op=raw[0];
  if(op===54)raw.fill(0,1,5);
  if([33,39,90].includes(op)&&raw[1]!==viewer)for(let at=3;at<raw.length;at+=4)if(op!==90||!(raw[at+3]&128))raw.fill(0,at,at+4);
  if(op===50&&raw[9]!==viewer){const loc=raw[10],pos=raw[12];if(!(loc&(16|128))&&((loc&(1|2))||(pos&10)))raw.fill(0,1,5);}
  if(op===31&&raw[1]!==viewer&&raw.length>9&&raw[9]===1)return null;
  if(op===2&&[1,2,3,5].includes(raw[1])&&raw[2]!==viewer)return null;
  if(op===2&&[4,6,7,8,9,11].includes(raw[1])&&raw[2]===viewer)return null;
  return raw;
}
export function privateQuery(bytes:Uint8Array,player:number,location:number,viewer=1){
  if(location===1||(location===2&&player!==viewer))return null;
  const raw=bytes.slice(),view=new DataView(raw.buffer);let at=0;
  while(at<raw.length){if(at+4>raw.length)throw new Error('Truncated AI query');const size=view.getUint32(at,true);if(size<4||at+size>raw.length)throw new Error('Invalid AI query length');if(size>8){if(size<16)throw new Error('AI query lacks position');const pos=raw[at+15];if((player!==viewer&&[4,8,64].includes(location)&&(pos&10))||(location===32&&!(pos&5)))raw.fill(0,at+4,at+size);}at+=size;}
  return raw;
}
