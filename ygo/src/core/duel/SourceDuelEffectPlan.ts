export interface EffectCardData {
  type: number;
  level: number;
  attribute?: number;
  attack?: number;
  linkCount?: number;
}
/** DuelMessage.Summoning / SpSummoning, Card.IsHighLevel. */
export function sourceSummonPlan(card: EffectCardData, special: boolean, materials: boolean, pendulum = false) {
  if (special && card.type & 0x4000) return { prefabs: [], sound: '', duration: 0.2, heavy: false };
  const level = card.level & 255;
  if (!special && level <= 4)
    return { prefabs: ['fxp_somldg_Hand_001'], sound: 'SE_LAND_NORMAL', duration: 1, heavy: false };
  const high = special
    ? ((card.type & 0x4000000) !== 0 && (card.linkCount ?? level) > 2) ||
      ((card.type & 0x800000) !== 0 && level > 3) ||
      level > 6
    : level > 6;
  let kind = 'Advance',
    sound = 'ADVANCE';
  if (special) {
    kind = materials
      ? ((
          [
            [0x4000000, 'Link'],
            [0x40, 'Fusion'],
            [0x2000, 'Synchro'],
            [0x800000, 'Xyz'],
            [0x80, 'Ritual'],
          ] as const
        ).find(([bit]) => card.type & bit)?.[1] ?? '')
      : pendulum
        ? 'Pendulum'
        : 'Special';
    if (!kind) return { prefabs: [], sound: '', duration: 1, heavy: false };
    sound = kind === 'Special' ? 'NORMAL' : kind.toUpperCase();
  }
  const tier = high ? 'S2' : 'S1';
  return {
    prefabs: [`fxp_somldg_${kind}_${tier}_001`, `fxp_somldg_${kind}_${tier}imp_001`],
    sound: `SE_LAND_${sound}_${high ? 'HIGH' : 'MIDDLE'}`,
    duration: 1,
    heavy: high,
  };
}
export function sourceBattlePlan(
  attribute: number,
  attack: number,
  defender: { position: number; attack: number; defense: number } | undefined,
  controller: number,
) {
  const [tag, name] = (
    [
      [32, 'dak', 'DARK'],
      [1, 'eah', 'EARTH'],
      [4, 'fie', 'FIRE'],
      [16, 'lit', 'LIGHT'],
      [2, 'wtr', 'WATER'],
      [8, 'wid', 'WIND'],
    ] as const
  )
    .find(([bit]) => attribute & bit)
    ?.slice(1) ?? ['dve', 'DIVINE'];
  const high = attack >= 2000,
    tier = high ? 'S2' : 'S1',
    sound = high ? 'SPECIAL' : 'DEFAULT';
  let hit = `fxp_hit${tag}_${tier}_001`,
    hitSound = `SE_ATTACK_A_${name}_${sound}_02`;
  if (!defender) {
    hit = controller === 0 ? 'fxp_dithit_far_001' : 'fxp_dithit_near_001';
    hitSound = controller === 0 ? 'SE_DIRECT_ATTACK_RIVAL' : 'SE_DIRECT_ATTACK_PLAYER';
  } else if ((defender.position & 12 ? defender.defense : defender.attack) >= attack) {
    hit = 'fxp_hit_guard_001';
    hitSound = 'SE_ATTACK_GUARD';
  }
  return {
    tail: `fxp_atk${tag}_${tier}_001`,
    hit,
    attackSound: `SE_ATTACK_A_${name}_${sound}_01`,
    hitSound,
    hitAt: high ? 0.65 : 0.4,
    duration: high ? 1.25 : 1,
    heavy: high,
    tailAt: high ? 0.4 : 0.3,
  };
}
