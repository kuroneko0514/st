<template>
  <div class="source-log-counter" :class="{ indented: entry.indent }" :style="{ '--owner': entry.to.controller === viewer ? '#002ec2' : '#f00' }"
    :data-index="entry.index" :data-prefab="'DuelLogCounter'" role="group" :aria-label="entry.name?.trim() || '指示物'">
    <span class="source-log-counter-line" /><span class="source-log-counter-side" />
    <SourceDuelLogText v-if="known && entry.card.name?.trim()" class="source-log-counter-card-name" :text="entry.card.name" :minimum="2" />
    <SourceDuelLogText v-else class="source-log-counter-card-name" :text="cardLabel" :minimum="2" />
    <button type="button" class="source-log-counter-card" :aria-label="cardLabel" @click="inspect">
      <SourceCardPicture :code="entry.card.code" :name="cardLabel" :facedown="!known" />
      <span class="source-log-counter-highlight" />
    </button>
    <SourceDuelLogLocation class="source-log-counter-location" :state="sourceLogLocationState(entry.to, viewer)" />
    <span class="source-log-counter-amounts">
      <img class="source-log-counter-icon" :src="resourceImageURL(counterIcon)" alt="" />
      <SourceDuelLogText class="source-log-counter-from" :text="entry.before" :maximum="30" />
      <img class="source-log-counter-arrow" :src="resourceImageURL(manifest.arrow.url)" alt="" />
      <SourceDuelLogText class="source-log-counter-to" :text="entry.after" :maximum="30" />
    </span>
    <SourceDuelLogText class="source-log-counter-name" :text="entry.name" :maximum="20" :minimum="1" />
  </div>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { computed } from 'vue';
import SourceCardPicture from './SourceCardPicture.vue';
import SourceDuelLogText from './SourceDuelLogText.vue';
import SourceDuelLogLocation from './SourceDuelLogLocation.vue';
import manifest from '../../assets/duel-log-counter/manifest.json' with { type: 'json' };
import type { SourceLogCounterEntry } from '../core/duel/SourceDuelLogCounters';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
import { sourceLogLocationState } from '../core/duel/SourceDuelLogPresentation';
const props = defineProps<{ entry: SourceLogCounterEntry; viewer: number }>();
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
const known = computed(() => Number.isSafeInteger(props.entry.card.code) && props.entry.card.code > 0);
const cardLabel = computed(() => known.value ? props.entry.card.name?.trim() || `卡片 ${props.entry.card.code}` : '未知卡片');
const icons = manifest.icons as Record<string, { url: string }>;
const counterIcon = computed(() => (icons[props.entry.type] ?? icons.normal).url);
function inspect(event: MouseEvent) {
  if (event.detail > 0) emit('selectSound');
  emit('inspect', { mode: 'counter', card: props.entry.card, index: props.entry.index, capturedGPS: { ...props.entry.to } });
}
</script>
<style scoped>
.source-log-counter { position: relative; width: 100%; height: 120px; }
.source-log-counter-line { position: absolute; left: -50px; right: 0; top: 0; height: 2px; background: #808080; }
.source-log-counter-side { position: absolute; left: 0; top: 2px; bottom: 0; width: 201.4px; background: var(--owner); mask: url('mdpro3-asset:duel-log/GUI_Log_TeamBg.png') 0 0 / 100% 100%; }
.source-log-counter-card-name { position: absolute; left: 10px; right: 10px; top: 10px; height: 40px; }
.source-log-counter-card { position: absolute; left: 21.5px; top: 40px; width: 47px; height: 70px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.source-log-counter-card :deep(.source-card-picture) { object-fit: fill; }
.source-log-counter-highlight { position: absolute; inset: 0; background: white; opacity: 0; pointer-events: none; transition: opacity .1s linear; }
.source-log-counter-card:hover .source-log-counter-highlight { background: rgb(245,245,245); opacity: .2; }
.source-log-counter-card:active .source-log-counter-highlight { background: rgb(200,200,200); opacity: .2; }
.source-log-counter-card:focus-visible { outline: 2px solid white; outline-offset: 1px; }
.source-log-counter-location { left: 82.5px; top: 75.5px; }
.source-log-counter-amounts { position: absolute; left: 80px; right: 20px; top: 40px; height: 30px; justify-content: flex-end; display: flex; align-items: center; gap: clamp(4px, 3%, 15px); font: 30px SourceLogFOT; white-space: nowrap; }
.source-log-counter-icon { flex: none; width: 30px; height: 30px; }
.source-log-counter-arrow { flex: none; width: 25px; height: 25px; }
.source-log-counter-from, .source-log-counter-to { height: 30px; flex: 1 1 0; min-width: 0; align-items: center; text-align: center; }
.source-log-counter-name { position: absolute; left: 120px; right: 0; bottom: 12px; height: 30px; align-items: center; text-align: center; }
.indented { margin-left: 50px; width: calc(100% - 50px); }
.indented .source-log-counter-line, .indented .source-log-counter-side { display: none; }
</style>
