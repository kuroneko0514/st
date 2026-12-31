import type * as THREE from 'three';
import { GraveIdleRuntime } from './GraveIdleRuntime';
import type { GraveIdleDocument } from './GraveIdleRuntime';
import type { GraveZone } from './GraveModel';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';

export type GraveEffectSound =
  'SE_CEMETARY_ABSORB' | 'SE_CEMETARY_GOOUT' | 'SE_EXCLUSION_ABSORB' | 'SE_EXCLUSION_GOOUT';
export type GraveEffectAudio = (name: GraveEffectSound, isCurrent: () => boolean) => void;
export interface GraveEffectsDocument extends GraveIdleDocument {
  groups: Record<string, { root: string; systems: string[]; particle: string; settings: { delay: number } }>;
}
interface PendingEffect {
  at: number;
  order: number;
  label: string;
  zone: GraveZone;
  sound?: GraveEffectSound;
}

/** DuelBGManager.PlayGraveEffect's two independent delays on a scene-owned clock.
 * Replacement/cancel invalidates queued callbacks and pending asynchronous audio;
 * that ownership policy is specific to the web runtime. */
export class GraveEffectTimeline {
  private time = 0;
  private order = 0;
  private pending: PendingEffect[] = [];
  private generation = { Grave: 0, Exclude: 0 };
  private disposed = false;
  private history: Array<{ label: string; at: number; sound?: GraveEffectSound }> = [];

  constructor(
    private groups: GraveEffectsDocument['groups'],
    private play: (label: string) => void,
    private audio: GraveEffectAudio = () => {},
  ) {
    for (const zone of ['Grave', 'Exclude'])
      for (const suffix of ['In', 'Out', 'Inend', 'Outend']) {
        const group = groups[zone + suffix];
        if (!group || !Number.isFinite(group.settings.delay) || group.settings.delay < 0)
          throw new Error(`Invalid source effect delay: ${zone + suffix}`);
      }
  }

  trigger(zone: GraveZone, isIn: boolean): boolean {
    if (zone !== 'Grave' && zone !== 'Exclude') throw new Error('Invalid Grave effect zone');
    if (typeof isIn !== 'boolean') throw new Error('Invalid Grave effect direction');
    if (this.disposed) return false;
    if (this.pending.length + 2 > 1024) throw new Error('Grave effect queue capacity exceeded');
    const main = zone + (isIn ? 'In' : 'Out');
    const sound =
      `${zone === 'Grave' ? 'SE_CEMETARY' : 'SE_EXCLUSION'}_${isIn ? 'ABSORB' : 'GOOUT'}` as GraveEffectSound;
    for (const label of [main, main + 'end'])
      this.pending.push({
        label,
        zone,
        at: this.time + this.groups[label].settings.delay,
        order: this.order++,
        ...(label === main ? { sound } : {}),
      });
    this.pending.sort((a, b) => a.at - b.at || a.order - b.order);
    return true;
  }

  advance(delta: number, simulate: (step: number) => void): void {
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid Grave effect delta');
    if (this.disposed) return;
    const target = this.time + delta;
    while (true) {
      // Events at the same time run in source registration order, with no
      // particle simulation between them. Zero-delay events run on this tick.
      while (this.pending.length && this.pending[0].at <= this.time) {
        const event = this.pending.shift()!;
        const generation = this.generation[event.zone];
        this.play(event.label);
        if (this.disposed) return;
        this.history.push({ label: event.label, at: event.at, ...(event.sound ? { sound: event.sound } : {}) });
        if (this.history.length > 64) this.history.shift();
        if (event.sound && generation === this.generation[event.zone]) {
          this.audio(event.sound, () => !this.disposed && generation === this.generation[event.zone]);
          if (this.disposed) return;
        }
      }
      if (this.time >= target) break;
      const next = Math.min(target, this.time + 1 / 60, this.pending[0]?.at ?? Infinity);
      simulate(next - this.time);
      if (this.disposed) return;
      this.time = next;
    }
    // Refresh material/render state even when advance(0) only dispatches events.
    simulate(0);
  }

  cancel(zone?: GraveZone): void {
    if (zone !== undefined && zone !== 'Grave' && zone !== 'Exclude') throw new Error('Invalid Grave effect zone');
    this.pending = this.pending.filter(event => zone !== undefined && event.zone !== zone);
    for (const candidate of ['Grave', 'Exclude'] as const)
      if (!zone || zone === candidate) this.generation[candidate]++;
  }

  inspect() {
    return {
      time: this.time,
      pending: this.pending.map(e => ({ ...e })),
      history: [...this.history],
      disposed: this.disposed,
    };
  }
  dispose(): void {
    if (this.disposed) return;
    this.cancel();
    this.disposed = true;
  }
}

export class GraveEffectsRuntime {
  readonly timeline: GraveEffectTimeline;
  private disposed = false;
  private constructor(
    readonly pool: GraveIdleRuntime,
    document: GraveEffectsDocument,
    audio?: GraveEffectAudio,
  ) {
    this.timeline = new GraveEffectTimeline(
      document.groups,
      label => {
        for (const id of document.groups[label].systems) this.pool.particles.get(id)?.playIfStopped();
      },
      audio,
    );
  }

  static async create(
    document: GraveEffectsDocument,
    group: THREE.Group,
    objects: Map<string, THREE.Group>,
    scene: SourceGraveSceneInputs,
    loadGeometry: (path: string) => Promise<THREE.BufferGeometry>,
    loadTexture: (path: string) => Promise<THREE.Texture>,
    audio?: GraveEffectAudio,
  ): Promise<GraveEffectsRuntime> {
    // The EffectTaskParticles pointer, not a name guess, determines the played root.
    for (const [label, spec] of Object.entries(document.groups)) {
      const root = document.systems.find(s => s.id === spec.particle);
      if (!root || root.node !== spec.root || root.label !== label || !spec.systems.includes(root.id))
        throw new Error(`Invalid source action ParticleSystem pointer: ${label}`);
    }
    // Validate scheduling before allocating GPU assets.
    new GraveEffectTimeline(document.groups, () => {});
    const pool = await GraveIdleRuntime.create(document, group, objects, scene, loadGeometry, loadTexture, 'effects');
    return new GraveEffectsRuntime(pool, document, audio);
  }
  trigger(zone: GraveZone, isIn: boolean): boolean {
    return this.timeline.trigger(zone, isIn);
  }
  cancel(zone?: GraveZone): void {
    if (this.disposed) return;
    this.timeline.cancel(zone);
    for (const [label, spec] of Object.entries(this.pool.document.groups))
      if (!zone || label.startsWith(zone)) for (const id of spec.systems) this.pool.particles.get(id)?.stop(true);
  }
  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    this.pool.refreshSceneInputs(scene);
  }
  update(delta: number, camera: THREE.Camera, scene: SourceGraveSceneInputs, backgroundDelta = delta): void {
    // Coroutine waits use scaled time; existing field-child particles cancel
    // acceleration. Newly instantiated activation effects retain their own clock.
    const ratio = delta > 0 ? backgroundDelta / delta : 1;
    if (!this.disposed) this.timeline.advance(delta, step => this.pool.update(step * ratio, camera, scene));
  }
  get renderObjects(): THREE.Object3D[] {
    return this.pool.renderObjects;
  }
  inspect() {
    return { ...this.pool.inspect(), timeline: this.timeline.inspect(), full_effects_accepted: false };
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.timeline.dispose();
    this.pool.dispose();
  }
}
