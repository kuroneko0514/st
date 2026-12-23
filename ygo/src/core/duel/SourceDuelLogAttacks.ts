import type { NativeState } from './NativeDuelClient';
import { hiddenOpponentCard, sourceLogBytes, sourceLogCardTimeline, sourceLogGPS, type SourceLogCardTimeline } from './SourceDuelLogCards';
import { sourceLogSingleCard, type SourceLogAddress, type SourceLogCard, type SourceLogCatalog,
  type SourceLogRow } from './SourceDuelLogTypes';
import { sourceLogLocationState, type SourceLogLocationState } from './SourceDuelLogPresentation';

interface Context { index: number; turn: number; phase: number; text: string }
export interface SourceLogAttackDeclarationEntry extends Context {
  kind: 'attack'; opcode: 110; height: 95; from: SourceLogAddress; to: SourceLogAddress;
  attacker: SourceLogCard; defender: SourceLogCard | null; direct: boolean; targetPlayer: number;
  attackerRotation: 0 | 90; defenderRotation: 0 | 90; attackerCover: boolean; defenderCover: boolean;
  fromState: SourceLogLocationState; toState: SourceLogLocationState | null; arrowColor: string; indent: boolean;
}
export interface SourceLogAttackDisabledEntry extends Context {
  kind: 'attack-disabled'; opcode: 112; safeCards: SourceLogCard[]; rows: SourceLogRow[];
}
export type SourceLogAttackEntry = SourceLogAttackDeclarationEntry | SourceLogAttackDisabledEntry;

/** LogMessage.Attack captures code/GPS for both click closures. AttackDisabled instead
 * reads the saved GameCard at 112. Never consult the final field or fill a past ID.
 * DuelMessage.Start/ReloadField dispose old GameCards (Destroy(this)); the reference
 * cannot attach to a newly created object at the same GPS after either reset. */
export function nativeDuelAttackLog(state: NativeState | null, viewer = 0, catalog: SourceLogCatalog = new Map(),
  timeline: SourceLogCardTimeline = sourceLogCardTimeline(state, viewer, catalog)) {
  const entries: SourceLogAttackEntry[] = [], logs = new Map<number, string>(), handled = new Set<number>();
  const issues: Array<{ index: number; reason: string }> = [];
  if (!state?.session) return { entries, logs, handled, issues };
  if (viewer !== 0 && viewer !== 1) throw Error('Invalid native attack log viewer');
  let attackingId: string | undefined, solving = 0;
  const add = (entry: SourceLogAttackEntry) => { entries.push(entry); logs.set(entry.index, entry.text); };
  const firstIcon = (gps: SourceLogAddress) => ({ icons: sourceLogLocationState(gps, viewer).icons.slice(0, 1) });
  const label = (card: SourceLogCard) => card.name || '未知卡片';
  for (const event of state.fieldEvents ?? []) {
    const { index, opcode } = event;
    if (opcode === 4 || opcode === 162) {
      attackingId = undefined; solving = 0;
      entries.length = 0; logs.clear(); issues.length = 0;
      continue;
    }
    if (opcode === 72) { solving = sourceLogBytes(event, [2])[1]; continue; }
    if (opcode === 74) { sourceLogBytes(event, [1]); solving = 0; continue; }
    if (opcode !== 110 && opcode !== 112) continue;
    handled.add(index);
    const b = sourceLogBytes(event, [opcode === 110 ? 9 : 1]), context = timeline.contextAt(index);
    const common = { index, turn: context.turn, phase: context.phase };
    if (opcode === 112) {
      const card = attackingId ? timeline.cardById(index, attackingId) : undefined;
      if (!card) { issues.push({ index, reason: 'AttackDisabled card not found' }); continue; }
      const to = { controller: card.controller, location: card.location, sequence: card.sequence, position: card.position };
      const row = sourceLogSingleCard(index, opcode, card, null, to, '攻击被无效', { viewer, indent: solving > 0 });
      add({ ...common, kind: 'attack-disabled', opcode, text: row.text, safeCards: [{ ...card }], rows: [row] });
      continue;
    }
    const from = sourceLogGPS(b, 1), to = sourceLogGPS(b, 5), found = timeline.cardAt(index, from);
    // Literal assignment precedes the source null check: a missing new attacker
    // replaces the old reference; a later 112 cannot resurrect the earlier attack.
    attackingId = found?.id;
    if (!found) { issues.push({ index, reason: 'Attack card not found' }); continue; }
    const target = to.location ? timeline.cardAt(index, to) : undefined;
    const snapshot = (card: SourceLogCard, gps: SourceLogAddress) =>
      !timeline.revealAll && hiddenOpponentCard(gps, viewer)
        ? { ...card, ...gps, code: 0, name: '', type: undefined } : { ...card, ...gps };
    const attacker = snapshot(found, from), defender = target ? snapshot(target, to) : null;
    const mine = from.controller === viewer, direct = !defender;
    add({ ...common, kind: 'attack', opcode, height: 95, from, to, attacker, defender, direct,
      targetPlayer: 1 - from.controller, attackerRotation: from.position & 12 ? 90 : 0,
      defenderRotation: to.position & 12 ? 90 : 0,
      // Attacker Back is inactive in the Prefab. Defender Back starts active and
      // the source hides it for zero code or FaceUp, independently of rotation.
      attackerCover: false, defenderCover: !!target && target.code > 0 && !(to.position & 5),
      fromState: firstIcon(from), toState: defender ? firstIcon(to) : null,
      arrowColor: mine ? 'rgb(0 50% 100%)' : 'rgb(100% 20% 20%)', indent: solving > 0,
      text: `攻击 · ${label(attacker)} → ${defender ? label(defender) : `${mine ? '对方' : '我方'}玩家`}` });
  }
  return { entries, logs, handled, issues };
}
