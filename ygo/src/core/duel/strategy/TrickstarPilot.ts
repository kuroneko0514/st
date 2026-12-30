import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, resolvePromptCardCode, solveSelectSum } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons,
  publicEffectRevivesFromGrave,
  publicEffectSummonsSource, publicEffectThreatensFieldTarget, publicMonsterTargetable, publicProtocolProtection,
  publicNegationTargetValue, publicSelectionDetails, sharedCounterRegistry,
  PublicConfirmedSelection, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, boardSpellScore, calledEffectTarget, calledRevivalTargetInstance,
  CONTROL_TRAPS, controlTrapScore, DRAW_HAND_TRAPS, drawHandTrapScore,
  expandFieldFirstSelection, graveInterruptionTargetValue, HAND_TRAPS,
  isDrawTax, NAMED_COUNTERS, namedStarterProtection, standardHandTrapScore, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const TRICKSTAR = {
  candina: 61283655, lycoris: 35199656, lilybell: 98700941, corobane: 98169343,
  stage: 35371948, terraforming: 73628505, reincarnation: 21076084, laurel: 22159429,
  eater: 63845230, desires: 35261759, darkHole: 53129443, feather: 18144506,
  scapegoat: 73915051, sheep: 73915052, waking: 10813327, ring: 83555666,
  ash: HAND_TRAPS.ash, ogre: HAND_TRAPS.ogre, maxx: HAND_TRAPS.maxx, droll: DRAW_HAND_TRAPS.droll,
  strike: CONTROL_TRAPS.strike, warning: CONTROL_TRAPS.solemnWarning, imperm: HAND_TRAPS.imperm,
  evenly: CONTROL_TRAPS.evenly, called: NAMED_COUNTERS.called, veiler: 97268402, fuwalos: DRAW_HAND_TRAPS.fuwalos,
  linkuriboh: 41999284, missus: 3987233, phoenix: 2857636, halq: 50588353,
  wonder: 98558751, falcon: 86221741, borreload: 31833038, security: 99111753,
  unicorn: 38342335, abyss: 9753964, beelze: 34408491,
  aqua: 37405032, hoody: 1410324, holly: 32448765, delfiendium: 3792766, divaridis: 14365823,
  noble: 37683441, colchica: 298846, bloom: 77307161, crimson: 51011872, bella: 41302052,
  foxglove: 86750474, blackCatbat: 94626871, drumatis: 64804137, sweetGuitar: 91272072,
  nightshade: 86825114, narkissus: 91505214, rhodode: 59604521, mandrake: 22219822,
  fusion: 88693151, diffusion: 63181559, festival: 62481203, trickstarToken: 51208047, festivalToken: 62481204,
  blueAngel: 91706817, blueMaiden: 99176254, sp: 29301450, accesscode: 86066372,
} as const;
const C = TRICKSTAR;
const WHITE_ZOA = 51522296;
const REASON_LINK = 0x10000000;
const DECK = 1, HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64;
const DRAW = 1, STANDBY = 2, MAIN1 = 4, DAMAGE = 32, MAIN2 = 256, END = 512;
const EFFECT = 0x20, TUNER = 0x1000, SYNCHRO = 0x2000, TOKEN = 0x4000, EXTRA_MONSTER = 0x4802040;
const EARTH = 1, DARK = 32, DRAGON = 8192;
const HINT = {
  discard: 501, destroy: 502, remove: 503, grave: 504, hand: 506, deck: 507, summon: 509,
  fusion: 511, synchro: 512, returnHand: 505,
  release: 500, tribute: 531, attack: 549, faceup: 514, negate: 573, link: 533, set: 510, target: 551, toField: 527,
  control: 520, effect: 550,
};
const trickstars = new Set<number>([
  C.candina, C.lycoris, C.lilybell, C.corobane, C.aqua, C.hoody, C.holly, C.delfiendium, C.divaridis,
  C.noble, C.colchica, C.bloom, C.crimson, C.bella, C.foxglove, C.blackCatbat, C.drumatis,
  C.sweetGuitar, C.nightshade, C.narkissus, C.rhodode, C.mandrake, C.trickstarToken, C.festivalToken,
]);
const bosses = new Set<number>([C.falcon, C.borreload, C.abyss, C.beelze, C.bella, C.accesscode]);
const protectedEffects = new Set<number>([C.candina, C.stage, C.reincarnation, C.waking, C.halq]);
const keySummons = new Set<number>([C.candina, C.lycoris, C.corobane, C.eater, C.aqua, C.halq, C.unicorn, C.sp, ...bosses]);
const trickstarExtenders = new Set<number>([C.lycoris, C.lilybell, C.corobane, C.aqua, C.hoody, C.halq, C.wonder]);
const targetedBackrowRemoval = new Set<number>([5318639, 8267140, C.phoenix]); // Mystical Space Typhoon, Cosmic Cyclone, Phoenix
const setTraps = new Set<number>([C.reincarnation, C.waking, C.ring, C.strike, C.warning, C.imperm, C.evenly, C.diffusion,
  C.scapegoat, C.called, C.blueMaiden]);
const printedAttack: Readonly<Record<number, number>> = {
  [C.candina]: 1800, [C.lycoris]: 1600, [C.lilybell]: 800, [C.corobane]: 2000, [C.hoody]: 600,
  [C.aqua]: 0, [C.holly]: 2000, [C.delfiendium]: 2200, [C.divaridis]: 1800, [C.noble]: 2000,
  [C.falcon]: 3500, [C.abyss]: 3200, [C.beelze]: 3000, [C.borreload]: 3000, [C.linkuriboh]: 300,
  [C.missus]: 1400, [C.security]: 1100, [C.phoenix]: 1900, [C.unicorn]: 2200, [C.halq]: 1500, [C.wonder]: 1900,
  [C.sp]: 1600, [C.accesscode]: 2300, [C.colchica]: 200, [C.bloom]: 100,
};
const linkMarkers: Readonly<Record<number, number>> = {
  [C.linkuriboh]: 2, [C.missus]: 5, [C.security]: 130, [C.phoenix]: 160, [C.unicorn]: 42,
  [C.borreload]: 45, [C.halq]: 5, [C.holly]: 5, [C.noble]: 5, [C.delfiendium]: 133,
  [C.divaridis]: 3, [C.bloom]: 2, [C.colchica]: 2, [C.crimson]: 33,
  [C.sp]: 40, [C.accesscode]: 170,
};
const arrowOffsets = [[1, -1, -1], [2, 0, -1], [4, 1, -1], [8, -1, 0], [32, 1, 0],
  [64, -1, 1], [128, 0, 1], [256, 1, 1]] as const;
const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const attackPosition = (c: Card) => Boolean((c.position ?? 1) & 1);
const disabled = (c: Card) => Boolean((c.status ?? 0) & 1);
const festivalToken = (c: Card) => c.code === C.trickstarToken || c.code === C.festivalToken;
const token = (c: Card) => c.code === C.sheep || festivalToken(c) || Boolean((c.type ?? 0) & TOKEN);
const levelOne = (c: Card) => c.code === C.sheep || festivalToken(c) || c.level === 1;
const tuner = (c: Card) => Boolean((c.type ?? 0) & TUNER) || c.code === C.ash || c.code === C.ogre || c.code === C.wonder;
const effectMonster = (c: Card) => !token(c) && Boolean((c.type ?? EFFECT) & EFFECT);
const isTrickstar = (c: Card) => trickstars.has(c.code);
const immuneToRemoval = (c: Card, mode: RemovalMode) =>
  face(c) && !disabled(c) && (c.code === C.falcon || c.code === C.beelze && mode === 'destroy');
const attack = (c: Card) => Math.max(0, c.attack ?? printedAttack[c.code] ?? 0);
const originalAttack = (c: Card) => Math.max(0, c.baseAttack ?? printedAttack[c.code] ?? c.attack ?? 0);
const battlePhase = (phase: number) => phase >= 8 && phase <= 128;
const effectIndex = (code: number, description?: number) =>
  description !== undefined && Math.floor(description / 16) === code ? description % 16 : -1;
const keyDeckGain = (effect: PublicEffect) =>
  effect.location === SPELL && (effect.card === C.desires || effect.card === C.terraforming ||
    effect.card === C.stage && effect.effect !== 1) ||
  effect.location === MONSTER && effect.card === C.candina && effect.effect === 0;

type Card = UtilityCard & {
  equippedTo?: PublicTarget;
  description?: number; level?: number; link?: number; linkMarker?: number; baseAttack?: number;
  direct?: boolean; forced?: boolean; tribute?: number; parameter?: number; available?: number;
};
type Address = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card & { sequence: number }; hint?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  mode?: number; target?: number; min?: number; max?: number; count?: number;
  finishable?: boolean; cancelable?: boolean; forced?: boolean;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; counts?: Record<number, number>[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };
const slot = (c: Address) => `${c.controller}:${c.location}:${c.sequence}`;
const sameSlot = (a: Address, b: Address) => slot(a) === slot(b);
const ranked = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);

function bestGroup<T>(items: readonly T[], min: number, max: number, score: (item: T) => number,
  legal: (group: readonly T[]) => boolean): T[] | undefined {
  let best: T[] | undefined;
  let bestScore = -Infinity;
  const walk = (start: number, group: T[], value: number) => {
    if (group.length >= min && value > bestScore && legal(group)) {
      best = group;
      bestScore = value;
    }
    if (group.length >= max) return;
    for (let i = start; i < items.length; i++) walk(i + 1, [...group, items[i]], value + score(items[i]));
  };
  walk(0, [], 0);
  return best;
}

function coordinate(c: Address): [number, number] {
  const sequence = c.sequence ?? 0;
  if (sequence < 5) return c.controller === 0 ? [sequence, 0] : [4 - sequence, 2];
  return [sequence === (c.controller === 0 ? 5 : 6) ? 1 : 3, 1];
}

function pointsTo(a: Card, b: Address): boolean {
  const [ax, ay] = coordinate(a), [bx, by] = coordinate(b);
  const direction = a.controller === 0 ? 1 : -1;
  return arrowOffsets.some(([bit, dx, dy]) => Boolean(((a.linkMarker ?? linkMarkers[a.code] ?? 0) & bit)) &&
    ax + direction * dx === bx && ay + direction * dy === by);
}

function linkWithMarkers(c: Card): Card {
  return { ...c, linkMarker: c.linkMarker ?? linkMarkers[c.code] };
}

const linkRules: Readonly<Record<number, LinkMaterialRule>> = {
  [C.linkuriboh]: { rating: 1, min: 1, eligible: levelOne },
  [C.missus]: { rating: 2, min: 2, eligible: c => c.code === C.sheep || c.attribute === EARTH },
  [C.security]: { rating: 2, min: 2 },
  [C.phoenix]: { rating: 2, min: 2, differentNames: true },
  [C.halq]: { rating: 2, min: 2, group: xs => xs.some(tuner) },
  [C.unicorn]: { rating: 3, min: 2, differentNames: true },
  [C.borreload]: { rating: 4, min: 3, eligible: effectMonster },
  [C.sp]: { rating: 2, min: 2, eligible: effectMonster },
  [C.accesscode]: { rating: 4, min: 2, eligible: effectMonster },
  [C.holly]: { rating: 2, min: 2, eligible: isTrickstar },
  [C.divaridis]: { rating: 2, min: 2, eligible: (c: Card) => isTrickstar(c) && (c.level ?? 0) >= 1 && (c.level ?? 0) <= 3 },
  [C.noble]: { rating: 2, min: 2, eligible: isTrickstar },
  [C.colchica]: { rating: 1, min: 1, eligible: c => isTrickstar(c) && !linkRules[c.code] },
  [C.bloom]: { rating: 1, min: 1, eligible: (c: Card) => isTrickstar(c) && (c.level ?? 0) > 0 && c.level! <= 2 },
  [C.delfiendium]: { rating: 3, min: 2, eligible: isTrickstar },
  [C.crimson]: { rating: 2, min: 2, eligible: isTrickstar },
  [C.blackCatbat]: { rating: 2, min: 2, eligible: isTrickstar },
  [C.bella]: { rating: 4, min: 2, eligible: isTrickstar },
  [C.foxglove]: { rating: 3, min: 2, eligible: c => c.race === 4 || isTrickstar(c) },
};

export class TrickstarPilot {
  private readonly cardPolicy = new CardPolicy();
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly trace: Trace[] = [];
  private readonly confirmed = new PublicConfirmedSelection();
  private readonly chains = new Map<number, PublicEffect>();
  private readonly used = new Set<string>();
  private readonly enemyUsed = new Set<string>();
  private readonly attacks = new Set<string>();
  private readonly eatersUsed = new Set<string>();
  private readonly setTurns = new Map<string, number>();
  private readonly borrowedMonsters = new Map<string, number>();
  private readonly stageTargetsThisTurn = new Set<string>();
  private cursor = 0;
  private hint = 0;
  private hintCard?: number;
  private phase = 0;
  private resolving?: number;
  private active?: Card;
  private pendingSummon?: Card;
  private pendingSpecial = false;
  private recentSummon?: Card;
  private aquaMaterial?: Card;
  private calledTarget?: { code: number; target?: PublicTarget };
  private battle?: { attacker: Address; defender?: Address };
  private damageStep = false;
  private summonTarget?: Card;
  private linkDestination?: PublicTarget;
  private materials: Card[] = [];
  private stageTarget?: { from: Address; to: Address };
  private pendingStageTarget?: Address;
  private opponentAdded = false;
  private addedInChain = false;
  private normalUsed = false;
  private drawLocked = false;
  private ownTax = false;
  private readonly drawTaxes = new Map<number, number>();
  private readonly impermColumns = new Set<number>();
  private readonly recoveryLocks = new Set<number>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly pendingOrigins = new Map<string, number | undefined>();
  private readonly equips = new Map<string, PublicTarget>();
  private spFirst?: Card;
  private diffusionMode?: 2 | 3;
  private directAttackLock = false;
  private enemyTaxDraws = 0;
  private aquaSpent = false;

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(Number.isInteger)))
      throw new Error('Expected main and extra deck arrays of card IDs');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'trickstar', stage: 'development', trace: this.trace };
  }

  private summonTax(sources: readonly (number | undefined)[], normal = false) {
    if (this.drawLocked) return 0;
    const copies = (code: number) => this.drawTaxes.get(code) ?? 0;
    return (normal ? 0 : copies(C.maxx)) +
      (sources.includes(HAND) ? copies(DRAW_HAND_TRAPS.purulia) : 0) +
      (sources.some(loc => loc === DECK || loc === EXTRA) ? copies(DRAW_HAND_TRAPS.fuwalos) : 0) +
      (sources.some(loc => loc === GRAVE || loc === BANISHED) ? copies(DRAW_HAND_TRAPS.nyalus) : 0);
  }

  private observe(messages: readonly Message[], state: State) {
    if (messages.length < this.cursor) throw new Error('Duel message history regressed');
    for (const message of messages.slice(this.cursor)) {
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (bytes[0] !== message.opcode) throw new Error(`Invalid event ${message.opcode} at ${message.index ?? '?'}`);
      const view = new DataView(bytes.buffer);
      const address = (i: number) => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => view.getUint32(1, true) & 0x7fffffff;
      const opponentAddition = () => {
        this.opponentAdded = true;
        this.addedInChain ||= this.resolving !== undefined;
      };
      this.confirmed.observe(message.opcode, bytes);
      switch (message.opcode) {
        case 1:
          throw new Error(`Native RETRY at ${message.index ?? '?'}`);
        case 2:
          if (bytes[1] === 3 && bytes.length >= 7) this.hint = view.getUint32(3, true);
          if (bytes[1] === 10 && bytes.length >= 7) this.hintCard = view.getUint32(3, true);
          if (bytes[1] === 11 && bytes.length === 7 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            if (link?.card === C.imperm && !link.disabled && link.location === SPELL &&
                link.sequence !== undefined && link.sequence < 5 &&
                view.getUint32(3, true) === 1 << (link.sequence + 8))
              this.impermColumns.add(link.owner === 0 ? link.sequence : 4 - link.sequence);
          }
          break;
        case 40:
          this.used.clear();
          this.enemyUsed.clear();
          this.attacks.clear();
          this.eatersUsed.clear();
          this.stageTargetsThisTurn.clear();
          this.directAttackLock = false;
          this.drawTaxes.clear();
          this.impermColumns.clear();
          this.recoveryLocks.clear();
          this.pendingOrigins.clear();
          this.spFirst = undefined;
          this.normalUsed = this.drawLocked = this.ownTax =
            this.opponentAdded = this.addedInChain = false;
          this.enemyTaxDraws = 0;
          this.phase = 0;
          this.damageStep = false;
          this.pendingSummon = undefined;
          this.pendingSpecial = false;
          this.battle = this.stageTarget = this.pendingStageTarget = this.recentSummon = undefined;
          this.aquaMaterial = this.calledTarget = undefined;
          break;
        case 41:
          this.phase = view.getUint16(1, true);
          this.hintCard = undefined;
          this.opponentAdded = false;
          this.recentSummon = undefined;
          this.aquaMaterial = undefined;
          if (!battlePhase(this.phase)) {
            this.battle = undefined;
            this.damageStep = false;
          }
          break;
        case 50: {
          if (bytes.length !== 17) break;
          const from = address(5), to = address(9), reason = view.getUint32(13, true);
          const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
          if (resolving?.owner === 0 && resolving.card === C.fusion && resolving.effect === 1 &&
              from.controller === 0 && from.location === GRAVE && to.location === HAND && to.controller === 0)
            this.recoveryLocks.add(code());
          if (!sameSlot(from, to)) {
            this.summonOrigins.delete(slot(from));
            if (to.controller === 0 && to.location === MONSTER && from.location !== MONSTER)
              this.summonOrigins.set(slot(to), from.location);
            this.equips.delete(slot(from));
            for (const [key, target] of this.equips) if (sameSlot(target, from)) this.equips.delete(key);
          }
          if (this.aquaMaterial && sameSlot(this.aquaMaterial, from)) this.aquaMaterial = undefined;
          if (code() === C.aqua && to.controller === 0 && to.location === GRAVE && (reason & REASON_LINK))
            this.aquaMaterial = { ...to, code: C.aqua };
          if (from.location === DECK && to.controller === 1 && to.location === HAND) opponentAddition();
          if (!sameSlot(from, to)) {
            if (from.location === MONSTER) {
              this.attacks.delete(slot(from));
              this.eatersUsed.delete(slot(from));
              const borrowed = this.borrowedMonsters.get(slot(from));
              this.borrowedMonsters.delete(slot(from));
              if (to.controller === 0 && to.location === MONSTER && (from.controller === 1 || borrowed === code()))
                this.borrowedMonsters.set(slot(to), code());
            }
            if (this.pendingSummon && sameSlot(this.pendingSummon, from)) this.pendingSummon = undefined;
            if (!sameSlot(from, to)) this.pendingOrigins.delete(slot(from));
            this.setTurns.delete(slot(from));
            this.stageTargetsThisTurn.delete(slot(from));
            if (this.stageTarget && [this.stageTarget.from, this.stageTarget.to].some(c => sameSlot(c, from)))
              this.stageTarget = undefined;
          }
          if (to.location === SPELL && (bytes[12] & 10)) this.setTurns.set(slot(to), state.turn);
          if (to.controller === 0 && to.location === MONSTER && (bytes[12] & 10) && (reason & 0x1000000))
            this.normalUsed = true;
          break;
        }
        case 53:
          if (bytes.length === 10 && bytes[6] === SPELL && (bytes[9] & 5)) this.setTurns.delete(slot(address(5)));
          break;
        case 54:
          if (bytes.length === 9 && bytes[6] === SPELL) this.setTurns.set(slot(address(5)), state.turn);
          break;
        case 60:
        case 62:
        case 64:
          if (bytes.length < 9) break;
          this.pendingSummon = { ...address(5), code: code(), position: bytes[8] };
          this.pendingSpecial = message.opcode === 62;
          if (bytes[5] === 0 && message.opcode === 60) this.normalUsed = true;
          if (this.pendingSpecial && this.pendingSummon.controller === 0)
            this.pendingOrigins.set(slot(this.pendingSummon), this.summonOrigins.get(slot(this.pendingSummon)) ??
              (linkRules[code()] || [C.wonder, C.abyss, C.beelze, C.drumatis, C.sweetGuitar].includes(code() as never) ? EXTRA : undefined));
          break;
        case 61:
        case 63:
        case 65:
          this.recentSummon = this.pendingSummon;
          if (message.opcode === 61 && this.pendingSummon?.controller === 0)
            this.enemyTaxDraws += this.summonTax([HAND], true);
          if (message.opcode === 63 && this.pendingOrigins.size) {
            this.enemyTaxDraws += this.summonTax([...this.pendingOrigins.values()]);
            this.pendingOrigins.clear();
          }
          this.pendingSummon = undefined;
          this.pendingSpecial = false;
          this.summonTarget = undefined;
          this.linkDestination = undefined;
          this.materials = [];
          break;
        case 70: {
          const card = code(), description = view.getUint32(12, true);
          const owner = bytes[9], location = bytes[6], sequence = bytes[7], index = effectIndex(card, description);
          if (bytes[16] === 1) this.addedInChain = false;
          this.chains.set(bytes[16], { key: String(bytes[16]), card, description, owner, location, sequence, effect: Math.max(0, index) });
          (owner === 0 ? this.used : this.enemyUsed).add(`${card}:${Math.max(0, index)}:${location}`);
          if (card === C.eater && location === MONSTER)
            this.eatersUsed.add(slot({ controller: owner, location, sequence }));
          if (owner === 0 && card === C.aqua && [HAND, GRAVE].includes(location) && index === 0) this.aquaSpent = true;
          if (owner === 0 && card === C.aqua && location === GRAVE && index === 1) this.aquaMaterial = undefined;
          break;
        }
        case 72:
          this.resolving = bytes[1];
          break;
        case 75:
        case 76: {
          const e = this.chains.get(bytes[1]);
          if (e) e.disabled = true;
          break;
        }
        case 73: {
          const e = this.chains.get(bytes[1]);
          this.resolving = undefined;
          if (!e) break;
          e.resolved = true;
          if (e.disabled) break;
          if (e.card === C.droll) this.drawLocked = true;
          if (e.owner === 0 && e.card === C.sp && e.effect === 0) this.directAttackLock = true;
          if (isDrawTax(e.card)) {
            if (e.owner === 0) this.ownTax = true;
            else this.drawTaxes.set(e.card, (this.drawTaxes.get(e.card) ?? 0) + 1);
          }
          if (e.owner === 0 && e.card === C.stage && e.effect === 1) {
            const to = e.targets?.[0] ?? this.pendingStageTarget;
            if (to) {
              this.stageTarget = { from: { controller: 0, location: SPELL, sequence: e.sequence }, to };
              this.stageTargetsThisTurn.add(slot(to));
            }
          }
          break;
        }
        case 74:
          this.opponentAdded = this.addedInChain;
          this.addedInChain = false;
          this.chains.clear();
          this.resolving = undefined;
          this.active = this.pendingStageTarget = undefined;
          this.calledTarget = this.spFirst = this.diffusionMode = undefined;
          this.hintCard = undefined;
          break;
        case 83: {
          if (bytes.length < 2 || bytes.length !== 2 + 4 * bytes[1]) throw new Error('Malformed native target group');
          const e = this.resolving === undefined ? [...this.chains.values()].at(-1) : this.chains.get(this.resolving);
          if (e) {
            const targets = [...(e.targets ?? [])];
            for (let i = 2; i < bytes.length; i += 4) {
              const target = address(i);
              if (!targets.some(t => sameSlot(t, target))) targets.push(target);
            }
            e.targets = targets;
          }
          break;
        }
        case 90:
          if (bytes[1] === 1 && bytes[2]) opponentAddition();
          break;
        case 93:
          if (bytes.length === 9) this.equips.set(slot(address(1)), address(5));
          break;
        case 95:
          if (bytes.length === 5) this.equips.delete(slot(address(1)));
          break;
        case 110:
          if (bytes.length === 9) {
            this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
            this.attacks.add(slot(this.battle.attacker));
          }
          break;
        case 113:
          this.damageStep = true;
          break;
        case 112:
        case 114:
          this.battle = undefined;
          this.damageStep = false;
          break;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: readonly Message[]): Decision {
    state = artworkView(state);
    this.observe(artworkMessages(messages), state);
    const p = state.prompt;
    if (!p || p.retry || (p.player !== undefined && p.player !== 0))
      throw new Error('Expected a current, non-retry prompt for the pilot');
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;

    const own = state.cards.filter(c => c.controller === 0);
    const enemy = state.cards.filter(c => c.controller === 1);
    const hand = own.filter(c => c.location === HAND);
    const deck = own.filter(c => c.location === DECK);
    const grave = own.filter(c => c.location === GRAVE);
    const extra = own.filter(c => c.location === EXTRA);
    const spells = own.filter(c => c.location === SPELL);
    const monsters = own.filter(c => c.location === MONSTER);
    const field = monsters.filter(face);
    const enemies = enemy.filter(c => c.location === MONSTER);
    const backrow = enemy.filter(c => c.location === SPELL);
    const enemyField = [...enemies, ...backrow];
    const board = [...monsters, ...enemies].map(linkWithMarkers);
    const ours = state.turnPlayer === 0;
    const firstTurn = ours && state.turn === 1;
    const firstOpponentTurn = !ours && state.turn === 2;
    const inBattle = battlePhase(state.phase);
    const inDamageStep = this.damageStep || state.phase === DAMAGE || state.phase === 64;
    const canBattle = ours && state.turn > 1 && (state.phase === MAIN1 || inBattle);
    const endPhase = state.phase === END;
    const [lp, enemyLp] = state.lp;
    const chains = [...this.chains.values()];
    const liveChains = chains.filter(e => !e.disabled && !e.resolved);
    const top = liveChains.at(-1);
    const opposing = top?.owner === 1 ? top : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const active = resolving?.owner === 0 ? resolving : undefined;
    const whiteZoa = resolving?.owner === 1 && resolving.card === WHITE_ZOA;
    const hint = typeof p.hint === 'number' ? p.hint : this.hint;
    const wonderTarget = p.opcode === 15 && hint === HINT.destroy && top?.owner === 0 && top.card === C.wonder;
    const returningFromSp = p.opcode === 15 && hint === HINT.toField && this.hintCard === C.sp;
    const promptCode = p.opcode === 12 ? resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card }) : undefined;
    const source = promptCode ?? (whiteZoa ? resolving.card : active?.card) ?? (wonderTarget ? C.wonder : returningFromSp ? C.sp : this.active?.code);
    const sourceEffect = active?.effect ?? effectIndex(source ?? 0, this.active?.description);
    const tax = (loc: number) => this.summonTax([loc]);
    const canSummonFrom = (loc: number, budget = 1) => !tax(loc) || this.enemyTaxDraws + tax(loc) <= budget;
    const maxxActive = this.drawTaxes.has(C.maxx) && !this.drawLocked;
    const frame: UtilityFrame = {
      ...state, cards: state.cards.map(c => ({ ...c, equippedTo: this.equips.get(slot(c)) ?? c.equippedTo })),
      chains: liveChains, used: this.used, enemyUsed: this.enemyUsed, plannedSpecialSummons: canSummonFrom(EXTRA) && !maxxActive,
    };
    const calledTarget = (c: UtilityCard, current: UtilityFrame) => {
      const code = namedStarterProtection(c, current, protectedEffects) ?? calledEffectTarget(c, current);
      if (code !== undefined) return { code };
      const target = calledRevivalTargetInstance(c, current);
      return target && { code: target.code, target };
    };
    const has = (id: number, ...zones: number[]) => own.some(c => c.code === id && zones.includes(c.location));
    const used = (id: number, zone: number, index = 0) => this.used.has(`${id}:${index}:${zone}`);
    const detail = (c: Card): Card => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const find = (addr?: Address) => addr && state.cards.find(c => sameSlot(c, addr));
    const chainTargets = (c: Card) => liveChains.some(e => e.owner === 1 && e.targets?.some(t => sameSlot(c, t)));
    const stageLocked = (c: Card) => Boolean(this.stageTarget && sameSlot(c, this.stageTarget.to));
    const losingBoard = Boolean(opposing && publicEffectClearsBoard(opposing));
    const losingBackrow = Boolean(opposing && publicEffectClearsBackrow(opposing));
    const liveEaterEffect = (c: Card) => c.location === MONSTER && c.code === C.eater && face(c) &&
      !disabled(c) && !this.eatersUsed.has(slot(c));
    const liveEnemyEater = (c: Card) => c.controller === 1 && liveEaterEffect(c);
    const removal = (c: Card, mode: RemovalMode = 'destroy', targeted = true) => {
      if (immuneToRemoval(c, mode)) return -1;
      const value = publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode, targeted });
      return value > 0 && liveEnemyEater(c) ? Math.max(value, 95) : value;
    };
    const removable = (c: Card, mode: RemovalMode = 'destroy', targeted = true) =>
      removal(c, mode, targeted) > 0;
    const faceStage = spells.some(c => c.code === C.stage && face(c) && !disabled(c));
    const stageBurn = (c: Card) => Number(faceStage && isTrickstar(c)) * 200;
    const availableZones = 5 - monsters.filter(c => (c.sequence ?? 0) < 5).length;
    const ownHand = state.counts?.[0]?.[HAND] ?? hand.length;
    const enemyHand = state.counts?.[1]?.[HAND] ?? enemy.filter(c => c.location === HAND).length;
    const freshAddition = state.phase !== DRAW && this.opponentAdded;
    const attackReady = (c: Card) => attackPosition(c) && (attack(c) > 0 || c.code === C.eater) && !this.attacks.has(slot(c));
    const directDamage = (c: Card) => !this.directAttackLock && attack(c) > 0 ? attack(c) + stageBurn(c) : 0;
    const attackingCard = find(this.battle?.attacker);
    const defendingCard = find(this.battle?.defender);
    const fighter = attackingCard?.controller === 0 ? attackingCard : defendingCard?.controller === 0 ? defendingCard : undefined;
    const rival = attackingCard?.controller === 1 ? attackingCard : defendingCard?.controller === 1 ? defendingCard : undefined;
    const defendingDirect = !ours && inBattle && !inDamageStep && attackingCard?.controller === 1 &&
      !defendingCard && attack(attackingCard) > 0;
    const enemyAttackers = enemies.filter(c => face(c) && attackPosition(c) && (!this.attacks.has(slot(c)) ||
      attackingCard?.controller === 1 && sameSlot(c, attackingCard)));
    const enemyPressure = enemyAttackers.reduce((sum, c) => sum + attack(c), 0);
    const liveReincarnation = (c: Card) => c.code === C.reincarnation && c.location === SPELL && !face(c) &&
      this.setTurns.get(slot(c)) !== state.turn && !disabled(c) && !this.impermColumns.has(c.sequence ?? -1);
    const liveHandRip = liveChains.some(e => e.owner === 0 && e.card === C.reincarnation && e.location === SPELL);
    const remaining = (id: number) => deck.some(c => c.code === id);
    const lilyOpensNoble = firstTurn && !this.recoveryLocks.has(C.lilybell) && !used(C.lilybell, HAND) &&
      canSummonFrom(HAND, 0) && canSummonFrom(EXTRA, 0) && availableZones > 0 &&
      has(C.noble, EXTRA) && (remaining(C.blueMaiden) || has(C.blueMaiden, HAND, SPELL)) &&
      (this.aquaSpent || !has(C.aqua, HAND, GRAVE)) &&
      (field.some(isTrickstar) || !this.normalUsed && has(C.candina, HAND) && availableZones >= 2);
    const stageCanSearch = !this.drawLocked && deck.some(c => isTrickstar(c) &&
      (!firstTurn || c.code !== C.lilybell || lilyOpensNoble));
    const canTerraform = !this.drawLocked && remaining(C.stage) && !has(C.stage, HAND) && (!faceStage || stageCanSearch);
    const stageCanReplace = stageCanSearch &&
      (has(C.stage, HAND) || spells.some(c => c.code === C.stage && !face(c)) || canTerraform && has(C.terraforming, HAND));
    const directLethal = (c: Card) => canBattle && directDamage(c) >= enemyLp;
    const lilyAttack = (id: number) => (printedAttack[id] ?? 0) + (faceStage ? 200 : 0);

    const fieldValue = (c: Card) => {
      if (bosses.has(c.code)) return 250;
      if (c.code === C.sheep || festivalToken(c)) return 4;
      if (c.code === C.lycoris) return faceStage ? 125 : 95;
      if (c.code === C.lilybell) return canBattle ? 120 : 45;
      if (c.code === C.candina) return 75;
      if (c.code === C.eater) return 105;
      if (c.code === C.halq || c.code === C.noble) return 110;
      return 25 + attack(c) / 36;
    };
    const revive = (c: Card) => {
      if (defendingDirect) {
        const strength = Math.max(attack(c), c.defense ?? 0);
        return 100 + strength / 5 + (strength > attack(attackingCard) ? 500 : 0);
      }
      if (c.code === C.lilybell) return canBattle && lilyAttack(C.lilybell) >= enemyLp ? 1500 : canBattle ? 450 : 170;
      if (c.code === C.lycoris) return faceStage || has(C.reincarnation, SPELL) ? 430 : 380;
      if (c.code === C.candina) return 315 + (has(C.lycoris, HAND) ? 65 : 0);
      if (c.code === C.corobane) return 370;
      return (bosses.has(c.code) ? 450 : 250) + attack(c) / 20;
    };
    const search = (c: Card): number => {
      const id = c.code;
      if (source === C.candina) {
        if (id === C.festival && festivalOpensNoble()) return 1810;
        if (id === C.stage && !has(id, HAND, SPELL)) return 1800;
        const newReincarnation = id === C.reincarnation && !has(id, HAND, SPELL);
        if (newReincarnation && has(C.droll, HAND)) return 1750;
        if (id === C.lycoris && !has(id, HAND)) return 1700;
        if (firstTurn && newReincarnation) return 1650;
        if (canBattle && has(C.stage, HAND, SPELL) && has(C.lycoris, HAND)) {
          if (id === C.lilybell && !has(id, HAND, MONSTER) && !used(id, HAND) && availableZones > 0)
            return lilyAttack(id) >= enemyLp ? 1400 : 810;
          if (id === C.corobane && !has(id, HAND)) return 820;
        }
      }
      if (firstTurn) {
        if (id === C.lilybell) return lilyOpensNoble ? 1040 : -100;
        if (id === C.lycoris && !has(id, HAND, MONSTER) &&
            (field.some(isTrickstar) || has(C.candina, HAND))) return 980;
      }
      if (id === C.lilybell && canBattle && availableZones > 0 && !used(id, HAND) &&
          lilyAttack(id) >= enemyLp) return 1400;
      if (id === C.candina && !this.normalUsed && !has(id, HAND)) return 950;
      if (id === C.reincarnation && !has(id, HAND, SPELL) && has(C.droll, HAND)) return 925;
      if (id === C.stage && !has(id, HAND, SPELL)) return 800;
      if (id === C.lycoris && !has(id, HAND) && (field.some(isTrickstar) || has(C.candina, HAND)))
        return 780 + (faceStage || has(C.stage, HAND) ? 70 : 0);
      if (id === C.reincarnation && !has(id, HAND, SPELL)) return field.some(c => c.code === C.lycoris) ? 790 : 710;
      if (id === C.corobane && !has(id, HAND) && (enemies.some(c => attack(c) > 1600) || canBattle)) return 760;
      if (id === C.lilybell && !has(id, HAND, MONSTER) && !used(id, HAND) && availableZones > 0) return 735;
      if (id === C.lycoris && !has(id, HAND)) return 715;
      if (id === C.corobane && !has(id, HAND)) return 695;
      if (id === C.laurel && !has(id, HAND, SPELL) && grave.some(isTrickstar)) return 675;
      if (id === C.aqua && !this.aquaSpent && !has(id, HAND, GRAVE, MONSTER) && field.some(isTrickstar))
        return has(C.noble, EXTRA) ? 900 : 720;
      if (id === C.hoody && !has(id, HAND) && field.some(c => isTrickstar(c) && linkRules[c.code])) return 730;
      if (id === C.diffusion) return has(id, HAND, SPELL) ? 120 : 610;
      return has(id, HAND) ? 100 : 280 + attack(c) / 20;
    };
    const discard = (c: Card, copies = hand.filter(x => x.code === c.code).length) => {
      if (c.code === C.aqua && !this.aquaSpent) return 650;
      if (copies > 1) return 490 + copies;
      if (c.code === C.terraforming) return 0;
      if (c.code === C.reincarnation) return has(C.droll, HAND) || !has(C.reincarnation, SPELL) ? -180 : 360;
      if (c.code === C.lilybell || c.code === C.candina && !this.normalUsed) return -200;
      if (isTrickstar(c) && has(C.laurel, HAND, SPELL, GRAVE)) return 290;
      return setTraps.has(c.code) || isDrawTax(c.code) || c.code === C.droll ? -80 : 140;
    };
    const handDiscard = (c: Card, copies: number) => {
      if (copies > 1) return discard(c, copies);
      if (c.code === C.terraforming && !remaining(C.stage) || c.code === C.desires && deck.length < 12) return 600;
      if ([C.candina, C.lycoris, C.stage, C.terraforming].some(id => id === c.code)) return -220;
      if (Object.values(HAND_TRAPS).some(id => id === c.code) || c.code === C.veiler) return -180;
      return discard(c, copies);
    };

    const fail = (why: string): never => {
      throw new Error(`Trickstar turn ${state.turn} phase ${state.phase} opcode ${p.opcode} hint ${hint} source ${source ?? '-'}: ${why}`);
    };
    const emit = (answer: Answer, reason: string, card?: number): Decision => {
      this.trace.push({ turn: state.turn, phase: state.phase, opcode: p.opcode, hint, source, card, answer, reason });
      return { answer, reason };
    };

    const lycorisTarget = (c: Card) => {
      if (!isTrickstar(c) || c.code === C.lycoris || c.controller !== 0 || c.location !== MONSTER || !face(c))
        return -Infinity;
      const escape = chainTargets(c) || losingBoard;
      if (escape) return 1800 + Number(c.code === C.candina || c.code === C.lilybell) * 100 + fieldValue(c);
      if (canBattle && c.code === C.lilybell && this.attacks.has(slot(c)) && !used(C.lilybell, HAND))
        return 1600 + (lilyAttack(C.lilybell) >= enemyLp ? 400 : 0);
      if (c.code === C.candina) return disabled(c) || this.normalUsed || !ours ? 875 : 725;
      if (c.code === C.aqua) return 620;
      if (c.code === C.lilybell) return canBattle && attackReady(c) ? 50 : 565;
      if (c.code === C.hoody) return 450;
      if (c.code === C.corobane) return canBattle && attackReady(c) ? 35 : 430;
      return bosses.has(c.code) ? 0 : 160;
    };

    const power = (c: Card) => (c.position ?? 1) & 12 ? c.defense ?? 0 : attack(c);
    const enemyPower = (c: Card) => face(c) ? power(c) : 1850;
    const openDamageAfter = (removed?: Card) => !ours && state.phase < MAIN2 && !monsters.length ?
      enemyAttackers.filter(c => !removed || !sameSlot(c, removed)).reduce((sum, c) => sum + attack(c), 0) : 0;
    const enemyBurnDeck = enemy.some(c => c.code === C.stage || c.code === C.candina || c.code === C.lycoris);
    const enemyStage = backrow.some(c => c.code === C.stage && face(c) && !disabled(c));
    const burnPressureAfter = (removed?: Card) => enemies.filter(c => (!removed || !sameSlot(c, removed)) &&
      face(c) && !disabled(c) && [C.candina, C.lycoris].some(id => id === c.code)).length * (enemyStage ? 400 : 200);
    const canSpendLp = (cost: number, removed?: Card, urgent = false) => {
      const remaining = lp - cost;
      if (remaining <= openDamageAfter(removed) + burnPressureAfter(removed)) return false;
      return !enemyBurnDeck || remaining > 1600 || urgent || openDamageAfter() >= lp;
    };
    const decisiveSummon = (c: Card) => keySummons.has(c.code) || attack(c) >= 1800 ||
      Boolean((c.type ?? 0) & EXTRA_MONSTER) || (c.link ?? 0) >= 2 || removal(c, 'send', false) >= 80;
    const lowThreatLinkOne = (c: Card) => c.code === C.linkuriboh || (c.link === 1 || c.code === C.bloom || c.code === C.colchica) &&
      attack(c) <= 1000 && !keySummons.has(c.code) &&
      assessPublicEffect({ card: c.code, owner: 1, location: MONSTER, sequence: c.sequence, key: 'summon', effect: 0 }, frame).priority < 80;
    const openingSearchMonster = (code: number, effect?: number) => code === C.candina && (effect === undefined || effect === 0) ||
      sharedCounterRegistry.effects.some(e => e.card === code && (effect === undefined || e.effect === effect) &&
        e.locations?.includes(MONSTER) && e.priority >= 85 && e.tags.includes('deck_to_hand'));
    const solemnScore = (c: Card) => {
      const warning = c.code === C.warning;
      const cost = warning ? 2000 : 1500;
      if (lp <= cost) return -1;
      if (!top) {
        const incoming = this.pendingSummon;
        if (incoming?.controller !== 1 || !warning && !this.pendingSpecial) return -1;
        const monster = detail(incoming);
        if (this.pendingSpecial && lowThreatLinkOne(monster)) return -1;
        if (!warning && (monster.code === C.eater || (monster.link ?? 0) >= 2))
          return lp - cost > openDamageAfter(monster) ? 890 : -1;
        if (firstOpponentTurn && warning && !this.pendingSpecial && openingSearchMonster(monster.code) &&
            lp - cost > openDamageAfter(monster)) return 1320;
        const pureLinkTwo = monster.code === C.missus || monster.link === 2 && !keySummons.has(monster.code);
        const stillExtending = enemyHand > 0 || enemies.some(x => !sameSlot(x, monster) && token(x));
        if (warning && pureLinkTwo && (stillExtending || lp - cost <= 3000)) return -1;
        return decisiveSummon(monster) && canSpendLp(cost, monster) ? warning ? 820 : 800 : -1;
      }
      if (!opposing || publicActivationNegationProtected(opposing, frame) || publicProtocolProtection(opposing, frame)) return -1;
      const sourceOnField = enemies.find(x => x.code === opposing.card && x.location === opposing.location &&
        x.sequence === opposing.sequence);
      const id = opposing.card;
      if (firstOpponentTurn && !warning && opposing.location === MONSTER && openingSearchMonster(id, opposing.effect) &&
          lp - cost > openDamageAfter(sourceOnField)) return 1320;
      const special = publicEffectSpecialSummons(opposing) ||
        id === C.scapegoat || id === C.reincarnation && opposing.location === GRAVE ||
        trickstarExtenders.has(id) && (id !== C.corobane || !inDamageStep);
      const threat = assessPublicEffect(opposing, frame).priority;
      const keyEffect = id === C.candina || id === C.eater || id === C.corobane ||
        trickstarExtenders.has(id) && special || id === C.borreload && opposing.effect === 1;
      const liveExtraEffect = sourceOnField && ((sourceOnField.link ?? 0) >= 2 ||
        Boolean((sourceOnField.type ?? 0) & EXTRA_MONSTER) && !lowThreatLinkOne(sourceOnField));
      if (!warning && (keyEffect || opposing.location !== SPELL && (special || threat >= 70 || liveExtraEffect)))
        return lp - cost > openDamageAfter(sourceOnField) ? 885 : -1;
      if (!canSpendLp(cost, sourceOnField)) return -1;
      const shared = controlTrapScore(c, frame, bosses, protectedEffects, enemyPressure, undefined, this.recentSummon) ?? -1;
      if (warning) return special && (threat >= 70 || keyEffect || id === C.scapegoat || id === C.reincarnation)
        ? 805 : shared;
      return shared > 0 ? 810 : -1;
    };
    const liveCorobane = has(C.corobane, HAND) && !used(C.corobane, HAND);
    const corobaneBoost = (c: Card) => liveCorobane && isTrickstar(c) && attackPosition(c) ? originalAttack(c) : 0;
    const corobaneTurnsBattle = (a: Card, b: Card) => face(b) && !liveEnemyEater(b) &&
      attack(a) <= enemyPower(b) && attack(a) + corobaneBoost(a) > enemyPower(b);
    const attackDamage = (a: Card, b: Card, modifier = 0) => {
      if (!attackPosition(b) || !face(b) || publicBattleAttackValue(
        { ...a, attack: attack(a) + modifier }, { ...b, attack: attack(b) }, frame) <= 0) return 0;
      const damage = attack(a) + modifier - enemyPower(b);
      return damage > 0 ? damage + stageBurn(a) : 0;
    };
    const worthStealing = (b: Card) => !immuneToRemoval(b, 'banish') && (!token(b) || attack(b) >= 1000 || inBattle);
    const keyAttacker = (c: Card) => bosses.has(c.code) || isTrickstar(c) && attack(c) >= 1600 || attack(c) >= 2300;
    const borrelCanSteal = (a: Card, b: Card) =>
      a.code === C.borreload && a.controller === 0 && !disabled(a) && worthStealing(b) &&
      [0, 1, 2, 3, 4].some(sequence => {
        const zone = { controller: 0, location: MONSTER, sequence };
        return !monsters.some(m => sameSlot(m, zone)) && pointsTo(a, zone);
      });
    const eaterBattleValue = (a: Card, b: Card) => {
      if (!liveEaterEffect(a)) return -1;
      const value = removal(b, 'banish', false);
      if (value <= 0) return -1;
      // Both copies can resolve in the mirror. Prefer clearing a monster without trading away ours.
      return 16000 + value * 10 + enemyPower(b) / 100 - (liveEnemyEater(b) ? 1000 : 0);
    };
    const battleValue = (a: Card, b: Card) => {
      const banish = eaterBattleValue(a, b);
      if (liveEnemyEater(b)) {
        if (banish > 0) return banish;
        if (keyAttacker(a)) return -20000;
        const bait = a.code === C.linkuriboh || token(a) || a.code !== C.eater && !isTrickstar(a) && attack(a) <= 1000;
        return bait && field.some(other => !sameSlot(a, other) && keyAttacker(other) && attackReady(other)) ? 270 : -8000;
      }
      const visible = face(b);
      const steal = borrelCanSteal(a, b);
      const gain = visible ? corobaneBoost(a) : 0;
      const boosted = corobaneTurnsBattle(a, b) || attackDamage(a, b, gain) >= enemyLp ? gain : 0;
      const weaken = a.code === C.borreload && visible && !used(C.borreload, MONSTER) ? 500 : 0;
      const modifier = attack(a) > enemyPower(b) && attackDamage(a, b) >= enemyLp ? 0 : Math.max(boosted, weaken);
      const printed = { ...a, attack: attack(a) + modifier };
      const shared = publicBattleAttackValue(printed, { ...b, attack: attack(b) }, frame);
      const hit = shared > 0 ? attackDamage(a, b, modifier) : 0;
      if (hit >= enemyLp) return 20000 + hit;
      const opensDirect = enemies.length === 1 && field.some(x => !sameSlot(a, x) && attackReady(x) && x.code !== C.lilybell);
      if (banish > 0) return banish;
      if (steal) return 455 + Math.max(0, removal(b, 'banish', false));
      if (shared <= 0 || attack(printed) <= enemyPower(b)) return -1;
      return Math.max(1, shared + hit / 10 + (opensDirect ? 175 : 0) - Number(modifier > 0) * 28);
    };

    const projectedBattleDamage = (defenders: readonly Card[], directAllowed: boolean) => {
      const attackers = field.filter(attackReady);
      let assignments = new Map<number, number>([[0, 0]]);
      for (const defender of defenders) {
        const next = new Map(assignments);
        for (const [mask, damage] of assignments) {
          for (const [i, attacker] of attackers.entries()) {
            const bit = 1 << i;
            if (mask & bit || liveEnemyEater(defender) || battleValue(attacker, defender) <= 0) continue;
            const boost = corobaneTurnsBattle(attacker, defender) ? corobaneBoost(attacker) : 0;
            // A single Corobane in hand can be spent only once. Project
            // ordinary attacks here and leave individual boosts to the battle scorer.
            if (boost || attack(attacker) <= enemyPower(defender)) continue;
            const dealt = damage + attackDamage(attacker, defender);
            next.set(mask | bit, Math.max(dealt, next.get(mask | bit) ?? 0));
          }
        }
        assignments = next;
      }
      return Math.max(...[...assignments].map(([mask, damage]) => {
        if (!directAllowed) return damage;
        const cleared = attackers.filter((_, i) => mask & 1 << i).length === defenders.length;
        return damage + attackers.reduce((sum, c, i) =>
          sum + (!(mask & 1 << i) && (cleared || c.code === C.lilybell && !disabled(c)) ? directDamage(c) : 0), 0);
      }));
    };
    const currentBattleLethal = canBattle && projectedBattleDamage(enemies, !this.directAttackLock) >= enemyLp;
    const spBanishKeepsLethal = (c: Card) => !currentBattleLethal ||
      projectedBattleDamage(enemies.filter(x => !sameSlot(x, c)), false) >= enemyLp;
    const drumatisTarget = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c) || immuneToRemoval(c, 'banish')) return -Infinity;
      const gain = canBattle && attackPosition(c) && publicMonsterTargetable(c, frame)
        ? projectedBattleDamage(enemies.map(x => sameSlot(c, x) ? { ...x, attack: 0 } : x), !this.directAttackLock) -
          projectedBattleDamage(enemies, !this.directAttackLock)
        : 0;
      return removal(c) + attack(c) / 30 + Math.max(0, gain) / 10;
    };
    const ringValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c) ||
          attack(c) > enemyLp || originalAttack(c) >= lp || !removable(c)) return -Infinity;
      const burn = originalAttack(c);
      if (burn >= enemyLp) return 20000 + burn;
      const attacking = attackingCard?.controller === 1 && sameSlot(c, attackingCard);
      const damagePrevented = attacking ? Math.max(0, attack(c) - (fighter ? power(fighter) : 0)) : 0;
      const lethalAttack = inBattle && damagePrevented >= lp;
      const liveEater = liveEnemyEater(c) &&
        (attacking && fighter !== undefined || state.phase < MAIN2 && field.some(keyAttacker));
      if (attack(c) <= 1000 && !lethalAttack && !liveEater) return -Infinity;
      if (!canSpendLp(burn, c, lethalAttack) || lp - burn <= 500 && damagePrevented <= burn) return -Infinity;
      if (lethalAttack || liveEater && fighter && bosses.has(fighter.code)) return 10000 + burn;
      return removal(c) + burn / 60 + (attacking ? 75 : 0) +
        Number(decisiveSummon(c) && !disabled(c)) * 30 +
        Number(this.recentSummon !== undefined && sameSlot(c, this.recentSummon) && decisiveSummon(c)) * 35;
    };
    const shrinkValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c) ||
          immuneToRemoval(c, 'banish') || !publicMonsterTargetable(c, frame)) return -Infinity;
      const weaker = Math.max(0, power(c) - 500);
      if (rival && sameSlot(rival, c) && fighter) {
        if (attackingCard === fighter && attackDamage(fighter, c) < enemyLp &&
            attackDamage(fighter, c, Math.min(500, attack(c))) >= enemyLp) return 1500;
        if (power(fighter) <= power(c) && (power(fighter) > weaker || !ours &&
            !attackPosition(fighter) && power(fighter) >= weaker)) return 1250;
        if (attackingCard && sameSlot(attackingCard, c) && attackPosition(c) && power(c) > power(fighter)) return 910;
      }
      if (attackingCard?.controller === 1 && !fighter && sameSlot(attackingCard, c) && attack(c) > 0) return 950;
      if (canBattle && field.some(a => attackReady(a) && attack(a) <= power(c) && attack(a) > weaker)) return 760;
      if (attack(c) >= 1000 || power(c) >= 1500) return 385 + attack(c) / 80;
      return -1;
    };
    const blueNegationValue = (c: Card, handAfterActivation = ownHand) => {
      if (c.location !== MONSTER || !face(c) || immuneToRemoval(c, 'banish') ||
          !publicMonsterTargetable(c, frame)) return -Infinity;
      // The target controller's opponent both supplies the hand count and takes the damage.
      const damagesUs = c.controller === 1;
      const burn = 200 * Math.max(0, damagesUs ? handAfterActivation : enemyHand);
      if (!burn || damagesUs && burn >= lp) return -Infinity;
      if (!damagesUs) return burn >= enemyLp ? 5000 + burn : burn / 20 - fieldValue(c);
      const nobleCanTrigger = field.some(x => x.code === C.noble && !disabled(x) && !used(C.noble, MONSTER, 2));
      return publicNegationTargetValue(c, frame) - burn / 55 + (nobleCanTrigger ? 42 : 0);
    };
    const maidenValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !removable(c)) return -Infinity;
      const burn = Math.floor(originalAttack(c) / 2);
      return burn >= enemyLp ? 5000 + burn : removal(c) + burn / 25 + (c.code === C.eater ? 70 : 0);
    };
    const normalTrapValue = (c: Card) => {
      if (c.code === C.reincarnation) return has(C.droll, HAND) ? 1050 : 850;
      if (c.code === C.imperm || c.code === C.blueMaiden && field.some(x => linkRules[x.code])) return 950;
      if (c.code === C.diffusion && grave.filter(isTrickstar).length >= 2) return 900;
      return c.code === C.evenly ? 730 : 500;
    };
    const recoverSpellValue = (c: Card) => {
      if (c.code === C.feather && backrow.some(x => removable(x) && !stageLocked(x))) return 950;
      if (c.code === C.blueAngel) return has(C.blueAngel, HAND, SPELL) ? 320 : 840;
      if (c.code === C.fusion && extra.some(x => x.code === C.drumatis)) return 845;
      if (c.code === C.festival && !has(C.festival, HAND, SPELL)) return 790;
      return c.code === C.darkHole ? 620 : 420;
    };
    const spRemoval = (c: Card) => c.controller === 1 ?
      c.location === GRAVE ? publicGraveRemovalValue(c, frame) : removal(c, 'banish') : -100;
    const spTemporary = (c: Card) => {
      if (c.location !== MONSTER || !face(c) || immuneToRemoval(c, 'banish')) return -Infinity;
      if (c.controller === 0) return (chainTargets(c) || losingBoard ? 800 : 0) - fieldValue(c);
      return spRemoval(c) + (chainTargets(c) ? -60 : 0);
    };
    const spPair = (source: Card) => {
      if (!opposing) return;
      const eligible = [...field, ...enemies].filter(x => spTemporary(x) > -Infinity);
      return bestGroup(eligible, 2, 2, x => spTemporary(x) - Number(x.controller === 0 && !sameSlot(x, source) &&
        !chainTargets(x) && !losingBoard) * 100, xs => {
        const allies = xs.filter(x => x.controller === 0);
        return allies.length > 0 && (allies.some(x => chainTargets(x) || losingBoard) ||
          allies.length === 1 && !ours && enemies.filter(x => face(x)).length >= 2) &&
          (allies.length === 1 || allies.every(x => chainTargets(x) || losingBoard || fieldValue(x) <= 75));
      });
    };
    const stageValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== SPELL || face(c) || (c.sequence ?? 5) >= 5) return -Infinity;
      return 250 + Math.max(0, removal(c)) - Number(this.stageTargetsThisTurn.has(slot(c))) * 100 +
        Number(this.setTurns.get(slot(c)) === state.turn) * 10 +
        Number(monsters.some(m => m.sequence === 4 - (c.sequence ?? 0))) * 8;
    };
    const halqTuner = (c: Card) => tuner(c) && (c.level ?? 3) <= 3;
    const tunerInDeck = deck.some(halqTuner);
    const tunerToFetch = tunerInDeck || hand.some(halqTuner);
    const backrowToClear = backrow.some(c => removable(c) && !stageLocked(c));
    const recoverFusionValue = (c: Card) => {
      if (!isTrickstar(c)) return -Infinity;
      if (c.code === C.candina && !this.normalUsed && has(c.code, HAND)) return -Infinity;
      if (trickstarExtenders.has(c.code) && !used(c.code, HAND) &&
          (has(c.code, HAND) && (field.some(isTrickstar) || canBattle) ||
            c.code === C.aqua && !this.aquaSpent && field.some(isTrickstar))) return -Infinity;
      return c.code === C.candina ? 520 : search(c);
    };
    const ownBackrowValue = (c: Card) => {
      if (c.code === C.stage) return 400;
      if (c.code === C.reincarnation) return has(C.droll, HAND) ? 380 : 265;
      if (c.code === C.laurel && face(c)) return 320;
      if (c.code === C.scapegoat) return 225;
      if (setTraps.has(c.code)) return [C.strike, C.warning, C.ring].some(id => id === c.code) && lp <= 1800 ? 30 : 180;
      return face(c) ? 120 : 70;
    };
    const backrowDestructionValue = (c: Card) => c.controller === 1 ?
      1000 + removal(c, 'destroy', false) - Number(stageLocked(c)) * 100 : -ownBackrowValue(c);
    const materialValue = (c: Card) =>
      token(c) ? 150 : c.code === C.aqua || c.code === C.hoody ? 130 : c.code === C.linkuriboh ? 105 : 90 - fieldValue(c);
    const availableLinkZones = (remainingBoard: readonly Card[]) => {
      const zones = [0, 1, 2, 3, 4, 5, 6].map(sequence => ({ controller: 0, location: MONSTER, sequence }));
      return zones.filter(zone => !remainingBoard.some(m => {
        const [x, y] = coordinate(m), [zx, zy] = coordinate(zone);
        return x === zx && y === zy;
      }) && (zone.sequence >= 5 ? !remainingBoard.some(m => m.controller === 0 && (m.sequence ?? 0) >= 5) :
        remainingBoard.some(m => face(m) && pointsTo(m, zone))));
    };
    const linkPlan = (id: number, candidates = field, occupied = board, continues?: (group: readonly Card[]) => boolean) => {
      const rule = linkRules[id];
      if (!rule) return;
      return planLinkMaterials(candidates, {
        ...rule,
        eligible: c => !bosses.has(c.code) && (!rule.eligible || rule.eligible(c)),
        group: group => hasLinkSummonZone(occupied, group) && (!rule.group || rule.group(group)) && (!continues || continues(group)),
      }, c => materialValue(c) +
        (id === C.missus && c.code === C.sheep && [0, 2, 4].includes(c.sequence ?? -1) ? 5 : 0) +
        (id === C.accesscode ? 100 * (c.link ?? 0) : 0) +
        (id === C.sp && Boolean((c.type ?? 0) & EXTRA_MONSTER) ? 120 : 0));
    };
    const firstTurnControlLink = (id: number) => id === C.sp && !used(C.festival, SPELL) && !used(C.fusion, GRAVE, 1) ||
      id === C.noble &&
      (has(C.blueMaiden, SPELL) || spells.filter(x => (x.sequence ?? 0) < 5).length < 5 &&
        (has(C.blueMaiden, HAND) || !this.drawLocked && remaining(C.blueMaiden)));
    const festivalOpensNoble = () => {
      if (!firstTurn || !has(C.noble, EXTRA) || !firstTurnControlLink(C.noble) ||
          has(C.festival, HAND, SPELL) || used(C.festival, SPELL) ||
          !canSummonFrom(0, 0) || !canSummonFrom(EXTRA, 0) ||
          !field.length || monsters.some(x => !isTrickstar(x)) ||
          !faceStage && remaining(C.stage) && lilyOpensNoble && remaining(C.lilybell) ||
          has(C.droll, HAND) && (has(C.reincarnation, HAND, SPELL) || remaining(C.reincarnation))) return false;
      const free = [0, 1, 2, 3, 4].filter(sequence => !monsters.some(c => c.sequence === sequence));
      if (free.length < 2 || linkPlan(C.noble)) return false;
      const tokens = free.slice(0, 2).map(sequence => ({
        code: C.festivalToken, controller: 0, location: MONSTER, sequence, position: 4, level: 1,
      }));
      return Boolean(linkPlan(C.noble, [...field, ...tokens], [...board, ...tokens],
        materials => field.some(c => !materials.some(material => sameSlot(material, c)))));
    };
    const corobaneOpensControlLink = (c: Card) => {
      if (maxxActive) return false;
      const sequence = [0, 1, 2, 3, 4].find(i => !monsters.some(m => m.sequence === i));
      if (sequence === undefined) return false;
      const body = { ...c, location: MONSTER, sequence, position: 1 };
      return [C.sp, C.noble].some(id => has(id, EXTRA) && firstTurnControlLink(id) && !linkPlan(id) &&
        linkPlan(id, [...field, body], [...board, body], group => group.includes(body)));
    };
    const halqLineScore = (materials: readonly Card[], remainingHand = hand) => {
      const bodies = field.filter(c => !materials.some(x => sameSlot(c, x)));
      const borreloadMaterial = bodies.some(c => effectMonster(c) && !bosses.has(c.code)) ||
        has(C.linkuriboh, EXTRA) && bodies.some(c => c.code === C.sheep);
      const canFetch = tunerInDeck || remainingHand.some(halqTuner);
      if (canFetch && has(C.borreload, EXTRA) && borreloadMaterial && (enemies.length > 0 || bodies.some(token))) return 800;
      if (canFetch && has(C.unicorn, EXTRA) && unicornTarget &&
          remainingHand.length > (tunerInDeck ? 0 : 1)) return 780;
      if (has(C.wonder, EXTRA)) return backrowToClear ? 745 : canFetch ? 640 : 570;
      return -1;
    };
    const synchroPlan = (id: number, level?: number, candidates = field) => {
      const target = level ?? (id === C.wonder ? 5 : id === C.abyss ? 9 : id === C.beelze ? 8 : 0);
      if (!target) return;
      const usable = candidates.filter(c => !bosses.has(c.code) && c.code !== C.eater);
      return bestGroup(usable, 2, id === C.abyss ? 2 : usable.length, c => materialValue(c) - 145, xs =>
        xs.reduce((sum, c) => sum + (c.level ?? 0), 0) === target && xs.filter(tuner).length === 1 &&
        xs.some(c => tuner(c) && (id !== C.beelze || c.attribute === DARK)) &&
        xs.some(c => !tuner(c) && (id !== C.abyss || c.attribute === DARK && c.race === DRAGON && Boolean((c.type ?? 0) & SYNCHRO))));
    };
    const wantsWonderSynchro = (halq: Card) => {
      if (spells.length && !spells.some(x => ownBackrowValue(x) <= 70)) return false;
      const wonder = { ...halq, code: C.wonder, level: 5, type: MONSTER | TUNER | SYNCHRO };
      const candidates = [...field.filter(x => !sameSlot(x, halq)), wonder];
      return extra.some(x => x.code !== C.wonder && Boolean((x.type ?? 0) & SYNCHRO) &&
        synchroPlan(x.code, x.level, candidates)?.includes(wonder));
    };
    const spareDiscard = (c: Card) => discard(c) >= 280 ||
      c.code === C.terraforming && !remaining(C.stage) || c.code === C.desires && used(C.desires, SPELL);
    const phoenixTarget = (c: Card) => c.location === SPELL && c.code !== CONTROL_TRAPS.skillDrain &&
      face(c) && !disabled(c) && !stageLocked(c) &&
      removable(c) && (c.code === C.stage
        ? lp <= 3200 && enemies.some(x => face(x) && !disabled(x) && (x.code === C.candina || x.code === C.lycoris))
        : Boolean((c.type ?? 0) & 0xa0000) &&
          (removal(c) >= 90 || c.code === CONTROL_TRAPS.gozen));
    const unicornThreat = (c: Card) => {
      const value = removal(c, 'return');
      if (value <= 0) return -1;
      if (c.location === SPELL) return phoenixTarget(c) ? 130 + value : -1;
      if (!face(c) || !liveEnemyEater(c) && value < 95 && attack(c) < 2500) return -1;
      if (canBattle && field.some(x => attackReady(x) && battleValue(x, c) > 0)) return -1;
      return value + attack(c) / 40;
    };
    const unicornTarget = enemyField.some(c => unicornThreat(c) > 0);
    const offersLink = (id: number) => p.choices?.some(x => x.label === '特殊召唤' && x.card?.code === id);
    const openAttackDamage = !enemies.length && canBattle ?
      field.filter(attackReady).reduce((sum, c) => sum + directDamage(c), 0) : 0;
    type LinkStep = { code: number; materials: Card[]; destination?: PublicTarget };
    const borreloadLine = (): LinkStep | undefined => {
      if (p.opcode !== 11 || maxxActive || !canSummonFrom(EXTRA, 0) || openAttackDamage >= enemyLp || !has(C.borreload, EXTRA)) return;
      const setups = [C.missus, C.linkuriboh, C.phoenix, C.security];
      const spareBody = (c: Card) => token(c) || c.code === C.linkuriboh ||
        !isTrickstar(c) && (disabled(c) || tuner(c) && attack(c) <= 1000);
      const initial = linkPlan(C.borreload);
      if (initial && offersLink(C.borreload)) return { code: C.borreload, materials: initial };
      if (!field.some(spareBody)) return;
      const checked = new Set<string>();
      const search = (occupied: Card[], inventory: Card[], depth: number, first = false): LinkStep | undefined => {
        const bodies = occupied.filter(c => c.controller === 0 && face(c));
        if (!first && linkPlan(C.borreload, bodies, occupied)) return { code: C.borreload, materials: [] };
        if (!depth) return;
        const key = `${depth}:${bodies.map(c => `${c.sequence}:${c.code}`).sort().join(',')}:${inventory.map(c => c.code).join(',')}`;
        if (checked.has(key)) return;
        for (const code of setups) {
          if (first && !offersLink(code)) continue;
          const piece = inventory.find(c => c.code === code);
          if (!piece) continue;
          const zones = new Map<string, PublicTarget>();
          const materialKey = (group: readonly Card[]) => group.map(slot).sort().join(',');
          const rest = inventory.filter(c => c !== piece);
          const materials = linkPlan(code, bodies.filter(spareBody), occupied, group => {
            const survivors = occupied.filter(c => !group.some(m => sameSlot(c, m)));
            for (const zone of availableLinkZones(survivors)) {
              const placed = linkWithMarkers({ ...piece, ...zone, position: 1, link: linkRules[code].rating });
              if (search([...survivors, placed], rest, depth - 1)) {
                zones.set(materialKey(group), zone);
                return true;
              }
            }
            return false;
          });
          if (materials) return { code, materials, destination: zones.get(materialKey(materials)) };
        }
        checked.add(key);
        return undefined;
      };
      return search(board, extra, 3, true);
    };
    const borreloadStep = borreloadLine();
    const extraPlan = (c: Card) => linkRules[c.code] ? linkPlan(c.code) : synchroPlan(c.code, c.level);
    const linkDamage = (c: Card, materials: readonly Card[]) =>
      field.filter(a => attackReady(a) && !materials.some(m => sameSlot(a, m)))
        .reduce((sum, a) => sum + directDamage(a), directDamage(c));
    const extraSummonLethal = (c: Card, materials: readonly Card[]) => {
      if (!canBattle || this.directAttackLock || state.phase !== MAIN1 || enemies.length) return false;
      return openAttackDamage < enemyLp && linkDamage(c, materials) >= enemyLp;
    };
    const lethalByUnicorn = (damage: number) => canBattle && enemies.length === 1 &&
      removable(enemies[0], 'return') && damage >= enemyLp;
    const extraScore = (c: Card) => {
      if (openAttackDamage >= enemyLp) return -1;
      if (c.code === borreloadStep?.code) return 1060;
      const plan = extraPlan(c);
      if (!plan) return -1;
      if (firstTurn && used(C.corobane, HAND) && plan.some(x => x.code === C.corobane) &&
          !maxxActive && firstTurnControlLink(c.code)) return 1010;
      const lethal = extraSummonLethal(c, plan);
      if (lethal) return 1640;
      const newNobleControl = c.code === C.noble && !has(C.noble, MONSTER) && firstTurnControlLink(c.code) &&
        (!has(C.blueAngel, SPELL) && !has(C.blueMaiden, SPELL)) && !field.some(x => x.code === C.sp);
      if (!canSummonFrom(EXTRA, newNobleControl ? 1 : 0)) return -1;
      if (canBattle && plan.some(a => attackReady(a) && enemies.some(b =>
        corobaneTurnsBattle(a, b) && battleValue(a, b) > 0))) return -1;
      const id = c.code;
      const remainingBoard = board.filter(m => !plan.some(x => sameSlot(x, m)));
      const opposingThreat = enemies.some(x => removal(x, 'return') >= 70);
      const backrowThreat = backrow.some(x => removable(x) && !stageLocked(x));
      const usedTrickstars = plan.filter(isTrickstar);
      switch (id) {
        case C.linkuriboh: {
          const nextSheep = remainingBoard.filter(m => m.controller === 0 && m.code === C.sheep);
          const opensMissus = nextSheep.length >= 2 && has(C.missus, EXTRA);
          const currentLink = remainingBoard.some(m => m.controller === 0 && m.code === C.linkuriboh);
          return opensMissus && !currentLink ? 541 : plan[0].code === C.sheep ? 425 : plan[0].code === C.eater ? -1 : 330;
        }
        case C.missus: return plan.every(x => x.code === C.sheep) ? 555 : plan.some(x => x.code === C.missus) ? -1 : 320;
        case C.security: {
          const canColink = availableLinkZones(remainingBoard).some(zone => remainingBoard.some(m =>
            m.controller === 0 && pointsTo(m, zone) && pointsTo({ ...c, ...zone, linkMarker: c.linkMarker ?? linkMarkers[id] }, m)));
          return canColink && opposingThreat ? 640 : plan.every(token) && !has(C.missus, EXTRA) ? 432 : -1;
        }
        case C.phoenix: return lethal ? 1530 :
          !has(C.feather, HAND) && hand.some(spareDiscard) && backrow.some(phoenixTarget) ? 665 : -1;
        case C.unicorn: return lethal || hand.length && lethalByUnicorn(linkDamage(c, plan)) ? 1540 :
          hand.length && unicornTarget ? 695 : -1;
        case C.halq: return halqLineScore(plan);
        case C.borreload: return canBattle && opposingThreat ? 810 : 650;
        case C.wonder: return backrowThreat ? 680 : 420;
        case C.abyss: return 720;
        case C.beelze: return 690;
        case C.holly: return usedTrickstars.some(x => x.code === C.aqua || x.code === C.hoody) ? 575 : 310;
        case C.noble: return remaining(C.blueAngel) || remaining(C.blueMaiden) ? 755 :
          grave.some(x => isTrickstar(x) && ((x.type ?? 0) & 0x40)) || remaining(C.diffusion) ? 585 : 350;
        case C.colchica: return plan[0].code === C.aqua || plan[0].code === C.nightshade ? 515 : -1;
        case C.bloom: return plan[0].code === C.nightshade || plan[0].code === C.hoody ? 515 : -1;
        case C.divaridis: return faceStage ? 540 : 380;
        case C.delfiendium: return own.some(x => x.location === BANISHED && face(x) && isTrickstar(x)) ? 580 : -1;
        case C.bella: return 630;
        case C.sp: return plan.some(x => Boolean((x.type ?? 0) & EXTRA_MONSTER)) &&
          enemy.some(x => spRemoval(x) >= 75 && [MONSTER, SPELL, GRAVE].includes(x.location)) ? 815 :
          plan.every(x => x.code === C.aqua || x.code === C.hoody || attack(x) <= 1000) ? 510 : -1;
        case C.accesscode: return plan.some(x => (x.link ?? 0) >= 2) &&
          (canBattle || enemyField.some(x => removable(x, 'destroy', false))) ? 970 : -1;
        case C.foxglove: return enemyField.length >= 2 ? 560 : -1;
        case C.crimson:
        case C.blackCatbat: return usedTrickstars.every(x => x.code === C.aqua || x.code === C.hoody || token(x)) ? 480 : -1;
        default: return -1;
      }
    };

    const cost = (c: Card) => {
      if (c.controller !== 0) return -Infinity;
      if (c.location === EXTRA) {
        const copies = extra.filter(x => x.code === c.code);
        const copy = copies.findIndex(x => sameSlot(x, c));
        const sheepLine = has(C.borreload, EXTRA) && (has(C.scapegoat, HAND, SPELL) || has(C.sheep, MONSTER));
        const reserved = sheepLine && c.code === C.linkuriboh ? 2 : 1;
        if (copy >= 0 && copy < copies.length - reserved) return 1000 + copies.length;
        if (sheepLine && c.code === C.missus) return -620;
        if (c.code === C.linkuriboh && !sheepLine) return 300;
        if (c.code === C.falcon && has(C.waking, HAND, SPELL)) return -940;
        if (c.code === C.abyss || c.code === C.beelze) return has(C.waking, HAND, SPELL) ? 210 : 480;
        if ([C.linkuriboh, C.borreload, C.unicorn, C.phoenix, C.falcon].some(id => id === c.code)) return -620;
        if (c.code === C.halq || c.code === C.wonder) return has(C.scapegoat, HAND, SPELL) || hand.some(tuner) ? -140 : 460;
        return 380;
      }
      if (c.location === HAND) return discard(c) - 280;
      if (c.location === MONSTER) return token(c) ? -100 : -350 - fieldValue(c);
      if (c.location === SPELL) return c.code === C.stage || liveReincarnation(c) || c.code === C.waking ? -1000 : -490;
      return -Infinity;
    };
    const zoaSendValue = (c: Card) => {
      if (c.controller !== 0) return -Infinity;
      if (c.location === HAND) {
        const graveBenefit = [C.aqua, C.reincarnation, C.blueAngel, C.festival].some(id => id === c.code);
        return handDiscard(c, hand.filter(x => x.code === c.code).length) / 5 - 100 + Number(graveBenefit) * 65;
      }
      if (c.location === EXTRA) {
        const duplicate = extra.some(x => x.code === c.code && !sameSlot(x, c));
        const important = c.code === C.noble || c.code === C.sp || c.code === C.drumatis || bosses.has(c.code);
        return duplicate ? -20 : important ? -165 : -80;
      }
      return -Infinity;
    };
    const wakeTarget = (c: Card) => {
      if (c.code === C.falcon) return 1100;
      if (c.code === C.abyss) return enemies.some(x => publicNegationTargetValue(x, frame) >= 85) ? 970 : 865;
      if (c.code === C.beelze) return enemyPressure > lp || enemies.some(x => attack(x) >= 3200) ? 960 : 850;
      if (c.location === EXTRA) return 650 + attack(c) / 30;
      return revive(c);
    };
    const lockScore = (c: Card) => {
      if (state.phase === DRAW || endPhase || this.drawLocked || used(C.droll, HAND)) return -1;
      if (liveHandRip) return 1700;
      const shared = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked, ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.drawTaxes.size > 0, canContinueWithoutSearch: this.normalUsed || !has(C.candina, HAND),
      }) ?? -1;
      if (spells.some(liveReincarnation) && (p.choices ?? []).some(o => o.card?.code === C.reincarnation &&
          o.card.location === SPELL)) return -1;
      return shared;
    };
    const handRipWindow = !this.drawLocked && state.phase !== DRAW && !endPhase && !used(C.droll, HAND) && has(C.droll, HAND) &&
      (freshAddition || (p.choices ?? []).some(o => o.card?.code === C.droll));
    const reincarnationScore = (c: Card) => {
      if (c.location === GRAVE) {
        if (!grave.some(isTrickstar) || availableZones <= 0 || !canSummonFrom(GRAVE, defendingDirect ? 2 : 0) || losingBoard) return -1;
        const lethal = canBattle && has(C.lilybell, GRAVE) && lilyAttack(C.lilybell) >= enemyLp;
        if (lethal) return 1550;
        if (defendingDirect) return attack(attackingCard) >= lp ? 1450 : 780;
        if (ours) return 710;
        return endPhase ? 570 : -1;
      }
      if (this.drawLocked || liveHandRip || enemyHand <= 0) return -1;
      if (handRipWindow) return 1600;
      const burners = field.filter(x => x.code === C.lycoris && !disabled(x));
      const burn = burners.reduce((sum, x) => sum + enemyHand * 200 + stageBurn(x), 0);
      if (burn >= enemyLp) return 1600;
      const threatened = liveChains.some(e => e.owner === 1 && (publicEffectClearsBackrow(e) ||
        e.targets?.some(t => sameSlot(c, t)) && (publicEffectThreatensFieldTarget(e) ||
          targetedBackrowRemoval.has(e.card) || e.card === C.stage && e.effect === 1)));
      if (threatened) return 810;
      if (has(C.droll, HAND) && !used(C.droll, HAND)) return -1;
      if (burn >= 600) return 790;
      if (availableZones > 0 && grave.some(isTrickstar)) return 725;
      if (this.opponentAdded && !top) return 690;
      if (!ours && [DRAW, STANDBY, MAIN1, MAIN2].includes(state.phase)) return 665;
      return -1;
    };

    const position = (c: Card): number => {
      if (token(c)) return 4;
      if (c.code === C.eater && !disabled(c)) return 1;
      if (defendingDirect && source === C.reincarnation && attack(c) > attack(attackingCard) &&
          attack(c) > (c.defense ?? 0)) return 1;
      const powerCard = { ...c, position: 1, attack: attack(c) };
      if (canBattle && (c.code === C.lilybell || enemies.some(x => battleValue(powerCard, x) > 0))) return 1;
      return publicBattlePosition(powerCard, state.cards, canBattle, c.code === C.lilybell);
    };
    const fusionMaterials = (id: number) => bestGroup(grave.filter(isTrickstar), 2, 2,
      c => -Math.max(0, revive(c) / 6) - Number(c.code === C.hoody && !used(C.hoody, GRAVE)) * 70,
      group => id === C.drumatis || id === C.sweetGuitar && group.some(x => Boolean(linkRules[x.code])));
    const fusionValue = (c: Card) => {
      const material = fusionMaterials(c.code);
      if (!material || availableZones <= 0) return -Infinity;
      const searchAfter = c.code === C.drumatis && !this.drawLocked && !used(C.drumatis, MONSTER) &&
        deck.some(x => isTrickstar(x) && ![...field, ...grave.filter(g => !material.includes(g))].some(y => y.code === x.code));
      const nobleRevive = field.some(x => x.code === C.noble && !disabled(x)) && !used(C.noble, MONSTER, 1) &&
        grave.some(x => linkRules[x.code] && !material.includes(x));
      return 490 + Number(searchAfter) * 200 + Number(nobleRevive) * 270 +
        Number(!ours && enemies.some(x => attack(x) > 0) && field.some(x => x.code === C.lycoris)) * 80;
    };
    const diffusionFusion = () => Math.max(-Infinity, ...extra.map(fusionValue));
    const diffusionLink = () => Math.max(-Infinity, ...extra.filter(x => isTrickstar(x) && linkRules[x.code]).map(x => extraScore(x)));
    const activation = (candidate: Card, description?: number): number => {
      const c = detail(candidate), id = c.code;
      const nativeDescription = description ?? candidate.description;
      const index = effectIndex(id, nativeDescription);
      if (c.location === SPELL && this.impermColumns.has(c.sequence ?? -1)) return -1;
      if (id === C.reincarnation) return reincarnationScore(c);
      if (id === C.droll) return lockScore(c);
      if (id === C.imperm && !ours && opposing && opposing.location === MONSTER &&
          enemies.some(x => x.code === opposing.card && x.sequence === opposing.sequence && disabled(x))) return -1;
      if (id === C.ring) {
        if (ours) return -1;
        const high = Math.max(-Infinity, ...enemies.map(ringValue));
        return high >= 10000 ? high : high >= 75 || high > 0 && (chainTargets(c) || losingBackrow) ? 565 : -1;
      }
      if (id === C.blueAngel) {
        if (c.location === GRAVE) return 650;
        const target = Math.max(-Infinity, ...[...field, ...enemies].map(target => blueNegationValue(target, ownHand - Number(c.location === HAND))));
        return target >= 5000 ? target : target >= 55 ? 890 : -1;
      }
      if (id === C.blueMaiden) {
        if (c.location === GRAVE) return 560;
        const incoming = this.recentSummon?.controller === 1 ? detail(this.recentSummon) : undefined;
        const target = incoming ? maidenValue(incoming) : Math.max(-Infinity, ...enemies.map(maidenValue));
        return target >= 5000 ? target : target >= 90 ? 680 : -1;
      }
      if (id === C.waking) return [GRAVE, BANISHED].includes(c.location) &&
        (!maxxActive || extra.some(x => extraSummonLethal(x, []))) ? 1450 : -1;
      if (id === C.scapegoat) {
        if (ours || availableZones < 4) return -1;
        const emergency = inBattle && enemyPressure >= lp && monsters.length <= 1;
        const targeted = chainTargets(c) || losingBackrow && !spells.some(x => x.code === C.waking && !face(x));
        return emergency ? 1300 : endPhase && !opposing ? 585 : targeted ? 535 : -1;
      }
      if (id === C.terraforming) return canTerraform ? 910 : -1;
      if (id === C.stage) {
        if (index === 1 || c.location === SPELL && face(c))
          return backrow.some(x => stageValue(x) > 0) ? stageCanReplace ? 1090 : 830 : -1;
        return stageCanSearch ? 895 : !faceStage && field.some(isTrickstar) ? 440 : -1;
      }
      if (id === C.candina) {
        const onlyLilybell = firstTurn && remaining(C.lilybell) &&
          !deck.some(x => x.code !== C.lilybell && (isTrickstar(x) ||
            [C.stage, C.reincarnation, C.laurel, C.fusion, C.diffusion, C.festival].some(id => id === x.code)));
        return !this.drawLocked && index <= 0 && !onlyLilybell ? 1000 : -1;
      }
      if (id === C.lycoris) {
        if (c.location !== HAND || !canSummonFrom(HAND) || availableZones <= 0) return -1;
        if (liveChains.some(e => e.owner === 0 && e.card === id && e.location === HAND)) return -1;
        const targets = field.filter(x => lycorisTarget(x) > 0);
        if (targets.some(x => chainTargets(x)) || losingBoard && targets.length) return 1380;
        if (inBattle && ours && targets.some(x => lycorisTarget(x) >= 1600)) return 1500;
        if (!targets.some(x => lycorisTarget(x) >= 430)) return -1;
        if (!ours) {
          if (!this.drawLocked && opposing && keyDeckGain(opposing))
            return enemyLp <= (faceStage ? 400 : 200) ? 1580 : 570;
          return endPhase ? 550 : freshAddition && !this.drawLocked ? 525 : -1;
        }
        if (canBattle && targets.every(x => attackReady(x) && (x.code === C.lilybell ||
          !enemies.length || enemies.some(y => battleValue(x, y) > 0)))) return -1;
        return 525;
      }
      if (id === C.lilybell) return c.location === HAND ? !this.recoveryLocks.has(id) && canSummonFrom(HAND) ? 1160 : -1 :
        c.location === MONSTER && grave.some(isTrickstar) ? 1160 : -1;
      if (id === C.corobane) {
        if (used(id, HAND)) return -1;
        if (inBattle) {
          if (!inDamageStep || !fighter || !rival || !isTrickstar(fighter)) return -1;
          const gain = originalAttack(fighter), before = power(fighter), threat = enemyPower(rival);
          if (gain <= 0 || attackDamage(fighter, rival) >= enemyLp && attackingCard === fighter) return -1;
          const lethal = attackingCard === fighter && attackDamage(fighter, rival, gain) >= enemyLp;
          const reversal = attackPosition(fighter) && before <= threat && before + gain > threat;
          return lethal ? 1800 : reversal ? 1150 : -1;
        }
        if (!ours || this.recoveryLocks.has(id) || !canSummonFrom(HAND) || availableZones <= 0 || monsters.some(x => !face(x) || !isTrickstar(x))) return -1;
        if (firstTurn) return corobaneOpensControlLink(c) ? 560 : -1;
        if (canBattle && !enemies.length && directLethal(c)) return 1550;
        if (canBattle && field.some(x => attackReady(x) && enemies.some(y =>
          corobaneTurnsBattle(x, y) && battleValue(x, y) > 0))) return -1;
        const enablesTrickstarLink = field.length > 0 && extra.some(x => isTrickstar(x) && linkRules[x.code]?.rating === 2);
        return !field.length || canBattle || enablesTrickstarLink || hand.filter(x => x.code === id).length > 1 ? 560 : -1;
      }
      if (id === C.laurel) {
        if (!canSummonFrom(c.location === HAND || !face(c) ? GRAVE : HAND, 0) || !availableZones) return -1;
        if (c.location === HAND || !face(c)) return grave.some(isTrickstar) ? 620 : -1;
        const targets = hand.filter(x => isTrickstar(x) && x.code !== C.candina);
        if (targets.some(directLethal) && (!enemies.length || targets.some(x => x.code === C.lilybell && directLethal(x)))) return 1500;
        return targets.length ? 790 : hand.some(isTrickstar) && !ourNormalAvailable() ? 630 : -1;
      }
      if (id === C.eater) {
        if (!liveEaterEffect(c)) return -1;
        if (!fighter || !sameSlot(fighter, c) || !rival) return 1200;
        return removable(rival, 'banish', false) &&
          (attackingCard?.controller !== 0 || attackDamage(fighter, rival) < enemyLp) ? 1200 : -1;
      }
      if (id === C.desires) {
        const unresolvedSearch = (p.choices ?? []).some(o => {
          const option = o.card;
          if (option?.code === C.candina && o.label === '通常召唤')
            return !this.normalUsed && deck.some(x => isTrickstar(x) || x.code === C.reincarnation);
          if (o.label !== '发动' || !option) return false;
          if (option.code === C.terraforming) return canTerraform;
          return option.code === C.stage && effectIndex(C.stage, o.descriptionId ?? option.description) !== 1 &&
            (option.location === HAND || !face(detail(option))) && stageCanSearch;
        });
        if (unresolvedSearch) return -1;
        return !this.drawLocked && (state.counts?.[0]?.[DECK] ?? deck.length) >= 12 ? 575 : -1;
      }
      if (id === C.darkHole || id === C.feather) {
        if (id === C.feather && backrow.every(x => stageLocked(x))) return -1;
        if (id === C.darkHole && enemies.every(x => immuneToRemoval(x, 'destroy'))) return -1;
        const sweepFrame = { ...frame, cards: state.cards.filter(x => !immuneToRemoval(x, 'destroy') || x.location !== MONSTER) };
        const score = boardSpellScore(c, sweepFrame, { drawLocked: this.drawLocked, drawProhibited: false, ownValue: fieldValue }) ?? -1;
        const clearEater = id === C.darkHole && monsters.every(x => immuneToRemoval(x, 'destroy') || token(x)) &&
          enemies.some(x => liveEnemyEater(x) && removable(x, 'destroy', false));
        return id === C.darkHole && (score > 0 || clearEater) ? 1850 : score;
      }
      if (id === C.strike || id === C.warning) return solemnScore(c);
      if (id === C.evenly)
        return controlTrapScore(c, frame, bosses, protectedEffects, enemyPressure, this.pendingSummon, this.recentSummon) ?? -1;
      if (id === C.linkuriboh) return c.location === GRAVE ?
        canSummonFrom(GRAVE, 0) && field.some(x => levelOne(x) && x.code !== C.eater) &&
          (!ours && inBattle && enemyPressure >= lp || ours && !maxxActive && has(C.borreload, EXTRA)) ? 630 : -1 :
        !ours && inBattle && enemyPressure > 0 ? 735 : -1;
      if (id === C.missus) return c.location === GRAVE ? 670 : -1;
      if (id === C.phoenix) return !disabled(c) && backrow.some(phoenixTarget) && hand.some(spareDiscard) ? 685 : -1;
      if (id === C.unicorn) {
        const damage = field.filter(attackReady).reduce((sum, x) => sum + directDamage(x), 0);
        return lethalByUnicorn(damage) ? 1520 : unicornTarget ? 700 : -1;
      }
      if (id === C.security) return enemies.some(x => removable(x, 'return')) ? 670 : -1;
      if (id === C.halq) return index === 1 ?
        !ours && canSummonFrom(EXTRA, 0) && has(C.wonder, EXTRA) && (backrowToClear || wantsWonderSynchro(c)) ? 730 : -1 :
        canSummonFrom(tunerInDeck ? DECK : HAND, 0) && tunerToFetch ? 810 : -1;
      if (id === C.wonder) {
        if (index === 1) return this.drawLocked ? -1 : 600;
        if (index === 2) return !ours && !maxxActive && extra.some(x => x.code !== id && Boolean((x.type ?? 0) & SYNCHRO) &&
          synchroPlan(x.code, x.level)?.some(m => sameSlot(m, c))) ? 715 : -1;
        return backrow.some(x => removable(x)) ? 720 :
          spells.some(x => x.code === C.waking && !face(x)) ? -1 : 0;
      }
      if (id === C.borreload) {
        if (index === 1 || nativeDescription === 221) {
          if (attackingCard && !sameSlot(attackingCard, c)) return -1;
          return rival && (liveEnemyEater(rival) || !worthStealing(rival) || attackDamage(c, rival) >= enemyLp) ? -1 : 1250;
        }
        return Math.max(-1, ...enemies.map(shrinkValue));
      }
      if (id === C.sp) {
        if (index === 1) {
          return spPair(c) ? 760 : -1;
        }
        const fieldThreat = enemyField.some(x => spRemoval(x) >= 65 && spBanishKeepsLethal(x));
        if (canBattle && !enemies.length && field.some(x => attackReady(x) && directDamage(x) > 0) && !fieldThreat) return -1;
        return fieldThreat || enemy.some(x => x.location === GRAVE && spRemoval(x) >= 80 && spBanishKeepsLethal(x)) ? 750 : -1;
      }
      if (id === C.accesscode) {
        if (index <= 0) return 1120;
        const destroyable = enemyField.some(x => removable(x, 'destroy', false) && !stageLocked(x));
        return destroyable && [...grave, ...field].some(x => x.code !== id && Boolean((x.link ?? 0) > 0)) ? 925 : -1;
      }
      if (id === C.falcon) return index === 1 ? 750 : enemies.some(x => attack(x) >= attack(c) && !disabled(x)) ? 700 : -1;
      if (id === C.beelze || id === C.holly) return 700;
      if (id === C.abyss) return index === 1 ? canSummonFrom(GRAVE, 0) ? 700 : -1 :
        opposing && [MONSTER, SPELL].includes(opposing.location) &&
          assessPublicEffect(opposing, frame).priority >= 68 ? 585 :
        ours && enemyField.some(x => publicNegationTargetValue(x, frame) >= 100) ? 485 : -1;
      if (id === C.aqua) return index === 1 ? 700 : !this.aquaSpent && !this.recoveryLocks.has(id) && canSummonFrom(c.location, !enemies.length && canBattle ? 1 : 0) && field.some(isTrickstar) ? 650 : -1;
      if (id === C.hoody) return c.location === GRAVE ? this.drawLocked ? -1 : 925 :
        !this.recoveryLocks.has(id) && canSummonFrom(HAND, 0) && field.some(x => isTrickstar(x) && (linkRules[x.code] || ((x.type ?? 0) & 0x40))) ? 635 : -1;
      if (id === C.noble) {
        // The native effect confirmation can use 221 for the destruction trigger.
        if (index === 2 || nativeDescription === 221)
          return enemyField.some(x => face(x) && removable(x)) ? 745 : -1;
        return index === 1 ? canSummonFrom(GRAVE, 0) ? 710 : -1 : this.drawLocked ? -1 : 790;
      }
      if (id === C.bloom && index === 0 && ours && [MAIN1, MAIN2].includes(state.phase) && !this.drawLocked &&
          enemyHand > 0 && !freshAddition && has(C.droll, HAND) && !used(C.droll, HAND) && spells.some(liveReincarnation))
        return 925;
      if (id === C.bloom && index === 1) return enemyHand > 0 ? 780 : -1;
      if (id === C.delfiendium || id === C.divaridis || id === C.bella || id === C.foxglove ||
          id === C.blackCatbat || id === C.colchica || id === C.crimson || id === C.bloom)
        return id === C.crimson || id === C.bloom ? this.drawLocked || enemyLp > (faceStage ? 400 : 200) *
          field.filter(x => x.code === C.lycoris).length ? -1 : 800 : 780;
      if (id === C.nightshade || id === C.narkissus || id === C.rhodode || id === C.mandrake) return !this.recoveryLocks.has(id) && canSummonFrom(id === C.nightshade || id === C.rhodode ? GRAVE : HAND, 0) ? 560 : -1;
      if (id === C.festival && c.location === GRAVE) return nativeDescription === 96 ? 1100 : -1;
      if (id === C.festival) return canSummonFrom(0, 0) && availableZones >= 2 &&
        extra.some(x => isTrickstar(x) && linkRules[x.code]) && !field.some(x => !isTrickstar(x)) ? 570 : -1;
      if (id === C.diffusion) return c.location === GRAVE
        ? !ours && inBattle && field.some(isTrickstar) && enemyPressure > 0 ? 520 : -1
        : canSummonFrom(EXTRA, 0) && (diffusionFusion() > 0 || diffusionLink() > 0) ? 590 : -1;
      if (id === C.fusion) return c.location === GRAVE
        ? !this.drawLocked && grave.some(x => recoverFusionValue(x) > -Infinity) ? 570 : -1
        : canSummonFrom(EXTRA, 0) && extra.some(x => x.code === C.drumatis || x.code === C.sweetGuitar) ? 550 : -1;
      if (id === C.drumatis) return index === 1 ?
        enemies.some(x => face(x) && attack(x) > 0 && !immuneToRemoval(x, 'banish')) ? 775 : -1 :
        this.drawLocked ? -1 : 705;
      if (id === C.sweetGuitar) return 705;
      if (id === DRAW_HAND_TRAPS.nyalus && state.phase > 4 && !liveChains.some(e =>
        e.owner === 1 && !e.disabled && !e.resolved && (publicEffectRevivesFromGrave(e) ||
          (e.location === 16 || e.location === 32) && publicEffectSummonsSource(e) && publicEffectSpecialSummons(e)))) return -1;
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked, ownDrawTaxActive: this.ownTax, opponentDrawTaxActive: this.drawTaxes.size > 0,
        canContinueWithoutSearch: this.normalUsed,
      });
      if (draw !== undefined) return draw;
      if (id === C.veiler) return opposing && enemies.some(x => x.code === opposing.card && x.sequence === opposing.sequence &&
        !disabled(x) && publicMonsterTargetable(x, frame)) ? additionalHandTrapScore(c, frame) ?? -1 : -1;
      if (id === C.maxx) {
        if (this.drawLocked || this.ownTax || ours) return -1;
        if (liveChains.some(e => e.owner === 1 && publicEffectSpecialSummons(e)) &&
            (state.counts?.[0]?.[DECK] ?? (deck.length || Infinity)) > 5) return 454;
        if (endPhase || state.phase === MAIN2) return -1;
        if (!ours && !top && (this.recentSummon?.controller === 1 ||
          enemies.some(x => face(x) && !disabled(x) && ((x.type ?? 0) & (TUNER | EXTRA_MONSTER))))) return 150;
      }
      if (id === C.called) return calledTarget(c, frame) ? 875 : -1;
      if (id === C.ash && opposing && keyDeckGain(opposing) && !publicProtocolProtection(opposing, frame)) return 825;
      if (id === C.ogre && opposing) {
        const origin = enemyField.find(x => x.code === opposing.card && x.location === opposing.location &&
          x.sequence === opposing.sequence && face(x) && !disabled(x));
        if (origin && removable(origin, 'destroy', false)) {
          if (origin.location === SPELL && (origin.code === C.stage || ((origin.type ?? 0) & 0xa0000))) return 860;
          if (origin.location === MONSTER && (isTrickstar(origin) || origin.code === C.eater ||
              (origin.link ?? 0) >= 2 || ((origin.type ?? 0) & EXTRA_MONSTER) ||
              assessPublicEffect(opposing, frame).priority >= 75)) return 780;
        }
      }
      return standardHandTrapScore(c, frame, {
        stopDraw: () => field.some(isTrickstar) && (hand.some(x => [C.lycoris, C.corobane, C.aqua].some(y => y === x.code))),
        protectBoard: field.length > 0, preserveLightRoute: true, priorityFieldTargets: bosses,
        breakingBoard: ours && enemies.length > 0, minimumAshThreat: 55, minimumFieldThreat: 40,
      }) ?? -1;
    };
    const ourNormalAvailable = () => ours && !this.normalUsed && (state.phase === MAIN1 || state.phase === MAIN2);

    const regularSummon = (c: Card) => {
      if (!ourNormalAvailable() || this.recoveryLocks.has(c.code) || (c.level ?? (c.code === C.corobane ? 5 : 0)) >= 5) return -1;
      if (this.summonTax([HAND], true) && this.enemyTaxDraws > 0 && c.code !== C.candina && !directLethal(c)) return -1;
      if (c.code === C.candina) return this.drawLocked ? 350 : 820;
      if (halqTuner(c)) {
        if (!canSummonFrom(EXTRA, 0) || !canSummonFrom(tunerInDeck ? DECK : HAND, 0) || !has(C.halq, EXTRA) || linkPlan(C.halq)) return -1;
        const freeZone = [0, 1, 2, 3, 4].find(sequence => !monsters.some(x => x.sequence === sequence));
        if (freeZone === undefined) return -1;
        const body = { ...c, location: MONSTER, sequence: freeZone, position: 1 };
        const plan = linkPlan(C.halq, [...field, body], [...board, body]);
        if (!plan) return -1;
        const route = halqLineScore(plan, hand.filter(x => !sameSlot(x, c)));
        const expendable = plan.some(x => token(x) || x.code === C.linkuriboh || disabled(x));
        return guardNormalSummon(c.code, c.level ?? 0) === undefined || expendable && route >= 745
          ? (route >= 745 || expendable && route > 0 ? route - 35 : -1) : -1;
      }
      if (!isTrickstar(c) || c.code === C.aqua) return -1;
      if (canBattle && (c.code === C.lilybell || !enemies.length) && directLethal(c)) return 1500;
      if (c.code === C.lycoris && field.some(x => lycorisTarget(x) >= 430) && canSummonFrom(HAND)) return -1;
      if (c.code === C.lilybell) return canBattle ? 520 : !field.length ? 290 : -1;
      if (c.code === C.lycoris) return 485;
      if (c.code === C.nightshade || c.code === C.hoody) return 425;
      return canBattle && attack(c) > 0 ? 375 : -1;
    };
    const specialSummon = (c: Card) => {
      if (this.recoveryLocks.has(c.code)) return -1;
      if (c.location === EXTRA) return extraScore(c);
      if (c.code === C.corobane) return activation(c);
      if (c.code === C.eater && canSummonFrom(HAND) && ours && !firstTurn && (state.phase === MAIN1 || state.phase === MAIN2)) {
        if (openAttackDamage >= enemyLp) return -1;
        const removableEnemies = enemies.filter(x => removable(x, 'banish', false));
        if (canBattle && removableEnemies.length && field.filter(x => liveEaterEffect(x) && attackReady(x)).length >=
            removableEnemies.length) return -1;
        const difficult = removableEnemies.some(x => !field.some(m => attackReady(m) && battleValue(m, x) > 0));
        const safeExtra = extra.filter(x => cost(x) >= 0).length;
        if (safeExtra >= 5) {
          if (canBattle && removableEnemies.length) return difficult ? 845 : 765;
          const exposed = !monsters.length || !enemies.length && canBattle;
          return exposed && !maxxActive && !has(C.eater, MONSTER) ? 610 : -1;
        }
        const critical = removableEnemies.some(x => attack(x) >= lp || removal(x, 'banish', false) >= 110);
        return canBattle && critical && difficult && !has(C.eater, MONSTER) ? 770 : -1;
      }
      return -1;
    };
    const setValue = (c: Card) => {
      if (!setTraps.has(c.code)) return -1;
      if (c.code === C.imperm && !monsters.length && !spells.length) return -1;
      if (c.code === C.evenly && monsters.length + spells.length <= 1) return -1;
      if (c.code === C.scapegoat && has(c.code, SPELL)) return -1;
      if (c.code === C.reincarnation) return has(C.droll, HAND) ? 885 : 840;
      if (c.code === C.ring) return 480;
      if (c.code === C.strike || c.code === C.warning) return lp > (c.code === C.strike ? 1500 : 2000) ? 465 : 390;
      if (c.code === C.waking) return 375;
      if (c.code === C.scapegoat) return 300;
      if (spells.filter(x => (x.sequence ?? 0) < 5).length >= 4 && has(C.reincarnation, HAND)) return -1;
      return 210;
    };

    const directAttackValue = (c: Card) => {
      const hit = directDamage(c);
      if (hit >= enemyLp) return 20000 + hit;
      const nextHit = field.filter(x => !sameSlot(x, c) && attackReady(x) && (x.code === C.lilybell || !enemies.length))
        .reduce((sum, x) => sum + directDamage(x), 0);
      const replayLily = c.code === C.lilybell && !used(C.lilybell, HAND) &&
        (has(C.lycoris, HAND) || has(C.lycoris, GRAVE)) && availableZones > 0;
      if (hit > 0 && enemyLp <= hit + nextHit + (replayLily ? lilyAttack(C.lilybell) : 0)) return 12000 + hit;
      return hit > 0 ? (c.code === C.lilybell ? 300 : 110) + hit / 8 : -1;
    };
    const attackChoice = (c: Card) =>
      Math.max(c.direct ? directAttackValue(c) : -1, ...enemies.map(x => battleValue(c, x)));
    const forcedBattle = (a: Card, b: Card) => {
      const value = battleValue(a, b);
      if (value > 0 || liveEnemyEater(b)) return value;
      const loss = Math.max(0, enemyPower(b) - attack(a));
      if (!loss && face(b) && publicBattleAttackValue({ ...a, attack: attack(a) }, b, frame) <= 0)
        return -3000 - attack(a);
      return -loss * 2 - (attackPosition(b) && enemyPower(b) >= attack(a) ? fieldValue(a) : 0);
    };

    const choose = (o: Choice, reason: string) => {
      if (o.card) {
        const c = detail(o.card);
        this.active = { ...c, description: o.descriptionId ?? o.card.description };
        if (c.code === C.called && (o.label === '发动' || o.label === '连锁发动'))
          this.calledTarget = calledTarget(c, frame);
        if (o.label === '特殊召唤' || o.label === '通常召唤' || o.label === '覆盖怪兽') {
          this.summonTarget = c;
          const step = c.location === EXTRA && c.code === borreloadStep?.code ? borreloadStep : undefined;
          this.linkDestination = step?.destination;
          this.materials = c.location === EXTRA ? step?.materials ?? extraPlan(c) ?? [] : [];
        }
        if (o.label === '攻击') {
          this.battle = { attacker: c };
          this.attacks.add(slot(c));
        }
      } else if (p.opcode === 16 && o.value === -1 && !top) {
        // The response window for the last resolved hand addition has closed.
        this.opponentAdded = false;
      }
      return emit({ value: o.value }, reason, o.card?.code);
    };
    const command = () => {
      const choices = p.choices ?? [];
      if (!choices.length) return fail('Empty command prompt');
      const labels = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['发动', '攻击'] :
        ['发动', '通常召唤', '特殊召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式'];
      const transitions = p.opcode === 16 ? ['不连锁／继续'] :
        ['进入战斗阶段', '进入主要阶段 2', '结束回合', '洗切手牌'];
      for (const o of choices) {
        if (!(o.card ? labels : transitions).includes(o.label)) return fail(`Unexpected command ${o.label}`);
      }
      if (p.opcode === 10) {
        const required = publicRequiredAttack(choices, o => {
          const c = detail(o.card!);
          const value = attackChoice(c);
          return value > 0 ? value : Math.max(-1e9, ...enemies.map(x => forcedBattle(c, x)));
        });
        if (required) return choose(required, 'take the mandatory attack with the best battle outcome');
      }
      const forced = choices.filter(o => o.card?.forced);
      if (p.opcode === 16 && p.forced && endPhase && !forced.length) {
        forced.push(...choices.filter(o => o.card && (o.descriptionId ?? o.card.description) === 0 &&
          (o.card.code === C.stage || o.card.code === C.borreload)));
      }
      if (p.forced && !forced.length && choices.filter(o => o.card).length === 1) forced.push(choices.find(o => o.card)!);
      const battle = choices.find(o => o.label === '进入战斗阶段' && !o.card);
      if (battle && openAttackDamage >= enemyLp && !backrow.some(c => !stageLocked(c)))
        return choose(battle, 'take available direct lethal');
      const order = ranked(forced.length ? forced : choices, o => {
        if (!o.card) return -1;
        const c = detail(o.card);
        switch (o.label) {
          case '发动':
          case '连锁发动': return activation(o.card, o.descriptionId);
          case '通常召唤': return regularSummon(c);
          case '特殊召唤': return specialSummon(c);
          case '覆盖魔法／陷阱': return setValue(c);
          case '覆盖怪兽': return !field.length && !this.recoveryLocks.has(c.code) && !hand.some(x => x.code === C.candina) &&
            (c.code === C.lilybell || c.code === C.ogre && enemies.some(x => attack(x) >= lp)) ? 100 : -1;
          case '改变表示形式': {
            const wanted = position(c);
            return wanted !== c.position && (wanted === 1 && canBattle || wanted === 4 &&
              enemies.some(x => attack(x) > attack(c)) && !isTrickstar(c)) ? 210 : -1;
          }
          case '攻击': return attackChoice(c);
          default: return -1;
        }
      });
      const best = order[0];
      if (best.score > 0) {
        const reason = best.item.card?.code === C.reincarnation && best.item.card.location === SPELL &&
          handRipWindow ? 'start Reincarnation before the native Droll response window closes' :
          best.item.card?.code === C.droll && liveHandRip ? 'chain Droll above Reincarnation to prevent the redraw' :
          best.item.label === '攻击' ? 'take the best battle damage or removal' : 'advance Trickstar control or the chosen summon line';
        return choose(best.item, reason);
      }
      if (forced.length) return choose(forced[0], 'resolve the next native mandatory effect');
      if (p.opcode === 16) {
        const pass = choices.find(o => !o.card && o.value === -1);
        if (pass && !p.forced && !forced.length) return choose(pass, 'hold interactions for a stronger window');
        return fail('No covered mandatory chain candidate');
      }
      const goToBattle = canBattle && state.phase === MAIN1 &&
        (field.some(c => attackReady(c) && attackChoice({ ...c, direct: !enemies.length ||
          c.code === C.lilybell && !disabled(c) }) > 0) ||
          !spells.length && !monsters.length && has(C.evenly, HAND) && enemyField.length >= 3);
      const next = (goToBattle ? choices.find(o => o.label === '进入战斗阶段') : undefined) ??
        choices.find(o => o.label === (inBattle ? '进入主要阶段 2' : '结束回合')) ??
        choices.find(o => o.label === '结束回合' || o.label === '进入战斗阶段');
      return next ? choose(next, 'advance the native phase') : fail('No legal phase transition');
    };

    const materialHint = hint === HINT.link || hint === HINT.synchro || hint === HINT.fusion;
    const eaterCost = () => this.summonTarget?.code === C.eater && hint === HINT.remove;
    const forcedBackrowDestruction = p.opcode === 15 && hint === HINT.destroy && !p.cancelable &&
      (source === undefined || source === C.wonder) && Boolean(p.cards?.length && p.cards.every(c => c.location === SPELL));
    const selectValue = (raw: Card): number => {
      const c = detail(raw);
      if (p.opcode === 15 && hint === HINT.control)
        return c.controller === 0 && c.location === MONSTER ? -fieldValue(c) - attack(c) / 20 : -Infinity;
      if (whiteZoa && hint === HINT.grave) return zoaSendValue(c);
      if (p.opcode === 20 && c.controller === 0 && c.location === MONSTER && source !== C.linkuriboh)
        return token(c) ? 150 : -fieldValue(c);
      if (forcedBackrowDestruction) return backrowDestructionValue(c);
      if (source === C.colchica && [GRAVE, BANISHED].includes(c.location))
        return !token(c) ? originalAttack(c) : -Infinity;
      const opposingSource = opposing?.owner === 1 && sameSlot(c, {
        controller: 1, location: opposing.location, sequence: opposing.sequence,
      }) ? 500 : 0;
      if (hint === HINT.attack && p.cards?.every((x): x is Card & { sequence: number } => x.sequence !== undefined) &&
          isBattleAttackTargetPrompt(ours, inBattle, chains.length, p.min ?? 0, p.max ?? 0, p.cards)) {
        return attackingCard?.controller === 0 && c.controller === 1 && c.location === MONSTER
          ? forcedBattle(attackingCard, c) : fail('Missing attacker or battle target');
      }
      if (eaterCost()) return cost(c);
      if (materialHint) {
        if (hint === HINT.fusion && (source === C.fusion || source === C.diffusion))
          return isTrickstar(c) && c.controller === 0 ? materialValue(c) + (c.location === GRAVE ? 250 : 0) +
            Number(source === C.diffusion && this.summonTarget && fusionMaterials(this.summonTarget.code)?.some(x => sameSlot(x, c))) * 1500 : -Infinity;
        if (!this.materials.length) return fail('Material selection has no planned summon');
        return this.materials.some(x => sameSlot(x, c)) ? 10000 + materialValue(c) : -Infinity;
      }
      if (hint === HINT.discard && [C.phoenix, C.unicorn, C.crimson].some(id => id === source))
        return c.controller === 0 && c.location === HAND ? discard(c) : -Infinity;
      if ((p.opcode === 20 || hint === HINT.release || hint === HINT.tribute) &&
          source === C.linkuriboh)
        return c.controller === 0 && c.location === MONSTER ? materialValue(c) : -Infinity;
      if (source === C.stage && (sourceEffect === 1 || hint === C.stage * 16 + 2)) return stageValue(c);
      if (source === C.terraforming && c.location === DECK && c.controller === 0) return c.code === C.stage ? 1000 : -Infinity;
      if (source === C.lycoris && hint === HINT.returnHand) return lycorisTarget(c);
      if (source === C.reincarnation || source === C.laurel) {
        if (hint === HINT.summon && c.controller === 0 && isTrickstar(c)) {
          if (c.location === GRAVE) return revive(c);
          if (source === C.laurel && c.location === HAND) {
            if (c.code === C.candina && ourNormalAvailable() && !directLethal(c)) return 75;
            return canBattle && (c.code === C.lilybell || !enemies.length) && directLethal(c) ? 1600 : revive(c);
          }
        }
      }
      if (source === C.waking && hint === HINT.summon && c.controller === 0 && [DECK, EXTRA].includes(c.location))
        return wakeTarget(c);
      if (source === C.ring && hint === HINT.destroy) return ringValue(c);
      if (source === C.blueAngel && hint === HINT.negate) {
        const stillInHand = this.active?.code === C.blueAngel && this.active.location === HAND &&
          hand.some(x => x.code === C.blueAngel && sameSlot(x, this.active!));
        const value = blueNegationValue(c, ownHand - Number(stillInHand));
        return value > -Infinity ? value : c.controller === 1 ? -1 : -10000;
      }
      if (source === C.blueAngel && hint === HINT.set && c.controller === 0 && [HAND, DECK].includes(c.location))
        return normalTrapValue(c) + (c.location === HAND ? 30 : 0);
      if (source === C.blueMaiden && hint === HINT.set && c.controller === 0 && [GRAVE, BANISHED].includes(c.location))
        return recoverSpellValue(c);
      if (source === C.blueMaiden && hint === HINT.destroy)
        return c.controller === 1 ? maidenValue(c) : -2000 - fieldValue(c);
      if (source === C.halq && hint === HINT.summon) {
        if (c.location === EXTRA) return c.code === C.wonder ? 1500 :
          Boolean((c.type ?? 0) & SYNCHRO) && tuner(c) ? 800 + attack(c) / 40 : -Infinity;
        return c.controller === 0 && tuner(c) && [DECK, HAND].includes(c.location) ?
          (c.location === DECK ? 650 : 300) + Number(c.code === C.ogre) * 25 + (c.level ?? 0) * 10 : -Infinity;
      }
      if (source === C.wonder && hint === HINT.summon && c.location === EXTRA && c.controller === 0) {
        const plan = synchroPlan(c.code, c.level);
        return plan?.some(x => own.some(y => sameSlot(x, y) && y.code === C.wonder)) ?
          c.code === C.abyss ? 940 : c.code === C.beelze ? 900 : 450 + attack(c) / 30 : -Infinity;
      }
      if (source === C.abyss && hint === HINT.summon) return c.controller === 0 && c.location === GRAVE && tuner(c) ?
        400 + Number(c.code === C.ogre) * 80 + (c.level ?? 0) * 10 : -Infinity;
      if ([C.imperm, C.abyss, C.veiler].some(x => x === source) && c.controller === 1 && [MONSTER, SPELL].includes(c.location))
        return publicNegationTargetValue(c, frame) + opposingSource;
      if (source === C.sp && (hint === HINT.remove || hint === 575))
        return sourceEffect === 1
          ? spTemporary(c) + (this.spFirst ? (c.controller === 1 ? 500 : 0) :
            c.controller === 1 ? -1000 : c.code === C.sp ? 220 : 0)
          : spRemoval(c) - Number(!spBanishKeepsLethal(c)) * 2000;
      if (source === C.sp && hint === HINT.toField && c.controller === 0 && c.location === BANISHED)
        return fieldValue(c) + attack(c) / 20;
      if (source === C.accesscode && hint === HINT.target && c.controller === 0 && [GRAVE, BANISHED].includes(c.location))
        return (c.link ?? 0) * 1000;
      if (source === C.accesscode && hint === HINT.remove && c.controller === 0 && [MONSTER, GRAVE].includes(c.location))
        return c.location === GRAVE ? 1000 - (c.link ?? 0) * 15 : c.code === C.accesscode ? -3000 : -fieldValue(c);
      if (source === C.accesscode && hint === HINT.destroy) return removal(c, 'destroy', false);
      if (source === C.borreload && hint === HINT.faceup && c.location === MONSTER) {
        return c.controller === 1 ? shrinkValue(c) : -1000 - fieldValue(c);
      }
      if (source === C.called && hint === HINT.remove && c.location === GRAVE && c.controller === 1) {
        const link = liveChains.findLastIndex(e => e.owner === 0 && e.card === C.called);
        const beforeCalled = link === -1 ? frame : { ...frame, chains: liveChains.slice(0, link) };
        const planned = this.calledTarget ?? calledTarget({ code: C.called, controller: 0, location: SPELL }, beforeCalled);
        if (planned?.target && (!sameSlot(c, planned.target) || c.code !== planned.code)) return -Infinity;
        return graveInterruptionTargetValue(c, beforeCalled) + Number(c.code === planned?.code) * 1000;
      }
      if (source === C.diffusion && hint === HINT.faceup && c.controller === 0 && isTrickstar(c))
        return Number(chainTargets(c)) * 1000 + fieldValue(c);
      if (source === C.drumatis && hint === HINT.faceup && c.location === MONSTER)
        return c.controller === 1 ? drumatisTarget(c) : -fieldValue(c) - attack(c) / 20;
      if (source === C.festival && hint === 521 && c.code === C.festival && c.location === GRAVE) return 1000;
      if (source === C.noble && (hint === HINT.faceup || hint === HINT.destroy)) {
        if (!face(c) || ![MONSTER, SPELL].includes(c.location)) return -Infinity;
        if (c.controller === 1) return 1000 + removal(c, 'destroy', false);
        return c.location === MONSTER ? -fieldValue(c) : -ownBackrowValue(c);
      }
      if (source === C.noble && (hint === HINT.summon || hint === HINT.hand) && c.controller === 0) {
        if (c.location === GRAVE) return revive(c);
        if (c.code === C.blueAngel) return !has(c.code, HAND) && [...enemies, ...field].some(x => blueNegationValue(x) >= 55) ? 1100 : 700;
        if (c.code === C.blueMaiden) return has(c.code, HAND, SPELL) ? 680 : 1000;
        return search(c);
      }
      if ((source === C.fusion && hint === HINT.summon || source === C.diffusion && hint === HINT.summon) &&
          c.controller === 0 && c.location === EXTRA && isTrickstar(c)) {
        return source === C.diffusion ? this.diffusionMode === 2 ? fusionValue(c) :
          this.diffusionMode === 3 ? linkRules[c.code] ? extraScore(c) : -Infinity :
          Math.max(fusionValue(c), linkRules[c.code] ? extraScore(c) : -Infinity) :
          c.code === C.drumatis ? 940 : c.code === C.sweetGuitar ? 910 : -Infinity;
      }
      if (source === C.foxglove && hint === HINT.summon && c.controller === 0 && c.location === EXTRA && isTrickstar(c))
        return (c.code === C.holly ? 900 : 600) + attack(c) / 20;
      if (source === C.nightshade && hint === HINT.summon && c.controller === 0 && isTrickstar(c)) return revive(c);
      if ([C.candina, C.stage, C.hoody, C.lilybell, C.missus, C.delfiendium, C.drumatis, C.sweetGuitar, C.fusion]
          .some(id => id === source) && hint === HINT.hand && c.controller === 0) {
        if (c.location === DECK) return search(c);
        if (source === C.lilybell && c.location === GRAVE && c.code === C.lycoris &&
            canBattle && !has(C.lycoris, HAND) && !used(C.lilybell, HAND) && availableZones > 0) return 1300;
        if (source === C.fusion && c.location === GRAVE) return recoverFusionValue(c);
        if ([GRAVE, BANISHED].includes(c.location))
          return (isTrickstar(c) ? search(c) : c.code === C.scapegoat ? 100 : 280) + Number(c.code === C.candina && ourNormalAvailable()) * 350;
      }
      if ((source === C.evenly || resolving?.card === C.evenly) && hint === HINT.remove &&
          c.controller === 0 && [MONSTER, SPELL].includes(c.location))
        return c.location === MONSTER ? 380 - fieldValue(c) : 300 - Number(setTraps.has(c.code) || c.code === C.stage) * 60;
      if (source === C.unicorn && hint === HINT.deck && c.controller === 1 && [MONSTER, SPELL].includes(c.location)) {
        const damage = field.filter(attackReady).reduce((sum, x) => sum + directDamage(x), 0);
        if (c.location === MONSTER && lethalByUnicorn(damage)) return 1000;
        return 400 + Math.max(-100, unicornThreat(c), removal(c, 'return', false));
      }
      if (c.controller === 1 && [MONSTER, SPELL].includes(c.location)) {
        if (hint === HINT.destroy || source === C.wonder || source === C.phoenix)
          return removal(c, 'destroy', false) - Number(stageLocked(c)) * 100;
        if (hint === HINT.deck || hint === HINT.returnHand) return removal(c, 'return', false);
        if (hint === HINT.remove || hint === HINT.grave) return removal(c, hint === HINT.remove ? 'banish' : 'send', false);
        if (hint === HINT.negate) return publicNegationTargetValue(c, frame) + opposingSource;
      }
      if (source === C.wonder && hint === HINT.destroy && c.controller === 0 && [MONSTER, SPELL].includes(c.location))
        return c.location === SPELL ? backrowDestructionValue(c) : -250 - fieldValue(c);
      if (source === C.unicorn && hint === HINT.deck && c.controller === 0 && [MONSTER, SPELL].includes(c.location))
        return -400 - fieldValue(c);
      return fail(`Uncovered card selection (${c.code} at ${slot(c)})`);
    };

    const pickCards = () => {
      const { cards, min, max, selected } = p;
      if (!cards || !Number.isInteger(min) || !Number.isInteger(max) || min === undefined || max === undefined ||
          min < 0 || max < 0 || (p.opcode === 20 ? min < 1 || max < 1 : max < min))
        return fail('Malformed card selection bounds');
      if (p.opcode === 15 && hint === HINT.discard && cards.every(c => c.controller === 0 && c.location === HAND)) {
        if (min > cards.length) return fail('Insufficient hand cards for the required discard');
        const copies = new Map<number, number>();
        for (const c of cards) copies.set(c.code, (copies.get(c.code) ?? 0) + 1);
        let candidates = cards.map((item, index) => ({ item, index }));
        const indices: number[] = [];
        for (let i = 0; i < min; i++) {
          const { item: pick } = ranked(candidates, ({ item }) => handDiscard(item, copies.get(item.code)!))[0];
          indices.push(pick.index);
          copies.set(pick.item.code, copies.get(pick.item.code)! - 1);
          candidates = candidates.filter(c => c !== pick);
        }
        return emit({ indices }, 'discard the lowest-value cards from hand', cards[indices[0]]?.code);
      }
      if (p.opcode === 26 && !selected) return fail('Missing toggle history');
      if (p.opcode === 26 && p.finishable && (eaterCost() && (selected?.length ?? 0) >= 5 || materialHint)) {
        const plannedMissing = !eaterCost() && hint !== HINT.fusion &&
          this.materials.some(x => !selected?.some(y => sameSlot(x, y)));
        if (!plannedMissing) return emit({ cancel: true }, eaterCost() ? 'confirm the five-card face-down banish cost' : 'confirm the native material group');
      }
      let order = ranked(cards, selectValue).filter(x => x.score > -Infinity);
      if (!order.length && p.opcode === 15 && source === C.ring && hint === HINT.destroy) {
        // The engine has already supplied legal targets. Ring's activation thresholds no longer apply.
        order = ranked(cards, c => removal(detail(c)));
      }
      const eligible = p.opcode === 26 ? order.filter(x => !selected?.some(y => sameSlot(x.item, y))) : order;
      const count = p.opcode === 26 ? 1 : source === C.delfiendium && hint === HINT.hand ?
        Math.min(max, eligible.length) : min;
      if (p.opcode === 20) {
        const group = bestGroup(eligible, 1, Math.min(max, eligible.length), x => x.score - 200,
          xs => xs.reduce((sum, x) => sum + (x.item.tribute ?? 1), 0) >= min);
        if (!group) return fail('No legal tribute group');
        return emit({ indices: group.map(x => x.index) }, 'select the least valuable legal tribute group');
      }
      if (count > eligible.length) return fail('Insufficient covered legal selection candidates');
      const picks = eligible.slice(0, count);
      const selectedCard = picks[0]?.item;
      if (selectedCard && source === C.sp && sourceEffect === 1 && (hint === HINT.remove || hint === 575))
        this.spFirst ??= selectedCard;
      if (selectedCard && source === C.stage && hint === C.stage * 16 + 2) this.pendingStageTarget = selectedCard;
      if (selectedCard?.location === EXTRA && hint === HINT.summon) {
        this.summonTarget = detail(selectedCard);
        this.materials = source === C.diffusion || source === C.wonder ? extraPlan(this.summonTarget) ?? [] : [];
      }
      return emit({ indices: picks.map(x => x.index) }, eaterCost() ? 'banish expendable cards face-down while retaining key extras' :
        materialHint ? 'select the planned material group' : 'select the target for the current Trickstar effect', selectedCard?.code);
    };

    switch (p.opcode) {
      case 10:
      case 11:
      case 16:
        return command();
      case 12: {
        const code = promptCode, description = p.description ?? p.card?.description;
        if (!code || description === undefined || !Number.isInteger(description) || description < 0)
          return fail('Missing optional effect context');
        const aquaTrigger = code === C.aqua && effectIndex(code, description) === 1;
        const location = p.card?.location ?? (aquaTrigger ? GRAVE : undefined);
        const candidates = own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location));
        const event = aquaTrigger ? this.aquaMaterial : description === 221 ? this.recentSummon : undefined;
        const link = liveChains.findLast(e => e.owner === 0 && e.card === code && e.description === description);
        const card = p.card ? { ...p.card, code } :
          candidates.find(c => event?.code === code && sameSlot(c, event)) ??
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : undefined);
        if (!card) return fail(`Cannot identify optional effect instance for ${code}/${description}`);
        if (activation(card, description) > 0)
          return choose({ value: 1, label: '发动', card, descriptionId: description }, 'accept the native optional effect');
        return emit({ value: 0 }, 'decline the optional effect at this window', code);
      }
      case 13: {
        const description = p.description;
        if (endPhase && description !== undefined) {
          const effectCode = Math.floor(description / 16);
          const externalSource = (active?.card === effectCode || hint === effectCode) &&
            !this.deck.main.includes(effectCode) && !this.deck.extra.includes(effectCode);
          if (field.some(c => c.code === effectCode &&
              (externalSource || this.borrowedMonsters.get(slot(c)) === effectCode)))
            return emit({ value: 0 }, 'decline the borrowed monster’s End Phase maintenance', effectCode);
        }
        if (description === 30) {
          const continueBattle = attackingCard?.controller === 0 &&
            (enemies.length ? attackingCard.code === C.lilybell || enemies.some(x => battleValue(attackingCard, x) > 0) : directDamage(attackingCard) > 0);
          return emit({ value: continueBattle ? 1 : 0 }, 'reassess the attack after a native replay');
        }
        if (description === 31 && attackingCard?.controller === 0) {
          const hit = directAttackValue(attackingCard);
          const intoMonster = Math.max(0, ...enemies.map(x => battleValue(attackingCard, x)));
          return emit({ value: hit > 0 && hit >= intoMonster ? 1 : 0 }, 'choose between a direct attack and battling a monster');
        }
        if (description === C.stage * 16 || source === C.stage) {
          return emit({ value: !this.drawLocked && (!deck.length || stageCanSearch) ? 1 : 0 }, 'decide the Light Stage monster search', C.stage);
        }
        if (description === C.phoenix * 16 + 1 || description === C.unicorn * 16 + 1)
          return emit({ value: this.drawLocked ? 0 : 1 }, 'take the Knightmare co-link draw');
        if (description === C.sweetGuitar * 16 + 2)
          return emit({ value: this.drawLocked ? 0 : 1 }, 'recover a Trickstar after battle damage');
        return fail(`Uncovered confirmation ${description ?? '-'}`);
      }
      case 14: {
        if (whiteZoa && p.choices && p.choices.length > 1) {
          const option = (offset: number) => p.choices!.find(o =>
            (o.descriptionId ?? Number(o.label)) === WHITE_ZOA * 16 + offset);
          const send = option(1), returnExtra = option(2);
          if (!send || !returnExtra) return fail('Uncovered White Zoa mode');
          const count = Math.floor((state.counts?.[0]?.[EXTRA] ?? extra.length) / 2);
          const payments = ranked([...hand, ...extra], zoaSendValue).slice(0, count);
          if (count < 1 || payments.length < count) return fail('Missing White Zoa send candidates');
          const sendLoss = -payments.reduce((sum, c) => sum + c.score, 0);
          const returnLoss = field.filter(c => ((c.type ?? 0) & EXTRA_MONSTER) || linkRules[c.code])
            .reduce((sum, c) => sum + 35 + fieldValue(c), 0);
          return emit({ value: sendLoss <= returnLoss ? send.value : returnExtra.value },
            'choose the lower resource loss from White Zoa');
        }
        if (p.choices?.length === 1 && source !== C.diffusion)
          return emit({ value: p.choices[0].value }, 'resolve the sole native option');
        if (source === C.diffusion || hint === HINT.effect) {
          const branch = (index: number) => p.choices?.find(o =>
            (o.descriptionId ?? Number(o.label)) === C.diffusion * 16 + index);
          const fusion = branch(2), link = branch(3);
          const choice = fusion && link ? diffusionLink() > diffusionFusion() ? link : fusion : fusion ?? link;
          if (choice) {
            this.diffusionMode = choice === fusion ? 2 : 3;
            return emit({ value: choice.value }, 'choose the strongest available Trickstar extra deck line');
          }
        }
        return fail('Uncovered effect option');
      }
      case 15:
      case 20:
      case 26:
        if (expandFieldFirstSelection(p, hint) && (source === C.called || source === C.sp &&
            sourceEffect !== 1 && !p.cards?.some(x => spRemoval(detail(x)) >= 65 && spBanishKeepsLethal(x)) &&
            enemy.some(x => x.location === GRAVE && spRemoval(x) >= 75 && spBanishKeepsLethal(x))))
          return emit({ cancel: true }, 'open the complete field and graveyard target pool');
        return pickCards();
      case 18:
      case 24: {
        const count = p.count === undefined ? 0 : Math.max(1, p.count);
        if (!count || !p.places || p.places.length < count) return fail('Malformed place selection');
        const placingLink = this.summonTarget?.code !== undefined && Boolean(linkRules[this.summonTarget.code]);
        const positions = ranked(p.places, zone => {
          if (zone.controller !== 0) return -500;
          if (zone.location === SPELL) return ([90, 80, 70, 82, 92, 90, 20, 20][zone.sequence] ?? -500) -
            Number(this.impermColumns.has(zone.sequence)) * 2000 -
            Number(backrow.some(c => !face(c) && c.sequence === 4 - zone.sequence)) * 32;
          if (zone.location !== MONSTER) return -500;
          if (placingLink) {
            if (this.linkDestination && sameSlot(this.linkDestination, zone)) return 1000;
            const placed = { ...this.summonTarget!, ...zone };
            const allies = board.filter(c => c.controller === 0 && !this.materials.some(x => sameSlot(x, c)));
            const colink = allies.some(c => pointsTo(c, placed) && pointsTo(placed, c));
            const freeArrows = [0, 1, 2, 3, 4].filter(sequence => pointsTo(placed, { ...zone, sequence }) &&
              !allies.some(c => c.sequence === sequence)).length;
            return Number(colink) * 250 + freeArrows * 30 + Number(zone.sequence >= 5) * 20 +
              (placed.code === C.delfiendium && allies.some(c => isTrickstar(c) && pointsTo(placed, c)) ? 100 : 0) +
              (placed.code === C.linkuriboh && zone.sequence >= 5 ? allies.filter(c => c.code === C.sheep &&
                c.sequence !== zone.sequence - 4).length * 10 : 0);
          }
          if (source === C.scapegoat) return [35, 70, 55, 65, 40][zone.sequence] ?? 0;
          const linked = field.some(x => isTrickstar(x) && pointsTo(x, zone));
          return (linked && (this.summonTarget ? isTrickstar(this.summonTarget) : false) ? 150 : 0) +
            ([70, 85, 82, 90, 75][zone.sequence] ?? 0);
        });
        return emit({ indices: positions.slice(0, count).map(x => x.index) }, 'place cards using legal columns and Link arrows');
      }
      case 19: {
        if (!p.code || !p.choices?.length) return fail('Missing position options');
        const code = p.code;
        const c = this.summonTarget?.code === code ? this.summonTarget :
          own.find(x => x.code === code && [HAND, GRAVE, EXTRA].includes(x.location)) ??
          { controller: 0, location: MONSTER, code };
        const preferred = position(c);
        const choice = [preferred, preferred === 1 ? 4 : 1, 8, 2].map(value =>
          p.choices!.find(o => o.value === value)).find(o => o !== undefined);
        return choice ? emit({ value: choice.value }, 'choose the battle position for the incoming monster', code) :
          fail('No native battle position is covered');
      }
      case 21:
      case 25: {
        if (!p.cards) return fail('Missing sort candidates');
        const priority = (c: Card) => c.code === C.candina ? 10 : c.code === C.noble || c.code === C.hoody ? 8 :
          c.code === C.lycoris ? 6 : c.code === C.lilybell || c.code === C.aqua ? 1 : 0;
        return emit({ indices: ranked(p.cards, priority).map(x => x.index) }, 'order simultaneous effects with searches before lower-value triggers');
      }
      case 22: {
        if (!p.cards?.length || p.count === undefined || p.count < 0) return fail('Missing counter allocation');
        let remaining = p.count;
        const counts = p.cards.map(c => {
          const amount = Math.min(remaining, c.available ?? 0);
          remaining -= amount;
          return amount;
        });
        if (remaining) return fail('Insufficient native counters');
        return emit({ counts }, 'pay the native counter cost');
      }
      case 23: {
        const { cards, mandatory, mode, target, min, max } = p;
        if ((mode !== 0 && mode !== 1) || target === undefined || !cards || !mandatory || min === undefined || max === undefined)
          return fail('Unsupported or malformed exact sum selection');
        const score = (c: Card) => materialValue(detail(c)) + Number(this.materials.some(x => sameSlot(x, c))) * 1500;
        const indices = solveSelectSum(p, score);
        if (!indices) return fail(`No exact Synchro material group for level ${target}`);
        return emit({ indices }, 'select exact native Synchro levels');
      }
      case 132:
        if (p.choices?.some(o => o.value === 2)) return emit({ value: 2 }, 'choose the opening rock-paper-scissors action');
        return fail('Missing rock-paper-scissors options');
      default:
        return fail('Unsupported native prompt');
    }
  }
}
