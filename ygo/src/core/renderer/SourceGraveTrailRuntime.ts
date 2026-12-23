import * as THREE from 'three';
import { particleBasisValid, particleHierarchyVisible } from './SourceFieldParticleRenderer';
import type { SourceParticle } from './SourceParticles';
import { sourceParticleColor } from './SourceParticles';
import { sourceNoiseOffsets } from './SourceParticleNoise';
import { GraveTrailHistory, graveTrailMotion, graveTrailNoise, supportsGraveTrail } from './SourceGraveTrail';
import { graveTrailRibbon } from './SourceGraveTrailGeometry';

/** Only the two source per-particle Soul_Line profiles: one burst, one particle.
 * Particle and detached trail lifetimes are independent of emission state. */
export class SourceGraveTrailRuntime {
  readonly unsupportedModules: string[] = [];
  private history: GraveTrailHistory;
  private mesh: THREE.Mesh;
  private geometry: THREE.BufferGeometry;
  private positions!: THREE.Float32BufferAttribute;
  private uvs!: THREE.Float32BufferAttribute;
  private colors!: THREE.Float32BufferAttribute;
  private indices!: THREE.BufferAttribute;

  private createGeometry(capacity: number) {
    const geometry = new THREE.BufferGeometry();
    this.positions = new THREE.Float32BufferAttribute(capacity * 6, 3);
    this.uvs = new THREE.Float32BufferAttribute(capacity * 4, 2);
    this.colors = new THREE.Float32BufferAttribute(capacity * 8, 4);
    const Index = capacity * 2 > 65535 ? THREE.Uint32BufferAttribute : THREE.Uint16BufferAttribute;
    this.indices = new Index((capacity - 1) * 6, 1);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('uv', this.uvs);
    geometry.setAttribute('sourceColor', this.colors);
    geometry.setIndex(this.indices);
    geometry.setDrawRange(0, 0);
    return geometry;
  }

  private position = new THREE.Vector3();
  private velocity = new THREE.Vector3();
  private animated = new THREE.Vector3();
  private elapsed = 0;
  private age = 0;
  private born = false;
  private alive = false;
  private playing = false;
  private disposed = false;
  private enabled = true;
  private rgba = [1, 1, 1, 1];
  private offsets: readonly number[];
  private properties: Array<{ parent: Record<string, any>; key: string | number; value: any }> = [];
  get sourceMaterial() {
    return this.material;
  }
  get renderObject() {
    return this.mesh;
  }
  constructor(
    readonly object: THREE.Object3D,
    private group: THREE.Group,
    readonly source: SourceParticle,
    private material: THREE.ShaderMaterial,
  ) {
    if (!supportsGraveTrail(source)) throw new Error('Unadapted source Grave Trail');
    const c = source.config;
    this.history = new GraveTrailHistory(
      c.TrailModule.minVertexDistance,
      c.InitialModule.startLifetime.scalar,
      c.TrailModule.lifetime.scalar,
    );
    this.offsets = sourceNoiseOffsets(c.randomSeed || 1);
    this.geometry = this.createGeometry(256);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.name = `${object.name}__trail`;
    this.mesh.renderOrder = source.renderer.m_SortingOrder;
    this.mesh.matrixAutoUpdate = false;
    group.add(this.mesh);
    object.userData.sourceParticle = this;
    const setters = new Map<number, (value: number) => void>();
    for (const [hash, path] of Object.entries(source.property_paths ?? {})) {
      let parent = c;
      for (const key of path.slice(0, -1)) parent = parent[key];
      const key = path.at(-1)!,
        value = parent[key];
      this.properties.push({ parent, key, value });
      setters.set(Number(hash), (next) => {
        if (!Number.isFinite(next)) return;
        parent[key] = typeof value === 'boolean' ? next >= 0.5 : next;
      });
    }
    object.userData.sourcePropertySetters = setters;
  }
  resetAnimationProperties() {
    for (const p of this.properties) p.parent[p.key] = p.value;
  }
  setRendererEnabled(value: boolean) {
    this.enabled = value;
  }
  prewarm(_camera: THREE.Camera): void {
    /* Source profiles do not prewarm. */
  }
  play(clear = true) {
    if (this.disposed) return;
    if (clear) this.clear();
    this.elapsed = -1e-8;
    this.born = false;
    this.playing = true;
  }
  playIfStopped(): boolean {
    if (this.disposed || this.playing || this.alive || this.history.points.length) return false;
    this.play();
    return true;
  }
  private clear() {
    this.history.clear();
    this.alive = false;
    this.age = 0;
    this.born = false;
    this.geometry.setDrawRange(0, 0);
  }
  stop(clear = false) {
    this.playing = false;
    if (clear) this.clear();
  }
  update(dt: number, camera: THREE.Camera): void {
    if (this.disposed || !Number.isFinite(dt) || dt < 0) return;
    dt = Math.min(dt, 1);
    if (!particleBasisValid(this.group.matrixWorld) || !particleBasisValid(camera.matrixWorld)) {
      this.geometry.setDrawRange(0, 0);
      return;
    }
    if (!particleHierarchyVisible(this.object)) {
      this.stop(true);
      return;
    }
    const c = this.source.config,
      life = c.InitialModule.startLifetime.scalar;
    this.elapsed += dt;
    if (this.playing && !this.born && this.elapsed >= 0) {
      this.born = true;
      this.alive = true;
      this.age = 0;
      this.position.set(0, 0, 0);
      this.velocity.set(0, 0, c.InitialModule.startSpeed.scalar);
    }
    if (this.elapsed >= c.lengthInSec) this.playing = false;
    if (this.alive) {
      this.age += dt;
      if (this.age >= life) this.alive = false;
      else {
        graveTrailNoise(this.position, c.NoiseModule, this.age / life, this.offsets, this.animated);
        graveTrailMotion(this.velocity, this.animated, this.source, this.age / life, dt);
        this.position.addScaledVector(this.velocity, dt).addScaledVector(this.animated, dt);
      }
    }
    this.history.update(dt, this.position, this.alive);
    const points = this.history.renderPoints(this.position, this.alive);
    this.mesh.visible = this.enabled;
    if (points.length < 2) {
      this.geometry.setDrawRange(0, 0);
      return;
    }
    const transform = this.object.matrixWorld;
    const scales = new THREE.Vector3().setFromMatrixScale(transform),
      scale = Math.cbrt(Math.abs(scales.x * scales.y * scales.z));
    const world = points.map((p) => p.applyMatrix4(transform));
    const ribbon = graveTrailRibbon(
      world,
      camera.matrixWorldInverse,
      camera.matrixWorld,
      scale,
      c.TrailModule.widthOverTrail.scalar,
    );
    if (ribbon.positions.length > this.positions.array.length) {
      const capacity = 2 ** Math.ceil(Math.log2(world.length));
      this.geometry.dispose();
      this.geometry = this.mesh.geometry = this.createGeometry(capacity);
    }
    this.positions.array.set(ribbon.positions);
    this.uvs.array.set(ribbon.uvs);
    this.indices.array.set(ribbon.indices);
    sourceParticleColor(c.TrailModule.colorOverLifetime, Math.min(this.age / life, 1), 0, this.rgba);
    // Native Trail color is a normalized RGBA32 stream, with no inherited color.
    for (let i = 0; i < ribbon.positions.length / 3; i++)
      this.colors.setXYZW(
        i,
        ...(this.rgba.map((v) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * 255) / 255) as [
          number,
          number,
          number,
          number,
        ]),
      );
    this.positions.needsUpdate =
      this.uvs.needsUpdate =
      this.colors.needsUpdate =
      this.indices.needsUpdate =
        true;
    this.geometry.setDrawRange(0, ribbon.indices.length);
    this.mesh.matrix.copy(this.group.matrixWorld).invert();
    this.mesh.matrixWorldNeedsUpdate = true;
    this.mesh.updateMatrixWorld(true);
  }
  inspect() {
    return {
      path: this.source.path,
      count: this.alive ? 1 : 0,
      playing: this.playing,
      unsupported: this.unsupportedModules,
      noise: this.source.config.NoiseModule.enabled
        ? { profile: 'grave-source-curve-curl', offsets: this.offsets }
        : null,
      trail: {
        ...this.history.inspect(),
        vertices: this.geometry.drawRange.count ? (this.history.points.length + 1) * 2 : 0,
        indices: this.geometry.drawRange.count,
        detached: !this.alive && this.history.points.length > 0,
      },
    };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop(true);
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    if (this.object.userData.sourceParticle === this) {
      delete this.object.userData.sourceParticle;
      delete this.object.userData.sourcePropertySetters;
    }
  }
}
