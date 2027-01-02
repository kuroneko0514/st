<template>
  <section v-if="preload" class="native-preload" role="dialog" aria-modal="true" aria-label="开局资源准备">
    <div class="init-card init-card-preload">
      <div class="init-eyebrow"><span class="init-ring"></span><span>MASTER DUEL / PREPARE</span></div>
      <strong>正在准备本局对决</strong>
      <p class="init-stage" role="status">{{ preload.stage }}</p>
      <div class="init-bar-wrap">
        <div class="init-bar-track" role="progressbar" :aria-valuenow="preloadPercent" aria-valuemin="0" aria-valuemax="100">
          <div class="init-bar-fill" :style="{ width: `${preloadPercent}%` }"></div>
        </div>
        <span class="init-pct">{{ preloadPercent }}%</span>
      </div>
      <progress class="init-native-progress" :max="preload.total || 1" :value="preload.completed"></progress>
      <span class="init-meta">{{ preload.completed }} / {{ preload.total }} 项<span v-if="preload.totalBytes"> · {{ Math.round(preload.bytes / 1048576) }} / {{ Math.round(preload.totalBytes / 1048576) }} MB</span></span>
      <p class="init-hint">准备完成后开始决斗。未预见的临时素材仍会自动补载。</p>
      <button type="button" @click="cancelPreparation">取消准备</button>
    </div>
  </section>
  <div
    v-else-if="showInitBanner"
    class="native-autostart-banner"
    role="status"
    aria-live="polite"
  >
    <div class="init-card">
      <div class="init-eyebrow"><span class="init-ring"></span><span>MASTER DUEL / INITIALIZING</span></div>
      <strong>{{ startingDuel ? '正在开局…' : '正在初始化决斗场…' }}</strong>
      <span class="init-opponent">{{ opponentName ? `即将对战 ${opponentName}` : '正在载入对局配置与 3D 场地' }}</span>
      <div class="init-bar-wrap">
        <div class="init-bar-track" role="progressbar" :aria-valuenow="initPercent" aria-valuemin="0" aria-valuemax="100">
          <div class="init-bar-fill init-bar-active" :style="{ width: `${initPercent}%` }"></div>
        </div>
        <span class="init-pct">{{ initPercent }}%</span>
      </div>
      <div class="init-foot">
        <span class="init-stage">{{ initStageText }}</span>
        <span v-if="initDetailText" class="init-meta">{{ initDetailText }}</span>
      </div>
    </div>
  </div>
  <SourceDuelUI
    v-if="!debug"
    ref="sourceUI"
    :active="props.active"
    :quality="props.quality"
    :style="error ? { zIndex: 950 } : confirmationCard ? { zIndex: 46 } : undefined"
    :phase-ready="phaseReady"
    :hovered-zone="hoveredZone"
    :pile-point="pilePoint"
    :card-point="cardPoint"
    :avatar-frame="avatarFrame"
    :state="state"
    :busy="interactionBlocked"
    :error="error"
    :notice="notice"
    :connected="connected"
    :selected="selected"
    :candidates="candidates"
    :known-cards="knownCards"
    :viewer="view"
    :cant-check-grave="cantCheckGrave"
    :list-zone="sourceList"
    :list-point="sourceList ? pilePoint?.(sourceList.controller, sourceList.location) ?? null : null"
    :field-candidate="fieldCandidate"
    @close-list="sourceList = null"
    :validation="validation"
    :counters="counters"
    :preview="confirmationCard ?? preview"
    :show-setup="setup"
    :prompt-title="promptTitle"
    :event-name="eventName"
    :muted="muted"
    :timing="timing"
    :field-info="fieldInfo"
    :playback-paused="playbackPaused"
    :acceleration-speed="accelerationSpeed"
    :accelerating="accelerating"
    :playback-controls="playbackControls"
    :hosted="hosted"
    @info-held="emit('infoHeld', $event)"
    @pause="emit('pause')"
    @resume="emit('resume')"
    @toggle-acceleration="emit('toggleAcceleration')"
    @minimize="minimizeHostWindow"
    @close="closeHostWindow"
    @timing="setTiming"
    @answer="answer"
    @select-start="sourceSelectionStart"
    @toggle="toggle"
    @field-select="selectFieldCard"
    @submit="answer(selection)"
    @preview="
      if (confirmationCard) emit('close-confirmation-card');
      preview = $event;
      if (!$event) { inspected = null; fieldCandidate = null; }
    "
    @focus="focusCandidate"
    @counter="setCounter"
    @refresh="refresh"
    @dismiss-error="error = ''"
    @settings="setup = !setup"
    @debug="emit('debug')"
    @audio="emit('audio')"
    @deck="emit('deck')"
  >
    <template #grave-kits><slot name="grave-kits" /></template>
    <template #display-settings><slot name="display-settings" /></template>
    <template #result="{ catalog }">
      <SourceDuelBattleReport
        v-if="state?.winner" :key="state.session" :state="state" :catalog="catalog"
        :busy="busy" :target="battleReportTarget" :can-send="canSendBattleReport" :read-report="readBattleReport" @rematch="rematch" />
    </template>
    <template #setup>
      <p v-if="!connected">{{ error || '正在准备决斗…' }}</p>
      <button v-if="!connected" @click="connect">重新连接</button>
      <form v-else @submit.prevent="start()">
        <label
          >对手<select v-model="opponent" :disabled="busy">
            <option value="pilot">{{ capabilities.strategy ? '独立 AI（自动匹配）' : '服务端 AI' }}</option>
            <option value="manual">本机双人</option>
          </select></label
        >
        <label
          >我方卡组<select v-model="deckNames[0]" @change="loadDeck(0)" :disabled="busy">
            <option v-if="deckNames[0] === CUSTOM_DUEL_DECK" :value="CUSTOM_DUEL_DECK">编辑器／自定义卡组</option>
            <option v-for="name in info?.decks" :key="name">{{ name }}</option>
          </select></label
        >
        <label
          >先手<select v-model="firstPlayer" :disabled="busy || !capabilities.firstPlayer">
            <option value="player">我方先手</option>
            <option value="opponent">对手先手</option>
            <option value="random">随机先手</option>
          </select></label
        >
        <fieldset v-if="opponent === 'pilot'" class="setup-directive" :disabled="busy">
          <legend>AI 剧情指令／随机抽对手</legend>
          <p v-if="!capabilities.opponentName">当前服务使用默认对手名称。</p>
          <label
            >卡组关键词或 &lt;ygo-duel&gt; 标签
            <textarea
              v-model="directiveInput"
              rows="2"
              placeholder="输入关键词如「青眼白龙」「妹卡 融合」，或直接粘贴模型输出的 <ygo-duel>...</ygo-duel>"
            />
          </label>
          <label
            >强度档位<select v-model="directiveStrength">
              <option value="">不限</option>
              <option v-for="tier in DUEL_STRENGTH_TIERS" :key="tier" :value="tier">{{ tier }}</option>
            </select></label
          >
          <label><input v-model="blindOpponentDeck" type="checkbox" /> 隐藏对手具体构筑（盲盒）</label>
          <button type="button" @click="syncDirectiveFromChat(true, true)">从最新 AI 楼层读取</button>
          <button type="button" @click="rerollOpponentDeck">🎲 匹配并随机抽一副</button>
          <p v-if="directiveStatus" class="pilot-match-hint">{{ directiveStatus }}</p>
        </fieldset>
        <label v-if="!blindOpponentDeck || opponent === 'manual'"
          >对方卡组<select v-model="deckNames[1]" @change="onManualOpponentDeckChange" :disabled="busy">
            <option v-if="deckNames[1] === CUSTOM_DUEL_DECK" :value="CUSTOM_DUEL_DECK">编辑器／自定义卡组</option>
            <option v-for="name in info?.decks" :key="name">{{ name }}</option>
          </select></label
        >
        <label v-if="opponent === 'pilot' && capabilities.strategy && !blindOpponentDeck"
          >AI 策略<select v-model="botStrategy" :disabled="busy">
            <option value="auto">自动匹配（推荐）</option>
            <option value="default">通用策略兜底 · SharedDefault</option>
            <option v-for="entry in PILOT_CATALOG" :key="entry.id" :value="entry.id">{{ entry.displayName }}</option>
          </select></label
        >
        <p v-if="opponent === 'pilot' && capabilities.strategy && !blindOpponentDeck && opponentMatchLabel" class="pilot-match-hint">{{ opponentMatchLabel }}</p>
        <button type="button" :disabled="busy" @click="emit('deck')">打开卡组编辑器</button>
        <button type="button" :disabled="busy" @click="useEditorDeck(0)">使用编辑器当前卡组作我方</button>
        <button type="button" :disabled="busy" @click="useEditorDeck(1)">使用编辑器当前卡组作对手</button>
        <fieldset class="setup-diy" :disabled="busy || diyImporting">
          <legend>DIY 扩展卡包 (.ypk)</legend>
          <p class="pilot-match-hint">
            <template v-if="diyEnabledCount">已启用 {{ diyEnabledCount }} 个卡包（共 {{ diyActiveCardCount }} 张 DIY 卡片）</template>
            <template v-else>尚未启用 DIY 卡包（支持 YGOPro / MDPro3 标准 .ypk / .zip / .cdb）</template>
          </p>
          <label class="setup-diy-upload">
            快捷导入 .ypk
            <input type="file" accept=".ypk,.zip,.cdb" multiple :disabled="busy || diyImporting" @change="importDiyInSetup" />
          </label>
          <p v-if="diyNotice" class="pilot-match-hint" role="status">{{ diyNotice }}</p>
        </fieldset>
        <fieldset class="setup-appearance" :disabled="busy">
          <legend>场地与外观</legend>
          <slot name="grave-kits" />
          <label>头像边框<select v-model="avatarFrame" aria-label="头像边框">
            <option value="1031001">动态边框</option>
            <option value="1030001">默认边框</option>
          </select></label>
          <div class="setup-display" aria-label="演出设置"><slot name="display-settings" /></div>
        </fieldset>
        <p v-if="deckLoading.some(Boolean)" role="status">正在加载卡组正文…</p>
        <p v-if="deckErrors.some(Boolean)" role="alert">{{ deckErrors.filter(Boolean).join(' / ') }}</p>
        <button v-if="deckErrors.some(Boolean)" type="button" :disabled="busy" @click="retryDeckLoads">重试加载卡组</button>
        <div v-if="appearanceBusy" class="setup-init-progress" role="status" aria-live="polite">
          <div class="init-bar-wrap">
            <div class="init-bar-track" role="progressbar" :aria-valuenow="initPercent" aria-valuemin="0" aria-valuemax="100">
              <div class="init-bar-fill init-bar-active" :style="{ width: `${initPercent}%` }"></div>
            </div>
            <span class="init-pct">{{ initPercent }}%</span>
          </div>
          <span class="init-meta">{{ initStageText }}<template v-if="initDetailText"> · {{ initDetailText }}</template></span>
        </div>
        <button type="submit" :disabled="busy || appearanceBusy || !decksReady">{{ preloadFailed ? '重试开局' : state?.session ? '重新开局' : '开始决斗' }}</button>
      </form>
    </template>
  </SourceDuelUI>
  <div v-if="debug" ref="debugLifeRoot" class="debug-life-layer">
    <SourceLifePoints
      v-for="side in [0, 1]"
      :key="side"
      :value="state?.lp[side] ?? 8000"
      :session="state?.session ?? ''"
      :side="side"
      :speed="accelerating ? accelerationSpeed : 1"
      :unit="debugLifeUnit"
      :root="debugLifeRoot"
      :change="state?.lifeChange"
      style="display: none"
    />
  </div>
  <div v-if="debug && effectPopupPreview && effectPreviewState" class="effect-popup-preview">
    <SourceDuelUI
      :active="props.active"
      :quality="props.quality"
      :state="effectPreviewState"
      :viewer="view"
      :busy="false"
      error=""
      connected
      :selected="effectPreviewSelected"
      :candidates="effectPreviewCandidates"
      :known-cards="knownCards"
      :list-zone="null"
      :validation="effectPreviewValidation"
      :counters="[]"
      :preview="effectPreviewCard"
      :show-setup="false"
      :prompt-title="eventName(effectPreviewState.prompt?.opcode ?? 0)"
      :card-point="cardPoint"
      :event-name="eventName"
      :muted="muted"
      phase-ready
      @preview="effectPreviewCard = $event"
      @focus="effectPreviewCard = $event"
      @answer="finishEffectPreview"
      @toggle="toggleEffectPreview"
      @submit="finishEffectPreview({ indices: effectPreviewSelected })"
    />
    <button class="close-effect-preview" @click="effectPopupPreview = false">关闭发动选择预览</button>
  </div>
  <div v-if="debug && lifePreviewState" class="effect-popup-preview">
    <SourceDuelUI
      :active="props.active"
      :quality="props.quality"
      :state="lifePreviewState"
      :viewer="lifePreviewViewer"
      :accelerating="accelerating"
      :acceleration-speed="accelerationSpeed"
      :life-preview-stop="lifeFreeze ? 0.45 : undefined"
      :busy="false"
      error=""
      connected
      :selected="[]"
      :candidates="[]"
      :known-cards="[]"
      :list-zone="null"
      validation=""
      :counters="[]"
      :preview="null"
      :show-setup="false"
      prompt-title=""
      :event-name="eventName"
      :muted="muted"
      phase-ready
    />
    <button class="close-effect-preview" @click="lifePreviewState = null">关闭生命值预览</button>
  </div>
  <aside v-if="debug" class="native-controls" aria-label="原生决斗控制">
    <details v-if="debug">
      <summary>墓地套件</summary>
      <slot name="grave-kits" />
    </details>
    <label
      >原版头像边框<select v-model="avatarFrame">
        <option value="1031001">动态 1031001</option>
        <option value="1030001">默认 1030001</option>
      </select></label
    >
    <details>
      <summary>原版演出检查</summary>
      <select v-model="presentationSample" aria-label="演出类型">
        <option value="tribute">祭品召唤</option>
        <option value="special">特殊召唤</option>
        <option value="fusion">融合落地</option>
        <option value="synchro">同调落地</option>
        <option value="xyz">超量落地</option>
        <option value="link">连接落地</option>
        <option value="ritual">仪式落地</option>
        <option value="pendulum">灵摆落地</option>
        <option value="activate">发动展示</option>
        <option value="negate">无效展示</option>
        <option value="battle">攻击与命中</option>
        <option value="set">盖放效果</option>
      </select>
      <label><input v-model="presentationHigh" type="checkbox" />高等级／强攻击</label>
      <select v-if="presentationSample === 'battle'" v-model="presentationAttribute" aria-label="攻击属性">
        <option value="1">地</option>
        <option value="2">水</option>
        <option value="4">炎</option>
        <option value="8">风</option>
        <option value="16">光</option>
        <option value="32">暗</option>
        <option value="64">神</option>
      </select>
      <button
        :disabled="busy"
        @click="
          emit(
            'presentationPreview',
            presentationSample + (presentationHigh ? ':high:' : ':low:') + presentationAttribute,
          )
        "
      >
        播放演出
      </button>
      <button @click="emit('presentationPreview', 'battle-recorded')">重播实际攻击</button>
      <button @click="emit('presentationPreview', 'battle-recorded-freeze')">定格实际攻击</button>
      <fieldset :disabled="busy" class="interaction-checks">
        <legend>原版选牌交互检查</legend>
        <button v-for="sample in interactionSamples" :key="sample[0]" @click="emit('interactionPreview', sample[0])">
          {{ sample[1] }}
        </button>
        <small>选区预览可直接点击场地；清除后恢复当前决斗响应。</small>
      </fieldset>
      <button :disabled="busy" @click="emit('presentationPreview', 'summon')">预览普通召唤（定格）</button
      ><button :disabled="busy" @click="emit('presentationPreview', 'attack')">预览攻击指示线</button
      ><button @click="emit('presentationPreview', 'clear')">清除预览</button>
      <fieldset :disabled="busy" class="interaction-checks">
        <legend>确认展示与指示线</legend>
        <button
          v-for="item in confirmationSamples"
          :key="item[0]"
          @click="emit('presentationPreview', 'confirmation:' + item[0])"
        >
          {{ item[1] }}
        </button>
      </fieldset>
      <p>仅检查原版演出，不向决斗核心提交操作。</p>
      <button @click="openEffectPreview('chain')">预览发动选择窗口</button>
      <button @click="openEffectPreview('cards')">预览选卡窗口</button>
      <button @click="openEffectPreview('cards-cancel')">预览可取消选卡</button>
      <button @click="openEffectPreview('finish')">预览素材选择完成</button>
      <button @click="openEffectPreview('materials')">预览融合素材选择</button>
      <button @click="openEffectPreview('yesno-long')">预览长效果提示</button>
      <button @click="openEffectPreview('field-cancel')">预览场地取消位置</button>
      <button @click="openEffectPreview('actions')">预览多效果与放弃</button>
      <button @click="openEffectPreview('yesno')">预览是否发动窗口</button>
      <label
        >候选卡数<input v-model.number="effectPreviewCount" type="number" min="1" max="10" aria-label="预览候选卡数"
      /></label>
      <label><input v-model="lifeFreeze" type="checkbox" />定格伤害数字</label>
      <button @click="previewLife(0, -2500)">我方伤害数字</button>
      <button @click="previewLife(1, -3000)">对方伤害数字</button>
      <button @click="previewLife(0, 1500)">回复数字与 LP</button>
      <p v-if="effectPreviewResult" role="status">{{ effectPreviewResult }}</p>
      <label
        >特写类型<select v-model="cinematicSample" aria-label="特写类型">
          <option value="fusion">融合素材汇聚</option>
          <option value="synchro">同调素材汇聚</option>
          <option value="xyz">超量素材汇聚</option>
          <option value="link">连接素材汇聚</option>
          <option value="ritual">仪式素材汇聚</option>
          <option value="chain-stack">连锁堆叠特写</option>
          <option value="chain-resolve">连锁解算特写</option>
          <option value="cutin">怪兽 Cut-in</option>
          <option value="toss-recorded">最近投掷结果</option>
        </select></label
      >
      <label
        >素材／连锁数量<input v-model.number="cinematicCount" type="number" min="1" max="12" aria-label="素材连锁数量"
      /></label>
      <label
        >怪兽<select v-model="cinematicCode" aria-label="特写怪兽">
          <option v-for="entry in cutinCatalog" :key="entry.code" :value="String(entry.code)">
            {{ entry.name }}
          </option>
        </select></label
      >
      <label
        >控制者<select v-model="cinematicSide" aria-label="特写控制者">
          <option value="0">我方</option>
          <option value="1">对方</option>
        </select></label
      >
      <label><input v-model="cinematicFreeze" type="checkbox" />定格特写</label>
      <label v-if="cinematicFreeze"
        >时间（秒）<input
          v-model.number="cinematicTime"
          type="number"
          min="0.05"
          max="8"
          step="0.05"
          aria-label="特写时间"
      /></label>
      <button
        :disabled="busy"
        @click="
          emit(
            'presentationPreview',
            `cinematic:${cinematicSample}:${cinematicCount}:${cinematicCode}:${cinematicSide}:${cinematicFreeze ? cinematicTime : ''}`,
          )
        "
      >
        播放特写
      </button>
      <button @click="emit('presentationPreview', 'performance-reset')">清空性能采样</button>
      <pre style="white-space: pre-wrap; overflow-wrap: anywhere; font-size: 10px">{{ presentationDiagnostics }}</pre>
    </details>
    <div class="native-heading">
      <strong>决斗</strong><span>{{ connected ? '本机核心已连接' : '本机核心未连接' }}</span>
    </div>
    <p v-if="error" role="alert" class="native-error">{{ error }}</p>
    <template v-if="!connected">
      <p>运行项目中的 Start-Duel-Field.cmd，然后在打开的场地中开始决斗。</p>
      <button :disabled="busy" @click="connect">重新连接</button>
    </template>
    <template v-else>
      <div class="native-toolbar">
        <button @click="setup = !setup" :disabled="busy">{{ setup ? '收起设置' : '开局设置' }}</button>
        <button @click="refresh" :disabled="busy">同步局面</button>
        <button v-if="state?.session" @click="download" :disabled="busy">导出记录</button>
      </div>
      <form v-if="setup" class="native-setup" @submit.prevent="start()">
        <label
          >对手<select v-model="opponent" :disabled="busy">
            <option value="pilot">{{ capabilities.strategy ? '独立 AI（自动匹配）' : '服务端 AI' }}</option>
            <option value="manual">本机双人</option>
          </select></label
        >
        <label v-if="opponent === 'pilot' && capabilities.strategy"
          >AI 策略<select v-model="botStrategy" :disabled="busy">
            <option value="auto">自动匹配（推荐）</option>
            <option value="default">通用策略兜底 · SharedDefault</option>
            <option v-for="entry in PILOT_CATALOG" :key="entry.id" :value="entry.id">{{ entry.displayName }}</option>
          </select></label
        >
        <p v-if="opponent === 'pilot' && capabilities.strategy && opponentMatchLabel" class="pilot-match-hint">{{ opponentMatchLabel }}</p>
        <label
          >我方卡组<select v-model="deckNames[0]" @change="loadDeck(0)" :disabled="busy">
            <option v-if="deckNames[0] === CUSTOM_DUEL_DECK" :value="CUSTOM_DUEL_DECK">编辑器／自定义卡组</option>
            <option v-for="name in info?.decks" :key="name">{{ name }}</option>
          </select></label
        >
        <button type="button" :disabled="busy" @click="emit('deck')">打开卡组编辑器</button>
        <button type="button" @click="useEditorDeck(0)" :disabled="busy">使用编辑器当前卡组作我方</button>
        <button type="button" @click="useEditorDeck(1)" :disabled="busy">使用编辑器当前卡组作对手</button>
        <label>我方 YDK<textarea :value="loadedDecks[0]?.text ?? ''" @input="setDeck(0, CUSTOM_DUEL_DECK, ($event.target as HTMLTextAreaElement).value)" :disabled="busy" rows="3" /></label>
        <label
          >对方卡组<select v-model="deckNames[1]" @change="onManualOpponentDeckChange" :disabled="busy">
            <option v-if="deckNames[1] === CUSTOM_DUEL_DECK" :value="CUSTOM_DUEL_DECK">编辑器／自定义卡组</option>
            <option v-for="name in info?.decks" :key="name">{{ name }}</option>
          </select></label
        >
        <label>对方 YDK<textarea :value="loadedDecks[1]?.text ?? ''" @input="setDeck(1, CUSTOM_DUEL_DECK, ($event.target as HTMLTextAreaElement).value)" :disabled="busy" rows="3" /></label>
        <label>随机种子<input v-model.number="seed" type="number" min="0" max="4294967295" :disabled="busy" /></label>
        <label><input v-model="noShuffle" type="checkbox" :disabled="busy" /> 不洗切</label>
        <p v-if="deckLoading.some(Boolean)" role="status">正在加载卡组正文…</p>
        <p v-if="deckErrors.some(Boolean)" role="alert">{{ deckErrors.filter(Boolean).join(' / ') }}</p>
        <button v-if="deckErrors.some(Boolean)" type="button" :disabled="busy" @click="retryDeckLoads">重试加载卡组</button>
        <button type="submit" :disabled="busy || !decksReady">{{ state?.session ? '重新开局' : '开始决斗' }}</button>
      </form>
      <template v-if="state?.session">
        <p class="native-status" aria-live="polite">
          第 {{ state.turn }} 回合 · P{{ state.turnPlayer + 1 }} · {{ nativePhase(state.phase) }}<br />
          {{
            busy
              ? '核心处理中…'
              : state.winner
                ? state.winner.player < 2
                  ? `P${state.winner.player + 1} 获胜`
                  : '平局'
                : state.fault
                  ? '决斗已停止'
                  : `等待 P${(prompt?.player ?? 0) + 1} 操作`
          }}
        </p>
        <div class="native-counts" v-for="side in [0, 1]" :key="side">
          P{{ side + 1 }} · 牌组 {{ state.counts[side]?.['1'] ?? 0 }} · 手牌 {{ state.counts[side]?.['2'] ?? 0 }} · 墓地
          {{ state.counts[side]?.['16'] ?? 0 }} · 除外 {{ state.counts[side]?.['32'] ?? 0 }}
        </div>
        <p v-if="state.ai" class="native-meta">{{ state.ai.name }} · 已响应 {{ state.ai.decisions }} 次</p>
        <template v-if="debugPrompt && !state.winner && !state.fault">
          <h3>{{ promptTitle }}</h3>
          <p v-if="debugPrompt.card">{{ debugPrompt.card.name }} · {{ cardAddress(debugPrompt.card) }}</p>
          <p v-if="debugPrompt.hint && ![10, 11, 18, 19].includes(debugPrompt.opcode) && !debugPrompt.hint.includes('%ls')">
            {{ debugPrompt.hint }}
          </p>
          <p v-if="debugPrompt.retry" class="native-error">核心要求重新选择，请检查条件。</p>
          <p v-if="debugPrompt.kind === 'places'">点击场地中高亮区域，或使用下方区域按钮。</p>
          <p v-if="debugPrompt.kind === 'cards'">
            数量条件 {{ debugPrompt.min }}–{{ debugPrompt.max
            }}<template v-if="debugPrompt.target"> · 目标值 {{ debugPrompt.target }}</template>
          </p>
          <p v-if="debugPrompt.mandatory?.length">必选：{{ debugPrompt.mandatory.map(c => c.name).join('、') }}</p>
          <p v-if="debugPrompt.kind === 'sort'">按目标顺序逐张点击，再提交。</p>
          <fieldset :disabled="busy" class="native-options">
            <template v-if="debugPrompt.kind === 'choice'">
              <button
                v-for="(choice, i) in debugPrompt.choices"
                :key="i"
                @click="answer({ value: choice.value })"
                @mouseenter="preview = choice.card ?? null"
              >
                {{ choice.label
                }}<template v-if="choice.card">
                  · {{ choice.card.name }}<small>{{ cardAddress(choice.card) }}</small></template
                ><small v-if="choice.effect">{{ choice.effect }}</small>
              </button>
            </template>
            <template v-else-if="debugPrompt.kind === 'places'">
              <button
                v-for="(place, i) in debugPrompt.places"
                :key="i"
                :aria-pressed="selected.includes(i)"
                @click="toggle(i)"
              >
                {{ cardAddress(place) }}
              </button>
            </template>
            <template v-else-if="debugPrompt.kind === 'bits'">
              <button
                v-for="(choice, i) in debugPrompt.choices"
                :key="i"
                :aria-pressed="selected.includes(i)"
                @click="toggle(i)"
              >
                {{ choice.label }}
              </button>
            </template>
            <SourceAnnounceCard v-else-if="debugPrompt.kind === 'announce'" :key="debugPrompt.id"
              :prompt="debugPrompt" :busy="busy" @answer="answer" @preview="preview = $event" />
            <template v-else>
              <div v-for="(card, i) in candidates.map(debugCard)" :key="i">
                <label v-if="debugPrompt.kind === 'counters'"
                  >{{ card.name }}（最多 {{ card.available }}）<input
                    :value="counters[i]"
                    @input="setCounter(i, Number(($event.target as HTMLInputElement).value))"
                    type="number"
                    min="0"
                    :max="card.available"
                /></label>
                <button v-else :aria-pressed="selected.includes(i)" @click="toggle(i)" @mouseenter="preview = card">
                  {{ selected.includes(i) ? `${selected.indexOf(i) + 1}. ` : '' }}{{ card.name
                  }}<small>{{ cardAddress(card) }}{{ i >= (debugPrompt.cards?.length ?? 0) ? ' · 已选素材' : '' }}</small>
                </button>
              </div>
            </template>
            <button v-if="!['choice', 'announce'].includes(debugPrompt.kind)" :disabled="!!validation" @click="answer(selection)">
              提交选择（{{ selected.length }}）
            </button>
            <button v-if="debugPrompt.cancelable || debugPrompt.finishable" @click="answer({ cancel: true })">
              {{ debugPrompt.finishable ? '完成素材选择' : '取消选择' }}
            </button>
          </fieldset>
          <small v-if="validation && !['choice', 'toggle', 'announce'].includes(debugPrompt.kind)">{{ validation }}</small>
        </template>
        <details>
          <summary>手牌与公开卡片</summary>
          <div class="native-options">
            <button v-for="card in knownCards" :key="addressKey(card)" @click="preview = card">
              {{ card.name
              }}<small
                >{{ cardAddress(card)
                }}<template v-if="card.attack !== undefined">
                  · ATK {{ card.attack }} / DEF {{ card.defense }}</template
                ></small
              >
            </button>
          </div>
        </details>
        <div v-if="debugPreview" class="native-preview">
          <strong>{{ debugPreview.name }}</strong>
          <p>{{ debugPreview.description }}</p>
        </div>
        <details>
          <summary>最近过程（{{ state.messageCount }} 条消息）</summary>
          <ol>
            <li v-for="event in state.fieldEvents?.slice(-16)" :key="event.index">
              {{ event.index + 1 }} · {{ eventName(event.opcode) }}
            </li>
          </ol>
        </details>
      </template>
    </template>
  </aside>
</template>

<script setup lang="ts">
import { assetURL } from "../core/resources/ResourceConfig";

import { computed, onMounted, onBeforeUnmount, ref, shallowRef, watch, nextTick } from 'vue';
import {
  addressKey,
  nativePhase,
  nativeCantCheckGrave,
  NativeDuelTransportError,
  placeZone,
  selectionError,
  visibleCard,
  zoneName,
  type NativeAnswer,
  type NativeCard,
  type NativeInfo,
  type NativeState,
  type DuelStartOptions,
} from '../core/duel/NativeDuelClient';
import { nativeDeckKnowledge } from '../core/duel/NativeDeckKnowledge';
import { buildLiveCardIndex, projectDisplayCard } from '../core/duel/SourceCardReference';
import { createFieldDuelClient } from '../core/duel/FieldDuelClient';
import {
  ensureDiyCardsLoaded,
  getActiveDiyCardCount,
  getDiyPacks,
  importDiyPackageFile,
  subscribeDiyPool,
} from '../core/diy/DiyCardStore';
import { useDeckEditorStore } from '../core/deck/DeckEditorStore';
import { emptyDeck, parseYdk, writeYdk } from '../core/deck/DeckEditorModel';
import {
  PILOT_CATALOG,
  findPilotCatalogEntry,
  matchDeckPilotCatalog,
} from '../core/duel/strategy/PilotCatalog';
import {
  DUEL_STRENGTH_TIERS,
  parseDuelDirective,
  type DuelFirstPlayer,
  type DuelLaunchRequest,
  type DuelStrengthTier,
} from '../core/duel/browser/DuelDirective';
import { pickRandomOpponentDeck } from '../core/duel/browser/OpponentDeckMatcher';
import { readLatestTavernDirective } from '../core/duel/TavernChatBridge';
import SourceDuelUI from './SourceDuelUI.vue';
import SourceDuelBattleReport from './SourceDuelBattleReport.vue';
import { captureBattleReportChat, type BattleReportChatTarget } from '../core/duel/DuelBattleReportChat';
import type { DuelBattleReportInput } from '../core/duel/DuelBattleReport';
import type { PresentationResult } from '../core/duel/NativeDuelPlayback';
import { BrowserDuelError } from '../core/duel/browser/BrowserDuelContract';
import type { DuelPreloadProgress, DuelPreloadNotify } from '../core/resources/DuelPreload';
import { onResourceProgress, resourceProgress } from '../core/resources/ResourceLoader';
import type { DuelSceneInitProgress } from '../core/renderer/DuelScene3D';
import SourceAnnounceCard from './SourceAnnounceCard.vue';
import SourceLifePoints from './SourceLifePoints.vue';
import { nativeInteractionState, type NativeInteractionState } from '../core/duel/NativeInteractionState';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import duelDefaults from '../../assets/data/duel-defaults.json';
import { CUSTOM_DUEL_DECK, DUEL_SETUP_KEY, readDuelSetup, saveDuelPreference } from '../core/duel/DuelPreferences';
import cutinCatalog from '../../assets/monster-cutins/catalog.json';
import { sourcePromptState } from '../core/duel/SourcePromptText';
import { SourceDuelSelectionLifecycle } from '../core/duel/SourceDuelSelectionLifecycle';
import { sourceAutomaticSelection } from '../core/duel/SourceAutomaticSelection';
import { duelStartSeed } from '../core/duel/DuelStartSeed';
import { sourceFieldSelection, sourceFieldAutoSubmit, sourceToggleSelection } from '../core/duel/SourceSelection';
import { chainTimings, sourceChainPass, type ChainTiming } from '../core/duel/SourceDuelPresentation';
const props = withDefaults(
  defineProps<{
    active?: boolean;
    quality?: 'high' | 'balanced' | 'performance' | 'low' | 'potato';
    debug?: boolean;
    appearanceBusy?: boolean;
    presentationFault?: boolean;
    initProgress?: DuelSceneInitProgress;
    muted?: boolean;
    phaseReady?: boolean;
    hoveredZone?: string | null;
    pilePoint?: (controller: number, location: number) => { x: number; y: number } | null;
    cardPoint?: (card: Pick<NativeCard, 'controller' | 'location' | 'sequence'>) => { x: number; y: number; height: number } | null;
    presentationDiagnostics?: string;
    confirmationCard?: NativeCard | null;
    fieldInfo?: Array<{ summon: number; specialSummon: number; attack: number }>;
    playbackPaused?: boolean;
    accelerationSpeed?: number;
    accelerating?: boolean;
    playbackControls?: boolean;
    prepareDuel?: (
      decks: readonly string[],
      windbot: boolean,
      notify: DuelPreloadNotify,
      signal: AbortSignal,
      meta?: { opponentMode?: 'pilot' | 'manual'; botStrategy?: string; hintText?: string },
    ) => Promise<void | { commit(): void; rollback(): void }>;
    present?: (
      state: NativeState,
      player: number,
      resync: boolean,
      onFrame: (state: NativeState) => void,
    ) => Promise<PresentationResult>;
  }>(),
  { active: true, debug: false, muted: false, confirmationCard: null, playbackPaused: false, accelerationSpeed: 2, accelerating: false, playbackControls: false },
);

const emit = defineEmits<{
  'close-confirmation-card': [];
  infoHeld: [value: boolean];
  pause: [];
  resume: [];
  toggleAcceleration: [];
  interaction: [state: NativeInteractionState];
  state: [state: NativeState, player: number, resync: boolean];
  'selection-start': [state: NativeState, player: number];
  busy: [value: boolean];
  places: [zones: string[]];
  debug: [];
  audio: [];
  deck: [];
  presentationPreview: [kind: string];
  interactionPreview: [kind: string];
}>();
const confirmationSamples = [
  ['confirm', '确认卡片'],
  ['deck', '翻开卡组顶'],
  ['target', '对象确认闪光'],
  ['target-line', '对象指示线'],
  ['equip-line', '装备指示线'],
  ['popup', '确认列表弹窗'],
  ['selection', '选牌勾选与变灰'],
  ['sort', '排序编号弹窗'],
  ['locked', '必选素材锁定'],
  ['clear', '清除确认预览'],
];
const presentationSample = ref('special'),
  presentationHigh = ref(false),
  presentationAttribute = ref('16');
const interactionSamples = [
  ['hover', '手牌悬停'],
  ['appeal', '点击手牌'],
  ['default', '手牌回落'],
  ['blue', '蓝色可操作与选中框'],
  ['yellow', '黄色可操作与选中框'],
  ['yellow-slanted', '倾斜手牌可发动光框'],
  ['yellow-field', '场上怪兽可发动光框'],
  ['monster', '选怪兽位置'],
  ['spell', '选魔陷位置'],
  ['field', '选场地位置'],
  ['card', '选场上卡与箭头'],
  ['clear', '清除交互预览'],
];
const effectPopupPreview = ref(false),
  effectPreviewCard = shallowRef<NativeCard | null>(null),
  effectPreviewResult = ref('');
const debugLifeRoot = ref<HTMLElement | null>(null),
  debugLifeUnit = ref(1);
let debugLifeObserver: ResizeObserver | undefined;
watch(debugLifeRoot, element => {
  debugLifeObserver?.disconnect();
  if (!element) return;
  const measure = () => {
    debugLifeUnit.value = Math.min(element.clientWidth / 1920, element.clientHeight / 1080);
  };
  measure();
  debugLifeObserver = new ResizeObserver(measure);
  debugLifeObserver.observe(element);
});
onBeforeUnmount(() => debugLifeObserver?.disconnect());
const effectPreviewMode = ref('chain'),
  effectPreviewCount = ref(1),
  effectPreviewSelected = ref<number[]>([]);
const effectPreviewCandidates = computed(() =>
  ['cards', 'cards-cancel', 'finish', 'materials', 'field-cancel'].includes(effectPreviewMode.value)
    ? knownCards.value
        .filter(c => c.code)
        .slice(0, effectPreviewCount.value)
        .map((c, i) => (effectPreviewMode.value === 'field-cancel' ? { ...c, location: 4, sequence: i } : c))
    : [],
);
const effectPreviewValidation = computed(() =>
  ['cards', 'cards-cancel', 'materials', 'field-cancel'].includes(effectPreviewMode.value) &&
  effectPreviewState.value?.prompt
    ? (selectionError(effectPreviewState.value.prompt, { indices: effectPreviewSelected.value }) ?? '')
    : '',
);
function openEffectPreview(mode: string) {
  effectPreviewMode.value = mode;
  effectPreviewSelected.value = [];
  effectPreviewCard.value = mode === 'actions' ? (knownCards.value.find(c => c.code) ?? null) : null;
  effectPopupPreview.value = true;
}
function toggleEffectPreview(i: number) {
  if (effectPreviewState.value?.prompt)
    effectPreviewSelected.value = sourceToggleSelection(
      effectPreviewState.value.prompt,
      effectPreviewSelected.value,
      i,
    );
}
const effectPreviewState = computed(() => {
  if (!state.value) return null;
  const cards = knownCards.value.filter(c => c.code).slice(0, 2);
  if (!cards.length) return null;
  if (effectPreviewMode.value === 'actions')
    return {
      ...state.value,
      winner: null,
      prompt: {
        id: 'debug-action-popup',
        opcode: 11,
        player: view.value,
        kind: 'choice',
        choices: [
          { card: cards[0], value: 5, label: '发动', effect: '预览效果一' },
          { card: cards[0], value: 65541, label: '发动', effect: '预览效果二' },
        ],
      },
    };
  return {
    ...state.value,
    winner: null,
    prompt: ['cards', 'cards-cancel', 'finish', 'materials', 'field-cancel'].includes(effectPreviewMode.value)
      ? {
          id: 'debug-card-popup',
          opcode: ['finish', 'materials'].includes(effectPreviewMode.value) ? 26 : 15,
          player: view.value,
          kind: ['finish', 'materials'].includes(effectPreviewMode.value) ? 'toggle' : 'cards',
          cancelable: ['cards-cancel', 'field-cancel'].includes(effectPreviewMode.value),
          finishable: effectPreviewMode.value === 'finish',
          cards: effectPreviewCandidates.value,
          min: 1,
          max: 2,
          hint: effectPreviewMode.value === 'materials' ? '请选择要作为融合素材的卡' : '选择卡片',
          choices: [],
        }
      : ['yesno', 'yesno-long'].includes(effectPreviewMode.value)
        ? {
            id: 'debug-yesno-popup',
            opcode: 12,
            player: view.value,
            kind: 'choice',
            card: cards[0],
            hint:
              effectPreviewMode.value === 'yesno-long'
                ? '怪兽召唤成功，是否在怪兽区发动「珠泪哀歌族·梅洛人鱼」的诱发类效果？\n稍后将询问其他可以发动的效果。'
                : `是否发动「${cards[0].name}」的效果？`,
            choices: [
              { value: 1, label: '是／发动' },
              { value: 0, label: '否' },
            ],
          }
        : {
            id: 'debug-effect-popup',
            opcode: 16,
            player: view.value,
            kind: 'choice',
            choices: [
              { card: cards[0], value: 7, label: '发动效果', effect: '预览效果一' },
              { card: cards[0], value: 19, label: '发动效果', effect: '预览效果二' },
              ...(cards[1] ? [{ card: cards[1], value: 41, label: '发动效果', effect: '预览效果三' }] : []),
              { value: -1, label: '不发动' },
            ],
          },
  };
});
function finishEffectPreview(answer: NativeAnswer) {
  effectPreviewResult.value = `预览响应 ${answer.indices ? answer.indices.join(',') : (answer.value ?? '取消')}（未发送核心）`;
  effectPopupPreview.value = false;
}
const lifePreviewState = shallowRef<NativeState | null>(null),
  lifePreviewViewer = ref(0),
  lifeFreeze = ref(true);
let lifePreviewSerial = 0;
async function previewLife(side: number, delta: number) {
  if (!state.value) return;
  const before = {
    ...state.value,
    session: `lp-preview-${++lifePreviewSerial}`,
    winner: null,
    prompt: null,
    lp: [...state.value.lp],
    lifeChange: undefined,
  };
  lifePreviewViewer.value = view.value;
  lifePreviewState.value = before;
  await nextTick();
  const from = before.lp[side],
    to = from + delta,
    lp = [...before.lp];
  lp[side] = Math.max(0, to);
  lifePreviewState.value = { ...before, lp, lifeChange: { id: before.session, player: side, from, to, delta } };
  if (delta < 0) void fieldSoundPlayer.playSound('SE_COST_DAMAGE', 1, undefined, { clock: 'duel' });
}
const cinematicSample = ref('fusion'),
  cinematicCount = ref(2),
  cinematicCode = ref('89631139'),
  cinematicSide = ref('0');
const cinematicFreeze = ref(false),
  cinematicTime = ref(0.6);
const savedSetup = readDuelSetup();
const avatarFrame = ref(savedSetup.avatarFrame);
const sourceUI = ref<{ openPhases(): void } | null>(null);
const sourceList = ref<{ controller: number; location: number; sequence?: number } | null>(null);
const client = createFieldDuelClient(),
  store = useDeckEditorStore();
const info = shallowRef<NativeInfo | null>(null),
  // Worker/presentation snapshots are replaced atomically. Their immutable
  // protocol histories must not become thousands of deep reactive proxies.
  state = shallowRef<NativeState | null>(null),
  busy = ref(false),
  error = ref(''),
  notice = ref('');
const autoStartParam = new URLSearchParams(location.search).get('autostart') === '1';
const connected = computed(() => !!info.value),
  setup = ref(!autoStartParam),
  seed = ref(savedSetup.seed),
  noShuffle = ref(savedSetup.noShuffle);
const capabilities = computed(() => {
  // Track the negotiated info before reading the adapter's capability getter.
  return info.value ? client.capabilities : { firstPlayer: false, opponentName: false, strategy: false };
});
const timing = ref<ChainTiming>('smart');
function setTiming(value: ChainTiming) {
  timing.value = value;
  try {
    localStorage.setItem('ygo.chainTiming', value);
  } catch (cause) {
    console.warn('[NativeDuel] 时点设置无法保存', cause);
  }
  if (!busy.value && sourceChainPass(prompt.value, value)) void answer({ value: -1 });
}
const opponent = ref<'pilot' | 'manual'>(savedSetup.opponent),
  deckNames = ref<string[]>(savedSetup.deckNames);
type LoadedDeck = { name: string; text: string };
const loadedDecks = ref<Array<LoadedDeck | null>>(savedSetup.deckNames.map((name, side) =>
  name === CUSTOM_DUEL_DECK ? { name, text: savedSetup.decks[side] } : null));
const deckVersions = [0, 0];
const deckLoading = ref([false, false]), deckErrors = ref(['', '']);
const decksReady = computed(() => connected.value && loadedDecks.value.every((deck, side) =>
  deck?.name === deckNames.value[side] && !!deck?.text.trim() && !deckLoading.value[side] && !deckErrors.value[side]));

function setDeck(side: number, name: string, text: string) {
  deckVersions[side]++;
  loadedDecks.value[side] = { name, text };
  deckNames.value[side] = name;
  deckLoading.value[side] = false;
  deckErrors.value[side] = '';
}
const botStrategy = ref(savedSetup.botStrategy);
const firstPlayer = ref<DuelFirstPlayer>('player');
const opponentName = ref('');
const directiveInput = ref('');
const directiveStrength = ref<'' | DuelStrengthTier>('');
const blindOpponentDeck = ref(false);
const lastPickedDeckId = ref('');
const lastChatDirectiveKey = ref('');
type DrawStatus = { prefix: string; name: string; poolSize: number; strength: string; turn: string };
const directiveResult = shallowRef<string | DrawStatus>('');
const hosted = window.parent !== window && new URLSearchParams(location.search).get('hosted') === '1';
const hostContextReady = ref(!hosted);
const pendingLaunchDirective = shallowRef<DuelLaunchRequest>();
type AutoStart = Pick<DuelLaunchRequest, 'requestId' | 'targetKey'> & { generation: number };
const pendingAutoStart = shallowRef<AutoStart>();
let launchGeneration = 0;
let lastLaunchRequestId = 0;
function invalidateLaunch() {
  launchGeneration++;
  if (pendingAutoStart.value || pendingLaunchDirective.value) setup.value = true;
  pendingAutoStart.value = undefined;
  pendingLaunchDirective.value = undefined;
}
function cancelPreparation() {
  invalidateLaunch();
  preloadController?.abort();
  setup.value = true;
}
function currentLaunch(token: AutoStart, target = refreshChatTarget()) {
  return !disposed && token.targetKey === target?.key && token.generation === launchGeneration
    && token.requestId === lastLaunchRequestId && !state.value?.session && !state.value?.winner && !reportExport;
}
let explicitDirectiveActive = false;
let applyingAutoSetup = false;
const manualSetupEdited = ref(false);
function withAutoSetup<T>(fn: () => T): T {
  const prev = applyingAutoSetup;
  applyingAutoSetup = true;
  try {
    return fn();
  } finally {
    applyingAutoSetup = prev;
  }
}
// Keep each manual choice independently so editing one field never adopts the
// rest of a chat's automatic setup as a global preference.
function manualChoice<T>(source: () => T) {
  let value = source();
  watch(source, next => {
    if (applyingAutoSetup) return;
    value = next;
    manualSetupEdited.value = true;
  }, { flush: 'sync' });
  return () => value;
}
const manualOpponent = manualChoice(() => opponent.value);
const manualStrategy = manualChoice(() => botStrategy.value);
const manualFirstPlayer = manualChoice(() => firstPlayer.value);
const manualInput = manualChoice(() => directiveInput.value);
const manualStrength = manualChoice(() => directiveStrength.value);
const manualDeck = manualChoice(() => loadedDecks.value[1]);
const manualDeckName = manualChoice(() => deckNames.value[1]);

watch(directiveInput, () => {
  if (!applyingAutoSetup) withAutoSetup(() => { directiveStrength.value = manualStrength(); });
}, { flush: 'sync' });

function refreshChatTarget(notifiedKey?: string | null) {
  const target = captureBattleReportChat();
  // A queued B update may arrive after the host has already switched back to A.
  const missedSwitch = notifiedKey !== undefined && notifiedKey !== (target?.key ?? null);
  if (missedSwitch || target?.key !== currentChat.value?.key) {
    invalidateLaunch();
    explicitDirectiveActive = false;
    lastChatDirectiveKey.value = '';
    lastPickedDeckId.value = '';
    directiveResult.value = '';
    withAutoSetup(() => {
      directiveInput.value = manualInput();
      directiveStrength.value = manualStrength();
      opponentName.value = '';
      firstPlayer.value = manualFirstPlayer();
      opponent.value = manualOpponent();
      botStrategy.value = manualStrategy();
      if (loadedDecks.value[1] !== manualDeck()) {
        deckNames.value[1] = manualDeckName();
        loadedDecks.value[1] = manualDeck();
      }
    });
    currentChat.value = target;
  }
  return target;
}

const BROWSER_DECK_LIB_KEY = 'mdpro3-st.deck-library.v1';

function loadActiveBrowserPlayerDeck(): boolean {
  try {
    const raw = localStorage.getItem(BROWSER_DECK_LIB_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as {
      selected?: unknown;
      decks?: Record<string, { name?: unknown; main?: unknown; extra?: unknown; side?: unknown }>;
    } | null;
    const selectedKey = typeof parsed?.selected === 'string' ? parsed.selected : '';
    const entry = selectedKey && parsed?.decks && typeof parsed.decks === 'object' ? parsed.decks[selectedKey] : undefined;
    if (!entry || !Array.isArray(entry.main)) return false;
    const toIds = (list: unknown) =>
      Array.isArray(list) ? list.map(Number).filter(n => Number.isInteger(n) && n > 0) : [];
    const main = toIds(entry.main);
    if (main.length === 0) return false;
    const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : '自定义卡组';
    const text = writeYdk({
      ...emptyDeck(name),
      main,
      extra: toIds(entry.extra),
      side: toIds(entry.side),
    });
    if (!text.trim()) return false;
    setDeck(0, CUSTOM_DUEL_DECK, text);
    return true;
  } catch (cause) {
    console.warn('[NativeDuel] 浏览器卡组库读取失败', cause);
    return false;
  }
}

function applyDirective(raw: string, strength?: DuelStrengthTier) {
  withAutoSetup(() => {
    directiveInput.value = raw;
    directiveStrength.value = strength ?? manualStrength();
  });
}

function syncDirectiveFromChat(autoRoll = false, manual = false) {
  const target = refreshChatTarget();
  const hit = readLatestTavernDirective();
  if (!hit || hit.targetKey !== target?.key) {
    if (manual) directiveResult.value = '未在最近的 AI 聊天楼层中检测到 <ygo-duel> 指令。';
    return;
  }
  const key = `${hit.targetKey}:${hit.messageIndex}:${hit.directive.raw}`;
  if (!manual && key === lastChatDirectiveKey.value) return;
  lastChatDirectiveKey.value = key;
  if (manual) {
    manualSetupEdited.value = false;
    explicitDirectiveActive = false;
  }
  if (manual || autoRoll) applyDirective(hit.directive.raw, hit.directive.strength);
  if (autoRoll && opponent.value === 'pilot') {
    const fromFloor = `第 ${hit.messageIndex + 1} 楼${hit.author ? `（${hit.author}）` : ''}`;
    withAutoSetup(() => rollOpponentDeck(`已从${fromFloor}读取｜`));
  } else {
    directiveResult.value = `已检测到第 ${hit.messageIndex + 1} 楼的决斗指令，点击“从最新 AI 楼层读取”应用。`;
  }
}

function onManualOpponentDeckChange() {
  opponentName.value = '';
  lastPickedDeckId.value = '';
  directiveResult.value = '';
  void loadDeck(1);
}

function rerollOpponentDeck() {
  refreshChatTarget();
  // Rerolling an automatically filled directive still belongs to that chat.
  if (directiveInput.value !== manualInput()) withAutoSetup(rollOpponentDeck);
  else rollOpponentDeck();
}

function rollOpponentDeck(prefix = '') {
  const raw = directiveInput.value.trim();
  const parsed = parseDuelDirective(raw);
  const deckQuery = parsed ? parsed.deckQuery : raw || undefined;
  const strength = parsed?.strength ?? (directiveStrength.value || undefined);
  const name = parsed?.opponentName ?? undefined;
  const turnChoice: DuelFirstPlayer = parsed ? parsed.firstPlayer : firstPlayer.value;

  const picked = pickRandomOpponentDeck({
    deckQuery,
    opponentName: name,
    strength,
    firstPlayer: turnChoice,
    excludeDeckId: lastPickedDeckId.value || undefined,
  });
  setDeck(1, CUSTOM_DUEL_DECK, picked.entry.ydk);
  botStrategy.value = 'auto';
  opponentName.value = capabilities.value.opponentName ? picked.opponentName ?? '' : '';
  firstPlayer.value = capabilities.value.firstPlayer ? picked.resolvedFirstPlayer : 'player';
  lastPickedDeckId.value = picked.entry.id;

  const turnText = firstPlayer.value === 'opponent' ? '对手先手'
    : capabilities.value.firstPlayer ? '我方先手' : '本机服务固定我方先手';
  const strengthNote = picked.requestedStrength
    ? (picked.strengthMatched ? `${picked.requestedStrength}` : `${picked.entry.strength}（已按主题放宽强度）`)
    : picked.entry.strength;
  directiveResult.value = {
    prefix, name: picked.entry.name, poolSize: picked.poolSize, strength: strengthNote, turn: turnText,
  };
}
const confidenceText: Record<'high' | 'medium' | 'low' | 'none', string> = {
  high: '高置信',
  medium: '中置信',
  low: '混轴接近',
  none: '兜底',
};
const directiveStatus = computed(() => {
  const result = directiveResult.value;
  if (typeof result === 'string') return result;
  const { prefix, name, poolSize, strength, turn } = result;
  const who = opponentName.value ? `对手：${opponentName.value}｜` : '';
  return prefix + who + (blindOpponentDeck.value
    ? `已从 ${poolSize} 副候选卡组中随机抽定（${strength} · ${turn}）`
    : `抽中：${name} [${strength}]（池内 ${poolSize} 副 · ${turn}）`);
});
const opponentMatchLabel = computed(() => {
  if (opponent.value !== 'pilot' || !capabilities.value.strategy) return '';
  if (botStrategy.value === 'default') return '策略：强制使用通用兜底 · SharedDefault';
  if (botStrategy.value !== 'auto') {
    const forced = findPilotCatalogEntry(botStrategy.value);
    return forced ? `策略：手动指定 ${forced.displayName}` : '';
  }
  const text = loadedDecks.value[1]?.text.trim();
  if (!text) return '';
  try {
    const parsed = parseYdk(text);
    const match = matchDeckPilotCatalog(parsed);
    if (!match.entry) return '自动匹配：未命中专精卡组，将由通用策略 · SharedDefault 接管';
    const others = match.candidates
      .filter(c => c.eligible && c.id !== match.entry!.id)
      .slice(0, 2)
      .map(c => findPilotCatalogEntry(c.id)?.displayName.split(' · ')[0] ?? c.id);
    const suffix = others.length ? `（次优候选：${others.join(' / ')}）` : '';
    return `自动匹配：${match.entry.displayName}（${confidenceText[match.confidence]} · ${match.score} 分）${suffix}`;
  } catch (cause) {
    console.warn('[MDPro3-ST] 无法匹配对手卡组策略', cause);
    return '';
  }
});
let saveSetupTimer: ReturnType<typeof setTimeout> | undefined;
let setupSavePending = false;
function writeDuelSetupPreference() {
  if (!decksReady.value) return;
  const player = loadedDecks.value[0], rival = manualDeck();
  if (!player || !rival) return;
  const pairs = [player, rival];
  setupSavePending = false;
  saveDuelPreference(DUEL_SETUP_KEY, { opponent: manualOpponent(), botStrategy: manualStrategy(),
    deckNames: pairs.map(deck => deck.name), decks: pairs.map(deck => deck.text), avatarFrame: avatarFrame.value,
    seed: seed.value, noShuffle: noShuffle.value });
}
function flushDuelSetupSave() {
  if (saveSetupTimer !== undefined) {
    clearTimeout(saveSetupTimer);
    saveSetupTimer = undefined;
  }
  if (setupSavePending) writeDuelSetupPreference();
}
watch([opponent, botStrategy, loadedDecks, decksReady, avatarFrame, seed, noShuffle], () => {
  setupSavePending = true;
  if (saveSetupTimer !== undefined) clearTimeout(saveSetupTimer);
  saveSetupTimer = setTimeout(() => {
    saveSetupTimer = undefined;
    writeDuelSetupPreference();
  }, 250);
}, { deep: true, flush: 'post' });
const selected = ref<number[]>([]),
  counters = ref<number[]>([]),
  preview = shallowRef<NativeCard | null>(null);
const fieldCandidate = ref<number | null>(null);
const inspected = shallowRef<NativeCard | null>(null),
  aim = shallowRef<NativeCard | null>(null);
let disposed = false;
const preload = ref<DuelPreloadProgress | null>(null), preloadFailed = ref(false);
let preloadController: AbortController | undefined;
const startingDuel = ref(false);
const resProgress = ref(resourceProgress());
const offResProgress = onResourceProgress(() => {
  resProgress.value = resourceProgress();
});
const initHighWater = ref(22);
const preloadPercent = computed(() => {
  const p = preload.value;
  if (!p) return 0;
  if (!p.total) return 100;
  return Math.max(0, Math.min(100, Math.round((p.completed / p.total) * 100)));
});
const showInitBanner = computed(() => {
  if (preload.value || error.value) return false;
  const inActiveDuel = Boolean(state.value?.session && !state.value?.winner);
  if (inActiveDuel) return false;
  if (startingDuel.value) return true;
  if (setup.value) return false;
  return Boolean(
    pendingAutoStart.value ||
      (autoStartParam && (busy.value || props.appearanceBusy || !connected.value || !decksReady.value)),
  );
});
const rawInitPercent = computed(() => {
  if (startingDuel.value) return 96;
  const sceneDone = props.initProgress
    ? Math.min(props.initProgress.completed, props.initProgress.total)
    : props.appearanceBusy
      ? 0
      : 10;
  const sceneTotal = props.initProgress?.total || 10;
  const sceneScore = (sceneDone / sceneTotal) * 52;
  const connScore = connected.value ? 10 : 0;
  const deckScore = decksReady.value ? 8 : 0;
  const appScore = props.appearanceBusy ? 0 : 6;
  return Math.max(22, Math.min(96, Math.round(22 + sceneScore + connScore + deckScore + appScore)));
});
watch(() => props.initProgress?.initAttemptId, () => { initHighWater.value = 22; });
const initPercent = computed(() => Math.max(initHighWater.value, rawInitPercent.value));
watch(
  rawInitPercent,
  val => {
    if ((showInitBanner.value || props.appearanceBusy) && val > initHighWater.value) {
      initHighWater.value = val;
    }
  },
  { immediate: true },
);
watch(
  () => showInitBanner.value || props.appearanceBusy,
  visible => {
    if (!visible) initHighWater.value = 22;
    else initHighWater.value = Math.max(22, rawInitPercent.value);
  },
);
const initStageText = computed(() => {
  if (startingDuel.value) return '正在启动决斗引擎并抽取起手…';
  if (!connected.value) return '正在连接决斗引擎与卡库…';
  if (props.appearanceBusy && props.initProgress?.stage) return props.initProgress.stage;
  if (!decksReady.value) return '正在读取双方卡组…';
  if (pendingAutoStart.value) return '正在校验场地与开局配置…';
  return '正在准备决斗环境…';
});
const initDetailText = computed(() => {
  const pending = resProgress.value.active + resProgress.value.queued;
  const modules = props.initProgress && props.appearanceBusy
    ? `核心模块 ${props.initProgress.completed} / ${props.initProgress.total}` : '';
  return [modules, pending > 0 ? `还有 ${pending} 项处理中` : ''].filter(Boolean).join(' · ');
});
async function prepareStart(
  selectedDecks: readonly string[],
  windbot: boolean,
  meta?: { opponentMode?: 'pilot' | 'manual'; botStrategy?: string; hintText?: string },
) {
  if (!props.prepareDuel) return;
  const controller = new AbortController(); preloadController = controller; preloadFailed.value = false;
  try {
    const lease = await props.prepareDuel(selectedDecks, windbot, (value: DuelPreloadProgress) => { if (!disposed && !controller.signal.aborted) preload.value = value; }, controller.signal, meta);
    if (disposed || controller.signal.aborted) {
      lease?.rollback();
      throw new DOMException('开局准备已取消', 'AbortError');
    }
    return lease;
  } catch (error) { preloadFailed.value = !controller.signal.aborted; throw error; }
  finally { preload.value = null; if (preloadController === controller) preloadController = undefined; }
}
const interrupted = shallowRef<NativeState | null>(null);
const interactionBlocked = computed(() => busy.value || !!interrupted.value || !!props.presentationFault);
const prompt = computed(() => interrupted.value || props.presentationFault ? null : state.value?.prompt ?? null);
const viewPlayer = ref(0);
const view = computed(() => (state.value?.opponent === 'manual' ? (prompt.value?.player ?? state.value?.sourceEventViewer ?? viewPlayer.value) : 0));
const cantCheckGrave = computed(() => nativeCantCheckGrave(state.value, view.value));
watch(cantCheckGrave, blocked => {
  notice.value = '';
  if (blocked) sourceList.value = null;
});
const candidates = computed(() => [...(prompt.value?.cards ?? []), ...(prompt.value?.selected ?? [])]);
const debugIndex = computed(() => buildLiveCardIndex(state.value?.cards ?? []));
const debugDeckKnowledge = computed(() => nativeDeckKnowledge(state.value, view.value));
function debugCard(card: NativeCard) {
  return projectDisplayCard(card, {
    viewer: view.value,
    liveIndex: debugIndex.value,
    deckKnowledge: card.location === 1 ? debugDeckKnowledge.value : undefined,
  });
}
const debugPrompt = computed(() => {
  const p = prompt.value;
  if (!p) return null;
  const card = p.card && debugCard(p.card);
  const hidden = card && !card.code;
  return {
    ...p,
    card,
    hint: hidden ? '未公开卡片' : p.hint,
    mandatory: p.mandatory?.map(debugCard),
    choices: p.choices.map((choice, index) => {
      const card = choice.card && debugCard(choice.card);
      if (card && !card.code) return { ...choice, card, label: card.name, effect: '' };
      if (!card && hidden && choice.effect) return { ...choice, label: `选项 ${index + 1}`, effect: '' };
      return { ...choice, card };
    }),
  };
});
const debugPreview = computed(() => {
  const card = preview.value;
  if (!card) return null;
  const current = debugIndex.value.get(addressKey(card));
  if (current && current.code !== card.code) return null;
  return debugCard(current ?? card);
});
const knownCards = computed(() => state.value?.cards.filter(c => visibleCard(c, view.value)) ?? []);
const selection = computed<NativeAnswer>(() => ({
  indices: selected.value,
  counts: counters.value,
}));
const validation = computed(() => (prompt.value ? selectionError(prompt.value, selection.value) : ''));
const eventNames: Record<number, string> = {
  1: '重选',
  5: '胜负',
  10: '战斗操作',
  11: '主要阶段操作',
  12: '是否发动效果',
  13: '是否执行',
  14: '选择选项',
  15: '选择卡片',
  16: '连锁响应',
  18: '选择区域',
  19: '选择表示形式',
  20: '选择祭品',
  21: '连锁排序',
  22: '移除计数器',
  23: '选择满足数值的卡片',
  24: '选择禁用区域',
  25: '排序',
  26: '选择／取消素材',
  40: '回合交替',
  41: '阶段变化',
  50: '卡片移动',
  53: '表示变化',
  60: '通常召唤',
  61: '召唤成功',
  62: '特殊召唤',
  63: '特殊召唤成功',
  70: '建立连锁',
  72: '连锁结算',
  74: '连锁结束',
  90: '抽卡',
  91: '受到伤害',
  92: '回复生命',
  94: '生命设值',
  100: '支付生命',
  110: '攻击宣言',
  111: '战斗',
  140: '宣言种族',
  141: '宣言属性',
  142: '宣言卡名',
  143: '宣言数值',
};
const eventName = (op: number) => eventNames[op] ?? `核心消息 ${op}`;
const promptTitle = computed(() => eventName(prompt.value?.opcode ?? 0));
const cardAddress = (c: Pick<NativeCard, 'controller' | 'location' | 'sequence'>) =>
  `P${c.controller + 1} · ${zoneName(c.location)} ${c.sequence + 1}`;
watch(interactionBlocked, value => emit('busy', value));
watch(
  [state, () => selected.value.slice(), () => counters.value.slice(), inspected, aim, interactionBlocked],
  () =>
    emit(
      'interaction',
      nativeInteractionState(state.value, selected.value, counters.value, inspected.value, aim.value, interactionBlocked.value),
    ),
);
watch([prompt, busy], () =>
  emit(
    'places',
    !busy.value && prompt.value?.kind === 'places'
      ? (prompt.value.places ?? []).map(placeZone).filter((z): z is string => z !== null)
      : [],
  ),
);
async function apply(next: NativeState, resync = false, allowAutomatic = true) {
  for (let passes = 0; ; passes++) {
    const current = next.prompt;
    // DuelMessage.SelectCard sends the only candidate before FieldSelect / popup creation.
    const automaticSelection = allowAutomatic && !next.fault && !next.winner ? sourceAutomaticSelection(current) : null;
    // Re-read timing live so switching OFF/ON/Auto during animations takes effect on the arriving chain window.
    const isAutomatic = () => allowAutomatic && !next.fault && !next.winner
      && (!!automaticSelection || sourceChainPass(current, timing.value));
    const result = await applyFrame(next, resync, isAutomatic);
    if (result.status !== 'completed') return;
    if (disposed || props.presentationFault || interrupted.value || next.fault || next.winner) return;
    if (!isAutomatic()) return;
    if (passes >= 255) throw Error('自动回复次数超过上限，请同步局面后继续');
    // Use the exact current prompt ID; every intervening event still plays once.
    next = await respond(current!,
      automaticSelection ?? { value: -1 });
    resync = false;
  }
}
const selectionLifecycle = new SourceDuelSelectionLifecycle();
let responseInFlight: number | undefined;
function sourceSelectionStart(card: NativeCard) {
  if (!interrupted.value && !props.presentationFault && selectionLifecycle.start(state.value, view.value, card, responseInFlight)) {
    const frame = selectionLifecycle.frame(state.value!, view.value);
    state.value = frame;
    emit('selection-start', frame, view.value);
  }
}
async function respond(current: NonNullable<NativeState['prompt']>, value: NativeAnswer) {
  responseInFlight = (state.value?.responseCount ?? 0) + 1;
  try { return await client.respond(current, value); }
  finally { responseInFlight = undefined; }
}
async function applyFrame(next: NativeState, resync = false, automaticResponse: boolean | (() => boolean) = false) {
  notice.value = '';
  const committed = state.value;
  const committedViewer = viewPlayer.value;
  const sourceNext = selectionLifecycle.attach(sourcePromptState(next));
  const resolveAutomatic = () => typeof automaticResponse === 'function' ? automaticResponse() : automaticResponse;
  const nextViewer = sourceNext.opponent === 'manual' ? (sourceNext.prompt?.player ?? viewPlayer.value) : 0;
  if (viewPlayer.value !== nextViewer) {
    preview.value = null;
    inspected.value = null;
    aim.value = null;
  }
  viewPlayer.value = nextViewer;
  const presentNext = resolveAutomatic() ? { ...sourceNext, prompt: null } : sourceNext;
  let result: PresentationResult = { status: 'completed' };
  try {
    if (props.present) result = await props.present(
      presentNext,
      viewPlayer.value,
      resync,
      (frame: NativeState) => {
        if (frame.fieldEvents?.at(-1)?.opcode === 36) {
          preview.value = null;
          inspected.value = null;
          aim.value = null;
        }
        state.value = selectionLifecycle.frame(frame, viewPlayer.value);
      },
    );
  } catch (error) {
    result = { status: 'failed', error };
  }
  if (disposed) return { status: 'cancelled' } as const;
  if (props.presentationFault && result.status === 'completed') result = { status: 'failed', error: '渲染中断' };
  if (result.status !== 'completed') {
    interrupted.value = next;
    // Playback callbacks expose intermediate frames only. Never leave a failed
    // packet's preview or an old prompt as the committed interactive state.
    state.value = committed ? { ...committed, prompt: null } : null;
    viewPlayer.value = committedViewer;
    if (result.status === 'failed') error.value = '演出中断，请重建场景。' + String(result.error);
    return result;
  }
  interrupted.value = null;
  const finalAutomatic = resolveAutomatic();
  const finalNext = finalAutomatic ? { ...sourceNext, prompt: null } : sourceNext;
  const sameSession = state.value?.session !== undefined && state.value.session === finalNext.session;
  if (!sameSession && finalNext.session) manualSetupEdited.value = false;
  state.value = selectionLifecycle.frame(finalNext, viewPlayer.value);
  selected.value = [];
  fieldCandidate.value = null;
  counters.value = (finalNext.prompt?.cards ?? []).map(() => 0);
  if (!sameSession || !preview.value || preview.value.code <= 0) preview.value = null;
  inspected.value = null;
  aim.value = null;
  if (!sameSession || !finalAutomatic) sourceList.value = null;
  emit('state', selectionLifecycle.attach(finalNext), view.value, resync);
  if (finalNext.fault) error.value = finalNext.fault;
  return result;
}
function currentRecoverableState() {
  if (disposed || interrupted.value || !state.value?.session) return;
  // applyFrame commits finalNext as raw input. Include mounts since that commit.
  const raw = selectionLifecycle.snapshot();
  if (raw?.session === state.value.session) return { state: raw, viewer: view.value };
}
async function restorePresentation() {
  const next = interrupted.value;
  if (!next || disposed || busy.value) return false;
  await run(() => apply(next, true));
  return true;
}
async function run(action: () => Promise<void>) {
  if (busy.value || disposed) return;
  busy.value = true;
  error.value = '';
  try {
    await action();
  } catch (cause) {
    if (!disposed && !(cause instanceof DOMException && cause.name === 'AbortError')) {
      recoverTransport(cause);
      error.value = String(cause);
    }
  } finally {
    busy.value = false;
  }
}
const restartRequired = ref(false);
function transportFailed(cause: unknown) {
  return cause instanceof NativeDuelTransportError || (cause instanceof BrowserDuelError &&
    ['E_TIMEOUT', 'E_WORKER', 'E_PROTOCOL', 'E_NOT_STARTED'].includes(cause.code));
}
function recoverTransport(cause: unknown) {
  if (disposed || !transportFailed(cause)) return;
  invalidateSession();
}
function invalidateSession() {
  interrupted.value = null;
  restartRequired.value = true;
  setup.value = true;
  const visible = state.value;
  if (visible && !visible.winner) {
    state.value = { ...visible, session: '', prompt: null, sourceEventViewer: undefined };
    selected.value = [];
    fieldCandidate.value = null;
    sourceList.value = null;
    emit('state', state.value, view.value, true);
  }
}
async function loadDeck(side: number) {
  const name = deckNames.value[side];
  if (name === CUSTOM_DUEL_DECK && loadedDecks.value[side]?.name === name) return;
  const version = ++deckVersions[side];
  const current = () => !disposed && deckVersions[side] === version && deckNames.value[side] === name;
  deckLoading.value[side] = true;
  deckErrors.value[side] = '';
  try {
    const text = await client.deck(name);
    if (!text.trim()) throw Error('卡组正文为空');
    if (current()) setDeck(side, name, text);
  } catch (cause) {
    if (current()) deckErrors.value[side] = `${name}：${String(cause)}`;
  } finally {
    if (current()) deckLoading.value[side] = false;
  }
}
function retryDeckLoads() {
  for (const [side, failure] of deckErrors.value.entries()) if (failure) void loadDeck(side);
}
async function connect() {
  await run(async () => {
    info.value = await client.connect();
    loadActiveBrowserPlayerDeck();
    const playerDeck = info.value.decks.includes(duelDefaults.playerDeck)
      ? duelDefaults.playerDeck
      : info.value.ai_deck;
    deckNames.value = deckNames.value.map((name, side) =>
      info.value!.decks.includes(name) || (name === CUSTOM_DUEL_DECK && loadedDecks.value[side]?.text)
        ? name : side === 0 ? playerDeck : info.value!.ai_deck);
    if (botStrategy.value !== 'auto' && botStrategy.value !== 'default') {
      const matched = findPilotCatalogEntry(botStrategy.value);
      botStrategy.value = matched ? matched.id : 'auto';
    }
    if (!capabilities.value.strategy) botStrategy.value = 'auto';
    await Promise.all([loadDeck(0), loadDeck(1)]);
    manualSetupEdited.value = false;
    const next = await client.state();
    if (next.session && !restartRequired.value) {
      withAutoSetup(() => {
        opponent.value = next.opponent === 'manual' ? 'manual' : 'pilot';
      });
      await apply(next, true);
      setup.value = false;
    }
  });
}
type SessionOptions = DuelStartOptions;
async function start(token?: AutoStart) {
  const target = refreshChatTarget();
  if (props.appearanceBusy || !decksReady.value || (token && !currentLaunch(token, target))) return;
  await run(async () => {
    const selectedDecks = (loadedDecks.value as LoadedDeck[]).map(deck => deck.text);
    try {
      await startSession(selectedDecks, opponent.value, botStrategy.value, {
        firstPlayer: firstPlayer.value, opponentName: opponentName.value || undefined,
        blindBox: opponent.value === 'pilot' && blindOpponentDeck.value,
      }, target, token);
    } catch (cause) {
      if (!disposed && (!state.value?.session || state.value.winner)) setup.value = true;
      throw cause;
    }
  });
}
const reportBinding = shallowRef<{ session: string; target: BattleReportChatTarget | null; options: SessionOptions }>();
const currentChat = shallowRef(captureBattleReportChat());
const battleReportTarget = computed(() =>
  reportBinding.value?.session === state.value?.session ? reportBinding.value?.target ?? null : null);
const canSendBattleReport = computed(() => !!battleReportTarget.value && battleReportTarget.value.key === currentChat.value?.key);
let reportExport: DuelBattleReportInput | undefined;
async function readBattleReport() {
  if (reportExport && reportExport.state.session === state.value?.session) return reportExport;
  try {
    const input = await client.export();
    if (input.state.winner && input.state.session === state.value?.session) reportExport = input;
    return input;
  } catch (cause) {
    recoverTransport(cause);
    if (!disposed && transportFailed(cause)) error.value = String(cause);
    throw cause;
  }
}
async function startSession(selectedDecks: string[], mode: 'pilot' | 'manual', strategy: string,
  options: SessionOptions, target: BattleReportChatTarget | null, token?: AutoStart) {
  const supported = capabilities.value;
  const startOptions: SessionOptions = {
    blindBox: options.blindBox,
    firstPlayer: supported.firstPlayer ? options.firstPlayer : undefined,
    opponentName: supported.opponentName ? options.opponentName : undefined,
  };
  const startSeed = duelStartSeed(seed.value, props.debug);
  const shuffleDisabled = !!props.debug && noShuffle.value;
  const hintText = [directiveInput.value, options.opponentName, deckNames.value[1] === CUSTOM_DUEL_DECK ? '' : deckNames.value[1]]
    .filter(Boolean)
    .join(' ');
  const lease = await prepareStart(selectedDecks, false, {
    opponentMode: mode,
    botStrategy: strategy,
    hintText,
  });
  if (token && !currentLaunch(token)) {
    lease?.rollback();
    if (!disposed) setup.value = true;
    return;
  }
  startingDuel.value = true;
  try {
    let next: NativeState;
    try {
      next = await client.start(selectedDecks, mode, startSeed, shuffleDisabled,
        supported.strategy && mode === 'pilot' ? strategy : undefined, startOptions);
    } catch (cause) {
      if (!disposed && 'sessionInvalidated' in client && client.sessionInvalidated) invalidateSession();
      throw cause;
    }
    if (disposed) return;
    if (token && !currentLaunch(token)) {
      if ('discardSession' in client && typeof client.discardSession === 'function') client.discardSession(next.session);
      else client.dispose();
      if (!pendingAutoStart.value && !pendingLaunchDirective.value) setup.value = true;
      return;
    }
    lease?.commit();
    interrupted.value = null;
    reportBinding.value = { session: next.session, target, options: startOptions };
    refreshChatTarget();
    reportExport = undefined;
    restartRequired.value = false;
    explicitDirectiveActive = false;
    seed.value = startSeed;
    noShuffle.value = shuffleDisabled;
    setup.value = false;
    await apply(next);
  } finally {
    lease?.rollback(); // no-op once committed
    startingDuel.value = false;
  }
}
async function rematch() {
  await run(async () => {
    const target = captureBattleReportChat();
    const previous = await readBattleReport();
    if (!previous.state.winner || previous.state.session !== state.value?.session)
      throw Error('对局已经变化，请同步局面后重试。');
    const replayDecks = previous.decks.map((deck, i) => writeYdk({ ...emptyDeck(`P${i + 1}`), ...deck }));
    const options = reportBinding.value?.session === previous.state.session ? reportBinding.value.options : {};
    const mode = previous.state.opponent === 'manual' ? 'manual' : 'pilot';
    await startSession(replayDecks, mode, previous.state.ai?.strategy ?? 'auto', options, target);
  });
}
async function refresh() {
  if (restartRequired.value) { setup.value = true; return; }
  await run(async () => apply(await client.state(), true));
}
async function answer(value: NativeAnswer) {
  if (restartRequired.value || !prompt.value) return;
  // Preserve the final click feedback before busy clears the response.
  emit(
    'interaction',
    nativeInteractionState(state.value, selected.value, counters.value, inspected.value, aim.value, false),
  );
  const current = prompt.value;
  await run(async () => {
    try {
      await apply(await respond(current, value));
    } catch (cause) {
      if (!transportFailed(cause)) {
        try { await apply(await client.state(), true, false); }
        catch (syncError) {
          recoverTransport(syncError);
          console.warn('[MDPro3-ST] 操作失败后无法同步局面', syncError);
        }
      }
      throw cause;
    }
  });
}
function setCounter(index: number, rawValue: number) {
  if (busy.value || index < 0 || index >= counters.value.length) return;
  const maxAvailable = Math.max(0, Math.trunc(candidates.value[index]?.available ?? 0));
  const clamped = Math.max(0, Math.min(maxAvailable, Math.trunc(Number.isFinite(rawValue) ? rawValue : 0)));
  counters.value[index] = clamped;
}
function toggle(index: number) {
  if (busy.value) return;
  if (prompt.value && [15, 20, 23, 26].includes(prompt.value.opcode)) {
    selected.value = sourceToggleSelection(prompt.value, selected.value, index);
    return;
  }
  if (selected.value.includes(index)) selected.value = selected.value.filter(i => i !== index);
  else {
    const max =
      prompt.value?.opcode === 15
        ? prompt.value.max
        : prompt.value?.kind === 'places' || prompt.value?.kind === 'bits'
          ? Math.max(1, prompt.value.count ?? 1)
          : undefined;
    if (max === 1) selected.value = [index];
    else if (max === undefined || selected.value.length < max) selected.value = [...selected.value, index];
  }
}
function focusCandidate(card: NativeCard) {
  if (inspected.value && addressKey(inspected.value) !== addressKey(card)) inspected.value = null;
  preview.value = card;
  aim.value = card;
}
// PlaceSelector shows its Select button before DuelButton(-3) changes the selection.
function selectFieldCard(index: number) {
  const p = prompt.value;
  if (busy.value || !p || !sourceFieldSelection(p) || fieldCandidate.value !== index) return;
  fieldCandidate.value = null;
  if (p.kind === 'counters') {
    const used = counters.value.reduce((a, b) => a + b, 0);
    if (used >= (p.count ?? 0) || (counters.value[index] ?? 0) >= (candidates.value[index]?.available ?? 0)) return;
    counters.value[index]++;
  } else toggle(index);
  void fieldSoundPlayer.playSound('SE_DUEL_DECIDE');
  if (sourceFieldAutoSubmit(p, selected.value, counters.value)) void answer(selection.value);
}
function chooseZone(zone: string) {
  notice.value = '';
  if (busy.value || prompt.value?.kind !== 'places') {
    const pile = zone.match(/^(near|far)_(graveyard|banished|extra_deck|main_deck)$/);
    if (pile?.[2] === 'graveyard' && cantCheckGrave.value) {
      notice.value = '现在不能查看此处的卡片。';
      return;
    }
    if (!props.debug && pile) {
      void fieldSoundPlayer.playSound('SE_DUEL_SELECT');
      sourceList.value = {
        controller: pile[1] === 'near' ? 0 : 1,
        location: pile[2] === 'graveyard' ? 16 : pile[2] === 'banished' ? 32 : pile[2] === 'main_deck' ? 1 : 64,
      };
    }
    return;
  }
  const index = prompt.value.places?.findIndex(p => placeZone(p) === zone) ?? -1;
  if (index >= 0) {
    void fieldSoundPlayer.playSound('SE_DUEL_SELECT');
    toggle(index);
    if (selected.value.length === Math.max(1, prompt.value.count ?? 1))
      void answer({ indices: [...selected.value].sort((a, b) => a - b) });
  }
}
function inspectCard(
  card: Pick<NativeCard, 'controller' | 'location' | 'sequence'>,
): boolean {
  if (interrupted.value || props.presentationFault || props.debug || (!busy.value && prompt.value?.kind === 'places')) return false;
  if (card.location === 16 && cantCheckGrave.value) {
    notice.value = '现在不能查看此处的卡片。';
    return true;
  }
  if ([1, 16, 32, 64].includes(card.location) && (busy.value || !prompt.value || [10, 11].includes(prompt.value.opcode))) {
    chooseZone(`${card.controller === 0 ? 'near' : 'far'}_${card.location === 1 ? 'main_deck' : card.location === 16 ? 'graveyard' : card.location === 32 ? 'banished' : 'extra_deck'}`);
    return true;
  }
  const candidate = !busy.value && sourceFieldSelection(prompt.value)
    ? candidates.value.find(c => addressKey(c) === addressKey(card)) : undefined;
  // A hidden target is selectable by address, without granting access to its identity.
  const current = knownCards.value.find(c => addressKey(c) === addressKey(card))
    ?? (candidate && [4, 8].includes(candidate.location) ? {
      controller: candidate.controller, location: candidate.location, sequence: candidate.sequence,
      position: candidate.position, code: 0, name: '未公开卡片',
    } : undefined);
  if (!current) return false;
  sourceList.value = current.location === 4 && !!((current.type ?? 0) & 0x800000)
    ? { controller: current.controller, location: 128, sequence: current.sequence } : null;
  preview.value = current;
  if (busy.value) return true;
  inspected.value = current;
  const index = candidates.value.findIndex(c => addressKey(c) === addressKey(current));
  fieldCandidate.value = null;
  if (index >= 0 && sourceFieldSelection(prompt.value)) {
    focusCandidate(current);
    void fieldSoundPlayer.playSound('SE_DUEL_SELECT');
    if (prompt.value?.kind !== 'counters' && selected.value.includes(index)) toggle(index);
    else fieldCandidate.value = index;
    return true;
  }
  if (index >= 0 && ['cards', 'toggle', 'sort'].includes(prompt.value?.kind ?? '')) {
    focusCandidate(current);
    toggle(index);
    void fieldSoundPlayer.playSound('SE_DUEL_SELECT');
    if (prompt.value && sourceFieldAutoSubmit(prompt.value, selected.value, counters.value))
      void answer(selection.value);
  }
  return true;
}
async function useEditorDeck(side: 0 | 1 = 0) {
  await run(async () => {
    await store.initialize(assetURL('deck-editor'));
    if (!store.ready) throw new Error(store.error);
    setDeck(side, CUSTOM_DUEL_DECK, writeYdk(store.deck));
  });
}
async function download() {
  await run(async () => {
    const data = await readBattleReport();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    const safeSession = (state.value?.session || 'duel').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120);
    a.download = `mdpro3-field-${safeSession}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
}
function submitAction(responseId: string, actionId: string) {
  if (prompt.value?.id !== responseId || busy.value) return;
  const choice = prompt.value.choices[Number(actionId)];
  if (choice) void answer({ value: choice.value });
}
defineExpose({
  restorePresentation,
  currentRecoverableState,
  sourceSelectionStart,
  openPhases: () => sourceUI.value?.openPhases(),
  openAppearance: cancelPreparation,
  chooseZone,
  submitAction,
  inspectCard,
  dismissCard: () => {
    sourceList.value = null;
    fieldCandidate.value = null;
    inspected.value = null;
    preview.value = null;
  },
});
function minimizeHostWindow() {
  if (hosted && window.parent !== window) {
    window.parent.postMessage({ type: 'mdpro3-duel:minimize' }, location.origin);
  }
}
function closeHostWindow() {
  if (hosted && window.parent !== window) {
    window.parent.postMessage({ type: 'mdpro3-duel:close' }, location.origin);
  }
}
const hostDuelActive = computed(
  () =>
    hosted &&
    props.active !== false &&
    !props.debug &&
    connected.value &&
    !error.value &&
    !setup.value &&
    !preload.value &&
    !showInitBanner.value &&
    Boolean(state.value?.session) &&
    !state.value?.winner,
);
// The board can be hidden by the editor while its worker and report are still owned here.
const ownsSession = computed(() => Boolean(state.value?.session || interrupted.value?.session || state.value?.winner));
watch([ownsSession, hostDuelActive], ([exists, foreground]) => {
  if (!disposed && hosted && window.parent !== window) window.parent.postMessage({
    type: 'mdpro3-duel:session-state', exists, foreground,
  }, location.origin);
});
let reportedDuelActive = false;
function postDuelActive(active: boolean) {
  if (!hosted || window.parent === window || active === reportedDuelActive) return;
  reportedDuelActive = active;
  window.parent.postMessage({ type: 'mdpro3-duel:duel-active', active }, location.origin);
}
watch(hostDuelActive, active => {
  if (!disposed) postDuelActive(active);
});
let lastAck: 'accepted' | 'rejected-active-session' | 'cancelled' = 'cancelled';
function onHostMessage(event: MessageEvent) {
  if (window.parent === window || event.origin !== location.origin || event.source !== window.parent) return;
  const request = parseHostMessage(event.data);
  if (!request) return;
  if (request.type === 'mdpro3-duel:chat-updated') {
    const target = refreshChatTarget(request.targetKey);
    if (request.targetKey !== (target?.key ?? null)) return;
    hostContextReady.value = true;
    syncHostSetup();
  } else {
    if (captureBattleReportChat()?.key !== request.targetKey) return;
    const target = refreshChatTarget();
    if (!target || request.targetKey !== target.key) return;
    if (request.requestId > lastLaunchRequestId) {
      lastLaunchRequestId = request.requestId;
      lastAck = state.value?.session || state.value?.winner || interrupted.value || reportExport
        ? 'rejected-active-session' : 'accepted';
      if (lastAck === 'accepted') pendingLaunchDirective.value = request;
    }
    const status = request.requestId === lastLaunchRequestId ? lastAck : 'cancelled';
    const ack = { type: 'mdpro3-duel:launch-ack', targetKey: target.key, requestId: request.requestId };
    window.parent.postMessage({ ...ack, status }, location.origin);
    // Old extension builds require exactly three keys. New hosts opt in via the iframe URL.
    const params = new URLSearchParams(location.search);
    if (params.has('extensionVersion') && !params.has('launchAck'))
      window.parent.postMessage(ack, location.origin);
  }
}
function parseHostMessage(data: unknown) {
  if (!data || typeof data !== 'object' || Object.getPrototypeOf(data) !== Object.prototype) return;
  const { type, targetKey, requestId, directive } = data as Record<string, unknown>;
  if (!Object.hasOwn(data, 'type') || !Object.hasOwn(data, 'targetKey')) return;
  const size = Reflect.ownKeys(data).length;
  if (targetKey !== null && !validChatKey(targetKey)) return;
  if (type === 'mdpro3-duel:chat-updated' && size === 2) return { type, targetKey } as const;
  if (type !== 'mdpro3-duel:launch-directive' || !targetKey || size !== 4 ||
      !Object.hasOwn(data, 'requestId') || !Object.hasOwn(data, 'directive') ||
      typeof requestId !== 'number' || !Number.isSafeInteger(requestId) || requestId <= 0 ||
      typeof directive !== 'string' || directive.length > 8192) return;
  const parsed = parseDuelDirective(directive);
  if (!parsed || parsed.raw !== directive) return;
  return { type, targetKey, requestId, directive } as const;
}
function validChatKey(key: unknown): key is string {
  if (typeof key !== 'string' || !key || key.length > 2048) return false;
  try {
    const ids = JSON.parse(key);
    return Array.isArray(ids) && ids.length === 3 && JSON.stringify(ids) === key &&
      ids.slice(0, 2).every(id => id === null || typeof id === 'string' || Number.isSafeInteger(id)) &&
      typeof ids[2] === 'string' && !!ids[2].trim();
  } catch { return false; }
}
function syncHostSetup() {
  if (disposed) return;
  const target = refreshChatTarget();
  if (!target || busy.value || !connected.value) return;
  const pending = pendingLaunchDirective.value;
  if (pending && pending.targetKey === target.key) {
    explicitDirectiveActive = true;
    pendingLaunchDirective.value = undefined;
    manualSetupEdited.value = false;
    withAutoSetup(() => {
      loadActiveBrowserPlayerDeck();
      opponent.value = 'pilot';
      applyDirective(pending.directive, parseDuelDirective(pending.directive)?.strength);
      rollOpponentDeck();
    });
    setup.value = false;
    pendingAutoStart.value = { requestId: pending.requestId, targetKey: pending.targetKey, generation: ++launchGeneration };
  } else if (setup.value && hostContextReady.value && !explicitDirectiveActive) {
    syncDirectiveFromChat(!manualSetupEdited.value, false);
  }
}
watch([setup, busy, connected, hostContextReady, pendingLaunchDirective], syncHostSetup);
// Reject launches synchronously, even during a busy final frame or a delayed connection.
// The normal ACK still retires the request at the host. Only explicit setup/rematch replaces a session.
watch([pendingLaunchDirective, () => state.value?.session, () => state.value?.winner], () => {
  if (state.value?.session || state.value?.winner || reportExport) {
    pendingLaunchDirective.value = undefined;
    pendingAutoStart.value = undefined;
  }
}, { flush: 'sync' });
watch([pendingAutoStart, connected, decksReady, () => props.appearanceBusy, busy], () => {
  const token = pendingAutoStart.value;
  if (disposed || !token) return;
  if (!connected.value || !decksReady.value || props.appearanceBusy || busy.value) return;
  if (!currentLaunch(token)) return;
  pendingAutoStart.value = undefined;
  void start(token);
});
const diyEnabledCount = ref(0);
const diyActiveCardCount = ref(0);
const diyImporting = ref(false);
const diyNotice = ref('');
function syncDiySummary() {
  diyEnabledCount.value = getDiyPacks().filter(p => p.enabled).length;
  diyActiveCardCount.value = getActiveDiyCardCount();
}
const offDiySummary = subscribeDiyPool(syncDiySummary);
async function importDiyInSetup(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files ? [...input.files] : [];
  input.value = '';
  if (!files.length) return;
  diyImporting.value = true;
  diyNotice.value = '';
  let count = 0;
  let cards = 0;
  const warnings: string[] = [];
  try {
    for (const file of files) {
      const summary = await importDiyPackageFile(file);
      count++;
      cards += summary.cardCount;
      warnings.push(...summary.warnings);
    }
    syncDiySummary();
    diyNotice.value = `已导入 ${count} 个 DIY 卡包（${cards} 张卡）${warnings.length ? ` · 提示：${warnings[0]}` : ''}`;
  } catch (cause) {
    diyNotice.value = `导入失败：${cause instanceof Error ? cause.message : String(cause)}`;
  } finally {
    diyImporting.value = false;
  }
}
onMounted(() => {
  void ensureDiyCardsLoaded().then(syncDiySummary).catch(() => undefined);
  try {
    const saved = localStorage.getItem('ygo.chainTiming');
    if (chainTimings.includes(saved as ChainTiming)) timing.value = saved as ChainTiming;
  } catch (cause) {
    console.warn('[NativeDuel] 时点设置无法读取', cause);
  }
  window.addEventListener('message', onHostMessage);
  if (hosted) window.parent.postMessage({ type: 'mdpro3-duel:ready' }, location.origin);
  void connect();
});
onBeforeUnmount(() => {
  disposed = true;
  invalidateLaunch();
  postDuelActive(false);
  offDiySummary();
  offResProgress();
  selectionLifecycle.clear();
  flushDuelSetupSave();
  window.removeEventListener('message', onHostMessage);
  preloadController?.abort();
  client.dispose();
  emit('places', []);
});
</script>

<style scoped>
.setup-appearance { display: grid; gap: 14px; min-width: 0; margin: 0; padding: 12px; border: 1px solid #6e8394; }
.setup-diy { display: grid; gap: 8px; min-width: 0; margin: 0; padding: 12px; border: 1px solid #6e8394; }
.setup-diy-upload { display: grid; gap: 6px; font-size: 13px; color: #dbeeff; }
.setup-directive { display: grid; gap: 10px; min-width: 0; margin: 0; padding: 12px; border: 1px solid #6e8394; }
.pilot-match-hint { margin: 0; font-size: 13px; color: #cde4ff; line-height: 1.45; }
.setup-display { display: flex; flex-wrap: wrap; gap: 12px 20px; }
.setup-appearance .setup-display :deep(label) { display: flex; align-items: center; gap: 6px; }
.setup-appearance .setup-display :deep(input[type='checkbox']) { width: auto; margin: 0; }
.native-preload { position: fixed; inset: 0; z-index: 900; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; background: rgba(3, 10, 26, 0.90); backdrop-filter: blur(8px); color: #e6f7ff; font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif; text-align: center; }
.native-autostart-banner { position: fixed; inset: 0; z-index: 80; box-sizing: border-box; pointer-events: none; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(60% 45% at 50% 42%, rgba(8, 36, 76, 0.52), rgba(3, 9, 24, 0.72)); }
.init-card { box-sizing: border-box; width: min(440px, 88vw); padding: 20px 24px 18px; border: 1px solid rgba(184, 243, 255, 0.30); background: radial-gradient(70% 55% at 50% -10%, rgba(168, 246, 255, 0.22), rgba(36, 150, 206, 0.08) 48%, transparent 78%), linear-gradient(180deg, rgba(10, 44, 86, 0.94) 0%, rgba(5, 22, 54, 0.96) 60%, rgba(3, 13, 36, 0.97) 100%); box-shadow: 0 18px 48px rgba(1, 8, 24, 0.68); display: flex; flex-direction: column; align-items: stretch; gap: 10px; color: #e6f7ff; text-align: left; font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif; }
.init-card-preload { width: min(500px, 90vw); gap: 12px; }
.init-eyebrow { display: flex; align-items: center; gap: 8px; font-size: 10px; letter-spacing: 0.2em; color: rgba(184, 243, 255, 0.68); }
.init-ring { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; border: 1.4px solid #b8f3ff; box-shadow: 0 0 8px rgba(184, 243, 255, 0.72); }
.init-card strong { font-family: "Noto Serif SC", "Songti SC", Georgia, serif; font-size: 19px; font-weight: 500; letter-spacing: 0.06em; color: #ffffff; margin: 0; }
.init-opponent { font-size: 13px; color: #f3df85; letter-spacing: 0.04em; }
.init-stage { margin: 0; font-size: 12.5px; color: #cde9ff; }
.init-hint { margin: 0; font-size: 12px; color: rgba(196, 234, 255, 0.62); }
.init-meta { font-size: 12px; color: rgba(184, 243, 255, 0.76); font-variant-numeric: tabular-nums; }
.init-bar-wrap { display: flex; align-items: center; gap: 10px; margin-top: 2px; }
.init-bar-track { position: relative; flex: 1 1 auto; height: 8px; background: rgba(184, 243, 255, 0.14); border: 1px solid rgba(184, 243, 255, 0.24); overflow: hidden; }
.init-bar-fill { position: relative; height: 100%; background: linear-gradient(90deg, #3fb8ff 0%, #9eeeff 58%, #f3df85 100%); box-shadow: 0 0 12px rgba(158, 238, 255, 0.55); transition: width 0.26s cubic-bezier(0.22, 1, 0.36, 1); }
.init-bar-active::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.42) 50%, transparent 100%); transform: translateX(-100%); animation: initBarShimmer 1.6s ease-in-out infinite; }
@keyframes initBarShimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
.init-pct { flex: 0 0 auto; min-width: 38px; text-align: right; font-size: 12.5px; font-weight: 600; color: #f3df85; font-variant-numeric: tabular-nums; }
.init-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.init-native-progress { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.init-card button { align-self: flex-end; margin-top: 4px; padding: 8px 18px; color: #e6f7ff; background: rgba(184, 243, 255, 0.10); border: 1px solid rgba(184, 243, 255, 0.36); font-size: 13px; letter-spacing: 0.06em; cursor: pointer; transition: background 0.2s ease, border-color 0.2s ease; }
.init-card button:hover { background: rgba(243, 223, 133, 0.14); border-color: rgba(243, 223, 133, 0.56); color: #f3df85; }
.setup-init-progress { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border: 1px solid rgba(184, 243, 255, 0.26); background: rgba(6, 22, 52, 0.72); }
.debug-life-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 65;
}
.effect-popup-preview {
  position: absolute;
  inset: 0;
  z-index: 70;
  pointer-events: none;
}
.close-effect-preview {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 80;
  pointer-events: auto;
}
.native-controls {
  position: absolute;
  z-index: 60;
  top: 96px;
  right: 12px;
  bottom: 74px;
  width: clamp(260px, 24vw, 355px);
  overflow-y: auto;
  padding: 14px;
  box-sizing: border-box;
  border: 1px solid #6b8998;
  border-radius: 10px;
  background: #101c29ed;
  color: #eef4ed;
  font:
    13px/1.5 'Microsoft YaHei',
    sans-serif;
}
.native-heading,
.native-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.native-heading strong {
  font-size: 20px;
  color: #e5d59b;
}
.native-heading span,
small,
.native-meta {
  color: #a7bac9;
  font-size: 11px;
}
button,
select,
input,
textarea {
  font: inherit;
  color: inherit;
  background: #233746;
  border: 1px solid #6b8290;
  border-radius: 4px;
  padding: 6px;
  box-sizing: border-box;
}
button {
  cursor: pointer;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
button:hover:not(:disabled),
button[aria-pressed='true'] {
  border-color: #e9d697;
  background: #476069;
}
.native-toolbar {
  margin: 10px 0;
}
.native-toolbar button {
  padding: 4px;
}
.native-setup {
  display: grid;
  gap: 8px;
}
label {
  display: grid;
  gap: 4px;
}
textarea,
select,
input:not([type='checkbox']) {
  width: 100%;
}
input[type='checkbox'] {
  width: auto;
}
.native-options {
  display: grid;
  gap: 6px;
  border: 0;
  padding: 0;
  margin: 8px 0;
}
.native-options button {
  width: 100%;
  text-align: left;
}
small {
  display: block;
}
.native-error {
  color: #ffb5ab;
  overflow-wrap: anywhere;
}
.native-status {
  border-left: 3px solid #ddc687;
  padding-left: 8px;
}
.native-counts {
  font-size: 11px;
}
.native-preview {
  border-top: 1px solid #476069;
  padding-top: 9px;
}
.native-preview p {
  white-space: pre-wrap;
}
h3 {
  margin: 12px 0 4px;
}
details {
  margin-top: 12px;
}
summary {
  cursor: pointer;
}
ol {
  padding-left: 24px;
}
@media (max-width: 700px) {
  .native-controls {
    top: auto;
    bottom: 62px;
    max-height: 42%;
    width: calc(100% - 24px);
    font-size: 12px;
  }
}

/* SourceDuelUI sizes prefab nodes inline. Reflow only the modal content,
   leaving field coordinates and transition transforms intact. */
@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .native-preload {
    position: absolute;
    justify-content: safe center;
    overflow-y: auto;
    padding: 12px;
    gap: 8px;
  }
  .native-toolbar { flex-wrap: wrap; }
  .native-controls, .native-preload,
  .source-duel-ui :deep(:is(.source-window, .source-question fieldset, .source-card-strip, .announce-cards, .source-description, .source-log-viewport)) {
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .native-controls :is(button, select, summary), .native-preload button,
  .source-duel-ui :deep(:is(.source-phase, .source-info-button, .source-log-button, .source-attached-button, .source-timing-button, .source-menu-button, .source-field-response button,
    .source-window button:not(.source-select-item), .source-window select, .source-window input:not([type='checkbox']))) {
    min-height: 40px !important;
    min-width: 36px;
    touch-action: manipulation;
  }
  .source-duel-ui :deep(.source-modal > .source-window:not(.source-battle-report)),
  .source-duel-ui :deep(.source-card-drawer) {
    max-width: 94%;
    max-height: 94%;
    max-height: min(94%, calc(100dvh - 16px));
    overflow-y: auto;
    overflow-wrap: anywhere;
    font-size: 14px;
  }
  .source-duel-ui :deep(.source-card-drawer) { top: 50%; transform: translate(-50%, -50%); }
  .source-duel-ui :deep(.source-detail) { top: 5%; max-height: 90%; overflow-y: auto; }
  .source-duel-ui :deep(.source-setup) { scroll-padding-block: 48px; }
  .source-duel-ui :deep(.source-setup :is(form, label, fieldset, select, input)),
  .native-options, .native-setup { min-width: 0; max-width: 100%; }
  .source-duel-ui :deep(:is(.source-setup, .source-card-drawer) > header),
  .source-duel-ui :deep(.source-setup button[type='submit']) {
    position: sticky;
    z-index: 2;
    background-color: #10151e;
  }
  .source-duel-ui :deep(:is(.source-setup, .source-card-drawer) > header) { top: 0; }
  .source-duel-ui :deep(.source-setup button[type='submit']) { bottom: 0; }
  .source-duel-ui :deep(.source-question.source-window) {
    width: min(540px, 94%) !important;
    height: auto !important;
    min-height: 0;
    padding: 6px;
  }
  .source-duel-ui :deep(.source-question > header) {
    position: relative;
    margin: 0;
    padding: 0;
    min-height: 40px;
    height: auto;
    gap: 6px;
  }
  .source-duel-ui :deep(.source-question .source-prompt-heading) {
    height: auto;
    font-size: 14px !important;
  }
  .source-duel-ui :deep(.source-question .source-field-view) {
    position: static !important;
    flex: 0 0 42px;
    transform: none !important;
  }
  .source-duel-ui :deep(.source-popup-hidden > .source-window) {
    overflow: visible !important;
  }
  .source-duel-ui :deep(.source-popup-hidden .source-question .source-field-view.opened) {
    position: absolute !important;
    top: auto !important;
    bottom: calc(100% + 6px);
    right: 0;
    left: auto !important;
    width: 56px !important;
    height: 44px !important;
    min-height: 40px !important;
    transform: none !important;
    pointer-events: auto !important;
  }
  .source-duel-ui :deep(.source-question fieldset),
  .source-duel-ui :deep(.source-question .source-choice-list),
  .source-duel-ui :deep(.source-question .source-card-strip),
  .source-duel-ui :deep(.source-question .source-question-description) {
    position: static !important;
    width: 100% !important;
    height: auto !important;
    box-sizing: border-box;
    min-width: 0;
    max-height: none;
    overflow-wrap: anywhere;
    font-size: 14px !important;
  }
  .source-duel-ui :deep(.source-question fieldset) { overflow: visible; }
  .source-duel-ui :deep(.source-announce label) { min-width: 0; }
  .source-duel-ui :deep(.source-position-options) { flex-wrap: wrap; }
  .source-duel-ui :deep(.source-question .source-question-description) { transform: none !important; padding: 10px 0; }
  .source-duel-ui :deep(.source-question .source-card-strip) {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-block: 6px;
  }
  .source-duel-ui :deep(.source-question .source-confirm-row) {
    position: sticky;
    top: auto;
    bottom: 0;
    z-index: 1;
    flex-wrap: wrap;
    gap: 6px;
    background: #10151e;
  }
  .source-duel-ui :deep(.source-question .source-confirm-row button),
  .source-duel-ui :deep(.source-yes-no .source-choice-list button) {
    height: auto;
    flex: 0 1 124px;
    font-size: 14px;
  }
  .source-duel-ui :deep(.source-question .source-effect-choice) {
    height: auto;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .source-duel-ui :deep(.source-effect-label) { min-height: 40px; }
  .source-duel-ui :deep(.source-field-response :is(.field-cancel, .field-confirm)) {
    bottom: clamp(60px, calc(620px * var(--u)), 75%);
    width: min(16vw, 64px);
    height: min(16vw, 64px);
  }
  .source-duel-ui :deep(.source-field-response .field-cancel) { left: max(10%, calc(50% - 340px * var(--u))); }
  .source-duel-ui :deep(.source-field-response .field-confirm) { left: min(90%, calc(50% + 340px * var(--u))); }
}
</style>
