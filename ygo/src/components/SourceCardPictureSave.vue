<template>
  <div class="source-card-picture-save" :style="rootStyle" :data-code="card.code" :data-busy="busy" :data-source-node="cardPictureSaveArea">
    <div class="picture-save-control" :style="buttonStyle">
    <button ref="button" type="button" class="picture-save-button" :disabled="blocked" :aria-busy="busy" :aria-describedby="statusId"
      @keydown.enter="if ($event.repeat) $event.preventDefault();" @click.stop="save" @dblclick.stop.prevent @pointerenter="highlight = true" @pointerleave="highlight = false"
      @focus="highlight = true" @blur="highlight = false">
      <SaveSprite class="save-out" :node="cardPictureSaveButton + '/Out'" :style="{ opacity: active ? 0 : 1 }" />
      <span ref="hover" class="save-decoration" :style="{ ...rect('/Hover'), opacity: 0 }">
        <SaveSprite :node="cardPictureSaveButton + '/Hover/Base'" />
      </span>
      <span class="save-label" :style="labelStyle">{{ label.text!.value }}</span>
      <span class="save-decoration" :style="rect('/SelectCursor')">
        <span ref="cursor" class="save-decoration" :style="{ ...rect('/SelectCursor/Offset'), opacity: 0 }">
          <SaveSprite :node="cardPictureSaveButton + '/SelectCursor/Offset/Cursor'" />
          <span ref="corner" class="save-decoration" :style="rect('/SelectCursor/Offset/Corner')">
            <SaveSprite :node="cardPictureSaveButton + '/SelectCursor/Offset/Corner'" fill />
          </span>
        </span>
      </span>
    </button>
    <span :id="statusId" class="save-status" :class="{ 'save-error': failed }" role="status" aria-live="polite">{{ status }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { assetStyles } from "../core/resources/ResourceConfig";

import { computed, defineComponent, h, onBeforeUnmount, ref, useId, watch, type CSSProperties } from 'vue';
import { gsap } from 'gsap';
import type { NativeCard } from '../core/duel/NativeDuelClient';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import { cardPictureSaveArea, cardPictureSaveButton, cardPictureSaveLayout, cardPictureSaveRect, SourceCardPictureSave,
  type SourceCardPictureSaveOptions, type SourceCardPictureSaveReceipt, type SourceCardPictureSaveTexture } from '../core/duel/SourceCardPictureSave';
const props = defineProps<{ card: NativeCard; unit?: number; disabled?: boolean; options?: SourceCardPictureSaveOptions;
  currentTexture?: () => SourceCardPictureSaveTexture | null }>();
const emit = defineEmits<{ status: [message: string]; error: [error: Error]; initiated: [receipt: SourceCardPictureSaveReceipt] }>();
const saver = new SourceCardPictureSave(), busy = ref(false), status = ref(''), failed = ref(false), highlight = ref(false);
const button = ref<HTMLButtonElement | null>(null), hover = ref<HTMLElement | null>(null), cursor = ref<HTMLElement | null>(null), corner = ref<HTMLElement | null>(null);
const statusId = 'card-picture-save-' + useId().replaceAll(':', '-');
const unitValue = computed(() => props.unit ?? 1), px = (v: number) => `${v * unitValue.value}px`;
const label = cardPictureSaveLayout.nodes[cardPictureSaveButton + '/#Text_ButtonLTitle'];
const node = cardPictureSaveLayout.nodes[cardPictureSaveButton];
const area = cardPictureSaveLayout.nodes[cardPictureSaveArea];
const blocked = computed(() => busy.value || props.disabled || !Number.isSafeInteger(props.card.code) || props.card.code <= 0);
const active = computed(() => highlight.value && !blocked.value);
const rootStyle = computed(() => ({ ...cardPictureSaveRect(cardPictureSaveArea, unitValue.value), '--save-u': unitValue.value,
  padding: [area.layout!.m_Padding.m_Top, area.layout!.m_Padding.m_Right, area.layout!.m_Padding.m_Bottom, area.layout!.m_Padding.m_Left].map(px).join(' '),
  gap: px(area.layout!.m_Spacing) }));
const buttonStyle = computed(() => ({ width: px(node.size.x), height: px(node.size.y) }));
const labelStyle = computed(() => ({ fontSize: px(label.text!.size), color: `rgb(${label.color!.r * 255} ${label.color!.g * 255} ${label.color!.b * 255})` }));
const rect = (path: string) => cardPictureSaveRect(cardPictureSaveButton + path, unitValue.value);
const SaveSprite = defineComponent({
  props: { node: { type: String, required: true }, fill: Boolean },
  setup(p) {
    return () => {
      const n = cardPictureSaveLayout.nodes[p.node], file = n.sprite;
      if (!file) return null;
      const b = cardPictureSaveLayout.textures[file].border;
      const style: CSSProperties = { ...(p.fill ? { position: 'absolute', inset: 0 } : cardPictureSaveRect(p.node, unitValue.value)),
        boxSizing: 'border-box', opacity: n.color?.a ?? 1, borderStyle: 'solid', borderWidth: [b.w, b.z, b.y, b.x].map(px).join(' '),
        borderImageSource: assetStyles(`url("mdpro3-asset:card-picture-save/${file}")`), borderImageSlice: `${b.w} ${b.z} ${b.y} ${b.x} fill`, borderImageWidth: 1 };
      return h('span', { class: 'save-decoration', 'data-source-node': p.node, 'aria-hidden': 'true', style });
    };
  },
});
let revision = 0, disposed = false;
async function save(event?: MouseEvent) {
  if (disposed || blocked.value || (event?.detail ?? 0) > 1) return;
  const current = ++revision;
  busy.value = true; status.value = ''; failed.value = false;
  try {
    void fieldSoundPlayer.playSound('SE_MENU_DECIDE', 1, () => !disposed && current === revision);
    const receipt = await saver.save(props.card, { ...props.options,
      ...(props.currentTexture ? { currentTexture: props.currentTexture() } : {}) });
    if (!receipt || disposed || current !== revision) return;
    status.value = `已发起下载：${receipt.filename}`;
    emit('status', status.value); emit('initiated', receipt);
  } catch (cause) {
    if (disposed || current !== revision) return;
    const error = cause instanceof Error ? cause : Error('保存卡图失败，请重试。');
    failed.value = true; status.value = `保存卡图失败：${error.message}`;
    console.warn('[SourceCardPictureSave]', error); emit('error', error);
  } finally { if (current === revision) busy.value = false; }
}
watch([() => props.card.code, () => props.disabled], () => {
  revision++; saver.cancel(); busy.value = false; status.value = ''; failed.value = false;
}, { flush: 'sync' });
watch(active, value => {
  const targets = [hover.value, cursor.value, corner.value].filter((v): v is HTMLElement => !!v);
  gsap.killTweensOf(targets);
  for (const target of [hover.value, cursor.value]) if (target) {
    if (value) gsap.fromTo(target, { opacity: 1 }, { opacity: 0.2, duration: 1, ease: 'power1.inOut', repeat: -1, yoyo: true });
    else gsap.set(target, { opacity: 0 });
  }
  if (value && corner.value) gsap.fromTo(corner.value, { inset: px(-16), width: `calc(100% + ${px(32)})`, height: `calc(100% + ${px(32)})` },
    { inset: 0, width: '100%', height: '100%', duration: 0.2, ease: 'power3.out' });
}, { flush: 'post' });
onBeforeUnmount(() => {
  disposed = true; revision++; saver.dispose();
  gsap.killTweensOf([hover.value, cursor.value, corner.value].filter(Boolean));
});
defineExpose({ save });
</script>

<style scoped>
@font-face { font-family: CardPictureSaveHan; src: url('mdpro3-asset:card-picture-save/Fonts/SourceHanSansSC-Medium.otf'); }
.source-card-picture-save { display: flex; flex-direction: column; align-items: flex-start; box-sizing: border-box; pointer-events: auto; font-family: CardPictureSaveHan; }
.picture-save-control { position: relative; flex: 0 0 auto; }
.picture-save-button { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; outline: none; }
.picture-save-button:disabled { cursor: default; filter: brightness(0.4); }
.save-decoration { position: absolute; pointer-events: none; }
.save-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 0 calc(24px * var(--save-u)); white-space: nowrap; line-height: 1; pointer-events: none; }
.save-status { position: absolute; top: calc(100% + 8px * var(--save-u)); left: 0; width: 100%; color: white; font-size: calc(20px * var(--save-u)); text-align: center; overflow-wrap: anywhere; pointer-events: none; }
.picture-save-button:focus-visible { outline: 2px solid #ccff00; }
.save-error { color: #ff9b9b; max-height: min(6em, calc(100dvh - 48px)); overflow-y: auto; overscroll-behavior: contain; pointer-events: auto; }
</style>
