/** Reviewed adaptations. Source prose is provenance, never an executable instruction. */
import facts from '../../../../assets/strategies/hero-reference-card-facts.json' with {type:'json'};
export const HERO_FACTS=facts as Record<string,{type:number;level:number;race:number;attribute:number;attack:number;sets:number[]}>;
export const HERO = {
  ejector:30875635, dolphin:17955766, shuffle:10186633, stratos:40044918,
  vyon:27780618, malicious:9411399, denier:16605586, cross:58004362,
  devicer:19324993, neos:89943723, mist:50720316, rage:93347961,
  sunrise:22908820, driver:1948619, crow:10808715, furnace:58288218,
  chaos:23204029, contact:75047173, shining:56733747, poly:24094653,
  miracle:45906428, fd:52947044, dpe:60461804, mask:21143940,
  darklaw:58481572, lives:8949584, thunder:19222426,
  spirit:13256226, engage:80170678, neosfusion:14088859, brave:64655485,
  mole:80344569, panther:43237273, nebula:40080312, cosmo:90050480,
  instant:1845204, clay:8593259, sabatiel:40237839,
  fountain:66206748,
  faris:18094166,increase:22865492,plasma:83965310,ecall:213326,
  liquid:59392529,blaze:63060238,wake:32828466,gold:13650422,
  aqua:55171412,dugares:66011101,verte:70369116,
  instantcontact:16169772,marinedolphin:78734254,marine:5128859,
  isolde:59934749,refusion:74694807,renaud:56824871,sheep:50277355,
  saryuja:74997493,zealantis:45112597,sp:29301450,
  moon:71818935,requiem:2463794,lacrima:28803166,engraver:60764609,
  lurrie:97651498,sequence:49867899,desirae:82135803,agnumday:32991300,imps:11398059,
  habakiri:13332685,saji:18176525,ritual:81560239,nightserpent:20295753,
  kusanagi:82782870,photonblast:16643334,murakumo:19899073,prayers:45171524,photonlord:8165596,
  mikailis:42741437,betrayal:52335937,fancy:4993187,elis:16474916,stella:43863925,
  karmael:77675029,gibrine:5530780,arment:4408198,magnifica:59242457,
  droll:94145021,nibiru:27204311,token:27204312,zero:40854197,acid:29095552,
} as const;
export type Key=keyof typeof HERO;
export type Zone='deck'|'hand'|'monster'|'spell'|'grave'|'banished'|'extra'|'overlay';
export const ZONES:Record<Zone,number>={deck:1,hand:2,monster:4,spell:8,grave:16,banished:32,extra:64,overlay:128};
export interface Selector {card:number;zone:Zone;sequence?:number}
export interface ReferenceNode {op:string;groups?:{cards:Selector[]}[];description?:number;yes?:boolean;materialZones?:Zone[];
  prefer?:number[];avoid?:number[];count?:number;purpose?:string}
export interface ReferenceAction {op:string;card:number;from:Zone;effect:number}
export interface ReferenceStep {
  id:string;action:ReferenceAction;nodes:ReferenceNode[];window:'main'|'trigger'|'opponent'|'end';
  /** Known spells without a description ID; never use zero to guess a monster effect. */
  allowZero:boolean; place?:number; sourceSteps:string[];
  implicit?:'dpe_standby'|'karma_end';phase?:number;chainCard?:number;optional?:boolean;descriptions?:number[];
  skipSearchIfHeld?:number;
  costToGrave?:Selector[];
}
export interface ReferenceProgram {
  id:string;sourceIds:number[];kind:'adaptation'|'entry_bridge';
  starting:{all:number[];any?:number[];heroCost?:boolean};minimumMain:Record<string,number>;minimumExtra:Record<string,number>;
  steps:ReferenceStep[];goal:string;
  recoveryFork?:{program:string;after:number;before:number;token:number};
  validation?:{opening?:number[];field?:number[];spells?:number[];handRip?:number;interruption?:string;branch?:string};
}
export const s=(...cards:[Key,Zone][]):ReferenceNode=>({op:'select',groups:[{cards:cards.map(([key,zone])=>({card:HERO[key],zone}))}]});
export const a=(key:Key,zone:Zone='monster',effect=0,nodes:ReferenceNode[]=[],
         window:ReferenceStep['window']='main',place?:number):ReferenceStep=>({
  id:`${key}:${zone}:${effect}`, action:{op:'activate',card:HERO[key],from:zone,effect},nodes,window,place,
  allowZero:['instant','poly','miracle','shuffle','engage','neosfusion','mask','contact','lives','driver','dugares','instantcontact','refusion','ritual','prayers','betrayal','fd','ecall','sheep'].includes(key),sourceSteps:[],
});
export const trigger=(key:Key,zone:Zone='monster',effect=0,nodes:ReferenceNode[]=[])=>a(key,zone,effect,nodes,'trigger');
export const search=(target:Key)=>[s([target,'deck'])];
export const stratos=(target:Key)=>({...trigger('stratos','monster',0,[{op:'search_option'},...search(target)]),
  skipSearchIfHeld:HERO[target]});
export const normal=(key:Key):ReferenceStep=>({...a(key,'hand'),id:`normal:${key}`,action:{op:'summon',card:HERO[key],from:'hand',effect:0}});
export const set=(key:Key):ReferenceStep=>({...a(key,'hand'),id:`set:${key}`,action:{op:'set_spell',card:HERO[key],from:'hand',effect:0}});
export const link=(key:Key,...materials:Key[]):ReferenceStep=>({...a(key,'extra',0,[s(...materials.map(k=>[k,'monster'] as [Key,Zone]))]),
  id:`link:${key}`,action:{op:'special_summon',card:HERO[key],from:'extra',effect:0},place:5});
export const fusion=(spell:Key,target:Key,materials:[Key,Zone][],zone:Zone='hand',place?:number)=>
  a(spell,zone,0,[s([target,'extra']),{...s(...materials),op:'reference_materials',
    materialZones:spell==='miracle'?['monster','grave']:spell==='neosfusion'?['hand','deck','monster']:spell==='fd'?['hand','deck']:['hand','monster']}],'main',place);
export const ejector=()=>[a('ejector','hand',0,search('dolphin')),{...trigger('ejector','monster',1,search('shuffle')),skipSearchIfHeld:HERO.shuffle}];
export const spirit=()=>[
  a('shuffle','hand',0,[s(['ejector','monster']),s(['spirit','deck'])]),
  trigger('spirit','monster',1,search('poly')),
  a('spirit','monster',2,search('neos')),
];
export const rage=()=>[
  fusion('poly','rage',[['stratos','monster'],['neos','monster']]),
  trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  fusion('miracle','thunder',[['rage','grave'],['neos','grave']]),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('crow'),
];
export const devicer=()=>trigger('devicer','monster',0,[s(['nebula','extra']),s(['mole','deck'],['panther','deck'])]);
export const cosmo=()=>a('contact','spell',0,[s(['cosmo','extra']),{
  op:'reference_materials',groups:[{cards:([
    ['neos','grave'],['dolphin','grave'],['mole','hand'],['panther','hand'],
  ] as [Key,Zone][]).map(([key,zone])=>({card:HERO[key],zone}))}],materialZones:['hand','monster','grave','banished'],
}],'opponent');
export const mask=(key:Key)=>a('mask','hand',0,[s([key,'monster']),s(['darklaw','extra'])]);
export const masked=(cost:Key)=>[
  a('crow','hand',0,[s([cost,'grave'])],'main',1),trigger('crow','monster',1,search('furnace')),
];
export const furnace=()=>a('furnace','hand',0,[s(['mask','deck']),s(['furnace','hand'])]);

// Stratos -> Ejector -> Spirit; the two Neos materials remain available to Favorite Contact.
export const stratosTail=()=>[
  ...ejector(),...spirit(),...rage(),link('driver','stratos','sunrise'),
  ...masked('sunrise'),trigger('driver','monster',0,[s(['miracle','grave'])]),
  link('devicer','driver','crow'),devicer(),furnace(),
  fusion('miracle','chaos',[['crow','grave'],['furnace','grave']],'spell'),
  mask('devicer'),set('contact'),cosmo(),
];
// Source 964 needs the Driver before Thunder; preserve its downward arrow for resetting Miracle.
export const ejectorLine=()=>[
  ...ejector(),a('shuffle','hand',0,[s(['ejector','monster']),s(['stratos','deck'])]),stratos('vyon'),
  normal('vyon'),trigger('vyon','monster',0,search('mist')),trigger('mist','grave',1,search('neos')),
  a('vyon','monster',1,[s(['mist','grave']),s(['poly','deck'])]),
  fusion('poly','rage',[['stratos','monster'],['neos','hand']]),trigger('rage','monster',0,search('contact')),
  a('rage','monster',1,[s(['sunrise','extra'])]),trigger('sunrise','monster',0,search('miracle')),
  link('driver','sunrise','vyon'),
  fusion('miracle','thunder',[['rage','grave'],['neos','grave']],'hand',1),
  trigger('driver','monster',0,[s(['miracle','grave'])]),
  a('thunder','monster',1,[s(['stratos','grave'])]),stratos('crow'),...masked('vyon'),
  furnace(),link('devicer','stratos','crow'),devicer(),
  fusion('miracle','chaos',[['crow','grave'],['furnace','grave']],'spell'),
  mask('devicer'),set('contact'),cosmo(),
];
export const clayRecruit=()=>trigger('clay','monster',0,[...search('stratos'),{op:'confirm',yes:false}]);
export const instantBridge=()=>[a('instant','hand',0,[s(['clay','extra'])]),clayRecruit(),stratos('ejector')];
export const count=(keys:Key[]):Record<string,number>=>Object.fromEntries(keys.map(k=>[HERO[k],1]));
export const commonMain:Key[]=['ejector','dolphin','shuffle','stratos','spirit','neos','poly','contact','miracle','crow','furnace','mask','mole','panther'];
export const commonExtra:Key[]=['rage','sunrise','thunder','driver','devicer','nebula','cosmo','chaos','darklaw'];
export const make=(id:string,sourceIds:number[],starting:Key[],steps:ReferenceStep[],main:Key[]=commonMain,extra:Key[]=commonExtra,
            kind:ReferenceProgram['kind']='adaptation'):ReferenceProgram=>({
  id,sourceIds,kind,starting:{all:starting.map(k=>HERO[k])},minimumMain:count(main),minimumExtra:count(extra),steps,
  goal:kind==='entry_bridge'?'preserve_legacy_continuation':'cosmo_next_opponent_turn+chaos+darklaw',
});
