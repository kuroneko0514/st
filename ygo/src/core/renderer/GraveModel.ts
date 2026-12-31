import { resourceFetch } from '../resources/ResourceLoader';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import * as THREE from 'three';
import { assetURL } from '../resources/ResourceConfig';
import { createSourceHierarchy } from './SourceHierarchy';
import type { SourceHierarchyNode } from './SourceHierarchy';
import { ensureGraveShadersForFormKeys, sourceGraveMaterial, updateSourceGraveScene } from './SourceGraveMaterial';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import type { SourceMaterialRule } from './SourceMaterial';
import { GraveIdleRuntime } from './GraveIdleRuntime';
import type { GraveIdleDocument } from './GraveIdleRuntime';
import { GraveEffectsRuntime } from './GraveEffectsRuntime';
import type { GraveEffectsDocument, GraveEffectAudio } from './GraveEffectsRuntime';
import { GraveHintRuntime } from './GraveHintRuntime';
import type { GraveHintDocument } from './GraveHintRuntime';
import { GraveActivationRuntime } from './GraveActivationRuntime';
import type { GraveActivationDocument } from './GraveActivationRuntime';
import { GRAVE_KITS } from './GraveKits';

export type GraveSide = 'near' | 'far';
export type GraveZone = 'Grave' | 'Exclude';
export interface GraveCounts {
  Grave: number;
  Exclude: number;
}
interface MaterialRecord {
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
export interface GraveModelDocument {
  schema_version: number;
  id: string;
  side: GraveSide;
  source_sha256: string;
  nodes: SourceHierarchyNode[];
  renderers: Array<{ object: string; node: string; geometry: string; materials: string[]; enabled: boolean }>;
  materials: Record<string, MaterialRecord>;
  labels: Record<string, { gameobject: string }>;
  colliders: Record<GraveZone, { parent_gameobject: string; source_center: number[]; source_size: number[] }>;
  deferred: Array<{ object: string; type: string; reason: string }>;
  complete_kit_supported: boolean;
}
export interface GraveGeometryDocument {
  coordinates: string;
  attributes: Record<string, number[][]>;
  index: number[];
  groups: Array<{ start: number; count: number; materialIndex: number }>;
  vertex_count: number;
}
export interface GraveModelIO {
  document(url: string): Promise<unknown>;
  texture(url: string): Promise<THREE.Texture>;
}
/** Shared ownership contract for the original sample and full prefab adapters. */
export interface GraveKitModel {
  document: Pick<GraveModelDocument, 'id' | 'side'>;
  group: THREE.Group;
  counts: GraveCounts;
  pickTargets: THREE.Mesh[];
  idle?: { readonly renderObjects: THREE.Object3D[] };
  effects?: { readonly renderObjects: THREE.Object3D[]; trigger(zone: GraveZone, isIn: boolean): boolean; cancel(zone?: GraveZone): void };
  hints?: { setOn(zone: GraveZone, on: boolean): void };
  activations?: { readonly renderObjects: THREE.Object3D[] };
  refreshSceneInputs?(scene: SourceGraveSceneInputs): void;
  warmupObjects?(): THREE.Object3D[];
  warmupLibraries?(): import('../cards/CardModelLibrary').CardModelLibrary[];
  setCounts(counts: GraveCounts): void;
  setInteraction(zone: GraveZone | null, pressing: boolean): void;
  showHint(zone: GraveZone): boolean;
  setPhase?(phase: number): void;
  update(scene: SourceGraveSceneInputs, delta: number, camera?: THREE.Camera, backgroundDelta?: number): void;
  dispose(): void;
}

const browserIO: GraveModelIO = {
  async document(url) {
    const response = await resourceFetch(url);
    if (!response.ok) throw new Error(`Missing Grave model resource: ${url} (${response.status})`);
    if (!url.endsWith('.gz')) return response.json();
    return new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).json();
  },
  texture: (url) => new ResourceTextureLoader().loadAsync(url),
};

/** Derived mesh vertices already use raw Unity coordinates. The board owns the
 * single reflection. This path must not apply the older OBJ reflection repair. */
export function graveGeometry(source: GraveGeometryDocument, usesUV = true, usesNormal = true): THREE.BufferGeometry {
  if (source.coordinates !== 'Unity local; no additional mirroring applied')
    throw new Error('Unknown Grave mesh coordinate basis');
  if (
    !Number.isSafeInteger(source.vertex_count) ||
    source.vertex_count <= 0 ||
    source.index.length % 3 ||
    source.index.some((i) => !Number.isSafeInteger(i) || i < 0 || i >= source.vertex_count)
  )
    throw new Error('Invalid Grave mesh index bounds');
  const geometry = new THREE.BufferGeometry();
  try {
    for (const [key, values] of Object.entries(source.attributes)) {
      if (!values.length) continue;
      const width = key === 'normal' ? 3 : values[0].length;
      if (
        values.length !== source.vertex_count ||
        width < 1 ||
        width > 4 ||
        values.some((v) => v.length < width || !v.every(Number.isFinite))
      )
        throw new Error(`Invalid Grave mesh attribute: ${key}`);
      const name = key === 'uv0' ? 'uv' : key;
      geometry.setAttribute(
        name,
        new THREE.Float32BufferAttribute(
          values.flatMap((v) => v.slice(0, width)),
          width,
        ),
      );
    }
    if (
      !geometry.getAttribute('position') ||
      (usesNormal && !geometry.getAttribute('normal')) ||
      (usesUV && !geometry.getAttribute('uv'))
    )
      throw new Error('Grave mesh is missing source position/normal/UV');
    if (geometry.getAttribute('tangent'))
      geometry.setAttribute('sourceTangent', geometry.getAttribute('tangent'));
    if (geometry.getAttribute('color')) geometry.setAttribute('sourceColor', geometry.getAttribute('color'));
    geometry.setIndex(source.index);
    for (const group of source.groups) {
      if (
        ![group.start, group.count, group.materialIndex].every((v) => Number.isSafeInteger(v) && v >= 0) ||
        group.start + group.count > source.index.length
      )
        throw new Error('Invalid Grave source submesh');
      geometry.addGroup(group.start, group.count, group.materialIndex);
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  } catch (error) {
    geometry.dispose();
    throw error;
  }
}

export function graveIdleLabel(zone: GraveZone, count: number): string | null {
  if (!Number.isSafeInteger(count) || count < 0) throw new Error('Grave count must be a nonnegative integer');
  return count === 0 ? null : `${zone}IdleS${count >= 20 ? 3 : count >= 10 ? 2 : 1}`;
}

export class GraveModel {
  idle?: GraveIdleRuntime;
  effects?: GraveEffectsRuntime;
  hints?: GraveHintRuntime;
  activations?: GraveActivationRuntime;
  readonly pickTargets: THREE.Mesh[] = [];
  readonly idleLabels: Record<GraveZone, string | null> = { Grave: null, Exclude: null };
  readonly counts: GraveCounts = { Grave: 0, Exclude: 0 };
  readonly deferredRenderers: string[];
  private disposed = false;

  constructor(
    readonly document: GraveModelDocument,
    readonly group: THREE.Group,
    readonly objects: Map<string, THREE.Group>,
    readonly materials: Map<string, THREE.ShaderMaterial>,
    private geometries: Set<THREE.BufferGeometry>,
    private textures: Set<THREE.Texture>,
  ) {
    this.deferredRenderers = document.renderers
      .filter((r) => isGraveHintRenderer(document, r.node))
      .map((r) => r.object);
    const materialNode = document.labels.Material01?.gameobject;
    const renderer = document.renderers.find((r) => r.node === materialNode);
    const main = renderer && materials.get(renderer.materials[0]);
    if (!main) throw new Error('Missing source Grave Material01 renderer');
    for (const zone of ['Grave', 'Exclude'] as const) {
      for (const suffix of ['CardExist', 'MouseOver', 'PressButton']) {
        const uniform = main.userData.sourcePropertyUniforms?.[`_${zone}${suffix}`];
        if (!uniform || !main.uniforms[uniform]) throw new Error(`Missing Grave control: ${zone}${suffix}`);
      }
      const spec = document.colliders[zone];
      if (
        !objects.has(`${document.source_sha256}/${spec?.parent_gameobject}`) ||
        spec?.source_center.length !== 3 ||
        spec?.source_size.length !== 3 ||
        ![...spec.source_center, ...spec.source_size].every(Number.isFinite) ||
        spec.source_size.some((v) => v <= 0)
      )
        throw new Error(`Missing source Grave collider parent: ${zone}`);
    }
    this.group.userData.graveModel = this;
    this.group.name = `${document.id}_${document.side}_model`;
    // These targets reproduce GraveBehaviour.Start, under the source parents.
    for (const zone of ['Grave', 'Exclude'] as const) {
      const spec = document.colliders[zone];
      const parent = objects.get(`${document.source_sha256}/${spec?.parent_gameobject}`);
      const geometry = new THREE.BoxGeometry(...(spec.source_size as [number, number, number]));
      const material = new THREE.MeshBasicMaterial({ visible: false });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.fromArray(spec.source_center);
      mesh.name = `SourcePick_${zone}`;
      mesh.userData.graveZone = zone;
      mesh.userData.graveSide = document.side;
      parent!.add(mesh);
      this.pickTargets.push(mesh);
    }
    this.setCounts({ Grave: 0, Exclude: 0 });
    this.setInteraction(null, false);
  }

  private setControl(property: string, value: number): void {
    const node = this.document.labels.Material01.gameobject;
    const renderer = this.document.renderers.find((r) => r.node === node)!;
    const material = this.materials.get(renderer.materials[0])!;
    const uniform = material.userData.sourcePropertyUniforms[property];
    if (!uniform || !material.uniforms[uniform])
      throw new Error(`Missing Grave material control: ${property}`);
    material.uniforms[uniform].value = value;
  }

  setCounts(counts: GraveCounts): void {
    const grave = graveIdleLabel('Grave', counts.Grave),
      exclude = graveIdleLabel('Exclude', counts.Exclude);
    if (this.disposed) return;
    Object.assign(this.counts, counts);
    this.idleLabels.Grave = grave;
    this.idleLabels.Exclude = exclude;
    for (const zone of ['Grave', 'Exclude'] as const)
      this.setControl(`_${zone}CardExist`, counts[zone] > 0 ? 1 : 0);
    this.idle?.setCounts(counts);
  }

  setInteraction(zone: GraveZone | null, pressing: boolean): void {
    if (this.disposed) return;
    for (const candidate of ['Grave', 'Exclude'] as const) {
      this.setControl(`_${candidate}MouseOver`, candidate === zone ? 1 : 0);
      this.setControl(`_${candidate}PressButton`, candidate === zone && pressing ? 1 : 0);
    }
  }

  showHint(zone: GraveZone): boolean {
    if (this.disposed || !this.hints || !this.activations?.trigger(zone)) return false;
    this.hints.setOn(zone, true);
    return true;
  }

  warmupObjects(): THREE.Object3D[] {
    return this.activations?.warmupObjects() ?? [];
  }

  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    for (const material of this.materials.values()) updateSourceGraveScene(material, scene);
    this.idle?.refreshSceneInputs(scene);
    this.effects?.refreshSceneInputs(scene);
    this.activations?.refreshSceneInputs(scene);
  }

  update(scene: SourceGraveSceneInputs, delta = 0, camera?: THREE.Camera, backgroundDelta = delta): void {
    if (!this.disposed)
      for (const material of this.materials.values()) updateSourceGraveScene(material, scene);
    if (!this.disposed && camera) this.idle?.update(backgroundDelta, camera, scene);
    if (!this.disposed && camera) this.effects?.update(delta, camera, scene, backgroundDelta);
    if (!this.disposed) {
      if (this.activations)
        this.activations.update(delta, camera, scene, (step) => this.hints?.update(step));
      else this.hints?.update(delta);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.idle?.dispose();
    this.effects?.dispose();
    this.activations?.dispose();
    this.hints?.dispose();
    this.group.removeFromParent();
    for (const mesh of this.pickTargets) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    for (const material of this.materials.values()) material.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const texture of this.textures) texture.dispose();
    this.pickTargets.length = 0;
  }
}

/** Action hint renderers belong to their serialized Animator labels. Their
 * On/Off/Appear state machines need a separate adapter, so the model-only stage
 * leaves those renderers uninstantiated instead of displaying an idle guess. */
function isGraveHintRenderer(doc: GraveModelDocument, node: string): boolean {
  const roots = Object.entries(doc.labels)
    .filter(([label]) => /^(Grave|Exclude)Highlight(Near|Far)$/.test(label))
    .map(([, target]) => target.gameobject);
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  for (let cursor: string | null = node; cursor; cursor = byId.get(cursor)?.parent ?? null)
    if (roots.includes(cursor)) return true;
  return false;
}

/** Explicit model-preview mode keeps partially supported kits out of the normal
 * appearance selector. IO injection also permits deterministic lifecycle checks. */
export async function loadGraveModel(
  id: string,
  side: GraveSide,
  scene: SourceGraveSceneInputs,
  options: {
    modelPreview?: boolean;
    idlePreview?: boolean;
    effectsPreview?: boolean;
    hintPreview?: boolean;
    activationPreview?: boolean;
    effectAudio?: GraveEffectAudio;
    baseURL?: string;
    kitBaseURL?: string;
    io?: GraveModelIO;
  } = {},
): Promise<GraveModel> {
  if (!GRAVE_KITS.some(kit => kit.id === id)) throw new Error(`Unknown Grave kit: ${id}`);
  if (!['near', 'far'].includes(side)) throw new Error(`Unsupported Grave side: ${side}`);
  if (!/^Grave_00[23]$/.test(id) || !['near', 'far'].includes(side))
    throw new Error(`Unsupported Grave sample: ${id}/${side}`);
  if (options.activationPreview && !options.hintPreview)
    throw new Error('Activation preview requires hint Animators');
  const io = options.io ?? browserIO,
    base = options.baseURL ?? assetURL('graves');
  const doc = (await io.document(`${base}/${id}_${side}.json`)) as GraveModelDocument;
  if (doc.schema_version !== 1 || doc.id !== id || doc.side !== side)
    throw new Error('Grave document identity mismatch');
  if (!doc.complete_kit_supported && !options.modelPreview)
    throw new Error('Grave kit effects are not yet accepted; explicit model preview required');
  const hierarchy = createSourceHierarchy(doc);
  const renderers = doc.renderers.filter((r) => options.hintPreview || !isGraveHintRenderer(doc, r.node));
  const materialKeys = new Set(renderers.flatMap((r) => r.materials));
  const materialRecords = Object.entries(doc.materials).filter(([key]) => materialKeys.has(key));
  const geometries = new Map<string, THREE.BufferGeometry>(),
    textures = new Map<string, THREE.Texture>();
  const materials = new Map<string, THREE.ShaderMaterial>();
  let model: GraveModel | undefined;
  try {
    const requests = [
      ensureGraveShadersForFormKeys(materialRecords.map(([, m]) => m.form_key)),
      ...[...new Set(renderers.map((r) => r.geometry))].map(async (path) => {
        geometries.set(path, graveGeometry((await io.document(`${base}/${path}`)) as GraveGeometryDocument));
      }),
      ...[
        ...new Set(materialRecords.flatMap(([, m]) => Object.values(m.textures).map((t) => t.image.path))),
      ].map(async (path) => {
        const texture = await io.texture(`${base}/${path}`);
        textures.set(path, texture);
        texture.colorSpace = THREE.NoColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.needsUpdate = true;
      }),
    ];
    // Wait for every request on failure so late arrivals remain owned and freed.
    const results = await Promise.allSettled(requests);
    const failed = results.find((r) => r.status === 'rejected');
    if (failed?.status === 'rejected') throw failed.reason;
    for (const [key, record] of materialRecords) {
      const maps: Record<string, THREE.Texture> = {};
      for (const [name, entry] of Object.entries(record.textures)) {
        if (
          entry.color_space !== 1 ||
          entry.mip_count !== 1 ||
          entry.settings.m_FilterMode !== 1 ||
          entry.settings.m_WrapU !== 0 ||
          entry.settings.m_WrapV !== 0
        )
          throw new Error(`Unsupported Grave source texture settings: ${key}/${name}`);
        maps[name] = textures.get(entry.image.path)!;
      }
      materials.set(
        key,
        sourceGraveMaterial(record.rule, maps, {
          formKey: record.form_key,
          keywords: record.keywords,
          scene,
        }),
      );
    }
    for (const renderer of renderers) {
      const node = hierarchy.objects.get(`${doc.source_sha256}/${renderer.node}`);
      const geometry = geometries.get(renderer.geometry)!;
      const mats = renderer.materials.map((key) => materials.get(key));
      if (!node || mats.some((m) => !m) || geometry.groups.some((g) => (g.materialIndex ?? 0) >= mats.length))
        throw new Error(`Invalid source Grave renderer references: ${renderer.object}`);
      for (const material of mats) {
        const bounds = material!.userData.sourceHintCellBounds as number[] | undefined;
        if (!bounds) continue;
        const uv = geometry.getAttribute('uv');
        for (let i = 0; i < uv.count; i++)
          if (
            [uv.getX(i), uv.getY(i)].some(
              (value) => Math.floor(value * 5) - 1 < bounds[0] || Math.floor(value * 5) + 1 > bounds[1],
            )
          )
            throw new Error('Grave hint UV exceeds the audited native noise lattice');
      }
      const mesh = new THREE.Mesh(geometry, mats as THREE.Material[]);
      mesh.name = `${node.name}__visual`;
      mesh.visible = renderer.enabled;
      mesh.userData.sourceRendererId = renderer.object;
      node.add(mesh);
    }
    model = new GraveModel(
      doc,
      hierarchy.group,
      hierarchy.objects,
      materials,
      new Set(geometries.values()),
      new Set(textures.values()),
    );
    if (options.hintPreview) {
      const hints = (await io.document(`${base}/${id}_${side}_hints.json`)) as GraveHintDocument;
      if (
        hints.schema_version !== 1 ||
        hints.source_sha256 !== doc.source_sha256 ||
        hints.id !== id ||
        hints.side !== side
      )
        throw new Error('Grave hint source identity mismatch');
      model.hints = new GraveHintRuntime(hints, model.group, model.objects);
      model.deferredRenderers.length = 0;
    }
    if (options.idlePreview) {
      const idle = (await io.document(`${base}/${id}_${side}_idle.json`)) as GraveIdleDocument;
      if (
        idle.schema_version !== 1 ||
        idle.source_sha256 !== doc.source_sha256 ||
        idle.id !== id ||
        idle.side !== side
      )
        throw new Error('Grave idle source identity mismatch');
      model.idle = await GraveIdleRuntime.create(
        idle,
        model.group,
        model.objects,
        scene,
        async (path) => graveGeometry((await io.document(`${base}/${path}`)) as GraveGeometryDocument),
        (path) => io.texture(`${base}/${path}`),
      );
      model.idle.setCounts(model.counts);
    }
    if (options.effectsPreview) {
      const effects = (await io.document(`${base}/${id}_${side}_effects.json`)) as GraveEffectsDocument;
      if (
        effects.schema_version !== 1 ||
        effects.source_sha256 !== doc.source_sha256 ||
        effects.id !== id ||
        effects.side !== side
      )
        throw new Error('Grave action source identity mismatch');
      model.effects = await GraveEffectsRuntime.create(
        effects,
        model.group,
        model.objects,
        scene,
        async (path) => graveGeometry((await io.document(`${base}/${path}`)) as GraveGeometryDocument),
        (path) => io.texture(`${base}/${path}`),
        options.effectAudio,
      );
    }
    if (options.activationPreview) {
      const documents = await Promise.all(
        ['Grave', 'Exclude'].map(async (zone) => {
          const doc = (await io.document(`${base}/Grave_activation_${zone}.json`)) as GraveActivationDocument;
          if (doc.id !== `Grave_activation_${zone}` || doc.zone !== zone)
            throw new Error('Activation prefab identity mismatch');
          return doc;
        }),
      );
      model.activations = await GraveActivationRuntime.create(
        documents,
        doc,
        model.objects,
        scene,
        async (path) => graveGeometry((await io.document(`${base}/${path}`)) as GraveGeometryDocument),
        (path) => io.texture(`${base}/${path}`),
      );
      model.hints!.externalActivationParticlesConnected = true;
    }
    return model;
  } catch (error) {
    if (model) model.dispose();
    else {
      for (const material of materials.values()) material.dispose();
      for (const geometry of geometries.values()) geometry.dispose();
      for (const texture of textures.values()) texture.dispose();
    }
    throw error;
  }
}
