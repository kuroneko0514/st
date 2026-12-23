import { addressKey, type NativePrompt, type NativeCard } from './NativeDuelClient';
import { cardLevel, cardScale, type Card } from '../deck/DeckEditorModel';
import { sourcePendulumCommand } from './SourcePendulumCommands';

export interface SelectionMonsterStats {
  icon: 'typeLevel' | 'typeRank' | 'typeLink';
  value: string;
  tuner: boolean;
}
/** PopupDuelSelectCardItem: origin gates Monster/Tuner; current data chooses icon and number. */
export function selectionMonsterStats(card: NativeCard, origin?: Card, cards: NativeCard[] = []): SelectionMonsterStats | null {
  if (!card.code || !origin || !(origin.type & 1)) return null;
  const current = cards.find(c => c.code === card.code && addressKey(c) === addressKey(card));
  const type = current?.type ?? card.type ?? origin.type;
  const values = [current?.level ?? card.level, current?.rank ?? card.rank, current?.link ?? card.link];
  // TcpHelper initializes missing query fields to 0 and takes their signed Int32 maximum.
  const level = values.some(v => v !== undefined) ? Math.max(0, ...values.map(v => (v ?? 0) | 0)) : cardLevel(origin);
  const markers = current?.linkMarker ?? card.linkMarker ?? (origin.type & 0x4000000 ? origin.def : 0);
  // Card.GetLinkCount excludes the center bit 4, and does not use the queried Link rating.
  const links = (markers & 0x1ef).toString(2).split('1').length - 1;
  return { icon: type & 0x4000000 ? 'typeLink' : type & 0x800000 ? 'typeRank' : 'typeLevel',
    value: String(type & 0x4000000 ? links : level), tuner: !!(origin.type & 0x1000) };
}

/** PopupDuelSelectCardItem: original type gates the icon; GetData().LScale supplies the number. */
export function selectionPendulumScale(card: NativeCard, origin?: Card, cards: NativeCard[] = []): string | null {
  if (!card.code || !origin || !(origin.type & 0x1000000)) return null;
  const current = cards.find(c => c.code === card.code && addressKey(c) === addressKey(card));
  return String((current?.lscale ?? card.lscale ?? cardScale(origin)) | 0); // TcpHelper.ReadInt32
}

/** OcgCore.ChainCondition / OcgCoreUI.OnTiming: No -> All -> Smart. */
export const chainTimings = ['off', 'all', 'smart'] as const;
export type ChainTiming = (typeof chainTimings)[number];
export const chainTimingLabels = { off: '关闭时点', all: '全时点', smart: '自动时点' };
/** DuelMessage.GameMessage_SelectChain: optional chains use spcount;
 * mandatory effects must always reach the player's effect selection. */
export function sourceChainPass(prompt: NativePrompt | null, timing: ChainTiming): boolean {
  if (prompt?.opcode !== 16 || prompt.retry || prompt.forced) return false;
  if (!prompt.choices.some(c => !c.card && c.value === -1)) return false;
  return timing === 'off' || !prompt.choices.some(c => c.card) || (timing === 'smart' && prompt.specialCount === 0);
}

export function cardChoices(prompt: NativePrompt | null, card: NativeCard | null) {
  if (!card || !prompt || ![10, 11].includes(prompt.opcode)) return [];
  return prompt.choices.filter(c => c.card && addressKey(c.card) === addressKey(card));
}
/** SelectChain stores effects on each GameCard. The first popup lists unique
 * cards; the second lists that card's original effect response indices. */
export function chainCardChoices(prompt: NativePrompt | null) {
  const groups = new Map<string, { key: string; card: NativeCard; effects: NativePrompt['choices'] }>();
  if (prompt?.opcode !== 16) return [];
  for (const choice of prompt.choices) {
    if (!choice.card || choice.value < 0) continue;
    const key = addressKey(choice.card);
    let group = groups.get(key);
    if (!group) {
      group = { key, card: choice.card, effects: [] };
      groups.set(key, group);
    }
    group.effects.push(choice);
  }
  return [...groups.values()];
}
export function phaseChoices(prompt: NativePrompt | null) {
  return prompt && [10, 11].includes(prompt.opcode)
    ? prompt.choices.filter(c => !c.card && (prompt.opcode === 11 ? [6, 7] : [2, 3]).includes(c.value))
    : [];
}
/** Core response categories, matching wire.py and DuelButton.ButtonType. */
export function commandSkin(prompt: NativePrompt, value: number, card?: NativeCard, origin?: Pick<Card, 'type'>): string {
  if (prompt.opcode === 10) return (value & 0xffff) === 0 ? 'activate' : 'battle';
  const pendulum = sourcePendulumCommand(prompt, value, card, origin);
  if (pendulum) return pendulum;
  const action = value & 0xffff;
  if (action === 2) return (card?.position ?? 1) & 1 ? 'toDefense' : 'toAttack';
  return ['summon', 'spSummon', 'toAttack', 'setMonster', 'setSpell', 'activate'][action] ?? 'select';
}

export type PileCommand = 'activate' | 'spSummon';
/** OcgCoreUI.GetLocationCountPosition; screen pixels use downward Y. */
export function sourceLocationCount(zoneId: string | null | undefined, cards: readonly NativeCard[],
  point: (controller: number, location: number) => { x: number; y: number } | null, unit: number) {
  const match = zoneId?.match(/^(near|far)_(graveyard|banished|main_deck|extra_deck)$/);
  if (!match) return null;
  const controller = match[1] === 'near' ? 0 : 1;
  const location = { graveyard: 16, banished: 32, main_deck: 1, extra_deck: 64 }[match[2]]!;
  const p = point(controller, location);
  if (!p) return null;
  const deck = !!(location & (1 | 64));
  const mirror = controller === 0 ? location !== 64 : location === 64;
  return { controller, location, count: cards.reduce((count, c) => count + (c.controller === controller && (c.location & location)
    ? 1 + (c.location & 128 ? 0 : c.overlays?.length ?? 0) : 0), 0),
    x: p.x + (deck ? (mirror ? -20 : 20) : controller === 0 ? -10 : 10) * unit,
    y: p.y + (deck ? (controller === 0 ? -80 : 50) : 10) * unit,
    scale: mirror ? -1 : 1 };
}
/** DuelButton.RefreshPosition: source canvas Y points upward. */
export function pileButtonHeight(zone: { controller: number; location: number }): number {
  return zone.location & (1 | 64) ? (zone.controller === 0 ? 230 : -150) : 150;
}
/** GraveBehaviour / PlaceSelector aggregate buttons; DuelButton lists each eligible card once.
 * Preserve the engine's response values, including multiple effects on one card. */
export function pileActionGroups(
  prompt: NativePrompt | null,
  zone: { controller: number; location: number } | null,
  kind: PileCommand,
) {
  const groups = new Map<string, { key: string; card: NativeCard; effects: NativePrompt['choices'] }>();
  if (!prompt || ![10, 11].includes(prompt.opcode) || !zone || ![16, 32, 64].includes(zone.location)) return [];
  for (const choice of prompt.choices) {
    const card = choice.card;
    if (
      !card || card.controller !== zone.controller || !(card.location & zone.location) ||
      commandSkin(prompt, choice.value, card) !== kind
    ) continue;
    const key = addressKey(card);
    let group = groups.get(key);
    if (!group) {
      group = { key, card, effects: [] };
      groups.set(key, group);
    }
    group.effects.push(choice);
  }
  return [...groups.values()];
}
