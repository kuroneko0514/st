import {MALISS as M,malissRecipe as R,type MalissStep,type MalissProgram,type MalissKey} from './MalissReferencePrograms.ts';
import {isMaliss,bestFieldRemoval,LITTLE_KNIGHT,canLittleKnightBanish,pointsTo,type InteractionFrame,type InteractionCard} from './MalissInteractionPolicy.ts';
import {utilityStep} from './MalissHandtrapPolicy.ts';
import {accessClearCosts,preferAccessBreakthrough,malissBattleLethal} from './MalissMixedPolicy.ts';
import {hasLinkSummonZone,planLinkMaterials} from './SharedLinkMaterials.ts';
const DISCIPLE=32995276,DOTSCAPER=18789533,LIZARDOSE=9763474;
const dyn=(purpose:string)=>({op:'interaction' as const,purpose});
/** Short modules re-evaluate the settled board after every action. Native
 * offers validate summon conditions; visible resources decide what to spend. */
export function malissSetPlans(f:InteractionFrame):MalissStep[]{
  const own=f.cards.filter(c=>c.controller===0),backrow=own.filter(c=>c.location===8&&(c.sequence??0)<5);
  if(backrow.length>=4)return [];
  // Reserve a slot for recovered engine traps. Never set the Field Spell as filler.
  const allowed=[M.imperm,40366667,24224830,65681983,M.gwc,M.mtp,M.tb,M.mirror];
  return own.filter(c=>c.location===2&&allowed.includes(c.code)&&
    (![M.gwc,M.mtp,M.tb,M.mirror].includes(c.code as typeof M.gwc)||!backrow.some(x=>x.code===c.code)))
    .map(c=>({...utilityStep(c.code,'hand'),op:'set_spell' as const}));
}
export function malissGrindPrograms(f:InteractionFrame,normalUsed:boolean,allowSpentCost=true):MalissProgram[]{
  const own=f.cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4),has=(code:number,loc:number)=>own.some(c=>c.code===code&&c.location===loc),
    free=(c:number,e=0)=>!f.used.has(`${c}:${e}`),out:MalissProgram[]=[],enemy=bestFieldRemoval(f);
  const add=(id:string,step:MalissStep)=>out.push({id:'grind-'+id,sourceIds:[],opening:[],steps:[step],minimumMain:{},minimumExtra:step.from==='extra'?{[step.card]:1}:{},goal:{field:[],spells:[]},notes:['按公开场面与剩余资源逐步重规划']});
  const pawn=[M.dormouse,M.rabbit,M.cat];
  const floatable=own.some(c=>isMaliss(c.code)&&[2,16].includes(c.location)&&((pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)&&f.lp[0]>300)||(c.code===M.hearts&&free(M.hearts,1)&&f.lp[0]>900)));
  if(has(M.binder,4)&&free(M.binder,1)&&own.some(c=>[1,16].includes(c.location)&&[M.gwc,M.mtp].includes(c.code as typeof M.gwc)&&!has(c.code,8)))add('binder-restock',R.a('binder','monster',1,[dyn('binder-set')]));
  // With a lethal visible attack board, keep the host's battle layer in charge.
  if(malissBattleLethal(f))return out;
  if(has(M.tb,8)&&free(M.tb)&&field.length<4)add('tb-body',R.a('tb','spell',0,[dyn('tb-dispatch')]));
  if(has(M.mtp,8)&&free(M.mtp)&&field.some(c=>isMaliss(c.code)))add('mtp-starter',R.a('mtp','spell',0,[dyn('mtp'),R.confirm(!!enemy),...(enemy?[dyn('enemy-remove')]:[])]));
  if(!f.banishLocked&&has(M.dormouse,4)&&free(M.dormouse)&&own.some(c=>c.location===1&&pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)))add('sleep-second-wave',R.a('dormouse','monster',0,[dyn('deck-banish')]));
  if(!f.banishLocked&&has(M.hare,2)&&free(M.hare)&&(floatable||allowSpentCost&&own.some(c=>isMaliss(c.code)&&[2,16].includes(c.location))&&(field.length>0||has(M.wizard,2)||has(M.backup,2)))&&field.length<4)add('hare-second-wave',R.a('hare','hand',0,[dyn('hare-cost')]));
  if(!f.banishLocked&&has(M.cat,4)&&free(M.cat)&&own.some(c=>c.location===2&&isMaliss(c.code)&&c.code!==M.cat)&&own.filter(c=>c.location===1).length>2)add('cat-refill',R.a('cat','monster',0,[dyn('cat-cost'),R.confirm(true)]));
  if(!f.banishLocked&&has(M.underground,2)&&free(M.underground)&&own.some(c=>c.location===1&&pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)))add('field-second-wave',R.a('underground','hand',0,[R.confirm(true),dyn('deck-banish')]));
  if(!f.banishLocked&&has(M.gold,2)&&free(M.gold))add('gold-second-wave',R.a('gold','hand',0,[dyn('deck-banish')]));
  if(has(M.terraforming,2)&&free(M.terraforming)&&has(M.underground,1))add('field-search',R.a('terraforming','hand',0,[R.select(['underground','deck'])]));
  if(!normalUsed){
    for(const k of ['dormouse','rabbit','cat','hare'] as const){
      const bodyOpensRoute=!field.length&&(has(M.mtp,8)&&free(M.mtp)||has(M.gwc,8)&&free(M.gwc)||has(M.wizard,2)&&free(M.wizard)||has(M.backup,2)&&free(M.backup));
      if(has(M[k],2)&&((k==='rabbit'&&free(M.rabbit))||(!f.banishLocked&&k!=='hare'&&free(M[k]))||bodyOpensRoute))add('normal-'+k,R.normal(k));
    }
    const hasLink1=has(M.decoder,64)||has(DISCIPLE,64)||has(M.lingu,64)||has(M.almiraj,64);
    if(has(DOTSCAPER,2)&&hasLink1&&(!field.length||field.length<4))add('normal-dotscaper',{...utilityStep(DOTSCAPER,'hand'),op:'summon'});
    const darkCyberseInDeck=own.some(c=>c.location===1&&[M.wizard,M.dormouse,M.rabbit,M.cat,M.hare].includes(c.code as typeof M.wizard));
    if(has(M.backup,2)&&free(M.backup,1)&&!field.some(c=>(c.link??0)>0)&&own.filter(c=>c.location===2).length>=2&&darkCyberseInDeck)add('normal-backup',R.normal('backup'));
    if(!field.length&&has(M.backup,2)&&free(M.backup)&&has(M.almiraj,64)){
      const low=own.find(c=>c.location===2&&((c.type??0)&1)&&(c.attack??9999)<=1000&&![M.dormouse,M.rabbit,M.cat,M.hare,M.backup,M.wizard,DOTSCAPER].includes(c.code as typeof M.dormouse));
      if(low)add('normal-low-almiraj',{...utilityStep(low.code,'hand'),op:'summon'});
    }
  }
  // Revived monsters from Splash have their effects negated. They can still
  // become material; do not count their on-field effects as fresh starters.
  if(has(M.backup,2)&&free(M.backup)&&field.length<4)add('backup-body',R.a('backup','hand'));
  if(has(M.backup,4)&&free(M.backup,1)&&own.some(c=>c.location===2))add('backup-search',R.t('backup','monster',1,[dyn('backup-search'),R.discard()]));
  if(has(M.wizard,2)&&free(M.wizard)&&field.length<=3)add('wizard-body',R.a('wizard','hand',0,[dyn('splash-revive')]));
  if(has(M.splash,4)&&free(M.splash)&&field.length<5)add('splash-body',R.a('splash','monster',0,[dyn('splash-revive')]));
  if(has(M.transcode,4)&&free(M.transcode)&&field.length<5)add('transcode-revive',R.a('transcode','monster',0,[dyn('splash-revive')]));
  if(!f.banishLocked&&has(LIZARDOSE,4)&&free(LIZARDOSE)&&field.length<5){
    const floatPawns=own.filter(c=>c.location===16&&pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)&&f.lp[0]>300&&(c.attack??0)<=2000);
    if(floatPawns.some(p=>f.cards.some(c=>c.location===4&&((c.position??1)&5)&&(c.attack??-1)!==(p.attack??-1))))
      add('lizardose-float',utilityStep(LIZARDOSE,'monster',0,[dyn('lizard-cost'),dyn('lizard-target')]));
  }
  if(enemy&&has(86066372,4)&&accessClearCosts(f).length)add('access-clear',utilityStep(86066372,'monster',1,[dyn('access-cost'),dyn('enemy-remove')]));
  // Use utility bodies for new interaction; preserve established Accord and
  // an unused Hearts instead of converting them into nominal Link value.
  const expendable=field.filter(c=>c.code!==M.accord&&!(c.code===86066372&&(c.attack??2300)>=3000)&&!(c.code===M.hearts&&free(M.hearts)));
  const rating=(c:InteractionCard)=>c.link??({[M.splash]:2,[M.wicked]:2,[M.ransom]:3,[M.binder]:3,[M.hearts]:3,[M.transcode]:3}[c.code]??1);
  const sums=(xs:InteractionCard[],goal:number):boolean=>{
    let totals=new Set([0]);for(const c of xs)totals=new Set([...totals].flatMap(n=>[n+1,n+Math.max(1,rating(c))]));return totals.has(goal);
  };
  const linkStep=(key:MalissKey,xs:InteractionCard[])=>{
    const step=R.link(key,[]);step.nodes=[{op:'select',groups:[xs.map(c=>({card:c.code,zone:'monster' as const,sequence:c.sequence}))]}];delete step.places;return step;
  };
  // Three effect bodies can reach Accord directly with Link value five.
  // Red/White in the material set supplies the 2300 Cyberse revival: no
  // Transcode, Decoder or Splash is a requirement of this bridge.
  if(!has(M.accord,4)&&has(M.accord,64)&&free(M.accord)){
    for(let mask=1;mask<1<<expendable.length;mask++){
      const xs=expendable.filter((_,i)=>mask>>i&1);
      if(xs.length<3||!sums(xs,5)||!xs.every(c=>((c.type??0)&0x20)))continue;
      if(f.cards.some(c=>c.location===8&&c.code===47355498&&((c.position??1)&5)&&!((c.status??0)&1)))continue;
      const occupied=field.filter(c=>!xs.includes(c));
      const revive=xs.find(c=>[M.binder,M.ransom].includes(c.code as typeof M.binder))??
        own.find(c=>c.location===16&&[M.binder,M.ransom].includes(c.code as typeof M.binder));
      if(!revive)continue;
      const open=[0,1,2,3,4].filter(sequence=>!occupied.some(c=>c.sequence===sequence));
      const zones=[5,6].filter(sequence=>!occupied.some(c=>(c.sequence??0)>=5)&&
        !f.cards.some(c=>c.controller===1&&c.location===4&&c.sequence===11-sequence));
      const place=(sequence:number)=>({code:M.accord,controller:0,location:4,sequence,linkMarker:47});
      for(const sequence of open)if(occupied.some(c=>pointsTo(c,place(sequence))))zones.push(sequence);
      const legal=zones.map(sequence=>({sequence,revivals:open.filter(n=>n!==sequence&&pointsTo(place(sequence),place(n)))}))
        .sort((a,b)=>b.revivals.length-a.revivals.length)[0];
      if(!legal?.revivals.length)continue;
      const step={...linkStep('accord',xs),places:[legal.sequence],physicalPlaces:true};
      const returnLink={...R.t('accord','monster',0,[dyn('accord-revive')],legal.revivals),physicalPlaces:true};
      out.push({id:'grind-direct-accord',sourceIds:[],opening:[],steps:[step,returnLink],
        minimumMain:{},minimumExtra:{[M.accord]:1},goal:{field:[M.accord,revive.code],spells:[]},
        notes:['直连协心并保留指向空区以复活素材']});
      break;
    }
  }
  // A funded terminal bridge wins over collapsing three bodies into one Hearts.
  // Keep it atomic across main windows; the core still validates every summon.
  if(!has(M.accord,4)&&has(M.accord,64)&&has(M.transcode,64)&&free(M.transcode)&&free(M.accord)&&has(M.splash,4)){
    const splash=expendable.find(c=>c.code===M.splash),bodies=expendable.filter(c=>c.code!==M.splash&&(c.link??0)===0);
    if(splash&&bodies.length>=2&&
        !f.cards.some(c=>c.code===47355498&&c.location===8&&((c.position??1)&5)&&!((c.status??0)&1))){
      // Transcode in the left Extra Zone revives into main zone 1.
      // Consume that occupant instead of marooning the revival behind it.
      bodies.sort((a,b)=>Number(b.sequence===1)-Number(a.sequence===1));
      // Clear our occupied Extra Monster Zone before placing Transcode.
      // Leaving Decoder there forces Transcode into a main zone with no
      // usable revival arrow, even though the summon itself remains legal.
      const blocker=expendable.find(c=>c.sequence===5&&c.code!==M.splash&&rating(c)===1);
      const material=blocker??bodies[0],kept=blocker?bodies[0]:bodies[1];
      const summon=linkStep('transcode',[splash,material]);summon.places=[5];
      if(hasLinkSummonZone(f.cards,[splash,material]))out.push({id:'grind-transcode-accord-bridge',sourceIds:[],opening:[],minimumMain:{},minimumExtra:{[M.transcode]:1,[M.accord]:1},
        requirements:{noPriorNonCyberse:true,earthEffects:true},goal:{field:[M.accord,M.transcode],spells:[]},notes:['保留第三身体，把转码复活转为可用协心阻抗'],steps:[
          summon,R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),
          {...R.link('accord',['transcode','splash']),nodes:[{op:'select',groups:[[{card:M.transcode,zone:'monster'},{card:M.splash,zone:'monster'},{card:kept.code,zone:'monster',sequence:kept.sequence}]]}]},
          R.t('accord','monster',0,[R.select(['transcode','grave'])],[0]),
        ]});
    }
  }
  if(has(LITTLE_KNIGHT,64)&&!has(LITTLE_KNIGHT,4)&&field.length>=2){
    const hasBanish=f.cards.some(c=>canLittleKnightBanish(c,f));
    const spare=expendable.filter(c=>c.code!==M.firewall&&c.code!==M.transcode&&
      !(c.code===M.binder&&free(M.binder,1))&&!(c.code===M.ransom&&free(M.ransom)));
    const materials=planLinkMaterials(spare,{rating:2,min:2,max:2,
      eligible:c=>!!((c.type??0)&32),group:xs=>hasLinkSummonZone(f.cards,xs)&&
        (!hasBanish||xs.some(c=>!!((c.type??0)&0x4802040)))},
      c=>c.code===M.wicked?100:c.code===M.decoder?80:50-(c.attack??0)/100);
    if(materials&&(hasBanish||f.turn===1&&field.length>=3&&f.cards.some(c=>c.controller===0&&c.location===8))){
      const step=utilityStep(LITTLE_KNIGHT,'extra');
      step.op='special_summon';
      step.nodes=[{op:'select',groups:[materials.map(c=>({card:c.code,zone:'monster',sequence:c.sequence}))]}];
      add('little-knight',step);
    }
  }
  // Link-1 is useful only when it opens a real hand extender (or triggers
  // Dotscaper); support Link Disciple / Linguriboh / Almiraj when Decoder is absent.
  const needsLink1Bridge=(has(M.backup,2)&&free(M.backup))||(has(M.wizard,2)&&free(M.wizard))||field.some(c=>c.code===DOTSCAPER);
  if(!field.some(c=>(c.link??0)>0)&&needsLink1Bridge){
    const cyberseBodies=expendable
      .filter(c=>(c.link??0)===0&&(c.race??16777216)===16777216)
      .sort((a,b)=>Number(b.code===DOTSCAPER)-Number(a.code===DOTSCAPER)||Number(b.code===M.cat)-Number(a.code===M.cat));
    const cyberseBody=cyberseBodies[0];
    const link1Step=(code:number,body:InteractionCard)=>{
      const step=utilityStep(code,'extra');
      step.op='special_summon';
      step.nodes=[{op:'select',groups:[[{card:body.code,zone:'monster',sequence:body.sequence}]]}];
      return step;
    };
    if(cyberseBody){
      if(has(M.decoder,64))add('decoder-bridge',linkStep('decoder',[cyberseBody]));
      else{
        if(has(DISCIPLE,64))add('disciple-bridge',link1Step(DISCIPLE,cyberseBody));
        if(has(M.lingu,64))add('lingu-bridge',link1Step(M.lingu,cyberseBody));
      }
    }
    if(!has(M.decoder,64)&&has(M.almiraj,64)){
      const lowBody=expendable.find(c=>(c.link??0)===0&&(c.attack??9999)<=1000);
      if(lowBody)add('almiraj-bridge',link1Step(M.almiraj,lowBody));
    }
  }
  if(has(M.splash,64)&&free(M.splash)){
    const bodies=expendable.filter(c=>(c.link??0)===0&&(c.race??16777216)===16777216);
    if(bodies.length>=2)add('splash-bridge',linkStep('splash',bodies.slice(0,2)));
  }
  // Accesscode needs an actual clearing job or a battle turn. Removing
  // Wicckid alone is not a reason to collapse the opening defense into it.
  if(enemy||field.some(c=>c.code===M.wicked))for(const code of [86066372,M.firewall]){
    if(code===86066372&&f.turn===1)continue;
    if(!enemy&&code===M.firewall)continue;
    if(!has(code,64))continue;
    for(let mask=1;mask<1<<expendable.length;mask++){
      const xs=expendable.filter((_,i)=>mask>>i&1);
      if(xs.length<2||!sums(xs,4)||!xs.some(c=>rating(c)>=2))continue;
      if(code===M.firewall&&!field.some(c=>!xs.includes(c)&&(c.link??0)>0))continue;
      const step=utilityStep(code,'extra');step.op='special_summon';step.nodes=[{op:'select',groups:[xs.map(c=>({card:c.code,zone:'monster',sequence:c.sequence}))]}];add('link-'+code,step);break;
    }
  }
  const missingMirror=has(M.mirror,1)&&!has(M.mirror,2)&&!has(M.mirror,8);
  const liveTrap=free(M.binder,1)&&own.some(c=>[1,16].includes(c.location)&&[M.gwc,M.mtp,M.tb].includes(c.code as typeof M.gwc)&&free(c.code)&&!has(c.code,8));
  const fieldFollowup=free(M.underground)&&has(M.underground,1)&&!has(M.underground,2)&&!has(M.underground,8)&&
    own.some(c=>c.location===1&&pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2));
  // An immediate Mirror search or funded Field extension is stronger than
  // merely having another trap in stock. Spent traps cannot extend this turn.
  const queenOrder=free(M.ransom)&&(missingMirror||fieldFollowup)&&!has(M.transcode,64)?
    ['ransom','binder','hearts'] as const:liveTrap?['hearts','binder','ransom'] as const:['hearts','ransom','binder'] as const;
  for(const k of queenOrder){
    const n=3,min=k==='hearts'?3:2,max=3;
    if(!has(M[k],64)||has(M[k],4))continue;
    // Generic first-turn defense must have an actual banished return cost.
    // Reviewed multi-step routes can deliberately create that cost later.
    if(k==='hearts'&&f.turn===1&&!enemy&&!own.some(c=>c.location===32&&((c.position??1)&5)&&isMaliss(c.code)))continue;
    let group:InteractionCard[]|undefined;
    for(let mask=1;mask<1<<expendable.length;mask++){
      const xs=expendable.filter((_,i)=>mask>>i&1);
      if(xs.length<min||xs.length>max||!xs.some(c=>isMaliss(c.code))||!sums(xs,n))continue;
      group=xs;break;
    }
    if(group){const step=R.link(k,[]);step.nodes=[{op:'select',groups:[group.map(c=>({card:c.code,zone:'monster',sequence:c.sequence}))]}];delete step.places;add('link-'+k,step);}
  }
  if(!f.banishLocked&&has(LIZARDOSE,64)&&!has(LIZARDOSE,4)&&free(LIZARDOSE)&&!has(M.splash,64)){
    const spare=expendable.filter(c=>c.code!==M.firewall&&c.code!==M.transcode&&
      !(c.code===M.binder&&free(M.binder,1))&&!(c.code===M.ransom&&free(M.ransom)));
    const pair=planLinkMaterials(spare,{rating:2,min:2,max:2,
      group:xs=>xs[0].code!==xs[1].code&&hasLinkSummonZone(f.cards,xs)&&
        (xs.some(c=>pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)&&f.lp[0]>300)||
         own.some(c=>c.location===16&&pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)&&f.lp[0]>300))},
      c=>pawn.includes(c.code as typeof M.dormouse)&&free(c.code,2)?120:c.code===DISCIPLE||c.code===M.decoder||c.code===M.lingu?90:50);
    if(pair){
      const step=utilityStep(LIZARDOSE,'extra');
      step.op='special_summon';
      step.nodes=[{op:'select',groups:[pair.map(c=>({card:c.code,zone:'monster',sequence:c.sequence}))]}];
      add('lizardose-bridge',step);
    }
  }
  // Set recyclable traps only after using the available resource actions.
  for(const k of ['gwc','mtp','tb'] as const)if(has(M[k],2)&&!has(M[k],8))add('set-'+k,R.ensureSet(k));
  const direct=out.findIndex(p=>p.id==='grind-direct-accord');
  const splashRevive=out.findIndex(p=>p.id==='grind-splash-body');
  if(splashRevive>=0&&direct>splashRevive)out.splice(splashRevive,0,...out.splice(direct,1));
  if(preferAccessBreakthrough(f)){
    const accord=out.findIndex(p=>p.id==='grind-direct-accord'),access=out.findIndex(p=>p.id==='grind-link-86066372');
    if(accord>=0&&access>accord){const [clear]=out.splice(access,1);out.splice(accord,0,clear);}
  }
  return out;
}
