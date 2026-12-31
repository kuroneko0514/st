import { mateOpcodes, fieldEventSuffix, type FieldEventCursor } from './SourceDuelConfirmations';
import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';
import { bindSourceClip, type DamageClip } from '../animation/DamageAnimationPlayer';
import { OriginalFieldRuntime, type OriginalFieldDocument } from '../animation/OriginalFieldRuntime';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { SourcePeripheralLibrary } from './SourcePeripheralMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { bindMaterialProperties } from './SourceMaterial';
import { SourcePremiumMate, premiumMateRule, premiumMateIds } from './SourcePremiumMate';
import mateCatalog from '../../../assets/mates/catalog.json' with { type: 'json' };
import { SourceMateTrail } from './SourceMateTrail';
import premiumAssets from '../../../assets/mates/premium.json' with { type: 'json' };
import { bindSourceSkeleton } from './SourceSkinning';
import { SourceSkinningBounds } from './SourceSkinningBounds';

type Side = 0 | 1;
type EventClip = DamageClip & { events: Array<{ time: number; functionName: string; data: string }> };
type Original = OriginalFieldDocument & { clips: EventClip[]; controllers: Array<OriginalFieldDocument['controllers'][number] & { root_object: string; parent_object: string | null }> };
type Skin = { node: string; bones: string[]; bindposes: Record<string, number>[] };
type Prefab = CardModelView['prefab'] & { original: Original; skins: Skin[]; effect_labels?: Record<string, string>; mate_trails?: Array<{ node: string; config: Record<string, any>; materials: string[] }> };

/** Original Transform/Animator consumer shared by the two Guide and default Mate views. */
export class PeripheralView {
  mateId = 0;
  private static lastEvent = { label: '', time: -Infinity };
  private voice?: { frames: number; started: number; prefix: string; candidates: string[] };
  readonly view: CardModelView;
  readonly runtimes: OriginalFieldRuntime[] = [];
  private initialTriggers: string[][] = [];
  private sampledStates: Array<Array<{ state: string; time: number }>> = [];
  private readonly hasAudioEvents: boolean;
  private readonly defaults: Array<() => void> = [];
  private readonly trails: SourceMateTrail[] = [];
  private readonly skins: Array<{ mesh: THREE.Mesh; source: THREE.BufferGeometry; bones: THREE.Object3D[]; inverses: THREE.Matrix4[];
    inverse: THREE.Matrix4; matrices: THREE.Matrix4[]; previous: Float64Array; initialized: boolean; gpuBounds?: SourceSkinningBounds }> = [];
  constructor(readonly name: string, readonly library: SourcePeripheralLibrary, inputs: SourceGraveSceneInputs, private ownsLibrary = false) {
    this.view = library.create(name, library.sceneInputs(inputs));
    try {
    // DuelBGManager.ResetMateTransform resets position/rotation on the model,
    // while preserving its authored scale; stands retain their source TRS.
    if (/^[MV]\d/.test(name)) { this.view.root.position.set(0,0,0); this.view.root.quaternion.identity(); }
    const prefab = this.view.prefab as Prefab;
    this.hasAudioEvents = (prefab.original.clips as EventClip[]).some(clip =>
      (clip.events ?? []).some(e => ['PlayAnimationEventSe', 'NewEvent'].includes(e.functionName) && Boolean(e.data)),
    );
    for (let i=0; i<prefab.systems.length; i++) {
      const source = prefab.systems[i];
      if (source.config.CollisionModule.enabled)
        this.view.particles[i].collisionPlanes = (source as typeof source & { collision_planes: string[] }).collision_planes.map(id => this.view.objects.get(id)!);
    }
    for (const source of prefab.mate_trails ?? []) {
      const material = library.material(source.materials[0], library.sceneInputs(inputs)), node = this.view.objects.get(source.node)!;
      this.view.materials.push(material); bindMaterialProperties(node, [material]);
      const trail = new SourceMateTrail(node, this.view.group, source.config, material);
      this.trails.push(trail); this.view.meshes.push(trail.mesh);
    }
    const references = new Set(prefab.original.clips.flatMap(c => c.bindings.flatMap(b => b.material_references ?? [])));
    if (references.size) for (const r of prefab.renderers) {
      const node = this.view.objects.get(r.node)!, mesh = node.userData.visualObject as THREE.Mesh;
      const rest = [...mesh.material as THREE.Material[]], materials = new Map<string, THREE.Material>(r.materials.map((key, i) => [key, rest[i]]));
      for (const key of references) if (!materials.has(key)) {
        const material = library.material(key, library.sceneInputs(inputs)); materials.set(key, material); this.view.materials.push(material);
      }
      node.userData.sourceMaterialReference = (slot: number, key: string) => {
        (mesh.material as THREE.Material[])[slot] = materials.get(key)!;
        bindMaterialProperties(node, mesh.material as THREE.Material[]);
      };
      node.userData.sourceMaterialReferenceDefaults = new Map(rest.map((material, i) => [i, () => { (mesh.material as THREE.Material[])[i] = material; }]));
    }
    for (const controller of prefab.original.controllers) {
      const parent = controller.parent_object ? this.view.objects.get(controller.parent_object)! : this.view.group;
      const graph = structuredClone(controller.graph);
      const initial = graph.parameters.filter(p => p.type === 9 && graph.default_values.bool_values[p.index]).map(p => p.name);
      // Unity consumes a Trigger's true default once. The shared field adapter
      // stores bool defaults as parameter values, so supply these one-shot
      // defaults through SetTrigger instead of keeping them permanently true.
      for (const p of graph.parameters) if (p.type === 9) graph.default_values.bool_values[p.index] = false;
      const runtime = new OriginalFieldRuntime(parent, { ...prefab.original, controllers: [{ ...controller, graph }] }, sound => void fieldSoundPlayer.playSound(sound));
      this.runtimes.push(runtime); this.initialTriggers.push(initial);
      for (const name of initial) runtime.trigger(name);
    }
    for (const clip of prefab.original.clips) for (const p of bindSourceClip(this.view.group, clip).defaultProperties) this.defaults.push(p.restore);
    for (const source of prefab.skins) {
      const node = this.view.objects.get(source.node)!;
      const mesh = node.userData.visualObject as THREE.Mesh;
      const original = mesh.geometry;
      mesh.geometry = original.clone(); mesh.frustumCulled = false;
      const skin = { mesh, source: original, bones: source.bones.map(id => this.view.objects.get(id)!),
        inverses: source.bindposes.map(p => new THREE.Matrix4().set(...Array.from({ length: 16 }, (_, i) => p['e' + Math.floor(i / 4) + i % 4]) as Parameters<THREE.Matrix4['set']>)),
        inverse: new THREE.Matrix4(), matrices: source.bones.map(() => new THREE.Matrix4()),
        previous: new Float64Array(source.bones.length * 16), initialized: false, gpuBounds: undefined as SourceSkinningBounds | undefined };
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        bindSourceSkeleton(mesh as THREE.SkinnedMesh, skin.bones, skin.inverses);
        skin.gpuBounds = new SourceSkinningBounds(mesh, original, skin.matrices);
        mesh.userData.sourceSkinningBounds = () => skin.gpuBounds!.get();
        mesh.userData.sourceShadowBounds = () => skin.gpuBounds!.getConservative();
      }
      this.skins.push(skin);
    }
    this.skin();
    } catch (error) { this.dispose(); throw error; }
  }
  trigger(name: string) { for (const runtime of this.runtimes) runtime.trigger(name); }
  hasTrigger(name: string) { return (this.view.prefab as Prefab).original.controllers.some(c => c.graph.parameters.some(p => p.type === 9 && p.name === name)); }
  hasMotion(names: string[]) {
    const original = (this.view.prefab as Prefab).original;
    return names.some(name => this.hasTrigger(name) || original.controllers.some(c => c.graph.state_machines.some(m => m.states.some(s => s.name === name))) ||
      original.clips.some(c => c.clip_name.toLowerCase().includes(name.toLowerCase())));
  }
  change(names: string[]) {
    const original = (this.view.prefab as Prefab).original;
    for (const name of names) {
      let controller = original.controllers.findIndex(c => c.graph.parameters.some(p => p.type === 9 && p.name === name));
      let played = controller >= 0;
      if (played) this.runtimes[controller].trigger(name);
      else controller = this.runtimes.findIndex(runtime => runtime.playState(name));
      played ||= controller >= 0;
      if (!played) {
        const clip = original.clips.filter(c => c.clip_name.toLowerCase().includes(name.toLowerCase())).sort((a,b) => b.metadata.stop_time-a.metadata.stop_time)[0];
        if (clip) for (const [i,c] of original.controllers.entries()) {
          const states = c.graph.state_machines.flatMap(m => m.states);
          const state = states.find(s => s.trees.some(t => t.nodes.some(n => original.clips[c.graph.clip_references[n.clip_id]?.document_clip_index ?? -1] === clip)));
          if (state && this.runtimes[i].playState(state.name)) { controller = i; played = true; break; }
        }
      }
      if (played) {
        const clips = original.controllers[controller].graph.clip_references.map(r => original.clips[r.document_clip_index ?? -1]).filter(Boolean);
        const lower = name.toLowerCase();
        const duration = Math.max(0, ...clips.filter(c => c.clip_name.toLowerCase().includes(lower) || (lower.startsWith('change') && c.clip_name.toLowerCase().includes('change')))
          .map(c => c.metadata.stop_time-c.metadata.start_time));
        return { played: true, duration: duration || (lower.startsWith('change') ? 1.35 : 0) };
      }
    }
    return { played: false, duration: 0 };
  }
  snapshot() {
    const hints = ['Entry','Attack','Damage','Victory','Defeat','Tap','Tap1','Tap2','Random1','Random2','Wait2','Wait3','Change','Change1','Change2','ChangeBack','ChangePreHide'];
    const graphs = (this.view.prefab as Prefab).original.controllers;
    const primary = graphs.map((c,index) => ({ index, score: hints.filter(name => c.graph.parameters.some(p => p.type===9 && p.name===name)).length })).sort((a,b)=>b.score-a.score)[0]?.index;
    return this.runtimes[primary ?? 0]?.animatorSnapshot() ?? { state: '', inTransition: false };
  }
  effectOrigin(): [number, number, number] { return this.view.root.getWorldPosition(new THREE.Vector3()).toArray(); }
  playEffect(label: string | null) {
    const labels = (this.view.prefab as Prefab).effect_labels ?? {};
    if (!label || !labels[label]) return false;
    for (const [name, id] of Object.entries(labels)) this.view.objects.get(id)!.visible = name === label;
    const root = this.view.objects.get(labels[label])!;
    for (let i=0;i<this.view.prefab.systems.length;i++) {
      const node = this.view.objects.get(this.view.prefab.systems[i].node)!;
      for (let parent: THREE.Object3D | null = node; parent; parent = parent.parent) if (parent === root) {
        node.visible = true; this.view.particles[i].play(); break;
      }
    }
    return true;
  }
  playMate(action: string) {
    const voices = (premiumAssets.voices as Record<string, Record<string, string[]>>)[this.mateId];
    const voiceCandidates = voices?.[action === 'GetDamage' ? 'Damage' : action];
    if (voiceCandidates) this.voice = { frames: 2, started: performance.now(), prefix: this.mateId === 1003005 ? 'SE_M14676_' : 'SE_M15702_', candidates: voiceCandidates };
    let candidates = [action === 'GetDamage' ? 'Damage' : action];
    if (action === 'Tap') {
      const names = ['Tap', 'Tap1', 'Tap2'], start = Math.floor(Math.random() * 3);
      candidates = names.map((_, i) => names[(start + i) % 3]);
    } else if (action === 'Random') {
      candidates = [...(Math.random() < .2 ? ['Wait3', 'Wait2'] : ['Wait2', 'Wait3']),
        ...(Math.random() < .5 ? ['Random2', 'Random1'] : ['Random1', 'Random2']), 'Normal'];
    }
    const graphs = (this.view.prefab as Prefab).original.controllers.map(c => c.graph);
    const hints = ['Entry','Attack','Damage','Victory','Defeat','Tap','Tap1','Tap2','Random1','Random2','Wait2','Wait3','Change','Change1','Change2','ChangeBack','ChangePreHide'];
    const primary = graphs.map((g, index) => ({ index, score: hints.filter(name => g.parameters.some(p => p.type === 9 && p.name === name)).length }))
      .sort((a,b) => b.score - a.score)[0]?.index;
    const ordered = [primary, ...graphs.map((_, i) => i).filter(i => i !== primary)].filter((i): i is number => i !== undefined);
    for (const name of candidates) {
      const index = ordered.find(i => graphs[i].parameters.some(p => p.type === 9 && p.name === name));
      if (index !== undefined) { this.runtimes[index].trigger(name); return; }
      const states = name.startsWith('Tap') ? ['Tap','Tap1','Tap2'] : ['Wait2','Wait3','Random1','Random2','Normal'].includes(name)
        ? ['Random1','Random2','Wait2','Wait3','Normal'] : [name];
      for (const runtime of this.runtimes) for (const state of states) if (runtime.playState(state)) return;
    }
  }
  reset() { this.voice = undefined; this.sampledStates = []; this.trails.forEach(t => t.reset()); this.view.reset(); this.runtimes.forEach((runtime, i) => { runtime.reset(); for (const name of this.initialTriggers[i]) runtime.trigger(name); }); }
  private skin(worldReady = false) {
    if (!this.skins.length) return;
    if (!worldReady) this.view.group.updateWorldMatrix(true, true);
    for (const skin of this.skins) {
      const { mesh, source, bones, inverses, matrices, previous } = skin;
      let visible = true;
      for (let node: THREE.Object3D | null = mesh; node; node = node.parent) if (!node.visible) { visible = false; break; }
      if (!visible) continue;
      skin.inverse.copy(mesh.matrixWorld).invert();
      if (skin.gpuBounds) (mesh as THREE.SkinnedMesh).bindMatrixInverse.copy(skin.inverse);
      let changed = !skin.initialized;
      for (let b = 0; b < bones.length; b++) {
        const elements = matrices[b].copy(skin.inverse).multiply(bones[b].matrixWorld).multiply(inverses[b]).elements;
        for (let axis = 0; axis < 16; axis++) {
          const index = b * 16 + axis;
          if (previous[index] !== elements[axis]) changed = true;
          previous[index] = elements[axis];
        }
      }
      if (!changed) continue;
      skin.initialized = true;
      if (skin.gpuBounds) {
        skin.gpuBounds.invalidate();
        (mesh as THREE.SkinnedMesh).skeleton.update();
        continue;
      }
      const position = source.getAttribute('position'), normal = source.getAttribute('normal'), tangent = source.getAttribute('sourceTangent'),
        indices = source.getAttribute('skinIndex'), weights = source.getAttribute('skinWeight');
      const out = mesh.geometry.getAttribute('position'), outNormal = mesh.geometry.getAttribute('normal'), outTangent = mesh.geometry.getAttribute('sourceTangent');
      for (let i = 0; i < position.count; i++) {
        const sourceX = position.getX(i), sourceY = position.getY(i), sourceZ = position.getZ(i);
        const nx = normal?.getX(i) ?? 0, ny = normal?.getY(i) ?? 0, nz = normal?.getZ(i) ?? 0;
        const tx = tangent?.getX(i) ?? 0, ty = tangent?.getY(i) ?? 0, tz = tangent?.getZ(i) ?? 0;
        let px = 0, py = 0, pz = 0, nnx = 0, nny = 0, nnz = 0, ttx = 0, tty = 0, ttz = 0;
        for (let b = 0; b < indices.itemSize; b++) {
          // Unity's missing BlendWeight channel 12 reads offset 16 of its
          // UNorm8 default stream: uint 0x000000ff => (1,0,0,0).
          // AddDefaultStreamsToChannelInfo 180494503/50c; default buffer 1806c0826.
          const weight = weights ? (b < weights.itemSize ? weights.array[i * weights.itemSize + b] : 0) : b === 0 ? 1 : 0;
          if (!weight) continue;
          const m = matrices[indices.array[i * indices.itemSize + b]].elements;
          px += (m[0] * sourceX + m[4] * sourceY + m[8] * sourceZ + m[12]) * weight;
          py += (m[1] * sourceX + m[5] * sourceY + m[9] * sourceZ + m[13]) * weight;
          pz += (m[2] * sourceX + m[6] * sourceY + m[10] * sourceZ + m[14]) * weight;
          nnx += (m[0] * nx + m[4] * ny + m[8] * nz) * weight;
          nny += (m[1] * nx + m[5] * ny + m[9] * nz) * weight;
          nnz += (m[2] * nx + m[6] * ny + m[10] * nz) * weight;
          if (tangent) {
            ttx += (m[0] * tx + m[4] * ty + m[8] * tz) * weight;
            tty += (m[1] * tx + m[5] * ty + m[9] * tz) * weight;
            ttz += (m[2] * tx + m[6] * ty + m[10] * tz) * weight;
          }
        }
        out.setXYZ(i, px, py, pz); outNormal?.setXYZ(i, nnx, nny, nnz);
        if (outTangent && tangent) outTangent.setXYZW(i, ttx, tty, ttz, tangent.getW(i));
      }
      out.needsUpdate = true; if (outNormal) outNormal.needsUpdate = true; if (outTangent) outTangent.needsUpdate = true;
    }
  }
  update(delta: number, camera: THREE.Camera, inputs: SourceGraveSceneInputs, animationDelta = delta) {
    const before = this.hasAudioEvents ? this.sampledStates : null;
    for (const restore of this.defaults) restore();
    for (const runtime of this.runtimes) runtime.update(animationDelta);
    if (this.hasAudioEvents && before) {
      const prefab = this.view.prefab as Prefab;
      this.runtimes.forEach((runtime, ri) => runtime.inspect().layers.forEach((layer, li) => {
        const old = before[ri]?.[li], graph = prefab.original.controllers[ri].graph;
        const sourceLayer = graph.layers.findIndex(l => l.name === layer.layer);
        const machine = graph.layers[sourceLayer].state_machine_index;
        const motion = graph.layers.slice(0, sourceLayer).filter(l => l.state_machine_index === machine).length;
        const state = graph.state_machines[machine].states.find(s => s.name === layer.state)!;
        const tree = state.trees[state.blend_tree_constant_indices[motion] ?? 0];
        if (!tree) return;
        for (const node of tree.nodes) {
          const index = graph.clip_references[node.clip_id]?.document_clip_index;
          if (index === null || index === undefined) continue;
          const clip = prefab.original.clips[index], duration = clip.metadata.stop_time - clip.metadata.start_time;
          const previous = old?.state === layer.state && layer.time >= old.time ? old.time * Math.abs(state.speed) : -1e-9;
          const now = layer.time * Math.abs(state.speed);
          for (const e of clip.events ?? []) {
            if (!['PlayAnimationEventSe','NewEvent'].includes(e.functionName) || !e.data) continue;
            const at = state.loop && duration > 0 ? Math.floor(Math.max(previous, 0) / duration) * duration + e.time : e.time;
            if ((previous < at && now >= at) || (state.loop && duration > 0 && previous < at + duration && now >= at + duration)) {
              PeripheralView.lastEvent = { label: e.data, time: performance.now() };
              void fieldSoundPlayer.playSound(e.data, .4);
            }
          }
        }
      }));
      this.sampledStates = this.runtimes.map(r => r.inspect().layers);
    }
    if (this.voice && --this.voice.frames === 0) {
      const voice = this.voice; this.voice = undefined;
      if (PeripheralView.lastEvent.time < voice.started || !PeripheralView.lastEvent.label.toLowerCase().startsWith(voice.prefix.toLowerCase()))
        void fieldSoundPlayer.playSound(voice.candidates[Math.floor(Math.random() * voice.candidates.length)], .4);
    }
    const scene = this.library.sceneInputs(inputs);
    this.view.update(animationDelta, camera, scene);
    // CardModelView already applies cardSceneInputs(scene) to these same uniforms
    // and updates the complete hierarchy after posing. Do each operation once.
    this.skin(true);
    this.trails.forEach(t => t.update(animationDelta, camera));
  }
  get skinning() { return { gpu: this.skins.filter(s => !!s.gpuBounds).length, cpu: this.skins.filter(s => !s.gpuBounds).length }; }
  get shaderObjects(): THREE.Object3D[] { return this.trails.map(trail => trail.mesh); }
  inspect() { return { name: this.name, renderers: this.view.meshes.length, skins: this.skins.length, skinning: this.skinning, animation: this.runtimes.map(r => r.inspect()) }; }
  dispose() { for (const runtime of this.runtimes) runtime.dispose(); for (const trail of this.trails) trail.dispose(); for (const skin of this.skins) { if (skin.gpuBounds) (skin.mesh as THREE.SkinnedMesh).skeleton.dispose(); skin.mesh.geometry.dispose(); } this.view.dispose(); if (this.ownsLibrary) this.library.dispose(); }
}

/** DuelBGManager default 1000001 / 1110001, with source models and PlayableGuide. */
export class SourceDuelPeripherals {
  readonly ready: Promise<void>;
  /** Prepare every forked form/effect before it can become visible during play. */
  prepareAppearance?: (libraries: SourcePeripheralLibrary[], objects: THREE.Object3D[]) => Promise<() => void>;
  private prepared: Array<Partial<Record<'mate' | 'stand', () => void>>> = [{}, {}];
  get requiresSceneDepth() {
    const consumes = (model?: PeripheralView) => {
      if (!model?.view.group.visible) return false;
      for (let parent = model.view.group.parent; parent; parent = parent.parent) if (!parent.visible) return false;
      return model.view.requiresSceneDepth;
    };
    if (this.matesEnabled) {
      for (let side = 0; side < this.mates.length; side++) {
        const forms = this.forms[side];
        if (!forms) {
          if (consumes(this.mates[side])) return true;
        } else {
          // Premium mates can display two forms during a transition.
          for (const form of forms.values()) if (consumes(form)) return true;
        }
      }
    }
    return this.stands.some(consumes) || this.guides.some(consumes) ||
      this.effects.some(effect => effect.life > 0 && consumes(effect.view));
  }
  get skinning() {
    return [...this.mateViews, ...this.stands, ...this.guides].reduce((total, view) => {
      if (view) { const count = view.skinning; total.gpu += count.gpu; total.cpu += count.cpu; }
      return total;
    }, { gpu: 0, cpu: 0 });
  }
  private get mateViews() { return this.mates.flatMap((mate, side) => this.forms[side] ? [...this.forms[side]!.values()] : mate ? [mate] : []); }
  get shadowCasters(): THREE.Mesh[] {
    const activeViews = this.matesEnabled ? [...this.mateViews, ...this.stands] : [...this.stands];
    return activeViews.flatMap(v => v?.view.meshes.filter(m => m.castShadow) ?? []);
  }
  get depthTransparentObjects(): THREE.Object3D[] { return [...this.colliders, ...this.guides.flatMap(g => g?.view.renderObjects ?? []), ...[...this.mateViews, ...this.stands, ...this.effects.map(e => e.view)].flatMap(m => m?.view.particles.flatMap(p => p.renderObject ? [p.renderObject] : []) ?? [])]; }
  private disposed = false;
  private matesEnabled = true;
  private animationThrottle = 1;
  private animationFrame = 0;
  private throttledFarDelta = 0;
  private throttledFarBgDelta = 0;

  public setAnimationThrottle(interval: number): void {
    const next = Number.isFinite(interval) ? Math.max(1, Math.trunc(interval)) : 1;
    if (next === this.animationThrottle) return;
    this.animationThrottle = next;
    this.animationFrame = 0;
  }

  public setMatesEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.matesEnabled) return;
    this.matesEnabled = next;
    for (const side of [0, 1] as const) {
      const id = this.choices[side].mate;
      if (!next) {
        // Detach and release forked geometry, shaders, forms, effects and colliders.
        void this.replace(side, 'mate', id).catch(error => console.warn('[Mate] 释放失败', error));
      } else if (id) {
        const model = mateCatalog.mates.find(m => m.id === id)?.prefabs.model;
        if (model) void this.replace(side, 'mate', id, model).catch(error => console.warn('[Mate] 加载失败', error));
      }
    }
    this.applyMateVisibility();
  }

  public isMatesEnabled(): boolean {
    return this.matesEnabled;
  }

  private applyMateVisibility(): void {
    for (const side of [0, 1] as const) {
      if (this.forms[side]) {
        const activeMate = this.mates[side];
        for (const view of this.forms[side]!.values()) {
          view.view.group.visible = this.matesEnabled && view === activeMate;
        }
      } else if (this.mates[side]) {
        this.mates[side]!.view.group.visible = this.matesEnabled;
      }
    }
    for (const collider of this.colliders) collider.visible = this.matesEnabled;
  }
  private fields: Array<THREE.Group | undefined> = [];
  private sockets: Array<{ stand: THREE.Object3D; mate: THREE.Object3D }> = [];
  private mates: Array<PeripheralView | undefined> = [];
  private forms: Array<Map<number, PeripheralView> | undefined> = [];
  private premium: Array<SourcePremiumMate | undefined> = [];
  private effectLibraries: Array<Map<string, SourcePeripheralLibrary> | undefined> = [];
  private effects: Array<{ side: Side; view: PeripheralView; life: number }> = [];
  private turn = 0;
  private turnPlayer = 0;
  private lp = [8000, 8000];
  currentViewer?: () => number;
  private eventCursor?: FieldEventCursor;
  private syncedHistory = 0;
  private history: Array<{ opcode: number; raw: string }> = [];
  private cardType: (code: number) => number = () => 0;
  private replayingSide?: Side;
  private observing(side: number) { return this.replayingSide === undefined || this.replayingSide === side ? this.premium[side] : undefined; }
  private stands: Array<PeripheralView | undefined> = [];
  private choices = [{ mate: 1000001, stand: 1110001 }, { mate: 1000001, stand: 1110001 }];
  private requests = [{ mate: 0, stand: 0 }, { mate: 0, stand: 0 }];
  private phases = [1, 1];
  private outcomes: Array<'Victory' | 'Defeat' | undefined> = [];
  private guides: Array<PeripheralView | undefined> = [];
  private colliders: THREE.Mesh[] = [];
  private guideShowing = [false, false];
  private guideBusy = [0, 0];
  private guidePlayingTarget = [false, false];
  private guideLasted = [0, 0];
  private guideDesired: boolean | undefined;
  private clock = 0;
  private mateTapTime = [-1, -1];
  private randomDelay = [20 + Math.random() * 50, 20 + Math.random() * 50];
  constructor(private parent: THREE.Object3D, private inputs: () => SourceGraveSceneInputs, readonly library = new SourcePeripheralLibrary(), enabled = true) {
    this.matesEnabled = enabled;
    if (!enabled) this.library.defaultSubset = 'board';
    this.ready = this.library.load().then(() => {
      if (this.disposed) return;
      for (const side of [0, 1] as const) {
        const tail = side === 0 ? 'near' : 'far';
        const guide = this.guides[side] = new PeripheralView('PlayableGuide_c001_' + tail, this.library, this.inputs());
        this.parent.add(guide.view.group); guide.trigger('Out');
        guide.view.node('PlayableGuide_c001_Luminous').position.y = .11;
        this.stands[side] = new PeripheralView('AvatarStand_002_' + tail, this.library, this.inputs());
        if (enabled && this.matesEnabled && !this.requests[side].mate) {
          this.mates[side] = new PeripheralView('M09755_Model', this.library, this.inputs());
          this.createCollider(side);
        }
        this.attach(side);
        this.stands[side]!.trigger('StartToPhase1'); if (this.matesEnabled) this.mates[side]?.playMate('Entry');
      }
      this.applyMateVisibility();
      if (this.guideDesired !== undefined) this.setPlayableGuide(this.guideDesired);
    });
  }
  fieldSockets(side: Side, field: THREE.Group) {
    const tail = side === 0 ? 'near' : 'far';
    const stand = field.getObjectByName('POS_AvatarStand_' + tail);
    const mate = field.getObjectByName('POS_Avatar_' + tail);
    if (!stand || !mate) throw Error(`Missing field peripheral sockets: ${tail}`);
    if (this.stands[side]) this.standMateSocket(side);
    return { stand, mate };
  }
  attachField(side: Side, field: THREE.Group, sockets = this.fieldSockets(side, field)) {
    this.fields[side] = field;
    this.sockets[side] = sockets;
    this.attach(side);
  }
  private standMateSocket(side: Side) {
    const tail = side === 0 ? 'near' : 'far';
    const socket = this.stands[side]!.view.group.getObjectByName('POS_Avatar_' + tail);
    if (!socket) throw Error(`Missing stand mate socket: ${tail}`);
    return socket;
  }
  private attach(side: Side) {
    const field = this.fields[side], stand = this.stands[side], mate = this.mates[side];
    if (!field) return;
    const mateAnchor = stand ? this.standMateSocket(side) : this.sockets[side].mate;
    if (stand) this.sockets[side].stand.add(stand.view.group);
    if (this.forms[side]) for (const form of this.forms[side]!.values()) mateAnchor.add(form.view.group);
    else if (mate) mateAnchor.add(mate.view.group);
  }
  private createCollider(side: Side) {
    const collider = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ visible: false }));
    collider.position.set(0, 5, 0); collider.userData.mateSide = side;
    this.mates[side]!.view.root.add(collider); this.colliders.push(collider);
  }
  private removeCollider(side: Side) {
    const collider = this.colliders.find(c => c.userData.mateSide === side);
    if (!collider) return;
    this.colliders.splice(this.colliders.indexOf(collider), 1); collider.removeFromParent();
    collider.geometry.dispose(); (collider.material as THREE.Material).dispose();
  }
  /** Each selection owns its geometry/textures. Only the requested slot is replaced. */
  async replace(side: Side, kind: 'mate' | 'stand', id: number, model?: string): Promise<boolean> {
    const request = ++this.requests[side][kind];
    await this.ready;
    if (this.disposed || request !== this.requests[side][kind]) return false;
    const deferred = kind === 'mate' && !this.matesEnabled;
    let next: PeripheralView | undefined;
    let release: (() => void) | undefined;
    const forms = new Map<number, PeripheralView>(), effects = new Map<string, SourcePeripheralLibrary>();
    const rule = kind === 'mate' && !deferred ? premiumMateRule(id) : undefined;
    if (id && !deferred) {
      try {
        for (const formId of rule ? premiumMateIds(rule) : [id]) {
          const name = rule ? mateCatalog.mates.find(m => m.id === formId)!.prefabs.model! : model!;
          const library = this.library.fork(name);
          try {
            await library.load();
            if (this.disposed || request !== this.requests[side][kind]) {
              library.dispose();
              forms.forEach(view => view.dispose());
              return false;
            }
            const view = new PeripheralView(name, library, this.inputs(), true); view.mateId = formId; forms.set(formId, view); }
          catch (error) { library.dispose(); throw error; }
        }
        next = forms.get(rule?.baseId ?? id)!;
        if (rule) for (const path of new Set([rule.swap.toSubEffectAssetPath, rule.swap.toBaseEffectAssetPath].filter(Boolean))) {
          const name = mateCatalog.effects[path.replace('MasterDuel/', '') as keyof typeof mateCatalog.effects].model;
          const library = this.library.fork(name); effects.set(path, library); await library.load();
        }
        if (kind === 'stand') for (const runtime of next.runtimes) runtime.seekPhase(this.phases[side]);
        release = await this.prepareAppearance?.([...forms.values()].map(v => v.library).concat([...effects.values()]),
          [...forms.values()].flatMap(v => v.shaderObjects));
      } catch (error) { release?.(); forms.forEach(v => v.dispose()); effects.forEach(l => l.dispose()); throw error; }
    }
    if (this.disposed || this.requests[side][kind] !== request) { release?.(); forms.forEach(v => v.dispose()); effects.forEach(l => l.dispose()); return false; }
    this.prepared[side][kind]?.(); this.prepared[side][kind] = release;
    const slots = kind === 'mate' ? this.mates : this.stands, previous = slots[side];
    if (kind === 'mate') {
      this.removeCollider(side);
      this.clearEffects(side); this.premium[side] = undefined;
      if (this.forms[side]) this.forms[side]!.forEach(v => v.dispose()); else previous?.dispose();
      this.effectLibraries[side]?.forEach(l => l.dispose()); this.effectLibraries[side] = effects;
      this.forms[side] = rule ? forms : undefined;
      if (rule) {
        this.premium[side] = new SourcePremiumMate(rule, side, forms, (active, overlap) => {
          forms.forEach((view, formId) => { view.view.group.visible = this.matesEnabled && (formId === active || formId === overlap); });
          this.mates[side] = forms.get(active)!;
          const collider = this.colliders.find(c => c.userData.mateSide === side);
          if (collider) this.mates[side]!.view.root.add(collider);
        }, (path, label, origin) => this.spawnEffect(side, path, label, origin), () => { this.randomDelay[side] = 20 + Math.random() * 50; });
        forms.forEach((view, formId) => { view.view.group.visible = this.matesEnabled && formId === rule.baseId; });
      }
    }
    slots[side] = next; this.choices[side][kind] = rule?.baseId ?? id;
    this.attach(side);
    if (kind === 'mate') {
      if (next) { this.createCollider(side); if (this.matesEnabled) next.playMate(this.outcomes[side] ?? 'Entry'); }
      if (rule && this.history.length) this.restorePremium(side);
      this.randomDelay[side] = 20 + Math.random() * 50;
      this.applyMateVisibility();
    } else if (next) {
      if (this.outcomes[side] === 'Defeat') next.trigger('DamagePhase4ToEnd');
    }
    if (kind === 'stand') previous?.dispose();
    return true;
  }
  private spawnEffect(side: Side, path: string, label: string | null, origin: [number, number, number]) {
    if (!path) return false;
    if (this.replayingSide !== undefined) return true;
    const library = this.effectLibraries[side]!.get(path)!, name = library.model!;
    const view = new PeripheralView(name, library, this.inputs());
    const consumed = view.playEffect(label);
    this.parent.add(view.view.group);
    view.view.group.position.fromArray(origin);
    this.parent.worldToLocal(view.view.group.position);
    this.effects.push({ side, view, life: 5 });
    return consumed;
  }
  private clearEffects(side?: Side) {
    this.effects = this.effects.filter(effect => { if (side !== undefined && effect.side !== side) return true; effect.view.dispose(); return false; });
  }
  /** Original MSG observers, called once by NativeFieldBridge's ordered event
   * callback. No extra presentation delay is returned to the duel engine. */
  event(event: { opcode: number; raw: string }, cardType: (code: number) => number) {
    if (!mateOpcodes.has(event.opcode)) return;
    if (this.replayingSide === undefined) { this.history.push({ opcode: event.opcode, raw: event.raw }); this.cardType = cardType; }
    const b = Uint8Array.from(event.raw.match(/../g)!, v => parseInt(v, 16)), data = new DataView(b.buffer);
    const observed = this.replayingSide === undefined ? this.premium : [this.premium[this.replayingSide]];
    if (event.opcode === 4) { const offset = b.length > 18 ? 3 : 2; this.turn=0; this.lp=[data.getUint32(offset,true),data.getUint32(offset+4,true)]; }
    if (event.opcode === 40) { this.turn++; this.turnPlayer = b[1]; observed.forEach(p => p?.newTurn(this.turn)); }
    if (event.opcode === 41) observed.forEach(p => p?.phase(p.side === this.turnPlayer, data.getUint16(1, true)));
    if (event.opcode === 62 && (cardType(data.getUint32(1, true)) & (0x40 | 0x2000 | 0x800000 | 0x4000000))) this.observing(b[5])?.extraSummon();
    if (event.opcode === 93) this.observing(b[1])?.equip();
    // DuelMessage_Battle calls OnDirectAttack after responses, using the defender GPS at byte 14.
    if (event.opcode === 111 && b[15] === 0) this.observing(b[1])?.directAttack();
    if ([91, 92, 94, 100].includes(event.opcode)) {
      const side = b[1], amount = data.getInt32(2, true), previous = this.lp[side];
      this.lp[side] = event.opcode === 94 ? amount : event.opcode === 92 ? previous + amount : previous - amount;
      if (event.opcode === 91 || (event.opcode === 94 && amount < previous))
        observed.forEach(p => p?.damaged(side, event.opcode === 94 ? previous - amount : amount));
      observed.forEach(p => p?.life(this.lp[p.side]));
    }
  }
  syncState(state: { session?: string; sourceEventViewer?: number; turn: number; turnPlayer: number; lp: number[]; fieldEvents?: Array<{ opcode: number; raw: string }> }, cardType: (code: number) => number, restore: boolean) {
    this.turn=state.turn; this.turnPlayer=state.turnPlayer; this.lp=[...state.lp]; this.cardType=cardType;
    const { cursor, events, reset } = fieldEventSuffix({
      session: state.session, sourceEventViewer: state.sourceEventViewer ?? this.currentViewer?.(), fieldEvents: state.fieldEvents,
    }, restore ? undefined : this.eventCursor);
    // Drop the live callbacks since the previous snapshot before appending its authoritative suffix.
    this.history.length = reset ? 0 : this.syncedHistory;
    for (const e of events) if (mateOpcodes.has(e.opcode)) this.history.push({ opcode: e.opcode, raw: e.raw });
    this.syncedHistory = this.history.length;
    const replay = restore || (reset && !!this.eventCursor);
    this.eventCursor = cursor;
    if (replay) for (const side of [0,1] as const) if (this.premium[side]) this.restorePremium(side);
  }
  private restorePremium(side: Side) {
    const saved={turn:this.turn,turnPlayer:this.turnPlayer,lp:this.lp}, premium=this.premium[side]!;
    this.clearEffects(side); premium.reset(); this.replayingSide=side; this.turn=0; this.turnPlayer=0; this.lp=[8000,8000];
    try {
      for (const event of this.history) { this.event(event,this.cardType); premium.update(100,100); }
    } finally {
      this.replayingSide=undefined; this.turn=saved.turn; this.turnPlayer=saved.turnPlayer; this.lp=saved.lp;
    }
    this.mates[side]!.reset(); this.mates[side]!.playMate(this.outcomes[side] ?? 'Entry');
  }
  setPhase(side: Side, phase: number) {
    const previous = this.phases[side]; this.phases[side] = phase;
    for (let p = previous + 1; p <= phase; p++) this.stands[side]?.trigger(`DamagePhase${p - 1}ToPhase${p}`);
  }
  setPlayableGuide(me: boolean) {
    this.guideDesired = me;
    if (!this.guides[0]) return;
    for (const side of [0, 1] as const) {
      const show = side === (me ? 0 : 1);
      if (this.guideShowing[side] === show) continue;
      this.guideShowing[side] = show;
      if (!this.guideBusy[side]) { this.guidePlayingTarget[side] = show; this.guides[side]?.trigger(show ? 'Change' : 'Out'); this.guideBusy[side] = 1; }
    }
  }
  endGuide() { for (const guide of this.guides) guide?.trigger('End'); }
  mateAction(side: Side, action: 'Entry' | 'Tap' | 'GetDamage' | 'Attack' | 'Victory' | 'Defeat' | 'Random') {
    if (action === 'Victory' || action === 'Defeat') {
      this.outcomes[side] = action;
      if (action === 'Defeat') this.stands[side]?.trigger('DamagePhase4ToEnd');
    }
    if (this.premium[side] && !this.premium[side]!.canPlay(action)) return;
    this.mates[side]?.playMate(action);
    this.randomDelay[side] = 20 + Math.random() * 50;
  }
  tap(raycaster: THREE.Raycaster) { if (!this.matesEnabled) return false; const hit = raycaster.intersectObjects(this.colliders, false)[0]; if (!hit) return false; const side = hit.object.userData.mateSide as Side;
    if (this.clock - this.mateTapTime[side] >= 1) { this.mateTapTime[side] = this.clock; this.mateAction(side, 'Tap'); } return true; }
  reset() { this.guideShowing.fill(false); this.guidePlayingTarget.fill(false); this.guideBusy.fill(0); this.guideLasted.fill(0); this.guideDesired = undefined;
    this.clearEffects(); this.eventCursor = undefined; this.syncedHistory = 0; this.history=[]; this.turn = 0; this.turnPlayer = 0; this.lp = [8000, 8000]; this.premium.forEach(p => p?.reset());
    this.phases.fill(1); this.outcomes = [];
    for (const side of [0, 1] as const) { this.mates[side]?.reset(); this.mates[side]?.playMate('Entry'); this.stands[side]?.reset(); this.stands[side]?.trigger('StartToPhase1'); this.guides[side]?.reset(); this.guides[side]?.trigger('Out'); }
  }
  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    for (const member of [...this.mateViews, ...this.stands, ...this.guides, ...this.effects.map(e => e.view)])
      if (member) member.view.updateScene(member.library.sceneInputs(scene));
  }
  update(delta: number, unscaled: number, camera: THREE.Camera, backgroundDelta = delta) {
    if (this.disposed) return;
    this.clock += backgroundDelta;
    this.animationFrame++;
    const stepFar = this.animationThrottle <= 1 || (this.animationFrame % this.animationThrottle === 1);
    let farDelta = delta;
    let farBgDelta = backgroundDelta;
    if (this.animationThrottle > 1) {
      this.throttledFarDelta += delta;
      this.throttledFarBgDelta += backgroundDelta;
      if (stepFar) {
        farDelta = this.throttledFarDelta;
        farBgDelta = this.throttledFarBgDelta;
        this.throttledFarDelta = 0;
        this.throttledFarBgDelta = 0;
      }
    }
    const inputs = this.inputs();
    for (const side of [0, 1] as const) {
      const before = this.guideBusy[side]; this.guideBusy[side] = Math.max(0, before - delta);
      if (before > 0 && this.guideBusy[side] === 0 && this.guidePlayingTarget[side] !== this.guideShowing[side]) {
        this.guidePlayingTarget[side] = this.guideShowing[side]; this.guides[side]?.trigger(this.guideShowing[side] ? 'Change' : 'Out'); this.guideBusy[side] = 1;
      }
      this.guideLasted[side] = this.guideShowing[side] ? this.guideLasted[side] + unscaled : 0;
      this.guides[side]?.update(delta, camera, inputs);
      if (this.matesEnabled) {
        this.premium[side]?.update(delta, unscaled);
        this.randomDelay[side] -= backgroundDelta; if (this.randomDelay[side] <= 0) this.mateAction(side, 'Random');
        // These views are children of the field sockets in DuelBGManager;
        // SetBgTimeScale traverses them too. Guide and swap effects are separate roots.
        if (side === 0 || stepFar) {
          const d = side === 0 ? delta : farDelta;
          const bg = side === 0 ? backgroundDelta : farBgDelta;
          if (this.forms[side]) { for (const form of this.forms[side]!.values()) if (form.view.group.visible) form.update(d, camera, inputs, bg); }
          else this.mates[side]?.update(d, camera, inputs, bg);
        }
      }
      if (backgroundDelta > 0 && (side === 0 || stepFar)) {
        const d = side === 0 ? delta : farDelta;
        const bg = side === 0 ? backgroundDelta : farBgDelta;
        this.stands[side]?.update(d, camera, inputs, bg);
      }
      if (this.guideLasted[side] > 10 && !this.guideBusy[side]) { this.guides[side]?.trigger('Notice'); this.guideLasted[side] = 0; }
    }
    this.effects = this.effects.filter(effect => { effect.life -= delta; if (effect.life <= 0) { effect.view.dispose(); return false; } effect.view.update(delta, camera, inputs); return true; });
  }
  inspect() { return { choices: this.choices.map(c => ({...c})), phases: [...this.phases], premium: this.premium.map(p => p?.inspect()), effects: this.effects.map(e => ({ side: e.side, name: e.view.name, life: e.life })), mates: this.mates.map(m => m?.inspect()), stands: this.stands.map(m => m?.inspect()), guides: this.guides.map(m => m?.inspect()), guideShowing: [...this.guideShowing], guideLasted: [...this.guideLasted], reflection: 'current web scene has no environment; original Unity reflection output not accepted' }; }
  dispose() { this.disposed = true; for (const slot of this.prepared) { slot.mate?.(); slot.stand?.(); } this.prepared = [{}, {}]; this.clearEffects(); for (const side of [0,1]) { if (this.forms[side]) this.forms[side]!.forEach(v => v.dispose()); else this.mates[side]?.dispose(); this.effectLibraries[side]?.forEach(l => l.dispose()); } for (const view of [...this.stands, ...this.guides]) view?.dispose(); for (const c of this.colliders) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); } this.library.dispose(); }
}
