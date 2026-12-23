import type {ComboFrame,ComboModule} from './ComboModuleContracts.ts';
import type {ComboRouteRow} from './ComboRouteLibrary.ts';
import {comboIndices,comboMatches,comboRequirements,comboDeltaUpper} from './ComboModuleRules.ts';

/** Corpus-wide scheduling hints, independent of effect execution. Source prose,
 * branch labels and graph nodes are never treated as executable predicates.
 * Only modules with their own complete action contracts can be ranked here.
 */
export class ComboCorpusPlanner {
  private rows:ComboRouteRow[];
  private links=new Map<string,{route:ComboRouteRow;path:string}[]>();
  private turn=-1;
  private starters=new Map<number,number>();
  private reviewedOpenings=new Map<string,number>();
  private recent?:number;
  private modules:ComboModule[];
  constructor(rows:readonly ComboRouteRow[],modules:readonly ComboModule[]=[]){
    this.rows=structuredClone([...rows]);
    this.modules=structuredClone([...modules]);
    const ids=new Set<number>();
    for(const row of this.rows){
      if(ids.has(row.id))throw Error('Duplicate corpus planner route');ids.add(row.id);
      for(const link of row.capabilities){
        // A module is independently reusable, but a conditional branch cannot
        // acquire a scheduling bonus just because it occurs in a source recipe.
        if(!/^\/steps\/\d+\/entries\/\d+$/.test(link.entry))continue;
        this.links.set(link.module,[...this.links.get(link.module)??[],{route:row,path:link.entry}]);
      }
    }
  }
  private refresh(frame:ComboFrame){
    if(this.turn===frame.turn)return;
    this.turn=frame.turn;this.starters.clear();this.reviewedOpenings.clear();this.recent=undefined;
    const hand=frame.cards.filter(c=>c.controller===0&&c.location===2).map(c=>c.code);
    for(const row of this.rows){
      const left=[...hand];let found=0;
      for(const code of row.starting.card_ids){const i=left.indexOf(code);if(i>=0){found++;left.splice(i,1);}}
      const named=row.starting.card_ids.length;
      const match=named>0&&(row.starting.mode==='one_of_named_cards'?found>0:
        ['single_named_card','all_named_cards'].includes(row.starting.mode)&&found===named);
      if(match)this.starters.set(row.id,found);
      const proof=row.execution;
      if(row.starting.mode==='requires_expression_review'&&proof?.scope==='all-listed-actions-fixed-opening'&&
        !proof.prerequisiteModules?.length&&!proof.recoveryEntryModule){
        const held=[...hand];
        const available=proof.opening.every(code=>{
          const index=held.indexOf(code);
          if(index<0)return false;
          held.splice(index,1);
          return true;
        });
        if(available)this.reviewedOpenings.set(proof.module,proof.opening.length);
      }
    }
  }
  /** A finite scheduling score. It cannot bypass legality, resources, locks,
   * module recovery priorities or selector ownership in the executor. */
  score(module:ComboModule,frame:ComboFrame):number {
    this.refresh(frame);
    const links=this.links.get(module.id)??[];
    const reviewed=this.reviewedOpenings.get(module.id)??0;
    let bonus=reviewed?10+Math.min(reviewed,5)*2:0;
    for(const {route} of links){
      const match=this.starters.get(route.id)??0;
      if(match)bonus=Math.max(bonus,10+Math.min(match,5)*2+(this.recent===route.id?3:0));
    }
    // Normal-summon primitives are a fallback. An applicable effect-bearing
    // module should retain its normal summon instead of losing it to a hint.
    return module.id.startsWith('common.normal.')||module.id.startsWith('common.set.')?-1000:bonus-(this.starvesNormalLine(module,frame)?100:0);
  }
  private starvesNormalLine(module:ComboModule,frame:ComboFrame):boolean{
    const s=module.steps[0],a=s.action,p=frame.prompt;
    if(!p||p.opcode!==11||p.player!==0||module.steps.length!==1||!['activate','special'].includes(a.kind)||a.kind==='phase'||a.card.zone!==2||
      !s.deltas?.some(d=>d.match.code===a.card.code&&d.match.zone===2&&comboDeltaUpper(d.delta)<0)||
      !s.ensures.resources?.some(g=>g.some(r=>r.code===a.card.code&&r.zone===4)))return false;
    const label=a.kind==='special'?'特殊召唤':'发动';
    const actual=p.choices.find(c=>c.label===label&&c.card&&comboMatches(c.card,a.card))?.card;if(!actual)return false;
    const costs=s.selections.filter(n=>n.kind==='cards'&&n.role==='cost');
    if(costs.length>1)return false;
    const cost=costs[0];
    if(cost&&(cost.kind!=='cards'||cost.groups.length!==1||cost.groups[0].length!==1||!cost.groups[0][0].code||cost.groups[0][0].zone!==2||cost.groups[0][0].controller===1))return false;
    const fee=cost?.kind==='cards'?cost.groups[0][0]:undefined;
    const indices=comboIndices(frame.cards,[{code:actual.code,zone:2,sequence:actual.sequence},...(fee?[fee]:[])]);
    if(!indices)return false;
    const removed=indices.map(i=>frame.cards[i]);
    const occupied=new Set(frame.cards.filter(c=>c.controller===0&&c.location===4&&c.sequence<5).map(c=>c.sequence));
    const place=[0,1,2,3,4].find(i=>!occupied.has(i));if(place===undefined)return false;
    const cards=frame.cards.filter((_,i)=>!indices.includes(i)).map(c=>c.controller===0&&c.location===2?{...c,sequence:c.sequence-removed.filter(r=>r.sequence<c.sequence).length}:c);
    cards.push({code:actual.code,controller:0,location:4,sequence:place,position:1});
    if(fee){
      const destinations=s.ensures.resources?.flat().filter(r=>r.code===fee.code&&[16,32].includes(r.zone)).map(r=>r.zone)??[];
      const zones=[...new Set(destinations)];if(zones.length!==1)return false;
      cards.push({code:fee.code!,controller:0,location:zones[0],sequence:cards.filter(c=>c.controller===0&&c.location===zones[0]).length,position:1});
    }
    const after={...frame,cards,used:new Set([...frame.used,...s.spends??[]]),locks:new Set([...frame.locks,'prior-special-summon',...s.onSubmitLocks??[],...s.addsLocks??[]])};let beforeValue=-Infinity,afterValue=-Infinity;
    for(const m of this.modules){
      const first=m.steps[0],start=first.action;if(m.steps.length<2||start.kind!=='normal'||start.card.code===a.card.code||m.id.startsWith('common.'))continue;
      if(!p.choices.some(c=>c.label==='通常召唤'&&c.card&&comboMatches(c.card,start.card)))continue;
      const value=m.priority+Math.min(m.steps.length,8);
      if(!comboRequirements(frame,m.requires).length&&!comboRequirements(frame,first.requires??{}).length)beforeValue=Math.max(beforeValue,value);
      if(!comboRequirements(after,m.requires).length&&!comboRequirements(after,first.requires??{}).length)afterValue=Math.max(afterValue,value);
    }
    return beforeValue>afterValue;
  }
  selected(module:ComboModule,frame:ComboFrame){
    this.refresh(frame);
    const links=(this.links.get(module.id)??[]).filter(x=>this.starters.has(x.route.id));
    links.sort((a,b)=>(this.starters.get(b.route.id)??0)-(this.starters.get(a.route.id)??0)||a.route.id-b.route.id);
    this.recent=links[0]?.route.id??this.recent;
  }
  status(){return {scope:'corpus-component-scheduling' as const,sourceRoutes:this.rows.length,
    matchedNamedStarters:[...this.starters.keys()],recentRoute:this.recent??null,wholeRouteVerified:false as const};}
}
