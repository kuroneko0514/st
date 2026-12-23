/** Unity packs non-position/normal/tangent/color streams consecutively into
 * TEXCOORD vectors, including a vector that crosses a register boundary.
 * Source: UnityCsReference RendererModuleUI vertexStreamTexCoordChannels. */
export function sourceParticleTexcoordLayout(streams: number[], aliasMissing = false, disabledSheetUV2 = false, disabledNoise = false, worldCenter = false): string[][] {
  const components: string[] = [];
  for (const stream of streams) {
    if (!Number.isInteger(stream) || stream < 0) throw Error('Invalid particle vertex stream ' + stream);
    if (stream < 4) continue;
    if (stream === 4) components.push('nativeUv.x', 'nativeUv.y');
    else if (stream === 5 && disabledSheetUV2) components.push('nativeUv.x', 'nativeUv.y');
    else if (stream === 9)
      components.push('0.0'); // Disabled Texture Sheet module: AnimFrame=0.
    else if (stream === 10 && worldCenter) components.push('particleCenter.x','particleCenter.y','particleCenter.z');
    // ParticleSystemVertexStream.Velocity is a world-space float3 (Unity API).
    else if (stream === 19 && worldCenter) components.push('particleVelocity.x','particleVelocity.y','particleVelocity.z');
    else if (stream === 21) components.push('particleAgePercent');
    else if (stream === 23) components.push('particleStableRandom.x');
    else if (stream === 24) components.push('particleStableRandom.x', 'particleStableRandom.y');
    else if (stream === 40 && disabledNoise) components.push('0.0', '0.0'); // NoiseSumXY, with the source Noise module disabled.
    else if (stream >= 31 && stream <= 38) {
      const channel = stream < 35 ? 1 : 2,
        width = ((stream - 31) % 4) + 1;
      for (let c = 0; c < width; c++) components.push(`particleCustom${channel}.${'xyzw'[c]}`);
    } else throw Error(`Unadapted source particle vertex stream ${stream}`);
  }
  if (streams.filter(stream => stream >= 4)[0] !== 4 || components.length > 12)
    throw Error('Unadapted source particle TEXCOORD layout');
  const registers = Array.from({ length: 3 }, (_, slot) => components.slice(slot * 4, slot * 4 + 4));
  if (aliasMissing)
    for (let i = 1; i < registers.length; i++) if (!registers[i].length) registers[i] = registers[i - 1];
  return registers.map(r => Array.from({ length: 4 }, (_, c) => r[c] ?? (aliasMissing && c === 3 ? '1.0' : '0.0')));
}
