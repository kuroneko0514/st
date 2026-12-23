import {choosePublicCounter,type PublicCounter,type PublicEffect} from './SharedPublicEffects.ts';
import {calledRevivalTargetInstance} from './SharedUtilityPolicy.ts';
import type {CounterCapability} from '../../../../experiments/shared-interruptions/assessment.mts';

/** Bind our legal cards to abilities. Opponent breakpoint knowledge stays shared. */
const bindings:Record<number,CounterCapability>={
  14558127:{mode:'deck_effect',cost:1,flexibility:1,minimumPriority:50},
  97268402:{mode:'field_monster',cost:1,flexibility:0},
  10045474:{mode:'field_monster',cost:1,flexibility:0},
  69248256:{mode:'field_monster',cost:0,flexibility:1},
  84815190:{mode:'effect_chain',cost:0,flexibility:3},
  9464441:{mode:'spell_trap_chain',cost:0,flexibility:1},
  24224830:{mode:'named_chain',cost:1,flexibility:0},
  65681983:{mode:'named_chain',cost:1,flexibility:2},
  24299458:{mode:'field_monster',cost:1,flexibility:1},
  // The native offers already enforce the exact destruction/spell condition.
  44508094:{mode:'effect_chain',cost:1,flexibility:0},
  40139997:{mode:'effect_chain',cost:2,flexibility:0},
  63767246:{mode:'spell_trap_chain',cost:0,flexibility:0},
};
type EffectCard={code:number;controller:number;location:number;sequence?:number;description?:number;status?:number};
type EffectOffer={code?:number;card?:EffectCard|null;description?:number;descriptionId?:number};

export function swordsoulEffectCard(offer:EffectOffer,cards:EffectCard[],knownLocation?:number):EffectCard|undefined {
  const supplied=offer.card;
  const code=offer.code||supplied?.code;
  if(!code)return;
  const location=supplied?.location??knownLocation;
  const matches=cards.filter(c=>c.code===code&&c.controller===(supplied?.controller??0)&&
    (location===undefined?[2,4,8,16,32].includes(c.location):c.location===location)&&
    (supplied?.sequence===undefined||c.sequence===supplied.sequence));
  if(matches.length>1&&supplied?.sequence===undefined)return;
  const known=matches.length===1?matches[0]:undefined;
  const source=supplied?.location?supplied:known;
  if(!source)return;
  const descriptions=[offer.description,offer.descriptionId,supplied?.description];
  const description=descriptions.find(d=>typeof d==='number'&&d!==0&&d!==221) ??
    descriptions.find(d=>typeof d==='number');
  return {...known,...source,code,description};
}

export function isSwordsoulCounter(card:{code:number;description?:number}):boolean {
  if([44508094,63767246].includes(card.code))return card.description===card.code*16;
  if(card.code===40139997)return card.description===card.code*16+1;
  return !!bindings[card.code]&&(![69248256,84815190,9464441].includes(card.code)||card.description===card.code*16+1);
}
export function swordsoulCounterDecision(state:any,chains:PublicEffect[],suppressed:ReadonlyMap<number,number>,plan:{plannedSpecialSummons?:boolean;impermCols?:ReadonlySet<number>}={}) {
  const offers=(state.prompt.choices??[]).filter((o:any)=>['发动','连锁发动'].includes(o.label));
  const answers:PublicCounter[]=[];
  for(const offer of offers){
    const c=swordsoulEffectCard(offer,state.cards);
    if(!c||c.controller!==0||!isSwordsoulCounter(c)||suppressed.has(c.code)||((c.status??0)&1))continue;
    if(c.location===8&&c.code!==10045474&&plan.impermCols?.has(c.sequence??-1))continue;
    const capability=bindings[c.code],targetKeys=chains.filter(e=>e.owner===1&&(
      capability.mode==='field_monster'?e.location===4&&state.cards.some((x:any)=>x.controller===1&&x.code===e.card&&x.location===4&&x.sequence===(e.sequence??0)&&!(x.status&1)):
      c.code===24224830?(state.cards.some((x:any)=>x.controller===1&&x.code===e.card&&x.location===16)||Boolean(calledRevivalTargetInstance(c,{cards:state.cards,chains:[e]}))):
      c.code===65681983?state.cards.some((x:any)=>x.controller===0&&x.code===e.card&&x.location===1):false)).map(e=>e.key);
    answers.push({id:`swordsoul-${c.code}-${offer.value}`,card:c.code,value:offer.value,capability,targetKeys,targeted:c.code!==24299458,source:{controller:0,location:c.location,sequence:c.sequence??0}});
  }
  for(const answer of answers)answer.comboAnswersAfter=new Set(answers.filter(other=>other.card!==answer.card).map(other=>other.card)).size;
  return choosePublicCounter(chains,answers,{cards:state.cards,lp:state.lp,turn:state.turn,...plan});
}
