import * as THREE from 'three';
import type { CardModelView } from './CardModelLibrary';
import { sourceCardEase, sourceCardEuler, sourceCardFan, sourceCardMotionContract } from './SourceCardMotion';

/** GameCard.AnimationShuffle(.15) followed by AnimationHandDefault(.15, true). */
export class SourceHandShuffle {
  private time = 0;
  private root: THREE.Vector3;
  private pivot: THREE.Vector3;
  private offset: THREE.Vector3;
  private rotations: THREE.Euler[];
  constructor(readonly view: CardModelView, private target: () => { position: THREE.Vector3; code: number; controller: number }) {
    this.root = view.root.position.clone();
    this.pivot = view.node('Pivot').position.clone();
    this.offset = view.node('Offset').position.clone();
    this.rotations = ['Offset', 'Turn'].map(n => new THREE.Euler().setFromQuaternion(view.node(n).quaternion, 'YXZ'));
  }
  get finished() { return this.time >= .3; }
  update(delta: number) {
    this.time = Math.min(.3, this.time + delta);
    const unfold = this.time >= .15, t = sourceCardEase((this.time - (unfold ? .15 : 0)) / .15),
      folded = this.root.clone().setX(0), foldedPivot = this.pivot.clone().setZ(0),
      back = sourceCardEuler([0, 0, 180]), rest = this.target(), fan = sourceCardFan(rest.position.x, rest.controller);
    this.view.root.position.lerpVectors(unfold ? folded : this.root, unfold ? rest.position : folded, t);
    this.view.node('Pivot').position.lerpVectors(unfold ? foldedPivot : this.pivot,
      unfold ? new THREE.Vector3(0, 0, fan.offset) : foldedPivot, t);
    this.view.node('Offset').position.copy(this.offset).multiplyScalar(unfold ? 1 - t : 1);
    const targets = unfold ? [sourceCardEuler([0, fan.rotation, sourceCardMotionContract.hand_angle]),
      sourceCardEuler([0, 0, rest.code === 0 ? 180 : 0])] : [sourceCardEuler([0, 0, 0]), back];
    ['Offset', 'Turn'].forEach((name, i) => {
      const from = unfold ? (i === 0 ? sourceCardEuler([0, 0, 0]) : back) : this.rotations[i], to = targets[i];
      const angle = (a: number, b: number) => {
        let distance = THREE.MathUtils.euclideanModulo(b - a, Math.PI * 2);
        if (distance > Math.PI) distance -= Math.PI * 2;
        return a + distance * t;
      };
      this.view.node(name).rotation.set(angle(from.x, to.x), angle(from.y, to.y), angle(from.z, to.z), 'YXZ');
    });
  }
}
