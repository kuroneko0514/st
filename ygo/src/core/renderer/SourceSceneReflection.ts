import * as THREE from 'three';
import type { SourceGraveSceneInputs } from './SourceGraveMaterial';

/** Explicit reflection for the current Web scene with environment=null. The
 * isolated original URP probe also returned UnityBlackCube; the complete Main
 * scene's automatic skybox environment has not been compared frame by frame. */
export class SourceSceneReflection {
  private disposed = false;
  private readonly faces = Array.from({ length: 6 }, () => new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
  readonly texture = new THREE.CubeTexture(this.faces);
  constructor() {
    this.texture.generateMipmaps = false;
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.userData.sourceScope = 'current-web-scene-environment-null; original-full-Main-environment-unverified';
    this.texture.needsUpdate = true;
  }
  inputs(scene: SourceGraveSceneInputs): SourceGraveSceneInputs {
    if (this.disposed) return scene;
    return { ...scene, vectors: { ...scene.vectors, unity_SpecCube0_HDR: new THREE.Vector4(1, 1, 0, 0),
      unity_WorldTransformParams: new THREE.Vector4(0, 0, 0, -1) },
      textures: { ...scene.textures, unity_SpecCube0: this.texture } };
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.texture.dispose();
    for (const face of this.faces) face.dispose();
  }
}
