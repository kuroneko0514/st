<template>
  <fieldset class="duel-bgm-settings" aria-label="背景音乐与音效设置">
    <legend>音乐与音效（BGM 选曲与音量）</legend>

    <div class="bgm-mode-row" role="group" aria-label="BGM 选曲规则">
      <button
        v-for="item in MODE_OPTIONS"
        :key="item.value"
        type="button"
        :aria-pressed="settings.mode === item.value"
        :title="item.hint"
        @click="selectMode(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="bgm-status-bar">
      <span class="bgm-status-text">
        <template v-if="previewTrack">
          <template v-if="previewStatus === 'loading'">⏳ 正在加载试听：</template>
          <template v-else-if="previewStatus === 'error'">⚠️ 试听加载失败：</template>
          <template v-else>🎧 试听中：</template>
          <strong>{{ formatBgmTrackLabel(previewTrack) }}</strong>
        </template>
        <template v-else-if="currentTrack">
          🎵 当前：<strong>{{ formatBgmTrackLabel(currentTrack) }}</strong>
          <em class="bgm-source-tag">{{ sourceSideLabel }}</em>
        </template>
        <template v-else>
          🎵 当前规则：<strong>{{ currentModeLabel }}</strong>
          <template v-if="settings.mode === 'fixed'">（{{ fixedSetName }}）</template>
        </template>
      </span>
      <button
        v-if="previewTrack"
        type="button"
        class="bgm-stop-btn"
        @click="stopPreview"
      >
        ■ 停止试听
      </button>
    </div>

    <div class="audio-volume-stack">
      <div class="bgm-volume-row">
        <button
          type="button"
          class="bgm-mute-btn"
          :aria-pressed="muted"
          @click="toggleMute"
        >
          {{ muted ? '🔇 音乐静音' : '🎵 音乐' }}
        </button>
        <input
          type="range"
          aria-label="BGM 音量"
          min="0"
          max="100"
          step="1"
          :value="volumePercent"
          @input="onVolumeInput"
        />
        <output class="bgm-vol-val">{{ volumePercent }}%</output>
      </div>

      <div class="bgm-volume-row">
        <button
          type="button"
          class="bgm-mute-btn"
          :aria-pressed="seMuted"
          @click="toggleSeMute"
        >
          {{ seMuted ? '🔇 音效静音' : '💥 音效' }}
        </button>
        <input
          type="range"
          aria-label="音效音量"
          min="0"
          max="100"
          step="1"
          :value="seVolumePercent"
          @input="onSeVolumeInput"
          @change="onSeVolumeCommit"
        />
        <output class="bgm-vol-val">{{ seVolumePercent }}%</output>
      </div>
    </div>

    <div class="bgm-library-tools">
      <div class="bgm-cat-row" role="tablist" aria-label="曲库分类">
        <button
          v-for="cat in CATEGORY_OPTIONS"
          :key="cat.value"
          type="button"
          role="tab"
          :aria-selected="activeCategory === cat.value"
          @click="activeCategory = cat.value"
        >
          {{ cat.label }}
        </button>
      </div>
      <input
        v-model="searchQuery"
        type="search"
        class="bgm-search-input"
        aria-label="搜索 BGM 曲目或场地"
        placeholder="搜索曲名 / 场地（如：闪刀姬、白银城、青眼、角斗场）…"
      />
    </div>

    <div class="bgm-track-list" role="list" aria-label="决斗 BGM 曲库">
      <div
        v-for="entry in filteredCatalog"
        :key="entry.id"
        role="listitem"
        class="bgm-track-item"
        :class="{
          'is-fixed': settings.mode === 'fixed' && settings.fixedSetId === entry.id,
          'is-playing': isSetPreviewing(entry),
        }"
      >
        <div class="bgm-track-main">
          <div class="bgm-track-info">
            <span class="bgm-track-name">{{ entry.name }}</span>
            <span class="bgm-track-sub">{{ entry.subtitle }}</span>
          </div>
          <button
            type="button"
            class="bgm-pin-btn"
            :aria-pressed="settings.mode === 'fixed' && settings.fixedSetId === entry.id"
            @click="pinFixedSet(entry.id)"
          >
            {{ settings.mode === 'fixed' && settings.fixedSetId === entry.id ? '✓ 已固定' : '设为固定' }}
          </button>
        </div>
        <div class="bgm-stage-row">
          <button
            v-for="(track, idx) in entry.tracks"
            :key="track"
            type="button"
            class="bgm-stage-btn"
            :class="{ playing: previewTrack === track }"
            :aria-pressed="previewTrack === track"
            @click="togglePreviewTrack(track)"
          >
            {{ previewTrack === track ? '■' : '▶' }} {{ entry.stageLabels[idx] || `段 ${idx + 1}` }}
          </button>
        </div>
      </div>
      <p v-if="filteredCatalog.length === 0" class="bgm-empty">没有找到匹配的 BGM，换个关键词试试。</p>
    </div>

    <small>
      默认「双方随机」每局 50% 按对方场地、50% 按我方场地选曲；固定曲目后会保持该套曲的常态 → 王牌 → 高潮切换。
    </small>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  BGM_CATALOG,
  formatBgmTrackLabel,
  getBgmSetById,
  type BgmCategory,
  type BgmSetEntry,
} from '../core/audio/BgmCatalog';
import {
  fieldBgmPlayer,
  type BgmPreviewStatus,
  type BgmSelectionMode,
  type DuelBgmSettings,
} from '../core/audio/FieldBgmPlayer';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';

const MODE_OPTIONS: ReadonlyArray<{ value: BgmSelectionMode; label: string; hint: string }> = [
  { value: 'balanced', label: '双方随机', hint: '每局 50% 由对方场地决定，50% 由我方场地决定' },
  { value: 'player', label: '我方场地', hint: '始终按我方场地选曲' },
  { value: 'opponent', label: '对方场地', hint: '始终按对方场地选曲（原版 MD 规则）' },
  { value: 'fixed', label: '固定曲目', hint: '锁定下方指定的曲目组（仍保留常态/王牌/高潮切段）' },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ value: 'all' | BgmCategory; label: string }> = [
  { value: 'all', label: '全部 (40)' },
  { value: 'standard', label: '标准' },
  { value: 'theme', label: '主题场地' },
  { value: 'event', label: '活动 / EX' },
];

const settings = ref<DuelBgmSettings>(fieldBgmPlayer.getBgmSettings());
const muted = ref(fieldBgmPlayer.getIsMuted());
const volumePercent = ref(Math.round(fieldBgmPlayer.getVolume() * 100));
const seMuted = ref(fieldSoundPlayer.getIsMuted());
const seVolumePercent = ref(Math.round(fieldSoundPlayer.getVolume() * 100));
const currentTrack = ref(fieldBgmPlayer.getCurrentBgmName());
const previewTrack = ref(fieldBgmPlayer.getPreviewTrackName());
const previewStatus = ref<BgmPreviewStatus>(fieldBgmPlayer.getPreviewStatus());
const sourceSide = ref(fieldBgmPlayer.getCurrentSourceSide());
const activeCategory = ref<'all' | BgmCategory>('all');
const searchQuery = ref('');

function syncFromPlayer() {
  settings.value = fieldBgmPlayer.getBgmSettings();
  muted.value = fieldBgmPlayer.getIsMuted();
  volumePercent.value = Math.round(fieldBgmPlayer.getVolume() * 100);
  currentTrack.value = fieldBgmPlayer.getCurrentBgmName();
  previewTrack.value = fieldBgmPlayer.getPreviewTrackName();
  previewStatus.value = fieldBgmPlayer.getPreviewStatus();
  sourceSide.value = fieldBgmPlayer.getCurrentSourceSide();
}

function syncFromSoundPlayer() {
  seMuted.value = fieldSoundPlayer.getIsMuted();
  seVolumePercent.value = Math.round(fieldSoundPlayer.getVolume() * 100);
}

const currentModeLabel = computed(() => {
  const hit = MODE_OPTIONS.find(m => m.value === settings.value.mode);
  return hit ? hit.label : '双方随机';
});

const fixedSetName = computed(() => {
  return getBgmSetById(settings.value.fixedSetId)?.name ?? settings.value.fixedSetId;
});

const sourceSideLabel = computed(() => {
  if (sourceSide.value === 'fixed') return '固定曲目';
  if (sourceSide.value === 'opponent') return '对方场地';
  return '我方场地';
});

const filteredCatalog = computed(() => {
  const kw = searchQuery.value.trim().toLowerCase();
  const list = BGM_CATALOG.filter(entry => {
    if (activeCategory.value !== 'all' && entry.category !== activeCategory.value) return false;
    if (!kw) return true;
    return (
      entry.name.toLowerCase().includes(kw) ||
      entry.subtitle.toLowerCase().includes(kw) ||
      entry.id.toLowerCase().includes(kw) ||
      entry.tracks.some(t => t.toLowerCase().includes(kw))
    );
  });
  if (settings.value.mode === 'fixed' && !kw) {
    return [...list].sort((a, b) => {
      const aSel = a.id === settings.value.fixedSetId ? 1 : 0;
      const bSel = b.id === settings.value.fixedSetId ? 1 : 0;
      return bSel - aSel;
    });
  }
  return list;
});

function isSetPreviewing(entry: BgmSetEntry): boolean {
  return Boolean(previewTrack.value) && entry.tracks.includes(previewTrack.value);
}

function selectMode(mode: BgmSelectionMode) {
  fieldBgmPlayer.setBgmSettings({ mode }, { applyNow: true });
}

function pinFixedSet(setId: string) {
  fieldBgmPlayer.setBgmSettings({ mode: 'fixed', fixedSetId: setId }, { applyNow: true });
}

function togglePreviewTrack(trackName: string) {
  if (previewTrack.value === trackName) {
    fieldBgmPlayer.stopPreview(true);
  } else {
    fieldBgmPlayer.previewTrack(trackName);
  }
}

function stopPreview() {
  fieldBgmPlayer.stopPreview(true);
}

function toggleMute() {
  fieldBgmPlayer.toggleMute();
}

function onVolumeInput(event: Event) {
  const val = Number((event.target as HTMLInputElement).value);
  volumePercent.value = val;
  fieldBgmPlayer.setVolume(val / 100);
  if (val > 0 && fieldBgmPlayer.getIsMuted()) {
    fieldBgmPlayer.toggleMute();
  }
}

function previewSeClick() {
  if (seVolumePercent.value > 0 && !fieldSoundPlayer.getIsMuted() && typeof fieldSoundPlayer.playSound === 'function') {
    void fieldSoundPlayer.playSound('SE_MENU_DECIDE', 1, undefined, { clock: 'ui' });
  }
}

function toggleSeMute() {
  const nowMuted = fieldSoundPlayer.toggleMute();
  syncFromSoundPlayer();
  if (!nowMuted) {
    previewSeClick();
  }
}

function onSeVolumeInput(event: Event) {
  const val = Number((event.target as HTMLInputElement).value);
  seVolumePercent.value = val;
  fieldSoundPlayer.setVolume(val / 100);
  if (val > 0 && fieldSoundPlayer.getIsMuted()) {
    fieldSoundPlayer.toggleMute();
  }
  syncFromSoundPlayer();
}

function onSeVolumeCommit() {
  previewSeClick();
}

let unsubscribe: (() => void) | undefined;
let unsubscribeSe: (() => void) | undefined;
onMounted(() => {
  syncFromPlayer();
  syncFromSoundPlayer();
  unsubscribe = fieldBgmPlayer.subscribe(syncFromPlayer);
  unsubscribeSe = typeof fieldSoundPlayer.subscribe === 'function'
    ? fieldSoundPlayer.subscribe(syncFromSoundPlayer)
    : undefined;
});
onUnmounted(() => {
  unsubscribe?.();
  unsubscribe = undefined;
  unsubscribeSe?.();
  unsubscribeSe = undefined;
  fieldBgmPlayer.stopPreview(true);
});
</script>

<style scoped>
.duel-bgm-settings {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 10px;
  border: 1px solid #54709180;
  border-radius: 8px;
}

.duel-bgm-settings legend {
  padding: 0 4px;
  font-weight: 600;
}

.bgm-mode-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.bgm-mode-row button,
.bgm-cat-row button,
.bgm-mute-btn,
.bgm-stop-btn,
.bgm-pin-btn,
.bgm-stage-btn {
  color: inherit;
  background: #142338;
  border: 1px solid #547091;
  border-radius: 5px;
  padding: 5px 8px;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.bgm-mode-row button[aria-pressed='true'],
.bgm-cat-row button[aria-selected='true'] {
  background: #1e4268;
  border-color: #6bd5ff;
  color: #f0fbff;
  font-weight: 600;
}

.bgm-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 8px;
  border-radius: 6px;
  background: #0d1a2b;
  border: 1px solid #35506d80;
  font-size: 12px;
}

.bgm-status-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.bgm-source-tag {
  font-style: normal;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #1e3b5c;
  color: #9be2ff;
  font-size: 11px;
}

.bgm-stop-btn {
  border-color: #f59e0b;
  color: #fde68a;
  background: #3b2a0f;
  flex-shrink: 0;
}

.audio-volume-stack {
  display: grid;
  gap: 6px;
}

.bgm-volume-row {
  display: grid;
  grid-template-columns: minmax(86px, auto) minmax(0, 1fr) 3.2em;
  align-items: center;
  gap: 8px;
}

.bgm-mute-btn {
  text-align: left;
  white-space: nowrap;
}

.bgm-mute-btn[aria-pressed='true'] {
  border-color: #f59e0b;
  color: #fde68a;
  background: #3b2a0f;
}

.bgm-volume-row input[type='range'] {
  width: 100%;
  min-width: 0;
}

.bgm-vol-val {
  text-align: right;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.bgm-library-tools {
  display: grid;
  gap: 6px;
}

.bgm-cat-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.bgm-search-input {
  width: 100%;
  box-sizing: border-box;
  color: #edf6ff;
  background: #0f1e30;
  border: 1px solid #486484;
  border-radius: 5px;
  padding: 6px 8px;
  font-size: 12px;
}

.bgm-track-list {
  display: grid;
  gap: 6px;
  max-height: 230px;
  overflow-y: auto;
  padding-right: 2px;
}

.bgm-track-item {
  display: grid;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 6px;
  background: #101f32;
  border: 1px solid #354e6b;
}

.bgm-track-item.is-fixed {
  border-color: #f3df85;
  background: #1c2738;
}

.bgm-track-item.is-playing {
  border-color: #6bd5ff;
  box-shadow: 0 0 0 1px #6bd5ff40 inset;
}

.bgm-track-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.bgm-track-info {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.bgm-track-name {
  font-size: 13px;
  font-weight: 600;
  color: #eef7ff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bgm-track-sub {
  font-size: 11px;
  color: #9ab3cc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bgm-pin-btn {
  flex-shrink: 0;
  font-size: 11px;
  padding: 4px 8px;
}

.bgm-pin-btn[aria-pressed='true'] {
  background: #3d3314;
  border-color: #f3df85;
  color: #f9ecae;
}

.bgm-stage-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.bgm-stage-btn {
  font-size: 11px;
  padding: 3px 8px;
  background: #142a44;
  border-color: #46668a;
}

.bgm-stage-btn.playing {
  background: #164e63;
  border-color: #67e8f9;
  color: #ecfeff;
  font-weight: 600;
}

.bgm-empty {
  margin: 4px 0;
  font-size: 12px;
  color: #9ab3cc;
  text-align: center;
}

.duel-bgm-settings small {
  font-size: 11px;
  color: #9fb7d0;
  line-height: 1.4;
}

@media (max-width: 640px) {
  .bgm-mode-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .bgm-mode-row button,
  .bgm-cat-row button,
  .bgm-mute-btn,
  .bgm-stop-btn,
  .bgm-pin-btn,
  .bgm-stage-btn {
    min-height: 34px;
  }
}
</style>
