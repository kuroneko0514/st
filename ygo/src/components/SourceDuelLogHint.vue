<template>
  <div
    class="source-log-hint" :class="{ text2: entry.prefab.endsWith('2'), 'with-card': !!entry.card }"
    :data-index="entry.index" :data-prefab="entry.prefab">
    <button v-if="entry.card" type="button" class="source-log-hint-background" :aria-label="entry.text?.trim() || '查看提示卡片'" @click="inspect" />
    <span v-else class="source-log-hint-background" />
    <SourceDuelLogText class="source-log-hint-text" :text="entry.text" :maximum="20" :minimum="1" />
    <span v-if="entry.card" class="source-log-hint-picture">
      <SourceCardPicture v-if="entry.pictureCode > 0" :code="entry.pictureCode" :name="entry.card.name" />
      <img v-else :src="resourceImageURL(assetURL('cards/UnknownCard.png'))" alt="未知卡片" />
    </span>
  </div>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import SourceCardPicture from './SourceCardPicture.vue';
import SourceDuelLogText from './SourceDuelLogText.vue';
import type { SourceLogHintEntry } from '../core/duel/SourceDuelLogHints';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
const props = defineProps<{ entry: SourceLogHintEntry }>();
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
function inspect(event: MouseEvent) {
  if (!props.entry.card) return;
  if (event.detail > 0) emit('selectSound');
  emit('inspect', { mode: 'snapshot', card: { ...props.entry.card, ...props.entry.to } });
}
</script>
<style scoped>
.source-log-hint { position: relative; width: 100%; height: 30px; }
.source-log-hint-background { position: absolute; inset: 0; padding: 0; border: 0; background: rgba(128,128,128,.5019608); }
button.source-log-hint-background { cursor: pointer; transition: background .1s linear; }
button.source-log-hint-background:hover { background: rgba(255,255,255,.5019608); }
button.source-log-hint-background:active { background: rgba(200,200,200,.5019608); }
button.source-log-hint-background:focus-visible { background: rgb(245,245,245); outline: 2px solid white; outline-offset: -2px; }
.source-log-hint-text { position: absolute; left: 15px; right: 0; height: 30px; align-items: center; pointer-events: none; }
.text2 .source-log-hint-background { left: 50px; }
.text2 .source-log-hint-text { left: 65px; }
.with-card .source-log-hint-text { right: 60px; }
.source-log-hint-picture { position: absolute; right: 20px; top: 0; width: 23px; height: 30px; pointer-events: none; }
.source-log-hint-picture :deep(.source-card-picture) { object-fit: fill; }
.source-log-hint-picture > img { display: block; width: 100%; height: 100%; }
</style>
