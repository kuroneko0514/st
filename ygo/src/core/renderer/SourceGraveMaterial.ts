import { canMutateTextureAnisotropy } from '../resources/TextureBacking';
import * as THREE from 'three';
import colorContract from '../../../assets/data/source_grave_color_contract.json' with { type: 'json' };
import mateDerivativeRepairs from '../../../assets/data/source_mate_derivative_repairs.json' with { type: 'json' };
import type { SourceMaterialRule } from './SourceMaterial';
import { sourceSkinningDeclarations, sourceSkinningVertex } from './SourceSkinning';
import {
  ensureAllGraveShaders,
  ensureGraveShaderPacks,
  ensureGraveShadersForFormKeys,
  getLoadedGraveProgram,
  hasGraveShaderInPack,
} from './SourceShaderPacks';
export { ensureAllGraveShaders, ensureGraveShaderPacks, ensureGraveShadersForFormKeys };
export type { GraveShaderPackId } from './SourceShaderPacks';

interface Signature {
  semantic: string;
  index: number;
  mask: string;
}
interface Program {
  body: string;
  registers: number;
  buffers: Record<string, number>;
  inputs: number[];
  outputs: number[];
  signatures: { inputs: Record<string, Signature>; outputs: Record<string, Signature> };
  read_slots: Record<string, string>;
  dynamic_buffer_reads?: Array<{ buffer: number; offset: number; mask: string }>;
  comparison_samplers: number[];
  code_sha256: string;
  derivative_slices: Array<{ prefix: string; source_expression: string; axis: 'x' | 'y' }>;
}
interface Field {
  name: string;
  buffer: number;
  offset: number;
  width?: number;
  rows?: number;
  array_size?: number;
  kind: 'vector' | 'matrix';
  buffer_name: string;
}
interface Stage {
  program_index: string;
  uniform_bindings: Field[];
  textures: Array<{ name: string; index: number; sampler: number; dimension: number }>;
}
interface GraveProgram {
  source_sprite_default_texcoord1?: 'native-UNorm8x4-zero';
  source_mesh_default_texcoord1?: 'native-UNorm8x4-zero';
  source_mesh_texcoord0_float2?: boolean;
  name: string;
  shader_form_key: string;
  programs: Record<string, Program>;
  helpers: string;
  defaults: Record<string, number[]>;
  passes: Array<{
    subshader: number;
    pass: number;
    state: Record<string, any>;
    stages: Record<string, Stage>;
  }>;
  scene_adapter_supported?: boolean;
  missing_particle_texcoord1?: 'alias-uv0-float2';
  selected_keywords?: string[];
  default_textures?: Record<string, string>;
  noise_lattice_cache?: { cell_range: number[] };
  inert_keyword_proof?: { accepted_keywords: string[] };
}

export interface SourceGraveSceneInputs {
  /** Names and values come from the consuming scene. No invented light/shadow defaults. */
  vectors: Record<string, THREE.Vector4>;
  vectorArrays?: Record<string, THREE.Vector4[]>;
  nativeStaticLightTail?: { source: 'cinematics28-native-two-directional'; probeSha256: string };
  matrices: Record<string, THREE.Matrix4 | THREE.Matrix4[]>;
  textures: Record<string, THREE.Texture>;
}
export interface SourceGraveMaterialContext {
  formKey: string;
  keywords: string[];
  scene: SourceGraveSceneInputs;
  particleStreams?: number[];
  trail?: boolean;
  presentation?: boolean;
  mirrorOnceSamplers?: string[];
  /** Enable hardware trilinear mipmap + anisotropic sampling on dynamic 3D card front _MainTex so card text remains legible at hand/field scale. */
  cardFrontMipmap?: boolean;
}
interface SceneBinding {
  uniform: string;
  name: string;
  kind: 'vector' | 'matrix' | 'texture';
  arrayIndex?: number;
  scalar?: boolean;
  comparison?: boolean;
  pointDepth?: boolean;
  opaque?: boolean;
  cube?: boolean;
  constantZero?: boolean;
}

let fastTextureSampling = false;
let sourceAnisotropy = 8;
export function getSourceAnisotropy() { return sourceAnisotropy; }
// Includes detached shader warmup views and pooled effects. Match attachment
// identity, never overwrite another scene's (or a cinematic stage's) samplers.
const sceneSamplers = new Set<WeakRef<THREE.ShaderMaterial>>();
export function rebindSceneSamplers(replacements: Map<THREE.Texture, THREE.Texture>) {
  if (!replacements.size) return;
  for (const ref of sceneSamplers) {
    const material = ref.deref();
    if (!material) { sceneSamplers.delete(ref); continue; }
    const bindings = material.userData.sourceSceneBindings as SceneBinding[];
    for (const binding of bindings) {
      if (binding.kind !== 'texture') continue;
      const uniform = material.uniforms[binding.uniform];
      const next = replacements.get(uniform.value);
      if (!next) continue;
      uniform.value = next;
      material.userData.sourceSceneScratch = undefined;
      for (const size of bindings) if (size.name === binding.name + '_TexelSize') {
        const { width, height } = next.image as { width: number; height: number };
        material.uniforms[size.uniform].value.set(1 / width, 1 / height, width, height);
      }
    }
  }
}
const sampledTextures = new Set<WeakRef<THREE.Texture>>();
const trackedTextures = new WeakSet<THREE.Texture>();
export function setSourceAnisotropy(limit: 2 | 4 | 8) {
  if (sourceAnisotropy === limit) return;
  sourceAnisotropy = limit;
  for (const ref of sampledTextures) {
    const texture = ref.deref();
    if (!texture) sampledTextures.delete(ref);
    else if (texture.anisotropy !== limit && canMutateTextureAnisotropy(texture)) {
      texture.anisotropy = limit;
      texture.needsUpdate = true;
    }
  }
}
/** Opt-in hardware trilinear/anisotropic sampling for live gameplay.
 * Replaces 4x software D3D11 WARP texelFetch/shadow emulation with native GPU texture()
 * so oblique 3D fields/cards/mates gain hardware mipmaps + anisotropy (zero texture jaggies)
 * while cutting fragment texture ALU/bandwidth overhead by ~4x. */
export function setSourceFastTextureSampling(enabled: boolean): void {
  fastTextureSampling = Boolean(enabled);
}
export function getSourceFastTextureSampling(): boolean {
  return fastTextureSampling;
}
export function resolveSourceShaderHelpers(helpers: string, vertex: boolean): string {
  if (!fastTextureSampling) return helpers;
  const repeatImpl = vertex
    ? 'vec4 sourceSampleRepeatL0(sampler2D image,vec2 uv){return textureLod(image,uv,0.0);}'
    : 'vec4 sourceSampleRepeatL0(sampler2D image,vec2 uv){return texture(image,uv);}';
  const compareImpl = vertex
    ? 'float sourceSampleCompareL0(sampler2DShadow image,vec2 uv,float reference){return 0.0;}'
    : 'float sourceSampleCompareL0(sampler2DShadow image,vec2 uv,float reference){return texture(image,vec3(uv,reference));}';
  return helpers
    .replace(/vec4\s+sourceRepeatTexel\s*\([^)]*\)\s*\{[^}]*\}\s*/g, '')
    .replace(/vec4\s+sourceSampleRepeatL0\s*\([^)]*\)\s*\{[^}]*\}\s*/g, repeatImpl + '\n')
    .replace(/float\s+sourceSampleCompareL0\s*\([^)]*\)\s*\{[^}]*\}\s*/g, compareImpl + '\n');
}

export function sourceGraveProgram(formKey: string): GraveProgram | undefined {
  const form = getLoadedGraveProgram<GraveProgram>(formKey);
  return form?.scene_adapter_supported === false ? undefined : form;
}

function sceneValue(binding: SceneBinding, scene: SourceGraveSceneInputs, previous?: unknown, borrow = false) {
  if (binding.kind === 'texture') {
    const value = scene.textures[binding.name];
    if (!value?.isTexture) throw new Error(`Missing source scene texture: ${binding.name}`);
    if (
      binding.pointDepth &&
      (!(value as THREE.DepthTexture).isDepthTexture ||
        (value as THREE.DepthTexture).compareFunction !== null ||
        value.generateMipmaps ||
        value.minFilter !== THREE.NearestFilter ||
        value.magFilter !== THREE.NearestFilter ||
        value.wrapS !== THREE.ClampToEdgeWrapping ||
        value.wrapT !== THREE.ClampToEdgeWrapping)
    )
      throw new Error(`Source scene depth needs a noncomparison Point/Clamp texture: ${binding.name}`);
    if (
      binding.comparison &&
      (!(value as THREE.DepthTexture).isDepthTexture ||
        (value as THREE.DepthTexture).compareFunction === null ||
        value.generateMipmaps ||
        value.minFilter !== THREE.LinearFilter ||
        value.magFilter !== THREE.LinearFilter)
    )
      throw new Error(
        `Source comparison texture needs explicit depth comparison and level-zero sampling: ${binding.name}`,
      );
    if (binding.opaque && (value.generateMipmaps || value.mipmaps.length ||
      value.minFilter !== THREE.LinearFilter || value.magFilter !== THREE.LinearFilter ||
      value.wrapS !== THREE.ClampToEdgeWrapping || value.wrapT !== THREE.ClampToEdgeWrapping ||
      value.colorSpace !== THREE.NoColorSpace || (value as THREE.CubeTexture).isCubeTexture))
      throw new Error(`Source scene opaque color needs one linear-color mip with Linear/Clamp sampling: ${binding.name}`);
    if (binding.cube && (!(value as THREE.CubeTexture).isCubeTexture ||
      value.colorSpace !== THREE.NoColorSpace || value.magFilter !== THREE.LinearFilter))
      throw new Error(`Source scene reflection needs an explicit linear-color CubeTexture: ${binding.name}`);
    return value;
  }
  if (binding.kind === 'matrix') {
    const matrices = scene.matrices[binding.name];
    const value = Array.isArray(matrices)
      ? matrices[binding.arrayIndex ?? 0]
      : binding.arrayIndex
        ? undefined
        : matrices;
    if (!(value instanceof THREE.Matrix4) || !value.elements.every(Number.isFinite))
      throw new Error(`Missing source scene matrix: ${binding.name}[${binding.arrayIndex ?? 0}]`);
    return borrow ? value : previous instanceof THREE.Matrix4 ? previous.copy(value) : value.clone();
  }
  const value = binding.arrayIndex === undefined ? scene.vectors[binding.name] : scene.vectorArrays?.[binding.name]?.[binding.arrayIndex];
  if (
    !value?.isVector4 ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.y) ||
    !Number.isFinite(value.z) ||
    !Number.isFinite(value.w)
  )
    throw new Error(`Missing source scene vector: ${binding.name}`);
  if (binding.constantZero && (value.x !== 0 || value.y !== 0 || value.z !== 0 || value.w !== 0))
    throw Error(`Frozen source native light tail changed: ${binding.name}[${binding.arrayIndex}]`);
  return binding.scalar
    ? value.x
    : borrow
      ? value
      : previous instanceof THREE.Vector4
        ? previous.copy(value)
        : value.clone();
}

export function updateSourceGraveScene(material: THREE.ShaderMaterial, scene: SourceGraveSceneInputs): void {
  const all = material.userData.sourceSceneBindings as SceneBinding[] | undefined;
  if (!all) throw new Error('Material has no audited source scene bindings');
  const frozen = material.userData.sourceFrozenLightTails as {
    sources: Array<[string, THREE.Vector4[]]>; bindings: SceneBinding[];
  } | null | undefined;
  const bindings = frozen?.sources.every(([name, array]) => scene.vectorArrays?.[name] === array) ? frozen.bindings : all;
  const values: unknown[] =
    material.userData.sourceSceneScratch ?? (material.userData.sourceSceneScratch = new Array(bindings.length));
  // Validate the complete update before touching any live uniform. Borrow only
  // into scratch storage, then copy into independently owned uniform objects.
  for (let i = 0; i < bindings.length; i++) values[i] = sceneValue(bindings[i], scene, undefined, true);
  for (let i = 0; i < bindings.length; i++) {
    if (bindings[i].constantZero) continue;
    const uniform = material.uniforms[bindings[i].uniform],
      value = values[i];
    if (value instanceof THREE.Matrix4)
      uniform.value = uniform.value instanceof THREE.Matrix4 ? uniform.value.copy(value) : value.clone();
    else if (value instanceof THREE.Vector4)
      uniform.value = uniform.value instanceof THREE.Vector4 ? uniform.value.copy(value) : value.clone();
    else uniform.value = value;
  }
  // null means the material has no zero-tail fields. Undefined still needs validation.
  if (bindings === all && frozen !== null) {
    if (!all.some(binding => binding.constantZero)) {
      material.userData.sourceFrozenLightTails = null;
      return;
    }
    const names = [...new Set(all.filter(binding => binding.constantZero).map(binding => binding.name))];
    const sources = names.map(name => [name, scene.vectorArrays?.[name]] as [string, THREE.Vector4[]]);
    // Validation above ran before this cache is installed. Only immutable arrays
    // with immutable tail vectors qualify; changed/replaced data takes the full
    // validation path, and the active two-light uniforms are never skipped.
    material.userData.sourceFrozenLightTails = sources.every(([, array]) =>
      array && Object.isFrozen(array) && array.slice(2).every(Object.isFrozen))
      ? { sources, bindings: all.filter(binding => !binding.constantZero) }
      : undefined;
  }
}

/** Exact, no-keyword forward programs. Additional shadow/depth/motion Passes
 * remain in the source registry; the scene must integrate those separately. */
export function sourceGraveMaterial(
  rule: SourceMaterialRule,
  textures: Record<string, THREE.Texture>,
  context: SourceGraveMaterialContext,
): THREE.ShaderMaterial {
  const form = sourceGraveProgram(context.formKey);
  if (!form || form.name !== rule.shader) throw new Error(`Unadapted source Grave shader identity: ${context.formKey}`);
  if (
    form.selected_keywords
      ? [...context.keywords].sort().join(',') !== [...form.selected_keywords].sort().join(',')
      : context.keywords.some(keyword => !form.inert_keyword_proof?.accepted_keywords.includes(keyword))
  )
    throw new Error('Grave shader keywords need a matching source variant');
  const activation = hasGraveShaderInPack('grave_activation', context.formKey);
  const action = hasGraveShaderInPack('grave_effects', context.formKey) || activation;
  const hint = hasGraveShaderInPack('grave_hint', context.formKey);
  const presentation = !!context.presentation;
  const card = hasGraveShaderInPack('card', context.formKey) || presentation;
  const trail = Boolean(context.trail);
  if (
    trail &&
    !presentation &&
    ![
      '9b0b1ddecd416ef77c2e9ca2671efd465aa4edef3f9171edc5cfd492a171c166',
      'f9c50bde8124c460dea5659c7578f2d8d26ecc13cb5507335aeb0571e2056363',
    ].includes(context.formKey)
  )
    throw new Error('Unadapted Grave Trail shader');
  const instanced = Boolean(context.particleStreams && !trail);
  if ((hasGraveShaderInPack('grave_idle', context.formKey) || action) && !context.particleStreams)
    throw new Error('Source idle shader requires the explicit particle stream profile');
  const soul = form.name === 'VFX_Shader/Grave/fxs_SinWaveTrail_TC_001_b';
  const customUv2 = (activation || presentation) && context.particleStreams?.join(',') === '0,1,3,4,32,34';
  const extraStreams = customUv2 || soul || (action && context.particleStreams?.join(',') === '0,1,3,4,24,34');
  const smoke = form.name === 'Universal Render Pipeline/Particles/Unlit';
  const stableOnly = smoke && context.particleStreams?.join(',') === '0,1,3,4,24';
  const aliasUv =
    (trail || form.missing_particle_texcoord1 === 'alias-uv0-float2') &&
    context.particleStreams?.join(',') === '0,1,3,4';
  if (
    context.particleStreams &&
    !stableOnly &&
    !presentation &&
    context.particleStreams.join(',') !== (customUv2 ? '0,1,3,4,32,34' : extraStreams ? '0,1,3,4,24,34' : '0,1,3,4')
  )
    throw new Error('Unadapted Grave particle vertex stream layout');
  const pass = form.passes.find(pass => pass.subshader === 0 && pass.pass === 0)!;
  const uniforms: Record<string, THREE.IUniform> = {};
  const properties: Record<string, string> = {};
  const sceneBindings: SceneBinding[] = [];
  const drawMatrices: Array<{ uniform: string; inverse: boolean }> = [];
  const frozenLightTail = (context.formKey === 'cinematics-28-c50f29763c6c9597e0c60718115ff3d1447a8acd22d4f1eb691f72c1e7490f69' ||
    context.formKey === 'cinematics-28-4c043bcbc220c80039985f63c8977bb81ae982a14c9a4c5a80fde4dd00e06695' ||
    context.formKey === 'field-peripheral-4ff992917254edc3a7f1badf7c36d6605150f77069c6ccd68d4eff8f8cb910f4-864581c9f7cc' ||
    /^(mate-system-|grave-kit-)/.test(context.formKey)) && context.scene.nativeStaticLightTail?.source === 'cinematics28-native-two-directional';

  const build = (stage: Stage, vertex: boolean) => {
    const program = form.programs[stage.program_index];
    let body = program.body;
    // CardImageLoader.InternalLoadCardName creates a Clamp texture. Keep the
    // audited subtexel floor/bilinear policy, but clamp each fetched texel.
    const clampSamplers = stage.textures.filter(texture => {
      const value = textures[texture.name] ?? context.scene.textures[texture.name];
      return value?.wrapS === THREE.ClampToEdgeWrapping && value.wrapT === THREE.ClampToEdgeWrapping &&
        (texture.name === '_CardExtensionNormal' || context.formKey.startsWith('protector-'));
    });
    const clampSamples = (source: string) => clampSamplers.reduce((text, texture) =>
      text.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`, `sourceSampleLinearClampL0(sourceTexture${texture.index},`), source);
    body = clampSamples(body);
    for (const texture of stage.textures.filter(texture => context.mirrorOnceSamplers?.includes(texture.name)))
      body = body.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`, `sourceSampleMirrorOnceL0(sourceTexture${texture.index},`);
    const lights = stage.uniform_bindings.filter(field => field.array_size === 256 && field.width === 4 &&
      ['_AdditionalLightsPosition', '_AdditionalLightsColor', '_AdditionalLightsAttenuation', '_AdditionalLightsSpotDir'].includes(field.name));
    const lightBuffer = !vertex && frozenLightTail && lights.length === 4 &&
      lights.every(field => field.buffer === lights[0].buffer) &&
      stage.uniform_bindings.filter(field => field.buffer === lights[0].buffer).length === 4 &&
      lights.map(field => field.offset).sort((a,b) => a-b).join(',') === '0,4096,8192,12288' &&
      program.buffers[lights[0].buffer] === 1024 ? lights[0].buffer : undefined;
    const lightCases: string[] = [];
    const readLights = (source: string) => lightBuffer === undefined ? source :
      source.replace(new RegExp(`\\bcb${lightBuffer}\\[([^\\]]+)\\]`, 'g'), 'sourceAdditionalLight($1)');
    body = readLights(body);
    const inputIndices = program.inputs.filter(index => new RegExp(`\\bv${index}\\b`).test(program.body));
    const prefix = vertex ? 'sourceVertex' : 'sourceFragment';
    const declarations: string[] = [],
      assignments: string[] = [],
      covered = new Set<string>();
    const dynamicSlots = new Map<string, string>();
    for (const read of program.dynamic_buffer_reads ?? []) {
      const field = stage.uniform_bindings.find(f => f.buffer === read.buffer && f.offset / 16 === read.offset && (f.array_size ?? 0) > 0);
      if (!field || field.kind !== 'vector') throw new Error('Unbound source dynamic constant-buffer array: ' + read.buffer + '/' + read.offset);
      for (let i = 0; i < field.array_size!; i++) {
        const key = `${read.buffer}/${read.offset + i}`;
        dynamicSlots.set(key, (dynamicSlots.get(key) ?? '') + read.mask);
      }
    }
    const needed = (buffer: number, register: number, mask: string) =>
      [...mask].some(component => program.read_slots[`${buffer}/${register}`]?.includes(component) || dynamicSlots.get(`${buffer}/${register}`)?.includes(component));
    const cover = (buffer: number, register: number, mask: string) => {
      for (const component of mask) covered.add(`${buffer}/${register}/${component}`);
    };
    for (const [index, field] of stage.uniform_bindings.entries()) {
      const register = Math.floor(field.offset / 16),
        start = (field.offset % 16) / 4;
      if (field.kind === 'matrix') {
        if (field.rows !== 4) throw new Error(`Unadapted source matrix layout: ${field.name}`);
        for (let arrayIndex = 0; arrayIndex < (field.array_size || 1); arrayIndex++) {
          const first = register + arrayIndex * 4;
          if (![0, 1, 2, 3].some(row => needed(field.buffer, first + row, 'xyzw'))) continue;
          let expression: string;
          if (vertex && field.name === 'unity_ObjectToWorld') expression = 'modelMatrix';
          else if (vertex && field.name === 'unity_MatrixVP') expression = '(projectionMatrix*viewMatrix)';
          else if (vertex && field.name === 'unity_WorldToObject') expression = 'inverse(modelMatrix)';
          else {
            expression = `${prefix}Matrix${index}_${arrayIndex}`;
            const binding: SceneBinding = {
              uniform: expression,
              name: field.name,
              kind: 'matrix',
              arrayIndex,
            };
            const drawMatrix = presentation && ['unity_ObjectToWorld', 'unity_WorldToObject'].includes(field.name);
            uniforms[expression] = { value: drawMatrix ? new THREE.Matrix4() : sceneValue(binding, context.scene) };
            if (drawMatrix) drawMatrices.push({ uniform: expression, inverse: field.name === 'unity_WorldToObject' });
            else sceneBindings.push(binding);
            declarations.push(`uniform mat4 ${expression};`);
          }
          for (let row = 0; row < 4; row++) {
            if (!needed(field.buffer, first + row, 'xyzw')) continue;
            assignments.push(`cb${field.buffer}[${first + row}]=${expression}[${row}];`);
            cover(field.buffer, first + row, 'xyzw');
          }
        }
        continue;
      }
      const mask = 'xyzw'.slice(start, start + field.width!);
      for (let arrayIndex = 0; arrayIndex < (field.array_size || 1); arrayIndex++) {
      const vectorRegister = register + arrayIndex;
      if (!needed(field.buffer, vectorRegister, mask)) continue;
      let uniform = `${prefix}Property${index}${field.array_size ? '_' + arrayIndex : ''}`;
      if (frozenLightTail && field.array_size === 256 &&
        field.width === 4 && arrayIndex >= 2 && ['_AdditionalLightsPosition','_AdditionalLightsColor','_AdditionalLightsAttenuation','_AdditionalLightsSpotDir'].includes(field.name)) {
        // Original URP readback proves every remaining array slot is zero in
        // this frozen three-directional Main scene. Preserve every cb index
        // and the complete native loop; keep both real fill lights as uniforms.
        const binding: SceneBinding = {uniform:'',name:field.name,kind:'vector',arrayIndex,constantZero:true};
        sceneValue(binding,context.scene);sceneBindings.push(binding);
        if (field.buffer !== lightBuffer) assignments.push(`cb${field.buffer}[${vectorRegister}].${mask}=vec4(0.0).${mask};`);
        cover(field.buffer,vectorRegister,mask);continue;
      }
      const textureTransform = field.name.endsWith('_ST') ? rule.textures[field.name.slice(0, -3)] : undefined;
      const isMaterial =
        field.buffer_name === 'UnityPerMaterial' ||
        Boolean(textureTransform) ||
        (card && (field.name in rule.floats || field.name in rule.colors || field.name in form.defaults));
      if (isMaterial) {
        // One Mate material property can be live in both native stages. Bind
        // both CB lanes to the same uniform so animation updates both stages.
        if (/^(mate-system-|grave-kit-)/.test(context.formKey) && properties[field.name]) uniform = properties[field.name];
        if (field.array_size) throw new Error('Unadapted source material vector array: ' + field.name);
        const value =
          field.width === 1
            ? (rule.floats[field.name] ?? form.defaults[field.name]?.[0])
            : textureTransform
              ? [...textureTransform.scale, ...textureTransform.offset]
              : (rule.colors[field.name] ?? form.defaults[field.name]);
        const decoded = Array.isArray(value)
          ? value.map(v =>
              typeof v === 'number' ? v : (v as unknown as { $float: string }).$float === 'inf' ? Infinity : NaN,
            )
          : value;
        const valid = (v: number) =>
          Number.isFinite(v) ||
          (v === Infinity && ['_CameraFadeParams', '_SoftParticleFadeParams'].includes(field.name));
        if (decoded === undefined || (typeof decoded === 'number' ? !valid(decoded) : !decoded.every(valid)))
          throw new Error(`Missing source material property: ${field.name}`);
        uniforms[uniform] = {
          value: typeof decoded === 'number' ? decoded : new THREE.Vector4().fromArray(decoded),
        };
        if (properties[field.name] && properties[field.name] !== uniform) throw new Error(`Repeated source material uniform: ${field.name}`);
        properties[field.name] = uniform;
      } else {
        const binding: SceneBinding = {
          uniform,
          name: field.name,
          kind: 'vector',
          arrayIndex: field.array_size ? arrayIndex : undefined,
          scalar: field.width === 1,
        };
        uniforms[uniform] = { value: sceneValue(binding, context.scene) };
        sceneBindings.push(binding);
      }
      declarations.push(`uniform ${field.width === 1 ? 'float' : 'vec4'} ${uniform};`);
      const sourceMask = 'xyzw'.slice(0, field.width);
      if (field.buffer === lightBuffer) lightCases.push(`if(index==${vectorRegister})return ${uniform};`);
      else assignments.push(`cb${field.buffer}[${vectorRegister}].${mask}=${uniform}${field.width === 1 ? '' : '.' + sourceMask};`);
      cover(field.buffer, vectorRegister, mask);
      }
    }
    for (const [slot, mask] of Object.entries(program.read_slots))
      for (const component of mask)
        if (!covered.has(`${slot}/${component}`))
          throw new Error(`Source constant-buffer component is unbound: ${slot}/${component}`);
    for (const [slot, mask] of dynamicSlots)
      for (const component of mask)
        if (!covered.has(`${slot}/${component}`)) throw new Error(`Source dynamic constant-buffer component is unbound: ${slot}/${component}`);
    for (const texture of stage.textures) {
      const comparison =
        program.comparison_samplers.includes(texture.sampler) ||
        (texture.sampler === -1 && texture.name === '_MainLightShadowmapTexture');
      const value = textures[texture.name] ?? context.scene.textures[texture.name];
      if (!value?.isTexture) throw new Error(`Missing source texture: ${texture.name}`);
      const pointDepth = texture.name === '_CameraDepthTexture' && !(texture.name in textures);
      const opaque = texture.name === '_CameraOpaqueTexture' && !(texture.name in textures);
      const cube = texture.dimension === 4;
      if (texture.dimension !== 2 && !cube) throw new Error(`Unadapted source texture dimension: ${texture.name}/${texture.dimension}`);
      if (opaque || cube) sceneValue({uniform:'',name:texture.name,kind:'texture',opaque,cube},context.scene);
      if (opaque) {
        // Match the native field adapter: D3D source subtexel floor precedes
        // the row inversion required by a WebGL render-target attachment.
        const helper = `sourceOpaqueSample${texture.index}`;
        if (fastTextureSampling) {
          declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return textureLod(image,vec2(clamp(uv.x,0.0,1.0),1.0-clamp(uv.y,0.0,1.0)),0.0);}`);
        } else {
          declarations.push(`vec4 ${helper}Texel(sampler2D image,ivec2 p){ivec2 size=textureSize(image,0);
          ivec2 q=clamp(p,ivec2(0),size-1);return texelFetch(image,ivec2(q.x,size.y-1-q.y),0);}
          vec4 ${helper}(sampler2D image,vec2 uv){ivec2 size=textureSize(image,0);
          vec2 p=floor(uv*vec2(size)*256.0)/256.0-.5;ivec2 b=ivec2(floor(p));vec2 f=fract(p);
          return mix(mix(${helper}Texel(image,b),${helper}Texel(image,b+ivec2(1,0)),f.x),
          mix(${helper}Texel(image,b+ivec2(0,1)),${helper}Texel(image,b+ivec2(1,1)),f.x),f.y);}`);
        }
        body=body.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`,`${helper}(sourceTexture${texture.index},`);
      }
      if (pointDepth) {
        sceneValue({ uniform: '', name: texture.name, kind: 'texture', pointDepth: true }, context.scene);
        body = body.replaceAll(
          `sourceSampleRepeatL0(sourceTexture${texture.index},`,
          `sourceSamplePointClamp(sourceTexture${texture.index},`,
        );
      }
      if (
        comparison &&
        (!(value as THREE.DepthTexture).isDepthTexture ||
          (value as THREE.DepthTexture).compareFunction === null ||
          value.generateMipmaps ||
          value.minFilter !== THREE.LinearFilter ||
          value.magFilter !== THREE.LinearFilter)
      )
        throw new Error(
          `Source comparison texture needs explicit depth comparison and level-zero sampling: ${texture.name}`,
        );
      const isCardFrontMip = !vertex && Boolean(context.cardFrontMipmap) && texture.name === '_MainTex';
      if (isCardFrontMip) {
        // Use hardware trilinear mipmapping + anisotropic filtering for dynamic 3D card faces
        // so high-resolution Chinese typography does not suffer level-0 minification aliasing.
        body = body.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`, `texture(sourceTexture${texture.index},`);
      }
      const isCompressed = Boolean((value as THREE.CompressedTexture).isCompressedTexture);
      if (
        fastTextureSampling &&
        !vertex &&
        !comparison &&
        !pointDepth &&
        !opaque &&
        !cube &&
        !isCardFrontMip &&
        !value.userData?.fixedSpriteSampling &&
        !(value as THREE.DataTexture).isDataTexture &&
        value.magFilter === THREE.LinearFilter &&
        value.colorSpace === THREE.NoColorSpace
      ) {
        const canMip = !isCompressed || value.mipmaps.length > 1;
        if (canMip) {
          if (!trackedTextures.has(value)) {
            const ref = new WeakRef(value);
            sampledTextures.add(ref);
            trackedTextures.add(value);
            value.addEventListener('dispose', () => sampledTextures.delete(ref));
          }
          if (canMutateTextureAnisotropy(value) && ((!isCompressed && !value.generateMipmaps) || value.minFilter === THREE.LinearFilter ||
              value.anisotropy !== sourceAnisotropy)) {
            if (!isCompressed) value.generateMipmaps = true;
            if (value.minFilter === THREE.LinearFilter) value.minFilter = THREE.LinearMipmapLinearFilter;
            value.anisotropy = sourceAnisotropy;
            value.needsUpdate = true;
          }
        }
      }
      const validMinFilter = fastTextureSampling
        ? value.minFilter === THREE.LinearFilter || value.minFilter === THREE.LinearMipmapLinearFilter
        : value.minFilter === THREE.LinearFilter;
      if (
        !comparison &&
        !pointDepth &&
        !opaque &&
        !cube &&
        !isCardFrontMip &&
        ((!fastTextureSampling && value.generateMipmaps) ||
          (isCompressed ? value.mipmaps.length === 0 : value.mipmaps.length > 0) && (!fastTextureSampling || isCompressed) ||
          !validMinFilter ||
          value.magFilter !== THREE.LinearFilter ||
          (!clampSamplers.includes(texture) && (value.wrapS !== THREE.RepeatWrapping ||
          value.wrapT !== THREE.RepeatWrapping)) ||
          value.colorSpace !== THREE.NoColorSpace)
      )
        throw new Error(`Source Grave texture needs linear Repeat sampling of one linear-color mip: ${texture.name}`);
      const name = `sourceTexture${texture.index}`;
      uniforms[name] = { value };
      declarations.push(`uniform ${comparison ? 'sampler2DShadow' : cube ? 'samplerCube' : 'sampler2D'} ${name};`);
      if (!(texture.name in textures))
        sceneBindings.push({ uniform: name, name: texture.name, kind: 'texture', comparison, pointDepth, opaque, cube });
    }
    // Preserve the native loop and its absolute indices. In the audited frozen
    // scene this buffer is exactly eight live vectors plus 1016 checked zeros;
    // a lookup avoids materializing a dynamically indexed 16KiB local array.
    if (lightBuffer !== undefined) declarations.push(`vec4 sourceAdditionalLight(int index){${lightCases.join('')}return vec4(0.0);}`);
    // Older immutable Mate packs omitted array/address dependencies from these
    // slices. The repairs are rebuilt from SHA-verified native DXBC, preserving
    // the main body and all literals; apply only to the exact binary identity.
    const derivatives = vertex
      ? []
      : ((mateDerivativeRepairs as Record<string, { derivative_slices: Program['derivative_slices'] }>)[program.code_sha256]?.derivative_slices ?? program.derivative_slices);
    const dynamicBuffers = new Set<number>();
    for (const read of program.dynamic_buffer_reads ?? []) dynamicBuffers.add(read.buffer);
    const scalarizedBuffers: number[] = [];
    const bufferZeroInits: string[] = [];
    for (const [buffer, size] of Object.entries(program.buffers)) {
      const bufferNum = Number(buffer);
      if (bufferNum === lightBuffer) continue;
      let canScalarize = fastTextureSampling && !dynamicBuffers.has(bufferNum);
      if (canScalarize) {
        const dynRe = new RegExp(`\\bcb${bufferNum}\\[(?!\\d+\\])`);
        if (dynRe.test(body)) canScalarize = false;
        else {
          for (const slice of derivatives) {
            if (dynRe.test(slice.prefix) || dynRe.test(slice.source_expression)) {
              canScalarize = false;
              break;
            }
          }
        }
      }
      if (canScalarize) {
        const usedRegs = new Set<number>();
        const refRe = new RegExp(`\\bcb${bufferNum}\\[(\\d+)\\]`, 'g');
        const collect = (text: string) => {
          for (const match of text.matchAll(refRe)) usedRegs.add(Number(match[1]));
        };
        for (const stmt of assignments) collect(stmt);
        collect(body);
        for (const slice of derivatives) {
          collect(slice.prefix);
          collect(slice.source_expression);
        }
        for (const reg of [...usedRegs].sort((a, b) => a - b)) {
          declarations.push(`vec4 cb${bufferNum}_${reg};`);
          bufferZeroInits.push(`cb${bufferNum}_${reg}=vec4(0.0);`);
        }
        scalarizedBuffers.push(bufferNum);
      } else {
        declarations.push(`vec4 cb${buffer}[${size}];`);
        bufferZeroInits.push(`for(int i=0;i<${size};i++)cb${buffer}[i]=vec4(0.0);`);
      }
    }
    const rewriteStaticCbs = (text: string) => {
      let out = text;
      for (const bufferNum of scalarizedBuffers) {
        out = out.replace(new RegExp(`\\bcb${bufferNum}\\[(\\d+)\\]`, 'g'), `cb${bufferNum}_$1`);
      }
      return out;
    };
    if (scalarizedBuffers.length) {
      body = rewriteStaticCbs(body);
      for (let i = 0; i < assignments.length; i++) assignments[i] = rewriteStaticCbs(assignments[i]);
    }
    for (const index of program.inputs) declarations.push(`uvec4 v${index};`);
    for (const index of program.outputs) declarations.push(`uvec4 o${index};`);
    for (let index = 0; index < program.registers; index++) declarations.push(`uvec4 r${index};`);
    for (const init of bufferZeroInits) assignments.unshift(init);
    for (const index of program.outputs) assignments.unshift(`o${index}=uvec4(0u);`);
    for (let index = 0; index < program.registers; index++) assignments.unshift(`r${index}=uvec4(0u);`);
    const varyingName = (signature: Signature) => `sourceVarying_${signature.semantic}_${signature.index}`;
    if (vertex) {
      if (presentation && instanced) assignments.unshift('vec2 nativeUv=uv*particleUv.zw+particleUv.xy;');
      if (instanced) declarations.push('attribute float particleAlpha; attribute vec4 particleUv;');
      if ((extraStreams && !customUv2) || stableOnly) declarations.push('attribute vec2 particleStableRandom;');
      if (extraStreams) declarations.push('attribute vec4 particleCustom1;');
      if (presentation && instanced) {
        declarations.push('attribute float particleAgePercent;');
        if (/^(mate-system-|grave-kit-)/.test(context.formKey) && context.particleStreams?.includes(10)) declarations.push('attribute vec3 particleCenter;');
        if (context.formKey.startsWith('grave-kit-') && context.particleStreams?.includes(19)) declarations.push('attribute vec3 particleVelocity;');
        if (!((extraStreams && !customUv2) || stableOnly)) declarations.push('attribute vec2 particleStableRandom;');
        if (!extraStreams) declarations.push('attribute vec4 particleCustom1;');
        declarations.push('attribute vec4 particleCustom2;');
      }
      for (const index of program.inputs) {
        if (!new RegExp(`\\bv${index}\\b`).test(program.body)) continue;
        const signature = program.signatures.inputs[index];
        const packedInput =
          presentation && instanced && signature.semantic === 'TEXCOORD' && signature.index < 3 && !aliasUv;
        const mateUV = /^(mate-system-|grave-kit-)/.test(context.formKey) && !instanced && signature.semantic === 'TEXCOORD' && signature.index < 2;
        const value = mateUV ? `sourceMateUV${signature.index}` : packedInput
          ? `SOURCE_PACKED_TEXCOORD${signature.index}`
          : signature.semantic === 'POSITION'
            ? instanced
              ? '(instanceMatrix*vec4(position,1.0))'
              : 'vec4(position,1.0)'
            : signature.semantic === 'NORMAL'
              ? instanced
                ? 'vec4(transpose(inverse(mat3(instanceMatrix)))*normal,0.0)'
                : 'vec4(normal,0.0)'
              : signature.semantic === 'TANGENT'
                ? 'sourceTangent'
                : signature.semantic === 'COLOR'
                  ? instanced
                    ? 'vec4(instanceColor,particleAlpha)'
                    : 'sourceColor'
                  : signature.semantic === 'TEXCOORD' && signature.index === 0
                    ? instanced
                      ? extraStreams || stableOnly
                        ? customUv2
                          ? 'vec4(uv*particleUv.zw+particleUv.xy,particleCustom1.xy)'
                          : 'vec4(uv*particleUv.zw+particleUv.xy,particleStableRandom)'
                        : aliasUv
                          ? 'vec4(uv*particleUv.zw+particleUv.xy,0.0,1.0)'
                          : 'vec4(uv*particleUv.zw+particleUv.xy,0.0,0.0)'
                      : trail || hint || form.source_mesh_texcoord0_float2
                        ? 'vec4(uv,0.0,1.0)'
                        : 'vec4(uv,0.0,0.0)'
                    : extraStreams && signature.semantic === 'TEXCOORD' && signature.index === 1
                      ? 'particleCustom1'
                      : aliasUv && signature.semantic === 'TEXCOORD' && signature.index === 1
                        ? trail
                          ? 'vec4(uv,0.0,1.0)'
                          : 'vec4(uv*particleUv.zw+particleUv.xy,0.0,1.0)'
                        : !context.particleStreams && ((trail && form.source_sprite_default_texcoord1 === 'native-UNorm8x4-zero') || (!trail && form.source_mesh_default_texcoord1 === 'native-UNorm8x4-zero')) &&
                          signature.semantic === 'TEXCOORD' && signature.index === 1
                          ? 'vec4(0.0)'
                          : null;
        if (!value) throw new Error(`Unadapted source vertex input: ${signature.semantic}${signature.index}`);
        if (mateUV) declarations.push(`attribute vec4 sourceMateUV${signature.index};`);
        if (signature.semantic === 'TANGENT') declarations.push('attribute vec4 sourceTangent;');
        if (signature.semantic === 'COLOR' && !instanced) declarations.push('attribute vec4 sourceColor;');
        assignments.push(`v${index}=floatBitsToUint(${value});`);
      }
      const outputs: string[] = [];
      for (const index of program.outputs) {
        const signature = program.signatures.outputs[index];
        if (signature.semantic === 'SV_POSITION') outputs.push(`gl_Position=uintBitsToFloat(o${index});`);
        else {
          declarations.push(`out vec4 ${varyingName(signature)};`);
          outputs.push(`${varyingName(signature)}=uintBitsToFloat(o${index});`);
        }
      }
      const skinning = sourceSkinningVertex(declarations.includes('attribute vec4 sourceTangent;'));
      return `${declarations.join('\n')}\n${sourceSkinningDeclarations}${resolveSourceShaderHelpers(form.helpers, true)}\nvoid sourceProgram(){${body}}\nvoid main(){${skinning}${assignments.join('\n')}sourceProgram();${outputs.join('\n')}}`;
    }
    for (const index of inputIndices) {
      if (!new RegExp(`\\bv${index}\\b`).test(program.body)) continue;
      const signature = program.signatures.inputs[index];
      if (signature.semantic === 'SV_POSITION') {
        const binding: SceneBinding = {
          uniform: 'sourceNativeViewport',
          name: '_ScaledScreenParams',
          kind: 'vector',
        };
        uniforms[binding.uniform] = { value: sceneValue(binding, context.scene) };
        sceneBindings.push(binding);
        declarations.push('uniform vec4 sourceNativeViewport;');
        assignments.push(
          `v${index}=floatBitsToUint(vec4(gl_FragCoord.x,sourceNativeViewport.y-gl_FragCoord.y,gl_FragCoord.zw));`,
        );
        continue;
      }
      if (signature.semantic === 'SV_IsFrontFace') {
        assignments.push(`v${index}=uvec4(gl_FrontFacing?0xffffffffu:0u);`);
        continue;
      }
      const vertexProgram = form.programs[pass.stages.progVertex.program_index];
      if (
        !Object.values(vertexProgram.signatures.outputs).some(
          output => output.semantic === signature.semantic && output.index === signature.index,
        )
      )
        throw new Error(`Unmatched source pixel input: ${signature.semantic}${signature.index}`);
      declarations.push(`in vec4 ${varyingName(signature)};`);
      assignments.push(`v${index}=floatBitsToUint(${varyingName(signature)});`);
    }
    // D3D permits one derivative pair per 2x2 quad. WebGL's dFdx/dFdy
    // may instead select fine lanes. Re-evaluate the audited, texture-free
    // expression at the quad's top-left/right/bottom samples. Affine
    // numerator and reciprocal-W reconstruction retain perspective correction.
    const derivativeFunctions: string[] = [];
    for (const index of inputIndices) {
      if (program.signatures.inputs[index].semantic === 'SV_IsFrontFace') {
        derivativeFunctions.push(`uvec4 sourceInput${index}(vec2 delta){return uvec4(gl_FrontFacing?0xffffffffu:0u);}`);
        continue;
      }
      if (program.signatures.inputs[index].semantic === 'SV_POSITION') {
        derivativeFunctions.push(`uvec4 sourceInput${index}(vec2 delta){return floatBitsToUint(
          vec4(gl_FragCoord.x+delta.x,sourceNativeViewport.y-gl_FragCoord.y-delta.y,gl_FragCoord.zw));}`);
        continue;
      }
      const name = varyingName(program.signatures.inputs[index]);
      derivativeFunctions.push(`uvec4 sourceInput${index}(vec2 delta){
        vec4 n=${name}*gl_FragCoord.w;
        return floatBitsToUint((n+dFdx(n)*delta.x+dFdy(n)*delta.y)/
          (gl_FragCoord.w+dFdx(gl_FragCoord.w)*delta.x+dFdy(gl_FragCoord.w)*delta.y));
      }`);
    }
    for (const [index, slice] of derivatives.entries()) {
      const parameters = inputIndices.map(input => `uvec4 v${input}`).join(',');
      const locals = Array.from({ length: program.registers }, (_, r) => `uvec4 r${r}=uvec4(0u);`).join('');
      const argumentsAt = (delta: string) => inputIndices.map(input => `sourceInput${input}(${delta})`).join(',');
      let derivativePrefix = rewriteStaticCbs(clampSamples(readLights(slice.prefix)));
      const derivativeExpr = rewriteStaticCbs(slice.source_expression);
      for (const texture of stage.textures) if (!(texture.name in textures)) {
        if (texture.name === '_CameraDepthTexture') derivativePrefix = derivativePrefix.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`,`sourceSamplePointClamp(sourceTexture${texture.index},`);
        if (texture.name === '_CameraOpaqueTexture') derivativePrefix = derivativePrefix.replaceAll(`sourceSampleRepeatL0(sourceTexture${texture.index},`,`sourceOpaqueSample${texture.index}(sourceTexture${texture.index},`);
      }
      derivativeFunctions.push(`vec4 sourceDerivativeValue${index}(${parameters}){
        ${locals}${derivativePrefix}return ${derivativeExpr};
      }
      vec4 sourceDerivative${index}(){
        vec2 origin=vec2(-mod(floor(gl_FragCoord.x),2.0),1.0-mod(floor(gl_FragCoord.y),2.0));
        vec2 adjacent=origin+${slice.axis === 'x' ? 'vec2(1.0,0.0)' : 'vec2(0.0,-1.0)'};
        return sourceDerivativeValue${index}(${argumentsAt('adjacent')})-
          sourceDerivativeValue${index}(${argumentsAt('origin')});
      }`);
    }
    const linearClampHelper = fastTextureSampling
      ? `vec4 sourceSampleLinearClampL0(sampler2D image,vec2 uv){return texture(image,clamp(uv,vec2(0.0),vec2(1.0)));}`
      : `vec4 sourceClampTexel(sampler2D image,ivec2 p,ivec2 size){return texelFetch(image,clamp(p,ivec2(0),size-1),0);}
      vec4 sourceSampleLinearClampL0(sampler2D image,vec2 uv){
        ivec2 size=textureSize(image,0);vec2 p=floor(uv*vec2(size)*256.0)/256.0-.5;
        ivec2 b=ivec2(floor(p));vec2 f=fract(p);
        return mix(mix(sourceClampTexel(image,b,size),sourceClampTexel(image,b+ivec2(1,0),size),f.x),
          mix(sourceClampTexel(image,b+ivec2(0,1),size),sourceClampTexel(image,b+ivec2(1,1),size),f.x),f.y);}`;
    return `out vec4 sourceOutput;\n#define gl_FragColor sourceOutput\n${declarations.join('\n')}\n${resolveSourceShaderHelpers(form.helpers, false)}
      ${linearClampHelper}
      ${derivativeFunctions.join('\n')}
      // MirrorOnce reflects signed UVs around zero, then clamps each bilinear
      // texel. Repeat wraps the opposite dark corner into the card's center.
      vec4 sourceSampleMirrorOnceL0(sampler2D image,vec2 uv){return sourceSampleLinearClampL0(image,abs(uv));}
      vec4 sourceSamplePointClamp(sampler2D image,vec2 uv){ivec2 size=textureSize(image,0);
        return texelFetch(image,clamp(ivec2(floor(uv*vec2(size))),ivec2(0),size-1),0);}
      void sourceProgram(){${body}}
      // The inspected Unity project is Gamma, with Tonemapping=None and zero
      // post exposure. DXBC already outputs display-domain values. Additional
      // ACES/linear-to-sRGB here washed out the original stone and moss colors.
      void main(){${assignments.join('\n')}sourceProgram();sourceOutput=uintBitsToFloat(o0);}`;
  };
  const vertexShader = build(pass.stages.progVertex, true),
    fragmentShader = build(pass.stages.progFragment, false);
  // ShaderLab named state fields resolve through the material, not their
  // serialized placeholder value. Smoke's source ColorMask RGB preserves alpha.
  const resolveState = <T>(value: T): T => {
    if (!value || typeof value !== 'object') return value;
    if ('val' in value && 'name' in value && typeof value.name === 'string' && value.name !== '<noninit>') {
      const resolved = rule.floats[value.name] ?? form.defaults[value.name]?.[0];
      if (!Number.isFinite(resolved)) throw new Error(`Missing source render-state property: ${value.name}`);
      return { ...value, val: Math.trunc(resolved!) };
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveState(item)])) as T;
  };
  const state: Record<string, any> = {
      ...pass.state,
      rtBlend0: resolveState(pass.state.rtBlend0),
      zWrite: resolveState(pass.state.zWrite),
      culling: resolveState(pass.state.culling),
      zTest: resolveState(pass.state.zTest),
      stencilOp: resolveState(pass.state.stencilOp),
    },
    blend = state.rtBlend0;
  const preserveAlpha = (smoke || card) && blend.colMask.val === 14;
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
  if (
    [blend.srcBlend, blend.destBlend, blend.srcBlendAlpha, blend.destBlendAlpha].some(v => !(v.val in factors)) ||
    blend.blendOp.val !== 0 ||
    blend.blendOpAlpha.val !== 0 ||
    (blend.colMask.val !== 15 && !preserveAlpha) ||
    state.stencilOp.comp.val !== 8 ||
    ![0, 2, 4, 8].includes(state.zTest.val) ||
    (!presentation && state.zTest.val !== 4)
  )
    throw new Error('Unadapted source Grave render state');
  const transparent = blend.srcBlend.val !== 1 || blend.destBlend.val !== 0;
  const material = new THREE.ShaderMaterial({
    toneMapped: false,
    glslVersion: THREE.GLSL3,
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: state.zWrite.val !== 0,
    depthTest: state.zTest.val !== 0,
    depthFunc: state.zTest.val === 8 ? THREE.AlwaysDepth : state.zTest.val === 2 ? THREE.LessDepth : THREE.LessEqualDepth,
    transparent,
    blending: transparent ? THREE.CustomBlending : THREE.NormalBlending,
    blendSrc: factors[blend.srcBlend.val] as THREE.BlendingSrcFactor,
    blendDst: factors[blend.destBlend.val] as THREE.BlendingDstFactor,
    blendSrcAlpha: preserveAlpha ? THREE.ZeroFactor : (factors[blend.srcBlendAlpha.val] as THREE.BlendingSrcFactor),
    blendDstAlpha: preserveAlpha ? THREE.OneFactor : (factors[blend.destBlendAlpha.val] as THREE.BlendingDstFactor),
    side: state.culling.val === 2 ? THREE.FrontSide : state.culling.val === 1 ? THREE.BackSide : THREE.DoubleSide,
  });
  material.name = rule.material_name;
  // Unity's missing COLOR channel 3 selects default stream byte offset 4:
  // UNorm8x4 0xffffffff (CreateDefaultVertexBuffer / AddDefaultStreamsToChannelInfo).
  if (hint || card) (material.defaultAttributeValues as Record<string, number[]>).sourceColor = [1, 1, 1, 1];
  material.userData.sourceRule = rule;
  material.userData.sourcePropertyUniforms = properties;
  material.userData.sourceSceneBindings = sceneBindings;
  if (sceneBindings.some(binding => binding.kind === 'texture')) {
    const ref = new WeakRef(material);
    sceneSamplers.add(ref);
    material.addEventListener('dispose', () => sceneSamplers.delete(ref));
  }
  material.userData.sourceShaderFormKey = context.formKey;
  material.userData.sourceMirrorOnceSamplers = context.mirrorOnceSamplers ?? [];
  if (form.noise_lattice_cache) material.userData.sourceHintCellBounds = form.noise_lattice_cache.cell_range;
  material.userData.sourceGpuProgram = true;
  if (drawMatrices.length)
    material.onBeforeRender = (_renderer, _scene, _camera, _geometry, object) => {
      for (const b of drawMatrices) {
        const value = material.uniforms[b.uniform].value as THREE.Matrix4;
        value.copy(object.matrixWorld);
        if (b.inverse) value.invert();
      }
    };
  if (colorContract.color_space !== 0 || colorContract.tone_mapping !== 0 || colorContract.post_exposure !== 0)
    throw new Error('Grave source output color policy needs a new adapter');
  material.userData.sourceOutputColorSpace = 'Gamma';
  material.userData.sourceGraveParticle = Boolean(context.particleStreams);
  material.userData.sourceGraveSoul = soul;
  material.userData.sourceGraveAction = action;
  material.userData.sourceGraveActivation = activation;
  material.userData.sourceDuelPresentation = presentation;
  material.userData.packedParticleTexcoords = presentation && instanced && !aliasUv;
  material.userData.requiresSceneDepth = sceneBindings.some(binding => binding.pointDepth);
  material.userData.requiresSceneColor = sceneBindings.some(binding => binding.opaque);
  if(sceneBindings.some(binding=>binding.constantZero))material.userData.sourceNativeStaticLightTail=context.scene.nativeStaticLightTail;
  material.userData.sourceSamplerPolicy =
    form.name === 'MDPro3/CloseUp'
      ? 'single-mip-linear-unorm8-d3d11-warp'
      : material.userData.requiresSceneDepth
        ? 'color-single-mip-linear-floor8; scene-depth-point-clamp'
        : 'single-mip-linear-d3d11-warp-floor8';
  return material;
}
