// Unity 6000.0.24f1 native Perlin3D / CalculateNoiseJob<3,0,0>.
// Evidence and independent native outputs: docs/field-animation-check/mat002-noise-20261021/.
// 3D profiles were first validated on Mat_002; opt-in 2D evidence and native
// samples: work/native-field/coin-noise-20261025/ and tests/fixtures/native-coin-noise.json.
type ModuleData = Record<string, any>;
const f32 = Math.fround;
/** Native NoiseJob rotation and NoiseModule.UpdateSize consume the curl before
 * positionAmount. The archived Unity 6000.0.24f1 calls cover both operations. */
export function sourceNoiseAppearance(impulse: readonly number[], module: ModuleData, dt: number,
  size3D: boolean, rotation3D: boolean, rotation: number[], size: number[]) {
  if (!Number.isFinite(f32(dt)) || dt < 0) dt = 0;
  const angle=f32(f32(f32(dt)*f32(Math.PI/360))*module.rotationAmount.scalar), amount=f32(.5*module.sizeAmount.scalar);
  for (let i=0;i<3;i++) {
    rotation[i]=rotation3D || i===2 ? f32(impulse[i]*angle) : 0;
    size[i]=Math.max(0,f32(1+f32(impulse[size3D?i:0]*amount)));
  }
}
const permutation = [151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240, 21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88, 237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83, 111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216, 80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186, 3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58, 17, 182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129, 22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238, 210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184, 84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195, 78, 66, 215, 61, 156, 180];
const gradients = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
  [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1],
];
const diagonal = f32(1 / f32(Math.sqrt(2)));
const gradients2D = [[1, 0], [-1, 0], [0, 1], [0, -1],
  [diagonal, diagonal], [-diagonal, diagonal], [diagonal, -diagonal], [-diagonal, -diagonal]];
const constant = (curve: ModuleData | undefined, value?: number) =>
  curve?.minMaxState === 0 && Number.isFinite(curve.scalar) && (value === undefined || curve.scalar === value);

export function supportsSourceNoise(module: ModuleData | undefined, allow2D = false, allow1D = false,
  allowConstantAxesAndScroll = false, allowSizeAndRotation = false): boolean {
  const extended = allowConstantAxesAndScroll && (module?.quality === 1 || module?.quality === 2 || (allow1D && module?.quality === 0));
  return Boolean(module && (module.quality === 2 || (allow2D && module.quality === 1) || (allow1D && module.quality === 0)) && module.octaves === 1 &&
    (!module.separateAxes || (extended && constant(module.strengthY) && constant(module.strengthZ))) &&
    !module.remapEnabled && constant(module.scrollSpeed, extended ? undefined : 0) && constant(module.rotationAmount, allowSizeAndRotation ? undefined : 0) &&
    constant(module.sizeAmount, allowSizeAndRotation ? undefined : 0) && constant(module.strength) && constant(module.positionAmount) &&
    Number.isFinite(module.frequency) && module.frequency > 0);
}

// ClampVelocityModule::Update skips limiting when dampen <= 0, then skips
// dragging when the constant drag scalar is zero. This is NOT general support.
export function sourceClampIsNoop(module: ModuleData | undefined): boolean {
  return Boolean(module && Number.isFinite(module.dampen) && module.dampen <= 0 && constant(module.drag, 0));
}

export function sourceNoiseOffsets(seed: number): [number, number, number] {
  const a = seed ^ (seed << 11),
    s1 = (Math.imul(seed, 0x6c078965) + 1) | 0,
    b = s1 ^ (s1 << 11),
    s2 = (Math.imul(s1, 0x6c078965) + 1) | 0,
    s3 = (Math.imul(s2, 0x6c078965) + 1) | 0,
    x = (((s3 >>> 11) ^ a) >>> 8) ^ s3 ^ a,
    y = (((x >>> 11) ^ b) >>> 8) ^ x ^ b,
    c = s2 ^ (s2 << 11),
    coordZ = ((((y >>> 11) ^ c) >>> 8) ^ y) ^ c,
    scale = f32(1 / 8388607);
  return [f32((x & 0x7fffff) * scale), f32((y & 0x7fffff) * scale), f32((coordZ & 0x7fffff) * scale)];
}

function fade(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}
function fadeDerivative(t: number) {
  return 30 * t * t * (t * (t - 2) + 1);
}

// Analytic x/y derivatives, including frequency by the chain rule. No finite
// differences. Lattice/gradient tables are extracted from the original binary.
export function sourcePerlinDerivatives(x: number, y: number, coordZ: number, frequency: number, out: number[]) {
  x = f32(x * frequency); y = f32(y * frequency); coordZ = f32(coordZ * frequency);
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(coordZ);
  x -= ix; y -= iy; coordZ -= iz;
  const u = fade(x), v = fade(y), w = fade(coordZ), du = fadeDerivative(x), dv = fadeDerivative(y);
  let dx = 0, dy = 0;
  for (let kz = 0; kz < 2; kz++)
    for (let ky = 0; ky < 2; ky++)
      for (let kx = 0; kx < 2; kx++) {
        const a = permutation[(ix + kx) & 255],
          b = permutation[(a + iy + ky) & 255],
          hash = permutation[(b + iz + kz) & 255],
          g = gradients[hash & 15],
          dot = g[0] * (x - kx) + g[1] * (y - ky) + g[2] * (coordZ - kz),
          wx = kx ? u : 1 - u, wy = ky ? v : 1 - v, wz = kz ? w : 1 - w;
        dx += ((kx ? du : -du) * dot + wx * g[0]) * wy * wz;
        dy += ((ky ? dv : -dv) * dot + wy * g[1]) * wx * wz;
      }
  out[0] = f32(dx * frequency);
  out[1] = f32(dy * frequency);
}

/** Native Perlin2D: normalized eight-gradient lattice and sqrt(2) derivative scale. */
export function sourcePerlin2DDerivatives(x: number, y: number, frequency: number, out: number[]) {
  x = f32(x * frequency); y = f32(y * frequency);
  const ix = Math.floor(x), iy = Math.floor(y);
  x -= ix; y -= iy;
  const u = fade(x), v = fade(y), du = fadeDerivative(x), dv = fadeDerivative(y);
  let dx = 0, dy = 0;
  for (let ky = 0; ky < 2; ky++) for (let kx = 0; kx < 2; kx++) {
    const hash = permutation[(permutation[(ix + kx) & 255] + iy + ky) & 255],
      g = gradients2D[hash & 7], dot = g[0] * (x - kx) + g[1] * (y - ky),
      wx = kx ? u : 1 - u, wy = ky ? v : 1 - v;
    dx += ((kx ? du : -du) * dot + wx * g[0]) * wy;
    dy += ((ky ? dv : -dv) * dot + wy * g[1]) * wx;
  }
  const scale = f32(f32(Math.sqrt(2)) * frequency);
  out[0] = f32(dx * scale); out[1] = f32(dy * scale);
}

/** Native Perlin1D 0x1812a0150: +/-1 gradients, first derivative * 2f,
 * second derivative lane zero. Independently executed 100 native lanes in
 * work/native-field/twenty-eight-fix-20261028/cards/native-noise-1d.json. */
export function sourcePerlin1DDerivatives(x: number, frequency: number, out: number[]) {
  x = f32(x * frequency);
  const ix = Math.floor(x), t = f32(x - ix),
    a = permutation[ix & 255] & 1 ? -1 : 1,
    b = permutation[(ix + 1) & 255] & 1 ? -1 : 1,
    t2 = f32(t * t), t3 = f32(t2 * t),
    u = f32(t3 * f32(f32(f32(f32(6 * t) - 15) * t) + 10)),
    du = f32(f32(f32(30 * t) * t) * f32(f32(f32(t - 2) * t) + 1)),
    difference = f32(f32(b * f32(t - 1)) - f32(a * t)),
    derivative = f32(f32(f32(difference * du) + a) + f32(u * (b - a)));
  out[0] = f32(f32(2 * frequency) * derivative); out[1] = 0;
}

export function sourceParticleCurl(
  x: number, y: number, coordZ: number, module: ModuleData, offsets: readonly number[], out: number[], scroll = 0, impulse?: number[],
) {
  const frequency = f32(Math.max(module.frequency, 1e-6)),
    scale = f32(module.strength.scalar * (module.damping ? f32(1 / frequency) : 1));
  x = f32(f32(x) + f32(offsets[0] * 100));
  y = f32(f32(y) + f32(offsets[1] * 100));
  coordZ = f32(f32(coordZ) + f32(offsets[2] * 100));
  const medium = module.quality === 1;
  const low = module.quality === 0;
  if (low) sourcePerlin1DDerivatives(f32(coordZ + scroll), frequency, out);
  else if (medium) sourcePerlin2DDerivatives(coordZ, f32(y + scroll), frequency, out);
  else sourcePerlinDerivatives(coordZ, y, f32(x + scroll), frequency, out);
  const ax = out[0], ay = out[1];
  if (low) sourcePerlin1DDerivatives(f32(f32(x + 100) + scroll), frequency, out);
  else if (medium) sourcePerlin2DDerivatives(f32(x + 100), f32(coordZ + scroll), frequency, out);
  else sourcePerlinDerivatives(f32(x + 100), coordZ, f32(y + scroll), frequency, out);
  const bx = out[0], by = out[1];
  if (low) sourcePerlin1DDerivatives(f32(y + scroll), frequency, out);
  else if (medium) sourcePerlin2DDerivatives(y, f32(f32(x + 100) + scroll), frequency, out);
  else sourcePerlinDerivatives(y, f32(x + 100), f32(coordZ + scroll), frequency, out);
  const cx = out[0], cy = out[1], amount = module.positionAmount.scalar;
  const rawX = f32(f32(cx-by)*scale);
  out[0] = f32(rawX * amount);
  const axisScale = (strength: number) => f32(strength * (module.damping ? f32(1 / frequency) : 1));
  const rawY = f32(f32(ax-cy)*(module.separateAxes ? axisScale(module.strengthY.scalar) : scale)),
    rawZ = f32(f32(bx-ay)*(module.separateAxes ? axisScale(module.strengthZ.scalar) : scale));
  out[1] = f32(rawY * amount); out[2] = f32(rawZ * amount);
  if (impulse) { impulse[0]=rawX; impulse[1]=rawY; impulse[2]=rawZ; }
}
