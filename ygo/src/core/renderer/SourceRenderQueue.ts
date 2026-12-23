import type * as THREE from 'three';

/** Preserve the serialized material queue on single-queue renderers. */
export function applySourceRenderQueue(mesh: THREE.Mesh): void {
  const queues = ([] as THREE.Material[]).concat(mesh.material).map(material =>
    (material.userData.sourceRule as {render_queue?:number} | undefined)?.render_queue);
  delete mesh.userData.unadaptedSourceRenderQueues;
  if (!Number.isFinite(mesh.renderOrder)) mesh.renderOrder = 0;
  if (queues.length && Number.isFinite(queues[0]) && queues.every(queue => queue === queues[0]))
    mesh.renderOrder = queues[0]!;
  else if (queues.some(queue => queue !== undefined))
    mesh.userData.unadaptedSourceRenderQueues = queues;
}
