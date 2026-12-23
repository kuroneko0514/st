import { artworkCode, artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import { GENERIC_HANDTRAPS, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import { ryzealVariantPolicy, RYZEAL_VARIANTS as V } from './RyzealVariantPolicy.ts';
import { FIENDSMITH } from './FiendsmithPolicy.ts';
import {
  assessPublicEffect, PublicNamedNegation, publicDefenseMonsterEffectLock, publicEffectClearsBoard,
  publicEffectOnlyNegatesFieldTargets, publicEffectThreatensFieldTarget, publicFieldEffectAlreadyNegated,
  publicMonsterTargetable, publicNegationTargetValue,
  publicRankFourMaterial, publicEffectRevivesFromGrave, publicEffectSpecialSummons, type PublicEffect, type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue, publicGraveRemovalValue, publicMonsterEffectTax, publicXyzMaterialRemovalValue,
  publicSynchroMaterialRemovalValue, publicRequiredAttack, publicBattleAttackValue, REFLECT_DAMAGE_MONSTERS, type RemovalMode,
} from './SharedOpponentEvaluation.ts';
import {
  DRAW_HAND_TRAPS, HAND_TRAPS, NAMED_COUNTERS, calledEffectTarget, calledRevivalTargetInstance, drawHandTrapScore, drawInterruptionCounterTarget, isDrawTax,
  namedDrawCounterPriority, namedStarterProtection, standardHandTrapScore, utilitySelection, type UtilityCard, type UtilityFrame,
  boardSpellScore, controlTrapScore, CONTROL_TRAPS, BYSTIALS, DD_CROW, graveInterruptionScore, graveInterruptionTargetValue,
} from './SharedUtilityPolicy.ts';

export const RYZEAL = {
  ice: 8633261, sword: 35844557, node: 72238166, ex: 34022970,
  cross: 6798031, plug: 60394026, bonfire: 85106525, tachyon: 7477101,
  eclipse:35480699, slayer:2263869, prosperity:84211599,
  talents: 25311006, desires: 35261759, veiler: 97268402,
  detonator: 34909328, duo: 7511613, aggregator: 9940036, masquerade: 2061963,
  twins: 45852939, tornado: 6983839, bagooska: 90590303, exciton: 46772449,
  photon: 16643334, dweller: 21044178, dugares: 66011101, donner: 8728498,
} as const;
const R = RYZEAL;
const engine = new Set<number>([R.ice, R.sword, R.ex, R.node]);
const protectedEffects = new Set<number>([...engine, R.duo, R.bonfire, R.tachyon, R.plug,
  HAND_TRAPS.maxx, ...Object.values(DRAW_HAND_TRAPS)]);
const recoveryEffects = new Set<number>([...protectedEffects, R.desires, R.talents, R.dugares, R.twins]);
const payoffs = new Set<number>([R.detonator, R.duo]);
const xyz = (card: Card) => !!((card.type ?? 0) & 0x800000);
const face = (card: Card) => !!((card.position ?? 1) & 5);
const live = (card: Card) => face(card) && !((card.status ?? 0) & 1);
const revivableRankFour = (card: Card) => card.rank === 4 && !!((card.status ?? 0) & 8);
type CardSlot = Pick<UtilityCard, 'controller' | 'location' | 'sequence'>;
const sameSlot = (a: CardSlot, b: CardSlot) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const effectIndex = (code: number, description?: number) =>
  description !== undefined && description >= code * 16 && description < code * 16 + 16 ? description - code * 16 : -1;

type Card = UtilityCard & { level?: number; rank?: number; overlays?: number[]; description?: number; direct?: boolean; tribute?: number; parameter?: number };
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  id?: string; opcode: number; card?: Card & { sequence: number }; code?: number; description?: number;
  choices?: Choice[]; forced?: boolean; cards?: Card[]; selected?: Card[]; mandatory?: Card[]; cancelable?: boolean;
  finishable?: boolean; min?: number; max?: number; count?: number; target?: number; mode?: number; places?: PublicTarget[];
};
type State = { prompt?: Prompt; cards: Card[]; turn: number; turnPlayer: number; phase: number; lp: number[] };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };

type DetonatorRoute = {
  hand: readonly number[];
  deck: readonly number[];
  grave: readonly number[];
  levelFours: number;
  zones: number;
  normal: boolean;
  xyzAvailable: boolean;
  ryzealAvailable: boolean;
  discard: number;
  specialUsed: readonly number[];
  effectsUsed: readonly number[];
  canSearch: boolean;
  canSendExtra: boolean;
  nodeReady: boolean;
};

/** Checks whether the known cards can put two Ryzeal level fours on the field.
 * Native options still determine every summon, cost and target. */
function reachesDetonator(route: DetonatorRoute): boolean {
  if (route.levelFours >= 2) return true;
  if (route.zones <= 0) return false;
  const without = (cards: readonly number[], code: number) => {
    const index = cards.indexOf(code);
    return index < 0 ? cards : [...cards.slice(0, index), ...cards.slice(index + 1)];
  };
  const addBody = (code: number, isNormal: boolean, isExtraPayment: boolean, isRevival: boolean) => {
    const consumed = without(route.hand, isRevival ? R.plug : code);
    const freeTarget = isNormal && code === R.ice && !route.effectsUsed.includes(R.ice);
    const searches = route.canSearch && !route.effectsUsed.includes(code) ?
      code === R.ex ? [R.sword, R.node] : code === R.sword ? [R.ex, R.ice] : [] : [];
    const recruits: number[] = freeTarget ? [R.sword, R.ex, R.node] : [];
    const added = [...searches, ...recruits].filter(target => route.deck.includes(target));
    const next: DetonatorRoute = {
      ...route,
      hand: consumed,
      grave: isRevival ? without(route.grave, code) : route.grave,
      levelFours: route.levelFours + 1,
      zones: route.zones - 1,
      normal: route.normal && !isNormal,
      xyzAvailable: route.xyzAvailable || isExtraPayment,
      ryzealAvailable: true,
      nodeReady: route.nodeReady || code === R.node && !route.effectsUsed.includes(code),
      specialUsed: isNormal || isRevival ? route.specialUsed : [...route.specialUsed, code],
      effectsUsed: [...route.effectsUsed, code],
    };
    if (next.levelFours >= 2) return true;
    return added.some(target => recruits.includes(target) ?
      next.zones > 0 :
      reachesDetonator({ ...next, hand: [...consumed, target], deck: without(next.deck, target) })) ||
      reachesDetonator(next);
  };

  if (route.nodeReady && route.discard > 0 && route.grave.some(code => code !== R.node && engine.has(code))) {
    if (reachesDetonator({ ...route, nodeReady: false, levelFours: route.levelFours + 1,
      zones: route.zones - 1, discard: route.discard - 1 })) return true;
  }
  if (route.hand.includes(R.plug) && route.grave.some(code => engine.has(code) && addBody(code, false, false, true)))
    return true;
  for (const code of new Set(route.hand.filter(code => engine.has(code)))) {
    if (route.normal && addBody(code, true, false, false)) return true;
    if (route.specialUsed.includes(code)) continue;
    if (code === R.ex && route.canSendExtra && addBody(code, false, true, false)) return true;
    if (code === R.sword && route.ryzealAvailable && addBody(code, false, false, false)) return true;
    if (code === R.node && route.xyzAvailable && addBody(code, false, false, false)) return true;
    if (code === R.ice && route.discard > 0 && reachesDetonator({
      ...route, hand: without(route.hand, code), levelFours: route.levelFours + 1, zones: route.zones - 1,
      discard: route.discard - 1, specialUsed: [...route.specialUsed, code], ryzealAvailable: true,
    })) return true;
  }
  return false;
}

export class RyzealPilot {
  private cursor = 0;
  
  private turn = 0;
  private normalUsed = false;
  private opponentNormalUsed = false;
  private drawLocked = false;
  private opponentDrawTaxes = new Set<number>();
  private enemyCrossUsed = new Set<number>();
  private ownCrossUsed = false;
  private replacementSpent = new Set<number>();
  private lastEffectDetach?: number;
  private talentsHand = new Map<number, number>();
  private ownDrawTax = false;
  private cardsDrawnAfterTax = 0;
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private protectionCode?: number;
  private calledInstance?: PublicTarget;
  private attackTarget?: PublicTarget;
  private attackFrom?: PublicTarget;
  private utopiaCannotDirect = false;
  private chanceAttacker?: PublicTarget;
  private damageHalved = false;
  private mainPhaseDraw = false;
  private prosperityUsed = false;
  private observedPhase = 0;
  private pendingSummon?: Card;
  private crossPayment = false;
  private namedNegation = new PublicNamedNegation();
  private attacker?: Card;
  private awaitingAttackTarget = false;
  private otherAttackers: Card[] = [];
  private tachyonSearch?: number;
  private selfDestruction?: number;
  private preventsDamage = false;
  private rankFourAttacks = false;
  private rankFourLocked = false;
  private fiendsmithFusion = 0;
  private ameUsed = false;
  private borrowed = new Map<number, number>();
  private hint = 0;
  readonly trace: { turn: number; phase: number; opcode: number; hint: number; source?: number;
    candidates: unknown; answer: Answer; reason: string; hand: number[]; field: number[]; grave: number[] }[] = [];

  constructor(readonly deck: { main: number[]; extra: number[] }) { this.deck = artworkDeck(deck); }

  private impermColumns = new Set<number>();

  status() {
    return { program: 'ryzeal', stage: 'development', trace: this.trace };
  }

  private observe(messages: Message[]) {
    for (const m of messages.slice(this.cursor)) {
      const bytes = Uint8Array.from(m.raw.match(/../g) ?? [], value => parseInt(value, 16));
      const view = new DataView(bytes.buffer);
      // The core shows Detonator immediately after the material moves for a destruction replacement.
      if (m.opcode === 2 && bytes.length >= 7 && bytes[1] === 10 &&
          view.getUint32(3, true) === R.detonator && this.lastEffectDetach !== undefined)
        this.replacementSpent.add(this.lastEffectDetach);
      this.lastEffectDetach = m.opcode === 50 && bytes.length >= 17 && bytes[6] === 0x84 &&
        bytes[10] === 16 && view.getUint32(13, true) === 0x40 ? bytes[5] : undefined;
      if (m.opcode === 40) {
        this.awaitingAttackTarget = false;
        this.turn++;
        this.normalUsed = this.opponentNormalUsed = this.drawLocked = this.ownDrawTax = false;
        this.cardsDrawnAfterTax = 0;
        this.preventsDamage = this.rankFourAttacks = this.utopiaCannotDirect = this.damageHalved = this.mainPhaseDraw = this.prosperityUsed = false;
        this.attacker = this.attackFrom = this.attackTarget = this.pendingSummon = this.chanceAttacker = undefined;
        this.otherAttackers = [];
        this.observedPhase = 0;
        this.rankFourLocked = false;
        this.fiendsmithFusion = 0;
        this.borrowed.clear();
        this.impermColumns.clear();
        this.opponentDrawTaxes.clear();
        this.enemyCrossUsed.clear();
        this.ownCrossUsed = false;
        this.replacementSpent.clear();
        this.used.clear();
        this.enemyUsed.clear();
      }
      if (m.opcode === 90 && bytes.length >= 3 && bytes[1] === 0 && this.ownDrawTax)
        this.cardsDrawnAfterTax += bytes[2];
      if (m.opcode === 41 && bytes.length >= 3) this.observedPhase = view.getUint16(1,true);
      if (m.opcode === 90 && bytes.length >= 3 && bytes[1] === 0 &&
          (this.observedPhase>=4||this.resolving!==undefined)) this.mainPhaseDraw = true;
      if ((m.opcode===60||m.opcode===62) && bytes.length>=9)
        this.pendingSummon = {code:view.getUint32(1,true)&0x7fffffff,controller:bytes[5],
          location:bytes[6],sequence:bytes[7],position:bytes[8]};
      if (m.opcode===61||m.opcode===63) this.pendingSummon = undefined;
      if (m.opcode===110 && bytes.length>=9) {
        this.attackFrom = {controller:bytes[1],location:bytes[2],sequence:bytes[3]};
        this.attackTarget = bytes[6]===4 ? {controller:bytes[5],location:bytes[6],sequence:bytes[7]} : undefined;
      }
      if (m.opcode===114) this.awaitingAttackTarget = false;
      if (m.opcode===114) this.attacker = this.attackFrom = this.attackTarget = undefined;
      if (m.opcode === 60 && bytes.length >= 9 && bytes[5] === 1) this.opponentNormalUsed = true;
      if (m.opcode === 2 && bytes.length >= 7 && bytes[1] === 3) this.hint = view.getUint32(3, true);
      if (m.opcode === 2 && bytes.length >= 7 && bytes[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link && !link.disabled && link.card === HAND_TRAPS.imperm) {
          const mask = view.getUint32(3, true);
          const viewer = bytes[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
        }
      }
      if (m.opcode === 160 && bytes.length >= 10 && bytes[5] === 6 && view.getUint32(6, true) === R.cross * 16 + 4) {
        if (bytes[1] === 0) this.ownCrossUsed = true;
        if (bytes[1] === 1) this.enemyCrossUsed.add(R.cross);
      }
      if (m.opcode === 50 && bytes.length >= 13 && bytes[6] === 8 &&
          (bytes[9] !== bytes[5] || bytes[10] !== 8) && (view.getUint32(1, true) & 0x7fffffff) === R.cross) {
        if (bytes[5] === 0) this.ownCrossUsed = false;
        if (bytes[5] === 1) this.enemyCrossUsed.delete(R.cross);
      }
      if (m.opcode === 70 && bytes.length >= 17) {
        const printed = view.getUint32(1, true) & 0x7fffffff;
        const card = artworkCode(printed);
        const description = view.getUint32(12, true);
        const effect = Math.max(0, effectIndex(card, description));
        if (bytes[9] === 0) this.used.add(card + ':' + effect);
        if (bytes[9]===0&&card===R.prosperity) this.prosperityUsed=true;
        if (bytes[9] === 1) this.enemyUsed.add(`${card}:${effect}:${bytes[6]}`);
        if (bytes[9] === 0 && card === V.ame && bytes[6] === 2) this.ameUsed = true;
        this.chains.set(bytes[16], {
          card, description, owner: bytes[9], location: bytes[6], sequence: bytes[7],
          effect, key: String(bytes[16]),
        });
      }
      if (m.opcode === 83 && bytes.length >= 2) {
        const link = [...this.chains.values()].at(-1);
        if (link && !link.resolved && this.resolving === undefined) {
          const targets: PublicTarget[] = [...(link.targets??[])];
          for (let offset = 2; offset + 3 < bytes.length; offset += 4)
            if (!targets.some(t=>t.controller===bytes[offset]&&t.location===bytes[offset+1]&&t.sequence===bytes[offset+2]))
              targets.push({ controller: bytes[offset], location: bytes[offset + 1], sequence: bytes[offset + 2] });
          link.targets = targets;
        }
      }
      if (m.opcode === 72) this.resolving = bytes[1];
      if (m.opcode === 31 && bytes.length >= 4 && bytes[1] === 0 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link?.owner === 0 && link.card === R.talents) {
          for (let offset = 4; offset + 6 < bytes.length; offset += 7)
            if (bytes[offset + 4] === 1 && bytes[offset + 5] === 2)
              this.talentsHand.set(bytes[offset + 6], view.getUint32(offset, true) & 0x7fffffff);
        }
      }
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(bytes[1]);
        if (link) link.disabled = true;
      }
      if (m.opcode === 50 && bytes.length >= 13 && bytes[10] === 32 && (bytes[12] & 5)) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        const printed = view.getUint32(1, true) & 0x7fffffff;
        if (link && !link.disabled) this.namedNegation.observeBanish(link.card, artworkCode(printed), bytes[6], this.turn);
      }
      if (m.opcode === 50 && bytes.length >= 13) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (bytes[5] === 0 && bytes[6] === 4) {
          this.borrowed.delete(bytes[7]);
          if (this.chanceAttacker?.sequence===bytes[7]) this.chanceAttacker=undefined;
        }
        if (bytes[5] === 1 && bytes[6] === 4 && bytes[9] === 0 && bytes[10] === 4 &&
            link?.owner === 0 && link.card === R.talents && !link.disabled)
          this.borrowed.set(bytes[11], view.getUint32(1, true) & 0x7fffffff);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(bytes[1]);
        if (link && !link.disabled) {
          if (link.owner===0&&link.card===V.doubleChance)
            this.chanceAttacker=link.targets?.[0]??(this.attacker?.sequence!==undefined?
              {controller:0,location:4,sequence:this.attacker.sequence}:
              this.attackFrom?.location===4?{controller:0,location:4,sequence:this.attackFrom.sequence}:undefined);
          if (link.owner===0 && link.card===V.utopiaDouble) this.utopiaCannotDirect = true;
          if (link.owner===0 && link.card===R.prosperity) this.damageHalved = true;
          if (link.owner === 0 && link.card === R.exciton) this.preventsDamage = true;
          if (link.owner === 0 && link.card === R.plug) this.rankFourAttacks = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 1) this.opponentDrawTaxes.add(link.card);
            else this.ownDrawTax = true;
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
        this.crossPayment = false;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.resolving = undefined;
        this.active = undefined;
        this.protectionCode = this.calledInstance = undefined;
        this.tachyonSearch = undefined;
        this.selfDestruction = undefined;
        this.talentsHand.clear();
        this.crossPayment = false;
      }
    }
    this.cursor = messages.length;
  }

  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    state = artworkView(state); messages = artworkMessages(messages);
    this.observe(messages);
    const p = state.prompt;
    if (!p) return;
    // The harness's prompt.hint is display text. The private native hint message carries the selection ID.
    const hint = this.hint;
    const own = state.cards.filter(c => c.controller === 0);
    const enemy = state.cards.filter(c => c.controller === 1);
    const hand = own.filter(c => c.location === 2);
    const field = own.filter(c => c.location === 4);
    const bodies = field.filter(face);
    const enemies = enemy.filter(c => c.location === 4);
    const enemyFace = enemies.filter(face);
    const grave = own.filter(c => c.location === 16);
    const plugResources = own.filter(c => c.location === 16 || c.location === 32 && face(c));
    const preserveEmptyField = !own.some(c => c.location === 4 || c.location === 8) &&
      hand.some(c => (c.code === DRAW_HAND_TRAPS.fuwalos || c.code === DRAW_HAND_TRAPS.purulia) &&
        !this.namedNegation.active(c.code, this.turn + 1));
    const materials = bodies.filter(c => c.level === 4);
    const extra = own.filter(c => c.location === 64);
    const chain = [...this.chains.values()].filter(link => !link.resolved);
    const last = chain.at(-1);
    const enemyLink = last?.owner === 1 && !last.disabled && !this.namedNegation.active(last.card, this.turn) ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const context = this.crossPayment ? R.cross : resolving?.owner === 0 ? resolving.card : this.active?.code;
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain, lp: state.lp };
    const ourTurn = state.turnPlayer === 0;
    const normalUsed = this.normalUsed;
    const has = (code: number, location: number) => own.some(c => c.code === code && c.location === location);
    const used = (code: number, effect = 0) => this.used.has(code + ':' + effect);
    const mayAttack = (c: Card) => !!((c.position ?? 0) & 1) && (!this.rankFourAttacks || c.rank === 4);
    const cannotDirect = (c: Card) => this.utopiaCannotDirect && c.code===V.utopia;
    const preBattleBodies = bodies.filter(mayAttack);
    const damageRatio = this.damageHalved ? 0.5 : 1;
    const attackTotal = preBattleBodies.filter(c=>!cannotDirect(c)).reduce((sum,c)=>sum+Math.max(0,c.attack??0),0)*damageRatio;
    const biggestAttack = Math.max(0, ...preBattleBodies.map(c => c.attack ?? 0));
    const borrowed = (c: Card) => this.borrowed.get(c.sequence ?? -1) === c.code;
    const opposingAttack = enemyFace.reduce((sum, c) => sum + ((c.position ?? 0) & 1 ? Math.max(0, c.attack ?? 0) : 0), 0);
    const crossLive = own.some(c => c.code === R.cross && c.location === 8 && live(c));
    const enemyCrossReady = publicMonsterEffectTax(state.cards, this.enemyCrossUsed) > 0;
    const defenseLock = publicDefenseMonsterEffectLock(state.cards);
    const enemyDetonators = enemyFace.filter(c => c.code === R.detonator && live(c) && c.overlays?.length);
    const enemyShotCount = enemyDetonators.reduce((sum, c) => sum + (c.overlays?.length ?? 0), 0);
    // Detonator can fire once per material, but its destruction replacement is once per turn.
    const enemyReplacement = Number(enemyShotCount > 0 && !this.replacementSpent.has(1));
    const enemyUses = this.replacementSpent.has(1) ? new Set([...this.enemyCrossUsed, R.detonator]) : this.enemyCrossUsed;
    const gravePressure = enemy.filter(c => c.location === 16)
      .map(c => publicGraveRemovalValue(c, { cards: state.cards }))
      .filter(value => value >= 60).reduce((sum, value) => sum + value, 0);
    const detonators = bodies.filter(c => c.code === R.detonator && live(c));
    const fundedDetonator = detonators.some(c => (c.overlays?.length ?? 0) > 0);
    const ownShotCount = detonators.reduce((sum, c) => sum + (c.overlays?.length ?? 0), 0);
    const ownReplacementAvailable = ownShotCount > 0 && !this.replacementSpent.has(0);
    const spareSetup = hand.filter(c => engine.has(c.code)).length;
    const funding = bodies.reduce((sum, c) => sum + (c.overlays?.length ?? 0), 0);
    const crossPaymentHosts = bodies.filter(c => payoffs.has(c.code) && c.overlays?.length);
    const crossThreshold = crossPaymentHosts.every(c => c.code === R.detonator && c.overlays?.length === 1) ? 92 : 75;
    const ownCrossAvailable = crossLive && !this.ownCrossUsed && crossPaymentHosts.length > 0;
    const lookout = (link: Link | undefined, plannedSpecialSummons?: boolean) =>
      link && !link.disabled && !this.namedNegation.active(link.card, this.turn) ?
        assessPublicEffect(link, { ...frame, plannedSpecialSummons }).priority : 0;
    const detail = (c: Card) => ({ ...state.cards.find(x => sameSlot(x, c) && x.code === c.code), ...c });
    const remove = (c: Card, mode: RemovalMode, targeted = true) =>
      publicFieldRemovalValue(c, this.used, { mode, targeted, cards: state.cards, chains: chain,
        revealedEffects: enemyUses });
    const defendingBoard = !ourTurn && (bodies.length >= 2 || crossLive || detonators.length > 0);
    const opposingMaterials = enemyFace.filter(publicRankFourMaterial).length;
    const synchroMaterial = (c: Card) => publicSynchroMaterialRemovalValue(c, { cards: state.cards, targeted: true });
    const materialBreak = defendingBoard && (state.phase === 4 || state.phase === 256) &&
      (opposingMaterials === 2 || enemyFace.some(c => synchroMaterial(c) > 0));
    const activeWipe = !!(defendingBoard && enemyLink && publicEffectClearsBoard(enemyLink));
    const removalStopsWipe = activeWipe && !!enemyLink && assessPublicEffect(enemyLink, frame).removalStops;
    const destroy = (c: Card) => {
      const value = remove(c, 'destroy');
      const scheduled = chain.some(link => link.owner === 0 && !link.disabled &&
        (link.card === R.detonator || link.card === R.tornado) &&
        link.targets?.some(t => t.controller === c.controller && t.location === c.location && t.sequence === c.sequence));
      const exact = enemyLink?.card === c.code && c.sequence === enemyLink.sequence && c.location === enemyLink.location;
      const material = Math.max(publicXyzMaterialRemovalValue(c, { cards: state.cards, targeted: true }),
        value > 0 ? synchroMaterial(c) : 0);
      const consumesReplacement = enemyReplacement > 0 && c.location === 4 && live(c) && xyz(c);
      if (scheduled && !consumesReplacement) return 0;
      if (removalStopsWipe && exact && value > 0) return 175;
      if (materialBreak && material > 0) return 57 + material + (exact ? 8 : 0);
      if (c.code === R.detonator && live(c) && exact && enemyLink?.effect === 1) {
        const aimedAtXyz = enemyLink.targets?.some(t => t.controller === 0 && t.location === 4 &&
          bodies.some(x => x.sequence === t.sequence && xyz(x)));
        if (aimedAtXyz && (c.overlays?.length ?? 0) <= 1 &&
            detonators.some(d => (d.overlays?.length ?? 0) >= 2)) return 147;
      }
      return Math.max(value, material, consumesReplacement ? 75 : 0) +
        (value > 0 && exact && assessPublicEffect(enemyLink, frame).removalStops ? 52 : 0);
    };
    const fieldNegate = (c: Card) => {
      if (!publicMonsterTargetable(c, { cards: state.cards })) return 0;
      const continuousThreat = live(c) && c.location === 8 && c.code === R.cross && enemyCrossReady;
      const base = continuousThreat ? 116 : c.code === R.detonator && enemyDetonators.some(x => sameSlot(x, c)) ?
        110 + (c.overlays?.length ?? 0) * 6 : publicNegationTargetValue(c, { cards: state.cards });
      const effect = [...chain].reverse().find(e => e.owner === 1 && !e.disabled && e.card === c.code &&
        e.sequence === c.sequence && e.location === c.location);
      return effect && live(c) && (c.location === 8 || c.location === 4) ? Math.max(base, lookout(effect) + 70) : base;
    };
    const safeAggregatorTargets = bodies.filter(c => live(c) &&
      (c.code === R.ice && normalUsed || c.code === R.sword && used(R.sword, 1) ||
        c.code === R.node && used(R.node, 1) || c.code === R.dugares && used(R.dugares)));
    const aggregatorOffered = p.choices?.some(c => c.card?.code === R.aggregator && c.card.location === 16);
    const exOffered = p.choices?.some(c => c.card?.code === R.ex && c.card.location === 4);
    const aggregatorCanClearLock = enemyFace.some(c => c.code === R.bagooska && fieldNegate(c) >= 110);
    const exOnChain = chain.some(e => e.owner === 0 && e.card === R.ex && !e.disabled);
    const orderExFirst = aggregatorOffered && (safeAggregatorTargets.length > 0 ||
      enemy.some(c => fieldNegate(c) >= 75));
    const impermColumns = this.impermColumns;
    const plugAvailable = !used(R.plug) && (has(R.plug, 2) ||
      own.some(c => c.location === 8 && c.code === R.plug && !impermColumns.has(c.sequence ?? -1)));
    const relevantDrawTax = (code: number) => code !== DRAW_HAND_TRAPS.nyalus ||
      plugAvailable && plugResources.some(c => engine.has(c.code) || payoffs.has(c.code) || revivableRankFour(c)) ||
      (has(R.node, 2) || bodies.some(c => c.code === R.node && live(c)) && !used(R.node, 1)) &&
        grave.some(c => engine.has(c.code) && c.code !== R.node);
    const opponentDrawTax = !this.drawLocked && [...this.opponentDrawTaxes].some(relevantDrawTax);
    const taxed = (source: 'hand' | 'extra' | 'grave' | 'deck' | 'field') => {
      if (!opponentDrawTax) return false;
      return this.opponentDrawTaxes.has(HAND_TRAPS.maxx) ||
        (source === 'extra' || source === 'deck') && this.opponentDrawTaxes.has(DRAW_HAND_TRAPS.fuwalos) ||
        source === 'hand' && this.opponentDrawTaxes.has(DRAW_HAND_TRAPS.purulia) ||
        source === 'grave' && this.opponentDrawTaxes.has(DRAW_HAND_TRAPS.nyalus);
    };
    const extraDrawTax = taxed('extra');
    const handOnlyDrawTax = taxed('hand') && !taxed('deck');
    const openingCards = spareSetup + hand.filter(c => c.code === R.bonfire || c.code === R.tachyon || c.code === R.desires).length;
    const hasDevelopment = openingCards > 0 || materials.length > 0 ||
      hand.some(c => c.code === R.talents && state.phase === 4) ||
      plugAvailable && plugResources.some(x => engine.has(x.code) || payoffs.has(x.code) || revivableRankFour(x));
    const stopDraw = () => ourTurn && hasDevelopment && (!detonators.length || spareSetup >= 2) &&
      (!enemyLink || relevantDrawTax(enemyLink.card));
    const rankFourOrLowerXyz = new Set<number>([
      R.detonator, R.duo, R.masquerade, R.tornado, R.bagooska, R.exciton, R.photon, R.dweller, R.dugares,
      V.utopiaDouble, V.utopia, V.herald, V.patriarch, V.shatter, V.dark, V.imps, V.rafflesia, V.pinguicula,
    ]);
    const isTwinsGyTarget = (c: Card) => c.code !== R.twins && (xyz(c) ? (c.rank ?? 4) <= 4 : rankFourOrLowerXyz.has(c.code));
    const twinsCanRecover = (c: Card) => {
      if (!c.overlays?.includes(R.twins) || used(R.twins, 1)) return false;
      if (field.filter(x => (x.sequence ?? 0) < 5 && !sameSlot(x, c)).length >= 5) return false;
      let detachedTwins = false;
      const otherOverlayXyz = c.overlays.filter(code => {
        if (!detachedTwins && code === R.twins) {
          detachedTwins = true;
          return false;
        }
        return code !== R.twins && rankFourOrLowerXyz.has(code);
      }).length;
      return grave.filter(isTwinsGyTarget).length + otherOverlayXyz >= 1;
    };
    const recoverDetonator = (c: Card) =>
      twinsCanRecover(c) ||
      !used(R.plug) && (own.some(x => x.location === 8 && x.code === R.plug && !impermColumns.has(x.sequence ?? -1)) ||
        ourTurn && has(R.plug, 2));
    const resetDetonator = (c: Card) => !!(enemyLink && c.overlays?.length && recoverDetonator(c) &&
      (publicEffectOnlyNegatesFieldTargets(enemyLink) || enemyLink.card === R.veiler ||
        publicEffectThreatensFieldTarget(enemyLink) && c.overlays.length === 1) &&
      enemyLink.targets?.some(t => t.controller === 0 && t.location === 4 && t.sequence === c.sequence));
    const counterTarget = (card: Card) => {
      if (!enemyLink) return;
      const protectionNeeded = enemyLink.card === DRAW_HAND_TRAPS.droll ?
        ourTurn && !this.drawLocked && (!fundedDetonator || !crossLive) :
        stopDraw();
      const recoverOnlyLine = ourTurn && materials.length + spareSetup < 2 && !fundedDetonator;
      const revivalTarget = calledRevivalTargetInstance(card, frame)?.code;
      return namedStarterProtection(card, frame, recoverOnlyLine ? recoveryEffects : protectedEffects, effect => effect.card === R.duo &&
        effect.effect === 1 && funding - (bodies.find(c => c.sequence === effect.sequence)?.overlays?.length ?? 0) < 2) ??
        (revivalTarget === R.detonator && fundedDetonator ? undefined : revivalTarget) ??
        (protectionNeeded ? drawInterruptionCounterTarget(card, frame) : undefined);
    };
    const canExtend = !opponentDrawTax || !detonators.length && funding < 2 ||
      ourTurn && state.turn > 1 && enemies.length > 0 && materials.length === 1;
    const variant = ryzealVariantPolicy(frame, {
      drawLocked:this.drawLocked, summonPressure:opponentDrawTax,
      rankFourLocked:this.rankFourLocked||bodies.some(c=>c.code===V.palm),
      normalUsed:this.normalUsed, fusion:this.fiendsmithFusion, ameUsed:this.ameUsed, canExtend, taxed,
    });
    const attackFlip = this.attackFrom && this.attackFrom.controller !== state.turnPlayer ? 1 : 0;
    const attackFrom = this.attackFrom
      ? { ...this.attackFrom, controller: this.attackFrom.controller ^ attackFlip }
      : undefined;
    const attackFocus = this.attackTarget
      ? { ...this.attackTarget, controller: this.attackTarget.controller ^ attackFlip }
      : undefined;
    const chanceAttacker = this.chanceAttacker;
    const attacking =
      (this.attacker && bodies.find(c => sameSlot(c, this.attacker!) && c.code === this.attacker!.code)) ??
      (ourTurn && attackFrom ? bodies.find(c => sameSlot(c, attackFrom)) : undefined);
    const palmOpponent = (c: Card) => ourTurn
      ? attacking && sameSlot(c, attacking) && enemies.find(x => attackFocus && sameSlot(x, attackFocus))
      : attackFocus && sameSlot(c, attackFocus) && enemies.find(x => attackFrom && sameSlot(x, attackFrom));
    const utopiaTarget = (attack: number) => enemies.some(c=>face(c)&&!!((c.position??0)&1)&&
      publicBattleAttackValue({code:V.utopia,controller:0,location:4,attack},c,{cards:state.cards})>0 &&
      (attack-(c.attack??0))*damageRatio>=state.lp[1]);
    const utopiaLine = ourTurn && !this.preventsDamage && state.turn>1 && state.phase===4 &&
      has(V.doubleChance,1) && has(V.utopia,64) && utopiaTarget(10000);
    const canStart = spareSetup > 0 || hand.some(c => c.code === R.bonfire || c.code === R.tachyon);
    const guardingBagooska = bodies.some(c => c.code === R.bagooska && live(c) && !!((c.position ?? 0) & 4));
    const opposingTerminals = enemyFace.filter(c => fieldNegate(c) >= 95).length;
    const waitBehindBagooska = guardingBagooska && opposingTerminals >= 2 &&
      spareSetup + materials.length < 2 && !has(HAND_TRAPS.imperm, 2);
    const nodeRevival = (!used(R.node, 1) || context === R.node && hint === 504) &&
      grave.some(c => c.level === 4 && engine.has(c.code) && c.code !== R.node);
    const nodeCanSend = nodeRevival && !this.namedNegation.active(R.node, this.turn) && (
      bodies.some(c => c.code === R.node && live(c)) || has(R.node, 2) && !used(R.node) ||
      plugAvailable && grave.some(c => c.code === R.node)
    );
    const availableTwinsMaterials = bodies.filter(c => (c.level === 4 || c.rank === 4) &&
      (borrowed(c) || !payoffs.has(c.code) || !live(c) || !c.overlays?.length ||
        c.code === R.duo && used(R.duo, 1) && nodeCanSend && c.overlays.length <= 1));
    const spentRankFours = availableTwinsMaterials.filter(c => c.rank === 4 &&
      (c.code === R.duo && used(R.duo, 1) || c.code === R.dugares && used(R.dugares) ||
        c.code === R.bagooska && (!!((c.position ?? 0) & 1) || bodies.length >= 3) ||
        c.code === R.exciton && !c.overlays?.length));
    const twinsToSend = nodeCanSend && bodies.some(c => c.code === R.twins &&
      c.overlays?.length && c.overlays.some(code => code === R.duo || code === R.dugares));
    const spentDuo = bodies.some(c => c.code === R.duo && ((c.overlays?.length ?? 0) === 0 ||
      !live(c) && !crossLive));
    const battleOffers = (p.opcode === 10 ? p.choices ?? [] : [])
      .filter(c => c.label === '攻击' && c.card).map(c => detail(c.card!));
    const futureAttackers = this.otherAttackers.flatMap(selected => {
      const current = bodies.find(c => sameSlot(c, selected) && c.code === selected.code);
      return current && mayAttack(current) ? [current] : [];
    });
    const battleMemo = new Map<string, number>();
    const noDamage = this.preventsDamage;
    const enterBattle = p.opcode === 11 ? p.choices?.find(choice => choice.label === '进入战斗阶段') : undefined;
    const immediateLethal = ourTurn && !!enterBattle && !noDamage &&
      (enemies.length === 0 ? attackTotal>=state.lp[1] :
        enemies.every(face) && followingBattle(preBattleBodies,enemies,enemyReplacement,state.lp[1])>=2000);
    const bagooskaCanHold = enemyFace.filter(c => !((c.type ?? 0) & 0x4000000))
      .some(c => (c.attack ?? 0) >= 2000 || fieldNegate(c) >= 85);
    const exExtender = has(R.ex, 2) && !used(R.ex) && extra.some(xyz);
    const swordExtender = has(R.sword, 2) && !used(R.sword) && [...bodies, ...grave].some(c => engine.has(c.code));
    const nodeExtender = has(R.node, 2) && !used(R.node) && [...bodies, ...grave].some(xyz);
    const duoOffered = !this.drawLocked && !used(R.duo, 1) && !has(R.duo, 4) &&
      p.choices?.some(c => c.label === '特殊召唤' && c.card?.code === R.duo);
    const unusedIceNormal = !normalUsed && has(R.ice, 2) && !used(R.ice, 1) &&
      !this.namedNegation.active(R.ice, this.turn);
    const freeSecondMaterial = materials.length === 1 && (exExtender || swordExtender || nodeExtender) &&
      !taxed('hand');
    const plugExtender = plugAvailable &&
      plugResources.some(c => c.level === 4 && engine.has(c.code));
    const needsNormalSummon = (c: Card) => c.level === 4 &&
      !(c.code === R.ex && exExtender || c.code === R.sword && swordExtender || c.code === R.node && nodeExtender);
    const normalExtender = !normalUsed && hand.some(needsNormalSummon);
    const iceDeckExtender = normalExtender && has(R.ice, 2) && !used(R.ice, 1) &&
      own.some(c => c.location === 1 && c.code !== R.ice && engine.has(c.code));
    const independentBodies = materials.length + [exExtender, swordExtender, nodeExtender, plugExtender, normalExtender]
      .filter(Boolean).length;
    const projectedBodies = independentBodies + [iceDeckExtender,
      nodeRevival && (nodeExtender || bodies.some(c => c.code === R.node && live(c))) && hand.length >= 2].filter(Boolean).length;
    const bodiesWithoutActivation = independentBodies - Number(plugExtender);
    // The opposing Detonator needs a chained activation. Inherent summons can reach the continuous lock first.
    const avoidGivingDetonatorAChain = ourTurn && state.turn > 1 && enemyShotCount > 0 && enemyCrossReady &&
      !defenseLock && !fundedDetonator && !extraDrawTax && !has(R.talents, 2);
    const bagooskaThroughSummons = avoidGivingDetonatorAChain && has(R.bagooska, 64) && bodiesWithoutActivation >= 3;
    const normalEngine = !normalUsed && hand.some(c => engine.has(c.code) && needsNormalSummon(c));
    const engineBodiesWithoutActivation = materials.filter(c => engine.has(c.code)).length +
      [exExtender, swordExtender, nodeExtender, normalEngine].filter(Boolean).length;
    const detonatorThroughSummons = avoidGivingDetonatorAChain && !bagooskaThroughSummons &&
      engineBodiesWithoutActivation >= 2 && has(R.detonator, 64) && (!crossLive || !has(R.detonator, 4));
    const prepareDetonatorUnderBagooska = guardingBagooska && enemyShotCount > 0 && !fundedDetonator &&
      !extraDrawTax && bodiesWithoutActivation >= 2 && has(R.detonator, 64);
    const talentsThreat = enemyFace.some(c => live(c) && fieldNegate(c) >= 90);
    const borrowableMaterial = (c: Card) => face(c) && c.level === 4 && !((c.type ?? 0) & 0x4000);
    const talentsMaterial = !talentsThreat && independentBodies === 1 && enemyFace.some(borrowableMaterial);
    const readyHandTraps = hand.filter(c =>
      ([HAND_TRAPS.ash, HAND_TRAPS.imperm, HAND_TRAPS.maxx, HAND_TRAPS.ogre, R.veiler].some(code => code === c.code) ||
        c.code === DRAW_HAND_TRAPS.droll) && !this.namedNegation.active(c.code, this.turn + 1)).length;
    const drawProhibited = this.drawLocked||this.prosperityUsed;
    const tacticsDraw = !drawProhibited && (projectedBodies < 2 ||
      readyHandTraps <= 1 && hand.filter(c => c.code !== R.talents).length <= 3 && !fundedDetonator);
    const twinsBridge = !extraDrawTax && (spentRankFours.length >= 2 && (nodeCanSend || exExtender || materials.length >= 1) ||
      ourTurn && state.turn > 1 && availableTwinsMaterials.length >= 2 && spentDuo &&
        enemies.length >= 2 && enemies.some(c => (c.attack ?? 0) < 2500));
    const drawEnablesRevival = !this.drawLocked && hand.length === 1 && nodeExtender && nodeRevival;
    const combatPower = (c: Card) => (c.position ?? 0) & 4 ? c.defense ?? 0 : c.attack ?? 0;
    const priorityCombatTarget = (c: Card) => combatPower(c) >= 2400 || fieldNegate(c) >= 90;
    const lethalBoost = !this.preventsDamage && state.phase === 4 && state.turn > 1 &&
      (enemies.length === 0 ? attackTotal < state.lp[1] && attackTotal + biggestAttack >= state.lp[1] :
        !drawEnablesRevival && enemyFace.some(c => {
          const power = combatPower(c);
          return priorityCombatTarget(c) && bodies.some(x => mayAttack(x) && (x.attack ?? 0) < power && (x.attack ?? 0) * 2 > power);
        }));
    const twoLeastPowerful = materials.slice().sort((a, b) => (a.attack ?? 0) - (b.attack ?? 0)).slice(0, 2);
    const battleAfterDugares = preBattleBodies.filter(c => !twoLeastPowerful.includes(c));
    const remainingAttack = battleAfterDugares.reduce((sum, c) => sum + (c.attack ?? 0), 1200);
    const strongestRemaining = Math.max(1200, ...battleAfterDugares.map(c => c.attack ?? 0));
    const dugaresCloses = !this.preventsDamage && state.phase === 4 && state.turn > 1 && materials.length >= 2 &&
      (enemies.length === 0 && remainingAttack + strongestRemaining >= state.lp[1] ||
        enemies.length === 1 && !enemyCrossReady && enemyFace.some(c => {
          const power = combatPower(c);
          return priorityCombatTarget(c) && strongestRemaining < power && strongestRemaining * 2 > power;
        }));
    const establishedOpening = state.turn === 1 && crossLive && fundedDetonator &&
      has(R.duo, 4) && !opponentDrawTax;
    const spareBodiesInHand = new Set(hand.filter(c => engine.has(c.code) && !used(c.code) &&
      (c.code !== R.ice || has(R.sword, 1))).map(c => c.code)).size;
    const protectOpeningHand = establishedOpening && (!has(R.photon, 64) ||
      materials.length + spareBodiesInHand < 2);
    const canCompleteRankFour = materials.length === 1 && !extraDrawTax && !defenseLock && !fundedDetonator &&
      extra.some(c => c.rank === 4 && xyz(c) && (!crossLive || !has(c.code, 4)));
    const wipeSwing = (source?: Card) => {
      const opposing = enemy.filter(c => c.location === 4 || c.location === 8)
        .reduce((sum, c) => sum + Math.max(0, remove(c, 'destroy', false) - 15), 0);
      const ownAtRisk = own.filter(c => (!source || !sameSlot(c, source)) && (c.location === 4 || c.location === 8));
      const protectedByReplacement = (c: Card) => ownReplacementAvailable && c.location === 4 && face(c) && xyz(c);
      const cost = ownAtRisk.reduce((sum, c) => {
        if (protectedByReplacement(c)) return sum;
        return sum + (payoffs.has(c.code) ? c.overlays?.length ? 100 : 48 : c.code === R.cross ? 76 : 32);
      }, 0);
      // A single detach can protect every eligible Xyz hit by the same wipe.
      const opposingDetach = enemyReplacement && enemyFace.some(xyz) ? 18 : 0;
      const ownDetach = ownAtRisk.some(protectedByReplacement) ? 18 : 0;
      return opposing + opposingDetach - cost - ownDetach;
    };
    const grip = (c: Card) => {
      if (c.code === R.ice && !this.normalUsed) return 120;
      if (c.code === R.ex || c.code === R.sword) return 95;
      if (c.code === R.node) return 65;
      if (c.code === R.cross || c.code === R.plug) return 88;
      if (c.code === R.tachyon || c.code === R.bonfire || c.code === R.talents) return 60;
      if (c.code === HAND_TRAPS.maxx || c.code === HAND_TRAPS.imperm || c.code === HAND_TRAPS.ash) return 84;
      if (c.code === NAMED_COUNTERS.called || c.code === NAMED_COUNTERS.crossout) return 73;
      return c.code === R.veiler || c.code === HAND_TRAPS.ogre ? 57 : 26;
    };
    const handCost = (c: Card) => {
      if (c.location === 4 && c.code === R.twins && twinsToSend) return 290;
      if (c.location === 4 && c.code === R.duo && !c.overlays?.length && used(R.duo, 1)) return 47;
      if (c.location === 4) return -120 - (c.attack ?? 0) / 100;
      if (c.location === 2 && engine.has(c.code) && used(c.code) &&
        (this.normalUsed || used(c.code, 1))) return 109;
      return 110 - grip(c) + (hand.filter(x => x.code === c.code).length > 1 ? 45 : 0);
    };
    const search = (c: Card, source?: number) => {
      const missing = !has(c.code, 2) && !has(c.code, 4);
      if (engine.has(c.code) && this.namedNegation.active(c.code, this.turn) &&
          p.cards?.some(x => engine.has(x.code) && !this.namedNegation.active(x.code, this.turn))) return 46;
      if (c.code === R.ice && (source === R.bonfire || source === R.tachyon) &&
          handOnlyDrawTax && !normalUsed && missing && materials.length === 0) return 194;
      if (c.code === R.ex && !has(R.ex, 2) && !used(R.ex) &&
        (source === R.bonfire || source === R.tachyon) &&
        (unusedIceNormal || has(R.node, 2) && !used(R.node) || enemyShotCount > 0 || defenseLock ||
          !normalUsed && extra.some(xyz) && hand.some(x => x.level === 4 && !engine.has(x.code)))) return 184;
      if (c.code === R.cross) {
        const funded = funding > 0 || materials.length > 0 || spareSetup > 0 ||
          p.selected?.some(x => engine.has(x.code));
        return !crossLive && !has(R.cross, 2) ? (funded ? 175 : 108) : 38;
      }
      if (c.code === R.plug) return !has(R.plug, 2) && !has(R.plug, 8) && (funding > 0 || grave.length > 0) ? 99 : 39;
      if (c.code === R.ice) {
        if (!this.normalUsed && !has(R.ice, 2) && (has(R.sword, 1) || has(R.ex, 1))) return 167;
        return !used(R.ice) && !has(R.ice, 2) && hand.some(x => handCost(x) >= 45) ? 122 : missing ? 87 : 42;
      }
      if (c.code === R.ex) return !has(R.ex, 2) && (!used(R.ex) || !this.normalUsed) ?
        (!used(R.ex, 1) ? 156 : 126) : missing && !used(R.ex) ? 81 : 64;
      if (c.code === R.sword) return !has(R.sword, 2) && (!used(R.sword) || !this.normalUsed) ?
        (!used(R.sword, 1) ? source === R.ex && !unusedIceNormal && !normalUsed &&
          !taxed('deck') && !taxed('hand') && has(R.ice, 1) ? 181 : 149 : 124) : missing && !used(R.sword) ? 78 : 61;
      if (c.code === R.node) return missing && !used(R.node) &&
        (funding > 0 || source === R.duo || grave.some(x => xyz(x))) ?
        (materials.length === 1 && (this.normalUsed || !has(R.ice, 2)) ? 166 : 137) : 53;
      return grip(c);
    };
    const chooseDuoSearch = () => {
      if (context !== R.duo || hint !== 506 || !p.cards?.every(c => c.location === 1)) return;
      const offered = new Map(p.cards?.map(c => [c.code, c]) ?? []);
      const options = [...offered.keys()];
      const selected = (p.selected ?? []).map(c => c.code);
      const deck = own.filter(c => c.location === 1).map(c => c.code);
      const inHand = hand.map(c => c.code);
      const pairScore = (cards: number[]) => {
        const wantsCross = cards.includes(R.cross) && !crossLive && !has(R.cross, 2);
        const wantPlug = cards.includes(R.plug) && !has(R.plug, 2) && !has(R.plug, 8);
        const potential = reachesDetonator({
          hand: [...inHand, ...cards],
          deck: deck.filter((code, index) => !cards.includes(code) || deck.indexOf(code) !== index),
          grave: own.filter(c => (c.location === 16 || c.location === 32 && face(c)) && engine.has(c.code)).map(c => c.code),
          levelFours: materials.filter(c => engine.has(c.code)).length,
          zones: Math.max(0, 5 - field.filter(c => (c.sequence ?? 0) < 5).length),
          normal: !normalUsed,
          xyzAvailable: [...bodies, ...grave].some(xyz),
          ryzealAvailable: [...bodies, ...grave].some(c => engine.has(c.code) || payoffs.has(c.code)),
          discard: hand.filter(c => !engine.has(c.code) && c.code !== R.cross && c.code !== R.plug).length,
          specialUsed: [...engine].filter(code => used(code)),
          effectsUsed: [...engine].filter(code => used(code, 1) || this.namedNegation.active(code, this.turn)),
          canSearch: !this.drawLocked && bodies.every(c => c.level === 4 || c.rank === 4),
          canSendExtra: extra.some(xyz),
          nodeReady: nodeRevival && bodies.some(c => c.code === R.node && live(c)),
        });
        const fundedCross = wantsCross && (fundedDetonator || funding > 0 || potential);
        return (potential && !fundedDetonator ? 420 : 0) + (fundedCross ? 205 : wantsCross ? 25 : 0) +
          (wantPlug && plugResources.some(c => engine.has(c.code) || revivableRankFour(c)) ? 105 : 0) +
          cards.reduce((sum, code) => sum + search(offered.get(code) ?? { code, location: 1, controller: 0 }, R.duo), 0);
      };
      const groups = selected.length || options.length === 1 ? options.map(code => [code]) :
        options.flatMap((code, index) => options.slice(index + 1).map(other => [code, other]));
      const top = groups.map(group => ({ group, score: pairScore([...selected, ...group]) }))
        .sort((a, b) => b.score - a.score)[0];
      const indices = top?.group.slice(0, p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1))
        .map(code => p.cards!.findIndex(c => c.code === code));
      if (indices?.length) return indices;
    };
    const overlayCost = (c: Card, actor?: number) => {
      const host = bodies.find(x => x.sequence === c.sequence && x.controller === c.controller);
      const count = host?.overlays?.length ?? 0;
      const graveTrigger = (c.code === R.aggregator && enemy.some(x => fieldNegate(x) >= 85) && !used(R.aggregator, 2)) ||
        (c.code === R.twins && grave.some(x => x.level === 4 || xyz(x)) && !used(R.twins, 1));
      const preserve = host?.code === R.detonator && actor !== R.detonator;
      return (graveTrigger ? 180 : 0) + count * 18 - (preserve ? (count <= 2 ? 92 : 52) : 0) +
        (c.code === R.ice && !this.normalUsed ? -5 : 0);
    };
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn, phase: state.phase, opcode: p.opcode, hint, source: context,
        candidates: p.cards ?? p.choices, answer, reason,
        hand: hand.map(c => c.code), field: field.map(c => c.code), grave: grave.map(c => c.code),
      });
      return { answer, reason };
    };
    const choose = (o: Choice, reason: string) => {
      if (o.card) {
        this.awaitingAttackTarget = false;
        if (o.card.code === R.detonator && !crossLive && effectIndex(o.card.code, o.card.description) === 1 && resetDetonator(detail(o.card)))
          this.selfDestruction = o.card.sequence;
        this.active = o.card;
        if (o.label === '攻击') {
          this.awaitingAttackTarget = true;
          this.hint = 0;
          const attacker = detail(o.card);
          this.attacker = attacker;
          this.attackTarget = undefined;
          this.otherAttackers = battleOffers.filter(c => !sameSlot(c, attacker));
        }
        if (o.label === '通常召唤' || o.label === '覆盖怪兽') this.normalUsed = true;
        if (o.label === '特殊召唤' && o.card.location === 2 && engine.has(o.card.code))
          this.used.add(o.card.code + ':0');
        if (o.label === '特殊召唤' && o.card.location === 2 && (engine.has(o.card.code)||o.card.code===V.star))
          this.rankFourLocked = true;
        if (o.label === '发动' || o.label === '连锁发动') {
          this.protectionCode = counterTarget(o.card);
          const revival = calledRevivalTargetInstance(o.card,frame);
          this.calledInstance = revival && revival.code===this.protectionCode ? revival : undefined;
        }
      }
      return emit({ value: o.value }, reason);
    };

    const activation = (native: Card): number => {
      const card = detail(native);
      const code = card.code;
      const effect = effectIndex(code, native.description);
      if (((card.status ?? 0) & 1) || this.namedNegation.active(code, this.turn)) return -1;
      if (card.location === 8 && (card.sequence ?? 5) < 5 && impermColumns.has(card.sequence ?? -1)) return -1;
      if (card.location === 2 && impermColumns.size > 0 &&
          ((((card.type ?? 0) & 6) !== 0 && !((card.type ?? 0) & 0x80000)) ||
            [R.bonfire, R.tachyon, R.plug, R.talents, R.desires, R.prosperity, R.eclipse, R.slayer,
              NAMED_COUNTERS.called, NAMED_COUNTERS.crossout, HAND_TRAPS.imperm, CONTROL_TRAPS.strike,
              V.hole, V.prayers, V.ritual, V.doubleChance].includes(code as never)) &&
          ![0, 1, 2, 3, 4].some(seq => !impermColumns.has(seq) && !own.some(x => x.location === 8 && x.sequence === seq)))
        return -1;
      if (code===V.utopiaDouble) return utopiaLine ? 246 : -1;
      if (code===V.utopia) {
        const foe = enemies.find(c=>attackFocus&&sameSlot(c,attackFocus));
        return effect===0&&ourTurn&&attacking?.code===V.utopia&&
          (has(V.doubleChance,2)||has(V.doubleChance,8))&&foe&&
          publicBattleAttackValue({...attacking,attack:(attacking.attack??0)*2},foe,{cards:state.cards})>0&&
          ((attacking.attack??0)*2-battlePower(foe))*damageRatio>=state.lp[1]&&
          ((attacking.attack??0)-battlePower(foe))*damageRatio<state.lp[1]?247:-1;
      }
      if (code===V.doubleChance) return ourTurn && attacking?.code===V.utopia ? 248 : -1;
      if (code===V.palm&&card.location===4) {
        const foe=palmOpponent(card);
        if (foe) {
          if (!ourTurn&&!((card.position??0)&1)) return -1;
          const current=(card.attack??0)-battlePower(foe);
          const boost=variant.boost(card);
          const reflects=battleImmune(card,foe);
          if (reflects||current+boost<=0||
              current>0&&(current*damageRatio>=state.lp[1]||!((foe.position??0)&1))) return -1;
        }
      }
      if (code===CONTROL_TRAPS.strike) return controlTrapScore(card,frame,payoffs,recoveryEffects,0,
        this.pendingSummon&&detail(this.pendingSummon))??-1;
      if (code===R.eclipse) return immediateLethal?-1:boardSpellScore(card,frame,{
        drawLocked:this.drawLocked,drawProhibited:this.prosperityUsed,ownValue:x=>payoffs.has(x.code)?130:40,
      })??-1;
      if (code===R.slayer) return ourTurn&&!immediateLethal&&enemyFace.some(x=>
        remove(x,'return')>=70&&extra.some(m=>(m.type??0)&(x.type??0)&0x5802040))?231:-1;
      if (code===R.prosperity) return ourTurn&&!immediateLethal&&!this.mainPhaseDraw&&!drawProhibited&&
        prosperityCosts().length>=3&&(!canStart||enemyFace.some(x=>fieldNegate(x)>=90))?184:-1;
      if (isDrawTax(code) && (this.drawLocked || chain.some(e=>e.owner===0&&!e.disabled&&e.card===code))) return -1;
      if (code===DRAW_HAND_TRAPS.droll&&state.phase===512) return -1;
      if (code===DRAW_HAND_TRAPS.nyalus&&state.phase>=256&&
        !chain.some(e=>e.owner===1&&!e.disabled&&(publicEffectRevivesFromGrave(e)||e.location===32&&publicEffectSpecialSummons(e)))) return -1;
      const extraLocked=this.rankFourLocked||has(V.palm,4);
      if (extraLocked&&((code===FIENDSMITH.engraver&&card.location===2)||
          (code===FIENDSMITH.tract&&[2,8].includes(card.location)))&&
          !has(FIENDSMITH.requiem,4)&&!has(FIENDSMITH.sequence,4)) return -1;
      const variantScore = variant.activation(card);
      if (variantScore !== undefined) return variantScore;
      const graveScore=graveInterruptionScore(card,frame,ourTurn&&!taxed('hand')&&(!fundedDetonator||state.turn>1));
      if(graveScore!==undefined)return graveScore;
      if ((bagooskaThroughSummons || detonatorThroughSummons) && (!enemyLink || enemyLink.card === R.detonator) &&
          (engine.has(code) || code === R.aggregator || code === R.bonfire || code === R.tachyon)) return -1;
      if (defenseLock && card.location === 4 && !!((card.position ?? 0) & 4) &&
          !(code === R.ex && aggregatorOffered && aggregatorCanClearLock)) return -1;
      const namedTarget = counterTarget(card);
      if (namedTarget) {
        const ashOffered = !this.namedNegation.active(HAND_TRAPS.ash, this.turn) &&
          !!p.choices?.some(c => c.card?.code === HAND_TRAPS.ash && c.label === '连锁发动');
        return namedDrawCounterPriority(card, namedTarget, frame, ashOffered,
          ourTurn && openingCards === 1 && materials.length < 2 && !fundedDetonator);
      }
      const drawTrap = drawHandTrapScore(card, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownDrawTax && (this.cardsDrawnAfterTax < 2 || hand.length <= 5),
        opponentDrawTaxActive: opponentDrawTax &&
          (this.opponentDrawTaxes.has(HAND_TRAPS.maxx) || this.opponentDrawTaxes.size >= 2 && fundedDetonator),
        canContinueWithoutSearch: fundedDetonator || materials.filter(c => engine.has(c.code)).length >= 2,
      });
      if (drawTrap !== undefined) {
        const otherTax = this.ownDrawTax || chain.some(e => e.owner === 0 && !e.disabled && isDrawTax(e.card));
        if (!ourTurn && otherTax && last?.owner !== 1) {
          if (code === DRAW_HAND_TRAPS.nyalus && !enemy.some(c => c.location === 16 &&
            (c.code === R.twins || c.code === R.node || payoffs.has(c.code)))) return -1;
          if (code === DRAW_HAND_TRAPS.purulia && !enemies.length && spareSetup <= 1) return -1;
          if (code === DRAW_HAND_TRAPS.fuwalos && chain.some(e => e.owner === 0 && !e.disabled && e.card === code))
            return -1;
        }
        return drawTrap;
      }
      const shared = standardHandTrapScore(card, frame, {
        stopDraw, protectBoard: detonators.length > 0, preserveLightRoute: false,
        priorityFieldTargets: payoffs, opponentNormalUsed: this.opponentNormalUsed,
        breakingBoard: ourTurn && spareSetup > 0,
      });
      if (shared !== undefined) {
        if (enemyLink === undefined && last?.owner === 1 && code !== HAND_TRAPS.maxx &&
          !(code === HAND_TRAPS.imperm && ourTurn && enemyFace.some(c => fieldNegate(c) >= 105))) return -1;
        if (code === HAND_TRAPS.ash && enemyLink && isDrawTax(enemyLink.card) && !relevantDrawTax(enemyLink.card))
          return -1;
        // An Impermanence from hand can still turn off an established monster during our own push.
        if (code === HAND_TRAPS.imperm && !ourTurn && !field.length && card.location === 2 &&
          enemyLink?.card === R.detonator && enemyLink.effect === 0 && canStart) return -1;
        if (code === HAND_TRAPS.imperm && activeWipe && shared > 0) return 232;
        if (code === HAND_TRAPS.ash && enemyLink && crossLive && funding > 0 &&
            enemyLink.card === HAND_TRAPS.maxx && lookout(enemyLink) < 100) return 174;
        return shared;
      }
      if (code === R.veiler) return enemyLink?.location === 4 && enemyFace.some(c => c.code === enemyLink.card &&
        c.sequence === enemyLink.sequence && fieldNegate(c) >= 110) ?
        (activeWipe ? 228 : !ourTurn ? 207 : 188) : -1;
      if (code === NAMED_COUNTERS.called) return enemyLink && calledEffectTarget(card, frame) !== undefined ? 205 : -1;
      if (code === NAMED_COUNTERS.crossout) return -1;
      if (code === R.ice) return canExtend || !taxed('deck') ? 163 : -1;
      if (code === R.ex) return this.drawLocked ? -1 : orderExFirst ? 253 : 163;
      if (code === R.sword) return this.drawLocked ? -1 : 163;
      if (code === R.node) {
        if (ourTurn && twinsToSend) return 211;
        return ourTurn && canExtend && !protectOpeningHand && nodeRevival && materials.length < 2 &&
          [...hand, ...field].some(c => handCost(c) >= (canCompleteRankFour ? 26 : 40)) ? 131 : -1;
      }
      if (code === R.detonator) {
        if (effect !== 1) return 171;
        if (resetDetonator(card) && !crossLive) return 211;
        const best = Math.max(0, ...enemy.map(destroy));
        const count = card.overlays?.length ?? 0;
        if (activeWipe && !removalStopsWipe) return -1;
        const threatened = chain.some(link => link.owner === 1 && !link.disabled &&
          (publicEffectOnlyNegatesFieldTargets(link) || publicEffectThreatensFieldTarget(link) ||
            link.card === R.aggregator || link.card === R.veiler) &&
          link.targets?.some(t => sameSlot(t, card)));
        if (count > 0 && threatened && best >= 65) {
          if (ownCrossAvailable && count <= 2 && !materialBreak && enemyLink?.location === 16 &&
              lookout(enemyLink) >= crossThreshold) return -1;
          return 209;
        }
        if (ourTurn && state.turn > 1 && count >= 2 && best >= 95 && !enemyLink &&
            (!enemyCrossReady || !last) && !immediateLethal) return 181;
        if (count > 0 && best >= 150 && materialBreak) return count >= 2 ? 216 : 189;
        if (count >= 2 && best >= 150 && removalStopsWipe) return 216;
        const battleRisk = state.phase >= 8 && state.phase <= 128 && enemyFace.some(c => (c.attack ?? 0) >= (card.attack ?? 3000));
        const breakSetup = !ourTurn && opposingMaterials > 0 && count >= 2 &&
          enemyLink?.location === 4 && lookout(enemyLink) >= 80;
        return enemyLink && count > 0 && (best >= (count > 1 ? 80 : 94) ||
          (breakSetup || opposingMaterials >= 2) && best >= 65 ||
          battleRisk && best >= 55) ? 176 : -1;
      }
      if (code === R.duo) {
        if (effect !== 1) return 171;
        const keepDefense = detonators.length && funding <= 2 && !has(R.plug, 2) && !has(R.plug, 8);
        return !this.drawLocked && !immediateLethal && (!keepDefense || spareSetup === 0 && !crossLive) ? 153 : -1;
      }
      if (code === R.cross) {
        if (effect === 1) {
          const resources = grave.filter(x => engine.has(x.code) || payoffs.has(x.code));
          return !this.drawLocked && resources.length >= 2 &&
            (!has(R.plug, 2) || resources.length > 2 || materials.length >= 2) ? 94 : -1;
        }
        return funding > 0 && bodies.some(c => payoffs.has(c.code) && c.overlays?.length) ? 211 :
          materials.length >= 2 ? 149 : -1;
      }
      if (code === R.plug) {
        if (immediateLethal) return -1;
        const revivalPayoff = plugResources.some(c => revivableRankFour(c) &&
          (c.code === R.detonator && !fundedDetonator || c.code === R.duo && !has(R.duo, 4)));
        const revivalStarter = !this.drawLocked && plugResources.some(c =>
          (c.code === R.ex || c.code === R.sword) && !used(c.code, 1) &&
          !this.namedNegation.active(c.code, this.turn));
        if (!ourTurn) return (revivalPayoff && (state.phase === 512 || !detonators.length)) ||
          state.phase === 512 && revivalStarter && bodies.length === 0 ||
          state.phase >= 8 && state.phase < 256 && bodies.length === 0 && opposingAttack >= state.lp[0] ? 141 : -1;
        const canUseBeforeBattle = !bodies.some(c => c.level === 4 && (c.position ?? 0) & 1) ||
          materials.length === 1 && state.lp[1] > attackTotal;
        if (twinsToSend && nodeCanSend && !has(R.node, 2) && !has(R.node, 4) && has(R.node, 16)) return 184;
        return canExtend && (state.phase >= 256 || canUseBeforeBattle) &&
          (materials.length === 1 || revivalPayoff || revivalStarter && !defenseLock ||
            funding > 0 && !detonators.length) ? 137 : -1;
      }
      if (code === R.aggregator) {
        if (orderExFirst && exOffered && !this.drawLocked && !exOnChain) return 157;
        if (enemy.some(c => fieldNegate(c) >= 75)) return enemyShotCount > 0 || defenseLock ? 249 : 172;
        return exOnChain && safeAggregatorTargets.length > 0 ? 170 : -1;
      }
      if (code === R.tachyon || code === R.bonfire) {
        if (this.drawLocked || immediateLethal) return -1;
        if (handOnlyDrawTax && !normalUsed && !has(R.ice, 2) && has(R.ice, 1) && !materials.length &&
            !this.namedNegation.active(R.ice, this.turn)) return 188;
        const splitStart = unusedIceNormal && spareSetup === 1 && !used(R.ex) && has(R.ex, 1) &&
          !materials.length && (code === R.bonfire || hand.some(c => c.code !== R.tachyon && handCost(c) >= 55));
        if (splitStart && !taxed('hand')) return 181;
        return code === R.tachyon && spareSetup >= 2 ? 83 : code === R.bonfire ? 156 : 136;
      }
      if (code === R.desires) {
        const remainingAfterDraw = own.filter(c => c.location === 1).length - 12;
        const mustDraw = !bodies.length && opposingAttack >= state.lp[0];
        if (drawProhibited || immediateLethal || remainingAfterDraw < 3 ||
            state.turn > 3 && remainingAfterDraw < 8 && !mustDraw) return -1;
        return !canStart && materials.length < 2 && !bodies.some(c => c.code === R.duo && !used(R.duo, 1)) ? 150 :
          fundedDetonator && spareSetup === 0 ? 123 : 80;
      }
      if (code === R.talents) {
        if (immediateLethal) return -1;
        if (talentsThreat || talentsMaterial) return 226;
        if (tacticsDraw || this.drawLocked && !fundedDetonator) return 177;
        return 112;
      }
      if (code === R.twins) return card.location === 16 ? canExtend || !taxed('grave') ? 158 : -1 :
        ourTurn && (card.overlays?.some(x => x === R.duo || x === R.dugares) && exExtender ||
          state.turn > 1 && enemyFace.filter(c => (c.attack ?? 0) < (card.attack ?? 0)).length >= 2) ? 152 : -1;
      if (code === R.tornado) return enemy.some(c => c.location === 8 && remove(c, 'destroy') >= (ourTurn ? 45 : 75)) ? 127 : -1;
      if (code === R.donner) return effect === 0 && enemyFace.some(c => remove(c, 'destroy') >= 75 ||
        c.code === R.bagooska && live(c) && !!((c.position ?? 0) & 4)) ? 179 : -1;
      if (code === R.dweller) return !enemyLink &&
        (!ourTurn && state.phase <= 4 || ourTurn && (card.overlays?.length ?? 0) >= 2 && gravePressure >= 150) &&
        (gravePressure >= 150 || enemy.some(c => c.location === 16 && publicGraveRemovalValue(c) >= 85)) ? 171 : -1;
      if (code === R.exciton) return !immediateLethal && wipeSwing(card) >= (ourTurn ? 53 : 33) ? 192 : -1;
      if (code === R.photon) return effect !== 1 ? 148 : -1;
      if (code === R.dugares) return !immediateLethal && (lethalBoost || !drawProhibited ||
        grave.some(c => revivableRankFour(c) || c.level === 4 && engine.has(c.code))) ? 174 : -1;
      if (code === R.masquerade) return state.phase === 8 && enemyLink ? 144 : -1;
      return -1;
    };

    const summon = (c: Card, normal: boolean) => {
      if (waitBehindBagooska) return -1;
      if (normal && ((c.level??0)>=5 || GENERIC_HANDTRAPS.has(c.code))) return -1;
      if (!normal && c.location===64 && (this.rankFourLocked||has(V.palm,4)) &&
          (c.rank===undefined ? Object.values(FIENDSMITH).some(x=>x===c.code)&&c.code!==FIENDSMITH.caesar :
            c.rank!==4 || ((c.type??0)!==0&&!xyz(c)))) return -1;
      if (!normal && c.location===64 && c.code===V.utopiaDouble)
        return utopiaLine&&!extraDrawTax&&!defenseLock?245:-1;
      const variantScore = normal ? variant.normal(detail(c)) : variant.special(detail(c));
      if (variantScore !== undefined) return variantScore;
      if (normal) {
        if (protectOpeningHand) return -1;
        if (state.turn === 1 && opponentDrawTax && !canExtend && fundedDetonator && materials.length === 0)
          return -1;
        if (c.code === R.ice) return !extraDrawTax && (duoOffered || freeSecondMaterial) && unusedIceNormal ? 112 :
          opponentDrawTax ? 159 : 146;
        if (c.code === R.ex) return spareSetup > 1 && extra.some(x => xyz(x)) ? 111 : 118;
        if (c.code === R.sword) return 125;
        if (c.code === R.node) return materials.length > 0 || grave.some(x => engine.has(x.code)) ? 109 : -1;
        if (!enemies.length && state.turn > 1 && state.phase < 256 && (c.level ?? 0) <= 4 &&
            !this.rankFourAttacks && (c.attack ?? 0)*damageRatio + attackTotal >= state.lp[1]) return 158;
        return detail(c).level === 4 && materials.length === 1 ? 105 : -1;
      }
      if (immediateLethal) return -1;
      if (c.location === 2) {
        if (protectOpeningHand) return -1;
        const canMakeSecondRank = materials.length === 3 && !extraDrawTax &&
          (!fundedDetonator || !!(p.choices?.some(x => x.card?.code === R.dugares && x.label === '特殊召唤')));
        if (taxed('hand') && !canExtend || materials.length >= 3 && !canMakeSecondRank ||
            extraDrawTax && materials.length >= 2) return -1;
        if (c.code === R.ex) return !used(R.ex, 1) ? (enemy.some(x => fieldNegate(x) >= 98) ? 183 :
          has(R.ice, 2) && !this.normalUsed && spareSetup >= 2 ? 160 : 144) : 124;
        if (c.code === R.sword) return !used(R.sword, 1) ? (opponentDrawTax ? 148 : 166) : 143;
        if (c.code === R.ice) return materialCostAvailable(canCompleteRankFour ? 26 : 45) &&
          (this.normalUsed || !has(R.sword, 1)) ? 118 : -1;
        if (c.code === R.node) return twinsToSend ? 202 : materials.length === 1 ||
          !used(R.node, 1) && grave.some(x => engine.has(x.code) || payoffs.has(x.code)) && hand.length > 1 ? 117 : -1;
        return -1;
      }
      if (c.location !== 64) return -1;
      const detAvailable = p.choices?.some(x => x.label === '特殊召唤' && x.card?.code === R.detonator);
      const duoAvailable = duoOffered;
      const competing = enemyFace.some(x => live(x) && remove(x, 'banish') >= 96) ||
        enemy.some(x => x.location === 8 && live(x) && remove(x, 'destroy') >= 96);
      const spareMaterials = materials.length >= 3 || hand.some(x => engine.has(x.code)) && materials.length >= 2;
      if (c.code === R.donner && ourTurn && state.turn > 1 && !enemyCrossReady && !extraDrawTax) {
        const clearLock = enemyFace.some(c => c.code === R.bagooska && live(c) && !!((c.position ?? 0) & 4));
        if (clearLock && (canStart || materials.length >= 3)) return 194;
        if (!enemyShotCount && !detAvailable && !duoAvailable && exExtender &&
          enemyFace.some(c => remove(c, 'destroy') >= 95)) return 144;
      }
      if (c.code === R.exciton && ourTurn && !immediateLethal && enemies.length > 0 &&
        wipeSwing() + Math.min(materials.length, 2) * 32 >= 118)
        return 171;
      if (c.code === R.tornado && enemyCrossReady && !defenseLock &&
        (projectedBodies >= 3 || enemyShotCount === 0)) return 177;
      if (c.code === R.detonator) {
        if (fundedDetonator) return !extraDrawTax && ownShotCount <= 2 && !defenseLock &&
          (used(R.duo, 1) || state.turn > 1 && enemyShotCount > 0) &&
          materials.filter(c => engine.has(c.code)).length >= 2 ? 147 : -1;
        if (state.turn === 1 && extraDrawTax && materials.length === 2) return 173;
        if (detonatorThroughSummons) return 202;
        if (prepareDetonatorUnderBagooska) return 180;
        if (enemyShotCount > 0 && materials.length === 2 && !defenseLock) return 168;
        if (state.turn === 1 && materials.length === 2 && !extraDrawTax && !crossLive &&
            (unusedIceNormal || nodeRevival && nodeExtender || exExtender || swordExtender)) return 107;
        return this.drawLocked || extraDrawTax || competing && !spareMaterials ||
          has(R.duo, 4) || used(R.duo, 1) ? 158 : 130;
      }
      if (c.code === R.duo) {
        if (has(R.duo, 4) || used(R.duo, 1)) return -1;
        if (!this.drawLocked && !extraDrawTax) {
          if (state.turn === 1 && materials.length === 2 && exExtender && !taxed('hand') && !funding) return 138;
          return opponentDrawTax || detAvailable && enemyShotCount > 0 ? 143 : 175;
        }
        return extraDrawTax && !detAvailable && !fundedDetonator ? 127 : -1;
      }
      if (c.code === R.bagooska) {
        if (has(R.bagooska, 4)) return -1;
        if (bagooskaThroughSummons) return 202;
        if (fundedDetonator) return state.turn === 1 && crossLive && ownShotCount >= 2 &&
          !extraDrawTax && hand.length <= 3 && materials.length >= 2 ? 135 : -1;
        if (state.turn === 1 && this.drawLocked && !crossLive && !has(R.cross, 2) &&
            materialCostAvailable() && projectedBodies < 4) return 168;
        if (!enemies.length && extraDrawTax) return detAvailable ? 109 : 165;
        if (bagooskaCanHold && (!detAvailable && !duoAvailable || opposingAttack >= state.lp[0])) return 156;
        if (bagooskaCanHold && opponentDrawTax && !detAvailable) return 151;
        if (this.drawLocked && !detAvailable) return 136;
        return state.turn === 1 && materials.filter(x => engine.has(x.code)).length < 2 ? 131 : -1;
      }
      if (extraDrawTax && (fundedDetonator || bodies.some(x => x.code === R.bagooska))) return -1;
      if (c.code === R.tornado && enemy.some(x => x.location === 8 && remove(x, 'destroy') >= 75)) return 135;
      if (c.code === R.dweller && fundedDetonator && gravePressure >= 150) return 166;
      if (c.code === R.dweller && detonators.length && gravePressure >= 150) return 104;
      if (c.code === R.twins && twinsBridge) return spentRankFours.length >= 2 && nodeCanSend ? 184 :
        spentRankFours.length >= 2 ? 150 : 121;
      if (c.code === R.twins && !extraDrawTax && availableTwinsMaterials.length >= 2 &&
        availableTwinsMaterials.some(c => c.rank === 4 && borrowed(c)))
        return state.phase === 256 || this.preventsDamage || !preBattleBodies.some(borrowed) ? 179 : -1;
      if (c.code === R.photon && detonators.length && (state.turn === 1 || crossLive) && materials.length >= 2) return 112;
      if (c.code === R.dugares && !detonators.length && grave.some(c => c.code === R.detonator)) return 155;
      if (c.code === R.dugares && dugaresCloses && !defenseLock && (!duoAvailable || !enemies.length)) return 188;
      if (c.code === R.dugares && !drawProhibited && !extraDrawTax && used(R.duo, 1) &&
        (projectedBodies >= 4 && !fundedDetonator || materials.length >= 2 && fundedDetonator && hand.length <= 3)) return 163;
      if (c.code === R.dugares && !drawProhibited && !fundedDetonator && spareSetup === 0 && !opponentDrawTax) return 116;
      return -1;
    };

    function materialCostAvailable(minimum = 45) {
      return hand.some(c => c.code !== R.ice && handCost(c) >= minimum);
    }

    if ([10, 11, 16].includes(p.opcode)) {
      if (immediateLethal && enterBattle) return emit({ value: enterBattle.value }, 'finish with the available attacks');
      const ranked = (p.choices ?? []).filter((o): o is Choice & { card: Card } => !!o.card).map(o => {
        const c = detail(o.card);
        let score = -1;
        if (o.label === '发动' || o.label === '连锁发动') score = activation({...o.card,description:o.descriptionId??o.card.description});
        if (o.label === '通常召唤') score = summon(c, true);
        if (o.label === '特殊召唤') score = summon(c, false);
        if (o.label === '覆盖怪兽' && enemies.length > 0 && (!field.length || field.every(borrowed)) &&
          ((c.defense ?? 0) >= 1600 || !canStart && state.lp[0] <= 3000 || opposingAttack >= state.lp[0]))
          score = 11 + (c.defense ?? 0) / 100;
        if (o.label === '覆盖魔法／陷阱') {
          if ([V.hole,V.holeutea,V.nightmare,V.gravedigger,V.shade].includes(c.code as never)) score = 35;
          const traps = [HAND_TRAPS.imperm, NAMED_COUNTERS.called, NAMED_COUNTERS.crossout, CONTROL_TRAPS.strike];
          if (traps.some(code => code === c.code) || c.code === R.plug &&
              (funding > 0 || grave.some(x => engine.has(x.code)) || bodies.some(x => engine.has(x.code))))
            score = 26;
          if (preserveEmptyField && (traps.some(code => code === c.code) || c.code === R.plug)) score = -1;
        }
        if (o.label === '改变表示形式') {
          if (c.code === R.bagooska) {
            const turnOff = ourTurn && state.turn > 1 && !opponentDrawTax && !waitBehindBagooska &&
              !prepareDetonatorUnderBagooska &&
              (canStart && (spareSetup >= 2 || materials.length >= 1 || !this.normalUsed && has(R.ice, 2)) ||
                enemies.every(x => (x.attack ?? 0) < (c.attack ?? 0)));
            if (turnOff && !!((c.position ?? 0) & 4)) score = 207;
            if (!turnOff && !!((c.position ?? 0) & 1) && !fundedDetonator) score = 154;
          }
          else if (((c.position ?? 0) & 4) && c.code !== R.bagooska && state.turn > 1 &&
            (c.attack ?? 0) > 0 && (enemies.length === 0 || enemies.some(x => battle(c, x) > 0))) score = 35;
        }
        if (o.label === '攻击' && (!this.rankFourAttacks || c.rank===4)) {
          const rest = battleOffers.filter(x => !sameSlot(x, c));
          score = Math.max(o.card.direct&&!cannotDirect(c)&&!noDamage?(c.attack??0)*damageRatio:-1,
            ...enemies.map(x=>strike(c,x,rest,enemies,enemyReplacement,state.lp[1])));
        }
        return { o, score };
      }).sort((a, b) => b.score - a.score);
      if (ranked[0]?.score > 0) return choose(ranked[0].o, 'rank the legal Ryzeal actions');
      if (p.opcode === 16) {
        if (p.forced && ranked.length) return choose(ranked.find(x => (x.o.card as Card & { forced?: boolean }).forced)?.o ?? ranked[0].o, 'mandatory native effect');
        return emit({ value: -1 }, 'reserve interaction');
      }
      const phase = p.opcode === 11 && preBattleBodies.some(c => c.code===V.utopia&&utopiaTarget(10000)||
        (c.attack??0)>0&&(enemies.length?enemies.some(x=>battle(c,x)>0):!cannotDirect(c))) ?
        '进入战斗阶段' : p.opcode === 10 ? '进入主要阶段 2' : '结束回合';
      const transition = p.choices?.find(o => o.label === phase) ?? p.choices?.find(o => o.label === '结束回合');
      if (transition) return emit({ value: transition.value }, 'advance the native phase');
      if (p.opcode === 10) {
        const required = publicRequiredAttack(p.choices ?? [], o => {
          const attacker = detail(o.card!);
          if (attacker.direct) return 0;
          return Math.max(-Infinity, ...enemies.map(target => unfavorableStrike(attacker, target)));
        });
        if (required) return choose(required, 'take the lowest-loss required attack');
      }
      return;
    }

    if (p.opcode === 12) {
      const code = resolvePromptCardCode({code:p.code,card:p.card,opcode:p.opcode});
      if (!code) throw new Error('Ryzeal SELECT_EFFECTYN is missing its card code');
      const nested = p.card?.description;
      const description = p.description ?? (typeof nested === 'number' ? nested : undefined);
      if (code === R.cross && description === R.cross * 16 + 3) {
        const pending = resolving ? (resolving.owner === 1 ? resolving : undefined) : enemyLink;
        const value = pending && publicFieldEffectAlreadyNegated(pending, state.cards) ? 0 :
          lookout(pending, ourTurn ? hasDevelopment : undefined);
        const idleTargets = !ourTurn && pending?.location === 16 && pending.targets?.length &&
          (publicEffectOnlyNegatesFieldTargets(pending) || pending.card === R.aggregator) && pending.targets.every(t =>
            t.controller === 0 && t.location === 4 && !chain.some(link => link.owner === 0 && !link.disabled &&
              link.location === t.location && link.sequence === t.sequence) &&
            bodies.some(c => sameSlot(c, t) && c.code !== R.bagooska && !(payoffs.has(c.code) && c.overlays?.length)));
        this.crossPayment = value >= crossThreshold && !idleTargets;
        return emit({ value: this.crossPayment ? 1 : 0 }, 'Cross budgets one material against the resolving effect');
      }
      const candidates = p.card ? [p.card] : own.filter(c => c.code === code && ![1, 64].includes(c.location));
      if (candidates.length !== 1)
        throw new Error(`Ryzeal SELECT_EFFECTYN cannot identify the source instance of ${code}`);
      const card = { ...candidates[0], code, description };
      const accepted = code === R.detonator && description === 96 ?
        this.selfDestruction !== card.sequence : activation(card) >= 0;
      return accepted ? choose({ value: 1, label: '发动', card }, 'accept a useful trigger') :
        emit({ value: 0 }, 'decline the optional trigger');
    }
    if (p.opcode === 13) {
      const variantAnswer=variant.yesNo(context,p.description??0);
      if(variantAnswer!==undefined)return emit({value:Number(variantAnswer)},'secondary engine continuation');
      if (p.description===30||p.description===31) {
        const direct = !!attacking&&!cannotDirect(attacking)&&(p.description===31||!enemies.length||!!this.attacker?.direct);
        const proceed=ourTurn&&!chain.length&&(direct||
          p.description===30&&!!attacking&&enemies.some(c=>battle(attacking,c)>0));
        if(p.description===30)this.awaitingAttackTarget=proceed;
        return emit({value:Number(proceed)},'recheck the battle replay');
      }
      return emit({ value: context === R.masquerade ? 0 : 1 }, 'resolve the offered continuation');
    }
    if (p.opcode === 14) {
      const optionId = (o: Choice) => Number(o.descriptionId ?? o.label);
      const variantOptions=p.choices?.map(o=>({o,score:variant.option(context,optionId(o))}))
        .filter((x):x is {o:Choice;score:number}=>x.score!==undefined).sort((a,b)=>b.score-a.score);
      if(variantOptions?.length)return emit({value:variantOptions[0].o.value},'secondary engine native mode');
      const battlePhase = p.choices?.find(o => optionId(o) === 80);
      const endPhase = p.choices?.find(o => optionId(o) === 81);
      if (battlePhase && endPhase) return emit({
        value: bodies.some(c => ((c.position ?? 0) & 1) &&
          (!enemies.length || enemies.some(target => battle(c, target) > 0))) ? battlePhase.value : endPhase.value,
      }, 'choose the available phase after Main Phase 1 is skipped');
      if (context===R.prosperity) {
        const budget=prosperityCosts().length;
        const wanted=budget>=6&&!canStart?1:0;
        const choice=p.choices?.find(c=>optionId(c)===R.prosperity*16+wanted) ??
          p.choices?.find(c=>optionId(c)===R.prosperity*16 && budget>=3);
        if(!choice) throw new Error('Prosperity has no budgeted native option');
        return emit({value:choice.value},'reserve the rank-four Extra Deck lines');
      }
      if (context === R.talents) {
        const mode = talentsThreat || talentsMaterial ? 1 : tacticsDraw ? 0 : 2;
        const preferred = p.choices?.find(c => optionId(c) === R.talents * 16 + mode);
        if (preferred) return emit({ value: preferred.value }, 'choose removal, extension, or a revealed hand disruption');
        const option = utilitySelection(p, 'utility-talents-option', frame, { drawLocked: drawProhibited });
        if (option) return emit(option.answer, 'shared Triple Tactics mode');
      }
      if (context === R.dugares) {
        const order = lethalBoost ? [2, 0, 1] :
          drawProhibited || !fundedDetonator && grave.some(c => c.code === R.detonator && revivableRankFour(c)) ?
            [1, 0, 2] : [0, 1, 2];
        const choice = order.map(n => p.choices?.find(c => optionId(c) === R.dugares * 16 + n)).find(Boolean);
        if (choice) return emit({ value: choice.value }, 'Dugares prioritizes a live revival or draw');
      }
      if (p.choices?.length === 1) return emit({ value: p.choices[0].value }, 'take the sole native mode');
      return;
    }
    if (p.opcode === 142 && this.protectionCode) return emit({ value: this.protectionCode }, 'name the counter threatening the starter');
    if ([18, 24].includes(p.opcode)) {
      const places = (p.places ?? []).map((place, index) => ({ place, index }))
        .sort((a, b) => placeValue(b.place, p.opcode) - placeValue(a.place, p.opcode));
      const n = Math.max(1, p.count ?? 1);
      if (places.length >= n) return emit({ indices: places.slice(0, n).map(x => x.index) }, 'choose from the native offered zones');
    }
    if (p.opcode === 19) {
      const body = own.find(c => c.code === p.code);
      const attack = p.code !== R.bagooska && (p.code === R.detonator || p.code === R.duo ||
        ourTurn && (body?.attack ?? 0) > 0 && state.turn > 1 && state.phase < 256);
      const choice = p.choices?.find(x => x.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (choice) return emit({ value: choice.value }, 'choose attack or defense for the intended role');
    }
    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, index) => index) }, 'keep the offered ordering for these equivalent cards');
    const expendForTribute = (raw: Card) => {
      const c = detail(raw);
      const variantScore = variant.selection(context, c, 500);
      if (variantScore !== undefined) return variantScore;
      if (c.controller === 1) return 1000 + Math.max(0, remove(c, 'send'));
      if (payoffs.has(c.code) || c.code === R.bagooska || c.code === V.utopia || c.code === V.murakumo)
        return -500 - (c.overlays?.length ?? 0) * 100 - (c.attack ?? 0) / 20;
      return 100 - (c.attack ?? 0) / 20 - (c.overlays?.length ?? 0) * 50 - (c.level === 4 && engine.has(c.code) ? 30 : 0);
    };
    if (p.opcode === 20 && p.cards?.length) {
      const minTribute = Math.max(1, p.min ?? 1);
      const maxCards = Math.min(p.max ?? p.cards.length, p.cards.length, 63);
      type Group = { indices: number[]; sum: number; score: number };
      let groups = new Map<string, Group>([['0:0', { indices: [], sum: 0, score: 0 }]]);
      for (const [index, raw] of p.cards.entries()) {
        const c = detail(raw);
        const weight = Math.max(1, raw.tribute ?? c.tribute ?? 1);
        const value = expendForTribute(raw);
        const next = new Map(groups);
        for (const group of groups.values()) {
          if (group.indices.length >= maxCards) continue;
          const count = group.indices.length + 1;
          const sum = Math.min(minTribute, group.sum + weight);
          const score = group.score + value;
          const key = `${count}:${sum}`;
          if (score > (next.get(key)?.score ?? -Infinity))
            next.set(key, { indices: [...group.indices, index], sum, score });
        }
        groups = next;
      }
      const best = [...groups.values()]
        .filter(g => g.indices.length >= 1 && g.indices.length <= maxCards && g.sum >= minTribute)
        .sort((a, b) => (b.score - b.indices.length * 120) - (a.score - a.indices.length * 120))[0];
      if (best) return emit({ indices: best.indices }, 'select lowest-cost valid tribute group');
      if (p.cancelable) return emit({ cancel: true }, 'cancel unsatisfied tribute selection');
      return;
    }
    if (p.opcode === 23) {
      const cards = p.cards ?? [];
      const mandatory = p.mandatory ?? [];
      const target = p.target ?? 0;
      const mode = p.mode ?? 0;
      const sumPair = (raw: Card): [number, number] => {
        const c = detail(raw);
        const param = (raw.parameter ?? c.parameter ?? c.level ?? 0) >>> 0;
        if (param & 0x80000000) {
          const scalar = param & 0x7fffffff;
          return [scalar, scalar];
        }
        const lo = param & 0xffff;
        const hi = (param >>> 16) & 0xffff;
        return [lo || hi, hi || lo];
      };
      const allSums = (list: readonly Card[]) =>
        list.reduce(
          (acc: number[], item) => {
            const [lo, hi] = sumPair(item);
            const vals = lo && hi && hi !== lo ? [lo, hi] : [lo || hi];
            return [...new Set(acc.flatMap(s => vals.map(v => s + v)))];
          },
          [0],
        );
      const matches = (s: number) => (mode ? s >= target : s === target);
      if (mandatory.length && allSums(mandatory).some(matches))
        return emit({ indices: [] }, 'mandatory cards already satisfy native sum');
      const minCount = mode ? (mandatory.length ? 0 : 1) : Math.max(mandatory.length ? 0 : 1, p.min ?? 0);
      const maxCount = Math.min(
        63 - mandatory.length,
        mode ? cards.length : (p.max && p.max > 0 ? Math.min(p.max, cards.length) : cards.length),
      );
      const ordered = cards
        .map((raw, index) => ({ raw, index, pair: sumPair(raw), score: expendForTribute(raw) }))
        .sort((a, b) => b.score - a.score || a.index - b.index);
      const solveColumn = (col: 0 | 1) => {
        const initSum = mandatory.reduce((n, item) => n + sumPair(item)[col], 0);
        let best: { indices: number[]; score: number } | undefined;
        const walk = (start: number, picked: number[], sum: number, smallest: number, score: number) => {
          if (mode ? picked.length > 0 && sum - smallest >= target : sum > target) return;
          if (picked.length >= minCount && (picked.length > 0 || mandatory.length > 0) &&
              (mode ? sum >= target && sum - smallest < target : sum === target)) {
            const value = score - picked.length * 50;
            if (!best || value > best.score) best = { indices: [...picked], score: value };
            return;
          }
          if (picked.length >= maxCount) return;
          for (let i = start; i < ordered.length; i++) {
            const entry = ordered[i];
            const w = entry.pair[col];
            if (w <= 0) continue;
            picked.push(entry.index);
            walk(i + 1, picked, sum + w, Math.min(smallest, w), score + entry.score);
            picked.pop();
          }
        };
        walk(0, [], initSum, Infinity, 0);
        return best;
      };
      const uniform = [solveColumn(0), solveColumn(1)]
        .filter((x): x is { indices: number[]; score: number } => Boolean(x))
        .sort((a, b) => b.score - a.score)[0];
      if (uniform) return emit({ indices: uniform.indices }, 'select uniform-column native sum group');
      let mixed: { indices: number[]; score: number } | undefined;
      const walkMixed = (start: number, picked: number[], sums: number[], score: number) => {
        if (!mode && sums.every(s => s > target)) return;
        if (picked.length >= minCount && (picked.length > 0 || mandatory.length > 0) && sums.some(matches)) {
          const value = score - picked.length * 50;
          if (!mixed || value > mixed.score) mixed = { indices: [...picked], score: value };
          return;
        }
        if (picked.length >= maxCount) return;
        for (let i = start; i < ordered.length; i++) {
          const entry = ordered[i];
          const [lo, hi] = entry.pair;
          const vals = lo && hi && hi !== lo ? [lo, hi] : [lo || hi];
          const nextSums = [...new Set(sums.flatMap(s => vals.map(v => s + v)).filter(s => mode || s <= target))];
          if (!nextSums.length) continue;
          picked.push(entry.index);
          walkMixed(i + 1, picked, nextSums, score + entry.score);
          picked.pop();
        }
      };
      walkMixed(0, [], allSums(mandatory), 0);
      if (mixed) return emit({ indices: mixed.indices }, 'select native sum group');
      if (p.cancelable) return emit({ cancel: true }, 'cancel unsatisfied sum selection');
      return;
    }
    if (p.opcode === 26 && p.finishable) return emit({ cancel: true }, 'finish the legal material group');
    const attacker = attacking;
    const attackSelection = this.awaitingAttackTarget && p.opcode===15 && hint===549 && isBattleAttackTargetPrompt(
      ourTurn,state.phase>=8&&state.phase<=128,this.chains.size,p.min??0,p.max??0,
      (p.cards??[]) as (Card & {sequence:number})[]);
    const protectionCode = this.protectionCode;
    const tachyonSearch = this.tachyonSearch;
    const selfDestruction = this.selfDestruction;
    const selectedCards = p.selected;
    const talentsHand = this.talentsHand;
    const enemyLp = state.lp[1];
    if ([15,26].includes(p.opcode)&&context===NAMED_COUNTERS.called&&this.calledInstance) {
      const target=p.cards?.findIndex(c=>sameSlot(c,this.calledInstance!)&&c.code===protectionCode)??-1;
      if(target<0) throw new Error('Called by the Grave is missing its bound revival target');
      return emit({indices:[target]},'banish the exact monster targeted for revival');
    }
    if ([15, 26].includes(p.opcode) && p.cards?.length) {
      const route = chooseDuoSearch();
      if (route) return emit({ indices: route }, 'search a pair that leaves a reachable Detonator and funds Cross');
      const ranked = p.cards.map((c, index) => ({ index, value: selection(detail(c)) })).sort((a, b) => b.value - a.value);
      if ((context===FIENDSMITH.sequence||context===FIENDSMITH.tract)&&p.cards[ranked[0].index].location===64)
        this.fiendsmithFusion=p.cards[ranked[0].index].code;
      if (context === R.tachyon && hint === 506) this.tachyonSearch = p.cards[ranked[0].index].code;
      let count = p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1);
      if (p.opcode === 15 && hint === 513 && (context === R.detonator || context === R.duo) &&
        (p.max ?? 0) > count && p.cards.length >= 3 && p.cards.every(c => c.location === 4) &&
        projectedBodies < 4 && !p.cards.some(c => c.code === R.node && nodeRevival))
        count++;
      if (attackSelection) this.awaitingAttackTarget=false;
      return emit({ indices: ranked.slice(0, count).map(x => x.index) }, 'select legal targets or material with the current resource budget');
    }
    return;

    function battlePower(target: Card): number {
      if (!target.code) return 1850;
      return ((target.position ?? 0) & 12) ? target.defense ?? 0 : target.attack ?? 0;
    }

    function prosperityCosts() {
      const protectedExtra = new Set<number>([R.detonator,R.duo,R.aggregator]);
      return extra.filter((c,i)=>!protectedExtra.has(c.code)||extra.findIndex(x=>x.code===c.code)!==i);
    }

    function combatAttack(attacker: Card, target: Card) {
      const attack = (attacker.attack??0) + variant.boost(attacker);
      if (chanceAttacker&&sameSlot(attacker,chanceAttacker)) return attack*2;
      const doubling = attacker.code===V.utopia&&(has(V.doubleChance,2)||has(V.doubleChance,8))&&!used(V.doubleChance)&&
        (attacker.overlays?.length??0)>0&&((target.position??0)&1)&&
        (attack*2-battlePower(target))*damageRatio>=state.lp[1];
      return doubling?attack*2:attack;
    }

    function battleImmune(attacker: Card,target: Card) {
      return publicBattleAttackValue({...attacker,attack:battlePower(target)+10000},target,{cards:state.cards})<=0;
    }

    function unfavorableStrike(attacker: Card, target: Card): number {
      const attack = attacker.attack ?? 0;
      const power = battlePower(target);
      if (battleImmune(attacker,target)) {
        const printed=artworkCode(target.code);
        const reflects=REFLECT_DAMAGE_MONSTERS.has(printed)&&![90829280,80453041].includes(printed)||
          [18377261,54862960,6327734].includes(printed);
        const damage=reflects?Math.max(0,attack-power):0;
        return -1-damage-(damage>=state.lp[0]?100000:0);
      }
      const defending = !!((target.position ?? 0) & 12);
      const damage = defending ? 0 : Math.max(0, power - attack);
      const destroyed = !defending && power >= attack && !(xyz(attacker) && ownReplacementAvailable);
      return -1 - damage - (destroyed ? 1000 + attack / 10 : 0) - (damage >= state.lp[0] ? 100000 : 0);
    }

    function battle(attacker: Card, target: Card, replacements = enemyReplacement): number {
      const attack = combatAttack(attacker,target);
      if (attack <= 0 || battleImmune(attacker,target)) return -1;
      const defense = !!((target.position ?? 0) & 12);
      const power = battlePower(target);
      if (attack < power || attack === power && defense) return -1;
      if (attack === power) {
        const ownReplacement = xyz(attacker) && ownReplacementAvailable;
        const opposingReplacement = xyz(target) && replacements > 0;
        if (opposingReplacement) return -1;
        if (ownReplacement && !opposingReplacement) return 110 + fieldNegate(target) / 10;
      }
      return 30 + (attack - power) / 20 + (target.code === R.detonator ? 85 : 0) - (attack === power ? 25 : 0);
    }

    function followingBattle(attackers: Card[], targets: Card[], shields: number, life: number): number {
      if (!attackers.length) return 0;
      if (!targets.length) {
        const damage = noDamage ? 0 : attackers.filter(a=>!cannotDirect(a)).reduce((sum,a)=>sum+Math.max(0,a.attack??0),0)*damageRatio;
        return damage >= life ? 2000 : damage / 30;
      }
      const key = attackers.map(c => c.sequence).join(',') + '/' +
        targets.map(c => c.sequence).join(',') + '/' + shields + '/' + life;
      const previous = battleMemo.get(key);
      if (previous !== undefined) return previous;
      const best = Math.max(0, ...attackers.flatMap((a, index) => {
        const next = attackers.filter((_, i) => i !== index);
        return targets.map(t => strike(a, t, next, targets, shields, life));
      }));
      battleMemo.set(key, best);
      return best;
    }

    function strike(attacker: Card, target: Card, others: Card[], targets: Card[], shields: number, life: number): number {
      if (battle(attacker, target, shields) < 0) return -1;
      const defending = !!((target.position ?? 0) & 12);
      const power = battlePower(target);
      const attack = combatAttack(attacker,target);
      const damage = noDamage || defending ? 0 : Math.max(0,attack-power)*damageRatio;
      if (damage >= life) return 2000;
      const replacement = shields > 0 && xyz(target) && face(target);
      const remaining = replacement ? targets : targets.filter(c => !sameSlot(c, target));
      const trade = !defending && attack === power;
      const score = replacement ? 36 : 65 + fieldNegate(target) / 3;
      return score + damage / 30 - (trade && (!xyz(attacker) || !ownReplacementAvailable) ? 48 : 0) +
        followingBattle(others, remaining, shields - Number(replacement), life - damage);
    }

    function placeValue(place: PublicTarget, opcode = 18): number {
      if (opcode === 24) {
        if (place.controller === 1)
          return 200 + (place.location === 4 ? 40 : place.location === 8 ? 20 : 0) - Math.abs(place.sequence - 2);
        const impermBonus = place.location === 8 && place.sequence < 5 && impermColumns.has(place.sequence) ? 30 : 0;
        return (place.location === 8 ? 20 : 0) + impermBonus + Math.abs(place.sequence - 2);
      }
      if (place.location === 8) {
        if (place.controller === 0 && place.sequence < 5 && impermColumns.has(place.sequence)) return -200;
        return enemy.some(c => c.location === 8 && c.sequence === 4 - place.sequence) ? -20 : 0;
      }
      return place.sequence >= 5 ? -10 : 0;
    }

    function selection(c: Card): number {
      if(context===DD_CROW||context!==undefined&&BYSTIALS.includes(context)) {
        if(c.location===16)return graveInterruptionTargetValue(c,frame);
        if(context===6637331&&c.location===4)return c.controller===1?remove(c,'send'):-1000;
        if(context===33854624&&c.location===1)return c.code===6637331?300:c.code===33854624?200:100;
      }
      if (attackSelection && attacker) {
        const value = strike(attacker, c, futureAttackers, enemies, enemyReplacement, enemyLp);
        return value === -1 ? unfavorableStrike(attacker, c) : value;
      }
      if (context === NAMED_COUNTERS.called && c.controller === 1 && c.location === 16)
        return c.code === (protectionCode ?? enemyLink?.card) ? 400 : 0;
      if (context===V.utopiaDouble&&c.location===64) return c.code===V.utopia?1000:-1000;
      if (context===V.doubleChance&&c.location===4) return c.controller===0&&c.code===V.utopia?1000:-1000;
      if (context===R.prosperity) {
        if(c.location===64)return prosperityCosts().some(x=>sameSlot(x,c)&&x.code===c.code)
          ? (c.code===R.aggregator?5:c.code===R.duo||c.code===R.detonator?10:50) : -1000;
        if(c.location===1)return search(c,context)+(c.code===R.slayer&&enemyFace.some(x=>remove(x,'return')>=90)?150:0);
      }
      if (context===R.slayer) {
        if(c.location===64)return Math.max(-100,...enemyFace.filter(e=>((e.type??0)&(c.type??0)&0x5802040)!==0)
          .map(e=>remove(e,'return')+Number(c.code===R.aggregator)*65-Number(payoffs.has(c.code))*80));
        if(c.controller===1&&c.location===4)return remove(c,'return');
      }
      if (context===V.palm&&[1,2].includes(c.location)&&variant.palmFuel(c)) {
        const palm = field.find(x=>x.code===V.palm&&palmOpponent(x));
        const target = palm && palmOpponent(palm);
        if (palm&&target) {
          const diff=(palm.attack??0)+(c.attack??0)-battlePower(target);
          return Number(diff>0)*200+Number(!!((target.position??0)&1)&&diff*damageRatio>=state.lp[1])*400+
            (variant.selection(context,c,hint)??0);
        }
      }
      if (context === R.aggregator && c.controller === 0 && exOnChain)
        return safeAggregatorTargets.some(x => sameSlot(c, x)) ? 20 : -200;
      if (context === HAND_TRAPS.imperm || context === R.veiler || context === R.aggregator)
        return c.controller === 1 ? fieldNegate(c) : -200;
      if (c.location & 0x80) return overlayCost(c, context);
      const variantScore=variant.selection(context,c,hint);
      if(variantScore!==undefined)return variantScore;
      if (context === R.cross && c.location === 4) return (c.overlays?.length ?? 0) * 17 -
        (c.code === R.detonator ? (c.overlays?.length === 1 ? 115 : 45) : 0);
      if (hint === 502 && (context === R.detonator || context === R.tornado)) {
        if (context === R.detonator && c.controller === 0 && c.location === 4 &&
          c.code === R.detonator && c.sequence === selfDestruction) return 450;
        return c.controller === 1 ? 200 + destroy(c) : -250;
      }
      if (hint === 502 && context === R.donner) return c.controller === 1 ?
        c.code === R.bagooska && live(c) && !!((c.position ?? 0) & 4) ? 300 : destroy(c) : 100;
      if (c.location === 1 && c.controller === 0) {
        if (context === R.ice && hint === 509) {
          if (c.code === R.sword && !used(R.sword, 1) && (!has(R.sword, 2) || used(R.sword))) return 260;
          if (c.code === R.ex && !used(R.ex, 1) && (!has(R.ex, 2) || used(R.ex))) return 250;
          if (c.code === R.node && !used(R.node, 1) && grave.some(x => x.level === 4) && hand.some(x => handCost(x) >= 45))
            return 210;
          return search(c, context);
        }
        if (context === R.plug) {
          if (c.code === R.cross || c.code === R.plug) return -80;
          return c.code === R.ice && has(R.sword, 1) ? 70 : c.code === R.node ? 45 : 110;
        }
        return search(c, context);
      }
      if (c.location === 64 && (context === R.ex || hint === 504)) {
        if (c.code === R.aggregator) {
          if (enemy.some(x => fieldNegate(x) >= 85)) return 350;
          return safeAggregatorTargets.length && !has(R.node, 2) && !used(R.ex, 1) && !has(R.duo, 4) ? 245 : 185;
        }
        if (c.code === R.twins && !used(R.twins, 1) && grave.some(revivableRankFour)) return 270;
        // The other Duo can attach this copy on summon and pay for the search while leaving a Cross material.
        if (c.code === R.duo && extra.filter(x => x.code === R.duo).length >= 2 && !has(R.duo, 4) &&
          !used(R.duo, 1) && !grave.some(x => engine.has(x.code) || payoffs.has(x.code)) &&
          (materials.length === 0 || spareSetup <= 1)) return 220;
        if (c.code === R.masquerade) return has(R.tachyon, 2) ? -120 : 140;
        return payoffs.has(c.code) ? -120 : c.code === R.twins ? 140 : 70;
      }
      if (hint === 532 && c.location === 4 && context !== R.plug) return (c.overlays?.length ?? 0) * 15 - (c.code === R.detonator ? 75 : 0);
      if (context === R.plug && c.location === 4) return c.code === R.detonator ? 200 - (c.overlays?.length ?? 0) * 20 :
        c.code === R.duo && !used(R.duo, 1) ? 130 : 20;
      if ([16, 32].includes(c.location) && c.controller === 0) {
        if (hint === 509) {
          if (context === R.node) return c.level === 4 ? 175 + (c.attack ?? 0) / 100 : 80;
          if (context === R.plug && twinsToSend && c.code === R.node) return 290;
          if (c.code === R.detonator && !has(R.detonator, 4)) return 240;
          if (c.code === R.duo && !has(R.duo, 4) && !used(R.duo, 1)) return 210;
          if (c.code === R.sword || c.code === R.ex) return 140 + Number(!used(c.code, 1)) * 40;
          return 80 + (c.attack ?? 0) / 100;
        }
        if (hint === 513) {
          if (c.code === R.aggregator) return 280;
          if (c.code === R.twins) return 153;
          return engine.has(c.code) ? 102 + Number(used(c.code, 1)) * 20 : payoffs.has(c.code) ? 50 : 135;
        }
        if (hint === 574 && context === R.twins) {
          const picked = selectedCards?.some(c => grave.some(x => sameSlot(x, c) && revivableRankFour(x)));
          if (picked) return c.code === R.aggregator ? 225 : c.code === R.twins ? 215 : 120;
          return revivableRankFour(c) ? c.code === R.detonator ? 280 : c.code === R.duo ? 250 : 220 : 60;
        }
        if (hint === 507) return payoffs.has(c.code) && !has(c.code, 64) ? 215 :
          engine.has(c.code) && !has(c.code, 1) ? 175 : used(c.code, 1) ? 135 : 90;
      }
      if (hint === 513 && c.location === 4) {
        if (context === R.twins && borrowed(c)) return 275;
        if (c.level === 4 && borrowed(c)) return 205;
        if (context === R.twins && spentRankFours.some(x => sameSlot(c, x))) return 220;
        if (context === R.dugares && dugaresCloses && twoLeastPowerful.some(x => sameSlot(c, x))) return 215;
        if (payoffs.has(c.code)) return !c.overlays?.length ? 190 : 15;
        return !engine.has(c.code) && context !== R.detonator ? 150 :
          c.code === R.ice ? 135 : c.code === R.node && !used(R.node, 1) ? 85 : 120;
      }
      if (hint === 533 && context === R.donner && c.location === 4) {
        if (c.code === R.detonator && c.overlays?.length) return -100;
        return (c.code === R.duo && used(R.duo, 1) ? 160 : 80) - (c.attack ?? 0) / 100;
      }
      if (context === R.talents && c.controller === 1) {
        if (c.location === 4) return fieldNegate(c) + remove(c, 'send', false) + (c.attack ?? 0) / 100 +
          (talentsMaterial && borrowableMaterial(c) ? 120 : 0);
        if (c.location === 2) {
          const code = talentsHand.get(c.sequence ?? -1);
          if (code === undefined) return 0;
          const duplicates = [...talentsHand.values()].filter(id => id === code).length;
          const knownStarter = code === R.ice || code === R.ex || code === R.tachyon || code === R.bonfire;
          return (knownStarter ? 165 : code === HAND_TRAPS.maxx ? 137 : code === R.sword ? 130 :
            Math.max(...[0, 1, 2].map(effect => assessPublicEffect({ card: code, effect, owner: 1,
              location: effect ? 4 : 2, key: 'hand' }, frame).priority))) - (duplicates - 1) * 33;
        }
      }
      if (context === R.dugares && c.controller === 0 && c.location === 4)
        return mayAttack(c) ? (c.attack ?? 0) + 2000 * enemyFace.filter(x => {
          const power = combatPower(x);
          return priorityCombatTarget(x) && (c.attack ?? 0) < power && (c.attack ?? 0) * 2 > power;
        }).length : -1;
      if (context === R.dugares && c.controller === 0 && c.location === 16)
        return c.code === R.detonator ? 240 : c.code === R.node && nodeRevival ? 200 : engine.has(c.code) ? 175 : 100;
      if (c.controller === 1) return c.location === 16 ? publicGraveRemovalValue(c, { chains: chain }) : remove(c, 'send');
      if (c.location === 2 && hint === 507 && context === R.tachyon) {
        const justSearched = c.code === tachyonSearch && hand.filter(x => x.code === c.code).length === 1;
        return handCost(c) - (justSearched ? 65 : 0);
      }
      if (hint === 504 || hint === 501 || c.location === 2) return handCost(c);
      return (c.attack ?? 0) / 100;
    }
  }
}
