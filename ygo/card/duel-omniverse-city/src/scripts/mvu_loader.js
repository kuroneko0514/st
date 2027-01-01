// Duel Omniverse City - MVU Bundle Loader (Dual CDN fallback)
const MVU_URLS = [
  'https://testingcf.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js',
  'https://cdn.jsdelivr.net/gh/MagicalAstrogy/MagVarUpdate/artifact/bundle.js',
];

let mvuLoadPromise = null;

function hasExistingMvu() {
  try {
    if (window.Mvu || window.parent?.Mvu) return true;
    const reg = window.parent?.['th_unique_check.MVU变量框架'];
    if (reg && typeof reg.size === 'number' && reg.size > 0) return true;
  } catch (_err) {
    // ignore cross-origin access errors
  }
  return false;
}

async function ensureMvuLoaded() {
  if (hasExistingMvu()) return true;
  if (mvuLoadPromise) return mvuLoadPromise;

  mvuLoadPromise = (async () => {
    for (const url of MVU_URLS) {
      if (hasExistingMvu()) return true;
      try {
        await import(url);
        // MagVarUpdate initializes window.parent.Mvu asynchronously inside $(async () => ...),
        // so once one mirror imports without throwing, stop immediately and never import a second mirror.
        return true;
      } catch (_err) {
        // try next mirror only on actual import failure
      }
    }
    mvuLoadPromise = null;
    console.warn('[决斗都市] 未能加载 MVU bundle，请检查网络或确认全局已启用 MVU 框架。');
    return false;
  })();

  return mvuLoadPromise;
}

$(() => ensureMvuLoaded());
