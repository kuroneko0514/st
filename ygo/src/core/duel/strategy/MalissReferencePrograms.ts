/** Reviewed adaptations of the saved ygomd routes to the unchanged AI_Maliss YDK. */
import facts from '../../../../assets/strategies/maliss-reference-card-facts.json' with {type:'json'};
export const MALISS={dormouse:32061192,rabbit:69272449,cat:96676583,hare:20938824,mtp:94722358,gwc:20726052,tb:57111661,
  underground:68337209,mirror:93453053,gold:75500286,terraforming:73628505,backup:30118811,wizard:3723262,
  ransom:68059897,binder:95454996,hearts:21848500,wicked:52698008,decoder:30342076,splash:59859086,
  transcode:46947713,firewall:5043010,accord:39138610,almiraj:60303245,lingu:24842059,ash:14558127,maxx:23434538,imperm:10045474} as const;
export type MalissKey=keyof typeof MALISS;
export type MalissZone='hand'|'deck'|'monster'|'spell'|'grave'|'banished'|'extra';
export const MALISS_ZONES={deck:1,hand:2,monster:4,spell:8,grave:16,banished:32,extra:64} as const;
export interface MalissSelector {card:number;zone:MalissZone;controller?:number;sequence?:number}
export interface MalissNode {op:'select'|'confirm'|'discard'|'tb_target'|'interaction';groups?:MalissSelector[][];yes?:boolean;reserve?:number[];purpose?:string}
export interface MalissStep {id:string;card:number;from:MalissZone;op:'activate'|'summon'|'special_summon'|'set_spell';effect:number;
  window:'main'|'trigger';nodes:MalissNode[];places?:number[];physicalPlaces?:boolean;allowZero?:boolean;optionalHeld?:number;skipIfSet?:number;sourceIds:number[]}
export interface MalissProgram {id:string;sourceIds:number[];opening:number[];steps:MalissStep[];goal:{field:number[];spells:number[]};
  minimumMain:Record<string,number>;minimumExtra:Record<string,number>;notes:string[];
  requirements?:{noPriorNonCyberse?:boolean;earthEffects?:boolean;reserveHand?:number[];extra?:number[];recoverableTrap?:number}}
const M=MALISS;
const select=(...pairs:[MalissKey,MalissZone][]):MalissNode=>({op:'select',groups:[pairs.map(([k,zone])=>({card:M[k],zone}))]});
const confirm=(yes:boolean):MalissNode=>({op:'confirm',yes});
const discard=():MalissNode=>({op:'discard',reserve:[M.wizard,M.backup,M.hare]});
const a=(key:MalissKey,from:MalissZone='monster',effect=0,nodes:MalissNode[]=[],places?:number[]):MalissStep=>({
  id:`${key}:${from}:${effect}`,card:M[key],from,op:'activate',effect,window:'main',nodes,places,
  allowZero:['mtp','tb','gwc','gold','terraforming','underground'].includes(key),sourceIds:[]});
const t=(key:MalissKey,from:MalissZone='monster',effect=0,nodes:MalissNode[]=[],places?:number[])=>({...a(key,from,effect,nodes,places),window:'trigger' as const});
const normal=(key:MalissKey):MalissStep=>({...a(key,'hand'),op:'summon'});
const link=(key:MalissKey,materials:MalissKey[],place=5):MalissStep=>({...a(key,'extra',0,[select(...materials.map(k=>[k,'monster'] as [MalissKey,MalissZone]))],[place]),op:'special_summon'});
const pawn=(key:'dormouse'|'rabbit'|'cat',places?:number[])=>t(key,'banished',2,[],places);
const ensureSet=(key:'mtp'|'gwc'|'tb'):MalissStep=>({...a(key,'hand'),op:'set_spell',skipIfSet:M[key]});
const rabbitSet=()=>({...t('rabbit','monster',0,[select(['mtp','deck'])]),optionalHeld:M.mtp});
const searchSpell=(key:'underground'|'mirror')=>({...t('ransom','monster',0,[select([key,'deck'])]),optionalHeld:M[key]});
const searchBackup=(cost:MalissKey)=>t('wicked','monster',0,[select([cost,'grave']),select(['backup','deck'])]);
const backupSearch=(pitch?:MalissKey)=>t('backup','monster',1,[
  {op:'select',groups:[[{card:M.wizard,zone:'deck'}],[{card:M.hare,zone:'deck'}]]},pitch?select([pitch,'hand']):discard()]);
const binderSet=():MalissStep=>({...a('binder','monster',1,[{op:'select',groups:[[{card:M.gwc,zone:'deck'}],[{card:M.gwc,zone:'grave'}]]}]),optionalHeld:M.gwc});

/** Same terminal bridge for all core entries. Arrow positions are part of the contract. */
const accordTail=(material:MalissKey,third:MalissKey='wizard')=>[
  link('hearts',['decoder','backup',material],2),t('decoder','grave',0,[],[0]),
  link('binder',['wicked','hearts']),t('binder','monster',0,[select(['hearts','grave'])]),t('hearts','banished',1,[],[2]),
  binderSet(),link('transcode',['binder','decoder',third]),
  a('transcode','monster',0,[select(['wicked','grave'])],[1]),
  link('accord',['transcode','wicked','hearts']),t('accord','monster',0,[select(['transcode','grave'],['binder','grave'])],[0,2]),ensureSet('gwc'),
];
const dormouseLine=()=>[
  normal('dormouse'),a('dormouse','monster',0,[select(['rabbit','deck'])]),pawn('rabbit'),rabbitSet(),ensureSet('mtp'),
  a('mtp','spell',0,[select(['dormouse','monster']),select(['hare','deck'])]),pawn('dormouse'),
  a('hare','hand',0,[select(['mtp','grave'])],[4]),link('wicked',['dormouse','hare']),link('decoder',['rabbit'],2),searchBackup('dormouse'),
  a('backup','hand',0,[],[0]),backupSearch(),a('wizard','hand',0,[select(['hare','grave'])],[1,4]),...accordTail('hare'),
];
const rabbitLine=()=>[
  normal('rabbit'),rabbitSet(),ensureSet('mtp'),a('mtp','spell',0,[select(['rabbit','monster']),select(['hare','deck'])]),pawn('rabbit'),
  a('hare','hand',0,[select(['mtp','grave'])],[4]),link('splash',['rabbit','hare']),a('splash','monster',0,[select(['rabbit','grave'])]),
  link('ransom',['splash','rabbit']),searchSpell('underground'),a('underground','hand',0,[confirm(true),select(['dormouse','deck'])]),pawn('dormouse'),
  a('dormouse','monster',0,[select(['cat','deck'])]),pawn('cat'),link('wicked',['ransom','cat']),link('decoder',['dormouse'],2),searchBackup('ransom'),
  t('ransom','banished',2,[confirm(true),select(['hare','deck'])],[3]),t('hare','banished',2,[select(['hare','banished'])]),
  a('backup','hand',0,[],[0]),backupSearch(),a('wizard','hand',0,[select(['hare','grave'])],[1,4]),...accordTail('hare'),
];
const fieldLine=(entry:'underground'|'gold'|'terraforming')=>[
  ...(entry==='terraforming'?[a('terraforming','hand',0,[select(['underground','deck'])])]:[]),
  a(entry==='gold'?'gold':'underground','hand',0,[...(entry==='gold'?[]:[confirm(true)]),select(['dormouse','deck'])]),pawn('dormouse'),
  a('dormouse','monster',0,[select(['rabbit','deck'])]),pawn('rabbit'),rabbitSet(),ensureSet('mtp'),link('splash',['dormouse','rabbit']),
  a('splash','monster',0,[select(['rabbit','grave'])]),link('ransom',['splash','rabbit']),searchSpell(entry==='gold'?'underground':'mirror'),
  a('mtp','spell',0,[select(['ransom','monster']),select(['hare','deck'])]),
  t('ransom','banished',2,[confirm(true),select(['cat','deck'])],[0]),pawn('cat',[3]),
  a('hare','hand',0,[select(['mtp','grave'])],[4]),link('wicked',['ransom','hare']),link('decoder',['cat'],2),searchBackup('hare'),
  t('hare','banished',2,[select(['hare','banished'])]),a('backup','hand',0,[],[0]),backupSearch(entry==='gold'?'underground':'mirror'),
  a('wizard','hand',0,[select(['dormouse','grave'])],[1,4]),...accordTail('dormouse'),
];
const backupLine=(low:'ash'|'maxx'|'hare')=>[
  normal(low),link('almiraj',[low]),a('backup','hand',0),t('backup','monster',1,[select(['dormouse','deck']),select(['dormouse','hand'])]),
  link('splash',['almiraj','backup']),a('splash','monster',0,[select(['dormouse','grave'])]),link('ransom',['splash','dormouse']),searchSpell('underground'),
  a('underground','hand',0,[confirm(true),select(['rabbit','deck'])]),pawn('rabbit'),rabbitSet(),ensureSet('mtp'),
  a('mtp','spell',0,[select(['ransom','monster']),select(['hare','deck'])]),
  t('ransom','banished',2,[confirm(true),select(['cat','deck'])],[0]),pawn('cat',[2]),a('hare','hand',0,[select(['mtp','grave'])],[4]),
  link('transcode',['ransom','rabbit','hare']),a('transcode','monster',0,[select(['splash','grave'])],[1]),
  link('binder',['splash','cat'],1),t('binder','monster',0,[select(['dormouse','grave'])]),pawn('dormouse',[0]),
  binderSet(),link('firewall',['binder','dormouse'],1),ensureSet('gwc'),
];
function make(id:string,sourceIds:number[],opening:MalissKey[],steps:MalissStep[],field:MalissKey[],notes:string[],spells:MalissKey[]=['gwc']):MalissProgram{
  // Competing continuations may share a recipe step; tagging one candidate
  // must not rewrite another candidate's selectors or trace provenance.
  steps=structuredClone(steps);
  const p:MalissProgram={id,sourceIds,opening:opening.map(k=>M[k]),steps,minimumMain:{},minimumExtra:{},goal:{field:field.map(k=>M[k]),spells:spells.map(k=>M[k])},notes};
  for(const [i,s] of steps.entries()){s.id=`${id}/${i}/${s.id}`;s.sourceIds=sourceIds;}
  const use=(card:number,n=1)=>{
    const fact=(facts as Record<number,{type:number}>)[card];if(!fact)throw Error('Missing Maliss card fact '+card);
    const target=fact.type&(0x40|0x2000|0x800000|0x4000000)?p.minimumExtra:p.minimumMain;target[card]=Math.max(target[card]??0,n);
  };
  p.opening.forEach(c=>use(c));for(const s of steps){use(s.card);for(const node of s.nodes)for(const group of node.groups??[]){
    const counts:Record<number,number>={};for(const c of group)counts[c.card]=(counts[c.card]??0)+1;for(const [c,n] of Object.entries(counts))use(+c,n);
  }}
  if(id==='rabbit-mtp'||id==='backup-hare')p.minimumMain[M.hare]=2;
  return p;
}
const commonNotes=['基准 AI_Maliss 原表不含 TB-11；使用 MTP-07 与现有本家/备援模块改编，不声称原文逐步等价。','保留 GWC-06；协心代码语者复活后禁止继续特殊召唤。'];
export const MALISS_REFERENCE_PROGRAMS:MalissProgram[]=[
  make('dormouse-mtp',[408,796,819],['dormouse'],dormouseLine(),['accord','transcode','binder'],commonNotes),
  make('rabbit-mtp',[167,795],['rabbit'],rabbitLine(),['accord','transcode','binder','ransom'],commonNotes),
  ...(['underground','gold','terraforming'] as const).map(entry=>make(entry+'-mtp',[606],[entry],fieldLine(entry),['accord','transcode','binder'],commonNotes)),
  ...(['ash','maxx','hare'] as const).map(low=>make('backup-'+low,[782],['backup',low],backupLine(low),['firewall','transcode'],[
    ...commonNotes,'正常召唤低攻击力怪兽，经独角兔与备援检索并丢弃睡鼠；当前改编以防火龙＋转码语者及 GWC 为终点。'])),
];

/** Post-chain continuations for the reviewed Dormouse -> MTP cost state only.
 * Dormouse's banished trigger is still unused; its field effect and Rabbit's
 * two effects have already been spent. These are not new opening recipes. */
export const MALISS_MTP_RECOVERIES:MalissProgram[]=[
  make('mtp-recover-hare',[408,796,819],['hare'],[
    pawn('dormouse'),...dormouseLine().slice(7),
  ],['accord','transcode','binder'],['MTP 检索被无效；使用原已在手牌的三月兔，保留已支付的除外费用及已用次数。']),
  ...(['underground','gold'] as const).map(entry=>make('mtp-recover-'+entry,[408,796,819],[entry],[
    pawn('dormouse'),a(entry,'hand',0,[...(entry==='gold'?[]:[confirm(true)]),select(['cat','deck'])]),pawn('cat',[4]),
    link('wicked',['dormouse','cat']),link('decoder',['rabbit'],2),searchBackup('dormouse'),
    a('backup','hand',0,[],[0]),backupSearch(),a('wizard','hand',0,[select(['cat','grave'])],[1,4]),...accordTail('cat'),
  ],['accord','transcode','binder'],['MTP 检索被无效；以额外除外入口调动柴郡猫，接入同一末段。'])),
  make('mtp-recover-binder',[408,796,819],[],[
    pawn('dormouse'),link('splash',['dormouse','rabbit']),a('splash','monster',0,[select(['rabbit','grave'])]),
    link('binder',['splash','rabbit']),binderSet(),ensureSet('gwc'),
  ],['binder'],['没有已审阅的手牌补点时，保留白棋捆绑＋GWC 妥协场，不宣称达到原终场。']),
];

/** TB-11 is an optional component, never inserted into the standard YDK. A
 * Deck summon by TB cannot activate effects until it leaves and returns. */
export const MALISS_COMPONENT_PROGRAMS:MalissProgram[]=[
  make('dormouse-tb',[796,819],['dormouse'],[
    normal('dormouse'),a('dormouse','monster',0,[select(['rabbit','deck'])]),pawn('rabbit'),
    {...t('rabbit','monster',0,[select(['tb','deck'])]),optionalHeld:M.tb},ensureSet('tb'),
    a('tb','spell',0,[select(['dormouse','monster']),{...select(['cat','deck']),op:'tb_target'}],[4]),pawn('dormouse'),
    link('wicked',['dormouse','cat']),link('decoder',['rabbit'],2),searchBackup('cat'),pawn('cat',[4]),
    a('backup','hand',0,[],[0]),backupSearch(),a('wizard','hand',0,[select(['dormouse','grave'])],[1,3]),...accordTail('cat'),
  ],['accord','transcode','binder'],['要求牌表实际包含 TB-11；TB 拉出的猫先作连接素材，再除外复活，才能发动自己的效果。']),
  make('rabbit-tb',[167,795],['rabbit'],[
    normal('rabbit'),{...t('rabbit','monster',0,[select(['tb','deck'])]),optionalHeld:M.tb},ensureSet('tb'),
    a('tb','spell',0,[select(['rabbit','monster']),{...select(['hare','deck']),op:'tb_target'}]),pawn('rabbit'),
    link('splash',['rabbit','hare']),a('splash','monster',0,[select(['rabbit','grave'])]),
    link('ransom',['splash','rabbit']),searchSpell('underground'),a('underground','hand',0,[confirm(true),select(['dormouse','deck'])]),pawn('dormouse'),
    a('dormouse','monster',0,[select(['cat','deck'])]),pawn('cat'),link('wicked',['ransom','cat']),link('decoder',['dormouse'],2),searchBackup('ransom'),
    t('ransom','banished',2,[confirm(false)],[3]),a('backup','hand',0,[],[0]),backupSearch(),a('wizard','hand',0,[select(['hare','grave'])],[1,4]),...accordTail('hare'),
  ],['accord','transcode','binder','ransom'],['TB 拉三月兔作为素材；睡鼠由地下界调动，避免误用飞溅闪屏复活怪兽的无效效果。']),
];

/** Shared reviewed recipe builders used by the resource-based recovery layer. */
export const malissRecipe={select,confirm,discard,a,t,normal,link,pawn,ensureSet,rabbitSet,searchSpell,searchBackup,backupSearch,binderSet,accordTail,dormouseLine,backupLine,make};

/** GWC is a terminal bonus, not a prerequisite for the engine before it.
 * Clone per deck: adapting one table must never change another pilot. */
export function adaptMalissProgram(program:MalissProgram,deck:{main:number[]}):MalissProgram{
  if(deck.main.includes(M.gwc)||!program.minimumMain[M.gwc])return program;
  const p=structuredClone(program);
  p.steps=p.steps.filter(s=>s.card!==M.gwc&&s.optionalHeld!==M.gwc);
  delete p.minimumMain[M.gwc];p.goal.spells=p.goal.spells.filter(c=>c!==M.gwc);
  if(p.requirements?.recoverableTrap===M.gwc)delete p.requirements.recoverableTrap;
  p.notes.push('本牌表不含 GWC，跳过对应白棋盖卡及盖放分支，保留有效展开。');
  return p;
}
