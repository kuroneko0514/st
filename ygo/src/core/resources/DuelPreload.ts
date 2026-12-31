import { parseYdk } from '../deck/DeckEditorModel';
import { assetURL, runtimeURL } from './ResourceConfig';
import { commitPrepared, rollbackPrepared, prepareResource, recordPreparedCacheHits, resourceCatalog } from './ResourceLoader';
import { hasHardwareKtx2Support, isPreferKtx2Enabled } from './Ktx2TextureSupport';
import { setActiveResourceHashes, openResourceCache, readCachedResourceHashes, suspendResourceTrim, type ResourceFile } from './ResourceIO';
import { soundNamesForAssetPaths } from '../audio/FieldSoundPlayer';
import { premiumMateIds, premiumMateRule } from '../renderer/SourcePremiumMate';
import cutins from '../../../assets/monster-cutins/manifest.json' with { type: 'json' };
import protectorPacket from '../../../assets/protectors/materials.json' with { type: 'json' };
import mateCatalog from '../../../assets/mates/catalog.json' with { type: 'json' };
import premiumAssets from '../../../assets/mates/premium.json' with { type: 'json' };
import { FrameWorkBudget } from './FrameWorkBudget';

type Catalog = Record<string, [number, string]>;
export interface DuelPreloadProgress { stage: string; completed: number; total: number; bytes: number; totalBytes: number }
export type DuelPreloadNotify = (progress: DuelPreloadProgress) => void;
export interface DuelPreloadAppearance {
  graves?: readonly string[];
  protectors?: readonly number[];
  mates?: readonly number[];
  stands?: readonly number[];
  skipCutins?: boolean;
  skipCardEffects?: boolean;
  skipMates?: boolean;
  skipOptional?: boolean;
  skipCloseups?: boolean;
}
const common = new Set(['attack-presentation', 'blue-eyes-final', 'card-break-release', 'card-effects', 'card-material',
  'card-status', 'card-token', 'cinematics-28', 'duel-presentation', 'xyz', 'xyz-in', 'phase-banner-presentation',
  'native-card-faces', 'card-info-detail', 'card-expand', 'card-picture-save', 'duel-ui', 'duel-log',
  'duel-log-counter', 'duel-log-attack', 'duel-pendulum-actions', 'models', 'card-finish', 'field-peripherals']);

function protectorTexturePaths(ids: readonly number[]): Set<string> {
  const paths = new Set<string>();
  const materials = protectorPacket.materials as Record<string, { textures?: Record<string, { image?: { path?: string } }> }>;
  for (const id of ids) {
    const item = protectorPacket.items.find(entry => entry.id === id);
    if (!item) continue;
    const mat = materials[item.material];
    for (const tex of Object.values(mat?.textures ?? {})) {
      if (tex?.image?.path) paths.add('protectors/' + tex.image.path);
    }
  }
  return paths;
}

function customMateModelPaths(mates: readonly number[], stands: readonly number[]): { paths: Set<string>; needShaders: boolean; audioPrefixes: Set<string>; extraVoiceNames: Set<string> } {
  const paths = new Set<string>();
  const audioPrefixes = new Set<string>();
  const extraVoiceNames = new Set<string>();
  let needShaders = false;
  const voicesByMate = premiumAssets.voices as Record<string, Record<string, string[]>>;
  const effects = mateCatalog.effects as Record<string, { model?: string }>;
  for (const id of mates) {
    if (!id) continue;
    const rule = premiumMateRule(id);
    const formIds = rule ? premiumMateIds(rule) : [id];
    for (const formId of formIds) {
      const entry = mateCatalog.mates.find(m => m.id === formId);
      const model = entry?.prefabs?.model;
      const prefix = model?.match(/^[MV]\d+/)?.[0];
      if (prefix) audioPrefixes.add(`se_${prefix.toLowerCase()}_`);
      const voices = voicesByMate[String(formId)];
      if (voices) for (const list of Object.values(voices)) for (const name of list) extraVoiceNames.add(name);
      if (id !== 1000001 && model) {
        needShaders = true;
        paths.add(`mates/${model}.json.gz`);
      }
    }
    if (rule && id !== 1000001) {
      for (const rawPath of [rule.swap.toSubEffectAssetPath, rule.swap.toBaseEffectAssetPath]) {
        if (!rawPath) continue;
        const model = effects[rawPath.replace('MasterDuel/', '')]?.model;
        if (model) {
          needShaders = true;
          paths.add(`mates/${model}.json.gz`);
        }
      }
    }
  }
  for (const id of stands) {
    if (!id || id === 1110001) continue;
    const entry = mateCatalog.stands.find(s => s.id === id);
    if (!entry) continue;
    for (const model of [entry.prefabs?.near, entry.prefabs?.far]) {
      if (model) {
        needShaders = true;
        paths.add(`mates/${model}.json.gz`);
      }
    }
  }
  return { paths, needShaders, audioPrefixes, extraVoiceNames };
}

const CORE_SE_RE = /^SE_(?:DUEL_(?:START|WIN|LOSE)|TURN_CHANGE|PHASE_CHANGE|DRAW|SUMMON|SP_SUMMON|SET|ACTIVATE|CHAIN|ATTACK|DAMAGE|DESTROY|BANISH|LP_COUNT|SELECT|DECIDE|CANCEL|COIN|DICE|FIELD_MAT)/i;

const DEFERRED_BUCKETS = new Set([
  'attack-presentation', 'blue-eyes-final', 'card-break-release', 'card-effects', 'card-material',
  'card-status', 'card-token', 'cinematics-28', 'xyz', 'xyz-in',
  'card-info-detail', 'card-expand', 'card-picture-save',
  'duel-log', 'duel-log-counter', 'duel-log-attack', 'duel-pendulum-actions', 'card-finish',
]);

function isWrongMatSide(path: string, mats: readonly string[]): boolean {
  if (mats.length < 2) return false;
  const [nearMat, farMat] = mats;
  if (!nearMat || !farMat || nearMat === farMat) return false;
  const parts = path.split('/');
  if (parts[0] !== 'mats') return false;
  const mat = parts[1], rel = parts.slice(2).join('/');
  if (mat === nearMat && /(?:^|_|\/)far(?:[._/]|$)/i.test(rel)) return true;
  if (mat === farMat && /(?:^|_|\/)near(?:[._/]|$)/i.test(rel)) return true;
  return false;
}

function backgroundPriority(path: string, primaryBgm: string | undefined): number {
  const parts = path.split('/');
  const root = parts[0];
  // 0 = blocking core (required before Turn 1 opens)
  // 1 = high-priority background (deck Cutins, closeups, core SEs, climax BGM)
  // 2 = mid-priority background (summon/effect/attack cinematics)
  // 3 = low-priority background (damage/tap animations, extra UI icons, detail popups, fonts, remaining audio)
  if (root === 'monster-cutins' && path !== 'monster-cutins/manifest.json') return 1;
  if (root === 'cards' && parts[1] === 'closeups') return 1;
  if (root === 'mates' && parts[1] === 'audio') return 1;
  if (root === 'audio') {
    // Stream BGM & core SE immediately in Priority 1 right after Turn 1 opens (FieldBgmPlayer & FieldSoundPlayer start asynchronously).
    if (parts[1] === 'bgm') return primaryBgm && parts[2] === primaryBgm + '.ogg' ? 1 : 2;
    return CORE_SE_RE.test(parts[2] ?? '') ? 1 : 3;
  }
  if (root === 'duel-presentation') {
    if (path === 'duel-presentation/interactions.json' || path === 'duel-presentation/models.json.gz' || path === 'duel-presentation/cinematics.json.gz') return 0;
    return 2;
  }
  if (root === 'duel-ui') {
    // Keep layout.json and direct root files (e.g. unit test fixtures) blocking; stream Texture/Fonts/AssetBundles in background.
    return parts.length <= 2 ? 0 : 3;
  }
  if (root === 'mats') {
    const rel = parts.slice(2).join('/');
    if (/^(?:manifest|material_rules|materials_map|source_materials_(?:near|far)|(?:near|far)_nodes(?:_full)?)\.json$/i.test(rel)) return 0;
    if (/(?:damage|tap)_animations_(?:near|far)\.json$/i.test(rel)) return 3;
    // Active field meshes/textures are already fetched directly by FieldModelLoader at concurrency 6.
    return 2;
  }
  if (root === 'graves' || root === 'grave-kits' || root === 'models' || root === 'field-peripherals' || root === 'phase-banner-presentation') {
    // Core scene subsystems load their own exact assets during scene.ready / setGraveKit.
    return 2;
  }
  if (root === 'deck-editor' && parts[1] === 'finish') return 3;
  if (DEFERRED_BUCKETS.has(root)) {
    return root === 'card-info-detail' || root === 'card-expand' || root === 'card-picture-save' || root.startsWith('duel-log') || root === 'duel-pendulum-actions' || root === 'card-finish' ? 3 : 2;
  }
  return 0;
}

function isRuntimeRequiredSourceJson(path: string, mats: readonly string[]): boolean {
  if (path === 'cinematics-28/exodia-spine/source.json') return true;
  const match = path.match(/^mats\/([^/]+)\/source_materials_(?:near|far)\.json$/);
  return !!match && mats.includes(match[1]);
}

function selectDuelAssetPaths(assets: Catalog, codes: readonly number[],
  mats: readonly string[], bgms: readonly string[], appearance?: DuelPreloadAppearance) {
  const wanted = new Set(codes.map(String));
  const cutinCodes = new Set(codes.map(code => (cutins.aliases as Record<string, string>)[String(code)] ?? String(code)));
  const matIDs = new Set(mats.map(id => id.replace('Mat_', '')));
  const graves = new Set(appearance?.graves?.length ? appearance.graves : ['Grave_002']);
  const legacyGraves = new Set([...graves].filter(id => /^Grave_00[23]$/.test(id)));
  const sourceGraveKits = new Set([...graves].filter(id => !/^Grave_00[23]$/.test(id)));
  const protectorPaths = protectorTexturePaths(appearance?.protectors?.length ? appearance.protectors : [1070001]);
  const mateSelection = customMateModelPaths(
    appearance?.skipMates ? [] : (appearance?.mates?.length ? appearance.mates : [1000001]),
    appearance?.stands?.length ? appearance.stands : [1110001],
  );
  const selectedPaths: string[] = [];
  const blockingPaths: string[] = [];
  const backgroundEntries: Array<{ path: string; priority: number }> = [];
  const soundAssetPaths: string[] = [];
  const primaryBgm = bgms[0];
  for (const path of Object.keys(assets)) {
    const requiredSourceJson = isRuntimeRequiredSourceJson(path, mats);
    const keepUncompressedJson = path === 'duel-presentation/interactions.json';
    if (path === 'duel-presentation/interactions.json.gz') continue;
    if (!requiredSourceJson && /provenance|(?:^|\/)source[^/]*\.json$|contract\.json$/.test(path)) continue;
    if (!keepUncompressedJson && path.endsWith('.json') && assets[path + '.gz']) continue;
    if (isWrongMatSide(path, mats)) continue;
    const parts = path.split('/'), field = path.match(/SE_FIELD_MAT(\d{3})/);
    if (appearance?.skipMates && parts[0] === 'field-peripherals') continue;
    if (appearance?.skipCloseups && path.startsWith('cards/closeups/')) continue;
    if (appearance?.skipOptional && (['blue-eyes-final', 'cinematics-28', 'monster-cutins'].includes(parts[0])
        || path.startsWith('duel-presentation/toss'))) continue;
    const isMatAudio = parts[0] === 'audio' && parts[1] !== 'bgm' && (!field || matIDs.has(field[1]));
    const isSelectedMateAudio = path.startsWith('mates/audio/') && path.endsWith('.ogg') && (
      [...mateSelection.audioPrefixes].some(prefix => parts[2]?.toLowerCase().startsWith(prefix))
    );
    const selected = (common.has(parts[0]) && !(appearance?.skipCardEffects && parts[0] === 'card-effects'))
      || (parts[0] === 'mats' && mats.includes(parts[1]))
      || (parts[0] === 'cards' && (parts[1] !== 'closeups' || wanted.has(parts[2]?.split('.')[0])))
      || (parts[0] === 'deck-editor' && (
        path === 'deck-editor/cards.json'
        || path === 'deck-editor/samples.json'
        || (parts[1] === 'finish' && !path.endsWith('.asm.txt'))
        || (parts[1] === 'art' && wanted.has(parts[2]?.split('.')[0]))
      ))
      || (parts[0] === 'monster-cutins' && !appearance?.skipCutins && (path === 'monster-cutins/manifest.json' || cutinCodes.has(parts[1])))
      || (parts[0] === 'graves' && (
        path === 'graves/Grave_activation_Grave.json'
        || path === 'graves/Grave_activation_Exclude.json'
        || parts[1] === 'shared'
        || [...legacyGraves].some(id => parts[1]?.startsWith(id + '_'))
      ))
      || (parts[0] === 'grave-kits' && sourceGraveKits.size > 0 && (
        path === 'grave-kits/shaders.json'
        || [...sourceGraveKits].some(id => path === `grave-kits/${id}_near.json.gz` || path === `grave-kits/${id}_far.json.gz`)
      ))
      || protectorPaths.has(path)
      || isMatAudio
      || (parts[0] === 'audio' && parts[1] === 'bgm' && bgms.includes(parts[2]?.replace(/\.ogg$/, '')))
      || path === 'mates/catalog.json'
      || (mateSelection.needShaders && path === 'mates/shaders.json')
      || mateSelection.paths.has(path)
      || isSelectedMateAudio;
    if (selected) {
      let targetPath = path;
      if (isPreferKtx2Enabled() && hasHardwareKtx2Support() && /\.(?:png|webp|jpe?g)$/i.test(path)) {
        const ktx2Rel = path.replace(/\.(?:png|webp|jpe?g)$/i, '.ktx2');
        if (assets['ktx2/' + ktx2Rel]) targetPath = 'ktx2/' + ktx2Rel;
        else if (assets[ktx2Rel]) targetPath = ktx2Rel;
      }
      selectedPaths.push(targetPath);
      const priority = backgroundPriority(path, primaryBgm);
      if (priority === 0) blockingPaths.push(targetPath);
      else backgroundEntries.push({ path: targetPath, priority });
      if (/^(?:audio\/se_|card-status\/audio\/|field-peripherals\/audio\/)/.test(path) || isSelectedMateAudio) {
        soundAssetPaths.push(path);
      }
    }
  }
  backgroundEntries.sort((a, b) => a.priority - b.priority);
  const soundNames = [...new Set([...soundNamesForAssetPaths(soundAssetPaths), ...mateSelection.extraVoiceNames])];
  return { selectedPaths, blockingPaths, backgroundEntries, backgroundPaths: backgroundEntries.map(e => e.path), soundNames };
}

export function duelCardCodes(decks: readonly string[]) {
  return [...new Set(decks.flatMap(text => { const deck = parseYdk(text); return [...deck.main, ...deck.extra, ...deck.side]; }))];
}
export function duelPreloadSoundNames(assets: Catalog, mats: readonly string[], appearance?: DuelPreloadAppearance): string[] {
  return selectDuelAssetPaths(assets, [], mats, [], appearance).soundNames;
}
export type DuelPreloadFile = ResourceFile & { kind: 'assets' | 'runtime'; path: string; priority?: number };

function buildDuelPreloadFiles(
  assets: Catalog,
  runtime: Catalog,
  selectedPaths: readonly string[],
  includeRuntime = true,
  priorityByPath?: Map<string, number>,
): DuelPreloadFile[] {
  const files: DuelPreloadFile[] = [];
  for (const path of selectedPaths) {
    const [bytes, sha256] = assets[path];
    const priority = priorityByPath?.get(path);
    files.push({ kind: 'assets', path, url: assetURL(path), bytes, sha256, ...(priority !== undefined ? { priority } : {}) });
  }
  if (includeRuntime) {
    for (const [path, [bytes, sha256]] of Object.entries(runtime))
      if (!path.endsWith('.gz') && !path.startsWith('windbot/'))
        files.push({ kind: 'runtime', path, url: runtimeURL(path), bytes, sha256 });
  }
  return [...new Map(files.map(file => [file.sha256, file])).values()];
}

/** A bounded common duel pack plus these decks. Never select the entire art/model library. */
export function duelPreloadPlan(assets: Catalog, runtime: Catalog, codes: readonly number[],
  mats: readonly string[], bgms: readonly string[], _windbot: boolean, appearance?: DuelPreloadAppearance) {
  const { selectedPaths } = selectDuelAssetPaths(assets, codes, mats, bgms, appearance);
  return buildDuelPreloadFiles(assets, runtime, selectedPaths);
}

/** Gently stream deferred duel assets into CacheStorage after Turn 1 opens without dropping frames. */
export async function streamBackgroundDuelFiles(
  files: readonly DuelPreloadFile[],
  signal: AbortSignal,
  options?: { maxPriority?: number },
): Promise<void> {
  if (!files.length || signal.aborted) return;
  const maxPriority = options?.maxPriority;
  const filtered = maxPriority === undefined ? files : files.filter(f => (f.priority ?? 1) <= maxPriority);
  if (!filtered.length) return;
  const releaseTrim = suspendResourceTrim();
  try {
    const cache = await openResourceCache();
    const cachedHashes = cache ? await readCachedResourceHashes(cache) : undefined;
    if (signal.aborted) return;
    const missing = filtered.filter(file => !(file.sha256 && cachedHashes?.has(file.sha256)));
    if (!missing.length) return;
    // Strictly 1 gentle background worker with idle gaps so low-end CPUs/GPUs never stutter mid-duel.
    const budget = new FrameWorkBudget(4);
    for (const file of missing) {
      if (signal.aborted) return;
      try {
        await prepareResource(file, signal, false, { cache });
      } catch (error) {
        if (signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
        // Non-fatal background prefetch error; on-demand fetch remains available.
      }
      const pause = budget.checkpoint(signal);
      if (pause) await pause;
      await new Promise<void>(resolve => {
        if (signal.aborted) { resolve(); return; }
        const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, 60);
        const onAbort = () => { clearTimeout(timer); resolve(); };
        signal.addEventListener('abort', onAbort, { once: true });
      });
    }
  } finally {
    releaseTrim();
  }
}

export async function prepareDuelBytes(decks: readonly string[], mats: readonly string[], bgms: readonly string[],
  _windbot: boolean, notify: DuelPreloadNotify, signal: AbortSignal, appearance?: DuelPreloadAppearance) {
  notify({ stage: '正在核对本局核心资源', completed: 0, total: 0, bytes: 0, totalBytes: 0 });
  const [assets, runtime] = await Promise.all([resourceCatalog('assets'), resourceCatalog('runtime')]);
  const codes = duelCardCodes(decks);
  const assetCatalog = assets ?? {}, runtimeCatalog = runtime ?? {};
  const { blockingPaths, backgroundEntries, backgroundPaths, soundNames } = selectDuelAssetPaths(assetCatalog, codes, mats, bgms, appearance);
  const priorityByPath = new Map<string, number>();
  for (const e of backgroundEntries) {
    const prev = priorityByPath.get(e.path);
    if (prev === undefined || e.priority < prev) priorityByPath.set(e.path, e.priority);
  }
  const files = buildDuelPreloadFiles(assetCatalog, runtimeCatalog, blockingPaths, true);
  const blockingHashes = new Set(files.map(file => file.sha256));
  const backgroundFiles = buildDuelPreloadFiles(assetCatalog, runtimeCatalog, backgroundPaths, false, priorityByPath)
    .filter(file => !blockingHashes.has(file.sha256));
  const progress = { stage: '正在读取并校验核心资源', completed: 0, total: files.length, bytes: 0,
    totalBytes: files.reduce((sum, file) => sum + (file.bytes ?? 0), 0) };
  notify({ ...progress });
  signal.throwIfAborted();
  const added = new Set<string>();
  const allHashes = [...files, ...backgroundFiles].map(file => file.sha256!).filter(Boolean);
  const unpin = setActiveResourceHashes(allHashes);
  const rollback = () => { rollbackPrepared(added); unpin(); };
  signal.addEventListener('abort', rollback, { once: true });
  const releaseTrim = suspendResourceTrim();
  try {
    const cache = await openResourceCache();
    const cachedHashes = cache ? await readCachedResourceHashes(cache) : undefined;
    if (signal.aborted) throw new DOMException('开局准备已取消', 'AbortError');
    const warmUrls: string[] = [];
    const missing: typeof files = [];
    for (const file of files) {
      if (file.sha256 && cachedHashes?.has(file.sha256)) {
        warmUrls.push(file.url);
        progress.completed++;
        progress.bytes += file.bytes ?? 0;
      } else {
        missing.push(file);
      }
    }
    if (warmUrls.length) {
      recordPreparedCacheHits(warmUrls);
      notify({ ...progress });
    }
    let cursor = 0;
    let lastNotify = performance.now();
    const budget = new FrameWorkBudget(12);
    const failures: unknown[] = [];
    await Promise.all(Array.from({ length: Math.min(6, missing.length) }, async () => {
      for (;;) {
        if (signal.aborted || failures.length) return;
        const file = missing[cursor++]; if (!file) return;
        try { await prepareResource(file, signal, file.kind === 'assets', { cache, added }); }
        catch (error) { failures.push(error); return; }
        progress.completed++; progress.bytes += file.bytes ?? 0;
        const now = performance.now();
        if (progress.completed === progress.total || now - lastNotify >= 50) {
          lastNotify = now;
          notify({ ...progress });
        }
        const pause = budget.checkpoint(signal); if (pause) await pause;
      }
    }));
    if (signal.aborted) throw new DOMException('开局准备已取消', 'AbortError');
    if (failures.length) throw failures[0];
    commitPrepared(added);
    return { codes, files, backgroundFiles, soundNames, progress, release: unpin };
  } catch (error) {
    rollback();
    throw error;
  } finally {
    releaseTrim();
    signal.removeEventListener('abort', rollback);
  }
}
