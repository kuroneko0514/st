import * as THREE from 'three';
import type { DuelGpuProfile } from './DuelGpuProfile';
import contract from '../../../assets/data/source_grave_shadow_contract.json' with { type: 'json' };

/** Direction toward the source KeyLight. The board reflects Unity world X once. */
export function sourceGraveLightDirection(): THREE.Vector3 {
  const world = new THREE.Matrix4();
  for (const node of [...contract.light_transform_chain].reverse())
    world.multiply(new THREE.Matrix4().compose(
      new THREE.Vector3().fromArray(node.position), new THREE.Quaternion().fromArray(node.rotation),
      new THREE.Vector3().fromArray(node.scale),
    ));
  const direction = new THREE.Vector3(0, 0, -1).transformDirection(world);
  direction.x *= -1;
  return direction;
}

export interface GraveShadowInputs {
  texture: THREE.DepthTexture;
  matrices: THREE.Matrix4[];
  params: THREE.Vector4;
}

/** Scene-owned real depth map. Proxies borrow geometry/skeletons; replacement
 * removes them without taking ownership of model resources. Static Grave bases
 * have source cast=Off and retain their baked contact shading. */
export class GraveShadows {
  readonly direction = sourceGraveLightDirection();
  readonly camera = new THREE.OrthographicCamera();
  target: THREE.WebGLRenderTarget;
  private retired: THREE.WebGLRenderTarget[] = [];
  collectReplacements(replacements: Map<THREE.Texture, THREE.Texture>) {
    for (const target of this.retired) replacements.set(target.depthTexture!, this.inputs.texture);
  }
  releaseRetired() {
    for (const target of this.retired) target.dispose();
    this.retired.length = 0;
  }
  readonly material = new THREE.MeshDepthMaterial({
    colorWrite: false, side: THREE.FrontSide, polygonOffset: true,
    polygonOffsetFactor: 2.5, polygonOffsetUnits: 1,
  });
  readonly inputs: GraveShadowInputs;
  private readonly scene = new THREE.Scene();
  private readonly proxies = new Map<THREE.Mesh, THREE.Mesh>();
  private readonly bias = { value: 0 };
  private readonly bounds = new WeakMap<THREE.Mesh, {
    geometry: THREE.BufferGeometry; position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
    version: number; matrix: THREE.Matrix4; box: THREE.Box3;
  }>();
  private disposed = false;
  private enabled = true;
  private textureInitialized = false;
  private requestedScale: 0.5 | 1 = 1;
  resetInitialization() {
    this.textureInitialized = false;
    this.renderCounter = 0;
    this.lastRenderedCasterCount = -1;
  }
  private resolution = contract.resolution;
  private renderInterval = 1;
  private renderCounter = 0;
  private lastRenderedCasterCount = -1;
  private readonly _viewport = new THREE.Vector4();
  private readonly _scissor = new THREE.Vector4();
  private readonly _origin = new THREE.Vector3();
  private readonly _bounds = new THREE.Box3();
  private readonly _center = new THREE.Vector3();
  private readonly _size = new THREE.Vector3();
  private readonly _lightBounds = new THREE.Box3();
  private readonly _point = new THREE.Vector3();
  private readonly _textureTransform = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  private readonly _visibleSet = new Set<THREE.Mesh>();
  private readonly _visibleList: THREE.Mesh[] = [];
  private readonly _fitPoints: THREE.Vector3[] = [];
  private _fitPointCount = 0;

  setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.enabled) return;
    this.enabled = next;
    this.setResolutionScale(this.requestedScale);
    if (!next) {
      this.inputs.params.x = 0;
    } else {
      this.renderCounter = 0;
      this.lastRenderedCasterCount = -1;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setRenderInterval(interval: number): void {
    this.renderInterval = Number.isFinite(interval) ? Math.max(1, Math.trunc(interval)) : 1;
    this.renderCounter = 0;
  }

  /** Scale shadow map resolution (0.5 => 1024x1024 = 4x fewer shadow pixels on weak GPUs). */
  setResolutionScale(scale: 0.5 | 1): void {
    this.requestedScale = scale;
    const next = !this.enabled ? 1 : scale === 0.5 ? Math.max(256, Math.round(contract.resolution * 0.5)) : contract.resolution;
    if (next === this.resolution || this.disposed) return;
    this.resolution = next;
    this.retired.push(this.target);
    const depth = new THREE.DepthTexture(next, next, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    depth.generateMipmaps = false;
    this.target = new THREE.WebGLRenderTarget(next, next, { depthTexture: depth });
    this.target.texture.generateMipmaps = false;
    this.inputs.texture = depth;
    this.textureInitialized = false;
    this.renderCounter = 0;
    this.lastRenderedCasterCount = -1;
  }

  /** Allocate & clear the depth attachment once if shadows are disabled before first render. */
  ensureInitialized(renderer: THREE.WebGLRenderer): void {
    if (this.disposed || this.textureInitialized) return;
    const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    const scissorTest = renderer.getScissorTest(), autoClear = renderer.autoClear;
    try {
      renderer.autoClear = true;
      renderer.setRenderTarget(this.target);
      renderer.setScissorTest(false);
      renderer.clear(true, true, false);
      this.textureInitialized = true;
    } finally {
      renderer.autoClear = autoClear;
      renderer.setRenderTarget(target, face, mip);
      renderer.setScissorTest(scissorTest);
    }
  }

  constructor() {
    if (contract.cascades !== 1 || contract.normal_bias !== 0 || contract.soft_quality !== 2)
      throw new Error('Source Grave shadow settings require a new adapter');
    const depth = new THREE.DepthTexture(contract.resolution, contract.resolution, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    depth.generateMipmaps = false;
    this.target = new THREE.WebGLRenderTarget(contract.resolution, contract.resolution, { depthTexture: depth });
    this.target.texture.generateMipmaps = false;
    const fadeNear = (1 - contract.border) ** 2 * contract.distance ** 2;
    const fadeScale = 1 / (contract.distance ** 2 - fadeNear);
    this.inputs = {
      texture: depth, matrices: Array.from({ length: 5 }, () => new THREE.Matrix4().set(0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0)),
      params: new THREE.Vector4(0, contract.soft_quality, fadeScale, -fadeNear * fadeScale),
    };
    // Unity's reversed-Z min(w,z) is forward GL max(-w,z). Applying the
    // source world-space bias before projection preserves both conventions.
    // Eligible source field casters have no alpha clip/vertex displacement;
    // Three's original skinning chunks deform their borrowed source skeletons.
    this.material.onBeforeCompile = shader => {
      shader.uniforms.graveShadowBias = this.bias;
      shader.uniforms.graveLightDirection = { value: this.direction };
      shader.vertexShader = 'uniform float graveShadowBias;\nuniform vec3 graveLightDirection;\n' +
        shader.vertexShader.replace('#include <project_vertex>', `
          vec4 graveWorld = modelMatrix * vec4(transformed, 1.0);
          graveWorld.xyz += graveLightDirection * graveShadowBias;
          vec4 mvPosition = viewMatrix * graveWorld;
          gl_Position = projectionMatrix * mvPosition;
          gl_Position.z = max(-gl_Position.w, gl_Position.z);
        `);
    };
    this.material.customProgramCacheKey = () => 'source-grave-shadow-depth-normal0-v1';
  }

  /** Eligibility is identity/path based, never inferred from mesh names. */
  static fieldCasters(field: THREE.Object3D | null | undefined): THREE.Mesh[] {
    if (!field) return [];
    const key = `${field.userData.matId}_${field.userData.side}`;
    const records = (contract.field_casters as Record<string, Array<{ path: string; cast: number }>>)[key];
    if (!records) return [];
    const paths = new Set(records.filter(row => row.cast === 1).map(row => row.path));
    const result: THREE.Mesh[] = [];
    field.traverse(node => {
      if (!paths.has(node.userData.animationPath)) return;
      const visual = node.userData.visualObject as THREE.Object3D | undefined;
      visual?.traverse(object => {
        if ((object as THREE.Mesh).isMesh) result.push(object as THREE.Mesh);
      });
    });
    return result;
  }

  get casterCount(): number { return this.proxies.size; }

  render(renderer: THREE.WebGLRenderer, view: THREE.PerspectiveCamera, casters: THREE.Mesh[], enabled = true, gpu?: DuelGpuProfile): void {
    if (this.disposed) throw new Error('Grave shadow map has been disposed');
    if (!this.enabled) {
      this.inputs.params.x = 0;
      return;
    }
    view.updateWorldMatrix(true, false);
    const visible = this._visibleSet;
    visible.clear();
    const visibleList = this._visibleList;
    visibleList.length = 0;
    for (let i = 0; i < casters.length; i++) {
      const mesh = casters[i];
      if (visible.has(mesh)) continue;
      const skin = mesh as THREE.SkinnedMesh;
      if (skin.isSkinnedMesh && !skin.skeleton?.bones.length) continue;
      let isVis = true;
      for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
        if (!node.visible) { isVis = false; break; }
      }
      if (isVis) {
        visible.add(mesh);
        visibleList.push(mesh);
      }
    }
    const castersChanged = this.renderInterval > 1 && (visibleList.length !== this.lastRenderedCasterCount ||
      visibleList.some(mesh => this.proxies.get(mesh)?.geometry !== mesh.geometry));
    if (this.renderInterval > 1 && !castersChanged && this.renderCounter++ % this.renderInterval !== 0) {
      this.inputs.params.x = enabled ? contract.strength : 0;
      return;
    }
    this.lastRenderedCasterCount = -1; // Retry immediately if fit or drawing fails.
    for (const [mesh, proxy] of this.proxies) if (!visible.has(mesh)) {
      this.scene.remove(proxy); this.proxies.delete(mesh);
    }
    for (let i = 0; i < visibleList.length; i++) {
      const mesh = visibleList[i];
      mesh.updateWorldMatrix(true, false);
      let proxy = this.proxies.get(mesh);
      if (!proxy) {
        proxy = (mesh as THREE.SkinnedMesh).isSkinnedMesh
          ? new THREE.SkinnedMesh(mesh.geometry, this.material) : new THREE.Mesh(mesh.geometry, this.material);
        proxy.matrixAutoUpdate = false; proxy.frustumCulled = false;
        this.scene.add(proxy); this.proxies.set(mesh, proxy);
      }
      proxy.geometry = mesh.geometry;
      proxy.matrix.copy(mesh.matrixWorld);
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        const source = mesh as THREE.SkinnedMesh, skin = proxy as THREE.SkinnedMesh;
        skin.skeleton = source.skeleton; skin.bindMode = source.bindMode;
        skin.bindMatrix.copy(source.bindMatrix); skin.bindMatrixInverse.copy(source.bindMatrixInverse);
      }
    }
    this.fit(view, visibleList);
    const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    const viewport = renderer.getViewport(this._viewport), scissor = renderer.getScissor(this._scissor);
    const scissorTest = renderer.getScissorTest(), autoClear = renderer.autoClear;
    try {
      renderer.autoClear = true;
      renderer.setRenderTarget(this.target);
      renderer.setScissorTest(false);
      // Always clear, including an empty map after the last caster disappears.
      renderer.clear(true, true, false);
      this.textureInitialized = true;
      if (gpu) gpu.measure('shadow', () => renderer.render(this.scene, this.camera));
      else renderer.render(this.scene, this.camera);
      this.lastRenderedCasterCount = visibleList.length;
      this.inputs.params.x = enabled ? contract.strength : 0;
    } finally {
      renderer.autoClear = autoClear;
      renderer.setRenderTarget(target, face, mip);
      renderer.setViewport(viewport); renderer.setScissor(scissor); renderer.setScissorTest(scissorTest);
    }
  }

  private pushFitPoint(px: number, py: number, pz: number): THREE.Vector3 {
    let pt = this._fitPoints[this._fitPointCount];
    if (!pt) {
      pt = new THREE.Vector3();
      this._fitPoints[this._fitPointCount] = pt;
    }
    this._fitPointCount++;
    return pt.set(px, py, pz);
  }

  private fit(view: THREE.PerspectiveCamera, casters: THREE.Mesh[]): void {
    const distance = Math.min(contract.distance, view.far);
    const origin = view.getWorldPosition(this._origin);
    this._fitPointCount = 0;
    for (const depthZ of [view.near, distance]) {
      const ratio = depthZ / view.far;
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        this.pushFitPoint(x, y, 1).unproject(view).sub(origin).multiplyScalar(ratio).add(origin);
      }
    }
    for (let i = 0; i < casters.length; i++) {
      const mesh = casters[i];
      const skinBoundsFn = (mesh.userData.sourceShadowBounds ?? mesh.userData.sourceSkinningBounds) as (() => THREE.Box3) | undefined;
      if (skinBoundsFn) {
        const box = skinBoundsFn();
        if (finiteBox(box)) {
          const { min, max } = box;
          this.pushFitPoint(min.x, min.y, min.z); this.pushFitPoint(min.x, min.y, max.z);
          this.pushFitPoint(min.x, max.y, min.z); this.pushFitPoint(min.x, max.y, max.z);
          this.pushFitPoint(max.x, min.y, min.z); this.pushFitPoint(max.x, min.y, max.z);
          this.pushFitPoint(max.x, max.y, min.z); this.pushFitPoint(max.x, max.y, max.z);
        }
        continue;
      }
      // Retain the exact vertex-derived world box while geometry and world pose
      // are unchanged. CPU-skinned geometry invalidates it through position.version.
      const position = mesh.geometry.getAttribute('position');
      const version = position instanceof THREE.InterleavedBufferAttribute ? position.data.version : position?.version;
      const cacheable = position && !mesh.children.length && !(mesh as THREE.SkinnedMesh).isSkinnedMesh
        && !mesh.morphTargetInfluences?.length;
      let entry = cacheable ? this.bounds.get(mesh) : undefined;
      if (!entry || entry.geometry !== mesh.geometry || entry.position !== position
        || entry.version !== version || !entry.matrix.equals(mesh.matrixWorld)) {
        entry = { geometry: mesh.geometry, position, version: version ?? -1,
          matrix: mesh.matrixWorld.clone(), box: new THREE.Box3().setFromObject(mesh, true) };
        if (cacheable) this.bounds.set(mesh, entry);
      }
      const box = entry.box;
      if (!finiteBox(box)) continue;
      const { min, max } = box;
      this.pushFitPoint(min.x, min.y, min.z); this.pushFitPoint(min.x, min.y, max.z);
      this.pushFitPoint(min.x, max.y, min.z); this.pushFitPoint(min.x, max.y, max.z);
      this.pushFitPoint(max.x, min.y, min.z); this.pushFitPoint(max.x, min.y, max.z);
      this.pushFitPoint(max.x, max.y, min.z); this.pushFitPoint(max.x, max.y, max.z);
    }
    this._bounds.makeEmpty();
    for (let i = 0; i < this._fitPointCount; i++) this._bounds.expandByPoint(this._fitPoints[i]);
    const center = this._bounds.getCenter(this._center);
    const radius = this._bounds.getSize(this._size).length() / 2;
    this.camera.position.copy(center).addScaledVector(this.direction, radius + contract.near_plane);
    this.camera.lookAt(center); this.camera.updateMatrixWorld(true);
    this._lightBounds.makeEmpty();
    for (let i = 0; i < this._fitPointCount; i++) {
      this._lightBounds.expandByPoint(this._point.copy(this._fitPoints[i]).applyMatrix4(this.camera.matrixWorldInverse));
    }
    const lightBounds = this._lightBounds;
    // Conservative square fit and one texel guard, snapped to prevent crawling.
    const size = Math.max(1e-6, lightBounds.max.x-lightBounds.min.x, lightBounds.max.y-lightBounds.min.y);
    const texel = size / (this.resolution - 2);
    const cx = Math.round((lightBounds.min.x+lightBounds.max.x)/2/texel)*texel;
    const cy = Math.round((lightBounds.min.y+lightBounds.max.y)/2/texel)*texel;
    const half = texel * this.resolution / 2;
    this.camera.left = cx-half; this.camera.right = cx+half;
    this.camera.bottom = cy-half; this.camera.top = cy+half;
    this.camera.near = contract.near_plane;
    this.camera.far = Math.max(this.camera.near*2, -lightBounds.min.z + contract.near_plane);
    this.camera.updateProjectionMatrix();
    this.bias.value = -contract.depth_bias * texel * 2.5; // URP medium soft bias, normal=0.
    this.inputs.matrices[0].copy(this._textureTransform).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._visibleList.length = 0; this._visibleSet.clear(); this.inputs.params.x = 0;
    this.proxies.clear(); this.scene.clear(); this.material.dispose(); this.target.dispose(); this.releaseRetired();
  }
}

function finiteBox({ min, max }: THREE.Box3) {
  return Number.isFinite(max.x - min.x) && Number.isFinite(max.y - min.y) && Number.isFinite(max.z - min.z)
    && max.x >= min.x && max.y >= min.y && max.z >= min.z;
}
