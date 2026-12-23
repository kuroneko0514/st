import { artworkCode, artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {HeroReferencePlanner,HERO,isHero,referenceOffer,type ReferenceCard,type ReferenceView} from './HeroReferencePlanner.ts';
import {ZONES,HERO_FACTS,a,s,trigger,type ReferenceStep,type ReferenceNode,type Selector} from './HeroReferencePrograms.ts';
import {heroDpeCost,heroInterruptValue,heroWingTargets,referenceSelection} from './HeroReferenceSelectors.ts';
import {heroShortLines} from './HeroReferenceExpanded.ts';
import {heroMixedTransitions} from './HeroReferenceMixedLines.ts';
import {publicBattleAttackValue,publicRequiredAttack} from './SharedOpponentEvaluation.ts';
import {isBattleAttackTargetPrompt,solveSelectSum,solveWeightedTribute} from './SharedPilotGuardrails.ts';
import {isDrawTax,DRAW_HAND_TRAPS,HAND_TRAPS} from './SharedUtilityPolicy.ts';
import {publicEffectSpecialSummons,type PublicEffect,type PublicTarget} from './SharedPublicEffects.ts';

const TIMELORDS = new Set<number>([6616912,7733560,33015627,60222213,8967776,28929131,34137269,74530899,91712985,70875955,92435533]);
const BATTLE_INDESTRUCTIBLE = new Set<number>([
  78371393,4779091,31764700,90829280,80453041,47172959,
  ...TIMELORDS,
  31305911,23205979,34408491,65305468,26973555,81260679,
]);
const EXTRA_SUMMON_EFFECTS = new Set<number>([52947044,HERO.mask,HERO.miracle,HERO.poly,HERO.contact,HERO.instant]);
const HAND_SUMMON_EFFECTS = new Set<number>([19139516]);
const DECK_SUMMON_EFFECTS = new Set<number>([8949584]);
const GRAVE_SUMMON_EFFECTS = new Set<number>([63060238,1596508]);

type Source={code:number;controller:number;location:number;sequence?:number;description?:number};
type Contract={step:ReferenceStep;cursor:number;index?:number;cancelled?:boolean;source?:Source;auxiliary?:boolean};
type HeroChain={card:number;description:number;location:number;sequence:number;owner:number;contract?:Contract;
  targets?:PublicTarget[];disabled?:boolean;resolved?:boolean};
export interface ReferenceAnswer {answer:Record<string,unknown>;reason:string}

/** Optional player-zero reference pilot. Unknown questions stay open for the host's existing driver. */
export class HeroReferencePilot {
  planner=new HeroReferencePlanner();
  normalUsed=false;
  cursor=0;
  resolving:number|null=null;
  chains=new Map<number,HeroChain>();
  pending:Contract[]=[];
  active:Contract|null=null;
  decisions:Record<string,unknown>[]=[];
  private lastTurn=0;
  private heroLocked=false;
  private priorNonHeroSpecial=false;
  private directAttackLocked=false;
  private readonly usedEffects=new Set<string>();
  private readonly enemyUsed=new Set<string>();
  private readonly enemyTaxes=new Set<number>();
  private readonly impermColumns=new Set<number>();
  private drawLocked=false;
  private hintedCard?:number;
  private hint=0;
  private standbyDpe=false;
  private pendingSpecial?:number;
  private attacker?:ReferenceCard;
  private readonly equips=new Map<string,PublicTarget>();
  private halted=false;
  private yieldedExternalResolution=false;
  private handledPrompt:string|undefined;
  private selectionKeys:number[]|null=null;
  
  readonly deck:{main:number[];extra:number[]};
  constructor(deck:{main:number[];extra:number[]},programId?:string){this.deck=artworkDeck(deck);this.planner=new HeroReferencePlanner(true,programId);}

  pause(reason:string){
    // The browser reports manual answers even for questions yielded by this pilot.
    if(reason==='manual_response'&&this.yieldedExternalResolution){
      this.yieldedExternalResolution=false;
      return;
    }
    this.planner.abort(reason);this.halted=true;
  }
  status(){return {...this.planner.status(),normalUsed:this.normalUsed,decisions:this.decisions,halted:this.halted};}
  private observe(state:any,messages:any[]){
    if(this.lastTurn!==state.turn){
      this.normalUsed=false;this.lastTurn=state.turn;this.heroLocked=false;this.priorNonHeroSpecial=false;
      this.directAttackLocked=false;this.attacker=undefined;this.usedEffects.clear();this.enemyUsed.clear();
      this.enemyTaxes.clear();this.impermColumns.clear();this.drawLocked=false;this.hintedCard=undefined;this.hint=0;
    }
    for(const message of messages.slice(this.cursor)){
      const bytes=Uint8Array.from(message.raw.match(/../g)??[],(n:string)=>parseInt(n,16));
      const v=new DataView(bytes.buffer);
      if(message.opcode===60&&bytes[5]===0)this.normalUsed=true;
      if(message.opcode===62&&bytes.length>=9&&bytes[5]===0)this.pendingSpecial=artworkCode(v.getUint32(1,true)&0x7fffffff);
      if(message.opcode===63&&this.pendingSpecial!==undefined){
        const summoned=state.cards.find((c:ReferenceCard)=>c.code===this.pendingSpecial&&c.controller===0&&c.location===4);
        const enemyNibiru=this.pendingSpecial===HERO.token&&this.resolving!==null&&this.chains.get(this.resolving)?.owner===1;
        if(!enemyNibiru)this.priorNonHeroSpecial||=!isHero(summoned??{code:this.pendingSpecial,controller:0,location:4});
        this.pendingSpecial=undefined;
      }
      if(message.opcode===2&&bytes.length>=7){
        if(bytes[1]===3)this.hint=v.getUint32(3,true);
        if(bytes[1]===10)this.hintedCard=v.getUint32(3,true);
        if(bytes[1]===11&&this.resolving!==null){
          const link=this.chains.get(this.resolving),column=link?.sequence??-1;
          if(link?.owner===1&&link.card===HAND_TRAPS.imperm&&link.location===8&&!link.disabled&&column>=0&&column<5&&
            v.getUint32(3,true)===1<<(8+column))this.impermColumns.add(4-column);
        }
      }
      const address=(n:number)=>`${bytes[n]}:${bytes[n+1]}:${bytes[n+2]}`;
      if(message.opcode===93&&bytes.length===9)this.equips.set(address(1),{controller:bytes[5],location:bytes[6],sequence:bytes[7]});
      if(message.opcode===95&&bytes.length===5)this.equips.delete(address(1));
      if(message.opcode===50&&bytes.length>=13){
        const code=v.getUint32(1,true)&0x7fffffff;
        for(const [key,target] of this.equips)if(key===address(5)||address(5)===`${target.controller}:${target.location}:${target.sequence}`)
          this.equips.delete(key);
        // An activation may move its handler before MSG_CHAINING (e.g. hand to S/T zone).
        for(const {source} of this.pending)if(source&&source.code===code&&source.controller===bytes[5]&&
          source.location===bytes[6]&&source.sequence===bytes[7]){
          source.controller=bytes[9];source.location=bytes[10];source.sequence=bytes[11];
        }
      }
      if(message.opcode===70){
        const code=v.getUint32(1,true)&0x7fffffff,card=artworkCode(code),owner=bytes[9],index=bytes[16];
        const description=v.getUint32(12,true),location=bytes[6],sequence=bytes[7];
        const matching=this.pending.filter(({source,step})=>source?.controller===owner&&owner===0&&
          source.code===card&&source.location===location&&source.sequence===sequence&&
          (source.description===description||source.description===221&&
            (description===card*16+step.action.effect||step.allowZero&&description===0)));
        const contract=matching.length===1?matching[0]:undefined;
        if(contract)this.pending=this.pending.filter(c=>c!==contract);
        this.chains.set(index,{card,owner,description,location,sequence,contract});
        const n=description>=card*16&&description<card*16+16?description-card*16:contract?.step.action.effect??0;
        (owner===0?this.usedEffects:this.enemyUsed).add(`${card}:${n}`);
        if(owner===0&&card===HERO.devicer&&n===0)this.heroLocked=true;
      }else if(message.opcode===83&&this.resolving===null&&bytes.length===2+4*bytes[1]){
        const link=[...this.chains.values()].at(-1);
        if(link){const targets=[...(link.targets??[])];for(let i=0;i<bytes[1];i++){const t={controller:bytes[2+4*i],location:bytes[3+4*i],sequence:bytes[4+4*i]};if(!targets.some(x=>x.controller===t.controller&&x.location===t.location&&x.sequence===t.sequence))targets.push(t);}link.targets=targets;}
      }else if(message.opcode===72)this.resolving=bytes[1];
      else if(message.opcode===73){
        const link=this.chains.get(bytes[1]);
        if(link&&!link.disabled){
          link.resolved=true;
          if(link.owner===0&&link.card===HERO.sp&&link.description===HERO.sp*16)this.directAttackLocked=true;
          if(link.owner===0&&link.card===HERO.dpe&&link.description===HERO.dpe*16+1)this.standbyDpe=true;
          if(link.owner===1&&isDrawTax(link.card))this.enemyTaxes.add(link.card);
          if(link.card===DRAW_HAND_TRAPS.droll)this.drawLocked=true;
        }
        this.resolving=null;
      }
      else if(message.opcode===75||message.opcode===76){
        const chain=this.chains.get(bytes[1]);
        if(chain)chain.disabled=true;
        if(chain?.owner===0){
          if(message.opcode===75&&chain.card===HERO.devicer&&chain.description===HERO.devicer*16)this.heroLocked=false;
          if(message.opcode===76&&[...this.chains.values()].some(c=>c.owner===0&&c.contract?.step.chainCard===chain.card))continue;
          if(chain.contract)chain.contract.cancelled=true;
          if(!chain.contract?.auxiliary)this.planner.abort(message.opcode===75?'activation_negated':'effect_negated');
        }
      }else if(message.opcode===74){
        if(this.active&&(this.active.cancelled||this.active.auxiliary))this.active=null;
        this.chains.clear();this.resolving=null;this.pending=[];
      }
    }
    this.cursor=messages.length;
  }
  private context(){return this.resolving===null?this.active:this.chains.get(this.resolving)?.contract;}
  private record(prompt:any,answer:Record<string,unknown>,reason:string):ReferenceAnswer{
    this.handledPrompt=prompt.id;
    this.decisions.push({promptId:prompt.id,opcode:prompt.opcode,answer,reason,program:this.planner.program?.id});
    return {answer,reason};
  }
  private match(card:any,selector:Selector,zones?:string[]){
    return card.controller===0&&card.code===selector.card&&(selector.sequence===undefined||selector.sequence===card.sequence)&&
      (zones??[selector.zone]).some(zone=>zone==='overlay'?!!(card.location&128):card.location===ZONES[zone as keyof typeof ZONES])&&
      (card.location!==32||!!(card.position&5));
  }
  private select(contract:Contract,node:ReferenceNode,p:any):Record<string,unknown>|undefined{
    const all=[...(p.cards??[]),...(p.selected??[]),...(p.mandatory??[])];
    const group=node.groups?.find(group=>{
      if(p.opcode===15&&(group.cards.length<p.min||group.cards.length>p.max))return false;
      const taken=new Set<number>();
      return group.cards.every(s=>{
        const i=all.findIndex((c,n)=>!taken.has(n)&&this.match(c,s,node.materialZones));
        if(i<0)return false;taken.add(i);return true;
      });
    });
    if(!group)return undefined;
    const selected=(p.selected??[]) as any[];
    if(p.opcode===26){
      const taken=new Set<number>();
      for(const card of selected){
        const i=group.cards.findIndex((s,n)=>!taken.has(n)&&this.match(card,s,node.materialZones));
        if(i<0)return undefined;taken.add(i);
      }
      if(taken.size===group.cards.length){
        if(!p.finishable)return undefined;
        contract.cursor++;this.selectionKeys=null;return {cancel:true};
      }
      const candidates=group.cards.filter((_,n)=>!taken.has(n));
      const ranked=p.cards.map((c:any,i:number)=>({c,i})).filter(({c}:any)=>candidates.some(s=>this.match(c,s,node.materialZones)));
      ranked.sort((a:any,b:any)=>Number(!candidates.some(s=>this.match(a.c,s)))-Number(!candidates.some(s=>this.match(b.c,s))));
      const i=ranked[0]?.i??-1;
      if(i<0)return undefined;
      // Some native procedures finish immediately after the last material click.
      if(taken.size+1===group.cards.length){contract.cursor++;this.selectionKeys=null;}
      else this.selectionKeys=group.cards.map(c=>c.card);
      return {indices:[i]};
    }
    const indices:number[]=[],mandatory=[...(p.mandatory??[])];
    for(const selector of group.cards){
      const required=mandatory.findIndex((c:any)=>this.match(c,selector,node.materialZones));
      if(required>=0){mandatory.splice(required,1);continue;}
      const ranked=p.cards.map((c:any,i:number)=>({c,i})).filter(({c,i}:any)=>!indices.includes(i)&&this.match(c,selector,node.materialZones));
      ranked.sort((a:any,b:any)=>Number(a.c.location!==ZONES[selector.zone])-Number(b.c.location!==ZONES[selector.zone]));
      const i=ranked[0]?.i??-1;
      if(i<0)return undefined;indices.push(i);
    }
    if(mandatory.length)return undefined;
    contract.cursor++;return {indices};
  }

  private tacticalSteps(view:ReferenceView & {allCards:ReferenceCard[];effects:PublicEffect[];usedEffects:Set<string>;enemyUsed:Set<string>}):ReferenceStep[]{
    const own=view.cards,field=own.filter(c=>c.location===4&&((c.position??1)&5));
    const enemies=view.allCards.filter(c=>c.controller===1&&[4,8].includes(c.location));
    const threat=view.effects.at(-1);
    const responding=threat?.owner===1&&!threat.disabled&&!threat.resolved;
    const zone=(c:ReferenceCard)=>({2:'hand',4:'monster',16:'grave',32:'banished'} as const)[c.location as 2|4|16|32];
    const nodes=(purpose:string):ReferenceNode=>({op:'reference_hero_target',purpose});
    const steps:ReferenceStep[]=[];
    if(responding&&enemies.some(c=>heroInterruptValue(c,view,'negate')>=125))
      steps.push(a('chaos','monster',0,[nodes('chaos-negate')]));
    const impermCandidates=enemies.filter(c=>c.location===4&&((c.position??1)&5)&&!((c.status??0)&1)&&
      !view.effects.some(e=>e.owner===0&&!e.disabled&&!e.resolved&&[HAND_TRAPS.imperm,HERO.chaos].includes(e.card as never)&&
        e.targets?.some(t=>t.controller===1&&t.location===4&&t.sequence===c.sequence)));
    const impermBest=Math.max(-1000,...impermCandidates.map(c=>heroInterruptValue(c,view,'imperm')));
    const impermTrigger=responding
      ? threat?.location===4&&impermCandidates.some(c=>c.code===threat.card&&c.sequence===threat.sequence&&heroInterruptValue(c,view,'imperm')>=180)
      : view.turnPlayer===0&&impermBest>=80;
    const hasSafeSpell=[0,1,2,3,4].some(seq=>!this.impermColumns.has(seq)&&!own.some(x=>x.location===8&&x.sequence===seq));
    if(impermTrigger){
      if(own.some(c=>c.code===HAND_TRAPS.imperm&&c.location===8&&!((c.position??1)&5)&&!this.impermColumns.has(c.sequence??-1)))
        steps.push({id:'tactical-imperm-spell',action:{op:'activate',card:HAND_TRAPS.imperm,from:'spell',effect:0},
          nodes:[nodes('imperm-negate')],window:responding?'opponent':'main',allowZero:true,sourceSteps:[]});
      if(hasSafeSpell&&own.some(c=>c.code===HAND_TRAPS.imperm&&c.location===2))
        steps.push({id:'tactical-imperm-hand',action:{op:'activate',card:HAND_TRAPS.imperm,from:'hand',effect:0},
          nodes:[nodes('imperm-negate')],window:responding?'opponent':'main',allowZero:true,sourceSteps:[]});
    }
    const cost=Math.max(-250,...own.map(c=>heroDpeCost(c,view)));
    const destruction=Math.max(0,...enemies.map(c=>heroInterruptValue(c,view,'destroy')));
    if(cost>=0&&(responding&&destruction>=90||!responding&&destruction>=85&&(view.turnPlayer===0||view.phase===512)))
      steps.push(a('dpe','monster',0,[nodes('dpe-cost'),nodes('dpe-enemy')]));
    if(!field.some(c=>c.code===HERO.dpe))steps.push(trigger('dpe','grave',1));
    const wing=heroWingTargets(view);
    if(wing.score>0)steps.push(trigger('shining','monster',0,[nodes('wing-destroy')]));
    const available=own.filter(c=>zone(c)&&(c.location!==32||((c.position??1)&5)));
    const costOrder=(c:ReferenceCard)=>c.location===16?0:c.location===32?1:c.location===2?2:3;
    available.sort((a,b)=>costOrder(a)-costOrder(b));
    const neos=available.find(c=>c.code===HERO.neos);
    const wingman=available.find(c=>((c.type??0)&64)&&(c.sets??HERO_FACTS[c.code]?.sets??[]).includes(0x184));
    if(view.turnPlayer===1&&neos&&wingman&&own.some(c=>c.code===HERO.shining&&c.location===64)&&
      (wing.score>=125||!responding&&view.phase===512&&wing.score>=65||
        wing.score>=70&&enemies.some(c=>(c.attack??0)>=(view.lp?.[0]??Infinity)))){
      steps.push(a('contact','spell',0,[s(['shining','extra']),{op:'reference_materials',
        groups:[{cards:[neos,wingman].map(c=>({card:c.code,zone:zone(c)!}))}],
        materialZones:['hand','monster','grave','banished']}],'opponent'));
    }
    return steps;
  }

  answer(state:any,messages:any[]):ReferenceAnswer|undefined{
    state=artworkView(state);messages=artworkMessages(messages);
    const canonical=(c:any)=>c?{...HERO_FACTS[c.code],...c,code:artworkCode(c.code)}:c;
    const originalPrompt=state.prompt;
    if(originalPrompt?.player===0)state={...state,prompt:{...originalPrompt,
      card:originalPrompt.card?canonical(originalPrompt.card):undefined,
      choices:(originalPrompt.choices??[]).map((c:any)=>({...c,card:c.card?canonical(c.card):null})),
      ...Object.fromEntries(['cards','selected','mandatory'].filter(k=>originalPrompt[k]).map(k=>[k,originalPrompt[k].map(canonical)]))}};
    this.observe(state,messages);
    const p=state.prompt;
    this.yieldedExternalResolution=false;
    if(this.halted||!p||p.player!==0||p.retry||p.id===this.handledPrompt)return undefined;
    const allCards=state.cards.map(canonical).map((c:ReferenceCard)=>({...c,
      equippedTo:this.equips.get(`${c.controller}:${c.location}:${c.sequence}`)}));
    const cards=allCards.filter((c:ReferenceCard)=>c.controller===0);
    const deck=this.deck;
    const current=this.resolving===null?[...this.chains.entries()].at(-1):[this.resolving,this.chains.get(this.resolving)] as const;
    const announced=current?.[1];
    if(this.resolving!==null&&announced?.owner!==0){
      this.yieldedExternalResolution=announced?.owner===1;
      return undefined;
    }
    const forcedDriver=announced?.owner===0&&announced.card===HERO.driver&&p.opcode===15&&
      p.cards.every((c:any)=>c.controller===0&&c.location===16);
    const effects:PublicEffect[]=[...this.chains.entries()].map(([index,c])=>({...c,
      effect:c.description>=c.card*16&&c.description<c.card*16+16?c.description-c.card*16:0,key:String(index)}));
    let contract=this.context();
    const activeSelector=Boolean(contract&&!contract.cancelled&&contract.cursor<contract.step.nodes.length);
    const view={turn:state.turn,turnPlayer:state.turnPlayer,phase:state.phase,normalUsed:this.normalUsed,cards,allCards,deck,prompt:p,
      lp:state.lp,heroLocked:this.heroLocked,priorNonHeroSpecial:this.priorNonHeroSpecial,usedEffects:this.usedEffects,enemyUsed:this.enemyUsed,
      effects,publicChain:[...this.chains.values()],activeSelector,hintedCard:this.hintedCard,hint:this.hint,
      resolving:announced?.owner===0&&(this.resolving!==null||[13,15,20,23,26].includes(p.opcode))?announced:undefined};
    const battle = (a:ReferenceCard,b:ReferenceCard) => {
      if(b.code===47172959&&((b.position??1)&5)&&!((b.status??0)&1))return {score:-1,damage:0};
      const base=publicBattleAttackValue(a,b,{cards:allCards});
      if(base<=0)return {score:base,damage:0};
      const faceUpLive=Boolean((b.position??1)&5)&&!((b.status??0)&1);
      const battleIndestructible=faceUpLive&&(BATTLE_INDESTRUCTIBLE.has(b.code)||Boolean((b as {battleIndestructible?:boolean}).battleIndestructible));
      const noBattleDamage=faceUpLive&&TIMELORDS.has(b.code);
      const defStat=(b.position??1)&12?(b.defense??0):(b.attack??0);
      const canDestroyByBattle=!battleIndestructible&&(a.attack??0)>defStat;
      const rawDamage=!noBattleDamage&&(b.position??1)&1?Math.max(0,(a.attack??0)-(b.attack??0)):0;
      const burnAllowed=a.code===HERO.shining?canDestroyByBattle:a.code===HERO.wake&&!(faceUpLive&&TIMELORDS.has(b.code));
      const burn=((a.status??0)&1)||!burnAllowed?0:
        Math.max(0,b.baseAttack??HERO_FACTS[b.code]?.attack??b.attack??0);
      const damage=rawDamage+burn;
      return {score:base+damage/15,damage};
    };
    const enemies=allCards.filter((c:ReferenceCard)=>c.controller===1&&c.location===4);
    if(p.opcode===10&&state.turnPlayer===0){
      const options=p.choices.filter((o:any)=>o.label==='攻击'&&o.card).map((o:any)=>{
        const body={...o.card,...cards.find((c:ReferenceCard)=>c.location===4&&c.sequence===o.card.sequence)};
        const damage=(!enemies.length||o.card.direct)&&!this.directAttackLocked?body.attack??0:0;
        const options=enemies.map((c:ReferenceCard)=>battle(body,c));
        const lethal=damage>=(state.lp?.[1]??Infinity)||options.some((x:{damage:number})=>x.damage>=(state.lp?.[1]??Infinity));
        return {o,body,score:lethal?10000+damage:damage||Math.max(-1,...options.map((x:{score:number})=>x.score))};
      }).sort((a:any,b:any)=>b.score-a.score);
      const next=p.choices.find((o:any)=>o.label==='进入主要阶段 2'||o.label==='结束回合');
      const choice=options[0]?.score>0?options[0].o:next??publicRequiredAttack(p.choices,choice=>options.find((x:any)=>x.o===choice)?.score??-1000);
      if(choice){
        this.attacker=options.find((x:any)=>x.o===choice)?.body;
        return this.record(p,{value:choice.value},'HERO battle damage and attack safety');
      }
    }
    if(p.opcode===15&&this.attacker&&this.hint===549&&isBattleAttackTargetPrompt(
      state.turnPlayer===0,!!(state.phase&0xf8),this.chains.size,p.min,p.max,p.cards)){
      const attacker=this.attacker;this.attacker=undefined;
      const best=p.cards.map((c:ReferenceCard,i:number)=>({i,...battle(attacker,
        allCards.find((x:ReferenceCard)=>x.controller===1&&x.location===4&&x.sequence===c.sequence)??c)}))
        .sort((a:any,b:any)=>Number(b.damage>=(state.lp?.[1]??Infinity))-Number(a.damage>=(state.lp?.[1]??Infinity))||b.score-a.score)[0];
      return this.record(p,best.score<=0&&p.cancelable?{cancel:true}:{indices:[best.i]},'HERO battle target assessment');
    }
    const decision=this.planner.next(view);
    if(decision.kind==='announced'&&!activeSelector){
      contract={step:decision.step,cursor:0,index:decision.index};
      const chain=current?this.chains.get(current[0] as number):undefined;if(chain)chain.contract=contract;
      this.active=contract;this.planner.acknowledge(decision.index);
    }
    if(p.opcode===15&&state.phase===2&&this.standbyDpe&&this.hintedCard===HERO.dpe&&this.hint===509&&
      decision.kind!=='announced'&&this.resolving===null){
      const candidates=p.cards.map((c:ReferenceCard,i:number)=>({c,i})).filter(({c}:{c:ReferenceCard})=>c.controller===0&&c.location===16&&
        (c.sets??HERO_FACTS[c.code]?.sets??[]).includes(0xc008));
      candidates.sort((a:any,b:any)=>Number(b.c.code===HERO.dpe)-Number(a.c.code===HERO.dpe)||(b.c.attack??0)-(a.c.attack??0));
      if(candidates.length){this.standbyDpe=false;return this.record(p,{indices:[candidates[0].i]},'revive Destiny HERO with Phoenix Enforcer');}
    }
    if(contract&&!contract.cancelled&&contract.cursor<contract.step.nodes.length&&[13,14,15,20,23,26,143].includes(p.opcode)){
      const node=contract.step.nodes[contract.cursor];let answer:Record<string,unknown>|undefined;
      if(node.op.startsWith('reference_')&&node.op!=='reference_materials'){
        const result=referenceSelection(node,p,view);
        if(result){if(result.advance)contract.cursor++;answer=result.answer;}
      }else if(['select','reference_materials'].includes(node.op))answer=this.select(contract,node,p);
      else if(node.op==='search_option'&&p.opcode===14){
        const c=p.choices.find((c:any)=>+(c.descriptionId??c.card?.description??c.description??c.label)===HERO.stratos*16+2);
        if(c){contract.cursor++;answer={value:c.value};}
      }else if(node.op==='confirm'&&[12,13].includes(p.opcode)){contract.cursor++;answer={value:Number(node.yes)};}
      if(answer)return this.record(p,answer,'reviewed reference selector');
      this.pause('selector_unavailable');return undefined;
    }
    if(p.opcode===26&&p.finishable&&this.selectionKeys===null&&contract&&contract.cursor>0)
      return this.record(p,{cancel:true},'native procedure confirms the completed material group');
    if(forcedDriver&&this.planner.program){
      const target=[HERO.miracle,HERO.poly,HERO.mask].map(code=>p.cards.findIndex((c:any)=>c.code===code)).find(i=>i>=0);
      if(target!==undefined)return this.record(p,{indices:[target]},'known mandatory Wonder Driver target');
    }
    if(p.opcode===16&&this.planner.program){
      const forced=p.choices.find((choice:any)=>choice.card?.forced&&choice.card.controller===0&&
        ([HERO.cosmo,HERO.aqua,HERO.marine,HERO.wake,HERO.karmael].includes(choice.card.code)||choice.card.code===HERO.instant&&state.phase===512&&choice.card.location===16));
      if(forced)return this.record(p,{value:forced.value},'known mandatory reference effect');
    }
    if([18,24].includes(p.opcode)&&p.places.some((c:Source)=>c.controller===0&&c.location===8)&&
      p.places.every((c:Source)=>c.controller===0&&c.location===8)&&p.places.length>=Math.max(1,p.count??1)){
      const places=p.places.map((c:Source,i:number)=>({c,i})).sort((a:any,b:any)=>
        Number(this.impermColumns.has(a.c.sequence??-1))-Number(this.impermColumns.has(b.c.sequence??-1)));
      return this.record(p,{indices:places.slice(0,Math.max(1,p.count??1)).map((x:any)=>x.i)},'HERO spell/trap placement avoiding resolved Imperm');
    }
    if([18,24].includes(p.opcode)&&contract){
      const own=p.places.map((c:any,i:number)=>({c,i})).filter(({c}:any)=>c.controller===0);
      const desired=contract.step.place;
      own.sort((a:any,b:any)=>{
        if(desired!==undefined)return Number(b.c.location===4&&b.c.sequence===desired)-Number(a.c.location===4&&a.c.sequence===desired);
        const driver=cards.find((c:any)=>c.code===HERO.driver&&c.location===4);
        const arrow=driver?.sequence===5?1:driver?.sequence===6?3:-1;
        return Number(a.c.location===4&&a.c.sequence===arrow)-Number(b.c.location===4&&b.c.sequence===arrow);
      });
      if(own.length>=Math.max(1,p.count))return this.record(p,{indices:own.slice(0,Math.max(1,p.count)).map((x:any)=>x.i)},'reviewed reference placement');
    }
    if(p.opcode===19&&contract){
      const choice=[1,4].map(value=>p.choices.find((c:any)=>c.value===value)).find(Boolean);
      if(choice)return this.record(p,{value:choice.value},'legal face-up reference position');
    }
    if([21,25].includes(p.opcode)&&contract)
      return this.record(p,{indices:p.cards.map((_:any,i:number)=>i)},'native order without changing the selected cards');
    const taxed=(step:ReferenceStep)=>{
      if(this.planner.onlyProgram||!this.enemyTaxes.size||this.drawLocked||!cards.some((c:ReferenceCard)=>c.location===4&&
        [HERO.chaos,HERO.dpe,HERO.darklaw].includes(c.code as never)&&!((c.status??0)&1)))return false;
      const a=step.action;
      if(a.op==='summon')return this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia);
      let origins:string[]|undefined;
      if(a.op==='special_summon')origins=[a.from];
      else if(a.op==='activate'){
        if(EXTRA_SUMMON_EFFECTS.has(a.card))origins=['extra'];
        else if(HAND_SUMMON_EFFECTS.has(a.card)&&a.from==='hand')origins=['hand'];
        else if(DECK_SUMMON_EFFECTS.has(a.card)||a.card===HERO.malicious&&a.from==='grave'||a.card===HERO.shuffle&&a.effect===0)origins=['deck'];
        else if(GRAVE_SUMMON_EFFECTS.has(a.card)||a.card===HERO.denier&&a.from==='grave')origins=['grave'];
        else if(publicEffectSpecialSummons({card:a.card,effect:a.effect,location:ZONES[a.from],owner:0,key:'hero'}))origins=[a.from];
      }
      if(!origins)return false;
      return this.enemyTaxes.has(HAND_TRAPS.maxx)||
        origins.some(o=>o==='extra'||o==='deck')&&this.enemyTaxes.has(DRAW_HAND_TRAPS.fuwalos)||
        origins.includes('hand')&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)||
        origins.some(o=>o==='grave'||o==='banished')&&this.enemyTaxes.has(DRAW_HAND_TRAPS.nyalus);
    };
    const issue=(step:ReferenceStep,choice:NonNullable<ReturnType<typeof referenceOffer>>,index?:number)=>{
      if(step.action.from==='spell'&&this.impermColumns.has(choice.card.sequence??-1))return;
      const source={...choice.card,description:choice.description};
      contract={step,cursor:0,index,source,auxiliary:index===undefined};this.active=contract;this.selectionKeys=null;
      if(step.action.op==='activate')this.pending.push(contract);
      if(step.action.op==='summon')this.normalUsed=true;
      if(index!==undefined)this.planner.acknowledge(index);
      else this.planner.trace.push({event:'tactical_action',step:step.id});
      return this.record(p,{value:choice.value},index===undefined?'HERO tactical continuation':'reviewed reference action');
    };
    const tactical=this.tacticalSteps(view);
    if(!this.planner.onlyProgram&&p.opcode===11&&state.turnPlayer===0&&!cards.some((c:ReferenceCard)=>c.location===4||c.location===8)){
      const handImperm=tactical.find(step=>step.action.card===HAND_TRAPS.imperm&&step.action.from==='hand');
      const choice=handImperm&&referenceOffer(handImperm,view);
      if(handImperm&&choice){const answer=issue(handImperm,choice);if(answer)return answer;}
    }
    const moduleTaxed=decision.kind==='module'&&taxed(decision.step);
    if(decision.kind==='module'&&!moduleTaxed){
      const answer=issue(decision.step,decision.offer,decision.index);if(answer)return answer;
    }
    const canRecover=!this.chains.size||p.opcode===16||p.opcode===12;
    const canPivot=canRecover&&(['aborted','complete','none'].includes(decision.kind)||
      decision.kind==='wait'&&p.opcode===11&&this.planner.program?.kind==='entry_bridge');
    const short=canPivot?heroShortLines(view):[];
    const side=canPivot&&!this.enemyTaxes.size?heroMixedTransitions(view):[];
    for(const step of [...tactical,...short,...side]){
      const a=step.action;
      if(a.op==='activate'&&a.card!==HAND_TRAPS.imperm&&this.usedEffects.has(`${a.card}:${a.effect}`)||taxed(step))continue;
      const choice=referenceOffer(step,view);
      if(choice&&this.planner.resources(step,view)){
        const answer=issue(step,choice);if(answer)return answer;
      }
    }
    const hasSafeSpellZone=[0,1,2,3,4].some(seq=>!this.impermColumns.has(seq)&&!cards.some((c:ReferenceCard)=>c.location===8&&c.sequence===seq));
    const setImperm=p.opcode===11&&state.turnPlayer===0&&hasSafeSpellZone
      ? p.choices?.find((c:any)=>c.label==='覆盖魔法／陷阱'&&c.card?.code===HAND_TRAPS.imperm)
      : undefined;
    if((moduleTaxed||decision.kind==='wait'&&['retain_materials_until_opponent_turn','await_end_phase'].includes(decision.reason)||
        decision.kind==='complete'&&this.planner.program?.kind!=='entry_bridge')&&p.opcode===11){
      const battle=p.choices.find((c:any)=>c.label==='进入战斗阶段');
      if(state.turn>1&&state.turnPlayer===0&&battle)return this.record(p,{value:battle.value},'enter battle before ending the HERO turn');
      if(setImperm)return this.record(p,{value:setImperm.value},'set Infinite Impermanence in a safe zone before ending Main Phase');
      const end=p.choices.find((c:any)=>c.label==='结束回合');
      if(end)return this.record(p,{value:end.value},'retain Favorite Contact materials and end the actual turn');
    }
    if(setImperm&&p.opcode===11){
      const battle=p.choices.find((c:any)=>c.label==='进入战斗阶段');
      if(!(state.turn>1&&state.phase===4&&battle))
        return this.record(p,{value:setImperm.value},'set Infinite Impermanence in a safe zone before ending Main Phase');
    }
    if(this.planner.program&&!this.planner.stopped&&p.opcode===16&&!p.forced)return this.record(p,{value:-1},'no reviewed response in this window');
    if(this.planner.program&&!this.planner.stopped&&p.opcode===12)return this.record(p,{value:0},'decline an optional effect outside the reviewed route');
    if(p.opcode===20&&p.cards?.length){const ids=solveWeightedTribute(p.cards,p.min??1,p.max);if(ids)return this.record(p,{indices:ids},'select weighted tribute materials');if(p.cancelable)return this.record(p,{cancel:true},'cancel unpayable tribute');}
    if(p.opcode===23){const ids=solveSelectSum(p);if(ids)return this.record(p,{indices:ids},'select legal SELECT_SUM materials');}
    return undefined;
  }
}
