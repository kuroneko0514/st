/**
 * 决斗场区域与格子枚举定义
 * 对齐 YgomGame.Duel.SharedDefinition 与 DuelFieldBase
 */

export enum PlayerType {
  Near = 0, // 我方（近端玩家）
  Far = 1,  // 对方（远端玩家）
}

export enum ZoneType {
  Monster = 'monster',       // 主要怪兽区 (0~4)
  ExtraMonster = 'ex_monster', // 额外怪兽区 (0~1)
  SpellTrap = 'spell_trap',   // 魔法陷阱区 (0~4)
  FieldSpell = 'field_spell', // 场地魔法区
  Graveyard = 'graveyard',   // 墓地
  Banished = 'banished',     // 除外区
  MainDeck = 'main_deck',     // 主卡组
  ExtraDeck = 'extra_deck',   // 额外卡组
  PendulumL = 'pendulum_l',   // 灵摆左刻度 (魔陷 0)
  PendulumR = 'pendulum_r',   // 灵摆右刻度 (魔陷 4)
}

export interface ZoneCoord {
  id: string;
  player: PlayerType;
  type: ZoneType;
  index: number; // 在同类区域中的序号 0~4
  position: { x: number; y: number; z: number }; // 3D 绝对空间坐标
  size: { width: number; height: number; depth?: number }; // 格子物理尺寸
  label: string;
  highlightColor?: string;
  isHovered?: boolean;
  isSelectable?: boolean;
}

export type DuelPhase = 'DP' | 'SP' | 'M1' | 'BP' | 'M2' | 'EP';

export interface DuelFieldState {
  currentPhase: DuelPhase;
  turnPlayer: PlayerType;
  hoveredZoneId: string | null;
  selectedZoneId: string | null;
  selectableZones: string[];
}
