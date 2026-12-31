import * as THREE from 'three';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';
import colorContract from '../../../assets/data/source_grave_color_contract.json' with { type: 'json' };
import type { GraveShadowInputs } from './GraveShadows';
import { sourceGraveLightDirection } from './GraveShadows';

/** A source uniform provider, independent of the web field's stylized lights.
 * The active source KeyLight wins over FillLight/BackLight by intensity.
 * Real source shadow rendering is owned separately by GraveShadows. */
export function createSourceGraveMainLight(): THREE.DirectionalLight {
  const source = colorContract.main_light;
  const light = new THREE.DirectionalLight(0xffffff, source.intensity);
  light.color.setRGB(source.color[0], source.color[1], source.color[2]);
  light.name = 'MDPro3/GlobalFieldLight/KeyLight';
  return light;
}

/** Comparison descriptor for isolated fixtures with shadow strength zero.
 * DuelScene supplies the real scene-owned map through GraveShadowInputs. */
export function createDisabledGraveShadow(): THREE.DepthTexture {
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.generateMipmaps = false;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  return depth;
}

/** Native screen uniforms are expressed in the pixel coordinates of the active framebuffer. */
export function sourceFramebufferSize(renderer: THREE.WebGLRenderer, size: THREE.Vector2): THREE.Vector2 {
  const target = renderer.getRenderTarget();
  return target ? size.set(target.width, target.height) : renderer.getDrawingBufferSize(size);
}

export function graveSceneInputs(
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  mainLight: THREE.DirectionalLight,
  time: number,
  viewport: THREE.Vector2,
  disabledShadow: THREE.DepthTexture,
  sceneDepth?: THREE.DepthTexture,
  shadow?: GraveShadowInputs,
): SourceGraveSceneInputs {
  // A collapsed framebuffer has no texels. Keep reciprocal uniforms finite.
  const width = Number.isFinite(viewport.x) && viewport.x > 0 ? viewport.x : 1;
  const height = Number.isFinite(viewport.y) && viewport.y > 0 ? viewport.y : 1;
  const near = camera.near === 0 && camera instanceof THREE.OrthographicCamera ? 1e-6 : camera.near;
  camera.updateMatrixWorld(true);
  const cameraPosition = camera.getWorldPosition(new THREE.Vector3());
  const color = mainLight.color.clone().multiplyScalar(mainLight.visible ? mainLight.intensity : 0);
  const direction = sourceGraveLightDirection();
  let depthTexelSize: THREE.Vector4 | undefined;
  if (sceneDepth) {
    const { width, height } = sceneDepth.image;
    if (width === undefined || height === undefined || !Number.isFinite(width) || !Number.isFinite(height) || !(width > 0) || !(height > 0))
      throw new Error('Grave scene depth requires explicit positive dimensions');
    depthTexelSize = new THREE.Vector4(1 / width, 1 / height, width, height);
  }
  return {
    vectors: {
      _AlphaToMaskAvailable: new THREE.Vector4(0, 0, 0, 0),
      _use_Ramp_Color_Strength: new THREE.Vector4(0, 0, 0, 0),
      _use_Ramp_Color_Offset: new THREE.Vector4(0, 0, 0, 0),
      _MainLightColor: new THREE.Vector4(color.r, color.g, color.b, 1),
      _MainLightPosition: new THREE.Vector4(direction.x, direction.y, direction.z, 0),
      unity_LightData: new THREE.Vector4(0, 0, mainLight.visible ? 1 : 0, 0),
      _MainLightShadowParams: shadow?.params.clone() ?? new THREE.Vector4(0, 0, 0, 0),
      _TimeParameters: new THREE.Vector4(time, Math.sin(time), Math.cos(time), 0),
      _ProjectionParams: new THREE.Vector4(1, camera.near, camera.far, 1 / camera.far),
      _ScaledScreenParams: new THREE.Vector4(width, height, 1 + 1 / width, 1 + 1 / height),
      _ZBufferParams: new THREE.Vector4(
        1 - camera.far / near,
        camera.far / near,
        (1 - camera.far / near) / camera.far,
        1 / near,
      ),
      unity_OrthoParams: camera instanceof THREE.OrthographicCamera
        ? new THREE.Vector4((camera.right - camera.left) / camera.zoom, (camera.top - camera.bottom) / camera.zoom, 0, 1)
        : new THREE.Vector4(0, 0, 0, 0),
      _WorldSpaceCameraPos: new THREE.Vector4(cameraPosition.x, cameraPosition.y, cameraPosition.z, 1),
      // Only level-zero, single-mip source textures are accepted by this stage.
      _GlobalMipBias: new THREE.Vector4(0, 1, 0, 0),
      _RTHandleScale: new THREE.Vector4(1, 1, 1, 1), // Full-resolution, non-dynamic target.
      ...(depthTexelSize ? { _CameraDepthTexture_TexelSize: depthTexelSize } : {}),
    },
    matrices: {
      unity_MatrixVP: new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      unity_MatrixV: camera.matrixWorldInverse.clone(),
      unity_MatrixInvVP: new THREE.Matrix4()
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .invert(),
      _MainLightWorldToShadow: shadow?.matrices ?? Array.from({ length: 5 }, () => new THREE.Matrix4()),
    },
    textures: {
      _MainLightShadowmapTexture: shadow?.texture ?? disabledShadow,
      ...(sceneDepth ? { _CameraDepthTexture: sceneDepth } : {}),
    },
  };
}

/** URP camera depth is a raw point sample, never a comparison sampler. */
export function clearFarDepth(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget) {
  const previous = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
  const scissor = renderer.getScissorTest(), autoClear = renderer.autoClear;
  // Restore both GL values directly so Three's cached state remains valid.
  const gl = renderer.getContext();
  const mask = gl.getParameter(gl.DEPTH_WRITEMASK), depth = gl.getParameter(gl.DEPTH_CLEAR_VALUE);
  try {
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  } finally {
    gl.depthMask(mask);
    gl.clearDepth(depth);
    renderer.setRenderTarget(previous, face, mip);
    renderer.setScissorTest(scissor);
    renderer.autoClear = autoClear;
  }
}
