import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';

const zero = (v: Record<string, any>) => v?.minMaxState === 0 && v.scalar === 0;

/** Only the eight audited S3 systems; this does not enable general ClampVelocity. */
export function supportsGraveDust(source: SourceParticle): boolean {
  const c = source.config,
    r = source.renderer,
    s = c.ShapeModule,
    m = c.ClampVelocityModule;
  return (
    source.path.endsWith('/Particle') &&
    r.m_RenderMode === 4 &&
    r.m_RenderAlignment === 0 &&
    r.m_AllowRoll &&
    r.m_VertexStreams.join(',') === '0,1,3,4' &&
    ['x', 'y', 'z'].every(k => r.m_Pivot[k] === 0 && r.m_Flip[k] === 0) &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    !c.InitialModule.size3D &&
    !c.InitialModule.rotation3D &&
    zero(c.InitialModule.startRotation) &&
    zero(c.InitialModule.gravityModifier) &&
    !c.RotationModule.enabled &&
    !c.VelocityModule.enabled &&
    !c.ForceModule.enabled &&
    !c.NoiseModule.enabled &&
    s.enabled &&
    s.type === 4 &&
    s.radiusThickness === 1 &&
    s.arc.value === 360 &&
    s.arc.mode === 0 &&
    s.arc.spread === 0 &&
    s.radius.mode === 0 &&
    !s.alignToDirection &&
    !s.randomDirectionAmount &&
    !s.sphericalDirectionAmount &&
    !s.randomPositionAmount &&
    String(s.m_Texture.m_PathID) === '0' &&
    m.enabled &&
    m.dampen === 0 &&
    !m.separateAxis &&
    !m.inWorldSpace &&
    m.drag.minMaxState === 0 &&
    Number.isFinite(m.drag.scalar) &&
    m.drag.scalar >= 0 &&
    m.multiplyDragByParticleSize &&
    m.multiplyDragByParticleVelocity &&
    !c.SizeModule.separateAxes
  );
}

/** DragUpdateTpl<0>, UnityPlayer RVA 0xdee1f0. Float32 operation order is retained.
 * Size is the current particle diameter, not the renderer's mesh bounds. */
export function sourceConstantDrag(
  velocity: THREE.Vector3,
  size: number,
  drag: number,
  dt: number,
  bySize = true,
  bySpeed = true,
  animated = new THREE.Vector3(),
): void {
  const f = Math.fround;
  const x = f(f(velocity.x) + f(animated.x)),
    y = f(f(velocity.y) + f(animated.y)),
    z = f(f(velocity.z) + f(animated.z));
  const speed2 = f(f(f(y * y) + f(z * z)) + f(x * x)),
    speed = f(Math.sqrt(speed2));
  const radius = f(f(size) * 0.5);
  const area = bySize ? f(f(f(Math.PI) * radius) * radius) : 1;
  const loss = f(f(f(area * f(drag)) * (bySpeed ? speed2 : 1)) * f(dt));
  const next = Math.max(0, f(speed - loss));
  const axis = (v: number, a: number) => f(f((speed > 1e-15 ? f(v / speed) : 0) * next) - f(a));
  velocity.set(axis(x, animated.x), axis(y, animated.y), axis(z, animated.z));
}

/** StartCone<0> plus EmitterStoreData normalization; deterministic preview RNG. */
export function graveDustCone(
  position: THREE.Vector3,
  velocity: THREE.Vector3,
  radius: number,
  angleDegrees: number,
  azimuth: number,
  radialRandom: number,
): void {
  const radial = Math.sqrt(1 - radialRandom + 0.001 * radialRandom);
  const x = Math.cos(azimuth) * radial,
    y = Math.sin(azimuth) * radial;
  const angle = (angleDegrees * Math.PI) / 180;
  position.set(x * radius, y * radius, 0);
  velocity.set(x * Math.sin(angle), y * Math.sin(angle), Math.cos(angle)).normalize();
}

/** View-aligned source mesh has a -Z front. Position follows local simulation;
 * camera axes, including roll, orient the mesh independently of emitter rotation. */
export function graveDustViewMatrix(
  output: THREE.Matrix4,
  inverseGroup: THREE.Matrix4,
  emitterWorld: THREE.Matrix4,
  cameraRotation: THREE.Quaternion,
  position: THREE.Vector3,
  size: THREE.Vector3,
  emitterScale: THREE.Vector3,
): THREE.Matrix4 {
  const world = position.clone().applyMatrix4(emitterWorld);
  output.compose(
    world,
    cameraRotation,
    new THREE.Vector3(
      Math.abs(emitterScale.x) * size.x,
      Math.abs(emitterScale.y) * size.y,
      -Math.abs(emitterScale.z) * size.z,
    ),
  );
  return output.premultiply(inverseGroup);
}
