import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import type { CardModelRuntime } from '../cards/CardModelRuntime';
import { sourceCardPosition, sourceCardEuler, sourceCardRotation } from '../cards/SourceCardMotion';
import type { DuelCardInput } from '../cards/DuelCardRuntime';
import { addressKey, type NativeState, type NativeCard } from '../duel/NativeDuelClient';
import { NativeCardRelations } from '../duel/NativeCardRelations';
import { nativeCardSwap, swapMappedCards } from '../duel/NativeCardSwap';
import { nativeSetShuffle, shuffleSetMap, erasedSetCard } from '../duel/SourceSetShuffle';
import { confirmationCards, deckTopMessage, relationHeights } from '../duel/SourceConfirmationPlan';
import { updateSourceGraveScene, type SourceGraveSceneInputs } from './SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { sourceAnimationCurve } from './SourceParticles';
type Event = NonNullable<NativeState['fieldEvents']>[number];
type WireEvent = { index?: number; opcode: number; raw: string };
export type FieldEventCursor = {
  session?: string;
  viewer?: number;
  length: number;
  head?: WireEvent;
  tail?: WireEvent;
};
/** Ordered append-only feed. Resync explicitly clears the cursor even if its tail matches. */
export function fieldEventSuffix<T extends WireEvent>(
  state: { session?: string; sourceEventViewer?: number; fieldEvents?: T[] },
  previous?: FieldEventCursor,
) {
  const events = state.fieldEvents ?? [];
  const payload = (e: WireEvent) => cursorOpcodes.has(e.opcode) ? e.raw : '';
  const same = (a?: WireEvent, b?: WireEvent) =>
    a?.index === b?.index && a?.opcode === b?.opcode && a?.raw === (b && payload(b));
  const snapshot = (e?: WireEvent) => e && { index: e.index, opcode: e.opcode, raw: payload(e) };
  const append = previous && previous.session === state.session && previous.viewer === state.sourceEventViewer &&
    previous.length <= events.length && (!previous.length ||
      (same(previous.head, events[0]) && same(previous.tail, events[previous.length - 1])));
  const cursor: FieldEventCursor = {
    session: state.session, viewer: state.sourceEventViewer, length: events.length,
    head: snapshot(events[0]), tail: snapshot(events.at(-1)),
  };
  return { cursor, reset: !append, events: events.slice(append ? previous.length : 0) };
}

const confirmationOpcodes = new Set([30, 31, 38]);
export const cinematicOpcodes = new Set([50, 60, 62, 70]);
export const mateOpcodes = new Set([4, 40, 41, 62, 93, 111, 91, 92, 94, 100]);
const cursorOpcodes = new Set([...confirmationOpcodes, ...cinematicOpcodes, ...mateOpcodes]);
type Address = Pick<NativeCard, 'controller' | 'location' | 'sequence'>;
type RelationLine = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  parameters: any;
  points: THREE.Vector3[];
  distances: number[];
};

/** GameCard.AnimationConfirm/ConfirmDeckTop/Target and DuelBGManager relation lines. */
export class SourceDuelConfirmations {
  readonly ready: Promise<void>;
  readonly relations = new NativeCardRelations();
  private loaded = false;
  private disposed = false;
  private catalog: ReadonlyMap<number, { name: string; desc?: string; level?: number; type?: number }> = new Map();
  setCatalog(catalog: ReadonlyMap<number, { name: string; desc?: string; level?: number; type?: number }>) {
    this.catalog = catalog;
  }
  private fault: string | null = null;
  private time = 0;
  private inChain = false;
  private pending: Array<{ at: number; run: () => void }> = [];
  private effects: Array<{ view: CardModelView; age: number; life: number }> = [];
  private lines: RelationLine[] = [];
  private selected: Address | null = null;
  private addresses = new Map<string, NativeCard>();
  seedCards(cards: NativeCard[]) {
    this.addresses = new Map(cards.map(c => [addressKey(c), { ...c }]));
  }
  private history: Array<{ kind: string; code: number }> = [];
  private finishDialog?: () => void;
  onDialog?: (cards: NativeCard[], done: () => void, mode?: string, event?: Event) => void;
  onDeckFocus?: (side: number, seconds: number) => void;
  constructor(
    private parent: THREE.Object3D,
    private cards: CardModelRuntime,
    private inputs: () => SourceGraveSceneInputs,
    readonly library = new CardModelLibrary(assetURL('duel-presentation'), undefined, 4, 'confirmations.json.gz'),
  ) {
    this.ready = library
      .load()
      .then(() => {
        this.loaded = true;
      })
      .catch(error => {
        this.fault = String(error);
        throw error;
      });
  }
  private input(card: NativeCard): DuelCardInput {
    return {
      ...card,
      id: 'confirmation:' + addressKey(card),
      controller: card.controller as 0 | 1,
      position: card.position ?? 1,
    };
  }
  private eventCursor?: FieldEventCursor;
  currentViewer?: () => number;
  private prepareRevision?: symbol;
  async prepare(state: NativeState) {
    await this.ready;
    if (this.disposed) return;
    const revision = this.prepareRevision = Symbol();
    const { events, cursor } = fieldEventSuffix({
      session: state.session, sourceEventViewer: state.sourceEventViewer ?? this.currentViewer?.(), fieldEvents: state.fieldEvents,
    }, this.eventCursor);
    const cards = events.flatMap(e => {
      if (!confirmationOpcodes.has(e.opcode)) return [];
      const top = deckTopMessage(e);
      return top && top.code > 0
        ? [{ controller: top.controller, code: top.code, location: 1, sequence: 0, name: '' }]
        : confirmationCards(e);
    });
    await Promise.all(
      [...new Map(cards.map(c => [c.code, c])).values()].map(c => this.cards.faceTexture(this.input(c))),
    );
    if (!this.disposed && revision === this.prepareRevision) this.eventCursor = cursor;
  }
  rebuild(state: NativeState) {
    this.clear();
    this.relations.rebuild(state.fieldEvents ?? []);
    for (const e of state.fieldEvents ?? [])
      if (e.opcode === 70 || e.opcode === 74) this.inChain = e.opcode === 70;
    this.seedCards(state.cards);
  }
  select(card: Address | null) {
    this.selected = card;
    this.clearLines();
    if (card && this.loaded) this.showLines(this.relations.lines(card));
  }
  private later(delay: number, run: () => void) {
    this.pending.push({ at: this.time + delay, run });
  }
  private flash(card: NativeCard, deck = false, anchor?: THREE.Object3D, positionOnly = false) {
    const view = this.library.create(deck ? 'fxp_card_decide_deck_001' : 'fxp_card_decide_001', this.inputs());
    this.parent.add(view.group);
    if (anchor && !positionOnly) {
      anchor.updateWorldMatrix(true, false);
      const matrix = new THREE.Matrix4().copy(this.parent.matrixWorld).invert().multiply(anchor.matrixWorld);
      matrix.decompose(view.root.position, view.root.quaternion, view.root.scale);
      // Source GetCardScale owns scale independently of the Offset's ancestry.
      const scale = card.location === 8 ? 0.8 : [1, 64].includes(card.location) ? 0.9 : 1;
      view.root.scale.set(scale, 1, scale);
    } else {
      if (anchor) {
        this.parent.updateWorldMatrix(true, false);
        view.root.position.copy(this.parent.worldToLocal(anchor.getWorldPosition(new THREE.Vector3())));
      } else view.root.position.copy(sourceCardPosition(this.input(card), 1, 30));
      view.root.rotation.y =
        card.location === 32 || (card.location === 4 && !!((card.position ?? 1) & 12)) ? Math.PI / 2 : 0;
      if ([1, 64].includes(card.location)) {
        const rotation = sourceCardRotation(this.input(card));
        view.root.quaternion.setFromEuler(sourceCardEuler(positionOnly ? [0, rotation[1], 0] : rotation));
      }
      if (card.location === 8) view.root.scale.setScalar(0.8);
    }
    this.effects.push({ view, age: 0, life: 1 });
  }
  private confirm(card: NativeCard, deck: boolean, order: number, state: NativeState) {
    let input = this.input(card);
    if (deck) input = { ...input, sequence: Math.max(0, (state.counts[card.controller]?.deck ?? 1) - 1), position: 2 };
    const action = this.cards.presentAction(input, deck ? 'confirmDeck' : 'confirm', undefined, order);
    if (!action) return;
    this.history.push({ kind: deck ? 'deck' : 'confirm', code: card.code });
    this.history = this.history.slice(-16);
    if (!deck) void fieldSoundPlayer.playSound('SE_CARDVIEW_02', 1, undefined, { scaled: true });
    this.later(deck ? 0.2 : 0.1, () => {
      if (!action.alive()) return;
      if (deck) void fieldSoundPlayer.playSound('SE_CARDVIEW_02', 1, undefined, { scaled: true });
      this.flash(card, deck, action.view.node(deck ? 'Turn' : 'Offset'));
    });
  }
  event(event: Event, state: NativeState): number | Promise<void> {
    this.relations.event(event);
    if ([32, 34, 162].includes(event.opcode))
      for (const c of this.addresses.values())
        if (c.location === 1 && (event.opcode === 162 || c.controller === parseInt(event.raw.slice(2, 4), 16)))
          Object.assign(c, { code: 0, name: '' });
    if (event.opcode === 90) {
      const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (b[1] > 1 || b.length !== 3 + b[2] * 4) throw Error('Invalid native DRAW');
      // Deck slots disappear from the top before a subsequent38 locates its card.
      const drawn = [...this.addresses.values()].filter(c => c.controller === b[1] && c.location === 1)
        .sort((a, z) => z.sequence - a.sequence).slice(0, b[2]);
      for (const c of drawn) this.addresses.delete(addressKey(c));
    }
    const shuffle = nativeSetShuffle(event);
    if (shuffle) {
      shuffleSetMap(this.addresses, shuffle, (_card, to) => erasedSetCard(to));
      if (this.selected && shuffle.some(m => addressKey(m.from) === addressKey(this.selected!))) this.select(null);
    }
    const swap = nativeCardSwap(event);
    if (swap) {
      swapMappedCards(this.addresses, swap, (card, move) => ({ ...card, ...move.to, code: move.code }));
      if (this.selected) this.selected = swap.find(m => addressKey(m.from) === addressKey(this.selected!))?.to ?? this.selected;
    }
    if (event.opcode === 50) {
      const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (b.length === 17) {
        const gps = (at: number) => ({
            controller: b[at],
            location: b[at + 1],
            sequence: b[at + 2],
            position: b[at + 3],
          }),
          from = gps(5),
          to = gps(9),
          old = this.addresses.get(addressKey(from)),
          code = new DataView(b.buffer).getUint32(1, true) & 0x7fffffff;
        this.addresses.delete(addressKey(from));
        const values = [...this.addresses.values()],
          ordered = (location: number) => [1, 2, 16, 32, 64].includes(location);
        if (ordered(from.location))
          for (const c of values)
            if (c.controller === from.controller && c.location === from.location && c.sequence > from.sequence)
              c.sequence--;
        if (ordered(to.location))
          for (const c of values)
            if (c.controller === to.controller && c.location === to.location && c.sequence >= to.sequence) c.sequence++;
        this.addresses = new Map(values.map(c => [addressKey(c), c]));
        if (to.location)
          this.addresses.set(addressKey(to), {
            ...this.catalog.get(code),
            ...old,
            ...to,
            code,
            name: old?.name ?? this.catalog.get(code)?.name ?? '',
          });
      }
    }
    if (event.opcode === 53 || event.opcode === 64) {
      const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (b.length > 7) {
        const c = this.addresses.get(addressKey({ controller: b[5], location: b[6], sequence: b[7] }));
        if (c) c.position = event.opcode === 64 ? 1 : b[9];
      }
    }
    if (event.opcode === 70 || event.opcode === 74) this.inChain = event.opcode === 70;
    if (this.selected) this.select(this.selected);
    if (!this.loaded || this.disposed) return 0;
    const top = deckTopMessage(event);
    if (top) {
      const count = [...this.addresses.values()].filter(c => c.controller === top.controller && c.location === 1).length;
      const card = this.addresses.get(addressKey({ controller: top.controller, location: 1, sequence: count - 1 - top.offset }));
      if (!card) return 0;
      const code = top.code > 0 ? top.code : card.code,
        origin = this.catalog.get(code),
        revealed = { ...card, ...origin, code,
          name: origin?.name ?? (code === card.code ? card.name : ''),
          description: (code === card.code ? card.description : undefined) || origin?.desc || '' };
      this.addresses.set(addressKey(card), revealed);
      this.confirm(revealed, false, 0, state);
      // The source awaits the0.9s sequence; its0.1s return tween runs separately.
      return 0.9;
    }
    if ([30, 31].includes(event.opcode)) {
      const revealed = confirmationCards(event).map(c => {
        const origin = this.catalog.get(c.code);
        const atAddress = this.addresses.get(addressKey(c)) ?? state.cards.find(s => addressKey(s) === addressKey(c));
        const existing = c.code > 0 && atAddress?.code === c.code ? atAddress : undefined;
        const byCode = state.cards.find(s => s.code === c.code);
        return {
          ...origin,
          ...existing,
          ...c,
          name: existing?.name || origin?.name || byCode?.name || '',
          description: c.description || existing?.description || origin?.desc || byCode?.description || '',
        };
      });
      if (event.opcode === 31 && revealed.length > 3 && this.onDialog) {
        return new Promise<void>(resolve => {
          const done = () => {
            if (this.finishDialog === done) this.finishDialog = undefined;
            resolve();
          };
          this.finishDialog = done;
          this.onDialog!(revealed, done, 'confirm', event);
        });
      }
      revealed.forEach((card, i) => this.later(i, () => this.confirm(card, event.opcode === 30, i, state)));
      if (event.opcode === 30 && revealed.length) this.onDeckFocus?.(revealed[0].controller, revealed.length);
      return revealed.length + (event.opcode === 30 ? 0.5 : 0);
    }
    if (event.opcode === 81 || event.opcode === 83) {
      const random = event.opcode === 81, start = random ? 3 : 2;
      const b = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (b.length !== start + b[start - 1] * 4)
        throw Error(random ? 'Invalid RANDOM_SELECTED' : 'Invalid BECOME_TARGET');
      let count = 0;
      for (let i = 0; i < b[start - 1]; i++) {
        const at = start + i * 4,
          card =
            this.addresses.get(addressKey({ controller: b[at], location: b[at + 1], sequence: b[at + 2] })) ??
            state.cards.find(c => c.controller === b[at] && c.location === b[at + 1] && c.sequence === b[at + 2]);
        if (!card) continue;
        const target = { ...card, position: b[at + 3] };
        // GameCard.InPendulumZone (Master Rule 5); chain targets still flash normally.
        if (!random && !this.inChain && target.location === 8 && [0, 4].includes(target.sequence) &&
          ((target.type ?? this.catalog.get(target.code)?.type ?? 0) & 0x1000000) && !(target.position & 10)) continue;
        this.later(count++ * 0.5, () => {
          const action = random || ![2, 4, 8].includes(target.location)
            ? this.cards.presentAction(this.input(target), 'target') : undefined;
          // RandomSelected uses the actual model root, including hand count/FOV; it never confirms a face.
          this.flash(target, false, random ? action?.view.root : undefined, random);
          void fieldSoundPlayer.playSound('SE_CEMETERY_CARD', 1, undefined, { scaled: true });
        });
      }
      return count * 0.5;
    }
    return 0;
  }
  preview(kind: string, state: NativeState) {
    this.clear();
    const cards = state.cards.filter(c => c.code),
      card = cards.find(c => c.controller === 0 && c.location === 2) ?? cards[0];
    if (!card || kind === 'clear') return;
    if (kind === 'confirm' || kind === 'deck') {
      this.confirm(kind === 'deck' ? { ...card, location: 1 } : card, kind === 'deck', 0, state);
      return;
    }
    if (kind === 'target') {
      this.flash(cards.find(c => c.location === 4) ?? card);
      return;
    }
    if (['popup', 'selection', 'sort', 'locked'].includes(kind)) {
      this.onDialog?.(cards.slice(0, 6), () => {}, kind === 'popup' ? 'confirm' : kind);
      return;
    }
    const field = cards.filter(c => c.location === 4 || c.location === 8);
    const from = field[0] ?? { controller: 0, location: 8, sequence: 1 },
      to = field[1] ?? { controller: 1, location: 4, sequence: 3 };
    this.showLines([{ kind: kind === 'equip-line' ? 'equip' : 'target', from, to }]);
  }
  private showLines(definitions: Array<{ kind: 'target' | 'equip'; from: Address; to: Address }>) {
    for (const line of definitions) {
      const prefab = this.library.document.prefabs[
        'fxp_' + line.kind + '_arrow_001'
      ] as (typeof this.library.document.prefabs)[string] & { lines: Array<{ materials: string[]; tree: any }> };
      const start = sourceCardPosition(this.input({ ...line.from, code: 0, name: '' }), 1, 30),
        end = sourceCardPosition(this.input({ ...line.to, code: 0, name: '' }), 1, 30);
      for (const source of prefab.lines) {
        const geometry = new THREE.BufferGeometry();
        for (const [name, width] of [
          ['position', 3],
          ['uv', 2],
          ['sourceColor', 4],
        ] as const)
          geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(18 * width), width));
        geometry.setIndex(
          Array.from({ length: 8 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat(),
        );
        const mesh = new THREE.Mesh(
          geometry,
          this.library.material(source.materials[0], this.inputs()) as THREE.ShaderMaterial,
        );
        mesh.frustumCulled = false;
        this.parent.add(mesh);
        const points = relationHeights[line.kind].map((y, i) =>
            start
              .clone()
              .lerp(end, i / 8)
              .setY(y),
          ),
          distances = [0];
        for (let i = 1; i < 9; i++) distances.push(distances[i - 1] + points[i].distanceTo(points[i - 1]));
        this.lines.push({ mesh, parameters: source.tree.m_Parameters, points, distances });
      }
    }
  }
  private cameraPosition = new THREE.Vector3();
  private tangent = new THREE.Vector3();
  private facing = new THREE.Vector3();
  private side = new THREE.Vector3();
  update(dt: number, camera: THREE.Camera) {
    if (!this.loaded || this.disposed) return;
    this.time += dt;
    const existing = new Set(this.effects);
    const pending = this.pending;
    this.pending = [];
    for (const p of pending)
      if (p.at <= this.time) p.run();
      else this.pending.push(p);
    const inputs = this.inputs();
    this.effects = this.effects.filter(e => {
      const elapsed = existing.has(e) ? dt : 0; // A queued flash is born in this frame.
      e.age += elapsed;
      if (e.age >= e.life) {
        e.view.dispose();
        return false;
      }
      e.view.update(elapsed, camera, inputs);
      return true;
    });
    this.parent.worldToLocal(camera.getWorldPosition(this.cameraPosition));
    for (const { mesh, parameters: p, points, distances } of this.lines) {
      const position = mesh.geometry.getAttribute('position'),
        uv = mesh.geometry.getAttribute('uv'),
        color = mesh.geometry.getAttribute('sourceColor');
      for (let i = 0; i < 9; i++) {
        this.tangent.subVectors(points[Math.min(i + 1, 8)], points[Math.max(0, i - 1)]).normalize();
        this.facing.subVectors(this.cameraPosition, points[i]);
        const progress = distances[i] / distances[8],
          g = p.colorGradient;
        this.side
          .crossVectors(this.tangent, this.facing)
          .normalize()
          .multiplyScalar((p.widthMultiplier * sourceAnimationCurve(p.widthCurve.m_Curve, progress)) / 2);
        let alpha = g.key0.a;
        for (let j = 1; j < g.m_NumAlphaKeys; j++) {
          const a = g['atime' + (j - 1)] / 65535,
            z = g['atime' + j] / 65535;
          if (progress >= a)
            alpha = THREE.MathUtils.lerp(
              g['key' + (j - 1)].a,
              g['key' + j].a,
              THREE.MathUtils.clamp((progress - a) / (z - a), 0, 1),
            );
        }
        for (let j = 0; j < 2; j++) {
          const sign = j ? 1 : -1,
            n = i * 2 + j;
          position.setXYZ(
            n,
            points[i].x + sign * this.side.x,
            points[i].y + sign * this.side.y,
            points[i].z + sign * this.side.z,
          );
          uv.setXY(n, p.textureMode === 2 ? i / 8 : distances[i], j);
          color.setXYZW(n, 1, 1, 1, alpha);
        }
      }
      position.needsUpdate = uv.needsUpdate = color.needsUpdate = true;
      updateSourceGraveScene(mesh.material, inputs);
    }
  }
  private clearLines() {
    for (const l of this.lines) {
      l.mesh.removeFromParent();
      l.mesh.geometry.dispose();
      l.mesh.material.dispose();
    }
    this.lines = [];
  }
  appendForegroundObjects(roots: THREE.Object3D[]) {
    for (const e of this.effects) roots.push(e.view.group);
    for (const l of this.lines) roots.push(l.mesh);
  }
  get renderObjects() {
    return [...this.effects.flatMap(e => e.view.renderObjects), ...this.lines.map(l => l.mesh)];
  }
  get requiresSceneDepth() {
    return this.effects.some(e => e.view.requiresSceneDepth);
  }
  inspect() {
    return {
      loaded: this.loaded,
      fault: this.fault,
      lines: this.lines.length,
      relations: this.relations.inspect(),
      effects: this.effects.map(e => ({ name: e.view.name, age: e.age })),
      history: this.history,
      pending: this.pending.length,
    };
  }
  clear() {
    this.prepareRevision = undefined;
    this.eventCursor = undefined;
    this.inChain = false;
    this.pending = [];
    for (const e of this.effects) e.view.dispose();
    this.effects = [];
    this.clearLines();
    this.selected = null;
    this.finishDialog?.();
    this.finishDialog = undefined;
  }
  dispose() {
    this.disposed = true;
    this.clear();
    this.relations.clear();
    this.library.dispose();
  }
}
