<template><span ref="box" class="source-log-text"><span ref="content" :style="{ fontSize: `${size}px` }">{{ display }}</span></span></template>
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
const props = withDefaults(defineProps<{ text: string | number; maximum?: number; minimum?: number }>(), { maximum: 20, minimum: 1 });
const display = computed(() => typeof props.text === 'number'
  ? Number.isFinite(props.text) ? props.text : '—'
  : props.text?.trim() ? props.text : '—');
const box = ref<HTMLElement>(), content = ref<HTMLElement>(), size = ref(props.maximum);
let observer: ResizeObserver | undefined, disposed = false;
async function fit() {
  await nextTick();
  const outer = box.value, inner = content.value;
  if (!outer || !inner || disposed || !outer.clientHeight || !outer.clientWidth) return;
  let value = props.maximum;
  inner.style.fontSize = `${value}px`;
  while (value > props.minimum && (inner.scrollHeight > outer.clientHeight + .5 || inner.scrollWidth > outer.clientWidth + .5)) {
    value--; inner.style.fontSize = `${value}px`;
  }
  size.value = value;
}
onMounted(() => {
  observer = new ResizeObserver(fit);
  if (box.value) observer.observe(box.value);
  void document.fonts.ready.then(fit);
  void fit();
});
watch(() => [props.text, props.maximum, props.minimum], fit);
onBeforeUnmount(() => { disposed = true; observer?.disconnect(); });
</script>
<style scoped>
.source-log-text { display: flex; min-width: 0; overflow: hidden; }
.source-log-text > span { display: block; min-width: 0; width: 100%; overflow-wrap: anywhere; line-height: normal; }
</style>
