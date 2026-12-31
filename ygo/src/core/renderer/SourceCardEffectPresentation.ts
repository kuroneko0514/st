import { deferredResource } from '../resources/DeferredResource';
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { applyRestoredSpriteScalers, restoredCinematicInputs } from './SourceRestoredSpriteScaler';

export interface SourceCardEffectResolution {
  chain: number;
  activationCode: number;
  card: { code: number; controller: number; disabled?: boolean };
  negatedInChain: boolean;
  disabledInChain: boolean;
  currentChainDisabled: boolean;
  negated: boolean;
  enabled: boolean;
  targetPosition?: THREE.Vector3;
}
type Entry = {
  name: string; sound: string; position?: THREE.Vector3; rotation: number;
  delay: number; age: number; life: number; view?: CardModelView; shaken: boolean;
  library: CardModelLibrary;
};

export const originalCardEffectCodes = [5318639, 12580477, 53129443, 72302403, 83764718, 32807846] as const;

/** DuelBGManager.ShowCardEffectAnimation's two verified original card Timelines.
 * Chain identities, target models and disabled state belong to the ordered duel. */
export class SourceCardEffectPresentation {
  readonly ready: Promise<void>;
  onShake?: (heavy: boolean) => void;
  onNegate?: (resolution: SourceCardEffectResolution) => void;
  get animating() { return this.entries.length > 0 || this.pending.length > 0; }
  private entries: Entry[] = [];
  private pending: Array<{ delay: number; run: () => void }> = [];
  private history: Array<{ name: string; time: number; position?: number[]; rotation?: number }> = [];
  private elapsed = 0;
  private epoch = 0;
  private disposed = false;
  constructor(
    private parent: THREE.Object3D,
    private sceneInputs: () => SourceGraveSceneInputs,
    readonly library: CardModelLibrary,
    private restoredLibrary?: CardModelLibrary,
  ) { this.ready = deferredResource(() => library.load()); }
  private inputs() { return restoredCinematicInputs(this.sceneInputs()); }
  get renderObjects() { return this.entries.flatMap(e => e.view?.renderObjects ?? []); }
  get requiresSceneColor() {
    return this.entries.some(({view}) => view && [
      ...view.materials, ...view.particles.map(p=>p.sourceMaterial), ...view.trails.flatMap(t=>Array.isArray(t.mesh.material)?t.mesh.material:[t.mesh.material]),
    ].some(material=>material.userData.requiresSceneColor));
  }
  get requiresSceneDepth() { return this.entries.some(e => e.view?.requiresSceneDepth); }
  resolve(resolution: SourceCardEffectResolution, startDelay = 0) {
    if (this.disposed) return 0;
    if (!Number.isFinite(startDelay) || startDelay < 0) startDelay = 0;
    const { card } = resolution;
    if (!(originalCardEffectCodes as readonly number[]).includes(resolution.activationCode) || card.code !== resolution.activationCode) return 0;
    if (resolution.negatedInChain || resolution.disabledInChain) return 0;
    if (resolution.currentChainDisabled || resolution.negated || card.disabled) {
      const run = () => {
        this.history.push({ name: 'AnimationNegate', time: this.elapsed });
        this.onNegate?.(resolution);
      };
      if (startDelay) this.pending.push({ delay: startDelay, run }); else run();
      return 1; // GameCard.AnimationNegate's existing action / WaitAsync.
    }
    if (!resolution.enabled || card.code === 5318639 && !resolution.targetPosition) return 0;
    // Reborn's source loader renames Ef04842 to Ef83764718 at runtime. The
    // restored package retains its serialized identity and records that alias.
    const [name, sound] = card.code === 5318639 ? ['Ef04909_OP', 'SE_EV_CYCLONE']
      : card.code === 12580477 ? [card.controller === 0 ? 'Ef04343_Far' : 'Ef04343_Near', 'SE_EV_RAIGEKI']
      : card.code === 53129443 ? ['Ef04342', 'SE_EV_BLACKHOLE']
      : card.code === 72302403 ? [card.controller === 0 ? 'Ef04354' : 'Ef04354Op', 'SE_EV_GOFUKEN']
      : card.code === 83764718 ? ['Ef04842', 'SE_EV_MONSTER_REBORN'] : ['Ef05328', 'SE_EV_039_NORMAL'];
    const library = this.restoredLibrary?.document.prefabs[name] ? this.restoredLibrary : this.library;
    const entry: Entry = { name, sound, library,
      position: resolution.targetPosition?.clone(), rotation: card.code === 5318639 && card.controller !== 0 ? Math.PI : 0,
      delay: startDelay, age: 0, life: library.document.prefabs[name].duration, shaken: false };
    this.entries.push(entry);
    if (!startDelay) this.begin(entry);
    return entry.life;
  }
  private begin(entry: Entry) {
    try {
      entry.view = entry.library.create(entry.name, this.inputs());
      if (entry.position) entry.view.root.position.copy(entry.position);
      if (entry.rotation) entry.view.root.rotation.y = entry.rotation;
      this.parent.add(entry.view.group);
      const epoch = this.epoch;
      void fieldSoundPlayer.playSound(entry.sound, 1, () => !this.disposed && epoch === this.epoch, { scaled: true });
      this.history.push({ name: entry.name, time: this.elapsed, position: entry.view.root.position.toArray(), rotation: entry.view.root.rotation.y });
    } catch (error) {
      const index = this.entries.indexOf(entry);
      if (index >= 0) this.entries.splice(index, 1);
      entry.view?.dispose();
      throw error;
    }
  }
  update(dt: number, camera: () => THREE.Camera) {
    if (this.disposed || !Number.isFinite(dt) || dt < 0) return;
    const epoch = this.epoch;
    this.elapsed += dt;
    for (const task of [...this.pending]) {
      task.delay -= dt;
      if (task.delay <= 1e-9) { this.pending.splice(this.pending.indexOf(task), 1); task.run(); }
      if (epoch !== this.epoch) return;
    }
    for (const entry of [...this.entries]) {
      const active = Math.max(0, dt - Math.max(0, entry.delay));
      entry.delay -= dt;
      if (!entry.view && entry.delay <= 1e-9) this.begin(entry);
      if (!entry.view) continue;
      entry.age += active;
      entry.view.update(active, camera(), this.inputs());
      const currentCamera = camera();
      if (currentCamera instanceof THREE.PerspectiveCamera || currentCamera instanceof THREE.OrthographicCamera)
        applyRestoredSpriteScalers(entry.view, currentCamera, this.parent);
      if (entry.name.startsWith('Ef04343_') && !entry.shaken && entry.age >= .4 - 1e-9) {
        entry.shaken = true; this.onShake?.(true);
        if (epoch !== this.epoch) return;
        this.history.push({ name: 'ShakeCameraHeavy', time: this.elapsed });
      }
      if (entry.age >= entry.life - 1e-9) {
        entry.view.dispose(); this.entries.splice(this.entries.indexOf(entry), 1);
      }
    }
  }
  inspect() {
    return { active: this.entries.map(e => ({ name: e.name, age: e.age, delay: Math.max(0, e.delay), duration: e.life,
      position: e.view?.root.position.toArray() ?? e.position?.toArray(), rotation: e.rotation,
      renderers: e.view?.meshes.length, deferred: e.view?.deferred, shaken: e.shaken })),
      pending: this.pending.length, history: this.history.slice(-32) };
  }
  clear() {
    this.epoch++;
    for (const entry of this.entries) entry.view?.dispose();
    this.entries = []; this.pending = [];
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.clear(); this.library.dispose();
  }
}
