import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';

/** Bounded source Soul profile. Unsupported shape/space options must not silently run. */
export function supportsGraveSoul(source: SourceParticle): boolean {
  const c = source.config,
    s = c.ShapeModule,
    r = source.renderer;
  return (
    r.m_RenderMode === 4 &&
    r.m_RenderAlignment === 1 &&
    c.moveWithTransform === 0 &&
    c.scalingMode === 0 &&
    r.m_VertexStreams.join(',') === '0,1,3,4,24,34' &&
    s.type === 4 &&
    s.radiusThickness === 1 &&
    s.arc.value === 360 &&
    s.arc.mode === 0 &&
    s.radius.mode === 0 &&
    !s.alignToDirection &&
    !s.randomDirectionAmount &&
    !s.sphericalDirectionAmount &&
    !s.randomPositionAmount &&
    String(s.m_Texture.m_PathID) === '0' &&
    c.InitialModule.startSpeed.minMaxState === 0 &&
    c.InitialModule.startSpeed.scalar === 0 &&
    c.InitialModule.gravityModifier.scalar === 0 &&
    r.m_Flip.x === 0 &&
    r.m_Flip.y === 0 &&
    r.m_Flip.z === 0 &&
    c.CustomDataModule.mode0 === 1 &&
    c.CustomDataModule.vectorComponentCount0 === 4 &&
    c.CustomDataModule.mode1 === 0
  );
}

/** World-facing mesh, local simulation: position follows the emitter, axes do not.
 * Native CalculateMeshParticleTransform applies axis scale before particle rotation,
 * then adds the rotated mesh-bounds pivot. Caller supplies the signed axis scale
 * so the board's Unity-to-Three reflection remains part of the coordinate mapping. */
export function graveSoulWorldMatrix(
  output: THREE.Matrix4,
  inverseGroup: THREE.Matrix4,
  emitterWorld: THREE.Matrix4,
  particle: THREE.Matrix4,
  axisScale: THREE.Vector3,
  pivot: THREE.Vector3,
): THREE.Matrix4 {
  const e = particle.elements,
    p = new THREE.Vector3(e[12], e[13], e[14]).applyMatrix4(emitterWorld);
  output.copy(particle).setPosition(0, 0, 0);
  // Row scaling is diag(axisScale) * rotation * particle-size.
  for (let column = 0; column < 3; column++) {
    output.elements[column * 4] *= axisScale.x;
    output.elements[column * 4 + 1] *= axisScale.y;
    output.elements[column * 4 + 2] *= axisScale.z;
  }
  const shift = pivot.clone().applyMatrix4(output);
  output.setPosition(p.add(shift));
  return output.premultiply(inverseGroup);
}
