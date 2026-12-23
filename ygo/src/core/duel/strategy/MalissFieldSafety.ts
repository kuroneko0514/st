import facts from '../../../../assets/strategies/maliss-reference-card-facts.json' with {type:'json'};
import { hasLinkSummonZone } from './SharedLinkMaterials.ts';
import {MALISS as M,malissRecipe as R,type MalissProgram,type MalissKey} from './MalissReferencePrograms.ts';
type Card={code:number;controller:number;location:number;position?:number;sequence?:number;linkMarker?:number;type?:number};
/** Wicckid's battle protection does not protect LP. Do not leave a planned
 * safety line ending on it, or revive it without consuming it in that line. */
export function malissWicckidExits(cards:Card[],used:ReadonlySet<string>,normalUsed:boolean,nonCyberseSummoned=false,earthLocked=false):MalissProgram[]{
  const own=cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4),out:MalissProgram[]=[];
  if(!field.some(c=>c.code===M.wicked))return out;
  const unused=(k:MalissKey,e=0)=>!used.has(`${M[k]}:${e}`);
  const low=(['dormouse','rabbit','cat','hare','backup','wizard','decoder','ash','maxx'] as MalissKey[]).filter(k=>field.some(c=>c.code===M[k]));
  const make=(id:string,steps:Parameters<typeof R.make>[3],goal:MalissKey[],spells:MalissKey[]=[])=>out.push(R.make('wicckid-exit-'+id,[],[],steps,goal,['以小男巫为素材退出低打点战斗耐性终场；不靠耐性承受连续战斗伤害。'],spells));
  for(const k of low){
    if(['dormouse','rabbit','cat','hare'].includes(k))make('binder-'+k,[R.link('binder',['wicked',k]),
      R.binderSet(),R.ensureSet('gwc')],['binder'],['gwc']);
    make('transcode-'+k,[R.link('transcode',['wicked',k])],['transcode']);
    if(['dormouse','rabbit','cat','hare'].includes(k))make('ransom-'+k,[R.link('ransom',['wicked',k])],['ransom']);
    const fact=(facts as Record<number,{race:number}>)[M[k]];
    if(fact?.race===0x1000000)make('splash-'+k,[R.link('splash',['wicked',k])],['splash']);
  }
  if(field.length===1&&own.some(c=>c.code===M.backup&&c.location===2)&&unused('backup'))make('backup',[
    R.a('backup','hand',0),R.link('transcode',['wicked','backup'])],['transcode']);
  if(field.length===1&&!normalUsed&&!nonCyberseSummoned&&!earthLocked&&unused('transcode')&&unused('accord')&&
    [M.transcode,M.accord].every(code=>own.some(c=>c.code===code&&c.location===64))&&hasLinkSummonZone(cards,field)){
    const extender=own.find(c=>c.code===M.backup&&c.location===2&&unused('backup'));
    if(extender)for(const k of ['ash','maxx'] as const){
      const copies=own.filter(c=>c.code===M[k]&&c.location===2).length;
      if(copies<2)continue;
      make('normal-'+k,[R.normal(k),R.link('transcode',['wicked',k]),
        R.a('transcode','monster',0,[R.select(['wicked','grave'])],[1]),R.a('backup','hand'),
        R.link('accord',['transcode','wicked','backup']),R.t('accord','monster',0,[R.select(['transcode','grave'])],[0])],
        ['accord','transcode']);
    }
  }
  if(field.length===1&&!normalUsed)for(const k of ['dormouse','rabbit','cat','hare','backup','wizard'] as const)
    if(own.some(c=>c.code===M[k]&&c.location===2))make('normal-'+k,[R.normal(k),R.link('transcode',['wicked',k])],['transcode']);
  return out;
}
