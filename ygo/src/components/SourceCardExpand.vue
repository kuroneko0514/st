<template>
  <div ref="dialog" class="source-card-expand" role="dialog" aria-modal="true" :aria-label="model.name + ' 展开大图'"
    tabindex="-1" :style="rootStyle" :data-code="model.code" :data-expanded="expanded" :data-shifting="shifting"
    :data-closing="closing" :data-zoom-scale="model.zoomScale" :data-zoom-y="model.zoomY"
    @pointerdown.stop="pointerDown" @pointerup.stop @mousedown.stop @mouseup.stop @click.stop @dblclick.stop
    @contextmenu.prevent.stop @wheel.prevent.stop>
    <div class="expand-background" :style="{ opacity: opacity.background, transform: 'translateZ(' + -cardExpandLayout.projection.popupZ * unitValue + 'px)' }"
      data-source-node="BG" @click.stop="act('background')">
      <img class="expand-background-image" :src="resourceImageURL(expandURL(cardExpandLayout.nodes.BG.sprite!))" alt="" aria-hidden="true" />
      <div v-if="gamepad" class="expand-shortcut" data-source-node="BG/ShortCut">
        <img :src="resourceImageURL(expandURL(cardExpandLayout.icons[gamepad]))" alt="左扳机" />
        <span>{{ expanded ? '缩小' : '扩大' }}</span>
      </div>
    </div>
    <button ref="image" type="button" class="expand-card" :style="cardStyle" :aria-label="expanded ? '缩小卡图' : '扩大卡图'"
      :aria-pressed="expanded" data-source-node="ImageCard" @click.stop="toggleZoom">
      <SourceCardPicture :code="model.code" :name="model.name" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { computed, inject, type Ref, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { gsap } from 'gsap';
import type { NativeCard } from '../core/duel/NativeDuelClient';
import type { Card } from '../core/deck/DeckEditorModel';
import { SourceCardInfoAudio } from '../core/audio/SourceCardInfoAudio';
import SourceCardPicture from './SourceCardPicture.vue';
import { cardExpandLayout, expandURL, sourceCardExpand, sourceExpandAction, sourceExpandMotion,
  sourceExpandPerspective, sourceExpandTransform, type SourceExpandAction, type SourceExpandGamepad } from '../core/duel/SourceCardExpand';
const props = defineProps<{ card: NativeCard; viewer?: number; origin?: Card; unit?: number; rushStyle?: boolean; gamepad?: SourceExpandGamepad }>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLElement | null>(null), image = ref<HTMLButtonElement | null>(null);
const expanded = ref(false), shifting = ref(true), closing = ref(false), viewportUnit = ref(1);
const inheritedViewer = inject<Readonly<Ref<number>>>('mdpro3-viewer');
// Preserve the print and zoom branch captured on open, but recheck visibility on seat/position changes.
const print = { ...props.card };
const model = computed(() => {
  const { controller, location, position, code } = props.card;
  return sourceCardExpand({ ...print, controller, location, position, code: Number.isSafeInteger(code) && code > 0 ? print.code : 0 },
    props.origin, props.rushStyle, props.viewer ?? inheritedViewer?.value ?? 0);
});
const unitValue = computed(() => props.unit ?? viewportUnit.value);
const pose = reactive({ scale: 1.3, y: 0, z: cardExpandLayout.nodes.ImageCard.localPosition.z, rx: 8, ry: 12, rz: 2 });
const opacity = reactive({ background: 0.3, image: 0.3 });
const rootStyle = computed(() => ({ '--expand-u': unitValue.value, perspective: sourceExpandPerspective(unitValue.value) + 'px' }));
const cardStyle = computed(() => ({ width: cardExpandLayout.nodes.ImageCard.size.x * unitValue.value + 'px',
  height: cardExpandLayout.nodes.ImageCard.size.y * unitValue.value + 'px', transform: sourceExpandTransform(pose, unitValue.value), opacity: opacity.image }));
const audio = new SourceCardInfoAudio('expand');
const motion = sourceExpandMotion;
let previousFocus: HTMLElement | null = null, timeline: gsap.core.Timeline | null = null;
function act(action: SourceExpandAction) {
  const next = sourceExpandAction(expanded.value, shifting.value, action);
  if (!next || !dialog.value) return;
  shifting.value = true;
  timeline?.kill();
  if (next === 'close') {
    closing.value = true; void audio.hide();
    timeline = gsap.timeline({ onComplete: () => emit('close') })
      .to(opacity, { background: 0, duration: motion.hide.background, ease: motion.defaultEase }, 0)
      .to(opacity, { image: 0, duration: motion.hide.fade, ease: motion.defaultEase }, motion.hide.fadeDelay)
      .to(pose, { scale: motion.hide.toScale, rx: motion.hide.rotationTo[0], ry: motion.hide.rotationTo[1], rz: motion.hide.rotationTo[2],
        duration: motion.hide.transform, ease: motion.hide.ease }, 0);
    return;
  }
  expanded.value = next === 'in'; void audio.zoom(expanded.value);
  const sign = expanded.value ? 1 : -1;
  timeline = gsap.timeline({ onComplete: () => { shifting.value = false; } })
    .to(pose, { scale: expanded.value ? model.value.zoomScale : 1.5, y: expanded.value ? model.value.zoomY : 0,
      duration: motion.zoom.transform, ease: motion.zoom.ease }, 0)
    .to(pose, { rx: motion.zoom.rotation[0] * sign, ry: motion.zoom.rotation[1] * sign, rz: motion.zoom.rotation[2] * sign,
      duration: motion.zoom.tilt, ease: motion.defaultEase }, 0)
    .to(pose, { rx: 0, ry: 0, rz: 0, duration: motion.zoom.restore, ease: motion.defaultEase }, motion.zoom.tilt);
}
const close = () => act('background'), cancel = () => act('cancel'), toggleZoom = () => act('zoom');
function pointerDown(event: PointerEvent) { if (event.button === 2) { event.preventDefault(); cancel(); } }
function blockKey(event: KeyboardEvent) {
  event.stopImmediatePropagation();
  if (event.key === 'Escape') { event.preventDefault(); if (event.type === 'keydown' && !event.repeat) cancel(); }
  if (event.key === 'Tab') { event.preventDefault(); image.value?.focus({ preventScroll: true }); }
  // Retain the native button's Enter/Space activation; no source LeftTrigger keyboard binding exists.
}
function retainFocus(event: FocusEvent) {
  if (!dialog.value?.contains(event.target as Node)) image.value?.focus({ preventScroll: true });
}
function resize() { viewportUnit.value = Math.min(window.innerWidth / 1920, window.innerHeight / 1080); }
onMounted(() => {
  previousFocus = document.activeElement as HTMLElement | null;
  resize(); image.value?.focus({ preventScroll: true }); void audio.show();
  window.addEventListener('keydown', blockKey, true); window.addEventListener('keyup', blockKey, true);
  window.addEventListener('resize', resize); document.addEventListener('focusin', retainFocus, true);
  timeline = gsap.timeline({ onComplete: () => { shifting.value = false; } })
    .to(opacity, { background: 1, image: 1, duration: motion.show.fade, ease: motion.defaultEase }, 0)
    .to(pose, { scale: motion.show.toScale, duration: motion.show.scale, ease: motion.show.ease }, 0)
    .to(pose, { rx: 0, ry: 0, rz: 0, duration: motion.show.rotation, ease: motion.show.ease }, 0);
});
onBeforeUnmount(() => {
  timeline?.kill(); audio.dispose();
  window.removeEventListener('keydown', blockKey, true); window.removeEventListener('keyup', blockKey, true);
  window.removeEventListener('resize', resize); document.removeEventListener('focusin', retainFocus, true);
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
});
defineExpose({ close, cancel, toggleZoom });
</script>

<style scoped>
@font-face { font-family: CardExpandHan; src: url('mdpro3-asset:card-expand/Fonts/SourceHanSansSC-Medium.otf'); }
.source-card-expand { position: absolute; inset: 0; z-index: 300; isolation: isolate; pointer-events: auto; outline: none; overflow: hidden; perspective-origin: center; }
.expand-background { position: absolute; inset: 0; }
.expand-background-image { position: absolute; inset: 0; width: 100%; height: 100%; filter: brightness(0); opacity: 0.8; pointer-events: none; }
.expand-card { position: absolute; left: 50%; top: 50%; margin: 0; padding: 0; border: 0; background: transparent; transform-origin: center; cursor: pointer; }
.expand-card:focus { outline: none; }
.expand-shortcut { position: absolute; left: calc(24px * var(--expand-u)); right: calc(24px * var(--expand-u)); bottom: calc(8px * var(--expand-u)); height: calc(48px * var(--expand-u)); display: flex; align-items: center; justify-content: flex-end; gap: calc(8px * var(--expand-u)); color: white; font: calc(32px * var(--expand-u)) CardExpandHan; pointer-events: none; }
.expand-shortcut img { width: calc(48px * var(--expand-u)); height: calc(48px * var(--expand-u)); }
</style>
