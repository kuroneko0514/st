import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import contract from '../../../assets/data/source_disabled_places.json' with { type: 'json' };
import { sourceCardPosition } from '../cards/SourceCardMotion';
import type { DisabledPlace } from '../duel/SourceDisabledPlaces';

/** PlaceSelector's world-space SpriteRenderer, independent of response highlights. */
export class SourceDisabledPlaces {
  ready: Promise<void> = Promise.resolve();
  private requested = false;
  private disposed = false;
  private fault: string | null = null;
  private places: DisabledPlace[] = [];
  private meshes = new Map<string, THREE.Mesh>();
  private texture?: THREE.Texture;
  private geometry = new THREE.PlaneGeometry(contract.width / contract.pixelsPerUnit, contract.height / contract.pixelsPerUnit);
  private material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  constructor(private parent: THREE.Object3D, private load = () =>
    new ResourceTextureLoader().loadAsync(assetURL('duel-ui/') + contract.texture)) {}

  setPlaces(places: DisabledPlace[]) {
    if (this.disposed) return;
    this.places = places;
    if (places.length && !this.requested) {
      this.requested = true;
      this.ready = (async () => {
        const texture = await this.load();
        if (this.disposed) { texture.dispose(); return; }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = true;
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        this.fault = null;
        this.texture = texture;
        this.material.map = texture;
        this.material.needsUpdate = true;
        this.sync();
      })().catch(error => {
        this.requested = false;
        this.fault = String(error);
        console.error('[SourceDisabledPlaces]', error);
      });
    }
    this.sync();
  }
  private sync() {
    if (!this.texture || this.disposed) return;
    const keep = new Set<string>();
    for (const place of this.places) {
      const key = `${place.controller}/${place.location}/${place.sequence}`;
      keep.add(key);
      if (this.meshes.has(key)) continue;
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.name = 'Disable:' + key;
      mesh.position.copy(sourceCardPosition({ ...place, code: 0, id: key }, 1, 30));
      mesh.rotation.set(...contract.rotation.map(x => x * Math.PI / 180) as [number, number, number]);
      mesh.scale.fromArray(contract.scale);
      this.parent.add(mesh);
      this.meshes.set(key, mesh);
    }
    for (const [key, mesh] of this.meshes) if (!keep.has(key)) {
      mesh.removeFromParent();
      this.meshes.delete(key);
    }
  }
  get renderObjects() { return [...this.meshes.values()]; }
  inspect() {
    return { loaded: !!this.texture, fault: this.fault, places: this.places,
      markers: [...this.meshes].map(([address, mesh]) => ({ address, position: mesh.position.toArray(), scale: mesh.scale.toArray() })) };
  }
  clear() { this.setPlaces([]); }
  dispose() {
    this.clear();
    this.disposed = true;
    this.geometry.dispose();
    this.material.dispose();
    this.texture?.dispose();
  }
}
