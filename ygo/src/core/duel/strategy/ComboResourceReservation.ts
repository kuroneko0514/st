import type {ComboFrame,ComboMatch,ComboModule,ComboResource,ComboStep} from './ComboModuleContracts.ts';
import {comboMatches} from './ComboModuleRules.ts';

export interface ComboResourceConflict {match:ComboMatch;needed:number;before:number;after:number;step:string}
/** Optional bonus triggers may not consume an unambiguous planned own input.
 * This bounds declared per-step quantities; it is not a whole-duel optimiser.
 * Authored reactive responses may deliberately replace the current plan. */
export function comboSidecarResourceConflict(parent:ComboModule,index:number,pending:boolean,child:ComboModule,frame:ComboFrame):ComboResourceConflict|undefined{
  if(!Number.isInteger(index)||index<0||index>=parent.steps.length)return;
  if(child.steps.length!==1||child.steps[0].action.kind!=='activate'||child.steps[0].action.trigger!==true||child.steps[0].action.reactiveQuick===true)return;
  const deltas=child.steps[0].deltas??[];
  if(!deltas.some(d=>(Array.isArray(d.delta)?Math.min(...d.delta):d.delta)<0&&(d.match.controller??0)===0))return;
  const signature=(m:ComboMatch)=>JSON.stringify(Object.fromEntries(Object.entries({...m,controller:m.controller??0}).sort(([a],[b])=>a.localeCompare(b))));
  const inputs=new Map<string,{match:ComboMatch;needed:number;step:string}>();
  const reserve=(r:ComboResource,step:string)=>{
    if((r.controller??0)!==0)return;
    const {count,...match}=r,key=signature(match),old=inputs.get(key);
    if(!old||count>old.needed)inputs.set(key,{match,needed:count,step});
  };
  const guaranteed=(s:ComboStep)=>{
    const groups=s.requires?.resources;if(!groups?.length)return;
    const shapes=new Map<string,ComboMatch>();
    for(const g of groups)for(const {count,...match} of g)shapes.set(signature(match),match);
    for(const [key,match] of shapes){const count=Math.min(...groups.map(g=>g.filter(r=>{const {count,...m}=r;return signature(m)===key;}).reduce((n,r)=>n+r.count,0)));if(count)reserve({...match,count},s.id);}
  };
  const current=parent.steps[index],group=pending?current?.chainGroup:undefined;
  for(let i=index;i<parent.steps.length;i++){
    const s=parent.steps[i],committed=pending&&(i===index||!!group&&s.chainGroup===group);
    if(!committed){
      guaranteed(s);
      if(s.action.kind!=='phase'&&s.action.kind!=='resolve')reserve({...s.action.card,count:1},s.id);
    }
    for(const d of s.deltas??[]){
      if(committed&&d.scope!=='resolving-link')continue;
      const n=Array.isArray(d.delta)?Math.min(...d.delta):d.delta;
      if(n<0)reserve({...d.match,count:-n},s.id);
    }
  }
  for(const {match,needed,step} of inputs.values()){
    const own=frame.cards.filter(c=>comboMatches(c,match)),before=own.length;
    if(before<needed)continue; // A future producer may supply this input.
    let change=0;
    for(const d of deltas){
      if((d.match.controller??0)!==0||d.match.zone!==match.zone)continue;
      const n=Array.isArray(d.delta)?Math.min(...d.delta):d.delta;
      if(n<0&&own.some(c=>comboMatches(c,d.match)))change+=n;
      // Only credit a guaranteed new card satisfying every declared trait.
      // A specific existing physical slot cannot be replaced by a new copy.
      if(n>0&&match.sequence===undefined&&
        (match.any===true?(d.match.code!==undefined&&!match.excludeCodes?.includes(d.match.code)):d.match.code===match.code)&&
        (['faceUp','level','owner','typeMask','attributeMask'] as const).every(k=>match[k]===undefined||d.match[k]===match[k]))change+=n;
    }
    if(before+change<needed)return {match:{...match},needed,before,after:Math.max(0,before+change),step};
  }
}
