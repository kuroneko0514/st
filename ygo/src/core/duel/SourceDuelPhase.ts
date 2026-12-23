import type { NativeState } from './NativeDuelClient';

/** DuelMessage.NewTurn/NewPhase and DamageStepStart/End, at the displayed event prefix. */
export function sourcePhaseBelow(state: Pick<NativeState, 'fieldEvents'>): string {
  let text = '';
  for (const event of state.fieldEvents ?? []) {
    if (event.opcode === 40) text = '';
    else if (event.opcode === 41) {
      const bytes = Uint8Array.from(event.raw.match(/../g)!, b => parseInt(b, 16));
      const phase = new DataView(bytes.buffer).getUint16(1, true);
      text = '';
      if (phase === 16) text = '01';
      else if (phase === 32) text = '02';
      else if (phase === 64) text = '03';
    } else if (event.opcode === 113) text = '03';
    else if (event.opcode === 114) text = '04';
  }
  return text;
}
