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
  const renderBootProgress = (stage: string, pct: number) => {
    const safePct = Math.max(0, Math.min(100, Math.round(pct)));
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:#030a1a;color:#e6f7ff;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(420px,88vw);padding:20px 24px;border:1px solid rgba(184,243,255,.30);background:linear-gradient(180deg,rgba(10,44,86,.94),rgba(3,13,36,.97));box-shadow:0 18px 48px rgba(1,8,24,.68);display:flex;flex-direction:column;gap:10px;box-sizing:border-box;';
    const title = document.createElement('strong');
    title.style.cssText = 'font-size:18px;font-weight:500;letter-spacing:.06em;color:#fff;';
    title.textContent = '正在初始化决斗…';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:10px;';
    const track = document.createElement('div');
    track.style.cssText = 'flex:1;height:8px;background:rgba(184,243,255,.14);border:1px solid rgba(184,243,255,.24);overflow:hidden;';
    const fill = document.createElement('div');
    fill.style.cssText = `height:100%;width:${safePct}%;background:linear-gradient(90deg,#3fb8ff,#9eeeff 58%,#f3df85);transition:width .25s ease;`;
    track.appendChild(fill);
    const pctEl = document.createElement('span');
    pctEl.style.cssText = 'min-width:38px;text-align:right;font-size:12.5px;font-weight:600;color:#f3df85;font-variant-numeric:tabular-nums;';
    pctEl.textContent = `${safePct}%`;
    row.append(track, pctEl);
    const sub = document.createElement('span');
    sub.style.cssText = 'font-size:12.5px;color:#cde9ff;';
    sub.textContent = stage;
    card.append(title, row, sub);
    wrap.appendChild(card);
    rootEl!.replaceChildren(wrap);
  };
  renderBootProgress('正在读取资源清单…', 10);
  await initializeResources();
  if (disposed) { disposeResourceLoader(); return; }
  renderBootProgress('正在加载决斗界面与 3D 引擎…', 16);
  installResourceMedia();
  releaseStyles = installResourceStyles();
  const { default: App } = await import('./App.vue');
  if (disposed) return;
  renderBootProgress('正在挂载决斗场…', 20);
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
