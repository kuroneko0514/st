<template>
  <section class="source-window source-battle-report" aria-labelledby="battle-report-title" @keydown.stop>
    <div class="report-scroll">
      <header>
        <div>
          <h1 id="battle-report-title">{{ outcome }}</h1>
          <p>决斗战报</p>
        </div>
        <span v-if="report && !publicMode" class="report-count">{{ report.eventCount }} 步记录 · {{ report.cardCount }} 种卡片</span>
      </header>
      <div class="report-options">
        <select v-model="publicMode" aria-label="战报范围" :disabled="sending || sent">
          <option :value="false">完整战报</option>
          <option :value="true">公开摘要</option>
        </select>
        <span>目标聊天：<bdi>{{ targetName }}</bdi></span>
        <span>发送正文预览</span>
      </div>
      <div class="report-body" tabindex="0" aria-label="发送正文预览" :aria-busy="loading">
        <p v-if="loading" role="status">正在整理本局战报…</p>
        <pre v-else-if="selectedReport">{{ battleReportMessage(selectedReport, draft.action) }}</pre>
        <p v-else>战报暂时无法读取。请重试，当前对局仍然保留。</p>
      </div>
      <label class="report-action-label" for="battle-report-action">接下来的行动</label>
      <textarea
        id="battle-report-action" v-model="draft.action" rows="3" placeholder="写下决斗结束后，你想说的话或接下来的行动…"
        :disabled="sending || sent" />
      <p v-if="error" class="report-error" role="alert">{{ error }}</p>
      <p v-else class="report-status" role="status">{{ sent ? '已写入酒馆聊天。' : canSend ? (publicMode ? '摘要隐藏双方牌表与卡名。请检查你填写的行动。' : '完整战报包含双方牌表、手牌、卡片效果与行动。') : target ? '请回到本局所属的聊天后发送。' : '本局没有关联的酒馆聊天。' }}</p>
    </div>
    <footer>
      <button type="button" :disabled="sending || busy" @click="emit('rematch')">再战</button>
      <button v-if="!report && !loading" type="button" @click="load">重试</button>
      <button type="button" :disabled="!canSend || !selectedReport || loading || sending || sent" @click="send">
        {{ sending ? '发送中…' : sent ? '已发送' : '发送' }}
      </button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Card } from '../core/deck/DeckEditorModel';
import type { NativeState } from '../core/duel/NativeDuelClient';
import { battleReportMessage, buildDuelBattleReport, type DuelBattleReport, type DuelBattleReportInput } from '../core/duel/DuelBattleReport';
import { sendDuelBattleReport, type BattleReportChatTarget } from '../core/duel/DuelBattleReportChat';
import { duelBattleReportDraft, submitDuelBattleReportDraft } from '../core/duel/DuelBattleReportDraft';

const props = defineProps<{ state: NativeState; catalog: ReadonlyMap<number, Card>; busy: boolean;
  target: BattleReportChatTarget | null; canSend: boolean; readReport: () => Promise<DuelBattleReportInput> }>();
const emit = defineEmits<{ rematch: [] }>();
const report = ref<DuelBattleReport | null>(null), loading = ref(false), loadError = ref('');
// Keep the scope with the session draft across unmounts and delivery retries.
type ReportDraft = ReturnType<typeof duelBattleReportDraft> & { publicMode?: boolean };
const draft = computed<ReportDraft>(() => duelBattleReportDraft(props.state.session));
const publicMode = computed({
  get: () => draft.value.publicMode ?? false,
  set: (value: boolean) => { draft.value.publicMode = value; },
});
const selectedReport = computed(() => {
  const full = report.value;
  if (!publicMode.value) return full;
  return full?.publicSummary ? { ...full, text: full.publicSummary } : null;
});
const targetName = computed(() => {
  const key = props.target?.key;
  if (!key) return '未关联';
  try {
    const ids = JSON.parse(key);
    if (Array.isArray(ids) && typeof ids[2] === 'string') return ids[2];
  } catch { /* Older hosts may provide a plain chat name. */ }
  return key;
});
const sending = computed(() => draft.value.status === 'sending');
const sent = computed(() => draft.value.status === 'sent' || draft.value.status === 'already-sent');
const error = computed(() => draft.value.error || loadError.value);
const outcome = computed(() => props.state.winner?.player === 2 ? 'DRAW' : props.state.winner?.player === 0 ? 'VICTORY' : 'DEFEAT');
let revision = 0, disposed = false;
async function load() {
  if (!props.catalog.size || !props.state.winner) return;
  const current = ++revision, session = props.state.session;
  loading.value = true; loadError.value = '';
  try {
    const input = await props.readReport();
    if (disposed || current !== revision) return;
    if (input.state.session !== session || !input.state.winner) throw Error('服务中的对局已经变化，不能把另一局写入本局战报。');
    report.value = buildDuelBattleReport(input, props.catalog);
    console.info('[MDPro3-ST] Battle report ready', { events: report.value.eventCount, cards: report.value.cardCount });
  } catch (cause) {
    if (!disposed && current === revision) loadError.value = cause instanceof Error ? cause.message : String(cause);
  } finally { if (!disposed && current === revision) loading.value = false; }
}
async function send() {
  const current = selectedReport.value, target = props.target;
  if (!props.canSend || !current || !target || loading.value || sending.value || sent.value) return;
  await submitDuelBattleReportDraft(draft.value, async action => {
    const result = await sendDuelBattleReport(current, action, target);
    console.info('[MDPro3-ST] Battle report delivery confirmed', result);
    return result;
  });
  if ((draft.value.status === 'sent' || draft.value.status === 'already-sent') &&
      typeof window !== 'undefined' && window.parent && window.parent !== window && typeof location !== 'undefined') {
    window.parent.postMessage({ type: 'mdpro3-duel:close' }, location.origin);
  }
}
watch(() => props.state.session, () => {
  revision++;
  report.value = null;
  loadError.value = '';
  loading.value = false;
});
watch(() => [props.state.session, props.catalog.size], () => { void load(); }, { immediate: true });
onBeforeUnmount(() => { disposed = true; revision++; });
</script>

<style scoped>
.source-battle-report { position: relative; box-sizing: border-box; pointer-events: auto; padding: clamp(14px, 2vw, 25px); color: #fff; background: rgba(0, 0, 1, .94) var(--line); background-size: calc(256px * var(--u)) calc(256px * var(--u)); width: min(1100px, 92%); max-height: 90%; display: flex; flex-direction: column; min-height: 0; gap: clamp(8px, 1.2vh, 16px); font-size: clamp(13px, 1.35vw, 18px); }
.source-battle-report::before { content: ''; position: absolute; inset: calc(-29px * var(--u)); border: calc(49px * var(--u)) solid transparent; border-image-source: var(--frame); border-image-slice: 48.5 49.5; pointer-events: none; }
.source-battle-report header { flex: none; display: flex; align-items: center; justify-content: space-between; margin-bottom: 0; gap: 12px; }
.source-battle-report h1 { margin: 0; font-size: clamp(22px, 3vw, 40px); font-weight: 400; letter-spacing: .12em; color: #dfdfb3; }
.source-battle-report header p { margin: 4px 0 0; font-size: clamp(14px, 1.5vw, 21px); }
.report-options { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; overflow-wrap: anywhere; }
.report-options select { font: inherit; color: white; background: #17171c; padding: 6px; }
.report-count { font-size: clamp(12px, 1.1vw, 16px); color: #c8c8cf; text-align: right; }
.report-body { min-height: 100px; flex: 1 1 350px; overflow: auto; overscroll-behavior: contain; padding: 12px 16px; border: 1px solid #77777d; background: #030308b8; scrollbar-color: #a5a5ab #17171c; }
.report-body pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; line-height: 1.7; }
.report-action-label { flex: none; }
.source-battle-report textarea { box-sizing: border-box; flex: none; width: 100%; min-height: 64px; max-height: 140px; resize: vertical; padding: 10px 12px; color: #fff; border: 1px solid #929298; background: #08080ed9; font: inherit; line-height: 1.5; }
.source-battle-report textarea:focus-visible, .report-body:focus-visible { outline: 2px solid #dddf9d; outline-offset: 2px; }
.report-error, .report-status { flex: none; margin: 0; font-size: clamp(12px, 1.1vw, 15px); line-height: 1.4; }
.report-error { color: #ffb5b5; }
.report-status { color: #c8c8cf; }
.source-battle-report footer { display: flex; justify-content: center; gap: clamp(12px, 3vw, 40px); flex: none; }
.source-battle-report footer button { background: none; border: solid transparent; border-width: 17px 11.5px 11.5px 17px; border-image-source: var(--button); border-image-slice: 34 23 23 34 fill; padding: 4px 20px; min-width: 125px; min-height: 44px; font: inherit; color: #fff; cursor: pointer; }
.source-battle-report footer button:hover:not(:disabled) { border-image-source: var(--button-hover); }
.source-battle-report footer button:active:not(:disabled) { border-image-source: var(--button-press); }
.source-battle-report footer button:focus-visible { outline: 2px solid #dddf9d; outline-offset: 2px; }
.source-battle-report footer button:disabled { opacity: .5; cursor: default; }
@media (max-width: 600px) { .source-battle-report { width: 92%; max-height: 92%; padding: 14px; gap: 8px; } .source-battle-report header { flex-wrap: wrap; } .report-count { text-align: left; } .report-body { padding: 8px; } .source-battle-report footer button { min-width: 100px; padding: 6px 15px; } }
@media (max-height: 520px) {
  .source-battle-report { max-height: 94%; padding: 10px; gap: 5px; font-size: 13px; }
  .source-battle-report h1 { font-size: 22px; line-height: 1.2; }
  .source-battle-report header p { margin-top: 2px; font-size: 12px; }
  .report-body { min-height: 32px; padding: 6px; }
  .source-battle-report textarea { height: 48px; min-height: 48px; max-height: 64px; padding: 6px; }
  .source-battle-report footer button { min-height: 44px; padding: 2px 12px; border-width: 11px 8px 8px 11px; }
}

.report-scroll { display: contents; }
@media (max-width: 960px), (max-height: 500px), (pointer: coarse) {
  .source-battle-report {
    max-height: 94%;
    max-height: min(94%, calc(100dvh - 16px));
    overflow-wrap: anywhere;
  }
  .report-scroll {
    display: flex;
    flex-direction: column;
    gap: inherit;
    min-height: 0;
    overflow-y: auto;
  }
  .report-scroll, .report-body, .source-battle-report textarea {
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .report-body { min-height: 96px; }
  .source-battle-report footer { flex-wrap: wrap; gap: 6px; }
  .source-battle-report footer button {
    flex: 1 1 76px;
    min-width: 0;
    max-width: 160px;
    padding: 2px;
    border-width: 10px 6px;
  }
}
</style>
