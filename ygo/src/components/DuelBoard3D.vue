<template>
  <div class="md-duel-wrapper" :class="{ 'native-duel': nativeMode, 'native-intro': introActive }">
    <SourceConfirmDialog
      :key="confirmationEvent ? 'event:' + confirmationEvent.index : 'preview'"
      :cards="confirmationDialog"
      :mode="confirmationMode"
      @preview="confirmationPreview = $event"
      @select-start="sourceConfirmationStart"
      @done="closeConfirmation"
    />
    <!-- 3D 渲染画布容器 -->
    <div ref="canvasContainer" class="md-canvas-container"></div>
    <div v-if="sceneError || retryingScene" class="scene-recovery" role="status">
      <span>{{ retryingScene ? '正在重新初始化决斗场…' : sceneError }}</span>
      <button type="button" :disabled="retryingScene" @click="retrySceneInitialization()">{{ nativeState ? '重建 3D 场景并重同步' : '重试初始化' }}</button>
    </div>
    <div v-if="nativeMode && tossResults.length" class="source-toss-results" role="status" aria-label="投掷结果">
      <p v-for="result in tossResults" :key="result.index">{{ tossText(result, tossViewer) }}</p>
    </div>
    <GraveCardList v-if="cardRuntime && (!nativeMode || showDebug)" :runtime="cardRuntime" />
    <DuelReplayControls v-if="messageSession && !nativeMode" :session="messageSession"
      :playback-paused="presentationPaused" :playback-speed="playbackSpeed"
      @pause="pausePlayback" @resume="resumePlayback" @set-speed="setPlaybackSpeed" />
    <NativeDuelControls
      v-if="nativeMode && controlsMounted"
      ref="nativeControls"
      :active="sceneActive"
      :quality="perfSettings.quality"
      :debug="showDebug"
      :appearance-busy="sceneInitializing || !!sceneError || isLoadingNear || isLoadingFar || graveLoading.near || graveLoading.far || mateLoading || protectorLoading"
      :init-progress="sceneInitProgress"
      :presentation-fault="!!sceneError"
      :present="presentNativeState"
      :prepare-duel="prepareDuelStart"
      :phase-ready="phaseReady"
      :hovered-zone="hoveredPileZone"
      :pile-point="(controller, location) => scene3D?.pileActionPoint(controller, location) ?? null"
      :card-point="card => scene3D?.cardActionPoint(card) ?? null"
      :presentation-diagnostics="presentationDiagnostics"
      :confirmation-card="confirmationPreview"
      :muted="isBgmMuted"
      :field-info="fieldInfo"
      :playback-paused="presentationPaused"
      :acceleration-speed="duelAcc"
      :accelerating="duelAccelerating"
      :playback-controls="true"
      @info-held="scene3D?.cardModels.setInfoHeld($event)"
      @pause="pausePlayback"
      @resume="resumePlayback"
      @toggle-acceleration="setDuelAccelerating(!duelAccelerating)"
      @close-confirmation-card="confirmationPreview = null"
      @debug="showDebug = true"
      @audio="toggleBgm"
      @deck="emit('deck')"
      @presentation-preview="previewSourceEffect"
      @interaction-preview="scene3D?.interactions.preview($event)"
      @state="applyNativeState"
      @selection-start="applyNativeSelection"
      @places="setNativePlaces"
      @interaction="setNativeInteraction"
      @busy="onNativeBusy"
    >
      <template #display-settings>
        <DuelPerformanceRecorder v-if="scene3D" :capture="scene3D.frameProfile.capture" :context="performanceRecordingContext" />
        <BgmSettings />
        <fieldset class="duel-perf-settings" aria-label="画质与性能设置">
          <legend>画质与性能（省内存 / 高帧率）</legend>
          <div class="perf-preset-row">
            <button type="button" :aria-pressed="perfSettings.quality === 'high'" @click="applyPerfPreset('high')">高画质</button>
            <button type="button" :aria-pressed="perfSettings.quality === 'balanced'" @click="applyPerfPreset('balanced')">平衡</button>
            <button type="button" :aria-pressed="perfSettings.quality === 'performance'" @click="applyPerfPreset('performance')">极速省内存</button>
            <button type="button" :aria-pressed="perfSettings.quality === 'low'" @click="applyPerfPreset('low')">低配 ≤540p</button>
            <button type="button" :aria-pressed="perfSettings.quality === 'potato'" @click="applyPerfPreset('potato')">极省 ≤384p</button>
          </div>
          <label>渲染缩放 <output>{{ Math.round(perfSettings.renderScale * 100) }}%</output>
            <input type="range" aria-label="渲染缩放" min="0.5" max="1" step="0.05" :value="perfSettings.renderScale"
              @input="updatePerfSetting('renderScale', Number(($event.target as HTMLInputElement).value))" />
          </label>
          <label>帧率上限
            <select aria-label="帧率上限" :value="perfSettings.maxFps"
              @change="setFrameLimit($event)">
              <option :value="0">不限</option>
              <option :value="60">60 FPS</option>
              <option :value="30">30 FPS（手机省电）</option>
            </select>
          </label>
          <label>场景贴图分辨率（卡面独立分级）
            <select aria-label="场景贴图分辨率" :value="perfSettings.textureResolution"
              @change="setSceneTextureSize($event)">
              <option value="full">原始分辨率（100%）</option>
              <option value="half">省内存半分辨率（50%，省 75% 显存）</option>
            </select>
          </label>
          <label><input type="checkbox" aria-label="硬件抗锯齿 MSAA" :checked="perfSettings.antialias"
            @change="updatePerfSetting('antialias', ($event.target as HTMLInputElement).checked)" />硬件抗锯齿（MSAA，当前画布：{{ liveAntialias ? '开启' : '关闭' }}；切换后刷新/重开生效）</label>
          <small v-if="liveAntialias && (weakGpu || !perfSettings.antialias || perfSettings.quality !== 'high')" class="perf-msaa-hint">
            提示：当前画布仍处于 4× MSAA 状态，低配核显建议在「平衡/极速」或取消勾选后重开决斗场，帧率可大幅提升。
          </small>
          <label><input type="checkbox" aria-label="优先硬件压缩纹理 KTX2" :checked="perfSettings.preferKtx2"
            @change="updatePerfSetting('preferKtx2', ($event.target as HTMLInputElement).checked)" />优先 KTX2 硬件压缩纹理（ASTC / BC7）</label>
          <label><input type="checkbox" aria-label="怪兽召唤演出 Cutin" :checked="perfSettings.cutinEnabled"
            @change="updatePerfSetting('cutinEnabled', ($event.target as HTMLInputElement).checked)" />怪兽召唤演出（Spine Cutin）</label>
          <label><input type="checkbox" aria-label="卡片专属 3D 特效" :checked="perfSettings.cardEffectsEnabled"
            @change="updatePerfSetting('cardEffectsEnabled', ($event.target as HTMLInputElement).checked)" />卡片专属 3D 效果演出</label>
          <label><input type="checkbox" aria-label="召唤过场动画" :checked="perfSettings.summonEffectsEnabled"
            @change="updatePerfSetting('summonEffectsEnabled', ($event.target as HTMLInputElement).checked)" />融合 / 同调 / 超量 / 连接召唤过场</label>
          <label><input type="checkbox" aria-label="3D 桌宠" :checked="perfSettings.matesEnabled"
            @change="updatePerfSetting('matesEnabled', ($event.target as HTMLInputElement).checked)" />3D 桌宠（关闭可免除骨骼蒙皮与阴影）</label>
          <label>战报发送后窗口行为
            <select aria-label="战报发送后窗口行为" :value="postReportAction"
              @change="updatePostReportAction(($event.target as HTMLSelectElement).value as PostReportWindowAction)">
              <option value="ask">每次询问</option>
              <option value="standby">热待机（后台保留引擎，下一局秒开）</option>
              <option value="close">彻底关闭（释放全部内存，下次重新加载）</option>
            </select>
          </label>
          <small v-if="displayInfo" class="perf-display-info">
            <template v-if="displayInfo.splitResolutionActive">场地 {{ displayInfo.fieldBufferWidth }}×{{ displayInfo.fieldBufferHeight }} · 全卡牌前景</template>
            <template v-else>实际画布</template>
            {{ displayInfo.drawingBufferWidth }}×{{ displayInfo.drawingBufferHeight }} ·
            {{ displayInfo.maxFps ? '固定上限 ' + displayInfo.maxFps + ' FPS（最低可选 30 帧）' : '不限帧' }}，静止不降帧<br />
            卡面目标精度　手牌 {{ faceSize(displayInfo.cardFacePolicy.hand) }} · 焦点 {{ faceSize(displayInfo.cardFacePolicy.focus) }} ·
            双方场上 {{ faceSize(displayInfo.cardFacePolicy.field) }} · 其余 {{ faceSize(displayInfo.cardFacePolicy.remote) }}<br />
            详情 724×1054 · 高清 HUD {{ displayInfo.hudOverlayMode === 'numbers-and-phase' ? '数值和阶段' : displayInfo.hudOverlayMode === 'numbers' ? '数值' : '关闭' }}
          </small>
          <small>切换 MSAA 需重开画布。热待机会暂停渲染与音乐，保留引擎内存以便下一局快速启动。</small>
        </fieldset>
        <fieldset class="duel-hot-update-settings" aria-label="扩展与云端热更新中心">
          <legend>更新中心（扩展本体 + AI 策略与卡组库热更新）</legend>
          <div class="perf-preset-row">
            <button
              type="button"
              :disabled="allUpdatesChecking"
              @click="triggerAllUpdatesCheck"
            >
              {{ allUpdatesChecking ? '正在检查全部更新…' : '一键检查全部更新' }}
            </button>
            <button
              v-if="hostedUpdateBridge && extUpdateStatus.needsReload"
              type="button"
              @click="reloadHostForExtensionUpdate"
            >
              更新完成 · 刷新酒馆生效
            </button>
            <button
              v-else-if="hostedUpdateBridge && extUpdateStatus.hasUpdate && extUpdateStatus.canSelfUpdate"
              type="button"
              :disabled="extUpdateStatus.state === 'updating'"
              @click="triggerExtensionUpdateApply"
            >
              {{ extUpdateStatus.state === 'updating' ? '正在更新扩展…' : '发现新版本 · 更新扩展本体' }}
            </button>
          </div>
          <small v-if="hostedUpdateBridge">
            扩展本体：{{ extUpdateStatus.message || `当前版本 ${extUpdateStatus.currentVersion || '1.0.0'}` }}
          </small>
          <small>
            热更新包：{{ hotUpdateStatus.version === 'builtin' ? '内置版' : hotUpdateStatus.version }}（{{ hotUpdateStatus.sourceLabel }} · {{ hotUpdateStatus.pilotCount }} 套 AI · {{ hotUpdateStatus.deckCount }} 副卡组）
          </small>
          <small v-if="hotUpdateStatus.error" class="perf-msaa-hint">{{ hotUpdateStatus.error }}</small>
          <label><input type="checkbox" aria-label="启用云端策略热更新" :checked="hotUpdateSettings.enabled"
            @change="setHotUpdateEnabled(($event.target as HTMLInputElement).checked)" />自动从 GitHub / R2 拉取最新 AI 策略、规则补丁与随机卡组库</label>
          <label>自定义热更新源（可选，留空自动走 R2 → jsDelivr → GitHub）
            <input type="url" aria-label="自定义热更新源" placeholder="https://assets.kuroneko521.cc.cd/hot-updates/"
              :value="hotUpdateSettings.customBaseUrl"
              @change="setHotUpdateCustomUrl(($event.target as HTMLInputElement).value)" />
          </label>
        </fieldset>
        <fieldset class="duel-speed-settings" aria-label="决斗加速设置">
          <legend>决斗加速</legend>
          <label>加速倍率 <output>{{ duelAcc }} 倍</output>
            <input type="range" aria-label="决斗加速倍率" min="1" max="5" step="0.1" :value="duelAcc"
              @input="setDuelAcc(Number(($event.target as HTMLInputElement).value))" />
          </label>
          <label><input type="checkbox" aria-label="决斗自动加速" :checked="duelAutoAcc"
            @change="setDuelAutoAcc(($event.target as HTMLInputElement).checked)" />开局后自动加速</label>
          <small>加速决斗演出，选框、场地、墓地和桌宠动画保持原速。</small>
        </fieldset>
        <label v-for="kind in ['coin', 'dice'] as const" :key="kind">
          <input
            type="checkbox"
            :aria-label="kind === 'coin' ? '投币演出' : '骰子演出'"
            :disabled="minimal" :checked="!minimal && tossEnabled[kind]"
            @change="setTossEnabled(kind, ($event.target as HTMLInputElement).checked)"
          />
          {{ kind === 'coin' ? '投币演出' : '骰子演出' }}
        </label>
        <label>
          <input type="checkbox" aria-label="怪兽立绘" :disabled="minimal" :checked="!minimal && closeupEnabled"
            @change="setCloseupEnabled(($event.target as HTMLInputElement).checked)" />
          怪兽立绘
        </label>
      </template>
      <template #grave-kits>
        <div class="duel-appearance-settings">
          <fieldset class="field-theme-settings" aria-label="场地设置">
            <legend>场地</legend>
            <label><input type="checkbox" aria-label="对手外观随卡组自动匹配" :checked="autoOpponentAppearance"
              @change="setAutoOpponentAppearance(($event.target as HTMLInputElement).checked)" />对手场地／伙伴／墓地／卡背随对手卡组自动切换（未命中时随机）</label>
            <label>我方场地<select aria-label="我方场地" :value="nearTheme" :disabled="isLoadingNear || graveLoading.near"
              @change="setPlayerTheme(($event.target as HTMLSelectElement).value)">
              <option v-for="theme in FIELD_THEMES" :key="theme.id" :value="theme.id">{{ theme.name }}</option>
            </select></label>
            <label>对方场地<select aria-label="对方场地" :value="farTheme" :disabled="isLoadingFar || graveLoading.far"
              @change="setOpponentTheme(($event.target as HTMLSelectElement).value)">
              <option v-for="theme in FIELD_THEMES" :key="theme.id" :value="theme.id">{{ theme.name }}</option>
            </select></label>
            <p v-if="isLoadingNear || isLoadingFar" role="status">正在加载场地…</p>
            <p v-if="fieldError" role="alert">{{ fieldError }}</p>
          </fieldset>
          <div class="grave-kit-settings" aria-label="墓地套件设置">
            <label v-for="side in graveSides" :key="side">
              {{ side === 'near' ? '我方墓地套件' : '对方墓地套件' }}
              <select
                :aria-label="side === 'near' ? '我方墓地套件' : '对方墓地套件'"
                :value="graveKits[side]"
                :disabled="graveLoading[side]"
                @change="changeGraveKit(side, ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="kit in GRAVE_KITS" :key="kit.id" :value="kit.id">{{ kit.name }}</option>
              </select>
            </label>
            <p v-if="graveLoading.near || graveLoading.far" role="status">正在加载墓地套件…</p>
            <p v-if="graveError" role="alert">{{ graveError }}</p>
          </div>
          <MateSettings :key="mateRevision" v-if="scene3D && !sceneInitializing" :peripherals="scene3D.peripherals" :auto-opponent="autoOpponentAppearance"
            @loading="mateLoading = $event" @manual-opponent-change="manualAccessory" />
          <ProtectorSettings :key="protectorRevision" v-if="scene3D && !sceneInitializing" :cards="scene3D.cardModels" :auto-opponent="autoOpponentAppearance"
            @loading="protectorLoading = $event" @manual-opponent-change="manualAccessory('protector')" />
        </div>
      </template>
    </NativeDuelControls>
    <details v-if="cardRuntime && scene3D && !sceneInitializing && !nativeMode" class="mate-demo-settings">
      <summary>桌宠与伴侣台</summary>
      <MateSettings :key="mateRevision" :peripherals="scene3D.peripherals" />
    </details>
    <button
      v-show="!nativeMode || showDebug"
      class="native-mode-toggle"
      :disabled="nativeBusy"
      @click="toggleNativeMode"
    >
      {{ nativeMode ? '返回场地演示' : '开始原生决斗' }}
    </button>

    <!-- 顶部 HUD：生命值、双方独立决斗盘选择与阶段指示器 -->
    <header v-show="!nativeMode || showDebug" class="md-hud-top">
      <!-- 对方 (远端) 区域：LP 卡片 + 独立场地选择 -->
      <div class="md-hud-side md-hud-oppo">
        <div class="md-lp-card md-lp-oppo">
          <div class="md-lp-status-dot dot-oppo"></div>
          <div class="md-lp-info">
            <div class="md-lp-label text-oppo">OPPONENT</div>
            <div class="md-lp-value">LP {{ oppoLp }}</div>
          </div>
        </div>

        <div class="md-field-pill pill-oppo">
          <span class="md-field-tag tag-oppo">对方场地</span>
          <select
            v-model="farTheme"
            @change="onFarThemeChange"
            :disabled="isLoadingFar"
            class="md-field-select select-oppo"
          >
            <option v-for="t in FIELD_THEMES" :key="t.id" :value="t.id">{{ t.name }} ({{ t.id }})</option>
          </select>
          <div v-if="isLoadingFar" class="md-spinner spinner-oppo"></div>
        </div>
      </div>

      <!-- 阶段指示器 (Phase Bar) + Climax 警报 -->
      <div class="md-phase-bar-wrapper">
        <nav class="md-phase-bar">
          <button
            v-for="phase in phases"
            :key="phase"
            @click="!nativeMode && (currentPhase = phase)"
            :disabled="nativeMode"
            class="md-phase-btn"
            :class="{ active: currentPhase === phase }"
          >
            {{ phase }}
          </button>
        </nav>
        <div class="md-phase-sub-bar">
          <div v-if="isClimaxActive" class="md-climax-banner">🔥 CLIMAX DUEL (&lt; 25% LP)</div>
          <div class="md-audio-controls-wrap">
            <button
              @click="toggleBgm"
              class="md-bgm-pill"
              :class="{ muted: isBgmMuted }"
              :title="isBgmMuted ? '点击恢复背景音乐' : '点击静音背景音乐'"
            >
              <span class="md-bgm-icon">{{ isBgmMuted ? '🔇' : '🎵' }}</span>
              <span class="md-bgm-name">{{ isBgmMuted ? 'BGM 静音' : currentBgmTitle }}</span>
            </button>
            <button
              @click="toggleAudioSettings"
              class="md-audio-settings-btn"
              :class="{ active: showAudioSettings }"
              title="调整 BGM 与音效音量"
            >
              ⚙️ {{ bgmVolume }}%
            </button>

            <!-- Master Duel 原厂质感音量控制浮层 -->
            <div v-if="showAudioSettings" class="md-audio-popover">
              <div class="md-audio-popover-title">
                <span>🔊 音量设置 (原厂 70% 默认)</span>
                <button class="md-audio-popover-close" @click="showAudioSettings = false">✕</button>
              </div>
              <div class="md-audio-slider-row">
                <span class="md-slider-label">🎵 BGM 音量</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  :value="bgmVolume"
                  @input="onBgmVolumeChange"
                  class="md-volume-range"
                />
                <span class="md-slider-val">{{ bgmVolume }}%</span>
              </div>
              <div class="md-audio-slider-row">
                <button
                  type="button"
                  class="md-slider-label md-slider-mute-btn"
                  :aria-pressed="isSeMuted"
                  :title="isSeMuted ? '点击开启音效' : '点击静音音效'"
                  @click="toggleSe"
                >
                  {{ isSeMuted ? '🔇 SE 静音' : '💥 SE 音效' }}
                </button>
                <input
                  type="range"
                  aria-label="音效音量"
                  min="0"
                  max="100"
                  step="1"
                  :value="seVolume"
                  @input="onSeVolumeChange"
                  class="md-volume-range"
                />
                <span class="md-slider-val">{{ seVolume }}%</span>
              </div>
              <div class="md-audio-track-info">
                当前曲目：<span class="text-cyan-400 font-mono">{{ currentBgmTitle }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 我方 (近端) 区域：独立场地选择 + LP 卡片 -->
      <div class="md-hud-side md-hud-player">
        <div class="md-field-pill pill-player">
          <span class="md-field-tag tag-player">我方场地</span>
          <select
            v-model="nearTheme"
            @change="onNearThemeChange"
            :disabled="isLoadingNear"
            class="md-field-select select-player"
          >
            <option v-for="t in FIELD_THEMES" :key="t.id" :value="t.id">{{ t.name }} ({{ t.id }})</option>
          </select>
          <div v-if="isLoadingNear" class="md-spinner spinner-player"></div>
        </div>

        <div class="md-lp-card md-lp-player">
          <div class="md-lp-info text-right">
            <div class="md-lp-label text-player">PLAYER</div>
            <div class="md-lp-value">LP {{ playerLp }}</div>
          </div>
          <div class="md-lp-status-dot dot-player"></div>
        </div>
      </div>
    </header>

    <!-- 96 独立场地自由切换控制矩阵 (我方 48 + 对方 48) -->
    <transition name="slide-matrix">
      <section v-if="show96Matrix && (!nativeMode || showDebug)" class="md-matrix-panel">
        <!-- 头部：标题与状态 -->
        <div class="md-matrix-header">
          <div class="md-matrix-title-group">
            <span class="md-matrix-title">🎮 全景决斗场域极速切换矩阵 (96 独立按钮)</span>
            <span class="md-matrix-badge">我方 48 款 · 对方 48 款 · 单侧毫秒秒切</span>
          </div>
          <div class="md-matrix-actions">
            <button @click="show96Matrix = false" class="md-matrix-close-btn" title="收起面板">✕ 收起矩阵</button>
          </div>
        </div>

        <!-- 双栏网格容器 -->
        <div class="md-matrix-body">
          <!-- 我方半场专区 (48 个按钮) -->
          <div class="md-side-column col-player">
            <div class="md-side-header">
              <span class="md-side-dot dot-player"></span>
              <span class="md-side-name text-player">我方决斗盘 (PLAYER) · 48 款</span>
              <span class="md-current-tag">当前: {{ getCurrentThemeName('player') }}</span>
            </div>
            <div class="md-button-grid">
              <button
                v-for="t in FIELD_THEMES"
                :key="'p_' + t.id"
                @click="setPlayerTheme(t.id)"
                class="md-grid-btn btn-player-item"
                :class="{ active: nearTheme === t.id }"
                :disabled="isLoadingNear"
                :title="t.name + ' (' + t.id + ')'"
              >
                <span class="btn-idx">{{ getShortId(t.id) }}</span>
                <span class="btn-txt">{{ t.name }}</span>
              </button>
            </div>
          </div>

          <!-- 对方半场专区 (48 个按钮) -->
          <div class="md-side-column col-oppo">
            <div class="md-side-header">
              <span class="md-side-dot dot-oppo"></span>
              <span class="md-side-name text-oppo">对方决斗盘 (OPPONENT) · 48 款</span>
              <span class="md-current-tag">当前: {{ getCurrentThemeName('opponent') }}</span>
            </div>
            <div class="md-button-grid">
              <button
                v-for="t in FIELD_THEMES"
                :key="'o_' + t.id"
                @click="setOpponentTheme(t.id)"
                class="md-grid-btn btn-oppo-item"
                :class="{ active: farTheme === t.id }"
                :disabled="isLoadingFar"
                :title="t.name + ' (' + t.id + ')'"
              >
                <span class="btn-idx">{{ getShortId(t.id) }}</span>
                <span class="btn-txt">{{ t.name }}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </transition>

    <!-- 底部状态悬浮栏 -->
    <footer v-if="!nativeMode" class="md-hud-bottom">
      <!-- 当前光标所在卡格信息 -->
      <div class="md-target-card">
        <div class="md-target-hint">Target Field Zone</div>
        <div class="md-target-name">
          {{ hoveredZoneLabel || 'NONE (HOVER TO SELECT)' }}
        </div>
      </div>

      <!-- 场地破裂与决斗状态机控制器 -->
      <div class="md-phase-controller">
        <div class="md-pc-top">
          <div class="md-pc-title-wrap">
            <span class="md-pc-icon">💥</span>
            <span class="md-pc-title">战损状态机 (原厂 1:1 FSM)</span>
          </div>
          <div class="md-mode-tabs">
            <button
              :class="{ active: controllerMode === 'fsm' }"
              @click="controllerMode = 'fsm'"
              class="md-mode-tab-btn"
            >
              决斗协议模拟
            </button>
            <button
              :class="{ active: controllerMode === 'direct' }"
              @click="controllerMode = 'direct'"
              class="md-mode-tab-btn"
            >
              强制阶段切入
            </button>
          </div>
          <div class="md-pc-targets">
            <button
              :class="{ active: phaseTargetSide === 'player' }"
              @click="phaseTargetSide = 'player'"
              class="md-pc-side-tab"
            >
              我方 (P{{ currentNearPhase }})
            </button>
            <button
              :class="{ active: phaseTargetSide === 'opponent' }"
              @click="phaseTargetSide = 'opponent'"
              class="md-pc-side-tab"
            >
              对方 (P{{ currentFarPhase }})
            </button>
          </div>
        </div>

        <!-- 模式 A：决斗协议动作驱动 -->
        <div v-if="controllerMode === 'fsm'" class="md-fsm-actions">
          <div class="md-fsm-row">
            <span class="md-fsm-row-label">扣血受击:</span>
            <button
              @click="triggerDamage(500)"
              class="md-act-btn btn-dmg"
              title="轻度受创：触发 SE_COST_DAMAGE 受击音效与微晃，不穿透阶段"
            >
              -500 (轻伤)
            </button>
            <button @click="triggerDamage(2500)" class="md-act-btn btn-dmg" title="穿透 75% (6000) 阈值，进入 P2 阶段">
              -2500 (破防 P2)
            </button>
            <button @click="triggerDamage(4500)" class="md-act-btn btn-dmg" title="穿透 50% (4000) 阈值，进入 P3 阶段">
              -4500 (破损 P3)
            </button>
            <button
              @click="triggerDamage(8000)"
              class="md-act-btn btn-kill"
              title="致死绝杀斩杀，连续 if 击穿至 P4 并触发终结演出"
            >
              -8000 (绝杀 P4)
            </button>
          </div>
          <div class="md-fsm-row">
            <span class="md-fsm-row-label">回复设值:</span>
            <button
              @click="triggerRecover(1000)"
              class="md-act-btn btn-rec"
              title="Recover 回血：单调不可逆，不倒退阶段且无震动"
            >
              +1000 回血
            </button>
            <button
              @click="triggerLpUpdate(1000)"
              class="md-act-btn btn-upd"
              title="LpUpdate 设值：回血时原厂误触发震动特例"
            >
              设值 1000 (误震)
            </button>
            <button @click="triggerTap()" class="md-act-btn btn-tap" title="地表点击：1.0s 防抖 + 双重音效尝试">
              🖐️ 敲击地表 [T]
            </button>
          </div>
          <div class="md-fsm-row">
            <span class="md-fsm-row-label">胜负结算:</span>
            <button @click="triggerHeroLose()" class="md-act-btn btn-lose" title="我方败北：近端串行破坏链">
              💀 我方败北 [H]
            </button>
            <button @click="triggerRivalLose()" class="md-act-btn btn-lose" title="对方败北：远端串行破坏链">
              👑 对方败北
            </button>
            <button @click="triggerDraw()" class="md-act-btn btn-draw" title="平局：双侧同时崩塌">⚖️ 平局崩塌</button>
            <button @click="resetDuel()" class="md-act-btn btn-reset" title="重置对局：恢复 8000/8000 P1">
              🔄 重置对局 [R]
            </button>
          </div>
        </div>

        <!-- 模式 B：强制阶段跳转 (方便直观检查动画) -->
        <div v-else class="md-pc-btn-group">
          <button
            v-for="p in [1, 2, 3, 4]"
            :key="p"
            @click="switchFieldPhase(p as 1 | 2 | 3 | 4)"
            class="md-phase-switch-btn"
            :class="[
              `phase-btn-${p}`,
              { active: (phaseTargetSide === 'player' ? currentNearPhase : currentFarPhase) === p },
            ]"
          >
            <span class="phase-num">P{{ p }}</span>
            <span class="phase-desc">{{ getPhaseLabel(p) }}</span>
            <span class="phase-key">[{{ p }}]</span>
          </button>
        </div>
      </div>

      <!-- 快捷操作控制台 (视角切换、震屏体验与 96 矩阵开关) -->
      <div class="md-controls-dock">
        <!-- 96 矩阵常驻开关 -->
        <button
          @click="show96Matrix = !show96Matrix"
          class="md-btn-action btn-matrix"
          :class="{ active: show96Matrix }"
        >
          🎮 96场域切换矩阵 ({{ show96Matrix ? '收起' : '展开' }})
        </button>

        <button @click="toggleCameraView" class="md-btn-view">
          <span class="md-btn-gem"></span>
          <span>视角切换: {{ cameraModeText }} [Space]</span>
        </button>

        <button @click="triggerShake(false)" class="md-btn-action">受击轻震</button>

        <button @click="triggerShake(true)" class="md-btn-action btn-heavy">破坏巨震 [S]</button>

        <!-- 原厂镜头运镜动作集 (对齐 MDPro3 源码) -->
        <button
          @click="triggerAttackSurge"
          class="md-btn-action btn-cam-act"
          title="对齐原厂攻击冲刺运镜：突进 Z=-32 + 命中巨震 + 弹回 [A]"
        >
          ⚔️ 冲刺特写 [A]
        </button>

        <button
          @click="triggerDuelStartIntro"
          class="md-btn-action btn-cam-act"
          title="对齐原厂 DuelStartCamera 开场拉升仪式感运镜 [O]"
        >
          🎬 开场运镜 [O]
        </button>

        <button
          @click="triggerConfirmFocus('near')"
          class="md-btn-action btn-cam-sub"
          title="我方墓地/魔陷近景聚焦 (Z=-40)"
        >
          🔍 我方聚焦
        </button>

        <button @click="triggerConfirmFocus('far')" class="md-btn-action btn-cam-sub" title="对方战场近景聚焦 (Z=-31)">
          🎯 对方聚焦
        </button>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, shallowRef, toRef, provide, onMounted, onUnmounted, computed, watch } from 'vue';
import GraveCardList from './GraveCardList.vue';
import DuelReplayControls from './DuelReplayControls.vue';
import NativeDuelControls from './NativeDuelControls.vue';
import { prepareDuelBytes, streamBackgroundDuelFiles, type DuelPreloadNotify } from '../core/resources/DuelPreload';
import SourceConfirmDialog from './SourceConfirmDialog.vue';
import type { NativeInteractionState } from '../core/duel/NativeInteractionState';
import { NativeFieldBridge } from '../core/duel/NativeFieldBridge';
import type { PresentationResult } from '../core/duel/NativeDuelPlayback';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import { nativePhase, type NativeState, type NativeCard } from '../core/duel/NativeDuelClient';
import { duelCardAPI } from '../core/cards/DuelCardAPI';
import type { DuelMessageSession } from '../core/cards/DuelMessageSession';
import type { DuelCardRuntime } from '../core/cards/DuelCardRuntime';
import type { StatusHudLabel } from '../core/renderer/SourceMonsterStatus';
import { DuelScene3D, type DuelSceneInitProgress } from '../core/renderer/DuelScene3D';
import { CameraViewMode } from '../core/types/camera';
import { DuelPhase } from '../core/types/duel';
import { FIELD_THEMES } from '../core/field/FieldThemes';
import { duelFieldAPI } from '../core/field/DuelFieldAPI';
import { fieldBgmPlayer } from '../core/audio/FieldBgmPlayer';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import { phaseChoices } from '../core/duel/SourceDuelPresentation';
import { sourcePhaseBelow } from '../core/duel/SourceDuelPhase';
import { sourceCardQueryValues } from '../core/duel/SourceCardQueryValues';
import { sourceFieldInfo, type SourceFieldInfo } from '../core/duel/SourceFieldInfo';
import { sourceDuelStartState } from '../core/duel/SourceDuelStart';
import { tossText, type NativeToss } from '../core/duel/SourceToss';
import { GRAVE_KITS } from '../core/renderer/GraveKits';
import {
  DUEL_PERFORMANCE_KEY,
  DUEL_POST_REPORT_ACTION_EVENT,
  DUEL_POST_REPORT_ACTION_KEY,
  FIELD_APPEARANCE_KEY,
  MATE_KEY,
  PROTECTOR_KEY,
  devicePerformanceSettings,
  resolveEffectivePerformanceSettings,
  readDuelHotUpdateSettings,
  readDuelPerformanceSettings,
  readDuelPreference,
  readFieldAppearance, readAccessories,
  readPostReportWindowAction,
  saveDuelPerformanceSettings,
  saveDuelPreference,
  savePostReportWindowAction,
  type DuelHotUpdateSettings,
  type DuelPerformanceSettings,
  type PostReportWindowAction,
  type RenderQualityPreset,
} from '../core/duel/DuelPreferences';
import {
  checkAndApplyHotUpdate,
  getHotUpdateStatus,
  hydrateCachedHotUpdate,
  onHotUpdateStatus,
  updateHotUpdateSettings,
  type HotUpdateStatus,
} from '../core/duel/HotUpdateManager';
import { protectorItems } from '../core/cards/SourceCardProtectors';
import MateSettings from './MateSettings.vue';
import ProtectorSettings from './ProtectorSettings.vue';
import BgmSettings from './BgmSettings.vue';
import DuelPerformanceRecorder from './DuelPerformanceRecorder.vue';
import extensionManifest from '../extension/manifest.json';
import { setDocumentBudget } from '../core/cards/CardModelLibrary';
import { resourceProgress, resourceStats, setResourceCacheBudget, setResourceConcurrency, trimResourceObjectURLs } from '../core/resources/ResourceLoader';
import { retryMediaResources, setTextureDecodeConcurrency } from '../core/resources/ResourceMedia';
import { isPositiveTimeScale } from '../core/renderer/SourceFrameClock';
import type { GraveSide } from '../core/renderer/GraveModel';
import {
  mateModelPrefab,
  resolveOpponentAppearance,
  standPrefab,
  type ResolvedOpponentAppearance,
} from '../core/duel/OpponentAppearanceMatcher';

const canvasContainer = ref<HTMLDivElement | null>(null);
const sceneError = ref('');
const sceneInitializing = ref(true);
const sceneInitProgress = ref<DuelSceneInitProgress>({ completed: 0, total: 10, stage: '正在初始化 3D 决斗场…' });
const retryingScene = ref(false);
let mounted = false;
const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true });
let scene3D: DuelScene3D | null = null;
let backgroundWarmup: AbortController | null = null;
const controlsMounted = ref(false);
const pageVisible = ref(!document.hidden);
const hostVisible = ref(true);
const sceneActive = computed(() => props.active && hostVisible.value && pageVisible.value);
function onPageVisibility() { pageVisible.value = !document.hidden; }
function syncSceneActive(isActive: boolean) {
  if (!isActive) {
    backgroundWarmup?.abort();
    backgroundWarmup = null;
    fieldSoundPlayer.stopDuelSounds();
    fieldSoundPlayer.trimPcm(0);
    trimResourceObjectURLs(0);
    scene3D?.suspend();
    scene3D?.cardModels.setInfoHeld(false);
    scene3D?.resetHandInteraction();
  } else scene3D?.resume();
}
watch(sceneActive, syncSceneActive, { flush: 'sync' });
const cardRuntime = shallowRef<DuelCardRuntime | null>(null);
const messageSession = shallowRef<DuelMessageSession | null>(null);
let unbindFieldListener: (() => void) | null = null;
const nativeMode = ref(new URLSearchParams(window.location.search).get('duel') === '1');
const showDebug = ref(new URLSearchParams(window.location.search).get('debug') === '1');
const closeupEnabled = ref(readDuelPreference('mdpro3-duel-closeup') !== false);
const tossResults = shallowRef<NativeToss[]>([]), tossViewer = ref(0);
const tossEnabled = ref({ coin: readDuelPreference('mdpro3-duel-coin') !== false,
  dice: readDuelPreference('mdpro3-duel-dice') !== false });
function setTossEnabled(kind: 'coin' | 'dice', enabled: boolean) {
  tossEnabled.value[kind] = enabled;
  saveDuelPreference(`mdpro3-duel-${kind}`, enabled);
  if (scene3D) {
    scene3D.cinematics.coinEnabled = !minimal.value && tossEnabled.value.coin;
    scene3D.cinematics.diceEnabled = !minimal.value && tossEnabled.value.dice;
  }
}
function setCloseupEnabled(value: boolean) {
  closeupEnabled.value = value;
  saveDuelPreference('mdpro3-duel-closeup', value);
  if (scene3D) scene3D.cardModels.closeups.enabled = !minimal.value && value;
}
const emit = defineEmits<{ 'debug-view': [value: boolean]; deck: [] }>();
const savedPerf = ref<DuelPerformanceSettings>(readDuelPerformanceSettings());
const perfSettings = computed(() => resolveEffectivePerformanceSettings(savedPerf.value, new URLSearchParams(window.location.search)));
const minimal = computed(() => ['low', 'potato'].includes(perfSettings.value.quality));
const postReportAction = ref<PostReportWindowAction>(readPostReportWindowAction());
const hotUpdateSettings = ref<DuelHotUpdateSettings>(readDuelHotUpdateSettings());
const hotUpdateStatus = ref<HotUpdateStatus>(getHotUpdateStatus());
let unbindHotUpdateStatus: (() => void) | undefined;
interface HostedExtensionUpdateState {
  state: string;
  hasUpdate: boolean;
  canSelfUpdate: boolean;
  needsReload: boolean;
  currentVersion: string;
  message: string;
}
const hostedUpdateBridge =
  typeof window !== 'undefined' &&
  window.parent !== window &&
  new URLSearchParams(window.location.search).get('hosted') === '1';
const extUpdateStatus = ref<HostedExtensionUpdateState>({
  state: 'idle',
  hasUpdate: false,
  canSelfUpdate: false,
  needsReload: false,
  currentVersion: new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('extensionVersion') || '1.0.0',
  message: '点击「一键检查全部更新」检查扩展本体与热更新包',
});
const allUpdatesChecking = computed(
  () => hotUpdateStatus.value.state === 'checking' || extUpdateStatus.value.state === 'checking',
);
function requestHostExtensionUpdateCheck(force: boolean) {
  if (!hostedUpdateBridge) return;
  try {
    window.parent.postMessage({ type: 'mdpro3-duel:check-update', force }, location.origin);
  } catch { /* ignore cross-window errors */ }
}
function triggerExtensionUpdateApply() {
  if (!hostedUpdateBridge) return;
  try {
    window.parent.postMessage({ type: 'mdpro3-duel:trigger-update' }, location.origin);
  } catch { /* ignore cross-window errors */ }
}
function reloadHostForExtensionUpdate() {
  if (!hostedUpdateBridge) return;
  try {
    window.parent.postMessage({ type: 'mdpro3-duel:reload-host' }, location.origin);
  } catch { /* ignore cross-window errors */ }
}
function triggerAllUpdatesCheck() {
  requestHostExtensionUpdateCheck(true);
  triggerHotUpdateCheck();
}
const statusHud = shallowRef<readonly StatusHudLabel[]>([]);
provide('duel-status-hud', statusHud);
const displayInfo = shallowRef<ReturnType<DuelScene3D['displaySettings']>>();
const faceSize = (scale: number) => scale === 1 ? '724×1054' : scale === .5 ? '362×527' : '181×264';
const liveAntialias = ref(true);
const weakGpu = ref(false);
function setHotUpdateEnabled(enabled: boolean) {
  hotUpdateSettings.value = { ...hotUpdateSettings.value, enabled };
  hotUpdateStatus.value = updateHotUpdateSettings(hotUpdateSettings.value);
  if (enabled) void checkAndApplyHotUpdate({ force: true });
}
function setHotUpdateCustomUrl(url: string) {
  hotUpdateSettings.value = { ...hotUpdateSettings.value, customBaseUrl: url.trim() };
  hotUpdateStatus.value = updateHotUpdateSettings(hotUpdateSettings.value);
  if (hotUpdateSettings.value.enabled) void checkAndApplyHotUpdate({ force: true });
}
function triggerHotUpdateCheck() {
  if (!hotUpdateSettings.value.enabled) return;
  void checkAndApplyHotUpdate({ force: true });
}
function updatePostReportAction(next: PostReportWindowAction) {
  postReportAction.value = next;
  savePostReportWindowAction(next);
}
function onPostReportActionSync(event?: Event) {
  if (event instanceof StorageEvent && event.key !== null && event.key !== DUEL_POST_REPORT_ACTION_KEY) return;
  postReportAction.value = readPostReportWindowAction();
}
watch(() => perfSettings.value.quality, quality => {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  setResourceCacheBudget(quality === 'potato' ? 8 : quality === 'low' ? 16 : quality === 'performance' ? 32 : 64);
  setDocumentBudget((quality === 'potato' ? 2 : quality === 'low' ? 6 : quality === 'performance' ? 12 : 24) * 1024 * 1024);
  const [fetches, decodes, pcmMiB] = quality === 'potato' ? [1, 1, 4] : quality === 'low' ? [2, 1, 5]
    : quality === 'performance' ? [2, 1, 6]
    : quality === 'balanced' ? [4, 2, 12] : [6, mobile ? 2 : 4, 24];
  setResourceConcurrency(fetches);
  setTextureDecodeConcurrency(decodes);
  nativeCardFaces.setMaxConcurrentRenders(mobile || minimal.value || quality === 'performance' ? 1 : 2);
  fieldSoundPlayer.setPcmBudget(pcmMiB * 1024 * 1024);
}, { immediate: true, flush: 'sync' });
function applyPerfSettings(next: DuelPerformanceSettings) {
  savedPerf.value = { ...next };
  saveDuelPerformanceSettings(next);
  scene3D?.applyPerformanceSettings(perfSettings.value);
  if (scene3D) {
    scene3D.cardModels.closeups.enabled = !minimal.value && closeupEnabled.value;
    scene3D.cinematics.coinEnabled = !minimal.value && tossEnabled.value.coin;
    scene3D.cinematics.diceEnabled = !minimal.value && tossEnabled.value.dice;
  }
}
function applyPerfPreset(preset: RenderQualityPreset) {
  applyPerfSettings(devicePerformanceSettings(preset));
}
function setFrameLimit(event: Event) {
  const value = Number((event.target as HTMLSelectElement).value);
  if (value === 0 || value === 30 || value === 60) updatePerfSetting('maxFps', value);
}
function setSceneTextureSize(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === 'full' || value === 'half') updatePerfSetting('textureResolution', value);
}
function updatePerfSetting<K extends keyof DuelPerformanceSettings>(key: K, value: DuelPerformanceSettings[K]) {
  applyPerfSettings({ ...savedPerf.value, [key]: value });
}
watch(
  [nativeMode, showDebug],
  () => {
    scene3D?.setHudEnabled(nativeMode.value && !showDebug.value);
    scene3D?.setDebugZones(!nativeMode.value || showDebug.value);
    if (!showDebug.value) scene3D?.interactions.preview('clear');
    if (showDebug.value && scene3D) capturePresentationDiagnostics();
    emit('debug-view', !nativeMode.value || showDebug.value);
  },
  { immediate: true },
);
const nativeControls = ref<{
  restorePresentation(): Promise<boolean>;
  currentRecoverableState(): { state: NativeState; viewer: number } | undefined;
  openPhases(): void;
  openAppearance(): void;
  chooseZone(zone: string): void;
  submitAction(responseId: string, actionId: string): void;
  dismissCard(): void;
  sourceSelectionStart(card: NativeCard): void;
  inspectCard(
    card: { controller: number; location: number; sequence: number },
  ): boolean;
} | null>(null);
const nativeBusy = ref(false);
let unbindNativeAction: (() => void) | undefined;
let nativeBridge: NativeFieldBridge | null = null;
const nativeFaces = nativeCardFaces;
let nativeState: NativeState | null = null;
let playablePrompt = '';
const fieldInfo = shallowRef<SourceFieldInfo[]>([]);
const presentationPaused = ref(false), playbackSpeed = ref(1), introActive = ref(false);
const presentationScale = ref(1);
provide('duelPresentation', reactive({
  presentationPaused: computed(() => presentationPaused.value || !sceneActive.value || !!sceneError.value),
  timeScale: presentationScale,
}));
// OcgCoreUI.OnAcc / SettingServantUI.InitializeAcc: DuelAcc is independent
// of ReplayAcc. Prefab sliders allow 1..5; DuelBGManager defaults AutoAcc off.
const storedDuelAcc = readDuelPreference('mdpro3-DuelAcc');
const duelAcc = ref(typeof storedDuelAcc === 'number' && Number.isFinite(storedDuelAcc)
  ? Math.min(5, Math.max(1, storedDuelAcc)) : 2);
const duelAutoAcc = ref(readDuelPreference('mdpro3-DuelAutoAcc') === true);
const duelAccelerating = ref(false);
function setDuelAccelerating(enabled: boolean) {
  duelAccelerating.value = enabled;
  scene3D?.setDuelSpeed(enabled ? duelAcc.value : 1);
  capturePresentationDiagnostics();
}
function setDuelAcc(speed: number) {
  if (!Number.isFinite(speed)) return;
  duelAcc.value = Math.min(5, Math.max(1, speed));
  saveDuelPreference('mdpro3-DuelAcc', duelAcc.value);
  if (duelAccelerating.value) setDuelAccelerating(true);
}
function setDuelAutoAcc(enabled: boolean) {
  duelAutoAcc.value = enabled;
  saveDuelPreference('mdpro3-DuelAutoAcc', enabled);
}
let presentEpoch = 0;
const presentationWaits = new Set<{ remaining: number; done: () => void }>();
function flushPresentationWaits() {
  if (!presentationWaits.size) return;
  const pending = [...presentationWaits];
  presentationWaits.clear();
  for (const wait of pending) wait.done();
}
function pausePlayback() {
  if (introActive.value) return;
  presentationPaused.value = true; scene3D?.setPlaybackPaused(true);
  nativeBridge?.playback?.setPaused(true);
  if (!nativeMode.value) messageSession.value?.setPaused(true);
  capturePresentationDiagnostics();
}
function resumePlayback() {
  presentationPaused.value = false; scene3D?.setPlaybackPaused(false);
  nativeBridge?.playback?.setPaused(false);
  if (!nativeMode.value) messageSession.value?.setPaused(false);
  capturePresentationDiagnostics();
}
function setPlaybackSpeed(speed: number) {
  if (!isPositiveTimeScale(speed)) return;
  playbackSpeed.value = speed; scene3D?.setPlaybackSpeed(speed);
  capturePresentationDiagnostics();
}
function capturePresentationDiagnostics() {
  if (!showDebug.value || !scene3D) return;
  presentationDiagnostics.value = JSON.stringify({
    queue: nativeBridge?.playback?.inspect(),
    effects: scene3D.duelEffects.inspect(),
    cinematics: scene3D.cinematics.inspect(),
    phase: scene3D.phaseButton.inspect(),
    graveKits: scene3D.inspectGraveKits(),
    interactions: scene3D.interactions.inspect(),
    confirmations: scene3D.confirmations.inspect(),
    performance: scene3D.inspectPerformance(),
    decks: scene3D.cardModels.decks.inspect(),
    monsterStatus: scene3D.cardModels.inspect().monsterStatus,
    closeups: scene3D.cardModels.closeups.inspect(),
  });
}
function performanceRecordingContext() {
  const resources = resourceProgress();
  return { extensionVersion: extensionManifest.version, buildId: new URL(location.href).searchParams.get('build') ?? '',
    embedded: window.parent !== window, userAgent: navigator.userAgent,
    viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio },
    nearField: nearTheme.value, farField: farTheme.value,
    mates: scene3D?.peripherals.inspect().choices, graveKits: { ...graveKits },
    turn: nativeState?.turn, phase: nativeState?.phase, messageCount: nativeState?.messageCount,
    accelerating: duelAccelerating.value, duelAcc: duelAcc.value, paused: presentationPaused.value,
    render: scene3D?.inspectPerformance(),
    resources: { active: resources.active, queued: resources.queued, loaded: resources.loaded,
      hits: resources.hits, network: resources.network, retries: resources.retries } };
}
function waitPresentation(seconds: number): Promise<void> {
  return new Promise(done => presentationWaits.add({ remaining: seconds, done }));
}
function updateFieldInfo(frame: NativeState, cards = frame.cards) {
  // The board keeps controller 0 near and controller 1 far; changing the
  // private-hand viewer does not rotate its authored world-space info nodes.
  fieldInfo.value = sourceFieldInfo({ ...frame, cards }, 0, cardRuntime.value?.inspect().cards ?? cards);
  scene3D?.cardModels.setFieldInfo(fieldInfo.value, frame.counts, 0);
}
const confirmationDialog = shallowRef<NativeCard[]>([]);
const confirmationPreview = shallowRef<NativeCard | null>(null);
const confirmationMode = ref('confirm');
const confirmationEvent = shallowRef<NonNullable<NativeState['fieldEvents']>[number] | null>(null);
function sourceConfirmationStart(card: NativeCard) {
  if (confirmationEvent.value) nativeControls.value?.sourceSelectionStart(card);
}
let confirmDone: (() => void) | undefined;
function closeConfirmation() {
  confirmationPreview.value = null;
  confirmationDialog.value = [];
  confirmationEvent.value = null;
  const done = confirmDone;
  confirmDone = undefined;
  done?.();
}
const phaseReady = ref(false);
const presentationDiagnostics = ref('');
const graveSides = ['near', 'far'] as const;
const protectorRevision = ref(0);
const mateRevision = ref(0);
const savedAppearance = readFieldAppearance();
const autoOpponentAppearance = ref(savedAppearance.autoOpponent);
const manualOpponentOverrides = reactive({
  field: false,
  grave: false,
  mate: false,
  stand: false,
  protector: false,
});
let applyingAutoOpponent = false;
let applyingExternalAppearance = false;
let pendingExternalAppearanceSync = false;
let externalAppearanceSyncChain: Promise<void> = Promise.resolve();
const sessionAppearance = reactive({
  near: savedAppearance.near, far: savedAppearance.far,
  graves: { near: savedAppearance.nearGrave, far: savedAppearance.farGrave },
  accessories: readAccessories(),
});
const graveKits = sessionAppearance.graves;
function manualAccessory(kind: 'mate' | 'stand' | 'protector') {
  manualOpponentOverrides[kind] = true;
  sessionAppearance.accessories[1][kind] = readAccessories()[1][kind];
}
function saveAppearance(patch: Partial<typeof savedAppearance>) {
  Object.assign(savedAppearance, patch);
  saveDuelPreference(FIELD_APPEARANCE_KEY, savedAppearance);
}
async function restoreAccessories(scene: DuelScene3D, editorOnly = false) {
  const saved = readAccessories();
  const sides = editorOnly ? [0] as const : [0, 1] as const;
  await Promise.all(sides.map(async side => {
    const choice = side === 1 && nativeState && !editorOnly ? sessionAppearance.accessories[side] : saved[side];
    const current = () => mounted && scene === scene3D;
    const { protector } = choice;
    if (current() && protector !== scene.cardModels.protectors.choices[side] && protectorItems.some(p => p.id === protector)) {
      const changed = await scene.cardModels.setProtector(side, protector).catch(error => console.warn('[Appearance] 卡背恢复失败', error));
      if (changed && editorOnly && current()) protectorRevision.value++;
    }
    if (editorOnly) return;
    for (const kind of ['stand', 'mate'] as const) {
      if (!current()) return;
      const id = choice[kind];
      const model = kind === 'stand' ? standPrefab(id, side) : mateModelPrefab(id);
      if (id && !model) continue;
      if (scene.peripherals.inspect().choices[side][kind] === id) continue;
      await scene.peripherals.replace(side, kind, id, model).catch(error => console.warn('[Appearance] 恢复失败', kind, error));
    }
  }));
}
function syncPerfFromStorage(scene?: DuelScene3D | null) {
  const latestPerf = readDuelPerformanceSettings();
  const changed =
    latestPerf.quality !== perfSettings.value.quality ||
    latestPerf.renderScale !== perfSettings.value.renderScale ||
    latestPerf.maxFps !== perfSettings.value.maxFps ||
    latestPerf.antialias !== perfSettings.value.antialias ||
    latestPerf.textureResolution !== perfSettings.value.textureResolution ||
    latestPerf.preferKtx2 !== perfSettings.value.preferKtx2 ||
    latestPerf.cutinEnabled !== perfSettings.value.cutinEnabled ||
    latestPerf.cardEffectsEnabled !== perfSettings.value.cardEffectsEnabled ||
    latestPerf.summonEffectsEnabled !== perfSettings.value.summonEffectsEnabled ||
    latestPerf.matesEnabled !== perfSettings.value.matesEnabled;
  if (!changed) return;
  perfSettings.value = latestPerf;
  scene?.applyPerformanceSettings(latestPerf);
}
async function syncExternalAppearance(scene: DuelScene3D, includeOpponent = !nativeState) {
  const task = async () => {
    await scene.ready;
    const current = () => mounted && scene === scene3D;
    if (!current()) return;
    syncPerfFromStorage(scene);
    const latestField = readFieldAppearance();
    Object.assign(savedAppearance, latestField);
    autoOpponentAppearance.value = latestField.autoOpponent;
    const saved = readAccessories();
    sessionAppearance.accessories[0] = { ...saved[0] };
    const syncOpponent = includeOpponent && !nativeState;
    if (syncOpponent) sessionAppearance.accessories[1] = { ...saved[1] };

    applyingExternalAppearance = true;
    try {
      if (current() && duelFieldAPI.getPlayerField().id !== latestField.near) {
        try {
          await duelFieldAPI.setPlayerField(latestField.near);
          if (current()) nearTheme.value = duelFieldAPI.getPlayerField().id;
        } catch (error) {
          console.warn('[Appearance] 我方场地同步失败', latestField.near, error);
        }
      }
      if (syncOpponent && current() && duelFieldAPI.getOpponentField().id !== latestField.far) {
        try {
          await duelFieldAPI.setOpponentField(latestField.far);
          if (current()) farTheme.value = duelFieldAPI.getOpponentField().id;
        } catch (error) {
          console.warn('[Appearance] 对方场地同步失败', latestField.far, error);
        }
      }
      const graveTasks: Array<Promise<unknown>> = [];
      if (current() && graveKits.near !== latestField.nearGrave) {
        graveTasks.push(
          scene.setGraveKit('near', latestField.nearGrave)
            .then(ok => { if (ok && current()) graveKits.near = latestField.nearGrave; })
            .catch(error => console.warn('[Appearance] 我方墓地套件同步失败', latestField.nearGrave, error)),
        );
      }
      if (syncOpponent && current() && graveKits.far !== latestField.farGrave) {
        graveTasks.push(
          scene.setGraveKit('far', latestField.farGrave)
            .then(ok => { if (ok && current()) graveKits.far = latestField.farGrave; })
            .catch(error => console.warn('[Appearance] 对方墓地套件同步失败', latestField.farGrave, error)),
        );
      }
      const sides = syncOpponent ? ([0, 1] as const) : ([0] as const);
      let protectorChanged = false;
      let mateChanged = false;
      await Promise.all([
        ...graveTasks,
        ...sides.map(async side => {
          const choice = saved[side];
          if (current() && choice.protector !== scene.cardModels.protectors.choices[side] &&
              protectorItems.some(p => p.id === choice.protector)) {
            const changed = await scene.cardModels.setProtector(side, choice.protector)
              .catch(error => console.warn('[Appearance] 卡背同步失败', error));
            if (changed) protectorChanged = true;
          }
          for (const kind of ['stand', 'mate'] as const) {
            if (!current()) return;
            const id = choice[kind];
            const model = kind === 'stand' ? standPrefab(id, side) : mateModelPrefab(id);
            if (id && !model) continue;
            if (scene.peripherals.inspect().choices[side][kind] === id) continue;
            const changed = await scene.peripherals.replace(side, kind, id, model)
              .catch(error => console.warn('[Appearance] 桌宠/伴侣台同步失败', kind, error));
            if (changed) mateChanged = true;
          }
        }),
      ]);
      if (current()) {
        if (protectorChanged) protectorRevision.value++;
        if (mateChanged) mateRevision.value++;
      }
    } finally {
      applyingExternalAppearance = false;
    }
  };
  externalAppearanceSyncChain = externalAppearanceSyncChain.then(task, task);
  return externalAppearanceSyncChain;
}
function onAppearanceStorageSync(event: StorageEvent) {
  if (
    event.key !== null &&
    event.key !== MATE_KEY &&
    event.key !== PROTECTOR_KEY &&
    event.key !== FIELD_APPEARANCE_KEY &&
    event.key !== DUEL_PERFORMANCE_KEY
  ) {
    return;
  }
  const scene = scene3D;
  if (!mounted || !scene) return;
  if (sceneInitializing.value) {
    pendingExternalAppearanceSync = true;
    return;
  }
  void syncExternalAppearance(scene, !nativeState).catch(console.warn);
}
watch(() => props.active, active => {
  const scene = scene3D;
  if (active && scene && !sceneInitializing.value) {
    void syncExternalAppearance(scene, !nativeState).catch(console.warn);
  }
});
function setAutoOpponentAppearance(enabled: boolean) {
  autoOpponentAppearance.value = Boolean(enabled);
  if (autoOpponentAppearance.value) {
    manualOpponentOverrides.field = false;
    manualOpponentOverrides.grave = false;
    manualOpponentOverrides.mate = false;
    manualOpponentOverrides.stand = false;
    manualOpponentOverrides.protector = false;
  }
  saveAppearance({ autoOpponent: autoOpponentAppearance.value });
}
const graveLoading = reactive({ near: true, far: true });
const graveError = ref('');
const mateLoading = ref(false);
const protectorLoading = ref(false);
async function changeGraveKit(side: GraveSide, id: string) {
  if (!scene3D || graveLoading[side]) return;
  graveLoading[side] = true;
  graveError.value = '';
  try {
    if (await scene3D.setGraveKit(side, id)) {
      graveKits[side] = id;
      if (side === 'far') manualOpponentOverrides.grave = true;
      saveAppearance(side === 'near' ? { nearGrave: id } : { farGrave: id });
    }
  } catch (error) {
    graveError.value = '墓地套件加载失败，已保留当前套件。';
    console.error('[GraveKit]', side, id, error);
  } finally {
    graveLoading[side] = false;
  }
}
function previewSourceEffect(kind: string) {
  if (!scene3D || !nativeState) return;
  if (kind === 'performance-reset') {
    scene3D.frameProfile.reset();
    return;
  }
  if (kind.startsWith('confirmation:')) {
    scene3D.confirmations.preview(kind.slice(13), nativeState);
    return;
  }
  if (kind === 'clear') {
    scene3D.confirmations.clear();
    scene3D.cardModels.clearActions();
    closeConfirmation();
    scene3D.duelEffects.clear();
    scene3D.chainSpots.clear();
    scene3D.cinematics.clear();
    return;
  }
  if (kind.startsWith('cinematic:')) {
    const [, sample, count, code, side, stop] = kind.split(':');
    scene3D.duelEffects.clear();
    scene3D.chainSpots.clear();
    void scene3D.cinematics.preview(
      sample,
      nativeState,
      Number(count),
      Number(code),
      Number(side),
      stop ? Number(stop) : undefined,
    );
    return;
  }
  scene3D.cinematics.clear();
  if (!['summon', 'attack'].includes(kind)) {
    const [sample, tier, attribute] = kind.split(':');
    scene3D.duelEffects.preview(sample, tier === 'high', nativeState, Number(attribute) || 16);
    return;
  }
  const state = {
    ...nativeState,
    cards: [{ code: 0, name: '演出预览', controller: 0, location: 4, sequence: 2, position: 1, level: 4 }],
  };
  scene3D.duelEffects.event(
    {
      index: -1,
      opcode: kind === 'summon' ? 60 : 110,
      raw: kind === 'summon' ? '3c0000000000040201' : '6e0004020101040201',
    },
    state,
  );
}
function updateSourcePhase(state: NativeState) {
  scene3D?.phaseButton.setHint(phaseChoices(state.prompt).length > 0 && !state.prompt?.choices.some(c => c.card));
  const text: Record<string, string> = { DP: 'Draw', SP: 'Standby', M1: 'Main1', BP: 'Battle', M2: 'Main2', EP: 'End' };
  scene3D?.phaseButton.setState(
    state.turn,
    state.turnPlayer,
    text[nativePhase(state.phase)],
    !state.fault && phaseChoices(state.prompt).length > 0,
    sourcePhaseBelow(state),
  );
}
async function presentNativeState(
  state: NativeState, player: number, resync: boolean, onFrame: (frame: NativeState) => void,
): Promise<PresentationResult> {
  const scene = scene3D;
  if (!scene || !nativeBridge) return { status: 'cancelled' };
  scene.wake?.();
  if (scene.faulted) return { status: 'failed', error: sceneError.value };
  interruptPresentation?.({ status: 'cancelled' });
  const epoch = ++presentEpoch;
  const interrupted = new Promise<PresentationResult>(resolve => { interruptPresentation = resolve; });
  try {
    return await Promise.race([playNativeState(epoch, state, player, resync, onFrame), interrupted]);
  } catch (error) {
    if (epoch !== presentEpoch || scene3D !== scene) return { status: 'cancelled' };
    console.error('[DuelBoard3D] 决斗演出失败', error);
    sceneError.value = '决斗演出失败，请重建场景以同步当前对局。';
    nativeBridge?.playback?.cancel();
    return { status: 'failed', error };
  } finally {
    if (epoch === presentEpoch) interruptPresentation = undefined;
  }
}
let interruptPresentation: ((result: PresentationResult) => void) | undefined;
async function playNativeState(
  epoch: number,
  state: NativeState,
  player: number,
  resync: boolean,
  onFrame: (frame: NativeState) => void,
): Promise<PresentationResult> {
  const scene = scene3D;
  if (!nativeBridge || !scene) return { status: 'cancelled' } as const;
  flushPresentationWaits();
  await scene.ready;
  if (epoch !== presentEpoch || scene3D !== scene || !nativeBridge) return { status: 'cancelled' };
  const chainViewerChanged = tossViewer.value !== player;
  tossViewer.value = player;
  scene3D.cinematics.tossViewer = player;
  scene3D.cinematics.onToss = results => { tossResults.value = results; };
  scene3D.messages.setPaused(true);
  scene3D.messages.cancel();
  scene3D.nativePresentation = true;
  const newDuel = !resync && !!state.session && nativeState?.session !== state.session;
  const resetChainSpots = resync || nativeState?.session !== state.session;
  const previousState = !resetChainSpots && nativeState ? nativeState : state;
  let statusCards = previousState.cards;
  try {
    introActive.value = newDuel;
    scene.phaseButton.visible = !newDuel;
    if (newDuel) { resumePlayback(); setDuelAccelerating(false); fieldBgmPlayer.stopBgm(); }
    if (resetChainSpots || chainViewerChanged) scene3D.resetHandInteraction();
    if (resetChainSpots) {
      playablePrompt = '';
      scene3D.peripherals.endGuide();
      scene3D.duelEffects.clear();
      scene3D.chainSpots.clear();
      scene3D.cinematics.clear();
      closeConfirmation();
      if (!newDuel) scene3D.confirmations.rebuild(state);
    }
    if (!newDuel) {
      scene3D.duelEffects.seedCards(statusCards);
      scene3D.cinematics.seedState(previousState);
      scene3D.confirmations.seedCards(previousState.cards);
    }
    scene3D.cinematics.onSummonSkip = seconds => nativeBridge?.playback?.advancePresentation(seconds);
    if (nativeBridge.playback) {
      nativeBridge.playback.onPosition = card => scene3D!.cardModels.presentPosition(card);
      nativeBridge.playback.cardType = code => scene3D!.cardModels.cardType(code);
      nativeBridge.playback.onToken = (kind, card) => kind === 'in'
        ? scene3D!.cardModels.presentTokenIn(card) : scene3D!.cardModels.presentTokenOut(card);
    }
    nativeBridge.onEvent = (event, next) => {
      if (scene3D?.frameProfile.capture.active && ![6, 7].includes(event.opcode))
        scene3D.frameProfile.capture.mark('duel-message', { index: event.index, opcode: event.opcode,
          turn: state.turn, phase: state.phase });
      scene3D?.peripherals.event(event, code => scene3D!.cardModels.cardType(code));
      if (event.opcode === 40) scene3D?.peripherals.setPlayableGuide(parseInt(event.raw.slice(2, 4), 16) === 0);
      else if (event.opcode === 3) scene3D?.peripherals.setPlayableGuide(false);
      else if (event.opcode === 5) scene3D?.peripherals.endGuide();
      // MSG_ATTACK only declares the attack; response windows precede MSG_BATTLE's motion.
      else if (event.opcode === 111) scene3D?.peripherals.mateAction(
        parseInt(event.raw.slice(2, 4), 16) as 0 | 1, 'Attack');
      const ordinary = scene3D?.duelEffects.event(event, state, next) ?? 0;
      const cinematic = scene3D?.cinematics.event(event, state, next) ?? 0;
      scene3D?.chainSpots.event(event, event.opcode === 72 ? scene3D.cinematics.chainResolveDelay : 0);
      const confirmation = scene3D?.confirmations.event(event, state) ?? 0;
      return confirmation instanceof Promise ? confirmation : Math.max(ordinary, cinematic, confirmation);
    };
    const catalog = await nativeFaces.catalog();
    if (epoch !== presentEpoch || scene3D !== scene) return { status: 'cancelled' };
    scene3D.cinematics.coinEnabled = !minimal.value && tossEnabled.value.coin;
    scene3D.cinematics.diceEnabled = !minimal.value && tossEnabled.value.dice;
    scene.cardModels.setStatusCatalog(catalog);
    scene.duelEffects.setCatalog(catalog);
    scene.cinematics.setCatalog(catalog);
    scene.confirmations.setCatalog(catalog);
    if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
    const initial = newDuel ? sourceDuelStartState(state) : undefined;
    if (initial) {
      scene3D.confirmations.rebuild(initial);
      scene3D.duelEffects.seedCards(initial.cards);
      scene3D.cinematics.seedState(initial);
      statusCards = initial.cards;
    }
    await Promise.all([scene3D.cinematics.prepare(state), scene3D.confirmations.prepare(state)]);
    if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
    if (initial) {
      nativeBridge.apply(initial, player);
      // DuelBGManager enables AutoAcc after loading, before the deck/DUEL presentation.
      setDuelAccelerating(duelAutoAcc.value);
      await waitPresentation(scene3D.cardModels.decks.showEntrance());
      if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
      const startDuration = await scene3D.cinematics.startDuel();
      if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
      await waitPresentation(startDuration);
      if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
      fieldBgmPlayer.playBgmNormal(nearTheme.value, typeof farTheme !== 'undefined' ? farTheme.value : undefined);
    }
  } finally {
    if (epoch === presentEpoch && scene3D === scene) {
      introActive.value = false;
      scene.phaseButton.visible = nativeMode.value;
      flushPresentationWaits();
    }
  }
  if (resetChainSpots) scene3D.cardModels.setDisquietState(state, player);
  nativeBridge.onFrame = frame => {
    if (epoch !== presentEpoch || !nativeMode.value || !scene3D) return;
    statusCards = sourceCardQueryValues(frame.fieldEvents?.at(-1), statusCards);
    scene3D?.cardModels.setStatusCards(statusCards);
    updateFieldInfo(frame, statusCards);
    scene3D?.cardModels.setDisquietState(frame, player);
    scene3D?.cardModels.setCounterState(frame, player);
    onFrame(frame);
    updateSourcePhase(frame);
  };
  const playback = nativeBridge.playback;
  const priorResult = playback?.result;
  state = await nativeBridge.present(state, player, resync);
  if (playback?.result !== priorResult && playback?.result?.status === 'cancelled') return playback.result;
  if (epoch !== presentEpoch || !nativeMode.value || !scene3D || !nativeBridge) return { status: 'cancelled' };
  scene3D.peripherals.syncState(state, code => scene3D!.cardModels.cardType(code), resync || newDuel);
  if (resetChainSpots || chainViewerChanged) scene3D.chainSpots.rebuild(state);
  scene3D.cardModels.setStatusCards(state.cards);
  updateFieldInfo(state);
  if (state.prompt && state.prompt.id !== playablePrompt && !state.winner) {
    playablePrompt = state.prompt.id;
    scene3D.peripherals.setPlayableGuide(state.prompt.player === 0);
  } else if (state.winner) scene3D.peripherals.endGuide();
  scene3D.cardModels.setDisquietState(state, player);
  scene3D.cardModels.setCounterState(state, player);
  updateSourcePhase(state);
  return { status: 'completed' };
}
function applyNativeSelection(state: NativeState, player: number) {
  nativeBridge?.selection(state, player);
}
function onNativeBusy(value: boolean) {
  if (scene3D?.frameProfile.capture.active)
    scene3D.frameProfile.capture.mark(value ? 'action-start' : 'action-end', {
      turn: nativeState?.turn, phase: nativeState?.phase, messageCount: nativeState?.messageCount });
  scene3D?.wake?.();
  nativeBusy.value = value;
  if (value) scene3D?.peripherals.endGuide();
  if (value && scene3D) duelCardAPI.dispatch({ type: 'clear-response' });
}
function bindNativeFaces() {
  duelCardAPI.setFaceResolver((card, scale) => nativeFaces.getFieldFace(card, scale));
}
let nativeInteraction: NativeInteractionState | undefined;
function setNativeInteraction(interaction: NativeInteractionState) {
  nativeInteraction = interaction;
  scene3D?.interactions.setState(interaction);
  scene3D?.confirmations.select(interaction.inspected);
}
let selectableZones: string[] = [];
function setNativePlaces(zones: string[]) {
  selectableZones = [...zones];
  scene3D?.setSelectableZones(zones, nativeState?.prompt?.id);
}
function toggleNativeMode() {
  presentEpoch++;
  interruptPresentation?.({ status: 'cancelled' });
  interruptPresentation = undefined;
  introActive.value = false;
  flushPresentationWaits();
  nativeMode.value = !nativeMode.value;
  scene3D?.messages.setPaused(true);
  scene3D?.messages.cancel();
  nativeBridge?.clear();
  nativeInteraction = undefined;
  setNativePlaces([]);
  if (scene3D) {
    scene3D.resetHandInteraction();
    scene3D.cinematics.clear();
    scene3D.duelEffects.clear();
    scene3D.chainSpots.clear();
    scene3D.interactions.clear();
    scene3D.confirmations.clear();
    closeConfirmation();
    scene3D.phaseButton.visible = nativeMode.value;
    scene3D.nativePresentation = nativeMode.value;
  }
  if (!nativeMode.value) {
    nativeBridge?.clear();
    nativeState = null;
    duelCardAPI.setFaceResolver(null);
    resetDuel();
  } else bindNativeFaces();
}
function applyNativeState(state: NativeState, _player: number, _resync: boolean) {
  if (!scene3D || !nativeBridge) return;
  scene3D.messages.setPaused(true);
  scene3D.messages.cancel();
  nativeState = state;
  updateSourcePhase(state);
  currentPhase.value = nativePhase(state.phase);
  syncLpAndPhases();
}

const phases: DuelPhase[] = ['DP', 'SP', 'M1', 'BP', 'M2', 'EP'];
const currentPhase = ref<DuelPhase>('M1');
const hoveredZoneLabel = ref<string | null>(null);
const hoveredPileZone = ref<string | null>(null);
const cameraMode = ref<CameraViewMode>(CameraViewMode.MasterDuel3D);

// 双侧场地状态 (48 款完全独立，零关联)
const nearTheme = toRef(sessionAppearance, 'near');
const farTheme = toRef(sessionAppearance, 'far');
let releaseSessionPins: (() => void) | undefined;
async function prepareDuelStart(
  decks: readonly string[],
  windbot: boolean,
  notify: DuelPreloadNotify,
  signal: AbortSignal,
  meta?: { opponentMode?: 'pilot' | 'manual'; botStrategy?: string; hintText?: string },
) {
  const scene = scene3D;
  if (!scene || sceneError.value) throw Error('决斗场尚未就绪，请点击「重试初始化」。');
  await scene.ready;
  if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');
  syncPerfFromStorage(scene);
  const latestField = readFieldAppearance();
  Object.assign(savedAppearance, latestField);
  autoOpponentAppearance.value = latestField.autoOpponent;
  const savedAccessories = readAccessories();
  const savedNear = savedAccessories[0];
  const savedFar = savedAccessories[1];
  const peripheralChoices = scene.peripherals.inspect().choices;
  const protectorChoices = scene.cardModels.protectors.choices;
  const targetNearField = latestField.near;
  const targetNearGrave = latestField.nearGrave;
  const targetNearMate = savedNear.mate;
  const targetNearStand = savedNear.stand;
  const targetNearProtector = savedNear.protector;
  let targetFarField = latestField.far;
  let targetFarGrave = latestField.farGrave;
  let targetFarMate = savedFar.mate;
  let targetFarStand = savedFar.stand;
  let targetFarProtector = savedFar.protector;

  let autoApplied: ResolvedOpponentAppearance | null = null;
  if (autoOpponentAppearance.value && meta?.opponentMode !== 'manual') {
    autoApplied = resolveOpponentAppearance({
      deckText: decks[1],
      pilotId: meta?.botStrategy && meta.botStrategy !== 'auto' && meta.botStrategy !== 'default' ? meta.botStrategy : undefined,
      hintText: meta?.hintText,
    });
    if (!manualOpponentOverrides.field) targetFarField = autoApplied.field;
    if (!manualOpponentOverrides.grave) targetFarGrave = autoApplied.grave;
    if (!manualOpponentOverrides.stand) targetFarStand = autoApplied.stand;
    if (!manualOpponentOverrides.mate) targetFarMate = autoApplied.mate;
    if (!manualOpponentOverrides.protector) targetFarProtector = autoApplied.protector;
    console.info('[MDPro3-ST] Opponent appearance resolved', {
      pilot: autoApplied.matchedPilotId,
      rule: autoApplied.matchedRule,
      field: targetFarField,
      grave: targetFarGrave,
      mate: targetFarMate,
      stand: targetFarStand,
      protector: targetFarProtector,
      randomized: autoApplied.randomized,
    });
  }

  const appearance = {
    graves: [targetNearGrave, targetFarGrave],
    protectors: [targetNearProtector, targetFarProtector],
    mates: [targetNearMate, targetFarMate],
    stands: [targetNearStand, targetFarStand],
    skipCutins: !perfSettings.value.cutinEnabled,
    skipCardEffects: !perfSettings.value.cardEffectsEnabled,
    skipMates: !perfSettings.value.matesEnabled,
    skipOptional: minimal.value || perfSettings.value.quality === 'performance',
    skipCloseups: minimal.value || !closeupEnabled.value,
  };
  backgroundWarmup?.abort();
  backgroundWarmup = null;
  const result = await prepareDuelBytes(decks, [targetNearField, targetFarField],
    fieldBgmPlayer.reserveDuelBgm(targetNearField, targetFarField), windbot, notify, signal, appearance);
  try {
    if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');

    const nearNeedsSync =
      nearTheme.value !== targetNearField ||
      graveKits.near !== targetNearGrave ||
      peripheralChoices[0].stand !== targetNearStand ||
      peripheralChoices[0].mate !== targetNearMate ||
      protectorChoices[0] !== targetNearProtector;
    const farNeedsSync =
      Boolean(autoApplied) ||
      farTheme.value !== targetFarField ||
      graveKits.far !== targetFarGrave ||
      peripheralChoices[1].stand !== targetFarStand ||
      peripheralChoices[1].mate !== targetFarMate ||
      protectorChoices[1] !== targetFarProtector;

    if (nearNeedsSync || farNeedsSync) {
      notify({ ...result.progress, stage: nearNeedsSync && !farNeedsSync ? '正在同步我方场地与外观' : '正在布置双方场地与外观' });
      applyingAutoOpponent = true;
      applyingExternalAppearance = true;
      let mateUpdated = false;
      let protectorUpdated = false;
      try {
        if (duelFieldAPI.getPlayerField().id !== targetNearField) {
          try {
            await duelFieldAPI.setPlayerField(targetNearField);
            nearTheme.value = duelFieldAPI.getPlayerField().id;
          } catch (cause) {
            console.warn('[Appearance] 我方场地切换失败，沿用当前场地', targetNearField, cause);
          }
        }
        if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');
        if (duelFieldAPI.getOpponentField().id !== targetFarField) {
          try {
            await duelFieldAPI.setOpponentField(targetFarField);
            farTheme.value = duelFieldAPI.getOpponentField().id;
          } catch (cause) {
            console.warn('[OpponentAppearance] 对手场地切换失败，沿用当前场地', targetFarField, cause);
          }
        }
        if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');
        const tasks: Array<Promise<unknown>> = [];
        if (graveKits.near !== targetNearGrave) {
          tasks.push(
            scene.setGraveKit('near', targetNearGrave)
              .then(ok => { if (ok) graveKits.near = targetNearGrave; })
              .catch(cause => console.warn('[Appearance] 我方墓地套件切换失败', targetNearGrave, cause)),
          );
        }
        if (graveKits.far !== targetFarGrave) {
          tasks.push(
            scene.setGraveKit('far', targetFarGrave)
              .then(ok => { if (ok) graveKits.far = targetFarGrave; })
              .catch(cause => console.warn('[OpponentAppearance] 对手墓地套件切换失败', targetFarGrave, cause)),
          );
        }
        tasks.push((async () => {
          if (scene.peripherals.inspect().choices[0].stand !== targetNearStand) {
            const nearStandModel = standPrefab(targetNearStand, 0);
            if (!targetNearStand || nearStandModel) {
              const ok = await scene.peripherals.replace(0, 'stand', targetNearStand, nearStandModel)
                .catch(cause => console.warn('[Appearance] 我方伴侣台切换失败', targetNearStand, cause));
              if (ok) mateUpdated = true;
            }
          }
          if (scene.peripherals.inspect().choices[0].mate !== targetNearMate) {
            const nearMateModel = mateModelPrefab(targetNearMate);
            if (!targetNearMate || nearMateModel) {
              const ok = await scene.peripherals.replace(0, 'mate', targetNearMate, nearMateModel)
                .catch(cause => console.warn('[Appearance] 我方桌宠切换失败', targetNearMate, cause));
              if (ok) mateUpdated = true;
            }
          }
        })());
        tasks.push((async () => {
          if (scene.peripherals.inspect().choices[1].stand !== targetFarStand) {
            const farModel = standPrefab(targetFarStand, 1);
            if (!targetFarStand || farModel) {
              const ok = await scene.peripherals.replace(1, 'stand', targetFarStand, farModel)
                .catch(cause => console.warn('[OpponentAppearance] 对手伴侣台切换失败', targetFarStand, cause));
              if (ok) mateUpdated = true;
            }
          }
          if (scene.peripherals.inspect().choices[1].mate !== targetFarMate) {
            const model = mateModelPrefab(targetFarMate);
            if (!targetFarMate || model) {
              const ok = await scene.peripherals.replace(1, 'mate', targetFarMate, model)
                .catch(cause => console.warn('[OpponentAppearance] 对手桌宠切换失败', targetFarMate, cause));
              if (ok) mateUpdated = true;
            }
          }
        })());
        if (scene.cardModels.protectors.choices[0] !== targetNearProtector &&
            protectorItems.some(p => p.id === targetNearProtector)) {
          tasks.push(
            scene.cardModels.setProtector(0, targetNearProtector)
              .then(ok => { if (ok) protectorUpdated = true; })
              .catch(cause => console.warn('[Appearance] 我方卡背切换失败', targetNearProtector, cause)),
          );
        }
        if (scene.cardModels.protectors.choices[1] !== targetFarProtector &&
            protectorItems.some(p => p.id === targetFarProtector)) {
          tasks.push(
            scene.cardModels.setProtector(1, targetFarProtector)
              .then(ok => { if (ok) protectorUpdated = true; })
              .catch(cause => console.warn('[OpponentAppearance] 对手卡背切换失败', targetFarProtector, cause)),
          );
        }
        await Promise.all(tasks);
        if (mateUpdated) mateRevision.value++;
        if (protectorUpdated) protectorRevision.value++;
        manualOpponentOverrides.field = false;
        manualOpponentOverrides.grave = false;
        manualOpponentOverrides.mate = false;
        manualOpponentOverrides.stand = false;
        manualOpponentOverrides.protector = false;
      } finally {
        applyingAutoOpponent = false;
        applyingExternalAppearance = false;
      }
    }

    notify({ ...result.progress, stage: '正在初始化卡库并进入决斗' });
    if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');
    const catalog = await nativeFaces.catalog();
    if (signal.aborted || scene3D !== scene) throw new DOMException('开局准备已取消', 'AbortError');
    scene.cardModels.setStatusCatalog(catalog); scene.cinematics.setCatalog(catalog);
  } catch (error) {
    result.release();
    throw error;
  }
  let committed = false;
  return {
    rollback() { if (!committed) result.release(); },
    commit() {
      committed = true;
      sessionAppearance.accessories[0] = { ...scene.peripherals.inspect().choices[0], protector: scene.cardModels.protectors.choices[0] };
      sessionAppearance.accessories[1] = { ...scene.peripherals.inspect().choices[1], protector: scene.cardModels.protectors.choices[1] };
      releaseSessionPins?.();
      releaseSessionPins = result.release;
      nativeFaces.pinForDuel(result.codes);
      if (scene !== scene3D || !hostVisible.value || !props.active || document.hidden) return;
      // Start Turn 1 immediately; gently warm only Priority-1 audio/BGM/Cutins with low CPU/GPU overhead so weak PCs stay smooth.
      const bg = new AbortController();
      backgroundWarmup = bg;
      void fieldSoundPlayer.preload(result.soundNames, bg.signal);
      const streamTimer = window.setTimeout(() => {
        if (!bg.signal.aborted && scene3D === scene) {
          void streamBackgroundDuelFiles(result.backgroundFiles, bg.signal, { maxPriority: 1 }).catch(() => {});
        }
      }, 1000);
      const warmupTimer = window.setTimeout(() => {
        if (!bg.signal.aborted && scene3D === scene && perfSettings.value.cutinEnabled && !minimal.value && perfSettings.value.quality !== 'performance') {
          void scene.cinematics.prepareDeckBackground(result.codes, bg.signal).catch(() => {});
        }
      }, 2500);
      bg.signal.addEventListener('abort', () => {
        window.clearTimeout(streamTimer);
        window.clearTimeout(warmupTimer);
      }, { once: true });
      console.info('[MDPro3-ST] Duel core ready; gentle priority-1 warmup queued', {
        coreFiles: result.files.length,
        priority1BackgroundFiles: result.backgroundFiles.filter(f => (f.priority ?? 1) <= 1).length,
        sounds: result.soundNames.length,
        coreBytes: result.progress.totalBytes,
        cards: result.codes.length,
      });
    },
  };
}
const isLoadingNear = ref(false);
const isLoadingFar = ref(false);
const fieldError = ref('');
const show96Matrix = ref(false);

// 控制台模式 ('fsm' 原厂决斗协议模拟 | 'direct' 强制跳转)
const controllerMode = ref<'fsm' | 'direct'>('fsm');
const phaseTargetSide = ref<'player' | 'opponent'>('player');

// 场地破裂状态机阶段控制 (Phase 1 ~ 4)
const currentNearPhase = ref<1 | 2 | 3 | 4>(1);
const currentFarPhase = ref<1 | 2 | 3 | 4>(1);
const playerLp = ref(8000);
const oppoLp = ref(8000);

const isClimaxActive = computed(() => {
  return playerLp.value < 2000 || oppoLp.value < 2000;
});

const isBgmMuted = ref(fieldBgmPlayer.getIsMuted());
const bgmVolume = ref(Math.round(fieldBgmPlayer.getVolume() * 100));
const activeBgmName = ref(fieldBgmPlayer.getCurrentBgmName());
const isSeMuted = ref(fieldSoundPlayer.getIsMuted());
const seVolume = ref(Math.round(fieldSoundPlayer.getVolume() * 100));
const showAudioSettings = ref(false);

function syncBgmUiState() {
  isBgmMuted.value = fieldBgmPlayer.getIsMuted();
  bgmVolume.value = Math.round(fieldBgmPlayer.getVolume() * 100);
  activeBgmName.value = fieldBgmPlayer.getCurrentBgmName();
}
function syncSeUiState() {
  isSeMuted.value = fieldSoundPlayer.getIsMuted();
  seVolume.value = Math.round(fieldSoundPlayer.getVolume() * 100);
}
let unbindBgmPlayer: (() => void) | undefined;
let unbindSoundPlayer: (() => void) | undefined;

const currentBgmTitle = computed(() => {
  void showAudioSettings.value;
  const active = activeBgmName.value || fieldBgmPlayer.getCurrentBgmName();
  const idx = fieldBgmPlayer.getBgmIndexByMat(nearTheme.value);
  if (active) return active;
  if (idx === undefined) return `BGM_DUEL (${nearTheme.value})`;
  if (isClimaxActive.value) {
    return `BGM_DUEL_CLIMAX_${String(idx).padStart(2, '0')}`;
  }
  return `BGM_DUEL_NORMAL_${String(idx).padStart(2, '0')}`;
});

function toggleBgm() {
  isBgmMuted.value = fieldBgmPlayer.toggleMute();
}

function onBgmVolumeChange(e: Event) {
  const val = Number((e.target as HTMLInputElement).value);
  bgmVolume.value = val;
  fieldBgmPlayer.setVolume(val / 100);
  if (val > 0 && isBgmMuted.value) {
    isBgmMuted.value = fieldBgmPlayer.toggleMute();
  }
}

function toggleSe() {
  isSeMuted.value = fieldSoundPlayer.toggleMute();
}

function onSeVolumeChange(e: Event) {
  const val = Number((e.target as HTMLInputElement).value);
  seVolume.value = val;
  fieldSoundPlayer.setVolume(val / 100);
  if (val > 0 && fieldSoundPlayer.getIsMuted()) {
    isSeMuted.value = fieldSoundPlayer.toggleMute();
  }
}

function toggleAudioSettings() {
  showAudioSettings.value = !showAudioSettings.value;
}

function getPhaseLabel(p: number): string {
  switch (p) {
    case 1:
      return '完好常态';
    case 2:
      return '轻度裂痕';
    case 3:
      return '严重破损';
    case 4:
      return '终局崩塌';
    default:
      return `Phase ${p}`;
  }
}

function syncLpAndPhases() {
  if (!scene3D) return;
  const orch = scene3D.getOrchestrator();
  playerLp.value = orch.life0;
  oppoLp.value = orch.life1;
  currentNearPhase.value = orch.bgPhase0 as 1 | 2 | 3 | 4;
  currentFarPhase.value = orch.bgPhase1 as 1 | 2 | 3 | 4;
}

function triggerDamage(amount: number) {
  if (!scene3D) return;
  const orch = scene3D.getOrchestrator();
  const isPlayer = phaseTargetSide.value === 'player';
  const playerIdx: 0 | 1 = isPlayer ? 0 : 1;
  const curLp = isPlayer ? orch.life0 : orch.life1;
  const finalLp = Math.max(0, curLp - amount);
  scene3D.damage(playerIdx, amount, finalLp);
  syncLpAndPhases();
}

function triggerRecover(amount: number) {
  if (!scene3D) return;
  const orch = scene3D.getOrchestrator();
  const isPlayer = phaseTargetSide.value === 'player';
  const playerIdx: 0 | 1 = isPlayer ? 0 : 1;
  const curLp = isPlayer ? orch.life0 : orch.life1;
  const finalLp = Math.min(8000, curLp + amount);
  scene3D.recover(playerIdx, finalLp);
  syncLpAndPhases();
}

function triggerLpUpdate(targetLp: number) {
  if (!scene3D) return;
  const isPlayer = phaseTargetSide.value === 'player';
  const playerIdx: 0 | 1 = isPlayer ? 0 : 1;
  scene3D.lpUpdate(playerIdx, targetLp);
  syncLpAndPhases();
}

function triggerHeroLose() {
  if (!scene3D) return;
  scene3D.heroLose();
  syncLpAndPhases();
}

function triggerRivalLose() {
  if (!scene3D) return;
  scene3D.rivalLose();
  syncLpAndPhases();
}

function triggerDraw() {
  if (!scene3D) return;
  scene3D.draw();
  syncLpAndPhases();
}

function triggerTap() {
  if (!scene3D) return false;
  const isPlayer = phaseTargetSide.value === 'player';
  return scene3D.tapField(isPlayer ? 0 : 1);
}

function resetDuel() {
  if (!scene3D) return;
  const orch = scene3D.getOrchestrator();
  orch.BackgroundFieldInitialize(8000, 8000, 8000);
  scene3D.setFieldPhase('both', 1, false);
  fieldBgmPlayer.playBgmNormal(nearTheme.value, farTheme.value);
  syncLpAndPhases();
}

function switchFieldPhase(p: 1 | 2 | 3 | 4) {
  if (!scene3D) return;
  const isPlayer = phaseTargetSide.value === 'player';
  if (isPlayer) {
    currentNearPhase.value = p;
    scene3D.setFieldPhase('player', p, true);
    const targetLp = p === 1 ? 8000 : p === 2 ? 6000 : p === 3 ? 3200 : 0;
    scene3D.getOrchestrator().life0 = targetLp;
    scene3D.getOrchestrator().bgPhase0 = p;
    playerLp.value = targetLp;
  } else {
    currentFarPhase.value = p;
    scene3D.setFieldPhase('opponent', p, true);
    const targetLp = p === 1 ? 8000 : p === 2 ? 6000 : p === 3 ? 3200 : 0;
    scene3D.getOrchestrator().life1 = targetLp;
    scene3D.getOrchestrator().bgPhase1 = p;
    oppoLp.value = targetLp;
  }
}

const cameraModeText = computed(() => {
  return cameraMode.value === CameraViewMode.MasterDuel3D ? 'Master Duel 3D' : '2D 俯视平面';
});

function getShortId(id: string): string {
  return id.replace(/^Mat_0*/, '');
}

function getCurrentThemeName(side: 'player' | 'opponent'): string {
  const currentId = side === 'player' ? nearTheme.value : farTheme.value;
  const item = FIELD_THEMES.find(t => t.id === currentId);
  return item ? `${item.name} (${item.id})` : currentId;
}

// 单独自由切换我方 (48 独立按钮直调)
async function setPlayerTheme(id: string) {
  if (isLoadingNear.value) return;
  if (nearTheme.value === id && fieldBgmPlayer.getCurrentMatId() === id) {
    return;
  }
  nearTheme.value = id;
  isLoadingNear.value = true;
  fieldError.value = '';
  try {
    await duelFieldAPI.setPlayerField(id);
    if (duelFieldAPI.getPlayerField().id !== id) throw Error('场地未能完成加载。');
    const bgmMode = fieldBgmPlayer.getBgmSettings().mode;
    if (bgmMode === 'player' || bgmMode === 'balanced') {
      fieldBgmPlayer.playBgmNormal(id, farTheme.value);
    }
  } catch (error) {
    nearTheme.value = duelFieldAPI.getPlayerField().id;
    fieldError.value = '场地加载失败，已保留当前场地。';
    console.error('[FieldTheme]', 'near', id, error);
  } finally {
    isLoadingNear.value = false;
  }
}

// 单独自由切换对方 (48 独立按钮直调)
async function setOpponentTheme(id: string) {
  if (isLoadingFar.value) return;
  farTheme.value = id;
  isLoadingFar.value = true;
  fieldError.value = '';
  try {
    await duelFieldAPI.setOpponentField(id);
    if (duelFieldAPI.getOpponentField().id !== id) throw Error('场地未能完成加载。');
    manualOpponentOverrides.field = true;
    const bgmMode = fieldBgmPlayer.getBgmSettings().mode;
    if (!introActive.value && (bgmMode === 'opponent' || bgmMode === 'balanced')) {
      fieldBgmPlayer.playBgmNormal(nearTheme.value, id);
    }
  } catch (error) {
    farTheme.value = duelFieldAPI.getOpponentField().id;
    fieldError.value = '场地加载失败，已保留当前场地。';
    console.error('[FieldTheme]', 'far', id, error);
  } finally {
    isLoadingFar.value = false;
  }
}

// 单独自由切换我方 (下拉联动)
async function onNearThemeChange() {
  await setPlayerTheme(nearTheme.value);
}

// 单独自由切换对方 (下拉联动)
async function onFarThemeChange() {
  await setOpponentTheme(farTheme.value);
}

function toggleCameraView() {
  if (!scene3D) return;
  const mode = scene3D.toggleViewMode();
  cameraMode.value = mode as CameraViewMode;
}

function triggerShake(heavy = false) {
  if (!scene3D) return;
  scene3D.shakeCamera(heavy);
}

function triggerAttackSurge() {
  if (!scene3D) return;
  scene3D.playAttackSurge();
}

function triggerDuelStartIntro() {
  if (!scene3D) return;
  scene3D.playDuelStartIntro();
}

function triggerConfirmFocus(side: 'near' | 'far') {
  if (!scene3D) return;
  scene3D.playConfirmFocus(side);
}

function resetCamera() {
  if (!scene3D) return;
  scene3D.resetCamera();
}

function handleKeyDown(e: KeyboardEvent) {
  if (!props.active || e.repeat || e.isComposing || e.defaultPrevented) return;
  if ((e.target as HTMLElement)?.closest('input, textarea, select, button, [contenteditable=true]')) return;
  if (nativeMode.value && e.code !== 'Space') return;
  if (e.code === 'Space') {
    e.preventDefault();
    toggleCameraView();
  } else if (e.code === 'KeyS') {
    triggerShake(true);
  } else if (e.code === 'KeyA') {
    triggerAttackSurge();
  } else if (e.code === 'KeyO') {
    triggerDuelStartIntro();
  } else if (e.code === 'KeyC') {
    resetCamera();
  } else if (e.code === 'KeyT') {
    triggerTap();
  } else if (e.code === 'KeyH') {
    triggerHeroLose();
  } else if (e.code === 'KeyR') {
    resetDuel();
  } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    const p = parseInt(e.code.replace('Digit', '')) as 1 | 2 | 3 | 4;
    switchFieldPhase(p);
  }
}

let sceneAttempt: AbortController | undefined;
function mountScene(container: HTMLDivElement, controller: AbortController): DuelScene3D {
  sceneInitProgress.value = { completed: 0, total: 10, stage: '正在初始化 3D 决斗场…' };
  let created: DuelScene3D | null = null;
  created = new DuelScene3D(
    container,
    { near: nearTheme.value, far: farTheme.value, nearGrave: graveKits.near, farGrave: graveKits.far },
    progress => {
      if (mounted && controller === sceneAttempt && (!created || scene3D === created)) sceneInitProgress.value = progress;
    },
    controller,
  );
  scene3D = created;
  created.onStatusHud = labels => {
    if (scene3D === created) statusHud.value = labels;
  };
  created.onPhaseReadyChange = ready => {
    if (scene3D === created) phaseReady.value = ready;
  };
  created.onDisplayChange = info => {
    if (scene3D === created) displayInfo.value = info;
  };
  created.setHudEnabled(nativeMode.value && !showDebug.value);
  displayInfo.value = created.displaySettings();
  presentationScale.value = 1;
  created.setHostVisible(hostVisible.value);
  created.onPresentationRate = scale => {
    if (scene3D === created) presentationScale.value = scale;
  };
  created.onRecoveryError = error => {
    if (!mounted || scene3D !== created) return;
    sceneError.value = '渲染中断，请重建 3D 场景。';
    interruptPresentation?.({ status: 'failed', error });
    interruptPresentation = undefined;
    presentEpoch++;
    introActive.value = false;
    flushPresentationWaits();
    nativeBridge?.clear();
    closeConfirmation();
    fieldSoundPlayer.stopDuelSounds();
  };
  liveAntialias.value = scene3D.getLiveAntialias();
  weakGpu.value = scene3D.isWeakGpu();
  syncSceneActive(sceneActive.value);
  scene3D.applyPerformanceSettings(perfSettings.value);
  scene3D.cardModels.closeups.enabled = !minimal.value && closeupEnabled.value;
  scene3D.cinematics.coinEnabled = !minimal.value && tossEnabled.value.coin;
  scene3D.cinematics.diceEnabled = !minimal.value && tossEnabled.value.dice;
  scene3D.setPlaybackSpeed(playbackSpeed.value);
  scene3D.setPlaybackPaused(presentationPaused.value);
  scene3D.setDuelSpeed(duelAccelerating.value ? duelAcc.value : 1);
  scene3D.setDebugZones(!nativeMode.value || showDebug.value);
  scene3D.phaseButton.visible = nativeMode.value;
  scene3D.onPhaseClick = () => nativeControls.value?.openPhases();
  let diagnosticsElapsed = 0;
  scene3D.presentationActive = () => !!nativeBridge?.playback?.playing || presentationWaits.size > 0;
  scene3D.onPresentationStep = dt => {
    nativeBridge?.playback?.tick(dt);
    for (const wait of presentationWaits) {
      wait.remaining -= dt;
      if (wait.remaining <= 0) { presentationWaits.delete(wait); wait.done(); }
    }
    diagnosticsElapsed += dt;
    if (showDebug.value && diagnosticsElapsed >= 0.2) {
      diagnosticsElapsed = 0;
      capturePresentationDiagnostics();
    }
  };
  scene3D.onCardClick = card =>
    nativeMode.value && !showDebug.value ? (nativeControls.value?.inspectCard(card) ?? false) : false;
  scene3D.onCardDismiss = () => {
    scene3D?.confirmations.select(null);
    nativeControls.value?.dismissCard();
  };
  scene3D.confirmations.onDialog = (cards, done, mode = 'confirm', event) => {
    closeConfirmation();
    confirmationEvent.value = event ?? null;
    confirmationMode.value = mode;
    confirmationDialog.value = cards;
    confirmDone = done;
  };
  const scene = scene3D;
  nativeBridge = new NativeFieldBridge(duelCardAPI, {
    reset: lp => {
      scene.setFieldPhase('both', 1, false);
      scene.getOrchestrator().BackgroundFieldInitialize(8000, lp[0], lp[1]);
      if (!introActive.value) fieldBgmPlayer.playBgmNormal(nearTheme.value, farTheme.value);
    },
    damage: (side, amount, lp) => scene.damage(side, amount, lp),
    recover: (side, lp) => scene.recover(side, lp),
    lpUpdate: (side, lp) => scene.lpUpdate(side, lp),
    win: player => {
      scene.getOrchestrator().onDuelEnd(player === 0 ? 'win' : player === 1 ? 'lose' : 'draw');
    },
  });
  bindNativeFaces();
  unbindNativeAction = duelCardAPI.onAction(request => {
    if (nativeMode.value && !nativeBusy.value) nativeControls.value?.submitAction(request.responseId, request.actionId);
  });
  cardRuntime.value = scene3D.cards;
  controlsMounted.value = true;
  messageSession.value = scene3D.messages;
  (window as any).duelScene = scene3D;
  scene3D.onZoneHover = zoneId => {
    hoveredZoneLabel.value = zoneId;
    hoveredPileZone.value = zoneId;
  };
  scene3D.onZoneClick = zoneId => {
    hoveredZoneLabel.value = `[SELECTED] ${zoneId}`;
    if (nativeMode.value) nativeControls.value?.chooseZone(zoneId);
  };

  // 双向绑定 FSM 状态机事件与响应式数据
  const orch = scene3D.getOrchestrator();
  syncLpAndPhases();
  const prevTransition = orch.onPhaseTransition;
  orch.onPhaseTransition = event => {
    prevTransition?.(event);
    if (event.side === 'player') currentNearPhase.value = event.toPhase as 1 | 2 | 3 | 4;
    else currentFarPhase.value = event.toPhase as 1 | 2 | 3 | 4;
    syncLpAndPhases();
  };

  // 监听全局接口广播事件 (无论是从 F12 控制台、酒馆脚本还是外部调 API，UI 均无缝响应式更新)
  unbindFieldListener = duelFieldAPI.onFieldChanged(event => {
    if (event.side === 'player') {
      nearTheme.value = event.theme.id;
    } else {
      farTheme.value = event.theme.id;
    }
    if (!applyingAutoOpponent && !applyingExternalAppearance && !sceneInitializing.value)
      saveAppearance(event.side === 'player' ? { near: event.theme.id } : { far: event.theme.id });
  });

  return scene;
}

async function initializeScene() {
  if (!mounted || !canvasContainer.value) return;
  sceneAttempt?.abort();
  const controller = sceneAttempt = new AbortController();
  let stage = '创建渲染器';
  sceneError.value = '';
  sceneInitializing.value = true;
  for (const side of graveSides) graveLoading[side] = true;
  try {
    const scene = mountScene(canvasContainer.value, controller);
    stage = '场景加载';
    await scene.ready;
    if (!mounted || scene3D !== scene) return;
    stage = '外观恢复';
    await restoreAccessories(scene);
    if (!mounted || scene3D !== scene) return;
    const kits = scene.inspectGraveKits();
    for (const side of graveSides) {
      if (kits[side]) graveKits[side] = kits[side].id;
    }
    graveError.value = '';
  } catch (error) {
    controller.abort(error);
    if (!mounted || sceneAttempt !== controller) return;
    const quality = perfSettings.value.quality;
    console.error('[DuelBoard3D] 决斗场初始化失败', { stage, quality, attempt: sceneInitProgress.value.initAttemptId,
      resources: resourceStats(controller.signal)?.inspect() }, error);
    const detail = (error instanceof Error ? error.message : String(error)).replace(/https?:\/\/\S+/g, '资源文件').slice(0, 120);
    sceneError.value = `决斗场初始化失败。请重试初始化后再开始决斗。 （${quality} · ${stage} · ${detail}）`;
    disposeScene();
  } finally {
    if (sceneAttempt !== controller) return;
    resourceStats(controller.signal)?.finish();
    for (const side of graveSides) graveLoading[side] = false;
    sceneInitializing.value = false;
    if (pendingExternalAppearanceSync && mounted && scene3D && !sceneError.value) {
      pendingExternalAppearanceSync = false;
      void syncExternalAppearance(scene3D, !nativeState).catch(console.warn);
    }
  }
}

async function retrySceneInitialization(resourcesRetried = false) {
  if (!mounted || !sceneError.value || retryingScene.value) return;
  retryingScene.value = true;
  try {
    if (!resourcesRetried) await retryMediaResources();
    if (!mounted) return;
    disposeScene();
    await initializeScene();
    if (mounted && scene3D && !sceneError.value && nativeMode.value) {
      nativeBridge?.playback?.setPaused(presentationPaused.value);
      const controls = typeof nativeControls === 'undefined' ? null : nativeControls.value;
      if (await controls?.restorePresentation()) return;
      if (!nativeState?.session) return;
      const latest = controls?.currentRecoverableState();
      const snapshot = latest?.state.session === nativeState.session ? latest : { state: nativeState, viewer: tossViewer.value };
      const result = await presentNativeState(snapshot.state, snapshot.viewer, true, () => {});
      if (result.status === 'failed' || result.status === 'cancelled') return;
      if (!sceneError.value && scene3D && nativeMode.value) {
        setNativePlaces(selectableZones);
        if (nativeInteraction) setNativeInteraction(nativeInteraction);
      }
    }
  } catch (error) {
    console.error('[DuelBoard3D] 重试资源失败', error);
    sceneError.value = '资源重试失败。请检查资源是否可用，再重试初始化。';
  } finally {
    retryingScene.value = false;
  }
}

function onResourcesRetried() {
  const scene = scene3D;
  if (sceneInitializing.value && scene) {
    void scene.ready.catch(() => retrySceneInitialization(true));
  } else void retrySceneInitialization(true);
}

// Track visibility even while the renderer is being rebuilt.
function onHostVisibility(event: MessageEvent) {
  if (event.source !== window.parent || event.origin !== location.origin) return;
  if (event.data?.type === 'mdpro3-duel:update-status' && event.data.status && typeof event.data.status === 'object') {
    const s = event.data.status as Partial<HostedExtensionUpdateState>;
    extUpdateStatus.value = {
      state: typeof s.state === 'string' ? s.state : 'idle',
      hasUpdate: Boolean(s.hasUpdate),
      canSelfUpdate: Boolean(s.canSelfUpdate),
      needsReload: Boolean(s.needsReload),
      currentVersion: typeof s.currentVersion === 'string' ? s.currentVersion : extUpdateStatus.value.currentVersion,
      message: typeof s.message === 'string' ? s.message : extUpdateStatus.value.message,
    };
    return;
  }
  if (event.data?.type === 'mdpro3-duel:check-hot-update') {
    if (hotUpdateSettings.value.enabled) void checkAndApplyHotUpdate({ force: true });
    return;
  }
  if (event.data?.type !== 'mdpro3-duel:host-visibility' || typeof event.data.visible !== 'boolean') return;
  const becameVisible = !hostVisible.value && event.data.visible;
  hostVisible.value = event.data.visible;
  fieldBgmPlayer.setHostVisible(hostVisible.value);
  fieldSoundPlayer.setHostVisible(hostVisible.value);
  if (becameVisible && scene3D && !sceneInitializing.value) {
    void syncExternalAppearance(scene3D, !nativeState).catch(console.warn);
  }
}

onMounted(() => {
  mounted = true;
  document.addEventListener('visibilitychange', onPageVisibility);
  window.addEventListener('message', onHostVisibility);
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('mdpro3:resources-retried', onResourcesRetried);
  window.addEventListener(DUEL_POST_REPORT_ACTION_EVENT, onPostReportActionSync);
  window.addEventListener('storage', onPostReportActionSync);
  window.addEventListener('storage', onAppearanceStorageSync);
  unbindHotUpdateStatus = onHotUpdateStatus(status => { hotUpdateStatus.value = status; });
  requestHostExtensionUpdateCheck(false);
  unbindBgmPlayer = fieldBgmPlayer.subscribe(syncBgmUiState);
  syncBgmUiState();
  unbindSoundPlayer = typeof fieldSoundPlayer.subscribe === 'function'
    ? fieldSoundPlayer.subscribe(syncSeUiState)
    : undefined;
  syncSeUiState();
  void hydrateCachedHotUpdate();
  void initializeScene();
});

function disposeScene() {
  sceneAttempt?.abort();
  backgroundWarmup?.abort();
  backgroundWarmup = null;
  presentEpoch++;
  interruptPresentation?.({ status: 'cancelled' });
  interruptPresentation = undefined;
  introActive.value = false;
  flushPresentationWaits();
  presentationWaits.clear();
  closeConfirmation();
  unbindNativeAction?.();
  unbindNativeAction = undefined;
  phaseReady.value = false;
  statusHud.value = [];
  displayInfo.value = undefined;
  if (unbindFieldListener) {
    unbindFieldListener();
    unbindFieldListener = null;
  }
  if (scene3D) {
    nativeBridge?.clear();
    nativeBridge = null;
    duelCardAPI.setFaceResolver(null);
    cardRuntime.value = null;
    messageSession.value = null;
    if ((window as any).duelScene === scene3D) delete (window as any).duelScene;
    scene3D.dispose();
    scene3D = null;
  } else canvasContainer.value?.replaceChildren();
}

onUnmounted(() => {
  mounted = false;
  releaseSessionPins?.();
  nativeFaces.pinForDuel([]);
  document.removeEventListener('visibilitychange', onPageVisibility);
  window.removeEventListener('message', onHostVisibility);
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('mdpro3:resources-retried', onResourcesRetried);
  window.removeEventListener(DUEL_POST_REPORT_ACTION_EVENT, onPostReportActionSync);
  window.removeEventListener('storage', onPostReportActionSync);
  window.removeEventListener('storage', onAppearanceStorageSync);
  unbindHotUpdateStatus?.();
  unbindHotUpdateStatus = undefined;
  unbindBgmPlayer?.();
  unbindBgmPlayer = undefined;
  unbindSoundPlayer?.();
  unbindSoundPlayer = undefined;
  disposeScene();
});

defineExpose({
  openAppearance: () => nativeControls.value?.openAppearance(),
});
</script>

<style scoped>
.scene-recovery {
  position: absolute;
  z-index: 10000;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: 90%;
  padding: 10px 14px;
  background: #101827;
  color: #fff;
}
.scene-recovery button { margin-inline-start: 8px; text-decoration: underline; }

.native-intro :deep(.source-duel-ui) { visibility: hidden; pointer-events: none; }
.source-toss-results {
  position: absolute;
  z-index: 100;
  top: 9%;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 20px;
  color: white;
  background: #10151ee8;
  text-align: center;
  pointer-events: none;
}
.source-toss-results p { margin: 6px 0; }
.md-duel-wrapper {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  user-select: none;
  background-color: #04060a;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
}

.md-canvas-container {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}

/* 顶部 HUD 布局 */
.md-hud-top {
  position: absolute;
  top: 1.5rem;
  left: 2rem;
  right: 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
  z-index: 10;
}

.md-lp-card {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.65rem 1.4rem;
  border-radius: 0.75rem;
  background: rgba(13, 17, 23, 0.82);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.7);
}

.md-lp-oppo {
  border-color: rgba(239, 68, 68, 0.45);
}

.md-lp-player {
  border-color: rgba(6, 182, 212, 0.45);
}

.md-lp-status-dot {
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 9999px;
}

.dot-oppo {
  background-color: #ef4444;
  box-shadow: 0 0 10px #ef4444;
}

.dot-player {
  background-color: #06b6d4;
  box-shadow: 0 0 10px #06b6d4;
}

.md-lp-info {
  display: flex;
  flex-direction: column;
}

.text-right {
  align-items: flex-end;
}

.md-lp-label {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.text-oppo {
  color: #f87171;
}

.text-player {
  color: #38bdf8;
}

.md-lp-value {
  font-size: 1.5rem;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: #ffffff;
  font-family: 'Courier New', Courier, monospace;
}

/* 阶段指示条 (Phase Bar) */
.md-phase-bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.5rem;
  border-radius: 0.75rem;
  background: rgba(13, 17, 23, 0.88);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.8);
}

.md-phase-btn {
  padding: 0.4rem 0.9rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  font-weight: 800;
  border: none;
  cursor: pointer;
  background: transparent;
  color: #94a3b8;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.md-phase-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
}

.md-phase-btn.active {
  background: #f59e0b;
  color: #090d16;
  box-shadow: 0 0 14px rgba(245, 158, 11, 0.5);
  transform: scale(1.06);
}

/* 底部 HUD 布局 */
.md-hud-bottom {
  position: absolute;
  bottom: 1.2rem;
  left: 2rem;
  right: 2rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
  z-index: 60;
}

.md-target-card {
  pointer-events: auto;
  padding: 0.75rem 1.4rem;
  border-radius: 0.75rem;
  background: rgba(13, 17, 23, 0.85);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.7);
  min-width: 250px;
}

.md-target-hint {
  font-size: 0.7rem;
  color: #64748b;
  font-weight: 600;
}

.md-target-name {
  font-size: 1rem;
  font-weight: 800;
  color: #fbbf24;
  letter-spacing: 0.04em;
  margin-top: 0.15rem;
}

.md-controls-dock {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.6rem;
  border-radius: 0.75rem;
  background: rgba(13, 17, 23, 0.9);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.85);
}

.md-btn-view {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 1.1rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  font-weight: 800;
  border: none;
  cursor: pointer;
  background: linear-gradient(135deg, #d97706, #f59e0b);
  color: #030712;
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
  transition: all 0.2s ease;
}

.md-btn-view:active {
  transform: scale(0.96);
}

.md-btn-gem {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background: #030712;
}

.md-btn-action {
  padding: 0.55rem 0.95rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(30, 41, 59, 0.8);
  color: #e2e8f0;
  transition: all 0.2s ease;
}

.md-btn-action:hover {
  background: rgba(51, 65, 85, 0.9);
}

.md-btn-action:active {
  transform: scale(0.96);
}

.btn-heavy {
  background: rgba(127, 29, 29, 0.4);
  border-color: rgba(239, 68, 68, 0.4);
  color: #fca5a5;
}

.btn-heavy:hover {
  background: rgba(153, 27, 27, 0.6);
}

/* 双侧独立场地选择胶囊 HUD 样式 */
.md-hud-side {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.md-field-pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.85rem;
  border-radius: 0.65rem;
  background: rgba(13, 17, 23, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.6);
  transition: all 0.2s ease;
}

.pill-oppo {
  border-color: rgba(239, 68, 68, 0.35);
}

.pill-oppo:hover {
  border-color: rgba(239, 68, 68, 0.8);
  box-shadow: 0 0 14px rgba(239, 68, 68, 0.3);
}

.pill-player {
  border-color: rgba(6, 182, 212, 0.35);
}

.pill-player:hover {
  border-color: rgba(6, 182, 212, 0.8);
  box-shadow: 0 0 14px rgba(6, 182, 212, 0.3);
}

.md-field-tag {
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.tag-oppo {
  color: #f87171;
}

.tag-player {
  color: #38bdf8;
}

.md-field-select {
  background: rgba(15, 23, 42, 0.75);
  color: #f1f5f9;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.4rem;
  padding: 0.3rem 0.6rem;
  font-size: 0.75rem;
  font-weight: 700;
  outline: none;
  cursor: pointer;
  max-width: 140px;
  text-overflow: ellipsis;
  transition: all 0.2s ease;
}

.md-field-select:focus {
  border-color: #f59e0b;
}

.md-field-select option {
  background: #0b0f19;
  color: #f8fafc;
}

/* 转圈指示器 */
.md-spinner {
  width: 0.85rem;
  height: 0.85rem;
  border: 2px solid transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.spinner-oppo {
  border-top-color: #ef4444;
}

.spinner-player {
  border-top-color: #06b6d4;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 自由场域接口抽屉面板样式 */
.md-api-console-container {
  position: relative;
}

.btn-api {
  background: linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.9));
  border-color: rgba(6, 182, 212, 0.45);
  color: #38bdf8;
}

.btn-api:hover,
.btn-api.active {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.2), rgba(15, 23, 42, 0.9));
  border-color: #06b6d4;
  box-shadow: 0 0 14px rgba(6, 182, 212, 0.35);
}

.md-api-drawer {
  position: absolute;
  bottom: calc(100% + 0.75rem);
  left: 0;
  width: 380px;
  background: rgba(13, 17, 23, 0.95);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(6, 182, 212, 0.4);
  border-radius: 0.85rem;
  padding: 0.85rem;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.9);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  z-index: 60;
  animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.md-drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 0.4rem;
}

.md-drawer-title {
  font-size: 0.8rem;
  font-weight: 800;
  color: #38bdf8;
  letter-spacing: 0.04em;
}

.md-drawer-close {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 0.85rem;
  cursor: pointer;
  padding: 0.1rem 0.3rem;
  border-radius: 0.25rem;
}

.md-drawer-close:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.1);
}

.md-drawer-body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.md-api-doc-line {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  background: rgba(0, 0, 0, 0.4);
  padding: 0.4rem 0.6rem;
  border-radius: 0.4rem;
  border-left: 2px solid #06b6d4;
}

.doc-code {
  font-family: 'Courier New', Courier, monospace;
  font-size: 0.75rem;
  color: #38bdf8;
  font-weight: 700;
}

.doc-desc {
  font-size: 0.65rem;
  color: #94a3b8;
}

.md-drawer-quick-actions {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-top: 0.2rem;
}

.quick-group {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.quick-label {
  font-size: 0.65rem;
  font-weight: 800;
  width: 75px;
}

.btn-chip {
  padding: 0.25rem 0.55rem;
  font-size: 0.68rem;
  font-weight: 700;
  border-radius: 0.35rem;
  border: 1px solid rgba(6, 182, 212, 0.35);
  background: rgba(6, 182, 212, 0.1);
  color: #e0f2fe;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-chip:hover {
  background: rgba(6, 182, 212, 0.3);
  border-color: #06b6d4;
  transform: translateY(-1px);
}

.chip-oppo {
  border-color: rgba(239, 68, 68, 0.35);
  background: rgba(239, 68, 68, 0.1);
  color: #fee2e2;
}

.chip-oppo:hover {
  background: rgba(239, 68, 68, 0.3);
  border-color: #ef4444;
}

/* ========================================================================= */
/* 96 独立场地极速切换矩阵面板 (48 我方 + 48 对方) 样式                      */
/* ========================================================================= */
.btn-matrix {
  background: rgba(30, 41, 59, 0.9);
  border-color: rgba(245, 158, 11, 0.45);
  color: #fbbf24;
}

.btn-matrix:hover,
.btn-matrix.active {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(15, 23, 42, 0.9));
  border-color: #f59e0b;
  box-shadow: 0 0 14px rgba(245, 158, 11, 0.4);
}

.md-matrix-panel {
  position: absolute;
  top: 4.8rem;
  bottom: 12.5rem;
  left: 1.5rem;
  right: 1.5rem;
  background: rgba(11, 15, 25, 0.94);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 1rem;
  padding: 1.2rem;
  box-shadow:
    0 25px 60px rgba(0, 0, 0, 0.95),
    0 0 30px rgba(245, 158, 11, 0.1);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  z-index: 50;
  pointer-events: auto;
}

.md-matrix-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 0.7rem;
}

.md-matrix-title-group {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.md-matrix-title {
  font-size: 1rem;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: 0.05em;
  text-shadow: 0 0 12px rgba(255, 255, 255, 0.2);
}

.md-matrix-badge {
  font-size: 0.72rem;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
  padding: 0.2rem 0.55rem;
  border-radius: 9999px;
}

.md-matrix-close-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0.35rem 0.8rem;
  border-radius: 0.5rem;
  transition: all 0.2s ease;
}

.md-matrix-close-btn:hover {
  background: rgba(239, 68, 68, 0.2);
  border-color: #ef4444;
  color: #f87171;
}

.md-matrix-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.2rem;
  flex: 1;
  min-height: 0;
}

.md-side-column {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  background: rgba(15, 23, 42, 0.6);
  border-radius: 0.75rem;
  padding: 0.8rem;
  min-height: 0;
}

.col-player {
  border: 1px solid rgba(6, 182, 212, 0.3);
}

.col-oppo {
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.md-side-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.md-side-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
}

.dot-player {
  background: #06b6d4;
  box-shadow: 0 0 10px #06b6d4;
}

.dot-oppo {
  background: #ef4444;
  box-shadow: 0 0 10px #ef4444;
}

.md-side-name {
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.text-player {
  color: #38bdf8;
}

.text-oppo {
  color: #f87171;
}

.md-current-tag {
  margin-left: auto;
  font-size: 0.72rem;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(0, 0, 0, 0.4);
  padding: 0.15rem 0.5rem;
  border-radius: 0.35rem;
}

.md-button-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.4rem;
  overflow-y: auto;
  flex: 1;
  padding-right: 0.3rem;
  min-height: 0;
}

.md-button-grid::-webkit-scrollbar {
  width: 5px;
}

.md-button-grid::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
}

.md-button-grid::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.18);
  border-radius: 4px;
}

.md-button-grid::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.35);
}

.md-grid-btn {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.55rem;
  border-radius: 0.45rem;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(30, 41, 59, 0.5);
  color: #cbd5e1;
  transition: all 0.15s ease;
  user-select: none;
}

.md-grid-btn:hover {
  transform: translateY(-1px);
}

.md-grid-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
}

.btn-idx {
  font-family: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.1rem 0.3rem;
  border-radius: 0.25rem;
  background: rgba(0, 0, 0, 0.45);
  flex-shrink: 0;
}

.btn-txt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

/* 我方专属按钮样式 */
.btn-player-item:hover {
  border-color: rgba(6, 182, 212, 0.6);
  background: rgba(6, 182, 212, 0.18);
  color: #e0f2fe;
}

.btn-player-item.active {
  border-color: #06b6d4;
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.35), rgba(15, 23, 42, 0.9));
  color: #38bdf8;
  font-weight: 800;
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.45);
}

.btn-player-item.active .btn-idx {
  background: #06b6d4;
  color: #042f2e;
}

/* 对方专属按钮样式 */
.btn-oppo-item:hover {
  border-color: rgba(239, 68, 68, 0.6);
  background: rgba(239, 68, 68, 0.18);
  color: #fee2e2;
}

.btn-oppo-item.active {
  border-color: #ef4444;
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.35), rgba(15, 23, 42, 0.9));
  color: #f87171;
  font-weight: 800;
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.45);
}

.btn-oppo-item.active .btn-idx {
  background: #ef4444;
  color: #450a0a;
}

/* 矩阵展开/收起过渡动画 */
.slide-matrix-enter-active,
.slide-matrix-leave-active {
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.slide-matrix-enter-from,
.slide-matrix-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.97);
}

/* ================= 场地战损状态机控制器 (Phase 1~4) ================= */
.md-phase-controller {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.6),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  border-radius: 0.75rem;
  padding: 0.5rem 0.75rem;
  user-select: none;
  z-index: 70;
}

.md-pc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
}

.md-pc-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.md-pc-icon {
  font-size: 0.9rem;
}

.md-pc-title {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #f1f5f9;
  text-transform: uppercase;
}

.md-pc-targets {
  display: flex;
  gap: 0.25rem;
  background: rgba(0, 0, 0, 0.4);
  padding: 0.15rem;
  border-radius: 0.4rem;
}

.md-pc-side-tab {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.2rem 0.5rem;
  border-radius: 0.3rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.md-pc-side-tab:hover {
  color: #f8fafc;
}

.md-pc-side-tab.active {
  background: rgba(56, 189, 248, 0.25);
  color: #38bdf8;
  font-weight: 800;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.3);
}

.md-pc-side-tab.active-both.active {
  background: linear-gradient(90deg, rgba(6, 182, 212, 0.3), rgba(239, 68, 68, 0.3));
  color: #fbbf24;
}

.md-pc-btn-group {
  display: flex;
  gap: 0.4rem;
}

.md-phase-switch-btn {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.65rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(30, 41, 59, 0.6);
  color: #94a3b8;
  cursor: pointer;
  font-weight: 700;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  position: relative;
  overflow: hidden;
}

.md-phase-switch-btn:hover {
  transform: translateY(-2px);
  color: #f8fafc;
}

.phase-num {
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  font-size: 0.72rem;
  font-weight: 800;
  padding: 0.1rem 0.3rem;
  border-radius: 0.25rem;
  background: rgba(0, 0, 0, 0.4);
}

.phase-desc {
  font-size: 0.72rem;
  white-space: nowrap;
}

.phase-key {
  font-size: 0.65rem;
  opacity: 0.6;
}

/* 4 个不同破坏阶段的高保真光效与色彩 */
.phase-btn-1.active {
  border-color: #10b981;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(15, 23, 42, 0.9));
  color: #34d399;
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.45);
}
.phase-btn-1.active .phase-num {
  background: #10b981;
  color: #064e3b;
}

.phase-btn-2.active {
  border-color: #38bdf8;
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.3), rgba(15, 23, 42, 0.9));
  color: #38bdf8;
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.45);
}
.phase-btn-2.active .phase-num {
  background: #38bdf8;
  color: #0c4a6e;
}

.phase-btn-3.active {
  border-color: #f59e0b;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.3), rgba(15, 23, 42, 0.9));
  color: #fbbf24;
  box-shadow: 0 0 14px rgba(245, 158, 11, 0.45);
}
.phase-btn-3.active .phase-num {
  background: #f59e0b;
  color: #451a03;
}

.phase-btn-4.active {
  border-color: #ef4444;
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.4), rgba(15, 23, 42, 0.95));
  color: #f87171;
  box-shadow: 0 0 18px rgba(239, 68, 68, 0.6);
  animation: pulse-cataclysm 1.6s infinite ease-in-out;
}
.phase-btn-4.active .phase-num {
  background: #ef4444;
  color: #450a0a;
}

@keyframes pulse-cataclysm {
  0%,
  100% {
    box-shadow: 0 0 14px rgba(239, 68, 68, 0.5);
  }
  50% {
    box-shadow: 0 0 24px rgba(239, 68, 68, 0.85);
  }
}

/* 阶段指示器容器与 Climax 警报徽章 */
.md-phase-bar-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.md-phase-sub-bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.md-bgm-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.15rem 0.6rem;
  border-radius: 9999px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: all 0.2s ease;
  user-select: none;
}

.md-bgm-pill:hover {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
}

.md-bgm-pill.muted {
  color: #94a3b8;
  border-color: rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.6);
}

.md-audio-controls-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.md-audio-settings-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.4);
  color: #cbd5e1;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: all 0.2s ease;
  user-select: none;
}

.md-audio-settings-btn:hover,
.md-audio-settings-btn.active {
  background: rgba(56, 189, 248, 0.25);
  border-color: #38bdf8;
  color: #38bdf8;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
}

.md-audio-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  width: 280px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 12px;
  box-shadow:
    0 12px 30px rgba(0, 0, 0, 0.8),
    0 0 15px rgba(56, 189, 248, 0.25);
  backdrop-filter: blur(16px);
  padding: 0.85rem;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  animation: fadeInDown 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

.md-audio-popover-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.72rem;
  font-weight: 800;
  color: #38bdf8;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 0.4rem;
}

.md-audio-popover-close {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 0.8rem;
  padding: 0 0.2rem;
}

.md-audio-popover-close:hover {
  color: #ffffff;
}

.md-audio-slider-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.md-slider-label {
  width: 75px;
  font-size: 0.68rem;
  font-weight: 600;
  color: #e2e8f0;
}

.md-slider-mute-btn {
  background: transparent;
  border: none;
  padding: 0;
  text-align: left;
  cursor: pointer;
}

.md-slider-mute-btn[aria-pressed='true'] {
  color: #fde68a;
}

.md-volume-range {
  flex: 1;
  height: 4px;
  accent-color: #38bdf8;
  cursor: pointer;
}

.md-slider-val {
  width: 38px;
  text-align: right;
  font-size: 0.68rem;
  font-family: monospace;
  font-weight: 700;
  color: #38bdf8;
}

.md-audio-track-info {
  font-size: 0.65rem;
  color: #94a3b8;
  background: rgba(0, 0, 0, 0.3);
  padding: 0.3rem 0.5rem;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.md-climax-banner {
  font-size: 0.72rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fef08a;
  background: linear-gradient(90deg, rgba(239, 68, 68, 0.85), rgba(245, 158, 11, 0.85));
  padding: 0.15rem 0.75rem;
  border-radius: 9999px;
  box-shadow: 0 0 16px rgba(239, 68, 68, 0.8);
  animation: pulse-cataclysm 1s infinite ease-in-out;
}

/* 控制模式切换 Tab */
.md-mode-tabs {
  display: flex;
  gap: 0.2rem;
  background: rgba(0, 0, 0, 0.5);
  padding: 0.15rem;
  border-radius: 0.4rem;
}

.md-mode-tab-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.2rem 0.5rem;
  border-radius: 0.3rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.md-mode-tab-btn:hover {
  color: #f8fafc;
}

.md-mode-tab-btn.active {
  background: rgba(245, 158, 11, 0.25);
  color: #fbbf24;
  font-weight: 800;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.3);
}

/* FSM 协议测试动作区域 */
.md-fsm-actions {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.2rem;
}

.md-fsm-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.md-fsm-row-label {
  font-size: 0.65rem;
  font-weight: 800;
  color: #64748b;
  min-width: 52px;
}

.md-act-btn {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(30, 41, 59, 0.6);
  color: #cbd5e1;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.25rem 0.5rem;
  border-radius: 0.35rem;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.md-act-btn:hover {
  transform: translateY(-1px);
  color: #fff;
}

.btn-dmg {
  border-color: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}
.btn-dmg:hover {
  background: rgba(239, 68, 68, 0.25);
  border-color: #ef4444;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.4);
}

.btn-kill {
  border-color: rgba(220, 38, 38, 0.6);
  background: rgba(220, 38, 38, 0.25);
  color: #f87171;
  font-weight: 800;
}
.btn-kill:hover {
  background: rgba(220, 38, 38, 0.45);
  box-shadow: 0 0 12px rgba(220, 38, 38, 0.6);
}

.btn-rec {
  border-color: rgba(16, 185, 129, 0.35);
  color: #6ee7b7;
}
.btn-rec:hover {
  background: rgba(16, 185, 129, 0.25);
  border-color: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.4);
}

.btn-upd {
  border-color: rgba(245, 158, 11, 0.35);
  color: #fcd34d;
}
.btn-upd:hover {
  background: rgba(245, 158, 11, 0.25);
  border-color: #f59e0b;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.4);
}

.btn-tap {
  border-color: rgba(6, 182, 212, 0.35);
  color: #67e8f9;
}
.btn-tap:hover {
  background: rgba(6, 182, 212, 0.25);
  border-color: #06b6d4;
  box-shadow: 0 0 8px rgba(6, 182, 212, 0.4);
}

.btn-lose {
  border-color: rgba(168, 85, 247, 0.4);
  color: #d8b4fe;
}
.btn-lose:hover {
  background: rgba(168, 85, 247, 0.25);
  border-color: #a855f7;
  box-shadow: 0 0 10px rgba(168, 85, 247, 0.5);
}

.btn-draw {
  border-color: rgba(100, 116, 139, 0.5);
  color: #cbd5e1;
}
.btn-draw:hover {
  background: rgba(100, 116, 139, 0.3);
  border-color: #94a3b8;
}

.btn-reset {
  border-color: rgba(59, 130, 246, 0.4);
  color: #93c5fd;
}
.btn-reset:hover {
  background: rgba(59, 130, 246, 0.25);
  border-color: #3b82f6;
  box-shadow: 0 0 10px rgba(59, 130, 246, 0.4);
}

.btn-cam-act {
  background: rgba(147, 51, 234, 0.22);
  border-color: rgba(168, 85, 247, 0.45);
  color: #e9d5ff;
}
.btn-cam-act:hover {
  background: rgba(147, 51, 234, 0.45);
  border-color: #c084fc;
  box-shadow: 0 0 10px rgba(168, 85, 247, 0.4);
  color: #ffffff;
}

.btn-cam-sub {
  background: rgba(14, 116, 144, 0.22);
  border-color: rgba(6, 182, 212, 0.45);
  color: #a5f3fc;
}
.btn-cam-sub:hover {
  background: rgba(14, 116, 144, 0.45);
  border-color: #22d3ee;
  box-shadow: 0 0 10px rgba(6, 182, 212, 0.4);
  color: #ffffff;
}
</style>

<style scoped>
.native-mode-toggle {
  position: absolute;
  bottom: 22px;
  left: 150px;
  z-index: 100;
  padding: 10px 16px;
  background: #253a46;
  color: #f4e5b3;
  border: 1px solid #a9be5e;
  border-radius: 4px;
  cursor: pointer;
  font:
    15px 'Microsoft YaHei',
    sans-serif;
}
.duel-perf-settings, .duel-speed-settings { display: grid; gap: 8px; margin: 0; border: 1px solid #6e8394; }
.duel-perf-settings label, .duel-speed-settings label { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.duel-perf-settings input[type='range'], .duel-speed-settings input[type='range'] { flex: 1; min-width: 100px; }
.duel-perf-settings select { flex: 1; min-width: 0; max-width: 100%; color: #edf6ff; background: #102232; padding: .3rem; }
.duel-perf-settings small, .duel-speed-settings small { color: #b8c7d4; }
.perf-preset-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.perf-preset-row button { padding: 6px 8px; border: 1px solid #6e8394; border-radius: 4px; background: #102232; color: #edf6ff; cursor: pointer; }
.perf-preset-row button[aria-pressed="true"] { border-color: #79d2ff; background: #1c4463; font-weight: 600; }
.duel-appearance-settings { display: grid; gap: 14px; min-width: 0; }
.field-theme-settings, .grave-kit-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
}
.field-theme-settings { margin: 0; padding: 10px; border: 1px solid #6e8394; }
.duel-appearance-settings p { grid-column: 1 / -1; margin: 0; }
.duel-appearance-settings :deep(.mate-settings) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.duel-appearance-settings :deep(.mate-settings h3) { grid-column: 1 / -1; }
@media (max-width: 560px) {
  .field-theme-settings, .grave-kit-settings, .duel-appearance-settings :deep(.mate-settings) { grid-template-columns: minmax(0, 1fr); }
}
.mate-demo-settings {
  position: absolute;
  top: 110px;
  right: 16px;
  z-index: 30;
  width: min(360px, calc(100% - 32px));
  padding: 10px;
  border: 1px solid #8f9b9d;
  border-radius: 6px;
  background: #102232ee;
  color: #edf6ff;
}
.mate-demo-settings summary { cursor: pointer; }
.mate-demo-settings[open] summary { margin-bottom: 10px; }
.field-theme-settings label, .grave-kit-settings label {
  display: grid;
  gap: 6px;
}
.field-theme-settings select, .grave-kit-settings select {
  width: 100%;
  padding: 8px;
  background: #142532;
  color: #f3f2e7;
  border: 1px solid #8f9b9d;
}
@media (max-width: 700px) {
  .native-duel .md-hud-top {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 8px;
  }
  .native-duel .md-hud-side {
    min-width: 0;
    gap: 0;
  }
  .native-duel .md-field-pill {
    display: none;
  }
  .native-duel .md-phase-bar-wrapper {
    grid-column: 1 / -1;
    grid-row: 2;
  }
  .native-duel .md-lp-card {
    padding: 6px 10px;
    gap: 8px;
    min-width: 0;
  }
  .native-duel .md-lp-value {
    font-size: 20px;
    white-space: nowrap;
  }
}

.md-canvas-container,
.md-canvas-container :deep(canvas) {
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
}
@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .md-duel-wrapper {
    --safe-y: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px));
    inset: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
      env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
    width: auto;
    height: calc(100vh - var(--safe-y));
    height: calc(100dvh - var(--safe-y));
    overscroll-behavior: contain;
  }
  .native-mode-toggle, .md-phase-btn, .scene-recovery button,
  .mate-demo-settings summary, .field-theme-settings select, .grave-kit-settings select {
    min-width: 36px;
    min-height: 36px;
    box-sizing: border-box;
  }
  .duel-speed-settings, .field-theme-settings label, .grave-kit-settings label { min-width: 0; }
  .mate-demo-settings, .md-matrix-panel, .md-audio-popover, .scene-recovery {
    box-sizing: border-box;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    max-height: calc(100dvh - 124px - var(--safe-y));
  }
  .native-mode-toggle { left: auto; right: 12px; bottom: 8px; }
  .md-hud-top { left: 8px; right: 8px; top: 6px; max-height: 45%; }
  .md-button-grid { grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); flex: auto; }
  .md-matrix-panel { inset: 52px 8px 64px; z-index: 90; padding: 8px; }
  .md-matrix-body { grid-template-columns: minmax(0, 1fr); flex: none; }
  .md-matrix-header { flex-wrap: wrap; gap: 6px; background: #101827; }
  .md-matrix-close-btn, .md-grid-btn { min-height: 36px; }
  .md-hud-bottom { bottom: 68px; left: 8px; right: 8px; overflow: auto; max-height: 45%; align-items: flex-start; pointer-events: auto; }
  .md-phase-bar-wrapper { min-width: 0; max-width: 100%; }
  .md-phase-bar { overflow-x: auto; max-width: 100%; }
  .md-phase-btn { flex: none; }
}
</style>
