import {publicBattleAttackValue} from './SharedOpponentEvaluation.ts';
import type {InteractionFrame,InteractionCard} from './MalissInteractionPolicy.ts';

const ACCESS=86066372;
/** A clearing action must leave the finisher alive. Native legality still
 * decides whether the candidate cost can actually be banished. */
export function accessClearCosts(f:InteractionFrame):InteractionCard[]{
  if(f.banishLocked||f.cards.some(c=>c.code===30459350&&c.location===8&&((c.position??1)&5)&&!((c.status??0)&1)))return [];
  const graveLocked=f.cards.some(c=>c.code===47355498&&c.location===8&&((c.position??1)&5)&&!((c.status??0)&1));
  return f.cards.filter(c=>c.controller===0&&c.code!==ACCESS&&
    (c.location===16&&!graveLocked||c.location===4&&((c.position??1)&5)&&[52698008,59859086,30342076,24842059].includes(c.code))&&
    ((c.type??0)&0x4000000)&&!f.used.has(`access-attribute:${c.attribute??0}`));
}

/** Do not spend the last three bodies on a defensive summon lock while an
 * available Accesscode can remove the established board and still attack. */
export function preferAccessBreakthrough(f:InteractionFrame):boolean{
  if(f.turn<=1||f.turnPlayer!==0||f.phase>=0x100)return false;
  const own=f.cards.filter(c=>c.controller===0),enemies=f.cards.filter(c=>c.controller===1&&c.location===4);
  return enemies.some(c=>(c.attack??0)>=2500)&&own.some(c=>c.location===64&&c.code===ACCESS)&&
    own.some(c=>c.location===4&&(c.link??0)>=2)&&own.some(c=>c.location===16&&((c.type??0)&0x4000000));
}

export function malissBattleLethal(f:InteractionFrame):boolean {
  if(f.turn<=1)return false;
  const enemies=f.cards.filter(c=>c.controller===1&&c.location===4);
  const attackers=f.cards.filter(c=>c.controller===0&&c.location===4&&((c.position??1)&1));
  const results=new Map<string,boolean>();
  const search=(ready:InteractionCard[],remaining:InteractionCard[],life:number):boolean=>{
    if(life<=0)return true;
    if(!remaining.length)return !f.directAttackLocked&&ready.reduce((sum,c)=>sum+(c.attack??0),0)>=life;
    const key=`${ready.map(c=>c.sequence).join(',')}:${remaining.map(c=>c.sequence).join(',')}:${life}`;
    const cached=results.get(key);
    if(cached!==undefined)return cached;
    const lethal=ready.some(a=>remaining.some(b=>{
      if(!((b.position??1)&5)||b.code===47172959&&!((b.status??0)&1)||
          publicBattleAttackValue(a,b,{cards:f.cards})<=0)return false;
      const inAttack=!!((b.position??1)&1);
      const damage=inAttack?Math.max(0,(a.attack??0)-(b.attack??0)):0;
      return search(ready.filter(c=>c!==a),remaining.filter(c=>c!==b),life-damage);
    }));
    results.set(key,lethal);
    return lethal;
  };
  return search(attackers,enemies,f.lp[1]);
}
