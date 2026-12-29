/** Tactical context is public and independent of the bot's deck or answer card. */
export interface ThreatContext {
  ownLp?:number;
  battleDanger?:boolean;
  plannedSpecialSummons?:boolean;
  opponentMonsters?:readonly {code:number;type?:number;disabled?:boolean}[];
}
export function contextualPriority(effect:{card:number;locations?:number[];priority:number;tags?:readonly string[]},location:number,context:ThreatContext={}):number {
  if(context.battleDanger&&effect.tags?.some(t=>['battle_setup','attack_change'].includes(t)))return Math.max(95,effect.priority);
  if([23434538,42141493,84192580,87126721].includes(effect.card)&&context.plannedSpecialSummons===false)return 25;
  if(effect.card===93490856&&location===16&&context.ownLp!==undefined)
    return context.ownLp<=1200?120:effect.priority;
  if(effect.card===56495147&&location===16&&context.opponentMonsters)
    return context.opponentMonsters.some(c=>c.code===32519092||!!((c.type??0)&0x4000))?effect.priority:25;
  return effect.priority;
}

/** A capability describes what an answer does, not which named hand trap owns it. */
export type CounterMode='deck_effect'|'special_summon_effect'|'trap_activation'|'field_monster'|'field_card'|'monster_chain'|'spell_trap_chain'|'effect_chain'|'named_chain'|'ash'|'herald';
export interface CounterCapability {mode:CounterMode;negation?:'activation'|'effect';cost:number;flexibility:number;minimumPriority?:number}
export function counterCovers(mode:string,effect:{kind:string;tags:string[]},chain:{top:boolean;location:number;key:string},targetKeys:readonly string[]):boolean {
  if(mode==='deck_effect'||mode==='ash')return chain.top&&effect.tags.some(t=>['deck_to_hand','deck_to_grave','deck_special'].includes(t));
  if(mode==='special_summon_effect')return chain.top&&effect.tags.some(t=>t.endsWith('_special'));
  if(mode==='trap_activation')return chain.top&&effect.kind==='trap_activation';
  if(mode==='monster_chain')return chain.top&&effect.kind==='monster';
  if(mode==='spell_trap_chain')return chain.top&&['spell_activation','trap_activation','spell_effect','trap_effect'].includes(effect.kind);
  if(mode==='effect_chain')return chain.top;
  if(mode==='herald')return chain.top&&['monster','spell_activation','trap_activation'].includes(effect.kind);
  if(mode==='field_monster')return effect.kind==='monster'&&chain.location===4&&targetKeys.includes(chain.key);
  if(mode==='field_card')return [4,8].includes(chain.location)&&targetKeys.includes(chain.key);
  if(mode==='named_chain')return targetKeys.includes(chain.key);
  return false;
}
