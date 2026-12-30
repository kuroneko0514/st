import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {malissCounterPlan,isMalissSharedCounter} from './MalissCounterAdapter.ts';
import {malissReferenceModules} from './MalissReferenceModules.ts';
import {BYSTIALS,DRAW_HAND_TRAPS,isDrawTax,utilityPlans,utilitySelection,type UtilityContext} from './SharedUtilityPolicy.ts';
import {malissRedCompromise,malissRedReady} from './MalissRedCompromise.ts';
import {maxxCCompromise,malissSummonSources,summonDrawCost} from './MalissDrawPressurePolicy.ts';
import {adaptMalissProgram,MALISS_REFERENCE_PROGRAMS,MALISS_COMPONENT_PROGRAMS,MALISS as M,MALISS_ZONES,malissRecipe as R,type MalissProgram,type MalissStep,type MalissNode,type MalissSelector} from './MalissReferencePrograms.ts';
import {malissRecoveryCandidates,malissEffectKey} from './MalissReferenceRecovery.ts';
import {chooseTb11Target} from './MalissTrapPolicy.ts';
import {malissWicckidExits} from './MalissFieldSafety.ts';
import {malissContinuations} from './MalissContinuations.ts';
import {malissBanishTrigger,malissSortChain,malissTriggerOrder} from './MalissProtectionPolicy.ts';
import {LITTLE_KNIGHT,interactionPlans,interactionSelection,interactionPlacement,triggeredInteraction,type InteractionFrame} from './MalissInteractionPolicy.ts';
import {malissGrindPrograms,malissSetPlans} from './MalissGrindPrograms.ts';
import {type PublicEffect,type PublicTarget} from './SharedPublicEffects.ts';
import {isBattleAttackTargetPrompt,solveSelectSum,solveWeightedTribute} from './SharedPilotGuardrails.ts';
import {publicBattleAttackValue,publicRequiredAttack,publicFieldRemovalValue} from './SharedOpponentEvaluation.ts';
import {malissBattleLethal} from './MalissMixedPolicy.ts';
import {utilityStep,handtrapPlans} from './MalissHandtrapPolicy.ts';

type Card={code:number;controller:number;location:number;sequence?:number;position?:number;status?:number};
type EffectCard=Card&{description?:number};
type EffectOffer={code?:number;card?:EffectCard|null;description?:number;descriptionId?:number};

function effectCard(offer:EffectOffer,cards:Card[]):EffectCard|undefined {
  const supplied=offer.card,code=offer.code||supplied?.code;
  if(!code)return;
  const description=[offer.description,offer.descriptionId,supplied?.description].find(d=>typeof d==='number');
  const banishedPawn=[M.dormouse,M.rabbit,M.cat,M.hare].some(id=>id===code)&&description===code*16+2;
  const matches=cards.filter(c=>c.code===code&&c.controller===(supplied?.controller??0)&&
    (supplied?.location!==undefined?c.location===supplied.location:banishedPawn?c.location===32:[2,4,8,16,32].includes(c.location))&&
    (supplied?.sequence===undefined||c.sequence===supplied.sequence));
  if(matches.length>1&&supplied?.sequence===undefined)return;
  const known=matches.length===1?matches[0]:undefined;
  const source=supplied?.location&&supplied.controller!==undefined?supplied:known;
  if(source)return {...known,...source,code,description};
}

type Contract={step:MalissStep;cursor:number;placement:number;cancelled?:boolean;auxiliary?:boolean;accessAttribute?:number};
/** Bounded browser-safe execution of explicitly reviewed Maliss routes. */
export class MalissReferencePilot {
  private readonly cardPolicy = new CardPolicy();
  readonly deck:{main:number[];extra:number[]};readonly programId?:string;
  program:MalissProgram|null=null;remaining:number[]=[];stopped=false;normalUsed=false;
  trace:any[]=[];decisions:any[]=[];private messageCursor=0;private resolving:number|null=null;private active:Contract|null=null;
  private openingTurn:number|null=null;
  private battleAttacker:any=null;private declinedAttacks=new Set<string>();
  private resolvedEnemy=new Set<number>();
  private banishTargets:Card[]=[];
  private ownTurn:number|null=null;private enemyUsed=new Set<string>();
  private interrupted:{step:MalissStep;reason:string}|null=null;
  private used=new Set<string>();private replans=0;
  private mirrored=false;
  private drollResolved=false;
  private readonly enemyTaxes=new Map<number,number>();
  private ownDrawTax=false;
  private banishLocked=false;
  private drawsGiven=0;
  private summonsUnderMaxxC=0;
  private readonly summonSources=new Map<string,number>();
  private readonly impermColumns=new Set<number>();
  private readonly equips=new Map<string,PublicTarget>();
  private directAttackLocked=false;
  private hint=0;
  private recoveredTrigger=false;
  private nonCyberseSummoned=false;private cyberseOnly=false;private earthLightWindLocked=false;
  private summonCandidates:{code:number;sequence:number}[]=[];
  // An immediately preceding face-up hand-to-S/T move identifies the activating copy.
  private waveFromHand?:number;
  private races=new Map<number,number>();private attributes=new Map<number,number>();
  private pending:Contract[]=[];private chains=new Map<number,PublicEffect&{contract?:Contract;negated?:boolean;fromHand?:boolean}>();private handled?:string;
  constructor(deck:{main:number[];extra:number[]},programId?:string){this.deck=artworkDeck(deck);this.programId=programId;}
  status(){return {program:this.program?.id??null,remaining:this.remaining,stopped:this.stopped,mirrored:this.mirrored,usedEffects:[...this.used],drawPressure:{drollResolved:this.drollResolved,enemyMaxxC:this.enemyTaxes.has(M.maxx),summons:this.summonsUnderMaxxC,taxes:[...this.enemyTaxes],drawsGiven:this.drawsGiven},restrictions:{nonCyberseSummoned:this.nonCyberseSummoned,cyberseOnly:this.cyberseOnly,earthLightWindLocked:this.earthLightWindLocked},trace:this.trace,decisions:this.decisions};}
  inheritDuelRestrictions(previous:{earthLightWindLocked?:boolean}){this.earthLightWindLocked=!!previous.earthLightWindLocked;}
  pause(reason:string){if(!this.stopped)this.trace.push({event:'aborted',reason,step:this.program?.steps[this.remaining[0]]?.id});this.stopped=true;}
  private missing(program:MalissProgram){
    const counts=(cards:number[])=>cards.reduce<Record<number,number>>((m,c)=>(m[c]=(m[c]??0)+1,m),{}),main=counts(this.deck.main),extra=counts(this.deck.extra);
    return [...Object.entries(program.minimumMain).filter(([c,n])=>(main[+c]??0)<n),...Object.entries(program.minimumExtra).filter(([c,n])=>(extra[+c]??0)<n)];
  }
  private catalog(){return [...MALISS_COMPONENT_PROGRAMS,...MALISS_REFERENCE_PROGRAMS].map(p=>adaptMalissProgram(p,this.deck));}
  coverage(){return this.catalog().map(p=>({id:p.id,missing:this.missing(p)}));}
  private searchAvailable(step:MalissStep,cards:Card[]){
    return step.nodes.some(n=>n.groups?.some(g=>g.some(s=>s.card===step.optionalHeld&&['deck','grave'].includes(s.zone)&&cards.some(c=>this.matches(c,s)))));
  }
  private alreadyHeld(step:MalissStep,cards:Card[]){return !!step.optionalHeld&&cards.some(c=>c.code===step.optionalHeld&&c.location===2)&&!this.searchAvailable(step,cards);}
  private usable(program:MalissProgram,cards:Card[]){
    const needs=program.requirements;
    return !(needs?.noPriorNonCyberse&&this.nonCyberseSummoned)&&!(needs?.earthEffects&&this.earthLightWindLocked)&&
      (needs?.reserveHand??[]).every(code=>cards.some(c=>c.code===code&&c.location===2))&&
      (needs?.extra??[]).every(code=>cards.some(c=>c.code===code&&c.location===64))&&
      (!needs?.recoverableTrap||cards.some(c=>c.code===needs.recoverableTrap&&[1,2,8,16].includes(c.location)))&&
      !this.missing(program).length&&this.stockAvailable(program,cards)&&program.steps.every(s=>
      !this.drawLocked(s)&&
      !(s.card===M.transcode&&s.op==='activate'&&this.nonCyberseSummoned)&&
      !(s.op==='special_summon'&&this.cyberseOnly&&this.races.has(s.card)&&this.races.get(s.card)!==16777216)&&
      !(s.op==='activate'&&this.earthLightWindLocked&&((this.attributes.get(s.card)??(s.card===M.transcode?1:0))&25))&&
      (s.op!=='activate'||s.card===86066372&&s.effect===1||!this.used.has(malissEffectKey(s))||this.alreadyHeld(s,cards)));
  }
  private install(program:MalissProgram,state:any,cards:Card[],reason:string){
    const initial=!this.program;this.replans++;this.program=program;this.remaining=program.steps.map((_,i)=>i);
    this.active=null;this.pending=[];this.interrupted=null;this.stopped=false;this.recoveredTrigger=false;this.openingTurn??=state.turn;
    this.trace.push({event:initial?'selected':'replanned',kind:'resource_continuation',reason,program:program.id,sourceIds:program.sourceIds,
      usedEffects:[...this.used],normalUsed:this.normalUsed,hand:cards.filter(c=>c.location===2).map(c=>c.code)});
  }
  private continueFrom(state:any,cards:Card[],reason:string){
    if(this.replans>=8||this.chains.size||state.turnPlayer!==0)return false;
    const candidate=malissContinuations({cards,used:this.used,normalUsed:this.normalUsed}).map(r=>adaptMalissProgram(r,this.deck)).find(r=>this.usable(r,cards)&&this.choice(r.steps[0],state.prompt));
    if(!candidate)return false;this.install(candidate,state,cards,reason);return true;
  }
  private shortContinue(state:any,cards:Card[],frame:InteractionFrame){
    if(state.prompt.opcode!==11||this.chains.size||this.replans>=32)return false;
    const pool=[...malissGrindPrograms(frame,this.normalUsed,!this.program||this.stopped||!this.remaining.length||!!this.interrupted||this.program.id.startsWith('grind-')),...(this.banishLocked?[]:malissReferenceModules(this.deck,cards,this.normalUsed))];
    const candidate=pool.map(r=>adaptMalissProgram(r,this.deck)).find(r=>this.usable(r,cards)&&this.choice(r.steps[0],state.prompt)&&this.canPayDrawTax(r.steps[0],frame));
    if(!candidate)return false;this.install(candidate,state,cards,'settled_resource_fallback');return true;
  }
  private readySteps(){
    const first=this.program?.steps[this.remaining[0]],indices=this.remaining.filter((_,n)=>n===0||first?.window==='trigger'&&this.remaining.slice(0,n+1).every(i=>this.program!.steps[i].window==='trigger'));
    return malissTriggerOrder(indices.map(i=>this.program!.steps[i]));
  }
  private observe(messages:any[]){
    for(const m of messages.slice(this.messageCursor)){
      const b=Uint8Array.from(m.raw.match(/../g)??[],(x:string)=>parseInt(x,16)),v=new DataView(b.buffer);
      if(m.opcode===40){this.drollResolved=false;this.enemyTaxes.clear();this.ownDrawTax=false;this.banishLocked=false;this.drawsGiven=0;
        this.summonSources.clear();this.impermColumns.clear();this.directAttackLocked=false;this.battleAttacker=null;this.declinedAttacks.clear();this.hint=0;
        this.summonsUnderMaxxC=0;this.used.clear();this.enemyUsed.clear();this.resolvedEnemy.clear();this.normalUsed=false;this.nonCyberseSummoned=false;this.cyberseOnly=false;this.summonCandidates=[];this.waveFromHand=undefined;}
      const address=(at:number)=>`${b[at]}:${b[at+1]}:${b[at+2]}`;
      if(m.opcode===2&&b.length>=7){
        if(b[1]===3)this.hint=v.getUint32(3,true);
        if(b[1]===11&&this.resolving!==null){
          const link=this.chains.get(this.resolving),column=link?.sequence??-1;
          if(link?.owner===1&&link.card===M.imperm&&link.location===8&&!link.negated&&column>=0&&column<5&&
            v.getUint32(3,true)===1<<(8+column))this.impermColumns.add(4-column);
        }
      }
      if(m.opcode===93&&b.length===9)this.equips.set(address(1),{controller:b[5],location:b[6],sequence:b[7]});
      if(m.opcode===95&&b.length===5)this.equips.delete(address(1));
      if(m.opcode===50&&b.length>=13){
        for(const [key,equipped] of this.equips)if(key===address(5)||
          address(5)===`${equipped.controller}:${equipped.location}:${equipped.sequence}`)this.equips.delete(key);
        if(b[9]===0&&b[10]===4&&b[6]!==4&&(this.resolving===null||this.chains.get(this.resolving)?.owner!==1))
          this.summonSources.set(`${v.getUint32(1,true)&0x7fffffff}:${b[11]}`,b[6]||1);
        const prevSpell=b[5]===0&&b[6]===8,nextSpell=b[9]===0&&b[10]===8;
        if((prevSpell&&b[7]===this.waveFromHand)||(nextSpell&&b[11]===this.waveFromHand))this.waveFromHand=undefined;
        if((v.getUint32(1,true)&0x7fffffff)===40366667&&b[5]===0&&b[6]===2&&nextSpell&&(b[12]&5))
          this.waveFromHand=b[11];
      }
      if(m.opcode===62&&b.length>=9&&b[5]===0&&(this.resolving===null||this.chains.get(this.resolving)?.owner!==1)&&(v.getUint32(1,true)&0x7fffffff)!==27204312)
        this.summonCandidates.push({code:v.getUint32(1,true)&0x7fffffff,sequence:b[7]});
      if(m.opcode===63){
        if(!this.drollResolved&&this.summonCandidates.length){
          if(this.enemyTaxes.has(M.maxx))this.summonsUnderMaxxC++;
          const sources=this.summonCandidates.map(c=>this.summonSources.get(`${c.code}:${c.sequence}`));
          const tax=(id:number,eligible:number[])=>sources.some(src=>src!==undefined&&eligible.includes(src))?this.enemyTaxes.get(id)??0:0;
          this.drawsGiven+=(this.enemyTaxes.get(M.maxx)??0)+tax(DRAW_HAND_TRAPS.fuwalos,[1,64])+
            tax(DRAW_HAND_TRAPS.purulia,[2])+tax(DRAW_HAND_TRAPS.nyalus,[16,32]);
        }
        for(const c of this.summonCandidates){
          if(this.races.has(c.code)&&this.races.get(c.code)!==16777216)this.nonCyberseSummoned=true;
          this.summonSources.delete(`${c.code}:${c.sequence}`);
        }
        this.summonCandidates=[];
        if(this.active?.step.op==='special_summon')this.active=null;
      }
      if(m.opcode===61&&this.active?.step.op==='summon')this.active=null;
      if(m.opcode===54&&this.active?.step.op==='set_spell')this.active=null;
      if(m.opcode===60&&b.length>=9&&b[5]===0){
        this.normalUsed=true;
        const key=`${v.getUint32(1,true)&0x7fffffff}:${b[7]}`,source=this.summonSources.get(key);
        if(!this.drollResolved)this.drawsGiven+=summonDrawCost(this.enemyTaxes,source??2,true);
        this.summonSources.delete(key);
      }
      if(m.opcode===70){
        const card=v.getUint32(1,true)&0x7fffffff,owner=b[9],contract=owner===0?this.pending.find(c=>c.step.card===card):undefined;
        if(contract)this.pending=this.pending.filter(c=>c!==contract);
        const description=v.getUint32(12,true),effect=description>=card*16&&description<card*16+16?description-card*16:undefined;
        const location=b[6],sequence=b[7];
        const fromHand=owner===0&&(location===2||b[10]===2||location===8&&sequence===this.waveFromHand&&card===40366667);
        this.waveFromHand=undefined;
        (owner===0?this.used:this.enemyUsed).add(`${card}:${contract?.step.effect??effect??0}`);
        if(owner===1)this.enemyUsed.add(`${card}:${effect??0}:${location}`);
        this.chains.set(b[16],{card,owner,effect:effect??0,description,location,sequence,fromHand,key:`${m.index??this.messageCursor}:${b[16]}`,contract});
      }else if(m.opcode===83&&this.resolving===null){
        const link=[...this.chains.values()].at(-1);
        if(link&&b.length===2+b[1]*4){const targets=[...(link.targets??[])];for(let i=0;i<b[1];i++){const t={controller:b[2+i*4],location:b[3+i*4],sequence:b[4+i*4]};if(!targets.some(x=>x.controller===t.controller&&x.location===t.location&&x.sequence===t.sequence))targets.push(t);}link.targets=targets;}
      }else if(m.opcode===72)this.resolving=b[1];
      else if(m.opcode===73){
        const solved=this.chains.get(b[1]);
        if(solved?.owner===1&&!solved.negated)this.resolvedEnemy.add(solved.card);
        if(solved&&!solved.negated){
          solved.resolved=true;
          if(solved.card===34267821)this.banishLocked=true;
          if(isDrawTax(solved.card)){
            if(solved.owner===0)this.ownDrawTax=true;
            else{
              this.enemyTaxes.set(solved.card,(this.enemyTaxes.get(solved.card)??0)+1);
              this.trace.push({event:solved.card===M.maxx?'enemy_maxx_c_resolved':'enemy_draw_tax_resolved',card:solved.card});
            }
          }
          if(solved.owner===0&&solved.card===LITTLE_KNIGHT&&solved.effect===0)this.directAttackLocked=true;
        }
        if(solved?.card===94145021&&!solved.negated){this.drollResolved=true;this.trace.push({event:'droll_resolved',owner:solved.owner});}
        if(solved?.owner===0&&!solved.negated){
          if(solved.contract?.accessAttribute)this.used.add(`access-attribute:${solved.contract.accessAttribute}`);
          if(solved.card===M.wizard&&solved.description===M.wizard*16&&solved.fromHand)this.cyberseOnly=true;
          if(solved.card===40366667&&solved.description===40366667*16&&solved.fromHand)this.earthLightWindLocked=true;
        }this.resolving=null;
      }
      else if(m.opcode===74){this.resolving=null;this.chains.clear();this.active=null;this.banishTargets=[];this.waveFromHand=undefined;}
      else if([75,76].includes(m.opcode)){
        const chain=this.chains.get(b[1]);if(chain)chain.negated=true;if(chain?.owner===0&&chain.contract){
          chain.contract.cancelled=true;const reason=m.opcode===75?'activation_negated':'effect_negated';
          if(chain.contract.auxiliary&&chain.contract.step.from==='banished'){this.recoveredTrigger=false;this.stopped=false;}
          if(!this.interrupted)
            this.interrupted={step:chain.contract.step,reason};
          else this.pause(reason);
        }
      }
    }this.messageCursor=messages.length;
  }
  private matches(c:Card,s:MalissSelector){return c.controller===(s.controller??0)&&c.code===s.card&&c.location===MALISS_ZONES[s.zone]&&(s.sequence===undefined||c.sequence===s.sequence)&&(c.location!==32||!!((c.position??1)&5));}
  private drawLocked(step:MalissStep){
    // Effects that necessarily draw or add from Deck to hand. Setting traps,
    // Deck banishing and revival remain available under Droll.
    return this.drollResolved&&step.op==='activate'&&(
      [M.ransom,M.wicked,M.terraforming,M.mtp].includes(step.card as typeof M.mtp)&&step.effect===0||
      step.card===M.backup&&step.effect===1||step.card===M.mirror&&step.effect===1);
  }
  private choice(step:MalissStep,p:any){
    if(this.drawLocked(step))return;

    const same=(c:any)=>c&&c.controller===0&&c.code===step.card&&c.location===MALISS_ZONES[step.from];
    const effect=(n:number)=>n===step.card*16+step.effect||step.allowZero&&n===0;
    if(step.op==='activate'&&p.opcode===12)return same(p.card)&&(effect(p.card.description)||p.card.description===221&&step.window==='trigger')?{value:1}:undefined;
    const label=step.op==='summon'?'通常召唤':step.op==='special_summon'?'特殊召唤':step.op==='set_spell'?'覆盖魔法／陷阱':p.opcode===16?'连锁发动':'发动';
    return p.choices?.find((c:any)=>c.label===label&&same(c.card)&&(step.op!=='activate'||effect(c.card.description)));
  }
  /** These routes do not return cards to the Deck; reserve every future search
   * from the current stock before paying an opening cost. Held trap branches
   * and the explicit Backup search alternatives are accounted for here. */
  private stockAvailable(program:MalissProgram,cards:Card[]){
    const stock:Record<number,number>={},extra:Record<number,number>={};
    for(const c of cards){if(c.location===1)stock[c.code]=(stock[c.code]??0)+1;if(c.location===64)extra[c.code]=(extra[c.code]??0)+1;}
    for(const step of program.steps){
      if(step.op==='special_summon'&&step.from==='extra'){if(!extra[step.card])return false;extra[step.card]--;}
      if(this.alreadyHeld(step,cards))continue;
      for(const node of step.nodes){
        if(!['select','tb_target'].includes(node.op))continue;
        const group=node.groups?.find(g=>{
          const need:Record<number,number>={};for(const c of g)if(c.zone==='deck')need[c.card]=(need[c.card]??0)+1;
          return Object.entries(need).every(([c,n])=>(stock[+c]??0)>=n)&&g.every(s=>s.card!==step.optionalHeld||s.zone!=='grave'||cards.some(c=>c.code===s.card&&[2,16].includes(c.location)));
        });
        if(!group)return false;
        for(const c of group)if(c.zone==='deck')stock[c.card]--;
      }
    }return true;
  }
  private selection(contract:Contract,node:MalissNode,p:any,opponentFieldCount:number,frame:InteractionFrame){
    if(node.op==='interaction'&&node.purpose?.startsWith('declare:')&&p.opcode===142){contract.cursor++;return {value:Number(node.purpose.split(':')[1])};}
    if(node.op==='interaction'){
      const pick=utilitySelection(p,node.purpose!,frame,this.utilityContext(frame))??interactionSelection(p,node.purpose!,frame);if(!pick)return;
      if(pick.advance)contract.cursor++;
      if(node.purpose==='utility-bystial')for(const i of pick.answer.indices??[])this.banishTargets.push(p.cards[i]);
      if(node.purpose==='access-cost')for(const i of pick.answer.indices??[]){
        const c=p.cards[i],known=frame.cards.find(x=>x.controller===c.controller&&x.location===c.location&&x.sequence===c.sequence&&x.code===c.code);
        contract.accessAttribute=known?.attribute;
      }
      this.trace.push({event:'interaction_selection',purpose:node.purpose,cards:(pick.answer.indices??[]).map((i:number)=>p.cards[i]),turn:frame.turn});
      return pick.answer;
    }
    if(node.op==='tb_target'&&p.opcode===15){
      const index=chooseTb11Target(p.cards,{opponentFieldCount,preferred:node.groups?.[0]?.[0]?.card});
      if(index===undefined)return;contract.cursor++;return {indices:[index]};
    }
    if(node.op==='confirm'&&p.opcode===13){contract.cursor++;const drollBlock=this.drollResolved&&(contract.step.card===M.cat&&contract.step.effect===0||contract.step.card===M.binder&&contract.step.effect===2);return {value:Number(!drollBlock&&!!node.yes)};}
    if(node.op==='discard'&&p.opcode===15){
      const cards=p.cards.map((c:Card,i:number)=>({c,i})).filter(({c}:any)=>c.controller===0&&c.location===2);
      const n=(code:number)=>cards.filter(({c}:any)=>c.code===code).length;
      const future=this.remaining.map(i=>this.program!.steps[i]),hard=new Set([...future.filter(s=>s.from==='hand'&&s.op!=='set_spell').map(s=>s.card),...(this.program?.requirements?.reserveHand??[])]);
      const reserve=new Set(node.reserve??[]);
      const cyberseBodies=frame.cards.filter(c=>c.controller===0&&c.location===4&&c.race===16777216);
      const wizardLinkBridge=cyberseBodies.some(c=>((c.attribute??0)&32))&&frame.cards.some(c=>c.controller===0&&c.location===64&&c.race===16777216&&
        ((c.code===M.splash&&cyberseBodies.length>=2)||([M.ransom,M.binder,M.hearts].includes(c.code as typeof M.ransom)&&cyberseBodies.length>=3)));
      const wizardFunded=!this.used.has(`${M.wizard}:0`)&&(wizardLinkBridge||
        cyberseBodies.some(c=>(c.link??0)>0)&&frame.cards.some(c=>c.controller===0&&c.location===16&&c.race===16777216&&((c.attribute??0)&32)));
      // Keep a live interruption when a spare search card or spent resource pays
      // the same cost. Route requirements still take precedence.
      const answers=new Set([M.ash,M.maxx,M.imperm,40366667,27204311,34267821]);
      const score=(code:number)=>n(code)>1?0:hard.has(code)?40:reserve.has(code)?30:
        BYSTIALS.includes(code)&&!this.cyberseOnly&&!this.used.has(`${code}:0`)&&frame.cards.some(c=>c.location===16&&((c.attribute??0)&48))?(wizardFunded?25:35):
        code===M.mirror&&!this.used.has(`${M.mirror}:1`)?25:
        answers.has(code)&&!this.used.has(`${code}:0`)?20:
        [24224830,65681983,M.mirror].includes(code)?15:future.some(s=>s.from==='hand'&&s.card===code)?10:0;
      cards.sort((a:any,b:any)=>score(a.c.code)-score(b.c.code));
      if(!cards.length)return;contract.cursor++;return {indices:[cards[0].i]};
    }
    if(node.op!=='select'||![15,20,23,26].includes(p.opcode))return;
    const all=[...(p.cards??[]),...(p.selected??[]),...(p.mandatory??[])];
    const group=node.groups?.find(g=>{
      const taken=new Set<number>();return g.every(s=>{const i=all.findIndex((c:any,n:number)=>!taken.has(n)&&this.matches(c,s));if(i<0)return false;taken.add(i);return true;});
    });
    if(!group){
      if(contract.step.card===M.accord&&contract.step.effect===0&&[15,26].includes(p.opcode)){
        const planned=node.groups?.[0]??[];
        const score=(c:Card)=>{const idx=planned.findIndex(s=>this.matches(c,s));if(idx>=0)return 1000-idx*10;return c.code===M.binder?900:c.code===M.transcode?880:c.code===M.hearts?850:c.code===M.ransom?820:c.code===M.firewall?800:700;};
        const pool=(p.cards??[]).map((c:Card,i:number)=>({c,i,v:score(c)})).sort((a:any,b:any)=>b.v-a.v||a.i-b.i);
        const min=p.min??1,max=p.max??min;
        if(p.opcode===26){const sc=(p.selected??[]).length;if(sc>=min&&p.finishable&&(sc>=max||!pool.length)){contract.cursor++;return {cancel:true};}if(!pool.length)return;if(sc+1>=max)contract.cursor++;return {indices:[pool[0].i]};}
        if(pool.length<min)return;
        const picked=pool.slice(0,Math.max(min,Math.min(max,pool.length)));
        const pickedCodes=new Set(picked.map((x:any)=>x.c.code));
        const omitted=planned.map(s=>s.card).filter(code=>!pickedCodes.has(code));
        if(this.program&&omitted.length)this.program={...this.program,goal:{...this.program.goal,field:this.program.goal.field.filter(c=>!omitted.includes(c))}};
        this.trace.push({event:'terminal_reduced',reason:'accord_revive_fallback',omitted});contract.cursor++;return {indices:picked.map((x:any)=>x.i)};
      }
      return;
    }
    if(p.opcode===26){
      const selected=p.selected??[],taken=new Set<number>();
      for(const c of selected){const i=group.findIndex((s,n)=>!taken.has(n)&&this.matches(c,s));if(i<0)return;taken.add(i);}
      if(taken.size===group.length){if(!p.finishable)return;contract.cursor++;return {cancel:true};}
      const index=p.cards.findIndex((c:any)=>group.some((s,n)=>!taken.has(n)&&this.matches(c,s)));
      if(index<0)return;if(taken.size+1===group.length)contract.cursor++;return {indices:[index]};
    }
    const indices:number[]=[],mandatory=[...(p.mandatory??[])];
    for(const s of group){const m=mandatory.findIndex(c=>this.matches(c,s));if(m>=0){mandatory.splice(m,1);continue;}
      const i=p.cards.findIndex((c:any,n:number)=>!indices.includes(n)&&this.matches(c,s));if(i<0)return;indices.push(i);}
    if(mandatory.length)return;
    if(p.opcode===15&&(indices.length<p.min||indices.length>p.max)){
      if(contract.step.card!==M.accord||contract.step.effect!==0||indices.length<p.min)return;
      const selected=indices.slice(0,p.max),omitted=indices.slice(p.max).map(i=>p.cards[i].code);
      if(this.program)this.program={...this.program,goal:{...this.program.goal,field:this.program.goal.field.filter(c=>!omitted.includes(c))}};
      this.trace.push({event:'terminal_reduced',reason:'native_linked_zone_capacity',omitted});contract.cursor++;return {indices:selected};
    }
    contract.cursor++;return {indices};
  }
  private utilityContext(frame:InteractionFrame):UtilityContext{
    const future=this.remaining.map(i=>this.program?.steps[i]).filter((s):s is MalissStep=>!!s);
    const protectedCards=new Set(future.flatMap(s=>[...(s.from==='hand'?[s.card]:[]),...s.nodes.flatMap(n=>(n.groups??[]).flat().filter(c=>['grave','monster'].includes(c.zone)).map(c=>c.card))]));
    for(const c of frame.cards)if(c.controller===0&&c.location===4&&[M.accord,M.hearts].includes(c.code as typeof M.accord))protectedCards.add(c.code);
    const hand=frame.cards.filter(c=>c.controller===0&&c.location===2);
    if(!this.normalUsed){const starter=[M.dormouse,M.rabbit,M.cat].find(code=>hand.filter(c=>c.code===code).length===1);if(starter)protectedCards.add(starter);}
    if(hand.filter(c=>c.code===M.hare).length===1)protectedCards.add(M.hare);
    const last=frame.chains.at(-1),rescue=last?.owner===1&&[73642296,73642297,73642298].includes(last.card);
    return {drawLocked:this.drollResolved,protectedCards,resolvedEnemy:this.resolvedEnemy,reservedBanishTargets:rescue?[]:this.banishTargets,
      graveDependent:hand.some(c=>c.code===M.wizard)||future.some(s=>s.nodes.some(n=>n.groups?.some(g=>g.some(c=>c.zone==='grave')))),allowExtenders:!this.cyberseOnly&&(!this.program||this.stopped||!this.remaining.length||this.program.id.startsWith('grind-')),
      banishValue:c=>[M.dormouse,M.rabbit,M.cat].includes(c.code as typeof M.cat)&&!this.used.has(`${c.code}:2`)&&frame.lp[0]>300?90:c.code===M.hearts&&!this.used.has(`${M.hearts}:1`)&&frame.lp[0]>900?80:0};
  }
  private canPayDrawTax(step:MalissStep,frame:InteractionFrame){
    if(this.drollResolved||!this.enemyTaxes.size)return true;
    const sources=malissSummonSources(step,frame);
    const cost=step.op==='summon'?summonDrawCost(this.enemyTaxes,2,true):
      summonDrawCost(this.enemyTaxes,sources);
    if(!cost)return true;
    const field=frame.cards.filter(c=>c.controller===0&&c.location===4);
    const enemy=frame.cards.filter(c=>c.controller===1&&c.location===4);
    const threatened=enemy.some(c=>(c.attack??0)>=frame.lp[0])||enemy.some(c=>
      (c.attack??0)>=2500&&publicFieldRemovalValue(c,frame.enemyUsed,{...frame,mode:'banish'})>=105);
    const removal=step.card===LITTLE_KNIGHT||step.card===86066372||step.card===M.hearts||
      step.card===M.mtp&&step.nodes.some(n=>n.purpose==='enemy-remove');
    if(threatened&&removal&&cost<=2)return true;
    const redTail=this.program?.id.startsWith('g-red-')&&frame.turn===1&&this.enemyTaxes.size===1&&
      this.enemyTaxes.has(M.maxx)&&frame.lp[0]>900&&this.program.steps.includes(step)&&
      frame.cards.some(c=>c.controller===0&&c.code===M.mirror&&[1,2,8].includes(c.location));
    if(redTail)return this.drawsGiven+cost<=4;
    const defensive=step.card===M.accord||step.card===M.ransom||step.card===M.binder||step.card===M.hearts||
      step.card===M.gwc&&frame.turnPlayer===1&&field.length<2;
    const established=field.some(c=>c.code===M.accord||c.code===M.hearts)&&frame.cards.some(c=>
      c.controller===0&&[16,32,8].includes(c.location)&&[M.ransom,M.binder,M.gwc,M.mtp,M.mirror].includes(c.code as never));
    if(established&&!defensive)return false;
    const limit=defensive?3:2;
    return this.drawsGiven+cost<=limit;
  }
  private finishMain(state:any,frame:InteractionFrame,record:(answer:any,reason:string)=>{answer:any;reason:string}){
    if(state.prompt.opcode!==11||state.turnPlayer!==0||this.chains.size)return;
    for(const step of malissSetPlans(frame)){
      const choice=this.choice(step,state.prompt);if(!choice)continue;
      this.active={step,cursor:0,placement:0,auxiliary:true};
      this.trace.push({event:'set_before_end',card:step.card,turn:state.turn});
      return record({value:choice.value},'set usable interaction before ending');
    }
    const battle=state.prompt.choices.find((c:any)=>c.label==='进入战斗阶段');
    if(battle)return record({value:battle.value},'enter battle with the retained field');
    const end=state.prompt.choices.find((c:any)=>c.label==='结束回合');
    if(end){this.trace.push({event:'end_resource_review',turn:state.turn,remaining:this.remaining.length,hand:frame.cards.filter(c=>c.controller===0&&c.location===2).map(c=>c.code),reason:'no_selected_legal_continuation'});return record({value:end.value},'reviewed resources and backrow before ending');}
  }
  answer(state:any,messages:any[]):{answer:any;reason:string}|undefined{
    state=artworkView(state);messages=artworkMessages(messages);
    if(state.turnPlayer===0&&this.ownTurn!==state.turn){
      if(this.ownTurn!==null){
        this.program=null;this.remaining=[];this.active=null;this.pending=[];this.interrupted=null;this.stopped=false;this.replans=0;this.recoveredTrigger=false;this.openingTurn=state.turn;
        this.trace.push({event:'next_own_turn',turn:state.turn,reason:'replan_from_surviving_resources'});
      }this.ownTurn=state.turn;
    }
    for(const c of state.cards??[])if(c.controller===0){if(c.race!==undefined)this.races.set(c.code,c.race);if(c.attribute!==undefined)this.attributes.set(c.code,c.attribute);}
    this.observe(messages);const original=state.prompt;
    if(!original||original.player!==0||original.retry||original.id===this.handled)return;
    if([11,12,16].includes(original.opcode)){
      const p={...original};
      if(p.opcode===12)p.card=effectCard(original,state.cards);
      else p.choices=p.choices?.map((choice:any)=>['发动','连锁发动'].includes(choice.label)?
        {...choice,card:effectCard(choice,state.cards)}:choice);
      state={...state,prompt:p};
    }
    const p=state.prompt;
    const record=(answer:any,reason:string)=>{this.handled=p.id;this.decisions.push({prompt:p.id,opcode:p.opcode,answer,reason});return {answer,reason};};
    // An unowned upper link must not borrow a lower contract for its cost or target.
    let contract=this.resolving!==null?this.chains.get(this.resolving)?.contract:
      this.chains.size?[...this.chains.values()].at(-1)?.contract:
      (this.openingTurn===null||state.turn===this.openingTurn||this.active?.auxiliary?this.active:null);
    const quick = this.cardPolicy.answer(state, messages);
    const planned = p.opcode === 15 && !contract?.cancelled ? contract?.step.nodes[contract.cursor]?.purpose : undefined;
    // The route selector records the paid attribute and advances from cost to destruction.
    if (quick && planned !== 'access-cost') {
      if (contract && planned && 'indices' in quick.answer &&
          (contract.step.card === 86066372 && ['access-boost', 'enemy-remove'].includes(planned) ||
           contract.step.card === LITTLE_KNIGHT && planned.startsWith('little-knight-'))) contract.cursor++;
      return record(quick.answer, quick.reason);
    }
    const cards=state.cards.filter((c:Card)=>c.controller===0);
    const publicCards=state.cards.map((c:Card)=>({...c,equippedTo:this.equips.get(`${c.controller}:${c.location}:${c.sequence}`)}));
    const frame:InteractionFrame={cards:publicCards,used:this.used,enemyUsed:this.enemyUsed,chains:[...this.chains.values()].filter(c=>!c.negated),
      turnPlayer:state.turnPlayer,phase:state.phase??0,turn:state.turn,lp:state.lp??[8000,8000],hint:this.hint,
      impermColumns:this.impermColumns,directAttackLocked:this.directAttackLocked,drawLocked:this.drollResolved,
      ownDrawTax:this.ownDrawTax,earthLightWindLocked:this.earthLightWindLocked,banishLocked:this.banishLocked};
    const battleBoard=frame.cards.filter(c=>c.location===4);
    const enemies=battleBoard.filter(c=>c.controller===1);
    const attackKey=(c:Card)=>`${state.turn}:${c.code}:${c.sequence}:${battleBoard.map(x=>
      [x.controller,x.code,x.sequence,x.position,x.attack,x.defense].join(':')).join('|')}`;
    const battleValue=(a:InteractionFrame['cards'][number],b:InteractionFrame['cards'][number])=>{
      if(b.code===47172959&&((b.position??1)&5)&&!((b.status??0)&1))return -1;
      const equal=!!((b.position??1)&1)&&(a.attack??0)===(b.attack??0);
      if(equal&&publicFieldRemovalValue(b,frame.enemyUsed,{...frame,mode:'destroy'})<
          (a.code===M.hearts||a.code===M.accord||a.code===86066372?130:80))return -1;
      if(!((b.position??1)&5)&&(a.attack??0)<1800)return -1;
      return publicBattleAttackValue(a,b,{cards:frame.cards});
    };
    if(p.opcode===11&&malissBattleLethal(frame)){
      const battle=p.choices.find((x:any)=>x.label==='进入战斗阶段');
      if(battle)return record({value:battle.value},'enter battle for visible lethal damage');
    }
    if(p.opcode===10){
      this.battleAttacker=null;
      const attacks=p.choices.filter((x:any)=>x.label==='攻击'&&x.card&&!this.declinedAttacks.has(attackKey(x.card)))
        .map((choice:any)=>{
          const body={...choice.card,...battleBoard.find(c=>c.controller===0&&c.sequence===choice.card.sequence)};
          const direct=!this.directAttackLocked&&(choice.card.direct||!enemies.length);
          const damage=direct?body.attack??0:Math.max(0,...enemies.map(c=>
            ((c.position??1)&1)&&battleValue(body,c)>0?(body.attack??0)-(c.attack??0):0));
          const score=damage>=frame.lp[1]?10000+damage:direct?damage:
            enemies.some(c=>battleValue(body,c)>0)?body.attack??0:-1;
          return {choice,body,score};
        }).sort((a:any,b:any)=>b.score-a.score);
      if(attacks[0]?.score>0){this.battleAttacker=attacks[0].body;return record({value:attacks[0].choice.value},'battle: select a safe attack or lethal direct damage');}
      const end=p.choices.find((x:any)=>x.label==='进入主要阶段 2')??p.choices.find((x:any)=>x.label==='结束回合');
      if(end)return record({value:end.value},'battle: no remaining safe declaration');
      const required=publicRequiredAttack<{label:string;value:number;card?:InteractionFrame['cards'][number]}>(p.choices,o=>attacks.find((x:any)=>x.choice===o)?.score??-1000);
      if(required){
        this.battleAttacker=attacks.find((x:any)=>x.choice===required)?.body??required.card;
        return record({value:required.value},'battle: native attack requirement');
      }
    }
    if(p.opcode===15&&this.battleAttacker&&(this.hint===549||p.cancelable)&&
        isBattleAttackTargetPrompt(state.turnPlayer===0,!!(frame.phase&0xf8),this.chains.size,p.min,p.max,p.cards)){
      const attacker=this.battleAttacker;
      const targets=p.cards.map((c:Card,i:number)=>({c:{...c,...enemies.find(x=>x.sequence===c.sequence)},i}));
      const ranked=targets.map(({c,i}:any)=>({i,score:battleValue(attacker,c),
        damage:((c.position??1)&1)?(attacker.attack??0)-(c.attack??0):0}))
        .sort((a:any,b:any)=>Number(b.score>0&&b.damage>=frame.lp[1])-Number(a.score>0&&a.damage>=frame.lp[1])||b.score-a.score);
      this.battleAttacker=null;
      if(ranked[0].score<=0&&p.cancelable){
        this.declinedAttacks.add(attackKey(attacker));
        this.trace.push({event:'unsafe_attack_cancelled',turn:state.turn});
        return record({cancel:true},'battle: no safe native target');
      }
      return record({indices:[ranked[0].i]},'battle: choose among legal native targets');
    }
    if(cards.some((c:Card)=>c.location===4&&c.sequence===6)&&!cards.some((c:Card)=>c.location===4&&c.sequence===5))this.mirrored=true;
    if(contract&&!contract.cancelled&&contract.cursor<contract.step.nodes.length&&[13,14,15,20,23,26,142].includes(p.opcode)){
      // Other chained activations can ask their own target before Mirror's
      // banish resolves. Let the owning host effect handle that foreign pool.
      const purpose=contract.step.nodes[contract.cursor].purpose;
      if(contract.step.card===M.mirror&&p.opcode===15&&purpose==='mirror-cost'&&
        !p.cards.every((c:Card)=>c.controller===0&&[2,4].includes(c.location)&&[M.dormouse,M.rabbit,M.cat,M.hare,M.hearts,M.binder,M.ransom].includes(c.code as typeof M.cat)))return;
      const answer=this.selection(contract,contract.step.nodes[contract.cursor],p,state.cards.filter((c:Card)=>c.controller===1&&[4,8].includes(c.location)).length,frame);
      if(answer)return record(answer,'reviewed Maliss selector');this.pause('selector_unavailable');return;
    }
    if(contract&&!contract.cancelled&&p.opcode===13&&contract.step.card===M.cat&&contract.step.effect===0){
      return record({value:Number(!this.drollResolved)},'Cheshire Cat optional draw confirmation');
    }
    if(contract&&[18,24].includes(p.opcode)){
      const own=p.places.map((c:any,i:number)=>({c,i})).filter(({c}:any)=>c.controller===0);
      const base=contract.step.places?.[contract.placement]??contract.step.places?.[0];
      const orient=(n:number)=>this.mirrored&&!contract?.step.physicalPlaces?(n===5?6:n===6?5:4-n):n;
      let place=base===undefined?undefined:orient(base);
      if(!contract.step.physicalPlaces&&contract.step.op==='special_summon'&&contract.step.from==='extra'&&base===5&&!own.some(({c}:any)=>c.location===4&&c.sequence===place)){
        const alternate=place===5?6:5;
        if(own.some(({c}:any)=>c.location===4&&c.sequence===alternate)){
          this.mirrored=alternate===6;place=alternate;this.trace.push({event:'route_orientation',extraZone:alternate});
        }
      }
      const reserved=new Set(this.remaining.map(i=>this.program?.steps[i]).filter((s):s is MalissStep=>!!s&&s.card===M.transcode&&s.op==='activate'&&s.effect===0).flatMap(s=>s.places??[]).map(orient));
      const rank=(c:any)=>(c.location===8&&this.impermColumns.has(c.sequence)?-1000:0)+(contract?.auxiliary||this.program?.id.startsWith('grind-')?interactionPlacement(contract!.step.card,c,frame):0)+(c.location===4&&c.sequence===place?100:c.location===4&&c.sequence>=5?20:c.location===4&&reserved.has(c.sequence)?-10:0);
      own.sort((a:any,b:any)=>rank(b.c)-rank(a.c));
      if(own.length<Math.max(1,p.count)){this.pause('placement_unavailable');return;}
      contract.placement++;return record({indices:own.slice(0,Math.max(1,p.count)).map((x:any)=>x.i)},'reviewed Link arrow placement');
    }
    if(contract&&p.opcode===19){const c=p.choices.find((c:any)=>c.value===1)??p.choices.find((c:any)=>c.value===4);if(c)return record({value:c.value},'legal face-up position');}
    if(p.opcode===21)return record({indices:malissSortChain(p.cards)},'reviewed simultaneous trigger order');
    if(contract&&p.opcode===25)return record({indices:p.cards.map((_:any,i:number)=>i)},'native ordering');
    if(contract&&p.opcode===26&&p.finishable&&contract.cursor>=contract.step.nodes.length)return record({cancel:true},'native material confirmation');
    // Side reactions preserve all lower resolving contracts. A disrupted route
    // cannot suppress a legal banish trigger or an already established guard.
    const ready=this.program?this.readySteps():[];
    const issueSide=(step:MalissStep,reason:string,origin:string)=>{
      const choice=this.choice(step,p);if(!choice||!this.canPayDrawTax(step,frame))return;
      if(step.from==='spell'&&p.choices?.length){
        const source=p.choices.find((x:any)=>x.value===choice.value)?.card;
        if(source&&this.impermColumns.has(source.sequence??-1))return;
      }
      contract={step,cursor:0,placement:0,auxiliary:true};this.active=contract;this.pending.push(contract);this.used.add(malissEffectKey(step));
      this.trace.push({event:'issued',index:-1,step:step.id,op:step.op,card:step.card,effect:step.effect,from:step.from,auxiliary:true,turn:state.turn});
      this.trace.push({event:'interaction_activated',card:step.card,effect:step.effect,turn:state.turn,reason,origin,against:frame.chains.at(-1)});
      return record({value:choice.value},reason);
    };
    const sharedCounterWindow=p.opcode===16&&frame.chains.at(-1)?.owner===1;
    if(sharedCounterWindow){const plan=malissCounterPlan(frame,step=>this.choice(step,p));if(plan){const answer=issueSide(plan.step,plan.reason,plan.origin);if(answer)return answer;}}
    if([11,12,16].includes(p.opcode))for(const plan of utilityPlans(frame,this.utilityContext(frame))){
      if([DRAW_HAND_TRAPS.droll,DRAW_HAND_TRAPS.fuwalos,DRAW_HAND_TRAPS.purulia,DRAW_HAND_TRAPS.nyalus].includes(plan.card as never)||
        sharedCounterWindow&&isMalissSharedCounter(plan.card))continue;
      const from=({2:'hand',4:'monster',8:'spell',16:'grave'} as const)[plan.location as 2|4|8|16];
      const step=utilityStep(plan.card,from,plan.effect,plan.selectors.map(purpose=>({op:'interaction',purpose})));
      step.allowZero=true;if([4,16].includes(plan.location))step.window='trigger';
      const answer=issueSide(step,plan.reason,'shared-utility');if(answer)return answer;
    }
    // Magnamhut's registered End Phase effect has no new chain contract.
    if(p.opcode===15&&!contract&&this.used.has('33854624:1')&&state.phase===512&&p.cards?.length&&p.cards.every((c:Card)=>c.controller===0&&[1,16].includes(c.location))){
      const answer=utilitySelection(p,'utility-dragon-search',frame,this.utilityContext(frame));if(answer)return record(answer.answer,'shared-utility: delayed dragon search');
    }
    // The native offer supplies the legal post-draw timing, including an
    // empty chain window. Never try to chain Droll directly to Maxx C.
    if(p.opcode===16&&state.turnPlayer===0&&this.enemyTaxes.has(M.maxx)&&!this.drollResolved&&!this.earthLightWindLocked&&!this.used.has('94145021:0')){
      const answer=issueSide(utilityStep(94145021,'hand'),'锁鸟结算后封住 G 抽牌，继续不依赖检索的展开','maxx-c-droll');
      if(answer)return answer;
    }
    if([11,12,16].includes(p.opcode))for(const plan of handtrapPlans(frame)){
      if(sharedCounterWindow&&isMalissSharedCounter(plan.step.card))continue;
      if(plan.step.card===34267821&&this.earthLightWindLocked)continue;
      const answer=issueSide(plan.step,plan.reason,plan.origin);if(answer)return answer;
    }
    const offeredEffects:EffectCard[]=p.opcode===12?(p.card?[p.card]:[]):
      p.opcode===16?(p.choices??[]).filter((c:any)=>c.label==='连锁发动'&&c.card).map((c:any)=>c.card):[];
    if(offeredEffects.length&&!ready.some(s=>this.choice(s,p))){
      for(const card of offeredEffects){
        const next=this.program?.steps[this.remaining[0]],needed=next?.from==='monster'&&next.card===card.code||
          next?.nodes.some(n=>n.groups?.some(g=>g.some(s=>s.card===card.code&&s.zone==='monster')));
        // A planned, funded line may intentionally leave a cost-banished pawn
        // unused. Recover unexpected removal without spending LP and zones on
        // every optional extra body while an intact line is already running.
        if(state.turn<=2&&state.turnPlayer===0&&this.program&&this.remaining.length>0&&!this.program.id.startsWith('grind-')&&!this.stopped&&!this.interrupted&&!needed)continue;
        const step=malissBanishTrigger(card,this.used,cards);if(!step||!this.canPayDrawTax(step,frame))continue;
        const choice=this.choice(step,p);if(!choice)continue;
        contract={step,cursor:0,placement:0,auxiliary:true};this.active=contract;this.pending.push(contract);this.used.add(malissEffectKey(step));
        if(this.program)this.remaining=this.remaining.filter(i=>malissEffectKey(this.program!.steps[i])!==malissEffectKey(step)||this.program!.steps[i].op!=='activate');
        this.recoveredTrigger=true;
        this.trace.push({event:'issued',index:-1,step:step.id,op:step.op,card:step.card,effect:step.effect,from:step.from,auxiliary:true});
        this.trace.push({event:'unexpected_banish_trigger',card:step.card,effect:step.effect,turn:state.turn});
        return record({value:choice.value},'recover a legal unexpected Maliss banish trigger');
      }
    }
    if([12,16].includes(p.opcode)&&(offeredEffects.some(c=>c.code===LITTLE_KNIGHT)||state.turnPlayer===1||state.turn>=3||!this.program||this.stopped||!this.remaining.length||this.program?.id.startsWith('grind-'))&&!ready.some(s=>this.choice(s,p))){
      for(const c of offeredEffects){
        if(c.description===undefined)continue;
        const effect=p.opcode===12&&c.description===221?(c.location===32?(c.code===M.hearts||c.code===M.mirror?1:2):c.code===M.backup||c.code===M.firewall?1:0):
          c.description-c.code*16;
        const plan=triggeredInteraction(frame,c,effect);if(plan){const answer=issueSide(plan.step,plan.reason,plan.origin);if(answer)return answer;}
      }
    }
    if(this.enemyTaxes.has(M.maxx)&&!this.drollResolved&&p.opcode===11&&state.turnPlayer===0&&!this.chains.size){
      const birdInHand=!this.earthLightWindLocked&&!this.used.has('94145021:0')&&cards.some((c:Card)=>c.code===94145021&&c.location===2);
      // A legal held Droll needs the opponent's first draw before it can act.
      if(!birdInHand||this.drawsGiven>0){
        const funded=maxxCCompromise(frame,this.normalUsed,this.earthLightWindLocked,this.summonsUnderMaxxC);
        const mirrorHeld=cards.some((c:Card)=>c.code===M.mirror&&[2,8].includes(c.location));
        // Already-held Mirror removes the main reason to pay extra G draws
        // for Ransom. Preserve a funded defensive board and next-turn engine.
        const nextStarter=cards.some((c:Card)=>c.location===2&&[M.dormouse,M.rabbit,M.hare,M.underground].includes(c.code as typeof M.rabbit));
        const mirrorBody=cards.some((c:Card)=>c.location===4&&[M.dormouse,M.rabbit,M.cat,M.hare,M.ransom,M.binder,M.hearts].includes(c.code as typeof M.rabbit));
        if(mirrorHeld&&mirrorBody&&!this.used.has(`${M.mirror}:0`)&&nextStarter&&funded.stop&&funded.answers>=2){
          this.trace.push({event:'maxx_c_compromise',turn:state.turn,summons:this.summonsUnderMaxxC,reason:'mirror_already_funded_with_followup'});
          const next=this.readySteps().find(s=>this.choice(s,p));
          if(!next||malissSummonSources(next,frame).length||next.op==='summon')return this.finishMain(state,frame,record);
        }
        if(malissRedReady(cards,this.used,state.lp[0])){
          this.trace.push({event:'maxx_c_compromise',turn:state.turn,summons:this.summonsUnderMaxxC,reason:'ransom_mirror_opponent_turn_engine'});
          return this.finishMain(state,frame,record);
        }
        const red=malissRedCompromise(cards,this.used,this.normalUsed).find(r=>this.usable(r,cards)&&
          r.steps.every(s=>this.canPayDrawTax(s,frame))&&this.choice(r.steps[0],p));
        if(red&&red.id!==this.program?.id&&this.replans<32){this.install(red,state,cards,'resolved_maxx_c_ransom_mirror');return this.answer(state,messages);}
        // Finish an already selected red bridge before evaluating fallback stops.
        if(!this.program?.id.startsWith('g-red-')||this.stopped||!this.remaining.length){
          const compromise=maxxCCompromise(frame,this.normalUsed,this.earthLightWindLocked,this.summonsUnderMaxxC);
          if(compromise.stop){this.trace.push({event:'maxx_c_compromise',turn:state.turn,summons:this.summonsUnderMaxxC,...compromise});return this.finishMain(state,frame,record);}
        }
      }
    }
    if([11,16].includes(p.opcode)){
      for(const plan of interactionPlans(frame)){
        if(sharedCounterWindow&&isMalissSharedCounter(plan.step.card))continue;
        if(state.turn<=2&&state.turnPlayer===0&&![M.accord,M.mirror,M.firewall,LITTLE_KNIGHT].includes(plan.step.card as never)&&!this.stopped&&!this.interrupted&&!this.program?.id.startsWith('grind-')&&this.program?.id!=='preserve-current-terminal')continue;
        const answer=issueSide(plan.step,plan.reason,plan.origin);if(answer)return answer;
      }
    }
    if(state.turnPlayer!==0){
      if(p.opcode===12&&p.card?.code===LITTLE_KNIGHT)return record({value:0},'preserve S:P without a worthwhile target');
      const known=(code:number)=>[M.ash,M.maxx,M.imperm,27204311,24224830,94145021,42141493,84192580,87126721,LITTLE_KNIGHT].includes(code);
      if(p.opcode===16&&!p.forced&&offeredEffects.length&&offeredEffects.every(c=>c.description!==undefined&&known(c.code)))
        return record({value:-1},'reserve known interruption for a funded window');
      return;
    }
    if(state.turn>=3&&p.opcode===11&&!this.chains.size&&(!this.program||!this.remaining.length||this.stopped)){
      const next=malissGrindPrograms(frame,this.normalUsed).find(r=>this.usable(r,cards)&&this.choice(r.steps[0],p)&&this.canPayDrawTax(r.steps[0],frame));
      if(next&&this.replans<32){this.install(next,state,cards,'grind_preserves_starters_and_interaction');}
      else if(this.continueFrom(state,cards,'later_turn_bridge'))return this.answer(state,messages);
      else return this.finishMain(state,frame,record);
    }
    if(this.openingTurn!==null&&state.turn>this.openingTurn)return;
    if(this.recoveredTrigger&&p.opcode===11&&!this.chains.size){
      if(this.continueFrom(state,cards,'replan_after_unexpected_banish'))return this.answer(state,messages);
      this.recoveredTrigger=false;this.pause('recovered_banish_no_reviewed_tail');
    }
    // The shape, not a replay identity, selects a protection bridge. All cards
    // needed for the later body replacement are checked by usable().
    if(state.turn<=2&&p.opcode===11&&state.turnPlayer===0&&!this.chains.size&&this.replans<8){
      const tactical=malissContinuations({cards,used:this.used,normalUsed:this.normalUsed}).find(r=>
        (r.id.startsWith('continue-lingu-')||r.id==='continue-ransom-decoder-shield')&&r.id!==this.program?.id&&this.usable(r,cards)&&this.choice(r.steps[0],p));
      if(tactical){this.install(tactical,state,cards,'starter_and_protection_planned_together');return this.answer(state,messages);}
    }
    if(this.stopped&&[11,12,16].includes(p.opcode))this.continueFrom(state,cards,'resume_after_stopped_route');
    if(p.opcode===11&&state.turnPlayer===0&&(this.stopped||!this.program||this.remaining.length===0)&&cards.some((c:Card)=>c.code===M.wicked&&c.location===4)){
      const exit=malissWicckidExits(cards,this.used,this.normalUsed,this.nonCyberseSummoned,this.earthLightWindLocked)
        .find(r=>this.usable(r,cards)&&this.choice(r.steps[0],p)&&r.steps.every(s=>this.canPayDrawTax(s,frame)));
      if(exit&&this.replans<8){
        this.replans++;this.program=exit;this.remaining=exit.steps.map((_,i)=>i);this.active=null;this.pending=[];this.interrupted=null;this.stopped=false;
        this.trace.push({event:'safety_replanned',program:exit.id,reason:'do_not_leave_low_attack_battle_indestructible_wicckid'});
      }else if(!this.trace.some(t=>t.event==='unsafe_wicckid_unavoidable'))this.trace.push({event:'unsafe_wicckid_unavoidable',reason:'no_reviewed_legal_exit',turn:state.turn});
    }
    if(this.stopped){if(this.shortContinue(state,cards,frame))return this.answer(state,messages);if(p.opcode===11)return this.finishMain(state,frame,record);return;}
    if(this.interrupted&&!this.chains.size){
      // Replan from the settled board, never from a transient negation packet.
      const interruption=this.interrupted;
      const candidates=this.program&&this.replans<8?malissRecoveryCandidates({cards,failed:interruption.step,program:this.program,
        remaining:this.remaining.map(i=>this.program!.steps[i]),used:this.used}):[];
      const strong=candidates.filter(r=>r.goal.field.includes(M.accord)&&r.goal.field.includes(M.binder));
      // A settled chain still offers fast-effect windows before Main Phase.
      // Keep a funded normal-speed bridge rather than choosing an empty
      // preserve-field fallback just because it needs the next main window.
      const recovery=strong.find(r=>this.usable(r,cards));
      if(!recovery&&this.continueFrom(state,cards,'continue_after_'+interruption.reason))return this.answer(state,messages);
      const fallback=recovery??candidates.find(r=>this.usable(r,cards));
      if(!fallback&&[12,16].includes(p.opcode)){
        if(p.opcode===16&&!p.forced)return record({value:-1},'wait for a legal continuation window');
        if(p.opcode===12)return record({value:0},'decline unrelated trigger before replanning');
      }
      if(!fallback){
        this.interrupted=null;
        if(this.shortContinue(state,cards,frame))return this.answer(state,messages);
        this.pause('no_reviewed_recovery_after_'+interruption.reason);
        if(p.opcode===11&&cards.some((c:Card)=>c.code===M.wicked&&c.location===4))return this.answer(state,messages);
        if(p.opcode===11)return this.finishMain(state,frame,record);
        return;
      }
      this.interrupted=null;this.replans++;this.program=fallback;this.remaining=fallback.steps.map((_,i)=>i);this.active=null;this.pending=[];
      this.trace.push({event:'replanned',reason:interruption.reason,negatedStep:interruption.step.id,program:fallback.id,
        retainedCost:[M.mtp,M.tb].includes(interruption.step.card as typeof M.mtp)&&cards.some((c:Card)=>c.code===M.dormouse&&c.location===32)?{card:M.dormouse,location:32}:undefined,
        usedEffects:[...this.used],hand:cards.filter((c:Card)=>c.location===2).map((c:Card)=>c.code)});
    }
    if(!this.program&&!this.banishLocked&&p.opcode===11&&state.turnPlayer===0&&!cards.some((c:Card)=>c.location===4)){
      const covered=new Set(this.coverage().filter(p=>!p.missing.length).map(p=>p.id));
      this.program=this.catalog().find(prog=>(!this.programId||this.programId===prog.id)&&covered.has(prog.id)&&
        (!this.normalUsed||!prog.steps.some(s=>s.op==='summon'))&&prog.opening.every(code=>cards.some((c:Card)=>c.code===code&&c.location===2))&&
        this.usable(prog,cards)&&this.choice(prog.steps[0],p))??null;
      if(this.program){this.openingTurn=state.turn;this.remaining=this.program.steps.map((_,i)=>i);this.trace.push({event:'selected',program:this.program.id,sourceIds:this.program.sourceIds});}
    }
    if(!this.program){
      if(p.opcode===12&&p.card?.code===LITTLE_KNIGHT)return record({value:0},'preserve S:P without a worthwhile target');
      if(p.opcode===11&&this.continueFrom(state,cards,'unsupported_opening_has_resource_bridge'))return this.answer(state,messages);
      // A native-offered Hare activation is a real empty-field starter even
      // when no complete reference recipe matches. Keep normal-summon preflight.
      const emptyHare=!cards.some((c:Card)=>c.location===4)&&!!this.choice(R.a('hare','hand'),p);
      if((this.coverage().every(r=>r.missing.length>0)||emptyHare||this.normalUsed||this.earthLightWindLocked||this.banishLocked||cards.some((c:Card)=>c.location===4)&&!cards.some((c:Card)=>c.location===4&&c.code===M.accord))&&this.shortContinue(state,cards,frame))return this.answer(state,messages);
      const offered=(p.choices??[]).filter((c:any)=>c.card);
      if(state.turnPlayer===0&&state.phase<4&&p.opcode===16&&!p.forced&&offered.length&&offered.every((c:any)=>c.card.controller===0&&c.card.code===23434538))
        return record({value:-1},'retain Maxx C during own opening draw/standby');
      if(p.opcode===20&&p.cards?.length){const ids=solveWeightedTribute(p.cards,p.min??1,p.max);if(ids)return record({indices:ids},'select weighted tribute materials');if(p.cancelable)return record({cancel:true},'cancel unpayable tribute');}
      if(p.opcode===23){const ids=solveSelectSum(p);if(ids)return record({indices:ids},'select legal SELECT_SUM materials');}
      if(p.opcode===11)return this.finishMain(state,frame,record);
      return;
    }
    // A negated upper chain link does not cancel lower own effects. Finish
    // their real selectors before rebuilding the continuation at chain end.
    if(this.interrupted){
      if(p.opcode===16&&!p.forced)return record({value:-1},'wait for the interrupted chain to settle');
      return;
    }
    while(this.remaining.length){
      const step=this.program.steps[this.remaining[0]];
      if(step.skipIfSet&&cards.some((c:Card)=>c.code===step.skipIfSet&&c.location===8)){
        this.trace.push({event:'trap_already_set',step:step.id});this.remaining.shift();continue;
      }
      if(this.alreadyHeld(step,cards)){
        this.trace.push({event:'search_already_held',step:step.id});this.remaining.shift();continue;
      }break;
    }
    for(const step of this.readySteps()){
      const index=this.program.steps.indexOf(step),choice=this.choice(step,p);if(!choice||!this.canPayDrawTax(step,frame))continue;
      if(step.card===M.hare&&step.from==='hand'&&step.effect===0){
        const cost=step.nodes.find(n=>n.op==='select');
        if(cost&&!cost.groups?.some(g=>g.every(s=>cards.some((c:Card)=>this.matches(c,s)))))continue;
      }
      contract={step,cursor:0,placement:0};this.active=contract;if(step.op==='activate')this.pending.push(contract);
      if(step.op==='activate')this.used.add(malissEffectKey(step));
      if(step.op==='summon')this.normalUsed=true;
      this.remaining=this.remaining.filter(i=>i!==index);this.trace.push({event:'issued',index,step:step.id,op:step.op,card:step.card,effect:step.effect,from:step.from});return record({value:choice.value},'reviewed Maliss action');
    }
    if(p.opcode===11){
      if(this.remaining.length){
        if(this.readySteps().some(step=>this.choice(step,p)&&!this.canPayDrawTax(step,frame))){
          this.trace.push({event:'draw_tax_compromise',taxes:[...this.enemyTaxes],drawsGiven:this.drawsGiven});
          return this.finishMain(state,frame,record);
        }
        if(this.continueFrom(state,cards,'next_action_unavailable'))return this.answer(state,messages);
        if(!cards.some((c:Card)=>c.code===M.wicked&&c.location===4)&&this.shortContinue(state,cards,frame))return this.answer(state,messages);
        this.pause('next_action_unavailable');
        if(cards.some((c:Card)=>c.code===M.wicked&&c.location===4))return this.answer(state,messages);
        return this.finishMain(state,frame,record);
      }
      if(this.program.id==='continue-lingu-wizard-bridge'&&this.continueFrom(state,cards,'guard_outcome_selects_tail'))return this.answer(state,messages);
      if(this.program.id.startsWith('grind-')||this.program.id.startsWith('wicckid-exit-')||this.program.id==='preserve-current-terminal')if(this.shortContinue(state,cards,frame))return this.answer(state,messages);
      return this.finishMain(state,frame,record);
    }
    if(p.opcode===16&&!p.forced)return record({value:-1},'no reviewed response in this window');
    if(p.opcode===12)return record({value:0},'decline optional effect outside this route');
    if(p.opcode===20&&p.cards?.length){const ids=solveWeightedTribute(p.cards,p.min??1,p.max);if(ids)return record({indices:ids},'select weighted tribute materials');if(p.cancelable)return record({cancel:true},'cancel unpayable tribute');}
    if(p.opcode===23){const ids=solveSelectSum(p);if(ids)return record({indices:ids},'select legal SELECT_SUM materials');}
  }
}

