<template>
  <span class="deck-card-surface" :data-card-code="code" :data-finish="finish">
  <svg ref="svg" class="deck-card-image" viewBox="0 0 724 1054" role="img" :aria-label="card?.name ?? `未知卡片 ${code}`">
    <template v-if="card">
      <template v-if="fullDiyArt && !failed">
        <image
          ref="art"
          :key="artURL"
          :href="resolvedArtHref"
          :data-resource-url="artURL"
          x="0"
          y="0"
          width="724"
          height="1054"
          preserveAspectRatio="xMidYMid slice"
          @load="artLoad"
          @error="artError"
        />
      </template>
      <template v-else>
      <defs v-if="overframe">
        <clipPath :id="clipId">
          <rect :x="descBox.x" :y="descBox.y" :width="descBox.w" :height="descBox.h" />
        </clipPath>
      </defs>
      <rect v-if="!overframe" x="90" y="196" width="544" height="544" fill="#222" />
      <image
        v-if="!failed" ref="art" :key="artURL"
        :href="resolvedArtHref"
        :data-resource-url="artURL"
        :x="artBox.x"
        :y="artBox.y"
        :width="artBox.w"
        :height="artBox.h"
        preserveAspectRatio="xMidYMid slice"
        @load="artLoad"
        @error="artError"
      />
      <image
        v-bind="imageResource(`${base}/ui/CardFrames/OCG_Frames/card_frame${String(frameNumber(card)).padStart(2, '0')}.png`)"
        x="0"
        y="0"
        width="724"
        height="1054"
        :opacity="overframe ? 0.76 : undefined"
        :clip-path="overframe ? `url(#${clipId})` : undefined"
        :data-clip-rect="overframe ? `${descBox.x},${descBox.y},${descBox.w},${descBox.h}` : undefined"
      />
      <text v-if="failed" x="362" y="480" text-anchor="middle" fill="#c3cbd2" font-size="32">插图未收录</text>
      <text
        x="55"
        y="103"
        :fill="lightName ? 'white' : '#14100e'"
        :stroke="overframe ? (lightName ? '#000' : '#fff') : undefined"
        :stroke-width="overframe ? 7 : undefined"
        :paint-order="overframe ? 'stroke' : undefined"
        stroke-linejoin="round"
        font-size="42"
        font-family="SimSun,serif"
        :textLength="card.name.length > 13 ? 535 : undefined"
        lengthAdjust="spacingAndGlyphs"
      >
        {{ card.name }}
      </text>
      <image
        v-bind="imageResource(`${base}/ui/Icons_Attribute/GUI_T_Icon1_Attr${attributeIcon}_Ruby.png`)"
        x="602"
        y="49"
        width="70"
        height="70"
      />
      <template v-if="(card.type & 0x4000000) && !overframe">
        <image
          v-for="marker in markers.filter(m => card!.def & m.bit)"
          :key="marker.bit"
          v-bind="imageResource(`${base}/ui/LinkMarkers/${marker.file}.png`)"
          :x="marker.x"
          :y="marker.y"
          :width="marker.w"
          :height="marker.h"
        />
      </template>
      <template v-if="stars.length">
        <image
          v-for="(star, idx) in stars"
          :key="`${star.kind}-${idx}`"
          v-bind="imageResource(`${base}/../native-card-faces/Texture/Icons_Types/${star.file}`)"
          :x="star.x"
          :y="star.y"
          :width="star.w"
          :height="star.h"
        />
      </template>
      <text v-else-if="!(card.type & 1)" x="635" y="169" text-anchor="end" fill="#171313" font-size="31">
        【{{ describeType(card) }}】
      </text>
      <foreignObject x="51" :y="pendulum ? 810 : 790" width="622" :height="card.type & 1 ? (pendulum ? 144 : 164) : 188">
        <div
          xmlns="http://www.w3.org/1999/xhtml"
          class="card-print"
          :style="{ fontSize: `${card.desc.length > 240 ? 16 : 21}px` }"
        >
          {{ card.type & 1 ? `【${race}族／${describeType(card)}】` : '' }}<br />{{ monsterDescription }}
        </div>
      </foreignObject>
      <foreignObject v-if="pendulum" x="85" y="656" width="554" height="121"
        ><div xmlns="http://www.w3.org/1999/xhtml" class="card-print" style="font-size: 17px">
          {{ pendulumDescription }}
        </div></foreignObject
      >
      <text v-if="pendulum" x="79" y="762" text-anchor="middle" fill="#111" font-size="32">{{ cardScale(card) }}</text>
      <text v-if="pendulum" x="645" y="762" text-anchor="middle" fill="#111" font-size="32">
        {{ (card.level >>> 16) & 255 }}
      </text>
      <text
        v-if="card.type & 1"
        x="665"
        y="982"
        text-anchor="end"
        fill="#131313"
        font-size="25"
        font-family="serif"
        font-weight="bold"
      >
        ATK/{{ stat(card.atk) }} {{ card.type & 0x4000000 ? `LINK-${cardLevel(card)}` : `DEF/${stat(card.def)}` }}
      </text>
      <text x="38" y="1030" :fill="lightName && !(card.type & 0x1000000) ? '#fff' : '#222'" font-size="19">
        {{ String(card.id).padStart(8, '0') }}
      </text>
      </template>
    </template>
    <template v-else>
      <image v-bind="imageResource(`${base}/../cards/UnknownCard.png`)" width="724" height="1054" />
      <text x="362" y="800" text-anchor="middle" fill="white" font-size="42">{{ code }}</text>
    </template>
  </svg>
  <canvas v-if="finish !== 1 && card" ref="finishCanvas" width="0" height="0" class="deck-card-finish" aria-hidden="true" />
  <span v-if="finishError" class="finish-error" role="status">卡面效果不可用</span>
  </span>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';
import { prereleaseArtURL } from '../core/cards/PrereleaseCards';
import { diyArtAsset, subscribeDiyPool } from '../core/diy/DiyCardStore';

import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import type { CardFinish } from '../core/deck/SourceCardFinish';
import type { DeckFinishRenderer } from '../core/deck/DeckFinishRenderer';
import artOverrides from '../../assets/deck-editor/art2.json';
import {
  CARD_LINK_MARKERS,
  cardArtBox,
  cardStarBoxes,
  classifyCardArtShape,
  overframeDescBox,
  type CardArtShape,
} from '../core/deck/CardFaceLayout';
import { cardLevel, cardScale, describeType, frameNumber, raceNames, type Card } from '../core/deck/DeckEditorModel';
const alternateArt: Record<string, string> = artOverrides;
const artShapeCache = new Map<string, CardArtShape>();
const artShapePending = new Map<string, Promise<CardArtShape | null>>();
let nextClipId = 0;
function probeArtShape(url: string, href: string): Promise<CardArtShape | null> {
  const cached = artShapeCache.get(url);
  if (cached) return Promise.resolve(cached);
  const existing = artShapePending.get(url);
  if (existing) return existing;
  if (typeof Image !== 'function') return Promise.resolve(null);
  const pending = new Promise<CardArtShape | null>(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      img.onload = img.onerror = null;
      const shape = classifyCardArtShape(img.naturalWidth || img.width, img.naturalHeight || img.height);
      if (artShapeCache.size >= 2048) artShapeCache.delete(artShapeCache.keys().next().value!);
      artShapeCache.set(url, shape);
      resolve(shape);
    };
    img.onerror = () => {
      img.onload = img.onerror = null;
      resolve(null);
    };
    img.src = href;
  }).finally(() => {
    if (artShapePending.get(url) === pending) artShapePending.delete(url);
  });
  artShapePending.set(url, pending);
  return pending;
}
function imageResource(url: string) { return { href: resourceImageURL(url), 'data-resource-url': url }; }
const props = withDefaults(defineProps<{ card?: Card; code: number; base: string; finish?: CardFinish }>(), { finish: 1 });
const clipId = `deck-card-of-${++nextClipId}`;
const svg = ref<SVGSVGElement>(), finishCanvas = ref<HTMLCanvasElement>(), finishError = ref(false);
const art = ref<SVGImageElement>(), failed = ref(false);
const diyRev = ref(0);
const offDiy = subscribeDiyPool(() => { diyRev.value++; });
onBeforeUnmount(() => { offDiy(); });
const diyArt = computed(() => {
  void diyRev.value;
  return props.card ? diyArtAsset(props.card.id) : undefined;
});
const fullDiyArt = computed(() => diyArt.value?.mode === 'full');
const artURL = computed(() => {
  const { card, base } = props;
  if (!card) return '';
  return diyArt.value?.url ?? prereleaseArtURL(card.id) ?? (alternateArt[String(card.id)] ? `${base}/art2/${alternateArt[String(card.id)]}` : `${base}/art/${card.id}.webp`);
});
const resolvedArtHref = computed(() => (artURL.value ? resourceImageURL(artURL.value) : undefined));
const artShape = ref<CardArtShape>(artShapeCache.get(artURL.value) ?? 'square');
const getRenderer = inject<() => DeckFinishRenderer>('deckFinishRenderer');
watch(
  [svg, finishCanvas, () => props.card, () => props.finish, () => props.base, () => props.card?.id, artShape, fullDiyArt],
  ([source, canvas, card, finish], _, onCleanup) => {
    finishError.value = false;
    if (finish === 1 || !card || !getRenderer || !source || !canvas) return;
    try {
      let active = true;
      const variant = fullDiyArt.value ? 'diy-full' : artShape.value;
      const detach = getRenderer().observe(canvas, () => source, card, finish, failed => {
        if (active) finishError.value = failed;
      }, variant);
      onCleanup(() => {
        active = false;
        detach();
      });
    } catch (cause) {
      finishError.value = true;
      console.error('[DeckCard] Could not observe card finish', cause);
    }
  },
  { flush: 'post' },
);
const monsterDescription = computed(() => props.card?.type && props.card.type & 0x1000000
  ? (props.card.desc.split(/【(?:怪兽效果|怪獸效果)】/)[1] ?? props.card.desc) : props.card?.desc ?? '');
const pendulumDescription = computed(() => props.card?.desc.split(/【(?:怪兽效果|怪獸效果)】/)[0].replace(/^【灵摆效果】\s*/, '') ?? '');
function syncArtShape(url: string, href?: string) {
  if (!url) {
    artShape.value = 'square';
    return;
  }
  const cached = artShapeCache.get(url);
  if (cached) {
    artShape.value = cached;
    return;
  }
  artShape.value = 'square';
  if (!href) return;
  void probeArtShape(url, href).then(shape => {
    if (shape && artURL.value === url) artShape.value = shape;
  });
}
function artLoad(event: Event) {
  if (event.currentTarget !== art.value) return;
  const href = art.value?.getAttribute('href') || resolvedArtHref.value;
  syncArtShape(artURL.value, href);
}
function artError(event: Event) {
  if (event.currentTarget === art.value) failed.value = true;
}
watch(
  [() => props.code, () => props.base, artURL],
  () => {
    failed.value = false;
  },
);
watch(
  [artURL, resolvedArtHref],
  ([url, href]) => {
    syncArtShape(url, href);
  },
  { immediate: true },
);
const pendulum = computed(() => !!(props.card?.type && props.card.type & 0x1000000));
const overframe = computed(() => !failed.value && artShape.value === 'overframe');
const artBox = computed(() => cardArtBox(pendulum.value, artShape.value));
const descBox = computed(() => overframeDescBox(pendulum.value));
const lightName = computed(() => !!(props.card && props.card.type & (2 | 4 | 0x800000 | 0x4000000)));
const attributeIcon = computed(() =>
  String(
    ({ 16: 1, 32: 2, 2: 3, 4: 4, 1: 5, 8: 6, 64: 7 } as Record<number, number>)[props.card?.attribute ?? 0] ??
      (props.card?.type && props.card.type & 2 ? 8 : 9),
  ).padStart(2, '0'),
);
const markers = CARD_LINK_MARKERS;
const stars = computed(() => (props.card ? cardStarBoxes(props.card) : []));
const race = computed(() => raceNames[Math.log2(props.card?.race || 1)] ?? '');
const stat = (n: number) => (n < 0 ? '?' : n);
</script>
<style scoped>
@font-face {
  font-family: MDPro3Card;
  src: url('mdpro3-asset:deck-editor/fonts/RenderFontChineseSimplified.ttf') format('truetype');
  font-display: swap;
}
.deck-card-image text {
  font-family: MDPro3Card, SimSun, serif;
}
.deck-card-image {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px #0008);
}
.card-print {
  color: #15120d;
  font-family: MDPro3Card, SimSun, serif;
  line-height: 1.12;
  overflow: hidden;
  overflow-wrap: anywhere;
  height: 100%;
  white-space: pre-wrap;
  text-align: justify;
}
.deck-card-surface { display: block; width: 100%; height: 100%; position: relative; }
.deck-card-finish { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; visibility: hidden; }
.deck-card-finish[data-finish-ready='true'] { visibility: visible; }
.finish-error { position: absolute; bottom: 0; left: 0; color: #fff; background: #7b2525; font-size: 10px; }
</style>
