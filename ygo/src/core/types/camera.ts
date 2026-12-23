/**
 * 3D 摄像机与视差配置类型
 * 严格对齐 MDPro3.CameraManager & YgomGame.Duel.MainCameraOrganizer
 */

export enum CameraViewMode {
  MasterDuel3D = '3d', // Master Duel 原生 3D 俯瞰透视视角
  Tactical2D = '2d',   // 竞技平面正交俯视视角
}

export type CameraActionType = 'none' | 'attack' | 'confirmNear' | 'confirmFar' | 'duelStart';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface EulerAngle {
  x: number; // 俯仰角 (Pitch)
  y: number; // 偏航角 (Yaw)
  z: number; // 翻滚角 (Roll)
}

export interface ViewInfo {
  label: string;
  position: Vector3D;
  angle: EulerAngle;
  fieldOfView: number;
  nearClip: number;
  farClip: number;
}

export interface ShakeConfig {
  intensity: number;  // 震动幅度 (振幅)
  duration: number;   // 持续时间 (秒)
  frequency: number;  // 振动频率
}

export interface ParallaxState {
  targetPitchOffset: number; // 鼠标产生的微俯仰偏移
  targetYawOffset: number;   // 鼠标产生的微偏航偏移
  currentPitchOffset: number;
  currentYawOffset: number;
  damping: number;           // 阻尼系数 (0~1)
  maxPitchAngle: number;     // 最大倾斜角 (如 ±4 度)
  maxYawAngle: number;       // 最大转角 (如 ±5 度)
}
