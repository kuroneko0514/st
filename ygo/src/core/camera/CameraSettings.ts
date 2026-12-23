/**
 * 原游戏 MDPro3.CameraManager 原始常量与数学定义
 * 100% 逆向还原自 MDPro3-source / Assembly-CSharp.dll
 */
import type { ShakeConfig } from '../types/camera';

export class CameraSettings {
  // 原游戏 MDPro3.CameraManager.mainCameraDefaultPosition
  public static readonly DEFAULT_POS_3D = { x: 0, y: 95, z: -37 };

  // 严格对齐 70 度俯视角之注视目标 (95 / tan(70°) ≈ 34.57726 -> z = -37 + 34.57726 = -2.42274)
  public static readonly DEFAULT_TARGET_3D = { x: 0, y: 0, z: -2.422736 };

  // 原游戏 MDPro3.CameraManager.mainCameraDefaultAngle (欧拉角：X轴俯视 70 度)
  public static readonly DEFAULT_ROT_3D = { x: 70 * (Math.PI / 180), y: 0, z: 0 };

  // 2D 竞技正交俯视机位 (正对中心 (0, 0, 0)，90 度纯垂直无畸变俯视)
  public static readonly DEFAULT_POS_2D = { x: 0, y: 115, z: 0 };
  public static readonly DEFAULT_TARGET_2D = { x: 0, y: 0, z: 0 };

  // 剪裁面参数 (100% 对齐 Main.unity: near=0.3, far=1000)
  public static readonly NEAR_CLIP = 0.3;
  public static readonly FAR_CLIP = 1000.0;

  // FOV 自适应范围 (对齐 Tools.GetScreenAspectRatio & Mathf.InverseLerp)
  public static readonly MIN_ASPECT = 16 / 9; // 1.7777778
  public static readonly MAX_ASPECT = 32 / 9; // 3.5555556
  public static readonly FOV_MIN = 30.0;
  public static readonly FOV_MAX = 33.0;

  // 原版战术运镜机位 (对齐 MDPro3.DuelMessage.cs)
  public static readonly ATTACK_SURGE_Z = -32.0;    // 攻击冲刺位置 (Z: -37 -> -32)
  public static readonly CONFIRM_NEAR_Z = -40.0;   // 我方确认卡片/墓地推进位置
  public static readonly CONFIRM_FAR_Z = -31.0;    // 对方确认推进位置
  public static readonly DUEL_START_POS = { x: 0, y: 45, z: -65 }; // 开场运镜起点

  // 震屏参数严格 1:1 对齐 MDPro3.CameraManager.ShakeCamera (DOTween DOShakePosition)
  // heavy: Program.instance.camera_.cameraMain.DOShakePosition(0.4f, 5, 100)
  public static readonly SHAKE_HEAVY: ShakeConfig = {
    intensity: 5.0,
    duration: 0.4,
    frequency: 100,
  };

  // light: Program.instance.camera_.cameraMain.DOShakePosition(0.2f, 0.5f, 50)
  public static readonly SHAKE_LIGHT: ShakeConfig = {
    intensity: 0.5,
    duration: 0.2,
    frequency: 50,
  };

  /**
   * 1:1 移植自 MDPro3.CameraManager.ChangeCameraFOV
   */
  public static calculateFov(aspectRatio: number): number {
    if (!Number.isFinite(aspectRatio) || aspectRatio <= this.MIN_ASPECT) {
      return this.FOV_MIN;
    }
    const t = Math.min(1, Math.max(0, (aspectRatio - this.MIN_ASPECT) / (this.MAX_ASPECT - this.MIN_ASPECT)));
    return this.FOV_MIN + (this.FOV_MAX - this.FOV_MIN) * t;
  }
}
