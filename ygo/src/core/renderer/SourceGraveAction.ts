import type { SourceParticle } from './SourceParticles';
import { supportsGraveSmoke } from './SourceGraveSmoke';
import { supportsGraveShape } from './SourceGraveShape';
import { supportsGraveStretch } from './SourceGraveStretch';
import { supportsGraveTrail } from './SourceGraveTrail';

/** Bounded action preview profile. Only audited renderer/module combinations
 * are enabled; Trail owns its ribbon and detached-tail lifecycle separately. */
export function graveActionDeferredReason(source: SourceParticle): string | null {
  const c = source.config,
    r = source.renderer;
  const smoke = supportsGraveSmoke(source),
    shape = supportsGraveShape(source),
    stretch = supportsGraveStretch(source);
  if (r.m_RenderMode === 5 || c.TrailModule?.enabled)
    return supportsGraveTrail(source) ? null : 'trail-geometry-and-module';
  if (r.m_RenderMode === 1 && !stretch) return 'stretched-billboard';
  if ((!stretch && ![0, 4].includes(r.m_RenderMode)) || c.moveWithTransform !== 0 || c.scalingMode !== 0)
    return 'particle-transform-profile';
  if (
    (c.ShapeModule.enabled && !smoke && !shape && !stretch) ||
    (c.ClampVelocityModule.enabled && !shape) ||
    c.NoiseModule.enabled
  )
    return 'shape-clamp-noise-profile';
  if (r.m_RenderMode === 4 && r.m_RenderAlignment !== 2) return 'mesh-alignment';
  if (r.m_RenderMode === 0 && ![0, 2].includes(r.m_RenderAlignment)) return 'billboard-alignment';
  if ((!stretch && Object.values(r.m_Pivot).some(v => v !== 0)) || Object.values(r.m_Flip).some(v => v !== 0))
    return 'pivot-or-flip';
  if (
    r.m_RenderAlignment === 0 &&
    !smoke &&
    (c.InitialModule.startRotation.minMaxState !== 0 ||
      c.InitialModule.startRotation.scalar !== 0 ||
      c.InitialModule.rotation3D ||
      c.RotationModule.enabled ||
      c.InitialModule.size3D ||
      !r.m_AllowRoll)
  )
    return 'view-billboard-rotation';
  const allowed = new Set([
    'InitialModule',
    'EmissionModule',
    'SizeModule',
    'ColorModule',
    'RotationModule',
    'CustomDataModule',
  ]);
  if (smoke || stretch) allowed.add('ShapeModule');
  if (shape) {
    allowed.add('ShapeModule');
    allowed.add('ClampVelocityModule');
  }
  if (Object.entries(c).some(([name, value]) => name.endsWith('Module') && value?.enabled && !allowed.has(name)))
    return 'particle-module-profile';
  if (c.looping || c.prewarm || c.simulationSpeed !== 1) return 'action-lifetime-profile';
  if (
    c.CustomDataModule.enabled &&
    (c.CustomDataModule.mode0 !== 1 || c.CustomDataModule.vectorComponentCount0 !== 4 || c.CustomDataModule.mode1 !== 0)
  )
    return 'custom-stream-profile';
  return null;
}
