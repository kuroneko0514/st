import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import * as T from 'three';
import GLSLDecoder from 'three/addons/transpiler/GLSLDecoder.js';

// Keep the production loader, shader packs, geometry and animator. Only the
// browser resource/audio adapters are replaced. Textures retain their real paths.
let uvImports = 0;
let tangentImports = 0;
const mocks = {
  ResourceMedia: `import * as T from 'three';
    export class ResourceTextureLoader {
      load(url) { const texture = new T.Texture(); texture.name = url; return texture; }
    }`,
  ResourceLoader: `import { readFileSync } from 'node:fs';
    export async function resourceFetch(path) {
      const text = readFileSync(path, 'utf8');
      return { ok: true, text: async () => text, json: async () => JSON.parse(text) };
    }`,
  ResourceConfig: `export const assetURL = path => new URL('../assets/' + path, import.meta.url).pathname;`,
  FieldSoundPlayer: 'export const fieldSoundPlayer = { preload: async () => {}, playSound: async () => {} };',
};
registerHooks({
  resolve(specifier, context, next) {
    const name = specifier.split('/').at(-1);
    if (specifier.includes('?') || Object.hasOwn(mocks, name)) {
      const url = new URL('./__' + (specifier.includes('?') ? 'other' : name) + '.mjs', import.meta.url);
      return { shortCircuit: true, url: url.href };
    }
    try { return next(specifier, context); }
    catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
  load(url, context, next) {
    if (url.endsWith('/source_field_static_uvs.json')) uvImports++;
    if (url.endsWith('/source_field_static_tangents.json')) tangentImports++;
    if (url.includes('/__') && url.endsWith('.mjs'))
      return { shortCircuit: true, format: 'module', source: mocks[url.split('/__').at(-1).slice(0, -4)] ?? 'export default ""' };
    if (url.endsWith('.json'))
      return { shortCircuit: true, format: 'module', source: 'export default ' + readFileSync(new URL(url), 'utf8') };
    return next(url, context);
  },
});
const { FieldModelLoader } = await import('../src/core/renderer/FieldModelLoader.ts');
const { bindFieldVertexInputs, bindMaterialProperties } = await import('../src/core/renderer/SourceMaterial.ts');
const { bindSourceClip } = await import('../src/core/animation/DamageAnimationPlayer.ts');
const data = name => readFileSync(new URL('../assets/data/source_field_' + name + '.json', import.meta.url));
const uvTable = JSON.parse(data('static_uvs'));
const tangentTable = JSON.parse(data('static_tangents'));
const acceptance = JSON.parse(data('native_acceptance'));
const extension = acceptance.archive_extension;
const { setSourceFastTextureSampling } = await import('../src/core/renderer/SourceGraveMaterial.ts');
const { renderSourceFieldDepth, sourceFieldDepthMaterial, writesFieldDepth } = await import('../src/core/renderer/SourceFieldDepth.ts');
setSourceFastTextureSampling(true);

function advance(runtime, seconds) {
  for (let i = 0; i < seconds * 15; i++) runtime.update(1 / 15);
}
function visibleMeshes(group) {
  group.updateMatrixWorld(true);
  const meshes = [];
  group.traverseVisible(o => { if (o.isMesh && !o.isInstancedMesh) meshes.push(o); });
  return meshes;
}

async function exercise(group, inspectPhase1) {
  const runtime = group.userData.originalRuntime;
  const phase = number => {
    const found = runtime.inspect().layers.some(layer =>
      layer.state === 'Phase' + number && runtime.document.controllers.some(controller =>
        controller.root_path === layer.root && controller.graph.layers.some(item =>
          item.name === layer.layer && controller.graph.state_machines[item.state_machine_index].states
            .some(state => state.name === 'Phase4'))));
    assert.ok(found, group.name + ' damage layer Phase' + number);
    if (group.userData.matId === 'Mat_040')
      assert.equal(visibleMeshes(group).length, [0, 35, 37, 41, 47][number]);
  };
  const signature = () => visibleMeshes(group).map(mesh => mesh.id);
  advance(runtime, 60);
  phase(1);
  const initial = signature();
  await inspectPhase1();
  runtime.tap();
  advance(runtime, 20);
  assert.equal(runtime.inspect().tapRemaining, 0);
  const damage = i => runtime.trigger('DamagePhase' + (i - 1) + 'ToPhase' + i);
  for (const i of [2, 3, 4]) {
    damage(i);
    advance(runtime, 12);
    phase(i);
  }
  runtime.seekPhase(1);
  runtime.tap();
  for (const i of [2, 3, 4]) damage(i);
  advance(runtime, 20);
  phase(4);
  runtime.seekPhase(1);
  advance(runtime, 60);
  phase(1);
  assert.deepEqual(signature(), initial, group.name + ' reset');
}

// Local Unity coordinates before DuelBoardRoot reflects X. Mirroring the
// third far probe exactly hits endb_m_05 on near, so use its adjacent face.
function checkFloor(group) {
  const near = group.userData.side === 'near';
  const probes = near
    ? [[0, -20, 172], [-10, -17, 28], [7.5, -10, 603], [0, -9.51, 283], [8.6, -2, 426]]
    : [[0, 20, 312], [10, 17, 505], [-8.6, 10, 85], [0, 9.51, 289], [-8.6, 2, 30]];
  const meshes = visibleMeshes(group);
  const camera = new T.Vector3(0, 95, -37);
  for (const [x, z, face] of probes) {
    const direction = new T.Vector3(x, -0.09873, z).sub(camera).normalize();
    const [hit, below] = new T.Raycaster(camera, direction).intersectObjects(meshes, false);
    const { geometry } = hit.object;
    assert.equal(hit.object.parent.parent.name, 'endb_01');
    assert.equal(hit.faceIndex, face);
    assert.ok(Math.abs(hit.point.y + 0.09873) < 1e-6);
    assert.equal(below.object.parent.parent.name, 'end');
    assert.ok(Math.abs(below.point.y + 0.45) < 1e-6);
    assert.equal(geometry.attributes.position.count, near ? 853 : 679);
    assert.equal(geometry.index.count, (near ? 619 : 515) * 3);
    const color = geometry.attributes.nativeColor;
    assert.ok(color.array.every((value, i) => i % 4 === 3 || value === 0));
    const material = hit.object.material[hit.face.materialIndex];
    assert.equal(material.name, 'MT_Mat_040_01_' + group.userData.side);
    assert.ok(material.isShaderMaterial && geometry.attributes.nativeUv1);
    assert.match(material.vertexShader, /nativeVertexColor=nativeColor/);
    assert.match(material.vertexShader, /nativeTexcoord1.xy=nativeUv1/);
    assert.ok(material.userData.sourcePropertyUniforms._Damage_opacity);
    assert.ok(material.userData.nativeSceneBindings.some(b => b.name === '_MainLightShadowmapTexture'));
    assert.equal(material.vertexColors, false);
    assert.ok(material.depthTest && material.depthWrite && material.colorWrite);
  }
}

function checkColorClip(group) {
  const path = 'zone_' + group.userData.side + '/Phase2_' + group.userData.side + '/p2b_01';
  const clip = group.userData.originalRuntime.document.clips.find(c => c.clip_name === 'Phase2');
  const target = group.getObjectByName('p2b_01');
  const bindings = clip.bindings.filter(b => b.resolved_path === path && b.type_id === 23 && b.attribute < 0x40000000);
  assert.deepEqual(bindings.map(b => b.attribute), [229608305, 498043761, 766479217, 1034914673]);
  const player = bindSourceClip(group, { ...clip, bindings });
  assert.equal(player.defaultProperties.length, 4);
  assert.equal(bindSourceClip(group, { ...clip, bindings: [{ ...bindings[0], attribute: 123 }] }).defaultProperties.length, 0);
  const m = [target.userData.visualObject.children[0].material].flat()[0];
  const slot = m.uniforms[m.userData.sourcePropertyUniforms._Color];
  slot.value.set(-1, -2, -3, -4);
  player.sample(0);
  assert.deepEqual(slot.value.toArray(), bindings.map(b => clip.constant_values[b.flat_channel_start - clip.channel_layout.channel_storage.constant.start]));
  for (const property of player.defaultProperties) property.restore();
  assert.deepEqual(slot.value.toArray(), m.userData.sourceRule.colors._Color);
}

function checkNative(mesh, m) {
  const rule = m.userData.sourceRule;
  assert.ok(m.isShaderMaterial && m.userData.sourceNativeField === rule.native_field.form);
  if (rule.shader.endsWith('DepthMask01')) {
    assert.ok(!m.colorWrite && m.depthWrite && m.depthTest && writesFieldDepth(m));
    assert.equal(sourceFieldDepthMaterial(m).colorWrite, false);
  }
  if (rule.shader.endsWith('_net')) {
    assert.ok(m.transparent && !m.vertexColors && !m.depthWrite);
    assert.match(m.fragmentShader, /~r\d+\./);
  }
  if (rule.shader.endsWith('040_base') || (rule.shader.endsWith('048_Ground') && rule.floats._AlphaClip === 1)) {
    const depth = sourceFieldDepthMaterial(m);
    assert.ok(depth?.isShaderMaterial && depth.depthWrite && !depth.colorWrite);
    assert.equal(depth.vertexShader, m.vertexShader);
    assert.equal(depth.uniforms, m.uniforms);
    if (rule.shader.endsWith('048_Ground')) {
      assert.equal(depth.fragmentShader, m.fragmentShader);
      assert.match(depth.fragmentShader, /discard;/);
      assert.equal(mesh.renderOrder, 2450);
    }
  }
}

function checkFallback(mesh, m, side, seen) {
  const rule = m.userData.sourceRule;
  const shader = rule.shader.split('/').at(-1);
  const node = mesh.parent.parent.name;
  const count = key => { seen[key] = (seen[key] ?? 0) + 1; };
  const checkMap = filename => {
    assert.ok(m.isMeshBasicMaterial && m.map?.isTexture && mesh.geometry.attributes.uv, m.name);
    assert.equal(m.map.name.split('/').at(-1), filename);
    assert.equal(m.map.colorSpace, T.SRGBColorSpace);
  };
  if (m.name === 'fxm_mat035_fakelight2') {
    count('light');
    assert.match(node, /^Eff_Mat035_lightball \([23]\)$/);
    assert.ok(!m.transparent && !m.depthWrite && m.userData.requiresSceneDepth);
    assert.equal(writesFieldDepth(m), false);
    assert.equal(sourceFieldDepthMaterial(m).visible, false);
  }
  if (m.isMeshBasicMaterial && shader.endsWith('DepthMask01')) {
    count('mask');
    assert.ok(!m.colorWrite && m.depthWrite && m.depthTest && writesFieldDepth(m));
    assert.equal(m.side, [T.DoubleSide, T.BackSide, T.FrontSide][rule.render_state.cull]);
    const depth = sourceFieldDepthMaterial(m);
    assert.ok(depth.visible && !depth.colorWrite && depth.depthWrite && depth.depthTest);
    assert.equal(depth.side, m.side);
  }
  switch (shader) {
    case 'fxs_Mat040_base':
      count('floor');
      checkMap(rule.main_texture);
      assert.equal(m.vertexColors, false);
      assert.ok(m.color.r + m.color.g + m.color.b > 0);
      break;
    case 'fxs_BG_mat019_lightmap_redpipe':
      count('pipe');
      assert.ok(m.vertexColors && mesh.geometry.attributes.color);
      break;
    case 'fxs_mat034_UnlitReceiveShadow_alpha': {
      count('grass');
      checkMap(rule.main_texture);
      assert.equal(m.vertexColors, false);
      const program = { ...T.ShaderLib.basic, uniforms: {} };
      m.onBeforeCompile(program);
      assert.match(program.vertexShader, /fieldWeight = nativeColor\.g/);
      assert.match(program.fragmentShader, /mix\(vec3\(1\.0\), fieldShade, fieldWeight\)/);
      assert.deepEqual(program.uniforms.fieldShade.value.toArray(), rule.colors._ShadeColor.slice(0, 3));
      break;
    }
    case 'fxs_Mat046_net':
      count('net');
      checkMap('Mat_046_04_BaseColor.webp');
      assert.equal(rule.colors._Color[3], 0);
      assert.equal(m.opacity, 1);
      assert.ok(!m.vertexColors && m.transparent && !m.depthWrite && m.side === T.DoubleSide);
      assert.ok(Math.abs(m.alphaTest - 0.608819) < 1e-6);
      break;
    case 'fxs_Mat048_Ground':
      if (rule.floats._AlphaClip !== 1) {
        assert.equal(m.alphaTest, 0);
        break;
      }
      count('clip');
      if (node === 'fence' || node === 'ground_outside') count(node);
      checkMap(rule.main_texture);
      assert.ok(!m.transparent && m.depthWrite && m.alphaTest > 0);
      assert.equal(m.alphaTest, rule.floats._AlphaClipping);
      assert.equal(mesh.renderOrder, 2450);
      const depth = sourceFieldDepthMaterial(m);
      assert.ok(depth.isMeshDepthMaterial && depth.depthWrite && depth.visible && !depth.colorWrite);
      assert.equal(depth.map, m.map);
      assert.equal(depth.alphaTest, m.alphaTest);
      assert.equal(depth.side, m.side);
      break;
    case 'fxs_Mat038_monitor':
      count('monitor');
      checkMap(rule.textures._Texture2D_Main.texture);
      break;
    case 'fxs_MAt042_Crystal':
      count('crystal');
      checkMap('Mat_042_01_BaseColor_' + side + '.webp');
      assert.equal(m.color.getHex(), 0xffffff);
      assert.ok(!m.transparent && m.depthWrite);
      assert.ok(new Set(mesh.geometry.attributes.uv.array).size > 2);
      break;
    case 'fxs_mat022_lipple':
    case 'fxs_Mat025_parallax':
    case 'fxs_BG_Mat026_Rainbow_alpha':
      count('fx');
      assert.ok(m.transparent && m.opacity > 0 && m.blending === T.CustomBlending);
      assert.equal(m.depthWrite, !!rule.render_state.zWrite);
      assert.equal(m.blendSrc, T.SrcAlphaFactor);
      assert.equal(m.blendDst, T.OneMinusSrcAlphaFactor);
      if (shader === 'fxs_Mat025_parallax') {
        checkMap('Mat_025_05_BaseColor_' + side + '.webp');
      } else {
        const ripple = shader === 'fxs_mat022_lipple';
        checkMap(ripple ? 'fxt_Mat022_ripple.webp' : 'Mat_026_03_gradient.webp');
        assert.equal(m.alphaMap.name.split('/').at(-1), ripple ? 'fxt_Mat022_crack.webp' : rule.textures._Alpha_Mask.texture);
        assert.equal(m.alphaMap.colorSpace, T.NoColorSpace);
      }
      break;
  }
}

async function checkAssembly(loader, group, totals) {
  const { matId, side, assetPath } = group.userData;
  const near = side === 'near';
  const nodes = near ? await loader.getNearNodes(matId) : await loader.getFarNodes(matId);
  const rules = await loader.getMaterialRules(matId, side);
  const fallbackRules = Object.fromEntries(Object.entries(rules).map(([k, rule]) => [k, { ...rule, native_field: undefined }]));
  const objects = new Map();
  group.traverse(o => {
    if (o.userData.isUnityNode)
      objects.set(o.userData.sourceObjectId ?? o.userData.animationPath, o);
  });
  assert.equal(objects.size, nodes.length);
  const visible = new Set(visibleMeshes(group));
  const tangents = tangentTable[matId]?.[side];
  const checkTangent = (geometry, mesh) => {
    const row = tangents[mesh.split('_').at(-1)];
    const attribute = geometry.getAttribute('nativeTangent');
    assert.equal(attribute.itemSize, 4, mesh);
    assert.equal(attribute.count, row.vertexCount, mesh);
    assert.deepEqual(attribute.array, new Float32Array(row.tangent), mesh);
  };
  const tested = new Set();
  for (const particle of group.userData.sourceParticles) {
    const { renderer, materials, mesh } = particle.source;
    if (matId === 'Mat_024' && materials[0] === 'fxm_mat024_crl_01_b') checkTangent(particle.geometry, mesh);
    const streams = renderer.m_VertexStreams.join(',');
    const profile = materials[0] + '/' + streams;
    const lanes = {
      fxm_BG_Mat_012_crack_03: ['nativeUv.x,nativeUv.y', 'particleCustom1.x,particleCustom1.y,particleCustom1.z,particleCustom1.w'],
      fxm_BG_mat040_explosion: ['nativeUv.x,nativeUv.y', 'particleCustom1.x,particleCustom1.y,particleCustom1.z,particleCustom1.w'],
      fxm_BG_Mat019_explosion: ['0.0,1.0', 'nativeUv.x,nativeUv.y,0.0,1.0'],
      fxm_mat021_fire_001_k: renderer.m_UseCustomVertexStreams
        ? ['particleStableRandom.x,particleStableRandom.y', 'particleCustom1.x,particleCustom1.y,particleCustom1.z,particleCustom1.w']
        : ['0.0,1.0', 'nativeUv.x,nativeUv.y,0.0,1.0'],
      fxm_mat024_tex_01_k: ['0.0,1.0', 'nativeUv.x,nativeUv.y,0.0,1.0'],
      fxm_mat024_crl_01_b: ['particleStableRandom.x,particleStableRandom.y', 'particleCustom1.x,particleCustom1.y,particleCustom1.z,particleCustom1.w'],
      fxm_BG_mat040_logo2: ['particleCustom1.x,1.0', 'nativeUv.x,nativeUv.y,particleCustom1.x,1.0'],
      fxm_BG_mat040_logo3: ['particleCustom1.x,particleCustom1.y', 'nativeUv.x,nativeUv.y,particleCustom1.x,particleCustom1.y'],
    }[materials[0]];
    if (!lanes || tested.has(profile)) continue;
    tested.add(profile);
    const { defines } = particle.prepareCompile().material;
    assert.equal(defines.SOURCE_PACKED_TEXCOORD0, 'vec4(nativeUv.x,nativeUv.y,' + lanes[0] + ')', profile);
    assert.equal(defines.SOURCE_PACKED_TEXCOORD1, 'vec4(' + lanes[1] + ')', profile);
    if (materials[0] === 'fxm_mat024_crl_01_b')
      assert.equal(defines.SOURCE_PACKED_TEXCOORD2, 'vec4(particleCustom2.x,particleCustom2.y,particleCustom2.z,particleCustom2.w)');
    if (!renderer.m_UseCustomVertexStreams) {
      assert.equal(defines.SOURCE_STABLE_RANDOM_UV, undefined, profile);
      assert.equal(defines.SOURCE_CUSTOM_UV, undefined, profile);
    }
  }
  const seen = {};
  for (const node of nodes) {
    const path = node.path.split('/').slice(1).join('/');
    const object = objects.get(node.source_object_id ?? path);
    assert.equal(object.name, node.name);
    assert.equal(object.userData.animationPath, path);
    if (node.parent_source_object_id) assert.equal(object.parent, objects.get(node.parent_source_object_id));
    if (!node.mesh) continue;
    totals.visuals++;
    const visual = object.userData.visualObject;
    assert.equal(visual.parent, object);
    const parts = visual.children;
    const { geometry } = await loader.skinCache.get(assetPath + '/models/' + (node.skin || node.geometry));
    if (tangents?.[node.mesh_source?.path_id]) checkTangent(geometry, node.mesh);
    const extra = uvTable[matId]?.[side]?.[node.mesh_source?.path_id];
    for (const channel of [1, 2]) {
      const attribute = geometry.attributes['nativeUv' + channel];
      const values = extra?.['uv' + channel];
      if (!values) assert.equal(attribute, undefined, node.path);
      else {
        assert.equal(attribute.count, extra.vertexCount);
        assert.equal(attribute.count, geometry.attributes.position.count);
        assert.deepEqual(attribute.array, new Float32Array(values));
      }
    }
    const queues = new Set(node.materials.map(name => rules[name].render_queue));
    const split = !Array.isArray(parts[0].material);
    if (queues.size > 1) {
      assert.ok(split);
      if (visible.has(parts[0])) {
        totals.mixedQueue++;
        totals.halves.add(group.name);
        if (new Set(node.materials.map(name => rules[name].render_queue > 2500)).size > 1) totals.mixedOpacity++;
      }
    }
    if (node.skin) totals.skins++;
    if (split) {
      assert.equal(parts.length, geometry.groups.length);
      if (queues.size === 1) {
        assert.equal(new Set(parts.map(part => part.material.transparent)).size, 2);
        totals.opacityOnly++;
      }
    } else {
      assert.equal(parts.length, 1);
      assert.equal(parts[0].geometry, geometry);
      assert.deepEqual(parts[0].material.map(m => m.name), node.materials);
    }
    for (const [i, mesh] of parts.entries()) {
      assert.equal(mesh.parent, visual);
      assert.equal(mesh.userData.unadaptedSourceRenderQueues, undefined);
      if (node.skin) {
        assert.ok(mesh.isSkinnedMesh && mesh.skeleton.bones.length > 0);
        assert.equal(mesh.skeleton, parts[0].skeleton);
      }
      if (split) {
        const range = geometry.groups[i];
        assert.equal(mesh.geometry.index, geometry.index);
        for (const [key, attribute] of Object.entries(geometry.attributes))
          assert.equal(mesh.geometry.getAttribute(key), attribute);
        assert.deepEqual(mesh.geometry.drawRange, { start: range.start, count: range.count });
        assert.equal(mesh.material.name, node.materials[range.materialIndex]);
      }
      const materials = [mesh.material].flat();
      assert.equal(new Set(materials.map(m => m.transparent)).size, 1);
      assert.equal(new Set(materials.map(m => m.userData.sourceRule.render_queue)).size, 1);
      if (mesh.geometry.attributes.color)
        assert.equal(mesh.geometry.attributes.nativeColor, mesh.geometry.attributes.color);
      for (const m of materials) {
        assert.ok(group.userData.ownedMaterials.has(m));
        const rule = m.userData.sourceRule;
        if (rule.render_queue !== undefined) assert.equal(mesh.renderOrder, rule.render_queue);
        if (split) {
          for (const [hash, property] of Object.entries(rule.property_hashes)) {
            if (!(property in rule.floats)) continue;
            const key = (Number(hash) | 0x80000000) >>> 0;
            assert.ok(object.userData.sourceMaterialSetters.has(key));
            assert.ok(object.userData.sourceMaterialDefaults.has(key));
          }
        }
        if (extension.bindings.includes([matId, side, m.name].join('/'))) {
          checkNative(mesh, m);
          // Exercise the independent r002 fallback too, without projecting
          // crystal UVs onto the actual shared native geometry.
          const fallback = loader.createMaterialFromRule(m.name, fallbackRules, assetPath).clone();
          const view = new T.BufferGeometry();
          view.attributes = { ...mesh.geometry.attributes };
          bindFieldVertexInputs(view, fallback);
          checkFallback({ geometry: view, parent: mesh.parent, renderOrder: mesh.renderOrder }, fallback, side, seen);
          fallback.dispose();
        } else checkFallback(mesh, m, side, seen);
      }
    }
  }
  const expected = {
    Mat_019: { pipe: 1 }, Mat_022: { fx: 6 }, Mat_025: { fx: 5 }, Mat_026: { fx: 1 },
    Mat_034: { grass: near ? 3 : 4, mask: 1 }, Mat_035: near ? {} : { light: 2 },
    Mat_038: { monitor: near ? 2 : 1 }, Mat_040: { floor: 23 }, Mat_042: { crystal: 7 },
    Mat_046: { net: 1 }, Mat_050: { net: 1 }, Mat_502: { mask: 1 }, Mat_504: { mask: 1 },
    Mat_048: { clip: near ? 11 : 7, fence: 1, ground_outside: 1 },
  };
  assert.deepEqual(seen, expected[matId] ?? {}, group.name);
  if (matId === 'Mat_040') {
    checkFloor(group);
    checkColorClip(group);
  }
}

test('48 fields × both halves: Unity bindings, render groups, fallbacks and seven animation states', async t => {
  const fields = readdirSync(new URL('../assets/mats/', import.meta.url)).filter(id => /^Mat_\d{3}$/.test(id)).sort();
  assert.equal(fields.length, 48);
  const loader = new FieldModelLoader();
  assert.equal(uvImports, 0);
  assert.equal(tangentImports, 0);
  const uvEntries = Object.values(uvTable).flatMap(mat => Object.values(mat).flatMap(side => Object.values(side)));
  assert.equal(uvEntries.filter(v => v.uv1).length, 146);
  assert.equal(uvEntries.filter(v => v.uv2).length, 3);
  const totals = { visuals: 0, skins: 0, mixedQueue: 0, mixedOpacity: 0, opacityOnly: 0, halves: new Set(), states: 0 };
  for (const id of fields) {
    await t.test(id, async () => {
      for (const side of ['near', 'far']) {
        const group = await loader.loadHierarchicalHalf(id, side);
        assert.equal(uvImports, Number(id >= 'Mat_016'), id);
        assert.equal(tangentImports, Number(id >= 'Mat_024'), id);
        try {
          await loader.initializeFieldAnimation(group);
          await exercise(group, () => checkAssembly(loader, group, totals));
          totals.states += 7;
        } finally {
          loader.cancelFieldAnimation(group);
        }
      }
    });
  }
  t.diagnostic(JSON.stringify({ ...totals, halves: totals.halves.size }));
  assert.equal(totals.visuals, 5906);
  assert.equal(totals.skins, 91);
  assert.equal(totals.halves.size, 54);
  assert.equal(totals.mixedQueue, 298);
  assert.equal(totals.mixedOpacity, 44);
  assert.equal(totals.opacityOnly, 32);
  assert.equal(totals.states, 672);
});

// Run the actual prepare/restore and asset registry methods without WebGL or a DOM.
test('one opaque and one cutout depth pass restore visibility, targets and groups on failure', async () => {
  const { default: ts } = await import('typescript');
  const code = readFileSync(new URL('../src/core/renderer/DuelScene3D.ts', import.meta.url), 'utf8');
  const module = { exports: {} };
  const js = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const modules = { three: T, './SourceFieldDepth': { writesFieldDepth, renderSourceFieldDepth },
    './GraveShadows': { GraveShadows: { fieldCasters: () => [] } } };
  new Function('require', 'module', 'exports', js)(name => modules[name] ?? {}, module, module.exports);
  const scene = new T.Scene(), field = new T.Group();
  scene.add(field);
  const geometry = new T.PlaneGeometry();
  const cutout = new T.MeshBasicMaterial({ map: new T.Texture(), alphaTest: 0.1 });
  const mask = new T.MeshBasicMaterial({ transparent: true, colorWrite: false });
  const light = new T.MeshBasicMaterial({ depthWrite: false });
  light.userData.requiresSceneDepth = true;
  const original = [cutout, light];
  const fence = new T.Mesh(geometry, original), shield = new T.Mesh(geometry, mask);
  const glow = new T.Mesh(geometry, light), hidden = new T.Mesh(geometry, light);
  hidden.visible = false;
  field.add(fence, shield, glow, hidden);
  const passes = [], initialTarget = {};
  let target = initialTarget, fail = true;
  const depth = sourceFieldDepthMaterial(cutout);
  assert.match(T.ShaderLib.depth.fragmentShader, /#include <map_fragment>[\s\S]*#include <alphatest_fragment>/);
  assert.match(T.ShaderChunk.alphatest_fragment, /discard/);
  const scene3d = Object.assign(Object.create(module.exports.DuelScene3D.prototype), {
    scene, camera: new T.PerspectiveCamera(), depthScale: 0.5, sourceClock: 0,
    sourceViewport: new T.Vector2(), sourceViewProjection: new T.Matrix4(), lastDepthVP: new T.Matrix4(),
    sourceTimeMaterials: new Set(), scrollableMaterials: new Set(), dynamicAssets: new Map(),
    depthTransparentObjects: new Set(), hiddenDepthObjects: [], transparentCards: [], fieldPickTargets: [],
    sourceDepthMaterial: new T.MeshDepthMaterial(), graveSlots: { current() {}, pickTargets: [] },
    graveShadows: { isEnabled: () => false, inputs: { params: {} } },
    cardModels: { collectTransparentObjects: () => [] },
    cinematics: { cardEffects: { requiresSceneColor: true }, blueEyesFinal: {}, specialFinal: {} },
    gpuProfile: { measure(name, fn) { passes.push(name); fn(); } },
    renderer: {
      getDrawingBufferSize: size => size.set(800, 600),
      extensions: { has: () => false },
      getRenderTarget: () => target,
      setRenderTarget: next => { target = next; },
      render() {
        assert.ok(!hidden.visible && shield.visible && fence.visible);
        assert.equal(glow.visible, target === scene3d.sourceOpaqueTarget);
        assert.equal(shield.material.colorWrite, false);
        if (target === scene3d.sourceOpaqueTarget) {
          assert.equal(fence.material, original);
          assert.equal(shield.material, mask);
          return;
        }
        assert.equal(target, scene3d.sourceDepthTarget);
        assert.equal(target.width, 400);
        assert.equal(fence.material[0], depth);
        assert.equal(fence.material[1].visible, false);
        assert.equal(shield.material, sourceFieldDepthMaterial(mask));
        if (fail) throw Error('controlled depth failure');
      },
    },
  });
  scene3d.registerDynamicAssets(field);
  for (fail of [true, false]) {
    if (fail) assert.throws(() => scene3d.prepareSourceShaders(0, true), /controlled depth failure/);
    else scene3d.prepareSourceShaders(0, true);
    assert.deepEqual(passes.splice(0), ['opaque', 'depth']);
    assert.equal(target, initialTarget);
    assert.equal(scene.overrideMaterial, null);
    assert.equal(fence.material, original);
    assert.equal(shield.material, mask);
    assert.ok(glow.visible && !hidden.visible);
    assert.equal(scene3d.hiddenDepthObjects.length, 0);
  }
  const intervals = [];
  scene3d.graveShadows.setRenderInterval = n => intervals.push(n);
  scene3d.offscreenPassInterval = 6;
  scene3d.cardModels.requiresSceneDepth = true;
  scene3d.applyPixelRatioBounds = () => {};
  scene3d.peripherals = { setPhase() {}, fieldSockets() {}, attachField() {} };
  Object.assign(scene3d.graveSlots, { setPhase() {}, fieldSocket() {}, attachField() {} });
  Object.assign(scene3d, {
    nearThemeRequest: 0, farThemeRequest: 0, currentNearPhase: 1, currentFarPhase: 1,
    boardGroup: new T.Group(), fieldModelLoader: {
      loadNearHalf: async () => new T.Group(), loadFarHalf: async () => new T.Group(),
      initializeFieldAnimation: async () => true, applyFieldPhase: async () => {},
    },
  });
  const frame = () => {
    scene3d.prepareSourceShaders(0, false);
    return passes.splice(0);
  };
  for (const change of [
    () => scene3d.setRenderScale(0.75),
    async () => assert.equal((await scene3d.setNearFieldTheme('Mat_040')).status, 'committed'),
    async () => assert.equal((await scene3d.setFarFieldTheme('Mat_016')).status, 'committed'),
    () => scene3d.setFieldPhase('both', 2, false),
  ]) {
    assert.deepEqual(frame(), []);
    await change();
    assert.deepEqual(intervals.splice(0), [3]);
    assert.equal(scene3d.hasDepthCapture, false);
    assert.deepEqual(frame(), ['opaque', 'depth']);
  }
  for (let i = 1; i < 6; i++) assert.deepEqual(frame(), []);
  assert.deepEqual(frame(), ['opaque', 'depth']);
  scene3d.unregisterDynamicAssets(field);
  assert.equal(scene3d.depthTransparentObjects.size, 0);
  let releases = 0, textures = 0;
  depth.addEventListener('dispose', () => releases++);
  cutout.map.addEventListener('dispose', () => textures++);
  cutout.dispose();
  cutout.dispose();
  assert.deepEqual([releases, textures], [1, 0]);
  for (const resource of [mask, light, cutout.map, geometry, scene3d.sourceDepthMaterial,
    scene3d.sourceDepthTarget, scene3d.sourceOpaqueTarget]) resource.dispose();
});

test('shared group views are released with their source and the bound material setters remain live', async () => {
  const { assignFieldGroups } = await import('../src/core/renderer/SourceRenderQueue.ts');
  const geometry = new T.PlaneGeometry();
  geometry.addGroup(0, 3, 0);
  geometry.addGroup(3, 3, 1);
  const makeVisual = () => {
    const root = new T.Bone(), visual = new T.Group();
    root.add(visual);
    const materials = [2000, 2450].map(render_queue => {
      const material = new T.MeshBasicMaterial();
      material.userData.sourceRule = { render_queue, colors: {}, floats: { _Alpha: 1 }, property_hashes: { 123: '_Alpha' } };
      return material;
    });
    visual.add(new T.Mesh(geometry, materials));
    assignFieldGroups(visual, materials);
    bindMaterialProperties(root, materials);
    root.userData.sourceMaterialSetters.get(0x80000000 + 123)(0.25);
    for (const part of visual.children) assert.equal(part.material.opacity, 0.25);
    return visual.children;
  };
  const a = makeVisual(), b = makeVisual();
  assert.equal(a.length, 2);
  let disposed = 0;
  for (const [i, mesh] of a.entries()) {
    assert.equal(mesh.geometry, b[i].geometry);
    assert.notEqual(mesh.material, b[i].material);
    mesh.geometry.addEventListener('dispose', () => disposed++);
    mesh.material.dispose();
    b[i].material.dispose();
  }
  assert.equal(disposed, 0);
  geometry.dispose();
  geometry.dispose();
  assert.equal(disposed, 2);
});

function parseStage(source, vertex) {
  // The local Three GLSL decoder doesn't implement standalone compound
  // statements. Preserve the local scope of the translator's sincos blocks.
  const guards = [];
  const code = source.replace(/^[ \t]*#(\w+)[ \t]*(.*)$/gm, (_, directive, arg) => {
    switch (directive) {
      case 'include': assert.ok(T.ShaderChunk[arg.slice(1, -1)], arg); break;
      case 'ifdef': case 'ifndef': guards.push(arg); break;
      case 'endif': assert.ok(guards.pop()); break;
      case 'define': assert.equal(arg, 'gl_FragColor nativeOutput'); break;
      default: assert.fail(directive);
    }
    return '';
  });
  assert.equal(guards.length, 0);
  const ast = new GLSLDecoder().parse(code.replace(/\b(?:attribute|in|out) (?=\w+ \w+;)/g, '')
    .replaceAll('{vec4 sourceAngle=', 'if(true){vec4 sourceAngle='));
  const declarations = new Set(ast.body.map(item => item.name));
  for (const name of ['main', 'sourceProgram', vertex ? 'nativeColor' : 'nativeOutput']) assert.ok(declarations.has(name), name);
  for (const [name] of code.matchAll(/\b(?:[rvo]\d+|cb\d+(?:_\d+)?|native\w+|source\w+)\b/g)) {
    if (!declarations.has(name)) assert.ok(new RegExp('\\b(?:[iu]?vec[234]|float|mat4)\\s+' + name + '\\b|,\\s*' + name + '=').test(code), name);
  }
  assert.doesNotMatch(code, /\bsourceTexture\d+|undefined|NaN|Infinity/);
  return {
    varyings: new Map(Array.from(code.matchAll(vertex ? /\bout (\w+) (\w+);/g : /\bin (\w+) (\w+);/g), ([, type, name]) => [name, type])),
    uniforms: [...code.matchAll(/\buniform (\w+) (\w+)(?:\[(\d+)\])?;/g)],
  };
}

function checkUniforms(stage, m) {
  for (const [, type, name, size] of stage.uniforms) {
    const value = m.uniforms[name]?.value;
    const label = m.name + '/' + name;
    if (type === 'float') assert.ok(Number.isFinite(value), label);
    else if (type === 'sampler2DShadow') assert.ok(value?.isDepthTexture && value.compareFunction === T.LessEqualCompare, label);
    else if (type === 'sampler2D') {
      assert.ok(value?.isTexture, label);
      if (name.startsWith('native')) {
        assert.ok(value.userData.preserveColorSpace && value.colorSpace === T.NoColorSpace, label);
        if (value.isDataTexture && value.name === 'archive:Default-Particle') {
          assert.equal(value.generateMipmaps, false);
          assert.equal(value.flipY, false);
          assert.equal(value.magFilter, T.LinearFilter);
          assert.equal(value.minFilter, T.LinearMipmapNearestFilter);
          assert.deepEqual(value.mipmaps.map(level => [level.width, level.height, level.data.length]),
            [64, 32, 16, 8, 4, 2, 1].map(size => [size, size, size * size * 4]));
          const hash = createHash('sha256');
          for (const level of value.mipmaps) hash.update(level.data);
          assert.equal(hash.digest('hex'), '7120d29a22dd998b8d69f3bb0ca561ab7b595aacede42949bea06b5c0e523106');
          assert.match(m.fragmentShader, /return texture\(image,uv\);/);
        } else if (value.isDataTexture) {
          assert.ok(value.userData.nativeBuiltin && /^builtin:(white|black)$/.test(value.name), label);
          assert.equal(value.image.data.length, 4);
        } else {
          const path = value.name.split('/assets/mats/').at(-1);
          assert.match(extension.texture_sources[path], /^[a-f0-9]{64}$/, path);
        }
      }
    } else {
      if (size) assert.equal(value.length, Number(size), label);
      for (const item of size ? value : [value]) {
        assert.equal(item?.['is' + ({ mat4: 'Matrix4', vec2: 'Vector2', vec3: 'Vector3', vec4: 'Vector4' })[type]], true, label);
        assert.ok(item.toArray().every(Number.isFinite), label);
      }
    }
  }
}

test('preserve 469 receipts and parse each new native GLSL pair with both sampler profiles', async t => {
  const sha = input => createHash('sha256').update(input).digest('hex');
  const raw = data('native_programs');
  assert.equal(sha(raw), acceptance.registry_sha256);
  const builder = readFileSync(new URL('../src/core/renderer/SourceNativeFieldMaterial.ts', import.meta.url), 'utf8');
  // Keep the historical builder receipt immutable. Pin this revision too, and
  // verify that reversing only the three tier sampler edits recovers the receipt.
  const current = builder.replaceAll('\r\n', '\n');
  assert.equal(sha(current), '232d7996d4fa1dcacaff0f8c81ff81bffd151237cb7f362dbd58cadddff70700');
  const original = current.replace('getSourceAnisotropy, getSourceFastTextureSampling', 'getSourceFastTextureSampling')
    .replace('fastMip ? getSourceAnisotropy()', 'fastMip ? Math.max(base.anisotropy || 1, 8)')
    .replace('(base.anisotropy || 1) === targetAniso', '(base.anisotropy || 1) >= targetAniso');
  assert.equal(sha(original), acceptance.builder_sha256);
  const registry = JSON.parse(raw);
  const forms = { ...registry.forms }, bindings = { ...registry.bindings };
  for (const key of extension.forms) delete forms[key];
  for (const id of extension.bindings) delete bindings[id];
  assert.equal(Object.keys(forms).length, 469);
  assert.equal(sha(JSON.stringify({ forms, bindings })), 'f0f55cf83afd6efab835930c97cedc94cd391e0af259d9d7a68d0e858662ce68');
  for (const [key, form] of Object.entries(registry.forms)) {
    assert.equal(acceptance.forms[key].vertex_program, form.stages.progVertex.code_sha256);
    assert.equal(acceptance.forms[key].pixel_program, form.stages.progFragment.code_sha256);
  }
  for (const id of Object.keys(extension.differences)) assert.ok(!registry.bindings[id], id);
  assert.ok(extension.forms.length >= 31 && extension.bindings.length >= 89);
  const { ensureNativeFieldPrograms, updateNativeFieldSceneInputs } = await import('../src/core/renderer/SourceNativeFieldMaterial.ts');
  const { graveSceneInputs, createSourceGraveMainLight, createDisabledGraveShadow } = await import('../src/core/renderer/GraveSceneInputs.ts');
  await ensureNativeFieldPrograms();
  const depth = new T.DepthTexture(512, 512);
  const scene = graveSceneInputs(new T.PerspectiveCamera(), createSourceGraveMainLight(), 1,
    new T.Vector2(1024, 1024), createDisabledGraveShadow(), depth);
  scene.textures._CameraOpaqueTexture = new T.Texture({ width: 512, height: 512 });
  const parsed = new Map();
  const stage = (source, vertex) => {
    if (!parsed.has(source)) parsed.set(source, parseStage(source, vertex));
    return parsed.get(source);
  };
  for (const fast of [false, true]) {
    setSourceFastTextureSampling(fast);
    const loader = new FieldModelLoader();
    for (const id of extension.bindings) {
      const [mat, side, ...rest] = id.split('/');
      const rules = await loader.getMaterialRules(mat, side);
      const path = new URL('../assets/mats/' + mat, import.meta.url).pathname;
      const m = loader.createMaterialFromRule(rest.join('/'), rules, path);
      const form = registry.forms[registry.bindings[id].form];
      assert.equal(m.userData.sourceNativeField, registry.bindings[id].form, id);
      updateNativeFieldSceneInputs(m, scene);
      m.uniforms.sourceDepth.value = depth;
      const vs = stage(m.vertexShader, true), fs = stage(m.fragmentShader, false);
      checkUniforms(vs, m);
      checkUniforms(fs, m);
      for (const [name, type] of fs.varyings) assert.equal(vs.varyings.get(name), type, id + '/' + name);
      for (const channel of form.static_uvs ?? []) {
        const key = 'nativeUv' + channel;
        assert.deepEqual(m.defaultAttributeValues[key], [0, 0]);
        assert.match(m.vertexShader, new RegExp('#ifndef USE_INSTANCING\\s+(?:attribute vec2 nativeUv1;\\s+)?attribute vec2 ' + key + ';'));
        assert.ok(m.vertexShader.includes('#ifndef USE_INSTANCING\n        nativeTexcoord' + channel + '.xy=' + key + ';'));
        assert.ok(!form.particle_extra_texcoords && !form.particle_packed_texcoords);
      }
    }
  }
  t.diagnostic(extension.bindings.length * 2 + ' material builds, ' + parsed.size + ' unique GLSL stages');
});

test('real duplicate uniforms use the compiled width with either Unity component encoding', async () => {
  const loader = new FieldModelLoader();
  for (const [mat, side, name, property, width] of [
    ['Mat_034', 'near', 'MT_Mat_034_06_near', '_Wave_scroll', 1],
    ['Mat_035', 'far', 'fxm_mat035_water_004', '_Speed', 2],
    ['Mat_041', 'near', 'fxm_mat041_Fog_001', '_MaskScroll', 2],
    ['Mat_048', 'far', 'fxm_mat048_Puddle_far', '_WaveTexScale', 2],
    ['Mat_051', 'far', 'fxm_mat051_Fire_005', '_Distortion_Scroll_Speed', 2],
  ]) {
    const rules = await loader.getMaterialRules(mat, side);
    const rule = rules[name];
    const root = new T.Object3D();
    const m = loader.createMaterialFromRule(name, rules, mat).clone();
    assert.ok(property in rule.colors && property in rule.floats);
    assert.equal(m.userData.sourcePropertyWidths[property], width);
    const slot = m.uniforms[m.userData.sourcePropertyUniforms[property]];
    const crc = Number(Object.keys(rule.property_hashes).find(key => rule.property_hashes[key] === property));
    bindMaterialProperties(root, [m]);
    const { sourceMaterialSetters: setters, sourceMaterialDefaults: defaults } = root.userData;
    setters.get(0x80000000 + crc)(8);
    setters.get(0x10000000 + crc)(9);
    setters.get(0x40000000 + crc)(10);
    if (width === 1) assert.equal(slot.value, 8);
    else assert.deepEqual(slot.value.toArray().slice(0, 2), [10, 9]);
    for (const key of [0x80000000, 0x50000000, 0]) defaults.get(key + crc)();
    if (width === 1) assert.equal(slot.value, rule.floats[property]);
    else assert.deepEqual(slot.value.toArray(), rule.colors[property]);
    m.dispose();
  }
});

test('KTX2 DFD respects an explicit NoColorSpace on the synchronous handle and its clone', async () => {
  const { applyCompressedTextureToTarget } = await import('../src/core/resources/Ktx2TextureSupport.ts');
  const source = new T.CompressedTexture([], 4, 4);
  source.colorSpace = T.SRGBColorSpace;
  for (const preserve of [false, true]) {
    const target = new T.Texture();
    if (preserve) target.userData.preserveColorSpace = true;
    applyCompressedTextureToTarget(source, target);
    for (const texture of [target, target.clone()]) {
      assert.equal(texture.colorSpace, preserve ? T.NoColorSpace : T.SRGBColorSpace);
      assert.ok(texture.isCompressedTexture);
      assert.equal(!!texture.userData.preserveColorSpace, preserve);
    }
  }
});
