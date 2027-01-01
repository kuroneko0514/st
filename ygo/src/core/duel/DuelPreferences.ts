import { DEFAULT_DUEL_SEED } from './DuelStartSeed';
import { z } from 'zod';
import { FIELD_THEMES } from '../field/FieldThemes';
import { DEFAULT_GRAVE_KIT, GRAVE_KITS } from '../renderer/GraveKits';
import { DEFAULT_FIXED_BGM_SET_ID, getBgmSetById } from '../audio/BgmCatalog';

export const DUEL_SETUP_KEY = 'mdpro3-duel-setup';
export const FIELD_APPEARANCE_KEY = 'mdpro3-field-appearance';
export const DUEL_PERFORMANCE_KEY = 'mdpro3-duel-performance';
export const DUEL_POST_REPORT_ACTION_KEY = 'mdpro3-duel-post-report-action';
export const DUEL_POST_REPORT_ACTION_EVENT = 'mdpro3-duel:post-report-action-changed';
export const DUEL_HOT_UPDATE_KEY = 'mdpro3-duel-hot-update';
export const DUEL_BGM_SETTINGS_KEY = 'mdpro3-bgm-settings';
export const DUEL_BGM_SETTINGS_EVENT = 'mdpro3-duel:bgm-settings-changed';
export const CUSTOM_DUEL_DECK = '__custom__';

export type RenderQualityPreset = 'high' | 'balanced' | 'performance' | 'low' | 'potato';
export type TextureResolutionMode = 'full' | 'half';
export type FpsCap = 0 | 30 | 60;
export function normalizeFpsCap(value: number): FpsCap {
  return value === 0 || value === 60 ? value : 30;
}
export type PostReportWindowAction = 'ask' | 'standby' | 'close';
export type BgmSelectionMode = 'balanced' | 'player' | 'opponent' | 'fixed';

export interface DuelBgmSettings {
  mode: BgmSelectionMode;
  fixedSetId: string;
}

export interface DuelHotUpdateSettings {
  enabled: boolean;
  customBaseUrl: string;
}

export interface DuelPerformanceSettings {
  quality: RenderQualityPreset;
  renderScale: number;
  maxFps: FpsCap;
  antialias: boolean;
  textureResolution: TextureResolutionMode;
  preferKtx2: boolean;
  cutinEnabled: boolean;
  cardEffectsEnabled: boolean;
  summonEffectsEnabled: boolean;
  matesEnabled: boolean;
}

export function isMobileUserAgent(): boolean {
  return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function presetPerformanceSettings(
  preset: RenderQualityPreset,
  mobile = isMobileUserAgent(),
): DuelPerformanceSettings {
  if (preset === 'performance' || preset === 'low' || preset === 'potato') {
    return {
      quality: preset,
      renderScale: 1,
      maxFps: 30,
      antialias: preset === 'performance' && !mobile,
      textureResolution: 'half',
      preferKtx2: true,
      cutinEnabled: false,
      cardEffectsEnabled: false,
      summonEffectsEnabled: false,
      matesEnabled: false,
    };
  }
  if (preset === 'balanced') {
    return {
      quality: 'balanced',
      renderScale: 1,
      maxFps: mobile ? 30 : 60,
      antialias: true,
      textureResolution: mobile ? 'half' : 'full',
      preferKtx2: true,
      cutinEnabled: true,
      cardEffectsEnabled: true,
      summonEffectsEnabled: true,
      matesEnabled: true,
    };
  }
  return {
    quality: 'high',
    renderScale: 1.0,
    maxFps: 0,
    antialias: true,
    textureResolution: 'full',
    preferKtx2: true,
    cutinEnabled: true,
    cardEffectsEnabled: true,
    summonEffectsEnabled: true,
    matesEnabled: true,
  };
}

// Keep the original preset factory stable for consumers of the legacy profile format.
export function devicePerformanceSettings(quality: RenderQualityPreset, mobile = isMobileUserAgent()) {
  const settings = presetPerformanceSettings(quality, mobile);
  if (quality === 'performance' || (mobile && quality === 'balanced')) settings.antialias = false;
  return settings;
}

export function resolveEffectivePerformanceSettings(
  saved: DuelPerformanceSettings, params: URLSearchParams, mobile = isMobileUserAgent(),
) {
  const quality = params.get('quality');
  const current = (quality === 'high' || quality === 'balanced' || quality === 'performance' || quality === 'low' || quality === 'potato') && quality !== saved.quality
    ? devicePerformanceSettings(quality, mobile) : saved;
  const flag = (key: string, fallback: boolean) =>
    params.get(key) === '0' ? false : params.get(key) === '1' ? true : fallback;
  const scale = Number(params.get('renderScale'));
  const fps = params.get('maxFps')?.trim();
  const tex = params.get('texRes');
  const card = params.get('cardTexRes');
  const settings: DuelPerformanceSettings = {
    ...current,
    renderScale: scale >= 0.5 && scale <= 1 ? scale : current.renderScale,
    maxFps: normalizeFpsCap(fps === '0' || fps === '30' || fps === '60' ? Number(fps) : current.maxFps),
    textureResolution: tex === 'half' || tex === 'full' ? tex : current.textureResolution,
    preferKtx2: flag('ktx2', current.preferKtx2),
    antialias: flag('antialias', current.antialias),
    matesEnabled: flag('mates', current.matesEnabled),
    cutinEnabled: flag('cutin', current.cutinEnabled),
    cardEffectsEnabled: flag('cardEffects', current.cardEffectsEnabled),
    summonEffectsEnabled: flag('summonEffects', current.summonEffectsEnabled),
  };
  const cardScale: 0.25 | 0.5 | 1 = card === 'full' ? 1 : card === 'half' ? 0.5
    : settings.quality === 'potato' ? 0.25 : settings.quality === 'low' || settings.quality === 'performance' ? 0.5 : 1;
  return { ...settings, cardScale, drs: flag('drs', settings.quality !== 'high' || (mobile && settings.renderScale < 1)) };
}

export function readDuelPerformanceSettings(mobile = isMobileUserAgent()): DuelPerformanceSettings {
  const stored = readDuelPreference(DUEL_PERFORMANCE_KEY);
  const quality = z.enum(['high', 'balanced', 'performance', 'low', 'potato']).catch(mobile ? 'balanced' : 'high')
    .parse(stored && typeof stored === 'object' && 'quality' in stored ? stored.quality : undefined);
  const defaults = devicePerformanceSettings(quality, mobile);
  const schema = z.object({
    quality: z.enum(['high', 'balanced', 'performance', 'low', 'potato']).catch(defaults.quality),
    renderScale: z.number().min(0.5).max(1).catch(defaults.renderScale),
    maxFps: z.union([z.literal(0), z.literal(30), z.literal(60)]).catch(defaults.maxFps),
    antialias: z.boolean().catch(defaults.antialias),
    textureResolution: z.enum(['full', 'half']).catch(defaults.textureResolution),
    preferKtx2: z.boolean().catch(defaults.preferKtx2),
    cutinEnabled: z.boolean().catch(defaults.cutinEnabled),
    cardEffectsEnabled: z.boolean().catch(defaults.cardEffectsEnabled),
    summonEffectsEnabled: z.boolean().catch(defaults.summonEffectsEnabled),
    matesEnabled: z.boolean().catch(defaults.matesEnabled),
  });
  const result = schema.safeParse(stored && typeof stored === 'object' ? stored : {});
  if (!result.success) return defaults;
  const profile = result.data;
  // V1 applied a device discount in addition to the preset's height ceiling.
  // Keep this migration on read only. Every subsequent slider save is versioned.
  const legacy = stored && typeof stored === 'object' && !('settingsVersion' in stored);
  if (legacy && ((['performance', 'low', 'potato'].includes(quality) && profile.renderScale === 0.5) ||
      (mobile && quality === 'balanced' && profile.renderScale === 0.75))) profile.renderScale = 1;
  return profile;
}

export function saveDuelPerformanceSettings(settings: DuelPerformanceSettings): void {
  saveDuelPreference(DUEL_PERFORMANCE_KEY, { ...settings, maxFps: normalizeFpsCap(settings.maxFps), settingsVersion: 2 });
}

const postReportActionSchema = z.enum(['ask', 'standby', 'close']).catch('ask');

export function readPostReportWindowAction(): PostReportWindowAction {
  const result = postReportActionSchema.safeParse(readDuelPreference(DUEL_POST_REPORT_ACTION_KEY));
  return result.success ? result.data : 'ask';
}

export function savePostReportWindowAction(action: PostReportWindowAction): void {
  const parsed = postReportActionSchema.parse(action);
  saveDuelPreference(DUEL_POST_REPORT_ACTION_KEY, parsed);
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(DUEL_POST_REPORT_ACTION_EVENT, { detail: parsed }));
  }
}

const hotUpdateSettingsSchema = z.object({
  enabled: z.boolean().catch(true),
  customBaseUrl: z.string().max(512).catch(''),
});

export function readDuelHotUpdateSettings(): DuelHotUpdateSettings {
  const stored = readDuelPreference(DUEL_HOT_UPDATE_KEY);
  const result = hotUpdateSettingsSchema.safeParse(stored && typeof stored === 'object' ? stored : {});
  return result.success ? result.data : { enabled: true, customBaseUrl: '' };
}

export function saveDuelHotUpdateSettings(settings: DuelHotUpdateSettings): void {
  const normalized: DuelHotUpdateSettings = {
    enabled: Boolean(settings.enabled),
    customBaseUrl: typeof settings.customBaseUrl === 'string' ? settings.customBaseUrl.trim().slice(0, 512) : '',
  };
  saveDuelPreference(DUEL_HOT_UPDATE_KEY, normalized);
}

const bgmSettingsSchema = z.object({
  mode: z.enum(['balanced', 'player', 'opponent', 'fixed']).catch('balanced'),
  fixedSetId: z.string().refine(id => Boolean(getBgmSetById(id))).catch(DEFAULT_FIXED_BGM_SET_ID),
});

export function readDuelBgmSettings(): DuelBgmSettings {
  const stored = readDuelPreference(DUEL_BGM_SETTINGS_KEY);
  const result = bgmSettingsSchema.safeParse(stored && typeof stored === 'object' ? stored : {});
  return result.success ? result.data : { mode: 'balanced', fixedSetId: DEFAULT_FIXED_BGM_SET_ID };
}

export function saveDuelBgmSettings(settings: DuelBgmSettings): DuelBgmSettings {
  const parsed = bgmSettingsSchema.parse(settings);
  saveDuelPreference(DUEL_BGM_SETTINGS_KEY, parsed);
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(DUEL_BGM_SETTINGS_EVENT, { detail: parsed }));
  }
  return parsed;
}

export function readDuelPreference(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); }
  catch (error) { console.warn('[DuelPreferences] 无法读取设置', key, error); return null; }
}
export function saveDuelPreference(key: string, value: unknown): void {
  try {
    const json = JSON.stringify(value);
    if (json !== undefined) localStorage.setItem(key, json);
  }
  catch (error) { console.warn('[DuelPreferences] 无法保存设置', key, error); }
}
const opponentSchema = z.preprocess(
  value => (value === 'windbot' ? 'pilot' : value),
  z.enum(['pilot', 'manual']),
).catch('pilot');

const setupSchema = z.object({
  opponent: opponentSchema,
  botStrategy: z.string().catch('auto'),
  deckNames: z.tuple([z.string().catch(''), z.string().catch('')]).catch((): [string, string] => ['', '']),
  decks: z.tuple([z.string().catch(''), z.string().catch('')]).catch((): [string, string] => ['', '']),
  avatarFrame: z.enum(['1031001', '1030001']).catch('1031001'),
  seed: z.number().int().min(1).max(4294967295).catch(DEFAULT_DUEL_SEED),
  noShuffle: z.boolean().catch(false),
});
export function readDuelSetup() {
  const result = setupSchema.safeParse(readDuelPreference(DUEL_SETUP_KEY));
  return result.success ? result.data : setupSchema.parse({});
}
const theme = () => z.string().refine(id => FIELD_THEMES.some(item => item.id === id)).catch('Mat_001');
const grave = () => z.string().refine(id => GRAVE_KITS.some(item => item.id === id)).catch(DEFAULT_GRAVE_KIT);
const appearanceSchema = z.object({
  near: theme(),
  far: theme(),
  nearGrave: grave(),
  farGrave: grave(),
  autoOpponent: z.boolean().catch(true),
});
export function readFieldAppearance() {
  const result = appearanceSchema.safeParse(readDuelPreference(FIELD_APPEARANCE_KEY));
  return result.success ? result.data : appearanceSchema.parse({});
}

export const MATE_KEY = 'mdpro3-mate-appearance';
export const PROTECTOR_KEY = 'mdpro3-protector-appearance';
export function readAccessories() {
  const choices = readDuelPreference(MATE_KEY), backs = readDuelPreference(PROTECTOR_KEY);
  return [0, 1].map(side => ({
    mate: Array.isArray(choices) && Number.isSafeInteger(choices[side]?.mate) ? Number(choices[side].mate) : 1000001,
    stand: Array.isArray(choices) && Number.isSafeInteger(choices[side]?.stand) ? Number(choices[side].stand) : 1110001,
    protector: Array.isArray(backs) && Number.isSafeInteger(backs[side]) ? Number(backs[side]) : 1070001,
  }));
}
export function saveAccessory(side: 0 | 1, kind: 'mate' | 'stand' | 'protector', id: number) {
  const saved = readAccessories();
  saved[side][kind] = id;
  if (kind === 'protector') saveDuelPreference(PROTECTOR_KEY, saved.map(x => x.protector));
  else saveDuelPreference(MATE_KEY, saved.map(({ mate, stand }) => ({ mate, stand })));
}
