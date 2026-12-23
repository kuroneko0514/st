<template>
  <button class="source-log-card" type="button" :disabled="disabled" :aria-label="label"
    :style="{ transform: `rotate(${-rotation}deg)` }" @click="inspect">
    <SourceCardPicture :code="card.code" :name="label" :facedown="!known" />
    <img v-if="cover && known" class="source-log-card-cover" :src="resourceImageURL(assetURL('duel-log/GUI_T_Icon1_State17.png'))" alt="" />
    <span class="source-log-card-highlight" />
  </button>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed } from 'vue';
import SourceCardPicture from './SourceCardPicture.vue';
import type { SourceLogCard } from '../core/duel/SourceDuelLogTypes';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
const props = withDefaults(defineProps<{ card: SourceLogCard; rotation?: number; cover?: boolean; disabled?: boolean }>(),
  { rotation: 0, cover: false, disabled: false });
const known = computed(() => Number.isSafeInteger(props.card.code) && props.card.code > 0);
const label = computed(() => known.value ? props.card.name?.trim() || `卡片 ${props.card.code}` : '未知卡片');
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
function inspect(event: MouseEvent) {
  if (props.disabled) return;
  if (event.detail > 0) emit('selectSound');
  emit('inspect', { mode: 'snapshot', card: props.card });
}
</script>
<style scoped>
.source-log-card { position: absolute; display: block; padding: 0; border: 0; background: transparent; cursor: pointer; color: white; transform-origin: center; }
.source-log-card:disabled { cursor: default; }
.source-log-card-cover { position: absolute; inset: 27px 0 0; width: 100%; height: calc(100% - 27px); pointer-events: none; }
.source-log-card-highlight { position: absolute; inset: 0; background: white; opacity: 0; pointer-events: none; transition: opacity .1s linear; }
.source-log-card:enabled:hover .source-log-card-highlight { background: rgb(245,245,245); opacity: .2; }
.source-log-card:enabled:active .source-log-card-highlight { background: rgb(200,200,200); opacity: .2; }
.source-log-card:focus-visible { outline: 2px solid white; outline-offset: 1px; }
.source-log-card :deep(.source-card-picture) { object-fit: fill; }
</style>
