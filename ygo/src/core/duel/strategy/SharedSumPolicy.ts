import { finiteScore, solveSelectSum, validSumParameter } from './SharedPilotGuardrails.ts';

type Contribution = { parameter?: number; level?: number };

/** Pilot prompts can carry a fixed 31-bit value. Keep it intact in both columns. */
export function contributionPair(card: Contribution): [number, number] {
  const parameter = card.parameter ?? card.level ?? 1;
  if (!validSumParameter(parameter)) throw new RangeError('Invalid SELECT_SUM parameter');
  const word = parameter >>> 0;
  if (word & 0x80000000) return [word & 0x7fffffff, word & 0x7fffffff];
  return [word & 0xffff, (word >>> 16) || (word & 0xffff)];
}

/** Some routes prefer a group that also works on clients comparing whole columns.
 * Project each column independently, keeping physical indices and original scores. */
export function alignedSum<T extends Contribution>(prompt: {
  cards?: readonly T[]; mandatory?: readonly T[]; target?: number; min?: number; max?: number; mode?: number;
}, score: (card: T, index: number) => number = () => 0): number[] | undefined {
  if (prompt.mode) return solveSelectSum(prompt, score);
  const cards = prompt.cards ?? [];
  const valid = (c: T) => validSumParameter(c.parameter ?? c.level ?? 1);
  if (!cards.every(valid) || !(prompt.mandatory ?? []).every(valid)) return undefined;
  const scores = cards.map((c, i) => finiteScore(score(c, i)));
  const groups = [0, 1].flatMap(column => {
    const project = (c: T) => ({ parameter: (contributionPair(c)[column] | 0x80000000) >>> 0 });
    const result = solveSelectSum({
      ...prompt, cards: cards.map(project), mandatory: prompt.mandatory?.map(project),
    }, (_, i) => scores[i]);
    return result ? [result] : [];
  });
  const value = (indices: number[]) => indices.reduce((n, i) => n + scores[i], 0);
  return groups.sort((a, b) => a.length - b.length || value(b) - value(a))[0] ?? solveSelectSum(prompt, (_, i) => scores[i]);
}
