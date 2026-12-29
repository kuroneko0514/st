import { resourceFetch } from '../resources/ResourceLoader';
import { assetURL } from "../resources/ResourceConfig";
import type * as THREE from 'three';

type DamagePhase = 1 | 2 | 3 | 4;
type DamageSide = 'near' | 'far';
export type FieldAnimationKind = 'start' | 'idle' | 'damage' | 'tap';

export interface DamageBinding {
  binding_index: number;
  resolved_path: string | null;
  /** Archive content / serialized file / GameObject pathID, never a display name. */
  target_object_id?: string;
  is_root_binding?: boolean;
  type_id: number;
  attribute: number;
  flat_channel_start: number;
  flat_channel_width: number;
  /** Unity material PPtr curves used by the original Mate/AvatarStand clips. */
  material_references?: string[];
  material_slot?: number;
}

interface StreamedKey {
  value: number;
  out_slope: number;
  in_slope: number | null;
  source_coefficients?: [number, number, number, number];
}

interface StreamedFrame {
  time: number | null;
  time_special: string | null;
  keys: Array<{
    channel_index: number;
    value: number;
    out_slope: number;
    in_slope: number | null;
    source_coefficients?: [number, number, number, number];
  }>;
}

export interface DamageClip {
  clip_name: string;
  logical_clip_name: string;
  role?: string;
  binding_root?: {
    root_game_object_name: string | null;
    root_game_object_path?: string;
    root_object_id?: string;
  };
  metadata: {
    start_time: number;
    stop_time: number;
  };
  bindings: DamageBinding[];
  channel_layout: {
    flat_channel_count: number;
    channel_storage: {
      streamed: { start: number; count: number };
      dense: { start: number; count: number };
      constant: { start: number; count: number };
    };
  };
  constant_values: number[];
  dense_clip: {
    begin_time: number;
    curve_count: number;
    frame_count: number;
    sample_rate: number;
    sample_array: number[];
  };
  streamed_clip: {
    decoded_frames: StreamedFrame[];
  };
}

interface DamageDocument {
  clips: DamageClip[];
}

interface FieldAnimationTrack {
  track_index: number;
  controller_name: string;
  controller_context_key?: string;
  layer_index: number;
  layer_name: string;
  state_machine_index: number;
  state_index: number;
  state_name: string;
  state_path: string;
  full_path: string;
  speed: number;
  loop: boolean;
  clip_indices: number[];
  is_default_state?: boolean;
  incoming_triggers?: string[];
  automatic_transitions?: Array<{
    destination_state: number;
    exit_time: number;
    duration: number;
    offset: number;
  }>;
}

interface FieldAnimationDocument {
  clips: DamageClip[];
  tracks: FieldAnimationTrack[];
}

interface TargetTable {
  root: THREE.Object3D;
  exact: Map<string, THREE.Object3D>;
  ambiguousPaths: Set<string>;
  bySourceId: Map<string, THREE.Object3D>;
  ambiguousIds: Set<string>;
}

interface ChannelKey {
  time: number;
  key: StreamedKey;
}

interface RestTransform {
  object: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  visible: boolean;
  rendererVisible?: boolean;
}

interface TransformSnapshot {
  object: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  visible: boolean;
  rendererVisible?: boolean;
}

const TRANSFORM_TYPE_ID = 4;
// CRC32 of Unity's serialized property names, verified against the bundles.
const GAME_OBJECT_ACTIVE = 2086281974; // m_IsActive
const RENDERER_ENABLED = 3305885265; // m_Enabled

function supportedBinding(binding: DamageBinding, table: TargetTable): boolean {
  // Unity also serializes unflagged vector components (CRC28 | component << 28).
  // Only admit a low ID if the addressed renderer actually published that setter.
  if (!binding.material_references && [23, 25, 96, 137, 199].includes(binding.type_id) &&
      (binding.attribute >>> 28) < 4) {
    return resolveBindingTarget(binding, table)?.userData.sourceMaterialSetters?.has(binding.attribute) === true;
  }
  return (
    binding.type_id === TRANSFORM_TYPE_ID ||
    binding.type_id === 198 ||
    (binding.type_id === 114 && [2110649717, 269488542, 1618666769, 4185109675].includes(binding.attribute)) ||
    binding.type_id === 212 ||
    (binding.type_id === 199 && binding.attribute === RENDERER_ENABLED) ||
    !!binding.material_references ||
    ([23, 25, 96, 137, 199].includes(binding.type_id) && binding.attribute >>> 28 >= 4) ||
    (binding.type_id === 1 && binding.attribute === GAME_OBJECT_ACTIVE) ||
    ([23, 25, 96, 137].includes(binding.type_id) && binding.attribute === RENDERER_ENABLED)
  );
}

function bindingPropertyKey(target: THREE.Object3D, binding: DamageBinding): string {
  // Quaternion and Euler curves write the same rotation property.
  const attribute = binding.type_id === TRANSFORM_TYPE_ID && binding.attribute === 4 ? 2 : binding.attribute;
  const canonical = !binding.material_references && [23, 25, 96, 137, 199].includes(binding.type_id) &&
    (attribute >>> 28) < 4 ? attribute | 0x40000000 : attribute;
  return `${target.uuid}:${binding.type_id}:${canonical}`;
}

function transitionName(fromPhase: DamagePhase, toPhase: DamagePhase): string | null {
  if (fromPhase === 1 && toPhase === 2) return 'DamagePhase1ToPhase2';
  if (fromPhase === 2 && toPhase === 3) return 'DamagePhase2ToPhase3';
  if (fromPhase === 3 && toPhase === 4) return 'DamagePhase3ToPhase4';
  return null;
}

function finiteFrames(clip: DamageClip): StreamedFrame[] {
  return clip.streamed_clip.decoded_frames.filter(frame => frame.time_special === null && frame.time !== null);
}

function buildStreamedKeys(clip: DamageClip): Map<number, ChannelKey[]> {
  const byChannel = new Map<number, ChannelKey[]>();
  for (const frame of finiteFrames(clip)) {
    for (const key of frame.keys) {
      const channelKeys = byChannel.get(key.channel_index) ?? [];
      channelKeys.push({
        time: frame.time as number,
        key: {
          value: key.value,
          out_slope: key.out_slope,
          in_slope: key.in_slope,
          source_coefficients: key.source_coefficients,
        },
      });
      byChannel.set(key.channel_index, channelKeys);
    }
  }
  for (const keys of byChannel.values()) {
    keys.sort((left, right) => left.time - right.time);
  }
  return byChannel;
}

function hermite(left: ChannelKey, right: ChannelKey, time: number): number {
  const polynomial = left.key.source_coefficients;
  if (time === right.time) return right.key.value;
  if (polynomial) {
    const dt = time - left.time;
    return ((polynomial[0] * dt + polynomial[1]) * dt + polynomial[2]) * dt + polynomial[3];
  }
  const dt = right.time - left.time;
  if (dt <= 0 || right.key.in_slope === null) return left.key.value;
  const u = Math.max(0, Math.min(1, (time - left.time) / dt));
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  return h00 * left.key.value + h10 * dt * left.key.out_slope + h01 * right.key.value + h11 * dt * right.key.in_slope;
}

function sampleStreamed(keys: ChannelKey[] | undefined, time: number): number {
  if (!keys || keys.length === 0) return 0;
  if (time <= keys[0].time) return keys[0].key.value;
  if (time >= keys[keys.length - 1].time) return keys[keys.length - 1].key.value;
  let low = 1,
    high = keys.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (keys[middle].time < time) low = middle + 1;
    else high = middle;
  }
  return hermite(keys[low - 1], keys[low], time);
}

/** Bind once per installed hierarchy. Sampling allocates no arrays and searches
 * only the channels used by supported properties. Unity Hermite tangents are
 * retained instead of baking the source curves at a guessed frame rate. */
export function bindSourceClip(group: THREE.Object3D, clip: DamageClip) {
  const table = createTargetTable(group, clip);
  const keys = buildStreamedKeys(clip);
  const values = new Array<number>(clip.channel_layout.flat_channel_count).fill(0);
  const storage = clip.channel_layout.channel_storage;
  const prepared = clip.bindings.filter(binding => supportedBinding(binding, table)).flatMap(binding => {
    const target = resolveBindingTarget(binding, table);
    if (!target) return [];
    const active = Array.from({ length: binding.flat_channel_width }, (_, i) =>
      channelHasData(clip, binding.flat_channel_start + i, keys),
    );
    if (!active.some(Boolean)) return [];
    const rotation = target.quaternion.clone();
    const rest = target.userData.originalRestPose as
      { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 } | undefined;
    const savedPosition = (rest?.p ?? target.position).clone(),
      savedScale = (rest?.s ?? target.scale).clone(),
      savedRotation = (rest?.q ?? target.quaternion).clone();
    const inverseRotation = savedRotation.clone().invert(),
      destination = target.quaternion.clone(),
      deltaRotation = target.quaternion.clone();
    return [
      {
        binding,
        target,
        active,
        rotation,
        savedPosition,
        savedScale,
        savedRotation,
        inverseRotation,
        destination,
        deltaRotation,
      },
    ];
  });
  return {
    duration: Math.max(0, clip.metadata.stop_time - clip.metadata.start_time),
    defaultProperties: prepared
      .filter(({ binding }) => [23, 25, 96, 114, 137, 198, 199, 212].includes(binding.type_id))
      .map(({ binding, target }) => ({
        key: bindingPropertyKey(target, binding),
        restore: () => {
          if (binding.material_references) { target.userData.sourceMaterialReferenceDefaults?.get(binding.material_slot)?.(); return; }
          const defaults =
            binding.type_id === 198
              ? target.userData.sourcePropertyDefaults
              : binding.type_id === 114
                ? target.userData.sourceTextDefaults
                : binding.type_id === 212
                  ? target.userData.sourceSpriteDefaults
                  : target.userData.sourceMaterialDefaults;
          defaults?.get(binding.attribute)?.();
        },
      })),
    sample(time: number, weight = 1, additive = false) {
      if (!Number.isFinite(time) || !Number.isFinite(weight)) return;
      for (const item of prepared) {
        const { binding, target, active } = item;
        for (let i = 0; i < binding.flat_channel_width; i++) {
          if (!active[i]) continue;
          const channel = binding.flat_channel_start + i;
          values[channel] =
            channel < storage.streamed.start + storage.streamed.count
              ? sampleStreamed(keys.get(channel), time)
              : channel < storage.dense.start + storage.dense.count
                ? sampleDense(clip, channel - storage.dense.start, time)
                : (clip.constant_values[channel - storage.constant.start] ?? 0);
        }
        if (weight >= 1 && !additive) {
          applyBinding(target, binding, values, active);
          continue;
        }
        if (binding.type_id === 4) {
          const offset = binding.flat_channel_start;
          if (binding.attribute === 1 || binding.attribute === 3) {
            const vector = binding.attribute === 1 ? target.position : target.scale;
            const rest = binding.attribute === 1 ? item.savedPosition : item.savedScale;
            for (let i = 0; i < 3; i++)
              if (active[i]) {
                const value = values[offset + i];
                vector.setComponent(
                  i,
                  additive
                    ? binding.attribute === 3
                      ? vector.getComponent(i) *
                        (1 +
                          (value / (Math.abs(rest.getComponent(i)) < 1e-12 ? 1e-12 : rest.getComponent(i)) - 1) *
                            weight)
                      : vector.getComponent(i) + (value - rest.getComponent(i)) * weight
                    : vector.getComponent(i) + (value - vector.getComponent(i)) * weight,
                );
              }
          } else {
            item.rotation.copy(target.quaternion);
            applyBinding(target, binding, values, active);
            item.destination.copy(target.quaternion);
            if (additive) {
              item.destination.premultiply(item.inverseRotation);
              item.deltaRotation.identity().slerp(item.destination, weight);
              target.quaternion.copy(item.rotation).multiply(item.deltaRotation);
            } else target.quaternion.copy(item.rotation).slerp(item.destination, weight);
          }
        } else if (weight >= 0.5) applyBinding(target, binding, values, active);
      }
    },
  };
}

function sampleDense(clip: DamageClip, denseChannel: number, time: number): number {
  const dense = clip.dense_clip;
  if (dense.curve_count <= 0 || dense.frame_count <= 0 || dense.sample_array.length === 0) return 0;
  const position = Math.max(0, Math.min(dense.frame_count - 1, (time - dense.begin_time) * dense.sample_rate));
  const leftIndex = Math.floor(position);
  const rightIndex = Math.min(leftIndex + 1, dense.frame_count - 1);
  const factor = position - leftIndex;
  const left = dense.sample_array[leftIndex * dense.curve_count + denseChannel] ?? 0;
  const right = dense.sample_array[rightIndex * dense.curve_count + denseChannel] ?? left;
  return left + (right - left) * factor;
}

function sampleChannels(clip: DamageClip, time: number, streamedKeys: Map<number, ChannelKey[]>): number[] {
  const layout = clip.channel_layout;
  const values: number[] = [];
  const streamed = layout.channel_storage.streamed;
  const dense = layout.channel_storage.dense;
  const constant = layout.channel_storage.constant;

  for (let channel = 0; channel < layout.flat_channel_count; channel += 1) {
    if (channel >= streamed.start && channel < streamed.start + streamed.count) {
      values.push(sampleStreamed(streamedKeys.get(channel), time));
    } else if (channel >= dense.start && channel < dense.start + dense.count) {
      values.push(sampleDense(clip, channel - dense.start, time));
    } else if (channel >= constant.start && channel < constant.start + constant.count) {
      values.push(clip.constant_values[channel - constant.start] ?? 0);
    } else {
      values.push(0);
    }
  }
  return values;
}

function channelHasData(clip: DamageClip, channel: number, streamedKeys: Map<number, ChannelKey[]>): boolean {
  const storage = clip.channel_layout.channel_storage;
  if (channel >= storage.streamed.start && channel < storage.streamed.start + storage.streamed.count) {
    return (streamedKeys.get(channel)?.length ?? 0) > 0;
  }
  if (channel >= storage.dense.start && channel < storage.dense.start + storage.dense.count) {
    return clip.dense_clip.frame_count > 0;
  }
  if (channel >= storage.constant.start && channel < storage.constant.start + storage.constant.count) {
    return true;
  }
  return false;
}

function objectPath(object: THREE.Object3D, group: THREE.Object3D): string {
  const parts: string[] = [];
  let current: THREE.Object3D | null = object;
  while (current && current !== group) {
    if (current.name) parts.push(current.name);
    current = current.parent;
  }
  return parts.reverse().join('/');
}

function createTargetTable(group: THREE.Object3D, clip: DamageClip): TargetTable {
  let root = group;
  const rootName = clip.binding_root?.root_game_object_name;
  const rootPath = clip.binding_root?.root_game_object_path;
  const rootId = clip.binding_root?.root_object_id;
  const hasRootId = rootId !== undefined;
  const roots: THREE.Object3D[] = [];
  group.traverse(object => {
    if (
      hasRootId
        ? object.userData.sourceObjectId === rootId
        : object.userData.isUnityNode &&
          (rootPath ? objectPath(object, group) === rootPath : rootName && object.name === rootName)
    )
      roots.push(object);
    if (!hasRootId && !rootName && object.userData.animationPath === '' && object.userData.isUnityNode) root = object;
  });
  if (hasRootId || rootName) {
    if (roots.length !== 1) throw new Error(`Animator root is missing or ambiguous: ${rootId ?? rootPath ?? rootName}`);
    root = roots[0];
  }
  const exact = new Map<string, THREE.Object3D>();
  const ambiguousPaths = new Set<string>();
  const bySourceId = new Map<string, THREE.Object3D>();
  const ambiguousIds = new Set<string>();
  root.traverse(object => {
    const id = object.userData.sourceObjectId;
    if (typeof id === 'string' && id.length > 0) {
      if (bySourceId.has(id)) ambiguousIds.add(id);
      else bySourceId.set(id, object);
    }
    if (!object.name) return;
    const path = objectPath(object, root);
    if (exact.has(path)) ambiguousPaths.add(path);
    else exact.set(path, object);
  });
  return { root, exact, ambiguousPaths, bySourceId, ambiguousIds };
}

function resolveBindingTarget(binding: DamageBinding, table: TargetTable): THREE.Object3D | null {
  const id = binding.target_object_id;
  if (id !== undefined) {
    const target = table.bySourceId.get(id);
    if (!target || table.ambiguousIds.has(id))
      throw new Error(`Animation source object is missing or ambiguous: ${id}`);
    if (binding.is_root_binding && target !== table.root)
      throw new Error(`Animation root binding targets a child: ${id}`);
    return target;
  }
  if (binding.is_root_binding) return table.root;
  const path = binding.resolved_path;
  if (!path) return null;
  if (table.ambiguousPaths.has(path)) throw new Error(`Animation target path is ambiguous: ${path}`);
  // The source ID and legacy path both stay within this Animator's subtree.
  return table.exact.get(path) ?? null;
}

function applyBinding(
  target: THREE.Object3D,
  binding: DamageBinding,
  values: number[],
  activeChannels: boolean[] = [],
): void {
  const start = binding.flat_channel_start;
  const channels = values;
  const width = binding.flat_channel_width;
  if (binding.material_references) {
    target.userData.sourceMaterialReference?.(binding.material_slot, binding.material_references[Math.round(channels[start])]);
    return;
  }
  if (binding.type_id === 198) {
    target.userData.sourcePropertySetters?.get(binding.attribute)?.(channels[start]);
    return;
  }
  if (binding.type_id === 114) {
    target.userData.sourceTextSetters?.get(binding.attribute)?.(channels[start]);
    return;
  }
  if (binding.type_id === 212) {
    const setter =
      target.userData.sourceSpriteSetters?.get(binding.attribute) ??
      target.userData.sourceMaterialSetters?.get(binding.attribute);
    if (setter) setter(channels[start]);
    else if (binding.attribute === RENDERER_ENABLED && target.userData.visualObject)
      target.userData.visualObject.visible = channels[start] >= 0.5;
    else throw Error('Unbound source SpriteRenderer property: ' + binding.attribute + ' on ' + target.name);
    return;
  }
  if (binding.type_id === 199 && binding.attribute === RENDERER_ENABLED) {
    target.userData.sourceParticle?.setRendererEnabled(channels[start] >= 0.5);
    return;
  }
  if (binding.type_id === 96 && binding.attribute === RENDERER_ENABLED) {
    target.userData.sourceMateTrail.setEnabled(channels[start] >= 0.5); return;
  }
  if (binding.type_id === 1 && binding.attribute === GAME_OBJECT_ACTIVE) {
    target.visible = channels[start + 0] >= 0.5;
    return;
  }
  if ([23, 25, 137].includes(binding.type_id) && binding.attribute === RENDERER_ENABLED) {
    const visual = target.userData.visualObject as THREE.Object3D | undefined;
    if (visual) visual.visible = target.userData.renderingAllowed !== false && channels[start + 0] >= 0.5;
    return;
  }
  if ([23, 25, 96, 137, 199].includes(binding.type_id)) {
    target.userData.sourceMaterialSetters?.get(binding.attribute)?.(channels[start]);
    return;
  }
  if (binding.type_id !== TRANSFORM_TYPE_ID) return;

  const isActive = (index: number): boolean => activeChannels[index] ?? true;

  switch (binding.attribute) {
    case 1:
      if (width >= 3 && isActive(0)) target.position.x = channels[start + 0];
      if (width >= 3 && isActive(1)) target.position.y = channels[start + 1];
      if (width >= 3 && isActive(2)) target.position.z = channels[start + 2];
      break;
    case 2:
      if (width >= 4) {
        if (isActive(0)) target.quaternion.x = channels[start + 0];
        if (isActive(1)) target.quaternion.y = channels[start + 1];
        if (isActive(2)) target.quaternion.z = channels[start + 2];
        if (isActive(3)) target.quaternion.w = channels[start + 3];
        target.quaternion.normalize();
      }
      break;
    case 3:
      if (width >= 3) {
        if (isActive(0)) target.scale.x = channels[start + 0];
        if (isActive(1)) target.scale.y = channels[start + 1];
        if (isActive(2)) target.scale.z = channels[start + 2];
      }
      break;
    case 4: {
      // Unity's Euler curves are degrees, applied extrinsically Z -> X -> Y
      // (qY*qX*qZ). Three.js represents that as intrinsic YXZ.
      if (width < 3) break;
      const rotation = target.rotation;
      if (rotation.order !== 'YXZ') rotation.reorder('YXZ');
      const radians = Math.PI / 180;
      rotation.set(
        isActive(0) ? channels[start + 0] * radians : rotation.x,
        isActive(1) ? channels[start + 1] * radians : rotation.y,
        isActive(2) ? channels[start + 2] * radians : rotation.z,
        'YXZ',
      );
      break;
    }
    default:
      break;
  }
}

export class DamageAnimationPlayer {
  private static instance: DamageAnimationPlayer | null = null;

  private assetBasePath = assetURL('mats');
  private documentCache = new Map<string, Promise<DamageDocument>>();
  private fieldDocumentCache = new Map<string, Promise<FieldAnimationDocument | null>>();
  private frameRuns = new WeakMap<WeakMap<THREE.Object3D, number>, WeakMap<THREE.Object3D, () => void>>();
  private playbackToken = new WeakMap<THREE.Object3D, number>();
  private fieldPlaybackToken = new WeakMap<THREE.Object3D, number>();
  private fieldLoopToken = new WeakMap<THREE.Object3D, number>();
  private fieldTransitionToken = new WeakMap<THREE.Object3D, number>();
  private fieldEffectPlaying = new WeakMap<THREE.Object3D, boolean>();
  private fieldEffectKind = new WeakMap<THREE.Object3D, Exclude<FieldAnimationKind, 'idle'>>();
  private fieldPhasePlaying = new WeakSet<THREE.Object3D>();
  private fieldIdlePhase = new WeakMap<THREE.Object3D, DamagePhase>();
  private fieldEffectBindings = new WeakMap<THREE.Object3D, Set<string>>();
  private warnedPaths = new Set<string>();
  private restPoses = new WeakMap<THREE.Object3D, RestTransform[]>();

  public static getInstance(): DamageAnimationPlayer {
    if (!this.instance) this.instance = new DamageAnimationPlayer();
    return this.instance;
  }

  public setAssetBasePath(path: string): void {
    this.assetBasePath = path.replace(/\/+$/, '');
  }

  public cancel(group: THREE.Object3D): void {
    this.advanceToken(this.playbackToken, group);
    // A phase transition owns the main damage clip, but the original Unity
    // setup can run DamagePhaseAll on another Animator layer at the same time.
    // Stop the ambient loop here while leaving that independent field effect
    // token alive; explicit teardown uses cancelFieldAnimations instead.
    this.invalidateFieldLoop(group);
    this.advanceToken(this.fieldTransitionToken, group);
    this.fieldPhasePlaying.delete(group);
    // A tap/start snapshot belongs to the old phase. DamagePhaseAll may run
    // on an independent layer during the new transition, so retain it.
    if (this.fieldEffectKind.get(group) !== 'damage') this.cancelFieldEffect(group);
  }

  public rememberRestPose(group: THREE.Object3D): void {
    if (this.restPoses.has(group)) return;
    const pose: RestTransform[] = [];
    group.traverse(object => {
      pose.push({
        object,
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
        visible: object.visible,
        rendererVisible: object.userData.visualObject?.visible,
      });
    });
    this.restPoses.set(group, pose);
  }

  private restoreRestPose(group: THREE.Object3D): void {
    for (const { object, position, quaternion, scale, visible, rendererVisible } of this.restPoses.get(group) ?? []) {
      object.position.copy(position);
      object.quaternion.copy(quaternion);
      object.scale.copy(scale);
      object.visible = visible;
      if (rendererVisible !== undefined) object.userData.visualObject.visible = rendererVisible;
    }
  }

  /** Reconstruct a phase deterministically, including backwards preview seeks.
   * One token owns the fetch and the entire sequence, so a cancelled P1->P4
   * request cannot resurrect its later clips after a reset or theme replacement.
   */
  public async setPhase(
    group: THREE.Object3D,
    matId: string,
    side: DamageSide,
    fromPhase: DamagePhase,
    toPhase: DamagePhase,
    animate = true,
    resumeIdle = false,
  ): Promise<boolean> {
    this.rememberRestPose(group);
    if (toPhase === 1) this.cancelFieldAnimations(group);
    else this.cancel(group);
    group.userData.requestedDamagePhase = toPhase;
    const token = this.playbackToken.get(group)!;
    this.fieldPhasePlaying.add(group);
    try {
      if (toPhase === 1) {
        this.restoreRestPose(group);
      } else {
        const document = await this.loadDocument(matId, side);
        if (this.playbackToken.get(group) !== token) return false;
        // Load supplemental layers before starting the main clip. A cold
        // network request must not delay the decorations until after impact.
        await this.loadFieldDocument(matId, side);
        if (this.playbackToken.get(group) !== token) return false;
        this.restoreRestPose(group);
        for (let phase = 2; phase <= toPhase; phase++) {
          const name = transitionName((phase - 1) as DamagePhase, phase as DamagePhase)!;
          const clip = this.selectClip(document, name);
          if (!clip) throw new Error(`Missing damage clip ${matId}:${side}:${name}`);
          if (animate && phase > fromPhase) {
            const fieldTransition = this.playFieldPhaseTransition(
              group,
              matId,
              side,
              (phase - 1) as DamagePhase,
              phase as DamagePhase,
              true,
            );
            const mainTransition = this.playClip(group, clip, token);
            const [fieldPlayed, mainPlayed] = await Promise.all([fieldTransition, mainTransition]);
            if (!mainPlayed) return false;
            if (fieldPlayed) console.info(`[DamageAnimationPlayer] Field transition ${name} played`);
          } else {
            this.applySample(
              group,
              clip,
              buildStreamedKeys(clip),
              createTargetTable(group, clip),
              clip.metadata.stop_time,
            );
            await this.playFieldPhaseTransition(
              group,
              matId,
              side,
              (phase - 1) as DamagePhase,
              phase as DamagePhase,
              false,
            );
          }
          if (this.playbackToken.get(group) !== token) return false;
        }
      }
    } finally {
      if (this.playbackToken.get(group) === token) this.fieldPhasePlaying.delete(group);
    }
    // Resume inside the same owner, rather than in a caller's unguarded await
    // continuation (which could resurrect a removed or reset field).
    if (this.playbackToken.get(group) !== token) return false;
    if (resumeIdle) await this.startFieldIdle(group, matId, side, toPhase);
    return this.playbackToken.get(group) === token;
  }

  private loadDocument(matId: string, side: DamageSide): Promise<DamageDocument> {
    const key = `${this.assetBasePath}/${matId}:${side}`;
    const existing = this.documentCache.get(key);
    if (existing) return existing;

    const request = resourceFetch(`${this.assetBasePath}/${matId}/damage_animations_${side}.json`)
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status} while loading ${key}`);
        return response.json() as Promise<DamageDocument>;
      })
      .catch(error => {
        this.documentCache.delete(key);
        throw error;
      });
    this.documentCache.set(key, request);
    return request;
  }

  private selectClip(document: DamageDocument, name: string): DamageClip | null {
    const candidates = document.clips.filter(clip => clip.logical_clip_name === name);
    return (
      candidates.find(clip => clip.role === 'damage_transition') ??
      candidates.find(clip => clip.role === 'primary_candidate') ??
      candidates[0] ??
      null
    );
  }

  private applySample(
    group: THREE.Object3D,
    clip: DamageClip,
    streamedKeys: Map<number, ChannelKey[]>,
    table: TargetTable,
    time: number,
    excludedBindings?: ReadonlySet<string>,
  ): void {
    const values = sampleChannels(clip, time, streamedKeys);
    for (const binding of clip.bindings) {
      if (!supportedBinding(binding, table)) continue;
      const path = binding.resolved_path;
      if (!path && !binding.is_root_binding && binding.target_object_id === undefined) {
        const key = `${group.name}:${clip.logical_clip_name}:${binding.binding_index}`;
        if (!this.warnedPaths.has(key)) {
          this.warnedPaths.add(key);
          console.warn(`[DamageAnimationPlayer] Unresolved non-root binding (type ${binding.type_id}): ${key}`);
        }
        continue;
      }
      const target = resolveBindingTarget(binding, table);
      if (!target) {
        if (!path) continue;
        const warningKey = `${group.name}:${path}`;
        if (!this.warnedPaths.has(warningKey)) {
          this.warnedPaths.add(warningKey);
          console.warn(`[DamageAnimationPlayer] Target path is not present in assembled field: ${path}`);
        }
        continue;
      }
      if (excludedBindings?.has(bindingPropertyKey(target, binding))) continue;
      const activeChannels = Array.from({ length: binding.flat_channel_width }, (_, index) =>
        channelHasData(clip, binding.flat_channel_start + index, streamedKeys),
      );
      if (!activeChannels.some(Boolean)) continue;
      applyBinding(target, binding, values, activeChannels);
    }
  }

  public async playTransition(
    group: THREE.Object3D,
    matId: string,
    side: DamageSide,
    fromPhase: DamagePhase,
    toPhase: DamagePhase,
  ): Promise<boolean> {
    const name = transitionName(fromPhase, toPhase);
    if (!name) return false;

    this.cancel(group);
    const token = this.playbackToken.get(group)!;
    const document = await this.loadDocument(matId, side);
    if (this.playbackToken.get(group) !== token) return false;
    const clip = this.selectClip(document, name);
    if (!clip) return false;
    return this.playClip(group, clip, token);
  }

  private playClip(group: THREE.Object3D, clip: DamageClip, token: number): Promise<boolean> {
    const table = createTargetTable(group, clip);
    const streamedKeys = buildStreamedKeys(clip);
    const startTime = clip.metadata.start_time;
    const stopTime = clip.metadata.stop_time;
    const duration = Math.max(0, stopTime - startTime);
    // Unity curves are absolute local TRS, including their constant channels.
    // Rebasing them against the current pose suppresses real swaps and carries
    // incorrect offsets from an interrupted or reset previous phase.
    this.applySample(group, clip, streamedKeys, table, startTime);

    return this.runFrames(group, this.playbackToken, token, elapsed => {
      this.applySample(group, clip, streamedKeys, table, startTime + Math.min(duration, elapsed));
      return elapsed >= duration;
    });
  }

  private advanceToken(tokens: WeakMap<THREE.Object3D, number>, group: THREE.Object3D): number {
    const token = (tokens.get(group) ?? 0) + 1;
    tokens.set(group, token);
    this.frameRuns.get(tokens)?.get(group)?.();
    return token;
  }

  private runFrames(
    group: THREE.Object3D,
    tokens: WeakMap<THREE.Object3D, number>,
    token: number,
    sample: (elapsed: number) => boolean,
  ): Promise<boolean> {
    if (tokens.get(group) !== token) return Promise.resolve(false);
    let runs = this.frameRuns.get(tokens);
    if (!runs) this.frameRuns.set(tokens, runs = new WeakMap());
    const active = runs;
    return new Promise((resolve, reject) => {
      const startedAt = performance.now();
      let elapsed = 0;
      let frame: number | undefined;
      let settled = false;
      const finish = () => {
        settled = true;
        if (active.get(group) === cancel) active.delete(group);
        if (frame !== undefined && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      };
      const cancel = () => { finish(); resolve(false); };
      const tick = (now: number) => {
        frame = undefined;
        if (settled) return;
        try {
          if (Number.isFinite(now)) elapsed = Math.max(elapsed, (now - startedAt) / 1000);
          const done = sample(elapsed);
          if (settled) return;
          if (done) { finish(); resolve(true); }
          else frame = requestAnimationFrame(tick);
        } catch (error) {
          finish();
          reject(error);
        }
      };
      active.set(group, cancel);
      try {
        frame = requestAnimationFrame(tick);
      } catch (error) {
        finish();
        reject(error);
      }
    });
  }

  private loadFieldDocument(matId: string, side: DamageSide): Promise<FieldAnimationDocument | null> {
    const key = `field:${this.assetBasePath}/${matId}:${side}`;
    const existing = this.fieldDocumentCache.get(key);
    if (existing) return existing;

    const request = resourceFetch(`${this.assetBasePath}/${matId}/field_animations_${side}.json`)
      .then(response => {
        if (!response.ok) throw Error(`HTTP ${response.status}`);
        return response.json() as Promise<FieldAnimationDocument>;
      })
      .catch(error => {
        if (this.fieldDocumentCache.get(key) === request) this.fieldDocumentCache.delete(key);
        console.warn('[DamageAnimationPlayer] Field animation document unavailable', matId, side, error);
        return null;
      });
    this.fieldDocumentCache.set(key, request);
    return request;
  }

  private fieldBindingTargets(prepared: ReturnType<DamageAnimationPlayer['prepareFieldTracks']>): {
    targets: Set<THREE.Object3D>;
    keys: Set<string>;
  } {
    const targets = new Set<THREE.Object3D>();
    const keys = new Set<string>();
    for (const item of prepared)
      for (const { clip, table } of item.clips) {
        for (const binding of clip.bindings) {
          if (!supportedBinding(binding, table)) continue;
          const target = resolveBindingTarget(binding, table);
          if (!target) continue;
          targets.add(target);
          keys.add(bindingPropertyKey(target, binding));
        }
      }
    return { targets, keys };
  }

  private captureTransformSnapshot(targets: Set<THREE.Object3D>): TransformSnapshot[] {
    const snapshot: TransformSnapshot[] = [];
    for (const object of targets) {
      snapshot.push({
        object,
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
        visible: object.visible,
        rendererVisible: object.userData.visualObject?.visible,
      });
    }
    return snapshot;
  }

  private restoreTransformSnapshot(snapshot: TransformSnapshot[]): void {
    for (const { object, position, quaternion, scale, visible, rendererVisible } of snapshot) {
      object.position.copy(position);
      object.quaternion.copy(quaternion);
      object.scale.copy(scale);
      object.visible = visible;
      if (rendererVisible !== undefined) object.userData.visualObject.visible = rendererVisible;
    }
  }

  private invalidateFieldLoop(group: THREE.Object3D): number {
    const token = this.advanceToken(this.fieldLoopToken, group);
    this.fieldIdlePhase.delete(group);
    return token;
  }

  public cancelFieldAnimations(group: THREE.Object3D): void {
    this.cancel(group);
    this.cancelFieldEffect(group);
  }

  private cancelFieldEffect(group: THREE.Object3D): void {
    this.advanceToken(this.fieldPlaybackToken, group);
    this.fieldEffectPlaying.delete(group);
    this.fieldEffectKind.delete(group);
    this.fieldEffectBindings.delete(group);
  }

  public isFieldEffectPlaying(group: THREE.Object3D): boolean {
    return this.fieldEffectPlaying.get(group) ?? false;
  }

  private fieldTrackText(document: FieldAnimationDocument, track: FieldAnimationTrack): string {
    const clipText = track.clip_indices
      .map(index => document.clips[index])
      .filter(Boolean)
      .flatMap(clip => [clip.clip_name, clip.logical_clip_name])
      .join(' ');
    return [track.layer_name, track.state_name, track.state_path, track.full_path, clipText].join(' ').toLowerCase();
  }

  private selectFieldTracks(
    document: FieldAnimationDocument,
    kind: FieldAnimationKind,
    phase: DamagePhase,
  ): FieldAnimationTrack[] {
    const tracks = document.tracks;
    if (kind === 'idle') {
      return tracks.filter(track => {
        if (!track.loop) return false;
        const text = this.fieldTrackText(document, track);
        const phaseSpecific =
          text.includes(`loopphase${phase}`) || new RegExp(`(?:^|[^a-z0-9])phase${phase}(?:[^0-9]|$)`).test(text);
        const phaseAll = text.includes('phaseall') || text.includes('loopall');
        const permanentDefault = track.is_default_state && !/^(start|end|tap|damage|otherside)/i.test(track.state_name);
        // Unity field controllers use several names for permanent layers:
        // PhaseAll, LoopPhase*, StartPhase and theme-specific *_PhaseAll.
        // The state loop flag is the authoritative part; only transient
        // damage states are excluded here.
        return (
          !text.includes('damage') &&
          !text.includes('phasetodamage') &&
          (phaseAll || phaseSpecific || text.includes('startphase') || permanentDefault)
        );
      });
    }

    if (kind === 'damage') {
      if (tracks.some(track => track.incoming_triggers)) {
        return tracks.filter(track => track.incoming_triggers?.includes('PhaseToDamagePhaseAll'));
      }
      return tracks.filter(track => {
        const text = this.fieldTrackText(document, track);
        return (
          (text.includes('damage') && text.includes('phaseall')) ||
          text.includes('phasetodamagephaseall') ||
          text.includes('damagetophaseall') ||
          text.includes('fielddamage')
        );
      });
    }

    if (kind === 'tap') {
      if (tracks.some(track => track.incoming_triggers)) {
        return tracks.filter(track =>
          track.incoming_triggers?.some(trigger => trigger === 'TapAll' || trigger === `TapPhase${phase}`),
        );
      }
      const phaseSpecific = tracks.filter(track => {
        const text = this.fieldTrackText(document, track);
        return text.includes(`tapphase${phase}`);
      });
      if (phaseSpecific.length > 0) return phaseSpecific;
      return tracks.filter(track => {
        const text = this.fieldTrackText(document, track);
        return (
          (text.includes('tapall') || text.includes('tap_') || text.includes(' tap')) &&
          !text.includes('start') &&
          !text.includes('wait') &&
          !track.loop
        );
      });
    }

    if (tracks.some(track => track.incoming_triggers)) {
      return tracks.filter(track => track.incoming_triggers?.includes('StartToPhase1'));
    }
    return tracks.filter(track => {
      const text = this.fieldTrackText(document, track);
      return text.includes('start') && !text.includes('wait') && !track.loop;
    });
  }

  private selectFieldTransitionTracks(
    document: FieldAnimationDocument,
    fromPhase: DamagePhase,
    toPhase: DamagePhase,
  ): FieldAnimationTrack[] {
    const transition = `damagephase${fromPhase}tophase${toPhase}`;
    return document.tracks.filter(track =>
      track.incoming_triggers
        ? track.incoming_triggers.includes(`DamagePhase${fromPhase}ToPhase${toPhase}`)
        : this.fieldTrackText(document, track).includes(transition),
    );
  }

  private prepareFieldTracks(
    group: THREE.Object3D,
    document: FieldAnimationDocument,
    tracks: FieldAnimationTrack[],
  ): Array<{
    track: FieldAnimationTrack;
    clips: Array<{
      clip: DamageClip;
      table: TargetTable;
      streamedKeys: Map<number, ChannelKey[]>;
      startTime: number;
      duration: number;
    }>;
    duration: number;
    delay: number;
  }> {
    const prepared = [] as Array<{
      track: FieldAnimationTrack;
      clips: Array<{
        clip: DamageClip;
        table: TargetTable;
        streamedKeys: Map<number, ChannelKey[]>;
        startTime: number;
        duration: number;
      }>;
      duration: number;
      delay: number;
    }>;

    for (const track of tracks) {
      const clips = [] as Array<{
        clip: DamageClip;
        table: TargetTable;
        streamedKeys: Map<number, ChannelKey[]>;
        startTime: number;
        duration: number;
      }>;
      for (const clipIndex of track.clip_indices) {
        const clip = document.clips[clipIndex];
        if (!clip) continue;
        try {
          clips.push({
            clip,
            table: createTargetTable(group, clip),
            streamedKeys: buildStreamedKeys(clip),
            startTime: clip.metadata.start_time,
            duration: Math.max(0, clip.metadata.stop_time - clip.metadata.start_time),
          });
        } catch (error) {
          console.warn(`[DamageAnimationPlayer] Field animation root unavailable: ${clip.clip_name}`, error);
        }
      }
      if (clips.length === 0) continue;
      const speed = Math.max(Math.abs(track.speed), 0.0001);
      prepared.push({
        track,
        clips,
        duration: Math.max(...clips.map(item => item.duration / speed)),
        delay: 0,
      });
    }
    return prepared;
  }

  private prepareFieldSequence(
    group: THREE.Object3D,
    document: FieldAnimationDocument,
    tracks: FieldAnimationTrack[],
  ): ReturnType<DamageAnimationPlayer['prepareFieldTracks']> {
    const sequence: ReturnType<DamageAnimationPlayer['prepareFieldTracks']> = [];
    for (const first of tracks) {
      let track: FieldAnimationTrack | undefined = first;
      let delay = 0;
      const visited = new Set<FieldAnimationTrack>();
      while (track && !visited.has(track)) {
        visited.add(track);
        const [item] = this.prepareFieldTracks(group, document, [track]);
        if (!item) break;
        item.delay = delay;
        sequence.push(item);
        // Follow source-authored exit-time edges. Blended/offset transitions
        // need a separate mixer; do not invent a crossfade here.
        const edge: NonNullable<FieldAnimationTrack['automatic_transitions']>[number] | undefined =
          track.automatic_transitions?.find(edge => edge.duration === 0 && edge.offset === 0);
        if (!edge) break;
        delay += item.duration * Math.max(0, edge.exit_time);
        const current: FieldAnimationTrack = track;
        track = document.tracks.find(
          (candidate): boolean =>
            candidate.controller_name === current.controller_name &&
            candidate.controller_context_key === current.controller_context_key &&
            candidate.layer_index === current.layer_index &&
            candidate.state_index === edge.destination_state,
        );
        if (track?.loop) break;
      }
    }
    return sequence;
  }

  private applyPreparedFieldTracks(
    group: THREE.Object3D,
    prepared: ReturnType<DamageAnimationPlayer['prepareFieldTracks']>,
    elapsed: number,
    loop: boolean,
  ): void {
    for (const item of prepared) {
      if (elapsed < item.delay) continue;
      const localElapsed = elapsed - item.delay;
      const speed = Math.max(Math.abs(item.track.speed), 0.0001);
      for (const preparedClip of item.clips) {
        const sourceTime =
          preparedClip.duration <= 0
            ? preparedClip.startTime
            : preparedClip.startTime +
              (loop
                ? (localElapsed * speed) % preparedClip.duration
                : Math.min(localElapsed * speed, preparedClip.duration));
        this.applySample(
          group,
          preparedClip.clip,
          preparedClip.streamedKeys,
          preparedClip.table,
          sourceTime,
          loop ? this.fieldEffectBindings.get(group) : undefined,
        );
      }
    }
  }

  private runPreparedFieldTracks(
    group: THREE.Object3D,
    prepared: ReturnType<DamageAnimationPlayer['prepareFieldTracks']>,
    token: number,
    loop: boolean,
    tokenMap: WeakMap<THREE.Object3D, number> = loop ? this.fieldLoopToken : this.fieldPlaybackToken,
  ): Promise<boolean> {
    const duration = Math.max(...prepared.map(item => item.delay + item.duration), 0);
    return this.runFrames(group, tokenMap, token, elapsed => {
      this.applyPreparedFieldTracks(group, prepared, elapsed, loop);
      return !loop && elapsed >= duration;
    });
  }

  public async startFieldIdle(
    group: THREE.Object3D,
    matId: string,
    side: DamageSide,
    phase: DamagePhase,
  ): Promise<boolean> {
    if (this.isFieldEffectPlaying(group) || this.fieldPhasePlaying.has(group)) return false;
    if (this.fieldIdlePhase.get(group) === phase) return true;
    const loopToken = this.invalidateFieldLoop(group);
    const document = await this.loadFieldDocument(matId, side);
    if (this.fieldLoopToken.get(group) !== loopToken || !document || !Array.isArray(document.tracks)) return false;
    const tracks = this.selectFieldTracks(document, 'idle', phase);
    const prepared = this.prepareFieldTracks(group, document, tracks);
    if (prepared.length === 0) return false;
    this.fieldIdlePhase.set(group, phase);
    void this.runPreparedFieldTracks(group, prepared, loopToken, true).catch(error => {
      if (this.fieldLoopToken.get(group) === loopToken) this.fieldIdlePhase.delete(group);
      console.warn('[DamageAnimationPlayer] Field idle sampling failed', error);
    });
    return true;
  }

  private async playFieldPhaseTransition(
    group: THREE.Object3D,
    matId: string,
    side: DamageSide,
    fromPhase: DamagePhase,
    toPhase: DamagePhase,
    animate: boolean,
  ): Promise<boolean> {
    const token = this.advanceToken(this.fieldTransitionToken, group);
    const document = await this.loadFieldDocument(matId, side);
    if (this.fieldTransitionToken.get(group) !== token || !document || !Array.isArray(document.tracks)) return false;

    const tracks = this.selectFieldTransitionTracks(document, fromPhase, toPhase);
    const prepared = this.prepareFieldTracks(group, document, tracks);
    if (prepared.length === 0) return false;

    if (!animate) {
      const duration = Math.max(...prepared.map(item => item.duration), 0);
      this.applyPreparedFieldTracks(group, prepared, duration, false);
      return true;
    }
    return this.runPreparedFieldTracks(group, prepared, token, false, this.fieldTransitionToken);
  }

  public async playFieldAnimation(
    group: THREE.Object3D,
    matId: string,
    side: DamageSide,
    kind: Exclude<FieldAnimationKind, 'idle'>,
    phase: DamagePhase,
  ): Promise<boolean> {
    if (kind === 'tap' && (this.isFieldEffectPlaying(group) || this.fieldPhasePlaying.has(group))) return false;

    const token = this.advanceToken(this.fieldPlaybackToken, group);
    // Reserve before the fetch as well: two taps on a cold document must not
    // replace each other while neither has reached its first frame yet.
    this.fieldEffectPlaying.set(group, true);
    this.fieldEffectKind.set(group, kind);
    try {
      const document = await this.loadFieldDocument(matId, side);
      if (this.fieldPlaybackToken.get(group) !== token || !document || !Array.isArray(document.tracks)) return false;

      const tracks = this.selectFieldTracks(document, kind, phase);
      const prepared =
        kind === 'start'
          ? this.prepareFieldSequence(group, document, tracks)
          : this.prepareFieldTracks(group, document, tracks);
      if (prepared.length === 0) return false;

      const { targets, keys } = this.fieldBindingTargets(prepared);
      this.fieldEffectBindings.set(group, keys);
      const snapshot = kind === 'tap' ? this.captureTransformSnapshot(targets) : null;
      try {
        const played = await this.runPreparedFieldTracks(group, prepared, token, false);
        return this.fieldPlaybackToken.get(group) === token && played;
      } finally {
        if (snapshot && this.fieldPlaybackToken.get(group) === token) this.restoreTransformSnapshot(snapshot);
      }
    } finally {
      // Only the current owner may release the flag or restart idle.
      if (this.fieldPlaybackToken.get(group) === token) {
        this.fieldEffectPlaying.delete(group);
        this.fieldEffectKind.delete(group);
        this.fieldEffectBindings.delete(group);
        const currentPhase = (group.userData.requestedDamagePhase ?? phase) as DamagePhase;
        await this.startFieldIdle(group, matId, side, currentPhase);
      }
    }
  }
}

export const damageAnimationPlayer = DamageAnimationPlayer.getInstance();
