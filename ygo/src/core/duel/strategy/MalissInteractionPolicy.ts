import {MALISS as M,malissRecipe as R,type MalissStep,type MalissNode} from './MalissReferencePrograms.ts';
import {assessPublicEffect,choosePublicCounter,publicNegationTargetValue,publicMonsterTargetable,publicEffectThreatensFieldTarget,type PublicEffect} from './SharedPublicEffects.ts';
import {chooseTb11Cost,chooseTb11Target} from './MalissTrapPolicy.ts';
import {publicFieldRemovalValue,publicGraveRemovalValue} from './SharedOpponentEvaluation.ts';
import {malissBattleLethal} from './MalissMixedPolicy.ts';
export const LITTLE_KNIGHT=29301450;

export interface InteractionCard {code:number;controller:number;location:number;sequence?:number;position?:number;status?:number;attack?:number;type?:number;link?:number;race?:number;attribute?:number;linkMarker?:number;defense?:number;equippedTo?:{controller:number;location:number;sequence:number}}
export interface InteractionFrame {cards:InteractionCard[];used:ReadonlySet<string>;enemyUsed:ReadonlySet<string>;chains:PublicEffect[];turnPlayer:number;phase:number;turn:number;lp:number[];hint?:number;impermColumns?:ReadonlySet<number>;directAttackLocked?:boolean;drawLocked?:boolean;ownDrawTax?:boolean;earthLightWindLocked?:boolean;banishLocked?:boolean}
export interface InteractionPlan {step:MalissStep;reason:string;origin:string;enemy?:PublicEffect;holdAccord?:boolean}
const maliss=new Set<number>([M.dormouse,M.rabbit,M.cat,M.hare,M.ransom,M.binder,M.hearts,M.underground,M.mirror,M.mtp,M.gwc,M.tb]);
const pawns=new Set<number>([M.dormouse,M.rabbit,M.cat,M.hare]);
const key=(c:number,e=0)=>`${c}:${e}`;
const node=(purpose:string):MalissNode=>({op:'interaction',purpose});
export const isMaliss=(c:number)=>maliss.has(c);
export function pointsTo(link:InteractionCard,target:InteractionCard):boolean{
  if(link.location!==4||target.location!==4||link.sequence===undefined||target.sequence===undefined)return false;
  const xy=(c:InteractionCard)=>c.sequence!<5?[c.controller===0?c.sequence!:4-c.sequence!,c.controller===0?0:2]:[c.controller===0?(c.sequence===5?1:3):(c.sequence===5?3:1),1];
  const [x,y]=xy(link),[tx,ty]=xy(target),directions=[[1,-1,-1],[2,0,-1],[4,1,-1],[8,-1,0],[32,1,0],[64,-1,1],[128,0,1],[256,1,1]];
  return directions.some(([bit,dx,dy])=>((link.linkMarker??0)&bit)&&tx===x+dx*(link.controller===0?1:-1)&&ty===y+dy*(link.controller===0?1:-1));
}
export function interactionPlacement(card:number,place:InteractionCard,f:InteractionFrame):number{
  const actual=f.cards.find(c=>c.controller===0&&c.code===card),placed={...actual,...place,code:card};
  const accord=f.cards.find(c=>c.controller===0&&c.location===4&&c.code===M.accord);
  if(card===M.hearts)return f.cards.some(c=>pointsTo(placed,c))?80:0;
  if(card===M.firewall)return f.cards.some(c=>pointsTo(placed,c)&&pointsTo(c,placed))?80:0;
  return accord&&pointsTo(accord,placed)?60:0;
}
const face=(c:InteractionCard)=>!!((c.position??1)&5);
const own=(f:InteractionFrame)=>f.cards.filter(c=>c.controller===0);
const unused=(f:InteractionFrame,c:number,e=0)=>!f.used.has(key(c,e));
const sameSlot=(a:{controller:number;location:number;sequence?:number},b:InteractionCard)=>
  a.controller===b.controller&&a.location===b.location&&a.sequence===b.sequence;
const opposing=(f:InteractionFrame)=>[...f.chains].reverse().find(c=>c.owner===1&&!c.disabled&&!c.resolved);
export const canLittleKnightBanish=(c:InteractionCard,f:InteractionFrame)=>!f.banishLocked&&c.controller===1&&(
  [4,8].includes(c.location)&&publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'banish',targeted:true})>0||
  c.location===16&&publicGraveRemovalValue(c,{...f,mode:'banish',targeted:true})>0);

function littleKnightTemporaryTarget(c:InteractionCard,f:InteractionFrame){
  if(c.location!==4||!face(c)||!publicMonsterTargetable(c,f))return -1000;
  const enemy=opposing(f);
  if(c.controller===1)return publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'banish',targeted:true})+
    (enemy?.card===c.code&&enemy.location===4&&enemy.sequence===c.sequence&&assessPublicEffect(enemy,f).removalStops?100:0);
  if(enemy?.targets?.some(t=>sameSlot(t,c))&&publicEffectThreatensFieldTarget(enemy))return 200;
  if(c.code===LITTLE_KNIGHT)return 95;
  if([M.accord,M.hearts,M.firewall].includes(c.code as never))return -100;
  const pointedByLink=own(f).some(link=>link.location===4&&!sameSlot(link,c)&&[M.accord,M.hearts,M.binder,M.ransom,M.firewall].includes(link.code as never)&&pointsTo(link,c));
  if(pawns.has(c.code))return pointedByLink?20:c.code!==M.hare&&unused(f,c.code,2)&&f.lp[0]>300?75:35;
  return pointedByLink?10:30;
}

function firewallValue(c:InteractionCard,f:InteractionFrame,body?:InteractionCard){
  if(![4,16].includes(c.location)||!((c.type??0)&1)&&!c.link&&!pawns.has(c.code))return -1000;
  if(c.controller===1)return c.location===16?publicGraveRemovalValue(c,{...f,mode:'return',targeted:true}):
    publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'return',targeted:true})+
    ((c.attack??0)>=3000?25:0)+(opposing(f)?.sequence===c.sequence&&opposing(f)?.card===c.code&&
      assessPublicEffect(opposing(f)!,f).removalStops?40:0);
  if(c.location===4){
    if(!body||sameSlot(body,c)||pointsTo(body,c)&&pointsTo(c,body))return -1000;
    return opposing(f)?.targets?.some(t=>sameSlot(t,c))&&pawns.has(c.code)?90:-1000;
  }
  if(!pawns.has(c.code))return -50;
  return unused(f,c.code)?62:43;
}
export function fieldRemovalValue(c:InteractionCard,f:InteractionFrame):number{
  return publicFieldRemovalValue(c,f.enemyUsed);
}
export function bestFieldRemoval(f:InteractionFrame){return f.cards.filter(c=>fieldRemovalValue(c,f)>=0).sort((a,b)=>fieldRemovalValue(b,f)-fieldRemovalValue(a,f))[0];}
function graveValue(c:InteractionCard,f:InteractionFrame){
  if(c.controller===0){
    if(c.code===M.hearts&&!own(f).some(x=>x.location===4&&x.code===M.hearts)&&unused(f,M.hearts,1)&&f.lp[0]>900)return 110;
    const heartsReady=own(f).some(x=>x.code===M.hearts&&(x.location===4||x.location===16&&unused(f,M.hearts,1)&&f.lp[0]>900));
    const returnFunded=own(f).some(x=>x.location===32&&x.code!==M.hearts&&face(x)&&isMaliss(x.code));
    if(heartsReady&&unused(f,M.hearts)&&!returnFunded&&isMaliss(c.code)){
      if([M.mtp,M.gwc,M.tb,M.underground,M.mirror].includes(c.code as typeof M.mtp))return 100;
      if(pawns.has(c.code)&&!unused(f,c.code,2))return 85;
    }
    if(pawns.has(c.code)&&unused(f,c.code,2)&&f.lp[0]>300&&own(f).filter(x=>x.location===4).length<3)return 78;
    return -10;
  }
  return publicGraveRemovalValue(c);
}
function reviveValue(c:InteractionCard,f:InteractionFrame){
  if(c.code===M.binder&&unused(f,M.binder)&&f.cards.some(x=>x.location===16&&graveValue(x,f)>70))return 110;
  if(c.code===M.hearts&&unused(f,M.hearts))return 105;
  if(c.code===M.ransom&&unused(f,M.ransom))return 75;
  if(c.code===M.rabbit&&unused(f,M.rabbit))return 70;
  if(c.code===M.dormouse)return 60;
  return c.code===M.cat?55:40;
}
function tributeValue(c:InteractionCard,f:InteractionFrame){
  if([M.lingu,M.decoder,M.wicked].includes(c.code as typeof M.lingu))return 0;
  if(c.code===M.binder&&own(f).some(x=>x.location===8&&x.code===M.gwc)&&unused(f,M.gwc)&&unused(f,M.binder))return 5;
  return c.code===M.ransom?15:c.code===M.binder?35:c.code===M.transcode?55:c.code===M.hearts?75:25;
}
export function interactionSelection(p:any,purpose:string,f:InteractionFrame):{answer:any;advance:boolean;chosen?:number}|undefined{
  if(purpose==='little-knight-banish'&&p.opcode===15&&p.cancelable&&f.hint===575&&
    !p.cards.some((c:InteractionCard)=>canLittleKnightBanish(c,f)))
    return {answer:{cancel:true},advance:false};
  if(p.opcode!==15)return;
  if(purpose==='tb-dispatch'){
    const cost=p.cards.every((c:InteractionCard)=>c.controller===0&&c.location===4);
    const index=cost?chooseTb11Cost(p.cards,f.used):chooseTb11Target(p.cards,{opponentFieldCount:f.cards.filter(c=>c.controller===1&&[4,8].includes(c.location)).length,mode:f.turnPlayer===1?'defend':'extend'});
    return index===undefined?undefined:{answer:{indices:[index]},advance:!cost};
  }
  let pool=p.cards.map((c:InteractionCard,i:number)=>({c,i})),rank:(c:InteractionCard)=>number=()=>0,advance=true;
  if(purpose.startsWith('called:')){
    const [,code,sequence]=purpose.split(':').map(Number);
    pool=pool.filter(({c}: {c:InteractionCard})=>c.controller===1&&c.location===16&&c.code===code&&c.sequence===sequence);
    if(pool.length!==1)throw Error('Called by the Grave target no longer matches its public instance');
  }
  else if(purpose==='little-knight-banish'){
    pool=pool.filter(({c}: {c:InteractionCard})=>canLittleKnightBanish(c,f));
    rank=c=>c.location===16?publicGraveRemovalValue(c,{...f,mode:'banish'}):
      publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'banish'});
    if(!pool.length){
      if(p.cancelable)return {answer:{cancel:true},advance:false};
      throw Error('S:P banish has no opposing target in its mandatory native pool');
    }
  }
  else if(purpose.startsWith('little-knight-temporary:')){
    const second=purpose.endsWith(':second');
    rank=c=>littleKnightTemporaryTarget(c,f)+(second&&c.controller===1?1000:0);
  }
  else if(purpose==='firewall-return'){
    const link=[...f.chains].reverse().find(e=>e.owner===0&&e.card===M.firewall);
    const body=f.cards.find(c=>c.controller===0&&c.location===4&&c.code===M.firewall&&(link===undefined||link.sequence===c.sequence));
    rank=c=>firewallValue(c,f,body);
  }
  else if(purpose==='accord-revive')rank=c=>c.code===M.binder?100:c.code===M.ransom?90:80;
  else if(purpose==='hearts-return')rank=c=>c.code===M.gwc||c.code===M.mtp?100:f.used.has(key(c.code,2))?80:pawns.has(c.code)?40:20;
  else if(purpose.startsWith('mirror-target:')){
    const [,code,sequence]=purpose.split(':');
    rank=c=>c.controller===1&&c.location===4&&c.code===Number(code)&&(sequence===undefined||(c.sequence??0)===Number(sequence))?100:0;
  }
  else if(purpose==='enemy-remove')rank=c=>fieldRemovalValue(c,f);
  else if(purpose==='accord-cost')rank=c=>-tributeValue(c,f);
  else if(purpose==='binder-banish')rank=c=>graveValue(c,f);
  else if(purpose==='binder-set')rank=c=>{
    const set=new Set(own(f).filter(x=>x.location===8).map(x=>x.code));return c.code===M.gwc&&!set.has(M.gwc)?100:c.code===M.mtp&&!set.has(M.mtp)?95:10;
  };
  else if(purpose==='search-spell')rank=c=>c.code===M.underground&&unused(f,M.underground)&&!own(f).some(x=>x.location===2&&x.code===M.underground)?100:c.code===M.mirror?90:30;
  else if(purpose==='rabbit-set')rank=c=>c.code===M.mtp&&!own(f).some(x=>x.code===M.mtp&&x.location===8)?100:c.code===M.gwc?90:20;
  else if(purpose==='deck-banish')rank=c=>{
    if(!pawns.has(c.code)||!unused(f,c.code,2)||own(f).some(x=>x.code===c.code&&x.location===4))return c.code===M.hare?30:10;
    // Prefer a live second effect, not whichever pawn happens to occur first
    // in the native selection pool. All resources here are our own known cards.
    if(c.code===M.dormouse&&unused(f,M.dormouse)&&own(f).some(x=>x.location===1&&pawns.has(x.code)&&x.code!==M.dormouse&&unused(f,x.code,2)))return 140;
    if(c.code===M.rabbit&&unused(f,M.rabbit)&&own(f).some(x=>x.location===1&&[M.mtp,M.gwc,M.tb].includes(x.code as typeof M.mtp)))return 130;
    if(c.code===M.cat&&unused(f,M.cat)&&own(f).some(x=>x.location===2&&isMaliss(x.code)&&x.code!==M.cat))return 120;
    return 100;
  };
  else if(purpose==='hare-cost'||purpose==='cat-cost'||purpose==='mirror-cost')rank=c=>pawns.has(c.code)&&unused(f,c.code,2)?(c.location===16?110:90):c.code===M.hearts&&unused(f,M.hearts,1)?105:c.location===16?70:10;
  else if(purpose==='mirror-banish')rank=c=>pawns.has(c.code)&&unused(f,c.code,2)?110:isMaliss(c.code)?60:0;
  else if(purpose==='mirror-search')rank=c=>c.code===M.hare&&unused(f,M.hare)&&own(f).some(x=>[2,16].includes(x.location)&&isMaliss(x.code))?110:c.code===M.dormouse?100:c.code===M.rabbit?90:c.code===M.gwc?85:50;
  else if(purpose==='splash-revive')rank=c=>c.code===M.binder?100:c.code===M.rabbit?90:c.code===M.dormouse?85:60;
  else if(purpose==='access-boost')rank=c=>f.cards.find(x=>x.code===c.code&&x.location===c.location&&x.controller===c.controller)?.link??0;
  else if(purpose==='access-cost'){
    pool=pool.filter(({c}: {c:InteractionCard})=>c.code!==86066372&&c.controller===0);
    if(!pool.length){
      if(p.cancelable)return {answer:{cancel:true},advance:false};
      throw Error('Accesscode removal has no non-self cost in its mandatory native pool');
    }
    const terminals=new Set<number>([M.accord,M.hearts,M.binder,M.firewall]);
    const cheapLinks=new Set<number>([M.lingu,M.almiraj,M.decoder,M.wicked,M.splash]);
    rank=c=>{
      const info=f.cards.find(x=>sameSlot(c,x)&&x.code===c.code)??c;
      const attr=info.attribute??0;
      const unusedAttr=attr&&!f.used.has(`access-attribute:${attr}`)?15:0;
      if(c.location===16){
        const liveRevive=c.code===M.hearts&&unused(f,M.hearts,1)&&f.lp[0]>900||c.code===M.binder&&unused(f,M.binder,2)&&f.lp[0]>900;
        return 120+unusedAttr+(cheapLinks.has(c.code)?20:0)+(attr===32?10:0)-(liveRevive?15:0)-(terminals.has(c.code)?10:0);
      }
      if(terminals.has(c.code))return -200-(c.code===M.accord?100:c.code===M.hearts?60:30);
      if(c.code===M.ransom||c.code===M.transcode)return -50;
      if(cheapLinks.has(c.code))return 40+unusedAttr-(info.link??1)*5;
      return 15+unusedAttr-(info.link??1)*5;
    };
  }
  else if(purpose==='backup-search')rank=c=>c.code===M.wizard&&!own(f).some(x=>x.code===M.wizard&&x.location===2)?100:c.code===M.hare?90:c.code===M.dormouse?80:c.code===M.rabbit?75:50;
  else if(purpose==='lizard-cost')rank=c=>{
    const floatReady=pawns.has(c.code)&&c.code!==M.hare&&unused(f,c.code,2)&&f.lp[0]>300;
    if(floatReady)return (c.location===16?120:90)+(c.code===M.dormouse?15:c.code===M.rabbit?10:5);
    return c.location===16?30:-50;
  };
  else if(purpose==='lizard-target')rank=c=>c.controller===1?100+(c.attack??0)/100:c.code===9763474?60:10;
  else if(purpose==='gwc'||purpose==='mtp'){
    const cost=pool.every((x:any)=>x.c.controller===0&&x.c.location===4);
    if(cost){rank=c=>pawns.has(c.code)&&unused(f,c.code,2)?100:c.code===M.hare&&unused(f,M.hare,2)?95:c.code===M.binder&&unused(f,M.binder,2)?85:c.code===M.ransom&&unused(f,M.ransom,2)?80:10;advance=false;}
    else if(purpose==='gwc')rank=c=>reviveValue(c,f);
    else rank=c=>c.code===M.dormouse&&!own(f).some(x=>x.location===2&&x.code===M.dormouse)?100:c.code===M.hare?90:50;
  }else return;
  pool.sort((a:any,b:any)=>rank(b.c)-rank(a.c)||a.i-b.i);
  const count=['binder-banish','firewall-return'].includes(purpose)?Math.max(p.min,Math.min(p.max,pool.filter((x:any)=>rank(x.c)>0).length)):p.min;
  if(pool.length<count)return;
  return {answer:{indices:pool.slice(0,count).map((x:any)=>x.i)},advance,chosen:pool[0]?.c.code};
}

export function triggeredInteraction(f:InteractionFrame,card:InteractionCard,effect:number):InteractionPlan|undefined{
  if(card.controller!==0||!unused(f,card.code,effect))return;
  const make=(step:MalissStep,reason:string)=>({step,reason,origin:'maliss-resource'});
  if(card.location===4){
    if(card.code===LITTLE_KNIGHT&&effect===0&&f.cards.some(c=>canLittleKnightBanish(c,f))&&
      !(f.turnPlayer===0&&f.phase===4&&malissBattleLethal(f)))
      return make({...R.t('firewall','monster',0,[node('little-knight-banish')]),card:LITTLE_KNIGHT},'小夜除外对方场上或墓地资源');
    if(card.code===86066372&&effect===0)return make({...R.t('firewall','monster',0,[node('access-boost')]),card:86066372},'访问码语者提升攻击力');
    if(card.code===M.firewall&&effect===1)return make(R.t('firewall','monster',1,[node('splash-revive')]),'防火龙补出手牌身体');
    if(card.code===M.binder&&effect===0&&f.cards.some(c=>c.location===16&&graveValue(c,f)>0))return make(R.t('binder','monster',0,[node('binder-banish')]),'复活白棋，除外墓地并恢复本家动点');
    if(card.code===M.ransom&&effect===0)return make(R.t('ransom','monster',0,[node('search-spell')]),'红棋补下一轮场地或镜中');
    if(card.code===M.rabbit&&effect===0)return make(R.t('rabbit','monster',0,[node('rabbit-set')]),'白兔补陷阱');
    if(card.code===M.backup&&effect===1)return make(R.t('backup','monster',1,[node('backup-search'),R.discard()]),'备援检索并保留后续动点');
  }
  if(card.code===M.decoder&&card.location===16&&effect===0)return make(R.t('decoder','grave'),'解码员补回连接身体');
  if(card.code===18789533&&(card.location===16||card.location===32&&face(card))&&effect===0)
    return make({...R.t('decoder',card.location===16?'grave':'banished',0),'card':18789533},'点阵图跳离士补回电子界身体');
  if(card.location===32&&face(card)){
    if(card.code===M.mirror&&effect===1)return make(R.t('mirror','banished',1,[node('mirror-banish'),node('mirror-search')]),'镜中奇像除外后回收卡差和后续动点');
    if(card.code===M.hearts&&effect===1)return make(R.t('hearts','banished',1),'红心除外后复活，恢复场上阻抗');
    if(card.code===M.binder&&effect===2)return make(R.t('binder','banished',2,[R.confirm(own(f).filter(c=>c.location===1).length>2)]),'白棋除外后复活与补牌');
    if(card.code===M.ransom&&effect===2){
      const canExtend=f.lp[0]>1200&&own(f).filter(c=>c.location===4).length<4&&own(f).some(c=>c.location===1&&pawns.has(c.code)&&c.code!==M.hare&&unused(f,c.code,2)&&
        (c.code===M.rabbit&&unused(f,M.rabbit)&&own(f).some(x=>x.location===1&&[M.mtp,M.gwc,M.tb].includes(x.code as typeof M.mtp))));
      return make(R.t('ransom','banished',2,[R.confirm(canExtend),...(canExtend?[R.select(['rabbit','deck'])]:[])]),'红棋复活并按剩余资源调度白兔盖陷阱');
    }
  }
}

/** Returns ordered, conditional answers. Core offers remain authoritative. */
export function interactionPlans(f:InteractionFrame):InteractionPlan[]{
  const plans:InteractionPlan[]=[],cards=own(f),field=cards.filter(c=>c.location===4),enemy=f.chains.at(-1),
    threat=enemy?.owner===1?assessPublicEffect(enemy,f):undefined,target=bestFieldRemoval(f);
  const add=(step:MalissStep,reason:string,origin='maliss-resource',e=enemy)=>plans.push({step,reason,origin,enemy:e});
  if(unused(f,M.tb)&&cards.some(c=>c.code===M.tb&&c.location===8)&&field.length<4&&
    (f.turnPlayer===1&&(f.cards.filter(c=>c.controller===1&&[4,8].includes(c.location)).length>=3||f.phase>=8)||f.turnPlayer===0&&field.length>0))
    add(R.a('tb','spell',0,[node('tb-dispatch')]),'TB按实际发动窗口补身体；不把当回合效果受限怪兽算成阻抗');
  // Mirror's field effect is a separate answer from its banished search.
  // Target a live revealed interruption before spending our main starter.
  const mirrorVictim=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c)&&!((c.status??0)&1)&&
    (f.chains.length?enemy?.owner===1&&enemy.card===c.code&&threat&&threat.priority>=70:
      f.turnPlayer===0&&publicNegationTargetValue(c)>0))
    .sort((a,b)=>publicNegationTargetValue(b)-publicNegationTargetValue(a))[0];
  if(mirrorVictim&&unused(f,M.mirror)&&cards.some(c=>[2,4].includes(c.location)&&(pawns.has(c.code)||[M.ransom,M.binder,M.hearts].includes(c.code as typeof M.ransom)))){
    for(const zone of [8,2])if(cards.some(c=>c.code===M.mirror&&c.location===zone))
      add({...R.a('mirror',zone===8?'spell':'hand',0,[node('mirror-target:'+mirrorVictim.code+(mirrorVictim.sequence===undefined?'':':'+mirrorVictim.sequence)),node('mirror-cost')]),allowZero:true},'镜中奇像先压制公开阻抗，并利用除外补身体');
  }
  const littleKnight=field.find(c=>c.code===LITTLE_KNIGHT&&!((c.status??0)&1));
  const enemyLink=opposing(f);
  if(littleKnight&&enemyLink&&unused(f,LITTLE_KNIGHT,1)&&!f.banishLocked){
    const save=field.some(c=>littleKnightTemporaryTarget(c,f)>=190);
    const tempo=f.cards.some(c=>c.controller===1&&littleKnightTemporaryTarget(c,f)>=80);
    if(save||tempo&&assessPublicEffect(enemyLink,f).priority>=65)
      add({...R.a('firewall','monster',1,[node('little-knight-temporary:first'),node('little-knight-temporary:second')]),card:LITTLE_KNIGHT},
        save?'小夜暂时除外被取对象的友军':'小夜暂时移走关键怪兽');
  }
  const firewall=field.find(c=>c.code===M.firewall&&!((c.status??0)&1));
  if(firewall&&unused(f,M.firewall)&&f.cards.some(c=>c!==firewall&&face(c)&&pointsTo(firewall,c)&&pointsTo(c,firewall))){
    const score=Math.max(0,...f.cards.map(c=>firewallValue(c,f,firewall)));
    if(score>=85||score>=55&&(!f.chains.length&&f.turnPlayer===0||f.phase===512))
      add(R.a('firewall','monster',0,[node('firewall-return')]),'防火龙按共链容量回手干扰或回收墓地资源');
  }
  const hasHeartReturn=cards.some(c=>c.location===32&&face(c)&&isMaliss(c.code));
  const meaningfulTarget=target&&fieldRemovalValue(target,f)>=60;
  const preventField=threat?.removalStops&&f.cards.some(c=>c.controller===1&&c.code===enemy!.card&&c.location===8);
  if(unused(f,M.hearts)&&hasHeartReturn&&target&&field.some(c=>c.code===M.hearts)&&
    (preventField||!f.chains.length&&meaningfulTarget))add(R.a('hearts','monster',0,[node('hearts-return'),node('enemy-remove')]),preventField?'红心移走必须留场结算的启动卡':'红心处理已承诺的身体或关键场面',threat?.origin);
  // One global OPT, not one negate per linked monster or per card type.
  if(threat&&unused(f,M.accord,1)&&field.some(c=>c.code===M.accord)){
    const decision=choosePublicCounter(f.chains,[{id:'accord',card:M.accord,value:0,capability:{mode:'effect_chain',cost:1,flexibility:2}}],f);
    if(decision.action==='counter')add(R.a('accord','monster',1,[node('accord-cost')]),decision.reason,'shared-table');
  }
  if(unused(f,M.gwc)&&cards.some(c=>c.location===8&&c.code===M.gwc)){
    const pool=cards.filter(c=>[16,32].includes(c.location)&&(c.location===16||face(c))&&isMaliss(c.code)&&!([M.mtp,M.gwc,M.tb,M.underground,M.mirror] as number[]).includes(c.code));
    const best=[...pool].sort((a,b)=>reviveValue(b,f)-reviveValue(a,f))[0],critical=meaningfulTarget||threat&&threat.priority>=70||f.phase===512&&field.length<2;
    const spentTribute=cards.some(c=>c.code===M.binder&&c.location===16)&&f.chains.some(c=>c.owner===0&&c.card===M.accord);
    if(best&&(critical||spentTribute)&&
      (reviveValue(best,f)>=70||field.length<2))add(R.a('gwc','spell',0,[node('gwc'),R.confirm(true)]),spentTribute?'复活协心费用，叠加白棋与红心调度':'GWC 恢复实际阻抗与下一轮动点');
  }
  if(unused(f,M.mtp)&&cards.some(c=>c.location===8&&c.code===M.mtp)&&field.some(c=>isMaliss(c.code)&&((c.type??0)&0x4000000))&&target&&
    (preventField||!f.chains.length&&meaningfulTarget))add(R.a('mtp','spell',0,[node('mtp'),R.confirm(true),node('enemy-remove')]),'MTP 补动点并除外关键场面',threat?.origin);
  return plans;
}
