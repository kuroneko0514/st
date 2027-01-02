<template>
  <section
    ref="root"
    class="source-duel-ui"
    aria-label="决斗界面"
    :style="{
      '--u': unit,
      '--frame': asset('Texture/GUI_Used/GUI_Global_Window_Frame2.png'),
      '--line': skin('GUI_Global_Window_Line'),
      '--button': asset('Texture/GUI_Used/GUI_CommonButtonL.png'),
      '--button-hover': skin('GUI_CommonButtonL_Over'),
      '--button-press': skin('GUI_CommonButtonL_On'),
    }"
  >
    <div v-if="!showSetup && state?.session && statusHud.length" class="source-status-hud" aria-hidden="true">
      <div v-for="label in statusHud" :key="label.id"
        :style="{ left: label.x + 'px', top: label.y + 'px', opacity: label.opacity, fontSize: label.fontSize + 'px' }">
        <span v-for="(part, i) in label.parts" :key="i"
          :style="{ color: part.color, fontSize: (part.scale ?? 1) + 'em' }">{{ part.text }}</span>
      </div>
    </div>
    <template v-if="layout">
      <div v-if="locationCount && !showSetup" class="source-place-count"
        :aria-label="`${locationCount.controller !== viewerSeat ? '对方' : '我方'}${zoneName(locationCount.location)} ${locationCount.count} 张`"
        :style="{ ...nodeStyle('OcgCoreUI/RootFullScreen/Popup/PlaceCount'),
          left: locationCount.x + 'px', top: locationCount.y + 'px',
          backgroundImage: 'none', '--place-count-base': asset(layout.nodes['OcgCoreUI/RootFullScreen/Popup/PlaceCount'].sprite ?? ''),
          transformOrigin: '0 90%', transform: `translateY(-10%) scaleX(${locationCount.scale})` }">
        <span :style="{ ...nodeStyle('OcgCoreUI/RootFullScreen/Popup/PlaceCount/TextPlaceCount'),
          transform: `translate(-50%,-50%) scaleX(${locationCount.scale})` }">{{ locationCount.count }}</span>
      </div>
      <div
        v-for="side in [0, 1]"
        :key="side"
        class="source-lp"
        :style="nodeStyle(`OcgCoreUI/Root/LP${side}`)"
        :aria-label="`${side ? '对方' : '我方'} LP ${state?.lp[playerAt(side)] ?? 8000}`"
      >
        <div class="source-avatar" :style="nodeStyle(`OcgCoreUI/Root/LP${side}/AvatarPlayer${side}`)">
          <SourceAvatar :frame="avatarFrame" :active="isUiActive" :plain="quality === 'potato'" :snapshot="quality === 'performance' || quality === 'low'"
            :fps="quality === 'balanced' ? 15 : 0" />
        </div>
        <div class="source-name" :style="nodeStyle(`OcgCoreUI/Root/LP${side}/NameBase`)">
          {{ side ? (state?.ai?.name ?? '对手') : '玩家' }}
        </div>
        <span :style="nodeStyle(`OcgCoreUI/Root/LP${side}/LP`)">LP</span>
        <SourceLifePoints
          :style="nodeStyle(`OcgCoreUI/Root/LP${side}/TextPlayer${side}LP`)"
          :value="state?.lp[playerAt(side)] ?? 8000"
          :session="state?.session ?? ''"
          :side="side"
          :player="playerAt(side)"
          :unit="unit"
          :root="root"
          :stop="lifePreviewStop"
          :change="state?.lifeChange"
          :speed="accelerating ? (accelerationSpeed ?? 2) : 1"
        />
      </div>
      <button
        class="source-menu-button"
        :style="nodeStyle('OcgCoreUI/Root/Buttons/ButtonSetting')"
        aria-label="决斗菜单"
        @click="menu = !menu"
      ></button>
      <button v-if="state?.session" class="source-info-button" :style="nodeStyle('OcgCoreUI/Root/Buttons/ButtonInfo')"
        aria-label="按住查看双方场上信息" :aria-pressed="infoHeld" @pointerdown="holdInfo"
        @pointerup="releaseInfo" @pointercancel="releaseInfo" @lostpointercapture="releaseInfo"
        @keydown.space.prevent="infoHeld = true" @keyup.space.prevent="releaseInfo" @keydown.enter.prevent="infoHeld = true" @keyup.enter.prevent="releaseInfo" @blur="releaseInfo"></button>
      <div v-if="playbackControls && state?.session" class="source-playback-controls" :style="nodeStyle(speedPath)">
        <div :style="nodeStyle(speedPath + '/PP')"><button class="source-playback-button" :style="nodeStyle(speedPath + '/PP/' + (playbackPaused ? 'ButtonPlay' : 'ButtonStop'))"
          :aria-label="playbackPaused ? '继续决斗演出' : '暂停决斗演出'" @click="emit(playbackPaused ? 'resume' : 'pause')"></button></div>
        <div :style="nodeStyle(speedPath + '/FF')"><button class="source-playback-button" :style="nodeStyle(speedPath + '/FF/' + (accelerating ? 'ButtonNor' : 'ButtonAcc'))"
          :aria-label="accelerating ? '恢复正常速度' : `启用决斗加速（${accelerationSpeed ?? 2}倍）`" :aria-pressed="!!accelerating"
          @click="emit('toggleAcceleration')"></button></div>
      </div>
      <div v-if="menu" class="source-menu source-window" aria-label="决斗菜单">
        <div v-if="hosted" class="source-menu-host-actions" role="group" aria-label="决斗窗口控制">
          <button
            type="button"
            @click="
              menu = false;
              emit('minimize');
            "
          >
            收起窗口
          </button>
          <button
            type="button"
            class="source-menu-close-button"
            title="释放游戏、音频和对局 Worker；本局不保留"
            @click="
              menu = false;
              emit('close');
            "
          >
            结束并关闭
          </button>
        </div>
        <slot name="display-settings" />
        <fieldset class="source-timing-settings" aria-label="连锁时点设置">
          <legend>连锁时点</legend>
          <button
            v-for="mode in chainTimings"
            :key="mode"
            :aria-pressed="(timing ?? 'smart') === mode"
            @click="emit('timing', mode)"
          >
            {{ chainTimingLabels[mode] }}
          </button>
          <small>全时点询问所有可选连锁；自动只问关键时点；关闭跳过可选连锁。强制效果始终保留。</small>
        </fieldset>
        <button
          @click="
            emit('settings');
            menu = false;
          "
        >
          开局设置
        </button>
        <button
          @click="
            emit('deck');
            menu = false;
          "
        >
          卡组编辑</button
        ><button
          @click="
            showCards = true;
            menu = false;
          "
        >
          查看手牌与公开卡片
        </button>
        <button
          @click="
            showGraveKits = true;
            menu = false;
          "
        >
          场边外观
        </button>
        <button
          :disabled="busy"
          @click="
            emit('refresh');
            menu = false;
          "
        >
          同步局面
        </button>
        <button @click="emit('audio')">{{ muted ? '开启音乐' : '静音音乐' }}</button>
      </div>
      <button
        class="source-log-button"
        :style="{ ...nodeStyle('OcgCoreUI/Root/Buttons/ButtonLog'), '--log-normal': logSkin(0),
          '--log-hover': logSkin(1), '--log-press': logSkin(2), '--log-disabled': logSkin(3) }"
        aria-label="决斗记录"
        :aria-expanded="showLog"
        @click="toggleLog"
      ></button>
      <button
        class="source-attached-button"
        :style="{ ...nodeStyle(attachedButtonPath), '--attached-normal': attachedSkin(0),
          '--attached-hover': attachedSkin(1), '--attached-press': attachedSkin(2) }"
        :aria-label="`玩家附加效果 ${attached.players.size} 项`"
        :aria-expanded="showAttached"
        @click="toggleAttached"
      >
        <span class="source-attached-badge" :style="{ ...nodeStyle(attachedButtonPath + '/Badge'), opacity: attached.players.size ? 1 : 0 }">
          <span :style="nodeStyle(attachedButtonPath + '/Badge/TextNum')">
            <span :key="attached.players.size" class="source-attached-num">{{ attached.players.size > 99 ? '99+' : attached.players.size }}</span>
          </span>
        </span>
      </button>
      <button
        class="source-timing-button"
        :style="{
          ...nodeStyle('OcgCoreUI/Root/Buttons/ButtonTiming'),
          backgroundImage: undefined,
          '--timing-normal': timingSkin(0),
          '--timing-hover': timingSkin(1),
          '--timing-press': timingSkin(2),
        }"
        :aria-label="`当前连锁时点：${chainTimingLabels[timing ?? 'smart']}`"
        :title="`当前：${chainTimingLabels[timing ?? 'smart']}（点击切换至${chainTimingLabels[nextTiming]}；A 全时点 / S 关闭 / D 自动）`"
        @click="emit('timing', nextTiming)"
      ></button>
      <button
        v-if="state?.session && !showSetup && (domPhase || !phaseReady)"
        class="source-phase"
        :class="{ opponent: state.turnPlayer !== viewerSeat, 'dom-phase': domPhase, 'phase-hint': phaseHint }"
        :disabled="!phaseActive"
        :style="{ backgroundImage: skin('GUI_PhaseButtonBase2') }"
        @click="showPhases = true"
        :aria-label="`阶段 ${phaseName}，第 ${state.turn} 回合`"
      >
        <small>Turn {{ state.turn }}</small
        ><strong>{{ phaseText }}</strong><small v-if="phaseBelow">{{ phaseBelow }}</small
        ><span>{{ state.turnPlayer === viewerSeat ? '我方回合' : '对方回合' }}</span>
      </button>
      <div v-if="(notice || hint) && !modal" class="source-hint" :style="nodeStyle('OcgCoreUI/Root/Hint')" role="status">
        {{ notice || hint }}
      </div>
    </template>

    <aside v-if="preview && canPreview && !showSetup" class="source-detail source-window" aria-label="卡片详情">
      <SourceUISprite
        class="source-detail-owner" :sprite="layout!.nodes[detailOwnerPath].sprite!"
        :style="{ ...nodeStyle(detailOwnerPath), backgroundImage: 'none' }" :tint="previewOwnerColor" simple />
      <header>
        <SourceUISprite class="source-detail-frame" sprite="Texture/Texture_Other/GUI_CardInfo_NameBase.png" :tint="previewFrameColors[0]" simple />
        <strong
          ref="nameText" class="source-detail-name" :class="{ 'source-renamed': preview.renamed }"
          :style="detailTextStyle('Name', preview.renamed ? '#fff000' : '#ffffff', undefined, detailNamePath)">{{ previewName }}</strong
        ><span
          v-if="previewAttribute" class="source-detail-attribute" role="img"
          :aria-label="`当前属性：${previewAttribute.label}${previewAttribute.changed ? '（已变更）' : ''}`"
          :data-changed="previewAttribute.changed"
          :style="{ ...nodeStyle(detailNamePath + 'Arribute'), backgroundColor: 'transparent' }">
          <img :src="resourceImageURL(assetURL(`native-card-faces/Texture/Icons_Attribute/GUI_T_Icon1_Attr0${previewAttribute.icon}.png`))" alt="" />
          <span
            v-if="previewAttribute.changed" class="source-attribute-change" aria-hidden="true"
            :style="{ maskImage: asset('Texture/GUI_Used/GUI_Cursor82.png') }"></span>
        </span><button aria-label="关闭卡片详情" @click="emit('preview', null)">×</button>
      </header>
      <div class="source-detail-top">
        <button class="source-detail-picture-button" type="button" :disabled="preview.code <= 0"
          aria-label="打开卡片完整情报" @click="openCardInfo">
          <SourceCardPicture :code="preview.code" :name="previewName" />
        </button>
        <div class="source-detail-properties">
          <div v-if="previewSpell" class="source-detail-spell" :aria-label="`魔陷类型 ${previewSpell.text}`">
            <img :src="resourceImageURL(imagePath(`Texture/Icons_Types/GUI_T_Icon1_Icon0${previewSpell.icon}.png`))" :style="{ ...nodeStyle(detailSpellPath + 'Type'), backgroundImage: 'none', backgroundColor: 'transparent' }" alt="" />
            <span ref="spellText" :style="detailTextStyle('TypeText', '#ffffff', undefined, detailSpellPath)">{{ previewSpell.text }}</span>
          </div>
          <div v-if="previewLevel" class="source-detail-level" :aria-label="`${previewLevel.label} ${previewLevel.text}`">
            <img :src="resourceImageURL(imagePath(layout!.selectionIcons[previewLevel.icon]))" :style="{ ...nodeStyle(detailMonsterPath + 'Level'), backgroundImage: 'none', backgroundColor: 'transparent' }" alt="" />
            <span ref="levelText" :style="detailTextStyle('LevelText', previewLevel.color)">{{ previewLevel.text }}</span>
          </div>
          <div v-if="previewScale" class="source-detail-scale" :aria-label="`灵摆刻度 ${previewScale.text}`">
            <img :src="resourceImageURL(imagePath(layout!.nodes[detailMonsterPath + 'Scale'].sprite!))" :style="{ ...nodeStyle(detailMonsterPath + 'Scale'), backgroundImage: 'none', backgroundColor: 'transparent' }" alt="" />
            <span ref="scaleText" :style="detailTextStyle('ScaleText', previewScale.color)">{{ previewScale.text }}</span>
          </div>
          <div
            v-for="row in previewBattleRows" :key="row.kind" class="source-detail-battle"
            :aria-label="`${row.label} ${previewBattle![row.kind].text}`">
            <img :src="resourceImageURL(imagePath(layout!.nodes[detailMonsterPath + row.node].sprite!))" :style="{ ...nodeStyle(detailMonsterPath + row.node), backgroundImage: 'none', backgroundColor: 'transparent', top: -row.y * unit + 'px' }" alt="" />
            <span
              ref="battleTexts" :data-node="row.node + 'Text'"
              :style="detailTextStyle(row.node + 'Text', previewBattle![row.kind].color, row.y)">{{ previewBattle![row.kind].text }}</span>
          </div>
          <span
            v-if="previewTuner" class="source-detail-tuner" role="img"
            :aria-label="`调整${previewTuner.changed ? '（已变更）' : ''}`" :data-changed="previewTuner.changed">
            <span
              v-if="previewTuner.changed" class="source-tuner-change" aria-hidden="true"
              :style="{ maskImage: asset('Texture/GUI_Used/GUI_Cursor82.png') }"></span>
            <img :src="resourceImageURL(imagePath('Texture/Icons_Types/GUI_Icon_Tuner.png'))" alt="" />
          </span>
          <span
            v-if="previewRaceIcon" class="source-detail-race" role="img"
            :aria-label="`当前种族：${previewRace.text}${previewRaceIcon.changed ? '（已变更）' : ''}`"
            :data-changed="previewRaceIcon.changed">
            <img
              v-if="previewRaceIcon.changed" class="source-race-change"
              :src="resourceImageURL(imagePath('Texture/Icons_Race/GUI_Icon_MonsterType_Outline.png'))" alt="" />
            <img
              class="source-race-icon"
              :src="resourceImageURL(imagePath(previewRaceIcon.icon
                ? `Texture/Icons_Race/GUI_T_Icon1_Type${String(previewRaceIcon.icon).padStart(2, '0')}.png`
                : 'Texture/Icons_Types/GUI_T_Icon1_Icon00.png'))" alt="" />
          </span>
          <div :class="{ 'source-detail-notes': previewBattleRows.length || previewSpell }">
            <p>{{ preview.location === 0 ? '玩家附加效果' : zoneName(preview.location) }}</p>
            <p v-if="previewRaceIcon" aria-label="当前种族">{{ previewRace.text }}</p>
          </div>
        </div>
      </div>
      <div
        class="source-detail-type"
      >
        <SourceUISprite class="source-detail-frame" sprite="Texture/Texture_Other/GUI_CardInfo_NameBase.png" :tint="previewFrameColors[1]" simple />
        <span ref="typeLineText" :style="detailTextStyle('Tpye', '#ffffff', undefined, detailTypePath)">{{ previewTypeLine }}</span>
      </div>
      <span
        v-if="previewActivated" class="source-detail-activated" role="img" aria-label="本回合已发动"
        :style="{ ...nodeStyle(detailActivatedPath), backgroundImage: 'none', pointerEvents: 'none' }">
        <SourceUISprite :sprite="layout!.nodes[detailActivatedPath].sprite!" :tint="previewFrameColors[1]" simple />
        <img :src="resourceImageURL(imagePath(layout!.nodes[detailActivatedPath + '/ActivatedIcon'].sprite!))" :style="{ ...nodeStyle(detailActivatedPath + '/ActivatedIcon'), backgroundImage: 'none' }" alt="" />
      </span>
      <p class="source-description"><span v-if="previewHints" class="source-card-hints" aria-label="卡片动态记录">{{ previewHints + '\n' }}</span><span v-if="previewSeries" class="source-card-series">{{ previewSeries }}</span><template v-if="previewPendulumDescription"><span
        v-for="(part, index) in previewPendulumDescription" :key="index" class="source-description-part"
        :class="{ 'source-description-inactive': part.inactive }">{{ part.text }}</span></template><template v-else>{{ previewDescription || '此卡片暂无说明。' }}</template></p>
    </aside>
    <TransitionGroup
      tag="nav" :css="false" appear
      class="source-card-actions source-model-actions"
      aria-label="卡片操作"
      :aria-hidden="!visibleActions.length || undefined"
      @enter="buttonMotion.enter" @leave="buttonMotion.leave"
      @enter-cancelled="buttonMotion.cancel" @leave-cancelled="buttonMotion.cancel"
    >
      <button
        v-for="(choice, index) in visibleActions"
        :key="`${buttonResponse}/${addressKey(preview!)}/${choice.value}`"
        :data-source-response="buttonResponse"
        :aria-label="`${choice.label} · ${canPreview ? previewName : '未公开卡片'}`"
        :style="{
          ...commandStyle(choice.value),
          left: `${actionPoint!.x + (index * 160 - (actions.length - 1) * 80) * unit}px`,
          top: `${actionPoint!.y - actionPoint!.height * unit}px`,
        }"
        @click="chooseAction(choice.value)"
      >
        <img v-if="commandImage(choice.value)" :src="resourceImageURL(commandImage(choice.value))" alt="" /><span>{{
          choice.label
        }}</span>
      </button>
    </TransitionGroup>
    <TransitionGroup
      tag="nav" :css="false" appear
      class="source-card-actions source-pile-actions"
      aria-label="卡堆操作"
      :aria-hidden="!visiblePileCommands.length || undefined"
      @enter="buttonMotion.enter" @leave="buttonMotion.leave"
      @enter-cancelled="buttonMotion.cancel" @leave-cancelled="buttonMotion.cancel"
    >
      <button
        v-for="(kind, index) in visiblePileCommands"
        :key="`${buttonResponse}/${listZone!.controller}/${listZone!.location}/${kind}`"
        :data-source-response="buttonResponse"
        :aria-label="`P${listZone!.controller + 1} ${zoneName(listZone!.location)} · ${kind === 'activate' ? '发动效果' : '特殊召唤'}`"
        :style="{
          left: `${listPoint!.x + (index * 160 - (pileCommands.length - 1) * 80) * unit}px`,
          top: `${listPoint!.y - pileButtonHeight(listZone!) * unit}px`,
          '--command-over': asset(layout?.commands[kind]?.[1] ?? ''),
          '--command-press': asset(layout?.commands[kind]?.[2] ?? ''),
        }"
        @click="openPileSelection(kind)"
      >
        <img :src="resourceImageURL(imagePath(layout?.commands[kind]?.[0]))" alt="" /><span>{{
          kind === 'activate' ? '发动效果' : '特殊召唤'
        }}</span>
      </button>
    </TransitionGroup>
    <div
      v-if="actionEffects.length"
      class="source-modal source-prompt-modal source-effects-popup"
      role="dialog"
      aria-label="效果选择"
    >
      <section
        class="source-window source-question"
        :style="{ height: `${Math.min(800, 75 + (actionEffects.length + 1) * 90) * unit}px` }"
      >
        <header>效果选择</header>
        <fieldset :disabled="busy">
          <div class="source-choice-list">
            <SourceEffectChoice
              v-for="choice in actionEffects"
              :key="choice.value"
              @choose="chooseActionEffect(choice.value)"
              >{{ choice.effect || '发动效果' }}</SourceEffectChoice
            >
            <SourceEffectChoice @choose="actionEffects = []">放弃</SourceEffectChoice>
          </div>
        </fieldset>
      </section>
    </div>

    <Transition name="source-pile" appear>
      <SourceCardList
        v-if="showAttached && !modal && !showSetup"
        :cards="attachedCards"
        :zone="attachedZone"
        :viewer="viewer ?? 0"
        :attached-players="attached.players"
        @preview="emit('preview', $event)"
      />
    </Transition>
    <Transition name="source-pile" appear>
      <SourceCardList
        v-if="!showAttached && listZone && (!modal || pileSelection) && !(cantCheckGrave && listZone.location === 16)"
        :cards="pileCards"
        :zone="listZone"
        :viewer="viewer ?? 0"
        :targets="currentTargets"
        @preview="$event.code ? emit('preview', $event) : undefined"
      />
    </Transition>
    <aside
      v-if="showCards && !modal"
      class="source-card-drawer source-window"
      aria-label="手牌与公开卡片"
    >
      <header>
        手牌与公开卡片<button
          aria-label="关闭卡片列表"
          @click="
            showCards = false;
            emit('close-list');
          "
        >
          ×
        </button>
      </header>
      <p v-if="!drawerCards.length">此区域没有可查看的卡片。</p>
      <div class="source-card-strip">
        <button
          v-for="card in drawerCards"
          :key="addressKey(card)"
          :aria-label="`查看 ${card.name} · P${card.controller + 1} ${zoneName(card.location)} ${card.sequence + 1}`"
          @click="
            emit('preview', card);
            showCards = false;
            emit('close-list');
          "
        >
          <SourceCardPicture :code="card.code" :name="card.name" /><span>{{ card.name }}</span
          ><small>P{{ card.controller + 1 }} · {{ zoneName(card.location) }}</small>
        </button>
      </div>
    </aside>
    <SourceDuelLogPanel :entries="sourceLog.entries" :viewer="viewer ?? 0" :unit="unit"
      :showing="showLog" :plain-avatar="quality === 'potato'" :mobile="compactLog" :avatar-frame="avatarFrame" @inspect="inspectLog" @close="hideLog"
      @select-sound="fieldSoundPlayer.playSound('SE_DUEL_SELECT')" />

    <div v-if="showSetup || !connected" class="source-modal" role="dialog" aria-label="决斗准备">
      <section class="source-window source-setup">
        <header>
          决斗准备<button v-if="state?.session" aria-label="关闭开局设置" @click="emit('settings')">×</button>
        </header>
        <slot name="setup" />
      </section>
    </div>
    <div v-else-if="state?.winner" class="source-modal" role="dialog" aria-label="决斗结果">
      <slot name="result" :catalog="cardCatalog">
      <section class="source-window source-result">
        <h1>{{ state.winner.player === viewerSeat ? 'VICTORY' : state.winner.player === playerAt(1) ? 'DEFEAT' : 'DRAW' }}</h1>
        <p>{{ state.winner.player === viewerSeat ? '我方获胜' : state.winner.player === playerAt(1) ? '对方获胜' : '平局' }}</p>
        <button @click="emit('settings')">再来一局</button>
      </section>
      </slot>
    </div>
    <div v-else-if="showGraveKits" class="source-modal" role="dialog" aria-label="场边外观">
      <section class="source-window">
        <h2>场边外观</h2>
        <slot name="grave-kits" />
        <button @click="showGraveKits = false">返回决斗</button>
      </section>
    </div>
    <div v-else-if="showPhases" class="source-modal" role="dialog" aria-label="选择阶段">
      <section class="source-window source-phase-dialog">
        <header>选择阶段</header>
        <div class="source-phase-options">
          <button
            v-for="phase in phases"
            :key="phase.key"
            :disabled="!phaseChoice(phase.key) || busy"
            :class="{ current: phaseName === phase.key }"
            :style="{ backgroundImage: skin('GUI_PhaseButtonBase2') }"
            @click="changePhase(phase.key)"
          >
            <img :src="resourceImageURL(imagePath(layout?.named[phase.icon]))" alt="" /><span>{{ phase.name }}</span>
          </button>
        </div>
        <button @click="showPhases = false">返回决斗</button>
      </section>
    </div>
    <template v-else-if="prompt && (!mainAction || pileSelection) && !state?.fault">
      <Transition :css="false" @enter="popupMotion.enter" @leave="popupMotion.leave">
        <div
          v-if="prompt.kind !== 'places' && !fieldSelection"
          ref="promptModal"
          :key="prompt.id + (chainEffectOptions ? ':effects' : ':cards')"
          class="source-modal source-prompt-modal"
          :data-source-popup="
            chainEffectOptions
              ? 'PopupDuelSelection'
              : prompt.opcode === 19
                ? 'PopupDuelPosition'
                : candidates.length || (effectCardPopup && !chainEffectOptions)
                  ? 'PopupDuelSelectCard'
                  : prompt.opcode === 13
                    ? 'PopupDuelYesOrNo'
                    : 'PopupDuelSelection'
          "
          :class="{
            'source-card-popup': !chainEffectOptions && (candidates.length || effectCardPopup),
            'source-effects-popup': chainEffectOptions || prompt.opcode === 14,
            'source-flags-popup': prompt.kind === 'bits',
            'source-popup-hidden': popupHidden,
            'source-yes-no': prompt.opcode === 13,
          }"
          role="dialog"
          :aria-label="popupHeading"
        >
          <section
            data-source-panel
            class="source-window source-question"
            :class="{
              'source-card-question': !chainEffectOptions && (candidates.length || effectCardPopup),
            }"
            :style="
              chainEffectOptions || prompt.opcode === 14 || prompt.kind === 'bits'
                ? {
                    height: `calc(${Math.min(800, (prompt.kind === 'bits' ? 175 : chainEffectOptions ? 140 : 75) + (chainEffectOptions ? (chainSelectedGroup?.effects.length ?? 0) : prompt.choices.length) * 90)}px * var(--u))`,
                  }
                : popupCardCount
                  ? {
                      width: `min(${(popupCardCount <= 4 ? 650 : popupCardCount < 8 ? popupCardCount * 150 : 950) * unit}px, 94%)`,
                    }
                  : undefined
            "
          >
            <header>
              <span ref="promptHeading" class="source-prompt-heading">{{ popupHeading }}</span
              ><button
                ref="fieldReturn"
                class="source-field-view"
                :class="{ opened: popupHidden }"
                :disabled="busy"
                :style="{
                  ...nodeStyle(
                    `${chainEffectOptions || prompt.opcode === 14 || prompt.kind === 'bits' ? 'PopupDuelSelection' : prompt.opcode === 19 ? 'PopupDuelPosition' : prompt.opcode === 13 ? 'PopupDuelYesOrNo' : 'PopupDuelSelectCard'}/Window/Base/front/FieldViewButton`,
                  ),
                  backgroundImage: asset(`Texture/GUI_Used/GUI_Dialog_${popupHidden ? 'Open' : 'Close'}.png`),
                }"
                :aria-label="popupHidden ? '返回选择' : '查看场地'"
                @click="popupHidden = !popupHidden"
              ></button>
            </header>
            <p
              v-if="prompt.opcode === 13"
              class="source-question-description"
              :style="nodeStyle('PopupDuelYesOrNo/Window/Base/front/Description')"
            >
              {{ questionDescription }}
            </p>
            <p
              v-else-if="
                !popupCardCount && ![14, 16, 19].includes(prompt.opcode) && prompt.hint && !prompt.hint.includes('%ls')
              "
            >
              {{ prompt.hint }}
            </p>
            <p v-if="prompt.retry" role="alert">核心要求重新选择，请检查条件。</p>
            <fieldset :disabled="busy" :inert="popupHidden || undefined">
              <div v-if="prompt.opcode === 19" class="source-position-options">
                <button
                  v-for="choice in prompt.choices"
                  :key="choice.value"
                  :aria-label="choice.label"
                  @click="sendAnswer({ value: choice.value })"
                >
                  <div class="source-position-image" :class="{ defense: !!(choice.value & 12) }">
                    <SourceCardPicture
                      :code="prompt.code ?? 0"
                      :name="choice.label"
                      :facedown="!!(choice.value & 10)"
                    />
                  </div>
                  <span>{{ choice.label }}</span>
                </button>
              </div>
              <div v-else-if="effectCardPopup && !chainEffectOptions" class="source-card-strip">
                <SourceSelectCardItem
                  v-for="(group, i) in chainGroups"
                  :key="prompt.id + ':' + group.key"
                  :card="group.card"
                  :targeted="currentTargets.isCurrentTarget(group.card)"
                  :chain-number="currentTargets.chainNumber(group.card)"
                  :pendulum-scale="selectionPendulumScale(group.card, cardCatalog.get(group.card.code), state?.cards)"
                  :monster-stats="selectionMonsterStats(group.card, cardCatalog.get(group.card.code), state?.cards)"
                  :selected="chainSelected === group.key"
                  :group-start="!sameGroup(group.card, chainGroups[i - 1]?.card)"
                  :group-end="!sameGroup(group.card, chainGroups[i + 1]?.card)"
                  @preview="emit('preview', group.card)"
                  @select-start="emit('select-start', $event)"
                  @choose="chooseChainCard(group.key)"
                />
              </div>
              <div v-else-if="chainEffectOptions" class="source-choice-list">
                <SourceEffectChoice
                  v-for="choice in chainSelectedGroup?.effects"
                  :key="choice.value"
                  @choose="sendAnswer({ value: choice.value })"
                >
                  {{ choice.effect || choice.label }}
                </SourceEffectChoice>
                <div v-if="pileSelection?.kind === 'activate' || prompt.opcode === 16" class="source-confirm-row source-pile-back">
                  <button type="button" @click="backToPileCards">返回卡片列表</button>
                </div>
              </div>
              <div v-else-if="prompt.opcode === 14" class="source-choice-list">
                <SourceEffectChoice
                  v-for="choice in prompt.choices"
                  :key="choice.value"
                  @choose="sendAnswer({ value: choice.value })"
                  >{{ choice.effect || choice.label }}</SourceEffectChoice
                >
              </div>
              <div
                v-else-if="prompt.kind === 'choice'"
                class="source-choice-list"
                :class="{ 'source-card-strip': prompt.opcode === 16 }"
              >
                <button
                  v-for="(choice, i) in prompt.choices"
                  :key="i"
                  @click="sendAnswer({ value: choice.value })"
                  @mouseenter="choice.card && emit('preview', choice.card)"
                >
                  <SourceCardPicture
                    v-if="choice.card && prompt.opcode === 16"
                    :code="choice.card.code"
                    :name="choice.card.name"
                  />
                  {{ choice.card ? choice.card.name + ' · ' : '' }}{{ choice.label
                  }}<small v-if="choice.effect">{{ choice.effect }}</small>
                </button>
              </div>
              <div v-else-if="prompt.kind === 'bits'" class="source-choice-list">
                <SourceEffectChoice
                  v-for="(choice, i) in prompt.choices"
                  :key="i"
                  :aria-pressed="prompt.count === 1 ? undefined : selected.includes(i)"
                  :disabled="prompt.count !== 1 && !selected.includes(i) && selected.length >= (prompt.count ?? 0)"
                  @choose="prompt.count === 1 ? sendAnswer({ indices: [i] }) : emit('toggle', i)"
                >
                  <span v-if="selected.includes(i)" aria-hidden="true">✓&nbsp;</span>
                  {{ choice.label }}
                </SourceEffectChoice>
              </div>
              <SourceAnnounceCard v-else-if="prompt.kind === 'announce'" :key="prompt.id"
                :prompt="prompt" :busy="busy" @answer="sendAnswer($event)" @preview="emit('preview', $event)"
                @select-start="emit('select-start', $event)" />
              <template v-else>
                <div class="source-card-strip">
                  <div
                    v-for="({ card, index: i, locked }, slot) in selectionEntries"
                    :key="prompt.id + ':' + slot + ':' + addressKey(card)"
                    class="source-candidate"
                  >
                    <SourceSelectCardItem
                      :card="card"
                      :targeted="currentTargets.isCurrentTarget(card)"
                      :chain-number="currentTargets.chainNumber(card)"
                      :pendulum-scale="selectionPendulumScale(card, cardCatalog.get(card.code), state?.cards)"
                      :monster-stats="selectionMonsterStats(card, cardCatalog.get(card.code), state?.cards)"
                      :selected="selected.includes(i)"
                      :order="prompt.kind === 'sort' && selected.includes(i) ? selected.indexOf(i) + 1 : undefined"
                      :locked="locked"
                      :group-start="!sameGroup(card, selectionEntries[slot - 1]?.card)"
                      :group-end="!sameGroup(card, selectionEntries[slot + 1]?.card)"
                      :unavailable="selectionLimited(i)"
                      @preview="emit('preview', card)"
                      @select-start="card.location !== 1 || prompt.opcode === 25 ? emit('select-start', $event) : undefined"
                      @choose="i >= 0 && chooseCandidate(card, i)"
                    />
                    <label v-if="prompt.kind === 'counters'"
                      >数量（最多 {{ card.available }}）<input
                        type="number"
                        min="0"
                        :max="card.available"
                        :value="counters[i]"
                        @input="emit('counter', i, clampCounterValue(($event.target as HTMLInputElement).value, card.available))"
                    /></label>
                  </div>
                </div>
              </template>
              <p
                v-if="validation && !['choice', 'toggle', 'announce'].includes(prompt.kind) && !(prompt.kind === 'bits' && prompt.count === 1)"
                class="source-selection-validation"
                aria-live="polite"
              >
                {{ validation }}
              </p>
              <div v-if="prompt.kind !== 'announce'" class="source-confirm-row">
                <button
                  v-if="effectCardPopup && !chainEffectOptions"
                  :disabled="!chainSelectedGroup"
                  @click="confirmChainCard"
                >
                  确认选择
                </button>
                <button
                  v-if="prompt.kind !== 'choice' && !(prompt.kind === 'bits' && prompt.count === 1)"
                  :disabled="prompt.kind === 'toggle' ? !selected.length && !prompt.finishable : !!validation"
                  @click="confirmSelection"
                >
                  确认选择
                </button>
                <button
                  v-if="
                    [12, 16].includes(prompt.opcode) ||
                    (pileSelection && !chainEffectOptions) ||
                    prompt.cancelable ||
                    prompt.kind === 'toggle' ||
                    prompt.kind === 'sort' ||
                    popupCardCount
                  "
                  :disabled="pileSelection ? false : !cancelAnswer"
                  @click="pileSelection ? closePileSelection() : cancelAnswer && cancelSelection(cancelAnswer)"
                >
                  取消
                </button>
              </div>
            </fieldset>
          </section>
        </div>
      </Transition>
      <div v-if="fieldSelection && !busy" class="source-field-response" aria-label="场地选择操作">
        <button
          v-if="(cancelAnswer || prompt.opcode === 22) && !(prompt.opcode === 26 && fieldConfirmable)"
          class="field-cancel"
          aria-label="取消当前选择"
          :style="cancelCommandStyle"
          @click="cancelFieldSelection"
        >
          <img :src="resourceImageURL(imagePath(layout?.commands.cancel?.[0]))" alt="" /><span>取消</span>
        </button>
        <button v-if="fieldConfirmable" class="field-confirm" aria-label="确认当前选择" @click="confirmSelection">
          <img :src="resourceImageURL(imagePath(layout?.commands.decide?.[0]))" alt="" /><span>确认</span>
        </button>
      </div>
      <div v-if="prompt.kind === 'places' && (prompt.count ?? 1) > 1" class="source-place-confirm source-window">
        <span>在场地选择区域（{{ selected.length }}/{{ prompt.count ?? 1 }}）</span
        ><button v-if="(prompt.count ?? 1) > 1" :disabled="!!validation || busy" @click="sendAnswer()">
          确认区域
        </button>
      </div>
    </template>
    <SourceCardInfoDetail v-if="fullInfo && canPreview && canInspect(fullInfo)" :card="fullInfo" :origin="cardCatalog.get(fullInfo.code)" :unit="unit"
      @close="fullInfo = null" />
    <div v-if="error || assetError" class="source-error" role="alert">
      <div class="source-error-text">{{ error || assetError }}</div>
      <div class="source-error-actions">
        <button type="button" @click="emit('refresh')">重试同步</button>
        <button type="button" class="source-error-close" aria-label="关闭错误提示" @click="assetError = ''; emit('dismiss-error')">×</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { resourceImageURL, resourceCSSURL } from '../core/resources/ResourceMedia';
import { resourceFetch } from '../core/resources/ResourceLoader';

import { assetStyles, assetURL } from "../core/resources/ResourceConfig";

import type { StatusHudLabel } from '../core/renderer/SourceMonsterStatus';
import { sourcePhaseBelow } from '../core/duel/SourceDuelPhase';
import SourceAvatar from './SourceAvatar.vue';
import SourceCardInfoDetail from './SourceCardInfoDetail.vue';
import SourceLifePoints from './SourceLifePoints.vue';
import SourceUISprite from './SourceUISprite.vue';
import { sourceCardFrameColors } from '../core/duel/SourceCardFrameColors';
import { sourceDetailOwnerColor } from '../core/duel/SourceDetailOwner';
import { sourceActivatedCards, sourceDetailActivated } from '../core/duel/SourceActivatedCards';
import sourceLayout from '../../assets/duel-ui/layout.json';
import setNames from '../../assets/data/announce-setnames.json';
import { sourceSetName } from '../core/duel/SourceAnnounceCard';
import { prereleaseSetNames } from '../core/cards/PrereleaseCards';
import { diySetNames, subscribeDiyPool } from '../core/diy/DiyCardStore';
import { inject, type ShallowRef, provide, ref, shallowRef, computed, getCurrentInstance, onMounted, onBeforeUnmount, watch, watchEffect, triggerRef, nextTick, toRaw, type CSSProperties } from 'vue';
import { nativeOverlayCards } from '../core/duel/NativeOverlayCards';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import type { Card } from '../core/deck/DeckEditorModel';
import {
  addressKey,
  nativePhase,
  zoneName,
  visibleCard,
  type NativeState,
  type NativePrompt,
  type NativeCard,
  type NativeAnswer,
} from '../core/duel/NativeDuelClient';
import {
  cardChoices,
  phaseChoices,
  commandSkin,
  chainCardChoices,
  chainTimings,
  chainTimingLabels,
  type ChainTiming,
  pileActionGroups,
  pileButtonHeight,
  type PileCommand,
  sourceLocationCount,
  selectionPendulumScale,
  selectionMonsterStats,
} from '../core/duel/SourceDuelPresentation';
import SourceCardPicture from './SourceCardPicture.vue';
import { buildLiveCardIndex, canInspectLiveCard, projectDisplayCard } from '../core/duel/SourceCardReference';
import { nativeDeckKnowledge, nativeRevealedCards } from '../core/duel/NativeDeckKnowledge';
import { nativeCardHints } from '../core/duel/SourceCardHints';
import { NativeCardRelations } from '../core/duel/NativeCardRelations';
import { nativeAttachedEffects, attachedEffectCards } from '../core/duel/SourceAttachedEffects';
import SourceSelectCardItem from './SourceSelectCardItem.vue';
import SourceAnnounceCard from './SourceAnnounceCard.vue';
import SourceCardList from './SourceCardList.vue';
import SourceEffectChoice from './SourceEffectChoice.vue';
import { sourcePopupMotion } from './sourcePopupMotion';
import { sourceDuelButtonMotion } from './sourceDuelButtonMotion';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import { sourceCancelAnswer, sourceFinishAnswer, sourceDescription } from '../core/duel/SourcePromptText';
import { nativeRaceDetail, nativeRaceIcon, nativeAttributeDetail, nativeLevelDetail, nativeTunerDetail, nativeScaleDetail, nativeSpellTrapDetail, nativeTypeLine, nativePendulumDescription } from '../core/duel/NativeDuelClient';
import { sourceBattleDetail, sourceBattleLayout } from '../core/duel/SourceBattleValues';
import { pendulumCommandImage, pendulumCommandLabel } from '../core/duel/SourcePendulumCommands';
import { nativeDuelLog } from '../core/duel/SourceDuelLog';
import SourceDuelLogPanel from './SourceDuelLogPanel.vue';
import { sourceDuelLogInspect, type SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
import {
  sourceFieldSelection,
  sourceFieldSendable,
  sourceSelectionMax,
  sourceSingleSelection,
  sourceSelectionSum,
  sourceSumSelectable,
} from '../core/duel/SourceSelection';
import { fitSourceText, type SourceFontFit } from './sourceTextBestFit';
type Point = { x: number; y: number };
interface UINode {
  position: Point;
  size: Point;
  anchor: Point;
  anchorMax: Point;
  pivot: Point;
  sprite: string | null;
  color?: { r: number; g: number; b: number; a: number };
  fontSize?: number;
  fontFit?: SourceFontFit;
}
interface Layout {
  nodes: Record<string, UINode>;
  named: Record<string, string>;
  commands: Record<string, string[]>;
  selectionIcons: Record<'typeLevel' | 'typeRank' | 'typeLink', string>;
}
const props = defineProps<{
  active?: boolean;
  quality?: 'high' | 'balanced' | 'performance' | 'low' | 'potato';
  lifePreviewStop?: number;
  phaseReady?: boolean;
  hoveredZone?: string | null;
  pilePoint?: (controller: number, location: number) => Point | null;
  cardPoint?: (card: NativeCard) => { x: number; y: number; height: number } | null;
  avatarFrame?: string;
  state: NativeState | null;
  busy: boolean;
  error: string;
  notice?: string;
  connected: boolean;
  selected: number[];
  candidates: NativeCard[];
  knownCards: NativeCard[];
  cantCheckGrave?: boolean;
  viewer?: number;
  listZone: { controller: number; location: number; sequence?: number } | null;
  listPoint?: Point | null;
  validation: string;
  counters: number[];
  fieldCandidate?: number | null;
  preview: NativeCard | null;
  showSetup: boolean;
  promptTitle: string;
  eventName: (op: number) => string;
  muted: boolean;
  timing?: ChainTiming;
  fieldInfo?: Array<{ summon: number; specialSummon: number; attack: number }>;
  playbackPaused?: boolean;
  accelerationSpeed?: number;
  accelerating?: boolean;
  playbackControls?: boolean;
  hosted?: boolean;
}>();
const viewerSeat = computed(() => props.viewer === 1 ? 1 : 0);
// SourceCardInfoDetail hosts the expand dialog one level below this UI.
provide('mdpro3-viewer', viewerSeat);
const playerAt = (side: number) => side ^ viewerSeat.value;
const sourceLog = computed(() => nativeDuelLog(showLog.value ? props.state : null, props.viewer ?? 0, undefined, cardCatalog.value));
const emit = defineEmits<{
  answer: [value: NativeAnswer];
  toggle: [index: number];
  'field-select': [index: number];
  submit: [];
  preview: [card: NativeCard | null];
  'select-start': [card: NativeCard];
  focus: [card: NativeCard];
  counter: [index: number, value: number];
  refresh: [];
  'dismiss-error': [];
  settings: [];
  debug: [];
  'close-list': [];
  audio: [];
  deck: [];
  timing: [value: ChainTiming];
  infoHeld: [value: boolean];
  pause: [];
  resume: [];
  toggleAcceleration: [];
  minimize: [];
  close: [];
}>();
const statusHud = inject<ShallowRef<readonly StatusHudLabel[]>>('duel-status-hud', shallowRef([]));
const root = ref<HTMLElement | null>(null),
  layout = shallowRef<Layout | null>(sourceLayout as Layout),
  assetError = ref(''),
  unit = ref(1);
const compactLog = ref(false);
const speedPath = 'OcgCoreUI/Root/Buttons/Buttons ControlSpeed';
const infoHeld = ref(false);
function holdInfo(event: PointerEvent) { if (event.button !== 0) return; infoHeld.value = true; (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); }
function releaseInfo() { infoHeld.value = false; }
watch(infoHeld, value => emit('infoHeld', value));
const uiInstance = getCurrentInstance();
const isUiActive = computed(() => {
  void props.active;
  const raw = uiInstance?.vnode.props;
  if (!raw || !('active' in raw)) return true;
  return props.active !== false;
});
watch(isUiActive, active => { if (!active) releaseInfo(); });
let unmounted = false;
let fontsReadyHooked = false;
function clampCounterValue(raw: string, maxAvailable?: number): number {
  const parsed = Number(raw);
  const limit = Math.max(0, Math.trunc(maxAvailable ?? 0));
  return Math.max(0, Math.min(limit, Math.trunc(Number.isFinite(parsed) ? parsed : 0)));
}
const menu = ref(false),
  showAttached = ref(false),
  showLog = ref(false),
  showCards = ref(false),
  showPhases = ref(false),
  showGraveKits = ref(false),
  popupHidden = ref(false);
const prompt = computed(() => {
  const p: NativePrompt | null | undefined = props.state?.prompt;
  if (!p) return null;
  const card = p.card && displayCard(p.card);
  const hidden = card && !card.code;
  return {
    ...p,
    card,
    cards: p.cards?.map(displayCard),
    selected: p.selected?.map(displayCard),
    mandatory: p.mandatory?.map(displayCard),
    hint: hidden ? '未公开卡片' : p.hint,
    choices: (p.choices ?? []).map((choice, index) => {
      if (choice.card) {
        const card = displayCard(choice.card);
        return card.code ? { ...choice, card } : { ...choice, card, label: '未公开卡片', effect: '' };
      }
      if (hidden && choice.effect)
        return { ...choice, label: `选项 ${index + 1}`, effect: '' };
      return choice;
    }),
  };
});
const mainAction = computed(() => !!prompt.value && [10, 11].includes(prompt.value.opcode));
const locationCount = computed(() => sourceLocationCount(props.hoveredZone, props.state?.cards ?? [],
  props.pilePoint ?? (() => null), unit.value));
const pileSelection = ref<{ kind: PileCommand; zone: { controller: number; location: number } } | null>(null);
const pileCommands = computed(() =>
  props.state?.fault || props.state?.winner || (props.cantCheckGrave && props.listZone?.location === 16)
    ? []
    : (['activate', 'spSummon'] as const).filter(kind => pileActionGroups(prompt.value, props.listZone, kind).length),
);
const effectCardPopup = computed(() =>
  !!pileSelection.value || (!!prompt.value && [12, 16].includes(prompt.value.opcode)),
);
function openPileSelection(kind: PileCommand) {
  if (props.busy || !props.listZone || !pileCommands.value.includes(kind)) return;
  void fieldSoundPlayer.playSound('SE_DUEL_DECIDE');
  pileSelection.value = { kind, zone: { ...props.listZone } };
  chainSelected.value = null;
  chainEffectOptions.value = false;
  popupHidden.value = false;
}
function closePileSelection() {
  void fieldSoundPlayer.playSound('SE_DUEL_CANCEL');
  pileSelection.value = null;
  chainSelected.value = null;
  chainEffectOptions.value = false;
  popupHidden.value = false;
}
function canInspect(card: NativeCard) {
  if (typeof canInspectLiveCard === 'function') return canInspectLiveCard(card, displayContext.value);
  // Without a frame resolver, grant only visibility proven by the reference itself.
  return Number.isSafeInteger(card.code) && card.code > 0 && visibleCard(card, viewerSeat.value);
}
const liveIndex = computed(() => buildLiveCardIndex(props.state?.cards ?? []));
const revealedKnowledge = computed(() => props.state?.fieldEvents?.length
  ? nativeRevealedCards(props.state, viewerSeat.value) : undefined);
const displayContext = computed(() => ({
  viewer: viewerSeat.value,
  liveIndex: liveIndex.value,
  prompt: props.state?.prompt,
  get revealedKnowledge() { return revealedKnowledge.value; },
  get deckKnowledge() { return deckKnowledge.value; },
  catalog: cardCatalog.value,
}));
function displayCard(card: NativeCard): NativeCard {
  if (typeof projectDisplayCard === 'function') return projectDisplayCard(card, displayContext.value);
  if (canInspect(card)) return card;
  const { controller, location, sequence, position } = card;
  return { controller, location, sequence, position, code: 0, name: '未公开卡片' };
}
const canPreview = computed(() => {
  const card = props.preview;
  if (!card || !canInspect(card)) return false;
  // A field preview may outlive the snapshot that opened it. Log entries are historical.
  if (toRaw(card) === logPreview.value || ![2, 4, 8, 32, 64].includes(card.location)) return true;
  const current = typeof buildLiveCardIndex === 'function'
    ? liveIndex.value.get(addressKey(card))
    : props.state?.cards.find((c: NativeCard) => addressKey(c) === addressKey(card));
  return current ? current.code === card.code && canInspect(current) : !props.state?.session;
});
const drawerCards = computed(() => props.knownCards
  .filter((c: NativeCard) => canInspect(c) && (!props.cantCheckGrave || c.location !== 16))
  .map(displayCard));
const deckKnowledge = computed(() => nativeDeckKnowledge(props.state, props.viewer ?? 0));
const cardCatalog = shallowRef<ReadonlyMap<number, Card>>(new Map());
const fullInfo = shallowRef<NativeCard | null>(null);
const logPreview = shallowRef<NativeCard | null>(null), logPreviewHints = ref('');
function inspectLog(request: SourceDuelLogInspectRequest) {
  const card = sourceDuelLogInspect(request, props.state, props.viewer ?? 0, cardCatalog.value);
  if (!card) return;
  logPreview.value = card;
  logPreviewHints.value = request.mode === 'chain' ? cardHints.value.get(addressKey(card)) ?? '' : '';
  emit('preview', card);
}
watch(() => props.preview, card => {
  if (toRaw(card) !== toRaw(logPreview.value)) logPreview.value = null;
});
watch([() => props.state?.session, () => props.viewer], () => {
  if (props.preview) emit('preview', null);
  logPreview.value = null;
  restoreLogAfterList = restoreLogAfterAttached = false;
  showLog.value = false;
});
function openCardInfo() {
  if (!props.preview || !canPreview.value || props.showSetup) return;
  restoreLogAfterList = restoreLogAfterAttached = false;
  showCards.value = showAttached.value = false;
  emit('close-list');
  fullInfo.value = { ...displayCard(props.preview) };
}
watch([() => props.state?.session, () => props.viewer, () => props.showSetup, canPreview, () => props.preview?.code], () => {
  fullInfo.value = null;
});
const previewOrigin = computed(() => props.preview?.code ? cardCatalog.value.get(props.preview.code) : undefined);
const previewName = computed(() => props.preview?.name || previewOrigin.value?.name || (props.preview?.code ? `卡片 ${props.preview.code}` : ''));
const previewDescription = computed(() => props.preview?.description || previewOrigin.value?.desc || '');
const detailNamePath = 'OcgCoreUI/Root/CardDescription/Window/NameBase/';
const nameText = ref<HTMLElement | null>(null);
function fitName() {
  const fit = layout.value?.nodes[detailNamePath + 'Name']?.fontFit;
  if (nameText.value?.isConnected && fit) fitSourceText(nameText.value, fit, unit.value, true);
}
watch([nameText, previewName, unit, layout], () => {
  fitName();
  scheduleFontsReadyRefit();
}, { flush: 'post' });
const detailOwnerPath = 'OcgCoreUI/Root/CardDescription/Window/Player';
const previewOwnerColor = computed(() => sourceDetailOwnerColor(props.preview, props.viewer ?? 0));
const detailActivatedPath = 'OcgCoreUI/Root/CardDescription/Window/ActivatedBase';
const activatedCards = computed(() => sourceActivatedCards(props.state));
const previewActivated = computed(() => sourceDetailActivated(props.preview, activatedCards.value, props.viewer ?? 0));
const previewFrameColors = computed(() => sourceCardFrameColors(props.preview ?? { code: 0 }, cardCatalog.value.get(props.preview?.code ?? 0)));
const previewSeries = computed(() => {
  const origin = props.preview?.code ? cardCatalog.value.get(props.preview.code) : undefined;
  const extraSets = diySetNames();
  const mergedSets =
    prereleaseSetNames.length || extraSets.length
      ? [...setNames, ...prereleaseSetNames, ...extraSets]
      : setNames;
  const names = origin ? sourceSetName(origin, mergedSets) : '';
  return names ? sourceDescription(1329) + names + '\n' : '';
});
const previewPendulumDescription = computed(() => props.preview
  ? nativePendulumDescription(props.preview, cardCatalog.value.get(props.preview.code)) : null);
const detailMonsterPath = 'OcgCoreUI/Root/CardDescription/Window/Property/Monster/';
const detailSpellPath = 'OcgCoreUI/Root/CardDescription/Window/Property/Spell/';
const detailTypePath = 'OcgCoreUI/Root/CardDescription/Window/TypeBase/';
const typeLineText = ref<HTMLElement | null>(null);
const previewTypeLine = computed(() => props.preview
  ? nativeTypeLine(props.preview, cardCatalog.value.get(props.preview.code)) : '');
function fitTypeLine() {
  const fit = layout.value?.nodes[detailTypePath + 'Tpye']?.fontFit;
  if (typeLineText.value?.isConnected && fit) fitSourceText(typeLineText.value, fit, unit.value);
}
watch([typeLineText, previewTypeLine, unit, layout], () => {
  fitTypeLine(); if (scheduleFontsReadyRefit()) return;
  void document.fonts.ready.then(fitTypeLine);
}, { flush: 'post' });
const spellText = ref<HTMLElement | null>(null);
const previewSpell = computed(() => props.preview
  ? nativeSpellTrapDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
function fitSpell() {
  const fit = layout.value?.nodes[detailSpellPath + 'TypeText']?.fontFit;
  if (spellText.value?.isConnected && fit) fitSourceText(spellText.value, fit, unit.value);
}
watch([spellText, previewSpell, unit, layout], () => {
  fitSpell(); if (scheduleFontsReadyRefit()) return;
  void document.fonts.ready.then(fitSpell);
}, { flush: 'post' });
const levelText = ref<HTMLElement | null>(null);
const previewLevel = computed(() => props.preview
  ? nativeLevelDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
function fitLevel() {
  const fit = layout.value?.nodes[detailMonsterPath + 'LevelText']?.fontFit;
  if (levelText.value?.isConnected && fit) fitSourceText(levelText.value, fit, unit.value);
}
watch([levelText, previewLevel, unit, layout], () => {
  fitLevel(); if (scheduleFontsReadyRefit()) return;
  void document.fonts.ready.then(fitLevel);
}, { flush: 'post' });
const scaleText = ref<HTMLElement | null>(null);
const previewScale = computed(() => props.preview
  ? nativeScaleDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
function fitScale() {
  const fit = layout.value?.nodes[detailMonsterPath + 'ScaleText']?.fontFit;
  if (scaleText.value?.isConnected && fit) fitSourceText(scaleText.value, fit, unit.value);
}
watch([scaleText, previewScale, unit, layout], () => {
  fitScale(); if (scheduleFontsReadyRefit()) return;
  void document.fonts.ready.then(fitScale);
}, { flush: 'post' });
const previewBattle = computed(() => props.preview ? sourceBattleDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
const previewBattleRows = computed(() => props.preview ? sourceBattleLayout(props.preview, cardCatalog.value.get(props.preview.code)) : []);
const battleTexts = ref<HTMLElement[]>([]);
function fitBattle() {
  for (const el of battleTexts.value) {
    const fit = layout.value?.nodes[detailMonsterPath + el.dataset.node]?.fontFit;
    if (el.isConnected && fit) fitSourceText(el, fit, unit.value);
  }
}
watch([battleTexts, previewBattle, previewBattleRows, unit, layout], () => {
  fitBattle(); if (scheduleFontsReadyRefit()) return;
  void document.fonts.ready.then(fitBattle);
}, { flush: 'post' });
function detailTextStyle(node: string, color: string, y?: number, parent = detailMonsterPath): CSSProperties {
  const style = nodeStyle(parent + node);
  delete style.fontSize; // Best-fit owns the inline size across unrelated renders.
  return { ...style, ...(y === undefined ? {} : { top: -y * unit.value + 'px' }), color };
}
const previewRace = computed(() => props.preview
  ? nativeRaceDetail(props.preview, cardCatalog.value.get(props.preview.code)) : { text: '', changed: false });
const previewRaceIcon = computed(() => props.preview
  ? nativeRaceIcon(props.preview, cardCatalog.value.get(props.preview.code)) : null);
const previewTuner = computed(() => props.preview
  ? nativeTunerDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
const previewAttribute = computed(() => props.preview
  ? nativeAttributeDetail(props.preview, cardCatalog.value.get(props.preview.code)) : null);
const attached = computed(() => nativeAttachedEffects(props.state, props.viewer ?? 0));
const attachedCards = computed(() => attachedEffectCards(attached.value.players, cardCatalog.value));
const attachedZone = { controller: 0, location: 0 };
const attachedButtonPath = 'OcgCoreUI/Root/Buttons/ButtonAttachedEffect';
const attachedSkin = (index: number) => asset(layout.value?.commands[showAttached.value ? 'offLog' : 'attachedEffects']?.[index] ?? '');
let restoreLogAfterAttached = false;
function closeAttached() {
  showAttached.value = false;
  if (restoreLogAfterAttached) showLog.value = true;
  restoreLogAfterAttached = false;
}
function toggleAttached() {
  if (showAttached.value) { closeAttached(); return; }
  restoreLogAfterAttached = showLog.value || restoreLogAfterList;
  restoreLogAfterList = false;
  emit('close-list');
  showLog.value = false;
  showCards.value = false;
  showAttached.value = true;
}
watch(() => props.state?.session, () => {
  showAttached.value = false;
  restoreLogAfterAttached = false;
  if (props.preview?.location === 0) emit('preview', null);
});
watch(attachedCards, cards => {
  if (props.preview?.location === 0 && !cards.some(c => c.code === props.preview?.code)) emit('preview', null);
});
const cardHints = computed(() => nativeCardHints(props.state, cardCatalog.value, props.viewer ?? 0));
const targetRecords = new NativeCardRelations();
const currentTargets = shallowRef(targetRecords);
watchEffect(() => {
  targetRecords.sync(props.state, props.viewer ?? 0);
  triggerRef(currentTargets);
});
const previewHints = computed(() => logPreview.value ? logPreviewHints.value : props.preview && props.state?.cards.some((c: NativeCard) =>
  addressKey(c) === addressKey(props.preview!) && c.code === props.preview!.code)
  ? cardHints.value.get(addressKey(props.preview)) ?? '' : '');
let offDiyCatalog: (() => void) | undefined;
onMounted(async () => {
  offDiyCatalog = subscribeDiyPool(() => {
    void nativeCardFaces.catalog().then(catalog => {
      if (!unmounted) cardCatalog.value = catalog;
    }).catch(() => undefined);
  });
  try {
    const catalog = await nativeCardFaces.catalog();
    if (!unmounted) cardCatalog.value = catalog;
  } catch (error) {
    if (!unmounted) assetError.value = '卡片目录加载失败：' + String(error);
  }
});
onBeforeUnmount(() => {
  offDiyCatalog?.();
  offDiyCatalog = undefined;
});
const pileCards = computed(() => props.listZone?.location === 128
  ? nativeOverlayCards(props.state, props.listZone, cardCatalog.value) : (props.state?.cards ?? [])
  .filter((c: NativeCard) => c.controller === props.listZone?.controller && c.location === props.listZone?.location)
  .sort((a: NativeCard, b: NativeCard) => a.sequence - b.sequence)
  .map(displayCard));
let restoreLogAfterList = false;
watch(() => props.listZone, zone => {
  if (zone) {
    if (showAttached.value) {
      restoreLogAfterList = restoreLogAfterAttached;
      restoreLogAfterAttached = false;
      showAttached.value = false;
    }
    if (showLog.value) restoreLogAfterList = true;
    showLog.value = false;
    showCards.value = false;
  } else if (restoreLogAfterList) {
    restoreLogAfterList = false;
    showLog.value = true;
  }
});
function hideLog() {
  if (showLog.value) void fieldSoundPlayer.playSound('SE_LOG_CLOSE');
  showLog.value = false;
}
const logSkin = (index: number) => showLog.value ? asset(layout.value?.commands.offLog[index] ?? '')
  : index === 0 ? asset('Texture/Icons_DuelButton/GUI_T_DuelButtonLog_Off_1.png')
  : assetStyles(`url('mdpro3-asset:duel-log/GUI_T_DuelButtonLog_Off_${index + 1}.png')`);
watch(showLog, showing => { if (showing) void fieldSoundPlayer.playSound('SE_LOG_OPEN'); });
function toggleLog() {
  showAttached.value = false;
  restoreLogAfterAttached = false;
  restoreLogAfterList = false;
  if (showLog.value) hideLog();
  else showLog.value = true;
  if (showLog.value) emit('close-list');
}
watch(
  () => props.cantCheckGrave,
  blocked => {
    if (blocked) showCards.value = false;
  },
);
// CardListItem.OnClick opens only CardDescription; pile actions belong to the zone.
const allActions = computed(() => {
  if (logPreview.value || props.preview?.location === 0 || (props.listZone && props.preview?.location === props.listZone.location && props.preview.controller === props.listZone.controller)) return [];
  const preview = props.preview;
  if (!preview || (preview.code && !canPreview.value)) return [];
  const p = prompt.value, index = props.fieldCandidate, card = index == null ? undefined : props.candidates[index];
  if (sourceFieldSelection(p)) {
    if (!p || index == null || !card || addressKey(card) !== addressKey(preview)
      || displayCard(card).code !== preview.code) return [];
    const available = p.kind === 'counters'
      ? props.counters.reduce((a: number, b: number) => a + b, 0) < (p.count ?? 0) && (props.counters[index] ?? 0) < (card.available ?? 0)
      : !selectionUnavailable(index);
    return available ? [{ value: -3, label: '选择', card }] : [];
  }
  return cardChoices(p, preview).filter(c => c.card?.code === preview.code).map(c => ({
      ...c,
      label: prompt.value ? pendulumCommandLabel(commandSkin(prompt.value, c.value, props.preview ?? undefined,
        cardCatalog.value.get(props.preview?.code ?? 0))) ?? c.label : c.label,
    }));
});
const actions = computed(() => {
  let activate = false;
  return allActions.value.filter(c => {
    if (prompt.value && commandSkin(prompt.value, c.value, props.preview ?? undefined, cardCatalog.value.get(props.preview?.code ?? 0)) === 'activate') {
      if (activate) return false;
      activate = true;
    }
    return true;
  });
});
const actionEffects = ref<NonNullable<NativeState['prompt']>['choices']>([]);
const cancelAnswer = computed(() => sourceCancelAnswer(prompt.value));
const fieldSelection = computed(() => sourceFieldSelection(prompt.value));
const fieldConfirmable = computed(() => {
  const p = prompt.value;
  return !!p && sourceFieldSendable(p, props.selected, props.counters);
});
const cancelCommandStyle = computed(() => ({
  '--command-over': asset(layout.value?.commands.cancel?.[1] ?? ''),
  '--command-press': asset(layout.value?.commands.cancel?.[2] ?? ''),
}));
function closeCardActions() {
  actionEffects.value = [];
  emit('preview', null);
}
function chooseAction(value: number) {
  const p = prompt.value;
  if (!p || props.busy || !allActions.value.some(c => c.value === value)) return;
  if (value === -3 && fieldSelection.value && props.fieldCandidate != null) {
    emit('field-select', props.fieldCandidate);
    return;
  }
  const effects = allActions.value.filter(c => commandSkin(p, c.value, props.preview ?? undefined, cardCatalog.value.get(props.preview?.code ?? 0)) === 'activate');
  if (effects.some(c => c.value === value) && effects.length > 1) actionEffects.value = effects;
  else sendAnswer({ value });
}
function chooseActionEffect(value: number) {
  const current = actionEffects.value.find(c => c.value === value)?.card;
  actionEffects.value = [];
  if (!current || !allActions.value.some(c => c.value === value && c.card?.code === current.code
    && addressKey(c.card) === addressKey(current))) return;
  sendAnswer({ value });
}
const promptModal = ref<HTMLElement | null>(null);
const fieldReturn = ref<HTMLButtonElement | null>(null);
let fieldViewFocus: HTMLElement | null = null;
const promptHeading = ref<HTMLElement | null>(null);
function fitAllVisibleTexts() {
  if (unmounted) return;
  fitName();
  fitTypeLine();
  fitSpell();
  fitLevel();
  fitScale();
  fitBattle();
  fitHeading();
}
function scheduleFontsReadyRefit(): boolean {
  if (!fontsReadyHooked && typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded') {
    fontsReadyHooked = true;
    void document.fonts.ready.then(() => {
      fontsReadyHooked = false;
      fitAllVisibleTexts();
    });
  }
  return true;
}
function fitHeading() {
  const fit = layout.value?.nodes['PopupDuelSelectCard/Window/Base/front/Top/Title']?.fontFit;
  if (promptHeading.value?.isConnected && fit) fitSourceText(promptHeading.value, fit, unit.value);
}
// A 3D hit on a confirmed set card can arrive as an anonymous address.
watch(() => [props.fieldCandidate, props.preview] as const, ([index, preview]) => {
  if (index == null || !preview || preview.code || logPreview.value) return;
  const candidate = props.candidates[index];
  if (!candidate || addressKey(candidate) !== addressKey(preview)) return;
  const projected = displayCard(candidate);
  if (projected.code) emit('preview', projected);
});
const selectionEntries = computed(() => {
  const candidates: NativeCard[] = props.candidates.map(displayCard);
  const mandatory: NativeCard[] = prompt.value?.mandatory ?? [];
  // PLAYER_NONE material references can collide across different hosts.
  const matches = (a: NativeCard, b: NativeCard) => a.controller <= 1 && addressKey(a) === addressKey(b);
  return [
    ...mandatory.filter(c => !candidates.some(a => matches(a, c)))
      .map(card => ({ card, index: -1, locked: true })),
    ...candidates.map((card, index) => ({ card, index, locked: mandatory.some(c => matches(card, c)) })),
  ];
});
const sameGroup = (a: NativeCard, b?: NativeCard) => !!b && a.controller === b.controller && a.location === b.location;
const popupHeading = computed(() => {
  const p = prompt.value;
  if (p?.kind === 'bits')
    return `${p.player === (props.viewer ?? 0) ? '我方' : '对方'}${props.promptTitle}${p.count === 1 ? '' : `（${props.selected.length}/${p.count}）`}`;
  if (chainEffectOptions.value) return '效果选择';
  if (pileSelection.value) return pileSelection.value.kind === 'activate' ? '选择效果发动。' : '选择怪兽特殊召唤。';
  const hint = p?.hint && !p.hint.includes('%ls') ? p.hint : props.promptTitle;
  if (p?.opcode === 23) return `${hint} - ${sourceSelectionSum(p, props.selected)[0]}/${p.target ?? 0}`;
  return p?.opcode === 15
    ? `${hint} - ${props.selected.length}/${p.max ?? 1}`
    : p && [12, 16, 20, 23, 26].includes(p.opcode)
      ? hint
      : props.promptTitle;
});
const questionDescription = computed(() => {
  const p = prompt.value;
  return p?.hint ? p.hint.replaceAll('%ls', p.card?.name ?? '') : (p?.card?.name ?? '');
});
const chainSelected = ref<string | null>(null),
  chainEffectOptions = ref(false),
  chainGroups = computed(() => {
    const p = prompt.value;
    if (pileSelection.value) return pileActionGroups(p, pileSelection.value.zone, pileSelection.value.kind);
    return p?.opcode === 12 && p.card
      ? chainCardChoices({ ...p, opcode: 16, choices: [{ value: 1, label: '发动效果', card: p.card }] })
      : chainCardChoices(p);
  }),
  chainSelectedGroup = computed(() => chainGroups.value.find(g => g.key === chainSelected.value)),
  popupCardCount = computed(() =>
    effectCardPopup.value && !chainEffectOptions.value
      ? chainGroups.value.length
      : selectionEntries.value.length,
  );
let chainClickTime = -Infinity;
function chooseChainCard(key: string) {
  const group = chainGroups.value.find(g => g.key === key);
  if (!group || props.busy) return;
  emit('focus', group.card);
  const now = performance.now();
  if (chainSelected.value === key && now - chainClickTime < 200) confirmChainCard();
  else chainSelected.value = chainSelected.value === key ? null : key;
  chainClickTime = now;
}
function confirmChainCard() {
  const group = chainSelectedGroup.value;
  if (!group || props.busy) return;
  void fieldSoundPlayer.playSound('SE_DUEL_DECIDE');
  if (group.effects.length === 1 || pileSelection.value?.kind === 'spSummon')
    sendAnswer({ value: group.effects[0].value });
  else chainEffectOptions.value = true;
}
function backToPileCards() {
  if (!chainEffectOptions.value || (pileSelection.value?.kind !== 'activate' && prompt.value?.opcode !== 16)) return false;
  chainEffectOptions.value = false;
  chainClickTime = -Infinity;
  void fieldSoundPlayer.playSound('SE_DUEL_CANCEL');
  void nextTick(() => {
    if (!popupHidden.value && !chainEffectOptions.value)
      promptModal.value?.querySelector<HTMLElement>('.source-confirm-row button:not(:disabled)')?.focus();
  });
  return true;
}
function confirmSelection() {
  void fieldSoundPlayer.playSound('SE_DUEL_DECIDE');
  if (prompt.value?.kind === 'toggle' && !props.selected.length) {
    const answer = sourceFinishAnswer(prompt.value);
    if (answer) sendAnswer(answer);
  } else sendAnswer();
}
function cancelSelection(answer: NativeAnswer) {
  void fieldSoundPlayer.playSound('SE_DUEL_CANCEL');
  sendAnswer(answer);
}
function cancelFieldSelection() {
  if (prompt.value?.opcode === 22) {
    props.candidates.forEach((_: NativeCard, i: number) => emit('counter', i, 0));
    void fieldSoundPlayer.playSound('SE_DUEL_CANCEL');
  } else if (cancelAnswer.value) cancelSelection(cancelAnswer.value);
}
const phases = [
  { key: 'DP', name: '抽卡阶段', icon: 'GUI_PhaseDP' },
  { key: 'SP', name: '准备阶段', icon: 'GUI_PhaseSP' },
  { key: 'M1', name: '主要阶段 1', icon: 'GUI_PhaseMP1' },
  { key: 'BP', name: '战斗阶段', icon: 'GUI_PhaseBP' },
  { key: 'M2', name: '主要阶段 2', icon: 'GUI_PhaseMP2' },
  { key: 'EP', name: '结束阶段', icon: 'GUI_PhaseEP' },
];
const domPhase = computed(() => props.quality === 'low' || props.quality === 'potato');
const phaseActive = computed(() => !props.busy && !props.state?.fault && !pileSelection.value && phaseChoices(prompt.value).length > 0);
const phaseHint = computed(() => phaseActive.value && !prompt.value?.choices.some(c => c.card));
const phaseBelow = computed(() => props.state ? sourcePhaseBelow(props.state) : '');
const phaseName = computed(() => nativePhase(props.state?.phase ?? 4));
const phaseText = computed(
  () => ({ DP: 'Draw', SP: 'Standby', M1: 'Main1', BP: 'Battle', M2: 'Main2', EP: 'End' })[phaseName.value],
);
function phaseChoice(key: string) {
  return phaseChoices(prompt.value).find(c =>
    key === 'EP'
      ? c.label === '结束回合'
      : key === 'BP'
        ? c.label === '进入战斗阶段'
        : key === 'M2'
          ? c.label === '进入主要阶段 2'
          : false,
  );
}
function changePhase(key: string) {
  const choice = phaseChoice(key);
  if (choice && !props.busy) {
    showPhases.value = false;
    sendAnswer({ value: choice.value });
  }
}
const modal = computed(
  () =>
    props.showSetup ||
    !!actionEffects.value.length ||
    !props.connected ||
    showPhases.value ||
    showGraveKits.value ||
    !!props.state?.winner ||
    (!!pileSelection.value && !popupHidden.value) ||
    (!!prompt.value &&
      !mainAction.value &&
      prompt.value.kind !== 'places' &&
      !fieldSelection.value &&
      !popupHidden.value),
);
const hint = computed(() =>
  props.busy
    ? ''
    : prompt.value?.kind === 'places'
      ? prompt.value.hint || '请选择放置位置'
      : fieldSelection.value
        ? prompt.value?.opcode === 23
          ? `${prompt.value.hint || props.promptTitle}: ${sourceSelectionSum(prompt.value, props.selected)[0]}/${prompt.value.target ?? 0}`
          : prompt.value?.hint || props.promptTitle
        : popupHidden.value
          ? '正在等待选择'
          : '',
);
const actionPoint = shallowRef<{ x: number; y: number; height: number } | null>(null);
const buttonResponse = computed(() => !props.busy && prompt.value && !props.state?.fault && !props.state?.winner
  ? `${props.state?.session}/${prompt.value.id}/${props.viewer ?? 0}` : null);
let sending = false;
function sendAnswer(answer?: NativeAnswer) {
  if (unmounted || !buttonResponse.value || sending || !isUiActive.value) return;
  sending = true;
  if (answer) emit('answer', answer);
  else emit('submit');
  // Bridge the synchronous gap before the parent's busy prop reaches this child.
  void nextTick(() => { sending = false; });
}
const visibleActions = computed(() => buttonResponse.value && actionPoint.value && !modal.value && !pileSelection.value ? actions.value : []);
const visiblePileCommands = computed(() => buttonResponse.value && props.listPoint && !modal.value && !pileSelection.value ? pileCommands.value : []);
const buttonMotion = sourceDuelButtonMotion(el => !!buttonResponse.value && el.dataset.sourceResponse === buttonResponse.value);
watch(buttonResponse, () => buttonMotion.clear(), { flush: 'sync' });
let actionFrame: number | null = null;
const shouldTrackActionPoint = computed(
  () => isUiActive.value && !props.busy && !!props.preview && actions.value.length > 0 && !modal.value,
);
function stopActionPointLoop() {
  const id = actionFrame;
  if (id !== null) {
    actionFrame = null;
    cancelAnimationFrame(id);
  }
}
watch(
  [shouldTrackActionPoint, () => props.preview],
  ([tracking]) => {
    stopActionPointLoop();
    if (tracking && !unmounted) refreshActionPoint();
    else if (actionPoint.value !== null) actionPoint.value = null;
  },
  { flush: 'post' },
);
function refreshActionPoint() {
  actionFrame = null;
  if (unmounted || !shouldTrackActionPoint.value) {
    if (actionPoint.value !== null) actionPoint.value = null;
    return;
  }
  const point = props.preview ? (props.cardPoint?.(props.preview) ?? null) : null;
  if (point?.x !== actionPoint.value?.x || point?.y !== actionPoint.value?.y || point?.height !== actionPoint.value?.height)
    actionPoint.value = point;
  actionFrame = requestAnimationFrame(refreshActionPoint);
}
const imagePath = (path?: string) => (path ? assetURL('duel-ui/') + path : undefined);
const asset = (path: string) => resourceCSSURL(imagePath(path));
const skin = (name: string) => (layout.value?.named[name] ? asset(layout.value.named[name]) : 'none');
const nextTiming = computed<ChainTiming>(
  () => chainTimings[(chainTimings.indexOf(props.timing ?? 'smart') + 1) % chainTimings.length],
);
const timingSkin = (state: number) => {
  const mode: ChainTiming = props.timing ?? 'smart';
  const key = { off: 'offTiming', all: 'onTiming', smart: 'autoTiming' }[mode];
  const path = layout.value?.commands[key]?.[state];
  return path ? asset(path) : 'none';
};
function commandImage(value: number, state = 0) {
  const key = prompt.value ? commandSkin(prompt.value, value, props.preview ?? undefined, cardCatalog.value.get(props.preview?.code ?? 0)) : 'select';
  return pendulumCommandImage(key, state) ?? imagePath(layout.value?.commands[key]?.[state] ?? layout.value?.commands[key]?.[0]);
}
function commandStyle(value: number): CSSProperties {
  return {
    '--command-over': resourceCSSURL(commandImage(value, 1)),
    '--command-press': resourceCSSURL(commandImage(value, 2)),
  };
}
function nodeStyle(path: string): CSSProperties {
  const n = layout.value?.nodes[path];
  if (!n) return {};
  const u = unit.value,
    dx = n.anchorMax.x - n.anchor.x,
    dy = n.anchorMax.y - n.anchor.y;
  return {
    position: 'absolute',
    left: `calc(${(n.anchor.x + dx * n.pivot.x) * 100}% + ${n.position.x * u}px)`,
    top: `calc(${(1 - n.anchor.y - dy * n.pivot.y) * 100}% - ${n.position.y * u}px)`,
    width: `calc(${dx * 100}% + ${n.size.x * u}px)`,
    height: `calc(${dy * 100}% + ${n.size.y * u}px)`,
    transform: `translate(${-n.pivot.x * 100}%,${-(1 - n.pivot.y) * 100}%)`,
    backgroundImage: n.sprite && !n.sprite.endsWith('GUI_Blank8.png') ? asset(n.sprite) : undefined,
    backgroundColor:
      n.sprite?.endsWith('GUI_Blank8.png') && n.color
        ? `rgba(${n.color.r * 255},${n.color.g * 255},${n.color.b * 255},${n.color.a})`
        : undefined,
    backgroundSize: '100% 100%',
    fontSize: n.fontSize ? n.fontSize * u + 'px' : undefined,
  };
}
watch(
  [() => prompt.value?.id, viewerSeat, () => props.state?.session],
  () => {
    popupHidden.value = false;
    pileSelection.value = null;
    showPhases.value = false;
    showCards.value = false;
    chainSelected.value = null;
    actionEffects.value = [];
    chainEffectOptions.value = false;
    chainClickTime = -Infinity;
  },
);
const popupMotion = sourcePopupMotion();
watch(
  [popupHeading, promptHeading, layout, unit],
  async () => {
    await nextTick();
    fitHeading();
  },
  { flush: 'post' },
);
watch(popupHidden, async hidden => {
  const modal = promptModal.value;
  if (!modal) return;
  const active = document.activeElement;
  if (hidden) fieldViewFocus = active instanceof HTMLElement && modal.contains(active) ? active : null;
  const restore = fieldViewFocus;
  if (!hidden) fieldViewFocus = null;
  popupMotion.fieldView(modal, hidden);
  await nextTick();
  if (popupHidden.value !== hidden || promptModal.value !== modal) return;
  if (hidden) fieldReturn.value?.focus({ preventScroll: true });
  else (restore?.isConnected && modal.contains(restore) ? restore : modal.querySelector<HTMLElement>('.source-field-view'))
    ?.focus({ preventScroll: true });
});
let previousClick = { index: -1, time: -Infinity, prompt: '' };
function selectionLimited(index: number) {
  if (prompt.value?.opcode === 23) return !sourceSumSelectable(prompt.value, props.selected, index);
  return (
    !props.selected.includes(index) &&
    !!prompt.value &&
    (sourceSelectionMax(prompt.value) ?? Infinity) > 1 &&
    props.selected.length >= (sourceSelectionMax(prompt.value) ?? Infinity)
  );
}
function selectionUnavailable(index: number) {
  if (prompt.value?.opcode === 23) return !sourceSumSelectable(prompt.value, props.selected, index);
  return (
    !props.selected.includes(index) &&
    !!prompt.value &&
    props.selected.length >= (sourceSelectionMax(prompt.value) ?? Infinity)
  );
}
function chooseCandidate(card: NativeCard, index: number) {
  const p = prompt.value;
  if (!p || props.busy) return;
  emit('focus', card);
  if (p.kind === 'counters') return;
  const now = performance.now();
  if (
    props.selected.includes(index) &&
    previousClick.index === index &&
    previousClick.prompt === p.id &&
    now - previousClick.time < 200 &&
    sourceSingleSelection(p, props.selected.length + (p.mandatory?.length ?? 0))
  ) {
    sendAnswer({ indices: [index] });
    return;
  }
  if (selectionLimited(index)) return;
  previousClick = { index, time: now, prompt: p.id };
  emit('toggle', index);
}
let observer: ResizeObserver | undefined;
const abort = new AbortController();
function returnInteraction() {
  if (fullInfo.value) return false;
  if (props.busy || props.showSetup) return false;
  if (actionEffects.value.length) {
    actionEffects.value = [];
    return true;
  }
  if (popupHidden.value) {
    popupHidden.value = false;
    return true;
  }
  if (chainEffectOptions.value) return backToPileCards();
  if (pileSelection.value) {
    closePileSelection();
    return true;
  }
  if (fieldSelection.value) {
    if (!(prompt.value?.opcode === 26 && fieldConfirmable.value)) cancelFieldSelection();
    return true;
  }
  if (prompt.value && !mainAction.value && prompt.value.kind !== 'places') {
    if (cancelAnswer.value) cancelSelection(cancelAnswer.value);
    else popupHidden.value = true;
    return true;
  }
  if (props.preview) {
    closeCardActions();
    return true;
  }
  if (showAttached.value) { closeAttached(); return true; }
  if (showLog.value) { hideLog(); return true; }
  return false;
}
function returnKey(e: KeyboardEvent) {
  if (!isUiActive.value || fullInfo.value || e.isComposing || e.defaultPrevented) return;
  if (e.key === 'Escape' && e.repeat) return;
  if (
    !e.repeat &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !props.showSetup &&
    !(
      e.target instanceof HTMLElement &&
      (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))
    )
  ) {
    const timingKey = ({ a: 'all', s: 'off', d: 'smart' } as const)[e.key.toLowerCase() as 'a' | 's' | 'd'];
    if (timingKey) {
      emit('timing', timingKey);
      e.preventDefault();
      return;
    }
  }
  if (e.key !== 'Escape' || (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)))
    return;
  if (returnInteraction()) {
    e.preventDefault();
    e.stopPropagation();
  }
}
function returnContext(e: MouseEvent) {
  if (!isUiActive.value) return;
  if (returnInteraction()) e.preventDefault();
}
onMounted(async () => {
  window.addEventListener('blur', releaseInfo);
  if (shouldTrackActionPoint.value && actionFrame === null) refreshActionPoint();
  window.addEventListener('keydown', returnKey);
  window.addEventListener('contextmenu', returnContext);
  observer = new ResizeObserver(() => {
    compactLog.value = (root.value?.clientWidth ?? 1920) <= 760;
    unit.value = Math.max(
      0.42,
      Math.min((root.value?.clientWidth ?? 1920) / 1920, (root.value?.clientHeight ?? 1080) / 1080),
    );
    fitHeading();
  });
  if (root.value) observer.observe(root.value);
  fitAllVisibleTexts();
  scheduleFontsReadyRefit();
  try {
    const r = await resourceFetch(assetURL('duel-ui/layout.json'), { signal: abort.signal });
    if (!r.ok) throw Error('原版界面资源无法读取');
    const data = await r.json();
    if (!unmounted) layout.value = data;
  } catch (e) {
    if (!abort.signal.aborted) assetError.value = String(e);
  }
});
onBeforeUnmount(() => {
  unmounted = true;
  releaseInfo(); emit('infoHeld', false); window.removeEventListener('blur', releaseInfo);
  buttonMotion.dispose();
  stopActionPointLoop();
  window.removeEventListener('keydown', returnKey);
  window.removeEventListener('contextmenu', returnContext);
  popupMotion.dispose();
  observer?.disconnect();
  abort.abort();
});
defineExpose({
  openPhases: () => {
    if (!props.busy && !pileSelection.value) showPhases.value = true;
  },
});
</script>

<style scoped>
.source-place-count {
  z-index: 5;
  pointer-events: none;
  font-weight: bold;
  text-align: center;
}
.source-place-count::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--place-count-base) center / 100% 100%;
  opacity: 0.7490196;
}
.source-place-count span {
  display: grid;
  place-items: center;
}
@font-face {
  font-family: MDSourceUI;
  src: url('mdpro3-asset:duel-ui/Fonts/SourceHanSansSC-Medium.otf');
}
@font-face {
  font-family: MDSourceLP;
  src: url('mdpro3-asset:duel-ui/Fonts/FOT-KafuTechnoStd-H.otf');
}
.source-duel-ui {
  position: absolute;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  color: #fff;
  font-family: MDSourceUI, sans-serif;
  font-size: calc(25px * var(--u));
}
.source-pile-enter-active, .source-pile-leave-active {
  transition: transform var(--pile-time) ease-out, opacity var(--pile-time) ease-out;
}
.source-pile-enter-from, .source-pile-leave-to { transform: translateX(var(--pile-slide)); opacity: 0; }
.source-pile-leave-active { pointer-events: none; }
button,
input,
select {
  font: inherit;
  color: inherit;
}
button {
  cursor: pointer;
  pointer-events: auto;
}
button:disabled {
  opacity: 0.42;
  cursor: default;
}
button:focus-visible {
  outline: 2px solid #efdd87;
  outline-offset: 2px;
}
.source-avatar {
  background: transparent !important;
}
.source-avatar img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.source-lp {
  background-repeat: no-repeat;
}
.source-lp strong,
.source-lp > span {
  font-family: MDSourceLP, sans-serif;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  white-space: nowrap;
}
.source-lp > span {
  justify-content: flex-start;
}
.source-name {
  color: white !important;
  background-color: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: calc(25px * var(--u));
  white-space: nowrap;
  overflow: hidden;
}
.source-menu-button {
  background-color: transparent !important;
  border: 0 !important;
  position: absolute;
  right: calc(20px * var(--u));
  bottom: calc(20px * var(--u));
  width: calc(84px * var(--u));
  height: calc(84px * var(--u));
  font-size: calc(45px * var(--u));
  background: #101722d9;
  border: 1px solid #999;
}
.source-log-button,
.source-info-button,
.source-playback-button,
.source-cards-button {
  border: 0;
  background-color: transparent;
}
.source-log-button { background-image: var(--log-normal) !important; }
.source-log-button:hover { background-image: var(--log-hover) !important; }
.source-log-button:focus-visible, .source-log-button:active { background-image: var(--log-press) !important; }
.source-log-button:disabled { background-image: var(--log-disabled) !important; }
.source-attached-button {
  border: 0;
  padding: 0;
  background-color: transparent;
  background-image: var(--attached-normal) !important;
}
.source-attached-button:hover { background-image: var(--attached-hover) !important; }
.source-attached-button:active { background-image: var(--attached-press) !important; }
.source-attached-badge { pointer-events: none; transition: opacity 0.1s; }
.source-attached-badge > span { display: flex; align-items: center; justify-content: center; }
.source-attached-num { animation: attached-number 0.3s; color: white; }
@keyframes attached-number {
  0%, 100% { scale: 1; }
  50% { scale: 1.5; }
}
.source-timing-button {
  border: 0;
  background-color: transparent;
  background-image: var(--timing-normal) !important;
  background-size: 100% 100%;
}
.source-timing-button:hover {
  background-image: var(--timing-hover) !important;
}
.source-timing-button:active {
  background-image: var(--timing-press) !important;
}
.source-timing-settings {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  gap: calc(6px * var(--u));
}
.source-timing-settings button[aria-pressed='true'] {
  outline: 2px solid #e9d697;
}
.source-menu .source-timing-settings button {
  flex: 1;
  min-width: 0;
  padding: calc(8px * var(--u));
  white-space: nowrap;
}
.source-timing-settings small {
  flex-basis: 100%;
  white-space: normal;
}
.source-status-hud {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
}
.source-status-hud > div {
  position: absolute;
  transform: translate(-50%, -50%);
  white-space: nowrap;
  font: 1em/1 MDSourceStatus, MDSourceLP, sans-serif;
  text-shadow: -1px 0 #000, 1px 0 #000, 0 -1px #000, 0 1px #000, 0 1px 3px #000;
}
.source-phase {
  position: absolute;
  right: calc(60px * var(--u));
  top: 55%;
  width: calc(180px * var(--u));
  aspect-ratio: 1;
  height: calc(180px * var(--u));
  background-size: 100% 100%;
  background-color: transparent;
  border: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-shadow: 0 2px 3px #000;
  filter: drop-shadow(0 0 8px #1894cd);
}
.source-phase.opponent {
  filter: drop-shadow(0 0 8px #ec303c);
}
.source-phase strong {
  font-family: MDSourceLP;
  font-size: calc(36px * var(--u));
}
.source-phase small,
.source-phase span {
  font-size: calc(19px * var(--u));
}
.source-phase.dom-phase {
  width: clamp(84px, 16vh, 146px);
  height: clamp(84px, 16vh, 146px);
  padding: 0;
  line-height: 1.08;
}
.source-phase.dom-phase strong { font-size: clamp(18px, 3.2vh, 30px); }
.source-phase.dom-phase :is(small, span) { font-size: clamp(12px, 1.8vh, 16px); }
.source-phase.dom-phase:disabled { opacity: 0.9; }
.source-phase.phase-hint { filter: drop-shadow(0 0 7px #ffe773) brightness(1.2); }
.source-hint {
  display: grid;
  place-items: center;
  text-align: center;
  font-size: calc(30px * var(--u));
  text-shadow: 0 1px 4px black;
}
.source-window {
  pointer-events: auto;
  position: relative;
  background-color: rgba(0, 0, 1, 0.902);
  background-image: var(--line);
  background-size: calc(256px * var(--u)) calc(256px * var(--u));
  border: 0;
  box-sizing: border-box;
  padding: calc(25px * var(--u));
  color: #fff;
}
.source-window::before {
  content: '';
  position: absolute;
  inset: calc(-29px * var(--u));
  border: calc(49px * var(--u)) solid transparent;
  border-image-source: var(--frame);
  border-image-slice: 48.5 49.5;
  pointer-events: none;
}
.source-window header button {
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
}
.source-window header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: calc(28px * var(--u));
  min-height: calc(50px * var(--u));
  margin-bottom: calc(18px * var(--u));
}
.source-window
  button:not(
    :where(
      .source-candidate button,
      .source-card-strip button,
      .source-phase-options button,
      .source-position-options button,
      .source-field-view,
      header button
    )
  ) {
  background: none;
  border-style: solid;
  border-color: transparent;
  border-width: calc(17px * var(--u)) calc(11.5px * var(--u)) calc(11.5px * var(--u)) calc(17px * var(--u));
  border-image-source: var(--button);
  border-image-slice: 34 23 23 34 fill;
  min-height: calc(62px * var(--u));
  padding: calc(12px * var(--u)) calc(30px * var(--u));
}
.source-window button:hover:not(:disabled) {
  filter: brightness(1.3);
}
header button {
  margin-left: auto;
}
.source-question header {
  background: #000;
  margin: calc(-25px * var(--u)) calc(-25px * var(--u)) calc(18px * var(--u));
  padding: 0 calc(25px * var(--u));
}
.source-window button.source-field-view {
  border: 0;
  background-image: url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_Dialog_Close.png');
  background-size: 100% 100%;
  width: calc(90px * var(--u));
  height: calc(65px * var(--u));
  padding: 0;
  min-height: 0;
}
.source-modal {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  background: #0009;
}
.source-prompt-modal {
  background: transparent;
}
.source-question,
.source-setup {
  width: min(calc(950px * var(--u)), 94%);
  max-height: 85%;
  overflow: auto;
  min-height: calc(300px * var(--u));
}
.source-question {
  overflow: visible;
}
.source-question fieldset {
  max-height: 60vh;
  overflow: auto;
  scrollbar-color: #526477 #111923;
}
.source-setup {
  overflow-x: hidden;
  scrollbar-color: #526477 #111923;
}
.source-question > p {
  margin: calc(14px * var(--u)) 0;
  text-align: center;
}
.source-question fieldset {
  border: 0;
  padding: 0;
  margin: 0;
}
.source-position-options {
  display: flex;
  justify-content: center;
  gap: calc(37px * var(--u));
  padding: calc(20px * var(--u)) 0;
}
.source-window .source-position-options button {
  border: 0;
  background: none;
  padding: 0;
  width: calc(263px * var(--u));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.source-position-image {
  width: calc(182px * var(--u));
  height: calc(263px * var(--u));
}
.source-position-image.defense {
  transform: rotate(90deg);
}
.source-choice-list,
.source-confirm-row {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: calc(30px * var(--u));
}
.source-choice-list > button {
  min-width: calc(280px * var(--u));
  max-width: 100%;
}
.source-choice-list small {
  display: block;
  max-width: 40ch;
}
.source-confirm-row {
  margin-top: calc(22px * var(--u));
}
.source-card-strip {
  display: flex;
  gap: calc(22px * var(--u));
  overflow-x: auto;
  padding: calc(12px * var(--u));
  align-items: flex-start;
  justify-content: flex-start;
}
.source-card-strip button:not(.source-select-item) {
  flex: 0 0 auto;
  width: calc(144px * var(--u));
  height: auto;
  min-width: 0;
  border: 2px solid transparent;
  background: #141922;
  padding: 0;
  position: relative;
  display: block;
}
.source-card-strip :deep(img:not(.source-check)),
.source-card-strip :deep(.card-picture-placeholder) {
  height: calc(210px * var(--u));
}
.source-card-strip span {
  display: block;
  font-size: calc(20px * var(--u));
  min-height: 2em;
  padding: 5px;
}
.source-card-strip button:not(.source-select-item)[aria-pressed='true'] {
  border-color: #e2ce84;
  box-shadow: 0 0 10px #e2ce84;
}
.source-candidate {
  flex: 0 0 calc(150px * var(--u));
}
.source-candidate b {
  position: absolute;
  top: 0;
  right: 0;
  background: #d4bd75;
  color: black;
  padding: 4px 8px;
}
.source-candidate input {
  width: 100%;
  box-sizing: border-box;
}
.source-phase-dialog {
  width: min(calc(1400px * var(--u)), 94%);
  text-align: center;
}
.source-phase-options {
  display: flex;
  justify-content: space-around;
  padding: calc(50px * var(--u)) 0;
  gap: 8px;
}
.source-phase-options button {
  border: 0;
  flex: 0 1 calc(180px * var(--u));
  height: calc(180px * var(--u));
  background-size: 100% 100%;
  background-color: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.source-phase-options button.current {
  filter: drop-shadow(0 0 6px #e9dc86);
}
.source-phase-options img {
  width: calc(55px * var(--u));
  height: calc(44px * var(--u));
  object-fit: contain;
}
.source-phase-options span {
  margin-top: 8px;
  font-size: calc(20px * var(--u));
}
.source-detail {
  isolation: isolate;
  position: absolute;
  left: calc(20px * var(--u));
  top: calc(60px * var(--u));
  width: calc(400px * var(--u));
  height: min(calc(760px * var(--u)), 78%);
  padding: 0;
}
.source-detail-owner { z-index: -1; }
.source-detail header {
  position: relative;
  isolation: isolate;
  background-size: 100% 100%;
  padding: 0 calc(20px * var(--u));
  margin: 0;
  height: calc(58px * var(--u));
  font-size: calc(25px * var(--u));
}
.source-detail header button {
  position: absolute;
  left: 100%; top: 0;
  width: calc(40px * var(--u)); height: 100%;
  margin: 0;
  padding: 0 !important;
  background: none !important;
}
.source-detail-name {
  display: flex; align-items: center;
  font-weight: 400; white-space: pre-wrap; overflow-wrap: anywhere; overflow: hidden;
}
.source-detail-attribute {
  position: relative;
  flex: 0 0 calc(50px * var(--u));
  width: calc(50px * var(--u)); height: calc(50px * var(--u));
  margin-left: auto;
}
.source-detail-attribute img { width: 100%; height: 100%; object-fit: contain; }
.source-attribute-change { position: absolute; inset: 0; background: #ff0; mask-size: 100% 100%; }
.source-detail-top {
  display: grid;
  grid-template-columns: 160fr 200fr;
  gap: calc(20px * var(--u));
  margin: calc(20px * var(--u));
  height: calc(225px * var(--u));
  font-size: calc(23px * var(--u));
}
.source-detail-top :deep(img) {
  min-width: 0;
}
.source-detail-top button.source-detail-picture-button { display: block; min-width: 0; min-height: 0; padding: 0; border: 0; background: transparent; cursor: pointer; }
.source-detail-top button.source-detail-picture-button:hover { filter: none; }
.source-detail-picture-button:focus-visible { outline: 2px solid #ccff00; }
.source-detail-type {
  isolation: isolate;
  position: relative;
  background-size: 100% 100%;
  height: calc(45px * var(--u));
  display: flex;
  align-items: center;
}
.source-detail-frame { z-index: -1; }
.source-detail-type > span:not(.source-detail-frame) { display: flex; align-items: center; white-space: nowrap; overflow: hidden; font-size: calc(25px * var(--u)); }
.source-card-hints { color: #0fff0f; }
.source-card-series { color: #fff000; }
.source-description-inactive { color: #666666; }
.source-description::-webkit-scrollbar { width: calc(20px * var(--u)); height: calc(20px * var(--u)); background: rgba(102, 102, 102, 0.2); }
.source-description::-webkit-scrollbar-thumb { background: #dbdbdb; }
.source-description::-webkit-scrollbar-thumb:hover { background: #ffffff; }
.source-description::-webkit-scrollbar-thumb:active { background: #8a8a8a; }
.source-renamed { color: #fff000; }
.source-detail-properties { position: relative; min-width: 0; }
.source-detail-level, .source-detail-scale, .source-detail-battle, .source-detail-spell { position: absolute; inset: 0 0 auto auto; width: calc(200px * var(--u)); height: calc(35px * var(--u)); }
.source-detail-level span, .source-detail-scale span, .source-detail-battle span, .source-detail-spell span { display: flex; align-items: center; font-family: MDSourceLP, sans-serif; white-space: nowrap; overflow: hidden; }
.source-detail-level span, .source-detail-scale span, .source-detail-battle span, .source-detail-spell span { font-size: calc(30px * var(--u)); }
.source-detail-spell span { font-family: MDSourceUI, sans-serif; }
.source-detail-notes { position: absolute; right: 0; bottom: 0; width: calc(200px * var(--u)); font-size: calc(18px * var(--u)); line-height: 1.25; }
.source-detail-notes p { margin: 0; }
.source-detail-tuner {
  position: absolute; right: calc(60px * var(--u)); top: calc(-5px * var(--u));
  width: calc(45px * var(--u)); height: calc(45px * var(--u));
}
.source-detail-tuner img { position: relative; width: 100%; height: 100%; }
.source-tuner-change {
  position: absolute; left: calc(50% - 0.3px * var(--u)); top: calc(50% + 0.4px * var(--u));
  width: 100%; height: 100%; transform: translate(-50%, -50%) scale(1.1); background: #ff0; mask-size: 100% 100%;
}
.source-detail-race {
  position: absolute; right: calc(10px * var(--u)); top: calc(-5px * var(--u));
  width: calc(45px * var(--u)); height: calc(45px * var(--u));
}
.source-race-icon { position: relative; width: 100%; height: 100%; }
.source-race-change {
  position: absolute; left: calc(50% + 0.2px * var(--u)); top: calc(50% + 0.4px * var(--u));
  width: 100%; height: 100%; transform: translate(-50%, -50%) scale(1.1);
}
.source-description {
  font-size: max(14px, calc(25px * var(--u)));
  line-height: 1.55;
  touch-action: pan-y;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  overflow: auto;
  height: calc(340px * var(--u));
  margin: calc(15px * var(--u));
}
.source-card-actions {
  position: absolute;
  display: flex;
  transform: translate(-50%, -100%);
  gap: calc(20px * var(--u));
  pointer-events: auto;
}
.source-card-actions button {
  background: none;
  border: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: calc(140px * var(--u));
  padding: 0;
  text-shadow: 0 1px 4px black;
}
.source-card-actions button:disabled { opacity: 1; }
.source-card-actions img {
  width: calc(120px * var(--u));
  height: calc(120px * var(--u));
}
.source-card-actions button:hover img {
  content: var(--command-over);
}
.source-card-actions button:active img {
  content: var(--command-press);
}
.source-card-actions button:hover {
  filter: brightness(1.3);
}
.source-pile-actions { inset: 0; display: block; transform: none; pointer-events: none; }
.source-pile-actions button { position: absolute; transform: translate(-50%, -50%); pointer-events: auto; }
.source-pile-actions button:hover { filter: none; }
.source-model-actions { inset: 0; display: block; transform: none; pointer-events: none; }
.source-model-actions button { position: absolute; height: calc(120px * var(--u)); transform: translate(-50%, -50%); pointer-events: auto; }
.source-model-actions img { flex-shrink: 0; }
.source-card-actions span {
  background: #0c121ce6;
  padding: 4px;
  white-space: nowrap;
}
.source-field-response > button {
  position: absolute;
  pointer-events: auto;
}
.source-field-response .field-cancel,
.source-field-response .field-confirm {
  bottom: calc(620px * var(--u));
  width: calc(162px * var(--u));
  height: calc(162px * var(--u));
  transform: translate(-50%, 50%);
  background: none;
  border: 0;
  padding: 0;
}
.source-field-response .field-cancel {
  left: calc(50% - 340px * var(--u));
}
.source-field-response .field-confirm {
  left: calc(50% + 340px * var(--u));
}
.source-field-response img {
  width: 100%;
  height: 100%;
}
.source-field-response span {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  text-shadow: 0 1px 4px black;
}
.source-field-response .field-cancel:hover img {
  content: var(--command-over);
}
.source-field-response .field-cancel:active img {
  content: var(--command-press);
}
.source-place-confirm {
  position: absolute;
  bottom: calc(140px * var(--u));
  left: 50%;
  transform: translateX(-50%);
  padding: 12px 25px;
}
.source-menu {
  position: absolute;
  right: 20px;
  bottom: calc(120px * var(--u));
  display: grid;
  min-width: calc(300px * var(--u));
  width: min(calc(640px * var(--u)), 94%);
  max-height: calc(100% - 150px * var(--u));
  overflow: auto;
  overflow-x: hidden;
  z-index: 80;
  gap: 8px;
}
.source-menu-host-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: calc(8px * var(--u));
}
.source-menu-host-actions button {
  min-width: 0;
  padding: calc(8px * var(--u)) calc(12px * var(--u));
  white-space: nowrap;
}
.source-menu-close-button {
  color: #ffd3d3;
}
.source-card-drawer {
  position: absolute;
  left: 50%;
  top: 35%;
  transform: translateX(-50%);
  width: min(calc(950px * var(--u)), 94%);
}
.source-restore-popup {
  position: absolute;
  bottom: 20%;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 30px;
  background: #182332e8;
  border: 1px solid #ddd;
}
.source-error {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(820px, calc(100% - 24px));
  max-width: min(820px, calc(100% - 24px));
  max-height: min(45vh, 320px);
  margin: 0;
  background: #541b1bf5;
  border: 1px solid #f08a8a;
  border-radius: 6px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.72);
  padding: 12px 14px;
  overflow-wrap: anywhere;
  pointer-events: auto;
}
.source-error-text {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}
.source-error-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.source-error-close {
  padding: 4px 10px;
  line-height: 1;
}
.source-result {
  text-align: center;
  width: min(600px, 90%);
}
.source-result h1 {
  font-family: MDSourceLP;
  font-size: 56px;
}
.source-result button {
  margin: 8px;
}
.source-setup :deep(form) {
  display: grid;
  gap: 12px;
}
.source-setup :deep(label) {
  display: grid;
  gap: 6px;
}
.source-setup :deep(input),
.source-setup :deep(select),
.source-setup :deep(textarea) {
  font: inherit;
  color: #fff;
  background: #101620;
  border: 1px solid #85909a;
  padding: 6px;
  width: 100%;
  box-sizing: border-box;
}
@media (max-width: 700px) {
  .source-duel-ui {
    font-size: 12px;
  }
  .source-window header {
    font-size: 16px;
  }
  .source-question,
  .source-setup {
    width: 94%;
    font-size: 14px;
  }
  .source-question button {
    font-size: 14px;
  }
  .source-detail {
    width: 210px;
    height: 390px;
    top: 90px;
  }
  .source-description {
    font-size: 14px;
    height: 175px;
  }
  .source-detail-top {
    height: 110px;
  }
  .source-phase-options {
    flex-wrap: wrap;
  }
  .source-phase-options button {
    flex-basis: 28%;
    height: auto;
    aspect-ratio: 1;
  }
  .source-place-confirm {
    font-size: 13px;
    bottom: 20%;
    width: 65%;
    text-align: center;
  }
  .source-hint {
    font-size: 14px;
  }
  .source-card-actions span {
    font-size: 12px;
  }
}
@media (min-width: 701px) and (max-height: 540px) and (orientation: landscape) {
  .source-detail {
    width: clamp(216px, 27vw, 280px);
    display: flex;
    flex-direction: column;
    max-height: 88%;
  }
  .source-detail > :is(header, .source-detail-top, .source-detail-type) { flex-shrink: 0; }
  .source-detail header { min-height: 36px; }
  /* Use real flex columns here instead of the original absolute atlas offsets. */
  .source-detail-name, .source-detail-attribute, .source-detail-type > span:not(.source-detail-frame) {
    position: relative !important;
    inset: auto !important;
    transform: none !important;
  }
  .source-detail-name {
    display: block;
    flex: 1;
    min-width: 0;
    font-size: 14px !important;
    line-height: 1.15 !important;
    height: 33px !important;
    overflow-y: auto;
  }
  .source-detail-attribute { flex: 0 0 24px; height: 24px !important; }
  .source-detail-type { min-height: 20px; }
  .source-detail-type > span:not(.source-detail-frame) {
    margin-inline: 6px;
    width: auto !important;
    height: 100% !important;
    font-size: 12px !important;
    overflow-x: auto;
  }
  .source-description { font-size: clamp(14px, 3.7vh, 16px); flex: 1; min-height: 48px; }
}
</style>

<style scoped>
.source-card-popup {
  align-items: flex-end;
}
.source-card-popup .source-card-question {
  height: calc(420px * var(--u));
  min-height: 0;
  padding: 0;
  max-height: 85%;
}
.source-card-popup .source-card-strip {
  position: absolute;
  top: calc(90px * var(--u));
  left: 0;
  right: 0;
  height: calc(240px * var(--u));
  padding: 0;
  gap: 0;
  justify-content: safe center;
}
.source-prompt-modal {
  pointer-events: none;
}
.source-card-question > header,
.source-effects-popup header,
.source-yes-no header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: calc(50px * var(--u));
  margin: 0;
  background: rgba(0, 0, 0, 0.8);
  justify-content: center;
}
.source-prompt-heading {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  white-space: pre-line;
  overflow-wrap: anywhere;
  overflow: hidden;
  text-align: center;
  font-weight: normal;
}
.source-prompt-modal .source-field-view {
  position: absolute;
  right: auto;
  margin: 0;
  top: calc(-12px * var(--u));
  width: calc(88px * var(--u));
  height: calc(65px * var(--u));
  min-height: 0;
  border: 0;
  padding: 0;
  background: transparent url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_Dialog_Close.png') center/100% 100% no-repeat;
  pointer-events: auto;
}
.source-prompt-modal .source-field-view.opened {
  background-image: url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_Dialog_Open.png');
}
.source-popup-hidden .source-question,
.source-popup-hidden .source-question > header {
  pointer-events: none;
}
.source-popup-hidden .source-field-view {
  pointer-events: auto;
}
.source-card-question fieldset {
  height: 100%;
  max-height: none;
  overflow: visible;
}
.source-card-question > p:not([role='alert']) {
  display: none;
}
.source-card-question .source-confirm-row {
  position: absolute;
  top: calc(320px * var(--u));
  left: 0;
  right: 0;
  margin: 0;
  gap: calc(50px * var(--u));
}
.source-card-question .source-confirm-row button {
  width: calc(270px * var(--u));
  height: calc(62px * var(--u));
  padding: 0;
  min-height: 0;
}
.source-prompt-modal .source-confirm-row button:hover:not(:disabled),
.source-yes-no .source-choice-list button:hover:not(:disabled) {
  border-image-source: var(--button-hover);
}
.source-prompt-modal .source-confirm-row button:active:not(:disabled),
.source-yes-no .source-choice-list button:active:not(:disabled) {
  border-image-source: var(--button-press);
  filter: brightness(0.5);
}
.source-effects-popup .source-question {
  min-height: 0;
  width: min(calc(950px * var(--u)), 94%);
  padding: 0;
}
.source-effects-popup fieldset {
  position: absolute;
  top: calc(50px * var(--u));
  left: 0;
  right: 0;
  max-height: none;
  height: calc(100% - 50px * var(--u));
  overflow: auto;
  padding: calc(20px * var(--u)) 0 calc(5px * var(--u));
  box-sizing: border-box;
}
.source-effects-popup .source-choice-list {
  display: block;
}
.source-effects-popup .source-confirm-row {
  display: none;
}
.source-effects-popup .source-pile-back {
  display: flex;
  justify-content: center;
  margin-top: calc(8px * var(--u));
}
.source-effects-popup > section > p {
  display: none;
}
.source-flags-popup .source-prompt-heading {
  height: calc(50px * var(--u));
}
.source-flags-popup .source-choice-list {
  display: block;
}
.source-flags-popup .source-confirm-row {
  position: sticky;
  bottom: 0;
  z-index: 1;
  background: #10151e;
  padding: calc(8px * var(--u)) 0;
}
.source-yes-no .source-choice-list {
  position: absolute;
  top: calc(210px * var(--u));
  left: 0;
  right: 0;
  gap: calc(30px * var(--u));
}
.source-yes-no .source-question {
  height: calc(300px * var(--u));
  min-height: 0;
  padding: 0;
}
.source-yes-no fieldset {
  position: absolute;
  inset: 0;
  max-height: none;
  overflow: visible;
}
.source-yes-no .source-confirm-row {
  display: none;
}
.source-yes-no .source-question-description {
  margin: 0;
  display: grid;
  place-items: center;
  text-align: center;
  font-size: calc(25px * var(--u));
}
.source-selection-validation {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.source-yes-no .source-choice-list button {
  width: calc(330px * var(--u));
  height: calc(62px * var(--u));
  min-height: 0;
  padding: 0;
}
.source-question fieldset, .source-card-strip, .source-description, .source-menu {
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  min-width: 0;
}
@media (max-width: 760px), (max-height: 520px) {
  .source-modal .source-question, .source-setup {
    box-sizing: border-box;
    max-height: calc(100dvh - 16px);
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .source-menu { max-height: calc(100dvh - 120px * var(--u) - 8px); }
  .source-effects-popup .source-question { height: auto !important; }
  .source-effects-popup header { position: relative; min-height: 40px; }
  .source-effects-popup fieldset {
    position: static;
    height: auto;
    max-height: calc(100dvh - 64px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}
</style>
