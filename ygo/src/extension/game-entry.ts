import { readSettings } from './config';

declare global { interface Window { __MDPRO3_DISPOSE_GAME__?: () => void } }
// Opening the packaged game URL directly must also stay on the browser engine.
const page = new URL(location.href);
const { manifestURL } = readSettings({ manifestURL: page.searchParams.get('manifestURL') });
window.__MDPRO3_RESOURCES__ = { manifestURL };
if (page.searchParams.has('manifestURL')) page.searchParams.set('manifestURL', manifestURL);
page.searchParams.set('engine', 'browser'); page.searchParams.set('duel', '1');
history.replaceState(null, '', page.href);
let entry: typeof import('../index') | undefined, closed = false;
let minimizeTimer: number | undefined;
const minimize = (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.key !== 'Escape' || window.parent === window) return;
  // The duel's window listener is installed later and may consume Escape to close an inner dialog.
  window.clearTimeout(minimizeTimer);
  minimizeTimer = window.setTimeout(() => {
    minimizeTimer = undefined;
    if (!closed && !event.defaultPrevented) window.parent.postMessage({ type: 'mdpro3-duel:minimize' }, location.origin);
  }, 0);
};
window.addEventListener('keydown', minimize);
const dispose = () => {
  if (closed) return;
  closed = true;
  window.clearTimeout(minimizeTimer);
  window.removeEventListener('keydown', minimize);
  window.removeEventListener('pagehide', dispose);
  entry?.disposeGame();
  entry = undefined;
  document.querySelectorAll<HTMLMediaElement>('audio,video').forEach(media => {
    try { media.pause(); media.removeAttribute('src'); media.load(); }
    catch (error) { console.warn('[MDPro3-ST] 媒体清理失败', error); }
  });
};
window.__MDPRO3_DISPOSE_GAME__ = dispose;
window.addEventListener('pagehide', dispose, { once: true });
void import('../index').then(module => {
  if (closed) module.disposeGame();
  else entry = module;
}).catch(error => {
  if (closed) return;
  console.error('[MDPro3-ST] Game entry failed', error);
  const root = document.getElementById('ygo-app');
  if (root) root.textContent = '游戏程序加载失败。请结束并重新打开。';
});
