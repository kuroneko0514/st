/// <reference path="./runtime.d.ts" />
import { LiveDuel } from './session.mjs';
import { CoreHost, sha256 } from './core-host.mjs';
import { Reader, hex, responseBytes, unhex } from './protocol.mjs';
import type { NativeState, SourceDuelQuery, SourceDuelResponse } from '../NativeDuelClient';
import { sourceDuelOrderedState } from '../SourceDuelOrderedEvents';
import { browserDeck, type BrowserDeck } from './BrowserDeck';
import type { HistoryCursor, BrowserDuelFirstPlayer, BrowserDuelOpponent, BrowserDuelStart } from './BrowserDuelContract';
import { HostRandom } from './random.mjs';
import { HeroReferencePilot } from '../strategy/HeroReferencePilot';
import { HERO_REFERENCE_PROGRAMS } from '../strategy/HeroReferencePrograms';
import { createDeckStrategyPilotAsync, findPilotCatalogEntry } from '../strategy/DeckStrategyPilot';
import type { DeckPilotMatchResult } from '../strategy/PilotRegistry';
import {
  flipPerspectiveMessages,
  flipPerspectiveState,
  type UnifiedDeckPilot,
} from '../strategy/UnifiedPilotAdapter';
import type { OmniscientCard, OmniscientView } from '../strategy/BossPilotContract';

const triggers = new Set([34, 35, 36, 32, 33, 37, 38, 61, 63, 65, 73, 74, 75, 76, 111, 114, 161, 162, 90, 54]);
const flags: Record<number, number> = {
  4: 0x91fff,
  8: 0x681fff,
  2: 0x181fff,
  16: 0x81fff,
  64: 0x81fff,
  1: 0x81fff,
  32: 0x81fff,
};
// Satisfies LiveDuel's constructor before BrowserWorkerSession replaces this.decks with actual decks.
const PLACEHOLDER_DECK_TEXT = `#main\n${'89631139\n'.repeat(40)}#extra\n${'59822133\n'.repeat(15)}`;

function normalQuery(bytes: Uint8Array, player: number, location: number, viewer: number) {
  const r = new Reader(bytes), rows: Uint8Array[] = [];
  while (r.at < bytes.length) {
    const start = r.at, length = r.u32();
    if (length < 4 || start + length > bytes.length) throw new Error('Invalid source query row length');
    r.take(length - 4);
    let row = bytes.slice(start, start + length);
    if ([4, 8].includes(location) && length !== 4) {
      if (length < 16 || (new DataView(row.buffer).getUint32(4, true) & 3) !== 3) {
        throw new Error('Source query lacks position');
      }
      if (player !== viewer && row[15] & 10) row = new Uint8Array([8, 0, 0, 0, 0, 0, 0, 0]);
    }
    rows.push(row);
  }
  if ((location === 4 && rows.length !== 7) || (location === 8 && rows.length !== 8)) {
    throw new Error('Source query slot count differs');
  }
  const result = new Uint8Array(rows.reduce((n, row) => n + row.length, 0));
  let at = 0;
  for (const row of rows) {
    result.set(row, at);
    at += row.length;
  }
  return result;
}

function flipSourceQuery(entry: SourceDuelQuery): SourceDuelQuery {
  const bytes = unhex(entry.raw);
  if (bytes.length >= 2) bytes[1] ^= 1;
  if (bytes[0] === 6 && bytes.length > 3) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let at = 3; at + 4 <= bytes.length; ) {
      const rowLen = view.getUint32(at, true);
      if (rowLen < 4 || at + rowLen > bytes.length) break;
      if (rowLen > 8) {
        const rowEnd = at + rowLen;
        const rowFlags = view.getUint32(at + 4, true);
        let pos = at + 8;
        if (rowFlags & 1) pos += 4;
        if (rowFlags & 2) {
          if (pos + 4 <= rowEnd && bytes[pos] <= 1) bytes[pos] ^= 1;
          pos += 4;
        }
        for (const bit of [4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 0x1000]) {
          if (rowFlags & bit) pos += 4;
        }
        for (const bit of [0x2000, 0x4000]) {
          if (rowFlags & bit) {
            if (pos + 4 <= rowEnd && bytes[pos] <= 1) bytes[pos] ^= 1;
            pos += 4;
          }
        }
        if (rowFlags & 0x8000) {
          if (pos + 4 <= rowEnd) {
            const count = view.getUint32(pos, true);
            pos += 4;
            for (let i = 0; i < count && pos + 4 <= rowEnd; i++, pos += 4) {
              if (bytes[pos] <= 1) bytes[pos] ^= 1;
            }
          } else {
            pos = rowEnd;
          }
        }
        for (const bit of [0x10000, 0x20000]) {
          if (rowFlags & bit) {
            if (pos + 4 <= rowEnd) {
              const count = view.getUint32(pos, true);
              pos += 4 + count * 4;
            } else {
              pos = rowEnd;
            }
          }
        }
        if ((rowFlags & 0x40000) && pos + 4 <= rowEnd) {
          const ownerVal = view.getInt32(pos, true);
          if (ownerVal === 0 || ownerVal === 1) view.setInt32(pos, ownerVal ^ 1, true);
        }
      }
      at += rowLen;
    }
  }
  return {
    ...entry,
    viewer: entry.viewer ^ 1,
    player: entry.player ^ 1,
    ordinal: entry.ordinal < 6 ? (entry.ordinal ^ 1) : entry.ordinal,
    raw: hex(bytes),
  };
}

/** Project the core packets that the shared perspective adapter leaves untouched. */
function projectSeatPackets<T extends { opcode: number; raw: string }>(message: T): T {
  const { opcode, raw } = message;
  if (opcode !== 4 && opcode !== 15) return message;
  const bytes = unhex(raw);
  if (opcode === 4 && (bytes.length === 18 || bytes.length === 19)) {
    const lp = bytes.length - 16;
    // The high nibble carries the player type; seat values use the low nibble.
    if ((bytes[1] & 0x0f) <= 1) bytes[1] ^= 1;
    for (const offset of [lp, lp + 8]) {
      const first = bytes.slice(offset, offset + 4);
      bytes.copyWithin(offset, offset + 4, offset + 8);
      bytes.set(first, offset + 4);
    }
  } else if (opcode === 15 && bytes.length === 6 + bytes[5] * 8) {
    bytes[1] ^= 1;
    for (let at = 10; at < bytes.length; at += 8) {
      if (bytes[at] <= 1) bytes[at] ^= 1;
    }
  } else return message;
  return { ...message, raw: hex(bytes) };
}

function normalizeOpponent(opponent: BrowserDuelStart['opponent']): BrowserDuelOpponent {
  if (opponent === undefined || opponent === 'pilot' || opponent === 'windbot') return 'pilot';
  if (opponent === 'manual') return 'manual';
  throw Error('Invalid opponent');
}

function resolveFirstPlayer(choice: BrowserDuelFirstPlayer | undefined, random: HostRandom): 'player' | 'opponent' {
  if (choice === undefined || choice === 'player') return 'player';
  if (choice === 'opponent') return 'opponent';
  if (choice === 'random') return (random.next() & 1) === 0 ? 'player' : 'opponent';
  throw Error('Invalid firstPlayer');
}

function validateStrategySelection(strategy: string | undefined): string {
  const value = (strategy ?? 'auto').trim() || 'auto';
  if (value === 'auto' || value === 'default') return value;
  const entry = findPilotCatalogEntry(value);
  if (!entry) throw Error(`Unsupported pilot strategy: ${value}`);
  return entry.id;
}

function parseOmniscientRows(bytes: Uint8Array, location: number, faceDownOnly: boolean): OmniscientCard[] {
  const result: OmniscientCard[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 0; at + 4 <= bytes.length; ) {
    const length = view.getUint32(at, true);
    if (length < 4 || at + length > bytes.length) break;
    if (length >= 16) {
      const rowFlags = view.getUint32(at + 4, true);
      let pos = at + 8;
      let code = 0;
      let sequence = 0;
      let position = 0;
      let attack: number | undefined;
      let defense: number | undefined;
      if (rowFlags & 0x1) {
        code = view.getUint32(pos, true);
        pos += 4;
      }
      if (rowFlags & 0x2) {
        sequence = bytes[pos + 2];
        position = bytes[pos + 3];
        pos += 4;
      }
      if (rowFlags & 0x100) {
        attack = view.getInt32(pos, true);
        pos += 4;
      }
      if (rowFlags & 0x200) {
        defense = view.getInt32(pos, true);
        pos += 4;
      }
      if (code > 0 && (!faceDownOnly || (position & 0x0a) !== 0)) {
        result.push({
          code,
          location,
          sequence,
          position,
          ...(attack !== undefined ? { attack } : {}),
          ...(defense !== undefined ? { defense } : {}),
        });
      }
    }
    at += length;
  }
  return result;
}

/** Browser duel session driven by the native WASM core and independent TypeScript Pilots. */
export class BrowserWorkerSession extends LiveDuel {
  sourceQueries: SourceDuelQuery[] = [];
  sourceResponses: SourceDuelResponse[] = [];
  /** Always stored in UI order: [playerDeck, opponentDeck]. */
  originalDecks: BrowserDeck[];
  opponent: BrowserDuelOpponent;
  options: number;
  requestedStrategy: string;
  firstPlayer: 'player' | 'opponent';
  opponentName?: string;
  /** True when the opponent goes first (Core seat 0 = opponent, Core seat 1 = player). */
  readonly swapSeats: boolean;
  readonly humanCoreSeat: 0 | 1;
  readonly aiCoreSeat: 0 | 1;
  pilot?: UnifiedDeckPilot;
  pilotMatch?: DeckPilotMatchResult;
  heroReference?: HeroReferencePilot;

  constructor(assets: any, input: BrowserDuelStart) {
    super(assets?.deckText ? assets : { ...assets, deckText: PLACEHOLDER_DECK_TEXT }, input.seed);
    this.opponent = normalizeOpponent(input.opponent);
    if (input.noShuffle !== undefined && typeof input.noShuffle !== 'boolean') throw Error('Invalid shuffle mode');
    if (input.heroReference !== undefined && typeof input.heroReference !== 'boolean') {
      throw Error('Invalid HERO reference mode');
    }
    if (
      input.heroReferenceProgram !== undefined &&
      (!input.heroReference || !HERO_REFERENCE_PROGRAMS.some(p => p.id === input.heroReferenceProgram))
    ) {
      throw Error('Invalid HERO reference program');
    }
    const texts = input.decks ?? (assets?.deckText ? [assets.deckText, assets.deckText] : undefined);
    if (!Array.isArray(texts) || texts.length !== 2) throw Error('Exactly two decks required');
    this.originalDecks = texts.map(text => browserDeck(text, assets.data));
    this.options = (5 << 16) | (input.noShuffle ? 0x10 : 0);
    this.requestedStrategy = this.opponent === 'pilot' ? validateStrategySelection(input.strategy) : 'auto';
    this.opponentName = input.opponentName?.trim() || undefined;

    const random = new HostRandom(input.seed);
    this.coreSeed = random.next();
    this.firstPlayer = resolveFirstPlayer(input.firstPlayer, random);
    this.swapSeats = this.firstPlayer === 'opponent';
    this.humanCoreSeat = this.swapSeats ? 1 : 0;
    this.aiCoreSeat = this.swapSeats ? 0 : 1;

    // Core seat 0 always takes Turn 1 in OCGCore.
    this.decks = this.swapSeats
      ? [structuredClone(this.originalDecks[1]), structuredClone(this.originalDecks[0])]
      : structuredClone(this.originalDecks);

    if (input.heroReference) {
      this.heroReference = new HeroReferencePilot(structuredClone(this.originalDecks[0]), input.heroReferenceProgram);
    }
    if (!input.noShuffle) for (const deck of this.decks) random.shuffle(deck.main);
  }

  static async create(assets: any, input: BrowserDuelStart) {
    const seed = input.seed;
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Seed must be uint32');
    const game = new BrowserWorkerSession(assets, input);
    try {
      if (game.opponent === 'pilot') {
        const deck = game.originalDecks[1];
        const resolved = await createDeckStrategyPilotAsync(deck, {
          seat: game.aiCoreSeat,
          validateAnswer: responseBytes,
          ...(game.requestedStrategy === 'default'
            ? { forceDefault: true }
            : game.requestedStrategy !== 'auto'
              ? { forcePilotId: game.requestedStrategy }
              : {}),
        });
        game.pilot = resolved.pilot;
        game.pilotMatch = resolved.match;
      }
      const bossHooks = game.pilot?.bossHooks;
      if (bossHooks?.composeOpeningDeck && !input.noShuffle) {
        game.decks[game.aiCoreSeat].main = bossHooks.composeOpeningDeck(game.decks[game.aiCoreSeat].main, {
          goesFirst: game.aiCoreSeat === 0,
          seed: game.coreSeed,
        });
      }
      const extraScripts = bossHooks?.buildPreloadScripts?.({
        bossSeat: game.aiCoreSeat,
        humanSeat: game.humanCoreSeat,
        seed: game.coreSeed,
      });
      game.host = await CoreHost.create(assets.data, extraScripts ?? {});
      game.duel = game.host.createDuel(game.coreSeed);
      if (extraScripts) {
        for (const scriptName of Object.keys(extraScripts)) {
          game.host.preload(game.duel, scriptName);
        }
      }
      game.host.startDuel(game.duel, game.decks, game.options);
      await game.pump();
      await game.advanceAI();
      await game.advanceReference();
      return game;
    } catch (error) {
      game.dispose();
      throw error;
    }
  }

  private coreState() {
    return {
      ...super.state(),
      opponent: this.opponent,
      ai: this.aiSummary(),
      ...(this.heroReference ? { heroReference: this.heroReference.status() } : {}),
    };
  }

  private queryOmniscientView(humanSeat: 0 | 1): OmniscientView {
    const handBytes = this.query(humanSeat, 2, 0x3);
    const monsterBytes = this.query(humanSeat, 4, 0x303);
    const spellBytes = this.query(humanSeat, 8, 0x3);
    const deckBytes = this.query(humanSeat, 1, 0x3);
    const extraBytes = this.query(humanSeat, 64, 0x3);
    const deckRows = parseOmniscientRows(deckBytes, 1, false);
    return {
      opponentHand: parseOmniscientRows(handBytes, 2, false),
      opponentSetMonsters: parseOmniscientRows(monsterBytes, 4, true),
      opponentSetSpells: parseOmniscientRows(spellBytes, 8, true),
      opponentDeckTop: deckRows.slice(-3).reverse(),
      opponentExtra: parseOmniscientRows(extraBytes, 64, false),
    };
  }

  async advanceAI() {
    if (this.opponent !== 'pilot' || !this.pilot) return;
    for (let budget = 0; budget < 400; budget++) {
      if (!this.prompt || this.prompt.player !== this.aiCoreSeat || this.winner || this.fault || this.disposed) return;
      if (this.prompt.retry) {
        throw new Error(`Core rejected TS pilot (${this.pilot.pilotId}) response on opcode ${this.prompt.opcode}`);
      }
      // Pass the raw core state/prompt and cumulative history in OCGCore's native coordinates.
      const aiState = this.pilot.bossHooks?.omniscient
        ? { ...this.coreState(), prompt: this.prompt, omniscient: this.queryOmniscientView(this.humanCoreSeat) }
        : { ...this.coreState(), prompt: this.prompt };
      const decision = this.pilot.answer(
        aiState,
        this.messages,
      ) as { answer?: unknown; reason?: string } | null | undefined;
      if (!decision || decision.answer === undefined) {
        throw new Error(`TS pilot (${this.pilot.pilotId}) returned no decision for opcode ${this.prompt.opcode}`);
      }
      const raw = responseBytes(this.prompt, decision.answer);
      this.send(raw, 'pilot', decision.answer);
      await this.pump();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    throw new Error('AI action budget exceeded');
  }

  async advanceReference() {
    if (!this.heroReference || this.swapSeats) return;
    for (let budget = 0; budget < 400; budget++) {
      if (!this.prompt || this.prompt.player !== 0 || this.winner || this.fault || this.disposed) return;
      // UI decoration replaces numeric effect descriptions with card text. Use the original core prompt.
      const planned = this.heroReference.answer({ ...this.coreState(), prompt: this.prompt }, this.messages);
      if (!planned) return;
      this.send(responseBytes(this.prompt, planned.answer), 'player', planned.answer);
      await this.pump();
      await this.advanceAI();
    }
    this.heroReference.pause('reference_action_budget');
  }

  async respond(id: string, answer: any, from?: HistoryCursor) {
    if (
      !this.prompt ||
      this.prompt.id !== id ||
      (this.opponent !== 'manual' && this.prompt.player !== this.humanCoreSeat) ||
      this.fault ||
      this.disposed
    ) {
      throw Error('Stale or unavailable player question');
    }
    const raw = responseBytes(this.prompt, answer);
    if (this.prompt.player === this.humanCoreSeat) this.heroReference?.pause('manual_response');
    let sent = false;
    try {
      this.send(raw, 'player', answer);
      sent = true;
      await this.pump();
    } catch (error) {
      this.fault = String(error);
      if (sent) this.prompt = null;
      throw error;
    }
    try {
      await this.advanceAI();
      await this.advanceReference();
    } catch (error) {
      this.fault = String(error);
      this.prompt = null;
    }
    return this.nativeState(from);
  }

  private aiSummary() {
    if (this.opponent !== 'pilot' || !this.pilot) return null;
    const deckLabel = this.pilotMatch?.entry?.displayName
      ?? (this.pilot.tier === 'combo' ? '展开库辅助 · ComboAssisted' : '通用策略 · SharedDefault');
    const name = this.opponentName ? `${this.opponentName} · ${deckLabel.split(' · ')[0]}` : deckLabel;
    return {
      name,
      decisions: this.aiDecisions,
      strategy: this.requestedStrategy,
      matchedId: this.pilot.pilotId,
      tier: this.pilot.tier,
      confidence: this.pilotMatch?.confidence ?? 'none',
    };
  }

  state() {
    const raw = this.coreState();
    return this.swapSeats ? flipPerspectiveState(raw) : raw;
  }

  private projectedMessages(start = 0) {
    const messages = start ? this.messages.slice(start) : this.messages;
    const mapped = messages.map(m =>
      (m.prompt ? { ...m, prompt: { ...m.prompt, id: `${this.session}:${m.index}` } } : m),
    );
    return this.swapSeats ? flipPerspectiveMessages(mapped).map(projectSeatPackets) : mapped;
  }

  private projectedQueries(start = 0, viewer?: number): SourceDuelQuery[] {
    // record() appends equally sized plans for both seats. Cursors only split between plans.
    const offset = viewer === undefined ? start : start * 2;
    let queries = offset ? this.sourceQueries.slice(offset) : this.sourceQueries;
    // Filter in core coordinates before mapping the human seat to UI player zero.
    if (viewer !== undefined) queries = queries.filter(q => q.viewer === viewer);
    if (this.swapSeats) {
      queries = queries.map(flipSourceQuery)
        .sort((a, b) => a.afterIndex - b.afterIndex || a.viewer - b.viewer || a.ordinal - b.ordinal || a.index - b.index);
    } else if (viewer === undefined) return queries;
    return queries.map((entry, index) => ({ ...entry, index: start + index }));
  }

  private projectedResponses(start = 0): SourceDuelResponse[] {
    const responses = start ? this.sourceResponses.slice(start) : this.sourceResponses;
    return this.swapSeats
      ? responses.map(r => ({ ...r, player: r.player ^ 1 }))
      : responses;
  }

  export() {
    const messages = this.projectedMessages();
    const state = this.buildNativeState(messages);
    const responses = this.responses.map(r => ({
      ...r,
      player: this.swapSeats ? r.player ^ 1 : r.player,
      message_count: r.messageCount,
      automatic_empty_chain: r.actor === 'automatic',
    }));
    return {
      ...super.export(),
      options: this.options,
      decks: this.originalDecks,
      state,
      sourceQueries: state.sourceQueries ?? [],
      sourceInitialCounts: state.sourceInitialCounts,
      messages,
      responses,
    };
  }

  publicDiagnostics() {
    return {
      schema: 'mdpro3-browser-public-diagnostics-1',
      status: this.disposed ? 'disposed' : this.fault ? 'error' : this.winner ? 'finished' : 'active',
      viewer: this.humanCoreSeat,
      turns: this.messages.reduce((count, message) => count + Number(message.opcode === 40), 0),
      sourceContract: {
        queriesCount: this.sourceQueries.length,
        responsesCount: this.sourceResponses.length,
        messagesCount: this.messages.length,
      },
    };
  }

  proof() {
    const { cards, ...state } = this.state();
    return {
      schema: 'mdpro3-browser-live-proof-1',
      snapshotPolicy: 'defer-chain-opening-hint-v1',
      optionOrderPolicy: 'sanctuary-link-v1',
      session: this.session,
      seed: this.seed,
      coreSeed: this.coreSeed,
      options: this.options,
      decks: this.decks,
      originalDecks: this.originalDecks,
      provenance: {
        runtime: 'browser-worker',
        core: 'W-04 accepted WASM',
        aiRuntime: this.opponent === 'pilot' ? 'ts-pilot' : null,
        strategy: this.opponent === 'pilot' ? (this.pilot?.pilotId ?? this.requestedStrategy) : null,
        requestedStrategy: this.opponent === 'pilot' ? this.requestedStrategy : null,
        firstPlayer: this.firstPlayer,
        opponentName: this.opponentName ?? null,
        matchConfidence: this.opponent === 'pilot' ? (this.pilotMatch?.confidence ?? 'none') : null,
        fixedReplayInputs: false,
        prerelease: this.assets.data.manifest.prerelease ?? null,
      },
      operations: this.operations,
      aiTrace: this.aiTrace.map(({ afterMessage, replies, packetSha256, queriesSha256 }) => ({
        afterMessage,
        replies,
        packetSha256,
        queriesSha256,
      })),
      scriptHashes: this.host.loadedScripts(),
      luaLogs: this.host.logs,
      aiDiagnostics: this.pilotMatch
        ? {
            matchedId: this.pilotMatch.matchedId,
            score: this.pilotMatch.score,
            confidence: this.pilotMatch.confidence,
            reason: this.pilotMatch.reason,
            candidates: this.pilotMatch.candidates,
          }
        : null,
      state,
      memory: this.host.memory(),
    };
  }

  record(message: any) {
    super.record(message);
    if (!triggers.has(message.opcode)) return;
    const reads = new Map<string, Uint8Array>();
    for (const viewer of [0, 1]) {
      const plan = [[0, 4], [1, 4], [0, 8], [1, 8], [0, 16], [1, 16], [viewer, 2], [viewer, 64], [viewer, 32]];
      plan.forEach(([player, location], ordinal) => {
        const key = `${player}/${location}`;
        if (!reads.has(key)) reads.set(key, this.query(player, location, flags[location]));
        const body = normalQuery(reads.get(key)!, player, location, viewer);
        const packet = new Uint8Array(body.length + 3);
        packet.set([6, player, location]);
        packet.set(body, 3);
        this.sourceQueries.push({
          index: this.sourceQueries.length,
          afterIndex: message.index,
          triggerOpcode: message.opcode,
          chunkIndex: this.chunks.length - 1,
          viewer,
          ordinal,
          player,
          location,
          flags: flags[location],
          cache: 0,
          raw: hex(packet),
        });
      });
    }
  }

  send(raw: Uint8Array, actor: 'player' | 'pilot' | 'windbot' | 'automatic', answer?: any) {
    const p = this.prompt;
    if (!p) return super.send(raw, actor, answer);
    const metadata = {
      afterIndex: this.messages.length - 1,
      messageCount: this.messages.length,
      responseIndex: this.responses.length,
      id: p.id,
      prompt: p.opcode,
      player: p.player,
      raw: hex(raw),
      automaticEmptyChain: actor === 'automatic',
      retry: !!p.retry,
      boundary: 'set_responseb_returned' as const,
    };
    this.sourceResponses.push({ index: this.sourceResponses.length, ...metadata, phase: 'attempt' });
    try {
      super.send(raw, actor, answer);
      if (actor === 'pilot') this.aiDecisions++;
      this.sourceResponses.push({ index: this.sourceResponses.length, ...metadata, phase: 'completed' });
    } catch (error) {
      this.sourceResponses.push({ index: this.sourceResponses.length, ...metadata, phase: 'failed', error: String(error) });
      throw error;
    }
  }

  private buildNativeState(messages = this.projectedMessages(), from?: HistoryCursor, viewer?: number): NativeState {
    const fieldEvents = messages.map(({ index, opcode, raw }) => ({ index, opcode, raw }));
    return {
      ...this.state(),
      fieldEvents,
      sourceQueries: this.projectedQueries(from?.sourceQueries, viewer),
      sourceResponses: this.projectedResponses(from?.sourceResponses),
      sourceInitialCounts: this.originalDecks.map(d => [d.main.length, d.extra.length]),
    } as NativeState;
  }

  private queryViewer() {
    // Manual play controls both seats locally and switches perspective at each prompt.
    return this.opponent === 'manual' ? undefined : this.humanCoreSeat;
  }

  historyCursor(runId: string, revision: number): HistoryCursor {
    return { runId, revision, viewer: this.humanCoreSeat, fieldEvents: this.messages.length,
      sourceQueries: this.queryViewer() === undefined ? this.sourceQueries.length : this.sourceQueries.length / 2,
      sourceResponses: this.sourceResponses.length };
  }

  nativeState(from?: HistoryCursor): NativeState {
    if (from && from.viewer !== this.humanCoreSeat) from = undefined;
    return this.buildNativeState(this.projectedMessages(from?.fieldEvents), from, this.queryViewer());
  }

  async contractExport(format: 'proof' | 'full') {
    if (format === 'full') {
      const exported = this.export();
      return {
        ...exported,
        nativeState: exported.state,
        sourceQueries: exported.sourceQueries,
        sourceResponses: exported.state.sourceResponses ?? [],
      };
    }
    const raw = this.buildNativeState();
    const digest = (value: unknown) => sha256(new TextEncoder().encode(JSON.stringify(value)));
    const [queriesSha256, responsesSha256, ...orderedSha256] = await Promise.all([
      digest(raw.sourceQueries ?? []),
      digest(raw.sourceResponses ?? []),
      ...[0, 1].map(v => digest(sourceDuelOrderedState(raw, v))),
    ]);
    return {
      ...this.proof(),
      sourceContract: {
        queries: (raw.sourceQueries ?? []).length,
        responses: (raw.sourceResponses ?? []).length,
        queriesSha256,
        responsesSha256,
        orderedSha256,
        initialCounts: raw.sourceInitialCounts,
      },
    };
  }
}
