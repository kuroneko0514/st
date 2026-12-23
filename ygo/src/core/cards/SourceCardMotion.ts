import * as THREE from 'three';
import contract from '../../../assets/data/source_card_motion_contract.json' with { type: 'json' };
import type { DuelCardInput } from './DuelCardRuntime';

export { contract as sourceCardMotionContract };
const radians = Math.PI / 180;
export const sourceCardEuler = (value: number[]) =>
  new THREE.Euler(value[0] * radians, value[1] * radians, value[2] * radians, 'YXZ');
export const sourceCardEase = (time: number) => 1 - (1 - THREE.MathUtils.clamp(time, 0, 1)) ** 2;
export const sourceCardCubicOut = (time: number) => 1 - (1 - THREE.MathUtils.clamp(time, 0, 1)) ** 3;
export const sourceCardCubicIn = (time: number) => THREE.MathUtils.clamp(time, 0, 1) ** 3;

export function sourceCardPosition(card: DuelCardInput, handCount: number, fov: number, movingTo = 0,
  hand: { offset?: number; hidden?: boolean; mobile?: boolean } = {}): THREE.Vector3 {
  const sign = card.controller === 0 ? 1 : -1,
    location = card.location;
  if (location & 128) {
    const index = card.position ?? 0;
    return sourceCardPosition({ ...card, location: location & ~128 }, handCount, fov, movingTo, hand)
      .add(new THREE.Vector3((index + 1) * 0.2, -(index + 2) * 0.02, 0));
  }
  if (location === 2) {
    const x = card.sequence * contract.hand_spacing - ((handCount - 1) * contract.hand_spacing) / 2;
    const base = card.controller === 0 ? contract.near_hand : contract.far_hand;
    const depth = (hand.mobile ? fov - contract.hand_fov_threshold : Math.max(0, fov - contract.hand_fov_threshold)) * contract.hand_fov_depth_scale;
    let z = base[2] - sign * depth;
    if (hand.hidden) z = card.controller === 0 ? Math.min(z, -28) : Math.max(z, 17);
    return new THREE.Vector3(x * sign + (card.controller === 0 ? hand.offset ?? 0 : 0), base[1], z);
  }
  if (location === 16 || location === 32) {
    const offset = Math.max(0, movingTo - 1),
      p = new THREE.Vector3().fromArray(contract.grave);
    if (location === 32) p.add(new THREE.Vector3().fromArray(contract.exclude_delta));
    p.addScaledVector(new THREE.Vector3().fromArray(contract.batch_delta), offset);
    p.x *= sign;
    p.z *= sign;
    return p;
  }
  if (location === 4) {
    const index = card.sequence;
    let x = index < 5 ? (index - 2) * 8.6 : index === 5 ? -8.6 : 8.6;
    if (card.controller === 1) x = -x;
    return new THREE.Vector3(x, 0.2, index < 5 ? (card.controller === 0 ? -9.48 : 9.51) : 0);
  }
  if (location === 8) {
    if (card.sequence === 5) return new THREE.Vector3(-25 * sign, 0.1, -10 * sign);
    const index = card.sequence < 5 ? card.sequence : card.sequence === 6 ? 1 : 3;
    return new THREE.Vector3((index - 2) * 8.6 * sign, 0.2, -18 * sign);
  }
  if (location === 1 || location === 64)
    return new THREE.Vector3((location === 1 ? 26.6 : -26.6) * sign, 1.5 + card.sequence * 0.11, -23.5 * sign);
  return new THREE.Vector3(0, -50, 0);
}

/** Literal GetCardRotation table for the normal card/hand/pile profile. */
export function sourceCardRotation(card: DuelCardInput): number[] {
  if (card.location & 128) return [0, card.controller === 0 ? 0 : 180, 0];
  const up = ((card.position ?? 1) & 5) !== 0,
    near = card.controller === 0;
  if (card.location === 2) return [near ? -20 : 20, near ? 0 : 180, card.code === 0 ? 180 : 0];
  if (card.location === 16) return near ? [0, up ? 0 : 270, 0] : [0, 180, up ? 0 : 180];
  if (card.location === 32) return [0, near ? 90 : 270, up ? 0 : 180];
  if (card.location === 1) return [0, near ? -19.5 : 160.5, up ? 0 : 180];
  if (card.location === 64) return [0, near ? 19.5 : 199.5, up ? 0 : 180];
  const defense = card.location === 4 && ((card.position ?? 1) & 12) !== 0;
  return [0, defense ? (near ? 270 : 90) : near ? 0 : 180, up ? 0 : 180];
}

export function sourceCardFan(x: number, controller: number) {
  const absolute = Math.abs(x);
  return {
    rotation: x * (absolute * contract.hand_rotation[0] + contract.hand_rotation[1]) * (controller === 0 ? 1 : -1),
    offset: -absolute * (absolute * contract.hand_offset[0] + contract.hand_offset[1]),
  };
}

/** GenerateCurvePath's ten authored polyline points, then DOTween LinearDecoder
 * distance interpolation. The sampled Bezier parameter is sqrt(i/9). */
export function sourceCardPath(
  start: THREE.Vector3,
  end: THREE.Vector3,
  height = contract.path.height,
): THREE.Vector3[] {
  const control = start.clone().lerp(end, contract.path.end_bias);
  control.y += height;
  return Array.from({ length: contract.path.points }, (_, i) => {
    const t = (i / (contract.path.points - 1)) ** contract.path.power,
      u = 1 - t;
    return start
      .clone()
      .multiplyScalar(u * u)
      .addScaledVector(control, 2 * u * t)
      .addScaledVector(end, t * t);
  });
}

export function sampleSourceCardPath(points: THREE.Vector3[], progress: number): THREE.Vector3 {
  const lengths = points.slice(1).map((point, i) => point.distanceTo(points[i]));
  let remaining = THREE.MathUtils.clamp(progress, 0, 1) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i])
      return points[i].clone().lerp(points[i + 1], lengths[i] > 0 ? remaining / lengths[i] : 0);
    remaining -= lengths[i];
  }
  return points.at(-1)!.clone();
}

export function sourceCardCastsShadow(card: DuelCardInput): boolean {
  return !(card.location === 2 && card.controller !== 0);
}
