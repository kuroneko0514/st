import { deferredResource } from '../resources/DeferredResource';
import { resourceFetch } from '../resources/ResourceLoader';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { applyCompressedTextureToTarget } from '../resources/Ktx2TextureSupport';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { SkeletonMesh } from '../../../vendor/spine/node_modules/@esotericsoftware/spine-threejs/dist/SkeletonMesh.js';
import { ThreeJsTexture } from '../../../vendor/spine/node_modules/@esotericsoftware/spine-threejs/dist/ThreeJsTexture.js';
import {
  AtlasAttachmentLoader,
  SkeletonData,
  SkeletonJson,
  TextureAtlas,
} from '../../../vendor/spine/node_modules/@esotericsoftware/spine-core/dist/index.js';

interface CutinDefinition {
  code: number;
  skeleton: string;
  atlas: string;
  pages: Record<string, { file: string }>;
  scale: number;
  animation: string;
  duration: number;
  spine: {
    tintBlack: number;
    pmaVertexColors: number;
    initialFlipX: number;
    initialFlipY: number;
    initialSkinName: string;
    zSpacing: number;
  };
  template: {
    alpha: number;
    loop: number;
    attachmentThreshold: number;
    eventThreshold: number;
    drawOrderThreshold: number;
  };
  sortingOrder: number;
  screenEffect: {
    cameraPosition: { x: number; y: number; z: number };
    cameraAngle: { x: number; y: number; z: number };
    cameraViewType: number;
    camera2DSize: number;
  };
  clip: { m_Start: number; m_ClipIn: number; m_Duration: number; m_TimeScale: number };
  ancestry: Array<{
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number; w: number };
    scale: { x: number; y: number; z: number };
  }>;
}
interface CutinManifest {
  codes: Record<string, CutinDefinition>;
  aliases: Record<string, string>;
}
interface LoadedCutin {
  definition: CutinDefinition;
  data: SkeletonData;
  atlas: TextureAtlas;
  textures: THREE.Texture[];
}
export interface SourceCutinView {
  group: THREE.Group;
  duration: number;
  code: number;
  screenEffect: CutinDefinition['screenEffect'];
  update(dt: number): void;
  reset(): void;
  dispose(): void;
  inspect(): unknown;
}

/** Spine installs its dark-tint shader hook after materialFactory returns. */
export function prepareSourceSpineMesh(root: THREE.Object3D, sortingOrder = 0) {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const batch = object as THREE.Mesh & { verticesLength?: number; indicesLength?: number };
    const position = object.geometry.getAttribute('position');
    if (batch.verticesLength !== undefined && position instanceof THREE.InterleavedBufferAttribute) {
      // Official MeshBatcher reserves MAX_VERTICES, but only this prefix is live.
      // Upload the used floats/indices rather than the entire reserve every frame.
      position.data.clearUpdateRanges();
      if (batch.verticesLength > 0) position.data.addUpdateRange(0, batch.verticesLength);
      const index = object.geometry.index;
      if (index && batch.indicesLength !== undefined) {
        index.clearUpdateRanges();
        if (batch.indicesLength > 0) index.addUpdateRange(0, batch.indicesLength);
      }
    }
    object.renderOrder = 3000 + sortingOrder;
    for (const material of (Array.isArray(object.material) ? object.material : [object.material]) as THREE.Material[]) {
      if (material.userData.sourceSpineGamma) continue;
      const spineHook = material.onBeforeCompile,
        key = material.customProgramCacheKey();
      material.onBeforeCompile = function (shader, renderer) {
        spineHook.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', '');
      };
      material.customProgramCacheKey = () => key + ':SourceSpineGamma';
      material.userData.sourceSpineGamma = true;
      material.needsUpdate = true;
    }
  });
}

/** CutinViewer.Play: original linked Spine JSON, atlas pages and prefab ancestry. */
export class SourceMonsterCutins {
  readonly ready: Promise<void>;
  private manifest: CutinManifest = { codes: {}, aliases: {} };
  readonly atlasBytes = new Map<number, number>();
  private loaded = new Map<number, Promise<LoadedCutin>>();
  private disposed = false;
  readonly faults = new Set<string>();
  constructor(readonly base = assetURL('monster-cutins')) {
    this.ready = deferredResource(() => resourceFetch(base + '/manifest.json').then(async r => {
      if (!r.ok) throw Error('Missing original monster cut-in manifest');
      this.manifest = await r.json();
    }));
  }
  available() {
    return Object.keys(this.manifest.codes).map(Number);
  }
  originalCode(code: number) {
    return Number(this.manifest.aliases[String(code)] ?? code);
  }
  has(code: number) {
    return !!this.manifest.codes[String(this.originalCode(code))];
  }
  async prepare(code: number) {
    await this.ready;
    code = this.originalCode(code);
    if (!this.has(code) || this.disposed) return;
    if (!this.loaded.has(code)) {
      const definition = this.manifest.codes[String(code)],
        path = this.base + '/' + code + '/';
      const cancelled = (): boolean => this.disposed || this.loaded.get(code) !== pending;
      const pending: Promise<LoadedCutin> = (async () => {
        const results = await Promise.allSettled([
          resourceFetch(path + definition.skeleton).then(r => {
            if (!r.ok) throw Error('Missing skeleton ' + code);
            return r.json();
          }),
          resourceFetch(path + definition.atlas).then(r => {
            if (!r.ok) throw Error('Missing atlas ' + code);
            return r.text();
          }),
          ...Object.values(definition.pages).map(p => new ResourceTextureLoader().setDecodeFlipY(false).loadAsync(path + p.file)),
        ]);
        const textures = results.slice(2).flatMap(r => (r.status === 'fulfilled' ? [r.value as THREE.Texture] : []));
        const failed = results.find(r => r.status === 'rejected');
        if (failed?.status === 'rejected' || cancelled()) {
          new Set(textures).forEach(t => t.dispose());
          throw failed?.status === 'rejected' ? failed.reason : Error('Cut-in loader disposed');
        }
        const unbound = new Set(textures);
        const wrappers = new Set<ThreeJsTexture>();
        const owners = new Map<THREE.Texture, number>();
        try {
          const json = (results[0] as PromiseFulfilledResult<any>).value,
            atlas = new TextureAtlas((results[1] as PromiseFulfilledResult<string>).value);
          const names = Object.keys(definition.pages);
          for (const page of atlas.pages) {
            const index = names.indexOf(page.name);
            if (index < 0) throw Error('Unbound original Spine page ' + page.name);
            const source = textures[index];
            const wrapped = new ThreeJsTexture(source.image as HTMLImageElement, page.pma);
            if ((source as unknown as { isCompressedTexture?: boolean }).isCompressedTexture) {
              applyCompressedTextureToTarget(source as unknown as THREE.CompressedTexture, wrapped.texture, false);
            }
            wrappers.add(wrapped);
            unbound.delete(source);
            owners.set(source, (owners.get(source) ?? 0) + 1);
            wrapped.texture.addEventListener('dispose', () => {
              if (!wrappers.delete(wrapped)) return;
              const remaining = owners.get(source)! - 1;
              if (remaining) owners.set(source, remaining);
              else { owners.delete(source); source.dispose(); }
            });
            wrapped.texture.generateMipmaps = false;
            wrapped.texture.colorSpace = THREE.NoColorSpace;
            page.setTexture(wrapped);
          }
          const reader = new SkeletonJson(new AtlasAttachmentLoader(atlas));
          reader.scale = definition.scale;
          const data = reader.readSkeletonData(json);
          this.atlasBytes.set(code, [...owners.keys()].reduce((sum, texture) => {
            const image = texture.image as { width: number; height: number };
            return sum + image.width * image.height * 4;
          }, 0));
          return {
            definition,
            atlas,
            data,
            textures: atlas.pages.map(page => (page.texture as ThreeJsTexture).texture),
          };
        } catch (e) {
          for (const wrapped of wrappers) wrapped.dispose();
          throw e;
        } finally {
          for (const texture of unbound) texture.dispose();
        }
      })().catch(e => {
        if (this.loaded.get(code) === pending) this.loaded.delete(code);
        this.faults.add(code + ': ' + String(e));
        throw e;
      });
      this.loaded.set(code, pending);
    }
    await this.loaded.get(code);
  }
  evict(code: number) {
    const key = this.originalCode(code);
    const pending = this.loaded.get(key);
    if (!pending) return;
    this.loaded.delete(key);
    this.atlasBytes.delete(key);
    void pending.then(resource => resource.atlas.dispose(), () => {});
  }
  evictAll() {
    for (const key of [...this.loaded.keys()]) this.evict(key);
  }
  async renderTextures(code: number) {
    await this.prepare(code);
    return (await this.loaded.get(this.originalCode(code)))?.textures ?? [];
  }
  async create(code: number): Promise<SourceCutinView | undefined> {
    await this.prepare(code);
    code = this.originalCode(code);
    const pending = this.loaded.get(code);
    const resource = await pending;
    if (!resource || this.disposed || this.loaded.get(code) !== pending) return;
    const { definition, data } = resource,
      group = new THREE.Group();
    group.name = 'OriginalMonsterCutin:' + code;
    let parent: THREE.Object3D = group;
    for (const pose of definition.ancestry) {
      const node = new THREE.Group();
      node.position.set(pose.position.x, pose.position.y, pose.position.z);
      node.quaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
      node.scale.set(pose.scale.x, pose.scale.y, pose.scale.z);
      parent.add(node);
      parent = node;
    }
    const mesh = new SkeletonMesh({
      skeletonData: data,
      twoColorTint: !!definition.spine.tintBlack,
      materialFactory: parameters => {
        const material = new THREE.MeshBasicMaterial({
          ...parameters,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        });
        return material;
      },
    });
    mesh.zOffset = definition.spine.zSpacing;
    mesh.skeleton.scaleX = definition.spine.initialFlipX ? -1 : 1;
    mesh.skeleton.scaleY = definition.spine.initialFlipY ? -1 : 1;
    if (definition.spine.initialSkinName) mesh.skeleton.setSkinByName(definition.spine.initialSkinName);
    parent.add(mesh);
    let track = mesh.state.setAnimation(0, definition.animation, !!definition.template.loop);
    track.alpha = definition.template.alpha;
    track.trackTime = definition.clip.m_ClipIn;
    mesh.update(0);
    prepareSourceSpineMesh(mesh, definition.sortingOrder);
    let elapsed = 0,
      disposed = false;
    return {
      group,
      code,
      screenEffect: definition.screenEffect,
      duration: definition.duration,
      reset() {
        if (disposed) return;
        elapsed = 0;
        mesh.state.clearTracks();
        mesh.skeleton.setToSetupPose();
        track = mesh.state.setAnimation(0, definition.animation, !!definition.template.loop);
        track.alpha = definition.template.alpha;
        track.trackTime = definition.clip.m_ClipIn;
        group.visible = true;
        mesh.update(0);
        prepareSourceSpineMesh(mesh, definition.sortingOrder);
      },
      update(dt) {
        if (disposed) return;
        const previous = elapsed;
        elapsed += dt;
        const local = (t: number) => Math.max(0, Math.min(definition.clip.m_Duration, t - definition.clip.m_Start));
        group.visible = elapsed >= definition.clip.m_Start;
        mesh.update((local(elapsed) - local(previous)) * definition.clip.m_TimeScale);
        prepareSourceSpineMesh(mesh, definition.sortingOrder);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        group.removeFromParent();
        mesh.dispose();
        group.clear();
      },
      inspect() {
        return {
          code,
          animation: definition.animation,
          time: elapsed,
          trackTime: track.trackTime,
          sortingOrder: definition.sortingOrder,
          tintBlack: !!definition.spine.tintBlack,
          bones: mesh.skeleton.bones.length,
          slots: mesh.skeleton.slots.length,
        };
      },
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const pending of this.loaded.values()) void pending.then(r => r.atlas.dispose()).catch(() => {});
    this.loaded.clear();
    this.atlasBytes.clear();
  }
}
