import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';
import { graveDustCone } from './SourceGraveDust';

const constant = (v: Record<string, any>, n: number) => v?.minMaxState === 0 && v.scalar === n;

/** Two audited Exclude soul_01 systems per variant; legacy, non-freeform Stretch. */
export function supportsGraveStretch(source: SourceParticle): boolean {
  const c = source.config,
    r = source.renderer,
    s = c.ShapeModule,
    initial = c.InitialModule;
  const isIn = /\/fxp_UI_exclude_in_001\/soul_01$/.test(source.path.trimEnd());
  const isOut = /\/fxp_UI_exclude_outend_001\/soul_01$/.test(source.path.trimEnd());
  return (
    (isIn || isOut) &&
    r.m_RenderMode === 1 &&
    r.m_RenderAlignment === 0 &&
    r.m_SortMode === 0 &&
    r.m_AllowRoll &&
    !r.m_FreeformStretching &&
    r.m_RotateWithStretchDirection &&
    r.m_LengthScale === 2 &&
    r.m_VelocityScale === 0 &&
    r.m_CameraVelocityScale === 0 &&
    r.m_Pivot.x === 0 &&
    r.m_Pivot.z === 0 &&
    r.m_Pivot.y === (isIn ? Math.fround(-0.1) : 0) &&
    ['x', 'y', 'z'].every(k => r.m_Flip[k] === 0) &&
    r.m_VertexStreams.join(',') === '0,1,3,4,24,34' &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    !initial.size3D &&
    !initial.rotation3D &&
    initial.randomizeRotationDirection === 0 &&
    constant(initial.startRotation, 0) &&
    constant(initial.gravityModifier, 0) &&
    !c.RotationModule.enabled &&
    !c.ClampVelocityModule.enabled &&
    !c.VelocityModule.enabled &&
    !c.ForceModule.enabled &&
    !c.NoiseModule.enabled &&
    s.enabled &&
    s.type === 8 &&
    s.radiusThickness === 1 &&
    s.radius.value === 0.5 &&
    s.angle === (isIn ? 6 : 4) &&
    s.length === (isIn ? 4 : 1) &&
    s.radius.mode === 0 &&
    s.radius.spread === 0 &&
    s.arc.value === 360 &&
    s.arc.mode === 0 &&
    s.arc.spread === 0 &&
    !s.alignToDirection &&
    !s.randomDirectionAmount &&
    !s.sphericalDirectionAmount &&
    !s.randomPositionAmount &&
    String(s.m_Texture.m_PathID) === '0' &&
    ['x', 'y', 'z'].every(k => s.m_Position[k] === 0 && s.m_Rotation[k] === 0 && s.m_Scale[k] === 1)
  );
}

/** StartConeVolume<0>: base disk plus a uniform distance along its unit ray. */
export function graveStretchCone(
  position: THREE.Vector3,
  direction: THREE.Vector3,
  radius: number,
  angle: number,
  length: number,
  azimuth: number,
  radialRandom: number,
  depthRandom: number,
): void {
  graveDustCone(position, direction, radius, angle, azimuth * Math.PI * 2, radialRandom);
  position.addScaledVector(direction, length * depthRandom);
}

/** Legacy Stretch3D<0>/<1>. Position is the leading edge; the quad trails velocity.
 * Its native vertex/UV order places the longitudinal edge along the quad's X axis.
 * Pivot Y shifts both edges along velocity by pivot.y * currentSize.y.
 * JS uses exact sqrt normalization; the native SSE rsqrt estimate is tolerance-tested.
 */
export function graveStretchWorldMatrix(
  output: THREE.Matrix4,
  position: THREE.Vector3,
  velocity: THREE.Vector3,
  size: THREE.Vector3,
  cameraWorld: THREE.Matrix4,
  pivot: THREE.Vector3,
  lengthScale = 2,
  velocityScale = 0,
): THREE.Matrix4 {
  const view = cameraWorld.clone().invert();
  const centerView = position.clone().applyMatrix4(view);
  const velocityView = velocity.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(view));
  const speed = velocity.length();
  const factor = (speed > 1e-15 ? (lengthScale * size.y) / speed : 0) + velocityScale;
  const tailView = centerView.clone().addScaledVector(velocityView, -factor);
  const sideView = new THREE.Vector3().crossVectors(tailView, centerView);
  sideView.z = 0;
  const sideLength = sideView.length();
  if (sideLength > 1e-15) sideView.multiplyScalar((size.x * 0.5) / sideLength);
  else sideView.set(0, 0, 0);
  const side = sideView.applyMatrix3(new THREE.Matrix3().setFromMatrix4(cameraWorld));
  const longitudinal = velocity.clone().multiplyScalar(-factor);
  const center = position.clone().addScaledVector(longitudinal, 0.5);
  if (speed > 1e-15) center.addScaledVector(velocity, (pivot.y * size.y) / speed);
  // Source pivot X/Z are zero. Nonzero X/Z remain outside the accepted profile.
  const width = side.multiplyScalar(2);
  const normal = new THREE.Vector3().crossVectors(longitudinal, width).normalize();
  output.makeBasis(longitudinal, width, normal);
  return output.setPosition(center);
}
