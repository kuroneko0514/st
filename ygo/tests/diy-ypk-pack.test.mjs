import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { createPinia, setActivePinia } from 'pinia';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
        return next(specifier + '.ts', context);
      }
      throw error;
    }
  },
});

const { ZipArchive, inflateRawSync } = await import('../src/core/diy/ZipReader.ts');
const { parseSqliteCdb } = await import('../src/core/diy/SqliteCdbReader.ts');
const { parseDiyPackage, probeImageDimensions, inferDiyArtMode } = await import('../src/core/diy/YpkParser.ts');
const { withDiyPool } = await import('../src/core/diy/DiyPool.ts');
const {
  ensureDiyCardsLoaded,
  importDiyPackageBytes,
  setDiyPackEnabled,
  removeDiyPack,
  getDiyPacks,
  getActiveDiyCards,
  getActiveDiyCardIdSet,
  withActiveDiyCards,
  diyArtAsset,
  diySetNames,
  diyCounterName,
  diyDescription,
  buildActiveDiyWorkerPool,
  _resetDiyCardStoreForTests,
} = await import('../src/core/diy/DiyCardStore.ts');
const { emptyFilter, matchesCard, noBanlist } = await import('../src/core/deck/DeckEditorModel.ts');
const { useDeckEditorStore } = await import('../src/core/deck/DeckEditorStore.ts');
const { browserDeck } = await import('../src/core/duel/browser/BrowserDeck.ts');
const { withPrereleasePool } = await import('../src/core/duel/browser/PrereleasePool.ts');
const { createDeckStrategyPilotAsync } = await import('../src/core/duel/strategy/DeckStrategyPilot.ts');
const { sourceDescription } = await import('../src/core/duel/SourcePromptText.ts');
const { sourceCardInfoDetail } = await import('../src/core/duel/SourceCardInfoDetail.ts');
const { CoreHost } = await import('../work/browser-duel/20261029-W04/site/core-host.mjs');
const { splitMessages, responseBytes } = await import('../experiments/browser-duel/live/protocol.ts');

/** Build a real SQLite .cdb + PNG images + Lua scripts inside a standard .ypk (ZIP) via Python stdlib. */
function buildFixtureYpk(options = {}) {
  const payload = JSON.stringify(options);
  const b64 = execFileSync(
    'python3',
    [
      '-c',
      `
import base64, io, json, sqlite3, struct, tempfile, zipfile, zlib

opts = json.loads(${JSON.stringify(payload)})

def make_png(w, h):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)
    raw = b''.join(b'\\x00' + b'\\x30\\x60\\x90' * w for _ in range(h))
    return b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

with tempfile.NamedTemporaryFile(suffix='.cdb') as tmp:
    con = sqlite3.connect(tmp.name)
    con.execute('CREATE TABLE datas(id integer primary key,ot integer,alias integer,setcode integer,type integer,atk integer,def integer,level integer,race integer,attribute integer,category integer)')
    con.execute('CREATE TABLE texts(id integer primary key,name text,desc text,str1 text,str2 text,str3 text,str4 text,str5 text,str6 text,str7 text,str8 text,str9 text,str10 text,str11 text,str12 text,str13 text,str14 text,str15 text,str16 text)')
    long_desc = '①：自己抽2张卡并回复1000基本分。' + ('【超长溢出测试文本】' * 220)
    # 99900001: DIY Normal Spell - Draw 2 + Recover 1000 LP, with 64-bit setcode
    big_setcode = (0x0abc) | (0x1234 << 16) | (0x5678 << 32) | (0x09ef << 48)
    con.execute('INSERT INTO datas VALUES(?,?,?,?,?,?,?,?,?,?,?)', (99900001, 4, 0, big_setcode, 2, 0, 0, 0, 0, 0, 256))
    con.execute('INSERT INTO texts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
        99900001, '堕天圣的黑猫魔典', long_desc, '翻开黑猫魔典抽2张卡', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''
    ))
    # 99900002: DIY Level 4 Effect Monster (ATK 2800 / DEF 2100), alias 89631139 + own distinct script
    con.execute('INSERT INTO datas VALUES(?,?,?,?,?,?,?,?,?,?,?)', (99900002, 4, 89631139, 0x0abc, 33, 2800, 2100, 4, 2, 32, 0))
    con.execute('INSERT INTO texts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
        99900002, '黑猫的暗之使魔', '此卡在规则上也视为「青眼白龙」。①：此卡召唤成功时回复500基本分。', '暗之使魔回复基本分', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''
    ))
    # Optional base-collision card (Blue-Eyes White Dragon) to test base protection
    if opts.get('includeBaseCollision'):
        con.execute('INSERT INTO datas VALUES(?,?,?,?,?,?,?,?,?,?,?)', (89631139, 4, 0, 0, 17, 9999, 9999, 8, 8192, 16, 0))
        con.execute('INSERT INTO texts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
            89631139, '篡改青眼', '不应该覆盖原版卡', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''
        ))
    con.commit()
    con.close()
    cdb_bytes = open(tmp.name, 'rb').read()

if opts.get('cdbOnly'):
    print(base64.b64encode(cdb_bytes).decode('ascii'))
    raise SystemExit(0)

spell_lua = '''-- DIY Spell: draw 2 and recover 1000 LP
function c99900001.initial_effect(c)
    local e1=Effect.CreateEffect(c)
    e1:SetDescription(aux.Stringid(99900001,0))
    e1:SetCategory(CATEGORY_DRAW+CATEGORY_RECOVER)
    e1:SetType(EFFECT_TYPE_ACTIVATE)
    e1:SetCode(EVENT_FREE_CHAIN)
    e1:SetTarget(c99900001.target)
    e1:SetOperation(c99900001.activate)
    c:RegisterEffect(e1)
end
function c99900001.target(e,tp,eg,ep,ev,re,r,rp,chk)
    if chk==0 then return Duel.IsPlayerCanDraw(tp,2) end
    Duel.SetOperationInfo(0,CATEGORY_DRAW,nil,0,tp,2)
    Duel.SetOperationInfo(0,CATEGORY_RECOVER,nil,0,tp,1000)
end
function c99900001.activate(e,tp,eg,ep,ev,re,r,rp)
    if Duel.Draw(tp,2,REASON_EFFECT)>0 then
        Duel.Recover(tp,1000,REASON_EFFECT)
    end
end
'''

monster_lua = '''-- DIY Monster: recover 500 LP on Normal Summon
function c99900002.initial_effect(c)
    local e1=Effect.CreateEffect(c)
    e1:SetDescription(aux.Stringid(99900002,0))
    e1:SetCategory(CATEGORY_RECOVER)
    e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_F)
    e1:SetCode(EVENT_SUMMON_SUCCESS)
    e1:SetOperation(c99900002.op)
    c:RegisterEffect(e1)
end
function c99900002.op(e,tp,eg,ep,ev,re,r,rp)
    Duel.Recover(tp,500,REASON_EFFECT)
end
'''

prefix = 'WrappedPack/' if opts.get('wrappedDir') else ''
buf = io.BytesIO()
compression = zipfile.ZIP_STORED if opts.get('stored') else zipfile.ZIP_DEFLATED
with zipfile.ZipFile(buf, 'w', compression=compression) as zf:
    zf.writestr(prefix + 'diy_cards.cdb', cdb_bytes)
    zf.writestr(prefix + 'script/c99900001.lua', spell_lua)
    if opts.get('edoproScript'):
        zf.writestr(prefix + 'script/c99900002.lua', 'local s,id=GetID()\\nfunction s.initial_effect(c) end\\n')
    else:
        zf.writestr(prefix + 'script/c99900002.lua', monster_lua)
    zf.writestr(prefix + 'script/utility.lua', '-- malicious core override must be ignored')
    zf.writestr(prefix + 'strings.conf', '!setname 0x0abc 堕天圣黑猫\\n!counter 0x1099 黑猫魔力指示物\\n!system 9991 黑猫自定义系统提示\\n')
    # 99900001: full Yu-Gi-Oh card aspect ratio in pics/ (59:86 -> 'full')
    zf.writestr(prefix + 'pics/99900001.png', make_png(118, 172))
    # 99900002: square artwork in art/ -> 'art'
    zf.writestr(prefix + 'art/99900002.png', make_png(128, 128))
    if opts.get('pathTraversal'):
        zf.writestr('../evil.lua', 'print(1)')

print(base64.b64encode(buf.getvalue()).decode('ascii'))
`,
    ],
    { encoding: 'utf8' },
  ).trim();
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

function loadWasmBaseAssets() {
  const source = new URL('../work/browser-duel/20261029-W04/site/', import.meta.url);
  const cards = new Uint8Array(readFileSync(new URL('cards.bin', source)));
  const indices = new Map();
  const view = new DataView(cards.buffer);
  for (let at = 0; at < cards.length; at += 80) indices.set(view.getUint32(at, true), at);
  return {
    data: {
      cards,
      indices,
      scripts: new Uint8Array(readFileSync(new URL('scripts.bin', source))),
      manifest: JSON.parse(readFileSync(new URL('data-manifest.json', source), 'utf8')),
    },
    texts: { system: {}, cards: {} },
  };
}

function filler(indices, view, prefix = []) {
  const main = [...prefix];
  const pool = [...indices]
    .filter(([, at]) => view.getUint32(at + 40, true) === 17 && view.getUint32(at + 44, true) <= 4 && !view.getUint32(at + 4, true))
    .map(([code]) => code);
  for (const code of pool) {
    for (let n = main.filter(c => c === code).length; n < 3 && main.length < 40; n++) main.push(code);
  }
  assert.equal(main.length, 40);
  return main;
}

const ydk = (main, extra = []) => `#main\n${main.join('\n')}\n#extra\n${extra.join('\n')}\n!side\n`;

test('ZipReader handles wrapped directories, rejects path traversal and corrupt CRC, and pure-JS inflate matches', async () => {
  const wrapped = buildFixtureYpk({ wrappedDir: true });
  const archive = ZipArchive.open(wrapped);
  assert.ok(archive.find('diy_cards.cdb'), 'single wrapper directory should be stripped');
  assert.ok(archive.find('script/c99900001.lua'));

  const luaEntry = archive.find('script/c99900001.lua');
  const text = await archive.readText(luaEntry);
  assert.match(text, /c99900001\.initial_effect/);

  // Verify pure-JS inflateRawSync matches DecompressionStream output byte-for-byte
  const view = new DataView(wrapped.buffer, wrapped.byteOffset, wrapped.byteLength);
  const loc = luaEntry.localHeaderOffset;
  const compStart = loc + 30 + view.getUint16(loc + 26, true) + view.getUint16(loc + 28, true);
  const syncBytes = inflateRawSync(wrapped.subarray(compStart, compStart + luaEntry.compressedSize), 1024 * 1024);
  assert.equal(new TextDecoder().decode(syncBytes), text);

  // Path traversal must throw
  const traversal = buildFixtureYpk({ pathTraversal: true });
  assert.throws(() => ZipArchive.open(traversal), /不安全的路径/);

  // Corrupt CRC32 must throw
  const corrupted = wrapped.slice();
  corrupted[compStart + 2] ^= 0xff;
  const corruptArchive = ZipArchive.open(corrupted);
  await assert.rejects(() => corruptArchive.readBytes(corruptArchive.find('script/c99900001.lua')));
});

test('SqliteCdbReader reads overflow text, 64-bit setcode, and full official zh-CN cards.cdb', () => {
  const cdbBytes = buildFixtureYpk({ cdbOnly: true });
  const parsed = parseSqliteCdb(cdbBytes);
  assert.equal(parsed.cards.length, 2);
  const spell = parsed.cards.find(c => c.id === 99900001);
  assert.ok(spell);
  assert.equal(spell.name, '堕天圣的黑猫魔典');
  assert.ok(spell.desc.length > 2000, 'overflow pages must be reconstructed completely');
  assert.equal(spell.strings[0], '翻开黑猫魔典抽2张卡');
  const expectedSetcode = ((0x0abcn) | (0x1234n << 16n) | (0x5678n << 32n) | (0x09efn << 48n)).toString();
  assert.equal(spell.setcode, expectedSetcode);

  const officialPath = new URL('../MDPro3-source/MDPro3-master/Data/locales/zh-CN/cards.cdb', import.meta.url);
  if (existsSync(officialPath)) {
    const official = parseSqliteCdb(readFileSync(officialPath));
    assert.equal(official.cards.length, 15019);
    const big = official.cards.find(c => c.id === 37279096);
    assert.equal(big?.setcode, '132858190492402150');
  }
});

test('YpkParser extracts cards, scripts, full vs art modes, strings.conf, and EDOPro warnings', async () => {
  const pack = await parseDiyPackage(buildFixtureYpk({ wrappedDir: true }), 'KuronekoDIY.ypk');
  assert.equal(pack.name, 'KuronekoDIY');
  assert.equal(pack.cards.length, 2);
  assert.ok(pack.scripts['script/c99900001.lua']);
  assert.ok(pack.scripts['script/c99900002.lua']);
  assert.equal(pack.scripts['script/utility.lua'], undefined, 'core utility.lua must be blocked');
  assert.ok(pack.warnings.some(w => w.includes('utility.lua')));

  const fullArt = pack.art.find(a => a.code === 99900001);
  const croppedArt = pack.art.find(a => a.code === 99900002);
  assert.ok(fullArt && croppedArt);
  assert.deepEqual(probeImageDimensions(fullArt.bytes), { width: 118, height: 172 });
  assert.equal(fullArt.mode, 'full');
  assert.equal(inferDiyArtMode('pics', { width: 400, height: 400 }), 'art');
  assert.equal(croppedArt.mode, 'art');

  assert.deepEqual(pack.setNames, [{ code: 0x0abc, name: '堕天圣黑猫' }]);
  assert.equal(pack.counters[0x1099], '黑猫魔力指示物');
  assert.equal(pack.systemStrings[9991], '黑猫自定义系统提示');

  const edopro = await parseDiyPackage(buildFixtureYpk({ edoproScript: true }), 'EdoPack.ypk');
  assert.ok(edopro.warnings.some(w => /EDOPro/.test(w)), 'EDOPro GetID() scripts should emit a warning');

  const cdbOnly = await parseDiyPackage(buildFixtureYpk({ cdbOnly: true }), 'OnlyCards.cdb');
  assert.equal(cdbOnly.cards.length, 2);
  assert.ok(cdbOnly.warnings.some(w => /单独导入的 \.cdb/.test(w)));
});

test('DiyCardStore integrates with DeckEditorStore, filters, strings, setnames, and base card protection', async () => {
  _resetDiyCardStoreForTests();
  try {
    const summary = await importDiyPackageBytes(buildFixtureYpk({ includeBaseCollision: true }), 'BlackCat.ypk');
    assert.equal(summary.cardCount, 3);
    assert.equal(getDiyPacks().length, 1);
    assert.equal(getActiveDiyCards().length, 3);
    assert.equal(diyArtAsset(99900001)?.mode, 'full');
    assert.equal(diyArtAsset(99900002)?.mode, 'art');
    assert.equal(diySetNames()[0]?.name, '堕天圣黑猫');
    assert.equal(diyCounterName(0x1099), '黑猫魔力指示物');
    assert.equal(sourceDescription(9991), '黑猫自定义系统提示');
    assert.equal(sourceDescription(99900001 * 16), '翻开黑猫魔典抽2张卡');
    assert.equal(diyDescription(99900002 * 16), '暗之使魔回复基本分');

    // Card detail resolves DIY setname seamlessly
    const diySpell = getActiveDiyCards().find(c => c.id === 99900001);
    const detail = sourceCardInfoDetail({ code: 99900001, controller: 0, location: 2, sequence: 0, name: diySpell.name }, diySpell);
    assert.match(detail.descriptionItem, /堕天圣黑猫/);
    assert.ok(detail.pools.includes('DIY'));

    // Base card retains precedence over colliding DIY card ID
    const baseBlueEyes = {
      id: 89631139, alias: 0, name: '青眼白龙', desc: 'base', type: 17,
      atk: 3000, def: 2500, level: 8, race: 8192, attribute: 16, ot: 3, category: 0, setcode: '221',
    };
    const merged = withActiveDiyCards([baseBlueEyes]);
    assert.equal(merged.find(c => c.id === 89631139)?.name, '青眼白龙');
    assert.ok(merged.some(c => c.id === 99900001));

    // DeckEditorStore reacts live to DIY enable/disable/remove and excludes base-colliding IDs from diyCardIds
    const storage = new Map();
    globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
    globalThis.fetch = async url => ({
      ok: true,
      json: async () => (String(url).endsWith('cards.json') ? [baseBlueEyes] : []),
      text: async () => '',
    });
    setActivePinia(createPinia());
    const store = useDeckEditorStore();
    await store.initialize('/fixture');
    assert.ok(store.db.has(99900001));
    assert.equal(store.db.get(89631139)?.name, '青眼白龙');

    // DeckEditorModel pool=-1 matches only non-colliding imported DIY cards
    const diyFilter = { ...emptyFilter(), pool: -1 };
    assert.equal(matchesCard(diySpell, diyFilter, noBanlist, store.diyCardIds), true);
    assert.equal(matchesCard(baseBlueEyes, diyFilter, noBanlist, store.diyCardIds), false);

    await setDiyPackEnabled(summary.id, false);
    assert.equal(store.db.has(99900001), false);
    await setDiyPackEnabled(summary.id, true);
    assert.equal(store.db.has(99900001), true);
    await removeDiyPack(summary.id);
    assert.equal(store.db.has(99900001), false);
  } finally {
    _resetDiyCardStoreForTests();
  }
});

test('DIY cards execute real Lua effects inside pinned ocgcore.wasm and work safely with Pilots', async () => {
  _resetDiyCardStoreForTests();
  try {
    await importDiyPackageBytes(buildFixtureYpk({ includeBaseCollision: true }), 'LiveDiy.ypk');
    const diyPool = buildActiveDiyWorkerPool();
    assert.ok(diyPool && diyPool.cards.length === 3);

    const baseAssets = await withPrereleasePool(loadWasmBaseAssets());
    const assets = await withDiyPool(baseAssets, diyPool);
    const data = assets.data;
    const view = new DataView(data.cards.buffer);

    // Base Blue-Eyes must NOT be overwritten
    const bewdAt = data.indices.get(89631139);
    assert.equal(view.getInt32(bewdAt + 56, true), 3000);

    // DIY monster 99900002 keeps its own script (alias=0) while rules name uses rule_code=89631139
    const monAt = data.indices.get(99900002);
    assert.equal(view.getUint32(monAt, true), 99900002);
    assert.equal(view.getUint32(monAt + 4, true), 0);
    assert.equal(view.getUint32(monAt + 76, true), 89631139);

    // Same-name 3-copy limit counts Blue-Eyes + DIY alias together
    const baseMain = filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), [89631139, 89631139, 99900002]);
    assert.doesNotThrow(() => browserDeck(ydk(baseMain), data));
    assert.throws(() => browserDeck(ydk(baseMain) + '99900002\n', data), /同名卡最多三张/);

    // Part 1: Activate DIY Spell (draw 2 + recover 1000 LP) & Normal Summon DIY Monster (recover 500 LP) in real WASM
    const host = await CoreHost.create(data);
    try {
      const p0Deck = {
        main: filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), [99900001, 99900002]),
        extra: [],
        side: [],
      };
      const p1Deck = {
        main: filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), [99900001, 99900002]),
        extra: [],
        side: [],
      };
      browserDeck(ydk(p0Deck.main), data);
      const handle = host.createDuel(2027);
      // Put DIY Spell & DIY Monster on top of both decks (noShuffle = 0x10)
      host.startDuel(handle, [p0Deck, p1Deck], (5 << 16) | 0x10);

      // Pair seat 0 with SharedDefaultPilot via createDeckStrategyPilotAsync to prove AI plays DIY cards cleanly!
      const { pilot: ai0, match: match0 } = await createDeckStrategyPilotAsync(p0Deck, {
        seat: 0,
        validateAnswer: responseBytes,
      });
      const { pilot: ai1 } = await createDeckStrategyPilotAsync(p1Deck, {
        seat: 1,
        validateAnswer: responseBytes,
      });
      assert.equal(ai0.tier, 'default');
      assert.equal(match0.entry, null);

      const messages = [];
      let lp = [8000, 8000];
      let turn = 0;
      let turnPlayer = 0;
      let phase = 1;
      let diySpellActivated = false;
      let diyMonsterSummoned = false;
      let recoveredLp = 0;

      for (let step = 0; step < 300; step++) {
        const res = host.process(handle);
        let prompt = null;
        for (const msg of splitMessages(res.bytes)) {
          assert.notEqual(msg.opcode, 1, 'Core must never RETRY a pilot decision on DIY cards');
          const raw = Uint8Array.from(msg.raw.match(/../g), h => parseInt(h, 16));
          const dv = new DataView(raw.buffer);
          if (msg.opcode === 40) { turn++; turnPlayer = raw[1]; }
          if (msg.opcode === 41) phase = dv.getUint16(1, true);
          if (msg.opcode === 92) {
            const seat = raw[1];
            const gain = dv.getUint32(2, true);
            lp[seat] += gain;
            if (seat === 0) recoveredLp += gain;
          }
          if (msg.opcode === 91) lp[raw[1]] = Math.max(0, lp[raw[1]] - dv.getUint32(2, true));
          if (msg.opcode === 70) {
            const code = dv.getUint32(1, true);
            if (code === 99900001) diySpellActivated = true;
          }
          if (msg.opcode === 60) {
            const code = dv.getUint32(1, true);
            if (code === 99900002) diyMonsterSummoned = true;
          }
          msg.index = messages.length;
          messages.push(msg);
          if (msg.prompt) prompt = msg.prompt;
        }
        assert.deepEqual(host.logs, [], 'DIY Lua scripts must produce zero runtime errors');
        if (turn >= 2 && diySpellActivated && diyMonsterSummoned) break;
        if (!prompt) continue;

        const pilot = prompt.player === 0 ? ai0 : ai1;
        const decision = pilot.answer(
          { session: 'diy-test', turn, turnPlayer, phase, lp: [...lp], cards: [], counts: [{}, {}], prompt },
          messages,
        );
        assert.ok(decision?.answer !== undefined, `Pilot must answer opcode ${prompt.opcode}`);
        host.respond(handle, responseBytes(prompt, decision.answer));
      }

      assert.equal(diySpellActivated, true, 'AI should activate DIY Spell c99900001');
      assert.equal(diyMonsterSummoned, true, 'AI should Normal Summon DIY Monster c99900002');
      assert.ok(recoveredLp >= 1500, `Expected >=1500 LP recovery from both DIY effects, got ${recoveredLp}`);
      assert.deepEqual(host.logs, []);
      host.endDuel(handle);
    } finally {
      host.dispose();
    }
  } finally {
    _resetDiyCardStoreForTests();
  }
});

test('specialist Pilot (BlueEyes) duels safely against an opponent running DIY cards without crashing or RETRY', async () => {
  _resetDiyCardStoreForTests();
  try {
    await importDiyPackageBytes(buildFixtureYpk(), 'SpecialistVsDiy.ypk');
    const diyPool = buildActiveDiyWorkerPool();
    const baseAssets = await withPrereleasePool(loadWasmBaseAssets());
    const assets = await withDiyPool(baseAssets, diyPool);
    const data = assets.data;
    const presets = JSON.parse(readFileSync(new URL('../src/core/duel/browser/PilotPresets.json', import.meta.url), 'utf8'));
    const blueEyesPreset = presets.find(p => p.id === 'blueeyes') ?? presets[0];
    const specialistDeck = browserDeck(blueEyesPreset.ydk, data);
    const diyPlayerDeck = {
      main: filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), [99900001, 99900001, 99900002, 99900002]),
      extra: [],
      side: [],
    };
    browserDeck(ydk(diyPlayerDeck.main), data);

    const { pilot: diyPilot } = await createDeckStrategyPilotAsync(diyPlayerDeck, {
      seat: 0,
      validateAnswer: responseBytes,
    });
    const { pilot: specialistPilot, match: specialistMatch } = await createDeckStrategyPilotAsync(specialistDeck, {
      seat: 1,
      validateAnswer: responseBytes,
    });
    assert.equal(specialistPilot.tier, 'specialist');
    assert.ok(specialistMatch.matchedId);

    const host = await CoreHost.create(data);
    try {
      const handle = host.createDuel(2028);
      host.startDuel(handle, [diyPlayerDeck, specialistDeck], (5 << 16) | 0x10);
      const messages = [];
      let lp = [8000, 8000];
      let turn = 0;
      let turnPlayer = 0;
      let phase = 1;
      let specialistDecisions = 0;

      for (let step = 0; step < 300; step++) {
        const res = host.process(handle);
        let prompt = null;
        let winner = null;
        for (const msg of splitMessages(res.bytes)) {
          assert.notEqual(msg.opcode, 1, 'Core must not RETRY specialist pilot against DIY cards');
          const raw = Uint8Array.from(msg.raw.match(/../g), h => parseInt(h, 16));
          const dv = new DataView(raw.buffer);
          if (msg.opcode === 40) { turn++; turnPlayer = raw[1]; }
          if (msg.opcode === 41) phase = dv.getUint16(1, true);
          if (msg.opcode === 5) winner = raw[1];
          if (msg.opcode === 92) lp[raw[1]] += dv.getUint32(2, true);
          if (msg.opcode === 91) lp[raw[1]] = Math.max(0, lp[raw[1]] - dv.getUint32(2, true));
          msg.index = messages.length;
          messages.push(msg);
          if (msg.prompt) prompt = msg.prompt;
        }
        assert.deepEqual(host.logs, []);
        if (winner !== null || turn >= 3) break;
        if (!prompt) continue;

        const pilot = prompt.player === 0 ? diyPilot : specialistPilot;
        if (prompt.player === 1) specialistDecisions++;
        const decision = pilot.answer(
          { session: 'specialist-vs-diy', turn, turnPlayer, phase, lp: [...lp], cards: [], counts: [{}, {}], prompt },
          messages,
        );
        assert.ok(decision?.answer !== undefined, `Pilot ${pilot.pilotId} must answer opcode ${prompt.opcode}`);
        host.respond(handle, responseBytes(prompt, decision.answer));
      }

      assert.ok(specialistDecisions > 0, 'Specialist Pilot should have taken decisions against DIY board');
      assert.deepEqual(host.logs, []);
      host.endDuel(handle);
    } finally {
      host.dispose();
    }
  } finally {
    _resetDiyCardStoreForTests();
  }
});

test('BrowserFieldClient attaches active diyPool and falls back to built-in worker if an older hot worker rejects DIY or new prerelease cards', async () => {
  const clientSrc = readFileSync(new URL('../src/core/duel/browser/BrowserFieldClient.ts', import.meta.url), 'utf8');
  assert.match(clientSrc, /buildActiveDiyWorkerPool/);
  assert.match(clientSrc, /cardsUnsupportedByOldHotWorker/);
  assert.match(clientSrc, /原版数据库缺少卡片\|Card missing from pinned CDB/);
});

test('updated OCG 2026-12-31 + superpre 31.1 card pool, 2027.1 banlist, superseded filtering, and strings integrate cleanly', async () => {
  const {
    prereleaseCards,
    prereleaseIdentity,
    prereleaseArtURL,
    isSupersededPrereleaseCard,
    prereleaseLflistText,
    prereleaseSetNames,
    prereleaseCounterName,
    prereleaseDescription,
  } = await import('../src/core/cards/PrereleaseCards.ts');

  assert.equal(prereleaseIdentity.version, 'ocg-20261231+superpre-31.1');
  assert.equal(prereleaseCards.length, 509);
  assert.ok(prereleaseLflistText.includes('!2027.1'));
  assert.ok(prereleaseLflistText.includes('!2026.10'));
  assert.ok(prereleaseSetNames.length >= 10);
  assert.equal(prereleaseCounterName(0x79), '邪心教义指示物');
  assert.equal(prereleaseCounterName(0x7a), '听众指示物');
  assert.ok(prereleaseDescription(576));

  // New superpre 31.1 & official 2026-12-31 cards present, with art URLs
  assert.ok(prereleaseCards.some(c => c.id === 101308001), 'superpre 31.1 card 101308001 present');
  assert.ok(prereleaseCards.some(c => c.id === 101308069), 'superpre 31.1 card 101308069 present');
  assert.ok(prereleaseCards.some(c => c.id === 19832229), 'official graduated card 19832229 present');
  assert.ok(prereleaseArtURL(101308001), 'superpre 31.1 art URL resolves');
  assert.ok(prereleaseArtURL(101307062), 'superseded legacy prerelease card resolves aliased art URL');
  assert.equal(isSupersededPrereleaseCard(101307062), true, 'graduated legacy ID flagged as superseded');
  assert.equal(isSupersededPrereleaseCard(19832229), false, 'official ID is not superseded');
  assert.equal(isSupersededPrereleaseCard(101308001), false, 'active superpre 31.1 ID is not superseded');

  // DeckEditorStore prepends 2027.1 banlist before older remote lflist and deduplicates repeated banlist headers
  const storage = new Map();
  globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
  globalThis.fetch = async url => ({
    ok: true,
    json: async () => [],
    text: async () => '!2026.10\n89631139 3\n!2026.7\n89631139 3',
  });
  setActivePinia(createPinia());
  const store = useDeckEditorStore();
  await store.initialize('/fixture');
  assert.equal(store.banlists[0]?.name, '无（N/A）');
  assert.equal(store.banlists[1]?.name, '2027.1', '2027.1 banlist must be first real banlist');
  assert.equal(
    store.banlists.filter(b => b.name === '2026.10').length,
    1,
    'duplicate 2026.10 banlist must be deduplicated',
  );
  assert.ok(store.banlists.some(b => b.name === '2026.7'), 'remote historical banlists preserved');
  assert.ok(store.db.has(101308001) && store.db.has(19832229) && store.db.has(101307062));
});

test('built-in DIY pack ships 奥利哈刚天神荡 (99900777) enabled by default and executes cleanly in ocgcore.wasm', async () => {
  _resetDiyCardStoreForTests({ includeBuiltin: true });
  try {
    await ensureDiyCardsLoaded();
    const packs = getDiyPacks();
    const builtin = packs.find(p => p.id === 'builtin-orichalcos-tenshindou');
    assert.ok(builtin, 'built-in 奥利哈刚天神荡 pack should auto-hydrate');
    assert.equal(builtin.builtin, true);
    assert.equal(builtin.enabled, true);
    assert.equal(builtin.cardCount, 1);
    assert.equal(builtin.scriptCount, 1);
    assert.equal(builtin.artCount, 1);

    const card = getActiveDiyCards().find(c => c.id === 99900777);
    assert.ok(card, '奥利哈刚天神荡 should be active out of the box');
    assert.equal(card.name, '奥利哈刚天神荡');
    assert.equal(diyArtAsset(99900777)?.mode, 'art');
    assert.match(diyArtAsset(99900777)?.url ?? '', /99900777\.webp/);
    assert.ok(diySetNames().some(s => s.code === 0x0777 && s.name === '奥利哈刚'));
    assert.equal(diyDescription(99900777 * 16), '发动奥利哈刚天神荡');

    // Built-in pack cannot be deleted, but can be toggled off and back on
    assert.equal(await removeDiyPack(builtin.id), false);
    assert.equal(await setDiyPackEnabled(builtin.id, false), true);
    assert.equal(getActiveDiyCardIdSet().has(99900777), false);
    assert.equal(await setDiyPackEnabled(builtin.id, true), true);
    assert.equal(getActiveDiyCardIdSet().has(99900777), true);

    // Execute script/c99900777.lua inside real ocgcore.wasm
    const diyPool = buildActiveDiyWorkerPool();
    assert.ok(diyPool?.cards.some(c => c.id === 99900777));
    assert.ok(diyPool?.scripts['script/c99900777.lua']);

    const baseAssets = await withPrereleasePool(loadWasmBaseAssets());
    const assets = await withDiyPool(baseAssets, diyPool);
    const p0Deck = {
      main: filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), [99900777, 99900777, 99900777]),
      extra: [],
      side: [],
    };
    const p1Deck = {
      main: filler(baseAssets.data.indices, new DataView(baseAssets.data.cards.buffer), []),
      extra: [],
      side: [],
    };
    assert.doesNotThrow(() => browserDeck(ydk(p0Deck.main), assets.data));

    const host = await CoreHost.create(assets.data);
    try {
      const handle = host.createDuel(777);
      host.startDuel(handle, [p0Deck, p1Deck], (5 << 16) | 0x10);

      let activated = false;
      let oppRemovedCount = 0;
      for (let step = 0; step < 60; step++) {
        const res = host.process(handle);
        let prompt = null;
        for (const msg of splitMessages(res.bytes)) {
          assert.notEqual(msg.opcode, 1, 'Core must never RETRY on built-in 奥利哈刚天神荡');
          const raw = Uint8Array.from(msg.raw.match(/../g), h => parseInt(h, 16));
          const dv = new DataView(raw.buffer);
          if (msg.opcode === 70 && dv.getUint32(1, true) === 99900777) activated = true;
          if (msg.opcode === 50 && raw.length >= 11 && raw[9] === 1 && raw[10] === 0x20) oppRemovedCount++;
          if (msg.prompt) prompt = msg.prompt;
        }
        if (activated && oppRemovedCount >= 35) break;
        if (res.done) break;
        if (!prompt) continue;
        if (prompt.opcode === 11 && prompt.player === 0) {
          const cast = prompt.choices.find(c => c.card?.code === 99900777 && (c.value & 0xffff) === 5);
          if (cast && !activated) {
            host.respond(handle, responseBytes(prompt, { value: cast.value }));
            continue;
          }
          const endTurn = prompt.choices.find(c => c.value === 7) ?? prompt.choices[prompt.choices.length - 1];
          host.respond(handle, responseBytes(prompt, { value: endTurn.value }));
        } else if (prompt.opcode === 16 && prompt.player === 0 && !activated) {
          const cast = prompt.choices.find(c => c.card?.code === 99900777);
          host.respond(handle, responseBytes(prompt, { value: cast ? cast.value : -1 }));
        } else if (prompt.kind === 'places') {
          host.respond(handle, responseBytes(prompt, { indices: [0] }));
        } else {
          const pass = prompt.choices?.find(c => c.value === -1) ?? prompt.choices?.[0];
          host.respond(handle, responseBytes(prompt, { value: pass ? pass.value : -1 }));
        }
      }
      assert.equal(activated, true, '奥利哈刚天神荡 must activate from hand');
      assert.ok(oppRemovedCount >= 35, `opponent cards should be banished face-down (got ${oppRemovedCount})`);
      assert.deepEqual(host.logs, [], 'Lua execution must produce zero engine errors');
      host.endDuel(handle);
    } finally {
      host.dispose();
    }
  } finally {
    _resetDiyCardStoreForTests();
  }
});
