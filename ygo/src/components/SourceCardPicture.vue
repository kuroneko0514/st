<template>
  <img v-if="url && !failed" :key="url" ref="image" :src="resourceImageURL(url)" :alt="label"
    class="source-card-picture" :class="{ 'source-card-back': facedown }" @error="imageError" />
  <span v-else class="card-picture-placeholder">{{ label }}</span>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, ref, watch } from 'vue';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
const props = defineProps<{ code: number; name: string; facedown?: boolean }>();
const url = ref(''), failed = ref(false), image = ref<HTMLImageElement>();
const known = computed(() => Number.isSafeInteger(props.code) && props.code > 0 && !props.facedown);
const label = computed(() => known.value ? props.name?.trim() || `卡片 ${props.code}` : '未知卡片');
function imageError(event: Event) {
  if (event.currentTarget === image.value) failed.value = true;
}
watch(
  [() => props.code, () => props.facedown],
  async ([code, facedown], _, onCleanup) => {
    let current = true;
    onCleanup(() => { current = false; });
    failed.value = false;
    url.value = facedown ? assetURL('cards/shared/4f/4f11063e4fe0bd0f85483b345ea7bd50d130489dab07afae43c5681b8a2462be.png') : '';
    if (!known.value) return;
    try {
      const face = await nativeCardFaces.get({ code });
      if (current) url.value = face;
    } catch (error) {
      if (current) console.warn('[SourceCardPicture]', error);
    }
  },
  { immediate: true },
);
</script>
<style scoped>
.source-card-picture {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform: scaleY(-1);
}
.source-card-back {
  transform: none;
}
.card-picture-placeholder {
  display: grid;
  min-width: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  place-items: center;
  width: 100%;
  height: 100%;
  background: #151a22;
  color: white;
  font-size: 12px;
}
</style>
