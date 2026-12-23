<template>
  <aside v-if="state.list" class="grave-card-list" aria-label="墓地与除外区卡片列表" @keydown.stop>
    <header>
      <strong
        >{{ (state.list.side === 'near' ? 0 : 1) === (viewer ?? 0) ? '我方' : '对方' }}{{ state.list.zone === 'Grave' ? '墓地' : '除外区' }}</strong
      >
      <span>{{ allCount }} 张</span>
      <button type="button" aria-label="关闭卡片列表" @click="runtime.closeList()">关闭</button>
    </header>
    <nav aria-label="卡片列表筛选">
      <button type="button" :aria-pressed="!state.list.filter" @click="runtime.filterList(null)">全部</button>
      <button
        v-for="group in state.list.groups"
        :key="group"
        type="button"
        :aria-pressed="state.list.filter === group"
        @click="runtime.filterList(group)"
      >
        {{ group === 'Activate' ? '发动效果' : '特殊召唤' }}
      </button>
      <button type="button" :aria-pressed="state.list.layout === 'triple'" @click="runtime.toggleLayout()">
        三列排列
      </button>
    </nav>
    <p v-if="!state.list.cards.length" class="empty">
      {{ state.list.filter ? '没有符合条件的卡片。' : '此区域没有卡片。' }}
    </p>
    <div v-else class="card-grid" :class="{ triple: state.list.layout === 'triple' }">
      <button
        v-for="card in state.list.cards"
        :key="card.id"
        type="button"
        class="card-item"
        :aria-pressed="state.list.selectedCardId === card.id"
        @click="runtime.selectCard(card.id)"
      >
        <span>{{ cardTitle(card) }}</span>
        <small>{{ isMoving(card.id) ? '移动中' : card.buttons.length ? '可行动' : '查看卡片' }}</small>
      </button>
    </div>
    <section v-if="selected" class="card-detail" aria-label="所选卡片">
      <strong>{{ cardTitle(selected) }}</strong>
      <p v-if="isMoving(selected.id)">等待移动完成。</p>
      <button
        v-for="action in selected.buttons.filter(button => !state.list?.filter || button.type === state.list.filter)"
        :key="action.id"
        type="button"
        :disabled="!!state.pendingAction || isMoving(selected.id)"
        @click="choose(selected.id, action.id)"
      >
        {{ publicCard(selected) ? action.label : '执行操作' }}
      </button>
      <p v-if="state.pendingAction" role="status">已提交操作，等待决斗状态更新。</p>
      <p v-if="noConsumer" role="status">操作接口尚未连接决斗响应端。</p>
    </section>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { DuelCard, DuelCardRuntime } from '../core/cards/DuelCardRuntime';
const props = defineProps<{ runtime: DuelCardRuntime; viewer?: number }>();
const state = ref(props.runtime.inspect());
const noConsumer = ref(false);
const selected = computed(() => state.value.list?.cards.find(card => card.id === state.value.list?.selectedCardId));
const allCount = computed(() =>
  state.value.list?.filter
    ? state.value.list.cards.length
    : state.value.list
      ? state.value.cards.filter(
          card =>
            !card.temporary &&
            card.controller === (state.value.list!.side === 'near' ? 0 : 1) &&
            card.location === (state.value.list!.zone === 'Grave' ? 16 : 32),
        ).length
      : 0,
);
const isMoving = (id: string) => state.value.moves.some(move => move.cardId === id);
const publicCard = (card: DuelCard) => !!(card.position & 5) && Number.isSafeInteger(card.code) && card.code > 0;
const cardTitle = (card: DuelCard) =>
  !(card.position & 5) ? '里侧卡片' : !publicCard(card) ? '未知卡片' : card.name || `卡片 #${card.code}`;
function choose(cardId: string, actionId: string) {
  if (state.value.pendingAction || isMoving(cardId)) return;
  noConsumer.value = !props.runtime.choose(cardId, actionId);
}
function onKey(event: KeyboardEvent) {
  if (state.value.list && event.key === 'Escape') props.runtime.closeList();
}
watch(() => props.runtime, (runtime, _, onCleanup) => {
  state.value = runtime.inspect();
  onCleanup(runtime.subscribe(next => {
    state.value = next;
    noConsumer.value = false;
  }));
}, { immediate: true, flush: 'sync' });
onMounted(() => {
  window.addEventListener('keyup', onKey);
});
onUnmounted(() => {
  window.removeEventListener('keyup', onKey);
});
</script>

<style scoped>
.grave-card-list {
  position: absolute;
  z-index: 18;
  top: min(7rem, 25vh);
  box-sizing: border-box;
  max-height: calc(100dvh - min(7rem, 25vh) - 8px);
  overflow-y: auto;
  overscroll-behavior: contain;
  overflow-wrap: anywhere;
  right: 1.5rem;
  width: min(24rem, calc(100% - 3rem));
  padding: 1rem;
  color: #e5edf5;
  background: #0d1727f5;
  border: 1px solid #60758e;
  border-radius: 0.6rem;
  box-shadow: 0 1rem 3rem #0008;
}
header,
nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
header span {
  margin-left: auto;
  color: #bac9da;
}
nav {
  margin: 0.8rem 0;
}
button {
  padding: 0.45rem 0.6rem;
  color: inherit;
  font: inherit;
  background: #1e3046;
  border: 1px solid #526b84;
  border-radius: 0.3rem;
  cursor: pointer;
}
button:hover,
button[aria-pressed='true'] {
  background: #34516a;
  border-color: #b9d8ed;
}
button:focus-visible {
  outline: 2px solid #f5d68c;
  outline-offset: 2px;
}
button:disabled {
  opacity: 0.6;
  cursor: wait;
}
.card-grid {
  display: grid;
  gap: 0.5rem;
  max-height: min(22rem, 42dvh);
  overscroll-behavior: contain;
  overflow-y: auto;
}
.card-grid.triple {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.card-item {
  display: flex;
  flex-direction: column;
  text-align: left;
  gap: 0.4rem;
  min-width: 0;
  overflow-wrap: anywhere;
}
small,
.empty {
  color: #bccbd9;
}
.card-detail {
  margin-top: 1rem;
  padding-top: 0.8rem;
  border-top: 1px solid #4b5e73;
}
.card-detail button {
  margin: 0.5rem 0.5rem 0 0;
}
.card-detail p {
  font-size: 0.85rem;
}
</style>
