import * as THREE from 'three';

function queueOf(material: THREE.Material): number | undefined {
  return material.userData.sourceRule?.render_queue;
}

/** Preserve the serialized material queue on single-queue renderers. */
export function applySourceRenderQueue(mesh: THREE.Mesh): void {
  const queues = ([] as THREE.Material[]).concat(mesh.material).map(queueOf);
  delete mesh.userData.unadaptedSourceRenderQueues;
  if (!Number.isFinite(mesh.renderOrder)) mesh.renderOrder = 0;
  if (queues.length && Number.isFinite(queues[0]) && queues.every(queue => queue === queues[0]))
    mesh.renderOrder = queues[0]!;
  else if (queues.some(queue => queue !== undefined))
    mesh.userData.unadaptedSourceRenderQueues = queues;
}

// Views borrow GPU buffers. Keep them alive for the lifetime of the cached source
// geometry, including when two active halves share the same asset.
const views = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();

function groupView(source: THREE.BufferGeometry, index: number): THREE.BufferGeometry {
  let cache = views.get(source);
  if (!cache) {
    cache = new Map();
    views.set(source, cache);
    function release() {
      source.removeEventListener('dispose', release);
      views.delete(source);
      for (const view of cache!.values()) view.dispose();
    }
    source.addEventListener('dispose', release);
  }
  const cached = cache.get(index);
  if (cached) return cached;
  const group = source.groups[index];
  const view = new THREE.BufferGeometry();
  view.setIndex(source.index);
  for (const [key, attribute] of Object.entries(source.attributes)) view.setAttribute(key, attribute);
  const start = Math.max(group.start, source.drawRange.start);
  const end = Math.min(group.start + group.count, source.drawRange.start + source.drawRange.count);
  view.setDrawRange(start, Math.max(0, end - start));
  view.addGroup(start, view.drawRange.count, 0);
  cache.set(index, view);
  return view;
}

/** Called on a newly loaded field visual before traversal and skeleton binding.
 * One draw per original group, with the same cloned materials used by the Animator. */
export function assignFieldGroups(visual: THREE.Object3D, materials: THREE.Material[]): void {
  const mesh = visual.children[0] as THREE.Mesh;
  const first = materials[0];
  if (materials.every(m => queueOf(m) === queueOf(first) && m.transparent === first.transparent)) {
    mesh.material = materials;
    return;
  }
  const source = mesh.geometry;
  if (!source.groups.length) throw new Error(`Missing material groups in ${visual.name}`);
  source.groups.forEach((group, index) => {
    const material = materials[group.materialIndex ?? 0];
    if (!material) throw new Error(`Missing material slot ${group.materialIndex} in ${visual.name}`);
    const geometry = groupView(source, index);
    if (index === 0) {
      mesh.geometry = geometry;
      mesh.material = material;
    } else {
      const part = mesh instanceof THREE.SkinnedMesh
        ? new THREE.SkinnedMesh(geometry, material) : new THREE.Mesh(geometry, material);
      part.frustumCulled = mesh.frustumCulled;
      visual.add(part);
    }
  });
}
