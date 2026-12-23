import type {ComboCard} from './ComboModuleContracts.ts';

export interface ComboBattleFeedback {promptId:string;kind:'resolved'|'attack-negated'|'unavailable'}
/** Completion of one explicitly selected own attack. Announcement is
 * insufficient: its own subsequent DAMAGE_STEP_END completes the action.
 * A lethal attack instead ends in BATTLE/DAMAGE/WIN without a damage-step-end
 * message. The battle must match the announced attacker and target.
 * An attack-negation or a different/replayed target cannot borrow that event. */
export class ComboBattleObserver {
  private pending?:{id:string;actor:ComboCard;target?:ComboCard;announced:boolean;damageStarted:boolean;lethal?:{damage?:number;stage:'battle'|'damage'}};
  begin(id:string,actor:ComboCard,target?:ComboCard){
    if(!id||!Number.isSafeInteger(actor.code)||actor.code<=0||actor.controller!==0||actor.location!==4||!Number.isInteger(actor.sequence)||actor.sequence<0||actor.sequence>6)throw Error('Attack requires an exact own field actor');
    if(target&&(!Number.isSafeInteger(target.code)||target.code<=0||target.controller!==1||target.location!==4||!Number.isInteger(target.sequence)||target.sequence<0||target.sequence>6||!((target.position??0)&5)))throw Error('Monster attack requires an exact public opposing field target');
    if(this.pending){
      const sameTarget=!target&&!this.pending.target||target&&this.pending.target&&target.code===this.pending.target.code&&target.sequence===this.pending.target.sequence;
      if(this.pending.id===id&&this.pending.actor.code===actor.code&&this.pending.actor.sequence===actor.sequence&&sameTarget)return;
      throw Error('An attack is already pending');
    }
    this.pending={id,actor:{...actor},target:target?{...target}:undefined,announced:false,damageStarted:false};
  }
  reconcile(pendingPrompts:readonly string[]){if(this.pending&&!pendingPrompts.includes(this.pending.id))this.pending=undefined;}
  observe(bytes:Uint8Array):ComboBattleFeedback[]{
    const p=this.pending;if(!p||!bytes.length)return [];
    const finish=(kind:ComboBattleFeedback['kind'])=>{this.pending=undefined;return [{promptId:p.id,kind}];};
    if(p.lethal){
      if(p.lethal.stage==='battle'&&bytes.length===6&&bytes[0]===91&&bytes[1]===1){
        const damage=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(2,true);
        if(damage>0&&(p.lethal.damage===undefined||damage===p.lethal.damage)){p.lethal.stage='damage';return [];}
      }
      if(p.lethal.stage==='damage'&&bytes.length===3&&bytes[0]===5&&bytes[1]===0&&bytes[2]===1)return finish('resolved');
      p.lethal=undefined;
    }
    if(bytes[0]===5)return finish('unavailable');
    if(bytes[0]===111&&bytes.length===27&&p.announced&&p.damageStarted&&
      bytes[1]===p.actor.controller&&bytes[2]===4&&bytes[3]===p.actor.sequence){
      if(p.target){
        if(bytes[14]===p.target.controller&&bytes[15]===p.target.location&&bytes[16]===p.target.sequence)p.lethal={stage:'battle'};
      }else if(bytes.slice(14,18).every(x=>x===0)){
        const damage=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt32(5,true);
        if(damage>0)p.lethal={damage,stage:'battle'};
      }
      return [];
    }
    if(bytes[0]===110&&bytes.length>=9){
      const own=bytes[1]===p.actor.controller&&bytes[2]===p.actor.location&&bytes[3]===p.actor.sequence;
      const target=p.target?bytes[5]===p.target.controller&&bytes[6]===p.target.location&&bytes[7]===p.target.sequence:bytes[6]===0;
      if(own&&target){p.announced=true;return [];}
      if(own||p.announced)return finish('unavailable');
    }
    if(bytes[0]===113&&p.announced)p.damageStarted=true;
    if(bytes[0]===50&&bytes.length>=17&&!p.damageStarted){
      for(const c of [p.actor,p.target]){
        if(!c||bytes[5]!==c.controller||bytes[6]!==c.location||bytes[7]!==c.sequence)continue;
        if(bytes[9]!==c.controller||bytes[10]!==4)return finish('unavailable');
        c.sequence=bytes[11];
      }
    }
    if(bytes[0]===112&&p.announced)return finish('attack-negated');
    if(bytes[0]===114&&p.announced)return finish('resolved');
    if(bytes[0]===40)return finish('unavailable');
    if(bytes[0]===41&&bytes.length>=3){
      const phase=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint16(1,true);
      if([256,512].includes(phase))return finish('unavailable');
    }
    return [];
  }
}
