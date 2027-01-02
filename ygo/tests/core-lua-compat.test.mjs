import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withPrereleasePool, CORE_LUA_COMPAT_VERSION } from '../src/core/duel/browser/PrereleasePool.ts';
import { browserDeck } from '../src/core/duel/browser/BrowserDeck.ts';
import { identity, countCard, validateDeck, noBanlist } from '../src/core/deck/DeckEditorModel.ts';
import { CoreHost } from '../work/browser-duel/20261029-W04/site/core-host.mjs';
import { splitMessages, responseBytes } from '../experiments/browser-duel/live/protocol.ts';

const source = new URL('../work/browser-duel/20261029-W04/site/', import.meta.url);
const cards = new Uint8Array(readFileSync(new URL('cards.bin', source)));
const indices = new Map();
const view = new DataView(cards.buffer);
for (let at = 0; at < cards.length; at += 80) indices.set(view.getUint32(at, true), at);

const base = {
  data: {
    cards,
    indices,
    scripts: new Uint8Array(readFileSync(new URL('scripts.bin', source))),
    manifest: JSON.parse(readFileSync(new URL('data-manifest.json', source))),
  },
  texts: { cards: {} },
};

const assets = await withPrereleasePool(base);
const data = assets.data;

test('withPrereleasePool appends Lua compat shim to script/utility.lua without mutating base bytes', async () => {
  assert.equal(data.manifest.prerelease.luaCompat, CORE_LUA_COMPAT_VERSION);
  assert.deepEqual(data.scripts.slice(0, base.data.scripts.length), base.data.scripts);
  const [off, len] = data.manifest.scripts['script/utility.lua'];
  assert.ok(off >= base.data.scripts.length, 'patched utility.lua should be appended after base scripts.bin');
  const patchedText = new TextDecoder().decode(data.scripts.subarray(off, off + len));
  assert.ok(patchedText.includes('Card.IsAllCardTypes'));
  assert.ok(patchedText.includes('CATEGORY_DECK_SPSUMMON'));
  assert.ok(patchedText.includes('Auxiliary.RegisterSynchroMaterialRequire'));
  assert.equal(await withPrereleasePool(assets), assets);
});

test('c9762295 (光帰の旅－『セネト』) activates and resolves cleanly in real ocgcore.wasm using IsAllCardTypes + EFFECT_ADD_CARD_TYPE', async () => {
  const filler = Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,0,0,LOCATION_DECK,0,POS_FACEDOWN)').join('\n');
  const enemyFiller = Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,1,1,LOCATION_DECK,0,POS_FACEDOWN)').join('\n');
  const fixture = `
Debug.ReloadFieldBegin(5*65536+16)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
Debug.AddCard(9762295,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(89631139,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(89631139,0,0,LOCATION_MZONE,0,POS_FACEUP_ATTACK)
Debug.AddCard(1641882,0,0,LOCATION_EXTRA,0,POS_FACEDOWN_DEFENSE)
${filler}
${enemyFiller}
Debug.ReloadFieldEnd()
`;
  const host = await CoreHost.create(data, { 'script/compat-c9762295-fixture.lua': fixture });
  let activated = false;
  let revealed = false;
  let summoned = false;
  try {
    const handle = host.createDuel(2027);
    assert.equal(host.preload(handle, 'script/compat-c9762295-fixture.lua'), 1, JSON.stringify(host.logs));
    host.module._start_duel(handle, (5 << 16) | 0x10);
    for (let budget = 0; budget < 300; budget++) {
      const current = host.process(handle);
      let prompt;
      for (const message of splitMessages(current.bytes)) {
        assert.notEqual(message.opcode, 1, 'Native RETRY');
        if (message.prompt) prompt = message.prompt;
      }
      assert.deepEqual(host.logs, [], `Unexpected Lua error: ${JSON.stringify(host.logs)}`);
      if (!prompt) continue;
      let answer;
      if (prompt.opcode === 11) {
        if (activated) break;
        const act = prompt.choices.find(c => c.label === '发动' && c.card?.code === 9762295);
        assert.ok(act, 'c9762295 should be activatable in hand');
        activated = true;
        answer = { value: act.value };
      } else if (prompt.opcode === 15) {
        if (!revealed) {
          assert.ok(prompt.cards.length >= 2, 'should offer at least 2 Normal Monsters to confirm');
          revealed = true;
          answer = { indices: [0, 1] };
        } else {
          const fusionIdx = prompt.cards.findIndex(c => c.code === 1641882);
          assert.ok(fusionIdx >= 0, 'should offer non-Effect Fusion 1641882 from Extra Deck');
          summoned = true;
          answer = { indices: [fusionIdx] };
        }
      } else if (prompt.kind === 'places') {
        answer = { indices: [0] };
      } else if (prompt.opcode === 19) {
        answer = { value: prompt.choices[0].value };
      } else if (prompt.opcode === 13) {
        answer = { value: 0 };
      } else if (prompt.opcode === 16 && !prompt.forced) {
        answer = { value: -1 };
      } else {
        throw Error(`Unexpected prompt: ${JSON.stringify(prompt)}`);
      }
      host.respond(handle, responseBytes(prompt, answer));
    }
    assert.ok(activated && revealed && summoned, 'c9762295 full activation + fusion summon must complete');
    assert.equal(host.count(handle, 0, 4), 2, 'Blue-Eyes + summoned Fusion should both be on field');
    assert.deepEqual(host.logs, []);
  } finally {
    host.dispose();
  }
});

test('Card.*CardType*, CATEGORY_DECK_SPSUMMON, mzctcheckgroup and RegisterSynchroMaterialRequire match upstream semantics in ocgcore.wasm', async () => {
  const fixture = `
Debug.ReloadFieldBegin(5*65536)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
local bewd=Debug.AddCard(89631139,0,0,LOCATION_MZONE,0,POS_FACEUP_ATTACK)
local fusion=Debug.AddCard(1641882,0,0,LOCATION_MZONE,1,POS_FACEUP_ATTACK)
local szMon=Debug.AddCard(89631139,0,0,LOCATION_SZONE,0,POS_FACEUP)
local eSpell=Effect.CreateEffect(szMon)
eSpell:SetType(EFFECT_TYPE_SINGLE)
eSpell:SetCode(EFFECT_CHANGE_TYPE)
eSpell:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
eSpell:SetValue(TYPE_SPELL+TYPE_CONTINUOUS)
szMon:RegisterEffect(eSpell,true)

local eAdd=Effect.CreateEffect(fusion)
eAdd:SetType(EFFECT_TYPE_SINGLE)
eAdd:SetCode(EFFECT_ADD_CARD_TYPE)
eAdd:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_IGNORE_IMMUNE)
eAdd:SetValue(TYPE_NORMAL)
fusion:RegisterEffect(eAdd,true)

local eRem=Effect.CreateEffect(bewd)
eRem:SetType(EFFECT_TYPE_SINGLE)
eRem:SetCode(EFFECT_REMOVE_CARD_TYPE)
eRem:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_IGNORE_IMMUNE)
eRem:SetValue(function() return TYPE_NORMAL end)
bewd:RegisterEffect(eRem,true)

local eChg=Effect.CreateEffect(bewd)
eChg:SetType(EFFECT_TYPE_SINGLE)
eChg:SetCode(EFFECT_CHANGE_CARD_TYPE)
eChg:SetProperty(EFFECT_FLAG_CANNOT_DISABLE+EFFECT_FLAG_IGNORE_IMMUNE)
eChg:SetValue(TYPE_MONSTER+TYPE_EFFECT)
bewd:RegisterEffect(eChg,true)

Debug.ReloadFieldEnd()

-- Constants
assert(CATEGORY_DECK_SPSUMMON==0x800000000,'CATEGORY_DECK_SPSUMMON must be defined')
assert(EFFECT_OPPO_SELECT_SPSUMMON_ZONE==380,'EFFECT_OPPO_SELECT_SPSUMMON_ZONE must be defined')
assert(EFFECT_SYNCHRO_MATERIAL_REQUIRE==381,'EFFECT_SYNCHRO_MATERIAL_REQUIRE must be defined')

-- Monster treated as Continuous Spell in SZONE retains Monster CardType
assert(szMon:IsType(TYPE_SPELL),'SZONE card field type is Spell')
assert(not szMon:IsType(TYPE_MONSTER),'SZONE card field type is not Monster')
assert(szMon:IsCardType(TYPE_MONSTER),'CardType still sees original Monster type')
assert(szMon:IsAllCardTypes(TYPE_NORMAL+TYPE_MONSTER),'CardType sees Normal+Monster in SZONE')

-- EFFECT_ADD_CARD_TYPE on non-Effect Fusion
assert(fusion:IsCardType(TYPE_NORMAL),'EFFECT_ADD_CARD_TYPE adds TYPE_NORMAL')
assert(fusion:IsAllCardTypes(TYPE_FUSION+TYPE_NORMAL+TYPE_MONSTER),'Fusion keeps original types plus TYPE_NORMAL')

-- EFFECT_REMOVE_CARD_TYPE then EFFECT_CHANGE_CARD_TYPE in field-id order
assert(bewd:GetCardType()==(TYPE_MONSTER+TYPE_EFFECT),'EFFECT_CHANGE_CARD_TYPE overrides in field-id order')
assert(not bewd:IsCardType(TYPE_NORMAL),'Changed card type no longer has TYPE_NORMAL')

-- Auxiliary.mzctcheckgroup
local g=Group.FromCards(bewd)
assert(aux.mzctcheckgroup(g,0,1),'mzctcheckgroup should succeed with open MZone')
assert(not aux.mzctcheckgroup(g,0,2),'mzctcheckgroup should enforce min count')

-- Auxiliary.RegisterSynchroMaterialRequire
aux.RegisterSynchroMaterialRequire(fusion,0,function(c) return c:IsLevel(1) end,RESET_PHASE+PHASE_END)
assert(Duel.IsPlayerAffectedByEffect(0,EFFECT_SYNCHRO_MATERIAL_REQUIRE)~=nil,'RegisterSynchroMaterialRequire registers requirement effect')
assert(not aux.SynchroRequireCheck(0,Group.FromCards(bewd)),'Level 8 monster fails Level 1 requirement')
`;
  const host = await CoreHost.create(data, { 'script/compat-semantics-fixture.lua': fixture });
  try {
    const handle = host.createDuel(2028);
    assert.equal(host.preload(handle, 'script/compat-semantics-fixture.lua'), 1, JSON.stringify(host.logs));
    assert.deepEqual(host.logs, []);
  } finally {
    host.dispose();
  }
});

test('SourceDuelUI error banner keeps actions pinned and scrolls long error text', () => {
  const vue = readFileSync(new URL('../src/components/SourceDuelUI.vue', import.meta.url), 'utf8');
  assert.match(vue, /\.source-error\s*\{[\s\S]*max-height:\s*min\(45vh,\s*320px\);/);
  assert.match(vue, /\.source-error-text\s*\{[\s\S]*overflow-y:\s*auto;[\s\S]*white-space:\s*pre-wrap;/);
  assert.match(vue, /class="source-error-actions"/);
});

test('Pacifis (2819435) and all Umi/Harpie/rule-name base cards load their own scripts while retaining rules names and 3-copy limits', async () => {
  const fixture = `
Debug.ReloadFieldBegin(5*65536+16)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
local pacifis=Debug.AddCard(2819435,0,0,LOCATION_SZONE,5,POS_FACEUP)
local atlantis=Debug.AddCard(295517,0,0,LOCATION_HAND,0,POS_FACEDOWN)
local megalo=Debug.AddCard(81823360,0,0,LOCATION_HAND,0,POS_FACEDOWN)
local battle=Debug.AddCard(61397885,0,0,LOCATION_DECK,0,POS_FACEDOWN)
local blsNormal=Debug.AddCard(5405695,0,0,LOCATION_HAND,0,POS_FACEDOWN)
local altKing=Debug.AddCard(59128242,0,0,LOCATION_EXTRA,0,POS_FACEDOWN)
${Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,0,0,LOCATION_DECK,0,POS_FACEDOWN)').join('\n')}
${Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,1,1,LOCATION_DECK,0,POS_FACEDOWN)').join('\n')}
Debug.ReloadFieldEnd()
assert(pacifis:GetOriginalCode()==2819435,'Pacifis must load its own script, not Umi')
assert(pacifis:IsCode(22702055),'Pacifis must still be treated as Umi by rules')
assert(atlantis:GetOriginalCode()==295517,'A Legendary Ocean must load its own script')
assert(atlantis:IsCode(22702055),'A Legendary Ocean must still be treated as Umi by rules')
assert(blsNormal:GetOriginalCode()==5405695 and blsNormal:IsCode(5405694),'Normal BLS keeps own identity and BLS rules name')
assert(altKing:GetOriginalCode()==59128241 and altKing:IsCode(41463181),'Alt-art prerelease rule card inherits rules name and base script')
`;
  const host = await CoreHost.create(data, { 'script/compat-pacifis-fixture.lua': fixture });
  let summoned = false;
  let searched = false;
  try {
    const handle = host.createDuel(2029);
    assert.equal(host.preload(handle, 'script/compat-pacifis-fixture.lua'), 1, JSON.stringify(host.logs));
    const loaded = host.loadedScripts();
    assert.ok(loaded['script/c2819435.lua'], 'Pacifis own script must be loaded');
    assert.ok(loaded['script/c295517.lua'], 'Atlantis own script must be loaded');
    assert.equal(loaded['script/c22702055.lua'], undefined, 'Original Umi script must NOT be loaded');
    assert.equal(loaded['script/c5405694.lua'], undefined, 'Ritual BLS script must NOT be loaded for Normal BLS');
    assert.ok(loaded['script/c59128241.lua'], 'Alt-art 59128242 must load 59128241 script');

    host.module._start_duel(handle, (5 << 16) | 0x10);
    for (let budget = 0; budget < 200; budget++) {
      const current = host.process(handle);
      let prompt;
      for (const message of splitMessages(current.bytes)) {
        assert.notEqual(message.opcode, 1, 'Native RETRY');
        if (message.prompt) prompt = message.prompt;
      }
      assert.deepEqual(host.logs, []);
      if (!prompt) continue;
      let answer;
      if (prompt.opcode === 11) {
        if (summoned) break;
        const ns = prompt.choices.find(c => c.label === '通常召唤' && c.card?.code === 81823360);
        assert.ok(ns, 'Megalosmasher X should be Normal Summonable');
        summoned = true;
        answer = { value: ns.value };
      } else if (prompt.opcode === 15) {
        const idx = prompt.cards.findIndex(c => c.code === 61397885);
        assert.ok(idx >= 0, 'Pacifis trigger must offer Phantasm Spiral Battle (61397885) to search');
        searched = true;
        answer = { indices: [idx] };
      } else if (prompt.kind === 'places') {
        answer = { indices: [0] };
      } else if (prompt.opcode === 16 && !prompt.forced) {
        answer = { value: -1 };
      } else {
        throw Error(`Unexpected Pacifis prompt: ${JSON.stringify(prompt)}`);
      }
      host.respond(handle, responseBytes(prompt, answer));
    }
    assert.ok(summoned && searched, 'Pacifis must actually trigger and search a Phantasm Spiral card');
  } finally {
    host.dispose();
  }

  // 3-copy limit must still combine Umi + Pacifis + Atlantis, and 59128242 + 59128241 + 41463181
  const filler = [];
  for (const [code, at] of indices) {
    if (view.getUint32(at + 40, true) === 17 && view.getUint32(at + 44, true) <= 4 && !view.getUint32(at + 4, true)) {
      for (let i = 0; i < 3 && filler.length < 36; i++) filler.push(code);
    }
  }
  const ydk = (main, extra = []) => `#main\n${main.join('\n')}\n#extra\n${extra.join('\n')}\n!side\n`;
  assert.doesNotThrow(() => browserDeck(ydk([...filler, 2819435, 295517, 22702055, 89631139]), data));
  assert.throws(() => browserDeck(ydk([...filler, 2819435, 2819435, 295517, 22702055]), data), /同名卡最多三张/);
  assert.doesNotThrow(() => browserDeck(ydk([...filler, 89631139, 89631139, 89631139, 2819435], [59128242, 59128241, 41463181]), data));
  assert.throws(() => browserDeck(ydk([...filler, 89631139, 89631139, 89631139, 2819435], [59128242, 59128242, 59128241, 41463181]), data), /同名卡最多三张/);
});

test('general ygopro data_manager rule automatically distinguishes rules-name cards from alt-art cards without hand-maintained lists', async () => {
  const synthCards = new Uint8Array(160);
  const sv = new DataView(synthCards.buffer);
  // Card 1: brand-new unlisted rules-name card (id=77777777, alias=22702055, non-token Field Spell)
  sv.setUint32(0, 77777777, true);
  sv.setUint32(4, 22702055, true);
  sv.setUint32(40, 0x80002, true);
  // Card 2: genuine alt-art card (id=89631140, alias=89631139, diff=1 < 20, no own script)
  sv.setUint32(80, 89631140, true);
  sv.setUint32(84, 89631139, true);
  sv.setUint32(120, 0x11, true);
  const merged = await withPrereleasePool({
    data: {
      cards: synthCards,
      indices: new Map([[77777777, 0], [89631140, 80]]),
      scripts: new Uint8Array(0),
      manifest: { scripts: {} },
    },
    texts: { cards: {} },
  });
  const mv = new DataView(merged.data.cards.buffer);
  assert.equal(mv.getUint32(4, true), 0, 'unlisted rules-name card must clear alias');
  assert.equal(mv.getUint32(76, true), 22702055, 'unlisted rules-name card must auto-populate rule_code');
  assert.equal(mv.getUint32(84, true), 89631139, 'genuine alt-art card must retain alias');
  assert.equal(mv.getUint32(156, true), 0, 'genuine alt-art card must keep rule_code=0');
});

test('non-Effect Fusion summoned by c9762295 satisfies Primite Drillbeam (29095457) and Normal-Monster-only Equip Spell (5183693) in real ocgcore.wasm', async () => {
  const filler = Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,0,0,LOCATION_DECK,0,POS_FACEDOWN)').join('\n');
  const enemyFiller = Array.from({ length: 20 }, () => 'Debug.AddCard(89631139,1,1,LOCATION_DECK,0,POS_FACEDOWN)').join('\n');
  const fixture = `
Debug.ReloadFieldBegin(5*65536+16)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
Debug.AddCard(9762295,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(29095457,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(5183693,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.AddCard(1641882,0,0,LOCATION_EXTRA,0,POS_FACEDOWN_DEFENSE)
Debug.AddCard(38517737,1,1,LOCATION_MZONE,0,POS_FACEUP_ATTACK)
${filler}
${enemyFiller}
Debug.ReloadFieldEnd()
`;
  const host = await CoreHost.create(data, { 'script/compat-senet-drillbeam-equip.lua': fixture });
  let senetDone = false;
  let equipped = false;
  let drillbeamed = false;
  try {
    const handle = host.createDuel(2030);
    assert.equal(host.preload(handle, 'script/compat-senet-drillbeam-equip.lua'), 1, JSON.stringify(host.logs));
    host.module._start_duel(handle, (5 << 16) | 0x10);
    for (let budget = 0; budget < 400; budget++) {
      const current = host.process(handle);
      let prompt;
      for (const message of splitMessages(current.bytes)) {
        assert.notEqual(message.opcode, 1, 'Native RETRY');
        if (message.prompt) prompt = message.prompt;
      }
      assert.deepEqual(host.logs, [], `Unexpected Lua error: ${JSON.stringify(host.logs)}`);
      if (!prompt) continue;
      let answer;
      if (prompt.opcode === 11) {
        if (!senetDone) {
          const act = prompt.choices.find(c => c.label === '发动' && c.card?.code === 9762295);
          assert.ok(act, 'c9762295 should be activatable using 2 Normal Monsters in Deck');
          senetDone = true;
          answer = { value: act.value };
        } else if (!equipped) {
          const eq = prompt.choices.find(c => c.label === '发动' && c.card?.code === 5183693);
          assert.ok(eq, 'Normal-Monster-only Equip Spell (5183693) must be activatable targeting the Fusion summoned by c9762295');
          equipped = true;
          answer = { value: eq.value };
        } else if (!drillbeamed) {
          const db = prompt.choices.find(c => c.label === '发动' && c.card?.code === 29095457);
          assert.ok(db, 'Primite Drillbeam (29095457) must be activatable with zero Normal/Primite cards in hand using the Fusion on field');
          drillbeamed = true;
          answer = { value: db.value };
        } else {
          break;
        }
      } else if (prompt.opcode === 15) {
        if (!equipped) {
          const fusionIdx = prompt.cards.findIndex(c => c.code === 1641882);
          answer = fusionIdx >= 0 ? { indices: [fusionIdx] } : { indices: [0, 1] };
        } else if (!drillbeamed) {
          const fusionIdx = prompt.cards.findIndex(c => c.code === 1641882 && c.location === 4);
          assert.ok(fusionIdx >= 0, 'Equip target list must include the summoned Fusion 1641882');
          answer = { indices: [fusionIdx] };
        } else {
          const enemyIdx = prompt.cards.findIndex(c => c.controller === 1 && c.location === 4);
          assert.ok(enemyIdx >= 0, 'Drillbeam must target opponent face-up monster');
          answer = { indices: [enemyIdx] };
        }
      } else if (prompt.kind === 'places') {
        answer = { indices: [0] };
      } else if (prompt.opcode === 19) {
        answer = { value: prompt.choices[0].value };
      } else if (prompt.opcode === 13) {
        answer = { value: 0 };
      } else if (prompt.opcode === 16 && !prompt.forced) {
        answer = { value: -1 };
      } else {
        throw Error(`Unexpected prompt: ${JSON.stringify(prompt)}`);
      }
      host.respond(handle, responseBytes(prompt, answer));
    }
    assert.ok(senetDone && equipped && drillbeamed, 'c9762295 -> Normal Equip -> Primite Drillbeam chain must all succeed');
    assert.equal(host.count(handle, 0, 8), 1, 'Normal-Monster Equip Spell (5183693) must remain equipped on field');
    assert.equal(host.count(handle, 1, 4), 0, 'Opponent Blue-Eyes must be banished by Primite Drillbeam');
    assert.equal(host.count(handle, 1, 32), 1, 'Opponent Blue-Eyes must be in Banished zone');
    assert.deepEqual(host.logs, []);
  } finally {
    host.dispose();
  }
});

test('Onomatokage (55088578) has full 5 setcodes including 0x13a, and Card.IsController / IsRelatedToChain typo shims work in ocgcore.wasm', async () => {
  const fixture = `
Debug.ReloadFieldBegin(5*65536)
Debug.SetPlayerInfo(0,8000,0,0)
Debug.SetPlayerInfo(1,8000,0,0)
local kage=Debug.AddCard(55088578,0,0,LOCATION_HAND,0,POS_FACEDOWN)
local utopia=Debug.AddCard(8512558,0,0,LOCATION_HAND,0,POS_FACEDOWN)
Debug.ReloadFieldEnd()
for _,sc in ipairs({0x8f,0x54,0x59,0x82,0x13a}) do
  assert(kage:IsSetCard(sc),'Onomatokage (55088578) must match setcode '..string.format('0x%x',sc))
  assert(utopia:IsSetCard(sc),'Utopic Onomatopoeia (8512558) must match setcode '..string.format('0x%x',sc))
end
assert(kage:IsController(0),'Card.IsController shim must work for c96378317')
assert(not kage:IsController(1),'Card.IsController shim returns false for opponent')
assert(not kage:IsRelatedToChain(),'Card.IsRelatedToChain shim must work for c82970905')
`;
  const host = await CoreHost.create(data, { 'script/compat-onomatokage-typos.lua': fixture });
  try {
    const handle = host.createDuel(2031);
    assert.equal(host.preload(handle, 'script/compat-onomatokage-typos.lua'), 1, JSON.stringify(host.logs));
    assert.deepEqual(host.logs, []);
  } finally {
    host.dispose();
  }
});

test('DeckEditorModel identity/countCard/validateDeck resolve 2-hop alt-art rules-name chains (59128242 -> 59128241 -> 41463181)', () => {
  const make = (id, alias) => ({
    id, ot: 3, alias, setcode: '0', type: 0x4000021, atk: 2300, def: 5, level: 3,
    race: 0x80000, attribute: 0x04, category: 0, name: `card-${id}`, desc: '',
  });
  const base = make(41463181, 0);
  const retrain = make(59128241, 41463181);
  const altRetrain = make(59128242, 59128241);
  const filler = {
    id: 89631139, ot: 3, alias: 0, setcode: '0', type: 0x11, atk: 3000, def: 2500, level: 8,
    race: 0x2000, attribute: 0x10, category: 0, name: 'BEWD', desc: '',
  };
  const db = new Map([[base.id, base], [retrain.id, retrain], [altRetrain.id, altRetrain], [filler.id, filler]]);
  assert.equal(identity(altRetrain, db), 41463181);
  const deck = { name: 'test', main: Array(40).fill(89631139), extra: [41463181, 59128241, 59128242, 59128242], side: [] };
  assert.equal(countCard(deck, base, db), 4);
  assert.equal(countCard(deck, altRetrain, db), 4);
  const errs = validateDeck(deck, db, noBanlist);
  assert.ok(errs.some(e => e.includes('超过禁限数量 3')), `expected >3 error, got: ${JSON.stringify(errs)}`);
});
