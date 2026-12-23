import { fiendsmithPolicy } from './FiendsmithPolicy.ts';
import { assessPublicEffect, publicNegationTargetValue } from './SharedPublicEffects.ts';
import { publicFieldRemovalValue, publicGraveRemovalValue } from './SharedOpponentEvaluation.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

export const RYZEAL_VARIANTS = {
  star:84433129, palm:61116514, hole:33787730,
  utopia:84013237, utopiaDouble:62517849, doubleChance:94770493,
  gryphon:60268386, leo:82293134, whale:97662494, heraldry:61314842,
  patriarch:23649496, herald:2407234, shatter:31086840, dark:77571454,
  ame:13332685, saji:18176525, murakumo:19899073, aramasa:40543231,
  kusanagi:82782870, prayers:45171524, ritual:81560239, imps:11398059,
  sera:73639099, mantis:82738277, myrmeleo:91812341, dionaea:45803070,
  vesiculo:28868394, nepenthes:28201945, arachnocampa:75416738, holeutea:74577599,
  pinguicula:1688285, rafflesia:6511113, atypus:48183890,
  nightmare:29616929, gravedigger:31548215, shade:98827725, parallel:71278040,
} as const;
const V = RYZEAL_VARIANTS;
const trapMonsters = new Set<number>([V.mantis,V.myrmeleo,V.dionaea,V.vesiculo,V.nepenthes,V.arachnocampa]);
const heraldMonsters = new Set<number>([V.gryphon,V.leo,V.whale]);
const ritualBodies = new Set<number>([V.ame,V.murakumo]);
const ritualTributes = new Set<number>([V.saji,V.aramasa,V.kusanagi]);
type Card = UtilityCard & { description?:number; level?:number; rank?:number; overlays?:number[] };
type Context = { drawLocked:boolean; summonPressure:boolean; rankFourLocked:boolean; normalUsed:boolean; fusion:number;
  ameUsed?:boolean; canExtend?:boolean; taxed?:(source:'hand'|'deck'|'grave'|'extra'|'field')=>boolean };

/** Each engine owns its native costs and follow-up selections. Restrictions are
 * checked before spending resources; native offers remain the legality authority. */
export function ryzealVariantPolicy(frame:UtilityFrame, context:Context) {
  const own=frame.cards.filter(c=>c.controller===0) as Card[];
  const enemy=frame.cards.filter(c=>c.controller===1) as Card[];
  const has=(code:number,location:number)=>own.some(c=>c.code===code&&c.location===location);
  const field=own.filter(c=>c.location===4&&(c.position??1)&5);
  const hand=own.filter(c=>c.location===2);
  const grave=own.filter(c=>c.location===16);
  const ours=frame.turnPlayer===0;
  const top=frame.chains.at(-1);
  const threat=top?.owner===1&&!top.disabled?assessPublicEffect(top,{...frame}).priority:0;
  const removal=(c:Card)=>publicFieldRemovalValue(c,frame.used,{mode:'destroy',targeted:true,cards:frame.cards,chains:frame.chains});
  const protectedBodies=new Set<number>([34909328,7511613,V.sera,V.murakumo,V.ame,V.dark]);
  const fiend=fiendsmithPolicy(own,frame.turnPlayer,context.rankFourLocked,context.drawLocked,
    context.summonPressure,protectedBodies,enemy,frame.chains);
  const free=field.filter(c=>!protectedBodies.has(c.code));
  const terminal=field.some(c=>[34909328,V.murakumo,V.rafflesia,V.dark,82135803,79559912].includes(c.code as never)&&!((c.status??0)&1));
  const canSummon=(source:'hand'|'deck'|'grave'|'extra'|'field')=>ours&&
    (!(context.taxed?.(source)??context.summonPressure)||context.canExtend===true&&!terminal);
  const canExtend=canSummon('extra');
  const hasRyzealPayoff=has(34909328,4);
  const ownRyzeal=field.some(c=>[8633261,35844557,72238166,34022970,V.star,V.palm].includes(c.code));
  const used=(code:number,effect=0)=>frame.used.has(`${code}:${effect}`);
  // A stranded Palm/Node is not a reason to decline the available Traptrix route.
  const ryzealBodies=own.filter(c=>[2,4,16].includes(c.location)&&[8633261,35844557,72238166,34022970,V.star].includes(c.code));
  const ryzealContinuation=hand.some(c=>!used(c.code)&&(
    c.code===8633261&&hand.length>1||c.code===34022970&&own.some(x=>x.location===64&&x.rank===4)||
    c.code===35844557&&own.some(x=>[4,16].includes(x.location)&&[8633261,35844557,72238166,34022970,V.star,V.palm,7511613,34909328].includes(x.code))||
    c.code===72238166&&own.some(x=>[4,16].includes(x.location)&&((x.type??0)&0x800000))||
    c.code===V.palm&&ryzealBodies.some(x=>x.location===2||x.location===16)));
  const useTrapLock=hasRyzealPayoff||!ownRyzeal&&!ryzealContinuation;
  const reserveRyzealMaterials=!hasRyzealPayoff&&has(34909328,64)&&
    (ownRyzeal||ryzealContinuation);
  const heraldFollowup=field.some(c=>heraldMonsters.has(c.code))||
    !context.normalUsed&&(hand.some(c=>heraldMonsters.has(c.code)&&c.code!==V.gryphon)||
      !context.drawLocked&&has(V.leo,1)&&has(V.whale,1))||
    has(V.heraldry,2)&&grave.some(c=>heraldMonsters.has(c.code));
  const mitsuSearch=(c:Card)=>c.code===V.ritual&&!has(V.ritual,2)?350:
    c.code===V.ame&&!context.ameUsed&&!has(V.ame,2)&&!has(V.ame,4)?330:
    c.code===V.murakumo&&!has(V.murakumo,4)?310:
    c.code===V.prayers&&!has(V.prayers,2)?290:
    c.code===V.saji&&!used(V.saji)?250:c.code===V.aramasa&&!used(V.aramasa)?240:80;
  const trapSearch=(c:Card)=>c.code===V.holeutea&&!used(V.holeutea)&&!has(V.holeutea,8)?330:
    c.code===V.arachnocampa&&useTrapLock&&!has(V.arachnocampa,2)?300:
    c.code===V.vesiculo&&has(V.holeutea,8)?270:
    c.code===V.dionaea&&grave.some(x=>trapMonsters.has(x.code))?250:
    c.code===V.gravedigger?230:c.code===V.nightmare?200:c.code===V.myrmeleo?180:100;
  const palmFuel = (c: Card) => c.controller===0 && [1,2].includes(c.location) && c.level===4;
  const boost = (c: Card) => c.code===V.palm && !used(V.palm,1) && !((c.status??0)&1)
    ? Math.max(0,...own.filter(palmFuel).map(x=>x.attack??0)) : 0;
  return {
    palmFuel,
    boost,
    activation(c:Card):number|undefined {
      const id=c.code,effect=(c.description??id*16)-id*16;
      const f=fiend.activation(c);if(f!==undefined)return f;
      if(id===V.star)return 172; // Sets from Deck; Droll does not prohibit this.
      if(id===V.palm)return frame.phase>=16&&frame.phase<=64&&boost(c)>0?178:-1;
      if(id===V.hole)return c.location===16?canExtend&&free.filter(c=>c.level===4).length>=2?130:-1:
        enemy.some(x=>[4,8].includes(x.location)&&removal(x)>=70)&&(threat>=60||ours||frame.phase>=8)?186:-1;
      if(id===V.gryphon)return canExtend&&!reserveRyzealMaterials&&(!hasRyzealPayoff||heraldFollowup)?180:-1;
      if(id===V.leo)return context.drawLocked?-1:175;
      if(id===V.whale)return c.location===16?canExtend?153:-1:context.drawLocked?-1:160;
      if(id===V.heraldry)return canExtend?156:-1;
      if(id===V.patriarch)return c.location===16?177:enemy.some(x=>enemy.some(y=>x!==y&&x.code===y.code&&x.location===4&&y.location===4))?175:-1;
      if(id===V.herald)return -1; // Native compulsory summon trigger is still answered.
      if(id===V.shatter)return threat>=60||!ours&&frame.phase>=8?190:-1;
      if(id===V.dark)return threat>=60&&top?.location===4&&enemy.some(x=>x.location===4&&x.sequence===top.sequence&&x.code===top.card&&!((x.status??0)&1))||
        ours&&enemy.some(x=>x.location===4&&!((x.status??0)&1)&&publicNegationTargetValue(x,{cards:frame.cards})>=90)?190:-1;
      if(id===V.ame)return c.location===2?canSummon('deck')&&!context.ameUsed&&has(V.saji,1)&&!used(V.saji)?168:-1:context.drawLocked?-1:177;
      if(id===V.murakumo)return effect===1?threat>=70?199:-1:effect===0?enemy.some(x=>x.location===4)?198:-1:context.drawLocked?-1:177;
      if(ritualTributes.has(id))return c.description===96?185:context.drawLocked?-1:177;
      if(id===V.ritual)return canSummon(hand.some(x=>ritualBodies.has(x.code))?'hand':'deck')?169:-1;
      if(id===V.prayers){
        const hasDeck=own.some(x=>x.location===1);
        const canSearch=!context.drawLocked&&(!hasDeck||own.some(x=>x.location===1&&(ritualTributes.has(x.code)||ritualBodies.has(x.code))));
        return ours&&(canSearch||frame.lp[0]>800&&canSummon('grave')&&grave.some(x=>ritualTributes.has(x.code)))?165:-1;
      }
      if(id===V.imps)return context.drawLocked?-1:165;
      if(id===V.sera)return 178;
      if(id===V.mantis)return effect===1?has(V.sera,4)&&!used(V.sera,1)?170:-1:context.drawLocked?-1:178;
      if(id===V.myrmeleo)return effect===1?enemy.some(x=>x.location===8)?178:-1:context.drawLocked?-1:178;
      if(id===V.dionaea)return 177;
      if(id===V.nepenthes)return 176;
      if(id===V.vesiculo)return c.location===16?160:canExtend&&own.some(x=>x.location===8&&x.code===V.holeutea)?151:-1;
      if(id===V.arachnocampa){
        const seraFirst=!context.rankFourLocked&&has(V.sera,64)&&!has(V.sera,4)&&field.some(x=>trapMonsters.has(x.code));
        return canSummon('hand')&&useTrapLock&&!seraFirst?152:-1;
      }
      if(id===V.parallel)return canSummon(c.location===2?'hand':'deck')?180:-1;
      if(id===V.holeutea||id===V.shade)return canSummon(c.location===16?'grave':'field')||!ours&&has(V.sera,4)?169:-1;
      if(id===V.pinguicula)return effect===1?174:context.drawLocked?-1:167;
      if(id===V.rafflesia||id===V.gravedigger||id===V.nightmare)return threat>=60?201:-1;
      if(id===V.atypus)return enemy.some(x=>[4,8].includes(x.location)&&removal(x)>=70)?179:-1;
    },
    normal(c:Card):number|undefined {
      const f=fiend.normal(c);if(f!==undefined&&!context.rankFourLocked)return f;
      if(!ours)return;
      // Normal summoning a lone Gryphon spends next turn's hand-to-Leo engine.
      // Keep it unless it completes materials now or adds clear lethal damage.
      if(c.code===V.gryphon&&!used(V.gryphon)&&has(V.leo,1)&&has(V.whale,1)&&!field.some(x=>x.level===4)) {
        const directLethal=frame.turn>1&&frame.phase<8&&!enemy.some(x=>x.location===4)&&
          (c.attack??0)+field.filter(x=>(x.position??1)&1).reduce((sum,x)=>sum+(x.attack??0),0)>=frame.lp[1];
        if(!directLethal)return -1;
      }
      if(c.code===V.saji)return !context.drawLocked&&!used(V.saji)?166:105;
      if(c.code===V.aramasa)return !context.drawLocked&&!used(V.aramasa)?162:104;
      if(c.code===V.kusanagi)return grave.some(x=>ritualBodies.has(x.code)||x.code===V.ritual)?154:103;
      if(trapMonsters.has(c.code))return !context.rankFourLocked&&has(V.sera,64)?165:
        c.code===V.myrmeleo&&!context.drawLocked?150:120;
      if(heraldMonsters.has(c.code))return c.code===V.whale&&!context.drawLocked?(reserveRyzealMaterials?120:152):field.some(x=>heraldMonsters.has(x.code))?139:101;
      if(c.code===V.star)return 110;
    },
    special(c:Card):number|undefined {
      const f=fiend.special(c);if(f!==undefined)return f;
      if(!canSummon(c.location===2?'hand':'extra'))return;
      if(c.code===V.star)return 157;
      if(c.code===V.palm)return free.filter(x=>x.level===4).length%2===1?151:-1;
      if(c.code===V.sera)return !has(V.sera,4)?182:-1;
      if(c.code===V.pinguicula)return !used(V.pinguicula)&&!context.drawLocked&&!has(V.pinguicula,4)?154:-1;
      if(c.code===V.rafflesia)return !has(V.rafflesia,4)?has(V.sera,4)?151:119:-1;
      if(c.code===V.atypus)return frame.turn>1&&enemy.some(x=>x.location===4)&&field.length>=3?143:-1;
      if(c.code===V.imps)return !context.drawLocked&&!used(V.imps)&&!has(V.imps,4)&&!has(V.murakumo,4)?158:-1;
      if(c.code===V.herald)return !hasRyzealPayoff&&has(V.shatter,64)?172:-1;
      if(c.code===V.shatter)return 178;
      if(c.code===V.dark)return 179;
      if(c.code===V.patriarch)return !has(V.patriarch,4)&&!hasRyzealPayoff?140:-1;
    },
    selection(source:number|undefined,c:Card,hint:number):number|undefined {
      const f=fiend.selection(source,c,hint,context.fusion);if(f!==undefined)return f;
      if(source===V.hole&&c.controller===1)return removal(c);
      if(source===V.palm)return palmFuel(c)?(c.attack??0)/10+
        (c.location===1?35:0)+([V.leo,V.whale].includes(c.code as never)?30:0):c.location===16?220:-1000;
      if(source===V.star){
        if(c.location===1)return c.code===6798031&&!has(6798031,8)?330:c.code===V.hole?280:200;
        if(c.location===4)return (c.overlays?.length??0)*40-(c.code===34909328?120:0);
      }
      if(source===V.gryphon)return c.code===V.leo&&!used(V.leo)?350:c.code===V.whale?300:50;
      if(source===V.leo)return c.code===V.gryphon&&!has(V.gryphon,2)&&!used(V.gryphon)?350:c.code===V.whale?280:120;
      if(source===V.whale)return c.location===2?c.code===V.leo?350:c.code===V.whale?220:c.code===V.gryphon?-100:100:c.code===V.heraldry?300:150;
      if(source===V.patriarch)return c.location===1?c.code===V.leo&&!used(V.leo)?350:c.code===V.whale?300:200:undefined;
      if(source===V.heraldry&&c.location===64)return c.code===V.herald?(hasRyzealPayoff?-100:350):c.code===V.patriarch?300:c.code===V.shatter?400:150;
      if(source===V.shatter||source===V.dark)return c.controller===1?
        source===V.dark?publicNegationTargetValue(c,{cards:frame.cards})+
          (top?.owner===1&&top.location===4&&top.sequence===c.sequence&&top.card===c.code?300:0):removal(c):c.code===V.dark?300:20;
      if(source===V.ame&&hint===509&&c.location===1)return c.code===V.saji&&!used(V.saji)?400:c.code===V.aramasa?350:100;
      if([V.ame,V.ritual,V.prayers].some(id=>source===id)&&hint===500)
        return c.controller===1?500:ritualTributes.has(c.code)?300:c.code===V.ame?280:c.code===V.murakumo?260:-100;
      if(source===V.ritual&&hint===509)return c.code===V.murakumo&&!has(V.murakumo,4)?400:c.code===V.ame?300:100;
      if(source!==undefined&&[V.ame,V.murakumo,V.saji,V.aramasa,V.kusanagi,V.prayers,V.imps].includes(source as never))
        return mitsuSearch(c);
      if(source===V.sera&&hint===509)return c.code===V.myrmeleo&&enemy.some(x=>x.location===8)?400:
        c.code===V.dionaea&&grave.some(x=>[V.holeutea,V.gravedigger,V.nightmare].includes(x.code as never))?350:c.code===V.mantis?280:trapSearch(c);
      if(source===V.myrmeleo&&c.controller===1)return removal(c);
      if(source===V.atypus)return c.controller===1?removal(c):100;
      if(source===V.pinguicula&&c.controller===1)return publicGraveRemovalValue(c,{cards:frame.cards});
      if(source===V.rafflesia&&c.location===1)return c.code===V.gravedigger&&top?.location!==4?350:c.code===V.nightmare?300:200;
      if(source===V.holeutea&&c.location===2)return c.code===V.holeutea?350:c.code===V.nightmare?300:c.code===V.gravedigger?250:100;
      if(source===V.vesiculo&&c.location===8)return c.code===V.holeutea?400:20;
      if(source===V.sera&&c.location===4)return trapMonsters.has(c.code)?250:0;
      if(source!==undefined&&[...trapMonsters,V.sera,V.holeutea,V.pinguicula,V.nepenthes].includes(source))return trapSearch(c);
      if(source===V.parallel)return c.code===V.parallel?300:0;
    },
    option(source:number|undefined,description:number):number|undefined {
      if(source===V.ritual){
        const deckPayoff=has(V.murakumo,1)&&(has(V.ame,2)||has(V.ame,4));
        return description===V.ritual*16+(deckPayoff?1:2)?300:200;
      }
      if(source===V.nepenthes)return description===1?200:100;
    },
    yesNo(source:number|undefined,description:number):boolean|undefined {
      if(source===V.prayers){
        const effect=description-V.prayers*16;
        if(effect===1)return frame.lp[0]>800&&([...hand,...field].some(c=>ritualTributes.has(c.code))||field.some(c=>c.code===V.ame));
        if(effect===2)return !context.drawLocked;
        if(effect===3||effect===4)return (canSummon('hand')||canSummon('grave'))&&frame.lp[0]>800;
      }
    },
  };
}
