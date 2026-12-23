import { z } from 'zod';

// CardRarity.cs: the key is the printed card ID, never its alias or a deck slot.
export const finishOptions = [
  { value: 2, label: '闪卡', source: 'Shine' },
  { value: 4, label: '碎闪', source: 'Royal' },
  { value: 8, label: '金碎', source: 'Gold' },
  { value: 16, label: '千年闪', source: 'Millennium' },
] as const;
export type CardFinish = 1 | 2 | 4 | 8 | 16;
const codes = z.array(z.number().int().positive()).default([]);
export const FinishSchema = z.object({
  ShineCards: codes, RoyalCards: codes, GoldCards: codes, MillenniumCards: codes,
}).passthrough();
export type FinishSettings = z.infer<typeof FinishSchema>;
const fields = ['ShineCards', 'RoyalCards', 'GoldCards', 'MillenniumCards'] as const;
export const finishStorageKey = 'mdpro3-st.card-rarity.v1';
export function getCardFinish(settings: FinishSettings, code: number): CardFinish {
  const index = fields.findIndex(field => settings[field].includes(code));
  return index < 0 ? 1 : finishOptions[index].value;
}
export function setCardFinish(settings: FinishSettings, code: number, finish: CardFinish): FinishSettings {
  if (!Number.isInteger(code) || code <= 0 || ![1, 2, 4, 8, 16].includes(finish)) throw Error('无效卡面设置');
  const next = FinishSchema.parse(settings);
  for (const field of fields) next[field] = next[field].filter(id => id !== code);
  const index = finishOptions.findIndex(option => option.value === finish);
  if (index >= 0) next[fields[index]].push(code);
  return next;
}
