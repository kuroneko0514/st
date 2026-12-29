import * as THREE from 'three';
import programs from '../../../assets/data/source_field_shaders.json' with { type: 'json' };
import type { SourceMaterialRule } from './SourceMaterial';
import { getSourceFastTextureSampling } from './SourceGraveMaterial';

interface Program {
  sha256: string;
  fragment_body: string;
  registers: number;
  buffers: Array<{ buffer: number; offset: number; width: number; name: string }>;
  textures: Array<{ index: number; name: string }>;
  defaults: Record<string, number[]>;
  depth: boolean;
  texture_settings: Record<string, {
    color_space: number; mip_count: number;
    settings: { m_WrapU: number; m_WrapV: number; m_FilterMode: number; m_Aniso: number };
  }>;
}

/** Deliberately limited to the audited Mat_001/002 forward programs. */
export function sourceFieldProgram(rule: SourceMaterialRule): Program | undefined {
  if (!Object.hasOwn(programs, rule.shader)) return undefined;
  return (programs as Record<string, Program>)[rule.shader];
}

export function sourceFieldMaterial(
  rule: SourceMaterialRule,
  textures: Record<string, THREE.Texture>,
): THREE.ShaderMaterial | null {
  const program = sourceFieldProgram(rule);
  if (!program || !textures) return null;
  const map = Object.values(textures).find(texture => texture?.isTexture);
  if (!map) return null;
  const mask = program.depth;
  const uniforms: Record<string, THREE.IUniform> = {
    sourceMap: { value: map },
    sourceTime: { value: 0 },
    sourceDepth: { value: null },
    sourceScreen: { value: new THREE.Vector2(1, 1) },
    sourceViewProjection: { value: new THREE.Matrix4() },
    sourceZBuffer: { value: new THREE.Vector4() },
  };
  const declarations: string[] = [];
  const assignments: string[] = [];
  const properties: Record<string, string> = {};
  for (const [index, binding] of program.buffers.entries()) {
    const target = `cb${binding.buffer}[${Math.floor(binding.offset / 16)}]`;
    const components = 'xyzw'.slice((binding.offset % 16) / 4, (binding.offset % 16) / 4 + binding.width);
    let value: string;
    switch (binding.name) {
      case '_TimeParameters': value = 'vec4(sourceTime,sin(sourceTime),cos(sourceTime),0.0)'; break;
      case '_ProjectionParams': value = 'vec4(1.0)'; break;
      case '_ZBufferParams': value = 'sourceZBuffer'; break;
      case '_GlobalMipBias': value = 'vec4(0.0)'; break;
      default: {
        value = `sourceProp${index}`;
        properties[binding.name] = value;
        declarations.push(`uniform ${binding.width === 1 ? 'float' : 'vec4'} ${value};`);
        uniforms[value] = {
          value: binding.width === 1
            ? (rule.floats[binding.name] ?? program.defaults[binding.name]?.[0] ?? 0)
            : new THREE.Vector4().fromArray(rule.colors[binding.name] ?? program.defaults[binding.name] ?? [0, 0, 0, 0]),
        };
      }
    }
    assignments.push(`${target}.${components}=${binding.width === 1 ? value : `(${value}).${components}`};`);
  }
  for (const texture of program.textures) {
    declarations.push(`uniform sampler2D sourceTexture${texture.index};`);
    uniforms[`sourceTexture${texture.index}`] = {
      value: texture.name === '_CameraDepthTexture' ? null : textures[texture.name] ?? null,
    };
  }
  const scalarizeCb =
    getSourceFastTextureSampling() &&
    !/\bcb[01]\[(?!\d+\])/.test(program.fragment_body);
  let fragBody = program.fragment_body;
  let cbHeader = `
        vec4 cb0[84]; vec4 cb1[16];
        for(int i=0;i<84;i++)cb0[i]=vec4(0.0);
        for(int i=0;i<16;i++)cb1[i]=vec4(0.0);
        ${assignments.join('\n')}
        cb0[69]=sourceViewProjection[0]; cb0[70]=sourceViewProjection[1];
        cb0[71]=sourceViewProjection[2]; cb0[72]=sourceViewProjection[3];`;
  if (scalarizeCb) {
    const used0 = new Set<number>();
    const used1 = new Set<number>();
    const collect = (text: string) => {
      for (const m of text.matchAll(/\bcb([01])\[(\d+)\]/g)) {
        (m[1] === '0' ? used0 : used1).add(Number(m[2]));
      }
    };
    collect(fragBody);
    for (const a of assignments) collect(a);
    const decls: string[] = [];
    for (const r of [...used0].sort((a, b) => a - b)) decls.push(`vec4 cb0_${r}=vec4(0.0);`);
    for (const r of [...used1].sort((a, b) => a - b)) decls.push(`vec4 cb1_${r}=vec4(0.0);`);
    const rewrite = (text: string) => text.replace(/\bcb([01])\[(\d+)\]/g, 'cb$1_$2');
    const vpAssigns: string[] = [];
    for (let row = 0; row < 4; row++) {
      if (used0.has(69 + row)) vpAssigns.push(`cb0_${69 + row}=sourceViewProjection[${row}];`);
    }
    cbHeader = `
        ${decls.join(' ')}
        ${assignments.map(rewrite).join('\n')}
        ${vpAssigns.join(' ')}`;
    fragBody = rewrite(fragBody);
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      #if !defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)
        attribute vec4 color;
      #endif
      varying vec4 sourceUv; varying vec4 sourceVertexColor; varying vec3 sourceWorld;
      #ifdef USE_INSTANCING
        attribute float particleAlpha; attribute vec4 particleUv;
        attribute vec4 particleCustom1; attribute vec4 particleCustom2;
        #ifdef SOURCE_STABLE_RANDOM_UV
          attribute vec2 particleStableRandom;
        #endif
      #endif
      void main(){
        vec4 local=vec4(position,1.0); sourceUv=vec4(uv,0.0,0.0); sourceVertexColor=color;
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
          sourceUv.xy=sourceUv.xy*particleUv.zw+particleUv.xy;
          #ifdef USE_INSTANCING_COLOR
            sourceVertexColor.rgb*=instanceColor;
          #endif
          sourceVertexColor.a*=particleAlpha;
          #ifdef SOURCE_STABLE_RANDOM_UV
            sourceUv.zw=particleStableRandom;
          #endif
          #if defined(SOURCE_CUSTOM_UV)
            #if SOURCE_CUSTOM_UV == 1
              sourceUv.z=particleCustom1.x;
              #if SOURCE_CUSTOM_UV_COMPONENTS >= 2
                sourceUv.w=particleCustom1.y;
              #endif
            #else
              sourceUv.z=particleCustom2.x;
              #if SOURCE_CUSTOM_UV_COMPONENTS >= 2
                sourceUv.w=particleCustom2.y;
              #endif
            #endif
          #endif
        #endif
        sourceWorld=(modelMatrix*local).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader: `
      uniform float sourceTime; uniform sampler2D sourceDepth;
      uniform vec2 sourceScreen; uniform mat4 sourceViewProjection; uniform vec4 sourceZBuffer;
      ${declarations.join('\n')}
      varying vec4 sourceUv; varying vec4 sourceVertexColor; varying vec3 sourceWorld;
      vec4 sourceMask(vec4 a,vec4 b){return mix(vec4(0.0),a,notEqual(b,vec4(0.0)));}
      void main(){
        ${cbHeader}
        vec4 v0=vec4(gl_FragCoord.x,sourceScreen.y-gl_FragCoord.y,0.0,0.0);
        vec4 v1=${mask ? 'vec4(sourceWorld,0.0)' : 'sourceUv'};
        vec4 v2=${mask ? 'sourceUv' : 'sourceVertexColor'};
        vec4 v3=sourceVertexColor;
        ${Array.from({ length: program.registers }, (_, index) => `vec4 r${index}=vec4(0.0);`).join('\n')}
        vec4 o0=vec4(0.0);
        ${fragBody}
        gl_FragColor=o0;
      }`,
    transparent: true,
    toneMapped: false,
    depthWrite: rule.render_state.zWrite !== 0,
    side: rule.render_state.cull === 0 ? THREE.DoubleSide : rule.render_state.cull === 1 ? THREE.BackSide : THREE.FrontSide,
  });
  // Source soul geometry has no color stream; leaf shadows carry RGBA.
  // WebGL's constant vertexAttrib3fv supplies the missing alpha as 1.
  material.defaultAttributeValues.color = [1, 1, 1];
  material.userData.sourceGpuProgram = true;
  material.userData.sourceOutputColorSpace = 'Gamma';
  material.userData.sourceFieldProgram = program.sha256;
  material.userData.sourcePropertyUniforms = properties;
  material.userData.requiresSceneDepth = program.depth;
  return material;
}
