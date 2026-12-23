import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { DuelCardInput } from './DuelCardRuntime';
import { sourceCardEuler } from './SourceCardMotion';
import { sourceLogCardTimeline } from '../duel/SourceDuelLogCards';
import { confirmationCards } from '../duel/SourceConfirmationPlan';
import { nativeSetShuffle } from '../duel/SourceSetShuffle';
import { addressKey, type NativeState } from '../duel/NativeDuelClient';
import type { SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';

type Mark = { setTurn: number; active: boolean };
const histories = new WeakMap<object, { through: number; marks: Map<string, Mark> }>();
const spellDown = (card: { location: number; position?: number }) =>
  !!(card.location & 8) && !((card.position ?? 1) & 5);

/** GameCard.ShowFaceDownCardOrNot records the current turn; NewTurn alone
 * enables ShowDisquiet. Rebuild from the displayed event prefix on resync. */
export function sourceCardDisquietState(state: NativeState, viewer = state.sourceEventViewer ?? 0) {
  const timeline = sourceLogCardTimeline(state, viewer), cached = histories.get(timeline.generation);
  const previous = cached && cached.through <= timeline.through ? cached : undefined;
  const marks = new Map([...(previous?.marks ?? [])].map(([id, mark]) => [id, { ...mark }]));
  for (const event of state.fieldEvents ?? []) {
    if (previous && event.index <= previous.through) continue;
    const before = new Map(timeline.cardsAt(event.index).map(card => [card.id, card])),
      after = timeline.cardsAt(event.index, 'after'), context = timeline.contextAt(event.index, 'after'),
      turn = context.turn, confirms = event.opcode === 31 ? confirmationCards(event) : [],
      shuffled = event.opcode === 36 ? nativeSetShuffle(event)! : [], bytes = event.opcode === 53
        ? Uint8Array.from(event.raw.match(/../g)!, byte => parseInt(byte, 16)) : undefined;
    for (const card of after) {
      const old = before.get(card.id), mark = marks.get(card.id) ?? { setTurn: 0, active: false };
      const moved = (event.opcode === 50 && context.lastMove?.index === event.index && context.lastMove.card.id === card.id)
        || (bytes && card.controller === bytes[5] && card.location === bytes[6] && card.sequence === bytes[7])
        || shuffled.some(move => addressKey(move.to) === addressKey(card))
        || ([36, 50, 55, 64].includes(event.opcode) && (!old ||
        ['controller', 'location', 'sequence', 'position'].some(key =>
          old[key as keyof typeof old] !== card[key as keyof typeof card])));
      if (moved || (old && old.code !== card.code && card.code > 0)) {
        mark.setTurn = spellDown(card) ? turn : 0;
        // PosChange explicitly calls ShowFaceDownCardOrNot(false) first.
        if (event.opcode === 53 || !card.code || !(card.location & 12) || (card.position & 5)) mark.active = false;
      }
      if (confirms.length <= 3 && confirms.some(confirmed => addressKey(confirmed) === addressKey(card))) {
        mark.setTurn = spellDown(card) ? turn : 0;
        mark.active = false;
      }
      if (event.opcode === 40 && mark.setTurn > 0 && mark.setTurn < turn && spellDown(card) && (card.position & 10))
        mark.active = true;
      marks.set(card.id, mark);
    }
  }
  if (!cached || timeline.through >= cached.through) histories.set(timeline.generation, { through: timeline.through, marks });
  const last = state.fieldEvents?.at(-1);
  return new Map(last ? timeline.cardsAt(last.index, 'after').map(card =>
    [addressKey(card), { ...(marks.get(card.id) ?? { setTurn: 0, active: false }) }]) : []);
}

/** The original prefab is parented to Turn/Effects at (0,0,0), Z=180 degrees. */
export class SourceCardDisquiet {
  get ready() { return this.library.load(); }
  private marks = new Map<string, Mark>();
  private entries = new Map<string, { owner: CardModelView; view: CardModelView }>();
  constructor(private library: CardModelLibrary, private inputs: () => SourceGraveSceneInputs) {
  }
  setState(state: NativeState, viewer = state.sourceEventViewer ?? 0) {
    this.marks = sourceCardDisquietState(state, viewer);
  }
  hide(id: string) {
    const entry = this.entries.get(id);
    if (entry) { entry.view.dispose(); this.entries.delete(id); }
  }
  sync(cards: DuelCardInput[], views: ReadonlyMap<string, CardModelView>) {
    if (!cards.length) this.marks.clear();
    const enabled = new Set(cards.filter(card => spellDown(card) && this.marks.get(addressKey(card))?.active)
      .map(card => card.id));
    for (const [id, entry] of this.entries)
      if (!enabled.has(id) || views.get(id) !== entry.owner) { entry.view.dispose(); this.entries.delete(id); }
    for (const id of enabled) {
      const owner = views.get(id);
      if (!owner || this.entries.has(id)) continue;
      const view = this.library.create('fxp_bff_disquiet_001', this.inputs());
      view.group.name = 'EffectDisquiet';
      view.root.position.set(0, 0, 0);
      view.root.quaternion.setFromEuler(sourceCardEuler([0, 0, 180]));
      owner.node('Effects').add(view.group);
      this.entries.set(id, { owner, view });
    }
  }
  update(delta: number, camera: THREE.Camera) {
    for (const { view } of this.entries.values()) view.update(delta, camera, this.inputs());
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const { view } of this.entries.values()) view.updateScene(scene);
  }
  get renderObjects() { return [...this.entries.values()].flatMap(entry => entry.view.renderObjects); }
  get requiresSceneDepth() { return [...this.entries.values()].some(entry => entry.view.requiresSceneDepth); }
  inspect() {
    return { marks: [...this.marks].map(([address, mark]) => ({ address, ...mark })),
      cards: [...this.entries].map(([id, entry]) => ({ id, active: entry.view.root.visible,
        parent: entry.view.group.parent?.name, rotation: entry.view.root.quaternion.toArray(),
        particles: entry.view.particles.map(particle => particle.inspect()) })) };
  }
  dispose() {
    for (const { view } of this.entries.values()) view.dispose();
    this.entries.clear();
    this.marks.clear();
    this.library.dispose();
  }
}
