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
      <button v-if="sent && !postReportPromptOpen && inHostedFrame" type="button" @click="postReportPromptOpen = true">
        关闭窗口
      </button>
    </footer>
    <div v-if="postReportPromptOpen" class="post-report-prompt-backdrop" role="dialog" aria-modal="true" aria-labelledby="post-report-prompt-title">
      <div class="post-report-prompt">
        <h2 id="post-report-prompt-title">战报已发送 · 选择窗口处理方式</h2>
        <p class="post-report-desc">
          选择<strong>「热待机」</strong>会让决斗引擎继续在后台待机，下一局决斗无需重新加载即可快速进入。待机期间会自动暂停 3D 画面渲染与背景音乐（几乎不占 CPU / GPU），但仍会占用一定内存。
        </p>
        <p class="post-report-desc">
          如果设备内存较紧，也可以选择<strong>「彻底关闭」</strong>释放全部内存（下一局会重新加载）。
        </p>
        <label class="post-report-remember">
          <input type="checkbox" v-model="rememberPostReportChoice" />
          <span>下次默认选择本次选项（之后可随时在决斗「设置 → 画质与性能」中修改）</span>
        </label>
        <div class="post-report-actions">
          <button type="button" class="post-report-btn primary" @click="choosePostReportAction('standby')">
            热待机（后台保留 · 下一局秒开）
          </button>
          <button type="button" class="post-report-btn" @click="choosePostReportAction('close')">
            彻底关闭（释放全部内存）
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Card } from '../core/deck/DeckEditorModel';
import type { NativeState } from '../core/duel/NativeDuelClient';
import { battleReportMessage, buildDuelBattleReport, type DuelBattleReport, type DuelBattleReportInput } from '../core/duel/DuelBattleReport';
import { sendDuelBattleReport, type BattleReportChatTarget } from '../core/duel/DuelBattleReportChat';
import { duelBattleReportDraft, submitDuelBattleReportDraft } from '../core/duel/DuelBattleReportDraft';
import { readPostReportWindowAction, savePostReportWindowAction } from '../core/duel/DuelPreferences';
import { fieldBgmPlayer } from '../core/audio/FieldBgmPlayer';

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
const postReportPromptOpen = ref(false);
const rememberPostReportChoice = ref(true);
const inHostedFrame =
  typeof window !== 'undefined' && window.parent && window.parent !== window && typeof location !== 'undefined';
function applyPostReportWindowAction(action: 'standby' | 'close') {
  postReportPromptOpen.value = false;
  if (!inHostedFrame) return;
  if (action === 'standby') {
    fieldBgmPlayer.stopBgm();
    window.parent.postMessage({ type: 'mdpro3-duel:minimize' }, location.origin);
    return;
  }
  window.parent.postMessage({ type: 'mdpro3-duel:close' }, location.origin);
}
function choosePostReportAction(action: 'standby' | 'close') {
  if (rememberPostReportChoice.value) {
    savePostReportWindowAction(action);
  }
  applyPostReportWindowAction(action);
}
async function send() {
  const current = selectedReport.value, target = props.target;
  if (disposed || !props.canSend || !current || !target || loading.value || sending.value || sent.value) return;
  const session = props.state.session, sendRevision = revision, submitted = draft.value;
  if (current.session !== session) return;
  await submitDuelBattleReportDraft(submitted, async action => {
    const result = await sendDuelBattleReport(current, action, target);
    console.info('[MDPro3-ST] Battle report delivery confirmed', result);
    return result;
  });
  if (disposed || sendRevision !== revision || session !== props.state.session) return;
  if ((submitted.status === 'sent' || submitted.status === 'already-sent') && inHostedFrame) {
    const mode = readPostReportWindowAction();
    if (mode === 'standby' || mode === 'close') {
      applyPostReportWindowAction(mode);
    } else {
      rememberPostReportChoice.value = true;
      postReportPromptOpen.value = true;
    }
  }
}
watch(() => props.state.session, () => {
  revision++;
  report.value = null;
  loadError.value = '';
  loading.value = false;
  postReportPromptOpen.value = false;
});
watch(() => props.busy, isBusy => {
  if (isBusy) postReportPromptOpen.value = false;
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
.post-report-prompt-backdrop {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(2, 6, 16, 0.84);
}
.post-report-prompt {
  box-sizing: border-box;
  width: min(520px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 20px 22px;
  border: 1px solid rgba(223, 223, 179, 0.55);
  background: linear-gradient(180deg, rgba(11, 24, 48, 0.97), rgba(4, 10, 24, 0.98));
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.72);
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #edf4ff;
}
.post-report-prompt h2 {
  margin: 0;
  font-size: clamp(16px, 1.8vw, 20px);
  font-weight: 600;
  color: #e8e2a6;
  letter-spacing: 0.04em;
}
.post-report-desc {
  margin: 0;
  font-size: clamp(13px, 1.25vw, 15px);
  line-height: 1.6;
  color: #d6e4f7;
}
.post-report-desc strong {
  color: #fff3b0;
}
.post-report-remember {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgba(148, 197, 255, 0.25);
  background: rgba(15, 36, 70, 0.55);
  font-size: clamp(12.5px, 1.2vw, 14px);
  line-height: 1.45;
  color: #d9ecff;
  cursor: pointer;
}
.post-report-remember input[type='checkbox'] {
  flex: none;
  width: 17px;
  height: 17px;
  margin: 2px 0 0;
  accent-color: #38bdf8;
}
.post-report-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}
.post-report-btn {
  flex: 1 1 180px;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid rgba(148, 163, 184, 0.55);
  background: rgba(24, 34, 54, 0.92);
  color: #e2e8f0;
  font: inherit;
  font-size: clamp(13px, 1.25vw, 15px);
  cursor: pointer;
}
.post-report-btn.primary {
  border-color: rgba(125, 211, 252, 0.85);
  background: linear-gradient(180deg, rgba(16, 89, 148, 0.95), rgba(10, 56, 102, 0.96));
  color: #ffffff;
  font-weight: 600;
}
.post-report-btn:hover {
  filter: brightness(1.12);
}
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
