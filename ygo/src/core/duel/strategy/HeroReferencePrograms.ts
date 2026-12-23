import {HERO, type ReferenceProgram, a, s, trigger, search, stratos, normal, set, link, fusion, ejector, cosmo, mask, masked, furnace, stratosTail, ejectorLine, clayRecruit, instantBridge, commonMain, commonExtra, make} from './HeroReferenceContracts.ts';
import {HERO_EXPANDED_PROGRAMS,finalizeRequirements} from './HeroReferenceExpanded.ts';
import {HERO_EXTENDED_LINES} from './HeroReferenceExtendedLines.ts';
import {HERO_MIXED_LINES} from './HeroReferenceMixedLines.ts';
export * from './HeroReferenceContracts.ts';
export const HERO_REFERENCE_PROGRAMS:ReferenceProgram[]=[
  make('engage-cosmo',[960],['engage','mole'],[
    a('engage','hand',0,[s(['mole','hand'],['mist','deck']),s(['spirit','deck']),s(['poly','deck'])]),
    trigger('spirit','monster',1,search('neosfusion')),trigger('mist','grave',1,search('stratos')),
    a('spirit','monster',2,search('neos')),normal('stratos'),stratos('ejector'),
    fusion('poly','rage',[['stratos','monster'],['neos','monster']]),trigger('rage','monster',0,search('contact')),
    a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
    ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('crow'),
    ...masked('mist'),furnace(),mask('crow'),fusion('miracle','chaos',[['crow','grave'],['furnace','grave']]),
    fusion('neosfusion','brave',[['neos','deck'],['panther','deck']]),set('contact'),cosmo(),
  ],[...commonMain,'engage','mist','neosfusion'],['rage','sunrise','chaos','darklaw','brave','cosmo']),
  make('ejector-cosmo',[964],['ejector'],ejectorLine(),[...commonMain.filter(k=>k!=='spirit'),'vyon','mist']),
  make('stratos-cosmo',[980],['stratos'],[normal('stratos'),stratos('ejector'),...stratosTail()]),
  make('lives-cosmo',[961],['lives'],[a('lives','hand',0,search('stratos'),'main',4),stratos('ejector'),...ejectorLine()],
       [...commonMain.filter(k=>k!=='spirit'),'lives','vyon','mist']),
  make('instant-cosmo',[876],['instant'],[...instantBridge(),...stratosTail()],
       [...commonMain,'instant'],[...commonExtra,'clay']),
  make('sabatiel-cosmo',[883],['sabatiel'],[a('sabatiel','hand',0,search('instant')),...instantBridge(),...stratosTail()],
       [...commonMain,'instant','sabatiel'],[...commonExtra,'clay']),
  make('instant-hero-bridge',[711],['instant'],instantBridge(),['instant','stratos','ejector'],['clay'],'entry_bridge'),
  make('vyon-clay',[880],['vyon'],[
    normal('vyon'),trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('ejector')),
    a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),...ejector(),
    a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('malicious'),
    link('devicer','stratos','vyon'),trigger('devicer','monster',0,[s(['shining','extra']),s(['neos','deck'])]),
    fusion('poly','sunrise',[['malicious','hand'],['neos','hand']]),trigger('sunrise','monster',0,search('miracle')),
    fusion('miracle','rage',[['stratos','grave'],['neos','grave']]),trigger('rage','monster',0,search('contact')),
    a('rage','monster',1,[s(['clay','extra'])],'main',4),clayRecruit(),stratos('crow'),
    link('driver','stratos','devicer'),...masked('devicer'),trigger('driver','monster',0,[s(['miracle','grave'])]),
    a('malicious','grave'),link('cross','malicious','crow'),trigger('cross','monster',0,[s(['malicious','grave'])]),
    a('cross','monster',1,[s(['malicious','monster']),s(['fountain','deck'])]),
    a('furnace','hand',0,[s(['poly','deck']),s(['fountain','hand'])]),
    trigger('fountain','grave',1,[s(['mask','deck'])]),a('malicious','grave'),
    fusion('poly','dpe',[['malicious','monster'],['sunrise','monster']]),
    fusion('miracle','chaos',[['crow','grave'],['fountain','grave']],'spell'),set('contact'),
    a('mask','spell',0,[s(['cross','monster']),s(['darklaw','extra'])],'opponent'),
  ],['vyon','mist','ejector','dolphin','shuffle','stratos','malicious','poly','neos','crow','furnace','fountain','mask','contact','miracle'],
    ['devicer','shining','sunrise','rage','clay','driver','cross','dpe','chaos','darklaw']),
];
// Exact simultaneous copy requirements cannot be inferred by unioning source references.
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='engage-cosmo')!.minimumMain[HERO.neos]=2;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='engage-cosmo')!.minimumMain[HERO.stratos]=2;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='lives-cosmo')!.minimumMain[HERO.stratos]=2;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='vyon-clay')!.minimumMain[HERO.stratos]=2;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='vyon-clay')!.minimumMain[HERO.malicious]=3;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='vyon-clay')!.minimumMain[HERO.poly]=2;
HERO_REFERENCE_PROGRAMS.find(p=>p.id==='vyon-clay')!.goal='dpe+chaos+darklaw+favorite_contact_shining_materials';
for(const program of [...HERO_EXPANDED_PROGRAMS,...HERO_EXTENDED_LINES,...HERO_MIXED_LINES])finalizeRequirements(program);
HERO_REFERENCE_PROGRAMS.push(...HERO_EXPANDED_PROGRAMS,...HERO_EXTENDED_LINES,...HERO_MIXED_LINES);
for(const program of HERO_REFERENCE_PROGRAMS)program.steps.forEach((step,index)=>{
  step.id=`${program.id}/${index}/${step.id}`;
  step.sourceSteps=program.sourceIds.map(id=>`https://ygomd.com/combos/${id}`);
});
