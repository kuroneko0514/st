import * as THREE from 'three';
import type { CardModelView } from '../cards/CardModelLibrary';
import contract from '../../../assets/cinematics-28/contract.json' with { type: 'json' };
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import lighting from '../../../assets/cinematics-28/native-lighting.json' with { type: 'json' };
import cutinBackgrounds from '../../../assets/monster-cutins/background-scalers.json' with { type: 'json' };
import originalCinematics from '../../../assets/data/source_cinematic_sprite_scalers.json' with { type: 'json' };

const nativeLightVectors = Object.fromEntries(Object.entries(lighting.vectors).map(([name, value]) => [name, new THREE.Vector4().fromArray(value)]));
const nativeLightArrays = Object.fromEntries(Object.entries(lighting.vector_arrays).map(([name, values]) => [name,
  values.map(value => { const v = new THREE.Vector4().fromArray(value); if (name === '_AdditionalLightsPosition' || name === '_AdditionalLightsSpotDir') v.x *= -1; return v; }),
]));

export function restoredCinematicInputs(scene: SourceGraveSceneInputs): SourceGraveSceneInputs {
  return { ...scene, nativeStaticLightTail: {source:'cinematics28-native-two-directional',probeSha256:lighting.probe_sha256}, vectorArrays: { ...scene.vectorArrays, ...nativeLightArrays }, vectors: { ...scene.vectors, ...nativeLightVectors,
    _isFade: new THREE.Vector4(),
    _ScreenParams: scene.vectors._ScaledScreenParams.clone(),
    // CardModelView carries SpriteRenderer.color in sourceColor vertex data;
    // keep its second multiplicative renderer-color factor at identity.
    _RendererColor: new THREE.Vector4(1, 1, 1, 1),
    _Flip: new THREE.Vector4(1, 1, 1, 1),
  } };
}

const applied = new WeakMap<THREE.Object3D, { width: number; height: number }>();
const spriteScalers = [...new Map([...contract.sprite_scalers, ...cutinBackgrounds.sprite_scalers,
  ...originalCinematics.sprite_scalers].map(s => [s.prefab + '/' + s.node, s])).values()];
/** Original SpriteScaler.Apply, including the first package's full-screen masks. */
export function applyRestoredSpriteScalers(view: CardModelView, camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, sourceRoot: THREE.Object3D) {
  sourceRoot.updateWorldMatrix(true, true); camera.updateWorldMatrix(true, false);
  const invertible = (m: THREE.Matrix4) => {
    const det = m.determinant();
    return Number.isFinite(det) && det !== 0 && Number.isFinite(1 / det);
  };
  if (!invertible(sourceRoot.matrixWorld) || !invertible(camera.matrixWorld)) return;
  const cameraPosition = camera.getWorldPosition(new THREE.Vector3()), forward = camera.getWorldDirection(new THREE.Vector3());
  const sourceCamera = sourceRoot.matrixWorld.clone().invert().multiply(camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, 1, -1));
  const cameraRotation = new THREE.Quaternion(); sourceCamera.decompose(new THREE.Vector3(), cameraRotation, new THREE.Vector3());
  for (const scaler of spriteScalers.filter(s => s.prefab === view.name)) {
    const tree = scaler.tree, node = view.objects.get(scaler.node), sprite = view.prefab.sprites?.find(s => s.node === scaler.node);
    if (!node || !sprite?.size || ![sprite.size[0], sprite.size[1]].every(n => Number.isFinite(n) && n > 0)) continue;
    if (!tree.applyOnUpdate && applied.has(node)) continue;
    const depth = tree._isUseFixedDepth ? tree._fixedDepth : node.getWorldPosition(new THREE.Vector3()).sub(cameraPosition).dot(forward);
    const height = camera instanceof THREE.OrthographicCamera ? (camera.top - camera.bottom) / camera.zoom : 2 * depth * Math.tan(camera.fov * Math.PI / 360);
    const width = camera instanceof THREE.OrthographicCamera ? (camera.right - camera.left) / camera.zoom : height * camera.aspect;
    if (![depth, width, height].every(Number.isFinite) || width === 0 || height === 0) continue;
    const [sw, sh] = sprite.size;
    let x = sw, y = sh;
    if (tree._useDirectSizeSetting) { x = tree._directSizeSetting.x; y = tree._directSizeSetting.y; }
    else switch (tree.fitMode) {
      case 0: break;
      case 1: x = width; break;
      case 2: y = height; break;
      case 3: x = width; y = sh * width / sw; break;
      case 4: y = height; x = sw * height / sh; break;
      case 5: x = width; y = height; break;
      case 6: { const s = Math.max(width / sw, height / sh); x = sw * s; y = sh * s; break; }
      case 7: { const s = Math.min(width / sw, height / sh); x = sw * s; y = sh * s; break; }
      default: throw Error('Unadapted original SpriteScaler fit mode ' + tree.fitMode);
    }
    const scale = new THREE.Vector3(x / sw + tree.offsetScale.x, y / sh + tree.offsetScale.y, 1 + tree.offsetScale.z);
    const finite = (n: number) => Number.isFinite(Math.fround(n));
    if (!scale.toArray().every(finite)) continue;
    if (tree._changePosition) {
      if (!node.parent || !invertible(node.parent.matrixWorld)) continue;
      const position = node.parent.worldToLocal(cameraPosition.clone().addScaledVector(forward, depth));
      const parent = sourceRoot.matrixWorld.clone().invert().multiply(node.parent.matrixWorld), rotation = new THREE.Quaternion();
      parent.decompose(new THREE.Vector3(), rotation, new THREE.Vector3());
      rotation.invert().multiply(cameraRotation);
      if (!position.toArray().every(finite) || !rotation.toArray().every(finite)) continue;
      node.position.copy(position);
      node.quaternion.copy(rotation);
    }
    const old = applied.get(node);
    if (old?.width === width && old.height === height) continue;
    node.scale.copy(scale);
    applied.set(node, { width, height }); node.updateMatrixWorld(true);
  }
}
