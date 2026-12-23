import * as THREE from 'three';
import packet from '../../../assets/protectors/materials.json' with { type: 'json' };
import { assetURL } from '../resources/ResourceConfig';
import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { CardModelLibrary, type CardModelView, type CardModelIO } from './CardModelLibrary';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';

export const protectorItems = packet.items;
/** ABLoader's cached original PMat textures; load only selected card backs from the resource catalog. */
export class SourceCardProtectors {
  get ready() { return this.load(1070001); }
  private libraries = new Map<number, Promise<CardModelLibrary>>();
  private selected = [1070001, 1070001];
  private requested = [1070001, 1070001];
  private epochs = [0, 0];
  private applied = new WeakMap<CardModelView, string>();
  private disposed = false;
  constructor(private inputs: () => SourceGraveSceneInputs, private textureIO?: CardModelIO['texture']) {}
  private load(id: number) {
    const item = protectorItems.find(item => item.id === id);
    if (!item) return Promise.reject(Error('未知卡背：' + id));
    let pending = this.libraries.get(id);
    if (!pending) {
      const key = item.material;
      const material = packet.materials[key as keyof typeof packet.materials];
      const io: CardModelIO = {
        document: async () => ({ ...packet, materials: { [key]: material } }),
        texture: async path => {
          if (this.textureIO) return this.textureIO(path);
          const rel = path.slice('bundled/protectors/'.length);
          return new ResourceTextureLoader().loadAsync(assetURL('protectors/' + rel));
        },
      };
      const library = new CardModelLibrary('bundled/protectors', io, 0, 'materials.json');
      pending = library.load().then(() => {
        for (const texture of library.textures.values()) texture.flipY = true;
        for (const record of Object.values(material.textures)) {
          const texture = library.textures.get(record.image.path)!;
          texture.wrapS = record.settings.m_WrapU === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
          texture.wrapT = record.settings.m_WrapV === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
          texture.needsUpdate = true;
        }
        if (this.disposed) library.dispose();
        else this.resolved.set(id, library);
        return library;
      }).catch(error => { library.dispose(); this.libraries.delete(id); throw error; });
      this.libraries.set(id, pending);
    }
    return pending;
  }
  async select(side: 0 | 1, id: number) {
    const epoch = ++this.epochs[side];
    this.requested[side] = id;
    try {
      const library = await this.load(id);
      if (this.disposed || this.epochs[side] !== epoch) return false;
      // Validate before committing; failed loads retain the previous choice.
      this.materialFrom(library, id).dispose();
      this.selected[side] = id;
      return true;
    } finally { if (this.epochs[side] === epoch) this.requested[side] = this.selected[side]; }
  }
  private materialFrom(library: CardModelLibrary, id: number, normalCard = true) {
    return library.material(protectorItems.find(item => item.id === id)!.material, this.inputs(), false, normalCard) as THREE.ShaderMaterial;
  }
  apply(view: CardModelView, side: 0 | 1, normalCard = true) {
    const id = this.selected[side];
    const key = `${id}/${normalCard}`;
    if (this.applied.get(view) === key) return;
    // ready/select resolves before any model consumer invokes this method.
    const library = this.resolved.get(id);
    if (!library) return;
    view.replaceBack(() => this.materialFrom(library, id, normalCard));
    this.applied.set(view, key);
  }
  private resolved = new Map<number, CardModelLibrary>();
  private warmupMeshes: THREE.Mesh[] = [];
  warmupObjects(): THREE.Object3D[] {
    if (this.disposed) return [];
    if (!this.warmupMeshes.length) {
      const geometry = new THREE.PlaneGeometry(1, 1);
      for (const id of new Set(this.selected)) {
        const library = this.resolved.get(id);
        if (!library) continue;
        for (const normalCard of [true, false]) {
          const mesh = new THREE.Mesh(geometry, this.materialFrom(library, id, normalCard));
          mesh.name = `ProtectorWarmup:${id}:${normalCard ? 'card' : 'deck'}`;
          this.warmupMeshes.push(mesh);
        }
      }
      if (!this.warmupMeshes.length) geometry.dispose();
    }
    return this.warmupMeshes;
  }
  /** Call after replacing live view materials, so old textures are no longer used. */
  releaseUnused() {
    for (const [id, pending] of this.libraries) if (![...this.selected, ...this.requested].includes(id)) {
      this.libraries.delete(id);
      void pending.then(library => {
        if (this.resolved.get(id) === library) this.resolved.delete(id);
        library.dispose();
      }, error => console.warn('[Protectors] Could not complete retired protector load', error));
    }
  }
  get choices() { return [...this.selected]; }
  dispose() {
    this.disposed = true;
    const geometries = new Set<THREE.BufferGeometry>();
    for (const mesh of this.warmupMeshes) {
      geometries.add(mesh.geometry);
      (mesh.material as THREE.Material).dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    this.warmupMeshes = [];
    for (const library of this.resolved.values()) library.dispose();
    this.libraries.clear(); this.resolved.clear();
  }
}
