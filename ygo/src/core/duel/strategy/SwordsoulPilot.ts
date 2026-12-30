import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkCode, artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {variantEffect,variantSummon,variantRank,talentsModeValue,type VariantContext} from './SwordsoulVariantPolicy.ts';
import {publicBattleAttackValue,publicFieldRemovalValue,publicGraveRemovalValue,publicMonsterEffectTax,publicRequiredAttack} from './SharedOpponentEvaluation.ts';
import {assessPublicEffect,publicEffectRevivesFromGrave,publicEffectSpecialSummons,publicNegationTargetValue,type PublicEffect,type PublicTarget} from './SharedPublicEffects.ts';
import {GENERIC_HANDTRAPS,isBattleAttackTargetPrompt,solveSelectSum,solveWeightedTribute} from './SharedPilotGuardrails.ts';
import {DRAW_HAND_TRAPS,calledRevivalTargetInstance,drawHandTrapScore,isDrawTax,standardHandTrapScore,type UtilityFrame} from './SharedUtilityPolicy.ts';
import {swordsoulCounterDecision,swordsoulEffectCard} from './SwordsoulInterruptionAdapter.ts';
/** Independent Swordsoul policy. Only native legal offers and own/public cards are inputs. */
export const S={moye:20001443,taia:56495147,long:93490856,ecclesia:55273560,ashuna:87052196,vishuda:23431858,adhara:98159737,emergence:56465981,summit:93850690,blackout:14821890,chixiao:69248256,baronne:84815190,cheng:96633955,qixing:47710198,monk:32519092,baxia:83755611,yazi:43202238,shaman:78917791,berserker:5041348,dragite:9464441,pep:60465049,desires:35261759,ash:14558127,maxx:23434538,veiler:97268402,imperm:10045474,called:24224830,cross:65681983,nib:27204311};
const nonWyrmSynchros = new Map<number,number>([[84815190,10],[60465049,11],[9464441,8],[42632209,12],[5614808,8],[80666118,8]]);
const handLevels = new Map<number,number>([[87052196,7],[23431858,7],[98159737,1],[93490856,6],[62849088,8],[5141117,6],[82489470,6]]);
const battleSlot = (c: {controller:number;location:number;sequence:number}) => `${c.controller}:${c.location}:${c.sequence}`;
type Card=any;type Act={code:number;location:number;description?:number;label:string;target?:number};
const reborn=artworkCode(83764718);
const tenyi=[S.ashuna,S.vishuda,S.adhara];const soul=[S.moye,S.taia,S.long,S.emergence,S.summit,S.blackout,S.chixiao,S.cheng,S.qixing,62849088,82489470,5141117,83308376];
export class SwordsoulPilot {
  private readonly cardPolicy = new CardPolicy();
 private searchToBanish=false;private variantSelected:Card|undefined;private baronneSpent=false;private revealedEffects=new Set<number>();private eventTurn=0;private suppressed=new Map<number,number>();private enemyTaxes=new Set<number>();private drawsGiven=0;private establishedUnderTax=false;private ownTax=false;private drawLocked=false;
 private wyrmOnly=false;private onlyNumeronAttacks=false;private impermCols=new Set<number>();private equipMap=new Map<string,string>();
 private attacker?:Card;private awaitingAttackTarget=false;private attacked=new Set<string>();private talentsHand=new Map<number,number>();private negated=new Set<number>();private cursor=0;private turn=-1;private normal=false;private active:Act|undefined;private counterIntent:{card:number;target:string}|undefined;private chains=new Map<number,Act&{owner:number;sequence:number;key:string;counterTarget?:string;targets?:PublicTarget[];resolved?:boolean}>();private resolving:number|undefined;private selected=0;
 private used=new Set<string>();private attempts=new Set<string>();private hint=0;private negateTarget=0;private negateSequence:number|undefined;
 trace:any[]=[];constructor(readonly deck:{main:number[];extra:number[]}){this.deck=artworkDeck(deck);}
 status(){return {program:'swordsoul',trace:this.trace,used:[...this.used]};}
 private observe(messages:any[]){for(const m of messages.slice(this.cursor)){
 const b=Uint8Array.from(m.raw.match(/../g)??[],(v:string)=>parseInt(v,16)),v=new DataView(b.buffer);
 if(m.opcode===40){this.revealedEffects.clear();this.eventTurn++;for(const [code,expiry] of this.suppressed)if(expiry<this.eventTurn)this.suppressed.delete(code);this.enemyTaxes.clear();this.drawsGiven=0;this.establishedUnderTax=false;this.ownTax=false;this.drawLocked=false;
 this.wyrmOnly=this.onlyNumeronAttacks=false;this.impermCols.clear();this.attacked.clear();this.awaitingAttackTarget=false;this.attacker=undefined;this.negated.clear();this.used.clear();this.attempts.clear();this.normal=false;this.active=undefined;}
 if(m.opcode===2&&b.length>=7&&b[1]===10)this.revealedEffects.add(v.getUint32(3,true));
 if(m.opcode===2&&b.length>=7&&b[1]===3)this.hint=v.getUint32(3,true);
 if(m.opcode===2&&b.length>=7&&b[1]===11){const rc=this.resolving===undefined?undefined:this.chains.get(this.resolving);if(rc&&rc.code===S.imperm&&!this.negated.has(this.resolving!)){const mask=v.getUint32(3,true);for(let seq=0;seq<5;seq++){if(mask&(1<<(8+seq)))this.impermCols.add(seq);if(mask&(1<<(24+seq)))this.impermCols.add(4-seq);}}}
 if(m.opcode===93&&b.length>=9)this.equipMap.set(`${b[1]}:${b[2]}:${b[3]}`,`${b[5]}:${b[6]}:${b[7]}`);
 if(m.opcode===95&&b.length>=5)this.equipMap.delete(`${b[1]}:${b[2]}:${b[3]}`);
 if(m.opcode===50&&b.length>=13){const oldSlot=`${b[5]}:${b[6]}:${b[7]}`;this.equipMap.delete(oldSlot);if(b[10]!==4)for(const [ek,tk] of this.equipMap)if(tk===oldSlot)this.equipMap.delete(ek);}
 if(m.opcode===50&&b.length>=13&&(v.getUint32(1,true)&0x7fffffff)===S.baronne&&b[5]===0&&b[6]===4&&(b[9]!==0||b[10]!==4))this.baronneSpent=false;
 if(m.opcode===50&&b.length>=13&&b[10]===32){const c=this.resolving===undefined?undefined:this.chains.get(this.resolving);if(c&&[S.called,S.cross].includes(c.code)&&!this.negated.has(this.resolving!))this.suppressed.set(v.getUint32(1,true)&0x7fffffff,this.eventTurn+(c.code===S.called?1:0));}
 if(m.opcode===60&&b[5]===0)this.normal=true;
 if(m.opcode===62&&b.length>=9&&b[5]===0&&this.enemyTaxes.has(S.maxx)&&
   [S.baronne,S.chixiao,S.cheng,S.qixing,S.berserker,S.dragite].includes(v.getUint32(1,true)&0x7fffffff))
   this.establishedUnderTax=true;
 if(m.opcode===90&&b.length>=3&&b[1]===1&&this.enemyTaxes.size)this.drawsGiven+=b[2];
 if(m.opcode===114){this.attacker=undefined;this.awaitingAttackTarget=false;}
 if(m.opcode===70&&b.length>=17){const c={code:v.getUint32(1,true)&0x7fffffff,location:b[6],description:v.getUint32(12,true),owner:b[9],sequence:b[7],key:`${this.eventTurn}:${m.index??this.cursor}:${b[16]}`,label:'发动',counterTarget:b[9]===0&&this.counterIntent?.card===(v.getUint32(1,true)&0x7fffffff)?this.counterIntent.target:undefined};if(c.counterTarget)this.counterIntent=undefined;this.chains.set(b[16],c);if(c.owner===0&&c.code===S.baronne&&c.description===S.baronne*16+1)this.baronneSpent=true;if(c.owner===0)this.used.add(`${c.code}:${c.location}:${c.description}`);}
 if(m.opcode===83&&b.length>=2){const c=[...this.chains.values()].at(-1);if(c&&this.resolving===undefined){c.targets??=[];for(let at=2;at+3<b.length;at+=4)c.targets.push({controller:b[at],location:b[at+1],sequence:b[at+2]});}}
 if(m.opcode===72){this.resolving=b[1];this.selected=0;}
 if(m.opcode===31&&b.length>=4&&b[1]===0&&this.chains.get(this.resolving??0)?.code===25311006)
   for(let i=4;i+6<b.length;i+=7)if(b[i+4]===1&&b[i+5]===2)this.talentsHand.set(b[i+6],v.getUint32(i,true)&0x7fffffff);
 if([75,76].includes(m.opcode))this.negated.add(b[1]);
 if(m.opcode===73){
  const c=this.chains.get(b[1]);
  if(c&&!this.negated.has(b[1])){
    if(isDrawTax(c.code)){if(c.owner===1)this.enemyTaxes.add(c.code);else this.ownTax=true;}
    if(c.code===DRAW_HAND_TRAPS.droll)this.drawLocked=true;
    if(c.owner===0&&c.code===S.ashuna&&c.location===16)this.wyrmOnly=true;
    if(c.owner===0&&c.code===28400508&&c.location===4)this.onlyNumeronAttacks=true;
  }
  if(c)c.resolved=true;
  this.resolving=undefined;
 }
 if(m.opcode===74){this.talentsHand.clear();this.counterIntent=undefined;this.chains.clear();this.negated.clear();this.resolving=undefined;this.active=undefined;this.selected=0;}
 }this.cursor=messages.length;}
 answer(state:any,messages:any[]):{answer:any;reason:string}|undefined{
    state=artworkView(state);messages=artworkMessages(messages);
 this.observe(messages);const original=state.prompt;if(!original||original.player!==0||original.retry)return;
    const cardDecision = this.cardPolicy.answer(state, messages);
    if (cardDecision) return cardDecision;
 const p=[11,16].includes(original.opcode)?{...original,choices:(original.choices??[]).map((o:any)=>
   ['发动','连锁发动'].includes(o.label)?{...o,card:swordsoulEffectCard(o,state.cards)}:o)}:original;
 const equippedTargets=new Set(this.equipMap.values());
 const cards=state.cards.map((c:Card)=>equippedTargets.has(battleSlot(c))&&!c.equipped?{...c,equipped:true}:c),own=cards.filter((c:Card)=>c.controller===0),hand=own.filter((c:Card)=>c.location===2),field=own.filter((c:Card)=>c.location===4),grave=own.filter((c:Card)=>c.location===16),enemy=cards.filter((c:Card)=>c.controller===1&&[4,8].includes(c.location));
 const has=(code:number,zone=2)=>own.some((c:Card)=>c.code===code&&c.location===zone),count=(code:number)=>hand.filter((c:Card)=>c.code===code).length;
 const wyrm=(c:Card)=>c.race===8388608||[...tenyi,S.moye,S.taia,S.long,S.chixiao,S.cheng,S.qixing,S.monk,S.baxia,S.yazi,S.berserker,S.shaman,20001444,56495148,93490857,14821891].includes(c.code);
 const fuel=(c:Card)=>wyrm(c)||soul.includes(c.code);
 const used=(code:number,loc?:number)=>[...this.used].some(k=>k.startsWith(`${code}:`)&&(loc===undefined||k.startsWith(`${code}:${loc}:`)));
 const live=(c:Card)=>!(c.status&1);const body=field.some((c:Card)=>c.code===S.monk||c.type&0x4000);
 const taxed = (loc:number) => !this.drawLocked && (this.enemyTaxes.has(S.maxx) ||
   [1,64].includes(loc)&&this.enemyTaxes.has(DRAW_HAND_TRAPS.fuwalos)||
   loc===2&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)||
   [16,32].includes(loc)&&this.enemyTaxes.has(DRAW_HAND_TRAPS.nyalus));
 const drawPressure=this.enemyTaxes.size>0&&!this.drawLocked;
 const established=field.some((c:Card)=>live(c)&&(
   c.code===S.baronne&&!this.baronneSpent||c.code===S.chixiao&&[...hand,...grave].some(fuel)||
   [S.berserker,S.qixing].includes(c.code)||c.code===S.cheng&&grave.length>0||
   c.code===S.dragite&&grave.some((x:Card)=>x.attribute===2||x.code===S.moye))) ||
   (has(S.blackout,2)||has(S.blackout,8))&&field.some(wyrm);
 const latest=[...this.chains.values()].findLast(c=>!c.resolved),react=latest?.owner===1;
 const asPublic=(c:any):PublicEffect=>({card:c.code,effect:c.description>=c.code*16&&c.description<c.code*16+16?c.description-c.code*16:0,description:c.description,location:c.location,owner:c.owner,key:c.key,sequence:c.sequence,counterTarget:c.counterTarget,targets:c.targets,disabled:this.negated.has(Number(c.key.split(':').at(-1)))});
 const effectThreat=(effect:any)=>effect?assessPublicEffect(asPublic(effect),{cards,lp:state.lp}).priority:0;
 const threat=react?effectThreat(latest):0;
 const frame:UtilityFrame={...state,used:this.used,chains:[...this.chains.values()].map(c=>({...asPublic(c),resolved:c.resolved}))};
 const targetState=enemy.filter((c:Card)=>c.location===4);
 const battleDamage=(a:Card,b:Card)=>{
   if(b.code===47172959&&live(b))return -1;
   if(publicBattleAttackValue(a,b,{cards})<=0)return -1;
   if(!((b.position??0)&1))return 0;
   return Math.max(0,((a.attack??0)-(b.attack??0))*(a.code===42632209&&a.sequence>=5?2:1));
 };
 const attackers:Card[]=field.filter((c:Card)=>((c.position??0)&1)&&c.attack>0&&
   (!this.onlyNumeronAttacks||c.code===57314798)&&!this.attacked.has(battleSlot(c)));
 const direct=(c:Card)=>!targetState.length||c.direct===true;
 const battleMemo=new Map<string,boolean>();
 const lethal=(remaining:Card[],foes:Card[],lp:number):boolean=>{
   if(lp<=0)return true;
   const ceiling=remaining.reduce((n,a)=>n+Math.max(a.attack??0,...foes.map(b=>battleDamage(a,b))),0);
   if(ceiling<lp)return false;
   if(!foes.length)return true;
   const key=`${remaining.map(battleSlot).join(',')}/${foes.map(battleSlot).join(',')}/${lp}`;
   const cached=battleMemo.get(key);
   if(cached!==undefined)return cached;
   const reachable=remaining.some((a,i)=>foes.some((b,j)=>{
     if(!b.code)return false;
     const damage=battleDamage(a,b);
     return damage>=0&&(damage>=lp||lethal(remaining.filter((_,k)=>k!==i),foes.filter((_,k)=>k!==j),lp-damage));
   }));
   battleMemo.set(key,reachable);
   return reachable;
 };
 const lethalNow=state.turnPlayer===0&&state.turn>1&&lethal(attackers,targetState,state.lp[1]);
 if(drawPressure&&established)this.establishedUnderTax=true;
 const safeCost=(loc:number)=>!taxed(loc)||!this.establishedUnderTax&&this.drawsGiven<2;
 const summonCosts=(c:Card):number[]=>{
   const n=c.description-c.code*16;
   if([S.moye,S.taia].includes(c.code)&&c.location===4&&n===0)return [0];
   if(c.code===S.long&&c.location===2)return [2];
   if(c.code===S.ecclesia&&c.location===4)return [1,2];
   if(tenyi.includes(c.code)&&c.location===2)return [2];
   if(c.code===S.ashuna&&c.location===16||c.code===S.yazi&&c.location===16)return [1];
   if([S.summit,S.shaman,reborn].includes(c.code)||c.code===S.baxia&&n===1||c.code===S.baronne&&n===2)return [16];
   if(c.code===1845204||c.code===28400508)return [64];
   if(c.code===S.blackout&&c.location===32)return [0];
   return [];
 };
 const canUseEffect=(c:Card)=>{const costs=summonCosts(c);return state.turnPlayer!==0||!costs.length||(!this.onlyNumeronAttacks&&costs.some(loc=>safeCost(loc)));};
 const knownLevel=(c:Card)=>hand.find((h:Card)=>h.code===c.code&&h.sequence===c.sequence)?.level||
   c.level||handLevels.get(c.code)||0;
 const pairsTo=(level:number,board:Card[]=field)=>board.some(t=>(t.type&0x1000)&&
   board.some(n=>n!==t&&!(n.type&0x1000)&&t.level+n.level===level));
 const nonWyrmPayoff=(level:number)=>[...nonWyrmSynchros].some(([id,lv])=>lv===level&&has(id,64)&&
   (id!==S.pep||state.lp[0]<=state.lp[1])&&(id!==S.dragite||grave.some((c:Card)=>c.attribute===2||c.code===S.moye)));
 const wantsLongyuan=has(S.baronne,64)&&!has(S.baronne,4)&&!used(S.long,2)&&
   (has(S.long)&&hand.filter(fuel).length>=2||has(S.long,1)&&pairsTo(8)&&has(S.chixiao,64)&&hand.some(fuel));
 const preserveNonWyrmLine=!this.wyrmOnly&&safeCost(64)&&
   ([...nonWyrmSynchros.values()].some(lv=>nonWyrmPayoff(lv)&&pairsTo(lv))||wantsLongyuan);

 const emit=(answer:any,reason:string)=>{this.trace.push({turn:state.turn,phase:state.phase,opcode:p.opcode,active:this.active?.code,context:this.resolving?this.chains.get(this.resolving)?.code:undefined,answer,reason});return {answer,reason};};
 const choose=(o:any,reason:string,target?:number,targetSequence?:number)=>{this.awaitingAttackTarget=false;this.searchToBanish=false;this.negateSequence=targetSequence;this.active={code:o.card.code,location:o.card.location,description:o.card.description,label:o.label};this.selected=0;this.variantSelected=undefined;this.attempts.add(`${state.turn}:${o.label}:${o.card.code}:${o.card.location}:${o.card.description}`);this.negateTarget=target??(o.card.code===S.imperm?[...enemy].filter((x:Card)=>publicNegationTargetValue(x,{cards})>0).sort((a:Card,b:Card)=>publicNegationTargetValue(b,{cards})-publicNegationTargetValue(a,{cards}))[0]?.code??0:0);return emit({value:o.value},reason);};
 const costValue=(c:Card)=>{
 if(c.location===16&&has(S.dragite,4)&&(c.attribute===2||c.code===S.moye)&&grave.filter((x:Card)=>x.attribute===2||x.code===S.moye).length===1)return -60;
 if(c.location===16)return c.code===S.blackout?80:c.code===S.emergence?70:c.code===S.summit?65:c.code===S.ashuna&&!used(S.ashuna,16)?-30:c.code===S.moye?35:20;
 return c.code===S.long?-30:count(c.code)>1?70:tenyi.includes(c.code)?60:c.code===S.blackout?(field.some((x:Card)=>[S.chixiao,S.cheng,S.monk].includes(x.code))?-50:50):c.code===S.summit?(has(S.taia)&&!used(S.taia,4)?-10:40):c.code===S.taia?25:c.code===S.emergence?10:c.code===S.long?-30:c.code===S.moye?-40:0;};
 const targetValue=(c:Card)=>{
 const source=this.resolving?this.chains.get(this.resolving)?.code:this.active?.code;
 const mode=[S.baronne,S.blackout,S.yazi].includes(source??0)?'destroy':[S.baxia,S.vishuda].includes(source??0)?'return':'banish';
 return (c.controller===1?1000:0)+(this.negateTarget>0&&c.code===this.negateTarget&&(this.negateSequence===undefined||c.sequence===this.negateSequence)?500:0)+(c.controller===1?(c.location===16?publicGraveRemovalValue(c):publicFieldRemovalValue(c,undefined,{mode,cards,revealedEffects:this.revealedEffects,chains:[...this.chains.values()].map(asPublic)}))*2:0)+(c.attack??0)/100;
 };
 const blackoutTokenLine=()=>has(S.long,4)&&!field.some((c:Card)=>c.type&0x1000)&&has(S.blackout,1)&&!used(S.blackout,32);
 const summitExtension=()=>!has(S.summit)&&!used(S.taia,4)&&(has(S.blackout)||has(S.blackout,8))&&
   (has(S.long)&&!used(S.long,2)&&has(S.taia)||has(S.taia,16)&&grave.some((c:Card)=>c.code!==S.taia&&fuel(c)));
 const search=(source:number)=>drawPressure&&has(S.chixiao,4)&&!has(S.blackout)&&!has(S.blackout,8)?S.blackout:source===S.chixiao&&blackoutTokenLine()?S.blackout:source===S.chixiao&&summitExtension()?S.summit:!this.normal&&!has(S.moye)&&!used(S.moye,4)&&hand.some(fuel)?S.moye:!has(S.long)&&!used(S.long,2)&&hand.some(fuel)?S.long:!this.normal&&!has(S.taia)&&!used(S.taia,4)&&(grave.some(fuel)||source===S.emergence)?S.taia:!has(S.blackout)&&!has(S.blackout,8)?S.blackout:S.moye;
 const recoveryValue=(c:Card)=>this.suppressed.has(c.code)?0:
 c.code===S.chixiao&&!used(S.chixiao,4)&&[...grave,...hand].some((x:Card)=>x!==c&&x.code!==S.chixiao&&fuel(x))?300:
 state.turnPlayer===0&&c.code===S.taia&&!used(S.taia,4)&&grave.some((x:Card)=>x!==c&&x.code!==S.taia&&fuel(x))?250:
 state.turnPlayer===0&&c.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)?240:0;
 const aimKey=this.resolving?this.chains.get(this.resolving)?.counterTarget:this.counterIntent?.target;
 const aim=[...this.chains.values()].find(c=>c.key===aimKey);
 const blackoutVictims=enemy.filter((x:Card)=>publicFieldRemovalValue(x,undefined,
   {mode:'destroy',cards,chains:frame.chains})>0);
 const spareChengGrave=grave.some((c:Card)=>costValue(c)>=0);
 const chengCanReplace=(c:Card)=>c.code===S.cheng&&live(c)&&spareChengGrave;
 const chengProfits=expectedBanishPayoff();
 function expectedBanishPayoff(){
   return !used(S.cheng,4)&&enemy.length>2&&cards.some((c:Card)=>c.controller===1&&c.location===16&&
     publicGraveRemovalValue(c,{cards,chains:frame.chains})>0);
 }
 const blackoutCost=(c:Card)=>chengCanReplace(c)&&chengProfits?550:c.code===S.monk?420:
   chengCanReplace(c)?395:c.code===S.cheng?-500:live(c)&&
   [S.chixiao,S.baronne,S.qixing,S.pep,S.berserker,S.dragite].includes(c.code)?-400:
   c.type&0x4000?300:!live(c)?270:100-(c.attack??0)/100;
 const variant:VariantContext={cards,hand,field,grave,enemy,turnPlayer:state.turnPlayer,phase:state.phase,lp:state.lp,drawLocked:this.drawLocked,normal:this.normal,hint:this.hint,latest:latest?asPublic(latest):undefined,chains:[...this.chains.values()].map(asPublic),negateTarget:aim?{card:aim.code,sequence:aim.sequence}:undefined,safeCost,has,used,fuel,cost:costValue};
 const recycleBaronne=()=>this.baronneSpent&&grave.some((c:Card)=>recoveryValue(c)>0);
 const effectScore=(c:Card)=>{
 if(this.suppressed.has(c.code)||!canUseEffect(c))return -1;
 if(c.location===8&&c.code!==S.imperm&&this.impermCols.has(c.sequence??-1))return -1;
 const code=c.code,loc=c.location,desc=c.description,eff=desc>=code*16&&desc<code*16+16?desc-code*16:undefined;
 if(!live(c)&&loc===4)return -1;
 const variantScore=variantEffect(c,variant);if(variantScore!==undefined)return variantScore;
 if(code===S.moye)return 95;
 if(code===S.taia)return 94;
 if(code===S.long)return loc===16?99:field.length<=3&&hand.filter(fuel).length>=2?(!this.normal&&(has(S.moye)||has(S.taia)&&grave.some(fuel))&&hand.filter(fuel).length<4?65:100):-1;
 if(code===S.ecclesia)return state.turnPlayer===0?96:-1;
 if(code===S.chixiao)return eff===0?100:-1;
 if(code===S.baronne)return eff===2?recycleBaronne()?105:-1:eff===0&&enemy.some((x:Card)=>publicFieldRemovalValue(x,undefined,{mode:'destroy',cards,targeted:true})>0)?95:-1;
 if(code===S.cheng)return 99;
 if(code===S.qixing)return 99;
 if(code===S.berserker)return react?85:-1;
 if(code===S.dragite)return -1;
 if(code===S.emergence)return loc===32?-1:!used(S.emergence,2)?(!this.normal&&(has(S.ecclesia)||has(S.moye)&&hand.filter(fuel).length>=4&&!has(S.long))?140:85):-1;
 if(code===S.summit)return loc===32?-1:!field.some((x:Card)=>[S.moye,S.taia].includes(x.code))?80:-1;
 if(code===reborn)return grave.some((x:Card)=>recoveryValue(x)>0)?83:-1;
 if(code===S.desires){const ready=has(S.emergence)||has(S.moye)&&hand.filter(fuel).length>=2||has(S.taia)&&grave.some(fuel)||has(S.ecclesia)&&(hand.some(fuel)||grave.some(fuel));return own.filter((x:Card)=>x.location===1).length>15?(!this.normal&&!field.length&&!ready?115:30):-1;}
 if(tenyi.includes(code)&&loc===2&&eff===0){
 // Preserve Mo Ye's last reveal unless the live Tenyi route can first make Chixiao.
 const bridge=body&&has(S.ashuna,16)&&!used(S.ashuna,16)&&!this.suppressed.has(S.ashuna)&&has(S.chixiao,64)&&!used(S.chixiao)&&
   (code===S.vishuda&&has(S.adhara,1)||code===S.adhara&&has(S.vishuda,1));
 const tokenBridge=[S.ashuna,S.vishuda].includes(code)&&has(S.pep,64)&&state.lp[0]<=state.lp[1]&&!used(S.ashuna,16)&&field.some((x:Card)=>x.level===4&&(x.type&0x1000));
 if(!this.normal&&has(S.moye)&&hand.filter(fuel).length<=2&&!bridge&&!tokenBridge)return -1;
 const openingBridge=code===S.ashuna?has(S.adhara)||has(S.vishuda):has(S.ashuna)||has(S.ashuna,16)&&!used(S.ashuna,16);
 const useful=bridge||tokenBridge||openingBridge||code===S.vishuda&&enemy.length>0;
 const punisherRoute=state.lp[0]<state.lp[1]&&has(S.pep,64)&&has(S.long)&&!used(S.ashuna,16)&&hand.filter((x:Card)=>[S.ashuna,S.vishuda].includes(x.code)).length>=2&&enemy.some((x:Card)=>x.location===4&&publicFieldRemovalValue(x)>=90);
 return drawPressure||!useful||punisherRoute?80:code===S.ashuna?116:code===S.vishuda?114:113;
 }
 if(tenyi.includes(code)&&loc===16){
 if(code===S.vishuda)return enemy.some((x:Card)=>publicFieldRemovalValue(x,undefined,{mode:'return',cards,targeted:true})>0)?108:-1;
 if(code===S.adhara)return 80;
 const bridge=body&&has(S.chixiao,64)&&!used(S.chixiao)&&(field.some((x:Card)=>x.level===7&&!(x.type&0x1000))&&has(S.adhara,1)||has(S.adhara,4)&&has(S.vishuda,1));
 if(preserveNonWyrmLine)return -1;
 return body?(bridge&&!drawPressure?117:!this.normal&&(has(S.moye)&&hand.filter(fuel).length>=2||has(S.taia)&&grave.some(fuel)||has(S.ecclesia))?60:100):-1;
 }
 if(code===S.baxia)return eff===0?enemy.length?99:-1:eff===1&&grave.some((x:Card)=>!this.suppressed.has(x.code)&&(x.code===S.taia&&!used(S.taia,4)&&grave.some((y:Card)=>y!==x&&fuel(y))||x.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)))?70:-1;
 if(code===S.shaman)return loc===4&&hand.length&&grave.some(wyrm)?45:-1;
 // Native battle-start confirmation may use description 0 rather than the card string ID.
 if(code===S.pep)return (p.opcode===12&&state.phase===8)||eff===1?100:eff===0&&state.lp[0]>1000&&enemy.length&&field.some((x:Card)=>x.code!==S.pep)?100:-1;
 if(code===S.yazi)return loc===16?99:enemy.length?85:-1;
 if(code===S.blackout){
 if(loc===32)return 70;
 // A response window after Longyuan resolves is still before the synchro.
 // Do not proactively destroy the live tuner to trade for two unknown backrows.
 const pendingSynchro=field.some((x:Card)=>(x.type&0x4000)&&(x.type&0x1000))&&field.some((x:Card)=>[S.moye,S.taia,S.long].includes(x.code))||[...this.chains.values()].some(c=>c.owner===0&&[S.moye,S.taia,S.long].includes(c.code)&&[2,4].includes(c.location));
 if(state.turnPlayer===0&&!react&&pendingSynchro)return -1;
 // Two legal targets need not be two resources: a resolving normal spell
 // already leaves the field and destroying it does not negate its effect.
 if(blackoutVictims.length<2||!field.some((x:Card)=>wyrm(x)&&blackoutCost(x)>0)&&
   blackoutVictims.filter((x:Card)=>x.location===4&&publicFieldRemovalValue(x,undefined,{mode:'destroy',cards})>=100).length<2)return -1;
 return enemy.length>=2&&(state.turnPlayer===0||react&&threat>=70)&&(field.some((x:Card)=>x.type&0x4000||[S.monk,S.cheng].includes(x.code))||enemy.filter((x:Card)=>(x.attack??0)>=1000||x.location===8).length>=2)?108:-1;
 }
 if(code===S.maxx)return this.drawLocked||this.ownTax||
   frame.chains.some(e=>e.owner===0&&!e.disabled&&isDrawTax(e.card))?-1:
   (standardHandTrapScore(c,frame,{stopDraw:()=>false,protectBoard:established,preserveLightRoute:false,priorityFieldTargets:new Set([S.chixiao,S.baronne])})??-1);
 if(code===DRAW_HAND_TRAPS.nyalus&&state.phase>=256&&
   !frame.chains.some(e=>e.owner===1&&!e.disabled&&!e.resolved&&(publicEffectRevivesFromGrave(e)||e.location===32&&publicEffectSpecialSummons(e))))return -1;
 if(isDrawTax(code)&&(this.ownTax||frame.chains.some(e=>e.owner===0&&!e.disabled&&isDrawTax(e.card))))return -1;
 const drawScore=drawHandTrapScore(c,frame,{drawLocked:this.drawLocked,ownDrawTaxActive:this.ownTax,
   opponentDrawTaxActive:drawPressure,canContinueWithoutSearch:established});
 if(drawScore!==undefined)return drawScore;
 if(code===S.ash)return -1;
 if([S.veiler,S.imperm].includes(code))return !react&&state.turnPlayer===0&&enemy.some((x:Card)=>publicNegationTargetValue(x,{cards})>0)?110:-1;
 if(code===S.called)return -1;
 if(code===S.cross)return -1;
 if(code===S.nib)return state.turnPlayer===1&&enemy.filter((x:Card)=>x.location===4).length>=2&&field.length<2?90:-1;
 return -1;};
 // Instant Fusion's delayed destruction is a compulsory continuous operation,
 // not another spell activation. Do not create an activation/selection context.
 if(p.opcode===16&&p.forced&&state.phase===512){
 const cleanup=p.choices.find((o:any)=>o.card?.code===1845204&&o.card.forced&&o.card.flag===1);
 if(cleanup)return emit({value:cleanup.value},'mandatory Instant Fusion cleanup without a chain');
 }
 if(p.opcode===11&&lethalNow){
 const battle=p.choices?.find((o:any)=>o.label==='进入战斗阶段');
 if(battle)return emit({value:battle.value},'enter battle for a verified lethal line');
 }
 if([11,16].includes(p.opcode)&&react){
 const plannedSpecialSummons=state.turnPlayer===0?field.length>0||hand.some((c:Card)=>[...tenyi,S.ecclesia,S.emergence].includes(c.code))||
   (has(S.moye)||has(S.long))&&hand.filter(fuel).length>=2||has(S.taia)&&grave.some(fuel)||has(S.summit)&&grave.some(wyrm):undefined;
 const decision=swordsoulCounterDecision({...state,cards,prompt:p},[...this.chains.entries()].map(([index,c])=>({...asPublic(c),disabled:this.negated.has(index)})),this.suppressed,{plannedSpecialSummons,impermCols:this.impermCols});
 if(decision.action==='counter'){const offered=p.choices.find((o:any)=>o.value===decision.value);if(offered){this.counterIntent={card:offered.card.code,target:decision.target!};const chainLink=[...this.chains.values()].find(c=>c.key===decision.target);const rev=offered.card.code===S.called&&chainLink?calledRevivalTargetInstance(offered.card,{cards,chains:[asPublic(chainLink)]}):undefined;const tCode=rev?rev.code:decision.card;const tSeq=rev?rev.sequence:[S.chixiao,S.veiler,S.imperm].includes(offered.card.code)||offered.card.code===S.called&&chainLink?.location===16?chainLink?.sequence:undefined;return choose(offered,`shared ${decision.counter}: ${decision.reason}`,tCode,tSeq);}}
 }
 if([11,16].includes(p.opcode)){
 const starterAvailable=()=>p.choices.some((o:any)=>o.card&&((o.label==='通常召唤'&&[S.moye,S.taia,S.ecclesia].includes(o.card.code))||(o.label==='发动'&&o.card.code===S.emergence)));
 const options=(p.choices??[]).filter((o:any)=>o.card).map((o:any)=>{
 const c={...cards.find((x:Card)=>x.code===o.card.code&&battleSlot(x)===battleSlot(o.card)),...o.card},k=`${state.turn}:${o.label}:${c.code}:${c.location}:${c.description}`;let score=-1;
 if(['发动','连锁发动'].includes(o.label))score=effectScore(c);
 if(o.label==='改变表示形式'&&c.code===90590303&&state.phase===256&&field.some((b:Card)=>b.code===c.code&&(b.position&1)))score=90;
 if(o.label==='通常召唤')score=c.code===S.moye&&!used(S.moye,4)&&hand.some((x:Card)=>x!==hand.find((h:Card)=>h.code===S.moye)&&fuel(x))?90:c.code===S.taia&&!used(S.taia,4)&&grave.some(fuel)?85:c.code===S.ecclesia&&(!used(S.ecclesia,4)||!field.some((x:Card)=>x.type&0x1000)&&field.some((x:Card)=>x.code===S.long||x.level===4&&!(x.type&0x1000)))?88:tenyi.includes(c.code)&&!field.length?20:-1;
 if(o.label==='通常召唤'&&score<0&&wyrm(c)&&(has(S.blackout)||has(S.blackout,8))&&!field.some(wyrm))score=10;
 const normalTuner=o.label==='通常召唤'&&safeCost(64)&&
   [S.ash,S.veiler,S.adhara].includes(c.code)&&!this.normal&&
   field.some((x:Card)=>{
     if(x.type&0x1000)return false;
     const level=x.level+(c.code===S.ash?3:1);
     const chixiao=level===8&&wyrm(x)&&has(S.chixiao,64)&&!has(S.chixiao,4)&&!used(S.chixiao);
     return chixiao||[7,8].includes(x.level)&&!this.wyrmOnly&&!used(S.ashuna,16)&&nonWyrmPayoff(level);
   });
 if(normalTuner&&(!starterAvailable()||!field.some((x:Card)=>live(x)&&x.type&0x1000)))
   score=starterAvailable()?55:119;
 if(o.label==='通常召唤'&&[S.adhara,S.moye,S.taia,S.ecclesia].includes(c.code)&&state.phase===4&&
   state.lp[0]>1000&&state.lp[0]>state.lp[1]&&state.lp[0]-1000<=state.lp[1]&&
   field.some((x:Card)=>x.code===S.pep&&live(x))&&
   p.choices.some((x:any)=>x.label==='发动'&&x.card?.code===S.pep&&x.card.description===S.pep*16))score=99;
 if(o.label==='特殊召唤'){
 const variantScore=variantSummon(c,variant);if(variantScore!==undefined)score=variantScore;
 if(c.code===S.ecclesia){
 const clearFirst=publicMonsterEffectTax(cards,this.revealedEffects)>0&&!used(S.vishuda,16)&&
   (has(S.vishuda)||has(S.vishuda,4)||has(S.vishuda,16)&&body)&&
   enemy.filter((x:Card)=>x.location===4).length>field.length+(has(S.vishuda)?1:0);
 score=clearFirst?90:130;
 }
 if(c.code===S.monk)score=!body&&field.some((x:Card)=>tenyi.includes(x.code))?(p.choices.some((x:any)=>x.label==='特殊召唤'&&[S.chixiao,S.baronne,S.cheng,S.qixing,S.berserker,S.dragite,S.pep].includes(x.card?.code))?40:drawPressure?80:118):-1;
 if(c.code===S.chixiao)score=!used(S.chixiao)?has(S.long,4)&&field.some((x:Card)=>x.level===4&&!(x.type&0x1000))&&field.filter((x:Card)=>x.type&0x1000).length===1&&has(S.blackout,1)&&!used(S.blackout,32)?114:100:field.some((x:Card)=>x.type&0x4000)?40:-1;
 if(c.code===S.baronne)score=preserveNonWyrmLine?129:112;
 if(c.code===S.cheng)score=110;
 if(c.code===S.qixing)score=109;
 // Keep the Chixiao search/Longyuan line unless returning cards actually breaks a live terminal.
 if(c.code===S.baxia)score=enemy.some((x:Card)=>x.location===4&&live(x)&&publicFieldRemovalValue(x)>=90)?106:enemy.length?80:-1;
 if(c.code===S.yazi)score=enemy.length?99:-1;
 if(c.code===S.berserker)score=90;
 if(c.code===S.pep)score=state.lp[0]<=state.lp[1]?115:75;
 if(c.code===42632209)score=field.some((x:Card)=>x.level===8&&!live(x))?70:-1;
 if(c.code===S.shaman)score=!field.some((x:Card)=>(x.attack??0)>=2000)&&this.normal&&!field.some((x:Card)=>x.type&0x4000)&&field.filter((x:Card)=>wyrm(x)&&![S.chixiao,S.cheng,S.qixing,S.baxia,S.berserker].includes(x.code)).length>=2&&hand.length?25:-1;
 if(c.code===S.dragite)score=grave.some((x:Card)=>x.code===S.moye)?has(S.chixiao,4)?101:85:-1;
 }
 if(o.label==='通常召唤'&&[18108166,24557335].includes(c.code)&&!starterAvailable()&&(field.some((x:Card)=>x.type&0x1000)||has(77946022)||has(65124425)))score=35;
 if(o.label==='覆盖魔法／陷阱'&&[S.blackout,S.imperm,S.called,S.cross,83308376,24299458,8267140,51684157].includes(c.code))score=5;
 if(o.label==='通常召唤'&&(!this.drawLocked&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)&&
   (established||this.drawsGiven>=2)||knownLevel(c)>=5||GENERIC_HANDTRAPS.has(c.code)&&!normalTuner))score=-1;
 if(o.label==='特殊召唤'&&state.turnPlayer===0&&(this.onlyNumeronAttacks||!safeCost(c.location)||
   this.wyrmOnly&&c.location===64&&!wyrm(c)))score=-1;

 return {o,score};}).sort((a:any,b:any)=>b.score-a.score);
 if(options[0]?.score>=0)return choose(options[0].o,`swordsoul priority ${options[0].score}`);
 if(p.opcode===16&&!p.forced)return emit({value:-1},'reserve interaction / no reviewed response');
 if(p.opcode===11){
 const battle=p.choices.find((o:any)=>o.label==='进入战斗阶段');
 const end=p.choices.find((o:any)=>o.label==='结束回合');
 if(battle&&(!end||attackers.some(a=>direct(a)||targetState.some((b:Card)=>battleDamage(a,b)>=0))))
   return emit({value:battle.value},'advance to the available battle phase');
 if(end&&(drawPressure||field.some((b:Card)=>b.code===90590303&&(b.position&4))))
   return emit({value:end.value},'preserve the available interaction');
 return undefined;
 }
 }
 if(p.opcode===10){
 const score=(o:any)=>{
   const a=field.find((c:Card)=>battleSlot(c)===battleSlot(o.card)&&c.code===o.card.code)??o.card;
   if(this.onlyNumeronAttacks&&a.code!==57314798)return -1;
   const remaining=attackers.filter((c:Card)=>battleSlot(c)!==battleSlot(a));
   return Math.max(direct(a)||o.card.direct?a.attack??0:-1,...targetState.map((b:Card,j:number)=>{
     const damage=battleDamage(a,b);
     return damage<0?-1:damage+1+(lethal(remaining,targetState.filter((_:Card,k:number)=>j!==k),
       state.lp[1]-damage)?10000:0);
   }));
 };
 const attacks=p.choices.filter((o:any)=>o.label==='攻击'&&o.card)
   .map((o:any)=>({o,score:score(o)})).sort((a:any,b:any)=>b.score-a.score);
 const attack=attacks[0]?.score>0?attacks[0].o:publicRequiredAttack(p.choices,score);
 if(attack){this.awaitingAttackTarget=true;this.hint=0;this.attacker=attack.card;this.attacked.add(battleSlot(attack.card));return emit({value:attack.value},'choose battle damage or safe removal');}
 const exit=p.choices.find((o:any)=>o.label==='进入主要阶段 2'||o.label==='结束回合');
 if(exit)return emit({value:exit.value},'leave unsafe attacks for Main Phase 2');
 }
 if(p.opcode===12){
 const code=p.code||p.card?.code,desc=p.description??p.card?.description;
 const fieldEffect=[S.chixiao,S.baronne,S.dragite].includes(code)||
   [S.moye,S.taia].includes(code)&&desc===code*16;
 const c=swordsoulEffectCard(p,own,fieldEffect?4:undefined);
 if(!c||c.controller!==0)return;
 if(c.code===S.cheng&&c.description===96)return emit({value:Number(grave.length>0&&
   (spareChengGrave||this.chains.get(this.resolving??0)?.code!==S.blackout))},'preserve Chengying if a viable replacement exists');
 // The legacy standby prompt can name the card without its recycle string ID.
 if(c.code===S.baronne&&c.location===4&&state.phase===2&&(c.description===0||c.description===221))c.description=S.baronne*16+2;
 if(effectScore(c)>=0)return choose({card:c,label:'发动',value:1},'reviewed optional trigger');
 return emit({value:0},'decline optional effect');}
 const context=this.resolving?this.chains.get(this.resolving):this.active;
 // Automatic upkeep can ask for an overlay without opening an optional chain.
 if(p.opcode===15&&!context&&p.cards.length&&p.cards.every((c:Card)=>c.controller===0&&(c.location&128))){
 const pool=p.cards.map((c:Card,i:number)=>({c,i})).sort((a:any,b:any)=>costValue(b.c)-costValue(a.c));return emit({indices:pool.slice(0,p.min).map((x:any)=>x.i)},'own mandatory overlay maintenance');
 }
 if(p.opcode===13){
 const desc=p.description;
 if(desc===30||desc===31){
   const a=this.attacker&&field.find((c:Card)=>battleSlot(c)===battleSlot(this.attacker)&&c.code===this.attacker.code);
   if(!a||state.turnPlayer!==0||this.chains.size)return emit({value:0},'no current attack to continue');
   const best=Math.max(-1,...targetState.map((c:Card)=>battleDamage(a,c)));
   const proceed=desc===31?(a.attack??0)>=best:direct(a)||best>=0;
   if(desc===30)this.awaitingAttackTarget=proceed;
   return emit({value:Number(proceed)},'recheck legal battle damage');
 }
 if(desc===96&&(p.code===S.cheng||p.card?.code===S.cheng||context?.code===S.blackout&&has(S.cheng,4)))
   return emit({value:Number(spareChengGrave||context?.code!==S.blackout&&grave.length>0)},'preserve Chengying when a grave cost is available');
 return undefined;
 }
 if(p.opcode===14&&[51684157,25311006,62849088].includes(context?.code??0)){
 const code=context!.code,description=(o:any)=>Number(o.descriptionId??o.label);
 if(code===25311006){
   const offered=p.choices.map((o:any)=>({o,v:talentsModeValue(description(o)-code*16,variant)}))
     .filter((x:any)=>x.v>=0).sort((a:any,b:any)=>b.v-a.v);
   return offered.length?emit({value:offered[0].o.value},'compare all legal Triple Tactics modes'):undefined;
 }
 let want=code===62849088?code*16+4:1190;
 if(code===51684157){
   const c=this.variantSelected;
   const bridge=c&&field.some((b:Card)=>!!(b.type&0x1000)!==!!(c.type&0x1000)&&
     [8,10].includes((b.level??0)+(c.level??0)));
   if(bridge&&(this.normal||![S.moye,S.taia,S.long].includes(c.code)))want=1152;
 }
 const alternatives=code===62849088?[want,code*16+3]:[want,want===1190?1152:1190];
 const o=alternatives.map(id=>p.choices.find((x:any)=>description(x)===id)).find(Boolean);
 return o?emit({value:o.value},'reviewed variant effect mode'):undefined;
 }
 if(p.opcode===141&&context?.code===6728559){
 const value=(attr:number)=>cards.filter((c:Card)=>c.location===4&&(c.attribute&attr)).reduce((n:number,c:Card)=>n+(c.controller===1?publicFieldRemovalValue(c,undefined,{mode:'destroy',cards}):c.code===6728559?0:-80-(c.attack??0)/50),0);
 const o=[...p.choices].sort((a:any,b:any)=>value(b.value)-value(a.value)||Number(b.value===32)-Number(a.value===32))[0];return emit({indices:[p.choices.indexOf(o)]},'public attribute removal less own collateral');
 }
 if(p.opcode===14&&context?.code===S.chixiao){
 const mode=this.searchToBanish?1192:1190;
 const selected=p.choices.find((o:any)=>Number(o.descriptionId??o.label)===mode);
 return selected?emit({value:selected.value},mode===1192?'banish Blackout for the remaining Longyuan tuner':'add the searched Swordsoul card'):undefined;
 }
 if(p.opcode===15&&this.awaitingAttackTarget&&this.attacker&&this.hint===549&&isBattleAttackTargetPrompt(state.turnPlayer===0,
   state.phase>=8&&state.phase<=128,this.chains.size,p.min,p.max,p.cards??[])){
 const a=field.find((c:Card)=>battleSlot(c)===battleSlot(this.attacker)&&c.code===this.attacker.code)??this.attacker;
 const targets=p.cards.map((c:Card,i:number)=>{
   const d=battleDamage(a,cards.find((x:Card)=>battleSlot(x)===battleSlot(c))??c);
   return {i,d:d<0?d:d+10000*Number(lethal(attackers,targetState.filter((x:Card)=>battleSlot(x)!==battleSlot(c)),state.lp[1]-d))};
 }).sort((a:any,b:any)=>b.d-a.d);
 this.awaitingAttackTarget=false;
 return emit({indices:[targets[0].i]},'rank current battle targets by reachable damage');
 }
 if(p.opcode===142&&this.negateTarget)return emit({value:this.negateTarget},'crossout opposing public effect');
 if([15,26,23].includes(p.opcode)&&context){
 if(p.opcode===26&&p.finishable)return emit({cancel:true},'finish legal material group');
 const all=p.cards.map((c:Card,i:number)=>({c:{...cards.find((x:Card)=>x.code===c.code&&x.controller===c.controller&&x.location===c.location&&x.sequence===c.sequence),...c},i}));
 const code=context.code;
 if(code===25311006)for(const {c} of all)if(c.controller===1&&c.location===2&&!c.code)
   c.code=this.talentsHand.get(c.sequence)??0;
 let rank=(c:Card)=>-((c.attack??0)/100)+(c.type&0x4000?100:0);
 if(context.label==='特殊召唤')rank=(c:Card)=>c.type&0x4000?150:[S.moye,S.taia,S.long].includes(c.code)?100:tenyi.includes(c.code)?80:-100;
 else if([S.emergence,S.chixiao,S.ecclesia].includes(code)&&all.some((x:any)=>x.c.location===1)){
 if(code===S.ecclesia)rank=(c:Card)=>(!taxed(c.location)?300:0)+(c.code===S.taia&&!used(S.taia,4)&&grave.some(fuel)&&!this.normal&&has(S.moye)&&hand.filter(fuel).length>=2?230:c.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)?220:c.code===S.taia&&!used(S.taia,4)&&grave.some(fuel)?210:(c.attack??0)/100);
 else {const wanted=search(code);rank=(c:Card)=>c.code===wanted?250:c.code===S.moye&&!this.normal&&!used(S.moye,4)&&hand.some(fuel)?200:c.code===S.taia&&!this.normal&&!used(S.taia,4)&&(grave.some(fuel)||code===S.emergence)?190:c.code===S.long&&!has(S.long)&&!used(S.long,2)&&hand.some(fuel)?180:c.code===S.blackout&&!has(S.blackout)&&!has(S.blackout,8)?170:c.code===S.moye?80:c.code===S.taia?70:c.code===S.long?60:20;}
 }else if(code===S.baronne&&context.description===S.baronne*16+2)rank=recoveryValue;
 else if(code===reborn)rank=(c:Card)=>c.controller!==0?-1000:recoveryValue(c)+([S.moye,S.taia].includes(c.code)&&recoveryValue(c)>0?100:0);
 else if(code===S.shaman)rank=(c:Card)=>c.location===2?costValue(c):c.code===S.taia&&!used(S.taia,4)?160:c.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)?150:(c.attack??0)/100;
 else if(code===S.baxia&&context.description===S.baxia*16+1)rank=(c:Card)=>c.location===4?(c.code===S.monk?200:!live(c)?150:-(c.attack??0)/100):c.code===S.taia&&!used(S.taia,4)?180:c.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)?170:20;
 else if(code===S.pep)rank=(c:Card)=>c.controller===1?targetValue(c):c.code===S.pep?-10000:(c.type&0x4000)?500:c.code===S.monk?400:!live(c)?300:-(c.attack??0)/100;
 else if(code===S.moye)rank=costValue;
 else if(code===S.long)rank=costValue;
 else if(code===S.taia)rank=(c:Card)=>c.location===1?(c.code===S.ashuna?100:c.code===S.vishuda?90:20):costValue(c);
 else if(code===S.ashuna)rank=(c:Card)=>c.code===S.adhara&&(field.some((x:Card)=>[S.ashuna,S.vishuda].includes(x.code)))?150:c.code===S.vishuda?100:c.code===S.adhara?90:0;
 else if(code===S.summit||code===S.yazi&&context.location===16)rank=(c:Card)=>c.code===S.moye&&!used(S.moye,4)&&hand.some(fuel)?150:c.code===S.taia&&!used(S.taia,4)?140:c.code===S.chixiao?100:20;
 else if(code===S.cheng&&context.description===96)rank=costValue;
 else if(code===S.chixiao)rank=(c:Card)=>c.controller===1?targetValue(c):costValue(c)+(c.location===16&&costValue(c)>=0?100:0);
 else if(code===S.blackout)rank=(c:Card)=>c.controller===1?targetValue(c):blackoutCost(c);
 else if(code===S.yazi)rank=(c:Card)=>c.controller===1?targetValue(c):c.code===S.yazi?500:0;
 else if([S.called,S.imperm,S.veiler,S.baronne,S.baxia,S.cheng,S.berserker,S.vishuda,S.qixing].includes(code))rank=targetValue;
 else if(code===S.cross)rank=(c:Card)=>c.code===this.negateTarget?200:0;
 else if(code===S.adhara)rank=(c:Card)=>c.code===S.moye?100:c.code===S.long?90:10;
 if(context.label!=='特殊召唤'||code===6728559){const base=rank;rank=(c:Card)=>variantRank(code,c,variant,this.hint)??base(c);}
 all.sort((a:any,b:any)=>rank(b.c)-rank(a.c)||a.i-b.i);
 if(p.opcode===23){
 const mandatory=p.mandatory??[];
 const sumValues=(raw:number)=>{if((raw&0x80000000)!==0)return [raw&0x7fffffff];const a=raw&65535,b=raw>>>16;return b&&b!==a?[a,b]:[a];};
 const sumOptions=(arr:any[])=>arr.reduce((sums:number[],c:any)=>[...new Set(sums.flatMap(s=>sumValues(c.parameter??0).map(val=>s+val)))],[0]);
 if((p.mode||!p.min)&&mandatory.length>0&&sumOptions(mandatory).some(s=>p.mode?s>=p.target:s===p.target))return emit({indices:[]},'native synchro level sum');
 const maxCount=p.max===0?all.length:Math.min(p.max,all.length);
 for(let n=p.min;n<=maxCount;n++){let found:number[]|undefined;const walk=(start:number,chosen:any[])=>{if(found)return;if(chosen.length===n){if(sumOptions([...mandatory,...chosen.map(x=>x.c)]).some(s=>p.mode?s>=p.target:s===p.target))found=chosen.map(x=>x.i);return;}for(let i=start;i<all.length;i++)walk(i+1,[...chosen,all[i]]);};walk(0,[]);if(found)return emit({indices:found},'native synchro level sum');}
 return undefined;
 }
 const n=p.opcode===26?1:code===S.baxia?Math.min(p.max,all.filter((x:any)=>x.c.controller===1).length)||p.min:p.min;
 if(code===S.chixiao&&all[0]?.c.location===1)this.searchToBanish=all[0].c.code===S.blackout&&blackoutTokenLine();
 this.variantSelected=all[0]?.c;this.selected++;return emit({indices:all.slice(0,n).map((x:any)=>x.i)},`swordsoul selector ${code} hint ${this.hint}`);
 }
 if([18,24].includes(p.opcode)){const pool=p.places.map((c:any,i:number)=>({c,i}));pool.sort((a:any,b:any)=>{const aImp=a.c.location===8&&this.impermCols.has(a.c.sequence)?1:0,bImp=b.c.location===8&&this.impermCols.has(b.c.sequence)?1:0;return aImp-bImp||Number(b.c.sequence>=5)-Number(a.c.sequence>=5);});return emit({indices:pool.slice(0,Math.max(1,p.count)).map((x:any)=>x.i)},'legal placement');}
 if(p.opcode===19){const o=p.choices.find((x:any)=>x.value===([20001444,56495148,93490857,14821891,27204312,90590303].includes(p.code)?4:1))??p.choices[0];return emit({value:o.value},'face-up placement');}
 if([21,25].includes(p.opcode)){const ids=p.cards.map((c:Card,i:number)=>({c,i})).sort((a:any,b:any)=>Number(a.c.code===S.moye)-Number(b.c.code===S.moye)).map((x:any)=>x.i);return emit({indices:ids},'search before draw in chain');}
 if(p.opcode===20&&p.cards?.length){const ids=solveWeightedTribute(p.cards,p.min??1,p.max);if(ids)return emit({indices:ids},'select weighted tribute materials');if(p.cancelable)return emit({cancel:true},'cancel unpayable tribute');}
 if(p.opcode===23){const ids=solveSelectSum(p);if(ids)return emit({indices:ids},'native synchro level sum');}
 return undefined;
 }
}
