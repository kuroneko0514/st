import {malissRecipe as R,type MalissStep} from './MalissReferencePrograms.ts';
import {choosePublicCounter,publicMonsterTargetable} from './SharedPublicEffects.ts';
import type {InteractionFrame} from './MalissInteractionPolicy.ts';
import {publicBanishEngine} from './SharedOpponentEvaluation.ts';
import { DRAW_HAND_TRAPS, HAND_TRAPS, NAMED_COUNTERS, calledEffectTarget, calledRevivalTargetInstance, namedStarterProtection,
  drawHandTrapScore, isDrawTax, standardHandTrapScore } from './SharedUtilityPolicy.ts';
import {MALISS as M} from './MalissReferencePrograms.ts';
export function utilityStep(card:number,from:MalissStep['from'],effect=0,nodes:MalissStep['nodes']=[]):MalissStep{return {...R.a('gwc',from,effect,nodes),card,id:`utility-${card}-${effect}`,allowZero:effect===0};}
export function handtrapPlans(f:InteractionFrame):{step:MalissStep;reason:string;origin:string}[]{
  const enemy=f.chains.at(-1);
  const own=f.cards.filter(c=>c.controller===0),out:{step:MalissStep;reason:string;origin:string}[]=[];
  const add=(card:number,effect:number,reason:string,nodes:MalissStep['nodes']=[])=>{
    if(f.used.has(`${card}:${effect}`))return;
    for(const zone of [8,2,4])if(own.some(c=>c.code===card&&c.location===zone))out.push({step:utilityStep(card,zone===8?'spell':zone===2?'hand':'monster',effect,nodes),reason,origin:'shared-table'});
  };
  const priorityFieldTargets=new Set<number>([M.accord,M.hearts,M.binder,M.firewall,M.ransom]);
  const starters=new Set<number>([M.dormouse,M.rabbit,M.backup,M.ransom,M.binder,M.wizard,M.mtp]);
  const protectsStarter=f.chains.some(c=>c.owner===0&&!c.resolved&&!c.disabled&&starters.has(c.card));
  const options={stopDraw:()=>f.turnPlayer===0&&(protectsStarter||own.some(c=>c.location===4&&c.code===M.dormouse)),
    protectBoard:own.some(c=>c.location===4&&priorityFieldTargets.has(c.code)),preserveLightRoute:false,
    priorityFieldTargets,minimumAshThreat:68,minimumFieldThreat:70};
  const frame={...f,plannedSpecialSummons:protectsStarter};
  for(const c of own){
    if(![HAND_TRAPS.ash,HAND_TRAPS.maxx,HAND_TRAPS.imperm,HAND_TRAPS.nibiru,NAMED_COUNTERS.called,
          DRAW_HAND_TRAPS.droll,DRAW_HAND_TRAPS.fuwalos,DRAW_HAND_TRAPS.purulia,DRAW_HAND_TRAPS.nyalus].includes(c.code as never)||
        ![2,8].includes(c.location)||c.location===8&&f.impermColumns?.has(c.sequence??-1))continue;
    const from=c.location===2?'hand':'spell';
    if(f.used.has(`${c.code}:0`)||f.earthLightWindLocked&&c.location===2&&[DRAW_HAND_TRAPS.droll,HAND_TRAPS.nibiru].includes(c.code as never))continue;
    let nodes:MalissStep['nodes']=[];
    let value=standardHandTrapScore(c,frame,options)??-1;
    if(isDrawTax(c.code)||c.code===DRAW_HAND_TRAPS.droll){
      if(f.drawLocked||f.turnPlayer===0||[256,512].includes(f.phase))continue;
      const ownTax=f.ownDrawTax===true||f.chains.some(x=>x.owner===0&&isDrawTax(x.card)&&!x.disabled);
      if(c.code===HAND_TRAPS.maxx&&ownTax)continue;
      value=drawHandTrapScore(c,frame,{drawLocked:!!f.drawLocked,ownDrawTaxActive:ownTax,opponentDrawTaxActive:false,
        canContinueWithoutSearch:false})??value;
      if(c.code===DRAW_HAND_TRAPS.nyalus&&f.phase>4)value=-1;
    }
    if(c.code===NAMED_COUNTERS.called){
      const revival=calledRevivalTargetInstance(c,frame);
      const code=revival?.code??namedStarterProtection(c,frame,starters)??calledEffectTarget(c,frame);
      const victim=code===undefined?undefined:f.cards.find(x=>x.controller===1&&x.location===16&&x.code===code&&
        (!revival||x.sequence===revival.sequence));
      if(!victim)continue;
      nodes=[{op:'interaction',purpose:`called:${victim.code}:${victim.sequence??0}`}];
      value=250;
    }
    if(c.code===HAND_TRAPS.imperm){
      const victim=enemy?.owner===1&&enemy.location===4&&f.cards.find(x=>x.controller===1&&x.location===4&&
        x.code===enemy.card&&x.sequence===enemy.sequence&&publicMonsterTargetable(x,frame)&&!((x.status??0)&1));
      if(!victim)continue;
      nodes=[{op:'interaction',purpose:`utility-counter-target:${victim.code}:${victim.sequence??0}`}];
    }
    if(value>0)out.push({step:utilityStep(c.code,from,0,nodes),reason:'按公开断点与当前资源使用手坑',origin:'shared-table'});
  }
  out.sort((a,b)=>Number(b.step.card===NAMED_COUNTERS.called)-Number(a.step.card===NAMED_COUNTERS.called));
  if(!enemy||enemy.owner!==1)return out;
  // Crossout also disables our own same-name cards. Do not suppress a lower
  // own link, and require a real Deck copy before announcing anything.
  if(choosePublicCounter(f.chains,[{id:'crossout',card:65681983,value:0,capability:{mode:'named_chain',cost:1,flexibility:2},targetKeys:[enemy.key]}],f).action==='counter'&&own.some(c=>c.location===1&&c.code===enemy.card)&&!f.chains.some(c=>c.owner===0&&c.card===enemy.card))
    add(65681983,0,'抹杀保护动点或阻止公开展开',[{op:'interaction',purpose:`declare:${enemy.card}`},{op:'select',groups:[[{card:enemy.card,zone:'deck'}]]}]);
  // Core offers enforce the special-summon category and hand activation.
  // Hand activation's permanent attribute lock is observed by the pilot.
  if(choosePublicCounter(f.chains,[{id:'dominus',card:40366667,value:0,capability:{mode:'special_summon_effect',cost:1,flexibility:1}}],f).action==='counter')add(40366667,0,'共享断点：以原核合法的特召效果无效响应');
  const banishEngine=publicBanishEngine(enemy);
  const ownBanishPending=f.chains.some(c=>c.owner===0&&publicBanishEngine(c));
  if(f.turnPlayer===1&&banishEngine&&!ownBanishPending)add(34267821,1,'圣枪封锁对方除外入口，避开己方待结算除外');
  return out;
}
