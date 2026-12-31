import { canMutateTextureAnisotropy, canReuploadTexture } from '../resources/TextureBacking';
import { resourceFetch } from '../resources/ResourceLoader';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import * as THREE from 'three';
import { FrameWorkBudget } from '../resources/FrameWorkBudget';
import { createSourceHierarchy } from '../renderer/SourceHierarchy';
import type { SourceHierarchyNode } from '../renderer/SourceHierarchy';
import { graveGeometry } from '../renderer/GraveModel';
import type { GraveModelDocument, GraveGeometryDocument } from '../renderer/GraveModel';
import { bindMaterialProperties, sourceMaterial } from '../renderer/SourceMaterial';
import { ensureGraveShadersForFormKeys, getSourceAnisotropy, getSourceFastTextureSampling, sourceGraveMaterial, sourceGraveProgram, updateSourceGraveScene } from '../renderer/SourceGraveMaterial';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { bindSourceClip } from '../animation/DamageAnimationPlayer';
import type { DamageClip } from '../animation/DamageAnimationPlayer';
import { SourceParticles } from '../renderer/SourceParticles';
import type { SourceParticle } from '../renderer/SourceParticles';
import { sourceCardMotionContract } from './SourceCardMotion';
import { SourceDuelParticleTrails } from '../renderer/SourceDuelParticleTrails';
import { applySourceRenderQueue } from '../renderer/SourceRenderQueue';
import { SourceSpriteMask, sourceSpriteGeometry } from '../renderer/SourceSpriteMask';
import type { SourceSpriteMaskDescription } from '../renderer/SourceSpriteMask';

interface TimelineClip extends DamageClip {
  timeline: Record<string, number> | null;
  track_name?: string;
  muted?: boolean;
  track?: string;
  infinite_offset?: {
    position: { x: number; y: number; z: number };
    euler: { x: number; y: number; z: number };
    root: string;
  };
}
export interface SourceSprite {
  geometry?: GraveGeometryDocument;
  skin?: { object: string; bones: string[]; bindposes: Record<string, number>[]; source: unknown };
  mask_interaction?: number;
  sorting_layer_id?: number;
  sorting_layer?: number;
  sorting_order?: number;
  object: string;
  node: string;
  image: string;
  size: number[];
  center: number[];
  materials: string[];
  color: { r: number; g: number; b: number; a: number };
  enabled: boolean;
  flip: boolean[];
  name: string;
}
interface CardPrefab {
  source_sha256: string;
  root: string;
  nodes: SourceHierarchyNode[];
  duration: number;
  timeline?: boolean;
  /** Grave quantity and delayed Play/Stop calls are owned by its consumer. */
  manual_particles?: boolean;
  sprites?: SourceSprite[];
  sprite_masks?: SourceSpriteMaskDescription[];
  screen_effect?: {
    cameraPosition: { x: number; y: number; z: number };
    cameraAngle: { x: number; y: number; z: number };
    cameraViewType: number;
    camera2DSize: number;
  };
  track_labels?: Record<string, number>;
  spot_labels?: Array<{ label: string; start: number; duration: number; wrapmode: number }>;
  element_managers?: Record<string, Record<string, string>>;
  labels?: Array<{ node: string; tree: Record<string, any> }>;
  audio?: Array<{ name: string; start: number }>;
  renderers: Array<{
    object: string;
    node: string;
    geometry: string;
    materials: string[];
    enabled: boolean;
    cast: number;
    card_front: boolean;
  }>;
  animations: TimelineClip[];
  closeup?: { node: string; clip: DamageClip };
  activation: Array<{ target: string; intervals: number[][]; post: number }>;
  controls: Array<{ target: string; start: number; duration: number; asset: Record<string, unknown> }>;
  systems: Array<
    SourceParticle & {
      node: string;
      id: string;
      effective_vertex_streams?: number[];
      particle_material?: string | null;
      trail_material?: string | null;
    }
  >;
}
interface CardPackage {
  schema_version: number;
  source_sha256: string;
  prefabs: Record<string, CardPrefab>;
  materials: GraveModelDocument['materials'];
  unknown_front: string;
  front_material?: string;
  frames?: Record<string, string>;
  chain_digits?: SourceSprite[];
  link_digits?: SourceSprite[];
}
export interface CardModelIO {
  document(url: string): Promise<unknown>;
  readonly signal?: AbortSignal;
  texture(url: string, flipY?: boolean, options?: { allowKtx2?: boolean }): Promise<THREE.Texture>;
}
// Pending requests are never evicted. Only settled non-shared documents
// participate in the LRU, so a slow request cannot trigger duplicate fetches.
const recentDocuments = new Map<string, { value: unknown; bytes: number }>();
const documentLimit = 16;
let documentBytes = 0, documentBudget = 24 * 1024 * 1024;
export function setDocumentBudget(bytes: number) {
  documentBudget = Math.max(0, bytes);
  while (recentDocuments.size && (recentDocuments.size > documentLimit || documentBytes > documentBudget)) {
    const key = recentDocuments.keys().next().value!;
    documentBytes -= recentDocuments.get(key)!.bytes;
    recentDocuments.delete(key);
  }
}
export function inspectDocumentCache() { return { count: recentDocuments.size, bytes: documentBytes, budget: documentBudget }; }
export function createCardModelIO(signal?: AbortSignal, cache = true): CardModelIO {
  const sourceDocuments = new Map<string, Promise<unknown>>();
  return {
    signal,
    async document(url) {
      signal?.throwIfAborted();
      if (cache && recentDocuments.has(url)) {
        const value = recentDocuments.get(url)!;
        recentDocuments.delete(url);
        recentDocuments.set(url, value);
        return value.value;
      }
      const existing = sourceDocuments.get(url);
      if (existing) return existing;
      let bytes = 0;
      const pending = (async () => {
        const r = await resourceFetch(url, { signal });
        signal?.throwIfAborted();
        if (!r.ok) throw Error(`Missing card model asset: ${url}`);
        const response = url.endsWith('.gz') ? new Response(r.body!.pipeThrough(new DecompressionStream('gzip'), { signal })) : r;
        const text = await response.text();
        signal?.throwIfAborted();
        bytes = text.length * 3; // Approximate parsed strings, numbers and container overhead.
        return JSON.parse(text);
      })();
      sourceDocuments.set(url, pending);
      try {
        const value = await pending;
        // Shared geometry arrays can be discarded after conversion.
        signal?.throwIfAborted();
        if (cache && !recentDocuments.has(url) && !url.includes('/shared/') && bytes <= documentBudget) {
          recentDocuments.set(url, { value, bytes });
          documentBytes += bytes;
          setDocumentBudget(documentBudget);
        }
        return value;
      } finally {
        sourceDocuments.delete(url);
      }
    },
    texture: (url, flipY = true, options) => {
      const loader = new ResourceTextureLoader().setSignal(signal).setDecodeFlipY(flipY);
      if (options?.allowKtx2 === false) loader.setAllowKtx2(false);
      return loader.loadAsync(url);
    },
  };
}
const browserIO = createCardModelIO();
function sourceTexture(texture: THREE.Texture, flipY = false, fixedSprite = false) {
  if (fixedSprite) {
    texture.userData.fixedSpriteSampling = true;
    if (!canReuploadTexture(texture)) return texture;
    texture.colorSpace = THREE.NoColorSpace;
    texture.flipY = flipY;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 1;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
  }
  if (!canMutateTextureAnisotropy(texture)) return texture;
  const fastMip = getSourceFastTextureSampling();
  const isCompressed = Boolean((texture as THREE.CompressedTexture).isCompressedTexture);
  const canMip = fastMip && (!isCompressed || texture.mipmaps.length > 1);
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = flipY;
  texture.generateMipmaps = canMip && !isCompressed;
  texture.minFilter = canMip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = canMip ? getSourceAnisotropy() : 1;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
const _cardSceneStaticVectors = (() => {
  const [r, g, b] = sourceCardMotionContract.ambient_flat;
  return {
    _TextureSampleAdd: new THREE.Vector4(0, 0, 0, 0),
    unity_WorldTransformParams: new THREE.Vector4(0, 0, 0, 1),
    unity_SHAr: new THREE.Vector4(0, 0, 0, r),
    unity_SHAg: new THREE.Vector4(0, 0, 0, g),
    unity_SHAb: new THREE.Vector4(0, 0, 0, b),
    unity_SHBr: new THREE.Vector4(),
    unity_SHBg: new THREE.Vector4(),
    unity_SHBb: new THREE.Vector4(),
    unity_SHC: new THREE.Vector4(),
  };
})();
const _cardSceneCache = new WeakMap<
  SourceGraveSceneInputs,
  {
    vectors: SourceGraveSceneInputs['vectors'];
    matrices: SourceGraveSceneInputs['matrices'];
    textures: SourceGraveSceneInputs['textures'];
    vectorArrays: SourceGraveSceneInputs['vectorArrays'];
    result: SourceGraveSceneInputs;
  }
>();
export function cardSceneInputs(scene: SourceGraveSceneInputs): SourceGraveSceneInputs {
  const hit = _cardSceneCache.get(scene);
  if (
    hit &&
    hit.vectors === scene.vectors &&
    hit.matrices === scene.matrices &&
    hit.textures === scene.textures &&
    hit.vectorArrays === scene.vectorArrays
  ) {
    return hit.result;
  }
  const result: SourceGraveSceneInputs = {
    ...scene,
    vectors: {
      ...scene.vectors,
      ..._cardSceneStaticVectors,
    },
  };
  _cardSceneCache.set(scene, {
    vectors: scene.vectors,
    matrices: scene.matrices,
    textures: scene.textures,
    vectorArrays: scene.vectorArrays,
    result,
  });
  return result;
}

const cardTextureUses = new WeakMap<THREE.Texture, number>();
const cardTextureBindings = new WeakMap<THREE.ShaderMaterial, Map<string, THREE.Texture>>();

export function trackCardTexture(texture: THREE.Texture) {
  if (!cardTextureUses.has(texture)) cardTextureUses.set(texture, 0);
}
export function cardTextureInUse(texture: THREE.Texture) {
  return (cardTextureUses.get(texture) ?? 0) > 0;
}
function releaseCardTexture(texture: THREE.Texture) {
  cardTextureUses.set(texture, cardTextureUses.get(texture)! - 1);
}
/** Card views in overlay scenes share dynamic textures with the field runtime.
 * A material holds its sampler until it is replaced or disposed. */
export function bindCardTexture(material: THREE.ShaderMaterial, sampler: string, texture: THREE.Texture) {
  material.uniforms[sampler].value = texture;
  let bindings = cardTextureBindings.get(material);
  const previous = bindings?.get(sampler);
  if (previous === texture) return;
  if (previous) {
    releaseCardTexture(previous);
    bindings!.delete(sampler);
  }
  const uses = cardTextureUses.get(texture);
  if (uses === undefined) return;
  if (!bindings) {
    const owned = new Map<string, THREE.Texture>();
    material.addEventListener('dispose', function release() {
      for (const texture of owned.values()) releaseCardTexture(texture);
      owned.clear();
      cardTextureBindings.delete(material);
      material.removeEventListener('dispose', release);
    });
    cardTextureBindings.set(material, owned);
    bindings = owned;
  }
  bindings.set(sampler, texture);
  cardTextureUses.set(texture, uses + 1);
}

/** Shared asset ownership; individual views own only materials and particle meshes. */
export class CardModelLibrary {
  document!: CardPackage;
  readonly geometries = new Map<string, THREE.BufferGeometry>();
  readonly textures = new Map<string, THREE.Texture>();
  private defaults = new Map<string, THREE.Texture>();
  private disposed = false;
  private loading?: Promise<void>;
  constructor(
    readonly base: string,
    readonly io: CardModelIO = browserIO,
    readonly expectedPrefabs = 13,
    readonly manifest = 'models.json',
  ) {}
  load(): Promise<void> {
    if (this.disposed) return Promise.reject(Error('Card model library disposed'));
    return this.loading ??= this.loadPackage().catch(error => {
      this.releaseAssets();
      this.loading = undefined;
      throw error;
    });
  }
  protected uprightTextures(): Iterable<string> { return []; }
  protected selectDocument(document: CardPackage) { return document; }
  private async loadPackage(): Promise<void> {
    const manifest = (await this.io.document(this.base + '/' + this.manifest)) as CardPackage;
    if (this.disposed) throw Error('Card library disposed during package load');
    this.document = this.selectDocument(manifest);
    if (
      this.document.schema_version !== 1 ||
      (this.expectedPrefabs > 0 && Object.keys(this.document.prefabs).length !== this.expectedPrefabs)
    )
      throw Error('Unsupported source card package');
    const geometryPaths = new Set(
      Object.values(this.document.prefabs).flatMap(p => [
        ...p.renderers.map(r => r.geometry),
        ...p.systems.flatMap(s => (s.mesh ? [s.mesh] : [])),
      ]),
    );
    const paths = new Set([
      this.document.unknown_front,
      ...Object.values(this.document.materials).flatMap(m => Object.values(m.textures).map(t => t.image.path)),
      ...Object.values(this.document.prefabs).flatMap(p => (p.sprites ?? []).map(s => s.image)),
      ...(this.document.chain_digits ?? []).map(s => s.image),
      ...(this.document.link_digits ?? []).map(s => s.image),
    ]);
    // Protector and Pendulum PNGs are upright; Unity UV v=0 is the bottom.
    // Dynamic fronts have their own pre-inverted canvas and keep flipY=false.
    const protectorPaths = new Set(Object.values(this.document.prefabs).flatMap(p =>
      p.renderers.filter(r => p.nodes.some(n => r.node.endsWith('/' + n.id) && /_back(?:\s|$)/.test(n.name)))
        .flatMap(r => r.materials.map(k => this.document.materials[k].textures._MainTex?.image.path).filter(Boolean)),
    ));
    for (const material of Object.values(this.document.materials)) {
      // The asymmetric fusion corner mask is an upright PNG; v=0 must read
      // its white bottom edge, not the dark top border at the card's center.
      const mask = material.textures._RoundedRectangleCard;
      if (mask) protectorPaths.add(mask.image.path);
      if (material.rule.material_name === 'FieldCardPendulum')
        for (const texture of Object.values(material.textures)) protectorPaths.add(texture.image.path);
    }
    // Toss mesh UVs use Unity's bottom-origin atlas coordinates. Their extracted
    // PNGs are upright (unlike the particle UV adapter), just like card backs.
    if (this.manifest.startsWith('toss'))
      for (const prefab of Object.values(this.document.prefabs))
        for (const r of prefab.renderers)
          for (const k of r.materials)
            for (const t of Object.values(this.document.materials[k].textures)) protectorPaths.add(t.image.path);
    for (const path of this.uprightTextures()) protectorPaths.add(path);
    if (this.base.endsWith('/card-finish'))
      for (const path of paths) if (path !== this.document.unknown_front) protectorPaths.add(path);
    // Chain / ChainSpot UI sprites carry crisp non-4-aligned text and digits.
    // Keep them on original PNG with fixed linear sampling so KTX2 alignment or
    // mid-duel anisotropy switches can never invalidate their GPU textures.
    const protectedSpritePaths = new Set<string>();
    if (this.manifest.startsWith('cinematics') || this.manifest.startsWith('chain-spots')) {
      for (const [prefabName, prefab] of Object.entries(this.document.prefabs)) {
        if (!prefabName.startsWith('DuelChain') && prefabName !== 'ChainSpot') continue;
        for (const sprite of prefab.sprites ?? []) {
          if (sprite.image && sprite.image !== this.document.unknown_front) protectedSpritePaths.add(sprite.image);
        }
      }
      for (const digit of this.document.chain_digits ?? []) {
        if (digit.image && digit.image !== this.document.unknown_front) protectedSpritePaths.add(digit.image);
      }
    }
    // PhaseButton_c001's exclusive atlas is immediately cloned with flipY = true by
    // SourcePhaseButton; skip downloading/transcoding an upside-down 'rd' KTX2 for
    // textures used solely by PhaseButton_c001 while keeping library.textures flipY=false.
    const noKtx2Paths = new Set<string>(protectedSpritePaths);
    if (this.manifest.startsWith('models') && this.document.prefabs.PhaseButton_c001) {
      const otherPrefabPaths = new Set<string>();
      const collectPrefabTextures = (prefab: (typeof this.document.prefabs)[string], into: Set<string>) => {
        for (const r of prefab.renderers ?? [])
          for (const k of r.materials ?? [])
            for (const t of Object.values(this.document.materials[k]?.textures ?? {})) into.add(t.image.path);
        for (const s of prefab.systems ?? [])
          for (const k of s.materials ?? [])
            for (const t of Object.values(this.document.materials[k]?.textures ?? {})) into.add(t.image.path);
        for (const sp of prefab.sprites ?? []) if (sp.image) into.add(sp.image);
      };
      for (const [name, prefab] of Object.entries(this.document.prefabs)) {
        if (name !== 'PhaseButton_c001') collectPrefabTextures(prefab, otherPrefabPaths);
      }
      const phasePaths = new Set<string>();
      collectPrefabTextures(this.document.prefabs.PhaseButton_c001, phasePaths);
      for (const p of phasePaths) if (!otherPrefabPaths.has(p)) noKtx2Paths.add(p);
    }
    const budget = new FrameWorkBudget();
    await ensureGraveShadersForFormKeys(Object.values(this.document.materials).map(m => m.form_key));
    if (this.disposed) throw Error('Card library disposed during shader load');
    const results = await Promise.allSettled([
      ...[...geometryPaths].map(async path => {
        let g: THREE.BufferGeometry;
        try {
          const document = (await this.io.document(this.base + '/' + path)) as GraveGeometryDocument;
          const pause = budget.checkpoint(); if (pause) await pause;
          this.io.signal?.throwIfAborted();
          if (this.disposed) return;
          if ((this.base.endsWith('/mates') || this.manifest.startsWith('Grave_')) && (!document.attributes.normal || !document.attributes.uv0)) {
            const keys = Object.values(this.document.prefabs).flatMap(p => [
              ...p.renderers.filter(r => r.geometry === path).flatMap(r => r.materials),
              ...p.systems.filter(s => s.mesh === path).flatMap(s => s.materials),
            ]);
            const usesNormal = keys.some(key => {
              const form = sourceGraveProgram(this.document.materials[key].form_key)!;
              const program = form.programs[form.passes[0].stages.progVertex.program_index];
              return Object.entries(program.signatures.inputs).some(([register, signature]) =>
                signature.semantic === 'NORMAL' && new RegExp('\\bv' + register + '\\b').test(program.body));
            });
            // Unity's packed default stream supplies NORMAL at offset 8,
            // uint 0x00ff0000 as UNorm8x4 => (0,0,1,0). Source evidence:
            // AddDefaultStreamsToChannelInfo 180494518; CreateDefaultVertexBuffer 1806c081e.
            const attributes = { ...document.attributes };
            if (!attributes.normal && usesNormal) attributes.normal = Array.from({length: document.vertex_count}, () => [0,0,1]);
            g = graveGeometry({...document, attributes}, Boolean(attributes.uv0), usesNormal);
          } else if (
            /^(cinematics|interactions)/.test(this.manifest) &&
            document.attributes.tangent?.some(v => !v.every(Number.isFinite))
          ) {
            const keys = Object.values(this.document.prefabs).flatMap(p => [
              ...p.renderers.filter(r => r.geometry === path).flatMap(r => r.materials),
              ...p.systems.filter(s => s.mesh === path).flatMap(s => s.materials),
            ]);
            const used = keys.some(k => {
              const form = sourceGraveProgram(this.document.materials[k].form_key);
              if (!form) return true;
              const program = form.programs[form.passes[0].stages.progVertex.program_index];
              return Object.entries(program.signatures.inputs).some(
                ([register, s]) => s.semantic === 'TANGENT' && new RegExp('\\bv' + register + '\\b').test(program.body),
              );
            });
            if (used) throw Error('Nonfinite source tangent is actually consumed by native shader');
            const attributes = { ...document.attributes };
            delete attributes.tangent;
            g = graveGeometry({ ...document, attributes });
            g.userData.sourceUnusedTangentOmitted = true;
          } else {
            // Raigeki's original IMP_Doom rim mesh has position/normal only;
            // its fxs_SimpleRimLight_001_k vertex program consumes no UV input.
            const rimWithoutUV = this.manifest === 'card-effects.json.gz' &&
              path === 'shared/84/84d1cb7129a03877c1b230bcf70683c6c179d43d9cc55eb2c91d5aef9cca721e.json.gz';
            const unlitParticleWithoutNormal = this.manifest === 'cinematics-28.json.gz' &&
              ['shared/5b/5b3c278bdb8b4af05718abd601643cb5353ed49231f76e5e5507d99a44c524ac.json.gz',
                'shared/3d/3d2932545920e05d21c49a047ab43656bb1e9b34889c63538792c685d694f9e7.json.gz',
                'shared/ad/ad4ba39640b1736e580e5ab8d1c3d35f9062a1decd3b5b117176af7f6bc7b467.json.gz'].includes(path) &&
              !document.attributes.normal;
            const exodiaDeadNormal = this.manifest === 'cinematics-28.json.gz' &&
              path === 'shared/35/35cadf35e3233f152abe6dfc2401949c4f1978e886b2d9b50f059ab51d7b7ec4.json.gz' && !document.attributes.normal;
            if (exodiaDeadNormal) {
              const key = 'cb50f5ba32235ed6e426afa337360154950516b20a9b176378afd6466e1867a5/CAB-aff0414c2f6d867b02ed4ef875892014/-4112950233342501472';
              const material = this.document.materials[key], formKey = 'cinematics-28-9f53837eb32b0a2886c5b86eafff9b4cee800deca6e8f9e699498f5a4ba97a32';
              const consumers = Object.values(this.document.prefabs).flatMap(p => p.renderers.filter(r => r.geometry === path));
              const form = sourceGraveProgram(formKey)!;
              const vertex = form.programs[form.passes[0].stages.progVertex.program_index];
              const fragment = form.programs[form.passes[0].stages.progFragment.program_index];
              const firstNormal = vertex.body.indexOf('v1.');
              // Exact original stage dataflow proof: visible position/INTERP0 are
              // assigned before NORMAL, whose sole output INTERP2 is never read.
              if (material?.form_key !== formKey || consumers.length !== 1 || consumers[0].materials.some(k => k !== key) ||
                firstNormal < 0 || vertex.body.indexOf('o0.') > firstNormal || /\bo[012]\./.test(vertex.body.slice(firstNormal)) ||
                fragment.inputs.some(i => fragment.signatures.inputs[i].semantic !== 'INTERP' || fragment.signatures.inputs[i].index !== 0))
                throw Error('Exodia source normal affects a live stage output');
              g = graveGeometry(document, true, false);
              g.userData.sourceUnusedNormalOmitted = { path, materials: [key], reason: 'NORMAL only feeds INTERP2; fragment consumes INTERP0 only' };
            } else if (unlitParticleWithoutNormal) {
              const meshConsumers = Object.values(this.document.prefabs).flatMap(p => p.renderers.filter(r => r.geometry === path));
              const materials = Object.values(this.document.prefabs).flatMap(p => p.systems.filter(s => s.mesh === path).flatMap(s => s.materials));
              if (meshConsumers.length || !materials.length || materials.some(key => {
                const form = sourceGraveProgram(this.document.materials[key].form_key);
                if (!form) return true;
                const program = form.programs[form.passes[0].stages.progVertex.program_index];
                return Object.entries(program.signatures.inputs).some(([register, signature]) =>
                  signature.semantic === 'NORMAL' && new RegExp('\\bv' + register + '\\b').test(program.body));
              })) throw Error('Source missing particle normal is consumed by native shader');
              g = graveGeometry(document, true, false);
              g.userData.sourceUnusedNormalOmitted = { path, materials: [...new Set(materials)] };
            } else g = graveGeometry(document, !rimWithoutUV);
          }
        } catch (error) {
          throw Error('Invalid source mesh ' + path + ': ' + String(error), { cause: error });
        }
        if (this.disposed || this.io.signal?.aborted) g.dispose();
        else this.geometries.set(path, g);
      }),
      ...[...paths].map(async path => {
        const upright = this.base.endsWith('/protectors') || protectorPaths.has(path);
        const fixedSprite = protectedSpritePaths.has(path);
        const disableKtx2 = fixedSprite || noKtx2Paths.has(path);
        const t = sourceTexture(
          await this.io.texture(this.base + '/' + path, upright, disableKtx2 ? { allowKtx2: false } : undefined),
          upright,
          fixedSprite,
        );
        if (this.disposed || this.io.signal?.aborted) t.dispose();
        else this.textures.set(path, t);
      }),
    ]);
    const error = results.find(r => r.status === 'rejected');
    if (error?.status === 'rejected') throw error.reason;
    this.io.signal?.throwIfAborted();
    if (this.disposed) throw Error('Card asset load completed after disposal');
  }
  private defaultTexture(name: string): THREE.Texture {
    if (!['white', 'black', 'gray', 'bump'].includes(name))
      throw Error(`Unadapted source card default texture: ${name}`);
    if (!this.defaults.has(name)) {
      const value =
        name === 'black'
          ? [0, 0, 0, 255]
          : name === 'gray'
            ? [128, 128, 128, 255]
            : name === 'bump'
              ? [128, 128, 255, 255]
              : [255, 255, 255, 255];
      this.defaults.set(name, sourceTexture(new THREE.DataTexture(new Uint8Array(value), 1, 1)));
    }
    return this.defaults.get(name)!;
  }
  material(
    key: string,
    scene: SourceGraveSceneInputs,
    front = false,
    normalBack = false,
    streams?: number[],
    textureOverrides: Record<string, THREE.Texture> = {},
    trail = false,
  ): THREE.Material {
    if (this.disposed) throw Error('Card model library disposed');
    const record = this.document.materials[key],
      rule = structuredClone(record.rule);
    if (this.manifest.startsWith('cinematics') || this.manifest.startsWith('chain-spots') || this.manifest === 'blue-eyes-final.json.gz')
      rule.floats.unity_GUIZTestMode = 4; // World/camera-space sprites use the scene's LessEqual depth test.
    if (normalBack) {
      rule.floats._ZWrite = 1;
      rule.render_state.zWrite = 1;
      rule.render_queue = 3000;
    }
    const maps = Object.fromEntries(
      Object.entries(record.textures).map(([name, t]) => [name, this.textures.get(t.image.path)!]),
    );
    Object.assign(maps, textureOverrides);
    if (front) maps._MainTex = this.textures.get(this.document.unknown_front)!;
    if (front) rule.render_queue = 3000; // GameCard.SetFace, including non-Normal rarity.
    if (record.form_key === 'existing-simple-lit')
      return sourceMaterial(rule, maps._BaseMap ?? maps._MainTex ?? null, maps);
    const form = sourceGraveProgram(record.form_key);
    if (!form) throw Error('Missing source card shader form');
    for (const stage of Object.values(form.passes[0].stages))
      for (const texture of stage.textures) {
        if (texture.name in maps || texture.name in scene.textures) continue;
        maps[texture.name] = this.defaultTexture(form.default_textures?.[texture.name] ?? '');
      }
    const nativeScene = cardSceneInputs(scene);
    if (this.base.endsWith('/duel-presentation')) nativeScene.vectors._TextureSampleAdd = new THREE.Vector4(0, 0, 0, 0); // Packaged sprite images are RGBA, including formerly Alpha8 pages.
    try {
      return sourceGraveMaterial(rule, maps, {
        formKey: record.form_key,
        keywords: record.keywords,
        // Fusion's signed UV mask uses the original MirrorOnce texture sampler.
        mirrorOnceSamplers: Object.entries(record.textures)
          .filter(([name, texture]) => name === '_RoundedRectangleCard' && texture.settings.m_WrapU === 3 && texture.settings.m_WrapV === 3)
          .map(([name]) => name),
        scene: nativeScene,
        particleStreams: streams,
        trail,
        cardFrontMipmap: front,
        presentation: this.base.endsWith('/mates') || this.manifest.startsWith('Grave_') || this.base.endsWith('/protectors') || this.base.endsWith('/duel-presentation') || ['xyz.json.gz', 'xyz-in.json.gz', 'card-token.json.gz', 'break-release.json.gz', 'card-material.json.gz', 'blue-eyes-final.json.gz', 'attack.json.gz', 'position.json.gz', 'phase-banner.json.gz', 'card-effects.json.gz', 'card-status.json.gz', 'cinematics-28.json.gz'].includes(this.manifest),
      });
    } catch (error) {
      throw Error(rule.material_name + ': ' + String(error), { cause: error });
    }
  }
  createMesh(geometry: THREE.BufferGeometry, materials: THREE.Material[], _skinned = false): THREE.Mesh {
    return new THREE.Mesh(geometry, materials);
  }
  create(name: string, scene: SourceGraveSceneInputs): CardModelView {
    if (this.disposed) throw Error('Card model library disposed');
    return new CardModelView(this, this.document.prefabs[name], name, scene);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseAssets();
  }
  private releaseAssets() {
    for (const g of this.geometries.values()) g.dispose();
    for (const t of new Set(this.textures.values())) t.dispose();
    for (const t of this.defaults.values()) t.dispose();
    this.geometries.clear();
    this.textures.clear();
    this.defaults.clear();
  }
}

export class CardModelView {
  readonly deferred: Array<{ path: string; modules: string[] }> = [];
  readonly group: THREE.Group;
  readonly root: THREE.Group;
  readonly objects: Map<string, THREE.Group>;
  readonly meshes: THREE.Mesh[] = [];
  readonly front: THREE.ShaderMaterial[] = [];
  readonly particles: SourceParticles[] = [];
  readonly materials: THREE.Material[] = [];
  readonly trails: SourceDuelParticleTrails[] = [];
  private clips: Array<{
    source: TimelineClip;
    bound: ReturnType<typeof bindSourceClip>;
    offset?: {
      node: THREE.Object3D;
      position: THREE.Vector3;
      rotation: THREE.Quaternion;
      positionAnimated: boolean;
      rotationAnimated: boolean;
    };
  }> = [];
  private fired = new Set<string>();
  private elapsed = 0;
  private disposed = false;
  private hiddenNodes = new Set<THREE.Object3D>();
  private disabled = false;
  get monochromeBase() {
    return this.disabled ? 1 : 0;
  }
  /** GameCard.SetDisabled: only face-up cards on the field retain gray. */
  setDisabled(card: { disabled?: boolean; location: number; position?: number }) {
    this.disabled = !!card.disabled && !!(card.location & 12) && !!((card.position ?? 1) & 5);
    for (const material of this.front) {
      const uniform = material.userData.sourcePropertyUniforms?._Monochrome;
      if (uniform) material.uniforms[uniform].value = this.monochromeBase;
    }
  }
  private spriteMeshes = new Map<string, THREE.Mesh>();
  readonly spriteMask?: SourceSpriteMask;
  constructor(
    readonly library: CardModelLibrary,
    readonly prefab: CardPrefab,
    readonly name: string,
    scene: SourceGraveSceneInputs,
  ) {
    if (!prefab) throw Error('Unknown card prefab: ' + name);
    const hierarchy = createSourceHierarchy(prefab);
    this.group = hierarchy.group;
    this.objects = hierarchy.objects;
    this.root = this.objects.get(prefab.root)!;
    this.root.visible = true;
    try {
      for (const r of prefab.renderers) {
        const node = this.objects.get(r.node)!,
          materials = r.materials.map(key =>
            library.material(key, scene, r.card_front, name === 'DuelCardModel' && node.name === 'CardModel_back'),
          );
        this.materials.push(...materials);
        if (r.card_front) this.front.push(...(materials as THREE.ShaderMaterial[]));
        const skinned = (prefab as CardPrefab & { skins?: Array<{ node: string }> }).skins?.some(skin => skin.node === r.node);
        const mesh = library.createMesh(library.geometries.get(r.geometry)!, materials, skinned);
        mesh.name = node.name + '__card';
        applySourceRenderQueue(mesh);
        mesh.visible = r.enabled;
        mesh.castShadow = r.cast === 1;
        mesh.userData.sourceCardCast = r.cast === 1;
        mesh.userData.sourceRendererId = r.object;
        node.add(mesh);
        node.userData.visualObject = mesh;
        node.userData.renderingAllowed = true;
        bindMaterialProperties(node, materials);
        this.meshes.push(mesh);
      }
      for (const s of prefab.sprites ?? []) {
        const node = this.objects.get(s.node)!,
          geometry = s.geometry ? sourceSpriteGeometry(s.geometry) : new THREE.PlaneGeometry(s.size[0], s.size[1]);
        const material = library.material(
          s.materials[0],
          scene,
          false,
          false,
          undefined,
          { _MainTex: library.textures.get(s.image)! },
          true,
        ) as THREE.ShaderMaterial;
        this.materials.push(material);
        const color = new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 4), 4);
        geometry.setAttribute('sourceColor', color);
        const uv = geometry.getAttribute('uv');
        if (!s.geometry) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
        const rgba = ['r', 'g', 'b', 'a'].map(k => s.color[k as keyof typeof s.color]);
        const apply = () => {
          const target = geometry.getAttribute('sourceColor');
          for (let i = 0; i < target.count; i++) target.setXYZW(i, ...(rgba as [number, number, number, number]));
          target.needsUpdate = true;
        };
        apply();
        const mesh = new THREE.Mesh(geometry, material);
        if (!s.geometry) mesh.position.set(s.center[0], s.center[1], 0);
        mesh.scale.set(s.flip[0] ? -1 : 1, s.flip[1] ? -1 : 1, 1);
        mesh.visible = s.enabled;
        applySourceRenderQueue(mesh);
        mesh.name = node.name + '__sprite';
        if (s.sorting_layer !== undefined) node.renderOrder = s.sorting_layer;
        mesh.renderOrder += s.sorting_order ?? 0;
        mesh.userData.sourceSprite = true;
        mesh.userData.sourceSortingOrder = s.sorting_order ?? 0;
        node.add(mesh);
        node.userData.visualObject = mesh;
        bindMaterialProperties(node, [material]);
        const setters = new Map<number, (v: number) => void>(),
          defaults = new Map<number, () => void>();
        // SpriteRenderer.m_SortingOrder; preserve the material's serialized queue.
        const spriteQueue = mesh.renderOrder - (s.sorting_order ?? 0);
        setters.set(3762991556, value => { mesh.renderOrder = spriteQueue + value; mesh.userData.sourceSortingOrder = value; });
        defaults.set(3762991556, () => { mesh.renderOrder = spriteQueue + (s.sorting_order ?? 0); mesh.userData.sourceSortingOrder = s.sorting_order ?? 0; });
        // Serialized SpriteRenderer.m_Color CRC32 values, verified in the consumer bindings.
        for (const [i, hash] of [2526845255, 4215373228, 2334886179, 304273561].entries()) {
          setters.set(hash, v => {
            rgba[i] = v;
            apply();
          });
          defaults.set(hash, () => {
            rgba[i] = s.color[(['r', 'g', 'b', 'a'] as const)[i]];
            apply();
          });
        }
        for (const [hash, reset] of node.userData.sourceMaterialDefaults ?? []) defaults.set(hash, reset);
        node.userData.sourceSpriteSetters = setters;
        node.userData.sourceSpriteDefaults = defaults;
        this.meshes.push(mesh);
        this.spriteMeshes.set(s.node, mesh);
      }
      for (const source of prefab.systems) {
        const node = this.objects.get(source.node)!,
          material =
            source.particle_material === null
              ? new THREE.MeshBasicMaterial({ visible: false })
              : library.material(
                  source.particle_material ?? source.materials[0],
                  scene,
                  false,
                  false,
                  source.effective_vertex_streams ?? source.renderer.m_VertexStreams,
                );
        if (source.particle_material === null) { material.userData.sourceDuelPresentation = true; material.userData.sourceMateSystem = library.base.endsWith('/mates'); }
        const geometry = source.mesh ? library.geometries.get(source.mesh)! : new THREE.PlaneGeometry(1, 1);
        const runtimeSource = structuredClone(source);
        if (source.effective_vertex_streams)
          runtimeSource.renderer.m_VertexStreams = [...source.effective_vertex_streams];
        const particle = new SourceParticles(node, this.group, runtimeSource, geometry, material, true, !source.mesh);
        if (particle.unsupportedModules.length) {
          // Preserve an explicit per-system gap. Never substitute a different
          // Noise / inheritance / ribbon profile for an unverified native job.
          if (prefab.timeline && !prefab.manual_particles && !library.base.endsWith('/mates')) {
            particle.setRendererEnabled(false);
            this.deferred.push({ path: source.path, modules: [...particle.unsupportedModules] });
          } else {
            particle.dispose();
            throw Error(
              'Unadapted card flash particle modules: ' + source.path + ': ' + particle.unsupportedModules.join(','),
            );
          }
        }
        this.particles.push(particle);
        bindMaterialProperties(node, [particle.sourceMaterial]);
        if (source.config.TrailModule?.enabled && source.trail_material && !particle.unsupportedModules.length) {
          const trailMaterial = library.material(
            source.trail_material,
            scene,
            false,
            false,
            [0, 1, 3, 4],
            {},
            true,
          ) as THREE.ShaderMaterial;
          this.trails.push(new SourceDuelParticleTrails(particle, node, this.group, trailMaterial));
        }
      }
      for (const label of prefab.labels ?? []) {
        const node = this.objects.get(label.node)!;
        if (!label.tree.m_fontColor) continue;
        const source = label.tree.m_fontColor,
          color = new THREE.Vector4(source.r, source.g, source.b, source.a),
          setters = new Map(),
          defaults = new Map();
        node.userData.sourceTextColor = color;
        for (const [i, hash] of [2110649717, 269488542, 1618666769, 4185109675].entries()) {
          const set = (v: number) => {
            color.setComponent(i, v);
            const material = node.userData.cinematicText?.material;
            if (material) {
              material.color.setRGB(color.x, color.y, color.z);
              material.opacity = color.w;
            }
          };
          setters.set(hash, set);
          defaults.set(hash, () => set([source.r, source.g, source.b, source.a][i]));
        }
        node.userData.sourceTextSetters = setters;
        node.userData.sourceTextDefaults = defaults;
      }
      this.clips = prefab.animations
        .filter(c => c.bindings.length)
        .map(source => {
          const local = structuredClone(source);
          const authored = local.infinite_offset,
            node = authored ? this.objects.get(authored.root) : undefined;
          const rootBindings = local.bindings.filter(
            b => b.type_id === 4 && (b.target_object_id === authored?.root || b.is_root_binding),
          );
          const offset =
            authored && node
              ? {
                  node,
                  position: new THREE.Vector3(authored.position.x, authored.position.y, authored.position.z),
                  rotation: new THREE.Quaternion().setFromEuler(
                    new THREE.Euler(
                      (authored.euler.x * Math.PI) / 180,
                      (authored.euler.y * Math.PI) / 180,
                      (authored.euler.z * Math.PI) / 180,
                      'YXZ',
                    ),
                  ),
                  positionAnimated: rootBindings.some(b => b.attribute === 1),
                  rotationAnimated: rootBindings.some(b => b.attribute === 2 || b.attribute === 4),
                }
              : undefined;
          return { source: local, bound: bindSourceClip(this.group, local), offset };
        });
      for (let i = 0; i < prefab.systems.length; i++) {
        const source = prefab.systems[i],
          module = source.config.SubModule;
        if (!module?.enabled) continue;
        const dispatch = (type: number, parentParticle: import('../renderer/SourceParticles').SourceParticleBirth) => {
          for (const emitter of module.subEmitters) {
            if (String(emitter.emitter.m_PathID) === '0') continue; // An empty original Unity PPtr has no sub-emitter to play.
            if (emitter.type !== type || (emitter.properties !== 0 && !(this.library.base.endsWith('/mates') && emitter.properties === 3)) || Math.random() > emitter.emitProbability) continue;
            const index = prefab.systems.findIndex(s => s.id.endsWith('/' + emitter.emitter.m_PathID));
            if (index < 0) throw Error('Unbound original sub-emitter ' + emitter.emitter.m_PathID);
            const parent = this.objects.get(source.node)!,
              child = this.objects.get(prefab.systems[index].node)!;
            this.group.updateWorldMatrix(true, true);
            const world = parentParticle.p.clone();
            if (source.config.moveWithTransform === 0) parent.localToWorld(world);
            else this.group.localToWorld(world);
            if (prefab.systems[index].config.moveWithTransform === 0) child.worldToLocal(world);
            else this.group.worldToLocal(world);
            this.particles[index].emitAt(world, emitter.properties === 3 ? this.particles[i].subEmitterProperties(parentParticle) : undefined);
          }
        };
        this.particles[i].birthListener = p => dispatch(0, p);
        this.particles[i].onCollision = p => dispatch(1, p);
        this.particles[i].onDeath = p => dispatch(2, p);
      }
      for (const { source } of this.clips)
        if (
          source.timeline &&
          ![source.timeline.m_PreExtrapolationMode, source.timeline.m_PostExtrapolationMode].every(
            v => v === 0 || v === 1,
          )
        )
          throw Error('Unadapted card Timeline extrapolation');
      if (name === 'Ef05328') this.spriteMask = new SourceSpriteMask(this, this.spriteMeshes);
      this.sample(0);
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  node(name: string): THREE.Group {
    const matches = [...this.objects.values()].filter(n => n.name === name);
    if (matches.length !== 1) throw Error('Missing/ambiguous source card node: ' + name);
    return matches[0];
  }
  setFace(texture: THREE.Texture | null | undefined) {
    if (this.disposed) return;
    if (!texture?.isTexture) texture = this.library.textures.get(this.library.document.unknown_front);
    if (!texture) throw Error('Missing source card fallback texture');
    for (const material of this.front) {
      const form = sourceGraveProgram(material.userData.sourceShaderFormKey)!;
      const index = form.passes[0].stages.progFragment.textures.find(t => t.name === '_MainTex')?.index;
      if (index === undefined) throw Error('Source card has no MainTex sampler');
      bindCardTexture(material, 'sourceTexture' + index, texture);
    }
  }
  replaceFront(material: THREE.ShaderMaterial, scope?: THREE.Object3D) {
    const targets = new Set<THREE.Mesh>();
    if (scope) scope.traverse(node => { if (node instanceof THREE.Mesh) targets.add(node); });
    const old = new Set(scope ? [...targets].flatMap(mesh => ([] as THREE.Material[]).concat(mesh.material))
      .filter((m): m is THREE.ShaderMaterial => m instanceof THREE.ShaderMaterial) : this.front);
    for (const mesh of scope ? targets : this.meshes) {
      const replaced = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).some(m => old.has(m as THREE.ShaderMaterial));
      if (!replaced) continue;
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(m => old.has(m as THREE.ShaderMaterial) ? material : m);
      else mesh.material = material;
      applySourceRenderQueue(mesh);
      if (mesh.parent) bindMaterialProperties(mesh.parent, Array.isArray(mesh.material) ? mesh.material : [mesh.material]);
    }
    const retained = new Set(this.meshes.flatMap(mesh => ([] as THREE.Material[]).concat(mesh.material)));
    for (const previous of old) {
      if (retained.has(previous)) continue;
      const index = this.materials.indexOf(previous); if (index >= 0) this.materials.splice(index, 1);
      const frontIndex = this.front.indexOf(previous); if (frontIndex >= 0) this.front.splice(frontIndex, 1);
      previous.dispose();
    }
    if (!this.front.includes(material)) this.front.push(material);
    if (!this.materials.includes(material)) this.materials.push(material);
    const monochrome = material.userData.sourcePropertyUniforms?._Monochrome;
    if (monochrome) material.uniforms[monochrome].value = this.monochromeBase;
  }
  /** PMat is also used by shuffle/flight templates; the view owns replacements. */
  replaceBack(create: () => THREE.ShaderMaterial) {
    const old = new Set(this.materials.filter(m => /Protector|Portector/.test(m.userData.sourceRule?.shader ?? '')));
    if (!old.size) return;
    for (const mesh of this.meshes) {
      const list = ([] as THREE.Material[]).concat(mesh.material);
      if (!list.some(m => old.has(m as THREE.ShaderMaterial))) continue;
      // Each Renderer has its own animated PMat properties. Sharing one across
      // the pile's hidden/visible cards lets a hidden card's fade blacken all.
      const material = create();
      mesh.material = Array.isArray(mesh.material) ? list.map(m => old.has(m as THREE.ShaderMaterial) ? material : m) : material;
      this.materials.push(material);
      applySourceRenderQueue(mesh);
      if (mesh.parent) bindMaterialProperties(mesh.parent, ([] as THREE.Material[]).concat(mesh.material));
    }
    for (const previous of old) { this.materials.splice(this.materials.indexOf(previous), 1); previous.dispose(); }
  }
  setTextureWithin(node: THREE.Object3D, texture: THREE.Texture, property = '_MainTex') {
    if (this.disposed) return;
    node.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!(m instanceof THREE.ShaderMaterial)) continue;
        const form = sourceGraveProgram(m.userData.sourceShaderFormKey);
        if (!form) continue;
        const sampler = form.passes[0].stages.progFragment.textures.find(t => t.name === property);
        if (sampler) bindCardTexture(m, 'sourceTexture' + sampler.index, texture);
      }
    });
  }
  element(label: string, scope: THREE.Object3D = this.root): THREE.Group {
    const id = this.prefab.element_managers?.[scope.userData.sourceObjectId]?.[label];
    const target = id ? this.objects.get(id) : undefined;
    if (!target) throw Error('Missing source ElementObject ' + label + ' in ' + scope.name);
    return target;
  }
  hideElement(label: string, scope: THREE.Object3D = this.root) {
    const n = this.element(label, scope);
    this.hiddenNodes.add(n);
    n.visible = false;
  }
  hideNode(name: string) {
    const n = this.node(name);
    this.hiddenNodes.add(n);
    n.visible = false;
  }
  muteTrack(name: string, muted: boolean) {
    for (const c of this.clips) if (c.source.track_name === name) c.source.muted = muted;
  }
  setSprite(node: THREE.Object3D, sprite: SourceSprite) {
    const mesh = this.spriteMeshes.get(node.userData.sourceObjectId);
    if (!mesh) return;
    const replacement = new THREE.PlaneGeometry(sprite.size[0], sprite.size[1]);
    mesh.geometry.setAttribute('position', replacement.getAttribute('position'));
    mesh.geometry.computeBoundingSphere();
    replacement.dispose();
    mesh.position.set(sprite.center[0], sprite.center[1], 0);
    this.setTextureWithin(node, this.library.textures.get(sprite.image)!);
  }
  samplePose(time: number) {
    this.sample(time);
    this.group.updateWorldMatrix(true, true);
  }
  /** A source PlayableDirector label jump; particle clocks keep running. */
  seek(time: number) {
    this.elapsed = time;
    this.samplePose(time);
  }
  reset() {
    this.elapsed = 0;
    this.fired.clear();
    for (const particle of this.particles) {
      particle.stop(true);
      particle.resetAnimationProperties();
    }
    for (const trail of this.trails) trail.reset();
    this.samplePose(0);
  }
  restoreHiddenElements() {
    for (const node of this.hiddenNodes) node.visible = true;
    this.hiddenNodes.clear();
    this.samplePose(0);
  }
  private sample(time: number) {
    for (const c of this.clips) for (const property of c.bound.defaultProperties) property.restore();
    for (const c of this.clips) {
      if (c.source.muted) continue;
      const t = c.source.timeline;
      if (!t) {
        c.bound.sample(Math.min(time, c.source.metadata.stop_time));
        const offset = c.offset;
        if (offset) {
          // Infinite-clip offsets supply the root pose even when the clip only
          // animates a renderer property. Adding the prefab rest pose again
          // would double the TextMesh/level-root placement every sample.
          if (!offset.positionAnimated) offset.node.position.set(0, 0, 0);
          if (!offset.rotationAnimated) offset.node.quaternion.identity();
          offset.node.position.applyQuaternion(offset.rotation).add(offset.position);
          offset.node.quaternion.premultiply(offset.rotation);
        }
        continue;
      }
      let local = time - t.m_Start;
      if (local < 0 && t.m_PreExtrapolationMode !== 1) continue;
      if (local > t.m_Duration && t.m_PostExtrapolationMode !== 1) continue;
      local = THREE.MathUtils.clamp(local, 0, t.m_Duration) * t.m_TimeScale + t.m_ClipIn;
      c.bound.sample(local);
    }
    for (const track of this.prefab.activation)
      this.objects.get(track.target)!.visible = track.intervals.some(([a, b]) => time >= a && time < b);
    for (const control of this.prefab.controls)
      if (control.asset.active) {
        const node = this.objects.get(control.target);
        if (!node) continue;
        node.visible = time >= control.start && time < control.start + control.duration;
      }
    for (const n of this.hiddenNodes) n.visible = false;
    this.spriteMask?.updateSkin();
  }
  update(delta: number, camera: THREE.Camera, scene: SourceGraveSceneInputs,
    afterPose?: (time: number, step: number) => void) {
    if (this.disposed) return;
    const end = this.elapsed + delta;
    do {
      const next = Math.min(
        end,
        this.elapsed + 1 / 60,
        ...this.prefab.controls.filter(c => c.start > this.elapsed + 1e-10).map(c => c.start),
      );
      const step = Math.max(0, next - this.elapsed);
      this.elapsed = next;
      this.sample(next);
      afterPose?.(next, step);
      this.group.updateWorldMatrix(true, true);
      for (let i = 0; i < this.prefab.systems.length; i++) {
        const source = this.prefab.systems[i],
          control =
            this.prefab.controls.find(c => c.target === source.node) ??
            (this.prefab.timeline && !this.prefab.manual_particles && source.config.playOnAwake
              ? { start: 0, duration: this.prefab.duration }
              : undefined);
        if (this.prefab.timeline) {
          if (this.particles[i].unsupportedModules.length) continue;
          let visible = true;
          for (let n: THREE.Object3D | null = this.objects.get(source.node)!; n; n = n.parent)
            if (!n.visible) {
              visible = false;
              break;
            }
          if (!visible) {
            if (this.fired.delete(source.id)) this.particles[i].stop(true);
            continue;
          }
        }
        const born = !!control && next >= control.start && !this.fired.has(source.id);
        if (born) {
          this.fired.add(source.id);
          this.particles[i].play();
          if (!this.prefab.timeline && source.config.prewarm && source.config.looping)
            this.particles[i].prewarm(camera);
        }
        if (control && (next < control.start || next > control.start + control.duration)) continue;
        this.particles[i].update(born ? 0 : step, camera);
      }
      for (const trail of this.trails) trail.update(step, camera);
    } while (this.elapsed < end - 1e-10);
    this.updateScene(scene);
  }
  updateScene(scene: SourceGraveSceneInputs) {
    const inputs = cardSceneInputs(scene);
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i];
      if (m.userData.sourceSceneBindings) updateSourceGraveScene(m as THREE.ShaderMaterial, inputs);
    }
    for (let i = 0; i < this.particles.length; i++) {
      const m = this.particles[i].sourceMaterial;
      if (m.userData.sourceSceneBindings) updateSourceGraveScene(m as THREE.ShaderMaterial, inputs);
    }
    for (let i = 0; i < this.trails.length; i++) {
      const m = this.trails[i].mesh.material as THREE.Material;
      if (m.userData.sourceSceneBindings) updateSourceGraveScene(m as THREE.ShaderMaterial, inputs);
    }
  }
  get requiresSceneDepth() {
    return (
      this.materials.some(m => m.userData.requiresSceneDepth) ||
      this.particles.some(p => p.sourceMaterial.userData.requiresSceneDepth) ||
      this.trails.some(t => (t.mesh.material as THREE.Material).userData.requiresSceneDepth)
    );
  }
  get renderObjects(): THREE.Object3D[] {
    return [
      ...this.meshes,
      ...this.particles.flatMap(p => (p.renderObject ? [p.renderObject] : [])),
      ...this.trails.map(t => t.mesh),
    ];
  }
  dispose(retainMaterials?: ReadonlySet<THREE.Material>) {
    if (this.disposed) return;
    this.disposed = true;
    this.spriteMask?.dispose();
    this.group.removeFromParent();
    this.group.traverse(node => {
      const text = node.userData.cinematicText;
      if (text) {
        if (!text.sharedTexture) text.texture?.dispose();
        text.material.dispose();
        text.geometry.dispose();
      }
    });
    for (const p of this.particles) p.dispose(!retainMaterials?.has(p.sourceMaterial));
    for (const trail of this.trails) trail.dispose(!retainMaterials?.has(trail.mesh.material as THREE.Material));
    this.trails.length = 0;
    for (const m of this.materials) if (!retainMaterials?.has(m)) m.dispose();
    for (const mesh of this.spriteMeshes.values()) mesh.geometry.dispose();
    this.spriteMeshes.clear();
    this.hiddenNodes.clear();
    this.materials.length = 0;
    this.meshes.length = 0;
    this.particles.length = 0;
    this.group.clear();
  }
}
