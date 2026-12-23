import * as THREE from 'three';

/** Exact legacy float32 vertex bounds, computed only when a CPU consumer needs them.
 * This intentionally retains position-only CPU work for the original shadow fit;
 * normals/tangents and their per-frame buffer uploads move entirely to the GPU.
 * For per-frame shadow frustum fitting, getConservative() transforms precomputed
 * per-bone local rest-pose AABBs (O(B * 8) instead of O(V * 4)), which is
 * mathematically guaranteed to enclose every linear-blend-skinned vertex. */
export class SourceSkinningBounds {
  private dirty = true;
  private conservativeDirty = true;
  private world = new THREE.Matrix4();
  private conservativeWorld = new THREE.Matrix4();
  private box = new THREE.Box3();
  private conservativeBox = new THREE.Box3();
  private point = new THREE.Vector3();
  private boneMatrix = new THREE.Matrix4();
  private exactOnly = false;
  private boneBoxes?: Array<{ bone: number; minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }>;
  constructor(private mesh: THREE.Mesh, private source: THREE.BufferGeometry, private matrices: THREE.Matrix4[]) {}
  invalidate() {
    this.dirty = true;
    this.conservativeDirty = true;
  }
  getConservative(): THREE.Box3 {
    if (this.exactOnly) return this.get();
    if (!this.conservativeDirty && this.conservativeWorld.equals(this.mesh.matrixWorld)) return this.conservativeBox;
    if (!this.boneBoxes) {
      const position = this.source.getAttribute('position');
      const indices = this.source.getAttribute('skinIndex');
      const weights = this.source.getAttribute('skinWeight');
      if (!position || !indices || !this.matrices.length) return this.get();
      const acc = new Map<number, { bone: number; minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }>();
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        if (!Number.isFinite(x + y + z)) continue;
        let sum = 0;
        for (let b = 0; b < indices.itemSize; b++) {
          const weight = weights ? (b < weights.itemSize ? weights.getComponent(i, b) : 0) : b === 0 ? 1 : 0;
          if (weight === 0) continue;
          if (!(weight > 0)) { this.exactOnly = true; return this.get(); }
          sum += weight;
          const bone = indices.getComponent(i, b);
          let entry = acc.get(bone);
          if (!entry) {
            entry = { bone, minX: x, minY: y, minZ: z, maxX: x, maxY: y, maxZ: z };
            acc.set(bone, entry);
          } else {
            if (x < entry.minX) entry.minX = x;
            if (y < entry.minY) entry.minY = y;
            if (z < entry.minZ) entry.minZ = z;
            if (x > entry.maxX) entry.maxX = x;
            if (y > entry.maxY) entry.maxY = y;
            if (z > entry.maxZ) entry.maxZ = z;
          }
        }
        // Per-bone extrema only bound a convex combination.
        if (Math.abs(sum - 1) > 1e-6) { this.exactOnly = true; return this.get(); }
      }
      this.boneBoxes = [...acc.values()];
    }
    this.conservativeBox.makeEmpty();
    const world = this.mesh.matrixWorld;
    let maxLocal = 0;
    for (let i = 0; i < this.boneBoxes.length; i++) {
      const bb = this.boneBoxes[i];
      const mat = this.matrices[bb.bone];
      if (!mat || !mat.elements.every(Number.isFinite)) return this.get();
      // Bound the local magnitude before float32 rounding, even if the
      // world transform later cancels most of the translation.
      const m = mat.elements;
      const x = Math.max(Math.abs(bb.minX), Math.abs(bb.maxX));
      const y = Math.max(Math.abs(bb.minY), Math.abs(bb.maxY));
      const z = Math.max(Math.abs(bb.minZ), Math.abs(bb.maxZ));
      for (let axis = 0; axis < 3; axis++)
        maxLocal = Math.max(maxLocal, Math.abs(m[axis]) * x + Math.abs(m[axis + 4]) * y +
          Math.abs(m[axis + 8]) * z + Math.abs(m[axis + 12]));
      this.boneMatrix.multiplyMatrices(world, mat);
      const e = this.boneMatrix.elements;
      // Arvo's fast AABB-by-matrix transform: exact bounds of all 8 transformed corners in 18 muls.
      const x00 = e[0] * bb.minX, x01 = e[0] * bb.maxX;
      const x10 = e[4] * bb.minY, x11 = e[4] * bb.maxY;
      const x20 = e[8] * bb.minZ, x21 = e[8] * bb.maxZ;
      const y00 = e[1] * bb.minX, y01 = e[1] * bb.maxX;
      const y10 = e[5] * bb.minY, y11 = e[5] * bb.maxY;
      const y20 = e[9] * bb.minZ, y21 = e[9] * bb.maxZ;
      const z00 = e[2] * bb.minX, z01 = e[2] * bb.maxX;
      const z10 = e[6] * bb.minY, z11 = e[6] * bb.maxY;
      const z20 = e[10] * bb.minZ, z21 = e[10] * bb.maxZ;
      const minX = (x00 < x01 ? x00 : x01) + (x10 < x11 ? x10 : x11) + (x20 < x21 ? x20 : x21) + e[12];
      const maxX = (x00 > x01 ? x00 : x01) + (x10 > x11 ? x10 : x11) + (x20 > x21 ? x20 : x21) + e[12];
      const minY = (y00 < y01 ? y00 : y01) + (y10 < y11 ? y10 : y11) + (y20 < y21 ? y20 : y21) + e[13];
      const maxY = (y00 > y01 ? y00 : y01) + (y10 > y11 ? y10 : y11) + (y20 > y21 ? y20 : y21) + e[13];
      const minZ = (z00 < z01 ? z00 : z01) + (z10 < z11 ? z10 : z11) + (z20 < z21 ? z20 : z21) + e[14];
      const maxZ = (z00 > z01 ? z00 : z01) + (z10 > z11 ? z10 : z11) + (z20 > z21 ? z20 : z21) + e[14];
      if (minX < this.conservativeBox.min.x) this.conservativeBox.min.x = minX;
      if (minY < this.conservativeBox.min.y) this.conservativeBox.min.y = minY;
      if (minZ < this.conservativeBox.min.z) this.conservativeBox.min.z = minZ;
      if (maxX > this.conservativeBox.max.x) this.conservativeBox.max.x = maxX;
      if (maxY > this.conservativeBox.max.y) this.conservativeBox.max.y = maxY;
      if (maxZ > this.conservativeBox.max.z) this.conservativeBox.max.z = maxZ;
    }
    // Allow for the weight-sum tolerance above and the final float32 write.
    const e = world.elements;
    const guard = maxLocal * 1.1e-6;
    this.conservativeBox.expandByVector(this.point.set(
      Math.abs(e[0]) + Math.abs(e[4]) + Math.abs(e[8]),
      Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]),
      Math.abs(e[2]) + Math.abs(e[6]) + Math.abs(e[10]),
    ).multiplyScalar(guard));
    this.conservativeWorld.copy(world);
    this.conservativeDirty = false;
    return this.conservativeBox;
  }
  get(): THREE.Box3 {
    if (!this.dirty && this.world.equals(this.mesh.matrixWorld)) return this.box;
    this.box.makeEmpty();
    const position = this.source.getAttribute('position'), indices = this.source.getAttribute('skinIndex'), weights = this.source.getAttribute('skinWeight');
    if (!position) return this.box;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      let px = 0, py = 0, pz = 0;
      let missing = !indices;
      for (let b = 0; indices && b < indices.itemSize; b++) {
        const weight = weights ? (b < weights.itemSize ? weights.getComponent(i, b) : 0) : b === 0 ? 1 : 0;
        if (weight === 0) continue;
        const m = this.matrices[indices.getComponent(i, b)]?.elements;
        if (!m || !Number.isFinite(weight)) { missing = true; break; }
        px += (m[0] * x + m[4] * y + m[8] * z + m[12]) * weight;
        py += (m[1] * x + m[5] * y + m[9] * z + m[13]) * weight;
        pz += (m[2] * x + m[6] * y + m[10] * z + m[14]) * weight;
      }
      if (missing || !Number.isFinite(px + py + pz)) { px = x; py = y; pz = z; }
      // Original skin wrote a Float32Array before Box3 read and world projection.
      this.point.set(Math.fround(px), Math.fround(py), Math.fround(pz)).applyMatrix4(this.mesh.matrixWorld);
      if (Number.isFinite(this.point.lengthSq())) this.box.expandByPoint(this.point);
    }
    this.world.copy(this.mesh.matrixWorld); this.dirty = false;
    return this.box;
  }
}
