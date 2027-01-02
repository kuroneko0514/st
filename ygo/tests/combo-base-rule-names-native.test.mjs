import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {assets,fixture,ydk,ownCards} from './hero-reference-fixtures.mjs';
import {ComboModuleCoordinator} from '../src/core/duel/strategy/ComboModuleCoordinator.ts';
import profiles from '../src/core/duel/browser/WindbotProfiles.json' with {type:'json'};
registerHooks({resolve(s,c,next){
 if(s==='./windbot/client.mjs')return {url:'data:text/javascript,export async function createWindbot(){throw Error("Unexpected WindBot")}',shortCircuit:true};
 const a={'./session.mjs':'../experiments/browser-duel/live/session.ts','./core-host.mjs':'../work/browser-duel/20261029-W04/site/core-host.mjs','./protocol.mjs':'../experiments/browser-duel/live/protocol.ts','./random.mjs':'../experiments/browser-duel/live/random.ts'};
 if(a[s]&&(/BrowserWorkerSession\.ts$|\/live\/session\.ts$/.test(c.parentURL??'')))return next(new URL(a[s],import.meta.url).href,c);
 try{return next(s,c);}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e;}
}});
const {BrowserWorkerSession}=await import('../src/core/duel/browser/BrowserWorkerSession.ts');
import {CoreHost} from '../work/browser-duel/20261029-W04/site/core-host.mjs';
import baseRules from '../assets/prerelease/base-rule-codes.json' with {type:'json'};
test('reviewed original rules-name cards actually retain their OWN native scripts and shared rules names',async()=>{
 const v=new DataView(assets.data.cards.buffer,assets.data.cards.byteOffset,assets.data.cards.byteLength),rows=Object.entries(baseRules.rule_codes),script=`Debug.ReloadFieldBegin(5*65536)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
${rows.map(([code,name])=>{const at=assets.data.indices.get(Number(code)),extra=!!(v.getUint32(at+40,true)&(0x40|0x2000|0x800000|0x4000000));return `local c${code}=Debug.AddCard(${code},0,0,${extra?'LOCATION_EXTRA':'LOCATION_HAND'},0,POS_FACEDOWN)
assert(c${code}:GetOriginalCode()==${code},'own printed/script identity ${code}')
local a${code},b${code}=c${code}:GetOriginalCodeRule()
assert(a${code}==${name} or b${code}==${name},'retained rules name ${code}')
assert(c${code}:IsCode(${name}),'native shared name ${code}')`;}).join('\n')}
Debug.ReloadFieldEnd()`;
 const host=await CoreHost.create(assets.data,{'script/reviewed-base-rule-names.lua':script});try{const duel=host.createDuel(73);assert.equal(host.preload(duel,'script/reviewed-base-rule-names.lua'),1,JSON.stringify(host.logs));assert.deepEqual(host.logs,[]);for(const [code] of rows){const key=`script/c${code}.lua`;if(assets.data.manifest.scripts[key])assert.ok(host.loadedScripts()[key],`own native script ${code} actually loaded`);else assert.equal(host.loadedScripts()[`script/c${baseRules.rule_codes[code]}.lua`],undefined,`normal-monster rule card ${code} must not load alias ritual script`);}host.endDuel(duel);}finally{host.dispose();}
});
const SUB=74335036,POLY=24094653,AVIAN=21844576,BURST=58932615,FLAME=35809262,DOUBLE=43422537;
for(const code of [SUB,POLY])test(`actual Fusion Substitute field-only rule distinguishes Polymerization: ${code}`,async()=>{
 const deck=fixture({minimumMain:{[code]:1,[AVIAN]:1,[BURST]:1,[DOUBLE]:1},minimumExtra:{[FLAME]:1},starting:{all:[code,AVIAN,BURST,DOUBLE]}}),enemy=fixture({minimumMain:{27288416:1},minimumExtra:{},starting:{all:[27288416]}}),game=await BrowserWorkerSession.create({...assets,deckText:profiles.find(p=>p.id==='Blue-Eyes').ydk},{seed:73,noShuffle:true,opponent:'manual',decks:[ydk(deck),ydk(enemy)]});let doubled=false,done=false;
 try{for(let n=0;n<80;n++){
  const p=game.prompt,cards=ownCards(game.host,game.duel);assert.ok(p);
  if(cards.some(c=>c.code===FLAME&&c.location===4)){assert.equal(code,SUB);assert.ok(cards.some(c=>c.code===FLAME&&c.location===4&&(c.status&8)));for(const c of [AVIAN,BURST])assert.ok(cards.some(x=>x.code===c&&x.location===16));assert.ok(game.host.loadedScripts()[`script/c${SUB}.lua`]);done=true;break;}
  if(p.opcode===11&&p.player===0){const offer=p.choices.find(x=>x.card?.code===code&&x.label==='发动'),field=cards.filter(c=>[AVIAN,BURST].includes(c.code)&&c.location===4);
   if(code===POLY){assert.ok(offer,'Polymerization can actually use two Hand materials');assert.equal(field.length,0);done=true;break;}
   if(field.length<2){assert.equal(offer,undefined,'Fusion Substitute must not borrow Polymerization Hand-material permissions');const wanted=!doubled?DOUBLE:field.some(c=>c.code===AVIAN)?BURST:AVIAN,action=p.choices.find(x=>x.card?.code===wanted&&x.label===(wanted===DOUBLE?'发动':'通常召唤'));assert.ok(action,JSON.stringify({wanted,choices:p.choices}));if(wanted===DOUBLE)doubled=true;await game.respond(p.id,{value:action.value});}
   else{assert.ok(offer,'two actual field HERO bodies make the real Substitute legal');await game.respond(p.id,{value:offer.value});}
  }else if(p.opcode===18&&p.player===0)await game.respond(p.id,{indices:[0]});
  else if(p.opcode===19&&p.player===0)await game.respond(p.id,{value:1});
  else if(p.opcode===15&&p.player===0){const i=p.cards.findIndex(c=>c.code===FLAME&&c.location===64);if(i>=0)await game.respond(p.id,{indices:[i]});else{const material=p.cards.findIndex(c=>[AVIAN,BURST].includes(c.code)&&c.location===4);assert.ok(material>=0);await game.respond(p.id,{indices:[material]});}}
  else if(p.opcode===26&&p.player===0){const i=p.cards.findIndex(c=>[AVIAN,BURST].includes(c.code)&&c.location===4);if(i>=0)await game.respond(p.id,{indices:[i]});else{assert.ok(p.finishable&&p.selected.length===2);await game.respond(p.id,{cancel:true});}}
  else if(p.opcode===16&&!p.forced)await game.respond(p.id,{value:-1});else if(p.player===0&&p.opcode===12)await game.respond(p.id,{value:0});else assert.fail(JSON.stringify({opcode:p.opcode,player:p.player}));
 }assert.ok(done);assert.equal(game.fault,null);assert.ok(!game.messages.some(x=>x.opcode===1));}finally{game.dispose();}
});
