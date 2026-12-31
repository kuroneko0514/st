<template>
  <strong v-bind="$attrs" class="source-life-value" :style="{ scale: lpScale, color: lpColor }">{{ display }}</strong>
  <Teleport v-if="root" :to="root">
    <template v-for="entry in entries" :key="entry.id">
      <span
        v-if="pose(entry).popupVisible"
        class="source-lp-popup"
        :style="popupStyle(entry)"
        role="status"
        :aria-label="`${side ? '对方' : '我方'}${entry.to < entry.from ? '受到伤害' : '回复生命值'} ${Math.abs(entry.to - entry.from)}`"
        >{{ Math.abs(entry.to - entry.from) }}</span
      >
      <div
        v-if="pose(entry).frameAlpha > 0"
        class="source-damage-frame"
        :style="{
          opacity: pose(entry).frameAlpha,
          backgroundImage: assetStyles(`url('mdpro3-asset:duel-ui/${layout.nodes['OcgCoreUI/RootFullScreen/DamageFrame'].sprite}')`),
        }"
      ></div>
    </template>
  </Teleport>
</template>
<script setup lang="ts">
import { assetStyles } from '../core/resources/ResourceConfig';
import { ref, watch, computed, inject, reactive, toRefs, onBeforeUnmount, type CSSProperties } from 'vue';
import { gsap } from 'gsap';
import layout from '../../assets/duel-ui/layout.json';
import { lifePointPose, lpChangeDuration, displayLifePoints } from '../core/duel/SourceLifePointMotion';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
import type { NativeLifeChange } from '../core/duel/NativeDuelClient';
defineOptions({ inheritAttrs: false });
const input = defineProps<{
  value: number;
  session: string;
  side: number; // visual side, 0 is local
  player?: number; // physical seat
  unit: number;
  root: HTMLElement | null;
  stop?: number;
  change?: NativeLifeChange;
  speed?: number;
  paused?: boolean;
  presentationPaused?: boolean;
  timeScale?: number;
}>();
// Native message dispatch is normally paused. Only the presentation clock holds LP.
const clock = inject<{ presentationPaused: boolean; timeScale: number }>('duelPresentation');
const props = reactive({
  ...toRefs(input),
  presentationPaused: computed(() => input.presentationPaused ?? clock?.presentationPaused ?? false),
  timeScale: computed(() => input.timeScale ?? clock?.timeScale ?? 1),
});
type Entry = { countFrom: number; id: number; from: number; to: number; time: number; sounded: boolean };
const entries = ref<Entry[]>([]),
  display = ref(displayLifePoints(props.value)),
  lpScale = ref(1),
  lpColor = ref('white');
let tween: gsap.core.Tween | undefined;
let sequence = 0;
const pending: NativeLifeChange[] = [];
const pose = (e: Entry) =>
  lifePointPose(e.time, props.side, (props.root?.clientWidth ?? 1920) / props.unit, e.from, e.to);
const color = (e: Entry) => (e.to < e.from ? [255, 0, 0] : [0, 178.5, 255]);
function popupStyle(e: Entry): CSSProperties {
  const p = pose(e),
    { _OutlineWidth, _ScaleRatioA, _GradientScale } = layout.lpText.floats;
  return {
    left: `calc(50% + ${p.x * props.unit}px)`,
    top: `calc(50% - ${p.y * props.unit}px)`,
    width: `${layout.nodes.DuelLpText.size.x * props.unit}px`,
    height: `${layout.nodes.DuelLpText.size.y * props.unit}px`,
    transform: `translate(-50%, -50%) scale(${p.scale})`,
    opacity: p.alpha,
    fontSize: `${p.fontSize * props.unit}px`,
    color: `rgb(${color(e).join(',')})`,
    WebkitTextStroke: `${((_OutlineWidth * _ScaleRatioA * _GradientScale * p.fontSize) / layout.lpText.pointSize) * props.unit}px black`,
  };
}
function effectiveSpeed() {
  if (props.presentationPaused) return 0;
  const speed = typeof props.speed === 'number' && Number.isFinite(props.speed) && props.speed > 0 ? props.speed : 1;
  return speed * (props.timeScale ?? 1);
}
function clear() {
  pending.length = 0;
  tween?.kill();
  tween = undefined;
  entries.value = [];
  lpScale.value = 1;
  lpColor.value = 'white';
}
watch(effectiveSpeed, () => {
  tween?.timeScale?.(effectiveSpeed());
});
watch(
  () => [props.session, props.value, props.change?.id, props.player ?? props.side] as const,
  ([session, value, changeId, player], previous) => {
    if (!previous || session !== previous[0] || player !== previous[3]) {
      clear();
      display.value = displayLifePoints(value);
      return;
    }
    if (!props.change || props.change.player !== player || props.change.delta === 0 || previous[2] === changeId) {
      if (previous[1] !== value) {
        clear();
        display.value = displayLifePoints(value);
      }
      return;
    }
    // Keep an unread popup on screen. Once counting starts we can retarget
    // immediately from the visible value without replaying its sound.
    if (entries.value.length && (!entries.value[0].sounded || pending.length)) {
      pending.push(props.change);
    } else animateChange(props.change);
  },
  { immediate: true },
);
function animateChange(change: NativeLifeChange) {
  tween?.kill();
  const entry: Entry = {
    id: ++sequence, from: change.from, to: change.to, countFrom: display.value, time: 0, sounded: false,
  };
  entries.value = [entry];
  const target = entries.value[0];
  // SE_COST_DAMAGE belongs to FieldOrchestrator; this component owns LP counting sounds.
  tween = gsap.to(target, {
    time: props.stop ?? lpChangeDuration,
    duration: props.stop ?? lpChangeDuration,
    ease: 'none',
    onUpdate: () => {
      if (entries.value[0] !== target) return;
      const p = pose({ ...target, from: target.countFrom });
      if (!p.countStarted) return;
      display.value = p.life;
      lpScale.value = p.lpScale;
      lpColor.value = `rgb(${color(target).map(c => 255 + (c - 255) * p.tint).join(',')})`;
      if (!target.sounded) {
        target.sounded = true;
        void fieldSoundPlayer.playSound(
          `SE_LP_${entry.to < entry.from ? 'COUNT' : 'RECOVERY'}_${props.side ? 'RIVAL' : 'PLAYER'}`,
          1, () => entries.value[0] === target,
          { clock: 'duel' },
        );
      }
    },
    onComplete: () => {
      if (entries.value[0] !== target || props.stop !== undefined) return;
      tween = undefined;
      entries.value = [];
      display.value = displayLifePoints(entry.to);
      lpScale.value = 1;
      lpColor.value = 'white';
      const next = pending.shift();
      if (next) animateChange(next);
    },
  });
  tween?.timeScale?.(effectiveSpeed());
}
onBeforeUnmount(clear);
</script>
<style scoped>
.source-life-value {
  font-family: MDSourceLP, sans-serif;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  white-space: nowrap;
}
.source-lp-popup {
  position: absolute;
  z-index: 70;
  display: grid;
  place-items: center;
  pointer-events: none;
  font-family: MDSourceLP, sans-serif;
  font-weight: 400;
  line-height: 1;
  paint-order: stroke fill;
}
.source-damage-frame {
  position: absolute;
  inset: 0;
  z-index: 65;
  background-size: 100% 100%;
  pointer-events: none;
}
</style>
