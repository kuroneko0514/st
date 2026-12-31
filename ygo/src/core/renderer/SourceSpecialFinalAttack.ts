import { deferredResource } from '../resources/DeferredResource';
import * as THREE from 'three';
import { CardModelLibrary, CardModelView } from '../cards/CardModelLibrary';
import type { NativeCard } from '../duel/NativeDuelClient';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import { updateSourceGraveScene } from './SourceGraveMaterial';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { sourceCardEuler } from '../cards/SourceCardMotion';
import { bindMaterialProperties } from './SourceMaterial';
import { bindSourceClip } from '../animation/DamageAnimationPlayer';
import { sourceAnimationCurve } from './SourceParticles';
import { applySourceRenderQueue } from './SourceRenderQueue';
import { SourceCinematicConstraints } from './SourceCinematicConstraints';
import { SourceCinematicMeshTextures } from './SourceCinematicMeshTextures';
import { SourceCinematicSkin } from './SourceCinematicSkin';
import { applyRestoredSpriteScalers, restoredCinematicInputs } from './SourceRestoredSpriteScaler';

type Family = 'DarkM' | 'RedEyes' | 'Ra' | 'Slifer' | 'Obelisk';
export function sourceFinalFamily(code: number) {
  return ({ 46986414: 'DarkM', 74677422: 'RedEyes', 10000000: 'Obelisk', 10000010: 'Ra', 10000020: 'Slifer',
    89631139: 'BlueEyes', 30576089: 'BlueEyes' } as Record<number, Family | 'BlueEyes'>)[code];
}
const roots = {
  DarkM: { card: 'AttackDarkMDummyCardSet', screen: 'AttackDarkM_ScreenEffect', hit: 'fxp_hitM_fin_DarkM01_', beam: 'AttackDarkMLineRendererDA', target: 'AttackDarkMTargetPoint' },
  RedEyes: { card: 'AttackRedEDummyCardSet', screen: 'AttackRedEScreenEffect', hit: 'fxp_hitM_fin_RedE01_', beam: 'AttackRedEBless' },
  Ra: { card: 'Attack_m05000DummyCardSet', screen: 'Attack_m05000ScreenEffect', hit: 'fxp_hitM_fin_m05000_', beam: 'Attack_m05000Bless' },
  Slifer: { card: 'Attackm04999DummyCardSet', screen: 'Attackm04999ScreenEffect', hit: 'fxp_hitM_fin_m04999_', beam: 'Attackm04999Beam' },
  Obelisk: { card: 'Attack_m04998DummyCardSet', screen: 'Attackm4998ScreenEffect', hit: 'fxp_hitM_fin_m04998_', beam: 'Attack_m04998Punch' },
} as const;
const timings = {
  DarkM: { rise: .8, approach: .3, beam: .9, beamEnd: 1.48, hit: 1.25, ret: 1.85, end: 2.35, camera: 1.1, cameraDuration: .1, sound: 'BM' },
  RedEyes: { rise: .6, approach: .3, beam: .95, beamEnd: 2.3, hit: 1.2, ret: 1.8, end: 2.3, camera: .9, cameraDuration: .3, sound: 'RE' },
  Ra: { rise: 1, approach: .3, beam: 1, beamEnd: 2.4, hit: 1.3, ret: 1.9, end: 2.4, camera: 1, cameraDuration: .3, sound: 'RA' },
  Slifer: { rise: .8, approach: .3, beam: .9, beamEnd: 2.3, hit: 1.2, ret: 1.8, end: 2.3, camera: 1.1, cameraDuration: .1, sound: 'SLIFER' },
  Obelisk: { rise: 1.5, approach: .4, beam: 1, beamEnd: 3.1, hit: 2, ret: 2.6, end: 3.1, camera: 1.5, cameraDuration: .4, sound: 'OBELISK' },
} as const;
type Line = { mesh: THREE.Mesh; tree: any; node: THREE.Object3D };
type Attack = { family: Family; card: NativeCard; origin: THREE.Vector3; target: THREE.Vector3; yaw: number; time: number;
  cardSet: CardModelView; screen: CardModelView; hit: CardModelView; beam: CardModelView; targetPoint?: CardModelView;
  skin?: SourceCinematicSkin; constraints?: SourceCinematicConstraints; meshTextures: SourceCinematicMeshTextures[]; lines: Line[]; lineClips: ReturnType<typeof bindSourceClip>[]; hitStarted: boolean; cameraInverse: THREE.Matrix4; projectileStart?: THREE.Vector3 };
const cubic = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (t: number) => THREE.MathUtils.clamp(t, 0, 1);
const angleLerp = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().add(new THREE.Vector3(...a.toArray().map((v, i) => {
  let d = b.getComponent(i) - v; if (d > 180) d -= 360; if (d < -180) d += 360; return d * t;
}) as [number, number, number]));

/** The five original AnimationFinalAttack_* sequences. BlueEyes keeps its existing renderer. */
export class SourceSpecialFinalAttack {
  onCardVisibility?: (card: NativeCard, visible: boolean) => void;
  onCamera?: (offset: THREE.Vector3) => void;
  onShake?: () => void;
  private scene = new THREE.Scene();
  private root = new THREE.Group();
  private screenCarrier = new THREE.Group();
  private active?: Attack;
  private disposed = false;
  private epoch = 0;
  private history: Array<{ name: string; time: number }> = [];
  readonly ready: Promise<void>;
  constructor(readonly library: CardModelLibrary, private field: THREE.Object3D,
    private camera: () => THREE.PerspectiveCamera, private sceneInputs: () => SourceGraveSceneInputs) {
    this.root.matrixAutoUpdate = false; this.screenCarrier.matrixAutoUpdate = false;
    this.root.add(this.screenCarrier); this.scene.add(this.root);
    this.ready = deferredResource(() => library.load());
  }
  private inputs() {
    return restoredCinematicInputs(this.sceneInputs());
  }
  get animating() { return !!this.active; }
  get requiresSceneDepth() { return !!this.active && this.views(this.active).some(v => v.requiresSceneDepth); }
  private views(a: Attack) { return [a.cardSet, a.screen, a.hit, a.beam, ...(a.targetPoint ? [a.targetPoint] : [])]; }
  play(family: Family, card: NativeCard, origin: THREE.Vector3, target: THREE.Vector3, face?: THREE.Texture, back?: THREE.Material | THREE.Material[]) {
    if (this.disposed) throw Error('Final attack disposed');
    this.clear();
    const views: CardModelView[] = [];
    const lines: Line[] = [], meshTextures: SourceCinematicMeshTextures[] = [];
    let skin: SourceCinematicSkin | undefined;
    try {
      const names = roots[family], make = (name: string) => {
        this.history.push({ name, time: 0 });
        const prefab = this.library.document.prefabs[name];
        // Renderer material curves on Unity LineRenderer share Renderer setters.
        const animations = prefab.animations.map(c => ({ ...c, bindings: c.bindings.filter(b => b.type_id !== 120) }));
        const view = new CardModelView(this.library, { ...prefab, animations }, name, this.inputs());
        views.push(view);
        return view;
      };
      const cardSet = make(names.card), screen = make(names.screen), hit = make(names.hit + (card.controller === 0 ? 'far' : 'near') + '_001'), beam = make(names.beam);
      const targetPoint = family === 'DarkM' ? make(roots.DarkM.target) : undefined;
      this.root.add(cardSet.group, hit.group, beam.group); this.screenCarrier.add(screen.group);
      if (targetPoint) this.root.add(targetPoint.group);
      if (family === 'Slifer') { cardSet.root.add(beam.group); beam.group.position.set(0, 1, 0); screen.group.visible = false; }
      hit.group.position.copy(target); hit.group.visible = false; beam.group.visible = false;
      if (targetPoint) { targetPoint.group.position.copy(target); targetPoint.group.lookAt(origin); targetPoint.root.children[0]?.rotation.set(0, Math.PI, 0); targetPoint.group.visible = false; }
      if (family === 'Obelisk') { beam.group.position.copy(target); beam.group.rotation.y = card.controller ? Math.PI : 0; }
      if (face) cardSet.setFace(face);
      if (back) {
        const mesh = cardSet.meshes.find(m => m.name === 'CardModel_back__card');
        if (mesh) {
          mesh.material = (Array.isArray(back) ? back : [back]).map(material => {
            const copy = material.clone();
            cardSet.materials.push(copy);
            return copy;
          });
          applySourceRenderQueue(mesh);
        }
      }
      const direction = target.clone().sub(origin.clone().add(new THREE.Vector3(0, family === 'Obelisk' ? 5 : 20, card.controller ? 8 : -8)));
      const yaw = THREE.MathUtils.euclideanModulo(Math.atan2(direction.x, direction.z) * 180 / Math.PI, 360);
      const lineClips: ReturnType<typeof bindSourceClip>[] = [];
      if (family === 'DarkM') {
        for (const line of (beam.prefab as typeof beam.prefab & { lines: Array<{ node: string; tree: any; materials: string[] }> }).lines) {
          const node = beam.objects.get(line.node)!, materials = line.materials.map(key => {
            const material = this.library.material(key, this.inputs());
            beam.materials.push(material);
            return material;
          });
          const geometry = new THREE.BufferGeometry();
          geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage));
          geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2).setUsage(THREE.DynamicDrawUsage));
          geometry.setAttribute('sourceColor', new THREE.BufferAttribute(new Float32Array(16), 4).setUsage(THREE.DynamicDrawUsage));
          geometry.setIndex([0, 1, 2, 1, 3, 2]);
          const mesh = new THREE.Mesh(geometry, materials); mesh.frustumCulled = false;
          lines.push({ mesh, tree: line.tree, node });
          node.add(mesh); node.userData.visualObject = mesh; bindMaterialProperties(node, materials);
        }
        for (const clip of this.library.document.prefabs[names.beam].animations) if (clip.bindings.some(b => b.type_id === 120))
          lineClips.push(bindSourceClip(beam.group, { ...clip, bindings: clip.bindings.filter(b => b.type_id === 120).map(b => ({ ...b, type_id: 23 })) }));
      }
      this.camera().updateMatrixWorld(true);
      if (family === 'Obelisk') skin = new SourceCinematicSkin(beam);
      for (const view of [cardSet, screen, hit, beam]) meshTextures.push(new SourceCinematicMeshTextures(view));
      this.active = { family, card, origin: origin.clone(), target: target.clone(), yaw, time: 0, cardSet, screen, hit, beam, targetPoint,
        skin, constraints:family==='Obelisk'?new SourceCinematicConstraints(beam,this.root):undefined, meshTextures, lines, lineClips, hitStarted: false, cameraInverse: this.camera().matrixWorld.clone().invert() };
      const attack = this.active;
      this.onCardVisibility?.(card, false);
      if (this.active !== attack) return timings[family];
      this.sound('SE_MONSTERATTACK_' + timings[family].sound + '_01');
      this.pose(this.active);
      return timings[family];
    } catch (error) {
      // After publication clear also restores the hidden card and camera.
      if (this.active) this.clear();
      else {
        skin?.dispose();
        for (const textures of meshTextures) textures.dispose();
        for (const line of lines) line.mesh.geometry.dispose();
        for (const view of views) view.dispose();
      }
      throw error;
    }
  }
  private sound(name: string) { const epoch = this.epoch; void fieldSoundPlayer.playSound(name, 1, () => !this.disposed && epoch === this.epoch, { scaled: true }); }
  private pose(a: Attack) {
    const t = a.time, f = a.family, timing = timings[f], sign = a.card.controller ? -1 : 1;
    const base = new THREE.Vector3(0, sign === 1 ? 0 : 180, 0), face = new THREE.Vector3(0, a.yaw, 0);
    const far = a.origin.clone().add(new THREE.Vector3(f === 'Obelisk' ? 5 * sign : 0, 40, -15 * sign));
    const near = a.origin.clone().add(new THREE.Vector3(0, 20, f === 'Ra' ? 0 : -8 * sign));
    const tilt = face.clone().add(f === 'Obelisk' ? new THREE.Vector3(-30, 35, 0)
      : new THREE.Vector3(f === 'Ra' ? -30 : f === 'Slifer' ? 30 : 45, 0, ['Ra', 'Slifer'].includes(f) ? 0 : a.yaw > 0 && a.yaw < 180 ? -60 : 60));
    const end = face.clone().add(new THREE.Vector3(f === 'Obelisk' ? 20 : f === 'Slifer' ? 0 : 30, 0, 0));
    let pos: THREE.Vector3, angle: THREE.Vector3;
    if (t < timing.rise) { const p = cubic(t / timing.rise); pos = a.origin.clone().lerp(far, p); angle = angleLerp(base, tilt, p); }
    else if (t < timing.rise + timing.approach) { const raw = clamp((t - timing.rise) / timing.approach), p = f === 'Ra' ? 1 - (1 - raw) ** 3 : cubic(raw); pos = far.clone().lerp(near, p); angle = angleLerp(tilt, end, p); }
    else if (t < timing.ret) { pos = near; angle = end; }
    else { const p = cubic(clamp((t - timing.ret) / .5)); pos = near.clone().lerp(a.origin, p); angle = angleLerp(end, base, p); }
    a.cardSet.group.position.copy(pos); a.cardSet.group.quaternion.setFromEuler(sourceCardEuler(angle.toArray()));
    if (f === 'Obelisk') {
      const child = a.cardSet.root.children[0], p = t < timing.ret ? clamp((t - 1.5) / .4) : 1 - cubic(clamp((t - timing.ret) / .5));
      if (child) { child.position.z = 10 * (1 - (1 - p) ** 2); child.rotation.y = -Math.PI / 6 * (1 - (1 - p) ** 2); }
    }
    const progress = t < timing.ret ? clamp((t - timing.camera) / timing.cameraDuration) : 1 - clamp((t - timing.ret) / .2);
    this.onCamera?.(new THREE.Vector3(0, 3, 8 * sign).multiplyScalar(t < timing.ret ? 1 - (1 - progress) ** 2 : progress ** 2));
    if (f === 'Slifer') a.screen.group.visible = t >= .4;
    if ((f === 'RedEyes' || f === 'Ra') && t >= timing.beam) {
      if (!a.projectileStart) a.projectileStart = pos.clone();
      a.beam.group.position.copy(a.projectileStart).lerp(a.target, clamp((t - timing.beam) / .3));
      a.beam.group.lookAt(a.target);
    }
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt < 0) return;
    const a = this.active; if (!a) return;
    const before = a.time; a.time += dt; const timing = timings[a.family];
    if (a.time >= timing.end) { this.clear(); return; }
    this.pose(a);
    if (this.active !== a) return;
    a.beam.group.visible = a.time >= timing.beam && a.time < timing.beamEnd;
    if (!a.hitStarted && a.time >= timing.hit) { a.hitStarted = true; a.hit.group.visible = true; if (a.targetPoint) a.targetPoint.group.visible = true;
      this.sound('SE_MONSTERATTACK_' + timing.sound + '_02'); this.onShake?.(); this.history.push({ name: 'HitStart', time: timing.hit }); }
    if (this.active !== a) return;
    a.cardSet.update(dt, this.camera(), this.inputs());
    a.screen.update(a.family === 'Slifer' ? Math.max(0, a.time - Math.max(before, .4)) : dt, this.camera(), this.inputs());
    if (a.beam.group.visible) a.beam.update(Math.max(0, a.time - Math.max(before, timing.beam)) * (a.family === 'Ra' ? .5 : 1), this.camera(), this.inputs(),()=>{a.constraints?.update();a.skin?.update();});
    if (a.hitStarted) { const active = Math.max(0, a.time - Math.max(before, timing.hit)); a.hit.update(active, this.camera(), this.inputs()); a.targetPoint?.update(active, this.camera(), this.inputs()); }
    if (a.family === 'DarkM' && a.beam.group.visible) {
      for (const clip of a.lineClips) clip.sample(a.time - timing.beam);
      this.updateLines(a);
    }
  }
  private updateLines(a: Attack) {
    const points = [a.origin.clone().add(new THREE.Vector3(0, 21, a.card.controller ? 8 : -8)), a.target];
    const camera = this.field.worldToLocal(this.camera().getWorldPosition(new THREE.Vector3()));
    const tangent = points[1].clone().sub(points[0]).normalize();
    for (const line of a.lines) {
      const p = line.tree.m_Parameters, geometry = line.mesh.geometry;
      const position = geometry.getAttribute('position') as THREE.BufferAttribute;
      const color = geometry.getAttribute('sourceColor') as THREE.BufferAttribute;
      const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
      let vertex = 0;
      const length = points[0].distanceTo(points[1]);
      for (let i = 0; i < 2; i++) {
        const width = p.widthMultiplier * sourceAnimationCurve(p.widthCurve.m_Curve, i);
        const side = tangent.clone().cross(camera.clone().sub(points[i])).normalize().multiplyScalar(width / 2);
        for (const sign of [-1, 1]) {
          const point = line.node.worldToLocal(this.root.localToWorld(points[i].clone().addScaledVector(side, sign)));
          position.setXYZ(vertex, point.x, point.y, point.z);
          const c = p.colorGradient['key' + (i ? p.colorGradient.m_NumColorKeys - 1 : 0)];
          const alpha = p.colorGradient['key' + (i ? p.colorGradient.m_NumAlphaKeys - 1 : 0)].a;
          color.setXYZW(vertex, c.r, c.g, c.b, alpha);
          uv.setXY(vertex, p.textureMode === 0 || p.textureMode === 2 ? i : i * length, sign < 0 ? 0 : 1);
          vertex++;
        }
      }
      position.needsUpdate = color.needsUpdate = uv.needsUpdate = true;
      geometry.computeVertexNormals();
      for (const material of Array.isArray(line.mesh.material) ? line.mesh.material : [line.mesh.material])
        if (material instanceof THREE.ShaderMaterial) updateSourceGraveScene(material, this.inputs());
    }
  }
  render(renderer: THREE.WebGLRenderer) {
    const a = this.active; if (!a) return;
    this.field.updateWorldMatrix(true, false); this.root.matrix.copy(this.field.matrixWorld);
    const camera = this.camera(); camera.updateMatrixWorld(true);
    this.screenCarrier.matrix.copy(this.field.matrixWorld).invert().multiply(camera.matrixWorld).multiply(a.cameraInverse).multiply(this.field.matrixWorld);
    this.scene.updateMatrixWorld(true);
    applyRestoredSpriteScalers(a.screen, camera, this.root);
    for (const view of this.views(a)) view.updateScene(this.inputs());
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.clearDepth(); renderer.render(this.scene, camera); }
    finally { renderer.autoClear = autoClear; }
  }
  inspect() { const a = this.active; return { active: a ? { family: a.family, time: a.time, timing: timings[a.family],
    views: this.views(a).map(v => ({ name: v.name, visible: v.group.visible, renderObjects: v.renderObjects.length,
      meshes: v.meshes.length, deferred: v.deferred, particles: v.particles.map(p => p.inspect()) })),
    skin: a.skin?.inspect(), constraints:a.constraints?.inspect(),meshTextures:a.meshTextures.flatMap(v=>v.inspect()), lines: a.lines.length, beamVisible: a.beam.group.visible, hitVisible: a.hit.group.visible,
  } : null, history: this.history.slice(-32) }; }
  clear() {
    this.epoch++;
    const a = this.active;
    this.active = undefined;
    if (!a) return;
    a.skin?.dispose();
    for (const textures of a.meshTextures) textures.dispose();
    for (const line of a.lines) line.mesh.geometry.dispose();
    for (const view of this.views(a)) view.dispose();
    this.onCardVisibility?.(a.card, true);
    this.onCamera?.(new THREE.Vector3());
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
  }
}
