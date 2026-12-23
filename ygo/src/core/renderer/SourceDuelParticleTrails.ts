import * as THREE from 'three';
import {
  sourceParticleColor,
  sourceParticleCurve,
  type SourceParticles,
  type SourceParticleBirth,
} from './SourceParticles';
import { graveTrailRibbon } from './SourceGraveTrailGeometry';

/** Source per-particle trails: original history spacing, lifetime, width and gradients.
 * Uses the already native-checked open ribbon geometry. */
export class SourceDuelParticleTrails {
  readonly mesh: THREE.Mesh;
  private history = new Map<SourceParticleBirth, Array<{ position: THREE.Vector3; time: number }>>();
  private time = 0;
  private lastSamples = new Map<SourceParticleBirth, ReturnType<SourceParticles['trailSamples']>[number]>();
  private capacity = 0;
  private readonly alive = new Set<SourceParticleBirth>();
  private readonly samples: ReturnType<SourceParticles['trailSamples']> = [];
  private readonly path: THREE.Vector3[] = [];
  private readonly pathPool: THREE.Vector3[] = [];
  private readonly world = new THREE.Vector3();
  private readonly local = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly col = [1, 1, 1, 1];
  private readonly along = [1, 1, 1, 1];
  private nextPoint() {
    const point = this.pathPool[this.path.length] ??= new THREE.Vector3();
    this.path.push(point);
    return point;
  }
  constructor(
    private particles: SourceParticles,
    private object: THREE.Object3D,
    private group: THREE.Group,
    private material: THREE.ShaderMaterial,
  ) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    group.add(this.mesh);
  }
  update(dt: number, camera: THREE.Camera) {
    this.time += dt;
    const source = this.particles.source,
      c = source.config,
      trail = c.TrailModule,
      // Ratio is a stable per-particle selection, retained for the entire tail.
      // The existing consumer's deterministic particle random scalar is uniform;
      // it does not claim Unity's automatically generated seed sequence.
      samples = this.samples, alive = this.alive;
    samples.length = 0;
    alive.clear();
    for (const sample of this.particles.trailSamples()) {
      if (trail.ratio === 1 || sample.random < trail.ratio) {
        samples.push(sample);
        alive.add(sample.key);
      }
    }
    if (trail.dieWithParticles) {
      this.lastSamples.clear();
      for (const key of this.history.keys()) if (!alive.has(key)) this.history.delete(key);
    } else {
      for (const sample of samples) this.lastSamples.set(sample.key, sample);
      for (const [key, sample] of this.lastSamples) {
        if (alive.has(key)) continue;
        const life = sourceParticleCurve(trail.lifetime, sample.age, sample.random) *
          (trail.sizeAffectsLifetime ? sample.size : 1);
        const points = this.history.get(key);
        if (points?.length && this.time - points.at(-1)!.time <= life) continue;
        this.history.delete(key);
        this.lastSamples.delete(key);
      }
    }
    const { path, col, along } = this;
    let vertexCount = 0, indexCount = 0;
    const drawingSamples = trail.dieWithParticles || trail.mode === 1 ? samples : this.lastSamples.values();
    // Ribbon mode owns one history (the first selected particle, before sorting).
    let ribbonStarted = false;
    for (const sample of drawingSamples) {
      if (trail.mode === 1 && ribbonStarted) break;
      let points = this.history.get(sample.key);
      if (!points) {
        points = [];
        this.history.set(sample.key, points);
      }
      const world = this.world.copy(sample.position);
      if (c.moveWithTransform === 0) this.object.localToWorld(world);
      else this.group.localToWorld(world);
      // TrailModule.worldSpace is independent of the particle simulation space.
      // The shipped trails are local: previous vertices must follow the emitter.
      const historyPoint = trail.worldSpace ? world : this.object.worldToLocal(this.local.copy(world));
      const life =
        sourceParticleCurve(trail.lifetime, sample.age, sample.random) * (trail.sizeAffectsLifetime ? sample.size : 1);
      while (points.length && this.time - points[0].time > life) points.shift();
      if (!alive.has(sample.key) && !points.length) {
        this.history.delete(sample.key);
        this.lastSamples.delete(sample.key);
        continue;
      }
      if (
        alive.has(sample.key) &&
        (!points.length || points.at(-1)!.position.distanceTo(historyPoint) >= trail.minVertexDistance)
      )
        points.push({ position: historyPoint.clone(), time: this.time });
      if (points.length > 256) points.shift();
      path.length = 0;
      if (trail.mode === 1) {
        ribbonStarted = true;
        samples.sort((a, b) => a.age - b.age);
        const parent = c.moveWithTransform === 0 ? this.object : this.group;
        for (const item of samples) parent.localToWorld(this.nextPoint().copy(item.position));
      } else {
        this.nextPoint().copy(world);
        for (let i = points.length - 1; i >= 0; i--) {
          const position = this.nextPoint().copy(points[i].position);
          if (!trail.worldSpace) this.object.localToWorld(position);
        }
      }
      if (this.material.userData.sourceMateSystem && trail.mode === 1 && trail.attachRibbonsToTransform)
        // RenderJobCommon 0x18133bcf2: the emitter is the last ribbon point.
        this.object.getWorldPosition(this.nextPoint());
      // Ribbon Static (4) follows the same distance/total UV branch as Stretch
      // in Unity 6000.0.24f1, RenderJobCommon 0x18133bdc2..0x18133bf80.
      // The per-particle Static history branch is a separate native algorithm.
      if (path.length < 2) continue;
      const scale = this.scale.setFromMatrixScale(this.object.matrixWorld),
        axisScale = Math.cbrt(Math.abs(scale.x * scale.y * scale.z));
      const width = trail.sizeAffectsWidth ? sample.size : 1;
      const ribbon = graveTrailRibbon(path, camera.matrixWorldInverse, camera.matrixWorld, axisScale, width),
        base = vertexCount;
      vertexCount += ribbon.positions.length / 3;
      const geometry = this.ensureCapacity(vertexCount);
      const positions = geometry.getAttribute('position'), uvs = geometry.getAttribute('uv');
      const colors = geometry.getAttribute('sourceColor').array, indices = geometry.index!.array;
      col.fill(1);
      along.fill(1);
      sourceParticleColor(trail.colorOverLifetime, sample.age, sample.random, col);
      for (let i = 0; i < ribbon.positions.length / 3; i++) {
        const u = ribbon.uvs[i * 2],
          center = path[Math.min(Math.floor(i / 2), path.length - 1)],
          point = this.point.fromArray(ribbon.positions, i * 3);
        const widthAt = sourceParticleCurve(trail.widthOverTrail, u, sample.random);
        point.sub(center).multiplyScalar(widthAt).add(center);
        positions.setXYZ(base + i, point.x, point.y, point.z);
        // Older serialized TrailModules predate textureScale; their native
        // Stretch UVs have unit scaling (the existing Grave ribbon contract).
        uvs.setXY(base + i, u * (trail.textureScale?.x ?? 1), ribbon.uvs[i * 2 + 1] * (trail.textureScale?.y ?? 1));
        sourceParticleColor(trail.colorOverTrail, u, sample.random, along);
        for (let k = 0; k < 4; k++) {
          const value = col[k] * along[k] * (trail.inheritParticleColor ? sample.color[k] : 1);
          colors[(base + i) * 4 + k] = Math.round(THREE.MathUtils.clamp(value, 0, 1) * 255) / 255;
        }
      }
      for (const index of ribbon.indices) indices[indexCount++] = index + base;
    }
    samples.length = 0;
    alive.clear();
    if (!this.capacity && this.material.userData.sourceMateSystem) this.ensureCapacity(1);
    const geometry = this.mesh.geometry;
    if (indexCount) {
      geometry.getAttribute('position').needsUpdate = true;
      geometry.getAttribute('uv').needsUpdate = true;
      geometry.getAttribute('sourceColor').needsUpdate = true;
      geometry.index!.needsUpdate = true;
    }
    geometry.setDrawRange(0, indexCount);
    this.mesh.visible = indexCount > 0;
    this.mesh.matrix.copy(this.group.matrixWorld).invert();
    this.mesh.matrixWorldNeedsUpdate = true;
  }
  private ensureCapacity(required: number) {
    const previous = this.mesh.geometry;
    if (required <= this.capacity) return previous;
    const capacity = 2 ** Math.ceil(Math.log2(Math.max(32, required)));
    const geometry = new THREE.BufferGeometry();
    // Only growth copies data. Earlier ribbons in this frame already wrote their vertices.
    for (const [name, size] of [['position', 3], ['uv', 2], ['sourceColor', 4]] as const) {
      const data = new Float32Array(capacity * size);
      if (this.capacity) data.set(previous.getAttribute(name).array);
      geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    if (this.material.userData.sourceMateSystem) {
      geometry.setAttribute('sourceMateUV0', geometry.getAttribute('uv'));
      geometry.setAttribute('sourceMateUV1', new THREE.BufferAttribute(new Float32Array(capacity * 4), 4));
    }
    const indices = new Uint32Array(capacity * 3);
    if (this.capacity) indices.set(previous.index!.array);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    previous.dispose();
    this.capacity = capacity;
    this.mesh.geometry = geometry;
    return geometry;
  }
  reset() {
    this.history.clear();
    this.lastSamples.clear();
    this.time = 0;
    this.mesh.geometry.setDrawRange(0, 0);
  }
  dispose(disposeMaterial = true) {
    this.history.clear();
    this.lastSamples.clear();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    if (disposeMaterial) this.material.dispose();
  }
}
