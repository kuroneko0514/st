import { canReuploadTexture } from '../resources/TextureBacking';
import * as THREE from 'three';
import type { CardModelLibrary, CardModelView } from '../cards/CardModelLibrary';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { FrameWorkBudget } from '../resources/FrameWorkBudget';

export interface ShaderWarmupOptions {
  /** Skip offscreen render-target shader variants for overlay libraries (overlays only render to screen). */
  skipOverlayOffscreen?: boolean;
  /** Dispose temporary CardModelViews after compilation, retaining only one material per unique compiled program. */
  compactViews?: boolean;
  /** Skip eager GPU texture upload for overlay libraries (upload lazily when a cinematic actually plays). */
  deferOverlayTextures?: boolean;
  /** Optional per-library prefab filter (e.g. warm only high-frequency Chain prefabs from cinematics.json.gz). */
  prefabFilter?: (library: CardModelLibrary, prefabName: string) => boolean;
}

/** Keep compiled programs referenced for the duel lifetime. Disposing a temporary
 * material immediately would evict Three's program and recreate the summon hitch. */
export class SourceDuelShaderWarmup {
  private views: CardModelView[] = [];
  private retainedMaterials = new Set<THREE.Material>();
  private retainedProgramKeys = new Set<string | number>();
  private webText?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private webPlain?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private offscreen?: THREE.WebGLRenderTarget;
  private preparing = false;
  private compactViews = new Set<CardModelView>();
  private disposed = false;
  failureCause?: unknown;
  private status = { ready: false, prepared: 0, total: 0, milliseconds: 0, fault: '' };
  inspect() {
    return { ...this.status, retainedViews: this.views.length, retainedMaterials: this.retainedMaterials.size };
  }
  private compactView(renderer: THREE.WebGLRenderer, view: CardModelView) {
    const keep = new Set<THREE.Material>();
    const collect = (material: THREE.Material) => {
      const props = renderer.properties?.get(material) as { currentProgram?: { id?: number; cacheKey?: string } } | undefined;
      const key = props?.currentProgram?.cacheKey ?? props?.currentProgram?.id ?? material.userData?.sourceShaderFormKey ?? material.uuid;
      if (!this.retainedProgramKeys.has(key)) {
        this.retainedProgramKeys.add(key);
        this.retainedMaterials.add(material);
        keep.add(material);
      }
    };
    for (const material of view.materials ?? []) collect(material);
    for (const mesh of view.meshes ?? []) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of mats) if (material) collect(material);
    }
    for (const particle of view.particles ?? []) {
      if (particle.sourceMaterial) collect(particle.sourceMaterial);
    }
    for (const trail of view.trails ?? []) {
      const mats = Array.isArray(trail.mesh?.material) ? trail.mesh.material : [trail.mesh?.material];
      for (const material of mats) if (material) collect(material);
    }
    if (keep.size && Array.isArray(view.materials)) {
      let write = 0;
      for (let i = 0; i < view.materials.length; i++) {
        if (!keep.has(view.materials[i])) view.materials[write++] = view.materials[i];
      }
      view.materials.length = write;
    }
    view.dispose(keep);
  }
  async prepare(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
    target: THREE.Scene,
    libraries: CardModelLibrary[],
    inputs: () => SourceGraveSceneInputs,
    overlayLibraries: CardModelLibrary[] = [],
    libraryInputs: (library: CardModelLibrary, scene: SourceGraveSceneInputs) => SourceGraveSceneInputs = (_library, scene) => scene,
    additionalObjects: THREE.Object3D[] = [],
    options: ShaderWarmupOptions = {},
  ) {
    if (this.disposed || this.preparing) return false;
    this.status.ready = false;
    this.preparing = true;
    this.status.prepared = 0;
    this.status.fault = '';
    this.failureCause = undefined;
    const offscreen = this.offscreen = new THREE.WebGLRenderTarget(1, 1);
    const start = performance.now();
    const budget = new FrameWorkBudget();
    const reflectedPrograms = new WeakSet<object>();
    const uploadedTextures = new WeakSet<THREE.Texture>();
    const initMaterialTextures = (material: THREE.Material) => {
      if (material instanceof THREE.ShaderMaterial && material.uniforms) {
        for (const uniform of Object.values(material.uniforms)) {
          const tex = uniform?.value;
          if (tex instanceof THREE.Texture && !tex.isRenderTargetTexture && !(tex instanceof THREE.DepthTexture) && canReuploadTexture(tex) && !uploadedTextures.has(tex)) {
            renderer.initTexture(tex);
            uploadedTextures.add(tex);
          }
        }
      }
    };
    const prefabNamesFor = (lib: CardModelLibrary) =>
      Object.keys(lib.document.prefabs).filter(name => !options.prefabFilter || options.prefabFilter(lib, name));
    const compile = async (scene: THREE.Object3D, lighting: THREE.Scene, includeOffscreen = true) => {
      // Screen and linear offscreen passes have different program keys. Restore
      // synchronously: the live RAF loop must never inherit a warmup target.
      const outputs = includeOffscreen ? [null, offscreen] : [null];
      for (const output of outputs) {
        if (this.disposed) return;
        const previous = renderer.getRenderTarget();
        const face = renderer.getActiveCubeFace?.(), mip = renderer.getActiveMipmapLevel?.();
        let ready: ReturnType<THREE.WebGLRenderer['compileAsync']>;
        try {
          renderer.setRenderTarget(output);
          ready = renderer.compileAsync(scene, camera, lighting);
        } finally { renderer.setRenderTarget(previous, face, mip); }
        await ready;
      }
      // compileAsync waits for link completion; Three defers diagnostics and
      // uniform reflection until first use. Reflect each program at most once (O(N), not O(N^2)).
      for (const program of renderer.info.programs ?? []) {
        if (this.disposed) return;
        if (reflectedPrograms.has(program)) continue;
        reflectedPrograms.add(program);
        const pause = budget.checkpoint(); if (pause) await pause;
        if (this.disposed) return;
        program.getUniforms();
      }
    };
    try {
      this.status.total = additionalObjects.length + [...libraries, ...overlayLibraries].reduce((n, lib) => n + prefabNamesFor(lib).length, 0);
      // TMP labels use the browser glyph material only after namebar binding.
      // Compile that real material variant as well as the extracted native forms.
      if (!this.webText || !this.webPlain) {
        const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
        texture.needsUpdate = true;
        this.webText = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
          }),
        );
        // Status icons exist before their asynchronous maps arrive too.
        this.webPlain = new THREE.Mesh(this.webText.geometry, this.webText.material.clone());
        this.webPlain.material.map = null;
        renderer.initTexture(texture);
      }
      const textScene = new THREE.Scene();
      textScene.add(this.webText);
      textScene.add(this.webPlain);
      await compile(textScene, target);
      await compile(textScene, textScene, !options.skipOverlayOffscreen);
      if (this.disposed) return false;
      textScene.remove(this.webText);
      textScene.remove(this.webPlain);
      for (const { lib, overlay } of [
        ...libraries.map(lib => ({ lib, overlay: false })),
        ...overlayLibraries.map(lib => ({ lib, overlay: true })),
      ]) {
        const scene = new THREE.Scene();
        const compactViews = this.compactViews;
        const names = prefabNamesFor(lib);
        const filtered = names.length < Object.keys(lib.document.prefabs).length;
        const filteredMaterials = new Set<THREE.Material>();
        const filteredTextures = new Set<THREE.Texture>();
        const ribbons: THREE.Mesh[] = [];
        const includeOffscreen = !(overlay && options.skipOverlayOffscreen);
        try {
          if (!(overlay && options.deferOverlayTextures) && filtered && names.some(name => name.startsWith('DuelChain') || name === 'ChainSpot')) {
            for (const digit of lib.document.chain_digits ?? []) {
              const tex = lib.textures.get(digit.image);
              if (tex) filteredTextures.add(tex);
            }
          }
          for (const name of names) {
            const pause = budget.checkpoint(); if (pause) await pause;
            if (this.disposed) return false;
            const view = lib.create(name, libraryInputs(lib, inputs()));
            if (options.compactViews) compactViews.add(view);
            else this.views.push(view);
            scene.add(view.group);
            if (!(overlay && options.deferOverlayTextures) && filtered) {
              for (const material of view.materials ?? []) filteredMaterials.add(material);
              for (const particle of view.particles ?? []) if (particle.sourceMaterial) filteredMaterials.add(particle.sourceMaterial);
              for (const trail of view.trails ?? []) {
                for (const material of Array.isArray(trail.mesh?.material) ? trail.mesh.material : [trail.mesh?.material])
                  if (material) filteredMaterials.add(material);
              }
            }
            // SourceCardCloseups.set enables this variant before a field card draws.
            if (view.prefab.closeup) {
              const node = view.objects.get(view.prefab.closeup.node);
              const mesh = view.meshes.find(mesh => mesh.parent === node)!;
              for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.alphaToCoverage = true;
            }
            for (const particle of view.particles) {
              if (!particle.unsupportedModules.length) particle.prepareCompile();
            }
            // Ribbon renderers exist before their first simulated vertices. They
            // have independent native materials, absent from the particle heads.
            for (const trail of view.trails ?? []) {
              // Three's hasPositionAttribute participates in the program key.
              // Empty warm clones need the same layout flag as the live ribbon.
              trail.mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
              ribbons.push(trail.mesh);
            }
          }
          // Creating views finalizes sampling and UV variants before upload can close the bitmap.
          if (!(overlay && options.deferOverlayTextures) && !filtered) {
            for (const texture of lib.textures.values()) {
              const pause = budget.checkpoint(); if (pause) await pause;
              if (this.disposed) return false;
              if (!texture.isRenderTargetTexture && !(texture instanceof THREE.DepthTexture) && canReuploadTexture(texture) && !uploadedTextures.has(texture)) {
                renderer.initTexture(texture);
                uploadedTextures.add(texture);
              }
            }
          }
          for (const material of filteredMaterials) initMaterialTextures(material);
          for (const texture of filteredTextures) {
            const pause = budget.checkpoint(); if (pause) await pause;
            if (this.disposed) return false;
            if (!texture.isRenderTargetTexture && !(texture instanceof THREE.DepthTexture) && canReuploadTexture(texture) && !uploadedTextures.has(texture)) {
              renderer.initTexture(texture);
              uploadedTextures.add(texture);
            }
          }
          for (const mesh of ribbons) {
            await compile(mesh, overlay ? scene : target, includeOffscreen);
            if (this.disposed) return false;
          }
          // Queue a library together so KHR_parallel_shader_compile can work on
          // its programs concurrently; no per-prefab RAF delay in background tabs.
          // compile includes hidden branches without advancing authored clocks.
          await compile(scene, overlay ? scene : target, includeOffscreen);
          if (this.disposed) return false;
          for (const view of compactViews) {
            this.compactView(renderer, view);
            compactViews.delete(view);
          }
        } finally {
          scene.clear();
          this.releaseCompactViews();
        }
        this.status.prepared += names.length;
        await budget.checkpoint();
      }
      // Runtime-owned trail/activation/TMP renderers are absent from generic prefab views.
      // Compile their exact geometry/material without reparenting or simulating.
      for (const object of additionalObjects) {
        const pause = budget.checkpoint(); if (pause) await pause;
        if (this.disposed) return false;
        object.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          for (const mat of Array.isArray(node.material) ? node.material : [node.material])
            if (mat) initMaterialTextures(mat);
        });
        await compile(object, target); this.status.prepared++;
      }
      this.status.ready = !this.disposed;
      return this.status.ready;
    } catch (error) {
      this.failureCause = error;
      this.status.fault = String(error);
      console.warn('[SourceDuelShaderWarmup]', error);
      return false;
    } finally {
      this.status.milliseconds = performance.now() - start;
      this.offscreen?.dispose();
      this.offscreen = undefined;
      if (!this.status.ready) this.releaseViews();
      this.preparing = false;
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.status.ready = false;
    this.offscreen?.dispose();
    this.offscreen = undefined;
    this.releaseViews();
  }
  private releaseCompactViews() {
    for (const view of this.compactViews) view.dispose();
    this.compactViews.clear();
  }
  private releaseViews() {
    this.releaseCompactViews();
    for (const view of this.views) view.dispose();
    this.views = [];
    for (const material of this.retainedMaterials) material.dispose();
    this.retainedMaterials.clear();
    this.retainedProgramKeys.clear();
    this.webText?.removeFromParent();
    this.webPlain?.removeFromParent();
    this.webText?.material.map?.dispose();
    this.webText?.material.dispose();
    this.webText?.geometry.dispose();
    this.webText = undefined;
    this.webPlain?.material.dispose();
    this.webPlain = undefined;
  }
}
