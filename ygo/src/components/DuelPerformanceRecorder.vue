<template>
  <fieldset class="performance-recorder" aria-label="性能记录">
    <legend>性能记录</legend>
    <p role="status">{{ state.active ? '正在记录' : state.frames ? '记录已停止' : '尚未开始' }}
      <template v-if="state.frames"> · {{ Math.floor(state.seconds) }} 秒 · {{ state.stalls }} 次长帧</template>
    </p>
    <div @keydown.enter="ignoreRepeat">
      <button type="button" @click="toggle">{{ state.active ? '停止性能记录' : state.frames ? '重新开始性能记录' : '开始性能记录' }}</button>
      <button type="button" :disabled="!state.active" @click="mark">标记刚才的卡顿</button>
      <button type="button" :disabled="!state.frames || exporting" @click="download">导出性能记录</button>
    </div>
    <small v-if="!state.frames">暂无可导出的帧，请先录制并等待采样。</small>
    <small>开始后关上菜单正常打牌，卡顿后再回来导出。记录期间请勿刷新或关闭决斗。文件只保存到本机。</small>
    <small v-if="state.reason === 'limit'">已达到记录上限，请导出本次记录。</small>
    <p v-if="error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import type { DuelPerformanceRecording } from '../core/renderer/DuelPerformanceRecording';
const props = defineProps<{ capture: DuelPerformanceRecording; context: () => Record<string, unknown> }>();
const state = ref(props.capture.status()), error = ref('');
let timer: ReturnType<typeof setInterval> | undefined;
const refresh = () => { state.value = props.capture.status(); };
watch(() => props.capture, () => { error.value = ''; refresh(); });
const exporting = ref(false);
function ignoreRepeat(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault();
}
function toggle(event: MouseEvent) {
  if (event.detail > 1) return;
  error.value = '';
  if (props.capture.active) props.capture.stop();
  else props.capture.start(props.context());
  refresh();
}
function mark(event: MouseEvent) {
  if (!props.capture.active || event.detail > 1) return;
  props.capture.mark('user-stutter', props.context());
  refresh();
}
function download() {
  if (exporting.value) return;
  refresh();
  if (!state.value.frames) return;
  exporting.value = true;
  error.value = '';
  let url: string | undefined;
  try {
    const data = props.capture.export(props.context());
    refresh();
    url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url;
    link.download = `MDPro3-performance-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    link.click();
    // Allow the browser to consume the URL even if the menu closes immediately.
    const downloadURL = url;
    setTimeout(() => {
      URL.revokeObjectURL(downloadURL);
      exporting.value = false;
    }, 1000);
  } catch (cause) {
    if (url) URL.revokeObjectURL(url);
    exporting.value = false;
    error.value = '导出失败，请重试。';
    console.warn('[DuelPerformance] Export failed', cause);
  }
}
onMounted(() => { refresh(); timer = setInterval(refresh, 500); });
// Closing the menu only stops its status refresh. The scene owns the recording.
onUnmounted(() => { if (timer !== undefined) clearInterval(timer); });
</script>

<style scoped>
.performance-recorder { display: grid; min-width: 0; overflow-wrap: anywhere; gap: 8px; margin: 0; border: 1px solid #6e8394; }
.performance-recorder p { margin: 0; }
.performance-recorder div { display: flex; flex-wrap: wrap; gap: 6px; }
.performance-recorder small { color: #b8c7d4; }
</style>
