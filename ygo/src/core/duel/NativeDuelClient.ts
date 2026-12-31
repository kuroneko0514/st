import type { DuelCardInput } from '../cards/DuelCardRuntime';
import type { DuelPhase } from '../types/duel';
import type { DuelBattleReportInput } from './DuelBattleReport';
import { sourceFieldSendable } from './SourceSelection';
import { sourceDescription } from './SourcePromptText';
import type { SourceLogCard } from './SourceDuelLogTypes';

export interface SourceDuelSelection {
  index: number; afterIndex: number; responseCount: number; viewer: number; card: SourceLogCard;
}
export interface SourceDuelResponse {
  index: number; afterIndex: number; messageCount: number; responseIndex: number;
  id: string; prompt: number; player: number; raw: string; automaticEmptyChain: boolean; retry: boolean;
  phase: 'attempt' | 'completed' | 'failed'; boundary: 'set_responseb_returned'; error?: string;
}

export interface NativeLifeChange {
  id: string;
  player: number;
  from: number;
  to: number;
  delta: number;
}
export interface NativeCard {
  code: number;
  alias?: number;
  race?: number;
  renamed?: boolean;
  name: string;
  description?: string;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  attack?: number;
  defense?: number;
  type?: number;
  attribute?: number;
  level?: number;
  rank?: number;
  lscale?: number;
  rscale?: number;
  overlays?: number[];
  baseAttack?: number;
  baseDefense?: number;
  link?: number;
  linkMarker?: number;
  status?: number;
  parameter?: number;
  tribute?: number;
  available?: number;
}
export interface NativePrompt {
  /** Original AnnounceCard signed stack words, transported as uint32 by the wire reader. */
  filters?: number[];
  code?: number;
  id: string;
  opcode: number;
  player: number;
  kind: string;
  choices: Array<{ label: string; value: number; card?: NativeCard; effect?: string; descriptionId?: number }>;
  description?: number;
  cards?: NativeCard[];
  selected?: NativeCard[];
  mandatory?: NativeCard[];
  card?: NativeCard;
  places?: Array<Pick<NativeCard, 'controller' | 'location' | 'sequence'>>;
  hint?: string;
  retry?: boolean;
  forced?: boolean;
  specialCount?: number;
  cancelable?: boolean;
  finishable?: boolean;
  min?: number;
  max?: number;
  count?: number;
  mode?: number;
  target?: number;
}
export interface NativeState {
  /** Derived UI cursor only; transport messageCount/fieldEvents remain core-owned. */
  coreMessageCount?: number;
  sourceEventViewer?: number;
  sourceQueries?: SourceDuelQuery[];
  sourceSelections?: SourceDuelSelection[];
  sourceResponses?: SourceDuelResponse[];
  /** Anonymous membership captured before native new_card/start_duel, never final query counts. */
  sourceInitialCounts?: readonly [readonly [number, number], readonly [number, number]];
  /** Presentation-only raw LP event; absent on a query/resync snapshot. */
  lifeChange?: NativeLifeChange;
  session: string;
  turn: number;
  turnPlayer: number;
  phase: number;
  lp: number[];
  cards: NativeCard[];
  counts: Record<string, number>[];
  prompt: NativePrompt | null;
  winner: { player: number; reason: number } | null;
  fault: string | null;
  messageCount: number;
  responseCount: number;
  opponent: 'manual' | 'pilot' | 'windbot';
  ai: {
    name: string;
    decisions: number;
    strategy?: string;
    matchedId?: string;
    tier?: 'specialist' | 'combo' | 'default';
    confidence?: 'high' | 'medium' | 'low' | 'none';
  } | null;
  fieldEvents?: Array<{ index: number; opcode: number; raw: string; coreIndex?: number; sourceQueryIndex?: number;
    sourceSelection?: SourceDuelSelection; sourceResponse?: SourceDuelResponse }>;
}
export interface SourceDuelQuery {
  index: number; afterIndex: number; triggerOpcode: number; chunkIndex: number;
  viewer: number; ordinal: number; player: number; location: number; flags: number; cache: number; raw: string;
}
export interface NativeInfo {
  token: string;
  decks: string[];
  ai_deck: string;
  bots?: Array<{ id: string; name: string; deck: string }>;
  field_client?: boolean;
  capabilities?: Partial<DuelStartCapabilities>;
}
export interface DuelStartCapabilities {
  firstPlayer: boolean;
  opponentName: boolean;
  strategy: boolean;
}
export interface DuelStartOptions {
  firstPlayer?: 'player' | 'opponent' | 'random';
  opponentName?: string;
}
export type NativeAnswer = { value?: number | null; indices?: number[]; counts?: number[]; cancel?: boolean };
export const nativePhase = (phase: number): DuelPhase =>
  (
    ({ 1: 'DP', 2: 'SP', 4: 'M1', 8: 'BP', 16: 'BP', 32: 'BP', 64: 'BP', 128: 'BP', 256: 'M2', 512: 'EP' }) as Record<
      number,
      DuelPhase
    >
  )[phase] ?? 'DP';
export const zoneName = (location: number) =>
  (
    ({ 1: '卡组', 2: '手牌', 4: '怪兽区', 8: '魔陷区', 16: '墓地', 32: '除外区', 64: '额外卡组', 2048: '搜索' }) as Record<
      number,
      string
    >
  )[location] ?? '素材';
export const addressKey = (card: Pick<NativeCard, 'controller' | 'location' | 'sequence'> & Partial<Pick<NativeCard, 'position'>>) =>
  `${card.controller}/${card.location}/${card.sequence}${card.location & 128 && card.position !== undefined ? '/' + card.position : ''}`;
export function visibleCard(card: NativeCard, player: number): boolean {
  if (card.location === 1) return false;
  if (card.location & 128) return true; // Overlay indices are not face-down battle positions.
  if (card.controller === player) return true;
  return [2, 4, 8, 16, 32, 64].includes(card.location) && !!((card.position ?? 0) & 5);
}
/** DuelMessage.PlayerHint applies Question's restriction to the local viewer, for both graves. */
export function nativeGraveHint(event: NonNullable<NativeState['fieldEvents']>[number], player: number) {
  if (event.opcode === 5) return false; // DuelMessage.Win clears cantCheckGrave.
  if (event.opcode !== 165) return undefined;
  if (!/^a5[\da-f]{12}$/i.test(event.raw)) throw Error('Invalid native PlayerHint message');
  const bytes = Uint8Array.from(event.raw.match(/../g)!, b => parseInt(b, 16));
  if (bytes[1] > 1) throw Error('Invalid native PlayerHint player');
  if (bytes[1] !== player || new DataView(bytes.buffer).getUint32(3, true) !== 38723936) return undefined;
  return bytes[2] === 6 ? true : bytes[2] === 7 ? false : undefined;
}
/** Full raw history also restores permission after refresh or a local-player change. */
export function nativeCantCheckGrave(state: NativeState | null, player = 0): boolean {
  if (!state?.session || state.winner) return false;
  let blocked = false;
  for (const event of state.fieldEvents ?? []) blocked = nativeGraveHint(event, player) ?? blocked;
  return blocked;
}
/** A query snapshot has address identity, not persistent engine card identity.
 * Never infer a travel animation or grave effect from changes between snapshots. */
export function projectCards(state: NativeState, player = 0): DuelCardInput[] {
  return state.cards.flatMap<NativeCard>(card => [card, ...(card.overlays ?? []).map((code, position) => ({
    controller: card.controller, location: card.location | 128, sequence: card.sequence, position, code, name: '',
  }))]).map(card => ({
    id: `${state.session}:${addressKey(card)}`,
    controller: card.controller as 0 | 1,
    location: card.location,
    sequence: card.sequence,
    position: card.position ?? 1,
    code: visibleCard(card, player) ? card.code : 0,
    alias: visibleCard(card, player) && card.code ? card.alias : undefined,
    race: visibleCard(card, player) && card.code ? card.race : undefined,
    type: visibleCard(card, player) && card.code ? card.type : undefined,
    renamed: visibleCard(card, player) && card.code ? card.renamed : undefined,
    disabled: !!((card.status ?? 0) & 1),
    name: visibleCard(card, player) ? card.name : '未公开卡片',
  }));
}
/** CardDescription.GetCardAttribute / CardIsMonster + TextureContainer.GetCardAttributeIcon. */
export function nativeAttributeDetail(card: NativeCard, origin?: { type: number; attribute: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type, attribute = card.attribute ?? origin.attribute,
    monster = origin.type & 1 ? !(type & 6) : !!(type & 1);
  const result = (icon: number, changed: boolean) => ({ icon, changed,
    label: icon < 8 ? sourceDescription(1010 + Math.log2([16, 32, 2, 4, 1, 8, 64][icon - 1]))
      : icon === 8 ? '魔法' : '陷阱' });
  if (!monster) {
    const shared = origin.type & 1 ? 0 : type & origin.type & 6;
    return result(shared & 2 ? 8 : shared & 4 ? 9 : type & 2 ? 8 : 9, !shared);
  }
  const changed = !(origin.type & 1) || !!(origin.type & 4) || attribute !== origin.attribute;
  if (!(type & 1)) return result(type & 2 ? 8 : 9, changed);
  const displayed = origin.type & 1 && !(origin.type & 4) && attribute !== origin.attribute
    ? attribute ^ origin.attribute : attribute;
  return result([16, 32, 2, 4, 1, 8].findIndex(bit => displayed & bit) + 1 || 7, changed);
}
/** CardDescription.GetCardRace + StringHelper.Race; old snapshots use printed data. */
export function nativeRaceDetail(card: NativeCard, origin?: { race: number; type: number }) {
  const race = card.race ?? origin?.race ?? 0;
  return {
    text: (Array.from({ length: 26 }, (_, bit) => race & (1 << bit) ? sourceDescription(1020 + bit) : '')
      .filter(Boolean).join('／') || '???') + '族',
    changed: !!origin && (!(origin.type & 1) || race !== origin.race),
  };
}
/** CardDescription.CardIsMonster/GetCardRace + TextureManager.GetCardRaceIcon. */
export function nativeRaceIcon(card: NativeCard, origin?: { race: number; type: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type, race = card.race ?? origin.race;
  if (origin.type & 1 ? type & 6 : !(type & 1)) return null;
  const bit = Array.from({ length: 26 }, (_, i) => i).find(i => race & (1 << i));
  // Sprite file numbers differ from the source CardRace bit order.
  const icons = [15, 18, 17, 3, 2, 7, 14, 4, 6, 16, 13, 10, 19, 1, 11, 12, 9, 8, 5, 20, 21, 24, 26, 22, 23, 25];
  return { icon: bit === undefined ? 0 : icons[bit], changed: !(origin.type & 1) || race !== origin.race };
}
/** CardDescription.CardIsMonster/Show: current Tuner, outlined only when not printed. */
export function nativeTunerDetail(card: NativeCard, origin?: { type: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type;
  if ((origin.type & 1 ? type & 6 : !(type & 1)) || !(type & 0x1000)) return null;
  return { changed: !(origin.type & 0x1000) };
}
/** CardDescription.CardIsMonster/Show, TcpHelper's merged Level and Card.GetLinkCount. */
export function nativeLevelDetail(card: NativeCard, origin?: { type: number; level: number; def: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type;
  if (origin.type & 1 ? type & 6 : !(type & 1)) return null;
  const values = [card.level, card.rank, card.link], printed = origin.level & 255;
  const level = values.some(v => v !== undefined) ? Math.max(0, ...values.map(v => (v ?? 0) | 0)) : printed;
  const link = !!(type & 0x4000000), rank = !!(type & 0x800000);
  const markers = card.linkMarker ?? (origin.type & 0x4000000 ? origin.def : 0);
  const value = link ? (markers & 0x1ef).toString(2).split('1').length - 1 : level;
  return { icon: link ? 'typeLink' as const : rank ? 'typeRank' as const : 'typeLevel' as const,
    label: link ? 'Link' : rank ? '阶级' : '等级', text: String(value),
    color: link || level === printed ? '#ffffff' : level > printed ? '#00ffff' : '#ff0000' };
}
/** CardDescription.Show: non-Link monster detail uses current left scale and printed comparison. */
export function nativeScaleDetail(card: NativeCard, origin?: { type: number; level: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type;
  if ((origin.type & 1 ? type & 6 : !(type & 1)) || !(type & 0x1000000) || (type & 0x4000000)) return null;
  const printed = (origin.level >>> 24) & 255, scale = (card.lscale ?? printed) | 0;
  return { text: String(scale), color: scale === printed ? '#ffffff' : scale > printed ? '#00ffff' : '#ff0000' };
}
/** CardDescription.CardIsMonster/Show; icon and text have different source priorities. */
export function nativeSpellTrapDetail(card: NativeCard, origin?: { type: number }) {
  if (!card.code || !origin) return null;
  const type = card.type ?? origin.type;
  if (origin.type & 1 ? !(type & 6) : type & 1) return null;
  const icon = [0x100000, 0x80000, 0x40000, 0x20000, 0x10000, 0x80].findIndex(bit => type & bit) + 1;
  const spell = [[0x80000, '场地'], [0x10000, '速攻'], [0x20000, '永续'], [0x40000, '装备'], [0x80, '仪式']] as const;
  const text = type & 2 ? (spell.find(([bit]) => type & bit)?.[1] ?? '通常') + '魔法'
    : type & 4 ? (type & 0x20000 ? '永续' : type & 0x100000 ? '反击' : '通常') + '陷阱' : '';
  return { icon, text };
}
/** Card.GetTypeForUI + StringHelper.Race/MainType/SecondType, Chinese UI locale. */
export function nativeTypeLine(card: NativeCard, origin?: { type: number; race: number }): string {
  if (!card.code || !origin) return '';
  let type = card.type ?? origin.type;
  if (!(type & 1)) return `【${[0, 1, 2].filter(i => type & (1 << i)).map(i => sourceDescription(1050 + i)).join('/')}】`;
  const race = Math.abs(card.race ?? origin.race);
  // IDS_SYS zh-CN supplies the six Rush races and Maximum outside system strings.
  const rush = ['魔导骑士', '多头龙', '欧米茄念动力', '天界战士', '银河', '电子人'];
  const races = Array.from({ length: 32 }, (_, i) => race & (1 << i) ? i < 26 ? sourceDescription(1020 + i) : rush[i - 26] : '').filter(Boolean);
  const start: string[] = [], flags = type & 0x68020c0;
  if (flags) {
    const bit = (flags & 0xc0) === 0xc0 ? 7 : Array.from({ length: 23 }, (_, i) => i + 4).find(i => flags & (1 << i))!;
    start.push(sourceDescription(1050 + bit));
    type -= flags;
  }
  if (type & 0x1000000) { start.push(sourceDescription(1074)); type -= 0x1000000; }
  const end = type & 0x30 ? sourceDescription(type & 0x10 ? 1054 : 1055) : '';
  type -= type & 0x30;
  if (type & 0x8000) { start.push('极大'); type -= 0x8000; }
  for (let i = 4; i < 27; i++) if (type & (1 << i)) start.push(sourceDescription(1050 + i));
  if (end) start.push(end);
  return `【${races.join('/') || '???'}族/${start.join('/') || sourceDescription(1054)}】`;
}
/** Chinese Card.GetDescriptionSplit/GetDescription + CardDescription.BuildPendulumDescription. */
export function nativePendulumDescription(card: NativeCard, origin?: { type: number; desc: string }) {
  const type = card.type ?? origin?.type ?? 0;
  if (!card.code || !origin || !(type & 0x1000000)) return null;
  const pendulum = !!(card.location & 0x200) || (!!(card.location & 8) && !(type & 0x60004));
  const monster = !!(card.location & 4), contextual = pendulum || monster;
  const split = (t: number, description: string) => {
    const text = description.replace(/\r/g, ''), trim = (s: string) => s.replace(/^\n+|\n+$/g, '');
    if (!(t & 0x1000000)) return ['', trim(text)];
    const lines = text.split('\n'), boundary = Math.max(0, lines.findIndex((line, i) => i >= 1 && line.startsWith('【')));
    return [trim(lines.slice(1, boundary).join('\n')), trim(lines.slice(boundary + 1).join('\n'))];
  };
  const [p, m] = contextual ? split(origin.type, origin.desc) : split(type, card.description ?? origin.desc);
  const parts: { text: string; inactive: boolean }[] = [], add = (text: string, inactive = false) => parts.push({ text, inactive });
  if (m) add(m, pendulum);
  if (p) {
    const block = '【灵摆效果】\n' + p, separator = '─'.repeat(14);
    if (!m) add(block, monster);
    else if (monster) { add('\n'); add(separator + '\n' + block, true); }
    else if (pendulum) { add('\n' + separator, true); add('\n' + block); }
    else add('\n' + separator + '\n' + block);
  }
  return parts;
}
export function placeZone(card: Pick<NativeCard, 'controller' | 'location' | 'sequence'>): string | null {
  if ((card.controller !== 0 && card.controller !== 1) || !Number.isInteger(card.sequence)
    || card.sequence < 0 || card.sequence > 7) return null;
  const side = card.controller === 0 ? 'near' : 'far';
  if (card.location === 4) {
    if (card.sequence < 5) return `${side}_monster_${card.sequence}`;
    if (card.sequence < 7)
      return (card.sequence === 5) === (card.controller === 0) ? 'ex_monster_left' : 'ex_monster_right';
  }
  if (card.location === 8) {
    if (card.sequence === 5) return `${side}_field_spell`;
    return `${side}_spell_${card.sequence < 5 ? card.sequence : card.sequence === 6 ? 0 : 4}`;
  }
  return null;
}
/** Structural checks and source sum/tribute UI feedback. Final legality stays in the original DLL. */
export function selectionError(prompt: NativePrompt, answer: NativeAnswer): string | null {
  if (answer.cancel)
    return prompt.cancelable || prompt.finishable || prompt.kind === 'sort' ? null : '当前选择不能取消';
  const indices = answer.indices ?? [];
  if (new Set(indices).size !== indices.length || indices.some(i => !Number.isInteger(i) || i < 0))
    return '选择索引无效';
  if (prompt.kind === 'choice') return prompt.choices.some(c => c.value === answer.value) ? null : '操作已失效';
  if (prompt.kind === 'cards' || prompt.kind === 'toggle' || prompt.kind === 'sort') {
    const count = (prompt.cards?.length ?? 0) + (prompt.kind === 'toggle' ? (prompt.selected?.length ?? 0) : 0);
    if (indices.some(i => i >= count)) return '卡片已不在当前候选中';
    if (prompt.opcode === 20 && !sourceFieldSendable(prompt, indices))
      return `请选择最多 ${prompt.max ?? count} 张、解放值不少于 ${prompt.min ?? 1} 的卡片`;
    if (prompt.opcode === 23 && !sourceFieldSendable(prompt, indices))
      return `请选择合计${prompt.mode ? '不少于' : '为'} ${prompt.target ?? 0} 的卡片`;
    if (prompt.opcode === 15 && (indices.length < (prompt.min ?? 0) || indices.length > (prompt.max ?? count)))
      return `请选择 ${prompt.min}–${prompt.max} 张卡`;
    if (prompt.kind === 'toggle' && indices.length !== 1) return '每次选择一张素材';
    if (prompt.kind === 'sort' && indices.length !== count) return '请依次选完所有卡片';
  }
  if (prompt.kind === 'places' || prompt.kind === 'bits') {
    const candidates = prompt.kind === 'places' ? (prompt.places ?? []) : prompt.choices;
    const count = Math.max(1, prompt.count ?? 1);
    if (indices.length !== count || indices.some(i => i >= candidates.length)) return `请选择 ${count} 项`;
  }
  if (prompt.kind === 'counters') {
    const counts = answer.counts ?? [],
      cards = prompt.cards ?? [],
      count = Math.max(1, prompt.count ?? 1);
    if (
      counts.length !== cards.length ||
      counts.some((n, i) => !Number.isInteger(n) || n < 0 || n > (cards[i].available ?? 0)) ||
      counts.reduce((a, b) => a + b, 0) !== count
    )
      return `请分配 ${count} 个计数器`;
  }
  if (
    prompt.kind === 'announce' &&
    (!Number.isInteger(answer.value) || (answer.value ?? 0) <= 0 || answer.value! >= 0x7fffffff)
  )
    return '请输入有效卡号';
  return null;
}

const NATIVE_REQUEST_TIMEOUT_MS: Record<string, number> = {
  '/api/start': 90_000,
  '/api/respond': 30_000,
  '/api/state': 10_000,
  '/api/export': 30_000,
};

export class NativeDuelTransportError extends Error {
  constructor(public readonly code: 'E_TIMEOUT' | 'E_DISCONNECTED', message: string, cause: unknown) {
    super(message, { cause });
    this.name = 'NativeDuelTransportError';
  }
}

export class NativeDuelClient {
  info: NativeInfo | null = null;
  private controller = new AbortController();
  private revision = 0;
  private writing = false;
  private prompt?: Pick<NativePrompt, 'id' | 'player'> | null;
  constructor(private fetcher: typeof fetch = (...args) => fetch(...args)) {}
  get capabilities(): DuelStartCapabilities {
    const capabilities = this.info?.capabilities;
    return {
      firstPlayer: capabilities?.firstPlayer === true,
      opponentName: capabilities?.opponentName === true,
      strategy: capabilities?.strategy === true,
    };
  }
  async request<T>(path: string, data?: object): Promise<T> {
    this.controller.signal.throwIfAborted();
    const deadline = new AbortController();
    const signal = AbortSignal.any([this.controller.signal, deadline.signal]);
    const timer = setTimeout(() => deadline.abort(), NATIVE_REQUEST_TIMEOUT_MS[path] ?? 15_000);
    const unknownResult = path === '/api/respond' ? '操作结果未知，请重新开局。' : '';
    try {
      const response = await this.fetcher(path, {
        signal,
        ...(data ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Duel-Lab': this.info?.token ?? '' },
          body: JSON.stringify(data),
        } : {}),
      });
      signal.throwIfAborted();
      if (!response.headers.get('content-type')?.includes('application/json'))
        throw new Error('请通过 Start-Duel-Field.cmd 启动场地决斗服务');
      const result = await response.json();
      signal.throwIfAborted();
      if (!response.ok) throw new Error(result.error ?? `本机服务错误 ${response.status}`);
      return result as T;
    } catch (error) {
      if (this.controller.signal.aborted) throw this.controller.signal.reason;
      if (deadline.signal.aborted) {
        throw new NativeDuelTransportError('E_TIMEOUT', `本机决斗服务请求超时（${path}）。${unknownResult}`, error);
      }
      if (error instanceof TypeError || error instanceof SyntaxError) {
        throw new NativeDuelTransportError('E_DISCONNECTED', `本机决斗服务连接中断（${path}）。${unknownResult}`, error);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  async connect() {
    this.info = await this.request<NativeInfo>('/api/info');
    return this.info;
  }
  private remember(state: NativeState) {
    const p = state.prompt;
    this.prompt = p && !state.fault && !state.winner ? { id: p.id, player: p.player } : null;
    return state;
  }
  async state() {
    const revision = ++this.revision;
    const state = await this.request<NativeState>('/api/state');
    if (!this.writing && revision === this.revision) this.remember(state);
    return state;
  }
  private async submit(path: '/api/start' | '/api/respond', data: object) {
    if (this.writing) throw Error('已有决斗请求正在处理');
    this.writing = true;
    try {
      return this.remember(await this.request<NativeState>(path, data));
    } catch (error) {
      // A lost response may have already advanced the core. Require a fresh snapshot.
      if (error instanceof NativeDuelTransportError) this.prompt = null;
      throw error;
    } finally {
      this.revision++;
      this.writing = false;
    }
  }
  async deck(name: string) {
    return (await this.request<{ text: string }>(`/api/deck?name=${encodeURIComponent(name)}`)).text;
  }
  export() {
    return this.request<DuelBattleReportInput>('/api/export');
  }
  async start(decks: string[], opponent: 'manual' | 'pilot' | 'windbot', seed: number, noShuffle: boolean,
    strategy?: string, extra?: DuelStartOptions) {
    const capabilities = this.capabilities;
    if (extra?.firstPlayer && extra.firstPlayer !== 'player' && !capabilities.firstPlayer)
      throw Error('当前本机服务固定由我方先手。');
    if (extra?.opponentName && !capabilities.opponentName)
      throw Error('当前本机服务不支持自定义对手名称。');
    if (strategy && strategy !== 'auto' && !capabilities.strategy)
      throw Error('当前本机服务不支持指定 AI 策略。');
    const wireOpponent = opponent === 'pilot' ? 'windbot' : opponent;
    return this.submit('/api/start', {
      decks, opponent: wireOpponent, seed, noShuffle,
      ...(capabilities.firstPlayer && extra?.firstPlayer ? { firstPlayer: extra.firstPlayer } : {}),
      ...(capabilities.opponentName && extra?.opponentName ? { opponentName: extra.opponentName } : {}),
      ...(capabilities.strategy && strategy ? { strategy } : {}),
    });
  }
  respond(prompt: NativePrompt, answer: NativeAnswer) {
    const error = selectionError(prompt, answer);
    if (error) return Promise.reject(new Error(error));
    if (this.prompt !== undefined && (!this.prompt || this.prompt.id !== prompt.id || this.prompt.player !== prompt.player))
      return Promise.reject(new Error('当前操作已失效，请同步决斗状态'));
    return this.submit('/api/respond', { id: prompt.id, answer });
  }
  dispose() {
    this.controller.abort();
  }
}
