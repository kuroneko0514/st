import { artworkDeck, artworkView } from './SharedArtwork.ts';
import type {ComboDecision,ComboFeedback,ComboFrame,ComboModule,ComboPrompt,ComboStep,ComboFailure,ComboScheduling,ComboCard,ComboSelection} from './ComboModuleContracts.ts';
import {comboDeckGaps,comboIndices,comboMatches,comboNamedCardOffered,comboRequirements,validateComboModules} from './ComboModuleRules.ts';

const spendsNormal = (kind: ComboStep['action']['kind']): boolean => kind === 'normal' || kind === 'setMonster';

/** Explicit opt-in execution boundary. It never falls through to exploratory selection
 * while an effect owns a pending cost/target prompt. Feed normalized core feedback
 * with the initiating prompt ID; "resolved" alone does not prove the postcondition. */
export class ComboModuleExecutor {
  private active?:{module:ComboModule;step:number;awaitingOpponentTurn?:number;pending?:{id:string;selector:number;before:boolean;materialComplete?:boolean;materialBounds?:[number,number];counts:number[];external?:boolean;expandedFieldSelector?:number};
    group?:{end:number;current?:string;expectedNegationObserved?:boolean;children:{pilot:ComboModuleExecutor;key:string;step:number;cursor:number;started:boolean;done:boolean;activationPromptId?:string;failure?:ComboFailure}[]}};
  private turn=-1;private failed=new Set<string>();private completed=new Set<string>();
  private failedAt=new Map<string,string|undefined>();private currentPromptId?:string;
  private spent=new Set<string>();private locks=new Set<string>();private normalSpent=false;
  private ownReservations=new Map<string,{spent:Set<string>;locks:Set<string>}>();
  private childReservations=new Map<string,{spent:string[];locks:string[]}>();
  private reservationEpoch=0;private retryAfterNegation=new Map<string,string>();
  private preferred:string[]=[];private last?:{id:string;decision:ComboDecision};
  private history:Record<string,unknown>[]=[];private stopped=false;
  private eventSerial=0;
  constructor(readonly deck:{main:readonly number[];extra:readonly number[]},private modules:readonly ComboModule[],private budget=64,private scheduling?:ComboScheduling){
    validateComboModules(modules);
    if(!Number.isInteger(budget)||budget<1)throw Error('Invalid combo decision budget');
    // Snapshot registration: callers cannot change costs/targets after an action is submitted.
    this.modules=structuredClone(modules);this.deck=artworkDeck(structuredClone(deck));
  }
  private log(event:string,data:Record<string,unknown>={}){this.history.push({...data,event,serial:++this.eventSerial});if(this.history.length>256)this.history.shift();}
  pause(reason:string){this.stopped=true;this.log('paused',{reason});}
  status(){return {origin:'combo-module',stopped:this.stopped,module:this.active?.module.id??null,step:this.active?.step??null,
    pendingPrompt:this.active?.pending?.id??this.active?.group?.current??null,spent:[...this.spent],locks:[...this.locks],trace:structuredClone(this.history)};}
  pendingPrompts():string[]{return this.active?.group?this.active.group.children.flatMap(c=>c.pilot.pendingPrompts()):this.active?.pending?[this.active.pending.id]:[];}
  inspect(frame:ComboFrame){return this.modules.map(m=>({id:m.id,validation:m.validation,source:m.source,
    gaps:[...comboDeckGaps(m,this.deck),...comboRequirements(this.frame(frame),m.requires)]}));}
  private frame(f:ComboFrame):ComboFrame{
    // Double Summon / additional-normal effects can grant a genuine new
    // opportunity. A current native own Normal Summon offer is authoritative;
    // a stale host boolean alone must not refund an already consumed normal.
    const offered=f.prompt?.player===0&&f.prompt.opcode===11&&f.prompt.choices.some(c=>['通常召唤','覆盖怪兽'].includes(c.label)&&c.card?.controller===0);
    return {...f,normalAvailable:f.normalAvailable&&(!this.normalSpent||offered),
      used:new Set([...f.used,...this.spent]),locks:new Set([...f.locks,...this.locks])};
  }
  private refreshReservations(){
    this.spent=new Set([...this.ownReservations.values()].flatMap(r=>[...r.spent]).concat([...this.childReservations.values()].flatMap(r=>r.spent)));
    this.locks=new Set([...this.ownReservations.values()].flatMap(r=>[...r.locks]).concat([...this.childReservations.values()].flatMap(r=>r.locks)));
  }
  private reserve(id:string,spent:readonly string[]=[],locks:readonly string[]=[]){
    if(!spent.length&&!locks.length)return;
    const r=this.ownReservations.get(id)??{spent:new Set<string>(),locks:new Set<string>()};
    for(const k of spent)r.spent.add(k);for(const k of locks)r.locks.add(k);
    this.ownReservations.set(id,r);this.refreshReservations();
  }
  private fail(reason:ComboFailure){
    if(!this.active)return;
    const {module,step,pending}=this.active,s=module.steps[step];
    const mode=reason==='activation-negated'?'activation':reason==='effect-negated'?'effect':undefined;
    const policy=mode?s.onNegation?.[mode]:undefined;
    this.retryAfterNegation.delete(module.id);
    if(policy&&pending){
      const r=this.ownReservations.get(pending.id);
      const spent=(policy.refundSpends??[]).filter(k=>r?.spent.delete(k)),locks=(policy.refundLocks??[]).filter(k=>r?.locks.delete(k));
      if(r&&!r.spent.size&&!r.locks.size)this.ownReservations.delete(pending.id);
      this.refreshReservations();
      if(policy.retry)this.retryAfterNegation.set(module.id,pending.id);
      this.log('negation-refund',{module:module.id,step:s.id,kind:mode,spent,locks,retry:policy.retry===true,
        stillSpent:spent.filter(k=>this.spent.has(k)),stillLocked:locks.filter(k=>this.locks.has(k)),source:module.source});
    }
    this.failed.add(module.id);this.failedAt.set(module.id,policy?.retry&&pending?pending.id:this.currentPromptId);this.preferred=module.recovery?.[reason]??[];
    this.log('failed',{module:module.id,step:module.steps[step].id,reason,recovery:this.preferred,source:module.source});this.active=undefined;
  }
  private outputMatches(f:ComboFrame,s:ComboStep,counts:number[],events:readonly ComboFeedback[]=[]){
    // A phase can be entered and left before the core yields another question.
    // Only the matching native phase event proves that historical transition;
    // arbitrary resource postconditions are disallowed on phase-only steps.
    const phase=s.action.kind==='phase'?s.action.phase:undefined;
    const observed=phase!==undefined&&events.some(e=>e.kind==='resolved'&&e.observedPhase===phase);
    return !comboRequirements(observed?{...f,phase:phase!}:f,s.ensures).length&&(s.deltas??[]).every((d,i)=>{
      const moves=d.scope?events.find(e=>e.kind==='resolved'&&Array.isArray(e.moves))?.moves:undefined;
      if(d.scope&&!moves)return false;
      const actual=moves?moves.reduce((n,m)=>n+Number(comboMatches(m.to,d.match))-Number(comboMatches(m.from,d.match)),0):f.cards.filter(c=>comboMatches(c,d.match)).length-counts[i];
      return Array.isArray(d.delta)?d.delta.includes(actual):actual===d.delta;
    });
  }
  private advanceGroup(frame:ComboFrame,feedback:readonly ComboFeedback[]):ComboDecision|undefined{
    const active=this.active!,module=active.module;
    if(!active.group){
      let end=active.step;while(end<module.steps.length&&module.steps[end].chainGroup===module.steps[active.step].chainGroup)end++;
      if(end-active.step>this.budgetLeft){this.pause('module-action-budget');return;}
      const epoch=++this.reservationEpoch;
      active.group={end,children:module.steps.slice(active.step,end).map((step,n)=>{
        const copy=structuredClone(step);delete copy.chainGroup;delete copy.expectedNegation;
        const mini:ComboModule={...module,id:`${module.id}/chain/${active.step+n}`,requires:copy.requires??{},steps:[copy],recovery:undefined,repeatable:undefined};
        return {pilot:new ComboModuleExecutor(this.deck,[mini],2),key:`${module.id}:${epoch}:${active.step+n}`,step:active.step+n,cursor:0,started:false,done:false};
      })};
    }
    const group=active.group;
    const sync=(child:typeof group.children[number])=>{
      const state=child.pilot.status();
      this.childReservations.set(child.key,{spent:[...state.spent],locks:[...state.locks]});this.refreshReservations();
      for(const item of state.trace.slice(child.cursor)){
        if(item.event==='completed')child.done=true;
        if(item.event==='failed')child.failure=item.reason as ComboFailure;
        if(item.event!=='decision'&&item.event!=='completed')this.log(String(item.event),{...item,module:module.id,childModule:item.module,step:module.steps[child.step].id});
      }
      child.cursor=state.trace.length;
    };
    // Confirm individual chain links as they resolve, even while the outer
    // chain remains open. Only a matching initiating prompt owns its selectors.
    for(const child of group.children){
      const id=child.pilot.status().pendingPrompt;
      if(id&&(feedback.some(f=>f.promptId===id)||frame.settled&&frame.prompt?.opcode===11)){
        const expected=module.steps[child.step].expectedNegation;
        const response=expected==='effect'?group.children[1].activationPromptId:undefined;
        const observed=response!==undefined&&feedback.some(f=>f.promptId===id&&f.kind==='effect-negated'&&f.causedByPromptId===response);
        if(observed)group.expectedNegationObserved=true;
        const events=observed?feedback.map(f=>f.promptId===id&&f.kind==='effect-negated'?{...f,kind:'resolved' as const}:f):feedback;
        child.pilot.answer({...this.frame(frame),prompt:frame.prompt?.opcode===11?frame.prompt:null,settled:true},events);sync(child);
      }
    }
    const pending=group.children.filter(c=>c.pilot.pendingPrompts().length);
    if((group.children.every(c=>c.done||c.failure)||group.children.some(c=>c.failure))&&!pending.length){
      const failed=group.children.find(c=>c.failure);
      if(failed){active.step=failed.step;this.fail(failed.failure!);return;}
      if(module.steps[active.step].expectedNegation&&!group.expectedNegationObserved){this.fail('postcondition-failed');return;}
      active.step=group.end;active.group=undefined;
      if(active.step===module.steps.length){this.completed.add(module.id);this.log('completed',{module:module.id,source:module.source});this.active=undefined;}
      return;
    }
    const p=frame.prompt;if(!p||p.player!==0)return;
    const owner=frame.resolvingPromptId===null?frame.resolvingEffect?.key:frame.resolvingPromptId??group.current;
    const selected=pending.find(c=>c.pilot.status().pendingPrompt===owner);
    if(selected){
      const decision=selected.pilot.answer(this.frame(frame),feedback);sync(selected);
      if(decision){group.current=selected.pilot.status().pendingPrompt??undefined;return this.emit(p,module,module.steps[selected.step],decision.answer,decision.reason);}
    }
    if(!group.children.some(c=>c.failure))for(const child of group.children){
      if(child.started||child.done||child.failure)continue;
      if(this.budgetLeft<=0){this.pause('module-action-budget');return;}
      const decision=child.pilot.answer(this.frame(frame),[]);sync(child);
      if(decision){child.started=true;this.budgetLeft--;group.current=child.pilot.status().pendingPrompt??undefined;
        child.activationPromptId=group.current;
        return this.emit(p,module,module.steps[child.step],decision.answer,decision.reason);}
    }
    if(p.opcode===11&&!pending.length)this.fail('unavailable');
  }
  private placeOffer(p:ComboPrompt,node:Extract<ComboSelection,{kind:'places'}>){
    for(const group of node.groups){
      if(group.length!==Math.max(1,p.count??1))continue;
      const indices=group.map(w=>(p.places??[]).findIndex(x=>x.controller===w.controller&&x.location===w.location&&x.sequence===w.sequence));
      if(indices.every(i=>i>=0)&&new Set(indices).size===indices.length)return {indices};
    }
  }
  private selectorMatchesPrompt(node:ComboSelection,p?:ComboPrompt|null){
    return node.opcode===p?.opcode&&(node.kind!=='value'||node.description===undefined||node.description===p?.description);
  }
  private offer(p:ComboPrompt,s:ComboStep,frame?:ComboFrame){
    const action=s.action;
    const place=s.selections[0];
    const handSearch=s.unchainedEndSearch??s.unchainedPhaseSearch;
    if(s.unchainedEndReturn&&action.kind==='activate'&&p.opcode===18&&frame&&frame.nativeEndReturnHint===action.card.code&&
      frame.chainOpen===false&&frame.phase===512&&place?.kind==='places'&&
      frame.cards.filter(card=>comboMatches(card,action.card)).length===1)return this.placeOffer(p,place);
    if((s.unchainedEndSet||(s.unchainedPhaseSummon||handSearch)&&p.opcode===15)&&action.kind==='activate'){
      if(p.opcode!==15||!frame||frame.nativeEndSelectionHint!==action.card.code||frame.chainOpen!==false||
        frame.phase!==(s.unchainedPhaseSearch||s.unchainedPhaseSummon?2:512)||frame.turnPlayer!==(s.requires?.ownTurn===false?1:0)||
        place?.kind!=='cards'||p.min!==1||(p.max??0)<1)return;
      for(const group of place.groups){
        const indices=comboIndices(p.cards??[],group);
        if(indices)return {indices};
      }
      return;
    }
    if(s.unchainedPhaseSearch)return;
    if(s.unchainedEndSearch&&(p.opcode!==16||!p.forced||frame?.chainOpen!==false||frame.phase!==512||frame.turnPlayer!==0))return;
    if(s.unchainedEndBanish!==undefined&&(p.opcode!==16||!p.forced||frame?.chainOpen!==false||frame.phase!==512))return;
    if(s.unchainedEndHandDiscard&&(p.opcode!==16||!p.forced||frame?.chainOpen!==false||frame.phase!==512||frame.turnPlayer!==0))return;
    if(s.requires?.idleMain&&p.opcode!==11)return;
    if(s.requires?.respondTo&&(!frame||comboRequirements(frame,{respondTo:s.requires.respondTo}).length))return;
    if(action.kind==='resolve')return;
    if(action.kind==='phase'){
      if(![10,11].includes(p.opcode))return;
      const label=action.phase===512?'结束回合':action.phase===8?'进入战斗阶段':'进入主要阶段 2';
      const choice=p.choices.find(c=>c.label===label);return choice?{value:choice.value}:undefined;
    }
    if(action.summonEvent&&frame?.summonEvent?.kind!==action.summonEvent)return;
    const contextMatches=(card:ComboCard)=>!action.summonEvent||!!frame?.summonEvent?.cards.some(c=>
      c.code===card.code&&c.controller===card.controller&&c.location===card.location&&c.sequence===card.sequence);
    if(p.opcode===12&&action.kind==='activate'&&p.card&&comboMatches(p.card,action.card)&&
      contextMatches(p.card)&&(p.description??p.card.description)===(action.confirmationDescription??action.description))return {value:1};
    if(![10,11,16].includes(p.opcode)||p.opcode===16&&action.kind!=='activate'||p.opcode===10&&!['activate','attack'].includes(action.kind)||action.kind==='attack'&&p.opcode!==10)return;
    const labels={activate:['发动','连锁发动'],normal:['通常召唤'],special:['特殊召唤'],set:['覆盖魔法／陷阱'],setMonster:['覆盖怪兽'],attack:['攻击']};
    const allowedLabels=labels[action.kind];
    if(action.kind==='attack'&&action.target&&(!frame||!frame.cards.some(c=>comboMatches(c,action.target!))))return;
    const offers=p.choices.filter(c=>c.card&&comboMatches(c.card,action.card)&&contextMatches(c.card)&&allowedLabels.includes(c.label)&&
      (action.kind!=='activate'||(c.descriptionId??c.card.description)===action.description)&&(action.kind!=='attack'||(action.direct===true?c.card.direct===true:
        typeof c.card.direct==='boolean'&&(!c.card.direct||s.selections.some(n=>n.kind==='value'&&n.opcode===13&&n.value===0)))));
    // Duplicate offers may refer to distinct copies/effects: the module must disambiguate.
    const instances=new Set(offers.map(c=>`${c.card!.controller}/${c.card!.location}/${c.card!.sequence}`));
    if(action.sameInstanceOfferIndex!==undefined){
      if(instances.size!==1)return;
      const selected=offers[action.sameInstanceOfferIndex];return selected?{value:selected.value}:undefined;
    }
    const distinctInstances=instances.size===offers.length;
    const equivalentCopies=action.equivalentHandCopies&&action.card.zone===2||action.equivalentExtraCopies&&action.card.zone===64||
      action.equivalentGraveCopies&&action.card.zone===16;
    return offers.length===1||offers.length>1&&distinctInstances&&equivalentCopies?
      {value:offers[0].value}:undefined;
  }
  private incoming(f:ComboFrame,s:ComboStep){
    if(s.action.kind!=='resolve'||f.prompt?.player!==0||s.selections[0]?.opcode!==f.prompt.opcode)return;
    const e=s.action.selectDuringConstruction?f.constructingEffect:f.resolvingEffect;
    if(e?.player===s.action.resolutionPlayer&&e&&comboMatches(e.card,s.action.card)&&e.description===s.action.description)return e;
  }
  answer(input:ComboFrame,feedback:readonly ComboFeedback[]=[]):ComboDecision|undefined {
    input=artworkView(input);feedback=artworkView(feedback);
    if(this.stopped)return;
    if(input.prompt){
      // Some native offers omit position, owner or type. Enrich those values
      // only from the exact known physical card.
      const position=(card:ComboCard):ComboCard=>{
        if(card.code<=0)return card;
        const matches=input.cards.filter(c=>c.code===card.code&&c.controller===card.controller&&c.location===card.location&&c.sequence===card.sequence);
        if(matches.length!==1)return card;
        const known=matches[0];
        return {...card,...(card.position===undefined&&known.position!==undefined?{position:known.position}:{}),
          ...(card.owner===undefined&&known.owner!==undefined?{owner:known.owner}:{}),
          ...(card.controller===0&&card.location===2&&card.type===undefined&&known.type!==undefined?{type:known.type}:{}),
          ...(card.controller===0&&card.location===2&&card.attribute===undefined&&known.attribute!==undefined?{attribute:known.attribute}:{})};
      };
      const p=input.prompt;
      input={...input,prompt:{...p,...(p.card?{card:position(p.card)}:{}),
        choices:p.choices.map(c=>c.card?{...c,card:{...c.card,...position(c.card)}}:c),
        ...(p.cards?{cards:p.cards.map(position)}:{}),...(p.mandatory?{mandatory:p.mandatory.map(position)}:{}),
        ...(p.selected?{selected:p.selected.map(position)}:{})}};
    }
    this.currentPromptId=input.prompt?.id;
    if(this.turn!==input.turn){
      let continued=false;
      if(this.active?.awaitingOpponentTurn!==undefined&&this.active.awaitingOpponentTurn===this.turn&&input.turn===this.turn+1&&input.turnPlayer===1){
        delete this.active.awaitingOpponentTurn;continued=true;
        this.log('turn-continued',{module:this.active.module.id,fromTurn:this.turn,toTurn:input.turn});
      }
      if(this.active?.group)this.advanceGroup({...input,prompt:null},feedback);
      // The core may finish an End Phase chain and return only at the next
      // player's question. Confirm the final resolved output before clearing
      // turn-local state; never infer success merely from a turn change.
      if(this.active?.pending){
        const {module,step,pending}=this.active,s=module.steps[step];
        const events=feedback.filter(e=>e.promptId===pending.id);
        const alreadyNegated=s.expectedNegation==='already-negated';
        const failure=events.find(e=>e.kind!=='resolved'&&!((s.bareScalePlacement||alreadyNegated)&&e.kind==='effect-negated'));
        if(failure)this.fail(failure.kind as ComboFailure);
        else{
          let cursor=pending.selector+(pending.materialComplete?1:0);
          while(s.selections[cursor]?.optional)cursor++;
          const verified=cursor===s.selections.length&&events.some(e=>e.kind===(alreadyNegated?'effect-negated':'resolved'))&&
            this.outputMatches(this.frame(input),s,pending.counts,events);
          if(s.continueToOpponentTurn&&verified&&events.some(e=>e.kind==='resolved'&&e.observedPhase===512)&&input.turn===this.turn+1&&input.turnPlayer===1){
            this.active={module,step:step+1};continued=true;
            this.log('step-completed',{module:module.id,step:s.id,source:module.source});
            this.log('turn-continued',{module:module.id,fromTurn:this.turn,toTurn:input.turn});
          }else if(step===module.steps.length-1&&verified){
            this.log('step-completed',{module:module.id,step:s.id,source:module.source});
            this.log('completed',{module:module.id,source:module.source});this.active=undefined;
          }
        }
      }
      if(this.active&&!continued)this.fail('restriction-changed');
      this.turn=input.turn;this.failed.clear();this.failedAt.clear();this.retryAfterNegation.clear();this.completed.clear();this.ownReservations.clear();this.childReservations.clear();this.refreshReservations();this.normalSpent=false;this.preferred=[];this.last=undefined;
      this.budgetLeft=this.budget;
    }
    let f=this.frame(input);const p=f.prompt;
    if(p?.retry){this.pause('native-retry');return;}
    // Repeated reads of the same question are idempotent and do not spend another action.
    if(p&&this.last?.id===p.id)return structuredClone(this.last.decision);
    if(this.active?.group){
      const decision=this.advanceGroup(f,feedback);if(decision)return decision;
      if(this.active?.group)return;
    }
    if(this.active?.pending){
      const {module,step,pending}=this.active,s=module.steps[step];
      // A coordinator observation has no question. It cannot prove that the
      // core left its staged material window or consume its final confirmation.
      const currentSelection = s.selections[pending.selector];
      // Release and Deck-selection groups can use consecutive opcode26
      // windows. A fresh empty selection can change the offered cards or the
      // native bounds, even when both questions use the same physical cards.
      // A finishable window retaining its selected cards still needs confirmation.
      const newMaterialWindow = p?.opcode === 26 && !(p.selected?.length) &&
        !!p.cards?.length && currentSelection?.kind === 'materials' &&
        (currentSelection.groups.every(group => group.every(match => !p.cards!.some(card => comboMatches(card, match)))) ||
          !!pending.materialBounds && p.min!==undefined && p.max!==undefined &&
          (pending.materialBounds[0]!==p.min || pending.materialBounds[1]!==p.max));
      if(pending.materialComplete&&p&&(p.opcode!==26||newMaterialWindow)){
        pending.selector++;pending.materialComplete=false;delete pending.materialBounds;
      }
      let preview=pending.selector;
      while(s.selections[preview]?.optional&&!this.selectorMatchesPrompt(s.selections[preview],p))preview++;
      const incomingKey=f.resolvingEffect?.key??(s.action.kind==='resolve'&&s.action.selectDuringConstruction?f.constructingEffect?.key:undefined);
      const opponent=s.selections[preview]?.underOpponentEffect;
      const resolving=f.resolvingEffect;
      const ownsSelection=opponent
        ? !pending.external&&resolving?.player===1&&resolving.card.code===opponent.code&&resolving.description===opponent.description
        : pending.external?incomingKey===pending.id:f.resolvingPromptId===undefined||f.resolvingPromptId===pending.id;
      const selectionOffered=ownsSelection&&p?.player===0&&!!s.selections[preview]&&this.selectorMatchesPrompt(s.selections[preview],p);
      const events=feedback.filter(x=>x.promptId===pending.id);
      const alreadyNegated=s.expectedNegation==='already-negated';
      const failure=events.find(x=>x.kind!=='resolved'&&!((s.bareScalePlacement||alreadyNegated)&&x.kind==='effect-negated'));
      if(failure)this.fail(failure.kind as ComboFailure);
      else if(!selectionOffered&&(f.settled||events.some(e=>e.kind===(alreadyNegated?'effect-negated':'resolved'))&&f.resolvingPromptId!==pending.id)){
        let cursor=pending.selector;while(s.selections[cursor]?.optional)cursor++;
        const after=this.outputMatches(f,s,pending.counts,events);
        if(cursor<s.selections.length||!after||alreadyNegated&&!events.some(e=>e.kind==='effect-negated')||
          (!alreadyNegated&&pending.before||s.unchainedEndSet||s.unchainedEndBanish||s.unchainedEndHandDiscard||s.unchainedEndSearch||s.unchainedPhaseSearch||s.unchainedPhaseSummon||s.action.kind==='attack'||s.action.kind!=='phase'&&s.action.groupSummon)&&!events.some(e=>e.kind==='resolved')||s.continueToOpponentTurn&&!events.some(e=>e.kind==='resolved'&&e.observedPhase===512)){
          if(!p||![10,11].includes(p.opcode))return;
          this.fail('postcondition-failed');
        }
        else{
          this.reserve(pending.id,[],s.addsLocks??[]);
          this.log('step-completed',{module:module.id,step:s.id,source:module.source});this.active.pending=undefined;this.active.step++;
          if(s.continueToOpponentTurn)this.active.awaitingOpponentTurn=this.turn;
          if(this.active.step===module.steps.length){this.completed.add(module.id);this.log('completed',{module:module.id,source:module.source});this.active=undefined;this.preferred=[];}
        }
      }else if(p&&p.player===0&&ownsSelection&&selectionOffered){
        pending.selector=preview;
        const node=s.selections[pending.selector];
        if(!node||node.opcode!==p.opcode)return;
        let answer:ComboDecision['answer']|undefined;
        let selectionReason:string|undefined;
        if(node.kind==='value'){
          const index=p.choices.findIndex(c=>c.value===node.value);
          if(index>=0){
            if(node.opcode===140||node.opcode===141){
              if(p.count===1)answer={indices:[index]};
            }else answer={value:node.value};
          }
        }else if(node.kind==='effect-confirmation'){
          if(p.card&&comboMatches(p.card,node.card)&&(p.description??p.card.description)===node.description&&
            p.choices.some(c=>c.value===node.value))answer={value:node.value};
        }else if(node.kind==='number'){
          const choices = p.choices.filter(choice => choice.label === String(node.number));
          if(choices.length === 1)answer={value:choices[0].value};
        }else if(node.kind==='counter-spend'){
          if(p.counterType===node.counterType&&p.count===node.amount&&p.cards){
            const offered=p.cards;
            const matching=offered.flatMap((card,index)=>comboMatches(card,node.card)?[index]:[]);
            if(matching.length===1&&(offered[matching[0]].available??0)>=node.amount)
              answer={counts:offered.map((_,index)=>index===matching[0]?node.amount:0)};
          }
        }else if(node.kind==='card-name'){
          if(f.cards.some(card=>card.controller===0&&card.location===1&&card.code===node.code&&comboNamedCardOffered(p.filters,card)))
            answer={value:node.code};
        }else if(node.kind==='option'){
          for(const description of node.descriptions){
            // The pinned protocol parser preserves raw option descriptions as
            // decimal labels. New hosts may expose descriptionId directly.
            const choices=p.choices.filter(c=>(c.descriptionId??(/^\d+$/.test(c.label)?Number(c.label):undefined))===description);
            if(choices.length===1){answer={value:choices[0].value};break;}
          }
        }else if(node.kind==='order'){
          const offered=p.cards??[];
          for(const group of node.groups){
            if(group.length!==offered.length)continue;
            const indices=comboIndices(offered,group);
            if(indices&&indices.length===offered.length){answer={indices};break;}
          }
        }else if(node.kind==='tribute'){
          for(const group of node.groups){
            const indices=comboIndices(p.cards??[],group);if(!indices)continue;
            const worth=indices.map(i=>p.cards![i].tribute??0);
            const total=worth.reduce((a,b)=>a+b,0);
            if(worth.every(x=>x>0)&&total>=(p.min??0)&&total<=(p.max??0)){answer={indices};break;}
          }
        }else if(node.kind==='sum-materials'){
          if(p.mode===node.mode&&Number.isSafeInteger(p.target)){
            const mandatory=p.mandatory??[],all=[...mandatory,...p.cards??[]];
            for(const group of node.groups){
              const picked=comboIndices(all,group);if(!picked||mandatory.some((_,i)=>!picked.includes(i)))continue;
              const indices=picked.filter(i=>i>=mandatory.length).map(i=>i-mandatory.length);
              if(indices.length<(p.min??0)||indices.length>(p.max??all.length))continue;
              let sums=new Set([0]);
              for(const i of picked){const parameter=all[i].parameter??0,values=[parameter&0xffff,parameter>>>16].filter(v=>v>0);
                sums=new Set([...sums].flatMap(s=>values.map(v=>s+v)).filter(s=>s<=p.target!));}
              if(sums.has(p.target!)){answer={indices};break;}
            }
          }
        }else if(node.kind==='materials'){
          const selected=p.selected??[],available=p.cards??[],all=[...selected,...available];
          // Some Fusion procedures first expose only their mandatory material.
          // Complete the authored group against known public/own resources,
          // but choose strictly from the current native offered subset.
          const pool=[...all];
          for(const c of f.cards)if(!pool.some(x=>x.code===c.code&&x.controller===c.controller&&x.location===c.location&&x.sequence===c.sequence))pool.push(c);
          for(const group of node.groups){
            const chosen=comboIndices(pool,group);if(!chosen||selected.some((_,i)=>!chosen.includes(i)))continue;
            const next=chosen.find(i=>i>=selected.length&&i<all.length);
            if(next===undefined){if(selected.length===group.length&&p.finishable){answer={cancel:true};pending.selector++;pending.materialComplete=false;delete pending.materialBounds;}break;}
            answer={indices:[next-selected.length]};pending.materialComplete=selected.length+1===group.length;
            if(p.min!==undefined&&p.max!==undefined)pending.materialBounds=[p.min,p.max];
            break;
          }
        }else if(node.kind==='places'){
          answer=this.placeOffer(p,node);
        }else for(const group of node.groups){
          if(group.length<(p.min??0)||group.length>(p.max??0))continue;
          let indices=comboIndices(p.cards??[],group);
          if(node.kind==='cards'&&node.prefer)selectionReason='module target in native legal-offer order';
          if(indices&&node.kind==='cards'&&node.prefer&&f.revealedOpponentHand&&p.cards?.every(c=>c.code>0)){
            const known=new Set(f.revealedOpponentHand);
            const preferred=p.cards.findIndex(c=>comboMatches(c,group[0])&&!known.has(c.code));
            if(preferred>=0){indices=[preferred];selectionReason='module target from public Hand reveal';}
            else selectionReason='module target in native order after public Hand comparison';
          }
          if(indices){answer={indices};break;}
        }
        if(!answer&&node.kind==='cards'&&node.allowGraveExpansion&&pending.expandedFieldSelector!==pending.selector&&
          p.cancelable&&p.cards?.length&&p.cards.every(c=>c.location===4||c.location===8)){
          pending.expandedFieldSelector=pending.selector;
          return this.emit(p,module,s,{cancel:true},'open full native target list');
        }
        if(!answer){this.fail('selection-unavailable');return;}
        if(node.kind!=='materials')pending.selector++;
        return this.emit(p,module,s,answer,selectionReason??`module ${node.kind==='cards'?node.role:node.kind}`);
      }else return;
    }
    if(this.active?.awaitingOpponentTurn!==undefined)return;
    f=this.frame(input);
    if(!p||p.player!==0||!f.settled&&![12,16].includes(p.opcode)&&!f.resolvingEffect&&!f.constructingEffect&&
      !(p.opcode===18&&f.nativeEndReturnHint)&&!(p.opcode===15&&f.nativeEndSelectionHint))return;
    if(this.budgetLeft<=0){this.pause('module-action-budget');return;}
    if(!this.active){
      const candidates=this.modules.filter(m=>(!this.failed.has(m.id)||m.repeatable&&this.failedAt.get(m.id)!==p.id||this.retryAfterNegation.has(m.id)&&this.retryAfterNegation.get(m.id)!==p.id)&&(!this.completed.has(m.id)||m.repeatable)&&!comboDeckGaps(m,this.deck).length&&
        !comboRequirements(f,m.requires).length&&!comboRequirements(f,m.steps[0].requires??{}).length&&
        (!spendsNormal(m.steps[0].action.kind)||f.normalAvailable)&&(this.offer(p,m.steps[0],f)||this.incoming(f,m.steps[0])));
      const scores=new Map(candidates.map(m=>{
        // Host scheduling must not be able to rewrite a paid selector or the
        // executor's private module snapshot through a ranking callback.
        const score=this.scheduling?.score(structuredClone(m),structuredClone(f))??0;
        if(!Number.isFinite(score))throw Error('Non-finite combo scheduling score');
        return [m.id,score] as const;
      }));
      candidates.sort((a,b)=>Number(this.preferred.includes(b.id))-Number(this.preferred.includes(a.id))||
        (b.priority+scores.get(b.id)!)-(a.priority+scores.get(a.id)!)||a.id.localeCompare(b.id));
      if(!candidates.length)return;
      this.scheduling?.selected?.(structuredClone(candidates[0]),structuredClone(f));
      this.active={module:candidates[0],step:0};this.log('selected',{module:candidates[0].id,source:candidates[0].source});
    }
    const {module,step}=this.active,s=module.steps[step];
    if(s.chainGroup)return this.advanceGroup(f,feedback);
    if(s.action.kind==='resolve'){
      const incoming=this.incoming(f,s);
      if(!incoming){
        if(p.opcode===11){
          // A mandatory link may have ended or been negated without ever
          // asking us for a selector. Once the core is back at our settled
          // Main prompt, abandon that missing link and choose an independent
          // legal continuation now. The failed module is excluded, and a new
          // candidate must match its first action at this exact prompt.
          this.fail('unavailable');return this.answer(input,[]);
        }
        return;
      }
      if(comboRequirements(f,s.requires??{}).length){this.fail('restriction-changed');return;}
      this.active.pending={id:incoming.key,external:true,selector:0,before:comboRequirements(f,s.ensures).length===0,counts:(s.deltas??[]).map(d=>f.cards.filter(c=>comboMatches(c,d.match)).length)};
      this.budgetLeft--;this.log('bound-incoming',{module:module.id,step:s.id,key:incoming.key,source:module.source});
      return this.answer(input,feedback);
    }
    // A completed chain can open another optional End/Standby trigger before
    // returning to Main. If the next action's actual input is already gone,
    // release this dead plan now so an independent trigger can use its window.
    // Do not infer absence during chain resolution or while awaiting a later
    // phase: an in-flight producer may still provide that resource.
    // An exact native legal offer takes precedence over an incomplete snapshot.
    const answer=this.offer(p,s,f);
    if(!answer&&(!s.requires?.idleMain||p.opcode===11)&&(f.settled||f.chainOpen===false)&&s.action.kind!=='phase'&&
      (!s.requires?.phases||s.requires.phases.includes(f.phase))&&
      (comboRequirements(f,{resources:s.requires?.resources}).length||comboRequirements(f,{resources:[[{...s.action.card,count:1}]]}).length)){
      this.fail('restriction-changed');return this.answer(input,[]);
    }
    // A resolved effect can open another response window before returning to
    // Main Phase. Do not discard its legal ignition/set continuation there.
    if(!answer){
      if(p.opcode===11||p.opcode===10&&s.action.kind==='attack'){
        this.fail('unavailable');
        return this.answer(input,[]);
      }
      return;
    }
    if(comboRequirements(f,s.requires??{}).length||spendsNormal(s.action.kind)&&!f.normalAvailable){this.fail('restriction-changed');return;}
    const selectionAlreadyAnswered=(s.unchainedEndReturn&&p.opcode===18)||((s.unchainedEndSet||s.unchainedEndSearch||s.unchainedPhaseSearch||s.unchainedPhaseSummon)&&p.opcode===15);
    this.active.pending={id:p.id,selector:selectionAlreadyAnswered?1:0,before:comboRequirements(f,s.ensures).length===0,counts:(s.deltas??[]).map(d=>f.cards.filter(c=>comboMatches(c,d.match)).length)};
    this.retryAfterNegation.delete(module.id);this.reserve(p.id,s.spends??[],s.onSubmitLocks??[]);
    // Locks are installed after the observed success, not merely after clicking activate.
    this.budgetLeft--;if(spendsNormal(s.action.kind))this.normalSpent=true;
    return this.emit(p,module,s,answer,'module action submitted');
  }
  private budgetLeft=0;
  private emit(p:ComboPrompt,module:ComboModule,step:ComboStep,answer:ComboDecision['answer'],reason:string):ComboDecision {
    const decision={answer,reason,module:module.id,step:step.id,source:module.source};
    this.last={id:p.id,decision:structuredClone(decision)};this.log('decision',{prompt:p.id,...decision});return decision;
  }
}
