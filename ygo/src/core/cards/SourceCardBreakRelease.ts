import * as THREE from 'three';
import { CardModelLibrary, type CardModelView } from './CardModelLibrary';
import type { CardAddress } from './DuelCardRuntime';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { sourceAnimationCurve, sourceParticleColor } from '../renderer/SourceParticles';
import { graveTrailRibbon } from '../renderer/SourceGraveTrailGeometry';
import { applySourceRenderQueue } from '../renderer/SourceRenderQueue';
import { updateSourceGraveScene, type SourceGraveSceneInputs } from '../renderer/SourceGraveMaterial';

/** GameCard.Move, DESTROY at 1348 and RELEASE at 1510. RELEASE is 0x2;
 * SUMMON is the distinct 0x10 flag (YGOSharpOCGWrapperEnums.CardReason). */
export function sourceCardBreakReleasePlan(from: CardAddress, to: CardAddress, reason: number, token: boolean) {
  const destroy = !!(reason & 1) && !!(from.location & 14),
    release = !!(reason & 2) && to.location !== 0,
    excluded = !!(to.location & 32);
  return {
    destroy, release, duration: destroy ? 0.4 : undefined,
    sound: release ? 'SE_SUMMON_ADVANCE' : destroy ? 'SE_CARDBREAK_01' : null,
    origin: destroy && !token ? excluded ? 'fxp_exclude_001' : 'fxp_cardbrk_bff_001' : null,
    trails: destroy && !token ? excluded
      ? ['fxp_exclude_brksol_trail_001', 'fxp_exclude_ReCard_move_001']
      : ['fxp_grave_brksol_trail_001', 'fxp_grave_ReCard_move_001'] : [],
  };
}

interface BreakTrail {
  node: string;
  tree: Record<string, any>;
  materials: string[];
}

/** Only the authored open, view-aligned TrailRenderers in brksol_trail.
 * Positions are history in world space; native checked ribbon generation is
 * shared with the source Grave trails. All widths/gradients/time come from Unity. */
class CardBreakTrail {
  readonly mesh: THREE.Mesh;
  private time = 0;
  private history: Array<{ position: THREE.Vector3; time: number }> = [];
  constructor(
    private node: THREE.Object3D,
    private parent: THREE.Object3D,
    private source: BreakTrail,
    private material: THREE.ShaderMaterial,
  ) {
    const p = source.tree.m_Parameters;
    if (p.alignment !== 0 || p.textureMode !== 0 || p.numCapVertices || p.numCornerVertices || p.generateLightingData)
      throw Error('Unadapted original card break TrailRenderer: ' + node.name);
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.name = node.name + '__breakTrail';
    this.mesh.frustumCulled = false;
    applySourceRenderQueue(this.mesh);
    parent.add(this.mesh);
    this.history.push({ position: node.getWorldPosition(new THREE.Vector3()), time: 0 });
  }
  update(delta: number, camera: THREE.Camera) {
    this.time += delta;
    const t = this.source.tree, p = t.m_Parameters, current = this.node.getWorldPosition(new THREE.Vector3());
    while (this.history.length && this.time - this.history[0].time > t.m_Time) this.history.shift();
    if (t.m_Emitting && (!this.history.length || this.history.at(-1)!.position.distanceTo(current) >= t.m_MinVertexDistance))
      this.history.push({ position: current.clone(), time: this.time });
    const path = [current, ...this.history.slice().reverse().map(point => point.position)];
    const ribbon = graveTrailRibbon(path, camera.matrixWorldInverse, camera.matrixWorld, 1, p.widthMultiplier),
      colors: number[] = [], rgba = [1, 1, 1, 1];
    for (let i = 0; i < ribbon.positions.length / 3; i++) {
      const u = ribbon.uvs[i * 2], center = path[Math.floor(i / 2)],
        position = new THREE.Vector3().fromArray(ribbon.positions, i * 3);
      position.sub(center).multiplyScalar(sourceAnimationCurve(p.widthCurve.m_Curve, u)).add(center);
      this.parent.worldToLocal(position).toArray(ribbon.positions, i * 3);
      sourceParticleColor({ minMaxState: 1, maxGradient: p.colorGradient }, u, 0, rgba);
      colors.push(...rgba.map(value => Math.round(THREE.MathUtils.clamp(value, 0, 1) * 255) / 255));
      ribbon.uvs[i * 2] *= p.textureScale.x;
      ribbon.uvs[i * 2 + 1] *= p.textureScale.y;
    }
    const geometry = this.mesh.geometry;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(ribbon.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(ribbon.uvs, 2));
    geometry.setAttribute('sourceColor', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(ribbon.indices);
    this.mesh.visible = t.m_Enabled && ribbon.indices.length > 0;
  }
  updateScene(scene: SourceGraveSceneInputs) { updateSourceGraveScene(this.material, scene); }
  inspect() {
    return { node: this.node.name, points: this.history.length, vertices: this.mesh.geometry.getAttribute('position')?.count ?? 0,
      indices: this.mesh.geometry.index?.count ?? 0, time: this.source.tree.m_Time,
      width: this.source.tree.m_Parameters.widthMultiplier, minVertexDistance: this.source.tree.m_MinVertexDistance };
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.material.dispose(); }
}

/** The source branch hides only CardPlane, while both trails follow model.
 * Detached origin effects retain their own 3/5 second lifetimes. */
export class SourceCardBreakRelease {
  get ready() { return this.library.load(); }
  private effects: Array<{ view: CardModelView; elapsed: number; life: number; attached: boolean; trails: CardBreakTrail[] }> = [];
  private hidden = new Map<CardModelView, THREE.Vector3>();
  constructor(private library: CardModelLibrary, private parent: THREE.Object3D, private inputs: () => SourceGraveSceneInputs) {
  }
  private spawn(name: string, model: CardModelView, life: number, attached = false) {
    const view = this.library.create(name, this.inputs());
    if (attached) model.root.add(view.group);
    else {
      this.parent.add(view.group);
      view.root.position.copy(model.root.position);
    }
    view.group.updateWorldMatrix(true, true);
    const trails = ((view.prefab as typeof view.prefab & { break_trails?: BreakTrail[] }).break_trails ?? []).map(source =>
      new CardBreakTrail(view.objects.get(source.node)!, this.parent, source,
        this.library.material(source.materials[0], this.inputs(), false, false, [0, 1, 3, 4], {}, true) as THREE.ShaderMaterial));
    this.effects.push({ view, elapsed: 0, life, attached, trails });
  }
  present(model: CardModelView, from: CardAddress, to: CardAddress, reason: number, token: boolean) {
    const plan = sourceCardBreakReleasePlan(from, to, reason, token);
    if (plan.origin) {
      this.spawn(plan.origin, model, 3);
      this.hidden.set(model, model.node('CardPlane').scale.clone());
      model.node('CardPlane').scale.setScalar(0);
      for (const trail of plan.trails) this.spawn(trail, model, 3, true);
    }
    // Independent from DESTROY in the original; overrides the final move SE.
    if (plan.release) this.spawn('fxp_sacrifice_rls_001', model, 5);
    if (plan.sound) void fieldSoundPlayer.playSound(plan.sound, 1, undefined, { scaled: true });
    return plan;
  }
  private connected(node: THREE.Object3D) {
    for (let p: THREE.Object3D | null = node; p; p = p.parent) if (p === this.parent) return true;
    return false;
  }
  update(delta: number, camera: THREE.Camera) {
    for (const effect of [...this.effects]) {
      effect.elapsed += delta;
      if (effect.elapsed >= effect.life || (effect.attached && !this.connected(effect.view.group))) {
        for (const trail of effect.trails) trail.dispose();
        effect.view.dispose();
        this.effects.splice(this.effects.indexOf(effect), 1);
      } else {
        effect.view.update(delta, camera, this.inputs());
        for (const trail of effect.trails) trail.update(delta, camera);
      }
    }
    for (const model of this.hidden.keys()) if (!this.connected(model.group)) this.hidden.delete(model);
  }
  updateScene(scene: SourceGraveSceneInputs) {
    for (const effect of this.effects) {
      effect.view.updateScene(scene);
      for (const trail of effect.trails) trail.updateScene(scene);
    }
  }
  get renderObjects() { return this.effects.flatMap(effect => [...effect.view.renderObjects, ...effect.trails.map(trail => trail.mesh)]); }
  get requiresSceneDepth() { return this.effects.some(effect => effect.view.requiresSceneDepth); }
  inspect() {
    return this.effects.map(effect => ({ name: effect.view.name, elapsed: effect.elapsed, life: effect.life,
      attached: effect.attached, parent: effect.view.group.parent?.name, origin: effect.view.root.position.toArray(),
      particles: effect.view.particles.map(p => p.inspect()), trails: effect.trails.map(trail => trail.inspect()) }));
  }
  clear() {
    for (const effect of this.effects) { for (const trail of effect.trails) trail.dispose(); effect.view.dispose(); }
    this.effects = [];
    for (const [model, scale] of this.hidden) if (this.connected(model.group)) model.node('CardPlane').scale.copy(scale);
    this.hidden.clear();
  }
  dispose() { this.clear(); this.library.dispose(); }
}
