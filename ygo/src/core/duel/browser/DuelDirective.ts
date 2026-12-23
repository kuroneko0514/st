export const DUEL_STRENGTH_TIERS = ['魂系', '中坚', '竞技'] as const;
export type DuelStrengthTier = (typeof DUEL_STRENGTH_TIERS)[number];

export const DUEL_FIRST_PLAYER_OPTIONS = ['player', 'opponent', 'random'] as const;
export type DuelFirstPlayer = (typeof DUEL_FIRST_PLAYER_OPTIONS)[number];

export interface DuelLaunchRequest {
  type: 'mdpro3-duel:launch-directive';
  requestId: number;
  targetKey: string;
  directive: string;
}

export interface ParsedDuelDirective {
  /** Optional display name for the opposing duelist (e.g., 海马濑人). */
  opponentName?: string;
  /** Requested archetype, sub-archetype, or style tags (e.g., 青眼白龙 / 妹卡 融合). */
  deckQuery?: string;
  /** Canonical strength tier: '魂系' | '中坚' | '竞技'. */
  strength?: DuelStrengthTier;
  /** Optional turn order: 'player' (我方先手) | 'opponent' (对手先手) | 'random' (随机). */
  firstPlayer: DuelFirstPlayer;
  /** Cleaned matched block text for traceability. */
  raw: string;
}

const DIRECTIVE_TAG_RE = /<(\/?)(ygo[-_]duel)>/gi;
export function stripInvisibleControls(value: string): string {
  return value.replace(/[\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '');
}

// Match whichever opens first so delimiters inside ignored regions cannot hide later directives.
const IGNORED_BLOCK_RE = /<!--[\s\S]*?(?:-->|$)|(```|~~~)[\s\S]*?(?:\1|$)/g;
const INLINE_DIRECTIVE_CODE_RE = /`[^`\r\n]*<ygo[-_]duel>[^`\r\n]*`/gi;

export function stripDirectiveCode(text: string): string {
  return text.replace(/\r\n?/g, '\n')
    .replace(IGNORED_BLOCK_RE, block => block.startsWith('<!--') ? ' ' : '')
    .replace(INLINE_DIRECTIVE_CODE_RE, '');
}

// Retain empty blocks for positional matching against cards on the same floor.
export function duelDirectiveBlocks(text: string): string[] {
  const cleaned = stripDirectiveCode(text);
  const blocks: string[] = [];
  let opening: RegExpExecArray | undefined;
  for (const tag of cleaned.matchAll(DIRECTIVE_TAG_RE)) {
    if (!tag[1]) {
      opening = tag;
      continue;
    }
    if (opening && opening[2].toLowerCase() === tag[2].toLowerCase()) {
      blocks.push(stripInvisibleControls(cleaned.slice(opening.index, tag.index + tag[0].length)));
    }
    opening = undefined;
  }
  return blocks;
}

export function normalizeStrengthTier(raw: string | undefined): DuelStrengthTier | undefined {
  const value = raw?.trim().toLowerCase();
  if (!value) return undefined;
  if (['魂系', '娱乐', '情怀', '休闲', '新手', '原版', '经典', '低', '弱', 'casual', 'fun', 'theme'].includes(value)) {
    return '魂系';
  }
  if (['中坚', '标准', '普通', '进阶', '精英', '中', 'rogue', 'mid', 'standard', 'normal'].includes(value)) {
    return '中坚';
  }
  if (['竞技', '上位', '主流', '强敌', '高难', '高', '强', 'boss', 'meta', 'competitive', 'top'].includes(value)) {
    return '竞技';
  }
  if (value.includes('魂') || value.includes('娱乐') || value.includes('情怀')) return '魂系';
  if (value.includes('竞技') || value.includes('上位') || value.includes('主流') || value.includes('boss')) return '竞技';
  if (value.includes('中坚') || value.includes('标准') || value.includes('进阶')) return '中坚';
  return undefined;
}

const PLAYER_FIRST_EXACT = new Set([
  '我方', '玩家', '己方', '我', '我先', '先攻', '先手',
  '我方先手', '我方先攻', '玩家先手', '玩家先攻', '己方先手', '己方先攻',
  '对手后手', '对手后攻', '对方后手', '对方后攻', '敌方后手', '敌方后攻',
  'player', 'me', 'user', 'first', 'p1', 'going first', 'player first', 'opponent second',
]);
const OPPONENT_FIRST_EXACT = new Set([
  '对手', '对方', '敌方', 'ai', '后攻', '后手',
  '对手先手', '对手先攻', '对方先手', '对方先攻', '敌方先手', '敌方先攻',
  '我方后手', '我方后攻', '玩家后手', '玩家后攻', '己方后手', '己方后攻',
  'opponent', 'enemy', 'second', 'p2', 'going second', 'opponent first', 'player second',
]);
const RANDOM_TURN_EXACT = new Set([
  '随机', '掷硬币', '猜拳', '任意', '随便', '盲盒', 'random', 'coin', 'any',
]);

const PLAYER_FIRST_COMPOUND_RE =
  /(?:(?:我方|玩家|己方|我)\s*(?:为|是|拿|走)?\s*(?:先手|先攻|先)|(?:player|user|me)\s+(?:goes?\s+)?first|(?:对手|对方|敌方|ai)\s*(?:为|是|拿|走)?\s*(?:后手|后攻)|(?:opponent|enemy|ai)\s+(?:goes?\s+)?second)/i;
const OPPONENT_FIRST_COMPOUND_RE =
  /(?:(?:对手|对方|敌方|ai)\s*(?:为|是|拿|走)?\s*(?:先手|先攻|先)|(?:opponent|enemy|ai)\s+(?:goes?\s+)?first|(?:我方|玩家|己方|我)\s*(?:为|是|拿|走)?\s*(?:后手|后攻)|(?:player|user|me)\s+(?:goes?\s+)?second)/i;

function parseFirstPlayerStrict(raw: string | undefined): DuelFirstPlayer | undefined {
  const value = raw?.trim().toLowerCase();
  if (!value) return undefined;
  if (PLAYER_FIRST_EXACT.has(value)) return 'player';
  if (OPPONENT_FIRST_EXACT.has(value)) return 'opponent';
  if (RANDOM_TURN_EXACT.has(value)) return 'random';

  const playerHit = PLAYER_FIRST_COMPOUND_RE.exec(value);
  const opponentHit = OPPONENT_FIRST_COMPOUND_RE.exec(value);
  if (playerHit && !opponentHit) return 'player';
  if (opponentHit && !playerHit) return 'opponent';
  if (playerHit && opponentHit) {
    return playerHit.index <= opponentHit.index ? 'player' : 'opponent';
  }

  if (/(?:随机|掷硬币|猜拳|\brandom\b|\bcoin\b)/i.test(value)) return 'random';
  if (value.includes('对手') || value.includes('对方') || value.includes('敌方') || value.includes('后手') || value.includes('后攻')) {
    return 'opponent';
  }
  if (value.includes('我方') || value.includes('玩家') || value.includes('己方') || value.includes('先手') || value.includes('先攻')) {
    return 'player';
  }
  return undefined;
}

export function normalizeFirstPlayer(raw: string | undefined): DuelFirstPlayer {
  return parseFirstPlayerStrict(raw) ?? 'random';
}

const KEY_ALIASES: Readonly<Record<string, 'opponentName' | 'deckQuery' | 'strength' | 'firstPlayer'>> = {
  对手: 'opponentName',
  决斗者: 'opponentName',
  角色: 'opponentName',
  opponent: 'opponentName',
  duelist: 'opponentName',
  character: 'opponentName',
  卡组: 'deckQuery',
  主题: 'deckQuery',
  系列: 'deckQuery',
  牌组: 'deckQuery',
  deck: 'deckQuery',
  archetype: 'deckQuery',
  强度: 'strength',
  难度: 'strength',
  档位: 'strength',
  strength: 'strength',
  tier: 'strength',
  power: 'strength',
  先手: 'firstPlayer',
  先后手: 'firstPlayer',
  先攻: 'firstPlayer',
  顺序: 'firstPlayer',
  回合顺序: 'firstPlayer',
  first: 'firstPlayer',
  firstplayer: 'firstPlayer',
  turnorder: 'firstPlayer',
};

function stripQuotes(text: string): string {
  return text.trim().replace(/^["'`「『【\[]+|["'`」』】\]]+$/g, '').trim();
}

/**
 * Extracts the last valid `<ygo-duel>...</ygo-duel>` (or `<ygo_duel>`) block from chat/model text,
 * ignoring HTML comments, Markdown fenced code blocks and empty/unrecognized blocks.
 * Returns null when no valid directive block is present.
 */
export function parseDuelDirective(text: string): ParsedDuelDirective | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  let lastValid: ParsedDuelDirective | null = null;
  for (const raw of duelDirectiveBlocks(text)) {
    const body = raw.slice(raw.indexOf('>') + 1, raw.lastIndexOf('<'));
    const result: ParsedDuelDirective = { firstPlayer: 'random', raw };
    let hasValidField = false;

    for (const rawLine of body.split(/\r?\n/)) {
      const cleaned = rawLine.trim().replace(/^[-*•\d.)]+\s*/, '');
      if (!cleaned) continue;
      const sep = cleaned.search(/[:：]/);
      if (sep <= 0) {
        if (RANDOM_TURN_EXACT.has(stripQuotes(cleaned).toLowerCase())) {
          hasValidField = true;
        }
        continue;
      }
      const rawKey = cleaned.slice(0, sep).trim().toLowerCase().replace(/[\s_-]+/g, '');
      const value = stripQuotes(cleaned.slice(sep + 1));
      if (!value) continue;
      const field = KEY_ALIASES[rawKey];
      if (!field) continue;
      if (field === 'opponentName') {
        result.opponentName = value;
        hasValidField = true;
      } else if (field === 'deckQuery') {
        result.deckQuery = value;
        hasValidField = true;
      } else if (field === 'strength') {
        const tier = normalizeStrengthTier(value);
        if (tier) {
          result.strength = tier;
          hasValidField = true;
        }
      } else if (field === 'firstPlayer') {
        const first = parseFirstPlayerStrict(value);
        if (first) {
          result.firstPlayer = first;
          hasValidField = true;
        }
      }
    }

    if (hasValidField) {
      lastValid = result;
    }
  }

  return lastValid;
}

export function formatDuelDirectiveGuide(): string {
  return [
    '<ygo-duel>',
    '对手：海马濑人',
    '卡组：青眼白龙',
    '强度：魂系',
    '先手：随机',
    '</ygo-duel>',
  ].join('\n');
}
