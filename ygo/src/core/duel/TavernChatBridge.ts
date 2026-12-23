import { parseDuelDirective, stripInvisibleControls, type ParsedDuelDirective } from './browser/DuelDirective';

export interface TavernRawMessage {
  name?: string;
  is_user?: boolean;
  is_system?: boolean;
  mes?: string;
  message?: string;
  role?: 'user' | 'assistant' | 'system';
  extra?: Record<string, unknown>;
}

// Keep pending state out of the chat snapshot serialized by saveChat().
export const unpersistedNativeEntries = new WeakSet<TavernRawMessage>();

export interface NativeTavernContext {
  chat?: TavernRawMessage[];
  name1?: string;
  characterId?: string | number | null;
  groupId?: string | number | null;
  chatId?: string | null;
  getCurrentChatId?: () => string | null | undefined;
  addOneMessage?: (mes: TavernRawMessage, options?: Record<string, unknown>) => void;
  saveChat?: () => Promise<void> | void;
}

export interface LatestTavernDirective {
  targetKey: string;
  messageIndex: number;
  author: string;
  directive: ParsedDuelDirective;
}

/**
 * Resolves SillyTavern's native context from the current window or same-origin parent/top window.
 * Never reaches across origins and never touches generation/model APIs.
 */
export function resolveNativeTavernContext(win: Window | undefined = typeof window !== 'undefined' ? window : undefined): NativeTavernContext | null {
  if (!win) return null;
  const candidates: Window[] = [win];
  try {
    if (win.parent && win.parent !== win) candidates.push(win.parent);
  } catch {
    /* cross-origin parent */
  }
  try {
    if (win.top && !candidates.includes(win.top)) candidates.push(win.top);
  } catch {
    /* cross-origin top */
  }
  for (const candidate of candidates) {
    try {
      const st = (candidate as Window & { SillyTavern?: { getContext?: () => NativeTavernContext } }).SillyTavern;
      const ctx = st?.getContext?.();
      if (ctx && Array.isArray(ctx.chat)) return ctx;
    } catch {
      /* ignore inaccessible window */
    }
  }
  return null;
}

export function nativeChatTargetKey(ctx: NativeTavernContext | null): string | null {
  if (!ctx) return null;
  const chatId = ctx.getCurrentChatId ? ctx.getCurrentChatId() : ctx.chatId;
  if (!chatId) return null;
  return JSON.stringify([ctx.characterId ?? null, ctx.groupId ?? null, chatId]);
}

export function isAssistantFloor(msg: TavernRawMessage): boolean {
  if (!msg) return false;
  if (msg.is_user) return false;
  if (msg.is_system) return false;
  const extraType = msg.extra?.type;
  if (extraType === 'narrator') return false;
  return msg.role === undefined || msg.role === 'assistant';
}

function floorText(msg: TavernRawMessage): string {
  return typeof msg.mes === 'string' ? msg.mes : typeof msg.message === 'string' ? msg.message : '';
}

function hasSettledBattleReport(msg: TavernRawMessage): boolean {
  const marker = msg?.extra?.mdpro3_battle_report;
  if (!marker || typeof marker !== 'object' || Array.isArray(marker)) return false;
  const { sessionId, session, persisted, pending, status, settled } = marker as Record<string, unknown>;
  if (persisted === false || pending === true || status === 'pending' || settled === false) return false;
  // Native and helper writers use "session" in version 1.
  return settled === true || [sessionId, session].some(id =>
    typeof id === 'string' && stripInvisibleControls(id).trim().length > 0);
}

/**
 * Scans recent non-user assistant floors (newest first) for a `<ygo-duel>` directive block.
 * Stops immediately if a settled battle report floor is encountered first, and limits scan
 * depth to avoid accidentally reviving an ancient duel from dozens of floors ago.
 */
export function findLatestAssistantDirective(
  messages: readonly TavernRawMessage[],
  maxAssistantFloors = 6,
): Omit<LatestTavernDirective, 'targetKey'> | null {
  let scannedAssistant = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!msg || unpersistedNativeEntries.has(msg)) continue;
    if (hasSettledBattleReport(msg)) break;
    if (!isAssistantFloor(msg)) continue;
    scannedAssistant++;
    const directive = parseDuelDirective(floorText(msg));
    if (directive) {
      return {
        messageIndex: i,
        author: typeof msg.name === 'string' ? msg.name.trim() : '',
        directive,
      };
    }
    if (scannedAssistant >= maxAssistantFloors) break;
  }
  return null;
}

interface TavernHelperFallbackGlobal {
  SillyTavern?: {
    characterId?: string | number | null;
    groupId?: string | number | null;
    getCurrentChatId?: () => string | null | undefined;
  };
  getChatMessages?: (range: string) => unknown[];
}

/** Reads the latest `<ygo-duel>` directive from the active SillyTavern chat (native UI Extension or TavernHelper). */
export function readLatestTavernDirective(
  ctx: NativeTavernContext | null = resolveNativeTavernContext(),
): LatestTavernDirective | null {
  if (ctx && Array.isArray(ctx.chat)) {
    const targetKey = nativeChatTargetKey(ctx);
    if (!targetKey) return null;
    const hit = findLatestAssistantDirective(ctx.chat);
    return hit ? { targetKey, ...hit } : null;
  }
  // Fallback for legacy TavernHelper embedded iframe mode.
  try {
    const g = globalThis as unknown as TavernHelperFallbackGlobal;
    if (g.SillyTavern && typeof g.getChatMessages === 'function') {
      const chatId = g.SillyTavern.getCurrentChatId?.();
      if (!chatId) return null;
      const targetKey = JSON.stringify([g.SillyTavern.characterId ?? null, g.SillyTavern.groupId ?? null, chatId]);
      const raw = g.getChatMessages('0-{{lastMessageId}}') as TavernRawMessage[];
      const hit = findLatestAssistantDirective(raw);
      return hit ? { targetKey, ...hit } : null;
    }
  } catch {
    return null;
  }
  return null;
}
