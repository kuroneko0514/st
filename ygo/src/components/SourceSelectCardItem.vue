<template>
  <div class="source-select-slot">
    <button
      type="button"
      @keydown.enter="if ($event.repeat) $event.preventDefault();"
      class="source-select-item"
      :style="{
        '--group-width': `${groupEnd ? 145 : 180}px`,
        '--group-color': opponent ? '#e60000' : '#24428f',
      }"
      :class="{ unavailable: unavailable || locked }"
      :aria-label="card.code > 0 ? card.name || `卡片 ${card.code}` : '未公开卡片'"
      :aria-pressed="selected || locked"
      :aria-disabled="locked || (unavailable && !selected)"
      @click="choose"
    >
      <SourceUISprite
        class="source-group-bg"
        :sprite="layout.nodes.PopupDuelSelectCardItem.sprite"
        :tint="groupColor"
      />
      <span v-if="groupStart" class="source-group-head" :style="node('Head')">
        <SourceUISprite :sprite="layout.nodes['PopupDuelSelectCardItem/Head'].sprite" :tint="headColor" />
        <img :src="resourceImageURL(locationIcon)" :style="node('Head/Icon')" alt="" />
      </span>
      <span class="source-select-card" :style="node('Card')">
        <SourceCardPicture :code="card.code" :name="card.code > 0 ? card.name : '未公开卡片'" />
        <SourceChainLabel v-if="chainNumber && card.code && card.location && !(card.location & 0x800)" :number="chainNumber" :controller="card.controller" selection />
        <img
          v-if="targeted && !chainNumber && card.code && card.location && !(card.location & 0x800)"
          :src="resourceImageURL(asset('Card/Target'))" :style="node('Card/Target')" alt="当前目标" />
        <img
          v-if="!(card.location & 128) && card.position !== undefined && !(card.position & 5)"
          class="source-state-back"
          :src="resourceImageURL(asset('Card/Back'))"
          :style="node('Card/Back')"
          alt="非公开表示"
        />
        <img
          v-if="(selected || locked) && !order"
          class="source-check"
          :src="resourceImageURL(asset('Card/CheckOn'))"
          :style="node('Card/CheckOn')"
          alt="已选中"
        />
        <span
          v-else-if="selected && order"
          class="source-order"
          :style="{ ...node('Card/CheckOrder'), backgroundImage: resourceCSSURL(asset('Card/CheckOrder')) }"
          >{{ order }}</span
        >
        <template v-if="card.code > 0 && monsterStats">
          <img class="source-stat source-level-icon" :src="resourceImageURL(prefix + layout.selectionIcons[monsterStats.icon])" :style="node('Card/Icon Level')" alt="" />
          <span ref="levelText" class="source-stat source-stat-text source-level-value" :style="node('Card/Text Level')" aria-label="等级／阶级／连接数量">{{ monsterStats.value }}</span>
        </template>
        <img
          v-if="card.code > 0 && monsterStats?.tuner"
          class="source-stat"
          :src="resourceImageURL(asset('Card/Icon Tuner'))"
          :style="node('Card/Icon Tuner')"
          alt="调整"
        />
        <template v-if="card.code > 0 && pendulumScale !== null">
          <img class="source-stat" :src="resourceImageURL(asset('Card/Icon Pendulum'))" :style="node('Card/Icon Pendulum')" alt="灵摆" />
          <span
            ref="scaleText"
            class="source-stat source-stat-text source-pendulum-scale"
            :style="node('Card/Text Pendulum')"
            aria-label="灵摆左刻度"
          >{{ pendulumScale }}</span>
        </template>
      </span>
    </button>
  </div>
</template>
<script setup lang="ts">
import { resourceImageURL, resourceCSSURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, inject, type Ref, ref, watch, onMounted, onUpdated, onBeforeUnmount, type CSSProperties } from 'vue';
import SourceCardPicture from './SourceCardPicture.vue';
import SourceChainLabel from './SourceChainLabel.vue';
import SourceUISprite from './SourceUISprite.vue';
import layout from '../../assets/duel-ui/layout.json';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import type { NativeCard } from '../core/duel/NativeDuelClient';
import type { SelectionMonsterStats } from '../core/duel/SourceDuelPresentation';
import { fitSourceText } from './sourceTextBestFit';
const props = withDefaults(
  defineProps<{
    card: NativeCard;
    selected?: boolean;
    targeted?: boolean;
    chainNumber?: number;
    pendulumScale?: string | null;
    monsterStats?: SelectionMonsterStats | null;
    unavailable?: boolean;
    locked?: boolean;
    order?: number;
    groupStart?: boolean;
    groupEnd?: boolean;
  }>(),
  { groupStart: true, groupEnd: true, chainNumber: 0, pendulumScale: null, monsterStats: null },
);
const emit = defineEmits<{ choose: []; preview: []; 'select-start': [card: NativeCard] }>();
onMounted(() => emit('select-start', props.card));
const scaleText = ref<HTMLElement | null>(null);
const levelText = ref<HTMLElement | null>(null);
function fitStats() {
  for (const [el, path] of [[scaleText.value, 'Card/Text Pendulum'], [levelText.value, 'Card/Text Level']] as const) {
    if (el?.isConnected) fitSourceText(el, { enabled: true, minSize: 2,
      maxSize: layout.nodes[`PopupDuelSelectCardItem/${path}`].fontSize, lineSpacing: 1 },
    parseFloat(getComputedStyle(el).getPropertyValue('--u')) || 1);
  }
}
let statsObserver: ResizeObserver | undefined;
watch([scaleText, levelText], elements => {
  statsObserver?.disconnect();
  statsObserver = new ResizeObserver(fitStats);
  for (const el of elements) if (el) statsObserver.observe(el);
  void document.fonts.ready.then(fitStats);
}, { flush: 'post' });
onUpdated(fitStats);
onBeforeUnmount(() => statsObserver?.disconnect());
const prefix = assetURL('duel-ui/');
function asset(path: string) {
  return prefix + layout.nodes[('PopupDuelSelectCardItem/' + path) as keyof typeof layout.nodes].sprite;
}
function node(path: string): CSSProperties {
  const n = layout.nodes[('PopupDuelSelectCardItem/' + path) as keyof typeof layout.nodes];
  const dx = n.anchorMax.x - n.anchor.x,
    dy = n.anchorMax.y - n.anchor.y;
  return {
    position: 'absolute',
    left: `calc(${n.anchor.x * 100}% + ${n.position.x - n.pivot.x * n.size.x}px * var(--u))`,
    top: `calc(${(1 - n.anchorMax.y) * 100}% + ${-n.position.y - (1 - n.pivot.y) * n.size.y}px * var(--u))`,
    width: `calc(${dx * 100}% + ${n.size.x}px * var(--u))`,
    height: `calc(${dy * 100}% + ${n.size.y}px * var(--u))`,
  };
}
const viewer = inject<Readonly<Ref<number>>>('mdpro3-viewer');
const opponent = computed(() => props.card.controller <= 1 && props.card.controller !== (viewer?.value ?? 0));
const groupColor = computed(() => (props.card.location & 0x800 ? [0, 0, 0, 1] : opponent.value ? [0.9, 0, 0, 1] : [0.14117648, 0.25882354, 0.56078434, 1]));
const headColor = computed(() => (props.card.location & 0x800 ? [0, 0, 0, 1] : opponent.value ? [0.9, 0, 0, 1] : [0.14509805, 0.2627451, 0.56078434, 1]));
const locationIcon = computed(() => {
  const location = props.card.location & 128 ? 128 : props.card.location;
  const key =
    location & 2
      ? 'locationHand'
      : location & 1
        ? 'locationDeck'
        : location & 64
          ? 'locationExtra'
          : location & 16
            ? 'locationGrave'
            : location & 32
              ? 'locationRemoved'
              : location & 128
                ? 'locationOverlay'
                : location & 0x800
                  ? 'locationSearch'
                  : opponent.value
                  ? 'locationOpField'
                  : 'locationMyField';
  return prefix + layout.selectionIcons[key];
});
function choose() {
  void fieldSoundPlayer.playSound('SE_MENU_SELECT_01');
  emit('preview');
  if (!props.locked && (!props.unavailable || props.selected)) emit('choose');
}
</script>
<style scoped>
.source-select-slot {
  position: relative;
  flex: 0 0 calc(150px * var(--u, 0.6667));
  width: calc(150px * var(--u, 0.6667));
  height: calc(220px * var(--u, 0.6667));
}
.source-select-item {
  position: absolute;
  top: calc(40px * var(--u));
  left: 0;
  width: calc(var(--group-width) * var(--u)) !important;
  height: calc(180px * var(--u)) !important;
  display: block;
  min-width: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: none !important;
  color: white;
  cursor: pointer;
  font: inherit;
  filter: none !important;
}
.source-group-bg,
.source-group-head {
  pointer-events: none;
}
.source-group-bg {
  position: absolute;
  inset: 0;
}
.source-group-head img {
  object-fit: contain;
}
.source-select-card :deep(.source-card-picture) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100% !important;
  object-fit: fill;
}
.source-select-card img,
.source-stat-text {
  font-family: MDSourceLP, sans-serif;
  white-space: nowrap;
  pointer-events: none;
  object-fit: fill;
}
.source-select-item.unavailable .source-select-card :deep(.source-card-picture),
.unavailable .source-stat {
  filter: brightness(0.5);
}
.source-order {
  display: grid;
  place-items: center;
  background-size: 100% 100%;
  font-size: calc(25px * var(--u));
}
.source-stat-text {
  font-size: calc(28px * var(--u));
  line-height: 1;
  text-align: left;
  display: flex;
  align-items: center;
  text-shadow: none;
}
.source-select-item:active .source-select-card {
  filter: brightness(0.78431374);
}
.source-select-item:focus-visible {
  outline: 1px solid #f2f2f2;
}
</style>
