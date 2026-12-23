import * as THREE from 'three';
import { particleBasisValid, particleHierarchyVisible } from './SourceFieldParticleRenderer';
import { graveTrailRibbon } from './SourceGraveTrailGeometry';
import { sourceAnimationCurve, sourceParticleColor } from './SourceParticles';
import { applySourceRenderQueue } from './SourceRenderQueue';

/** The two Mate TrailRenderers use view-aligned open ribbons, stretch UVs and
 * no corner/cap vertices. Geometry uses the existing native-checked line join. */
export class SourceMateTrail {
  readonly mesh: THREE.Mesh;
  private time = 0;
  private points: Array<{ position: THREE.Vector3; time: number }> = [];
  private enabled: boolean;
  private disposed = false;
  private capacity = 0;
  constructor(private node: THREE.Object3D, private group: THREE.Group, readonly config: Record<string, any>, material: THREE.Material) {
    this.enabled = config.m_Enabled;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute([],3));
    this.mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute([],2));
    this.mesh.geometry.setAttribute('sourceMateUV0',this.mesh.geometry.getAttribute('uv'));
    this.mesh.geometry.setAttribute('sourceMateUV1',new THREE.Float32BufferAttribute([],4));
    this.mesh.geometry.setAttribute('sourceColor',new THREE.Float32BufferAttribute([],4));
    this.mesh.geometry.setIndex([]); this.mesh.geometry.setDrawRange(0,0);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = config.m_CastShadows === 1;
    applySourceRenderQueue(this.mesh);
    group.add(this.mesh);
    node.userData.sourceMateTrail = this;
  }
  setEnabled(enabled: boolean) { this.enabled = enabled; }
  reset() { this.points = []; this.time = 0; this.enabled = this.config.m_Enabled; this.mesh.geometry.setDrawRange(0, 0); }
  update(delta: number, camera: THREE.Camera) {
    if (this.disposed || !Number.isFinite(delta) || delta < 0) return;
    if (!particleBasisValid(this.group.matrixWorld) || !particleBasisValid(camera.matrixWorld)) {
      this.mesh.geometry.setDrawRange(0, 0);
      return;
    }
    this.time += Math.min(delta, 1);
    this.points = this.points.filter(p => this.time-p.time < this.config.m_Time);
    const active = this.enabled && this.config.m_Emitting && particleHierarchyVisible(this.node);
    const points = this.points.map(p => p.position);
    if (active) {
      const position = this.node.getWorldPosition(new THREE.Vector3());
      const last = this.points.at(-1);
      if (position.toArray().every(Number.isFinite) && !last?.position.equals(position)) {
        if (last && last.time === this.time) {
          last.position = position;
          points.pop();
        } else if (!last || last.position.distanceTo(position) >= this.config.m_MinVertexDistance) {
          this.points.push({ position, time: this.time });
        }
        points.push(position);
      }
    }
    const params = this.config.m_Parameters;
    const ribbon = graveTrailRibbon(points, camera.matrixWorldInverse, camera.matrixWorld, 1, params.widthMultiplier);
    const colors: number[] = [];
    for (let i = 0; i < ribbon.positions.length / 3; i++) {
      const u = ribbon.uvs[i*2], center = points[Math.floor(i/2)], point = new THREE.Vector3().fromArray(ribbon.positions, i*3);
      point.sub(center).multiplyScalar(sourceAnimationCurve(params.widthCurve.m_Curve, u)).add(center).toArray(ribbon.positions, i*3);
      const rgba = [1,1,1,1]; sourceParticleColor({ minMaxState: 1, maxGradient: params.colorGradient }, u, 0, rgba);
      colors.push(...rgba.map(c => Math.round(THREE.MathUtils.clamp(c, 0, 1)*255)/255));
    }
    const count = ribbon.positions.length/3;
    let geometry = this.mesh.geometry;
    if (count > this.capacity) {
      geometry.dispose();
      geometry = this.mesh.geometry = new THREE.BufferGeometry();
      this.capacity = 2**Math.ceil(Math.log2(Math.max(32,count)));
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.capacity * 3,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(this.capacity * 2,2));
      geometry.setAttribute('sourceMateUV0',geometry.getAttribute('uv'));
      geometry.setAttribute('sourceMateUV1',new THREE.Float32BufferAttribute(this.capacity * 4,4));
      geometry.setAttribute('sourceColor',new THREE.Float32BufferAttribute(this.capacity * 4,4));
      geometry.setIndex(new THREE.Uint32BufferAttribute(this.capacity * 3,1));
    }
    if (this.capacity) {
      for (const [name,data] of [['position',ribbon.positions],['uv',ribbon.uvs],['sourceColor',colors]] as const) {
        const attribute=geometry.getAttribute(name); (attribute.array as Float32Array).set(data); attribute.needsUpdate=true;
      }
      geometry.index!.array.set(ribbon.indices); geometry.index!.needsUpdate=true;
    }
    geometry.setDrawRange(0,ribbon.indices.length);
    this.mesh.visible = ribbon.indices.length > 0;
    this.mesh.matrix.copy(this.group.matrixWorld).invert(); this.mesh.matrixWorldNeedsUpdate = true;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.points.length = 0;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    if (this.node.userData.sourceMateTrail === this) delete this.node.userData.sourceMateTrail;
  }
}
