import type { SourceDuelLogEntry } from './SourceDuelLog';
import type { SourceLogAddress, SourceLogCard, SourceLogSingleCardRow } from './SourceDuelLogTypes';

export interface SourceLogLocationState { icons: string[] }
type Owner = { owner: number; mine: boolean };
type TextRow = { kind: 'text'; prefab: 'DuelLogText' | 'DuelLogText2'; text: string; boxed: boolean; indent: false };
export type SourceLogPresentedCard = SourceLogSingleCardRow & Owner & {
  prefab: 'DuelLogSingleCard' | 'DuelLogSingleCard2'; live: false; rotation: 0 | 90;
  faceDown: boolean; buttonEnabled: true; previewEnabled: boolean;
  sourceState: SourceLogLocationState; toState: SourceLogLocationState | null;
  reasonAlign: 'left' | 'center';
};
export type SourceDuelLogPresentationRow =
  | TextRow
  | Extract<SourceDuelLogEntry, { kind: 'hint' }>
  | (Extract<SourceDuelLogEntry, { kind: 'attack' }> & Owner & { prefab: 'DuelLogAttack' })
  | (Extract<SourceDuelLogEntry, { kind: 'counter' }> & Owner & { prefab: 'DuelLogCounter' })
  | SourceLogPresentedCard
  | (Owner & { kind: 'turn'; prefab: 'DuelLogNewTurn'; text: string; turn: number; lp: number[] })
  | { kind: 'phase'; prefab: 'DuelLogNewPhase'; text: string }
  | (Owner & { kind: 'lp'; prefab: 'DuelLogLpChange'; text: string; amount: number; displayLp: number; red: boolean; indent: boolean })
  | { kind: 'chain'; prefab: 'DuelLogChaining'; label: string; chainIndex: number | null;
      card: SourceLogCard | null; owner: number | null; mine: boolean | null; live: true; buttonEnabled: boolean }
  | (Owner & { kind: 'opening'; prefab: 'DuelLogSingleCard'; text: string; to: SourceLogAddress;
      sourceState: SourceLogLocationState; cards: Array<{ card: SourceLogCard; live: false; buttonEnabled: boolean;
        previewEnabled: boolean; faceDown: false; rotation: 0 }> });
export interface SourceDuelLogPresentation { index: number; rows: SourceDuelLogPresentationRow[] }

/** TextureContainer.GetLocationIcons order: [inner zone, outer controller], or one field icon. */
export function sourceLogLocationState(p: SourceLogAddress, viewer = 0): SourceLogLocationState {
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid source log presentation viewer');
  const mine = p.controller === viewer, controller = mine ? 'controllerMe' : 'controllerOp';
  if ((p.location & 12) && !(p.location & 128)) {
    if ((p.location & 8) && p.sequence === 5) return { icons: ['locationFieldMagic', controller] };
    const monster = !!(p.location & 4), maximum = monster ? 6 : 4;
    return { icons: p.sequence >= 0 && p.sequence <= maximum
      ? [`location${mine ? 'My' : 'Op'}${monster ? 'M' : 'S'}Zone${p.sequence}`] : [] };
  }
  const location = [[128, 'Overlay'], [1, 'Deck'], [64, 'Extra'], [2, 'Hand'], [16, 'Grave'], [32, 'Removed']]
    .find(([mask]) => !!(p.location & Number(mask)))?.[1];
  return { icons: [...(location ? [`location${location}`] : []), controller] };
}

const copyCard = (card: SourceLogCard): SourceLogCard => ({ ...card,
  ...(card.cacheFrom ? { cacheFrom: { ...card.cacheFrom } } : {}) });
const owner = (controller: number, viewer: number): Owner => ({ owner: controller, mine: controller === viewer });
// LogMessage.Draw uses a fresh GPS with only Hand/controller set, including for every opening card.
const drawAddress = (controller: number): SourceLogAddress => ({ controller, location: 2, sequence: 0, position: 0 });
function cardRow(row: SourceLogSingleCardRow, viewer: number): SourceLogPresentedCard {
  const to = row.opcode === 90 ? drawAddress(row.to.controller) : { ...row.to };
  const from = row.from && { ...row.from }, card = { ...copyCard(row.card), ...to };
  const sourceState = sourceLogLocationState(from ?? to, viewer);
  return { ...row, card, from, to, ...owner(to.controller, viewer),
    prefab: row.code > 0 ? 'DuelLogSingleCard' : 'DuelLogSingleCard2', live: false,
    // Literal DuelLog predicates: Overlay.position stays a material index in the identity layer.
    rotation: !(to.location & 128) && (to.location & 4) && (to.position & 12) ? 90 : 0,
    faceDown: row.code > 0 && !(to.location & 128) && !(to.position & 5), buttonEnabled: true, previewEnabled: row.code > 0,
    sourceState, toState: from ? sourceLogLocationState(to, viewer) : null,
    reasonAlign: !from && sourceState.icons.length === 1 ? 'left' : 'center' };
}

/** Projects safe chronological entries only. No final-board input and no parsing display text for identity. */
export function sourceDuelLogPresentation(entry: SourceDuelLogEntry, viewer = 0): SourceDuelLogPresentation {
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid source log presentation viewer');
  const rows: SourceDuelLogPresentationRow[] = [];
  if (entry.kind === 'counter') rows.push({ ...entry, card: copyCard(entry.card), to: { ...entry.to },
    prefab: 'DuelLogCounter', ...owner(entry.to.controller, viewer) });
  else if (entry.kind === 'hint') rows.push({ ...entry, card: entry.card && copyCard(entry.card), to: { ...entry.to } });
  else if (entry.kind === 'attack') rows.push({ ...entry, from: { ...entry.from }, to: { ...entry.to },
    attacker: copyCard(entry.attacker), defender: entry.defender && copyCard(entry.defender),
    fromState: { icons: [...entry.fromState.icons] }, toState: entry.toState && { icons: [...entry.toState.icons] },
    prefab: 'DuelLogAttack', ...owner(entry.from.controller, viewer) });
  else if (entry.kind === 'turn') rows.push({ kind: 'turn', prefab: 'DuelLogNewTurn', ...owner(entry.player, viewer),
    text: `第${entry.turn}回合`, turn: entry.turn, lp: [...entry.lp] });
  else if (entry.kind === 'phase') rows.push({ kind: 'phase', prefab: 'DuelLogNewPhase', text: entry.text });
  else if (entry.kind === 'lp') rows.push({ kind: 'lp', prefab: 'DuelLogLpChange', ...owner(entry.player, viewer),
    text: entry.reason, amount: entry.amount, displayLp: entry.displayLp, red: entry.red, indent: entry.indent });
  else if ('group' in entry && entry.group === 'opening-draw') {
    const cards = entry.rows.filter((row): row is SourceLogSingleCardRow => row.kind === 'card');
    if (!cards.length) throw Error('Invalid source log opening draw cards');
    const to = drawAddress(cards[0].to.controller);
    rows.push({ kind: 'opening', prefab: 'DuelLogSingleCard', ...owner(to.controller, viewer), text: '抽卡', to,
      sourceState: sourceLogLocationState(to, viewer), cards: cards.map(row => ({
        card: { ...copyCard(row.card), ...to }, live: false, buttonEnabled: row.code > 0,
        previewEnabled: row.code > 0, faceDown: false, rotation: 0 })) });
  } else for (const row of entry.rows) {
    if (row.kind === 'card') rows.push(cardRow(row, viewer));
    else if (entry.kind === 'chain' && ['activate', 'resolve', 'end'].includes(entry.group ?? '')) {
      const chain = row.chain, end = entry.group === 'end';
      if (!end && (!chain || !Number.isInteger(chain.index) || chain.index < 1))
        throw Error('Missing source log chain presentation metadata');
      const card = end ? null : copyCard(chain!.card);
      rows.push({ kind: 'chain', prefab: 'DuelLogChaining', chainIndex: end ? null : chain!.index,
        label: end ? row.text : entry.group === 'resolve' ? '效果处理' : '连锁', card,
        owner: card?.controller ?? null, mine: card ? card.controller === viewer : null,
        live: true, buttonEnabled: !!card });
    } else rows.push({ kind: 'text', prefab: row.prefab ?? (row.indent ? 'DuelLogText2' : 'DuelLogText'),
      text: row.text, boxed: row.boxed, indent: false });
  }
  return { index: entry.index, rows };
}
