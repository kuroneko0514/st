import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { initializeResources } from './core/resources/ResourceConfig';
import { installResourceStyles } from './core/resources/ResourceStyles';
import { installResourceMedia } from './core/resources/ResourceMedia';
import { disposeResourceLoader } from './core/resources/ResourceLoader';
import { fieldBgmPlayer } from './core/audio/FieldBgmPlayer';
import { fieldSoundPlayer } from './core/audio/FieldSoundPlayer';

let releaseRoot: (() => void) | undefined;
let disposed = false, unmount: (() => void) | undefined, releaseStyles: (() => void) | undefined;
/** Explicit shutdown for the extension iframe, including an in-progress startup. */
export function disposeGame() {
  if (disposed) return;
  disposed = true;
  $(window).off('pagehide', disposeGame);
  const cleanup = [
    unmount,
    () => fieldBgmPlayer.dispose(),
    () => fieldSoundPlayer.dispose(),
    releaseStyles,
    disposeResourceLoader,
    releaseRoot,
  ];
  unmount = releaseStyles = releaseRoot = undefined;
  for (const release of cleanup) {
    try { release?.(); }
    catch (error) { console.error('[MDPro3-ST] 游戏资源清理失败', error); }
  }
}
$(window).one('pagehide', disposeGame);

// 按照工程规范在 DOM 加载完成后挂载
$(() => { void (async () => {
  if (disposed) return;
  let rootEl = document.getElementById('ygo-app');
  const created = !rootEl;
  if (!rootEl) {
    rootEl = document.createElement('div');
    rootEl.id = 'ygo-app';
    document.body.appendChild(rootEl);
  }

  const container = rootEl;
  releaseRoot = () => {
    container.replaceChildren();
    container.removeAttribute('data-v-app');
    if (created) container.remove();
  };
  rootEl.textContent = '正在准备游戏资源…';
  await initializeResources();
  if (disposed) { disposeResourceLoader(); return; }
  installResourceMedia();
  releaseStyles = installResourceStyles();
  const { default: App } = await import('./App.vue');
  if (disposed) return;
  const app = createApp(App);
  app.use(createPinia());
  unmount = () => app.unmount();
  app.mount(rootEl);

  console.info('[MDPro3-ST] 3D Master Duel Field successfully mounted.');
})().catch(error => {
  if (disposed) return;
  console.error('[MDPro3-ST] Resource startup failed', error);
  const root = document.getElementById('ygo-app');
  if (root) {
    root.textContent = error instanceof Error ? error.message : String(error);
    const retry = document.createElement('button'); retry.textContent = '重新加载资源';
    retry.onclick = () => window.location.reload(); root.appendChild(retry);
  }
}); });
