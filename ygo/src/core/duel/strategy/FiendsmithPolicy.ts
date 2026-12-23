import { assessPublicEffect, publicNegationTargetValue, type PublicEffect } from './SharedPublicEffects.ts';
import { publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard } from './SharedUtilityPolicy.ts';

export const FIENDSMITH = {
  engraver: 60764609, tract: 98567237, lurrie: 97651498, lacrima: 28803166,
  moon: 71818935, requiem: 2463794, sequence: 49867899, fusionLacrima: 46640168,
  caesar: 79559912, desirae: 82135803,
} as const;
const F = FIENDSMITH;
type Candidate = UtilityCard & {description?:number};
const lightFiend = (c:UtilityCard) => Boolean((c.attribute??0)&16 && (c.race??0)&8);

/** Native offers bind each step. The existing Sequence fixture demonstrates
 * keeping Engraver in the Graveyard for Fusion Lacrima to revive into Caesar. */
export function fiendsmithPolicy(
  own: UtilityCard[], turnPlayer: number, extraSummonLocked: boolean, drawLocked: boolean,
  summonPressure: boolean, protectedBodies: ReadonlySet<number>, opposing: UtilityCard[], chains: readonly PublicEffect[],
) {
  const has = (id:number,loc:number) => own.some(c=>c.code===id&&c.location===loc);
  const field=own.filter(c=>c.location===4&&((c.position??0)&5));
  const canRecruit=has(F.lacrima,1)||has(F.lacrima,2)||has(F.engraver,1)||has(F.engraver,2);
  const summonLine=turnPlayer===0&&!summonPressure;
  const liveLurrie=has(F.lurrie,1)||has(F.lurrie,2);
  const searchReady=summonLine&&!drawLocked&&liveLurrie&&has(F.requiem,64)&&canRecruit;
  const isTractSource=(c:Candidate)=>c.location===2||c.location===8;
  const top=chains.at(-1);
  const pendingEnemy=chains.findLast(e=>e.owner===1&&!e.disabled);
  const graveFiends=own.filter(c=>c.location===16&&lightFiend(c));
  const handFieldFiends=own.filter(c=>[2,4].includes(c.location)&&lightFiend(c)&&!protectedBodies.has(c.code));
  const canEquipSequence=has(F.sequence,4)||has(F.sequence,16);
  const equippedDesirae=has(F.sequence,8)&&field.find(c=>c.code===F.desirae&&!((c.status??0)&1));
  const liveOpposingMonsters=opposing.filter(c=>c.location===4&&((c.position??0)&5)&&!((c.status??0)&1));
  const removalValue=(c:UtilityCard)=>publicFieldRemovalValue(c,undefined,{mode:'send',targeted:true,cards:[...own,...opposing]});
  const pressured=liveOpposingMonsters.some(c=>removalValue(c)>=92);
  const caesarPayoff=(pool:UtilityCard[],sends:boolean)=>has(F.fusionLacrima,64)&&has(F.caesar,64)&&
    (sends?pool.length>=2&&(has(F.engraver,16)||pool.some(c=>c.code===F.engraver)):
      has(F.engraver,16)&&pool.filter(c=>c.code!==F.engraver).length>=2);
  const desiraePayoff=(pool:UtilityCard[])=>has(F.desirae,64)&&canEquipSequence&&pool.length>=3&&
    pool.some(c=>c.code===F.engraver);
  const fusionTarget=(source:number)=> {
    if(extraSummonLocked)return;
    const sends=source===F.tract;
    const pool=sends?handFieldFiends:graveFiends;
    if(caesarPayoff(pool,sends))return F.fusionLacrima;
    if(desiraePayoff(pool))return F.desirae;
  };

  return {
    searchReady,
    preserveTyphonMaterial: Boolean(equippedDesirae &&
      field.every(c=>(c.attack??0)<=(equippedDesirae.attack??0))),
    activation(c:Candidate):number|undefined {
      const effect=(c.description??0)-c.code*16;
      if(c.code===F.engraver){
        if(c.location===2)return searchReady&&!has(F.tract,2)&&!has(F.tract,8)&&has(F.tract,1)?143:-1;
        if(c.location===16)return summonLine&&(has(F.sequence,64)||field.some(x=>x.code===F.fusionLacrima))?149:-1;
      }
      if(c.code===F.tract){
        if(c.location===16)return summonLine&&fusionTarget(F.tract)?(pressured?134:111):-1;
        return isTractSource(c)&&searchReady?146:-1;
      }
      if(c.code===F.lurrie&&c.location===16)return 178;
      if(c.code===F.lacrima&&c.location===4)return effect<=0?177:-1;
      if(c.code===F.requiem&&c.location===4)return canRecruit&&effect<=0?155:-1;
      if(c.code===F.sequence){
        if(effect===1)return [4,16].includes(c.location)&&has(F.desirae,4)?152:-1;
        if(c.location===4)return summonLine&&effect<=0&&fusionTarget(F.sequence)?151:-1;
      }
      if(c.code===F.fusionLacrima&&c.location===4)return has(F.engraver,16)?176:-1;
      if(c.code===F.caesar&&c.location===4)return top?.owner===1&&assessPublicEffect(top).priority>=60?197:-1;
      if(c.code===F.desirae){
        if(c.location===16)return opposing.some(x=>removalValue(x)>=92)?157:-1;
        if(c.location!==4)return -1;
        if(top?.owner!==1||top.disabled||![4,8].includes(top.location))return -1;
        const threat=opposing.some(x=>x.code===top.card&&x.location===top.location&&x.sequence===top.sequence&&
            ((x.position??0)&5)&&!((x.status??0)&1));
        return threat&&assessPublicEffect(top).priority>=80?198:-1;
      }
    },
    normal(c:Candidate):number|undefined {
      if(c.code===F.lurrie&&summonLine&&has(F.requiem,64)&&canRecruit&&!has(F.tract,2)&&!has(F.engraver,2))return 92;
      if(c.code===F.lacrima&&summonLine&&has(F.requiem,64)&&canRecruit)return 90;
    },
    special(c:Candidate):number|undefined {
      if(!summonLine)return;
      if(extraSummonLocked&&[F.moon,F.requiem,F.sequence,F.caesar].some(code=>code===c.code))return -1;
      if(c.code===F.moon&&has(F.requiem,64)&&canRecruit&&!field.some(lightFiend)&&
        field.filter(x=>!protectedBodies.has(x.code)&&(x.attack??0)<=2000).length>=2)return 68;
      if(c.code===F.requiem&&canRecruit)return 126;
      if(c.code===F.sequence&&(has(F.fusionLacrima,64)||has(F.desirae,64))&&has(F.engraver,4)&&has(F.lacrima,4))return 127;
      if(c.code===F.caesar&&field.filter(x=>x.code===F.engraver||x.code===F.fusionLacrima).length>=2)return 130;
    },
    selection(source:number|undefined,c:Candidate,hint:number,chosenFusion:number):number|undefined {
      if(source===F.desirae){
        if(hint===507&&c.controller===0)return c.code===F.requiem||c.code===F.moon?250:c.code===F.engraver?-100:0;
        if(c.controller!==1)return -1000;
        const actual=opposing.find(x=>x.location===c.location&&x.sequence===c.sequence)??c;
        if(hint===504)return removalValue(actual);
        if(hint===573){
          if(!((actual.position??0)&5)||((actual.status??0)&1))return 0;
          return pendingEnemy?.card===actual.code&&pendingEnemy.location===actual.location&&pendingEnemy.sequence===actual.sequence
            ? 300 : publicNegationTargetValue(actual,{cards:[...own,...opposing]});
        }
      }
      if(c.controller!==0)return;
      if(source===F.tract||source===F.sequence){
        if(c.location===64)return c.code===fusionTarget(source)?300:0;
        if(chosenFusion&&hint===511){
          if(c.code===F.engraver)return chosenFusion===F.desirae||source===F.tract&&!has(F.engraver,16)?350:-100;
          return c.code===F.lurrie||c.code===F.lacrima?300:0;
        }
      }
      if(source===F.engraver&&c.location===1)return c.code===F.tract?300:0;
      if(source===F.engraver&&c.location===16)
        return [F.requiem,F.moon].some(x=>c.code===x)?300:c.code===F.lurrie?-100:0;
      if(source===F.tract){
        if(c.location===1)return c.code===(has(F.lurrie,2)?F.engraver:F.lurrie)?300:0;
        if(c.location===2)return c.code===F.lurrie?300:c.code===6351147?100:-100;
      }
      if(source===F.requiem){
        if(c.location===1||c.location===2)return c.code===F.lacrima?300:c.code===F.engraver?200:0;
        if(c.location===4)return c.code===F.lurrie||c.code===F.moon?300:0;
      }
      if(source===F.lacrima&&c.location===1)
        return c.code===(has(F.engraver,16)?F.tract:F.engraver)?300:c.code===F.engraver?200:0;
      if(source===F.moon&&c.location===4)return protectedBodies.has(c.code)?-100:100-(c.attack??0)/100;
      if(source===F.sequence){
        if(hint===518)return c.code===F.desirae?300:0;
        if(c.location===4)return c.code===F.lacrima||c.code===F.engraver?300:0;
        if(c.location===16)return c.code===F.lurrie||c.code===F.lacrima?300:c.code===F.engraver?-100:0;
      }
      if(source===F.fusionLacrima&&c.location===16)return c.code===F.engraver?300:0;
      if(source===F.caesar&&c.location===4)return c.code===F.engraver||c.code===F.fusionLacrima?300:0;
    },
  };
}
