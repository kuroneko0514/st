import * as THREE from 'three';
import { applySourceRenderQueue } from './SourceRenderQueue';
import { sourceParticleTexcoordLayout } from './SourceParticleVertexStreams';
import { sourceClampIsNoop, sourceNoiseOffsets, sourceParticleCurl, sourceNoiseAppearance, supportsSourceNoise } from './SourceParticleNoise';
import { graveSoulWorldMatrix } from './SourceGraveParticle';
import { graveDustCone, graveDustViewMatrix, sourceConstantDrag, supportsGraveDust } from './SourceGraveDust';
import { graveSmokeBurstPoint, graveSmokeViewMatrix, supportsGraveSmoke } from './SourceGraveSmoke';
import { graveActionShapePoint, supportsGraveShape } from './SourceGraveShape';
import { graveStretchCone, graveStretchWorldMatrix, supportsGraveStretch } from './SourceGraveStretch';
import {
  fieldLocalAxes,
  particleHierarchyVisible,
  particleBasisValid,
  supportsFieldHorizontal,
  fieldHorizontalWorldMatrix,
  supportsFieldLocalAlignment,
  supportsFieldStretch,
  supportsCardHighlightLocalAlignment,
} from './SourceFieldParticleRenderer';
import { sourceParticleCurve } from './SourceParticleCurve';
import { graveTrailLimitVelocity } from './SourceGraveTrail';

export { sourceAnimationCurve, sourceParticleCurve } from './SourceParticleCurve';

// These records are copied from the original ParticleSystem serialization.
// Keeping the module names makes unsupported modules visible to diagnostics.
type RecordData = Record<string, any>;
export interface SourceParticle {
  path: string;
  source_object_id?: string;
  config: RecordData;
  renderer: RecordData;
  materials: string[];
  mesh?: string;
  property_paths?: Record<string, Array<string | number>>;
  collision_planes?: string[];
  mate_force_field_count?: number;
  mate_force_fields_inert?: boolean;
}

// Reborn's three serialized local systems use separate-axis limits with zero
// damping, but their nonzero size/speed drag still changes the base velocity.
// Restrict this additional profile to the original scalar-size configuration.
export function supportsRebornDrag(source: SourceParticle): boolean {
  const c = source.config, clamp = c.ClampVelocityModule;
  const match = /^Ef04842\/Offset\/Ef04842\/(circle|cross01|cross)$/.exec(source.path);
  return !!match && c.moveWithTransform === 0 && !c.InitialModule.size3D &&
    !c.SizeModule.separateAxes && !c.VelocityModule.enabled && !c.ForceModule.enabled &&
    clamp.enabled && clamp.separateAxis && !clamp.inWorldSpace && clamp.dampen === 0 &&
    clamp.multiplyDragByParticleSize && clamp.multiplyDragByParticleVelocity &&
    clamp.drag.minMaxState === 0 && clamp.drag.scalar === Math.fround(match[1] === 'circle' ? .2 : .1);
}

// Exact source systems restored by the cinematic repair batch. Their native
// 2D/3D, constant scroll and separate-axis math has independent SIMD samples.
function sourceRitualNoise(source: SourceParticle): boolean {
  const n = source.config.NoiseModule;
  const constant = (curve: RecordData, value: number) => curve.minMaxState === 0 && curve.scalar === value;
  return source.path === 'SummonRitual01/RitualFireSet/sparks' && source.config.moveWithTransform === 0 &&
    n.enabled && n.quality === 1 && n.frequency === Math.fround(.4) && n.damping && n.octaves === 1 &&
    !n.separateAxes && !n.remapEnabled && constant(n.strength, .5) && constant(n.scrollSpeed, 0) &&
    constant(n.positionAmount, 1) && constant(n.rotationAmount, 0) && constant(n.sizeAmount, 0);
}

// The old XYZ tier effect has one additional Medium 2D system. Disabled
// serialized remap curves are retained in the source, but are not evaluated.
function sourceXYZCardNoise(source: SourceParticle): boolean {
  const n = source.config.NoiseModule;
  const constant = (curve: RecordData, value: number) => curve.minMaxState === 0 && curve.scalar === value;
  return source.path === 'SummonXYZ02_01/SummonXYZPostXYZ/CardOffset/CardParticle' && source.config.moveWithTransform === 0 &&
    n.enabled && n.quality === 1 && n.frequency === Math.fround(.73) && n.damping && n.octaves === 1 &&
    !n.separateAxes && !n.remapEnabled && constant(n.strength, 1) && constant(n.scrollSpeed, 0) &&
    constant(n.positionAmount, 1) && constant(n.rotationAmount, 0) && constant(n.sizeAmount, 0);
}

function cinematicExtendedNoise(path: string): boolean {
  return /^(?:SummonPendulum01\/Offset\/SummonPendulumShowCard\/SummonPendulumShowCardP\/ChokerSet\/ChokerOffset\/SummonPendulumChoker01\/ChokerParticle|fxp_hitM_fin_DarkM01_(?:near|far)_001\/RotOffset\/Dust_|Attack_m05000DummyCardSet\/RotateOffset\/DummyCardOverlayEff\/konakona|SummonSpecialWin4027\/ROOT_Ball\/fxp_Ball_in\/Particle_in|SummonFusion(?:03432|12852)ShowUnitCard0[1-8]\/InvocationEffectSet\/Offset\/ParticleBG)$/.test(path);
}

function gradient(data: RecordData, time: number, component: number): number {
  const alpha = component === 3,
    count = data[alpha ? 'm_NumAlphaKeys' : 'm_NumColorKeys'];
  const key = ['r', 'g', 'b', 'a'][component],
    prefix = alpha ? 'atime' : 'ctime';
  let value = data.key0[key];
  for (let i = 1; i < count; i++) {
    const start = data[prefix + (i - 1)] / 65535,
      end = data[prefix + i] / 65535;
    if (time <= end)
      return THREE.MathUtils.lerp(
        data['key' + (i - 1)][key],
        data['key' + i][key],
        data.m_Mode === 1 ? 0 : THREE.MathUtils.clamp((time - start) / Math.max(end - start, 1e-8), 0, 1),
      );
    value = data['key' + i][key];
  }
  return value;
}
function color(data: RecordData, time: number, random: number, out: number[]) {
  for (let component = 0; component < 4; component++) {
    const key = ['r', 'g', 'b', 'a'][component];
    switch (data.minMaxState) {
      case 1:
        out[component] = gradient(data.maxGradient, time, component);
        break;
      case 2:
        out[component] = THREE.MathUtils.lerp(data.minColor[key], data.maxColor[key], random);
        break;
      case 3:
        out[component] = THREE.MathUtils.lerp(
          gradient(data.minGradient, time, component),
          gradient(data.maxGradient, time, component),
          random,
        );
        break;
      case 4:
        out[component] = gradient(data.maxGradient, random, component);
        break;
      default:
        out[component] = data.maxColor[key];
    }
  }
}
export { color as sourceParticleColor };
export function sourceParticleCustomData(
  data: RecordData | undefined,
  channel: number,
  time: number,
  random: number,
  out: number[],
) {
  out.fill(0);
  if (!data?.enabled) return;
  if (data['mode' + channel] === 2) color(data['color' + channel], time, random, out);
  else if (data['mode' + channel] === 1)
    for (let component = 0; component < Math.min(4, data['vectorComponentCount' + channel]); component++)
      out[component] = sourceParticleCurve(data[`vector${channel}_${component}`], time, random);
}
export interface SourceParticleBirth {
  p: THREE.Vector3;
  rotation: THREE.Vector3;
  size: THREE.Vector3;
  life: number;
  age: number;
}
interface Particle extends SourceParticleBirth {
  v: THREE.Vector3;
  renderVelocity?: THREE.Vector3;
  random: number;
  stableRandom: [number, number];
  rgba: number[];
  inheritedVelocity?: THREE.Vector3;
  noiseSize?: THREE.Vector3;
  spawnStep?: number;
}

const _scratchVecA = new THREE.Vector3();
const _scratchVecB = new THREE.Vector3();
const _scratchVecC = new THREE.Vector3();
const _scratchPrevPos = new THREE.Vector3();
const _scratchLimitVec = new THREE.Vector3();
const _scratchEmitterPos = new THREE.Vector3();
const _colWorld = new THREE.Vector3();
const _colWorldVel = new THREE.Vector3();
const _colScale = new THREE.Vector3();
const _colNormal = new THREE.Vector3();
const _colOrigin = new THREE.Vector3();
const _scratchMat3 = new THREE.Matrix3();
const _scratchObjMat3 = new THREE.Matrix3();
const _scratchVelMat3 = new THREE.Matrix3();
const _scratchMat4 = new THREE.Matrix4();
const _camWorldQuat = new THREE.Quaternion();
const _billboardQuat = new THREE.Quaternion();
const _speedRgba = [1, 1, 1, 1];

function markInstancedAttributeRange(attr: THREE.InstancedBufferAttribute | null | undefined, count: number): void {
  if (!attr) return;
  if (typeof attr.clearUpdateRanges === 'function' && typeof attr.addUpdateRange === 'function') {
    attr.clearUpdateRanges();
    if (count > 0) attr.addUpdateRange(0, count * attr.itemSize);
  }
  attr.needsUpdate = true;
}

// Guard corrupt exports before allocating instance matrices and vertex streams.
const maxInstanceCapacity = 65536;
const particleBudgets = {
  high: { rate: 1, burst: 1, cap: maxInstanceCapacity, prewarm: 300 },
  balanced: { rate: 0.75, burst: 0.75, cap: 256, prewarm: 90 },
  low: { rate: 0.15, burst: 0.15, cap: 48, prewarm: 10 },
  potato: { rate: 0, burst: 0, cap: 0, prewarm: 0 },
  performance: { rate: 0.4, burst: 0.5, cap: 96, prewarm: 30 },
};
const systems = new Set<WeakRef<SourceParticles>>();
let particleBudget = particleBudgets.high;
export function setParticleQuality(quality: keyof typeof particleBudgets) {
  if (particleBudget === particleBudgets[quality]) return;
  particleBudget = particleBudgets[quality];
  for (const ref of systems) {
    const system = ref.deref();
    if (system) system.syncBudget();
    else systems.delete(ref);
  }
}
export class SourceParticles {
  private readonly registration = new WeakRef(this);
  private budgetPaused = false;
  syncBudget() {
    if (this.disposed) return;
    if (!this.budget.cap) {
      if (this.budgetPaused) return;
      const resume = this.playing || !this.wasVisible;
      this.stop(true);
      this.budgetPaused = resume;
    } else if (this.budgetPaused) {
      this.budgetPaused = false;
      const config = this.source.config;
      if (config.playOnAwake && config.looping && !this.managedEmission) {
        this.wasVisible = false;
        if (this.visible()) this.play();
      }
    }
  }
  private get budget() {
    // A birth/death/collision may drive other systems even if its own renderer is hidden.
    return this.managedEmission || this.onBirth || this.onDeath || this.onCollision || this.birthListener ||
      this.material.userData.sourceGraveActivationControl || this.source.config.SubModule?.enabled
      ? particleBudgets.high : particleBudget;
  }
  private disposed = false;
  private get particleLimit(): number {
    const limit = this.source.config.InitialModule.maxNumParticles;
    return Number.isFinite(limit) ? THREE.MathUtils.clamp(Math.floor(limit), 0, this.budget.cap) : 0;
  }
  private ownedMaterial = false;
  private baseMaterial?: THREE.Material;
  private noiseStrengthX = { minMaxState: 0, scalar: 0 };
  private noiseStrengthY = { minMaxState: 0, scalar: 0 };
  private noiseStrengthZ = { minMaxState: 0, scalar: 0 };
  private presentationNoise?: RecordData;

  private vertexLayout(baseMaterial: THREE.Material) {
    const hitUV2 = !!baseMaterial.userData.sourceDuelPresentation && !this.source.config.UVModule.enabled &&
      /^(?:fxp_hitM_fin_m04998_(?:near|far)_001\/RotOffset\/Scale\/(?:CrackB(?:\/CrackK)?|mokumoku(?:\/mokumokuBlue)?|cardDebri|flareSmoke)|fxp_hitM_fin_m04999_(?:near|far)_001\/RotOffset\/Offset\/tRotOffse\/(?:Set01\/HitEf02|Set01_02\/HitEf03|Set01_03\/HitEf02))$/.test(this.source.path);
    // Unity ignores stale serialized channels on a default renderer. Grid
    // animation transforms UV0 below; it does not enable flipbook blending.
    const field = !!baseMaterial.userData.sourceNativeField && !!baseMaterial.userData.packedParticleTexcoords;
    const defaults = this.source.renderer.m_UseCustomVertexStreams === false;
    const streams: number[] = (hitUV2 || field) && defaults ? [0, 1, 3, 4] : (this.source.renderer.m_VertexStreams ?? []);
    return {
      streams,
      aliasMissing: !!baseMaterial.userData.fieldUvAlias || (!!baseMaterial.userData.sourceDuelPresentation && !(hitUV2 && defaults)),
      disabledSheetUV2: hitUV2 || (field && this.source.config.UVModule.enabled === false),
    };
  }

  private prepareAllocatedMaterial(baseMaterial: THREE.Material) {
    const { streams } = this.vertexLayout(baseMaterial);
    const extra = streams[streams.indexOf(4) + 1];
    const needsCustomUv = Boolean(baseMaterial.userData.sourceGpuProgram && extra >= 31 && extra <= 38);
    const needsHorizontalDefine = Boolean(
      baseMaterial.userData.sourceGpuProgram &&
      this.fieldHorizontalSupported &&
      /^Mat_(?:013|045)_(?:near|far)\//.test(this.source.path) &&
      streams.join(',') === '0,1,3,4,31,35',
    );
    const needsPackedTexcoords = Boolean(baseMaterial.userData.sourceGpuProgram && baseMaterial.userData.packedParticleTexcoords);
    const needsStableRandomDefine = Boolean(this.stableRandomStream && baseMaterial instanceof THREE.ShaderMaterial);
    const needsOnBeforeCompile = !baseMaterial.userData.sourceGpuProgram;
    if (
      (needsStableRandomDefine || needsCustomUv || needsHorizontalDefine || needsPackedTexcoords || needsOnBeforeCompile) &&
      typeof baseMaterial.clone === 'function'
    ) {
      const cloned = baseMaterial.clone();
      cloned.userData = { ...baseMaterial.userData };
      if ((baseMaterial as THREE.ShaderMaterial).uniforms && (cloned as THREE.ShaderMaterial).uniforms) {
        const baseUniforms = (baseMaterial as THREE.ShaderMaterial).uniforms;
        const clonedUniforms = (cloned as THREE.ShaderMaterial).uniforms;
        for (const key of Object.keys(baseUniforms)) clonedUniforms[key] = baseUniforms[key];
      }
      this.material = cloned;
      this.ownedMaterial = true;
    }
  }

  private resolveParticleNoise(noiseModule: RecordData, t: number, r: number): RecordData {
    if (!this.material.userData.sourceDuelPresentation) return noiseModule;
    if (!this.presentationNoise || Object.getPrototypeOf(this.presentationNoise) !== noiseModule) {
      this.presentationNoise = Object.assign(Object.create(noiseModule), {
        strength: this.noiseStrengthX,
        strengthY: this.noiseStrengthY,
        strengthZ: this.noiseStrengthZ,
      });
    }
    this.noiseStrengthX.scalar = sourceParticleCurve(noiseModule.strength, t, r);
    this.noiseStrengthY.scalar = sourceParticleCurve(noiseModule.strengthY, t, r);
    this.noiseStrengthZ.scalar = sourceParticleCurve(noiseModule.strengthZ, t, r);
    return this.presentationNoise!;
  }

  private computeStretchWorldMatrix(p: Particle, camera: THREE.Camera) {
    const axisScale = this.fieldStretchSupported && this.source.config.scalingMode === 1
      ? this.object.scale
      : this.soulAxisScale;
    graveStretchWorldMatrix(
      this.dummy.matrix,
      _scratchVecA.copy(p.p).applyMatrix4(this.object.matrixWorld),
      _scratchVecB
        .copy(this.fieldStretchSupported ? (p.renderVelocity ?? p.v) : p.v)
        .applyMatrix3(_scratchObjMat3),
      _scratchVecC.set(
        this.dummy.scale.x * Math.abs(axisScale.x),
        this.dummy.scale.y * Math.abs(axisScale.y),
        this.dummy.scale.z * Math.abs(axisScale.z),
      ),
      camera.matrixWorld,
      this.stretchPivot,
      this.source.renderer.m_LengthScale,
      this.source.renderer.m_VelocityScale,
    );
  }
  private particles: Particle[] = [];
  private mesh?: THREE.InstancedMesh;
  private elapsed = 0;
  private playing = false;
  private wasVisible = false;
  private remainder = 0;
  private randomState: number;
  private rendererEnabled: boolean;
  private animatedProperties: Array<{ parent: RecordData; key: string | number; value: number | boolean }> = [];
  private dummy = new THREE.Object3D();
  private direction = new THREE.Vector3();
  private euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private rotation = new THREE.Quaternion();
  private inverse = new THREE.Matrix4();
  private identity = new THREE.Matrix4();
  private relative = new THREE.Matrix4();
  private rgba = [1, 1, 1, 1];
  private instanceColor = new THREE.Color();
  private alpha?: THREE.InstancedBufferAttribute;
  private uv?: THREE.InstancedBufferAttribute;
  private agePercent?: THREE.InstancedBufferAttribute;
  private stableRandom?: THREE.InstancedBufferAttribute;
  private stableRandomStream: boolean;
  private soulPivot = new THREE.Vector3();
  private soulAxisScale = new THREE.Vector3();
  private dustSupported = false;
  private actionView = false;
  private smokeSupported = false;
  private actionShapeSupported = false;
  private stretchSupported = false;
  private fieldStretchSupported = false;
  private fieldLocalSupported = false;
  readonly fieldHorizontalSupported: boolean;
  private fieldAxes = new THREE.Matrix4();
  private stretchPivot = new THREE.Vector3();
  private dustCameraRotation = new THREE.Quaternion();
  private custom: THREE.InstancedBufferAttribute[] = [];
  private center?: THREE.InstancedBufferAttribute;
  private velocityStream?: THREE.InstancedBufferAttribute;
  private customValues = [0, 0, 0, 0];
  private noiseOffsets: [number, number, number];
  private noiseValues = [0, 0, 0];
  private noiseImpulse = [0, 0, 0];
  private noiseRotation = [0, 0, 0];
  private noiseSize = [1, 1, 1];
  private noiseScroll = 0;
  private noiseSupported: boolean;
  private presentationDrag = false;
  private emitterPosition?: THREE.Vector3;
  private emitterVelocity = new THREE.Vector3();
  collisionPlanes: THREE.Object3D[] = [];
  onDeath?: (particle: SourceParticleBirth) => void;
  onCollision?: (particle: SourceParticleBirth) => void;
  birthListener?: (particle: SourceParticleBirth) => void;
  readonly unsupportedModules: string[];
  get sourceMaterial() {
    return this.material;
  }
  get renderObject() {
    return this.mesh;
  }

  constructor(
    readonly object: THREE.Object3D,
    private group: THREE.Object3D,
    readonly source: SourceParticle,
    private geometry: THREE.BufferGeometry,
    private material: THREE.Material,
    private managedEmission = false,
    private ownsTemplateGeometry = true,
    private onBirth?: (particle: SourceParticleBirth) => void,
  ) {
    if (
      material.userData.requiresParticleSourceTangent &&
      (source.renderer.m_RenderMode !== 4 ||
        !geometry.getAttribute('nativeTangent') ||
        geometry.getAttribute('nativeTangent').itemSize !== 4 ||
        geometry.getAttribute('nativeTangent').count !== geometry.getAttribute('position').count)
    )
      throw new Error(`Missing original particle mesh tangent: ${source.path}`);
    this.baseMaterial = material;
    this.randomState = source.config.randomSeed || 1;
    // Serialized seed 0 uses the preview's existing deterministic seed policy;
    // Unity's auto-generated seed sequence is not claimed to match.
    this.noiseOffsets = sourceNoiseOffsets(this.randomState);
    const noiseProfile = material.userData.sourceDuelPresentation
      ? { ...source.config.NoiseModule, strength: { minMaxState: 0, scalar: 1 } }
      : source.config.NoiseModule;
    this.noiseSupported =
      (/^Mat_\d+_(?:near|far)\//.test(source.path) || material.userData.sourceDuelPresentation) &&
      (source.config.moveWithTransform === 0 ||
        (material.userData.sourceDuelPresentation && source.config.moveWithTransform === 1)) &&
      supportsSourceNoise(noiseProfile, !!material.userData.sourceDuelPresentation &&
        (material.userData.sourceMateSystem || /^(?:DuelCoinToss118000[12]\/.*\/CoinStar01|ChainSpot\/Efset\/Particle_k|fxp_(?:grave|exclude)_ReCard_move_001\/(?:cross|circle)|fxp_sacrifice_rls_001\/Offset\/(?:circle|cross))$/.test(source.path) || cinematicExtendedNoise(source.path) || sourceRitualNoise(source) || sourceXYZCardNoise(source)),
        !!material.userData.sourceDuelPresentation && (material.userData.sourceMateSystem || source.path === 'fxp_cardparm_change_001/Eff_group/Line/square01'),
        !!material.userData.sourceDuelPresentation && (material.userData.sourceMateSystem || cinematicExtendedNoise(source.path)), !!material.userData.sourceMateSystem);
    this.presentationDrag =
      !!material.userData.sourceDuelPresentation && (supportsRebornDrag(source) || !source.config.ClampVelocityModule.separateAxis ||
        (/^(?:fxp_sacrifice_rls_001\/Offset\/(?:circle|cross)|fxp_hitM_fin_BlueE01_(?:near|far)_001\/RotOffset\/Offset\/tRotOffse\/flashKonaKona)$/.test(source.path)
          && source.config.ClampVelocityModule.dampen <= 0));
    this.rendererEnabled = source.renderer.m_Enabled;
    this.dustSupported = Boolean(material.userData.sourceGraveParticle && supportsGraveDust(source));
    this.smokeSupported = Boolean(material.userData.sourceGraveAction && supportsGraveSmoke(source));
    this.actionShapeSupported = Boolean(material.userData.sourceGraveAction && supportsGraveShape(source));
    this.stretchSupported = Boolean(material.userData.sourceGraveAction && supportsGraveStretch(source));
    this.fieldStretchSupported = Boolean(material.userData.sourceFieldProgram && supportsFieldStretch(source));
    this.fieldHorizontalSupported = supportsFieldHorizontal(source);
    this.fieldLocalSupported = Boolean(
      (material.userData.sourceFieldProgram && supportsFieldLocalAlignment(source)) ||
      (material.userData.sourceDuelPresentation && supportsCardHighlightLocalAlignment(source)),
    );
    if (this.stretchSupported || this.fieldStretchSupported) this.stretchPivot.set(0, source.renderer.m_Pivot.y, 0);
    this.actionView = Boolean(
      material.userData.sourceGraveAction &&
      source.renderer.m_RenderMode === 0 &&
      source.renderer.m_RenderAlignment === 0,
    );
    this.stableRandomStream = Boolean(
      (material.userData.sourceFieldProgram ||
        material.userData.sourceDuelPresentation ||
        material.userData.sourceGraveSoul ||
        material.userData.sourceGraveAction) &&
      (material.userData.sourceNativeField ? this.vertexLayout(material).streams : source.renderer.m_VertexStreams)?.some((stream: number) => stream === 23 || stream === 24),
    );
    if (material.userData.sourceGraveSoul) {
      geometry.computeBoundingBox();
      geometry.boundingBox!.getSize(this.soulPivot);
      const pivot = source.renderer.m_Pivot;
      this.soulPivot.multiply(new THREE.Vector3(pivot.x, pivot.y, -pivot.z));
    }
    const implemented = new Set([
      'InitialModule',
      'ShapeModule',
      'EmissionModule',
      'VelocityModule',
      'ForceModule',
      'SizeModule',
      'ColorModule',
      'RotationModule',
      'UVModule',
      'CustomDataModule',
    ]);
    this.unsupportedModules = Object.entries(source.config)
      .filter(
        ([name, value]) =>
          name.endsWith('Module') &&
          value?.enabled &&
          !implemented.has(name) &&
          !(material.userData.sourceMateSystem && ['InheritVelocityModule','ColorBySpeedModule','LifetimeByEmitterSpeedModule'].includes(name)) &&
          !(material.userData.sourceMateSystem && name === 'ExternalForcesModule' && (source.mate_force_field_count === 0 || source.mate_force_fields_inert) && !value.influenceList.length) &&
          !(material.userData.sourceMateSystem && name === 'CollisionModule' && value.type === 0 && value.collisionMode === 0) &&
          !(
            material.userData.sourceDuelPresentation && ['RotationBySpeedModule', 'SizeBySpeedModule'].includes(name)
          ) &&
          !(
            material.userData.sourceDuelPresentation &&
            name === 'TrailModule' &&
            [0, 1].includes(value.mode) &&
            value.ribbonCount === 1 &&
            (value.textureMode === 0 || (material.userData.sourceMateSystem && value.mode === 1 && value.textureMode === 4)) &&
            (value.dieWithParticles || value.mode === 0) &&
            (value.ratio === 1 || (material.userData.sourceMateSystem && value.ratio >= 0 && value.ratio <= 1) ||
              (/^Ef04354Op\/SwordsOfRevealingLight\/SwordsOfRevealingLight0[1-6]$/.test(source.path) &&
                value.mode === 0 && value.ratio === Math.fround(.88))) &&
            !value.splitSubEmitterRibbons &&
            (!value.attachRibbonsToTransform || (material.userData.sourceMateSystem && value.mode === 1))
          ) &&
          !(
            material.userData.sourceDuelPresentation &&
            name === 'SubModule' &&
            value.subEmitters.every((e: RecordData) => ([0, 2].includes(e.type) && e.properties === 0) ||
              (material.userData.sourceMateSystem && [0,1,2].includes(e.type) && [0,3].includes(e.properties)))
          ) &&
          !(
            material.userData.sourceDuelPresentation &&
            name === 'LightsModule' &&
            (value.ratio === 0 || String(value.light?.m_PathID) === '0')
          ) &&
          !(name === 'NoiseModule' && this.noiseSupported) &&
          !(
            name === 'ClampVelocityModule' &&
            (sourceClampIsNoop(value) || this.dustSupported || this.actionShapeSupported || this.presentationDrag)
          ),
      )
      .map(([name]) => name);
    if (
      material.userData.sourceDuelPresentation &&
      source.renderer.m_VertexStreams?.includes(9) &&
      source.config.UVModule?.enabled
    )
      this.unsupportedModules.push('AnimFrame with active texture sheet animation');
    object.userData.sourceParticle = this;
    const setters = new Map<number, (value: number) => void>();
    const defaults = new Map<number, () => void>();
    for (const [hash, path] of Object.entries(source.property_paths ?? {})) {
      let parent = source.config;
      for (const key of path.slice(0, -1)) parent = parent[key];
      const key = path[path.length - 1],
        value = parent[key];
      this.animatedProperties.push({ parent, key, value });
      setters.set(Number(hash), next => {
        if (!Number.isFinite(next)) return;
        parent[key] = typeof value === 'boolean' ? next >= 0.5 : next;
      });
      defaults.set(Number(hash), () => {
        parent[key] = value;
      });
    }
    object.userData.sourcePropertySetters = setters;
    object.userData.sourcePropertyDefaults = defaults;
    systems.add(this.registration);
  }
  resetAnimationProperties() {
    for (const property of this.animatedProperties) property.parent[property.key] = property.value;
  }
  setRendererEnabled(enabled: boolean) {
    this.rendererEnabled = enabled;
  }
  private random() {
    let value = this.randomState | 0;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.randomState = value;
    return (value >>> 0) / 4294967296;
  }
  private visible() {
    return particleHierarchyVisible(this.object);
  }
  play(clear = true) {
    if (this.disposed) return;
    this.elapsed = -sourceParticleCurve(this.source.config.startDelay, 0, this.random()) - 1e-8;
    if (clear) { this.particles.length = 0; this.noiseScroll = 0; }
    this.playing = true;
    this.remainder = 0;
    this.wasVisible = true;
  }
  /** Source Play is idempotent while emission or a lifetime tail is active.
   * Keep the explicit restart API used by quantity transitions separate. */
  playIfStopped(): boolean {
    if (this.disposed || this.playing || this.particles.length) return false;
    this.play();
    return true;
  }
  /** Unity StopEmitting keeps existing particles alive; count changes use this
   * without hiding their source parent or clearing their lifetime tail. */
  stop(clear = false) {
    this.budgetPaused = false;
    this.playing = false;
    this.wasVisible = this.visible();
    if (clear) {
      this.particles.length = 0;
      if (this.mesh) this.mesh.count = 0;
    }
  }
  /** Deterministic preview prewarm: one source loop, bounded 60 Hz steps.
   * This is not a claim about Unity's internal simulation tick or random seed. */
  prewarm(camera: THREE.Camera): void {
    const config = this.source.config;
    if (this.disposed || !config.prewarm || !config.looping || !this.particleLimit) return;
    const duration = config.lengthInSec,
      speed = config.simulationSpeed;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 5 || !Number.isFinite(speed) || speed <= 0)
      throw new Error('Unadapted source particle prewarm duration/speed');
    const steps = Math.min(Math.ceil(duration * 60), this.budget.prewarm);
    const delta = duration / steps / speed;
    if (!Number.isFinite(delta)) throw new Error('Invalid source particle prewarm interval');
    // This is a fixed simulation interval, independent of the wall-time catch-up cap.
    for (let step = 0; step < steps; step++) this.updateStep(delta, camera, step === steps - 1, delta);
  }
  /** Compile-only carrier: the warmup owns this runtime and never simulates it. */
  prepareCompile(capacity = 1): THREE.InstancedMesh {
    if (this.disposed) throw new Error('Particle system is disposed');
    this.allocate(Number.isFinite(capacity) ? THREE.MathUtils.clamp(Math.floor(capacity), 1, maxInstanceCapacity) : 1);
    this.mesh!.setColorAt(0, new THREE.Color(1, 1, 1));
    return this.mesh!;
  }
  private releaseMesh() {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.mesh = undefined;
    this.alpha = this.uv = this.agePercent = undefined;
    this.stableRandom = this.center = this.velocityStream = undefined;
    this.custom.length = 0;
  }
  private allocate(maximum = Math.min(this.particleLimit, Math.max(16, 2 ** Math.ceil(Math.log2(this.particles.length))))) {
    if (this.mesh) {
      if (this.mesh.instanceMatrix.count >= maximum) return;
      this.releaseMesh();
    } else this.prepareAllocatedMaterial(this.baseMaterial ?? this.material);
    const geometry = this.geometry.clone(),
      material = this.material;
    if (geometry.attributes.color) geometry.setAttribute('nativeColor', geometry.attributes.color);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(maximum), 1);
    this.uv = new THREE.InstancedBufferAttribute(new Float32Array(maximum * 4), 4);
    geometry.setAttribute('particleAlpha', this.alpha);
    geometry.setAttribute('particleUv', this.uv);
    this.agePercent = new THREE.InstancedBufferAttribute(new Float32Array(maximum), 1);
    geometry.setAttribute('particleAgePercent', this.agePercent);
    if (material.userData.sourceMateSystem && this.source.renderer.m_VertexStreams.includes(10)) {
      this.center = new THREE.InstancedBufferAttribute(new Float32Array(maximum * 3), 3);
      geometry.setAttribute('particleCenter',this.center);
    }
    if (material.userData.sourceMateSystem && this.source.renderer.m_VertexStreams.includes(19)) {
      this.velocityStream = new THREE.InstancedBufferAttribute(new Float32Array(maximum*3),3);
      geometry.setAttribute('particleVelocity',this.velocityStream);
    }
    if (this.stableRandomStream) {
      this.stableRandom = new THREE.InstancedBufferAttribute(new Float32Array(maximum * 2), 2);
      geometry.setAttribute('particleStableRandom', this.stableRandom);
      if (material instanceof THREE.ShaderMaterial) material.defines.SOURCE_STABLE_RANDOM_UV = 1;
    }
    for (let channel = 0; channel < 2; channel++) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(maximum * 4), 4);
      this.custom.push(attribute);
      geometry.setAttribute(`particleCustom${channel + 1}`, attribute);
    }
    if (material.userData.sourceGpuProgram) {
      // Unity packs extra streams after UV into TEXCOORD0.zw. The native fog02
      // renderer uses UV + Custom1XY; the vertex program forwards all four values.
      // Enum values follow UnityCsReference ParticleSystemVertexStream.
      // Original Unity BakeMesh: the 14 custom-stream hit systems duplicate
      // disabled-sheet UV2=UV0; four default-stream siblings ignore serialized5.
      const { streams, aliasMissing, disabledSheetUV2 } = this.vertexLayout(material);
      const extra = streams[streams.indexOf(4) + 1];
      if (extra >= 31 && extra <= 38) {
        const shader = material as THREE.ShaderMaterial;
        shader.defines.SOURCE_CUSTOM_UV = extra < 35 ? 1 : 2;
        shader.defines.SOURCE_CUSTOM_UV_COMPONENTS = ((extra - 31) % 4) + 1;
      }
      if (this.fieldHorizontalSupported && /^Mat_(?:013|045)_(?:near|far)\//.test(this.source.path) &&
        streams.join(',') === '0,1,3,4,31,35')
        (material as THREE.ShaderMaterial).defines.SOURCE_HORIZONTAL_CUSTOM1X_CUSTOM2X = 1;
      if (material.userData.packedParticleTexcoords)
        sourceParticleTexcoordLayout(streams, aliasMissing, disabledSheetUV2,
          !!material.userData.sourceMateSystem && !this.source.config.NoiseModule.enabled, !!material.userData.sourceMateSystem).forEach(
          (components, slot) => {
            (material as THREE.ShaderMaterial).defines[`SOURCE_PACKED_TEXCOORD${slot}`] =
              `vec4(${components.join(',')})`;
          },
        );
    }
    if (!material.userData.sourceGpuProgram)
      material.onBeforeCompile = shader => {
        shader.vertexShader =
          'attribute float particleAlpha; attribute vec4 particleUv; varying float vSourceAlpha;\n' +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nvSourceAlpha=particleAlpha;\n#ifdef USE_MAP\nvMapUv=vMapUv*particleUv.zw+particleUv.xy;\n#endif',
        );
        shader.fragmentShader = 'varying float vSourceAlpha;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a*=vSourceAlpha;',
        );
      };
    if (material.userData.sourceGpuProgram && !material.userData.sourceGraveParticle) {
      const shader = material as THREE.ShaderMaterial,
        base = this.material as THREE.ShaderMaterial;
      if (shader.uniforms?.sourceMap && base.uniforms?.sourceMap)
        shader.uniforms.sourceMap.value = base.uniforms.sourceMap.value;
      for (const name of ['sourceTime', 'sourceDepth', 'sourceScreen', 'sourceViewProjection', 'sourceZBuffer'])
        if (base.uniforms?.[name] && shader.uniforms) shader.uniforms[name] = base.uniforms[name];
    }
    material.customProgramCacheKey = () => 'original-source-particles-v1';
    if (this.ownedMaterial) material.needsUpdate = true;
    this.mesh = new THREE.InstancedMesh(geometry, material, maximum);
    this.mesh.name = `${this.object.name}__particles`;
    applySourceRenderQueue(this.mesh);
    if (material.userData.sourceGraveAction) this.mesh.renderOrder = this.source.renderer.m_SortingOrder;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    if (material.userData.sourceGraveParticle && maximum > 0) this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.group.add(this.mesh);
  }
  private spawn(count: number, burst = false) {
    const limit = this.particleLimit;
    if (this.disposed || this.particles.length >= limit || !Number.isFinite(count)) return;
    if (!particleBasisValid(this.group.matrixWorld)) return;
    const config = this.source.config,
      initial = config.InitialModule,
      shape = config.ShapeModule;
    this.inverse.copy(this.group.matrixWorld).invert();
    this.relative.multiplyMatrices(this.inverse, this.object.matrixWorld);
    const time = Math.max(0, this.elapsed) / config.lengthInSec;
    for (let i = 0; i < count && this.particles.length < limit; i++) {
      const random = this.random(),
        position = new THREE.Vector3(),
        velocity = new THREE.Vector3(0, 0, 1);
      if (this.smokeSupported) {
        if (!burst) throw new Error('Source smoke requires burst emission');
        graveSmokeBurstPoint(position, velocity, shape.radius.value, i, count);
      } else if (this.stretchSupported) {
        graveStretchCone(
          position,
          velocity,
          shape.radius.value,
          shape.angle,
          shape.length,
          this.random(),
          this.random(),
          this.random(),
        );
      } else if (this.actionShapeSupported) {
        graveActionShapePoint(
          position,
          velocity,
          shape.type,
          shape.radius.value,
          shape.radiusThickness,
          shape.angle,
          this.random(),
          this.random(),
        );
      } else if (shape.enabled) {
        const angle = this.random() * Math.PI * 2,
          cos = this.random() * 2 - 1,
          sine = Math.sqrt(1 - cos * cos);
        switch (shape.type) {
          case 0:
          case 1:
          case 2:
          case 3: {
            position.set(sine * Math.cos(angle), sine * Math.sin(angle), shape.type >= 2 ? Math.abs(cos) : cos);
            velocity.copy(position);
            const thickness = shape.radiusThickness ?? 1;
            const radius =
              shape.radius.value * Math.cbrt(THREE.MathUtils.lerp(Math.pow(1 - thickness, 3), 1, this.random()));
            position.multiplyScalar(radius);
            break;
          }
          case 5:
          case 15:
          case 16:
          case 18:
            position.set(this.random() - 0.5, this.random() - 0.5, shape.type === 18 ? 0 : this.random() - 0.5);
            break;
          case 4:
          case 7:
          case 8:
          case 9: {
            if (this.dustSupported) {
              graveDustCone(position, velocity, shape.radius.value, shape.angle, angle, this.random());
              break;
            }
            const radius = shape.radius.value * Math.sqrt(this.random());
            position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
            const tilt = (((shape.angle * Math.PI) / 180) * radius) / Math.max(shape.radius.value, 1e-8);
            velocity.set(Math.cos(angle) * Math.sin(tilt), Math.sin(angle) * Math.sin(tilt), Math.cos(tilt));
            break;
          }
          case 10:
          case 11:
            position.set(Math.cos(angle) * shape.radius.value, Math.sin(angle) * shape.radius.value, 0);
            velocity.copy(position).normalize();
            break;
          case 12:
            position.x = (this.random() * 2 - 1) * shape.radius.value;
            break;
          default:
            break;
        }
        const scale = shape.m_Scale,
          offset = shape.m_Position,
          rotation = shape.m_Rotation;
        if (scale) position.multiply(this.direction.set(scale.x, scale.y, scale.z));
        if (rotation) {
          this.euler.set(
            (rotation.x * Math.PI) / 180,
            (rotation.y * Math.PI) / 180,
            (rotation.z * Math.PI) / 180,
            'YXZ',
          );
          position.applyEuler(this.euler);
          velocity.applyEuler(this.euler);
        }
        if (offset) position.add(this.direction.set(offset.x, offset.y, offset.z));
      }
      velocity.multiplyScalar(sourceParticleCurve(initial.startSpeed, time, random));
      if (config.moveWithTransform !== 0) {
        position.applyMatrix4(this.relative);
        velocity
          .transformDirection(this.relative)
          .multiplyScalar(sourceParticleCurve(initial.startSpeed, time, random));
      }
      const size = sourceParticleCurve(initial.startSize, time, random);
      const p: Particle = {
        p: position,
        v: velocity,
        size: new THREE.Vector3(
          size,
          initial.size3D ? sourceParticleCurve(initial.startSizeY, time, random) : size,
          initial.size3D ? sourceParticleCurve(initial.startSizeZ, time, random) : size,
        ),
        rotation: new THREE.Vector3(
          initial.rotation3D ? sourceParticleCurve(initial.startRotationX, time, random) : 0,
          initial.rotation3D ? sourceParticleCurve(initial.startRotationY, time, random) : 0,
          sourceParticleCurve(initial.startRotation, time, this.smokeSupported ? this.random() : random),
        ),
        life: Math.max(sourceParticleCurve(initial.startLifetime, time, random), 1e-6),
        age: 0,
        random,
        stableRandom: [random, this.stableRandomStream ? this.random() : random],
        rgba: [1, 1, 1, 1],
      };
      color(initial.startColor, time, random, p.rgba);
      if (this.material.userData.sourceMateSystem) {
        if (config.InheritVelocityModule.enabled) p.inheritedVelocity = this.emitterVelocity.clone();
        const lifetime = config.LifetimeByEmitterSpeedModule;
        if (lifetime.enabled) p.life *= sourceParticleCurve(lifetime.m_Curve,
          THREE.MathUtils.clamp((this.emitterVelocity.length()-lifetime.m_Range.x)/(lifetime.m_Range.y-lifetime.m_Range.x),0,1), random);
      }
      if (!Number.isFinite(p.life) || p.life <= 0) continue;
      this.particles.push(p);
      this.onBirth?.(p);
      this.birthListener?.(p);
    }
  }
  /** Bounded local-space Birth sub-emitter, properties=14. The activation
   * adapter verifies one zero-time burst and coincident identity child TRS.
   * InheritLifetime scales by remaining normalized life, which is 1 at Birth. */
  emitParentBirth(parent: SourceParticleBirth): void {
    const c = this.source.config;
    if (
      !this.material.userData.sourceGraveActivation ||
      c.ShapeModule.enabled ||
      c.moveWithTransform !== 0 ||
      parent.age !== 0 ||
      !(parent.life > 0)
    )
      throw new Error('Unsupported activation Birth inheritance');
    const start = this.particles.length;
    this.spawn(1, true);
    for (const particle of this.particles.slice(start)) {
      particle.p.copy(parent.p);
      particle.size.multiply(parent.size);
      particle.rotation.add(parent.rotation);
    }
  }
  emitAt(position: THREE.Vector3, inherited?: { size: THREE.Vector3; rgba: number[] }) {
    const emission = this.source.config.EmissionModule;
    const count = (emission.m_Bursts ?? [])
      .filter((b: RecordData) => b.time === 0)
      .reduce((sum: number, b: RecordData) => sum + Math.round(sourceParticleCurve(b.countCurve, 0, this.random())), 0);
    const start = this.particles.length;
    this.spawn(count, true);
    for (const p of this.particles.slice(start)) {
      p.p.copy(position);
      if (inherited) { p.size.multiply(inherited.size); p.rgba = p.rgba.map((v,i) => v*inherited.rgba[i]); }
    }
  }
  subEmitterProperties(parent: SourceParticleBirth) {
    const particle = parent as Particle, c = this.source.config, t = parent.age/parent.life;
    const rgba = [...particle.rgba], current = [1,1,1,1], size = parent.size.clone();
    if (c.ColorModule.enabled) { color(c.ColorModule.gradient,t,particle.random,current); for (let i=0;i<4;i++) rgba[i]*=current[i]; }
    if (c.SizeModule.enabled) size.multiply(new THREE.Vector3(...['curve','y','z'].map((name,i) =>
      sourceParticleCurve(c.SizeModule[c.SizeModule.separateAxes || i===0 ? name : 'curve'],t,particle.random)) as [number,number,number]));
    return { size, rgba };
  }
  trailSamples() {
    return this.particles.map(p => {
      const time = p.age / p.life,
        rgba = [1, 1, 1, 1];
      if (this.source.config.ColorModule.enabled) color(this.source.config.ColorModule.gradient, time, p.random, rgba);
      return {
        key: p as SourceParticleBirth,
        position: p.p,
        age: time,
        random: p.random,
        size:
          p.size.x *
          (this.source.config.SizeModule.enabled
            ? sourceParticleCurve(this.source.config.SizeModule.curve, time, p.random)
            : 1),
        color: p.rgba.map((v, i) => v * rgba[i]),
      };
    });
  }
  update(delta: number, camera: THREE.Camera) {
    if (this.disposed || !Number.isFinite(delta) || delta < 0) return;
    // Direct callers can bypass the duel clock. Discard excess wall time after suspension.
    const budget = Math.min(delta, 1);
    const steps = Math.max(1, Math.ceil(budget / 0.1));
    for (let step = 0; step < steps; step++) {
      this.updateStep(budget / steps, camera, step === steps - 1, step === 0 ? budget : undefined);
    }
  }
  private updateStep(delta: number, camera: THREE.Camera, render: boolean, frameDelta?: number) {
    const visible = this.visible(),
      config = this.source.config;
    if (!this.budget.cap || this.budgetPaused) this.syncBudget();
    if (!this.budget.cap) return;
    const limit = this.particleLimit;
    if (this.particles.length > limit) this.particles.length = limit;
    if (!limit || !Number.isFinite(config.simulationSpeed) || config.simulationSpeed < 0 ||
        !Number.isFinite(config.lengthInSec) || config.lengthInSec <= 0) {
      this.stop(true);
      return;
    }
    if (visible && !this.wasVisible && config.playOnAwake && !this.managedEmission) this.play();
    this.wasVisible = visible;
    if (!visible) {
      this.playing = false;
      this.particles.length = 0;
      if (this.mesh) this.mesh.visible = false;
      return;
    }
    if (!this.playing && !this.particles.length) return;
    if (!particleBasisValid(this.group.matrixWorld) || !particleBasisValid(camera.matrixWorld)) {
      if (this.mesh) this.mesh.count = 0;
      return;
    }
    const dt = delta * config.simulationSpeed,
      previous = this.elapsed;
    if (!Number.isFinite(Math.fround(previous + dt))) {
      this.stop(true);
      return;
    }
    if (this.material.userData.sourceMateSystem && frameDelta !== undefined) {
      const position = this.object.getWorldPosition(_scratchEmitterPos);
      if (this.emitterPosition) this.emitterVelocity.copy(position).sub(this.emitterPosition);
      else { this.emitterVelocity.set(0, 0, 0); this.emitterPosition = new THREE.Vector3(); }
      if (frameDelta > 0 && config.simulationSpeed > 0) this.emitterVelocity.divideScalar(frameDelta * config.simulationSpeed);
      this.emitterPosition.copy(position);
      const basis = _scratchMat4.copy(config.moveWithTransform === 0 ? this.object.matrixWorld : this.group.matrixWorld).invert();
      this.emitterVelocity.applyMatrix3(_scratchMat3.setFromMatrix4(basis));
    }
    this.elapsed += dt;
    if (this.noiseSupported && config.NoiseModule.enabled)
      this.noiseScroll = Math.fround(this.noiseScroll + Math.fround(dt * config.NoiseModule.scrollSpeed.scalar));
    const velocity = config.VelocityModule,
      force = config.ForceModule,
      size = config.SizeModule,
      rotation = config.RotationModule,
      uv = config.UVModule;
    const advanceParticles = (startIndex: number) => {
      for (let index = this.particles.length - 1; index >= startIndex; index--) {
        const p = this.particles[index];
        const step = p.spawnStep ?? dt;
        p.spawnStep = undefined;
        p.age += step;
        const lifeEpsilon = Math.min(1e-12, p.life * 1e-6);
        if (p.age >= p.life - lifeEpsilon) {
          this.onDeath?.(p);
          this.particles.splice(index, 1);
          continue;
        }
        if (this.material.userData.sourceGraveActivationControl || step <= 0) continue;
        const t = p.age / p.life,
          r = p.random;
        const previousPosition =
          this.fieldStretchSupported ||
          (this.material.userData.sourceDuelPresentation &&
            (config.RotationBySpeedModule.enabled || config.SizeBySpeedModule.enabled))
          || (this.material.userData.sourceMateSystem && (config.ColorBySpeedModule.enabled || config.CollisionModule.enabled))
            ? _scratchPrevPos.copy(p.p)
            : undefined;
        p.v.y -= 9.81 * sourceParticleCurve(config.InitialModule.gravityModifier, t, r) * step;
        if (force.enabled)
          p.v.addScaledVector(
            this.direction.set(
              sourceParticleCurve(force.x, t, r),
              sourceParticleCurve(force.y, t, r),
              sourceParticleCurve(force.z, t, r),
            ),
            step,
          );
        if (this.noiseSupported && config.NoiseModule.enabled) {
          const noise = this.resolveParticleNoise(config.NoiseModule, t, r); /*
            ? {
                ...config.NoiseModule,
                strength: { minMaxState: 0, scalar: sourceParticleCurve(config.NoiseModule.strength, t, r) },
                strengthY: { minMaxState: 0, scalar: sourceParticleCurve(config.NoiseModule.strengthY, t, r) },
                strengthZ: { minMaxState: 0, scalar: sourceParticleCurve(config.NoiseModule.strengthZ, t, r) },
              }
            : config.NoiseModule; */
          sourceParticleCurl(p.p.x, p.p.y, p.p.z, noise, this.noiseOffsets, this.noiseValues, this.noiseScroll, this.noiseImpulse);
          // InitialModule clears animated velocity each step; Noise adds to that
          // transient stream, then SimulateParticles integrates (base + animated)*dt.
          // This adapter accepts only the validated emitter-local Noise profile.
          p.p.addScaledVector(this.direction.set(this.noiseValues[0], this.noiseValues[1], this.noiseValues[2]), step);
          if (this.material.userData.sourceMateSystem) {
            // Original CalculateNoiseJob<2,0,1>: rotation increment uses the
            // pre-positionAmount curl, amount * pi/360 * dt (1812ab511..ac079).
            sourceNoiseAppearance(this.noiseImpulse,noise,step,config.InitialModule.size3D,config.InitialModule.rotation3D,this.noiseRotation,this.noiseSize);
            p.rotation.add(this.direction.fromArray(this.noiseRotation));
            // NoiseModule.UpdateSize 1812a1e35..1e66: max(0,1+sum*amount*.5).
            p.noiseSize??=new THREE.Vector3(); p.noiseSize.fromArray(this.noiseSize);
          }
        }
        if (
          this.dustSupported ||
          this.actionShapeSupported ||
          (this.presentationDrag && config.ClampVelocityModule.enabled)
        ) {
          const diameter = p.size.x * (size.enabled ? sourceParticleCurve(size.curve, t, r) : 1);
          const clamp = config.ClampVelocityModule;
          if (this.presentationDrag)
            graveTrailLimitVelocity(
              p.v,
              _scratchLimitVec.set(0, 0, 0),
              sourceParticleCurve(clamp.magnitude, t, r),
              clamp.dampen,
              step,
            );
          sourceConstantDrag(
            p.v,
            diameter,
            sourceParticleCurve(clamp.drag, t, r),
            step,
            clamp.multiplyDragByParticleSize,
            clamp.multiplyDragByParticleVelocity,
          );
        }
        p.p.addScaledVector(p.v, step);
        if (this.material.userData.sourceMateSystem && config.InheritVelocityModule.enabled) {
          const module = config.InheritVelocityModule, inherited = module.m_Mode === 0 ? p.inheritedVelocity! : this.emitterVelocity;
          p.p.addScaledVector(inherited, step*sourceParticleCurve(module.m_Curve,t,r));
        }
        if (velocity.enabled)
          p.p.addScaledVector(
            this.direction.set(
              sourceParticleCurve(velocity.x, t, r),
              sourceParticleCurve(velocity.y, t, r),
              sourceParticleCurve(velocity.z, t, r),
            ),
            step,
          );
        if (this.material.userData.sourceMateSystem && config.CollisionModule.enabled) {
          const collision = config.CollisionModule, basis = config.moveWithTransform === 0 ? this.object : this.group;
          const world = basis.localToWorld(_colWorld.copy(p.p)), worldVelocity = _colWorldVel.copy(p.v).applyMatrix3(_scratchMat3.setFromMatrix4(basis.matrixWorld));
          const scale = basis.getWorldScale(_colScale);
          const radius = Math.max(p.size.x,p.size.y,p.size.z)*.5*collision.radiusScale*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
          for (const plane of this.collisionPlanes) {
            const normal = _colNormal.set(0,1,0).transformDirection(plane.matrixWorld), origin = plane.getWorldPosition(_colOrigin);
            const distance = _scratchVecA.copy(world).sub(origin).dot(normal), toward = worldVelocity.dot(normal);
            if (distance >= radius || toward >= 0) continue;
            world.addScaledVector(normal,radius-distance);
            worldVelocity.addScaledVector(normal,-toward*(1+sourceParticleCurve(collision.m_Bounce,t,r))).multiplyScalar(1-sourceParticleCurve(collision.m_Dampen,t,r));
            p.p.copy(basis.worldToLocal(_scratchVecA.copy(world)));
            p.v.copy(worldVelocity).applyMatrix3(_scratchMat3.setFromMatrix4(_scratchMat4.copy(basis.matrixWorld).invert()));
            p.age += p.life*sourceParticleCurve(collision.m_EnergyLossOnCollision,t,r);
            if (worldVelocity.length()<collision.minKillSpeed || worldVelocity.length()>collision.maxKillSpeed) p.age=p.life;
            this.onCollision?.(p);
          }
          if (p.age>=p.life) { this.onDeath?.(p); this.particles.splice(index,1); continue; }
        }
        if (rotation.enabled) {
          p.rotation.z += sourceParticleCurve(rotation.curve, t, r) * step;
          if (rotation.separateAxes) {
            p.rotation.x += sourceParticleCurve(rotation.x, t, r) * step;
            p.rotation.y += sourceParticleCurve(rotation.y, t, r) * step;
          }
        }
        if (previousPosition && step > 0) {
          // Stretch consumes total motion, including the already evaluated Noise velocity.
          p.renderVelocity ??= new THREE.Vector3();
          p.renderVelocity.copy(p.p).sub(previousPosition).divideScalar(step);
        }
        const speedRotation = config.RotationBySpeedModule;
        if (this.material.userData.sourceDuelPresentation && speedRotation.enabled) {
          const speed = (p.renderVelocity ?? p.v).length(),
            range = speedRotation.range;
          const normalized = THREE.MathUtils.clamp((speed - range.x) / (range.y - range.x || 1), 0, 1);
          p.rotation.z += sourceParticleCurve(speedRotation.curve, normalized, r) * step;
          if (speedRotation.separateAxes) {
            p.rotation.x += sourceParticleCurve(speedRotation.x, normalized, r) * step;
            p.rotation.y += sourceParticleCurve(speedRotation.y, normalized, r) * step;
          }
        }
      }
    };
    advanceParticles(0);
    if (this.playing && this.elapsed >= 0 && config.EmissionModule.enabled) {
      const emission = config.EmissionModule,
        duration = config.lengthInSec;
      const spawnedStart = this.particles.length;
      const startCycle = Math.max(0, Math.floor(previous / duration)),
        endCycle = Math.floor(this.elapsed / duration);
      // Tiny durations can exceed integer precision (cycle++ would never advance).
      let checks = 4096;
      cycles: for (let cycle = startCycle; cycle <= endCycle && checks-- > 0; cycle++) {
        if (!config.looping && cycle > 0) break;
        for (const burst of emission.m_Bursts ?? [])
          for (let n = 0; n < Math.max(1, burst.cycleCount); n++) {
            if (checks-- <= 0) break cycles;
            const at = cycle * duration + burst.time + n * burst.repeatInterval;
            if (previous < at && this.elapsed >= at && this.random() <= burst.probability) {
              const burstStart = this.particles.length;
              const amount = Math.round(sourceParticleCurve(burst.countCurve, at / duration, this.random()));
              this.spawn(Math.ceil(amount * this.budget.burst), true);
              const burstStep = at === 0 && previous < 0 ? dt : Math.min(dt, Math.max(0, this.elapsed - at));
              for (let i = burstStart; i < this.particles.length; i++) this.particles[i].spawnStep = burstStep;
            }
          }
      }
      if (config.looping || this.elapsed < duration) {
        const sampledRate = sourceParticleCurve(emission.rateOverTime, (this.elapsed % duration) / duration, this.random());
        const rate = Number.isFinite(sampledRate * dt) && sampledRate > 0 ? sampledRate * this.budget.rate : 0;
        this.remainder += rate * dt;
        const emissionEpsilon = Math.max(1e-12, rate * 1e-12);
        const count = Math.floor(this.remainder + emissionEpsilon);
        this.remainder = Math.max(0, this.remainder - count);
        if (count) {
          const rateStart = this.particles.length;
          this.spawn(count);
          for (let i = rateStart; i < this.particles.length; i++) {
            const emittedIndex = i - rateStart;
            this.particles[i].spawnStep =
              rate > 0 ? Math.min(dt, (this.remainder + (count - 1 - emittedIndex)) / rate) : 0;
          }
        }
      } else this.playing = false;
      if (this.particles.length > spawnedStart) advanceParticles(spawnedStart);
    }
    if (!render) return;
    if (!this.particles.length) {
      if (this.mesh) this.mesh.count = 0;
      return;
    }
    if (this.material.userData.sourceGraveActivationControl) {
      // The audited ROOT_Star has no shape, velocity or force; only its Birth
      // event is consumed. Hidden controls never allocate GPU draw resources.
      return;
    }
    this.allocate();
    const mesh = this.mesh!;
    mesh.visible = this.rendererEnabled;
    this.inverse.copy(this.group.matrixWorld).invert();
    this.relative.multiplyMatrices(this.inverse, this.object.matrixWorld);
    if (this.fieldLocalSupported)
      fieldLocalAxes(this.fieldAxes, this.object, this.group, this.relative, config.scalingMode);
    if (this.smokeSupported || this.actionShapeSupported || this.stretchSupported || this.fieldStretchSupported || this.fieldHorizontalSupported) {
      // Billboard corners are built in the camera's world basis. Keep their
      // carrier in world space so Three's object-level front-face decision
      // cannot apply the mirrored field a second time to those corners.
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(this.inverse);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.updateMatrixWorld(true);
    }
    if (this.material.userData.sourceGraveSoul || this.dustSupported || this.actionView || this.stretchSupported ||
      ((this.fieldStretchSupported || this.fieldHorizontalSupported) && config.scalingMode === 0))
      this.object.getWorldScale(this.soulAxisScale);
    if (this.dustSupported || this.actionView) camera.getWorldQuaternion(this.dustCameraRotation);
    const sourceGraveLocal = Boolean(
      this.material.userData.sourceGraveParticle &&
      config.moveWithTransform === 0 &&
      (this.source.renderer.m_RenderMode === 4 ||
        (this.material.userData.sourceGraveAction && this.source.renderer.m_RenderAlignment === 2)),
    );
    const useEulerRotation = sourceGraveLocal || this.fieldLocalSupported || this.source.renderer.m_RenderMode === 4;
    if (!useEulerRotation) {
      this.group.getWorldQuaternion(this.rotation).invert();
      camera.getWorldQuaternion(_camWorldQuat);
      _billboardQuat.copy(_camWorldQuat).premultiply(this.rotation);
    }
    const transformBasis = config.moveWithTransform === 0 ? this.object : this.group;
    if (this.velocityStream) _scratchVelMat3.setFromMatrix4(transformBasis.matrixWorld);
    if (this.stretchSupported || this.fieldStretchSupported) _scratchObjMat3.setFromMatrix4(this.object.matrixWorld);
    for (let index = 0; index < this.particles.length; index++) {
      const p = this.particles[index],
        t = p.age / p.life,
        r = p.random;
      this.dummy.position.copy(p.p);
      if (this.center) {
        const center = _scratchVecA.copy(p.p);
        transformBasis.localToWorld(center);
        this.center.setXYZ(index,center.x,center.y,center.z);
      }
      if (this.velocityStream) {
        const basis = config.moveWithTransform === 0 ? this.object : this.group;
        const velocity = _scratchVecA.copy(p.renderVelocity ?? p.v).applyMatrix3(_scratchVelMat3); void basis;
        this.velocityStream.setXYZ(index,velocity.x,velocity.y,velocity.z);
      }
      /* const sourceGraveLocal =
        this.material.userData.sourceGraveParticle &&
        config.moveWithTransform === 0 &&
        (this.source.renderer.m_RenderMode === 4 ||
          (this.material.userData.sourceGraveAction && this.source.renderer.m_RenderAlignment === 2)); */
      if (config.moveWithTransform === 0 && !sourceGraveLocal && !this.fieldLocalSupported)
        this.dummy.position.applyMatrix4(this.relative);
      if (sourceGraveLocal || this.fieldLocalSupported || this.source.renderer.m_RenderMode === 4)
        this.dummy.quaternion.setFromEuler(this.euler.set(p.rotation.x, p.rotation.y, p.rotation.z, 'YXZ'));
      else {
        this.dummy.quaternion.copy(_billboardQuat);
        this.dummy.rotateZ(p.rotation.z); /*
        camera.getWorldQuaternion(this.dummy.quaternion);
        this.dummy.quaternion.premultiply(this.rotation);
        this.dummy.rotateZ(p.rotation.z); */
      }
      this.dummy.scale.copy(p.size);
      if (p.noiseSize) this.dummy.scale.multiply(p.noiseSize);
      if (size.enabled)
        this.dummy.scale.multiply(
          this.direction.set(
            sourceParticleCurve(size.curve, t, r),
            sourceParticleCurve(size.separateAxes ? size.y : size.curve, t, r),
            sourceParticleCurve(size.separateAxes ? size.z : size.curve, t, r),
          ),
        );
      const speedSize = config.SizeBySpeedModule;
      if (this.material.userData.sourceDuelPresentation && speedSize.enabled) {
        const speed = (p.renderVelocity ?? p.v).length(),
          range = speedSize.range;
        const normalized = THREE.MathUtils.clamp((speed - range.x) / (range.y - range.x || 1), 0, 1);
        this.dummy.scale.multiply(
          this.direction.set(
            sourceParticleCurve(speedSize.curve, normalized, r),
            sourceParticleCurve(speedSize.separateAxes ? speedSize.y : speedSize.curve, normalized, r),
            sourceParticleCurve(speedSize.separateAxes ? speedSize.z : speedSize.curve, normalized, r),
          ),
        );
      }
      this.dummy.updateMatrix();
      if (this.stretchSupported || this.fieldStretchSupported)
        this.computeStretchWorldMatrix(p, camera); /*
          this.dummy.matrix,
          p.p.clone().applyMatrix4(this.object.matrixWorld),
          (this.fieldStretchSupported ? (p.renderVelocity ?? p.v) : p.v)
            .clone()
            .applyMatrix3(new THREE.Matrix3().setFromMatrix4(this.object.matrixWorld)),
          this.dummy.scale
            .clone()
            .multiply(
              new THREE.Vector3(
                Math.abs(this.fieldStretchSupported && config.scalingMode === 1 ? this.object.scale.x : this.soulAxisScale.x),
                Math.abs(this.fieldStretchSupported && config.scalingMode === 1 ? this.object.scale.y : this.soulAxisScale.y),
                Math.abs(this.fieldStretchSupported && config.scalingMode === 1 ? this.object.scale.z : this.soulAxisScale.z),
              ),
            ),
          camera.matrixWorld,
          this.stretchPivot,
          this.source.renderer.m_LengthScale,
          this.source.renderer.m_VelocityScale,
        );
      */ else if (this.fieldHorizontalSupported)
        fieldHorizontalWorldMatrix(this.dummy.matrix,
          _scratchVecA.copy(p.p).applyMatrix4(this.object.matrixWorld), this.dummy.scale,
          config.scalingMode === 1 ? this.object.scale : this.soulAxisScale, p.rotation.z);
      else if (this.smokeSupported)
        graveSmokeViewMatrix(
          this.dummy.matrix,
          this.identity,
          this.object.matrixWorld,
          this.dustCameraRotation,
          p.p,
          this.dummy.scale,
          this.soulAxisScale,
          p.rotation.z,
        );
      else if (this.dustSupported || this.actionView)
        graveDustViewMatrix(
          this.dummy.matrix,
          this.actionShapeSupported ? this.identity : this.inverse,
          this.object.matrixWorld,
          this.dustCameraRotation,
          p.p,
          this.dummy.scale,
          this.soulAxisScale,
        );
      else if (this.material.userData.sourceGraveSoul)
        graveSoulWorldMatrix(
          this.dummy.matrix,
          this.inverse,
          this.object.matrixWorld,
          this.dummy.matrix,
          this.soulAxisScale,
          this.soulPivot,
        );
      else if (this.fieldLocalSupported) {
        this.dummy.matrix.premultiply(this.fieldAxes);
        this.dummy.matrix.setPosition(this.direction.copy(p.p).applyMatrix4(this.relative));
      } else if (sourceGraveLocal) this.dummy.matrix.premultiply(this.relative);
      mesh.setMatrixAt(index, this.dummy.matrix);
      if (config.ColorModule.enabled) color(config.ColorModule.gradient, t, r, this.rgba);
      else this.rgba.fill(1);
      if (this.material.userData.sourceMateSystem && config.ColorBySpeedModule.enabled) {
        const module = config.ColorBySpeedModule, rgba = _speedRgba;
        color(module.gradient,THREE.MathUtils.clamp(((p.renderVelocity??p.v).length()-module.range.x)/(module.range.y-module.range.x),0,1),r,rgba);
        this.rgba[0] *= rgba[0]; this.rgba[1] *= rgba[1]; this.rgba[2] *= rgba[2]; this.rgba[3] *= rgba[3];
      }
      this.instanceColor.setRGB(p.rgba[0] * this.rgba[0], p.rgba[1] * this.rgba[1], p.rgba[2] * this.rgba[2]);
      mesh.setColorAt(index, this.instanceColor);
      this.alpha!.setX(index, p.rgba[3] * this.rgba[3]);
      this.stableRandom?.setXY(index, p.stableRandom[0], p.stableRandom[1]);
      this.agePercent?.setX(index, t);
      for (let channel = 0; channel < 2; channel++) {
        sourceParticleCustomData(config.CustomDataModule, channel, t, r, this.customValues);
        this.custom[channel].setXYZW(
          index,
          this.customValues[0],
          this.customValues[1],
          this.customValues[2],
          this.customValues[3],
        );
      }
      let frame = 0,
        tilesX = 1,
        tilesY = 1;
      if (uv.enabled) {
        tilesX = uv.tilesX;
        tilesY = uv.tilesY;
        frame =
          Math.floor(
            (sourceParticleCurve(uv.startFrame, 0, r) + sourceParticleCurve(uv.frameOverTime, t, r) * uv.cycles) *
              tilesX *
              tilesY,
          ) %
          (tilesX * tilesY);
      }
      this.uv!.setXYZW(
        index,
        (frame % tilesX) / tilesX,
        1 - (Math.floor(frame / tilesX) + 1) / tilesY,
        1 / tilesX,
        1 / tilesY,
      );
    }
    const activeCount = this.particles.length;
    mesh.count = activeCount;
    markInstancedAttributeRange(mesh.instanceMatrix, activeCount);
    markInstancedAttributeRange(mesh.instanceColor, activeCount);
    markInstancedAttributeRange(this.alpha, activeCount);
    markInstancedAttributeRange(this.uv, activeCount);
    markInstancedAttributeRange(this.agePercent, activeCount);
    markInstancedAttributeRange(this.center, activeCount);
    markInstancedAttributeRange(this.velocityStream, activeCount);
    markInstancedAttributeRange(this.stableRandom, activeCount);
    for (const attribute of this.custom) markInstancedAttributeRange(attribute, activeCount);
  }
  dispose(disposeMaterial = true) {
    if (this.disposed) return;
    this.disposed = true;
    systems.delete(this.registration);
    this.stop(true);
    this.releaseMesh();
    if (disposeMaterial) this.material.dispose();
    if (disposeMaterial && this.baseMaterial && this.baseMaterial !== this.material) this.baseMaterial.dispose();
    if (this.ownsTemplateGeometry && (this.source.renderer.m_RenderMode !== 4 || !this.source.mesh))
      this.geometry.dispose();
    if (this.object.userData.sourceParticle === this) {
      delete this.object.userData.sourceParticle;
      delete this.object.userData.sourcePropertySetters;
      delete this.object.userData.sourcePropertyDefaults;
    }
  }
  inspect() {
    return {
      path: this.source.path,
      count: this.particles.length,
      playing: this.playing,
      unsupported: this.unsupportedModules,
      noise: this.noiseSupported ? { profile: `unity-${this.source.config.NoiseModule.quality === 0 ? '1d' : this.source.config.NoiseModule.quality === 1 ? '2d' : '3d'}-single-octave`, offsets: this.noiseOffsets, scroll: this.noiseScroll } : null,
    };
  }
}
