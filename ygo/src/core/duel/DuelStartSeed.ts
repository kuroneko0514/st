export const DEFAULT_DUEL_SEED = 20261023;
const MAX_SEED = 0xffffffff;

export function validDuelSeed(value: number) {
  return Number.isInteger(value) && value > 0 && value <= MAX_SEED;
}

function randomSeed() {
  try {
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return 1 + Math.floor(Math.random() * MAX_SEED);
  }
}

/** Debug games retain valid replay seeds. Never retry a stuck entropy source. */
export function duelStartSeed(previous: number, debug: boolean, random = randomSeed): number {
  if (debug) return validDuelSeed(previous) ? previous : DEFAULT_DUEL_SEED;
  const next = random();
  if (validDuelSeed(next) && next !== previous) return next;
  return validDuelSeed(previous) && previous < MAX_SEED ? previous + 1 : 1;
}
