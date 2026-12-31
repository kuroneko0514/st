import { deferredResource } from '../resources/DeferredResource';
import { assetURL } from "../resources/ResourceConfig";
import * as THREE from 'three';
import { CardModelLibrary, type CardModelIO, type CardModelView } from '../cards/CardModelLibrary';
import type { NativeState } from '../duel/NativeDuelClient';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { bindSourceClip } from '../animation/DamageAnimationPlayer';
import { graveSceneInputs, sourceFramebufferSize, createSourceGraveMainLight, createDisabledGraveShadow } from './GraveSceneInputs';
import contract from '../../../assets/phase-banner-presentation/contract.json' with { type: 'json' };
import textSource from '../../../assets/phase-banner-presentation/text.json' with { type: 'json' };

type Event = NonNullable<NativeState['fieldEvents']>[number];
type TextSource = (typeof textSource)[number];
type Stage = { scene: THREE.Scene; root: THREE.Group; camera: THREE.OrthographicCamera; size: number };
type RectTrack = { bound: ReturnType<typeof bindSourceClip>; timeline: Record<string, number> | null };
type Banner = { view: CardModelView; stage: Stage; time: number; life: number; rectTracks: RectTrack[]; audioPlayed: Set<number> };
const phaseNames: Record<number, [string, string]> = {
  1: ['DuelDrawPhase', 'DRAW'], 2: ['DuelStanbyPhase', 'STANDBY'],
  4: ['DuelMain01Phase', 'MAIN1'], 256: ['DuelMain02Phase', 'MAIN2'], 512: ['DuelEndPhase', 'END'],
};

// TMP_SDF.shader's original non-bevel variant, including GLOW_ON.
const vertexShader = `
attribute vec4 sourceUV;
uniform vec2 screenSize;
uniform float glyphWorldScale, gradientScale, sharpness, perspectiveFilter;
uniform float weightBold, weightNormal, faceDilate, scaleRatio;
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
uniform vec4 faceColor, outlineColor, glowColor;
uniform vec3 tintColor;
uniform float labelOpacity, outlineWidth, outlineSoftness, scaleRatio;
uniform float glowEnabled, glowOffset, glowInner, glowOuter, glowPower, glowRatio;
varying vec2 atlasUV;
varying vec3 parameters;
void main() {
  float c = texture2D(atlas, atlasUV).a;
  float scale = parameters.x;
  float alphaClip = 1.0 - outlineWidth * scaleRatio - outlineSoftness * scaleRatio;
  if (glowEnabled > 0.0) alphaClip = min(alphaClip, 1.0 - glowOffset * glowRatio - glowOuter * glowRatio);
  alphaClip = alphaClip / 2.0 - 0.5 / scale - parameters.z;
  if (c < alphaClip) discard;
  float sd = (parameters.y - c) * scale;
  float outline = outlineWidth * scaleRatio * scale;
  float softness = outlineSoftness * scaleRatio * scale;
  float faceAlpha = 1.0 - clamp((sd - outline * 0.5 + softness * 0.5) / (1.0 + softness), 0.0, 1.0);
  float outlineAlpha = clamp(sd + outline * 0.5, 0.0, 1.0) * sqrt(min(1.0, outline));
  vec4 face = vec4(faceColor.rgb * tintColor * faceColor.a, faceColor.a);
  vec4 line = vec4(outlineColor.rgb * outlineColor.a, outlineColor.a);
  face = mix(face, line, outlineAlpha) * faceAlpha;
  if (glowEnabled > 0.0) {
    float glow = sd - glowOffset * glowRatio * 0.5 * scale;
    float t = mix(glowInner, glowOuter * glowRatio, step(0.0, glow)) * 0.5 * scale;
    glow = 1.0 - pow(clamp(abs(glow / (1.0 + t)), 0.0, 1.0), glowPower);
    glow *= sqrt(min(1.0, t));
    face.rgb += glowColor.rgb * clamp(glowColor.a * glow * 2.0, 0.0, 1.0);
  }
  gl_FragColor = face * labelOpacity;
}`;

/** DuelBGManager.ShowTurnChangeBanner / ShowPhaseBanner and WaitAsync(None). */
export class SourcePhaseBanner {
  readonly library: CardModelLibrary;
  readonly ready: Promise<void>;
  private stages = new Map<string, Stage>();
  get animating() { return this.banners.length > 0; }
  private banners: Banner[] = [];
  private atlases = new Map<string, THREE.Texture>();
  private warmupMeshes: THREE.Mesh[] = [];
  private viewport = new THREE.Vector2(1280, 720);
  private framebuffer = new THREE.Vector2(1280, 720);
  private light = createSourceGraveMainLight();
  private shadow = createDisabledGraveShadow();
  private elapsed = 0;
  private turn = 0;
  private turnPlayer = 0;
  private epoch = 0;
  private disposed = false;
  private history: Array<{ name: string; time: number; duration: number; sound?: string }> = [];
  constructor(base = assetURL('phase-banner-presentation'), io?: CardModelIO) {
    this.library = new CardModelLibrary(base, io, 14, 'phase-banner.json.gz');
    this.ready = deferredResource(() => this.library.load().then(async () => {
      if (this.disposed) return;
      const batch = new Map<string, THREE.Texture>();
      let closed = false;
      try {
        await Promise.all([...new Set(textSource.map(t => t.atlas))].map(async name => {
          const texture = await this.library.io.texture(base + '/fonts/' + name);
          if (closed || this.disposed) { texture.dispose(); return; }
          texture.colorSpace = THREE.NoColorSpace; texture.flipY = true;
          texture.generateMipmaps = false; texture.minFilter = texture.magFilter = THREE.LinearFilter;
          texture.needsUpdate = true; batch.set(name, texture);
        }));
        if (this.disposed) return;
        for (const [name, texture] of batch) this.atlases.set(name, texture);
        batch.clear();
      } finally {
        closed = true;
        for (const texture of batch.values()) texture.dispose();
      }
    }));
  }
  seedState(state: Pick<NativeState, 'turn' | 'turnPlayer'>) { this.turn = state.turn; this.turnPlayer = state.turnPlayer; }
  private stage(name: string) {
    const effect = this.library.document.prefabs[name].screen_effect!, key = JSON.stringify(effect);
    let stage = this.stages.get(key);
    if (!stage) {
      const camera = new THREE.OrthographicCamera(), scene = new THREE.Scene(), root = new THREE.Group();
      root.scale.z = -1; scene.add(root);
      camera.near = contract.camera.near; camera.far = contract.camera.far;
      camera.position.set(effect.cameraPosition.x, effect.cameraPosition.y, -effect.cameraPosition.z);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        effect.cameraAngle.x * Math.PI / 180, effect.cameraAngle.y * Math.PI / 180, effect.cameraAngle.z * Math.PI / 180, 'YXZ'));
      camera.quaternion.set(-q.x, -q.y, q.z, q.w);
      stage = { scene, root, camera, size: effect.camera2DSize };
      this.stages.set(key, stage); this.resize(stage);
    }
    return stage;
  }
  private resize(stage: Stage) {
    const camera = stage.camera;
    camera.left = -stage.size * this.viewport.x / this.viewport.y; camera.right = -camera.left;
    camera.top = stage.size; camera.bottom = -stage.size;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  private inputs(stage: Stage) { return graveSceneInputs(stage.camera, this.light, this.elapsed, this.framebuffer, this.shadow); }
  private bindText(view: CardModelView, source: TextSource) {
    const node = view.objects.get(source.node), texture = this.atlases.get(source.atlas);
    if (!node || !texture) throw Error('Missing phase text node or atlas: ' + source.node);
    const f = source.floats, color = source.colors;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(source.vertices.flat(), 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(source.normals.flat(), 3));
    geometry.setAttribute('sourceUV', new THREE.Float32BufferAttribute(source.uv.flat(), 4));
    geometry.setIndex(source.triangles);
    if (source.minimumWidths.length) {
      const setWidth = (width: number) => {
        const positions = geometry.getAttribute('position');
        for (let quad = 0; quad < source.minimumWidths.length; quad++) {
          const visible = width >= source.minimumWidths[quad] - 1e-6;
          for (let i = quad * 4; i < quad * 4 + 4; i++) positions.setXYZ(i,
            visible ? source.vertices[i][0] : 0, visible ? source.vertices[i][1] : 0, visible ? source.vertices[i][2] : 0);
        }
        positions.needsUpdate = true; geometry.computeBoundingSphere();
      };
      // Original RectTransform.m_SizeDelta.x truncates whole TMP glyphs. The
      // thresholds are measured with this exact prefab in the Unity player.
      node.userData.sourcePropertySetters = new Map([[1967290853, setWidth]]);
      node.userData.sourcePropertyDefaults = new Map([[1967290853, () => setWidth(source.initialWidth)]]);
    }
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true,
      depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { atlas: { value: texture }, faceColor: { value: new THREE.Vector4().fromArray(color._FaceColor) },
        outlineColor: { value: new THREE.Vector4().fromArray(color._OutlineColor) }, glowColor: { value: new THREE.Vector4().fromArray(color._GlowColor) },
        tintColor: { value: new THREE.Color(1, 1, 1) }, labelOpacity: { value: 1 },
        screenSize: { value: new THREE.Vector2() }, glyphWorldScale: { value: 1 },
        gradientScale: { value: f._GradientScale }, sharpness: { value: f._Sharpness },
        perspectiveFilter: { value: f._PerspectiveFilter }, weightBold: { value: f._WeightBold },
        weightNormal: { value: f._WeightNormal }, faceDilate: { value: f._FaceDilate },
        scaleRatio: { value: f._ScaleRatioA }, outlineWidth: { value: f._OutlineWidth }, outlineSoftness: { value: f._OutlineSoftness },
        glowEnabled: { value: source.keywords.includes('GLOW_ON') ? 1 : 0 }, glowOffset: { value: f._GlowOffset },
        glowInner: { value: f._GlowInner }, glowOuter: { value: f._GlowOuter }, glowPower: { value: f._GlowPower }, glowRatio: { value: f._ScaleRatioB } },
    });
    Object.assign(material, { color: material.uniforms.tintColor.value });
    const mesh = new THREE.Mesh(geometry, material); mesh.name = 'OriginalTMP:' + source.value;
    mesh.renderOrder = 3000 + source.sorting_order;
    mesh.onBeforeRender = renderer => {
      sourceFramebufferSize(renderer, material.uniforms.screenSize.value);
      const m = mesh.matrixWorld.elements;
      material.uniforms.glyphWorldScale.value = Math.hypot(m[4], m[5], m[6]);
      material.uniforms.labelOpacity.value = material.opacity;
    };
    node.add(mesh); node.userData.cinematicText = { texture, material, geometry, sharedTexture: true };
  }
  /** Compile and retain the custom TMP SDF program and font atlases for the
   * duel lifetime so phase/turn transitions never recompile or re-upload. */
  warmupObjects(): THREE.Object3D[] {
    if (this.disposed || !this.atlases.size) return [];
    if (!this.warmupMeshes.length) {
      for (const [name, texture] of this.atlases) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
        geometry.setAttribute('sourceUV', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1], 4));
        const material = new THREE.ShaderMaterial({
          vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true,
          depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false,
          uniforms: {
            atlas: { value: texture }, faceColor: { value: new THREE.Vector4(1, 1, 1, 1) },
            outlineColor: { value: new THREE.Vector4(0, 0, 0, 1) }, glowColor: { value: new THREE.Vector4(0, 0, 0, 0) },
            tintColor: { value: new THREE.Color(1, 1, 1) }, labelOpacity: { value: 1 },
            screenSize: { value: new THREE.Vector2(1280, 720) }, glyphWorldScale: { value: 1 },
            gradientScale: { value: 5 }, sharpness: { value: 0 }, perspectiveFilter: { value: 0.875 },
            weightBold: { value: 0.75 }, weightNormal: { value: 0 }, faceDilate: { value: 0 },
            scaleRatio: { value: 1 }, outlineWidth: { value: 0 }, outlineSoftness: { value: 0 },
            glowEnabled: { value: 0 }, glowOffset: { value: 0 }, glowInner: { value: 0 },
            glowOuter: { value: 0 }, glowPower: { value: 1 }, glowRatio: { value: 1 },
          },
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'PhaseBannerWarmupTMP:' + name;
        this.warmupMeshes.push(mesh);
      }
    }
    return this.warmupMeshes;
  }
  private show(name: string, sound?: string) {
    const stage = this.stage(name), view = this.library.create(name, this.inputs(stage));
    const life = view.prefab.duration;
    try {
      for (const source of textSource) if (source.prefab === name) this.bindText(view, source);
      const rectTracks = view.prefab.animations.filter(a => a.bindings.some(b => b.type_id === 224)).map(a => ({
        // Reuse the exact curve sampler's generic serialized-property sink. Keep
        // source type 224 in the package and isolate this adapter to banner text.
        bound: bindSourceClip(view.group, { ...a, bindings: a.bindings.filter(b => b.type_id === 224).map(b => ({ ...b, type_id: 198 })) }),
        timeline: a.timeline,
      }));
      view.samplePose(0); this.sampleRect(rectTracks, 0); stage.root.add(view.group);
      this.banners.push({ view, stage, time: 0, life, rectTracks, audioPlayed: new Set() });
    } catch (error) {
      view.dispose();
      throw error;
    }
    this.history.push({ name, time: this.elapsed, duration: life, sound });
    if (sound) this.sound(sound);
    return life;
  }
  private sound(name: string) {
    const epoch = this.epoch;
    void fieldSoundPlayer.playSound(name, 1, () => !this.disposed && epoch === this.epoch, { scaled: true });
  }
  private sampleRect(tracks: RectTrack[], time: number) {
    for (const track of tracks) {
      const t = track.timeline;
      for (const property of track.bound.defaultProperties) property.restore();
      if (!t) track.bound.sample(time);
      else if ((time >= t.m_Start || t.m_PreExtrapolationMode === 1)
        && (time <= t.m_Start + t.m_Duration || t.m_PostExtrapolationMode === 1))
        track.bound.sample(THREE.MathUtils.clamp(time - t.m_Start, 0, t.m_Duration) * t.m_TimeScale + t.m_ClipIn);
    }
  }
  event(event: Event) {
    if (this.disposed) return 0;
    if (event.opcode !== 40 && event.opcode !== 41) return 0;
    const b = Uint8Array.from(event.raw.match(/../g)!, v => parseInt(v, 16));
    if (event.opcode === 40) {
      this.turn++; this.turnPlayer = b[1];
      return this.turn < 2 ? 0 : this.show('DuelTurnChange0' + this.turnPlayer);
    }
    const phase = new DataView(b.buffer).getUint16(1, true);
    if ([16, 32, 64, 128].includes(phase)) return 0;
    const [name, tail] = phaseNames[phase] ?? ['DuelBattlePhase', 'BATTLE'];
    return this.show(name + (this.turnPlayer === 0 ? '_near' : '_far'),
      `SE_PHASE${this.turnPlayer === 0 ? '' : '_OPP'}_${tail}`);
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt < 0) return;
    this.elapsed += dt;
    for (const banner of [...this.banners]) {
      banner.time += dt;
      for (const [index, audio] of (banner.view.prefab.audio ?? []).entries())
        if (audio.start <= banner.time && !banner.audioPlayed.has(index)) {
          banner.audioPlayed.add(index); this.sound(audio.name);
        }
      if (banner.time >= banner.life - 1e-9) {
        banner.view.dispose(); this.banners.splice(this.banners.indexOf(banner), 1);
      } else {
        banner.view.update(dt, banner.stage.camera, this.inputs(banner.stage));
        this.sampleRect(banner.rectTracks, banner.time);
      }
    }
  }
  render(renderer: THREE.WebGLRenderer) {
    if (!this.banners.length) return;
    sourceFramebufferSize(renderer, this.framebuffer);
    renderer.getSize(this.viewport);
    const autoClear = renderer.autoClear; renderer.autoClear = false;
    try {
      for (const stage of this.stages.values()) if (stage.root.children.length) {
        this.resize(stage);
        for (const banner of this.banners) if (banner.stage === stage) banner.view.updateScene(this.inputs(stage));
        renderer.clearDepth(); renderer.render(stage.scene, stage.camera);
      }
    } finally { renderer.autoClear = autoClear; }
  }
  inspect() {
    return { turn: this.turn, turnPlayer: this.turnPlayer, history: [...this.history],
      active: this.banners.map(b => ({ name: b.view.name, time: b.time, duration: b.life,
        sprites: b.view.prefab.sprites?.length, texts: textSource.filter(t => t.prefab === b.view.name).length, deferred: b.view.deferred })),
      cameras: [...this.stages.values()].map(s => ({ size: s.size, near: s.camera.near, far: s.camera.far,
        ortho: this.inputs(s).vectors.unity_OrthoParams.toArray() })),
      text: 'Original TMP vertices, packed UVs, FOT-KafuTechnoStd-H atlas and Distance Field/GLOW_ON',
    };
  }
  clear() {
    this.epoch++;
    for (const banner of this.banners) banner.view.dispose();
    this.banners = []; this.history = []; this.turn = 0; this.turnPlayer = 0;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.clear(); this.library.dispose(); this.shadow.dispose();
    for (const mesh of this.warmupMeshes) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.warmupMeshes = [];
    for (const texture of this.atlases.values()) texture.dispose();
    this.atlases.clear(); this.stages.clear();
  }
}
