import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

export type CardStatusEffect = 'up' | 'down' | 'change';
/** GameCard.RefreshLabel restarts the corresponding original effect on query changes. */
export class SourceCardStatusEffects {
  get ready() { return this.library.load(); }
  private entries = new Map<CardModelView, Map<CardStatusEffect, { view: CardModelView; elapsed: number }>>();
  constructor(private library: CardModelLibrary, private inputs: () => SourceGraveSceneInputs) {
  }
  present(owner: CardModelView, kind: CardStatusEffect) {
    let entries = this.entries.get(owner);
    if (!entries) { entries = new Map(); this.entries.set(owner, entries); }
    entries.get(kind)?.view.dispose();
    const view = this.library.create(`fxp_cardparm_${kind}_001`, this.inputs());
    owner.node('Effects').add(view.group);
    entries.set(kind, { view, elapsed: 0 });
    void fieldSoundPlayer.playSound(kind === 'up' ? 'SE_BUFF_ATTACK' : kind === 'down' ? 'SE_DEBUFF_ATTACK' : 'SE_BUFF_CHANGE', 1, undefined, { scaled: true });
  }
  update(delta: number, camera: THREE.PerspectiveCamera) {
    for (const [owner, entries] of this.entries) {
      if (!owner.group.parent) { for (const e of entries.values()) e.view.dispose(); this.entries.delete(owner); continue; }
      for (const entry of entries.values()) { entry.elapsed += delta; entry.view.update(delta, camera, this.inputs()); }
    }
  }
  updateScene(scene: SourceGraveSceneInputs) { for (const entries of this.entries.values()) for (const e of entries.values()) e.view.updateScene(scene); }
  get renderObjects() { return [...this.entries.values()].flatMap(entries => [...entries.values()].flatMap(e => e.view.renderObjects)); }
  get requiresSceneDepth() { return [...this.entries.values()].some(entries => [...entries.values()].some(e => e.view.requiresSceneDepth)); }
  inspect() { return [...this.entries].flatMap(([owner, entries]) => [...entries].map(([kind, e]) => ({ owner: owner.root.userData.sourceObjectId, kind, elapsed: e.elapsed, deferred: e.view.deferred }))); }
  clear() { for (const entries of this.entries.values()) for (const e of entries.values()) e.view.dispose(); this.entries.clear(); }
  dispose() { this.clear(); this.library.dispose(); }
}
