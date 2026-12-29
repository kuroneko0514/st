/** Optional defaults for play. Explicitly disabled in training/native evaluations. */
import type { Chain,Decision,Frame,Registry } from './policy.mts';
export function decideDefault(frame:Frame,registry:Registry,committed:Set<string>,unknown:Chain[],components:Record<string,number[]>):Decision|undefined {
  const plans:{decision:Decision;expense:number}[]=[];
  // Low-priority known rows never become unknown just to trigger a fallback.
  const ignore=new Set([70368879]);
  for(const chain of unknown){
    if(chain.owner!==1||chain.disabled||committed.has(chain.key)||ignore.has(chain.card))continue;
    const type=frame.publicCards.find(c=>c.code===chain.card)?.type??(chain.location===4?1:0);
    const monster=chain.location!==8&&!!(type&1);
    for(const option of frame.options){
      const counter=option.capability??registry.counters.find(c=>c.id===option.id&&c.card===option.card);if(!counter)continue;
      if(option.fairyCost>0&&option.fairyAfter<frame.reserveFairies||option.costCards.some(c=>frame.protectedCostCards.includes(c)))continue;
      let suitable=false;
      // Ash's actual native capability proves an applicable effect scope.
      // Targeted answers still require host-verified exact target keys.
      if(counter.mode==='ash'||counter.mode==='deck_effect')suitable=chain.top;
      if(counter.mode==='field_monster')suitable=chain.location===4&&option.targetKeys.includes(chain.key);
      if(counter.mode==='field_card')suitable=[4,8].includes(chain.location)&&option.targetKeys.includes(chain.key);
      if(counter.mode==='monster_chain'||counter.mode==='herald')suitable=chain.top&&monster;
      if(counter.mode==='effect_chain')suitable=chain.top;
      if(counter.mode==='named_chain')suitable=option.targetKeys.includes(chain.key);
      // Unknown S/T effects are not assumed to be new card activations.
      if(!suitable)continue;
      plans.push({expense:counter.cost*2+counter.flexibility,decision:{action:'counter',origin:'default',reason:'可选默认规则：内核合法窗口下处理未收录的对方效果',
        components,target:chain.key,card:chain.card,counter:option.id,value:option.value,priority:50,purpose:'stop_combo',costCards:option.costCards}});
    }
  }
  plans.sort((a,b)=>a.expense-b.expense||String(a.decision.counter).localeCompare(String(b.decision.counter)));
  return plans[0]?.decision;
}
