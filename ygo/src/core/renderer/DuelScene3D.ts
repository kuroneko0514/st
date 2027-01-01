import { SourceDuelPeripherals } from './SourceDuelPeripherals';
import { SourceDuelEffects } from './SourceDuelEffects';
import { SourceChainSpots, sourceChainSpotTransparentSort } from './SourceChainSpots';
import { SourceDuelCinematics } from './SourceDuelCinematics';
import type { StatusHudLabel } from './SourceMonsterStatus';
import { SourcePhaseButton } from './SourcePhaseButton';
import { DuelFrameProfile } from './DuelFrameProfile';
import { inspectKtx2, restoreResourceTextures, setTextureResolutionScale } from '../resources/ResourceMedia';
import { resetUploadedTextures } from '../resources/TextureBacking';
import { disposeKtx2Support, initKtx2Support, setPreferKtx2 } from '../resources/Ktx2TextureSupport';
import {
  type DuelPerformanceSettings,
  type FpsCap,
  type RenderQualityPreset,
  normalizeFpsCap, readDuelPerformanceSettings, resolveEffectivePerformanceSettings,
} from '../duel/DuelPreferences';
import { nativeCardFaces } from '../duel/NativeCardFaces';
import { DuelGpuProfile } from './DuelGpuProfile';
import { DuelProgramProfile } from './DuelProgramProfile';
import { SourceDuelShaderWarmup } from './SourceDuelShaderWarmup';
import { SourceDuelInteractions } from './SourceDuelInteractions';
import { SourceDuelConfirmations } from './SourceDuelConfirmations';
import type { InteractionAddress } from '../duel/NativeInteractionState';
/**
 * 3D 决斗场主场景编排与渲染引擎
 * 完整整合 MDPro3 原厂 48 款场地通用模型装配 (FieldModelLoader)、天球星空穹顶与 32 卡格体系
 */
import * as THREE from 'three';
import { isPositiveTimeScale, sourceDuelFrame } from './SourceFrameClock';
import { DuelCameraManager } from '../camera/CameraManager';
import { FieldZones } from '../field/FieldZones';
import { DuelMaterials } from './Materials';
import { FieldModelLoader } from './FieldModelLoader';
import { DuelFieldAPI } from '../field/DuelFieldAPI';
import { FieldOrchestrator } from '../field/FieldOrchestrator';
import { fieldSoundPlayer } from '../audio/FieldSoundPlayer';
import { fieldBgmPlayer } from '../audio/FieldBgmPlayer';
import { loadGraveKit } from './SourceGraveKit';
import type { GraveSide, GraveZone, GraveCounts, GraveKitModel } from './GraveModel';
import { GraveModelSlots } from './GraveModelSlots';
import { DEFAULT_GRAVE_KIT } from './GraveKits';
import { clearFarDepth, createDisabledGraveShadow, createSourceGraveMainLight, graveSceneInputs } from './GraveSceneInputs';
import { GraveShadows } from './GraveShadows';
import { updateNativeFieldSceneInputs } from './SourceNativeFieldMaterial';
import { renderSourceFieldDepth, writesFieldDepth } from './SourceFieldDepth';
import { SourceSceneReflection } from './SourceSceneReflection';
import { SourcePeripheralLibrary } from './SourcePeripheralMaterial';
import { setParticleQuality } from './SourceParticles';
import { rebindSceneSamplers, setSourceAnisotropy, setSourceFastTextureSampling } from './SourceGraveMaterial';
import { DuelCardRuntime } from '../cards/DuelCardRuntime';
import { duelCardAPI } from '../cards/DuelCardAPI';
import { DuelMessageSession } from '../cards/DuelMessageSession';
import { beginSceneAttempt, trackSceneStep } from '../resources/ResourceLoader';
import { assetURL } from '../resources/ResourceConfig';
import { CardModelLibrary, createCardModelIO } from '../cards/CardModelLibrary';
import { CardModelRuntime } from '../cards/CardModelRuntime';
import { sourceCardPosition } from '../cards/SourceCardMotion';

export type FieldThemeChange =
  | { status: 'committed'; request: number }
  | { status: 'superseded' }
  | { status: 'failed'; error: unknown };

export type DuelSceneInitProgress = {
  initAttemptId?: number;
  completed: number;
  total: number;
  stage: string;
};

const WEAK_GPU_RENDERER_RE =
  /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render|Intel\(R\)\s*(?:HD|UHD)\s*Graphics|Mesa Intel|Intel\(R\)\s*Graphics\b|Intel\(R\)\s*Iris\(R\)\s*(?:Plus|Pro)?\s*Graphics\s*(?:5|6)\d\d|Mali-G5|Adreno\s*\(TM\)\s*(?:5\d\d|61\d)/i;

function probeWeakGpuRenderer(): { weak: boolean; renderer: string } {
  if (typeof document === 'undefined') return { weak: false, renderer: '' };
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl =
      (canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' }) as WebGLRenderingContext | null);
    if (!gl) return { weak: false, renderer: '' };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { weak: WEAK_GPU_RENDERER_RE.test(renderer), renderer };
  } catch {
    return { weak: false, renderer: '' };
  }
}

// Keep both scene draws on the default framebuffer. The intermediate texture
// holds *output* bytes, so the fullscreen triangle must not apply a second
// color transform. No separate field depth buffer or material variants.
class FieldComposite {
  private readonly viewport = new THREE.Vector4();
  private readonly scissor = new THREE.Vector4();
  private readonly screen = new THREE.Vector2();
  private readonly scaledScreen = new THREE.Vector4();
  private readonly screenBindings = new Map<THREE.IUniform, unknown>();
  private readonly roots: THREE.Object3D[] = [];
  private readonly visitedLayers = new Set<THREE.Layers>();
  private readonly handLayers: THREE.Layers[] = [];
  private readonly handMasks: number[] = [];
  private readonly toHandLayer = (object: THREE.Object3D) => {
    if (this.visitedLayers.has(object.layers)) return;
    this.visitedLayers.add(object.layers);
    this.handLayers.push(object.layers);
    this.handMasks.push(object.layers.mask);
    object.layers.set(1);
  };
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { fieldColor: { value: null } },
    vertexShader: `
      varying vec2 fieldUV;
      void main() {
        fieldUV = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 fieldUV;
      uniform sampler2D fieldColor;
      void main() { gl_FragColor = vec4(texture2D(fieldColor, fieldUV).rgb, 1.0); }`,
    depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
  });
  private readonly triangle = new THREE.Mesh(this.geometry, this.material);
  private copy?: THREE.FramebufferTexture;
  private resolve?: THREE.WebGLRenderTarget;

  constructor(private readonly multisampled: boolean) {
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3));
    this.triangle.frustumCulled = false;
  }

  private capture(renderer: THREE.WebGLRenderer, w: number, h: number) {
    if (!this.multisampled) {
      if (this.copy?.image.width !== w || this.copy.image.height !== h) {
        this.copy?.dispose();
        this.copy = new THREE.FramebufferTexture(w, h);
        this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
      }
      // Three issues copyTexSubImage2D and manages the active texture binding.
      renderer.copyFramebufferToTexture(this.copy);
      return this.copy;
    }
    // Resolve to a single-sample RGBA8 attachment at identical coordinates.
    // Scaling during a multisample blit is not legal in WebGL2.
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const target = this.resolve ??= new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false, stencilBuffer: false, samples: 0, generateMipmaps: false,
      colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    });
    target.setSize(w, h);
    try {
      renderer.setRenderTarget(target);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    } finally {
      // setRenderTarget binds FRAMEBUFFER, restoring both READ and DRAW.
      renderer.setRenderTarget(null);
    }
    return target.texture;
  }

  private overrideScreen(uniform: THREE.IUniform | undefined, value: THREE.Vector2 | THREE.Vector4) {
    if (!uniform || this.screenBindings.has(uniform)) return;
    this.screenBindings.set(uniform, uniform.value);
    uniform.value = value;
  }

  private setHandScreen = (object: THREE.Object3D) => {
    const material = (object as THREE.Mesh).material;
    if (!material) return;
    if (Array.isArray(material)) material.forEach(this.setMaterialScreen);
    else this.setMaterialScreen(material);
  };
  private setMaterialScreen = (material: THREE.Material) => {
    if (!(material instanceof THREE.ShaderMaterial)) return;
    this.overrideScreen(material.uniforms.sourceScreen, this.screen);
    for (const binding of material.userData.sourceSceneBindings ?? []) {
      if (binding.name === '_ScaledScreenParams' || binding.name === '_ScreenParams')
        this.overrideScreen(material.uniforms[binding.uniform], this.scaledScreen);
    }
  };

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera,
    collectForeground: (roots: THREE.Object3D[]) => void, width: number, height: number) {
    const { width: fullW, height: fullH } = renderer.domElement;
    const ratio = renderer.getPixelRatio();
    const autoClear = renderer.autoClear, background = scene.background, autoUpdate = scene.matrixWorldAutoUpdate;
    const scissorTest = renderer.getScissorTest(), mask = camera.layers.mask;
    renderer.getViewport(this.viewport);
    renderer.getScissor(this.scissor);
    try {
      collectForeground(this.roots);
      for (const root of this.roots) root.traverse(this.toHandLayer);
      camera.layers.set(0);
      renderer.autoClear = true;
      // Three rounds setViewport, but floors on framebuffer rebind. Keep both
      // conversions on the same integer even at fractional device pixel ratios.
      renderer.setViewport(0, 0, (width + 1e-5) / ratio, (height + 1e-5) / ratio);
      renderer.setScissor(0, 0, (width + 1e-5) / ratio, (height + 1e-5) / ratio);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      this.material.uniforms.fieldColor.value = this.capture(renderer, width, height);

      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, (fullW + 1e-5) / ratio, (fullH + 1e-5) / ratio);
      renderer.autoClear = false;
      renderer.render(this.triangle, camera);
      renderer.clearDepth();
      if (!this.roots.length) return;

      camera.layers.set(1);
      scene.background = null; // A Color forces Three to clear even with autoClear off.
      scene.matrixWorldAutoUpdate = false; // Pass 1 updated the entire graph, including layer 1.
      this.screen.set(fullW, fullH);
      this.scaledScreen.set(fullW, fullH, 1 + 1 / fullW, 1 + 1 / fullH);
      for (const root of this.roots) root.traverse(this.setHandScreen);
      renderer.render(scene, camera);
    } finally {
      for (const [uniform, value] of this.screenBindings) uniform.value = value;
      this.screenBindings.clear();
      for (let i = this.handLayers.length - 1; i >= 0; i--) this.handLayers[i].mask = this.handMasks[i];
      this.handLayers.length = this.handMasks.length = 0;
      this.visitedLayers.clear();
      this.roots.length = 0;
      camera.layers.mask = mask;
      scene.background = background;
      scene.matrixWorldAutoUpdate = autoUpdate;
      renderer.autoClear = autoClear;
      renderer.setViewport(this.viewport);
      renderer.setScissor(this.scissor);
      renderer.setScissorTest(scissorTest);
    }
  }

  dispose() {
    this.material.uniforms.fieldColor.value = null;
    this.copy?.dispose();
    this.resolve?.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}

export class DuelScene3D {
  readonly frameProfile = new DuelFrameProfile();
  private shaderWarmup = new SourceDuelShaderWarmup();
  private cinematicWarmup = new SourceDuelShaderWarmup();
  private graveWarmups: Partial<Record<GraveSide, SourceDuelShaderWarmup>> = {};
  private appearanceWarmups = new Set<SourceDuelShaderWarmup>();
  private programProfile = new DuelProgramProfile();
  private reflectedCutinPrograms = new WeakSet<object>();
  private reflectCutinMaterial(material: THREE.Material) {
    // Match Three's compileAsync readiness check, scoped to this cut-in.
    const { currentProgram } = this.renderer.properties.get(material) as { currentProgram?: { getUniforms(): unknown } };
    if (!currentProgram || this.reflectedCutinPrograms.has(currentProgram)) return;
    currentProgram.getUniforms();
    this.reflectedCutinPrograms.add(currentProgram);
  }
  private cutinWarmTarget = new THREE.WebGLRenderTarget(1, 1);
  private completedRender: Record<string, number> = {};
  inspect() { return this.inspectPerformance(); }
  public onDisplayChange?: (info: ReturnType<DuelScene3D['displaySettings']>) => void;
  private displayDirty = true;
  private displayedHandScale = 0;
  private composite?: FieldComposite;
  private fieldDpr = 1;
  private foregroundLimit = 1;
  private splitResolutionActive = false;
  private fieldBufferWidth = 0;
  private fieldBufferHeight = 0;
  displaySettings() {
    return {
      splitResolutionActive: !!this.splitResolutionActive,
      fieldBufferWidth: this.fieldBufferWidth || this.renderer.domElement.width,
      fieldBufferHeight: this.fieldBufferHeight || this.renderer.domElement.height,
      drawingBufferWidth: this.renderer.domElement.width,
      drawingBufferHeight: this.renderer.domElement.height,
      maxFps: this.maxFps,
      cardFacePolicy: this.cardModels?.facePolicy ?? { hand: 1, focus: 1, field: 1, remote: 1 },
      hudOverlayMode: this.phaseButton?.domMode ? 'numbers-and-phase' : this.cardModels?.domStatus ? 'numbers' : '3d',
    };
  }

  inspectPerformance() {
    return {
      ...this.frameProfile.inspect(),
      resources: this.resourceAttempt?.inspect(),
      ktx2: inspectKtx2?.(),
      gpu: this.gpuProfile?.inspect(),
      contextLost: this.contextLost, recovering: this.recovering, recoveryError: this.recoveryError,
      faulted: this.faulted, suspended: this.suspended,
      programActivity: this.programProfile.inspect(),
      skinning: this.peripherals?.skinning,
      render: this.completedRender,
      memory: { ...this.renderer.info.memory },
      ...this.displaySettings(),
      pixelRatio: this.renderer.getPixelRatio(),
      drawingBuffer: [this.renderer.domElement.width, this.renderer.domElement.height],
      quality: this.renderQuality, thinking: this.thinking, idleFpsLimit: this.thinkingCap(performance.now()),
      autoReliefLevel: this.autoReliefLevel,
      weakGpu: this.weakGpu,
      liveAntialias: this.liveAntialias,
      graveShadowsEnabled: this.graveShadows.isEnabled(),
      drs: {
        enabled: this.drsEnabled,
        targetFps: this.drsTargetFps,
        emaFrameMs: +this.drsEmaMs.toFixed(2),
        currentDpr: this.fieldDpr,
        minDpr: this.drsMinDpr,
        maxDpr: this.drsMaxDpr,
        adjustments: this.drsAdjustments,
      },
      programs: this.renderer.info.programs?.length ?? 0,
      shaderWarmup: this.shaderWarmup.inspect(),
      cinematicWarmup: this.cinematicWarmup.inspect(),
      timeScale: this.timeScale,
      playbackSpeed: this.playbackSpeed,
      duelSpeed: this.duelSpeed,
      effectiveSpeed: this.effectiveDuelRate,
      playbackPaused: this.presentationPaused,
      bulletTime: this.bulletTime ? { ...this.bulletTime } : null,
    };
  }
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private gpuProfile: DuelGpuProfile;
  private cameraManager: DuelCameraManager;

  // 场景节点
  private boardGroup: THREE.Group;
  private zonesGroup: THREE.Group;
  private nearFieldGroup: THREE.Group | null = null;
  private farFieldGroup: THREE.Group | null = null;
  private celestialSphere: THREE.Object3D | null = null;

  // 当前主题记录
  private currentNearTheme: string = 'Mat_001';
  private currentFarTheme: string = 'Mat_001';
  private nearThemeRequest = 0;
  private farThemeRequest = 0;
  private disposed = false;

  // 1:1 原厂逻辑战损编排总线
  public orchestrator: FieldOrchestrator;

  // 当前破裂状态机阶段记录 (Phase 1:完好 ~ Phase 4:崩塌)
  public currentNearPhase: 1 | 2 | 3 | 4 = 1;
  public currentFarPhase: 1 | 2 | 3 | 4 = 1;

  private zoneMeshes = new Map<string, THREE.Mesh>();
  private zoneMaterials = new Map<string, THREE.ShaderMaterial>();
  private zoneInstancedMesh?: THREE.InstancedMesh;
  private zoneIds: string[] = [];
  private zoneIndexById = new Map<string, number>();
  private zoneIntensityAttr?: THREE.InstancedBufferAttribute;

  // 资产装配器
  private fieldModelLoader: FieldModelLoader;
  private readonly resourceAttempt: ReturnType<typeof beginSceneAttempt>;

  // 原版资源驱动的动态材质（雾气、魂光、熔岩等 UV 滚动）
  private scrollableMaterials = new Set<THREE.Material>();

  // 交互与动画
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private hoveredZoneId: string | null = null;
  private selectedZoneId: string | null = null;
  private animationFrameId: number | null = null;
  private lastTime = 0;
  private timeScale = 1.0;
  private playbackSpeed = 1;
  private duelSpeed = 1;
  private presentationPaused = false;
  public onPresentationRate?: (timeScale: number) => void;
  public onRecoveryError?: (error: unknown) => void;

  private get effectiveDuelRate() {
    return (this.nativePresentation ? this.duelSpeed : this.playbackSpeed) * (this.timeScale ?? 1);
  }

  private syncDuelRate() {
    fieldSoundPlayer?.setPlaybackSpeed?.(this.effectiveDuelRate);
    this.onPresentationRate?.(this.timeScale);
  }

  public setPlaybackPaused(paused: boolean): void {
    this.presentationPaused = paused;
    fieldSoundPlayer?.setPresentationPaused?.(paused);
  }

  /** ReplayAcc and DuelAcc share source handlers but retain independent state. */
  public setPlaybackSpeed(speed: number): void {
    if (isPositiveTimeScale(speed)) {
      this.playbackSpeed = speed;
      if (!this.nativePresentation) this.syncDuelRate();
    }
  }
  public setDuelSpeed(speed: number): void {
    if (isPositiveTimeScale(speed)) {
      this.duelSpeed = speed;
      if (this.nativePresentation) this.syncDuelRate();
    }
  }
  private bulletTime: { scale: number; duration: number; elapsed: number } | null = null;
  private eventCleanup?: () => void;
  private fieldPickTargets: THREE.Mesh[] = [];
  private readonly colorReaders = new WeakMap<THREE.Material, Set<THREE.Object3D>>();
  private activeColorReader(material: THREE.Material) {
    if (!material.visible || !material.userData.requiresSceneColor) return false;
    const owners = this.colorReaders?.get(material);
    if (!owners) return true;
    for (const owner of owners) {
      let node: THREE.Object3D | null = owner;
      let root: THREE.Object3D | null = null;
      while (node?.visible) {
        root = node;
        node = node.parent;
      }
      if (!node && (!this.scene || root === this.scene)) return true;
    }
    return false;
  }
  private sourceTimeMaterials = new Set<THREE.ShaderMaterial>();
  private dynamicAssets = new Map<THREE.Group, {
    timeMaterials: Set<THREE.ShaderMaterial>;
    scrolling: Set<THREE.Material>;
    transparent: Set<THREE.Mesh>;
    nonWriters: Set<THREE.Mesh>;
  }>();
  private depthTransparentObjects = new Set<THREE.Mesh>();
  private sourceDepthTarget?: THREE.WebGLRenderTarget;
  private sourceOpaqueTarget?: THREE.WebGLRenderTarget;
  private depthScale = 0.5;
  private renderQuality: RenderQualityPreset = 'high';
  private renderScale = 1.0;
  private maxFps: FpsCap = 0;
  private lastRenderedAt = -1;
  private nextFrameAt = 0;
  private drsEnabled = false;
  private drsTargetFps = 60;
  private drsMinDpr = 0.75;
  private drsMaxDpr = 2;
  private drsEmaMs = 16.67;
  private drsLastAdjustAt = 0;
  private drsAdjustments = 0;
  private pendingPixelRatio: number | null = null;
  private pendingResize: { width: number; height: number } | null = null;
  private lastViewportWidth = 0;
  private lastViewportHeight = 0;
  private loopStarted = false;
  private autoReliefDisabled = false;
  private autoReliefLevel: 0 | 1 | 2 = 0;
  private autoReliefEmaMs = 16.67;
  private autoReliefPoorSince = 0;
  private offscreenPassInterval = 1;
  private offscreenFrameCounter = 0;
  private lastDepthVP = new THREE.Matrix4();
  private hasDepthCapture = false;
  private hasOpaqueCapture = false;
  private bindingsDirty = true;
  private retiredTargets: THREE.WebGLRenderTarget[] = [];
  private captureWidth = 0;
  private captureHeight = 0;
  private weakGpu = false;
  private liveAntialias = false;
  private nearShadowCasters: THREE.Mesh[] = [];
  private farShadowCasters: THREE.Mesh[] = [];
  private readonly transparentCards: THREE.Object3D[] = [];
  private readonly hiddenDepthObjects: THREE.Object3D[] = [];
  private readonly opaqueTexelSize = new THREE.Vector4();
  private readonly _shadowCastersScratch: THREE.Mesh[] = [];
  private readonly sceneReflection = new SourceSceneReflection();
  private sourceDepthMaterial = new THREE.MeshDepthMaterial();
  private sourceClock = 0;
  private fieldClock = 0;
  private sourceViewport = new THREE.Vector2();
  private sourceViewProjection = new THREE.Matrix4();
  private graveMainLight!: THREE.DirectionalLight;
  private graveShadow = createDisabledGraveShadow();
  private graveShadows = new GraveShadows();
  private graveSlots = new GraveModelSlots((id, side) =>
    loadGraveKit(id, side, this.graveInputs(), {
      io: createCardModelIO(this.controller.signal, false),
      kitBaseURL: assetURL('grave-kits'),
      modelPreview: true,
      idlePreview: true,
      effectsPreview: true,
      hintPreview: true,
      activationPreview: true,
      effectAudio: (name, isCurrent) => {
        void fieldSoundPlayer.playSound(name, 1, isCurrent, { clock: 'background' });
      },
      baseURL: `${this.fieldModelLoader.getAssetBasePath().replace(/\/mats$/, '')}/graves`,
    }),
  );
  public readonly cards = new DuelCardRuntime(this.graveSlots, name => {
    void fieldSoundPlayer.playSound(name, 1, () => !this.disposed, { clock: name === 'SE_DUEL_SELECT' ? 'ui' : 'duel' });
  });
  public readonly messages = new DuelMessageSession(duelCardAPI);
  public readonly cardModels: CardModelRuntime;
  public readonly phaseButton: SourcePhaseButton;
  public readonly peripherals: SourceDuelPeripherals;
  public readonly duelEffects: SourceDuelEffects;
  public readonly chainSpots: SourceChainSpots;
  public readonly cinematics: SourceDuelCinematics;
  public readonly confirmations: SourceDuelConfirmations;
  public readonly interactions: SourceDuelInteractions;
  public readonly ready: Promise<void>;
  public initialization: 'loading' | 'ready' | 'failed' = 'loading';
  private _nativePresentation = false;
  public get nativePresentation(): boolean { return this._nativePresentation; }
  public set nativePresentation(value: boolean) {
    this._nativePresentation = value;
    this.syncDuelRate();
  }
  public onStatusHud?: (labels: readonly StatusHudLabel[]) => void;
  private lastHud: readonly StatusHudLabel[] = [];
  private readonly hudBuffer: StatusHudLabel[] = [];
  private publishStatusHud() {
    if (!this.onStatusHud) return;
    const show = this.cardModels.domStatus && !this.cinematics.animating;
    if (!show && !this.lastHud.length) return;
    const next = this.hudBuffer;
    next.length = 0;
    if (show) this.cardModels.appendStatusHud(next, this.lastViewportWidth, this.lastViewportHeight, window.devicePixelRatio || 1);
    if (next.length === this.lastHud.length && next.every((item, i) => item === this.lastHud[i])) return;
    this.lastHud = next.slice();
    this.onStatusHud(this.lastHud);
  }
  public onPhaseClick?: () => void;
  public onPresentationStep?: (delta: number) => void;
  public onPhaseReadyChange?: (ready: boolean) => void;
  private lastPhaseReady?: boolean;
  private syncPhaseReady() {
    if (!this.onPhaseReadyChange) return;
    const ready = this.phaseButtonInView;
    if (this.lastPhaseReady === ready) return;
    this.lastPhaseReady = ready;
    this.onPhaseReadyChange(ready);
  }
  get phaseButtonInView() {
    return this.phaseButton.inViewport(this.camera);
  }
  private unbindCards?: () => void;

  // 回调
  public onZoneHover?: (zoneId: string | null) => void;
  public onZoneClick?: (zoneId: string) => void;
  /** DuelButton.RefreshPosition uses GameCard.GetCardPosition, not the click point. */
  public pileActionPoint(controller: number, location: number): { x: number; y: number } {
    const point = sourceCardPosition(
      { id: 'pile', code: 0, controller: controller as 0 | 1, location, sequence: 0 }, 1, this.camera.fov,
    );
    this.boardGroup.updateWorldMatrix(true, false);
    this.camera.updateMatrixWorld();
    point.applyMatrix4(this.boardGroup.matrixWorld).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: (point.x + 1) * rect.width / 2, y: (1 - point.y) * rect.height / 2 };
  }
  /** DuelButton.RefreshPosition: model world position, otherwise GameCard GPS. */
  public cardActionPoint(card: InteractionAddress): { x: number; y: number; height: number } {
    const { current, handCount } = this.cards.actionAnchor(card);
    const model = current && this.cardModels.interactionAnchor(current.id);
    const height = model
      ? (card.location & 2 ? (card.controller === 0 ? 250 : -200) : 150)
      : (card.location & 65 ? (card.controller === 0 ? 230 : -150) : card.location & 8 && card.controller !== 0 ? -150 : 150);
    const point = model ? model.getWorldPosition(new THREE.Vector3()) : this.boardGroup.localToWorld(sourceCardPosition(
      current ?? { ...card, controller: card.controller as 0 | 1, id: 'action', code: 0 },
      handCount, this.camera.fov,
    ));
    this.camera.updateMatrixWorld();
    point.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: (point.x + 1) * rect.width / 2, y: (1 - point.y) * rect.height / 2, height };
  }
  public onCardDismiss?: () => void;
  private zoneAddress(id: string | null | undefined): InteractionAddress | undefined {
    if (!id) return;
    if (id === 'ex_monster_left' || id === 'ex_monster_right')
      return { controller: 0, location: 4, sequence: id === 'ex_monster_left' ? 5 : 6 };
    const match = id.match(/^(near|far)_(monster|spell|field_spell|main_deck|extra_deck)(?:_(\d))?$/);
    if (!match) return;
    return {
      controller: match[1] === 'near' ? 0 : 1,
      location:
        match[2] === 'monster'
          ? 4
          : ['spell', 'field_spell'].includes(match[2])
            ? 8
            : match[2] === 'main_deck'
              ? 1
              : 64,
      sequence: match[2] === 'field_spell' ? 5 : Number(match[3] ?? 0),
    };
  }
  public onCardClick?: (
    card: { controller: number; location: number; sequence: number },
    point: { x: number; y: number },
  ) => boolean;

  constructor(
    container: HTMLElement,
    appearance = { near: 'Mat_001', far: 'Mat_001', nearGrave: DEFAULT_GRAVE_KIT as string, farGrave: DEFAULT_GRAVE_KIT as string },
    onInitProgress?: (progress: DuelSceneInitProgress) => void,
    private readonly controller = new AbortController(),
  ) {
    this.resourceAttempt = beginSceneAttempt(controller.signal);
    onInitProgress?.({ initAttemptId: this.resourceAttempt.initAttemptId, completed: 0, total: 10, stage: '正在准备场地与卡片模型…' });
    this.fieldModelLoader = new FieldModelLoader(controller.signal);
    this.fieldModelLoader.setAssetBasePath(FieldModelLoader.getInstance().getAssetBasePath());
    const io = createCardModelIO(controller.signal);
    const presentation = assetURL('duel-presentation');
    const library = (count: number, manifest: string) => new CardModelLibrary(presentation, io, count, manifest);
    this.container = container;

    // 1. 场景创建 (设置深邃冷暗夜空底色，杜绝纯黑虚空穿帮)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913);

    // 2. 摄像机初始化 (针对容器初始宽高)
    const w = Math.max(container.clientWidth || window.innerWidth, 100);
    const h = Math.max(container.clientHeight || window.innerHeight, 100);
    const aspect = w / h;

    this.camera = new THREE.PerspectiveCamera(30, aspect, 0.3, 1000);
    this.cameraManager = new DuelCameraManager(this.camera);

    // 3. WebGL 渲染器 (不透明画布禁用浏览器 Alpha 合成；高画质保留硬件 MSAA，移动/中低档关闭 4x MSAA 节省 Tile Resolve 带宽)
    const params = new URLSearchParams(window.location.search);
    const effective = resolveEffectivePerformanceSettings(readDuelPerformanceSettings(), params);
    const initialQuality = effective.quality;
    setTextureResolutionScale(effective.textureResolution === 'half' ? 0.5 : 1);
    nativeCardFaces.setResolutionScale(effective.cardScale);
    setPreferKtx2(effective.preferKtx2);
    this.autoReliefDisabled = params.get('drs') === '0';
    const gpuProbe = probeWeakGpuRenderer();
    const aaParam = params.get('antialias');
    // On weak/integrated GPUs (Intel HD/UHD, Mesa, SwiftShader), disable 4x MSAA automatically
    // in balanced/performance modes to save 4x framebuffer bandwidth (hardware trilinear mipmaps + 8x anisotropy keep textures crisp).
    const useAntialias =
      aaParam === '1'
        ? true
        : aaParam === '0'
          ? false
          : gpuProbe.weak && initialQuality !== 'high'
            ? false
            : effective.antialias;
    // Enable GPU hardware trilinear mipmapping + anisotropic texture() sampling across all live presets
    // (eliminates oblique texture aliasing/jaggies AND removes 4x software WARP texelFetch overhead).
    setSourceFastTextureSampling(params.get('fastSampler') !== '0');
    this.renderer = new THREE.WebGLRenderer({
      antialias: useAntialias,
      stencil: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    void initKtx2Support(this.renderer);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    this.gpuProfile = new DuelGpuProfile(this.renderer.getContext());
    this.renderer.setTransparentSort(sourceChainSpotTransparentSort);
    this.renderer.info.autoReset = false;
    const glCtx = this.renderer.getContext();
    this.readDefaultSamples();
    const dbgExt = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererName = (dbgExt ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) ?? '') : '') || gpuProbe.renderer;
    if (gpuProbe.weak || WEAK_GPU_RENDERER_RE.test(rendererName)) {
      this.weakGpu = true;
      // Engage zero-blur Level-1 offscreen/shadow relief immediately on weak/integrated GPUs.
      this.autoReliefLevel = 1;
    }
    this.renderScale = effective.renderScale;
    this.maxFps = effective.maxFps;
    this.setRenderQuality(initialQuality);
    this.setDynamicResolution(effective.drs);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    // 对齐原版 Master Duel：禁用导致死黑切片的实时级联硬阴影，全面依托环境遮蔽与柔和光照
    this.renderer.shadowMap.enabled = false;
    this.container.appendChild(this.renderer.domElement);

    // 4. 灯光系统 (主副冷暖光，对齐 Master Duel 原版清爽明快的对战视线)
    this.setupLights();

    // 5. 挂载天球穹顶 (CelestialSphere_c001 缩放 2.0，自发光星空)
    this.celestialSphere = this.fieldModelLoader.loadCelestialSphere();
    this.scene.add(this.celestialSphere);

    // 6. 决斗台结构：原生 3D 网格零件装配与 32 卡格
    this.boardGroup = new THREE.Group();
    this.boardGroup.name = 'DuelBoardRoot';
    // 全局左/右手系映射：对齐 Unity 左手系与 Three.js 右手相机视口手性
    this.boardGroup.scale.set(-1, 1, 1);
    this.zonesGroup = new THREE.Group();
    this.zonesGroup.name = 'DuelZonesRoot';
    this.boardGroup.add(this.zonesGroup);
    this.scene.add(this.boardGroup);
    this.cardModels = new CardModelRuntime(
      this.cards,
      this.boardGroup,
      this.camera,
      () => this.graveInputs(),
      new CardModelLibrary(`${this.fieldModelLoader.getAssetBasePath().replace(/\/mats$/, '')}/cards`, io),
    );

    this.commitViewport(w, h);
    this.prepareSourceShaders(0, true);
    const gpuSkinning = new URLSearchParams(window.location.search).get('skinning') !== 'cpu';
    this.peripherals = new SourceDuelPeripherals(this.boardGroup, () => this.graveInputs(), new SourcePeripheralLibrary(this.sceneReflection, undefined, { base: assetURL('field-peripherals'), io }, gpuSkinning), effective.matesEnabled);
    this.syncPeripheralThrottle();
    this.peripherals.currentViewer = () => this.cinematics.tossViewer;
    this.peripherals.prepareAppearance = (libraries, objects) => this.withContext(async () => {
      const warmup = new SourceDuelShaderWarmup(); this.appearanceWarmups.add(warmup);
      const release = () => { this.appearanceWarmups.delete(warmup); warmup.dispose(); };
      try {
        const prepared = await warmup.prepare(
          this.renderer,
          this.camera,
          this.scene,
          libraries,
          () => this.graveInputs(),
          [],
          undefined,
          objects,
          { compactViews: true, skipOverlayOffscreen: true },
        );
        const status = warmup.inspect();
        if (!prepared || this.disposed) throw Error(status.fault || 'Scene disposed during appearance preparation');
        return release;
      } catch (error) { release(); throw error; }
    });
    this.phaseButton = new SourcePhaseButton(this.boardGroup, () => this.graveInputs(), library(0, 'models.json.gz'));
    this.duelEffects = new SourceDuelEffects(
      this.phaseButton.library,
      this.boardGroup,
      () => this.graveInputs(),
      this.cardModels,
    );
    this.duelEffects.onShake = heavy => this.shakeCamera(heavy);
    this.chainSpots = new SourceChainSpots(this.boardGroup, () => this.cards.inspect().cards, () => this.graveInputs(), () => this.camera.fov, library(1, 'chain-spots.json.gz'));
    this.duelEffects.onBattleCamera = (direct, high) => this.cameraManager.playCardBattle(direct, high);
    this.cinematics = new SourceDuelCinematics(this.cardModels, presentation, library(68, 'cinematics.json.gz'));
    this.duelEffects.onSpecialBattle = event => this.cinematics.handlesBattle(event);
    this.cinematics.onFinalAttackCardVisibility = (card, visible) => this.cardModels.setPresentationVisible(card, visible);
    this.cinematics.onFinalAttackCamera = offset => this.cameraManager.setFinalAttackOffset(offset);
    this.cinematics.onFinalAttackShake = () => this.shakeCamera(true);
    this.duelEffects.onHasCutin = code => this.cinematics.cutins.has(code);
    this.cinematics.cardEffects.onShake = heavy => this.shakeCamera(heavy);
    this.cinematics.onCardEffectNegate = chain => this.duelEffects.negateForResolution(chain);
    this.cinematics.prepareCutinRender = (view, textures) => this.withContext(async generation => {
      if (this.disposed) return;
      for (const texture of textures) this.renderer.initTexture(texture);
      const compileScene = new THREE.Scene();
      compileScene.add(view.group);
      view.group.traverse(o => {
        if (o instanceof THREE.Mesh) o.frustumCulled = false;
      });
      try {
        await this.renderer.compileAsync(compileScene, this.camera, compileScene);
        if (generation !== this.contextGeneration || this.disposed) return;
        compileScene.traverse(object => {
          const material = (object as THREE.Mesh).material;
          if (Array.isArray(material)) {
            for (const item of material) this.reflectCutinMaterial(item);
          } else if (material) this.reflectCutinMaterial(material);
        });
        if (!this.disposed) {
          const target = this.renderer.getRenderTarget();
          const visibility: Array<[THREE.Object3D, boolean]> = [],
            counts: Array<[THREE.InstancedMesh, number]> = [];
          view.group.traverse(o => {
            visibility.push([o, o.visible]);
            o.visible = true;
            if (o instanceof THREE.InstancedMesh) {
              counts.push([o, o.count]);
              o.count = Math.max(1, o.count);
            }
          });
          try {
            this.renderer.setRenderTarget(this.cutinWarmTarget);
            this.renderer.render(compileScene, this.camera);
          } finally {
            for (const [object, visible] of visibility) object.visible = visible;
            for (const [mesh, count] of counts) mesh.count = count;
            this.renderer.setRenderTarget(target);
          }
        }
      } finally {
        compileScene.remove(view.group);
      }
    });
    this.interactions = new SourceDuelInteractions(this.boardGroup, this.cardModels, () => this.graveInputs(), library(15, 'interactions.json'));
    this.confirmations = new SourceDuelConfirmations(this.boardGroup, this.cardModels, () => this.graveInputs(), library(4, 'confirmations.json.gz'));
    this.confirmations.currentViewer = () => this.cinematics.tossViewer;
    this.confirmations.onDeckFocus = (side, seconds) =>
      this.cameraManager.playConfirmFocus(side === 0 ? 'near' : 'far', seconds * 1000);
    this.cinematics.setPresentationOptions(effective);
    this.peripherals.setMatesEnabled(effective.matesEnabled);
    this.cinematics.setQuality(initialQuality);
    this.cardModels.setQuality(initialQuality, true, this.faceOverride());
    this.phaseButton.setDomMode(initialQuality === 'low' || initialQuality === 'potato');
    const INIT_TOTAL = 10;
    let initCompleted = 0;
    const reportInit = (stage: string, advance = true) => {
      if (advance && initCompleted < INIT_TOTAL) initCompleted++;
      if (!this.disposed && !controller.signal.aborted) onInitProgress?.({ initAttemptId: this.resourceAttempt.initAttemptId, completed: initCompleted, total: INIT_TOTAL, stage });
    };
    const trackStep = <T>(promise: Promise<T>, doneStage: string): Promise<T> =>
      trackSceneStep(controller, doneStage, promise).then(value => {
        reportInit(doneStage, true);
        return value;
      });
    const prepareFields = async () => {
      const fields = await this.setDualFieldThemes(appearance.near, appearance.far);
      if (this.disposed) return;
      for (const result of fields) {
        if (result.status === 'failed') throw result.error;
        if (result.status !== 'committed') throw Error('Initial field replacement was superseded');
      }
    };
    const prepareGraves = async () => {
      const graves = await Promise.all(
        (['near', 'far'] as const).map(side => this.setGraveKit(side, side === 'near' ? appearance.nearGrave : appearance.farGrave)),
      );
      if (!this.disposed && graves.some(committed => !committed)) throw Error('Initial grave replacement was superseded');
    };
    this.ready = Promise.all([
      trackStep(this.phaseButton.ready, '阶段控制器就绪'),
      trackStep(this.peripherals.ready, '桌宠与伴侣台就绪'),
      trackStep(this.chainSpots.ready, '连锁特效就绪'),
      trackStep(this.interactions.ready, '场地交互层就绪'),
      trackStep(this.confirmations.ready, '卡片展示组件就绪'),
      trackStep(this.cardModels.ready, '卡组与卡背模型就绪'),
      trackStep(this.cinematics.ready, '决斗演出模块就绪'),
      trackStep(prepareFields(), '双方 3D 决斗场地加载完成')
        .then(() => trackStep(prepareGraves(), '墓地与除外套件加载完成')),
    ]).then(async () => {
      if (this.disposed) return;
      const { fault } = this.cardModels.inspect();
      if (!this.cardModels.isReady || fault) await trackSceneStep(controller, '卡片模型校验', Promise.reject(Error(fault || 'Card models did not initialize')));
      reportInit('正在预热 3D 渲染着色器…', false);
      await trackSceneStep(controller, '着色器预热', this.withContext(generation => this.prepareSceneShaders(generation)));
      if (this.disposed) return;
      reportInit('3D 决斗场就绪', true);
      this.initialization = 'ready';
    }).catch(error => {
      this.initialization = 'failed';
      controller.abort(error);
      throw error;
    });
    void this.ready.catch(error => console.error('[DuelScene3D] Scene initialization failed', error));
    this.buildZones();
    // DuelBGManager adds these two BoxColliders independently of visual meshes.
    const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });
    for (const [side, x, z] of [
      ['player', 38, -10],
      ['opponent', -38, 10],
    ] as const) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), pickMaterial);
      box.position.set(x, 5, z);
      box.userData.fieldSide = side;
      this.boardGroup.add(box);
      this.fieldPickTargets.push(box);
    }

    // 7. 实例化 1:1 原厂真实战斗编排状态机
    this.orchestrator = new FieldOrchestrator({
      field0Theme: this.currentNearTheme,
      field1Theme: this.currentFarTheme,
      initialLp0: 8000,
      initialLp1: 8000,
      lpLimit: 8000,
    });
    this.setupOrchestratorHooks();
    this.orchestrator.initializeDuel(8000, 8000, 8000);
    // 1:1 对齐原厂 DuelBGManager.cs#BackgroundFieldInitialize，并按 BGM 选曲规则（默认 50/50 双方场地）开播
    fieldBgmPlayer.playBgmNormal(this.currentNearTheme, this.currentFarTheme);

    // 8. 事件监听与渲染循环
    this.setupEvents();
    (window as any).__DUEL_SCENE__ = this;
    DuelFieldAPI.getInstance().registerScene(this);
    this.unbindCards = duelCardAPI.bind(this.cards, this.messages, this.cardModels);
    this.startLoop();
  }

  private setupOrchestratorHooks(): void {
    this.orchestrator.onTapRequest = side => {
      const group = side === 'player' ? this.nearFieldGroup : this.farFieldGroup;
      return !!group && this.fieldModelLoader.tapOriginal(group);
    };
    this.orchestrator.onCrossSideShake = (side, trigger) => {
      const group = side === 'player' ? this.nearFieldGroup : this.farFieldGroup;
      if (group) this.fieldModelLoader.triggerOriginal(group, trigger);
    };
    this.orchestrator.onPhaseTransition = event => {
      const { side, toPhase, fromPhase, trigger } = event;
      if (trigger === 'TapAll') {
        void this.playFieldTapAnimation(side);
        return;
      }
      this.invalidateFieldCaptures();
      if (trigger === 'StartToPhase1') {
        // The field loader owns the asynchronous Start -> idle lifecycle. The
        // orchestrator may dispatch this before or after the model finishes
        // loading, so applying Phase 1 here would incorrectly cancel Start.
        if (side === 'player') this.currentNearPhase = 1;
        else this.currentFarPhase = 1;
        return;
      }
      console.info(`[DuelScene3D] FSM Phase Transition: ${side} P${fromPhase} -> P${toPhase}`);
      this.peripherals.setPhase(side === 'player' ? 0 : 1, toPhase);
      this.graveSlots.setPhase(side === 'player' ? 'near' : 'far', toPhase);
      const originalGroup = side === 'player' ? this.nearFieldGroup : this.farFieldGroup;
      if (originalGroup?.userData.originalRuntime) {
        if (side === 'player') this.currentNearPhase = toPhase as 1 | 2 | 3 | 4;
        else this.currentFarPhase = toPhase as 1 | 2 | 3 | 4;
        originalGroup.userData.requestedDamagePhase = toPhase;
        this.fieldModelLoader.triggerOriginal(originalGroup, trigger);
        return;
      }
      if (side === 'player') {
        this.currentNearPhase = toPhase as 1 | 2 | 3 | 4;
        if (this.nearFieldGroup) {
          void this.fieldModelLoader
            .applyFieldPhase(this.nearFieldGroup, toPhase as 1 | 2 | 3 | 4, true)
            .catch(err => console.warn('[DuelScene3D] Near damage anim unavailable:', err));
        }
      } else {
        this.currentFarPhase = toPhase as 1 | 2 | 3 | 4;
        if (this.farFieldGroup) {
          void this.fieldModelLoader
            .applyFieldPhase(this.farFieldGroup, toPhase as 1 | 2 | 3 | 4, true)
            .catch(err => console.warn('[DuelScene3D] Far damage anim unavailable:', err));
        }
      }
    };

    this.orchestrator.onMateAction = (side, action) => this.peripherals.mateAction(side === 'player' ? 0 : 1, action);

    this.orchestrator.onGeneralDamageShake = side => {
      const group = side === 'player' ? this.nearFieldGroup : this.farFieldGroup;
      if (!group) return;
      const phase = side === 'player' ? this.currentNearPhase : this.currentFarPhase;
      void this.fieldModelLoader
        .playFieldDamageAnimation(group, phase)
        .catch(error => console.warn(`[DuelScene3D] ${side} field damage animation unavailable:`, error));
    };

    this.orchestrator.onCameraShake = heavy => {
      this.shakeCamera(heavy);
    };

    this.orchestrator.onPlaySound = (soundName, volume) => {
      const clock = /^SE_FIELD_MAT/i.test(soundName) ? 'background' : 'duel';
      void fieldSoundPlayer.playSound(soundName, volume ?? 1.0, undefined, { clock });
    };

    this.orchestrator.onInitialize = () => {
      this.timeScale = 1;
      this.bulletTime = null;
      fieldSoundPlayer?.stopDuelSounds?.();
      this.syncDuelRate();
      this.duelEffects.clear();
      this.chainSpots.clear();
      this.peripherals.reset();
    };
    this.orchestrator.onBulletTime = (durationSeconds, scale) => {
      this.triggerBulletTime(scale, durationSeconds * 1000);
    };

    this.orchestrator.onExplosionEffect = side => {
      fieldBgmPlayer.stopBgm();
      this.duelEffects.finishDamage(side === 'player' ? 0 : 1);
    };

    this.orchestrator.onClimaxBgm = () => {
      if (this.orchestrator.life0 <= 0 || this.orchestrator.life1 <= 0) return;
      // 严格 1:1 对齐原厂 DuelBGManager.cs#UpdateBgEffects -> AudioManager.PlayBgmClimax()
      console.info('[DuelScene3D] LP < 25% Threshold! Climax Battle BGM Triggered!');
      fieldBgmPlayer.playBgmClimax();
    };
  }

  public getLiveAntialias(): boolean {
    return this.liveAntialias;
  }

  public isWeakGpu(): boolean {
    return this.weakGpu;
  }

  private syncPeripheralThrottle(): void {
    // Keep background peripherals at the rendered frame cadence (>= 30 FPS), never 10-15 FPS.
    this.peripherals?.setAnimationThrottle(1);
  }

  private invalidateFieldCaptures(): void {
    this.hasDepthCapture = this.hasOpaqueCapture = false;
    this.bindingsDirty = true;
    this.offscreenFrameCounter = 0;
    this.cachedInputs = undefined;
    // setRenderInterval also resets the shadow renderer's internal counter.
    this.graveShadows.setRenderInterval(this.offscreenPassInterval === 12 ? 6 : this.offscreenPassInterval === 6 ? 3 : 1);
  }

  private constrainOffscreenPasses() {
    const preset = this.renderQuality, level = this.autoReliefLevel;
    const economy = preset !== 'high' && preset !== 'balanced';
    const presetScale = economy ? 0.25 : preset === 'balanced' ? 0.35 : 0.5;
    const presetInterval = economy ? 12 : preset === 'balanced' ? 6 : 1;
    this.depthScale = Math.min(presetScale, level >= 2 ? 0.25 : level >= 1 ? 0.35 : 0.5);
    this.offscreenPassInterval = Math.max(presetInterval, level >= 2 ? 12 : level >= 1 ? 6 : 1);
  }

  private faceOverride() {
    const value = new URLSearchParams(window.location.search).get('cardTexRes');
    return value === 'full' ? 1 : value === 'half' ? 0.5 : undefined;
  }

  private hudEnabled = true;
  setHudEnabled(enabled: boolean) {
    this.hudEnabled = enabled;
    this.displayDirty = true;
    this.cardModels.enableHud(enabled);
    this.phaseButton.setDomMode(enabled && (this.renderQuality === 'low' || this.renderQuality === 'potato'));
    this.syncPhaseReady();
  }

  public setRenderQuality(preset: RenderQualityPreset, refreshFaces = true): void {
    this.renderQuality = preset;
    this.displayDirty = true;
    this.wake();
    this.applyPixelRatioBounds(this.loopStarted);
    if (this.loopStarted) this.lastRenderedAt = -1;
    const relief = this.autoReliefLevel;
    this.constrainOffscreenPasses();
    setSourceAnisotropy(preset === 'high' ? 8 : preset === 'balanced' ? 4 : 2);
    setParticleQuality(preset);
    this.cinematics?.setQuality(preset);
    this.cardModels?.setQuality(preset, refreshFaces, this.faceOverride());
    this.phaseButton?.setDomMode(this.hudEnabled && (preset === 'low' || preset === 'potato'));
    this.syncPhaseReady();
    const drs = new URLSearchParams(window.location.search).get('drs');
    this.drsEnabled = !this.autoReliefDisabled && (drs === '1' || preset !== 'high' || relief >= 1);
    const defaultTarget = preset === 'performance' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 30 : 60;
    this.drsTargetFps = this.maxFps || defaultTarget;
    this.drsEmaMs = 1000 / this.drsTargetFps;
    if (new URLSearchParams(window.location.search).get('fastSampler') !== '0') {
      setSourceFastTextureSampling(true);
    }
    // Real-time GraveShadows costs 23-57ms/pass on weak/integrated GPUs; fields already carry baked contact AO.
    const shadowsEnabled = preset === 'high' && relief === 0 && !this.weakGpu;
    this.graveShadows.setEnabled(shadowsEnabled);
    this.graveShadows.setResolutionScale(preset !== 'high' || relief >= 1 || this.weakGpu ? 0.5 : 1);
    this.invalidateFieldCaptures();
    this.syncPeripheralThrottle();
  }

  private physicalHeightDprCap(targetPhysicalHeight: number, nativeDpr: number, cssH: number, cssW: number): number {
    // Allow wide phones at full height, bound total fill on ultra-wide windows.
    const areaBudget = targetPhysicalHeight ** 2 * 2.4;
    return Math.min(nativeDpr, targetPhysicalHeight / cssH, Math.sqrt(areaBudget / (cssW * cssH)));
  }

  private applyPixelRatioBounds(defer = false): void {
    const nativeDpr = window.devicePixelRatio || 1;
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const cssH = Math.max(this.container?.clientHeight || window.innerHeight || 1, 1);
    const cssW = Math.max(this.container?.clientWidth || window.innerWidth || 1, 1);
    const weak = this.weakGpu || this.autoReliefLevel >= 1;
    const highTarget = !weak && !isMobile && cssH >= 900
      ? Math.max(1080, Math.min(2160, Math.round(cssH * Math.min(nativeDpr, 2))))
      : (weak && this.autoReliefLevel >= 2 ? 900 : 1080);
    const targets = weak
      ? { high: highTarget, balanced: 720, performance: 640, low: 480, potato: 360 }
      : { high: highTarget, balanced: 900, performance: 720, low: 540, potato: 384 };
    const cap = this.physicalHeightDprCap(targets[this.renderQuality], nativeDpr, cssH, cssW);
    // Foreground pixels stay independent of field DRS. Cap the output on
    // compact/mobile devices and retain native 1440p on desktop displays.
    const outputHeight = isMobile ? 1080 : Math.max(1080, Math.min(1440, cssH * nativeDpr));
    this.foregroundLimit = this.physicalHeightDprCap(outputHeight, nativeDpr, cssH, cssW);
    this.drsMaxDpr = cap * this.renderScale;
    this.drsMinDpr = this.drsMaxDpr * (this.renderQuality === 'high' ? 0.9 : 0.8);
    if (this.contextLost) return;
    if (defer) {
      const current = this.pendingPixelRatio ?? this.fieldDpr;
      if (current === undefined || Math.abs(current - this.drsMaxDpr) > .001 ||
          this.outputRatio(this.drsMaxDpr) !== this.renderer.getPixelRatio())
        this.pendingPixelRatio = this.drsMaxDpr;
    } else {
      this.pendingPixelRatio = null;
      this.commitRatio(this.drsMaxDpr);
    }
  }

  private outputRatio(field: number) {
    return this.renderQuality !== 'high' && field < this.foregroundLimit - .02 ? this.foregroundLimit : field;
  }

  private commitRatio(field: number, resize?: { width: number; height: number } | null) {
    this.fieldDpr = field;
    const output = this.outputRatio(field);
    this.splitResolutionActive = output > field;
    if (!this.splitResolutionActive) this.releaseComposite();
    if (resize) return this.commitViewport(resize.width, resize.height, output);
    if (output !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(output);
    this.updateBufferDimensions();
  }

  private updateBufferDimensions() {
    const { width, height } = this.renderer.domElement;
    this.fieldBufferWidth = this.splitResolutionActive
      ? Math.max(1, Math.min(width, Math.round(this.lastViewportWidth * this.fieldDpr))) : width;
    this.fieldBufferHeight = this.splitResolutionActive
      ? Math.max(1, Math.min(height, Math.round(this.lastViewportHeight * this.fieldDpr))) : height;
    this.displayDirty = true;
    this.cachedInputs = undefined;
  }

  private setSourceViewport() {
    if (this.splitResolutionActive) this.sourceViewport.set(this.fieldBufferWidth, this.fieldBufferHeight);
    else this.renderer.getDrawingBufferSize(this.sourceViewport);
  }

  private readDefaultSamples() {
    // Only query on creation/restore with the default framebuffer bound.
    const gl = this.renderer.getContext();
    this.liveAntialias = gl.getParameter(gl.SAMPLES) > 0 || !!gl.getContextAttributes()?.antialias;
  }

  private releaseComposite() {
    this.composite?.dispose();
    this.composite = undefined;
  }

  private collectForegroundRoots(roots: THREE.Object3D[]) {
    this.cardModels?.appendForegroundObjects?.(roots);
    this.chainSpots?.appendForegroundObjects?.(roots);
    this.interactions?.appendForegroundObjects?.(roots);
    this.confirmations?.appendForegroundObjects?.(roots);
    this.duelEffects?.appendForegroundObjects?.(roots);
    this.phaseButton?.appendForegroundObjects?.(roots);
  }

  private renderBoard() {
    if (!this.splitResolutionActive) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const composite = this.composite ??= new FieldComposite(this.liveAntialias);
    composite.draw(this.renderer, this.scene, this.camera, roots => this.collectForegroundRoots(roots),
      this.fieldBufferWidth, this.fieldBufferHeight);
  }

  /** MDPro3 SettingServantUI.OnScaleChange equivalent: scale internal framebuffer resolution (0.5x ~ 1.0x). */
  public setRenderScale(scale: number): void {
    const clamped = Math.max(0.5, Math.min(1.0, scale));
    if (clamped === this.renderScale) return;
    this.renderScale = clamped;
    this.applyPixelRatioBounds(this.loopStarted);
    if (this.loopStarted) this.lastRenderedAt = -1;
    this.invalidateFieldCaptures();
  }

  public getRenderScale(): number {
    return this.renderScale;
  }

  /** MDPro3 Application.targetFrameRate equivalent: throttle RAF render loop (0 = uncapped, 30, 60). */
  public setMaxFps(fps: FpsCap): void {
    const requestedMaxFpsRaw = new URLSearchParams(window.location.search).get('maxFps');
    if (requestedMaxFpsRaw !== null && requestedMaxFpsRaw !== '') {
      const override = Number(requestedMaxFpsRaw);
      if (override === 30 || override === 60 || override === 0) fps = override;
    }
    this.displayDirty = true;
    this.maxFps = this.autoReliefLevel >= 2 && fps === 0 ? 30 : normalizeFpsCap(fps);
    this.lastRenderedAt = -1;
    this.drsTargetFps = this.maxFps ||
      (this.renderQuality === 'performance' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 30 : 60);
    this.drsEmaMs = 1000 / this.drsTargetFps;
  }

  public getMaxFps(): FpsCap {
    return this.maxFps;
  }

  /** Apply the full MDPro3-style performance settings bundle atomically at runtime. */
  public applyPerformanceSettings(settings: DuelPerformanceSettings): void {
    const effective = resolveEffectivePerformanceSettings(settings, new URLSearchParams(window.location.search));
    const qualityChanged = this.renderQuality !== effective.quality;
    if (qualityChanged) {
      this.autoReliefLevel = this.weakGpu ? 1 : 0;
      this.autoReliefPoorSince = 0;
      this.autoReliefEmaMs = 16.67;
      this.renderScale = effective.renderScale;
      this.maxFps = effective.maxFps;
      this.setRenderQuality(effective.quality, false);
    } else {
      this.setRenderScale(effective.renderScale);
      const cap = this.autoReliefLevel >= 2 && !effective.maxFps ? 30 : effective.maxFps;
      if (cap !== this.maxFps) this.setMaxFps(cap);
    }
    const drs = !this.autoReliefDisabled && (effective.drs || this.autoReliefLevel > 0);
    if (drs !== this.drsEnabled) this.setDynamicResolution(drs);
    setTextureResolutionScale(effective.textureResolution === 'half' ? 0.5 : 1);
    if (nativeCardFaces.getResolutionScale() !== effective.cardScale) {
      if (effective.cardScale === 1) nativeCardFaces.setResolutionScale(1);
      else nativeCardFaces.setResolutionScale(effective.cardScale);
      this.cinematics.resetFaceCache();
      this.cardModels.refreshFaces();
    } else if (qualityChanged) this.cardModels.refreshFaces();
    setPreferKtx2(effective.preferKtx2);
    this.cinematics.setPresentationOptions({
      cutinEnabled: effective.cutinEnabled,
      cardEffectsEnabled: effective.cardEffectsEnabled,
      summonEffectsEnabled: effective.summonEffectsEnabled,
    });
    this.peripherals.setMatesEnabled(effective.matesEnabled);
  }

  public setDynamicResolution(enabled: boolean, targetFps = this.drsTargetFps): void {
    this.drsEnabled = Boolean(enabled);
    this.drsTargetFps = Number.isFinite(targetFps) ? Math.max(30, Math.min(120, targetFps)) : 30;
    this.drsEmaMs = 1000 / this.drsTargetFps;
    if (!this.contextLost && !this.drsEnabled) {
      const currentDpr = this.pendingPixelRatio ?? this.fieldDpr;
      if (Math.abs(this.drsMaxDpr - currentDpr) > 0.001) {
        if (this.loopStarted) {
          this.pendingPixelRatio = this.drsMaxDpr;
          this.lastRenderedAt = -1;
        } else {
          this.pendingPixelRatio = null;
          this.commitRatio(this.drsMaxDpr);
        }
      }
    }
  }

  private updateDynamicResolution(frameMs: number, now: number): void {
    if (!this.shaderWarmup.inspect().ready || frameMs <= 0 || frameMs > 250) return;
    // Automatic low-FPS self-rescue for weak/integrated GPUs even in default high mode (no effect on smooth GPUs).
    if (!this.autoReliefDisabled) {
      this.autoReliefEmaMs = this.autoReliefEmaMs * 0.92 + frameMs * 0.08;
      const threshold = this.autoReliefLevel === 0 ? 36 : 38;
      if (this.autoReliefLevel < 2 && this.autoReliefEmaMs > threshold) {
        if (!this.autoReliefPoorSince) this.autoReliefPoorSince = now;
        else if (now - this.autoReliefPoorSince >= 2000) {
          this.autoReliefLevel = (this.autoReliefLevel + 1) as 1 | 2;
          this.autoReliefPoorSince = 0;
          this.constrainOffscreenPasses();
          this.graveShadows.setEnabled(false);
          this.graveShadows.setResolutionScale(0.5);
          this.invalidateFieldCaptures();
          if (this.autoReliefLevel >= 2 && this.maxFps === 0) {
            // Prefer steady sharp 30 FPS over blurry sub-1.0 resolution on weak GPUs.
            this.maxFps = 30;
            this.displayDirty = true;
            this.drsTargetFps = 30;
          }
          this.applyPixelRatioBounds(true);
          this.syncPeripheralThrottle();
          this.drsEnabled = true;
          console.info('[DuelScene3D] Engaged auto low-FPS GPU relief', {
            level: this.autoReliefLevel,
            emaMs: +this.autoReliefEmaMs.toFixed(1),
            dpr: this.pendingPixelRatio ?? this.fieldDpr,
            offscreenPassInterval: this.offscreenPassInterval,
          });
        }
      } else {
        this.autoReliefPoorSince = 0;
      }
    }
    if (!this.drsEnabled) return;
    // Exponential moving average over ~25 frames prevents reacting to single-frame spikes.
    this.drsEmaMs = this.drsEmaMs * 0.92 + frameMs * 0.08;
    const elapsed = now - this.drsLastAdjustAt;
    if (elapsed < 3000) return;
    const budgetMs = 1000 / this.drsTargetFps;
    const current = this.pendingPixelRatio ?? this.fieldDpr;
    if (this.drsEmaMs > budgetMs * 1.18 && current > this.drsMinDpr + 0.01) {
      const next = Math.max(this.drsMinDpr, Math.round((current - 0.15) * 20) / 20);
      if (next !== current) {
        // Defer canvas resize to the start of the next frame before render()
        // so mutating canvas.width/height never clears a freshly drawn frame to black.
        this.pendingPixelRatio = next;
        this.drsLastAdjustAt = now;
        this.drsAdjustments++;
      }
    } else if (elapsed >= 4500 && this.drsEmaMs < budgetMs * 0.65 && current < this.drsMaxDpr - 0.01) {
      const next = Math.min(this.drsMaxDpr, Math.round((current + 0.1) * 20) / 20);
      if (next !== current) {
        this.pendingPixelRatio = next;
        this.drsLastAdjustAt = now;
        this.drsAdjustments++;
      }
    }
  }

  public getRenderQuality(): 'high' | 'balanced' | 'performance' | 'low' | 'potato' {
    return this.renderQuality;
  }

  private cinematicPreparation?: Promise<void>;
  public async warmCinematics(): Promise<void> {
    this.restoreCinematics = true;
    return this.cinematicPreparation ??= this.withContext(() => this.prepareCinematics())
      .finally(() => { this.cinematicPreparation = undefined; });
  }

  private async prepareCinematics(): Promise<void> {
    if (this.disposed || this.cinematicWarmup.inspect().ready) return;
    const eagerOverlays = new Set([this.cinematics.phaseBanner.library, this.cinematics.attack.library]);
    const prepared = await this.cinematicWarmup.prepare(
      this.renderer,
      this.camera,
      this.scene,
      this.cinematics.fieldShaderLibraries,
      () => this.graveInputs(),
      this.cinematics.overlayShaderLibraries.filter(lib => !eagerOverlays.has(lib)),
      (library, scene) => this.cinematics.shaderWarmupInputs(library, scene),
      [],
      {
        compactViews: true,
        skipOverlayOffscreen: true,
        deferOverlayTextures: this.renderQuality !== 'high',
        prefabFilter: (library, name) => library !== this.cinematics.library || !name.startsWith('DuelChain'),
      },
    );
    if (!prepared && !this.disposed) throw Error(this.cinematicWarmup.inspect().fault || 'Cinematic shader preparation failed');
  }

  public triggerBulletTime(scale = 0.1, durationMs = 850): void {
    const duration = durationMs / 1000;
    if (this.disposed || !isPositiveTimeScale(scale) || !isPositiveTimeScale(duration)) return;
    this.timeScale = scale;
    this.bulletTime = { scale, duration, elapsed: 0 };
    this.syncDuelRate();
  }

  private updateBulletTime(scaledDelta: number): void {
    const tween = this.bulletTime;
    if (!tween || scaledDelta <= 0) return;
    tween.elapsed += scaledDelta;
    const progress = Math.min(1, tween.elapsed / tween.duration);
    const weight = progress * progress;
    this.timeScale = tween.scale * (1 - weight) + weight;
    if (progress === 1) this.bulletTime = null;
    this.syncDuelRate();
  }

  private setupLights(): void {
    // 1. 全局环境底色：提高环境光充足率，杜绝背光台阶与边缘石槽出现死黑断层
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.85);
    this.scene.add(ambient);

    // 2. 半球天光包裹 (天穹冷清蓝 0xa5f3fc，地面黛青灰 0x334155) 提供自然通透的天光包裹感
    const hemiLight = new THREE.HemisphereLight(0xa5f3fc, 0x334155, 0.95);
    this.scene.add(hemiLight);

    // 3. 高位自然天光主平行光 (角度端正柔和，漫射全场，无刺眼硬切阴影)
    const mainLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    this.graveMainLight = createSourceGraveMainLight();
    mainLight.position.set(10, 80, -5);
    mainLight.target.position.set(0, 0, 0);
    this.scene.add(mainLight);
    this.scene.add(mainLight.target);

    // 4. 远端神殿轮廓光 (冷青色，勾勒远景建筑与巨石阵边缘)
    const farRimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    farRimLight.position.set(-25, 55, 45);
    farRimLight.target.position.set(0, 0, 10);
    this.scene.add(farRimLight);
    this.scene.add(farRimLight.target);

    // 5. 侧翼柔和漫补光 (照亮左下角与外侧台阶的暗面，呈现细腻的青苔石缝细节)
    const sideRimLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    sideRimLight.position.set(-35, 30, -35);
    sideRimLight.target.position.set(0, 0, -12);
    this.scene.add(sideRimLight);
    this.scene.add(sideRimLight.target);
    for (const light of [ambient, hemiLight, mainLight, farRimLight, sideRimLight]) light.layers.enable(1);
  }

  public setNearFieldTheme(matId: string): Promise<FieldThemeChange> {
    return this.setFieldHalf('near', matId);
  }

  public setFarFieldTheme(matId: string): Promise<FieldThemeChange> {
    return this.setFieldHalf('far', matId);
  }

  public isFieldThemeRequestCurrent(side: GraveSide, request: number): boolean {
    return !this.disposed && request === (side === 'near' ? this.nearThemeRequest : this.farThemeRequest);
  }

  private async setFieldHalf(side: GraveSide, matId: string): Promise<FieldThemeChange> {
    if (this.disposed) return { status: 'superseded' };
    const near = side === 'near';
    const request = near ? ++this.nearThemeRequest : ++this.farThemeRequest;
    const current = () => this.isFieldThemeRequestCurrent(side, request);
    let field: THREE.Group | undefined;
    let committed = false;
    try {
      field = await (near ? this.fieldModelLoader.loadNearHalf(matId) : this.fieldModelLoader.loadFarHalf(matId));
      if (!current()) return { status: 'superseded' };

      const phase = near ? this.currentNearPhase : this.currentFarPhase;
      if (phase !== 1) await this.fieldModelLoader.applyFieldPhase(field, phase, false);
      else if (!await this.fieldModelLoader.initializeFieldAnimation(field, 1, true))
        throw Error(`Failed to initialize ${side} field animation`);
      if (!current()) return { status: 'superseded' };

      const grave = this.graveSlots.fieldSocket(side, field);
      const peripheralSide = near ? 0 : 1;
      const peripherals = this.peripherals.fieldSockets(peripheralSide, field);
      const casters = GraveShadows.fieldCasters(field);
      const previous = near ? this.nearFieldGroup : this.farFieldGroup;

      this.registerDynamicAssets(field);
      this.graveSlots.attachField(side, field, grave);
      this.peripherals.attachField(peripheralSide, field, peripherals);
      this.boardGroup.add(field);
      const managerName = field.userData.originalRuntime?.managerName ?? matId;
      if (near) {
        this.nearFieldGroup = field;
        this.nearShadowCasters = casters;
        this.currentNearTheme = matId;
        if (this.orchestrator) this.orchestrator.field0Theme = managerName;
      } else {
        this.farFieldGroup = field;
        this.farShadowCasters = casters;
        this.currentFarTheme = matId;
        if (this.orchestrator) this.orchestrator.field1Theme = managerName;
      }
      committed = true;
      this.invalidateFieldCaptures();
      if (previous) {
        this.unregisterDynamicAssets(previous);
        previous.removeFromParent();
        this.fieldModelLoader.cancelFieldAnimation(previous);
      }
      console.info(`[DuelScene3D] Updated ${side} field to ${matId}`);
      return { status: 'committed', request };
    } catch (error) {
      if (!current()) return { status: 'superseded' };
      console.error(`[DuelScene3D] Failed to set ${side} field theme ${matId}`, error);
      return { status: 'failed', error };
    } finally {
      if (field && !committed) {
        this.unregisterDynamicAssets(field);
        field.removeFromParent();
        this.fieldModelLoader.cancelFieldAnimation(field);
      }
    }
  }

  /**
   * 注册原版材质中明确配置的 UV 滚动效果。
   * 不根据节点名称猜测石块、柱子或森林节点的运动，避免制造原版不存在的全场漂浮。
   */
  private cachedInputs?: ReturnType<typeof graveSceneInputs>;
  private graveInputs() {
    if (this.cachedInputs) return this.cachedInputs;
    this.setSourceViewport();
    const opaque = this.opaqueTargetForViewport();
    const inputs = graveSceneInputs(
      this.camera,
      this.graveMainLight,
      this.sourceClock,
      this.sourceViewport,
      this.graveShadow,
      this.sourceDepthTarget?.depthTexture ?? undefined,
      this.graveShadows.inputs,
    );
    inputs.textures._CameraOpaqueTexture = opaque.texture;
    inputs.vectors._CameraOpaqueTexture_TexelSize = this.opaqueTexelSize.set(1 / opaque.width, 1 / opaque.height, opaque.width, opaque.height);
    return (this.cachedInputs = this.sceneReflection.inputs(inputs));
  }

  private opaqueTargetForViewport() {
    const scale = this.renderQuality === 'potato' ? 0.125
      : this.renderQuality === 'high' && !this.autoReliefLevel ? 1 : this.depthScale;
    const width = Math.max(2, Math.ceil(this.sourceViewport.x * scale));
    const height = Math.max(2, Math.ceil(this.sourceViewport.y * scale));
    const old = this.sourceOpaqueTarget;
    if (old && old.width === width && old.height === height) return old;
    if (old) this.retiredTargets.push(old);
    this.hasOpaqueCapture = false;
    this.bindingsDirty = true;
    this.cachedInputs = undefined;
    this.sourceOpaqueTarget = new THREE.WebGLRenderTarget(width, height, {
      type: this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float')
        ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      generateMipmaps: false, colorSpace: THREE.NoColorSpace,
    });
    return this.sourceOpaqueTarget;
  }

  /** The two adapted kits share the existing source runtime and slot lifecycle. */
  public async setGraveKit(side: GraveSide, id: string): Promise<boolean> {
    if (this.disposed) return false;
    this.prepareSourceShaders(0, true);
    const previous = this.graveSlots.current(side);
    const committed = await this.graveSlots.replace(side, id);
    if (committed) {
      if (previous) this.unregisterDynamicAssets(previous.group);
      const current = this.graveSlots.current(side)!;
      this.registerDynamicAssets(current.group);
      if (!this.contextLost && this.initialization === 'ready') {
        void this.prepareGraveShaders(side, current).catch(error => console.warn('[DuelScene3D] Grave shader preparation failed', error));
      }
    }
    return committed;
  }

  private async prepareGraveShaders(side: GraveSide, model: GraveKitModel): Promise<boolean> {
    this.graveWarmups[side]?.dispose();
    const warmup = this.graveWarmups[side] = new SourceDuelShaderWarmup();
    let prepared = false;
    try {
      prepared = await warmup.prepare(
        this.renderer,
        this.camera,
        this.scene,
        model.warmupLibraries?.() ?? [],
        () => this.graveInputs(),
        [],
        undefined,
        model.warmupObjects?.() ?? [],
        { compactViews: true, skipOverlayOffscreen: true },
      );
      if (this.graveWarmups[side] !== warmup) return false;
      if (!prepared) {
        if (warmup.failureCause) throw warmup.failureCause;
        const { fault } = warmup.inspect();
        if (fault) console.warn(`[DuelScene3D] Grave shader preparation failed for ${side}`, fault);
      }
      return prepared;
    } finally {
      if (!prepared && this.graveWarmups[side] === warmup) {
        warmup.dispose();
        delete this.graveWarmups[side];
      }
    }
  }

  /** Preserve the existing developer API used by the isolated acceptance pages. */
  public setGraveModelPreview(side: GraveSide, id: string): Promise<boolean> {
    return this.setGraveKit(side, id);
  }

  public inspectGraveKits() {
    return Object.fromEntries(
      (['near', 'far'] as const).map(side => {
        const model = this.graveSlots.current(side);
        return [
          side,
          model
            ? {
                id: model.document.id,
                side: model.document.side,
                socket: model.group.parent?.name,
                counts: { ...model.counts },
                idle: !!model.idle,
                effects: !!model.effects,
                hints: !!model.hints,
                activations: !!model.activations,
              }
            : null,
        ];
      }),
    );
  }

  public setGraveCounts(side: GraveSide, counts: GraveCounts): void {
    this.graveSlots.setCounts(side, counts);
  }

  /** Source direction is explicit: GameCard's ToGrave/ToExclude also pass false. */
  public playGraveEffectPreview(side: GraveSide, zone: 'Grave' | 'Exclude', isIn: boolean): boolean {
    return this.graveSlots.playEffect(side, zone, isIn);
  }

  private graveZoneAtPointer(): string | null {
    const hit = this.raycaster.intersectObjects(this.graveSlots.pickTargets, false)[0];
    if (!hit) return null;
    const { graveSide, graveZone } = hit.object.userData;
    return `${graveSide}_${graveZone === 'Grave' ? 'graveyard' : 'banished'}`;
  }

  private updateGravePointer(zoneId: string | null, pressing: boolean): void {
    const match = zoneId?.match(/^(near|far)_(graveyard|banished)$/);
    this.graveSlots.setInteraction(
      match ? (match[1] as GraveSide) : null,
      match ? ((match[2] === 'graveyard' ? 'Grave' : 'Exclude') as GraveZone) : null,
      pressing,
    );
  }

  private registerDynamicAssets(group: THREE.Group): void {
    const timeMaterials = new Set<THREE.ShaderMaterial>();
    const scrolling = new Set<THREE.Material>();
    const transparent = new Set<THREE.Mesh>();
    const nonWriters = new Set<THREE.Mesh>();
    const recordTimeMaterial = (material: THREE.Material) => {
      const shader = material as THREE.ShaderMaterial;
      if (shader.uniforms?.sourceTime) timeMaterials.add(shader);
    };
    group.traverse(obj => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      // Depth masks keep their own colorWrite=false in the opaque pass.
      // Same-queue mixed ZWrite groups are filtered individually in DepthOnly.
      if (!materials.some(material => material && writesFieldDepth(material))) {
        if (materials.some(material => material && !material.transparent && material.colorWrite)) nonWriters.add(mesh);
        else transparent.add(mesh);
      }
      for (const material of materials) {
        if (!material) continue;
        recordTimeMaterial(material);
        if (material.userData.requiresSceneColor && this.colorReaders) {
          const owners = this.colorReaders.get(material) ?? new Set<THREE.Object3D>();
          owners.add(mesh);
          this.colorReaders.set(material, owners);
        }
        if ((material as THREE.MeshBasicMaterial).map && material.userData.uvScrollSpeed) scrolling.add(material);
      }
    });
    // Lazy particle material clones share the source uniforms with this identity.
    for (const particles of group.userData.sourceParticles ?? []) recordTimeMaterial(particles.sourceMaterial);
    for (const material of timeMaterials) this.sourceTimeMaterials.add(material);
    for (const material of scrolling) this.scrollableMaterials.add(material);
    for (const mesh of transparent) this.depthTransparentObjects.add(mesh);
    this.dynamicAssets.set(group, { timeMaterials, scrolling, transparent, nonWriters });
  }

  private unregisterDynamicAssets(group: THREE.Group): void {
    const assets = this.dynamicAssets.get(group);
    if (!assets) return;
    if (this.colorReaders) {
      group.traverse(obj => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const material of materials) {
          const owners = material ? this.colorReaders.get(material) : undefined;
          if (!owners) continue;
          owners.delete(mesh);
          if (!owners.size) this.colorReaders.delete(material);
        }
      });
    }
    for (const material of assets.timeMaterials) this.sourceTimeMaterials.delete(material);
    for (const material of assets.scrolling) this.scrollableMaterials.delete(material);
    for (const mesh of assets.transparent) this.depthTransparentObjects.delete(mesh);
    this.dynamicAssets.delete(group);
  }

  /**
   * 兼容旧调用名，转发到场地本体的原版 TapAll/TapPhase* 动画。
   */
  public playFieldTapEffect(side: 'player' | 'opponent'): void {
    void this.playFieldTapAnimation(side);
  }

  private async playFieldTapAnimation(side: 'player' | 'opponent'): Promise<void> {
    const group = side === 'player' ? this.nearFieldGroup : this.farFieldGroup;
    if (!group) {
      return;
    }

    const animationSide = side === 'player' ? 'near' : 'far';
    const phase = side === 'player' ? this.currentNearPhase : this.currentFarPhase;

    try {
      const played = await this.fieldModelLoader.playFieldTapAnimation(group, animationSide, phase);
      if (!played) {
        console.info(
          `[DuelScene3D] Field Tap animation unavailable: ${group.userData?.matId ?? 'unknown'}:${animationSide}`,
        );
      }
    } catch (error) {
      console.warn(`[DuelScene3D] Field Tap animation failed: ${animationSide}`, error);
    }
  }

  /**
   * 批量更新双方半场
   */
  public setDualFieldThemes(nearId: string, farId: string): Promise<[FieldThemeChange, FieldThemeChange]> {
    return Promise.all([this.setNearFieldTheme(nearId), this.setFarFieldTheme(farId)]);
  }

  /**
   * 设置半场或全场的破裂状态机阶段 (Phase 1 ~ 4)
   * 自动联动受击震屏与模型动态破裂
   */
  public setFieldPhase(side: 'player' | 'opponent' | 'both', phase: 1 | 2 | 3 | 4, triggerShake: boolean = true): void {
    this.invalidateFieldCaptures();
    if (side === 'player' || side === 'both') {
      this.currentNearPhase = phase;
      this.peripherals.setPhase(0, phase);
      this.graveSlots.setPhase('near', phase);
      if (this.nearFieldGroup) {
        void this.fieldModelLoader
          .applyFieldPhase(this.nearFieldGroup, phase, true)
          .catch(error => console.warn('[DuelScene3D] Near damage animation unavailable:', error));
      }
    }
    if (side === 'opponent' || side === 'both') {
      this.currentFarPhase = phase;
      this.peripherals.setPhase(1, phase);
      this.graveSlots.setPhase('far', phase);
      if (this.farFieldGroup) {
        void this.fieldModelLoader
          .applyFieldPhase(this.farFieldGroup, phase, true)
          .catch(error => console.warn('[DuelScene3D] Far damage animation unavailable:', error));
      }
    }

    if (triggerShake) {
      if (phase === 2) {
        this.shakeCamera(false); // 受击轻震
      } else if (phase === 3) {
        this.shakeCamera(true); // 破坏巨震
      } else if (phase === 4) {
        this.shakeCamera(true); // 终局大巨震
        setTimeout(() => this.shakeCamera(true), 200);
      }
    }

    console.info(`[DuelScene3D] Field Phase switched to: Phase ${phase} for side: ${side}`);
  }

  /**
   * 1:1 原厂战斗编排接口：施加扣血受创 (Damage)
   */
  public damage(player: 0 | 1, value: number, finalLife: number): void {
    this.orchestrator.Damage(player, value, finalLife);
  }

  /**
   * 1:1 原厂战斗编排接口：施加生命回复 (Recover)
   */
  public recover(player: 0 | 1, finalLife: number): void {
    this.orchestrator.Recover(player, finalLife);
  }

  /**
   * 1:1 原厂战斗编排接口：直接设值生命点 (LpUpdate)
   */
  public lpUpdate(player: 0 | 1, finalLife: number): void {
    this.orchestrator.LpUpdate(player, finalLife);
  }

  /**
   * 1:1 原厂战斗编排接口：我方决斗败北 (HeroLose)
   */
  public heroLose(): void {
    this.orchestrator.HeroLose();
  }

  /**
   * 1:1 原厂战斗编排接口：对方决斗败北 (RivalLose)
   */
  public rivalLose(): void {
    this.orchestrator.RivalLose();
  }

  /**
   * 1:1 原厂战斗编排接口：平局双双崩解 (Draw)
   */
  public draw(): void {
    this.orchestrator.Draw();
  }

  /**
   * 1:1 原厂战斗编排接口：地表点击互动 (OnFieldTap)
   */
  public tapField(player: 0 | 1, hitPoint?: THREE.Vector3): boolean {
    // 视觉动画必须由通过 1 秒外层防抖后的 TapAll 事件触发；
    // 不能在这里提前播放，否则被原版防抖拦截的点击也会产生动效。
    void hitPoint;
    return this.orchestrator.OnFieldTap(player);
  }

  /**
   * 获取底层状态机总线实例
   */
  public getOrchestrator(): FieldOrchestrator {
    return this.orchestrator;
  }

  /**
   * 获取当前生效的双方主题
   */
  public getCurrentThemes(): { near: string; far: string } {
    return {
      near: this.currentNearTheme,
      far: this.currentFarTheme,
    };
  }

  /**
   * 兼容原有单主题调用
   */
  public async loadFieldTheme(matId: string = 'Mat_001'): Promise<void> {
    await this.setDualFieldThemes(matId, matId);
  }

  /**
   * 建立 32 个功能卡格 (合并为单次 InstancedMesh Draw Call，坐标与高度严格对齐规范第十二章)
   */
  private buildZones(): void {
    const zones = FieldZones.getAllZones();
    const count = zones.length;
    const geo = new THREE.PlaneGeometry(1, 1);
    const colors = new Float32Array(count * 3);
    const intensities = new Float32Array(count);
    const color = new THREE.Color();
    const mat = DuelMaterials.createInstancedZoneBorderMaterial();
    const instanced = new THREE.InstancedMesh(geo, mat, count);
    instanced.name = 'DuelZonesInstanced';
    instanced.frustumCulled = false;

    const dummy = new THREE.Object3D();
    this.zoneIds = [];
    this.zoneIndexById.clear();

    for (let i = 0; i < count; i++) {
      const z = zones[i];
      dummy.position.set(z.position.x, z.position.y + 0.02, z.position.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(z.size.width, z.size.height, 1);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);

      color.set(z.highlightColor ?? '#38bdf8');
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
      intensities[i] = 1.0;

      this.zoneIds.push(z.id);
      this.zoneIndexById.set(z.id, i);
    }

    geo.setAttribute('aZoneColor', new THREE.InstancedBufferAttribute(colors, 3));
    const intensityAttr = new THREE.InstancedBufferAttribute(intensities, 1);
    intensityAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aZoneIntensity', intensityAttr);
    instanced.instanceMatrix.needsUpdate = true;

    this.zoneInstancedMesh = instanced;
    this.zoneIntensityAttr = intensityAttr;
    this.zonesGroup.add(instanced);
    this.zoneMaterials.set('instanced', mat);
  }

  private pickZoneAtPointer(): string | undefined {
    if (!this.zoneInstancedMesh) return undefined;
    const hit = this.raycaster.intersectObject(this.zoneInstancedMesh, false)[0];
    if (hit?.instanceId === undefined) return undefined;
    return this.zoneIds[hit.instanceId];
  }

  private setZoneIntensity(zoneId: string, value: number): void {
    const index = this.zoneIndexById.get(zoneId);
    if (index === undefined || !this.zoneIntensityAttr) return;
    if (this.zoneIntensityAttr.getX(index) !== value) {
      this.zoneIntensityAttr.setX(index, value);
      this.zoneIntensityAttr.needsUpdate = true;
    }
  }

  /**
   * 设置高亮某卡格
   */
  private selectableZones = new Set<string>();
  private debugZones = true;
  public setDebugZones(enabled: boolean): void {
    this.debugZones = enabled;
    for (const id of this.zoneIds) this.resetZoneHighlight(id);
  }
  public setSelectableZones(zones: string[], response?: string | null): void {
    const previous = this.selectableZones;
    this.selectableZones = new Set(zones);
    this.cardModels.selectingZones = zones.length > 0;
    this.cardModels.hand.setSelectableZones(zones, response);
    for (const id of new Set([...previous, ...zones])) this.resetZoneHighlight(id);
  }
  public setZoneHighlight(zoneId: string, intensity = 2.4): void {
    const value = !this.debugZones
      ? 0
      : this.selectableZones.has(zoneId)
        ? Math.max(3.6, intensity)
        : this.debugZones
          ? intensity
          : 0;
    this.setZoneIntensity(zoneId, value);
  }

  public resetZoneHighlight(zoneId: string): void {
    const value = !this.debugZones
      ? 0
      : this.selectableZones.has(zoneId)
        ? 3.6
        : !this.debugZones
          ? 0
          : this.selectedZoneId === zoneId
            ? 2.2
            : 1.0;
    this.setZoneIntensity(zoneId, value);
  }

  /**
   * 点击选中卡格反馈 (绝非粗暴震屏，而是产生高雅的能量波纹)
   */
  public selectZone(zoneId: string): void {
    if (!this.selectableZones.size) this.cardModels.hand.selectZone(zoneId);
    if (this.selectedZoneId && this.selectedZoneId !== zoneId) {
      this.setZoneIntensity(this.selectedZoneId, this.debugZones ? 1.0 : 0);
    }
    this.selectedZoneId = zoneId;
    this.setZoneHighlight(zoneId, 3.2);

    // 短暂脉冲后回落至选中的稳态呼吸
    setTimeout(() => {
      if (this.selectedZoneId === zoneId) {
        this.setZoneHighlight(zoneId, 2.2);
      }
    }, 280);
  }

  /**
   * 触发受击或破坏震屏 (1:1 挂接至真实战斗受击事件)
   */
  public shakeCamera(heavy = false): void {
    this.wake();
    this.cameraManager.shake(heavy);
  }

  /**
   * 触发攻击突进冲击镜头 (对齐 MDPro3.DuelMessage.cs: 冲刺 Z=-32 + 命中重击震屏 + 弹回)
   */
  public playAttackSurge(onHit?: () => void): void {
    this.wake();
    this.cameraManager.playAttackSurge(onHit);
  }

  /**
   * 触发卡片/墓地/卡组近景聚焦镜头 (对齐 MDPro3.DuelMessage.cs: 我方推进 Z=-40, 对方推进 Z=-31)
   */
  public playConfirmFocus(side: 'near' | 'far'): void {
    this.wake();
    this.cameraManager.playConfirmFocus(side);
  }

  /**
   * 触发决斗开场运镜 (对齐 YgomGame.Duel.DuelStartCamera.cs)
   */
  public playDuelStartIntro(onFinish?: () => void): void {
    this.wake();
    this.cameraManager.playDuelStartIntro(onFinish);
  }

  /**
   * 重置镜头回默认 70 度 3D 视角
   */
  public resetCamera(): void {
    this.wake();
    this.cameraManager.resetToDefault(false);
  }

  public toggleViewMode(): string {
    this.wake();
    return this.cameraManager.toggleViewMode();
  }

  public getCameraManager(): DuelCameraManager {
    return this.cameraManager;
  }

  private commitViewport(width: number, height: number, output?: number) {
    this.displayDirty = true;
    if (output !== undefined && output !== this.renderer.getPixelRatio()) {
      // Rotation can change both CSS size and output DPR. Avoid allocating a
      // transient full-size framebuffer with the old viewport and the new DPR.
      this.renderer.setDrawingBufferSize(width, height, output);
      this.renderer.domElement.style.width = width + 'px';
      this.renderer.domElement.style.height = height + 'px';
    } else this.renderer.setSize(width, height);
    this.cameraManager.updateAspect(width, height);
    this.cardModels.hand.setViewport(height);
    this.cardModels.setHandViewport(width, height);
    this.lastViewportWidth = width;
    this.lastViewportHeight = height;
    this.updateBufferDimensions();
  }

  private setupEvents(): void {
    const el = this.container;
    const hand = this.cardModels.hand;
    const previousTouchAction = el.style.touchAction;
    el.style.touchAction = 'pan-y';
    let pointer: number | undefined;
    const releasePointer = () => {
      const id = pointer;
      pointer = undefined;
      if (id !== undefined && el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
    };
    const cancelPointer = (event?: PointerEvent) => {
      if (event && event.pointerId !== pointer) return;
      releasePointer();
      hand.cancel();
    };
    this.cancelHandPointer = cancelPointer;
    const onPointerMove = (e: PointerEvent) => {
      if (!e.isPrimary || (pointer !== undefined && e.pointerId !== pointer)) return;
      if (e.type === 'pointerup' && pointer === e.pointerId) {
        hand.end(e.clientX);
        releasePointer();
      }
      if (e.type === 'pointerdown' && e.button === 0 && this.cinematics.skipSummon()) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.mouse.x = x;
      this.mouse.y = y;
      if (e.type === 'pointermove' && pointer === e.pointerId && hand.layout.pressing) {
        const dragging = this.cardModels.hand.layout.isDragging;
        this.cardModels.hand.move(e.clientX);
        if (this.cardModels.hand.layout.isDragging) {
          if (!dragging) {
            this.cardModels.setFaceFocus(null);
            this.onCardDismiss?.();
          }
          this.confirmations.select(null);
          return;
        }
      }

      // 严格 1:1 对齐 MDPro3.UserInput.UpdateHoverObject: 仅进行屏幕射线检测拾取，摄像机绝对刚性静止
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const card = this.cardModels.pick(this.raycaster);
      if (e.type === 'pointerdown' && e.button === 0) {
        hand.layout.setViewer(this.nativePresentation ? this.cinematics.tossViewer : 0);
        if (hand.begin(card, e.clientX)) {
          pointer = e.pointerId;
          el.setPointerCapture?.(pointer);
        }
      }
      if (card) this.cardModels.hand.reveal(card.controller);
      this.confirmations.select(card);
      this.cardModels.hoverFace(card);
      this.cardModels.hand.hover(card?.location === 2 ? card.id : null);
      this.phaseButton.pointer(this.phaseButton.hit(this.raycaster), Boolean(e.buttons & 1));
      const hitZone = this.pickZoneAtPointer() ?? this.graveZoneAtPointer();
      this.interactions.hover(hitZone ?? null, this.zoneAddress(hitZone));
      this.updateGravePointer(hitZone, Boolean(e.buttons & 1));

      if (hitZone) {
        if (this.hoveredZoneId !== hitZone) {
          if (this.hoveredZoneId) this.resetZoneHighlight(this.hoveredZoneId);
          this.hoveredZoneId = hitZone;
          this.setZoneHighlight(hitZone, 2.6);
          this.onZoneHover?.(hitZone);
        }
        el.style.cursor = 'pointer';
      } else {
        if (this.hoveredZoneId) {
          this.resetZoneHighlight(this.hoveredZoneId);
          this.hoveredZoneId = null;
          this.onZoneHover?.(null);
        }

        // 探测地表悬停提示
        const fieldTargets: THREE.Object3D[] = this.fieldPickTargets;
        if (fieldTargets.length > 0) {
          const fieldHits = this.raycaster.intersectObjects(fieldTargets, false);
          el.style.cursor = fieldHits.length > 0 ? 'pointer' : 'default';
        } else {
          el.style.cursor = 'default';
        }
      }
    };

    const onClick = (event: MouseEvent) => {
      if (this.cardModels.hand.layout.consumeClick()) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.mouse.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(this.mouse, this.camera);
      if (this.peripherals.tap(this.raycaster)) return;
      const previewZone = this.pickZoneAtPointer();
      if (this.interactions.previewClick(previewZone ?? '')) return;
      if (this.phaseButton.hit(this.raycaster)) {
        this.cardModels.setFaceFocus(null);
        this.cardModels.hand.click(null);
        this.onCardDismiss?.();
        this.onPhaseClick?.();
        return;
      }
      const card = this.cardModels.pick(this.raycaster);
      if (card && this.onCardClick?.(card, { x: event.clientX - rect.left, y: event.clientY - rect.top })) {
        this.cardModels.setFaceFocus(card);
        if (this.cardModels.hand.click(card.id))
          void fieldSoundPlayer.playSound('SE_CARD_MOVE_0' + (1 + Math.floor(Math.random() * 4)));
        return;
      }
      this.cardModels.setFaceFocus(null);
      this.cardModels.hand.click(null);
      this.onCardDismiss?.();
      this.hoveredZoneId = this.pickZoneAtPointer() ?? this.graveZoneAtPointer();
      this.updateGravePointer(this.hoveredZoneId, false);
      // 1. 优先判定卡格点击
      if (this.hoveredZoneId) {
        this.selectZone(this.hoveredZoneId);
        const grave = this.hoveredZoneId.match(/^(near|far)_(graveyard|banished)$/);
        if (grave) this.cards.openList(grave[1] as GraveSide, grave[2] === 'graveyard' ? 'Grave' : 'Exclude');
        this.onZoneClick?.(this.hoveredZoneId);
        return;
      }

      // 2. 射线穿透判定地表与挂件点击 (1:1 对齐 Master Duel / MDPro3 TapField0 / TapField1)
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const targets: THREE.Object3D[] = this.fieldPickTargets;

      if (targets.length > 0) {
        const intersects = this.raycaster.intersectObjects(targets, false);
        if (intersects.length > 0) {
          const hit = intersects[0];
          let isNear = hit.object.userData.fieldSide === 'player';
          let curr: THREE.Object3D | null = hit.object;
          while (curr) {
            if (curr === this.nearFieldGroup) {
              isNear = true;
              break;
            }
            if (curr === this.farFieldGroup) {
              isNear = false;
              break;
            }
            curr = curr.parent;
          }
          if (!curr && !hit.object.userData.fieldSide) {
            // 空间兜底：我方近端 Near 位于 Z 负半轴
            isNear = hit.point.z < 0;
          }

          // 触发地表点击 (1.0s 防抖、水波光圈扩散、物理阻尼回弹、原版音效)
          this.tapField(isNear ? 0 : 1, hit.point);
        }
      }
    };

    const onResize = () => {
      if (!this.container) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      if (!w || !h) return;
      this.applyPixelRatioBounds(this.loopStarted);
      const sizeChanged = w !== this.lastViewportWidth || h !== this.lastViewportHeight;
      if (this.loopStarted) {
        if (sizeChanged) {
          this.pendingResize = { width: w, height: h };
          this.lastRenderedAt = -1;
        } else {
          // A second resize event can restore the old bounds before the next draw.
          this.pendingResize = null;
          if (this.pendingPixelRatio !== null) this.lastRenderedAt = -1;
        }
        return;
      }
      if (!sizeChanged || this.contextLost) return;
      this.commitViewport(w, h);
      this.invalidateFieldCaptures();
    };
    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => onResize()) : undefined;
    resizeObserver?.observe(el);
    const onBlur = () => cancelPointer();
    const onLeave = () => {
      this.cardModels.hoverFace(null);
      this.cardModels.hand.hover(null);
      this.interactions.hover(null);
      this.phaseButton.pointer(false, false);
      this.updateGravePointer(null, false);
      if (this.hoveredZoneId) this.resetZoneHighlight(this.hoveredZoneId);
      this.hoveredZoneId = null;
      this.onZoneHover?.(null);
      el.style.cursor = 'default';
    };

    const onVisibilityChange = () => {
      const hidden = typeof document !== 'undefined' && Boolean(document.hidden);
      if (hidden === this.pageHidden) return;
      this.pageHidden = hidden;
      if (hidden) cancelPointer();
      if (!hidden && this.hostVisible) this.resetFrameClockAfterHidden();
    };
    const onHostMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (window.parent !== window && event.source !== window.parent) return;
      const data = event.data as { type?: unknown; visible?: unknown } | null;
      if (data?.type === 'mdpro3-duel:host-visibility' && typeof data.visible === 'boolean') {
        this.setHostVisible(data.visible);
      }
    };

    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerdown', onPointerMove);
    el.addEventListener('pointerup', onPointerMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    el.addEventListener('pointercancel', cancelPointer);
    el.addEventListener('lostpointercapture', cancelPointer);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('message', onHostMessage);
    this.eventCleanup = () => {
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerdown', onPointerMove);
      el.removeEventListener('pointerup', onPointerMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      el.removeEventListener('pointercancel', cancelPointer);
      el.removeEventListener('lostpointercapture', cancelPointer);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('message', onHostMessage);
      resizeObserver?.disconnect();
      cancelPointer();
      this.cancelHandPointer = undefined;
      el.style.touchAction = previousTouchAction;
    };
  }

  public setHostVisible(visible: boolean): void {
    const next = Boolean(visible);
    if (next === this.hostVisible) return;
    this.hostVisible = next;
    if (!next) this.cancelHandPointer?.();
    fieldBgmPlayer.setHostVisible(next);
    fieldSoundPlayer.setHostVisible(next);
    if (next && !this.pageHidden) this.resetFrameClockAfterHidden();
  }

  private resetFrameClockAfterHidden(): void {
    this.lastTime = performance.now();
    this.lastRenderedAt = -1;
    this.nextFrameAt = 0;
    this.drsEmaMs = 1000 / this.drsTargetFps;
    this.drsLastAdjustAt = this.lastTime;
  }

  private cancelHandPointer?: () => void;

  /** Session/viewer/resync boundary: UI owner calls before presenting the new frame. */
  public resetHandInteraction(): void {
    this.cancelHandPointer?.();
    this.cardModels.hand.layout.setViewer(this.nativePresentation ? this.cinematics.tossViewer : 0);
    this.cardModels.setFaceFocus(null);
    this.cardModels.hand.reset();
  }

  /**
   * 更新原版材质明确声明的 UV 滚动效果。
   * 场地节点的 TRS 不在这里被猜测性修改；TapAll 和战损动画各自驱动自己的资源。
   */
  private updateDynamicMaterials(delta: number): void {
    for (const mat of this.scrollableMaterials) {
      const map = (mat as any).map as THREE.Texture | undefined;
      const speed = (mat as any).userData?.uvScrollSpeed as THREE.Vector2 | undefined;
      if (map && speed) {
        map.offset.x = (map.offset.x + speed.x * delta) % 1.0;
        map.offset.y = (map.offset.y + speed.y * delta) % 1.0;
      }
    }
  }

  private refreshSceneBindings() {
    if (!this.bindingsDirty || !this.sceneReflection) return;
    const inputs = this.graveInputs();
    const replacements = new Map<THREE.Texture, THREE.Texture>();
    for (const target of this.retiredTargets) {
      if (target.depthTexture) replacements.set(target.depthTexture, this.sourceDepthTarget!.depthTexture!);
      else replacements.set(target.texture, this.sourceOpaqueTarget!.texture);
    }
    this.graveShadows.collectReplacements(replacements);
    rebindSceneSamplers(replacements);
    for (const side of ['near', 'far'] as const) this.graveSlots.current(side)?.refreshSceneInputs?.(inputs);
    this.peripherals?.refreshSceneInputs(inputs);
    this.cardModels?.updateScene(inputs);
    this.bindingsDirty = false;
    for (const target of this.retiredTargets) target.dispose();
    this.retiredTargets.length = 0;
    this.graveShadows.releaseRetired();
  }

  private prepareSourceShaders(delta: number, forceDepth = false): void {
    if (this.contextLost) return;
    this.cachedInputs = undefined;
    const forceCapture = forceDepth;
    const hasDepthConsumer = Boolean(
      this.cardModels?.requiresSceneDepth ||
      this.duelEffects?.requiresSceneDepth ||
      this.cinematics?.cardEffects.requiresSceneDepth ||
      this.cinematics?.blueEyesFinal.requiresSceneDepth ||
      this.cinematics?.specialFinal.requiresSceneDepth ||
      this.cinematics?.requiresFieldDepth ||
      this.chainSpots?.requiresSceneDepth ||
      this.phaseButton?.requiresSceneDepth ||
      this.peripherals?.requiresSceneDepth ||
      this.interactions?.requiresSceneDepth ||
      this.confirmations?.requiresSceneDepth,
    );
    this.sourceClock += delta;
    const hasGraveIdle = Boolean(this.graveSlots.current('near')?.idle || this.graveSlots.current('far')?.idle);
    const effectColor = !!this.cinematics?.cardEffects.requiresSceneColor;
    if (!this.sourceTimeMaterials.size && !effectColor && !hasGraveIdle && !forceCapture && !hasDepthConsumer && !this.bindingsDirty) {
      this.hasOpaqueCapture = false;
      return;
    }
    this.setSourceViewport();
    this.camera.updateMatrixWorld(true);
    this.sourceViewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    if (this.graveShadows.isEnabled()) {
      const casters = this._shadowCastersScratch;
      casters.length = 0;
      for (let i = 0; i < this.nearShadowCasters.length; i++) casters.push(this.nearShadowCasters[i]);
      for (let i = 0; i < this.farShadowCasters.length; i++) casters.push(this.farShadowCasters[i]);
      this.cardModels.appendShadowCasters(casters);
      const peripheralCasters = this.peripherals?.shadowCasters;
      if (peripheralCasters) for (let i = 0; i < peripheralCasters.length; i++) casters.push(peripheralCasters[i]);
      this.graveShadows.render(
        this.renderer,
        this.camera,
        casters,
        this.graveMainLight.visible,
        this.gpuProfile,
      );
    } else {
      this.graveShadows.ensureInitialized?.(this.renderer);
      this.graveShadows.inputs.params.x = 0;
    }
    const near = this.camera.near,
      far = this.camera.far;
    let needsDepth = forceCapture || hasDepthConsumer || hasGraveIdle;
    let needsOpaque = effectColor;
    let needsNativeScene = false;
    // Opaque scene color must use this frame's source time and camera too.
    for (const material of this.sourceTimeMaterials) {
      needsDepth ||= !!material.userData.requiresSceneDepth;
      needsOpaque ||= this.activeColorReader(material);
      needsNativeScene ||= !!material.userData.nativeSceneBindings?.length;
      material.uniforms.sourceTime.value = this.fieldClock;
      material.uniforms.sourceScreen.value.copy(this.sourceViewport);
      material.uniforms.sourceViewProjection.value.copy(this.sourceViewProjection);
      material.uniforms.sourceZBuffer.value.set(1 - far / near, far / near, (1 - far / near) / far, 1 / near);
      material.uniforms.sourceCameraPosition?.value.copy(this.camera.position);
      // DuelBoardRoot reflects Unity X once. Execute original native world
      // calculations in the authored basis, then project back to this camera.
      material.uniforms.sourceWorldBasis?.value.makeScale(-1, 1, 1);
      // Native field programs use D3D top-down SV_POSITION; the Web projection
      // and captured render targets have bottom-up Y. Advertise that projection
      // flip so their screen/depth UV path does not mirror the other half-field.
      material.uniforms.sourceProjection?.value.set(-1, near, far, 1 / far);
    }
    const { x: width, y: height } = this.sourceViewport;
    const potato = this.renderQuality === 'potato';
    const depthWidth = potato ? 1 : Math.max(1, Math.ceil(width * this.depthScale));
    const depthHeight = potato ? 1 : Math.max(1, Math.ceil(height * this.depthScale));
    const viewportChanged = width !== this.captureWidth || height !== this.captureHeight;
    this.captureWidth = width;
    this.captureHeight = height;
    const cameraChanged = viewportChanged || !this.lastDepthVP.equals(this.sourceViewProjection);
    if (!needsOpaque || cameraChanged) this.hasOpaqueCapture = false;
    if (!this.sourceDepthTarget || this.sourceDepthTarget.width !== depthWidth || this.sourceDepthTarget.height !== depthHeight) {
      if (this.sourceDepthTarget) this.retiredTargets.push(this.sourceDepthTarget);
      const nextDepth = new THREE.DepthTexture(depthWidth, depthHeight, THREE.UnsignedIntType);
      nextDepth.minFilter = nextDepth.magFilter = THREE.NearestFilter;
      nextDepth.wrapS = nextDepth.wrapT = THREE.ClampToEdgeWrapping;
      nextDepth.compareFunction = null;
      nextDepth.generateMipmaps = false;
      this.sourceDepthTarget = new THREE.WebGLRenderTarget(depthWidth, depthHeight);
      this.sourceDepthTarget.depthTexture = nextDepth;
      this.hasDepthCapture = false;
      this.bindingsDirty = true;
      this.cachedInputs = undefined;
    }
    if (potato && !this.hasDepthCapture) {
      clearFarDepth(this.renderer, this.sourceDepthTarget);
      this.hasDepthCapture = true;
    }
    if (needsOpaque) this.opaqueTargetForViewport();
    const canReuseOffscreen =
      !forceCapture && !cameraChanged && this.hasDepthCapture &&
      (!needsOpaque || this.hasOpaqueCapture) &&
      this.offscreenPassInterval > 1 && this.offscreenFrameCounter++ % this.offscreenPassInterval !== 0;
    const captureDepth = !potato && (needsDepth || needsOpaque || !this.hasDepthCapture);
    const capture = (captureDepth || needsOpaque) && !canReuseOffscreen;
    // Update non-capture native scene inputs (lighting/shadows) before capture
    // for displaced/cutout opaque passes, without binding sourceDepth/sourceOpaque
    // while those render targets are being rendered (avoids WebGL2 feedback loops).
    if (capture && needsNativeScene) {
      const preScene = this.graveInputs();
      for (const material of this.sourceTimeMaterials) {
        if (!material.userData.requiresSceneDepth && !material.userData.requiresSceneColor && material.userData.nativeSceneBindings?.length) {
          updateNativeFieldSceneInputs(material, preScene);
        }
      }
    }
    if (capture && this.sourceDepthTarget) {
      const hidden = this.hiddenDepthObjects;
      const hide = (object: THREE.Object3D | null | undefined) => {
        if (object?.visible) {
          hidden.push(object);
          object.visible = false;
        }
      };
      const previous = this.scene.overrideMaterial;
      const previousTarget = this.renderer.getRenderTarget();
      try {
        for (const object of this.depthTransparentObjects) hide(object);
        for (const object of this.cardModels.collectTransparentObjects(this.transparentCards)) hide(object);
        for (const object of this.duelEffects?.renderObjects ?? []) hide(object);
        for (const object of this.cinematics?.cardEffects.renderObjects ?? []) hide(object);
        for (const object of this.chainSpots?.renderObjects ?? []) hide(object);
        for (const object of this.interactions?.renderObjects ?? []) hide(object);
        for (const object of this.confirmations?.renderObjects ?? []) hide(object);
        for (const object of this.phaseButton?.particleObjects ?? []) hide(object);
        for (const object of this.peripherals?.depthTransparentObjects ?? []) hide(object);
        for (const object of this.fieldPickTargets) hide(object);
        for (const object of this.graveSlots.pickTargets) hide(object);
        for (const side of ['near', 'far'] as const)
          for (const object of this.graveSlots.current(side)?.idle?.renderObjects ?? []) hide(object);
        for (const side of ['near', 'far'] as const)
          for (const object of this.graveSlots.current(side)?.effects?.renderObjects ?? []) hide(object);
        for (const side of ['near', 'far'] as const)
          for (const object of this.graveSlots.current(side)?.activations?.renderObjects ?? []) hide(object);
        for (const group of [this.nearFieldGroup, this.farFieldGroup])
          for (const particles of group?.userData.sourceParticles ?? []) hide(particles.renderObject);
        hide(this.zonesGroup);
        if (needsOpaque) {
          const opaque = this.sourceOpaqueTarget!;
          this.hasOpaqueCapture = false;
          // A color-reading submesh can share a render group with opaque writers.
          // Exclude that material alone to avoid sampling the active framebuffer.
          const readers: THREE.Material[] = [];
          const autoClear = this.renderer.autoClear;
          try {
            for (const material of this.sourceTimeMaterials) if (material.visible && material.userData.requiresSceneColor) {
              readers.push(material);
              material.visible = false;
            }
            this.renderer.autoClear = true;
            this.renderer.setRenderTarget(opaque);
            this.gpuProfile.measure('opaque', () => this.renderer.render(this.scene, this.camera));
            this.hasOpaqueCapture = true;
          } finally {
            this.renderer.autoClear = autoClear;
            for (const material of readers) material.visible = true;
          }
        }
        if (captureDepth) {
          // Opaque decals and lights may contribute color without writing depth.
          for (const assets of this.dynamicAssets.values())
            for (const mesh of assets.nonWriters) hide(mesh);
          hide(this.celestialSphere);
          this.renderer.setRenderTarget(this.sourceDepthTarget);
          this.gpuProfile.measure('depth', () => renderSourceFieldDepth(this.renderer, this.scene, this.camera, this.sourceDepthMaterial));
        }
        this.lastDepthVP.copy(this.sourceViewProjection);
        this.hasDepthCapture = true;
        this.offscreenFrameCounter = 1;
        this.cachedInputs = undefined;
      } finally {
        this.scene.overrideMaterial = previous;
        for (const object of hidden) object.visible = true;
        hidden.length = 0;
        this.transparentCards.length = 0;
        this.renderer.setRenderTarget(previousTarget);
      }
    }
    const nativeScene = needsNativeScene
      ? this.graveInputs()
      : undefined;
    if (nativeScene && this.sourceOpaqueTarget)
      nativeScene.textures._CameraOpaqueTexture = this.sourceOpaqueTarget.texture;
    const depthW = this.sourceDepthTarget?.width ?? this.sourceViewport.x;
    const depthH = this.sourceDepthTarget?.height ?? this.sourceViewport.y;
    for (const material of this.sourceTimeMaterials) {
      material.uniforms.sourceDepth.value = this.sourceDepthTarget?.depthTexture ?? null;
      material.uniforms.sourceDepthTexelSize?.value.set(
        1 / depthW,
        1 / depthH,
        depthW,
        depthH,
      );
      if (material.uniforms.sourceTexture0 && material.userData.requiresSceneDepth)
        material.uniforms.sourceTexture0.value = this.sourceDepthTarget?.depthTexture ?? null;
      if (nativeScene && material.userData.nativeSceneBindings?.length)
        updateNativeFieldSceneInputs(material, nativeScene);
    }
    this.refreshSceneBindings();
  }

  private contextGeneration = 0;
  private contextLost = false;
  private recovering = false;
  private hostVisible = true;
  private pageHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  private wasRenderSuspended = false;
  private recoveryError?: string;
  private resumeContext?: () => void;
  private contextBarrier?: Promise<void>;
  private restoreCinematics = false;

  private async withContext<T>(run: (generation: number) => Promise<T>): Promise<T> {
    for (;;) {
      while (this.contextBarrier) await this.contextBarrier;
      if (this.recoveryError) throw Error(this.recoveryError);
      if (this.disposed || this.contextLost || this.initialization === 'failed') throw Error('场景上下文不可用');
      const generation = this.contextGeneration;
      try {
        const result = await run(generation);
        if (generation === this.contextGeneration) return result;
      } catch (error) {
        if (generation === this.contextGeneration) throw error;
      }
    }
  }

  private onContextLost = (event: Event) => this.pauseContext(event);
  private pauseContext(event: Event) {
    event.preventDefault();
    if (this.disposed || this.recoveryError) return;
    this.contextGeneration++;
    disposeKtx2Support?.(this.renderer);
    this.reflectedCutinPrograms = new WeakSet();
    if (this.contextBarrier && this.contextLost !== false) return;
    this.contextLost = true;
    this.releaseComposite();
    this.recovering = true;
    this.contextBarrier ??= new Promise<void>(resolve => { this.resumeContext = resolve; });
    this.gpuProfile.dispose();
    this.shaderWarmup.dispose();
    this.cinematicWarmup.dispose();
    for (const warmup of Object.values(this.graveWarmups)) warmup.dispose();
    this.graveWarmups = {};
    for (const warmup of this.appearanceWarmups) warmup.dispose();
    this.appearanceWarmups.clear();
  }

  private unblockContext() {
    this.resumeContext?.();
    this.resumeContext = undefined;
    this.contextBarrier = undefined;
  }

  private onContextRestored = () => { void this.restoreContext(); };
  private async restoreContext() {
    if (this.disposed || !this.contextLost || this.recoveryError) return;
    const generation = this.contextGeneration;
    const current = () => !this.disposed && generation === this.contextGeneration;
    try {
      this.readDefaultSamples();
      this.graveShadows?.resetInitialization();
      this.cinematics?.resetDepthInitialization?.();
      resetUploadedTextures?.();
      await initKtx2Support?.(this.renderer);
      if (!current()) return;
      await restoreResourceTextures(current);
      if (!current()) return;
      this.shaderWarmup = new SourceDuelShaderWarmup();
      this.cinematicWarmup = new SourceDuelShaderWarmup();
      this.gpuProfile = new DuelGpuProfile(this.renderer.getContext());
      this.renderer.info.autoReset = false;
      this.renderer.setTransparentSort(sourceChainSpotTransparentSort);
      this.pendingPixelRatio = null;
      this.pendingResize = null;
      this.contextLost = false;
      if (typeof window !== 'undefined') this.applyPixelRatioBounds(false);
      const rw = this.container.clientWidth || window.innerWidth;
      const rh = this.container.clientHeight || window.innerHeight;
      if (this.cameraManager && this.cardModels) this.commitViewport(rw, rh);
      else this.renderer.setSize(rw, rh);
      if (this.graveShadows) this.invalidateFieldCaptures();
      this.prepareSourceShaders(0, true);
      if (this.initialization === 'ready') {
        await this.prepareSceneShaders(generation);
        if (!current()) return;
        this.unblockContext();
      } else {
        // Initial shader warmup itself waits on this barrier.
        this.unblockContext();
        await this.ready;
        if (!current()) return;
      }
      if (this.restoreCinematics) await this.warmCinematics();
      if (!current()) return;
      this.lastTime = performance.now();
      this.recoveryError = undefined;
      this.recovering = false;
      this.syncPhaseReady();
    } catch (error) {
      if (!current()) return;
      this.recoveryError = 'WebGL 恢复失败：' + String(error);
      this.contextGeneration++;
      this.recovering = true;
      this.contextLost = true;
      this.unblockContext();
      console.error('[DuelScene3D] WebGL 恢复失败，对局已暂停', error);
      this.onRecoveryError?.(error);
    }
  }

  private async prepareSceneShaders(generation: number) {
    // Foreground critical warmup: core field/card/interaction/grave libraries plus
    // the lightweight phase/attack banners and high-frequency Chain overlays,
    // with program-deduplicated view compaction so startup stays fast and
    // phase/battle/grave-activation/chain transitions never stall on shader compile.
    const prepared = await this.shaderWarmup.prepare(
      this.renderer,
      this.camera,
      this.scene,
      [this.peripherals.library, this.phaseButton.library, this.chainSpots.library, this.interactions.library, this.interactions.pileLibrary, this.confirmations.library,
        ...this.cardModels.shaderLibraries],
      () => this.graveInputs(),
      [this.cinematics.phaseBanner.library, this.cinematics.attack.library, this.cinematics.library],
      (library, scene) => this.cinematics.shaderWarmupInputs(library, scene),
      [...this.cinematics.phaseBanner.warmupObjects(), ...this.cardModels.warmupObjects()],
      {
        compactViews: true,
        skipOverlayOffscreen: true,
        prefabFilter: (library, name) => library !== this.cinematics.library || name.startsWith('DuelChain'),
      },
    );
    if (this.disposed || generation !== this.contextGeneration) return;
    if (!prepared) throw this.shaderWarmup.failureCause ?? Error(this.shaderWarmup.inspect().fault || 'Scene shader preparation was interrupted');
    const gravesPrepared = await Promise.all((['near', 'far'] as const).map(side => {
      const model = this.graveSlots.current(side);
      return model ? this.prepareGraveShaders(side, model) : false;
    }));
    if (this.disposed || generation !== this.contextGeneration) return;
    if (gravesPrepared.some(ready => !ready)) throw Error('Grave shader preparation failed');
  }

  private suspended = false;
  public get faulted() { return !!this.recoveryError; }

  public suspend(): void {
    this.suspended = true;
    this.wasRenderSuspended = true;
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
    if (!this.contextLost) this.cinematics.releaseIdleStageTargets(this.renderer.getRenderTarget());
  }

  public resume(): void {
    if (!this.suspended || this.disposed || this.faulted) return;
    this.suspended = false;
    this.startLoop();
  }

  private thinking = false;
  public presentationActive?: () => boolean;
  public wake(_now = performance.now()) {
    this.thinking = false;
  }
  // Keep the hook for callers/diagnostics. All active frames use the same FPS cap.
  private thinkingCap(_now: number) {
    return 0;
  }

  // Advance by the requested period, not by a rounded number of VSync ticks.
  // Allow 1.5ms VSync jitter tolerance so a 60 Hz display never drops 30 FPS -> 20 FPS.
  private frameDue(now: number, force = false) {
    const period = this.maxFps ? 1000 / this.maxFps : 0;
    const reset = force || !period || !this.nextFrameAt || this.lastRenderedAt < 0;
    const jitter = Math.min(1.5, period * 0.1);
    if (!reset && now + jitter < this.nextFrameAt) return false;
    const late = now - this.nextFrameAt;
    this.nextFrameAt = (reset || late > period * 0.75 ? now : this.nextFrameAt) + period;
    this.lastRenderedAt = now;
    return true;
  }

  private startLoop(): void {
    if (this.suspended || this.animationFrameId !== null || this.disposed || this.faulted) return;
    this.loopStarted = true;
    this.nextFrameAt = 0;
    this.lastTime = performance.now();
    this.wake(this.lastTime);

    const loop = (currentTime: number) => {
      if (this.disposed || this.suspended || this.faulted) return;
      try {
        renderFrame(currentTime);
      } catch (error) {
        this.animationFrameId = null;
        this.recoveryError = '渲染中断：' + String(error);
        this.contextGeneration++;
        this.unblockContext();
        console.error('[DuelScene3D] 渲染中断', error);
        this.onRecoveryError?.(error);
      }
    };
    const renderFrame = (currentTime: number) => {
      if (this.recovering || this.pageHidden || !this.hostVisible) {
        this.wasRenderSuspended = true;
        if (!this.disposed) this.animationFrameId = requestAnimationFrame(loop);
        return;
      }
      if (this.wasRenderSuspended) {
        this.wasRenderSuspended = false;
        this.lastTime = currentTime;
        this.lastRenderedAt = -1;
        this.drsEmaMs = 1000 / this.drsTargetFps;
        this.drsLastAdjustAt = currentTime;
      }
      const hasPendingSurface = this.pendingResize !== null || this.pendingPixelRatio !== null;
      if (!this.frameDue(currentTime, hasPendingSurface)) {
        if (!this.disposed) this.animationFrameId = requestAnimationFrame(loop);
        return;
      }
      if (!this.contextLost && (this.pendingPixelRatio !== null || this.pendingResize !== null)) {
        const nextDpr = this.pendingPixelRatio;
        const nextSize = this.pendingResize;
        this.pendingPixelRatio = null;
        this.pendingResize = null;
        this.commitRatio(nextDpr ?? this.fieldDpr, nextSize);
        this.invalidateFieldCaptures();
      }
      const frameMs = this.frameProfile.begin(currentTime);
      this.gpuProfile.begin(this.frameProfile.capture.active);
      this.programProfile.begin(this.frameProfile.capture.active, this.renderer);
      this.renderer.info.reset();
      // The first RAF timestamp can precede performance.now() at registration.
      const unscaledDelta = Math.max(0, currentTime - this.lastTime) / 1000;
      const speed = this.nativePresentation ? this.duelSpeed : this.playbackSpeed;
      const frame = sourceDuelFrame(unscaledDelta, this.presentationPaused ? 1 : this.timeScale, speed);
      const delta = this.presentationPaused ? 0 : frame.delta;
      // Keep field/background animation smooth at full rendered cadence (>= 30 FPS) across all tiers.
      const fieldDelta = frame.backgroundDelta;
      this.fieldClock = this.sourceClock + delta;
      this.lastTime = currentTime;
      fieldSoundPlayer?.advanceDuelClock?.(delta);
      this.updateBulletTime(delta);

      // 更新摄像机插值、视差与震屏
      this.cameraManager.update(delta);
      this.cachedInputs = undefined;

      // 天球穹顶跟随摄像机水平移动，并进行微速恒星自转（保证视线始终在天幕内，杜绝死黑穿帮）
      if (this.celestialSphere) {
        this.celestialSphere.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.celestialSphere.rotation.y += fieldDelta * 0.003;
      }

      // 更新所有格子 Shader Uniforms (脉冲呼吸)
      const sec = currentTime * 0.001;
      this.zoneMaterials.forEach(mat => {
        mat.uniforms.uTime.value = sec;
      });

      // 更新材质自身声明的动态效果
      if (fieldDelta) this.updateDynamicMaterials(fieldDelta);
      if (fieldDelta && this.nearFieldGroup) this.fieldModelLoader.updateOriginal(this.nearFieldGroup, fieldDelta, this.camera);
      if (fieldDelta && this.farFieldGroup) this.fieldModelLoader.updateOriginal(this.farFieldGroup, fieldDelta, this.camera);
      this.peripherals.update(delta, unscaledDelta, this.camera, fieldDelta);
      this.frameProfile.phase('fields');
      let graveDelta = fieldDelta;
      const simulate = (step: number) => {
        if (this.nativePresentation && !this.presentationPaused) this.onPresentationStep?.(step);
        this.frameProfile.phase('playback');
        this.cardModels.update(this.nativePresentation || !this.messages.isPaused ? step : 0);
        this.frameProfile.phase('cards');
        // PhaseButton_c001 has no Animator: its DOTweens and hint particles
        // remain scaled. Only special phase/timer Animator components cancel speed.
        this.phaseButton.update(step, this.camera);
        this.duelEffects.update(step, this.camera);
        this.chainSpots.update(step, this.camera);
        this.cinematics.update(step);
        const backgroundStep = this.presentationPaused ? fieldDelta : step / speed;
        this.interactions.update(backgroundStep, this.camera);
        this.confirmations.update(step, this.camera);
        this.frameProfile.phase('effects');
        if (graveDelta && (this.graveSlots.current('near') || this.graveSlots.current('far'))) {
          const inputs = this.graveInputs();
          this.graveSlots.current('near')?.update(inputs, step, this.camera, backgroundStep);
          this.graveSlots.current('far')?.update(inputs, step, this.camera, backgroundStep);
        }
        graveDelta = 0;
        this.frameProfile.phase('graves');
      };
      // Do not consume a replay while its actual card geometry is loading.
      if (!this.presentationPaused && this.cardModels.isReady) this.messages.advance(delta, simulate);
      else simulate(delta);
      // Offscreen shadow/opaque/depth passes run strictly once per rendered frame,
      // decoupled from message timeline substeps.
      this.prepareSourceShaders(delta);
      this.cardModels.updateScene(this.graveInputs());
      this.frameProfile.phase('sceneInputs');

      this.programProfile.measure(this.renderer, this.scene,
        () => this.gpuProfile.measure('main', () => this.renderBoard()));
      this.frameProfile.phase('render');
      this.gpuProfile.measure('cinematics', () => this.cinematics.render(this.renderer));
      this.publishStatusHud();
      this.syncPhaseReady();
      if (this.displayDirty || this.displayedHandScale !== this.cardModels.facePolicy.hand) {
        this.displayedHandScale = this.cardModels.facePolicy.hand;
        this.displayDirty = false;
        this.onDisplayChange?.(this.displaySettings());
      }
      this.completedRender = { ...this.renderer.info.render };
      this.frameProfile.phase('cinematicsRender');
      this.frameProfile.end(frameMs, this.renderer.info.programs?.length ?? 0);
      this.updateDynamicResolution(frameMs, currentTime);
      if (this.suspended) return;
      if (!this.disposed) this.animationFrameId = requestAnimationFrame(loop);
    };

    this.animationFrameId = requestAnimationFrame(loop);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.controller?.abort();
    fieldSoundPlayer?.stopDuelSounds?.();
    fieldSoundPlayer?.setPresentationPaused?.(false);
    fieldSoundPlayer?.setPlaybackSpeed?.(1);
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    try {
      this.releaseComposite();
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
      this.unblockContext();
      this.frameProfile.capture.stop('scene-disposed');
      this.gpuProfile.dispose();
      this.cameraManager.dispose();
      this.timeScale = 1;
      this.bulletTime = null;
      this.eventCleanup?.();
      this.nearThemeRequest++;
      this.farThemeRequest++;
      this.messages.dispose();
      this.unbindCards?.();
      this.shaderWarmup.dispose();
      this.cinematicWarmup.dispose();
      for (const warmup of Object.values(this.graveWarmups)) warmup.dispose();
      this.graveWarmups = {};
      for (const warmup of this.appearanceWarmups) warmup.dispose();
      this.appearanceWarmups.clear();
      this.cutinWarmTarget.dispose();
      this.cardModels.dispose();
      this.duelEffects.dispose();
      this.chainSpots.dispose();
      this.cinematics.dispose();
      this.confirmations.dispose();
      this.interactions.dispose();
      this.phaseButton.dispose();
      this.peripherals.dispose();
      this.cards.dispose();
      this.graveSlots.dispose();
      this.graveShadow.dispose();
      this.graveShadows.dispose();
      if (this.nearFieldGroup) {
        this.unregisterDynamicAssets(this.nearFieldGroup);
        this.fieldModelLoader.cancelFieldAnimation(this.nearFieldGroup);
      }
      if (this.farFieldGroup) {
        this.unregisterDynamicAssets(this.farFieldGroup);
        this.fieldModelLoader.cancelFieldAnimation(this.farFieldGroup);
      }
      if (this.fieldModelLoader && this.fieldModelLoader !== FieldModelLoader.getInstance()) {
        this.fieldModelLoader.dispose();
      }
      this.dynamicAssets.clear();
      this.scrollableMaterials.clear();
      this._shadowCastersScratch.length = 0;
      this.sourceTimeMaterials.clear();
      this.depthTransparentObjects.clear();
      for (const target of this.retiredTargets) target.dispose();
      this.sourceDepthTarget?.dispose();
      this.sourceOpaqueTarget?.dispose();
      this.sceneReflection.dispose();
      this.sourceDepthMaterial.dispose();
      this.zoneInstancedMesh?.dispose();
      this.zoneInstancedMesh?.geometry.dispose();
      this.zoneInstancedMesh = undefined;
      this.zoneIntensityAttr = undefined;
      for (const mesh of this.zoneMeshes.values()) mesh.geometry.dispose();
      for (const material of this.zoneMaterials.values()) material.dispose();
      disposeKtx2Support(this.renderer);
      this.renderer.dispose();
      for (const mesh of this.fieldPickTargets) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      this.celestialSphere?.traverse(object => {
        if (!(object as THREE.Mesh).isMesh) return;
        const mesh = object as THREE.Mesh;
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          (material as THREE.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      this.scene.clear();
      this.boardGroup.clear();
      this.nearFieldGroup = null;
      this.farFieldGroup = null;
    } finally {
      DuelFieldAPI.getInstance().unregisterScene(this);
      if ((window as any).__DUEL_SCENE__ === this) delete (window as any).__DUEL_SCENE__;
      this.container.innerHTML = '';
    }
  }
}
