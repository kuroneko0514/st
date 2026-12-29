import * as THREE from 'three';

// Original Mat012 grass DepthOnly: same deformed position/UV graph as Forward,
// sample the source texture alpha, discard < 0.5, then write fragment depth.
const PLANT_FORM = 'd2e5eaefb70f195505452a915219b8c42719f4e56a113f1ed965af875c5b4845';
type FieldDepthMaterial = THREE.ShaderMaterial | THREE.MeshDepthMaterial;
const depthMaterials = new WeakMap<THREE.Material, FieldDepthMaterial>();

function cacheDepth(base: THREE.Material, material: FieldDepthMaterial): FieldDepthMaterial {
  depthMaterials.set(base, material);
  const release = () => material.dispose();
  function forget() {
    base.removeEventListener('dispose', release);
    material.removeEventListener('dispose', forget);
    depthMaterials.delete(base);
  }
  material.addEventListener('dispose', forget);
  base.addEventListener('dispose', release);
  return material;
}

// Queue alone does not imply ZWrite. In particular Mat035's opaque fake
// lights read scene depth, while the zero-color depth masks must still write it.
export function writesFieldDepth(material: THREE.Material): boolean {
  return material.depthWrite && (!material.transparent || !material.colorWrite);
}

function needsOwnDepth(material: THREE.Material): boolean {
  if (!material) return false;
  return !writesFieldDepth(material) || !material.colorWrite ||
    !!material.userData.nativeFieldDepth || material.userData.sourceNativeField === PLANT_FORM ||
    (material.alphaTest > 0 && !!(material as THREE.MeshBasicMaterial).map);
}

export function sourceFieldDepthMaterial(base: THREE.Material): FieldDepthMaterial | null {
  if (!needsOwnDepth(base)) return null;
  const cached = depthMaterials.get(base);
  if (writesFieldDepth(base) && base.userData.nativeFieldDepth) {
    const forward = base as THREE.ShaderMaterial;
    if (cached instanceof THREE.ShaderMaterial && cached.uniforms === forward.uniforms) return cached;
    cached?.dispose();
    // Share the live Animator/time values. Cutouts execute the original discard
    // graph. These variants never sample the active depth or opaque attachment.
    const depth = new THREE.ShaderMaterial({
      glslVersion: forward.glslVersion,
      vertexShader: forward.vertexShader,
      fragmentShader: base.userData.nativeFieldDepth === 'cutout'
        ? forward.fragmentShader : 'out vec4 depthOutput; void main(){depthOutput=vec4(0.0);}',
      uniforms: forward.uniforms, defines: forward.defines,
      side: base.side, depthTest: base.depthTest, depthFunc: base.depthFunc,
      colorWrite: false, depthWrite: true, toneMapped: false,
    });
    depth.defaultAttributeValues = forward.defaultAttributeValues;
    return cacheDepth(base, depth);
  }
  if (!writesFieldDepth(base) || base.userData.sourceNativeField !== PLANT_FORM) {
    // Same-queue arrays can contain a non-writing group. Never replace it
    // with the solid override, or discard the other groups on that mesh.
    const source = base as THREE.MeshBasicMaterial;
    const map = base.alphaTest > 0 ? source.map ?? null : null;
    const alphaMap = base.alphaTest > 0 ? source.alphaMap ?? null : null;
    const depth = cached instanceof THREE.MeshDepthMaterial ? cached : new THREE.MeshDepthMaterial();
    if (depth !== cached) {
      cached?.dispose();
      cacheDepth(base, depth);
    }
    if (depth.map !== map || depth.alphaMap !== alphaMap || depth.side !== base.side) depth.needsUpdate = true;
    depth.map = map;
    depth.alphaMap = alphaMap;
    depth.opacity = base.opacity;
    depth.alphaTest = base.alphaTest;
    depth.side = base.side;
    depth.depthFunc = base.depthFunc;
    depth.depthTest = base.depthTest;
    depth.visible = base.visible && writesFieldDepth(base);
    depth.depthWrite = base.depthWrite;
    depth.colorWrite = false;
    return depth;
  }
  const forward = base as THREE.ShaderMaterial;
  const texture = forward.uniforms?.nativePixelTexture100;
  if (cached instanceof THREE.MeshDepthMaterial) cached.dispose();
  const plant = cached instanceof THREE.ShaderMaterial ? cached : undefined;
  if (plant && plant.uniforms.sourcePlantDepthMap !== texture) plant.dispose();
  if (!texture?.value?.isTexture) return null;
  if (plant?.uniforms.sourcePlantDepthMap === texture) return plant;
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: forward.vertexShader,
    fragmentShader: `uniform sampler2D sourcePlantDepthMap;
      in vec4 native_INTERP_0;
      out vec4 depthOutput;
      void main(){
        if(textureLod(sourcePlantDepthMap,native_INTERP_0.xy,0.0).a<0.5)discard;
        depthOutput=vec4(gl_FragCoord.z);
      }`,
    uniforms: { ...forward.uniforms, sourcePlantDepthMap: texture },
    defines: { ...forward.defines },
    side: THREE.FrontSide,
    depthTest: true,
    depthWrite: true,
    depthFunc: THREE.LessEqualDepth,
    colorWrite: false,
    toneMapped: false,
  });
  material.defaultAttributeValues = forward.defaultAttributeValues;
  material.userData.sourceDepthPass = 'Mat012 grass / DepthOnly';
  return cacheDepth(base, material);
}

/** Keep the original cutout graph in the scene-depth texture used by water/fog. */
export function renderSourceFieldDepth(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  fallback: THREE.Material,
): void {
  if (!renderer || !scene || !camera || !fallback) return;
  const gl = renderer.getContext?.();
  if (gl?.isContextLost?.()) return;
  const surface = renderer.getRenderTarget?.() ?? renderer.domElement;
  if (surface && (!Number.isFinite(surface.width) || surface.width <= 0 ||
      !Number.isFinite(surface.height) || surface.height <= 0)) return;
  const previousOverride = scene.overrideMaterial;
  const originals: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
  try {
    let specialDepth = false;
    scene.traverseVisible(object => {
      if (specialDepth) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) specialDepth = Array.isArray(mesh.material)
        ? mesh.material.some(needsOwnDepth)
        : needsOwnDepth(mesh.material);
    });
    if (!specialDepth) {
      scene.overrideMaterial = fallback;
      renderer.render(scene, camera);
      return;
    }
    scene.overrideMaterial = null;
    scene.traverseVisible(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      originals.push([mesh, mesh.material]);
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(material => sourceFieldDepthMaterial(material) ?? fallback)
        : (sourceFieldDepthMaterial(mesh.material) ?? fallback);
    });
    renderer.render(scene, camera);
  } finally {
    for (const [mesh, material] of originals) mesh.material = material;
    scene.overrideMaterial = previousOverride;
  }
}
