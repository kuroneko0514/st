/** All coordinates here are pilot-relative (self = 0). No card database or pilot dependencies. */
type Address = { controller: number; location: number; position?: number; status?: number };
type Card = Address & { code: number; sequence?: number; counters?: unknown };

export function isPublicOpponentCard(c: Address): boolean {
  if (c.controller !== 1) return false;
  const up = !!((c.position ?? 0) & 5);
  return c.location === 16 || (c.location === 2 && (up || !!((c.status ?? 0) & 0x10000))) ||
    (up && [4, 8, 32, 64].includes(c.location));
}

// Build hidden slots from an allowlist. Future query fields must not become visible by default.
function fairCard(card: Card): Card {
  if (card.controller !== 1 || (card.location & 128) || isPublicOpponentCard(card)) return card;
  const { controller, location, sequence, position, counters } = card;
  return { code: 0, controller, location, sequence, position, ...(counters === undefined ? {} : { counters }) };
}

function fairCards(cards: Card[]) {
  const ownDeck = (c: Card) => c.controller === 0 && c.location === 1;
  const deck = cards.filter(ownDeck).sort((a, b) => a.code - b.code);
  let cursor = 0;
  return cards.map(c => {
    if (!ownDeck(c)) return fairCard(c);
    const sequence = cursor++;
    return { ...deck[sequence], sequence };
  });
}

type Candidate = Card & { parameter?: number; tribute?: number; available?: number };
type Question = {
  player?: number; opcode?: number; code?: number; description?: number; hint?: string; raw?: string;
  card?: Candidate; cards?: Candidate[]; mandatory?: Candidate[];
  selected?: Candidate[]; choices?: { card?: Candidate; effect?: string; descriptionId?: number }[];
};

/** Preserve wire order and selection weights. A GPS3 offer may omit the public position. */
export function fairPrompt(prompt: unknown, state: unknown): unknown {
  if (!prompt || typeof prompt !== 'object') return prompt;
  const p = prompt as Question;
  if (p.player === 1) return { opcode: p.opcode, player: 1 };
  const cards = (state as { cards?: Card[] } | null)?.cards;
  const project = (c: Candidate) => {
    // Prompt order and values are wire indices, the physical deck slot is private.
    if (c.controller === 0 && c.location === 1) return { ...c, sequence: 0 };
    if (c.controller !== 1 || c.location === undefined || (c.location & 128) || isPublicOpponentCard(c)) return c;
    if ((c.position === undefined || c.location === 2) && cards?.some(x => x.location === c.location && x.sequence === c.sequence &&
        x.code === c.code && isPublicOpponentCard(x))) return c;
    const slot: Candidate = fairCard(c);
    for (const key of ['parameter', 'tribute', 'available'] as const) if (c[key] !== undefined) slot[key] = c[key];
    return slot;
  };
  const next = { ...p };
  delete next.raw;
  for (const key of ['cards', 'selected', 'mandatory'] as const) if (p[key]) next[key] = p[key].map(project);
  if (p.card) {
    next.card = project(p.card);
    if (p.card.controller === 1 && next.card !== p.card) {
      delete next.code;
      delete next.description;
      delete next.hint;
    }
  }
  if (p.choices) next.choices = p.choices.map(choice => {
    if (!choice.card) return choice;
    const card = project(choice.card);
    if (card === choice.card) return choice;
    const nextChoice = { ...choice, card };
    if (choice.card.controller === 0) return nextChoice;
    delete nextChoice.effect;
    delete nextChoice.descriptionId;
    return nextChoice;
  });
  return next;
}

export function fairState(state: unknown): unknown {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return state;
  const view = state as Record<string, unknown>;
  // Replay/query side channels are not part of the strategy input.
  const privateKeys = ['omniscient', 'fieldEvents', 'sourceQueries', 'sourceSelections', 'sourceResponses',
    'history', 'messages', 'heroReference', 'events'];
  if (!view.cards && !view.prompt && !privateKeys.some(key => key in view)) return state;
  const next = { ...view };
  for (const key of privateKeys) delete next[key];
  if (Array.isArray(view.cards)) next.cards = fairCards(view.cards);
  if (view.prompt) next.prompt = fairPrompt(view.prompt, next);
  return next;
}

/** Native GPS4 offsets include the opcode. Keep packet boundaries for pilots with history cursors. */
export function fairMessage(message: unknown): unknown {
  const { opcode, raw, index } = (message ?? {}) as { opcode?: number; raw?: string; index?: number };
  if (typeof opcode !== 'number' || typeof raw !== 'string') return message;
  // Raw prompts contain private search lists, as do their decoded copies. Current offers travel separately.
  const wire = (hex: string) => ({ opcode, raw: hex, ...(typeof index === 'number' ? { index } : {}) });
  if ((opcode >= 10 && opcode <= 26) || opcode === 132 || (opcode >= 140 && opcode <= 143) ||
      [6, 7, 161, 163, 164].includes(opcode)) return wire(raw.slice(0, 2));
  if (![2, 30, 31, 33, 38, 39, 42, 50, 53, 54, 55, 60, 62, 64, 90, 120, 160].includes(opcode)) return wire(raw);

  const b = Uint8Array.from(raw.match(/../g) ?? [], x => parseInt(x, 16));
  const zero = (at: number) => b.fill(0, at, at + 4);
  const hidden = (at: number, pos = b[at + 3]) => b[at] === 1 && !(b[at + 1] & 128) &&
    !isPublicOpponentCard({ controller: 1, location: b[at + 1], position: pos });
  if (opcode === 2) {
    if (b[2] === 1 && [1, 2, 3, 5].includes(b[1])) zero(3);
  } else if (opcode === 33 || opcode === 39 || opcode === 90) {
    // Only DRAW marks individual public cards using bit 31.
    if (b[1] === 1) for (let i = 3; i < b.length; i += 4) if (opcode !== 90 || !(b[i + 3] & 128)) zero(i);
  } else if (opcode === 38) {
    if (b[1] === 1 && !(b[6] & 128)) zero(3);
  } else if (opcode === 30 || opcode === 31 || opcode === 42) {
    // CONFIRM_CARDS uses a recipient and either a legacy or extended count header.
    const start = opcode === 31 && b.length !== 3 + b[2] * 7 ? 4 : 3;
    if (b[1] === 1) for (let i = start; i < b.length; i += 7) zero(i);
  } else if (opcode === 50) {
    const originHidden = !b[6] || hidden(5);
    const destHidden = !b[10] || hidden(9);
    if (originHidden && destHidden) zero(1);
    for (const at of [5, 9]) if (b[at + 1] === 1) b[at + 2] = 0;
  } else if (opcode === 120) {
    if (hidden(1)) zero(5);
  } else if (opcode === 160) {
    if (hidden(1)) zero(6);
  } else {
    if ((opcode === 54 && b[5] === 1) || hidden(5, opcode === 53 ? b[9] : b[8])) zero(1);
    if (opcode === 55 && hidden(13)) zero(9);
  }
  return wire(Array.from(b, x => x.toString(16).padStart(2, '0')).join(''));
}

export function fairMessages(messages: readonly unknown[]): readonly unknown[] {
  const batch = messages.map(fairMessage);
  return batch.every((m, i) => m === messages[i]) ? messages : batch;
}
