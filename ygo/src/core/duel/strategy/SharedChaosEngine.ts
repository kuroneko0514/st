import { graveInterruptionTargetValue, type UtilityCard, type UtilityFrame } from './SharedUtilityPolicy.ts';
import { publicFieldRemovalValue } from './SharedOpponentEvaluation.ts';

export const CHAOS = {lubellion:32731036,magnamhut:33854624,druiswurm:6637331,saronir:60242223,baldrake:72656408,
  creator:90488465,white:99234526,black:61901281,space:99266988,regained:34090915,beast:32756828,seyfert:15381421,diabolos:50383626,emperor:4538826,levianeer:55878038,melody:48800175,ravine:62265044,atum:27337596,seals:24361622,romulus:11969228,vampire:73082255,harbinger:63767246} as const;
const bystials: number[] = [CHAOS.magnamhut,CHAOS.druiswurm,CHAOS.saronir,CHAOS.baldrake];
export type ChaosPlan = {drawLocked:boolean;allowSpecialSummons?:boolean;discardValue?:(c:UtilityCard)=>number;ownBanishValue:(c:UtilityCard)=>number;revivalValue:(c:UtilityCard)=>number};
export function chaosActivation(c:UtilityCard,n:number,f:UtilityFrame,p:ChaosPlan):number|undefined {
  const C=CHAOS, own=f.cards.filter(x=>x.controller===0), enemy=f.cards.filter(x=>x.controller===1);
  if(p.allowSpecialSummons===false&&(bystials.includes(c.code)&&c.location===2||
    c.code===C.creator||c.code===C.atum||c.code===C.vampire||c.code===C.diabolos&&n===0||
    c.code===C.regained&&c.location===8&&n===1))return -1;
  if(c.code===C.melody)return p.drawLocked?-1:330;
  if(c.code===C.seyfert)return p.drawLocked?-1:315;
  if(c.code===C.diabolos)return n===0?290:enemy.some(x=>x.location===2)&&own.some(x=>x.location===4&&x.attribute===32&&x.code!==C.diabolos)?230:-1;
  if(c.code===C.emperor)return c.location===8?280:enemy.filter(x=>[4,8].includes(x.location)).length>own.filter(x=>[4,8].includes(x.location)).length?280:-1;
  if(c.code===C.levianeer)return enemy.some(x=>[2,4,8].includes(x.location))||own.some(x=>x.location===16&&(x.type??0)&1)?280:-1;
  if(c.code===C.ravine)return c.location===2?320:n===2?310:-1;
  if(c.code===C.seals)return p.allowSpecialSummons===false?-1:c.location===16||n===1?290:enemy.some(x=>[4,8].includes(x.location)&&((x.position??1)&5))?290:-1;
  if(c.code===C.romulus)return n===1?(p.allowSpecialSummons===false?-1:290):p.drawLocked?-1:290;
  if(c.code===C.atum||c.code===C.vampire)return 290;
  if(c.code===C.lubellion)return c.location===2?(p.drawLocked?-1:325):285;
  if(c.code===C.space)return p.drawLocked?-1:c.location===16?260:305;
  if(c.code===C.creator)return 290;
  if(c.code===C.white||c.code===C.black)return p.drawLocked?-1:290;
  if(bystials.includes(c.code)){
    if(c.location===2){
      const threatened=enemy.some(x=>x.location===16&&((x.type??0)&1)!==0&&((x.attribute??0)&48)!==0&&graveInterruptionTargetValue(x,f)>=90);
      const fuel=own.some(x=>x.location===16&&((x.attribute??0)&48)&&p.ownBanishValue(x)>-2000);
      const enemyLightDark=enemy.some(x=>x.location===16&&((x.attribute??0)&48));
      const defensiveWindow=f.turnPlayer===1&&own.filter(x=>x.location===4).length===0&&((f.phase>=8&&f.phase<=128)||f.phase===512||enemy.filter(x=>x.location===4).length>=2)&&(enemyLightDark||own.some(x=>x.location===16&&((x.attribute??0)&48)&&p.ownBanishValue(x)>0));
      return threatened||defensiveWindow||f.turnPlayer===0&&(fuel||enemyLightDark)?295:-1;
    }
    if(c.code===C.druiswurm)return enemy.some(x=>x.location===4&&publicFieldRemovalValue(x,f.enemyUsed,{...f,mode:'send',targeted:true})>=50)?295:-1;
    return 285;
  }
  if(c.code===C.regained){
    if(c.location===2||!((c.position??1)&5))return 320;
    return n===0&&p.drawLocked?-1:285;
  }
  if(c.code===C.beast)return n===1?285:enemy.some(x=>[4,8].includes(x.location))?285:-1;
}
export function chaosSelection(c:UtilityCard,source:number|undefined,hint:number,f:UtilityFrame,p:ChaosPlan):number|undefined {
  const C=CHAOS, own=f.cards.filter(x=>x.controller===0), held=(id:number)=>own.some(x=>x.code===id&&x.location===2);
  if(source===C.melody){
    if(c.location===2)return p.discardValue?.(c)??-100;
    return c.code===C.levianeer&&!held(c.code)?1800:c.code===C.emperor&&!held(c.code)?1600:c.code===C.diabolos&&!held(c.code)?1500:100;
  }
  if(source===C.seyfert)return [2,4].includes(c.location)?c.code===C.seyfert?1600:-1000:c.code===C.white&&!held(c.code)&&own.some(x=>x.location===16&&x.attribute===32)?1800:c.code===C.black&&!held(c.code)&&own.some(x=>x.location===16&&x.attribute===16)?1800:c.code===C.levianeer?1500:1200;
  if(source===C.ravine)return c.location===2?p.discardValue?.(c)??0:c.code===C.lubellion&&!own.some(x=>x.code===c.code&&x.location===16)?1700:c.code===C.diabolos?1600:c.code===C.seyfert?1500:100;
  if(source===C.emperor||source===C.levianeer)return c.controller===1?publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:source===C.emperor?'send':'destroy'}):hint===503?p.ownBanishValue(c):hint===509?p.revivalValue(c):source===C.emperor&&c.location===32?1500:-2000;
  if(source===C.diabolos)return c.code===C.diabolos?-3000:c.code===C.druiswurm?1500:500;
  if(source===C.atum||source===C.seals){
    if(c.controller===1)return publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'return'});
    if(hint===500)return c.code===C.seals?2000:c.code===C.druiswurm?1500:-1000;
    if(c.location===1||c.location===2)return c.code===C.lubellion?1800:c.code===C.magnamhut?1700:c.code===C.druiswurm?1600:500;
    return -1000;
  }
  if(source===C.romulus)return c.location===1?c.code===C.ravine?2000:100:1000;
  if(source===C.vampire)return p.revivalValue(c);
  if(source===C.saronir&&c.location===1)return c.code===C.lubellion?2000:c.code===C.regained?1500:100;
  if(source===C.baldrake&&c.location===4&&c.controller===0)return c.code===C.druiswurm?2000:500;
  if(source===C.lubellion){
    if(c.location===1)return c.code===C.regained?1500:c.code===C.magnamhut&&!held(c.code)?1300:c.code===C.druiswurm?1200:100;
    if(c.location===4)return c.code===C.druiswurm?1000:c.code===C.magnamhut?900:-1000;
  }
  if(bystials.includes(source??0)){
    if(c.controller===1)return c.location===16?graveInterruptionTargetValue(c,f)*10:publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'send',targeted:true});
    if(c.location===16&&hint===503)return p.ownBanishValue(c);
    if(hint===506)return c.code===C.lubellion&&!held(c.code)?1700:c.code===C.druiswurm&&!held(c.code)?1500:100;
    if(hint===509)return p.revivalValue(c);
  }
  if(source===C.space){
    if(c.location===2)return p.discardValue?.(c)??p.ownBanishValue(c);
    if(c.location===1)return (c.code===C.white||c.code===C.black)&&!held(c.code)&&!f.used.has(`summoned:${c.code}`)?1500:
      c.code===C.lubellion&&!held(c.code)?1400:c.code===C.creator?1300:100;
    if(c.location===32)return (c.code===C.white||c.code===C.black?1500:500);
  }
  if((source===C.white||source===C.black)&&c.location===16)return p.ownBanishValue(c);
  if(source===C.creator){
    if(c.location===16)return p.ownBanishValue(c);
    if(c.location===32)return hint===509?p.revivalValue(c):p.revivalValue(c)+(c.controller===0?1000:0);
  }
  if(source===C.regained)return hint===509?p.revivalValue(c):c.controller===0?1000-p.ownBanishValue(c):0;
  if(source===C.beast)return c.controller===1?publicFieldRemovalValue(c,f.enemyUsed,{...f,mode:'destroy',targeted:true}):c.location===16?1000:c.code===C.druiswurm?1500:100;
}
