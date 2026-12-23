<template>
  <Transition :css="false" @enter="motion.enter" @leave="motion.leave">
    <div
      v-if="cards.length"
      ref="root"
      class="confirmation-shadow"
      data-source-popup="PopupDuelSelectCard"
      :style="{ '--u': unit }"
      role="dialog"
      :aria-label="mode === 'confirm' ? '确认展示的卡片' : '选牌动效预览'"
    >
      <section
        class="confirmation-window"
        :style="{
          width: `min(${(cards.length <= 4 ? 650 : cards.length < 8 ? cards.length * 150 : 950) * unit}px,94%)`,
        }"
        data-source-panel
      >
        <header>{{ mode === 'confirm' ? '确认卡片' : mode === 'sort' ? '选择卡片顺序' : '选择卡片' }}</header>
        <div class="confirmation-cards">
          <SourceSelectCardItem
            v-for="(card, i) in cards"
            :key="i"
            :card="card"
            :monster-stats="selectionMonsterStats(card, cardCatalog.get(card.code))"
            :pendulum-scale="selectionPendulumScale(card, cardCatalog.get(card.code))"
            :group-start="
              i === 0 || cards[i - 1].controller !== card.controller || cards[i - 1].location !== card.location
            "
            :group-end="
              i === cards.length - 1 ||
              cards[i + 1].controller !== card.controller ||
              cards[i + 1].location !== card.location
            "
            :selected="selection.includes(i)"
            :locked="mode === 'locked' && i === 0"
            :unavailable="mode !== 'confirm' && mode !== 'sort' && selection.length >= 2 && !selection.includes(i)"
            :order="mode === 'sort' && selection.includes(i) ? selection.indexOf(i) + 1 : undefined"
            @preview="preview(card)"
            @select-start="emit('select-start', $event)"
            @choose="choose(i)"
          />
        </div>
        <p>{{ focused?.name || '请确认展示的卡片' }}</p>
        <button class="confirmation-done" @click="emit('done')">确认</button>
      </section>
    </div>
  </Transition>
</template>
<script setup lang="ts">
import { ref, shallowRef, watch, onMounted, onBeforeUnmount } from 'vue';
import type { NativeCard } from '../core/duel/NativeDuelClient';
import type { Card } from '../core/deck/DeckEditorModel';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import { selectionMonsterStats, selectionPendulumScale } from '../core/duel/SourceDuelPresentation';
import SourceSelectCardItem from './SourceSelectCardItem.vue';
import { sourcePopupMotion } from './sourcePopupMotion';
const props = withDefaults(defineProps<{ cards: NativeCard[]; mode?: string }>(), { mode: 'confirm' });
const cardCatalog = shallowRef<ReadonlyMap<number, Card>>(new Map());
onMounted(async () => { cardCatalog.value = await nativeCardFaces.catalog(); });
const emit = defineEmits<{ done: []; preview: [card: NativeCard]; 'select-start': [card: NativeCard] }>(),
  focused = ref<NativeCard | null>(null),
  motion = sourcePopupMotion(),
  root = ref<HTMLElement | null>(null),
  unit = ref(1),
  selection = ref<number[]>([]);
let observer: ResizeObserver | undefined;
watch(
  () => props.cards,
  () => {
    selection.value = props.mode === 'locked' ? [0] : [];
    focused.value = null;
  },
  { immediate: true },
);
watch(root, node => {
  observer?.disconnect();
  observer = undefined;
  if (!node) return;
  const resize = () => {
    if (root.value === node) unit.value = Math.min(node.clientWidth / 1920, node.clientHeight / 1080);
  };
  resize();
  observer = new ResizeObserver(resize);
  observer.observe(node);
}, { flush: 'post' });
function preview(card: NativeCard) {
  focused.value = card;
  if (card.code) emit('preview', card);
}
function choose(i: number) {
  if (props.mode === 'confirm' || (props.mode === 'locked' && i === 0)) return;
  if (selection.value.includes(i)) selection.value = selection.value.filter(v => v !== i);
  else if (props.mode === 'sort' || selection.value.length < 2) selection.value = [...selection.value, i];
}
onBeforeUnmount(() => {
  observer?.disconnect();
  motion.dispose();
});
</script>
<style scoped>
.confirmation-shadow {
  position: absolute;
  inset: 0;
  background: transparent;
  z-index: 45;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  pointer-events: auto;
  color: white;
  font-family: MDSourceUI, sans-serif;
}
.confirmation-window {
  position: relative;
  height: calc(420px * var(--u));
  background: #05060b url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_Global_Window_Line.png');
  padding: 0;
  box-sizing: border-box;
  text-align: center;
}
.confirmation-window::before {
  content: '';
  position: absolute;
  inset: calc(-29px * var(--u));
  border: calc(49px * var(--u)) solid transparent;
  border-image: url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_Global_Window_Frame2.png') 48.5 49.5;
  pointer-events: none;
}
header {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: calc(50px * var(--u));
  display: grid;
  place-items: center;
  font-size: calc(28px * var(--u));
  background: #000;
  padding: 0;
  margin: 0;
}
.confirmation-cards {
  position: absolute;
  top: calc(90px * var(--u));
  left: 0;
  right: 0;
  height: calc(240px * var(--u));
  display: flex;
  gap: 0;
  overflow: auto;
  justify-content: safe center;
  padding: 0;
  scrollbar-color: #526477 #111923;
  scrollbar-width: thin;
}
.confirmation-done {
  position: absolute;
  top: calc(320px * var(--u));
  left: 50%;
  transform: translateX(-50%);
  width: calc(270px * var(--u));
  height: calc(62px * var(--u));
  color: white;
  background: none;
  border: solid transparent;
  border-width: calc(17px * var(--u)) calc(11.5px * var(--u)) calc(11.5px * var(--u)) calc(17px * var(--u));
  border-image: url('mdpro3-asset:duel-ui/Texture/GUI_Used/GUI_CommonButtonL.png') 34 23 23 34 fill;
  padding: 0;
  cursor: pointer;
  margin: 0;
}
.confirmation-window > p {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .confirmation-window {
    --u: .5;
    min-width: min(94%, 480px);
    height: auto;
    max-height: 94%;
    max-height: min(94%, calc(100dvh - 16px));
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-bottom: 6px;
  }
  .confirmation-window header, .confirmation-cards, .confirmation-done {
    position: static;
    transform: none;
    flex: none;
  }
  .confirmation-window header { width: 100%; height: 32px; font-size: 15px; }
  .confirmation-cards {
    width: 100%;
    flex-shrink: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .confirmation-done { min-height: 40px; font-size: 14px; }
}
</style>
