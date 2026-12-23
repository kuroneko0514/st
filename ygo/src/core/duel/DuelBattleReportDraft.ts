import { reactive } from 'vue';

type SendResult = 'sent' | 'already-sent';
type Draft = {
  action: string;
  status: 'editing' | 'sending' | SendResult;
  error: string;
};
const drafts = new Map<string, Draft>();

export function duelBattleReportDraft(session: string): Draft {
  const draft = drafts.get(session) ?? reactive<Draft>({ action: '', status: 'editing', error: '' });
  drafts.set(session, draft);
  return draft;
}

/** A send can settle while the result component is unmounted. */
export async function submitDuelBattleReportDraft(draft: Draft, send: (action: string) => Promise<SendResult>) {
  if (draft.status !== 'editing') return;
  draft.status = 'sending';
  draft.error = '';
  try {
    draft.status = await send(draft.action);
  } catch (error) {
    draft.status = 'editing';
    console.warn('[MDPro3-ST] Battle report delivery failed', error);
    draft.error = error instanceof Error ? error.message : String(error);
  }
}
