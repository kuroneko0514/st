import type { NativeCard } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';
import { normalizeBattleValue } from './SourceBattleValues';

/** GameCard.RefreshLabel Pendulum Scale branch, current Master Rule 5. */
export function sourcePendulumStatus(card: NativeCard, origin?: Card) {
  const type = card.type ?? origin?.type ?? 0;
  if (!card.code || card.location !== 8 || !(card.position! & 5) ||
    ![0, 4].includes(card.sequence) || !(type & 0x1000000) || (type & (0x40000 | 0x20000 | 4))) return null;
  const left = card.sequence === 0;
  const base = ((origin?.level ?? 0) >>> (left ? 24 : 16)) & 255;
  const value = left ? card.lscale : card.rscale;
  if (value === undefined) return null;
  return { left, value, color: value > base ? '#00ffff' : value < base ? '#ff0000' : '#ffffff' };
}

/** GameCard.RefreshLabel; compare battle values with queried base values. */
export function sourceMonsterStatus(card: NativeCard, origin?: Card) {
  if (card.location !== 4 || !(card.position! & 5) || !card.code) return null;
  const type = card.type ?? origin?.type ?? 0;
  const link = !!(type & 0x4000000), xyz = !!(type & 0x800000);
  const color = (value: number, base: number, dim = false) =>
    value > base ? (dim ? '#009999' : '#00ffff') : value < base ? (dim ? '#990000' : '#ff0000') : dim ? '#999999' : '#ffffff';
  const battle = (value = 0) => normalizeBattleValue(value, false);
  const attack = battle(card.attack), defense = battle(card.defense);
  const defending = !!(card.position! & 12);
  const level = link ? card.link ?? (origin?.level ?? 0) & 255 : xyz ? card.rank ?? 0 : card.level ?? 0;
  return { attack, defense, link, xyz, level, tuner: !!(type & 0x1000), tunerChanged: !(origin?.type! & 0x1000),
    attributeChanged: !!origin && card.attribute !== undefined && card.attribute !== origin.attribute,
    raceChanged: !!origin && card.race !== undefined && card.race !== origin.race,
    attribute: card.attribute ?? origin?.attribute ?? 0, race: card.race ?? origin?.race ?? 0,
    linkMarker: link ? card.linkMarker ?? 0 : 0, materials: card.overlays?.length ?? 0,
    attackColor: color(attack, battle(card.baseAttack ?? origin?.atk), !link && defending),
    defenseColor: color(defense, battle(card.baseDefense ?? origin?.def), !defending),
    levelColor: color(level, (origin?.level ?? level) & 255),
    attackScale: !link && defending ? 0.75 : 1, defenseScale: defending ? 1 : 0.75 };
}
