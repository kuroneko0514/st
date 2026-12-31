import * as THREE from 'three';
import { SourceParticles } from './SourceParticles';
import type { SourceParticle } from './SourceParticles';
import { ensureGraveShadersForFormKeys, sourceGraveMaterial, sourceGraveProgram, updateSourceGraveScene } from './SourceGraveMaterial';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import type { SourceMaterialRule } from './SourceMaterial';
import type { GraveCounts } from './GraveModel';
import { supportsGraveSoul } from './SourceGraveParticle';
import { supportsGraveDust } from './SourceGraveDust';
import { graveActionDeferredReason } from './SourceGraveAction';
import { supportsGraveTrail } from './SourceGraveTrail';
import { SourceGraveTrailRuntime } from './SourceGraveTrailRuntime';

const materialSlot = (source: SourceParticle) => (supportsGraveTrail(source) ? 1 : 0);

export interface GraveIdleDocument {
  schema_version: number;
  id: string;
  side: string;
  source_sha256: string;
  groups: Record<string, { root: string; systems: string[] }>;
  systems: Array<SourceParticle & { id: string; node: string; label: string; geometry: string | null }>;
  materials: Record<
    string,
    {
      form_key: string;
      keywords: string[];
      rule: SourceMaterialRule;
      textures: Record<
        string,
        {
          image: { path: string };
          color_space: number;
          mip_count: number;
          settings: { m_FilterMode: number; m_WrapU: number; m_WrapV: number };
        }
      >;
    }
  >;
}

/** Source Play/Stop(withChildren) routing for the four audited Idle layers. */
export class GraveIdleRuntime {
  readonly particles = new Map<string, SourceParticles | SourceGraveTrailRuntime>();
  readonly deferred: Array<{ system: string; label: string; reason: string }> = [];
  private materials: THREE.ShaderMaterial[] = [];
  private geometries = new Set<THREE.BufferGeometry>();
  private textures = new Set<THREE.Texture>();
  private selected: string[] = [];
  private prewarmPending = new Set<string>();
  private disposed = false;

  private constructor(
    readonly document: GraveIdleDocument,
    private group: THREE.Group,
  ) {}

  static async create(
    document: GraveIdleDocument,
    group: THREE.Group,
    objects: Map<string, THREE.Group>,
    scene: SourceGraveSceneInputs,
    loadGeometry: (path: string) => Promise<THREE.BufferGeometry>,
    loadTexture: (path: string) => Promise<THREE.Texture>,
    family: 'idle' | 'effects' = 'idle',
  ): Promise<GraveIdleRuntime> {
    const runtime = new GraveIdleRuntime(document, group);
    const ids = new Map(document.systems.map((system) => [system.id, system]));
    const membership = new Set<string>();
    for (const [label, spec] of Object.entries(document.groups)) {
      if (
        !(family === 'idle' ? /^(Grave|Exclude)IdleS[123]$/ : /^(Grave|Exclude)(In|Out|Inend|Outend)$/).test(
          label,
        ) ||
        !objects.has(`${document.source_sha256}/${spec.root}`)
      )
        throw new Error(`Invalid source idle root: ${label}`);
      for (const id of spec.systems) {
        const system = ids.get(id);
        if (!system || system.label !== label || membership.has(id))
          throw new Error('Invalid idle group membership');
        membership.add(id);
      }
    }
    if (membership.size !== ids.size || Object.keys(document.groups).length !== (family === 'idle' ? 6 : 8))
      throw new Error('Incomplete source idle groups');
    await ensureGraveShadersForFormKeys(Object.values(document.materials).map((m) => m.form_key));
    const selected = document.systems.filter((system) => {
      if (!system.renderer.m_Enabled) return false;
      const trail = family === 'effects' && supportsGraveTrail(system);
      const material = document.materials[system.materials[materialSlot(system)]];
      const program = material && sourceGraveProgram(material.form_key);
      let reason: string | null = null;
      if (family === 'effects') {
        reason = graveActionDeferredReason(system);
        if (!reason && (!program || system.materials.length !== (trail ? 2 : 1)))
          reason = 'native-shader-not-enabled';
        if (!reason && system.renderer.m_RenderMode === 4 && !system.geometry) reason = 'missing-source-mesh';
        if (
          !reason &&
          !trail &&
          system.renderer.m_VertexStreams.length === 4 &&
          program &&
          program.missing_particle_texcoord1 !== 'alias-uv0-float2'
        ) {
          const vertex = program.programs[program.passes[0].stages.progVertex.program_index];
          if (
            Object.entries(vertex.signatures.inputs).some(
              ([index, s]) =>
                s.semantic === 'TEXCOORD' && s.index === 1 && new RegExp(`\\bv${index}\\b`).test(vertex.body),
            )
          )
            reason = 'missing-source-custom-stream';
        }
      } else if (
        !program ||
        ![
          'VFX_Shader/Deform/fxs_UVDefNoise_TC_001',
          'VFX_Shader/Particle/fxs_SimpleHDR_001_k',
          'VFX_Shader/Particle/fxs_SimpleHDR_MASKplus_01_v14_k',
          'VFX_Shader/Grave/fxs_SinWaveTrail_TC_001_b',
        ].includes(material.rule.shader)
      )
        reason = 'native-shader-not-enabled';
      else if (
        system.materials.length !== 1 ||
        !system.geometry ||
        system.renderer.m_RenderMode !== 4 ||
        system.config.moveWithTransform !== 0 ||
        system.config.scalingMode !== 0
      )
        reason = 'particle-transform-profile';
      else if (
        material.rule.shader === 'VFX_Shader/Grave/fxs_SinWaveTrail_TC_001_b' &&
        !supportsGraveSoul(system)
      )
        reason = 'soul-particle-profile';
      else if (system.config.ClampVelocityModule.enabled && !supportsGraveDust(system))
        reason = 'dust-particle-profile';
      else if (
        Object.entries(system.config).some(
          ([name, value]) =>
            name.endsWith('Module') &&
            value?.enabled &&
            ![
              'InitialModule',
              'EmissionModule',
              'SizeModule',
              'ColorModule',
              ...(supportsGraveDust(system) ? ['ShapeModule', 'ClampVelocityModule'] : []),
              ...(material.rule.shader === 'VFX_Shader/Grave/fxs_SinWaveTrail_TC_001_b'
                ? ['ShapeModule', 'RotationModule', 'CustomDataModule']
                : []),
            ].includes(name),
        )
      )
        reason = 'particle-module-profile';
      if (reason) {
        runtime.deferred.push({ system: system.id, label: system.label, reason });
        return false;
      }
      return true;
    });
    const cache = new Map<string, THREE.BufferGeometry>();
    const textureCache = new Map<string, THREE.Texture>();
    try {
      const selectedMaterials = selected.map((s) => document.materials[s.materials[materialSlot(s)]]);
      for (const record of selectedMaterials)
        for (const entry of Object.values(record.textures)) {
          if (
            entry.color_space !== 1 ||
            entry.mip_count !== 1 ||
            entry.settings.m_FilterMode !== 1 ||
            entry.settings.m_WrapU !== 0 ||
            entry.settings.m_WrapV !== 0
          )
            throw new Error('Unsupported Grave idle texture settings');
        }
      const results = await Promise.allSettled([
        ...[...new Set(selected.flatMap((s) => (s.geometry ? [s.geometry] : [])))].map(async (path) => {
          const geometry = await loadGeometry(path);
          runtime.geometries.add(geometry);
          cache.set(path, geometry);
        }),
        ...[
          ...new Set(selectedMaterials.flatMap((m) => Object.values(m.textures).map((t) => t.image.path))),
        ].map(async (path) => {
          const texture = await loadTexture(path);
          runtime.textures.add(texture);
          texture.colorSpace = THREE.NoColorSpace;
          texture.generateMipmaps = false;
          texture.minFilter = texture.magFilter = THREE.LinearFilter;
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          texture.needsUpdate = true;
          textureCache.set(path, texture);
        }),
      ]);
      const failed = results.find((r) => r.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
      for (const system of selected) {
        const object = objects.get(`${document.source_sha256}/${system.node}`);
        if (!object) throw new Error(`Missing source idle object: ${system.id}`);
        const trail = family === 'effects' && supportsGraveTrail(system);
        const rule = document.materials[system.materials[materialSlot(system)]];
        const maps = Object.fromEntries(
          Object.entries(rule.textures).map(([name, t]) => [name, textureCache.get(t.image.path)!]),
        );
        const program = sourceGraveProgram(rule.form_key)!;
        for (const stage of Object.values(program.passes[0].stages))
          for (const texture of stage.textures) {
            if (maps[texture.name] || scene.textures[texture.name]) continue;
            if (program.default_textures?.[texture.name] !== 'white')
              throw new Error(`Unadapted idle texture default: ${texture.name}`);
            let white = textureCache.get('builtin:white');
            if (!white) {
              white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
              white.minFilter = white.magFilter = THREE.LinearFilter;
              white.wrapS = white.wrapT = THREE.RepeatWrapping;
              white.generateMipmaps = false;
              white.needsUpdate = true;
              textureCache.set('builtin:white', white);
              runtime.textures.add(white);
            }
            maps[texture.name] = white;
          }
        const material = sourceGraveMaterial(rule.rule, maps, {
          formKey: rule.form_key,
          keywords: rule.keywords,
          scene,
          particleStreams: system.renderer.m_VertexStreams,
          trail,
        });
        // Trail owns a dynamic ribbon; ordinary and stretched billboards use unit quads.
        const geometry = system.geometry
          ? cache.get(system.geometry)!
          : trail
            ? undefined
            : new THREE.PlaneGeometry(1, 1);
        if (!system.geometry && geometry) runtime.geometries.add(geometry);
        let particle: SourceParticles | SourceGraveTrailRuntime;
        try {
          particle = trail
            ? new SourceGraveTrailRuntime(object, group, structuredClone(system), material)
            : new SourceParticles(object, group, structuredClone(system), geometry!, material, true, false);
        } catch (error) {
          material.dispose();
          throw error;
        }
        runtime.particles.set(system.id, particle);
        runtime.materials.push(material);
        if (particle.unsupportedModules.length)
          throw new Error(`Unadapted source idle modules: ${particle.unsupportedModules.join(',')}`);
        particle.stop(true);
      }
      return runtime;
    } catch (error) {
      runtime.dispose();
      throw error;
    }
  }

  setCounts(counts: GraveCounts): void {
    const next: string[] = [];
    for (const zone of ['Grave', 'Exclude'] as const) {
      const count = counts[zone];
      if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid source idle count');
      if (count) next.push(`${zone}IdleS${count >= 20 ? 3 : count >= 10 ? 2 : 1}`);
    }
    if (this.disposed) return;
    for (const particle of this.particles.values()) particle.stop();
    this.prewarmPending.clear();
    for (const label of next)
      for (const id of this.document.groups[label].systems) {
        const particle = this.particles.get(id);
        if (!particle) continue;
        if (particle.source.config.prewarm && particle.inspect().count === 0) this.prewarmPending.add(id);
        particle.play(false);
      }
    this.selected = next;
  }

  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    for (const material of this.materials) updateSourceGraveScene(material, scene);
  }
  update(delta: number, camera: THREE.Camera, scene: SourceGraveSceneInputs): void {
    if (this.disposed) return;
    this.group.updateWorldMatrix(true, true);
    this.refreshSceneInputs(scene);
    for (const id of this.prewarmPending) this.particles.get(id)?.prewarm(camera);
    this.prewarmPending.clear();
    for (const particle of this.particles.values()) particle.update(delta, camera);
  }

  get renderObjects(): THREE.Object3D[] {
    return [...this.particles.values()].flatMap((particle) =>
      particle.renderObject ? [particle.renderObject] : [],
    );
  }

  inspect() {
    return {
      selected: [...this.selected],
      source_systems: this.document.systems.length,
      control_systems: this.document.systems.filter((s) => !s.renderer.m_Enabled).length,
      adapted_renderers: this.particles.size,
      deferred: this.deferred,
      systems: [...this.particles.values()].map((particle) => particle.inspect()),
      complete: this.deferred.length === 0,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const particle of this.particles.values()) particle.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const texture of this.textures) texture.dispose();
    this.particles.clear();
    this.materials.length = 0;
    this.geometries.clear();
    this.textures.clear();
    this.selected = [];
    this.prewarmPending.clear();
  }
}
