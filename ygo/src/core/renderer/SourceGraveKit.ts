import * as THREE from 'three';
import { assetURL } from '../resources/ResourceConfig';
import { GRAVE_KITS } from './GraveKits';
import { graveGeometry, graveIdleLabel, loadGraveModel } from './GraveModel';
import type { GraveCounts, GraveKitModel, GraveModelDocument, GraveModelIO, GraveSide, GraveZone, GraveGeometryDocument } from './GraveModel';
import { SourcePeripheralLibrary } from './SourcePeripheralMaterial';
import { PeripheralView } from './SourceDuelPeripherals';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { GraveEffectTimeline, type GraveEffectAudio, type GraveEffectsDocument } from './GraveEffectsRuntime';
import { GraveActivationRuntime, type GraveActivationDocument } from './GraveActivationRuntime';

interface SourceGravePrefab {
  grave: {
    id: string;
    side: GraveSide;
    labels: Record<string, { gameobject: string; settings?: { animationLabel: number; playingOnlyActive: number; activeTime: number; enableLowEndPlatformOnly: number } }>;
    colliders: GraveModelDocument['colliders'];
    effects: GraveEffectsDocument['groups'];
  };
  original: { exact_exit_clock?: boolean; controllers: Array<{ root_object: string }> };
}

/** The scene owns this prefab, its clocks and every pending effect. The original
 * 002/003 adapters remain available; new kits share the model/Animator engine. */
export class SourceGraveKit implements GraveKitModel {
  readonly document: GraveModelDocument;
  readonly group: THREE.Group;
  readonly pickTargets: THREE.Mesh[] = [];
  readonly counts: GraveCounts = { Grave: 0, Exclude: 0 };
  readonly idleLabels: Record<GraveZone, string | null> = { Grave: null, Exclude: null };
  readonly idle: { readonly renderObjects: THREE.Object3D[] };
  readonly effects: { timeline: GraveEffectTimeline; readonly renderObjects: THREE.Object3D[]; trigger(zone: GraveZone, isIn: boolean): boolean; cancel(zone?: GraveZone): void };
  readonly hints: { setOn(zone: GraveZone, on: boolean): void };
  activations?: GraveActivationRuntime;
  private readonly hintOn = { Grave: false, Exclude: false };
  private disposed = false;
  private phase = 0;
  private prewarm = new Set<PeripheralView['view']['particles'][number]>();
  private entrances: Array<{ node: THREE.Object3D; activeTime: number; expires: number }> = [];
  private backgroundTime = 0;

  constructor(readonly peripheral: PeripheralView, audio?: GraveEffectAudio) {
    const view = peripheral.view, prefab = view.prefab as typeof view.prefab & SourceGravePrefab;
    const { grave } = prefab;
    this.document = { schema_version: 1, id: grave.id, side: grave.side, source_sha256: prefab.source_sha256,
      nodes: prefab.nodes, renderers: [], materials: {}, labels: grave.labels, colliders: grave.colliders,
      deferred: [], complete_kit_supported: false };
    this.group = view.group;
    this.group.name = `${grave.id}_${grave.side}_model`;
    this.group.userData.graveModel = this;
    const particles = view.particles;
    const renderObjects = () => [...particles.flatMap(p => p.renderObject ? [p.renderObject] : []), ...view.trails.map(t => t.mesh)];
    this.idle = { get renderObjects() { return renderObjects(); } };
    const timeline = new GraveEffectTimeline(grave.effects, label => {
      for (const particle of this.systemsBelow(grave.effects[label].particle)) particle.playIfStopped();
    }, audio);
    this.effects = { timeline, get renderObjects() { return renderObjects(); },
      trigger: (zone, isIn) => timeline.trigger(zone, isIn), cancel: zone => timeline.cancel(zone) };
    this.hints = { setOn: (zone, on) => {
      this.hintOn[zone] = on;
      const label = zone+'Highlight'+(grave.side === 'near' ? 'Near' : 'Far');
      const id = prefab.source_sha256+'/'+grave.labels[label].gameobject;
      prefab.original.controllers.forEach((c, i) => { if (c.root_object === id) peripheral.runtimes[i].setBool('On', on); });
    } };
    for (const zone of ['Grave', 'Exclude'] as const) {
      const spec = grave.colliders[zone], parent = view.objects.get(prefab.source_sha256+'/'+spec.parent_gameobject);
      if (!parent || spec.source_size.length !== 3 || spec.source_center.length !== 3 ||
          ![...spec.source_size, ...spec.source_center].every(Number.isFinite)) throw Error('Invalid Grave collider: '+zone);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...spec.source_size as [number, number, number]), new THREE.MeshBasicMaterial({ visible: false }));
      mesh.position.fromArray(spec.source_center);
      mesh.userData.graveZone = zone; mesh.userData.graveSide = grave.side;
      parent.add(mesh); this.pickTargets.push(mesh);
    }
    // Quantity/effect roots are driven by explicit Unity Play/Stop calls. Other
    // authored particles (e.g. ambient water/fire) retain playOnAwake behavior.
    const controlled = new Set(Object.keys(grave.labels).filter(label => /^(Grave|Exclude)(IdleS[123]|In|Out|Inend|Outend)$/.test(label))
      .flatMap(label => this.systemsBelow(grave.effects[label]?.particle ?? prefab.source_sha256+'/'+grave.labels[label].gameobject)));
    for (const spec of Object.values(grave.labels)) {
      const setting = spec.settings;
      if (!setting || setting.animationLabel !== 1 || !setting.playingOnlyActive) continue;
      const id = prefab.source_sha256+'/'+spec.gameobject, node = view.objects.get(id)!;
      node.visible = false;
      for (const particle of this.systemsBelow(id)) { controlled.add(particle); particle.stop(true); }
      if (!setting.enableLowEndPlatformOnly) this.entrances.push({ node, activeTime: setting.activeTime || 4, expires: -Infinity });
    }
    for (const particle of particles) if (!controlled.has(particle) && particle.source.config.playOnAwake) particle.play();
    this.setCounts(this.counts);
    this.setInteraction(null, false);
  }

  private systemsBelow(root: string) {
    const node = this.peripheral.view.objects.get(root);
    if (!node) throw Error('Missing original Grave particle root: '+root);
    return this.peripheral.view.particles.filter(p => {
      for (let cursor: THREE.Object3D | null = p.object; cursor; cursor = cursor.parent) if (cursor === node) return true;
      return false;
    });
  }
  private setControl(property: string, value: number) {
    const view = this.peripheral.view;
    const node = view.objects.get(this.document.source_sha256+'/'+this.document.labels.Material01.gameobject)!;
    const mesh = node.userData.visualObject as THREE.Mesh;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.ShaderMaterial;
    const uniform = material.userData.sourcePropertyUniforms?.[property];
    // Unity permits SetFloat on properties optimized out of this exact program.
    if (uniform && material.uniforms[uniform]) material.uniforms[uniform].value = value;
  }
  setCounts(counts: GraveCounts) {
    graveIdleLabel('Grave', counts.Grave); graveIdleLabel('Exclude', counts.Exclude);
    for (const zone of ['Grave', 'Exclude'] as const) {
      const next = graveIdleLabel(zone, counts[zone]);
      if (this.disposed) continue;
      if (counts[zone] !== this.counts[zone] || next !== this.idleLabels[zone]) {
        for (let level=1; level<=3; level++) {
          const label = `${zone}IdleS${level}`, root = this.document.labels[label].gameobject;
          for (const particle of this.systemsBelow(this.document.source_sha256+'/'+root)) {
            particle.stop();
            if (label === next) {
              if (particle.source.config.prewarm && particle.inspect().count === 0) this.prewarm.add(particle);
              particle.play(false);
            } else this.prewarm.delete(particle);
          }
        }
      }
      this.idleLabels[zone] = next;
      this.setControl(`_${zone}CardExist`, counts[zone] > 0 ? 1 : 0);
    }
    if (!this.disposed) Object.assign(this.counts, counts);
  }
  setInteraction(zone: GraveZone | null, pressing: boolean) {
    if (this.disposed) return;
    for (const candidate of ['Grave', 'Exclude'] as const) {
      this.setControl(`_${candidate}MouseOver`, candidate === zone ? 1 : 0);
      this.setControl(`_${candidate}PressButton`, candidate === zone && pressing ? 1 : 0);
    }
  }
  setPhase(phase: number) {
    if (this.disposed || phase === this.phase) return;
    if (!this.phase) for (const entrance of this.entrances) {
      entrance.node.visible = true; entrance.expires = this.backgroundTime+entrance.activeTime;
      for (const particle of this.peripheral.view.particles) {
        let below = false;
        for (let node: THREE.Object3D | null = particle.object; node; node = node.parent) if (node === entrance.node) { below = true; break; }
        if (below) particle.play();
      }
    }
    if (!this.phase || phase < this.phase) for (const runtime of this.peripheral.runtimes) runtime.seekPhase(phase);
    else for (let from=this.phase; from<phase; from++) this.peripheral.trigger(`DamagePhase${from}ToPhase${from+1}`);
    this.phase = phase;
    for (const zone of ['Grave', 'Exclude'] as const) this.hints.setOn(zone, this.hintOn[zone]);
  }
  showHint(zone: GraveZone) {
    if (this.disposed || !this.activations?.trigger(zone)) return false;
    this.hints.setOn(zone, true); return true;
  }
  warmupObjects(): THREE.Object3D[] {
    return this.activations?.warmupObjects() ?? [];
  }
  warmupLibraries() {
    return [this.peripheral.library];
  }
  refreshSceneInputs(scene: SourceGraveSceneInputs) {
    if (this.disposed) return;
    this.peripheral.view.updateScene(this.peripheral.library.sceneInputs(scene));
    this.activations?.refreshSceneInputs(scene);
  }
  update(scene: SourceGraveSceneInputs, delta=0, camera?: THREE.Camera, backgroundDelta=delta) {
    if (this.disposed || !camera) return;
    this.backgroundTime += backgroundDelta;
    for (const entrance of this.entrances) if (entrance.expires <= this.backgroundTime) entrance.node.visible = false;
    this.group.updateWorldMatrix(true, true);
    for (const particle of this.prewarm) particle.prewarm(camera);
    this.prewarm.clear();
    this.effects.timeline.advance(delta, step => this.peripheral.update(step, camera, scene, delta > 0 ? step*backgroundDelta/delta : 0));
    this.activations?.update(delta, camera, scene, () => {});
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.effects.timeline.dispose(); this.activations?.dispose();
    for (const mesh of this.pickTargets) { mesh.removeFromParent(); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    this.pickTargets.length = 0;
    this.peripheral.dispose();
    this.peripheral.library.dispose();
  }
}

export async function loadSourceGraveKit(id: string, side: GraveSide, scene: SourceGraveSceneInputs,
  options: { baseURL?: string; kitBaseURL?: string; io?: GraveModelIO; effectAudio?: GraveEffectAudio } = {}): Promise<SourceGraveKit> {
  if (!GRAVE_KITS.some(kit => kit.id === id) || !['near', 'far'].includes(side)) throw Error(`Unknown Grave kit: ${id}/${side}`);
  const sharedBase = options.baseURL ?? assetURL('graves');
  const base = (options.kitBaseURL ?? (options.io ? sharedBase.replace(/\/graves\/?$/, '/grave-kits') : assetURL('grave-kits'))).replace(/\/$/, '');
  const library = new SourcePeripheralLibrary(undefined, id+'_'+side, { base, io: options.io });
  let peripheral: PeripheralView | undefined, model: SourceGraveKit | undefined;
  try {
    await library.load();
    const prefab = library.document.prefabs[id+'_'+side] as typeof library.document.prefabs[string] & SourceGravePrefab;
    if (prefab?.grave?.id !== id || prefab.grave.side !== side) throw Error('Grave package identity mismatch');
    prefab.original.exact_exit_clock = true;
    peripheral = new PeripheralView(id+'_'+side, library, scene);
    if (peripheral.view.deferred.length) throw Error('Incomplete Grave particles: '+id+'/'+side);
    model = new SourceGraveKit(peripheral, options.effectAudio);
    const docs = await Promise.all((['Grave', 'Exclude'] as const).map(zone => library.io.document(`${sharedBase}/Grave_activation_${zone}.json`) as Promise<GraveActivationDocument>));
    model.activations = await GraveActivationRuntime.create(docs, model.document, peripheral.view.objects, scene,
      async path => graveGeometry(await library.io.document(`${sharedBase}/${path}`) as GraveGeometryDocument),
      path => library.io.texture(`${sharedBase}/${path}`));
    return model;
  } catch (error) {
    if (model) model.dispose(); else { peripheral?.dispose(); library.dispose(); }
    throw error;
  }
}

/** Scene entry keeps the established 002/003 path and selects the full prefab
 * adapter for new kits without importing the model library back into its base. */
export function loadGraveKit(...args: Parameters<typeof loadGraveModel>): Promise<GraveKitModel> {
  return /^Grave_00[23]$/.test(args[0]) ? loadGraveModel(...args) : loadSourceGraveKit(...args);
}
