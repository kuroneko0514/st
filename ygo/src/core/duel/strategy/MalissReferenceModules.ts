import {MALISS_REFERENCE_PROGRAMS,MALISS_COMPONENT_PROGRAMS,adaptMalissProgram,MALISS as M,MALISS_ZONES,malissRecipe as R,type MalissProgram} from './MalissReferencePrograms.ts';
interface Resource {code:number;controller:number;location:number;sequence?:number;position?:number}
/** Split at main-action boundaries, keeping the resulting simultaneous
 * triggers together. Requirements are rebuilt from this segment alone. */
export function malissReferenceModules(deck:{main:number[]},cards:Resource[],normalUsed:boolean):MalissProgram[]{
  const out:MalissProgram[]=[],seen=new Set<string>();
  for(const reference of [...MALISS_COMPONENT_PROGRAMS,...MALISS_REFERENCE_PROGRAMS]){
    const program=adaptMalissProgram(reference,deck);
    for(let start=0;start<program.steps.length;){
      let end=start+1;while(end<program.steps.length&&program.steps[end].window==='trigger')end++;
      const steps=program.steps.slice(start,end),first=steps[0];start=end;
      if(first.window==='trigger'||first.op==='summon'&&normalUsed)continue;
      // Wicckid search belongs to a linked-zone summon module only if the
      // Wicckid actually survives on the board. A Deck copy is insufficient.
      if(steps.some((s,i)=>s.window==='trigger'&&s.from==='monster'&&!cards.some(c=>c.controller===0&&c.location===4&&c.code===s.card)&&
        !steps.slice(0,i).some(prev=>prev.card===s.card)))continue;
      // A normal-summoned hand trap was an input to the Backup bridge, not
      // a standalone starter. Retain that local dependency when splitting.
      if(first.op==='summon'&&[M.ash,M.maxx,M.hare].includes(first.card as typeof M.ash)&&
        !(cards.some(c=>c.controller===0&&c.location===2&&c.code===M.backup)&&cards.some(c=>c.controller===0&&c.location===64&&c.code===M.almiraj)))continue;
      // Current inputs are checked before calling the module; outputs of its
      // action are not falsely required to exist before that action resolves.
      if(!cards.some(c=>c.controller===0&&c.code===first.card&&c.location===MALISS_ZONES[first.from]))continue;
      if(first.nodes.some(n=>n.groups&&!n.groups.some(g=>{
        const taken=new Set<number>();return g.every(s=>{const i=cards.findIndex((c,i)=>!taken.has(i)&&c.controller===(s.controller??0)&&c.code===s.card&&c.location===MALISS_ZONES[s.zone]&&(s.sequence===undefined||s.sequence===c.sequence));if(i<0)return false;taken.add(i);return true;});
      })))continue;
      // Wicckid is an intermediate, never a terminal. Require the next
      // linked-zone summon and the real search/extender stock before spending
      // a queen and another body on it.
      if(first.op==='special_summon'&&first.card===M.wicked){
        const next=program.steps[end],materials=first.nodes.flatMap(n=>n.groups?.[0]??[]);
        const remains=cards.filter(c=>!materials.some(m=>c.controller===0&&c.code===m.card&&c.location===MALISS_ZONES[m.zone]&&(m.sequence===undefined||m.sequence===c.sequence)));
        if(!next||next.card!==M.decoder||!remains.some(c=>c.controller===0&&c.location===64&&c.code===M.decoder)||
          !cards.some(c=>c.controller===0&&[1,2].includes(c.location)&&c.code===M.backup)||
          !cards.some(c=>c.controller===0&&[1,2].includes(c.location)&&c.code===M.wizard)||
          next.nodes.some(n=>n.groups&&!n.groups.some(g=>g.every(m=>remains.some(c=>c.controller===0&&c.code===m.card&&c.location===MALISS_ZONES[m.zone])))))continue;
      }
      const signature=JSON.stringify(steps.map(({id,sourceIds,...s})=>s));if(seen.has(signature))continue;seen.add(signature);
      const p=R.make(`grind-module-${program.id}-${end-steps.length}`,program.sourceIds,[],steps,[],['参考路线局部模块；只检查本段资源，结算后重新规划。'],[]);
      // A module must not inherit its parent's endboard, optional trap or
      // unrelated Extra Deck requirements.
      out.push(p);
    }
  }
  return out;
}
