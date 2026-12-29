import { artworkCode, artworkDeck, artworkMessages, artworkView } from './SharedArtwork.ts';
import { isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import {
  assessPublicEffect, PublicConfirmedSelection, PublicNamedNegation, publicActivationNegationProtected, publicEffectClearsBackrow, publicEffectClearsBoard,
  publicEffectSpecialSummons, publicEffectUsesOpponentFieldMaterials, publicNegationTargetValue, publicProtocolProtection, publicSelectionDetails,
  type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicBattleAttackValue, publicBattlePosition, publicFieldRemovalValue, publicGraveRemovalValue,
  publicRemovalWindowValue, publicRequiredAttack, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  additionalHandTrapScore, boardSpellScore, calledEffectTarget, calledRevivalTargetInstance, CONTROL_TRAPS, controlTrapScore, DRAW_HAND_TRAPS,
  drawHandTrapScore, drawInterruptionCounterTarget, HAND_TRAPS, isDrawTax, reserveInterruptionValue, standardHandTrapScore,
  type UtilityCard, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { zeusBattleReady, zeusMaterial, zeusThreat, zeusWipe } from './SharedZeusPolicy.ts';

export const ZOODIAC = {
  rat: 78872731, thoroughblade: 77150143, whiptail: 31755044,
  chakanine: 41375811, tigermortar: 11510448, broadbull: 85115440, drident: 48905153,
  barrage: 46060017, tenki: 57103969, combo: 73881652, emeral: 581014,
  meltdown: 47679935, aleister: 86120751, invocation: 74063034, mechaba: 75286621, magellanica: 48791583,
  jizukiru: 63941210, gadarla: 36956512, gameciel: 55063751, radian: 28674152, kumongous: 29726552,
  slumber: 99330325, photon: 65367484, feather: 18144506, darkHole: 53129443, terraforming: 73628505, reborn: 83764718,
  wildbow: 74393852, zeus: 90448279, utopicFuture: 65305468, utopicDracoFuture: 26973555, utopicZexal: 52653092,
  phantazmay: 78661338, ash: HAND_TRAPS.ash, maxx: HAND_TRAPS.maxx, imperm: HAND_TRAPS.imperm, called: 24224830,
  evenly: CONTROL_TRAPS.evenly,
} as const;

const C = ZOODIAC;

const CREATURE_SWAP = 31036355, YUBEL = 78371393, LOVING_DEFENDER = 47172959, TCBOO = 24207889;
const mikankoEquipped = new Set<number>([18377261, 54862960, 6327734]);
const DECK = 1, HAND = 2, MONSTER = 4, SPELL = 8, GRAVE = 16, BANISHED = 32, EXTRA = 64, OVERLAY = 128;
const MAIN1 = 4, MAIN2 = 256, END = 512;
const FUSION = 0x40, XYZ = 0x800000, EARTH = 1, LIGHT = 16;
const HINT = {
  release: 500, discard: 501, destroy: 502, remove: 503, grave: 504, returnHand: 505, hand: 506, deck: 507,
  summon: 509, fusion: 511, xyz: 513, faceup: 514, detach: 519, control: 520, attackTarget: 549, target: 551, negate: 573,
};
const zooMain = new Set<number>([C.rat, C.thoroughblade, C.whiptail]);
const zooXyz = new Set<number>([C.chakanine, C.tigermortar, C.broadbull, C.drident, C.wildbow]);
const zoo = new Set<number>([...zooMain, ...zooXyz, C.barrage, C.combo]);
const inherited = new Set<number>([C.rat, C.whiptail]);
const alternateXyz = new Set<number>([...zooXyz, C.zeus, C.utopicDracoFuture, C.utopicZexal]);
const kaijus = new Set<number>([C.jizukiru, C.gadarla, C.gameciel, C.radian, C.kumongous, 93332803, 48770333]);
const continuousStarters = new Set<number>([C.barrage, C.tenki, C.meltdown]);
const spells = new Set<number>([
  C.barrage, C.tenki, C.meltdown, C.invocation, C.slumber, C.feather, C.darkHole, C.terraforming, C.reborn, C.called,
]);
const traps = new Set<number>([C.combo, C.imperm, C.evenly]);
const fusions = new Set<number>([C.mechaba, C.magellanica]);
const printedAttack: Readonly<Record<number, number>> = {
  [C.thoroughblade]: 1600, [C.whiptail]: 1200, [C.aleister]: 1000, [C.photon]: 2100,
  [C.mechaba]: 2500, [C.magellanica]: 3000, [C.emeral]: 1800, [C.zeus]: 3000, [C.utopicDracoFuture]: 3000,
  [C.phantazmay]: 2400, [C.jizukiru]: 3300, [C.gadarla]: 2700, [C.gameciel]: 2200, [C.radian]: 2800, [C.kumongous]: 2400,
  93332803: 3000, 48770333: 3300,
};
const printedAttribute: Readonly<Record<number, number>> = {
  [C.photon]: LIGHT, [C.jizukiru]: LIGHT, [C.mechaba]: LIGHT, [C.zeus]: LIGHT, [C.utopicDracoFuture]: LIGHT,
  [C.utopicZexal]: LIGHT, [C.rat]: EARTH, [C.thoroughblade]: EARTH, [C.whiptail]: EARTH,
  [C.kumongous]: EARTH, [C.magellanica]: EARTH,
};
const alternateMaterialCount: Readonly<Record<number, number>> = {
  [C.chakanine]: 2, [C.tigermortar]: 3, [C.broadbull]: 2, [C.drident]: 4, [C.wildbow]: 5,
  [C.zeus]: 2, [C.utopicDracoFuture]: 3, [C.utopicZexal]: 3,
};

type Card = UtilityCard & {
  description?: number; level?: number; rank?: number; overlays?: number[];
  forced?: boolean; direct?: boolean; available?: number; tribute?: number; parameter?: number;
};
type Address = Pick<Card, 'controller' | 'location' | 'sequence'>;
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number; player?: number; retry?: boolean; description?: number; card?: Card & { sequence: number }; code?: number;
  choices?: Choice[]; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; places?: PublicTarget[];
  hint?: number | string; min?: number; max?: number; count?: number; target?: number; mode?: number;
  forced?: boolean; finishable?: boolean; counterType?: number;
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Decision = { answer: Answer; reason: string };
type Trace = Decision & { turn: number; phase: number; opcode: number; hint: number; source?: number; card?: number };
type Plan = { card: Card; alternate: boolean; materials: Card[]; tribute?: true };

const face = (c: Card) => Boolean((c.position ?? 1) & 5);
const live = (c: Card) => face(c) && !((c.status ?? 0) & 1);
const isXyz = (c: Card) => Boolean((c.type ?? 0) & XYZ) || zooXyz.has(c.code) ||
  [C.emeral, C.zeus, C.utopicFuture, C.utopicDracoFuture, C.utopicZexal].some(id => id === c.code);
const isFusion = (c: Card) => Boolean((c.type ?? 0) & FUSION) || fusions.has(c.code);
const category = (c: Card) => (c.type ?? (spells.has(c.code) ? 2 : traps.has(c.code) ? 4 : 1)) & 7;
const attribute = (c: Card) => c.attribute ?? printedAttribute[c.code] ?? (zooXyz.has(c.code) ? EARTH : 0);
const level = (c: Card) => c.level ?? (zooMain.has(c.code) || c.code === C.aleister || c.code === C.photon ? 4 : 0);
const tributeRequirement = (c: Card) => kaijus.has(c.code) || c.code === C.phantazmay || level(c) >= 7 ? 2 : level(c) >= 5 ? 1 : 0;
const rank = (c: Card) => c.rank ?? (zooXyz.has(c.code) || c.code === C.emeral ? 4 : c.code === C.zeus ? 12 : 1);
const atk = (c: Card) => Math.max(0, c.attack ?? printedAttack[c.code] ?? 0);
const power = (c: Card) => c.code ? (c.position ?? 1) & 12 ? Math.max(0, c.defense ?? 0) : atk(c) : 1850;
const overlays = (c: Card) => c.overlays ?? [];
const slot = (c: Address) => `${c.controller}:${c.location}:${c.sequence}`;
const sameCard = (a: Card, b: Card) => a.code === b.code && slot(a) === slot(b);
const id = (code: number, effect = 0) => code * 16 + effect;
const indexOfEffect = (code: number, description: number) => Math.floor(description / 16) === code ? description % 16 : 0;
const ratEffect = id(C.rat, 1), banishAfterBattle = id(C.whiptail, 1);
const inBattle = (phase: number) => phase >= 8 && phase <= 128;
const order = <T>(items: readonly T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, score: score(item) })).sort((a, b) => b.score - a.score || a.index - b.index);
const passiveEvents = new Set([
  3, 5, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 30, 31, 32, 33, 34, 35, 36, 37, 38,
  39, 42, 53, 54, 56, 61, 63, 65, 71, 80, 81, 90, 91, 92, 93, 94, 95, 96, 97, 100, 101, 102, 113, 120,
  130, 131, 132, 133, 140, 141, 142, 143, 160, 162, 163, 164, 165, 170,
]);

/** Independent Kaiju Invoked Zoodiac policy for the original MDPro3 core. */
export class ZoodiacPilot {
  readonly deck: { main: readonly number[]; extra: readonly number[] };
  private readonly trace: Trace[] = [];
  private readonly confirmed = new PublicConfirmedSelection();
  private readonly namedNegation = new PublicNamedNegation();
  private readonly equipTargets = new Map<string, Address>();
  private replacementHost?: Card;
  private readonly chains = new Map<number, PublicEffect>();
  private readonly used = new Set<string>();
  private readonly enemyUsed = new Set<string>();
  private readonly enemyTaxes = new Map<number, number>();
  private readonly impermColumns = new Set<number>();
  private readonly pendingImperm = new Map<number, number>();
  private readonly stacked = new Set<number>();
  private readonly revivedByChakanine = new Set<string>();
  private readonly whiptailSources = new Map<number, string>();
  private readonly failedWhiptails = new Set<string>();
  private readonly spentDridents = new Set<string>();
  private readonly attacked = new Set<string>();
  private readonly acquiredMonsters = new Map<string, number>();
  private cursor = 0;
  private turn = 0;
  private hint = 0;
  private resolving?: number;
  private active?: Card;
  private calledTarget?: { code: number; target?: PublicTarget };
  private summon?: Plan;
  private incoming?: Card;
  private offeredForSwap?: Card;
  private normalUsed = false;
  private enemyNormalUsed = false;
  private drawLocked = false;
  private ownTax = false;
  private xyzBattled = false;
  private battle?: { attacker: Address; defender?: Address };

  constructor(deck: { main: readonly number[]; extra: readonly number[] }) {
    if (![deck?.main, deck?.extra].every(ids => Array.isArray(ids) && ids.every(Number.isInteger)))
      throw new Error('Expected main and extra deck arrays of card IDs');
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'zoodiac', stage: 'development', trace: this.trace };
  }

  private resetTurn() {
    this.used.clear();
    this.enemyUsed.clear();
    this.stacked.clear();
    this.enemyTaxes.clear();
    this.impermColumns.clear();
    this.pendingImperm.clear();
    this.revivedByChakanine.clear();
    this.whiptailSources.clear();
    this.failedWhiptails.clear();
    this.spentDridents.clear();
    this.attacked.clear();
    this.normalUsed = this.enemyNormalUsed = this.drawLocked = this.ownTax = this.xyzBattled = false;
    this.hint = 0;
    this.active = this.summon = this.incoming = this.battle = undefined;
    this.calledTarget = undefined;
    this.offeredForSwap = undefined;
  }

  private observe(messages: readonly Message[], state: State) {
    if (messages.length < this.cursor) throw new Error('Zoodiac duel message history regressed');
    const events = artworkMessages(messages.slice(this.cursor));
    if (state.turn !== this.turn && !events.some(e => e.opcode === 40)) this.resetTurn();
    this.turn = state.turn;
    for (const event of events) {
      const bytes = Uint8Array.from(event.raw.match(/../g) ?? [], x => parseInt(x, 16));
      if (bytes[0] !== event.opcode) throw new Error(`Zoodiac invalid event ${event.opcode} at ${event.index ?? '?'}`);
      const view = new DataView(bytes.buffer);
      const address = (i: number): PublicTarget => ({ controller: bytes[i], location: bytes[i + 1], sequence: bytes[i + 2] });
      const code = () => view.getUint32(1, true) & 0x7fffffff;
      this.confirmed.observe(event.opcode, bytes);
      switch (event.opcode) {
        case 1: throw new Error(`Zoodiac native RETRY at ${event.index ?? '?'}`);
        case 2:
          if (bytes.length === 7 && bytes[1] === 3 && bytes[2] === 0) this.hint = view.getUint32(3, true);
          if (bytes.length === 7 && bytes[1] === 11 && this.resolving !== undefined) {
            const link = this.chains.get(this.resolving);
            if (link?.owner === 1 && link.card === C.imperm && link.location === SPELL &&
                link.sequence !== undefined && link.sequence < 5 &&
                view.getUint32(3, true) === 1 << (8 + link.sequence))
              this.pendingImperm.set(this.resolving, 4 - link.sequence);
          }
          break;
        case 40: this.resetTurn(); break;
        case 41:
          this.active = this.summon = this.incoming = this.battle = undefined;
          break;
        case 50: {
          if (bytes.length !== 17) break;
          const from = address(5), to = address(9);
          if (from.location === MONSTER && slot(from) !== slot(to)) {
            const acquired = from.controller === 1 || this.acquiredMonsters.get(slot(from)) === code();
            if (from.controller === 0) this.acquiredMonsters.delete(slot(from));
            if (acquired && to.controller === 0 && to.location === MONSTER) this.acquiredMonsters.set(slot(to), code());
          }
          if (code() === C.whiptail && slot(from) !== slot(to)) {
            this.failedWhiptails.delete(slot(from));
            for (const [link, source] of this.whiptailSources) {
              if (source === slot(from)) this.whiptailSources.delete(link);
            }
          }
          if (from.location === MONSTER && slot(from) !== slot(to)) {
            this.attacked.delete(slot(from));
            this.revivedByChakanine.delete(slot(from));
            this.spentDridents.delete(slot(from));
            for (const [equip, target] of this.equipTargets)
              if (slot(target) === slot(from)) this.equipTargets.delete(equip);
          }
          if (from.location === SPELL && slot(from) !== slot(to))
            this.equipTargets.delete(slot(from));
          const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
          if (to.location === BANISHED && (bytes[12] & 5) && resolving && !resolving.disabled)
            this.namedNegation.observeBanish(resolving.card, code(), from.location, state.turn);
          if (to.location === MONSTER && to.controller === 0 && from.location === GRAVE &&
              resolving?.owner === 0 && resolving.card === C.chakanine)
            this.revivedByChakanine.add(slot(to));
          if (to.location === MONSTER && to.controller === 0 && from.location === HAND &&
              (view.getUint32(13, true) & 0x1000000) && (bytes[12] & 10)) this.normalUsed = true;
          break;
        }
        case 53: {
          if (bytes.length === 10 && (bytes[9] & 10)) {
            const target = address(5);
            this.equipTargets.delete(slot(target));
            for (const [equip, host] of this.equipTargets)
              if (slot(host) === slot(target)) this.equipTargets.delete(equip);
          }
          break;
        }
        case 55: {
          const offered = this.offeredForSwap;
          this.offeredForSwap = undefined;
          if (!offered || bytes.length !== 17) break;
          // SWAP carries both old addresses, with seats still in native order.
          const participants = [1, 9].map(i => ({ ...address(i + 4), code: artworkCode(view.getUint32(i, true) & 0x7fffffff) }));
          const ownIndex = participants.findIndex(c => c.location === MONSTER && c.sequence === offered.sequence && c.code === offered.code);
          if (ownIndex >= 0 && participants[1 - ownIndex].location === MONSTER)
            this.acquiredMonsters.set(slot(offered), participants[1 - ownIndex].code);
          break;
        }
        case 60: case 62: case 64: {
          if (bytes.length !== 9) break;
          const card = { ...address(5), code: code(), position: bytes[8] };
          if (event.opcode !== 62) {
            if (card.controller === 0 && event.opcode === 60) this.normalUsed = true;
            if (card.controller === 1 && event.opcode === 60) this.enemyNormalUsed = true;
          }
          this.incoming = card;
          if (card.controller === 0 && card.code === this.summon?.card.code && this.summon.alternate)
            this.stacked.add(card.code);
          this.summon = undefined;
          break;
        }
        case 70: {
          if (bytes.length !== 17) break;
          const card = code(), owner = bytes[9], location = bytes[6], sequence = bytes[7];
          const description = view.getUint32(12, true), effect = indexOfEffect(card, description);
          this.chains.set(bytes[16], { key: String(bytes[16]), card, owner, location, sequence, description, effect });
          if (owner === 1 && card === C.imperm && location === SPELL && sequence < 5 && (bytes[8] & 10))
            this.pendingImperm.set(bytes[16], 4 - sequence);
          if (owner === 1 && card === C.drident && location === MONSTER && description === id(C.drident, 1))
            this.spentDridents.add(slot(address(5)));
          if (owner === 0 && card === C.whiptail && description === id(C.whiptail) && [HAND, MONSTER].includes(location))
            this.whiptailSources.set(bytes[16], slot(address(5)));
          const barrageCardActivation = card === C.barrage && location === SPELL && description !== id(C.barrage);
          if (!barrageCardActivation && description !== ratEffect && description !== banishAfterBattle) {
            const used = owner === 0 ? this.used : this.enemyUsed;
            used.add(`${card}:${effect}`);
            used.add(`${card}:${effect}:${location}`);
          }
          break;
        }
        case 72: this.resolving = bytes[1]; break;
        case 73: {
          const link = this.chains.get(bytes[1]);
          if (link) link.resolved = true;
          if (link && !link.disabled && link.owner === 0 && isDrawTax(link.card)) this.ownTax = true;
          if (link && !link.disabled && link.owner === 1) {
            if (isDrawTax(link.card)) this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
            const column = this.pendingImperm.get(bytes[1]);
            if (column !== undefined) this.impermColumns.add(column);
          }
          if (link?.card === DRAW_HAND_TRAPS.droll && !link.disabled) this.drawLocked = true;
          if (link && !link.disabled && link.card === C.called && link.targets?.length === 1) {
            const target = link.targets[0];
            const match = state.cards.find(c => slot(c) === slot(target) && c.code);
            if (match) this.namedNegation.observeBanish(link.card, match.code, target.location, state.turn);
          }
          const unmovedWhiptail = this.whiptailSources.get(bytes[1]);
          if (unmovedWhiptail) this.failedWhiptails.add(unmovedWhiptail);
          this.whiptailSources.delete(bytes[1]);
          this.replacementHost = undefined;
          this.resolving = undefined;
          break;
        }
        case 74:
          for (const source of this.whiptailSources.values()) this.failedWhiptails.add(source);
          this.whiptailSources.clear();
          this.chains.clear();
          this.pendingImperm.clear();
          this.resolving = this.active = undefined;
          this.replacementHost = undefined;
          this.calledTarget = undefined;
          this.offeredForSwap = undefined;
          break;
        case 75: case 76: {
          const link = this.chains.get(bytes[1]);
          if (link) link.disabled = true;
          break;
        }
        case 83: {
          const link = [...this.chains.values()].at(-1);
          if (link && this.resolving === undefined) {
            const targets = link.targets ? [...link.targets] : [];
            for (let i = 2; i + 3 < bytes.length; i += 4) targets.push(address(i));
            link.targets = targets;
          }
          break;
        }
        case 93:
          if (bytes.length === 9) this.equipTargets.set(slot(address(1)), address(5));
          break;
        case 95:
          if (bytes.length === 5) this.equipTargets.delete(slot(address(1)));
          break;
        case 110:
          if (bytes.length === 9) {
            this.battle = { attacker: address(1), defender: bytes[6] ? address(5) : undefined };
            this.attacked.add(slot(this.battle.attacker));
          }
          break;
        case 111: case 114:
          if (state.cards.some(c => isXyz(c) && (
              bytes[2] === MONSTER && slot(c) === slot(address(1)) ||
              bytes[15] === MONSTER && slot(c) === slot(address(14)) ||
              this.battle && (slot(c) === slot(this.battle.attacker) ||
                this.battle.defender && slot(c) === slot(this.battle.defender)))))
            this.xyzBattled = true;
          if (event.opcode === 114) this.battle = undefined;
          break;
        case 112: this.battle = undefined; break;
        default:
          if (!passiveEvents.has(event.opcode)) throw new Error(`Zoodiac unsupported event ${event.opcode} at ${event.index ?? '?'}`);
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: readonly Message[]): Decision | undefined {
    state = artworkView(state);
    this.observe(messages, state);
    const p = state.prompt;
    if (!p || p.player !== undefined && p.player !== 0) return;
    const { turn, turnPlayer, phase, lp } = state;
    const cards = this.equipTargets.size ? state.cards.map(c => {
      if (c.location === SPELL) {
        const equipTarget = this.equipTargets.get(slot(c));
        return equipTarget ? { ...c, equipTarget } : c;
      }
      if (c.controller === 1 && c.location === MONSTER && mikankoEquipped.has(c.code) &&
          [...this.equipTargets.values()].some(t => slot(t) === slot(c)))
        return { ...c, equipped: true };
      return c;
    }) : state.cards;
    if (cards !== state.cards) state = { ...state, cards };
    if (![12, 15, 26].includes(p.opcode)) this.replacementHost = undefined;
    const own = cards.filter(c => c.controller === 0);
    const hand = own.filter(c => c.location === HAND);
    const ownMonsters = own.filter(c => c.location === MONSTER);
    const field = ownMonsters.filter(face);
    const grave = own.filter(c => c.location === GRAVE);
    const deck = own.filter(c => c.location === DECK);
    const extra = own.filter(c => c.location === EXTRA);
    const enemies = cards.filter(c => c.controller === 1 && c.location === MONSTER);
    const enemyField = cards.filter(c => c.controller === 1 && (c.location === MONSTER || c.location === SPELL));
    const ownBackrow = own.filter(c => c.location === SPELL);
    const has = (group: Card[], code: number) => group.some(c => c.code === code);
    const unused = (code: number, effect = 0) => !this.used.has(`${code}:${effect}`);
    const ours = turnPlayer === 0;
    const opened = (turn % 2 === 1) === ours;
    const tax = (...sources: number[]) => this.drawLocked ? 0 :
      (this.enemyTaxes.get(C.maxx) ?? 0) +
      (sources.includes(HAND) ? this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0 : 0) +
      (sources.some(loc => loc === DECK || loc === EXTRA) ? this.enemyTaxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0 : 0) +
      (sources.includes(GRAVE) ? this.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0 : 0);
    const main = ours && (phase === MAIN1 || phase === MAIN2);
    const canBattle = ours && turn > 1 && phase === MAIN1;
    const chains = [...this.chains.values()].filter(e => !e.resolved);
    const top = chains.at(-1);
    const opposing = top?.owner === 1 && !top.disabled ? top : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const effect = resolving ?? top;
    const yubelUpkeep = resolving?.owner === 0 && resolving.card === YUBEL && resolving.description === id(YUBEL, 1);
    const source = resolving?.card ?? this.active?.code ?? top?.card;
    const description = resolving?.description ?? this.active?.description ?? top?.description;
    const hint = typeof p.hint === 'number' ? p.hint : this.hint;
    const yubelRelease = yubelUpkeep && hint === HINT.release;
    const creatureSwap = hint === HINT.control && effect?.owner === 1 && effect.card === CREATURE_SWAP;
    const frame: UtilityFrame = {
      ...state, chains, used: this.used, enemyUsed: this.enemyUsed,
      plannedSpecialSummons: has(hand, C.barrage) || field.some(c => zooMain.has(c.code)) || !this.normalUsed && hand.some(c => zooMain.has(c.code)),
    };
    const calledTarget = (c: UtilityCard, current: UtilityFrame) => {
      const code = drawInterruptionCounterTarget(c, current) ?? calledEffectTarget(c, current);
      if (code !== undefined) return { code };
      const target = calledRevivalTargetInstance(c, current);
      return target && { code: target.code, target };
    };
    const fail = (reason: string): never => {
      throw new Error(`Zoodiac turn ${turn} phase ${phase} prompt ${p.opcode} hint ${hint} source ${source ?? '-'}: ${reason}`);
    };
    const emit = (answer: Answer, reason: string, card?: number): Decision => {
      this.trace.push({ answer, reason, turn, phase, opcode: p.opcode, hint, source: this.active?.code ?? source, card });
      return { answer, reason };
    };
    if (p.retry) fail('Native RETRY');
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), cards);
    const battlefieldCard = (a?: Address) => a && field.concat(enemies).find(c => slot(c) === slot(a));
    const attacker = battlefieldCard(this.battle?.attacker);
    const defender = battlefieldCard(this.battle?.defender);
    const battler = attacker?.controller === 0 ? attacker : defender?.controller === 0 ? defender : undefined;
    const opponentBattler = battler === attacker ? defender : attacker;
    const battleTargetBonus = (c: Card, bonus: number) => battler && sameCard(c, battler) ? bonus : 0;
    const ownFaceUpXyz = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) && isXyz(c);
    const readyToAttack = (c: Card) => Boolean((c.position ?? 1) & 1) &&
      !this.attacked.has(slot(c)) && (c.code !== C.photon || ownMonsters.length === 1);
    const remainingAttack = (except?: Card) => field.reduce((damage, c) =>
      damage + (readyToAttack(c) && (!except || !sameCard(c, except)) ? atk(c) : 0), 0);
    const usableWhiptail = (c: Card) => c.code === C.whiptail && !this.failedWhiptails.has(slot(c)) &&
      (c.location === HAND || c.location === MONSTER && live(c) && !this.revivedByChakanine.has(slot(c)));
    const ctx = (mode: RemovalMode, targeted = true) => ({ mode, targeted, cards, chains });
    const removal = (c: Card, mode: RemovalMode = 'destroy', targeted = true) =>
      publicFieldRemovalValue(c, this.enemyUsed, ctx(mode, targeted));
    const threat = opposing ? assessPublicEffect(opposing, frame).priority : 0;
    const targeted = (c: Card) => opposing?.targets?.some(t => slot(t) === slot(c));
    const rootedDrident = (c: Card) => c.code === C.drident && live(c) && overlays(c).length > 0;
    const terminal = field.some(rootedDrident);
    const extraDrident = has(extra, C.drident);
    const livingZoo = field.some(c => zoo.has(c.code) && !this.revivedByChakanine.has(slot(c)));
    const ratSupply = [...deck, ...hand].filter(c => c.code === C.rat).length;
    const deckRats = deck.filter(c => c.code === C.rat).length;
    const handStarter = hand.some(c => zooMain.has(c.code) || c.code === C.barrage || c.code === C.tenki);
    const activeBarrage = own.some(c => c.code === C.barrage && c.location === SPELL && live(c));
    const barrageReady = unused(C.barrage) && deck.some(c => zooMain.has(c.code)) && (activeBarrage || has(hand, C.barrage));
    const usefulZoo = extra.some(c => zooXyz.has(c.code));
    const fusionThreat = (c: Card) => c.location === GRAVE && c.controller === 1 ? publicGraveRemovalValue(c, frame) : 0;
    const keepField = (c: Card) => (rootedDrident(c) || c.code === C.mechaba || c.code === C.utopicDracoFuture ? 180 : 0) +
      Number(zoo.has(c.code) && !this.revivedByChakanine.has(slot(c))) * 55 +
      Number(overlays(c).includes(C.rat) && ratSupply > 0) * 45 + atk(c) / 45 + overlays(c).length * 6;
    const tributeGroup = (offered: Card[], min: number, max: number) => {
      let best: number[] | undefined, cost = Infinity;
      const search = (start: number, chosen: number[], release: number, loss: number) => {
        if (release >= min) {
          if (loss < cost) { best = chosen; cost = loss; }
          return;
        }
        if (chosen.length === max) return;
        for (let i = start; i < offered.length; i++) {
          const c = offered[i];
          if (c.controller !== 0 || c.location !== MONSTER || (c.tribute ?? 1) < 1) continue;
          search(i + 1, [...chosen, i], release + (c.tribute ?? 1),
            loss + 20 + keepField(c) + (readyToAttack(c) ? atk(c) / 10 : 0));
        }
      };
      search(0, [], 0, 0);
      return best;
    };
    const materialValue = (c: Card) => 110 - keepField(c) +
      Number(c.code === C.photon && field.length > 1) * 25 + Number(this.attacked.has(slot(c))) * 20 +
      Number(c.code === C.rat && terminal && !ratSupply) * 60;
    const handValue = (c: Card) => {
      const copies = hand.filter(x => x.code === c.code).length;
      if (c.code === C.rat) return 145 - copies * 24;
      if (c.code === C.whiptail) return (terminal || livingZoo ? 141 : 112) - copies * 22;
      if (c.code === C.thoroughblade) return 91 - copies * 23;
      if (c.code === C.aleister) return (has(hand, C.invocation) || field.some(isFusion) ? 142 : 125) - copies * 30;
      if (c.code === C.invocation) return 140 - copies * 52;
      if (c.code === C.barrage) return (unused(C.barrage) ? 147 : 96) - copies * 37;
      if (c.code === C.combo) return (livingZoo && deck.some(x => zooMain.has(x.code)) ? 117 : 52) - copies * 18;
      if (kaijus.has(c.code)) return (enemies.length ? 100 : 56) - copies * 14 - atk(c) / 350;
      if (c.code === C.photon && field.length) return copies > 1 ? 20 : 58;
      if (spells.has(c.code)) return 90 - copies * 30;
      return 75 + reserveInterruptionValue(c, frame) / 2;
    };
    const discardValue = (c: Card) => c.controller === 0 && c.location === HAND ? 200 - handValue(c) : -Infinity;
    const fundedEnemyDrident = (c: Card) => c.controller === 1 && c.location === MONSTER && rootedDrident(c) &&
      (!opened || !this.spentDridents.has(slot(c)));
    const kaijuVictim = (c: Card) => {
      if (c.controller !== 1 || c.location !== MONSTER) return -Infinity;
      const destroy = removal(c, 'destroy', false);
      const answer = removal(c, 'banish', false);
      return Math.max(destroy, answer, power(c) / 35) + power(c) / 75 +
        (face(c) && destroy <= 0 && atk(c) >= 2000 ? 65 : 0) +
        (fundedEnemyDrident(c) ? 75 : 0) - (kaijus.has(c.code) ? 60 : 0);
    };
    const targetRemoval = (c: Card) => {
      if (c.controller !== 1 || !face(c) || ![MONSTER, SPELL].includes(c.location)) return -Infinity;
      if (chains.some(e => e.owner === 0 && e.card === C.drident && !e.disabled && e.targets?.some(t => slot(t) === slot(c))))
        return -Infinity;
      const destroy = removal(c);
      const window = publicRemovalWindowValue(c, this.enemyUsed, ctx('destroy'));
      if (destroy <= 0 || !live(c)) return Math.max(destroy, window);
      if (c.location === SPELL) {
        const activating = chains.some(e => !e.disabled && e.owner === c.controller && e.location === c.location &&
          e.sequence === c.sequence && e.card === c.code);
        if (activating && (c.code === C.darkHole || c.code === C.slumber)) return 0;
        if (activating && continuousStarters.has(c.code)) {
          const publicAleister = cards.some(x => x.controller === 1 && x.code === C.aleister &&
            (x.location === GRAVE || x.location === MONSTER && face(x)));
          if (!ours && c.code === C.meltdown && !this.enemyNormalUsed &&
              (!opened || publicAleister) && !field.some(x => x.code === C.mechaba && live(x)))
            return 88;
          return c.code === C.barrage ? 158 : 131;
        }
        if (c.code === C.barrage) {
          if (opened && enemies.some(x => zooXyz.has(x.code) && face(x))) return 0;
          if (!this.enemyUsed.has(`${C.barrage}:0:${SPELL}`)) return 142;
        }
      }
      // Ratpier's mill can still resolve. Removing its body denies the alternate Xyz summon.
      if (c.location === MONSTER) {
        if (opened && fundedEnemyDrident(c)) return Math.max(destroy, window, 152);
        if (c.code === C.rat && !ours) return Math.max(destroy, window, 137);
        if (opened && !ours && phase === MAIN1) {
          if (zooMain.has(c.code) && !enemies.some(x => x !== c && face(x) && zoo.has(x.code)))
            return Math.max(destroy, window, 133);
          if (zooXyz.has(c.code) && overlays(c).includes(C.rat))
            return Math.max(destroy, window, 143);
        }
      }
      return Math.max(destroy, window) + (c.location === MONSTER ? power(c) / 150 : 0);
    };
    const zooMaterial = (c: Card) => {
      if (c.code === C.rat) return ratSupply ? 145 : 18;
      if (c.code === C.whiptail) return enemies.length || terminal ? 130 : 95;
      if (c.code === C.thoroughblade) return 115;
      return 10;
    };
    const targetStack = (c: Card) => (rootedDrident(c) ? 70 : 0) + Number(c.code === C.drident) * 70 +
      Number(c.code === C.tigermortar && extraDrident && !terminal) * 55 +
      Number(overlays(c).includes(C.rat) && ratSupply > 0) * 40 + overlays(c).length;
    const zooStarter = (c: Card, fromDeck = false) => c.code === C.rat ? 170 + ratSupply * 10 :
      c.code === C.thoroughblade ? 138 + Number(fromDeck && hand.some(x => zooMain.has(x.code))) * 24 :
      c.code === C.whiptail ? 125 + Number(has(hand, C.whiptail) === false && livingZoo) * 24 : 65;
    const boostValue = (c: Card, attackGain: number, banish = false, defenseGain = attackGain) => {
      if (!battler || !sameCard(battler, c)) return -1;
      const defending = battler === defender && Boolean((c.position ?? 1) & 12);
      const ownPower = defending ? Math.max(0, c.defense ?? 0) : atk(c);
      const boost = defending ? defenseGain : attackGain;
      if (opponentBattler && (opponentBattler.code === LOVING_DEFENDER && live(opponentBattler) ||
          mikankoEquipped.has(opponentBattler.code) && live(opponentBattler) && Boolean((opponentBattler as { equipped?: boolean }).equipped) ||
          publicBattleAttackValue({ ...c, attack: power(opponentBattler) + 1 },
            opponentBattler, ctx('destroy', false)) <= 0)) return -1;
      if (!opponentBattler) {
        const total = ownPower + remainingAttack(c);
        return battler === attacker && total < lp[1] && total + boost >= lp[1] ? 190 : -1;
      }
      const rival = battler === attacker ? power(opponentBattler) : atk(opponentBattler);
      if (ownPower < rival && ownPower + boost < rival) return -1;
      if (battler === attacker && !((opponentBattler.position ?? 1) & 12) &&
          ownPower - rival < lp[1] && ownPower + boost - rival >= lp[1]) return 210;
      if (ownPower <= rival && ownPower + boost >= rival) return 170;
      if (banish && opened && removal(opponentBattler, 'destroy', false) <= 0 &&
          removal(opponentBattler, 'banish', false) > 60) return 165;
      return banish && rival >= ownPower && removal(opponentBattler, 'banish', false) > 70 ? 150 : -1;
    };
    const fusionValue = (code: number) => code === C.mechaba ? 185 - Number(has(field, C.mechaba)) * 45 : code === C.magellanica ? 110 : -Infinity;
    const fusionPool = cards.filter(c => category(c) === 1 && (c.location === GRAVE && c.code ||
      c.controller === 0 && (c.location === HAND || c.location === MONSTER)));
    const fusionMaterialValue = (c: Card) => {
      if (c.controller === 1) return (c.code === C.aleister ? 85 : 155) + Math.max(0, fusionThreat(c));
      if (c.location === GRAVE) return 125 - Number(zooMain.has(c.code) && extraDrident) * 22;
      if (c.location === MONSTER) return 108 - keepField(c) + Number(c.code === C.aleister || c.code === C.photon) * 45;
      return 95 - handValue(c) / 2;
    };
    const partner = (c: Card, fusion: number) => c.code !== C.aleister &&
      attribute(c) === (fusion === C.mechaba ? LIGHT : EARTH);
    const fusionPair = (fusion: number, group: Card[]) => {
      const pairs = group.filter(c => c.code === C.aleister && (c.controller === 0 || c.location === GRAVE))
        .flatMap(a => group.filter(b => partner(b, fusion) && !sameCard(a, b)).map(b => [a, b]));
      return order(pairs, pair => pair.reduce((n, c) => n + fusionMaterialValue(c), 0))[0]?.item;
    };
    const invocationAvailable = own.some(c => c.code === C.invocation && [HAND, SPELL].includes(c.location));
    const reservesFusion = (c: Card) => invocationAvailable && fusionPlan?.fusion.code === C.mechaba &&
      fusionPlan.pair!.some(m => sameCard(m, c));
    const boardGain = (mode: RemovalMode, host?: Card) => enemyField.filter(c => mode === 'send' || c.location === MONSTER)
      .reduce((sum, c) => sum + (mode === 'send' ? zeusThreat(c, removal(c, mode, false)) :
        Math.max(0, removal(c, mode, false))), 0) -
      ownMonsters.reduce((sum, c) => sum + (mode === 'send' && host && sameCard(c, host) ? 0 : keepField(c) / 2), 0) -
      (mode === 'send' ? ownBackrow.reduce((sum, c) => sum + (
        c.code === C.combo && grave.filter(x => zoo.has(x.code)).length >= 4 && !this.drawLocked ? 8 :
        c.code === C.imperm || c.code === C.called ? 65 :
        c.code === C.barrage ? 58 : c.code === C.tenki || c.code === C.meltdown ? 18 : face(c) ? 36 : 48
      ), 0) : 0);
    const detachValue = (c: Card, host?: Card) => {
      if (!(c.location & OVERLAY) || c.controller !== 0) return -Infinity;
      if (c.code === C.rat) return ratSupply ? 0 : 38;
      if (c.code === C.whiptail) return 12;
      if (c.code === C.thoroughblade) return 30;
      return 130 + Number(zooXyz.has(c.code)) * 15 + Number(c.code === C.barrage) * 10 +
        Number(host?.code === C.emeral) * Number(zooXyz.has(c.code)) * 10;
    };
    const hasCost = (c: Card, preserve = false) => overlays(c).length > 0 &&
      (!preserve || overlays(c).some(code => !inherited.has(code) || code === C.rat && !ratSupply));
    const reviveValue = (c: Card, dog = false) => {
      if (c.location !== GRAVE || category(c) !== 1) return -Infinity;
      if (dog) {
        const liveNextTurn = opened && c.code === C.whiptail && livingZoo &&
          (extraDrident || field.some(x => zooXyz.has(x.code)));
        const lethalBody = canBattle && !enemies.length && remainingAttack() + atk(c) >= lp[1] && remainingAttack() < lp[1];
        return zooMain.has(c.code) ? 65 + atk(c) / 40 + (liveNextTurn ? 38 : 0) + (lethalBody ? 90 : 0) : atk(c) / 45;
      }
      if (c.code === C.aleister && has(hand, C.invocation) && !has(field, C.aleister)) return 150;
      if (c.code === C.rat && !livingZoo && usefulZoo) return 143;
      if (zooMain.has(c.code) && usefulZoo) return 100 + atk(c) / 80;
      if (c.code === C.mechaba && hand.length > 1) return 140;
      if (level(c) === 4 && field.some(x => level(x) === 4) && has(extra, C.emeral)) return 105 + atk(c) / 100;
      return 35 + atk(c) / 45 + Math.max(0, fusionThreat(c)) / 2;
    };
    const potentialFusion = extra.filter(c => fusions.has(c.code)).map(c => ({
      fusion: c, pair: fusionPair(c.code, fusionPool),
    })).filter(pick => pick.pair);
    const fusionPlan = order(potentialFusion, pick => fusionValue(pick.fusion.code) +
      pick.pair!.reduce((sum, c) => sum + fusionMaterialValue(c), 0) / 3)[0]?.item;
    const invocationInHand = has(hand, C.invocation);
    const canFindInvocation = invocationInHand || !this.drawLocked && has(deck, C.invocation);
    const mechabaReserve = (partnerCard: Card) => new Set(hand.filter(c => c.code !== C.aleister &&
      !sameCard(c, partnerCard) && (c.code !== C.invocation || hand.filter(x => x.code === C.invocation).length > 1))
      .map(category));
    const mechabaOpening = has(extra, C.mechaba) && canFindInvocation ? Math.max(0,
      ...fusionPool.filter(c => partner(c, C.mechaba)).map(c => {
        const reserve = mechabaReserve(c);
        const sharedStarter = barrageReady && (!tax(DECK) || enemies.length > 0) &&
          (activeBarrage || reserve.has(2));
        return 75 + Number(reserve.has(1)) * 29 + Number(reserve.has(2)) * 32 +
          Number(reserve.has(4)) * 12 + Number(sharedStarter) * 65 +
          Number(c.controller === 1) * 18 - tax(EXTRA) * 30;
      })) : 0;
    const openMechaba = mechabaOpening >= (turn === 1 ? 108 : 145);
    const backrowWipe = opposing && (publicEffectClearsBackrow(opposing) || opposing.location === SPELL && opposing.card === C.feather);
    const isMonsterWipe = (link: PublicEffect) => !link.disabled && (publicEffectClearsBoard(link) ||
      link.location === SPELL && (link.card === C.darkHole || link.card === C.slumber));
    const monsterWipe = opposing && isMonsterWipe(opposing);
    // A set Combo can turn a doomed board's materials into next-turn draw fuel.
    const wipeRecoveryNames = new Set([...grave.map(c => c.code), ...ownMonsters.flatMap(c => [c.code, ...overlays(c)])]
      .filter(code => code !== C.combo && zoo.has(code)));
    const comboWipeRecovery = opened && !ours && monsterWipe && !handStarter && wipeRecoveryNames.size >= 4 &&
      deck.some(c => zooMain.has(c.code) && (wipeRecoveryNames.size >= 5 || !wipeRecoveryNames.has(c.code)));
    const negate = (banishes = false, takesControl = false) => {
      if (!opposing || publicActivationNegationProtected(opposing, frame) || publicProtocolProtection(opposing, frame)) return -1;
      const spell = opposing.location === SPELL;
      if (spell && opposing.card === C.invocation && enemyField.some(c => c.location === SPELL && c.code === C.meltdown && live(c)))
        return -1;
      if (monsterWipe || backrowWipe && own.some(c => c.location === SPELL && (c.code === C.combo || c.code === C.barrage)) ||
          field.some(c => targeted(c) && keepField(c) > 120) ||
          field.some(c => keepField(c) > 120) && publicEffectUsesOpponentFieldMaterials(opposing)) return 1130;
      const engineThreat = opposing.description === ratEffect || spell && opposing.card === C.invocation ? 115 :
        spell && continuousStarters.has(opposing.card) || opposing.card === C.aleister && opposing.effect === 1 ? 85 : 0;
      // Draco Future takes the activator only if it stays on the monster field.
      const activator = takesControl && opposing.location === MONSTER && ownMonsters.filter(c => (c.sequence ?? 0) < 5).length < 5 &&
        enemies.find(c => c.sequence === opposing.sequence && c.code === opposing.card && live(c));
      const stealValue = activator ? Math.max(60, removal(activator, 'send', false)) : 0;
      const priority = Math.max(threat, engineThreat, stealValue);
      return priority >= 60 ? 900 + priority + Number(banishes) * 15 : -1;
    };
    const boostAvailable = (c: Card) => isFusion(c) && has(hand, C.aleister) && !this.namedNegation.active(C.aleister, turn) ? 1000 :
      zooXyz.has(c.code) && own.some(usableWhiptail) && !this.namedNegation.active(C.whiptail, turn) ? 1200 : 0;
    const directDamage = (c: Card) => atk(c) + (atk(c) + boostAvailable(c) >= lp[1] ? boostAvailable(c) : 0);
    const battleValue = (a: Card, d: Card) => {
      const attack = atk(a), rival = power(d), boost = boostAvailable(a);
      const defending = Boolean((d.position ?? 1) & 12);
      const reach = attack + boost;
      if (d.code === LOVING_DEFENDER && live(d)) return -1;
      if (mikankoEquipped.has(d.code) && live(d) && Boolean((d as { equipped?: boolean }).equipped)) return -1;
      // Probe at a winning ATK to distinguish damage prevention from an ordinary losing battle.
      if (publicBattleAttackValue({ ...a, attack: Math.max(reach, rival + 1) }, d, ctx('destroy', false)) <= 0) return -1;
      if (a.code === C.utopicFuture) return removal(d, 'send', false) + atk(d) / 60;
      if (!defending && reach - rival >= lp[1]) return 2000 + reach - rival;
      const base = publicBattleAttackValue({ ...a, attack }, d, ctx('destroy', false));
      const canTrade = !rootedDrident(a) || !unused(C.drident, 1);
      if (base > 0 && (attack > rival || canTrade)) return base;
      const worthwhileTrade = !defending && reach === rival && canTrade;
      if (boost && (reach > rival || worthwhileTrade) && attack <= rival)
        return publicBattleAttackValue({ ...a, attack: reach }, d, ctx('destroy', false)) - 12;
      const viper = overlays(a).includes(C.whiptail);
      if (viper && (defending ? lp[0] > rival - attack : attack > rival || attack === rival && canTrade) && removal(d, 'banish', false) > 60)
        return 55 + removal(d, 'banish', false) / 4;
      if (has(extra, C.zeus) && isXyz(a) && defending && lp[0] > rival - attack && field.length > 0) return 17;
      return -1;
    };
    const attackValue = (c: Card) => {
      const direct = !enemies.length || (c.direct ?? c.code === C.wildbow);
      const zeusSetup = c.code === C.wildbow && has(extra, C.zeus) && enemyField.length > 0;
      const damage = directDamage(c);
      const directScore = direct && (damage > 0 || zeusSetup) ? damage >= lp[1] ? 2000 + damage : 30 + damage / 30 : -1;
      return Math.max(directScore, ...enemies.map(d => battleValue(c, d)));
    };
    const directLethal = canBattle && !enemies.length && remainingAttack() >= lp[1];
    const lethal = directLethal || canBattle && field.some(c => readyToAttack(c) && attackValue(c) >= 2000);
    const whiptailCanFinish = () => {
      const damage = remainingAttack();
      return canBattle && !enemies.length && damage < lp[1] && damage + 1200 >= lp[1];
    };
    const desiredPosition = (c: Card) => {
      const plan = this.summon?.card.code === c.code ? this.summon : undefined;
      const zooAttack = zooXyz.has(c.code) && plan ? plan.materials.reduce((sum, m) =>
        sum + (zooMain.has(m.code) ? atk(m) : 0) +
        (plan.alternate ? overlays(m).reduce((total, code) => total + (printedAttack[code] ?? 0), 0) : 0), 0) : 0;
      const attack = Math.max(atk(c), zooAttack);
      if (canBattle && isXyz(c) && (attack > 0 || boostAvailable(c) > 0 ||
          c.code === C.wildbow && has(extra, C.zeus))) return 1;
      if (canBattle && atk(c) > 0 && enemies.length === 1 && targetRemoval(enemies[0]) > 0 &&
          (field.some(rootedDrident) && unused(C.drident, 1) || extraDrident && livingZoo && !this.stacked.has(C.drident))) return 1;
      return publicBattlePosition({ ...c, attack }, cards, canBattle || inBattle(phase));
    };
    const validMaterial = (c: Card) => c.controller === 0 && c.location === MONSTER && face(c) &&
      !this.revivedByChakanine.has(slot(c));
    const dridentRoute = () => field.some(rootedDrident) && unused(C.drident, 1) ||
      extraDrident && !this.stacked.has(C.drident) && field.some(c => zoo.has(c.code) && validMaterial(c));
    const permitsMonsterWipe = () => {
      const investment = field.some(c => zooMain.has(c.code) && validMaterial(c)) || ownMonsters.length >= 2 ||
        field.some(c => isXyz(c) && overlays(c).length > 0 || isFusion(c) && atk(c) >= 2500);
      if (!investment) return true;
      // A reset should remove pressure the board cannot answer, not trade away
      // a live starter to do what its Drident or its attackers can do.
      const pressing = enemies.filter(c => {
        const destroy = removal(c, 'destroy', false);
        return destroy >= 85 && (destroy >= 100 || power(c) >= 2600);
      });
      const shot = dridentRoute();
      const outOfReach = pressing.filter(c =>
        !field.some(a => readyToAttack(a) && battleValue(a, c) > 0));
      if (outOfReach.length <= Number(shot && outOfReach.some(c => targetRemoval(c) > 0))) return false;
      return boardGain('destroy') >= 65;
    };
    const dridentBattleBonus = (target: Card) => {
      if (!canBattle || target.location !== MONSTER || enemies.length < 2 || enemies.length > 3 || removal(target) <= 0) return 0;
      const blockers = enemies.filter(c => !sameCard(c, target));
      const planned = invocationAvailable ? fusionPlan : undefined;
      const free = (c: Card) => !planned?.pair!.some(m => sameCard(m, c));
      const attackers = field.filter(c => readyToAttack(c) && free(c));
      if (planned) attackers.push({ ...planned.fusion, position: 1 });
      if (attackers.length < Math.max(2, blockers.length)) return 0;
      const whiptails = hand.filter(c => usableWhiptail(c) && free(c)).length;
      const aleisters = hand.filter(c => c.code === C.aleister && free(c)).length;
      // Assign one attacker per surviving blocker. A hand boost can be spent only once.
      const damage = (index: number, available: Card[], tails: number, mages: number): number => {
        const blocker = blockers[index];
        if (!blocker) return available.reduce((sum, c) => sum + atk(c), 0);
        return Math.max(-Infinity, ...available.map(a => {
          const next = available.filter(c => c !== a);
          const hit = (attack: number, spendTail: number, spendMage: number) => {
            if (blocker.code === LOVING_DEFENDER && live(blocker) ||
                attack <= power(blocker) || publicBattleAttackValue({ ...a, attack }, blocker, ctx('destroy', false)) <= 0)
              return -Infinity;
            const dealt = (blocker.position ?? 1) & 12 ? 0 : attack - power(blocker);
            return dealt + damage(index + 1, next, tails - spendTail, mages - spendMage) - 150 * (spendTail + spendMage);
          };
          return Math.max(hit(atk(a), 0, 0),
            tails && zooXyz.has(a.code) ? hit(atk(a) + 1200, 1, 0) : -Infinity,
            mages && isFusion(a) ? hit(atk(a) + 1000, 0, 1) : -Infinity);
        }));
      };
      const battleDamage = damage(0, attackers, whiptails, aleisters);
      return Number.isFinite(battleDamage) ? 30 + Math.min(115, Math.max(0, battleDamage) / 35) : 0;
    };
    const makePlan = (card: Card): Plan => {
      const available = field.filter(validMaterial);
      const spare = available.filter(c => !rootedDrident(c));
      const code = card.code;
      const remainingRatHosts = field.filter(c => live(c) && overlays(c).includes(C.rat));
      const preferredStack = (c: Card) => Number(isXyz(c)) * 35 - Number(rootedDrident(c)) * 230 +
        Number(overlays(c).includes(C.rat) && ratSupply > 0) * 130 + overlays(c).length * 12 +
        Number(zooMain.has(c.code) && c.code === C.rat) * (ratSupply ? 100 : 0) + atk(c) / 60 -
        Number(c.code === C.broadbull && unused(C.broadbull, 1) && live(c)) * 40;
      const options = code === C.zeus ? available.filter(isXyz) :
        code === C.utopicDracoFuture ? spare.filter(c => c.code === C.utopicFuture) :
        zooXyz.has(code) ? (code === C.wildbow && canBattle && has(extra, C.zeus) && available.some(x => zoo.has(x.code) && boardGain('send', x) >= 100) ? available : spare)
          .filter(c => zoo.has(c.code) && c.code !== code) : [];
      const choices = this.stacked.has(code) ? [] : options;
      if (choices.length) {
        const score = code === C.zeus ? (c: Card) => overlays(c).length * 22 + materialValue(c) / 4 : preferredStack;
        const material = order(choices, score)[0].item;
        return { card, alternate: true, materials: [material] };
      }
      const future = code === C.utopicFuture || code === C.utopicDracoFuture || code === C.utopicZexal;
      const futureMaterials = code === C.utopicFuture && has(extra, C.utopicDracoFuture) && !unused(C.drident, 1)
        ? available : spare;
      const candidates = (future ? futureMaterials : spare).filter(c => future ? isXyz(c) &&
        (code === C.utopicZexal ? !zooXyz.has(c.code) && c.code !== C.emeral && c.code !== C.zeus :
          c.code !== C.utopicFuture && c.code !== C.utopicDracoFuture && c.code !== C.utopicZexal) :
        code === C.zeus ? level(c) === 12 : level(c) === 4 && !isXyz(c));
      const n = alternateMaterialCount[code] ?? 2;
      const groups = future ? [...new Set(candidates.map(rank))].map(r => candidates.filter(c => rank(c) === r)) : [candidates];
      const materials = groups.filter(group => group.length >= n).map(group =>
        order(group, c => materialValue(c) - Number(reservesFusion(c)) * 170 -
          Number(remainingRatHosts.some(x => sameCard(c, x)) && ratSupply > 0) * 150)
          .slice(0, n).map(item => item.item));
      return { card, alternate: false, materials: order(materials, group => group.reduce((n, c) => n + materialValue(c), 0))[0]?.item ?? [] };
    };
    const extraScore = (plan: Plan) => {
      if (!plan.materials.length || lethal) return -1;
      const c = plan.card, first = plan.materials[0];
      if (c.code === C.zeus && (phase !== MAIN2 || !zeusBattleReady(messages))) return -1;
      const attached = plan.alternate ? overlays(first).length + 1 : plan.materials.length;
      const ratStack = ratSupply && (overlays(first).includes(C.rat) || first.code === C.rat);
      const draw = tax(EXTRA);
      if (draw) {
        const interaction = terminal || field.some(c => live(c) && [C.mechaba, C.zeus, C.utopicDracoFuture].some(id => id === c.code));
        // One summon for an answer is cheaper than a chain of overlay upgrades.
        if (c.code === C.drident && !interaction) return 1010 - 110 * draw;
        if (c.code === C.zeus && attached >= 2 && boardGain('send', first) >= 95) return 1080 - 100 * draw;
        if (c.code === C.wildbow && canBattle && has(extra, C.zeus) && boardGain('send', first) >= 130 + 25 * draw)
          return 995 - 100 * draw;
        if (c.code === C.utopicDracoFuture && first.code === C.utopicFuture && !interaction)
          return 980 - 100 * draw;
        if (interaction || extraDrident && plan.alternate && zooXyz.has(c.code) ||
            c.code === C.utopicFuture || c.code === C.emeral) return -1;
      }
      switch (c.code) {
        case C.chakanine:
          return plan.alternate && (!terminal || !isXyz(first)) ? (ratStack && zooMain.has(first.code) ? 891 : 780) : -1;
        case C.tigermortar:
          return plan.alternate && (!terminal || ratStack || !isXyz(first)) ? (ratStack ? 877 : 761) : -1;
        case C.broadbull:
          if (plan.alternate) return ratStack ? 859 : !terminal || !isXyz(first) ? 753 : -1;
          return !terminal && extraDrident || has(extra, C.utopicFuture) && field.some(isXyz) ? 682 : -1;
        case C.drident:
          return !terminal ? 738 : plan.alternate && !isXyz(first) ? 727 : -1;
        case C.emeral: {
          const recycle = grave.filter(x => category(x) === 1).length + 1;
          if (!terminal && extraDrident && plan.materials.every(m => zooMain.has(m.code)) && !field.some(isXyz)) return -1;
          if (plan.materials.some(reservesFusion)) return -1;
          return recycle >= 3 || has(extra, C.utopicDracoFuture) && field.some(isXyz) ? 718 : -1;
        }
        case C.wildbow:
          if (canBattle && has(extra, C.zeus) && enemyField.length && (enemies.length || boardGain('send', first) >= 70)) return 902;
          return plan.alternate && !terminal && !isXyz(first) ? 748 : -1;
        case C.zeus:
          return attached >= 2 && (boardGain('send', first) > 0 ||
            this.xyzBattled && enemyField.some(x => atk(x) >= 3000) && !rootedDrident(first) || !terminal && !enemyField.length) ? 938 : -1;
        case C.utopicFuture:
          return has(extra, C.utopicDracoFuture) ? 915 : enemies.length && !terminal ? 681 : -1;
        case C.utopicDracoFuture: return 936;
        case C.utopicZexal: return 929;
        default: return -1;
      }
    };
    const protectedInvoked = (c: Card) => c.location === MONSTER && (c.code === C.mechaba || c.code === C.magellanica);
    const evenlyScore = (c: Card) => controlTrapScore(c, frame, new Set(), new Set(), 0) ?? -1;
    const comboBoost = (target: Card, material: Card) =>
      boostValue(target, atk(material), material.code === C.whiptail, material.defense ?? (material.code === C.whiptail ? 400 : 0));
    const activation = (c: Card, desc = c.description ?? 0): number | undefined => {
      const code = c.code, loc = c.location;
      // The core uses system string 221 for the effect-card confirmation.
      const genericTrigger = p.opcode === 12 && desc === 221;
      const n = indexOfEffect(code, desc);
      if (loc === SPELL && this.impermColumns.has(c.sequence ?? -1)) return -1;
      const extraTax = tax(EXTRA);
      const canBuyBoard = !terminal && !field.some(x => live(x) && [C.mechaba, C.utopicDracoFuture, C.zeus].some(id => id === x.code));
      const drawTrap = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked, ownDrawTaxActive: this.ownTax || chains.some(e => e.owner === 0 && !e.disabled && isDrawTax(e.card)),
        opponentDrawTaxActive: this.enemyTaxes.size > 0, canContinueWithoutSearch: livingZoo,
      });
      if (drawTrap !== undefined) return drawTrap > 0 ? drawTrap + 800 : drawTrap;
      if (code === C.maxx && (this.drawLocked || this.ownTax ||
          ![1, 2, MAIN1].includes(phase) && !chains.some(e => e.owner === 1 && !e.disabled && publicEffectSpecialSummons(e)))) return -1;
      if (category(c) === 1 && this.namedNegation.active(code, turn)) return -1;
      if (loc === MONSTER && ((c.status ?? 0) & 1 || this.revivedByChakanine.has(slot(c)))) return -1;
      if (opened && loc === HAND && terminal && field.some(x => x.code === C.mechaba && live(x)) &&
          [C.terraforming, C.meltdown, C.barrage, C.tenki].some(spell => spell === code) &&
          hand.filter(x => category(x) === 2).length === 1) return -1;
      if (loc === MONSTER && desc === ratEffect) {
        const ratTaxes = [
          ...(deckRats > 0 ? [tax(DECK)] : []),
          ...(has(hand, C.rat) ? [tax(HAND)] : []),
        ];
        const minRatTax = ratTaxes.length ? Math.min(...ratTaxes) : tax(DECK);
        return ratSupply && (!minRatTax || !extraDrident && canBuyBoard) ?
          (hasCost(c, true) ? 1040 : 735) : -1;
      }
      if (loc === MONSTER && desc === banishAfterBattle) return 1130;
      if (code === C.feather) {
        const backrow = enemyField.filter(x => x.location === SPELL);
        // Destroying Barrage by effect can give the opposing Drident another detach.
        if (backrow.length && backrow.every(x => x.code === C.barrage && face(x)) &&
            enemies.some(x => x.code === C.drident && live(x))) return -1;
      }
      if (code === C.darkHole && !permitsMonsterWipe()) return -1;
      if (code === C.feather || code === C.darkHole)
        return main && !lethal ? (boardSpellScore(c, frame, {
          drawLocked: this.drawLocked, drawProhibited: this.drawLocked, ownValue: keepField,
        }) ?? -1) + (code === C.feather && enemyField.some(x => x.location === SPELL) ? 1050 :
          code === C.darkHole && boardGain('destroy') >= 48 ? 970 : 0) : -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => field.some(isXyz) || frame.plannedSpecialSummons === true,
        protectBoard: terminal || field.some(protectedInvoked), preserveLightRoute: false,
        priorityFieldTargets: new Set([C.drident, C.mechaba, C.utopicDracoFuture]),
        opponentNormalUsed: this.enemyNormalUsed, breakingBoard: main && enemies.length > 0,
      });
      if (standard !== undefined) return standard > 0 ? standard + 800 : standard;
      const additional = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.incoming);
      if (additional !== undefined) return additional > 0 ? additional + 800 : additional;
      switch (code) {
        case C.terraforming:
          return !directLethal && unused(C.meltdown) && !has(hand, C.meltdown) && has(deck, C.meltdown) && !this.drawLocked ? 1055 : -1;
        case C.meltdown:
          return !directLethal && unused(C.meltdown) && (has(deck, C.aleister) && !this.drawLocked ||
            has(hand, C.invocation) && !own.some(x => x.code === C.meltdown && x.location === SPELL)) ? 1059 : -1;
        case C.tenki:
          return !directLethal && unused(C.tenki) && deck.some(x => zooMain.has(x.code)) ? 1049 : -1;
        case C.barrage:
          if (loc === GRAVE) return (genericTrigger || desc === id(code, 1)) && field.some(x => zooXyz.has(x.code)) ? 1030 : -1;
          return main && barrageReady && !lethal && (!tax(DECK) || canBuyBoard && !livingZoo &&
            !hand.some(x => zooMain.has(x.code))) && (desc === id(code) || !activeBarrage) ? 1010 - tax(DECK) * 100 : -1;
        case C.rat: return loc === MONSTER && n === 0 && deck.some(x => zoo.has(x.code)) ? 1020 : -1;
        case C.thoroughblade:
          return n === 0 && !this.drawLocked && hand.some(x => zooMain.has(x.code) &&
            (x.code !== C.rat || livingZoo || hand.filter(h => zooMain.has(h.code)).length > 1)) ? 1000 : -1;
        case C.chakanine:
          return n === 1 && (!tax(GRAVE) || canBuyBoard && !extraDrident) && grave.some(x => zoo.has(x.code)) &&
            (hasCost(c, true) && (grave.some(x => x.code === C.whiptail) || phase === MAIN2 || !usefulZoo) ||
             overlays(c).includes(C.whiptail) && overlays(c).length === 1 && has(extra, C.tigermortar) && !this.stacked.has(C.tigermortar)) ? 965 : -1;
        case C.tigermortar:
          return n === 1 && hasCost(c) && grave.some(x => zoo.has(x.code) && category(x) === 1) &&
            (hasCost(c, true) || grave.some(x => x.code === C.rat && !overlays(c).includes(C.rat) && ratSupply > 0 ||
              x.code === C.whiptail && !overlays(c).includes(C.whiptail))) ? 981 : -1;
        case C.broadbull:
          return n === 1 && !this.drawLocked && (hasCost(c, true) || ratSupply === 0 || !overlays(c).includes(C.rat)) ? 975 : -1;
        case C.drident: {
          if (n !== 1) return -1;
          const best = Math.max(0, ...enemyField.map(targetRemoval));
          if (ours && !lethal && best >= 56) return 1020 + best / 30;
          if (!ours && best >= 130) return 1050 + best / 20;
          if (!ours && best >= (opposing ? 95 : 82)) return 900 + best / 2;
          if (!ours && phase === END && best >= 58) return 886;
          return best >= 44 && targeted(c) || best >= 45 && opposing && publicEffectClearsBoard(opposing) ? 957 : -1;
        }
        case C.whiptail: {
          if (n !== 0 || !usableWhiptail(c)) return -1;
          const best = Math.max(-1, ...field.filter(x => zooXyz.has(x.code) || isXyz(x) && x.race === 32768)
            .map(x => boostValue(x, 1200, !overlays(x).includes(C.whiptail), 400)));
          if (inBattle(phase) && best > 0) return 960 + best;
          if (whiptailCanFinish() && (loc === HAND || !readyToAttack(c)) &&
              field.some(x => readyToAttack(x) && (zooXyz.has(x.code) || isXyz(x) && x.race === 32768))) return 1110;
          if (loc === MONSTER && targeted(c) && field.some(x => zooXyz.has(x.code))) return 979;
          if (!monsterWipe && (main && !lethal || !ours && (phase === END || unused(C.drident, 1) && phase === MAIN1)) &&
              field.some(x => x.code === C.drident && live(x) && !targeted(x) && !overlays(x).length) &&
              (!has(field, C.mechaba) || hand.some(x => category(x) === 1 && !sameCard(x, c)))) return 940;
          if (canBattle && field.some(x => rootedDrident(x) && !overlays(x).includes(C.whiptail) &&
              (enemies.length === 0 && atk(x) < 1200 || enemies.some(e => atk(x) < power(e) && power(e) < atk(x) + 1200))))
            return 729;
          return -1;
        }
        case C.combo:
          if (loc === GRAVE) return !this.drawLocked && new Set(grave.filter(x => x.code !== code && zoo.has(x.code)).map(x => x.code)).size >= 5 ? 971 : -1;
          if (comboWipeRecovery && field.some(x => zooXyz.has(x.code) && live(x))) return 1040;
          if (!monsterWipe && (backrowWipe || targeted(c)) && field.some(x => zooXyz.has(x.code) && live(x))) return 1040;
          if (battler && zooXyz.has(battler.code) && deck.some(x => zooMain.has(x.code) && comboBoost(battler, x) > 0))
            return 1120;
          if (monsterWipe) return -1;
          return field.some(x => zooXyz.has(x.code) && live(x)) &&
            (ours && ratSupply > 0 && !field.some(x => overlays(x).includes(C.rat)) ||
              field.some(x => x.code === C.drident && live(x) && !overlays(x).length) || !ours && phase === END) ? 940 : -1;
        case C.emeral:
          return !this.drawLocked && grave.filter(x => category(x) === 1).length + Number(overlays(c).length > 0) >= 3 ||
            grave.some(x => category(x) === 1 && !((x.type ?? 33) & 32)) ? 945 : -1;
        case C.aleister:
          if (loc === HAND) return n === 0 && inBattle(phase) && field.some(x => isFusion(x) && boostValue(x, 1000) > 0) ? 1160 : -1;
          return (n === 1 || genericTrigger) && !this.drawLocked ? 1033 : -1;
        case C.invocation:
          if (loc === GRAVE) return n === 1 && unused(code, 1) ? 1000 : -1;
          if (n !== 0 || !fusionPlan || lethal || extraTax &&
              (!canBuyBoard || fusionPlan.fusion.code !== C.mechaba)) return -1;
          if (turn === 1 && fusionPlan.fusion.code === C.magellanica &&
              (has(field, C.magellanica) || terminal && hand.filter(x => x.code === C.aleister).length === 1 &&
                fusionPlan.pair!.some(x => x.code === C.aleister && x.location === HAND)))
            return -1;
          return fusionPlan.fusion.code === C.mechaba ? 934 :
            extra.some(x => x.code === C.mechaba) && !terminal && livingZoo && usefulZoo ? 684 : 810;
        case C.mechaba: return n === 0 ? negate(true) : -1;
        case C.slumber:
          if (loc === GRAVE) return !this.drawLocked && n === 1 ? 965 : -1;
          return main && !lethal && permitsMonsterWipe() && boardGain('destroy') >= 45 ?
            1330 + boardGain('destroy') / 20 : -1;
        case C.reborn: {
          const best = Math.max(0, ...cards.filter(x => x.location === GRAVE && x.code).map(x => reviveValue(x)));
          // An established opening can keep Reborn for recovery. A spare Zoo body
          // already on the field can finish the Drident and Emeral lines.
          if (turn === 1 && livingZoo && best < 140 &&
              (terminal || field.filter(x => validMaterial(x) && level(x) === 4).length >= 2)) return -1;
          return main && !lethal && best >= 60 && (!tax(GRAVE) || canBuyBoard && !livingZoo && best >= 140)
            ? (!livingZoo && !terminal && !this.normalUsed ? 871 : 799) + best / 20 - tax(GRAVE) * 80 : -1;
        }
        case C.called: {
          return calledTarget(c, frame) || opposing?.location === GRAVE && threat >= 60 &&
            cards.some(x => x.controller === 1 && x.location === GRAVE && x.code === opposing.card) ? 1125 : -1;
        }
        // The wire can still show Battle Start when Lua offers this at Battle End.
        case C.evenly: return inBattle(phase) && evenlyScore(c) > 0 ? 1205 : -1;
        case C.zeus:
          if (n === 2 || genericTrigger) return 1020;
          return n === 1 && zeusWipe(c, chains, !lethal && (boardGain('send', c) >= (ours ? 70 : 115) ||
            enemyField.length >= 2 && boardGain('send', c) > 0 && targeted(c) ||
            !ours && phase === END && boardGain('send', c) >= 60 ||
            enemyField.some(x => atk(x) >= 3000) && boardGain('send', c) > 0)) ? 1065 : -1;
        case C.wildbow: return n === 1 || genericTrigger ? 1150 : -1;
        case C.utopicFuture:
          if (n === 0 || desc === 96) {
            if (p.opcode === 12 && desc === 96) this.replacementHost = c;
            return 1115;
          }
          return -1;
        case C.utopicDracoFuture: return n === 1 ? negate(false, true) : -1;
        case C.utopicZexal: return n === 1 && !ours ? 1150 : -1;
        case C.phantazmay:
          return loc === HAND ? (!this.drawLocked && (!tax(HAND) || !ours && canBuyBoard) ? 995 : -1) : opposing ? negate() : -1;
        case C.gameciel: return negate(true);
        case C.jizukiru: return opposing && (threat >= 60 || field.some(targeted)) ? 1105 : -1;
        case C.radian: return main ? 804 : -1;
        case C.gadarla:
          return battler && opponentBattler && atk(battler) <= power(opponentBattler) &&
            (battler.code === C.gadarla ? atk(battler) > power(opponentBattler) / 2 : opponentBattler.code !== C.gadarla) ? 1080 : -1;
        case C.kumongous: return this.incoming?.controller === 1 && atk(this.incoming) >= 1500 ? 1020 : -1;
        default: return undefined;
      }
    };

    const choose = (choice: Choice, reason: string, plan?: Plan) => {
      const c = choice.card && detail(choice.card);
      this.active = c ? { ...c, description: choice.descriptionId ?? c.description } : undefined;
      if (c?.code === C.called && (choice.label === '发动' || choice.label === '连锁发动'))
        this.calledTarget = calledTarget(c, frame);
      this.summon = plan;
      if (choice.label === '攻击' && c) this.battle = { attacker: c };
      if (choice.label === '通常召唤' || choice.label === '覆盖怪兽') this.normalUsed = true;
      return emit({ value: choice.value }, reason, c?.code);
    };
    const command = () => {
      const choices = p.choices ?? [];
      if (!choices.length) return fail('Empty command prompt');
      const actions = p.opcode === 16 ? ['连锁发动'] : p.opcode === 10 ? ['攻击', '发动'] :
        ['发动', '通常召唤', '特殊召唤', '覆盖怪兽', '覆盖魔法／陷阱', '改变表示形式'];
      const transitions = p.opcode === 16 ? ['不连锁／继续'] : p.opcode === 10 ? ['进入主要阶段 2', '结束回合'] :
        ['进入战斗阶段', '结束回合', '洗切手牌'];
      for (const o of choices) {
        if (!(o.card ? actions : transitions).includes(o.label)) return fail(`Unexpected command ${o.label}`);
      }
      const forced = choices.filter(o => o.card?.forced);
      if (p.forced && !forced.length) return fail('Missing mandatory chain candidate');
      for (const o of forced) {
        const c = o.card!;
        const desc = o.descriptionId ?? c.description;
        const acquired = c.controller === 0 && c.location === MONSTER && this.acquiredMonsters.get(slot(c)) === c.code;
        if (desc !== banishAfterBattle && !acquired) return fail(`Uncovered mandatory activation ${c.code} description ${desc ?? '-'}`);
      }
      const advanceToBattle = p.opcode === 11 && canBattle && !ownMonsters.length && !ownBackrow.length &&
        hand.some(c => c.code === C.evenly && evenlyScore(c) > 0) && choices.find(o => o.label === '进入战斗阶段');
      if (advanceToBattle) return choose(advanceToBattle, 'reach Battle End with an empty field for Evenly Matched');
      const enemyKaiju = enemies.find(c => face(c) && kaijus.has(c.code));
      const plans = new Map<Choice, Plan>();
      const candidates = order(forced.length ? forced : choices, o => {
        if (!o.card) return -1;
        const c = detail(o.card);
        switch (o.label) {
          case '连锁发动': case '发动': return activation(c, o.descriptionId) ?? -1;
          case '攻击': return attackValue(c);
          case '特殊召唤': {
            if (c.location === EXTRA) {
              const plan = makePlan(c);
              plans.set(o, plan);
              return extraScore(plan);
            }
            if (c.code === C.photon || kaijus.has(c.code)) plans.set(o, { card: c, alternate: false, materials: [] });
            if (c.code === C.photon) return field.length === 0 && !lethal &&
              (!tax(HAND) || openMechaba && !tax(EXTRA)) ? 1210 - tax(HAND) * 200 : -1;
            if (!kaijus.has(c.code) || lethal) return -1;
            const same = choices.filter(x => x.label === o.label && x.card && sameCard(x.card, c));
            // The core lists the Kaiju's tribute procedure before its own-side procedure.
            const ownSide = enemyKaiju && (same.length === 1 || same.at(-1) === o) && !field.some(x => kaijus.has(x.code));
            if (ownSide) return 1135 + atk(c) / 60 - (c.code === C.jizukiru && !has(field, C.mechaba) && has(hand, C.invocation) ? 4 : 0);
            const victim = Math.max(0, ...enemies.map(kaijuVictim));
            if (enemies.some(fundedEnemyDrident)) return 1350 + victim / 12 - atk(c) / 45;
            return victim >= 123 ? 1190 + victim / 12 - atk(c) / 45 : -1;
          }
          case '通常召唤': {
            const required = tributeRequirement(c);
            if (required) {
              if (!canBattle || enemies.length || lethal) return -1;
              const group = tributeGroup(ownMonsters, required, required);
              if (!group || remainingAttack() - group.reduce((sum, i) =>
                sum + (readyToAttack(ownMonsters[i]) ? atk(ownMonsters[i]) : 0), 0) + atk(c) < lp[1]) return -1;
              plans.set(o, { card: c, alternate: false, materials: group.map(i => ownMonsters[i]), tribute: true });
              return 1990;
            }
            if (c.code === C.aleister) return openMechaba ? 950 :
              barrageReady || livingZoo || !usefulZoo || !hand.some(x => zooMain.has(x.code)) ? 923 : 808;
            if (zooMain.has(c.code) && usefulZoo) {
              if (barrageReady && has(hand, C.aleister) && !livingZoo) return 875;
              if (livingZoo && c.code !== C.rat) return 627;
              return 835 + zooStarter(c) / 4;
            }
            return category(c) === 1 && atk(c) >= 1500 && canBattle ? 650 : -1;
          }
          case '覆盖魔法／陷阱':
            if (c.code === C.combo) return !livingZoo && field.some(x => x.code === C.mechaba && live(x)) &&
              hand.filter(x => category(x) === 4).length === 1 ? -1 : 697;
            if (c.code === C.imperm && !(field.some(x => x.code === C.mechaba) &&
              enemies.length === 0 && hand.filter(x => category(x) === 4).length === 1)) return 694;
            if (c.code === C.called && !field.some(x => x.code === C.mechaba && hand.filter(h => category(h) === 2).length === 1)) return 691;
            if (c.code === C.evenly && (ownMonsters.length || ownBackrow.length)) return 689;
            return -1;
          case '覆盖怪兽':
            return !field.length && enemies.length > 0 && atk(c) < Math.max(...enemies.map(atk)) &&
              (c.code === C.aleister || zooMain.has(c.code)) ? 620 : -1;
          case '改变表示形式': {
            const position = desiredPosition(c);
            return position !== c.position && (position === 1 && canBattle && attackValue(c) > 0 ||
              position === 4 && !canBattle && atk(c) < (c.defense ?? 0)) ? 670 : -1;
          }
          default: return -1;
        }
      });
      const best = candidates[0];
      if (p.opcode === 10 && !choices.some(o => !o.card)) {
        const required = publicRequiredAttack(choices, o => attackValue(detail(o.card!)));
        if (required && (!best || best.item.label === '攻击' || best.score <= 0))
          return choose(required, 'take the mandatory attack with the best public outcome');
      }
      const enterBattle = directLethal ? choices.find(o => o.label === '进入战斗阶段') : undefined;
      if (enterBattle && !forced.length)
        return choose(enterBattle, 'enter Battle Phase for confirmed direct lethal');
      if (best && (best.score > 0 || forced.length))
        return choose(best.item, `${best.item.label} ${best.item.card!.code} (priority ${Math.round(best.score)})`, plans.get(best.item));
      if (p.opcode === 16) {
        const pass = choices.find(o => !o.card && o.value === -1);
        return pass ? choose(pass, 'hold interactions for a better window') : fail('No legal chain pass');
      }
      const next = (canBattle && field.some(c => (c.position ?? 1) & 1 && attackValue(c) > 0) ?
        choices.find(o => o.label === '进入战斗阶段') : undefined) ??
        choices.find(o => o.label === '进入主要阶段 2') ?? choices.find(o => o.label === '结束回合') ??
        choices.find(o => o.label === '进入战斗阶段');
      return next ? choose(next, 'advance the native phase') : fail('No covered phase transition');
    };

    const invSelection = (c: Card, selected: Card[], candidates: Card[]) => {
      const fusion = this.incoming?.code;
      if (hint === HINT.summon && c.location === EXTRA && c.controller === 0) {
        const pair = fusionPair(c.code, fusionPool);
        return fusionValue(c.code) + (pair?.reduce((sum, m) => sum + fusionMaterialValue(m), 0) ?? 0) / 3;
      }
      if (hint === HINT.returnHand && c.location === BANISHED && c.controller === 0 && c.code === C.aleister) return 1;
      if (hint !== HINT.fusion || fusion === undefined || !fusions.has(fusion) ||
          ![HAND, MONSTER, GRAVE].includes(c.location) || c.controller === 1 && c.location !== GRAVE) return -Infinity;
      if (selected.length) {
        const valid = selected[0].code === C.aleister ? partner(c, fusion) : c.code === C.aleister;
        return valid ? fusionMaterialValue(c) : -Infinity;
      }
      if (c.code === C.aleister) return 400 + fusionMaterialValue(c);
      if (partner(c, fusion) && candidates.some(x => x.code === C.aleister)) return fusionMaterialValue(c);
      return -Infinity;
    };
    const selectValue = (c: Card, selected: Card[], offered: Card[]) => {
      if (creatureSwap && c.controller === 0 && c.location === MONSTER) return -keepField(c);
      if (yubelRelease && c.controller === 0 && c.location === MONSTER && c.sequence !== resolving.sequence)
        return -keepField(c);
      if (hint === HINT.attackTarget && p.opcode === 15 && attacker?.controller === 0 &&
          offered.every((x): x is Card & { sequence: number } => x.sequence !== undefined) &&
          isBattleAttackTargetPrompt(ours, inBattle(phase), chains.length, p.min ?? 0, p.max ?? 0, offered))
        return battleValue(attacker, c);
      if (this.summon && kaijus.has(this.summon.card.code) && [HINT.remove, HINT.release].some(x => x === hint))
        return kaijuVictim(c);
      if (hint === HINT.detach && (this.replacementHost || description === ratEffect ||
          source !== undefined && (zooXyz.has(source) || [C.emeral, C.zeus, C.utopicFuture, C.utopicDracoFuture, C.utopicZexal].some(id => id === source)) ||
          resolving?.owner === 1 && c.controller === 0 && Boolean(c.location & OVERLAY))) {
        if (this.replacementHost || resolving?.owner === 1)
          return 200 - zooMaterial(c) - atk(c) / 100 - Number(c.code === C.drident || c.code === C.zeus || c.code === C.emeral) * 20;
        const host = this.active && detail(this.active);
        return detachValue(c, host);
      }
      if (description === ratEffect && hint === HINT.summon && c.controller === 0 && c.code === C.rat &&
          [DECK, HAND].includes(c.location)) return (c.location === DECK ? 170 : 100) - tax(c.location) * 120;
      if (source === C.rat && hint === HINT.grave && c.controller === 0 && c.location === DECK && zoo.has(c.code)) {
        if (c.code === C.combo) return has(hand, C.combo) || !has(deck, C.whiptail) ||
          opened && turn === 1 && (has(hand, C.whiptail) || has(grave, C.whiptail)) ? 200 : 115;
        if (c.code === C.whiptail) return has(extra, C.tigermortar) && !has(grave, C.whiptail) ? 190 : 126;
        if (c.code === C.thoroughblade) return 140;
        if (c.code === C.rat) return ratSupply > 1 ? 10 : 55;
        return 35;
      }
      if (source === C.barrage) {
        if (hint === HINT.destroy && c.controller === 0 && face(c)) {
          if (c.code === C.barrage) {
            const reload = field.some(x => zooXyz.has(x.code) && (x.code === C.drident && live(x) &&
              overlays(x).length < 2 || x.code === C.wildbow && has(extra, C.zeus) && overlays(x).length < 3 ||
              x.code === C.broadbull && unused(x.code, 1) && !this.drawLocked && !overlays(x).length));
            return reload ? 230 : 105;
          }
          if (c.code === C.tenki || c.code === C.meltdown) return 140;
          return c.location === MONSTER ? 55 - keepField(c) : 100;
        }
        if (hint === HINT.summon && c.controller === 0 && c.location === DECK && zooMain.has(c.code)) return zooStarter(c, true);
        if (hint === HINT.target && ownFaceUpXyz(c) && zooXyz.has(c.code)) return targetStack(c);
      }
      if (source === C.thoroughblade && hint === HINT.discard && zooMain.has(c.code)) return discardValue(c);
      if (source === C.chakanine && hint === HINT.summon && c.controller === 0 && zoo.has(c.code)) return reviveValue(c, true);
      if (source === C.tigermortar) {
        if ((hint === id(C.tigermortar, 2) || hint === HINT.target) && ownFaceUpXyz(c)) {
          if (c.code === C.tigermortar && ratSupply > 0 && has(grave, C.rat) && !overlays(c).includes(C.rat)) return 300;
          return targetStack(c);
        }
        if (hint === HINT.xyz && c.controller === 0 && c.location === GRAVE && zoo.has(c.code) && category(c) === 1) {
          if (c.code === C.rat && ratSupply > 0 && !this.active?.overlays?.includes(C.rat)) return 205;
          return zooMaterial(c);
        }
      }
      if (source === C.drident && hint === HINT.destroy && face(c) && [MONSTER, SPELL].includes(c.location))
        return c.controller === 1 ? targetRemoval(c) + dridentBattleBonus(c) : -1000 - keepField(c);
      if ((source === C.broadbull || source === C.tenki) && hint === HINT.hand && c.controller === 0 && c.location === DECK) {
        if (!zooMain.has(c.code)) return 30 + atk(c) / 100;
        if (opened && turn === 1 && livingZoo && !handStarter && c.code === C.rat && deckRats >= 2 &&
            own.some(x => x.code === C.combo && [HAND, SPELL].includes(x.location))) return 224;
        if (livingZoo || terminal || this.normalUsed) {
          if (c.code === C.whiptail && !has(hand, C.whiptail)) return 204;
          if (c.code === C.thoroughblade && !has(hand, C.thoroughblade)) return 177;
        }
        return zooStarter(c) - hand.filter(h => h.code === c.code).length * 74;
      }
      if (source === C.combo) {
        if (hint === HINT.target && ownFaceUpXyz(c) && zooXyz.has(c.code))
          return battleTargetBonus(c, 300) + targetStack(c);
        if (hint === HINT.xyz && c.controller === 0 && c.location === DECK && zooMain.has(c.code)) {
          if (opened && !ours && chains.some(link => link.owner === 1 && isMonsterWipe(link)) && !wipeRecoveryNames.has(c.code))
            return 350 + zooMaterial(c);
          if (battler && comboBoost(battler, c) > 0) return 300 + zooMaterial(c);
          return zooMaterial(c) + (c.code === C.rat && !ours ? -65 : 0);
        }
        if (hint === HINT.deck && c.controller === 0 && c.location === GRAVE && zoo.has(c.code) && c.code !== C.combo)
          return (zooXyz.has(c.code) ? 160 : 83) - Number(c.code === C.whiptail) * 25;
      }
      if (source === C.whiptail && hint === HINT.target && ownFaceUpXyz(c) &&
          (c.race === undefined || c.race === 32768))
        return battleTargetBonus(c, 350) + targetStack(c) + Number(whiptailCanFinish() && readyToAttack(c)) * 250;
      if (source === C.emeral && c.controller === 0 && c.location === GRAVE) {
        if (hint === HINT.deck && category(c) === 1) {
          if (c.code === C.rat) return 160 - Number(has(hand, C.rat)) * 35;
          if (zooXyz.has(c.code)) return 175 + Number(c.code === C.drident && !extraDrident) * 25;
          return 85 + Number(c.code === C.mechaba) * 25 - Number(c.code === C.aleister && has(hand, C.invocation)) * 65;
        }
        if (hint === HINT.summon) return reviveValue(c);
      }
      if (source === C.aleister && hint === HINT.faceup && c.controller === 0 && c.location === MONSTER && face(c) && isFusion(c))
        return battleTargetBonus(c, 300) + atk(c) / 100;
      if (source === C.meltdown && hint === HINT.hand && c.controller === 0 && c.location === DECK && c.code === C.aleister) return 1;
      if (source === C.terraforming && hint === HINT.hand && c.controller === 0 && c.location === DECK && c.code === C.meltdown) return 1;
      if (source === C.invocation) return invSelection(c, selected, offered);
      if ((source === C.mechaba || source === C.phantazmay || this.summon?.card.code === C.utopicZexal) &&
          (hint === HINT.discard || hint === HINT.grave)) return discardValue(c);
      if (source === C.phantazmay && hint === HINT.deck && c.location === HAND) return discardValue(c);
      if (source === C.slumber && c.controller === 0 && c.location === DECK && kaijus.has(c.code)) {
        if (hint === id(C.slumber, 2)) return atk(c) + Number(c.code === C.jizukiru && has(hand, C.invocation)) * 240;
        if (hint === id(C.slumber, 3)) return 4000 - atk(c);
        if (hint === HINT.hand) return enemies.some(x => face(x) && kaijus.has(x.code)) ? atk(c) : 4000 - atk(c);
      }
      if (source === C.reborn && hint === HINT.summon && c.location === GRAVE) return reviveValue(c);
      if (source === C.jizukiru && hint === HINT.destroy && [MONSTER, SPELL].includes(c.location))
        return c.controller === 1 ? removal(c, 'destroy', false) : -1000 - keepField(c);
      if (source === C.zeus && hint === HINT.xyz && c.controller === 0 && [HAND, DECK, EXTRA].includes(c.location))
        return c.location === DECK ? 220 - Number(zooMain.has(c.code)) * 100 : c.location === HAND ? discardValue(c) : 20;
      if (source === C.called && hint === HINT.remove && c.controller === 1 && c.location === GRAVE) {
        const called = { code: C.called, controller: 0, location: SPELL };
        const link = chains.findLastIndex(e => e.owner === 0 && e.card === C.called);
        const beforeCalled = link === -1 ? frame : { ...frame, chains: chains.slice(0, link) };
        const planned = this.calledTarget ?? calledTarget(called, beforeCalled);
        if (planned?.target && (slot(c) !== slot(planned.target) || c.code !== planned.code)) return -Infinity;
        const named = planned?.code ?? beforeCalled.chains.findLast(x => x.owner === 1 && !x.disabled)?.card;
        return publicGraveRemovalValue(c, frame) + Number(c.code === named) * 1000;
      }
      if (source === C.imperm && [HINT.faceup, HINT.target, HINT.negate].some(x => x === hint) &&
          c.controller === 1 && c.location === MONSTER && face(c)) {
        const pending = [...chains].reverse().find(x => x.owner === 1 && !x.disabled && x.location === MONSTER);
        return publicNegationTargetValue(c, frame) + Number(pending?.card === c.code && pending.sequence === c.sequence) * 1000;
      }
      if (effect?.owner === 1 && effect.card === C.evenly && hint === HINT.remove && c.controller === 0 && [MONSTER, SPELL].includes(c.location))
        return -keepField(c) - Number(c.code === C.combo) * 40;
      if (hint === HINT.grave && c.controller === 0 && c.location === MONSTER &&
          (effect?.card === TCBOO || offered.every(x => x.controller === 0 && x.location === MONSTER))) {
        const materialBonus = isXyz(c) ? overlays(c).length * 35 + Number(rootedDrident(c) && unused(C.drident, 1)) * 90 : 0;
        const spentBonus = Number(this.revivedByChakanine.has(slot(c))) * 45 +
          Number(c.code === C.broadbull && !unused(C.broadbull, 1)) * 40 +
          Number(c.code === C.drident && !unused(C.drident, 1)) * 35 +
          Number(isXyz(c) && overlays(c).length === 0) * 50;
        return 1000 - keepField(c) - materialBonus + spentBonus;
      }
      if (phase === END && (hint === HINT.discard || hint === HINT.grave) && source === undefined) return discardValue(c);
      return -Infinity;
    };

    const pick = () => {
      const offered = p.cards, selected = (p.selected ?? []).map(detail);
      const toggle = p.opcode === 26, min = p.min, max = p.max;
      if (!offered || min === undefined || max === undefined || !Number.isInteger(min) || !Number.isInteger(max) ||
          min < 0 || (p.opcode === 20 ? max < 1 : max < min) || toggle && p.selected === undefined) return fail('Malformed card selection');
      if (p.opcode === 15 && source === C.phantazmay && hint === HINT.deck && min === 0 && max === 0)
        return emit({ indices: [] }, 'return zero cards when the opposing Links have left the field');
      const options = offered.map(detail);
      const plan = this.summon;
      const xyz = plan?.card.location === EXTRA && isXyz(plan.card) && hint === HINT.xyz ? plan : undefined;
      const fusion = source === C.invocation && hint === HINT.fusion && this.incoming && fusions.has(this.incoming.code);
      const recycle = source === C.combo && hint === HINT.deck;
      const kaiju = plan && kaijus.has(plan.card.code) && [HINT.release, HINT.remove].some(x => x === hint);
      if (p.opcode === 20 && !(yubelRelease && min === 1)) {
        if (min < 1 || max < 1) return fail('Uncovered tribute selection');
        const choices = tributeGroup(options, min, max);
        return choices ? emit({ indices: choices }, 'pay the native release value with the least costly own monsters') :
          fail('Insufficient legal tributes for the planned Normal Summon');
      }
      if (toggle && p.finishable) {
        if (xyz && selected.length === xyz.materials.length) return emit({ cancel: true }, 'confirm the planned Xyz material group');
        if (fusion && selected.length === 2) return emit({ cancel: true }, 'confirm the Invoked fusion materials');
        if (recycle && selected.length === 5) return emit({ cancel: true }, 'confirm five different Zoodiac names');
        if (hint === HINT.detach && selected.length >= min && selected.length && selectValue(selected[0], [], options) > -Infinity) return emit({ cancel: true }, 'confirm the detach cost');
      }
      const ranked = order(options, c => {
        if (selected.some(x => sameCard(c, x) && (!(c.location & OVERLAY) || c.position === x.position))) return -Infinity;
        if (recycle && selected.some(x => x.code === c.code)) return -Infinity;
        if (!xyz) {
          const score = selectValue(c, selected, options);
          if (source === C.emeral && hint === HINT.deck && opened && score > -Infinity) {
            const earlierCopies = options.slice(0, options.indexOf(c)).filter(x => x.code === c.code && x.controller === 0 && x.location === GRAVE).length;
            if (c.code === C.rat && deckRats + earlierCopies < 2) return 195 - earlierCopies * 10;
            if (c.code !== C.rat && earlierCopies > 0) return score - 72;
            if (c.code === C.tigermortar && options.some(x => x.code === C.rat)) return score + 8;
          }
          return score;
        }
        if (!validMaterial(c)) return -Infinity;
        if (xyz.materials.some(x => sameCard(x, c))) return 1000 + materialValue(c);
        if (xyz.alternate && zooXyz.has(xyz.card.code) && (c.code === xyz.card.code || !zoo.has(c.code))) return -Infinity;
        if (xyz.alternate && xyz.card.code === C.zeus && !isXyz(c)) return -Infinity;
        if (xyz.alternate && xyz.card.code === C.utopicDracoFuture && c.code !== C.utopicFuture) return -Infinity;
        return materialValue(c);
      }).filter(x => x.score > -Infinity);
      const count = toggle ? 1 : min;
      // A simultaneous Fusion material selection must pick a legal pair.
      if (fusion && !toggle && count === 2) {
        const pair = fusionPair(this.incoming!.code, options);
        if (!pair) return fail('No legal Invoked fusion pair');
        return emit({ indices: pair.map(c => options.indexOf(c)) }, 'use Aleister and the matching Fusion Attribute');
      }
      const picks = [];
      const seen = new Set(selected.map(c => c.code));
      for (const entry of ranked) {
        if (picks.length === count) break;
        if (recycle && seen.has(entry.item.code)) continue;
        picks.push(entry);
        seen.add(entry.item.code);
      }
      if (picks.length !== count || !count) return fail(`Uncovered selection: ${offered.map(c => `${c.code}@${slot(c)}`).join(', ')}`);
      if (creatureSwap) this.offeredForSwap = picks[0].item;
      if (hint === HINT.detach) this.replacementHost = undefined;
      if (source === C.invocation && hint === HINT.summon) this.incoming = picks[0].item;
      if (xyz && xyz.alternate) {
        xyz.materials = [picks[0].item];
        this.stacked.add(xyz.card.code);
      }
      const reason = xyz ? 'select Xyz materials for the planned summon' :
        kaiju ? 'tribute the highest-threat opposing monster' :
        recycle ? 'recycle distinct Zoodiac names' :
        hint === HINT.detach ? 'detach expendable material before Ratpier and Whiptail' : `select for native hint ${hint}`;
      return emit({ indices: picks.map(x => x.index) }, reason, picks[0].item.code);
    };

    switch (p.opcode) {
      case 10: case 11: case 16: return command();
      case 12: {
        const code = resolvePromptCardCode({ opcode: p.opcode, code: p.code, card: p.card });
        const desc = p.description ?? p.card?.description;
        if (!code || desc === undefined || !Number.isInteger(desc) || desc < 0)
          return fail('Missing optional effect context');
        const aleisterTrigger = code === C.aleister && (desc === 221 || indexOfEffect(code, desc) === 1);
        const location = p.card?.location ?? (aleisterTrigger ? MONSTER : undefined);
        const candidates = own.filter(c => c.code === code && ![DECK, EXTRA].includes(c.location) &&
          (location === undefined || c.location === location));
        const summon = aleisterTrigger || desc === 221 ? this.incoming : undefined;
        const link = chains.findLast(e => e.owner === 0 && !e.disabled && e.card === code && e.description === desc);
        const offered = p.card ? { ...p.card, code } :
          candidates.find(c => summon && sameCard(c, summon)) ??
          candidates.find(c => link && c.location === link.location && c.sequence === link.sequence) ??
          (candidates.length === 1 ? candidates[0] : undefined);
        if (!offered) return fail(`Cannot identify optional effect instance for ${code}/${desc}`);
        const card = detail(offered), priority = activation(card, desc);
        if (priority === undefined) return fail(`Uncovered optional effect ${code} description ${desc}`);
        return priority > 0 ? choose({ value: 1, label: '发动', card, descriptionId: desc }, 'accept the offered effect') :
          emit({ value: 0 }, 'decline the offered effect', card.code);
      }
      case 13:
        if (yubelUpkeep && p.description === id(YUBEL, 2))
          return emit({ value: 0 }, 'let the acquired Yubel destroy itself at End Phase', YUBEL);
        if (p.description === 30 && attacker?.controller === 0)
          return emit({ value: Number(attackValue(attacker) > 0) }, 'reassess the attack replay');
        if (p.description === 31 && attacker?.controller === 0) {
          const bestTarget = Math.max(-1, ...enemies.map(c => battleValue(attacker, c)));
          const direct = directDamage(attacker);
          return emit({ value: Number(direct >= lp[1] || direct > 0 && 30 + direct / 30 > bestTarget ||
            attacker?.code === C.wildbow && has(extra, C.zeus) && bestTarget <= 17) }, 'compare direct attack with the remaining targets');
        }
        if (p.description === id(C.tenki)) return emit({ value: Number(!this.drawLocked) }, 'decide whether to search a Beast-Warrior');
        if (p.description === id(C.meltdown)) return emit({ value: Number(!this.drawLocked) }, 'decide whether to search Aleister');
        if (this.summon && alternateXyz.has(this.summon.card.code) && p.description === id(this.summon.card.code))
          return emit({ value: Number(this.summon.alternate) }, 'choose between the planned alternate and ordinary Xyz procedures');
        if (p.description === id(C.jizukiru, 1))
          return emit({ value: Number(enemyField.some(c => removal(c, 'destroy', false) > 0)) }, 'destroy an opposing card after Jizukiru negates');
        return fail(`Uncovered confirmation ${p.description ?? '-'}`);
      case 14: {
        const choices = p.choices ?? [];
        const encoded = (c: Choice) => c.descriptionId ?? Number(c.label);
        if (choices.length > 0 && choices.every(c => [id(C.emeral, 1), id(C.emeral, 2)].includes(encoded(c)))) {
          const option = (!this.drawLocked ? choices.find(c => encoded(c) === id(C.emeral, 1)) : undefined) ??
            choices.find(c => encoded(c) === id(C.emeral, 2));
          return option ? emit({ value: option.value }, 'choose Emeral’s recycle and draw or non-Effect revival') :
            fail('Emeral draw is locked and no alternate mode is offered');
        }
        return fail(`Uncovered option ${choices.map(encoded).join(', ')}`);
      }
      case 15: case 20: case 26: return pick();
      case 18: case 24: {
        const count = p.count === undefined ? 0 : Math.max(1, p.count);
        if (!count || !Number.isInteger(count) || !p.places || p.places.length < count) return fail('Malformed place selection');
        const placed = order(p.places, place => {
          if (place.location === MONSTER && place.controller === 1 && this.summon && kaijus.has(this.summon.card.code)) return 120 - place.sequence;
          if (place.location === MONSTER && place.controller === 0) return [90, 82, 80, 81, 89, 101, 100][place.sequence] ?? 0;
          if (place.location === SPELL && place.controller === 0) return ([90, 83, 79, 80, 89, 95][place.sequence] ?? 0) -
            Number(this.impermColumns.has(place.sequence)) * 2000 -
            Number(enemyField.some(c => c.location === SPELL && c.sequence === 4 - place.sequence && !face(c))) * 35;
          return -1;
        });
        return emit({ indices: placed.slice(0, count).map(x => x.index) }, 'choose offered monster or backrow zones');
      }
      case 19: {
        if (!p.code || !p.choices?.length) return fail('Missing position options');
        const c = this.summon?.card.code === p.code ? this.summon.card :
          this.incoming?.code === p.code ? detail(this.incoming) :
            own.find(x => x.code === p.code) ?? { code: p.code, controller: 0, location: MONSTER, sequence: 0 };
        const wanted = desiredPosition(c);
        const choice = [wanted, wanted === 1 ? 4 : 1, 8, 2].map(value => p.choices!.find(c => c.value === value)).find(x => x);
        return choice ? emit({ value: choice.value }, 'choose the incoming monster’s battle position', c.code) :
          fail('No legal battle position');
      }
      case 21: case 25: {
        if (p.opcode !== 21 || !p.cards?.length || !p.cards.every(c =>
          [C.rat, C.thoroughblade, C.aleister, C.barrage, C.whiptail, C.phantazmay, C.wildbow, C.zeus, C.kumongous].some(id => id === c.code)))
          return fail('Uncovered native sort candidates');
        const priority = (c: Card) => c.code === C.aleister ? 10 : c.code === C.thoroughblade ? 20 : 15;
        return emit({ indices: order(p.cards, priority).map(x => x.index) }, 'order known simultaneous triggers');
      }
      case 22: {
        if (!source || !kaijus.has(source) || p.counterType !== 0x37 || !p.cards?.length || p.count === undefined || p.count <= 0)
          return fail('Uncovered counter allocation');
        let remaining = p.count;
        const counts = p.cards.map(c => {
          const used = Math.min(c.available ?? 0, remaining);
          remaining -= used;
          return used;
        });
        return remaining === 0 ? emit({ counts }, 'pay the offered Kaiju counter cost') : fail('Insufficient Kaiju counters');
      }
      case 23: {
        const cards = p.cards ?? [], mandatory = p.mandatory ?? [], target = p.target ?? 0;
        const min = p.min ?? 0, max = p.max ?? 0, mode = p.mode ?? 0;
        if (target <= 0 || !Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0 ||
            (mode === 0 && max > 0 && max < min) || (mode !== 0 && mode !== 1)) return fail('Malformed SELECT_SUM prompt');
        const cap = mode === 0 && max > 0 ? Math.min(max, cards.length) : cards.length;
        type Sum = { indices: number[]; total: number; floor: number; least: number; cost: number };
        let sums = new Map<string, Sum>([['0', { indices: [], total: 0, floor: 0, least: Infinity, cost: 0 }]]);
        for (const [i, card] of [...mandatory, ...cards].entries()) {
          const fixed = i < mandatory.length;
          const u = (card.parameter ?? card.level ?? 1) >>> 0;
          const scalar = (u & 0x80000000) !== 0;
          const low = scalar ? (u & 0x7fffffff) : (u & 0xffff);
          const high = scalar ? 0 : (u >>> 16);
          const values = mode === 0 ? [...new Set([low, high].filter(Boolean))] : [Math.max(low, high)];
          const next = fixed ? new Map<string, Sum>() : new Map(sums);
          for (const sum of sums.values()) {
            if (!fixed && sum.indices.length >= cap) continue;
            for (const value of values) {
              const total = sum.total + value;
              const floor = sum.floor + (high ? Math.min(low, high) : low);
              const least = Math.min(sum.least, high ? Math.min(low, high) : low);
              if (mode === 0 ? total > target : floor - least >= target) continue;
              const indices = fixed ? sum.indices : [...sum.indices, i - mandatory.length];
              const cost = sum.cost + (fixed ? 0 : 1 + keepField(detail(card)));
              const key = mode === 0 ? `${indices.length}:${total}` : `${indices.length}:${total}:${floor}:${least}`;
              if (cost < (next.get(key)?.cost ?? Infinity)) next.set(key, { indices, total, floor, least, cost });
            }
          }
          sums = next;
        }
        const best = [...sums.values()].filter(s => mode === 0
          ? s.total === target && (s.indices.length >= min || (!s.indices.length && mandatory.length > 0))
          : s.total >= target).sort((a, b) => a.indices.length - b.indices.length || a.cost - b.cost)[0];
        if (!best) return fail('No legal SELECT_SUM group');
        return emit({ indices: best.indices }, 'select legal SELECT_SUM materials');
      }
      case 132:
        if (p.choices?.some(c => c.value === 2)) return emit({ value: 2 }, 'choose scissors');
        return fail('Missing rock-paper-scissors choice');
      default: return fail('Unsupported native prompt');
    }
  }
}
