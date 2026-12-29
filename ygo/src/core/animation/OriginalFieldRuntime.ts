import type * as THREE from 'three';
import { bindSourceClip } from './DamageAnimationPlayer';
import type { DamageClip } from './DamageAnimationPlayer';
import stateDefaults from '../../../assets/data/source_field_state_defaults.json' with { type: 'json' };

interface Condition {
  condition_mode: number;
  event: string;
  event_threshold: number;
}
interface Edge {
  destination_state: number;
  conditions: Condition[];
  has_exit_time: boolean;
  exit_time: number;
  transition_duration: number;
  transition_offset: number;
  has_fixed_duration: boolean;
  can_transition_to_self: boolean;
}
interface State {
  state_index: number;
  name: string;
  speed: number;
  loop: boolean;
  blend_tree_constant_indices: number[];
  trees: Array<{ nodes: Array<{ clip_id: number; child_indices: number[] }> }>;
  transitions: Edge[];
}
interface Graph {
  clip_references: Array<{ document_clip_index: number | null }>;
  layers: Array<{ state_machine_index: number; default_weight: number; layer_blending_mode: number; name: string }>;
  state_machines: Array<{ default_state: number; states: State[]; any_state_transitions: Edge[] }>;
  parameters: Array<{ name: string; type: number; index: number }>;
  default_values: { bool_values: boolean[]; float_values: number[]; int_values: number[] };
}
interface Effect {
  path: string;
  label: number;
  playing_only_active: boolean;
  active_time: number;
  animator_path: string | null;
  particle_path: string | null;
  low_end_only: boolean;
}
export interface OriginalFieldDocument {
  schema_version: number;
  exact_exit_clock?: boolean;
  manager_name: string;
  clips: DamageClip[];
  controllers: Array<{ root_path: string; graph: Graph }>;
  effects: Effect[];
  additional_se: Array<{ animationName: string; seLabel: string; time: number }>;
}
interface Layer {
  graph: Graph;
  root: THREE.Object3D;
  rootPath: string;
  index: number;
  motionIndex: number;
  state: number;
  time: number;
  triggers: Set<string>;
  previous?: { state: number; time: number; elapsed: number; duration: number };
}
const labels: Record<string, number> = {
  StartToPhase1: 1,
  Phase1ToDamagePhase1: 7,
  DamagePhase1ToPhase1: 2,
  DamagePhase1ToPhase2: 12,
  Phase2ToDamagePhase2: 8,
  DamagePhase2ToPhase2: 3,
  DamagePhase2ToPhase3: 13,
  Phase3ToDamagePhase3: 9,
  DamagePhase3ToPhase3: 4,
  DamagePhase3ToPhase4: 14,
  Phase4ToDamagePhase4: 10,
  DamagePhase4ToPhase4: 5,
  DamagePhase4ToEnd: 15,
  PhaseToDamagePhaseAll: 11,
  DamagePhaseToPhaseAll: 16,
  DamagePhaseToNextPhaseAll: 25,
  EndWin: 18,
  EndLose: 19,
  TapPhase1: 20,
  TapPhase2: 21,
  TapPhase3: 22,
  TapPhase4: 23,
  TapAll: 24,
};

/** Browser adapter for BgEffectManagerInner/BgEffectSettingInner and the source
 * Animator graph. The owning scene supplies one clock for both half-fields. */
export class OriginalFieldRuntime {
  readonly managerName: string;
  private objects = new Map<string, THREE.Object3D>();
  private layers: Layer[] = [];
  private clips = new Map<number, ReturnType<typeof bindSourceClip>>();
  private activeUntil = new Map<Effect, number>();
  private parameters = new Map<string, Map<string, number | boolean>>();
  private pending: Array<{ at: number; sound: string; volume: number }> = [];
  private clock = 0;
  private tapUntil = 0;
  private disposed = false;
  private propertyDefaults: Array<() => void> = [];
  get isDisposed() {
    return this.disposed;
  }
  private rest: Array<{
    object: THREE.Object3D;
    p: THREE.Vector3;
    q: THREE.Quaternion;
    s: THREE.Vector3;
    visible: boolean;
    rendererVisible?: boolean;
  }> = [];

  constructor(
    private group: THREE.Object3D,
    readonly document: OriginalFieldDocument,
    private playSound: (name: string, volume?: number) => void = () => {},
  ) {
    this.managerName = document.manager_name;
    const visit = (object: THREE.Object3D, path: string) => {
      if (object.userData.isUnityNode) this.objects.set(path, object);
      for (const child of object.children) visit(child, path ? `${path}/${child.name}` : child.name);
    };
    for (const child of group.children) visit(child, child.name);
    for (const controller of document.controllers) {
      const root = this.objects.get(controller.root_path);
      if (!root) throw new Error(`Original Animator root missing: ${controller.root_path}`);
      const counts = new Map<number, number>();
      for (const [index, layer] of controller.graph.layers.entries()) {
        if (!controller.graph.state_machines[layer.state_machine_index].states.length) continue;
        const motionIndex = counts.get(layer.state_machine_index) ?? 0;
        counts.set(layer.state_machine_index, motionIndex + 1);
        this.layers.push({
          graph: controller.graph,
          root,
          rootPath: controller.root_path,
          index,
          motionIndex,
          state: controller.graph.state_machines[layer.state_machine_index].default_state,
          time: 0,
          triggers: new Set(),
        });
      }
      const values = new Map<string, number | boolean>();
      for (const parameter of controller.graph.parameters) {
        const defaults = controller.graph.default_values;
        values.set(
          parameter.name,
          parameter.type === 1
            ? (defaults.float_values[parameter.index] ?? 0)
            : parameter.type === 3
              ? (defaults.int_values[parameter.index] ?? 0)
              : (defaults.bool_values[parameter.index] ?? false),
        );
      }
      this.parameters.set(controller.root_path, values);
    }
    for (const object of this.objects.values()) {
      const pose = {
        object,
        p: object.position.clone(),
        q: object.quaternion.clone(),
        s: object.scale.clone(),
        visible: object.visible,
        rendererVisible: object.userData.visualObject?.visible,
      };
      object.userData.originalRestPose = { p: pose.p, q: pose.q, s: pose.s };
      this.rest.push(pose);
    }
    const defaults = new Map<string, () => void>();
    for (const controller of document.controllers) {
      // Flags are decoded from the source controllers, including the two
      // Mat_016 zone controllers that explicitly retain unanimated values.
      if ((stateDefaults.controllers as Record<string, boolean>)[controller.root_path] !== true) continue;
      for (const index of new Set(controller.graph.clip_references.map(reference => reference.document_clip_index))) {
        if (index === null) continue;
        for (const property of this.clip(index).defaultProperties) defaults.set(property.key, property.restore);
      }
    }
    this.propertyDefaults = [...defaults.values()];
    this.reset();
  }

  reset(): void {
    if (this.disposed) return;
    this.activeUntil.clear();
    this.pending.length = 0;
    this.tapUntil = 0;
    for (const pose of this.rest) {
      pose.object.position.copy(pose.p);
      pose.object.quaternion.copy(pose.q);
      pose.object.scale.copy(pose.s);
      pose.object.userData.sourceParticle?.resetAnimationProperties();
      pose.object.visible = pose.visible;
      if (pose.rendererVisible !== undefined) pose.object.userData.visualObject.visible = pose.rendererVisible;
    }
    for (const layer of this.layers) {
      layer.state = this.machine(layer).default_state;
      layer.time = 0;
      layer.previous = undefined;
      layer.triggers.clear();
    }
    for (const effect of this.document.effects) {
      if (effect.playing_only_active || effect.low_end_only) this.hide(effect);
    }
    this.update(0);
  }

  private machine(layer: Layer) {
    return layer.graph.state_machines[layer.graph.layers[layer.index].state_machine_index];
  }
  private state(layer: Layer, index = layer.state) {
    return this.machine(layer).states[index];
  }
  private motions(layer: Layer, state: State): number[] {
    const treeIndex = state.blend_tree_constant_indices[layer.motionIndex] ?? 0;
    const tree = state.trees[treeIndex];
    if (!tree) return [];
    // A single leaf is the source motion. Multi-leaf blend trees require their
    // authored weights; do not play all leaves at full weight.
    if (tree.nodes.length !== 1 || tree.nodes[0].child_indices.length) return [];
    const index = layer.graph.clip_references[tree.nodes[0].clip_id]?.document_clip_index;
    return index === null || index === undefined ? [] : [index];
  }
  private clip(index: number) {
    let clip = this.clips.get(index);
    if (!clip) {
      clip = bindSourceClip(this.group, this.document.clips[index]);
      this.clips.set(index, clip);
    }
    return clip;
  }
  private duration(layer: Layer, state: State) {
    return Math.max(...this.motions(layer, state).map(index => this.clip(index).duration), 0.00001);
  }
  private visible(object: THREE.Object3D): boolean {
    for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) if (!parent.visible) return false;
    return true;
  }
  private matches(layer: Layer, edge: Edge, triggers: ReadonlySet<string>) {
    if (edge.destination_state === layer.state && !edge.can_transition_to_self) return false;
    if (!this.machine(layer).states[edge.destination_state]) return false;
    const state = this.state(layer);
    if (
      edge.has_exit_time &&
      (layer.time * Math.abs(state.speed)) / this.duration(layer, state) + 1e-7 < edge.exit_time
    )
      return false;
    const values = this.parameters.get(layer.rootPath)!;
    return edge.conditions.every(condition => {
      const value = triggers.has(condition.event) ? true : (values.get(condition.event) ?? false);
      switch (condition.condition_mode) {
        case 1:
          return Boolean(value);
        case 2:
          return !value;
        case 3:
          return Number(value) > condition.event_threshold;
        case 4:
          return Number(value) < condition.event_threshold;
        case 6:
          return Number(value) === condition.event_threshold;
        case 7:
          return Number(value) !== condition.event_threshold;
        default:
          return false;
      }
    });
  }
  private enter(layer: Layer, edge: Edge) {
    const old = this.state(layer);
    const duration = edge.has_fixed_duration
      ? edge.transition_duration
      : (edge.transition_duration * this.duration(layer, old)) / Math.max(Math.abs(old.speed), 0.00001);
    const remaining = this.document.exact_exit_clock && edge.has_exit_time && duration === 0
      ? Math.max(0, layer.time - edge.exit_time*this.duration(layer, old)/Math.max(Math.abs(old.speed), 0.00001)) : 0;
    layer.previous = duration > 0 ? { state: layer.state, time: layer.time, elapsed: 0, duration } : undefined;
    layer.state = edge.destination_state;
    const next = this.state(layer);
    layer.time = remaining + (edge.transition_offset * this.duration(layer, next)) / Math.max(Math.abs(next.speed), 0.00001);
  }
  private dispatch(rootPath: string, trigger: string) {
    // SetTrigger remains latched until a matching transition can consume it.
    // This matters when one LP update sets several damage phase triggers.
    for (const layer of this.layers) if (layer.rootPath === rootPath) layer.triggers.add(trigger);
  }
  private activate(effect: Effect, trigger: string) {
    if (effect.low_end_only) return;
    const object = this.objects.get(effect.path);
    if (!object) return;
    const wasVisible = object.visible;
    object.visible = true;
    if (!wasVisible)
      for (const layer of this.layers)
        if (layer.root === object) {
          layer.state = this.machine(layer).default_state;
          layer.time = 0;
          layer.previous = undefined;
        }
    // Match MDPro3 BgEffectManagerInner: PlayTapAnimation keeps CheckTapAnimationEnd's
    // timer, while PlayAnimatorTrigger toggles SetActive(false/true) on non-animator
    // settings, cancelling Unity's CheckActiveTime coroutine so StartToPhase1 LOD
    // geometry (e.g. Mat_018 floor/border, Mat_041 fence_high), ambient loops, and
    // persistent damage effects stay visible instead of vanishing after 4 seconds.
    if (effect.playing_only_active && (trigger === 'TapAll' || effect.animator_path !== null)) {
      this.activeUntil.set(effect, this.clock + effect.active_time);
    }
    if (effect.animator_path) this.dispatch(effect.animator_path, trigger);
    if (!effect.animator_path) object.traverse(child => child.userData.sourceParticle?.play());
    if (effect.particle_path)
      this.objects.get(effect.particle_path)?.traverse(child => child.userData.sourceParticle?.play());
  }
  private hide(effect: Effect) {
    const object = this.objects.get(effect.path);
    if (object) object.visible = false;
  }

  trigger(trigger: string): void {
    if (this.disposed) return;
    const label = labels[trigger] ?? -1;
    const roots = new Set(
      this.document.controllers
        .filter(controller => !controller.root_path.includes('/'))
        .map(controller => controller.root_path),
    );
    for (const root of roots) this.dispatch(root, trigger);
    for (const effect of this.document.effects)
      if (effect.label === 0 || effect.label === label) this.activate(effect, trigger);
    for (const extra of this.document.additional_se)
      if (extra.animationName === trigger)
        this.pending.push({ at: this.clock + extra.time, sound: extra.seLabel, volume: 0.6 });
    this.update(0);
  }
  setBool(name: string, value: boolean): void {
    if (this.disposed) return;
    for (const controller of this.document.controllers)
      if (controller.graph.parameters.some(p => p.name === name && p.type === 4))
        this.parameters.get(controller.root_path)!.set(name, value);
  }
  /** Animator.Play's named-state path, used by MDPro3 Mate's state fallback. */
  playState(name: string): boolean {
    if (this.disposed) return false;
    for (const layer of this.layers) {
      const index = this.machine(layer).states.findIndex(state => state.name === name);
      if (index < 0) continue;
      layer.state = index; layer.time = 0; layer.previous = undefined; layer.triggers.clear();
      this.update(0);
      return true;
    }
    return false;
  }
  tap(): boolean {
    if (this.disposed || this.clock < this.tapUntil) return false;
    const effects = this.document.effects.filter(effect => effect.label === 24 && !effect.low_end_only);
    if (!effects.length) return false;
    this.tapUntil = this.clock + Math.max(1, ...effects.map(effect => effect.active_time));
    for (const effect of effects) this.activate(effect, 'TapAll');
    const id = this.managerName.match(/Mat_(\d+)/i)?.[1];
    if (id) {
      const sound = `SE_FIELD_MAT${id}_TAP`;
      this.playSound(sound);
      this.playSound(`${sound}_${/near/i.test(this.managerName) ? 'P' : 'R'}`);
    }
    this.update(0);
    return true;
  }
  private sample(layer: Layer, state: State, time: number, weight: number) {
    if (weight <= 0) return;
    for (const index of this.motions(layer, state)) {
      const clip = this.clip(index),
        duration = clip.duration;
      const elapsed = time * Math.abs(state.speed);
      const sourceTime =
        this.document.clips[index].metadata.start_time +
        (state.speed < 0
          ? duration - (state.loop && duration > 0 ? elapsed % duration : Math.min(elapsed, duration))
          : (state.loop && duration > 0 ? elapsed % duration : Math.min(elapsed, duration)));
      clip.sample(sourceTime, weight, layer.graph.layers[layer.index].layer_blending_mode === 1);
    }
  }
  update(delta: number): void {
    if (this.disposed || !Number.isFinite(delta) || delta < 0) return;
    this.clock += delta;
    // Evaluate layers from the authored pose each frame. Additive motions must
    // never accumulate their previous frame's displacement.
    for (const pose of this.rest) {
      pose.object.position.copy(pose.p);
      pose.object.quaternion.copy(pose.q);
      pose.object.scale.copy(pose.s);
    }
    for (const restore of this.propertyDefaults) restore();
    for (const [effect, until] of this.activeUntil)
      if (this.clock >= until) {
        this.hide(effect);
        this.activeUntil.delete(effect);
      }
    for (let i = this.pending.length - 1; i >= 0; i--)
      if (this.pending[i].at <= this.clock) {
        const event = this.pending.splice(i, 1)[0];
        this.playSound(event.sound, event.volume);
        if (this.disposed) return;
      }
    for (const layer of this.layers) {
      if (!this.visible(layer.root)) continue;
      layer.time += delta;
      if (layer.previous) {
        layer.previous.time += delta;
        layer.previous.elapsed += delta;
        if (layer.previous.elapsed >= layer.previous.duration) layer.previous = undefined;
      }
      if (!layer.previous) {
        const edge = [...this.machine(layer).any_state_transitions, ...this.state(layer).transitions].find(
          candidate =>
            (candidate.conditions.length > 0 || candidate.has_exit_time) &&
            this.matches(layer, candidate, layer.triggers),
        );
        if (edge) {
          this.enter(layer, edge);
          for (const condition of edge.conditions)
            if (layer.graph.parameters.some(parameter => parameter.name === condition.event && parameter.type === 9))
              layer.triggers.delete(condition.event);
        }
      }
      const weight = layer.index === 0 ? 1 : layer.graph.layers[layer.index].default_weight;
      if (layer.previous) {
        this.sample(layer, this.state(layer, layer.previous.state), layer.previous.time, weight);
        this.sample(
          layer,
          this.state(layer),
          layer.time,
          weight * Math.min(1, layer.previous.elapsed / layer.previous.duration),
        );
      } else this.sample(layer, this.state(layer), layer.time, weight);
    }
  }
  seekPhase(phase: number): void {
    if (this.disposed) return;
    this.reset();
    // Some source controllers default to an empty Start state and require the
    // StartToPhase1 trigger. Resetting alone leaves those fields frozen there.
    // Use each controller's first phase-bearing layer; independent Window/noise
    // layers can reuse Phase1 names without owning the field's damage phase.
    const roots = new Set<THREE.Object3D>();
    const phaseLayers = this.layers.filter(layer => {
      const states = this.machine(layer).states;
      if (roots.has(layer.root) || !states.some(state => state.name === 'Phase1') ||
          !states.some(state => state.name === 'Phase4')) return false;
      roots.add(layer.root);
      return true;
    });
    // Entrance effects can have their own wait -> Start controller even when
    // the main field already defaults to Phase1 (Mat_012's three-second fog).
    const entrances = this.layers.filter(layer => !phaseLayers.includes(layer) &&
      [...this.machine(layer).any_state_transitions, ...this.state(layer).transitions].some(edge =>
        edge.conditions.some(condition => condition.event === 'StartToPhase1')));
    this.trigger('StartToPhase1');
    const unfinished = () => phaseLayers.some(layer => this.state(layer).name !== 'Phase1' || layer.previous) ||
      entrances.some(layer => this.visible(layer.root) && (layer.previous || layer.triggers.has('StartToPhase1') ||
        (!this.state(layer).loop && Math.abs(this.state(layer).speed) > 0 &&
          layer.time * Math.abs(this.state(layer).speed) + 1e-7 < this.duration(layer, this.state(layer)))));
    for (let frame = 0; frame < 3600 && unfinished(); frame++) this.update(1 / 60);
    if (unfinished()) throw new Error(`Source field cannot settle initial phase: ${this.managerName}`);
    for (let next = 2; next <= phase; next++) {
      this.trigger(`DamagePhase${next - 1}ToPhase${next}`);
      // Deterministic preview seek, using the durations/speeds and exit edges
      // of the source state graph rather than restarting live damage playback.
      for (let frame = 0; frame < 240; frame++) this.update(1 / 30);
    }
  }
  animatorSnapshot() {
    const layer = this.layers[0];
    return { state: layer ? this.state(layer, layer.previous?.state ?? layer.state).name : '', inTransition: !!layer?.previous };
  }
  inspect() {
    return {
      manager: this.managerName,
      tapRemaining: Math.max(0, this.tapUntil - this.clock),
      layers: this.layers.map(layer => ({
        root: layer.rootPath,
        layer: layer.graph.layers[layer.index].name,
        state: this.state(layer).name,
        time: layer.time,
      })),
    };
  }
  dispose(): void {
    this.disposed = true;
    this.clips.clear();
    this.pending.length = 0;
    this.activeUntil.clear();
  }
}
