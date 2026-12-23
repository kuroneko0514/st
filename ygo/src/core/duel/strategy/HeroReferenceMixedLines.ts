/** Conditional recovery and reviewed non-HERO bridges. Each effect is an explicit native contract. */
import {HERO as H,HERO_FACTS,type Key,type ReferenceStep,type ReferenceProgram,a,s,trigger,search,stratos,normal,set,link,fusion,ejector} from './HeroReferenceContracts.ts';
import {program,discard,reveal,maskFrom,recycle,dolphinRip,aquaRip,reset,fountain,livesEntry,vyonEntry,xyz,dugares,option} from './HeroReferenceExpanded.ts';
import type {ReferenceView,ReferenceCard} from './HeroReferencePlanner.ts';
import {heroTerminal} from './HeroReferenceSelectors.ts';
import {hasLinkSummonZone} from './SharedLinkMaterials.ts';


const clay=()=>trigger('clay','monster',0,[s(['stratos','deck']),{op:'confirm',yes:false}]);
const nibPrefix=()=>[
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('malicious'),
  a('furnace','hand',0,[s(['poly','deck']),s(['malicious','hand'])]),a('malicious','grave'),
  link('cross','stratos','malicious'),trigger('cross','monster',0,[s(['malicious','grave'])]),
];
const nibEarly=()=>[
  ...nibPrefix(),a('malicious','grave'),fusion('poly','sunrise',[['furnace','hand'],['malicious','monster']]),
  trigger('sunrise','monster',0,search('miracle')),trigger('furnace','grave',1),recycle('stratos'),
  link('devicer','sunrise','furnace'),reveal('aqua','neos','dolphin'),normal('dolphin'),
  a('dolphin','monster',0,[s(['neos','hand']),{op:'reference_dolphin'}]),
  fusion('miracle','clay',[['dolphin','monster'],['sunrise','grave']],'hand',4),clay(),{...stratos('crow'),optional:true},link('driver','stratos','devicer'),
  a('crow','hand',0,[s(['devicer','grave'])],'main',1),reset('miracle'),trigger('crow','monster',1,search('fountain')),
  fusion('miracle','rage',[['stratos','grave'],['neos','grave']],'spell'),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['aqua','extra'])]),a('aqua','monster',1,[s(['fountain','hand'])]),
  trigger('fountain','grave',1,[s(['mask','deck'])]),set('contact'),maskFrom('crow','spell','opponent'),
];
const nibLate=()=>[
  ...nibPrefix(),a('cross','monster',1,[s(['malicious','monster']),s(['mist','deck'])]),a('malicious','grave'),recycle('stratos'),
  link('devicer','cross','malicious'),reveal('aqua','neos','dolphin'),fusion('poly','sunrise',[['neos','hand'],['mist','hand']]),
  trigger('sunrise','monster',0,search('miracle')),{...trigger('mist','grave',1,search('crow')),optional:true},normal('dolphin'),
  fusion('miracle','rage',[['neos','grave'],['mist','grave']]),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['clay','extra'])],'main',4),clay(),{...stratos('vyon'),optional:true},
  a('crow','hand',0,[s(['devicer','grave'])],'main',3),trigger('crow','monster',1,search('fountain')),link('driver','stratos','crow'),
  fountain('vyon',1),reset('poly'),trigger('vyon','monster',0,search('denier')),
  a('vyon','monster',1,[s(['cross','grave']),s(['poly','deck'])]),a('denier','grave',1),trigger('denier','monster',0,[{op:'reference_denier'}]),
  fusion('poly','dpe',[['denier','monster'],['furnace','hand']]),trigger('furnace','grave',1),
  fusion('poly','chaos',[['fountain','hand'],['furnace','monster']],'spell'),trigger('fountain','grave',1,[s(['mask','deck'])]),
  set('contact'),maskFrom('vyon','spell','opponent'),
];

const mixed713=()=>[
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('stratos'),normal('stratos'),stratos('crow'),
  xyz('dugares','stratos','stratos'),dugares(['stratos','stratos'],'stratos'),stratos('vyon'),
  a('crow','hand',0,[s(['stratos','grave'])]),trigger('crow','monster',1,search('fountain')),fountain('vyon'),
  trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('malicious')),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),
  fusion('poly','sunrise',[['fountain','hand'],['malicious','hand']]),trigger('sunrise','monster',0,search('miracle')),
  trigger('fountain','grave',1,[s(['mask','deck'])]),link('moon','dugares','sunrise'),link('requiem','moon'),
  a('requiem','monster',0,search('lacrima')),trigger('lacrima','monster',0,search('engraver')),
  a('engraver','grave',2,[s(['moon','grave'])]),link('sequence','lacrima','engraver'),
  a('sequence','monster',0,[s(['desirae','extra']),{...s(['engraver','grave'],['lacrima','grave'],['requiem','grave']),op:'reference_materials',materialZones:['grave']}]),
  link('agnumday','sequence','desirae'),a('agnumday','monster',0,[s(['desirae','grave'])]),
  xyz('imps','stratos','crow'),a('imps','monster',0,[s(['crow','overlay']),s(['habakiri','deck'])]),
  a('habakiri','hand',0,[s(['saji','deck']),s(['imps','monster'])]),trigger('saji','monster',0,search('ritual')),
  a('ritual','hand',0,[option(H.ritual*16+2),s(['habakiri','hand']),s(['nightserpent','deck'],['kusanagi','deck'])]),
  trigger('kusanagi','grave',0,[s(['ritual','grave'])]),trigger('nightserpent','grave',0),xyz('photonblast','nightserpent','saji'),
  a('ritual','hand',0,[option(H.ritual*16+1),s(['murakumo','deck']),s(['habakiri','monster'])]),
  trigger('habakiri','grave',2,[s(['prayers','deck']),{op:'confirm',yes:true}]),xyz('photonlord','murakumo','habakiri'),
  fusion('miracle','chaos',[['crow','grave'],['fountain','grave']],'hand',5),recycle('stratos'),a('sequence','grave',1,[s(['desirae','monster'])]),
  set('prayers'),a('malicious','grave'),maskFrom('malicious','spell','opponent'),
];

const marine975=()=>[
  ...livesEntry(),...vyonEntry('ejector'),...ejector(),
  a('shuffle','hand',0,[s(['ejector','monster']),s(['spirit','deck'])]),trigger('spirit','monster',1,search('instantcontact')),a('spirit','monster',2,search('neos')),
  a('instantcontact','hand',0,[s(['marinedolphin','extra'])]),a('marinedolphin','monster',0,[discard(['poly','contact']),{op:'reference_dolphin'}]),
  {...link('marine','neos','marinedolphin'),place:2},a('marine','monster',0),link('isolde','stratos','marine'),trigger('isolde','monster',0,search('neos')),
  a('isolde','monster',1,[{op:'reference_number',description:1},s(['refusion','deck']),s(['renaud','deck'])]),
  trigger('renaud','monster',0,[s(['refusion','grave'])]),link('sheep','isolde','renaud'),a('refusion','hand',0,[s(['marine','grave'])],'main',2),
  trigger('sheep','monster',0,[s(['stratos','grave'])]),stratos('crow'),a('marine','monster',0),
  fusion('poly','rage',[['stratos','monster'],['neos','hand']]),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['aqua','extra'])]),aquaRip(),a('crow','hand',0,[s(['rage','grave'])]),trigger('crow','monster',1,search('fountain')),fountain('fountain'),
  xyz('dugares','crow','fountain'),dugares(['crow','fountain'],'stratos'),stratos('furnace'),trigger('fountain','grave',1,[s(['mask','deck'])]),
  link('saryuja','sheep','aqua','dugares'),link('zealantis','saryuja'),a('zealantis','monster',0),stratos('malicious'),a('marine','monster',0),
  {...link('sp','stratos','marine'),place:2},a('vyon','monster',1,[s(['marine','grave']),s(['poly','deck'])]),
  fusion('poly','sunrise',[['malicious','hand'],['furnace','hand']]),trigger('sunrise','monster',0,search('miracle')),
  fusion('miracle','chaos',[['crow','grave'],['fountain','grave']]),recycle('aqua'),set('contact'),maskFrom('vyon','spell','opponent'),
];

const betrayal=()=>[a('betrayal','hand',0,[s(['elis','deck'],['stella','deck']),discard(['stratos','fountain','poly','elis','stella'])]),
  a('elis','hand',0),a('betrayal','spell',1,[s(['elis','monster']),s(['stella','hand'])])];
const exoRoot=()=>[
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('vyon'),...vyonEntry('crow'),
  xyz('dugares','stratos','vyon'),dugares(['stratos','vyon'],'stratos'),stratos('stratos'),
  a('crow','hand',0,[s(['vyon','grave'])]),trigger('crow','monster',1,search('fountain')),xyz('mikailis','stratos','crow'),
  a('mikailis','monster',1,[s(['crow','overlay']),s(['betrayal','deck'])]),
];
const karmaRegister=()=>trigger('karmael','monster',0);
const karmaSet=():ReferenceStep=>({...a('karmael','monster',0,[s(['arment','deck'])],'end'),implicit:'karma_end',phase:512});
const exo824=(branch:'held'|'changed'|'resolved')=>[
  ...exoRoot(),...(branch==='held'?[]:betrayal()),
  ...(branch==='changed'?[{...xyz('karmael','elis','stella'),place:3},karmaRegister(),{...a('karmael','monster',1),window:'trigger' as const,chainCard:H.nibiru,optional:true}]:[]),
  fountain('stratos'),stratos('malicious'),fusion('poly','sunrise',[['fountain','hand'],['malicious','hand']]),
  trigger('sunrise','monster',0,search('miracle')),trigger('fountain','grave',1,[s(['mask','deck'])]),link('driver','stratos','sunrise'),
  fusion('miracle','chaos',[['crow','grave'],['fountain','grave']],'hand',1),reset('miracle'),
  link('sheep','driver',branch==='resolved'?'token':'dugares'),fusion('miracle','rage',[['stratos','grave'],['sunrise','grave']],'spell',0),
  trigger('sheep','monster',0,[s(['dolphin','grave'])]),trigger('rage','monster',0,search('contact')),
  link('fancy','sheep','rage'),...(branch==='held'?betrayal():[]),dolphinRip(),trigger('betrayal','spell',2),
  ...(branch==='held'?[trigger('elis','monster',1,[s(['karmael','extra'])]),trigger('stella','monster',1,[s(['gibrine','extra'])]),karmaRegister()]:[]),
  ...(branch==='resolved'?[]:[xyz('magnifica','mikailis',branch==='held'?'gibrine':'karmael')]),
  {...link('sp','fancy','dolphin'),place:2},a('malicious','grave'),set('contact'),
  ...(branch==='resolved'?[]:[karmaSet()]),maskFrom('malicious','spell','opponent'),
  a('contact','spell',0,[s(['chaos','extra']),{...s(['crow','banished'],['fountain','banished']),op:'reference_materials',materialZones:['hand','monster','grave','banished']}],'opponent'),
];

export const HERO_MIXED_LINES:ReferenceProgram[]=[
  program('ejector-nibiru-late',[712,871],['ejector','furnace'],nibLate(),[],[],['dpe','chaos','darklaw']),
  program('ejector-nibiru-early',[712,871],['ejector','furnace'],nibEarly(),[],[],['darklaw']),
  program('ejector-fiendsmith-mitsurugi-713',[713],['ejector'],mixed713(),[],[],['desirae','photonblast','photonlord','chaos','darklaw'],['agnumday','sequence','prayers']),
  program('lives-marine-loop-975',[975],['lives'],marine975(),[],[],['sp','zealantis','sunrise','chaos','darklaw']),
  ...(['changed','held','resolved'] as const).map(branch=>program('ejector-exosister-'+branch,[824],['ejector'],exo824(branch),[],[],
    branch==='resolved'?['sp','chaos','chaos','darklaw']:branch==='held'?['magnifica','karmael','sp','chaos','chaos','darklaw']:['magnifica','sp','chaos','chaos','darklaw'],
    branch==='resolved'?[]:['arment'])),
];
for(const p of HERO_MIXED_LINES){
  if(p.id.includes('nibiru')){p.minimumMain[H.malicious]=3;p.minimumMain[H.neos]=2;p.minimumMain[H.poly]=2;
    p.validation!.interruption=p.id.endsWith('early')?'nibiru_early':'nibiru_late';p.validation!.branch=p.id;}
  if(p.sourceIds.includes(713)){p.minimumMain[H.stratos]=2;p.minimumMain[H.malicious]=3;}
  if(p.sourceIds.includes(975)){p.minimumMain[H.poly]=2;p.minimumMain[H.malicious]=2;p.validation!.handRip=5;}
  if(p.sourceIds.includes(824)){p.minimumMain[H.stratos]=2;p.minimumMain[H.malicious]=2;p.minimumExtra[H.chaos]=2;
    p.validation!.branch=p.id;if(!p.id.endsWith('held'))p.validation!.interruption=p.id.endsWith('changed')?'nibiru_changed':'nibiru_exo';}
}
HERO_MIXED_LINES.find(p=>p.id==='ejector-nibiru-late')!.recoveryFork={program:'ejector-nibiru-early',after:nibPrefix().length,before:nibPrefix().length,token:H.token};
HERO_MIXED_LINES.find(p=>p.id==='ejector-exosister-changed')!.recoveryFork={program:'ejector-exosister-resolved',after:exoRoot().length+betrayal().length,before:exoRoot().length+betrayal().length+3,token:H.token};

/** A side package can start from bodies left by a disrupted HERO line. Each
 * decision retains the original native material and effect contracts. */
export function heroMixedTransitions(view: ReferenceView): ReferenceStep[] {
  if (view.heroLocked || view.turnPlayer !== 0 || view.phase === 512) return [];
  const own = view.cards;
  const field = own.filter(c => c.location === 4 && ((c.position ?? 1) & 5) && !heroTerminal.has(c.code));
  const has = (code:number, zone:number) => own.some(c => c.code === code && c.location === zone);
  const effectBodies = field.filter(c => ((c.type ?? HERO_FACTS[c.code]?.type ?? 0) & 32) !== 0);
  const lvl4 = field.filter(c => (c.level ?? HERO_FACTS[c.code]?.level) === 4);
  const steps: ReferenceStep[] = [];
  const bind = (step:ReferenceStep, materials:ReferenceCard[]):ReferenceStep => ({
    ...step, nodes:[{op:'select',groups:[{cards:materials.map(c=>({card:c.code,zone:'monster',sequence:c.sequence}))}]}],
  });
  const linkStep = (target:Key, cards:ReferenceCard[]) => {
    if (cards.length && has(H[target],64) && hasLinkSummonZone(view.allCards ?? own,cards)) steps.push(bind(link(target),cards));
  };
  if (has(H.requiem,64) && (has(H.lacrima,1)||has(H.engraver,1)||has(H.lacrima,2)||has(H.engraver,2))) {
    const lightFiend=effectBodies.find(c=>[H.moon,H.lacrima,H.lurrie,H.engraver].includes(c.code as never)||c.race===8&&c.attribute===16);
    if (lightFiend) linkStep('requiem',[lightFiend]);
    else if(effectBodies.length>=2)linkStep('moon',effectBodies.slice(0,2));
  }
  for (const zone of ['deck','hand'] as const) {
    for (const target of ['lacrima','engraver'] as const)
      if (has(H[target],zone==='deck'?1:2)) steps.push(a('requiem','monster',0,[s([target,zone])]));
  }
  if(has(H.engraver,1))steps.push(trigger('lacrima','monster',0,search('engraver')));
  if(has(H.moon,16))steps.push(a('engraver','grave',2,[s(['moon','grave'])]));
  const sequenceMaterials=effectBodies.filter(c=>[H.lacrima,H.engraver,H.lurrie,H.requiem,H.moon].includes(c.code as never));
  if(sequenceMaterials.length>=2)linkStep('sequence',sequenceMaterials.slice(0,2));
  if(has(H.desirae,64)&&[H.engraver,H.lacrima,H.requiem].every(code=>has(code,16)))
    steps.push(a('sequence','monster',0,[s(['desirae','extra']),{
      ...s(['engraver','grave'],['lacrima','grave'],['requiem','grave']),op:'reference_materials',materialZones:['grave'],
    }]));
  if(has(H.desirae,4)&&has(H.requiem,16))steps.push(a('requiem','grave',1,[s(['desirae','monster'])]));

  const habakiriLive=has(H.habakiri,2)||has(H.habakiri,1)&&has(H.imps,64);
  if(habakiriLive&&has(H.saji,1)&&(has(H.ritual,1)||has(H.ritual,2))){
    if(!has(H.habakiri,2)&&lvl4.length>=2)steps.push(bind(xyz('imps'),lvl4.slice(0,2)));
    if(has(H.habakiri,1)){
      const imps=field.find(c=>c.code===H.imps);
      const material=imps?.overlays?.find(code=>!heroTerminal.has(code));
      if(material)steps.push(a('imps','monster',0,[{op:'select',groups:[{cards:[{card:material,zone:'overlay'}]}]},...search('habakiri')]));
    }
    const tribute=effectBodies.find(c=>c.code===H.imps)??effectBodies.find(c=>(c.attack??0)<=1800);
    if(tribute)steps.push(a('habakiri','hand',0,[s(['saji','deck']),{
      op:'select',groups:[{cards:[{card:tribute.code,sequence:tribute.sequence,zone:'monster'}]}],
    }]));
  }
  if(has(H.ritual,1))steps.push(trigger('saji','monster',0,search('ritual')));
  if(has(H.habakiri,2)&&has(H.nightserpent,1)&&has(H.kusanagi,1))
    steps.push(a('ritual','hand',0,[option(H.ritual*16+2),s(['habakiri','hand']),s(['nightserpent','deck'],['kusanagi','deck'])]));
  if(has(H.ritual,16))steps.push(trigger('kusanagi','grave',0,[s(['ritual','grave'])]));
  steps.push(trigger('nightserpent','grave',0));
  if(has(H.habakiri,4)&&has(H.murakumo,1))
    steps.push(a('ritual','hand',0,[option(H.ritual*16+1),s(['murakumo','deck']),s(['habakiri','monster'])]));
  if(has(H.prayers,1))steps.push(trigger('habakiri','grave',2,[s(['prayers','deck']),{op:'confirm',yes:true}]));
  if(has(H.habakiri,4)&&has(H.murakumo,4)&&has(H.photonlord,64))steps.push(xyz('photonlord','murakumo','habakiri'));

  const exoBodies=lvl4.filter(c=>[H.elis,H.stella].includes(c.code as never));
  if(has(H.mikailis,64)&&has(H.betrayal,1)&&lvl4.length>=2)steps.push(bind(xyz('mikailis'),lvl4.slice(0,2)));
  const mikailis=field.find(c=>c.code===H.mikailis);
  const overlay=mikailis?.overlays?.find(code=>!heroTerminal.has(code));
  if(overlay&&has(H.betrayal,1))steps.push(a('mikailis','monster',1,[{op:'select',groups:[{cards:[{card:overlay,zone:'overlay'}]}]},...search('betrayal')]));
  if((mikailis||exoBodies.length)&&has(H.elis,1)&&has(H.stella,1)&&own.filter(c=>c.location===2).length>=2)
    steps.push(betrayal()[0]);
  if(has(H.stella,2)&&(has(H.elis,4)||!view.normalUsed))steps.push(...(has(H.elis,4)?[betrayal()[2]]:[normal('stella')]));
  if(has(H.elis,2)&&has(H.stella,4))steps.push(betrayal()[1],a('stella','monster',0,[s(['elis','hand'])]));
  if(exoBodies.length>=2)for(const target of ['karmael','gibrine','mikailis'] as const)
    if(has(H[target],64))steps.push(bind(xyz(target),exoBodies.slice(0,2)));
  const xyzExo=own.filter(c=>c.location===4&&((c.position??1)&5)).filter(c=>[H.mikailis,H.karmael,H.gibrine].includes(c.code as never));
  if(xyzExo.length>=2&&has(H.magnifica,64))steps.push(bind(xyz('magnifica'),xyzExo.slice(0,2)));
  return steps;
}
