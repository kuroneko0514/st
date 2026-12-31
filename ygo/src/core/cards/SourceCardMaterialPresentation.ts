import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

/** GameCard.Move Material: the departing hand/field card's own Timeline.
 * Central summon choreography and the actual card flight keep their owners. */
export function sourceMaterialDeparture(card: { location: number; type?: number }, to: number, reason: number) {
  if (!(card.location & 14) || card.location & 128 || to & 12 || !(reason & 8)) return;
  if (reason & 0x100000) return { name: 'RitualTrailFieldCard01', sound: 'SE_SUMMON_RITUAL_MATERIAL' };
  if (reason & 0x40000) return { name: 'FusionTrailFieldCard01', sound: 'SE_SUMMON_FUS_MATERIAL' };
  if (reason & 0x80000) return { name: (card.type ?? 0) & 0x1000 ? 'Synchro00TrailFieldCard01' : 'Synchro01TrailFieldCard01', sound: 'SE_SUMMON_SYNC_MATERIAL' };
  if (reason & 0x10000000) return { name: 'LinkTrailFieldCard01', sound: 'SE_SUMMON_LINK_MATERIAL' };
  return undefined;
}

export class SourceCardMaterialPresentation {
  get ready() { return this.library.load(); }
  private effects: Array<{ view: CardModelView; elapsed: number; life: number; cardId: string }> = [];
  private epoch = 0;
  constructor(readonly library: CardModelLibrary, private parent: THREE.Object3D, private inputs: () => SourceGraveSceneInputs) {
  }
  material(card: DuelCardInput & { type?: number }, position: THREE.Vector3, face: THREE.Texture | undefined, reason: number, to = 16) {
    const plan = sourceMaterialDeparture(card, to, reason);
    if (!plan) return false;
    const view = this.library.create(plan.name, this.inputs());
    this.parent.add(view.group);
    view.group.position.copy(position);
    const angle = card.controller === 0 ? (card.position! & 3 ? 0 : 270) : (card.position! & 3 ? 180 : 90);
    view.group.rotation.y = angle * Math.PI / 180;
    if (face) view.setFace(face);
    this.effects.push({ view, elapsed: 0, life: view.prefab.duration, cardId: card.id });
    const epoch = this.epoch;
    void fieldSoundPlayer.playSound(plan.sound, 1, () => this.epoch === epoch, { scaled: true });
    return true;
  }
  setFace(id: string, texture: THREE.Texture) {
    for (const effect of this.effects) if (effect.cardId === id) effect.view.setFace(texture);
  }
  update(delta: number, camera: THREE.Camera) {
    for (const effect of [...this.effects]) {
      effect.elapsed += delta;
      if (effect.elapsed >= effect.life) {
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      } else effect.view.update(delta, camera, this.inputs());
    }
  }
  updateScene(scene: SourceGraveSceneInputs) { for (const effect of this.effects) effect.view.updateScene(scene); }
  get renderObjects() { return this.effects.flatMap(effect => effect.view.renderObjects); }
  get requiresSceneDepth() { return this.effects.some(effect => effect.view.requiresSceneDepth); }
  inspect() {
    return this.effects.map(({ view, elapsed, life, cardId }) => ({ name: view.name, elapsed, life, cardId,
      position: view.group.position.toArray(), rotation: view.group.rotation.toArray(),
      particles: view.particles.map(p => p.inspect()), deferred: view.deferred }));
  }
  clear() { this.epoch++; for (const effect of this.effects) effect.view.dispose(); this.effects = []; }
  dispose() { this.clear(); this.library.dispose(); }
}
