import { battleReportMessage, type DuelBattleReport } from './DuelBattleReport';
import {
  nativeChatTargetKey,
  resolveNativeTavernContext,
  unpersistedNativeEntries,
  type NativeTavernContext,
} from './TavernChatBridge';

export class UnknownReportWrite extends Error {
  readonly status = 'unknown';
  constructor(cause?: unknown) {
    super('战报保存结果不确定，已保留草稿。请重新载入本局聊天并核对后再发送。', { cause });
  }
}

// A rejected native save may have persisted remotely. Never infer failure from
// the local rollback. Keep the fence across iframe reopens in this tab.
const uncertainWrites = new Set<string>();
function uncertain(key: string) {
  try { return uncertainWrites.has(key) || sessionStorage.getItem(key) === 'unknown'; }
  catch { return uncertainWrites.has(key); }
}
function markUncertain(key: string, value: boolean) {
  if (value) uncertainWrites.add(key);
  else uncertainWrites.delete(key);
  try {
    if (value) sessionStorage.setItem(key, 'unknown');
    else sessionStorage.removeItem(key);
  } catch { /* Storage may be unavailable in embedded contexts. */ }
}

export interface BattleReportChatTarget { key: string }
export interface BattleReportChatHost {
  target(): BattleReportChatTarget | null;
  messages(): Array<{ message: string; extra: Record<string, unknown> }>;
  create(message: string, session: string, expectedTargetKey?: string): Promise<void>;
}

/**
 * Creates a BattleReportChatHost backed directly by SillyTavern 1.18+'s native getContext() API.
 * Saves the appended message before rendering it in the active chat.
 */
export function createNativeTavernChatHost(
  getContext: () => NativeTavernContext | null = resolveNativeTavernContext,
): BattleReportChatHost {
  return {
    target() {
      const key = nativeChatTargetKey(getContext());
      return key ? { key } : null;
    },
    messages() {
      const ctx = getContext();
      if (!ctx || !Array.isArray(ctx.chat)) return [];
      return ctx.chat
        .filter(m => !unpersistedNativeEntries.has(m))
        .map(m => ({
          message: typeof m.mes === 'string' ? m.mes : '',
          extra: (m.extra && typeof m.extra === 'object' ? m.extra : {}) as Record<string, unknown>,
        }));
    },
    async create(message, session, expectedTargetKey) {
      const ctx = getContext();
      if (!ctx || !Array.isArray(ctx.chat) || typeof ctx.addOneMessage !== 'function' || typeof ctx.saveChat !== 'function') {
        throw Error('当前 SillyTavern 宿主缺少原生聊天写入接口（addOneMessage / saveChat）。');
      }
      const initialKey = nativeChatTargetKey(ctx);
      if (expectedTargetKey !== undefined && initialKey !== expectedTargetKey) {
        throw Error('当前聊天已切换，请回到本局所属的聊天再发送。');
      }
      const chatRef = ctx.chat;
      const isActive = () => {
        const current = getContext();
        return nativeChatTargetKey(current) === initialKey && current?.chat === chatRef;
      };
      const entry = {
        name: ctx.name1 || 'You',
        is_user: true,
        is_system: false,
        send_date: new Date().toISOString(),
        mes: message,
        extra: { mdpro3_battle_report: { version: 1, session } },
      };
      unpersistedNativeEntries.add(entry);
      try {
        chatRef.push(entry);
        if (!isActive()) {
          throw Error('当前聊天已切换，请回到本局所属的聊天再发送。');
        }
        try {
          await ctx.saveChat();
        } catch (cause) {
          // A pre-dispatch rejection is safe to retry. Transport failures
          // (including timeouts and lost responses) have no such guarantee.
          if ((cause as { persisted?: boolean } | null)?.persisted === false ||
              (cause instanceof Error && cause.message === 'offline')) throw cause;
          throw new UnknownReportWrite(cause);
        }
      } catch (error) {
        const idx = chatRef.lastIndexOf(entry);
        if (idx >= 0) chatRef.splice(idx, 1);
        throw error;
      } finally {
        unpersistedNativeEntries.delete(entry);
      }
      const messageId = chatRef.indexOf(entry);
      if (messageId >= 0 && isActive()) {
        try {
          ctx.addOneMessage(entry, {
            forceId: messageId,
            ...(messageId < chatRef.length - 1 ? { insertBefore: messageId + 1 } : {}),
          });
        }
        catch (error) { console.error('[MDPro3-ST] 已保存战报，当前楼层显示失败', error); }
      }
    },
  };
}

const nativeHost = createNativeTavernChatHost();

interface TavernHelperChatGlobals {
  SillyTavern?: {
    characterId?: string | number | null;
    groupId?: string | number | null;
    getCurrentChatId?: () => string | null | undefined;
  };
  getChatMessages?: (range: string) => Array<{ message: string; extra: Record<string, unknown> }>;
  createChatMessages?: (
    messages: Array<{ role: 'user'; message: string; extra: Record<string, unknown> }>,
    options: { refresh: 'affected' },
  ) => Promise<void>;
}

function tavernHelperGlobals(): TavernHelperChatGlobals | null {
  const g = globalThis as unknown as TavernHelperChatGlobals;
  if (
    g.SillyTavern &&
    typeof g.SillyTavern.getCurrentChatId === 'function' &&
    typeof g.createChatMessages === 'function' &&
    typeof g.getChatMessages === 'function'
  ) {
    return g;
  }
  return null;
}

/**
 * Unified chat host: prefers SillyTavern 1.18+ native UI Extension context (same-origin parent/current window),
 * and stays compatible with TavernHelper embedded globals. Never calls any generation or model API.
 */
export const battleReportChatHost: BattleReportChatHost = {
  target() {
    const native = nativeHost.target();
    if (native) return native;
    const g = tavernHelperGlobals();
    if (!g) return null;
    const chat = g.SillyTavern!.getCurrentChatId!();
    return chat ? { key: JSON.stringify([g.SillyTavern!.characterId, g.SillyTavern!.groupId, chat]) } : null;
  },
  messages() {
    if (nativeHost.target()) return nativeHost.messages();
    const g = tavernHelperGlobals();
    if (!g) return [];
    return g.getChatMessages!('0-{{lastMessageId}}');
  },
  create(message, session, expectedTargetKey) {
    if (nativeHost.target()) return nativeHost.create(message, session, expectedTargetKey);
    const g = tavernHelperGlobals();
    if (!g) return Promise.reject(Error('未连接酒馆聊天。'));
    if (expectedTargetKey !== undefined) {
      const chat = g.SillyTavern!.getCurrentChatId!();
      const currentKey = chat ? JSON.stringify([g.SillyTavern!.characterId, g.SillyTavern!.groupId, chat]) : null;
      if (currentKey !== expectedTargetKey) {
        return Promise.reject(Error('当前聊天已切换，请回到本局所属的聊天再发送。'));
      }
    }
    return g.createChatMessages!(
      [{ role: 'user', message, extra: { mdpro3_battle_report: { version: 1, session } } }],
      { refresh: 'affected' },
    );
  },
};

export function captureBattleReportChat(): BattleReportChatTarget | null {
  try { return battleReportChatHost.target(); }
  catch (error) { console.warn('[MDPro3-ST] 无法读取当前聊天', error); return null; }
}

// Native saveChat persists the entire chat, including other sessions' staged rows.
const chatWrites = new Map<string, Promise<unknown>>();
const pending = new Map<string, Promise<'sent' | 'already-sent'>>();

/** Persist one user message. Re-read metadata after remount or an uncertain write, never auto-generate. */
export function sendDuelBattleReport(
  report: DuelBattleReport,
  action: string,
  target: BattleReportChatTarget | null,
  host: BattleReportChatHost = battleReportChatHost,
): Promise<'sent' | 'already-sent'> {
  if (!target) return Promise.reject(Error('未连接酒馆聊天。请在酒馆中打开本局后再发送；战报和行动已保留。'));
  const targetKey = target.key, { session } = report;
  try {
    if (host.target()?.key !== targetKey) return Promise.reject(Error('当前聊天已切换，请回到本局所属的聊天再发送。'));
  } catch (error) { return Promise.reject(error); }
  const key = JSON.stringify([targetKey, session]);
  const fence = 'mdpro3:report-pending:' + key;
  const previous = pending.get(key);
  if (previous) return previous;
  const formatted = battleReportMessage(report, action);
  const commit = async (): Promise<'sent' | 'already-sent'> => {
    const check = () => {
      if (host.target()?.key !== targetKey) throw Error('当前聊天已切换，请回到本局所属的聊天再发送。');
    };
    const exists = () => {
      const messages = host.messages();
      check();
      return messages.some(m => {
        const marker = m.extra?.mdpro3_battle_report as { session?: unknown; persisted?: unknown } | undefined;
        return marker?.session === session && marker.persisted !== false;
      });
    };
    check();
    if (exists()) {
      markUncertain(fence, false);
      return 'already-sent';
    }
    if (uncertain(fence)) throw new UnknownReportWrite();
    check();
    try {
      await host.create(formatted, session, targetKey);
    }
    catch (error) {
      if (error instanceof UnknownReportWrite) markUncertain(fence, true);
      // A host RPC may reject after the message was saved. A retry must not duplicate it.
      check();
      if (exists()) {
        markUncertain(fence, false);
        return 'already-sent';
      }
      throw error;
    }
    return 'sent';
  };
  // Publish the promise before invoking the host write (including synchronous re-entry).
  const start = () => typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request(`mdpro3-report:${targetKey}`, commit) : commit();
  const work = (chatWrites.get(targetKey) ?? Promise.resolve()).then(start, start);
  pending.set(key, work);
  chatWrites.set(targetKey, work);
  const release = () => {
    if (pending.get(key) === work) pending.delete(key);
    if (chatWrites.get(targetKey) === work) chatWrites.delete(targetKey);
  };
  void work.then(release, release);
  return work;
}
