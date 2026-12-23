import {MALISS as M,malissRecipe as R,type MalissKey,type MalissProgram,type MalissStep} from './MalissReferencePrograms.ts';
import type {MalissResource} from './MalissReferenceRecovery.ts';

export interface MalissContinuationState {cards:MalissResource[];used:ReadonlySet<string>;normalUsed:boolean}
export const MALISS_CONTINUATION_CATALOG=[
  {id:'hare-hand-sleep',description:'睡鼠留场时，三月兔除外手牌第二张睡鼠，使用尚未消耗的除外诱发补身体。'},
  {id:'normal-backup-body',description:'通召尚未使用时，通召备援检索男巫，利用已有睡鼠身体和墓地继续。'},
  {id:'normal-backup-generic',description:'空场通召备援，经男巫、飞溅和转码做协心＋转码妥协场。'},
  {id:'normal-low-ransom',description:'通召增殖的G或灰，经独角兔、飞溅和红棋，重用场上尚未发动的 MTP。'},
  {id:'rabbit-trap-cost',description:'陷阱被无效后保留白兔的费用除外诱发，以真实手牌本家支付备援弃牌再展开。'},
  {id:'stranded-hare-wizard',description:'孤立三月兔转连接1，启用备援与男巫，以手牌猫作为实际弃牌和复活对象。'},
  {id:'field-hare-restart',description:'通召已用且空场时，场地调白兔、MTP 检索睡鼠，三月兔在检索结算后补动；已有备援/男巫时省检索。'},
  {id:'lingu-wizard-bridge',description:'实际持有三月兔时，用睡鼠先做栗仔球保护男巫，保留备援和补身体资源。'},
  {id:'lingu-spent-tail',description:'栗仔球已交掉时，三月兔补身体，经飞溅接回三终端。'},
  {id:'lingu-retained-tail',description:'栗仔球未交时改用另一套连接素材，清理额外区并复用转码箭头。'},
  {id:'ransom-decoder-shield',description:'解码员参与红棋连接，检索在下、复活在上；依据实际位置清空转码复活箭头。'},
  {id:'floated-sleep',description:'睡鼠意外除外并复活后，使用尚未发动的场上效果，避免重复使用已经消耗的除外复活。'},
  {id:'hand-hare-sleep',description:'空场时以三月兔除外手牌睡鼠直接建立身体，保留场地等其他动点。'},
] as const;
/** Resource-based continuations. No seed, opponent hand or replay identifier
 * participates in selection. The same bridges work after negation or removal. */
export function malissContinuations({cards,used,normalUsed}:MalissContinuationState):MalissProgram[]{
  const own=cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4),out:MalissProgram[]=[];
  const at=(k:MalissKey,z:number)=>own.some(c=>c.code===M[k]&&c.location===z&&(z!==32||!!((c.position??1)&5)));
  const free=(k:MalissKey,e=0)=>!used.has(`${M[k]}:${e}`);
  const add=(id:string,steps:MalissStep[],goal:MalissKey[]=['accord','transcode','binder'],spells:MalissKey[]=['gwc'])=>{
    const p=R.make('continue-'+id,[],[],steps,goal,['按当前资源选择补点；不重置费用、次数或通召。'],spells);
    if(id==='lingu-wizard-bridge')p.requirements={noPriorNonCyberse:true,earthEffects:true,reserveHand:[M.hare],extra:[M.splash,M.transcode,M.binder,M.accord],recoverableTrap:M.gwc};
    out.push(p);
  };
  const end=(materials:MalissKey[]= ['transcode','binder','ransom'])=>[
    R.link('accord',materials),R.t('accord','monster',0,[R.select(['transcode','grave'],['binder','grave'])],[0,2]),R.ensureSet('gwc')];
  const setGwc=()=>[R.binderSet(),R.ensureSet('gwc')];
  const wizardSearch=(pitch?:MalissKey)=>at('wizard',2)?[]:[R.backupSearch(pitch)];

  // Protection and follow-up are funded together. The first bridge waits for
  // Wizard to resolve; the next main window chooses the actual guard outcome.
  if(field.length===2&&at('dormouse',4)&&at('backup',4)&&at('wizard',2)&&at('hare',2)&&free('wizard')&&free('hare'))add('lingu-wizard-bridge',[
    R.link('lingu',['dormouse']),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[3,4]),
  ],['lingu','backup','dormouse','wizard'],[]);
  if(field.length===3&&at('backup',4)&&at('dormouse',4)&&at('wizard',4)&&at('lingu',16)&&at('hare',2)&&free('hare'))add('lingu-spent-tail',[
    R.link('splash',['wizard','dormouse']),R.a('hare','hand',0,[R.select(['dormouse','grave'])],[4]),
    R.a('splash','monster',0,[R.select(['wizard','grave'])],[3]),R.link('transcode',['splash','wizard']),
    R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),R.link('binder',['splash','hare'],1),R.binderSet(),
    ...end(['transcode','binder','backup']),
  ]);
  if(field.length===4&&at('lingu',4)&&at('backup',4)&&at('dormouse',4)&&at('wizard',4)&&at('hare',2)&&free('hare'))add('lingu-retained-tail',[
    R.link('splash',['lingu','wizard']),R.a('splash','monster',0,[R.select(['wizard','grave'])],[0]),
    R.link('transcode',['splash','wizard']),R.a('transcode','monster',0,[R.select(['lingu','grave'])],[1]),
    R.link('binder',['lingu','dormouse','backup'],1),R.a('hare','hand',0,[R.select(['dormouse','grave'])],[4]),R.binderSet(),
    ...end(['transcode','binder','hare']),
  ]);
  if(field.length===4&&(['decoder','backup','cat','wizard'] as const).every(k=>at(k,4))&&free('decoder')&&free('ransom')){
    const right=field.some(c=>c.code===M.decoder&&c.sequence===6),wizardOnArrow=field.some(c=>c.code===M.wizard&&c.sequence===(right?3:1));
    add('ransom-decoder-shield',[
    R.link('ransom',['decoder','backup','cat']),R.searchSpell('underground'),R.t('decoder','grave',0,[],[0]),
    R.a('underground','hand',0,[R.confirm(true),R.select(['dormouse','deck'])]),R.pawn('dormouse',[1]),
    R.a('dormouse','monster',0,[R.select(['cat','deck'])]),R.pawn('cat',[3]),R.link('splash',['ransom','decoder']),
    R.a('splash','monster',0,[R.select(['backup','grave'])],[0]),R.link('transcode',['splash',wizardOnArrow?'wizard':'dormouse']),
    R.a('transcode','monster',0,[R.select(['ransom','grave'])],[1]),R.link('binder',['ransom','backup','cat'],1),
    R.t('binder','monster',0,[R.select(['ransom','grave'])]),R.t('ransom','banished',2,[R.confirm(false)],[0]),R.binderSet(),
    ...end(['transcode','binder',wizardOnArrow?'dormouse':'wizard']),
  ]);}
  if(field.length===1&&at('dormouse',4)&&free('dormouse')&&!free('dormouse',2)&&at('hare',2)&&free('hare'))add('floated-sleep',[
    R.a('dormouse','monster',0,[R.select(['rabbit','deck'])]),R.pawn('rabbit',[3]),R.rabbitSet(),R.ensureSet('mtp'),
    R.a('mtp','spell',0,[R.select(['dormouse','monster']),R.select(['cat','deck'])]),R.a('hare','hand',0,[R.select(['cat','hand'])],[4]),R.pawn('cat',[1]),
    R.link('wicked',['rabbit','hare']),R.link('decoder',['cat'],2),...(at('backup',2)?[]:[R.searchBackup('rabbit')]),
    R.a('backup','hand',0,[],[0]),...wizardSearch(),R.a('wizard','hand',0,[R.select(['hare','grave'])],[1,4]),...R.accordTail('hare'),
  ]);
  if(!field.length&&at('hare',2)&&at('dormouse',2)&&free('hare')&&free('dormouse')&&free('dormouse',2))add('hand-hare-sleep',[
    R.a('hare','hand',0,[R.select(['dormouse','hand'])],[4]),R.pawn('dormouse',[1]),R.a('dormouse','monster',0,[R.select(['rabbit','deck'])]),R.pawn('rabbit',[3]),
    R.link('wicked',['dormouse','hare']),R.link('decoder',['rabbit'],2),...(at('backup',2)?[]:[R.searchBackup('dormouse')]),
    R.a('backup','hand',0,[],[0]),...wizardSearch(),R.a('wizard','hand',0,[R.select(['hare','grave'])],[1,4]),...R.accordTail('hare'),
  ]);

  // The two Sleep bodies have different physical histories but share their
  // name's once-per-turn counter. Only the unspent banished effect is used.
  if(field.length===1&&at('dormouse',4)&&at('dormouse',2)&&at('hare',2)&&free('hare')&&free('dormouse',2))add('hare-hand-sleep',[
    R.a('hare','hand',0,[R.select(['dormouse','hand'])],[4]),R.pawn('dormouse',[1]),R.link('wicked',['dormouse','hare']),R.link('decoder',['dormouse'],2),
    ...(at('backup',2)?[]:[R.searchBackup('hare'),R.t('hare','banished',2,[R.select(['hare','banished'])])]),
    R.a('backup','hand',0,[],[0]),...wizardSearch(),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[1,4]),...R.accordTail('dormouse'),
  ]);
  // Normal summoning Backup does not need an existing Extra Deck Cyberse.
  // Both bridges leave Transcode's revival arrow free rather than parking
  // Backup there. The single-body route is a genuine generic compromise.
  if(!normalUsed&&at('backup',2)&&free('backup',1)){
    const search=wizardSearch(),pitchBudget=own.filter(c=>c.location===2).length-(at('wizard',2)?2:1);
    if(at('wizard',2)||pitchBudget>=1){
      if(field.length===1&&at('dormouse',4))add('normal-backup-body',[
        {...R.normal('backup'),places:[2]},...search,R.link('decoder',['dormouse']),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[3,4]),
        R.link('splash',['decoder','wizard']),R.a('splash','monster',0,[R.select(['wizard','grave'])],[3]),
        R.link('transcode',['splash','wizard']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),R.link('binder',['splash','dormouse'],1),
        ...setGwc(),...end(['transcode','binder','backup']),
      ]);
      if(!field.length)add('normal-backup-generic',[
        R.normal('backup'),...search,R.link('decoder',['backup']),R.a('wizard','hand',0,[R.select(['backup','grave'])],[0,4]),
        R.link('splash',['decoder','wizard']),R.a('splash','monster',0,[R.select(['wizard','grave'])],[3]),
        R.link('transcode',['splash','wizard']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),
        R.link('accord',['transcode','splash','backup']),R.t('accord','monster',0,[R.select(['transcode','grave'])],[0]),
      ],['accord','transcode'],[]);
    }
  }
  if(!normalUsed&&field.length===1&&at('dormouse',4)&&at('mtp',8)&&free('mtp')){
    for(const low of ['maxx','ash'] as const)if(at(low,2))add('normal-low-ransom-'+low,[
      R.normal(low),R.link('almiraj',[low]),R.link('splash',['almiraj','dormouse']),R.a('splash','monster',0,[R.select(['dormouse','grave'])],[0]),
      R.link('ransom',['splash','dormouse']),R.searchSpell('mirror'),R.a('mtp','spell',0,[R.select(['ransom','monster']),R.select(['hare','deck'])]),
      R.t('ransom','banished',2,[R.confirm(true),R.select(['cat','deck'])],[0]),R.pawn('cat',[3]),R.a('hare','hand',0,[R.select(['mtp','grave'])],[4]),
      R.link('wicked',['ransom','hare']),R.link('decoder',['cat'],2),R.searchBackup('hare'),R.t('hare','banished',2,[R.select(['hare','banished'])]),
      R.a('backup','hand',0,[],[0]),R.backupSearch('mirror'),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[1,4]),...R.accordTail('dormouse'),
    ]);
  }
  // Trap negation does not undo a paid banish. White Rabbit's trigger remains
  // separate; use a real spare Maliss pawn as Backup's discard/revival body.
  const pendingRabbit=!field.length&&at('rabbit',32)&&free('rabbit',2),floatedRabbit=field.length===1&&at('rabbit',4)&&!free('rabbit',2);
  if((pendingRabbit||floatedRabbit)&&at('backup',2)){
    const trap=at('mtp',16)?'mtp':at('tb',16)?'tb':null;
    const spare=(['rabbit','cat','dormouse','hare'] as const).find(k=>at(k,2));
    if(trap&&spare)add(floatedRabbit?'rabbit-trap-cost-floated':'rabbit-trap-cost',[
      ...(pendingRabbit?[R.pawn('rabbit')]:[]),R.link('decoder',['rabbit']),R.a('backup','hand',0,[],[0]),R.t('backup','monster',1,[R.select(['hare','deck']),R.select([spare,'hand'])]),
      R.link('splash',['decoder','backup']),R.a('splash','monster',0,[R.select([spare,'grave'])],[0]),R.link('ransom',['splash',spare]),
      R.searchSpell('underground'),R.a('underground','hand',0,[R.confirm(true),R.select(['dormouse','deck'])]),R.pawn('dormouse'),
      R.a('dormouse','monster',0,[R.select(['cat','deck'])]),R.pawn('cat',[3]),R.a('hare','hand',0,[R.select([trap,'grave'])],[4]),
      R.link('transcode',['ransom','dormouse','cat']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),R.link('binder',['splash','hare'],1),
      R.t('binder','monster',0,[R.select(['ransom','grave'])]),R.t('ransom','banished',2,[R.confirm(false)],[0]),...setGwc(),...end(),
    ]);
  }
  // A stranded Hare can be a Link-1, enabling Backup and Wizard. Cat is an
  // actual hand discard, not an assumed graveyard resource.
  if(field.length===1&&at('hare',4)&&at('backup',2)&&at('cat',2)){
    const target=at('wizard',2)?(['hare','dormouse','rabbit','cat'] as const).find(k=>at(k,1)):at('wizard',1)?'wizard':null;
    if(target)add('stranded-hare-wizard',[
      R.link('decoder',['hare']),R.a('backup','hand',0,[],[0]),R.t('backup','monster',1,[R.select([target,'deck']),R.select(['cat','hand'])]),
      R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),R.link('hearts',['decoder','backup','cat']),R.t('decoder','grave',0,[],[0]),
      R.link('splash',['hearts','decoder']),R.a('splash','monster',0,[R.select(['cat','grave'])],[0]),R.link('ransom',['splash','cat']),R.searchSpell('underground'),
      R.a('underground','hand',0,[R.confirm(true),R.select(['dormouse','deck'])]),R.pawn('dormouse'),R.a('dormouse','monster',0,[R.select(['cat','deck'])]),R.pawn('cat',[4]),
      R.link('transcode',['ransom','wizard','dormouse']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),R.link('binder',['splash','cat'],1),
      R.t('binder','monster',0,[R.select(['ransom','grave'])]),R.t('ransom','banished',2,[R.confirm(false)],[0]),...setGwc(),...end(),
    ]);
  }
  // Restart without a normal summon. MTP searches the pawn Hare needs to
  // banish, rather than automatically searching another Hare.
  if(!field.length&&at('hare',2)&&free('hare')&&free('underground')&&free('rabbit',2)&&free('rabbit')&&free('mtp')&&free('dormouse',2)&&free('dormouse')){
    const entry=at('underground',2)?'underground':at('terraforming',2)&&free('terraforming')?'terraforming':null;
    const searchPawn=at('dormouse',1)?'dormouse':at('dormouse',2)?(['hare','cat','rabbit'] as const).find(k=>at(k,1)):null;
    const spare=own.filter(c=>c.location===2).length-2-Number(at('backup',2))-Number(at('wizard',2));
    if(entry&&searchPawn&&(at('wizard',2)||spare>=1))add('field-hare-restart',[
      ...(entry==='terraforming'?[R.a('terraforming','hand',0,[R.select(['underground','deck'])])]:[]),
      R.a('underground','hand',0,[R.confirm(true),R.select(['rabbit','deck'])]),R.pawn('rabbit'),R.rabbitSet(),R.ensureSet('mtp'),
      R.a('mtp','spell',0,[R.select(['rabbit','monster']),R.select([searchPawn,'deck'])]),R.a('hare','hand',0,[R.select(['dormouse','hand'])],[4]),R.pawn('dormouse'),
      R.a('dormouse','monster',0,[R.select(['cat','deck'])]),R.pawn('cat',[3]),R.link('wicked',['dormouse','cat']),R.link('decoder',['hare'],2),
      ...(at('backup',2)?[]:[R.searchBackup('dormouse')]),R.a('backup','hand',0,[],[0]),...wizardSearch(),
      R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),...R.accordTail('cat'),
    ]);
  }
  return out;
}
