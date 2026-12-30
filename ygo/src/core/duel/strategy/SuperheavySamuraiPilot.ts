import { CardPolicy } from './SharedCardPolicy.ts';
import { artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import { hasLinkSummonZone, planLinkMaterials, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { isBattleAttackTargetPrompt, resolvePromptCardCode, solveSelectSum } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect,
  choosePublicCounter,
  publicEffectClearsBoard, publicEffectSpecialSummons,
  publicNegationTargetValue,
  PublicConfirmedSelection,
  PublicNamedNegation,
  publicSelectionDetails,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue,
  publicBattlePosition,
  publicFieldRemovalValue,
  publicGraveRemovalValue,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore,
  DD_CROW,
  DRAW_HAND_TRAPS,
  drawHandTrapScore,
  expandFieldFirstSelection,
  graveInterruptionScore,
  graveInterruptionTargetValue,
  HAND_TRAPS,
  isDrawTax,
  standardHandTrapScore,
  type UtilityCard,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const SUPERHEAVY_SAMURAI = {
  bike: 83334932, wakaushi: 82112494, benkei: 19510093, wagon: 34496660,
  piercer: 90361010, scales: 78391364, booster: 56727340, horns: 14624296,
  peacemaker: 95500396, regulus: 10604644,
  gamma: 38814750, driver: 49036338, veiler: 97268402, belle: 73642296,
  masurawo: 64193046, baronne: 84815190, accel: 30983281, stardust: 44508094,
  savage: 27548199, sarutobi: 76471944, omega: 74586817, gear: 28912357,
  unicorn: 38342335, elf: 27381364, genius: 22423493, ip: 65741786, scarecrow: 33918636,
  apollousa: 4280258, sp: 29301450, accesscode: 86066372,
  nibiru: HAND_TRAPS.nibiru, crow: DD_CROW,
  magnamhut: 33854624, druiswurm: 6637331, saronir: 60242223, disPater: 27572350,
} as const;
const C = SUPERHEAVY_SAMURAI;
const bystials = new Set<number>([C.magnamhut, C.druiswurm, C.saronir]);
const engine = new Set<number>([
  C.bike, C.wakaushi, C.benkei, C.wagon, C.piercer, C.scales, C.booster,
  C.horns, C.peacemaker, C.masurawo, C.sarutobi, C.scarecrow,
]);
const counterCards = new Set<number>([C.baronne, C.savage, C.regulus, C.gamma, HAND_TRAPS.ash, C.belle, C.apollousa, C.disPater]);
const bosses = new Set<number>([C.baronne, C.savage, C.regulus, C.masurawo, C.sarutobi, C.stardust, C.apollousa, C.disPater]);
const defenseAttack = new Map<number, number>([[C.wagon, 1800], [C.sarutobi, 2800], [C.masurawo, 4000]]);
const HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64, DECK = 1;
const EFFECT = 0x20, TOKEN = 0x4000, EXTRA_DECK_MONSTER = 0x4802040, DRAGON = 8192;
const TUNER = 0x1000, LINK = 0x4000000, SYNCHRO = 0x2000, PENDULUM = 0x1000000, MACHINE = 32;
const lightOrDark = (c: UtilityCard) => Boolean((c.attribute ?? 0) & 48);
const NIGHTMARE_PAIN = 65261141;
const EVENLY_MATCHED = 15693423;
const mikankoEquipped = new Set([95515789, 77608643, 31173519]);
const yubelMonsters = new Set([78371393, 90829280, 80453041, 4779091, 31764700, 47172959]);
const yubelBattleBurn = new Set([78371393, 4779091, 31764700, 47172959]);

type Card = UtilityCard & {
  description?: number; direct?: boolean; forced?: boolean; tribute?: number;
  level?: number; rank?: number; link?: number; linkMarker?: number;
  available?: number; parameter?: number; lscale?: number; rscale?: number; setcode?: number | string | bigint;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; code?: number; card?: Card & { sequence: number };
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  mode?: number; target?: number; min?: number; max?: number; count?: number;
  finishable?: boolean; cancelable?: boolean; forced?: boolean;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; counts?: Record<number, number>[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Chain = PublicEffect & { resolved?: boolean };
type Trace = { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number; taxDraws: number } & Decision;

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const tuner = (c: Card) => Boolean((c.type ?? 0) & TUNER);
const link = (c: Card) => Boolean((c.type ?? 0) & LINK);
const pendulum = (c: Card) => Boolean((c.type ?? 0) & PENDULUM);
const effect = (code: number, description?: number) =>
  description !== undefined && Math.floor(description / 16) === code ? description % 16 : -1;
const scale = (c: Card) => c.code === C.wakaushi ? 8 : c.code === C.benkei ? 1 : c.lscale ?? c.rscale ?? -1;
type Address = Pick<UtilityCard, 'controller' | 'location' | 'sequence'>;
const slot = (a: Address, b: Address) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const slotKey = (c: Address) => `${c.controller}:${c.location}:${c.sequence}`;
const battlePower = (c: Card) =>
  (c.position ?? 0) & 4 && !((c.status ?? 0) & 1) && defenseAttack.has(c.code)
    ? c.defense ?? defenseAttack.get(c.code)! : c.attack ?? 0;
const order = <T>(items: readonly T[], score: (item: T) => number) =>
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

function arrowZones(sequence?: number): number[] {
  return sequence === 5 ? [0, 2] : sequence === 6 ? [2, 4] : [];
}

export class SuperheavySamuraiPilot {
  private readonly cardPolicy = new CardPolicy();
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly trace: Trace[] = [];
  private readonly confirmed = new PublicConfirmedSelection();
  private readonly named = new PublicNamedNegation();
  private readonly chains = new Map<number, Chain>();
  private readonly used = new Set<string>();
  private readonly enemyUsed = new Set<string>();
  private readonly summoned = new Set<number>();
  private readonly enemyGammaBodies = new Set<string>();
  private readonly attacks = new Map<string, number>();
  private readonly equipTargets = new Map<string, Address>();
  private readonly impermColumns = new Set<number>();
  private cursor = 0;
  private hint = 0;
  private selectionHintSource?: number;
  private normalSummons = 0;
  private pendulumUsed = false;
  private pendulumPending = false;
  private wakaushiLock = false;
  private drawLocked = false;
  private ownTax = false;
  private readonly enemyTaxes = new Map<number, number>();
  private readonly summonOrigins = new Map<string, number>();
  private readonly summonBatch = new Set<string>();
  private turn = 0;

  private tax(sources: readonly number[], normal = false) {
    if (this.drawLocked) return 0;
    const count = (id: number) => this.enemyTaxes.get(id) ?? 0;
    return (normal ? 0 : count(HAND_TRAPS.maxx)) +
      (sources.includes(HAND) ? count(DRAW_HAND_TRAPS.purulia) : 0) +
      (!normal && sources.some(loc => loc === DECK || loc === EXTRA) ? count(DRAW_HAND_TRAPS.fuwalos) : 0) +
      (!normal && sources.some(loc => loc === GRAVE || loc === BANISHED) ? count(DRAW_HAND_TRAPS.nyalus) : 0);
  }
  private directAttacksLocked = false;
  private taxDraws = 0;
  private resolving?: number;
  private active?: Card;
  private summonTarget?: number;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private attacker?: Card;
  private attackRequired = false;
  private materials: Card[] = [];
  private wakaTarget?: Card;

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(Number.isInteger)))
      throw new Error('Expected main and extra deck arrays of card IDs');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'superheavysamurai', stage: 'development', trace: this.trace };
  }

  private resetTurn() {
    this.used.clear();
    this.enemyUsed.clear();
    this.summoned.clear();
    this.enemyGammaBodies.clear();
    this.attacks.clear();
    this.impermColumns.clear();
    this.normalSummons = this.taxDraws = 0;
    this.pendulumUsed = this.pendulumPending = this.wakaushiLock = false;
    this.drawLocked = this.ownTax = false;
    this.enemyTaxes.clear();
    this.summonOrigins.clear();
    this.summonBatch.clear();
    this.directAttacksLocked = this.attackRequired = false;
    this.attacker = undefined;
    this.selectionHintSource = undefined;
    this.wakaTarget = undefined;
  }

  private observe(messages: Message[], turn: number) {
    if (messages.length < this.cursor) throw new Error('Duel message history regressed');
    const events = messages.slice(this.cursor);
    if (turn !== this.turn && !events.some(e => e.opcode === 40)) this.resetTurn();
    this.turn = turn;
    for (const message of events) {
      const b = Uint8Array.from(message.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (b[0] !== message.opcode) throw new Error(`Invalid event ${message.opcode} at ${message.index ?? '?'}`);
      const v = new DataView(b.buffer);
      const code = () => v.getUint32(1, true) & 0x7fffffff;
      this.confirmed.observe(message.opcode, b);
      switch (message.opcode) {
        case 1:
          throw new Error(`Native RETRY at ${message.index ?? '?'}`);
        case 2:
          if (b[1] === 3) this.hint = v.getUint32(3, true);
          if (b[1] === 10) this.selectionHintSource = v.getUint32(3, true);
          if (b[1] === 11 && b.length >= 7) {
            const chain = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
            if (chain && !chain.disabled && chain.card === HAND_TRAPS.imperm) {
              const mask = v.getUint32(3, true);
              const viewer = b[2];
              for (let i = 0; i < 5; i++) {
                if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
                if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
              }
            }
          }
          break;
        case 40:
          this.resetTurn();
          break;
        case 41:
          this.selectionHintSource = undefined;
          break;
        case 50: {
          if (b.length < 17) break; // Opponent-private movement is redacted.
          const reason = v.getUint32(13, true);
          if (b[6] === MONSTER) this.summonOrigins.delete(`${b[5]}:${MONSTER}:${b[7]}`);
          if (b[9] === 0 && b[10] === MONSTER && b[6] !== MONSTER)
            this.summonOrigins.set(`0:${MONSTER}:${b[11]}`, b[6]);
          if (b[5] === 1 && b[6] === MONSTER && (b[9] !== 1 || b[10] !== MONSTER || b[7] !== b[11]))
            this.enemyGammaBodies.delete(slotKey({ controller: 1, location: MONSTER, sequence: b[7] }));
          if (b[6] === MONSTER && (b[5] !== b[9] || b[6] !== b[10] || b[7] !== b[11])) {
            if (b[5] === 0) this.attacks.delete(`0:${MONSTER}:${b[7]}`);
            for (const [key, target] of this.equipTargets)
              if (target.controller === b[5] && target.location === MONSTER && target.sequence === b[7])
                this.equipTargets.delete(key);
          }
          if (b[6] === SPELL && (b[5] !== b[9] || b[6] !== b[10] || b[7] !== b[11]))
            this.equipTargets.delete(slotKey({ controller: b[5], location: b[6], sequence: b[7] }));
          if (b[10] === 32 && (b[12] & 5)) {
            const chain = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
            if (chain && !chain.disabled) this.named.observeBanish(chain.card, code(), b[6], turn);
          }
          // A monster set also spends the normal summon, but lacks a summon event.
          if (b[5] === 0 && b[6] === HAND && b[10] === MONSTER && b[9] === 0 && (b[12] & 10) && (reason & 0x1000000))
            this.normalSummons++;
          break;
        }
        case 60:
        case 62:
          this.pendingSummon = { code: code(), controller: b[5], location: b[6], sequence: b[7], position: b[8] };
          if (message.opcode === 60 && b[5] === 0) {
            this.normalSummons++;
            this.taxDraws += this.tax([HAND], true);
            this.summonOrigins.delete(slotKey(this.pendingSummon));
          }
          if (message.opcode === 62 && b[5] === 0) {
            this.summoned.add(code());
            this.summonBatch.add(slotKey(this.pendingSummon));
          }
          if (message.opcode === 62 && b[5] === 1 && (code() === C.gamma || code() === C.driver) &&
              this.resolving !== undefined && this.chains.get(this.resolving)?.card === C.gamma)
            this.enemyGammaBodies.add(slotKey(this.pendingSummon));
          break;
        case 61:
        case 63:
          if (message.opcode === 63 && this.summonBatch.size) {
            this.taxDraws += this.tax([...this.summonBatch].map(key => this.summonOrigins.get(key) ?? 0));
            for (const key of this.summonBatch) this.summonOrigins.delete(key);
            this.summonBatch.clear();
            this.pendulumPending = false;
          }
          this.recentSummon = this.pendingSummon;
          this.pendingSummon = undefined;
          break;
        case 70: {
          const card = code();
          const description = v.getUint32(12, true);
          const index = effect(card, description);
          const owner = b[9];
          const chain: Chain = { key: String(b[16]), card, description, effect: index, owner, location: b[6], sequence: b[7] };
          if (owner === 0 && counterCards.has(card)
              && (index === 1 && card !== C.disPater ||
                index === 0 && (card === C.apollousa || card === C.disPater) ||
                card === C.gamma || card === HAND_TRAPS.ash || card === C.belle))
            chain.counterTarget = [...this.chains.values()].at(-1)?.key;
          this.chains.set(b[16], chain);
          (owner === 0 ? this.used : this.enemyUsed).add(`${card}:${Math.max(0, index)}:${b[6]}`);
          break;
        }
        case 83: {
          const chain = [...this.chains.values()].at(-1);
          if (chain && this.resolving === undefined && !chain.resolved) {
            const targets = [...(chain.targets ?? [])];
            for (let i = 2; i + 3 < b.length; i += 4) {
              const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
              if (!targets.some(t => slot(t, target))) targets.push(target);
            }
            chain.targets = targets;
          }
          break;
        }
        case 93:
          this.equipTargets.set(slotKey({ controller: b[1], location: b[2], sequence: b[3] }),
            { controller: b[5], location: b[6], sequence: b[7] });
          break;
        case 95:
          this.equipTargets.delete(slotKey({ controller: b[1], location: b[2], sequence: b[3] }));
          break;
        case 72:
          this.resolving = b[1];
          break;
        case 75:
        case 76: {
          const chain = this.chains.get(b[1]);
          if (chain) chain.disabled = true;
          break;
        }
        case 73: {
          const chain = this.chains.get(b[1]);
          if (chain) {
            chain.resolved = true;
            if (!chain.disabled) {
              if (chain.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
              if (isDrawTax(chain.card)) {
                if (chain.owner === 0) this.ownTax = true;
                else this.enemyTaxes.set(chain.card, (this.enemyTaxes.get(chain.card) ?? 0) + 1);
              }
              if (chain.owner === 0 && chain.card === C.wakaushi && chain.location === MONSTER && chain.effect === 1)
                this.wakaushiLock = true;
              if (chain.owner === 0 && chain.card === C.sp && chain.effect === 0)
                this.directAttacksLocked = true;
            }
          }
          this.resolving = undefined;
          break;
        }
        case 74:
          this.chains.clear();
          this.resolving = undefined;
          this.active = undefined;
          this.wakaTarget = undefined;
          this.selectionHintSource = undefined;
          break;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): Decision {
    state = artworkView(state);
    this.observe(artworkMessages(messages), state.turn);
    const p = state.prompt;
    if (!p || p.retry || (p.player !== undefined && p.player !== 0))
      throw new Error('Expected a current, non-retry prompt for the pilot');
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    const own = state.cards.filter(c => c.controller === 0);
    const enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === MONSTER && face(c));
    const hand = own.filter(c => c.location === HAND);
    const grave = own.filter(c => c.location === GRAVE);
    const enemies = enemy.filter(c => c.location === MONSTER);
    const spells = own.filter(c => c.location === SPELL);
    const scales = spells.filter(c => face(c) && pendulum(c) && [0, 4, 6, 7].includes(c.sequence ?? -1));
    const extra = own.filter(c => c.location === EXTRA && !face(c));
    const chain = [...this.chains.values()].filter(e => !e.resolved);
    const top = chain.at(-1);
    const opposing = top?.owner === 1 && !top.disabled && !top.resolved ? top : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const active = resolving?.owner === 0 ? resolving : undefined;
    const delayedSource = p.opcode === 15 && (
      this.hint === 506 && this.selectionHintSource === C.magnamhut ||
      this.hint === 527 && this.selectionHintSource === C.sp
    ) ? this.selectionHintSource : undefined;
    const promptCode = p.opcode === 12 ? resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card }) : undefined;
    const source = promptCode ?? active?.card ?? delayedSource ?? this.active?.code;
    const sourceEffect = active?.effect ?? (source === undefined ? -1 : effect(source, this.active?.description));
    const ours = state.turnPlayer === 0;
    const taxed = this.enemyTaxes.size > 0 && !this.drawLocked;
    const canSpecial = !taxed || this.taxDraws === 0;
    const tax = (...sources: number[]) => this.tax(sources);
    const canExtend = (...sources: number[]) => !tax(...sources) ||
      this.taxDraws === 0 && tax(...sources) === 1 && !field.some(c => bosses.has(c.code));
    const canGeneric = !this.wakaushiLock;
    const frame: UtilityFrame = { ...state, chains: chain, used: this.used, enemyUsed: this.enemyUsed, plannedSpecialSummons: canSpecial };
    const utility = { drawLocked: this.drawLocked, protectedCards: bosses, graveDependent: true, allowProactiveNegation: false };
    const has = (id: number, ...locations: number[]) => own.some(c => c.code === id && locations.includes(c.location));
    const used = (id: number, location: number, n = 0) => this.used.has(`${id}:${n}:${location}`);
    const detail = (c: Card): Card => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const enemyField = enemy.filter(c => c.location === MONSTER || c.location === SPELL);
    const enemyBackrow = enemyField.filter(c => c.location === SPELL);
    const enemyElves = enemies.filter(c => c.code === C.elf && face(c) && !((c.status ?? 0) & 1));
    const removal = (c: Card, mode: 'destroy' | 'return' | 'banish' | 'send' = 'destroy', nativeOffered = false) =>
      !nativeOffered && c.location === MONSTER && enemyElves.some(elf => arrowZones(elf.sequence).includes(c.sequence ?? -1))
        ? -1 : publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode, targeted: !nativeOffered });
    const unicornRemoval = (c: Card) =>
      state.turn === 1 && this.enemyGammaBodies.has(slotKey(c)) ? 0 : removal(c, 'return');
    const threatSpell = enemyBackrow.some(c => removal(c) > 0);
    const graveTarget = (c: Card) => graveInterruptionTargetValue(c, frame);
    const allBanished = state.cards.filter(c => c.location === BANISHED);
    const banished = allBanished.filter(face);
    const banishForBystial = (c: Card) => {
      const immediate = c.controller === 1 ? graveTarget(c) : 25;
      const disruptive = chain.some(e => e.owner === 1 && !e.disabled && e.targets?.some(t => slot(t, c)));
      const body = hand.find(x => bystials.has(x.code));
      const disRoute = canGeneric && !tax(EXTRA) && body && synchroPlan(C.disPater, [...field, body]);
      const revive = disRoute && c.controller === 0 && lightOrDark(c) && !((c.type ?? 0) & EXTRA_DECK_MONSTER) ?
        (c.code === C.druiswurm ? 115 : bystials.has(c.code) ? 78 : 35) : 0;
      return immediate + revive + Number(disruptive) * 135 -
        (c.race === MACHINE && has(C.regulus, HAND) && grave.filter(x => x.race === MACHINE).length <= 1 ? 75 : 0);
    };
    const bystialReady = () => canGeneric && canExtend(HAND) && hand.some(c => bystials.has(c.code) &&
      [C.disPater, C.baronne, C.savage].some(id => synchroPlan(id, [...field, c]))) &&
      state.cards.some(c => c.location === GRAVE && lightOrDark(c) && banishForBystial(c) > 0);
    const spThreat = enemyField.some(c => removal(c, 'banish') > 0 &&
      !(state.turn === 1 && this.enemyGammaBodies.has(slotKey(c)))) ||
      enemy.some(c => c.location === GRAVE && graveTarget(c) >= 80);
    const equippedWith = (host: Card, id: number) => spells.some(c => {
      const target = this.equipTargets.get(slotKey(c));
      return c.code === id && target !== undefined && slot(host, target);
    });
    const crow = field.find(c => c.code === C.scarecrow);
    const piercerHost = field.find(c => equippedWith(c, C.piercer));
    const crowFeedsSearch = (c: Card) => c.code === C.piercer || piercerHost !== undefined && slot(c, piercerHost);
    const genius = field.find(c => c.code === C.genius);
    const liveGenius = has(C.regulus, DECK) && !this.drawLocked;
    const waxAvailable = has(C.wakaushi, HAND, SPELL) && !used(C.wakaushi, SPELL);
    const lowAvailable = has(C.benkei, HAND, SPELL, DECK);
    const normalFree = this.normalSummons === 0;
    const searchOpen = !this.drawLocked;
    const comboBody = (c: Card) => engine.has(c.code) && !bosses.has(c.code);
    const expend = (c: Card) =>
      bosses.has(c.code) ? -1600 : crowFeedsSearch(c) && searchOpen ? 180 :
      c.code === C.scarecrow ? 150 : c.code === C.wakaushi ? 130 : c.code === C.accel ? 100 :
      c.code === C.genius && !this.pendulumUsed && liveGenius ? -450 :
      c.code === C.ip || c.code === C.elf || c.code === C.sp ? -180 :
      c.code === C.druiswurm ? 140 : c.code === C.bike ? 60 : 90;
    const discard = (c: Card) =>
      c.code === C.driver ? 600 : c.code === C.gamma && field.length ? 410 :
      c.code === C.bike && used(C.bike, HAND) ? 380 :
      c.code === C.scales && !used(C.scales, MONSTER) && crow ? 350 :
      hand.filter(h => h.code === c.code).length >= 2 ? 280 :
      c.code === C.horns && state.turn === 1 ? 190 : comboBody(c) ? 20 :
      c.code === HAND_TRAPS.maxx ? 80 : c.code === C.regulus ? -200 : 140;

    const synchroPlan = (id: number, pool = field, consumable?: Card): Card[] | undefined => {
      const level = extra.find(x => x.code === id)?.level;
      if (!level) return;
      return bestGroup(pool, 2, pool.length, c => expend(c) - 115, group => {
        const tuners = group.filter(tuner);
        if (tuners.length !== 1 || group.reduce((sum, c) => sum + (c.level ?? 0), 0) !== level) return false;
        if (id === C.sarutobi && (tuners[0].race !== MACHINE || group.some(c => !tuner(c) && !engine.has(c.code)))) return false;
        if (id === C.disPater && group.some(c => !tuner(c) && c.race !== DRAGON)) return false;
        return !group.some(c => bosses.has(c.code) && c !== consumable);
      });
    };
    const geniusZones = (materials: readonly Address[]) => {
      const remaining = state.cards.filter(c => c.location === MONSTER && !materials.some(m => slot(c, m)));
      if (remaining.some(c => c.controller === 0 && (c.sequence ?? 0) >= 5)) return [];
      return [5, 6].filter(seq =>
        !remaining.some(c => c.sequence === (c.controller === 0 ? seq : 11 - seq) && (c.sequence ?? 0) >= 5) &&
        arrowZones(seq).every(z => !remaining.some(c => c.controller === 0 && c.sequence === z)));
    };
    const linkPlan = (id: number, requireIp = false): Card[] | undefined => {
      const table: Record<number, LinkMaterialRule> = {
        [C.scarecrow]: { rating: 1, min: 1, max: 1, eligible: c => engine.has(c.code) },
        [C.genius]: { rating: 2, min: 2, max: 2, eligible: c => c.race === MACHINE },
        [C.ip]: { rating: 2, min: 2, max: 2, eligible: c => !link(c) },
        [C.elf]: { rating: 2, min: 2, max: 2, group: xs => xs.some(c => c.link === 2 || (c as Card).rank === 2 || (c as Card).level === 2) },
        [C.unicorn]: { rating: 3, min: 2, max: 3, differentNames: true },
        [C.apollousa]: { rating: 4, min: 2, max: 4, differentNames: true, eligible: c => !((c.type ?? 0) & TOKEN) },
        [C.sp]: { rating: 2, min: 2, max: 2, eligible: c => Boolean((c.type ?? 0) & EFFECT) },
        [C.accesscode]: {
          rating: 4, min: 2, max: 4, eligible: c => Boolean((c.type ?? 0) & EFFECT), group: xs => xs.some(link),
        },
      };
      const rule = table[id];
      if (!rule) return;
      const modernLink = id === C.sp || id === C.accesscode || id === C.apollousa;
      return planLinkMaterials(field.filter(c => !bosses.has(c.code) && c.code !== C.scarecrow &&
        !(c.code === C.elf && this.summoned.has(c.code)) && (id !== C.genius || c.code !== C.accel) &&
        (id === C.unicorn || requireIp || c.code !== C.ip) &&
        (id === C.unicorn || modernLink && (this.pendulumUsed || !liveGenius) || c.code !== C.genius)), {
        ...rule,
        group: group => (!requireIp || group.some(c => c.code === C.ip)) &&
          (!rule.group || rule.group(group)) && (id === C.genius
            ? geniusZones(group).length > 0 : hasLinkSummonZone(state.cards, group)),
      }, c => id === C.apollousa ? expend(c) + 650 :
        id === C.accesscode ? expend(c) - 180 + (c.link ?? 0) * 100 :
        id === C.sp && spThreat && ((c.type ?? 0) & EXTRA_DECK_MONSTER) ? expend(c) + 300 : expend(c) - 110);
    };
    const viablePend = (c: Card) => {
      const level = c.level ?? 0;
      return level > 1 && level < 8 && (canGeneric || engine.has(c.code)) && c.code !== C.regulus && c.code !== C.gamma;
    };
    const pendCount = (after: readonly Card[] = []) =>
      hand.filter(viablePend).length + (has(C.wakaushi, EXTRA) && !has(C.wakaushi, SPELL) ? 1 : 0) +
      (after.some(c => c.code === C.piercer) && searchOpen ? 1 : 0);
    const accelReady = () => {
      const plan = synchroPlan(C.accel);
      if (!plan) return false;
      return grave.some(c => tuner(c) && (c.level ?? 9) <= 2) ||
        plan.some(c => tuner(c) && (c.level ?? 9) <= 2) ||
        field.some(c => tuner(c) && c.level === 2 && !plan.some(x => slot(c, x)));
    };
    const regulusReady = canGeneric && canExtend(HAND) && has(C.regulus, HAND) && grave.some(c => c.race === MACHINE);
    const levelTenPayoff = (id: number) => id === C.disPater ?
      (banished.some(x => x.controller === 1) ? 440 : 385) : id === C.baronne ? 430 :
      id === C.savage && grave.some(link) ? 410 : id === C.masurawo ? 352 : id === C.sarutobi ? 330 :
      id === C.omega ? 320 : id === C.stardust ? 305 : 0;
    const quickSynchro = (bridge?: Card, released?: Card) => {
      const remaining = field.filter(x => !released || !slot(released, x));
      const body = bridge && { ...bridge, location: MONSTER, sequence: released?.sequence ?? 9, position: 1,
        level: bridge.level ?? 8, race: bridge.race ?? DRAGON };
      const pool = body ? [...remaining, body] : remaining;
      return order(extra.filter(x => x.code !== C.accel && x.code !== bridge?.code && levelTenPayoff(x.code) > 0),
        x => {
          const group = synchroPlan(x.code, pool, body ?? field.find(c => c.code === C.stardust));
          return group ? levelTenPayoff(x.code) - group.reduce((n, c) => n + Math.max(0, 100 - expend(c)), 0) / 8 : -1;
        }).find(x => x.score > 0);
    };
    const sarutobiReady = !!synchroPlan(C.sarutobi);
    const readyDamage = () => field.some(c => battlePower(c) >= 1500 ||
      c.code === C.wagon && !((c.status ?? 0) & 1));
    const extraScore = (c: Card): number => {
      const id = c.code;
      if (tax(EXTRA) && (id !== C.sarutobi || this.taxDraws + tax(EXTRA) > 2 || field.some(x => bosses.has(x.code)))) {
        const starterCrow = id === C.scarecrow && this.taxDraws === 0 && !waxAvailable &&
          field.some(x => x.code === C.piercer) && searchOpen;
        const stoppingBoss = [C.baronne, C.disPater, C.savage, C.masurawo, C.stardust].some(code => id === code) &&
          canExtend(EXTRA) && field.length >= 2;
        if (!starterCrow && !stoppingBoss) return -1;
      }
      if (!canGeneric && !engine.has(id)) return -1;
      if (has(id, MONSTER)) return -1;
      if (link(c) && !linkPlan(id)) return -1;
      if ((c.type ?? 0) & SYNCHRO && !synchroPlan(id)) return -1;
      switch (id) {
        case C.baronne: return 425;
        case C.disPater:
          return banished.some(x => x.controller === 1 || lightOrDark(x)) ? 426 : 405;
        case C.savage: return grave.some(link) ? 395 : -1;
        case C.accel: return accelReady() && !tax(EXTRA) &&
          [C.baronne, C.disPater].some(code => has(code, EXTRA)) ? 414 : -1;
        case C.masurawo: return state.turn > 1 ? 413 : 371;
        case C.sarutobi: return taxed ? 410 : threatSpell ? 393 : 352;
        case C.stardust: return enemyField.length || !has(C.savage, EXTRA) ? 349 : -1;
        case C.omega: return (state.counts?.[1]?.[HAND] ?? 1) > 0 ? 347 : -1;
        case C.scarecrow: {
          const plan = linkPlan(id)!;
          const bridge = searchOpen && plan.some(crowFeedsSearch) && !used(C.peacemaker, SPELL) &&
            (has(C.peacemaker, HAND, DECK) || !waxAvailable);
          if (!crow && bridge)
            return !used(C.scarecrow, MONSTER) && (has(C.peacemaker, HAND, DECK) || taxed) ? 434 : 375;
          if (!taxed && !crow && plan.length === field.length && !waxAvailable && state.turn > 1 &&
              !used(C.scarecrow, MONSTER) && hand.length >= 2 && !readyDamage()) return 145;
          return -1;
        }
        case C.genius: {
          const plan = linkPlan(id)!;
          const hasArrows = geniusZones(plan).length > 0;
          if (scales.length === 2 && !this.pendulumUsed && liveGenius && !regulusReady && pendCount(plan) >= 2 && hasArrows)
            return 408;
          if (!crow && !this.pendulumUsed && scales.length === 2 && pendCount(plan) >= 1 &&
              plan.some(x => x.code === C.piercer) && hasArrows) return 363;
          return -1;
        }
        case C.elf:
          return grave.some(x => x.level === 2 && x.code !== C.gamma) ? 358 : -1;
        case C.ip:
          if (has(C.sp, EXTRA) && field.filter(c => !bosses.has(c.code) && c.code !== C.scarecrow).length >= 3)
            return 362;
          return has(C.unicorn, EXTRA) && (field.some(x => link(x) && x.code !== C.scarecrow) ||
            grave.some(x => x.level === 2) && has(C.elf, MONSTER) || field.length >= 4) ? 355 : -1;
        case C.unicorn:
          return hand.length && enemyField.some(x => unicornRemoval(x) > 30) ? 391 : -1;
        case C.apollousa:
          return (linkPlan(id)?.length ?? 0) >= 3 ? 385 : -1;
        case C.sp: {
          const plan = linkPlan(id)!;
          if (preservesDirectLethal()) return -1;
          if (spThreat && plan.some(x => (x.type ?? 0) & EXTRA_DECK_MONSTER)) return 396;
          return !has(C.ip, MONSTER) && (this.pendulumUsed || scales.length < 2 && !waxAvailable) ? 350 : -1;
        }
        case C.accesscode: {
          const materials = linkPlan(id)!;
          const damage = 2300 + Math.max(...materials.map(x => x.link ?? 0)) * 1000;
          return ours && state.turn > 1 && state.phase === 4 &&
            (enemyField.some(x => removal(x, 'destroy', true) > 0) || damage >= state.lp[1]) ? 440 : -1;
        }
        case C.gear:
          return searchOpen && !this.pendulumUsed && !waxAvailable && !has(C.wakaushi, MONSTER, SPELL) ? 360 : -1;
        default: return -1;
      }
    };

    const counter = (c: Card, mode: 'effect_chain' | 'monster_chain', value: number, cost: number, minimumPriority = 55) =>
      opposing && choosePublicCounter(chain, [{
        id: String(c.code), card: c.code, value,
        source: { controller: 0, location: c.location, sequence: c.sequence ?? 0 },
        capability: { mode, negation: c.code === C.regulus || c.code === C.disPater ? 'effect' : 'activation', cost, minimumPriority,
          flexibility: mode === 'effect_chain' ? 3 : 1 },
      }], frame).action === 'counter' ? value : -1;
    const replacement = (c: Card) => {
      if (!engine.has(c.code) || c.code === C.masurawo || c.code === C.sarutobi) return -1000;
      if (c.code === C.piercer && searchOpen) return 140;
      if (c.code === C.scarecrow) return 90;
      return expend(c) - (scales.some(x => slot(c, x)) ? 135 : 0);
    };
    const canRevive = grave.some(c => engine.has(c.code) && c.code !== C.scarecrow);
    const levelTwoGrave = grave.some(c => c.level === 2 && c.code !== C.gamma);
    const ipSpReady = has(C.sp, EXTRA) && !!linkPlan(C.sp, true);
    const ipReady = has(C.unicorn, EXTRA) && hand.length > 0 && !!linkPlan(C.unicorn, true);
    const threatened = (c: Card) => !!opposing && (publicEffectClearsBoard(opposing) ||
      !!opposing.targets?.some(t => slot(c, t)));
    const spTemporaryTarget = (c: Card) => {
      if (c.controller === 0)
        return threatened(c) ? 1000 - expend(c) : expend(c);
      const sourceBonus = opposing?.location === MONSTER && opposing.sequence === c.sequence ? 160 : 0;
      return 500 + removal(c, 'banish', true) + sourceBonus;
    };
    const directPower = () => field.reduce((sum, c) => sum + (ready(c) ?
      battlePower(c) * ((equippedWith(c, C.horns) ? 2 : 1) - attackCount(c)) : 0), 0);
    const preservesDirectLethal = () => ours && state.turn > 1 && state.phase <= 128 &&
      !enemies.length && !this.directAttacksLocked && directPower() >= state.lp[1];
    const therionCost = (x: Card) => {
      const packedSet = BigInt(x.setcode ?? 0);
      const therion = x.code === C.regulus || [21727231, 48806195, 57111330, 75290703, 83610035, 84332527].includes(x.code) ||
        [0n, 16n, 32n, 48n].some(shift => (packedSet >> shift & 0xfffn) === 0x179n);
      if (!therion || x.controller !== 0 || ![HAND, MONSTER, SPELL].includes(x.location) ||
          x.location === SPELL && !face(x) || x.code !== C.regulus && x.type !== undefined &&
          !(x.type & 1) && x.location !== SPELL) return Infinity;
      return x.location === SPELL ? 10 : x.location === HAND ? 29 :
        threatened(x) ? 27 : 68 + Math.max(0, battlePower(x)) / 100;
    };
    const peacemakerHost = field.some(c => c.code !== C.peacemaker && comboBody(c) &&
      (c.code === C.piercer || (!waxAvailable && !field.some(x => x.code === C.wakaushi) &&
        !has(C.wagon, HAND) && !has(C.piercer, HAND) && !has(C.bike, HAND))));
    const genericRoute = () => {
      const free = own.filter(c => c.location === MONSTER && (c.sequence ?? 0) < 5).length < 5;
      const projected = [
        ...hand.filter(c => comboBody(c) && normalFree && (c.level ?? 9) <= 4),
        ...own.filter(c => c.code === C.wakaushi && c.location === SPELL && waxAvailable && lowAvailable && canExtend(SPELL)),
        ...grave.filter(c => crow && !used(C.scarecrow, MONSTER) && canExtend(GRAVE) && canRevive &&
          comboBody(c) && hand.some(x => discard(x) >= 100)),
        ...hand.filter(c => c.code === C.booster && canExtend(SPELL) && field.some(comboBody) && !used(C.booster, SPELL)),
      ];
      const canConvert = (pool: Card[]) => extra.some(x => !engine.has(x.code) &&
        ((x.type ?? 0) & SYNCHRO ? Boolean(synchroPlan(x.code, pool)) && levelTenPayoff(x.code) > 0 :
          x.code === C.ip && pool.filter(c => !link(c) && !bosses.has(c.code)).length >= 2 && has(C.sp, EXTRA) && pool.length >= 3 ||
          x.code === C.elf && pool.length >= 2 && levelTwoGrave && pool.some(c => c.level === 2) &&
            hasLinkSummonZone(state.cards, [])));
      if (extra.some(c => !engine.has(c.code) && extraScore(c) > 0) || regulusReady || bystialReady()) return true;
      if (!canGeneric || !free) return false;
      if (projected.some((c, i) => canConvert([...field, { ...c, location: MONSTER, sequence: 10 + i }]))) return true;
      if (!this.pendulumUsed && scales.length === 2 && !tax(HAND)) {
        const pend = hand.filter(viablePend).map((c, i) => ({ ...c, location: MONSTER, sequence: 20 + i }));
        if (pend.length && canConvert([...field, ...pend])) return true;
      }
      return false;
    };
    const wakaFallback = () => {
      const pool = [...hand, ...own.filter(c => c.location === DECK)].filter(c => comboBody(c) && c.code !== C.wakaushi);
      const rooms = 5 - own.filter(c => c.location === MONSTER && (c.sequence ?? 0) < 5).length;
      return rooms > 0 ? pool.find((c, i) => {
        if (!canExtend(c.location) || !hand.some(cost => !slot(cost, c) &&
            Boolean((cost.type ?? 1) & 1) && discard(cost) >= 100)) return false;
        const bodies = [...field, { ...c, location: MONSTER, sequence: 30 + i }];
        const makesBoss = (next: Card[]) =>
          [C.sarutobi, C.masurawo].some(id => synchroPlan(id, next));
        return makesBoss(bodies) || c.code === C.scales && rooms >= 2 && !used(C.scales, MONSTER) && !tax(GRAVE) &&
          grave.some(x => comboBody(x) && (x.level ?? 0) > 0 && (x.level ?? 0) <= 4 &&
            makesBoss([...bodies, { ...x, location: MONSTER, sequence: 50 }]));
      }) : undefined;
    };
    const ashHitsBenkei = ours && opposing?.card === HAND_TRAPS.ash && chain.at(-2)?.owner === 0 &&
      chain.at(-2)?.card === C.benkei && chain.at(-2)?.location === SPELL;
    const benkeiCanExtend = canSpecial && (
      (!this.pendulumUsed && scales.length === 2) ||
      (has(C.booster, DECK) && !used(C.booster, SPELL) && field.some(comboBody)) ||
      (has(C.peacemaker, DECK) && !used(C.peacemaker, SPELL) && !!crow) ||
      (normalFree && !field.some(comboBody) && has(C.piercer, DECK))
    );
    const firstMirrorWakaushi = !ours && state.turn === 2 && opposing?.card === C.wakaushi &&
      opposing.location === SPELL;
    const spellColumn = (seq?: number) => seq === 6 ? 0 : seq === 7 ? 4 : (seq ?? -1);
    const hasSafeScaleZone = [0, 4].some(col =>
      !this.impermColumns.has(col) && !spells.some(x => spellColumn(x.sequence) === col));
    const geniusOwnLoss = (x: Card) => {
      if (bosses.has(x.code)) return 160;
      if (x.code === C.sp || x.code === C.ip || x.code === C.elf) return 110;
      if (scales.some(s => slot(s, x)))
        return x.code === C.wakaushi && !used(C.wakaushi, SPELL) ||
          x.code === C.benkei && !used(C.benkei, SPELL) || !this.pendulumUsed ? 120 : 35;
      if (x.location === SPELL)
        return x.code === C.booster && !used(C.booster, SPELL) || x.code === C.peacemaker ? 75 : 15;
      if (x.code === C.scarecrow || x.code === C.accel || used(x.code, MONSTER)) return 15;
      return x.code === C.wagon && !used(C.wagon, MONSTER, 1) || x.code === C.scales && !used(C.scales, MONSTER) ? 55 : 25;
    };
    const activation = (raw: Card, description = raw.description): number => {
      const c = detail(raw);
      const id = c.code;
      const n = effect(id, description);
      const loc = c.location;
      if (((c.status ?? 0) & 1) || this.named.active(id, state.turn) ||
          loc === SPELL && this.impermColumns.has(spellColumn(c.sequence))) return -1;
      if (bystials.has(id) && loc === HAND) {
        if (!canGeneric) return -1;
        const disruption = graveInterruptionScore(c, frame);
        if (disruption !== undefined && disruption > 0 && (canExtend(HAND) ||
            opposing && assessPublicEffect(opposing, frame).priority >= 100)) return disruption + 35;
        if (!canExtend(HAND)) return -1;
        const fuel = state.cards.some(x => x.location === GRAVE && lightOrDark(x) && banishForBystial(x) > 0);
        if (!fuel) return -1;
        if (ours) {
          const materials = [...field, c];
          return id === C.magnamhut || [C.disPater, C.baronne, C.savage].some(x => synchroPlan(x, materials)) ||
            state.turn > 1 && !field.length ? 416 : -1;
        }
        return state.phase === 512 && id === C.magnamhut && !this.drawLocked ? 160 : -1;
      }
      if (loc === HAND && pendulum(c) && description === 1160) {
        if (scales.length >= 2 || scales.some(x => scale(x) === scale(c)) || !hasSafeScaleZone) return -1;
        if (id === C.wakaushi && !used(id, SPELL) && has(C.benkei, DECK) && canExtend(SPELL)) return 475;
        if (id === C.benkei && (waxAvailable || has(C.wakaushi, EXTRA, MONSTER, SPELL) || field.some(comboBody))) return 447;
        if (id === C.wakaushi && !this.pendulumUsed && scales.length === 1 && pendCount() > 1 && canSpecial) return 441;
        return -1;
      }
      switch (id) {
        case C.apollousa:
          return counter(c, 'monster_chain', 252, (c.attack ?? 0) <= 800 ? 14 : 5, 55);
        case C.sp:
          if (n === 1) {
            const canSave = field.some(threatened);
            const disrupt = opposing?.location === MONSTER &&
              enemies.some(x => face(x) && x.sequence === opposing.sequence && removal(x, 'banish') >= 65);
            return canSave || disrupt && field.some(x => x.code !== C.sp && expend(x) >= 60) ? 215 : -1;
          }
          return spThreat && !preservesDirectLethal() &&
            (!ours || state.phase === 256 || enemyField.some(x => removal(x, 'banish') > 0) ||
              directPower() < 1600 || opposing && enemy.some(x => x.location === GRAVE &&
                opposing.targets?.some(t => slot(t, x)))) ? 488 : -1;
        case C.accesscode:
          if (n === 0 || p.opcode === 12 && description === 221) return 489;
          return n === 1 && ours && enemyField.some(x => removal(x, 'destroy', true) > 0) &&
            (grave.some(link) || field.some(x => link(x) && x.code !== id && x.code !== C.ip && !bosses.has(x.code)))
            ? 480 : -1;
        case C.disPater:
          if (n === 0) return allBanished.some(x => x.controller === 1) ? counter(c, 'monster_chain', 246, 5, 55) : -1;
          if (n === 1) {
            const target = opposing?.location === MONSTER ? enemies.find(x => x.sequence === opposing.sequence) : undefined;
            return target && allBanished.some(x => x.controller === 0) && removal(target) > 0 &&
              (assessPublicEffect(opposing!, frame).removalStops || removal(target) >= 85) ? 206 : -1;
          }
          return ours && canGeneric && canExtend(BANISHED) && banished.some(lightOrDark) &&
            (banished.some(x => x.controller === 0 && bystials.has(x.code)) ||
              allBanished.filter(x => x.controller === 1).length > 1 ||
              banished.some(x => lightOrDark(x) && x.controller === 0)) ? 440 : -1;
        case C.magnamhut:
          return !this.drawLocked && [...grave, ...own.filter(x => x.location === DECK)]
            .some(x => x.code !== id && x.race === DRAGON) ? 487 : -1;
        case C.druiswurm:
          return loc === GRAVE && enemies.some(x => removal(x, 'send') > 0) ? 468 : -1;
        case C.saronir:
          return loc === GRAVE && own.some(x => x.location === DECK && x.code !== id && bystials.has(x.code)) ? 463 : -1;
        case C.crow:
          return graveInterruptionScore(c, frame) ?? -1;
        case C.nibiru:
          if (!canGeneric || taxed) return -1;
          break;
        case C.gamma:
          return !this.wakaushiLock && (!taxed || (this.taxDraws === 0 && opposing?.card === HAND_TRAPS.maxx))
            ? counter(c, 'monster_chain', 256, 0, ours ? 40 : 55) : -1;
        case C.baronne:
          if (n === 1) {
            if (ashHitsBenkei && !benkeiCanExtend) return -1;
            if (firstMirrorWakaushi && opposing.effect === 0) return 250;
            return counter(c, 'effect_chain', 232, 16);
          }
          if (n === 2 || state.phase === 2 && p.opcode === 12) return used(id, MONSTER, 1) && canSpecial && grave.some(x => x.code === C.regulus || x.code === C.savage) ? 303 : -1;
          return n === 0 && ours && enemyField.some(x => removal(x) > 0) ? 478 : -1;
        case C.savage:
          return n === 1 ? counter(c, 'effect_chain', 240, 8) : 489;
        case C.regulus:
          if (loc === HAND) return canExtend(HAND) && canGeneric && grave.some(x => x.race === MACHINE) ? 448 : -1;
          if (!opposing) return -1;
          const cost = Math.min(...own.map(therionCost));
          const threat = assessPublicEffect(opposing, frame).priority;
          if (!Number.isFinite(cost) || threat < (cost >= 68 ? 112 : 60) &&
              !field.some(x => !slot(x, c) && bosses.has(x.code) && threatened(x))) return -1;
          return counter(c, 'effect_chain', cost >= 68 ? 196 : 222, cost, 60);
        case C.stardust:
          if (loc === GRAVE) return canExtend(GRAVE) ? 365 : -1;
          return opposing && (publicEffectClearsBoard(opposing) || opposing.targets?.some(t =>
            field.some(x => slot(x, t) && bosses.has(x.code)))) ? counter(c, 'effect_chain', 237, 8, 50) : -1;
        case C.bike: {
          if (loc === HAND) return searchOpen ? 491 : -1;
          const leveled = field.filter(x => x.race === MACHINE && (x.level ?? 0) > 0)
            .map(x => ({ ...x, level: (x.level ?? 0) + 2 }));
          const improves = leveled.some(x => [C.baronne, C.savage, C.masurawo, C.sarutobi].some(id =>
            (canGeneric || engine.has(id)) && !synchroPlan(id) &&
            synchroPlan(id, field.map(body => slot(body, x) ? x : body))));
          return ours && canSpecial && improves && !accelReady() ? 382 : -1;
        }
        case C.wakaushi:
          if (loc === EXTRA || loc === 32) return scales.length < 2 && !scales.some(x => scale(x) === 8) ? 490 : -1;
          if (loc === SPELL) return canExtend(SPELL) ? 483 : -1;
          // The monster ignition is a last route to a Superheavy board.
          return loc === MONSTER && n === 1 && !genericRoute() && wakaFallback() ? 305 : -1;
        case C.benkei:
          if (loc === EXTRA) return scales.length < 2 && !scales.some(x => scale(x) === 1) ? 486 : -1;
          if (loc === SPELL) return searchOpen ? 472 : -1;
          return loc === HAND && n === 1 && canExtend(HAND) ? 383 : -1;
        case C.wagon:
          if (n === 0 || description === 221) return ((c.position ?? 0) & 1) ? 481 : -1;
          return n === 1 && searchOpen ? 467 : -1;
        case C.piercer:
          if (loc === GRAVE) return searchOpen ? 495 : -1;
          if (loc !== HAND && loc !== MONSTER) return -1;
          if (field.some(x => x.code === C.wagon) && !crow && searchOpen && !has(C.piercer, SPELL) &&
              (!waxAvailable || !has(C.piercer, MONSTER))) return 456;
          if (state.turn > 1 && enemies.some(x => (x.position ?? 0) & 12) && field.some(x => defenseAttack.has(x.code))) return 367;
          return -1;
        case C.scarecrow:
          return canExtend(GRAVE) && canRevive && hand.some(x => discard(x) >= 100) &&
            (!has(C.peacemaker, HAND, SPELL) || has(C.scales, GRAVE) ||
              hand.some(x => discard(x) >= 350) && has(C.piercer, GRAVE)) ? 459 : -1;
        case C.peacemaker:
          if (loc === SPELL) return canExtend(DECK) ? 465 : -1;
          return canExtend(DECK) && (crow || peacemakerHost && (loc === HAND || loc === MONSTER)) ? 463 : -1;
        case C.scales:
          return canExtend(GRAVE) ? 492 : -1;
        case C.booster:
          if (loc === SPELL) return (!tax(SPELL) || canExtend(SPELL) && sarutobiReady) && (!tax(EXTRA) || sarutobiReady) ? 437 : -1;
          return canExtend(SPELL) && (!has(C.booster, SPELL) || !used(id, SPELL)) &&
            (loc === HAND || (!field.some(tuner) && field.some(x => x.code === C.piercer))) ? 436 : -1;
        case C.horns: {
          const goodHost = field.some(x => defenseAttack.has(x.code) && battlePower(x) > 0);
          if (loc === SPELL) return canExtend(SPELL) && (state.turn === 1 || !goodHost || state.phase === 256) ? 411 : -1;
          if (ours && state.turn > 1 && state.phase === 4 && goodHost) return 430;
          return canSpecial && !taxed && loc === HAND && state.turn === 1 && !has(C.horns, SPELL) &&
            (scales.length < 2 || this.pendulumUsed) ? 380 : -1;
        }
        case C.accel:
          if (n === 0 || p.opcode === 12 && description === 221) return canExtend(GRAVE) && canGeneric ? 494 : -1;
          const bridge = extra.find(x => x.code === C.stardust);
          return canGeneric && bridge && [4, 256].includes(state.phase) && (!ours || threatened(c)) &&
            (!tax(EXTRA) || threatened(c)) && quickSynchro(bridge, c) ? 365 : -1;
        case C.sarutobi:
          return threatSpell ? (opposing ? 204 : 469) : -1;
        case C.masurawo:
          if (description === 96 || this.hint === 521 && n !== 0)
            return own.some(x => (x.location === SPELL || x.location === MONSTER) && replacement(x) > 0) ? 252 : -1;
          return !this.drawLocked && hand.length < 3 ? 209 : -1;
        case C.genius: {
          if (n === 1 || p.opcode === 12 && description === 221) return searchOpen ? 487 : -1;
          if (!ours) return -1;
          const oppBest = Math.max(-1, ...enemyField.filter(x => face(x) && !((x.status ?? 0) & 1))
            .map(x => publicNegationTargetValue(x, frame)));
          if (oppBest < 65) return -1;
          const ownTargets = own.filter(x => (x.location === MONSTER || x.location === SPELL) && face(x) &&
            !slot(x, c) && !((x.status ?? 0) & 1) && (x.location === SPELL || Boolean((x.type ?? EFFECT) & EFFECT)));
          if (!ownTargets.length) return -1;
          return oppBest - Math.min(...ownTargets.map(geniusOwnLoss)) >= 20 ? 474 : -1;
        }
        case C.elf:
          if (!canExtend(GRAVE) || !canGeneric) return -1;
          if (ours) return levelTwoGrave && (state.phase === 256 || field.length < 4) ? 433 : -1;
          return levelTwoGrave || enemies.length && grave.some(x => x.code === C.ip) ? 201 : -1;
        case C.ip:
          if (firstMirrorWakaushi && opposing.description === 1160) return -1;
          return !ours && canGeneric && (
            ipSpReady && (spThreat || threatened(c)) ||
            ipReady && enemyField.some(x => unicornRemoval(x) >= 45)
          ) ? 213 : -1;
        case C.unicorn:
          return enemyField.some(x => unicornRemoval(x) > 0) ? 488 : -1;
        case C.gear:
          return n !== 1 && searchOpen ? 458 : -1;
        case C.omega:
          if (loc === MONSTER && n === 0) return (state.counts?.[1]?.[HAND] ?? 1) > 0 ? 342 : -1;
          return loc === GRAVE ? 332 : own.some(x => x.location === 32 && x.code === C.driver) ? 332 : -1;
      }
      // Wait for a body to close the opponent's empty-field Gamma window.
      const enemySummon = chain.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e));
      if (id === HAND_TRAPS.maxx && (this.drawLocked || this.ownTax ||
          !enemySummon && (!enemies.length || state.phase === 256 || state.phase === 512))) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours || field.length > 0, protectBoard: field.some(x => bosses.has(x.code)),
        preserveLightRoute: false, priorityFieldTargets: bosses, breakingBoard: ours,
        minimumAshThreat: opposing?.card === HAND_TRAPS.maxx && ours ? 0 : 50, minimumFieldThreat: 45,
      });
      if (standard !== undefined)
        return id === HAND_TRAPS.ash && standard > 0 && opposing?.card === HAND_TRAPS.maxx && ours ? 270 : standard;
      if (id === C.veiler && opposing && assessPublicEffect(opposing, frame).priority < 45) return -1;
      return drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked, ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: taxed, canContinueWithoutSearch: this.taxDraws > 0 && field.length > 0,
      }) ?? additionalHandTrapScore(c, frame, utility, this.recentSummon) ?? -1;
    };

    const battleCards = state.cards.map(c => {
      const equipTarget = c.location === SPELL ? this.equipTargets.get(slotKey(c)) : undefined;
      return equipTarget ? { ...c, equipTarget } : c;
    });
    const enemyEquipped = (host: Card) => Boolean((host as { equipped?: boolean }).equipped) ||
      state.cards.some(c => c.location === SPELL && face(c) && (() => {
        const target = this.equipTargets.get(slotKey(c));
        return target !== undefined && slot(host, target);
      })());
    const position = (c: Card) => defenseAttack.has(c.code) ? 4 :
      publicBattlePosition(c, battleCards, ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128);
    const attackCount = (c: Card) => this.attacks.get(slotKey(c)) ?? 0;
    const ready = (c: Card) => (battlePower(c) > 0 && (((c.position ?? 0) & 1) || defenseAttack.has(c.code))) &&
      attackCount(c) < (equippedWith(c, C.horns) ? 2 : 1);
    const damage = (a: Card, b: Card) => {
      const defending = Boolean((b.position ?? 0) & 12);
      if (defending && (!equippedWith(a, C.piercer) || !b.code)) return 0;
      return Math.max(0, battlePower(a) - (defending ? b.defense ?? 0 : b.attack ?? 0));
    };
    const evalBattleCards = battleCards.map(c => {
      const target = 'equipTarget' in c ? c.equipTarget : undefined;
      return {
        ...c,
        equipTarget: target && target.sequence !== undefined
          ? { controller: target.controller, location: target.location, sequence: target.sequence }
          : undefined,
      };
    });
    const battle = (a: Card, b: Card) => {
      const base = publicBattleAttackValue({ ...a, attack: battlePower(a) }, b, { cards: evalBattleCards });
      if (base <= 0) return base;
      const hit = damage(a, b);
      if (hit >= state.lp[1]) return 20000 + hit;
      const otherCanClear = field.some(x => !slot(x, a) && ready(x) && battlePower(x) < battlePower(a) &&
        publicBattleAttackValue({ ...x, attack: battlePower(x) }, b, { cards: evalBattleCards }) > 0);
      const followup = enemies.length === 1 && ((b.position ?? 0) & 12) && !equippedWith(a, C.piercer) &&
        field.some(x => !slot(x, a) && ready(x)) ? (4500 - battlePower(a)) / 35 : 0;
      return base + hit / 20 + followup - (otherCanClear ? 115 : 0);
    };
    const inBattle = state.phase >= 8 && state.phase <= 128;
    const nightmarePain = enemyBackrow.some(c => c.code === NIGHTMARE_PAIN && face(c) && !((c.status ?? 0) & 1));
    const painTargets = nightmarePain ? enemies.filter(c => face(c) && yubelMonsters.has(c.code)) : [];
    const battleTargets = painTargets.length ? painTargets : enemies;
    const replayBattleValue = (a: Card, b: Card, required: boolean) => {
      const power = battlePower(a);
      const defending = Boolean((b.position ?? 0) & 12);
      const targetPower = b.code ? (defending ? b.defense : b.attack) ?? 0 : 1850;
      const activeYubel = face(b) && yubelMonsters.has(b.code) && !((b.status ?? 0) & 1);
      const activeMikanko = face(b) && !((b.status ?? 0) & 1) && mikankoEquipped.has(b.code) && enemyEquipped(b);
      const burn = activeYubel && yubelBattleBurn.has(b.code) && !defending ? Math.max(0, a.attack ?? 0) : 0;
      const reflected = nightmarePain && face(b) && yubelMonsters.has(b.code) || activeMikanko ? damage(a, b) : 0;
      const avoidsDamage = a.code === C.scarecrow && !((a.status ?? 0) & 1) &&
        grave.every(c => !((c.type ?? 0) & 6));
      const lpLoss = burn + (avoidsDamage ? 0 : Math.max(0, targetPower - power) + reflected);
      const bodyLoss = !defending && targetPower >= power;
      const gain = activeYubel || reflected ? 0 : battle(a, b);
      if (lpLoss >= state.lp[0]) return -1e8 - lpLoss;
      if (gain >= 20000) return gain + 1e6;
      return required ? -lpLoss * 100 - (bodyLoss ? 600 - expend(a) / 10 : 0) + gain / 100 :
        gain - lpLoss / 10 - (bodyLoss ? Math.max(25, 90 - expend(a) / 10) : 0);
    };
    const requiredAttackValue = (c: Card) =>
      c.direct && !this.directAttacksLocked ? Math.max(0, battlePower(c)) / 100 :
        Math.max(-1e9, ...battleTargets.map(target => replayBattleValue(c, target, true)));
    const declaredAttacker = this.attacker;
    const currentAttacker = declaredAttacker && field.find(c => c.code === declaredAttacker.code && slot(c, declaredAttacker));

    const fail = (why: string): never => {
      throw new Error(`SuperheavySamurai turn ${state.turn} opcode ${p.opcode} hint ${this.hint} source ${source ?? '-'}: ${why}`);
    };
    const emit = (answer: Answer, reason: string, card?: number) => {
      this.trace.push({ turn: state.turn, phase: state.phase, opcode: p.opcode,
        hint: this.hint, source, card, taxDraws: this.taxDraws, answer, reason });
      return { answer, reason };
    };
    const choose = (o: Choice, reason: string, requiredAttack = false) => {
      if (o.card) {
        const c = detail(o.card);
        this.active = { ...c, description: o.descriptionId ?? o.card.description };
        if (o.label === '特殊召唤') {
          this.summonTarget = c.code;
          this.materials = c.location === EXTRA ? link(c) ? linkPlan(c.code) ?? [] : synchroPlan(c.code) ?? [] : [];
          if (c.location === SPELL) {
            this.pendulumUsed = this.pendulumPending = true;
            this.summonTarget = undefined;
          }
        }
        if (o.label === '通常召唤') this.summonTarget = c.code;
        if (o.label === '攻击') {
          this.attacker = c;
          this.attackRequired = requiredAttack;
          this.attacks.set(slotKey(c), attackCount(c) + 1);
        }
        if (c.code === C.wakaushi && c.location === MONSTER && effect(c.code, this.active?.description) === 1)
          this.wakaTarget = wakaFallback();
      }
      return emit({ value: o.value }, reason, o.card?.code);
    };

    const commandPrompt = () => {
      const choices = p.choices ?? [];
      if (!choices.length) fail('Empty command prompt');
      for (const o of choices) {
        const cardLabels = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['发动', '攻击'] :
          ['发动', '通常召唤', '特殊召唤', '改变表示形式', '覆盖怪兽', '覆盖魔法／陷阱', ...(inBattle ? ['攻击'] : [])];
        const controls = p.opcode === 16 ? ['不连锁／继续'] : ['进入战斗阶段', '进入主要阶段 2', '结束回合', '洗切手牌'];
        if (!(o.card ? cardLabels : controls).includes(o.label)) fail(`Unexpected command ${o.label}`);
      }
      if (p.opcode === 10 || p.opcode === 11 && inBattle) {
        const mandatoryAttack = publicRequiredAttack(choices, o => requiredAttackValue(detail(o.card!)));
        if (mandatoryAttack) return choose(mandatoryAttack, 'resolve mandatory attack with minimum battle loss', true);
      }
      const forced = choices.filter(x => x.card?.forced);
      const ranked = order(forced.length ? forced : choices, o => {
        if (!o.card) return -1;
        const c = detail(o.card);
        const id = c.code;
        switch (o.label) {
          case '发动':
          case '连锁发动': return activation(o.card, o.descriptionId);
          case '通常召唤':
            if ((c.level ?? (id === C.benkei ? 8 : 0)) >= 5) return -1;
            if (id === C.wagon && normalFree && !used(id, MONSTER, 1)) return 451;
            if (id === C.piercer && normalFree) return 453;
            if (id === C.scales && normalFree && canRevive && canExtend(GRAVE)) return 449;
            if (id === C.wakaushi && normalFree && !waxAvailable && field.some(x => x.level === 4 && !tuner(x))) return 386;
            if (normalFree && !taxed && comboBody(c) && id !== C.peacemaker && has(C.peacemaker, HAND) &&
              !field.some(comboBody) && has(C.wagon, DECK)) return 387;
            if (id === C.bike && normalFree && field.some(x => x.level === 4) && canSpecial) return 385;
            if (normalFree && canSpecial && !taxed && comboBody(c) && field.some(x => x.code === C.accel || x.level === 4)) return 379;
            if (normalFree && state.turn > 1 && state.phase === 256 && !field.length && comboBody(c) &&
                (id !== C.peacemaker || hand.some(x => comboBody(x) && x.code !== id))) return 152;
            return -1;
          case '特殊召唤':
            if (c.location === SPELL) {
              const sources = [...hand.filter(viablePend), ...own.filter(x => x.location === EXTRA && face(x) && viablePend(x))]
                .map(x => x.location);
              return sources.length && canExtend(...sources) ? (genius && liveGenius ? 444 : 404) : -1;
            }
            if (c.location === EXTRA) return extraScore(c);
            return id === C.scales && canExtend(HAND) ? 452 : -1;
          case '改变表示形式':
            return (c.position ?? 0) !== position(c) && (defenseAttack.has(id) || ours && state.turn > 1 && battlePower(c) > 1000) ? 90 : -1;
          case '攻击':
            if (c.direct && !this.directAttacksLocked) return battlePower(c) > 0 ? 1000 + battlePower(c) + (battlePower(c) >= state.lp[1] ? 20000 : 0) : -1;
            return Math.max(-1, ...battleTargets.map(e => replayBattleValue(c, e, false)));
          default: return -1;
        }
      });
      if (ranked[0]?.score > 0 || forced.length) return choose(ranked[0].item,
        ranked[0].item.label === '攻击' ? 'attack with native battle power' : 'advance Superheavy Samurai route');
      if (p.opcode === 16) {
        const pass = choices.find(x => !x.card && x.value === -1);
        if (pass && !p.forced) return choose(pass, 'hold interaction for a stronger window');
        if (p.forced && ranked[0]?.item.card && choices.filter(x => x.card).length === 1)
          return choose(ranked[0].item, 'resolve mandatory effect');
        fail('No legal chain pass or forced candidate');
      }
      const phase = ours && state.turn > 1 && state.phase === 4 && (field.some(ready) ||
        !field.length && hand.some(c => comboBody(c))) ? '进入战斗阶段' :
        state.phase >= 8 && state.phase <= 128 ? '进入主要阶段 2' : '结束回合';
      const next = choices.find(o => o.label === phase) ?? choices.find(o => o.label === '结束回合' || o.label === '进入主要阶段 2') ??
        choices.find(o => o.label === '进入战斗阶段');
      if (!next) return fail('No legal phase transition');
      return choose(next, taxed ? 'end within the remaining draw budget' : 'advance phase');
    };

    const search = (c: Card): number => {
      const id = c.code;
      if (source === C.genius && id === C.regulus) return 1000;
      if (taxed) {
        if (id === C.wakaushi && !has(id, HAND, MONSTER, SPELL)) return 960;
        if (id === C.bike && !has(id, HAND) && !used(id, HAND)) return 900;
        return id === C.piercer ? 850 : id === C.peacemaker ? 810 : 200;
      }
      const needWakaushi = !has(C.wakaushi, HAND, MONSTER, SPELL, EXTRA);
      if (id === C.bike && source === C.piercer && needWakaushi && !used(id, HAND) && has(C.wakaushi, DECK)) return 995;
      if (id === C.wakaushi && needWakaushi && lowAvailable && !used(id, SPELL)) return 990;
      if (id === C.piercer && !has(id, HAND, MONSTER, SPELL) && (normalFree || source === C.wagon)) return 970;
      if (id === C.peacemaker && !has(id, HAND, SPELL) && !used(id, SPELL) &&
          (crow || has(C.piercer, HAND, MONSTER, SPELL) && has(C.scarecrow, EXTRA))) {
        const needBike = !used(C.bike, HAND) && !has(C.bike, HAND, GRAVE, MONSTER) && has(C.bike, DECK);
        return crow && !needWakaushi && needBike && source === C.piercer ? 900 : 960;
      }
      if (id === C.bike && !has(id, HAND) && !used(id, HAND)) return 950;
      if (id === C.wagon && normalFree && !has(id, HAND, MONSTER) && !used(id, MONSTER, 1)) return 925;
      if (id === C.booster && !has(id, HAND, MONSTER, SPELL) && !used(id, SPELL)) return 920;
      if (id === C.scales && !has(id, HAND, MONSTER) && !used(id, MONSTER) &&
          (normalFree || !this.pendulumUsed && scales.length === 2)) return 915;
      if (id === C.horns && !has(id, HAND, MONSTER, SPELL) && state.turn > 1 &&
          (field.some(x => defenseAttack.has(x.code)) || synchroPlan(C.masurawo))) return 975;
      if (id === C.piercer && !has(id, HAND)) return 860;
      if (id === C.wakaushi && !has(id, HAND) && !this.pendulumUsed && scales.length === 2) return 855;
      if (id === C.horns && !has(id, HAND, SPELL)) return 850;
      if (id === C.benkei && !has(id, HAND, SPELL) && !lowAvailable && !this.pendulumUsed) return 820;
      return has(id, HAND) ? 0 : 180 + (viablePend(c) ? 30 : 0);
    };
    const revive = (c: Card): number => {
      if (c.code === C.piercer && searchOpen) return 900;
      if (c.code === C.wakaushi && !has(C.wakaushi, MONSTER)) return 850;
      if (c.code === C.bike && !field.some(x => x.level === 2 && tuner(x))) return 830;
      if (c.code === C.wagon && !used(C.wagon, MONSTER, 1) && searchOpen) return 820;
      if (c.code === C.scales && !used(C.scales, MONSTER)) return 890;
      if (c.code === C.masurawo) return 930;
      if (c.code === C.sarutobi && threatSpell) return 910;
      if (c.code === C.ip && !ours) return 960;
      return 200 + (c.level ?? 0) * 10;
    };
    const pendValue = (c: Card) => {
      if (!viablePend(c)) return -1000;
      if (c.code === C.scales && canRevive && !used(C.scales, MONSTER)) return 950;
      if (c.code === C.wakaushi) return 880;
      if (c.code === C.piercer) return searchOpen ? 870 : 650;
      if (c.code === C.wagon && !used(C.wagon, MONSTER, 1)) return 860;
      if (c.code === C.bike) return used(C.bike, HAND) ? 850 : 780;
      if (c.code === C.booster || c.code === C.horns) return 740;
      if (bystials.has(c.code)) return 720;
      if (c.code === C.driver) return 700;
      // Preserve hand interaction once there are already enough bodies for the trigger.
      return 150 + (tuner(c) ? 45 : 0);
    };
    const boardTarget = (c: Card, mode: 'destroy' | 'return') => {
      if (c.controller === 1) return 2000 + removal(c, mode, true);
      if (bosses.has(c.code)) return -5000;
      if (scales.some(x => slot(x, c))) return -3000;
      if (mode === 'destroy' && c.code === C.piercer && searchOpen) return 500;
      return expend(c) - battlePower(c) / 50;
    };
    const isAttackTarget = p.opcode === 15 && this.hint === 549 && !!currentAttacker && !!p.cards &&
      p.cards.every((c): c is Card & { sequence: number } => c.sequence !== undefined) &&
      isBattleAttackTargetPrompt(ours, inBattle, chain.length, p.min ?? 0, p.max ?? 0, p.cards);
    const selectValue = (raw: Card): number => {
      const c = detail(raw), id = c.code;
      const hint = this.hint;
      if (isAttackTarget) return replayBattleValue(currentAttacker!, c, this.attackRequired);
      if (resolving?.owner === 1 && resolving.card === EVENLY_MATCHED && p.opcode === 15 &&
          (hint === 503 || hint === 0) && c.controller === 0) {
        if (c.location === SPELL) return scales.some(x => slot(x, c)) ? (id === C.wakaushi ? 3400 : 4200) : 4800;
        const keep = bosses.has(id)
          ? ([C.baronne, C.savage, C.regulus, C.apollousa, C.disPater].includes(id as never) ? 4500 : 4000)
          : [C.sp, C.ip, C.elf].includes(id as never)
            ? 3500
            : [C.wakaushi, C.wagon, C.piercer, C.scales, C.bike].includes(id as never)
              ? 2800
              : id === C.genius
                ? 2400
                : 1200;
        return 5000 - keep - Math.min(400, battlePower(c) / 20);
      }
      if (hint === 520 && c.controller === 0 && c.location === MONSTER)
        return expend(c) - Math.max(0, battlePower(c), c.attack ?? 0) / 20 - Math.max(0, c.defense ?? 0) / 50;
      if ([512, 513, 533].includes(hint)) return expend(c) + (this.materials.some(x => slot(x, c)) ? 10000 : 0);
      if (hint === 519 || hint === 532) return id === C.piercer ? 600 : expend(c);
      if (hint === 501) return discard(c);
      if (source === C.crow && hint === 503) return graveTarget(c);
      if (source !== undefined && bystials.has(source) && hint === 503) return banishForBystial(c);
      if (source === C.magnamhut && hint === 506)
        return (id === C.druiswurm ? 650 : 500) + (c.location === GRAVE ? 30 : 0) - (has(id, HAND) ? 300 : 0);
      if (source === C.druiswurm && hint === 504) return removal(c, 'send', true);
      if (source === C.saronir && hint === 504)
        return (id === C.druiswurm ? 650 : 500) - (has(id, GRAVE) ? 300 : 0);
      if (source === C.disPater && hint === 507)
        return 250 - (c.controller === 1
          ? (face(c) ? Math.max(0, publicGraveRemovalValue({ ...c, location: GRAVE }, frame)) : -10)
          : (face(c) && lightOrDark(c) ? 100 + battlePower(c) / 100 : 0));
      if (source === C.sp && hint === 503) {
        if (sourceEffect === 1) return spTemporaryTarget(c);
        if (c.controller === 0) return c.location === GRAVE ? -500 : -1000 + expend(c);
        return c.location === GRAVE ? 500 + graveTarget(c) : 1000 + removal(c, 'banish', true);
      }
      if (source === C.sp && hint === 527) return battlePower(c) / 10 - expend(c);
      if (source === C.accesscode && hint === 551) return (c.link ?? 0) * 1000;
      if (source === C.accesscode && hint === 503)
        return c.location === GRAVE ? 1000 - (c.link ?? 0) * 20 : c.code === C.accesscode ? -5000 : expend(c);
      if (source === C.accesscode && hint === 502) return removal(c, 'destroy', true);
      if (hint === 502 && (source === C.baronne || source === C.sarutobi)) return boardTarget(c, 'destroy');
      if (hint === 507 && source === C.unicorn) return boardTarget(c, 'return');
      if (hint === 521) return replacement(c);
      if (hint === 506) return search(c);
      if (hint === 527 && source === C.wakaushi) return id === C.benkei ? 1000 : -1000;
      if (hint === 518) {
        if (source === C.peacemaker) return id === C.scarecrow ? 1000 : id === C.piercer ? 900 : expend(c);
        if (source === C.piercer) return id === C.wagon ? 1000 : defenseAttack.has(id) ? battlePower(c) / 4 : expend(c);
        if (source === C.horns) return battlePower(c);
        if (source === C.booster) {
          if (field.some(tuner)) return (tuner(c) ? 500 : 0) + expend(c);
          return (c.level === 4 ? 500 : 0) + expend(c);
        }
        if (source === C.savage) return (c.link ?? 0) * 100 + (c.attack ?? 0) / 100;
        if (source === C.regulus) return id === C.piercer ? 600 : id === C.bike ? 30 : 350;
      }
      if (hint === 509) {
        if (source === C.disPater && c.location === BANISHED)
          return (tuner(c) ? 190 : 0) + (id === C.druiswurm ? 240 : 0) + battlePower(c) / 20;
        if (source === C.gamma && id === C.driver && c.controller === 0 && [HAND, DECK, GRAVE].includes(c.location))
          return c.location === HAND ? 1000 : c.location === DECK ? 900 : 800;
        if (this.pendulumPending) return pendValue(c);
        if (source === C.peacemaker || source === C.wakaushi && sourceEffect === 1) {
          const fallback = source === C.wakaushi ? this.wakaTarget ?? wakaFallback() : undefined;
          if (fallback && slot(c, fallback)) return 1200;
          if (id === C.wakaushi && !has(id, MONSTER, SPELL, HAND) && !has(C.benkei, SPELL) && source === C.peacemaker) return 815;
          if (id === C.scales && !used(id, MONSTER) && canRevive) return 950;
          if (id === C.bike && !field.some(x => x.level === 2 && tuner(x))) return 925;
          if (id === C.wagon && !used(id, MONSTER, 1)) return 900;
          return revive(c);
        }
        if (source === C.ip && c.location === EXTRA) {
          if (id === C.sp && ipSpReady && spThreat) return 1100;
          return id === C.unicorn && enemyField.some(x => unicornRemoval(x) > 0) ? 1000 : extraScore(c);
        }
        if (source === C.accel && c.location === EXTRA) {
          const bridgeInPlay = field.find(x => x.code === C.stardust);
          if (!bridgeInPlay && id === C.stardust) return 1000 + (quickSynchro(c)?.score ?? 0);
          const group = synchroPlan(id, field, bridgeInPlay);
          return group ? levelTenPayoff(id) : -1;
        }
        if (source === C.baronne && c.location === GRAVE)
          return id === C.regulus ? 1000 : id === C.savage ? 100 : revive(c);
        if ([C.scarecrow, C.scales, C.elf, C.accel, C.gear].some(x => x === source) && c.location === GRAVE)
          return revive(c);
      }
      if (source === C.bike && c.controller === 0 && c.location === MONSTER) {
        const changed = field.map(x => slot(x, c) ? { ...x, level: (x.level ?? 0) + 2 } : x);
        return Math.max(0, ...[C.baronne, C.savage, C.masurawo, C.sarutobi].map((id, i) =>
          (canGeneric || engine.has(id)) && !synchroPlan(id) && synchroPlan(id, changed) ? 500 - 50 * i : 0));
      }
      if ((source === C.accel || source === C.stardust) && hint === 84012625 * 16)
        return c.location === GRAVE ? 1000 : expend(c);
      if (source === C.regulus && hint === 504) return -therionCost(c);
      if (source === C.benkei && hint === 504) return 100;
      if (source === C.genius && [529, 530].includes(hint))
        return c.controller === 1 ? publicNegationTargetValue(c, frame) : 200 - geniusOwnLoss(c);
      if (source === C.wakaushi && c.location === HAND && sourceEffect === 1) return discard(c);
      if (source === C.omega && hint === C.omega * 16 + 2)
        return c.controller === 0 ? id === C.driver ? 1000 : 500 + revive(c) : -publicGraveRemovalValue({ ...c, location: GRAVE }, frame);
      if (source === C.omega && hint === 507)
        return c.controller === 1 ? 500 + publicGraveRemovalValue(c, frame) : id === C.piercer || id === C.bike ? 0 : 250;
      if (c.controller === 1 && c.location & (MONSTER | SPELL))
        return hint === 551 ? publicNegationTargetValue(c, frame) : removal(c, hint === 507 ? 'return' : 'destroy');
      if (p.opcode === 20 || hint === 500 || hint === 531) return expend(c);
      return fail(`Uncovered card selection (${c.code} at ${c.controller}/${c.location}/${c.sequence})`);
    };

    const selectCards = () => {
      if (!p.cards || p.min === undefined || p.max === undefined || p.min < 0 || (p.opcode === 20 ? p.max < 1 : p.max < p.min))
        return fail('Malformed card selection bounds');
      const cards = p.cards;
      const min = p.min;
      const max = p.max;
      if (p.opcode === 26 && !Array.isArray(p.selected)) return fail('Missing toggle history');
      if (this.hint === 533 && !this.materials.length) {
        const id = this.summonTarget ?? (source === C.ip ? C.unicorn : undefined);
        if (id !== undefined) this.materials = linkPlan(id, source === C.ip) ?? [];
      }
      if (p.opcode === 26 && this.pendulumPending && this.hint === 509) {
        const selected = p.selected ?? [];
        const ranked = order(cards.filter(c => !selected.some(x => slot(c, x))), c => pendValue(detail(c)));
        const pick = ranked[0];
        const arrowsFree = genius ? arrowZones(genius.sequence).every(z => !own.some(x => x.location === MONSTER && x.sequence === z)) : false;
        const need = genius && liveGenius && arrowsFree ? 2 : 1;
        if (pick && selected.length < max && (pick.score >= 600 || selected.length < need && pick.score > 0))
          return emit({ indices: [cards.indexOf(pick.item)] }, 'add monster to the simultaneous Pendulum Summon', pick.item.code);
        if (selected.length && p.finishable) return emit({ cancel: true }, 'confirm simultaneous Pendulum Summon');
        return fail('No useful legal Pendulum candidate');
      }
      const material = [512, 513, 533].includes(this.hint);
      if (p.opcode === 26 && p.finishable && material)
        if (this.summonTarget !== C.apollousa ||
            !cards.some(c => this.materials.some(x => slot(x, c)))) {
          return emit({ cancel: true }, 'confirm complete native material group');
        }
      if (!cards.length) {
        if (p.opcode !== 26 && min === 0) return emit({ indices: [] }, 'select the native empty group');
        return fail('No selectable cards');
      }
      const ranked = order(cards, selectValue);
      if (isAttackTarget && p.cancelable && !this.attackRequired && ranked[0].score <= 0)
        return emit({ cancel: true }, 'decline the now unprofitable attack');
      if (p.opcode === 20) {
        const group = bestGroup(ranked, 1, Math.min(max, ranked.length), x => x.score - 300, xs =>
          xs.reduce((n, x) => n + (x.item.tribute ?? 1), 0) >= min);
        if (!group) return fail('No legal tribute group');
        return emit({ indices: group.map(x => x.index) }, 'select tribute group');
      }
      const count = p.opcode === 26 ? 1 : this.pendulumPending && this.hint === 509
        ? Math.max(min, Math.min(max, ranked.filter(x => x.score > 0).length)) : min;
      if (count > ranked.length) return fail('Insufficient selectable cards');
      const picks = ranked.slice(0, count);
      if (this.hint === 509 && picks[0]?.item.location === EXTRA && !this.pendulumPending) {
        this.summonTarget = picks[0].item.code;
        const bridge = source === C.accel ? field.find(x => x.code === C.stardust) : undefined;
        this.materials = source === C.ip ? linkPlan(this.summonTarget, true) ?? [] :
          synchroPlan(this.summonTarget, field, bridge) ?? [];
      }
      return emit({ indices: picks.map(x => x.index) }, material ? 'select planned materials' : 'select Superheavy target', picks[0]?.item.code);
    };

    switch (p.opcode) {
      case 10:
      case 11:
      case 16:
        return commandPrompt();
      case 12: {
        const code = promptCode, description = p.description ?? p.card?.description;
        if (!code || description === undefined || !Number.isInteger(description) || description < 0)
          return fail('Missing optional effect context');
        const location = p.card?.location ?? (code === C.wagon ? MONSTER : undefined);
        const wagonSearch = code === C.wagon && effect(code, description) === 1;
        const candidates = own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location) &&
          (!wagonSearch || Boolean((c.position ?? 0) & 4)));
        const summonTrigger = description === 221 || code === C.wagon && effect(code, description) === 0;
        const summon = summonTrigger ? this.recentSummon : undefined;
        const link = chain.findLast(e => e.owner === 0 && !e.disabled && e.card === code && e.description === description);
        const card = p.card ? { ...p.card, code } :
          candidates.find(c => summon?.code === code && slot(c, summon)) ??
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : undefined);
        if (!card) return fail(`Cannot identify optional effect instance for ${code}/${description}`);
        return activation(card, description) > 0
          ? choose({ value: 1, label: '发动', card, descriptionId: description }, 'accept optional combo or interaction')
          : emit({ value: 0 }, 'decline low-value optional effect', code);
      }
      case 13:
        if (p.description === 30) {
          const continues = currentAttacker && (battleTargets.length ?
            battleTargets.some(c => replayBattleValue(currentAttacker, c, false) > 0) :
            !this.directAttacksLocked && battlePower(currentAttacker) > 0);
          if (!continues) this.attacker = undefined;
          return emit({ value: continues ? 1 : 0 }, continues ? 'continue profitable attack after replay' :
            'stop unfavorable attack after replay', currentAttacker?.code);
        }
        if (source === C.unicorn) return emit({ value: this.drawLocked ? 0 : 1 }, 'decide Unicorn co-link draw');
        return fail(`Uncovered confirmation ${p.description ?? '-'}`);
      case 14:
        if (p.choices?.length === 1) return emit({ value: p.choices[0].value }, 'resolve the sole native option');
        return fail('Uncovered effect option');
      case 15:
      case 20:
      case 26:
        if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'open the complete native target selection');
        return selectCards();
      case 18:
      case 24: {
        const count = p.count === undefined ? 0 : Math.max(1, p.count);
        if (!count || !p.places || p.places.length < count) return fail('Malformed place selection');
        const arrows = arrowZones(genius?.sequence);
        const placingScale = p.places.every(z => z.location === SPELL && [0, 4, 6, 7].includes(z.sequence)) ||
          this.active?.description === 1160 || source === C.wakaushi && sourceEffect === 0 && this.hint === 527;
        const zones = order(p.places, z => {
          if (z.controller !== 0) return -500;
          if (z.location === SPELL) {
            const base = (placingScale ? [80, 0, 0, 0, 75, -10, 80, 75] : [5, 82, 85, 83, 4, -10, 5, 4])[z.sequence] ?? -500;
            return this.impermColumns.has(spellColumn(z.sequence)) ? base - 200 : base;
          }
          if (z.location === MONSTER) {
            if (z.sequence >= 5 && this.summonTarget === C.genius)
              return geniusZones(this.materials).includes(z.sequence) ? 400 : -400;
            if (z.sequence >= 5) return this.summonTarget !== undefined && extra.some(c => c.code === this.summonTarget && link(c))
              ? 250 + arrowZones(z.sequence).filter(i => !own.some(c => c.location === MONSTER && c.sequence === i)).length * 20 : 10;
            if (arrows.includes(z.sequence)) return this.pendulumPending ? 190 : 45;
            return [82, 100, 65, 95, 80][z.sequence] ?? -500;
          }
          return -500;
        });
        return emit({ indices: zones.slice(0, count).map(x => x.index) }, this.pendulumPending ? 'fill Genius linked zones together' : 'preserve scale slots and link arrows');
      }
      case 19: {
        if (p.code === undefined || !p.choices?.length) return fail('Missing position options');
        const c = own.find(x => x.code === p.code) ?? this.pendingSummon;
        const wanted = defenseAttack.has(p.code) || p.code === 27204312 ? 4 : c ? position(c) : 4;
        const choice = p.choices.find(x => x.value === wanted) ?? p.choices.find(x => x.value === 1 || x.value === 4) ?? p.choices[0];
        return emit({ value: choice.value }, 'choose summon position for battle', p.code);
      }
      case 21:
      case 25:
        if (!p.cards) return fail('Missing sort candidates');
        // The last queued effect resolves first.
        return emit({ indices: order(p.cards, c => c.code === C.piercer ? 2 : c.code === C.wakaushi ? 1 : 0)
          .map(x => x.index) }, 'order simultaneous effects with search protected');
      case 22: {
        if (!p.cards?.length || p.count === undefined) return fail('Missing counter allocation');
        let remaining = p.count;
        const counts = p.cards.map(c => {
          const n = Math.min(c.available ?? 0, remaining);
          remaining -= n;
          return n;
        });
        if (remaining) return fail('Insufficient native counters');
        return emit({ counts }, 'pay offered counter cost');
      }
      case 23: {
        if ((p.mode !== 0 && p.mode !== 1) || p.target === undefined || !p.cards || !p.mandatory || p.min === undefined || p.max === undefined)
          return fail('Unsupported or malformed exact sum selection');
        const score = (c: Card) => expend(detail(c)) + (this.materials.some(x => slot(x, c)) ? 2000 : 0);
        const indices = solveSelectSum(p, score);
        if (!indices) return fail(`No exact material group for level ${p.target}`);
        return emit({ indices }, 'select exact Synchro levels');
      }
      case 132:
        if (p.choices?.some(x => x.value === 2)) return emit({ value: 2 }, 'choose opening rock-paper-scissors action');
        return fail('Missing rock-paper-scissors options');
      default:
        return fail('Unsupported native prompt');
    }
  }
}
