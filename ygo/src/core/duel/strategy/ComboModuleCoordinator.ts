import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import type {ComboDecision,ComboFrame,ComboModule,ComboScheduling} from './ComboModuleContracts.ts';
import {ComboModuleNativeAdapter,comboOwnOverlayCards} from './ComboModuleNativeAdapter.ts';
import {comboDeckGaps,comboRequirements,comboDeltaUpper,comboMatches} from './ComboModuleRules.ts';
import {comboSidecarResourceConflict} from './ComboResourceReservation.ts';

type Frame=Omit<ComboFrame,'settled'>;
type Messages=readonly {opcode:number;raw:string}[];
const trigger=(m:ComboModule)=>m.steps.length===1&&m.steps[0].action.kind==='activate'&&m.steps[0].action.trigger===true;
const sidecar=(m:ComboModule)=>trigger(m)||m.steps.length===1&&m.steps[0].action.kind==='activate'&&m.steps[0].action.reactiveQuick===true;

/** Coordinates independently registered native triggers without lending their
 * costs/targets to the main line. Each link retains its own native adapter and
 * exact physical actor identity. Quick responses require explicit public guards. */
export class ComboModuleCoordinator {
  private primary:ComboModuleNativeAdapter;
  private modules:ComboModule[];
  private children:{adapter:ComboModuleNativeAdapter;module:string;turn:number}[]=[];
  private seen=new Map<ComboModuleNativeAdapter,number>();
  private history:Record<string,unknown>[]=[];private serial=0;
  private turn=-1;private submitted=0;private stopped=false;
  private submittedPrompts=new Map<string,number>();
  private last?:{id:string;decision:ComboDecision};
  private constructionHandoff?:string;
  readonly executor:{status:()=>ReturnType<ComboModuleNativeAdapter['executor']['status']>&{parallelTriggers:{module:string;pending:string[]}[]};
    pause:(reason:string)=>void;pendingPrompts:()=>string[];inspect:(frame:ComboFrame)=>ReturnType<ComboModuleNativeAdapter['executor']['inspect']>};

  constructor(private deck:{main:number[];extra:number[]},modules:ComboModule[],private scheduling?:ComboScheduling){
    this.deck=artworkDeck(deck);
    this.modules=structuredClone(modules).map(m=>{
      if(sidecar(m)&&!m.repeatable){
        const key=`combo-coordinator:once:${m.id}`;
        m.requires.unused=[...m.requires.unused??[],key];
        m.steps[0].spends=[...m.steps[0].spends??[],key];
        for(const policy of Object.values(m.steps[0].onNegation??{}))if(policy.retry)
          policy.refundSpends=[...policy.refundSpends??[],key];
      }
      return m;
    });
    this.primary=new ComboModuleNativeAdapter(deck,this.modules,scheduling);
    this.executor={status:()=>{
      const main=this.primary.executor.status();
      const parallelTriggers=this.children.map(c=>({module:c.module,pending:c.adapter.executor.pendingPrompts()}));
      const children=this.children.map(c=>c.adapter.executor.status());
      return {...main,origin:'combo-module-coordinator',stopped:this.stopped||main.stopped,
        pendingPrompt:main.pendingPrompt??parallelTriggers.flatMap(c=>c.pending)[0]??null,
        spent:[...new Set([...main.spent,...children.flatMap(c=>c.spent)])],
        locks:[...new Set([...main.locks,...children.flatMap(c=>c.locks),...this.primary.publicNativeLocks()])],
        trace:structuredClone(this.history),parallelTriggers};
    },pause:reason=>this.pause(reason),pendingPrompts:()=>[
      ...this.primary.executor.pendingPrompts(),...this.children.flatMap(c=>c.adapter.executor.pendingPrompts()),
    ],inspect:frame=>this.primary.executor.inspect(this.shared(frame))};
  }

  private capture(adapter:ComboModuleNativeAdapter,origin:string){
    const trace=adapter.executor.status().trace,last=this.seen.get(adapter)??0;
    for(const item of trace)if(Number(item.serial)>last){
      this.history.push({...item,origin,coordinatorSerial:++this.serial});
      if(this.history.length>256)this.history.shift();
    }
    if(trace.length)this.seen.set(adapter,Number(trace.at(-1)!.serial));
  }

  private shared<T extends Frame>(frame:T):T{
    const states=[this.primary,...this.children.map(c=>c.adapter)].map(a=>a.executor.status());
    return {...frame,chainTop:this.primary.publicChainTop(),opponentExtraSummon:this.primary.publicOpponentExtraSummon(frame.cards),
      cards:comboOwnOverlayCards(frame.cards),used:new Set([...frame.used,...states.flatMap(s=>s.spent)]),
      locks:new Set([...frame.locks,...states.flatMap(s=>s.locks),...this.primary.publicNativeLocks()])};
  }

  private pause(reason:string){
    this.stopped=true;this.primary.executor.pause(reason);this.capture(this.primary,'combo-module');
    for(const c of this.children){c.adapter.executor.pause(reason);this.capture(c.adapter,'parallel-trigger');}
  }

  private output(decision:ComboDecision,prompt:string):ComboDecision{
    if(decision.reason==='module action submitted'&&!this.submittedPrompts.has(prompt)){
      this.submittedPrompts.set(prompt,++this.submitted);
    }
    this.last={id:prompt,decision:structuredClone(decision)};
    return decision;
  }

  private fillsReservedSpace(child:ComboModule,frame:Frame):boolean{
    const state=this.primary.executor.status(),parent=this.modules.find(m=>m.id===state.module);
    if(!parent||state.step===null)return false;
    const step=parent.steps[state.step];
    const need=step.requires?.mainMonsterSpace??(parent.steps.length===1?parent.requires.mainMonsterSpace:undefined);
    if(!need)return false;
    const occupies=Math.max(0,child.steps[0].deltas?.filter(d=>d.match.zone===4&&(d.match.controller??0)===0).reduce((n,d)=>n+comboDeltaUpper(d.delta),0)??0);
    const free=5-new Set(frame.cards.filter(c=>c.controller===0&&c.location===4&&c.sequence<5).map(c=>c.sequence)).size;
    return occupies>0&&free-occupies<need;
  }

  answer(frame:Frame,messages:Messages):ComboDecision|undefined{
    frame=artworkView(frame);messages=artworkMessages(messages);
    if(this.stopped)return;
    if(frame.turn!==this.turn){this.turn=frame.turn;this.submitted=0;this.submittedPrompts.clear();this.last=undefined;}
    if(frame.prompt&&this.last?.id===frame.prompt.id)return structuredClone(this.last.decision);
    // Observe completions even on another player's question, without letting
    // any adapter submit a fresh activation during this observation pass.
    this.primary.answer({...frame,prompt:null},messages);this.capture(this.primary,'combo-module');
    for(const c of this.children){c.adapter.answer({...frame,prompt:null},messages);this.capture(c.adapter,'parallel-trigger');}
    this.children=this.children.filter(c=>{
      if(c.turn===frame.turn||c.adapter.executor.pendingPrompts().length)return true;
      this.seen.delete(c.adapter);return false;
    });
    if(this.primary.executor.status().stopped||this.children.some(c=>c.adapter.executor.status().stopped)){
      this.pause('coordinated-executor-stopped');return;
    }
    const p=frame.prompt;if(!p||p.player!==0)return;
    if(this.constructionHandoff===p.id)return;
    this.constructionHandoff=undefined;
    if(p.retry){this.pause('native-retry');return;}
    if(this.submitted>=64){this.pause('coordinated-action-budget');return;}
    let f=this.shared(frame);
    if([13,14,15,18,19,20,23,24,25,26,142,143].includes(p.opcode)){
      let owner:ComboModuleNativeAdapter|undefined,latest=0;
      for(const adapter of [this.primary,...this.children.map(c=>c.adapter)]){
        const id=adapter.constructionPrompt();
        const order=id===undefined?undefined:this.submittedPrompts.get(id);
        if(order!==undefined&&order>latest){owner=adapter;latest=order;}
      }
      if(owner){
        const decision=owner.answer(f,messages);this.capture(owner,owner===this.primary?'combo-module':'parallel-trigger');
        if(decision)return this.output(decision,p.id);
        this.constructionHandoff=p.id;
        this.history.push({event:'unbound-construction-selection',prompt:p.id,opcode:p.opcode,origin:'coordinated-prompt-ownership',coordinatorSerial:++this.serial});
        if(this.history.length>256)this.history.shift();return;
      }
    }
    // A resolving sidecar owns its own selectors. Parent adapters have already
    // observed the public messages; they never get to guess these answers.
    // Before CHAIN_SOLVING exists, the newest submitted link owns its
    // construction costs/targets. Give it first refusal so an earlier pending
    // child cannot mistake that question for its own resolution selector.
    for(const c of [...this.children].reverse()){
      if(!c.adapter.executor.pendingPrompts().length)continue;
      const decision=c.adapter.answer(f,messages);this.capture(c.adapter,'parallel-trigger');
      if(decision)return this.output(decision,p.id);
      f=this.shared(frame);
    }
    const main=this.primary.answer(f,messages);this.capture(this.primary,'combo-module');
    if(main)return this.output(main,p.id);
    if(this.primary.executor.status().stopped){this.pause('primary-executor-stopped');return;}
    if(![12,16].includes(p.opcode)||this.primary.executor.status().module===null&&!this.primary.executor.pendingPrompts().length)return;
    f=this.shared(frame);
    const candidates=this.modules.filter(m=>sidecar(m)&&!Object.values(m.recovery??{}).some(x=>x?.length)&&
      !this.children.some(c=>c.module===m.id&&c.adapter.executor.pendingPrompts().length)&&!comboDeckGaps(m,this.deck).length&&
      !comboRequirements({...f,settled:false},m.requires).length&&!comboRequirements({...f,settled:false},m.steps[0].requires??{}).length);
    const scored=candidates.map(m=>{
      const score=this.scheduling?.score(structuredClone(m),structuredClone({...f,settled:false}))??0;
      if(!Number.isFinite(score))throw Error('Non-finite coordinated trigger score');
      return {m,score:m.priority+score};
    }).sort((a,b)=>b.score-a.score||a.m.id.localeCompare(b.m.id));
    let withheld=false,resourceWithheld=false;
    for(const {m} of scored){
      let accepted=false;
      const policy=this.scheduling?{score:this.scheduling.score,selected:(module:ComboModule,f:ComboFrame)=>{if(accepted)this.scheduling?.selected?.(module,f);}}:undefined;
      const adapter=new ComboModuleNativeAdapter(this.deck,[m],policy);
      const decision=adapter.answer(f,messages);
      if(!decision)continue;
      const parentState=this.primary.executor.status(),parent=this.modules.find(x=>x.id===parentState.module);
      const passable=p.opcode===12?p.choices.some(c=>c.value===0):!p.forced&&p.choices.some(c=>c.value===-1);
      const conflict=passable&&parent&&parentState.step!==null?comboSidecarResourceConflict(parent,parentState.step,parentState.pendingPrompt!==null,m,{...f,settled:false}):undefined;
      if(passable&&(conflict||this.fillsReservedSpace(m,f))){
        resourceWithheld||=!!conflict;
        withheld=true;this.history.push({event:'parallel-trigger-withheld',module:m.id,source:m.source,reason:conflict?'reserved-parent-resource':'reserved-main-monster-space',...(conflict?{reservation:conflict}:{}),origin:'parallel-trigger-policy',coordinatorSerial:++this.serial});
        if(this.history.length>256)this.history.shift();continue;
      }
      accepted=true;this.scheduling?.selected?.(structuredClone(m),structuredClone({...f,settled:false}));
      this.children.push({adapter,module:m.id,turn:frame.turn});this.capture(adapter,'parallel-trigger');
      return this.output(decision,p.id);
    }
    const status=this.primary.executor.status(),parent=this.modules.find(m=>m.id===status.module);
    const step=status.step===null?undefined:parent?.steps[status.step];
    const skip=step?.skipOptional;
    const declaredSkip=p.opcode===12&&!p.forced&&!status.pendingPrompt&&skip&&p.card&&
      comboMatches(p.card,skip.card)&&(p.description??p.card.description)===skip.confirmationDescription;
    const pass=(withheld||declaredSkip)&&p.choices.find(c=>c.value===(p.opcode===16?-1:0));
    if(pass&&parent&&step){
      const reason=withheld?(resourceWithheld?'preserve declared parent resources':'preserve reserved main monster space'):'declared optional trigger declined';
      const decision:ComboDecision={answer:{value:pass.value},reason,module:parent.id,step:step.id,source:parent.source};
      this.history.push({event:'decision',prompt:p.id,...decision,origin:withheld?'parallel-trigger-policy':'declared-trigger-policy',coordinatorSerial:++this.serial});if(this.history.length>256)this.history.shift();
      return this.output(decision,p.id);
    }
  }
}
