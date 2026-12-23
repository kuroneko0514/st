import { artworkCode } from './SharedArtwork.ts';
import type {ComboCard,ComboFrame,ComboMatch,ComboModule,ComboRequirements} from './ComboModuleContracts.ts';
import {comboOpponentDrawEffects} from './ComboModuleContracts.ts';

/** Conservative upper bound, used only for consumption and space reservation. */
export function comboDeltaUpper(delta:number|number[]):number{return Array.isArray(delta)?Math.max(...delta):delta;}

export function comboMatches(c:ComboCard,m:ComboMatch):boolean {
  return (m.any===true||artworkCode(c.code)===artworkCode(m.code??0))&&!m.excludeCodes?.some(code=>artworkCode(code)===artworkCode(c.code))&&c.controller===(m.controller??0)&&(m.zone===128?!!(c.location&128):c.location===m.zone)&&
    (m.sequence===undefined||c.sequence===m.sequence)&&(m.faceUp===undefined||!!((c.position??0)&5)===m.faceUp)&&
    (m.level===undefined||!!((c.position??0)&5)&&c.level===m.level)&&(m.owner===undefined||c.owner===m.owner)&&
    (m.defense===undefined||!!((c.position??0)&5)&&c.defense!==undefined&&c.defense>=m.defense[0]&&c.defense<=m.defense[1])&&
    (m.typeMask===undefined||c.type!==undefined&&(c.type&m.typeMask)!==0)&&
    (m.attributeMask===undefined||c.attribute!==undefined&&(c.attribute&m.attributeMask)!==0);
}
/** Backtracking avoids a broad slot stealing the only instance matching a narrow slot. */
export function comboIndices(cards:readonly ComboCard[],slots:readonly ComboMatch[]):number[]|undefined {
  const picked:number[]=[],used=new Set<number>();
  const walk=(n:number):boolean=>{
    if(n===slots.length)return true;
    for(let i=0;i<cards.length;i++)if(!used.has(i)&&comboMatches(cards[i],slots[n])){
      used.add(i);picked.push(i);if(walk(n+1))return true;picked.pop();used.delete(i);
    }return false;
  };
  return walk(0)?picked:undefined;
}

/** Evaluate the native code/type filter for an actual owned Deck candidate. */
export function comboNamedCardOffered(filters:readonly number[]|undefined,card:ComboCard):boolean {
  if(!filters?.length||filters.length>255)return false;
  const isCode=0x40000100,isType=0x40000102,and=0x40000004,or=0x40000005;
  const matches:boolean[]=[];
  for(let i=0;i<filters.length;i++){
    const word=filters[i];
    if(word===and||word===or){
      if(matches.length<2)return false;
      const right=matches.pop()!;
      const left=matches.pop()!;
      matches.push(word===and?left&&right:left||right);
    }else{
      if(!Number.isSafeInteger(word)||word<=0||word>=0x40000000)return false;
      const predicate=filters[++i];
      if(predicate===isCode)matches.push(word===card.code);
      else if(predicate===isType&&card.type!==undefined&&card.alias!==undefined){
        if(card.alias!==card.code||(card.type&0x4001)===0x4001)return false;
        matches.push((word&card.type)!==0);
      }else return false;
    }
  }
  return matches.length===1&&matches[0];
}
export function comboRequirements(f:ComboFrame,r:ComboRequirements):string[] {
  const reasons:string[]=[];
  if(r.minimumTurn!==undefined&&f.turn<r.minimumTurn)reasons.push('turn-too-early');
  if(r.minimumOwnLife!==undefined&&(f.lp?.[0]??0)<r.minimumOwnLife)reasons.push('own-life');
  const opponentLife=f.lp?.[1];
  if(r.maximumOpponentLife!==undefined&&(opponentLife===undefined||opponentLife>r.maximumOpponentLife))reasons.push('opponent-life');
  if(r.respondTo&&(!f.chainTop||r.respondTo.code!==undefined&&f.chainTop.code!==r.respondTo.code||f.chainTop.player!==r.respondTo.player||r.respondTo.description!==undefined&&f.chainTop.description!==r.respondTo.description))reasons.push('public-chain-response');
  if(r.ownTurn!==undefined&&(f.turnPlayer===0)!==r.ownTurn)reasons.push('turn-owner');
  if(r.phases&&!r.phases.includes(f.phase))reasons.push('phase');
  if(r.idleMain&&!(f.prompt?.opcode===11&&f.prompt.player===0&&[4,256].includes(f.phase)))reasons.push('idle-main-window');
  if(r.normalAvailable&&!f.normalAvailable)reasons.push('normal-used');
  if(r.opponentHandAtLeast!==undefined&&(!Number.isSafeInteger(f.opponentHandCount)||f.opponentHandCount!<r.opponentHandAtLeast))reasons.push('opponent-hand-count');
  if(r.opponentDrawEffect!==undefined&&!f.locks.has(`active-opponent-draw:${r.opponentDrawEffect}`))reasons.push('opponent-draw-effect');
  if(r.opponentExtraSummon&&f.opponentExtraSummon!==true)reasons.push('opponent-extra-summon');
  if(r.mainMonsterSpace!==undefined&&5-f.cards.filter(c=>c.controller===0&&c.location===4&&c.sequence<5).length<r.mainMonsterSpace)reasons.push('main-monster-space');
  for(const key of r.unused??[])if(f.used.has(key))reasons.push(`used:${key}`);
  for(const key of r.absentLocks??[])if(f.locks.has(key))reasons.push(`lock:${key}`);
  for(const m of r.emptyZones??[])if(f.cards.some(c=>c.controller===(m.controller??0)&&c.location===m.zone))reasons.push(`occupied:${m.controller??0}:${m.zone}`);
  for(const m of r.absentCards??[])if(f.cards.some(c=>comboMatches(c,m)))reasons.push(`present:${m.code??'any'}:${m.zone}`);
  if(r.resources&&!r.resources.some(group=>comboIndices(f.cards,group.flatMap(({count,...m})=>Array.from({length:count},()=>m)))!==undefined))reasons.push('resources');
  return reasons;
}
export function comboDeckGaps(m:ComboModule,deck:{main:readonly number[];extra:readonly number[]}):string[] {
  const gaps:string[]=[];
  for(const [zone,cards,required] of [['main',deck.main,m.minimumMain],['extra',deck.extra,m.minimumExtra]] as const)
    for(const [id,count] of Object.entries(required))if(cards.filter(c=>artworkCode(c)===artworkCode(Number(id))).length<count)gaps.push(`${zone}:${id}:${count}`);
  return gaps;
}
/** Reject malformed executable rules at registration, rather than during a paid effect. */
export function validateComboModules(modules:readonly ComboModule[]):void {
  const ids=new Set<string>();
  const positive=(v:number)=>Number.isSafeInteger(v)&&v>0;
  const match=(m:ComboMatch)=>{if((m.any===true?m.code!==undefined:!positive(m.code!))||
    m.excludeCodes?.some(c=>!positive(c))||![1,2,4,8,16,32,64,128].includes(m.zone)||
    m.controller!==undefined&&![0,1].includes(m.controller)||m.sequence!==undefined&&(!Number.isInteger(m.sequence)||m.sequence<0)||
    m.level!==undefined&&(!Number.isInteger(m.level)||m.level<0||m.level>255||m.zone!==4||m.faceUp===false)||
    m.defense!==undefined&&(!Array.isArray(m.defense)||m.defense.length!==2||m.defense.some(n=>!Number.isSafeInteger(n)||n<0)||
      m.defense[0]>m.defense[1]||m.zone!==4||m.faceUp===false)||
    m.typeMask!==undefined&&(!Number.isInteger(m.typeMask)||m.typeMask<1||m.typeMask>0x1007||
      (m.typeMask&~0x1007)!==0||m.zone!==2||m.controller===1)||
    m.attributeMask!==undefined&&(!Number.isInteger(m.attributeMask)||m.attributeMask<1||m.attributeMask>0x7f||m.zone!==2||m.controller===1)||
    m.owner!==undefined&&(![0,1].includes(m.owner)||m.zone!==4))throw Error('Invalid combo card match');};
  const requirements=(r:ComboRequirements)=>{
    if(r.idleMain!==undefined&&r.idleMain!==true)throw Error('Invalid idle Main Phase requirement');
    if(r.respondTo!==undefined&&(!r.respondTo||typeof r.respondTo!=='object'||Array.isArray(r.respondTo)||r.respondTo.code!==undefined&&(!positive(r.respondTo.code)||r.respondTo.code>0x7fffffff)||![0,1].includes(r.respondTo.player)||r.respondTo.description!==undefined&&(!Number.isSafeInteger(r.respondTo.description)||r.respondTo.description<0||r.respondTo.description>0xffffffff)||Object.keys(r.respondTo).some(k=>!['code','player','description'].includes(k))))throw Error('Invalid public chain predicate');
    if(r.minimumTurn!==undefined&&(!Number.isSafeInteger(r.minimumTurn)||r.minimumTurn<1||r.minimumTurn>65535))throw Error('Invalid minimum turn');
    if(r.minimumOwnLife!==undefined&&!positive(r.minimumOwnLife))throw Error('Invalid own life minimum');
    if(r.mainMonsterSpace!==undefined&&(!Number.isInteger(r.mainMonsterSpace)||r.mainMonsterSpace<0||r.mainMonsterSpace>5))throw Error('Invalid main monster space');
    if(r.opponentHandAtLeast!==undefined&&(!Number.isSafeInteger(r.opponentHandAtLeast)||r.opponentHandAtLeast<0||r.opponentHandAtLeast>255))throw Error('Invalid public Hand minimum');
    if(r.maximumOpponentLife!==undefined&&(!Number.isSafeInteger(r.maximumOpponentLife)||r.maximumOpponentLife<0))throw Error('Invalid public opponent LP limit');
    if(r.opponentDrawEffect!==undefined&&!comboOpponentDrawEffects.some(code=>code===r.opponentDrawEffect))throw Error('Invalid public opponent draw effect');
    if(r.opponentExtraSummon!==undefined&&r.opponentExtraSummon!==true)throw Error('Invalid public Extra Deck summon requirement');
    for(const m of r.emptyZones??[])if(![1,2,4,8,16,32,64,128].includes(m.zone)||m.controller!==undefined&&![0,1].includes(m.controller))throw Error('Invalid empty-zone constraint');
    for(const m of r.absentCards??[])match(m);
    for(const g of r.resources??[]){if(!g.length)throw Error('Empty resource alternative');for(const m of g){match(m);if(!positive(m.count)||m.count>60)throw Error('Invalid resource count');}}
  };
  for(const m of modules){
    if(m.schema!=='combo-module-1'||!m.id||ids.has(m.id)||!['bound','native-verified'].includes(m.validation)||!Number.isFinite(m.priority)||!m.steps.length||
      !/^https?:\/\//.test(m.source.url)||!m.source.stepIds.length||!m.source.adaptation)throw Error('Invalid or duplicate combo module');
    ids.add(m.id);requirements(m.requires);const steps=new Set<string>();
    if(m.repeatable!==undefined&&(m.repeatable!==true||!m.steps.some(s=>s.deltas?.some(d=>comboDeltaUpper(d.delta)<0&&d.match.code!==undefined&&!d.match.any))))throw Error('Repeatable modules require exact observed resource consumption');
    for(const counts of [m.minimumMain,m.minimumExtra])for(const [id,n] of Object.entries(counts))if(!positive(Number(id))||!positive(n)||n>60)throw Error('Invalid deck requirement');
    for(const s of m.steps){
      if(!s.id||steps.has(s.id)||!['activate','normal','special','set','setMonster','phase','resolve','attack'].includes(s.action.kind))throw Error('Invalid combo step');steps.add(s.id);
      if('target' in s.action&&s.action.kind!=='attack')throw Error('Battle target belongs only to an attack');
      if(s.unchainedEndReturn!==undefined){
        const action=s.action;
        if(s.unchainedEndReturn!==true||action.kind!=='activate'||action.card.zone!==32||action.card.controller===1||
          action.card.faceUp!==true||action.description!==0||s.chainGroup||s.requires?.phases?.length!==1||s.requires.phases[0]!==512||
          s.selections.length!==1||s.selections[0].kind!=='places'||s.selections[0].opcode!==18||
          s.selections[0].groups.some(group=>group.length!==1||group[0].controller!==0||group[0].location!==4||group[0].sequence>=5)||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(card=>card.code===action.card.code&&
            card.zone===4&&card.controller!==1&&card.faceUp===true&&card.count===1)))
          throw Error('Unchained End Phase return requires the exact banished actor and face-up field outcome');
      }
      if(s.unchainedEndSet!==undefined){
        const target=s.unchainedEndSet,action=s.action;
        const [selection,placement]=s.selections;
        if(!positive(target)||s.unchainedEndReturn||s.unchainedEndSearch!==undefined||s.unchainedPhaseSearch!==undefined||
          action.kind!=='activate'||action.card.zone!==4||
          action.card.controller===1||action.description!==0||s.chainGroup||s.requires?.ownTurn!==true||
          s.requires.phases?.length!==1||s.requires.phases[0]!==512||
          selection?.kind!=='cards'||selection.opcode!==15||selection.groups.some(group=>group.length!==1||
            group[0].code!==target||group[0].controller===1||![1,16,32].includes(group[0].zone))||
          s.selections.length>2||placement&&(!placement.optional||placement.kind!=='places'||placement.opcode!==18||
            placement.groups.some(group=>group.some(place=>place.controller!==0||place.location!==8)))||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(card=>card.code===target&&
            card.zone===8&&card.controller!==1&&card.faceUp===false&&card.count===1)))
          throw Error('Unchained End Phase Set requires an exact native card selection and face-down result');
      }
      if(s.unchainedEndBanish!==undefined){
        const target=s.unchainedEndBanish,actor=s.action;
        if(!positive(target)||actor.kind!=='activate'||!actor.card.code||actor.card.zone!==16||actor.card.controller===1||
          actor.description!==0||actor.trigger!==true||s.chainGroup||s.selections.length||
          typeof s.requires?.ownTurn!=='boolean'||s.requires.phases?.length!==1||s.requires.phases[0]!==512||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(card=>card.code===target&&
            card.zone===32&&card.controller!==1&&card.faceUp===true&&card.count===1)))
          throw Error('Unchained End Phase banish requires the forced Graveyard effect and its exact face-up result');
      }
      if(s.unchainedEndHandDiscard!==undefined){
        const actor=s.action, delta=s.deltas?.[0];
        if(s.unchainedEndHandDiscard!==true||actor.kind!=='activate'||!actor.card.code||actor.card.zone!==4||
          actor.card.controller===1||actor.description!==0||s.chainGroup||s.selections.length||
          s.requires?.ownTurn!==true||s.requires.phases?.length!==1||s.requires.phases[0]!==512||
          (s.requires.opponentHandAtLeast??0)<1||s.deltas?.length!==1||delta?.delta!==1||delta.scope!==undefined||
          delta.match.any!==true||delta.match.code!==undefined||delta.match.controller!==1||delta.match.zone!==16)
          throw Error('Unchained End Phase discard requires a forced own effect and an anonymous opposing Graveyard gain');
      }
      const handSearch=s.unchainedEndSearch??s.unchainedPhaseSearch;
      if(handSearch!==undefined){
        const target=handSearch,action=s.action,[selection]=s.selections;
        const standby=s.unchainedPhaseSearch!==undefined;
        if(!positive(target)||s.unchainedEndReturn||action.kind!=='activate'||![4,16].includes(action.card.zone)||
          action.card.controller===1||action.description!==0||s.chainGroup||!s.requires||
          (standby?s.unchainedEndSearch!==undefined||typeof s.requires.ownTurn!=='boolean':s.requires.ownTurn!==true)||
          s.requires.phases?.length!==1||s.requires.phases[0]!==(standby?2:512)||s.selections.length!==1||
          selection?.kind!=='cards'||selection.role!=='search'||selection.optional===true||
          selection.groups.some(group=>group.length!==1||group[0].code!==target||group[0].controller===1||![1,16].includes(group[0].zone))||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(card=>card.code===target&&
            card.zone===2&&card.controller!==1&&card.count===1)))
          throw Error('Unchained phase search requires an exact native selection and Hand result');
      }
      if(s.unchainedPhaseSummon!==undefined){
        const target=s.unchainedPhaseSummon,action=s.action,[selection]=s.selections;
        if(!positive(target)||action.kind!=='activate'||action.card.zone!==16||action.card.controller===1||
          action.description!==0||s.chainGroup||handSearch!==undefined||s.unchainedEndBanish!==undefined||
          typeof s.requires?.ownTurn!=='boolean'||s.requires.phases?.length!==1||s.requires.phases[0]!==2||
          selection?.kind!=='cards'||selection.role!=='target'||selection.optional===true||
          selection.groups.length!==1||selection.groups[0].length!==1||selection.groups[0][0].code!==target||
          selection.groups[0][0].zone!==16||selection.groups[0][0].controller===1||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(card=>card.code===target&&
            card.zone===4&&card.controller!==1&&card.faceUp===true&&card.count===1)))
          throw Error('Unchained Standby summon requires the exact Graveyard selection and face-up field result');
      }
      if(s.continueToOpponentTurn!==undefined){
        const next=m.steps[m.steps.indexOf(s)+1];
        const ownEndCheckpoint=s.action.kind==='phase'&&s.action.phase===512||s.unchainedEndReturn===true;
        if(s.continueToOpponentTurn!==true||!ownEndCheckpoint||s.requires?.ownTurn!==true||next?.requires?.ownTurn!==false)throw Error('Opponent-turn continuation needs an own End Phase and an explicit next-step owner');
      }
      if(s.action.kind==='phase'){
        if(s.onNegation!==undefined||s.chainGroup||![8,256,512].includes(s.action.phase)||!s.ensures.phases?.includes(s.action.phase)||Object.keys(s.ensures).some(k=>k!=='phases')||s.selections.length||s.deltas?.length)throw Error('Invalid phase transition');
        if(s.requires)requirements(s.requires);requirements(s.ensures);continue;
      }
      if(!positive(s.action.card.code!)||s.action.card.any)throw Error('Invalid combo action card');match(s.action.card);
      const actionCode=s.action.card.code;
      if(s.action.kind==='attack'){
        if(s.action.card.zone!==4||(s.action.card.controller??0)!==0||s.action.description!==undefined||s.action.confirmationDescription!==undefined)throw Error('Attack requires an exact own field actor');
        const t=s.action.target;
        if(s.action.direct===true){
          if(t!==undefined||s.selections.some(n=>n.kind!=='value'||n.opcode!==13||n.value!==1||n.optional!==true))throw Error('Direct attack requires its native direct offer and optional direct confirmation');
        }else{
          if(s.action.direct!==undefined||!t||!positive(t.code!)||t.zone!==4||t.controller!==1||t.faceUp!==true||!Number.isInteger(t.sequence)||t.sequence!<0||t.sequence!>6||t.any!==undefined||t.level!==undefined||t.defense!==undefined||t.owner!==undefined||t.excludeCodes!==undefined)throw Error('Monster attack requires one exact known opposing face-up target');
          match(t);const select=s.selections.at(-1),prefix=s.selections.slice(0,-1);
          if(!select||select.kind!=='cards'||select.opcode!==15||select.role!=='target'||select.optional===true||select.groups.length!==1||select.groups[0].length!==1||Object.keys(select.groups[0][0]).some(k=>!['code','zone','controller','sequence','faceUp'].includes(k))||!(['code','zone','controller','sequence','faceUp'] as const).every(k=>select.groups[0][0][k]===t[k])||prefix.length>1||prefix.some(n=>n.kind!=='value'||n.opcode!==13||n.value!==0||n.optional!==true))throw Error('Monster attack must select its exact declared target, with optional refusal of direct attack');
        }
      }
      if(s.action.kind!=='attack'&&s.action.direct!==undefined)throw Error('Direct attack marker belongs only to an attack');
      if(s.action.summonEvent!==undefined&&(s.action.kind!=='activate'||s.action.card.zone!==4||!['normal','special','flip'].includes(s.action.summonEvent)))throw Error('Summon trigger context requires a field activation');
      if(s.action.trigger!==undefined&&(s.action.trigger!==true||s.action.kind!=='activate'))throw Error('A native trigger marker requires an activation');
      if(s.action.reactiveQuick!==undefined&&(s.action.reactiveQuick!==true||s.action.kind!=='activate'||s.action.trigger!==undefined||m.steps.length!==1||!(s.requires?.respondTo??m.requires.respondTo)||!s.spends?.length))throw Error('A reactive Quick response requires one reserved activation and a public chain predicate');
      if(s.action.groupSummon!==undefined){
        const groups=s.selections.filter(x=>x.kind==='materials').flatMap(x=>x.groups);
        if(s.action.groupSummon!==true||s.action.kind!=='special'||s.action.card.zone!==8||s.action.description!==1163||groups.length!==1||!groups[0].length||groups[0].length>7||groups[0].some(x=>!x.code||x.any||(x.controller??0)!==0||![2,64].includes(x.zone)))throw Error('A group summon requires exact own Pendulum materials');
        const counts=new Map<string,number>();for(const c of groups[0]){const key=`${c.code}:${c.zone}`;counts.set(key,(counts.get(key)??0)+1);}
        for(const [key,n] of counts){const [code,zone]=key.split(':').map(Number);if(!s.deltas?.some(d=>d.match.code===code&&d.match.zone===zone&&(d.match.controller??0)===0&&d.delta===-n))throw Error('A group summon must consume its exact selected cards');}
        const codes=new Set(groups[0].map(c=>c.code));for(const code of codes){const n=groups[0].filter(c=>c.code===code).length;if(!s.deltas?.some(d=>d.match.code===code&&d.match.zone===4&&(d.match.controller??0)===0&&d.delta===n))throw Error('A group summon must observe every named body');}
      }
      if(['activate','resolve'].includes(s.action.kind)&&(!Number.isSafeInteger(s.action.description)||s.action.description!<0))throw Error('Activation requires exact description ID (zero must be explicit)');
      if(s.action.kind==='resolve'&&(!s.selections.length||![0,1].includes(s.action.resolutionPlayer!)||s.action.card.controller===undefined||s.action.confirmationDescription!==undefined))throw Error('Incoming resolution requires an explicit actor, activating player and bound selectors');
      if(s.action.kind!=='resolve'&&s.action.resolutionPlayer!==undefined)throw Error('Resolution player belongs only to an observed resolution');
      if(s.action.selectDuringConstruction!==undefined){
        const first=s.selections[0];
        if(s.action.selectDuringConstruction!==true||s.action.kind!=='resolve'||s.action.resolutionPlayer!==0||s.action.card.controller!==0||
          !s.action.card.code||first?.kind!=='cards'||first.role!=='target'||first.optional===true)
          throw Error('An observed activation target requires an exact own link and a required target selector');
      }
      if(s.onNegation!==undefined){
        if(s.action.kind!=='activate'||!s.onNegation||typeof s.onNegation!=='object'||!Object.keys(s.onNegation).length||Object.keys(s.onNegation).some(k=>!['activation','effect'].includes(k)))throw Error('Invalid negation policy');
        for(const [kind,policy] of Object.entries(s.onNegation)){
          if(!policy||typeof policy!=='object'||Object.keys(policy).some(k=>!['refundSpends','refundLocks','retry'].includes(k))||policy.retry!==undefined&&typeof policy.retry!=='boolean')throw Error('Invalid negation refund');
          for(const [keys,owned] of [[policy.refundSpends,s.spends],[policy.refundLocks,s.onSubmitLocks]] as const)
            if(keys!==undefined&&(!Array.isArray(keys)||keys.length>64||new Set(keys).size!==keys.length||keys.some(k=>typeof k!=='string'||!k.length||k.length>256||!owned?.includes(k))))throw Error('Negation refund must name this step\'s own reservations');
          if(kind==='effect'&&policy.refundLocks?.length)throw Error('Effect negation cannot refund activation locks');
          if(!policy.retry&&!policy.refundSpends?.length&&!policy.refundLocks?.length)throw Error('Empty negation refund');
        }
      }
      if(s.action.confirmationDescription!==undefined&&(!Number.isSafeInteger(s.action.confirmationDescription)||s.action.confirmationDescription<0))throw Error('Invalid effect confirmation description');
      if(s.bareScalePlacement!==undefined){
        const actor=s.action.card;
        const [place]=s.selections;
        const slot=place?.kind==='places'&&place.groups[0]?.[0]?.sequence;
        if(s.bareScalePlacement!==true||s.action.kind!=='activate'||s.action.description!==1160||
          actor.zone!==2||actor.controller===1||s.chainGroup||s.selections.length!==1||place?.kind!=='places'||
          (slot!==0&&slot!==4)||place.groups.some(group=>group.length!==1||
            group[0].controller!==0||group[0].location!==8||group[0].sequence!==slot)||
          !s.ensures.resources?.length||s.ensures.resources.some(group=>!group.some(resource=>resource.code===actor.code&&
            resource.controller!==1&&resource.zone===8&&resource.sequence===slot&&resource.faceUp===true&&resource.count===1))||
          !s.deltas?.some(delta=>delta.match.code===actor.code&&delta.match.zone===2&&delta.delta===-1&&!delta.scope))
          throw Error('Bare scale placement requires the observed face-up scale and Hand consumption');
      }
      if(s.skipOptional){
        const {card,confirmationDescription}=s.skipOptional;
        match(card);
        if(!card.code||![4,8,16,64].includes(card.zone)||card.controller===1||[8,64].includes(card.zone)&&card.faceUp!==true||
          !Number.isSafeInteger(confirmationDescription)||confirmationDescription<0)
          throw Error('Optional trigger skip requires an exact own field, scale, Graveyard or face-up Extra Deck actor and confirmation');
      }
      if(s.action.equivalentHandCopies&&(s.action.card.zone!==2||!['activate','normal','special','set','setMonster'].includes(s.action.kind)||
        ['activate','special'].includes(s.action.kind)&&!s.spends?.length||['set','setMonster'].includes(s.action.kind)&&!s.deltas?.some(d=>d.match.code===actionCode&&d.match.zone===2&&(d.match.controller??0)===0&&d.delta===-1)))throw Error('Equivalent hand copies require an exact hand action and a usage reservation or observed hand-set consumption');
      if(s.action.equivalentGraveCopies&&(s.action.kind!=='activate'||s.action.card.zone!==16||
        s.action.trigger!==true&&s.requires?.idleMain!==true||
        !s.action.card.code||!s.spends?.some(k=>k.startsWith('native-count:')&&s.requires?.unused?.includes(k))||
        s.action.sameInstanceOfferIndex!==undefined))throw Error('Equivalent Graveyard copies require a named and counted trigger or idle Main Phase activation');
      if(s.chainGroup){
        const resolvesOwnLink=s.action.kind==='resolve'&&s.action.resolutionPlayer===0&&s.action.card.controller===0;
        if(s.action.kind!=='activate'&&!resolvesOwnLink||typeof s.chainGroup!=='string'||s.chainGroup.length>128)
          throw Error('A chain group requires explicit activations or observed own resolving links');
      }
      if(s.expectedNegation==='already-negated'){
        const idx=m.steps.indexOf(s),previous=m.steps[idx-1],actor=s.action.kind==='activate'?s.action.card:undefined;
        const targetsActor=previous?.selections.some(n=>n.kind==='cards'&&n.role==='target'&&
          n.groups.some(g=>g.length===1&&g[0].code===actor?.code&&g[0].zone===4));
        const retained=s.ensures?.resources;
        const retainedActor=!!actor?.code&&actor.zone===4&&!s.chainGroup&&!s.onNegation&&!s.selections.length&&!s.deltas?.length&&
          !s.spends?.length&&!s.onSubmitLocks?.length&&!s.addsLocks?.length&&
          previous?.action.kind==='activate'&&!!targetsActor&&
          !!retained?.length&&retained.every(g=>g.some(r=>r.code===actor.code&&r.zone===4&&r.faceUp===true));
        const preceding=previous?.chainGroup
          ? m.steps.slice(0,idx).filter((_,i,arr)=>arr.slice(i).every(step=>step.chainGroup===previous.chainGroup))
          : previous?[previous]:[];
        const revivedActor=!!actor?.code&&preceding.some(prev=>prev.action.kind==='activate'&&
          prev.selections.some(n=>n.kind==='cards'&&n.role==='target'&&
            n.groups.some(g=>g.length===1&&g[0].code===actor.code&&[16,32].includes(g[0].zone)))&&
          prev.deltas?.some(d=>d.match.code===actor.code&&d.match.zone===4&&(d.match.controller??0)===0&&d.delta===1)&&
          prev.ensures.resources?.every(g=>g.some(r=>r.code===actor.code&&r.zone===4&&r.faceUp===true)));
        const paidCost=!!actor?.code&&actor.zone===4&&!s.chainGroup&&!s.onNegation&&!s.onSubmitLocks?.length&&!s.addsLocks?.length&&
          revivedActor&&s.selections.some(n=>n.kind==='cards'&&n.role==='cost'&&!n.optional)&&
          s.selections.every(n=>n.optional===true||n.kind==='cards'&&n.role==='cost')&&
          !!s.deltas?.length&&!s.deltas.some(d=>d.scope)&&!!retained?.length;
        if(!retainedActor&&!paidCost)
          throw Error('Already-negated effects require a preceding exact field target and native retention of that monster, or a preceding exact revival and an observable paid cost');
      }else if(s.expectedNegation!==undefined){
        const response=m.steps[m.steps.indexOf(s)+1],target=response?.requires?.respondTo;
        if(s.expectedNegation!=='effect'||!s.chainGroup||s.action.kind!=='activate'||s.onNegation||s.addsLocks?.length||
          !s.deltas?.length||s.deltas.some(d=>d.scope)||!s.selections.some(n=>n.kind==='cards'&&n.role==='cost'&&!n.optional)||
          response?.chainGroup!==s.chainGroup||response.expectedNegation!==undefined||target?.player!==0||
          target.code!==s.action.card.code||target.description!==s.action.description)
          throw Error('Expected effect negation requires an exact own response and an observable paid cost');
      }
      if(s.action.equivalentExtraCopies&&(s.action.kind!=='special'||s.action.card.zone!==64))throw Error('Equivalent Extra Deck copies require an exact special summon');
      if(s.action.sameInstanceOfferIndex!==undefined){
        const extra=s.action.kind==='special'&&s.action.card.zone===64;
        const ownFieldHandSummon=s.action.kind==='special'&&s.action.card.zone===2&&s.requires?.idleMain===true&&
          s.requires.ownTurn===true&&!!s.requires.resources?.length&&s.requires.resources.every(group=>
            group.some(m=>m.code===actionCode&&m.zone===2&&m.controller!==1&&m.count===1)&&
            group.some(m=>m.code!==undefined&&m.zone===4&&m.controller===1&&m.faceUp===true&&m.count===1))&&
          s.ensures.resources?.every(group=>group.some(m=>m.code===actionCode&&m.zone===4&&m.controller!==1&&m.count===1))&&
          s.deltas?.some(d=>d.match.code===actionCode&&d.match.zone===2&&d.match.controller!==1&&d.delta===-1)&&
          s.selections.every(node=>node.kind==='places'||node.kind==='value'&&node.opcode===19);
        const countedTrigger=s.action.kind==='activate'&&s.action.trigger===true&&s.spends?.some(k=>k.startsWith('native-count:')&&(s.requires?.unused?.includes(k)||m.requires.unused?.includes(k)));
        if((!extra&&!ownFieldHandSummon&&!countedTrigger)||!Number.isInteger(s.action.sameInstanceOfferIndex)||s.action.sameInstanceOfferIndex<0||s.action.sameInstanceOfferIndex>31)throw Error('An opaque native procedure or counted trigger requires an explicit bounded offer index');
      }
      if(!s.ensures.resources?.length)throw Error('Missing observable postcondition');requirements(s.ensures);if(s.requires)requirements(s.requires);
      for(const d of s.deltas??[]){
        match(d.match);const values=Array.isArray(d.delta)?d.delta:[d.delta];if(!values.length||values.length>8||new Set(values).size!==values.length||values.some(v=>!Number.isSafeInteger(v)||Math.abs(v)>60))throw Error('Invalid observed resource delta');
        if(d.scope!==undefined&&(d.scope!=='resolving-link'||!['activate','resolve'].includes(s.action.kind)))throw Error('A resolving-link delta requires an activated or observed effect');
        if(d.scope&&(d.match.level!==undefined||d.match.defense!==undefined||d.match.typeMask!==undefined||d.match.attributeMask!==undefined))throw Error('MOVE evidence lacks observed card parameters');
        if(d.scope&&d.match.owner!==undefined)throw Error('MOVE evidence cannot prove original ownership');
        if(d.scope&&d.match.controller===1&&[1,2,64].includes(d.match.zone)&&(!d.match.any||d.match.excludeCodes?.length||d.match.faceUp!==undefined||d.match.sequence!==undefined))throw Error('Private opponent move counts must remain anonymous');
      }
      for(const n of s.selections){
        const opponent=n.underOpponentEffect;
        if(opponent!==undefined&&(s.action.kind!=='activate'||!['effect-confirmation','cards'].includes(n.kind)||
          !positive(opponent.code)||!Number.isSafeInteger(opponent.description)||opponent.description<0||opponent.description>0xffffffff))
          throw Error('Invalid opposing-link selector context');
        if('prefer' in n&&n.prefer!==undefined&&(n.kind!=='cards'||n.prefer!=='absent-from-revealed-opponent-hand'||n.role!=='target'||n.groups.some(g=>g.length!==1||!g[0].any||g[0].controller!==1||g[0].zone!==1)))throw Error('Public-Hand preference requires one anonymous opposing Deck offer');
        if(n.kind==='cards'&&n.allowGraveExpansion&&(s.action.kind!=='activate'||n.role!=='target'||
          n.groups.some(group=>group.length!==1||group[0].zone!==16)))throw Error('Field-list expansion requires an owned effect and a declared Graveyard target');
        if(n.kind==='order'){
          if(n.opcode!==25||!n.groups.length||n.groups.some(g=>!g.length||g.length>60||
            g.some(c=>(c.controller??0)!==0||c.any===true&&c.zone!==1)))throw Error('Invalid own-card order');
          n.groups.forEach(g=>g.forEach(match));
        }
        else if(n.kind==='cards'||n.kind==='materials'||n.kind==='sum-materials'||n.kind==='tribute'){if(n.opcode!==({cards:15,materials:26,'sum-materials':23,tribute:20}[n.kind])||n.kind==='sum-materials'&&n.mode!==0||!n.groups.length||n.groups.some(g=>!g.length))throw Error('Invalid selection');n.groups.forEach(g=>g.forEach(match));}
        else if(n.kind==='places'){
          if(![18,24].includes(n.opcode)||!n.groups.length||n.groups.some(g=>!g.length||g.some(p=>![0,1].includes(p.controller)||![4,8].includes(p.location)||!Number.isInteger(p.sequence)||p.sequence<0||p.sequence>6)))throw Error('Invalid placement');
        }
        else if(n.kind==='option'){
          if(n.opcode!==14||!n.descriptions.length||n.descriptions.some(d=>!Number.isSafeInteger(d)||d<0)||new Set(n.descriptions).size!==n.descriptions.length)throw Error('Invalid effect option');
        }
        else if(n.kind==='number'){
          if(n.opcode!==143||!Number.isSafeInteger(n.number)||n.number<0||n.number>0xffffffff)throw Error('Invalid announced number');
        }
        else if(n.kind==='counter-spend'){
          match(n.card);
          if(s.action.kind!=='activate'||n.opcode!==22||!positive(n.counterType)||n.counterType>0xffff||
            !positive(n.amount)||n.amount>0xffff||!n.card.code||n.card.any||n.card.controller===1||
            ![4,8].includes(n.card.zone))throw Error('Counter payment requires an exact own field card and native amount');
        }
        else if(n.kind==='card-name'){
          if(n.opcode!==142||!positive(n.code)||n.code>=0x40000000)throw Error('Invalid announced card name');
        }
        else if(n.kind==='effect-confirmation'){
          match(n.card);
          if(s.action.kind!=='activate'||n.opcode!==12||!n.card.code||n.card.controller===1||
            !Number.isSafeInteger(n.description)||n.description<0||n.description>0xffffffff||
            ![0,1].includes(n.value))throw Error('Invalid owned effect confirmation');
        }
        else if(n.kind!=='value'||![13,19,140,141].includes(n.opcode)||!Number.isSafeInteger(n.value)||
          (n.opcode===140||n.opcode===141)&&(n.value<1||n.value>(n.opcode===140?0x80000000:0x40)||(n.value&(n.value-1))!==0)||
          n.description!==undefined&&(n.opcode!==13||!Number.isSafeInteger(n.description)||n.description<0||n.description>0xffffffff))throw Error('Unsupported selector');
      }
    }
    const groups=new Map<string,number[]>();m.steps.forEach((s,i)=>{if(s.chainGroup)groups.set(s.chainGroup,[...groups.get(s.chainGroup)??[],i]);});
    for(const positions of groups.values()){
      if(positions.at(-1)!-positions[0]+1!==positions.length)throw Error('Chain groups must be contiguous');
      if(positions.some(i=>m.steps[i].expectedNegation==='effect')&&(positions.length!==2||m.steps[positions[0]].expectedNegation!=='effect'))
        throw Error('Expected effect negation must be the first of exactly two own chain links');
    }
  }
  for(const m of modules)for(const targets of Object.values(m.recovery??{}))for(const id of targets??[])if(!ids.has(id))throw Error(`Unknown recovery module: ${id}`);
}
