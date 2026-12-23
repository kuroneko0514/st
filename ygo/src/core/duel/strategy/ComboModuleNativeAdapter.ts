import { artworkView, artworkMessages } from './SharedArtwork.ts';
import type {ComboFeedback,ComboFrame,ComboModule,ComboScheduling} from './ComboModuleContracts.ts';
import {comboOpponentDrawEffects} from './ComboModuleContracts.ts';
import {ComboModuleExecutor} from './ComboModuleExecutor.ts';
import {ComboPublicKnowledge} from './ComboPublicKnowledge.ts';
import {ComboBattleObserver} from './ComboBattleObserver.ts';
import {ComboOpponentExtraSummon} from './ComboOpponentExtraSummon.ts';
import {comboMatches} from './ComboModuleRules.ts';

/** The native snapshot lists masked Hand slots. Only their public count is
 * used; this helper never reads their identities, parameters or positions. */
export function comboPublicOpponentHandCount(snapshot:ComboFrame['cards']):number{
  return snapshot.filter(c=>c.controller===1&&c.location===2).length;
}

/** Supplement a known own-card query with face-up monster stats,
 * own Hand attributes and own Hand/Deck types. */
export function comboOwnObservedCards(own:ComboFrame['cards'],snapshot:ComboFrame['cards']):ComboFrame['cards']{
  return own.map(c=>{
    const hand=c.location===2;
    const deck=c.location===1;
    if(c.controller!==0||!hand&&!deck&&(c.location!==4||!((c.position??0)&5)))return {...c};
    const matches=snapshot.filter(x=>x.controller===0&&x.location===c.location&&x.sequence===c.sequence&&x.code===c.code&&
      (hand||deck||!!((x.position??0)&5)));
    if(matches.length!==1)return {...c};
    if(hand||deck){
      const {type,alias,attribute}=matches[0];
      return {...c,
        ...(Number.isSafeInteger(type)&&type!>0&&type!<=0xffffffff?{type}:{}),
        ...(hand&&Number.isInteger(attribute)&&attribute!>0&&attribute!<=0x7f?{attribute}:{}),
        ...(deck&&Number.isSafeInteger(alias)&&alias!>=0?{alias}:{}),
      };
    }
    const {level,defense}=matches[0];
    return {...c,
      ...(Number.isInteger(level)&&level!>=0&&level!<=255?{level}:{}),
      ...(Number.isInteger(defense)&&defense!>=0?{defense}:{}),
    };
  });
}

export function comboOwnOverlayCards(input:ComboFrame['cards']):ComboFrame['cards']{
  const cards=[...input];
  for(const host of input)if(host.controller===0&&host.location===4)host.overlays?.forEach((code,index)=>{
    if(Number.isSafeInteger(code)&&code>0&&!cards.some(c=>c.controller===0&&(c.location&128)!==0&&c.sequence===host.sequence&&c.position===index))cards.push({code,controller:0,location:132,sequence:host.sequence,position:index});
  });
  return cards;
}

/** MOVE evidence carries only information available after the transition.
 * Private enemy endpoints are anonymous; own Deck positions are not exposed. */
export function comboObservedMove(bytes:Uint8Array):{from:ComboFrame['cards'][number];to:ComboFrame['cards'][number]}|undefined{
  if(bytes.length<17||bytes[0]!==50||bytes[5]>1||bytes[9]>1)return;
  const code=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(1,true)&0x7fffffff;
  const endpoint=(at:number)=>{
    const controller=bytes[at],location=bytes[at+1],position=bytes[at+3];
    const privateZone=[1,2,64].includes(location),publicOther=location===16||[4,8,32].includes(location)&&!!(position&5);
    return {code:controller===1&&!publicOther?0:code,controller,location,position,
      sequence:location===1||controller===1&&privateZone?-1:bytes[at+2]};
  };
  return {from:endpoint(5),to:endpoint(9)};
}

/** Opt-in bridge for the existing raw core protocol. The host still supplies
 * viewer-relative resource/restriction facts and handles unrelated prompts. */
export class ComboModuleNativeAdapter {
  readonly executor:ComboModuleExecutor;
  private readonly publicKnowledge=new ComboPublicKnowledge();
  private readonly extraSummons?:ComboOpponentExtraSummon;
  private readonly battle=new ComboBattleObserver();
  private cursor=0;private chains=new Map<number,string>();
  private chainFacts=new Map<number,NonNullable<ComboFrame['resolvingEffect']>>();
  private chainSerial=0;private resolvingEffect?:ComboFrame['resolvingEffect'];
  private chainTop?:ComboFrame['chainTop'];
  private constructingLink?:number;
  private nativeRestrictions=new Set<string>();
  private negatedRestrictionLinks=new Set<number>();
  private restrictionSolving?:number;
  publicChainTop():ComboFrame['chainTop'] {return this.chainTop?{...this.chainTop}:undefined;}
  /** Reviewed lingering effects observed resolving, independent of the card
   * subsequently leaving its GY. Never inferred from a Hand identity or offer. */
  publicNativeLocks():string[] {return [...this.nativeRestrictions];}
  publicOpponentExtraSummon(cards:ComboFrame['cards']):boolean|undefined {return this.extraSummons?.present(cards);}
  /** The latest own activation owns its construction costs/targets, including
   * core variants that announce CHAINING before asking for those selections.
   * CHAIN_SOLVING ends this ownership; an older pending link cannot borrow it. */
  constructionPrompt():string|undefined {
    const action=this.action;
    return action?.kind==='activate'&&this.resolvingPromptId===undefined&&!this.resolvingEffect&&
      this.executor.pendingPrompts().includes(action.id)&&(![...this.chains.values()].includes(action.id)||
        this.constructingLink!==undefined&&this.chains.get(this.constructingLink)===action.id)?action.id:undefined;
  }
  private action?:{id:string;kind:string;code?:number;description?:number;phase?:number;unchainedEndReturn?:true;unchainedEndSet?:number;unchainedEndBanish?:number;unchainedEndHandDiscard?:true;unchainedPhaseSummon?:number;standbySummonMove?:ReturnType<typeof comboObservedMove>;unchainedHandSearch?:{target:number;phase:number};instance?:ComboFrame['cards'][number]};
  private previousOwnSelectionHint?:number;
  private nativeEndReturnHint?:number;
  private lastEndSelectionCardHint?:number;
  private randomEndHandSelectionPrompt?:string;
  private nativeEndSelectionHint?:number;
  private feedback:ComboFeedback[]=[];
  private chainOpen=false;
  private resolvingPromptId?:string|null;
  private ownSpecials=false;private specialPending=false;
  private normalCompletionId?:string;private specialCompletionId?:string;
  private summonEvent?:ComboFrame['summonEvent'];
  /** A summon inside a resolving chain opens its delayed trigger window only
   * after that chain ends. Keep it through exactly that first chain end. */
  private delayedSummon=false;
  private readonly observeMoves:boolean;
  private resolvingMoves?:{from:ComboFrame['cards'][number];to:ComboFrame['cards'][number]}[];
  private batch?:{id:string;size:number;cards:ComboFrame['cards'][number][];seen:Set<number>;waiting:ComboFrame['cards'][number][]};
  private summonPending=new Map<'normal'|'special'|'flip',ComboFrame['cards'][number][]>();
  private steps:Map<string,ComboModule['steps'][number]>;
  constructor(deck:{main:number[];extra:number[]},modules:ComboModule[],scheduling?:ComboScheduling){
    this.observeMoves=modules.some(m=>m.steps.some(s=>s.deltas?.some(d=>d.scope==='resolving-link')));
    if(modules.some(m=>m.requires.opponentExtraSummon||m.steps.some(s=>s.requires?.opponentExtraSummon||s.ensures.opponentExtraSummon)))
      this.extraSummons=new ComboOpponentExtraSummon();
    this.executor=new ComboModuleExecutor(deck,modules,64,scheduling);
    this.steps=new Map(modules.flatMap(m=>m.steps.map(s=>[`${m.id}/${s.id}`,structuredClone(s)] as const)));
  }
  answer(frame:Omit<ComboFrame,'settled'>,messages:readonly {opcode:number;raw:string}[]){
    frame=artworkView(frame);messages=artworkMessages(messages);
    if(messages.length<this.cursor)throw Error('Combo message stream reset requires a new adapter');
    const feedback=this.feedback;
    for(const m of messages.slice(this.cursor)){
      if(!/^(?:[a-f0-9]{2})+$/i.test(m.raw))throw Error('Invalid combo core message');
      const b=Uint8Array.from(m.raw.match(/../g)!,x=>parseInt(x,16));
      this.nativeEndReturnHint=m.opcode===18?this.previousOwnSelectionHint:undefined;
      this.previousOwnSelectionHint=m.opcode===2&&b.length===7&&b[1]===3&&b[2]===0?new DataView(b.buffer).getUint32(3,true):undefined;
      const cardHint=this.lastEndSelectionCardHint;
      const randomHandPrompt=this.randomEndHandSelectionPrompt;
      // HINT_CARD, RANDOM_SELECTED (one opposing Hand card), then the effect MOVE.
      this.randomEndHandSelectionPrompt=m.opcode===81&&b.length===7&&b[1]===0&&b[2]===1&&b[3]===1&&b[4]===2&&
        !this.chainOpen&&this.action?.unchainedEndHandDiscard&&cardHint===this.action.code?this.action.id:undefined;
      this.nativeEndSelectionHint=m.opcode===15?cardHint:undefined;
      if(m.opcode===2&&b.length===7&&b[1]===10&&b[2]===0)this.lastEndSelectionCardHint=new DataView(b.buffer).getUint32(3,true);
      else if(m.opcode!==2)this.lastEndSelectionCardHint=undefined;
      feedback.push(...this.battle.observe(b));
      this.publicKnowledge.observe(b);
      this.extraSummons?.observe(b);
      if(m.opcode===50&&(this.resolvingMoves||this.action?.unchainedHandSearch||this.action?.unchainedEndBanish||this.action?.unchainedPhaseSummon||randomHandPrompt)){
        const move=comboObservedMove(b);
        if(move&&this.resolvingMoves){if(this.resolvingMoves.length>=256){this.executor.pause('native-move-budget');this.resolvingMoves=undefined;}else this.resolvingMoves.push(move);}
        const search=this.action?.unchainedHandSearch;
        if(move&&randomHandPrompt&&randomHandPrompt===this.action?.id&&!this.chainOpen&&
          move.from.controller===1&&move.from.location===2&&move.to.controller===1&&move.to.location===16&&
          new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(13,true)===0x40)
          feedback.push({promptId:randomHandPrompt,kind:'resolved',observedPhase:512});
        if(move&&this.action?.unchainedEndBanish===move.to.code&&cardHint===this.action.code&&!this.chainOpen&&
          move.from.controller===0&&move.from.location===4&&move.to.controller===0&&move.to.location===32&&
          !!((move.to.position??0)&5)&&new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(13,true)===0x40)
          feedback.push({promptId:this.action.id,kind:'resolved',observedPhase:512});
        if(move&&!this.chainOpen&&search?.target===move.to.code&&move.to.controller===0&&move.to.location===2&&
          move.from.controller===0&&[1,16].includes(move.from.location))
          feedback.push({promptId:this.action!.id,kind:'resolved',observedPhase:search.phase});
        if(move&&!this.chainOpen&&this.action?.unchainedPhaseSummon===move.to.code&&
          move.from.controller===0&&move.from.location===16&&move.to.controller===0&&move.to.location===4)
          this.action.standbySummonMove=move;
      }
      if(m.opcode===50&&b.length>=17&&this.batch){
        const code=new DataView(b.buffer).getUint32(1,true)&0x7fffffff;
        for(const c of this.batch.cards){
          if(c.code===code&&c.controller===b[5]&&c.location===b[6]&&c.sequence===b[7])Object.assign(c,{controller:b[9],location:b[10],sequence:b[11],position:b[12]});
          else if([1,2,16,32,64].includes(c.location)){
            if(c.controller===b[5]&&c.location===b[6]&&c.sequence>b[7])c.sequence--;
            if(c.controller===b[9]&&c.location===b[10]&&c.sequence>=b[11])c.sequence++;
          }
        }
        for(const ref of this.batch.waiting)this.markBatch(ref);
      }
      if(m.opcode===50&&b.length>=17&&this.action?.instance){
        const c=this.action.instance,code=new DataView(b.buffer).getUint32(1,true)&0x7fffffff;
        if(c.code===code&&c.controller===b[5]&&c.location===b[6]&&c.sequence===b[7]){
          if(this.action.unchainedEndReturn&&!this.chainOpen&&b[5]===0&&b[6]===32&&b[9]===0&&b[10]===4&&(b[12]&5)&&
            new DataView(b.buffer).getUint32(13,true)===0x40)
            feedback.push({promptId:this.action.id,kind:'resolved',observedPhase:512});
          this.action.instance={...c,controller:b[9],location:b[10],sequence:b[11],position:b[12]};
        }else if([1,2,16,32,64].includes(c.location)){
          // Removing/inserting another card shifts ordered-zone references.
          // Main and Extra Monster Zones use fixed slots and never shift.
          if(c.controller===b[5]&&c.location===b[6]&&c.sequence>b[7])c.sequence--;
          if(c.controller===b[9]&&c.location===b[10]&&c.sequence>=b[11])c.sequence++;
        }
      }
      if(m.opcode===40){this.nativeRestrictions.clear();this.negatedRestrictionLinks.clear();this.restrictionSolving=undefined;this.ownSpecials=false;this.specialPending=false;this.normalCompletionId=undefined;this.specialCompletionId=undefined;this.summonEvent=undefined;this.delayedSummon=false;this.summonPending.clear();}
      if([60,62,64].includes(m.opcode)&&b.length>=9){
        const kind=m.opcode===60?'normal':m.opcode===62?'special':'flip';
        const card={code:new DataView(b.buffer).getUint32(1,true)&0x7fffffff,controller:b[5],location:b[6],sequence:b[7],position:b[8]};
        this.summonPending.set(kind,[...this.summonPending.get(kind)??[],card]);
      }
      if([61,63,65].includes(m.opcode)){
        const kind=m.opcode===61?'normal':m.opcode===63?'special':'flip',cards=this.summonPending.get(kind);
        if(cards?.length)this.summonEvent={kind,cards};else this.summonEvent=undefined;
        this.delayedSummon=!!cards?.length&&this.chainOpen;
        this.summonPending.delete(kind);
      }
      if([60,62].includes(m.opcode)&&b.length>=9){
        const kind=m.opcode===60?'normal':'special';
        const instance=this.action?.instance;
        const code=new DataView(b.buffer).getUint32(1,true)&0x7fffffff;
        const pendingAction=this.action;
        const matchesProcedure=pendingAction?.kind===kind&&code===pendingAction.code&&
          (!instance||instance.controller===b[5]&&instance.location===b[6]&&instance.sequence===b[7]);
        const matchesStandby=kind==='special'&&!this.chainOpen&&code===pendingAction?.unchainedPhaseSummon&&
          pendingAction?.standbySummonMove?.to.sequence===b[7]&&b[6]===4&&(b[8]&5)!==0;
        const id=b[5]===0&&(matchesProcedure||matchesStandby)?pendingAction?.id:undefined;
        if(kind==='normal')this.normalCompletionId=id;else this.specialCompletionId=id;
        if(m.opcode===62&&this.batch&&!this.chainOpen){
          const ref={code:new DataView(b.buffer).getUint32(1,true)&0x7fffffff,controller:b[5],location:b[6],sequence:b[7]};
          if(!this.markBatch(ref)&&ref.controller===0&&ref.location===4)this.batch.waiting.push(ref);
        }
      }
      if(m.opcode===62&&b.length>=6&&b[5]===0)this.specialPending=true;
      if(m.opcode===63){this.ownSpecials||=this.specialPending;this.specialPending=false;}
      if(m.opcode===41&&b.length>=3&&this.action?.kind==='phase'&&new DataView(b.buffer).getUint16(1,true)===this.action.phase)feedback.push({promptId:this.action.id,kind:'resolved',observedPhase:this.action.phase});
      if(m.opcode===70){
        this.chainOpen=true;
        this.chainTop=undefined;
        this.constructingLink=b.length>=17&&[0,1].includes(b[9])?b[16]:undefined;
        if(b.length>=17&&[0,1].includes(b[9])){const v=new DataView(b.buffer),code=v.getUint32(1,true)&0x7fffffff;if(code>0)this.chainTop={code,player:b[9] as 0|1,description:v.getUint32(12,true)};}
        if(b.length>=17){const v=new DataView(b.buffer);this.chainFacts.set(b[16],{key:`native-chain:${++this.chainSerial}`,card:{code:v.getUint32(1,true)&0x7fffffff,controller:b[5],location:b[6],sequence:b[7]},description:v.getUint32(12,true),player:b[9]});}
      }
      if(m.opcode===71&&b.length>=2&&b[1]===this.constructingLink)this.constructingLink=undefined;
      if([40,72,74].includes(m.opcode)){this.chainTop=undefined;this.constructingLink=undefined;}
      if(m.opcode===72&&b.length>=2){this.restrictionSolving=b[1];this.resolvingPromptId=this.chains.get(b[1])??null;this.resolvingEffect=this.chainFacts.get(b[1]);this.resolvingMoves=this.observeMoves?[]:undefined;}
      if(m.opcode===61){if(this.normalCompletionId)feedback.push({promptId:this.normalCompletionId,kind:'resolved'});this.normalCompletionId=undefined;}
      if(m.opcode===63){
        if(this.specialCompletionId){
          const standbyMove=this.action?.id===this.specialCompletionId?this.action.standbySummonMove:undefined;
          feedback.push({promptId:this.specialCompletionId,kind:'resolved',...(standbyMove?{moves:[standbyMove],observedPhase:2}:{})});
        }
        this.specialCompletionId=undefined;
        if(this.batch){
          if(!this.chainOpen&&this.batch.cards.length===this.batch.size&&this.batch.seen.size===this.batch.size){feedback.push({promptId:this.batch.id,kind:'resolved'});this.batch=undefined;}
          else {this.batch.seen.clear();this.batch.waiting=[];}
        }
      }
      if(m.opcode===54&&b.length>=9&&this.action&&b[5]===0){
        const code=new DataView(b.buffer).getUint32(1,true)&0x7fffffff;
        if(this.action.kind==='set'&&code===this.action.code&&b[6]===8||
          this.action.kind==='setMonster'&&code===this.action.code&&b[6]===4&&b[8]===8||
          !this.chainOpen&&code===this.action.unchainedEndSet&&b[6]===8&&(b[8]&10))
          feedback.push({promptId:this.action.id,kind:'resolved'});
      }
      if(m.opcode===70&&b.length>=17&&this.action?.kind==='activate'&&b[9]===0&&
        (new DataView(b.buffer).getUint32(1,true)&0x7fffffff)===this.action.code&&
        new DataView(b.buffer).getUint32(12,true)===this.action.description&&
        (!this.action.instance||this.action.instance.controller===b[5]&&this.action.instance.location===b[6]&&this.action.instance.sequence===b[7])&&
        this.executor.pendingPrompts().includes(this.action.id))this.chains.set(b[16],this.action.id);
      if([75,76].includes(m.opcode)&&b.length>=2){
        this.negatedRestrictionLinks.add(b[1]);
        const id=this.chains.get(b[1]);
        if(id)feedback.push({promptId:id,kind:m.opcode===75?'activation-negated':'effect-negated',
          ...(this.resolvingPromptId?{causedByPromptId:this.resolvingPromptId}:{})});
        const fact=this.chainFacts.get(b[1]);if(fact)feedback.push({promptId:fact.key,kind:m.opcode===75?'activation-negated':'effect-negated'});
      }
      if(m.opcode===73&&b.length>=2){
        const fact=this.chainFacts.get(b[1]);
        // Pinned Droll applies both players' Deck-to-Hand and draw restrictions
        // through the End Phase. Declaration, costs and a negated link do not.
        if(this.restrictionSolving===b[1]&&!this.negatedRestrictionLinks.has(b[1])&&fact&&fact.description===fact.card.code*16){
          if(fact.card.code===94145021&&[0,1].includes(fact.player)){
            this.nativeRestrictions.add('cannot-add-from-deck');this.nativeRestrictions.add('cannot-draw');
          }else if(fact.player===1&&comboOpponentDrawEffects.some(code=>code===fact.card.code)){
            this.nativeRestrictions.add(`active-opponent-draw:${fact.card.code}`);
          }
        }
        const moves=this.resolvingMoves?structuredClone(this.resolvingMoves):undefined,id=this.chains.get(b[1]);if(id)feedback.push({promptId:id,kind:'resolved',moves});if(fact)feedback.push({promptId:fact.key,kind:'resolved',moves});this.restrictionSolving=undefined;this.resolvingPromptId=undefined;this.resolvingEffect=undefined;this.resolvingMoves=undefined;
      }
      if(m.opcode===74){this.negatedRestrictionLinks.clear();this.restrictionSolving=undefined;this.chains.clear();this.chainFacts.clear();this.chainOpen=false;this.resolvingPromptId=undefined;this.resolvingEffect=undefined;this.resolvingMoves=undefined;if(!this.delayedSummon)this.summonEvent=undefined;this.delayedSummon=false;}
    }
    this.cursor=messages.length;
    if(frame.prompt?.opcode===11){this.summonEvent=undefined;this.delayedSummon=false;}
    const pendingBefore=this.executor.pendingPrompts();
    const settled=[10,11].includes(frame.prompt?.opcode??-1)||!this.chainOpen&&feedback.some(f=>pendingBefore.includes(f.promptId)&&f.kind==='resolved');
    const locks=new Set([...frame.locks,...this.nativeRestrictions]);if(this.ownSpecials)locks.add('prior-special-summon');
    // The native query stores overlay IDs on their actual own host monster.
    // Expose exact overlay GPS without revealing or fabricating opponent cards.
    const cards=comboOwnOverlayCards(frame.cards);
    // A resolved extra-summon effect can grant another Normal Summon after
    // the host's once-per-turn counter has been spent. Trust the current
    // own native idle-command offer, including its card-specific eligibility.
    const nativeNormalOffered = frame.prompt?.player === 0 && frame.prompt.opcode === 11 &&
      frame.prompt.choices.some(choice => ['通常召唤', '覆盖怪兽'].includes(choice.label) && choice.card?.controller === 0);
    const normalAvailable = nativeNormalOffered || frame.normalAvailable;
    const constructingEffect=this.constructingLink!==undefined&&!this.chains.has(this.constructingLink)?this.chainFacts.get(this.constructingLink):undefined;
    const decision=this.executor.answer({...frame,prompt:frame.prompt?.player===0?frame.prompt:null,normalAvailable,cards,locks,settled,chainOpen:this.chainOpen,chainTop:this.publicChainTop(),opponentExtraSummon:this.publicOpponentExtraSummon(cards),revealedOpponentHand:this.publicKnowledge.revealedHand(frame.opponentHandCount),summonEvent:this.summonEvent,resolvingPromptId:this.resolvingPromptId,resolvingEffect:this.resolvingEffect,constructingEffect,nativeEndReturnHint:frame.prompt?.opcode===18?this.nativeEndReturnHint:undefined,nativeEndSelectionHint:frame.prompt?.opcode===15?this.nativeEndSelectionHint:undefined},feedback);
    const pending=this.executor.pendingPrompts();
    this.battle.reconcile(pending);
    this.feedback=feedback.filter(f=>pending.includes(f.promptId));
    if(decision&&this.executor.status().pendingPrompt===frame.prompt?.id){
      const step=this.steps.get(`${decision.module}/${decision.step}`)!;
      const search=step.unchainedEndSearch??step.unchainedPhaseSearch;
      this.action=step.action.kind==='phase'?{id:frame.prompt!.id,kind:'phase',phase:step.action.phase}:
        {id:frame.prompt!.id,kind:step.action.kind,code:step.action.card.code!,description:step.action.description,
          unchainedEndReturn:step.unchainedEndReturn,unchainedEndSet:step.unchainedEndSet,unchainedEndBanish:step.unchainedEndBanish,
          unchainedEndHandDiscard:step.unchainedEndHandDiscard,
          unchainedPhaseSummon:step.unchainedPhaseSummon,
          ...(search===undefined?{}:{unchainedHandSearch:{target:search,phase:step.unchainedPhaseSearch?2:512}})};
      if(step.action.kind!=='phase'){
        const p=frame.prompt!,actor=step.action.card;
        const offered=p.opcode===18&&step.unchainedEndReturn?cards.find(card=>comboMatches(card,actor)):
          p.opcode===12?p.card:p.choices.find(c=>'value' in decision.answer&&c.value===decision.answer.value)?.card;
        if(offered)this.action.instance={code:offered.code,controller:offered.controller,location:offered.location,sequence:offered.sequence,position:offered.position};
        if(step.action.kind==='attack'&&this.action.instance){
          const requested=step.action.target,target=requested?frame.cards.find(c=>comboMatches(c,requested)):undefined;
          if(requested&&!target)throw Error('Native battle target lost its public field binding');
          this.battle.begin(frame.prompt!.id,this.action.instance,target);
        }
        this.batch=step.action.groupSummon?{id:frame.prompt!.id,size:step.selections.filter(x=>x.kind==='materials')[0].groups[0].length,cards:[],seen:new Set(),waiting:[]}:undefined;
      }
    }
    if(decision&&this.batch&&[15,26].includes(frame.prompt?.opcode??-1)&&'indices' in decision.answer){
      const p=frame.prompt!,selected=p.opcode===26?[...p.selected??[]]:[];
      for(const index of decision.answer.indices){const c=p.cards?.[index];if(c)selected.push(c);}
      if(selected.length<=this.batch.size&&selected.every(c=>c.controller===0&&[2,64].includes(c.location)))this.batch.cards=selected.map(c=>({...c}));
    }
    return decision;
  }
  private markBatch(ref:ComboFrame['cards'][number]):boolean{
    if(!this.batch)return false;
    const i=this.batch.cards.findIndex((c,i)=>!this.batch!.seen.has(i)&&c.code===ref.code&&c.controller===ref.controller&&c.location===ref.location&&c.sequence===ref.sequence);
    if(i<0)return false;this.batch.seen.add(i);return true;
  }
}
