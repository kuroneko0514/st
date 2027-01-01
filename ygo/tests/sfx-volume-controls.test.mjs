import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/FieldSoundPlayer.ts') && specifier.endsWith('/ResourceLoader')) {
      return next('data:text/javascript,export const resourceFetch = async () => ({ ok: false, status: 404 }); export const resourceObjectURL = async url => url;');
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

const { FieldSoundPlayer } = await import('../src/core/audio/FieldSoundPlayer.ts');

function setupSoundBrowserEnv(t, initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    Audio: globalThis.Audio,
  };
  const gains = [];
  class FakeGainNode {
    gain = { value: 1 };
    connect() {}
    disconnect() {}
  }
  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    createGain() {
      const node = new FakeGainNode();
      gains.push(node);
      return node;
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
  }
  const ls = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
  };
  const win = Object.assign(new EventTarget(), {
    AudioContext: FakeAudioContext,
    localStorage: ls,
  });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { window: win, document: doc, localStorage: ls });
  t.after(() => Object.assign(globalThis, prev));
  return { win, doc, store, gains };
}

test('FieldSoundPlayer persists SFX volume/mute, notifies subscribers, syncs storage events, and cleans up on dispose', t => {
  const { win, store, gains } = setupSoundBrowserEnv(t, {
    mdpro3_se_volume: '0.45',
    mdpro3_se_muted: 'false',
  });
  const player = new FieldSoundPlayer();
  t.after(() => player.dispose());

  const masterGain = gains[0];
  assert.ok(masterGain, 'expected masterGain node');
  assert.equal(player.getVolume(), 0.45);
  assert.equal(player.getIsMuted(), false);
  assert.equal(masterGain.gain.value, 0.45);

  const snapshots = [];
  const unsub = player.subscribe(() => {
    snapshots.push({ vol: player.getVolume(), muted: player.getIsMuted(), gain: masterGain.gain.value });
  });

  // Direct setVolume clamps & persists
  player.setVolume(1.5);
  assert.equal(player.getVolume(), 1);
  assert.equal(store.get('mdpro3_se_volume'), '1.00');
  assert.equal(masterGain.gain.value, 1);

  player.setVolume(0.32);
  assert.equal(player.getVolume(), 0.32);
  assert.equal(store.get('mdpro3_se_volume'), '0.32');
  assert.equal(masterGain.gain.value, 0.32);

  // toggleMute / setMuted
  assert.equal(player.toggleMute(), true);
  assert.equal(store.get('mdpro3_se_muted'), 'true');
  assert.equal(masterGain.gain.value, 0);

  assert.equal(player.setMuted(false), false);
  assert.equal(store.get('mdpro3_se_muted'), 'false');
  assert.equal(masterGain.gain.value, 0.32);
  assert.equal(snapshots.length, 4);

  // Cross-window storage event updates volume & mute live
  const volEvt = new Event('storage');
  Object.assign(volEvt, { key: 'mdpro3_se_volume', newValue: '0.85' });
  win.dispatchEvent(volEvt);
  assert.equal(player.getVolume(), 0.85);
  assert.equal(masterGain.gain.value, 0.85);

  const muteEvt = new Event('storage');
  Object.assign(muteEvt, { key: 'mdpro3_se_muted', newValue: 'true' });
  win.dispatchEvent(muteEvt);
  assert.equal(player.getIsMuted(), true);
  assert.equal(masterGain.gain.value, 0);

  // Removing keys (e.g. Reset to Default in status bar) restores 0.7 / unmuted
  const resetVolEvt = new Event('storage');
  Object.assign(resetVolEvt, { key: 'mdpro3_se_volume', newValue: null });
  win.dispatchEvent(resetVolEvt);
  assert.equal(player.getVolume(), 0.7);

  const resetMuteEvt = new Event('storage');
  Object.assign(resetMuteEvt, { key: 'mdpro3_se_muted', newValue: null });
  win.dispatchEvent(resetMuteEvt);
  assert.equal(player.getIsMuted(), false);
  assert.equal(masterGain.gain.value, 0.7);

  // localStorage.clear() (key === null) also restores defaults
  player.setVolume(0.2);
  player.setMuted(true);
  const clearEvt = new Event('storage');
  Object.assign(clearEvt, { key: null, newValue: null });
  win.dispatchEvent(clearEvt);
  assert.equal(player.getVolume(), 0.7);
  assert.equal(player.getIsMuted(), false);
  assert.equal(masterGain.gain.value, 0.7);

  // Unsubscribe stops notifications
  const beforeUnsub = snapshots.length;
  unsub();
  player.setVolume(0.5);
  assert.equal(snapshots.length, beforeUnsub);

  // dispose removes storage listener & clears subscribers
  let afterDisposeCalls = 0;
  player.subscribe(() => { afterDisposeCalls++; });
  player.dispose();
  const postDisposeEvt = new Event('storage');
  Object.assign(postDisposeEvt, { key: 'mdpro3_se_volume', newValue: '0.10' });
  win.dispatchEvent(postDisposeEvt);
  assert.equal(player.getVolume(), 0.5);
  assert.equal(afterDisposeCalls, 0);
});

test('BgmSettings.vue and DuelBoard3D.vue wire SFX volume slider, mute toggle, and live subscription cleanup', () => {
  const bgmVue = readFileSync(new URL('../src/components/BgmSettings.vue', import.meta.url), 'utf8');
  assert.ok(bgmVue.includes("import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';"));
  assert.ok(bgmVue.includes('aria-label="BGM 音量"'));
  assert.ok(bgmVue.includes('aria-label="音效音量"'));
  assert.ok(bgmVue.includes('@click="toggleSeMute"'));
  assert.ok(bgmVue.includes('@input="onSeVolumeInput"'));
  assert.ok(bgmVue.includes('@change="onSeVolumeCommit"'));
  assert.ok(bgmVue.includes('fieldSoundPlayer.subscribe(syncFromSoundPlayer)'));
  assert.ok(bgmVue.includes('unsubscribeSe?.()'));
  assert.ok(bgmVue.includes("playSound('SE_MENU_DECIDE'"));

  const boardVue = readFileSync(new URL('../src/components/DuelBoard3D.vue', import.meta.url), 'utf8');
  assert.ok(boardVue.includes('fieldSoundPlayer.subscribe(syncSeUiState)'));
  assert.ok(boardVue.includes('unbindSoundPlayer?.()'));
  assert.ok(boardVue.includes('toggleSe'));
  assert.ok(boardVue.includes('if (val > 0 && fieldSoundPlayer.getIsMuted())'));
});

test('rolecard status_bar.html exposes SFX volume & mute controls synced with mdpro3_se_volume/muted and resets them', () => {
  const distStatusHtml = readFileSync(
    new URL('../card/duel-omniverse-city/dist/web/status_bar.html', import.meta.url),
    'utf8',
  );
  for (const marker of [
    '音乐与音效',
    'id="bgmMuteBtn"',
    'id="bgmVolRange"',
    'id="seMuteBtn"',
    'id="seVolRange"',
    'id="seVolText"',
    "'mdpro3_se_volume'",
    "'mdpro3_se_muted'",
    'function getSeVolume()',
    'function setSeVolume(',
    'function getSeMuted()',
    'function setSeMuted(',
  ]) {
    assert.ok(distStatusHtml.includes(marker), `status_bar.html missing ${marker}`);
  }
  const scriptMatch = distStatusHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'status_bar.html missing inline script');
  new vm.Script(scriptMatch[1]);
});
