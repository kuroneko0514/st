import * as THREE from 'three';
import type { CardModelView, CardModelLibrary } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import { bindSourceClip } from '../animation/DamageAnimationPlayer';
import { sourceCardEase } from './SourceCardMotion';
import index from '../../../assets/cards/closeups.json' with { type: 'json' };

type Image = { path: string; width: number; height: number };
const attributeColors = [
  [16, 1, 1, 0],
  [32, 1, 0, 1],
  [2, 0, 1, 1],
  [4, 1, 0, 0],
  [1, 1, 0.2, 0],
  [8, 0, 1, 0],
  [64, 1, 1, 0],
];
type Entry = {
  view: CardModelView;
  node: THREE.Object3D;
  code: number;
  image: Image;
  clip: ReturnType<typeof bindSourceClip>;
  materials: THREE.ShaderMaterial[];
  texture: THREE.Texture | null;
  loading: boolean;
  active: boolean;
  shown: boolean;
  elapsed: number;
};

/** GameCard.ShowLabel/SetDisabled and TextureManager.ResizeCloseup.
 * The view owns the original mesh/material; this owner caches only PNG textures. */
export class SourceCardCloseups {
  enabled = true;
  private entries = new Map<string, Entry>();
  private textures = new Map<number, Promise<THREE.Texture | null>>();
  private owned = new Map<number, THREE.Texture>();
  private disposed = false;
  readonly faults: string[] = [];
  constructor(
    private library: CardModelLibrary,
    private images: Record<string, Image> = index.images,
  ) {}

  set(card: DuelCardInput, view: CardModelView, attribute: number, hidden = false) {
    if (this.disposed) return;
    let entry = this.entries.get(card.id);
    if (entry && (entry.view !== view || entry.code !== card.code)) {
      this.remove(card.id);
      entry = undefined;
    }
    const image = this.images[card.code];
    const allowed = this.enabled && card.location === 4 && !!((card.position ?? 1) & 5) && !!image;
    if (!entry && !allowed) return;
    if (!entry) {
      const source = view.prefab.closeup;
      if (!source) throw Error('Missing original Closeup renderer/clip');
      const node = view.objects.get(source.node)!;
      const mesh = view.meshes.find(m => m.parent === node)!;
      if (!mesh) throw Error('Missing original Closeup mesh');
      mesh.renderOrder = 4000; // Original CardStatus sorting layer, below its text.
      const materials = ([] as THREE.Material[]).concat(mesh.material) as THREE.ShaderMaterial[];
      for (const material of materials) material.alphaToCoverage = true;
      entry = {
        view,
        node,
        code: card.code,
        image,
        materials,
        clip: bindSourceClip(view.group, source.clip),
        texture: null,
        loading: false,
        active: false,
        shown: false,
        elapsed: 0,
      };
      this.entries.set(card.id, entry);
      node.visible = false;
    }
    // Retry a failed load on the next activation, never on every frame.
    if (allowed && !hidden && !entry.active && !entry.texture && !entry.loading) {
      const owner = entry;
      const id = card.id;
      owner.loading = true;
      void this.load(card.code, image).then(texture => {
        if (this.disposed || this.entries.get(id) !== owner) return;
        owner.loading = false;
        if (!texture) return;
        owner.texture = texture;
        view.setTextureWithin(owner.node, texture);
      });
    }
    entry.active = allowed && !hidden;
    if (!entry.active) {
      entry.node.visible = false;
      entry.shown = false;
      entry.elapsed = 0;
    }
    view.node('CloseupOffset').rotation.y = card.controller ? Math.PI : 0;
    for (const material of entry.materials) {
      const names = material.userData.sourcePropertyUniforms;
      material.uniforms[names.Mono].value = view.monochromeBase;
      material.uniforms[names.RGBA].value.setScalar(view.monochromeBase ? 0 : 1);
      // GameCard.RefreshLabel uses the first matching attribute, intensity 1.5.
      const color = attributeColors.find(c => attribute & c[0]);
      if (color) material.uniforms[names._Color].value.set(color[1] * 1.5, color[2] * 1.5, color[3] * 1.5, 1.5);
    }
  }
  private load(code: number, image: Image) {
    let pending = this.textures.get(code);
    if (pending) {
      this.textures.delete(code);
      this.textures.set(code, pending);
    } else {
      pending = this.library.io
        .texture(this.library.base + '/' + image.path)
        .then(texture => {
          texture.colorSpace = THREE.NoColorSpace;
          texture.flipY = true;
          texture.generateMipmaps = false;
          texture.minFilter = texture.magFilter = THREE.LinearFilter;
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          texture.needsUpdate = true;
          if (this.disposed) {
            texture.dispose();
            return null;
          }
          this.owned.set(code, texture);
          this.trim();
          return texture;
        })
        .catch(error => {
          if (this.disposed) return null;
          const fault = `Closeup ${code}: ${String(error)}`;
          this.textures.delete(code);
          this.faults.push(fault);
          if (this.faults.length > 32) this.faults.shift();
          console.warn('[DuelCards]', fault);
          return null;
        });
      this.textures.set(code, pending);
    }
    return pending;
  }
  update(dt: number) {
    this.trim();

    for (const entry of this.entries.values()) {
      if (!entry.active || !entry.texture) continue;
      if (!entry.shown) {
        entry.shown = true;
        entry.elapsed = 0;
      }
      entry.node.visible = true;
      entry.elapsed += dt;
      entry.clip.sample(entry.elapsed % entry.clip.duration);
      const height = 8 * sourceCardEase(entry.elapsed / 0.3);
      entry.node.scale.set((height * entry.image.width) / entry.image.height, height, 1);
    }
  }
  remove(id: string) {
    const entry = this.entries.get(id);
    if (entry) entry.node.visible = false;
    this.entries.delete(id);
    this.trim();
  }
  private trim() {
    const limit = 16;
    if (this.owned.size <= limit) return;
    const inUse = new Set([...this.entries.values()].map(entry => entry.code));
    for (const code of this.textures.keys()) {
      if (inUse.has(code)) continue;
      const texture = this.owned.get(code);
      if (!texture) continue;
      this.textures.delete(code);
      this.owned.delete(code);
      texture.dispose();
      if (this.owned.size <= limit) break;
    }
  }
  clear() {
    for (const id of this.entries.keys()) this.remove(id);
  }
  inspect() {
    return {
      enabled: this.enabled,
      faults: [...this.faults],
      textures: this.owned.size,
      cards: [...this.entries].map(([id, e]) => ({
        id,
        code: e.code,
        visible: e.node.visible && e.active,
        loaded: !!e.texture,
        position: e.node.position.toArray(),
        scale: e.node.scale.toArray(),
        offsetYaw: e.view.node('CloseupOffset').rotation.y,
        properties: e.materials.map(m =>
          Object.fromEntries(
            ['Mono', 'RGBA', '_Color', 'GlowControl', 'outlineOffest'].map(name => {
              const value = m.uniforms[m.userData.sourcePropertyUniforms[name]]?.value;
              return [name, value?.toArray ? value.toArray() : value];
            }),
          ),
        ),
      })),
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const texture of this.owned.values()) texture.dispose();
    this.owned.clear();
    this.textures.clear();
  }
}
