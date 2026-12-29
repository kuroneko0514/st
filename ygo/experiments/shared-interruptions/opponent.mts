/** Current public evidence, separate from long-lived archetype recognition. */
export type OpponentState={
  phase:number; handCount:number; usedFieldEffects:number[];
  monsters:{code:number; sequence:number; attribute:number; disabled:boolean}[];
  wyrmOrSwordsoulInGrave:boolean;
};

// Chixiao's summon search and quick negate share the same once-per-turn use.
export function fieldNegateRisk(state?:OpponentState):'public_cost'|'possible_hand_cost'|undefined {
  if(!state || state.usedFieldEffects.includes(69248256) ||
     !state.monsters.some(c=>c.code===69248256&&!c.disabled))return;
  if(state.wyrmOrSwordsoulInGrave)return 'public_cost';
  if(state.handCount>0)return 'possible_hand_cost';
}

// Cartesia can use herself plus a LIGHT/DARK monster for Granguignol.
// This is a possible escape: the opponent's hidden Extra Deck is not inspected.
export function fusionEscape(state:OpponentState|undefined, card:number, sequence:number):boolean {
  if(!state || ![4,256].includes(state.phase) || state.usedFieldEffects.includes(95515789))return false;
  const cartesia=state.monsters.find(c=>c.code===95515789&&!c.disabled&&c.sequence!==sequence);
  return !!cartesia && state.monsters.some(c=>c.code===card&&c.sequence===sequence&&!!(c.attribute&48));
}

/** Removing this public board can still leave delayed destruction and Fusion follow-up.
 * These are possible responses, not claims about the hidden Extra Deck. */
export function tributeResetRisks(state?:OpponentState):string[] {
  if(!state)return [];
  const risks:string[]=[];
  if(state.monsters.some(c=>c.code===44146295))risks.push('mirrorjade_leave_field');
  if([4,256].includes(state.phase)&&!state.usedFieldEffects.includes(95515789)&&
     state.monsters.some(c=>c.code===95515789&&!c.disabled))risks.push('live_cartesia_fusion');
  return risks;
}

export type PublicChainEffect={card:number; description:number; owner:number; location:number; sequence?:number; disabled:boolean};

/** Mirrorjade chooses a monster at resolution, so no activation target exists. */
export function nonTargetingRemovalRisks(chains:PublicChainEffect[]=[]):string[] {
  return chains.some(c=>c.owner===1&&c.card===44146295&&c.location===4&&!c.disabled&&
    c.description===44146295*16)?['pending_monster_banish']:[];
}
