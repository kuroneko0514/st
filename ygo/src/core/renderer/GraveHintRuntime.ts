import type * as THREE from 'three';
import { adaptSourceAnimationClip } from '../animation/SourceAnimationClip';
import type { DecodedSourceClip, BoundSourceClip } from '../animation/SourceAnimationClip';
import { bindSourceClip } from '../animation/DamageAnimationPlayer';
import type { GraveZone } from './GraveModel';

interface HintState {
  name: string;
  speed: number;
  transitions: Array<{ destination: number; exit_time: number; conditions: boolean[] }>;
  decoded: DecodedSourceClip;
  consumer: BoundSourceClip;
}
export interface GraveHintDocument {
  schema_version: number;
  id: string;
  side: string;
  source_sha256: string;
  controllers: Array<{
    zone: GraveZone;
    root: string;
    animator: string;
    controller: string;
    renderer: string;
    default_state: number;
    default_on: boolean;
    states: HintState[];
  }>;
}
interface HintPlayer {
  spec: GraveHintDocument['controllers'][number];
  root: THREE.Object3D;
  clips: ReturnType<typeof bindSourceClip>[];
  state: number;
  elapsed: number;
  on: boolean;
}

/** Bounded source highlight graph. Each state has one scale clip, zero-duration
 * exit-time edges and the bool On. Negative states sample the authored clip in
 * reverse. This does not instantiate ShowBgHint's external three-second burst. */
export class GraveHintRuntime {
  externalActivationParticlesConnected = false;
  private players = new Map<GraveZone, HintPlayer>();
  private disposed = false;

  constructor(
    readonly document: GraveHintDocument,
    group: THREE.Group,
    objects: Map<string, THREE.Group>,
  ) {
    if (document.schema_version !== 1 || document.controllers.length !== 2)
      throw new Error('Unsupported Grave hint document');
    for (const spec of document.controllers) {
      const root = objects.get(spec.root);
      if (!root || this.players.has(spec.zone) || !['Grave', 'Exclude'].includes(spec.zone))
        throw new Error('Invalid Grave hint Animator root');
      if (spec.default_on !== false || spec.default_state !== 0 || spec.states.length !== 4)
        throw new Error('Unsupported Grave hint graph');
      const clips = spec.states.map((state) => {
        if (!Number.isFinite(state.speed) || state.speed === 0 || state.transitions.length !== 1)
          throw new Error('Unsupported Grave hint state');
        for (const edge of state.transitions)
          if (
            !spec.states[edge.destination] ||
            edge.exit_time !== 1 ||
            edge.conditions.some((value) => typeof value !== 'boolean')
          )
            throw new Error('Unsupported Grave hint transition');
        const clip = adaptSourceAnimationClip(document.source_sha256, state.decoded, state.consumer);
        if (
          clip.bindings.length !== 1 ||
          clip.bindings[0].attribute !== 3 ||
          clip.bindings[0].type_id !== 4 ||
          clip.bindings[0].target_object_id !== spec.root
        )
          throw new Error('Grave hint requires its source root scale binding');
        const bound = bindSourceClip(group, clip);
        if (!(bound.duration > 0)) throw new Error('Invalid Grave hint clip duration');
        return bound;
      });
      this.players.set(spec.zone, { spec, root, clips, state: spec.default_state, elapsed: 0, on: false });
    }
    this.update(0);
  }

  setOn(zone: GraveZone, on: boolean): boolean {
    if (typeof on !== 'boolean' || !this.players.has(zone)) throw new Error('Invalid Grave hint parameter');
    if (this.disposed) return false;
    this.players.get(zone)!.on = on;
    this.update(0);
    return true;
  }

  update(delta: number): void {
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid Grave hint delta');
    if (this.disposed) return;
    for (const player of this.players.values()) {
      let visible = true;
      for (let node: THREE.Object3D | null = player.root; node; node = node.parent) visible &&= node.visible;
      if (!visible) continue;
      let remaining = delta;
      for (let iteration = 0; iteration < 8; iteration++) {
        const state = player.spec.states[player.state],
          clip = player.clips[player.state];
        const duration = clip.duration / Math.abs(state.speed);
        const step = Math.min(remaining, Math.max(0, duration - player.elapsed));
        player.elapsed += step;
        remaining -= step;
        const edge = state.transitions[0];
        if (player.elapsed + 1e-10 < duration || !edge.conditions.every((value) => value === player.on))
          break;
        player.state = edge.destination;
        player.elapsed = 0;
      }
      const state = player.spec.states[player.state],
        clip = player.clips[player.state];
      const elapsed = Math.min(player.elapsed * Math.abs(state.speed), clip.duration);
      const time = state.decoded.start_time + (state.speed < 0 ? clip.duration - elapsed : elapsed);
      clip.sample(time, 1, false);
    }
  }

  inspect() {
    return {
      disposed: this.disposed,
      external_activation_particles_connected: this.externalActivationParticlesConnected,
      controllers: [...this.players].map(([zone, player]) => ({
        zone,
        on: player.on,
        state: player.spec.states[player.state].name,
        elapsed: player.elapsed,
        speed: player.spec.states[player.state].speed,
        scale: player.root.scale.toArray(),
        animator: player.spec.animator,
        renderer: player.spec.renderer,
      })),
    };
  }

  dispose(): void {
    this.disposed = true;
  }
}
