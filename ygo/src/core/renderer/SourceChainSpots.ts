import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from '../cards/CardModelLibrary';
import { sourceCardPosition } from '../cards/SourceCardMotion';
import type { DuelCardInput } from '../cards/DuelCardRuntime';
import type { NativeState } from '../duel/NativeDuelClient';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';

type Event = NonNullable<NativeState['fieldEvents']>[number];
type Spot = { index: number; view: CardModelView; time: number; phase: 'set' | 'resolve' | 'end'; delay?: number; life?: number };
const same = (a: DuelCardInput, b: DuelCardInput) => a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const bytes = (e: Event) => Uint8Array.from(e.raw.match(/../g) ?? [], s => parseInt(s, 16));
const gps = (b: Uint8Array, i: number): DuelCardInput => ({
  id: '', controller: b[i] as 0 | 1, location: b[i + 1], sequence: b[i + 2], position: b[i + 3], code: 0,
});
type RenderItem = { groupOrder: number; renderOrder: number; z: number; id: number; object: THREE.Object3D };
const finiteKey = (key: number) => Number.isFinite(key) ? key : 0;
/** Preserve source queues; overlapping horizontal sprites use their authored plane depth. */
export function sourceChainSpotTransparentSort(a: RenderItem, b: RenderItem) {
  const group = finiteKey(a.groupOrder) - finiteKey(b.groupOrder);
  if (group) return group;
  const order = finiteKey(a.renderOrder) - finiteKey(b.renderOrder);
  if (order) return order;
  const pa = a.object.userData.chainSpotPlaneDepth, pb = b.object.userData.chainSpotPlaneDepth;
  if (Number.isFinite(pa) && Number.isFinite(pb) && pa !== pb) return pb - pa;
  const x = a.object.userData.chainSpotDistance, y = b.object.userData.chainSpotDistance;
  if (Number.isFinite(x) && Number.isFinite(y)) return y - x || a.id - b.id;
  return finiteKey(b.z) - finiteKey(a.z) || a.id - b.id;
}

/** GameCard's independent, fixed-position ChainSpot objects. */
export class SourceChainSpots {
  readonly ready: Promise<void>;
  private disposed = false;
  private epoch = 0;
  private loaded = false;
  private fault: string | null = null;
  private chain: DuelCardInput[] = [];
  private spots: Spot[] = [];
  private lastChained = 0;
  private cameraPosition = new THREE.Vector3();
  private cameraDirection = new THREE.Vector3();
  private normal = new THREE.Vector3();
  private center = new THREE.Vector3();
  constructor(
    private parent: THREE.Object3D,
    private cards: () => readonly DuelCardInput[],
    private inputs: () => SourceGraveSceneInputs,
    private fov: () => number,
    readonly library = new CardModelLibrary(assetURL('duel-presentation'), undefined, 1, 'chain-spots.json.gz'),
  ) {
    this.ready = library.load().then(() => { if (!this.disposed) this.loaded = true; }).catch(error => {
      this.fault = String(error);
      throw error;
    });
  }
  private label(name: string) {
    const label = this.library.document.prefabs.ChainSpot.spot_labels?.find(c => c.label === name);
    if (!label) throw Error('Missing original ChainSpot label ' + name);
    return label;
  }
  private add(index: number, card: DuelCardInput, count: number, silent = false) {
    const view = this.library.create('ChainSpot', this.inputs()), digits = this.library.document.chain_digits!;
    try {
      if (index < 10) {
        view.hideElement('DummyNum02_01'); view.hideElement('DummyNum02_02');
        view.setSprite(view.element('DummyNum01'), digits[index]);
      } else {
        view.hideElement('DummyNum01');
        view.setSprite(view.element('DummyNum02_01'), digits[Math.floor(index / 10) % 10]);
        view.setSprite(view.element('DummyNum02_02'), digits[index % 10]);
      }
      const position = sourceCardPosition(card, count, this.fov());
      if (card.location === 2) position.y += 3;
      if ([1, 64].includes(card.location)) position.y += count * 0.11;
      view.root.position.copy(position);
      const scale = card.location === 8 ? 0.8 : [1, 64].includes(card.location) ? 0.9 : 1;
      view.root.scale.set(scale, 1, scale);
      // GameCard.ThisLocationShouldHaveModel: hand and on-field locations only.
      if (![2, 4, 8].includes(card.location)) view.hideElement('ChainWrapSet');
      if (card.location === 4 && ((card.position ?? 1) & 12))
        view.element('ChainWrapSet').rotation.set(0, Math.PI / 2, 0);
      this.parent.add(view.group);
    } catch (error) {
      view.dispose();
      throw error;
    }
    const spot: Spot = { index, view, time: 0, phase: 'set' };
    this.spots.push(spot);
    // DuelChainSpot.Play mutes the first Timeline SE_DUELCHAIN_01 occurrence.
    const epoch = this.epoch;
    if (!silent && index !== 1) void fieldSoundPlayer.playSound('SE_DUELCHAIN_01', 1,
      () => !this.disposed && this.epoch === epoch && this.spots.includes(spot), { scaled: true });
    return spot;
  }
  private resolve(spot: Spot) {
    spot.phase = 'resolve'; spot.delay = undefined;
    spot.time = this.label('ChainResolveBegin').start;
    spot.view.seek(spot.time);
  }
  event(event: Event, centralResolveDelay = 0) {
    if (!this.loaded || this.disposed) return;
    const b = bytes(event);
    if (event.opcode === 70) {
      const address = gps(b, 5);
      this.chain.push({ ...this.cards().find(c => same(c, address)), ...address,
        id: this.cards().find(c => same(c, address))?.id ?? '', code: new DataView(b.buffer).getUint32(1, true) & 0x7fffffff });
    } else if (event.opcode === 71) {
      const saved = this.chain.at(-1);
      if (!saved) throw Error('CHAINED without CHAINING');
      if (this.lastChained === this.chain.length) return;
      const card = this.cards().find(c => saved.id && c.id === saved.id) ?? saved;
      this.add(this.chain.length, card, this.cards().filter(c => c.controller === card.controller && c.location === card.location).length);
      this.lastChained = this.chain.length;
    } else if (event.opcode === 72 || event.opcode === 73) {
      const spot = this.spots.find(s => s.index === b[1] && s.life === undefined);
      if (!spot) return;
      if (event.opcode === 72) {
        if (centralResolveDelay > 0) spot.delay = centralResolveDelay;
        else this.resolve(spot);
      } else {
        spot.delay = undefined; spot.phase = 'end'; spot.life = 1;
        spot.time = this.label('ChainResolveEnd').start; spot.view.seek(spot.time);
      }
    } else if (event.opcode === 74) {
      for (const spot of this.spots) if (spot.life === undefined) { spot.life = 1; spot.delay = undefined; }
      this.chain = []; this.lastChained = 0;
    }
  }
  /** Restore an open chain without replaying animations/audio or resurrecting solved links. */
  rebuild(state: NativeState) {
    if (this.disposed) return;
    this.clear();
    const counts = new Map<string, number>(), key = (c: DuelCardInput) => `${c.controller}/${c.location}`;
    for (const c of state.cards) counts.set(key(c as DuelCardInput), (counts.get(key(c as DuelCardInput)) ?? 0) + 1);
    const adjust = (c: DuelCardInput, n: number) => { if (c.location) counts.set(key(c), (counts.get(key(c)) ?? 0) + n); };
    const change = (e: Event, sign: number) => {
      const b = bytes(e);
      if (e.opcode === 50) { adjust(gps(b, 5), -sign); adjust(gps(b, 9), sign); }
      if (e.opcode === 90) {
        adjust({ controller: b[1], location: 1 } as DuelCardInput, -sign * b[2]);
        adjust({ controller: b[1], location: 2 } as DuelCardInput, sign * b[2]);
      }
    };
    const events = state.fieldEvents ?? [], records: Array<{ card: DuelCardInput; count: number; solved?: boolean; resolving?: boolean; chained?: boolean }> = [];
    for (const e of [...events].reverse()) change(e, -1);
    for (const e of events) {
      change(e, 1); const b = bytes(e);
      if (e.opcode === 70) records.push({ card: gps(b, 5), count: 0 });
      if (e.opcode === 71 && records.length) {
        const r = records.at(-1)!; r.chained = true; r.count = counts.get(key(r.card)) ?? 0;
      }
      if ([72, 73].includes(e.opcode) && records[b[1] - 1]) {
        if (e.opcode === 73) records[b[1] - 1].solved = true;
        else records[b[1] - 1].resolving = true;
      }
      if (e.opcode === 74) records.length = 0;
    }
    this.chain = records.map(r => r.card);
    this.lastChained = records.at(-1)?.chained ? records.length : 0;
    records.forEach((r, i) => {
      if (!r.chained || r.solved) return;
      const spot = this.add(i + 1, r.card, r.count, true);
      if (r.resolving) this.resolve(spot);
      spot.time = this.label(r.resolving ? 'ChainResolveLoop' : 'ChainSetLoop').start;
      spot.view.seek(spot.time);
    });
  }
  update(dt: number, camera: THREE.Camera) {
    if (!Number.isFinite(dt) || dt < 0) return;
    camera.getWorldPosition(this.cameraPosition);
    camera.getWorldDirection(this.cameraDirection);
    for (const spot of [...this.spots]) {
      if (spot.life !== undefined && (spot.life -= dt) <= 1e-9) {
        spot.view.dispose(); this.spots.splice(this.spots.indexOf(spot), 1); continue;
      }
      let step = dt;
      if (spot.delay !== undefined) {
        const delay = spot.delay; spot.delay -= dt;
        if (spot.delay <= 1e-9) { this.resolve(spot); step = Math.max(0, dt - delay); }
      }
      spot.time += step;
      spot.view.update(step, camera, this.inputs());
      if (spot.phase !== 'end') {
        const loop = this.label(spot.phase === 'set' ? 'ChainSetLoop' : 'ChainResolveLoop');
        if (spot.time > loop.start + loop.duration - 0.02) { spot.time = loop.start; spot.view.seek(spot.time); }
      }
      for (const mesh of spot.view.meshes) {
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        this.center.copy(mesh.geometry.boundingSphere!.center).applyMatrix4(mesh.matrixWorld);
        mesh.userData.chainSpotDistance = this.cameraPosition.distanceToSquared(this.center);
        // The original sprites are parallel planes at authored heights .04/.05/.06/.1.
        // A trimmed image's off-center pivot can reverse center-distance sorting even
        // though every overlapping pixel of the higher plane is nearer the camera.
        this.normal.set(0, 0, 1).transformDirection(mesh.matrixWorld);
        mesh.parent!.getWorldPosition(this.center);
        mesh.userData.chainSpotPlaneDepth = Math.abs(this.normal.y) > 1 - 1e-6 && Math.abs(this.cameraDirection.y) > 1e-6
          ? (this.center.y - this.cameraPosition.y) / this.cameraDirection.y : undefined;
      }
    }
  }
  appendForegroundObjects(roots: THREE.Object3D[]) {
    for (const spot of this.spots) roots.push(spot.view.group);
  }
  get renderObjects() { return this.spots.flatMap(s => s.view.renderObjects); }
  get requiresSceneDepth() { return this.spots.some(s => s.view.requiresSceneDepth); }
  inspect() {
    return { fault: this.fault, chain: this.chain.length, spots: this.spots.map(s => ({
      index: s.index, phase: s.phase, time: s.time, delay: s.delay, life: s.life,
      position: s.view.root.position.toArray(), scale: s.view.root.scale.toArray(),
      wrap: s.view.element('ChainWrapSet').visible, wrapRotation: s.view.element('ChainWrapSet').rotation.y,
      particles: s.view.particles.map(p => p.inspect()),
    })) };
  }
  clear() {
    this.epoch++;
    for (const spot of this.spots) spot.view.dispose();
    this.spots = []; this.chain = []; this.lastChained = 0;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.clear(); this.library.dispose();
  }
}
