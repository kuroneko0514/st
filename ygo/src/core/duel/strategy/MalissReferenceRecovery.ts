import {MALISS as M,MALISS_ZONES as Z,malissRecipe as R,type MalissKey,type MalissProgram,type MalissStep} from './MalissReferencePrograms.ts';

export type MalissResource={code:number;controller:number;location:number;position?:number;sequence?:number};
export interface MalissRecoveryContext {cards:MalissResource[];failed:MalissStep;program:MalissProgram;remaining:MalissStep[];used:ReadonlySet<string>}
export const malissEffectKey=(s:MalissStep)=>`${s.card}:${s.effect}`;
export const MALISS_RECOVERY_CATALOG=[
  {id:'funded-search',sourceIds:[],description:'检索失效但实际手牌已持有后续所需卡，继续原模块。'},
  {id:'trap-pawn-cost',sourceIds:[632,796],description:'MTP/TB 除外睡鼠的费用保留；调度三月兔、备援、男巫、地下界、黄金柜或妥协白棋。'},
  {id:'trap-link-cost',sourceIds:[606],description:'MTP 除外红棋后吃康，完成下层检索，再调度红棋复活、猫与备援/男巫。'},
  {id:'starter-negation',sourceIds:[782],description:'睡鼠场上效果被无效后，利用其身体建立额外电子界，再启用备援或男巫。'},
  {id:'rabbit-set-negation',sourceIds:[796],description:'白兔盖陷阱被无效后，以备援、除外入口或白棋妥协场续行。'},
  {id:'tuner-search-negation',sourceIds:[796,819],description:'小男巫/备援检索被无效：手牌补点、无男巫末段、协心两体或白棋妥协。'},
  {id:'ransom-search-negation',sourceIds:[167,606],description:'已有场地或黄金柜时替代检索；仅作弃牌的检索失败时另选真实费用。'},
  {id:'splash-revive-negation',sourceIds:[782],description:'飞溅复活被无效时，手牌男巫提供实际身体与墓地复活。'},
  {id:'binder-set-negation',sourceIds:[796],description:'白棋盖 GWC 被无效时继续做终端，明确减少陷阱终场目标。'},
  {id:'transcode-revive-negation',sourceIds:[796],description:'转码复活被无效后，以未使用除外入口补身体，或保留真实终端。'},
] as const;

/** Compose only reviewed bridges from the actual post-chain resources. No
 * opposing hand/Deck, refunded costs or reset once-per-turn counters. */
export function malissRecoveryCandidates(ctx:MalissRecoveryContext):MalissProgram[]{
  const {failed:f,used}=ctx,cards=ctx.cards.filter(c=>c.controller===0),out:MalissProgram[]=[];
  const at=(k:MalissKey,z:keyof typeof Z)=>cards.some(c=>c.code===M[k]&&c.location===Z[z]&&(z!=='banished'||!!((c.position??1)&5)));
  const unused=(k:MalissKey,e=0)=>!used.has(`${M[k]}:${e}`),field=cards.filter(c=>c.location===4);
  const add=(id:string,steps:MalissStep[],goal:MalissKey[],spells:MalissKey[]=['gwc'])=>out.push(R.make(id,
    id==='trap-recover-backup'?[...new Set([632,...ctx.program.sourceIds])]:ctx.program.sourceIds,[],steps,goal,['根据连锁结束后的己方资源续行，已用次数不重置。'],spells));
  const good=['accord','transcode','binder'] as MalissKey[];
  const setGwc=()=>[R.binderSet(),R.ensureSet('gwc')];
  const finish=()=>[R.link('accord',['transcode','binder','hearts']),R.t('accord','monster',0,[R.select(['transcode','grave'],['binder','grave'])],[0,2]),R.ensureSet('gwc')];
  // A smaller bridge when Wizard was unavailable: reuse Splash and Transcode
  // instead of fabricating the missing fourth monster for the original tail.
  const noWizardTail=(material:MalissKey)=>[
    R.link('hearts',['decoder','backup',material],2),R.t('decoder','grave',0,[],[0]),
    R.link('binder',['wicked','hearts']),R.t('binder','monster',0,[R.select(['hearts','grave'])]),R.t('hearts','banished',1,[],[3]),...setGwc(),
    R.link('splash',['binder','decoder']),R.a('splash','monster',0,[R.select(['hare','grave'])],[0]),
    R.link('transcode',['splash','hare']),R.a('transcode','monster',0,[R.select(['binder','grave'])],[1]),...finish(),
  ];
  const heartsSplashTail=()=>[
    R.link('splash',['hearts','decoder']),R.a('splash','monster',0,[R.select(['rabbit','grave'])],[0]),
    R.a('hare','hand',0,[R.select(['hearts','grave'])],[4]),R.t('hearts','banished',1,[],[3]),
    R.link('transcode',['splash','hare']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),
    R.link('binder',['splash','rabbit'],1),...setGwc(),...finish(),
  ];
  const searchHare=()=>R.t('backup','monster',1,[R.select(['hare','deck']),R.discard()]);

  // Search loss is harmless if the exact next hand action is already funded.
  // Cost-only search cards may be replaced with a genuine spare discard.
  const rest=structuredClone(ctx.remaining),next=rest.find(s=>s.window!=='trigger');
  const searchLost=f.card===M.mtp&&f.effect===0||f.card===M.backup&&f.effect===1||f.card===M.ransom&&f.effect===0||
    f.card===M.wicked&&f.effect===0||f.card===M.rabbit&&f.effect===0||f.card===M.terraforming&&f.effect===0;
  if(searchLost&&next?.from==='hand'&&cards.some(c=>c.code===next.card&&c.location===2)){
    for(const s of rest)if(s.card===M.backup&&s.effect===1&&s.nodes[1]?.op==='select')s.nodes[1]=R.discard();
    const id=[M.mtp,M.tb].includes(f.card as typeof M.mtp)&&next.card===M.hare&&at('dormouse','banished')?(f.card===M.tb?'tb':'mtp')+'-recover-hare':'resume-funded-'+f.card;
    add(id,rest,ctx.program.goal.field.map(c=>Object.keys(M).find(k=>M[k as MalissKey]===c) as MalissKey),
      ctx.program.goal.spells.map(c=>Object.keys(M).find(k=>M[k as MalissKey]===c) as MalissKey));
  }
  if(f.card===M.ransom&&f.effect===0){
    const target=f.nodes.flatMap(n=>n.groups?.[0]??[]).find(s=>s.zone==='deck')?.card;
    if(target&&rest.some(s=>s.card===M.backup&&s.effect===1)&&!rest.some(s=>s.card===target&&s.op==='activate')){
      for(const s of rest)if(s.card===M.backup&&s.effect===1)s.nodes[1]=R.discard();
      add('resume-with-spare-discard',rest,good);
    }else if(next?.card===M.underground&&at('gold','hand')&&unused('gold')){
      const n=rest.indexOf(next);rest[n]=R.a('gold','hand',0,next.nodes.filter(n=>n.op!=='confirm'));
      add('ransom-recover-gold',rest,ctx.program.goal.field.map(c=>Object.keys(M).find(k=>M[k as MalissKey]===c) as MalissKey));
    }
  }
  const trap=f.card===M.tb?'tb':'mtp';
  if([M.mtp,M.tb].includes(f.card as typeof M.mtp)&&at('dormouse','banished')&&unused('dormouse',2)&&at('rabbit','monster')&&field.length===1&&at(trap,'grave')){
    const revive=R.pawn('dormouse');
    if(at('hare','hand')&&unused('hare')){
      const tail=R.dormouseLine().slice(7);tail[0].nodes=[R.select([trap,'grave'])];add(trap+'-recover-hare',[revive,...tail],good);
    }
    if(at('backup','hand')&&unused('backup'))add('trap-recover-backup',[
      revive,R.link('decoder',['dormouse']),R.a('backup','hand',0,[],[0]),searchHare(),
      R.link('hearts',['decoder','backup','rabbit']),R.t('decoder','grave',0,[],[0]),...heartsSplashTail(),
    ],good);
    if(at('wizard','hand')&&unused('wizard'))add('trap-recover-wizard',[
      revive,R.link('wicked',['dormouse','rabbit']),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[0,4]),
      R.link('decoder',['wizard'],2),R.searchBackup('rabbit'),R.a('backup','hand',0,[],[4]),searchHare(),
      R.a('hare','hand',0,[R.select([trap,'grave'])],[1]),...R.accordTail('dormouse','hare'),
    ],good);
    for(const entry of ['underground','gold'] as const)if(at(entry,'hand')&&unused(entry))add(trap+'-recover-'+entry,[
      revive,R.a(entry,'hand',0,[...(entry==='underground'?[R.confirm(true)]:[]),R.select(['cat','deck'])]),R.pawn('cat',[4]),
      R.link('wicked',['dormouse','cat']),R.link('decoder',['rabbit'],2),R.searchBackup('dormouse'),
      R.a('backup','hand',0,[],[0]),R.backupSearch(),R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),...R.accordTail('cat'),
    ],good);
    add(trap+'-recover-binder',[revive,R.link('splash',['dormouse','rabbit']),R.a('splash','monster',0,[R.select(['rabbit','grave'])]),R.link('binder',['splash','rabbit']),...setGwc()],['binder']);
  }
  // A negated starter can become an Extra Deck Cyberse, enabling Backup or
  // Wizard. Its spent field effect is not attempted again after revival.
  if(f.card===M.dormouse&&f.effect===0&&field.length===1&&at('dormouse','monster')){
    if(at('backup','hand')&&unused('backup')){
      const tail=R.backupLine('ash').slice(2);tail[2]=R.link('splash',['decoder','backup']);
      add('starter-recover-backup',[R.link('decoder',['dormouse']),...tail],['firewall','transcode']);
    }
    if(at('wizard','hand')&&unused('wizard'))add('starter-recover-wizard',[
      R.link('decoder',['dormouse']),R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[0,4]),
      R.link('splash',['decoder','wizard']),R.a('splash','monster',0,[R.select(['wizard','grave'])]),R.link('ransom',['splash','dormouse','wizard']),
      R.searchSpell('underground'),...R.backupLine('ash').slice(8),
    ],['firewall','transcode']);
    for(const entry of ['underground','gold'] as const)if(at(entry,'hand')&&unused(entry))add('starter-recover-'+entry,[
      R.a(entry,'hand',0,[...(entry==='underground'?[R.confirm(true)]:[]),R.select(['rabbit','deck'])]),R.pawn('rabbit'),R.rabbitSet(),R.ensureSet('mtp'),
      R.a('mtp','spell',0,[R.select(['dormouse','monster']),R.select(['hare','deck'])]),R.pawn('dormouse'),...R.dormouseLine().slice(7),
    ],good);
  }
  if(f.card===M.rabbit&&f.effect===0&&field.length===2&&at('dormouse','monster')&&at('rabbit','monster')){
    if(at('backup','hand')&&unused('backup'))add('rabbit-recover-backup',[
      R.link('decoder',['dormouse']),R.a('backup','hand',0,[],[0]),searchHare(),
      R.link('hearts',['decoder','backup','rabbit']),R.t('decoder','grave',0,[],[0]),...heartsSplashTail(),
    ],good);
    for(const entry of ['underground','gold'] as const)if(at(entry,'hand')&&unused(entry))add('rabbit-recover-'+entry,[
      R.a(entry,'hand',0,[...(entry==='underground'?[R.confirm(true)]:[]),R.select(['cat','deck'])]),R.pawn('cat',[4]),
      R.link('wicked',['dormouse','cat']),R.link('decoder',['rabbit'],2),R.searchBackup('dormouse'),
      R.a('backup','hand',0,[],[0]),R.backupSearch(),R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),...R.accordTail('cat'),
    ],good);
    add('rabbit-compromise-binder',[R.link('splash',['dormouse','rabbit']),R.a('splash','monster',0,[R.select(['rabbit','grave'])]),R.link('binder',['splash','rabbit']),...setGwc()],['binder']);
  }
  if([M.mtp,M.tb].includes(f.card as typeof M.mtp)&&at('ransom','banished')&&unused('ransom',2)&&field.length===0){
    const prefix=[R.t('ransom','banished',2,[R.confirm(true),R.select(['cat','deck'])],[0]),R.pawn('cat',[4])];
    const end=[R.link('transcode',['wicked','wizard']),R.a('transcode','monster',0,[R.select(['splash','grave'])],[1]),
      R.link('binder',['splash','cat'],1),...setGwc(),R.link('accord',['transcode','binder','backup']),
      R.t('accord','monster',0,[R.select(['transcode','grave'],['binder','grave'])],[0,2]),R.ensureSet('gwc')];
    if(at('backup','hand')&&unused('backup'))add('ransom-cost-recover-backup',[
      ...structuredClone(prefix),R.link('wicked',['ransom','cat']),R.a('backup','hand',0,[],[0]),R.backupSearch(),
      R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),...structuredClone(end),
    ],good);
    if(at('wizard','hand')&&unused('wizard'))add('ransom-cost-recover-wizard',[
      ...structuredClone(prefix),R.link('wicked',['ransom','cat']),R.a('wizard','hand',0,[R.select(['cat','grave'])],[1,4]),
      R.searchBackup('ransom'),R.a('backup','hand',0,[],[0]),...structuredClone(end),
    ],good);
    add('ransom-cost-compromise',structuredClone(prefix),['ransom','cat'],[]);
  }
  if(at('wicked','monster')&&at('decoder','monster')&&at('hare','grave')){
    if(f.card===M.wicked&&at('backup','hand')&&unused('backup'))add('wicked-recover-backup',[
      R.a('backup','hand',0,[],[0]),R.backupSearch(),R.a('wizard','hand',0,[R.select(['hare','grave'])],[1,4]),...R.accordTail('hare'),
    ],good);
    if(f.card===M.wicked&&at('wizard','hand')&&unused('wizard')){
      const tail=noWizardTail('hare');tail[0]=R.link('hearts',['decoder','wizard','hare'],2);
      add('wicked-recover-wizard',[R.a('wizard','hand',0,[R.select(['hare','grave'])],[1,4]),...tail],good);
    }
    if(at('backup','monster')){
      for(const entry of ['underground','gold'] as const)if(at(entry,'hand')&&unused(entry))add('search-recover-'+entry,[
        R.a(entry,'hand',0,[...(entry==='underground'?[R.confirm(true)]:[]),R.select(['cat','deck'])]),R.pawn('cat',[4]),...noWizardTail('cat'),
      ],good);
      add('search-compromise-accord',[
        R.link('transcode',['wicked','decoder']),R.a('transcode','monster',0,[R.select(['wicked','grave'])],[1]),
        R.link('accord',['transcode','wicked','backup']),R.t('accord','monster',0,[R.select(['transcode','grave'])],[0]),
      ],['accord','transcode'],[]);
    }else add('wicked-compromise-binder',[
      R.link('splash',['wicked','decoder']),R.a('splash','monster',0,[R.select(['hare','grave'])]),R.link('binder',['splash','hare']),...setGwc(),
    ],['binder']);
  }
  if(f.card===M.splash&&field.length===1&&at('splash','monster')&&at('dormouse','grave')&&at('wizard','hand')&&unused('wizard'))add('splash-recover-wizard',[
    R.a('wizard','hand',0,[R.select(['dormouse','grave'])],[0,4]),R.link('ransom',['splash','dormouse','wizard']),R.searchSpell('underground'),...R.backupLine('ash').slice(8),
  ],['firewall','transcode']);
  if(f.card===M.binder&&f.effect===1){
    const funded=at('gwc','hand')||at('gwc','spell');
    add('binder-recover-'+(funded?'held-trap':'without-trap'),structuredClone(ctx.remaining).filter(s=>funded||!(s.card===M.gwc&&s.op==='set_spell')),
      ctx.program.goal.field.map(c=>Object.keys(M).find(k=>M[k as MalissKey]===c) as MalissKey),funded?['gwc']:[]);
  }
  if(f.card===M.transcode&&f.effect===0&&at('transcode','monster')&&at('hearts','monster')&&at('binder','grave')){
    for(const entry of ['underground','gold'] as const)if(at(entry,'hand')&&unused(entry)&&unused('cat',2))add('transcode-recover-'+entry,[
      R.a(entry,'hand',0,[...(entry==='underground'?[R.confirm(true)]:[]),R.select(['cat','deck'])]),R.pawn('cat',[4]),
      R.link('accord',['transcode','hearts','cat']),R.t('accord','monster',0,[R.select(['transcode','grave'],['binder','grave'])],[0,2]),R.ensureSet('gwc'),
    ],good);
  }
  // Preserve a real existing terminal when the reviewed larger board no
  // longer fits. Never label this as completion of the original goal.
  const terminals=(['accord','binder','hearts','firewall','transcode'] as MalissKey[]).filter(k=>at(k,'monster'));
  if(terminals.some(k=>k!=='transcode'))add('preserve-current-terminal',[],terminals,at('gwc','spell')?['gwc']:[]);
  return out;
}
