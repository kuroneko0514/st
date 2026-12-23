import * as THREE from 'three';
import type { CardModelView, SourceSprite } from '../cards/CardModelLibrary';
import { graveGeometry } from './GraveModel';
import type { GraveGeometryDocument } from './GraveModel';
import { deformSourceWeightedGeometry } from './SourceCinematicSkin';

export interface SourceSpriteMaskDescription {
  object: string;
  node: string;
  geometry: GraveGeometryDocument;
  image: string;
  enabled: boolean;
  alphaCutoff: number;
  customRange: boolean;
  frontLayer: number;
  backLayer: number;
  frontOrder: number;
  backOrder: number;
}

function visible(object: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}
function matrix(source: Record<string, number>): THREE.Matrix4 {
  return new THREE.Matrix4().set(...Array.from({ length: 16 }, (_, i) =>
    source['e' + Math.floor(i / 4) + i % 4]) as Parameters<THREE.Matrix4['set']>);
}
export function sourceSpriteGeometry(source: GraveGeometryDocument): THREE.BufferGeometry {
  if (source.coordinates !== 'Unity sprite local, source pivot retained; uv0 normalized to the exact cropped PNG with downward V')
    throw Error('Unknown source Sprite geometry contract');
  return graveGeometry({ ...source, coordinates: 'Unity local; no additional mirroring applied' }, true, false);
}

/** Ef05328's original SpriteSkin and custom-range SpriteMasks. Mask geometry
 * writes only stencil; every visible sprite keeps its original native shader. */
export class SourceSpriteMask {
  private readonly scene = new THREE.Scene();
  private readonly masks: Array<{ source: SourceSpriteMaskDescription; node: THREE.Object3D; mesh: THREE.Mesh }> = [];
  private readonly skinInverse = new THREE.Matrix4();
  private readonly skins: Array<{ mesh: THREE.Mesh; source: THREE.BufferGeometry; bones: THREE.Object3D[]; bindposes: THREE.Matrix4[]; matrices: THREE.Matrix4[] }> = [];
  private readonly sprites: Array<{ mesh: THREE.Mesh; source: SourceSprite; before: THREE.Object3D['onBeforeRender']; material: THREE.Material }> = [];
  private enabled = true;
  private stencilBits: number | null = null;
  private draws = 0;
  private maskDraws = 0;
  constructor(private readonly view: CardModelView, meshes: Map<string, THREE.Mesh>) {
    if (view.name !== 'Ef05328' || !view.prefab.sprite_masks?.length) throw Error('Missing original Ef05328 SpriteMasks');
    for (const source of view.prefab.sprites ?? []) {
      const mesh = meshes.get(source.node)!;
      if (source.skin) {
        if (!source.geometry || source.skin.bones.length !== source.skin.bindposes.length)
          throw Error('Missing original Ef05328 SpriteSkin data');
        this.skins.push({ mesh, source: mesh.geometry.clone(),
          bones: source.skin.bones.map(id => {
            const bone = view.objects.get(id); if (!bone) throw Error('Missing source SpriteSkin bone: ' + id); return bone;
          }), bindposes: source.skin.bindposes.map(matrix), matrices: source.skin.bones.map(() => new THREE.Matrix4()) });
        mesh.frustumCulled = false;
      }
      if (source.mask_interaction === 0 || source.mask_interaction === undefined) continue;
      if (source.mask_interaction !== 2) throw Error('Unadapted Ef05328 SpriteMask interaction');
      const material = mesh.material as THREE.Material;
      const before = mesh.onBeforeRender;
      this.sprites.push({ mesh, source, material, before });
      mesh.onBeforeRender = (renderer, scene, camera, geometry, activeMaterial, group) => {
        before.call(mesh, renderer, scene, camera, geometry, activeMaterial, group);
        material.stencilWrite = this.enabled;
        if (!this.enabled) return;
        this.drawMasks(renderer, camera, source, mesh.userData.sourceSortingOrder);
      };
      material.stencilWrite = true;
      material.stencilWriteMask = 0;
      material.stencilFunc = THREE.NotEqualStencilFunc;
      material.stencilRef = 1;
      material.stencilFuncMask = 0xff;
      material.stencilFail = material.stencilZFail = material.stencilZPass = THREE.KeepStencilOp;
    }
    for (const source of view.prefab.sprite_masks) {
      if (!source.customRange) throw Error('Unadapted Ef05328 SpriteMask range');
      const node = view.objects.get(source.node)!;
      const texture = view.library.textures.get(source.image);
      if (!node || !texture) throw Error('Missing original Ef05328 SpriteMask resource');
      const material = new THREE.ShaderMaterial({
        uniforms: { maskTexture: { value: texture }, alphaCutoff: { value: source.alphaCutoff } },
        vertexShader: 'varying vec2 maskUV; void main(){ maskUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D maskTexture; uniform float alphaCutoff; varying vec2 maskUV; void main(){ if(texture2D(maskTexture,maskUV).a<alphaCutoff) discard; gl_FragColor=vec4(0.0); }',
        side: THREE.DoubleSide, colorWrite: false, depthTest: false, depthWrite: false,
        stencilWrite: true, stencilWriteMask: 0xff, stencilFunc: THREE.AlwaysStencilFunc,
        stencilRef: 1, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp,
        stencilZPass: THREE.ReplaceStencilOp,
      });
      const mesh = new THREE.Mesh(sourceSpriteGeometry(source.geometry), material);
      mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
      this.scene.add(mesh); this.masks.push({ source, node, mesh });
    }
  }
  setEnabled(value: boolean): void {
    this.enabled = value;
    for (const sprite of this.sprites) sprite.material.stencilWrite = value;
  }
  updateSkin(): void {
    this.view.group.updateWorldMatrix(true, true);
    for (const skin of this.skins) {
      const inverse = this.skinInverse.copy(skin.mesh.matrixWorld).invert();
      for (let i = 0; i < skin.bones.length; i++)
        skin.matrices[i].multiplyMatrices(inverse, skin.bones[i].matrixWorld).multiply(skin.bindposes[i]);
      deformSourceWeightedGeometry(skin.source, skin.mesh.geometry, skin.matrices);
    }
  }
  private drawMasks(renderer: THREE.WebGLRenderer, camera: THREE.Camera, sprite: SourceSprite, order: number): void {
    const bits = renderer.getContext().getParameter(renderer.getContext().STENCIL_BITS) as number;
    this.stencilBits = bits;
    if (bits <= 0) throw Error('Ef05328 SpriteMask requires an actual stencil framebuffer');
    const layer = sprite.sorting_layer ?? 0;
    for (const mask of this.masks) {
      const s = mask.source;
      mask.mesh.visible = s.enabled && visible(mask.node) &&
        // Original Unity6 URP pixel oracle (both creation orders): back is
        // excluded and front included. Equal front/back is an empty range.
        (layer > s.backLayer || layer === s.backLayer && order > s.backOrder) &&
        (layer < s.frontLayer || layer === s.frontLayer && order <= s.frontOrder);
      mask.mesh.matrix.copy(mask.node.matrixWorld);
      if (mask.mesh.visible) this.maskDraws++;
    }
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearStencil();
      renderer.render(this.scene, camera);
      this.draws++;
    } finally { renderer.autoClear = autoClear; }
  }
  inspect() {
    return { revision: 'ef05328-native-skin-mask-back-exclusive-v1', enabled: this.enabled, sprites: this.sprites.length, masks: this.masks.length,
      skins: this.skins.map(s => ({ vertices: s.source.getAttribute('position').count, bones: s.bones.length })),
      stencilBits: this.stencilBits, draws: this.draws, maskDraws: this.maskDraws };
  }
  dispose(): void {
    for (const sprite of this.sprites) { sprite.mesh.onBeforeRender = sprite.before; sprite.material.stencilWrite = false; }
    for (const skin of this.skins) skin.source.dispose();
    for (const mask of this.masks) { mask.mesh.geometry.dispose(); (mask.mesh.material as THREE.Material).dispose(); }
    this.scene.clear();
  }
}
