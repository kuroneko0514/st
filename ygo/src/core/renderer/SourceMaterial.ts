import * as THREE from 'three';
import { sourceFogMaterial } from './SourceFogMaterial';
import { sourceFieldMaterial } from './SourceFieldMaterial';
import { sourceGraveMaterial } from './SourceGraveMaterial';
import type { SourceGraveMaterialContext } from './SourceGraveMaterial';
import { sourceNativeFieldMaterial } from './SourceNativeFieldMaterial';
import type { NativeFieldBinding } from './SourceNativeFieldMaterial';

export interface SourceMaterialRule {
  native_field?: NativeFieldBinding;
  render_queue?: number;
  material_name: string;
  shader: string;
  main_texture: string | null;
  unlit?: boolean;
  uv_scale: [number, number];
  uv_offset: [number, number];
  alpha_cutoff: number;
  roughness: number;
  metalness: number;
  floats: Record<string, number>;
  colors: Record<string, number[]>;
  property_hashes: Record<string, string>;
  textures: Record<string, { texture: string; scale: [number, number]; offset: [number, number] }>;
  render_state: { src: number; dst: number; srcAlpha: number; dstAlpha: number; zWrite: number; cull: number };
}

const factors: Record<number, THREE.BlendingSrcFactor | THREE.BlendingDstFactor> = {
  0: THREE.ZeroFactor,
  1: THREE.OneFactor,
  2: THREE.DstColorFactor,
  3: THREE.SrcColorFactor,
  4: THREE.OneMinusDstColorFactor,
  5: THREE.SrcAlphaFactor,
  6: THREE.OneMinusSrcColorFactor,
  7: THREE.DstAlphaFactor,
  8: THREE.OneMinusDstAlphaFactor,
  9: THREE.SrcAlphaSaturateFactor,
  10: THREE.OneMinusSrcAlphaFactor,
};

function colorComponents(value: number[]) {
  return [0, 1, 2, 3].map(i => Number.isFinite(value[i]) ? value[i] : 1);
}

function isDepthMask(shader: string) {
  return shader === 'Shader Graphs/fxs_Mat034_DepthMask01' || shader === 'Shader Graphs/fxs_BG_DepthMask01';
}

const grass = 'Shader Graphs/fxs_mat034_UnlitReceiveShadow_alpha';
const net = 'Shader Graphs/fxs_Mat046_net';
const crystal = 'Shader Graphs/fxs_MAt042_Crystal';
const ripple = 'Shader Graphs/fxs_mat022_lipple';
const parallax = 'Shader Graphs/fxs_Mat025_parallax';
const rainbow = 'Shader Graphs/fxs_BG_Mat026_Rainbow_alpha';
const nonDiffuseColors = new Set([grass, net, crystal, 'Shader Graphs/fxs_Mat040_base']);
type MapEntry = SourceMaterialRule['textures'][string];

/** Only used when the native program is unavailable. Keep the source rules intact. */
export function fallbackMaps(rule: SourceMaterialRule, rules: Record<string, SourceMaterialRule>) {
  const slots = rule.textures;
  let map: MapEntry | undefined = rule.main_texture
    ? { texture: rule.main_texture, scale: rule.uv_scale, offset: rule.uv_offset }
    : undefined;
  let alphaMap: MapEntry | undefined;
  switch (rule.shader) {
    case 'Shader Graphs/fxs_Mat038_monitor':
      map ??= slots._Texture2D_Main;
      break;
    case crystal:
      // Crystal01 has no saved texture. Crystal02 in this same half supplies the atlas.
      map ??= slots._Texture2D ?? Object.values(rules).find(other =>
        other.shader === crystal && other.textures._Texture2D)?.textures._Texture2D;
      break;
    case ripple:
      map ??= slots._SampleTexture2D_679d6f26cedf4d9d933f7fbf8c805586_Texture_1_Texture2D;
      alphaMap = slots.Texture2D_688ebad276e84f37bbd838656f3b7089;
      break;
    case parallax:
      map ??= slots.Texture2D_e75a6433b8904d67b19eae1a80790f56;
      break;
    case rainbow:
      map ??= slots._Flow_Gradation;
      alphaMap = slots._Alpha_Mask;
      break;
    default:
      return { map };
  }
  if (!map || ((rule.shader === ripple || rule.shader === rainbow) && !alphaMap))
    throw new Error(`Missing fallback texture for ${rule.material_name} (${rule.shader})`);
  return { map, alphaMap };
}

/** Configure the actual draw material after cloning (Three does not clone compile hooks). */
export function bindFieldVertexInputs(geometry: THREE.BufferGeometry, material: THREE.Material): void {
  const color = geometry.getAttribute('color');
  const rule = material.userData.sourceRule as SourceMaterialRule | undefined;
  if (!(material instanceof THREE.MeshBasicMaterial) || !rule) {
    if (color) material.vertexColors = !rule || !nonDiffuseColors.has(rule.shader);
    return;
  }
  // Mat040 COLOR.r drives displacement. Net opacity comes from the texture.
  material.vertexColors = !!color && !nonDiffuseColors.has(rule.shader);
  if (rule.shader === grass && color) {
    const shade = new THREE.Color().fromArray(rule.colors._ShadeColor);
    material.customProgramCacheKey = () => 'field-grass-shade-g';
    material.onBeforeCompile = shader => {
      shader.uniforms.fieldShade = { value: shade };
      shader.vertexShader = 'attribute vec4 nativeColor; varying float fieldWeight;\n' +
        shader.vertexShader.replace('#include <color_vertex>', 'fieldWeight = nativeColor.g;');
      shader.fragmentShader = 'uniform vec3 fieldShade; varying float fieldWeight;\n' +
        shader.fragmentShader.replace('#include <color_fragment>',
          'diffuseColor.rgb *= mix(vec3(1.0), fieldShade, fieldWeight);');
    };
  }
  if (rule.shader === crystal && !geometry.hasAttribute('uv')) {
    // Both crystal meshes lack UV0. Project along the two largest local axes
    // until the authored TEXCOORD1 path is available.
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const size = bounds.getSize(new THREE.Vector3());
    const [u, v] = (['x', 'y', 'z'] as const).slice().sort((a, b) => size[b] - size[a]);
    const position = geometry.getAttribute('position');
    const uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).sub(bounds.min);
      uv.setXY(i, point[u] / (size[u] || 1), point[v] / (size[v] || 1));
    }
    geometry.setAttribute('uv', uv);
  }
}

function fallbackColor({ shader, colors }: SourceMaterialRule): number[] {
  // Crystal's _Color is an unused magenta property. Its forward pass is opaque.
  if (shader === crystal) return [1, 1, 1, 1];
  if (shader === ripple) return colors.Color_1;
  if (shader === parallax) return colors.Color_1529d112b9bd4b5b985152813bf6ce22;
  return colors._BaseColor ?? colors._Color ?? colors._Base_Color ?? colors._Color01 ?? [1, 1, 1, 1];
}

function fallbackAlphaTest(rule: SourceMaterialRule): number {
  const f = rule.floats;
  if (rule.shader === net) {
    // Source clips saturate(2 * texel.a - 0.217638) against _Alphaclip.
    return ((f._Alphaclip ?? 0.5) + 0.217638) / 2;
  }
  if (f._AlphaClip === 1 && (f._UseAlpha === undefined || f._UseAlpha === 1) &&
      Number.isFinite(f._AlphaClipping)) return f._AlphaClipping;
  return rule.alpha_cutoff;
}

export function sourceMaterial(
  rule: SourceMaterialRule,
  texture: THREE.Texture | null,
  textures: Record<string, THREE.Texture> = {},
  grave?: SourceGraveMaterialContext,
): THREE.Material {
  if (grave) return sourceGraveMaterial(rule, textures, grave);
  const field = sourceNativeFieldMaterial(rule, textures) ?? (Object.keys(textures).length ? sourceFieldMaterial(rule, textures) : null);
  const fog = field ?? sourceFogMaterial(rule, texture);
  if (fog) {
    fog.name = rule.material_name;
    fog.userData.sourceRule = rule;
    if (rule.render_queue !== undefined) fog.transparent = rule.render_queue > 2500;
    if (field) {
      const state = rule.render_state;
      fog.blending = THREE.CustomBlending;
      fog.blendSrc = (factors[state.src] ?? THREE.SrcAlphaFactor) as THREE.BlendingSrcFactor;
      fog.blendDst = (factors[state.dst] ?? THREE.OneMinusSrcAlphaFactor) as THREE.BlendingDstFactor;
      fog.blendSrcAlpha = (factors[state.srcAlpha] ?? THREE.OneFactor) as THREE.BlendingSrcFactor;
      fog.blendDstAlpha = (factors[state.dstAlpha] ?? THREE.OneMinusSrcAlphaFactor) as THREE.BlendingDstFactor;
      // Unity RGB-only ColorMask preserves destination alpha. Separate alpha
      // blending expresses this without changing the source pixel program.
      if (fog.userData.sourceColorMask === 14) {
        fog.blendSrcAlpha = THREE.ZeroFactor;
        fog.blendDstAlpha = THREE.OneFactor;
      }
    }
    if (isDepthMask(rule.shader)) {
      fog.colorWrite = false;
      fog.depthTest = fog.depthWrite = true;
    }
    return fog;
  }
  const color = colorComponents(fallbackColor(rule));
  const state = rule.render_state;
  const transparent = rule.render_queue !== undefined ? rule.render_queue > 2500 : !(state.src === 1 && state.dst === 0);
  const parameters: THREE.MeshBasicMaterialParameters = {
    map: texture,
    color: new THREE.Color(color[0], color[1], color[2]),
    opacity: rule.shader === net || rule.shader === ripple ? 1 : color[3],
    transparent,
    depthWrite: state.zWrite !== 0,
    side: state.cull === 0 ? THREE.DoubleSide : state.cull === 1 ? THREE.BackSide : THREE.FrontSide,
    alphaTest: fallbackAlphaTest(rule),
  };
  const unlit = rule.unlit || /unlit|VFX_Shader/i.test(rule.shader);
  const material = unlit
    ? new THREE.MeshBasicMaterial(parameters)
    : new THREE.MeshStandardMaterial({ ...parameters, roughness: rule.roughness, metalness: rule.metalness });
  // These two variants use a zero-alpha 16x16 texture and still write Z.
  if (isDepthMask(rule.shader)) {
    material.colorWrite = false;
    material.depthWrite = true;
    material.depthTest = true;
  }
  if (!(state.src === 1 && state.dst === 0)) {
    material.blending = THREE.CustomBlending;
    material.blendSrc = (factors[state.src] ?? THREE.SrcAlphaFactor) as THREE.BlendingSrcFactor;
    material.blendDst = (factors[state.dst] ?? THREE.OneMinusSrcAlphaFactor) as THREE.BlendingDstFactor;
    material.blendSrcAlpha = (factors[state.srcAlpha] ?? THREE.OneFactor) as THREE.BlendingSrcFactor;
    material.blendDstAlpha = (factors[state.dstAlpha] ?? THREE.OneMinusSrcAlphaFactor) as THREE.BlendingDstFactor;
  }
  material.name = rule.material_name;
  material.userData.sourceRule = rule;
  return material;
}

/** RendererMaterial bindings encode CRC28 plus component flags, rather than
 * CRC32 of a 'material._Property' string. See AssetRipper CustomCurveResolver. */
export function bindMaterialProperties(object: THREE.Object3D, materials: THREE.Material[]): void {
  const setters = new Map<number, (value: number) => void>();
  const defaults = new Map<number, () => void>();
  for (const material of materials) {
    const source = material.userData.sourceRule as SourceMaterialRule | undefined;
    if (!source) continue;
    const values = { ...source.floats };
    const colors = Object.fromEntries(Object.entries(source.colors).map(([key, value]) => [key, colorComponents(value)]));
    material.userData.sourceValues = values;
    for (const [hash, property] of Object.entries(source.property_hashes)) {
      const crc = Number(hash);
      const width = material.userData.sourcePropertyWidths?.[property] as number | undefined;
      const update = (vector: boolean) => {
        if (width !== undefined && (width === 1) === vector) return;
        const shader = material as THREE.ShaderMaterial;
        const uniform = material.userData.sourcePropertyUniforms?.[property];
        if (uniform && shader.uniforms?.[uniform]) {
          const slot = shader.uniforms[uniform];
          const expectsScalar = width === undefined ? typeof slot.value === 'number' : width === 1;
          if (!vector && expectsScalar) slot.value = values[property];
          if (vector && !expectsScalar) slot.value.fromArray(colors[property]);
        }
        if (!vector && property === '_Speed' && shader.uniforms?.sourceSpeed) shader.uniforms.sourceSpeed.value = values[property];
        if (vector && property === '_Color01' && shader.uniforms?.sourceColor)
          shader.uniforms.sourceColor.value.fromArray(colors[property]);
        if (!vector && (property === '_Alpha' || property === '_Animation_Alpha')) material.opacity = values[property];
        if (vector && ['_Color', '_BaseColor', '_Base_Color'].includes(property)) {
          if (material instanceof THREE.MeshBasicMaterial && source.shader === crystal) return;
          const color = colors[property];
          const colored = material as THREE.MeshBasicMaterial;
          colored.color?.setRGB(color[0], color[1], color[2]);
          material.opacity = source.shader === net ? 1 : color[3];
        }
      };
      if (property in values) {
        const attribute = (crc | 0x80000000) >>> 0;
        const previous = setters.get(attribute);
        setters.set(attribute, value => {
          if (!Number.isFinite(value)) return;
          previous?.(value);
          values[property] = value;
          update(false);
        });
        const previousDefault = defaults.get(attribute);
        defaults.set(attribute, () => { previousDefault?.(); values[property] = source.floats[property]; update(false); });
      }
      if (property in colors)
        for (let component = 0; component < 4; component++) {
          const attribute = (crc | 0x40000000 | (component << 28)) >>> 0;
          const previous = setters.get(attribute);
          setters.set(attribute, value => {
            if (!Number.isFinite(value)) return;
            previous?.(value);
            colors[property][component] = value;
            update(true);
          });
          const previousDefault = defaults.get(attribute);
          const initial = colors[property][component];
          defaults.set(attribute, () => {
            previousDefault?.();
            colors[property][component] = initial;
            update(true);
          });
          // Both Unity vector and color encodings address the same component.
          const low = attribute & 0x3fffffff;
          setters.set(low, setters.get(attribute)!);
          defaults.set(low, defaults.get(attribute)!);
        }
    }
  }
  object.userData.sourceMaterialSetters = setters;
  object.userData.sourceMaterialDefaults = defaults;
}
