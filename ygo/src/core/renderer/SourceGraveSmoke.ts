import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';

const constant = (value: Record<string, any>, expected: number) =>
  value?.minMaxState === 0 && value.scalar === expected;

/** The four audited GraveInend smoke systems, not a general Circle/View profile. */
export function supportsGraveSmoke(source: SourceParticle): boolean {
  const c = source.config,
    r = source.renderer,
    s = c.ShapeModule,
    initial = c.InitialModule,
    emission = c.EmissionModule,
    burst = emission.m_Bursts?.[0];
  return (
    source.path.endsWith('/smoke') &&
    r.m_RenderMode === 0 &&
    r.m_RenderAlignment === 0 &&
    r.m_AllowRoll &&
    r.m_SortMode === 0 &&
    r.m_VertexStreams.join(',') === '0,1,3,4,24' &&
    ['x', 'y', 'z'].every(k => r.m_Pivot[k] === 0 && r.m_Flip[k] === 0) &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    !initial.size3D &&
    !initial.rotation3D &&
    initial.randomizeRotationDirection === 0 &&
    constant(initial.gravityModifier, 0) &&
    initial.startRotation.minMaxState === 3 &&
    initial.startRotation.minScalar === 0 &&
    Math.abs(initial.startRotation.scalar - Math.PI * 2) < 1e-6 &&
    constant(initial.startSpeed, Math.fround(0.2)) &&
    initial.maxNumParticles >= 8 &&
    s.enabled &&
    s.type === 10 &&
    s.radiusThickness === 0 &&
    Number.isFinite(s.radius.value) &&
    s.radius.value >= 0 &&
    s.radius.mode === 0 &&
    s.radius.spread === 0 &&
    s.arc.value === 360 &&
    s.arc.mode === 3 &&
    s.arc.spread === 0 &&
    !s.alignToDirection &&
    !s.randomDirectionAmount &&
    !s.sphericalDirectionAmount &&
    !s.randomPositionAmount &&
    String(s.m_Texture.m_PathID) === '0' &&
    ['x', 'y', 'z'].every(k => s.m_Position[k] === 0 && s.m_Rotation[k] === 0 && s.m_Scale[k] === 1) &&
    emission.enabled &&
    constant(emission.rateOverTime, 0) &&
    constant(emission.rateOverDistance, 0) &&
    emission.m_BurstCount === 1 &&
    emission.m_Bursts.length === 1 &&
    burst.time === 0 &&
    constant(burst.countCurve, 8) &&
    burst.cycleCount === 1 &&
    burst.probability === 1 &&
    !c.RotationModule.enabled &&
    !c.NoiseModule.enabled &&
    !c.ClampVelocityModule.enabled &&
    !c.VelocityModule.enabled &&
    !c.ForceModule.enabled &&
    !c.CustomDataModule.enabled &&
    !c.SizeModule.enabled
  );
}

/** StartCircle<3>: closed full circles use N, open arcs use max(N-1,1).
 * The scene profile admits only 360 degrees with zero radial thickness. */
export function graveSmokeBurstPoint(
  position: THREE.Vector3,
  direction: THREE.Vector3,
  radius: number,
  index: number,
  count: number,
  arcDegrees = 360,
): void {
  if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(index) || index < 0 || index >= count)
    throw new Error('Invalid source Circle burst ordinal');
  const angle = (((arcDegrees * Math.PI) / 180) * index) / (arcDegrees === 360 ? count : Math.max(1, count - 1));
  direction.set(Math.cos(angle), Math.sin(angle), 0);
  position.copy(direction).multiplyScalar(radius);
}

/** ParticleGeomBillboard<0>: clockwise Z rotation within the camera basis.
 * Scale the camera axes before rotating the square, including camera roll.
 * Native camera-size clamping is outside this controlled geometry profile. */
export function graveSmokeViewMatrix(
  output: THREE.Matrix4,
  inverseGroup: THREE.Matrix4,
  emitterWorld: THREE.Matrix4,
  cameraRotation: THREE.Quaternion,
  position: THREE.Vector3,
  size: THREE.Vector3,
  emitterScale: THREE.Vector3,
  angle: number,
): THREE.Matrix4 {
  output.compose(
    position.clone().applyMatrix4(emitterWorld),
    cameraRotation,
    new THREE.Vector3(Math.abs(emitterScale.x), Math.abs(emitterScale.y), -Math.abs(emitterScale.z)),
  );
  output.multiply(new THREE.Matrix4().makeRotationZ(-angle));
  output.scale(size);
  return output.premultiply(inverseGroup);
}
