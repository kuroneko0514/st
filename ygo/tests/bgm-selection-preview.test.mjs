import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/FieldBgmPlayer.ts') && specifier.endsWith('/ResourceLoader')) {
      return next('data:text/javascript,export const acquireResourceObjectURL = async url => ({ url, release() {} });');
    }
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

const { BGM_CATALOG, getBgmSetById, formatBgmTrackLabel } = await import('../src/core/audio/BgmCatalog.ts');
const { FieldBgmPlayer, resolveDuelBgms } = await import('../src/core/audio/FieldBgmPlayer.ts');
const contract = JSON.parse(readFileSync(new URL('../assets/audio/bgm/source-contract.json', import.meta.url), 'utf8'));

function setupBrowserEnv(t) {
  const store = new Map();
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    Audio: globalThis.Audio,
    CustomEvent: globalThis.CustomEvent,
  };
  const win = Object.assign(new EventTarget(), {
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  class AudioStub extends EventTarget {
    src = '';
    volume = 0;
    currentTime = 0;
    duration = 120;
    paused = true;
    loop = false;
    preload = 'none';
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute(attr) { if (attr === 'src') this.src = ''; }
    load() {}
  }
  const ls = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
  };
  Object.assign(globalThis, { window: win, document: doc, localStorage: ls, Audio: AudioStub });
  t.after(() => Object.assign(globalThis, prev));
  return { win, doc, store };
}

test('BGM_CATALOG covers all 102 tracks in source-contract.json without duplicates', () => {
  const contractTracks = Object.keys(contract.loops).sort();
  const catalogTracks = BGM_CATALOG.flatMap(entry => entry.tracks);
  assert.equal(BGM_CATALOG.length, 40);
  assert.equal(new Set(catalogTracks).size, catalogTracks.length, 'no duplicate track in catalog');
  assert.deepEqual([...catalogTracks].sort(), contractTracks);
  for (const entry of BGM_CATALOG) {
    assert.equal(entry.tracks.length, entry.stageLabels.length, entry.id);
    assert.ok(getBgmSetById(entry.id), entry.id);
  }
  assert.equal(formatBgmTrackLabel('BGM_DUEL_CLIMAX_16'), '标准决斗 16 · 高潮');
});

test('resolveDuelBgms supports 50/50 balanced, player, opponent, and fixed modes', () => {
  const rng = (...vals) => () => vals.shift();

  // Balanced default: < 0.5 -> opponent field (Mat_005 -> set 04); >= 0.5 -> player field (Mat_001 -> set 03)
  const pickOppo = resolveDuelBgms('Mat_001', 'Mat_005', { mode: 'balanced' }, rng(0.25, 0.9));
  assert.equal(pickOppo.sourceSide, 'opponent');
  assert.equal(pickOppo.sourceMat, 'Mat_005');
  assert.deepEqual(pickOppo.tracks, ['BGM_DUEL_NORMAL_04', 'BGM_DUEL_KEYCARD_04', 'BGM_DUEL_CLIMAX_04']);

  const pickPlayer = resolveDuelBgms('Mat_001', 'Mat_005', { mode: 'balanced' }, rng(0.75, 0.9));
  assert.equal(pickPlayer.sourceSide, 'player');
  assert.equal(pickPlayer.sourceMat, 'Mat_001');
  assert.deepEqual(pickPlayer.tracks, ['BGM_DUEL_NORMAL_03', 'BGM_DUEL_KEYCARD_03', 'BGM_DUEL_CLIMAX_03']);

  // Explicit player / opponent
  const alwaysPlayer = resolveDuelBgms('Mat_001', 'Mat_005', { mode: 'player' }, rng(0.9));
  assert.equal(alwaysPlayer.sourceSide, 'player');
  assert.equal(alwaysPlayer.tracks[0], 'BGM_DUEL_NORMAL_03');

  const alwaysOppo = resolveDuelBgms('Mat_001', 'Mat_005', { mode: 'opponent' }, rng(0.9));
  assert.equal(alwaysOppo.sourceSide, 'opponent');
  assert.equal(alwaysOppo.tracks[0], 'BGM_DUEL_NORMAL_04');

  // Fixed set keeps its full multi-stage progression regardless of mats
  const fixed = resolveDuelBgms('Mat_001', 'Mat_005', { mode: 'fixed', fixedSetId: 'f_03' }, rng(0.01));
  assert.equal(fixed.sourceSide, 'fixed');
  assert.equal(fixed.setId, 'f_03');
  assert.deepEqual(fixed.tracks, ['BGM_DUEL_F03_PHASE_A', 'BGM_DUEL_F03_PHASE_B', 'BGM_DUEL_F03_PHASE_C']);
});

test('FieldBgmPlayer reserves 50/50 choice, previews & restores updated duel stage, and switches fixed set live', async t => {
  const { win, store } = setupBrowserEnv(t);
  const player = new FieldBgmPlayer();
  t.after(() => player.dispose());
  win.dispatchEvent(new Event('click'));

  const switched = [];
  const origSwitch = player.switchBgm.bind(player);
  player.switchBgm = name => {
    switched.push(name);
    player.currentBgmName = name;
    return origSwitch(name);
  };

  // Reserve & consume match
  const reserved = player.reserveDuelBgm('Mat_001', 'Mat_005');
  assert.ok(reserved.length >= 1);
  player.playBgmNormal('Mat_001', 'Mat_005');
  assert.equal(switched.at(-1), reserved[0]);

  // Preview unmutes if muted, remembers duel track, and receives KeyCard/Climax updates in background
  player.toggleMute();
  assert.equal(player.getIsMuted(), true);
  player.previewTrack('BGM_DUEL_F08_PHASE_B');
  assert.equal(player.getIsMuted(), false);
  assert.equal(player.getPreviewTrackName(), 'BGM_DUEL_F08_PHASE_B');
  assert.equal(switched.at(-1), 'BGM_DUEL_F08_PHASE_B');

  // Duel enters Climax while previewing: preview is NOT interrupted, but restore target updates to Climax
  player.playBgmClimax();
  assert.equal(player.getPreviewTrackName(), 'BGM_DUEL_F08_PHASE_B');
  assert.equal(switched.at(-1), 'BGM_DUEL_F08_PHASE_B');

  // Stop preview -> restores into Climax track of the active duel set
  player.stopPreview(true);
  assert.equal(player.getPreviewTrackName(), '');
  assert.equal(switched.at(-1), reserved[Math.min(2, reserved.length - 1)]);

  // Switching to a fixed BGM set with applyNow preserves current stage (Climax -> stage 2)
  player.setBgmSettings({ mode: 'fixed', fixedSetId: 'std_16' }, { applyNow: true });
  assert.equal(switched.at(-1), 'BGM_DUEL_CLIMAX_16');
  assert.deepEqual(JSON.parse(store.get('mdpro3-bgm-settings')), { mode: 'fixed', fixedSetId: 'std_16' });

  // Storage event from status bar updates settings
  const storageEvt = new Event('storage');
  Object.assign(storageEvt, {
    key: 'mdpro3-bgm-settings',
    newValue: JSON.stringify({ mode: 'opponent', fixedSetId: 'f_03' }),
  });
  win.dispatchEvent(storageEvt);
  assert.deepEqual(player.getBgmSettings(), { mode: 'opponent', fixedSetId: 'f_03' });
});

test('previewing before initial duel BGM finishes loading never silences music on stopPreview', async t => {
  const { win } = setupBrowserEnv(t);
  const player = new FieldBgmPlayer();
  t.after(() => player.dispose());
  win.dispatchEvent(new Event('click'));

  const switched = [];
  const origSwitch = player.switchBgm.bind(player);
  player.switchBgm = name => {
    switched.push(name);
    // Deliberately leave currentBgmName empty to simulate in-flight slow download
    return origSwitch(name);
  };

  player.playBgmNormal('Mat_001', 'Mat_001');
  assert.equal(player.getCurrentBgmName(), '');
  player.previewTrack('BGM_DUEL_F08_PHASE_A');
  player.setBgmSettings({ mode: 'fixed', fixedSetId: 'f_03' }, { applyNow: true });
  player.stopPreview(true);
  assert.equal(switched.at(-1), 'BGM_DUEL_F03_PHASE_A');
});
