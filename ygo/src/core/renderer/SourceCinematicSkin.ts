import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';

export interface SourceCinematicSkinDescription {
  object: string;
  node: string;
  bones: string[];
  bindposes: Record<string, number>[];
}

/** Original four-weight linear skinning. Caller supplies renderer-local
 * boneWorld * bindpose matrices; source geometry remains immutable. */
export function deformSourceWeightedGeometry(source: THREE.BufferGeometry, target: THREE.BufferGeometry,
  boneMatrices: THREE.Matrix4[]): void {
  const matrices = boneMatrices.map(matrix => matrix.elements);
  const position = source.getAttribute('position'), normal = source.getAttribute('normal');
  const tangent = source.getAttribute('sourceTangent');
  const indices = source.getAttribute('skinIndex'), weights = source.getAttribute('skinWeight');
  const out = target.getAttribute('position'), outNormal = target.getAttribute('normal');
  const outTangent = target.getAttribute('sourceTangent');
  const p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  const result = new THREE.Vector3(), resultNormal = new THREE.Vector3(), resultTangent = new THREE.Vector3();
  for (let vertex = 0; vertex < position.count; vertex++) {
    p.fromBufferAttribute(position, vertex); if (normal) n.fromBufferAttribute(normal, vertex);
    if (tangent) t.fromBufferAttribute(tangent, vertex);
    result.set(0, 0, 0); resultNormal.set(0, 0, 0); resultTangent.set(0, 0, 0);
    for (let lane = 0; lane < 4; lane++) {
      const weight = weights.array[vertex * 4 + lane]; if (!weight) continue;
      const m = matrices[indices.array[vertex * 4 + lane]];
      result.x += (m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12]) * weight;
      result.y += (m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13]) * weight;
      result.z += (m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]) * weight;
      for (let axis = 0; axis < 3; axis++) {
        if (normal) resultNormal.setComponent(axis, resultNormal.getComponent(axis) +
          (m[axis] * n.x + m[4 + axis] * n.y + m[8 + axis] * n.z) * weight);
        if (tangent) resultTangent.setComponent(axis, resultTangent.getComponent(axis) +
          (m[axis] * t.x + m[4 + axis] * t.y + m[8 + axis] * t.z) * weight);
      }
    }
    out.setXYZ(vertex, result.x, result.y, result.z);
    if (outNormal) outNormal.setXYZ(vertex, resultNormal.x, resultNormal.y, resultNormal.z);
    if (outTangent && tangent) outTangent.setXYZW(vertex, resultTangent.x, resultTangent.y, resultTangent.z, tangent.getW(vertex));
  }
  out.needsUpdate = true; if (outNormal) outNormal.needsUpdate = true;
  if (outTangent) outTangent.needsUpdate = true;
}

/** Original Obelisk hand only. The generic view owns source materials/visibility;
 * this consumer applies the original mesh weights after its source clips sample. */
export class SourceCinematicSkin {
  private readonly skins: Array<{
    mesh: THREE.Mesh;
    source: THREE.BufferGeometry;
    bones: THREE.Object3D[];
    bindposes: THREE.Matrix4[];
  }> = [];
  constructor(private readonly view: CardModelView) {
    if (!['Attack_m04998_Anim01', 'Attack_m04998_mesh01', 'Attack_m04998_Anim02',
      'Attack_m04998Punch', 'Attack_m4998_AnimOp01'].includes(view.name))
      throw Error('Unadapted cinematic skin actor: ' + view.name);
    const descriptions = (view.prefab as typeof view.prefab & { skins: SourceCinematicSkinDescription[] }).skins;
    if (!descriptions?.length) throw Error('Missing original Obelisk skin descriptions: ' + view.name);
    for (const description of descriptions) {
      const node = view.objects.get(description.node)!;
      const mesh = node.userData.visualObject as THREE.Mesh;
      const source = mesh.geometry;
      mesh.geometry = source.clone();
      mesh.frustumCulled = false;
      this.skins.push({ mesh, source,
        bones: description.bones.map(id => view.objects.get(id)!),
        bindposes: description.bindposes.map(p => new THREE.Matrix4().set(
          ...Array.from({ length: 16 }, (_, i) => p['e' + Math.floor(i / 4) + i % 4]) as Parameters<THREE.Matrix4['set']>)),
      });
    }
    this.update();
  }
  update(): void {
    this.view.group.updateWorldMatrix(true, true);
    for (const { mesh, source, bones, bindposes } of this.skins) {
      const inverse = mesh.matrixWorld.clone().invert();
      const matrices = bones.map((bone, i) => inverse.clone().multiply(bone.matrixWorld).multiply(bindposes[i]));
      deformSourceWeightedGeometry(source, mesh.geometry, matrices);
    }
  }
  inspect() { return { actor: this.view.name, skins: this.skins.length,
    bones: this.skins.map(s => s.bones.length), vertices: this.skins.map(s => s.source.getAttribute('position').count) }; }
  dispose(): void {
    for (const skin of this.skins) { skin.mesh.geometry.dispose(); skin.mesh.geometry = skin.source; }
    this.skins.length = 0;
  }
}
