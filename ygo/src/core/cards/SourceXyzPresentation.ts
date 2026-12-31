import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

/** GameCard.Move's original XYZ material Timeline and Overlay In/Out attachments. */
export class SourceXyzPresentation {
  get ready() {
    return Promise.allSettled([this.library.load(), this.inLibrary.load()]).then(results => {
      const failure = results.find(result => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
      return undefined;
    });
  }
  private effects: Array<{ view: CardModelView; elapsed: number; life: number; cardId?: string }> = [];
  private incoming: Array<{ position: THREE.Vector3; elapsed: number; duration: number }> = [];
  readonly inLibrary: CardModelLibrary;
  constructor(
    private library: CardModelLibrary,
    private parent: THREE.Object3D,
    private inputs: () => SourceGraveSceneInputs,
  ) {
    this.inLibrary = new CardModelLibrary(library.base.replace(/\/xyz$/, '/xyz-in'), library.io, 1, 'xyz-in.json.gz');
  }
  material(card: DuelCardInput, position: THREE.Vector3, face?: THREE.Texture) {
    const view = this.library.create('XYZTrailFieldCard01', this.inputs());
    this.parent.add(view.group);
    view.group.position.copy(position);
    view.group.rotation.y = (card.position! & 12) ? Math.PI / 2 : card.controller === 0 ? 0 : Math.PI;
    if (face) view.setFace(face);
    this.effects.push({ view, elapsed: 0, life: view.prefab.duration, cardId: card.id });
  }
  out(model: CardModelView) {
    const view = this.library.create('fxp_bff_overlay_out_001', this.inputs());
    this.parent.add(view.group);
    view.root.position.copy(model.root.position);
    this.effects.push({ view, elapsed: 0, life: 3 });
    const trail = this.library.create('fxp_bff_overlay_trail_001', this.inputs());
    model.root.add(trail.group);
    // Unity's trail is destroyed together with the moving card model.
    this.effects.push({ view: trail, elapsed: 0, life: Infinity });
  }
  /** Original Overlay In attaches the same trail, then sounds/spawns at move completion. */
  in(model: CardModelView, target: THREE.Vector3, duration: number) {
    const trail = this.library.create('fxp_bff_overlay_trail_001', this.inputs());
    model.root.add(trail.group);
    this.effects.push({ view: trail, elapsed: 0, life: Infinity });
    this.incoming.push({ position: target.clone(), elapsed: 0, duration });
  }
  setFace(id: string, texture: THREE.Texture) {
    for (const effect of this.effects) if (effect.cardId === id) effect.view.setFace(texture);
  }
  update(delta: number, camera: THREE.Camera) {
    for (const effect of [...this.effects]) {
      effect.elapsed += delta;
      let attached = false;
      for (let node: THREE.Object3D | null = effect.view.group; node; node = node.parent)
        if (node === this.parent) attached = true;
      if (effect.elapsed >= effect.life || !attached) {
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      } else effect.view.update(delta, camera, this.inputs());
    }
    for (const incoming of [...this.incoming]) {
      incoming.elapsed += delta;
      if (incoming.elapsed < incoming.duration - 1e-10) continue;
      const view = this.inLibrary.create('fxp_bff_overlay_in_001', this.inputs());
      this.parent.add(view.group);
      view.group.position.copy(incoming.position);
      this.effects.push({ view, elapsed: 0, life: 3 });
      void fieldSoundPlayer.playSound('SE_CARD_XYZ_IN', 1, undefined, { scaled: true });
      this.incoming.splice(this.incoming.indexOf(incoming), 1);
    }
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const effect of this.effects) effect.view.updateScene(scene);
  }
  get renderObjects() { return this.effects.flatMap(effect => effect.view.renderObjects); }
  get requiresSceneDepth() { return this.effects.some(effect => effect.view.requiresSceneDepth); }
  inspect() {
    return this.effects.map(({ view, elapsed, life, cardId }) => ({
      name: view.name, elapsed, life, cardId, position: view.group.position.toArray(),
      root: view.root.position.toArray(), parent: view.group.parent?.name,
      particles: view.particles.map(p => p.inspect()),
      faceTextures: view.front.flatMap(m => Object.values(m.uniforms)
        .filter(u => u.value?.isTexture).map(u => u.value.uuid)),
    }));
  }
  clear() {
    for (const effect of this.effects) effect.view.dispose();
    this.effects = [];
    this.incoming = [];
  }
  dispose() {
    this.clear();
    this.library.dispose();
    this.inLibrary.dispose();
  }
}
