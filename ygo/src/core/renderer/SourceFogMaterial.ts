import * as THREE from 'three';
import sourcePrograms from '../../../assets/data/source_fog_shaders.json' with { type: 'json' };
import type { SourceMaterialRule } from './SourceMaterial';

export function sourceFogProgram(rule: SourceMaterialRule) {
  if (!Object.hasOwn(sourcePrograms, rule.shader)) return undefined;
  return (
    sourcePrograms as Record<string, { fragment_body: string; depth: boolean; defaults: Record<string, number> }>
  )[rule.shader];
}

export function sourceFogMaterial(rule: SourceMaterialRule, map: THREE.Texture | null): THREE.ShaderMaterial | null {
  const program = sourceFogProgram(rule);
  if (!program) return null;
  const depth = program.depth;
  const color = rule.colors._Color01;
  const speed = rule.floats._Speed ?? program.defaults._Speed;
  if (!map || !color || color.length < 4 || !color.every(Number.isFinite) || !Number.isFinite(speed)) return null;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sourceMap: { value: map },
      sourceDepth: { value: null },
      sourceTime: { value: 0 },
      sourceScreen: { value: new THREE.Vector2(1, 1) },
      sourceViewProjection: { value: new THREE.Matrix4() },
      sourceZBuffer: { value: new THREE.Vector4() },
      sourceColor: { value: new THREE.Vector4().fromArray(color) },
      sourceSpeed: { value: speed },
    },
    vertexShader: `
      #if !defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)
        attribute vec4 color;
      #endif
      varying vec4 sourceUv; varying vec4 sourceVertexColor; varying vec3 sourceWorld;
      #ifdef USE_INSTANCING
        attribute float particleAlpha; attribute vec4 particleUv;
        attribute vec4 particleCustom1; attribute vec4 particleCustom2;
      #endif
      void main(){
        vec4 local=vec4(position,1.0); sourceUv=vec4(uv,0.0,0.0); sourceVertexColor=color;
        #ifdef USE_INSTANCING
          local=instanceMatrix*local;
          sourceUv.xy=sourceUv.xy*particleUv.zw+particleUv.xy;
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
          sourceVertexColor.a*=particleAlpha;
        #endif
        sourceWorld=(modelMatrix*local).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*local;
      }`,
    fragmentShader: `
      uniform sampler2D sourceMap; uniform sampler2D sourceDepth;
      uniform float sourceTime; uniform float sourceSpeed; uniform vec4 sourceColor;
      uniform vec2 sourceScreen; uniform mat4 sourceViewProjection; uniform vec4 sourceZBuffer;
      varying vec4 sourceUv; varying vec4 sourceVertexColor; varying vec3 sourceWorld;
      void main(){
        vec4 cb0[84]; vec4 cb1[3];
        cb0[4]=vec4(sourceScreen,0.0,0.0); cb0[5]=vec4(0.0);
        // URP ShaderGraph TimeParameters = time, sin(time), cos(time).
        cb0[19]=vec4(sourceTime,sin(sourceTime),cos(sourceTime),0.0);
        cb0[21]=vec4(1.0); cb0[23]=sourceZBuffer; cb0[24]=vec4(0.0);
        cb0[76]=sourceViewProjection[0]; cb0[77]=sourceViewProjection[1];
        cb0[78]=sourceViewProjection[2]; cb0[79]=sourceViewProjection[3];
        cb1[1]=vec4(sourceSpeed,0.0,0.0,0.0); cb1[2]=sourceColor;
        vec4 v0=vec4(gl_FragCoord.x,sourceScreen.y-gl_FragCoord.y,0.0,0.0);
        vec4 v1=sourceUv;
        vec4 v2=${depth ? 'vec4(sourceWorld,0.0)' : 'sourceVertexColor'};
        vec4 r0=vec4(0.0),r1=vec4(0.0),r2=vec4(0.0),r3=vec4(0.0),o0=vec4(0.0);
        ${program.fragment_body}
        gl_FragColor=o0;
      }`,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  material.defaultAttributeValues.color = [1, 1, 1];
  material.userData.requiresSceneDepth = depth;
  material.userData.sourceGpuProgram = true;
  material.userData.sourceOutputColorSpace = 'Gamma';
  return material;
}
