<template>
  <span class="source-chain-label" role="img" :style="node('')" :aria-label="`连锁 ${label}`">
    <img :src="resourceImageURL(assetURL('duel-ui/') + circle.sprite)" style="width: 100%; height: 100%" alt="" />
    <span ref="text" class="source-chain-number" :style="{ ...node('/TextChain'), color }">{{ label }}</span>
  </span>
</template>

<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, inject, type Ref, onMounted, onBeforeUnmount, onUpdated, ref, type CSSProperties } from 'vue';
import layout from '../../assets/duel-ui/layout.json';
import { fitSourceText } from './sourceTextBestFit';

const props = defineProps<{ number: number; controller: number; viewer?: number; selection?: boolean }>();
const label = computed(() => Number.isSafeInteger(props.number) && props.number > 0 ? props.number : '?');
const prefix = computed(() => props.selection ? 'PopupDuelSelectCardItem/Card/Chain' : 'GenericCardList/SafeArea/Window/template/ScaleWrap/Card/Chain');
const part = (suffix: string) => layout.nodes[(prefix.value + suffix) as keyof typeof layout.nodes];
const circle = computed(() => part(''));
// The popup keeps its prefab's white Text; only CardListItem.Start assigns side colors.
const viewer = inject<Readonly<Ref<number>>>('mdpro3-viewer');
const color = computed(() => props.selection ? '#fff' : props.controller === (props.viewer ?? viewer?.value ?? 0) ? '#0ff' : '#f00');
function node(suffix: string): CSSProperties {
  const n = part(suffix);
  return {
    position: 'absolute',
    left: `calc(${n.anchor.x * 100}% + ${n.position.x - n.pivot.x * n.size.x}px * var(--u))`,
    top: `calc(${(1 - n.anchorMax.y) * 100}% + ${-n.position.y - (1 - n.pivot.y) * n.size.y}px * var(--u))`,
    width: `calc(${(n.anchorMax.x - n.anchor.x) * 100}% + ${n.size.x}px * var(--u))`,
    height: `calc(${(n.anchorMax.y - n.anchor.y) * 100}% + ${n.size.y}px * var(--u))`,
  };
}
const text = ref<HTMLElement | null>(null);
function fit() {
  const el = text.value, fit = part('/TextChain').fontFit;
  if (el?.isConnected && fit) fitSourceText(el, fit, parseFloat(getComputedStyle(el).getPropertyValue('--u')) || 1);
}
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(fit);
  if (text.value) observer.observe(text.value);
  void document.fonts.ready.then(fit);
});
onUpdated(fit);
onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.source-chain-label {
  pointer-events: none;
}
.source-chain-label img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.source-chain-number {
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: MDSourceLP, sans-serif;
  font-size: calc(28px * var(--u));
  line-height: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
</style>
