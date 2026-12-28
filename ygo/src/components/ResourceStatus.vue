<template>
  <aside v-if="(!props.hideLoading && loading) || count || progress.storageWarning || recovered || retryError" class="resource-status" aria-label="资源加载状态" aria-live="polite">
    <span v-if="!props.hideLoading && loading">正在准备资源 {{ progress.loaded }} · 本地读取 {{ progress.hits }} · 网络请求 {{ progress.network }} · 待载入 {{ progress.active + progress.queued }}</span>
    <span v-if="count">{{ count }} 项资源未能加载</span>
    <button type="button" v-if="count || retryError" :disabled="retrying" @click="retry">{{ retrying ? '正在重试…' : '重试失败资源' }}</button>
    <span v-if="retryError">{{ retryError }}</span>
    <span v-if="progress.storageWarning">浏览器未能保存部分缓存，本次仍可加载。</span>
    <template v-if="recovered && !count"><span>资源已恢复。可以继续操作，或在界面无法使用时重新载入游戏。</span><button type="button" @click="reload">重新载入游戏</button><button type="button" @click="recovered = false">关闭提示</button></template>
  </aside>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { onResourceProgress, resourceProgress } from '../core/resources/ResourceLoader';
import { retryMediaResources } from '../core/resources/ResourceMedia';
import { retryResourceStyles } from '../core/resources/ResourceStyles';
const props = withDefaults(defineProps<{ hideLoading?: boolean }>(), { hideLoading: false });
const progress = ref(resourceProgress()), retrying = ref(false), recovered = ref(false);
const retryError = ref('');
const count = computed(() => Object.keys(progress.value.failures).length);
const loading = computed(() => progress.value.active + progress.value.queued > 0);
let disposed = false;
const off = onResourceProgress(() => { progress.value = resourceProgress(); });
onBeforeUnmount(() => { disposed = true; off(); });
async function retry() {
  const isDisposed = () => typeof disposed !== 'undefined' && disposed;
  if (isDisposed() || retrying.value) return;
  retrying.value = true;
  recovered.value = false;
  retryError.value = '';
  try {
    const result = await retryMediaResources();
    if (isDisposed()) return;
    retryResourceStyles();
    window.dispatchEvent(new Event('mdpro3:resources-retried'));
    recovered.value = result.failed === 0;
  } catch (error) {
    if (isDisposed()) return;
    console.error('[ResourceStatus] 资源重试失败', error);
    retryError.value = '资源重试失败，请检查资源是否可用后再试。';
  } finally {
    if (!isDisposed()) retrying.value = false;
  }
}
function reload() { window.location.reload(); }
</script>
<style scoped>
.resource-status { position: fixed; z-index: 1000; bottom: 8px; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; box-sizing: border-box; max-height: calc(100dvh - 16px); overflow-y: auto; overscroll-behavior: contain; overflow-wrap: anywhere; gap: 10px; align-items: center; max-width: 90vw; padding: 7px 12px; background: #101827ed; color: #fff; border: 1px solid #60758f; font: 13px sans-serif; }
button { min-height: 40px; background: #223d59; color: white; border: 1px solid #829ab3; padding: 5px 8px; cursor: pointer; }
</style>
