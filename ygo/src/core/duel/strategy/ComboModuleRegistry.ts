import type {ComboModule} from './ComboModuleContracts.ts';
import {ComboModuleExecutor} from './ComboModuleExecutor.ts';

/** Separate opt-in entry. Existing HERO/Maliss dispatch is deliberately unchanged.
 * Unbound scraped recipes cannot be passed here: only reviewed executable modules. */
export function createComboModuleExecutor(deck:{main:readonly number[];extra:readonly number[]},modules:readonly ComboModule[]){
  return new ComboModuleExecutor(deck,modules);
}

/** Small real-card adapter used to validate the common search interface. This is
 * an authored engine fixture, not a claim that any YGOMD route is now complete. */
export const reinforcementStratosModule:ComboModule={
  schema:'combo-module-1',id:'warrior.reinforcement-stratos',validation:'bound',priority:10,
  source:{url:'https://ygomd.com/combos?tag=MDM',stepIds:['authored-interface-fixture'],
    adaptation:'Independent Reinforcement of the Army → Stratos search fixture; not a bound website route.'},
  minimumMain:{32807846:1,40044918:1},minimumExtra:{},
  requires:{ownTurn:true,phases:[4,256],resources:[[{code:32807846,zone:2,count:1},{code:40044918,zone:1,count:1}]],absentLocks:['cannot-add-from-deck']},
  steps:[{id:'search',action:{kind:'activate',card:{code:32807846,zone:2},description:0},
    selections:[{kind:'places',opcode:18,optional:true,groups:[0,1,2,3,4].map(sequence=>[{controller:0,location:8,sequence}])},
      {kind:'cards',opcode:15,role:'search',groups:[[{code:40044918,zone:1}]]}],
    ensures:{resources:[[{code:40044918,zone:2,count:1}]]}}],
};
