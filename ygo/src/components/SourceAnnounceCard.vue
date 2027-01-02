<template>
  <div class="source-announce">
    <form v-if="!results" @submit.prevent="search">
      <label>请输入关键字：<input v-model="query" aria-label="宣言卡名关键词" :disabled="busy || loading" /></label>
      <button type="submit" :disabled="busy || loading">{{ loading ? '加载卡片…' : '搜索' }}</button>
    </form>
    <template v-else>
      <p>请选择需要宣言的卡片。<span v-if="results.total > results.cards.length">（显示前 {{ results.cards.length }} 张，请缩小关键词范围）</span></p>
      <p v-if="!results.cards.length" role="status">没有符合条件的卡片，请返回搜索。</p>
      <div class="announce-cards">
        <SourceSelectCardItem
          v-for="(card, index) in results.cards" :key="card.id"
          :card="announceCandidate(card, index)" :selected="selected === card.id"
          :group-start="index === 0" :group-end="index === results.cards.length - 1"
          @preview="emit('preview', announceCandidate(card, index))" @choose="choose(card.id)"
          @select-start="emit('select-start', $event)" />
      </div>
      <div class="announce-actions">
        <button type="button" :disabled="busy || selected === null" @click="confirm">确认选择</button>
        <button type="button" :disabled="busy" @click="back">取消</button>
      </div>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { NativeAnswer, NativeCard, NativePrompt } from '../core/duel/NativeDuelClient';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import { announceSearch, announceCandidate, isDeclarable } from '../core/duel/SourceAnnounceCard';
import { prereleaseSetNames } from '../core/cards/PrereleaseCards';
import { diySetNames } from '../core/diy/DiyCardStore';
import setNames from '../../assets/data/announce-setnames.json';
import SourceSelectCardItem from './SourceSelectCardItem.vue';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
const props = defineProps<{ prompt: NativePrompt; busy: boolean }>();
const emit = defineEmits<{ answer: [value: NativeAnswer]; preview: [card: NativeCard | null]; 'select-start': [card: NativeCard] }>();
const query = ref(''), selected = ref<number | null>(null), error = ref(''), loading = ref(false);
const results = shallowRef<ReturnType<typeof announceSearch> | null>(null);
let submitted = false, generation = 0, clickTime = -Infinity;
function back() {
  generation++;
  submitted = false;
  results.value = null;
  selected.value = null;
  error.value = '';
  loading.value = false;
  query.value = '';
  clickTime = -Infinity;
  emit('preview', null);
}
watch([() => props.prompt, () => props.prompt.id], back);
watch(() => props.busy, busy => { if (!busy) submitted = false; });
onBeforeUnmount(() => { generation++; });
async function search() {
  if (props.busy || loading.value || results.value) return;
  const keyword = query.value.normalize('NFKC').trim();
  const version = ++generation, prompt = props.prompt;
  loading.value = true;
  error.value = '';
  try {
    const catalog = await nativeCardFaces.catalog();
    if (version !== generation || props.prompt !== prompt) return;
    if (!prompt.filters) throw Error('内核未提供宣言筛选条件，请同步局面。');
    const preSets = typeof prereleaseSetNames !== 'undefined' && Array.isArray(prereleaseSetNames) ? prereleaseSetNames : [];
    const extraSets = typeof diySetNames === 'function' ? diySetNames() : [];
    const mergedSets = preSets.length || extraSets.length ? [...setNames, ...preSets, ...extraSets] : setNames;
    results.value = announceSearch(catalog.values(), keyword, prompt.filters, mergedSets);
    selected.value = null;
  } catch (cause) {
    if (version === generation) error.value = `搜索失败：${String(cause)}`;
  } finally {
    if (version === generation) loading.value = false;
  }
}
function choose(code: number) {
  if (props.busy || submitted) return;
  const now = performance.now();
  if (selected.value === code && now - clickTime < 200) confirm();
  else selected.value = selected.value === code ? null : code;
  clickTime = now;
}
function confirm() {
  const card = results.value?.cards.find(c => c.id === selected.value);
  if (props.busy || submitted || !card || !props.prompt.filters || !isDeclarable(card, props.prompt.filters)) return;
  submitted = true;
  void fieldSoundPlayer.playSound('SE_DUEL_DECIDE');
  emit('answer', { value: card.id });
}
</script>
<style scoped>
.source-announce form, .announce-actions { display: flex; gap: calc(20px * var(--u, 1)); align-items: center; justify-content: center; }
.source-announce input { width: 100%; box-sizing: border-box; }
.source-announce label { min-width: 0; flex: 1; }
.announce-cards { display: flex; overflow-x: auto; gap: 0; min-height: calc(220px * var(--u, 0.6667)); }
.announce-actions { margin-top: calc(20px * var(--u, 1)); }
.source-announce form button, .announce-actions button {
  color: inherit; font: inherit; cursor: pointer; background: none;
  border-style: solid; border-color: transparent;
  border-width: calc(17px * var(--u, 1)) calc(11.5px * var(--u, 1)) calc(11.5px * var(--u, 1)) calc(17px * var(--u, 1));
  border-image-source: var(--button); border-image-slice: 34 23 23 34 fill;
  min-height: calc(62px * var(--u, 1)); padding: 0 calc(30px * var(--u, 1));
}
.source-announce button:disabled { opacity: 0.45; cursor: default; }
.source-announce button:hover:not(:disabled) { border-image-source: var(--button-hover); }
.source-announce input { color: white; background: #101823; border: 1px solid #758296; padding: 8px; font: inherit; }
.source-announce { max-height: calc(100dvh - 80px); overflow-y: auto; overscroll-behavior: contain; overflow-wrap: anywhere; }
.announce-cards { overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.announce-actions { flex-wrap: wrap; }
@media (max-width: 760px), (max-height: 520px) {
  .source-announce input { font-size: 16px; }
  .source-announce form button, .announce-actions button { min-height: 40px; }
}
</style>
