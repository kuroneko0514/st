import {publicBattleAttackValue,publicFieldRemovalValue,publicGraveRemovalValue} from './SharedOpponentEvaluation.ts';
import {publicNegationTargetValue,assessPublicEffect,publicEffectRevivesFromGrave,type PublicEffect} from './SharedPublicEffects.ts';

/** Own routes for the three source-preserved lists. Legality comes from native
 * offers; enemy priorities come exclusively from the shared public evaluators. */
type Card=any;
export interface VariantContext {
 cards:Card[]; hand:Card[]; field:Card[]; grave:Card[]; enemy:Card[];
 turnPlayer:number; phase:number; drawLocked?:boolean; lp:number[]; normal:boolean; hint:number;
 latest?:PublicEffect; chains:PublicEffect[];
 negateTarget?:{card:number;sequence?:number};
 safeCost?:(loc:number)=>boolean;
 has:(code:number,zone?:number)=>boolean; used:(code:number,loc?:number)=>boolean;
 fuel:(c:Card)=>boolean; cost:(c:Card)=>number;
}
const V={circle:51684157,vessel:65124425,protos:6728559,droplet:24299458,talents:25311006,
 iris:62849088,abyss:5141117,golden:82489470,banish:83308376,terrain:77946022,
 ice:86682165,typhon:93039339,draglubion:28400508,numeron:57314798,hope:63767246,
 zeus:90448279,bagooska:90590303,whale:5614808,scarlight:80666118,mula:73121813,
 ruddy:40139997,stardust:44508094,chaofeng:19048328,shthana:24557335};
export const variantCards=new Set([1845204,45655875,18108166,8267140,73628505,77637979,...Object.values(V)]);
const live=(c:Card)=>!(c.status&1);
const nonEffect=(c:Card)=>!(c.type&0x20);
const nonTuner=(c:Card)=>!(c.type&0x1000);
const lowBody=(c:Card,x:VariantContext)=>!live(c)||nonEffect(c)||[20001443,56495147].includes(c.code)&&x.used(c.code,4);
const remove=(c:Card,x:VariantContext,mode:'destroy'|'banish'|'return'='banish')=>
 c.location===16?publicGraveRemovalValue(c,{cards:x.cards,chains:x.chains}):publicFieldRemovalValue(c,undefined,{mode,cards:x.cards,chains:x.chains});
const starter=(x:VariantContext)=>!x.normal&&(x.has(20001443)&&x.hand.filter(x.fuel).length>=2||x.has(56495147)&&x.grave.some(x.fuel)||x.has(55273560));
const revive=(c:Card,x:VariantContext)=>c.code===20001443&&!x.used(c.code,4)&&x.hand.some(x.fuel)?250:
 c.code===56495147&&!x.used(c.code,4)&&x.grave.some(g=>g!==c&&x.fuel(g))?240:
 c.code===55273560&&!x.used(c.code,4)?230:(c.attack??0)/20;
const targetedRevival = (c: Card,x: VariantContext) => c.controller===1&&c.location===16&&
  x.chains.some(e=>e.owner===1&&publicEffectRevivesFromGrave(e)&&e.targets?.some(t=>
    t.controller===1&&t.location===16&&t.sequence===c.sequence));

const dropletBoss=(b:Card,x:VariantContext)=>b.location===4&&live(b)&&
 ([69248256,84815190,96633955,47710198,5041348,9464441,60465049,V.ice,V.hope,V.zeus,V.draglubion,V.numeron,V.typhon,V.chaofeng,V.mula,V.ruddy,V.stardust,V.whale,V.scarlight].includes(b.code)||
  !lowBody(b,x)&&(b.attack??0)>=2500);
const hasDropletCost=(c:Card,x:VariantContext)=>x.cards.some(o=>
 o.controller===0&&[2,4,8].includes(o.location)&&
 !(o.location===c.location&&o.sequence===c.sequence&&o.code===c.code)&&
 !((o.type??0)&0x4000)&&
 (o.location!==4||!dropletBoss(o,x)));

export function numeronLethal(x: VariantContext): boolean {
 const foes=x.enemy.filter(c=>c.location===4);
 const onField=x.field.find(c=>c.code===V.numeron);
 const isFaceXyz=(c:Card)=>(((c.type??0)&0x800000)!==0||[V.draglubion,V.numeron,V.hope,V.zeus,V.bagooska,V.typhon].includes(c.code))&&((c.position??1)&5)!==0;
 const rankOf=(c:Card)=>c.rank??(c.code===V.draglubion||c.code===V.hope?8:c.code===V.numeron?1:0);
 const ranks=[...x.field,...foes].filter(isFaceXyz).reduce((n,c)=>n+rankOf(c),0);
 const draglubionOnField=x.field.some(c=>c.code===V.draglubion&&((c.position??1)&5)!==0);
 const attack=onField?Math.max(onField.attack??0,ranks*1000):(ranks+(draglubionOnField?1:9))*1000;
 return !foes.length ? x.lp[1]<=attack : foes.some(c=>((c.position??0)&1)&&
  !(c.code===47172959&&live(c))&&
  attack-(c.attack??0)>=x.lp[1]&&publicBattleAttackValue({
    code:V.numeron,controller:0,location:4,attack,
  },c,{cards:x.cards})>0);
}

export function talentsModeValue(mode: number,x: VariantContext):number {
 if(mode===0)return x.drawLocked?-1:x.hand.length<=2?200:115;
 if(mode===1)return Math.max(-1,...x.enemy.filter(c=>c.location===4&&((c.position??0)&5)).map(c=>
   publicNegationTargetValue(c,{cards:x.cards,targeted:false})+Math.min(90,(c.attack??0)/35)));
 if(mode===2)return x.hand.some(c=>x.fuel(c))||x.field.some(c=>!lowBody(c,x))?155:95;
 return -1;
}

export function variantEffect(c:Card,x:VariantContext):number|undefined {
 const {hand,field,grave,enemy,has,used}=x,code=c.code,loc=c.location;
 const eff=c.description>=code*16&&c.description<code*16+16?c.description-code*16:0;
 const react=x.latest?.owner===1;
 if(code===V.circle){
  if(loc===16)return 78;
  // Tribute a starter targeted by a field negate before that negate resolves.
  const endangered=field.some(b=>x.latest?.targets?.some(t=>t.controller===0&&t.location===4&&t.sequence===b.sequence)&&[20001443,56495147].includes(b.code));
  if(react)return endangered?125:-1;
  return field.some(b=>b.race===8388608&&lowBody(b,x))&&(!has(93490856)&&!used(93490856,2)||!x.normal)?82:-1;
 }
 if(code===V.vessel)return field.some(nonEffect)?110:has(56495147)&&!x.normal&&!grave.some(x.fuel)?105:!grave.some(g=>[87052196,23431858].includes(g.code))?70:-1;
 if(code===V.shthana){
  const origin=eff===1||loc===16?16:2;
  if(x.safeCost&&x.turnPlayer===0&&!x.safeCost(origin))return -1;
  return origin===16?95:!x.normal&&has(20001443)&&hand.filter(x.fuel).length<=2?-1:75;
 }
 if(code===V.iris)return loc===2&&x.safeCost&&x.turnPlayer===0&&!x.safeCost(2)?-1:loc===2?90:100;
 if(code===V.golden)return x.safeCost&&x.turnPlayer===0&&!x.safeCost(loc)?-1:loc===2?(x.turnPlayer===1?100:-1):95;
 if(code===V.abyss)return loc!==4?(x.safeCost&&x.turnPlayer===0&&!x.safeCost(loc)?-1:95):enemy.some(e=>remove(e,x)>0)?98:-1;
 if(code===V.banish)return loc===16?60:x.cards.some(e=>targetedRevival(e,x))?125:
   (x.turnPlayer===0||react)&&[...enemy,...x.cards.filter(e=>e.controller===1&&e.location===16)]
     .some(e=>remove(e,x)>=(e.location===16?75:1))?103:-1;
 if(code===8267140)return enemy.some(e=>e.location===8&&remove(e,x)>0)&&(x.turnPlayer===0||react)?112:-1;
 if(code===73628505)return !has(V.terrain)&&!has(V.terrain,8)?84:-1;
 if(code===V.terrain)return loc===2?87:eff===2?90:enemy.some(e=>e.location===4&&remove(e,x,'destroy')>0)&&field.some(b=>b.race===8388608&&lowBody(b,x))?85:-1;
 if(code===V.talents)return 118;
 if(code===V.droplet)return !react&&x.turnPlayer===0&&hasDropletCost(c,x)&&enemy.some(e=>publicNegationTargetValue(e,{cards:x.cards,targeted:false})>0)?122:-1;
 if(code===1845204)return field.some(b=>[4,6].includes(b.level)&&nonTuner(b))&&!field.some(b=>b.type&0x1000)?108:-1;
 if(code===45655875)return 65;
 if(code===V.protos)return !starter(x)&&!has(93490856)&&!field.some(b=>b.type&0x1000)?75:-1;
 if(code===V.ice){
  if(loc===16)return 100;
  if(!react)return -1;
  // Banish is not a negate. Value the public source and the protection separately.
  const source=x.cards.find(e=>e.controller===1&&e.code===x.latest?.card&&[4,8,16].includes(e.location));
  const protects=x.latest?.targets?.some(t=>t.controller===0&&t.location===4)||assessPublicEffect(x.latest!,{cards:x.cards,lp:x.lp}).kind==='board-clear';
  return protects||source&&remove(source,x)>0?109:-1;
 }
 if(code===V.typhon)return enemy.some(e=>e.location===4&&remove(e,x,'return')>0)?100:-1;
 if(code===V.draglubion)return numeronLethal(x)?124:-1;
 if(code===V.numeron)return eff===1?enemy.filter(e=>e.location===4).length>field.length?100:-1:
   numeronLethal(x)?124:100;
 if(code===V.hope)return eff===2?100:-1; // Negation uses shared adapter; avoid blind attack redirection.
 if(code===V.bagooska)return c.forced?100:-1;
 if(code===V.stardust)return loc===16?100:-1;
 if(code===V.ruddy)return eff===0&&x.cards.filter(e=>e.controller===1&&e.location===16).reduce((n,e)=>n+publicGraveRemovalValue(e),0)>grave.length*30+100?100:-1;
 if(code===V.whale||code===V.chaofeng||code===V.mula)return 100;
 if(code===V.scarlight||code===70902743){
  // Query snapshots do not expose summon type. Conservatively count every own
  // effect body as collateral, and never assume a normal-summoned enemy dies.
  return enemy.filter(e=>e.location===4&&(e.type&0x20)&&(e.attack??0)<=3000&&remove(e,x,'destroy')>0).length>=2&&
   !field.some(b=>b.code!==code&&(b.type&0x20)&&(b.attack??0)<=3000)?100:-1;
 }
 if(code===V.zeus)return eff===2?100:enemy.reduce((n,e)=>n+remove(e,x),0)>field.filter(b=>b.code!==V.zeus).reduce((n,b)=>n+60+(b.attack??0)/50,0)+80?110:-1;
 return undefined;
}
export function variantSummon(c:Card,x:VariantContext):number|undefined {
 const {field,enemy,has}=x;
 switch(c.code){
  case V.protos:return 45; // Finish normal development before the attribute lock.
  case V.ice:return 111;
  case V.chaofeng:return field.some(b=>b.code===83755611||b.code===43202238)?102:55;
  case V.whale:return enemy.filter(e=>e.location===4&&(e.position&1)&&remove(e,x,'destroy')>0).length>=2?107:70;
  case V.stardust:return 60;
  case V.mula:return !has(V.terrain)&&!has(V.terrain,8)?104:field.some(nonEffect)?95:65;
  case V.scarlight:return enemy.filter(e=>e.location===4&&remove(e,x,'destroy')>0).length>=2?92:60;
  case V.ruddy:return x.cards.filter(e=>e.controller===1&&e.location===16).length>=5?108:65;
  case V.typhon:return enemy.some(e=>e.location===4&&remove(e,x,'return')>0)?20:-1;
  case V.hope:return field.filter(b=>b.level===8&&lowBody(b,x)).length>=2?95:-1;
  case V.draglubion:return x.phase===4&&x.turnPlayer===0&&numeronLethal(x)&&has(V.numeron,64)&&has(V.hope,64)?104:-1;
  case V.numeron:return -1; // Summon through Draglubion, not by spending two live Numbers.
  case V.zeus:return x.phase===256?95:-1;
  case V.bagooska:return !field.some(b=>[69248256,84815190,96633955].includes(b.code))?25:-1;
  case 77637979:return !field.some(nonEffect)&&field.filter(b=>lowBody(b,x)).length>=2&&(has(V.circle)||has(23431858,16)||has(87052196,16))?30:-1;
 }
 return undefined;
}
export function variantRank(code:number,c:Card,x:VariantContext,hint:number):number|undefined {
 const enemyValue=()=>c.controller===1?1000+remove(c,x)*2:-1000;
 if(code===V.circle){
  if(c.location===4)return x.latest?.targets?.some(t=>t.controller===0&&t.location===4&&t.sequence===c.sequence)?600:lowBody(c,x)?300:-(c.attack??0);
  if(c.location===1)return !x.normal&&c.code===20001443&&!x.used(c.code,4)&&x.hand.some(x.fuel)?400:
   c.code===93490856&&!x.has(c.code)&&!x.used(c.code,2)&&x.hand.some(x.fuel)?380:
   c.code===56495147&&!x.normal&&!x.used(c.code,4)&&x.grave.some(x.fuel)?360:c.code===23431858?160:c.code===87052196?150:20;
 }
 if(code===V.vessel)return hint===504?c.code===23431858?160:c.code===87052196?150:revive(c,x):
  c.code===87052196&&!x.has(c.code,16)?300:c.code===23431858&&!x.has(c.code,16)?290:c.code===V.abyss?200:20;
 if(code===V.droplet)return c.controller===1?(x.negateTarget&&x.negateTarget.card===c.code&&(x.negateTarget.sequence===undefined||x.negateTarget.sequence===c.sequence)?10000:0)+publicNegationTargetValue(c,{cards:x.cards,targeted:false})*10:
  c.location===8&&x.chains.some(e=>e.owner===0&&e.card===c.code)?500:c.location===2?100+x.cost(c):lowBody(c,x)?200:dropletBoss(c,x)?-1000-(c.attack??0):-(c.attack??0);
 if(code===V.protos)return c.location===16?300+x.cost(c):lowBody(c,x)?100:-(c.attack??0);
 if(code===V.terrain)return c.location===1?c.code===V.vessel?200:100:c.controller===1?enemyValue():lowBody(c,x)?300:-(c.attack??0);
 if([V.iris,V.golden,V.chaofeng].includes(code))return c.controller===1?enemyValue():revive(c,x);
 if(code===V.banish&&targetedRevival(c,x))return 2500;
 if(code===V.talents&&c.controller===1&&c.location===2)return
  c.code===27204311||c.code===94145021?500:c.code===23434538?450:
  assessPublicEffect({card:c.code,effect:0,location:2,owner:1,key:'talents-hand'},{cards:x.cards,lp:x.lp}).priority;
 if([V.abyss,V.banish,8267140,V.typhon,V.talents,45655875].includes(code))return c.controller===1?enemyValue():c.location===16?x.cost(c):-(c.attack??0);
 if(code===V.shthana)return c.controller===1?enemyValue():(c.attack??0)/10;
 if(code===V.whale)return x.cost(c);
 if(code===1845204)return c.code===45655875?500:0;
 if(code===V.draglubion)return c.location&128?x.cost(c):c.code===V.numeron?500:c.code===V.hope?400:0;
 if(code===V.zeus)return c.location===64?200-(c.attack??0)/100:x.cost(c);
 if(code===V.hope)return c.attack??0;
 if(code===V.numeron)return c.code===24299458?200:x.cost(c);
 if([73628505,V.mula].includes(code))return c.code===V.terrain?300:0;
 return undefined;
}
