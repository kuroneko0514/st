import { ResourceTextureLoader } from '../resources/ResourceMedia';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import source from '../../../assets/data/source_pendulum_text.json' with { type: 'json' };

/** Original TMP decimal quads, automatic sizing and Distance Field material.
 * Only the source material's active (no shader keywords) path is required. */
export function pendulumTextGeometry(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) throw Error('Invalid original Pendulum scale');
  const text = String(value), layout = source.layouts[String(text.length) as keyof typeof source.layouts];
  const positions: number[] = [], uvs: number[] = [], normals: number[] = [], indices: number[] = [];
  const ratio = layout.fontSize / source.baseFontSize;
  [...text].forEach((digit, i) => {
    const glyph = source.digits[digit as keyof typeof source.digits];
    glyph.vertices.forEach((v, j) => {
      positions.push(v[0] * ratio + layout.origins[i], v[1] * ratio + layout.baseline, v[2]);
      uvs.push(glyph.uv[j][0], glyph.uv[j][1], glyph.uv[j][2], glyph.uv[j][3] * ratio);
      normals.push(0, 0, -1);
    });
    const n = i * 4; indices.push(n, n + 1, n + 2, n + 2, n + 3, n);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('sourceUV', new THREE.Float32BufferAttribute(uvs, 4));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

// TMP_SDF.shader VertShader/PixShader and TMPro.cginc GetColor, active variant.
const vertexShader = `
attribute vec4 sourceUV;
uniform vec2 screenSize;
uniform float glyphWorldScale;
uniform float gradientScale, sharpness, perspectiveFilter, weightBold, weightNormal, faceDilate, scaleRatio;
varying vec2 atlasUV;
varying vec3 parameters;
void main() {
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec2 pixelSize = vec2(clip.w) / abs(vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * screenSize);
  float scale = inversesqrt(dot(pixelSize, pixelSize));
  scale *= abs(sourceUV.w) * glyphWorldScale * gradientScale * (sharpness + 1.0);
  if (projectionMatrix[3][3] == 0.0) {
    vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
    vec3 viewDir = normalize(cameraPosition - (modelMatrix * vec4(position,1.0)).xyz);
    scale = mix(abs(scale) * (1.0 - perspectiveFilter), scale, abs(dot(worldNormal, viewDir)));
  }
  float bold = step(sourceUV.w, 0.0);
  float weight = (mix(weightNormal, weightBold, bold) / 4.0 + faceDilate) * scaleRatio * 0.5;
  parameters = vec3(scale, 0.5 - weight + 0.5 / scale, weight);
  atlasUV = sourceUV.xy;
  gl_Position = clip;
}`;
const fragmentShader = `
uniform sampler2D atlas;
uniform vec3 faceColor;
uniform vec3 tintColor;
uniform float labelOpacity;
uniform float outlineWidth, outlineSoftness, scaleRatio;
varying vec2 atlasUV;
varying vec3 parameters;
void main() {
  float c = texture2D(atlas, atlasUV).a;
  float scale = parameters.x;
  float alphaClip = (1.0 - outlineWidth * scaleRatio - outlineSoftness * scaleRatio) / 2.0 - 0.5 / scale - parameters.z;
  if (c < alphaClip) discard;
  float sd = (parameters.y - c) * scale;
  float outline = outlineWidth * scaleRatio * scale;
  float softness = outlineSoftness * scaleRatio * scale;
  float faceAlpha = 1.0 - clamp((sd - outline * 0.5 + softness * 0.5) / (1.0 + softness), 0.0, 1.0);
  float outlineAlpha = clamp(sd + outline * 0.5, 0.0, 1.0) * sqrt(min(1.0, outline));
  gl_FragColor = vec4(mix(faceColor * tintColor, vec3(0.0), outlineAlpha) * faceAlpha, faceAlpha) * labelOpacity;
}`;

export class SourcePendulumText {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly texture: THREE.Texture;
  ready = false;
  private disposed = false;
  private value?: number;
  constructor(private node: THREE.Object3D) {
    const f = source.font.floats;
    this.texture = new ResourceTextureLoader().load(assetURL('duel-ui/') + source.atlas, () => {
      if (!this.disposed) this.ready = true;
    });
    this.texture.colorSpace = THREE.NoColorSpace; this.texture.flipY = true;
    this.texture.generateMipmaps = false; this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true,
      premultipliedAlpha: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { atlas: { value: this.texture }, faceColor: { value: new THREE.Color(1, 1, 1) },
        tintColor: { value: new THREE.Color(1, 1, 1) }, labelOpacity: { value: 1 },
        screenSize: { value: new THREE.Vector2() }, glyphWorldScale: { value: 1 },
        gradientScale: { value: f._GradientScale }, sharpness: { value: f._Sharpness },
        perspectiveFilter: { value: f._PerspectiveFilter }, weightBold: { value: f._WeightBold },
        weightNormal: { value: f._WeightNormal }, faceDilate: { value: f._FaceDilate },
        scaleRatio: { value: f._ScaleRatioA }, outlineWidth: { value: f._OutlineWidth },
        outlineSoftness: { value: f._OutlineSoftness } } });
    // Existing source Timeline text-color bindings address material.color/opacity.
    Object.assign(material, { color: material.uniforms.tintColor.value });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); this.mesh.renderOrder = 4001;
    this.mesh.onBeforeRender = renderer => {
      renderer.getDrawingBufferSize(material.uniforms.screenSize.value);
      // TMP updates its packed UV scale when the text object's lossy Y scale changes.
      const m = this.mesh.matrixWorld.elements;
      material.uniforms.glyphWorldScale.value = Math.hypot(m[4], m[5], m[6]);
      material.uniforms.labelOpacity.value = material.opacity;
    };
    node.add(this.mesh);
    node.userData.cinematicText = { texture: this.texture, material, geometry: this.mesh.geometry };
  }
  set(value: number, color: string) {
    if (this.disposed) return;
    if (value !== this.value) {
      const geometry = pendulumTextGeometry(value);
      this.mesh.geometry.dispose(); this.mesh.geometry = geometry; this.value = value;
      const text = this.node.userData.cinematicText;
      if (text?.material === this.mesh.material) text.geometry = geometry;
    }
    this.mesh.material.uniforms.faceColor.value.setStyle(color, THREE.NoColorSpace);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.mesh.removeFromParent(); this.mesh.geometry.dispose();
    this.mesh.material.dispose(); this.texture.dispose();
    if (this.node.userData.cinematicText?.material === this.mesh.material) delete this.node.userData.cinematicText;
  }
}
