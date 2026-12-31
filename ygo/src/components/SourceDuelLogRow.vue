<template>
  <SourceDuelLogCounter v-if="row.kind === 'counter'" :entry="row" :viewer="viewer ?? 0"
    @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
  <SourceDuelLogHint v-else-if="row.kind === 'hint'" :entry="row"
    @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
  <SourceDuelLogAttack v-else-if="row.kind === 'attack'" :entry="row" :viewer="viewer ?? 0" :plain-avatar="plainAvatar" :avatar-frame="avatarFrame"
    @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
  <SourceDuelLogCardRow v-else-if="row.kind === 'card' || row.kind === 'opening'" :row="row"
    @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
  <div v-else class="source-log-row" :class="[row.kind, { boxed: row.kind === 'text' && row.boxed,
    text2: row.kind === 'text' && row.prefab === 'DuelLogText2', indented: row.kind === 'lp' && row.indent }]"
    :style="{ '--owner': 'mine' in row && row.mine ? '#002ec2' : '#f00' }">
    <template v-if="row.kind === 'turn'">
      <span class="source-log-turn-band" />
      <SourceDuelLogText class="source-log-turn-title" :text="row.text" :maximum="25" />
      <SourceAvatar snapshot :plain="plainAvatar" class="source-log-avatar avatar-me" :frame="avatarFrame" />
      <SourceAvatar snapshot :plain="plainAvatar" class="source-log-avatar avatar-op" :frame="avatarFrame" />
      <span class="source-log-turn-lp-tag tag-me">LP</span><span class="source-log-turn-lp-tag tag-op">LP</span>
      <SourceDuelLogText class="source-log-turn-lp lp-me" :text="lpTotal(row.lp?.[0])" :maximum="22" :minimum="10" />
      <SourceDuelLogText class="source-log-turn-lp lp-op" :text="lpTotal(row.lp?.[1])" :maximum="22" :minimum="10" />
    </template>
    <SourceDuelLogText v-else-if="row.kind === 'phase'" class="source-log-phase-text" :text="row.text" :maximum="30" :minimum="2" />
    <template v-else-if="row.kind === 'lp'">
      <span class="source-log-lp-side" />
      <SourceAvatar snapshot :plain="plainAvatar" class="source-log-avatar avatar-lp" :frame="avatarFrame" />
      <SourceDuelLogText class="source-log-lp-reason" :text="row.text" :minimum="2" />
      <SourceDuelLogText class="source-log-lp-amount" :text="row.amount" :maximum="30" :minimum="2" :style="{ color: row.red ? '#f00' : '#00b3ff' }" />
      <span class="source-log-lp-line" />
      <span class="source-log-lp-total">{{ lpTotal(row.displayLp) }}</span>
    </template>
    <template v-else-if="row.kind === 'chain'">
      <button class="source-log-chain-band" type="button" :disabled="!row.buttonEnabled || !row.card" :aria-label="row.label?.trim() || '查看连锁卡片'" @click="chainInspect" />
      <span v-if="row.chainIndex !== null" class="source-log-chain-icon">
        <img :src="resourceImageURL(assetURL('duel-log/_images_chain_01.png'))" alt="" />
        <SourceDuelLogText class="source-log-chain-number" :text="Number.isSafeInteger(row.chainIndex) && row.chainIndex > 0 ? row.chainIndex : '?'" :maximum="15" :style="{ color: row.mine ? '#39f' : '#f33' }" />
      </span>
      <SourceDuelLogText class="source-log-chain-label" :text="row.label" />
      <span v-if="row.card" class="source-log-chain-picture"><SourceCardPicture :code="row.card.code" :name="row.card.name" :facedown="row.card.code <= 0" /></span>
    </template>
    <template v-else><span class="source-log-text-band" /><SourceDuelLogText class="source-log-plain-text" :text="row.text" /></template>
  </div>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import SourceAvatar from './SourceAvatar.vue';
import SourceCardPicture from './SourceCardPicture.vue';
import SourceDuelLogCardRow from './SourceDuelLogCardRow.vue';
import SourceDuelLogText from './SourceDuelLogText.vue';
import SourceDuelLogCounter from './SourceDuelLogCounter.vue';
import SourceDuelLogHint from './SourceDuelLogHint.vue';
import SourceDuelLogAttack from './SourceDuelLogAttack.vue';
import type { SourceDuelLogPresentationRow } from '../core/duel/SourceDuelLogPresentation';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
const props = defineProps<{ row: SourceDuelLogPresentationRow; index: number; plainAvatar?: boolean; avatarFrame?: string; viewer?: number }>();
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
function lpTotal(value: number) {
  return Number.isFinite(value) ? Math.min(99_999_999, Math.max(0, Math.trunc(value))) : '—';
}
function chainInspect(event: MouseEvent) {
  const row = props.row;
  if (row.kind !== 'chain' || !row.card || !row.buttonEnabled) return;
  if (event.detail > 0) emit('selectSound');
  emit('inspect', { mode: 'chain', card: row.card, index: props.index });
}
</script>
<style scoped>
.source-log-row { position: relative; width: 100%; height: 30px; }
.source-log-row.turn { height: 160px; }
.source-log-row.lp { height: 95px; }
.turn::before, .phase::before, .lp::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 2px; background: #808080; }
.lp::before { left: -50px; }
.source-log-turn-band { position: absolute; left: 0; right: 0; top: 2px; height: 40px; background: var(--owner); mask: url('mdpro3-asset:duel-log/GUI_Duel_MasterDuelLog_Band.png') 0 0 / 100% 100%; }
.source-log-turn-title { position: absolute; inset: 10px 0 auto; height: 35px; text-align: center; }
.source-log-avatar { position: absolute; width: 86px; height: 86px; }
.avatar-me { left: calc(50% - 113px); top: 46px; }
.avatar-op { left: calc(50% + 27px); top: 46px; }
.source-log-turn-lp-tag { position: absolute; bottom: 3px; width: 160px; height: 20px; font: 13px SourceLogFOT; text-align: center; }
.tag-me { left: calc(50% - 184px); }
.tag-op { left: calc(50% - 44px); }
.source-log-turn-lp { position: absolute; bottom: 3px; width: 100px; height: 23px; font-family: SourceLogFOT; align-items: flex-end; white-space: nowrap; }
.lp-me { left: calc(50% - 93px); }
.lp-op { left: calc(50% + 47px); }
.source-log-phase-text { position: absolute; left: 10px; right: 30px; height: 30px; align-items: flex-end; font-weight: bold; white-space: nowrap; }
.source-log-lp-side { position: absolute; left: 0; top: 2px; bottom: 0; width: 201.4px; background: var(--owner); mask: url('mdpro3-asset:duel-log/GUI_Log_TeamBg.png') 0 0 / 100% 100%; }
.avatar-lp { left: 10px; top: 5px; }
.source-log-lp-reason { position: absolute; left: 107.5px; top: 7.4px; width: 165px; height: 40px; }
.source-log-lp-amount { position: absolute; left: 150px; top: 33px; width: calc(100% - 160px); height: 30px; font-family: SourceLogFOT; white-space: nowrap; }
.source-log-lp-line { position: absolute; left: 103px; right: 0; bottom: 29px; height: 2px; background: #808080; }
.source-log-lp-total { position: absolute; right: 8px; bottom: 3.5px; height: 30px; font: 22px SourceLogFOT; display: flex; align-items: flex-end; }
.source-log-lp-total::before { content: 'LP'; position: absolute; right: calc(100% + 5px); bottom: 0; font: 15px SourceLogFOT; }
.indented { margin-left: 50px; width: calc(100% - 50px); }
.indented::before, .indented .source-log-lp-side { display: none; }
.source-log-chain-band { position: absolute; left: 0; right: 0; top: 4px; height: 30px; padding: 0; border: 0; background: rgba(107.1,112.2,119.85,.9); cursor: pointer; transition: background .1s linear; }
.source-log-chain-band:enabled:hover, .source-log-chain-band:focus-visible { background: rgba(119.85,124.95,132.6,.9); }
.source-log-chain-band:enabled:active { background: rgba(96.39,100.98,107.865,.9); }
.source-log-chain-band:focus-visible { outline: 2px solid white; outline-offset: -2px; }
.source-log-chain-band:disabled { cursor: default; }
.chain:has(.source-log-chain-picture) { height: 34px; }
.chain:not(:has(.source-log-chain-picture)) .source-log-chain-band { top: 0; }
.source-log-chain-icon { position: absolute; left: 20px; top: 4px; width: 30px; height: 30px; pointer-events: none; }
.source-log-chain-icon img { width: 100%; height: 100%; filter: brightness(.5); }
.source-log-chain-number { position: absolute; inset: 0; font-family: SourceLogFOT; align-items: center; text-align: center; white-space: nowrap; }
.source-log-chain-label { position: absolute; left: 72px; right: 104px; top: 4px; height: 30px; align-items: center; pointer-events: none; }
.chain:not(:has(.source-log-chain-picture)) .source-log-chain-label { top: 0; }
.source-log-chain-picture { position: absolute; right: 8px; top: 3px; width: 25px; height: 32px; pointer-events: none; }
.source-log-chain-picture :deep(.source-card-picture) { object-fit: fill; }
.source-log-text-band { position: absolute; inset: 0; background: rgba(128,128,128,.502); }
.source-log-plain-text { position: absolute; left: 15px; right: 0; height: 30px; align-items: center; }
.text2 .source-log-text-band { left: 50px; }
.text2 .source-log-plain-text { left: 65px; }
.boxed { height: 36px; }
.boxed .source-log-text-band { left: 56px; right: 8px; top: 6px; background: rgba(107.1,112.2,112.2,.92); }
.boxed .source-log-plain-text { left: 66px; right: 12px; top: 6px; }
</style>
