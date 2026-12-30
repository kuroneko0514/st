import { CardPolicy } from './SharedCardPolicy.ts';
import { excitonGain, effectDisabled } from './SharedBreakerPolicy.ts';
import { zeusBase, zeusBattleReady, zeusGain, zeusMaterial, zeusWipe } from './SharedZeusPolicy.ts';
import { isBattleAttackTargetPrompt, guardNormalSummon, solveSelectSum } from './SharedPilotGuardrails.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import { assessPublicEffect, choosePublicCounter, PublicNamedNegation, publicNegationTargetValue, publicEffectMovesFromGrave, publicEffectFusionSummons, publicEffectClearsBoard, publicEffectUsesOpponentFieldMaterials, publicEffectSpecialSummons,
  type PublicEffect, type PublicTarget } from './SharedPublicEffects.ts';
import { publicFieldRemovalValue, publicFieldFollowupValue, publicBanishTriggerValue, publicXyzMaterialRemovalValue, publicRemovalInterruptionValue, publicRemovalWindowValue, publicPendingRemovalTargets, publicBattleAttackValue, publicRequiredAttack, REFLECT_DAMAGE_MONSTERS, type RemovalMode } from './SharedOpponentEvaluation.ts';
import { HAND_TRAPS, DRAW_HAND_TRAPS, NAMED_COUNTERS, isDrawTax, standardHandTrapScore,
  namedStarterProtection, calledEffectTarget, calledRevivalTargetInstance, drawInterruptionCounterTarget,
  drawHandTrapScore, graveInterruptionScore, graveInterruptionTargetValue, BYSTIALS, DD_CROW,
  additionalHandTrapScore,boardSpellScore,controlTrapScore,reserveInterruptionValue,expandFieldFirstSelection,CONTROL_TRAPS,
  type UtilityCard, type UtilityFrame } from './SharedUtilityPolicy.ts';

export const EXOSISTER={martha:37343995,elis:16474916,stella:43863925,irene:79858629,sophia:5352328,
  aratama:16889337,sakitama:67972302,pax:77913594,vadis:77891946,returnia:197042,arm:4408198,
  mikailis:42741437,kaspitell:78135071,asophiel:41524885,gibrine:5530780,magnifica:59242457,
  prosperity:84211599,zeus:90448279,diamond:9272381,caduceus:58858807,exciton:46772449,donner:8728498,
  sayo:9627299,tachyon:7477101,carpe:30802207,raioh:71564252,kaiser:35059553,
  typhon:93039339,bagooska:90590303,sp:29301450,azalea:98462037,almiraj:60303245} as const;
const E=EXOSISTER;
const sisters=new Set<number>([E.martha,E.elis,E.stella,E.irene,E.sophia]);
const ranks=new Set<number>([E.mikailis,E.kaspitell,E.asophiel,E.gibrine]);
const exosisterHandCards=new Set<number>([...sisters,E.pax,E.vadis,E.returnia,E.arm,E.carpe]);
const starters=new Set<number>([...sisters,E.pax,E.vadis,E.aratama,E.sakitama,E.sayo,E.tachyon,E.kaspitell,E.mikailis,E.prosperity]);
const battleIndestructible=new Set<number>([
  31305911,23205979,34408491,65305468,26973555,81260679,
  78371393,4779091,31764700,90829280,80453041,47172959,
  6616912,7733560,33015627,60222213,8967776,28929131,34137269,74530899,91712985,70875955,92435533,
]);
type Card=UtilityCard&{sequence:number;level?:number;rank?:number;overlays?:number[];description?:number;direct?:boolean};
type Choice={value:number;label:string;descriptionId?:number;card?:Card|null};
type Prompt={opcode:number;id?:string;player?:number;retry?:boolean;card?:Card;code?:number;description?:number;
  choices?:Choice[];cards?:Card[];selected?:Card[];min?:number;max?:number;count?:number;forced?:boolean;
  finishable?:boolean;cancelable?:boolean;places?:PublicTarget[]};
type State={cards:Card[];prompt?:Prompt;turn:number;turnPlayer:number;phase:number;lp:number[];counts?:Record<number,number>[]};
type Message={opcode:number;raw:string;index?:number};
type Answer={value:number}|{indices:number[]}|{cancel:true};
type Link=PublicEffect&{resolved?:boolean};
const slot=(a:UtilityCard,b:UtilityCard)=>a.controller===b.controller&&a.location===b.location&&a.sequence===b.sequence;
const face=(c:Card)=>!!((c.position??1)&5);
const eff=(c:Card)=>c.description!==undefined&&c.description>=c.code*16&&c.description<c.code*16+16?c.description-c.code*16:0;

/** Independent Exosister driver. Native offers determine legality; decisions use
 * our cards and public opposing effects only. Hand traps stay in shared policy. */
export class ExosisterPilot {
  private readonly cardPolicy = new CardPolicy();
  private cursor=0;private used=new Set<string>();private enemyUsed=new Set<string>();
  private chains=new Map<number,Link>();private resolving?:number;private active?:Card;
  private normalUsed=false;private enemyNormal=false;private drawLocked=false;
  private taxes=new Map<number,number>();private ownTax=false;private hint=0;private attacker?:Card;
  private named=new PublicNamedNegation();private announced?:number;private summonTarget?:number;
  private prosperity=false;private marthaLock=false;private marthaCommitted=false;private marthaOathLinks=new Set<number>();
  private calledTarget?: PublicTarget & {code:number};
  private paxSearch?: Card;
  private returniaSecondBanish = false;
  private noDirect = false;
  private xyzLock = false;
  private equips = new Map<string, PublicTarget>();
  private impermFromHand?: number;
  private impermColumns = new Set<number>();
  private impermLinks = new Map<number,number>();
  private attacks = new Map<number,number>();
  private extraArrivals=new Set<string>();
  private graveArrivals=new Set<string>();
  private pendingSummon?:Card;private recentSummon?:Card;
  readonly trace:any[]=[];
  constructor(readonly deck:{main:number[];extra:number[]}){this.deck=artworkDeck(deck);}
  status(){return {program:'exosister',stage:'development',trace:this.trace};}
  private observe(messages:Message[],turn:number){
    for(const m of messages.slice(this.cursor)){
      const b=Uint8Array.from(m.raw.match(/../g)??[],x=>parseInt(x,16)),v=new DataView(b.buffer);
      const address = (offset: number) => `${b[offset]}:${b[offset+1]}:${b[offset+2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), { controller:b[5], location:b[6], sequence:b[7] });
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key,target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
      }
      if(m.opcode===40){this.used.clear();this.enemyUsed.clear();this.extraArrivals.clear();this.normalUsed=this.enemyNormal=this.drawLocked=this.ownTax=this.prosperity=this.marthaLock=this.marthaCommitted=this.returniaSecondBanish=false;this.marthaOathLinks.clear();this.taxes.clear();this.noDirect=this.xyzLock=false;this.impermColumns.clear();this.impermFromHand=undefined;this.attacks.clear();this.attacker=undefined;}
      if(m.opcode===2&&b.length>=7){
        if(b[1]===3)this.hint=v.getUint32(3,true);
        if(b[1]===11&&this.resolving!==undefined){
          const link=this.chains.get(this.resolving);
          if(link&&!link.disabled&&link.card===HAND_TRAPS.imperm){
            const mask=v.getUint32(3,true),viewer=b[2];
            for(let i=0;i<5;i++){
              if(mask&((1<<i)|(1<<(i+8))))this.impermColumns.add(viewer===0?i:4-i);
              if(mask&((1<<(i+16))|(1<<(i+24))))this.impermColumns.add(viewer===0?4-i:i);
            }
          }
        }
      }
      if(m.opcode===60&&b.length>=9&&b[5]===1)this.enemyNormal=true;
      if((m.opcode===60||m.opcode===62)&&b.length>=9)this.pendingSummon={code:v.getUint32(1,true)&0x7fffffff,controller:b[5],location:b[6],sequence:b[7],position:b[8]};
      if(m.opcode===61||m.opcode===63){this.recentSummon=this.pendingSummon;this.pendingSummon=undefined;}
      if(m.opcode===70&&b.length>=17){const card=v.getUint32(1,true)&0x7fffffff,description=v.getUint32(12,true),effect=eff({code:card,description,controller:b[9],location:b[6],sequence:b[7]});
        this.chains.set(b[16],{card,description,effect,owner:b[9],location:b[6],sequence:b[7],key:String(b[16])});
        if(card===HAND_TRAPS.imperm&&b[9]===1&&b[6]===8){
          if(b[7]!==this.impermFromHand&&b[7]<5)this.impermLinks.set(b[16],4-b[7]);
          this.impermFromHand=undefined;
        }
        if(b[9]===0){this.used.add(`${card}:${effect}`);if(card===E.martha&&b[6]===2){this.marthaOathLinks.add(b[16]);this.marthaLock=true;}}
        else this.enemyUsed.add(`${card}:${effect}:${b[6]}`);
      }
      if(m.opcode===83){const link=[...this.chains.values()].at(-1);if(link&&this.resolving===undefined){
        const targets=[...(link.targets??[])];
        for(let i=2;i+3<b.length;i+=4){const t={controller:b[i],location:b[i+1],sequence:b[i+2]};
          if(!targets.some(x=>x.controller===t.controller&&x.location===t.location&&x.sequence===t.sequence))targets.push(t);}
        link.targets=targets;
      }}
      if(m.opcode===72)this.resolving=b[1];
      if(m.opcode===75||m.opcode===76){
        const link=this.chains.get(b[1]);
        if(link)link.disabled=true;
        if(m.opcode===75&&this.marthaOathLinks.delete(b[1]))
          this.marthaLock=this.marthaCommitted||this.marthaOathLinks.size>0;
      }
      if(m.opcode===50&&b.length>=13){const code=v.getUint32(1,true)&0x7fffffff;
        if(code===HAND_TRAPS.imperm&&b[9]===1&&b[10]===8)this.impermFromHand=b[6]===2&&(b[12]&5)?b[11]:undefined;
        if(b[5]===0&&b[6]===4)this.extraArrivals.delete(`${code}:${b[7]}`);
        if(b[6]===64&&b[9]===0&&b[10]===4)this.extraArrivals.add(`${code}:${b[11]}`);
        const prevGyKey=`${b[5]}:${code}:${b[7]}`,nextGyKey=`${b[9]}:${code}:${b[11]}`;
        if(b[6]===4){const wasGy=this.graveArrivals.delete(prevGyKey);if(wasGy&&b[10]===4&&(b[12]&5))this.graveArrivals.add(nextGyKey);}
        if(b[6]===16&&b[10]===4&&(b[12]&5))this.graveArrivals.add(nextGyKey);}
      if(m.opcode===53&&b.length>=10&&b[6]===4&&(b[9]&10))this.graveArrivals.delete(`${b[5]}:${v.getUint32(1,true)&0x7fffffff}:${b[7]}`);
      if(m.opcode===50&&b.length>=13&&b[10]===32&&(b[12]&5)){const link=this.resolving===undefined?undefined:this.chains.get(this.resolving);if(link&&!link.disabled)this.named.observeBanish(link.card,v.getUint32(1,true)&0x7fffffff,b[6],turn);}
      if(m.opcode===73){const link=this.chains.get(b[1]);if(link&&!link.disabled){if(link.card===DRAW_HAND_TRAPS.droll)this.drawLocked=true;
        if(isDrawTax(link.card)){if(link.owner===1)this.taxes.set(link.card, (this.taxes.get(link.card) ?? 0) + 1);else this.ownTax=true;}
        if(link.owner===0&&link.card===E.prosperity)this.prosperity=true;
        if(link.owner===0&&link.card===E.sp&&link.effect===0)this.noDirect=true;
        if(link.owner===0&&link.card===E.tachyon)this.xyzLock=true;
        const column=this.impermLinks.get(b[1]);if(column!==undefined)this.impermColumns.add(column);
      }
        if(this.marthaOathLinks.has(b[1])){this.marthaCommitted=true;this.marthaLock=true;}
        if(link)link.resolved=true;this.resolving=undefined;this.returniaSecondBanish=false;}
      if(m.opcode===74){if(this.marthaOathLinks.size>0)this.marthaCommitted=true;this.marthaOathLinks.clear();this.marthaLock=this.marthaCommitted;this.chains.clear();this.resolving=undefined;this.active=undefined;this.announced=undefined;this.calledTarget=undefined;this.paxSearch=undefined;this.returniaSecondBanish=false;this.impermLinks.clear();}
    }this.cursor=messages.length;
  }
  answer(state:State,messages:Message[]):{answer:Answer;reason:string}|undefined{
    state=artworkView(state);messages=artworkMessages(messages);this.observe(messages,state.turn);
    const p=state.prompt;if(!p||p.player!==undefined&&p.player!==0||p.retry)return;
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    const own=state.cards.filter(c=>c.controller===0),enemy=state.cards.filter(c=>c.controller===1);
    const hand=own.filter(c=>c.location===2),field=own.filter(c=>c.location===4&&face(c));
    const enemies=enemy.filter(c=>c.location===4),extra=own.filter(c=>c.location===64);
    const chain=[...this.chains.values()];const last=chain.at(-1),opposing=last?.owner===1&&!last.disabled?last:undefined;
    const targetEffect=[...chain].reverse().find(c=>c.owner===1&&!c.disabled&&!c.resolved);
    const frame:UtilityFrame={...state,used:this.used,enemyUsed:this.enemyUsed,chains:chain};
    const resolving=this.resolving===undefined?undefined:this.chains.get(this.resolving);
    const source=resolving?.owner===0?resolving.card:this.active?.code;
    const ours=state.turnPlayer===0,has=(id:number,loc:number)=>own.some(c=>c.code===id&&c.location===loc);
    const used=(id:number,n=0)=>this.used.has(`${id}:${n}`);
    const detail=(c:Card):Card=>({...state.cards.find(x=>x.code===c.code&&slot(x,c)),...c});
    const small=field.filter(c=>!((c.type??0)&0x800000));
    const marthaReady=!used(E.martha)&&has(E.elis,1)&&(has(E.martha,2)||!this.drawLocked&&has(E.martha,1)&&!used(E.kaspitell,1));
    const clearForMartha=marthaReady&&small.length===2&&small.every(c=>c.level===4);
    const drawCost = (location: number, normalSummon = false) => {
      if (this.drawLocked) return 0;
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return (normalSummon ? 0 : this.taxes.get(HAND_TRAPS.maxx) ?? 0) + (this.taxes.get(tax) ?? 0);
    };
    const taxed = (location: number) => drawCost(location) > 0;
    const terminal=field.some(c=>c.code===E.magnifica&&!effectDisabled(c)&&(c.overlays?.length??0)>0);
    const preserveColosseum=ours&&terminal&&!enemies.length&&(has(E.kaiser,2)||has(E.kaiser,8));
    const liveRank=field.some(c=>ranks.has(c.code)&&!((c.status??0)&1));
    const liveTrap=[E.returnia,E.arm,E.vadis].some(id=>own.some(c=>c.code===id&&c.location===8&&!((c.status??0)&1))&&!used(id));
    const stopPoint=terminal||liveRank&&liveTrap;
    const extend = (loc: number) => !preserveColosseum && (!taxed(loc) || !stopPoint && (drawCost(loc) === 1 || !field.length));
    const reservedRemoval=publicPendingRemovalTargets(chain.filter(e=>!e.resolved&&e.key!==String(this.resolving)));
    const remove=(c:Card,targeted=true,mode:RemovalMode='banish')=>{if(c.controller!==1)return -1000;
      if(reservedRemoval.some(t=>slot(c,{...t,code:0})))return -1000;
      if(c.location===16)return graveInterruptionTargetValue(c,frame);
      const context={mode,targeted,cards:state.cards,chains:chain.filter(e=>!e.resolved)};
      const base=publicFieldRemovalValue(c,this.enemyUsed,context);
      return base<=0?base:Math.max(base,publicFieldFollowupValue(c,this.enemyUsed),publicXyzMaterialRemovalValue(c,context),publicRemovalInterruptionValue(c,context))-
        (mode==='banish'?publicBanishTriggerValue(c,this.enemyUsed):0);};
    const removalTargets=enemy.filter(c=>[4,8,16].includes(c.location));
    const removalValue=Math.max(-1,...removalTargets.map(c=>remove(c)));
    const removalWindow=enemy.some(c=>c.location===16?graveInterruptionTargetValue(c,frame)>=115:
      publicRemovalWindowValue(c,this.enemyUsed,{mode:'banish',cards:state.cards,chains:chain})>=90);
    const threatened=(c:Card)=>!!targetEffect?.targets?.some(t=>slot(c,{...t,code:0}));
    const pendingTarget=field.some(c=>(ranks.has(c.code)||c.code===E.magnifica)&&threatened(c));
    const threat=opposing?assessPublicEffect(opposing,frame).priority:0;
    const handValue=(c:Card)=>c.code===E.martha&&!used(E.martha)?115:c.code===E.pax&&!used(E.pax)?110:
      c.code===E.stella&&!this.normalUsed?95:c.code===E.elis?90:c.code===E.sakitama?85:c.code===E.returnia?82:c.code===E.vadis?80:
      c.code===E.aratama&&!this.normalUsed?90:60;
    const ireneCanCycle=(c:Card)=>!this.drawLocked&&!this.prosperity&&hand.some(x=>!slot(x,c)&&exosisterHandCards.has(x.code)&&
      (handValue(x)<90||hand.filter(y=>y.code===x.code).length>1));
    const elisBridge=!used(E.elis)&&has(E.elis,1)&&!has(E.elis,2)&&
      (field.some(c=>c.level===4)||hand.some(c=>c.code===E.sakitama&&!used(E.sakitama)||!this.normalUsed&&c.level===4));
    const spareAfterRank=field.filter(c=>c.level===4).length>=3||hand.some(c=>c.code===E.sakitama&&!used(E.sakitama)||!this.normalUsed&&c.level===4);
    const stellaBridge=!this.normalUsed&&has(E.stella,1)&&!has(E.stella,2)&&hand.some(c=>sisters.has(c.code));
    // Renew an idle Xyz as opposing-turn interaction. During our turn an empty
    // rank still supplies Magnifica material; do not spend Arment just to reset it.
    const armUpgrade=(c:Card)=>!ours&&ranks.has(c.code)&&(!!((c.status??0)&1)||!(c.overlays?.length??0)||
      c.code===E.mikailis&&!this.extraArrivals.has(`${c.code}:${c.sequence}`));
    const search=(c:Card)=>{
      if(source===E.prosperity&&terminal&&!enemies.length){
        const reserve=reserveInterruptionValue(c,frame);if(reserve>0)return 350+reserve;
        if(starters.has(c.code))return handValue(c);
      }
      if(c.code===HAND_TRAPS.imperm&&ours&&!has(c.code,2)&&!field.length&&enemies.some(x=>publicNegationTargetValue(x,frame)>=95))return 450;
      if(c.code===E.martha&&!used(E.martha)&&!has(E.martha,2)&&has(E.elis,1))return 410;
      if(c.code===E.elis&&!used(E.elis)&&!has(E.elis,2)&&field.some(x=>sisters.has(x.code)||ranks.has(x.code)))return 360;
      if(c.code===E.stella&&!this.normalUsed&&!has(E.stella,2)&&hand.some(x=>sisters.has(x.code)))return 350;
      if(c.code===E.sakitama&&!used(E.sakitama))return 370;
      if(c.code===E.sayo&&!used(E.sayo,1)&&!has(E.sayo,2)&&(field.some(x=>x.attack===800||x.defense===800)||!this.normalUsed))return 380;
      if(c.level===4&&!this.normalUsed&&field.some(x=>x.level===4)&&[...sisters,E.aratama].includes(c.code))return 355;
      if(c.code===E.pax&&!used(E.pax)&&!has(E.pax,2)&&!this.drawLocked&&(has(E.martha,1)&&!used(E.martha)||elisBridge||!this.normalUsed&&field.some(x=>x.level===4)))return 390;
      if(c.code===E.returnia&&!has(E.returnia,2)&&!has(E.returnia,8)&&field.some(x=>ranks.has(x.code)||x.code===E.magnifica))return 330;
      if(c.code===E.arm&&!has(E.arm,2)&&!has(E.arm,8)&&!terminal&&field.some(x=>ranks.has(x.code))&&(has(E.returnia,2)||has(E.returnia,8)))return 315;
      if(c.code===E.vadis&&!has(E.vadis,2)&&!has(E.vadis,8))return 300;
      if(c.code===E.arm&&!has(E.arm,2)&&!has(E.arm,8)&&field.some(x=>sisters.has(x.code)))return 285;
      if(c.code===E.sophia&&!used(E.sophia))return 200;
      return handValue(c)-(has(c.code,2)?40:0);
    };
    const boardValue=(c:Card)=>c.code===E.magnifica?180:ranks.has(c.code)?95:c.location===8?liveTrap&&[E.returnia,E.arm,E.vadis].includes(c.code as never)?95:55:45+(c.attack??0)/100;
    const wipe=(c:Card)=>excitonGain(state, c, boardValue, x => remove(x, false, 'destroy'));
    const battleCards = state.cards.map(c => ({
      ...c,
      equippedTo: this.equips.get(`${c.controller}:${c.location}:${c.sequence}`),
    }));
    const battle=(a:Card,t:Card)=>{
      const guardian=t.code===47172959&&face(t)&&!((t.status??0)&1);
      const score=guardian?-1:publicBattleAttackValue(a,t,{cards:battleCards});
      if(score>0)return score;
      const power=t.code?((t.position??0)&12?t.defense??0:t.attack??0):1850;
      const reflect=guardian||face(t)&&!((t.status??0)&1)&&
        (REFLECT_DAMAGE_MONSTERS.has(t.code)||[18377261,54862960,6327734].includes(t.code));
      return -1-Math.max(0,reflect?(a.attack??0)-power:power-(a.attack??0));
    };
    const inBattle=state.phase>=8&&state.phase<=128;
    const damageFactor=this.prosperity?0.5:1;
    // Enumerate visible battle orders so clearing the blocker with the first
    // swing also counts the attacks it frees up for the rest of the team.
    const attackers=field.filter(c=>((c.position??0)&1)&&(c.attack??0)>0).map(c=>({
      c,count:Math.max(0,(c.code===E.magnifica&&!((c.status??0)&1)?2:1)-(this.attacks.get(c.sequence??0)??0)),
    })).filter(a=>a.count>0);
    const canDestroyByBattle=(a:Card,t:Card)=>{
      const def=(t.position??0)&12;
      const power=def?t.defense??0:t.attack??0;
      if((a.attack??0)<=power)return false;
      if(face(t)&&!((t.status??0)&1)){
        if(ranks.has(t.code)&&this.graveArrivals.has(`${a.controller}:${a.code}:${a.sequence}`))return false;
        if(battleIndestructible.has(t.code))return false;
        if((t.code===34909328||t.code===93854893)&&(t.overlays?.length??0)>0)return false;
      }
      return true;
    };
    const battleDamage=(remaining:Card[], counts=attackers.map(a=>a.count)):number=>{
      if(!remaining.length)return this.noDirect?0:attackers.reduce((n,a,i)=>n+counts[i]*(a.c.attack??0),0);
      let best=0;
      for(let i=0;i<attackers.length;i++){
        if(!counts[i])continue;
        const {c}=attackers[i];
        for(const [j,t] of remaining.entries()){
          const def=(t.position??0)&12;
          if(!t.code||!face(t)||battle(c,t)<=0||(c.attack??0)<=(def?t.defense??0:t.attack??0))continue;
          const next=counts.slice();next[i]--;
          const damage=def?0:(c.attack??0)-(t.attack??0);
          const nextRemaining=canDestroyByBattle(c,t)?remaining.filter((_,index)=>index!==j):remaining;
          best=Math.max(best,damage+battleDamage(nextRemaining,next));
        }
      }
      return best;
    };
    const lethal=ours&&state.turn>1&&state.phase<=128&&battleDamage(enemies)*damageFactor>=state.lp[1];
    const linkIds=[E.sp,E.azalea,E.almiraj,E.donner];
    const linkOffered=p.choices?.some(o=>o.label==='特殊召唤'&&o.card?.location===64&&linkIds.includes(o.card.code as never));
    const nextLinkBody=field.length===1&&
      (field[0].code===E.stella&&!used(E.stella)&&hand.some(c=>sisters.has(c.code))||
        hand.some(c=>c.code===E.elis&&!used(E.elis)||c.level===4&&!this.normalUsed));
    const linkReady=!this.marthaLock&&!this.xyzLock&&!terminal&&enemies.some(c=>
      Math.max(remove(c),has(E.azalea,64)?remove(c,true,'destroy'):0)>=95)&&
      (linkOffered||nextLinkBody&&[E.azalea,E.donner,E.almiraj].some(id=>has(id,64))||
        nextLinkBody&&has(E.sp,64)&&field.some(c=>((c.type??0)&0x4802040)!==0));
    const rankScore=(c:Card)=>{
      const id=c.code;
      if(id===E.magnifica)return terminal?-1:195;
      if(ranks.has(id)){
        if(!ours){if(id===E.mikailis&&!used(id,0)&&removalValue>=50)return 220;
          if(id===E.asophiel&&!used(id,0)&&opposing?.location===16)return 200;
          if(id===E.gibrine&&!used(id,0)&&enemies.some(c=>publicNegationTargetValue(c,frame)>=80))return 205;
          return id===E.mikailis?160:id===E.kaspitell?130:110;}
        if(id===E.kaspitell&&!taxed(1)&&!taxed(2)&&!used(id,1)&&!this.drawLocked&&(!has(E.martha,2)&&!used(E.martha)&&has(E.martha,1)&&has(E.elis,1)||elisBridge&&spareAfterRank||stellaBridge||!this.normalUsed&&field.filter(x=>x.level===4).length>=3))return 182;
        if(id===E.mikailis&&!used(id,1)&&!this.drawLocked)return 180;
        if(id===E.mikailis&&!used(id,0)&&removalValue>=70)return 177;
        if(id===E.asophiel&&!used(id,1)&&enemies.some(c=>remove(c,true,'return')>=90))return 170;
        // Establish the search route before spending both bodies on a negate.
        // In particular, a live tag-out can dodge Gibrine's target entirely.
        if(id===E.gibrine&&!used(id,0)&&enemies.some(c=>publicNegationTargetValue(c,frame)>=95))return 168;
        if(field.some(c=>ranks.has(c.code))&&extra.some(c=>c.code===E.magnifica)&&!terminal)return id===E.kaspitell?159:155;
        return terminal?-1:110;
      }
      if(id===E.zeus)return ours && state.phase===256 && zeusBattleReady(messages) && !this.marthaLock && field.some(x=>zeusBase(x) &&
        zeusGain(state.cards,x,boardValue) >= ((x.code===E.magnifica || ranks.has(x.code)) && !((x.status??0)&1) ? 120 : 55)) ? 205 : -1;
      if(id===E.exciton)return !this.marthaLock&&!lethal&&wipe(c)>55?188:-1;
      if(id===E.caduceus)return state.phase===256&&extra.some(x=>x.code===E.diamond)&&!terminal?120:-1;
      if(id===E.diamond)return 170;
      if(id===E.donner)return !this.marthaLock&&enemies.some(c=>remove(c)>=95)&&!field.some(c=>ranks.has(c.code)||c.code===E.magnifica)?130:-1;
      if(id===E.typhon)return !this.marthaLock&&!terminal&&!lethal&&enemies.some(c=>
        remove(c,false,'return')>=((c.attack??0)>=3000?65:90))&&!hand.some(c=>starters.has(c.code)&&!used(c.code))?120:-1;
      if(id===E.bagooska)return !terminal&&!field.some(c=>ranks.has(c.code))&&!hand.some(c=>starters.has(c.code)&&!used(c.code))&&enemies.length>0?115:-1;
      if(id===E.sp)return !lethal&&!terminal&&enemies.some(c=>remove(c)>=90)&&field.some(c=>((c.type??0)&0x4802040)!==0)?190:-1;
      if(id===E.azalea)return !terminal&&enemies.some(c=>remove(c)>=95)&&!field.some(c=>ranks.has(c.code))?120:-1;
      // The native offer confirms its normal-summoned material. Link it away
      // only when a second body can convert it into Little Knight's banish.
      if(id===E.almiraj)return !this.marthaLock&&!terminal&&field.length>=2&&extra.some(x=>x.code===E.sp)&&
        !field.some(x=>((x.type??0)&0x4802040)!==0)&&enemies.some(c=>remove(c)>=90)?125:-1;
      return -1;
    };
    const activation=(raw:Card):number=>{
      const c=detail(raw),id=c.code,n=eff(c);if(effectDisabled(c)||this.named.active(id,state.turn))return -1;
      if(c.location===8&&c.sequence<5&&id!==HAND_TRAPS.imperm&&this.impermColumns.has(c.sequence))return -1;
      if(c.location===2&&id!==HAND_TRAPS.imperm&&((c.type??0)&6)&&!((c.type??0)&0x80000)&&this.impermColumns.size>0&&
        ![0,1,2,3,4].some(seq=>!this.impermColumns.has(seq)&&!own.some(x=>x.location===8&&x.sequence===seq)))return -1;
      const revival=calledRevivalTargetInstance(c,frame);
      const named=namedStarterProtection(c,frame,starters)??drawInterruptionCounterTarget(c,frame)??revival?.code??calledEffectTarget(c,frame);
      if(named!==undefined)return 230;
      if((isDrawTax(id)||id===DRAW_HAND_TRAPS.droll)&&[256,512].includes(state.phase)&&
        !(isDrawTax(id)&&opposing&&publicEffectSpecialSummons(opposing)))return -1;
      if(id===NAMED_COUNTERS.called||id===NAMED_COUNTERS.crossout)return -1;
      const standard=standardHandTrapScore(c,frame,{stopDraw:()=>ours&&!terminal,protectBoard:terminal,preserveLightRoute:false,priorityFieldTargets:new Set([E.magnifica]),opponentNormalUsed:this.enemyNormal,breakingBoard:ours,minimumFieldThreat:80,minimumAshThreat:opposing?.location===4?80:85});
      if(standard!==undefined)return standard>0&&id===HAND_TRAPS.imperm&&ours&&!last?235:standard;
      const draw=drawHandTrapScore(c,frame,{drawLocked:this.drawLocked,ownDrawTaxActive:this.ownTax,opponentDrawTaxActive:this.taxes.size>0,canContinueWithoutSearch:field.length>=2});if(draw!==undefined)return draw;
      const gy=graveInterruptionScore(c,frame);if(gy!==undefined)return gy;
      const generic=additionalHandTrapScore(c,frame,{drawLocked:this.drawLocked},this.recentSummon);if(generic!==undefined)return generic;
      if(id===E.prosperity)return this.drawLocked||lethal?-1:!field.length&&(enemies.length>0||!hand.some(x=>[E.martha,E.aratama].includes(x.code as never)))?205:125;
      const spell=boardSpellScore(c,frame,{drawLocked:this.drawLocked,drawProhibited:this.prosperity,ownValue:x=>x.code===E.magnifica?180:ranks.has(x.code)?95:50});if(spell!==undefined)return spell;
      const trap=controlTrapScore(c,frame,new Set([E.magnifica,...ranks]),starters,0,this.pendingSummon&&detail(this.pendingSummon),this.recentSummon);if(trap!==undefined)return trap;
      if(sisters.has(id)){
        if(c.location===4&&n===1)return 220;
        if(id===E.martha)return extend(1)&&extend(2)?(linkReady?145:200):-1;
        if(id===E.elis)return extend(2)?clearForMartha?160:185:-1;
        if(id===E.stella)return extend(2)?clearForMartha?160:186:-1;
        if(id===E.sophia)return this.drawLocked||this.prosperity?-1:185;
        if(id===E.irene)return ireneCanCycle(c)?130:-1;
      }
      if(id===E.aratama)return this.drawLocked?-1:190;
      if(id===E.sakitama)return clearForMartha?160:has(E.aratama,2)&&!used(E.aratama)?196:188;
      if(id===E.sayo)return n===2?this.drawLocked?-1:225:n===1?189:110;
      if(id===E.tachyon)return this.drawLocked||linkReady?-1:189;
      if(id===E.carpe)return c.location===2?181:n===1?200:enemy.some(x=>face(x)&&[4,8].includes(x.location)&&!own.some(y=>y.code===x.code&&[2,4,8].includes(y.location)))?195:-1;
      if(id===E.kaiser)return field.length>0?110:-1;
      if(id===E.raioh)return this.pendingSummon?.controller===1?205:-1;
      if(id===E.typhon)return 210;
      if(id===E.sp){
        if(n===0)return !lethal&&removalValue>=65?210:-1;
        const dodge=field.some(threatened)&&field.length+enemies.filter(face).length>1;
        const disrupt=enemies.some(x=>face(x)&&targetEffect?.location===4&&targetEffect.sequence===x.sequence&&
          targetEffect.card===x.code&&assessPublicEffect(targetEffect,frame).removalStops&&remove(x)>=65);
        return opposing&&(dodge||disrupt)?215:-1;
      }
      if(id===E.azalea)return enemies.length?195:-1;
      if(id===E.almiraj)return pendingTarget?210:-1;
      if(id===E.pax){
        // Leave this optional chain window for Martha's ignition first. At
        // the main-phase prompt native offers decide whether Martha is legal;
        // Pax remains available there if another restriction blocks her.
        const deferToMartha=p.opcode===16&&ours&&state.phase===4&&!opposing&&field.length>0&&
          !used(E.martha)&&has(E.martha,2)&&has(E.elis,1)&&
          own.filter(x=>x.location===4).every(x=>face(x)&&((x.type??0)&0x800000));
        return this.drawLocked||last?.owner===0||deferToMartha?-1:ours?173:field.some(x=>sisters.has(x.code))&&threat>=60?155:-1;
      }
      if(id===E.vadis)return ours?field.filter(x=>x.level===4).length<2&&extend(1)?170:-1:
        last&&publicEffectMovesFromGrave(last)||opposing&&(publicEffectFusionSummons(opposing)&&state.cards.some(x=>x.location===16)||opposing.targets?.some(t=>t.controller===0&&t.location===8&&t.sequence===c.sequence))||last?.owner!==0&&enemies.length>0&&
          (has(E.returnia,8)&&field.length===0||has(E.arm,8)&&!field.some(x=>sisters.has(x.code)))?240:-1;
      if(id===E.returnia)return last?.owner===0?-1:removalValue>=70&&(ours||removalWindow||state.phase>=8||pendingTarget)?205:-1;
      if(id===E.arm){
        // Changing the body does not escape a pending board wipe. The new Xyz
        // cannot activate its interaction until the whole chain has resolved.
        if(chain.some(e=>e.owner===1&&!e.resolved&&(publicEffectClearsBoard(e)||publicEffectUsesOpponentFieldMaterials(e))))return -1;
        return pendingTarget?265:field.some(x=>sisters.has(x.code)||armUpgrade(x))&&(ours||enemies.length>0&&(threat>=60||state.phase>=8))?185:-1;}
      if(id===E.mikailis)return n===1?this.drawLocked?-1:220:last?.owner===0?-1:removalValue>=65&&(ours||removalWindow||state.phase>=8||pendingTarget)?200:-1;
      // Its optional grave-summon lock expires this turn. With no opposing
      // grave monster on our turn it needlessly exposes the unspent search
      // body to Ghost Ogre before the ignition search can even be offered.
      if(id===E.kaspitell)return n===0?(!ours||enemy.some(x=>x.location===16&&((x.type??0)&1))?180:-1):this.drawLocked?-1:221;
      if(id===E.asophiel)return n===0?180:enemies.some(x=>publicFieldRemovalValue(x,undefined,{mode:'return',cards:state.cards})>=60)?192:-1;
      if(id===E.gibrine){if(n===1)return ours&&state.turn>1?178:-1;
        if(opposing){const decision=choosePublicCounter(chain,[{id:'gibrine',card:id,value:230,source:{...c,sequence:c.sequence??0},capability:{mode:'field_monster',cost:0,flexibility:1,minimumPriority:80},targetKeys:[opposing.key]}],frame);
          return decision.action==='counter'?230:-1;}
        return ours&&enemies.some(x=>publicNegationTargetValue(x,frame)>=90)?230:-1;}
      if(id===E.magnifica){if(n===0)return enemy.some(x=>[4,8].includes(x.location)&&remove(x,false)>=65)&&(ours||removalWindow||pendingTarget||state.phase>=8)?209:-1;
        const dodge=threatened(c);
        const attached=c.overlays?.filter(x=>ranks.has(x))??[];
        if(!opposing||!attached.length)return -1;
        if(dodge)return 270;
        const mikaReady=attached.includes(E.mikailis)&&!used(E.mikailis,0)&&removalValue>=70;
        const gibrineReady=attached.includes(E.gibrine)&&!used(E.gibrine,0)&&
          enemies.some(x=>face(x)&&!((x.status??0)&1)&&publicNegationTargetValue(x,frame)>=80);
        return !pendingTarget&&used(E.magnifica,0)&&(mikaReady||gibrineReady)?198:-1;}
      if(id===E.zeus&&n===2)return (c.overlays?.length??0)<2?240:195;
      if(id===E.zeus)return zeusWipe(c,chain,!lethal && zeusGain(state.cards,c,boardValue)>=55)?210:-1;
      if(id===E.exciton)return !lethal&&wipe(c)>55?210:-1;
      if(id===E.diamond)return opposing&&threat>=70?205:-1;
      if(id===E.donner)return enemies.length?170:-1;
      if(id===E.caduceus)return -1;
      return -1;
    };
    const emit=(answer:Answer,reason:string)=>{this.trace.push({turn:state.turn,phase:state.phase,opcode:p.opcode,hint:this.hint,source,candidates:p.cards?.length?p.cards:p.choices?.length?p.choices:p.places,answer,reason,hand:hand.map(c=>c.code),field:field.map(c=>c.code),grave:own.filter(c=>c.location===16).map(c=>c.code)});return {answer,reason};};
    const choose=(o:Choice,reason:string)=>{if(o.card){this.active=detail(o.card);
      const c=this.active;
      if(['发动','连锁发动'].includes(o.label)){
        this.calledTarget=calledRevivalTargetInstance(c,frame);
        this.announced=namedStarterProtection(c,frame,starters)??drawInterruptionCounterTarget(c,frame)??this.calledTarget?.code??calledEffectTarget(c,frame);
        if(c.code===E.pax)this.paxSearch=undefined;
      }if(o.label==='通常召唤')this.normalUsed=true;if(['特殊召唤','通常召唤'].includes(o.label))this.summonTarget=o.card.code;if(o.label==='攻击'){this.attacker=detail(o.card);
        const seq=this.attacker.sequence??0;this.attacks.set(seq,(this.attacks.get(seq)??0)+1);}}return emit({value:o.value},reason);};
    if([10,11,16].includes(p.opcode)){
      const ranked=(p.choices??[]).filter(o=>o.card).map(o=>{const c=detail(o.card!),id=c.code;let score=-1;
        if(['发动','连锁发动'].includes(o.label))score=activation(o.card!);
        if(o.label==='特殊召唤')score=c.location===64?(extend(64)?rankScore(c):-1):sisters.has(id)&&extend(2)?160:-1;
        if(o.label==='通常召唤')score=id===E.aratama&&!this.drawLocked?192:id===E.stella&&hand.some(x=>x!==c&&sisters.has(x.code)&&x.code!==E.stella)?193:
          id===E.sayo&&!this.drawLocked?179:sisters.has(id)?field.some(x=>x.level===4)||has(E.martha,2)?184:140:id===E.sakitama?150:id===E.raioh?80:c.level===4&&field.some(x=>x.level===4)?110:-1;
        if(o.label==='通常召唤'&&clearForMartha)score=Math.min(score,150);
        if(o.label==='通常召唤')score=guardNormalSummon(id,c.level??0)??(preserveColosseum?-1:stopPoint&&drawCost(2,true)>0?score-100:score);
        if(o.label==='覆盖魔法／陷阱'&&[E.vadis,E.returnia,E.arm,E.pax,HAND_TRAPS.imperm,NAMED_COUNTERS.called,NAMED_COUNTERS.crossout].includes(id as never))score=35;
        if(o.label==='覆盖魔法／陷阱'&&Object.values(CONTROL_TRAPS).includes(id as never))score=35;
        if(o.label==='改变表示形式'&&id!==E.bagooska&&((c.position??0)&4)&&(c.attack??0)>0&&state.turn>1)score=25;
        if(o.label==='攻击'){
          const direct=c.direct&&!this.noDirect;
          const attacksLeft=attackers.find(a=>slot(a.c,c))?.count??1;
          const afterDirect=attackers.map(a=>a.count-(slot(a.c,c)?1:0));
          const directDamage=(c.attack??0)+(direct?battleDamage(enemies,afterDirect):0);
          score=direct?(directDamage*damageFactor>=state.lp[1]?10000+directDamage/100:c.attack??0):
            Math.max(-Infinity,...enemies.map(t=>{
              const value=battle(c,t);
              if(value<=0||!t.code||!face(t))return value;
              const power=(t.position??0)&12?t.defense??0:t.attack??0;
              if((c.attack??0)<=power)return value;
              const damage=(t.position??0)&12?0:(c.attack??0)-power;
              const remaining=canDestroyByBattle(c,t)?enemies.filter(x=>!slot(x,t)):enemies;
              const expected=damage+battleDamage(remaining,afterDirect);
              return expected*damageFactor>=state.lp[1]?10000+expected/100:value-(attacksLeft-1)*10;
            }));
        }
        return {o,score};}).sort((a,b)=>b.score-a.score);
      const enterBattle=p.opcode===11&&lethal&&p.choices?.find(o=>o.label==='进入战斗阶段');
      if(enterBattle)return emit({value:enterBattle.value},'take the available lethal battle line');
      if(ranked[0]?.score>0)return choose(ranked[0].o,'rank legal Exosister actions and shared interruptions');
      if(p.opcode===16)return p.forced&&ranked.length?choose(ranked[0].o,'mandatory native trigger'):emit({value:-1},'reserve interaction');
      const phase=p.opcode===10?'进入主要阶段 2':field.some(x=>((x.position??0)&1)&&(x.attack??0)>0)?'进入战斗阶段':'结束回合';
      const transition=p.choices?.find(o=>o.label===phase)??p.choices?.find(o=>o.label==='结束回合');if(transition)return emit({value:transition.value},'advance native phase');
      const req=p.opcode===10&&publicRequiredAttack(p.choices??[],o=>ranked.find(r=>r.o===o)?.score??-Infinity);
      if(req)return choose(req,'choose the least costly mandatory attack');
    }
    const paxOptionalSummon=()=>{
      if(this.paxSearch?.code===E.martha&&!used(E.martha)&&has(E.elis,1)&&
        own.filter(c=>c.location===4).every(c=>face(c)&&!!((c.type??0)&0x800000)))
        return {yes:false,reason:'keep searched Martha in hand to summon Elis with her'};
      const addsLethal=ours&&state.turn>1&&state.phase<=128&&!lethal&&!enemies.length&&!this.noDirect&&
        (battleDamage([])+(this.paxSearch?.attack??0))*damageFactor>=state.lp[1];
      const urgentOpp=!ours&&(!stopPoint||!field.some(x=>sisters.has(x.code))&&has(E.arm,8));
      const allowed=extend(2)||addsLethal||urgentOpp;
      return {yes:allowed,reason:allowed?'summon Pax target within draw-tax budget':'decline taxed Pax hand summon'};
    };
    if (p.opcode === 12 && p.card) {
      const { code, location, description: nested } = p.card;
      let description = p.description ?? (typeof nested === 'number' ? nested : undefined);
      if (description === E.pax * 16 + 1 && (code === E.pax || source === E.pax)) {
        const res = paxOptionalSummon();
        return emit({ value: Number(res.yes) }, res.reason);
      }
      // Leaving the GY is the sisters' only optional on-field trigger. Their first effects are ignition effects.
      if (description === 221 && location === 4 && sisters.has(code)) description = code * 16 + 1;
      if (description === 221 && code === E.zeus && location === 4) description = code * 16 + 2;
      const card = { ...p.card, description };
      return activation(card) > 0
        ? choose({ value: 1, label: '发动', card }, 'accept useful trigger')
        : emit({ value: 0 }, 'decline optional effect');
    }
    if(p.opcode===13){
      if(p.description===E.pax*16+1&&source===E.pax){
        const res=paxOptionalSummon();
        return emit({value:Number(res.yes)},res.reason);
      }
      if((p.description===30||p.description===31)&&this.attacker){
        const safe=(!enemies.length&&!this.noDirect)||
          p.description===30&&enemies.some(t=>battle(detail(this.attacker!),t)>0);
        return emit({value:Number(safe)},'recheck battle replay');
      }
      return emit({value:1},'complete native continuation');}
    if(p.opcode===14){const options=p.choices??[];let selected:Choice|undefined;
      if(source===E.returnia){
        const desc=(o:Choice)=>Number(o.descriptionId??o.card?.description??o.label);
        const xyz=options.find(o=>desc(o)===E.returnia*16);
        const banish=options.find(o=>desc(o)===E.returnia*16+1);
        const stop=options.find(o=>desc(o)===E.returnia*16+2);
        const bestRemoval=Math.max(0,...enemy.filter(c=>[4,8].includes(c.location)).map(c=>remove(c,false)));
        const xyzValue=field.filter(c=>ranks.has(c.code)).length>=2&&has(E.magnifica,64)?150:
          field.filter(c=>sisters.has(c.code)&&c.level===4).length>=2&&extra.some(c=>ranks.has(c.code))?105:0;
        selected=xyz&&xyzValue>bestRemoval&&extend(64)?xyz:banish&&bestRemoval>30?banish:stop??xyz??banish;
        this.returniaSecondBanish=!!(selected&&selected===banish);
      }
      if(source===E.prosperity)selected=options.find(o=>Number(o.descriptionId??o.card?.description??o.label)===E.prosperity*16+(field.length?0:1))??options[0];
      if(!selected)selected=options[0];if(selected)return emit({value:selected.value},'choose native effect branch');}
    if(p.opcode===142&&this.announced)return emit({value:this.announced},'declare public countered name');
    if(p.opcode===142&&source===E.carpe){const target=enemy.filter(c=>c.code&&face(c)&&[4,8].includes(c.location)&&!own.some(x=>x.code===c.code&&[2,4,8].includes(x.location))).sort((a,b)=>remove(b)-remove(a))[0];
      if(target)return emit({value:target.code},'suppress the observed opposing card without disabling our own engine');}
    if([18,24].includes(p.opcode)){
      const avoid=(c:PublicTarget)=>c.controller!==0?100:
        c.location!==8?0:(this.impermColumns.has(c.sequence)||[...this.impermLinks.values()].includes(c.sequence)?50:0)+
          (enemy.some(x=>x.location===8&&x.sequence===4-c.sequence&&!face(x))?10:0);
      const places=(p.places??[]).map((c,i)=>({c,i})).sort((a,b)=>avoid(a.c)-avoid(b.c)||a.c.sequence-b.c.sequence);
      return emit({indices:places.slice(0,Math.max(1,p.count??1)).map(x=>x.i)},'choose offered legal zones');}
    if(p.opcode===19){const c=own.find(x=>x.code===p.code),attack=p.code!==E.bagooska&&(c?.attack??0)>0&&(ours&&state.turn>1||(c?.attack??0)>=(c?.defense??0));const option=p.choices?.find(x=>x.value===(attack?1:4))??p.choices?.[0];if(option)return emit({value:option.value},'choose intended battle position');}
    if([21,25].includes(p.opcode))return emit({indices:(p.cards??[]).map((_,i)=>i)},'preserve native simultaneous ordering');
    if(expandFieldFirstSelection(p,this.hint))return emit({cancel:true},'expand the native field-first shortcut to all legal targets');
    if(p.opcode===26&&p.finishable)return emit({cancel:true},'finish legal material group');
    if(p.opcode===15&&source===NAMED_COUNTERS.called&&this.calledTarget){
      const t=this.calledTarget;
      const index=p.cards?.findIndex(c=>c.code===t.code&&slot(c,t))??-1;
      if(index<0)throw new Error('Exosister: Called by the Grave revival target is missing');
      return emit({indices:[index]},'banish the exact opposing revival target');
    }
    if(p.cards?.length&&[15,20,26].includes(p.opcode)){
      const selection=(raw:Card)=>{const c=detail(raw),id=c.code,loc=c.location;
        if(this.hint===549&&p.opcode===15&&this.attacker&&isBattleAttackTargetPrompt(ours,inBattle,chain.length,p.min??0,p.max??0,p.cards!)){
          return battle(detail(this.attacker),c);
        }
        if(source===NAMED_COUNTERS.called)return c.controller===1&&id===this.announced?1000:-1000;
        if(loc===4 && (this.summonTarget===E.zeus || p.code===E.zeus) && (p.opcode===26 || this.hint===513 || p.code===E.zeus))
          return zeusMaterial(c);
        if(source===E.zeus&&[1,2,64].includes(loc))return boardValue(c)*-1-(loc===2?30:0);
        if(source===E.typhon&&loc===4&&c.controller===0)return -500;
        if(source===E.sp&&loc===4&&c.controller===0)return (threatened(c)?1000:0)+(id===E.sp?250:0)-boardValue(c);
        if(source===DD_CROW||source!==undefined&&BYSTIALS.includes(source))return graveInterruptionTargetValue(c,frame);
        if([HAND_TRAPS.imperm,97268402,52038441,E.gibrine].includes(source as never)&&c.controller===1)return Math.max(publicNegationTargetValue(c,frame),publicFieldFollowupValue(c,this.enemyUsed))+(targetEffect?.location===4&&targetEffect.card===id&&targetEffect.sequence===c.sequence?300:0);
        if(c.controller===1){
          const nonTargeting=source===E.typhon||source===E.magnifica||source===E.returnia&&(resolving?.owner===0&&resolving.card===E.returnia||this.returniaSecondBanish);
          return remove(c,!nonTargeting,source===E.asophiel||source===E.typhon?'return':source===E.azalea||source===E.donner?'destroy':'banish')+
            (opposing?.location===c.location&&opposing.sequence===c.sequence&&opposing.card===id?20:0);
        }
        if(source===E.magnifica&&this.hint===507)return id===E.mikailis&&!used(E.mikailis,0)?500:
          id===E.gibrine&&!used(E.gibrine,0)&&enemies.some(x=>publicNegationTargetValue(x,frame)>=80)?450:
          id===E.asophiel?400:id===E.gibrine?350:id===E.mikailis?300:100;
        if(this.hint===519||loc&128){if(source===E.magnifica)return id===E.mikailis?-200:100;return id===E.aratama||id===E.sakitama?200:sisters.has(id)?150:100;}
        if(source===E.prosperity&&loc===64){
          if(id===2061963&&(has(E.tachyon,1)||has(E.tachyon,2)))return 20;
          return [E.donner,E.caduceus,E.diamond,E.exciton].includes(id as never)||!ranks.has(id)&&id!==E.magnifica&&id!==E.zeus?400:id===E.gibrine?300:id===E.asophiel?250:id===E.kaspitell?150:id===E.magnifica?80:30;
        }
        if(source===E.tachyon&&loc===64)return id===2061963?500:100;
        if(source===E.tachyon&&loc===2)return -handValue(c)+(hand.filter(x=>x.code===id).length>1?100:0);
        if(loc===64)return rankScore(c);
        if(loc===1||source===E.prosperity&&loc===2)return search(c);
        if(source===E.irene&&loc===2)return -handValue(c)+(hand.filter(x=>x.code===id).length>1?100:0);
        if(source===E.sakitama&&loc===2)return id===E.aratama&&!used(E.aratama)?300:id===E.sakitama?200:0;
        if(source===E.stella&&loc===2)return id===E.sophia&&!used(E.sophia)&&!this.drawLocked?400:id===E.elis&&!used(E.elis)?80:200;
        if(loc===4){if(source===E.arm)return targetEffect?.targets?.some(t=>slot(c,{...t,code:0}))?500:armUpgrade(c)&&((c.status??0)&1)?400:sisters.has(id)?300:armUpgrade(c)?200:10;
          if(id===E.magnifica)return -1000;if(ranks.has(id))return this.summonTarget===E.magnifica?used(id,1)?200:100:-300;
          return id===E.aratama||id===E.sakitama?250:used(id,0)?180:id===E.sophia?20:100;}
        return search(c);
      };
      const ranked=p.cards.map((c,i)=>({i,value:selection(c)})).sort((a,b)=>b.value-a.value);
      if(p.opcode===20){
        const need=Math.max(1,p.min??1),limit=Math.min(p.cards.length,Math.max(1,p.max??p.cards.length));
        const pool=ranked.map(x=>({i:x.i,v:x.value,w:Math.max(1,(p.cards![x.i] as Card&{tribute?:number}).tribute??1)}));
        let best:{indices:number[];score:number}|undefined;
        const dfs=(at:number,chosen:number[],sum:number,score:number)=>{
          if(sum>=need){if(!best||score>best.score||(score===best.score&&chosen.length<best.indices.length))best={indices:[...chosen],score};return;}
          if(chosen.length>=limit||at>=pool.length)return;
          dfs(at+1,[...chosen,pool[at].i],sum+pool[at].w,score+pool[at].v);
          dfs(at+1,chosen,sum,score);
        };
        if(pool.length<=16)dfs(0,[],0,0);
        if(!best){
          const picked:number[]=[];let sum=0;
          for(const x of [...pool].sort((a,b)=>b.w-a.w||b.v-a.v)){if(picked.length>=limit)break;picked.push(x.i);sum+=x.w;if(sum>=need)break;}
          if(sum>=need)best={indices:picked,score:0};
        }
        if(best)return emit({indices:best.indices},'select weighted tribute materials');
        if(p.cancelable)return emit({cancel:true},'cancel unpayable tribute selection');
      }
      if(p.cards[ranked[0].i].location===64&&source!==E.prosperity)this.summonTarget=p.cards[ranked[0].i].code;
      if(source===E.pax&&p.cards[ranked[0].i].location===1)this.paxSearch=p.cards[ranked[0].i];
      if(source===E.returnia&&this.returniaSecondBanish)this.returniaSecondBanish=false;
      const count=p.opcode===26?1:Math.max(1,p.min??1);return emit({indices:ranked.slice(0,count).map(x=>x.i)},'select costs, materials and targets for the active effect');
    }
    if(p.opcode===23){
      const indices=solveSelectSum(p);
      if(indices)return emit({indices},'select legal SELECT_SUM materials');
    }
    return;
  }
}
