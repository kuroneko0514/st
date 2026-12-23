import {MALISS as M,malissRecipe as R,type MalissStep} from './MalissReferencePrograms.ts';
import {handtrapPlans,utilityStep} from './MalissHandtrapPolicy.ts';
import {choosePublicCounter,type PublicCounter} from './SharedPublicEffects.ts';
import type {InteractionFrame} from './MalissInteractionPolicy.ts';
import type {CounterCapability} from '../../../../experiments/shared-interruptions/assessment.mts';

const capabilities:Record<number,CounterCapability>={
  97268402:{mode:'field_monster',cost:1,flexibility:0},
  65681983:{mode:'named_chain',cost:1,flexibility:2},
  40366667:{mode:'special_summon_effect',cost:1,flexibility:1},
  [M.accord]:{mode:'effect_chain',cost:1,flexibility:2},
  [M.lingu]:{mode:'trap_activation',cost:1,flexibility:0},
  [M.mirror]:{mode:'field_monster',cost:0,flexibility:1},
};
export function isMalissSharedCounter(card:number){return !!capabilities[card];}

/** Only our funding and native binding are deck-specific. The shared engine
 * chooses the enemy effect, answer capability and exact chain target. */
export function malissCounterPlan(f:InteractionFrame,offer:(step:MalissStep)=>{value:number}|undefined){
  if(f.chains.at(-1)?.owner!==1)return;
  const own=f.cards.filter(c=>c.controller===0),plans:{step:MalissStep;reason:string;origin:string}[]=[];
  for(const plan of handtrapPlans(f))if(isMalissSharedCounter(plan.step.card))plans.push(plan);
  if(own.some(c=>c.code===97268402&&c.location===2))
    plans.push({step:utilityStep(97268402,'hand',0,[{op:'interaction',purpose:'utility-counter-target'}]),reason:'',origin:'shared-table'});
  if(!f.used.has(`${M.accord}:1`)&&own.some(c=>c.location===4&&c.code===M.accord))plans.push({step:R.a('accord','monster',1,[{op:'interaction',purpose:'accord-cost'}]),reason:'',origin:'shared-table'});
  if(!f.used.has(`${M.lingu}:0`)&&own.some(c=>c.location===4&&c.code===M.lingu))plans.push({step:R.a('lingu','monster'),reason:'',origin:'shared-table'});
  if(!f.used.has(`${M.mirror}:0`)&&own.some(c=>[2,4].includes(c.location)&&[M.dormouse,M.rabbit,M.cat,M.hare,M.ransom,M.binder,M.hearts].includes(c.code as typeof M.cat)))
    for(const from of ['spell','hand'] as const)plans.push({step:{...R.a('mirror',from,0,[{op:'interaction',purpose:'mirror-target:0'},{op:'interaction',purpose:'mirror-cost'}]),allowZero:true},reason:'',origin:'shared-table'});
  const available=plans.flatMap(plan=>{const native=offer(plan.step);return native?[{...plan,native}]:[];});
  const answers:PublicCounter[]=available.map((plan,i)=>({id:`maliss-${plan.step.card}-${i}`,card:plan.step.card,value:i,capability:capabilities[plan.step.card],
    targetKeys:f.chains.filter(e=>e.owner===1&&(plan.step.card===65681983?e===f.chains.at(-1):e.location===4&&f.cards.some(c=>c.controller===1&&c.code===e.card&&c.location===4&&(c.sequence??0)===(e.sequence??0)&&!((c.status??0)&1)))).map(e=>e.key),comboAnswersAfter:new Set(available.filter(other=>other.step.card!==plan.step.card).map(other=>other.step.card)).size}));
  const decision=choosePublicCounter(f.chains,answers,f);
  if(decision.action!=='counter')return;
  const selected=available[decision.value!],target=f.chains.find(e=>e.key===decision.target);
  const step={...selected.step,nodes:selected.step.nodes.map(node=>node.purpose==='mirror-target:0'?{...node,purpose:`mirror-target:${target?.card}:${target?.sequence??0}`}:
    node.purpose==='utility-counter-target'?{...node,purpose:`utility-counter-target:${target?.card}:${target?.sequence??0}`}:node)};
  return {step,reason:`shared ${decision.counter}: ${decision.reason}`,origin:'shared-table'};
}
