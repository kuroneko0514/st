<template>
  <aside class="source-pile-list" :style="panelStyle" :aria-label="label">
    <div class="source-pile-frame" :style="node('Frame')">
      <SourceUISprite :sprite="part('Frame').sprite!" />
    </div>
    <div class="source-pile-scroll-frame" :style="node('Scroll View')">
      <div :style="node('Scroll View/BG')">
        <img :src="resourceImageURL(asset('Scroll View/BG/BG'))" :style="node('Scroll View/BG/BG')" alt="" />
        <span class="source-pile-grid" :style="gridStyle" />
        <span :style="{ ...node('Scroll View/BG/Top'), background: rgba(part('Scroll View/BG/Top').color) }" />
        <span
          :style="{ ...node('Scroll View/BG/HeaderBg'), background: rgba(part('Scroll View/BG/HeaderBg').color) }"
        />
      </div>
      <div class="source-pile-viewport">
        <div class="source-pile-content" :style="{ height: px(placement.height) }">
          <div
            v-for="(card, index) in cards"
            :key="addressKey(card)"
            class="source-pile-item"
            :data-sequence="card.sequence"
            :style="{
              ...node('template'),
              left: `calc(50% + ${px(placement.positions[index].x - part('template').size.x / 2)})`,
              top: px(placement.positions[index].y),
            }"
          >
            <div :style="node('template/ScaleWrap')">
              <span
                v-for="line in ['LineUp', 'LineBottom']"
                :key="line"
                :style="{
                  ...node('template/ScaleWrap/' + line),
                  background: rgba(part('template/ScaleWrap/' + line).color),
                }"
              />
              <div :style="node('template/ScaleWrap/Card')">
                <SourceCardPicture :code="card.code" :name="card.name" :facedown="!card.code" />
                <SourceChainLabel v-if="targets?.chainNumber(card)" :number="targets.chainNumber(card)" :controller="card.controller" />
                <img
                  v-if="targets?.isCurrentTarget(card)"
                  :src="resourceImageURL(asset('template/ScaleWrap/Card/Target'))"
                  :style="node('template/ScaleWrap/Card/Target')" alt="当前目标" />
                <img
                  v-if="card.code && !(card.location & 128) && card.position !== undefined && !(card.position & 5)"
                  :src="resourceImageURL(asset('template/ScaleWrap/Card/Back'))"
                  :style="node('template/ScaleWrap/Card/Back')"
                  alt="非公开表示"
                />
                <template v-if="zone.location !== 0 && card.code && card.type && card.type & 1">
                  <img :src="resourceImageURL(levelIcon(card))" :style="node('template/ScaleWrap/Card/Level')" alt="" />
                  <span class="source-pile-level" :style="node('template/ScaleWrap/Card/Text Level')">{{
                    card.type & 0x4000000
                      ? (linkCounts[card.code] ?? '')
                      : card.type & 0x800000
                        ? (card.rank ?? card.level ?? 0)
                        : (card.level ?? 0)
                  }}</span>
                </template>
                <template v-if="zone.location === 0 && attachedPlayers?.get(card.code)">
                  <img
                    :src="resourceImageURL(assetURL('duel-ui/') + layout.listIcons[attachedEffectIcon(attachedPlayers.get(card.code)!) as keyof typeof layout.listIcons])"
                    :style="node('template/ScaleWrap/Card/AttachedEffectPlayerIcon')"
                    :alt="attachedEffectSide(attachedPlayers.get(card.code)!) + '附加效果'" />
                  <img
                    :src="resourceImageURL(asset('template/ScaleWrap/Card/AttachedEffectTypeIcon'))"
                    :style="node('template/ScaleWrap/Card/AttachedEffectTypeIcon')" alt="" />
                </template>
                <button
                  class="source-pile-card-button"
                  :aria-label="zone.location === 0 ? `查看 ${card.name} · ${attachedEffectSide(attachedPlayers?.get(card.code) ?? 0)}附加效果` : `查看 ${card.name} · P${card.controller + 1} ${zoneName(card.location)} ${(card.location & 128 ? card.position ?? 0 : card.sequence) + 1}`"
                  @click="emit('preview', card)"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <img :src="resourceImageURL(locationIcon)" :style="node('ListTypeIcon')" alt="" />
    <span class="source-pile-count" :style="node('TextTotalCount')" aria-label="区域卡片数量">{{ cards.length }}</span>
    <div :style="node('LayoutBG')">
      <button
        class="source-pile-layout"
        :style="layoutButtonStyle"
        :aria-label="single ? '切换三列' : '切换单列'"
        @click="single = !single"
      >
        <SourceUISprite :sprite="part('LayoutBG/LayoutChangeButton').sprite!" :tint="layoutButtonTint" />
        <img :src="resourceImageURL(asset(layoutIconPath))" :style="layoutIconStyle" alt="" />
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { resourceImageURL, resourceCSSURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, ref, watch, onBeforeUnmount, type CSSProperties } from 'vue';
import layout from '../../assets/duel-ui/layout.json';
import { addressKey, zoneName, type NativeCard } from '../core/duel/NativeDuelClient';
import { sourceCardListIcon, sourceCardListLayout } from '../core/duel/SourceCardList';
import type { NativeCardRelations } from '../core/duel/NativeCardRelations';
import { attachedEffectIcon, attachedEffectSide } from '../core/duel/SourceAttachedEffects';
import { nativeCardFaces } from '../core/duel/NativeCardFaces';
import SourceCardPicture from './SourceCardPicture.vue';
import SourceChainLabel from './SourceChainLabel.vue';
import SourceUISprite from './SourceUISprite.vue';

const props = defineProps<{ cards: NativeCard[]; zone: { controller: number; location: number }; viewer: number;
  attachedPlayers?: ReadonlyMap<number, number>; targets?: NativeCardRelations }>();
const emit = defineEmits<{ preview: [card: NativeCard] }>();
const single = ref(true);
const linkCounts = ref<Record<number, number>>({});
let linkEpoch = 0;
watch(
  () => props.cards,
  async cards => {
    const epoch = ++linkEpoch;
    try {
      const counts = await Promise.all(
        cards
          .filter((c: NativeCard) => c.code && c.type && c.type & 0x4000000)
          .map(async (c: NativeCard) => [c.code, await nativeCardFaces.getLinkCount(c.code)]),
      );
      if (epoch === linkEpoch) linkCounts.value = Object.fromEntries(counts);
    } catch (error) {
      console.warn('[SourceCardList] Link markers unavailable', error);
    }
  },
  { immediate: true },
);
onBeforeUnmount(() => linkEpoch++);
const prefix = 'GenericCardList/SafeArea/Window';
type UINode = (typeof layout.nodes)[typeof prefix];
const part = (path: string) => layout.nodes[`${prefix}/${path}` as keyof typeof layout.nodes] as UINode;
const asset = (path: string) => assetURL('duel-ui/') + part(path).sprite;
const px = (value: number) => `calc(${value}px * var(--u))`;
const rgba = (c?: { r: number; g: number; b: number; a: number }) =>
  c ? `rgba(${c.r * 255},${c.g * 255},${c.b * 255},${c.a})` : undefined;
function node(path: string): CSSProperties {
  const n = part(path);
  return {
    position: 'absolute',
    left: `calc(${n.anchor.x * 100}% + ${px(n.position.x - n.pivot.x * n.size.x)})`,
    top: `calc(${(1 - n.anchorMax.y) * 100}% + ${px(-n.position.y - (1 - n.pivot.y) * n.size.y)})`,
    width: `calc(${(n.anchorMax.x - n.anchor.x) * 100}% + ${px(n.size.x)})`,
    height: `calc(${(n.anchorMax.y - n.anchor.y) * 100}% + ${px(n.size.y)})`,
    fontSize: 'fontSize' in n ? px(Number(n.fontSize)) : undefined,
    transform: `scale(${n.scale.x},${n.scale.y})`,
  };
}
const placement = computed(() => sourceCardListLayout(props.cards.length, single.value, layout.cardList));
const panelStyle = computed(() => {
  const n = layout.nodes[prefix];
  return {
    right: px(-n.position.x),
    top: px(-n.position.y - n.size.y / 2),
    width: px(placement.value.width),
    height: `calc(100% + ${px(n.size.y)})`,
    '--pile-slide': px(layout.nodes['GenericCardList/SafeArea/OriginPos'].position.x - n.position.x),
    '--pile-time': `${layout.cardList.transitionTime}s`,
    '--pile-scrollbar': resourceCSSURL(asset('Scroll View/ScrollBar')),
  };
});
const label = computed(
  () => props.zone.location === 0 ? '玩家附加效果列表' : `${props.zone.controller === props.viewer ? '我方' : '对方'}${zoneName(props.zone.location)}卡片列表`,
);
const locationIcon = computed(
  () =>
    assetURL('duel-ui/') +
    layout.listIcons[
      sourceCardListIcon(props.zone.location, props.zone.controller !== props.viewer) as keyof typeof layout.listIcons
    ],
);
const gridStyle = {
  ...node('Scroll View/BG/Line'),
  background: rgba(part('Scroll View/BG/Line').color),
  maskImage: resourceCSSURL(asset('Scroll View/BG/Line')),
  maskSize: `${px(layout.textures[part('Scroll View/BG/Line').sprite! as keyof typeof layout.textures].width)} auto`,
};
// Unity's VerticalLayoutGroup drives the toggle and its active icon.
const buttonLayout = layout.nodes['GenericCardList/SafeArea/Window/LayoutBG/LayoutChangeButton'].layout!;
const layoutIconPath = computed(() => 'LayoutBG/LayoutChangeButton/' + (single.value ? 'IconV' : 'IconH'));
const preferred = computed(
  () =>
    layout.nodes[`${prefix}/${layoutIconPath.value}` as keyof typeof layout.nodes] as unknown as {
      preferred: { m_PreferredWidth: number; m_PreferredHeight: number };
    },
);
const layoutButtonStyle = computed(() => ({
  width: '100%',
  height: px(
    buttonLayout.m_Padding.m_Top + preferred.value.preferred.m_PreferredHeight + buttonLayout.m_Padding.m_Bottom,
  ),
  padding: `${px(buttonLayout.m_Padding.m_Top)} 0 ${px(buttonLayout.m_Padding.m_Bottom)} ${px(buttonLayout.m_Padding.m_Left)}`,
}));
const layoutButtonTint = Object.values(part('LayoutBG/LayoutChangeButton').color!);
const layoutIconStyle = computed(() => ({
  width: px(preferred.value.preferred.m_PreferredWidth),
  height: px(preferred.value.preferred.m_PreferredHeight),
}));
function levelIcon(card: NativeCard) {
  const key = card.type! & 0x4000000 ? 'typeLink' : card.type! & 0x800000 ? 'typeRank' : 'typeLevel';
  return assetURL('duel-ui/') + layout.selectionIcons[key];
}
watch(
  () => props.zone,
  () => {
    single.value = true;
  },
);
</script>

<style scoped>
.source-pile-list {
  position: absolute;
  background: #000;
  pointer-events: auto;
  color: #fff;
}
.source-pile-list img,
.source-pile-list span {
  pointer-events: none;
}
.source-pile-viewport {
  position: absolute;
  inset: 0;
  overflow: auto;
  scrollbar-width: auto;
}
.source-pile-content {
  position: relative;
  width: 100%;
}
.source-pile-card-button {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
  transition: background-color 0.1s;
}
.source-pile-card-button:hover {
  background: rgba(245, 245, 245, 0.2);
}
.source-pile-card-button:active {
  background: rgba(161, 161, 161, 0.2);
}
.source-pile-level {
  display: flex;
  align-items: center;
  font-family: MDSourceLP, sans-serif;
}
.source-pile-count {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
.source-pile-layout {
  position: relative;
  border: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: transparent;
  cursor: pointer;
}
.source-pile-layout img {
  position: relative;
}
.source-pile-viewport::-webkit-scrollbar {
  width: calc(12px * var(--u));
  height: 0;
}
.source-pile-viewport::-webkit-scrollbar-track {
  background: rgba(102, 102, 102, 0.2);
}
.source-pile-viewport::-webkit-scrollbar-thumb {
  border-image: var(--pile-scrollbar) 4 fill / calc(4px * var(--u));
}

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .source-pile-list {
    --u: .5;
    max-width: 94%;
    max-height: calc(100dvh - 16px);
  }
  .source-pile-viewport {
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .source-pile-layout { min-width: 36px; min-height: 36px; }
}
</style>
