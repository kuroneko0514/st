import {BrowserWorkerSession} from '../browser/BrowserWorkerSession.ts';
import type {BrowserDuelStart} from '../browser/BrowserDuelContract.ts';
import type {ComboFrame,ComboCard,ComboModule} from './ComboModuleContracts.ts';
import {ComboRouteLibrary} from './ComboRouteLibrary.ts';
import {ComboModuleNativeAdapter,comboPublicOpponentHandCount} from './ComboModuleNativeAdapter.ts';
import {comboDeckGaps} from './ComboModuleRules.ts';
import {ComboCorpusPlanner} from './ComboCorpusPlanner.ts';
import {ComboModuleCoordinator} from './ComboModuleCoordinator.ts';
import {comboNeedsOwnerObservation,comboReadOwnFieldOwners,comboWithOwnFieldOwners} from './ComboNativeOwners.ts';

/** Start an independent session with one authored sequence and its explicit
 * prerequisite stages and recovery dependencies. */
export async function createComboRouteSession(assets:unknown,input:BrowserDuelStart,options:{
  library:ComboRouteLibrary;routeId:number;moduleId:string;
  restrictions:(state:ReturnType<BrowserWorkerSession['state']>)=>Pick<ComboFrame,'normalAvailable'|'used'|'locks'>;
}){
  if(input.heroReference||input.heroReferenceProgram)throw Error('Two reference controllers are not allowed');
  const loaded=await options.library.modulesFor(options.routeId);
  const byId=new Map(loaded.map(module=>[module.id,module]));
  const selected=byId.get(options.moduleId);
  if(!selected)throw Error('Module is not associated with this source route');
  if(selected.source.stepIds.includes('authored-interface-fixture')||selected.id.startsWith('common.normal.'))throw Error('A source sequence must be selected explicitly');
  const row=options.library.route(options.routeId);
  const proof=[row?.execution,row?.nativeAdaptation].find(certificate=>certificate?.module===selected.id);
  const recoveryId=proof?.recoveryEntryModule??row?.branchExecutions?.find(certificate=>certificate.module===selected.id)?.recoveryEntryModule;
  const prerequisiteIds=[...(recoveryId?[recoveryId]:[]),...(proof?.prerequisiteModules??[])];
  const dependencyIds=[...prerequisiteIds,...(proof?.parallelTriggerModules??[])];
  const dependencies=dependencyIds.map(id=>{
    const stage=byId.get(id);
    if(!stage)throw Error('Missing certified source dependency');
    return stage;
  });
  const required=[...dependencies,selected];
  const ids=new Set(required.map(module=>module.id));
  for(const id of ids){const m=byId.get(id)!;for(const targets of Object.values(m.recovery??{}))for(const target of targets??[])ids.add(target);}
  const modules=loaded.filter(m=>ids.has(m.id));
  const session=await BrowserWorkerSession.create(assets,input);
  try{
    const deck=structuredClone(session.originalDecks[0]);
    const gaps=[...new Set(required.flatMap(module=>comboDeckGaps(module,deck)))];
    if(gaps.length)throw Error(`Source sequence deck gaps: ${gaps.join(',')}`);
    const coordinate=dependencyIds.length>0||modules.some(module=>module.steps.some(step=>step.skipOptional));
    return await attachComboSession(session,modules,options.restrictions,{routeId:options.routeId,selectedModule:options.moduleId},undefined,coordinate);
  }catch(error){session.dispose();throw error;}
}

/** Explicit generic entry for composition experiments. Existing HERO/Maliss
 * dispatch stays intact. Matching a component never declares a whole deck known. */
export async function createComboDeckSession(assets:unknown,input:BrowserDuelStart,options:{
  library:ComboRouteLibrary;includePrimitives?:boolean;useCorpusHints?:boolean;coordinateTriggers?:boolean;
  restrictions:(state:ReturnType<BrowserWorkerSession['state']>)=>Pick<ComboFrame,'normalAvailable'|'used'|'locks'>;
}){
  if(input.heroReference||input.heroReferenceProgram)throw Error('Two reference controllers are not allowed');
  const session=await BrowserWorkerSession.create(assets,input);
  try{
    const match=await options.library.modulesForDeck(session.originalDecks[0],{includePrimitives:options.includePrimitives});
    const {modules,...coverage}=match;
    const planner=options.useCorpusHints?new ComboCorpusPlanner(options.library.planningRows(),modules.filter(m=>!comboDeckGaps(m,session.originalDecks[0]).length)):undefined;
    return await attachComboSession(session,modules,options.restrictions,{routeId:null,selectedModule:null,coverage},planner,options.coordinateTriggers);
  }catch(error){session.dispose();throw error;}
}

/** Corpus-wide explicit entry. The actual YDK selects reusable capabilities;
 * matching source starters supplies bounded hints, not unparsed branch logic. */
export function createComboCorpusSession(assets:unknown,input:BrowserDuelStart,options:{
  library:ComboRouteLibrary;includePrimitives?:boolean;coordinateTriggers?:boolean;
  restrictions:(state:ReturnType<BrowserWorkerSession['state']>)=>Pick<ComboFrame,'normalAvailable'|'used'|'locks'>;
}){
  return createComboDeckSession(assets,input,{...options,useCorpusHints:true,coordinateTriggers:options.coordinateTriggers??true});
}

async function attachComboSession(session:BrowserWorkerSession,modules:ComboModule[],restrictions:(state:ReturnType<BrowserWorkerSession['state']>)=>Pick<ComboFrame,'normalAvailable'|'used'|'locks'>,identity:Record<string,unknown>,planner?:ComboCorpusPlanner,coordinateTriggers=false){
  try{
    const deck=structuredClone(session.originalDecks[0]);
    const scheduling=planner?{
      score:(m,f)=>planner.score(m,f),selected:(m,f)=>planner.selected(m,f),
    } satisfies import('./ComboModuleContracts.ts').ComboScheduling:undefined;
    const adapter=coordinateTriggers?new ComboModuleCoordinator(deck,modules,scheduling):new ComboModuleNativeAdapter(deck,modules,scheduling);
    const observeOwners=comboNeedsOwnerObservation(modules);
    const advance=async()=>{
      for(let budget=0;budget<128;budget++){
        if(session.fault||session.disposed)return;
        const prompt=session.prompt,state=session.state();
        // Read own remaining multiset; strip hidden deck order and all opposing
        // private cards before constructing the executor view.
        const cards=state.cards as ComboCard[];
        const ownDeck=cards.filter(c=>c.controller===0&&c.location===1).sort((a,b)=>a.code-b.code).map((c,i)=>({...c,sequence:i}));
        const publicCards=cards.filter(c=>c.location!==1&&(c.controller===0||![2,64].includes(c.location)&&!!((c.position??0)&5)));
        const known=[...ownDeck,...publicCards],observed=observeOwners?comboWithOwnFieldOwners(known,comboReadOwnFieldOwners(session.host,session.duel)):known;
        const decision=adapter.answer({...state,cards:observed,prompt:prompt?.player===0?prompt:null,...restrictions(state),opponentHandCount:comboPublicOpponentHandCount(cards)},session.messages);
        // Observe our just-resolved effects even when the next question belongs
        // to the opponent. The executor must never answer their question.
        // The final winning attack has no next question. Observe its native
        // terminal messages above before returning, without submitting anew.
        if(!prompt||session.winner||!decision||prompt.player!==0)return;
        await session.respond(prompt.id,decision.answer);
      }
      adapter.executor.pause('source-session-action-budget');
    };
    const state=()=>({...session.nativeState(),comboRoute:{...identity,...adapter.executor.status(),...(planner?{planner:planner.status()}:{})}});
    await advance();
    return {session,adapter,advance,state,dispose:()=>session.dispose(),respond:async(id:string,answer:unknown)=>{
      if(session.prompt?.player===0)adapter.executor.pause('manual-response');
      await session.respond(id,answer);await advance();return state();
    }};
  }catch(error){session.dispose();throw error;}
}
