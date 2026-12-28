<template>
  <section class="mate-settings" aria-label="桌宠与伴侣台设置">
    <h3>桌宠与伴侣台</h3>
    <div v-for="side in [0, 1] as const" :key="side" class="mate-side">
      <h4>{{ side === 0 ? '我方' : '对方' }}</h4>
      <label v-for="kind in ['mate', 'stand'] as const" :key="kind">
        {{ kind === 'mate' ? '桌宠' : '伴侣台' }}
        <select
          :aria-label="`${side === 0 ? '我方' : '对方'}${kind === 'mate' ? '桌宠' : '伴侣台'}`"
          :value="choices[side][kind]" :disabled="!initialized || loading[side][kind]"
          @change="change(side, kind, Number(($event.target as HTMLSelectElement).value))">
          <option :value="0">无</option>
          <option
            v-for="item in (kind === 'mate' ? catalog?.mates : catalog?.stands)?.filter(item => item.available && (kind === 'stand' || !premiumMateRule(item.id) || premiumMateRule(item.id)!.baseId === item.id))" :key="item.id"
            :value="item.id">
            {{ item.name }}
          </option>
        </select>
        <span v-if="loading[side][kind]" role="status">加载中…</span>
      </label>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<script setup lang="ts">
import { resourceFetch } from '../core/resources/ResourceLoader';

import { assetURL } from "../core/resources/ResourceConfig";

import { onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import type { SourceDuelPeripherals } from '../core/renderer/SourceDuelPeripherals';
import { premiumMateRule } from '../core/renderer/SourcePremiumMate';
import { readDuelPreference, saveDuelPreference } from '../core/duel/DuelPreferences';

type Item = { id: number; name: string; available: boolean; secondFace: boolean; prefabs: Record<string, string> };
type Catalog = { mates: Item[]; stands: Item[] };
const props = defineProps<{ peripherals: SourceDuelPeripherals; autoOpponent?: boolean }>();
const emit = defineEmits<{ loading: [value: boolean]; manualOpponentChange: [kind: 'mate' | 'stand'] }>();
const catalog = ref<Catalog>();
const initialized = ref(false);
const choices = reactive([{ mate: 1000001, stand: 1110001 }, { mate: 1000001, stand: 1110001 }]);
const loading = reactive([{ mate: false, stand: false }, { mate: false, stand: false }]);
const error = ref('');
const storageKey = 'mdpro3-mate-appearance';
watch(() => !initialized.value || loading.some(side => side.mate || side.stand), value => emit('loading', value), { immediate: true });
onUnmounted(() => emit('loading', false));

async function change(side: 0 | 1, kind: 'mate' | 'stand', id: number, persist = true) {
  loading[side][kind] = true;
  error.value = '';
  const items = kind === 'mate' ? catalog.value!.mates : catalog.value!.stands;
  const model = id ? items.find(item => item.id === id)!.prefabs[kind === 'mate' ? 'model' : side === 0 ? 'near' : 'far'] : undefined;
  try {
    if (await props.peripherals.replace(side, kind, id, model)) {
      choices[side][kind] = props.peripherals.inspect().choices[side][kind];
      if (persist) {
        saveDuelPreference(storageKey, choices);
        if (side === 1) emit('manualOpponentChange', kind);
      }
    }
  } catch (cause) {
    error.value = '外观加载失败，当前选择已保留。';
    console.error('[MateSettings]', side, kind, id, cause);
  } finally {
    loading[side][kind] = false;
  }
}
onMounted(async () => {
  try {
    catalog.value = await (await resourceFetch(assetURL('mates/catalog.json'))).json();
    await props.peripherals.ready;
    Object.assign(choices, props.peripherals.inspect().choices);
    const previous = readDuelPreference(storageKey);
    const sidesToRestore: ReadonlyArray<0 | 1> = props.autoOpponent ? [0] : [0, 1];
    if (Array.isArray(previous)) {
      await Promise.all(sidesToRestore.map(async side => {
        for (const kind of ['stand', 'mate'] as const) {
          const id = previous[side]?.[kind];
          const items = kind === 'mate' ? catalog.value!.mates : catalog.value!.stands;
          if ((id === 0 || items.some(item => item.available && item.id === id)) && id !== choices[side][kind])
            await change(side, kind, id, false);
        }
      }));
    }
  } catch (cause) {
    error.value = '外观设置加载失败，请重新打开后重试。';
    console.error('[MateSettings]', cause);
  } finally {
    initialized.value = true;
  }
});
</script>

<style scoped>
.mate-settings { display: grid; gap: .7rem; color: inherit; }
.mate-settings h3, .mate-settings h4 { margin: 0; }
.mate-side { display: grid; gap: .5rem; padding: .6rem; border: 1px solid #6e8394; border-radius: .4rem; }
label { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; }
select { flex: 1; min-width: 0; max-width: 100%; color: #edf6ff; background: #102232; padding: .35rem; }
p { margin: 0; }

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .mate-settings, label, .mate-side { min-width: 0; overflow-wrap: anywhere; }
  select { min-height: 40px; box-sizing: border-box; }
}
</style>
