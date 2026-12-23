/**
 * 决斗台全区域几何空间坐标与锚点体系
 * 100% 对齐 Master Duel 官方 3D 棋盘布局与比例 (规范第十二章真理矩阵)
 */
import { PlayerType, type ZoneCoord, ZoneType } from '../types/duel';

export class FieldZones {
  // 卡格几何标准尺寸 (基于标准卡片比例 59:86)
  public static readonly CARD_WIDTH = 6.4;
  public static readonly CARD_HEIGHT = 9.3;
  // 主要怪兽格与魔陷格严格横向间距 (ΔX = 8.6f)
  public static readonly ZONE_GAP_X = 8.6;

  // 各层排距与高度 (严格对齐 GameCard.cs 反编译真理数据)
  public static readonly NEAR_MONSTER_Y = 0.2;
  public static readonly NEAR_MONSTER_Z = -9.48;

  public static readonly NEAR_SPELL_Y = 0.2;
  public static readonly NEAR_SPELL_Z = -18.0;

  public static readonly FAR_MONSTER_Y = 0.2;
  public static readonly FAR_MONSTER_Z = 9.51;

  public static readonly FAR_SPELL_Y = 0.2;
  public static readonly FAR_SPELL_Z = 18.0;

  public static readonly EX_MONSTER_Y = 0.2;
  public static readonly EX_MONSTER_Z = 0.0;

  /**
   * 生成决斗场全部 32 个核心功能格子的 3D 空间坐标表
   * 采用游戏王正规中心对称布局 (机位 Z=-37 看向 +Z: +X为屏幕左侧，-X为屏幕右侧)
   */
  public static getAllZones(): ZoneCoord[] {
    const zones: ZoneCoord[] = [];

    // 1. 我方近景 (Player Near)
    // 5个主要怪兽格 (M1在左 -17.2 ~ M5在右 +17.2, Y = 0.2, Z = -9.48)
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * this.ZONE_GAP_X;
      zones.push({
        id: `near_monster_${i}`,
        player: PlayerType.Near,
        type: ZoneType.Monster,
        index: i,
        position: { x, y: this.NEAR_MONSTER_Y, z: this.NEAR_MONSTER_Z },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: `M${i + 1}`,
        highlightColor: '#f59e0b', // 金色
      });
    }

    // 5个魔陷与灵摆格 (P-L在左 -17.2 ~ P-R在右 +17.2, Y = 0.2, Z = -18.0)
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * this.ZONE_GAP_X;
      zones.push({
        id: `near_spell_${i}`,
        player: PlayerType.Near,
        type: i === 0 ? ZoneType.PendulumL : i === 4 ? ZoneType.PendulumR : ZoneType.SpellTrap,
        index: i,
        position: { x, y: this.NEAR_SPELL_Y, z: this.NEAR_SPELL_Z },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: i === 0 ? 'P-L' : i === 4 ? 'P-R' : `S${i + 1}`,
        highlightColor: '#10b981', // 翡翠绿
      });
    }

    // 我方侧翼 (严格对齐 GameCard.GetCardPosition 真实标准):
    // 左侧 (-X): 额外卡组(-26.6, 1.5, -23.5), 场地魔法格(-25.0, 0.1, -10.0)
    // 右侧 (+X): 主卡组(+26.6, 1.5, -23.5), 墓地(+25.74, 5.0, -14.26), 除外(+27.58, 5.0, -8.02)
    zones.push(
      {
        id: 'near_field_spell',
        player: PlayerType.Near,
        type: ZoneType.FieldSpell,
        index: 0,
        position: { x: -25.0, y: 0.1, z: -10.0 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Field',
        highlightColor: '#06b6d4',
      },
      {
        id: 'near_extra_deck',
        player: PlayerType.Near,
        type: ZoneType.ExtraDeck,
        index: 0,
        position: { x: -26.6, y: 1.5, z: -23.5 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Extra',
        highlightColor: '#8b5cf6',
      },
      {
        id: 'near_graveyard',
        player: PlayerType.Near,
        type: ZoneType.Graveyard,
        index: 0,
        position: { x: 25.74, y: 5.0, z: -14.26 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Grave',
        highlightColor: '#6366f1',
      },
      {
        id: 'near_banished',
        player: PlayerType.Near,
        type: ZoneType.Banished,
        index: 0,
        position: { x: 27.58, y: 5.0, z: -8.02 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Banish',
        highlightColor: '#ec4899',
      },
      {
        id: 'near_main_deck',
        player: PlayerType.Near,
        type: ZoneType.MainDeck,
        index: 0,
        position: { x: 26.6, y: 1.5, z: -23.5 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Deck',
        highlightColor: '#d97706',
      },
    );

    // 2. 双方中立额外怪兽区 (Extra Monster Zones)
    // 左侧 EX_L: (-8.6, 0.2, 0.0), 右侧 EX_R: (+8.6, 0.2, 0.0)
    zones.push({
      id: 'ex_monster_left',
      player: PlayerType.Near,
      type: ZoneType.ExtraMonster,
      index: 0,
      position: { x: -this.ZONE_GAP_X, y: this.EX_MONSTER_Y, z: this.EX_MONSTER_Z },
      size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
      label: 'EX-L',
      highlightColor: '#3b82f6', // 经典深蓝
    });
    zones.push({
      id: 'ex_monster_right',
      player: PlayerType.Near,
      type: ZoneType.ExtraMonster,
      index: 1,
      position: { x: this.ZONE_GAP_X, y: this.EX_MONSTER_Y, z: this.EX_MONSTER_Z },
      size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
      label: 'EX-R',
      highlightColor: '#3b82f6',
    });

    // 3. 对方远景 (Player Far - 180度严格中心对称排布)
    // 对方M1位于视口右侧 +17.2 ~ 对方M5位于视口左侧 -17.2
    for (let i = 0; i < 5; i++) {
      const x = (2 - i) * this.ZONE_GAP_X;
      zones.push({
        id: `far_monster_${i}`,
        player: PlayerType.Far,
        type: ZoneType.Monster,
        index: i,
        position: { x, y: this.FAR_MONSTER_Y, z: this.FAR_MONSTER_Z },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: `M${i + 1}`,
        highlightColor: '#ef4444',
      });
    }

    for (let i = 0; i < 5; i++) {
      const x = (2 - i) * this.ZONE_GAP_X;
      zones.push({
        id: `far_spell_${i}`,
        player: PlayerType.Far,
        type: i === 0 ? ZoneType.PendulumL : i === 4 ? ZoneType.PendulumR : ZoneType.SpellTrap,
        index: i,
        position: { x, y: this.FAR_SPELL_Y, z: this.FAR_SPELL_Z },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: `S${i + 1}`,
        highlightColor: '#ec4899',
      });
    }

    // 对方侧翼 (与我方中心对称)
    // 对方主卡组位于左上方 (-26.6, 1.5, 23.5)
    // 对方额外卡组位于右上方 (+26.6, 1.5, 23.5)
    // 对方场地位于右上方 (+25.0, 0.1, 10.0)
    zones.push(
      {
        id: 'far_field_spell',
        player: PlayerType.Far,
        type: ZoneType.FieldSpell,
        index: 0,
        position: { x: 25.0, y: 0.1, z: 10.0 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Field',
      },
      {
        id: 'far_extra_deck',
        player: PlayerType.Far,
        type: ZoneType.ExtraDeck,
        index: 0,
        position: { x: 26.6, y: 1.5, z: 23.5 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Extra',
      },
      {
        id: 'far_graveyard',
        player: PlayerType.Far,
        type: ZoneType.Graveyard,
        index: 0,
        position: { x: -25.74, y: 5.0, z: 14.26 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Grave',
      },
      {
        id: 'far_banished',
        player: PlayerType.Far,
        type: ZoneType.Banished,
        index: 0,
        position: { x: -27.58, y: 5.0, z: 8.02 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Banish',
      },
      {
        id: 'far_main_deck',
        player: PlayerType.Far,
        type: ZoneType.MainDeck,
        index: 0,
        position: { x: -26.6, y: 1.5, z: 23.5 },
        size: { width: this.CARD_WIDTH, height: this.CARD_HEIGHT },
        label: 'Deck',
      },
    );

    return zones;
  }
}
