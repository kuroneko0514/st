import * as THREE from 'three';
import { createSourceHierarchy } from './SourceHierarchy';
import type { SourceHierarchyNode } from './SourceHierarchy';
import { SourceParticles } from './SourceParticles';
import { ensureGraveShadersForFormKeys, sourceGraveMaterial, updateSourceGraveScene } from './SourceGraveMaterial';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import type { GraveIdleDocument } from './GraveIdleRuntime';
import type { GraveModelDocument, GraveZone } from './GraveModel';

export interface GraveActivationDocument extends Omit<GraveIdleDocument, 'groups' | 'side'> {
  zone: GraveZone;
  root: string;
  nodes: SourceHierarchyNode[];
  destroy_after: number;
  sub_emitters: Array<{
    parent: string;
    child: string;
    type: number;
    properties: number;
    probability: number;
  }>;
}
interface Instance {
  id: number;
  zone: GraveZone;
  created: number;
  expires: number;
  simulated: number;
  group: THREE.Group;
  particles: Map<string, SourceParticles>;
}
interface Template {
  document: GraveActivationDocument;
  geometries: Map<string, THREE.BufferGeometry>;
  textures: Map<string, THREE.Texture>;
  parent: THREE.Group;
}

/** ShowBgHint instantiates on every call. Scene time owns the exact three-second
 * destroy deadline; changing On does not cancel an instance. Successful kit
 * replacement disposes the old owner's instances and assets synchronously. */
export class GraveActivationRuntime {
  private templates = new Map<GraveZone, Template>();
  private active: Instance[] = [];
  private warmupCarriers: SourceParticles[] = [];
  private clock = 0;
  private sequence = 0;
  private disposed = false;
  private destroyed: Array<{ id: number; zone: GraveZone; at: number; reason: string }> = [];
  private constructor(private scene: SourceGraveSceneInputs) {}

  static async create(
    documents: GraveActivationDocument[],
    model: GraveModelDocument,
    objects: Map<string, THREE.Group>,
    scene: SourceGraveSceneInputs,
    loadGeometry: (path: string) => Promise<THREE.BufferGeometry>,
    loadTexture: (path: string) => Promise<THREE.Texture>,
  ): Promise<GraveActivationRuntime> {
    const runtime = new GraveActivationRuntime(scene);
    try {
      if (documents.length !== 2) throw new Error('Incomplete activation prefabs');
      for (const document of documents) {
        const label = document.zone + 'Highlight' + model.side[0].toUpperCase() + model.side.slice(1);
        const parent = objects.get(model.source_sha256 + '/' + model.labels[label]?.gameobject);
        if (
          !parent ||
          runtime.templates.has(document.zone) ||
          document.destroy_after !== 3 ||
          document.schema_version !== 1 ||
          document.nodes.length !== 9 ||
          document.systems.length !== 9
        )
          throw new Error('Invalid activation source/mount contract');
        const ids = new Map(document.systems.map((s) => [s.id, s]));
        const nodes = new Map(document.nodes.map((n) => [n.id, n]));
        if (
          !nodes.has(document.root) ||
          nodes.get(document.root)!.parent !== null ||
          document.sub_emitters.length !== 2
        )
          throw new Error('Invalid activation prefab root');
        for (const s of document.systems) {
          const c = s.config;
          if (
            !c.playOnAwake ||
            c.looping ||
            c.prewarm ||
            c.moveWithTransform !== 0 ||
            c.scalingMode !== 0 ||
            c.simulationSpeed !== 1 ||
            c.ShapeModule.enabled ||
            (c.EmissionModule.enabled &&
              (c.InitialModule.startSpeed.minMaxState !== 0 || c.InitialModule.startSpeed.scalar !== 0)) ||
            Object.entries(c).some(
              ([name, value]) =>
                name.endsWith('Module') &&
                value?.enabled &&
                ![
                  'InitialModule',
                  'EmissionModule',
                  'SizeModule',
                  'ColorModule',
                  'RotationModule',
                  'CustomDataModule',
                  'SubModule',
                ].includes(name),
            )
          )
            throw new Error('Unsupported activation particle profile');
          if (
            s.renderer.m_Enabled &&
            (s.renderer.m_RenderMode !== 4 ||
              s.renderer.m_RenderAlignment !== 2 ||
              !s.geometry ||
              s.materials.length !== 1)
          )
            throw new Error('Unsupported activation mesh renderer');
        }
        if (new Set(document.sub_emitters.map((edge) => edge.child)).size !== 2)
          throw new Error('Duplicate activation Birth child');
        for (const edge of document.sub_emitters) {
          const p = ids.get(edge.parent),
            c = ids.get(edge.child),
            node = c && nodes.get(c.node);
          if (
            !p ||
            !c ||
            edge.type !== 0 ||
            edge.properties !== 14 ||
            edge.probability !== 1 ||
            !p.config.SubModule.enabled ||
            p.config.SizeModule.enabled ||
            p.config.ColorModule.enabled ||
            p.config.RotationModule.enabled ||
            p.config.EmissionModule.m_Bursts.length !== 1 ||
            p.config.EmissionModule.m_Bursts[0].countCurve.scalar !== 1 ||
            !node ||
            node.parent !== p.node ||
            Object.values(node.position).some((v) => v !== 0) ||
            Object.values(node.scale).some((v) => v !== 1) ||
            node.rotation.x !== 0 ||
            node.rotation.y !== 0 ||
            node.rotation.z !== 0 ||
            node.rotation.w !== 1 ||
            c.config.EmissionModule.m_Bursts.length !== 1 ||
            c.config.EmissionModule.m_Bursts[0].time !== 0 ||
            c.config.EmissionModule.m_Bursts[0].countCurve.scalar !== 1
          )
            throw new Error('Unsupported activation Birth sub-emitter');
        }
        const template: Template = { document, parent, geometries: new Map(), textures: new Map() };
        runtime.templates.set(document.zone, template);
        const geometries = [...new Set(document.systems.flatMap((s) => (s.geometry ? [s.geometry] : [])))];
        const entries = Object.values(document.materials).flatMap((m) => Object.values(m.textures));
        if (
          entries.some(
            (t) =>
              t.color_space !== 1 ||
              t.mip_count !== 1 ||
              t.settings.m_FilterMode !== 1 ||
              t.settings.m_WrapU !== 0 ||
              t.settings.m_WrapV !== 0,
          )
        )
          throw new Error('Unsupported activation texture sampling');
        const results = await Promise.allSettled([
          ensureGraveShadersForFormKeys(Object.values(document.materials).map((m) => m.form_key)),
          ...geometries.map(async (path) => template.geometries.set(path, await loadGeometry(path))),
          ...[...new Set(entries.map((t) => t.image.path))].map(async (path) => {
            const t = await loadTexture(path);
            template.textures.set(path, t);
            t.colorSpace = THREE.NoColorSpace;
            t.generateMipmaps = false;
            t.minFilter = t.magFilter = THREE.LinearFilter;
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.needsUpdate = true;
          }),
        ]);
        const failed = results.find((r) => r.status === 'rejected');
        if (failed?.status === 'rejected') throw failed.reason;
        // Reject missing scene bindings/unsupported source programs before a
        // replacement can commit and release the current kit.
        for (const s of document.systems.filter((s) => s.renderer.m_Enabled)) {
          const m = document.materials[s.materials[0]],
            maps = Object.fromEntries(
              Object.entries(m.textures).map(([n, t]) => [n, template.textures.get(t.image.path)!]),
            );
          const material = sourceGraveMaterial(m.rule, maps, {
            formKey: m.form_key,
            keywords: m.keywords,
            scene,
            particleStreams: s.renderer.m_VertexStreams,
          });
          material.dispose();
        }
      }
      return runtime;
    } catch (error) {
      runtime.dispose();
      throw error;
    }
  }

  trigger(zone: GraveZone): boolean {
    if (!['Grave', 'Exclude'].includes(zone)) throw new Error('Invalid activation zone');
    if (this.disposed) return false;
    const template = this.templates.get(zone)!;
    const doc = template.document;
    const hierarchy = createSourceHierarchy(doc);
    const instance: Instance = {
      id: ++this.sequence,
      zone,
      created: this.clock,
      expires: this.clock + doc.destroy_after,
      simulated: this.clock,
      group: hierarchy.group,
      particles: new Map(),
    };
    const children = new Set(doc.sub_emitters.map((e) => e.child));
    try {
      for (const source of [...doc.systems].sort(
        (a, b) => Number(!a.config.SubModule.enabled) - Number(!b.config.SubModule.enabled),
      )) {
        if (!source.renderer.m_Enabled && !source.config.EmissionModule.enabled) continue;
        const object = hierarchy.objects.get(doc.source_sha256 + '/' + source.node)!;
        const config = structuredClone(source);
        config.config.SubModule.enabled = false;
        let material: THREE.Material, geometry: THREE.BufferGeometry;
        if (source.renderer.m_Enabled) {
          const record = doc.materials[source.materials[0]],
            maps = Object.fromEntries(
              Object.entries(record.textures).map(([n, t]) => [n, template.textures.get(t.image.path)!]),
            );
          material = sourceGraveMaterial(record.rule, maps, {
            formKey: record.form_key,
            keywords: record.keywords,
            scene: this.scene,
            particleStreams: source.renderer.m_VertexStreams,
          });
          geometry = template.geometries.get(source.geometry!)!;
        } else {
          material = new THREE.MeshBasicMaterial({ visible: false });
          material.userData.sourceGraveActivationControl = true;
          geometry = new THREE.BufferGeometry();
        }
        let particle: SourceParticles;
        try {
          particle = new SourceParticles(
            object,
            instance.group,
            config,
            geometry,
            material,
            true,
            false,
            (birth) => {
              for (const edge of doc.sub_emitters.filter((e) => e.parent === source.id))
                instance.particles.get(edge.child)!.emitParentBirth(birth);
            },
          );
        } catch (error) {
          material.dispose();
          if (!source.renderer.m_Enabled) geometry.dispose();
          throw error;
        }
        if (!source.renderer.m_Enabled) geometry.dispose(); // Controls never allocate or read template geometry.
        if (particle.unsupportedModules.length) {
          particle.dispose();
          throw new Error('Unsupported activation modules');
        }
        instance.particles.set(source.id, particle);
      }
      template.parent.add(instance.group);
      if (this.disposed) {
        this.destroy(instance, 'dispose');
        return false;
      }
      for (const [id, p] of instance.particles) if (!children.has(id)) p.play();
      this.active.push(instance);
      return true;
    } catch (error) {
      this.destroy(instance, 'failed');
      throw error;
    }
  }

  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    this.scene = scene;
    for (const instance of this.active) for (const p of instance.particles.values())
      if ((p.sourceMaterial as THREE.ShaderMaterial).isShaderMaterial)
        updateSourceGraveScene(p.sourceMaterial as THREE.ShaderMaterial, scene);
  }
  update(
    delta: number,
    camera: THREE.Camera | undefined,
    scene: SourceGraveSceneInputs,
    advanceHint: (step: number) => void,
  ): void {
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid activation delta');
    if (this.disposed) return;
    this.scene = scene;
    const end = this.clock + delta;
    do {
      const next = Math.min(end, this.clock + 1 / 60, ...this.active.map((i) => i.expires));
      const step = Math.max(0, next - this.clock);
      advanceHint(step);
      if (this.disposed) return;
      for (const instance of this.active) {
        if (!camera) continue;
        instance.group.updateWorldMatrix(true, true);
        // The optional camera controls rendering, not the destroy clock. These
        // local, motionless mesh emitters can catch up on the next render tick.
        do {
          const simulationStep = Math.min(1 / 60, Math.max(0, next - instance.simulated));
          for (const p of instance.particles.values()) {
            if ((p.sourceMaterial as THREE.ShaderMaterial).isShaderMaterial)
              updateSourceGraveScene(p.sourceMaterial as THREE.ShaderMaterial, scene);
            p.update(simulationStep, camera);
          }
          instance.simulated = Math.min(next, instance.simulated + simulationStep);
        } while (instance.simulated < next);
      }
      this.clock = next;
      for (const instance of [...this.active])
        if (instance.expires <= this.clock) this.destroy(instance, 'deadline');
      if (this.clock >= end) break;
    } while (this.clock < end);
  }

  private destroy(instance: Instance, reason: string): void {
    for (const p of instance.particles.values()) {
      p.stop(true);
      p.dispose();
    }
    instance.group.removeFromParent();
    this.active = this.active.filter((i) => i !== instance);
    this.destroyed.push({ id: instance.id, zone: instance.zone, at: this.clock, reason });
    if (this.destroyed.length > 32) this.destroyed.shift();
  }
  get renderObjects(): THREE.Object3D[] {
    return this.active.flatMap((i) =>
      [...i.particles.values()].flatMap((p) => (p.renderObject ? [p.renderObject] : [])),
    );
  }
  inspect() {
    return {
      disposed: this.disposed,
      time: this.clock,
      active: this.active.map((i) => ({
        id: i.id,
        zone: i.zone,
        created: i.created,
        expires: i.expires,
        mount: i.group.parent?.userData.sourceObjectId,
        systems: [...i.particles.values()].map((p) => p.inspect()),
      })),
      destroyed: [...this.destroyed],
    };
  }
  /** Create compile-only InstancedMesh carriers for all Grave/Exclude activation
   * particle renderers and retain them until disposal so Three.js never evicts
   * their compiled DXBC programs after the 3-second activation deadline. */
  warmupObjects(): THREE.Object3D[] {
    if (this.disposed) return [];
    if (!this.warmupCarriers.length) {
      try {
        for (const template of this.templates.values()) {
          const doc = template.document;
          const warmupGroup = new THREE.Group();
          for (const source of doc.systems) {
            if (!source.renderer.m_Enabled) continue;
            const record = doc.materials[source.materials[0]];
            const maps = Object.fromEntries(
              Object.entries(record.textures).map(([n, t]) => [n, template.textures.get(t.image.path)!]),
            );
            const geometry = template.geometries.get(source.geometry!)!;
            const config = structuredClone(source);
            config.config.SubModule.enabled = false;
            const emitter = new THREE.Group();
            warmupGroup.add(emitter);
            const material = sourceGraveMaterial(record.rule, maps, {
              formKey: record.form_key,
              keywords: record.keywords,
              scene: this.scene,
              particleStreams: source.renderer.m_VertexStreams,
            });
            let particle: SourceParticles;
            try {
              particle = new SourceParticles(emitter, warmupGroup, config, geometry, material, true, false);
            } catch (error) {
              material.dispose();
              throw error;
            }
            this.warmupCarriers.push(particle);
            particle.prepareCompile(1);
          }
        }
      } catch (error) {
        for (const carrier of this.warmupCarriers.splice(0)) carrier.dispose();
        throw error;
      }
    }
    return this.warmupCarriers.flatMap((p) => (p.renderObject ? [p.renderObject] : []));
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const i of [...this.active]) this.destroy(i, 'dispose');
    for (const p of this.warmupCarriers) p.dispose();
    this.warmupCarriers = [];
    for (const t of this.templates.values()) {
      for (const g of t.geometries.values()) g.dispose();
      for (const texture of t.textures.values()) texture.dispose();
    }
    this.templates.clear();
  }
}
