import * as THREE from 'three';

const f = Math.fround;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const norm = (x: number, y: number, fallback: THREE.Vector2) => {
  const length2 = f(f(x * x) + f(y * y));
  return length2 > 1e-30
    ? new THREE.Vector2(f(x * f(1 / f(Math.sqrt(length2)))), f(y * f(1 / f(Math.sqrt(length2)))))
    : fallback.clone();
};

/** Native lineIntersection: bounded intersection, parallel/reversal blend and
 * segment-length-dependent miter cap. Inputs are the two negative side normals. */
export function graveTrailJoin(a: THREE.Vector2, b: THREE.Vector2, ratio: number): THREE.Vector2 {
  const slopeA = clamp(f(a.x / -a.y), -1e5, 1e5),
    slopeB = clamp(f(b.x / -b.y), -1e5, 1e5),
    interceptA = f(a.y - f(slopeA * a.x)),
    interceptB = f(b.y - f(slopeB * b.x));
  const point = a.clone();
  if (Math.abs(f(slopeA - slopeB)) >= 1e-5) {
    const x = f(f(interceptB - interceptA) / f(slopeA - slopeB)),
      y = f(f(slopeA * x) + interceptA),
      dx = f(a.x - b.x),
      dy = f(a.y - b.y),
      sx = f(a.x + b.x),
      sy = f(a.y + b.y),
      weight = Math.min(1, f(f(f(dx * dx) + f(dy * dy)) * 50), f(f(f(sx * sx) + f(sy * sy)) * 50));
    point.set(f(a.x + f(f(x - a.x) * weight)), f(a.y + f(f(y - a.y) * weight)));
  }
  const max = Math.max(1, f(3 * ratio));
  if (point.lengthSq() > max * max) point.normalize().multiplyScalar(max);
  return point;
}

/** StoreLineData, perspective view and open line only. Matrix inputs and arithmetic
 * retain native float32 order; zero-length head samples use the next valid ray. */
export function graveTrailLineData(points: readonly THREE.Vector3[], view: THREE.Matrix4, scale: number) {
  if (points.length < 2 || !Number.isFinite(scale) || scale <= 0)
    return { centers: [] as THREE.Vector3[], distances: [] as number[], ratios: [] as number[],
      normals: [] as THREE.Vector2[], joins: [] as THREE.Vector2[], total: 1e-6 };
  const e = view.elements.map(f),
    centers = points.map((p) => {
      const a = p.toArray().map(f);
      return new THREE.Vector3(
        ...([0, 1, 2].map((axis) =>
          f(f(f(a[1] * e[4 + axis]) + f(a[0] * e[axis])) + f(f(a[2] * e[8 + axis]) + e[12 + axis])),
        ) as [number, number, number]),
      );
    });
  const distances: number[] = [],
    ratios: number[] = [],
    normals: THREE.Vector2[] = [],
    joins: THREE.Vector2[] = [];
  let total = 0,
    last: THREE.Vector3 | undefined;
  for (let i = 0; i < centers.length; i++) {
    const at = Math.max(i, 1),
      t = centers[at - 1].clone().sub(centers[at]);
    t.set(f(t.x), f(t.y), f(t.z));
    const length = f(Math.sqrt(f(f(f(t.x * t.x) + f(t.y * t.y)) + f(t.z * t.z))));
    distances.push(i === 0 ? 0 : length);
    if (i) total = f(total + length);
    ratios.push(f(length / f(scale * 2)));
    const epsilon = centers.length > 2 ? 1e-5 : 1e-30;
    if (t.lengthSq() < epsilon) {
      if (at < centers.length - 1) t.copy(centers[at]).sub(centers[at + 1]);
      if (t.lengthSq() < epsilon) t.copy(last ?? new THREE.Vector3(1, 0, 0));
      else last = t.clone();
    } else last = t.clone();
    const p = centers[i],
      x = Math.sign(p.x || 1) * Math.max(Math.abs(p.x), 0.01),
      y = Math.sign(p.y || 1) * Math.max(Math.abs(p.y), 0.01),
      z = Math.sign(p.z || 1) * Math.max(Math.abs(p.z), 0.01);
    normals.push(norm(f(f(t.z * y) - f(t.y * z)), f(f(t.x * z) - f(t.z * x)), new THREE.Vector2()));
    if (i > 0 && length < f(scale * 2)) {
      const previous = normals[i - 1],
        current = normals[i],
        average = previous.clone().add(current).multiplyScalar(0.5),
        amount = f(Math.max(f(ratios[i] - 0.5), 0) * 2);
      const blend = (v: THREE.Vector2) =>
        norm(f(average.x + f(f(v.x - average.x) * amount)), f(average.y + f(f(v.y - average.y) * amount)), v);
      normals[i - 1] = blend(previous);
      normals[i] = blend(current);
    }
  }
  for (let i = 0; i < centers.length - 2; i++)
    joins.push(
      graveTrailJoin(
        normals[i + 1].clone().negate(),
        normals[i + 2].clone().negate(),
        clamp(ratios[i], 0, 1),
      ),
    );
  return { centers, distances, ratios, normals, joins, total: Math.max(total, 1e-6) };
}

/** Native paired vertices and index order; U runs from the head (0) to tail (1).
 * Native textureScale defaults are (1,1), so paired V values are 1 and 0. */
export function graveTrailRibbon(
  points: readonly THREE.Vector3[],
  view: THREE.Matrix4,
  inverseView: THREE.Matrix4,
  scale: number,
  width: number,
) {
  if (points.length < 2 || !Number.isFinite(width)) return { positions: [] as number[], uvs: [] as number[], indices: [] as number[] };
  const data = graveTrailLineData(points, view, scale),
    positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  let distance = 0;
  data.centers.forEach((center, i) => {
    distance = f(distance + data.distances[i]);
    const side =
      i > 0 && i < points.length - 1
        ? data.joins[i - 1]
        : data.normals[Math.min(i + 1, points.length - 1)].clone().negate();
    for (const sign of [-1, 1]) {
      const p = center.clone();
      p.x = f(p.x + f(sign * f(side.x * f(width * scale * 0.5))));
      p.y = f(p.y + f(sign * f(side.y * f(width * scale * 0.5))));
      p.applyMatrix4(inverseView);
      positions.push(p.x, p.y, p.z);
      uvs.push(f(distance / data.total), sign === -1 ? 1 : 0);
    }
    if (i) {
      const n = (i + 1) * 2;
      indices.push(n - 4, n - 2, n - 3, n - 3, n - 2, n - 1);
    }
  });
  if (!positions.every(n => Number.isFinite(f(n))) || !uvs.every(Number.isFinite))
    return { positions: [], uvs: [], indices: [] };
  return { positions, uvs, indices };
}
