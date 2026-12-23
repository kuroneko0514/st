import {MALISS as M,malissRecipe as R,type MalissProgram,type MalissKey} from './MalissReferencePrograms.ts';
/** Bounded low-summon Ransom bridge. Re-evaluated only on settled own Main Phase. */
export function malissRedCompromise(cards:any[],used:ReadonlySet<string>,normalUsed:boolean):MalissProgram[]{
 const own=cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4),has=(c:number,l:number)=>own.some(x=>x.code===c&&x.location===l),free=(c:number,e=0)=>!used.has(`${c}:${e}`);
 const held=has(M.mirror,2)||has(M.mirror,8);
 const make=(id:string,steps:MalissProgram['steps']):MalissProgram=>({id:'g-red-'+id,steps,sourceIds:[],opening:[],minimumMain:{},minimumExtra:{},goal:{field:[M.ransom],spells:[M.mirror]},notes:['Resolved G: Ransom plus Mirror, retain opponent-turn recycling.']});
 const out:MalissProgram[]=[];
 if(!held&&(!has(M.mirror,1)||!free(M.ransom)))return out;
 const end=held?[]:[R.searchSpell('mirror')];
 if(!has(M.ransom,64)||field.some(c=>c.code===M.ransom))return out;
 const keys=['dormouse','rabbit','cat','hare'] as const;
 if(has(M.splash,4)){
  for(const k of keys)if(has(M[k],4))out.push(make('splash-'+k,[R.link('ransom',['splash',k]),...end]));
  if(free(M.splash))for(const k of keys)if(has(M[k],16))out.push(make('revive-'+k,[R.a('splash','monster',0,[R.select([k,'grave'])],[0]),R.link('ransom',['splash',k]),...end]));
 }
 if(!has(M.splash,64)||!free(M.splash))return out;
 const pawns=keys.filter(k=>has(M[k],4));
 // Do not strand an existing Extra Monster Zone body: this bridge reserves it.
 if(field.some(c=>(c.sequence??0)>=5))return out;
 if(pawns.length>=2){
  const [a,b]=pawns;
  out.push(make('two-pawns',[R.link('splash',[a,b]),R.a('splash','monster',0,[R.select([a,'grave'])],[0]),R.link('ransom',['splash',a]),...end]));
 }
 const sleepSteps=[R.a('dormouse','monster',0,[R.select(['rabbit','deck'])]),R.pawn('rabbit'),
  ...(free(M.rabbit)&&has(M.mtp,1)?[R.rabbitSet()]:[]),R.link('splash',['dormouse','rabbit']),
  R.a('splash','monster',0,[R.select(['dormouse','grave'])],[0]),R.link('ransom',['splash','dormouse']),...end];
 if(has(M.rabbit,1)&&free(M.rabbit,2)&&free(M.dormouse)){
  if(field.length===1&&has(M.dormouse,4))out.push(make('sleep-field',sleepSteps));
  if(!field.length&&!normalUsed&&has(M.dormouse,2))out.push(make('sleep-hand',[R.normal('dormouse'),...sleepSteps]));
 }
 return out;
}
export function malissRedReady(cards:any[],used:ReadonlySet<string>,lp:number){
 const own=cards.filter(c=>c.controller===0);
 // Mirror may banish Ransom itself; its float requires 900 LP and an unused effect.
 return lp>900&&!used.has(`${M.ransom}:2`)&&own.some(c=>c.code===M.ransom&&c.location===4)&&
  own.some(c=>c.code===M.mirror&&[2,8].includes(c.location))&&
  (own.some(c=>c.code===M.mirror&&c.location===8)||own.filter(c=>c.location===8&&(c.sequence??0)<5).length<5);
}
