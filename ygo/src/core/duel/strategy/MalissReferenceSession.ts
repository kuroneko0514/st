import {BrowserWorkerSession} from '../browser/BrowserWorkerSession.ts';
import type {BrowserDuelStart} from '../browser/BrowserDuelContract.ts';
import {createDeckStrategyPilot} from './DeckStrategyPilot.ts';
import {MALISS_REFERENCE_PROGRAMS,MALISS_COMPONENT_PROGRAMS} from './MalissReferencePrograms.ts';

/** Explicit opt-in opening session. Existing HERO/default session paths are untouched. */
export async function createMalissReferenceSession(assets:any,input:BrowserDuelStart&{malissProgram?:string}){
  if(input.heroReference)throw Error('A duel cannot have two player-zero reference pilots');
  if(input.malissProgram&&![...MALISS_COMPONENT_PROGRAMS,...MALISS_REFERENCE_PROGRAMS].some(p=>p.id===input.malissProgram))throw Error('Unknown Maliss program');
  const session=await BrowserWorkerSession.create(assets,input);
  const pilot=createDeckStrategyPilot(structuredClone(session.originalDecks[0]),input.malissProgram);
  const state=()=>({...session.nativeState(),malissReference:pilot.status()});
  const advance=async()=>{
    for(let budget=0;budget<500;budget++){
      if(!session.prompt||session.prompt.player!==0||session.winner||session.fault||session.disposed)return;
      // Display text replaces numeric descriptions; execute against the raw core prompt.
      const planned=pilot.answer({...session.state(),prompt:session.prompt},session.messages);
      if(!planned)return;
      await session.respond(session.prompt.id,planned.answer);
    }
    pilot.pause('reference_action_budget');
  };
  try{await advance();}catch(error){session.dispose();throw error;}
  return {session,pilot,state,advance,dispose:()=>session.dispose(),respond:async(id:string,answer:any)=>{
    if(session.prompt?.player===0)pilot.pause('manual_response');
    await session.respond(id,answer);await advance();return state();
  }};
}
