type RecordData = Record<string, any>;

// Preserve THREE.MathUtils.lerp's evaluation order.
function lerp(x: number, y: number, t: number): number {
  return (1 - t) * x + t * y;
}

export function sourceAnimationCurve(keys: RecordData[], time: number): number {
  if (!keys?.length) return 0;
  if (time <= keys[0].time) return keys[0].value;
  for (let i = 1; i < keys.length; i++)
    if (time <= keys[i].time) {
      const a = keys[i - 1],
        b = keys[i],
        span = b.time - a.time;
      if (
        a.outSlope === null ||
        !Number.isFinite(a.outSlope) ||
        b.inSlope === null ||
        !Number.isFinite(b.inSlope) ||
        span <= 0
      )
        return a.value;
      const u = (time - a.time) / span,
        u2 = u * u,
        u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * a.value +
        (u3 - 2 * u2 + u) * span * a.outSlope +
        (-2 * u3 + 3 * u2) * b.value +
        (u3 - u2) * span * b.inSlope
      );
    }
  return keys[keys.length - 1].value;
}
const curve = sourceAnimationCurve;
export function sourceParticleCurve(data: RecordData | undefined, time: number, random: number): number {
  if (!data) return 0;
  switch (data.minMaxState) {
    case 1:
      return curve(data.maxCurve.m_Curve, time) * data.scalar;
    case 2:
      return lerp(
        curve(data.minCurve.m_Curve, time) * data.minScalar,
        curve(data.maxCurve.m_Curve, time) * data.scalar,
        random,
      );
    case 3:
      return lerp(data.minScalar, data.scalar, random);
    default:
      return data.scalar;
  }
}
