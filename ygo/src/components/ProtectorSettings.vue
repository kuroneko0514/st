<template>
  <fieldset class="protector-settings" aria-label="卡背设置">
    <legend>卡背</legend>
    <label v-for="side in [0, 1] as const" :key="side">
      {{ side === 0 ? '我方卡背' : '对方卡背' }}
      <select :aria-label="side === 0 ? '我方卡背' : '对方卡背'" :value="choices[side]"
        :disabled="!initialized || loading[side]" @change="change(side, Number(($event.target as HTMLSelectElement).value))">
        <option v-for="item in protectorItems" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
    </label>
    <p v-if="!initialized || loading.some(Boolean)" role="status">正在加载卡背…</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { protectorItems } from '../core/cards/SourceCardProtectors';
import type { CardModelRuntime } from '../core/cards/CardModelRuntime';
import { readDuelPreference, saveDuelPreference } from '../core/duel/DuelPreferences';
const props = defineProps<{ cards: CardModelRuntime }>();
const emit = defineEmits<{ loading: [value: boolean] }>();
const choices = reactive([1070001, 1070001]), loading = reactive([false, false]);
const initialized = ref(false), error = ref('');
const storageKey = 'mdpro3-protector-appearance';
let disposed = false;
watch(() => !initialized.value || loading.some(Boolean), value => emit('loading', value), { immediate: true });
onUnmounted(() => { disposed = true; emit('loading', false); });
async function change(side: 0 | 1, id: number, persist = true) {
  loading[side] = true; error.value = '';
  try {
    if (await props.cards.setProtector(side, id) && !disposed) {
      choices[side] = props.cards.protectors.choices[side];
      if (persist) saveDuelPreference(storageKey, choices);
    }
  } catch (cause) {
    error.value = '卡背加载失败，当前选择已保留。';
    console.error('[ProtectorSettings]', side, id, cause);
  } finally { loading[side] = false; }
}
onMounted(async () => {
  try {
    await props.cards.protectors.ready;
    const saved = readDuelPreference(storageKey);
    if (Array.isArray(saved)) await Promise.all(([0, 1] as const).map(side =>
      protectorItems.some(item => item.id === saved[side]) ? change(side, saved[side], false) : undefined));
  } catch (cause) { error.value = '卡背设置读取失败。'; console.error('[ProtectorSettings]', cause); }
  finally { initialized.value = true; }
});
</script>

<style scoped>
.protector-settings { display: grid; gap: 8px; min-width: 0; margin: 0; padding: 10px; border: 1px solid #54709180; border-radius: 8px; }
label { display: grid; grid-template-columns: 5em minmax(0, 1fr); align-items: center; gap: 8px; }
select { min-width: 0; width: 100%; color: inherit; background: #142338; border: 1px solid #547091; border-radius: 4px; padding: 6px; }
p { margin: 0; } [role="alert"] { color: #ffafaf; }

@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .protector-settings, label { min-width: 0; overflow-wrap: anywhere; }
  select { min-height: 40px; box-sizing: border-box; }
}
</style>
