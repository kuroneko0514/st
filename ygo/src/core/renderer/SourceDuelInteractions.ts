import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import type { CardModelRuntime } from '../cards/CardModelRuntime';
import { sourceCardPosition } from '../cards/SourceCardMotion';
import { addressKey } from '../duel/NativeDuelClient';
import {
  emptyInteractionState,
  type NativeInteractionState,
  type InteractionAddress,
} from '../duel/NativeInteractionState';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { SourceDisabledPlaces } from './SourceDisabledPlaces';
import { sourcePileHintLibrary } from './SourcePileHintLibrary';

type Effect = {
  view: CardModelView;
  age: number;
  life: number;
  parent: THREE.Object3D;
  name: string;
  preview: boolean;
  highlightInHand?: boolean;
};
const key = (c: InteractionAddress) => addressKey(c);
/** Exact GameCard/PlaceSelector prefab consumers. Retains authored nodes, GPU
 * programs and particle curves; no synthetic border/pulse substitutes. */
export class SourceDuelInteractions {
  readonly ready: Promise<void>;
  private loaded = false;
  private disposed = false;
  private fault: string | null = null;
  private effects = new Map<string, Effect>();
  private state = emptyInteractionState();
  private hoverZone: { id: string; card: InteractionAddress } | null = null;
  private previousSelected = new Set<string>();
  private counterAmounts = new Map<string, number>();
  private serial = 0;
  private pushHistory: Array<{ name: string; address: string }> = [];
  private live = emptyInteractionState();
  private previewing = false;
  private handPreview: { id: string; mode: string } | null = null;
  private colourPreview: { id: string; yellow: boolean } | null = null;
  private disabledPlaces: SourceDisabledPlaces;
  readonly pileLibrary: CardModelLibrary;
  private pileBursts = new Set<number>();
  constructor(
    private parent: THREE.Object3D,
    private cards: CardModelRuntime,
    private inputs: () => SourceGraveSceneInputs,
    readonly library = new CardModelLibrary(assetURL('duel-presentation'), undefined, 15, 'interactions.json'),
  ) {
    this.disabledPlaces = new SourceDisabledPlaces(parent);
    this.pileLibrary = sourcePileHintLibrary(this.library.io);
    this.ready = Promise.all([this.library.load(), this.pileLibrary.load()])
      .then(() => {
        if (!this.disposed) this.loaded = true;
      })
      .catch(error => {
        this.fault = String(error);
        console.error('[SourceDuelInteractions]', error);
        throw error;
      });
  }
  setState(state: NativeInteractionState) {
    if (this.disposed) return;
    this.disabledPlaces.setPlaces(state.disabledPlaces);
    if (this.previewing) this.clearPreviewEffects();
    this.previewing = false;
    this.handPreview = null;
    this.colourPreview = null;
    this.live = state;
    this.applyState(state);
  }
  private applyState(state: NativeInteractionState) {
    if (state.response !== this.state.response) {
      this.pileBursts.clear();
      this.previousSelected.clear();
      this.counterAmounts.clear();
    }
    this.state = state;
    const clicked = state.inspected ? this.cards.interactionCards().find(c => key(c) === key(state.inspected!)) : null;
    this.cards.hand.click(clicked?.id ?? null);
    if (!this.loaded) return;
    const selected = new Set<string>();
    for (const p of state.places)
      if (p.selected) {
        const id = 'place:' + p.zone;
        selected.add(id);
        if (!this.previousSelected.has(id)) this.push(this.selectName(p.card, false, true), p.card);
      }
    for (const c of state.cards)
      if (c.selected && [4, 8].includes(c.card.location)) {
        const id = 'card:' + key(c.card);
        selected.add(id);
        if (!c.preselected && (!this.previousSelected.has(id) || (c.amount ?? 0) > (this.counterAmounts.get(id) ?? 0)))
          this.push('fxp_HL_Select_card_Push_001', c.card, true);
        this.counterAmounts.set(id, c.amount ?? 0);
      }
    this.previousSelected = selected;
    for (const id of this.counterAmounts.keys()) if (!selected.has(id)) this.counterAmounts.delete(id);
  }
  preview(kind: string) {
    if (this.disposed) return;
    this.clearPreviewEffects();
    this.handPreview = null;
    this.colourPreview = null;
    if (kind === 'clear') {
      this.previewing = false;
      this.applyState(this.live);
      this.cards.hand.hover(null);
      return;
    }
    this.previewing = true;
    const cards = this.cards.interactionCards(),
      hand = cards.find(c => c.location === 2 && c.controller === 0);
    const state = { ...emptyInteractionState(), response: 'interaction-preview' };
    if (['hover', 'appeal', 'default', 'blue', 'yellow', 'yellow-slanted'].includes(kind) && hand) {
      this.handPreview = {
        id: hand.id,
        mode: kind === 'yellow-slanted' ? 'default' : kind === 'blue' || kind === 'yellow' ? 'appeal' : kind,
      };
      if (kind === 'blue' || kind.startsWith('yellow')) this.colourPreview = { id: hand.id, yellow: kind !== 'blue' };
      state.inspected = ['hover', 'default', 'yellow-slanted'].includes(kind) ? null : hand;
    } else if (kind === 'yellow-field') {
      const card = cards.find(c => c.location === 4 && !!(c.position & 12)) ?? cards.find(c => c.location === 4);
      if (card) this.colourPreview = { id: card.id, yellow: true };
    } else if (kind === 'card') {
      const card = cards.find(c => c.location === 4 || c.location === 8);
      if (card) {
        state.cards = [{ card, selected: false, selectable: true }];
        state.aim = card;
      }
    } else {
      const location = kind === 'monster' ? 4 : 8;
      state.places = [kind === 'field' ? 5 : 1, ...(kind === 'field' ? [] : [2, 3])].map(sequence => {
        const card = { controller: 0, location, sequence };
        return {
          card,
          selected: false,
          zone: kind === 'field' ? 'near_field_spell' : `near_${kind === 'monster' ? 'monster' : 'spell'}_${sequence}`,
        };
      });
    }
    this.applyState(state);
  }
  private clearPreviewEffects() {
    for (const [id, e] of this.effects)
      if (e.preview) {
        e.view.dispose();
        this.effects.delete(id);
      }
  }
  previewClick(zone: string): boolean {
    if (this.disposed) return false;
    if (!this.previewing) return false;
    const state = structuredClone(this.state),
      place = state.places.find(p => p.zone === zone);
    if (place) place.selected = !place.selected;
    else
      for (const c of state.cards) {
        c.selected = !c.selected;
        c.selectable = !c.selected;
      }
    this.applyState(state);
    return true;
  }
  hover(id: string | null, card?: InteractionAddress) {
    if (this.disposed) return;
    this.hoverZone = id && card ? { id, card } : null;
  }
  private selectName(card: InteractionAddress, forCard: boolean, push = false) {
    const kind =
      forCard || (card.location === 8 && card.sequence === 5) ? 'card' : card.location === 4 ? 'mst' : 'trpmgc';
    return `fxp_HL_Select_${kind}${push ? '_Push' : ''}_001`;
  }
  private ensure(id: string, name: string, parent: THREE.Object3D, keep: Set<string>, life = Infinity, library = this.library) {
    keep.add(id);
    let e = this.effects.get(id);
    if (e && (e.name !== name || e.parent !== parent)) {
      e.view.dispose();
      this.effects.delete(id);
      e = undefined;
    }
    if (!e) {
      const view = library.create(name, this.inputs());
      if (view.deferred.length) {
        view.dispose();
        throw Error('Unsupported interaction particles: ' + name);
      }
      parent.add(view.group);
      e = { view, age: 0, life, parent, name, preview: this.previewing };
      this.effects.set(id, e);
    }
    return e.view;
  }
  private position(view: CardModelView, card: InteractionAddress, forCard = false, scaleSpell = true) {
    view.root.position.copy(
      sourceCardPosition({ ...card, controller: card.controller as 0 | 1, code: 0, id: 'zone' }, 1, 30),
    );
    if (scaleSpell && card.location === 8 && (forCard || card.sequence === 5)) view.root.scale.setScalar(0.8);
    if (forCard) view.root.rotation.y = ((card.position ?? 1) & 3) !== 0 ? 0 : Math.PI / 2;
  }
  private push(name: string, card: InteractionAddress, forCard = false) {
    this.pushHistory.push({ name, address: key(card) });
    this.pushHistory = this.pushHistory.slice(-16);
    const view = this.ensure('push:' + this.serial++, name, this.parent, new Set());
    this.position(view, card, forCard);
    const life = Math.max(
      ...view.prefab.systems.map(s => {
        const initial = s.config.InitialModule.startLifetime;
        const curveMax = Math.max(
          initial.scalar ?? 0,
          initial.minScalar ?? 0,
          ...(initial.maxCurve?.m_Curve ?? []).map((k: any) => k.value),
        );
        return s.config.lengthInSec + Math.max(0, curveMax);
      }),
      0,
    );
    this.effects.get('push:' + (this.serial - 1))!.life = life;
  }
  private sync() {
    const keep = new Set<string>();
    if (this.state.response) for (const controller of [0, 1]) {
      const active = this.cards.presentationCards().some(card => card.controller === controller
        && card.location === 64 && card.buttons.length > 0);
      const pile = active ? this.cards.decks.hintBounds(controller, 64) : null;
      if (!pile) continue;
      const border = this.ensure('extra-hint:' + controller, 'fxp_HL_EXdeck_001', pile.root, keep, Infinity, this.pileLibrary);
      border.root.scale.set(1, pile.count * 0.1, 1);
      const id = 'extra-burst:' + controller;
      if (!this.pileBursts.has(controller)) {
        this.ensure(id, 'fxp_HL_active_Exdeck_001', pile.root, keep, 3, this.pileLibrary).root.position.copy(pile.top);
        this.pileBursts.add(controller);
      }
      if (this.effects.has(id)) keep.add(id);
    }
    for (const card of this.cards.interactionCards()) {
      const preview = this.colourPreview?.id === card.id ? this.colourPreview : null;
      if (!card.buttons.length && !preview) continue;
      const anchor = this.cards.interactionAnchor(card.id, true);
      if (!anchor) continue;
      const yellow =
        preview?.yellow ??
        card.buttons.some(b => b.highlight === 'yellow' || b.type === 'Activate' || b.type === 'SpSummon');
      const selected = this.state.inspected && key(card) === key(this.state.inspected);
      for (const variant of selected ? ['', '_sct'] : ['']) {
        const name = `fxp_HL_${yellow ? 'SPsom' : 'set'}${variant}_001`;
        const view = this.ensure(card.id + variant, name, anchor, keep);
        this.effects.get(card.id + variant)!.highlightInHand = card.location === 2;
        if (!variant) view.root.scale.set(yellow ? 1.02 : 1.03, 1, yellow ? 1 : 1.025);
        const child = view.root.children[0];
        if (child) child.position.set(0, card.location === 2 || ((card.position ?? 1) & 5) !== 0 ? -0.05 : 0.05, 0);
      }
    }
    if (this.hoverZone) {
      const c = this.hoverZone.card;
      const number = c.location === 4 ? 11 : c.location === 8 ? (c.sequence === 5 ? 13 : 12) : 10;
      const v = this.ensure('hover', 'EFF_DUEL_HIGHLIGHT' + number, this.parent, keep);
      this.position(v, c, false, false);
      if ([1, 64].includes(c.location)) v.root.rotation.y = ((c.location === 1 ? -19.5 : 19.5) * Math.PI) / 180;
    }
    for (const p of this.state.places)
      if (!p.selected)
        this.position(this.ensure('place:' + p.zone, this.selectName(p.card, false), this.parent, keep), p.card);
    for (const c of this.state.cards)
      if ([4, 8].includes(c.card.location) && (c.selectable || this.state.counter))
        this.position(
          this.ensure('candidate:' + key(c.card), 'fxp_HL_Select_card_001', this.parent, keep),
          c.card,
          true,
        );
    if (this.state.aim && [4, 8].includes(this.state.aim.location))
      this.position(this.ensure('aim', 'fxp_arrow_aim_001', this.parent, keep), this.state.aim, false, false);
    for (const [id, e] of this.effects)
      if (!id.startsWith('push:') && !keep.has(id)) {
        e.view.dispose();
        this.effects.delete(id);
      }
  }
  update(delta: number, camera: THREE.PerspectiveCamera) {
    if (!this.loaded || this.disposed || this.fault) return;
    try {
      if (this.handPreview) {
        this.cards.hand.hover(this.handPreview.mode === 'hover' ? this.handPreview.id : null);
        this.cards.hand.click(this.handPreview.mode === 'appeal' ? this.handPreview.id : null);
      }
      this.sync();
      const inputs = this.inputs();
      for (const [id, e] of this.effects) {
        e.age += delta;
        if (e.age > e.life || !e.parent.parent) {
          e.view.dispose();
          this.effects.delete(id);
          continue;
        }
        e.view.update(delta, camera, inputs);
        // Particle carriers are allocated on first emission. Apply the order
        // after update, including that first visible frame. Complete card depth
        // before blending halos; native LessEqual/ZWrite Off still hides them
        // behind genuinely covering cards.
        if (e.highlightInHand !== undefined)
          for (const object of e.view.renderObjects) object.renderOrder = e.highlightInHand ? 3001 : 0;
      }
    } catch (error) {
      this.fault = String(error);
      this.clear();
      console.error('[SourceDuelInteractions]', error);
    }
  }
  appendForegroundObjects(roots: THREE.Object3D[]) {
    for (const object of this.disabledPlaces.renderObjects) roots.push(object);
    for (const e of this.effects.values()) roots.push(e.view.group);
  }
  get renderObjects() {
    return [...this.disabledPlaces.renderObjects, ...[...this.effects.values()].flatMap(e => e.view.renderObjects)];
  }
  get requiresSceneDepth() {
    return [...this.effects.values()].some(e => e.view.requiresSceneDepth);
  }
  inspect() {
    return {
      loaded: this.loaded,
      fault: this.fault,
      preview: this.previewing,
      response: this.state.response,
      disabled: this.disabledPlaces.inspect(),
      places: this.state.places.map(p => ({ zone: p.zone, selected: p.selected })),
      pushHistory: this.pushHistory,
      hand: this.cards.hand.inspect(),
      effects: [...this.effects].map(([id, e]) => ({
        id,
        name: e.name,
        age: e.age,
        particles: e.view.particles.map(p => p.inspect()),
      })),
    };
  }
  clear() {
    this.disabledPlaces.clear();
    this.state = emptyInteractionState();
    this.live = this.state;
    this.previewing = false;
    this.handPreview = null;
    this.colourPreview = null;
    this.previousSelected.clear();
    this.pileBursts.clear();
    this.counterAmounts.clear();
    this.hoverZone = null;
    this.cards.hand.click(null);
    this.cards.hand.hover(null);
    for (const e of this.effects.values()) e.view.dispose();
    this.effects.clear();
    this.pushHistory = [];
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.loaded = false;
    this.clear();
    this.disabledPlaces.dispose();
    this.library.dispose();
    this.pileLibrary.dispose();
  }
}
