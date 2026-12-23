<template>
  <span
    ref="root" class="source-ui-sprite"
    :style="{ ...grid, filter: tint ? `url(#${filterId})` : undefined }"
    aria-hidden="true"
  >
    <svg v-if="tint" class="source-tint-definition">
      <defs>
        <filter :id="filterId" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="matrix" />
        </filter>
      </defs>
    </svg>
    <svg v-for="(part, i) in parts" :key="`${sprite}:${i}`" :viewBox="part" preserveAspectRatio="none">
      <image v-if="texture" @error="imageError" :href="resourceImageURL(assetURL('duel-ui/') + sprite)" :width="texture.width" :height="texture.height" />
    </svg>
  </span>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, useId, ref, watch } from 'vue';
import layout from '../../assets/duel-ui/layout.json';
const props = defineProps<{ sprite: string; tint?: number[]; simple?: boolean }>();
const filterId = 'source-sprite-' + useId().replaceAll(':', '-');
const root = ref<HTMLElement>(), failed = ref(false);
watch(() => props.sprite, () => { failed.value = false; });
const texture = computed(() => !failed.value && Object.hasOwn(layout.textures, props.sprite)
  ? layout.textures[props.sprite as keyof typeof layout.textures] : undefined);
function imageError(event: Event) {
  if (root.value?.contains(event.currentTarget as Node)) failed.value = true;
}
const grid = computed(() => {
  if (props.simple || !texture.value) return { gridTemplateColumns: '1fr', gridTemplateRows: '1fr' };
  const b = texture.value.border;
  return {
    gridTemplateColumns: `calc(${b.x}px * var(--u)) minmax(0, 1fr) calc(${b.z}px * var(--u))`,
    gridTemplateRows: `calc(${b.w}px * var(--u)) minmax(0, 1fr) calc(${b.y}px * var(--u))`,
  };
});
const parts = computed(() => {
  if (!texture.value) return [];
  const { width: w, height: h, border: b } = texture.value;
  if (props.simple) return [`0 0 ${w} ${h}`];
  // Unity's zero-width center UV samples the boundary between texels. The
  // shipped sprites have identical adjacent center columns, so a one-pixel
  // strip centered at that UV reproduces the same bilinear sample in SVG.
  const xs = [
    [0, b.x],
    [b.x, w - b.x - b.z],
    [w - b.z, b.z],
  ];
  const ys = [
    [0, b.w],
    [b.w, h - b.w - b.y],
    [h - b.y, b.y],
  ];
  return ys.flatMap(([y, height]) =>
    xs.map(([x, width]) => `${width ? x : x - 0.5} ${height ? y : y - 0.5} ${width || 1} ${height || 1}`),
  );
});
const matrix = computed(() => {
  const c = props.tint ?? [1, 1, 1, 1];
  return `${c[0]} 0 0 0 0 0 ${c[1]} 0 0 0 0 0 ${c[2]} 0 0 0 0 0 ${c[3] ?? 1} 0`;
});
</script>
<style scoped>
.source-ui-sprite {
  position: absolute;
  inset: 0;
  display: grid;
  pointer-events: none;
}
.source-ui-sprite > svg {
  display: block;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.source-ui-sprite > .source-tint-definition {
  position: absolute;
  width: 0;
  height: 0;
}
</style>
