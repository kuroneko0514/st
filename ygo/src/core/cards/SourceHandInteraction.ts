import * as THREE from 'three';
import type { CardModelView } from './CardModelLibrary';
import { sourceCardEase, sourceCardFan, sourceCardMotionContract } from './SourceCardMotion';
import type { DuelCardInput } from './DuelCardRuntime';
import { SourceHandLayout } from './SourceHandLayout';

type Mode = 'default' | 'hover' | 'appeal';
type Pose = { pivot: THREE.Vector3; offset: THREE.Vector3; rotation: THREE.Euler };
function pose(view: CardModelView): Pose {
  return {
    pivot: view.node('Pivot').position.clone(),
    offset: view.node('Offset').position.clone(),
    rotation: new THREE.Euler().setFromQuaternion(view.node('Offset').quaternion, 'YXZ'),
  };
}

/** GameCard.AnimationHandDefault / Hover / Appeal: local offsets, 0.1 s,
 * DOTween's default OutQuad. The card flight/action owns the model exclusively. */
export class SourceHandInteraction {
  readonly layout = new SourceHandLayout();
  private entries = new Map<
    string,
    { view: CardModelView; baseline: Pose; from: Pose; to: Pose; mode: Mode; time: number;
      card?: DuelCardInput; rootFrom?: THREE.Vector3; rootTo?: THREE.Vector3; rootTime: number }
  >();
  private hovered: string | null = null;
  private clicked: string | null = null;
  attach(id: string, view: CardModelView, card?: DuelCardInput) {
    this.detach(id);
    const baseline = pose(view);
    this.entries.set(id, { view, baseline, from: baseline, to: baseline, mode: 'default', time: 0.1,
      card: card && { ...card }, rootFrom: card && view.root.position.clone(),
      rootTo: card && view.root.position.clone(), rootTime: 0.1 });
    this.refreshLayout();
  }
  detach(id: string) {
    const entry = this.entries.get(id);
    if (entry) this.apply(entry.view, entry.baseline);
    this.entries.delete(id);
    if (this.hovered === id) this.hovered = null;
    if (this.clicked === id) this.clicked = null;
  }
  private apply(view: CardModelView, p: Pose) {
    view.node('Pivot').position.copy(p.pivot);
    view.node('Offset').position.copy(p.offset);
    view.node('Offset').rotation.copy(p.rotation);
  }
  private refresh(force = false) {
    for (const [id, e] of this.entries) {
      const mode: Mode = id === this.clicked ? 'appeal' : id === this.hovered ? 'hover' : 'default';
      if (mode === e.mode && !force) continue;
      e.mode = mode;
      e.time = 0;
      e.from = pose(e.view);
      e.to = {
        pivot: mode === 'appeal' ? new THREE.Vector3(0, 2, 3) : e.baseline.pivot.clone(),
        offset: mode === 'hover' ? new THREE.Vector3(0, 2, 1) : new THREE.Vector3(),
        rotation: mode === 'appeal' ? new THREE.Euler(0, 0, 0, 'YXZ') : e.baseline.rotation.clone(),
      };
    }
  }
  hover(id: string | null) {
    if (this.layout.pressing) return;
    this.hovered = id && this.entries.has(id) ? id : null;
    const card = this.hovered && this.entries.get(this.hovered)?.card;
    if (card) this.reveal(card.controller);
    this.refresh();
  }
  click(id: string | null): boolean {
    const next = id && this.entries.has(id) ? id : null;
    const changed = this.clicked !== next;
    this.clicked = next;
    this.refresh();
    return changed && next !== null;
  }
  clear() {
    for (const id of [...this.entries.keys()]) this.detach(id);
    this.layout.reset();
  }
  setCards(cards: DuelCardInput[], fov: number) {
    if (this.layout.setCards(cards, fov)) this.refreshLayout();
  }
  setViewport(height: number, mobile = false) {
    this.layout.setViewport(height, mobile);
    this.refreshLayout(true);
  }
  setSelectableZones(zones: string[], response?: string | null) {
    this.layout.setSelectableZones(zones, response);
    this.refreshLayout();
  }
  reveal(controller: number) {
    this.layout.reveal(controller);
    this.refreshLayout();
  }
  selectZone(zone: string) {
    this.layout.selectZone(zone);
    this.refreshLayout();
  }
  begin(card: DuelCardInput | null, x: number) {
    return this.layout.begin(card && this.entries.has(card.id) ? card : null, x);
  }
  move(x: number) {
    this.layout.move(x);
    this.refreshLayout(this.layout.isDragging);
  }
  end(x: number) {
    this.layout.move(x);
    const instant = this.layout.isDragging;
    this.layout.end(x);
    this.refreshLayout(instant);
  }
  cancel() {
    this.layout.cancel();
    this.refreshLayout(true);
  }
  reset() {
    this.layout.reset();
    this.hovered = this.clicked = null;
    this.refreshLayout(true);
  }
  private refreshLayout(instant = false) {
    if (this.layout.pressing && !this.layout.isDragging) return;
    if (this.layout.isDragging) this.hovered = this.clicked = null;
    let changed = false;
    for (const e of this.entries.values()) {
      if (!e.card) continue;
      const target = this.layout.position(e.card);
      if (!e.rootTo!.equals(target)) {
        const fan = sourceCardFan(target.x, e.card.controller);
        e.baseline.pivot.set(0, 0, fan.offset);
        e.baseline.rotation.set(0, fan.rotation * Math.PI / 180, sourceCardMotionContract.hand_angle * Math.PI / 180, 'YXZ');
        e.rootFrom!.copy(e.view.root.position);
        e.rootTo!.copy(target);
        e.rootTime = 0;
        changed = true;
      }
      if (instant) {
        e.view.root.position.copy(target);
        e.rootTime = 0.1;
      }
    }
    if (changed || instant) this.refresh(true);
    if (instant) for (const e of this.entries.values()) {
      this.apply(e.view, e.to);
      e.from = e.to;
      e.time = 0.1;
    }
  }
  update(delta: number) {
    for (const e of this.entries.values()) {
      if (e.rootFrom && e.rootTo) {
        e.rootTime = Math.min(0.1, e.rootTime + delta);
        e.view.root.position.lerpVectors(e.rootFrom, e.rootTo, sourceCardEase(e.rootTime / 0.1));
      }
      e.time = Math.min(0.1, e.time + delta);
      const t = sourceCardEase(e.time / 0.1);
      e.view.node('Pivot').position.lerpVectors(e.from.pivot, e.to.pivot, t);
      e.view.node('Offset').position.lerpVectors(e.from.offset, e.to.offset, t);
      const angle = (a: number, b: number) =>
        a + (THREE.MathUtils.euclideanModulo(b - a + Math.PI, Math.PI * 2) - Math.PI) * t;
      e.view
        .node('Offset')
        .rotation.set(
          angle(e.from.rotation.x, e.to.rotation.x),
          angle(e.from.rotation.y, e.to.rotation.y),
          angle(e.from.rotation.z, e.to.rotation.z),
          'YXZ',
        );
    }
  }
  inspect() {
    return {
      hovered: this.hovered,
      clicked: this.clicked,
      layout: this.layout.inspect(),
      cards: [...this.entries].map(([id, e]) => ({
        id,
        mode: e.mode,
        time: e.time,
        pivot: e.view.node('Pivot').position.toArray(),
        offset: e.view.node('Offset').position.toArray(),
        position: e.card ? e.view.root.position.toArray() : undefined,
      })),
    };
  }
}
