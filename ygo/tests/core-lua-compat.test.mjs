import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withPrereleasePool, CORE_LUA_COMPAT_VERSION } from '../src/core/duel/browser/PrereleasePool.ts';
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
