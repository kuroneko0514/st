import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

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

const require = createRequire(import.meta.url);
const sfc = require('vue/compiler-sfc');
const ts = require('typescript');

function read(rel) {
  return readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
}

function extractBoardMethods(names, bindings) {
  const src = read('src/components/DuelBoard3D.vue');
  const { descriptor } = sfc.parse(src, { filename: 'DuelBoard3D.vue' });
  const js = ts.transpileModule(descriptor.scriptSetup.content, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const blocks = names.map(name => {
    const start = js.search(new RegExp(`(?:async\\s+)?function\\s+${name}\\b`));
    assert.ok(start >= 0, `missing function ${name} in DuelBoard3D.vue`);
    let depth = 0, opened = false, end = start;
    for (; end < js.length; end++) {
      if (js[end] === '{') { depth++; opened = true; }
      else if (js[end] === '}' && opened && --depth === 0) { end++; break; }
    }
    return js.slice(start, end);
  });
  const state = {
    applyingExternalAppearance: false,
    externalAppearanceSyncChain: Promise.resolve(),
  };
  const fn = new Function(
    '__state__',
    ...Object.keys(bindings),
    `let { applyingExternalAppearance, externalAppearanceSyncChain } = __state__;
${blocks.join('\n')}
return { ${names.join(', ')} };`,
  );
  return fn(state, ...Object.values(bindings));
}

test('DuelBoard3D syncExternalAppearance updates live player mate/stand/field/grave/protector and respects active duel opponent', async t => {
  const store = new Map();
  const prevLS = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
  };
  t.after(() => { globalThis.localStorage = prevLS; });

  const prefs = await import('../src/core/duel/DuelPreferences.ts');

  // Initial state: default mate 1000001, low preset with matesEnabled=false
  const choices = [{ mate: 1000001, stand: 1110001 }, { mate: 1000001, stand: 1110001 }];
  const backs = [1070001, 1070001];
  const appliedPerf = [];
  const replaced = [];
  const graveCalls = [];
  let nearField = 'Mat_001', farField = 'Mat_001';

  const scene = {
    ready: Promise.resolve(),
    applyPerformanceSettings(p) { appliedPerf.push(p); },
    async setGraveKit(side, id) { graveCalls.push([side, id]); return true; },
    peripherals: {
      inspect: () => ({ choices }),
      async replace(side, kind, id, model) {
        replaced.push({ side, kind, id, model });
        choices[side][kind] = id;
        return true;
      },
    },
    cardModels: {
      protectors: { choices: backs },
      async setProtector(side, id) { backs[side] = id; return true; },
    },
  };
  const duelFieldAPI = {
    getPlayerField: () => ({ id: nearField }),
    getOpponentField: () => ({ id: farField }),
    async setPlayerField(id) { nearField = id; },
    async setOpponentField(id) { farField = id; },
  };

  const savedAppearance = { near: 'Mat_001', far: 'Mat_001', nearGrave: 'Grave_002', farGrave: 'Grave_002', autoOpponent: true };
  const autoOpponentAppearance = { value: true };
  const perfSettings = { value: prefs.presetPerformanceSettings('low', false) };
  const nearTheme = { value: 'Mat_001' };
  const farTheme = { value: 'Mat_001' };
  const graveKits = { near: 'Grave_002', far: 'Grave_002' };
  const sessionAppearance = { accessories: [{ mate: 1000001, stand: 1110001, protector: 1070001 }, { mate: 1000001, stand: 1110001, protector: 1070001 }] };
  const protectorRevision = { value: 0 };
  const mateRevision = { value: 0 };
  let nativeState = null;

  const { syncExternalAppearance } = extractBoardMethods(
    ['syncPerfFromStorage', 'syncExternalAppearance'],
    {
      ...prefs,
      savedAppearance,
      autoOpponentAppearance,
      perfSettings,
      nearTheme,
      farTheme,
      graveKits,
      sessionAppearance,
      protectorRevision,
      mateRevision,
      duelFieldAPI,
      mounted: true,
      scene3D: scene,
      get nativeState() { return nativeState; },
      standPrefab: (id, side) => `Stand_${id}_${side}`,
      mateModelPrefab: id => `Mate_${id}`,
      protectorItems: [1070001, 1070050, 1070099].map(id => ({ id })),
    },
  );

  // Simulate user changing mate, stand, field, grave, protector, autoOpponent, and enabling 3D mates from status bar
  prefs.saveAccessory(0, 'mate', 1003003);
  prefs.saveAccessory(0, 'stand', 1110012);
  prefs.saveAccessory(0, 'protector', 1070050);
  prefs.saveAccessory(1, 'mate', 1000003);
  prefs.saveDuelPreference(prefs.FIELD_APPEARANCE_KEY, {
    near: 'Mat_010',
    far: 'Mat_020',
    nearGrave: 'Grave_005',
    farGrave: 'Grave_008',
    autoOpponent: false,
  });
  prefs.saveDuelPerformanceSettings({ ...prefs.presetPerformanceSettings('low', false), matesEnabled: true });

  await syncExternalAppearance(scene, true);

  assert.equal(perfSettings.value.matesEnabled, true);
  assert.equal(appliedPerf.length, 1);
  assert.equal(autoOpponentAppearance.value, false);
  assert.equal(nearTheme.value, 'Mat_010');
  assert.equal(farTheme.value, 'Mat_020');
  assert.deepEqual(graveKits, { near: 'Grave_005', far: 'Grave_008' });
  assert.equal(choices[0].mate, 1003003);
  assert.equal(choices[0].stand, 1110012);
  assert.equal(choices[1].mate, 1000003);
  assert.equal(backs[0], 1070050);
  assert.equal(mateRevision.value, 1);
  assert.equal(protectorRevision.value, 1);

  // During an active duel (includeOpponent=false), changing player mate still syncs side 0 without overwriting opponent side 1
  prefs.saveAccessory(0, 'mate', 1003005);
  prefs.saveAccessory(1, 'mate', 1000009);
  await syncExternalAppearance(scene, false);
  assert.equal(choices[0].mate, 1003005);
  assert.equal(choices[1].mate, 1000003, 'active duel opponent mate must stay untouched');
  assert.equal(mateRevision.value, 2);
});

test('DuelBoard3D wires storage listener, standby visibility sync, prepareDuelStart near sync, and MateSettings revision key', () => {
  const board = read('src/components/DuelBoard3D.vue');
  assert.ok(board.includes('<MateSettings :key="mateRevision"'));
  assert.ok(board.includes("window.addEventListener('storage', onAppearanceStorageSync);"));
  assert.ok(board.includes("window.removeEventListener('storage', onAppearanceStorageSync);"));
  assert.ok(board.includes('const targetNearMate = savedNear.mate;'));
  assert.ok(board.includes('const targetNearStand = savedNear.stand;'));
  assert.ok(board.includes('const targetNearField = latestField.near;'));
  assert.ok(board.includes('mates: [targetNearMate, targetFarMate]'));
  assert.ok(board.includes('if (becameVisible && scene3D && !sceneInitializing.value)'));
});

test('built status_bar.html supports autoOpponent toggle, disabled 3D mates banner, fixed dock thumb reload, and storage sync', () => {
  const html = read('card/duel-omniverse-city/dist/web/status_bar.html');
  for (const marker of [
    'function setAutoOpponentPref(',
    'function isMatesEnabledInPerf()',
    'function enableMatesInPerf()',
    'id="btnEnableMatesPerf"',
    'id="chkAutoOpponent"',
    'function applyThumbImg(',
    "ev.key === 'mdpro3-mate-appearance'",
    "ev.key === 'mdpro3-duel-performance'",
  ]) {
    assert.ok(html.includes(marker), `status_bar.html missing ${marker}`);
  }
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'status_bar.html missing inline <script>');
  new vm.Script(scriptMatch[1]);

  // Execute the real status_bar.html preference helpers in an isolated VM context
  const fnSnippets = [
    'lsRead',
    'lsWrite',
    'getFieldPref',
    'setAutoOpponentPref',
    'isMatesEnabledInPerf',
    'enableMatesInPerf',
    'getProtectorPref',
    'getMatePref',
    'getCurrentValue',
    'setCurrentValue',
    'applyThumbImg',
  ].map(name => {
    const start = scriptMatch[1].indexOf(`function ${name}(`);
    assert.ok(start >= 0, `missing ${name} in status_bar.html`);
    let depth = 0, opened = false, end = start;
    for (; end < scriptMatch[1].length; end++) {
      if (scriptMatch[1][end] === '{') { depth++; opened = true; }
      else if (scriptMatch[1][end] === '}' && opened && --depth === 0) { end++; break; }
    }
    return scriptMatch[1].slice(start, end);
  });
  const store = new Map();
  let dockRefreshes = 0;
  let renders = 0;
  const appSaveStatus = { textContent: '' };
  const ctx = vm.createContext({
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: k => { store.delete(k); },
    },
    appSaveStatus,
    refreshDockThumbs: () => { dockRefreshes++; },
    renderAppearanceView: () => { renders++; },
  });
  const api = vm.runInContext(
    `${fnSnippets.join('\n')}\n({ getFieldPref, setAutoOpponentPref, isMatesEnabledInPerf, enableMatesInPerf, getMatePref, getCurrentValue, setCurrentValue, applyThumbImg })`,
    ctx,
  );

  // 1. Picking player mate persists to mdpro3-mate-appearance[0].mate
  api.setCurrentValue('mates', true, '1003003');
  assert.equal(api.getCurrentValue('mates', true), 1003003);
  assert.equal(JSON.parse(store.get('mdpro3-mate-appearance'))[0].mate, 1003003);
  assert.equal(api.getFieldPref().autoOpponent, true, 'picking near mate keeps autoOpponent intact');
  assert.ok(dockRefreshes >= 1);

  // 2. Picking opponent mate persists [1].mate AND automatically disables autoOpponent
  api.setCurrentValue('mates', false, '1000003');
  assert.equal(api.getCurrentValue('mates', false), 1000003);
  assert.equal(api.getFieldPref().autoOpponent, false);
  assert.ok(appSaveStatus.textContent.includes('自动匹配'));

  // 3. Re-enabling autoOpponent works
  api.setAutoOpponentPref(true);
  assert.equal(api.getFieldPref().autoOpponent, true);

  // 4. Low preset disables 3D mates -> picking mate warns, enableMatesInPerf restores matesEnabled=true
  store.set('mdpro3-duel-performance', JSON.stringify({ quality: 'low', matesEnabled: false, renderScale: 1 }));
  assert.equal(api.isMatesEnabledInPerf(), false);
  api.setCurrentValue('mates', true, '1003005');
  assert.ok(appSaveStatus.textContent.includes('3D 桌宠'));
  api.enableMatesInPerf();
  assert.equal(api.isMatesEnabledInPerf(), true);
  assert.equal(JSON.parse(store.get('mdpro3-duel-performance')).quality, 'low', 'preserves existing quality preset');
  assert.equal(JSON.parse(store.get('mdpro3-duel-performance')).matesEnabled, true);
  assert.equal(renders, 1);

  // 5. applyThumbImg re-shows cached same-src image when toggling from none (0) back to previous mate
  const fakeImg = {
    _src: 'assets/cosmetics/mates/1003005.webp',
    complete: true,
    naturalWidth: 128,
    style: { display: 'none' },
    getAttribute(a) { return a === 'src' ? this._src : null; },
    set src(v) { this._src = v; },
    get src() { return this._src; },
  };
  api.applyThumbImg(fakeImg, 'assets/cosmetics/mates/1003005.webp');
  assert.equal(fakeImg.style.display, 'block');

  // Verify Vue SFC compiles cleanly
  const boardSrc = read('src/components/DuelBoard3D.vue');
  const { descriptor, errors } = sfc.parse(boardSrc, { filename: 'DuelBoard3D.vue' });
  assert.equal(errors.length, 0);
  const compiledScript = sfc.compileScript(descriptor, { id: 'DuelBoard3D.vue', inlineTemplate: false });
  const compiledTpl = sfc.compileTemplate({
    source: descriptor.template.content,
    filename: 'DuelBoard3D.vue',
    id: 'DuelBoard3D.vue',
    compilerOptions: { bindingMetadata: compiledScript.bindings },
  });
  assert.equal(compiledTpl.errors.length, 0);
});
