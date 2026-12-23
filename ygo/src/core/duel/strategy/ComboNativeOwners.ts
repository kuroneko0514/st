import type {ComboCard,ComboModule,ComboMatch,ComboRequirements} from './ComboModuleContracts.ts';

export type ComboOwnerObservation=ComboCard & {owner:0|1};
interface OwnerQueryHost {
  output:number;outputCapacity?:number;
  module:{HEAPU8:Uint8Array;_query_field_card:(duel:number,player:number,location:number,flags:number,output:number,cache:number)=>number};
}

/** Query only known own-controlled field cards. Native QUERY_OWNER is
 * 0x40000, independent of current control; no opponent private zone is read.
 * Malformed/ambiguous observations remain unknown rather than guessed. */
export function comboReadOwnFieldOwners(host:OwnerQueryHost,duel:number):ComboOwnerObservation[]{
  try{
    const flags=0x40003,at=host.output;
    if(!Number.isSafeInteger(at)||at<0)return [];
    const size=host.module._query_field_card(duel,0,4,flags,at,0),heap=host.module.HEAPU8;
    if(!Number.isSafeInteger(size)||size<0||size>(host.outputCapacity??heap.byteLength)||at+size>heap.byteLength)return [];
    const b=heap.slice(at,at+size),v=new DataView(b.buffer,b.byteOffset,b.byteLength),result:ComboOwnerObservation[]=[],seen=new Set<number>();
    for(let p=0;p<b.length;){
      if(p+4>b.length)return [];
      const length=v.getUint32(p,true);if(length===4){p+=4;continue;}
      if(length!==20||p+length>b.length||v.getUint32(p+4,true)!==flags)return [];
      const code=v.getUint32(p+8,true),gps=v.getUint32(p+12,true),owner=v.getUint32(p+16,true),controller=gps&255,location=(gps>>>8)&255,sequence=(gps>>>16)&255,position=gps>>>24;
      if(code<=0||controller!==0||location!==4||sequence>6||seen.has(sequence)||(owner!==0&&owner!==1))return [];
      seen.add(sequence);result.push({code,controller,location,sequence,position,owner});p+=length;
    }
    return result;
  }catch{return [];}
}

/** Join only an existing exact physical own field card. Never introduce a
 * snapshot-only identity or retain a stale/caller-injected owner on it. */
export function comboWithOwnFieldOwners(cards:readonly ComboCard[],observations:readonly ComboOwnerObservation[]):ComboCard[]{
  return cards.map(c=>{
    if(c.controller!==0||c.location!==4)return c;
    const copy={...c} as ComboCard & {owner?:0|1};delete copy.owner;
    const matches=observations.filter(o=>o.controller===0&&o.location===4&&o.sequence===c.sequence&&o.code===c.code);
    if(matches.length===1&&(matches[0].owner===0||matches[0].owner===1))copy.owner=matches[0].owner;
    return copy;
  });
}

/** Metadata stays opt-in for modules which actually constrain ownership. */
export function comboNeedsOwnerObservation(modules:readonly ComboModule[]):boolean{
  const match=(x:ComboMatch)=>'owner' in x&&x.owner!==undefined;
  const requires=(r:ComboRequirements|undefined)=>r?.resources?.some(g=>g.some(match))||r?.absentCards?.some(match);
  return modules.some(m=>requires(m.requires)||m.steps.some(s=>requires(s.requires)||requires(s.ensures)||s.action.kind!=='phase'&&match(s.action.card)||s.deltas?.some(d=>match(d.match))||s.selections.some(n=>'groups' in n&&n.kind!=='places'&&n.groups.some(g=>g.some(match)))));
}
