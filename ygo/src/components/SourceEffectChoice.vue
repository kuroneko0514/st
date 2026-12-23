<template>
  <button
    type="button"
    class="source-effect-choice"
    @click="choose"
    @keydown="navigate"
    @pointerenter="play('Highlighted')"
    @pointerleave="play('Normal')"
    @pointerdown="play('Pressed')"
    @pointercancel="play('Normal')"
    @pointerup="play('Highlighted')"
    @focus="play('Highlighted')"
    @blur="play('Normal')"
  >
    <SourceUISprite class="source-effect-base" :sprite="layout.nodes.PopupSelectionItem.sprite" />
    <span ref="overlay" class="source-effect-over"><SourceUISprite :sprite="sprite" /></span>
    <span class="source-effect-label"><slot /></span>
  </button>
</template>
<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue';
import { gsap } from 'gsap';
import layout from '../../assets/duel-ui/layout.json';
import SourceUISprite from './SourceUISprite.vue';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
const emit = defineEmits<{ choose: [] }>();
const sprite = ref(layout.effectButton.Normal.sprite);
const overlay = ref<HTMLElement | null>(null);
let animation: gsap.core.Timeline | undefined;
function play(state: keyof typeof layout.effectButton) {
  animation?.kill();
  const clip = layout.effectButton[state];
  sprite.value = clip.sprite;
  if (!overlay.value) return;
  gsap.set(overlay.value, { opacity: clip.alpha[0].value });
  animation = gsap.timeline({ repeat: clip.loop && clip.alpha.length > 1 ? -1 : 0 });
  // These original Animator keys have zero tangents: smoothstep is their
  // exact cubic Hermite interpolation, including the authored hold segments.
  for (let i = 1; i < clip.alpha.length; i++) {
    const key = clip.alpha[i],
      previous = clip.alpha[i - 1];
    animation.to(overlay.value, {
      opacity: key.value,
      duration: key.time - previous.time,
      ease: (u: number) => u * u * (3 - 2 * u),
    });
  }
}
function choose(event: MouseEvent) {
  if (event.detail > 1 || (event.currentTarget as HTMLButtonElement | null)?.matches(':disabled')) return;
  void fieldSoundPlayer.playSound('SE_MENU_DECIDE');
  emit('choose');
}
onBeforeUnmount(() => animation?.kill());
function navigate(event: KeyboardEvent) {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const button = event.currentTarget as HTMLElement,
    buttons = Array.from(button.parentElement!.querySelectorAll<HTMLButtonElement>('.source-effect-choice:not(:disabled)'));
  buttons[
    Math.max(
      0,
      Math.min(buttons.length - 1, buttons.indexOf(button as HTMLButtonElement) + (event.key === 'ArrowUp' ? -1 : 1)),
    )
  ]?.focus();
}
</script>
<style scoped>
.source-effect-choice {
  position: relative;
  display: block !important;
  flex: 0 0 auto;
  width: calc(750px * var(--u)) !important;
  max-width: 94%;
  height: calc(74px * var(--u));
  min-height: 0 !important;
  margin: 0 auto calc(16px * var(--u));
  padding: 0 !important;
  border: 0 !important;
  background: none !important;
  color: white;
  font: inherit;
  font-size: calc(23px * var(--u));
  cursor: pointer;
}
.source-effect-base,
.source-effect-over {
  position: absolute;
  inset: 0;
  background-size: 100% 100%;
  pointer-events: none;
}
.source-effect-over {
  opacity: 1;
}
.source-effect-choice:hover,
.source-effect-choice:focus,
.source-effect-choice:active {
  filter: none !important;
  outline: none;
}
.source-effect-label {
  position: relative;
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0 calc(30px * var(--u));
  box-sizing: border-box;
}
.source-effect-choice:focus-visible { outline: 2px solid #d5f687; }
@media (max-width: 760px), (max-height: 520px), (pointer: coarse) {
  .source-effect-choice { height: auto; min-height: 40px !important; font-size: max(14px, calc(23px * var(--u))); }
  .source-effect-label { min-height: 40px; padding-block: 6px; white-space: normal; overflow-wrap: anywhere; }
}
</style>
