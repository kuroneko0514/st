import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

/** GameCard.Move's location-zero Token branches, including its delayed model reveal. */
export class SourceCardToken {
  get ready() { return this.library.load(); }
  private effects: Array<{ view: CardModelView; elapsed: number; life: number; cardId: string; model?: CardModelView }> = [];
  constructor(
    readonly library: CardModelLibrary,
    private parent: THREE.Object3D,
    private inputs: () => SourceGraveSceneInputs,
  ) {}

  in(card: DuelCardInput, model: CardModelView, face?: THREE.Texture) {
    const view = this.spawn('SummonToken01', card, model.root.position, 2);
    if (face) view.setFace(face);
    model.group.visible = false;
    this.effects.at(-1)!.model = model;
    void fieldSoundPlayer.playSound('SE_CARD_TOKEN_SUMMON', 1, undefined, { scaled: true });
    return .5;
  }
  out(card: DuelCardInput, model: CardModelView) {
    this.spawn('fxp_bff_tokese_001', card, model.root.position, 3);
    model.dispose();
    void fieldSoundPlayer.playSound('SE_CARD_TOKEN_BREAK', 1, undefined, { scaled: true });
    return .2;
  }
  private spawn(name: string, card: DuelCardInput, position: THREE.Vector3, life: number) {
    const view = this.library.create(name, this.inputs());
    this.parent.add(view.group);
    view.group.position.copy(position);
    // GetEffectRotaion includes facing and attack/defense, including Token Out's target GPS.
    view.group.rotation.y = ((card.position ?? 1) & 3 ? card.controller === 0 ? 0 : 180 : card.controller === 0 ? 270 : 90) * Math.PI / 180;
    this.effects.push({ view, elapsed: 0, life, cardId: card.id });
    return view;
  }
  setFace(id: string, texture: THREE.Texture) {
    for (const effect of this.effects) if (effect.cardId === id && effect.view.name === 'SummonToken01') effect.view.setFace(texture);
  }
  update(delta: number, camera: THREE.Camera) {
    for (const effect of [...this.effects]) {
      effect.elapsed += delta;
      if (effect.model && effect.elapsed >= 1.25) {
        if (effect.model.group.parent) effect.model.group.visible = true;
        effect.model = undefined;
      }
      if (effect.elapsed >= effect.life) {
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      } else effect.view.update(delta, camera, this.inputs());
    }
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const effect of this.effects) effect.view.updateScene(scene);
  }
  get renderObjects() { return this.effects.flatMap(effect => effect.view.renderObjects); }
  get requiresSceneDepth() { return this.effects.some(effect => effect.view.requiresSceneDepth); }
  inspect() {
    return this.effects.map(({ view, elapsed, life, cardId, model }) => ({
      name: view.name, elapsed, life, cardId, revealing: !!model,
      position: view.group.position.toArray(), rotation: view.group.rotation.toArray(),
      particles: view.particles.map(p => p.inspect()),
    }));
  }
  clear() {
    for (const effect of this.effects) {
      if (effect.model?.group.parent) effect.model.group.visible = true;
      effect.view.dispose();
    }
    this.effects = [];
  }
  dispose() { this.clear(); this.library.dispose(); }
}
