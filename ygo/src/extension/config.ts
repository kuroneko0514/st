export const EXTENSION_ID = 'mdpro3-duel';
export const EXTENSION_VERSION = '0.1.25';
export const RESOURCE_VERSION = 'w15-ktx2-90b1181e79ca459165add3c5';
export const DEFAULT_MANIFEST = `https://assets.kuroneko521.cc.cd/releases/${RESOURCE_VERSION}/release.json`;
const PREVIOUS_DEFAULT_MANIFESTS = new Set([
  'https://assets.kuroneko521.cc.cd/releases/w14-protectors-686d269b448fba2aeda93d5d/release.json',
  'https://assets.kuroneko521.cc.cd/releases/w14-graves-e8ad35a1baf58f7a2ddebf5f/release.json',
  'https://assets.cloudxu.de5.net/releases/w14-graves-e8ad35a1baf58f7a2ddebf5f/release.json',
  'https://assets.cloudxu.de5.net/releases/w12-85f0c7db432f62264c0c68e9/release.json',
]);

export interface DuelSettings { manifestURL: string; [key: string]: unknown }

export function validateManifestURL(value: string): string {
  const address = value.trim();
  if (!/^https?:\/\/[^/?#\\\s]/i.test(address) || /[\s\\#\x00-\x1f\x7f]/.test(address))
    throw Error('请填写完整的 HTTP(S) 资源清单地址。');
  const url = new URL(address);
  if (url.username || url.password || /^https?:\/\/[^/?]*@/i.test(address))
    throw Error('资源清单地址不能包含账号或密码。');
  if (globalThis.location?.protocol === 'https:' && url.protocol === 'http:')
    throw Error('HTTPS 酒馆无法加载 HTTP 资源，请使用 HTTPS 资源清单。');
  return url.href;
}

export function readSettings(value: unknown): DuelSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { manifestURL: DEFAULT_MANIFEST };
  let saved: Record<string, unknown> = {};
  try {
    saved = { ...value };
    if (typeof saved.manifestURL === 'string') {
      const address = validateManifestURL(saved.manifestURL);
      if (!PREVIOUS_DEFAULT_MANIFESTS.has(address)) return { ...saved, manifestURL: address };
    }
  } catch { /* Corrupt storage or invalid URL. Keep any successfully copied settings. */ }
  return { ...saved, manifestURL: DEFAULT_MANIFEST };
}
