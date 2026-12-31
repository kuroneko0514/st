import { resourceFetch } from '../resources/ResourceLoader';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, createCardModelIO, type CardModelIO } from '../cards/CardModelLibrary';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { SourceSceneReflection } from './SourceSceneReflection';
import nativeLighting from '../../../assets/cinematics-28/native-lighting.json' with { type: 'json' };
import { registerDynamicGravePrograms } from './SourceShaderPacks';
import { sourceSkinMesh } from './SourceSkinning';

// Models are independently owned. Do not retain every decoded Mate mesh/clip
// in CardModelLibrary's permanent card-document cache after a costume change.
function mateIO(): CardModelIO {
  return {
    async document(url: string): Promise<unknown> {
      const response = await resourceFetch(url);
      if (!response.ok) throw Error(`Mate resource ${response.status}: ${url}`);
      return url.endsWith('.gz') ? new Response(response.body!.pipeThrough(new DecompressionStream('gzip'))).json() : response.json();
    },
    texture: (url: string) => new ResourceTextureLoader().loadAsync(url),
  };
}
const modelPrograms = new Map<string, Promise<unknown>>();
const scenePrograms = new WeakMap<AbortSignal, typeof modelPrograms>();

/** Default mate uses the original AvatarShader1 and the scene's actual two fill lights.
 * Reflection follows the current web scene (no environment); Unity baked skybox output is unverified. */
export class SourcePeripheralLibrary extends CardModelLibrary {
  private readonly reflection: SourceSceneReflection;
  private readonly ownsReflection: boolean;
  readonly additional = nativeLighting.vector_arrays._AdditionalLightsPosition
    .slice(0, nativeLighting.vectors.unity_LightData[1]).map((position, i) => ({
      // Both arrays come from the same original URP camera capture: visible
      // directional ordering can change, so never sort position/color separately.
      position: new THREE.Vector4(-position[0], position[1], position[2], position[3]),
      color: new THREE.Vector4(...nativeLighting.vector_arrays._AdditionalLightsColor[i] as [number, number, number, number]),
      attenuation: new THREE.Vector4(...nativeLighting.vector_arrays._AdditionalLightsAttenuation[i] as [number, number, number, number]),
      spot: new THREE.Vector4(...nativeLighting.vector_arrays._AdditionalLightsSpotDir[i] as [number, number, number, number]),
    }));
  private readonly nativeArrays = Object.fromEntries(Object.entries(nativeLighting.vector_arrays).map(([name, source]) => {
    const values = source.map((v, i) => name === '_AdditionalLightsPosition'
      ? this.additional[i]?.position ?? new THREE.Vector4(...v as [number, number, number, number])
      : new THREE.Vector4(...v as [number, number, number, number]));
    if (['_AdditionalLightsPosition', '_AdditionalLightsColor', '_AdditionalLightsAttenuation', '_AdditionalLightsSpotDir'].includes(name)) {
      // The captured unused tail is immutable. The two real lights remain live.
      values.forEach((value, index) => { if (index >= 2) Object.freeze(value); });
      Object.freeze(values);
    }
    return [name, values];
  }));
  constructor(reflection?: SourceSceneReflection, readonly model?: string, resource?: { base: string; io?: CardModelIO }, readonly gpuSkinning = true) {
    super(resource?.base ?? (model ? assetURL('mates') : assetURL('field-peripherals')), resource?.io ?? (model ? mateIO() : undefined), 0,
      model ? model + '.json.gz' : 'field-peripherals.json.gz');
    this.reflection = reflection ?? new SourceSceneReflection();
    this.ownsReflection = !reflection;
  }
  defaultSubset: 'all' | 'board' | 'mate' = 'all';
  protected selectDocument(document: CardModelLibrary['document']) {
    if (this.model || this.defaultSubset === 'all') return document;
    const prefabs = Object.fromEntries(Object.entries(document.prefabs)
      .filter(([name]) => /^[MV]\d/.test(name) === (this.defaultSubset === 'mate')));
    const used = new Set<string>();
    for (const prefab of Object.values(prefabs)) {
      const extra = prefab as typeof prefab & {
        mate_trails?: { materials: string[] }[];
        original?: { clips: { bindings: { material_references?: string[] }[] }[] };
      };
      for (const renderer of [...prefab.renderers, ...prefab.systems, ...(extra.mate_trails ?? [])])
        for (const key of renderer.materials) used.add(key);
      for (const system of prefab.systems) {
        if (system.particle_material) used.add(system.particle_material);
        if (system.trail_material) used.add(system.trail_material);
      }
      for (const clip of extra.original?.clips ?? []) for (const binding of clip.bindings)
        for (const key of binding.material_references ?? []) used.add(key);
    }
    return { ...document, prefabs, materials: Object.fromEntries(Object.entries(document.materials).filter(([key]) => used.has(key))) };
  }
  protected uprightTextures() {
    // UnityPy exports upright PNGs; these models retain Unity's bottom-origin
    // UVs. Apply the same upload direction to color, normal, specular and effect
    // images, including animated material references in each Mate package.
    // The default package also owns PlayableGuide images; leave those alone.
    return this.model ? Object.values(this.document.materials).flatMap(m => Object.values(m.textures).map(t => t.image.path)) : new Set(Object.entries(this.document.prefabs)
      .filter(([name]) => /^(?:[MV]\d|AvatarStand_)/.test(name))
      .flatMap(([, prefab]) => [...prefab.renderers.flatMap(renderer => renderer.materials),
        ...prefab.systems.flatMap(system => system.materials)])
      .flatMap(key => Object.values(this.document.materials[key].textures).map(texture => texture.image.path)));
  }
  async load(): Promise<void> {
    if (this.model) {
      const url = this.base + '/shaders.json';
      const signal = this.io.signal;
      const programs = signal ? scenePrograms.get(signal) ?? new Map<string, Promise<unknown>>() : modelPrograms;
      if (signal) scenePrograms.set(signal, programs);
      let pending = programs.get(url);
      if (!pending) {
        pending = this.io.document(url).catch(error => { programs.delete(url); throw error; });
        programs.set(url, pending);
      }
      const shaders = await pending;
      signal?.throwIfAborted();
      registerDynamicGravePrograms(shaders as Record<string, unknown>);
    }
    await super.load();
    if (this.model) for (const geometry of this.geometries.values()) {
      for (const [source, attribute] of [['uv','sourceMateUV0'],['uv1','sourceMateUV1']]) {
        // Absent channels 4/5 use Unity's offset-0 UNorm8x4 zero stream.
        geometry.setAttribute(attribute, geometry.getAttribute(source) ?? new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 4), 4));
      }
    }
  }
  fork(model: string): SourcePeripheralLibrary {
    if (model === 'M09755_Model') {
      const library = new SourcePeripheralLibrary(this.reflection, undefined, { base: this.base, io: this.io }, this.gpuSkinning);
      library.defaultSubset = 'mate';
      return library;
    }
    const library = new SourcePeripheralLibrary(this.reflection, model, this.io.signal ? { base: assetURL('mates'), io: createCardModelIO(this.io.signal, false) } : undefined, this.gpuSkinning);
    return library;
  }
  createMesh(geometry: THREE.BufferGeometry, materials: THREE.Material[], skinned = false): THREE.Mesh {
    return skinned ? sourceSkinMesh(geometry, materials, this.gpuSkinning) : super.createMesh(geometry, materials);
  }
  // Borrowed during synchronous uniform updates. Materials copy their own values.
  private readonly inverseView = new THREE.Matrix4();
  private readonly lightVectors = {
    unity_LightData: new THREE.Vector4().fromArray(nativeLighting.vectors.unity_LightData),
    _GlobalMipBias: new THREE.Vector4().fromArray(nativeLighting.vectors._GlobalMipBias),
    _AdditionalLightsCount: new THREE.Vector4().fromArray(nativeLighting.vectors._AdditionalLightsCount),
    _MainLightShadowOffset0: new THREE.Vector4(),
    _MainLightShadowOffset1: new THREE.Vector4(),
    _MainLightShadowmapSize: new THREE.Vector4(),
  };
  sceneInputs(scene: SourceGraveSceneInputs): SourceGraveSceneInputs {
    scene = this.reflection.inputs(scene);
    const shadow = scene.textures._MainLightShadowmapTexture.image as { width: number; height: number };
    const dx = 1 / shadow.width, dy = 1 / shadow.height;
    this.lightVectors._MainLightShadowOffset0.set(-.5 * dx, -.5 * dy, .5 * dx, -.5 * dy);
    this.lightVectors._MainLightShadowOffset1.set(-.5 * dx, .5 * dy, .5 * dx, .5 * dy);
    this.lightVectors._MainLightShadowmapSize.set(dx, dy, shadow.width, shadow.height);
    return { ...scene, vectorArrays: { ...scene.vectorArrays, ...this.nativeArrays },
      matrices: { ...scene.matrices, unity_MatrixInvV: this.inverseView.copy(scene.matrices.unity_MatrixV as THREE.Matrix4).invert() },
      nativeStaticLightTail: { source: 'cinematics28-native-two-directional', probeSha256: nativeLighting.probe_sha256 }, vectors: { ...scene.vectors,
      ...this.lightVectors,
      _ScreenParams: scene.vectors._ScaledScreenParams,
    } };
  }
  material(...args: Parameters<CardModelLibrary['material']>): THREE.Material {
    const [key, scene, ...rest] = args;
    if (this.model) {
      const material = super.material(key, this.sceneInputs(scene), ...rest);
      material.userData.sourceMateSystem = true;
      return material;
    }
    const avatar = this.document.materials[key].rule.shader === 'Shader Graphs/AvatarShader1';
    if (!avatar) return super.material(key, scene, ...rest);
    // Initial and reselected mates use the same complete native array bindings.
    return super.material(key, this.sceneInputs(scene), ...rest);
  }
  dispose() { if (this.ownsReflection) this.reflection.dispose(); super.dispose(); }
}
