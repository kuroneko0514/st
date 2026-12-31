/**
 * 3D 摄像机与视差管理器
 * 100% 对齐 MDPro3.CameraManager 原生镜头参数、FOV 自适应算法与决斗动态运镜
 */
import * as THREE from 'three';
import { CameraViewMode } from '../types/camera';
import { CameraSettings } from './CameraSettings';

export class DuelCameraManager {
  private camera: THREE.PerspectiveCamera;
  private viewMode: CameraViewMode = CameraViewMode.MasterDuel3D;

  // 基础位置与目标注视点 (平滑过渡驱动)
  private currentBasePosition = new THREE.Vector3();
  private targetBasePosition = new THREE.Vector3();
  private currentLookAt = new THREE.Vector3();
  private targetLookAt = new THREE.Vector3();

  // 震屏状态 (1:1 移植自 MDPro3.CameraManager.ShakeCamera / DOTween DOShakePosition)
  private disposed = false;
  private shakeTimer = 0;
  private shakeDuration = 0;
  private shakeWaypoints: THREE.Vector2[] = [];
  private shakeStepDuration = 0;
  private shakeLocalOffset = new THREE.Vector2();
  private finalAttackOffset = new THREE.Vector3();
  public setFinalAttackOffset(offset: THREE.Vector3) {
    if (this.disposed) return;
    this.finalAttackOffset.copy(offset);
    this.applyCameraTransform();
  }

  private motion: {
    kind: 'sequence';
    clock: { startTime: number } | { elapsedMs: number };
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    easing: (t: number) => number;
    returnAfter?: { hold: number; duration: number; onArrival?: () => void };
    arrivedAt?: number;
    onComplete?: () => void;
  } | {
    kind: 'battle';
    time: number;
    direct: number;
    high: boolean;
    start: THREE.Vector3;
    look: THREE.Vector3;
  } | null = null;

  /** DuelMessage.Battle camera joins: strike, 0.3 s hold, 0.3 s return. */
  public playCardBattle(direct: number | null, high = false) {
    if (this.disposed) return;
    if (direct === null) {
      if (this.motion?.kind === 'battle') {
        this.motion = null;
        this.currentBasePosition.copy(this.targetBasePosition);
        this.currentLookAt.copy(this.targetLookAt);
      }
      return;
    }
    if (this.viewMode !== CameraViewMode.MasterDuel3D) return;
    this.motion = { kind: 'battle', time: 0, direct, high, start: this.currentBasePosition.clone(), look: this.currentLookAt.clone() };
  }

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.camera.near = CameraSettings.NEAR_CLIP;
    this.camera.far = CameraSettings.FAR_CLIP;
    if (!Number.isFinite(camera.aspect) || camera.aspect <= 0) this.updateAspect(16, 9);
    else camera.updateProjectionMatrix();
    this.resetToDefault(true);
  }

  /**
   * 重置回原版 Master Duel 3D 默认视角
   * 锚定于 (0, 95, -37)，注视 (0, 0, -2.422736)，形成精确原厂 70.0° 俯视角
   */
  public resetToDefault(immediate = false): void {
    if (this.disposed) return;
    this.viewMode = CameraViewMode.MasterDuel3D;
    this.motion = null;
    this.finalAttackOffset.set(0, 0, 0);

    this.targetBasePosition.set(
      CameraSettings.DEFAULT_POS_3D.x,
      CameraSettings.DEFAULT_POS_3D.y,
      CameraSettings.DEFAULT_POS_3D.z,
    );
    this.targetLookAt.set(
      CameraSettings.DEFAULT_TARGET_3D.x,
      CameraSettings.DEFAULT_TARGET_3D.y,
      CameraSettings.DEFAULT_TARGET_3D.z,
    );

    if (immediate) {
      this.currentBasePosition.copy(this.targetBasePosition);
      this.currentLookAt.copy(this.targetLookAt);
      this.shakeLocalOffset.set(0, 0);
      this.shakeTimer = 0;
      this.shakeWaypoints = [];
      this.applyCameraTransform();
    }
  }

  /**
   * 处理屏幕宽高比调整，保持原版自适应 FOV
   */
  public updateAspect(width: number, height: number): void {
    const aspect = width / height;
    if (this.disposed || height <= 0 || !Number.isFinite(aspect) || aspect <= 0) return;
    this.camera.aspect = aspect;
    this.camera.fov = CameraSettings.calculateFov(aspect);
    this.camera.near = CameraSettings.NEAR_CLIP;
    this.camera.far = CameraSettings.FAR_CLIP;
    this.camera.updateProjectionMatrix();
  }

  /**
   * 切换至 3D 沉浸透视视角 (ShiftTo3D)
   */
  public shiftTo3D(): void {
    if (this.disposed) return;
    this.motion = null;
    this.viewMode = CameraViewMode.MasterDuel3D;
    this.targetBasePosition.set(
      CameraSettings.DEFAULT_POS_3D.x,
      CameraSettings.DEFAULT_POS_3D.y,
      CameraSettings.DEFAULT_POS_3D.z,
    );
    this.targetLookAt.set(
      CameraSettings.DEFAULT_TARGET_3D.x,
      CameraSettings.DEFAULT_TARGET_3D.y,
      CameraSettings.DEFAULT_TARGET_3D.z,
    );
  }

  /**
   * 切换至 2D 竞技正交垂直俯视视角 (ShiftTo2D)
   */
  public shiftTo2D(): void {
    if (this.disposed) return;
    this.motion = null;
    this.viewMode = CameraViewMode.Tactical2D;
    this.targetBasePosition.set(
      CameraSettings.DEFAULT_POS_2D.x,
      CameraSettings.DEFAULT_POS_2D.y,
      CameraSettings.DEFAULT_POS_2D.z,
    );
    this.targetLookAt.set(
      CameraSettings.DEFAULT_TARGET_2D.x,
      CameraSettings.DEFAULT_TARGET_2D.y,
      CameraSettings.DEFAULT_TARGET_2D.z,
    );
  }

  public toggleViewMode(): CameraViewMode {
    if (this.viewMode === CameraViewMode.MasterDuel3D) {
      this.shiftTo2D();
    } else {
      this.shiftTo3D();
    }
    return this.viewMode;
  }

  public getViewMode(): CameraViewMode {
    return this.viewMode;
  }

  /**
   * 触发受击或破坏震屏
   * 严格 1:1 对齐 MDPro3.CameraManager.ShakeCamera (DOTween DOShakePosition)
   * 原厂源码：
   * - heavy: Program.instance.camera_.cameraMain.DOShakePosition(0.4f, 5, 100);
   * - light: Program.instance.camera_.cameraMain.DOShakePosition(0.2f, 0.5f, 50);
   * 官方明确说明：Shakes a Camera's localPosition along its relative X Y axes (视口平面相对 X/Y 轴)
   */
  public shake(heavy = false): void {
    if (this.disposed) return;
    const cfg = heavy ? CameraSettings.SHAKE_HEAVY : CameraSettings.SHAKE_LIGHT;
    this.shakeDuration = cfg.duration;
    this.shakeTimer = cfg.duration;

    // 关键点数：按 duration * vibrato 计算，且至少为 4 个震荡采样点
    const totalSteps = Math.max(4, Math.round(cfg.duration * cfg.frequency));
    this.shakeStepDuration = cfg.duration / totalSteps;
    this.shakeWaypoints = [];

    // 起点归零
    this.shakeWaypoints.push(new THREE.Vector2(0, 0));

    // 初始随机发射角 (0 ~ 2*PI)
    let currentAngle = Math.random() * Math.PI * 2;
    const randomnessRad = 90 * (Math.PI / 180); // DOTween 默认 90 度随机扰动

    for (let i = 1; i < totalSteps; i++) {
      // 线性阻尼衰减 (fadeOut = true)
      const decay = 1.0 - i / totalSteps;
      const mag = cfg.intensity * decay;

      // 每次振动反向 (PI) 并叠加 [-randomness/2, +randomness/2] 角度离散偏移
      currentAngle += Math.PI + (Math.random() - 0.5) * randomnessRad;
      this.shakeWaypoints.push(new THREE.Vector2(Math.cos(currentAngle) * mag, Math.sin(currentAngle) * mag));
    }

    // 终点归零
    this.shakeWaypoints.push(new THREE.Vector2(0, 0));
  }

  /**
   * 战术运镜动作 1：攻击突进冲击镜头 (Attack Surge)
   * 对齐 MDPro3.DuelMessage.cs line 1485, 1517:
   * 攻击瞬间向前推进至 Z = -32，命中触发重击震屏，随后回弹回到 Z = -37
   */
  public playAttackSurge(onHit?: () => void): void {
    if (this.viewMode !== CameraViewMode.MasterDuel3D) return;

    this.playFocus('wall', CameraSettings.ATTACK_SURGE_Z, 150, 100, 300, t => Math.sin(t * Math.PI * 0.5), () => {
      this.shake(true);
      onHit?.();
    });
  }

  /**
   * 战术运镜动作 2：卡片查看/墓地/卡组近景聚焦 (Confirm Focus)
   * 对齐 MDPro3.DuelMessage.cs line 2082 (我方推进 Z=-40, 对方推进 Z=-31)
   */
  public playConfirmFocus(side: 'near' | 'far', duration = 1200): void {
    if (this.viewMode !== CameraViewMode.MasterDuel3D) return;

    this.playFocus('duel', side === 'near' ? CameraSettings.CONFIRM_NEAR_Z : CameraSettings.CONFIRM_FAR_Z,
      250, duration, 250, t => 1 - (1 - t) ** 2);
  }

  private playFocus(clock: 'wall' | 'duel', z: number, approach: number, hold: number, retreat: number,
    easing: (t: number) => number, onArrival?: () => void): void {
    if (this.disposed) return;
    const look = this.currentLookAt.clone();
    this.motion = {
      kind: 'sequence',
      clock: clock === 'wall' ? { startTime: performance.now() } : { elapsedMs: 0 },
      duration: approach,
      startPos: this.currentBasePosition.clone(),
      endPos: new THREE.Vector3(0, 95, z),
      startTarget: look,
      endTarget: look,
      easing,
      returnAfter: { hold, duration: retreat, onArrival },
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.currentBasePosition.copy(this.targetBasePosition);
    this.currentLookAt.copy(this.targetLookAt);
    this.motion = null;
    this.shakeTimer = 0;
    this.shakeWaypoints = [];
    this.shakeLocalOffset.set(0, 0);
    this.finalAttackOffset.set(0, 0, 0);
    this.applyCameraTransform();
  }

  /**
   * 战术运镜动作 3：决斗开场运镜 (Duel Start Camera)
   * 对齐 YgomGame.Duel.DuelStartCamera.cs:
   * 从倾斜低空机位快速升起拉伸切入对战场域，仪式感完全复刻
   */
  public playDuelStartIntro(onFinish?: () => void): void {
    if (this.disposed) return;
    this.shiftTo3D();

    const introStartPos = new THREE.Vector3(
      CameraSettings.DUEL_START_POS.x,
      CameraSettings.DUEL_START_POS.y,
      CameraSettings.DUEL_START_POS.z,
    );
    const introStartLook = new THREE.Vector3(0, 0, 10);

    const endPos = new THREE.Vector3(
      CameraSettings.DEFAULT_POS_3D.x,
      CameraSettings.DEFAULT_POS_3D.y,
      CameraSettings.DEFAULT_POS_3D.z,
    );
    const endLook = new THREE.Vector3(
      CameraSettings.DEFAULT_TARGET_3D.x,
      CameraSettings.DEFAULT_TARGET_3D.y,
      CameraSettings.DEFAULT_TARGET_3D.z,
    );

    this.currentBasePosition.copy(introStartPos);
    this.currentLookAt.copy(introStartLook);
    this.applyCameraTransform();

    this.motion = {
      kind: 'sequence',
      clock: { startTime: performance.now() },
      duration: 1600,
      startPos: introStartPos,
      endPos: endPos,
      startTarget: introStartLook,
      endTarget: endLook,
      easing: t => {
        // InOutCubic 顺滑拉升
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      },
      onComplete: () => {
        this.resetToDefault(false);
        onFinish?.();
      },
    };
  }

  /**
   * 每帧更新物理插值、视差与震屏
   */
  public update(deltaTime: number): void {
    if (this.disposed || !Number.isFinite(deltaTime) || deltaTime < 0) return;
    const motion = this.motion;

    // 1. 如果有运镜序列动画，优先由曲线驱动
    if (motion?.kind === 'battle') {
      const b = motion;
      b.time += deltaTime;
      const wind = b.high ? 0.5 : 0.3,
        strike = b.high ? 0.15 : 0.1,
        hit = wind + strike;
      const target = new THREE.Vector3(0, 95, -37 + b.direct * 5),
        rest = new THREE.Vector3(0, 95, -37);
      const ease = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 2;
      if (b.time < wind) this.currentBasePosition.copy(b.start);
      else if (b.time < hit) this.currentBasePosition.lerpVectors(b.start, target, ease((b.time - wind) / strike));
      else if (b.time < hit + 0.3) this.currentBasePosition.copy(target);
      else this.currentBasePosition.lerpVectors(target, rest, ease((b.time - hit - 0.3) / 0.3));
      // The source joins DOMove without rotating the camera.
      this.currentLookAt.copy(b.look).add(this.currentBasePosition).sub(b.start);
      if (b.time >= hit + 0.6) this.motion = null;
    } else if (motion) {
      const elapsed = 'elapsedMs' in motion.clock
        ? (motion.clock.elapsedMs += deltaTime * 1000)
        : Math.max(0, performance.now() - motion.clock.startTime);
      const progress = Math.min(1, elapsed / motion.duration);
      const eased = motion.easing(progress);
      this.currentBasePosition.lerpVectors(motion.startPos, motion.endPos, eased);
      this.currentLookAt.lerpVectors(motion.startTarget, motion.endTarget, eased);

      if (progress >= 1) {
        const retreat = motion.returnAfter;
        if (retreat) {
          if (motion.arrivedAt === undefined) {
            motion.arrivedAt = 'elapsedMs' in motion.clock ? motion.duration : elapsed;
            retreat.onArrival?.();
          }
          const returning = elapsed - motion.arrivedAt - retreat.hold;
          if (returning >= 0 && this.motion === motion) {
            const t = Math.min(1, returning / retreat.duration);
            const ease = 1 - (1 - t) ** 2;
            this.currentBasePosition.lerpVectors(motion.endPos, this.targetBasePosition, ease);
            this.currentLookAt.lerpVectors(motion.endTarget, this.targetLookAt, ease);
            if (t === 1) this.motion = null;
          }
        } else {
          this.motion = null;
          motion.onComplete?.();
        }
      }
    } else {
      // 常态模式下：机位平滑追随目标机位
      const transitionSpeed = Math.min(1, 6.0 * deltaTime);
      this.currentBasePosition.lerp(this.targetBasePosition, transitionSpeed);
      this.currentLookAt.lerp(this.targetLookAt, transitionSpeed);
    }

    // 2. 计算 1:1 DOShakePosition 离散阻尼振荡 (严格对齐 Unity 源码)
    if (this.disposed) return;
    this.shakeLocalOffset.set(0, 0);
    if (this.shakeTimer > 0 && this.shakeWaypoints.length >= 2) {
      this.shakeTimer -= deltaTime;
      const elapsed = Math.max(0, this.shakeDuration - this.shakeTimer);
      const stepIdx = Math.floor(elapsed / this.shakeStepDuration);

      if (stepIdx < this.shakeWaypoints.length - 1) {
        const pA = this.shakeWaypoints[stepIdx];
        const pB = this.shakeWaypoints[stepIdx + 1];
        const subT = (elapsed - stepIdx * this.shakeStepDuration) / this.shakeStepDuration;
        // 余弦平滑插值 (Cosine Interpolation, 保证一阶导数平滑连续，杜绝高频毛刺与画面撕裂)
        const easedT = 0.5 - 0.5 * Math.cos(subT * Math.PI);
        this.shakeLocalOffset.x = pA.x + (pB.x - pA.x) * easedT;
        this.shakeLocalOffset.y = pA.y + (pB.y - pA.y) * easedT;
      } else {
        this.shakeLocalOffset.set(0, 0);
      }

      if (this.shakeTimer <= 0) {
        this.shakeTimer = 0;
        this.shakeLocalOffset.set(0, 0);
        this.shakeWaypoints = [];
      }
    }

    // 3. 应用最终相机变换
    this.applyCameraTransform();
  }

  /**
   * 应用合成后的摄像机矩阵 (机位 + 震动，并注视目标点)
   * 严格 1:1 对齐 Unity 原厂 MDPro3.CameraManager：
   * 1. 常态下机位与观察角度绝对刚性锚定，零鼠标视差浮动，还原端庄稳重的实物决斗场质感
   * 2. 震屏位移仅在相机视野平面 (Screen Local X/Y) 平移，绝不在视线深度 (Z轴) 抽搐
   * 3. 目标点与相机机位同步施加震动位移，保证视线朝向向量绝对平行，旋转角严格为零扰动 (绝不晕船)
   */
  private applyCameraTransform(): void {
    // 1. 基准机位与基准注视点 (严格对齐原厂，无鼠标浮动扰动)
    const basePos = this.currentBasePosition;
    const baseTarget = this.currentLookAt;

    // 2. 提取当前相机视口平面的基向量 (屏幕水平向右 Right, 屏幕垂直向上 Up)
    const forward = new THREE.Vector3().subVectors(baseTarget, basePos).normalize();
    const isVertical = Math.abs(forward.y) > 0.999;
    const upReference = isVertical ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, upReference).normalize();
    const camUp = new THREE.Vector3().crossVectors(right, forward).normalize();

    // 3. 将视口局部震动位移 (local X, local Y) 映射为世界空间位移向量
    const worldShake = new THREE.Vector3()
      .addScaledVector(right, this.shakeLocalOffset.x)
      .addScaledVector(camUp, this.shakeLocalOffset.y);

    // 4. 将位移同时应用到相机位置与观察目标点：
    // (baseTarget + worldShake) - (basePos + worldShake) == baseTarget - basePos
    // 视线向量完全平行，欧拉旋转角 100% 恒定无任何仰俯晃头偏转！
    this.camera.position.copy(basePos).add(worldShake).add(this.finalAttackOffset);
    const finalTarget = baseTarget.clone().add(worldShake).add(this.finalAttackOffset);
    this.camera.lookAt(finalTarget);
  }
}
