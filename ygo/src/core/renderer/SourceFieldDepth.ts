import * as THREE from 'three';

// Original Mat012 grass DepthOnly: same deformed position/UV graph as Forward,
// sample the source texture alpha, discard < 0.5, then write fragment depth.
const PLANT_FORM = 'd2e5eaefb70f195505452a915219b8c42719f4e56a113f1ed965af875c5b4845';
const depthMaterials = new WeakMap<THREE.Material, THREE.ShaderMaterial>();

export function sourceFieldDepthMaterial(base: THREE.Material): THREE.ShaderMaterial | null {
  if (base?.userData.sourceNativeField !== PLANT_FORM) return null;
  const forward = base as THREE.ShaderMaterial;
  const texture = forward.uniforms?.nativePixelTexture100;
  const cached = depthMaterials.get(base);
  if (cached && cached.uniforms.sourcePlantDepthMap !== texture) cached.dispose();
  if (!texture?.value?.isTexture) return null;
  if (cached?.uniforms.sourcePlantDepthMap === texture) return cached;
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

function hasPlantMaterial(material: THREE.Material | THREE.Material[]): boolean {
  if (Array.isArray(material)) {
    for (let i = 0; i < material.length; i++) {
      if (material[i]?.userData.sourceNativeField === PLANT_FORM) return true;
    }
    return false;
  }
  return material?.userData.sourceNativeField === PLANT_FORM;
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
    let originalPlant = false;
    scene.traverseVisible(object => {
      if (originalPlant) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && hasPlantMaterial(mesh.material)) originalPlant = true;
    });
    if (!originalPlant) {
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
