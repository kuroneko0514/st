import * as THREE from 'three';
import type { SourceParticle } from './SourceParticles';
import { sourceParticleCurve } from './SourceParticleCurve';
import { sourceConstantDrag } from './SourceGraveDust';
import { sourceParticleCurl } from './SourceParticleNoise';

const f = Math.fround;
type Data = Record<string, any>;
const constant = (data: Data, value?: number) =>
  data?.minMaxState === 0 && Number.isFinite(data.scalar) && (value === undefined || data.scalar === value);
const keys = (data: Data) => data?.maxCurve?.m_Curve;
const plainCurve = (data: Data) =>
  data?.minMaxState === 1 &&
  Number.isFinite(data.scalar) &&
  keys(data)?.length > 0 &&
  keys(data).every(
    (key: Data) =>
      key.weightedMode === 0 &&
      ['time', 'value', 'inSlope', 'outSlope'].every((name) => Number.isFinite(key[name])),
  );

/** Recognize the two serialized Soul_Line motion profiles. This alone does not
 * enable their renderer: Trail geometry/vertex streams have a separate gate. */
export function supportsGraveTrailMotion(source: SourceParticle): boolean {
  const c = source.config,
    r = source.renderer,
    t = c.TrailModule,
    m = c.ClampVelocityModule,
    n = c.NoiseModule,
    i = c.InitialModule,
    e = c.EmissionModule;
  const zone =
    /^Grave_00[23]_(?:near|far)\/POS_(Grave|Exclude)\/fxp_UI_(?:grave|exclude)_outend_001\/Soul_Line$/.exec(
      source.path,
    )?.[1];
  if (
    !zone ||
    !t?.enabled ||
    !m?.enabled ||
    r.m_RenderMode !== 5 ||
    r.m_RenderAlignment !== 0 ||
    source.materials.length !== 2 ||
    source.materials[0] !== null ||
    typeof source.materials[1] !== 'string' ||
    r.m_VertexStreams.join(',') !== '0,1,3,4' ||
    c.moveWithTransform !== 0 ||
    c.scalingMode !== 0 ||
    c.looping ||
    c.prewarm ||
    c.simulationSpeed !== 1 ||
    !constant(c.startDelay, 0) ||
    t.mode !== 0 ||
    t.ratio !== 1 ||
    t.textureMode !== 0 ||
    [
      'worldSpace',
      'dieWithParticles',
      'sizeAffectsWidth',
      'sizeAffectsLifetime',
      'inheritParticleColor',
      'generateLightingData',
      'splitSubEmitterRibbons',
      'attachRibbonsToTransform',
    ].some((name) => t[name]) ||
    i.size3D ||
    i.rotation3D ||
    !constant(i.startSize, 1) ||
    !constant(i.gravityModifier, 0) ||
    !constant(i.startRotation, 0) ||
    !constant(e.rateOverTime, 0) ||
    !constant(e.rateOverDistance, 0) ||
    !e.enabled ||
    e.m_Bursts.length !== 1 ||
    e.m_Bursts[0].time !== 0 ||
    !constant(e.m_Bursts[0].countCurve, 1) ||
    e.m_Bursts[0].cycleCount !== 1 ||
    e.m_Bursts[0].probability !== 1 ||
    m.separateAxis ||
    m.inWorldSpace ||
    !m.multiplyDragByParticleSize ||
    !m.multiplyDragByParticleVelocity ||
    Object.entries(c).some(
      ([name, value]) =>
        name.endsWith('Module') &&
        value?.enabled &&
        !['InitialModule', 'EmissionModule', 'ClampVelocityModule', 'NoiseModule', 'TrailModule'].includes(
          name,
        ),
    )
  )
    return false;
  if (zone === 'Grave')
    return (
      !n.enabled &&
      m.dampen === 0 &&
      plainCurve(m.drag) &&
      m.drag.scalar === 0.5 &&
      constant(i.startLifetime, f(0.6)) &&
      constant(i.startSpeed, f(50.4)) &&
      constant(t.lifetime, 1) &&
      t.minVertexDistance === 2 &&
      constant(t.widthOverTrail, 1)
    );
  return (
    m.dampen === f(0.05) &&
    constant(m.magnitude, 1) &&
    constant(m.drag, 0) &&
    constant(i.startLifetime, f(0.8)) &&
    constant(i.startSpeed, 22) &&
    constant(t.lifetime, 0.5) &&
    t.minVertexDistance === 0.5 &&
    constant(t.widthOverTrail, f(0.44)) &&
    n.enabled &&
    n.quality === 2 &&
    n.octaves === 1 &&
    !n.separateAxes &&
    !n.remapEnabled &&
    n.frequency === 0.5 &&
    n.damping &&
    constant(n.scrollSpeed, 0) &&
    constant(n.positionAmount, 1) &&
    constant(n.rotationAmount, 0) &&
    constant(n.sizeAmount, 0) &&
    plainCurve(n.strength) &&
    n.strength.scalar === 1 &&
    keys(n.strength).length === 2 &&
    keys(n.strength).every(
      (key: Data, index: number) =>
        key.time === index &&
        key.value === 1 - index &&
        key.inSlope === -2 * index &&
        key.outSlope === -2 * index,
    )
  );
}

/** MagnitudeUpdateTpl<0> limits base + animated velocity, then subtracts the
 * animated stream again. ClampVelocityModule::Update uses 1-(1-dampen)^(30*dt). */
export function graveTrailLimitVelocity(
  velocity: THREE.Vector3,
  animated: THREE.Vector3,
  limit: number,
  dampen: number,
  dt: number,
): void {
  if (!Number.isFinite(dt) || dt < 0 || dampen <= 0) return;
  const x = f(f(velocity.x) + f(animated.x)),
    y = f(f(velocity.y) + f(animated.y)),
    z = f(f(velocity.z) + f(animated.z)),
    speed2 = f(f(f(y * y) + f(z * z)) + f(x * x)),
    speed = f(Math.sqrt(speed2)),
    factor = f(1 - f(Math.pow(f(1 - f(dampen)), f(Math.abs(f(dt)) * 30)))),
    next = speed > f(limit) ? f(speed + f(f(f(limit) - Math.abs(speed)) * factor)) : speed;
  const axis = (v: number, a: number) => f(f((speed2 > 1e-30 ? f(v / speed) : 0) * next) - f(a));
  velocity.set(axis(x, animated.x), axis(y, animated.y), axis(z, animated.z));
}

/** Same curl kernel as the validated field profile; only its source strength
 * curve is evaluated here. It is not a new general Noise profile. */
export function graveTrailNoise(
  position: THREE.Vector3,
  module: Data,
  age: number,
  offsets: readonly number[],
  out: THREE.Vector3,
): void {
  if (!module.enabled) {
    out.set(0, 0, 0);
    return;
  }
  const values = [0, 0, 0];
  sourceParticleCurl(
    position.x,
    position.y,
    position.z,
    { ...module, strength: { minMaxState: 0, scalar: f(sourceParticleCurve(module.strength, age, 0)) } },
    offsets,
    values,
  );
  out.set(values[0], values[1], values[2]);
}

export function graveTrailMotion(
  velocity: THREE.Vector3,
  animated: THREE.Vector3,
  source: SourceParticle,
  age: number,
  dt: number,
): void {
  if (!Number.isFinite(dt) || dt < 0) return;
  const module = source.config.ClampVelocityModule;
  graveTrailLimitVelocity(velocity, animated, module.magnitude.scalar, module.dampen, dt);
  const drag = sourceParticleCurve(module.drag, age, 0);
  if (module.drag.scalar !== 0) sourceConstantDrag(velocity, 1, drag, dt, true, true, animated);
}

export interface GraveTrailPoint {
  position: THREE.Vector3;
  time: number;
}

/** TrailModule::Update ring semantics. The oldest point remains an anchor until
 * the SECOND oldest expires; geometry clips that anchor continuously later.
 * Accumulated distance is reset only after the entire trail has expired. */
export class GraveTrailHistory {
  readonly points: GraveTrailPoint[] = [];
  readonly lifetime: number;
  private time = 0;
  private distance = 0;
  constructor(
    readonly spacing: number,
    particleLife: number,
    multiplier: number,
  ) {
    if (
      ![spacing, particleLife, multiplier].every(Number.isFinite) ||
      spacing <= 0 ||
      particleLife <= 0 ||
      multiplier <= 0
    )
      throw new Error('Invalid source trail sampling profile');
    this.lifetime = f(f(multiplier) / f(1 / particleLife));
  }
  clear(): void {
    this.points.length = 0;
    this.distance = 0;
    this.time = 0;
  }
  update(dt: number, position: THREE.Vector3, alive: boolean): void {
    if (!Number.isFinite(f(this.time + f(dt))) || dt < 0 || !position.toArray().every(v => Number.isFinite(f(v))))
      throw new Error('Invalid source trail sample');
    this.time += f(dt);
    while (this.points.length) {
      const anchor = this.points[this.points.length > 1 ? 1 : 0];
      if (this.time - anchor.time <= this.lifetime) break;
      if (this.points.length === 1) this.distance = 0;
      this.points.shift();
    }
    if (!alive) return;
    const last = this.points.at(-1),
      p = new THREE.Vector3(f(position.x), f(position.y), f(position.z));
    const x = f((last?.position.x ?? p.x) - p.x),
      y = f((last?.position.y ?? p.y) - p.y),
      z = f((last?.position.z ?? p.z) - p.z),
      distance2 = f(f(f(x * x) + f(y * y)) + f(z * z));
    if (last && !(distance2 > f(f(this.spacing) * f(this.spacing)))) return;
    if (last) this.distance = f(this.distance + f(Math.sqrt(distance2)));
    this.points.push({ position: p, time: f(this.time) });
  }
  inspect() {
    return {
      time: this.time,
      lifetime: this.lifetime,
      distance: this.distance,
      points: this.points.map((p) => ({ position: p.position.toArray(), time: p.time })),
    };
  }
  /** RenderJobCommon adds the current head and clips the oldest anchor at the
   * lifetime boundary. Dead heads coincide with the newest stored point. */
  renderPoints(head: THREE.Vector3, alive: boolean): THREE.Vector3[] {
    if (!this.points.length) return [];
    const result = [
      (alive ? head : this.points.at(-1)!.position).clone(),
      ...this.points.toReversed().map((p) => p.position.clone()),
    ];
    if (this.points.length > 1) {
      const a = this.points[0],
        b = this.points[1],
        amount = b.time > a.time ? THREE.MathUtils.clamp((this.time - a.time - this.lifetime) / (b.time - a.time), 0, 1) : 0;
      result[result.length - 1].lerp(result[result.length - 2], amount);
    }
    return result;
  }
}

export function supportsGraveTrail(source: SourceParticle): boolean {
  const t = source.config.TrailModule,
    r = source.renderer;
  return (
    supportsGraveTrailMotion(source) &&
    ['x', 'y', 'z'].every((k) => r.m_Pivot[k] === 0 && r.m_Flip[k] === 0) &&
    r.m_AllowRoll &&
    t.colorOverLifetime.minMaxState === 1 &&
    t.colorOverLifetime.maxGradient.m_Mode === 0 &&
    t.colorOverTrail.minMaxState === 0 &&
    ['r', 'g', 'b', 'a'].every((k) => t.colorOverTrail.maxColor[k] === 1)
  );
}
