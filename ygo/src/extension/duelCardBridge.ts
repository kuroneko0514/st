import { parseDuelDirective, duelDirectiveBlocks, type ParsedDuelDirective } from '../core/duel/browser/DuelDirective';
import { isAssistantFloor, type TavernRawMessage } from '../core/duel/TavernChatBridge';

const DECK_LIBRARY_STORAGE_KEY = 'mdpro3-st.deck-library.v1';
const DUEL_SETUP_STORAGE_KEY = 'mdpro3-duel-setup';
const CUSTOM_DUEL_DECK = '__custom__';
export const DEFAULT_PLAYER_DECK_LABEL = '待选卡组';

const CARD_SELECTOR = '[data-ygo-duel-card]';
const FIRST_LABEL = { player: '我方', opponent: '对手', random: '随机' };

function playerStorage(): Storage | undefined {
  try { return window.localStorage; }
  catch { return undefined; }
}

/**
 * Reads the player's currently selected deck name from the Deck Editor storage first,
 * falling back to the last duel setup's P1 deck name, and finally a clean placeholder.
 */
export function readActivePlayerDeckName(
  storage: Pick<Storage, 'getItem'> | null | undefined = playerStorage(),
): string {
  if (!storage) return DEFAULT_PLAYER_DECK_LABEL;
  try {
    const rawLib = storage.getItem(DECK_LIBRARY_STORAGE_KEY);
    if (rawLib) {
      const parsed = JSON.parse(rawLib) as {
        selected?: unknown;
        decks?: Record<string, { name?: unknown }>;
      } | null;
      const selectedKey = typeof parsed?.selected === 'string' ? parsed.selected : '';
      const selectedDeck = selectedKey && parsed?.decks && typeof parsed.decks === 'object'
        ? parsed.decks[selectedKey]
        : undefined;
      const deckName = typeof selectedDeck?.name === 'string' ? selectedDeck.name.trim() : '';
      if (deckName) return deckName;
    }
  } catch (error) {
    console.warn('[MDPro3-ST] 卡组库偏好读取失败', error);
  }
  try {
    const rawSetup = storage.getItem(DUEL_SETUP_STORAGE_KEY);
    if (rawSetup) {
      const parsed = JSON.parse(rawSetup) as { deckNames?: unknown } | null;
      if (Array.isArray(parsed?.deckNames) && typeof parsed.deckNames[0] === 'string') {
        const name = parsed.deckNames[0].trim();
        if (name && name !== CUSTOM_DUEL_DECK) return name.replace(/\.ydk$/i, '').trim() || name;
      }
    }
  } catch (error) {
    console.warn('[MDPro3-ST] 对局设置偏好读取失败', error);
  }
  return DEFAULT_PLAYER_DECK_LABEL;
}

function readFloorCards(floor: Element, chat: readonly TavernRawMessage[]) {
  const cards = Array.from(floor.querySelectorAll<HTMLElement>(`.mes_text ${CARD_SELECTOR}`));
  const id = floor.getAttribute('mesid');
  const message = id && /^\d+$/.test(id) ? chat[Number(id)] : undefined;
  if (!message || !isAssistantFloor(message)) return { cards, directives: [] };
  const blocks = duelDirectiveBlocks(message.mes ?? message.message ?? '');
  const directives = blocks.length === cards.length ? blocks.map(parseDuelDirective) : [];
  return { cards, directives };
}

export function readDuelCardDirective(card: HTMLElement | null, chat: readonly TavernRawMessage[]): ParsedDuelDirective | null {
  const floor = card?.closest('#chat .mes[mesid]');
  if (!card || !floor) return null;
  const { cards, directives } = readFloorCards(floor, chat);
  return directives[cards.indexOf(card)] ?? null;
}

export interface SyncDuelCardsOptions {
  playerDeck: string;
  playerName?: string;
  duelRunning: boolean;
  chat: readonly TavernRawMessage[];
}

/**
 * Syncs player deck name, fallback player name, and launch CTA label across all rendered
 * `<ygo-duel>` regex cards within `root`.
 */
export function syncDuelCardsInRoot(root: ParentNode, options: SyncDuelCardsOptions): number {
  const deckText = options.playerDeck.trim() || DEFAULT_PLAYER_DECK_LABEL;
  const playerName = (options.playerName ?? '').trim();
  const ctaLabel = options.duelRunning ? '继续决斗' : '进入决斗场';
  let count = 0;
  for (const floor of root.querySelectorAll('#chat .mes[mesid]')) {
    const { cards, directives } = readFloorCards(floor, options.chat);
    for (const [i, card] of cards.entries()) {
      const directive = directives[i];
      // SillyTavern's DOMPurify hook rewrites message classes to `.custom-*`, while
      // non-sanitized DOM or tests may keep the original `.ygo-1b-*` class names.
      const fill = (selectors: string | readonly string[], value: string) => {
        const list = typeof selectors === 'string' ? [selectors] : selectors;
        for (const selector of list) {
          const node = card.querySelector(selector);
          if (node) {
            if (node.textContent !== value) node.textContent = value;
            return;
          }
        }
      };
      fill('[data-ygo-player-deck]', deckText);
      fill('[data-ygo-player-name]', playerName || '我方');
      fill(['.ygo-1b-opponent-name', '.custom-ygo-1b-opponent-name'], directive?.opponentName ?? '对手');
      fill(['.ygo-1b-opponent-deck', '.custom-ygo-1b-opponent-deck'], directive?.deckQuery ?? '待选卡组');
      fill(['.ygo-1b-tier-val', '.custom-ygo-1b-tier-val'], directive?.strength ?? '不限');
      fill(['.ygo-1b-first-val', '.custom-ygo-1b-first-val'], directive ? FIRST_LABEL[directive.firstPlayer] : '随机');
      fill('[data-ygo-duel-cta-text]', ctaLabel);
      card.dataset.tier = directive?.strength ?? '';
      card.dataset.first = directive ? FIRST_LABEL[directive.firstPlayer] : '';
      const button = card.querySelector<HTMLButtonElement>('[data-ygo-duel-launch]');
      if (button) button.disabled = !directive;
      count++;
    }
  }
  return count;
}
