<template>
  <section class="duel-replay-controls" aria-label="决斗回放">
    <label>打开回放 <input type="file" accept=".yrp3d" aria-label="打开决斗回放" @change="load" /></label>
    <div v-if="filename" class="playback-buttons">
      <button type="button" @keydown.enter="($event.repeat && $event.preventDefault())" :style="buttonStyle(playbackPaused ? 'ButtonPlay' : 'ButtonStop')" :aria-label="playbackPaused ? '继续回放' : '暂停回放'"
        @click="$event.detail <= 1 && emit(playbackPaused ? 'resume' : 'pause')"></button>
      <button type="button" @keydown.enter="($event.repeat && $event.preventDefault())" :style="buttonStyle(playbackSpeed === 1 ? 'ButtonAcc' : 'ButtonNor')" :aria-label="playbackSpeed === 1 ? '两倍速度' : '正常速度'"
        @click="$event.detail <= 1 && emit('setSpeed', playbackSpeed === 1 ? 2 : 1)"></button>
    </div>
    <span v-if="filename">{{ filename }} · {{ state.consumed }}/{{ state.packets }}</span>
    <span v-if="state.complete && state.packets" role="status">回放消息播放完成</span>
    <span v-if="error || state.fault" role="alert">{{ error || '回放消息未能继续，请查看记录。' }}</span>
  </section>
</template>

<script setup lang="ts">
import { assetStyles } from "../core/resources/ResourceConfig";

import { ref, watch } from 'vue';
import layout from '../../assets/duel-ui/layout.json';
import type { DuelMessageSession } from '../core/cards/DuelMessageSession';
const props = withDefaults(defineProps<{ session: DuelMessageSession; playbackPaused?: boolean; playbackSpeed?: number }>(), { playbackPaused: false, playbackSpeed: 1 });
const emit = defineEmits<{ pause: []; resume: []; setSpeed: [speed: number] }>();
function buttonStyle(name: string) {
  const path = 'OcgCoreUI/Root/Buttons/Buttons ControlSpeed/' + (['ButtonPlay', 'ButtonStop'].includes(name) ? 'PP/' : 'FF/') + name;
  const node = (layout.nodes as Record<string, { sprite: string; size: { x: number; y: number } }>)[path];
  return { width: node.size.x * .5 + 'px', height: node.size.y * .5 + 'px', backgroundImage: assetStyles(`url('mdpro3-asset:duel-ui/${node.sprite}')`) };
}
const state = ref(props.session.inspect());
const filename = ref(''),
  error = ref('');
let request = 0;

async function load(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const current = ++request, session = props.session;
  error.value = '';
  try {
    if (file.size > 64 * 1024 * 1024) throw new Error('Record exceeds bounded reader limit');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (current !== request || session !== props.session) return;
    session.loadRecord(bytes);
    emit('resume');
    emit('setSpeed', 1);
    filename.value = file.name;
  } catch (cause) {
    if (current !== request || session !== props.session) return;
    error.value = '此回放包含尚未支持或不完整的消息，当前状态已保留。';
    console.warn('[DuelReplay] Cannot load replay', cause);
  }
}
watch(() => props.session, (session, _, onCleanup) => {
  filename.value = error.value = '';
  state.value = session.inspect();
  const off = session.subscribe(next => { state.value = next; });
  onCleanup(() => { request++; off(); });
}, { immediate: true, flush: 'sync' });
</script>

<style scoped>
.duel-replay-controls {
  position: absolute;
  left: 1.5rem;
  top: min(7rem, 25vh);
  box-sizing: border-box;
  max-height: calc(100dvh - min(7rem, 25vh) - 8px);
  overflow-y: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
  z-index: 16;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-width: min(23rem, calc(100% - 3rem));
  padding: 0.6rem 0.8rem;
  border: 1px solid #60758e;
  border-radius: 0.4rem;
  color: #dce9f5;
  background: #0d1727eb;
  font-size: 0.8rem;
}
label {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}
input {
  min-width: 0;
  max-width: 16rem;
}
.playback-buttons { display: flex; align-items: center; gap: .3rem; }
.playback-buttons button { min-height: 40px; min-width: 40px; padding: 0; border: 0; background-color: transparent; background-size: 100% 100%; cursor: pointer; transition: filter .1s; }
.playback-buttons button:hover { filter: brightness(.96); }
.playback-buttons button:active { filter: brightness(.78431374); }
[role='alert'] {
  color: #ffd6a3;
}
</style>
