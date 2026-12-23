/** GLSL adapter for exported DXBC. No hand-painted glitter or CSS blend substitutes. */
export type NativeProgram = {
  body: string; registers: number; buffers: Record<string, number>; inputs: number[]; outputs: number[];
  read_slots: Record<string, string>;
  signatures: { inputs: Record<string, { semantic: string; index: number }>; outputs: Record<string, { semantic: string; index: number }> };
};
export type NativeField = { name: string; buffer: number; offset: number; width?: number; kind: string; rows?: number };
export type NativeStage = { program_index: string; uniform_bindings: NativeField[]; textures: { name: string; index: number; sampler: number }[] };
export type TextureRecord = { path: string; colorSpace: number; mipCount: number; settings: { m_FilterMode: number; m_WrapU: number; m_WrapV: number } };
export type FinishMaterial = {
  form: { helpers: string; defaults: Record<string, number[]>; programs: Record<string, NativeProgram>; passes: { stages: Record<string, NativeStage> }[] };
  floats: Record<string, number>; colors: Record<string, number[]>; textures: Record<string, TextureRecord>;
};
export function finishShader(material: FinishMaterial, vertex: boolean): string {
  const stage = material.form.passes[0].stages[vertex ? 'progVertex' : 'progFragment'];
  const p = material.form.programs[stage.program_index];
  const prefix = vertex ? 'vs' : 'ps';
  const declarations = ['#version 300 es', 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;', 'uniform vec2 viewport;'];
  for (const [buffer, size] of Object.entries(p.buffers)) declarations.push(`uniform vec4 ${prefix}cb${buffer}[${size}];`);
  for (const index of p.inputs) declarations.push(`uvec4 v${index};`);
  for (const index of p.outputs) declarations.push(`uvec4 o${index};`);
  for (let i = 0; i < p.registers; i++) declarations.push(`uvec4 r${i};`);
  for (const t of stage.textures) declarations.push(`uniform sampler2D sourceTexture${t.index};`);
  const init = [...p.outputs.map(i => `o${i}=uvec4(0u);`), ...Array.from({ length: p.registers }, (_, i) => `r${i}=uvec4(0u);`)];
  const output: string[] = [];
  const varying = (s: { semantic: string; index: number }) => `vary_${s.semantic}_${s.index}`;
  if (vertex) {
    declarations.push('layout(location=0) in vec2 position;');
    for (const i of p.inputs) {
      const s = p.signatures.inputs[i];
      const value = s.semantic === 'POSITION' ? 'vec4(position,0.0,1.0)'
        : s.semantic === 'TEXCOORD' ? 'vec4(position*.5+.5,0.0,0.0)'
          : s.semantic === 'NORMAL' ? 'vec4(0.0,0.0,-1.0,0.0)'
            : s.semantic === 'TANGENT' ? 'vec4(1.0,0.0,0.0,-1.0)' : 'vec4(1.0)';
      init.push(`v${i}=floatBitsToUint(${value});`);
    }
    for (const i of p.outputs) {
      const s = p.signatures.outputs[i];
      if (s.semantic === 'SV_POSITION') output.push(`gl_Position=uintBitsToFloat(o${i}); gl_Position.z=gl_Position.z*2.0-gl_Position.w;`);
      else { declarations.push(`out vec4 ${varying(s)};`); output.push(`${varying(s)}=uintBitsToFloat(o${i});`); }
    }
  } else {
    declarations.push('out vec4 pixel;');
    for (const i of p.inputs) {
      const s = p.signatures.inputs[i];
      if (s.semantic === 'SV_POSITION') init.push(`v${i}=floatBitsToUint(vec4(gl_FragCoord.x,viewport.y-gl_FragCoord.y,gl_FragCoord.zw));`);
      else { declarations.push(`in vec4 ${varying(s)};`); init.push(`v${i}=floatBitsToUint(${varying(s)});`); }
    }
    output.push('pixel=uintBitsToFloat(o0);');
  }
  const body = p.body.replace(/\bcb(\d+)\[/g, `${prefix}cb$1[`);
  return `${declarations.join('\n')}\n${material.form.helpers}\nvoid sourceProgram(){${body}}\nvoid main(){${init.join('\n')}sourceProgram();${output.join('\n')}}`;
}
