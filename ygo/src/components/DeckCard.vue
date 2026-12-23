<template>
  <span class="deck-card-surface" :data-card-code="code" :data-finish="finish">
  <svg ref="svg" class="deck-card-image" viewBox="0 0 724 1054" role="img" :aria-label="card?.name ?? `未知卡片 ${code}`">
    <template v-if="card">
      <image
        v-bind="imageResource(`${base}/ui/CardFrames/OCG_Frames/card_frame${String(frameNumber(card)).padStart(2, '0')}.png`)"
        width="724"
        height="1054"
      />
      <image
        v-if="!failed" ref="art" :key="artURL"
        v-bind="imageResource(artURL)"
        :x="pendulum ? 57 : 90"
        :y="pendulum ? 195 : 196"
        :width="pendulum ? 610 : 544"
        :height="pendulum ? 458 : 544"
        preserveAspectRatio="xMidYMid slice"
        @error="artError"
      />
      <text v-else x="362" y="480" text-anchor="middle" fill="#c3cbd2" font-size="32">插图未收录</text>
      <text
        x="55"
        y="103"
        :fill="lightName ? 'white' : '#14100e'"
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
      <template v-if="card.type & 0x4000000">
        <image
          v-for="marker in markers.filter(m => card!.def & m.bit)"
          :key="marker.bit"
          v-bind="imageResource(`${base}/ui/LinkMarkers/${marker.file}.png`)"
          :x="362 + marker.x - marker.w / 2"
          :y="527 - marker.y - marker.h / 2"
          :width="marker.w"
          :height="marker.h"
        />
      </template>
      <text
        v-if="card.type & 1 && !(card.type & 0x4000000)"
        :x="card.type & 0x800000 ? 80 : 644"
        y="175"
        :text-anchor="card.type & 0x800000 ? 'start' : 'end'"
        fill="#ffd458"
        font-size="35"
      >
        {{ '★'.repeat(Math.min(cardLevel(card), 13)) }}
      </text>
      <text v-else-if="!(card.type & 1)" x="635" y="169" text-anchor="end" fill="#171313" font-size="31">
        【{{ describeType(card) }}】
      </text>
      <foreignObject x="51" :y="pendulum ? 810 : 790" width="622" :height="pendulum ? 162 : 183">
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
        y="1000"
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

import { computed, inject, ref, watch } from 'vue';
import type { CardFinish } from '../core/deck/SourceCardFinish';
import type { DeckFinishRenderer } from '../core/deck/DeckFinishRenderer';
import artOverrides from '../../assets/deck-editor/art2.json';
import { cardLevel, cardScale, describeType, frameNumber, raceNames, type Card } from '../core/deck/DeckEditorModel';
const alternateArt: Record<string, string> = artOverrides;
function imageResource(url: string) { return { href: resourceImageURL(url), 'data-resource-url': url }; }
const props = withDefaults(defineProps<{ card?: Card; code: number; base: string; finish?: CardFinish }>(), { finish: 1 });
const svg = ref<SVGSVGElement>(), finishCanvas = ref<HTMLCanvasElement>(), finishError = ref(false);
const getRenderer = inject<() => DeckFinishRenderer>('deckFinishRenderer');
watch(
  [svg, finishCanvas, () => props.card, () => props.finish, () => props.base, () => props.card?.id],
  ([source, canvas, card, finish], _, onCleanup) => {
    finishError.value = false;
    if (finish === 1 || !card || !getRenderer || !source || !canvas) return;
    try {
      let active = true;
      const detach = getRenderer().observe(canvas, () => source, card, finish, failed => {
        if (active) finishError.value = failed;
      });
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
const art = ref<SVGImageElement>(), failed = ref(false);
const artURL = computed(() => {
  const { card, base } = props;
  if (!card) return '';
  return prereleaseArtURL(card.id) ?? (alternateArt[String(card.id)] ? `${base}/art2/${alternateArt[String(card.id)]}` : `${base}/art/${card.id}.webp`);
});
function artError(event: Event) {
  if (event.currentTarget === art.value) failed.value = true;
}
watch(
  [() => props.code, () => props.base, artURL],
  () => {
    failed.value = false;
  },
);
const pendulum = computed(() => !!(props.card?.type && props.card.type & 0x1000000));
const lightName = computed(() => !!(props.card && props.card.type & (2 | 4 | 0x800000 | 0x4000000)));
const attributeIcon = computed(() =>
  String(
    ({ 16: 1, 32: 2, 2: 3, 4: 4, 1: 5, 8: 6, 64: 7 } as Record<number, number>)[props.card?.attribute ?? 0] ??
      (props.card?.type && props.card.type & 2 ? 8 : 9),
  ).padStart(2, '0'),
);
const markers = [
  { bit: 1, file: 'arrow-left-down-on', x: -267.5, y: -209.5, w: 85, h: 85 },
  { bit: 2, file: 'arrow-down-on', x: 0, y: -213, w: 230.3, h: 50.5 },
  { bit: 4, file: 'arrow-right-down-on', x: 268.5, y: -209.5, w: 85, h: 85 },
  { bit: 8, file: 'arrow-left-on', x: -271.7, y: 59.4, w: 50, h: 287 },
  { bit: 32, file: 'arrow-right-on', x: 272, y: 59.4, w: 51, h: 287 },
  { bit: 64, file: 'arrow-left-up-on', x: -267.5, y: 328, w: 85, h: 85 },
  { bit: 128, file: 'arrow-up-on', x: 0, y: 382, w: 230.3, h: 50.5 },
  { bit: 256, file: 'arrow-right-up-on', x: 268.5, y: 328, w: 85, h: 85 },
];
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
