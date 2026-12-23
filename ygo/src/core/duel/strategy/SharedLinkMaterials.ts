import type {UtilityCard} from './SharedUtilityPolicy.ts';
export type LinkMaterial=UtilityCard&{link?:number;linkMarker?:number};
/** Check the remaining public board, including arrows lost with the materials.
 * Coordinates are from player zero's side; opponent arrows are rotated. */
export function hasLinkSummonZone(board:readonly LinkMaterial[],materials:readonly LinkMaterial[]):boolean {
 const same=(a:LinkMaterial,b:LinkMaterial)=>a.controller===b.controller&&a.location===b.location&&a.sequence===b.sequence;
 const remaining=board.filter(c=>c.location===4&&!materials.some(m=>same(c,m)));
 const coordinate=(c:LinkMaterial):[number,number]=>c.sequence!<5?
   [c.controller===0?c.sequence!:4-c.sequence!,c.controller===0?0:2]:
   [c.controller===0?(c.sequence===5?1:3):(c.sequence===5?3:1),1];
 const occupied=(x:number,y:number)=>remaining.some(c=>{const p=coordinate(c);return p[0]===x&&p[1]===y;});
 if(!remaining.some(c=>c.controller===0&&c.sequence!>=5)&&(!occupied(1,1)||!occupied(3,1)))return true;
 const arrows:[[number,number,number],...Array<[number,number,number]>]=[[1,-1,-1],[2,0,-1],[4,1,-1],[8,-1,0],[32,1,0],[64,-1,1],[128,0,1],[256,1,1]];
 return remaining.some(c=>((c.position??1)&5)&&arrows.some(([bit,dx,dy])=>{
   if(!((c.linkMarker??0)&bit))return false;
   const [x,y]=coordinate(c),direction=c.controller===0?1:-1,nx=x+dx*direction,ny=y+dy*direction;
   return ny===0&&nx>=0&&nx<5&&!occupied(nx,ny);
 }));
}
export interface LinkMaterialRule {
 rating:number;min:number;max?:number;differentNames?:boolean;
 eligible?:(card:LinkMaterial)=>boolean;group?:(cards:readonly LinkMaterial[])=>boolean;
}
/** Enumerate complete material groups before committing a summon. Native still
 * decides legality; this planner prevents a route from budgeting protected bodies. */
export function planLinkMaterials<T extends LinkMaterial>(cards:readonly T[],rule:LinkMaterialRule,value:(c:T)=>number):T[]|undefined {
 const available=cards.filter(c=>!rule.eligible||rule.eligible(c));
 let best:T[]|undefined,bestScore=-Infinity;
 const walk=(at:number,chosen:T[])=>{
  if(chosen.length>=rule.min&&chosen.length<=(rule.max??rule.rating)&&
    (!rule.differentNames||new Set(chosen.map(x=>x.code)).size===chosen.length)&&(!rule.group||rule.group(chosen))){
   let sums=new Set([0]);
   for(const c of chosen)sums=new Set([...sums].flatMap(n=>(c.link??0)>1?[n+1,n+c.link!]:[n+1]));
   if(sums.has(rule.rating)){
    const score=chosen.reduce((n,c)=>n+value(c),0);
    if(score>bestScore){best=[...chosen];bestScore=score;}
   }
  }
  if(chosen.length>=(rule.max??rule.rating))return;
  for(let i=at;i<available.length;i++)walk(i+1,[...chosen,available[i]]);
 };
 walk(0,[]);return best;
}
