import { Group } from 'three';

interface SourceVector3 {
  x: number;
  y: number;
  z: number;
}

export interface SourceHierarchyNode {
  /** Serialized file / signed decimal pathID. Keep the ID as a string. */
  id: string;
  transform: string;
  parent: string | null;
  name: string;
  position: SourceVector3;
  rotation: SourceVector3 & { w: number };
  scale: SourceVector3;
  active_self: boolean;
}

/** Install source GameObjects by identity. Display paths may repeat. Local TRS
 * stays in Unity coordinates; the consuming scene owns its conversion boundary.
 * This builds transforms only, not meshes, materials or component behaviours. */
export function createSourceHierarchy(source: { source_sha256: string; nodes: SourceHierarchyNode[] }) {
  const { source_sha256: digest, nodes } = source;
  if (!/^[0-9a-f]{64}$/.test(digest)) throw new Error('Invalid source hierarchy content identity');
  const records = new Map<string, SourceHierarchyNode>();
  for (const node of nodes) {
    if (!node?.position || !node.rotation || !node.scale) throw new Error('Missing source node transform');
    if (!/^.+\/-?\d+$/.test(node.id) || records.has(node.id))
      throw new Error(`Invalid or duplicate source node identity: ${node.id}`);
    const values = [
      node.position.x,
      node.position.y,
      node.position.z,
      node.rotation.x,
      node.rotation.y,
      node.rotation.z,
      node.rotation.w,
      node.scale.x,
      node.scale.y,
      node.scale.z,
    ];
    if (
      !values.every(value => Number.isFinite(value) && Number.isFinite(Math.fround(value))) ||
      Math.fround(Math.hypot(node.rotation.x, node.rotation.y, node.rotation.z, node.rotation.w)) === 0
    )
      throw new Error(`Invalid source node transform: ${node.id}`);
    records.set(node.id, node);
  }
  // Check the entire graph before adding objects to the returned scene group.
  const checked = new Set<string>();
  for (const node of nodes) {
    const chain = new Set<string>();
    let cursor: string | null = node.id;
    while (cursor !== null && !checked.has(cursor)) {
      if (chain.has(cursor)) throw new Error(`Cyclic source hierarchy: ${cursor}`);
      chain.add(cursor);
      const record = records.get(cursor);
      if (!record) throw new Error(`Missing source parent: ${cursor}`);
      cursor = record.parent;
    }
    for (const id of chain) checked.add(id);
  }
  const group = new Group();
  const objects = new Map<string, Group>();
  for (const node of nodes) {
    const object = new Group();
    object.name = node.name;
    object.position.set(node.position.x, node.position.y, node.position.z);
    object.quaternion.set(node.rotation.x, node.rotation.y, node.rotation.z, node.rotation.w);
    // Keep unit quaternions at their exported Float32 precision.
    if (Math.abs(object.quaternion.lengthSq() - 1) > 1e-6) object.quaternion.normalize();
    object.scale.set(node.scale.x, node.scale.y, node.scale.z);
    object.visible = node.active_self;
    object.userData.isUnityNode = true;
    object.userData.sourceObjectId = `${digest}/${node.id}`;
    object.userData.sourceTransformId = `${digest}/${node.transform}`;
    object.userData.originalRestPose = {
      p: object.position.clone(),
      q: object.quaternion.clone(),
      s: object.scale.clone(),
    };
    objects.set(object.userData.sourceObjectId, object);
  }
  for (const node of nodes) {
    const object = objects.get(`${digest}/${node.id}`)!;
    const parent = node.parent === null ? group : objects.get(`${digest}/${node.parent}`)!;
    parent.add(object);
  }
  return { group, objects };
}
