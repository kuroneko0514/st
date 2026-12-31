import * as THREE from 'three';
// Native field shader programs are lazy-loaded via ensureNativeFieldPrograms().
type AcceptedPrograms = Record<string, { pixel_program: string; vertex_program: string }>;
import type { SourceMaterialRule } from './SourceMaterial';
import { getSourceAnisotropy, getSourceFastTextureSampling, resolveSourceShaderHelpers, type SourceGraveSceneInputs } from './SourceGraveMaterial';
import { canMutateTextureAnisotropy } from '../resources/TextureBacking';

interface Signature { semantic: string; index: number }
interface Field {
  name: string; buffer: number; offset: number; width?: number; rows?: number; array_size?: number;
  kind: string; buffer_name: string; material_property?: boolean;
}
interface Stage {
  body: string; registers: number; buffers: Record<string, number>; inputs: number[]; outputs: number[];
  read_slots: Record<string, string>; signatures: { inputs: Record<string, Signature>; outputs: Record<string, Signature> };
  uniform_bindings: Field[]; textures: Array<{ name: string; index: number; source_index?: number; sampler?: number }>;
  derivative_slices?: Array<{ prefix: string; source_expression: string; axis: 'x' | 'y' }>;
}
interface Form { particle_mips_rgba?: string; material_keywords?: string[]; static_uvs?: number[]; name: string; key: string; helpers: string; stages: Record<string, Stage>; defaults: Record<string, number[]>; state: any; scene_depth?: boolean; scene_lighting?: boolean; scene_color?: boolean; static_tangent?: boolean; particle_tangent?: boolean; particle_extra_texcoords?: true | 'custom1-custom2' | 'custom2'; particle_packed_texcoords?: boolean }
export interface NativeFieldBinding {
  form: string; shader: string;
  particle_mip_property?: string;
  particle_uv_alias?: boolean;
  builtin_textures?: Record<string, 'white' | 'black'>;
  texture_settings: Record<string, { color_space: number; mip_count: number; settings: { m_WrapU: number; m_WrapV: number; m_FilterMode: number; m_Aniso: number } }>;
  sampler_states?: Record<string, { m_WrapU: number; m_WrapV: number; m_FilterMode: number; comparison: boolean }>;
}
type NativeFieldData = { forms: Record<string, Form>; bindings: Record<string, NativeFieldBinding> };
let loadedData: (NativeFieldData & { accepted: AcceptedPrograms }) | null = null;
let loadingPromise: Promise<void> | null = null;

export function isNativeFieldProgramsLoaded(): boolean {
  return loadedData !== null;
}

export function ensureNativeFieldPrograms(): Promise<void> {
  if (loadedData !== null) return Promise.resolve();
  if (loadingPromise) return loadingPromise;
  loadingPromise = Promise.all([
    import(/* webpackChunkName: "shaders-field-native" */ '../../../assets/data/source_field_native_programs.json',
      { with: { type: 'json' } }),
    import(/* webpackChunkName: "shaders-field-native" */ '../../../assets/data/source_field_native_acceptance.json',
      { with: { type: 'json' } }),
  ])
    .then(([programs, acceptance]) => {
      const data = (programs.default ?? programs) as NativeFieldData;
      loadedData = { ...data, accepted: (acceptance.default ?? acceptance).forms as AcceptedPrograms };
    })
    .finally(() => {
      loadingPromise = null;
    });
  return loadingPromise;
}

// These original Mat051 programs add a world camera direction to local vertices.
// Keep their execution in Unity space; other accepted programs retain their path.
type SamplerSettings = { m_WrapU: number; m_WrapV: number; m_FilterMode: number };
type PooledSamplerEntry = { key: string; texture: THREE.Texture; refs: number };
const samplerTexturePool = new WeakMap<THREE.Texture, Map<string, PooledSamplerEntry>>();
const compiledFieldGlslCache = new Map<string, { vertexShader: string; fragmentShader: string }>();

function acquireSamplerTexture(base: THREE.Texture, sampler: SamplerSettings): { texture: THREE.Texture; release: () => void } {
  const wrapModes = [THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.MirroredRepeatWrapping];
  const targetWrapS = wrapModes[sampler.m_WrapU];
  const targetWrapT = wrapModes[sampler.m_WrapV];
  const targetFilter = sampler.m_FilterMode === 0 ? THREE.NearestFilter : THREE.LinearFilter;
  const isCompressed = Boolean((base as THREE.CompressedTexture).isCompressedTexture);
  const fastMip = getSourceFastTextureSampling() && sampler.m_FilterMode !== 0 && (!isCompressed || base.mipmaps.length > 1);
  const targetMinFilter = fastMip ? THREE.LinearMipmapLinearFilter : targetFilter;
  const targetGenMip = fastMip && !isCompressed;
  const baseAnisoLocked = canMutateTextureAnisotropy?.(base) === false;
  const targetAniso = fastMip
    ? (baseAnisoLocked ? (base.anisotropy || 1) : getSourceAnisotropy())
    : (base.anisotropy || 1);
  if (
    base.wrapS === targetWrapS &&
    base.wrapT === targetWrapT &&
    base.magFilter === targetFilter &&
    base.minFilter === targetMinFilter &&
    base.generateMipmaps === targetGenMip &&
    (base.anisotropy || 1) === targetAniso
  ) {
    return { texture: base, release: () => {} };
  }
  let variants = samplerTexturePool.get(base);
  if (!variants) {
    variants = new Map();
    samplerTexturePool.set(base, variants);
    if (typeof base.addEventListener === 'function') {
      base.addEventListener('dispose', () => {
        for (const item of variants!.values()) item.texture.dispose();
        variants!.clear();
      });
    }
  }
  const key = `${base.uuid ?? ''}:${sampler.m_WrapU}:${sampler.m_WrapV}:${sampler.m_FilterMode}:${fastMip ? 1 : 0}`;
  let entry = variants.get(key);
  if (!entry) {
    const variant = base.clone();
    variant.wrapS = targetWrapS;
    variant.wrapT = targetWrapT;
    variant.magFilter = targetFilter;
    variant.minFilter = targetMinFilter;
    variant.generateMipmaps = targetGenMip;
    if (fastMip) variant.anisotropy = targetAniso;
    variant.needsUpdate = true;
    entry = { key, texture: variant, refs: 0 };
    variants.set(key, entry);
  }
  entry.refs++;
  let released = false;
  return {
    texture: entry.texture,
    release: () => {
      if (released) return;
      released = true;
      entry!.refs--;
      if (entry!.refs <= 0 && variants!.get(key) === entry) {
        variants!.delete(key);
        entry!.texture.dispose();
      }
    },
  };
}

function fieldGlslCacheKey(form: Form, binding: NativeFieldBinding, rule: SourceMaterialRule, sourceWorldBasis: boolean): string {
  const fastSampling = getSourceFastTextureSampling();
  let key = `${fastSampling ? 'fast' : 'exact'}:${binding.form}:${sourceWorldBasis ? 1 : 0}`;
  if (binding.particle_uv_alias) key += '|field-uv-alias';
  for (const [stageName, stage] of [['progVertex', form.stages.progVertex], ['progFragment', form.stages.progFragment]] as const) {
    for (const tex of stage.textures) {
      const depth = form.scene_depth && tex.name === '_CameraDepthTexture';
      const opaque = form.scene_color && tex.name === '_CameraOpaqueTexture';
      const sampler = binding.sampler_states?.[`${stageName}/${tex.index}`];
      const texFilter = sampler?.m_FilterMode ?? binding.texture_settings[rule.textures[tex.name]?.texture]?.settings.m_FilterMode ?? 1;
      if (fastSampling || (sampler && (depth || opaque)) || form.key === '6fa62df10d1c1b68aee7fc32317e097abbb45966ca5a1670e599e5dd1b639af4') {
        const settings = sampler ?? (opaque
          ? { m_WrapU: 1, m_WrapV: 1, m_FilterMode: 1 }
          : binding.texture_settings[rule.textures[tex.name]?.texture]?.settings);
        if (settings) key += `|${stageName}/${tex.index}:${settings.m_WrapU},${settings.m_WrapV},${settings.m_FilterMode}`;
        else key += `|${stageName}/${tex.index}:f${texFilter}`;
      }
    }
  }
  return key;
}

const WORLD_BASIS_FORMS = new Set([
  '46d572264c447a7bef0885a9a73c0d3a0902132bbe54e5b11744abf9cb3d4389',
  '69434417c2f4373bfc979269461266991f57dc49e57ec5e8f56e4123b4561394',
]);

export function nativeFieldBinding(mat: string, side: string, name: string): NativeFieldBinding | undefined {
  // Keep the accepted Mat_001/002 baseline on its existing programs.
  if (/^Mat_00[12]$/.test(mat)) return undefined;
  if (!loadedData) return undefined;
  const binding = loadedData.bindings[`${mat}/${side}/${name}`];
  if (!binding) return undefined;
  const checked = loadedData.accepted[binding.form];
  const stages = loadedData.forms[binding.form]?.stages as Record<string, Stage & { code_sha256: string }> | undefined;
  return checked && stages?.progFragment.code_sha256 === checked.pixel_program &&
    stages.progVertex.code_sha256 === checked.vertex_program ? binding : undefined;
}

/** Audited exact forward variants; absence is an explicit unadapted path. */
export function sourceNativeFieldMaterial(rule: SourceMaterialRule, textures: Record<string, THREE.Texture>): THREE.ShaderMaterial | null {
  const releaseSamplerTextures: Array<() => void> = [];
  try {
    return buildNativeFieldMaterial(rule, textures, releaseSamplerTextures);
  } catch (error) {
    for (const release of releaseSamplerTextures) release();
    throw error;
  }
}

function buildNativeFieldMaterial(rule: SourceMaterialRule, textures: Record<string, THREE.Texture>, releaseSamplerTextures: Array<() => void>) {
  const binding = rule.native_field;
  if (!binding) return null;
  if (!loadedData) {
    throw new Error('Native field shader programs not loaded; call ensureNativeFieldPrograms() first');
  }
  const form = loadedData.forms[binding.form];
  if (!form || binding.shader !== rule.shader || form.name !== rule.shader) throw new Error('Field shader source identity differs');
  const packed = form.particle_packed_texcoords || binding.particle_uv_alias;
  if (binding.particle_mip_property) {
    const property = binding.particle_mip_property;
    const rgba = Uint8Array.from(atob(form.particle_mips_rgba ?? ''), c => c.charCodeAt(0));
    if (rgba.length !== 21844 || rule.textures[property]?.texture !== 'Default-Particle.webp')
      throw new Error('Invalid archived Default-Particle texture');
    // Unity RGBA32 is already bottom-up. Three manual mip arrays include level 0.
    let offset = 0;
    const levels = Array.from({ length: 7 }, (_, level) => {
      const size = 64 >> level;
      const data = rgba.subarray(offset, offset + size * size * 4);
      offset += data.length;
      return { width: size, height: size, data };
    });
    const map = new THREE.DataTexture(levels[0].data, 64, 64);
    map.name = 'archive:Default-Particle';
    map.userData.preserveColorSpace = true;
    map.mipmaps = levels;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapNearestFilter; // Unity FilterMode.Bilinear
    map.generateMipmaps = false;
    map.needsUpdate = true;
    textures = { ...textures, [property]: map };
    releaseSamplerTextures.push(() => map.dispose());
  }
  if (binding.builtin_textures) {
    textures = { ...textures };
    for (const [name, color] of Object.entries(binding.builtin_textures)) {
      if (textures[name] || (color !== 'white' && color !== 'black')) throw Error('Invalid Unity default: ' + name);
      const c = color === 'white' ? 255 : 0;
      const map = new THREE.DataTexture(new Uint8Array([c, c, c, 255]), 1, 1);
      map.name = 'builtin:' + color;
      map.userData.preserveColorSpace = true;
      map.userData.nativeBuiltin = true;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.magFilter = map.minFilter = THREE.LinearFilter;
      map.needsUpdate = true;
      textures[name] = map;
      releaseSamplerTextures.push(() => map.dispose());
    }
  }
  const sourceWorldBasis = WORLD_BASIS_FORMS.has(binding.form);
  const uniforms: Record<string, THREE.IUniform> = {
    sourceTime: { value: 0 }, sourceScreen: { value: new THREE.Vector2(1, 1) }, sourceViewProjection: { value: new THREE.Matrix4() },
    sourceZBuffer: { value: new THREE.Vector4() }, sourceDepth: { value: null }, sourceMap: { value: Object.values(textures)[0] ?? null },
    sourceCameraPosition: { value: new THREE.Vector3() }, sourceProjection: { value: new THREE.Vector4(1, .3, 1000, .001) },
    sourceOpaqueTexelSize: {value:new THREE.Vector4()},
    sourceDepthTexelSize: {value:new THREE.Vector4()},
    ...(sourceWorldBasis ? {sourceWorldBasis:{value:new THREE.Matrix4()}} : {}),
  };
  const properties: Record<string, string> = {};
  const widths: Record<string, number> = {};
  const glslCacheKey = fieldGlslCacheKey(form, binding, rule, sourceWorldBasis);
  const cachedGlsl = compiledFieldGlslCache.get(glslCacheKey);
  const emitGlsl = !cachedGlsl;
  const samplerBindings: Array<{ uniform: string; source_index: number; settings: NonNullable<NativeFieldBinding['sampler_states']>[string]; vertex: boolean }> = [];
  const sceneBindings: Array<{ name: string; uniform: string; kind: 'vectors' | 'matrices' | 'textures' }> = [];
  const pixelObjectMatrix = form.stages.progFragment.uniform_bindings.some(field =>
    ['unity_ObjectToWorld', 'unity_WorldToObject', 'unity_WorldTransformParams'].includes(field.name));
  const varying = (signature: Signature) => `native_${signature.semantic}_${signature.index}`;
  const build = (stage: Stage, vertex: boolean) => {
    const declarations: string[] = ['uniform float sourceTime; uniform vec2 sourceScreen; uniform vec4 sourceZBuffer; uniform vec4 sourceProjection; uniform vec3 sourceCameraPosition; uniform mat4 sourceViewProjection; uniform vec4 sourceOpaqueTexelSize; uniform vec4 sourceDepthTexelSize;'];
    if (sourceWorldBasis) declarations.push('uniform mat4 sourceWorldBasis;');
    const assignments: string[] = [];
    const covered = new Set<string>();
    if (pixelObjectMatrix) {
      declarations.push(`${vertex ? 'out' : 'in'} mat4 nativeObjectToWorld;`);
      if (vertex) assignments.push(sourceWorldBasis ? 'nativeObjectToWorld=sourceWorldBasis*modelMatrix;' : 'nativeObjectToWorld=modelMatrix;');
    }
    const needed = (buffer: number, register: number, mask: string) => [...mask].some(c => stage.read_slots[`${buffer}/${register}`]?.includes(c));
    const cover = (buffer: number, register: number, mask: string) => { for (const c of mask) covered.add(`${buffer}/${register}/${c}`); };
    for (const field of stage.uniform_bindings) {
      const register = Math.floor(field.offset / 16), start = (field.offset % 16) / 4;
      if (field.kind === 'matrix') {
        if (form.scene_lighting && field.name === '_MainLightWorldToShadow') {
          const name = 'nativeShadowMatrices', count = field.array_size || 1;
          uniforms[name] ??= { value: Array.from({length: count}, () => new THREE.Matrix4()) };
          declarations.push(`uniform mat4 ${name}[${count}];`);
          sceneBindings.push({name: field.name, uniform: name, kind: 'matrices'});
          for (let a = 0; a < count; a++) for (let row = 0; row < 4; row++) {
            const slot = register+a*4+row;
            if (!needed(field.buffer,slot,'xyzw')) continue;
            assignments.push(sourceWorldBasis ? `cb${field.buffer}[${slot}]=(${name}[${a}]*sourceWorldBasis)[${row}];` : `cb${field.buffer}[${slot}]=${name}[${a}][${row}];`);
            cover(field.buffer,slot,'xyzw');
          }
          continue;
        }
        const objectMatrix = vertex ? sourceWorldBasis ? '(sourceWorldBasis*modelMatrix)' : 'modelMatrix' : 'nativeObjectToWorld';
        const glVP = sourceWorldBasis ? vertex ? '(projectionMatrix*viewMatrix*sourceWorldBasis)' : '(sourceViewProjection*sourceWorldBasis)' : vertex ? '(projectionMatrix*viewMatrix)' : 'sourceViewProjection';
        // For depth reconstruction, the source program consumes [0,1] clip Z.
        // Preserve the Web camera/depth convention as one coherent transform;
        // convert the final vertex position back to WebGL [-1,1] clip Z.
        const vp = form.scene_depth ? `(mat4(1,0,0,0,0,1,0,0,0,0,.5,0,0,0,.5,1)*${glVP})` : glVP;
        const expressions: Record<string, string> = { unity_ObjectToWorld: objectMatrix, unity_WorldToObject: `inverse(${objectMatrix})`,
          unity_MatrixVP: vp, unity_MatrixInvVP: `inverse(${vp})`, unity_MatrixV: sourceWorldBasis ? '(viewMatrix*sourceWorldBasis)' : 'viewMatrix', unity_MatrixInvV: sourceWorldBasis ? 'inverse(viewMatrix*sourceWorldBasis)' : 'inverse(viewMatrix)' };
        for (let row = 0; row < 4; row++) {
          if (!needed(field.buffer, register + row, 'xyzw')) continue;
          const expression = expressions[field.name];
          if (field.rows !== 4 || field.array_size! > 1 || !expression) throw new Error(`Unadapted field matrix: ${field.name}`);
          assignments.push(`cb${field.buffer}[${register + row}]=${expression}[${row}];`);
          cover(field.buffer, register + row, 'xyzw');
        }
        continue;
      }
      const mask = 'xyzw'.slice(start, start + field.width!);
      if (!needed(field.buffer, register, mask)) continue;
      const scene: Record<string, string> = {
        _TimeParameters: 'vec4(sourceTime,sin(sourceTime),cos(sourceTime),0.0)',
        _Time: 'vec4(sourceTime/20.0,sourceTime,sourceTime*2.0,sourceTime*3.0)',
        _SinTime: 'sin(vec4(sourceTime/8.0,sourceTime/4.0,sourceTime/2.0,sourceTime))',
        _CosTime: 'cos(vec4(sourceTime/8.0,sourceTime/4.0,sourceTime/2.0,sourceTime))',
        _ProjectionParams: 'sourceProjection', _ZBufferParams: 'sourceZBuffer', _GlobalMipBias: 'vec4(0.0)',
        _ScreenParams: 'vec4(sourceScreen,1.0+1.0/sourceScreen)', _ScaledScreenParams: 'vec4(sourceScreen,1.0+1.0/sourceScreen)',
        _WorldSpaceCameraPos: sourceWorldBasis ? '(sourceWorldBasis*vec4(sourceCameraPosition,1.0))' : 'vec4(sourceCameraPosition,0.0)',
        // These materials render with alpha-to-coverage disabled in WebGL.
        _AlphaToMaskAvailable: 'vec4(0.0)',
      };
      scene.unity_OrthoParams = 'vec4(0.0)';
      if (form.static_tangent || form.particle_tangent) scene.unity_WorldTransformParams = `vec4(0,0,0,determinant(mat3(${vertex?(sourceWorldBasis?'sourceWorldBasis*modelMatrix':'modelMatrix'):'nativeObjectToWorld'}))<0.0?-1.0:1.0)`;
      if (form.scene_color) {
        scene._RTHandleScale = 'vec4(1.0)'; // Full-resolution, non-dynamic render target.
        scene._CameraOpaqueTexture_TexelSize = 'sourceOpaqueTexelSize';
      }
      if (form.scene_depth) {
        scene._RTHandleScale = 'vec4(1.0)';
        scene._CameraDepthTexture_TexelSize = 'sourceDepthTexelSize';
      }
      if (form.scene_lighting && ['_MainLightColor','unity_LightData','_MainLightShadowParams'].includes(field.name)) {
        const name = `nativeScene${field.name}`;
        uniforms[name] ??= { value: new THREE.Vector4() };
        declarations.push(`uniform vec4 ${name};`);
        sceneBindings.push({name: field.name, uniform: name, kind:'vectors'});
        scene[field.name] = name;
      }
      let expression = scene[field.name];
      if (!expression) {
        const transform = field.name.endsWith('_ST') ? rule.textures[field.name.slice(0, -3)] : undefined;
        if (field.buffer_name !== 'UnityPerMaterial' && !transform && !field.material_property) throw new Error(`Unadapted field scene input: ${field.name}`);
        const value = field.width === 1 ? rule.floats[field.name] ?? form.defaults[field.name]?.[0]
          : transform ? [...transform.scale, ...transform.offset] : rule.colors[field.name] ?? form.defaults[field.name];
        if (value === undefined) throw new Error(`Missing field material property: ${field.name}`);
        const name = properties[field.name] ?? `nativeProperty${Object.keys(properties).length}`;
        if (widths[field.name] !== undefined && widths[field.name] !== field.width)
          throw new Error('Inconsistent field uniform width: ' + field.name);
        widths[field.name] = field.width!;
        properties[field.name] = name;
        uniforms[name] ??= { value: typeof value === 'number' ? value : new THREE.Vector4().fromArray(value) };
        declarations.push(`uniform ${field.width === 1 ? 'float' : 'vec4'} ${name};`);
        expression = field.width === 1 ? name : `${name}.${'xyzw'.slice(0, field.width)}`;
      } else expression = `(${expression}).${'xyzw'.slice(0, field.width)}`;
      assignments.push(`cb${field.buffer}[${register}].${mask}=${expression};`);
      cover(field.buffer, register, mask);
    }
    for (const [slot, mask] of Object.entries(stage.read_slots)) for (const c of mask)
      if (!covered.has(`${slot}/${c}`)) throw new Error(`Unbound field constant: ${slot}/${c}`);
    let body = stage.body;
    let derivativeSlices = stage.derivative_slices ?? [];
    for (const texture of stage.textures) {
      const depth = form.scene_depth && texture.name === '_CameraDepthTexture';
      const opaque = form.scene_color && texture.name === '_CameraOpaqueTexture';
      const shadow = form.scene_lighting && texture.name === '_MainLightShadowmapTexture';
      const sampler = binding.sampler_states?.[`${vertex ? 'progVertex' : 'progFragment'}/${texture.index}`];
      if (texture.source_index !== undefined && !sampler) throw new Error('Missing explicit field sampler state');
      if (sampler && Boolean(sampler.comparison) !== Boolean(shadow)) throw new Error('Field sampler comparison kind differs');
      if (!depth && !opaque && !shadow && !textures[texture.name]) throw new Error(`Missing field texture: ${texture.name}`);
      const name = depth ? 'sourceDepth' : opaque ? 'sourceOpaque' : shadow ? 'sourceShadow' : `native${vertex ? 'Vertex' : 'Pixel'}Texture${texture.index}`;
      let map = textures[texture.name];
      const archivedMip = texture.name === binding.particle_mip_property;
      if (sampler && !depth && !opaque && !shadow && !archivedMip) {
        const acquired = acquireSamplerTexture(map, sampler);
        map = acquired.texture;
        releaseSamplerTextures.push(acquired.release);
      }
      if (!depth) uniforms[name] = { value: opaque || shadow ? null : map };
      if (sampler) samplerBindings.push({uniform:name,source_index:texture.source_index!,settings:sampler,vertex});
      if (opaque || shadow) sceneBindings.push({name: texture.name, uniform:name, kind:'textures'});
      declarations.push(`uniform ${shadow?'sampler2DShadow':'sampler2D'} ${name};`);
      if (emitGlsl) body = body.replaceAll(`sourceTexture${texture.index}`, name);
      if (emitGlsl) derivativeSlices = derivativeSlices.map(slice=>({...slice,prefix:slice.prefix.replaceAll(`sourceTexture${texture.index}`,name)}));
      if (shadow) {
        if (sampler && (sampler.m_WrapU !== 1 || sampler.m_WrapV !== 1 || sampler.m_FilterMode === 0))
          throw new Error('Unadapted field shadow sampler profile');
        continue; // The coherent Web shadow profile uses the comparison sampler.
      }
      if (!emitGlsl) continue;
      const helper = `nativeSample${vertex ? 'Vertex' : 'Pixel'}${texture.index}`;
      const fastSampling = getSourceFastTextureSampling();
      const filterMode = sampler?.m_FilterMode ?? binding.texture_settings[rule.textures[texture.name]?.texture]?.settings.m_FilterMode ?? 1;
      if (archivedMip) {
        // Original sample / sample_b with _GlobalMipBias.x = 0 use derivatives in both modes.
        declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return texture(image,uv);}`);
      } else if (fastSampling) {
        if (depth || opaque) {
          declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return textureLod(image,vec2(uv.x,1.0-uv.y),0.0);}`);
        } else if (!vertex && filterMode !== 0) {
          declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return texture(image,uv);}`);
        } else {
          declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return textureLod(image,uv,0.0);}`);
        }
      } else if ((sampler && (depth || opaque)) || form.key === '6fa62df10d1c1b68aee7fc32317e097abbb45966ca5a1670e599e5dd1b639af4') {
        // This derivative-heavy surface amplifies D3D WARP's subtexel floor.
        // Quantize in source texture coordinates, then invert render-target rows.
        const settings = sampler ?? (opaque ? {m_WrapU:1,m_WrapV:1,m_FilterMode:1} : binding.texture_settings[rule.textures[texture.name].texture].settings);
        const wrap = (axis: string, mode: number) => mode === 1 ? `clamp(p.${axis},0,size.${axis}-1)`
          : mode === 2 ? `min(q.${axis},size.${axis}*2-1-q.${axis})` : `((p.${axis}%size.${axis})+size.${axis})%size.${axis}`;
        declarations.push(`vec4 ${helper}Texel(sampler2D image,ivec2 p){ivec2 size=textureSize(image,0);
          ivec2 q=((p%(size*2))+size*2)%(size*2);int x=${wrap('x',settings.m_WrapU)},y=${wrap('y',settings.m_WrapV)};
          return texelFetch(image,ivec2(x,${opaque||depth?'size.y-1-y':'y'}),0);}
          vec4 ${helper}(sampler2D image,vec2 uv){ivec2 size=textureSize(image,0);
          ${settings.m_FilterMode === 0 ? `return ${helper}Texel(image,ivec2(floor(uv*vec2(size))));` : ''}
          vec2 p=floor(uv*vec2(size)*256.0)/256.0-.5;ivec2 b=ivec2(floor(p));vec2 f=fract(p);
          return mix(mix(${helper}Texel(image,b),${helper}Texel(image,b+ivec2(1,0)),f.x),
            mix(${helper}Texel(image,b+ivec2(0,1)),${helper}Texel(image,b+ivec2(1,1)),f.x),f.y);}`);
      } else declarations.push(`vec4 ${helper}(sampler2D image,vec2 uv){return textureLod(image,${depth||opaque?'vec2(uv.x,1.0-uv.y)':'uv'},0.0);}`);
      body = body.replaceAll(`sourceSampleRepeatL0(${name},`, `${helper}(${name},`);
      derivativeSlices = derivativeSlices.map(slice=>({...slice,prefix:slice.prefix.replaceAll(`sourceSampleRepeatL0(${name},`,`${helper}(${name},`)}));
    }
    if (!emitGlsl) return '';
    const fastSampling = getSourceFastTextureSampling();
    const scalarizedBuffers: string[] = [];
    const bufferZeroInits: string[] = [];
    for (const [buffer, size] of Object.entries(stage.buffers)) {
      let canScalarize = fastSampling;
      if (canScalarize) {
        const dynRe = new RegExp(`\\bcb${buffer}\\[(?!\\d+\\])`);
        if (dynRe.test(body)) canScalarize = false;
        else {
          for (const slice of derivativeSlices) {
            if (dynRe.test(slice.prefix) || dynRe.test(slice.source_expression)) {
              canScalarize = false;
              break;
            }
          }
        }
      }
      if (canScalarize) {
        const usedRegs = new Set<number>();
        const refRe = new RegExp(`\\bcb${buffer}\\[(\\d+)\\]`, 'g');
        const collect = (source: string) => {
          for (const match of source.matchAll(refRe)) usedRegs.add(Number(match[1]));
        };
        for (const stmt of assignments) collect(stmt);
        collect(body);
        for (const slice of derivativeSlices) {
          collect(slice.prefix);
          collect(slice.source_expression);
        }
        for (const reg of [...usedRegs].sort((a, b) => a - b)) {
          declarations.push(`vec4 cb${buffer}_${reg};`);
          bufferZeroInits.push(`cb${buffer}_${reg}=vec4(0.0);`);
        }
        scalarizedBuffers.push(buffer);
      } else {
        declarations.push(`vec4 cb${buffer}[${size}];`);
        bufferZeroInits.push(`for(int i=0;i<${size};i++)cb${buffer}[i]=vec4(0.0);`);
      }
    }
    if (scalarizedBuffers.length) {
      const rewriteStaticCbs = (source: string) => {
        let out = source;
        for (const buffer of scalarizedBuffers) {
          out = out.replace(new RegExp(`\\bcb${buffer}\\[(\\d+)\\]`, 'g'), `cb${buffer}_$1`);
        }
        return out;
      };
      body = rewriteStaticCbs(body);
      for (let i = 0; i < assignments.length; i++) assignments[i] = rewriteStaticCbs(assignments[i]);
      derivativeSlices = derivativeSlices.map(slice => ({
        ...slice,
        prefix: rewriteStaticCbs(slice.prefix),
        source_expression: rewriteStaticCbs(slice.source_expression),
      }));
    }
    for (const init of bufferZeroInits) assignments.unshift(init);
    for (const index of stage.inputs) declarations.push(`uvec4 v${index};`);
    for (const index of stage.outputs) declarations.push(`uvec4 o${index};`);
    for (let index = 0; index < stage.registers; index++) declarations.push(`uvec4 r${index};`);
    const outputs: string[] = [], derivatives: string[] = [];
    if (vertex) {
      declarations.push('attribute vec4 nativeColor;\n#include <common>\n#include <skinning_pars_vertex>\n#ifdef USE_INSTANCING\nattribute float particleAlpha; attribute vec4 particleUv; attribute vec4 particleCustom1; attribute vec4 particleCustom2;\n#ifdef SOURCE_STABLE_RANDOM_UV\nattribute vec2 particleStableRandom;\n#endif\n#endif');
      if (form.static_uvs) {
        declarations.push('#ifndef USE_INSTANCING');
        for (const channel of form.static_uvs) declarations.push(`attribute vec2 nativeUv${channel};`);
        declarations.push('#endif');
      }
      assignments.unshift(`vec3 transformed=position;vec3 objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 nativePosition=vec4(transformed,1.0),nativeUv=vec4(uv,0.0,0.0),nativeVertexColor=nativeColor;
        ${form.particle_tangent ? 'vec4 nativeParticleTangent=nativeTangent;' : ''}
        ${form.particle_extra_texcoords || packed ? 'vec4 nativeTexcoord1=vec4(0.0),nativeTexcoord2=vec4(0.0);' : ''}
        ${(form.static_uvs ?? []).map(channel => `vec4 nativeTexcoord${channel}=vec4(0.0);
        #ifndef USE_INSTANCING
        nativeTexcoord${channel}.xy=nativeUv${channel};
        #endif
        `).join('')}#ifdef USE_INSTANCING
        nativePosition=instanceMatrix*nativePosition; objectNormal=transpose(inverse(mat3(instanceMatrix)))*objectNormal;
        ${form.particle_tangent ? 'nativeParticleTangent.xyz=mat3(instanceMatrix)*nativeParticleTangent.xyz;nativeParticleTangent.w*=determinant(mat3(instanceMatrix))<0.0?-1.0:1.0;' : ''}
        nativeUv.xy=nativeUv.xy*particleUv.zw+particleUv.xy; nativeVertexColor.a*=particleAlpha;
        ${form.particle_extra_texcoords ? `nativeUv.zw=particleCustom1.xy;nativeTexcoord1=${form.particle_extra_texcoords==='custom2'?'particleCustom2':'particleCustom1'};nativeTexcoord2=particleCustom2;` : ''}
        #ifdef USE_INSTANCING_COLOR
        nativeVertexColor.rgb*=instanceColor;
        #endif
        #ifdef SOURCE_STABLE_RANDOM_UV
        nativeUv.zw=particleStableRandom;
        #endif
        #ifdef SOURCE_CUSTOM_UV
        nativeUv.zw=SOURCE_CUSTOM_UV==1?particleCustom1.xy:particleCustom2.xy;
        #endif
        #ifdef SOURCE_HORIZONTAL_CUSTOM1X_CUSTOM2X
        nativeUv.zw=vec2(particleCustom1.x,particleCustom2.x);
        #endif
        ${packed ? `
        #ifdef SOURCE_PACKED_TEXCOORD0
        nativeUv=SOURCE_PACKED_TEXCOORD0;
        nativeTexcoord1=SOURCE_PACKED_TEXCOORD1;
        nativeTexcoord2=SOURCE_PACKED_TEXCOORD2;
        #endif` : ''}
        #endif`);
      if (form.static_tangent || form.particle_tangent) declarations.push('attribute vec4 nativeTangent;');
      const inputs: Record<string, string> = { POSITION: 'nativePosition', NORMAL: 'vec4(objectNormal,0.0)', COLOR: 'nativeVertexColor', TEXCOORD: 'nativeUv',
        ...(form.static_tangent ? {TANGENT:'nativeTangent'} : {}), ...(form.particle_tangent ? {TANGENT:'nativeParticleTangent'} : {}) };
      for (const index of stage.inputs) {
        if (!new RegExp(`\\bv${index}\\b`).test(body)) continue;
        const signature = stage.signatures.inputs[index];
        const input = (form.static_uvs?.includes(signature.index) || form.particle_extra_texcoords || packed) && signature.semantic==='TEXCOORD' && [1,2].includes(signature.index)
          ? `nativeTexcoord${signature.index}` : signature.index===0 ? inputs[signature.semantic] : undefined;
        if (!input) throw new Error('Unadapted native vertex input');
        assignments.push(`v${index}=floatBitsToUint(${input});`);
      }
      for (const index of stage.outputs) {
        const signature = stage.signatures.outputs[index];
        if (signature.semantic === 'SV_POSITION') outputs.push(`gl_Position=uintBitsToFloat(o${index});${form.scene_depth ? 'gl_Position.z=gl_Position.z*2.0-gl_Position.w;' : ''}`);
        else { declarations.push(`out vec4 ${varying(signature)};`); outputs.push(`${varying(signature)}=uintBitsToFloat(o${index});`); }
      }
    } else {
      declarations.push('out vec4 nativeOutput;\n#define gl_FragColor nativeOutput');
      const slices = derivativeSlices;
      const liveBody = body+slices.map(slice => slice.prefix+slice.source_expression).join('\n');
      const inputIndices = stage.inputs.filter(index => new RegExp(`\\bv${index}\\b`).test(liveBody));
      for (const index of stage.inputs) {
        if (!inputIndices.includes(index)) continue;
        const signature = stage.signatures.inputs[index];
        if (signature.semantic === 'SV_IsFrontFace') assignments.push(`v${index}=uvec4(gl_FrontFacing?0xffffffffu:0u);`);
        else if (signature.semantic === 'SV_POSITION') assignments.push(`v${index}=floatBitsToUint(vec4(gl_FragCoord.x,sourceScreen.y-gl_FragCoord.y,gl_FragCoord.zw));`);
        else { declarations.push(`in vec4 ${varying(signature)};`); assignments.push(`v${index}=floatBitsToUint(${varying(signature)});`); }
      }
      if (slices.length) {
        for (const index of inputIndices) {
          const sig = stage.signatures.inputs[index];
          if (sig.semantic === 'SV_POSITION') derivatives.push(`uvec4 sourceInput${index}(vec2 d){return floatBitsToUint(vec4(
            gl_FragCoord.x+d.x,sourceScreen.y-gl_FragCoord.y-d.y,gl_FragCoord.zw+dFdx(gl_FragCoord.zw)*d.x+dFdy(gl_FragCoord.zw)*d.y));}`);
          else if (sig.semantic === 'SV_IsFrontFace') derivatives.push(`uvec4 sourceInput${index}(vec2 d){return uvec4(gl_FrontFacing?0xffffffffu:0u);}`);
          else derivatives.push(`uvec4 sourceInput${index}(vec2 d){vec4 n=${varying(sig)}*gl_FragCoord.w;
            return floatBitsToUint((n+dFdx(n)*d.x+dFdy(n)*d.y)/(gl_FragCoord.w+dFdx(gl_FragCoord.w)*d.x+dFdy(gl_FragCoord.w)*d.y));}`);
        }
        for (const [index, slice] of slices.entries()) {
          const args = inputIndices.map(i => `uvec4 v${i}`).join(',');
          const at = (d: string) => inputIndices.map(i => `sourceInput${i}(${d})`).join(',');
          const locals = Array.from({length: stage.registers}, (_, i) => `uvec4 r${i}=uvec4(0u);`).join('');
          derivatives.push(`vec4 sourceDerivativeValue${index}(${args}){${locals}${slice.prefix}return ${slice.source_expression};}
            vec4 sourceDerivative${index}(){vec2 origin=vec2(-mod(floor(gl_FragCoord.x),2.0),1.0-mod(floor(gl_FragCoord.y),2.0));
            vec2 adjacent=origin+${slice.axis==='x'?'vec2(1.0,0.0)':'vec2(0.0,-1.0)'};
            return sourceDerivativeValue${index}(${at('adjacent')})-sourceDerivativeValue${index}(${at('origin')});}`);
        }
      }
      // The source project uses Gamma with Tonemapping=None and exposure=0.
      // Preserve its shader output through both opaque capture and display.
      outputs.push('nativeOutput=uintBitsToFloat(o0);');
    }
    return `${[...new Set(declarations)].join('\n')}\n${resolveSourceShaderHelpers(form.helpers, vertex)}\n${derivatives.join('\n')}\nvoid sourceProgram(){${body}}\nvoid main(){${assignments.join('\n')}\nsourceProgram();${outputs.join('\n')}\n}`;
  };
  const builtVertex = build(form.stages.progVertex, true);
  const builtFragment = build(form.stages.progFragment, false);
  const shaders = cachedGlsl ?? { vertexShader: builtVertex, fragmentShader: builtFragment };
  if (!cachedGlsl) compiledFieldGlslCache.set(glslCacheKey, shaders);
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, toneMapped: false,
    vertexShader: shaders.vertexShader, fragmentShader: shaders.fragmentShader,
    transparent: rule.render_state.src !== 1 || rule.render_state.dst !== 0, depthWrite: rule.render_state.zWrite !== 0,
    side: rule.render_state.cull === 0 ? THREE.DoubleSide : rule.render_state.cull === 1 ? THREE.BackSide : THREE.FrontSide,
  });
  const stateValue = (state: { name: string; val: number }) => rule.floats[state.name] ?? form.defaults[state.name]?.[0] ?? state.val;
  const colorMask = stateValue(form.state.rtBlend0.colMask);
  if (![0, 14, 15].includes(colorMask) || stateValue(form.state.stencilOp.comp) !== 8 ||
    stateValue(form.state.rtBlend0.blendOp) !== 0 || stateValue(form.state.rtBlend0.blendOpAlpha) !== 0)
    throw new Error('Unadapted native field render state');
  material.colorWrite = colorMask !== 0;
  material.userData.sourceColorMask = colorMask;
  material.depthTest = stateValue(form.state.zTest) !== 0;
  (material.defaultAttributeValues as Record<string, number[]>).nativeColor = [1, 1, 1, 1];
  for (const channel of form.static_uvs ?? [])
    (material.defaultAttributeValues as Record<string, number[]>)[`nativeUv${channel}`] = [0, 0];
  // Reuse the exact forward vertex graph for displacement, and the original
  // fragment discard for opaque cutouts that do not read either capture target.
  if (!form.scene_depth && !form.scene_color) {
    if ((form.material_keywords?.includes('_ALPHATEST_ON') || form.name === 'Shader Graphs/fxs_BG_Mat026_UnlitRecieveShadow') &&
        form.stages.progFragment.body.includes('discard;'))
      material.userData.nativeFieldDepth = 'cutout';
    else if (form.name === 'Shader Graphs/fxs_Mat040_base') material.userData.nativeFieldDepth = 'displaced';
  }
  material.userData.sourceGpuProgram = true;
  material.userData.sourceOutputColorSpace = 'Gamma';
  material.userData.requiresSceneDepth = Boolean(form.scene_depth);
  material.userData.requiresSceneColor = Boolean(form.scene_color);
  material.userData.requiresStaticSourceTangent = Boolean(form.static_tangent);
  material.userData.requiresParticleSourceTangent = Boolean(form.particle_tangent);
  material.userData.nativeSceneBindings = sceneBindings;
  material.userData.sourceNativeField = binding.form;
  material.userData.sourceFieldProgram = binding.form;
  material.userData.sourcePropertyUniforms = properties;
  material.userData.sourcePropertyWidths = widths;
  material.userData.nativeSamplerBindings = samplerBindings;
  material.userData.packedParticleTexcoords = Boolean(packed);
  material.userData.fieldUvAlias = Boolean(binding.particle_uv_alias);
  material.addEventListener('dispose', () => { releaseSamplerTextures.forEach(release => release()); });
  material.userData.sourceRule = rule;
  return material;
}

export function updateNativeFieldSceneInputs(material: THREE.ShaderMaterial, scene: SourceGraveSceneInputs): void {
  for (const binding of material.userData.nativeSceneBindings ?? []) {
    const value = scene[binding.kind as 'vectors' | 'matrices' | 'textures'][binding.name];
    if (!value) throw new Error(`Missing field scene input: ${binding.name}`);
    material.uniforms[binding.uniform].value = value;
  }
  if (material.userData.requiresSceneColor) {
    const image = scene.textures._CameraOpaqueTexture?.image as {width?:number;height?:number}|undefined;
    const width = image?.width ?? 0, height = image?.height ?? 0;
    if (!(width > 0 && height > 0)) throw new Error('Missing field opaque target dimensions');
    material.uniforms.sourceOpaqueTexelSize.value.set(1/width,1/height,width,height);
  }
}
