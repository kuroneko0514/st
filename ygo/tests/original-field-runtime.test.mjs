import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(specifier + '.ts', context);
      throw error;
    }
  },
});
const { OriginalFieldRuntime } = await import('../src/core/animation/OriginalFieldRuntime.ts');
const { SourceParticles, sourceParticleCustomData, sourceParticleCurve } =
  await import('../src/core/renderer/SourceParticles.ts');

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
function install(mat, side = 'near') {
  const nodes = read(`../assets/mats/${mat}/${side}_nodes_full.json`);
  const document = read(`../assets/mats/${mat}/field_animations_${side}.json`);
  const group = new THREE.Group(),
    objects = new Map(),
    audio = [];
  for (const node of nodes) {
    const object = new THREE.Bone();
    object.name = node.name;
    object.userData.isUnityNode = true;
    object.position.fromArray(node.position);
    object.quaternion.fromArray(node.rotation);
    object.scale.fromArray(node.scale);
    object.visible = node.active_self;
    objects.set(node.path, object);
  }
  for (const [path, object] of objects) (objects.get(path.split('/').slice(0, -1).join('/')) ?? group).add(object);
  const runtime = new OriginalFieldRuntime(group, document, name => audio.push(name));
  return { group, nodes, objects, runtime, audio, document };
}

test('Mat_001: original bird appears only on accepted taps and hides after 4.5 seconds', () => {
  const { objects, runtime, audio } = install('Mat_001');
  const bird = objects.get('Mat_001_near/tap2/Mat_001_M07188_near');
  assert.equal(bird.visible, false);
  assert.equal(runtime.tap(), true);
  assert.equal(bird.visible, true);
  assert.equal(runtime.tap(), false);
  assert.equal(audio.length, 2);
  runtime.update(1.1);
  assert.equal(runtime.tap(), false, 'source 4.5s setting must suppress both animation and audio');
  assert.equal(audio.length, 2);
  runtime.update(3.41);
  assert.equal(bird.visible, false);
  assert.equal(runtime.tap(), true);
  assert.equal(audio.length, 4);
  runtime.dispose();
});

test('Mat_002: actual TapAll exit-time and blend return to PhaseAll', () => {
  const { runtime } = install('Mat_002');
  runtime.tap();
  assert.equal(runtime.inspect().layers.find(x => x.layer === 'Tap').state, 'TapAll');
  runtime.update(0.33);
  assert.equal(runtime.inspect().layers.find(x => x.layer === 'Tap').state, 'PhaseAll');
  runtime.update(0.26);
  assert.equal(runtime.inspect().layers.find(x => x.layer === 'Tap').state, 'PhaseAll');
  runtime.dispose();
});

test('source animation evaluates the skinned bird vertices, not only empty bones', () => {
  const { group, objects, runtime, nodes } = install('Mat_001');
  const node = nodes.find(node => node.skin && node.name === 'body');
  const data = read(`../assets/mats/Mat_001/models/${node.skin}`);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(data.skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeight, 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  objects.get(node.path).add(mesh);
  mesh.bind(
    new THREE.Skeleton(
      node.bones.map(path => objects.get(path)),
      data.bindPoses.map(values => new THREE.Matrix4().fromArray(values)),
    ),
    new THREE.Matrix4(),
  );
  runtime.tap();
  group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const before = mesh.getVertexPosition(0, new THREE.Vector3()).clone();
  runtime.update(0.8);
  group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const after = mesh.getVertexPosition(0, new THREE.Vector3());
  assert.ok(after.toArray().every(Number.isFinite));
  assert.ok(before.distanceTo(after) > 0.001, 'the original bird mesh must deform with its source skeleton');
  geometry.dispose();
  mesh.material.dispose();
  runtime.dispose();
});

test('alternate Mat uses the source manager sound identity', () => {
  const { runtime, audio } = install('Mat_801');
  assert.equal(runtime.tap(), true);
  assert.deepEqual(audio, ['SE_FIELD_MAT009_TAP', 'SE_FIELD_MAT009_TAP_P']);
  runtime.dispose();
});

test('disposed source runtime cannot reactivate a removed field or play sound', () => {
  const { runtime, audio } = install('Mat_001');
  runtime.dispose();
  assert.equal(runtime.tap(), false);
  runtime.trigger('TapAll');
  runtime.update(10);
  assert.deepEqual(audio, []);
});

test('forest tap emits the original indexed leaf mesh and expires it using source lifetime', () => {
  const { group, objects, runtime } = install('Mat_002');
  const source = read('../assets/mats/Mat_002/particles_near.json').find(
    source => source.path.includes('/tap/') && source.path.endsWith('/Leaf'),
  );
  const data = read(`../assets/mats/Mat_002/models/${source.mesh}.geometry.json`);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  geometry.setIndex(data.index);
  const material = new THREE.MeshBasicMaterial(),
    object = objects.get(source.path),
    camera = new THREE.PerspectiveCamera();
  const particles = new SourceParticles(object, group, source, geometry, material);
  group.updateMatrixWorld(true);
  particles.update(0.016, camera);
  assert.equal(particles.inspect().count, 0);
  runtime.tap();
  group.updateMatrixWorld(true);
  particles.update(0.016, camera);
  assert.ok(particles.inspect().count > 0);
  assert.equal(particles.renderObject.geometry.index.count, data.index.length);
  const matrix = new THREE.Matrix4();
  particles.renderObject.getMatrixAt(0, matrix);
  assert.ok(matrix.elements.every(Number.isFinite));
  for (let i = 0; i < 150; i++) particles.update(1 / 60, camera);
  assert.equal(particles.inspect().count, 0);
  particles.dispose();
  runtime.dispose();
  geometry.dispose();
  material.dispose();
});

test('consecutive original damage triggers remain latched until the next state can consume them', () => {
  const { runtime } = install('Mat_002');
  for (const next of [2, 3, 4]) runtime.trigger(`DamagePhase${next - 1}ToPhase${next}`);
  for (let i = 0; i < 600; i++) runtime.update(1 / 60);
  assert.equal(runtime.inspect().layers.find(layer => layer.layer === 'All').state, 'Phase4');
  runtime.dispose();
});

test('original fog02 forwards Custom1XY curves in TEXCOORD0.zw, independently of particle color', () => {
  const source = read('../assets/mats/Mat_001/particles_near.json').find(source =>
    source.path.endsWith('/fxp_BG_fog_02_001'),
  );
  assert.deepEqual(source.renderer.m_VertexStreams, [0, 1, 3, 4, 32]);
  const config = source.config.CustomDataModule;
  assert.equal(config.mode0, 1);
  const values = [0, 0, 0, 0];
  sourceParticleCustomData(config, 0, 0.5, 0.5, values);
  assert.equal(values[0], sourceParticleCurve(config.vector0_0, 0.5, 0.5));
  assert.equal(values[1], sourceParticleCurve(config.vector0_1, 0.5, 0.5));
  assert.notEqual(values[0], values[1]);
  const object = new THREE.Object3D(),
    group = new THREE.Group();
  group.add(object);
  group.updateMatrixWorld(true);
  const material = new THREE.ShaderMaterial();
  material.userData.sourceGpuProgram = true;
  material.uniforms.sourceMap = { value: null };
  const geometry = new THREE.PlaneGeometry(1, 1);
  const particles = new SourceParticles(object, group, source, geometry, material);
  particles.play();
  for (let frame = 0; frame < 300 && !particles.inspect().count; frame++)
    particles.update(1 / 60, new THREE.PerspectiveCamera());
  assert.ok(particles.inspect().count > 0);
  // Particle stream defines belong to the allocated material clone.
  const activeMaterial = particles.sourceMaterial;
  assert.notEqual(activeMaterial, material);
  assert.equal(material.defines.SOURCE_CUSTOM_UV, undefined);
  assert.equal(activeMaterial.defines.SOURCE_CUSTOM_UV, 1);
  assert.equal(activeMaterial.defines.SOURCE_CUSTOM_UV_COMPONENTS, 2);
  assert.ok(particles.renderObject.geometry.getAttribute('particleCustom1').array.every(Number.isFinite));
  particles.dispose();
});

for (const mat of readdirSync(new URL('../assets/mats/', import.meta.url)).filter(name => /^Mat_\d+$/.test(name)))
  for (const side of ['near', 'far']) {
    test(`${mat} ${side}: original controller graphs run start, tap, damage and teardown`, () => {
      const { runtime, objects, document } = install(mat, side);
      assert.equal(document.schema_version, 2);
      runtime.trigger('StartToPhase1');
      for (let i = 0; i < 15; i++) runtime.update(1 / 30);
      runtime.tap();
      for (let i = 0; i < 15; i++) runtime.update(1 / 30);
      runtime.trigger('PhaseToDamagePhaseAll');
      for (const next of [2, 3, 4]) runtime.trigger(`DamagePhase${next - 1}ToPhase${next}`);
      for (let i = 0; i < 90; i++) runtime.update(1 / 30);
      for (const object of objects.values())
        assert.ok([...object.position, ...object.quaternion, ...object.scale].every(Number.isFinite));
      runtime.dispose();
      assert.equal(runtime.tap(), false);
    });
  }

test('Mat_012: seeking P1 completes the separate source start-fog controller', () => {
  for (const side of ['near','far']) {
    const { runtime, objects } = install('Mat_012',side);
    const fog = [...objects.values()].find(object=>object.name===`Mat_012_start_fog_${side}`);
    assert.ok(fog);
    let alpha;
    fog.userData.sourceMaterialSetters = new Map([[2333735666, value=>{alpha=value;}]]);
    runtime.trigger('StartToPhase1');
    for(let frame=0;frame<240;frame++)runtime.update(1/60);
    assert.equal(alpha,0,'the authored entrance finishes at zero Alpha');
    runtime.seekPhase(1);
    assert.equal(alpha,0,`${side}: resetting a default-P1 main layer must also settle the entrance`);
    runtime.dispose();
  }
});

test('all 96 half-fields reconstruct P1 before rapid damage and after a P4 reset', () => {
  for (const mat of readdirSync(new URL('../assets/mats/', import.meta.url)).filter(name => /^Mat_\d+$/.test(name)))
    for (const side of ['near', 'far']) {
      const { runtime, document } = install(mat, side);
      const layers = document.controllers.flatMap(controller => controller.graph.layers.filter(layer => {
        const names = controller.graph.state_machines[layer.state_machine_index].states.map(state => state.name);
        return names.includes('Phase1') && names.includes('Phase4');
      }).slice(0, 1).map(layer => ({ root: controller.root_path, layer: layer.name })));
      const states = () => runtime.inspect().layers.filter(layer => layers.some(expected =>
        layer.root === expected.root && layer.layer === expected.layer));
      assert.ok(layers.length, `${mat}/${side} has source phase layers`);
      runtime.seekPhase(1);
      assert.ok(states().every(layer => layer.state === 'Phase1'), `${mat}/${side} initial seek: ${JSON.stringify(states())}`);
      for (let phase = 2; phase <= 4; phase++) runtime.trigger(`DamagePhase${phase - 1}ToPhase${phase}`);
      for (let frame = 0; frame < 1200; frame++) runtime.update(1 / 60);
      assert.ok(states().every(layer => layer.state === 'Phase4'), `${mat}/${side} rapid damage: ${JSON.stringify(states())}`);
      runtime.seekPhase(1);
      assert.ok(states().every(layer => layer.state === 'Phase1'), `${mat}/${side} P4 reset: ${JSON.stringify(states())}`);
      runtime.dispose();
    }
});

test('Mat_018 and Mat_041 keep StartToPhase1 permanent field geometry visible past 4 seconds while hiding low-end variants', () => {
  for (const side of ['near', 'far']) {
    const { runtime, objects } = install('Mat_018', side);
    runtime.trigger('StartToPhase1');
    for (let i = 0; i < 600; i++) runtime.update(1 / 60); // 10s elapsed (> 4.0s active_time)
    for (const rel of [
      'duefield/ground_duefield',
      'ground_out',
      'duefield/groundHexagon01',
      'Hexagon02',
      `fxp_mat018_BG_light_001_${side}`,
    ]) {
      const node = objects.get(`Mat_018_${side}/${rel}`);
      assert.ok(node, `Mat_018_${side}/${rel} exists`);
      assert.equal(node.visible, true, `Mat_018_${side}/${rel} must stay visible after 10s`);
    }
    for (const rel of [
      'duefield/ground_duefield_low',
      'ground_out_low',
      'duefield/groundHexagon01_low',
      `fxp_mat018_BG_light_001_${side}_lowend`,
    ]) {
      const node = objects.get(`Mat_018_${side}/${rel}`);
      assert.ok(node, `Mat_018_${side}/${rel} exists`);
      assert.equal(node.visible, false, `Mat_018_${side}/${rel} low-end variant must stay hidden`);
    }
    runtime.seekPhase(2);
    assert.equal(objects.get(`Mat_018_${side}/duefield/ground_duefield`).visible, true);
    assert.equal(objects.get(`Mat_018_${side}/ground_out`).visible, true);
    runtime.dispose();
  }

  for (const side of ['near', 'far']) {
    const { runtime, objects } = install('Mat_041', side);
    runtime.trigger('StartToPhase1');
    for (let i = 0; i < 600; i++) runtime.update(1 / 60);
    assert.equal(objects.get(`Mat_041_${side}/fence_high`).visible, true, `Mat_041_${side}/fence_high must stay visible`);
    assert.equal(objects.get(`Mat_041_${side}/fence_low`).visible, false, `Mat_041_${side}/fence_low must stay hidden`);
    runtime.dispose();
  }
});
