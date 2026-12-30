import { CardPolicy } from './SharedCardPolicy.ts';
import { SalamangreatPilot, superfactorialRoutes, superfactorialScore, superfactorialMaterialValue } from './SalamangreatPilot.ts';
import { isBattleAttackTargetPrompt, solveSelectSum } from './SharedPilotGuardrails.ts';
import {
  CYBERSE_SUPPORT as X,
  smallWorldRoute,
  cyberseSupportActivation,
  cyberseSupportExtra,
  cyberseSupportSelection,
} from './SharedCyberseSupport.ts';
import {
  CYBERSE as C,
  MATHMECH_BODIES,
  cyberseActivation,
  cyberseExtra,
  cyberseSelection,
} from './SharedCyberseEngine.ts';
import {
  spellProtectionScore,
  spellProtectionTarget,
  barrierDeclaration,
  preSummonSpellPriority,
} from './SharedSpellTactics.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  assessPublicEffect,
  publicSelectionDetails,
  publicEffectClearsBoard,
  publicEffectRevivesFromGrave,
  publicEffectSpecialSummons,
  choosePublicCounter,
  publicMonsterTargetable,
  publicNegationTargetValue,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicDoubleAttackWindow,
  publicDoubleAttackTarget,
  publicFieldFollowupValue,
  publicRemovalInterruptionValue,
  publicBattleAttackValue,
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
  BYSTIALS,
  utilityPlans,
  thrustSetSearchValue,
  utilitySelection,
  expandFieldFirstSelection,
  type UtilityCard,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const MATHMECH = {
  ...C,
  addition: 80965043,
  subtraction: 16360142,
  multiplication: 52354896,
  division: 89743495,
  balancer: 8567955,
  finalSigma: 42632209,
  magma: 15248594,
  lightDragon: 61399402,
  nayuta: 41410651,
  passcode: 93104632,
  roar: 36361633,
  foolish: 81439173,
  upstart: 70368879,
  desires: 35261759,
} as const;
const M = MATHMECH;
const monsters = new Set<number>([
  M.circular,
  M.sigma,
  M.diameter,
  M.nabla,
  M.addition,
  M.subtraction,
  M.multiplication,
  M.division,
]);
const starters = new Set<number>([...monsters, M.balancer, M.mining, M.passcode, M.foolish]);
const bosses = new Set<number>([M.finalSigma, M.magma, M.access, M.heatsoul, M.laplacian]);
type Card = UtilityCard & {
  overlays?: number[];
  level?: number;
  link?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  available?: number;
  equippedTo?: PublicTarget;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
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
type Link = PublicEffect & { resolved?: boolean; impermColumn?: number };
const slot = (a: Pick<UtilityCard, keyof PublicTarget>, b: Pick<UtilityCard, keyof PublicTarget>) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

export class MathmechPilot {
  private readonly cardPolicy = new CardPolicy();
  private smallWorld?: number[];
  private secondary?: SalamangreatPilot;
  private attackedBodies = new Set<string>();
  private completedAttacks = new Set<string>();
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private buildingChain?: number;
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalUsed = false;
  private normalSummons = 0;
  private extraNormal = false;
  private drawLocked = false;
  private ownTax = false;
  private enemyTaxes = new Set<number>();
  private taxedDraws = 0;
  private impermColumns = new Set<number>();
  private handImpermanence?: number;
  private circularRestriction = false;
  private noDirect = false;
  private firstAttacker?: Card;
  private nablaTarget?: Card;
  private nablaGraveUsed = false;
  private multiplicationGraveUsed = false;
  private nayutaBattleUsed = false;
  private nayutaEquip?: PublicTarget;
  private extraAttack?: PublicTarget | Card;
  private superfactorialSynchro = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: { code: number; instance?: PublicTarget };
  private summonTarget?: number;
  private attacker?: Card;
  private awaitingAttackTarget = false;
  private attacked = false;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private attackFinished = false;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  private slumberSelected = 0;
  private equips = new Map<string, PublicTarget>();
  readonly trace: any[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
    // Reuse the completed independent mixed-engine driver, never the original WindBot.
    if (
      this.deck.main.filter(id => [26889158, 52277807, 94620082, 56003780, 20618081, 67225377].includes(id)).length >= 5
    ) {
      this.secondary = new SalamangreatPilot(this.deck);
      this.trace = this.secondary.trace;
    }
  }
  status() {
    return { program: 'mathmech', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.awaitingAttackTarget = false;
        this.used.clear();
        this.enemyTaxes.clear();
        this.impermColumns.clear();
        this.handImpermanence = undefined;
        this.taxedDraws = 0;
        this.attacker = this.firstAttacker = this.nablaTarget = this.extraAttack = undefined;
        this.circularRestriction = this.noDirect = this.nablaGraveUsed = this.multiplicationGraveUsed = this.nayutaBattleUsed = false;
        this.attackedBodies.clear();
        this.completedAttacks.clear();
        this.normalSummons = 0;
        this.extraNormal = false;
        this.enemyUsed.clear();
        this.normalUsed = this.drawLocked = this.ownTax = this.attacked = this.attackFinished = false;
      }
      if (m.opcode === 114) this.awaitingAttackTarget = false;
      if (m.opcode === 114) {
        if (this.attacker) this.completedAttacks.add(`0:4:${this.attacker.sequence}`);
        this.attackFinished = true;
        this.attacker = undefined;
      }
      if (m.opcode === 90 && b.length >= 3 && b[1] === 1 && this.enemyTaxes.size) this.taxedDraws += b[2];
      const addr = (offset: number) => `${b[offset]}:${b[offset + 1]}:${b[offset + 2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(addr(1), { controller: b[5], location: b[6], sequence: b[7] });
      if (m.opcode === 95 && b.length === 5)
        this.equips.delete(addr(1));
      if (m.opcode === 50 && b.length >= 13) {
        const fromKey = addr(5), toKey = addr(9);
        if (fromKey !== toKey) {
          if (b[6] === 8) this.equips.delete(fromKey);
          if (b[6] === 4) {
            for (const [k, t] of this.equips)
              if (`${t.controller}:${t.location}:${t.sequence}` === fromKey) this.equips.delete(k);
          }
        }
      }
      if (m.opcode === 53 && b.length >= 10 && (b[9] & 10)) {
        const targetKey = addr(5);
        this.equips.delete(targetKey);
        for (const [k, t] of this.equips)
          if (`${t.controller}:${t.location}:${t.sequence}` === targetKey) this.equips.delete(k);
      }
      if (m.opcode === 50 && b.length >= 13 && (v.getUint32(1, true) & 0x7fffffff) === HAND_TRAPS.imperm &&
          b[5] === 1 && b[6] === 2 && b[9] === 1 && b[10] === 8 && (b[12]&5)) this.handImpermanence = b[11];
      if (m.opcode === 50 && b.length >= 13 && b[6] === 4) {
        const from = {controller: b[5], location: b[6], sequence: b[7]};
        if (this.extraAttack && slot(this.extraAttack, from)) this.extraAttack = undefined;
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link?.card === HAND_TRAPS.imperm && link.owner === 1 && link.location === 8 &&
            link.sequence !== undefined && link.sequence < 5 && v.getUint32(3, true) === 1 << (8 + link.sequence))
          this.impermColumns.add(4 - link.sequence);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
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
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6] });
        this.buildingChain = b[16];
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
          impermColumn: card === HAND_TRAPS.imperm && b[9] === 1 && b[6] === 8 && b[7] < 5 &&
            this.handImpermanence !== b[7] ? 4 - b[7] : undefined,
        });
        if (card === HAND_TRAPS.imperm && b[9] === 1) this.handImpermanence = undefined;
        if (b[9]===0&&b[6]===16&&card===M.nabla) this.nablaGraveUsed=true;
        if (b[9]===0&&b[6]===16&&card===M.multiplication) this.multiplicationGraveUsed=true;
        if (b[9]===0&&b[6]===8&&card===M.nayuta&&this.attacker) this.nayutaBattleUsed=true;
        if (b[9] === 0) this.used.add(`${card}:${n}`);
        else this.enemyUsed.add(`${card}:${n}:${b[6]}`);
      }
      if (m.opcode === 83 && this.buildingChain !== undefined) {
        const link = this.chains.get(this.buildingChain);
        if (link) {
          const targets = [...(link.targets ?? [])];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
            if (!targets.some(previous => slot(previous, target))) targets.push(target);
          }
          link.targets = targets;
        }
      }
      if (m.opcode === 71 && b[1] === this.buildingChain) this.buildingChain = undefined;
      if (m.opcode === 72) {
        this.buildingChain = undefined;
        this.resolving = b[1];
      }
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
        if (link && !link.disabled) {
          if (link.owner === 0 && link.card === M.balancer && link.location === 4 && link.effect === 0)
            this.extraNormal = true;
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner === 0) {
            if (link.card === M.circular && link.effect === 0) this.circularRestriction = true;
            if (link.card === M.nabla && link.location === 16) this.extraAttack = this.nablaTarget ?? (link.targets?.[0]?.controller===0 ? link.targets[0] : undefined);
            if (link.card === M.nayuta && link.location === 8 && link.targets?.[0]?.location === 4)
              this.nayutaEquip = link.targets[0];
            if (link.card === 29301450 && link.effect === 0) this.noDirect = true;
          }
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.add(link.card);
          }
        }
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.buildingChain = undefined;
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.calledTarget = undefined;
        this.nablaTarget = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
        this.slumberSelected = 0;
      }
    }
    this.cursor = messages.length;
  }
  answer(state: State, messages: Message[]): { answer: Answer; reason: string } | undefined {
    if (this.secondary) return this.secondary.answer(state, messages);
    state = artworkView(state);
    messages = artworkMessages(messages);
    this.observe(messages, state.turn);
    const p = state.prompt;
    if (!p || (p.player !== undefined && p.player !== 0) || p.retry) return;
    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const field = own.filter(c => c.location === 4 && face(c)),
      hand = own.filter(c => c.location === 2),
      grave = own.filter(c => c.location === 16),
      enemies = enemy.filter(c => c.location === 4);
    const has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc),
      used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain };
    const ours = state.turnPlayer === 0,
      normalSpent = this.normalSummons >= (this.extraNormal ? 2 : 1);
    const factorial = superfactorialRoutes(state.cards);
    const canSetFactorial = p.choices?.some(o=>o.label==='覆盖魔法／陷阱'&&o.card?.code===M.superfactorial);
    const factorialReady = (has(M.superfactorial, 8)||canSetFactorial) &&
      (factorial.laplacian || factorial.negate && (factorial.alembertian || factorial.synchro));
    const terminal = has(M.finalSigma,4)||has(X.terrahertz,4)||
      has(M.heatsoul,4)&&has(M.superfactorial,8);
    const taxStop = terminal||factorialReady||has(M.heatsoul,4);
    const taxed = (location: number) => !this.drawLocked &&
      (this.enemyTaxes.has(HAND_TRAPS.maxx) ||
        [1, 64].includes(location) && this.enemyTaxes.has(DRAW_HAND_TRAPS.fuwalos) ||
        location === 2 && this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia) ||
        [16, 32].includes(location) && this.enemyTaxes.has(DRAW_HAND_TRAPS.nyalus));
    const canSummon = (location: number) => (!taxed(location) || !taxStop && this.taxedDraws < 2) &&
      !(has(M.finalSigma, 4) && state.turn === 1);
    const canExtend = canSummon(64);
    const normalTax = !this.drawLocked && this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia);
    const blockedColumn = (sequence: number | undefined) => sequence!==undefined&&
      (this.impermColumns.has(sequence)||chain.some(x=>!x.disabled&&!x.resolved&&x.impermColumn===sequence));
    const utilityContext = {
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: true,
      protectedCards: bosses,
    };
    const remove = (c: Card) =>
      c.controller !== 1
        ? -1000
        : c.location === 16
          ? graveInterruptionTargetValue(c, frame)
          : Math.max(
              publicFieldRemovalValue(c, this.enemyUsed, { mode: 'destroy', cards: state.cards, chains: chain }),
              publicFieldFollowupValue(c, this.enemyUsed),
              publicRemovalInterruptionValue(c, { mode: 'destroy', cards: state.cards, chains: chain }),
            );
    const handValue = (c: Card) =>
      hand.filter(x => x.code === c.code).length > 1
        ? 30
        : c.code === M.circular
          ? 160
          : c.code === M.nabla
            ? 140
            : c.code === M.superfactorial
              ? 130
              : c.code === M.multiplication
                ? 110
                : monsters.has(c.code)
                  ? 100
                  : 80;
    const cyberBudget = {
      extend: canExtend,
      drawLocked: this.drawLocked,
      fireLocked: false,
      normalUsed: normalSpent,
      protectedBoard: terminal,
      ownValue: handValue,
    };
    const tuner = (c: Card) => !!((c.type ?? 0) & 0x1000);
    const boardAnswer = (c: Card) => {
      if (c.code === 14532163 && own.some(x=>[4,8].includes(x.location)&&face(x))) return -1; // Lightning Storm requires an empty face-up board.
      if (c.code === 24299458) return hand.some(x=>x.code!==c.code) &&
        enemies.some(x=>publicNegationTargetValue(x,{...frame,targeted:false})>=80)?235:-1;
      return boardSpellScore(c,frame,{drawLocked:this.drawLocked,drawProhibited:false,ownValue:handValue})??-1;
    };
    const extraMaterials = (pool: readonly Card[], selected: readonly Card[]) => {
      const disposable = (c: Card) => c.controller===0&&c.location===4&&c.level===4&&
        !bosses.has(c.code)&&face(c);
      const available = [...selected,...pool].filter(disposable);
      return ours && state.turn > 1 && !this.drawLocked && available.length>=4 &&
        !field.some(c=>bosses.has(c.code)) &&
        !hand.some(c=>boardAnswer(c)>0) &&
        own.some(c=>c.location===1&&boardAnswer(c)>=205) &&
        enemies.some(c=>face(c)&&publicNegationTargetValue(c,{...frame,targeted:false})>=80);
    };
    const search = (c: Card): number => {
      if (source === M.alembertian && (resolving?.effect ?? (this.active ? effect(this.active) : -1)) === 2)
        return boardAnswer(c);
      if (c.code === X.defenser && !normalSpent && !has(X.defenser, 2)) return 1050;
      if (
        c.code === M.superfactorial &&
        !has(M.superfactorial, 2) &&
        !has(M.superfactorial, 8) &&
        new Set(own.filter(x => [4, 16].includes(x.location) && monsters.has(x.code)).map(x => x.code)).size >= 3
      )
        return 1150;
      if (c.code === M.circular && !has(M.circular, 2) && !used(M.circular) && has(M.sigma, 1)) return 1200;
      if (c.code === M.diameter && !normalSpent && grave.some(x => monsters.has(x.code))) return 1100;
      if (
        c.code === M.nabla &&
        !used(M.nabla) &&
        !has(M.nabla, 4) &&
        (!normalSpent || source === M.nabla || source === M.formula || (source === M.alembertian && c.location !== 1))
      )
        return 1000;
      if (
        c.code === M.multiplication &&
        !has(M.multiplication, 4) &&
        !used(M.multiplication) &&
        field.some(x => tuner(x) && x.level === 4)
      )
        return 950;
      if (
        c.code === M.sigma &&
        !used(M.sigma) &&
        !has(M.sigma, 2) &&
        !has(M.sigma, 16) &&
        !field.some(x => (x.sequence ?? 0) >= 5)
      )
        return 900;
      if (c.code === M.formula && grave.some(x => monsters.has(x.code)) && !used(M.formula)) return 850;
      if ([M.addition, M.subtraction].includes(c.code as never) && !used(c.code) && !has(c.code, 2)) return 800;
      if (c.code === M.superfactorial && !has(M.superfactorial, 2) && !has(M.superfactorial, 8)) return 750;
      return handValue(c) - (has(c.code, 2) ? 300 : 0);
    };
    const rank = (c: Card): number => {
      if (
        c.code === M.alembertian &&
        !used(M.alembertian) &&
        has(M.superfactorial, 1) &&
        !has(M.superfactorial, 2) &&
        !has(M.superfactorial, 8) &&
        !this.drawLocked
      )
        return 320;
    const mapApollousa = <T extends { code: number }>(x: T): T => x.code === 4280258 ? { ...x, code: 4280259 } : x;
    const supportFrame: UtilityFrame = state.cards.some(x => x.code === 4280258) || chain.some(x => x.card === 4280258)
      ? {
          ...frame,
          cards: state.cards.map(mapApollousa),
          chains: chain.map(e => e.card === 4280258 ? { ...e, card: 4280259 } : e),
        }
      : frame;
    const support = cyberseSupportExtra(mapApollousa(c), supportFrame, cyberBudget);
      if (support !== undefined) return support;
      if (has(X.terrahertz, 4)) return -1;
      if (has(M.finalSigma, 4) && field.length < 3) return -1;
      if (c.code === M.finalSigma) return !has(M.finalSigma, 4) ? 310 : -1;
      if (c.code === M.magma) return !has(M.magma, 4) && !has(M.finalSigma, 4) ? 180 : -1;
      if (c.code === M.lightDragon)
        return enemies.some(x => face(x) && remove(x) > 80) && !used(M.lightDragon) ? 245 : -1;
      if (c.code === M.laplacian)
        return !used(M.laplacian, 4) && (enemies.length || enemy.some(x => x.location === 8)) ? 295 : -1;
      if (c.code === M.alembertian && field.some(x => x.code === M.nabla) && has(M.multiplication, 1) && !used(M.nabla))
        return -1;
      return cyberseExtra(c, frame, cyberBudget) ?? -1;
    };
    const graveTarget = (target: PublicTarget) => enemy.find(c => c.location === 16 &&
      slot(c, target) && c.code !== 0 && ((c.type ?? 0) & 1));
    const counterTarget = (c: Card): { code: number; instance?: PublicTarget } | undefined => {
      const instance = calledRevivalTargetInstance(c, frame);
      if (instance) return { code: instance.code, instance };
      // Equation is a targeted revival even without a shared registry entry.
      if (c.code === NAMED_COUNTERS.called && opposing?.card === M.formula && opposing.location === 8 &&
          !opposing.resolved && opposing.targets?.length === 1) {
        const address = opposing.targets[0];
        const monster = graveTarget(address);
        if (monster && !chain.some(link => link.owner === 0 && !link.disabled && link.card === monster.code))
          return { code: monster.code, instance: address };
      }
      const code = namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
      if (code !== undefined) return { code };
    };
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn)) return -1;
      if (c.location === 8 && c.sequence !== undefined && c.sequence < 5 && id !== HAND_TRAPS.imperm && this.impermColumns.has(c.sequence)) return -1;
      if (c.location === 2 && id !== HAND_TRAPS.imperm && ((c.type ?? 0) & 6) && !((c.type ?? 0) & 0x80000) &&
          this.impermColumns.size > 0 &&
          ![0, 1, 2, 3, 4].some(seq => !this.impermColumns.has(seq) && !own.some(x => x.location === 8 && x.sequence === seq)))
        return -1;
      if (counterTarget(c)) return 330;
      if (id === NAMED_COUNTERS.called || id === NAMED_COUNTERS.crossout) return -1;
      if (id === X.smallWorld) return !this.drawLocked && canExtend && smallWorldRoute(own, search) ? 265 : -1;
      if (id === X.aggregator) return enemy.some(x=>[4,8].includes(x.location)&&face(x)&&
        (x.location===4?publicNegationTargetValue(x,frame)>0:
          publicRemovalInterruptionValue(x,{cards:state.cards,chains:chain})>0))?270:-1;
      if (id === M.superfactorial) return superfactorialScore(frame);
      if (id===M.sigma&&c.location===16&&factorialReady&&!this.drawLocked) {
        const remaining=superfactorialRoutes(state.cards,grave.filter(g=>!slot(g,c)));
        if (factorial.laplacian&&!remaining.laplacian ||
            factorial.negate&&!(remaining.alembertian||remaining.synchro)) return -1;
      }
      const mapApollousaAct = <T extends { code: number }>(x: T): T => x.code === 4280258 ? { ...x, code: 4280259 } : x;
      const supportActFrame: UtilityFrame = state.cards.some(x => x.code === 4280258) || chain.some(x => x.card === 4280258)
        ? {
            ...frame,
            cards: state.cards.map(mapApollousaAct),
            chains: chain.map(e => e.card === 4280258 ? { ...e, card: 4280259 } : e),
          }
        : frame;
      const support = cyberseSupportActivation(mapApollousaAct(c), n, supportActFrame, {
        ...cyberBudget, extend: canSummon(id===X.defenser?1:id===X.guardian?2:id===X.desave?16:c.location),
      });
      if (support !== undefined) return support;
      if (id === M.nabla) {
        if (c.location === 16) {
          const inBattle = state.phase >= 8 && state.phase <= 128;
          const emzCyberse = field.some(x => (x.sequence ?? 0) >= 5 &&
            (x.race === undefined || x.race === 0x1000000) &&
            (!this.extraAttack || !slot(x, this.extraAttack)));
          return ours && (state.phase === 4 || inBattle) && enemies.length > 0 && emzCyberse ? 280 : -1;
        }
        return canSummon(1) && field.length > 1 && !has(M.finalSigma, 4) ? 300 : -1;
      }
      if (id === M.multiplication)
        return c.location === 16
          ? 300
          : canExtend && field.some(x => x.code !== id && tuner(x) && x.level === 4) && !field.some(x => x.level === 8)
            ? 305
            : -1;
      if (id === M.division)
        return c.location === 16
          ? enemies.some(x => face(x) && (x.attack ?? 0) > 0 && publicMonsterTargetable(x, frame))
            ? 280
            : -1
          : canExtend && !terminal && hand.some(x => x.level === 4) && grave.some(x => x.level === 4)
            ? 250
            : -1;
      if (id === M.addition || id === M.subtraction) return canSummon(2) ? 275 : -1;
      if (id === M.balancer)
        return c.location === 4
          ? canExtend && hand.some(x => x.race === 0x1000000 && (x.level ?? 0) <= 4) && state.lp[0] > 1000
            ? 290
            : -1
          : canExtend
            ? 280
            : -1;
      if (id === M.alembertian && raw.description !== M.diameter * 16 + 1)
        return n <= 2 ? (this.drawLocked || n===2&&!own.some(x=>x.location===1&&boardAnswer(x)>0) ? -1 : n===2?325:280) : canExtend && !terminal ? 250 : -1;
      if (id === M.finalSigma || id === M.magma) return 280;
      if (id === M.lightDragon && raw.description !== M.diameter * 16 + 1) {
        if (c.location !== 4) return -1;
        if (n === 0) return enemies.some(x => face(x) && remove(x) > 0) ? 280 : -1;
        if (n === 1) return canExtend && grave.some(x => (x.type ?? 0) & 0x4000000) ? 280 : -1;
        return -1;
      }
      if (id === M.nayuta)
        return c.location === 2
          ? field.some(x => bosses.has(x.code))
            ? 240
            : -1
          : c.location === 16
            ? this.drawLocked
              ? -1
              : 260
            : 280;
      if (id === M.passcode) return canExtend ? 275 : -1;
      if (id === M.foolish)
        return canExtend &&
          !used(M.sigma) &&
          has(M.sigma, 1) &&
          !has(M.sigma, 16) &&
          !field.some(x => (x.sequence ?? 0) >= 5)
          ? 270
          : -1;
      if (id === M.roar)
        return !ours && state.phase >= 8 && state.phase <= 128 && enemies.some(x => face(x) && (x.position ?? 0) & 1)
          ? 260
          : -1;
      if (id === 25311006 || id === 24299458)
        return utilityPlans(frame, utilityContext).some(x => x.card === id && x.location === c.location) ? 310 : -1;
      if (id === M.mining && !canExtend) return -1;
      if (id === M.upstart) return this.drawLocked ? -1 : 320;
      if (id === M.diameter && c.location === 4 && n === 0 && !canSummon(16)) return -1;
      const summonSource = [M.formula,M.splash,M.transcode].includes(id as never) || id === M.diameter && n === 0 ? 16 : c.location;
      const cyber = cyberseActivation({ ...c, description: raw.description }, n, frame,
        { ...cyberBudget, extend: canSummon(summonSource) });
      if (cyber !== undefined) return cyber;
      if (isDrawTax(id) && (this.drawLocked || this.ownTax || chain.some(x=>x.owner===0&&!x.disabled&&isDrawTax(x.card)))) return -1;
      if (id === DRAW_HAND_TRAPS.droll && state.phase === 512) return -1;
      if (id===DRAW_HAND_TRAPS.nyalus && state.phase>=256 &&
        !chain.some(x=>x.owner===1&&!x.disabled&&!x.resolved&&(publicEffectRevivesFromGrave(x)||x.location===32&&publicEffectSpecialSummons(x)))) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours && !terminal,
        protectBoard: terminal,
        preserveLightRoute: false,
        priorityFieldTargets: bosses,
        breakingBoard: ours,
        minimumFieldThreat: 80,
        minimumAshThreat: 80,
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
      const protection = spellProtectionScore(c, frame);
      if (protection !== undefined) return protection;
      const board = boardSpellScore(c, frame, {
        drawLocked: this.drawLocked,
        drawProhibited: false,
        ownValue: handValue,
      });
      if (board !== undefined) return preSummonSpellPriority(c, frame, id === M.desires && board > 0 ? 270 : board);
      const trap = controlTrapScore(
        c,
        frame,
        bosses,
        starters,
        0,
        this.pendingSummon && detail(this.pendingSummon),
        this.recentSummon,
      );
      if (trap !== undefined) return trap;
      if (id === M.upstart || id === M.desires) return this.drawLocked ? -1 : 220;
      return -1;
    };
    const attackPosition = (c: Card) => !!((c.position ?? 0) & 1);
    const attackerAllowed = (c: Card) => !this.circularRestriction || !this.firstAttacker || slot(c,this.firstAttacker);
    const hasExtraAttack = (c: Card) => this.extraAttack && slot(c,this.extraAttack);
    const canDirect = (c: Card) => attackerAllowed(c) && !this.noDirect &&
      !this.attackedBodies.has(`${c.controller}:${c.location}:${c.sequence}`) && (!!c.direct || enemies.length===0);
    const nayutaBoost = (a: Card) => {
      if (this.nayutaBattleUsed) return 0;
      const equipped = own.some(c=>c.location===8&&c.code===M.nayuta&&face(c)&&
        (c.equippedTo||this.nayutaEquip ? slot(a,(c.equippedTo??this.nayutaEquip)!) : field.length===1));
      if (!equipped) return 0;
      const deck = own.filter(c=>c.location===1&&monsters.has(c.code));
      const doubling = !this.multiplicationGraveUsed&&(a.sequence??0)>=5;
      return Math.max(0,...deck.map(c=>(c.attack??0)+(doubling&&c.code===M.multiplication?(a.attack??0)+(c.attack??0):0)));
    };
    const equippedTargets = new Set([...this.equips.values()].map(t => `${t.controller}:${t.location}:${t.sequence}`));
    const battleCard = (c: Card): Card => {
      const key = `${c.controller}:${c.location}:${c.sequence}`;
      const eqTarget = c.location === 8 ? this.equips.get(key) : undefined;
      const isEquipped = Boolean((c as { equipped?: boolean }).equipped) || c.location === 4 && equippedTargets.has(key);
      if (!eqTarget && !isEquipped) return c;
      return { ...c, ...(isEquipped ? { equipped: true } : {}), ...(eqTarget ? { equipTarget: eqTarget, equippedTo: eqTarget } : {}) } as Card;
    };
    const battleCards = this.equips.size ? state.cards.map(battleCard) : state.cards;
    const damage = (a: Card, b: Card) => {
      const target = battleCard(b);
      const boosted = { ...a, attack: (a.attack ?? 0) + (face(target) ? nayutaBoost(a) : 0) };
      if (!attackerAllowed(a) || publicBattleAttackValue(boosted, target, { cards: battleCards }) <= 0) return -1;
      if (!attackPosition(target)) return 0;
      const multiplier = a.code === M.finalSigma && (a.sequence ?? 0) >= 5 && !((a.status ?? 0) & 1) ? 2 : 1;
      return Math.max(0, (boosted.attack - (target.attack ?? 0)) * multiplier);
    };
    const battle = (a: Card, b: Card) => {
      const dealt = damage(a, b);
      if (dealt < 0) return -1;
      const defenderStat = (b.position ?? 0) & 12 ? (b.defense ?? (b.code ? 0 : 1850)) : (b.attack ?? 0);
      const next = hasExtraAttack(a) && !this.completedAttacks.has(`${a.controller}:${a.location}:${a.sequence}`) &&
        (a.attack ?? 0) + (face(b) ? nayutaBoost(a) : 0) > defenderStat
        ? Math.max(0, ...enemies.filter(x => !slot(x, b)).map(x => damage(a, x))) : 0;
      return dealt + next + 1;
    };
    const attackTarget = this.awaitingAttackTarget && p.opcode===15 && this.hint===549 && !this.attackFinished && this.attacker &&
      isBattleAttackTargetPrompt(ours,state.phase>=8&&state.phase<=128,chain.length,p.min??0,p.max??0,
        (p.cards??[]) as (Card & {sequence:number})[]);
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        candidates: p.cards ?? p.choices ?? p.places,
        answer,
        reason,
        hand: hand.map(c => c.code),
        field: field.map(c => c.code),
      });
      return { answer, reason };
    };
    const choose = (o: Choice) => {
      if (o.card) {
        this.awaitingAttackTarget = false;
        if (o.card.code === X.smallWorld) this.smallWorld = smallWorldRoute(own, search);
        this.active = detail(o.card);
        if (['发动', '连锁发动'].includes(o.label)) {
          const target = counterTarget(this.active);
          if (o.card.code === NAMED_COUNTERS.called) this.calledTarget = target;
          if (o.card.code === NAMED_COUNTERS.crossout) this.announced = target?.code;
        }
        const plan = utilityPlans(frame, utilityContext).find(
          x => x.card === o.card!.code && x.location === o.card!.location,
        );
        if (plan) {
          this.utilityQueue = [...plan.selectors];
          this.utilitySource = o.card.code;
        }
        if (o.label === '通常召唤') this.normalUsed = true;
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        if (o.label === '攻击') {
          this.awaitingAttackTarget = true;
          this.hint = 0;
          this.attackFinished = false;
          this.attacker = detail(o.card);
          this.firstAttacker ??= this.attacker;
          this.attacked = true;
          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        }
      }
      return emit({ value: o.value }, 'rank legal Mathmech routes and shared responses');
    };
    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');
    if (p.opcode === 11 && ours && state.turn > 1) {
      const attackers = field.filter(c=>attackPosition(c)&&attackerAllowed(c));
      const directDamage = enemies.length ? 0 : this.circularRestriction
        ? Math.max(0,...attackers.filter(canDirect).map(c=>c.attack??0))
        : attackers.filter(canDirect).reduce((n,c)=>n+(c.attack??0),0);
      const monsterDamage = Math.max(0,...attackers.flatMap(a=>enemies.map(b=>battle(a,b)-1)));
      const phase = p.choices?.find(o=>o.label==='进入战斗阶段');
      if (phase && Math.max(directDamage,monsterDamage)>=state.lp[1]) return choose(phase);
    }
    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation({ ...o.card!, description: o.descriptionId ?? o.card!.description });
          if (o.label === '特殊召唤' && canSummon(c.location)) score = c.location === 64 ? rank(c) : 240;
          if (o.label === '特殊召唤' && id === M.alembertian && canExtend && extraMaterials(field,[])) score=330;
          if (o.label === '通常召唤' && (c.level ?? 0) <= 4)
            score = !(normalTax && (taxStop || this.taxedDraws >= 2))
              ? id === X.defenser
                ? 292
                : id === M.diameter && grave.some(x => monsters.has(x.code))
                  ? 290
                  : id === M.nabla
                    ? 285
                    : id === M.balancer
                      ? 295
                      : id === M.multiplication && field.some(tuner)
                        ? 280
                        : monsters.has(id)
                          ? 230
                          : c.race === 0x1000000
                            ? 220
                            : -1
              : -1;
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536))
            score = id===M.superfactorial&&factorialReady&&this.enemyTaxes.size?320:35;
          if (
            o.label === '改变表示形式' &&
            (!face(c) || ((c.position ?? 0) & 4 && (c.attack ?? 0) > 0 && state.turn > 1))
          )
            score = 45;
          if (o.label === '攻击') score = Math.max(canDirect(c) ? (c.attack ?? 0) : -1,
            ...enemies.map(x => battle(c, x)));
          return { o, score };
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
      const nested = typeof p.card?.description === 'number' ? p.card.description : undefined;
      const genericTrigger = p.description === undefined || p.description === 0 || p.description === 221;
      let description = genericTrigger ? nested ?? p.description : p.description;
      if (code === M.lightDragon && description === 96) {
        const dragon = p.card ? detail(p.card) : field.find(c => c.code === M.lightDragon);
        const materials = dragon?.overlays?.length ?? 1;
        // Replacement can protect any face-up monster caught by a board wipe.
        const targets = resolving && !publicEffectClearsBoard(resolving) ? resolving.targets : undefined;
        const threatened = targets?.length ? field.filter(c => targets.some(target => slot(c, target))) : field;
        const savedValue = Math.max(0, ...threatened.map(c =>
          100 + (c.attack ?? 0) / 20 + (bosses.has(c.code) || c.code === M.lightDragon ? 100 : 0)));
        const materialValue = materials > 1 ? 60 : 120;
        return emit({ value: Number(materials > 0 && savedValue > materialValue) }, 'compare protected monsters with Light Dragon material');
      }
      const card = p.card ?? (code === M.lightDragon ? field.find(c => c.code === code) : undefined);
      if (card) {
        if (code === M.lightDragon && (description === undefined || description === 0 || description === 221))
          description = code * 16 + 1;
        const actor = { ...card, code: code ?? card.code, description };
        return activation(actor) > 0
          ? choose({ value: 1, label: '发动', card: actor })
          : emit({ value: 0 }, 'decline optional effect');
      }
    }
    if (p.opcode === 13) {
      if (p.description===30||p.description===31) {
        const attacker = this.attacker && field.find(c=>slot(c,this.attacker!));
        if (!attacker || !ours || chain.some(c=>!c.resolved&&!c.disabled)) return emit({value:0},'no current attack to continue');
        const targets = Math.max(-1,...enemies.map(c=>damage(attacker,c)));
        const direct = !this.noDirect && (p.description===31 || !enemies.length || !!this.attacker?.direct);
        const proceed=p.description===30?direct||targets>=0:direct&&(attacker.attack??0)>=targets;
        if(p.description===30)this.awaitingAttackTarget=proceed;
        return emit({value:Number(proceed)},
          'compare replay and direct damage with safe monster targets');
      }
      return emit({ value: 1 }, 'accept native continuation');
    }
    if (p.opcode === 14) {
      let desc: number | undefined;
      if (source === M.superfactorial) {
        const synchro = !factorial.laplacian && !factorial.alembertian && factorial.synchro;
        const option = (n: number) => p.choices?.find(o=>Number(o.descriptionId??o.label)===M.superfactorial*16+n);
        const mode = option(synchro?0:1) ?? option(synchro?1:0);
        if (!mode) throw new Error('Missing native Superfactorial mode');
        this.superfactorialSynchro = mode===option(0);
        return emit({value:mode.value},'choose legal Superfactorial route');
      }
      if (source === M.laplacian) desc = M.laplacian * 16 + (enemies.length ? 1 : 2);
      const o = p.choices?.find(o => Number(o.descriptionId ?? o.label) === desc) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'select offered effect branch');
    }
    if (p.opcode === 23) {
      const found = solveSelectSum(p);
      if (found) return emit({ indices: found }, 'native synchro level sum');
      return;
    }
    if (p.opcode === 142 && this.announced) return emit({ value: this.announced }, 'declare observed name');
    if ([18, 24].includes(p.opcode)) {
      const places = (p.places ?? [])
        .map((c, i) => ({
          c,
          i,
          value:
            c.controller === 0 && c.location === 4
              ? c.sequence >= 5
                ? this.summonTarget === M.finalSigma
                  ? 200
                  : (own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000
                    ? 100
                    : -100
                : 50 - Math.abs(c.sequence - 2)
              : c.controller === 0 && c.location === 8 &&
                blockedColumn(c.sequence)
                ? -500 : 0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit(
        { indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) },
        'reserve extra monster zone for protected Synchro or link',
      );
    }
    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = (ours && state.turn > 1) || (c?.attack ?? 0) >= (c?.defense ?? 0);
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }
    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order native cards');
    if (
      p.opcode === 26 &&
      p.finishable &&
      !(source===M.superfactorial&&!this.superfactorialSynchro&&(p.selected?.length??0)<3&&(p.max??3)>=3&&
        superfactorialRoutes(state.cards,[...(p.selected??[]),...(p.cards??[])]).laplacian) &&
      !(source===M.alembertian&&this.active?.location===64&&(p.selected?.length??0)<4&&
         extraMaterials((p.cards??[]).map(detail),(p.selected??[]).map(detail))) &&
      !(
        source === M.division &&
        this.hint === 509 &&
        (p.selected?.length ?? 0) < 2 &&
        (p.cards ?? []).some(c => !(p.selected ?? []).some(x => x.location === c.location))
      )
    )
      return emit({ cancel: true }, 'finish legal materials');
    if (source === NAMED_COUNTERS.called && this.resolving === undefined && [15, 26].includes(p.opcode)) {
      const target = this.calledTarget;
      if (!target) throw new Error('Called by the Grave has no bound activation target');
      const index = p.cards?.findIndex(c => c.controller === 1 && c.location === 16 &&
        c.code === target.code && (!target.instance || slot(c, target.instance))) ?? -1;
      if (index < 0) throw new Error('Called by the Grave target is missing from the native selection');
      return emit({ indices: [index] }, 'banish the graveyard target bound to Called by the Grave');
    }
    if (p.cards?.length && [15, 20, 26].includes(p.opcode)) {
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (source === X.smallWorld && this.smallWorld?.length) return id === this.smallWorld[0] ? 10000 : -1000;
        if (attackTarget) return battle(this.attacker!,c);
        if (source===M.superfactorial && loc===16)
          return superfactorialMaterialValue(c,this.superfactorialSynchro,p.selected??[]);
        if (source===X.terrahertz && id===X.aggregator && [1,64].includes(loc) &&
            !enemy.some(x=>[4,8].includes(x.location)&&face(x)&&(x.location===4?
              publicNegationTargetValue(x,frame)>0:publicRemovalInterruptionValue(x,{cards:state.cards,chains:chain})>0))) return -1000;
        if (source===X.aggregator && [4,8].includes(loc))
          return c.controller===1&&face(c)?Math.max(publicNegationTargetValue(c,frame),
            publicRemovalInterruptionValue(c,{cards:state.cards,chains:chain})):-1000;
        const mapApollousaSel = <T extends { code: number }>(x: T): T => x.code === 4280258 ? { ...x, code: 4280259 } : x;
        const supportSelFrame: UtilityFrame = state.cards.some(x => x.code === 4280258) || chain.some(x => x.card === 4280258)
          ? {
              ...frame,
              cards: state.cards.map(mapApollousaSel),
              chains: chain.map(e => e.card === 4280258 ? { ...e, card: 4280259 } : e),
            }
          : frame;
        const support = cyberseSupportSelection(mapApollousaSel(c), source === 4280258 ? 4280259 : source, this.hint, supportSelFrame);
        if (support !== undefined) return support;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (source === DD_CROW || (source !== undefined && BYSTIALS.includes(source)))
          return graveInterruptionTargetValue(c, frame);
        if ([HAND_TRAPS.imperm, 97268402, 52038441].includes(source as never) && c.controller === 1)
          return (
            publicNegationTargetValue(c, frame) + (opposing?.card === id && opposing.sequence === c.sequence ? 300 : 0)
          );
        if (source === 14087893 || source === 27243130) return spellProtectionTarget(c, source, frame);
        if (source === M.subtraction && loc === 4)
          return c.controller === 1 ? (c.attack ?? 0) + 10000 : -(c.attack ?? 0);
        if (source === M.addition && loc === 4) return c.controller === 0 ? (c.attack ?? 0) + 10000 : -(c.attack ?? 0);
        if (source === M.division && loc === 4 && this.hint !== 500)
          return c.controller === 1
            ? (publicMonsterTargetable(c, frame) ? (c.attack ?? 0) + 10000 : -5000)
            : -10000 - (bosses.has(id) ? 5000 : (c.attack ?? 0));
        if (c.controller === 1) return remove(c);
        if (source === M.multiplication && loc === 4)
          return loc === 4 && c.level === 4
            ? id === M.multiplication
              ? 2000
              : tuner(c)
                ? -100
                : 500
            : (c.attack ?? 0);
        if (source === M.nabla && loc === 4)
          return this.hint === 500 ? (id === M.nabla ? -500 : bosses.has(id) ? -1000 : 500)
            : (id===M.finalSigma&&(c.sequence??0)>=5 ? 5000 : 0)+(c.attack ?? 0);
        if (source === M.nabla && loc === 1) return id === M.multiplication && field.some(tuner) ? 2000 : search(c);
        if (source === M.alembertian && loc === 1) return search(c);
        if (source === M.alembertian && [2, 16].includes(loc))
          return search(c) + (id === M.nabla && !used(M.nabla) ? 1000 : 0);
        if (source === M.formula && loc === 16) return search(c);
        if (source === M.lightDragon && loc === 16 && (c.type ?? 0) & 0x4000000)
          return (c.attack ?? 0) + (c.link ?? 0) * 300;
        if (source === M.foolish && loc === 1) return id === M.sigma ? 1000 : 0;
        if (source === M.nayuta && loc === 4) return (c.attack ?? 0) + (id === M.finalSigma ? 5000 : 0);
        if (source === M.nayuta && loc === 1)
          return id === M.multiplication && !this.multiplicationGraveUsed && (this.attacker?.sequence??0)>=5 ? 3000 :
            id === M.nabla && !this.nablaGraveUsed && enemies.length>1 ? 2500 : (c.attack ?? 0);
        const cyber = cyberseSelection(c, source, this.hint, frame, cyberBudget);
        if (cyber !== undefined) return cyber;
        if (loc === 1) return search(c);
        if (loc & 128) return id === M.sigma ? 1000 : id === M.nabla ? 900 : 100;
        if (loc === 4) {
          if (bosses.has(id) || id === 4280258) return -1000;
          if (this.summonTarget===M.heatsoul&&id===M.circular&&has(M.superfactorial,2)&&!has(M.circular,16))
            return 850;
          if ((c.type ?? 0) & 0x4000000) return 1000 + (c.link ?? 0) * 10;
          return id === M.alembertian ? 900 : monsters.has(id) ? 500 : 600;
        }
        if (loc === 64) return rank(c);
        if (loc === 2) return -handValue(c) + (id === M.sigma && !used(M.sigma) ? 500 : 0);
        return search(c);
      };
      const ranked = p.cards.map((c, i) => ({ c, i, v: value(c) })).sort((a, b) => b.v - a.v);
      if (p.opcode === 20) {
        const need = Math.max(1, p.min ?? 1), limit = Math.min(p.cards.length, Math.max(1, p.max ?? p.cards.length));
        const pool = ranked.map(x => ({ i: x.i, v: x.v, w: Math.max(1, (x.c as Card & { tribute?: number }).tribute ?? 1) }));
        let best: { indices: number[]; score: number } | undefined;
        const dfs = (at: number, chosen: number[], sum: number, score: number) => {
          if (sum >= need) { if (!best || score > best.score || (score === best.score && chosen.length < best.indices.length)) best = { indices: [...chosen], score }; return; }
          if (chosen.length >= limit || at >= pool.length) return;
          dfs(at + 1, [...chosen, pool[at].i], sum + pool[at].w, score + pool[at].v);
          dfs(at + 1, chosen, sum, score);
        };
        if (pool.length <= 16) dfs(0, [], 0, 0);
        if (!best) {
          const picked: number[] = []; let sum = 0;
          for (const x of [...pool].sort((a, b) => b.w - a.w || b.v - a.v)) {
            if (picked.length >= limit) break;
            picked.push(x.i); sum += x.w; if (sum >= need) break;
          }
          if (sum >= need) best = { indices: picked, score: 0 };
        }
        if (best) return emit({ indices: best.indices }, 'select weighted tribute materials');
        if (p.cancelable) return emit({ cancel: true }, 'cancel unpayable tribute selection');
      }
      const count =
        p.opcode === 26
          ? 1
          : source === M.superfactorial && p.cards.some(c => c.location === 16)
            ? Math.min(p.cards.length, p.max ?? 3, this.superfactorialSynchro?2:factorial.laplacian?3:2)
            : source === M.laplacian && this.hint === 519
              ? Math.min(3, p.max ?? 3)
              : Math.max(1, p.min ?? 1);
      if (attackTarget) this.awaitingAttackTarget=false;
      if (source === X.smallWorld && this.smallWorld?.length) this.smallWorld.shift();
      if (source===M.nabla && (resolving?.location??this.active?.location)===16 && ranked[0]?.c.location===4)
        this.nablaTarget=ranked[0].c;
      return emit(
        { indices: ranked.slice(0, count).map(x => x.i) },
        'select resources, legal materials and public targets',
      );
    }
    return;
  }
}
