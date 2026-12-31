<template>
  <section class="source-duel-log" :class="{ showing, mobile }" :style="panelStyle" :aria-hidden="!showing" :inert="!showing || undefined" aria-label="决斗日志">
    <button v-if="mobile" class="source-log-backdrop" type="button" aria-label="关闭日志" @click="emit('close')" />
    <div class="source-log-window">
      <span class="source-log-window-frame" /><span class="source-log-window-line" />
      <div ref="viewport" class="source-log-viewport" @scroll="refresh" @wheel.passive="tween?.kill()" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="cancelDrag" @lostpointercapture="cancelDrag" @click.capture="captureClick">
        <div :style="{ height: `${layout.height * rowScale}px`, position: 'relative' }">
          <div class="source-log-content" :style="{ width: `${rowWidth}px`, transform: `scale(${rowScale})` }">
            <div v-for="item in visibleItems" :key="viewer + '/' + item.key" class="source-log-slot" :style="{ top: `${item.top}px`, height: `${item.height}px` }">
              <SourceDuelLogRow :row="item.row" :index="item.index" :viewer="viewer" :plain-avatar="plainAvatar" :avatar-frame="avatarFrame"
                @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
            </div>
          </div>
        </div>
      </div>
      <div class="source-log-scrollbar" :style="{ opacity: canScroll ? 1 : 0, pointerEvents: canScroll ? 'auto' : 'none' }" @pointerdown="scrollTrack">
        <span class="source-log-scroll-handle" :style="handleStyle" @pointerdown.stop="startHandle" @lostpointercapture="endHandle" />
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { gsap } from 'gsap';
import SourceDuelLogRow from './SourceDuelLogRow.vue';
import type { SourceDuelLogEntry } from '../core/duel/SourceDuelLog';
import { sourceDuelLogPresentation, type SourceDuelLogPresentationRow } from '../core/duel/SourceDuelLogPresentation';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
const props = withDefaults(defineProps<{ entries: SourceDuelLogEntry[]; viewer: number; unit: number; showing: boolean; plainAvatar?: boolean; avatarFrame?: string; mobile?: boolean }>(), { mobile: false });
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: []; close: [] }>();
const viewport = ref<HTMLElement>(), scrollTop = ref(0), viewportHeight = ref(0), dragged = ref(false);
let observer: ResizeObserver | undefined, tween: gsap.core.Tween | undefined;
let drag: { y: number; top: number; pointer: number; moved: boolean } | undefined, ignoreClick = false;
let ignoreTimer: ReturnType<typeof setTimeout> | undefined;
let handleDrag: { element: HTMLElement; pointer: number; y: number; top: number; range: number; travel: number } | undefined;
const rowScale = computed(() => props.unit * (props.mobile ? 1.5 : 1));
const rowWidth = computed(() => props.mobile ? 433.5 : 311);
const panelStyle = computed(() => ({ '--log-unit': props.unit, '--log-hide': `${(props.mobile ? 678 : 350) * props.unit}px` }));
function rowHeight(row: SourceDuelLogPresentationRow) {
  if (row.kind === 'counter') return 120;
  if (row.kind === 'attack') return 95;
  if (row.kind === 'card') return row.code > 0 ? 120 : 95;
  if (row.kind === 'turn') return 160;
  if (row.kind === 'lp') return 95;
  if (row.kind === 'opening') { const count = Math.ceil(row.cards.length / 5); return Math.max(148, 70.5 + count * 71 + (count - 1) * 6 + 8); }
  return row.kind === 'text' && row.boxed ? 36 : row.kind === 'chain' && row.card ? 34 : 30;
}
const layout = computed(() => {
  let height = 0;
  const items = props.entries.flatMap((entry: SourceDuelLogEntry) => sourceDuelLogPresentation(entry, props.viewer).rows.map((row, i) => {
    const item = { key: `${entry.index}-${i}`, index: entry.index, row, top: height, height: rowHeight(row) };
    height += item.height; return item;
  }));
  return { items, height };
});
const maxScroll = computed(() => Math.max(0, layout.value.height * rowScale.value - viewportHeight.value));
const canScroll = computed(() => maxScroll.value > 0);
const handleHeight = computed(() => Math.min(1, viewportHeight.value / Math.max(1, layout.value.height * rowScale.value)));
const handleStyle = computed(() => ({ height: `${handleHeight.value * 100}%`, top: `${(1 - handleHeight.value) * (maxScroll.value ? scrollTop.value / maxScroll.value : 0) * 100}%` }));
function refresh() {
  if (!viewport.value) return;
  scrollTop.value = viewport.value.scrollTop; viewportHeight.value = viewport.value.clientHeight;
  dragged.value = maxScroll.value > 0 && (maxScroll.value - scrollTop.value) / maxScroll.value > .02;
}
const visibleItems = computed(() => {
  if (!props.showing) return [];
  const items = layout.value.items;
  const start = scrollTop.value / rowScale.value - 180;
  const end = (scrollTop.value + viewportHeight.value) / rowScale.value + 180;
  let lo = 0, hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (items[mid].top + items[mid].height <= start) lo = mid + 1;
    else hi = mid;
  }
  hi = lo;
  while (hi < items.length && items[hi].top < end) hi++;
  return items.slice(lo, hi);
});
async function snapToLatest(animate = false) {
  await nextTick();
  if (!viewport.value || !props.showing) return;
  dragged.value = false; tween?.kill();
  if (animate) tween = gsap.to(viewport.value, { scrollTop: maxScroll.value, duration: .1, ease: 'power1.out', onUpdate: refresh });
  else { viewport.value.scrollTop = maxScroll.value; refresh(); }
}
watch(() => props.showing, showing => { dragged.value = false; tween?.kill(); if (showing) void snapToLatest(); else { cancelDrag(); endHandle(); } });
watch(() => [layout.value.height, props.viewer, rowScale.value], () => { if (!dragged.value) void snapToLatest(true); }, { flush: 'pre' });
function startDrag(event: PointerEvent) {
  tween?.kill();
  if (drag || event.pointerType !== 'mouse' || event.button !== 0) return;
  drag = { y: event.clientY, top: viewport.value!.scrollTop, pointer: event.pointerId, moved: false };
}
function moveDrag(event: PointerEvent) {
  if (!drag || drag.pointer !== event.pointerId) return;
  if (!drag.moved && Math.abs(event.clientY - drag.y) < 5) return;
  if (!(event.buttons & 1)) { cancelDrag(event); return; }
  if (!drag.moved) viewport.value!.setPointerCapture(event.pointerId);
  drag.moved = true; ignoreClick = true;
  viewport.value!.scrollTop = drag.top + drag.y - event.clientY; refresh(); event.preventDefault();
}
function cancelDrag(event?: PointerEvent) {
  if (event && drag?.pointer !== event.pointerId) return;
  const previous = drag;
  drag = undefined;
  if (previous && viewport.value?.hasPointerCapture(previous.pointer)) viewport.value.releasePointerCapture(previous.pointer);
  clearTimeout(ignoreTimer);
  ignoreClick = false;
}
function endDrag(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return;
  const moved = drag.moved;
  cancelDrag(event);
  if (moved) {
    ignoreClick = true;
    ignoreTimer = setTimeout(() => { ignoreClick = false; }, 0);
  }
}
function captureClick(event: MouseEvent) { if (ignoreClick) { ignoreClick = false; event.preventDefault(); event.stopPropagation(); } }
function scrollTrack(event: PointerEvent) {
  if (!props.showing || event.button !== 0 || !viewport.value) return;
  const track = event.currentTarget as HTMLElement, rect = track.getBoundingClientRect();
  tween?.kill(); viewport.value!.scrollTop = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) * maxScroll.value; refresh();
}
function startHandle(event: PointerEvent) {
  if (!props.showing || handleDrag || event.button !== 0 || !viewport.value) return;
  event.preventDefault(); tween?.kill();
  const element = event.currentTarget as HTMLElement, track = element.parentElement!;
  element.setPointerCapture(event.pointerId);
  handleDrag = { element, pointer: event.pointerId, y: event.clientY, top: viewport.value.scrollTop,
    range: maxScroll.value, travel: track.clientHeight * (1 - handleHeight.value) };
  window.addEventListener('pointermove', moveHandle);
  window.addEventListener('pointerup', endHandle);
  window.addEventListener('pointercancel', endHandle);
}
function moveHandle(event: PointerEvent) {
  if (!handleDrag || event.pointerId !== handleDrag.pointer || handleDrag.travel <= 0 || !viewport.value) return;
  viewport.value.scrollTop = handleDrag.top + (event.clientY - handleDrag.y) / handleDrag.travel * handleDrag.range; refresh();
}
function endHandle(event?: PointerEvent) {
  const previous = handleDrag;
  if (!previous || (event && previous.pointer !== event.pointerId)) return;
  handleDrag = undefined;
  window.removeEventListener('pointermove', moveHandle);
  window.removeEventListener('pointerup', endHandle);
  window.removeEventListener('pointercancel', endHandle);
  if (previous.element.hasPointerCapture(previous.pointer)) previous.element.releasePointerCapture(previous.pointer);
}
onMounted(() => {
  observer = new ResizeObserver(() => { const follow = !dragged.value; refresh(); if (follow) void snapToLatest(); });
  if (viewport.value) observer.observe(viewport.value);
  refresh(); if (props.showing) void snapToLatest();
});
onBeforeUnmount(() => { observer?.disconnect(); tween?.kill(); cancelDrag(); endHandle(); });
defineExpose({ snapToLatest });
</script>
<style scoped>
@font-face { font-family: SourceLogHan; src: url('mdpro3-asset:duel-ui/Fonts/SourceHanSansSC-Medium.otf'); }
@font-face { font-family: SourceLogFOT; src: url('mdpro3-asset:duel-ui/Fonts/FOT-KafuTechnoStd-H.otf'); }
.source-duel-log { position: absolute; inset: 0; pointer-events: none; z-index: 75; color: white; font-family: SourceLogHan, sans-serif; text-align: left; }
.source-log-window { position: absolute; width: calc(326px * var(--log-unit)); top: calc(140px * var(--log-unit)); bottom: calc(107px * var(--log-unit)); right: calc(24px * var(--log-unit)); background: url('mdpro3-asset:duel-log/GUI_Global_Window_Base.png') 0 0 / 100% 100%; opacity: 0; transform: translateX(var(--log-hide)); transition: opacity .15s cubic-bezier(.25,.46,.45,.94), transform .15s cubic-bezier(.25,.46,.45,.94); }
.showing .source-log-window { opacity: 1; transform: translateX(0); pointer-events: auto; }
.source-log-window-frame { position: absolute; inset: calc(-28px * var(--log-unit)); border: calc(49px * var(--log-unit)) solid transparent; border-image: url('mdpro3-asset:duel-log/GUI_Global_Window_Frame.png') 49 fill / calc(49px * var(--log-unit)); pointer-events: none; }
.source-log-window-line { position: absolute; inset: 0; background: url('mdpro3-asset:duel-log/GUI_Global_Window_Line.png') 0 0 / 100% 100%; pointer-events: none; }
.source-log-viewport { position: absolute; inset: 0 calc(15px * var(--log-unit)) 0 0; overflow-y: scroll; overflow-x: hidden; scrollbar-width: none; touch-action: pan-y; overscroll-behavior: contain; }
.source-log-viewport::-webkit-scrollbar { display: none; }
.source-log-content { position: absolute; left: 0; top: 0; transform-origin: left top; }
.source-log-slot { position: absolute; left: 0; width: 100%; }
.source-log-scrollbar { touch-action: none; position: absolute; right: 0; top: calc(4px * var(--log-unit)); bottom: calc(4px * var(--log-unit)); width: calc(18px * var(--log-unit)); }
.source-log-scrollbar::before { content: ''; position: absolute; inset: 0; border: calc(7px * var(--log-unit)) solid transparent; border-image: url('mdpro3-asset:duel-log/GUI_CommonScrollBar.png') 8 7 fill / calc(8px * var(--log-unit)) calc(7px * var(--log-unit)); opacity: .2; filter: brightness(.4); pointer-events: none; }
.source-log-scroll-handle { position: absolute; left: calc(4.5px * var(--log-unit)); width: calc(7px * var(--log-unit)); box-sizing: border-box; border: calc(2px * var(--log-unit)) solid transparent; border-image: url('mdpro3-asset:duel-log/GUI_CommonScrollBar.png') 8 7 fill / calc(8px * var(--log-unit)) calc(3.5px * var(--log-unit)); cursor: ns-resize; filter: brightness(.85882354); }
.source-log-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: black; opacity: 0; transition: opacity .15s ease-out; pointer-events: none; }
.showing .source-log-backdrop { opacity: .5; pointer-events: auto; }
.mobile .source-log-window { width: min(calc(100% - 32px), calc(678px * var(--log-unit))); top: 0; bottom: 0; right: 0; }
.mobile .source-log-window-frame { top: calc(-28px * var(--log-unit)); bottom: calc(-23px * var(--log-unit)); }
.mobile .source-log-viewport { inset: calc(4px * var(--log-unit)); }
.mobile .source-log-scrollbar { width: calc(24px * var(--log-unit)); }
.mobile .source-log-scroll-handle { left: calc(4px * var(--log-unit)); width: calc(14px * var(--log-unit)); border-image-width: calc(8px * var(--log-unit)) calc(7px * var(--log-unit)); }
</style>
