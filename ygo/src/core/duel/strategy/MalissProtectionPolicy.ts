import {MALISS as M,malissRecipe as R,type MalissStep,type MalissSelector} from './MalissReferencePrograms.ts';
import type {MalissResource} from './MalissReferenceRecovery.ts';
import {choosePublicCounter} from './SharedPublicEffects.ts';

/** Only orders simultaneous triggers the core actually offers. It never
 * invents a fast-effect priority window or reads an opposing hidden card. */
export function malissTriggerOrder(steps:MalissStep[]):MalissStep[]{
  const out=[...steps],ransom=out.findIndex(s=>s.card===M.ransom&&s.from==='monster'&&s.effect===0),
    decoder=out.findIndex(s=>s.card===M.decoder&&s.from==='grave');
  if(ransom>=0&&decoder>=0&&ransom>decoder)[out[ransom],out[decoder]]=[out[decoder],out[ransom]];
  return out;
}
export function malissSortChain(cards:MalissResource[]):number[]{
  const order=cards.map((_,i)=>i),a=cards.findIndex(c=>c.code===M.ransom&&c.location===4),b=cards.findIndex(c=>c.code===M.decoder&&c.location===16);
  if(a>=0&&b>=0&&a>b)[order[a],order[b]]=[order[b],order[a]];
  return order;
}

export function malissBanishTrigger(card:MalissResource,used:ReadonlySet<string>,cards:MalissResource[]):MalissStep|undefined{
  if(card.controller!==0||card.location!==32||!((card.position??1)&5))return;
  if([M.dormouse,M.rabbit,M.cat].includes(card.code as typeof M.dormouse)){
    if(used.has(`${card.code}:2`))return;
    const key=card.code===M.dormouse?'dormouse':card.code===M.rabbit?'rabbit':'cat';return R.pawn(key);
  }
  if(card.code===M.hare&&!used.has(`${M.hare}:2`)){
    // Prefer a new starter over a spent copy, while retaining real targets.
    const pool=cards.filter(c=>c.controller===0&&c.location===32&&((c.position??1)&5)&&[M.dormouse,M.rabbit,M.cat,M.hare].includes(c.code as typeof M.dormouse));
    pool.sort((a,b)=>Number(used.has(`${a.code}:0`))-Number(used.has(`${b.code}:0`))||Number(b.code===M.hare)-Number(a.code===M.hare));
    if(pool.length)return R.t('hare','banished',2,[{op:'select',groups:pool.map(c=>[{card:c.code,zone:'banished'} as MalissSelector])}]);
  }
}

/** Known trap activations that can remove a starter, negate an engine effect
 * or supply the opposing engine. The native offer enforces the real window. */
export function malissLinguThreat(card:number){return choosePublicCounter([{card,effect:0,location:8,owner:1,key:'trap'}],[{id:'trap-negate',card:M.lingu,value:0,capability:{mode:'trap_activation',cost:1,flexibility:0}}]).action==='counter';}

export const MALISS_PROTECTION_CATALOG=[
  {id:'unexpected-banish',description:'独立接收睡鼠/白兔/猫的除外复活及三月兔回收；保留真实次数，结算后按当前动点重新选择路线。'},
  {id:'ransom-decoder',description:'调度解码员参与红棋连接，以检索 C1、墓地复活 C2 保护检索；不凭空制造同时诱发。'},
  {id:'linguriboh-wizard',description:'实际持有三月兔补身体时，先做栗仔球保护男巫；按护航是否消耗选择不同尾段。'},
] as const;
