import {MALISS as M} from './MalissReferencePrograms.ts';
import { DRAW_HAND_TRAPS, HAND_TRAPS } from './SharedUtilityPolicy.ts';
import type {MalissStep} from './MalissReferencePrograms.ts';
import {publicFieldRemovalValue} from './SharedOpponentEvaluation.ts';
import {pointsTo,type InteractionFrame} from './MalissInteractionPolicy.ts';
/** Value funded interaction under a resolved draw tax from the public board. */
export function maxxCCompromise(f:InteractionFrame,normalUsed:boolean,attributeLocked=false,summons=0){
  const own=f.cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4);
  const opponents=f.cards.filter(c=>c.controller===1&&c.location===4);
  const seriousBoard=opponents.some(c=>(c.attack??0)>=2500||publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'banish'})>=105);
  const attackPower=field.filter(c=>((c.position??1)&1)).reduce((sum,c)=>sum+(c.attack??0),0);
  if(f.turnPlayer!==0||seriousBoard||opponents.length===0&&f.turn>1&&attackPower>=f.lp[1])
    return {stop:false,answers:0,reason:'board_needs_breaking'};
  const direct=new Set(own.filter(c=>[2,8].includes(c.location)&&!(c.location===8&&f.impermColumns?.has(c.sequence??-1))&&
    [M.ash,M.maxx,M.imperm,40366667,34267821].includes(c.code)).map(c=>c.code));
  // Imperm cannot be used from a full hand on our next turn, but it can be set
  // now. Require available backrow space for new traps.
  const room=own.filter(c=>c.location===8&&(c.sequence??0)<5).length<5;
  if(!room)for(const code of [M.imperm,40366667])if(!own.some(c=>c.code===code&&c.location===8))direct.delete(code);
  if(attributeLocked)direct.delete(34267821);
  const hasPawn=field.some(c=>[M.dormouse,M.rabbit,M.cat,M.hare,M.ransom,M.binder,M.hearts].includes(c.code as typeof M.cat));
  const canUse=(code:number)=>own.some(c=>c.code===code&&(c.location===8||c.location===2&&room));
  // Count at most one engine trap when they share the same banish body.
  const engineAnswer=hasPawn&&(canUse(M.mtp)||canUse(M.mirror))||canUse(M.gwc)&&own.some(c=>[16,32].includes(c.location)&&[M.dormouse,M.rabbit,M.cat,M.hare,M.hearts,M.binder,M.ransom].includes(c.code as typeof M.cat));
  // Lancea and our banish-cost engine cannot both be spent in the same turn.
  let answers=direct.size+Number(engineAnswer)-Number(!!engineAnswer&&direct.has(34267821));
  const accord=field.find(c=>c.code===M.accord);
  if(accord&&field.some(c=>c!==accord&&(c.link??0)>0&&pointsTo(accord,c)))answers++;
  if(field.some(c=>c.code===M.hearts)&&own.some(c=>c.location===32&&(c.position??1)&5&&[M.dormouse,M.rabbit,M.cat,M.hare,M.mtp,M.gwc,M.tb,M.underground,M.mirror].includes(c.code as typeof M.cat)))answers++;
  // A normal body plus real interaction is a compromise; don't give away an
  // entire hand merely to complete a nominal recipe. No naked one-body stop.
  const hasTerminal=!!accord&&answers>0||field.some(c=>c.code===M.hearts&&hasReturn(f));
  const stop=(answers>=2||summons>=2&&hasTerminal)&&(field.length>0||normalUsed);
  return {stop,answers,reason:'retain_funded_interaction_under_draw_tax'};
}

const hasReturn=(f:InteractionFrame)=>f.cards.some(c=>c.controller===0&&c.location===32&&((c.position??1)&5)&&
  [M.dormouse,M.rabbit,M.cat,M.hare,M.mtp,M.gwc,M.tb,M.underground,M.mirror].includes(c.code as typeof M.cat));

export function summonDrawCost(taxes:ReadonlyMap<number,number>,source:number|readonly number[],normal=false):number {
  const sources=Array.isArray(source)?source:[source]; if(!sources.length)return 0; if(normal)return sources.includes(2)?taxes.get(DRAW_HAND_TRAPS.purulia)??0:0;
  return (taxes.get(HAND_TRAPS.maxx)??0)+(sources.includes(2)?taxes.get(DRAW_HAND_TRAPS.purulia)??0:0)+(sources.some(s=>s===1||s===64)?taxes.get(DRAW_HAND_TRAPS.fuwalos)??0:0)+(sources.some(s=>s===16||s===32)?taxes.get(DRAW_HAND_TRAPS.nyalus)??0:0);


}

export function malissSummonSources(step:MalissStep,f:InteractionFrame):number[] {
  if(step.op==='special_summon')return [step.from==='extra'?64:2];
  if(step.op!=='activate')return [];
  if(step.from==='banished'&&step.card!==M.mirror&&step.card!==M.hare)return [32];
  if(step.card===M.decoder&&step.from==='grave')return [16];
  if(step.card===M.accord&&step.effect===0||[M.splash,M.transcode].includes(step.card as never)&&step.effect===0)return [16];
  if(step.card===M.firewall&&step.effect===1||step.card===M.hare&&step.from==='hand'||step.card===M.backup&&step.effect===0)return [2];
  if(step.card===M.wizard&&step.effect===0)return [2,16];
  if(step.card===M.tb)return [1];
  if(step.card===M.gwc)return [16]; // Either GY or banished, covered by the same tax.
  if(step.card===M.dormouse&&step.effect===0||[M.underground,M.gold,M.binder,M.mirror].includes(step.card as never)&&
      (step.card!==M.binder||step.effect===0)){
    const source=step.card===M.binder?16:1;
    if(f.cards.some(c=>c.controller===0&&c.location===source&&[M.dormouse,M.rabbit,M.cat,M.hearts].includes(c.code as never)&&
        !f.used.has(`${c.code}:${c.code===M.hearts?1:2}`)))return [32];
  }
  return [];
}
