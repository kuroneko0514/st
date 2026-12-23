<template>
  <div class="source-log-card-row" :class="{ boxed: cardRow?.boxed, indented: cardRow?.indent, opening: row.kind === 'opening', unknown: cardRow && !known }"
    :style="{ height: `${height}px`, '--side': row.mine ? '0,45.9,193.8' : '255,0,0', '--arrow': row.mine ? '#0080ff' : '#f33' }">
    <span class="source-log-side" :style="row.kind === 'opening' ? { width: `${Math.max(201.4, 16.5 + 49 * Math.min(5, row.cards.length) + 6 * (Math.min(5, row.cards.length) - 1) + 18)}px` } : {}" />
    <template v-if="row.kind === 'card'">
      <SourceDuelLogText v-if="known" class="source-log-name" :text="row.name?.trim() || `卡片 ${row.code}`" :minimum="2" />
      <SourceDuelLogText class="source-log-reason" :class="{ left: row.reasonAlign === 'left' }" :text="row.reason" :minimum="2" />
      <SourceDuelLogCard class="source-log-picture" :card="known ? row.card : { ...row.card, code: 0, name: '' }" :cover="row.faceDown" :rotation="row.rotation"
        @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
      <SourceDuelLogLocation class="source-log-from" :state="row.sourceState" />
      <template v-if="row.toState">
        <span class="source-log-arrow" />
        <SourceDuelLogLocation class="source-log-to" :state="row.toState" />
      </template>
    </template>
    <template v-else>
      <span class="source-log-opening-title">{{ row.text }}</span>
      <SourceDuelLogLocation class="source-log-opening-state" :state="row.sourceState" />
      <SourceDuelLogCard v-for="(item, i) in row.cards" :key="`${item.card.id}-${i}`" :card="item.card" :disabled="!item.buttonEnabled"
        :style="{ left: `${16.5 + i % 5 * 55}px`, top: `${70.5 + Math.floor(i / 5) * 77}px`, width: '49px', height: '71px' }"
        @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
    </template>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import SourceDuelLogCard from './SourceDuelLogCard.vue';
import SourceDuelLogLocation from './SourceDuelLogLocation.vue';
import SourceDuelLogText from './SourceDuelLogText.vue';
import type { SourceDuelLogPresentationRow } from '../core/duel/SourceDuelLogPresentation';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
const props = defineProps<{ row: Extract<SourceDuelLogPresentationRow, { kind: 'card' | 'opening' }> }>();
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
const cardRow = computed(() => props.row.kind === 'card' ? props.row : null);
const known = computed(() => !!cardRow.value && Number.isSafeInteger(cardRow.value.code) && cardRow.value.code > 0
  && cardRow.value.card.code === cardRow.value.code);
const height = computed(() => props.row.kind === 'opening' ? Math.max(148, 70.5 + Math.ceil(props.row.cards.length / 5) * 71 + (Math.ceil(props.row.cards.length / 5) - 1) * 6 + 8)
  : known.value ? 120 : 95);
</script>
<style scoped>
.source-log-card-row { position: relative; box-sizing: border-box; min-width: 0; overflow-wrap: anywhere; width: 100%; }
.source-log-card-row::before { position: absolute; content: ''; left: -50px; right: 0; top: 0; height: 2px; background: #808080; }
.source-log-side { position: absolute; left: 0; top: 2px; bottom: 0; width: 201.4px; background: rgba(var(--side), .75); mask: url('mdpro3-asset:duel-log/GUI_Log_TeamBg.png') 0 0 / 100% 100%; }
.source-log-name { position: absolute; left: 10px; right: 10px; top: 10px; height: 40px; font-size: 20px; line-height: 23px; overflow: hidden; }
.source-log-reason { position: absolute; left: 77.5px; top: 30px; width: 165px; height: 40px; align-items: center; text-align: center; }
.source-log-reason.left { left: 82px; width: 128px; text-align: left; }
.source-log-picture { left: 15px; top: 36px; width: 52px; height: 78px; }
.source-log-from { left: 82.5px; top: 75.5px; }
.source-log-to { left: 202.5px; top: 75.5px; }
.source-log-arrow { position: absolute; left: 126px; top: 80.5px; width: 68px; height: 25px; background: var(--arrow); mask: url('mdpro3-asset:duel-log/GUI_Log_Arrow.png') 0 0 / 100% 100%; }
.unknown .source-log-picture { top: 8px; }
.unknown .source-log-reason { top: 10px; }
.unknown .source-log-from, .unknown .source-log-to { top: 50.5px; }
.unknown .source-log-arrow { top: 55.5px; }
.indented { margin-left: 50px; width: calc(100% - 50px); }
.indented::before, .indented .source-log-side { display: none; }
.boxed::before { display: none; }
.boxed .source-log-side { left: 56px; right: 8px; top: 0; bottom: 6px; width: auto; mask: none; background: rgba(86.7,89.25,89.25,.92); }
.boxed .source-log-name { left: 66px; right: 12px; }
.boxed .source-log-reason { left: 138.5px; width: 135px; }
.boxed .source-log-reason.left { left: 82px; width: 128px; }
.boxed .source-log-picture { left: 68px; }
.boxed .source-log-from { left: 134.5px; }
.boxed .source-log-arrow { left: 176px; }
.boxed .source-log-to { left: 250.5px; }
.source-log-opening-title { position: absolute; left: 8px; top: 2px; width: 128px; height: 20px; font-size: 20px; line-height: 23px; overflow: hidden; }
.source-log-opening-state { left: 10.5px; top: 28.5px; }
</style>
