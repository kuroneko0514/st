import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';

type Vector = { x: number; y: number; z: number };
export interface SourceCinematicParentConstraint {
  object: string;
  node: string;
  source: string;
  tree: {
    m_Enabled: number; m_Active: boolean; m_Weight: number;
    m_Sources: Array<{ weight: number }>;
    m_TranslationOffsets: Vector[]; m_RotationOffsets: Vector[];
    m_AffectTranslationX: boolean; m_AffectTranslationY: boolean; m_AffectTranslationZ: boolean;
    m_AffectRotationX: boolean; m_AffectRotationY: boolean; m_AffectRotationZ: boolean;
  };
}

/** Original native ParentConstraint single-source/weight1 leaf. Offsets use the
 * source rotation, independently of source scale; Unity Euler order is YXZ. */
export function sourceParentConstraintTarget(position: THREE.Vector3, rotation: THREE.Quaternion,
  translationOffset: Vector, rotationOffset: Vector) {
  return {
    position: new THREE.Vector3(translationOffset.x, translationOffset.y, translationOffset.z)
      .applyQuaternion(rotation).add(position),
    rotation: rotation.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(
      rotationOffset.x * Math.PI / 180, rotationOffset.y * Math.PI / 180, rotationOffset.z * Math.PI / 180, 'YXZ'))),
  };
}

/** The two original Obelisk hand fire followers, evaluated after source pose and
 * before particle simulation. sourceWorld excludes the Web board's X reflection. */
export class SourceCinematicConstraints {
  private readonly constraints: Array<{ target: THREE.Object3D; source: THREE.Object3D;
    translation: Vector; rotation: Vector }> = [];
  constructor(view: CardModelView, private readonly sourceWorld: THREE.Object3D) {
    if (view.name !== 'Attack_m04998Punch') throw Error('Unadapted cinematic constraints: ' + view.name);
    const descriptions = (view.prefab as typeof view.prefab & {
      parent_constraints: SourceCinematicParentConstraint[];
    }).parent_constraints;
    if (descriptions?.length !== 2) throw Error('Missing original Obelisk parent constraints');
    for (const description of descriptions) {
      const tree = description.tree, target = view.objects.get(description.node)!;
      if (!['BoundaryFire', 'BoundaryFireLocal'].includes(target.name) ||
        !tree.m_Enabled || !tree.m_Active || tree.m_Weight !== 1 || tree.m_Sources.length !== 1 || tree.m_Sources[0].weight !== 1 ||
        ![tree.m_AffectTranslationX, tree.m_AffectTranslationY, tree.m_AffectTranslationZ,
          tree.m_AffectRotationX, tree.m_AffectRotationY, tree.m_AffectRotationZ].every(Boolean))
        throw Error('Unadapted original Obelisk parent constraint profile');
      this.constraints.push({ target, source: view.objects.get(description.source)!,
        translation: tree.m_TranslationOffsets[0], rotation: tree.m_RotationOffsets[0] });
    }
  }
  private worldRotation(object: THREE.Object3D): THREE.Quaternion {
    const chain: THREE.Object3D[] = [];
    for (let node: THREE.Object3D | null = object; node !== this.sourceWorld; node = node.parent) {
      if (!node) throw Error('Original constraint leaves its source world');
      chain.push(node);
    }
    // Transform.rotation composes quaternions; extracting a quaternion from a
    // sheared/nonuniform matrix would incorrectly incorporate the source scale.
    const rotation = new THREE.Quaternion();
    for (const node of chain.reverse()) rotation.multiply(node.quaternion);
    return rotation;
  }
  update(): void {
    this.sourceWorld.updateWorldMatrix(true, true);
    const inverseWorld = this.sourceWorld.matrixWorld.clone().invert();
    for (const constraint of this.constraints) {
      const { target, source } = constraint;
      const desired = sourceParentConstraintTarget(source.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverseWorld),
        this.worldRotation(source), constraint.translation, constraint.rotation);
      const parentMatrix = inverseWorld.clone().multiply(target.parent!.matrixWorld).invert();
      target.position.copy(desired.position).applyMatrix4(parentMatrix);
      target.quaternion.copy(this.worldRotation(target.parent!).invert().multiply(desired.rotation));
      target.updateMatrixWorld(true);
    }
  }
  inspect() { return this.constraints.map(c => ({ name: c.target.name,
    position: c.target.position.toArray(), rotation: c.target.quaternion.toArray() })); }
}
