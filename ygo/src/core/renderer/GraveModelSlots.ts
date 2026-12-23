import type * as THREE from 'three';
import { graveIdleLabel } from './GraveModel';
import type { GraveCounts, GraveKitModel, GraveSide, GraveZone } from './GraveModel';

/** Each side owns its model, request generation and duel state. An async load
 * commits only after success; a late result or disposed scene frees its model. */
export class GraveModelSlots {
  private disposed = false;
  private requests = { near: 0, far: 0 };
  private sockets: Partial<Record<GraveSide, THREE.Object3D>> = {};
  private models: Partial<Record<GraveSide, GraveKitModel>> = {};
  private phases = { near: 1, far: 1 };
  private counts: Record<GraveSide, GraveCounts> = {
    near: { Grave: 0, Exclude: 0 },
    far: { Grave: 0, Exclude: 0 },
  };
  private hints = { near: { Grave: false, Exclude: false }, far: { Grave: false, Exclude: false } };

  constructor(private load: (id: string, side: GraveSide) => Promise<GraveKitModel>) {}

  current(side: GraveSide): GraveKitModel | undefined {
    return this.models[side];
  }

  fieldSocket(side: GraveSide, field: THREE.Object3D): THREE.Object3D {
    const matches: THREE.Object3D[] = [];
    field.traverse((node) => {
      if (node.name === `POS_Grave_${side}`) matches.push(node);
    });
    if (matches.length !== 1)
      throw new Error(`Expected exactly one POS_Grave_${side} socket, found ${matches.length}`);
    return matches[0];
  }

  attachField(side: GraveSide, field: THREE.Object3D, socket?: THREE.Object3D): void {
    if (this.disposed) return;
    const target = socket ?? this.fieldSocket(side, field);
    this.sockets[side] = target;
    const model = this.models[side];
    if (model) target.add(model.group); // Keep the model's source local TRS.
  }

  async replace(side: GraveSide, id: string): Promise<boolean> {
    if (this.disposed) return false;
    const request = ++this.requests[side];
    const model = await this.load(id, side);
    if (this.disposed || this.requests[side] !== request) {
      model.dispose();
      return false;
    }
    const socket = this.sockets[side];
    if (!socket) {
      model.dispose();
      throw new Error(`Field socket is not ready: ${side}`);
    }
    try {
      model.setCounts(this.counts[side]);
      model.setPhase?.(this.phases[side]);
      for (const zone of ['Grave', 'Exclude'] as const) model.hints?.setOn(zone, this.hints[side][zone]);
      socket.add(model.group);
    } catch (error) {
      model.dispose();
      throw error;
    }
    // Three dispatches synchronous added/childadded events during socket.add().
    if (this.disposed || this.requests[side] !== request) {
      model.dispose();
      return false;
    }
    const previous = this.models[side];
    this.models[side] = model;
    previous?.dispose();
    return true;
  }

  setCounts(side: GraveSide, counts: GraveCounts): void {
    graveIdleLabel('Grave', counts.Grave);
    graveIdleLabel('Exclude', counts.Exclude);
    this.counts[side] = { ...counts };
    this.models[side]?.setCounts(counts);
  }
  setPhase(side: GraveSide, phase: number): void {
    if (![1, 2, 3, 4].includes(phase)) throw new Error('Invalid Grave phase');
    if (this.phases[side] === phase) return;
    this.phases[side] = phase;
    this.models[side]?.setPhase?.(phase);
  }

  playEffect(side: GraveSide, zone: GraveZone, isIn: boolean): boolean {
    return this.models[side]?.effects?.trigger(zone, isIn) ?? false;
  }

  setHint(side: GraveSide, zone: GraveZone, on: boolean): void {
    if (typeof on !== 'boolean' || !['Grave', 'Exclude'].includes(zone))
      throw new Error('Invalid Grave hint parameter');
    if (this.disposed) return;
    this.hints[side][zone] = on;
    this.models[side]?.hints?.setOn(zone, on);
  }

  showHint(side: GraveSide, zone: GraveZone): boolean {
    if (this.disposed || !this.models[side]?.showHint(zone)) return false;
    this.hints[side][zone] = true;
    return true;
  }

  cancelEffects(side: GraveSide, zone?: GraveZone): void {
    this.models[side]?.effects?.cancel(zone);
  }

  setInteraction(side: GraveSide | null, zone: GraveZone | null, pressing: boolean): void {
    for (const candidate of ['near', 'far'] as const)
      this.models[candidate]?.setInteraction(candidate === side ? zone : null, pressing);
  }

  get pickTargets(): THREE.Object3D[] {
    return Object.values(this.models).flatMap((model) => model.pickTargets);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const side of ['near', 'far'] as const) {
      this.requests[side]++;
      this.models[side]?.dispose();
    }
    this.models = {};
    this.sockets = {};
  }
}
