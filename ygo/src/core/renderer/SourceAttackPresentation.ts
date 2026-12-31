import { deferredResource } from '../resources/DeferredResource';
import * as THREE from 'three';
import { CardModelLibrary, type CardModelIO, type CardModelView } from '../cards/CardModelLibrary';
import { SourceAttackState } from '../duel/SourceAttackState';
import type { NativeState } from '../duel/NativeDuelClient';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { fieldBgmPlayer } from '../audio/FieldBgmPlayer';
import { graveSceneInputs, sourceFramebufferSize, createSourceGraveMainLight, createDisabledGraveShadow } from './GraveSceneInputs';
import contract from '../../../assets/attack-presentation/contract.json' with { type: 'json' };

type Event = NonNullable<NativeState['fieldEvents']>[number];
type Banner = { view: CardModelView; age: number; time: number; tweenTime: number; life: number; ending: boolean };
const spriteColorHashes = [2526845255, 4215373228, 2334886179, 304273561];

/** DuelMessage.Attack and DuelFinalBlow's original orthographic ScreenEffects. */
export class SourceAttackPresentation {
  readonly state = new SourceAttackState();
  readonly library: CardModelLibrary;
  readonly ready: Promise<void>;
  private scene = new THREE.Scene();
  private root = new THREE.Group();
  private camera = new THREE.OrthographicCamera();
  private viewport = new THREE.Vector2(1280, 720);
  private framebuffer = new THREE.Vector2(1280, 720);
  private light = createSourceGraveMainLight();
  private shadow = createDisabledGraveShadow();
  get animating() { return this.banners.length > 0; }
  private banners: Banner[] = [];
  private elapsed = 0;
  private epoch = 0;
  private disposed = false;
  constructor(base: string, io: CardModelIO) {
    this.library = new CardModelLibrary(base, io, 2, 'attack.json.gz');
    this.root.scale.z = -1;
    this.scene.add(this.root);
    this.ready = deferredResource(() => this.library.load().then(() => {
      if (this.disposed) return;
      const effect = this.library.document.prefabs.DuelDirectAtk00.screen_effect!, source = contract.DuelDirectAtk00.camera;
      this.camera.near = source.near; this.camera.far = source.far;
      this.camera.position.set(effect.cameraPosition.x, effect.cameraPosition.y, -effect.cameraPosition.z);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        effect.cameraAngle.x * Math.PI / 180, effect.cameraAngle.y * Math.PI / 180, effect.cameraAngle.z * Math.PI / 180, 'YXZ'));
      this.camera.quaternion.set(-q.x, -q.y, q.z, q.w);
      this.resize();
    }));
  }
  private resize() {
    const size = this.library.document.prefabs.DuelDirectAtk00.screen_effect!.camera2DSize;
    this.camera.left = -size * this.viewport.x / this.viewport.y; this.camera.right = -this.camera.left;
    this.camera.top = size; this.camera.bottom = -size;
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
  }
  private inputs() { return graveSceneInputs(this.camera, this.light, this.elapsed, this.framebuffer, this.shadow); }
  private add(name: 'DuelDirectAtk00' | 'DuelFinalBlow') {
    const view = this.library.create(name, this.inputs());
    const banner = { view, age: 0, time: 0, tweenTime: 0, life: name === 'DuelDirectAtk00' ? 1 : Infinity, ending: false };
    try {
      this.tweens(banner);
      this.root.add(view.group);
      this.banners.push(banner);
    } catch (error) {
      view.dispose();
      throw error;
    }
  }
  private remove(banner: Banner) {
    banner.view.dispose(); this.banners.splice(this.banners.indexOf(banner), 1);
  }
  event(event: Event) {
    if (this.disposed) return;
    const plan = this.state.event(event);
    if (plan.hideFinal) for (const banner of this.banners) if (banner.view.name === 'DuelFinalBlow') {
      // DuelFinalBlow.Destroy: StopLoop then Object.Destroy(gameObject, .5f).
      banner.ending = true; banner.life = Math.min(banner.life, banner.age + .5);
    }
    if (plan.climax) fieldBgmPlayer.playBgmClimax();
    if (plan.direct) {
      this.add('DuelDirectAtk00');
      const epoch = this.epoch;
      void fieldSoundPlayer.playSound('SE_DA_TEXT', 1, () => !this.disposed && epoch === this.epoch, { scaled: true });
    }
    if (plan.finalBlow) {
      // ShowDuelFinalBlowText destroys a previous instance before instantiating.
      for (const banner of [...this.banners]) if (banner.view.name === 'DuelFinalBlow') this.remove(banner);
      this.add('DuelFinalBlow');
    }
  }
  private tweens(banner: Banner) {
    const tweens = contract[banner.view.name as keyof typeof contract].tweens;
    for (const tween of tweens) {
      // The two PositionTo nodes have Transform, while the original component
      // requires RectTransform. Do not invent a local-position execution path.
      if (tween.kind !== 'TweenSpriteColor') continue;
      const t = tween.tree as unknown as { duration: number; from: Record<string, number>; to: Record<string, number> };
      // Original enabled SpriteColor: linear, PingPongLoop, no delay, recursive.
      const fraction = banner.tweenTime / t.duration % 2, progress = fraction <= 1 ? fraction : 2 - fraction;
      const node = banner.view.objects.get(tween.node)!;
      node.traverse(child => {
        const setters = child.userData.sourceSpriteSetters as Map<number, (value: number) => void> | undefined;
        if (setters) for (const [i, component] of ['r', 'g', 'b', 'a'].entries())
          setters.get(spriteColorHashes[i])!(t.from[component] + (t.to[component] - t.from[component]) * progress);
      });
    }
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt < 0) return;
    this.elapsed += dt;
    for (const banner of [...this.banners]) {
      banner.age += dt;
      if (banner.age >= banner.life - 1e-9) { this.remove(banner); continue; }
      banner.tweenTime += Math.min(dt, .05); // Tween.Update's FRAMERATE_LIMIT.
      let remaining = dt;
      while (remaining > 1e-10) {
        const step = Math.min(remaining, 1 / 60); remaining -= step;
        banner.time += step;
        banner.view.update(step, this.camera, this.inputs());
        const loop = contract[banner.view.name as keyof typeof contract].loops[0];
        // LoopMixerBehaviour.PrepareFrame uses its original .02-second margin.
        if (!banner.ending && loop && banner.time > loop.start + loop.duration - .02) {
          banner.time = loop.start; banner.view.seek(banner.time);
        }
      }
      this.tweens(banner);
    }
  }
  render(renderer: THREE.WebGLRenderer) {
    if (!this.banners.length) return;
    sourceFramebufferSize(renderer, this.framebuffer);
    renderer.getSize(this.viewport); this.resize();
    for (const banner of this.banners) banner.view.updateScene(this.inputs());
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.clearDepth(); renderer.render(this.scene, this.camera); }
    finally { renderer.autoClear = autoClear; }
  }
  inspect() {
    return {
      state: this.state.inspect(),
      active: this.banners.map(b => ({ name: b.view.name, age: b.age, time: b.time, life: b.life, ending: b.ending,
        sprites: b.view.prefab.sprites?.length, deferred: b.view.deferred })),
      camera: { left: this.camera.left, right: this.camera.right, top: this.camera.top, bottom: this.camera.bottom,
        ortho: this.inputs().vectors.unity_OrthoParams.toArray() },
    };
  }
  clear() {
    this.epoch++;
    for (const banner of [...this.banners]) this.remove(banner);
    this.state.clear();
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.clear(); this.library.dispose(); this.shadow.dispose();
  }
}
