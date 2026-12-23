import * as THREE from 'three';
import type { CardModelView } from './CardModelLibrary';

/** Literal GameCard.AnimationLandShake: world Y bounce and absolute tilt. */
export class SourceCardLandShake {
  elapsed = 0;
  readonly delay: number;
  readonly duration: number;
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly direction: THREE.Vector3;
  private readonly bounces: number[];
  constructor(readonly view: CardModelView, summoner: THREE.Vector3, readonly level: 1 | 2) {
    const root = view.root;
    this.position = root.position.clone();
    this.rotation = root.quaternion.clone();
    this.delay = Math.max(0, summoner.distanceTo(this.position) - 8.6) * 0.01;
    this.direction = summoner.clone().sub(this.position).normalize().setY(0);
    this.bounces = level === 2 ? [0.4, 0.2, 0.133, 0.133, 0.067, 0.067] : [0.2, 0.133, 0.133, 0.067];
    this.duration = this.delay + this.bounces.reduce((sum, duration) => sum + duration, 0);
  }
  get finished() { return this.elapsed >= this.duration; }
  sample() {
    let time = this.elapsed - this.delay;
    if (time < 0) return;
    const root = this.view.root;
    root.position.copy(this.position);
    root.quaternion.copy(this.rotation);
    for (const [i, duration] of this.bounces.entries()) {
      if (time >= duration) { time -= duration; continue; }
      const decay = 0.7 ** i,
        height = (this.level === 2 ? 5 : 3) * decay,
        angle = (this.level === 2 ? 50 : 10) * decay,
        direction = this.direction.clone().multiplyScalar(i % 2 === 0 ? 1 : -1),
        axis = direction.cross(new THREE.Vector3(0, 1, 0)).normalize(),
        rotation = new THREE.Quaternion().setFromAxisAngle(axis, angle * Math.PI / 180),
        ascending = time < duration / 2,
        phase = ascending ? time / (duration / 2) : (time - duration / 2) / (duration / 2),
        amount = ascending ? 1 - (1 - phase) ** 2 : 1 - phase ** 2;
      root.position.y += height * amount;
      root.quaternion.slerpQuaternions(this.rotation, rotation, amount);
      return;
    }
  }
  update(delta: number) { this.elapsed += delta; this.sample(); }
  restore() { this.view.root.position.copy(this.position); this.view.root.quaternion.copy(this.rotation); }
  inspect() {
    return { level: this.level, delay: this.delay, elapsed: this.elapsed, duration: this.duration,
      originalPosition: this.position.toArray(), direction: this.direction.toArray() };
  }
}
