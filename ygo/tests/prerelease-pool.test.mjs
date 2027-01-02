import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withPrereleasePool } from '../src/core/duel/browser/PrereleasePool.ts';
import { browserDeck } from '../src/core/duel/browser/BrowserDeck.ts';
import pack from '../assets/prerelease/cards.json' with { type: 'json' };
import effects from '../assets/prerelease/scripts.json' with { type: 'json' };
import baseRules from '../assets/prerelease/base-rule-codes.json' with { type: 'json' };
import { CoreHost } from '../work/browser-duel/20261029-W04/site/core-host.mjs';
import { splitMessages, responseBytes } from '../experiments/browser-duel/live/protocol.ts';

const source = new URL('../work/browser-duel/20261029-W04/site/', import.meta.url);
const cards = new Uint8Array(readFileSync(new URL('cards.bin', source)));
const indices = new Map(), view = new DataView(cards.buffer);
for (let at=0; at<cards.length; at+=80) indices.set(view.getUint32(at,true), at);
const base = {data:{cards,indices,scripts:new Uint8Array(readFileSync(new URL('scripts.bin',source))),
  manifest:JSON.parse(readFileSync(new URL('data-manifest.json',source)))},
  texts:{cards:{}}, cardsJson:'[[1,1,0,9223372036854775807,17,0,0,1,1,1,"base","base"]]'};
const assets = await withPrereleasePool(base), data=assets.data;
const db = new Map(pack.cards.map(card=>[card.id,card]));
function filler(prefix=[]) {
  const main=[...prefix];
  const pool=[...indices].filter(([code,at])=>view.getUint32(at+40,true)===17 && view.getUint32(at+44,true)<=4 && !view.getUint32(at+4,true)).map(([code])=>code);
  for(const code of pool) {
    for(let n=main.filter(c=>c===code).length;n<3 && main.length<40;n++)main.push(code);
  }
  assert.equal(main.length,40);return main;
}
const ydk=(main,extra=[])=>'#main\n'+main.join('\n')+'\n#extra\n'+extra.join('\n')+'\n!side\n';

test('addition preserves base input, scripts and 64-bit tokens; only reviewed rules-name identity bytes differ',async()=>{
  const expected=cards.slice(),v=new DataView(expected.buffer),at=indices.get(78734254);
  for(const [code,name] of Object.entries(baseRules.rule_codes)){const offset=indices.get(Number(code));v.setUint32(offset+4,0,true);v.setUint32(offset+76,name,true);}
  for(const [code,setcodes] of Object.entries(baseRules.extra_setcodes??{})){const offset=indices.get(Number(code));for(let i=0;i<16;i++)v.setUint16(offset+8+2*i,setcodes[i]??0,true);}
  assert.deepEqual(data.cards.slice(0,cards.length),expected);
  assert.equal(view.getUint32(at+4,true),17955766,'source input was mutated');
  assert.deepEqual(data.scripts.slice(0,base.data.scripts.length),base.data.scripts);
  assert.equal(indices.size,15019);assert.equal(data.indices.size,15019+pack.cards.length);
  assert.ok(assets.cardsJson.startsWith(base.cardsJson.slice(0,-1)+','));
  assert.ok(assets.cardsJson.includes('9223372036854775807'));
  assert.equal(base.texts.cards[101307062],undefined);
  assert.equal(await withPrereleasePool(assets),assets);
});

test('new card effects keep their printed IDs while rules use the shared card names',()=>{
  const v=new DataView(data.cards.buffer);
  for(const [code,rule] of [[101307048,41463181],[101307062,1295111],...Object.entries(baseRules.rule_codes).map(([code,name])=>[Number(code),name])]) {
    const at=data.indices.get(code);
    assert.equal(v.getUint32(at,true),code);
    assert.equal(v.getUint32(at+4,true),0);
    assert.equal(v.getUint32(at+76,true),rule);
    if(effects[`script/c${code}.lua`])assert.equal(data.manifest.scripts[`script/c${code}.lua`][2],effects[`script/c${code}.lua`].sha256);
  }
});

test('three-copy limits count original and new rule-name cards together across all sections',()=>{
  const main=filler([1295111,1295111,101307062]);
  assert.doesNotThrow(()=>browserDeck(ydk(main),data));
  assert.throws(()=>browserDeck(ydk(main)+'101307062\n',data),/同名卡最多三张/);
  const albaz=filler([68468459,73819701,73819701]);
  assert.doesNotThrow(()=>browserDeck(ydk(albaz),data));
  assert.throws(()=>browserDeck(ydk(albaz)+'73819701\n',data),/同名卡最多三张/);
  const links=filler();
  assert.throws(()=>browserDeck(ydk(links,[41463181,41463181,101307048])+'101307048\n',data),/同名卡最多三张/);
});

test('all 148 prerelease cards initialize in the actual pinned WASM with their correct scripts',async()=>{
  const host=await CoreHost.create(data);
  try {
    const main=pack.cards.filter(c=>!(c.type&(0x40|0x2000|0x800000|0x4000000|0x4000))).map(c=>c.id);
    const extra=pack.cards.filter(c=>c.type&(0x40|0x2000|0x800000|0x4000000)).map(c=>c.id);
    for(let i=0;i<Math.max(Math.ceil(main.length/20),Math.ceil(extra.length/10));i++) {
      const handle=host.createDuel(73+i);
      const deck={main:filler(main.slice(i*20,i*20+20)),extra:extra.slice(i*10,i*10+10),side:[]};
      browserDeck(ydk(deck.main,deck.extra),data);
      host.startDuel(handle,[deck,{main:filler(),extra:[],side:[]}],(5<<16)|0x10);
      host.process(handle);
      host.endDuel(handle);
    }
    assert.deepEqual(host.logs,[]);
    const loaded=host.loadedScripts();
    for(const [name,effect] of Object.entries(effects))assert.equal(loaded[name],effect.sha256,name);
  } finally {host.dispose();}
});

test('real field effects distinguish new Heatleo/Shrine from old cards and preserve rules names',async()=>{
  const fixture=`
Debug.ReloadFieldBegin(5*65536)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
local king=Debug.AddCard(101307048,0,0,LOCATION_MZONE,0,POS_FACEUP_ATTACK,true)
local shrine=Debug.AddCard(101307062,0,0,LOCATION_SZONE,5,POS_FACEUP)
local goat=Debug.AddCard(101307013,0,0,LOCATION_MZONE,1,POS_FACEUP_ATTACK)
local dragon=Debug.AddCard(89631139,1,1,LOCATION_MZONE,0,POS_FACEUP_ATTACK)
Debug.ReloadFieldEnd()
assert(king:GetOriginalCode()==101307048,'King must retain its own printed/script identity')
assert(king:GetOriginalCodeRule()==41463181,'King must use Heatleo as its rules name')
assert(king:IsCode(41463181),'King must count as Heatleo')
assert(shrine:GetOriginalCode()==101307062,'Shrine must retain its own effect script')
assert(shrine:GetOriginalCodeRule()==1295111,'Shrine must count as Sanctuary')
assert(dragon:IsAttribute(ATTRIBUTE_FIRE),'New King must change the enemy LIGHT dragon to FIRE')
assert(goat:IsHasEffect(EFFECT_IMMUNE_EFFECT)~=nil,'New Shrine protection must affect Salamangreat monsters')
`;
  const host=await CoreHost.create(data,{'script/prerelease-field-fixture.lua':fixture});
  try {
    const handle=host.createDuel(73);
    assert.equal(host.preload(handle,'script/prerelease-field-fixture.lua'),1,JSON.stringify(host.logs));
    assert.deepEqual(host.logs,[]);
    assert.equal(host.loadedScripts()['script/c101307048.lua'],effects['script/c101307048.lua'].sha256);
    assert.equal(host.loadedScripts()['script/c101307062.lua'],effects['script/c101307062.lua'].sha256);
  } finally {host.dispose();}
});

test('new Shrine actually returns Salamangreat cards and draws through native selection and resolution',async()=>{
  const fixture=`
Debug.ReloadFieldBegin(5*65536+16)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
Debug.AddCard(101307062,0,0,LOCATION_SZONE,5,POS_FACEUP)
Debug.AddCard(101307013,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(101307063,0,0,LOCATION_HAND,0,POS_FACEDOWN)
${filler().map(code=>`Debug.AddCard(${code},0,0,LOCATION_DECK,0,POS_FACEDOWN)`).join('\n')}
${filler().map(code=>`Debug.AddCard(${code},1,1,LOCATION_DECK,0,POS_FACEDOWN)`).join('\n')}
Debug.ReloadFieldEnd()
`;
  const host=await CoreHost.create(data,{'script/prerelease-draw-fixture.lua':fixture});
  let activated=false,selected=false,drawn=0;
  try {
    const handle=host.createDuel(73);
    assert.equal(host.preload(handle,'script/prerelease-draw-fixture.lua'),1,JSON.stringify(host.logs));
    host.module._start_duel(handle,(5<<16)|0x10);
    for(let budget=0;budget<300;budget++) {
      const current=host.process(handle);let prompt;
      for(const message of splitMessages(current.bytes)) {
        assert.notEqual(message.opcode,1,'Native RETRY');
        if(message.opcode===90 && message.raw.startsWith('5a00'))drawn+=parseInt(message.raw.slice(4,6),16);
        if(message.prompt)prompt=message.prompt;
      }
      if(!prompt)continue;
      let answer;
      if(prompt.opcode===11) {
        if(activated)break;
        const effect=prompt.choices.find(c=>c.label==='发动' && c.card?.code===101307062 && c.card.location===8);
        assert.ok(effect,'New Shrine draw ignition is available');
        activated=true;answer={value:effect.value};
      } else if(prompt.opcode===15) {
        assert.ok(activated);
        const indices=prompt.cards.map((card,i)=>[card,i]).filter(([c])=>c.location===2 && [101307013,101307063].includes(c.code)).map(([,i])=>i);
        assert.equal(indices.length,2);selected=true;answer={indices};
      } else if(prompt.opcode===16 && !prompt.forced)answer={value:-1};
      else throw Error('Unexpected native draw prompt: '+JSON.stringify(prompt));
      host.respond(handle,responseBytes(prompt,answer));
    }
    assert.ok(activated && selected);assert.equal(drawn,2);assert.equal(host.logs.length,0);
    assert.equal(host.count(handle,0,2),2);
  } finally {host.dispose();}
});

test('original full duel replay stays byte-for-byte identical after adding the card pool',async()=>{
  const fixture=JSON.parse(readFileSync(new URL('smoke.json',source)));
  const host=await CoreHost.create(data);
  try {
    const handle=host.createDuel(fixture.coreSeed);
    host.startDuel(handle,fixture.decks,fixture.options);
    for(const expected of fixture.chunks) {
      let actual;
      for(let i=0;i<20000;i++){actual=host.process(handle);if(actual.bytes.length)break;}
      assert.equal(Buffer.from(actual.bytes).toString('hex'),expected.raw);
      assert.equal(actual.status,expected.status);
      for(const response of expected.responses)host.respond(handle,new Uint8Array(Buffer.from(response,'hex')));
    }
    assert.deepEqual(host.logs,[]);
  } finally {host.dispose();}
});

test('new Shrine links with one Heatleo and the reincarnated new King returns an enemy card',async()=>{
  const fixture=`
Debug.ReloadFieldBegin(5*65536+16)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
Debug.AddCard(101307062,0,0,LOCATION_SZONE,5,POS_FACEUP)
local heatleo=Debug.AddCard(41463181,0,0,LOCATION_MZONE,0,POS_FACEUP_ATTACK,true)
Debug.PreSummon(heatleo,SUMMON_TYPE_LINK)
Debug.AddCard(101307048,0,0,LOCATION_EXTRA,0,POS_FACEDOWN_DEFENSE)
Debug.AddCard(89631139,1,1,LOCATION_MZONE,0,POS_FACEUP_ATTACK)
${filler().map(code=>`Debug.AddCard(${code},0,0,LOCATION_DECK,0,POS_FACEDOWN)`).join('\n')}
${filler().map(code=>`Debug.AddCard(${code},1,1,LOCATION_DECK,0,POS_FACEDOWN)`).join('\n')}
Debug.ReloadFieldEnd()
`;
  const host=await CoreHost.create(data,{'script/prerelease-link-fixture.lua':fixture});
  let linked=false,bounced=false,targeted=false;
  try {
    const handle=host.createDuel(74);
    assert.equal(host.preload(handle,'script/prerelease-link-fixture.lua'),1,JSON.stringify(host.logs));
    host.module._start_duel(handle,(5<<16)|0x10);
    for(let budget=0;budget<300;budget++) {
      const current=host.process(handle);let prompt;
      for(const message of splitMessages(current.bytes)) {
        assert.notEqual(message.opcode,1,'Native RETRY');
        if(message.prompt)prompt=message.prompt;
      }
      assert.deepEqual(host.logs,[]);
      if(!prompt)continue;
      let answer;
      if(prompt.opcode===11) {
        if(bounced)break;
        const action=prompt.choices.find(c=>c.card?.code===101307048 && c.label===(linked?'发动':'特殊召唤'));
        assert.ok(action,linked?'Reincarnated new King quick return is available':'One-card Shrine Link summon is available');
        if(linked)bounced=true;else linked=true;
        answer={value:action.value};
      } else if(prompt.opcode===14) {
        const method=prompt.choices.find(c=>Number(c.label)===101307062*16);
        assert.ok(method,'Use the new Shrine summon procedure');answer={value:method.value};
      } else if(prompt.opcode===15) {
        const index=prompt.cards.findIndex(c=>bounced?c.controller===1&&c.location===4:c.code===41463181&&c.location===4);
        assert.ok(index>=0,'Select a legal material or enemy target');
        if(bounced)targeted=true;answer={indices:[index]};
      } else if(prompt.kind==='places')answer={indices:[0]};
      else if(prompt.opcode===19)answer={value:prompt.choices[0].value};
      else if(prompt.opcode===16 && !prompt.forced)answer={value:-1};
      else if(prompt.opcode===13)answer={value:0};
      else throw Error('Unexpected native reincarnation prompt: '+JSON.stringify(prompt));
      host.respond(handle,responseBytes(prompt,answer));
    }
    assert.ok(linked&&bounced&&targeted);
    assert.equal(host.count(handle,0,4),1);assert.equal(host.count(handle,0,16),1);
    assert.equal(host.count(handle,1,4),0);assert.equal(host.count(handle,1,1),41);
    assert.deepEqual(host.logs,[]);
  } finally {host.dispose();}
});
