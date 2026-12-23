import {choosePublicCounter} from './SharedPublicEffects.ts';
import type {UtilityCard,UtilityFrame} from './SharedUtilityPolicy.ts';

export const CYBERSE={circular:36521307,sigma:27182739,diameter:17946349,nabla:53577438,formula:14025912,superfactorial:87804365,alembertian:85692042,laplacian:88021907,splash:59859086,transcode:46947713,heatsoul:61245672,access:86066372,update:88093706,parallel:71278040,seahorse:53309998,mining:57160136,buffalo:80794697,dweller:21044178} as const;
export const MATHMECH_BODIES=new Set<number>([CYBERSE.circular,CYBERSE.sigma,CYBERSE.diameter,CYBERSE.nabla,80965043,16360142,52354896,89743495]);
export interface CyberseBudget {extend:boolean;drawLocked:boolean;fireLocked:boolean;normalUsed:boolean;protectedBoard:boolean;ownValue:(c:UtilityCard)=>number}

/** A native subgroup may already be finishable for Alembertian at two names.
 * Keep selecting when the same legal prompt can still reach Laplacian's three. */
export function cyberseNeedsThirdRevival(source:number|undefined,p:{opcode:number;cards?:UtilityCard[];selected?:UtilityCard[];max?:number},f:UtilityFrame):boolean {
  if(source!==CYBERSE.superfactorial||p.opcode!==26||(p.max??3)<3)return false;
  const chosen=p.selected??[],remaining=p.cards??[];
  if(chosen.length>=3||!remaining.length||remaining.some(c=>c.location!==16))return false;
  const names=new Set([...chosen,...remaining].map(c=>c.code));
  return names.size>=3&&f.cards.some(c=>c.controller===0&&c.location===64&&c.code===CYBERSE.laplacian)
    &&f.cards.filter(c=>c.controller===0&&c.location===4&&(c.sequence??0)<5).length<=2;
}
export function cyberseActivation(c:UtilityCard&{description?:number},n:number,f:UtilityFrame,b:CyberseBudget):number|undefined {
  const C=CYBERSE,own=f.cards.filter(x=>x.controller===0),has=(id:number,loc:number)=>own.some(x=>x.code===id&&x.location===loc);
  if(c.description===C.diameter*16+1)return choosePublicCounter(f.chains,[{id:'diameter-granted',card:c.code,value:185,capability:{mode:'effect_chain',negation:'effect',cost:0,flexibility:3,minimumPriority:90}}],f).action==='counter'?185:-1;
  if(c.code===C.circular)return c.location===2?b.extend?285:-1:b.drawLocked?-1:280;
  if(c.code===C.sigma&&c.location===16&&has(C.superfactorial,8)&&new Set(own.filter(x=>x.location===16&&MATHMECH_BODIES.has(x.code)).map(x=>x.code)).size===3)return -1;
  if(c.code===C.sigma||c.code===C.parallel||c.code===C.seahorse)return b.extend?275:-1;
  if(c.code===C.diameter)return 260;
  if(c.code===C.nabla)return b.extend?250:-1;
  if(c.code===C.formula)return b.extend?240:-1;
  if(c.code===C.alembertian)return n<=2?b.drawLocked?-1:275:b.extend&&!b.protectedBoard?230:-1;
  if(c.code===C.superfactorial)return f.turnPlayer===1&&new Set(own.filter(x=>x.location===16&&MATHMECH_BODIES.has(x.code)).map(x=>x.code)).size>=3&&f.cards.some(x=>x.controller===1&&[4,8].includes(x.location))?250:-1;
  if(c.code===C.laplacian)return 260;
  if(c.code===C.splash||c.code===C.transcode)return b.extend?255:-1;
  if(c.code===C.heatsoul)return !b.drawLocked&&f.lp[0]>2000?240:-1;
  if(c.code===C.access)return n===0?260:f.cards.some(x=>x.controller===1&&[4,8].includes(x.location))?255:-1;
  if(c.code===C.update)return 250;
  if(c.code===C.mining)return b.drawLocked?-1:260;
  if(c.code===C.buffalo)return b.drawLocked?-1:260;
  if(c.code===C.dweller)return f.turnPlayer===1?230:-1;
}
export function cyberseExtra(c:UtilityCard,f:UtilityFrame,b:CyberseBudget):number|undefined {
  const C=CYBERSE,has=(id:number,loc:number)=>f.cards.some(x=>x.controller===0&&x.code===id&&x.location===loc);
  if(![C.alembertian,C.laplacian,C.splash,C.transcode,C.heatsoul,C.access,C.update,C.dweller].includes(c.code as never))return;
  if(b.fireLocked||!b.extend)return -1;
  if(c.code===C.alembertian)return !f.used.has(`${c.code}:0`)?255:-1;
  if(c.code===C.laplacian)return f.turnPlayer===1?280:-1;
  if(c.code===C.dweller)return !has(C.dweller,4)?180:-1;
  if(c.code===C.access)return f.turnPlayer===0&&f.turn>1&&f.cards.some(x=>x.controller===1&&[4,8].includes(x.location))&&!has(C.access,4)?270:-1;
  if(b.protectedBoard&&f.turn===1)return -1;
  if(c.code===C.splash)return !f.used.has(`${c.code}:0`)&&f.cards.some(x=>x.controller===0&&x.race===0x1000000&&(x.location===16||x.location===4&&!((x.type??0)&0x4000000)&&x.code!==C.sigma))?225:-1;
  if(c.code===C.transcode)return !f.used.has(`${c.code}:0`)&&(has(C.splash,16)||has(C.splash,4)&&has(64211118,64))?240:-1;
  if(c.code===C.heatsoul)return !has(C.heatsoul,4)?235:-1;
  if(c.code===C.update)return f.turn>1&&has(C.access,64)&&!has(C.update,4)?230:-1;
}
export function cyberseSelection(c:UtilityCard,source:number|undefined,hint:number,f:UtilityFrame,b:CyberseBudget):number|undefined {
  const C=CYBERSE,has=(id:number,loc:number)=>f.cards.some(x=>x.controller===0&&x.code===id&&x.location===loc);
  if(source===C.heatsoul&&c.location===4)return c.code===C.diameter?1200:MATHMECH_BODIES.has(c.code)?1000:200;
  if(source===C.circular&&c.location===1)return hint===504?c.code===C.sigma?1000:c.code===C.nabla?700:100:c.code===C.superfactorial&&!has(C.superfactorial,2)&&!has(C.superfactorial,8)?1000:800;
  if(source===C.alembertian&&c.location===1)return c.code===C.diameter&&!b.normalUsed?1000:c.code===C.circular&&!f.used.has(`${C.circular}:0`)?900:c.code===C.formula?800:100;
  if(source===C.superfactorial&&c.location===16)return MATHMECH_BODIES.has(c.code)?c.code===C.diameter?1000:900:-1000;
  if(source===C.superfactorial&&c.location===64)return c.code===C.laplacian?1000:100;
  if(source===C.diameter&&c.location===16)return MATHMECH_BODIES.has(c.code)?900:100;
  if(source===C.nabla&&c.location===1)return c.code===C.diameter?1000:500;
  if([C.nabla,C.alembertian].includes(source as never)&&c.location===4)return c.code===source?900:-b.ownValue(c);
  if([C.splash,C.transcode].includes(source as never)&&c.location===16)return c.controller===0?(c as UtilityCard&{link?:number}).link?500+((c as any).link??0)*100:300:-1000;
  if(source===C.access&&c.controller===0&&[4,16].includes(c.location))return hint===503?c.location===16?200: -500:((c as any).link??0)*100;
  if([C.mining,C.buffalo].includes(source as never)&&c.location===2)return -b.ownValue(c)+(c.code===52277807||c.code===56003780?500:0);
}
