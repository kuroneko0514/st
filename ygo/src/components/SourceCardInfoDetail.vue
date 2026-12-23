<template>
  <div ref="dialog" class="source-card-info-detail" role="dialog" aria-modal="true" :aria-label="model.name + ' 完整情报'"
    tabindex="-1" :style="{ '--detail-u': unitValue, '--detail-gap': px(infoNode(infoStatus.slice(0, -1)).layout!.m_Spacing) }"
    :data-code="card.code" :data-closing="closing" :data-frame-colors="JSON.stringify(model.frameColors)"
    @pointerdown.stop="pointerDown" @pointerup.stop @mousedown.stop @mouseup.stop @click.stop="backgroundClick" @dblclick.stop @contextmenu.prevent.stop="close" @wheel.stop>
    <div ref="visual" class="info-visual">
    <InfoSprite node="BG" /><InfoSprite node="BG/FullScreenUIBg" />
    <div class="info-window" :style="infoRect('Window')">
      <div class="info-card-area" :style="infoRect('Window/CardArea')">
        <button ref="expandButton" type="button" class="info-expand-card" :style="infoRect('Window/CardArea/ImageCard')"
          aria-label="展开卡片大图" :disabled="closing" @click.stop="expand = true">
          <SourceCardPicture :code="card.code" :name="model.name" />
        </button>
      </div>
      <div class="info-status" :style="infoRect(infoStatus.slice(0, -1))">
        <section class="info-pane info-title" :style="{ height: px(minHeight('TitleArea')) }">
          <InfoSprite v-for="n in decorations('TitleArea')" :key="n" :node="n" />
          <div class="info-name-plate" :style="infoRect(infoStatus + 'TitleArea/PlateTitle')">
            <InfoSprite :node="infoStatus + 'TitleArea/PlateTitle'" fill :tint="model.frameColors[0]" />
            <div class="info-name" tabindex="0"><span :style="textStyle('TitleArea/PlateTitle/NameArea/Viewport/TextCardName')"
              :class="{ renamed: model.renamed }">{{ model.name }}</span></div>
            <img class="info-attribute" :src="resourceImageURL(icon(model.attribute))" alt="属性" />
          </div>
        </section>
        <section class="info-pane info-parameters" :style="{ height: px(topHeight + (model.monster ? bottomHeight : 0)) }">
          <InfoSprite v-for="n in decorations('ParamatorArea')" :key="n" :node="n" />
          <div class="info-top" :style="{ height: px(topHeight) }">
            <InfoSprite :node="infoStatus + 'ParamatorArea/ParamatorAreaTop/Base'" />
            <InfoSprite :node="infoStatus + 'ParamatorArea/ParamatorAreaTop/Base/TitleArea'" :tint="model.frameColors[0]" />
            <div class="info-top-left" :style="infoRect(infoTop.slice(0, -1))">
              <template v-if="model.monster">
                <div class="info-property" :style="propertySize(infoTop + model.levelIcon)">
                  <InfoSprite :node="infoTop + model.levelIcon" fill />
                  <span :style="infoRect(infoTop + model.levelIcon + '/' + model.levelIcon.replace('Icon', 'Text'))">{{ model.level }}</span>
                </div>
                <div v-if="model.pendulum" class="info-property" :style="propertySize(infoTop + 'IconPendulumScale')">
                  <InfoSprite :node="infoTop + 'IconPendulumScale'" fill />
                  <span :style="infoRect(infoTop + 'IconPendulumScale/TextPendulumScale')">{{ model.scale }}</span>
                </div>
                <div class="info-property" :style="propertySize(infoTop + 'RaceGroup')">
                  <InfoSprite :node="infoTop + 'RaceGroup/IconRace'" :sprite="cardInfoLayout.icons[model.raceIcon]" />
                </div>
                <div v-if="model.tuner" class="info-property" :style="propertySize(infoTop + 'TunerGroup')">
                  <InfoSprite :node="infoTop + 'TunerGroup/IconTuner'" />
                </div>
              </template>
              <div v-else class="info-spell" :style="propertySize(infoTop + 'SpellTrapType')">
                <img v-if="model.spellIcon" :src="resourceImageURL(icon(model.spellIcon))" alt="魔陷类型" />
                <span :style="textStyle('ParamatorArea/ParamatorAreaTop/TopLeftArea/SpellTrapType/TextSpellTrapType')">{{ model.spellText }}</span>
              </div>
            </div>
            <div v-if="!model.monster" class="info-pools"><img v-for="pool in model.pools" :key="pool" :src="resourceImageURL(poolIcon(pool))" :alt="pool" /><span class="info-gp" :style="propertySize(infoBottom + 'PoolGroup/IconGP')"><InfoSprite :node="infoBottom + 'PoolGroup/IconGP'" fill /><span :style="{ ...infoRect(infoBottom + 'PoolGroup/IconGP/TextGP'), color: model.gpColor }">{{ model.gp }}</span></span></div>
          </div>
          <div v-if="model.monster" class="info-bottom" :style="{ height: px(bottomHeight) }">
            <div class="info-bottom-left" :style="infoRect(infoBottom + 'BottomLeftArea')">
              <div v-for="stat in model.link ? ['Atk'] : ['Atk', 'Def']" :key="stat" class="info-property" :style="propertySize(infoBottom + 'BottomLeftArea/Icon' + stat)">
                <InfoSprite :node="infoBottom + 'BottomLeftArea/Icon' + stat" fill />
                <span :style="infoRect(infoBottom + 'BottomLeftArea/Icon' + stat + '/Text' + stat)">{{ stat === 'Atk' ? model.attack : model.defense }}</span>
              </div>
            </div>
            <div class="info-pools"><img v-for="pool in model.pools" :key="pool" :src="resourceImageURL(poolIcon(pool))" :alt="pool" /><span class="info-gp" :style="propertySize(infoBottom + 'PoolGroup/IconGP')"><InfoSprite :node="infoBottom + 'PoolGroup/IconGP'" fill /><span :style="{ ...infoRect(infoBottom + 'PoolGroup/IconGP/TextGP'), color: model.gpColor }">{{ model.gp }}</span></span></div>
          </div>
        </section>
        <section v-for="part in model.pendulum ? ['PendulumDescriptionArea', 'DescriptionArea'] : ['DescriptionArea']"
          :key="part" class="info-pane info-description" :class="{ 'info-pendulum': part === 'PendulumDescriptionArea' }"
          :style="part === 'PendulumDescriptionArea' ? { flex: '0 0 ' + px(minHeight(part)) } : { minHeight: px(minHeight(part)), flexBasis: px(infoNode(infoStatus + part).element!.m_PreferredHeight) }">
          <InfoSprite v-for="n in decorations(part)" :key="n" :node="n" />
          <div class="info-description-heading" :style="infoRect(infoStatus + part + '/TitleBase')">
            <InfoSprite :node="infoStatus + part + '/TitleBase/' + (part === 'PendulumDescriptionArea' ? 'PlatePendulumDescription' : 'PlateDescription')" :tint="model.frameColors[0]" />
            <span :style="infoRect(infoStatus + part + '/TitleBase/' + (part === 'PendulumDescriptionArea' ? '#TextPendulumDescriptionItem' : 'TextDescriptionItem'))">
              {{ part === 'PendulumDescriptionArea' ? infoNode(infoStatus + part + '/TitleBase/#TextPendulumDescriptionItem').text!.value : model.descriptionItem }}
            </span>
          </div>
          <div class="info-text-scroll" tabindex="0" :aria-label="part === 'PendulumDescriptionArea' ? '灵摆效果' : '卡片描述'" :style="infoRect(infoStatus + part + '/TextArea')">
            <div class="info-description-value" :style="textStyle(part + '/TextArea/Viewport/' + (part === 'PendulumDescriptionArea' ? 'TextPendulumDescriptionValue' : 'TextDescriptionValue'))">
              {{ part === 'PendulumDescriptionArea' ? model.pendulumDescription : model.description }}
            </div>
          </div>
        </section>
      </div>
      <SourceCardPictureSave :card="card" :unit="unitValue" :disabled="closing || expand" :current-texture="currentTexture" />
    </div>
    <button ref="back" type="button" class="info-back" :style="infoRect(backPath)" aria-label="返回" @click.stop="close">
      <InfoSprite :node="backPath" fill />
    </button>
    </div>
    <SourceCardExpand v-if="expand" :card="card" :origin="origin" :unit="unitValue" @close="expand = false" />
  </div>
</template>

<script setup lang="ts">
import { resourceImageURL, resourceCSSURL } from '../core/resources/ResourceMedia';

import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, useId, type PropType } from 'vue';
import { gsap } from 'gsap';
import type { NativeCard } from '../core/duel/NativeDuelClient';
import type { Card } from '../core/deck/DeckEditorModel';
import SourceCardPicture from './SourceCardPicture.vue';
import SourceCardExpand from './SourceCardExpand.vue';
import SourceCardPictureSave from './SourceCardPictureSave.vue';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import { SourceCardInfoAudio } from '../core/audio/SourceCardInfoAudio';
import { cardInfoLayout, infoBottom, infoNode, infoRect, infoStatus, infoTop, infoURL, sourceCardInfoDetail } from '../core/duel/SourceCardInfoDetail';
const props = defineProps<{ card: NativeCard; origin?: Card; unit?: number }>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLElement | null>(null), visual = ref<HTMLElement | null>(null), back = ref<HTMLButtonElement | null>(null), closing = ref(false);
const expand = ref(false), expandButton = ref<HTMLButtonElement | null>(null);
function currentTexture() {
  const image = expandButton.value?.querySelector('img');
  return image?.complete && image.naturalWidth > 0 ? { code: props.card.code, image,
    width: image.naturalWidth, height: image.naturalHeight, flipY: true,
    complete: nativeCardFaces.isCompleteTexture(image.currentSrc || image.src, props.card.code) } : null;
}
const audio = new SourceCardInfoAudio('detail');
const viewportUnit = ref(1), unitValue = computed(() => props.unit ?? viewportUnit.value);
const model = computed(() => sourceCardInfoDetail(props.card, props.origin));
const px = (n: number) => `calc(${n}px * var(--detail-u))`;
const minHeight = (part: string) => infoNode(infoStatus + part).element!.m_MinHeight;
const topHeight = minHeight('ParamatorArea/ParamatorAreaTop'), bottomHeight = minHeight('ParamatorArea/ParamatorAreaBottom');
const backPath = 'BG/FullScreenUIBg/ButtonBack/SafeArea/IconBack';
const icon = (key: string) => infoURL(cardInfoLayout.icons[key]);
const poolIcon = (name: string) => infoURL(infoNode(infoBottom + 'PoolGroup/Icon' + name).sprite!);
const decorations = (part: string) => ['Frame', 'Base', 'Line'].map(n => infoStatus + part + '/' + n).filter(n => infoNode(n)?.sprite);
const propertySize = (path: string) => ({ width: px(infoNode(path).size.x), height: px(infoNode(path).size.y) });
const textStyle = (path: string) => { const { fontFamily, fontSize } = infoRect(infoStatus + path); return { fontFamily, fontSize }; };
// Independent source sprites: preserve original PNG, slicing borders, pivot and tint.
const InfoSprite = defineComponent({
  props: { node: { type: String, required: true }, sprite: String, fill: Boolean, tint: Array as PropType<number[]> },
  setup(p) {
    const id = 'card-info-' + useId().replaceAll(':', '-');
    return () => {
      const n = infoNode(p.node), sprite = p.sprite ?? n.sprite;
      if (!sprite) return null;
      const texture = cardInfoLayout.textures[sprite], b = texture.border;
      const c = p.tint ?? (n.color ? [n.color.r, n.color.g, n.color.b, n.color.a] : [1, 1, 1, 1]);
      const style = { ...(p.fill ? { position: 'absolute' as const, inset: '0' } : infoRect(p.node)), pointerEvents: 'none' as const,
        boxSizing: 'border-box' as const, filter: `url(#${id})`,
        ...(n.imageType === 1 ? { borderStyle: 'solid', borderWidth: [b.w, b.z, b.y, b.x].map(px).join(' '),
          borderImageSource: resourceCSSURL(infoURL(sprite)), borderImageSlice: `${b.w} ${b.z} ${b.y} ${b.x} fill`, borderImageWidth: '1' }
          : { backgroundImage: resourceCSSURL(infoURL(sprite)), backgroundRepeat: n.imageType === 2 ? 'repeat' : 'no-repeat',
            backgroundSize: n.imageType === 2 ? `${px(texture.width)} ${px(texture.height)}` : n.preserveAspect ? 'contain' : '100% 100%',
            backgroundPosition: `${n.pivot.x * 100}% ${(1 - n.pivot.y) * 100}%` }) };
      return h('span', { class: 'info-sprite', style, 'aria-hidden': 'true', 'data-source-node': p.node }, [
        h('svg', { style: { position: 'absolute', width: 0, height: 0 } }, [h('defs', [h('filter', { id, 'color-interpolation-filters': 'sRGB' },
          [h('feColorMatrix', { type: 'matrix', values: `${c[0]} 0 0 0 0 0 ${c[1]} 0 0 0 0 0 ${c[2]} 0 0 0 0 0 ${c[3]} 0` })])])]),
      ]);
    };
  },
});
function close() {
  if (expand.value || closing.value || !dialog.value) return;
  closing.value = true;
  void audio.hide();
  gsap.killTweensOf(visual.value);
  gsap.to(visual.value, { opacity: 0, scale: cardInfoLayout.transition.hideScale, duration: cardInfoLayout.transition.duration,
    ease: cardInfoLayout.transition.hideEase, onComplete: () => emit('close') });
}
function pointerDown(event: PointerEvent) { if (event.button === 2) { event.preventDefault(); close(); } }
function backgroundClick(event: MouseEvent) { if (event.target === event.currentTarget) close(); }
function blockKey(event: KeyboardEvent) {
  if (expand.value) return;
  event.stopImmediatePropagation();
  if (event.type === 'keydown' && event.key === 'Escape') { event.preventDefault(); close(); }
  if (event.type === 'keydown' && event.key === 'Tab') {
    event.preventDefault();
    const list = [...dialog.value!.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')];
    const index = list.indexOf(document.activeElement as HTMLElement);
    list[(index + (event.shiftKey ? -1 : 1) + list.length) % list.length]?.focus();
  }
}
function retainFocus(event: FocusEvent) { if (!expand.value && !dialog.value?.contains(event.target as Node)) back.value?.focus({ preventScroll: true }); }
function resize() { viewportUnit.value = Math.min(window.innerWidth / 1920, window.innerHeight / 1080); }
let previousFocus: HTMLElement | null = null;
onMounted(() => {
  void audio.show();
  previousFocus = document.activeElement as HTMLElement | null;
  resize(); back.value?.focus({ preventScroll: true });
  window.addEventListener('keydown', blockKey, true); window.addEventListener('keyup', blockKey, true);
  window.addEventListener('resize', resize); document.addEventListener('focusin', retainFocus, true);
  gsap.fromTo(visual.value, { opacity: 0, scale: cardInfoLayout.transition.hideScale }, { opacity: 1, scale: 1,
    duration: cardInfoLayout.transition.duration, ease: cardInfoLayout.transition.showEase });
});
onBeforeUnmount(() => {
  audio.dispose();
  gsap.killTweensOf(visual.value);
  window.removeEventListener('keydown', blockKey, true); window.removeEventListener('keyup', blockKey, true);
  window.removeEventListener('resize', resize); document.removeEventListener('focusin', retainFocus, true);
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
});
defineExpose({ close });
</script>

<style scoped>
@font-face { font-family: CardInfoHan; src: url('mdpro3-asset:card-info-detail/Fonts/SourceHanSansSC-Medium.otf'); }
@font-face { font-family: CardInfoFOT; src: url('mdpro3-asset:card-info-detail/Fonts/FOT-KafuTechnoStd-H.otf'); }
.source-card-info-detail { position: absolute; inset: 0; z-index: 200; isolation: isolate; pointer-events: auto; color: white; font-family: CardInfoHan; outline: none; }
.info-visual { position: absolute; inset: 0; transform-origin: center; pointer-events: none; }
.source-card-info-detail *, .source-card-info-detail *::before, .source-card-info-detail *::after { box-sizing: border-box; }
.info-window { pointer-events: none; }
.info-card-area, .info-status, .info-back { pointer-events: auto; }
.info-expand-card { border: 0; padding: 0; background: transparent; cursor: pointer; }
.info-expand-card:focus-visible { outline: calc(2px * var(--detail-u)) solid #ccff00; }
.info-status { display: flex; flex-direction: column; gap: var(--detail-gap); }
.info-pane { position: relative; flex-shrink: 0; min-width: 0; }
.info-name-plate { display: flex; align-items: center; gap: calc(8px * var(--detail-u)); padding-right: calc(8px * var(--detail-u)); }
.info-name { flex: 1; min-width: 0; overflow: auto; white-space: nowrap; position: relative; scrollbar-width: none; }
.info-attribute { position: relative; width: calc(48px * var(--detail-u)); height: calc(48px * var(--detail-u)); object-fit: contain; }
.renamed { color: #fff000; }
.info-top, .info-bottom, .info-property { position: relative; }
.info-top-left, .info-bottom-left { display: flex; align-items: center; gap: calc(12px * var(--detail-u)); padding-left: calc(12px * var(--detail-u)); }
.info-bottom-left { padding-left: calc(18px * var(--detail-u)); }
.info-property { flex: 0 0 auto; }
.info-gp { position: relative; flex: 0 0 auto; }
.info-property > span:not(.info-sprite) { display: flex; align-items: center; line-height: 1; white-space: nowrap; }
.info-spell { display: flex; align-items: center; gap: calc(12px * var(--detail-u)); white-space: nowrap; }
.info-spell img { width: calc(42px * var(--detail-u)); height: calc(42px * var(--detail-u)); object-fit: contain; }
.info-pools { position: absolute; inset: 0; display: flex; justify-content: flex-end; align-items: center; gap: calc(16px * var(--detail-u)); padding-right: calc(18px * var(--detail-u)); pointer-events: none; }
.info-pools img { width: calc(84px * var(--detail-u)); height: calc(42px * var(--detail-u)); object-fit: contain; }
.info-description { flex: 1 1 auto; min-height: 0; }
.info-description-heading > span:not(.info-sprite) { display: flex; align-items: center; white-space: nowrap; overflow-x: auto; line-height: 1; scrollbar-width: none; }
.info-text-scroll { overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #a0a0a0 transparent; }
.info-description-value { width: calc(100% - 16px * var(--detail-u)); line-height: normal; white-space: pre-wrap; overflow-wrap: anywhere; }
.info-back { border: 0; padding: 0; background: transparent; cursor: pointer; }
.info-back:focus-visible { outline: calc(2px * var(--detail-u)) solid #ccff00; outline-offset: calc(4px * var(--detail-u)); }

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .info-window :deep(.picture-save-control) { min-height: 40px; }
  .info-status, .info-text-scroll, .info-name {
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .info-status {
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
  }
  .info-description-value { font-size: 14px !important; line-height: 1.5; }
  .info-back {
    inset: 6px auto auto 6px !important;
    min-width: 40px;
    min-height: 40px;
  }
}

/* The prefab anchors its two columns 1640 design pixels apart. */
@media (max-width: 700px) {
  .info-card-area {
    inset: 6px auto auto 56px !important;
    width: 68px !important;
    height: 100px !important;
  }
  .info-expand-card { inset: 0 !important; width: 100% !important; height: 100% !important; }
  .info-window :deep(.source-card-picture-save) {
    inset: 16px 8px auto auto !important;
    width: 46% !important;
    height: auto !important;
    padding: 0 !important;
  }
  .info-window :deep(.picture-save-control) { max-width: 100%; min-height: 40px; }
  .info-status {
    inset: 114px 10px 8px !important;
    width: auto !important;
    height: auto !important;
  }
  .info-parameters { overflow-x: auto; }
  .info-top, .info-bottom { min-width: calc(1144px * var(--detail-u)); }
  .info-description { flex-shrink: 0; }
}
</style>
