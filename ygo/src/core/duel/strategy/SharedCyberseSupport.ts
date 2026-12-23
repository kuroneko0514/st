import { artworkCode } from './SharedArtwork.ts';
import { choosePublicCounter, publicNegationTargetValue } from './SharedPublicEffects.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';
import type { CyberseBudget } from './SharedCyberseEngine.ts';

export const CYBERSE_SUPPORT = {
  defenser: 20455229,
  guardian: 86605184,
  desave: 92422871,
  aggregator: 9940036,
  terrahertz: 64211118,
  crystal: 61668670,
  decoder: 30342076,
  wicckid: 52698008,
  disciple: 32995276,
  devotee: 48068378,
  linguriboh: 24842059,
  smallWorld: 89558743,
  avramax: 21887175,
  ip: 65741786,
  apollousa: 4280258,
  almiraj: 60303245,
  spider: 98978921,
} as const;
type Card = UtilityCard & { level?: number; defense?: number; link?: number };

/** All three stages use our own printed hand/deck facts; no opponent identity is consulted. */
export function smallWorldRoute(cards: Card[], value: (c: Card) => number): number[] | undefined {
  const hand = cards.filter(c => c.controller === 0 && c.location === 2 && (c.type ?? 0) & 1);
  const deck = cards.filter(c => c.controller === 0 && c.location === 1 && (c.type ?? 0) & 1);
  const keys = ['race', 'attribute', 'level', 'attack', 'defense'] as const;
  const connects = (a: Card, b: Card) =>
    keys.every(k => a[k] !== undefined && b[k] !== undefined) && keys.filter(k => a[k] === b[k]).length === 1;
  let best: { score: number; route: number[] } | undefined;
  for (const a of hand)
    for (const b of deck) {
      if (!connects(a, b)) continue;
      for (const c of deck) {
        if (!connects(b, c)) continue;
        const score = value(c) - value(a) * 0.35 - value(b) * 0.05;
        if (!best || score > best.score) best = { score, route: [a.code, b.code, c.code] };
      }
    }
  return best?.route;
}

export function cyberseSupportActivation(c: Card, n: number, f: UtilityFrame, b: CyberseBudget): number | undefined {
  const X = CYBERSE_SUPPORT,
    code = artworkCode(c.code);
  if ([X.defenser, X.decoder].includes(code as never)) return b.extend ? 280 : -1;
  if (code === X.guardian) return n === 0 ? (b.extend ? 280 : -1) : f.turnPlayer === 1 ? 270 : -1;
  if (code === X.terrahertz)
    return f.turnPlayer === 0 && f.turn > 1 && f.phase < 8 && f.cards.some(x => x.controller === 1 && x.location === 4)
      ? -1
      : 290;
  if (code === X.desave && n === 0) return b.extend ? 270 : -1;
  if ([X.desave, X.linguriboh, X.apollousa].includes(code as never)) {
    if (code === X.linguriboh && c.location === 16) return -1;
    const mode =
      code === X.desave ? 'spell_trap_chain' : code === X.linguriboh ? 'trap_activation' : 'monster_chain';
    return choosePublicCounter(
      f.chains,
      [
        {
          id: `cyberse-${code}`,
          card: code,
          value: 275,
          capability: {
            mode,
            negation: code === X.linguriboh ? 'effect' : 'activation',
            cost: 0,
            flexibility: code === X.apollousa ? 1 : 2,
            minimumPriority: 85,
          },
        },
      ],
      f,
    ).action === 'counter'
      ? 275
      : -1;
  }
  if (code === X.aggregator) return 270;
  if (code === X.crystal) return b.extend ? 270 : -1;
  if (code === X.wicckid) return b.drawLocked ? -1 : 275;
  if (code === X.avramax) return 280;
  // Devotee's mandatory lock is legal, but its route is deliberately kept out of proactive Link-3 lines.
  if (code === X.devotee) return 270;
  if (code === X.disciple) return b.drawLocked ? -1 : 260;
  if (code === X.ip)
    return f.turnPlayer === 1 && f.cards.filter(x => x.controller === 0 && x.location === 4).length >= 3 ? 270 : -1;
  if (code === X.almiraj)
    return f.chains.at(-1)?.targets?.some(x => x.controller === 0 && x.location === 4 && x.sequence !== c.sequence)
      ? 260
      : -1;
  if (code === X.spider) return b.extend ? 270 : -1;
}

export function cyberseSupportExtra(c: Card, f: UtilityFrame, b: CyberseBudget): number | undefined {
  const X = CYBERSE_SUPPORT,
    code = artworkCode(c.code),
    field = f.cards.filter(x => x.controller === 0 && x.location === 4);
  const has = (id: number, loc: number) =>
    f.cards.some(x => x.controller === 0 && artworkCode(x.code) === id && x.location === loc);
  if (!Object.values(X).includes(code as never)) return;
  if (!b.extend || b.fireLocked || has(X.terrahertz, 4)) return -1;
  if (code === X.terrahertz) return 305;
  if (code === X.decoder)
    return (!has(X.decoder, 4) && !f.used.has(`${X.decoder}:0`) && field.some(x => x.code === X.defenser)) ||
      (!field.some(x => (x.type ?? 0) & 0x4000000) && has(71278040, 2))
      ? 285
      : -1;
  if (code === X.crystal) return has(46947713, 16) && !f.used.has(`${X.crystal}:0`) ? 280 : -1;
  if (code === X.linguriboh || code === X.almiraj || code === X.spider)
    return !field.some(x => (x.type ?? 0) & 0x4000000)
      ? has(71278040, 2) || field.some(x => x.code === X.defenser)
        ? 250
        : code === X.linguriboh
          ? 170
          : -1
      : -1;
  if (code === X.avramax)
    return f.turnPlayer === 1 ||
      (f.turn > 1 && f.cards.some(x => x.controller === 1 && x.location === 4 && (x.attack ?? 0) >= 3000))
      ? 265
      : -1;
  if (code === X.apollousa) return !has(X.apollousa, 4) && f.turnPlayer === 1 ? 265 : -1;
  if (code === X.ip) return !has(X.ip, 4) && has(61245672, 4) && has(87804365, 8) ? 220 : -1;
  if (code === X.wicckid)
    return !b.normalUsed && !has(17946349, 2) && !f.used.has(`${X.wicckid}:0`) && field.length >= 3 ? 245 : -1;
  return -1;
}

export function cyberseSupportSelection(
  c: Card,
  source: number | undefined,
  hint: number,
  f: UtilityFrame,
): number | undefined {
  const X = CYBERSE_SUPPORT,
    has = (id: number, loc: number) => f.cards.some(x => x.controller === 0 && x.code === id && x.location === loc);
  if (source === X.defenser && c.location === 1) return c.code === X.guardian ? 1000 : 100;
  if (source === X.terrahertz && [1, 64].includes(c.location)) {
    if (c.code === X.desave && !has(X.desave, 16)) return 2000;
    if (c.code === X.aggregator && f.cards.some(x => x.controller === 1 && x.location === 4)) return 1800;
    if (c.code === 52354896) return 1700;
    const host = f.cards.find(x => x.controller === 0 && x.code === X.terrahertz && x.location === 4);
    return (host?.attribute ?? 0) & (c.attribute ?? 0) ? 10 : 500;
  }
  if (source === X.aggregator && c.location === 4) return c.controller === 1 ? publicNegationTargetValue(c, f) : -1000;
  if (source === X.crystal && c.location === 16) return c.code === 46947713 ? 1000 : 100;
  if (source === X.wicckid && c.location === 1) return c.code === 17946349 ? 1000 : 100;
  if (source === X.wicckid && c.location === 16) return [36521307, 27182739, 17946349].includes(c.code) ? -500 : 500;
  if (source === X.disciple && c.location === 4) return c.code === X.devotee ? 1000 : -500;
}
