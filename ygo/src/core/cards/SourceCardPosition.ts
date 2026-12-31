import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { sourceCardCubicOut, sourceCardCubicIn, sourceCardEase, sourceCardEuler } from './SourceCardMotion';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

const names = ['Sword1', 'Sword2', 'Defense'] as const;
type Entry = { sprites: CardModelView; elapsed: number; attack: boolean; playing: boolean };
const alpha = (entry: Entry, name: string, value: number) =>
  entry.sprites.node(name).userData.sourceSpriteSetters.get(304273561)(value);

/** The original FieldCardChangeIcon sprites and GameCard.AnimationPosition tweens. */
export class SourceCardPosition {
  get ready() { return this.library.load(); }
  private entries = new Map<CardModelView, Entry>();
  constructor(private library: CardModelLibrary, private inputs: () => SourceGraveSceneInputs) {
  }
  sync(views: CardModelView[]) {
    const current = new Set(views.filter(view => view.name === 'DuelCardModel'));
    for (const [owner, entry] of this.entries)
      if (!current.has(owner)) { this.remove(entry); this.entries.delete(owner); }
    for (const owner of current) {
      if (this.entries.has(owner)) continue;
      const sprites = this.library.create('FieldCardChangeIcon', this.inputs());
      for (const name of names)
        for (const child of [...sprites.node(name).children]) owner.node(name).add(child);
      this.entries.set(owner, { sprites, elapsed: 0, attack: true, playing: false });
    }
  }
  present(view: CardModelView, position: number) {
    const entry = this.entries.get(view)!;
    entry.elapsed = 0;
    entry.attack = !!(position & 3);
    entry.playing = true;
    if (entry.attack) {
      view.node('Sword1').quaternion.setFromEuler(sourceCardEuler([90, 0, 0]));
      view.node('Sword2').quaternion.setFromEuler(sourceCardEuler([90, 0, 0]));
    } else view.node('Defense').scale.setScalar(3);
    void fieldSoundPlayer.playSound(entry.attack ? 'SE_DISP_ATTACK' : 'SE_DISP_DEFENS', 0.6, undefined, { scaled: true });
    this.sample(view, entry);
  }
  private sample(view: CardModelView, entry: Entry) {
    const t = entry.elapsed;
    if (entry.attack) {
      const angle = t < 0.2 ? 60 * sourceCardCubicOut(t / 0.2)
        : 60 - 15 * sourceCardCubicOut((t - 0.2) / 0.15),
        opacity = t < 0.55 ? sourceCardCubicOut(t / 0.35)
          : 1 - THREE.MathUtils.clamp((t - 0.55) / 0.3, 0, 1) ** 2;
      view.node('Sword1').quaternion.setFromEuler(sourceCardEuler([90, 0, angle]));
      view.node('Sword2').quaternion.setFromEuler(sourceCardEuler([90, 0, -angle]));
      alpha(entry, 'Sword1', opacity); alpha(entry, 'Sword2', opacity);
    } else {
      view.node('Defense').scale.setScalar(3 + 0.8 * sourceCardEase(t / 0.35));
      alpha(entry, 'Defense', t < 0.55 ? sourceCardCubicOut(t / 0.3) : 1 - sourceCardCubicIn((t - 0.55) / 0.3));
    }
  }
  update(delta: number) {
    for (const [view, entry] of this.entries) {
      if (!entry.playing) continue;
      entry.elapsed += delta;
      this.sample(view, entry);
      if (entry.elapsed >= 0.85) entry.playing = false;
    }
  }
  clear() {
    for (const entry of this.entries.values()) {
      entry.playing = false;
      for (const name of names) alpha(entry, name, 0);
    }
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const entry of this.entries.values()) entry.sprites.updateScene(scene);
  }
  get renderObjects() { return [...this.entries.values()].flatMap(entry => entry.sprites.renderObjects); }
  inspect() {
    return [...this.entries].map(([view, entry]) => ({ id: view.root.userData.sourceObjectId,
      elapsed: entry.elapsed, attack: entry.attack, playing: entry.playing,
      icons: names.map(name => {
        const node = view.node(name), mesh = entry.sprites.meshes.find(mesh => mesh.parent === node)!;
        return { name, rotation: node.quaternion.toArray(), scale: node.scale.toArray(),
          alpha: (mesh.geometry.getAttribute('sourceColor') as THREE.BufferAttribute).getW(0) };
      }) }));
  }
  private remove(entry: Entry) {
    for (const mesh of entry.sprites.meshes) mesh.removeFromParent();
    entry.sprites.dispose();
  }
  dispose() {
    for (const entry of this.entries.values()) this.remove(entry);
    this.entries.clear(); this.library.dispose();
  }
}
