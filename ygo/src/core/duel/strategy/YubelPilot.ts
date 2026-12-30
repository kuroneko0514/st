import { CardPolicy } from './SharedCardPolicy.ts';
import { GENERIC_HANDTRAPS, isBattleAttackTargetPrompt, solveSelectSum } from './SharedPilotGuardrails.ts';
import { planLinkMaterials, hasLinkSummonZone, type LinkMaterialRule } from './SharedLinkMaterials.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  publicEffectSpecialSummons,
  publicChainNegationTargetValue,
  publicNegationTargetValue,
  publicMonsterTargetable,
  publicEffectThreatensFieldTarget,
  sharedCounterRegistry,
  publicEffectClearsBoard,
  assessPublicEffect,
  publicSelectionDetails,
  choosePublicCounter,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicOpponentFusionMaterial,
  publicBattleAttackValue,
  publicBattlePosition,
  publicRequiredAttack,
} from './SharedOpponentEvaluation.ts';
import {
  HAND_TRAPS,
  DRAW_HAND_TRAPS,
  NAMED_COUNTERS,
  isDrawTax,
  standardHandTrapScore,
  namedStarterProtection,
  calledEffectTarget,
  calledRevivalTargetInstance,
  drawInterruptionCounterTarget,
  drawHandTrapScore,
  graveInterruptionScore,
  graveInterruptionTargetValue,
  additionalHandTrapScore,
  boardSpellScore,
  controlTrapScore,
  DD_CROW,
  utilityPlans,
  utilitySelection,
  expandFieldFirstSelection,
  type UtilityCard,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const YUBEL = {
  // Core Yubel
  yubel: 78371393,
  terror: 4779091,
  spirit: 90829280,
  phantom: 80453041,
  lotus: 62318994,
  squirmer: 24215921,
  pain: 65261141,
  throne: 93729896, // 噩梦之玉座
  // Sacred Beast small engine
  beckoning: 81034083,
  chaosBeast: 27439792,
  gates: 80312545,
  almiraj: 60303245, // 转生炎兽 独角兔
  // Unchained engine
  sharvara: 41165831,
  chamber: 80801743,
  yama: 24269961,
  rage: 67680512,
  abomination: 29479265, // 破械双王神 来迎
  // Fiendsmith engine
  engraver: 60764609,
  lacrima: 28803166,
  lurrie: 97651498,
  tract: 98567237,
  paradise: 99989863,
  requiem: 2463794,
  sequence: 49867899,
  agnumday: 32991300,
  necroquip: 93860227,
  desirae: 82135803,
  moon: 71818935, // 闭锁天之月
  // Extra Deck bosses & utility
  caesar: 79559912,
  varudras: 70636044,
  gustav: 56910167,
  liebe: 26096328,
  sp: 29301450,
  gorgon: 12067160,
  terraforming: 73628505, // 星球改造
  // Modern web-build packages (Super Poly / Loving Defender / Eternal Favorite / Bystials)
  lovingDefender: 47172959,
  eternalFavorite: 87532344,
  superPoly: 48130397,
  garura: 11765832,
  mudragon: 54757758,
  magnamhut: 33854624,
  druiswurm: 6637331,
  baldrake: 72656408,
} as const;

const M = YUBEL;
const yubelMonsters = new Set<number>([M.yubel, M.terror, M.spirit, M.phantom, M.lovingDefender]);
const zeroZeroFiends = new Set<number>([M.yubel, M.terror, M.spirit, M.phantom, M.lotus, M.squirmer, M.beckoning, M.chaosBeast]);
const lightFiends = new Set<number>([M.engraver, M.lacrima, M.lurrie, M.requiem, M.moon, M.desirae]);
const fiendsmithLinks = new Set<number>([M.requiem, M.sequence, M.agnumday]);
const bosses = new Set<number>([M.phantom, M.lovingDefender, M.caesar, M.varudras, M.desirae, M.rage, M.sp, M.abomination, M.liebe]);
const starters = new Set<number>([M.throne, M.terraforming, M.lotus, M.beckoning, M.gates, M.engraver, M.tract]);
const bystials = new Set<number>([M.magnamhut, M.druiswurm, M.baldrake]);

type Card = UtilityCard & {
  overlays?: number[];
  level?: number;
  link?: number;
  linkMarker?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  disabled?: boolean;
  destructible?: boolean;
  unaffected?: boolean;
  setcode?: number | string;
  available?: number;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number; description?: number };
type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  card?: Card;
  code?: number;
  description?: number;
  choices?: Choice[];
  cards?: Card[];
  selected?: Card[];
  mandatory?: Card[];
  target?: number;
  mode?: number;
  min?: number;
  max?: number;
  count?: number;
  forced?: boolean;
  finishable?: boolean;
  cancelable?: boolean;
  places?: PublicTarget[];
};
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean; rewrittenBy?: typeof M.lotus | typeof M.phantom };

const slot = (a: { controller: number; location: number; sequence?: number }, b: { controller: number; location: number; sequence?: number }) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effectNumber = (code: number, description?: number) =>
  description !== undefined && description >= 0 && description < 16 ? description :
    description !== undefined && Math.floor(description / 16) === code ? description % 16 : undefined;
const effect = (c: Card) => effectNumber(c.code, c.description) ?? 0;

export class YubelPilot {
  private readonly cardPolicy = new CardPolicy();
  private materialPlan: Card[] = [];
  private attackedBodies = new Set<string>();
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalSummons = 0;
  private drawLocked = false;
  private ownTax = false;
  private readonly enemyTaxes = new Map<number, number>();
  private readonly arrivalOrigins = new Map<number, number>();
  private readonly summonOrigins = new Set<number>();
  private observedSpecials = 0;
  private givenDraws = 0;
  private taxSpecials = 0;
  private readonly impermColumns = new Set<number>();
  private directAttackLocked = false;
  private readonly sharvaraLocks = new Set<number>();
  private readonly equips = new Map<string, PublicTarget>();
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private spFirstTarget?: Card;
  private superPolyFusion?: number;
  private summonTarget?: number;
  private throneDeckPick?: number;
  private throneFollowupPick?: number;
  private attacker?: Card;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  readonly trace: any[] = [];

  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }

  status() {
    return { program: 'yubel', stage: 'development', trace: this.trace };
  }

  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      const address = (offset:number) => `${b[offset]}:${b[offset+1]}:${b[offset+2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), {controller:b[5],location:b[6],sequence:b[7]});
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key, target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
        if ((v.getUint32(1,true)&0x7fffffff) === M.sharvara && b[5] === 0 && b[6] === 4 &&
            this.sharvaraLocks.delete(b[7]) && b[9] === 0 && b[10] === 4 && b[12] & 5)
          this.sharvaraLocks.add(b[11]);
      }
      if (m.opcode === 53 && b.length >= 10 && (v.getUint32(1,true)&0x7fffffff) === M.sharvara &&
          b[5] === 0 && b[6] === 4 && !(b[9] & 5)) this.sharvaraLocks.delete(b[7]);
      if (m.opcode === 40) {
        this.used.clear();
        this.enemyTaxes.clear();
        this.arrivalOrigins.clear();
        this.summonOrigins.clear();
        this.observedSpecials = 0;
        this.givenDraws = 0;
        this.taxSpecials = 0;
        this.impermColumns.clear();
        this.directAttackLocked = false;
        this.attacker = undefined;
        this.attackedBodies.clear();
        this.normalSummons = 0;
        this.enemyUsed.clear();
        this.drawLocked = this.ownTax = false;
      }
      // The native zone hint is emitted only when a set Imperm actually applies its column effect.
      if (m.opcode === 2 && b.length >= 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        const column = link?.sequence ?? -1;
        if (link?.card === HAND_TRAPS.imperm && link.owner === 1 && link.location === 8 && !link.disabled &&
            column >= 0 && column < 5 && v.getUint32(3, true) === 1 << (8 + column))
          this.impermColumns.add(4 - column);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode === 50 && b.length >= 13 && b[9] === 0 && b[10] === 4 && b[6] !== 4)
        this.arrivalOrigins.set(b[11], b[6] || 1);
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9 && b[5] === 0) {
        const origin = this.arrivalOrigins.get(b[7]);
        this.arrivalOrigins.delete(b[7]);
        if (m.opcode === 62) {
          this.observedSpecials++;
          if (!this.drawLocked && this.enemyTaxes.size > 0) this.taxSpecials++;
          const code = v.getUint32(1, true) & 0x7fffffff;
          this.summonOrigins.add(origin ?? (this.deck.extra.includes(code) ? 64 : 1));
        } else if (!this.drawLocked && (origin === 2 || origin === undefined)) {
          this.givenDraws += this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0;
        }
      }
      if (m.opcode === 63 && this.observedSpecials) {
        if (!this.drawLocked) {
          this.givenDraws += (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) +
            (this.summonOrigins.has(1)||this.summonOrigins.has(64)?this.enemyTaxes.get(DRAW_HAND_TRAPS.fuwalos) ?? 0:0) +
            (this.summonOrigins.has(2)?this.enemyTaxes.get(DRAW_HAND_TRAPS.purulia) ?? 0:0) +
            (this.summonOrigins.has(16)||this.summonOrigins.has(32)?this.enemyTaxes.get(DRAW_HAND_TRAPS.nyalus) ?? 0:0);
        }
        this.summonOrigins.clear();
        this.observedSpecials = 0;
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 60 && b[5] === 0) this.normalSummons++;
      if (m.opcode === 61 || m.opcode === 63) {
        if (m.opcode === 63 && this.pendingSummon?.controller === 0) this.used.add(`summoned:${this.pendingSummon.code}`);
        const producing = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (m.opcode === 63 && this.pendingSummon?.code === M.sharvara && this.pendingSummon.controller === 0 &&
            producing?.owner === 0 && producing.card === M.sharvara && producing.effect === 0 && this.pendingSummon.sequence !== undefined)
          this.sharvaraLocks.add(this.pendingSummon.sequence);
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6] });
        if (card === M.throne && b[9] === 0) {
          if (n === 1) this.throneFollowupPick = undefined;
          else this.throneDeckPick = undefined;
        }
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if (b[9] === 0) {
          this.used.add(`${card}:${n}`);
          this.used.add(`${card}:${n}:${b[6]}`);
        } else {
          this.enemyUsed.add(`${card}:${n}:${b[6]}`);
        }
      }
      if (m.opcode === 83 && this.resolving === undefined) {
        const link = [...this.chains.values()].at(-1);
        if (link) {
          const targets = [...(link.targets ?? [])];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
            if (!targets.some(t => slot(t, target))) targets.push(target);
          }
          link.targets = targets;
        }
      }
      if (m.opcode === 72) this.resolving = b[1];
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) link.disabled = true;
      }
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled && !link.rewrittenBy) {
          if (link.owner === 0 && (link.card === M.lotus && link.effect === 1 || link.card === M.phantom)) {
            const rewritten = this.chains.get(b[1] - 1);
            if (rewritten?.owner === 1 && !rewritten.disabled) rewritten.rewrittenBy = link.card;
          }
          if (link.owner === 0 && link.card === M.sp && link.effect === 0) this.directAttackLocked = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.set(link.card, (this.enemyTaxes.get(link.card) ?? 0) + 1);
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.summonOrigins.clear();
        this.observedSpecials = 0;
        this.chains.clear();
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.calledTarget = undefined;
        this.spFirstTarget = undefined;
        this.superPolyFusion = undefined;
        this.throneDeckPick = undefined;
        this.throneFollowupPick = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;

    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving ? resolving.rewrittenBy ?? (resolving.owner === 0 ? resolving.card : undefined) : this.active?.code;
    const sourceEffect = resolving?.rewrittenBy === M.lotus ? 1 : resolving?.rewrittenBy === M.phantom ? 0 :
      resolving ? resolving.effect : this.active && effect(this.active);
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain, plannedSpecialSummons: true };
    const ours = state.turnPlayer === 0;
    const terminal = field.some(c => bosses.has(c.code));
    const drawsFor = (location: number) => {
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return this.drawLocked ? 0 : (this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyTaxes.get(tax) ?? 0);
    };
    const hasLiveTerminal = field.some(c => bosses.has(c.code) && !((c.status ?? 0) & 1) && !used(c.code));
    const underAnyTax = !this.drawLocked && this.enemyTaxes.size > 0;
    const canSummon = (locations: readonly number[], urgent = false, payoff = false) => {
      if (!locations.length) return true;
      const draws = locations.reduce((sum, location) => sum + drawsFor(location), 0);
      if (!draws) return !underAnyTax || urgent || !hasLiveTerminal && this.taxSpecials < 3;
      if (urgent) return true;
      if (hasLiveTerminal) return false;
      const maxDraws = payoff ? 2 : 1;
      const maxSpecials = payoff ? 3 : 2;
      return draws <= 1 && this.givenDraws + draws <= maxDraws && this.taxSpecials < maxSpecials;
    };
    const canExtend = canSummon([64]);
    const remove = (c: Card) => {
      if (c.controller !== 1) return -2000;
      const base = publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy' });
      if (c.code === M.pain && c.location === 8 && face(c)) return base + 2500;
      if (c.code === M.throne && c.location === 8 && face(c)) return base + 900;
      if (c.code === M.gates && c.location === 8 && face(c)) return base + 700;
      if ([M.caesar, M.varudras, M.phantom, M.rage, M.abomination, M.desirae].includes(c.code as never) && c.location === 4) return base + 1200;
      return base;
    };
    const fiendLocked = field.some(c=>c.code===M.sharvara&&this.sharvaraLocks.has(c.sequence??-1));
    const battleContext = {cards:state.cards.map(c=>({...c,equippedTo:this.equips.get(`${c.controller}:${c.location}:${c.sequence}`)}))};
    const offeredGustavShot = p.opcode===11&&!used(M.gustav)&&p.choices?.some(o=>
      o.label==='发动'&&o.card?.code===M.gustav&&!((detail(o.card).status??0)&1));
    const hasActivePain = own.some(c => c.location === 8 && face(c) && c.code === M.pain && !((c.status ?? 0) & 1));
    const spare = field.filter(c => !bosses.has(c.code));
    const openMainZone = own.filter(c => c.location === 4 && (c.sequence ?? 0) < 5).length < 5;
    const inDeck = (code: number) => has(code, 1) ||
      this.deck.main.filter(x => x === code).length > own.filter(x => x.location !== 1 && x.code === code).length;
    const pendingWipe = chain.some(e => e.owner === 1 && !e.resolved && !e.disabled && publicEffectClearsBoard(e));

    const ownDiscardValue = (c: Card): number => {
      const id = c.code;
      if (id === M.lurrie) return 2900;
      if (id === M.paradise) return 2750;
      if (id === M.terror) return 2600;
      if (id === M.yubel) return 2400;
      if (id === M.squirmer) return 2250;
      if (id === M.sharvara) return 2200;
      if (id === M.engraver) return 2100;
      if (id === M.spirit) return 2000;
      if (id === M.chaosBeast) return 1700;
      if (hand.filter(x => x.code === id).length > 1) return 1400;
      if (Object.values(HAND_TRAPS).includes(id as never)) return 200;
      return 600;
    };

    const equipHost = (c: Card) => this.equips.get(`${c.controller}:${c.location}:${c.sequence}`);
    const equippedTo = (host: Card, equip: Card) => {
      const target = equipHost(equip);
      return target !== undefined && slot(host, target);
    };
    const hasEquippedRequiem = (c: Card) =>
      own.some(x => x.location === 8 && x.code === M.requiem && equippedTo(c, x));
    const desiraeNegates = (c: Card) => own.filter(x => x.location === 8 && face(x) &&
      ((x.type ?? 0) & 0x4000000 || fiendsmithLinks.has(x.code)) &&
      equippedTo(c, x)).reduce((sum, x) => sum + (x.link ?? (x.code === M.requiem ? 1 : x.code === M.sequence ? 2 : x.code === M.agnumday ? 3 : 0)), 0);
    const caesarEquipHost = (c: Card) =>
      has(M.caesar, 64) && !has(M.caesar, 4) && has(M.necroquip, 64) &&
      (c.code === M.lacrima || c.code === M.engraver) && [...field, ...hand].some(x => !slot(x, c) &&
        (x.race === 8 || lightFiends.has(x.code) || zeroZeroFiends.has(x.code)) && !bosses.has(x.code));
    const keepForCaesar = (c: Card) =>
      !has(M.caesar, 4) &&
      has(M.caesar, 64) &&
      (c.code === M.necroquip ||
        (c.code === M.engraver && (has(M.necroquip, 4) || has(M.lacrima, 4) || own.some(x => x.location === 8 && x.code === M.requiem))) ||
        (c.code === M.lacrima && has(M.requiem, 16) && has(M.necroquip, 64)));

    const terrorBoardLoss = () =>
      own.filter(c => c.location === 4 && c.code !== M.terror && c.destructible !== false && !c.unaffected &&
        !(face(c) && c.code === M.lovingDefender && !c.disabled && !((c.status ?? 0) & 1)))
      .reduce((sum, c) => sum + (bosses.has(c.code) ? 130 : c.code === M.spirit && !used(M.spirit, 3) && inDeck(M.yubel) ? -50 :
        c.code === M.yubel && (inDeck(M.terror) || has(M.terror, 16) || has(M.terror, 2)) ? -35 : Math.max(15, (c.attack ?? 0) / 40)), 0);
    const terrorBoardGain = () =>
      enemies.filter(c => c.destructible !== false && !c.unaffected &&
        !(c.code === M.lovingDefender && face(c) && !c.disabled && !((c.status ?? 0) & 1)))
      .reduce((sum, c) => sum + Math.max(0, publicFieldRemovalValue(c, this.enemyUsed,
        { ...frame, mode: 'destroy', targeted: false })), 0);
    const terrorWipeWorth = () => !ours || terrorBoardGain() >= terrorBoardLoss();
    const terrorRisksOwnBoard = ours && (
      field.some(c => bosses.has(c.code) && c.code !== M.lovingDefender) ||
      terrorBoardLoss() > terrorBoardGain() + 10
    );
    const evacuateTerror = ours && has(M.terror, 4) && terrorRisksOwnBoard;

    const expend = (c: Card): number =>
      c.controller === 1 ? 3000 + remove(c) :
      c.code === M.terror && c.location === 4 && terrorRisksOwnBoard ? 2900 :
      bosses.has(c.code) ? -3000 :
      hasEquippedRequiem(c) || keepForCaesar(c) ? -2500 :
      c.code === M.sharvara ? 2400 :
      c.code === M.yama ? 2250 :
      c.code === M.lurrie ? 2200 :
      c.code === M.squirmer ? 2050 :
      c.code === M.almiraj ? 2000 :
      c.code === M.chaosBeast ? 1950 :
      c.code === M.beckoning ? 1900 :
      c.code === M.moon ? 1850 :
      c.code === M.lotus ? 1600 :
      c.code === M.lacrima ? 1400 :
      c.code === M.terror ? 1300 :
      c.code === M.yubel ? 1100 :
      c.code === M.spirit ? 950 :
      c.code === M.engraver ? 600 :
      1000;

    const maintenanceTribute = (c: Card) => {
      if (c.code === M.lotus) return used(M.lotus, 2) ? expend(c) : 2500;
      if (c.code === M.beckoning && used(M.beckoning, 0)) return 2300;
      return expend(c);
    };
    const wantsLotusOnField = openMainZone && !pendingWipe &&
      field.some(x => yubelMonsters.has(x.code) && !((x.status ?? 0) & 1)) &&
      !has(M.lotus, 4) && (this.normalSummons > 0 || has(M.yubel, 4));
    const rewriteDestructionValue = (c: Card) => {
      if (!yubelMonsters.has(c.code) || c.location !== 4) return -1000;
      if (c.controller === 1) return remove(c);
      if (c.code === M.spirit && !used(M.spirit, 3)) return 4000;
      if (c.code === M.yubel && (inDeck(M.terror) || has(M.terror, 2) || has(M.terror, 16))) return 3700;
      if (c.code === M.terror) return 2800;
      return expend(c);
    };
    const lacrimaRevivalValue = (c: Card) => {
      if (c.controller !== 0 || c.location !== 16 || !fiendsmithLinks.has(c.code)) return -1000;
      if (c.code === M.requiem && !used(M.requiem, 0)) return 3900;
      if (c.code === M.agnumday && !used(M.agnumday, 0)) return 3700;
      return c.code === M.sequence ? 3400 : 3200;
    };

    const pendingEnemy = [...chain].reverse().find(e=>e.owner===1&&!e.disabled&&!e.resolved&&!e.rewrittenBy);
    const safeBackrow = [0, 1, 2, 3, 4].some(i =>
      !this.impermColumns.has(i) && !own.some(c => c.location === 8 && c.sequence === i));
    const needsBackrow = (c: Card) => c.location === 2 && c.code !== M.throne &&
      (c.code === M.gates || !!((c.type ?? 0) & 6) && !((c.type ?? 0) & 0x80000));
    const sharvaraPop = (c: Card) => {
      if (c.controller!==0 || ![4,8].includes(c.location) ||
          face(c) && (c.location!==4 || c.race!==8 && !zeroZeroFiends.has(c.code) && !lightFiends.has(c.code) &&
          !fiendsmithLinks.has(c.code) && ![M.yama,M.sharvara,M.rage,M.abomination].includes(c.code as never))) return -1000;
      const threatened = pendingEnemy?.targets?.some(t=>slot(t,c));
      if (c.code===M.terror&&c.location===4&&terrorRisksOwnBoard) return 190;
      if (c.code===M.spirit&&!used(M.spirit,3)&&inDeck(M.yubel)) return 155+Number(threatened)*90;
      if (c.code===M.yubel&&(inDeck(M.terror)||has(M.terror,2)||has(M.terror,16)))
        return ours&&terrorRisksOwnBoard?(threatened?140:40):140+Number(threatened)*90;
      if (bosses.has(c.code)||keepForCaesar(c)) return -1000;
      if (threatened && publicEffectThreatensFieldTarget(pendingEnemy!))return 125;
      if(c.code===M.lotus&&!used(M.lotus,0))return -1000;
      if (c.code===M.yama) return spare.some(x=>!slot(x,c)&&!keepForCaesar(x))?80:0;
      return [M.squirmer,M.beckoning,M.chaosBeast,M.lotus,M.chamber].includes(c.code as never)?95:25;
    };
    const squirmerPop = (c: Card) => {
      if (c.controller !== 0 || c.location !== 4 || !face(c)) return -1000;
      return c.code === M.spirit || c.code === M.yubel || c.code === M.terror && terrorRisksOwnBoard ? sharvaraPop(c) : -1000;
    };
    const fusionPlans = (preferred?: number) => {
      const pool = [...field, ...enemies.filter(publicOpponentFusionMaterial)].filter(c =>
        c.code !== M.phantom && !c.unaffected
      );
      const yubelMaterial = (c: Card) => {
        if (yubelMonsters.has(c.code) || c.code === 31764700) return true;
        for (let sets = BigInt.asUintN(64, BigInt(c.setcode ?? 0)); sets; sets >>= 16n)
          if ((sets & 0xfffn) === 0x1a5n) return true;
        return false;
      };
      const plans: { code: number; materials: Card[]; score: number }[] = [];
      const add = (code: number, materials: Card[]) => {
        if (preferred !== undefined ? code !== preferred : !has(code, 64) && (!this.deck.extra.includes(code) || own.some(c => c.code === code))) return;
        if (!materials.some(c => c.controller === 1)) return;
        const burn = code === M.lovingDefender ? 500 * materials.length : 0;
        const score = materials.reduce((sum, c) => c.controller === 1 ?
          sum + 80 + Math.max(0, publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'send', targeted: false })) :
          sum - (bosses.has(c.code) ? 180 : yubelMaterial(c) ? 30 : 55), 0) +
          (burn >= state.lp[1] ? 1000 : burn / 50) + (code === M.garura ? 15 : 0);
        plans.push({ code, materials, score });
      };
      for (const anchor of pool.filter(yubelMaterial)) {
        const enemyEffects = pool.filter(c => c !== anchor && c.controller === 1 && ((c.type ?? 0) & 32));
        if (enemyEffects.length) add(M.lovingDefender, [anchor, ...enemyEffects]);
        else if (anchor.controller === 1) {
          for (const c of pool.filter(c => c !== anchor && ((c.type ?? 0) & 32))) add(M.lovingDefender, [anchor, c]);
        }
      }
      pool.forEach((a, i) => {
        for (const b of pool.slice(i + 1)) {
          if (!a.attribute || a.attribute !== b.attribute || !a.race || !b.race) continue;
          if (a.race === b.race && a.code !== b.code) add(M.garura, [a, b]);
          if (a.race !== b.race) add(M.mudragon, [a, b]);
        }
      });
      return plans.sort((a, b) => b.score - a.score);
    };
    const desiraeMaterials = () => {
      const pool = [...hand,...field].filter(c=>!bosses.has(c.code)&&!keepForCaesar(c)&&
        (lightFiends.has(c.code)||fiendsmithLinks.has(c.code)||c.race===8&&c.attribute===16));
      const engraver = pool.find(c=>c.code===M.engraver);
      return engraver && pool.length>=3 ? [engraver,...pool.filter(c=>c!==engraver)
        .sort((a,b)=>(b.location===4?expend(b):1800)-(a.location===4?expend(a):1800)).slice(0,2)] : undefined;
    };
    const favoriteAnchor = (c:Card) => c.code===M.yubel && c.location===4&&face(c);
    const favoriteRevival = (c:Card) => c.controller===0&&[16,32].includes(c.location)&&
      (c.location===16||face(c))&&yubelMonsters.has(c.code)&&!has(c.code,4)&&
      !([M.phantom,M.lovingDefender,M.terror].includes(c.code as never)&&
        !((c.status??0)&8)&&!this.used.has(`summoned:${c.code}`));

    const linkPlan = (id: number): Card[] | undefined => {
      const base: LinkMaterialRule = { rating: own.find(x => x.code === id)?.link ?? 2, min: 2 };
      if (id === M.requiem) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => lightFiends.has(x.code) && x.code !== M.requiem && x.code !== M.desirae && !keepForCaesar(x) });
      if (id === M.almiraj) Object.assign(base, { rating: 1, min: 1, max: 1, eligible: (x: Card) => (x.attack ?? 0) <= 1000 && [M.chaosBeast, M.beckoning, M.lotus].includes(x.code as never) });
      if (id === M.moon) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !bosses.has(x.code) && !keepForCaesar(x) && x.code !== M.yama && x.code !== M.engraver && x.code !== M.lacrima });
      if (id === M.yama) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => ((x.race ?? 0) === 8 || zeroZeroFiends.has(x.code) || lightFiends.has(x.code) || x.code === M.sharvara) && !bosses.has(x.code) && !keepForCaesar(x) && x.code !== M.yama });
      if (id === M.rage) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !bosses.has(x.code) && !keepForCaesar(x), group: (xs: Card[]) => xs.some(x => x.code === M.yama || x.code === M.sharvara) });
      if (id === M.sp) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !keepForCaesar(x) });
      if (id === M.abomination) Object.assign(base, { rating: 4, min: 2, max: 4, eligible: (x: Card) => (!bosses.has(x.code) || x.code === M.rage) && !keepForCaesar(x), group: (xs: Card[]) => xs.some(x => ((x.type ?? 0) & 0x4000000) !== 0) });
      if (id === M.gorgon) Object.assign(base, { rating: 2, min: 2, max: 2, eligible: (x: Card) => !!((x.type ?? 0) & 32) && !keepForCaesar(x) });
      const group = base.group;
      base.group = xs => (!group || group(xs)) && hasLinkSummonZone(state.cards, xs);
      const pool = source === M.rage ? [...field, ...enemies] : id === M.abomination ? field : spare;
      return planLinkMaterials(pool, base, expend);
    };

    const rank = (c: Card): number => {
      const id = c.code;
      const immediatePayoff = [M.phantom, M.caesar, M.varudras, M.rage, M.sp, M.abomination, M.gustav, M.liebe].includes(id as never);
      const urgentExtra = source === M.rage || id === M.gustav && state.lp[1] <= 2000;
      if (!canSummon([64], urgentExtra, immediatePayoff)) return -1;
      if (drawsFor(64) > 0 && !immediatePayoff && !urgentExtra) return -1;
      if (fiendLocked && ([M.sp,M.varudras,M.gustav,M.liebe,M.moon,M.almiraj].includes(id as never) ||
          c.race !== undefined && c.race !== 8)) return -1;
      const plan = ((c.type ?? 0) & 0x4000000) ? linkPlan(id) : undefined;
      if (((c.type ?? 0) & 0x4000000) && !plan) return -1;
      const clearsTerror = evacuateTerror && Boolean(plan?.some(x => x.code === M.terror));

      // Phantom of Yubel: contact fusion! Never eat unspent Normal Summon starter or steal sole GY Spirit before Squirmer/Gates can revive it!
      if (id === M.phantom) {
        if (has(M.phantom, 4) && field.length >= 4 && !evacuateTerror) return -1;
        const needStarterInHand = this.normalSummons === 0 && !field.length;
        const handUsable = (x: Card) =>
          !(needStarterInHand && (x.code === M.lotus || x.code === M.beckoning) && hand.filter(y => y.code === M.lotus || y.code === M.beckoning).length <= 1);
        const needGySpirit =
          state.turn === 1 &&
          grave.filter(x => x.code === M.spirit).length === 1 &&
          ((has(M.squirmer, 16) && !used(M.squirmer, 1)) || (has(M.squirmer, 2) && !used(M.squirmer, 0)) || (has(M.gates, 8) && hand.length > 0 && !used(M.gates, 1)));
        const gySafe = grave.filter(x => !bosses.has(x.code) && (!needGySpirit || x.code !== M.spirit));
        const pool = [...grave, ...hand.filter(handUsable), ...field].filter(x => !bosses.has(x.code));
        const hasYub = pool.some(x => yubelMonsters.has(x.code));
        const hasFiend = pool.filter(x => zeroZeroFiends.has(x.code)).length >= 2;
        if (evacuateTerror && hasFiend) return 362;
        if (gySafe.some(x => yubelMonsters.has(x.code)) && gySafe.filter(x => zeroZeroFiends.has(x.code)).length >= 2) return 359;
        const gyHandSafe = [...gySafe, ...hand.filter(handUsable)].filter(x => !bosses.has(x.code));
        if (gyHandSafe.some(x => yubelMonsters.has(x.code)) && gyHandSafe.filter(x => zeroZeroFiends.has(x.code)).length >= 2) {
          return needStarterInHand ? 345 : 357;
        }
        const gyOnly = grave.filter(x => !bosses.has(x.code));
        if (gyOnly.some(x => yubelMonsters.has(x.code)) && gyOnly.filter(x => zeroZeroFiends.has(x.code)).length >= 2) {
          return needGySpirit ? 331 : 359;
        }
        if (!hasYub || !hasFiend) return -1;
        const canPopSpirit = has(M.spirit, 4) && ((has(M.pain, 8) && !used(M.pain, 0)) || has(M.sharvara, 2) || has(M.squirmer, 2));
        return canPopSpirit || needGySpirit ? 318 : 347;
      }

      // Fiendsmith combo Extra Deck (highest priority to establish Caesar before committing Link fodder)
      if (id === M.requiem) {
        if (used(M.requiem, 0)) return -1;
        const hasTarget = own.some(x => [1, 2].includes(x.location) && (x.code === M.lacrima || x.code === M.engraver));
        return hasTarget ? 361 : -1;
      }
      if (id === M.necroquip) return !has(M.caesar, 4) ? 358 : -1;
      if (id === M.caesar) {
        const lv6 = spare.filter(x => x.level === 6);
        return !has(id, 4) && lv6.length >= 2 ? 363 : -1;
      }

      // Rank 10 Xyz: Varudras (omni-negate!) / Gustav -> Liebe (OTK!)
      if (id === M.varudras) {
        const lv10 = field.filter(x => x.level === 10 && x.code !== M.phantom);
        return !has(id, 4) && lv10.length >= 2 ? 354 : -1;
      }
      if (id === M.gustav) {
        const lv10 = field.filter(x => x.level === 10 && x.code !== M.phantom);
        if (ours && state.turn > 1 && lv10.length >= 2 &&
            (state.lp[1] <= 2000 || has(M.liebe,64) && canSummon([64,64]) && state.phase===4 &&
              trainDamage(4000,3,field.filter(x=>!lv10.slice(0,2).includes(x)))+2000>=state.lp[1])) return 366;
        return -1;
      }
      if (id === M.liebe) {
        const gustav=field.find(x=>x.code===M.gustav);
        if (!ours||state.turn<=1||!gustav||offeredGustavShot) return -1;
        const remaining=field.filter(x=>x!==gustav);
        const materials=(gustav.overlays?.length??1)+1;
        const gain=trainDamage(4000,materials,remaining);
        return state.phase===4&&(gain>=state.lp[1]||gain>trainDamage(3000,0,remaining))?367:-1;
      }

      // Moon of the Closed Heaven to bridge into Fiendsmith Requiem (prioritize over Yama when Fiendsmith line is live!)
      if (id === M.moon) {
        const canRequiem = has(M.requiem, 64) && !used(M.requiem, 0) && own.some(x => [1, 2].includes(x.location) && (x.code === M.lacrima || x.code === M.engraver));
        return canRequiem && spare.filter(x => !keepForCaesar(x)).length >= 2 ? 348 : -1;
      }

      // Unchained Link line: Yama -> Sharvara -> Rage -> Abomination
      if (id === M.yama) {
        if (has(M.yama, 4) || used(M.yama, 0)) return -1;
        return own.some(x => x.code === M.sharvara && [1, 2, 16].includes(x.location)) ? 344 : -1;
      }
      if (id === M.rage) return !has(M.rage, 4) && field.some(x => x.code === M.yama || x.code === M.sharvara) ? 340 : -1;
      if (id === M.abomination) {
        if (source === M.rage) return 370;
        if (has(M.abomination, 4)) return -1;
        if (clearsTerror) return 342;
        const canRecoverRage = has(M.chamber, 8) || has(M.yama, 16) || has(M.yama, 4);
        if (has(M.yama, 4) && has(M.rage, 4)) return 336;
        if (ours && state.turn > 1 && enemies.length > 0 && field.some(x => ((x.type ?? 0) & 0x4000000) !== 0)) return 335;
        if (has(M.rage, 4) && canRecoverRage && spare.filter(x => !keepForCaesar(x)).length >= 2) return 333;
        return -1;
      }

      // Almiraj to put Beckoning/Chaos Beast into GY for Spirit Gates single-card bridge into Moon
      if (id === M.almiraj) {
        const loneStarter = field.length === 1 && field.some(x => x.code === M.beckoning || x.code === M.chaosBeast);
        const noSecondNS = !has(M.chaosBeast, 2) && !has(M.lotus, 2);
        return (has(M.gates, 8) || has(M.gates, 2)) && hand.length > 0 && loneStarter && noSecondNS ? 330 : -1;
      }

      // S:P Little Knight (avoid direct-attack lock in Turn 2+ Main Phase 1 unless enemy has a real threat!)
      if (id === M.sp) {
        if (source === M.rage) return 380;
        if (clearsTerror && !has(id, 4)) return 338;
        if (state.turn === 1 && !enemy.some(x => [4, 8, 16].includes(x.location))) return -1;
        const canDirectLockHurt = ours && state.turn > 1 && state.phase === 4;
        const fieldThreat = enemies.some(x => (x.attack ?? 0) >= 2600 || remove(x) >= 120) || enemy.some(x => x.location === 8 && remove(x) > 0);
        if (canDirectLockHurt && !fieldThreat) return -1;
        return !has(id, 4) && spare.filter(x => !keepForCaesar(x)).length >= 2 && (fieldThreat || state.phase === 256) ? 312 : -1;
      }
      if (id === M.gorgon && clearsTerror && !has(id, 4)) return 332;
      return -1;
    };

    const counter = (c: Card, mode: 'monster_chain' | 'spell_trap_chain' | 'effect_chain', cost = 0, minPri = 65) =>
      choosePublicCounter(
        chain,
        [
          {
            id: 'yubel-counter',
            card: c.code,
            value: 330,
            source: { controller: c.controller, location: c.location, sequence: c.sequence ?? 0 },
            capability: {
              mode,
              negation: 'activation',
              cost,
              flexibility: mode === 'effect_chain' ? 3 : 1,
              minimumPriority: minPri,
            },
          },
        ],
        frame,
      ).action === 'counter'
        ? 330
        : -1;

    const utilityContext = {
      banishValue: (c: UtilityCard) => (c.controller === 1 ? graveInterruptionTargetValue(c, frame) * 15 : -1000),
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: true,
      protectedCards: bosses,
    };

    const namedCounterTarget = (c: Card) =>
      namedStarterProtection(c, frame, starters) ??
      drawInterruptionCounterTarget(c, frame) ??
      calledRevivalTargetInstance(c, frame)?.code ??
      calledEffectTarget(c, frame);
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn)) return -1;
      const identity={card:id,effect:n,description:raw.description,location:c.location===2&&((c.type??0)&6)?8:c.location,owner:0,key:'offered'};
      const tags=sharedCounterRegistry.effects.find(e=>e.card===id&&e.effect===n&&(!e.locations||e.locations.includes(identity.location)))?.tags??[];
      const knownSources=tags.flatMap(tag=>tag==='hand_special'?[2]:tag==='grave_special'?[16]:tag==='banished_special'?[32]:
        tag==='deck_special'?[1]:tag==='extra_special'||tag==='fusion_summon'?[64]:[]);
      const summonSources=
        id===M.sharvara&&c.location===2||id===M.squirmer&&c.location===2||id===M.spirit&&c.location===2||bystials.has(id)&&c.location===2?[2]:
        id===M.lotus&&c.location===4&&n===0||id===M.requiem&&c.location===4&&n===0?[1]:
        id===M.spirit&&(c.location===16||c.location===32)?[inDeck(M.yubel)?1:has(M.yubel,16)?16:2]:
        id===M.yubel&&(c.location===16||c.location===32)?[inDeck(M.terror)?1:has(M.terror,16)?16:2]:
        id===M.tract&&c.location===16||id===M.superPoly||id===M.eternalFavorite&&n===1?[64]:
        id===M.eternalFavorite&&(raw.description===id*16||n===0&&face(c))||id===M.engraver&&c.location===16||id===M.lacrima&&c.location===16||
          id===M.squirmer&&c.location===16||id===M.lurrie&&c.location===16||id===M.yama&&c.location===16||
          id===M.gates&&c.location===8&&face(c)&&n!==2||id===M.chamber&&c.location===8?[16]:
        knownSources.length?knownSources:publicEffectSpecialSummons(identity)?[64]:[];
      const urgent=(id===M.sharvara&&own.some(x=>sharvaraPop(x)>=125)&&!!opposing)||
        (id===M.squirmer&&c.location===2&&field.some(x=>squirmerPop(x)>=225)&&!!pendingEnemy)||
        (!ours&&(id===M.chamber||id===M.lacrima||id===M.spirit&&c.location===2||id===M.eternalFavorite))||
        (id===M.superPoly||id===M.eternalFavorite&&n===1)&&enemies.some(x=>(x.attack??0)>=state.lp[0]);
      const payoffEffect = id === M.tract && c.location === 16;
      if(!canSummon(summonSources,urgent,payoffEffect))return -1;

      if (c.location === 8 && c.sequence !== undefined && this.impermColumns.has(c.sequence) ||
          needsBackrow(c) && !safeBackrow) return -1;
      if (namedCounterTarget(c) !== undefined) return 345;

      // Negators & Quick Disruptions
      if (id === M.phantom) {
        if (!opposing) return -1;
        return counter(c, 'monster_chain', 0, 55) > 0 || !ours ? 368 : -1;
      }
      if (id === M.caesar) return opposing ? 366 : -1;
      if (id === M.varudras) {
        if (p.opcode === 16) return opposing ? (counter(c, 'effect_chain', 0, 60) > 0 || !ours ? 365 : -1) : -1;
        return ours && enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 340 : -1;
      }
      if (id === M.desirae) {
        if (c.location === 16) {
          const worthy = enemy.some(
            x =>
              (x.location === 8 && face(x) && [M.pain, M.throne, M.gates].includes(x.code as never)) ||
              (x.location === 4 && face(x) && x.code !== M.almiraj && x.code !== M.lurrie),
          );
          return worthy ? 358 : -1;
        }
        return desiraeNegates(c) > 0 && (opposing || (!ours && enemies.some(x => face(x) && !((x.status ?? 0) & 1)))) ? 362 : -1;
      }
      if (id === M.rage) {
        if (c.location === 16) return 330;
        if (!ours && enemies.some(x => face(x) && ((x.status ?? 0) & 0x2000000) !== 0 || (x.attack ?? 0) >= 1500)) return 352;
        return !ours && enemies.length > 0 && (opposing !== undefined || state.phase === 4) ? 345 : -1;
      }
      if (id === M.sp) {
        if (n === 0) {
          if (ours && state.turn > 1 && state.phase === 4) {
            const targets = enemy.filter(x => [4, 8].includes(x.location) && spBanishValue(x) > 0);
            const lethal = battleDamage(enemies, false) >= state.lp[1];
            if (lethal && !targets.some(x => battleDamage(enemies.filter(e => !slot(x, e)), true) >= state.lp[1]) ||
                !targets.length && !enemies.length) return -1;
          }
          return enemy.some(x => [4, 8, 16].includes(x.location)) ? 355 : -1;
        }
        return opposing && spPairs().length > 0 ? 335 : -1;
      }
      if (id === M.abomination) return enemy.some(x => [4, 8].includes(x.location) && remove(x) > 0) ? 345 : -1;
      if (id === M.chamber) {
        if (c.location === 16) return 335;
        // Do not fire Chamber during opponent's Draw/Standby Phase for a vanilla Sharvara! Wait for Main/Battle Phase to revive Rage (or dodge removal)
        if (!ours && grave.some(x => x.code === M.rage) && (state.phase === 4 || state.phase === 8 || state.phase === 256)) return 348;
        if (!ours && opposing && (opposing.targets?.some(t => slot(t, c)) || state.phase === 8) && grave.some(x => x.code === M.yama || x.code === M.sharvara)) return 344;
        return -1;
      }
      if (id === M.paradise) {
        const sendableEnemy=enemy.filter(x=>[4,8].includes(x.location)).map(x=>
          Math.max(0,publicFieldRemovalValue(x,this.enemyUsed,{...frame,mode:'send'})));
        const gain=sendableEnemy.reduce((sum,v)=>sum+v,0);
        if(c.location===16){
          const desiraeSend=has(M.desirae,64)&&grave.some(x=>x.code!==M.desirae&&
            (lightFiends.has(x.code)||fiendsmithLinks.has(x.code)||x.race===8&&x.attribute===16));
          const lacrimaSetup=has(M.lacrima,1)&&grave.some(x=>lacrimaRevivalValue(x)>0)&&!used(M.lacrima,1);
          return !ours&&(desiraeSend&&sendableEnemy.some(v=>v>=60)||lacrimaSetup&&state.phase>=4)?354:-1;
        }
        const anchors=field.filter(x=>x.code===M.desirae||(x.level??0)>=7&&x.race===8&&x.attribute===16);
        const ourAssets=own.filter(x=>[4,8].includes(x.location)&&!slot(x,c));
        const minLoss=Math.min(Infinity,...anchors.map(anchor=>ourAssets.filter(x=>!slot(x,anchor)).reduce((sum,x)=>
          sum+(bosses.has(x.code)?125:x.location===8&&[M.pain,M.throne,M.gates,M.eternalFavorite,M.chamber].includes(x.code as never)?75:
          x.code===M.spirit||x.code===M.sharvara&&has(M.chamber,1)?10:30),0)));
        return anchors.length&&gain>=minLoss+65?348:-1;
      }

      // Field & Spell Starters
      if (id === M.terraforming) return !this.drawLocked ? 364 : -1;
      if (id === M.throne) {
        if (c.location === 2) return 362;
        return 356; // follow-up trigger when Yubel leaves field
      }
      if (id === M.gates) {
        if (c.location === 2) return 358;
        if (ours && n === 2) return grave.some(x => x.code === M.pain) ? 344 : -1;
        if (ours && (grave.some(x => zeroZeroFiends.has(x.code)) || hand.some(x => x.code === M.spirit)) && hand.length > 0) {
          const hasGoodDiscard = hand.some(x => ownDiscardValue(x) >= 600) || field.length < 3;
          return hasGoodDiscard ? 346 : -1;
        }
        return -1;
      }
      if (id === M.pain) {
        if (c.location === 2) return 358;
        const hasDestroyTarget =
          hand.some(x => [M.spirit, M.yubel, M.sharvara, M.terror, M.chaosBeast, M.squirmer].includes(x.code as never) || ((x.code === M.beckoning || x.code === M.lotus) && this.normalSummons > 0)) ||
          field.some(x => [M.spirit, M.yubel, M.sharvara, M.chaosBeast, M.squirmer].includes(x.code as never) || x.code === M.terror && terrorRisksOwnBoard);
        return ours && !this.drawLocked && hasDestroyTarget ? 356 : -1;
      }

      // Core Yubel Monsters
      if (id === M.lotus) {
        if (n === 2 || (raw.description === undefined && c.location === 16)) return c.location === 16 && ours ? 345 : -1;
        if (c.location !== 4) return -1;
        if (n === 0) return ours && inDeck(M.spirit) ? 357 : -1;
        if (n === 1 && !ours && opposing) {
          const opposingCard = enemy.find(x => x.code === opposing.card && x.location === opposing.location && x.sequence === opposing.sequence);
          const threat = assessPublicEffect(opposing, frame);
          if ((opposingCard?.type && !(opposingCard.type & 1)) || [8, 256].includes(opposing.location)) return -1;
          const popValue = Math.max(-1000, ...state.cards.map(rewriteDestructionValue));
          if (popValue <= -1000) return -1;
          return threat.priority >= 65 || popValue >= 3700 ? 360 : 340;
        }
        return -1;
      }
      if (id === M.spirit) return 358;
      if (id === M.yubel) return ours && terrorRisksOwnBoard ? -1 : 350;
      if (id === M.terror) return 350;
      if (id === M.squirmer) {
        if (c.location === 16) return grave.some(x => zeroZeroFiends.has(x.code) && x.code !== M.squirmer) ? 347 : -1;
        // Do not fire Squirmer in a chain/summon-response window (opcode 16) before Lotus/Beckoning can activate!
        if (c.location === 2) {
          if (p.opcode === 16) return pendingEnemy && openMainZone && field.some(x => squirmerPop(x) >= 225) ? 348 : -1;
          return ours && field.some(x => ((x.race ?? 0) === 8 || zeroZeroFiends.has(x.code))) ? 345 : -1;
        }
        return -1;
      }
      if (id === M.beckoning) return !this.drawLocked ? 356 : -1;
      if (id === M.chaosBeast) return -1;

      // Fiendsmith Engine
      if (id === M.engraver) {
        if (c.location === 2) return !this.drawLocked && own.some(x => x.location === 1 && x.code === M.tract) ? 356 : -1;
        if (c.location === 16) {
          // Prefer shuffling Lurrie/Moon/Lacrima; do not shuffle Requiem if Requiem can still equip for Necroquip!
          const needRequiemEquip = has(M.necroquip, 64) && field.some(x => x.code === M.lacrima || x.code === M.engraver) && !own.some(x => x.location === 8 && x.code === M.requiem);
          const safeTargets = grave.filter(x => lightFiends.has(x.code) && !slot(x, c) && (!needRequiemEquip || x.code !== M.requiem));
          return safeTargets.length > 0 ? 351 : -1;
        }
        return enemy.some(x => [4, 8].includes(x.location)) ? 335 : -1;
      }
      if (id === M.tract) {
        if(c.location!==16)return !this.drawLocked?355:-1;
        if(n!==1||!has(M.desirae,64)||has(M.desirae,4)||!desiraeMaterials())return -1;
        return !has(M.caesar,4)&&spare.filter(x=>x.level===6).length<2&&
          (has(M.requiem,16)&&!used(M.requiem,1)||has(M.sequence,4)||enemy.some(x=>[4,8].includes(x.location)))?349:308;
      }
      if (id === M.lurrie) return 357;
      if (id === M.requiem) {
        if (c.location === 4 && n === 0) return own.some(x => [1, 2].includes(x.location) && (x.code === M.lacrima || x.code === M.engraver)) ? 362 : -1;
        if (c.location === 16 || c.location === 4 && n === 1) return ours && safeBackrow &&
          (field.some(x => x.code === M.desirae && !x.disabled && !((x.status ?? 0) & 1)) || field.some(caesarEquipHost)) ? 356 : -1;
        return -1;
      }
      if (id === M.lacrima) {
        if (c.location === 4) return n === 0 ? 359 : -1;
        if (c.location === 16 && !ours && openMainZone && (n === 1 || raw.description === undefined)) {
          const targets = grave.filter(x => lacrimaRevivalValue(x) > 0);
          if (!targets.length) return -1;
          const canParadiseChain = own.some(x => x.location === 1 && x.code === M.paradise) && has(M.desirae, 64) && has(M.requiem, 16);
          if (canParadiseChain) return 358;
          return targets.some(x => lacrimaRevivalValue(x) >= 3700) ? 350 : 344;
        }
        return -1;
      }
      if (id === M.necroquip) return !this.drawLocked ? 340 : -1;

      // Unchained Engine
      if (id === M.yama) {
        if (c.location === 4) return !this.drawLocked ? 353 : -1;
        if (c.location === 16) return grave.some(x => zeroZeroFiends.has(x.code) || x.code === M.rage || x.code === M.sharvara) ? 348 : -1;
        return -1;
      }
      if (id === M.sharvara) {
        if (c.location === 16) return own.some(x => x.location === 1 && x.code === M.chamber) ? 353 : -1;
        if (c.location === 2) {
          if (![4,256].includes(state.phase)) return -1;
          const value = Math.max(0,...own.map(sharvaraPop));
          if (p.opcode===16 && (ours && !opposing || !ours && value<125)) return -1;
          if(ours&&p.opcode===11){
            const nonFiend=(p.choices??[]).filter(o=>o.label==='特殊召唤'&&o.card&&
              [M.varudras,M.sp,M.moon].includes(o.card.code as never)).map(o=>rank(detail(o.card!)));
            const priority=Math.max(0,...nonFiend);
            if(priority>0)return Math.min(345,priority-1);
          }
          return value >= (ours ? 80 : 125) ? 345 : -1;
        }
        return -1;
      }

      // Rank 10 Trains
      if (id === M.gustav) return state.lp[1] <= 2000 ? 700 : 390;
      if (id === M.liebe) {
        const others=readyAttackers.filter(x=>!slot(x,c));
        const power=c.attack??4000, materials=c.overlays?.length??1;
        const boosted=trainDamage(power+2000,Math.max(0,materials-1),[]);
        const normal=trainDamage(power,materials,others,power);
        return boosted>normal?366:-1;
      }

      // Modern web-build packages: Super Polymerization / Eternal Favorite / Loving Defender / Bystials
      if (id === M.superPoly) {
        return (fusionPlans()[0]?.score ?? 0) >= 85 && hand.length >= (c.location === 2 ? 2 : 1) ? 364 : -1;
      }
      if (id === M.eternalFavorite) {
        if(c.location!==8&&c.location!==2)return -1;
        const canRevive=openMainZone&&own.some(favoriteRevival)&&!used(id,0);
        const description=raw.description;
        if(n===1){
          const suitableEnemies=enemies.filter(x=>publicOpponentFusionMaterial(x)&&!!((x.type??0)&32));
          return c.location===8&&face(c)&&field.some(favoriteAnchor)&&hand.length>0&&has(M.lovingDefender,64)&&
            suitableEnemies.some(x=>remove(x)>=65||opposing?.sequence===x.sequence&&opposing?.location===4)?370:-1;
        }
        if(description===id*16||description===0&&c.location===8&&face(c)){
          const immediate = own.some(x=>favoriteRevival(x)&&x.code===M.spirit&&!used(M.spirit)) ||
            !ours&&(state.phase===512||!!opposing&&!publicEffectClearsBoard(opposing)&&enemies.some(x=>(x.attack??0)>=state.lp[0]));
          return canRevive&&(immediate||ours&&!terminal)?338:-1;
        }
        if(description===0||description===undefined)
          return !face(c)&&(canRevive||field.some(favoriteAnchor)&&hand.length>0&&has(M.lovingDefender,64))?260:-1;
        return -1;
      }
      if (id === M.lovingDefender) return 360;
      if (id === M.garura) return !this.drawLocked ? 345 : -1;
      if (bystials.has(id)) {
        if (c.location === 2) {
          const enemyLightDark = enemy.some(x => x.location === 16 && ((x.attribute ?? 0) & 48) !== 0);
          if (enemyLightDark && (!ours || enemies.length > 0 || state.turn > 1)) return 352;
          if (ours && (enemyLightDark || grave.some(x => ((x.attribute ?? 0) & 48) !== 0 && x.code !== M.spirit && x.code !== M.engraver))) {
            const needLv6 = !has(M.caesar, 4) && has(M.caesar, 64) && spare.some(x => x.level === 6);
            return needLv6 || enemyLightDark ? 348 : -1;
          }
          return -1;
        }
        if (id === M.magnamhut && c.location === 4) return !this.drawLocked ? 350 : -1;
        if (id === M.druiswurm && c.location === 16) return enemies.length > 0 ? 355 : -1;
        if (id === M.baldrake && c.location === 4) return !ours && enemies.some(x => ((x.type ?? 0) & 0x48020c0) !== 0) && spare.some(x => ((x.attribute ?? 0) & 48) !== 0 && !slot(x, c)) ? 352 : -1;
        return -1;
      }

      // Explicit high-value Ash / Imperm / CalledBy interception on opponent's key starters & GY effects
      if (id === NAMED_COUNTERS.called && opposing) {
        if ([2, 4, 16, 32].includes(opposing.location) &&
            enemy.some(x => x.location === 16 && x.code === opposing.card && ((x.type ?? 0) & 1))) return 360;
      }
      if (id === HAND_TRAPS.ash && opposing && [M.lotus, M.requiem, M.throne, M.gates, M.tract, M.spirit, M.beckoning, M.yama, M.lacrima].includes(opposing.card as never)) {
        return 355;
      }
      if (id === HAND_TRAPS.imperm && !ours && opposing && opposing.location === 4 && [M.beckoning, M.lacrima, M.yama, M.spirit, M.caesar, M.varudras, M.abomination].includes(opposing.card as never)) {
        return 354;
      }

      // Shared generic handtraps / spells / traps
      if (id === DRAW_HAND_TRAPS.droll && !ours && [256, 512].includes(state.phase)) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours && !terminal,
        protectBoard: terminal,
        preserveLightRoute: false,
        priorityFieldTargets: bosses,
        breakingBoard: ours,
        minimumFieldThreat: 45,
        minimumAshThreat: 45,
      });
      if (standard !== undefined) return standard;
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.enemyTaxes.size > 0,
        canContinueWithoutSearch: terminal,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const add = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (add !== undefined) return add;
      const board = boardSpellScore(c, frame, { drawLocked: this.drawLocked, drawProhibited: false, ownFieldLoss: x => 40 + Math.max(0, x.attack ?? 0) / 50 });
      if (board !== undefined) return board;
      const trap = controlTrapScore(c, frame, bosses, starters, 0, this.pendingSummon && detail(this.pendingSummon), this.recentSummon);
      if (trap !== undefined) return trap;
      return -1;
    };

    const position = (c: Card) => {
      // Yubel monsters cannot be destroyed by battle and take 0 battle damage: always Attack Position to synergize with Nightmare Pain!
      if (yubelMonsters.has(c.code)) return 1;
      if (state.turn === 1 && ours && (c.attack ?? 0) < 2500) return 4;
      return publicBattlePosition(c, state.cards, ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128, false);
    };

    const readyAttackers = field.filter(x => ((x.position ?? 0) & 1) && !this.attackedBodies.has(`${x.controller}:${x.location}:${x.sequence}`));
    const activeGuardian = (c: Card) => c.code === M.lovingDefender && face(c) && !c.disabled && !((c.status ?? 0) & 1);
    const guardianBurn = (guardian: Card, other: Card) =>
      activeGuardian(guardian) && face(other) ? Math.max(0, other.attack ?? 0) : 0;
    const normalBattleValue = (a: Card, b: Card) =>
      activeGuardian(b) ? -Math.max(1, guardianBurn(b, a)) : publicBattleAttackValue(a, b, battleContext);
    const spBanishValue = (c: Card) => c.controller !== 1 ? -10000 : c.location === 16 ?
      graveInterruptionTargetValue(c, frame) * 15 :
      publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'banish', targeted: true });
    const spTemporaryValue = (c: Card) => c.controller === 1 ? spBanishValue(c) :
      pendingEnemy?.targets?.some(t => slot(t, c)) && publicEffectThreatensFieldTarget(pendingEnemy) || pendingWipe ?
        140 + Math.max(0, (c.attack ?? 0) / 100) : bosses.has(c.code) ? -100 : -35;
    const spPairs = () => field.filter(a => publicMonsterTargetable(a, frame)).flatMap(a => [...field, ...enemies].filter(b => !slot(a, b) && face(b) &&
      publicMonsterTargetable(b, frame) && spTemporaryValue(a) + spTemporaryValue(b) > 0).map(b => [a, b] as const));
    const yubelDamage = (a:Card,b:Card) => {
      if (!face(b)||!yubelMonsters.has(a.code)||((a.status??0)&1)) return 0;
      const attack=b.attack??0, power=(b.position??1)&1?attack:b.defense??0;
      const burn = guardianBurn(a, b);
      return burn+(hasActivePain?Math.max(0,power-(a.attack??0)):0);
    };
    const trainDamage = (power:number,materials:number,others:Card[],currentPower=power) => {
      others=others.filter(c=>((c.position??1)&1)&&!this.attackedBodies.has(`${c.controller}:${c.location}:${c.sequence}`));
      if (!enemies.length) return this.directAttackLocked?0:power+others.reduce((sum,x)=>sum+(x.attack??0),0);
      const train={code:M.liebe,controller:0,location:4,attack:power,position:1};
      const remaining=[...enemies];
      let damage=0, attacks=0;
      // Spend Yubel and weaker attacks on targets the train cannot clear, keeping its monster attacks available.
      for (const a of [...others].sort((a,b)=>(a.attack??0)-(b.attack??0))) {
        const options=remaining.map((b,i)=>({b,i,score:yubelDamage(a,b)||normalBattleValue(a,b)}))
          .filter(x=>face(x.b)&&x.score>0)
          .sort((x,y)=>Number(normalBattleValue(train,x.b)>0)-Number(normalBattleValue(train,y.b)>0)||y.score-x.score);
        const target=options[0];
        if(!target){
          if(!remaining.length&&!this.directAttackLocked)damage+=a.attack??0;
          continue;
        }
        const b=target.b,reflect=yubelDamage(a,b);
        damage+=reflect||((b.position??1)&1?Math.max(0,(a.attack??0)-(b.attack??0)):0);
        if(!reflect||a.code===M.lovingDefender&&(b.attack??0)>0)remaining.splice(target.i,1);
      }
      if(!remaining.length)return damage+(this.directAttackLocked?0:currentPower);
      for(const b of remaining.filter(x=>face(x)&&normalBattleValue(train,x)>0)
          .sort((a,b)=>Number(!!((b.position??1)&1))-Number(!!((a.position??1)&1))||(a.attack??0)-(b.attack??0))){
        if(attacks++>=materials+1)break;
        if((b.position??1)&1)damage+=Math.max(0,power-(b.attack??0));
      }
      return damage;
    };
    const battleDamage = (defenders: Card[], directLocked: boolean) => {
      const memo = new Map<string, number>();
      const solve = (attackers: Card[], foes: Card[]): number => {
        if (!foes.length) return directLocked ? 0 : attackers.reduce((sum, a) => sum + (a.attack ?? 0), 0);
        const key = attackers.map(a => a.sequence).join(',') + ':' + foes.map(b => b.sequence).join(',');
        const cached = memo.get(key);
        if (cached !== undefined) return cached;
        let best = 0;
        for (const a of attackers) for (const b of foes) {
          if (!face(b)) continue;
          const next = attackers.filter(x => x !== a);
          const burn = yubelDamage(a, b);
          if (burn > 0 && !activeGuardian(b)) {
            best = Math.max(best, burn + solve(next, guardianBurn(a, b) ? foes.filter(x => x !== b) : foes));
            continue;
          }
          if (normalBattleValue(a, b) <= 0) continue;
          const damage = (b.position ?? 1) & 1 ? Math.max(0, (a.attack ?? 0) - (b.attack ?? 0)) : 0;
          best = Math.max(best, damage + solve(next, foes.filter(x => x !== b)));
        }
        memo.set(key, best);
        return best;
      };
      return solve(readyAttackers, defenders);
    };
    const battle = (a: Card, b: Card) => {
      if (activeGuardian(b) && !activeGuardian(a)) return normalBattleValue(a, b);
      if (yubelMonsters.has(a.code)&&!((a.status??0)&1)) {
        const damage=yubelDamage(a,b);
        if(!damage)return -1;
        return damage>=state.lp[1]?12000+damage:damage+(a.code===M.lovingDefender?250:0);
      }
      if (((b.position ?? 0) & 1) && (a.attack ?? 0) === (b.attack ?? 0) && remove(b) <= 0) return -1;
      const base = normalBattleValue(a, b);
      if (base <= 0) return base;
      const otherCanBeatB = readyAttackers.some(x => !slot(x, a) && normalBattleValue(x, b) > 0);
      const exclusiveHard = enemies.some(e => !slot(e, b) && normalBattleValue(a, e) > 0 && !readyAttackers.some(x => !slot(x, a) && normalBattleValue(x, e) > 0));
      return otherCanBeatB && exclusiveHard ? base - 200 : base;
    };

    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        answer,
        reason,
      });
      return { answer, reason };
    };

    const choose = (o: Choice) => {
      if (o.card) {
        this.active = detail(o.card);
        if (o.card.code === NAMED_COUNTERS.called) {
          this.calledTarget = calledRevivalTargetInstance(o.card, frame);
          this.announced = namedCounterTarget(o.card) ?? opposing?.card;
        } else if (o.card.code === NAMED_COUNTERS.crossout) this.announced = namedCounterTarget(o.card);
        if (o.card.code === M.sp) this.spFirstTarget = undefined;
        if (o.label === '特殊召唤' && ((this.active.type ?? 0) & 0x4000000)) this.materialPlan = linkPlan(o.card.code) ?? [];
        const plan = utilityPlans(frame, utilityContext).find(x => x.card === o.card!.code && x.location === o.card!.location);
        if (plan) {
          this.utilityQueue = [...plan.selectors];
          this.utilitySource = o.card.code;
        }
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {
          this.attacker = detail(o.card);
          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        }
      }
      return emit({ value: o.value }, 'rank legal Yubel routes and shared responses');
    };

    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d && p.opcode !== 20) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');

    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail({ ...o.card!, description: o.description ?? o.descriptionId ?? o.card!.description }),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation(c);
          if (o.label === '特殊召唤') score = c.location === 64 ? rank(c) : canSummon([c.location]) && (!fiendLocked || c.race === 8) ? 310 : -1;
          if (o.label === '通常召唤' && (c.level ?? 0) <= 4) {
            score =
              id === M.beckoning ? 356 :
              id === M.lotus ? 352 :
              id === M.lacrima ? 348 :
              id === M.chaosBeast ? 320 :
              id === M.squirmer ? 260 :
              id === M.lurrie ? 240 :
              !field.length && !GENERIC_HANDTRAPS.has(id) ? 140 : -1;
          }
          if (o.label === '覆盖魔法／陷阱' && (safeBackrow || ((c.type ?? 0) & 0x80000)) &&
              ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536 || c.code === M.throne || c.code === M.gates || (c.type ?? 0) & 0x80000))
            score = id === M.paradise ? -1 : id === M.eternalFavorite ? 245 : id === M.superPoly ? 240 : id === M.chamber ? 230 : has(id, 8) ? 15 : 40;
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') {
            if (c.direct) score = this.directAttackLocked ? -1 : c.attack ?? 0;
            else score = Math.max(-1, ...enemies.map(x => battle(c, x)));
          }
          return { o: { ...o, card: c }, score };
        })
        .sort((a, b) => b.score - a.score);

      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked[0] ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
      const required = publicRequiredAttack(p.choices ?? [], o =>
        o.card ? Math.max(-1000, ...enemies.map(c => battle(detail(o.card!), c))) : -1000,
      );
      if (required) return choose(required);
      const next =
        p.choices?.find(o => o.label === (ours && state.turn > 1 ? '进入战斗阶段' : '结束回合')) ??
        p.choices?.find(o => ['结束回合', '进入主要阶段 2'].includes(o.label));
      if (next) return choose(next);
    }

    if (p.opcode === 12) {
      const code = p.code || p.card?.code;
      if (!code) throw new Error('SELECT_EFFECTYN is missing a card code');
      const description = p.description ?? p.card?.description;
      const n = effectNumber(code, description);
      const location = code === M.lotus ? (n === 2 ? 16 : 4) : code === M.lacrima ? (n === 1 ? 16 : 4) : undefined;
      const candidates = own.filter(c => c.code === code && (location === undefined || c.location === location));
      const snapshot = candidates.find(c => p.card && slot(c, p.card)) ?? candidates[0];
      const card: Card = { ...(snapshot ?? { controller: 0, location: location ?? 0 }), ...p.card, code, description };
      return activation(card) > 0 ? choose({ value: 1, label: '发动', card }) : emit({ value: 0 }, 'decline optional effect');
    }

    if (p.opcode === 142) return emit({ value: this.announced ?? 14558127 }, 'announce card name for Crossout Designator');

    if (p.opcode === 13) {
      const description = p.description ?? p.card?.description;
      const code = p.code || p.card?.code || (description !== undefined && description >= 16 ? Math.floor(description / 16) : source);
      const n = code === undefined ? undefined : effectNumber(code, description);
      if (code === M.throne) {
        if (n === 0) {
          this.throneDeckPick = undefined;
          return emit({ value: 1 }, 'choose a 0/0 Fiend from the Deck with Nightmare Throne');
        }
        if (n === 2) {
          const destroyIt = this.throneDeckPick === M.spirit;
          return emit({ value: Number(destroyIt) }, destroyIt ? 'destroy Spirit of Yubel with Nightmare Throne' : 'add starter to hand with Nightmare Throne');
        }
        if (n === 3) {
          const picked = this.throneFollowupPick;
          const ownEndPhaseWipe = picked === M.terror && !terrorWipeWorth();
          const wantsSummon = picked !== undefined && openMainZone && !pendingWipe && !ownEndPhaseWipe &&
            canSummon([2]) && !has(picked, 4) && (yubelMonsters.has(picked) || picked === M.lotus && wantsLotusOnField);
          return emit({ value: Number(wantsSummon) }, 'decide whether to Special Summon the Nightmare Throne recovery');
        }
        throw new Error(`Unexpected Nightmare Throne question ${description}`);
      }
      if (code === M.yubel && n === 2) {
        const sequence = resolving?.card === M.yubel ? resolving.sequence : this.active?.sequence;
        const fodder = own.filter(c => c.location === 4 && (c.code !== M.yubel || sequence !== undefined && c.sequence !== sequence));
        const upkeep = Math.max(-1000, ...fodder.map(maintenanceTribute));
        const keepThreshold = hasActivePain || has(M.lotus, 16) || !terminal ? 950 : 1550;
        return emit({ value: Number(upkeep >= keepThreshold) }, 'compare Yubel upkeep with its next-turn value');
      }
      if (source === M.squirmer) {
        return emit({ value: Number(field.some(x => squirmerPop(x) > 0)) }, 'Squirmer optional destroy');
      }
      return emit({ value: 1 }, 'accept native continuation');
    }

    if (p.opcode === 14 && p.choices?.length) {
      if (source === M.lotus && sourceEffect === 2) {
        const add = p.choices.find(o => Number(o.descriptionId ?? o.label) === 1190);
        const summon = p.choices.find(o => Number(o.descriptionId ?? o.label) === 1152);
        const pick = wantsLotusOnField && canSummon([16]) ? summon ?? add : add ?? summon;
        if (!pick) throw new Error('Unexpected Samsara D Lotus recovery options');
        return emit({ value: pick.value }, 'choose Samsara D Lotus End Phase recovery');
      }
      if (source === M.throne) {
        const wantDestroy = this.throneDeckPick === M.spirit;
        const idx = wantDestroy ? Math.min(1, p.choices.length - 1) : 0;
        return emit({ value: p.choices[idx].value }, 'select Nightmare Throne add/destroy option');
      }
      return emit({ value: p.choices[0].value }, 'select offered effect branch');
    }

    if ([18, 24].includes(p.opcode)) {
      const places = (p.places ?? [])
        .map((c, i) => ({
          c,
          i,
          value:
            c.controller === 0 && c.location === 4
              ? c.sequence >= 5
                ? ((own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000) ? 100 : -100
                : ([30, 50, 29, 48, 28][c.sequence] ?? 0)
              : c.controller === 0 && c.location === 8 && this.impermColumns.has(c.sequence) ? -1000 : 0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit({ indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) }, 'select zone');
    }

    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = c ? position(c) === 1 : false;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }

    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order chain/cards');
    if (p.opcode === 26 && p.finishable) {
      const plan = source === M.superPoly && this.superPolyFusion !== undefined ?
        fusionPlans(this.superPolyFusion).find(group => (p.selected ?? []).every(x => group.materials.some(y => slot(x, y)))) : undefined;
      const missing = p.cards?.findIndex(c => c.controller === 1 && plan?.materials.some(x => slot(x, c)) &&
        !p.selected?.some(x => slot(x, c))) ?? -1;
      return missing >= 0 ? emit({ indices: [missing] }, 'include opposing Super Polymerization material') :
        emit({ cancel: true }, 'finish native materials');
    }

    if(p.opcode===15&&this.hint===549&&this.attacker&&p.cards?.every(
      (c):c is Card&{sequence:number}=>c.sequence!==undefined)&&
      isBattleAttackTargetPrompt(ours,!!(state.phase&0xf8),chain.length,p.min??0,p.max??0,p.cards)){
      const attacker=this.attacker;
      this.attacker=undefined;
      const targets=p.cards.map((c,i)=>({i,value:battle(attacker,detail(c))})).sort((a,b)=>b.value-a.value);
      return emit(targets[0].value<=0&&p.cancelable?{cancel:true}:{indices:[targets[0].i]},'select a safe native battle target');
    }
    if (p.opcode === 20 || p.cards?.length && [15, 26].includes(p.opcode)) {
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (this.hint === 533) return expend(c) + (this.materialPlan.some(x => slot(x, c)) ? 10000 : 0);
        if (source === NAMED_COUNTERS.called) {
          const before = resolving ? chain.slice(0, chain.indexOf(resolving)) : chain;
          const target = this.calledTarget ?? calledRevivalTargetInstance({ ...c, code: NAMED_COUNTERS.called }, { ...frame, chains: before });
          if (target) return slot(c, target) && id === target.code ? 10000 : -1000;
          const code = calledEffectTarget({ ...c, code: NAMED_COUNTERS.called }, { ...frame, chains: before }) ?? this.announced;
          return c.controller === 1 && id === code ? 1000 + graveInterruptionTargetValue(c, frame) : -1000;
        }
        if (source === HAND_TRAPS.imperm) return publicChainNegationTargetValue(c, frame);
        if (source === DD_CROW) return graveInterruptionTargetValue(c, frame);

        // Phantom of Yubel contact fusion material selection: prefer GY (preserving sole Spirit for Squirmer/Gates!) > Hand > Field
        if (this.summonTarget === M.phantom && p.opcode === 26) {
          if (loc === 16) {
            if (id === M.terror) return 4300;
            if (id === M.yubel) return 4200;
            if (id === M.beckoning) return 4100;
            if (id === M.chaosBeast) return 4050;
            if (id === M.lotus) return 3950;
            if (id === M.squirmer) return 3850;
            if (id === M.spirit) return grave.filter(x => x.code === M.spirit).length > 1 ? 4000 : 2800;
            return 3700;
          }
          if (loc === 2) {
            if (this.normalSummons === 0 && (id === M.lotus || id === M.beckoning) && hand.filter(y => y.code === M.lotus || y.code === M.beckoning).length <= 1) return -2500;
            return id === M.terror ? 2600 : id === M.yubel ? 2400 : id === M.spirit ? 2200 : 1800;
          }
          if (loc === 4 && id === M.terror && terrorRisksOwnBoard) return 4500;
          return bosses.has(id) ? -4000 : expend(c) - 1000;
        }
        if (source === M.phantom) {
          // Destroy Spirit of Yubel from Deck to free-summon Yubel!
          if (loc === 1 && id === M.spirit) return 4000;
          if (id === M.spirit) return 3500;
          if (id === M.yubel) return 2800;
          return 1500;
        }

        // Nightmare Throne search/destroy selection: always grab Lotus first (Beckoning gives extra NS!), then Beckoning, then destroy Spirit
        if (source === M.throne) {
          if (sourceEffect === 1) {
            if (id === M.terror) return terrorWipeWorth() ? 3700 : 3100;
            if (id === M.spirit) return 3500;
            if (id === M.yubel) return 3300;
            return 2000;
          }
          if (loc === 1) {
            if (!has(M.lotus, 2) && !has(M.lotus, 4) && id === M.lotus) return 3500;
            if (has(M.lotus, 2) && !has(M.beckoning, 2) && !has(M.beckoning, 4) && id === M.beckoning) return 3400;
            if (id === M.spirit) return 3300;
            if (id === M.lotus) return 2900;
            if (id === M.beckoning) return 2700;
            if (id === M.squirmer) return 2500;
          }
          return id === M.terror ? 3000 : 2000;
        }

        // Nightmare Pain: destroy Spirit/Yubel/Sharvara (or excess dark monster), search Squirmer/Lotus
        if (source === M.pain) {
          if (loc === 1) {
            if (id === M.squirmer && !has(M.squirmer, 2)) return 3200;
            if (id === M.lotus && !has(M.lotus, 2)) return 2900;
            if (id === M.spirit && !has(M.spirit, 2)) return 2700;
            return 1500;
          }
          if (loc === 4 && id === M.terror && terrorRisksOwnBoard) return 3900;
          if (id === M.spirit) return 3800;
          if (id === M.yubel) return loc === 4 && ours && terrorRisksOwnBoard ? 2500 : 3500;
          if (id === M.sharvara) return 3200;
          if (id === M.terror) return 2900;
          if (id === M.chaosBeast || id === M.squirmer) return 2600;
          return loc === 2 ? ownDiscardValue(c) : expend(c);
        }

        // Spirit of Yubel / Lotus / Squirmer
        if (source === M.spirit) return id === M.pain ? 3500 : id === M.yubel ? 3400 : 2000;
        if (source === M.lotus) return sourceEffect === 1 ? rewriteDestructionValue(c) : id === M.spirit ? 3500 : 2000;
        if (source === M.yubel && sourceEffect === 1 && loc === 4) return maintenanceTribute(c);
        if (source === M.squirmer) return loc === 4 ? squirmerPop(c) :
          id === M.spirit ? 3500 : id === M.yubel ? 3200 : id === M.lotus ? 2800 : 2000;

        // Sacred Beast engine
        if (source === M.beckoning) return !has(M.gates, 2) && !has(M.gates, 8) && id === M.gates ? 3500 : id === M.chaosBeast ? 2800 : 2000;
        if (source === M.gates) {
          if (loc === 1) {
            const beckoningOnField = has(M.beckoning, 4);
            if (beckoningOnField && id === M.chaosBeast) return 3600;
            return id === M.beckoning ? 3500 : id === M.chaosBeast ? 2800 : 2000;
          }
          if (loc === 2) return ownDiscardValue(c);
          if (loc === 16) return id === M.spirit ? 3500 : id === M.lotus ? 3200 : id === M.beckoning ? 3000 : id === M.pain ? 3300 : 2500;
        }

        // Fiendsmith selections
        if (source === M.engraver) {
          if (loc === 1) return id === M.tract ? 3500 : 2000;
          if (loc === 16) return id === M.lurrie ? 3600 : id === M.moon ? 3400 : id === M.lacrima ? 3000 : id === M.requiem ? 1200 : 2000;
          return remove(c);
        }
        if (source === M.tract) {
          if(sourceEffect===1){
            if(loc===64)return id===M.desirae?4000:-2000;
            return desiraeMaterials()?.some(x=>slot(x,c))?5000+(id===M.engraver?100:0):bosses.has(id)?-4000:expend(c);
          }
          return loc===1?(id===M.lurrie?3500:2000):id===M.lurrie?4000:ownDiscardValue(c);
        }
        if (source === M.requiem) {
          if (sourceEffect === 1 && loc === 4) {
            if (id === M.desirae) return desiraeNegates(c) === 0 ? 4500 : 3200;
            return caesarEquipHost(c) ? 4000 + (id === M.lacrima ? 100 : 0) : -1000;
          }
          if (loc === 1 || loc === 2) return id === M.lacrima ? 3600 : id === M.engraver ? 3200 : 2000;
          return id === M.lacrima ? 3600 : id === M.engraver ? 3200 : lightFiends.has(id) ? 2800 : 1000;
        }
        if (source === M.lacrima) {
          if (loc === 1) return !has(M.engraver, 2) && !has(M.engraver, 4) && !has(M.engraver, 16) && id === M.engraver ? 3600 : id === M.paradise ? 3400 : 2500;
          return lacrimaRevivalValue(c);
        }
        if(source===M.paradise){
          if(sourceEffect===1)return (loc===64&&id===M.desirae?3500:loc===1&&id===M.lacrima?3000:1000);
          if(c.controller===0&&loc===4)return id===M.desirae?4200:bosses.has(id)?3800:(c.attack??0);
          return remove(c);
        }
        if (source === M.desirae) {
          if (sourceEffect === 0) {
            if (c.controller !== 1 || !face(c) || c.disabled || (c.status ?? 0) & 1) return -1000;
            if (loc === 4) return publicChainNegationTargetValue(c, frame);
            return Math.max(0, ...chain.filter(x => x.owner === 1 && !x.disabled && !x.resolved &&
              x.location === 8 && x.card === c.code && x.sequence === c.sequence).map(x => 200 + assessPublicEffect(x, frame).priority),
              publicNegationTargetValue(c, frame), ((c.type ?? 0) & (0x20000 | 0x40000 | 0x80000)) ?
                publicFieldRemovalValue(c, this.enemyUsed, frame) : 0);
          }
          if (loc === 16) return id === M.requiem ? 3600 : id === M.moon ? 3400 : id === M.lurrie ? 3200 : 2500;
          return c.controller === 1 ? publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'send' }) + 1000 : -3000;
        }

        // Unchained selections
        if (source === M.yama) {
          if (loc === 1) return id === M.sharvara ? 3500 : 2000;
          if (loc === 16) return id === M.rage ? 3500 : id === M.spirit ? 3300 : id === M.yubel ? 3000 : 2400;
          return remove(c);
        }
        if (source === M.sharvara) {
          if (loc === 1) return id === M.chamber ? 3500 : 2000;
          return sharvaraPop(c);
        }
        if (source === M.rage) {
          if (loc === 64) return id === M.sp ? 3600 : id === M.abomination ? 3400 : 2000;
          return c.controller === 1 ? 4000 + remove(c) : id === M.rage ? 3500 : expend(c);
        }
        if (source === M.chamber) return id === M.rage ? 3500 : id === M.yama ? 3000 : id === M.sharvara ? 2800 : 2000;

        // Modern web-build selections (Super Poly / Eternal Favorite / Bystials)
        if(source===M.eternalFavorite&&sourceEffect===0&&[16,32].includes(loc))
          return favoriteRevival(c)?id===M.spirit?4500:id===M.yubel?4200:3800:-1000;
        if (source === M.superPoly || source === M.eternalFavorite) {
          if (loc === 64) {
            const plan = source === M.superPoly ? fusionPlans(id)[0] : undefined;
            return plan ? 6000 + plan.score : id === M.lovingDefender ? 4200 : id === M.garura ? 3400 : id === M.mudragon ? 3100 : 2000;
          }
          if (loc === 2) return ownDiscardValue(c);
          const planned = source === M.superPoly && this.superPolyFusion !== undefined ?
            fusionPlans(this.superPolyFusion).find(plan => (p.selected ?? []).every(x => plan.materials.some(y => slot(x, y)))) : undefined;
          if (planned?.materials.some(x => slot(x, c))) return 10000 + (c.controller === 1 ? remove(c) : expend(c));
          if (c.controller === 1) return 5000 + remove(c);
          if (yubelMonsters.has(id) && id !== M.phantom && id !== M.lovingDefender) return 3200;
          return bosses.has(id) ? -4000 : expend(c);
        }
        if (bystials.has(source ?? 0)) {
          if (loc === 1) return id === M.druiswurm ? 3500 : id === M.baldrake ? 3200 : id === M.magnamhut ? 3000 : 2000;
          if (c.controller === 1 && loc === 16) return 4500 + graveInterruptionTargetValue(c, frame) * 15;
          if (c.controller === 1) return 4000 + remove(c);
          return loc === 16 ? (id === M.spirit || id === M.engraver ? 500 : 2000) : expend(c);
        }

        // S:P / Varudras / Abomination
        if (source === M.sp) {
          if (sourceEffect !== 1) return spBanishValue(c);
          if (this.spFirstTarget) return slot(c, this.spFirstTarget) ? -10000 : spTemporaryValue(c);
          return Math.max(-10000, ...spPairs().filter(([a]) => slot(a, c)).map(([, b]) =>
            spTemporaryValue(c) + spTemporaryValue(b)));
        }
        if (source === M.varudras || source === M.abomination) return remove(c);

        if (c.controller === 1) return remove(c);
        if (loc === 64) return rank(c);
        if (loc === 2) return ownDiscardValue(c);
        if (loc === 4 || loc === 8) return expend(c);
        return 0;
      };

      const ranked = (p.cards ?? []).map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if (p.opcode === 20) {
        const min = p.min ?? 1, max = p.max ?? ranked.length;
        const groups = new Map<number, { indices: number[]; score: number }>([[0, { indices: [], score: 0 }]]);
        for (const { c, i, v } of ranked) {
          for (const [total, group] of [...groups]) {
            if (group.indices.length >= max) continue;
            const next = Math.min(min, total + (c.tribute ?? 1));
            const existing = groups.get(next);
            const indices = [...group.indices, i], score = group.score + v;
            if (!existing || indices.length < existing.indices.length ||
                indices.length === existing.indices.length && score > existing.score) groups.set(next, { indices, score });
          }
        }
        const group = groups.get(min);
        if (!group) {
          if (p.cancelable) return emit({ cancel: true }, 'decline unavailable tribute combination');
          throw new Error('Yubel SELECT_TRIBUTE has no legal combination');
        }
        return emit({ indices: group.indices }, 'select Yubel tributes by release value');
      }
      if (source === M.sp && sourceEffect !== 1 && ours && state.phase === 4 &&
          battleDamage(enemies, this.directAttackLocked) >= state.lp[1])
        ranked.sort((a, b) => Number(b.c.controller === 1 && battleDamage(enemies.filter(x => !slot(x, b.c)), true) >= state.lp[1]) -
          Number(a.c.controller === 1 && battleDamage(enemies.filter(x => !slot(x, a.c)), true) >= state.lp[1]) || b.v - a.v);
      if (source === M.sp && sourceEffect === 1 && !this.spFirstTarget && p.min !== 2)
        this.spFirstTarget = ranked[0]?.c;
      if (source === M.superPoly && ranked[0]?.c.location === 64) this.superPolyFusion = ranked[0].c.code;
      if (this.hint === 509 && ranked[0]) this.summonTarget = ranked[0].c.code;
      if (source === M.throne && ranked[0]) {
        if (sourceEffect === 1) this.throneFollowupPick = ranked[0].c.code;
        else if (ranked[0].c.location === 1) this.throneDeckPick = ranked[0].c.code;
      }
      const min = Math.max(1, p.min ?? 1);
      const desirae = source === M.desirae && sourceEffect === 0 ?
        field.find(c => c.code === M.desirae && c.sequence === (resolving?.sequence ?? this.active?.sequence)) : undefined;
      const count = p.opcode === 26 ? 1 : desirae ? Math.max(min,
        Math.min(p.max ?? min, desiraeNegates(desirae), ranked.filter(x => x.v > 0).length)) : min;
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select Yubel targets and materials');
    }

    if (p.opcode === 23) {
      const indices = solveSelectSum(p);
      if (indices) return emit({ indices }, 'select legal SELECT_SUM materials');
    }

    return;
  }
}
