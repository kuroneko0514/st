import type * as THREE from 'three';

export interface SourceHierarchyNode {
  name: string;
  path?: string;
  source_object_id?: string;
  parent_source_object_id?: string | null;
}

/** Serialized object IDs distinguish siblings with identical names and paths. */
export function assembleSourceFieldHierarchy(
  nodes: SourceHierarchyNode[], objects: THREE.Object3D[], group: THREE.Object3D,
): { byId: Map<string, THREE.Object3D>; byPath: Map<string, THREE.Object3D> } {
  if (nodes.length !== objects.length) throw new Error('Source hierarchy object count differs');
  const byId = new Map<string, THREE.Object3D>(), byPath = new Map<string, THREE.Object3D>();
  const duplicatePaths = new Set<string>();
  const ancestors = new Set<THREE.Object3D>();
  for (let node: THREE.Object3D | null = group; node; node = node.parent) {
    if (ancestors.has(node)) throw new Error('Source hierarchy contains a parent cycle');
    ancestors.add(node);
  }
  const unique = new Set<THREE.Object3D>();
  for (let i = 0; i < nodes.length; i++) {
    const object = objects[i];
    if (!nodes[i] || !object || unique.has(object)) throw new Error('Missing or duplicate source object at ' + i);
    if (ancestors.has(object)) throw new Error('Source hierarchy contains a parent cycle');
    unique.add(object);
  }
  const identity = nodes.some(node => node.source_object_id !== undefined);
  nodes.forEach((node, index) => {
    const path = node.path ?? node.name;
    if (byPath.has(path)) duplicatePaths.add(path);
    else byPath.set(path, objects[index]);
    if (identity) {
      if (!node.source_object_id || byId.has(node.source_object_id)) throw new Error('Missing or duplicate source node ID');
      if (node.parent_source_object_id === undefined || node.parent_source_object_id === '') throw new Error('Missing source parent ID');
      byId.set(node.source_object_id, objects[index]);
    }
  });
  if (!identity && duplicatePaths.size) throw new Error('Duplicate field paths require original object IDs');
  for (const path of duplicatePaths) byPath.delete(path);
  const parents = nodes.map(node => {
    const parentKey = identity ? node.parent_source_object_id : (node.path ?? node.name).split('/').slice(0, -1).join('/');
    const parent = parentKey ? (identity ? byId : byPath).get(parentKey) : undefined;
    if (parentKey && !parent) throw new Error(`Missing source hierarchy parent: ${parentKey}`);
    return parent ?? group;
  });
  const parentOf = new Map(objects.map((object, index) => [object, parents[index]]));
  const checked = new Set<THREE.Object3D>();
  for (const object of objects) {
    const seen = new Set<THREE.Object3D>();
    for (let current: THREE.Object3D | undefined = object; current && current !== group && !checked.has(current); current = parentOf.get(current)) {
      if (seen.has(current)) throw new Error('Source hierarchy contains a parent cycle');
      seen.add(current);
    }
    for (const item of seen) checked.add(item);
  }
  if (identity) for (const [id, object] of byId) object.userData.sourceObjectId = id;
  objects.forEach((object, index) => parents[index].add(object));
  return { byId, byPath };
}
