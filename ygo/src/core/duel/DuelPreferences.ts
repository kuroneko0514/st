import { DEFAULT_DUEL_SEED } from './DuelStartSeed';
import { z } from 'zod';
import { FIELD_THEMES } from '../field/FieldThemes';
import { DEFAULT_GRAVE_KIT, GRAVE_KITS } from '../renderer/GraveKits';

export const DUEL_SETUP_KEY = 'mdpro3-duel-setup';
export const FIELD_APPEARANCE_KEY = 'mdpro3-field-appearance';
export const CUSTOM_DUEL_DECK = '__custom__';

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
const appearanceSchema = z.object({ near: theme(), far: theme(), nearGrave: grave(), farGrave: grave() });
export function readFieldAppearance() {
  const result = appearanceSchema.safeParse(readDuelPreference(FIELD_APPEARANCE_KEY));
  return result.success ? result.data : appearanceSchema.parse({});
}
