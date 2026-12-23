import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {utilityPlans,utilitySelection,type UtilityFrame,type UtilityPlan} from './SharedUtilityPolicy.ts';
import type {PublicEffect} from './SharedPublicEffects.ts';
/** Bounded exploratory fallback for an explicitly automated deck without a
 * registered strategy. It uses native offers, not guessed effect legality.
 * Unknown effects remain heuristics, with a distinct trace origin. */
export class SharedDefaultPilot {
  program:null=null;remaining:number[]=[];stopped=false;
  private used=new Set<string>();private cursor=0;private chains:PublicEffect[]=[];
  private active?:UtilityPlan;private selector=0;private actions=0;private turn=-1;
  private drawLocked=false;private resolving:number|undefined;private negated=new Set<number>();
  trace:any[]=[];
  constructor(readonly deck:{main:number[];extra:number[]}){this.deck=artworkDeck(deck);}
  pause(reason:string){this.stopped=true;this.trace.push({event:'aborted',reason});}
  status(){return {program:null,stopped:this.stopped,remaining:[],usedEffects:[...this.used],trace:this.trace,origin:'default-exploration'};}
  inheritDuelRestrictions(_:unknown){}
  answer(state:any,messages:any[]):{answer:any;reason:string}|undefined{
    state=artworkView(state);messages=artworkMessages(messages);
    if(this.stopped)return;
    if(this.turn!==state.turn){this.turn=state.turn;this.used.clear();this.actions=0;this.drawLocked=false;}
    for(const m of messages.slice(this.cursor)){
      const b=Uint8Array.from(m.raw.match(/../g)??[],(x:string)=>parseInt(x,16)),v=new DataView(b.buffer);
      if(m.opcode===70&&b.length>=17){const card=v.getUint32(1,true)&0x7fffffff,description=v.getUint32(12,true);this.chains[b[16]-1]={card,description,owner:b[9],location:b[6],sequence:b[7],effect:description>=card*16&&description<card*16+16?description-card*16:0,key:String(b[16]),targets:[]};}
      if(m.opcode===83&&b.length===2+b[1]*4){const link=this.resolving!==undefined?this.chains[this.resolving]:this.chains.filter(Boolean).at(-1);if(link&&!link.resolved){const targets=[...(link.targets??[])];for(let i=2;i+3<b.length;i+=4){const t={controller:b[i],location:b[i+1],sequence:b[i+2]};if(!targets.some(x=>x.controller===t.controller&&x.location===t.location&&x.sequence===t.sequence))targets.push(t);}link.targets=targets;}}
      if(m.opcode===72)this.resolving=b[1]-1;
      if([75,76].includes(m.opcode)){this.negated.add(b[1]-1);if(this.chains[b[1]-1])this.chains[b[1]-1].disabled=true;}
      if(m.opcode===73){const idx=b[1]?b[1]-1:this.resolving;if(idx!==undefined){const link=this.chains[idx];if(link){if(link.card===94145021&&!this.negated.has(idx))this.drawLocked=true;link.resolved=true;}}this.resolving=undefined;}
      if(m.opcode===74){this.chains=[];this.active=undefined;this.negated.clear();this.resolving=undefined;}
    }this.cursor=messages.length;
    const p=state.prompt;if(!p||p.player!==0||p.retry)return;
    const f:UtilityFrame={...state,used:this.used,chains:this.chains.filter(Boolean),lp:state.lp??[8000,8000]};
    const emit=(answer:any,reason:string)=>{this.trace.push({event:'default_decision',prompt:p.id,origin:'default-exploration',reason,answer});return {answer,reason};};
    if(this.active&&[14,15].includes(p.opcode)){
      const selected=utilitySelection(p,this.active.selectors[this.selector],f,{drawLocked:this.drawLocked});
      if(selected){if(selected.advance)this.selector++;return emit(selected.answer,'shared utility selector');}
    }
    if([11,12,16].includes(p.opcode))for(const plan of utilityPlans(f,{drawLocked:this.drawLocked})){
      const match=(c:any)=>c?.controller===0&&c.code===plan.card&&c.location===plan.location;
      const option=p.opcode===12&&match(p.card)?{value:1}:p.choices?.find((c:any)=>match(c.card)&&['发动','连锁发动'].includes(c.label));
      if(!option)continue;this.active=plan;this.selector=0;this.used.add(`${plan.card}:${plan.effect}`);return emit({value:option.value},plan.reason);
    }
    if(p.opcode===11){
      if(this.actions++>=32){const end=p.choices.find((c:any)=>c.label==='结束回合');if(end)return emit({value:end.value},'default action budget exhausted');return;}
      const options=p.choices.filter((c:any)=>c.card?.controller===0&&!this.used.has(`offer:${c.card.code}:${c.card.location}:${c.card.description??c.label}`));
      const pick=options.find((c:any)=>c.label==='发动')??options.find((c:any)=>c.label==='特殊召唤')??options.find((c:any)=>c.label==='通常召唤')??options.find((c:any)=>c.label==='覆盖魔法／陷阱');
      if(pick){this.used.add(`offer:${pick.card.code}:${pick.card.location}:${pick.card.description??pick.label}`);return emit({value:pick.value},'no registered deck strategy: explore a native legal action');}
      const ownAttackers = (state.cards ?? []).filter((c: any) => c.controller === 0 && c.location === 4 && ((c.position ?? 0) & 1) && (c.attack ?? 0) > 0);
      const foes = (state.cards ?? []).filter((c: any) => c.controller === 1 && c.location === 4);
      const canWinFight = ownAttackers.some((a: any) =>
        foes.length === 0 || foes.some((f: any) => ((f.position ?? 0) & 1) ? (a.attack ?? 0) > (f.attack ?? 0) : (a.attack ?? 0) > (f.defense ?? 0)),
      );
      const enterBattle = canWinFight ? p.choices.find((c: any) => c.label === '进入战斗阶段') : undefined;
      const exit = enterBattle ?? p.choices.find((c: any) => c.label === '结束回合') ?? p.choices.find((c: any) => c.label === '进入战斗阶段') ?? p.choices[0];
      if (exit) return emit({ value: exit.value }, enterBattle ? 'default enter battle phase' : 'default end main phase');
      return;
    }
    if (p.opcode === 10) {
      const ownBySeq = new Map<string, any>(
        (state.cards ?? [])
          .filter((c: any) => c.controller === 0 && c.location === 4)
          .map((c: any) => [`${c.location}:${c.sequence}`, c]),
      );
      const foes = (state.cards ?? []).filter((c: any) => c.controller === 1 && c.location === 4);
      const attacks = (p.choices ?? []).filter((c: any) => c.label === '攻击' && c.card);
      const bestAttack = attacks
        .map((c: any) => ({ choice: c, atk: ownBySeq.get(`${c.card.location}:${c.card.sequence}`)?.attack ?? c.card.attack ?? 0 }))
        .filter(({ choice, atk }: any) => {
          if (atk <= 0) return false;
          if (foes.length === 0 || choice.card.direct) return true;
          return foes.some((f: any) => ((f.position ?? 0) & 1) ? atk > (f.attack ?? 0) : atk > (f.defense ?? 0));
        })
        .sort((a: any, b: any) => b.atk - a.atk)[0]?.choice;
      if (bestAttack) return emit({ value: bestAttack.value }, 'default favorable attack');
      const exit = p.choices?.find((c: any) => ['进入主要阶段 2', '结束回合'].includes(c.label)) ?? p.choices?.[0];
      if (exit) return emit({ value: exit.value }, 'default battle phase exit');
    }
    if(p.opcode===16){if(p.forced&&p.choices?.length)return emit({value:p.choices[0].value},'default forced chain trigger');return emit({value:-1},'default chain pass');}
    if(p.opcode===12)return emit({value:1},'default optional trigger exploration');
    if(p.opcode===13)return emit({value:1},'default effect confirmation');
    if(p.opcode===30)return emit({value:0},'default decline battle replay');
    if([14,132,142,143].includes(p.opcode)){if(p.choices?.length)return emit({value:p.choices[0].value},'default legal choice');if(p.announceCards?.length)return emit({value:p.announceCards[0].code},'default card declaration');}
    if([140,141].includes(p.opcode)&&p.choices?.length){const count=Math.max(1,p.count??1);if(p.kind==='bits'||(p.count!==undefined&&p.kind!=='choice'))return emit({indices:Array.from({length:Math.min(count,p.choices.length)},(_,i)=>i)},'default legal race/attribute bits');return emit({value:p.choices[0].value},'default legal race/attribute choice');}
    if(p.opcode===20&&p.cards?.length){const need=Math.max(1,p.min??1),limit=Math.min(p.cards.length,p.max??p.cards.length),picked:number[]=[];let weight=0;for(const x of p.cards.map((c:any,i:number)=>({i,w:Math.max(1,c.tribute??1)})).sort((a:any,b:any)=>b.w-a.w||a.i-b.i)){if(picked.length>=limit)break;picked.push(x.i);weight+=x.w;if(weight>=need)break;}if(weight>=need)return emit({indices:picked},'default legal tribute selection');if(p.cancelable)return emit({cancel:true},'default cancel unpayable tribute');}
    if(p.opcode===23&&Array.isArray(p.cards)){const target=p.target??0,mode=p.mode??0,mandatory=(p.mandatory??[]) as any[],min=p.min??0,max=Math.min(p.cards.length,mode===1?p.cards.length:(p.max||p.cards.length));const vals=(c:any)=>{const raw=(c.parameter??c.level??1)>>>0,lo=raw&0x80000000?raw&0x7fffffff:raw&0xffff,hi=raw&0x80000000?lo:(raw>>>16)||lo;return mode===0&&lo!==hi?[lo,hi]:[Math.max(lo,hi)];};let base=0;for(const m of mandatory)base+=vals(m)[0];const dfs=(start:number,picked:number[],sum:number):number[]|undefined=>{if(mode===1?sum>=target:(sum===target&&(picked.length>=min||!picked.length&&mandatory.length>0)))return [...picked];if(picked.length>=max||mode===0&&sum>target)return;for(let i=start;i<p.cards.length;i++)for(const v of vals(p.cards[i])){const hit=dfs(i+1,[...picked,i],sum+v);if(hit)return hit;}};const found=dfs(0,[],base);if(found)return emit({indices:found},'default legal material sum');}
    if(p.opcode===15&&p.cards.length>=p.min)return emit({indices:Array.from({length:p.min},(_,i)=>i)},'default legal selection, no effect-specific ranking');
    if(p.opcode===26){if(p.finishable)return emit({cancel:true},'finish native legal material group');if(p.cards.length)return emit({indices:[0]},'extend native material group');}
    if([18,24].includes(p.opcode)&&p.places?.length){const count=Math.max(1,p.count??1);const indices=p.places.map((c:any,i:number)=>({c,i})).sort((a:any,b:any)=>Number(a.c.controller!==0)-Number(b.c.controller!==0)||a.i-b.i).slice(0,count).map((x:any)=>x.i);if(indices.length===count)return emit({indices},'default legal placement');}
    if(p.opcode===19){const pos=p.choices.find((c:any)=>c.value===1)??p.choices[0];if(pos)return emit({value:pos.value},'default face-up position');}
    if([21,25].includes(p.opcode))return emit({indices:p.cards.map((_:any,i:number)=>i)},'default stable ordering');
    return;
  }
}
