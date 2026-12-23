import * as THREE from 'three';

/** Use the renderer's WebGL2 bone-texture path; preserve unusual layouts on CPU. */
export function sourceSkinMesh(geometry: THREE.BufferGeometry, materials: THREE.Material[], gpu = true): THREE.Mesh {
  const indices = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight');
  const supported = indices && indices.itemSize >= 1 && indices.itemSize <= 4 && !indices.normalized && !weights?.normalized
    && materials.every(m => m.userData.sourceGpuProgram || !(m as THREE.ShaderMaterial).isShaderMaterial);
  return gpu && supported ? new THREE.SkinnedMesh(geometry, materials) : new THREE.Mesh(geometry, materials);
}

export function bindSourceSkeleton(mesh: THREE.SkinnedMesh, bones: THREE.Object3D[], inverses: THREE.Matrix4[]) {
  const indices = mesh.geometry.getAttribute('skinIndex'), source = mesh.geometry.getAttribute('skinWeight');
  if (!bones.length || (inverses.length && bones.length !== inverses.length))
    throw new Error('Invalid source skeleton size');
  for (let i = 0; i < bones.length; i++) {
    if (!bones[i]?.isObject3D || (inverses.length && !inverses[i]?.elements.every(Number.isFinite)))
      throw new Error('Invalid source skeleton transform');
  }
  if (!indices || !Number.isInteger(indices.count) || indices.itemSize < 1 || indices.itemSize > 4 ||
      (mesh.geometry.hasAttribute('position') && indices.count !== mesh.geometry.getAttribute('position').count))
    throw new Error('Invalid source skin indices');
  // Preserve the original missing-weight stream (1,0,0,0), including short channels.
  const weights = new Float32Array(indices.count * 4);
  const boneIndices = new Float32Array(indices.count * 4);
  for (let i = 0; i < indices.count; i++) for (let b = 0; b < indices.itemSize; b++) {
    const weight = source ? (b < source.itemSize ? source.getComponent(i, b) : 0) : b === 0 ? 1 : 0;
    const index = indices.getComponent(i, b);
    if (!Number.isFinite(weight) || (weight && (!Number.isInteger(index) || index < 0 || index >= bones.length)))
      throw new Error('Invalid source skin influence');
    weights[i * 4 + b] = weight;
    // The shader fetches all four matrices, including unused channels.
    boneIndices[i * 4 + b] = weight ? index : 0;
  }
  mesh.geometry.setAttribute('skinIndex', new THREE.Float32BufferAttribute(boneIndices, 4));
  mesh.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  // Authored nodes already carry the skeleton's world transforms. No hierarchy rewrite.
  mesh.bind(new THREE.Skeleton(bones as THREE.Bone[], inverses), new THREE.Matrix4());
}

export const sourceSkinningDeclarations = '#include <skinning_pars_vertex>\n';
/** Adapt only the native vertex inputs. The audited native program stays byte-for-byte intact. */
export function sourceSkinningVertex(tangent: boolean) {
  return `
    #ifdef USE_SKINNING
      vec3 transformed=position, objectNormal=normal;
      #ifdef USE_TANGENT
        vec3 objectTangent=tangent.xyz;
      #endif
      #include <skinbase_vertex>
      #include <skinning_vertex>
      #include <skinnormal_vertex>
      ${tangent ? 'vec4 sourceSkinnedTangent=vec4((skinMatrix*vec4(sourceTangent.xyz,0.0)).xyz,sourceTangent.w);' : ''}
      #define position transformed
      #define normal objectNormal
      ${tangent ? '#define sourceTangent sourceSkinnedTangent' : ''}
    #endif
  `;
}
