import * as THREE from 'three';
import { sourceCardEase, sourceCardCubicOut, sourceCardEuler } from './SourceCardMotion';
import type { CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';

export type SourceCardActionKind = 'activate' | 'negate' | 'battle' | 'confirm' | 'confirmDeck' | 'target';
export interface SourceBattleAction {
  target: THREE.Vector3;
  attack: number;
}
/** Literal GameCard.AnimationActivate / AnimationNegate and DuelMessage.Battle tweens. */
export class SourceCardAction {
  elapsed = 0;
  previewStop?: number;
  readonly duration: number;
  private poses = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>();
  private monochrome: Array<{ material: THREE.ShaderMaterial; uniform: string }> = [];
  private battleStart = new THREE.Vector3();
  private battleToParent = new THREE.Matrix4();
  private battleParentInverse = new THREE.Quaternion();
  constructor(
    readonly view: CardModelView,
    readonly card: DuelCardInput,
    readonly kind: SourceCardActionKind,
    readonly temporary: boolean,
    readonly battle?: SourceBattleAction,
    readonly confirmationOrder = 0,
  ) {
    this.duration =
      kind === 'battle'
        ? battle!.attack < 2000
          ? 1
          : 1.25
        : kind === 'target'
          ? 0.49
          : kind === 'confirmDeck'
            ? 1
            : kind === 'confirm' || kind === 'negate'
              ? 1
              : 1.1;
    for (const node of [view.root, ...['CardPlane', 'Pivot', 'Offset', 'Turn'].map(n => view.node(n))])
      this.poses.set(node, { p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
    if (kind === 'battle') {
      const frame = view.root.parent!,
        plane = view.node('CardPlane');
      frame.updateWorldMatrix(true, true);
      this.battleStart.copy(frame.worldToLocal(plane.getWorldPosition(new THREE.Vector3())));
      this.battleToParent.copy(plane.parent!.matrixWorld).invert().multiply(frame.matrixWorld);
      const parentInFrame = new THREE.Matrix4().copy(frame.matrixWorld).invert().multiply(plane.parent!.matrixWorld);
      this.battleParentInverse.setFromRotationMatrix(parentInFrame).invert();
    }
    for (const material of view.front) {
      const uniform = material.userData.sourcePropertyUniforms?._Monochrome;
      if (uniform) this.monochrome.push({ material, uniform });
    }
    this.sample();
  }
  get finished() {
    return this.elapsed >= this.duration;
  }
  private restore() {
    for (const [node, pose] of this.poses) {
      node.position.copy(pose.p);
      node.quaternion.copy(pose.q);
      node.scale.copy(pose.s);
    }
  }
  sample() {
    this.restore();
    const t = this.elapsed;
    if (this.kind === 'target') return;
    if (this.kind === 'confirm' || this.kind === 'confirmDeck') {
      const deck = this.kind === 'confirmDeck',
        offset = this.view.node(deck ? 'Turn' : 'Offset'),
        turn = this.view.node('Turn'),
        pose = this.poses.get(offset)!;
      if (deck) {
        const stack = 0.1 * (this.confirmationOrder + 1);
        const height =
          t < 0.1
            ? THREE.MathUtils.lerp(pose.p.y, 2, sourceCardEase(t / 0.1))
            : t < 0.2
              ? THREE.MathUtils.lerp(2, stack, sourceCardEase((t - 0.1) / 0.1))
              : t < 0.8
                ? stack
                : t < 0.9
                  ? THREE.MathUtils.lerp(stack, 2, sourceCardEase((t - 0.8) / 0.1))
                  : THREE.MathUtils.lerp(2, pose.p.y, sourceCardEase((t - 0.9) / 0.1));
        offset.position.y = height;
      } else {
        const target = new THREE.Vector3(0, 2, [16, 32].includes(this.card.location) ? 0 : 3),
          amount = t < 0.1 ? sourceCardEase(t / 0.1) : t < 0.9 ? 1 : 1 - sourceCardEase((t - 0.9) / 0.1);
        offset.position.lerpVectors(pose.p, target, amount);
      }
      const amount =
        t < 0.1
          ? sourceCardEase(t / 0.1)
          : t < (deck ? 0.8 : 0.9)
            ? 1
            : 1 - sourceCardEase((t - (deck ? 0.8 : 0.9)) / 0.1);
      turn.quaternion.slerpQuaternions(this.poses.get(turn)!.q, new THREE.Quaternion(), amount);
      return;
    }
    if (this.kind === 'battle') {
      const high = this.battle!.attack >= 2000,
        wind = high ? 0.5 : 0.3,
        strike = high ? 0.15 : 0.1,
        hit = wind + strike;
      const start = this.battleStart,
        target = this.battle!.target,
        v = target.clone().sub(start).setY(0);
      const back = start
          .clone()
          .add(new THREE.Vector3(0, 10, 0))
          .addScaledVector(v, high ? -0.4 : -0.3),
        end = start.clone().lerp(target, 0.8);
      const inOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
      const position = new THREE.Vector3();
      if (t < wind) position.lerpVectors(start, back, inOutCubic(THREE.MathUtils.clamp(t / wind, 0, 1)));
      else if (t < hit)
        position.lerpVectors(back, end, 1 - Math.cos((THREE.MathUtils.clamp((t - wind) / strike, 0, 1) * Math.PI) / 2));
      else if (t < hit + 0.3) position.copy(end);
      else position.lerpVectors(end, start, THREE.MathUtils.clamp((t - hit - 0.3) / 0.3, 0, 1) ** 2);
      const plane = this.view.node('CardPlane'),
        origin = this.poses.get(plane)!.q;
      plane.position.copy(position.applyMatrix4(this.battleToParent));
      const yaw = ((Math.atan2(v.x, v.z) * 180) / Math.PI + 360) % 360,
        tilt = yaw < 180 ? -1 : 1;
      const originBoard = this.battleParentInverse.clone().invert().multiply(origin);
      const euler = new THREE.Euler().setFromQuaternion(originBoard, 'YXZ');
      const initial = [euler.x, euler.y, euler.z].map(v => (v * 180) / Math.PI);
      const raised = [high ? 45 : 0, yaw, tilt * (high ? 30 : 20)],
        forward = [0, yaw, 0];
      // DORotate(Fast) interpolates each shortest Euler delta; quaternion
      // slerp follows a different wind-up path when several axes change.
      const rotate = (from: number[], to: number[], amount: number) => {
        const angles = from.map((a, i) => {
          const delta = (((to[i] - a) % 360) + 360) % 360;
          return a + (delta > 180 ? delta - 360 : delta) * amount;
        });
        plane.quaternion.setFromEuler(sourceCardEuler(angles)).premultiply(this.battleParentInverse);
      };
      if (t < wind) rotate(initial, raised, inOutCubic(THREE.MathUtils.clamp(t / wind, 0, 1)));
      else if (t < hit)
        rotate(
          raised,
          forward,
          high ? sourceCardEase((t - wind) / strike) : 1 - Math.cos((((t - wind) / strike) * Math.PI) / 2),
        );
      else if (t < hit + 0.3) rotate(forward, forward, 1);
      else rotate(forward, initial, THREE.MathUtils.clamp((t - hit - 0.3) / 0.3, 0, 1) ** 2);
      return;
    }
    const negate = this.kind === 'negate',
      up = negate ? 0.1 : 0.2,
      hold = 0.7,
      down = 0.2;
    const progress =
      t < up
        ? negate
          ? sourceCardEase(t / up)
          : sourceCardCubicOut(t / up)
        : t < up + hold
          ? 1
          : 1 - sourceCardEase((t - up - hold) / down);
    const offset = this.view.node('Offset'),
      pivot = this.view.node('Pivot'),
      hand = this.card.location === 2,
      pile = [16, 32].includes(this.card.location);
    const holdProgress = (negate || hand ? sourceCardEase : sourceCardCubicOut)((t - up) / hold);
    const height = hand ? 1 : pile ? (negate ? 0 : 5) : [1, 64].includes(this.card.location) ? 5 : 10;
    const drift = hand ? (negate ? 0.2 : 0.1) : negate ? 0 : height * 0.1;
    const base = pile ? (negate ? -2 : -1) : 0;
    const tween = (start: number, first: number, last: number) =>
      t < up
        ? THREE.MathUtils.lerp(start, first, progress)
        : t < up + hold
          ? THREE.MathUtils.lerp(first, last, holdProgress)
          : THREE.MathUtils.lerp(start, last, progress);
    offset.position.y = tween(base, height, height + drift);
    if (hand) {
      offset.position.z = tween(0, 5, negate ? 5.5 : 5.1);
      offset.quaternion.slerpQuaternions(this.poses.get(offset)!.q, new THREE.Quaternion(), progress);
      pivot.quaternion.slerpQuaternions(this.poses.get(pivot)!.q, new THREE.Quaternion(), progress);
      this.view
        .node('Turn')
        .quaternion.slerpQuaternions(this.poses.get(this.view.node('Turn'))!.q, new THREE.Quaternion(), progress);
    }
    const targetScale = hand ? (negate ? 1.2 : 1.1) : 1;
    const scaleProgress =
      hand && t < up + hold ? (negate ? sourceCardEase : sourceCardCubicOut)(t / (negate ? 0.2 : 0.15)) : progress;
    if (pile) offset.scale.setScalar(THREE.MathUtils.lerp(0.5, targetScale, progress));
    else
      pivot.scale.lerpVectors(
        this.poses.get(pivot)!.s,
        new THREE.Vector3(targetScale, targetScale, targetScale),
        scaleProgress,
      );
    if (negate)
      for (const m of this.monochrome)
        m.material.uniforms[m.uniform].value = THREE.MathUtils.lerp(this.view.monochromeBase, 1, progress);
  }
  update(dt: number) {
    this.elapsed = Math.min(this.duration, this.previewStop ?? Infinity, this.elapsed + dt);
    this.sample();
  }
  restorePose() {
    this.restore();
    for (const m of this.monochrome) m.material.uniforms[m.uniform].value = this.view.monochromeBase;
  }
}
