/** Reviewed bindings for the remaining source references; no text-to-action guessing. */
import {HERO as H, HERO_FACTS, type Key, type Zone, type ReferenceStep, type ReferenceNode, type ReferenceProgram,
  a,s,trigger,search,stratos,normal,set,link,fusion,ejector,masked,make} from './HeroReferenceContracts.ts';

import { heroCardPredicates } from './HeroCardPredicates.ts';
import type { ReferenceView, ReferenceCard } from './HeroReferencePlanner.ts';
import {heroTerminal} from './HeroReferenceSelectors.ts';

export const discard=(avoid:Key[]=[],prefer:Key[]=[]):ReferenceNode=>({op:'reference_discard',avoid:avoid.map(k=>H[k]),prefer:prefer.map(k=>H[k]),count:1});
export const option=(description:number):ReferenceNode=>({op:'reference_option',description});
export const fountain=(target:Key,place?:number)=>a('fountain','hand',0,[s([target,'hand'])],'main',place);
export const reset=(spell:Key)=>trigger('driver','monster',0,[s([spell,'grave'])]);
export const reveal=(target:Key,...cards:Key[])=>trigger('devicer','monster',0,[s([target,'extra']),s(...cards.map(k=>[k,'deck'] as [Key,Zone]))]);
export const cross=(revive:Key,target:Key)=>[
  trigger('cross','monster',0,[s([revive,'grave'])]),a('cross','monster',1,[s([revive,'monster']),s([target,'deck'])]),
];
export const denier=(place?:number)=>[
  a('denier','grave',1,[],'main',place),trigger('denier','monster',0,[{op:'reference_denier'}]),
];
export const maskFrom=(target:Key,zone:Zone='hand',window:ReferenceStep['window']='main')=>a('mask',zone,0,[s([target,'monster']),s(['darklaw','extra'])],window);
export const recycle=(hero:Key='mist')=>a('shuffle','grave',0,[s([hero,'grave'],['dolphin','grave'])]);
export const aquaRip=()=>a('aqua','monster',1,[discard(['contact','mask','poly','miracle','crow','fountain','furnace','neos','malicious','stratos','vyon'])]);
export const dolphinRip=()=>a('dolphin','monster',0,[discard(['contact','mask','poly','miracle','crow','fountain','furnace','malicious','stratos','vyon','neos','betrayal','elis','stella']),{op:'reference_dolphin'}]);
export const vision=(cost:Key|null,dump:Key='malicious')=>[
  a('faris','hand',0,[cost?s([cost,'hand']):discard([],['malicious','denier','gold'])]),
  trigger('faris','monster',1,search('increase')),a('increase','spell',1,[s(['faris','monster'])]),
  trigger('increase','monster',2,search('vyon')),
  trigger('vyon','monster',0,cost?search(dump):[{op:'reference_hero_dump'}]),
  a('vyon','monster',1,[s(['faris','grave']),s(['poly','deck'])]),
];
export const rageSun=(materials:[Key,Zone][],spell:Key='poly',zone:Zone='hand')=>[
  fusion(spell,'rage',materials,zone),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
];
export const verte=()=>a('verte','monster',1,[s(['fd','deck']),s(['dpe','extra']),{
  ...s(['malicious','deck'],['denier','deck']),op:'reference_materials',materialZones:['deck','hand'],
}]);
export const xyz=(target:Key,...materials:Key[]):ReferenceStep=>({...a(target,'extra',0,[s(...materials.map(k=>[k,'monster'] as [Key,Zone]))]),
  action:{op:'special_summon',card:H[target],from:'extra',effect:0},place:4});
export const dugares=(materials:Key[],target:Key):ReferenceStep=>({...a('dugares','monster',0,[
  s(...materials.map(k=>[k,'overlay'] as [Key,Zone])),option(H.dugares*16+1),s([target,'grave']),
]),costToGrave:materials.map(key=>({card:H[key],zone:'overlay'}))});
export const dpeReturn=():ReferenceStep=>({...a('dpe','grave',0,[s(['dpe','grave'])],'opponent'),allowZero:true,implicit:'dpe_standby',phase:2});
export const finish=(steps:ReferenceStep[],field:Key[],spells:Key[]=['contact'])=>({steps,validation:{field:field.map(k=>H[k]),spells:spells.map(k=>H[k])}});
export function program(id:string,sourceIds:number[],opening:Key[],steps:ReferenceStep[],main:Key[],extra:Key[],field:Key[],spells:Key[]=['contact']):ReferenceProgram{
  const p=make(id,sourceIds,opening,steps,main,extra);p.goal=field.join('+')+(spells.length?'+resources':'');
  p.validation={field:field.map(k=>H[k]),spells:spells.map(k=>H[k])};return p;
}
export const stdMain:Key[]=['ejector','dolphin','shuffle','stratos','vyon','malicious','mist','poly','neos','contact','miracle','crow','furnace','mask'];
export const stdExtra:Key[]=['cross','devicer','shining','rage','sunrise','driver','dpe','chaos','darklaw'];
const standardEjector=()=>[
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('vyon'),
  normal('vyon'),trigger('vyon','monster',0,search('malicious')),a('malicious','grave'),
  link('cross','stratos','malicious'),...cross('malicious','mist'),
  a('vyon','monster',1,[s(['stratos','grave']),s(['poly','deck'])]),link('devicer','cross','vyon'),reveal('shining','neos'),
  fusion('poly','rage',[['neos','hand'],['mist','hand']]),trigger('rage','monster',0,search('contact')),
  trigger('mist','grave',1,search('crow')),a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  a('crow','hand',0,[s(['vyon','grave'])],'main',3),trigger('crow','monster',1,search('furnace')),
  a('furnace','hand',0,[s(['mask','deck']),discard(['furnace','contact','miracle','mask'])]),
  link('driver','devicer','sunrise'),a('malicious','grave',0,[],'main',1),reset('poly'),
  fusion('poly','dpe',[['malicious','monster'],['furnace','hand']],'spell'),trigger('furnace','grave',1),
  maskFrom('crow'),fusion('miracle','chaos',[['crow','grave'],['furnace','monster']]),set('contact'),
];
const fdLine=(revive:Key)=>[
  fusion('fd','dpe',[['malicious','deck'],['denier','deck']]),a('malicious','grave'),...denier(),
  link('cross','malicious','denier'),...cross(revive,'vyon'),normal('vyon'),
  trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('crow')),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),link('devicer','cross','vyon'),reveal('shining','neos'),
  ...masked(revive==='malicious'?'cross':'vyon'),a('furnace','hand',0,[s(['mask','deck']),s(['neos','hand'])]),
  fusion('poly','chaos',[['crow','monster'],['furnace','hand']]),maskFrom('devicer'),
];
const visionBasic=()=>[
  ...vision(null),link('cross','increase','vyon'),...cross('malicious','stratos'),normal('stratos'),stratos('mist'),
  link('devicer','stratos','cross'),reveal('shining','neos'),a('malicious','grave'),link('driver','malicious','devicer'),
  fusion('poly','rage',[['mist','hand'],['neos','hand']],'hand',1),reset('poly'),
  trigger('mist','grave',1,search('crow')),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  a('malicious','grave'),fusion('poly','dpe',[['malicious','monster'],['sunrise','monster']],'spell'),
  ...masked('vyon'),a('furnace','hand',0,[s(['mask','deck']),s(['furnace','hand'])]),
  maskFrom('crow'),fusion('miracle','chaos',[['crow','grave'],['furnace','grave']]),set('contact'),
];
const visionPlasma=(cost:'malicious'|'denier')=>[
  ...vision(cost,cost==='malicious'?'denier':'malicious'),link('cross','increase','vyon'),...cross('malicious','mist'),
  a('malicious','grave'),link('devicer','cross','malicious'),reveal('shining','neos'),
  fusion('poly','rage',[['mist','hand'],['neos','hand']]),trigger('rage','monster',0,search('contact')),
  trigger('mist','grave',1,search('ejector')),a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('crow'),
  link('driver','devicer','stratos'),fusion('miracle','thunder',[['neos','grave'],['rage','grave']],'hand',1),reset('miracle'),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('stratos'),...masked('vyon'),
  normal('stratos'),stratos('plasma'),a('malicious','grave'),
  {...a('plasma','hand',0,[s(['stratos','monster'],['stratos','monster'],['malicious','monster'])]),action:{op:'special_summon',card:H.plasma,from:'hand' as Zone,effect:0}},
  ...denier(),a('furnace','hand',0,[s(['mask','deck']),s(['furnace','hand'])]),maskFrom('denier'),
  fusion('miracle','chaos',[['crow','monster'],['furnace','grave']],'spell'),set('contact'),
];
export const vyonEntry=(target:Key)=>[normal('vyon'),trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search(target)),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])])];
export const livesEntry=()=>[a('lives','hand',0,search('stratos'),'main',4),stratos('vyon')];
const vyonVerte=()=>[
  ...vyonEntry('ejector'),...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('neos'),
  ...rageSun([['stratos','monster'],['neos','hand']]),link('driver','sunrise','vyon'),
  fusion('miracle','thunder',[['rage','grave'],['neos','grave']],'hand',1),reset('poly'),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('crow'),
  a('crow','hand',0,[s(['vyon','grave'])],'main',1),trigger('crow','monster',1,search('fountain')),
  fusion('poly','chaos',[['crow','monster'],['fountain','hand']],'spell'),trigger('fountain','grave',1,[s(['mask','deck'])]),
  link('verte','stratos','driver'),verte(),recycle('thunder'),set('contact'),maskFrom('dpe','spell','opponent'),
];
// Vyon's line searches Fountain, not Furnace, before the ordinary Polymerization.
const rankRoot=(entry:'stratos'|'ejector'|'lives')=>entry==='stratos'?[
  normal('stratos'),stratos('ejector'),...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('fountain'),
  xyz('dugares','stratos','stratos'),dugares(['stratos','stratos'],'stratos'),stratos('vyon'),fountain('vyon'),
  trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('neos')),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),
]:[
  ...(entry==='lives'?livesEntry():[]),...(entry==='lives'?vyonEntry('ejector'):[]),...ejector(),
  a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos(entry==='lives'?'crow':'vyon'),
  ...(entry==='ejector'?vyonEntry('neos'):[]),xyz('dugares','stratos','vyon'),dugares(['stratos','vyon'],'stratos'),stratos(entry==='lives'?'neos':'stratos'),
];
const rankTail=(entry:'stratos'|'ejector'|'lives')=>[
  ...rageSun([['stratos','monster'],['neos','hand']]),
  ...(entry==='ejector'?[]:[link('driver','sunrise',entry==='lives'?'stratos':'vyon')]),
  fusion('miracle','thunder',[['rage','grave'],['neos','grave']],'hand',entry==='ejector'?undefined:1),
  ...(entry==='ejector'?[]:[reset('poly')]),a('thunder','monster',1,[s(['stratos','grave'])]),stratos(entry==='ejector'?'fountain':entry==='lives'?'blaze':'crow'),
  ...(entry==='ejector'?[link('driver','sunrise','stratos'),fountain('stratos',1),reset('poly'),stratos('crow')]:[]),
  a('crow','hand',0,[s(['vyon','grave'])],'main',3),trigger('crow','monster',1,search(entry==='lives'?'fountain':'furnace')),
  ...(entry==='ejector'||entry==='stratos'?[]:[link('verte','dugares','stratos'),fountain('blaze'),trigger('blaze','monster',0,search('poly'))]),
  fusion('poly','chaos',[['fountain','hand'],[entry==='lives'?'crow':'furnace','hand']],'spell'),
  trigger('fountain','grave',1,[s(['mask','deck'])]),
  ...(entry==='lives'?[]:[link('verte','stratos','dugares')]),verte(),recycle('thunder'),set('contact'),
  ...(entry==='lives'?[]:[maskFrom('crow','spell','opponent')]),
];

export const HERO_EXPANDED_PROGRAMS:ReferenceProgram[]=[
  program('destiny-reference-974',[974],['fd'],fdLine('malicious'),['fd','malicious','denier','vyon','mist','crow','furnace','mask','poly','neos'],
    ['dpe','cross','devicer','shining','chaos','darklaw'],['dpe','chaos','darklaw'],[]),
  program('destiny-reference-1158',[1158],['fd'],fdLine('denier'),['fd','malicious','denier','vyon','mist','crow','furnace','mask','poly','neos'],
    ['dpe','cross','devicer','shining','chaos','darklaw'],['dpe','chaos','darklaw'],[]),
  program('vision-reference-568',[568],['faris'],visionBasic(),[...stdMain,'faris','increase','denier'],stdExtra,['dpe','chaos','darklaw']),
  ...(['malicious','denier'] as const).map(cost=>program('vision-plasma-'+cost,[567],['faris',cost],visionPlasma(cost),
    [...stdMain,'faris','increase','denier','plasma'],[...stdExtra.filter(k=>k!=='dpe'),'thunder'],['plasma','chaos','darklaw'])),
  program('ejector-reference-716',[716],['ejector'],standardEjector(),stdMain,stdExtra,['dpe','chaos','darklaw']),
  program('vyon-verte-reference-971',[971],['vyon'],vyonVerte(),[...stdMain,'fountain','fd','denier'],[...stdExtra,'thunder','verte'],['chaos','darklaw']),
  ...(['stratos','ejector','lives'] as const).map(entry=>program('rank-verte-'+entry,[{stratos:965,ejector:967,lives:1103}[entry]],
    [entry==='lives'?'lives':entry], [...rankRoot(entry),...rankTail(entry)],
    [...stdMain,'fountain','fd','denier',...(entry==='lives'?['lives','blaze'] as Key[]:[])],
    [...stdExtra,'thunder','dugares','verte'],['dpe','chaos','darklaw'])),
  program('lives-droll-reference-969',[969],['lives'],[
    ...livesEntry(),normal('vyon'),trigger('vyon','monster',0,search('fountain')),
    trigger('fountain','grave',1,[s(['mask','deck'])]),link('verte','stratos','vyon'),verte(),maskFrom('dpe','spell','opponent'),
  ],['lives','stratos','vyon','fountain','mask','fd','malicious','denier'],['verte','dpe','darklaw'],['darklaw'],[]),
];
for(const p of HERO_EXPANDED_PROGRAMS){
  if(p.id.startsWith('vision-'))p.minimumMain[H.malicious]=3;
  if(p.id==='vision-reference-568'){p.starting.heroCost=true;p.validation!.opening=[H.faris,H.gold];}
  if(p.id.startsWith('rank-'))p.minimumMain[H.stratos]=2;
  if(p.id==='rank-verte-lives')p.minimumMain[H.poly]=2;
  if(p.id==='rank-verte-lives')p.validation={field:[H.dpe,H.chaos],spells:[H.contact,H.mask]};
  if(p.id==='destiny-reference-974'||p.id==='destiny-reference-1158')p.minimumMain[H.malicious]=2;
  if(p.id==='ejector-reference-716')p.minimumMain[H.malicious]=3;
  if(p.id==='lives-droll-reference-969')p.validation!.interruption='droll';
}

/** Derive each branch's actual dependencies; keep reviewed simultaneous/copy counts. */
export function finalizeRequirements(program:ReferenceProgram){
  const main:Record<string,number>={},extra:Record<string,number>={};
  const use=(code:number,n=1)=>{
    const fact=HERO_FACTS[code];
    if(!fact)throw Error('Missing reviewed card data: '+code);
    if(fact.type&0x4000)return; // Generated Tokens are field prerequisites, never YDK entries.
    const target=fact.type&(0x40|0x2000|0x800000|0x4000000)?extra:main;
    target[code]=Math.max(target[code]??0,n);
  };
  for(const code of program.starting.all)use(code);
  for(const step of program.steps){
    use(step.action.card);
    for(const node of step.nodes)for(const group of node.groups??[]){
      const count:Record<number,number>={};for(const selector of group.cards)count[selector.card]=(count[selector.card]??0)+1;
      for(const [code,n] of Object.entries(count))use(+code,n);
    }
  }
  for(const [code,n] of Object.entries(program.minimumMain))if(main[code])main[code]=Math.max(main[code],n);
  for(const [code,n] of Object.entries(program.minimumExtra))if(extra[code])extra[code]=Math.max(extra[code],n);
  program.minimumMain=main;program.minimumExtra=extra;
}

const { isHero, isDestiny, isHighHero } = heroCardPredicates<ReferenceCard>(HERO_FACTS);

/** Replan from actual resources after the last chain has settled. */
export function heroShortLines(view:ReferenceView):ReferenceStep[] {
  const own=view.cards;
  const has=(id:number,zone:number)=>own.some(c=>c.code===id&&c.location===zone);
  const select=(cards:ReferenceCard[]):ReferenceNode=>({op:'select',groups:[{cards:cards.map(c=>({
    card:c.code,zone:(c.location===4?'monster':c.location===2?'hand':c.location===1?'deck':'grave') as Zone,sequence:c.location===4?c.sequence:undefined,
  }))}]});
  const steps:ReferenceStep[]=[];
  if(!has(H.darklaw,4)&&has(H.darklaw,64)){
    const target=own.filter(c=>c.location===4&&((c.position??1)&5)&&isHero(c)&&
      ((c.attribute??HERO_FACTS[c.code]?.attribute??0)&32)&&!heroTerminal.has(c.code))
      .sort((a,b)=>Number(a.code!==H.mist)-Number(b.code!==H.mist)||(a.attack??0)-(b.attack??0))[0];
    if(target)for(const zone of ['hand','spell'] as const)
      steps.push(a('mask',zone,0,[select([target]),s(['darklaw','extra'])]));
    if(view.turnPlayer===0&&target&&has(H.mask,1)&&has(H.furnace,2)&&own.filter(c=>c.location===2).length>=2)
      steps.push(a('furnace','hand',0,[s(['mask','deck']),discard(['contact','neos','miracle','furnace'],['malicious','denier'])]));
  }
  if(view.turnPlayer!==0)return steps;
  if(!has(H.dpe,4)&&has(H.dpe,64)){
    for(const [spell,zone] of [['fd','hand'],['fd','spell'],['poly','hand'],['poly','spell']] as const){
      if(!has(H[spell],zone==='hand'?2:8))continue;
      const allowed=spell==='fd'?[1,2]:[2,4];
      const pool=own.filter(c=>allowed.includes(c.location)&&!heroTerminal.has(c.code))
        .sort((a,b)=>a.location-b.location);
      const cost=pool.flatMap(high=>isHighHero(high)?pool.filter(other=>other!==high&&isDestiny(other)).map(other=>[high,other]):[])[0];
      if(cost)steps.push(a(spell,zone,0,[s(['dpe','extra']),{...select(cost),op:'reference_materials',
        materialZones:spell==='fd'?['deck','hand']:['hand','monster']}]));
    }
  }
  if(!has(H.darklaw,4)&&has(H.darklaw,64)){
    if(has(H.mask,1))steps.push(trigger('mist','monster',0,search('mask')));
    if(!view.normalUsed&&has(H.mist,2)&&has(H.mask,2))steps.push(normal('mist'));
  }
  if(!view.normalUsed&&has(H.vyon,2)&&has(H.malicious,1)&&has(H.malicious,16)===false&&has(H.fd,2)===false)
    steps.push(normal('vyon'));
  if(has(H.malicious,1)){
    steps.push(trigger('vyon','monster',0,search('malicious')));
    if(own.filter(c=>c.code===H.malicious&&c.location===1).length>0)steps.push(a('malicious','grave'));
  }
  return steps;
}
