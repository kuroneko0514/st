<template>
  <div class="md-app-root">
    <ResourceStatus :hide-loading="!editingDeck && !debugView" />
    <DuelBoard3D
      v-if="fieldMounted"
      ref="boardRef"
      v-show="!editingDeck"
      :active="!editingDeck"
      @debug-view="debugView = $event"
      @deck="editingDeck = true"
    />
    <button v-if="!editingDeck && debugView" class="deck-entry" @click="editingDeck = true">卡组编辑</button>
    <DeckEditor v-if="editingDeck" @close="closeDeck" />
  </div>
</template>

<script setup lang="ts">
import DuelBoard3D from './components/DuelBoard3D.vue';
import ResourceStatus from './components/ResourceStatus.vue';
import { defineAsyncComponent, nextTick, onMounted, onUnmounted, ref } from 'vue';
const DeckEditor = defineAsyncComponent(() => import('./components/DeckEditor.vue'));
const boardRef = ref<{ openAppearance(): void } | null>(null);
const standaloneDeck = ref(window.location.hash === '#deck' && new URLSearchParams(window.location.search).get('standalone') === '1');
const editingDeck = ref(window.location.hash === '#deck');
const fieldMounted = ref(!editingDeck.value);
const debugView = ref(new URLSearchParams(window.location.search).get('duel') !== '1');
function closeDeck() {
  if (standaloneDeck.value && window.parent !== window) {
    window.parent.postMessage({ type: 'mdpro3-duel:minimize' }, location.origin);
    return;
  }
  editingDeck.value = false;
  fieldMounted.value = true;
}
function onHostMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  if (!event.data || Object.getPrototypeOf(event.data) !== Object.prototype ||
      !Object.hasOwn(event.data, 'type') || Reflect.ownKeys(event.data).length !== 1) return;
  const data = event.data as { type?: unknown } | null;
  if (data && data.type === 'mdpro3-duel:open-deck-editor') {
    editingDeck.value = true;
  } else if (data && data.type === 'mdpro3-duel:open-appearance') {
    standaloneDeck.value = false;
    editingDeck.value = false;
    fieldMounted.value = true;
    void nextTick(() => boardRef.value?.openAppearance());
  }
}
onMounted(() => window.addEventListener('message', onHostMessage));
onUnmounted(() => window.removeEventListener('message', onHostMessage));
</script>

<style scoped>
.deck-entry {
  position: absolute;
  bottom: 22px;
  left: 24px;
  z-index: 100;
  background: #252f37;
  color: #eaf1cc;
  border: 1px solid #a9be5e;
  border-radius: 4px;
  padding: 10px 20px;
  font:
    16px 'Microsoft YaHei',
    sans-serif;
  cursor: pointer;
}
.md-app-root {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background-color: #030712;
}
</style>
