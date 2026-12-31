import { deferredResource } from '../resources/DeferredResource';
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import type { NativeCard } from '../duel/NativeDuelClient';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { sourceCardEuler } from '../cards/SourceCardMotion';
import contract from '../../../assets/blue-eyes-final/contract.json' with { type: 'json' };
import { applySourceRenderQueue } from './SourceRenderQueue';

export const blueEyesFinalTiming = { beam: .7, hit: 1.05, return: 2.05, complete: 2.55 } as const;
type Attack = { card: NativeCard; origin: THREE.Vector3; target: THREE.Vector3; angle: THREE.Vector3;
  time: number; beam: CardModelView; hit: CardModelView; cardSet: CardModelView; screen: CardModelView;
  beamStarted: boolean; hitStarted: boolean; cameraInverse: THREE.Matrix4 };
const cubic = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
const rotate = (a: THREE.Vector3, b: THREE.Vector3, t: number) => new THREE.Vector3(...a.toArray().map((start, i) => {
  let delta = b.getComponent(i) - start;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return start + delta * t;
}) as [number, number, number]);

/** DuelBGManager.AnimationFinalAttack_BlueEyes, in its source board frame.
 * The main camera and the real card remain owned by DuelScene/CardModelRuntime. */
export class SourceBlueEyesFinalAttack {
  readonly ready: Promise<void>;
  onCardVisibility?: (card: NativeCard, visible: boolean) => void;
  onCamera?: (offset: THREE.Vector3) => void;
  onShake?: () => void;
  private scene = new THREE.Scene();
  private root = new THREE.Group();
  private screenCarrier = new THREE.Group();
  get animating() { return !!this.attack; }
  private attack?: Attack;
  private epoch = 0;
  private disposed = false;
  private history: Array<{ name: string; time: number }> = [];
  get requiresSceneDepth() { const a = this.attack; return !!a && [a.cardSet, a.screen, a.beam, a.hit].some(v => v.requiresSceneDepth); }
  constructor(readonly library: CardModelLibrary, private field: THREE.Object3D,
    private camera: () => THREE.PerspectiveCamera, private sceneInputs: () => SourceGraveSceneInputs) {
    this.root.matrixAutoUpdate = false;
    this.screenCarrier.matrixAutoUpdate = false;
    this.root.add(this.screenCarrier); this.scene.add(this.root);
    this.ready = deferredResource(() => library.load());
  }
  private inputs() {
    const scene = this.sceneInputs();
    // Native NormalStyle's global _isFade has no assignment in MDPro3 and no
    // serialized material property: preserve Unity's zero-initialized global.
    return { ...scene, vectors: { ...scene.vectors, _isFade: new THREE.Vector4() } };
  }
  play(card: NativeCard, origin: THREE.Vector3, target: THREE.Vector3, face?: THREE.Texture, back?: THREE.Material | THREE.Material[]) {
    if (this.disposed) throw Error('Final attack disposed');
    this.clear();
    const views: CardModelView[] = [];
    try {
      const make = (name: string) => {
        this.history.push({ name, time: 0 });
        const view = this.library.create(name, this.inputs());
        views.push(view);
        return view;
      };
      const cardSet = make('AttackBlueEDummyCardSet'), screen = make('AttackBlueEyes_ScreenEffect'),
        beam = make('AttackBlueEBeam'), hit = make(card.controller === 0 ? 'fxp_hitM_fin_BlueE01_far_001' : 'fxp_hitM_fin_BlueE01_near_001');
      this.root.add(cardSet.group, hit.group); this.screenCarrier.add(screen.group);
      cardSet.root.add(beam.group); beam.group.position.set(0, 1, 0);
      beam.group.visible = false; hit.group.visible = false; hit.group.position.copy(target);
      if (face) cardSet.setFace(face);
      if (back) {
        const mesh = cardSet.meshes.find(m => m.name === 'CardModel_back__card');
        if (mesh) {
          mesh.material = (Array.isArray(back) ? back : [back]).map(material => {
            const copy = material.clone();
            cardSet.materials.push(copy);
            return copy;
          });
          applySourceRenderQueue(mesh);
        }
      }
      const sign = card.controller === 0 ? 1 : -1;
      const direction = target.clone().sub(origin.clone().add(new THREE.Vector3(0, 5, -8 * sign)));
      const yaw = THREE.MathUtils.euclideanModulo(Math.atan2(direction.x, direction.z) * 180 / Math.PI, 360);
      this.camera().updateMatrixWorld(true);
      this.attack = { card, origin: origin.clone(), target: target.clone(), angle: new THREE.Vector3(0, yaw, 0),
        time: 0, beam, hit, cardSet, screen, beamStarted: false, hitStarted: false,
        cameraInverse: this.camera().matrixWorld.clone().invert() };
      const attack = this.attack;
      this.onCardVisibility?.(card, false);
      if (this.attack !== attack) return blueEyesFinalTiming.hit;
      this.sound('SE_MONSTERATTACK_BE_01'); this.pose(this.attack);
      return blueEyesFinalTiming.hit;
    } catch (error) {
      // After publication clear also restores the hidden card and camera.
      if (this.attack) this.clear();
      else {
        for (const view of views) view.dispose();
      }
      throw error;
    }
  }
  private sound(name: string) {
    const epoch = this.epoch;
    void fieldSoundPlayer.playSound(name, 1, () => !this.disposed && epoch === this.epoch, { scaled: true });
  }
  private pose(a: Attack) {
    const t = a.time, sign = a.card.controller === 0 ? 1 : -1, base = new THREE.Vector3(0, sign === 1 ? 0 : 180, 0);
    const tilt = a.angle.clone().add(new THREE.Vector3(45, 0, a.angle.y > 0 && a.angle.y < 180 ? -60 : 60));
    const far = a.origin.clone().add(new THREE.Vector3(0, 5, -15 * sign));
    const near = a.origin.clone().add(new THREE.Vector3(0, 5, -8 * sign));
    let position: THREE.Vector3, angle: THREE.Vector3;
    if (t < .6) { const f = cubic(t / .6); position = lerp(a.origin, far, f); angle = rotate(base, tilt, f); }
    else if (t < .9) { const f = cubic((t - .6) / .3); position = lerp(far, near, f); angle = rotate(tilt, a.angle, f); }
    else if (t < blueEyesFinalTiming.return) { position = near; angle = a.angle; }
    else { const f = cubic(Math.min(1, (t - blueEyesFinalTiming.return) / .5)); position = lerp(near, a.origin, f); angle = rotate(a.angle, base, f); }
    a.cardSet.group.position.copy(position);
    a.cardSet.group.quaternion.setFromEuler(sourceCardEuler(angle.toArray()));
    const offset = new THREE.Vector3(0, 3, 8 * sign);
    const cameraProgress = t < .9 ? 0 : t < 1 ? (t - .9) / .1 : t < blueEyesFinalTiming.return ? 1
      : 1 - Math.min(1, (t - blueEyesFinalTiming.return) / .2);
    // DOTween's unqualified camera tween uses its default OutQuad ease.
    const f = t < blueEyesFinalTiming.return ? 1 - (1 - cameraProgress) ** 2 : cameraProgress ** 2;
    this.onCamera?.(offset.multiplyScalar(f));
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt < 0) return;
    const a = this.attack;
    if (!a) return;
    const before = a.time;
    a.time += dt;
    if (a.time + 1e-9 >= blueEyesFinalTiming.complete) { this.clear(); return; }
    this.pose(a);
    if (this.attack !== a) return;
    if (!a.beamStarted && a.time + 1e-9 >= blueEyesFinalTiming.beam) {
      a.beamStarted = true; a.beam.group.visible = true;
      this.history.push({ name: 'BeamStart', time: blueEyesFinalTiming.beam });
    }
    if (!a.hitStarted && a.time + 1e-9 >= blueEyesFinalTiming.hit) {
      a.hitStarted = true; a.hit.group.visible = true;
      this.history.push({ name: 'HitStart', time: blueEyesFinalTiming.hit });
      this.sound('SE_MONSTERATTACK_BE_02'); this.onShake?.();
    }
    if (this.attack !== a) return;
    a.cardSet.update(dt, this.camera(), this.inputs());
    a.screen.update(dt, this.camera(), this.inputs());
    if (a.beamStarted) a.beam.update(Math.max(0, a.time - Math.max(before, blueEyesFinalTiming.beam)), this.camera(), this.inputs());
    if (a.hitStarted) a.hit.update(Math.max(0, a.time - Math.max(before, blueEyesFinalTiming.hit)), this.camera(), this.inputs());
  }
  render(renderer: THREE.WebGLRenderer) {
    const a = this.attack;
    if (!a) return;
    this.field.updateWorldMatrix(true, false);
    this.root.matrix.copy(this.field.matrixWorld);
    const camera = this.camera(); camera.updateMatrixWorld(true);
    // ScreenEffect.SetParent(camera, true) keeps world origin, then follows the camera.
    this.screenCarrier.matrix.copy(this.field.matrixWorld).invert().multiply(camera.matrixWorld)
      .multiply(a.cameraInverse).multiply(this.field.matrixWorld);
    this.scene.updateMatrixWorld(true);
    this.scaleScreen(a, camera);
    for (const view of [a.cardSet, a.screen, a.beam, a.hit]) view.updateScene(this.inputs());
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.clearDepth(); renderer.render(this.scene, camera); }
    finally { renderer.autoClear = autoClear; }
  }
  private scaleScreen(a: Attack, camera: THREE.PerspectiveCamera) {
    // SpriteScaler.Apply, the authored FitWidthHeight path only. The camera's
    // local -Z is Unity's +Z after the scene reflection.
    const sourceCamera = this.field.matrixWorld.clone().invert().multiply(camera.matrixWorld)
      .multiply(new THREE.Matrix4().makeScale(1, 1, -1));
    const cameraPosition = new THREE.Vector3(), cameraRotation = new THREE.Quaternion(), cameraScale = new THREE.Vector3();
    sourceCamera.decompose(cameraPosition, cameraRotation, cameraScale);
    const worldPosition = camera.getWorldPosition(new THREE.Vector3()), forward = camera.getWorldDirection(new THREE.Vector3());
    for (const scaler of contract.sprite_scalers) {
      const node = a.screen.objects.get(scaler.node)!, sprite = a.screen.prefab.sprites!.find(s => s.node === scaler.node)!;
      const depth = node.getWorldPosition(new THREE.Vector3()).sub(worldPosition).dot(forward);
      const height = 2 * depth * Math.tan(camera.fov * Math.PI / 360), width = height * camera.aspect;
      const center = worldPosition.clone().addScaledVector(forward, depth);
      node.position.copy(node.parent!.worldToLocal(center));
      const sourceParent = this.field.matrixWorld.clone().invert().multiply(node.parent!.matrixWorld);
      const parentPosition = new THREE.Vector3(), parentRotation = new THREE.Quaternion(), parentScale = new THREE.Vector3();
      sourceParent.decompose(parentPosition, parentRotation, parentScale);
      node.quaternion.copy(parentRotation.invert().multiply(cameraRotation));
      node.scale.set(width / sprite.size[0] + scaler.tree.offsetScale.x,
        height / sprite.size[1] + scaler.tree.offsetScale.y, 1 + scaler.tree.offsetScale.z);
      node.updateMatrixWorld(true);
    }
  }
  inspect() {
    const a = this.attack;
    return { active: a && { time: a.time, card: a.card.code, controller: a.card.controller,
      position: a.cardSet.group.position.toArray(), rotation: a.cardSet.group.rotation.toArray(),
      beam: a.beamStarted, hit: a.hitStarted, target: a.target.toArray(),
      views: [a.cardSet, a.screen, a.beam, a.hit].map(v => ({ name: v.name, deferred: v.deferred,
        particles: v.particles.map(p => p.inspect()) })) }, history: this.history };
  }
  clear() {
    this.epoch++;
    const a = this.attack;
    this.attack = undefined;
    if (a) {
      for (const view of [a.cardSet, a.screen, a.beam, a.hit]) view.dispose();
      this.onCardVisibility?.(a.card, true); this.onCamera?.(new THREE.Vector3());
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.library.dispose();
  }
}
