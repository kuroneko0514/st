// Duel Omniverse City - MVU Bundle Loader (Dual CDN fallback)
const MVU_URLS = [
  'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js',
  'https://cdn.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js',
];

async function ensureMvuLoaded() {
  if (window.Mvu) return window.Mvu;
  for (const url of MVU_URLS) {
    try {
      await import(url);
      if (window.Mvu) return window.Mvu;
    } catch (_err) {
      // try next mirror
    }
  }
  console.warn('[决斗都市] 未能加载 MVU bundle，请检查网络或确认全局已启用 MVU 框架。');
  return null;
}

$(() => {
  ensureMvuLoaded();
});
