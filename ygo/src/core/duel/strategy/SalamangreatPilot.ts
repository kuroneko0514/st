import { CardPolicy } from './SharedCardPolicy.ts';
import type { NativePrompt } from '../NativeDuelClient.ts';
// @ts-ignore The Node test runner requires .ts, which the root tsconfig does not enable.
import { sourceFieldSendable, sourceSelectionMax } from '../SourceSelection.ts';
import {GENERIC_HANDTRAPS, isBattleAttackTargetPrompt, solveSelectSum} from './SharedPilotGuardrails.ts';
import {CYBERSE as C,MATHMECH_BODIES,cyberseActivation,cyberseExtra,cyberseSelection} from './SharedCyberseEngine.ts';
import { spellProtectionScore, spellProtectionTarget, barrierDeclaration } from './SharedSpellTactics.ts';
import { artworkCode, artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  publicEffectClearsBoard,
  publicMonsterTargetable,
  sharedCounterRegistry,
  publicSelectionDetails,
  publicEffectRevivesFromGrave,
  publicEffectSpecialSummons,
  choosePublicCounter,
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

export const SALAMANGREAT = {gazelle:26889158,spinny:52277807,foxy:94620082,jaguar:56003780,falco:20618081,fowl:89662401,debug:16188701,circle:52155219,sanctuary:1295111,roar:51339637,rage:14934922,will:64178424,bale:14812471,wolf:87871125,leo:41463181,stallio:87327776,hita:48815792,phoenix:2857636,borreload:31833038,borrelsword:85289965,tornado:6983839,foolish:81439173,fire:11962031,weasel:57357130,soul:74652966,raging:57134592,pyro:31313405,princess:2772337,charge:83533296,horse:74168099,zeal:45112597,meer:67225377,bunny:60303245} as const;
const S=SALAMANGREAT;
const monsters=new Set<number>([S.gazelle,S.spinny,S.foxy,S.jaguar,S.falco,S.fowl,S.fire,S.weasel,S.meer]);
const links=new Set<number>([S.bale,S.wolf,S.leo,S.raging,S.pyro,S.bunny]);
const starters=new Set<number>([...monsters,S.debug,S.circle,S.foolish,S.will]);
const bosses=new Set<number>([S.wolf,S.leo,S.borreload,S.borrelsword,S.raging,S.pyro,C.heatsoul,C.access]);
type Card = UtilityCard & {
  overlays?: number[];
  level?: number;
  link?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  destructible?: boolean;
  immune?: boolean;
  battleIndestructible?: boolean;
  targetable?: boolean;
  disabled?: boolean;
  available?: number;
  baseAttack?: number;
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
type State = { turn: number; turnPlayer: number; phase: number; lp: number[]; cards: Card[]; prompt?: Prompt; events?: readonly unknown[] };
type Message = { opcode: number; raw: string; index?: number };
type Answer = { value: number } | { indices: number[] } | { counts: number[] } | { cancel: true };
type Link = PublicEffect & { resolved?: boolean };
type Address = Pick<UtilityCard, 'controller' | 'location' | 'sequence'>;
const slot = (a: Address, b: Address) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const monsterSlot = (controller: number, sequence?: number) => `${controller}:${sequence}`;
const mainColumn = (controller: number, sequence: number) => controller === 0 ? sequence : 4 - sequence;
const FIRE = 4;
const REASON_LINK = 0x10000000;
const attribute = (c: Card) => c.attribute ??
  (c.code === C.heatsoul || monsters.has(c.code) || links.has(c.code) || c.code === S.stallio ? FIRE : undefined);
const choiceCard = (o: Choice, c: Card): Card => ({
  ...c,
  description: o.descriptionId ?? (typeof c.description === 'number' ? c.description : undefined),
});
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

const mathmechSynchro = 15248594; // Geomathmech Magma
const mathmechTuners = new Set<number>([C.sigma, C.nabla]);

export function superfactorialRoutes(cards: readonly Card[], gravePool?: readonly Card[]) {
  const own = cards.filter(c => c.controller === 0);
  const available = (gravePool ?? own).filter(c =>
    c.controller === 0 && c.location === 16 && MATHMECH_BODIES.has(c.code));
  const names = new Set(available.map(c => c.code));
  const zones = 5 - own.filter(c => c.location === 4 && (c.sequence ?? 0) < 5).length;
  const extra = (code: number) => own.some(c => c.location === 64 && c.code === code);
  return {
    laplacian: zones >= 3 && names.size >= 3 && extra(C.laplacian),
    alembertian: zones >= 2 && names.size >= 2 && extra(C.alembertian),
    negate: names.has(C.diameter),
    synchro: zones >= 2 && extra(mathmechSynchro) &&
      available.some(t => mathmechTuners.has(t.code) || !!((t.type ?? 0) & 0x1000)) &&
      available.some(t => !mathmechTuners.has(t.code) && !((t.type ?? 0) & 0x1000)),
  };
}

export function superfactorialScore(frame: UtilityFrame): number {
  const routes = superfactorialRoutes(frame.cards);
  const hasTarget = frame.cards.some(c => c.controller === 1 && [4, 8].includes(c.location));
  return frame.turnPlayer === 1 && (routes.laplacian && hasTarget ||
    routes.negate && (routes.alembertian || routes.synchro) && frame.phase >= 4 &&
      (hasTarget || frame.phase >= 8 || frame.chains.some(link =>
        link.owner === 1 && !link.resolved && !link.disabled))) ? 250 : -1;
}

export function superfactorialMaterialValue(c: Card, synchro: boolean, selected: readonly Card[]): number {
  if (!MATHMECH_BODIES.has(c.code) || selected.some(x => x.code === c.code)) return -1000;
  const tuner = (x: Card) => mathmechTuners.has(x.code) || !!((x.type ?? 0) & 0x1000);
  if (synchro && selected.some(x => tuner(x) === tuner(c))) return -1000;
  return c.code === C.diameter ? 1000 : tuner(c) ? 950 : 900;
}

export class SalamangreatPilot {
  private readonly cardPolicy = new CardPolicy();
  private barrierChoice?: number;
  private calledInstance?: ReturnType<typeof calledRevivalTargetInstance>;
  private protectedInstance?: Card;
  private readonly impermColumns = new Set<number>();
  private pendingImperm = new Map<number, number>();
  private turn = 0;
  private mirrorSeat = 0;
  private battlePair?: [PublicTarget, PublicTarget];
  private attackedBodies=new Set<string>();
  private reincarnated = new Map<string, number>();
  private relinked = new Set<number>();
  private linkMaterials = new Set<number>();
  private pendingReincarnation = false;
  private fireEffectsOnly = false;
  private fireSummonsOnly = false;
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalUsed = false;
  private drawLocked = false;
  private ownTax = false;
  private enemyTaxes = new Set<number>();
  private taxedDraws = 0;
  private noDirect = false;
  private superfactorialSynchro = false;
  private finishingMaterials: Card[] = [];
  private named = new PublicNamedNegation();
  private announced?: number;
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
  readonly trace: any[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }
  status() {
    return { program: 'salamangreat', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number, experiment: boolean) {
    if (turn !== this.turn) {
      this.turn = turn;
      this.impermColumns.clear();
      this.pendingImperm.clear();
    }
    // The lab snapshot has an events list and its history starts at the native first turn.
    // MOVE is already projected there, but SWAP is still in the original seat coordinates.
    if (experiment) {
      const firstTurn = messages.find(m => m.opcode === 40);
      if (firstTurn?.raw === '2801') this.mirrorSeat = 1;
    }
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.awaitingAttackTarget = false;
        this.impermColumns.clear();
        this.pendingImperm.clear();
        this.battlePair = undefined;
        this.used.clear();this.attackedBodies.clear();this.enemyTaxes.clear();this.taxedDraws=0;this.attacker=undefined;
        this.relinked.clear();
        this.linkMaterials.clear();
        this.finishingMaterials = [];
        this.pendingReincarnation = this.fireEffectsOnly = this.fireSummonsOnly = false;
        this.enemyUsed.clear();
        this.normalUsed = this.drawLocked = this.ownTax = this.noDirect = this.attacked = this.attackFinished = false;
      }
      if (m.opcode === 50 && b.length >= 13) {
        const code = v.getUint32(1, true) & 0x7fffffff;
        const from = monsterSlot(b[5], b[7]);
        const to = monsterSlot(b[9], b[11]);
        const marked = b[6] === 4 && this.reincarnated.get(from) === code;
        if (marked) this.reincarnated.delete(from);
        if (b[10] === 4) {
          if (marked && (b[12] & 5)) this.reincarnated.set(to, code);
          else this.reincarnated.delete(to);
        }
        if (b[6] === 4 && links.has(code) && b.length >= 17 && (v.getUint32(13, true) & REASON_LINK))
          this.linkMaterials.add(code);
      }
      if (m.opcode === 55) {
        if (b.length !== 17 || b[0] !== 55 || ![5, 13].every(at =>
          b[at] <= 1 && [4, 8].includes(b[at + 1]) &&
          b[at + 2] <= (b[at + 1] === 4 ? 6 : 7) && [1, 2, 4, 5, 8, 10].includes(b[at + 3])) ||
          b[5] === b[13] && b[6] === b[14] && b[7] === b[15])
          throw Error('Salamangreat malformed native SWAP');
        const endpoints = [5, 13].map(at => ({
          slot: monsterSlot(b[at] ^ this.mirrorSeat, b[at + 2]),
          code: artworkCode(v.getUint32(at - 4, true) & 0x7fffffff),
          monster: b[at + 1] === 4,
          faceUp: !!(b[at + 3] & 5),
        }));
        const marked = endpoints.map(e => e.monster && this.reincarnated.get(e.slot) === e.code);
        endpoints.forEach(e => { if (e.monster) this.reincarnated.delete(e.slot); });
        endpoints.forEach((e, i) => {
          if (marked[i] && e.faceUp && endpoints[1 - i].monster)
            this.reincarnated.set(endpoints[1 - i].slot, e.code);
        });
      }
      if (m.opcode === 110 && b.length === 9) {
        const address = (i: number) => ({ controller: b[i] ^ this.mirrorSeat, location: b[i + 1], sequence: b[i + 2] });
        this.battlePair = [address(1), address(5)];
      }
      if (m.opcode === 113 || m.opcode === 114) this.battlePair = undefined;
      if (m.opcode === 2 && b.length === 7 && b[1] === 11 && this.resolving !== undefined) {
        const trap = this.chains.get(this.resolving);
        if (trap?.card === HAND_TRAPS.imperm && trap.location === 8 && !trap.disabled &&
            trap.sequence !== undefined && trap.sequence < 5 && v.getUint32(3, true) === 1 << (8 + trap.sequence))
          this.pendingImperm.set(this.resolving, mainColumn(trap.owner, trap.sequence));
      }
      if (m.opcode === 90 && b.length >= 3 && b[1] === 1 && this.enemyTaxes.size) this.taxedDraws += b[2];
      if (m.opcode === 114) this.awaitingAttackTarget = false;
      if (m.opcode === 114) { this.attackFinished = true; this.attacker = undefined; }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9) {
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
        this.pendingReincarnation = m.opcode === 62 && this.linkMaterials.has(this.pendingSummon.code);
        this.linkMaterials.clear();
      }
      if (m.opcode === 61 || m.opcode === 63) {
        const summoned = this.pendingSummon;
        if (m.opcode === 63 && summoned?.location === 4 && this.pendingReincarnation) {
          this.reincarnated.set(monsterSlot(summoned.controller, summoned.sequence), summoned.code);
          if (summoned.controller === 0) this.relinked.add(summoned.code);
        }
        if (m.opcode===63&&summoned?.controller===0) this.finishingMaterials=[];
        this.recentSummon = summoned;
        this.pendingSummon = undefined;
        this.pendingReincarnation = false;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6] });
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if (b[9] === 0) this.used.add(`${card}:${n}`);
        else this.enemyUsed.add(`${card}:${n}:${b[6]}`);
      }
      if (m.opcode === 83) {
        if (b.length < 2 || b[0] !== 83 || b.length !== 2 + 4 * b[1])
          throw Error('Salamangreat malformed native BECOME_TARGET');
        const link = this.resolving === undefined ? [...this.chains.values()].at(-1) : this.chains.get(this.resolving);
        const targets = [...(link?.targets ?? [])];
        for (let i = 2; i < b.length; i += 4) {
          const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
          if (target.controller > 1) throw Error('Salamangreat invalid target controller');
          if (!targets.some(t => slot(t, target))) targets.push(target);
        }
        if (link && !link.resolved) link.targets = targets;
      }
      if (m.opcode === 72) this.resolving = b[1];
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) {
          link.disabled = true;
        }
      }
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          const column = this.pendingImperm.get(b[1]);
          if (column !== undefined) this.impermColumns.add(column);
          if (link.owner === 0 && link.effect === 0) {
            if (link.card === S.stallio && link.location === 4) this.fireEffectsOnly = true;
            if (link.card === S.fire && link.location === 4) this.fireSummonsOnly = true;
          }
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner === 0 && link.card === 29301450 && link.effect === 0) this.noDirect = true;
          if (isDrawTax(link.card)) {
            if (link.owner === 0) this.ownTax = true;
            else this.enemyTaxes.add(link.card);
          }
        }
        this.pendingImperm.delete(b[1]);
        if (link) link.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.calledInstance = this.protectedInstance = undefined;
        this.pendingImperm.clear();
        this.utilityQueue = [];
        this.utilitySource = undefined;
        this.slumberSelected = 0;
      }
    }
    this.cursor = messages.length;
  }
  answer(state:State,messages:Message[]):{answer:Answer;reason:string}|undefined {
    state=artworkView(state);messages=artworkMessages(messages);this.observe(messages,state.turn,Array.isArray(state.events));
    const p=state.prompt;if(!p||(p.player!==undefined&&p.player!==0)||p.retry)return;
    const cardDecision = this.cardPolicy.answer(state, messages);
    if (cardDecision) return cardDecision;
    const own=state.cards.filter(c=>c.controller===0),enemy=state.cards.filter(c=>c.controller===1);
    const field=own.filter(c=>c.location===4&&face(c)),hand=own.filter(c=>c.location===2),grave=own.filter(c=>c.location===16),enemies=enemy.filter(c=>c.location===4);
    const has=(id:number,loc:number)=>own.some(c=>c.code===id&&c.location===loc),used=(id:number,n=0)=>this.used.has(`${id}:${n}`);
    const detail=(c:Card)=>publicSelectionDetails(this.confirmed.card(c),state.cards);
    const isReincarnated = (c: Card) => c.location === 4 && face(c) &&
      this.reincarnated.get(monsterSlot(c.controller, c.sequence)) === c.code;
    const nonFire = (c: Card) => {
      const attr = attribute(c);
      return attr !== undefined && !(attr & FIRE);
    };
    const summonAllowed = (c: Card) => !this.fireSummonsOnly || !nonFire(c);
    const chain=[...this.chains.values()],last=chain.at(-1),opposing=last?.owner===1&&!last.disabled&&!last.resolved?last:undefined;
    const resolving=this.resolving===undefined?undefined:this.chains.get(this.resolving);
    const source=resolving?.owner===0?resolving.card:this.active?.code??p.code;
    const frame:UtilityFrame={...state,used:this.used,enemyUsed:this.enemyUsed,chains:chain};
    const ours = state.turnPlayer === 0;
    const factorial = superfactorialRoutes(state.cards);
    const terminal = field.some(c => links.has(c.code)) && own.some(c => [2, 8].includes(c.location) &&
      [S.roar, S.rage].includes(c.code as never)) || has(S.raging, 4) ||
      has(S.princess, 16) && field.some(c => attribute(c) === FIRE) ||
      has(C.superfactorial, 8) && (factorial.laplacian || factorial.negate && (factorial.alembertian || factorial.synchro));
    const drawCost = (location: number) => this.drawLocked ? 0 :
      Number(this.enemyTaxes.has(HAND_TRAPS.maxx)) +
      Number([1, 64].includes(location) && this.enemyTaxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(location === 2 && this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number([16, 32].includes(location) && this.enemyTaxes.has(DRAW_HAND_TRAPS.nyalus));
    const canSummon = (...origins: number[]) => {
      const draws = origins.reduce((sum, location) => sum + drawCost(location), 0);
      return !draws || !terminal && this.taxedDraws + draws <= 2;
    };
    const canExtend = canSummon(64);
    const mathmechBeforeFire = !this.fireEffectsOnly && !this.fireSummonsOnly && canExtend &&
      has(C.alembertian, 64) && own.some(c => c.code === C.superfactorial && [2, 8].includes(c.location)) &&
      own.some(c => c.code === C.diameter && [2, 4, 16].includes(c.location)) &&
      (field.filter(c => MATHMECH_BODIES.has(c.code)).length >= 2 ||
        has(C.circular, 2) && has(C.sigma, 1) && canSummon(2, 16, 64));
    const normalTax = !this.drawLocked&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia);
    const utilityContext={drawLocked:this.drawLocked,allowProactiveNegation:p.opcode!==16,graveDependent:true,protectedCards:bosses};
    const remove=(c:Card)=>c.controller!==1?-1000:c.location===16?graveInterruptionTargetValue(c,frame):Math.max(publicFieldRemovalValue(c,this.enemyUsed,{mode:'destroy',cards:state.cards,chains:chain}),publicFieldFollowupValue(c,this.enemyUsed),publicRemovalInterruptionValue(c,{mode:'destroy',cards:state.cards,chains:chain}));
    const handValue=(c:Card)=>c.code===S.gazelle?150:c.code===S.circle?140:c.code===S.debug?130:c.code===S.roar?120:c.code===S.spinny?110:c.code===S.jaguar?100:80;
    const cyberBudget={extend:canExtend,drawLocked:this.drawLocked,fireLocked:false,normalUsed:this.normalUsed,protectedBoard:terminal,ownValue:handValue};
    const search=(c:Card)=>{
      if(c.code===C.circular&&!has(C.circular,2)&&!used(C.circular)&&has(C.sigma,1)&&!this.fireEffectsOnly&&!this.fireSummonsOnly)return 1000;
      if(c.code===S.gazelle&&!has(S.gazelle,2)&&!used(S.gazelle,1))return 900;
      if(c.code===S.spinny&&!has(S.spinny,2)&&!has(S.spinny,16)&&!used(S.spinny,1))return 800;
      if(c.code===S.jaguar&&!has(S.jaguar,16)&&!has(S.jaguar,2))return 700;
      if(c.code===S.roar&&!has(S.roar,2)&&!has(S.roar,8))return 850;
      if(c.code===S.rage&&!has(S.rage,2)&&!has(S.rage,8))return 750;
      return handValue(c)-(has(c.code,2)?200:0);
    };
    const dump=(c:Card)=>{
      if(c.code===S.spinny&&!used(S.spinny,1)&&!has(S.spinny,16)&&!has(S.spinny,2)&&(field.length<2||has(S.raging,64)||this.relinked.has(S.bale))&&field.filter(x=>x.level===3).length===1)return 1000;
      if(c.code===S.roar&&!has(S.roar,2)&&!has(S.roar,8)&&!has(S.roar,16))return 900;
      if(c.code===S.jaguar&&!has(S.jaguar,16)&&!used(S.jaguar))return 800;
      if(c.code===S.spinny&&!has(S.spinny,16)&&!used(S.spinny,1))return 750;
      if(c.code===S.rage&&!has(S.rage,16))return 650;
      return monsters.has(c.code)?100:-100;
    };
    const attackPosition = (c: Card) => !!((c.position ?? 0) & 1);
    const fieldAttack = field.filter(attackPosition).reduce((sum, c) => sum + (c.attack ?? 0), 0);
    const directLethal = ours && state.turn > 1 && !this.noDirect && !enemies.length &&
      (used(C.circular) ? Math.max(0, ...field.filter(attackPosition).map(c => c.attack ?? 0)) : fieldAttack) >= state.lp[1];
    const spareEffects = field.filter(c=>((c.type??0)&0x20)&&!bosses.has(c.code));
    const directAccessPlan = (bodies: Card[], attackBeforeSummon: number) => {
      let best: {materials: Card[]; damage: number}|undefined;
      const visit = (start: number, group: Card[], ratings: number[]) => {
        if (group.length>=2&&ratings.includes(4)) {
          const boost=Math.max(0,...group.map(c=>c.link??0))*1000;
          const swings=group.some(c=>c.code===C.update)?2:1;
          const retained=used(C.circular)?0:attackBeforeSummon-group.filter(attackPosition)
            .reduce((sum,c)=>sum+(c.attack??0),0);
          const damage=(2300+boost)*swings+retained;
          if (!best||damage>best.damage) best={materials:group,damage};
        }
        if (group.length>=4) return;
        for(let i=start;i<bodies.length;i++){
          const card=bodies[i],link=card.link??1;
          const next=[...new Set(ratings.flatMap(n=>[n+1,n+link]))].filter(n=>n<=4);
          if(next.length)visit(i+1,[...group,card],next);
        }
      };
      visit(0,[],[0]);
      return best;
    };
    const canPlanDirect = ours&&state.turn>1&&!this.noDirect&&!enemies.length&&!directLethal;
    const accessPlan = canPlanDirect?directAccessPlan(spareEffects,fieldAttack):undefined;
    const updatePlan = (): Card[] | undefined => {
      if (!canPlanDirect||!canExtend||has(C.update,4)||!has(C.access,64)) return;
      const pool=spareEffects.filter(c=>c.race===0x1000000&&(c.level??0)>=2);
      const update: Card={code:C.update,controller:0,location:4,position:1,attack:2000,link:2,type:0x4000021};
      for (let a=0;a<pool.length;a++) for(let b=a+1;b<pool.length;b++){
        const materials=[pool[a],pool[b]];
        const remaining=spareEffects.filter(c=>!materials.includes(c));
        const attack=fieldAttack-materials.filter(attackPosition).reduce((sum,c)=>sum+(c.attack??0),0)+2000;
        if ((directAccessPlan([...remaining,update],attack)?.damage??0)>=state.lp[1]) return materials;
      }
      return undefined;
    };
    const updateMaterials = p.opcode===11&&p.choices?.some(o=>o.label==='特殊召唤'&&o.card?.code===C.update)?
      updatePlan():undefined;
    const rank=(c:Card)=>{
      if (!summonAllowed(c)) return -1;
      if (c.code===C.update&&updateMaterials) return 275;
      if (c.code===C.access&&(accessPlan?.damage??0)>=state.lp[1]) return 310;
      const cyber=cyberseExtra(c,frame,cyberBudget);if(cyber!==undefined)return cyber;
      if(c.code===S.princess)return canExtend&&!has(S.princess,4)&&!used(S.princess)&&grave.some(x=>x.attribute===4)?235:-1;
      if(c.code===S.raging)return canExtend&&(!has(S.raging,4)||!this.relinked.has(S.raging))?245:-1;
      if(c.code===S.pyro)return canExtend&&enemy.some(x=>[4,8].includes(x.location))&&(!has(S.pyro,4)||!this.relinked.has(S.pyro))&&(has(S.sanctuary,8)||used(S.soul,1))&&(this.relinked.size<(used(S.soul,1)?2:1))&&(has(S.pyro,4)||own.filter(x=>x.code===S.pyro&&x.location===64).length>=2)?255:-1;
      if(c.code===S.bunny)return canExtend&&!field.some(x=>links.has(x.code))?220:-1;
      if(c.code===S.horse)return canExtend&&!used(S.horse)?235:-1;
      if(c.code===S.zeal)return enemies.some(x=>((x.type??0)&0x4000)!==0)&&!has(S.zeal,4)?250:-1;
      if(!canExtend)return -1;
      if(c.code===S.stallio)return !mathmechBeforeFire&&!has(S.stallio,4)&&!used(S.stallio)?255:-1;
      if(c.code===S.bale)return !field.some(x=>links.has(x.code))?(!has(S.sanctuary,2)&&!has(S.sanctuary,8)&&!used(S.bale)?260:210):has(S.gazelle,2)&&!used(S.gazelle,0)&&!this.relinked.has(S.bale)?225:-1;
      if(c.code===S.wolf&&field.some(x=>[S.raging,S.pyro].includes(x.code as never))&&own.some(x=>[S.roar,S.rage].includes(x.code as never)&&[2,8].includes(x.location)))return -1;
      if(c.code===S.wolf)return !has(S.wolf,4)?grave.some(x=>[S.roar,S.rage].includes(x.code as never))?240:215:!this.relinked.has(S.wolf)&&grave.some(c=>[S.roar,S.rage,S.circle].includes(c.code as never))?250:-1;
      if(c.code===S.leo)return enemy.some(c=>c.location===8&&c.sequence!==5)&&(!has(S.leo,4)||!this.relinked.has(S.leo))?230:-1;
      if(c.code===S.hita&&(state.turn===1||!enemies.length)&&field.some(x=>links.has(x.code))&&own.some(x=>[S.roar,S.rage].includes(x.code as never)&&[2,8].includes(x.location)))return -1;
      if(c.code===S.hita)return enemy.some(c=>c.location===16&&c.attribute===4)&&!used(S.hita)?enemies.some(x=>(x.attack??0)>=2500)?270:220:-1;
      if(c.code===S.phoenix)return enemy.some(c=>c.location===8&&remove(c)>=80)&&!used(S.phoenix)?230:-1;
      if(c.code===S.borrelsword||c.code===S.borreload)return state.turn>1&&enemies.length&& !field.some(x=>[S.borrelsword,S.borreload].includes(x.code as never))?c.code===S.borreload&&enemies.some(x=>face(x)&&(x.attack??0)>=2500)?280:c.code===S.borrelsword&&enemies.length===1&&field.length>=4&&(state.lp[1]??8000)<=6000+(enemies[0].attack??0)/2?275:240:-1;
      if(c.code===S.tornado)return enemy.some(c=>c.location===8)&&!has(S.tornado,4)?185:-1;
      return -1;
    };
    const ragingRevival = (victim: Card, reserve = 0) => !used(S.raging, 1) && canSummon(16) &&
      attribute(victim) === FIRE && (victim.attack ?? 0) > 0 &&
      grave.some(c => c.code === S.raging && ((c.status ?? 0) & 8)) &&
      own.filter(c => c.location === 4 && (c.sequence ?? 0) < 5 && !slot(c, victim)).length + reserve < 5;
    const princessFood = (c: Card) => {
      if (c.controller !== 0 || c.location !== 4 || attribute(c) !== FIRE || c.destructible === false) return -Infinity;
      if (ragingRevival(c, 1)) return c.code === S.raging ? 800 : 650;
      if (bosses.has(c.code)) return -180;
      return -25 - (c.attack ?? 0) / 100 + Number(used(c.code, 1) || ((c.status ?? 0) & 1) !== 0) * 20;
    };
    const incomingTargets = (c: Card) => opposing?.targets?.some(t => slot(c, t));
    const friendlyLoss = (c: Card) => (bosses.has(c.code) ? 135 : links.has(c.code) ? 95 : 30) + (c.attack ?? 0) / 100;
    const protectionTarget = (candidates: Card[]) => candidates.sort((a, b) => friendlyLoss(b) - friendlyLoss(a))[0];
    const monsterEffect = opposing && (opposing.location === 4 ||
      state.cards.some(c => c.code === opposing.card && c.controller === opposing.owner && !!((c.type ?? 0) & 1)) ||
      GENERIC_HANDTRAPS.has(opposing.card) && opposing.card !== HAND_TRAPS.imperm);
    const circleTarget = monsterEffect ? protectionTarget(field.filter(c => isReincarnated(c) && c.targetable !== false &&
      (incomingTargets(c) || !opposing.targets?.length && publicEffectClearsBoard(opposing)))) : undefined;
    const destroyEffect = opposing && (opposing.card === S.princess && opposing.effect === 1 ||
      sharedCounterRegistry.effects.some(e => e.card === opposing.card && e.effect === opposing.effect &&
        (!e.locations || e.locations.includes(opposing.location)) && e.tags.includes('destroy')));
    const destroyBoard = opposing && [12580477, 53129443, 53582587, 5821478, 46772449].includes(opposing.card);
    const bunnyTarget = (bunny: Card) => opposing && (destroyEffect || destroyBoard)
      ? protectionTarget(field.filter(c => !slot(c, bunny) && c.destructible !== false && c.targetable !== false &&
        (incomingTargets(c) || !opposing.targets?.length && destroyBoard) && friendlyLoss(c) >= 50))
      : undefined;
    const rageCost = (c: Card) => {
      if (c.controller !== 0 || ![2, 4].includes(c.location) || !monsters.has(c.code) && !links.has(c.code)) return Infinity;
      if (c.location === 2) return handValue(c) / 2 - Number([S.spinny, S.jaguar].includes(c.code as never)) * 25;
      const onlyLink = links.has(c.code) && field.filter(x => links.has(x.code)).length === 1;
      return friendlyLoss(c) + Number(onlyLink) * (own.some(x => x.code === S.roar && [2, 8].includes(x.location)) ? 250 : 140);
    };
    const rageValues = () => {
      const targets = enemy.filter(c => [4, 8].includes(c.location) && c.destructible !== false);
      const single = Math.max(0, ...targets.filter(c => publicMonsterTargetable(c, frame)).map(remove));
      const multiple = targets.map(c => publicFieldRemovalValue(c, this.enemyUsed, { ...frame, mode: 'destroy', targeted: false }))
        .filter(v => v > 0).sort((a, b) => b - a);
      return [single - Math.min(Infinity, ...[...hand, ...field].map(rageCost)),
        Math.max(-Infinity, ...field.filter(isReincarnated).map(c =>
          multiple.slice(0, c.link ?? 1).reduce((sum, value) => sum + value, 0)))];
    };
    const sealed = (c: Address) => c.location === 8 && (c.sequence ?? 5) < 5 &&
      this.impermColumns.has(mainColumn(c.controller, c.sequence!));
    const giftValue = (c: Card) => {
      if ((c.baseAttack ?? c.attack ?? 0) >= state.lp[1] && has(S.pyro, 4) && !used(S.pyro, 2)) return 1000;
      if (has(S.princess, 16) && !used(S.princess, 1) && field.some(x => princessFood(x) > -100))
        return 400 - (c.attack ?? 0) / 100;
      if (ours && state.phase === 4 && field.some(x => attackPosition(x) &&
        publicBattleAttackValue(x, {...c, controller: 1, location: 4, position: 1}, {cards: state.cards}) > 0))
        return 200 - (c.attack ?? 0) / 100;
      return -1000;
    };
    const activation=(raw:Card):number=>{
      const c=detail(raw),id=c.code,n=effect(raw);
      if(c.disabled||((c.status??0)&1)||sealed(c)||this.named.active(id,state.turn))return -1;
      if (this.fireEffectsOnly && ((c.type ?? 0) & 1) && nonFire(c)) return -1;
      const revival = calledRevivalTargetInstance(c, frame);
      const named=namedStarterProtection(c,frame,starters)??drawInterruptionCounterTarget(c,frame)??revival?.code??calledEffectTarget(c,frame);
      if(named!==undefined)return 270;
      if(id===NAMED_COUNTERS.called||id===NAMED_COUNTERS.crossout)return -1;
      if (id === C.superfactorial) {
        const score = superfactorialScore(frame);
        return score > 0 ? score - 45 * (drawCost(16) + drawCost(64)) : score;
      }
      const cyber=cyberseActivation({...c,description:raw.description},n,frame,
        {...cyberBudget,extend:canSummon(id===C.parallel && c.location===4 || id===C.nabla ? 1 :
          id===C.formula||id===C.splash||id===C.transcode||id===C.alembertian ? 16 : c.location)});if(cyber!==undefined)return cyber;
      if (id === S.fire) {
        if (c.location !== 16) return this.drawLocked || mathmechBeforeFire ? -1 : 265;
        const battling = this.battlePair?.map(t => state.cards.find(x => slot(x, t)));
        const victim = battling?.find(x => x?.controller === 0);
        const foe = battling?.find(x => x?.controller === 1);
        if (n !== 1 || !victim || !ragingRevival(victim)) return -1;
        const swing = foe ? Math.max(0, (foe.attack ?? 0) - (victim.attack ?? 0)) : 0;
        return !ours && swing >= state.lp[0] || ours && !this.noDirect &&
          2800 + (victim.attack ?? 0) - (foe?.attack ?? 0) >= state.lp[1] ? 265 : -1;
      }
      if(id===S.raging)return c.location===16 ? n===1&&canSummon(16)?265:-1 : this.drawLocked?-1:265;
      if(id===S.pyro){
        if(n===1)return canSummon(16)&&enemy.some(x=>x.location===16&&((x.type??0)&0x4000000)&&giftValue(x)>0)?258:-1;
        if(n===0)return enemy.some(x=>[4,8].includes(x.location)&&remove(x)>0)?260:-1;
        return 270;
      }
      if (id===S.princess) {
        if (!canSummon(16)) return -1;
        if (c.location!==16) return 265;
        const pyroLethal = has(S.pyro,4)&&!used(S.pyro,2)&&this.recentSummon?.controller===1&&
          enemies.some(x=>slot(x,this.recentSummon!)&&((x.type??0)&0x4000000)&&
            (x.baseAttack??x.attack??0)>=state.lp[1]);
        const gain = Math.max(0, ...enemies.filter(x=>x.destructible!==false && publicMonsterTargetable(x, frame)).map(remove));
        const food = Math.max(-Infinity, ...field.filter(x=>publicMonsterTargetable(x, frame)).map(princessFood));
        return !pyroLethal && gain > 0 && gain + food > 10 ? 265 : -1;
      }
      if(id===S.soul)return c.location===16?enemies.length>=2?250:-1:canExtend?255:-1;
      if(id===S.weasel)return c.location===2?canSummon(2)?240:-1:
        !this.drawLocked&&canSummon(16)&&grave.some(x=>monsters.has(x.code)&&x.code!==id&&giftValue(x)>0)?240:-1;
      if(id===S.bunny)return c.location===16?250:bunnyTarget(c)?240:-1;
      if(id===S.meer)return canSummon(2)?235:-1;
      if(id===S.horse)return canSummon(c.location)?245:-1;
      if(id===S.charge)return n===1?Math.max(0,...enemy.filter(x=>[4,8].includes(x.location)).map(remove))>0?245:-1:canSummon(16)?245:-1;
      if(id===S.zeal)return 240;
      if(id===25311006)return utilityPlans(frame,utilityContext).some(x=>x.card===id&&x.location===c.location)?240:-1;
      if (isDrawTax(id) && (this.drawLocked || this.ownTax || chain.some(x=>x.owner===0&&!x.disabled&&isDrawTax(x.card)))) return -1;
      if (id === DRAW_HAND_TRAPS.droll && state.phase === 512) return -1;
      if (id===DRAW_HAND_TRAPS.nyalus && state.phase>=256 &&
        !chain.some(x=>x.owner===1&&!x.disabled&&!x.resolved&&(publicEffectRevivesFromGrave(x)||x.location===32&&publicEffectSpecialSummons(x)))) return -1;
      const standard=standardHandTrapScore(c,frame,{stopDraw:()=>ours&&!terminal,protectBoard:terminal,preserveLightRoute:false,priorityFieldTargets:bosses,breakingBoard:ours,minimumFieldThreat:80,minimumAshThreat:80});if(standard!==undefined)return standard;
      const draw=drawHandTrapScore(c,frame,{drawLocked:this.drawLocked,ownDrawTaxActive:this.ownTax,opponentDrawTaxActive:this.enemyTaxes.size>0,canContinueWithoutSearch:terminal});if(draw!==undefined)return draw;
      const gy=graveInterruptionScore(c,frame);if(gy!==undefined)return gy;
      const add=additionalHandTrapScore(c,frame,{drawLocked:this.drawLocked},this.recentSummon);if(add!==undefined)return add;
      const protection=spellProtectionScore(c,frame);if(protection!==undefined)return protection;
      const board=boardSpellScore(c,frame,{drawLocked:this.drawLocked,drawProhibited:false,ownValue:handValue});if(board!==undefined)return board;
      const trap=controlTrapScore(c,frame,bosses,starters,0,this.pendingSummon&&detail(this.pendingSummon),this.recentSummon);if(trap!==undefined)return trap;
      if(id===S.gazelle) {
        if (raw.description === id * 16 + 1) return 260;
        if (raw.description === id * 16 || c.location === 2) return canSummon(2) ? 265 : -1;
        return 260;
      }
      if(id===S.debug)return this.drawLocked?-1:265;
      if(id===S.foxy)return c.location===4?this.drawLocked?-1:260:canExtend?230:-1;
      if(id===S.spinny)return canSummon(c.location)?c.location===16?245:235:-1;
      if(id===S.jaguar)return canSummon(16)?255:-1;
      if(id===S.fowl)return c.location===2?canSummon(2)?240:-1:enemy.some(c=>c.location===8&&!face(c))?195:-1;
      if(id===S.falco)return n===0?grave.some(c=>[S.roar,S.rage,S.circle,S.will].includes(c.code as never))?250:-1:canExtend&&field.some(x=>monsters.has(x.code)&&x.code!==S.falco)?225:-1;
      if(id===S.circle)return circleTarget?285:this.drawLocked?-1:250;
      if(id===S.foolish)return canExtend?250:-1;
      if(id===S.sanctuary)return c.location===2||!face(c)?245:-1;
      if(id===S.will)return canExtend?n===1&&own.filter(x=>[2,16].includes(x.location)&&monsters.has(x.code)).length>=2?265:235:-1;
      if(id===S.bale)return 260;
      if(id===S.wolf)return this.drawLocked?-1:255;
      if(id===S.stallio)return c.location===16?enemies.length?250:-1:canSummon(1)&&!mathmechBeforeFire?250:-1;
      if(id===S.leo)return n===0?enemy.some(c=>c.location===8)?250:-1:enemies.length?240:-1;
      if(id===S.roar){if(c.location===16)return this.recentSummon?.code===S.wolf&&!used(S.wolf,1)&&!this.drawLocked&&!this.named.active(S.wolf,state.turn)&&field.some(x=>slot(x,this.recentSummon!)&&isReincarnated(x)&&!((x.status??0)&1))&&!grave.some(x=>[S.circle,S.rage,S.will,S.charge].includes(x.code as never))?-1:260;return choosePublicCounter(chain,[{id:'roar',card:id,value:270,capability:{mode:'herald',negation:'activation',cost:0,flexibility:3,minimumPriority:90},source:{...c,sequence:c.sequence??0}}],frame).action==='counter'?185:-1;}
      if(id===S.rage)return Math.max(...rageValues())>30&&(ours||opposing||state.phase>=8||enemies.length>=2)?255:-1;
      if(id===S.hita)return 245;
      if(id===S.phoenix||id===S.tornado)return enemy.some(c=>c.location===8)?245:-1;
      if(id===S.borreload)return enemies.some(c=>face(c))?245:-1;
      if(id===S.borrelsword)return n===1?240:(state.turnPlayer===1||this.attackFinished)&&publicDoubleAttackWindow(state.cards,state.phase,state.turnPlayer,S.borrelsword,this.attackedBodies,used(C.circular))?240:-1;
      return -1;
    };
    const canSteal = (a: Card, b: Card) => {
      if (a.code!==S.borreload||b.controller!==1||b.location!==4||this.fireEffectsOnly||
          ((a.status??0)&1)||used(S.borreload,1)||a.sequence===undefined) return false;
      const zones=a.sequence===5?[0,2]:a.sequence===6?[2,4]:[a.sequence-1,a.sequence+1];
      return zones.some(zone=>zone>=0&&zone<5&&!own.some(c=>c.location===4&&c.sequence===zone));
    };
    const battle = (a: Card, b: Card) => {
      if (canSteal(a, b)) return 300 + remove(b);
      const drain = a.code === S.borrelsword && face(b) && !a.disabled && !((a.status ?? 0) & 1) &&
        !this.fireEffectsOnly && !used(S.borrelsword, 1) ? Math.ceil((b.attack ?? 0) / 2) : 0;
      const boosted = { ...a, attack: (a.attack ?? 0) + drain };
      const defender = { ...b, attack: drain && !b.immune ? drain : b.attack };
      const score = publicBattleAttackValue(boosted, defender, { cards: state.cards });
      if (score <= 0 || a.code !== S.borrelsword || b.battleIndestructible || !(b.position! & 1)) return score;
      const damage = boosted.attack - (defender.attack ?? 0);
      const second = !used(S.borrelsword, 0) && field.some(c =>
        !slot(a, c) && attackPosition(c) && !((c.type ?? 0) & 0x4000000) &&
        (this.attackedBodies.has(`${c.controller}:${c.location}:${c.sequence}`) || boosted.attack > (c.attack ?? 0)));
      return damage >= state.lp[1] || second && enemies.length === 1 && !this.noDirect &&
        damage + boosted.attack >= state.lp[1] ? score + 500 : score;
    };
    const attackTarget = this.awaitingAttackTarget && p.opcode===15 && this.hint===549 && !this.attackFinished && this.attacker &&
      isBattleAttackTargetPrompt(ours,state.phase>=8&&state.phase<=128,chain.length,p.min??0,p.max??0,
        (p.cards??[]) as (Card & {sequence:number})[]);
    const emit=(answer:Answer,reason:string)=>{this.trace.push({turn:state.turn,phase:state.phase,opcode:p.opcode,hint:this.hint,source,candidates:p.cards??p.choices??p.places,answer,reason,hand:hand.map(c=>c.code),field:field.map(c=>c.code)});return {answer,reason};};
    const choose=(o:Choice)=>{if(o.card){this.awaitingAttackTarget=false;this.active=detail(o.card);
      const active = this.active;
      if (active.code === NAMED_COUNTERS.called || active.code === NAMED_COUNTERS.crossout) {
        const early = namedStarterProtection(active, frame, starters) ?? drawInterruptionCounterTarget(active, frame);
        this.calledInstance = early === undefined ? calledRevivalTargetInstance(active, frame) : undefined;
        this.announced = early ?? this.calledInstance?.code ?? calledEffectTarget(active, frame);
      }
      if (active.code === S.circle || active.code === S.bunny)
        this.protectedInstance = active.code === S.circle ? circleTarget : bunnyTarget(active);
      const plan=utilityPlans(frame,utilityContext).find(x=>x.card===o.card!.code&&x.location===o.card!.location);if(plan){this.utilityQueue=[...plan.selectors];this.utilitySource=o.card.code;}if(o.label==='通常召唤')this.normalUsed=true;if(['特殊召唤','通常召唤'].includes(o.label)){
      this.summonTarget=o.card.code;
      this.finishingMaterials=o.card.code===C.access&&(accessPlan?.damage??0)>=state.lp[1]?accessPlan!.materials:
        o.card.code===C.update?updateMaterials??[]:[];
    }if(o.label==='攻击'){this.awaitingAttackTarget=true;this.hint=0;this.attackFinished=false;this.attacker=detail(o.card);this.attacked=true;this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);}}return emit({value:o.value},'rank legal Salamangreat routes and shared responses');};
    if(this.utilityQueue.length&&source===this.utilitySource){const d=utilitySelection(p,this.utilityQueue[0],frame,utilityContext);if(d){if(d.advance)this.utilityQueue.shift();return emit(d.answer,'shared utility selection');}}
    if(expandFieldFirstSelection(p,this.hint))return emit({cancel:true},'expand native field-first selection');
    if (p.opcode === 11 && directLethal) {
      const battlePhase = p.choices?.find(o=>o.label==='进入战斗阶段');
      if (battlePhase) return choose(battlePhase);
    }
    if([10,11,16].includes(p.opcode)){
      const ranked=(p.choices??[]).filter(o=>o.card).map(o=>{const c=detail(o.card!),id=c.code;let score=-1;
        if(['发动','连锁发动'].includes(o.label))score=activation(choiceCard(o,o.card!));
        if(o.label==='特殊召唤')score=c.location===64?rank(c):canSummon(c.location)&&summonAllowed(c)?240:-1;
        if(o.label==='通常召唤'&&(c.level??0)<=4&&(!normalTax||!terminal&&this.taxedDraws<2)){
          const liveRoar = own.some(x => x.code === S.roar && (x.location === 8 && !sealed(x) ||
            x.location === 2 && Array.from({ length: 5 }, (_, sequence) => sequence).some(sequence =>
              !this.impermColumns.has(sequence) && !own.some(y => y.location === 8 && y.sequence === sequence))));
          const roarLine = !field.length && !terminal && has(S.bunny,64) && c.type !== undefined &&
            !!(c.type & 0x20) && (c.attack ?? Infinity) <= 1000 && liveRoar && drawCost(64) === 0;
          if (!GENERIC_HANDTRAPS.has(id)) score = id===S.fire?270:
            monsters.has(id)&&id!==S.gazelle&&has(S.gazelle,2)&&!used(S.gazelle)?275:
            id===C.diameter&&grave.some(x=>MATHMECH_BODIES.has(x.code))?270:
            id===C.buffalo||id===S.debug?260:id===S.foxy?255:id===S.gazelle?250:monsters.has(id)?210:
            !terminal&&field.some(x=>x.level===3)&&c.level===3&&has(S.stallio,64)?170:roarLine?170:-1;
          else if (roarLine && ours && state.turn === 1 && (c.level ?? 0) > 0 &&
            !hand.some(x => starters.has(x.code) && (x.code !== S.circle || !this.drawLocked)) &&
            hand.some(x => !slot(x, c) && GENERIC_HANDTRAPS.has(x.code) && x.code !== HAND_TRAPS.imperm) &&
            (![HAND_TRAPS.ash, HAND_TRAPS.maxx].includes(id as never) ||
              hand.some(x => !slot(x, c) && x.code === id))) score = 170;
        }
        if(o.label==='覆盖魔法／陷阱'&&!sealed(c)&&((c.type??0)&4||(c.type??0)&65536))score=35;
        if(o.label==='改变表示形式'&&(!face(c)||((c.position??0)&4)&&(c.attack??0)>0&&state.turn>1))score=45;
        if(o.label==='攻击')score=Math.max(c.direct&&!this.noDirect?c.attack??0:-1,...enemies.map(x=>battle(c,x)));
        return {o,score};}).sort((a,b)=>b.score-a.score);
      if(ranked[0]?.score>0)return choose(ranked[0].o);
      if(p.opcode===16)return p.forced&&ranked[0]?choose(ranked[0].o):emit({value:-1},'reserve optional interaction');
      const required=publicRequiredAttack(p.choices??[],o=>o.card?Math.max(-1000,...enemies.map(c=>battle(detail(o.card!),c))):-1000);if(required)return choose(required);
      const next=p.choices?.find(o=>o.label===(ours&&state.turn>1?'进入战斗阶段':'结束回合'))??p.choices?.find(o=>['结束回合','进入主要阶段 2'].includes(o.label));if(next)return choose(next);
    }
    if (p.opcode === 12) {
      const code = p.code || p.card?.code;
      if (!code) throw new Error('Salamangreat SELECT_EFFECTYN is missing its card code');
      const nested = typeof p.card?.description === 'number' ? p.card.description : undefined;
      const genericTrigger = p.description === undefined || p.description === 0 || p.description === 221;
      let description = genericTrigger ? nested ?? p.description : p.description;
      if (code === S.borrelsword && (description === undefined || description === 0 || description === 221))
        description = code * 16 + 1;
      let knownZone: number | undefined;
      if (code === S.gazelle && description === code * 16) knownZone = 2;
      if ((code === S.gazelle && description === code * 16 + 1) || code === S.borrelsword) knownZone = 4;
      const known = p.card ?? own.find(c => {
        if (c.code !== code) return false;
        if (knownZone !== undefined) return c.location === knownZone;
        return code === S.gazelle ? [2, 4].includes(c.location) : ![1, 64].includes(c.location);
      });
      const location = known?.location ?? knownZone;
      if (location === undefined) throw new Error(`Salamangreat SELECT_EFFECTYN is missing the location for ${code}`);
      const card = { ...known, code, controller: known?.controller ?? 0, location, description };
      return activation(card) > 0 ? choose({ value: 1, label: '发动', card }) : emit({ value: 0 }, 'decline optional effect');
    }
    if(p.opcode===13){
      if (p.description===30 || p.description===31) {
        const attacker = this.attacker && field.find(c=>slot(c,this.attacker!));
        const direct = !!attacker && !this.noDirect && (!enemies.length || !!attacker.direct);
        const proceed=direct || p.description===30 && !!attacker && enemies.some(c=>battle(attacker,c)>0);
        if(p.description===30)this.awaitingAttackTarget=proceed;
        return emit({value:Number(proceed)},'recheck legal attack');
      }
      if (p.description === S.foxy * 16 + 3) return emit({
        value: Number(enemy.some(c => c.location === 8 && face(c))),
      }, 'optional Foxy destruction needs opposing face-up spell or trap');
      return emit({ value: 1 }, `accept native continuation ${p.description ?? 0}`);
    }
    if(p.opcode===14){let desc:number|undefined;if(links.has(source??0)&&p.choices?.some(o=>Number(o.descriptionId??o.label)===S.sanctuary*16))desc=S.sanctuary*16;if(links.has(source??0)&&p.choices?.some(o=>Number(o.descriptionId??o.label)===S.soul*16+3))desc=S.soul*16+3;if(source===S.circle) {
        const preferred = this.protectedInstance || circleTarget || this.drawLocked ? 1 : 0;
        const option = [preferred, 1 - preferred].map(offset =>
          p.choices?.find(o => Number(o.descriptionId ?? o.label) === S.circle * 16 + offset)).find(Boolean);
        if (!option) throw Error('Salamangreat Circle SELECT_OPTION is missing its native mode');
        return emit({value:option.value}, 'choose Circle search or protection');
      }if(source===C.superfactorial){
        this.superfactorialSynchro = !factorial.laplacian && !factorial.alembertian && factorial.synchro;
        desc=C.superfactorial*16+(this.superfactorialSynchro?0:1);
        const mode = p.choices?.find(o=>Number(o.descriptionId??o.label)===desc) ?? p.choices?.find(o=>
          [C.superfactorial*16,C.superfactorial*16+1].includes(Number(o.descriptionId??o.label)));
        if(!mode) throw new Error('Missing native Superfactorial mode');
        this.superfactorialSynchro=Number(mode.descriptionId??mode.label)===C.superfactorial*16;
        return emit({value:mode.value},'choose legal Superfactorial route');
      }
      if (source === S.rage) {
        const [single, multiple] = rageValues();
        const preferred = multiple > single ? 1 : 0;
        const offered = (offset: number) => p.choices?.find(o => Number(o.descriptionId ?? o.label) === S.rage * 16 + offset);
        const option = offered(preferred) ?? offered(1 - preferred);
        if (!option) throw new Error('Salamangreat Rage SELECT_OPTION is missing its native mode');
        return emit({ value: option.value }, 'select Rage branch for the available Link instance');
      }
      const o=p.choices?.find(o=>Number(o.descriptionId??o.label)===desc)??p.choices?.[0];if(o)return emit({value:o.value},`select offered effect branch ${o.descriptionId ?? o.label}`);}
    const selectGroup = (order: number[]) => {
      const prompt = p as NativePrompt;
      const max = Math.min(order.length, sourceSelectionMax(prompt) ?? order.length);
      const find = (at: number, count: number, group: number[]): number[] | undefined => {
        if (count === 0) return sourceFieldSendable(prompt, group) ? group : undefined;
        for (let i = at; i <= order.length - count; i++) {
          const selected = find(i + 1, count - 1, [...group, order[i]]);
          if (selected) return selected;
        }
        return undefined;
      };
      for (let n = 0; n <= max; n++) {
        const result = find(0, n, []);
        if (result) return emit({ indices: result }, 'select legal native material group');
      }
      if (p.cancelable) return emit({ cancel: true }, 'no legal native material group');
      throw Error(`Salamangreat found no legal group for opcode ${p.opcode}`);
    };
    if (p.opcode === 23) {
      const indices = solveSelectSum(p);
      if (indices) return emit({ indices }, 'select legal native material group');
      if (p.cancelable) return emit({ cancel: true }, 'no legal native material group');
      throw Error('Salamangreat found no legal group for opcode 23');
    }
    if(p.opcode===142&&this.announced)return emit({value:this.announced},'declare observed name');
    if([18,24].includes(p.opcode)){
      const wolf=field.find(c=>c.code===S.wolf),under=wolf?.sequence===5?1:wolf?.sequence===6?3:-1;
      const places=(p.places??[]).map((c,i)=>({c,i,value:p.opcode===18&&sealed(c)?-1000:
        c.controller===0&&c.location===4?(c.sequence>=5?100:0)+(c.sequence===under?200:0):0})).sort((a,b)=>b.value-a.value);
      return emit({indices:places.slice(0,Math.max(1,p.count??1)).map(x=>x.i)},'use link arrows for recovery');
    }
    if(p.opcode===19){const c=own.find(x=>x.code===p.code),attack=ours&&state.turn>1||(c?.attack??0)>=(c?.defense??0);const o=p.choices?.find(o=>o.value===(attack?1:4))??p.choices?.[0];if(o)return emit({value:o.value},'choose battle position');}
    if([21,25].includes(p.opcode))return emit({indices:(p.cards??[]).map((_,i)=>i)},'order native cards');
    if(p.opcode===26&&p.finishable&&
      !(this.finishingMaterials.length>(p.selected?.length??0)&&
        p.cards?.some(c=>this.finishingMaterials.some(x=>slot(x,c))))&&!(source===C.superfactorial&&!this.superfactorialSynchro&&
      (p.selected?.length??0)<3&&(p.max??3)>=3&&superfactorialRoutes(state.cards,[...(p.selected??[]),...(p.cards??[])]).laplacian))return emit({cancel:true},'finish legal link materials');
    if((p.cards?.length&&[15,26].includes(p.opcode))||p.opcode===20){
      const value=(raw:Card)=>{const c=detail(raw),id=c.code,loc=c.location;
        if(p.opcode===26&&p.selected?.some(x=>slot(x,c)))return -10000;
        if(attackTarget)return battle(this.attacker!,c);
        if (c.location===4&&this.active?.location===64&&this.finishingMaterials.length)
          return this.finishingMaterials.some(x=>slot(x,c))?2000:-1000;
        if(source===C.superfactorial&&loc===16)return superfactorialMaterialValue(c,this.superfactorialSynchro,p.selected??[]);
        if(source===S.weasel&&loc===16)return giftValue(c);
        if(source===S.pyro&&c.controller===1){
          if(loc===16)return giftValue(c);
          if(loc===4&&(resolving?.effect===2||this.active&&effect(this.active)===2))
            return c.baseAttack??c.attack??0;
        }
        const cyber=cyberseSelection(c,source,this.hint,frame,cyberBudget);if(cyber!==undefined)return cyber;
        if(source===S.princess&&loc===16)return id===S.gazelle&&!used(S.gazelle,1)?1500:id===S.fire&&!used(S.fire)?1300:links.has(id)?700+(c.link??0)*50:500;
        if(source===S.princess&&loc===4&&c.controller===0)return princessFood(c);
        if(source===S.raging&&loc===16)return c.attack??0;
        if(source===S.charge){
          if(this.hint===502)return c.controller===1?remove(c):-1000;
          if(c.controller===0)return this.hint===509?(links.has(id)?1000+(c.attack??0):search(c)) :
            (id===S.raging&&!used(S.raging,1)&&((c.status??0)&8)?-500:links.has(id)?600:300);
        }
        if(source===S.horse&&loc===1)return id===S.gazelle&&!used(S.gazelle,1)?1500:search(c);
        if(source===S.soul&&loc===64)return rank(c);
        if(source===S.meer&&loc===2)return -handValue(c);
        if(source===NAMED_COUNTERS.called) {
          const target = this.calledInstance ?? calledRevivalTargetInstance({ code: source, controller: 0, location: 8 }, frame);
          return (target ? target.code===id&&slot(target,c) : c.controller===1&&id===this.announced)?1000:-1000;
        }
        if(source===DD_CROW||(source!==undefined&&BYSTIALS.includes(source)))return graveInterruptionTargetValue(c,frame);
        if([HAND_TRAPS.imperm,97268402,52038441].includes(source as never)&&c.controller===1)return publicNegationTargetValue(c,frame)+(opposing?.card===id&&opposing.sequence===c.sequence?300:0);
        if(source===14087893||source===27243130)return spellProtectionTarget(c,source,frame);
        if(source===S.will&&loc===4)return isReincarnated(c)?1000+(c.link??0)*100:-1000;
        if((source===S.bunny||source===S.circle)&&loc===4) {
          const target = this.protectedInstance ?? (source === S.circle ? circleTarget : this.active && bunnyTarget(this.active));
          return target && target.code === id && slot(c, target) ? 2000 : -1000;
        }
        if([S.leo,S.borreload].includes(source as never)&&loc===4)return c.controller===1?remove(c)+(c.attack??0)/100:-1000;
        if(source===S.tornado&&loc===8)return c.controller===1?remove(c):-1000;
        if(source===S.stallio&&loc===4)return c.controller===1?remove(c):-1000;
        if(source===S.borrelsword&&this.hint===528)return publicDoubleAttackTarget(c,S.borrelsword,this.attackedBodies);
        if(c.controller===1)return remove(c);
        if(source===S.gazelle&&loc===1||source===S.foolish&&loc===1)return dump(c);
        if(source===S.stallio&&loc===1)return id===S.gazelle&&!used(S.gazelle,1)?1200:id===S.jaguar?1000:id===S.falco?500:search(c);
        if(source===S.jaguar&&loc===16)return id===S.wolf?1000:id===S.bale?900:id===S.stallio?800:100;
        if(source===S.wolf&&loc===16)return search(c)+(id===14558127?900:0);
        if(source===S.spinny&&loc===4)return c.attack??0;
        if(source===S.falco&&loc===4)return id===S.gazelle?1000:links.has(id)?-1000:100;
        if(source===S.falco&&loc===16)return id===S.roar?900:id===S.rage?800:0;
        if(source===S.roar&&loc===16)return 1000;
        if(source===S.rage){if(this.hint===504)return -rageCost(c);if(loc===4)return isReincarnated(c)?1000+(c.link??0)*100:-1000;}
        if((source===S.foxy||source===S.phoenix)&&loc===2)return id===S.spinny&&!has(S.spinny,16)?600:id===S.jaguar&&!has(S.jaguar,16)?550:-handValue(c);
        if(source===S.foxy&&loc===8)return -1000;
        if(source===S.leo&&loc===16)return -(c.attack??0);
        if(loc===1||loc===16&&[S.will,S.hita].includes(source as never))return search(c);
        if(loc&128)return id===S.spinny?1000:id===S.gazelle?700:100;
        if(loc===4){if(id===this.summonTarget&&links.has(id)&&[S.bale,S.wolf,S.leo,S.raging,S.pyro].includes(id as never))return 2000;
          if(bosses.has(id))return -400;
          if([S.borrelsword,S.borreload,S.princess,S.raging,S.pyro,C.access,C.heatsoul].includes(this.summonTarget as never)&&((c.type??0)&0x4000000))return 1200+(c.link??0)*10;if(id===this.summonTarget&&links.has(id))return 2000;return id===S.bale?1000:id===S.jaguar?950:id===S.stallio?800:links.has(id)?-300:monsters.has(id)&&used(id,1)?500:300;}
        if(loc===64)return rank(c);
        return search(c);
      };
      const ranked=(p.cards??[]).map((c,i)=>({c,i,v:value(c)})).sort((a,b)=>b.v-a.v);
      if (p.opcode === 20) return selectGroup(ranked.map(c => c.i));
      const count=p.opcode===26?1:source===S.will&&this.hint===509?Math.max(1,p.max??1):source===C.superfactorial&&p.cards?.some(c=>c.location===16)?Math.min(p.cards.length,p.max??3,this.superfactorialSynchro?2:factorial.laplacian?3:2):source===C.laplacian&&this.hint===519?Math.min(3,p.max??3):source===S.rage&&this.hint===502?Math.max(p.min??1,Math.min(p.max??1,ranked.filter(x=>x.v>0).length)):Math.max(1,p.min??1);
      if(attackTarget)this.awaitingAttackTarget=false;
      const selected=ranked.slice(0,count);
      return emit({indices:selected.map(x=>x.i)},'select resources, link materials and public targets');
    }
    return;
  }
}
