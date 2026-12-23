import { resourceObjectURL } from '../resources/ResourceLoader';
import { assetURL } from "../resources/ResourceConfig";
/**
 * Master Duel / MDPro3 决斗场战损与生命周期状态机总编排引擎 (FieldOrchestrator)
 * 严格 1:1 还原 MDPro3 原作者 C# 源码：
 * - Assets/Scripts/MDPro3/Duel/BG/DuelBGManager.cs
 * - Assets/Scripts/MasterDuel/YgomGame/Bg/BgEffectManager.cs
 * - Assets/Scripts/MDPro3/Duel/Message/DuelMessage.cs
 */

export type DuelSide = 'player' | 'opponent'; // player = 0 (near), opponent = 1 (far)
export type DuelResult = 'win' | 'lose' | 'draw';

export interface FieldOrchestratorOptions {
  nearTheme?: string;
  farTheme?: string;
  field0Theme?: string;
  field1Theme?: string;
  lpLimit?: number;
  initialLp0?: number;
  initialLp1?: number;
  audioBasePath?: string;
  onCameraShake?: (heavy: boolean) => void;
  onClimaxBgm?: () => void;
  onBulletTime?: (durationSeconds: number, timeScale: number) => void;
  onExplosionEffect?: (side: DuelSide) => void;
  onMateAction?: (side: DuelSide, action: 'GetDamage' | 'Defeat' | 'Victory') => void;
  onPlaySound?: (soundName: string, volume?: number) => void;
}

export interface TransitionEvent {
  side: DuelSide;
  trigger: string;
  fromPhase: number;
  toPhase: number;
  seLabel?: string;
}

export class FieldOrchestrator {
  public nearTheme: string = 'Mat_001';
  public farTheme: string = 'Mat_001';
  private audioBasePath: string = assetURL('audio/se_field');

  // 核心状态机变量 (严格对齐 DuelBGManager.cs#L94-L96)
  public bgPhase0: number = 0; // 近端 (player 0 / near)
  public bgPhase1: number = 0; // 远端 (opponent 1 / far)
  public lpLimit: number = 8000;
  public life0: number = 8000;
  public life1: number = 8000;

  // 地表点击防抖时间戳 (对齐 DuelBGManager.cs#L102-L104)
  private field0TapTime: number = 0;
  private field1TapTime: number = 0;

  // 事件回调列表 (供渲染器/动画播放器订阅)
  public onPhaseTransition?: (event: TransitionEvent) => void | Promise<void>;
  public onGeneralDamageShake?: (side: DuelSide) => void;
  public onCrossSideShake?: (oppositeSide: DuelSide, trigger: string) => void;
  public onPeripheralTrigger?: (side: DuelSide, entity: 'grave' | 'stand', trigger: string) => void;

  // 外部注入的视觉与音频回调
  public onCameraShake?: (heavy: boolean) => void;
  public onClimaxBgm?: () => void;
  public onBulletTime?: (durationSeconds: number, timeScale: number) => void;
  public onExplosionEffect?: (side: DuelSide) => void;
  public onMateAction?: (side: DuelSide, action: 'GetDamage' | 'Defeat' | 'Victory') => void;
  public onPlaySound?: (soundName: string, volume?: number) => void;
  public onTapRequest?: (side: DuelSide) => boolean;
  public onInitialize?: () => void;

  // 记录所有触发的事件 (供测试与断言校验)
  public recordedEvents: string[] = [];
  public recordedAudio: string[] = [];

  constructor(options: FieldOrchestratorOptions = {}) {
    if (options.nearTheme || options.field0Theme) {
      this.nearTheme = options.nearTheme || options.field0Theme!;
    }
    if (options.farTheme || options.field1Theme) {
      this.farTheme = options.farTheme || options.field1Theme!;
    }
    if (options.lpLimit) this.lpLimit = options.lpLimit;
    if (options.initialLp0 !== undefined) this.life0 = options.initialLp0;
    if (options.initialLp1 !== undefined) this.life1 = options.initialLp1;
    if (options.audioBasePath) this.audioBasePath = options.audioBasePath;
    this.onCameraShake = options.onCameraShake;
    this.onClimaxBgm = options.onClimaxBgm;
    this.onBulletTime = options.onBulletTime;
    this.onExplosionEffect = options.onExplosionEffect;
    this.onMateAction = options.onMateAction;
    this.onPlaySound = options.onPlaySound;
  }

  // 兼容别名
  public get field0Theme(): string {
    return this.nearTheme;
  }
  public set field0Theme(val: string) {
    this.nearTheme = val;
  }

  public get field1Theme(): string {
    return this.farTheme;
  }
  public set field1Theme(val: string) {
    this.farTheme = val;
  }

  /**
   * 设置当前半场款式主题
   */
  public setThemes(nearTheme: string, farTheme: string): void {
    this.nearTheme = nearTheme;
    this.farTheme = farTheme;
  }

  /**
   * 开局初始化 (对齐 DuelBGManager.cs#BackgroundFieldInitialize)
   */
  public initializeDuel(lpLimit: number = 8000, initialLife0: number = 8000, initialLife1: number = 8000): void {
    this.lpLimit = lpLimit;
    this.life0 = initialLife0;
    this.life1 = initialLife1;
    this.field0TapTime = this.field1TapTime = -Infinity;
    this.onInitialize?.();

    // 唤醒阶段 1 (StartToPhase1)
    this.bgPhase0 = 1;
    this.bgPhase1 = 1;

    this.dispatchTrigger('player', 'StartToPhase1', 0, 1);
    this.dispatchTrigger('opponent', 'StartToPhase1', 0, 1);

    // 墓地同步接收 StartToPhase1，伴侣台在原版 C# 中完全不接收
    this.onPeripheralTrigger?.('player', 'grave', 'StartToPhase1');
    this.onPeripheralTrigger?.('opponent', 'grave', 'StartToPhase1');

    // 若属于残局 (Puzzle) 初始血量低，单帧瞬时击穿跃迁，但携带 isInitial 抑制随从挨打
    if (this.life0 < this.lpLimit) {
      this.updateBgEffects(0, true);
    }
    if (this.life1 < this.lpLimit) {
      this.updateBgEffects(1, true);
    }
  }

  /**
   * 玩家受到伤害 (对齐 DuelMessage.cs#GameMessage_Damage & GameMessage_PayLpCost)
   */
  public onPlayerDamaged(defender: 0 | 1, _amount: number, newLp: number): void {
    if (defender === 0) {
      this.life0 = newLp;
    } else {
      this.life1 = newLp;
    }

    // 1:1 对齐原厂 DuelMessage.cs#GameMessage_Damage (Line 1567)：扣血必定播放受击音效 SE_COST_DAMAGE
    this.playSe('SE_COST_DAMAGE', 1.0);

    // 最后一击致死减血 (FinishDamageEffect)
    if (this.life0 <= 0 || this.life1 <= 0) {
      this.finishDamageEffect(defender);
    }

    // 推动战损状态机
    this.updateBgEffects(defender, false);
  }

  public Damage(defender: 0 | 1, amount: number, newLp: number): void {
    this.onPlayerDamaged(defender, amount, newLp);
  }

  /**
   * 生命值回复 (对齐 DuelMessage.cs#GameMessage_Recover)
   * 严格遵循战损单调不减：仅刷新数值，绝不回调 updateBgEffects
   */
  public onRecover(player: 0 | 1, _amount: number, newLp: number): void {
    if (player === 0) {
      this.life0 = newLp;
    } else {
      this.life1 = newLp;
    }
    // 战损不可逆：回血不调用 updateBgEffects
  }

  public Recover(player: 0 | 1, newLp: number, amount: number = 0): void {
    this.onRecover(player, amount, newLp);
  }

  /**
   * 生命值直接重设 (对齐 DuelMessage.cs#GameMessage_LpUpdate)
   * 无论增减均调用 updateBgEffects：虽不退相，但会触发一次受创晃动 (100% 还原原版特性)
   */
  public onLpUpdate(player: 0 | 1, newLp: number): void {
    if (newLp < (player === 0 ? this.life0 : this.life1)) this.playSe('SE_COST_DAMAGE', 1);
    if (player === 0) {
      this.life0 = newLp;
    } else {
      this.life1 = newLp;
    }
    if (this.life0 <= 0 || this.life1 <= 0) this.finishDamageEffect(player);
    this.updateBgEffects(player, false);
  }

  public LpUpdate(player: 0 | 1, newLp: number): void {
    this.onLpUpdate(player, newLp);
  }

  public BackgroundFieldInitialize(
    lpLimit: number = 8000,
    initialLife0: number = 8000,
    initialLife1: number = 8000,
  ): void {
    this.initializeDuel(lpLimit, initialLife0, initialLife1);
  }

  /**
   * 核心战损流转 (严格 1:1 对齐原作者 DuelBGManager.cs#UpdateBgEffects)
   */
  public updateBgEffects(player: 0 | 1, first: boolean = false): void {
    const side: DuelSide = player === 0 ? 'player' : 'opponent';
    const matName = player === 0 ? this.nearTheme : this.farTheme;
    const matId = this.extractMatId(matName);

    // 1. 无条件派发 PhaseToDamagePhaseAll (主地垫受创微晃)
    this.recordEvent(`${side}:PhaseToDamagePhaseAll`);
    this.onGeneralDamageShake?.(side);
    this.onCameraShake?.(false);

    // 2. 随从伴侣受惊动作 (first: true 开局残局模式时抑制)
    if (!first) {
      this.recordEvent(`${side}:Mate:GetDamage`);
      this.onMateAction?.(side, 'GetDamage');
    }

    // 3. 连续 if 瀑布判定 (无 else，瞬间大伤害单帧击穿)
    if (player === 0) {
      // 阈值 75%
      if (this.bgPhase0 === 1 && this.life0 < this.lpLimit * 0.75) {
        this.bgPhase0++;
        const se = `SE_FIELD_MAT${matId}_PHASE1_P`;
        this.dispatchTransition('player', 'DamagePhase1ToPhase2', 1, 2, se);
        this.dispatchCrossSide('opponent', 'OtherSideDamagePhase1ToPhase2');
        this.onPeripheralTrigger?.('player', 'grave', 'DamagePhase1ToPhase2');
        this.onPeripheralTrigger?.('player', 'stand', 'DamagePhase1ToPhase2');
      }

      // 阈值 50%
      if (this.bgPhase0 === 2 && this.life0 < this.lpLimit * 0.5) {
        this.bgPhase0++;
        const se = `SE_FIELD_MAT${matId}_PHASE2_P`;
        this.dispatchTransition('player', 'DamagePhase2ToPhase3', 2, 3, se);
        this.dispatchCrossSide('opponent', 'OtherSideDamagePhase2ToPhase3');
        this.onPeripheralTrigger?.('player', 'grave', 'DamagePhase2ToPhase3');
        this.onPeripheralTrigger?.('player', 'stand', 'DamagePhase2ToPhase3');
      }

      // 阈值 25% (触发 Floor Swap 与 Climax BGM)
      if (this.bgPhase0 === 3 && this.life0 < this.lpLimit * 0.25) {
        this.bgPhase0++;
        const se = `SE_FIELD_MAT${matId}_PHASE3_P`;
        this.dispatchTransition('player', 'DamagePhase3ToPhase4', 3, 4, se);
        this.dispatchCrossSide('opponent', 'OtherSideDamagePhase3ToPhase4');
        this.onPeripheralTrigger?.('player', 'grave', 'DamagePhase3ToPhase4');
        this.onPeripheralTrigger?.('player', 'stand', 'DamagePhase3ToPhase4');

        // 立即唤醒高潮 BGM (严格由 25% 门禁触发)
        this.recordEvent('Audio:PlayBgmClimax');
        this.onClimaxBgm?.();
      }
    } else {
      // 远端 (opponent / player 1) - 原版局中受损音效统一拼接 _P 后缀！
      if (this.bgPhase1 === 1 && this.life1 < this.lpLimit * 0.75) {
        this.bgPhase1++;
        const se = `SE_FIELD_MAT${matId}_PHASE1_P`;
        this.dispatchTransition('opponent', 'DamagePhase1ToPhase2', 1, 2, se);
        this.dispatchCrossSide('player', 'OtherSideDamagePhase1ToPhase2');
        this.onPeripheralTrigger?.('opponent', 'grave', 'DamagePhase1ToPhase2');
        this.onPeripheralTrigger?.('opponent', 'stand', 'DamagePhase1ToPhase2');
      }

      if (this.bgPhase1 === 2 && this.life1 < this.lpLimit * 0.5) {
        this.bgPhase1++;
        const se = `SE_FIELD_MAT${matId}_PHASE2_P`;
        this.dispatchTransition('opponent', 'DamagePhase2ToPhase3', 2, 3, se);
        this.dispatchCrossSide('player', 'OtherSideDamagePhase2ToPhase3');
        this.onPeripheralTrigger?.('opponent', 'grave', 'DamagePhase2ToPhase3');
        this.onPeripheralTrigger?.('opponent', 'stand', 'DamagePhase2ToPhase3');
      }

      if (this.bgPhase1 === 3 && this.life1 < this.lpLimit * 0.25) {
        this.bgPhase1++;
        const se = `SE_FIELD_MAT${matId}_PHASE3_P`;
        this.dispatchTransition('opponent', 'DamagePhase3ToPhase4', 3, 4, se);
        this.dispatchCrossSide('player', 'OtherSideDamagePhase3ToPhase4');
        this.onPeripheralTrigger?.('opponent', 'grave', 'DamagePhase3ToPhase4');
        this.onPeripheralTrigger?.('opponent', 'stand', 'DamagePhase3ToPhase4');

        this.recordEvent('Audio:PlayBgmClimax');
        this.onClimaxBgm?.();
      }
    }
  }

  /**
   * 终局绝杀爆灭演出 (对齐 DuelBGManager.cs#FinishDamageEffect)
   */
  public finishDamageEffect(defender: 0 | 1): void {
    const side: DuelSide = defender === 0 ? 'player' : 'opponent';
    this.recordEvent(`FinishDamageEffect:${side}`);

    // DOTween uses 0.85 scaled seconds (defaultTimeScaleIndependent=false).
    this.onBulletTime?.(0.85, 0.1);

    // 终焉爆炸火球粒子 (near: 0, 15, -25 / far: 0, 15, 25)
    if (this.life0 <= 0) this.onExplosionEffect?.('player');
    if (this.life1 <= 0) this.onExplosionEffect?.('opponent');
  }

  /**
   * 决斗胜负结算连击破坏 (对齐 DuelBGManager.cs#HeroLose / RivalLose / Draw)
   */
  public onDuelEnd(result: DuelResult): void {
    this.recordEvent(`DuelEnd:${result}`);

    if (result === 'lose') {
      this.heroLose();
      this.rivalWin();
    } else if (result === 'win') {
      this.heroWin();
      this.rivalLose();
    } else if (result === 'draw') {
      this.heroLose();
      this.rivalLose();
    }
  }

  /**
   * 我方败北破坏链 (HeroLose)
   */
  public heroLose(): void {
    this.bgPhase0 = 4;
    const matId = this.extractMatId(this.nearTheme);
    const se = `SE_FIELD_MAT${matId}_PHASE4_P`;

    // 串行补全未经历的破坏阶段
    this.dispatchTrigger('player', 'DamagePhase1ToPhase2', 1, 2);
    this.dispatchTrigger('player', 'DamagePhase2ToPhase3', 2, 3);
    this.dispatchTrigger('player', 'DamagePhase3ToPhase4', 3, 4);
    this.dispatchTrigger('player', 'DamagePhase4ToEnd', 4, 4, se);
    this.dispatchTrigger('player', 'EndLose', 4, 4);

    // 伴侣台单发接收 DamagePhase4ToEnd 断裂坠落 (不补 P1~P3，不收 EndLose)
    this.onPeripheralTrigger?.('player', 'stand', 'DamagePhase4ToEnd');
    this.recordEvent('player:stand:DamagePhase4ToEnd');

    // 随从 Defeat 动作
    this.onMateAction?.('player', 'Defeat');
    this.recordEvent('player:Mate:Defeat');

    // 墓地完全静默 (不参与终局破坏)
  }

  public HeroLose(): void {
    this.heroLose();
  }

  /**
   * 对手败北破坏链 (RivalLose)
   */
  public rivalLose(): void {
    this.bgPhase1 = 4;
    // 原厂 Bug/特性记录：原版 C# 误取了 field0Manager.name (即近端名称) 拼接 _PHASE4_R
    const matId = this.extractMatId(this.nearTheme);
    const se = `SE_FIELD_MAT${matId}_PHASE4_R`;

    this.dispatchTrigger('opponent', 'DamagePhase1ToPhase2', 1, 2);
    this.dispatchTrigger('opponent', 'DamagePhase2ToPhase3', 2, 3);
    this.dispatchTrigger('opponent', 'DamagePhase3ToPhase4', 3, 4);
    this.dispatchTrigger('opponent', 'DamagePhase4ToEnd', 4, 4, se);
    this.dispatchTrigger('opponent', 'EndLose', 4, 4);

    this.onPeripheralTrigger?.('opponent', 'stand', 'DamagePhase4ToEnd');
    this.recordEvent('opponent:stand:DamagePhase4ToEnd');

    this.onMateAction?.('opponent', 'Defeat');
    this.recordEvent('opponent:Mate:Defeat');
  }

  public RivalLose(): void {
    this.rivalLose();
  }

  public Draw(): void {
    this.heroLose();
    this.rivalLose();
  }

  private heroWin(): void {
    this.dispatchTrigger('player', 'EndWin', this.bgPhase0, this.bgPhase0);
    this.onMateAction?.('player', 'Victory');
    this.recordEvent('player:Mate:Victory');
  }

  private rivalWin(): void {
    this.dispatchTrigger('opponent', 'EndWin', this.bgPhase1, this.bgPhase1);
    this.onMateAction?.('opponent', 'Victory');
    this.recordEvent('opponent:Mate:Victory');
  }

  /**
   * 地表点击交互 (对齐 DuelBGManager.cs#TapField0 / TapField1)
   */
  public onTapField(side: DuelSide): boolean {
    const now = Date.now();
    const isPlayer = side === 'player';
    const lastTap = isPlayer ? this.field0TapTime : this.field1TapTime;

    // 1.0s 防抖保护 (对齐 Time.time - fieldTapTime < 1f)
    if (now - lastTap < 1000) {
      return false;
    }

    if (this.onTapRequest) {
      if (!this.onTapRequest(side)) return false;
      if (isPlayer) this.field0TapTime = now;
      else this.field1TapTime = now;
      this.recordEvent(`${side}:TapAll`);
      return true;
    }

    if (isPlayer) {
      this.field0TapTime = now;
    } else {
      this.field1TapTime = now;
    }

    const matName = isPlayer ? this.nearTheme : this.farTheme;
    const matId = this.extractMatId(matName);

    // 触发场地本体 Tap 动效；可选挂件由后续独立管线处理
    this.recordEvent(`${side}:TapAll`);
    this.dispatchTrigger(
      side,
      'TapAll',
      isPlayer ? this.bgPhase0 : this.bgPhase1,
      isPlayer ? this.bgPhase0 : this.bgPhase1,
    );

    // 连续尝试两次播放音效：通用 _TAP + 专属 _TAP_P / _TAP_R
    const seGeneral = `SE_FIELD_MAT${matId}_TAP`;
    const seSide = isPlayer ? `${seGeneral}_P` : `${seGeneral}_R`;

    this.playSe(seGeneral);
    this.playSe(seSide);

    return true;
  }

  public OnFieldTap(player: 0 | 1): boolean {
    return this.onTapField(player === 0 ? 'player' : 'opponent');
  }

  // --- 内部辅助分发与音频 ---

  private dispatchTransition(
    side: DuelSide,
    trigger: string,
    fromPhase: number,
    toPhase: number,
    seLabel?: string,
  ): void {
    this.recordEvent(`${side}:${trigger}`);
    if (seLabel) {
      this.playSe(seLabel);
    }
    this.onPhaseTransition?.({
      side,
      trigger,
      fromPhase,
      toPhase,
      seLabel,
    });
  }

  private dispatchTrigger(side: DuelSide, trigger: string, fromPhase: number, toPhase: number, seLabel?: string): void {
    this.recordEvent(`${side}:${trigger}`);
    if (seLabel) {
      this.playSe(seLabel);
    }
    this.onPhaseTransition?.({
      side,
      trigger,
      fromPhase,
      toPhase,
      seLabel,
    });
  }

  private dispatchCrossSide(oppositeSide: DuelSide, trigger: string): void {
    this.recordEvent(`${oppositeSide}:${trigger}`);
    this.onCrossSideShake?.(oppositeSide, trigger);
  }

  public playSe(seLabel: string, volume = 1.0): void {
    this.recordedAudio.push(seLabel);
    if (this.onPlaySound) {
      this.onPlaySound(seLabel, volume);
    } else if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      try {
        void resourceObjectURL(`${this.audioBasePath}/${seLabel}.ogg`).then(url => {
        const audio = new Audio(url);
        audio.volume = Math.max(0, Math.min(1, volume));
        void audio.play().catch(() => {});
        }, error => console.warn('[MDPro3 resources] Sound load failed', error));
      } catch {
        // 无头测试环境静默
      }
    }
  }

  private extractMatId(themeName: string): string {
    // 例如 "Mat_001" -> "001", "Mat_051" -> "051"
    const match = themeName.match(/\d{3}/);
    return match ? match[0] : '001';
  }

  private recordEvent(event: string): void {
    this.recordedEvents.push(event);
  }
}
