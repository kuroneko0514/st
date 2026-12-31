import type { NativeAnswer, NativePrompt } from './NativeDuelClient';
import { sourceFieldSendable, sourceSumAlternative } from './SourceSelection';

/** DuelMessage's returns before any FieldSelect/popup is constructed. */
export function sourceAutomaticSelection(prompt: NativePrompt | null): NativeAnswer | null {
  if (!prompt) return null;
  if (prompt.opcode === 15 && !prompt.cancelable && prompt.min === 1 && (prompt.max ?? 1) >= 1 && prompt.cards?.length === 1) return { indices: [0] };
  if (prompt.opcode === 14 && prompt.choices.length === 1) return { value: prompt.choices[0].value };
  if (prompt.opcode !== 23 || prompt.mode) return null;
  if (sourceFieldSendable(prompt, [])) return sourceSumAlternative(prompt, false) ? null : { indices: [] };
  const indices = (prompt.cards ?? []).map((_, index) => index);
  return sourceFieldSendable(prompt, indices) && !sourceSumAlternative(prompt, true) ? { indices } : null;
}
