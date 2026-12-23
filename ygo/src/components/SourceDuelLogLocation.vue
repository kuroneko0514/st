<template>
  <span class="source-log-location" role="img" :aria-label="visible.map(locationName).join(' / ') || '未知位置'">
    <img v-if="visible.length" :src="resourceImageURL(icon(visible.at(-1)!))" alt="" />
    <img v-if="visible.length === 2" :src="resourceImageURL(icon(visible[0]))" alt="" />
  </span>
</template>
<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import manifest from '../../assets/duel-log/manifest.json';
import type { SourceLogLocationState } from '../core/duel/SourceDuelLogPresentation';
import { computed } from 'vue';
const props = defineProps<{ state: SourceLogLocationState }>();
const icons: Record<string, string> = manifest.locations;
const visible = computed(() => (props.state?.icons ?? []).filter(name => Object.hasOwn(icons, name)));
const names: Record<string, string> = {
  locationDeck: '卡组', locationExtra: '额外卡组', locationHand: '手牌', locationGrave: '墓地',
  locationRemoved: '除外区', locationFieldMagic: '场地区', locationOverlay: '超量素材', locationSearch: '检索',
  locationMyField: '我方场地', locationOpField: '对方场地', controllerMe: '我方', controllerOp: '对方',
};
function locationName(name: string) {
  const match = /^location(My|Op)(M|S)Zone(\d+)$/.exec(name);
  if (!match) return names[name] ?? '未知位置';
  return `${match[1] === 'My' ? '我方' : '对方'}${match[2] === 'M' ? '怪兽区' : '魔法陷阱区'} ${Number(match[3]) + 1}`;
}
const icon = (name: string) => assetURL(`duel-log/${icons[name]}`);
</script>
<style scoped>
.source-log-location { position: absolute; display: block; width: 35px; height: 35px; pointer-events: none; }
.source-log-location img { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
