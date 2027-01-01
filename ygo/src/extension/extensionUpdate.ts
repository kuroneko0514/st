export type ExtensionUpdateState =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'updating'
  | 'updated'
  | 'duel-active'
  | 'blocked'
  | 'manual'
  | 'error';

export interface ExtensionUpdateStatus {
  state: ExtensionUpdateState;
  hasUpdate: boolean;
  canSelfUpdate: boolean;
  needsReload: boolean;
  method: 'git' | 'manifest' | 'none';
  extensionName: string;
  global: boolean;
  currentVersion: string;
  latestVersion: string;
  branch?: string;
  shortCommitHash?: string;
  repoUrl: string;
  checkedAt: number;
  message: string;
}

export const EXTENSION_REPO_URL = 'https://github.com/kuroneko0514/st-ygo';
export const REMOTE_RELEASE_BASES = [
  'https://fastly.jsdelivr.net/gh/kuroneko0514/st-ygo@main/',
  'https://cdn.jsdelivr.net/gh/kuroneko0514/st-ygo@main/',
  'https://raw.githubusercontent.com/kuroneko0514/st-ygo/main/',
  'https://testingcf.jsdelivr.net/gh/kuroneko0514/st-ygo@main/',
] as const;

export interface InstalledExtensionIdentity {
  folderName: string;
  entryFile: string;
}

export function detectInstalledExtension(moduleUrl: string): InstalledExtensionIdentity {
  let folderName = 'st-ygo';
  let entryFile = '';
  try {
    const pathname = new URL(moduleUrl, 'https://localhost/').pathname;
    const parts = pathname.split('/').filter(Boolean);
    const last = parts.at(-1) ?? '';
    if (/\.js$/i.test(last)) entryFile = last;
    const tpIdx = parts.lastIndexOf('third-party');
    if (tpIdx >= 0 && parts[tpIdx + 1]) {
      folderName = decodeURIComponent(parts[tpIdx + 1]);
    } else if (parts.length >= 2) {
      folderName = decodeURIComponent(parts[parts.length - 2]);
    }
  } catch {
    // Keep safe defaults.
  }
  return { folderName, entryFile };
}

export function parseIsoTimestamp(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

interface DiscoverEntry {
  type?: string;
  name?: string;
}

export async function resolveInstallScope(
  folderName: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ extensionName: string; global: boolean; found: boolean }> {
  try {
    const res = await fetchImpl('/api/extensions/discover', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return { extensionName: folderName, global: true, found: false };
    const list = (await res.json()) as DiscoverEntry[];
    if (!Array.isArray(list)) return { extensionName: folderName, global: true, found: false };
    const targetSuffix = `third-party/${folderName}`;
    const exact = list.find(item => item?.name === targetSuffix);
    if (exact) {
      return { extensionName: folderName, global: exact.type === 'global', found: true };
    }
    const fallback = list.find(
      item => item?.name === 'third-party/st-ygo' || item?.name === 'third-party/mdpro3-duel',
    );
    if (fallback?.name) {
      return {
        extensionName: fallback.name.replace(/^third-party\//, ''),
        global: fallback.type === 'global',
        found: true,
      };
    }
  } catch {
    // Non-fatal: fall back to inferred folder name.
  }
  return { extensionName: folderName, global: true, found: false };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      cache: 'no-store',
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface CheckExtensionUpdateOptions {
  moduleUrl: string;
  extensionVersion: string;
  buildId?: string;
  builtAt?: string;
  getRequestHeaders?: () => Record<string, string>;
  fetchImpl?: typeof fetch;
  remoteBases?: readonly string[];
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function checkExtensionUpdate(options: CheckExtensionUpdateOptions): Promise<ExtensionUpdateStatus> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5000;
  const { folderName, entryFile } = detectInstalledExtension(options.moduleUrl);
  const scope = await resolveInstallScope(folderName, fetchImpl);
  const extensionName = scope.extensionName;
  const isGlobal = scope.global;
  const checkedAt = Date.now();

  let apiBlocked = false;
  let notGitRepo = false;

  // 1. Primary path: SillyTavern native Git version check (/api/extensions/version)
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.getRequestHeaders?.() ?? {}),
    };
    const res = await fetchImpl('/api/extensions/version', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ extensionName, global: isGlobal }),
      signal: options.signal,
    });
    if (res.status === 403) {
      apiBlocked = true;
    } else if (res.ok) {
      const data = (await res.json()) as {
        currentBranchName?: string;
        currentCommitHash?: string;
        isUpToDate?: boolean;
        remoteUrl?: string;
      };
      const commit = typeof data?.currentCommitHash === 'string' ? data.currentCommitHash.trim() : '';
      if (commit) {
        const upToDate = Boolean(data.isUpToDate);
        const shortHash = commit.slice(0, 7);
        return {
          state: upToDate ? 'up-to-date' : 'update-available',
          hasUpdate: !upToDate,
          canSelfUpdate: true,
          needsReload: false,
          method: 'git',
          extensionName,
          global: isGlobal,
          currentVersion: `${options.extensionVersion} (${shortHash})`,
          latestVersion: upToDate ? `${options.extensionVersion} (${shortHash})` : 'GitHub 最新版',
          branch: data.currentBranchName || undefined,
          shortCommitHash: shortHash,
          repoUrl: data.remoteUrl || EXTENSION_REPO_URL,
          checkedAt,
          message: upToDate
            ? `MDPro3 扩展已是最新版本（${shortHash}）。`
            : `发现 MDPro3 扩展新版本（当前 ${shortHash}），可一键更新。`,
        };
      }
      notGitRepo = true;
    }
  } catch {
    // Fall through to remote manifest comparison.
  }

  // 2. Fallback path: compare local build timestamp & entry fingerprint against published release manifest.
  const bases = options.remoteBases ?? REMOTE_RELEASE_BASES;
  const bust = `?t=${Date.now()}`;
  let remoteManifest: { version?: string; js?: string } | null = null;
  let remoteBuildInfo: { builtAt?: string; buildId?: string; extensionVersion?: string } | null = null;
  let lastErr = '';

  for (const base of bases) {
    if (options.signal?.aborted) break;
    try {
      const manifest = await fetchJsonWithTimeout<{ version?: string; js?: string }>(
        `${base}manifest.json${bust}`,
        fetchImpl,
        timeoutMs,
        options.signal,
      );
      if (manifest && typeof manifest.js === 'string') {
        remoteManifest = manifest;
        try {
          remoteBuildInfo = await fetchJsonWithTimeout<{ builtAt?: string; buildId?: string; extensionVersion?: string }>(
            `${base}build-info.json${bust}`,
            fetchImpl,
            timeoutMs,
            options.signal,
          );
        } catch {
          remoteBuildInfo = null;
        }
        break;
      }
    } catch (error) {
      lastErr = error instanceof Error ? error.message : String(error);
    }
  }

  if (!remoteManifest) {
    return {
      state: 'error',
      hasUpdate: false,
      canSelfUpdate: !apiBlocked && !notGitRepo,
      needsReload: false,
      method: 'none',
      extensionName,
      global: isGlobal,
      currentVersion: options.extensionVersion,
      latestVersion: '',
      repoUrl: EXTENSION_REPO_URL,
      checkedAt,
      message: `检查更新失败：${lastErr || '无法连接更新源'}`,
    };
  }

  const localBuiltAtMs = parseIsoTimestamp(options.builtAt);
  const remoteBuiltAtMs = parseIsoTimestamp(remoteBuildInfo?.builtAt);
  const remoteVersion = typeof remoteManifest.version === 'string' && remoteManifest.version.trim()
    ? remoteManifest.version.trim()
    : options.extensionVersion;
  const remoteJs = typeof remoteManifest.js === 'string' ? remoteManifest.js.trim() : '';
  const remoteBuildId = typeof remoteBuildInfo?.buildId === 'string' ? remoteBuildInfo.buildId.trim() : '';
  const localBuildId = typeof options.buildId === 'string' && options.buildId !== '__MDPRO3_BUILD_ID__' ? options.buildId.trim() : '';
  const differs = Boolean(
    (localBuildId && remoteBuildId && remoteBuildId !== localBuildId) ||
    (entryFile && remoteJs && remoteJs !== entryFile) ||
    remoteVersion !== options.extensionVersion,
  );

  let hasUpdate = false;
  if (localBuiltAtMs !== null && remoteBuiltAtMs !== null) {
    hasUpdate = remoteBuiltAtMs > localBuiltAtMs && (differs || (!entryFile && !remoteBuildId));
  } else if (localBuiltAtMs !== null && remoteBuiltAtMs === null) {
    // Local build carries a builtAt stamp while remote predates it -> local is newer (unpushed dev build).
    hasUpdate = false;
  } else {
    hasUpdate = differs;
  }

  const canSelfUpdate = !apiBlocked && !notGitRepo;
  const shortRemote = remoteJs.match(/\.([0-9a-f]{8,16})\.js$/i)?.[1]?.slice(0, 7) ?? remoteVersion;
  const shortLocal =
    entryFile.match(/\.([0-9a-f]{8,16})\.js$/i)?.[1]?.slice(0, 7) ??
    (localBuildId ? localBuildId.slice(0, 7) : options.extensionVersion);
  const suffix = apiBlocked
    ? '（当前酒馆已限制网页端自动更新，请联系管理员更新）'
    : notGitRepo
      ? '（当前为手动目录安装，请前往 GitHub 更新或改用链接安装）'
      : '，可一键更新。';

  return {
    state: hasUpdate ? 'update-available' : 'up-to-date',
    hasUpdate,
    canSelfUpdate,
    needsReload: false,
    method: 'manifest',
    extensionName,
    global: isGlobal,
    currentVersion: `${options.extensionVersion} (${shortLocal})`,
    latestVersion: `${remoteVersion} (${shortRemote})`,
    repoUrl: EXTENSION_REPO_URL,
    checkedAt,
    message: hasUpdate
      ? `发现 MDPro3 扩展新版本（${shortLocal} → ${shortRemote}）${suffix}`
      : `MDPro3 扩展已是最新版本（${shortLocal}）。`,
  };
}

export interface ApplyExtensionUpdateOptions {
  extensionName: string;
  global: boolean;
  currentVersion: string;
  getRequestHeaders?: () => Record<string, string>;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export async function applyExtensionUpdate(options: ApplyExtensionUpdateOptions): Promise<ExtensionUpdateStatus> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const checkedAt = Date.now();
  const base: Omit<ExtensionUpdateStatus, 'state' | 'hasUpdate' | 'canSelfUpdate' | 'needsReload' | 'message'> = {
    method: 'git',
    extensionName: options.extensionName,
    global: options.global,
    currentVersion: options.currentVersion,
    latestVersion: '',
    repoUrl: EXTENSION_REPO_URL,
    checkedAt,
  };
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.getRequestHeaders?.() ?? {}),
    };
    const res = await fetchImpl('/api/extensions/update', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ extensionName: options.extensionName, global: options.global }),
      signal: options.signal,
    });
    if (res.status === 403) {
      return {
        ...base,
        state: 'blocked',
        hasUpdate: true,
        canSelfUpdate: false,
        needsReload: false,
        message: '当前酒馆已限制网页端更新此扩展（403），请联系管理员或在本地酒馆扩展管理页更新。',
      };
    }
    if (!res.ok) {
      const text = (await res.text().catch(() => '')).trim();
      const isManual = res.status === 404 || /not a git repository|internal server error/i.test(text);
      return {
        ...base,
        state: isManual ? 'manual' : 'error',
        hasUpdate: true,
        canSelfUpdate: false,
        needsReload: false,
        message: isManual
          ? '当前扩展非 Git 链接安装，无法自动拉取；请从 GitHub 仓库更新或重新用链接安装。'
          : `更新失败（HTTP ${res.status}）：${text || res.statusText}`,
      };
    }
    const data = (await res.json()) as {
      shortCommitHash?: string;
      isUpToDate?: boolean;
      remoteUrl?: string;
    };
    const shortHash = typeof data?.shortCommitHash === 'string' ? data.shortCommitHash.trim() : '';
    if (data?.isUpToDate) {
      return {
        ...base,
        state: 'up-to-date',
        hasUpdate: false,
        canSelfUpdate: true,
        needsReload: false,
        shortCommitHash: shortHash || undefined,
        latestVersion: shortHash || options.currentVersion,
        repoUrl: data.remoteUrl || EXTENSION_REPO_URL,
        message: shortHash ? `扩展已是最新版本（${shortHash}）。` : '扩展已是最新版本。',
      };
    }
    return {
      ...base,
      state: 'updated',
      hasUpdate: false,
      canSelfUpdate: true,
      needsReload: true,
      shortCommitHash: shortHash || undefined,
      latestVersion: shortHash || '最新版',
      repoUrl: data?.remoteUrl || EXTENSION_REPO_URL,
      message: shortHash
        ? `扩展已更新至 ${shortHash}，请点击刷新页面以生效。`
        : '扩展已更新完成，请点击刷新页面以生效。',
    };
  } catch (error) {
    return {
      ...base,
      state: 'error',
      hasUpdate: true,
      canSelfUpdate: true,
      needsReload: false,
      message: `更新请求失败：${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
