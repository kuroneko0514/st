import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';

/** Runtime reparenting can bypass the serialized hierarchy validators.
 * Check the parent chain without allocating a Set for every emitter/frame. */
export function particleHierarchyVisible(object: THREE.Object3D): boolean {
  let fast: THREE.Object3D | null = object;
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
    fast = fast?.parent?.parent ?? null;
    if (fast && fast === node.parent) return false;
  }
  return true;
}

export function particleBasisValid(matrix: THREE.Matrix4): boolean {
  const determinant = matrix.determinant();
  return Number.isFinite(determinant) && determinant !== 0 && Number.isFinite(1 / determinant);
}

/** Source field legacy Stretch3D, verified against the original native leaf routine.
 * Camera-velocity stretching, freeform and other profiles need their own proof.
 */
export function supportsFieldStretch(source: SourceParticle): boolean {
  const r = source.renderer,
    c = source.config;
  if (r.m_RenderMode !== 1 || !r.m_Pivot || !r.m_Flip) return false;
  const local =
    /^Mat_004_(near|far)\//.test(source.path) &&
    c.scalingMode === 1 &&
    ((r.m_RenderAlignment === 0 &&
      r.m_Pivot.y === 0 &&
      r.m_MaxParticleSize === 0.5 &&
      [
        [1, 0.035],
        [1, 0.05],
        [0.1, 0.1],
        [1, 0.1],
      ].some(
        ([length, speed]) => r.m_LengthScale === Math.fround(length) && r.m_VelocityScale === Math.fround(speed),
      )) ||
      (r.m_RenderAlignment === 2 &&
        r.m_Pivot.y === Math.fround(0.6) &&
        r.m_MaxParticleSize === 100 &&
        r.m_LengthScale === 2 &&
        r.m_VelocityScale === 0));
  const hierarchy =
    c.scalingMode === 0 &&
    r.m_VelocityScale === 0 &&
    ((/^Mat_024_(near|far)\//.test(source.path) &&
      r.m_RenderAlignment === 0 &&
      r.m_Pivot.y === 0 &&
      r.m_MaxParticleSize === 20 &&
      r.m_LengthScale === 2) ||
      (/^Mat_027_(near|far)\//.test(source.path) &&
        r.m_RenderAlignment === 0 &&
        r.m_Pivot.y === 1 &&
        r.m_MaxParticleSize === 1 &&
        r.m_LengthScale === 8) ||
      (/^Mat_039_(near|far)\//.test(source.path) &&
        r.m_RenderAlignment === 2 &&
        r.m_Pivot.y === Math.fround(0.9) &&
        r.m_MaxParticleSize === 1 &&
        r.m_LengthScale === 2));
  return (
    (local || hierarchy) &&
    r.m_RenderMode === 1 &&
    r.m_FreeformStretching === false &&
    r.m_RotateWithStretchDirection === true &&
    r.m_CameraVelocityScale === 0 &&
    r.m_AllowRoll === true &&
    r.m_NormalDirection === 1 &&
    r.m_SortMode === 0 &&
    r.m_MinParticleSize === 0 &&
    r.m_Pivot?.x === 0 &&
    r.m_Pivot?.z === 0 &&
    r.m_Flip &&
    r.m_Flip.x === 0 &&
    r.m_Flip.y === 0 &&
    r.m_Flip.z === 0 &&
    c.moveWithTransform === 0 &&
    !c.VelocityModule.enabled &&
    !c.ForceModule.enabled
  );
}

/** Original local alignment, zero pivot/flip; both serialized scaling modes. */
export function supportsFieldLocalAlignment(source: SourceParticle): boolean {
  const r = source.renderer,
    c = source.config;
  return (
    /^Mat_(024|027|034|039)_(near|far)\//.test(source.path) &&
    [0, 4].includes(r.m_RenderMode) &&
    r.m_RenderAlignment === 2 &&
    c.moveWithTransform === 0 &&
    [0, 1].includes(c.scalingMode) &&
    [r.m_Pivot, r.m_Flip].every(v => v && v.x === 0 && v.y === 0 && v.z === 0)
  );
}

/** GameCard's four Highlight children use Local billboard alignment, Hierarchy
 * scaling and an authored -90 degree X start rotation. Keep the card's full basis. */
export function supportsCardHighlightLocalAlignment(source: SourceParticle): boolean {
  const r = source.renderer,
    c = source.config;
  return (
    /^fxp_HL_(set|SPsom)(_sct)?_001\//.test(source.path) &&
    r.m_RenderMode === 0 &&
    r.m_RenderAlignment === 2 &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    [r.m_Pivot, r.m_Flip].every(v => v && v.x === 0 && v.y === 0 && v.z === 0)
  );
}

/** Position keeps the simulation-space transform. Local sizing ignores parent scale.
 * Unity RenderSpace.Local and ScalingMode.Local/Hierarchy; no camera-facing rotation.
 */
export function fieldLocalAxes(
  output: THREE.Matrix4,
  emitter: THREE.Object3D,
  group: THREE.Object3D,
  relative: THREE.Matrix4,
  scalingMode: number,
): THREE.Matrix4 {
  if (scalingMode === 0) return output.copy(relative).setPosition(0, 0, 0);
  const rotation = new THREE.Quaternion();
  let fast: THREE.Object3D | null = emitter;
  for (let node: THREE.Object3D | null = emitter; node && node !== group; node = node.parent) {
    rotation.premultiply(node.quaternion);
    fast = fast?.parent?.parent ?? null;
    if (fast && fast === node.parent) throw new Error('Particle transform parent cycle');
  }
  return output.compose(new THREE.Vector3(), rotation, emitter.scale);
}

/** Audited original mode 2: fixed world (-X,+Z) axes, scalar size/rotation. */
export function supportsFieldHorizontal(source: SourceParticle): boolean {
  const r = source.renderer, c = source.config;
  return /^Mat_(006|013|022|028|045)_(near|far)\//.test(source.path) &&
    r.m_RenderMode === 2 && r.m_RenderAlignment === 0 &&
    c.moveWithTransform === 0 && [0, 1].includes(c.scalingMode) &&
    !c.InitialModule.size3D && !c.InitialModule.rotation3D &&
    [r.m_Pivot, r.m_Flip].every(v => !v || v.x === 0 && v.y === 0 && v.z === 0) &&
    (r.m_SortMode ?? 0) === 0;
}

/** Original fixed leaf diagonal convention, then the board's single X reflection. */
export function fieldHorizontalWorldMatrix(
  output: THREE.Matrix4, center: THREE.Vector3, size: THREE.Vector3,
  scale: THREE.Vector3, angle: number,
): THREE.Matrix4 {
  const c = Math.cos(angle), s = Math.sin(angle),
    x = Math.SQRT2 * size.x * Math.abs(scale.x), y = Math.SQRT2 * size.y * Math.abs(scale.y);
  return output.set(-c * x, -s * x, 0, center.x,
    0, 0, 1, center.y,
    -s * y, c * y, 0, center.z,
    0, 0, 0, 1);
}
