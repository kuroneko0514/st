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
    return fog;
  }
  const rawColor = rule.colors._BaseColor ??
    rule.colors._Color ??
    rule.colors._Base_Color ??
    rule.colors._Color01 ?? [1, 1, 1, 1];
  const color = colorComponents(rawColor);
  const state = rule.render_state;
  const transparent = rule.render_queue !== undefined ? rule.render_queue > 2500 : !(state.src === 1 && state.dst === 0);
  const parameters: THREE.MeshBasicMaterialParameters = {
    map: texture,
    color: new THREE.Color(color[0], color[1], color[2]),
    opacity: color[3],
    transparent,
    depthWrite: state.zWrite !== 0,
    side: state.cull === 0 ? THREE.DoubleSide : state.cull === 1 ? THREE.BackSide : THREE.FrontSide,
    alphaTest: rule.alpha_cutoff,
  };
  const unlit = rule.unlit || /unlit|VFX_Shader/i.test(rule.shader);
  const material = unlit
    ? new THREE.MeshBasicMaterial(parameters)
    : new THREE.MeshStandardMaterial({ ...parameters, roughness: rule.roughness, metalness: rule.metalness });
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
      const update = () => {
        const shader = material as THREE.ShaderMaterial;
        const uniform = material.userData.sourcePropertyUniforms?.[property];
        if (uniform && shader.uniforms?.[uniform]) {
          if (property in values) shader.uniforms[uniform].value = values[property];
          else shader.uniforms[uniform].value.fromArray(colors[property]);
        }
        if (property === '_Speed' && shader.uniforms?.sourceSpeed) shader.uniforms.sourceSpeed.value = values[property];
        if (property === '_Color01' && shader.uniforms?.sourceColor)
          shader.uniforms.sourceColor.value.fromArray(colors[property]);
        if (property === '_Alpha' || property === '_Animation_Alpha') material.opacity = values[property];
        if (['_Color', '_BaseColor', '_Base_Color'].includes(property)) {
          const color = colors[property];
          const colored = material as THREE.MeshBasicMaterial;
          colored.color?.setRGB(color[0], color[1], color[2]);
          material.opacity = color[3];
        }
      };
      if (property in values) {
        const attribute = (crc | 0x80000000) >>> 0;
        const previous = setters.get(attribute);
        setters.set(attribute, value => {
          if (!Number.isFinite(value)) return;
          previous?.(value);
          values[property] = value;
          update();
        });
        const previousDefault = defaults.get(attribute);
        defaults.set(attribute, () => { previousDefault?.(); values[property] = source.floats[property]; update(); });
      }
      if (property in colors)
        for (let component = 0; component < 4; component++) {
          const attribute = (crc | 0x40000000 | (component << 28)) >>> 0;
          const previous = setters.get(attribute);
          setters.set(attribute, value => {
            if (!Number.isFinite(value)) return;
            previous?.(value);
            colors[property][component] = value;
            update();
          });
          const previousDefault = defaults.get(attribute);
          const initial = colors[property][component];
          defaults.set(attribute, () => {
            previousDefault?.();
            colors[property][component] = initial;
            update();
          });
        }
    }
  }
  object.userData.sourceMaterialSetters = setters;
  object.userData.sourceMaterialDefaults = defaults;
}
