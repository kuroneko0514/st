/**
 * MDPro3 决斗场全局自由控制接口 (DuelFieldAPI)
 * 彻底消除双方场地的一一对应与绑定约束，支持单侧完全自由解耦切换。
 * 支持传参：'Mat_005' | 5 | '5' | '火山' (智能解析)
 */
import { FIELD_THEMES, type FieldThemeItem } from './FieldThemes';
import type { DuelScene3D } from '../renderer/DuelScene3D';

export type DuelSide = 'player' | 'opponent' | 'near' | 'far' | 0 | 1;

export interface FieldChangeEvent {
  side: 'player' | 'opponent';
  theme: FieldThemeItem;
}

export class DuelFieldAPI {
  private static instance: DuelFieldAPI;
  private revisions = { player: 0, opponent: 0 };
  private scene: DuelScene3D | null = null;
  private listeners: Set<(event: FieldChangeEvent) => void> = new Set();

  public static getInstance(): DuelFieldAPI {
    if (!this.instance) {
      this.instance = new DuelFieldAPI();
      if (typeof window !== 'undefined') {
        (window as any).DuelField = this.instance;
      }
    }
    return this.instance;
  }

  /**
   * 绑定底层 3D 渲染场景实例
   */
  public registerScene(scene: DuelScene3D): void {
    if (this.scene !== scene) {
      this.revisions.player++;
      this.revisions.opponent++;
    }
    this.scene = scene;
  }

  public unregisterScene(scene: DuelScene3D): void {
    if (this.scene === scene) this.scene = null;
  }

  /**
   * 智能解析场地主题标识 (支持 ID、数字编号、中文名称)
   * 例: 'Mat_005', 5, '5', '005', '火山' -> 均能精准命中 'Mat_005'
   */
  public resolveTheme(input: string | number): FieldThemeItem {
    if (typeof input === 'number') {
      const padded = `Mat_${String(input).padStart(3, '0')}`;
      const found = FIELD_THEMES.find(t => t.id === padded);
      if (found) return found;
    }

    const str = String(input).trim();
    // 1. 精确匹配 ID
    const byId = FIELD_THEMES.find(t => t.id.toLowerCase() === str.toLowerCase());
    if (byId) return byId;

    // 2. 匹配纯数字字符串
    if (/^\d+$/.test(str)) {
      const padded = `Mat_${str.padStart(3, '0')}`;
      const found = FIELD_THEMES.find(t => t.id === padded);
      if (found) return found;
    }

    // 3. 匹配中文名称 (精确或包含)
    const byExactName = FIELD_THEMES.find(t => t.name === str);
    if (byExactName) return byExactName;

    const byIncludesName = FIELD_THEMES.find(t => t.name.includes(str) || str.includes(t.name));
    if (byIncludesName) return byIncludesName;

    // 4. 无法命中时兜底 Mat_001
    console.warn(`[DuelFieldAPI] Unknown theme "${input}", fallback to Mat_001 (森林)`);
    return FIELD_THEMES[0];
  }

  /**
   * 归一化阵营方位
   */
  private normalizeSide(side: DuelSide): 'player' | 'opponent' {
    if (side === 'player' || side === 'near' || side === 0) {
      return 'player';
    }
    return 'opponent';
  }

  /**
   * 单独自由切换我方场地 (Player / Near)
   * 无论对方是何种场地，绝不发生联动与约束
   */
  public async setPlayerField(theme: string | number): Promise<FieldThemeItem> {
    return this.setField('player', theme);
  }

  /**
   * 单独自由切换对方场地 (Opponent / Far)
   * 无论我方是何种场地，绝不发生联动与约束
   */
  public async setOpponentField(theme: string | number): Promise<FieldThemeItem> {
    return this.setField('opponent', theme);
  }

  /**
   * 通用单侧自由切换主接口
   * @param side 阵营 ('player' | 'opponent' | 'near' | 'far' | 0 | 1)
   * @param theme 场地 ('Mat_005' | 5 | '火山')
   */
  public async setField(side: DuelSide, theme: string | number): Promise<FieldThemeItem> {
    const normSide = this.normalizeSide(side);
    const targetTheme = this.resolveTheme(theme);

    const scene = this.scene;
    if (!scene) {
      console.warn('[DuelFieldAPI] Scene not registered yet.');
      return this.getField(normSide);
    }

    const revision = ++this.revisions[normSide];
    const current = () => this.scene === scene && revision === this.revisions[normSide];
    let result;
    try {
      result = await (normSide === 'player'
        ? scene.setNearFieldTheme(targetTheme.id)
        : scene.setFarFieldTheme(targetTheme.id));
    } catch (error) {
      if (!current()) return this.getField(normSide);
      throw error;
    }
    if (!current() || result.status === 'superseded') return this.getField(normSide);
    if (result.status === 'failed') throw result.error;
    if (!scene.isFieldThemeRequestCurrent(normSide === 'player' ? 'near' : 'far', result.request))
      return this.getField(normSide);

    this.notifyListeners({ side: normSide, theme: targetTheme });
    return targetTheme;
  }

  /**
   * 获取指定侧当前生效的场地
   */
  public getField(side: DuelSide): FieldThemeItem {
    const normSide = this.normalizeSide(side);
    if (!this.scene) {
      return FIELD_THEMES[0];
    }
    const themes = this.scene.getCurrentThemes();
    const currentId = normSide === 'player' ? themes.near : themes.far;
    return this.resolveTheme(currentId);
  }

  public getPlayerField(): FieldThemeItem {
    return this.getField('player');
  }

  public getOpponentField(): FieldThemeItem {
    return this.getField('opponent');
  }

  /**
   * 获取全量可用场地列表
   */
  public getAvailableThemes(): FieldThemeItem[] {
    return [...FIELD_THEMES];
  }

  public getScene(): DuelScene3D | null {
    return this.scene;
  }

  /**
   * 触发战斗伤害 (扣血)
   */
  public damage(side: DuelSide, value: number, finalLife: number): void {
    const playerIdx = this.normalizeSide(side) === 'player' ? 0 : 1;
    this.scene?.damage(playerIdx, value, finalLife);
  }

  /**
   * 触发生命回复
   */
  public recover(side: DuelSide, finalLife: number): void {
    const playerIdx = this.normalizeSide(side) === 'player' ? 0 : 1;
    this.scene?.recover(playerIdx, finalLife);
  }

  /**
   * 触发生命设值
   */
  public lpUpdate(side: DuelSide, finalLife: number): void {
    const playerIdx = this.normalizeSide(side) === 'player' ? 0 : 1;
    this.scene?.lpUpdate(playerIdx, finalLife);
  }

  /**
   * 触发我方败北
   */
  public heroLose(): void {
    this.scene?.heroLose();
  }

  /**
   * 触发对方败北
   */
  public rivalLose(): void {
    this.scene?.rivalLose();
  }

  /**
   * 触发平局
   */
  public draw(): void {
    this.scene?.draw();
  }

  /**
   * 触发地表点击互动
   */
  public tapField(side: DuelSide): boolean {
    const playerIdx = this.normalizeSide(side) === 'player' ? 0 : 1;
    return this.scene?.tapField(playerIdx) ?? false;
  }

  /**
   * 监听场地切换事件 (UI 响应式同步)
   */
  public onFieldChanged(callback: (event: FieldChangeEvent) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  private notifyListeners(event: FieldChangeEvent): void {
    this.listeners.forEach(cb => {
      try {
        cb(event);
      } catch (err) {
        console.error('[DuelFieldAPI] Listener error:', err);
      }
    });
  }
}

// 自动导出单例
export const duelFieldAPI = DuelFieldAPI.getInstance();
