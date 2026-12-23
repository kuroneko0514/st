import {HERO,HERO_FACTS,type ReferenceNode} from './HeroReferenceContracts.ts';
import {GENERIC_HANDTRAPS} from './SharedPilotGuardrails.ts';
import {assessPublicEffect,publicMonsterTargetable,publicNegationTargetValue,type PublicEffect} from './SharedPublicEffects.ts';
import {publicFieldRemovalValue} from './SharedOpponentEvaluation.ts';
import type {ReferenceCard} from './HeroReferencePlanner.ts';

export const heroTerminal = new Set<number>([HERO.dpe,HERO.chaos,HERO.darklaw,HERO.plasma,HERO.cosmo,HERO.shining,HERO.desirae,HERO.magnifica,HERO.photonlord]);
const handTrapAttack:Record<number,number>={14558127:0,23434538:500,94145021:0,97268402:0,27204311:3000,
  59438930:0,73642296:0,42141493:100,84192580:100,87126721:100};
const handTrapThreat:Record<number,number>={14558127:100,23434538:110,94145021:115,97268402:95,27204311:125,
  42141493:85,84192580:65,87126721:65,59438930:75,73642296:75};
const isFace=(c:ReferenceCard)=>!!((c.position??1)&5);
const same=(a:ReferenceCard,b:{controller:number;location:number;sequence?:number})=>
  a.controller===b.controller&&a.location===b.location&&a.sequence===b.sequence;
export function heroInterruptValue(card:ReferenceCard,view:any,mode:'destroy'|'negate'|'imperm'):number{
  if(card.controller!==1||![4,8].includes(card.location))return -1000;
  const frame={...view,cards:view.allCards,chains:view.effects},enemy=(view.effects as PublicEffect[]|undefined)?.findLast(e=>e.owner===1&&!e.disabled&&!e.resolved);
  const source=enemy?.owner===1&&!enemy.disabled&&!enemy.resolved&&enemy.card===card.code&&enemy.location===card.location&&enemy.sequence===card.sequence;
  const threat=source?assessPublicEffect(enemy!,frame):undefined;
  if(mode==='imperm'){
    if(card.location!==4||!isFace(card)||((card.status??0)&1)||!publicMonsterTargetable(card,frame))return -1000;
    return Math.max(publicNegationTargetValue(card,frame),threat?.priority??0)+(source?120:0);
  }
  if(mode==='negate'){
    if(!isFace(card)||((card.status??0)&1)||!publicMonsterTargetable(card,frame))return -1000;
    return (threat?.priority??0)+(source?60:0);
  }
  const removal=publicFieldRemovalValue(card,view.enemyUsed,{...frame,mode:'destroy'});
  return removal+(threat?.removalStops?threat.priority:0);
}
export function heroWingTargets(view:any):{score:number;count:number}{
  const cards:ReferenceCard[]=view.allCards;
  const attributes=cards.filter(c=>c.location===4&&isFace(c))
    .reduce((mask,c)=>mask|(c.attribute??HERO_FACTS[c.code]?.attribute??0),0);
  const count=Math.max(1,[1,2,4,8,16,32,64].filter(attribute=>attributes&attribute).length);
  return {count,score:cards.filter(c=>c.controller===1&&[4,8].includes(c.location)).map(c=>Math.max(0,heroInterruptValue(c,view,'destroy')))
    .sort((a,b)=>b-a).slice(0,count).reduce((a,b)=>a+b,0)};
}
export function heroDpeCost(c:ReferenceCard,view:any):number{
  if(c.controller!==0||![4,8].includes(c.location))return -1000;
  const enemy=(view.effects as PublicEffect[]|undefined)?.findLast(e=>e.owner===1&&!e.disabled&&!e.resolved);
  const threatened=enemy?.targets?.some(target=>same(c,target));
  if(heroTerminal.has(c.code)&&c.code!==HERO.dpe)return -250;
  const hasContact=(view.cards as ReferenceCard[]).some(x=>x.code===HERO.contact&&[2,8].includes(x.location));
  if(hasContact&&(c.code===HERO.contact||[HERO.neos,HERO.rage,HERO.dolphin,HERO.mole,HERO.panther].includes(c.code as never)))return -180;
  if(c.code===HERO.dpe)return threatened?115:view.usedEffects?.has(`${HERO.dpe}:1`)?-110:42;
  if(c.code===HERO.wake||c.code===HERO.fountain)return 115;
  return threatened?95:c.location===8?10:c.code===HERO.mist?85:55;
}
export interface ReferenceSelection {answer:Record<string,unknown>;advance:boolean}
/** Card decisions use only the current native candidate list and printed card facts. */
export function referenceSelection(node:ReferenceNode,p:any,view:any):ReferenceSelection|undefined{
  const answer=(answer:Record<string,unknown>,advance=true)=>({answer,advance});
  if(node.op==='reference_number'&&p.opcode===143){
    const choice=p.choices.find((c:any)=>+(c.label??c.description)===node.description);
    return choice?answer({value:choice.value}):undefined;
  }
  if(node.op==='reference_option'&&p.opcode===14){
    const choice=p.choices.find((c:any)=>+(c.description??c.label)===node.description);
    return choice?answer({value:choice.value}):undefined;
  }
  if(node.op==='reference_denier'){
    if(p.opcode===13)return answer({value:0},false);
    if(p.opcode!==15)return undefined;
    const candidates=p.cards.map((c:any,i:number)=>({c,i}));
    candidates.sort((a:any,b:any)=>Number(b.c.code===HERO.malicious)-Number(a.c.code===HERO.malicious)||Number(b.c.location===32)-Number(a.c.location===32)||Number(a.c.location===1)-Number(b.c.location===1));
    return candidates.length?answer({indices:[candidates[0].i]}):undefined;
  }
  if(p.opcode!==15&&!(node.op==='reference_hero_target'&&p.opcode===26))return undefined;
  if(node.op==='reference_hero_target'){
    const purpose=node.purpose;
    const rank=(c:ReferenceCard)=>purpose==='dpe-cost'?heroDpeCost(c,view):
      heroInterruptValue(c,view,purpose==='imperm-negate'?'imperm':purpose==='chaos-negate'?'negate':'destroy');
    const ranked=p.cards.map((c:ReferenceCard,i:number)=>({c,i,score:rank(c)}))
      .filter(({c}: {c:ReferenceCard})=>c.controller===(purpose==='dpe-cost'?0:1)&&(purpose!=='imperm-negate'||c.location===4))
      .sort((a:any,b:any)=>b.score-a.score);
    if(p.opcode===26&&p.finishable&&(!ranked.length||ranked[0].score<=0))return answer({cancel:true});
    const min=p.opcode===26?1:p.min??1;
    const positivePrimary=ranked.filter((x:any)=>x.score>0).length;
    if(purpose==='dpe-enemy'&&ranked.length<min){
      const ownFallback=p.cards.map((c:ReferenceCard,i:number)=>({c,i,score:heroDpeCost(c,view)}))
        .filter(({c}:{c:ReferenceCard})=>c.controller===0)
        .sort((a:any,b:any)=>b.score-a.score);
      ranked.push(...ownFallback);
    }
    const count=p.opcode===26?1:Math.max(min,Math.min(p.max??1,positivePrimary));
    if(ranked.length<count)return undefined;
    return answer({indices:ranked.slice(0,count).map((x:any)=>x.i)},
      p.opcode!==26||p.selected?.length+1===(p.max??1));
  }
  if(node.op==='reference_hero_dump'){
    const malicious=view.cards.some((c:any)=>c.controller===0&&c.code===HERO.malicious&&c.location===16);
    const i=p.cards.findIndex((c:any)=>c.code===(malicious?HERO.denier:HERO.malicious));
    return i>=0?answer({indices:[i]}):undefined;
  }
  if(node.op==='reference_discard'){
    const candidates=p.cards.map((c:any,i:number)=>({c,i})).filter(({c}:any)=>c.controller===0&&c.location===2);
    const rank=(c:any)=>((node.avoid??[]).includes(c.code)?100:0)+
      ((node.prefer??[]).includes(c.code)?(node.prefer??[]).indexOf(c.code)-50:0);
    candidates.sort((a:any,b:any)=>rank(a.c)-rank(b.c));
    const n=node.count??1;
    return candidates.length>=n?answer({indices:candidates.slice(0,n).map((c:any)=>c.i)}):undefined;
  }
  if(node.op==='reference_dolphin'){
    const ownMax=Math.max(0,...view.cards.filter((c:ReferenceCard)=>c.controller===0&&c.location===4&&isFace(c))
      .map((c:ReferenceCard)=>c.attack??HERO_FACTS[c.code]?.attack??0));
    const threat=(c:ReferenceCard)=>{
      if(view.enemyUsed?.has(`${c.code}:0`)||view.enemyUsed?.has(`${c.code}:1`))return 0;
      return handTrapThreat[c.code]??(GENERIC_HANDTRAPS.has(c.code)?70:5)+(view.publicHandCounts?.get(c.code)??0);
    };
    const candidates=p.cards.map((c:ReferenceCard,i:number)=>({c,i,attack:c.attack??HERO_FACTS[c.code]?.attack??handTrapAttack[c.code]??Infinity}));
    candidates.sort((a:any,b:any)=>Number(b.attack<=ownMax)-Number(a.attack<=ownMax)||
      (a.attack<=ownMax&&b.attack<=ownMax?threat(b.c)-threat(a.c):0)||a.attack-b.attack);
    return candidates.length?answer({indices:[candidates[0].i]}):undefined;
  }
  return undefined;
}
