import * as THREE from 'three';
import { bindCardTexture, CardModelLibrary, cardSceneInputs, type CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';
import { bindSourceClip, type DamageClip } from '../animation/DamageAnimationPlayer';
import shuffleSource from '../../../assets/duel-presentation/deck-shuffle.json' with { type: 'json' };
import { sourceGraveProgram, updateSourceGraveScene } from '../renderer/SourceGraveMaterial';

/** Literal InitializeDeckModel / ShowAllDeckModelsAsync / ResizeDeckModel. */
export class SourceDeckPiles {
  private loading?: Promise<void>;
  private views: Array<{ controller: number; location: number; count: number; view: CardModelView }> = [];
  private cards: readonly DuelCardInput[] = [];
  private disposed = false;
  private entrance = -1;
  private faceTextures = new Map<string, THREE.Texture>();
  private topMaterials = new Map<number, { id: string; texture: THREE.Texture; material: THREE.ShaderMaterial }>();
  private backMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private shuffles = new Map<number, { time: number; idle: ReturnType<typeof bindSourceClip>; shuffle: ReturnType<typeof bindSourceClip> }>();
  constructor(
    private parent: THREE.Object3D,
    private inputs: () => SourceGraveSceneInputs,
    readonly library: CardModelLibrary,
    private frontMaterial?: (card: DuelCardInput) => THREE.ShaderMaterial,
  ) {}
  get ready(): Promise<void> {
    const { library, parent, inputs } = this;
    return this.loading ??= library.load().then(() => {
      if (this.disposed) return;
      for (const [controller, location, x, z, yaw] of [
        [0, 1, 26.6, -23.5, -20],
        [0, 64, -26.6, -23.5, 20],
        [1, 1, -26.6, 23.5, 160],
        [1, 64, 26.6, 23.5, -160],
      ]) {
        const view = library.create('DuelDeckAppearance', inputs());
        this.views.push({ controller, location, count: 0, view });
        view.samplePose(view.prefab.duration);
        view.root.position.set(x, 1.5, z);
        view.root.rotation.y = (yaw * Math.PI) / 180;
        view.element('DeckSetOffset').visible = false;
        view.element('CardShuffleTop').visible = true;
        parent.add(view.group);
        for (const mesh of view.meshes) if (mesh.name.includes('back')) this.backMaterials.set(mesh, mesh.material);
        if (location === 1) this.shuffles.set(controller, { time: .5,
          idle: bindSourceClip(view.group, shuffleSource.clips.idle as DamageClip),
          shuffle: bindSourceClip(view.group, shuffleSource.clips.shuffle as DamageClip) });
      }
      this.sync();
    }).catch(error => {
      this.releaseViews();
      this.loading = undefined;
      throw error;
    });
  }
  setCards(cards: readonly DuelCardInput[]) {
    this.cards = cards;
    const extra = new Set(cards.filter(card => card.location === 64 && card.code).map(card => card.id));
    for (const id of this.faceTextures.keys()) if (!extra.has(id)) this.faceTextures.delete(id);
    this.sync();
  }
  setFace(card: DuelCardInput, texture: THREE.Texture) { this.faceTextures.set(card.id, texture); this.syncTop(); }
  setProtector(controller: number, apply: (view: CardModelView) => void) {
    for (const pile of this.views.filter(p => p.controller === controller)) {
      const backs = pile.view.meshes.filter(m => this.backMaterials.has(m));
      for (const mesh of backs) mesh.material = this.backMaterials.get(mesh)!;
      apply(pile.view);
      for (const mesh of backs) this.backMaterials.set(mesh, mesh.material);
    }
    this.syncTop();
  }
  /** ShowAllDeckModelsAsync waits on the authored main-deck director. */
  showEntrance() {
    this.entrance = 0;
    for (const p of this.views) { p.view.samplePose(0); p.view.element('DeckSetOffset').visible = true; p.view.element('CardShuffleTop').visible = false; }
    this.sync();
    return this.views.find(p => p.controller === 0 && p.location === 1)!.view.prefab.duration;
  }
  shuffle(controller: number) {
    const pile = this.views.find(p => p.controller === controller && p.location === 1);
    if (!pile?.count) return 0;
    this.shuffles.get(controller)!.time = 0;
    this.update(0);
    return shuffleSource.wait;
  }
  update(delta: number) {
    if (this.entrance >= 0) {
      this.entrance += delta;
      const duration = this.views.find(p => p.controller === 0 && p.location === 1)!.view.prefab.duration;
      for (const p of this.views) p.view.samplePose(Math.min(this.entrance, p.view.prefab.duration));
      if (this.entrance >= duration) {
        this.entrance = -1;
        for (const p of this.views) { p.view.element('DeckSetOffset').visible = false; p.view.element('CardShuffleTop').visible = true; }
      }
      this.sync();
    }
    for (const shuffle of this.shuffles.values()) {
      shuffle.time = Math.min(shuffleSource.wait, shuffle.time + delta);
      if (shuffle.time < shuffleSource.wait) shuffle.shuffle.sample(Math.min(shuffle.shuffle.duration, shuffle.time * shuffleSource.speed));
      else shuffle.idle.sample(0);
    }
  }
  clearShuffles() { for (const shuffle of this.shuffles.values()) shuffle.time = shuffleSource.wait; this.update(0); }
  private sync() {
    for (const pile of this.views) {
      const count = this.cards.filter(c => c.controller === pile.controller && c.location === pile.location).length;
      pile.count = count;
      pile.view.root.visible = count > 0;
      for (const label of ['DeckSetOffset', 'CardShuffleTop'])
        pile.view.element(label).scale.set(count ? 0.9 : 0, count / 40, count ? 0.9 : 0);
      if (pile.location === 1 && !count) this.shuffles.get(pile.controller)!.time = shuffleSource.wait;
    }
    this.syncTop();
  }
  private syncTop() {
    for (const pile of this.views.filter(p => p.location === 64)) {
      const top = this.cards.find(c => c.controller === pile.controller && c.location === 64 && c.sequence === pile.count - 1);
      const texture = top?.code && ((top.position ?? 0) & 5) ? this.faceTextures.get(top.id) : undefined;
      let entry = this.topMaterials.get(pile.controller);
      if (texture && top && this.frontMaterial) {
        if (entry?.id !== top.id || entry.texture !== texture) { entry?.material.dispose(); entry = { id: top.id, texture, material: this.frontMaterial(top) }; this.topMaterials.set(pile.controller, entry); }
        const form = sourceGraveProgram(entry.material.userData.sourceShaderFormKey)!;
        const sampler = form.passes[0].stages.progFragment.textures.find(t => t.name === '_MainTex')!;
        bindCardTexture(entry.material, 'sourceTexture' + sampler.index, texture);
      }
      for (const mesh of pile.view.meshes.filter(m => m.name.includes('back')))
        mesh.material = texture && entry ? entry.material : this.backMaterials.get(mesh)!;
      if (!texture && entry) {
        entry.material.dispose();
        this.topMaterials.delete(pile.controller);
      }
    }
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const p of this.views) p.view.updateScene(scene);
    for (const entry of this.topMaterials.values()) updateSourceGraveScene(entry.material, cardSceneInputs(scene));
  }
  get renderObjects() {
    return this.views.filter(p => p.count > 0).flatMap(p => p.view.renderObjects);
  }
  hintBounds(controller: number, location: number) {
    const pile = this.views.find(p => p.controller === controller && p.location === location && p.count > 0);
    if (!pile) return null;
    // Tools.GetDeckModelTopPosition compares the four authored back transforms.
    pile.view.root.updateWorldMatrix(true, true);
    const backs = pile.view.meshes.filter(mesh => this.backMaterials.has(mesh));
    const top = backs.map(mesh => mesh.getWorldPosition(new THREE.Vector3()))
      .sort((a, b) => b.y - a.y)[0];
    return { root: pile.view.root, count: pile.count,
      top: top ? pile.view.root.worldToLocal(top) : new THREE.Vector3() };
  }
  get shadowCasters() {
    return this.views.filter(p => p.count > 0).flatMap(p => p.view.meshes.filter(m => m.castShadow));
  }
  inspect() {
    return this.views.map(p => ({
      controller: p.controller,
      location: p.location,
      count: p.count,
      position: p.view.root.position.toArray(),
      rotation: p.view.root.rotation.y,
      scale: p.view.element('CardShuffleTop').scale.toArray(),
      shuffle: p.location === 1 && this.shuffles.get(p.controller)!.time < shuffleSource.wait,
      entrance: this.entrance,
      topFace: p.location === 64 && p.view.meshes.some(m => m.name.includes('back') && m.material === this.topMaterials.get(p.controller)?.material),
    }));
  }
  dispose() {
    this.disposed = true;
    this.cards = [];
    this.releaseViews();
    this.faceTextures.clear();
    this.library.dispose();
  }
  private releaseViews() {
    for (const p of this.views) p.view.dispose();
    this.views = [];
    this.shuffles.clear();
    for (const entry of this.topMaterials.values()) entry.material.dispose();
    this.topMaterials.clear(); this.backMaterials.clear();
  }
}
