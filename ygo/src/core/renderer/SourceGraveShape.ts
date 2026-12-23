import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';

const constant = (v: Record<string, any>, n: number) => v?.minMaxState === 0 && v.scalar === n;

/** Three source action systems per variant. Does not enable arbitrary Shape/Clamp. */
export function supportsGraveShape(source: SourceParticle): boolean {
  const c = source.config,
    r = source.renderer,
    s = c.ShapeModule,
    m = c.ClampVelocityModule,
    initial = c.InitialModule;
  const circle = /\/fxp_UI_grave_out_001\/Soul_Particle$/.test(source.path) && s.type === 10 && s.radius.value === 1.5;
  const cone =
    /\/fxp_UI_exclude_outend_001\/Soul_Particle(?:_small)?$/.test(source.path) &&
    s.type === 4 &&
    s.radius.value === Math.fround(0.2) &&
    s.angle === 1;
  return (
    (circle || cone) &&
    r.m_RenderMode === 0 &&
    r.m_RenderAlignment === 0 &&
    r.m_AllowRoll &&
    r.m_SortMode === 0 &&
    r.m_VertexStreams.join(',') === '0,1,3,4' &&
    ['x', 'y', 'z'].every(k => r.m_Pivot[k] === 0 && r.m_Flip[k] === 0) &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    !initial.size3D &&
    !initial.rotation3D &&
    initial.randomizeRotationDirection === 0 &&
    constant(initial.startRotation, 0) &&
    constant(initial.gravityModifier, 0) &&
    !c.RotationModule.enabled &&
    !c.VelocityModule.enabled &&
    !c.ForceModule.enabled &&
    !c.NoiseModule.enabled &&
    !c.SizeModule.separateAxes &&
    s.enabled &&
    s.radiusThickness === Math.fround(0.1) &&
    s.arc.value === 360 &&
    s.arc.mode === 0 &&
    s.arc.spread === 0 &&
    s.radius.mode === 0 &&
    s.radius.spread === 0 &&
    !s.alignToDirection &&
    !s.randomDirectionAmount &&
    !s.sphericalDirectionAmount &&
    !s.randomPositionAmount &&
    String(s.m_Texture.m_PathID) === '0' &&
    ['x', 'y', 'z'].every(k => s.m_Position[k] === 0 && s.m_Rotation[k] === 0 && s.m_Scale[k] === 1) &&
    m.enabled &&
    m.dampen === 0 &&
    !m.separateAxis &&
    !m.inWorldSpace &&
    constant(m.drag, 1) &&
    m.multiplyDragByParticleSize &&
    m.multiplyDragByParticleVelocity
  );
}

/** Native StartCircle<0> and StartCone<0>, before the emitter's transform.
 * Circle interpolates squared radii; Cone interpolates max(.001,1-thickness)
 * before sqrt, then normalizes the tilted direction in EmitterStoreData. */
export function graveActionShapePoint(
  position: THREE.Vector3,
  direction: THREE.Vector3,
  type: 4 | 10,
  radius: number,
  thickness: number,
  angleDegrees: number,
  azimuthFraction: number,
  radialRandom: number,
): void {
  const inner = type === 10 ? (1 - thickness) ** 2 : Math.max(0.001, 1 - thickness);
  const radial = Math.sqrt(type === 10 ? inner + (1 - inner) * radialRandom : 1 - radialRandom + inner * radialRandom);
  const azimuth = azimuthFraction * Math.PI * 2,
    x = Math.cos(azimuth),
    y = Math.sin(azimuth);
  position.set(x * radial * radius, y * radial * radius, 0);
  if (type === 10) direction.set(x, y, 0);
  else {
    const angle = (angleDegrees * Math.PI) / 180;
    direction.set(x * radial * Math.sin(angle), y * radial * Math.sin(angle), Math.cos(angle)).normalize();
  }
}
