import {HERO as H,type Key,type ReferenceStep,type ReferenceProgram,a,s,trigger,search,stratos,normal,set,link,fusion,ejector,masked} from './HeroReferenceContracts.ts';
import {program,stdMain,stdExtra,vision,reveal,cross,denier,maskFrom,recycle,discard,dolphinRip,aquaRip,reset,fountain,rageSun,dpeReturn,livesEntry,vyonEntry} from './HeroReferenceExpanded.ts';

const extra=(...keys:Key[])=>[...stdExtra,...keys];
const main=(...keys:Key[])=>[...stdMain,...keys];
const crow=(cost:Key,target:Key='furnace',place=1)=>[a('crow','hand',0,[s([cost,'grave'])],'main',place),trigger('crow','monster',1,search(target))];
const polySearch=(pitch:Key|undefined,target:Key='mask')=>a('furnace','hand',0,[s([target,'deck']),pitch?s([pitch,'hand']):discard(['contact','miracle','furnace','fountain','mask','poly','crow','neos','malicious'])]);
const chaos=(spellZone:'hand'|'spell'='hand',first:Key='crow',second:Key='furnace')=>fusion('miracle','chaos',[[first,'grave'],[second,'grave']],spellZone);
const tributePlasma=(...keys:Key[]):ReferenceStep=>({...a('plasma','hand',0,[s(...keys.map(key=>[key,'monster'] as [Key,'monster']))]),action:{op:'special_summon',card:H.plasma,from:'hand',effect:0}});
const clay=(target:Key)=>trigger('clay','monster',0,[s([target,'deck']),{op:'confirm',yes:false}]);

function source719(){return [
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('faris'),
  a('ecall','hand',0,search('mist')),
  a('faris','hand',0,[s(['mist','hand'])]),trigger('faris','monster',1,search('increase')),trigger('mist','grave',1,search('crow')),
  a('increase','spell',1,[s(['faris','monster'])]),trigger('increase','monster',2,search('vyon')),
  trigger('vyon','monster',0,search('malicious')),a('vyon','monster',1,[s(['faris','grave']),s(['poly','deck'])]),
  link('devicer','increase','vyon'),reveal('shining','neos'),...rageSun([['stratos','monster'],['neos','hand']]),
  ...crow('vyon','furnace',3),a('malicious','grave'),link('cross','malicious','crow'),...cross('malicious','denier'),
  link('driver','cross','devicer'),polySearch('denier'),a('denier','grave',1,[],'main',1),reset('poly'),trigger('denier','monster',0,[{op:'reference_denier'}]),
  fusion('poly','dpe',[['denier','monster'],['furnace','hand']],'spell'),trigger('furnace','grave',1),
  a('malicious','grave'),maskFrom('malicious'),chaos(),set('contact'),
];}

function source81(){return [
  normal('stratos'),stratos('ejector'),...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('faris'),
  link('devicer','stratos','stratos'),reveal('shining','neos'),...vision('neos'),
  link('cross','vyon','increase'),...cross('malicious','crow'),link('driver','cross','devicer'),...crow('devicer','furnace',3),
  polySearch(undefined),fusion('poly','sunrise',[['crow','monster'],['furnace','hand']]),trigger('sunrise','monster',0,search('miracle')),
  fusion('miracle','rage',[['stratos','grave'],['neos','grave']],'hand',1),reset('miracle'),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['aqua','extra'])]),a('malicious','grave'),chaos('spell'),maskFrom('malicious'),
  set('contact'),aquaRip(),{...a('chaos','monster',0,[s(['aqua','monster'])],'end'),chainCard:H.aqua},
];}

function source297(){return [
  ...vision('malicious','mist').slice(0,-1),trigger('mist','grave',1,search('ejector')),a('vyon','monster',1,[s(['faris','grave']),s(['poly','deck'])]),...ejector(),
  a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('crow'),recycle(),
  link('devicer','increase','vyon'),reveal('aqua','dolphin','neos'),...rageSun([['stratos','monster'],['neos','hand']]),
  normal('dolphin'),dolphinRip(),link('cross','dolphin','sunrise'),...cross('malicious','furnace'),
  link('driver','devicer','cross'),...crow('devicer','fountain'),reset('poly'),polySearch('fountain','poly'),
  trigger('fountain','grave',1,[s(['mask','deck'])]),a('malicious','grave'),
  fusion('poly','dpe',[['malicious','hand'],['furnace','hand']]),trigger('furnace','grave',1),
  // The original lists two alternative Chaos fusions as consecutive actions; choose the ordinary Polymerization branch.
  fusion('poly','chaos',[['crow','monster'],['furnace','monster']],'spell'),a('malicious','grave'),set('contact'),
  maskFrom('malicious','spell','opponent'),
];}

function source762(){return [
  ...livesEntry(),...vyonEntry('malicious'),link('devicer','stratos','vyon'),reveal('shining','neos'),
  fusion('poly','sunrise',[['malicious','hand'],['neos','hand']]),trigger('sunrise','monster',0,search('miracle')),
  fusion('miracle','rage',[['stratos','grave'],['neos','grave']]),trigger('rage','monster',0,search('contact')),
  link('cross','sunrise','rage'),...cross('malicious','plasma'),a('malicious','grave'),
  tributePlasma('malicious','cross','devicer'),set('contact'),
];}

function source882(){return [
  normal('stratos'),stratos('ejector'),...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['blaze','deck'])]),
  trigger('blaze','monster',0,search('poly')),link('devicer','stratos','blaze'),reveal('shining','neos'),
  fusion('poly','sunrise',[['devicer','monster'],['neos','hand']]),trigger('sunrise','monster',0,search('miracle')),
  fusion('miracle','rage',[['blaze','grave'],['neos','grave']]),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['clay','extra'])],'main',4),clay('stratos'),stratos('crow'),link('driver','stratos','sunrise'),
  ...crow('devicer'),reset('miracle'),polySearch('furnace'),maskFrom('crow'),chaos('spell'),set('contact'),
];}

function source877(){return [
  fusion('poly','clay',[['neos','hand'],['dolphin','hand']],'hand',4),clay('ejector'),trigger('ejector','monster',1,search('shuffle')),
  a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('vyon'),normal('vyon'),
  trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('crow')),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),recycle('neos'),link('devicer','clay','vyon'),reveal('shining','neos'),
  ...rageSun([['stratos','monster'],['neos','hand']]),fusion('miracle','thunder',[['rage','grave'],['neos','grave']]),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('malicious'),link('driver','stratos','devicer'),
  ...crow('devicer','fountain'),reset('poly'),fountain('malicious'),link('cross','malicious','crow'),...cross('malicious','furnace'),
  polySearch(undefined),maskFrom('cross'),fusion('poly','chaos',[['fountain','hand'],['furnace','hand']],'spell'),
  trigger('fountain','grave',1,[s(['mask','grave'])]),a('malicious','grave'),set('contact'),maskFrom('malicious','spell','opponent'),
];}

function source984(){return [
  ...livesEntry(),...vyonEntry('ejector'),...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('crow'),
  link('devicer','stratos','vyon'),reveal('shining','neos'),...rageSun([['stratos','monster'],['neos','hand']]),
  ...crow('vyon','furnace',3),link('driver','crow','devicer'),fusion('miracle','thunder',[['rage','grave'],['neos','grave']],'hand',1),reset('miracle'),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('malicious'),polySearch('malicious','poly'),a('malicious','grave'),
  fusion('poly','dpe',[['malicious','monster'],['furnace','hand']]),a('malicious','grave'),
  link('cross','stratos','malicious'),...cross('malicious','fountain'),chaos('spell'),fountain('fountain'),set('contact'),
  a('dpe','monster',0,[s(['dpe','monster']),s(['fountain','monster'])],'end'),
  trigger('dpe','grave',1),trigger('fountain','grave',1,[s(['mask','deck'])]),maskFrom('cross','spell','opponent'),dpeReturn(),
];}

function wakeFinish(plasma:boolean){return [
  fusion('miracle','wake',[['neos','grave'],['rage','grave']]),a('dpe','monster',0,[s(['dpe','monster']),s(['wake','monster'])]),
  trigger('dpe','grave',1),trigger('wake','grave',1,[s(['mist','deck'])]),{...trigger('mist','monster',0,search('mask')),optional:true},
  ...(plasma?[a('malicious','grave'),...denier(),tributePlasma('malicious','denier','driver')]:[]),
  maskFrom('mist'),set('contact'),dpeReturn(),
];}
function source761(){return [
  normal('stratos'),stratos('faris'),...vision(null),link('cross','increase','vyon'),...cross('malicious','liquid'),a('malicious','grave'),
  link('devicer','stratos','cross'),reveal('shining','neos'),link('driver','devicer','malicious'),
  fusion('poly','rage',[['neos','hand'],['liquid','hand']],'hand',1),reset('poly'),trigger('liquid','grave',1,[discard(['contact','mask','poly','malicious'])]),
  trigger('rage','monster',0,search('contact')),a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  a('malicious','grave'),fusion('poly','dpe',[['sunrise','monster'],['malicious','monster']],'spell'),...wakeFinish(false),
];}
function source806(held:'malicious'|'faris'){return [
  a('lives','hand',0,search('stratos'),'main',4),stratos(held==='malicious'?'faris':'malicious'),...vision('malicious','denier'),
  link('cross','increase','vyon'),...cross('malicious','liquid'),link('devicer','stratos','cross'),reveal('shining','neos'),
  normal('liquid'),trigger('liquid','monster',0,[s(['stratos','grave'])]),stratos('plasma'),
  fusion('poly','rage',[['neos','hand'],['liquid','monster']]),
  trigger('rage','monster',0,search('contact')),link('driver','devicer','stratos'),a('rage','monster',1,[s(['sunrise','extra'])],'main',1),
  reset('poly'),trigger('sunrise','monster',0,search('miracle')),a('malicious','grave'),
  fusion('poly','dpe',[['malicious','monster'],['sunrise','monster']],'spell'),...wakeFinish(true),
];}

export const HERO_EXTENDED_LINES:ReferenceProgram[]=[
  program('stratos-vision-aqua-81',[81],['stratos'],source81(),main('faris','increase'),extra('aqua'),['aqua','chaos','darklaw']),
  program('vision-dolphin-297',[297],['faris','malicious'],source297(),main('faris','increase','fountain'),extra('aqua'),['dpe','chaos','darklaw']),
  program('ejector-ecall-719',[719],['ejector','ecall'],source719(),main('faris','increase','ecall','denier'),stdExtra,['dpe','chaos','darklaw']),
  program('lives-plasma-762',[762],['lives'],source762(),main('lives','plasma'),extra(),['plasma']),
  program('stratos-clay-882',[882],['stratos'],source882(),main('blaze'),extra('clay'),['chaos','darklaw']),
  program('poly-clay-877',[877],['poly','neos','dolphin'],source877(),main('fountain'),extra('clay','thunder'),['chaos','darklaw','darklaw']),
  program('lives-full-984',[984],['lives'],source984(),main('lives','fountain'),extra('thunder'),['dpe','chaos','darklaw']),
  program('stratos-liquid-wake-761',[761],['stratos'],source761(),main('faris','increase','liquid','denier'),extra('wake'),['dpe','darklaw']),
  ...(['malicious','faris'] as const).map(held=>program('lives-vision-wake-'+held,[806],['lives',held],source806(held),
    main('lives','faris','increase','liquid','denier','plasma'),extra('wake'),['dpe','darklaw','plasma'])),
];
for(const p of HERO_EXTENDED_LINES){
  if([81,877,882,984].some(id=>p.sourceIds.includes(id)))p.minimumMain[H.stratos]=2;
  if(p.sourceIds.includes(81))p.minimumMain[H.malicious]=2;
  if(p.sourceIds.includes(297)||p.sourceIds.includes(761)||p.sourceIds.includes(984)||p.sourceIds.includes(806))p.minimumMain[H.malicious]=3;
  if(p.sourceIds.includes(719)||p.sourceIds.includes(762))p.minimumMain[H.malicious]=2;
  if(p.sourceIds.includes(877))p.minimumMain[H.malicious]=3;
  if(p.sourceIds.includes(297)||p.sourceIds.includes(877)||p.sourceIds.includes(984))p.minimumMain[H.poly]=2;
  if(p.sourceIds.includes(877)){p.minimumMain[H.neos]=2;p.minimumExtra[H.darklaw]=2;}
  if(p.sourceIds.includes(761)){p.starting.heroCost=true;p.validation!.opening=[H.stratos,H.gold];}
  if(p.sourceIds.includes(297))p.validation!.handRip=1;
  if(p.sourceIds.includes(81))p.validation!.handRip=1;
  if(p.sourceIds.includes(761)||p.sourceIds.includes(297))for(const step of p.steps)if(step.action.card===H.malicious&&step.action.from==='grave')step.optional=true;
}
