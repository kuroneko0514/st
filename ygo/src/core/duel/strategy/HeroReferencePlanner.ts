import { heroCardPredicates } from './HeroCardPredicates.ts';
import catalog from '../../../../assets/strategies/hero-references.json' with {type:'json'};
import { HERO_REFERENCE_PROGRAMS, HERO, ZONES, HERO_FACTS, type ReferenceProgram, type ReferenceStep } from './HeroReferencePrograms.ts';

export interface ReferenceCard {code:number;controller:number;location:number;position?:number;status?:number;sequence?:number;type?:number;sets?:number[];level?:number;race?:number;attribute?:number;attack?:number;defense?:number;baseAttack?:number;link?:number;linkMarker?:number;overlays?:number[]}
export interface ReferenceView {
  turn:number;turnPlayer:number;normalUsed:boolean;
  phase?:number;
  heroLocked?:boolean;
  priorNonHeroSpecial?:boolean;
  cards:ReferenceCard[];
  allCards?:ReferenceCard[];
  lp?:readonly number[];
  deck:{main:number[];extra:number[]};
  prompt:any;
  /** Only the currently resolving, already-public own chain may bind a forced selector. */
  resolving?:{card:number;description:number;location:number;contract?:unknown};
  publicChain?:{card:number;owner:number}[];
  activeSelector?:boolean;
  hintedCard?:number;
  hint?:number;
}
type EffectCard=ReferenceCard&{description?:number};
export type ReferenceOffer={value:number;card:EffectCard;description?:number};
type DecisionStep={program:string;step:ReferenceStep;index:number};
export type ReferenceDecision=({kind:'module';offer:ReferenceOffer}|{kind:'announced'})&DecisionStep|
  {kind:'none'|'wait'|'aborted'|'complete';reason:string;program?:string};

const { isHero, isDestiny } = heroCardPredicates<ReferenceCard>(HERO_FACTS);
export { isHero };
export function referenceOffer(step:ReferenceStep,view:ReferenceView):ReferenceOffer|undefined {
  const p=view.prompt,a=step.action;
  if(!p||p.player!==0)return;
  if(a.op==='activate'&&a.card===HERO.devicer&&a.effect===0&&view.priorNonHeroSpecial)return;
  if(a.op==='special_summon'&&view.heroLocked&&!isHero({code:a.card,location:64,controller:0}))return;
  const label=({activate:p.opcode===16?'连锁发动':'发动',summon:'通常召唤',
    special_summon:'特殊召唤',set_spell:'覆盖魔法／陷阱'} as Record<string,string>)[a.op];
  const choices=p.opcode===12&&a.op==='activate'?[{...p,value:1}]:
    p.opcode===11||p.opcode===16&&a.op==='activate'?(p.choices??[]).filter((c:any)=>c.label===label):[];
  for(const choice of choices){
    const offered=choice.card;
    const code=choice.code||offered?.code;
    if(code!==a.card||(offered?.controller??0)!==0||
      (offered?.location!==undefined&&offered.location!==ZONES[a.from]))continue;
    const matches=view.cards.filter(c=>c.code===code&&c.controller===0&&c.location===ZONES[a.from]&&
      (offered?.sequence===undefined||c.sequence===offered.sequence));
    const known=matches.length===1?matches[0]:undefined;
    if(!known&&(!offered||offered.location===undefined||offered.sequence===undefined&&matches.length>1))continue;
    const card={...known,...offered,code,controller:0,location:ZONES[a.from],status:known?.status??offered?.status};
    if(a.op==='activate'&&a.from==='monster'&&((card.status??0)&1))continue;
    const description=[choice.description,choice.descriptionId,offered?.description].find(d=>typeof d==='number');
    if(a.op!=='activate'||description===a.card*16+a.effect||
      description!==undefined&&step.descriptions?.includes(description)||step.allowZero&&description===0||
      p.opcode===12&&step.window==='trigger'&&description===221)
      return {value:choice.value,card,description};
  }
}

/** Browser-safe planner, shared verbatim by the native harness through its JSON adapter. */
export class HeroReferencePlanner {
  program:ReferenceProgram|null=null;
  remaining:number[]=[];
  startedTurn=0;
  stopped=false;
  trace:Record<string,unknown>[]=[];
  readonly enabled:boolean;
  readonly onlyProgram?:string;
  constructor(enabled=true,onlyProgram?:string){this.enabled=enabled;this.onlyProgram=onlyProgram;}

  coverage(deck:ReferenceView['deck']) {
    const count=(codes:number[])=>codes.reduce<Record<number,number>>((m,c)=>(m[c]=(m[c]??0)+1,m),{});
    const main=count(deck.main),extra=count(deck.extra);
    return HERO_REFERENCE_PROGRAMS.map(program=>({id:program.id,sourceIds:program.sourceIds,kind:program.kind,
      missing:[...Object.entries(program.minimumMain).filter(([id,n])=>(main[+id]??0)<n).map(([id,n])=>({card:+id,zone:'main',count:n-(main[+id]??0)})),
               ...Object.entries(program.minimumExtra).filter(([id,n])=>(extra[+id]??0)<n).map(([id,n])=>({card:+id,zone:'extra',count:n-(extra[+id]??0)}))]}));
  }

  resources(step:ReferenceStep,view:ReferenceView):boolean {
    const available=[...view.cards];
    const overlay=[...(view.cards.find(c=>c.controller===0&&c.location===4&&c.code===step.action.card)?.overlays??[])];
    for(const moved of step.costToGrave??[]){
      const index=overlay.indexOf(moved.card);
      if(index<0)return false;overlay.splice(index,1);
      available.push({code:moved.card,controller:0,location:16});
    }
    return step.nodes.every(node=>{
      if(!['select','reference_materials'].includes(node.op))return true;
      if(node.groups?.every(g=>g.cards.every(c=>c.zone==='overlay')))return true;
      return node.groups?.some(group=>{
        const taken=new Set<number>();
        return group.cards.every(selector=>{
          const zones=(node.materialZones??[selector.zone]).map(zone=>ZONES[zone]);
          const index=available.findIndex((card,i)=>!taken.has(i)&&card.controller===0&&card.code===selector.card&&zones.includes(card.location)&&(selector.sequence===undefined||card.sequence===selector.sequence)&&
            (card.location!==32||!!(card.position!&5)));
          if(index<0)return false;taken.add(index);return true;
        });
      })??false;
    });
  }

  next(view:ReferenceView):ReferenceDecision {
    if(!this.enabled)return {kind:'none',reason:'disabled'};
    if(this.stopped)return {kind:'aborted',program:this.program?.id,reason:'legacy_recovery'};
    if(!this.program){
      if(view.prompt?.opcode!==11||view.prompt.player!==0||view.turnPlayer!==0)return {kind:'none',reason:'not_own_main'};
      const covered=new Set(this.coverage(view.deck).filter(p=>!p.missing.length).map(p=>p.id));
      const candidates=HERO_REFERENCE_PROGRAMS.filter(program=>(!this.onlyProgram||program.id===this.onlyProgram)&&covered.has(program.id)&&
        program.starting.all.every(code=>view.cards.some(c=>c.controller===0&&c.location===2&&c.code===code))&&
        (!program.starting.any||program.starting.any.some(code=>view.cards.some(c=>c.controller===0&&c.location===2&&c.code===code)))&&
        (!program.starting.heroCost||view.cards.some(c=>c.controller===0&&c.location===2&&
          isHero(c)&&
          (!program.starting.all.includes(c.code)||view.cards.filter(d=>d.controller===0&&d.location===2&&d.code===c.code).length>program.starting.all.filter(x=>x===c.code).length)))&&
        (!view.normalUsed||!program.steps.some(s=>s.action.op==='summon'))&&
        referenceOffer(program.steps[0],view)&&this.resources(program.steps[0],view));
      if(!candidates.length)return {kind:'none',reason:'no_bound_route'};
      const held=(code:number)=>view.cards.some(c=>c.controller===0&&c.location===2&&c.code===code);
      const routeRank=(program:ReferenceProgram)=>{
        const matches=program.steps.filter(s=>s.skipSearchIfHeld!==undefined&&held(s.skipSearchIfHeld)).length;
        const mixed=program.sourceIds.some(id=>id===713||id===824);
        const livePackage=mixed&&(held(HERO.habakiri)||held(HERO.betrayal)||held(HERO.engraver));
        return Number(livePackage)*10+matches;
      };
      this.program=candidates.sort((a,b)=>routeRank(b)-routeRank(a))[0];this.startedTurn=view.turn;
      this.remaining=this.program.steps.map((_,i)=>i);
      this.trace.push({event:'selected',program:this.program.id,sourceIds:this.program.sourceIds,turn:view.turn});
    }
    const fork=this.program.recoveryFork;
    if(fork&&this.remaining.length&&this.remaining[0]<=fork.before&&view.cards.some(c=>c.controller===0&&c.code===fork.token&&c.location===4)){
      const target=HERO_REFERENCE_PROGRAMS.find(p=>p.id===fork.program)!;
      const covered=this.coverage(view.deck).find(p=>p.id===target.id);
      if(covered&&!covered.missing.length){
        this.trace.push({event:'public_board_recovery',from:this.program.id,to:target.id,token:fork.token});
        this.program=target;this.remaining=target.steps.map((_,i)=>i).slice(fork.after);
      }
    }
    if(!this.remaining.length)return {kind:'complete',program:this.program.id,reason:'actions_issued_goal_requires_observation'};
    let first=this.program.steps[this.remaining[0]];
    if(first.optional&&first.chainCard!==undefined&&view.prompt?.opcode===11&&!view.publicChain?.length){
      this.trace.push({event:'response_window_passed',step:first.id});this.remaining.shift();return this.next(view);
    }
    if(first.skipSearchIfHeld!==undefined&&
      !view.cards.some(c=>c.controller===0&&c.code===first.skipSearchIfHeld&&c.location===1)&&
      view.cards.some(c=>c.controller===0&&c.code===first.skipSearchIfHeld&&c.location===2)){
      this.trace.push({event:'search_already_drawn',step:first.id});this.remaining.shift();return this.next(view);
    }
    const searchTarget=first.nodes.find(n=>n.op==='select')?.groups?.[0]?.cards;
    if(first.optional&&first.window==='trigger'&&searchTarget?.length===1&&searchTarget[0].zone==='deck'&&
      !view.cards.some(c=>c.code===searchTarget[0].card&&c.location===1)&&view.cards.some(c=>c.code===searchTarget[0].card&&c.location===2)){
      this.trace.push({event:'optional_search_already_drawn',step:first.id});this.remaining.shift();return this.next(view);
    }
    if(first.optional&&first.action.card===HERO.mist&&!view.cards.some(c=>c.code===HERO.mask&&c.location===1)&&view.cards.some(c=>c.code===HERO.mask&&c.location===2)){
      this.trace.push({event:'optional_search_already_drawn',step:first.id});this.remaining.shift();return this.next(view);
    }
    if(first.optional&&first.action.card===HERO.malicious&&view.prompt?.opcode===11&&
      !view.cards.some(c=>c.controller===0&&c.code===HERO.malicious&&c.location===1)&&
      view.cards.some(c=>c.controller===0&&c.code===HERO.malicious&&[2,4].includes(c.location))){
      this.trace.push({event:'optional_extender_already_available',step:first.id});this.remaining.shift();return this.next(view);
    }
    // Simultaneous optional triggers may be offered one at a time in either order.
    const ready=this.remaining.filter((index,position)=>position===0||
      first.window==='trigger'&&this.remaining.slice(0,position+1).every(i=>this.program!.steps[i].window==='trigger'));
    for(const index of ready){
      const step=this.program.steps[index];
      if(step.chainCard!==undefined&&view.publicChain?.at(-1)?.card!==step.chainCard)continue;
      if(step.window==='end'&&(view.phase!==512||view.turnPlayer!==0))continue;
      if(step.phase!==undefined&&step.phase!==view.phase)continue;
      if(step.window==='opponent'&&(view.turn<=this.startedTurn||view.turnPlayer===0))continue;
      const promptCode=view.prompt?.code||view.prompt?.card?.code;
      const promptCards:ReferenceCard[]=Array.isArray(view.prompt?.cards)?view.prompt.cards:[];
      if(step.implicit==='dpe_standby'&&view.prompt?.opcode===15&&view.phase===2&&view.turn>this.startedTurn&&
        !view.activeSelector&&(!view.resolving||view.resolving.card===HERO.dpe)&&
        (!promptCode||promptCode===HERO.dpe)&&(!view.hintedCard||view.hintedCard===HERO.dpe)&&
        promptCards.length>0&&promptCards.every(c=>(c.controller??0)===0&&c.location===16)&&
        promptCards.some(c=>c.code===HERO.dpe||isDestiny(c)))
        return {kind:'announced',program:this.program.id,step,index};
      if(step.implicit==='karma_end'&&view.prompt?.opcode===15&&view.phase===512&&!view.activeSelector&&
        (!view.resolving||view.resolving.card===step.action.card)&&
        (!promptCode||promptCode===step.action.card)&&(!view.hintedCard||view.hintedCard===step.action.card)&&
        promptCards.length>0&&promptCards.every(c=>(c.controller??0)===0&&[1,2,16,32].includes(c.location))&&
        (() => {
          const wanted=step.nodes.find(n=>n.op==='select')?.groups?.flatMap(g=>g.cards)??[];
          return wanted.length
            ? promptCards.some(c=>wanted.some(w=>(w.card===undefined||c.code===w.card)&&(w.zone===undefined||c.location===ZONES[w.zone])))
            : promptCards.some(c=>((c.type??HERO_FACTS[c.code]?.type??0)&6)!==0);
        })())
        return {kind:'announced',program:this.program.id,step,index};
      const resolving=view.resolving;
      if(resolving&&!resolving.contract&&step.window==='trigger'&&resolving.card===step.action.card&&resolving.location===ZONES[step.action.from]&&
        (resolving.description===step.action.card*16+step.action.effect||step.allowZero&&resolving.description===0))
        return {kind:'announced',program:this.program.id,step,index};
      const offer=referenceOffer(step,view);
      if(offer&&this.resources(step,view))return {kind:'module',program:this.program.id,step,index,offer};
    }
    if(first.window==='opponent')return {kind:'wait',program:this.program.id,reason:'retain_materials_until_opponent_turn'};
    if(first.window==='end')return {kind:'wait',program:this.program.id,reason:'await_end_phase'};
    if(view.prompt?.player===0&&view.prompt.opcode===11){
      this.abort('next_action_or_resource_unavailable',{step:first.id});
      return {kind:'aborted',program:this.program.id,reason:'next_action_or_resource_unavailable'};
    }
    return {kind:'wait',program:this.program.id,reason:'await_effect_window_or_resolution'};
  }

  acknowledge(index:number){
    if(!this.program||!this.remaining.includes(index))throw Error('Stale reference step');
    const position=this.remaining.indexOf(index);
    if(position>0&&!this.remaining.slice(0,position+1).every(i=>this.program!.steps[i].window==='trigger'))
      throw Error('Reference step order changed');
    this.remaining=this.remaining.filter(i=>i!==index);
    this.trace.push({event:'issued',program:this.program.id,step:this.program.steps[index].id,index});
  }
  abort(reason:string,details:Record<string,unknown>={}){
    if(!this.stopped)this.trace.push({event:'aborted',program:this.program?.id,reason,...details});
    this.stopped=true;
  }
  status(){return {program:this.program?.id??null,sourceIds:this.program?.sourceIds??[],remaining:this.remaining,
    stopped:this.stopped,trace:this.trace};}
}

export const HERO_REFERENCE_INDEX=catalog;
export { HERO, HERO_REFERENCE_PROGRAMS };
