import { effectDisabled } from './SharedBreakerPolicy.ts';
import { artworkCode, artworkDeck, artworkDescription, artworkMessages, artworkView } from './SharedArtwork.ts';
import { isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, PublicConfirmedSelection, PublicNamedNegation, publicActivationNegationProtected,
  publicEffectClearsBackrow, publicEffectClearsBoard, publicEffectOnlyNegatesFieldTargets, publicEffectSpecialSummons,
  publicEffectThreatensFieldTarget, publicEffectUsesOpponentFieldMaterials, publicMonsterTargetable,
  publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldFollowupValue, publicFieldRemovalValue,
  publicGraveRemovalValue, publicRemovalWindowValue, publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, calledEffectTarget, calledRevivalTarget, CONTROL_TRAPS, DRAW_HAND_TRAPS, drawInterruptionCounterTarget,
  HAND_TRAPS, isDrawTax, namedDrawCounterPriority, NAMED_COUNTERS, namedStarterProtection,
  standardHandTrapScore, type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const DOGMATIKA = {
  albaZoa: 51522296, iris: 62849088, fleurdelis: 69680031, maximus: 95679145, diabellstar: 72270339,
  ecclesia: 60303688, iblee: 10158145, nadir: 1984618, calamity: 31002402, macabre: 60921537,
  rciela: 16240772, wanted: 80845034, matrix: 35569555, punishment: 82956214,
  granguignol: 24915933, titaniklad: 41373230, garura: 11765832, ntss: 80532587,
  luluwalilith: 53971455, omega: 74586817, herald: 79606837, typhon: 93039339,
  gardna: 2220237, linguriboh: 24842059, almiraj: 60303245,
  ash: HAND_TRAPS.ash, maxx: HAND_TRAPS.maxx, imperm: HAND_TRAPS.imperm,
  called: NAMED_COUNTERS.called, crossout: NAMED_COUNTERS.crossout,
  diviner: 92919429, veiler: 97268402, nibiru: HAND_TRAPS.nibiru,
  aleister: 86120751, meltdown: 47679935, invocation: 74063034, terraforming: 73628505,
  mechaba: 75286621, artemis: 34755994, magellanica: 48791583,
} as const;

const C = DOGMATIKA;
const ALBAZ = 68468459;
const BLUE_EYES_CHAOS_DRAGONS = new Set([55410871, 20654247]);
const PRIMAL_BEING_TOKEN = 27204312;
const DECK = 1, HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const FUSION = 0x40, RITUAL = 0x80, SYNCHRO = 0x2000, XYZ = 0x800000, LINK = 0x4000000;
const EXTRA_TYPES = FUSION | SYNCHRO | XYZ | LINK;
const EARTH = 1, LIGHT = 16, SPELLCASTER = 2, FAIRY = 4, CYBERSE = 0x1000000;
const REASON_SUMMON = 0x1000000;
const H = {
  release: 500, discard: 501, destroy: 502, remove: 503, grave: 504, returnHand: 505, hand: 506,
  deck: 507, summon: 509, set: 510, fusion: 511, xyz: 513, faceup: 514, detach: 519, control: 520, tribute: 531,
  link: 533, attack: 549, target: 551, negate: 573, operate: 574, fieldFirst: 575,
} as const;
const dogmatikaMonsters = new Set<number>([C.albaZoa, C.ecclesia, C.maximus, C.fleurdelis]);
const ritualCards = new Set<number>([C.albaZoa, C.calamity, C.macabre]);
const dogmatikaCards = new Set<number>([...dogmatikaMonsters, ...ritualCards, C.matrix, C.punishment]);
const starters = new Set<number>([C.nadir, C.matrix, C.ecclesia, C.maximus, C.calamity, C.macabre, C.wanted, C.diabellstar, C.herald]);
const quickSet = new Set<number>([C.imperm, C.punishment, C.called, C.crossout, C.rciela, C.wanted]);
const mainLinks = new Set<number>([C.almiraj, C.linguriboh, C.gardna]);
const handTraps = new Set<number>([C.ash, C.maxx, C.imperm]);
const invokedStarters = new Set<number>([C.aleister, C.meltdown, C.invocation, C.terraforming]);
const invokedAttribute: Readonly<Record<number, number>> = { [C.gardna]: LIGHT, [C.ntss]: LIGHT, [C.herald]: LIGHT, [C.omega]: LIGHT };
const invokedMaterials: Readonly<Record<number, number>> = { [C.mechaba]: LIGHT, [C.magellanica]: EARTH };
const extraGravePayoffs = new Set<number>([C.ntss, C.herald, C.titaniklad, C.granguignol, C.luluwalilith, C.garura,
  87746184, 45883110]);
const opponentExtraPriority: Readonly<Record<number, number>> = {
  [C.albaZoa]: 230, 29301450: 205, 90448279: 200, 44146295: 190, 27549146: 185, 38811586: 181,
  70534340: 178, 86099788: 175, [C.titaniklad]: 158, [C.granguignol]: 163, [C.ntss]: 160,
  [C.luluwalilith]: 155, [C.typhon]: 148, [C.herald]: 135, 1861629: 173, 84664085: 172,
  [C.almiraj]: 195, [C.linguriboh]: 197, 41999284: 195, 50588353: 165,
};

// Printed values also cover native prompts with GPS but without query metadata.
const printed: Readonly<Record<number, Partial<Card>>> = {
  [C.albaZoa]: { type: 33 | RITUAL, level: 12, attack: 4000, defense: 4000, race: SPELLCASTER, attribute: LIGHT },
  [C.iris]: { type: 33, level: 8, attack: 2500, defense: 2500, race: SPELLCASTER, attribute: LIGHT },
  [C.fleurdelis]: { type: 33, level: 8, attack: 2500, defense: 2500, race: SPELLCASTER, attribute: LIGHT },
  [C.maximus]: { type: 33, level: 8, attack: 1500, defense: 3000, race: SPELLCASTER, attribute: LIGHT },
  [C.diabellstar]: { type: 33, level: 7, attack: 2500, defense: 2000, race: SPELLCASTER, attribute: 32 },
  [C.ecclesia]: { type: 33, level: 4, attack: 1500, defense: 1500, race: SPELLCASTER, attribute: LIGHT },
  [C.iblee]: { type: 33, level: 2, attack: 0, defense: 0, race: CYBERSE, attribute: 32 },
  [C.ash]: { type: 0x1021, level: 3, attack: 0, defense: 1800, race: 16, attribute: 4 },
  [C.maxx]: { type: 33, level: 2, attack: 500, defense: 200, race: 2048, attribute: 1 },
  [C.nadir]: { type: 2 }, [C.calamity]: { type: 2 | RITUAL }, [C.macabre]: { type: 2 | RITUAL },
  [C.rciela]: { type: 0x10002 }, [C.wanted]: { type: 0x10002 }, [C.called]: { type: 0x10002 },
  [C.crossout]: { type: 0x10002 }, [C.matrix]: { type: 0x20002 }, [C.punishment]: { type: 4 }, [C.imperm]: { type: 4 },
  [C.granguignol]: { type: 1 | FUSION, level: 8, attack: 2500, defense: 2500, race: SPELLCASTER, attribute: LIGHT },
  [C.titaniklad]: { type: 1 | FUSION, level: 8, attack: 2500, defense: 2000 },
  [C.garura]: { type: 1 | FUSION, level: 6, attack: 1500, defense: 2400 },
  [C.ntss]: { type: 1 | FUSION, level: 4, attack: 2500, defense: 1200 },
  [C.luluwalilith]: { type: 1 | SYNCHRO, level: 12, attack: 2500, defense: 2500, race: SPELLCASTER, attribute: LIGHT },
  [C.omega]: { type: 1 | SYNCHRO, level: 8, attack: 2800, defense: 2200 },
  [C.herald]: { type: 1 | SYNCHRO, level: 4, attack: 600, defense: 1000 },
  [C.typhon]: { type: 1 | XYZ, rank: 12, attack: 2900, defense: 2900 },
  [C.gardna]: { type: 1 | LINK, attack: 1000, race: CYBERSE },
  [C.linguriboh]: { type: 1 | LINK, attack: 300, race: CYBERSE },
  [C.almiraj]: { type: 1 | LINK, attack: 0, race: CYBERSE },
  [C.diviner]: { type: 0x1021, level: 2, attack: 500, defense: 300, race: FAIRY, attribute: LIGHT },
  [C.veiler]: { type: 0x1021, level: 1, attack: 0, defense: 0, race: SPELLCASTER, attribute: LIGHT },
  [C.nibiru]: { type: 33, level: 11, attack: 3000, defense: 600, race: 256, attribute: LIGHT },
  [C.aleister]: { type: 33, level: 4, attack: 1000, defense: 1800, race: SPELLCASTER, attribute: 32 },
  [C.meltdown]: { type: 0x80002 }, [C.invocation]: { type: 2 }, [C.terraforming]: { type: 2 },
  [C.mechaba]: { type: 33 | FUSION, level: 9, attack: 2500, defense: 2100, race: 32, attribute: LIGHT },
  [C.artemis]: { type: 33 | LINK, attack: 800, race: SPELLCASTER, attribute: LIGHT },
  [C.magellanica]: { type: 1 | FUSION, level: 8, attack: 3000, defense: 3300, race: 256, attribute: EARTH },
  [ALBAZ]: { type: 33, level: 4, attack: 1800, defense: 0 },
};

type Card = UtilityCard & {
  equippedTo?: PublicTarget;
  description?: number; level?: number; rank?: number; overlays?: number[]; parameter?: number;
  forced?: boolean; direct?: boolean; available?: number; tribute?: number;
};
type Address = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card & { sequence: number }; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; min?: number; max?: number; count?: number; forced?: boolean; finishable?: boolean;
  cancelable?: boolean; mode?: number; target?: number; counterType?: number; filters?: number[];
};
type State = {
  turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt;
  counts?: readonly Readonly<Record<string, number>>[];
};
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };
type Summon = Card & { from?: number; alternateTyphon?: boolean };

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const atk = (c: Card) => Math.max(0, c.attack ?? printed[c.code]?.attack ?? 0);
const def = (c: Card) => Math.max(0, c.defense ?? printed[c.code]?.defense ?? 0);
const type = (c: Card) => c.type ?? printed[c.code]?.type ?? 0;
const level = (c: Card) => type(c) & (XYZ | LINK) ? 0 : (c.level ?? printed[c.code]?.level ?? 0) & 255;
const attackOrDefense = (c: Card) => !c.code ? 1850 : (c.position ?? 1) & 12 ? def(c) : atk(c);
const slot = (c: Address) => `${c.controller}:${c.location}:${c.sequence}`;
const same = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b) &&
  (!(a.location & OVERLAY) || a.position === b.position);
const id = (code: number, effect = 0) => code * 16 + effect;
const effectIndex = (code: number, description = 0) => Math.floor(description / 16) === code ? description % 16 : 0;
const has = (cards: readonly Card[], code: number) => cards.some(c => c.code === code);
const count = (cards: readonly Card[], code: number) => cards.filter(c => c.code === code).length;
const order = <T>(items: readonly T[], score: (item: T, index: number) => number) =>
  items.map((item, index) => ({ item, index, score: score(item, index) })).sort((a, b) => b.score - a.score || a.index - b.index);
const integer = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);
const natural = (n: unknown): n is number => integer(n) && n >= 0;
const enemyZone = (c: Card) => c.controller === 1 && (c.location === MONSTER || c.location === SPELL);
const spellcasterSeven = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
  level(c) >= 7 && Boolean((c.race ?? printed[c.code]?.race ?? 0) & SPELLCASTER);

const passiveEvents = new Set([
  3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 30, 32, 33, 34, 35, 36,
  37, 38, 39, 42, 53, 55, 56, 61, 64, 65, 71, 80, 81, 90, 91, 92, 93, 94, 95, 96, 97, 100,
  101, 102, 111, 113, 120, 130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170,
]);

type WeightedCard = { index: number; values: number[]; cost: number; freesZone?: boolean };
type Group = { indices: number[]; total: number; least: number; cost: number; freesZone: boolean };

/** Greater-sum materials must contribute to the result. Keep the smallest
 * contribution in the search so a redundant tribute cannot pad a legal group. */
function materialGroup(
  items: WeightedCard[], required: WeightedCard[], target: number, min: number, max: number,
  greater: boolean, requireZone = false, minimal = greater,
): Group | undefined {
  let states = new Map<string, Group>([['0', { indices: [], total: 0, least: Infinity, cost: 0, freesZone: false }]]);
  for (const item of [...required, ...items]) {
    if (item.index >= 0 && !Number.isFinite(item.cost)) continue;
    const next = item.index < 0 ? new Map<string, Group>() : new Map(states);
    for (const group of states.values()) {
      const n = group.indices.length + Number(item.index >= 0);
      if (n > max) continue;
      for (const value of item.values) {
        const total = group.total + value;
        const least = Math.min(group.least, value);
        if (!greater && total > target || minimal && total - least >= target) continue;
        const freesZone = group.freesZone || Boolean(item.freesZone);
        const sum = greater && !minimal ? Math.min(total, target) : total;
        const cost = group.cost + item.cost;
        const key = `${n}:${sum}:${minimal ? least : 0}:${Number(freesZone)}`;
        if (cost < (next.get(key)?.cost ?? Infinity)) {
          next.set(key, { indices: item.index < 0 ? group.indices : [...group.indices, item.index], total: sum, least, cost, freesZone });
        }
      }
    }
    states = next;
  }
  return [...states.values()].filter(g => g.indices.length >= min && (!requireZone || g.freesZone) &&
    (greater ? g.total >= target : g.total === target))
    .sort((a, b) => a.cost - b.cost || a.indices.length - b.indices.length || a.total - b.total ||
      a.indices.reduce((tie, index, i) => tie || index - b.indices[i], 0))[0];
}

function sumValues(c: Card): number[] {
  const value = c.parameter === undefined ? level(c) : c.parameter >>> 0;
  if (value & 0x80000000) return [value & 0x7fffffff];
  return [...new Set([value & 0xffff, value >>> 16].filter(n => n > 0))];
}

/** Independent pilot for the original MDPro3 Dogmatika deck and native prompts. */
export class DogmatikaPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly divinerBuild: boolean;
  private readonly invokedBuild: boolean;
  private readonly trace: Trace[] = [];
  private readonly confirmed = new PublicConfirmedSelection();
  private readonly named = new PublicNamedNegation();
  private readonly chains = new Map<number, PublicEffect>();
  private readonly used = new Set<string>();
  private readonly enemyUsed = new Set<string>();
  private readonly summonedFrom = new Map<string, { code: number; location: number }>();
  private readonly sentThisTurn = new Set<number>();
  private readonly setBackrow = new Set<string>();
  private readonly opponentWitchSets = new Map<string, number>();
  private readonly impermColumns = new Set<number>();
  private readonly attacked = new Set<string>();
  private readonly equips = new Map<string, PublicTarget>();
  private opponentUsesExtraGraveyard = false;
  private cursor = 0;
  private turn = 0;
  private hint = 0;
  private normalUsed = false;
  private enemyNormalUsed = false;
  private normalBody?: Card;
  private extraLockedUntil = -1;
  private summonsLocked = false;
  private drawLocked = false;
  private readonly drawTaxes = new Set<number>();
  private taxDraws = 0;
  private enemyExtraThisTurn = 0;
  private enemyExtraLastTurn = 0;
  private resolving?: number;
  private active?: Card;
  private summoning?: Card;
  private battle?: { attacker: Address; defender?: Address };
  private incomingSummons: Summon[] = [];
  private latestSummons: Summon[] = [];
  private latestEnemySummons: Summon[] = [];
  private nadirLimit?: number;
  private matrixFirst?: number;
  private namedTarget?: number;
  private punishmentTarget?: Card;
  private titanikladPick?: Card;
  private ritualPick?: Card;
  private fusionPick?: number;
  private mechabaCostType?: number;

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(code => integer(code) && code > 0)))
      throw new Error('Dogmatika expects main and extra deck arrays of card IDs');
    this.deck = artworkDeck(deck);
    this.divinerBuild = this.deck.main.includes(C.diviner);
    this.invokedBuild = this.deck.main.includes(C.aleister) && this.deck.main.includes(C.invocation);
  }

  status() {
    return { program: 'dogmatika', stage: 'development', trace: this.trace };
  }

  private resetTurn(next: number) {
    this.enemyExtraLastTurn = next === this.turn + 1 ? this.enemyExtraThisTurn : 0;
    this.enemyExtraThisTurn = 0;
    this.used.clear();
    this.enemyUsed.clear();
    this.sentThisTurn.clear();
    this.impermColumns.clear();
    this.attacked.clear();
    this.normalUsed = this.enemyNormalUsed = this.summonsLocked = this.drawLocked = false;
    this.drawTaxes.clear();
    this.taxDraws = 0;
    this.normalBody = this.summoning = undefined;
    this.incomingSummons = this.latestSummons = this.latestEnemySummons = [];
    this.hint = 0;
    this.battle = undefined;
    this.clearSelection();
    this.turn = next;
  }

  private summonTax(sources: readonly (number | undefined)[], normal = false) {
    if (this.drawLocked) return 0;
    return Number(!normal && this.drawTaxes.has(C.maxx)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.purulia) && sources.includes(HAND)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.fuwalos) && sources.some(loc => loc === DECK || loc === EXTRA)) +
      Number(this.drawTaxes.has(DRAW_HAND_TRAPS.nyalus) && sources.some(loc => loc === GRAVE || loc === BANISHED));
  }

  private clearSelection() {
    this.active = undefined;
    this.nadirLimit = this.matrixFirst = this.namedTarget = undefined;
    this.punishmentTarget = this.titanikladPick = this.ritualPick = undefined;
    this.fusionPick = this.mechabaCostType = undefined;
  }

  private observe(messages: readonly Message[], state: State) {
    if (messages.length < this.cursor) throw new Error('Dogmatika native message history regressed');
    if (state.turn < this.turn) throw new Error('Dogmatika native turn regressed');
    const events = artworkMessages(messages.slice(this.cursor));
    let eventTurn = state.turn - events.filter(e => e.opcode === 40).length;
    if (eventTurn < this.turn) throw new Error('Dogmatika native turn events disagree with the state');
    if (eventTurn > this.turn) this.resetTurn(eventTurn);
    let turnPlayer = state.turnPlayer ^ ((state.turn - this.turn) & 1);
    for (const event of events) {
      const fail = (reason: string): never => {
        throw new Error(`Dogmatika event ${event.opcode} at ${event.index ?? '?'}: ${reason}`);
      };
      if (!/^(?:[\da-f]{2})+$/i.test(event.raw)) fail('invalid hex payload');
      const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (bytes[0] !== event.opcode) fail('opcode does not match payload');
      const size = (length: number) => { if (bytes.length !== length) fail('invalid payload size'); };
      const view = new DataView(bytes.buffer);
      const address = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => view.getUint32(1, true) & 0x7fffffff;
      const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
      this.confirmed.observe(event.opcode, bytes);
      switch (event.opcode) {
        case 1: fail('native RETRY');
        case 2:
          // The experiment projects private hints as opcode-only records.
          if (bytes.length > 1) {
            size(7);
            if (bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          }
          break;
        case 31:
          if (bytes.length > 1 && (bytes.length < 4 || bytes.length !== 4 + bytes[3] * 7)) fail('invalid confirmed cards');
          break;
        case 40:
          size(2);
          this.resetTurn(++eventTurn);
          turnPlayer = bytes[1];
          break;
        case 41:
          size(3);
          this.active = this.summoning = undefined;
          this.battle = undefined;
          break;
        case 50: {
          size(17);
          const from = address(5), to = address(9), fromKey = slot(from), toKey = slot(to);
          const previous = this.summonedFrom.get(fromKey);
          if (fromKey !== toKey) {
            this.equips.delete(fromKey);
            for (const [key, target] of this.equips) if (slot(target) === fromKey) this.equips.delete(key);
          }
          if (from.location === SPELL && fromKey !== toKey) {
            this.setBackrow.delete(fromKey);
            this.opponentWitchSets.delete(fromKey);
          }
          if (to.controller === 1 && to.location === SPELL && from.location === DECK && bytes[12] & 10 &&
            resolving?.owner === 1 && resolving.card === C.diabellstar) this.opponentWitchSets.set(toKey, this.turn);
          if (from.location === MONSTER && fromKey !== toKey) {
            this.summonedFrom.delete(fromKey);
            this.attacked.delete(fromKey);
            this.incomingSummons = this.incomingSummons.filter(c => slot(c) !== fromKey);
            if (this.normalBody && slot(this.normalBody) === fromKey) this.normalBody = undefined;
          }
          if (to.location === MONSTER && fromKey !== toKey) {
            if (from.location === MONSTER && previous) this.summonedFrom.set(toKey, previous);
            else {
              this.summonedFrom.set(toKey, { code: code(), location: from.location });
              if (to.controller === 0 && from.location === HAND &&
                (view.getUint32(13, true) & REASON_SUMMON) && (bytes[12] & 10)) this.normalUsed = true;
            }
          }
          if (to.controller === 0 && to.location === GRAVE && from.location === EXTRA) {
            this.sentThisTurn.add(code());
            if (resolving?.owner === 0 && resolving.card === C.nadir)
              this.nadirLimit = atk({ code: code(), ...from });
          }
          if (to.controller === 1 && to.location === GRAVE && from.location === EXTRA && extraGravePayoffs.has(code()))
            this.opponentUsesExtraGraveyard = true;
          if (to.location === BANISHED && (from.location === DECK || from.location === GRAVE) && resolving)
            this.named.observeBanish(resolving.card, code(), from.location, this.turn);
          break;
        }
        case 54:
          size(9);
          if (bytes[6] === SPELL) this.setBackrow.add(slot(address(5)));
          break;
        case 60: case 62: {
          size(9);
          const c = { code: code(), ...address(5), position: bytes[8] };
          if (event.opcode === 60) {
            if (c.controller === 0) {
              this.normalUsed = true;
              this.normalBody = c;
              this.taxDraws += this.summonTax([HAND], true);
            } else this.enemyNormalUsed = true;
          } else {
            this.incomingSummons.push({
              ...c, from: this.summonedFrom.get(slot(c))?.location,
              alternateTyphon: this.summoning?.code === C.typhon && c.controller === 0 && c.code === C.typhon &&
                Math.max(this.enemyExtraThisTurn, this.enemyExtraLastTurn) >= 2,
            });
          }
          this.summoning = undefined;
          break;
        }
        case 63:
          size(1);
          this.enemyExtraThisTurn += this.incomingSummons.filter(c => c.controller === 1 && c.from === EXTRA).length;
          if (this.incomingSummons.some(c => c.alternateTyphon)) this.summonsLocked = true;
          if (this.invokedBuild && this.incomingSummons.some(c => c.controller === 0 && c.code === C.artemis))
            this.used.add(`${C.artemis}:summon`);
          const ours = this.incomingSummons.filter(c => c.controller === 0);
          if (ours.length) this.taxDraws += this.summonTax(ours.map(c => c.from ?? (type(c) & EXTRA_TYPES ? EXTRA : undefined)));
          this.latestSummons = this.incomingSummons;
          if (this.latestSummons.some(c => c.controller === 1))
            this.latestEnemySummons = this.latestSummons.filter(c => c.controller === 1);
          this.incomingSummons = [];
          break;
        case 70: {
          size(17);
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = artworkDescription(view.getUint32(12, true)), effect = effectIndex(card, description);
          this.chains.set(bytes[16], { key: String(bytes[16]), card, owner, location, sequence, description, effect });
          if (owner === 1 && (card === C.nadir || dogmatikaCards.has(card) || location === GRAVE && extraGravePayoffs.has(card)))
            this.opponentUsesExtraGraveyard = true;
          if (owner === 1 && location === SPELL) this.opponentWitchSets.delete(slot(address(5)));
          const used = owner === 0 ? this.used : this.enemyUsed;
          // Matrix and Luluwalilith have per-copy on-field ignition/trigger effects.
          used.add(`${card}:${effect}`);
          used.add(`${card}:${effect}:${location}`);
          used.add(`${card}:${effect}:${location}:${sequence}`);
          break;
        }
        case 72:
          size(2);
          if (!this.chains.has(bytes[1])) fail('resolution without a chain link');
          this.resolving = bytes[1];
          break;
        case 73: {
          size(2);
          const link = this.chains.get(bytes[1]);
          if (!link) return fail('resolved link without an activation');
          link.resolved = true;
          if (!link.disabled) {
            if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
            if (link.owner === 1 && isDrawTax(link.card)) this.drawTaxes.add(link.card);
            if (link.owner === 0 && (link.card === C.nadir || link.card === C.calamity ||
              link.card === C.ecclesia && link.location === MONSTER ||
              link.card === C.maximus && link.location === MONSTER))
              this.extraLockedUntil = Math.max(this.extraLockedUntil, this.turn);
            if (link.owner === 0 && link.card === C.punishment)
              this.extraLockedUntil = Math.max(this.extraLockedUntil, this.turn + (turnPlayer === 0 ? 2 : 1));
            if (link.owner === 1 && link.card === C.imperm && link.location === SPELL && link.sequence !== undefined &&
              link.sequence < 5 && this.setBackrow.has(slot({ controller: 1, location: SPELL, sequence: link.sequence })))
              this.impermColumns.add(4 - link.sequence);
          }
          this.resolving = undefined;
          break;
        }
        case 74:
          size(1);
          this.chains.clear();
          this.resolving = undefined;
          this.clearSelection();
          break;
        case 75: case 76: {
          size(2);
          const link = this.chains.get(bytes[1]);
          if (!link) return fail('negation without a chain link');
          link.disabled = true;
          break;
        }
        case 83: {
          if (bytes.length < 2 || bytes.length !== 2 + bytes[1] * 4) fail('invalid target list');
          const link = [...this.chains.values()].at(-1);
          if (link && this.resolving === undefined)
            link.targets = [...(link.targets ?? []), ...Array.from({ length: bytes[1] }, (_, i) => address(2 + i * 4))];
          break;
        }
        case 93:
          size(9);
          this.equips.set(slot(address(1)), address(5));
          break;
        case 95:
          size(5);
          this.equips.delete(slot(address(1)));
          break;
        case 110:
          size(9);
          this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
          this.attacked.add(slot(this.battle.attacker));
          break;
        case 112: case 114:
          this.battle = undefined;
          break;
        default:
          if (!passiveEvents.has(event.opcode)) fail('unsupported native opcode');
      }
    }
    this.cursor = messages.length;
  }

  answer(native: State, messages: readonly Message[]): Decision | undefined {
    const state = artworkView(native);
    const { turn, turnPlayer, phase, lp, prompt: p } = state;
    if (!natural(turn) || (turnPlayer !== 0 && turnPlayer !== 1) || !natural(phase) || lp?.length !== 2 ||
      !lp.every(natural) || !Array.isArray(state.cards)) throw new Error('Dogmatika invalid native state');
    this.observe(messages, state);
    if (p?.retry) throw new Error(`Dogmatika turn ${turn} prompt ${p.opcode}: native RETRY`);
    if (!p || p.player === 1) return;

    const cards = state.cards.map(c => ({ ...printed[c.code], ...c,
      equippedTo: this.equips.get(slot(c)) ?? c.equippedTo,
    }));
    const own = cards.filter(c => c.controller === 0);
    const hand = own.filter(c => c.location === HAND);
    const deck = own.filter(c => c.location === DECK);
    const grave = own.filter(c => c.location === GRAVE);
    const extra = own.filter(c => c.location === EXTRA);
    const backrow = own.filter(c => c.location === SPELL);
    const ownMonsters = own.filter(c => c.location === MONSTER);
    const field = ownMonsters.filter(face);
    const enemy = cards.filter(enemyZone);
    const enemies = enemy.filter(c => c.location === MONSTER);
    const ownAccess = [...field, ...hand, ...backrow];
    const chain = [...this.chains.values()].filter(e => !e.resolved);
    const top = chain.at(-1);
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.card ?? this.active?.code ?? top?.card;
    const sourceOwner = resolving?.owner ?? this.active?.controller ?? top?.owner;
    const sourceEffect = resolving?.effect ?? (this.active ? effectIndex(this.active.code, this.active.description) : top?.effect);
    const hint = typeof p.hint === 'number' ? p.hint : this.hint;
    const ours = turnPlayer === 0;
    const main = phase === MAIN1 || phase === MAIN2;
    const battlePhase = phase >= 8 && phase <= 128;
    const canAttack = ours && turn > 1 && (phase === MAIN1 || battlePhase);
    const extraLocked = this.extraLockedUntil >= turn;
    const ibleeLocked = field.some(c => c.code === C.iblee && live(c));
    const dogmatikaOnField = field.some(c => dogmatikaMonsters.has(c.code));
    const ritualOnField = field.some(c => c.code === C.albaZoa);
    const healthyAlba = field.some(c => c.code === C.albaZoa && live(c));
    const opposingAlba = enemies.some(c => c.code === C.albaZoa && live(c));
    const riskyEnemyGrave = this.opponentUsesExtraGraveyard ||
      cards.some(c => c.controller === 1 && [MONSTER, SPELL, GRAVE].includes(c.location) &&
        (dogmatikaCards.has(c.code) || c.code === C.nadir || extraGravePayoffs.has(c.code)));
    const possibleRciela = enemy.filter(c => c.location === SPELL && !face(c) &&
      (c.code === C.rciela || this.opponentWitchSets.has(slot(c))) && this.opponentWitchSets.get(slot(c)) !== turn);
    const enemyCaster = (c: Card) => face(c) && level(c) >= 7 && Boolean((c.race ?? 0) & SPELLCASTER);
    const theirExtra = state.counts?.[1]?.[EXTRA] ??
      (cards.some(c => c.controller === 1 && c.location === EXTRA) ? cards.filter(c => c.controller === 1 && c.location === EXTRA).length : undefined);
    const detail = (offered: Card): Card => {
      const c = this.confirmed.card(offered);
      return { ...printed[c.code], ...publicSelectionDetails(c, cards) };
    };
    const unused = (code: number, effect = 0) => !this.used.has(`${code}:${effect}`) && !this.named.active(code, turn);
    const unusedCopy = (c: Card, effect: number) => !this.used.has(`${c.code}:${effect}:${c.location}:${c.sequence}`);
    const fail = (reason: string): never => {
      throw new Error(`Dogmatika turn ${turn} phase ${phase} prompt ${p.opcode} hint ${hint} source ${source ?? '-'}: ${reason}`);
    };
    const emit = (answer: Answer, reason: string, card?: number, traceSource = source): Decision => {
      this.trace.push({ answer, reason, turn, phase, opcode: p.opcode, hint, source: traceSource, card });
      return { answer, reason };
    };
    if (p.player !== undefined && p.player !== 0) fail('invalid prompt player');

    const extraBody = [...field, ...enemies.filter(face)].some(c => {
      const known = this.summonedFrom.get(slot(c));
      return known?.code === c.code ? known.location === EXTRA : Boolean(type(c) & EXTRA_TYPES);
    });
    const freeMonsterZone = ownMonsters.filter(c => (c.sequence ?? 0) < 5).length < 5;
    const tax = (loc: number) => this.summonTax([loc]);
    const affordable = (loc: number, reward: number) => !tax(loc) || this.taxDraws + tax(loc) <= reward;
    const canExtend = !this.summonsLocked && !ibleeLocked && freeMonsterZone;
    const extraNames = new Set(extra.map(c => c.code));
    const almirajAvailable = extraNames.has(C.almiraj);
    const gardnaAvailable = extraNames.has(C.gardna);
    const linguribohAvailable = extraNames.has(C.linguriboh);
    const canStartIblee = ours && main && !extraLocked && !this.summonsLocked &&
      !this.normalUsed && freeMonsterZone && has(hand, C.iblee) && (linguribohAvailable || almirajAvailable);
    const gardnaMaterials = field.filter(c => c.code !== C.gardna && type(c) & LINK && (c.race ?? 0) & CYBERSE);
    const hasExtraInGrave = grave.some(c => type(c) & EXTRA_TYPES);
    const maximusNeedsMaterial = has(hand, C.maximus) && !hasExtraInGrave;
    const canUseGardna = gardnaAvailable && (gardnaMaterials.some(c => c.code === C.almiraj) ||
      maximusNeedsMaterial && gardnaMaterials.some(c => c.code === C.linguriboh));
    const canUseLinguriboh = linguribohAvailable && field.some(c => c.code === C.iblee);
    const canUseAlmiraj = almirajAvailable && field.some(c => (c.code === C.iblee || handTraps.has(c.code)) &&
      (this.normalBody ? same(c, this.normalBody) : true));
    const normallySummoned = (c: Card) => this.normalBody ? same(c, this.normalBody) : !this.summonedFrom.has(slot(c));
    const needsExtraBody = !extraBody && (has(hand, C.ecclesia) && unused(C.ecclesia) && unused(C.ecclesia, 1) ||
      has(hand, C.fleurdelis) || has(hand, C.nadir) && !this.drawLocked && unused(C.ecclesia) &&
        [...deck, ...grave].some(x => x.code === C.ecclesia));
    const divinerMaterial = (c: Card) => this.divinerBuild && c.code === C.diviner && normallySummoned(c);
    const divinerAlmiraj = almirajAvailable && gardnaAvailable && field.some(c => divinerMaterial(c) && atk(c) <= 1000) &&
      (maximusNeedsMaterial || needsExtraBody || has(hand, C.maximus) && has(ownAccess, C.macabre) &&
        grave.filter(c => type(c) & EXTRA_TYPES).every(c => type(c) & (FUSION | SYNCHRO)));
    const almirajHandTrap = ours && main && !extraLocked && !this.summonsLocked && !this.normalUsed && freeMonsterZone &&
      almirajAvailable && gardnaAvailable && (has(hand, C.maxx) || has(hand, C.ash)) &&
      !tax(HAND) && !tax(EXTRA) && !(has(hand, C.ecclesia) && unused(C.ecclesia, 1) && deck.some(x => dogmatikaCards.has(x.code))) &&
      !(has(ownAccess, C.nadir) && !this.drawLocked && extra.length && [...deck, ...grave].some(x => dogmatikaMonsters.has(x.code))) &&
      !(this.divinerBuild && has(hand, C.diviner)) && !(this.invokedBuild && has(hand, C.aleister)) &&
      (maximusNeedsMaterial || !extraBody && has(hand, C.fleurdelis) && unused(C.ecclesia));
    const linkPending = ours && main && !extraLocked && !this.summonsLocked &&
      (canStartIblee || canUseGardna || canUseLinguriboh || canUseAlmiraj || almirajHandTrap);
    const frame: UtilityFrame = {
      ...state, cards, chains: chain, used: this.used, enemyUsed: this.enemyUsed, plannedSpecialSummons: linkPending,
    };
    const opponent = (links: readonly PublicEffect[]) => {
      const e = links.at(-1);
      return e?.owner === 1 && !e.disabled && !this.named.active(e.card, turn) ? e : undefined;
    };
    const opposing = opponent(chain);
    const lower = resolving ? chain.slice(0, chain.indexOf(resolving)) : chain;
    const currentThreat = (c: Card, e = opposing) => e?.owner === c.controller && e.location === c.location &&
      e.sequence === c.sequence && e.card === c.code;
    const effectPriority = (e: PublicEffect) => {
      const shared = assessPublicEffect(e, frame).priority;
      if (e.location === MONSTER) {
        if (e.card === C.maximus || e.card === C.albaZoa) return Math.max(shared, 120);
        if (e.card === C.ecclesia || e.card === C.diabellstar) return Math.max(shared, 108);
        if (e.card === C.luluwalilith) return Math.max(shared, 100);
        if (e.card === C.iris || e.card === C.fleurdelis) return Math.max(shared, 94);
      }
      if (e.location === GRAVE && extraGravePayoffs.has(e.card))
        return Math.max(shared, e.card === C.garura ? 85 : 101);
      return shared;
    };
    const lastAttack = this.battle && cards.find(c => slot(c) === slot(this.battle!.attacker));
    const battleDefender = this.battle?.defender && cards.find(c => slot(c) === slot(this.battle!.defender!));
    const pendingFriendlyRemoval = chain.filter(e => e !== resolving && e.owner === 0 && !e.disabled &&
      (e.card === C.punishment || e.card === C.ntss)).flatMap(e => e.targets ?? []);
    const removal = (c: Card, mode: RemovalMode = 'destroy', targeted = true) => {
      if (c.code === C.iblee && c.location === MONSTER && live(c) && mode !== 'return') return -15;
      if (pendingFriendlyRemoval.some(t => slot(t) === slot(c))) return 0;
      return publicFieldRemovalValue(c, this.enemyUsed, { ...frame, chains: lower, mode, targeted });
    };
    const removalWindow = (c: Card) => publicRemovalWindowValue(c, this.enemyUsed,
      { ...frame, chains: lower, mode: 'destroy', targeted: true });
    const ntssTarget = (c: Card) => {
      if (enemyZone(c)) {
        if (!publicMonsterTargetable(c, frame) ||
          c.location === MONSTER && live(c) && BLUE_EYES_CHAOS_DRAGONS.has(c.code)) return -Infinity;
        if (opposingAlba && c.location === MONSTER && face(c) && dogmatikaMonsters.has(c.code)) return -Infinity;
        return removal(c) + (possibleRciela.some(x => same(x, c)) && enemies.some(enemyCaster) ? 100 : 0);
      }
      return c.controller === 0 && c.location === MONSTER && c.code === C.iblee ? 8 : -Infinity;
    };
    const tryNegate = (c: Card, targeted: boolean, proactive = true) => {
      if (c.controller !== 1 || c.location !== MONSTER || !live(c) || !(type(c) & (32 | EXTRA_TYPES)) ||
        targeted && !publicMonsterTargetable(c, frame)) return -Infinity;
      const threat = [...lower].reverse().find(e => !e.disabled && currentThreat(c, e));
      if (threat && !publicProtocolProtection(threat, frame) &&
        !lower.some(e => e.owner === 0 && !e.disabled && (e.card === C.imperm || e.card === C.fleurdelis) &&
          e.targets?.some(t => slot(t) === slot(c)))) return 200 + effectPriority(threat);
      return Math.max(publicNegationTargetValue(c, { ...frame, targeted }), publicFieldFollowupValue(c, this.enemyUsed) / 2,
        proactive && c.code === C.albaZoa && ours ? 105 : 0);
    };
    const fullRitualHand = has(hand, C.albaZoa);
    const albaInGrave = has(grave, C.albaZoa);
    const hasCalamity = has(ownAccess, C.calamity);
    const hasMacabre = has(ownAccess, C.macabre);
    const calamityMaterial = (c: Card) => c.controller === 0 && c.location === EXTRA && level(c) === 12 && Boolean(type(c) & 1);
    const graveMaterial = (c: Card) => c.controller === 0 && c.location === GRAVE && Boolean(type(c) & (FUSION | SYNCHRO)) && level(c) > 0;
    const graveLevels = grave.filter(graveMaterial).reduce((sum, c) => sum + level(c), 0);
    const reservedLulu = (c: Card) => c.code === C.luluwalilith && !ritualOnField && count(extra, C.luluwalilith) <= 1 &&
      (hasCalamity || has(deck, C.calamity)) && (fullRitualHand || has(deck, C.albaZoa)) && !(hasMacabre && graveLevels >= 12);
    const graveCost = (c: Card) => {
      if (type(c) & LINK) return c.code === C.linguriboh ? 13 : 2;
      if (c.code === C.luluwalilith || c.code === C.titaniklad)
        return (this.sentThisTurn.has(c.code) && unused(c.code, c.code === C.luluwalilith ? 1 : 0) ? 90 : 16) +
          Number(c.code === C.luluwalilith) * 12;
      if (c.code === C.granguignol && unused(c.code, 1)) return 46;
      if (c.code === C.omega && unused(C.omega, 2)) return 51;
      return c.code === C.herald ? 9 : 12;
    };
    const keepCard = (c: Card) => {
      const duplicate = count(hand, c.code) > 1 ? 30 : 0;
      if (this.invokedBuild) {
        if (c.code === C.aleister) return (c.location === MONSTER ? 55 : 133) - duplicate;
        if (c.code === C.invocation) return 122 - duplicate * 2;
        if (c.code === C.mechaba && c.location === MONSTER) return 152;
        if (c.code === C.meltdown || c.code === C.terraforming) {
          const supplied = has(hand, C.aleister) || has(field, C.aleister);
          return c.location === SPELL && face(c) ? 88 : (supplied ? 40 : 105) - duplicate;
        }
      }
      if (this.divinerBuild && c.code === C.diviner) return (c.location === HAND && !this.normalUsed ? 102 : 39) - duplicate;
      if (this.divinerBuild && (c.code === C.nibiru || c.code === C.veiler) && c.location === HAND)
        return (unused(c.code) ? 75 : 36) - duplicate;
      if (c.location === GRAVE) return graveCost(c);
      if (c.code === C.iblee) return (c.location === MONSTER ? 2 : canStartIblee ? 96 : 38) - duplicate;
      if (c.code === C.albaZoa) return 180 - duplicate;
      if (c.code === C.calamity || c.code === C.macabre) return (ritualOnField ? 55 : 122) - duplicate;
      if (c.code === C.ecclesia) return (c.location === MONSTER && !unused(C.ecclesia, 1) ?
        (has(hand, C.fleurdelis) || field.length === 1 ? 85 : 56) : 100) - duplicate;
      if (c.code === C.matrix) return (c.location === SPELL && face(c) && ritualOnField ? 115 : !unused(C.matrix) ? 18 : 90) - duplicate;
      if (c.code === C.fleurdelis || c.code === C.iris || c.code === C.maximus) return (c.location === MONSTER ?
        32 + atk(c) / 130 : 72) - duplicate;
      if (c.code === C.nadir) return (unused(C.nadir) ? 105 : 20) - duplicate;
      if (c.code === C.wanted) return (unused(C.wanted) && !has(hand, C.diabellstar) ? 77 : 8) - duplicate;
      if (c.code === C.rciela && c.location === HAND && !has(backrow, C.rciela)) return has(deck, C.rciela) ? 16 : 55;
      if (quickSet.has(c.code) || handTraps.has(c.code)) return (unused(c.code) ? 67 : 30) - duplicate;
      return (c.location === MONSTER && face(c) ? 20 + atk(c) / 115 : 18) - duplicate;
    };
    const ritualMaterial = (c: Card, macabre: boolean, ritual?: Card) => c.controller === 0 && level(c) > 0 &&
      (c.location === HAND && (c.code !== C.albaZoa || ritual && !same(c, ritual)) ||
        c.location === MONSTER || macabre && graveMaterial(c));
    const ritualGroup = (pool: Card[], fixed: Card[], macabre: boolean, ritual?: Card, min = 1, max = 12) => {
      if (!fixed.every(c => ritualMaterial(c, macabre, ritual))) return;
      const entry = (c: Card, index: number): WeightedCard => ({
        index, values: [level(c)], cost: ritualMaterial(c, macabre, ritual) ? keepCard(c) + (c.location === GRAVE ? 0 : 60) : Infinity,
        freesZone: c.location === MONSTER && (c.sequence ?? 0) < 5,
      });
      return materialGroup(pool.map(entry), fixed.map(c => entry(c, -1)), 12, Math.max(0, min - fixed.length),
        max - fixed.length, macabre, !freeMonsterZone);
    };
    const ritualPool = [...grave, ...hand, ...ownMonsters];
    const ritualInHand = hand.find(c => c.code === C.albaZoa);
    const macabreTarget = grave.find(c => c.code === C.albaZoa) ?? ritualInHand;
    const exactTributes = Boolean(ritualGroup(ritualPool, [], false, ritualInHand));
    const calamityFuel = freeMonsterZone && extra.some(calamityMaterial) || exactTributes;
    const macabreGroup = ritualGroup(ritualPool, [], true, macabreTarget);
    const macabreFuel = Boolean(macabreGroup);
    const expensiveMacabre = (macabreGroup?.indices.filter(i => ritualPool[i].location !== GRAVE).length ?? 0) >= 2;
    const calamityReady = fullRitualHand && calamityFuel;
    const macabreReady = Boolean(macabreTarget && macabreFuel);
    const missingRitual = (c: Card) => {
      if (!ritualCards.has(c.code)) return -Infinity;
      if (healthyAlba) return 12;
      const alba = fullRitualHand || this.matrixFirst === C.albaZoa;
      const calamity = hasCalamity || this.matrixFirst === C.calamity;
      const macabre = hasMacabre || this.matrixFirst === C.macabre;
      if (c.code === C.albaZoa) {
        if (alba || albaInGrave && macabre && macabreFuel) return 12;
        return calamity && calamityFuel || macabre && macabreFuel ? 370 : 236;
      }
      if (alba && calamity && calamityFuel || (alba || albaInGrave) && macabre && macabreFuel && !expensiveMacabre) return 14;
      if (c.code === C.calamity) return calamity ? 18 : calamityFuel ? (alba ? 368 : 210) : 46;
      return macabre ? 20 : macabreFuel ? (albaInGrave ? 375 : alba ? 360 : 192) : 85;
    };
    const needsRitual = deck.some(c => missingRitual(c) > 60);
    const divinerFairy = (c: Card) => Boolean((c.race ?? (c.code === C.herald || c.code === C.ntss ? FAIRY : 0)) & FAIRY);
    const divinerRecruit = (c: Card) => c.controller === 0 && [HAND, DECK].includes(c.location) &&
      c.code !== C.diviner && divinerFairy(c) && level(c) > 0 && level(c) <= 2;
    const searchValue = (c: Card, exclude?: number) => {
      const duplicate = count(ownAccess, c.code) + Number(c.code === exclude && !has(hand, c.code));
      const missing = missingRitual(c);
      if (missing > 70 && !duplicate) return missing;
      switch (c.code) {
        case C.matrix: {
          const cheaperRitual = enemies.length && !hasCalamity && calamityFuel && has(deck, C.calamity) && hasMacabre &&
            expensiveMacabre && (fullRitualHand || has(deck, C.albaZoa));
          const doubleSearch = enemies.length && !fullRitualHand && !hasCalamity && !hasMacabre;
          return (needsRitual && unused(C.matrix) ? cheaperRitual ? 395 : doubleSearch ? 325 : 211 :
            ritualOnField ? 117 : 49) - 70 * duplicate;
        }
        case C.ecclesia: return (unused(C.ecclesia, 1) && (extraBody || ours && !this.normalUsed) ? 231 : 106) - 92 * duplicate;
        case C.maximus: return (unused(C.maximus) && (grave.some(x => type(x) & EXTRA_TYPES) || linkPending) ? 215 : 96) - 100 * duplicate;
        case C.fleurdelis: return (dogmatikaOnField && extraBody ? 224 : 146) - 80 * duplicate;
        case C.punishment: return (extra.some(x => atk(x) >= 1500) ? 172 : 65) - 75 * duplicate;
        default: return Number.isFinite(missing) ? missing - duplicate * 20 : c.code === ALBAZ ? 84 : -Infinity;
      }
    };
    const nadirTargets = [...deck, ...grave].filter(c => dogmatikaMonsters.has(c.code) || c.code === ALBAZ);
    const luluTarget = (c: Card) => c.controller === 0 && [HAND, DECK].includes(c.location) && c.code !== C.albaZoa &&
      (c.attribute ?? 0) === LIGHT && (c.race ?? 0) === SPELLCASTER && atk(c) === def(c) && Boolean(type(c) & 1);
    const summonValue = (c: Card) => {
      if (!(type(c) & 1) || c.code === C.iblee || c.code === C.albaZoa) return -Infinity;
      if (c.code === C.ecclesia && unused(C.ecclesia, 1) && !this.drawLocked) return 285;
      if (c.code === C.fleurdelis) return (dogmatikaOnField && extraBody && !has(hand, C.fleurdelis) ? 209 : 165) +
        Number(canAttack) * 20 - (!ours && c.location === HAND ? 60 : 0);
      if (c.code === C.luluwalilith) return 215;
      if (c.code === C.iris) return 185;
      if (c.code === C.maximus) return 120 + Number(ours && unused(C.maximus, 1)) * 50;
      return 60 + atk(c) / 100;
    };
    const sendValue = (c: Card, avoid?: Card) => {
      if (c.controller !== 0 || c.location !== EXTRA) return -Infinity;
      const destruction = Math.max(0, ...enemy.filter(t => !avoid || !same(t, avoid)).map(ntssTarget));
      switch (c.code) {
        case C.ntss: return destruction > 0 && !this.named.active(C.ntss, turn) ? 228 + destruction / 3 : 13;
        case C.herald: return this.drawLocked || this.named.active(C.herald, turn) ? 18 : needsRitual ? 280 : 92;
        case C.garura: return !this.drawLocked && unused(C.garura) && deck.length ? 176 : 43;
        case C.titaniklad: return unused(C.titaniklad) && !this.sentThisTurn.has(C.titaniklad) &&
          deck.some(x => (dogmatikaMonsters.has(x.code) && x.code !== C.albaZoa || x.code === ALBAZ)) ?
          (dogmatikaOnField && has(hand, C.fleurdelis) ? 158 : 190) : 53;
        case C.granguignol: return unused(C.granguignol, 1) && !has(grave, C.granguignol) &&
          (deck.some(x => dogmatikaMonsters.has(x.code) && x.code !== C.albaZoa) || !extraLocked && extraNames.has(C.luluwalilith)) ? 151 : 46;
        case C.luluwalilith: return (unused(C.luluwalilith, 1) && !this.sentThisTurn.has(C.luluwalilith) &&
          [...deck, ...hand].some(luluTarget) ? 202 : 56) - Number(reservedLulu(c)) * 220;
        case C.omega: return unused(C.omega, 2) ? 122 : 49;
        case C.typhon: return -47;
        default: return (type(c) & LINK) ? 1 : 0;
      }
    };
    const divinerSendValue = (c: Card) => {
      if (c.controller !== 0 || ![DECK, EXTRA].includes(c.location) || !divinerFairy(c)) return -Infinity;
      if (c.code === C.herald) {
        if (this.drawLocked || this.named.active(C.herald, turn)) return 5;
        const ritual = Math.max(0, ...deck.map(missingRitual));
        return ritual > 300 ? 440 : ritual > 60 ? 325 : ritual > 0 ? 145 : 10;
      }
      if (c.code === C.ntss) {
        const removal = Math.max(0, ...enemy.map(ntssTarget));
        return removal > 0 && !this.named.active(C.ntss, turn) ? 230 + removal : 5;
      }
      return c.location === EXTRA ? 36 + Math.max(0, sendValue(c)) / 4 : -keepCard(c);
    };
    const divinerDump = this.divinerBuild && unused(C.diviner) ?
      Math.max(-Infinity, ...[...deck, ...extra].map(divinerSendValue)) : -Infinity;
    const divinerNormalScore = divinerDump >= 100 ? (divinerDump >= 400 ? 1335 : 1285) :
      maximusNeedsMaterial && divinerDump > -Infinity || needsExtraBody && almirajAvailable && gardnaAvailable ? 1100 : -1;
    const nadirSend = (c: Card) => {
      const candidates = nadirTargets.filter(t => atk(t) <= atk(c));
      if (!candidates.length) return -Infinity;
      const target = Math.max(...candidates.map(t => searchValue(t) + Number(t.code === C.maximus && !grave.some(g => type(g) & EXTRA_TYPES)) * 90));
      return sendValue(c) + target * 0.6;
    };
    const summonRoute = ownAccess.some(c => c.code === C.calamity && calamityReady || c.code === C.macabre && macabreReady);
    const otherRitualMaterial = divinerAlmiraj ? ritualPool.filter(c => !divinerMaterial(c)) : ritualPool;
    const divinerLinkUseful = ours && main && !extraLocked && !this.summonsLocked && divinerAlmiraj && (!summonRoute ||
      hasCalamity && calamityReady && (freeMonsterZone && extra.some(calamityMaterial) ||
        Boolean(ritualGroup(otherRitualMaterial, [], false, ritualInHand))) ||
      hasMacabre && macabreReady && Boolean(ritualGroup(otherRitualMaterial, [], true, macabreTarget)));
    const bestDumpPair = (offered: Card[], already: Card[] = []) => {
      let best: { indices: number[]; score: number; completesRitual: boolean } | undefined;
      const consider = (pair: Card[], indices: number[]) => {
        if (pair[0].code === pair[1].code || pair.some(c => c.controller !== 0 || c.location !== EXTRA)) return;
        const newMaterials = pair.map(c => ({ ...c, location: GRAVE }));
        const enoughMacabre = macabreFuel || freeMonsterZone &&
          graveLevels + newMaterials.filter(graveMaterial).reduce((total, c) => total + level(c), 0) >= 12 ||
          Boolean((hasMacabre || has(deck, C.macabre)) && !healthyAlba && !summonRoute &&
            ritualGroup([...ritualPool, ...newMaterials], [], true, macabreTarget));
        const remainingCalamity = freeMonsterZone && extra.some(c => calamityMaterial(c) && !pair.some(x => same(c, x))) ||
          exactTributes;
        const heraldSearch = has(pair, C.herald) && !this.drawLocked && !this.named.active(C.herald, turn);
        const albaAccess = fullRitualHand || heraldSearch && has(deck, C.albaZoa);
        const completesRitual = !healthyAlba && !summonRoute && (
          albaAccess && remainingCalamity && (hasCalamity || heraldSearch && fullRitualHand && has(deck, C.calamity)) ||
          (albaAccess || albaInGrave) && enoughMacabre &&
            (hasMacabre || heraldSearch && Boolean(macabreTarget) && has(deck, C.macabre)));
        const score = pair.reduce((sum, c) => sum + sendValue(c), 0) +
          Number(completesRitual) * 350 + Number(hasMacabre && !healthyAlba && !macabreReady && enoughMacabre) * 85;
        if (!best || score > best.score) best = { indices, score, completesRitual };
      };
      if (already.length === 1) offered.forEach((c, i) => consider([already[0], c], [i]));
      else if (!already.length) offered.forEach((c, i) => {
        for (let j = i + 1; j < offered.length; j++) consider([c, offered[j]], [i, j]);
      });
      return best;
    };

    const vulnerable = (c: Card, effect = opposing) => {
      if (!effect) return false;
      if (healthyAlba && dogmatikaMonsters.has(c.code) &&
        ((printed[effect.card]?.type ?? 0) & EXTRA_TYPES ||
          cards.some(x => currentThreat(x, effect) && (type(x) & EXTRA_TYPES)))) return false;
      return effect.targets?.some(t => slot(t) === slot(c)) ||
        (c.location === SPELL ? publicEffectClearsBackrow(effect) : publicEffectClearsBoard(effect));
    };
    const namedAnswer = (c: Card, links: PublicEffect[]) => {
      const target = opponent(links);
      if (!target || publicProtocolProtection(target, frame)) return;
      const current = { ...frame, chains: links };
      const protectedEffects = this.invokedBuild || this.divinerBuild ? new Set([
        ...starters, ...(this.invokedBuild ? invokedStarters : []), ...(this.divinerBuild ? [C.diviner] : []),
      ]) : starters;
      const protect = namedStarterProtection(c, current, protectedEffects, () => true);
      if (isDrawTax(target.card) && !frame.plannedSpecialSummons) return;
      const tax = frame.plannedSpecialSummons || target.card === DRAW_HAND_TRAPS.droll ?
        drawInterruptionCounterTarget(c, current) : undefined;
      if (c.code === C.called) {
        return protect ?? tax ?? calledEffectTarget(c, current) ?? calledRevivalTarget(c, current) ??
          (target.location === GRAVE && effectPriority(target) >= 100 &&
            cards.some(x => x.controller === 1 && x.location === GRAVE && x.code === target.card && (type(x) & 1)) &&
            !links.some(x => x.owner === 0 && !x.disabled && x.card === target.card) ? target.card : undefined);
      }
      if (c.code !== C.crossout || !has(deck, target.card) || links.some(e => e.owner === 0 && !e.disabled && e.card === target.card)) return;
      if (protect || tax || effectPriority(target) >= 85 ||
          (dogmatikaCards.has(target.card) && (target.card !== C.matrix || target.effect === 2)) ||
          target.card === C.nadir || target.card === C.rciela) return target.card;
    };
    const accessibleFleurNegates = () => field.some(c => dogmatikaMonsters.has(c.code)) &&
      enemies.some(c => tryNegate(c, false) >= 80);
    const punishmentDump = (c: Card, victim: Card) => {
      if (atk(c) < atk(victim)) return -Infinity;
      const score = sendValue(c, victim);
      return c.code === C.ntss && score > 100 ? score + 80 : score;
    };
    const punishmentValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER || !face(c)) return -Infinity;
      const dump = Math.max(-Infinity, ...extra.map(x => punishmentDump(x, c)));
      const target = removal(c);
      if (dump === -Infinity || target <= 0) return -Infinity;
      return target + dump / 5 + removalWindow(c) / 2 + (lastAttack && same(c, lastAttack) ? 45 : 0);
    };
    const protectiveRciela = (c: Card) => {
      const relevant = source === C.rciela && top?.owner === 0 ? opponent(chain.slice(0, -1)) : opposing;
      if (!relevant || !vulnerable(c, relevant)) return false;
      const knownType = printed[relevant.card]?.type ?? cards.find(x => x.code === relevant.card && x.controller === 1)?.type;
      if (!(knownType === undefined ? relevant.location === MONSTER : knownType & 1)) return false;
      return publicEffectClearsBoard(relevant) || publicEffectThreatensFieldTarget(relevant) ||
        publicEffectOnlyNegatesFieldTargets(relevant) || relevant.targets?.some(t => slot(t) === slot(c)) === true;
    };
    const rcielaBattles = (c: Card) => {
      if (!lastAttack) return false;
      if (lastAttack.controller === 1) {
        const threatened = battleDefender ? attackOrDefense(battleDefender) : 0;
        return atk(lastAttack) > threatened && (atk(lastAttack) - atk(c) <= threatened ||
          !battleDefender && atk(lastAttack) >= lp[0] && atk(lastAttack) - atk(c) < lp[0]);
      }
      return battleDefender?.controller === 1 && atk(battleDefender) > 0 &&
        (atk(battleDefender) <= atk(c) || (battleDefender.position ?? 1) & 1 &&
          atk(lastAttack) <= atk(battleDefender) && atk(lastAttack) > atk(battleDefender) - atk(c));
    };
    const valuableRcielaVictim = (c: Card) => c.code !== C.iblee && atk(c) > 0 &&
      (atk(c) >= 2300 || live(c) && lower.some(e => !e.disabled && currentThreat(c, e) && effectPriority(e) >= 95));
    const rcielaValue = (c: Card) => {
      if (!spellcasterSeven(c)) return -Infinity;
      const protect = protectiveRciela(c);
      const flipBattle = battlePhase && rcielaBattles(c);
      const victims = enemies.filter(t => face(t) && atk(t) > 0 && atk(t) <= atk(c) && removal(t, 'destroy', false) > 0);
      const usefulWipe = (main || battlePhase) && victims.some(valuableRcielaVictim);
      if (!protect && !flipBattle && !usefulWipe) return -Infinity;
      const wipe = victims
        .reduce((value, t) => {
          const target = removal(t, 'destroy', false);
          return value + target + (atk(t) >= 2800 ? 32 : 0);
        }, 0);
      return wipe + (protect ? keepCard(c) + 65 : 0) + (flipBattle ? 135 : 0) - keepCard(c) * 0.62;
    };
    const omegaValue = (c: Card) => {
      if (c.location !== GRAVE || c.code === C.omega && c.controller === 0) return -Infinity;
      if (c.controller === 1) return publicGraveRemovalValue(c, frame);
      if (!healthyAlba && !summonRoute && !has(deck, c.code) && !has(ownAccess, c.code) &&
        (has(hand, C.matrix) && unused(C.matrix) || (has(hand, C.ecclesia) && unused(C.ecclesia, 1))) &&
        (c.code === C.macabre && macabreReady || c.code === C.calamity && calamityReady)) return 270;
      if (c.code === C.luluwalilith && !extraNames.has(c.code) && reservedLulu(c)) return 210;
      if (c.code === C.ntss || c.code === C.garura || c.code === C.luluwalilith || c.code === C.nadir ||
        c.code === C.herald || c.code === C.titaniklad || c.code === C.granguignol) {
        const available = count(type(c) & EXTRA_TYPES ? extra : deck, c.code);
        return 115 - available * 31 - (hasMacabre && graveLevels - level(c) < 12 ? 45 : 0) - graveCost(c) / 3;
      }
      if (dogmatikaCards.has(c.code)) return 67 - count(deck, c.code) * 25 - Number(c.code === C.albaZoa && hasMacabre) * 100;
      return 0;
    };
    const maxBanish = (c: Card) => {
      if (c.controller !== 0 || c.location !== GRAVE || !(type(c) & EXTRA_TYPES)) return -Infinity;
      return 130 - graveCost(c) - (hasMacabre && graveMaterial(c) && graveLevels - level(c) < 12 ? 45 : 0);
    };
    const betterEnemyExtra = (c: Card, offered: Card[]) => {
      const unlocksIblee = has(enemies, C.iblee) && ((type(c) & LINK) &&
        (c.level === undefined || c.level <= enemies.length) || [C.linguriboh, C.almiraj, 41999284].some(id => id === c.code));
      const known = opponentExtraPriority[c.code] ?? 70 + atk(c) / 100;
      const graveReward = publicGraveRemovalValue({ ...c, location: GRAVE }, frame);
      const ntssCanHurt = own.some(x => [MONSTER, SPELL].includes(x.location) &&
        !(healthyAlba && x.location === MONSTER && face(x) && dogmatikaMonsters.has(x.code)));
      const liveReward = extraGravePayoffs.has(c.code) && !this.named.active(c.code, turn) &&
        (c.code !== C.ntss || ntssCanHurt) && (c.code !== C.garura || !this.enemyUsed.has(`${C.garura}:0`));
      return known + Number(unlocksIblee) * 145 - (count(offered, c.code) - 1) * 30 -
        (liveReward ? c.code === C.ntss ? 155 : 105 : 0) - Math.max(0, graveReward - 70) / 4;
    };
    const irisModesOffered = new Set<number>(this.latestEnemySummons.map(c =>
      c.from === HAND ? 2 : c.from === DECK ? 3 : c.from === EXTRA ? 4 : 0).filter(Boolean));
    const irisModes = (kind: number) => {
      if (kind === 2) return canExtend ? Math.max(-Infinity, ...hand.map(c => summonValue(c))) - 42 : -Infinity;
      if (kind === 3) return this.drawLocked || deck.length < 2 ? -Infinity : 222;
      if (kind === 4) {
        const summoned = this.latestEnemySummons.filter(c => c.from === EXTRA);
        return 90 + Math.max(0, ...enemies.filter(c => !summoned.length || summoned.some(x => same(x, c))).map(c => {
          const value = removal(c, 'destroy', false);
          return value > 0 ? value + (atk(c) >= 2900 ? 55 : 0) : 0;
        }));
      }
      return -Infinity;
    };
    const canPlayInvoked = this.invokedBuild && ours && main && !extraLocked && !this.summonsLocked && !ibleeLocked;
    const haveInvocation = has(ownAccess, C.invocation);
    const invocationInDeck = !this.drawLocked && has(deck, C.invocation);
    const aleisterInDeck = !this.drawLocked && has(deck, C.aleister);
    const recoverAleister = this.invokedBuild && !this.drawLocked && unused(C.invocation, 1) &&
      own.some(c => c.location === BANISHED && face(c) && c.code === C.aleister);
    const fusionMaterial = (c: Card) => Boolean(type(c) & 1) && (c.location === GRAVE ||
      c.controller === 0 && (c.location === HAND || c.location === MONSTER));
    const materialAttribute = (c: Card) => c.attribute ?? invokedAttribute[c.code] ?? 0;
    const fusionPool = this.invokedBuild ? cards.filter(fusionMaterial) : [];
    const extraInvoked = this.invokedBuild ? extra.filter(c => invokedMaterials[c.code]) : [];
    const artemisAvailable = this.invokedBuild && has(extra, C.artemis) && !this.used.has(`${C.artemis}:summon`);
    const alternateLightLink = almirajAvailable && gardnaAvailable;
    const hasLightLink = artemisAvailable || alternateLightLink;
    const artemisMaterial = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
      level(c) > 0 && level(c) <= 4 && Boolean((c.race ?? 0) & SPELLCASTER);
    const fieldAleister = field.find(c => c.code === C.aleister);
    const invokedAlmiraj = canPlayInvoked && !tax(EXTRA) && alternateLightLink && haveInvocation && fieldAleister &&
      atk(fieldAleister) <= 1000 && normallySummoned(fieldAleister) && has(extraInvoked, C.mechaba) &&
      (!artemisAvailable || maximusNeedsMaterial);
    const invokedArtemis = canPlayInvoked && !tax(EXTRA) && artemisAvailable && fieldAleister && artemisMaterial(fieldAleister) &&
      ((haveInvocation || grave.some(c => c.code === C.invocation) && recoverAleister) && has(extraInvoked, C.mechaba) || needsExtraBody);

    const fusionCost = (c: Card) => {
      if (c.code === C.aleister) {
        if (c.controller === 1) return publicGraveRemovalValue(c, frame) > 80 ? -80 : -10;
        if (c.location === GRAVE) return -120;
        if (c.location === MONSTER) return -30;
        return 62;
      }
      if (c.controller === 1) return -85 - Math.max(0, publicGraveRemovalValue(c, frame)) / 2;
      if (c.location === GRAVE) return type(c) & LINK ? -80 :
        -60 + graveCost(c) + (hasMacabre && graveMaterial(c) && graveLevels - level(c) < 12 ? 55 : 0);
      if (c.location === MONSTER && (c.code === C.artemis || c.code === C.gardna)) return -25;
      return keepCard(c) + (c.location === MONSTER ? 38 : 12);
    };
    const validFusionPair = (fusion: number, a: Card, b: Card) => !same(a, b) && fusionMaterial(a) && fusionMaterial(b) &&
      (a.code === C.aleister && materialAttribute(b) === invokedMaterials[fusion] ||
        b.code === C.aleister && materialAttribute(a) === invokedMaterials[fusion]) &&
      (freeMonsterZone || [a, b].some(c => c.controller === 0 && c.location === MONSTER && (c.sequence ?? 0) < 5));
    const bestFusionPair = (fusion: number, candidates: Card[], selected: Card[] = []) => {
      let best: { indices: number[]; cost: number } | undefined;
      const consider = (a: Card, b: Card, indices: number[]) => {
        if (!validFusionPair(fusion, a, b)) return;
        const cost = fusionCost(a) + fusionCost(b);
        if (!best || cost < best.cost) best = { indices, cost };
      };
      if (selected.length === 1) candidates.forEach((c, i) => consider(selected[0], c, [i]));
      if (!selected.length) candidates.forEach((c, i) => {
        for (let j = i + 1; j < candidates.length; j++) consider(c, candidates[j], [i, j]);
      });
      return best;
    };
    const fusionPreference = (c: Card) => {
      const pair = bestFusionPair(c.code, fusionPool);
      if (!pair || c.controller !== 0 || c.location !== EXTRA || !invokedMaterials[c.code]) return -Infinity;
      const body = c.code === C.mechaba ? 330 - (has(field, C.mechaba) ? 95 : 0) : 108;
      return body - pair.cost;
    };
    const plannedFusion = canPlayInvoked && haveInvocation &&
      extraInvoked.some(c => affordable(EXTRA, c.code === C.mechaba && !has(field, C.mechaba) ? 1 : 0) && fusionPreference(c) > 0);
    const canStartAleister = canPlayInvoked && !this.normalUsed && freeMonsterZone && extraInvoked.length > 0 &&
      (haveInvocation || invocationInDeck) && (
        has(extraInvoked, C.mechaba) && (hasLightLink || fusionPool.some(x => materialAttribute(x) === LIGHT)) ||
        has(extraInvoked, C.magellanica) && fusionPool.some(x => materialAttribute(x) === EARTH));
    const prepareAleister = this.invokedBuild && ours && main && !this.summonsLocked && aleisterInDeck &&
      !has(hand, C.aleister) && !recoverAleister && (canStartAleister || extraLocked || this.normalUsed);
    const needsSpellCost = (code: number) => field.some(x => x.code === C.mechaba && live(x)) &&
      !hand.some(x => x.code !== code && (type(x) & 7) === 2);
    const canActivateMeltdown = unused(C.meltdown) &&
      (prepareAleister && (!extraLocked || !needsSpellCost(C.meltdown)) || canPlayInvoked &&
        (canStartAleister && has(hand, C.aleister) || plannedFusion || invokedArtemis || invokedAlmiraj) &&
          !backrow.some(c => c.code === C.meltdown && live(c)));
    const canTerraform = prepareAleister && (!extraLocked || !needsSpellCost(C.terraforming)) &&
      !has(ownAccess, C.meltdown) && has(deck, C.meltdown) && unused(C.meltdown);
    const knownEffectType = (e: PublicEffect) => {
      const c = cards.find(c => currentThreat(c, e)) ?? cards.find(c => c.controller === e.owner && c.code === e.card);
      const category = c ? type(c) & 7 : (printed[e.card]?.type ?? 0) & 7;
      return category || (e.location === MONSTER || e.location === HAND ? 1 : 0);
    };
    const mechabaCategory = (e: PublicEffect | undefined) => {
      const category = e ? knownEffectType(e) : 0;
      return category === 1 || category === 2 || category === 4 ? category : 0;
    };
    const mechabaDiscardCost = (c: Card) => {
      const soleRitualStarter = !healthyAlba && count(hand, c.code) === 1 &&
        (c.code === C.matrix && needsRitual && unused(C.matrix) ||
          c.code === C.maximus && hasExtraInGrave && bestDumpPair(extra)?.completesRitual);
      return soleRitualStarter ? 122 : keepCard(c);
    };
    const mechabaScore = (c: Card) => {
      if (!opposing || !unusedCopy(c, 0) || publicProtocolProtection(opposing, frame) ||
        publicActivationNegationProtected(opposing, frame) || opposing.card === C.invocation &&
          enemy.some(x => x.code === C.meltdown && live(x))) return -1;
      const category = mechabaCategory(opposing);
      if (!category) return -1;
      const cost = Math.min(Infinity, ...hand.filter(x => (type(x) & 7) === category).map(mechabaDiscardCost));
      const emergency = publicEffectClearsBoard(opposing) || publicEffectClearsBackrow(opposing) && backrow.length >= 2 ||
        publicEffectUsesOpponentFieldMaterials(opposing) && field.some(x => keepCard(x) >= 120) ||
        field.some(x => keepCard(x) >= 120 && vulnerable(x, opposing) &&
          (publicEffectThreatensFieldTarget(opposing) || publicEffectOnlyNegatesFieldTargets(opposing)));
      if (oppAlreadyCountered(opposing) || isDrawTax(opposing.card) && !frame.plannedSpecialSummons || !Number.isFinite(cost) ||
        cost > 95 && !emergency) return -1;
      const archetypeThreat = (invokedStarters.has(opposing.card) ||
        [C.nadir, C.calamity, C.macabre, C.punishment, C.diviner].some(code => code === opposing.card)) ? 103 : 0;
      const threat = Math.max(effectPriority(opposing), archetypeThreat);
      return emergency ? 1710 - cost / 8 : threat >= 85 ? 1530 + threat - cost / 2 : -1;
    };
    const oppAlreadyCountered = (effect: PublicEffect) => chain.some(link => !link.disabled && link.owner === 0 &&
      (link.card === C.imperm || link.card === C.veiler) && link.targets?.some(t => t.controller === 1 &&
        t.location === effect.location && t.sequence === effect.sequence));
    const aleisterBoostValue = (c: Card) => {
      if (c.controller !== 0 || c.location !== MONSTER || !face(c) || !(type(c) & FUSION) || !lastAttack || !battlePhase) return -Infinity;
      const attacking = lastAttack.controller === 0 && same(c, lastAttack);
      const defending = lastAttack.controller === 1 && battleDefender && same(c, battleDefender);
      if (!attacking && !defending) return -Infinity;
      const power = attackOrDefense(c), other = attacking ? battleDefender : lastAttack;
      if (!other) return power < lp[1] && power + 1000 >= lp[1] ? 420 : -1;
      const rival = attackOrDefense(other);
      if (attacking && publicBattleAttackValue({ ...c, attack: atk(c) + 1000 }, other, frame) <= 0) return -1;
      if (attacking && ((other.position ?? 0) & 1) && power < rival + lp[1] && power + 1000 >= rival + lp[1]) return 420;
      if (power <= rival && power + 1000 > rival) return 240 + publicFieldRemovalValue(other, this.enemyUsed, frame) / 4;
      return defending && lp[0] <= rival - power && lp[0] > rival - power - 1000 ? 370 : -1;
    };
    const sortPriority = (c: Card) => {
      if (c.code === C.herald) return 80;
      if (c.code === C.garura) return 55;
      if (c.code === C.ntss) return 40;
      if (c.code === C.iblee && c.location === GRAVE) return 10;
      return 30;
    };
    const linkScore = (c: Card) => {
      if (c.location !== EXTRA || extraLocked || this.summonsLocked || tax(EXTRA)) return -Infinity;
      if (c.code === C.artemis) return invokedArtemis ? 1420 : -1;
      if (c.code === C.linguriboh) return field.some(x => x.code === C.iblee) ?
        (maximusNeedsMaterial && almirajAvailable && gardnaAvailable ? 1290 : 1380) : -1;
      if (c.code === C.almiraj) return invokedAlmiraj ? 1440 : canUseAlmiraj || divinerLinkUseful ? 1320 : -1;
      if (c.code === C.gardna) return canUseGardna ? 1370 : -1;
      return -Infinity;
    };
    const typhonPermission = Math.max(this.enemyExtraThisTurn, this.enemyExtraLastTurn) >= 2;
    const typhonThreat = Math.max(0, ...enemies.filter(c => c.code !== C.iblee).map(c => removal(c, 'return', false) +
      (face(c) && attackOrDefense(c) >= 2800 ? 85 + attackOrDefense(c) / 100 : 0)));
    const typhonScore = () => {
      if (extraLocked || this.summonsLocked || ibleeLocked || !field.length || typhonThreat < 110) return -1;
      const naturalXyz = field.filter(c => level(c) === 12).length >= 2;
      if (!typhonPermission && !naturalXyz) return -1;
      if (summonRoute && !ritualOnField || ritualOnField && typhonThreat < 200) return -1;
      return 1030 + typhonThreat / 10;
    };
    const almirajMaterials = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) && atk(c) <= 1000 &&
      (this.normalBody ? same(c, this.normalBody) : true);
    const diabellstarCost = (c: Card) => c.controller === 0 && [HAND, MONSTER, SPELL].includes(c.location) &&
      (freeMonsterZone || c.location === MONSTER && (c.sequence ?? 0) < 5) &&
      c.code !== C.diabellstar && c.code !== C.albaZoa && c.code !== C.linguriboh && c.code !== C.gardna ? -keepCard(c) : -Infinity;
    const diabellstarPayable = own.some(c => diabellstarCost(c) >= -85);
    const canSummonDiabellstar = !this.summonsLocked && !ibleeLocked && diabellstarPayable;
    const hasWitchAccess = has(hand, C.diabellstar) || !this.drawLocked && has(hand, C.wanted) &&
      [...deck, ...grave].some(c => c.code === C.diabellstar);
    const invokedStarterAvailable = canStartAleister && (has(hand, C.aleister) ||
      canActivateMeltdown && has(ownAccess, C.meltdown) || canTerraform && has(ownAccess, C.terraforming));
    const invokedPending = plannedFusion || invokedStarterAvailable || invokedArtemis || invokedAlmiraj ||
      canPlayInvoked && recoverAleister && has(grave, C.invocation);
    const divinerExtension = this.divinerBuild && ours && !this.normalUsed && freeMonsterZone && !this.summonsLocked &&
      !ibleeLocked && has(hand, C.diviner) && divinerNormalScore > 0 &&
      (divinerDump >= 400 || !extraLocked && alternateLightLink && needsExtraBody);
    frame.plannedSpecialSummons = Boolean(invokedStarterAvailable || plannedFusion || invokedArtemis || invokedAlmiraj) ||
      linkPending || divinerLinkUseful || divinerExtension || !this.summonsLocked && !ibleeLocked && (summonRoute ||
      canSummonDiabellstar && hasWitchAccess ||
      canExtend && (maximusNeedsMaterial && has(hand, C.nadir) || hasExtraInGrave && has(hand, C.maximus) ||
        extraBody && has(hand, C.ecclesia) && unused(C.ecclesia)));
    const readyToAttack = (c: Card) => Boolean((c.position ?? 1) & 1) && !this.attacked.has(slot(c));
    const directDamage = field.filter(readyToAttack).reduce((sum, c) => sum + atk(c), 0);
    const canWinWithSecondRitual = canAttack && phase === MAIN1 && !enemies.length && !enemy.some(c => c.location === SPELL) &&
      freeMonsterZone && graveLevels >= 12 && field.some(c => c.code === C.albaZoa && (c.position ?? 1) & 1) &&
      directDamage < lp[1] && directDamage + 4000 >= lp[1];
    const nextLock = (code: number, loc: number) => code === C.nadir || code === C.calamity || code === C.punishment ||
      (code === C.ecclesia || code === C.maximus) && loc === MONSTER;
    const offeredLinkLine = p.opcode !== 11 ? linkPending || divinerLinkUseful || invokedPending : (p.choices ?? []).some(o => {
      if (!o.card) return false;
      const c = detail(o.card);
      if (o.label === '特殊召唤') return (mainLinks.has(c.code) || c.code === C.artemis) && linkScore(c) > 900 ||
        c.code === C.typhon && typhonScore() > 0;
      if (o.label === '通常召唤') return c.code === C.iblee && canStartIblee || handTraps.has(c.code) && almirajHandTrap ||
        c.code === C.aleister && canStartAleister || this.divinerBuild && !extraLocked && c.code === C.diviner &&
          divinerNormalScore > 0 && alternateLightLink && (needsExtraBody || maximusNeedsMaterial);
      return o.label === '发动' && this.invokedBuild && (c.code === C.terraforming && canTerraform ||
        c.code === C.meltdown && canActivateMeltdown || c.code === C.invocation &&
          (c.location === GRAVE ? canPlayInvoked && recoverAleister : plannedFusion));
    });

    const activation = (c: Card, description?: number): number | undefined => {
      const effect = effectIndex(c.code, description ?? c.description);
      if (c.controller !== 0) return -1;
      if ((c.location === MONSTER || c.location === SPELL && face(c)) && !live(c) || this.named.active(c.code, turn)) return -1;
      if (c.location === MONSTER && atk(c) >= 3000 && [...field, ...enemies].some(x => x.code === C.typhon && live(x))) return -1;
      if (c.code !== C.punishment && nextLock(c.code, c.location) && offeredLinkLine) return -1;
      switch (c.code) {
        case C.diviner:
          if (!this.divinerBuild) return;
          if (effect === 1) return unused(c.code, 1) && canExtend && [...hand, ...deck].some(divinerRecruit) ? 1225 : -1;
          return c.location === MONSTER && (divinerDump >= 100 || divinerDump > -Infinity && maximusNeedsMaterial) ? 1350 : -1;
        case C.terraforming: return this.invokedBuild ? canTerraform ? 1540 : -1 : undefined;
        case C.meltdown: return this.invokedBuild ? canActivateMeltdown ? 1535 : -1 : undefined;
        case C.aleister:
          if (!this.invokedBuild) return;
          return c.location === HAND ? field.some(x => aleisterBoostValue(x) > 0) ? 1615 : -1 :
            c.location === MONSTER && invocationInDeck ? 1395 : -1;
        case C.invocation:
          if (!this.invokedBuild) return;
          if (c.location === GRAVE) return recoverAleister ? 1465 : -1;
          return plannedFusion ? 1375 : -1;
        case C.mechaba: return this.invokedBuild ? mechabaScore(c) : undefined;
        case C.artemis:
        case C.magellanica:
          return this.invokedBuild ? -1 : undefined;
        case C.veiler: {
          if (!this.divinerBuild) return;
          if (ours || !main) return -1;
          const threat = Math.max(0, ...enemies.map(x => tryNegate(x, true)));
          return threat >= 275 || !top && threat >= 105 ||
            opposing && effectPriority(opposing) >= 75 && threat > 0 && (additionalHandTrapScore(c, frame) ?? -1) > 0 ? 1587 : -1;
        }
        case C.nibiru: {
          if (!this.divinerBuild) return;
          if (ours || !main || !unused(c.code) || this.summonsLocked || ibleeLocked) return -1;
          const score = standardHandTrapScore(c, frame, {
            stopDraw: () => false, protectBoard: healthyAlba, preserveLightRoute: false,
            priorityFieldTargets: new Set([C.albaZoa, C.maximus, C.fleurdelis]),
          }) ?? -1;
          return score > 0 ? 1399 + score : -1;
        }
        case C.iblee:
          return c.location === GRAVE && unused(c.code, 1) ? 1600 :
            c.location === MONSTER && effect === 0 && !extraLocked && !this.summonsLocked ? 1350 : -1;
        case C.matrix:
          if (effect === 2 && c.location === SPELL && ritualOnField)
            return unusedCopy(c, 2) && (theirExtra !== 0 || extra.length) ? 1260 : -1;
          return unused(c.code) && !this.drawLocked && deck.some(x => ritualCards.has(x.code)) &&
            (needsRitual || enemies.length || ritualOnField) ? 1255 : -1;
        case C.nadir:
          return unused(c.code) && !this.drawLocked && extra.some(x => nadirSend(x) > -Infinity) ? 965 : -1;
        case C.ecclesia:
          if (c.location === HAND)
            return unused(c.code) && canExtend && affordable(HAND, !this.normalUsed || dogmatikaOnField ? 0 : 1) && (unused(c.code, 1) || !dogmatikaOnField && has(hand, C.fleurdelis)) ? 995 : -1;
          return unused(c.code, 1) && !this.drawLocked && deck.some(x => x.code !== C.ecclesia && dogmatikaCards.has(x.code)) ? 1250 : -1;
        case C.maximus: {
          if (c.location === HAND)
            return unused(c.code) && canExtend && affordable(HAND, !healthyAlba && !riskyEnemyGrave &&
              bestDumpPair(extra)?.completesRitual ? 1 : 0) && grave.some(x => maxBanish(x) > -Infinity) ? 980 : -1;
          if (!unused(c.code, 1) || theirExtra !== undefined && theirExtra < 2) return -1;
          const pair = bestDumpPair(extra);
          if (!pair) return -1;
          if (pair.completesRitual) return riskyEnemyGrave && !healthyAlba ? 1080 : 1190;
          if (summonRoute && !healthyAlba || turn === 1) return -1;
          const immediateRemoval = pair.indices.some(i => extra[i].code === C.ntss) &&
            enemy.some(x => ntssTarget(x) >= 100);
          const pressure = healthyAlba && (theirExtra ?? 0) <= 3 && !riskyEnemyGrave;
          return (riskyEnemyGrave ? immediateRemoval && healthyAlba && pair.score >= 360 :
            pair.score >= 260 && (immediateRemoval || pressure || !healthyAlba)) ? 931 : -1;
        }
        case C.calamity:
          return unused(c.code) && !this.summonsLocked && !ibleeLocked && affordable(HAND, canWinWithSecondRitual ? Infinity : 1) && calamityReady &&
            (!healthyAlba || canWinWithSecondRitual) ? (healthyAlba ? 1120 : 1140) : -1;
        case C.macabre:
          return unused(c.code) && !this.summonsLocked && !ibleeLocked && affordable(macabreTarget?.location ?? HAND, canWinWithSecondRitual ? Infinity : 1) && macabreReady ?
            (healthyAlba ? canWinWithSecondRitual ? 1145 : -1 : hasCalamity && calamityReady ? 1100 : 1145) : -1;
        case C.albaZoa: {
          const clearBeforeMill = phase === MAIN1 && canAttack && theirExtra !== undefined && theirExtra >= 2 &&
            p.choices?.some(o => o.label === '进入战斗阶段') &&
            enemies.some(x => face(x) && (type(x) & EXTRA_TYPES) &&
              field.some(a => (a.position ?? 1) & 1 && battleValue(a, x) > 0));
          return !clearBeforeMill && unused(c.code) &&
            (theirExtra === undefined || theirExtra >= 2 || enemies.some(x => face(x) && (type(x) & EXTRA_TYPES))) ? 1180 : -1;
        }
        case C.herald:
          return c.location === GRAVE ? (!this.drawLocked && deck.some(x => ritualCards.has(x.code)) ? 1270 : -1) :
            opposing && !publicActivationNegationProtected(opposing, frame) ? 1580 : -1;
        case C.ntss:
          if (c.location === GRAVE) return enemy.some(x => ntssTarget(x) > 0) ? 1305 : -1;
          return canExtend && affordable(HAND, 0) && hand.some(x => level(x) === 4) ? 869 : -1;
        case C.garura:
          return c.location === GRAVE && unused(c.code) && !this.drawLocked && deck.length ? 1210 : -1;
        case C.titaniklad:
          return c.location === GRAVE && unused(c.code) && deck.some(x =>
            (dogmatikaMonsters.has(x.code) || x.code === ALBAZ) &&
            (!this.drawLocked || canExtend && summonValue(x) > -Infinity)) ? 1180 : -1;
        case C.luluwalilith:
          return c.location === GRAVE ? (canExtend && [...deck, ...hand].some(x => luluTarget(x) && affordable(x.location, 1)) && unused(c.code, 1) && [...deck, ...hand].some(luluTarget) ? 1220 : -1) :
            unusedCopy(c, 0) ? 1240 : -1;
        case C.granguignol:
          if (c.location === MONSTER && effect === 0) return extra.some(x => sendValue(x) > 0 && level(x) >= 6) ? 1180 : -1;
          return canExtend && affordable(extraLocked ? DECK : EXTRA, 1) && unused(c.code, 1) && (deck.some(x => dogmatikaMonsters.has(x.code) && x.code !== C.albaZoa) ||
            !extraLocked && !offeredLinkLine && extraNames.has(C.luluwalilith)) ? 1220 : -1;
        case C.omega:
          if (c.location === GRAVE) return unused(c.code, 2) && cards.some(x => omegaValue(x) >= 38) ? 906 : -1;
          if (effect === 1) return own.some(x => x.location === BANISHED && face(x) &&
            (graveMaterial({ ...x, location: GRAVE }) || x.code === C.rciela)) ? 865 : -1;
          return opposing && vulnerable(c) || !ours && phase === MAIN2 && !dogmatikaOnField ? 892 : -1;
        case C.wanted:
          if (c.location === GRAVE) return unused(c.code, 1) && !this.drawLocked && deck.length &&
            own.some(x => x.code === C.rciela && (x.location === GRAVE || x.location === BANISHED && face(x))) ? 920 : -1;
          return unused(c.code) && !this.drawLocked && !has(hand, C.diabellstar) && [...deck, ...grave].some(x => x.code === C.diabellstar) ?
            (ours || phase === END || opposing && (vulnerable(c) || publicEffectClearsBackrow(opposing)) ? 1040 : -1) : -1;
        case C.diabellstar:
          if (c.location === MONSTER) return unused(c.code, 1) && has(deck, C.rciela) ? 1215 : -1;
          if (c.location === GRAVE) return unused(c.code, 2) && canSummonDiabellstar && affordable(GRAVE, 0) ? 895 : -1;
          return canSummonDiabellstar && affordable(HAND, 0) ? 915 : -1;
        case C.rciela:
          return unused(c.code) && field.some(x => rcielaValue(x) >= 52) ? 1530 : -1;
        case C.punishment: {
          if (!unused(c.code) || !extra.length || top?.owner === 0 && !resolving) return -1;
          const leaving = opposing && (vulnerable(c) || publicEffectClearsBackrow(opposing));
          const immediateThreat = (target: Card) => opposing?.location === MONSTER && currentThreat(target, opposing) &&
            effectPriority(opposing) >= 95;
          const best = Math.max(-Infinity, ...enemies.filter(target =>
            leaving || immediateThreat(target) || (!ours && battlePhase && lastAttack?.controller === 1 && same(target, lastAttack)) ||
            main && (atk(target) >= 2300 || removalWindow(target) >= 85))
            .map(target => punishmentValue(target) + (immediateThreat(target) ? 15 : 0)));
          const threshold = leaving ? (offeredLinkLine ? 80 : 46) : lastAttack?.controller === 1 ? 46 :
            offeredLinkLine ? 160 : ours ? 117 : 75;
          return best >= threshold ? 1060 + best / 6 : -1;
        }
        case C.fleurdelis:
          if (c.location === MONSTER) return unused(c.code, 1) ? 1240 : -1;
          if (!canExtend || !unused(c.code)) return -1;
          if (accessibleFleurNegates() && (opposing || ours && !top)) return opposing ? 1620 : 943;
          if (opposing || top) return -1;
          if (ours && turn > 1 && (canAttack || has(ownAccess, C.rciela)) && affordable(HAND, 0)) return 900;
          return !ours && battlePhase && ownMonsters.length === 0 &&
            enemies.reduce((sum, x) => sum + ((x.position ?? 1) & 1 ? atk(x) : 0), 0) >= lp[0] ? 1450 : -1;
        case C.iris:
          if (c.location === HAND) return unused(c.code) && canExtend && [...field, ...enemies].some(x => face(x) && ((x.status ?? 0) & 1)) &&
            affordable(HAND, 0) ? 947 : -1;
          return unused(c.code, 1) && [2, 3, 4].some(x =>
            (!irisModesOffered.size || irisModesOffered.has(x)) && irisModes(x) > 0) ? 1240 : -1;
        case C.almiraj:
          if (effect !== 0 || c.location === GRAVE) return canExtend && affordable(GRAVE, 0) ? 900 : -1;
          return opposing && [HAND, MONSTER, GRAVE, BANISHED].includes(opposing.location) &&
            field.some(x => !same(c, x) && vulnerable(x) && keepCard(x) >= 35) ? 1520 : -1;
        case C.linguriboh:
          return effect === 0 && c.location === MONSTER && opposing &&
            (opposing.location === SPELL || opposing.location === GRAVE || opposing.location === BANISHED) &&
            cards.some(x => currentThreat(x, opposing) && (type(x) & 4)) && !publicProtocolProtection(opposing, frame) ? 1550 : -1;
        case C.typhon:
          return !effectDisabled(c) && unusedCopy(c, 1) && enemies.some(x => removal(x, 'return', false) > 0 && (x.code !== C.iblee || canAttack && atk(c) >= lp[1])) ? 1200 : -1;
        case C.called: case C.crossout: {
          const target = namedAnswer(c, chain);
          if (!target || c.code === C.crossout && !unused(c.code)) return -1;
          return 1400 + (isDrawTax(target) ? namedDrawCounterPriority(c, target, frame,
            (p.choices ?? []).some(o => o.card?.code === C.ash), true) : 225);
        }
        case C.ash: case C.maxx: case C.imperm: {
          if (!unused(c.code) || top?.disabled || top?.owner === 1 && !opposing) return -1;
          const score = standardHandTrapScore(c, frame, {
            stopDraw: () => Boolean(frame.plannedSpecialSummons), protectBoard: dogmatikaOnField,
            preserveLightRoute: false, priorityFieldTargets: new Set(), opponentNormalUsed: this.enemyNormalUsed,
            breakingBoard: ours, minimumAshThreat: 75, minimumFieldThreat: 75,
          }) ?? -1;
          if (c.code === C.imperm && enemies.some(x => tryNegate(x, true, ours && main && !top) >=
            (opposing?.location === MONSTER ? 275 : 105))) return opposing?.location === MONSTER ? 1610 : 1584;
          if (c.code === C.maxx && (this.drawLocked || ours || top?.owner === 0)) return -1;
          if (c.code === C.maxx && score > 0 && chain.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e))) return 1535;
          if (c.code === C.ash && score < 0 && opposing && !publicProtocolProtection(opposing, frame) &&
            (opposing.card === C.nadir || opposing.card === C.wanted ||
              opposing.card === C.ecclesia && opposing.location === MONSTER ||
              opposing.card === C.matrix && opposing.effect !== 2))
            return 1595;
          return score > 0 ? 1399 + score : -1;
        }
        case C.gardna: return -1;
        default: return;
      }
    };

    const boosted = (c: Card) => dogmatikaMonsters.has(c.code) &&
      field.some(x => x.code === C.fleurdelis && live(x)) && unused(C.fleurdelis, 1) ? { ...c, attack: atk(c) + 500 } : c;
    const enemyRcielaAttack = possibleRciela.length || riskyEnemyGrave && enemy.some(c => c.location === SPELL && !face(c) && !c.code) ?
      Math.max(0, ...enemies.filter(enemyCaster).map(atk)) : 0;
    const opposingBattleThreat = enemies.filter(c => face(c)).reduce((sum, c) => sum + atk(c), 0);
    const canBoostFusion = (c: Card) => this.invokedBuild && Boolean(type(c) & FUSION) && has(hand, C.aleister) &&
      !this.named.active(C.aleister, turn);
    const battleValue = (attacker: Card, defender: Card) => {
      const base = boosted(attacker), rival = attackOrDefense(defender);
      const c = canBoostFusion(base) && atk(base) <= rival && atk(base) + 1000 > rival ?
        { ...base, attack: atk(base) + 1000 } : base;
      const value = publicBattleAttackValue(c, defender, frame);
      if (value <= 0) return value;
      if (enemyRcielaAttack && value > 0 && (atk(c) <= enemyRcielaAttack ||
        atk(c) - enemyRcielaAttack <= attackOrDefense(defender)) &&
        (keepCard(c) >= 45 || atk(c) > 0 && lp[0] <= attackOrDefense(defender))) return -100 - keepCard(c);
      if (defender.code === C.iblee && live(defender) && enemies.length === 1) {
        const remaining = field.filter(x => !same(c, x) && readyToAttack(x)).reduce((sum, x) => sum + atk(boosted(x)), 0);
        return remaining >= lp[1] && value > 0 ? 1150 - atk(c) / 50 : -1;
      }
      if (c.code === C.ecclesia && type(defender) & EXTRA_TYPES && (defender.position ?? 1) & 1 &&
        atk(c) === atk(defender) && live(c)) return value + 35;
      if (c.code === C.albaZoa && atk(c) === atk(defender) && ((defender.position ?? 1) & 1) &&
        !field.some(x => !same(c, x) && readyToAttack(x) && atk(boosted(x)) >= lp[1]))
        return -2;
      return atk(c) === atk(defender) && ((defender.position ?? 1) & 1) && value > 0 ? value - keepCard(c) / 5 : value;
    };
    const attackValue = (c: Card) => {
      const damage = atk(boosted(c));
      const direct = c.direct || !enemies.length;
      if (direct && damage >= lp[1]) return 2000 + damage / 100;
      if (direct && canBoostFusion(c) && damage + 1000 >= lp[1]) return 2000 + damage / 100;
      const best = Math.max(direct && damage ? 150 + damage / 100 : -Infinity, ...enemies.map(x => battleValue(c, x)));
      if (enemies.length === 1 && best > 0 && best < 1000 &&
        enemies[0].code !== C.iblee && attackOrDefense(enemies[0]) < damage &&
        field.some(x => !same(c, x) && readyToAttack(x) && atk(boosted(x)) > damage && atk(boosted(x)) >= lp[1] &&
          battleValue(c, enemies[0]) > 0)) return best + 900;
      return best;
    };
    const desiredPosition = (c: Card) => {
      if (type(c) & LINK) return 1;
      if (c.code === C.iblee || c.code === C.maximus && !canAttack) return 4;
      return publicBattlePosition({ ...c, attack: atk(boosted(c)), defense: def(c) }, cards, canAttack);
    };
    const choose = (o: Choice, reason: string) => {
      const c = o.card ? detail(o.card) : undefined;
      if (o.label === '发动' || o.label === '连锁发动' || p.opcode === 12) {
        this.clearSelection();
        this.active = c && { ...c, description: o.descriptionId ?? c.description };
        if (c?.code === C.called || c?.code === C.crossout) this.namedTarget = namedAnswer(c, chain);
        if (c?.code === C.mechaba) this.mechabaCostType = mechabaCategory(opposing);
      } else if (o.label === '特殊召唤' || o.label === '通常召唤' || o.label === '覆盖怪兽') {
        this.clearSelection();
        this.summoning = c;
        if (o.label !== '特殊召唤') this.normalUsed = true;
      } else if (o.label === '攻击' && c) {
        this.battle = { attacker: c };
      }
      return emit({ value: o.value }, reason, c?.code, this.active?.code ?? source);
    };

    const commands = () => {
      const choices = p.choices ?? [];
      if (!choices.length) return fail('missing command choices');
      const actions = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['攻击', '发动'] :
        ['发动', '通常召唤', '特殊召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式'];
      const transitions = p.opcode === 16 ? ['不连锁／继续'] : p.opcode === 10 ? ['进入主要阶段 2', '结束回合'] :
        ['进入战斗阶段', '结束回合', '洗切手牌'];
      if (choices.some(o => !integer(o.value) || !(o.card ? actions : transitions).includes(o.label)))
        return fail('unrecognized native command');
      const forced = choices.filter(o => o.card?.forced);
      if (p.forced && !forced.length) return fail('missing forced chain candidate');
      const battle = choices.find(o => o.label === '进入战斗阶段' && !o.card);
      if (battle && ours && canAttack && phase === MAIN1 && !enemy.length && directDamage >= lp[1])
        return choose(battle, 'take available direct lethal');
      const ranked = order(forced.length ? forced : choices, o => {
        if (!o.card) return -Infinity;
        const c = detail(o.card);
        switch (o.label) {
          case '连锁发动': case '发动': return activation(c, o.descriptionId) ?? -1;
          case '攻击': return attackValue(c);
          case '通常召唤':
            if (this.summonsLocked || this.normalUsed) return -1;
            if (c.code === C.iblee) return canStartIblee ? 1360 : typhonPermission && typhonThreat >= 110 ? 1010 : -1;
            if (c.code === C.diviner && this.divinerBuild) return divinerNormalScore;
            if (c.code === C.aleister && this.invokedBuild)
              return canStartAleister ? canStartIblee ? 1350 : 1410 :
                needsExtraBody && hasLightLink && !extraLocked ? 945 : canAttack && atk(c) >= lp[1] && !enemies.length ? 950 : -1;
            if (c.code === C.ecclesia) return extraBody && canExtend && unused(c.code) ? 600 : 955;
            if (c.code === C.ash || c.code === C.maxx)
              return almirajHandTrap || typhonPermission && !field.length && typhonThreat >= 110 && !summonRoute ?
                (c.code === C.maxx ? 1280 : 1275) : -1;
            if ([5, 6].includes(level(c)) && canAttack && !enemies.length && ownMonsters.some(x => keepCard(x) < 45) &&
              directDamage < lp[1] && atk(c) >= lp[1])
              return 1020;
            return -1;
          case '特殊召唤':
            if (c.location === EXTRA) return c.code === C.typhon ? affordable(EXTRA, 1) ? typhonScore() : -1 : linkScore(c);
            if (c.code === C.diabellstar) return canSummonDiabellstar && affordable(HAND, 0) &&
              (has(deck, C.rciela) || has(ownAccess, C.rciela) || affordable(HAND, 0) && canAttack) ? 917 : -1;
            return activation(c) ?? -1;
          case '覆盖魔法／陷阱':
            if (c.code === C.punishment) return extra.some(x => atk(x) >= 1500) ? 640 : -1;
            if (c.code === C.rciela) return field.some(spellcasterSeven) ? 635 : -1;
            if (c.code === C.wanted) return !this.drawLocked && !has(hand, C.diabellstar) &&
              [...deck, ...grave].some(x => x.code === C.diabellstar) ? 615 : -1;
            if (c.code === C.crossout) return deck.some(x => handTraps.has(x.code) || x.code === C.nadir) ? 631 : -1;
            if (c.code === C.called || c.code === C.imperm) {
              if (this.invokedBuild && field.some(x => x.code === C.mechaba && live(x)) &&
                hand.filter(x => (type(x) & 7) === (type(c) & 7)).length === 1) return -1;
              return c.code === C.called ? 632 : own.some(x => x.location === MONSTER || x.location === SPELL) ? 630 : -1;
            }
            return -1;
          case '覆盖怪兽':
            if (this.normalUsed || !enemies.length && c.code !== C.maxx) return -1;
            if ((c.code === C.ash || c.code === C.maxx) && !ownMonsters.length && opposingBattleThreat >= lp[0]) return 685;
            return !ownMonsters.length && enemies.length > 0 && (c.code === C.ecclesia || c.code === C.iblee && extraLocked) ? 505 : -1;
          case '改变表示形式':
            return face(c) && c.position !== desiredPosition(c) &&
              (c.position === 4 ? canAttack && attackValue(c) > 0 :
                phase === MAIN2 && opposingBattleThreat > 0 && enemies.some(x => atk(x) > atk(c)) ||
                !canAttack && def(c) > atk(c)) ? 665 : -1;
          default: return -Infinity;
        }
      });
      const best = ranked[0];
      if (forced.length || best.score > 0)
        return choose(best.item, `${best.item.label} ${best.item.card!.code} (priority ${Math.round(best.score)})`);
      if (p.opcode === 10) {
        const required = publicRequiredAttack(choices, o => attackValue(detail(o.card!)));
        if (required) return choose(required, 'take the mandatory attack with the best battle outcome');
      }
      const priorities = p.opcode === 16 ? ['不连锁／继续'] : p.opcode === 10 ? ['进入主要阶段 2', '结束回合'] :
        [canAttack && field.some(c => (c.position ?? 1) & 1 && attackValue(c) > 0) ? '进入战斗阶段' : '结束回合',
          '结束回合', '进入战斗阶段'];
      const next = priorities.map(label => choices.find(o => !o.card && o.label === label)).find(o => o);
      return next ? choose(next, p.opcode === 16 ? 'hold interaction for a stronger window' : 'advance the native phase') :
        fail('missing legal phase transition');
    };

    const selectScore = (c: Card, offered: Card[]) => {
      if (hint === H.attack && lastAttack?.controller === 0 &&
        offered.every((x): x is Card & { sequence: number } => x.sequence !== undefined) &&
        isBattleAttackTargetPrompt(ours, battlePhase, chain.length, p.min ?? 0, p.max ?? 0, offered))
        return battleValue(lastAttack, c);
      if (this.summoning && hint === H.link) {
        if (this.summoning.code === C.almiraj && almirajMaterials(c)) return 160 + Number(c.code === C.iblee) * 130 +
          Number(this.divinerBuild && c.code === C.diviner || this.invokedBuild && c.code === C.aleister) * 85 - keepCard(c);
        if (this.summoning.code === C.artemis && this.invokedBuild && artemisMaterial(c))
          return 160 + Number(c.code === C.aleister) * 145 - keepCard(c);
        if (this.summoning.code === C.gardna && gardnaMaterials.some(x => same(x, c))) return 160 + Number(c.code === C.almiraj) * 120;
        if (this.summoning.code === C.linguriboh && c.controller === 0 && c.location === MONSTER && face(c) &&
          level(c) <= 4 && (c.race ?? 0) & CYBERSE) return 160 + Number(c.code === C.iblee) * 130 - keepCard(c);
      }
      if (this.summoning?.code === C.typhon && hint === H.xyz && c.controller === 0 && c.location === MONSTER && face(c)) {
        const highest = Math.max(0, ...field.map(atk));
        return typhonPermission && atk(c) === highest ? 250 - keepCard(c) : level(c) === 12 ? 120 - keepCard(c) : -Infinity;
      }
      if ((this.summoning?.code === C.diabellstar || source === C.diabellstar && sourceEffect === 2) && hint === H.grave)
        return diabellstarCost(c);
      if (sourceOwner === 1) {
        if (source === C.maximus && hint === H.grave) return sendValue(c);
        if (source === C.albaZoa && hint === H.grave && c.controller === 0)
          return c.location === EXTRA ? sendValue(c) : c.location === HAND ? -keepCard(c) : -Infinity;
        if (source === CONTROL_TRAPS.evenly && hint === H.remove && c.controller === 0 && [MONSTER, SPELL].includes(c.location))
          return -keepCard(c);
        if (hint === H.control && c.controller === 0 && c.location === MONSTER) return -keepCard(c);
        if (c.controller === 0 && [H.discard, H.release, H.grave, H.destroy, H.returnHand, H.deck, H.remove].some(h => h === hint))
          return -keepCard(c);
        return -Infinity;
      }
      switch (source) {
        case C.diviner:
          if (hint === H.grave) return divinerSendValue(c);
          if (hint === H.summon && divinerRecruit(c)) return summonValue(c);
          break;
        case C.terraforming:
          if (hint === H.hand && c.controller === 0 && c.location === DECK && c.code === C.meltdown) return 100;
          break;
        case C.meltdown:
          if (hint === H.hand && c.controller === 0 && c.location === DECK && c.code === C.aleister) return 100;
          break;
        case C.aleister:
          if (hint === H.hand && c.controller === 0 && c.location === DECK && c.code === C.invocation) return 100;
          if (hint === H.faceup || hint === H.target) return aleisterBoostValue(c);
          break;
        case C.invocation:
          if (hint === H.summon) return fusionPreference(c);
          if (hint === H.returnHand && c.controller === 0 && c.location === BANISHED && c.code === C.aleister && face(c)) return 100;
          break;
        case C.mechaba: {
          if ((hint === H.grave || hint === H.discard) && c.controller === 0 && c.location === HAND) {
            const previous = lower.at(-1);
            const responseTo = previous?.owner === 0 && previous.card === C.mechaba ? lower.at(-2) : previous;
            const category = this.mechabaCostType ?? mechabaCategory(responseTo);
            const offeredCategory = type(c) & 7;
            // DiscardHand exposes the exact native cost filter. This also covers cards treated as another type.
            if (offeredCategory && (offeredCategory === category || offered.every(x =>
              x.controller === 0 && x.location === HAND && (type(x) & 7) === offeredCategory))) return -mechabaDiscardCost(c);
          }
          break;
        }
        case C.veiler:
          if ([H.target, H.faceup, H.negate].some(h => h === hint)) return tryNegate(c, true);
          break;
        case C.iblee:
          if (hint === H.summon && c.controller === 0 && c.location === GRAVE && (type(c) & LINK)) return -graveCost(c);
          break;
        case C.matrix:
          if (hint === H.hand && c.controller === 0 && c.location === DECK && dogmatikaCards.has(c.code)) {
            const first = !this.matrixFirst && offered.every(x => ritualCards.has(x.code));
            return first ? missingRitual(c) : searchValue(c, this.matrixFirst);
          }
          if (hint === H.grave && c.location === EXTRA)
            return c.controller === 1 ? c.code ? betterEnemyExtra(c, offered) : -Infinity : sendValue(c);
          break;
        case C.nadir:
          if (hint === H.grave) return nadirSend(c);
          if (hint === H.hand && c.controller === 0 && (c.location === DECK || c.location === GRAVE) &&
            (this.nadirLimit === undefined || atk(c) <= this.nadirLimit) && (dogmatikaMonsters.has(c.code) || c.code === ALBAZ))
            return searchValue(c) + Number(c.location === GRAVE) * 8;
          break;
        case C.ecclesia:
          if (hint === H.hand && c.controller === 0 && c.location === DECK && c.code !== C.ecclesia) return searchValue(c);
          break;
        case C.maximus:
          if (hint === H.remove) return maxBanish(c);
          if (hint === H.grave) return sendValue(c);
          break;
        case C.calamity: case C.macabre:
          if (hint === H.summon && c.code === C.albaZoa && c.controller === 0 &&
            (c.location === HAND || source === C.macabre && c.location === GRAVE)) return c.location === GRAVE ? 170 : 150;
          if (hint === H.grave && source === C.calamity && calamityMaterial(c))
            return c.code === C.luluwalilith ? 300 : sendValue(c);
          if (hint === H.grave && source === C.macabre && c.location === EXTRA)
            return c.controller === 1 ? betterEnemyExtra(c, offered) : sendValue(c);
          break;
        case C.punishment:
          if (hint === H.destroy || hint === H.target) {
            const urgent = lower.some(e => !e.disabled && currentThreat(c, e) && effectPriority(e) >= 95);
            return punishmentValue(c) + (urgent && !main && !battlePhase ? 200 : 0);
          }
          if (hint === H.grave && c.controller === 0 && c.location === EXTRA) {
            const pending = resolving?.targets?.find(t => t.controller === 1 && t.location === MONSTER);
            const target = enemies.find(x => pending && slot(x) === slot(pending) || this.punishmentTarget && same(x, this.punishmentTarget));
            return target ? punishmentDump(c, target) : sendValue(c);
          }
          break;
        case C.ntss:
          if (hint === H.destroy || hint === H.target) return ntssTarget(c);
          if (hint === H.summon && c.controller === 0 && c.location === HAND && level(c) === 4) return summonValue(c);
          break;
        case C.herald:
          if (hint === H.hand && c.controller === 0 && c.location === DECK) return missingRitual(c);
          break;
        case C.titaniklad:
          if ([H.operate, H.summon, H.hand].some(h => h === hint) && c.controller === 0 && c.location === DECK) {
            const special = canExtend ? summonValue(c) : -Infinity;
            if (c.code === C.albaZoa) return this.drawLocked ? -Infinity : searchValue(c);
            if (!dogmatikaMonsters.has(c.code) && c.code !== ALBAZ) return -Infinity;
            return Math.max(this.drawLocked ? -Infinity : searchValue(c), special);
          }
          break;
        case C.luluwalilith:
          if (hint === H.summon && luluTarget(c)) return summonValue(c) + Number(c.location === DECK) * 20;
          if (hint === H.negate)
            return tryNegate(c, false) > 0 ? tryNegate(c, false) : c.controller === 1 && c.location === SPELL && face(c) ? removal(c, 'return', false) : -Infinity;
          break;
        case C.granguignol:
          if (hint === H.summon && c.controller === 0) {
            if (c.location === EXTRA && c.code === C.luluwalilith && !extraLocked)
              return (reservedLulu(c) ? 55 : 238) + Number(has(enemies, C.iblee)) * 10;
            if (c.location === DECK && dogmatikaMonsters.has(c.code)) return summonValue(c);
          }
          if (hint === H.grave && c.controller === 0 && level(c) >= 6)
            return c.location === EXTRA ? sendValue(c) : c.location === DECK ? c.code === C.albaZoa && hasMacabre ? 110 : 50 - keepCard(c) : -Infinity;
          break;
        case C.omega:
          if ((hint === H.grave || hint === id(C.omega, 2)) && c.location === BANISHED)
            return c.controller === 0 ? 100 + Number(graveMaterial({ ...c, location: GRAVE })) * 35 : 0;
          if (hint === H.deck) return omegaValue(c);
          break;
        case C.wanted:
          if (hint === H.hand && c.code === C.diabellstar && c.controller === 0 && [DECK, GRAVE].includes(c.location))
            return c.location === GRAVE ? 100 : 80;
          if (hint === H.deck && c.code === C.rciela && c.controller === 0 && [GRAVE, BANISHED].includes(c.location)) return 100;
          break;
        case C.diabellstar:
          if (hint === H.set && c.code === C.rciela && c.controller === 0 && c.location === DECK) return 100;
          break;
        case C.rciela:
          if (hint === H.faceup || hint === H.target) return rcielaValue(c);
          break;
        case C.fleurdelis:
          if (hint === H.negate || hint === H.faceup || hint === H.target) return tryNegate(c, false);
          break;
        case C.iris:
          if (hint === H.destroy && c.controller === 1 && c.location === MONSTER) return removal(c, 'destroy', false);
          if (hint === H.summon && c.controller === 0 && c.location === HAND) return summonValue(c);
          break;
        case C.almiraj:
          if (hint === H.target && c.controller === 0 && c.location === MONSTER)
            return keepCard(c) + Number(vulnerable(c)) * 220;
          break;
        case C.linguriboh:
          if (hint === H.release && c.controller === 0 && c.location === MONSTER) return -keepCard(c);
          break;
        case C.typhon:
          if (hint === H.detach && c.controller === 0 && c.location & OVERLAY) return -keepCard(c);
          if (hint === H.returnHand && c.location === MONSTER) {
            if (c.controller === 1) return removal(c, 'return', false) -
              (c.code === C.iblee && atk(field.find(x => x.code === C.typhon) ?? c) < lp[1] ? 180 : 0);
            return -100 - keepCard(c);
          }
          break;
        case C.called:
          if (hint === H.remove && c.controller === 1 && c.location === GRAVE && Boolean(type(c) & 1)) {
            const target = this.namedTarget ?? namedAnswer({ code: C.called, controller: 0, location: SPELL }, lower);
            const revival = lower.at(-1)?.targets?.find(t => t.controller === 1 && t.location === GRAVE);
            return target === c.code ? 300 + publicGraveRemovalValue(c, frame) + (revival && slot(revival) === slot(c) ? 60 : 0) : -Infinity;
          }
          break;
        case C.crossout:
          if (hint === H.remove && c.controller === 0 && c.location === DECK) {
            const target = this.namedTarget ?? namedAnswer({ code: C.crossout, controller: 0, location: SPELL }, lower);
            return c.code === target ? 300 : -Infinity;
          }
          break;
        case C.imperm:
          if ([H.target, H.faceup, H.negate].some(h => h === hint)) return tryNegate(c, true);
          break;
      }
      if (phase === END && (hint === H.discard || hint === H.grave) && source === undefined &&
        c.controller === 0 && c.location === HAND) return -keepCard(c);
      return -Infinity;
    };

    const pick = () => {
      if (!p.cards || !natural(p.min) || !natural(p.max) || (p.opcode === 20 ? !p.max : p.max < p.min) ||
        p.opcode === 26 && !p.selected) return fail('malformed card selection');
      const options = p.cards.map(detail), selected = (p.selected ?? []).map(detail);
      const toggle = p.opcode === 26;
      const finish = () => emit({ cancel: true }, 'confirm the selected native group', selected[0]?.code);
      if (p.opcode === 15 && sourceOwner === 0 && source === C.ntss && hint === H.destroy && p.min === 1 && p.max === 1 &&
        options.length && options.every(c => c.controller === 0 && (c.location === MONSTER || c.location === SPELL))) {
        const target = order(options, c => c.code === C.matrix && c.location === SPELL && face(c) && !unusedCopy(c, 2) ?
          -18 : -keepCard(c))[0];
        return emit({ indices: [target.index] }, 'preserve core cards when N’tss can only destroy a friendly card', target.item.code);
      }
      if (sourceOwner === 0 && source === C.invocation && hint === H.fusion) {
        const fusion = this.fusionPick;
        if (!fusion || !invokedMaterials[fusion] || p.min !== 2 || p.max < 2) return fail('missing Invocation material context');
        if (toggle && p.finishable && selected.length === 2 && validFusionPair(fusion, selected[0], selected[1])) return finish();
        const pair = bestFusionPair(fusion, options, selected);
        if (!pair) return fail('no native pair for the selected Invoked Fusion');
        const namesake = pair.indices.find(i => options[i].code === C.aleister);
        const picks = toggle ? [namesake ?? pair.indices[0]] : pair.indices;
        return emit({ indices: picks }, 'select the legal Aleister and matching Attribute materials', options[picks[0]].code);
      }
      if (p.opcode === 20) {
        const group = materialGroup(options.map((c, index) => ({
          index, values: [c.tribute ?? 1], cost: c.controller === 0 && c.location === MONSTER ? 25 + keepCard(c) : Infinity,
        })), [], p.min, 1, p.max, true, false, false);
        return group ? emit({ indices: group.indices }, 'pay the native tribute value') : fail('no legal tribute group');
      }
      if (hint === H.release && sourceOwner === 0 && (source === C.calamity || source === C.macabre)) {
        if (toggle && p.finishable) return finish();
        const group = ritualGroup(options, selected, source === C.macabre, this.ritualPick ??
          (source === C.macabre ? macabreTarget : ritualInHand), p.min, p.max);
        if (!group || toggle && !group.indices.length) return fail('no legal ritual material group');
        return emit({ indices: toggle ? group.indices.slice(0, 1) : group.indices },
          source === C.macabre ? 'prefer graveyard Fusion and Synchro levels for Macabre' : 'pay exact ritual levels for Calamity');
      }
      if (sourceOwner === 0 && source === C.maximus && hint === H.grave && (toggle || p.min === 2)) {
        if (toggle && p.finishable && selected.length === 2 && selected[0].code !== selected[1].code) return finish();
        const pair = bestDumpPair(options, selected);
        if (!pair) return fail('Maximus requires two differently named Extra Deck monsters');
        return emit({ indices: toggle ? pair.indices.slice(0, 1) : pair.indices }, 'send two distinct Extra Deck names for Maximus',
          options[pair.indices[0]].code);
      }
      if (p.opcode === 15 && sourceOwner === 1 && (source === C.maximus || source === C.albaZoa) &&
        hint === H.grave && p.min > 1) {
        const picked: number[] = [];
        const targets = enemy.filter(c => ntssTarget(c) > 0).length;
        while (picked.length < p.min) {
          const next = order(options, (c, index) => {
            if (picked.includes(index)) return -Infinity;
            const copies = picked.filter(i => options[i].code === c.code).length;
            const redundant = c.code === C.ntss ? copies > 0 && copies >= targets :
              copies > 0 && extraGravePayoffs.has(c.code);
            return selectScore(c, options) - (redundant ? 235 : 0);
          })[0];
          if (!next || !Number.isFinite(next.score)) return fail('insufficient legal sends for the opposing Extra Deck effect');
          picked.push(next.index);
        }
        return emit({ indices: picked }, 'diversify Extra Deck triggers and preserve useful follow-up', options[picked[0]].code);
      }
      if (toggle && p.finishable) return finish();
      if (!toggle && p.min === 0) return emit({ indices: [] }, 'submit the empty optional native selection');
      const ranked = order(options, c => selected.some(x => same(x, c)) ? -Infinity : selectScore(c, options))
        .filter(x => Number.isFinite(x.score));
      const n = toggle ? 1 : p.min;
      if (ranked.length < n || !n) {
        if (p.cancelable && !selected.length && (hint === H.fieldFirst || p.opcode === 26 && this.summoning))
          return emit({ cancel: true }, 'decline an optional native selection with no suitable candidates');
        return fail(`uncovered card selection [${options.map(c => c.code + '@' + slot(c)).join(', ')}]`);
      }
      const chosen = ranked[0].item;
      if (sourceOwner === 0) {
        if (source === C.matrix && hint === H.hand && this.matrixFirst === undefined) this.matrixFirst = chosen.code;
        if (source === C.nadir && hint === H.grave) this.nadirLimit = atk(chosen);
        if ((source === C.calamity || source === C.macabre) && hint === H.summon) this.ritualPick = chosen;
        if (source === C.invocation && hint === H.summon) this.fusionPick = chosen.code;
        if (source === C.punishment && (hint === H.destroy || hint === H.target)) this.punishmentTarget = chosen;
        if (source === C.titaniklad && hint === H.operate) this.titanikladPick = chosen;
      }
      return emit({ indices: ranked.slice(0, n).map(x => x.index) }, `select for native hint ${hint}`, chosen.code);
    };

    const option = () => {
      if (!p.choices?.length || p.choices.some(c => !integer(c.value))) return fail('missing effect options');
      const score = (description: number) => {
        if (source === C.matrix || source === C.macabre) {
          const ownMode = id(source, source === C.matrix ? 3 : 1);
          const enemyMode = id(source, source === C.matrix ? 4 : 2);
          if (description === ownMode) {
            if (source !== C.matrix) return 20;
            if (possibleRciela.length && has(extra, C.ntss) && enemies.some(enemyCaster)) return 150;
            return Math.max(20, ...extra.map(c => sendValue(c) - 88));
          }
          if (description === enemyMode) {
            if (source !== C.matrix) return 100;
            return theirExtra === 0 ? -Infinity : riskyEnemyGrave ? 69 : 100;
          }
        }
        if (source === C.iris && [2, 3, 4].some(i => description === id(C.iris, i))) return irisModes(description % 16);
        if (source === C.titaniklad && (description === 1190 || description === 1152)) {
          const c = this.titanikladPick;
          return description === 1152 ? canExtend && c ? summonValue(c) + 20 : -Infinity :
            !this.drawLocked && c ? searchValue(c) + Number(c.code === C.fleurdelis && !ours) * 65 : -Infinity;
        }
        if (source === C.albaZoa && sourceOwner === 1) {
          if (description === id(C.albaZoa, 1)) return 80;
          if (description === id(C.albaZoa, 2)) {
            const dumpReward = extra.reduce((sum, c) => sum + Number(sendValue(c) >= 120), 0);
            return field.filter(c => type(c) & EXTRA_TYPES).reduce((s, c) => s + keepCard(c), 0) <
              Math.max(20, (Math.floor(extra.length / 2) - dumpReward) * 45) ? 110 : 20;
          }
        }
        return -Infinity;
      };
      const ranked = order(p.choices, c => score(c.descriptionId ?? artworkDescription(Number(c.label))));
      return Number.isFinite(ranked[0].score) ?
        emit({ value: ranked[0].item.value }, 'choose the highest-value offered effect mode', source) : fail('uncovered effect option');
    };

    switch (p.opcode) {
      case 10: case 11: case 16: return commands();
      case 12: {
        const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card });
        const description = p.description ?? p.card?.description;
        if (!code || !natural(description)) return fail('missing optional effect context');
        const location = p.card?.location ?? (code === C.matrix && effectIndex(code, description) === 2 ? SPELL : undefined);
        const candidates = own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location));
        const summons = description === 221 ? [this.normalBody, ...this.latestSummons] : [];
        const arrived = candidates.filter(c => summons.some(s => s && same(c, s)));
        const link = chain.findLast(e => e.owner === 0 && !e.disabled && e.card === code && e.description === description);
        const offered = p.card ? { ...p.card, code } :
          (arrived.length === 1 ? arrived[0] : undefined) ??
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : undefined);
        if (!offered) return fail(`cannot identify optional effect instance for ${code}/${description}`);
        const c = detail(offered);
        const priority = activation(c, description);
        if (priority === undefined) return fail(`uncovered optional effect ${c.code}/${description}`);
        return priority > 0 ? choose({ value: 1, label: '发动', card: c, descriptionId: description }, 'accept the offered effect') :
          emit({ value: 0 }, 'decline the offered effect', c.code);
      }
      case 13: {
        const description = p.description;
        if (!natural(description)) return fail('missing confirmation description');
        let yes: boolean;
        if (description === id(C.matrix)) yes = !this.drawLocked && deck.some(c => ritualCards.has(c.code));
        else if (this.invokedBuild && description === id(C.meltdown)) yes = aleisterInDeck;
        else if (description === id(C.matrix, 1)) yes = !this.drawLocked && enemies.length > 0 && deck.some(c => dogmatikaCards.has(c.code));
        else if (description === id(C.calamity)) yes = freeMonsterZone && extra.some(calamityMaterial);
        else if (description === id(C.macabre)) yes = theirExtra !== 0 || extra.length > 0;
        else if (description === id(C.fleurdelis, 2)) yes = enemies.some(c => tryNegate(c, false) > 0);
        else if (description === id(C.luluwalilith, 2)) yes = enemy.some(c => face(c) &&
          (c.location === MONSTER ? tryNegate(c, false) > 0 : removal(c, 'return', false) > 0));
        else if (description === id(C.typhon) && this.summoning?.code === C.typhon) yes = typhonPermission;
        else if ((description === 30 || description === 31) && lastAttack?.controller === 0) {
          const direct = atk(boosted(lastAttack));
          yes = description === 30 ? attackValue({ ...lastAttack, direct: !enemies.length }) > 0 :
            direct >= lp[1] || canBoostFusion(lastAttack) && direct + 1000 >= lp[1] ||
            direct > 0 && 50 + direct / 30 >= Math.max(0, ...enemies.map(c => battleValue(lastAttack, c)));
        } else return fail(`uncovered confirmation ${description}`);
        return emit({ value: Number(yes) }, 'answer the native effect or battle confirmation', source);
      }
      case 14: return option();
      case 15: case 20: case 26: return pick();
      case 18: case 24: {
        if (!natural(p.count) || !p.places?.length || p.places.length < Math.max(1, p.count) ||
          p.places.some(z => ![0, 1].includes(z.controller) || ![MONSTER, SPELL].includes(z.location) ||
            !natural(z.sequence) || z.sequence >= (z.location === MONSTER ? 7 : 8))) return fail('malformed zone selection');
        const sourceIsSpell = (type(this.active ?? { code: source ?? 0, controller: 0, location: SPELL }) & 6) !== 0;
        const nibiruToken = this.divinerBuild && source === C.nibiru && sourceOwner === 0 &&
          this.latestSummons.some(c => c.code === C.nibiru && c.controller === 0);
        const preferredController = source === C.iblee && sourceEffect === 1 || nibiruToken ? 1 : 0;
        const ordered = order(p.places, z => {
          const ownPlace = z.controller === preferredController ? 100 : 0;
          if (z.location === SPELL) return ownPlace + Number(sourceIsSpell) * 20 +
            ([13, 10, 9, 11, 14, 0, 0, 0][z.sequence]) - Number(this.impermColumns.has(z.sequence)) * 30;
          const extraSummon = this.summoning?.location === EXTRA &&
            (mainLinks.has(this.summoning.code) || this.summoning.code === C.artemis);
          return ownPlace + Number(!sourceIsSpell) * 20 + (extraSummon ? [8, 9, 7, 10, 11, 21, 20] : [15, 12, 17, 10, 14, 2, 1])[z.sequence];
        });
        return emit({ indices: ordered.slice(0, Math.max(1, p.count)).map(x => x.index) }, 'place in the highest-ranked offered zones');
      }
      case 19: {
        if (!p.code || !p.choices?.length || p.choices.some(o => ![1, 2, 4, 8].includes(o.value))) return fail('malformed position selection');
        const c = field.find(c => c.code === p.code) ?? this.latestSummons.find(c => c.code === p.code) ??
          detail({ code: p.code, controller: 0, location: MONSTER });
        const desired = this.divinerBuild && source === C.nibiru && sourceOwner === 0 && p.code === PRIMAL_BEING_TOKEN ? 4 : desiredPosition(c);
        const picked = [desired, desired === 4 ? 1 : 4, 8, 2].map(value => p.choices!.find(o => o.value === value)).find(o => o);
        return picked ? emit({ value: picked.value }, 'choose an offered battle position', c.code) : fail('no legal position');
      }
      case 21: case 25:
        if (!p.cards) return fail('missing native sort candidates');
        return emit({ indices: order(p.cards.map(detail), p.opcode === 21 ? sortPriority : () => 0).map(x => x.index) },
          p.opcode === 21 ? 'order simultaneous triggers and protect the ritual search' : 'preserve native card order');
      case 22: {
        if (!p.cards || !natural(p.count) || !natural(p.counterType) || p.cards.some(c => !natural(c.available)))
          return fail('malformed counter allocation');
        let remaining = p.count;
        const counts = p.cards.map(c => {
          const n = Math.min(c.available!, remaining);
          remaining -= n;
          return n;
        });
        return remaining === 0 ? emit({ counts }, 'allocate the requested native counters') : fail('insufficient native counters');
      }
      case 23: {
        if (!p.cards || !p.mandatory || !natural(p.min) || !natural(p.max) || !natural(p.target) || !p.target ||
          (p.mode !== 0 && p.mode !== 1) || p.max && p.max < p.min || p.mandatory.length + p.cards.length === 0)
          return fail('malformed native sum selection');
        const mandatory = p.mandatory.map(c => ({ index: -1, values: sumValues(detail(c)), cost: 0 }));
        const weighted = p.cards.map((c, index) => ({ index, values: sumValues(detail(c)), cost: 35 + keepCard(detail(c)) }))
          .filter(c => c.values.some(value => value > 0));
        if (mandatory.some(c => !c.values.some(value => value > 0))) return fail('invalid native sum contribution');
        const greater = p.mode === 1;
        const maximum = p.max || weighted.length;
        const fixed = mandatory.length && (greater || p.min === 0) ? materialGroup([], mandatory, p.target, 0, 0, greater) : undefined;
        const group = fixed ?? materialGroup(weighted, mandatory, p.target, p.min, maximum, greater);
        if (!group || (!mandatory.length && !group.indices.length) || group.indices.length + mandatory.length > 63)
          return fail('no legal native sum group');
        return emit({ indices: group.indices }, 'pay the native material sum');
      }
      case 132:
        if (p.choices?.some(o => o.value === 2)) return emit({ value: 2 }, 'choose scissors');
        return fail('missing rock-paper-scissors choices');
      case 140: case 141: {
        const flags = p.choices, n = p.count;
        if (!flags || !natural(n) || n < 1 || flags.length < n ||
          flags.some(o => !natural(o.value) || o.value === 0 || (o.value & (o.value - 1)) !== 0))
          return fail('malformed native flag declaration');
        return emit({ indices: order(flags, o => {
          const key = p.opcode === 140 ? 'race' : 'attribute';
          return enemies.filter(c => face(c) && c[key] === o.value).length * 20 -
            field.filter(c => c[key] === o.value).length * 15;
        }).slice(0, n).map(x => x.index) }, 'declare the most relevant offered flags');
      }
      case 142: {
        const target = source === C.crossout && (this.namedTarget ??
          namedAnswer({ code: C.crossout, controller: 0, location: SPELL }, lower));
        if (!target || !has(deck, target)) return fail('no legal Crossout name in the Main Deck');
        const allowed = (p.filters ?? []).filter((code, i, filters) => code > 0 && code < 0x40000000 &&
          filters[i + 1] === 0x40000100);
        const physical = native.cards.filter(c => c.controller === 0 && c.location === DECK && artworkCode(c.code) === target);
        const declared = p.filters?.length ? allowed.find(code => artworkCode(code) === target) :
          physical.find(c => c.code === target)?.code ?? physical[0]?.code;
        if (!declared) return fail('the native declaration filter excludes the Crossout name');
        return emit({ value: declared }, 'declare the public opposing card with a matching Main Deck copy', target);
      }
      case 143: {
        if (!p.choices?.length || p.choices.some(c => !integer(c.value) || !natural(Number(c.label))))
          return fail('malformed native number declaration');
        const number = order(p.choices, c => (Number(c.label) === 12 && source === C.calamity ? 200 : 0) + Number(c.label) / 1000)[0];
        return emit({ value: number.item.value }, 'select an offered native number');
      }
      default: return fail('unsupported native prompt');
    }
  }
}
