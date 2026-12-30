import { CardPolicy } from './SharedCardPolicy.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, solveSelectSum } from './SharedPilotGuardrails.ts';
import { spellcasterLinkRank, spellcasterLinkActivation, spellcasterLinkSelection } from './SharedSpellcasterLinks.ts';
import { DOGMATIKA as D, dogmatikaActivation, dogmatikaSelection } from './SharedDogmatikaEngine.ts';
import {
  spellProtectionScore,
  publicSpellSuppressed,
  spellProtectionTarget,
  barrierDeclaration,
  preSummonSpellPriority,
} from './SharedSpellTactics.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  assessPublicEffect,
  publicEffectSpecialSummons,
  publicSelectionDetails,
  publicMonsterTargetable,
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
  publicBattlePosition,
  publicRequiredAttack,
  REFLECT_DAMAGE_MONSTERS,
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

export const ALTERGEIST = {
  marionetter: 53143898,
  multifaker: 42790071,
  meluseek: 25533642,
  silquitous: 89538537,
  kunquery: 52927340,
  hexstia: 1508649,
  protocol: 27541563,
  manifestation: 35146019,
  spoofing: 53936268,
  malwisp: 27132400,
  peritrator: 54126514,
  pookuery: 59185998,
  adminia: 61470213,
  banshee: 93503294,
  memorygant: 23790299,
  revitalization: 22024279,
  haunted: 2547033,
  failover: 98753320,
  linkuriboh: 41999284,
  anima: 94259633,
  almiraj: 60303245,
  oneforone: 2295440,
  village: 68462976,
  order: 61740673,
  extravagance: 49238328,
  desires: 35261759,
  waking: 10813327,
  duster: 23924608,
  exterio: 99916754,
  falcon: 86221741,
  borrelsword: 85289965,
  access: 86066372,
} as const;
const M = ALTERGEIST;
const monsters = new Set<number>([
  M.marionetter,
  M.multifaker,
  M.meluseek,
  M.silquitous,
  M.kunquery,
  M.malwisp,
  M.peritrator,
  M.pookuery,
]);
const bosses = new Set<number>([M.hexstia, M.adminia, M.memorygant, M.exterio, M.falcon]);
const altergeistCards = new Set<number>([
  ...monsters,
  M.hexstia,
  M.adminia,
  M.memorygant,
  M.banshee,
  21187631,
  M.protocol,
  M.manifestation,
  M.haunted,
  M.revitalization,
  M.failover,
]);
const starters = new Set<number>([M.marionetter, M.meluseek, M.spoofing, M.multifaker, M.oneforone]);
type Card = UtilityCard & {
  sequence: number;
  overlays?: number[];
  level?: number;
  link?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  available?: number;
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
type Link = PublicEffect & { resolved?: boolean };
const slot = (a: UtilityCard, b: UtilityCard) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    // Adminia's free-chain control effect omits SetDescription in the card script.
    : c.code === M.adminia && c.location === 4 && (c.description ?? 0) === 0 ? 1 : 0;

export class AltergeistPilot {
  private readonly cardPolicy = new CardPolicy();
  private equips = new Map<string, PublicTarget>();
  private attackedBodies = new Set<string>();
  private nonAltSpecial = false;
  private searchPlan?: number;
  private cursor = 0;
  private confirmed = new PublicConfirmedSelection();
  private used = new Set<string>();
  private enemyUsed = new Set<string>();
  private chains = new Map<number, Link>();
  private resolving?: number;
  private active?: Card;
  private hint = 0;
  private normalUsed = false;
  private normalSummons = 0;
  private extraNormal = false;
  private drawLocked = false;
  private ownTax = false;
  private enemyTaxes = new Map<number,number>();
  private impermFromHand?: number;
  private impermColumns = new Set<number>();
  private impermLinks = new Map<number,number>();
  private currentBattle?: { attacker:PublicTarget; defender?:PublicTarget };
  private defendedAttack = false;
  private fakerLock = false;
  private punishmentThrough = 0;
  private punishmentTurnPlayer = 0;
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private summonTarget?: number;
  private attacker?: Card;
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
    return { program: 'altergeist', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      this.confirmed.observe(m.opcode, b);
      const address = (offset: number) => `${b[offset]}:${b[offset + 1]}:${b[offset + 2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), { controller: b[5], location: b[6], sequence: b[7] });
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key, target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
      }

      if (m.opcode === 40) {
        this.used.clear();
        this.nonAltSpecial = false;
        this.attackedBodies.clear();
        this.normalSummons = 0;
        this.extraNormal = false;
        this.enemyUsed.clear();
        this.normalUsed = this.drawLocked = this.ownTax = this.attacked = this.attackFinished = false;
        this.enemyTaxes.clear();
        this.impermColumns.clear();
        this.impermFromHand=undefined;
        this.currentBattle=undefined;
        this.defendedAttack=this.fakerLock=false;
        this.attacker=this.calledTarget=undefined;
      }
      if (m.opcode===110&&b.length>=9) {
        const read=(at:number)=>({controller:b[at],location:b[at+1],sequence:b[at+2]});
        this.currentBattle={attacker:read(1),defender:b[6]===4?read(5):undefined};
        this.defendedAttack=false;
      }
      if (m.opcode === 114) {this.attackFinished = true;this.currentBattle=undefined;}
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode === 2 && b.length === 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        const zone = v.getUint32(3, true);
        if (link?.card === HAND_TRAPS.imperm && !link.disabled && link.location === 8 &&
            link.sequence !== undefined && link.sequence < 5 &&
            (zone === 1 << (link.sequence + 8) || link.owner === 1 && zone === 1 << (link.sequence + 24))) {
          this.impermLinks.set(this.resolving, link.owner === 0 ? link.sequence : 4 - link.sequence);
        }
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode===60&&b[5]===0&&
        !(this.resolving!==undefined&&this.chains.get(this.resolving)?.card===M.revitalization))this.normalSummons++;
      if (m.opcode === 61 || m.opcode === 63) {
        if (m.opcode === 63 && this.pendingSummon?.controller === 0 && !altergeistCards.has(this.pendingSummon.code))
          this.nonAltSpecial = true;
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description, controller: b[9], location: b[6], sequence: b[7] });
        this.chains.set(b[16], {
          card,
          description,
          effect: n,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          key: String(b[16]),
        });
        if(card===HAND_TRAPS.imperm&&b[9]===1&&b[6]===8){
          if(b[7]!==this.impermFromHand&&b[7]<5)this.impermLinks.set(b[16],4-b[7]);
          this.impermFromHand=undefined;
        }
        if(b[9]===0&&card===M.multifaker&&n===1)this.fakerLock=true;
        if (b[9] === 0) this.used.add(`${card}:${n}`);
        else this.enemyUsed.add(`${card}:${n}:${b[6]}`);
      }
      if (m.opcode === 83 && this.resolving === undefined) {
        const link = [...this.chains.values()].at(-1);
        if (link) {
          const targets = (link.targets ??= []) as PublicTarget[];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const next: PublicTarget = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
            if (!targets.some(t => t.controller === next.controller && t.location === next.location && t.sequence === next.sequence))
              targets.push(next);
          }
        }
      }
      if (m.opcode === 72) this.resolving = b[1];
      if (m.opcode === 75 || m.opcode === 76) {
        const link = this.chains.get(b[1]);
        if (link) link.disabled = true;
        if(m.opcode===75&&link?.owner===0&&link.card===M.multifaker&&link.effect===1)this.fakerLock=false;
      }
      if(m.opcode===50&&b.length>=13&&(v.getUint32(1,true)&0x7fffffff)===HAND_TRAPS.imperm&&b[9]===1&&b[10]===8)
        this.impermFromHand=b[6]===2&&(b[12]&5)?b[11]:undefined;
      if (m.opcode === 50 && b.length >= 13 && b[10] === 32 && b[12] & 5) {
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        if (link && !link.disabled) this.named.observeBanish(link.card, v.getUint32(1, true) & 0x7fffffff, b[6], turn);
      }
      if (m.opcode === 73) {
        const link = this.chains.get(b[1]);
        if (link && !link.disabled) {
          const column=this.impermLinks.get(b[1]);if(column!==undefined)this.impermColumns.add(column);
          if(link.owner===0&&this.currentBattle?.attacker.controller===1&&
            (link.card===M.linkuriboh&&link.location===4||link.card===M.kunquery&&link.location===2))this.defendedAttack=true;
          if(link.owner===0&&link.card===D.punishment)this.punishmentThrough=turn+(this.punishmentTurnPlayer===0?2:1);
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
        this.chains.clear();
        this.resolving = undefined;
        this.active = undefined;
        this.searchPlan = undefined;
        this.announced = this.calledTarget = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
        this.slumberSelected = 0;
        this.impermLinks.clear();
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
    const cardDecision = this.cardPolicy.answer(state, messages);
    if (cardDecision) return cardDecision;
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
    const plannedSpecialSummons =
      field.filter(c => monsters.has(c.code)).length >= 2 ||
      hand.some(c => [M.oneforone, M.meluseek, M.malwisp].includes(c.code as never)) ||
      (has(M.multifaker, 2) && own.some(c => c.location === 8 && !face(c) && (c.type ?? 0) & 4)) ||
      (has(M.manifestation, 8) && grave.some(c => monsters.has(c.code)));
    const frame: UtilityFrame = {
      ...state,
      used: this.used,
      enemyUsed: this.enemyUsed,
      chains: chain,
      plannedSpecialSummons,
      trapActivationExtends: has(M.multifaker, 2) && !used(M.multifaker) && !this.nonAltSpecial,
    };
    const ours = state.turnPlayer === 0,
      normalSpent = this.normalSummons >= (this.extraNormal ? 2 : 1);
    const freshTrap = own.some(
      x =>
        x.code !== M.waking &&
        (x.code !== M.manifestation || grave.some(g => monsters.has(g.code))) &&
        (x.type ?? 0) & 4 &&
        (x.location === 2 || (x.location === 8 && !face(x))),
    );
    const terminal = field.some(c => [M.hexstia, M.adminia].includes(c.code as never) && !((c.status ?? 0) & 1)) ||
      own.some(c => c.code === M.protocol && c.location === 8 && !this.impermColumns.has(c.sequence ?? -1)) &&
      field.some(c => monsters.has(c.code));
    const drawCost = (location: number, normalSummon = false) => {
      if (this.drawLocked) return 0;
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return (normalSummon ? 0 : this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyTaxes.get(tax) ?? 0);
    };
    const taxed = (location: number) => drawCost(location) > 0;
    const canExtend = (loc: number) => !taxed(loc) || !terminal && (drawCost(loc) === 1 || field.length === 0);
    const fakerRoute=!this.nonAltSpecial&&!used(M.multifaker,1)&&
      (chain.some(e=>e.owner===0&&e.card===M.multifaker&&!e.disabled&&!e.resolved)||
        has(M.multifaker,2)&&!used(M.multifaker)&&own.some(x=>x.location===8&&
          ((x.type??0)&4)&&!face(x)&&x.code!==M.waking&&(x.code!==M.manifestation||grave.some(g=>monsters.has(g.code)))));
    const inBattle=state.phase>=8&&state.phase<=128;
    const defensePending=chain.some(e=>e.owner===0&&!e.disabled&&!e.resolved&&
      (e.card===M.linkuriboh&&e.location===4||e.card===M.kunquery&&e.location===2));
    const enemyAttack=this.currentBattle?.attacker.controller===1?this.currentBattle:undefined;
    const incoming=enemyAttack&&enemies.find(c=>slot(c,enemyAttack.attacker as Card));
    const defender=enemyAttack?.defender&&field.find(c=>slot(c,enemyAttack.defender as Card));
    const combatThreat=!!incoming&&(incoming.attack??0)>0&&(!defender||
      (incoming.attack??0)>=(face(defender)&&((defender.position??0)&1)?defender.attack??0:defender.defense??0));
    const needBattleDefense=!this.defendedAttack&&!defensePending&&(!enemyAttack||combatThreat);
    const alt = (c: Card) => altergeistCards.has(c.code);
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
    const handValue = (c: UtilityCard): number =>
      hand.filter(x => x.code === c.code).length > 1
        ? 20
        : c.code === M.multifaker
          ? 160
          : c.code === M.marionetter
            ? 140
            : c.code === M.meluseek
              ? 130
              : c.code === M.kunquery
                ? 40
                : 100;
    const returnValue = (c: Card): number => {
      const context = { mode: 'return' as const, cards: state.cards, chains: chain };
      const base = publicFieldRemovalValue(c, this.enemyUsed, context);
      if (base <= 0) return base;
      return Math.max(base, publicFieldFollowupValue(c, this.enemyUsed), publicRemovalInterruptionValue(c, context));
    };
    const search = (c: Card): number => {
      const id = c.code;
      if (id === M.marionetter && ours && state.phase === 4 && !normalSpent && !has(id, 2)) return 1450;
      if (id === M.multifaker && !has(id, 2) && !has(id, 4)) return 1300;
      if (id === M.malwisp && ours && !used(id) && grave.some(x => monsters.has(x.code) && x.code !== id)) return 1250;
      if (id === M.marionetter && !normalSpent && !has(id, 2)) return 1200;
      if (id === M.protocol && !has(id, 8) && !has(id, 2)) return 1100;
      if (
        id === M.manifestation &&
        !has(id, 8) &&
        !has(id, 2) &&
        grave.some(x => monsters.has(x.code) || bosses.has(x.code))
      )
        return 1050;
      if (id === M.silquitous && !has(id, 4) && !has(id, 2)) return 950;
      if (id === M.meluseek && !has(id, 2)) return 850;
      return handValue(c) - (has(id, 2) ? 250 : 0);
    };
    const revival = (c: Card, allowsTrigger=true) =>
      !allowsTrigger ? c.code===M.meluseek&&!used(c.code,1)?1850:
        c.code===M.silquitous&&!has(c.code,4)?1650:c.code===M.multifaker?700:search(c) :
      c.code === M.multifaker && !used(M.multifaker, 1) && !this.nonAltSpecial
        ? 1800
        : c.code === M.hexstia
          ? 1600
          : c.code === M.silquitous && !has(M.silquitous, 4)
            ? 1500
            : c.code === M.marionetter && !used(M.marionetter, 1)
              ? 1400
              : search(c);
    const manifestationReturn = (c: Card): number => {
      if (chain.some(e => e.card === M.manifestation && !e.resolved)) return 1700;
      const target = this.equips.get(`${c.controller}:${c.location}:${c.sequence}`);
      return target && field.some(x => slot(x, target as Card) && x.code === M.meluseek && !used(x.code, 1))
        ? 1800
        : -1000;
    };
    const expend = (c: Card): number =>
      c.code === M.meluseek && !used(c.code, 1)
        ? 900
        : c.code === M.peritrator && !used(c.code, 1)
          ? 850
          : c.code === M.hexstia && !used(c.code, 1)
            ? 650
            : c.code === M.multifaker
              ? 400
              : c.code === M.marionetter && used(c.code, 1)
                ? 350
                : bosses.has(c.code)
                  ? -700
                  : c.location === 8
                    ? 250
                    : 200;
    const extraLocked=state.turn<=this.punishmentThrough;
    const rank = (c: Card): number => {
      if(extraLocked||!canExtend(64))return -1;
      if(!altergeistCards.has(c.code)&&(this.fakerLock||fakerRoute))return -1;
      const spellcaster = spellcasterLinkRank(c, frame, bosses);
      if (spellcaster !== undefined) return spellcaster;
      if (c.code === M.hexstia)
        return (field.length >= 3 ||
          (field.length >= 2 && has(M.pookuery, 2)) ||
          field.some(x => x.code === M.meluseek && !used(x.code, 1)) ||
          (!normalSpent && hand.some(x => monsters.has(x.code) && x.code !== M.pookuery))) &&
          (field.length >= 2 || (field.some(alt) && has(M.pookuery, 2))) &&
          (!has(c.code, 4) ||
            field.filter(x => alt(x) && x.code !== M.hexstia).length + Number(has(M.pookuery, 2)) >= 2)
          ? 245
          : -1;
      if (c.code === 21187631) return !has(c.code, 4) && field.length >= 3 ? 230 : -1;
      if (c.code === 79606837) return !has(c.code, 4) && !has(M.multifaker, 2) ? 235 : -1;
      if (c.code === M.banshee)
        return !has(c.code, 4) &&
          !used(c.code) &&
          (field.length >= 4 || (field.length >= 3 && field.some(x => (x.link ?? 0) >= 2)))
          ? 250
          : -1;
      if (c.code === M.adminia) return !has(c.code, 4) ? 270 : -1;
      if (c.code === M.memorygant) return state.turn > 1 && enemies.length ? 265 : -1;
      if ([M.linkuriboh, M.anima, M.almiraj].includes(c.code as never))
        return (state.turn === 1 || state.phase === 256 || !enemies.length) &&
          field.some(x => x.code === M.meluseek && !used(x.code, 1))
          ? !normalSpent && !has(M.marionetter, 2) && !has(M.multifaker, 2)
            ? 335
            : c.code === M.linkuriboh
              ? 235
              : 230
          : -1;
      if (c.code === 49725936) return state.turn > 1 && !has(M.hexstia, 64) && !has(M.borrelsword, 64) ? 240 : -1;
      if (c.code === M.borrelsword || c.code === M.access)
        return state.turn > 1 && (!has(M.hexstia, 4) || enemies.some(x => (x.attack ?? 0) >= 3000)) ? 265 : -1;
      return -1;
    };
    const counter = (c: Card, mode: 'monster_chain' | 'spell_trap_chain' | 'effect_chain', cost = 1) =>
      choosePublicCounter(
        chain,
        [
          {
            id: 'altergeist-counter',
            card: c.code,
            value: 290,
            source: { controller: c.controller, location: c.location, sequence: c.sequence ?? 0 },
            capability: {
              mode,
              negation: 'activation',
              cost,
              flexibility: mode === 'effect_chain' ? 3 : 1,
              minimumPriority: 75,
            },
          },
        ],
        frame,
      ).action === 'counter'
        ? 290
        : -1;
    const summonPriority=(c:Card)=>{
      if(!monsters.has(c.code)||(c.level??0)>4)return -1;
      if(c.code===M.marionetter)return !has(M.protocol,8)&&has(M.protocol,1)?400:245;
      if(c.code===M.meluseek)return enemies.some(t=>returnValue(t)>=85)?450:extraLocked?120:325;
      if(c.code===M.peritrator)return enemies.some(t=>((t.position??0)&1)&&(t.attack??0)>=(c.attack??0))?110:230;
      if(c.code===M.multifaker&&fakerRoute)return -1;
      return 60;
    };
    const punishmentTargets=enemies.map(c=>({c,value:remove(c)})).filter(({c})=>
      own.some(x=>x.location===64&&(x.attack??0)>=(c.attack??0)));
    const extraComeback=!extraLocked&&(has(M.hexstia,64)||has(M.adminia,64))&&
      (field.some(alt)||hand.some(c=>c.code===M.meluseek||c.code===M.marionetter));
    const punishmentScore = (c:Card)=>{
      const sends=own.filter(x=>x.location===64&&(x.attack??0)>=(c.attack??0));
      const ntss=sends.some(x=>x.code===D.ntss)?Math.max(0,...enemy.filter(x=>[4,8].includes(x.location)&&!slot(x,c)).map(remove)):0;
      const titaniklad=sends.some(x=>x.code===D.titaniklad)&&(!this.drawLocked&&has(D.ecclesia,1)||has(D.fleur,1))?30:0;
      const replacement=field.some(x=>x.code===M.hexstia&&!used(x.code)&&!((x.status??0)&1))||has(M.silquitous,4);
      return remove(c)+Math.max(ntss,titaniklad)-(extraComeback?45:0)-(replacement?25:0);
    };
    const memorygantBoost=(boss:Card,payment:Card,target:Card|undefined)=>{
      if(payment.code===M.memorygant||bosses.has(payment.code)||(payment.attack??0)<=0)return -1000;
      const attack=boss.attack??0;
      const boost=payment.attack??0;
      const defense=target?!!((target.position??0)&12):false;
      const power=target?(defense?target.defense??0:target.attack??0):0;
      const gainedLethal=ours&&!defense&&attack-power<state.lp[1]&&attack+boost-power>=state.lp[1];
      if(target&&((target.position??0)&5)&&!((target.status??0)&1)&&
          (REFLECT_DAMAGE_MONSTERS.has(target.code)||target.code===47172959))return -1000;
      if(!gainedLethal&&(!target||attack>power||attack+boost<=power))return -1000;
      return (gainedLethal?1000:300)+(power+boost-attack)/30+expend(payment)/10;
    };
    const unaffectedMonster = (c: Card) =>
      c.location === 4 && face(c) && !((c.status ?? 0) & 1) &&
      ([M.falcon, 54082269, 11738489].includes(c.code) || c.code === 83827392 && (c.overlays?.length ?? 0) >= 5);
    const adminiaStealValue = (c: Card) => {
      if (c.controller !== 1 || c.location !== 4 || !face(c) || unaffectedMonster(c) || !publicMonsterTargetable(c, frame))
        return -1000;
      return remove(c);
    };
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw);
      const inImpermCol = c.location === 8 && c.sequence !== undefined && this.impermColumns.has(c.sequence);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn) || publicSpellSuppressed(c, frame) ||
          inImpermCol && id !== M.protocol) return -1;
      const revivalTarget = calledRevivalTargetInstance(c, frame);
      const named =
        namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ??
        revivalTarget?.code ??
        calledEffectTarget(c, frame);
      if (named !== undefined) {
        this.announced = named;
        this.calledTarget = id === NAMED_COUNTERS.called && revivalTarget?.code === named ? revivalTarget : undefined;
        return 330;
      }
      const spellcaster = spellcasterLinkActivation(c, n, frame, this.drawLocked);
      if (spellcaster !== undefined) return spellcaster;
      if(id===D.punishment)return punishmentTargets.some(({c})=>punishmentScore(c)>=95)?265:-1;
      const dogma = dogmatikaActivation(
        c,
        n,
        frame,
        (p.choices ?? []).some(o => o.label === '特殊召唤' && o.card?.location === 64 && rank(detail(o.card)) > 0),
        this.drawLocked,
      );
      if (dogma !== undefined) return dogma;
      if (id === 83326048) return barrierDeclaration(frame) !== undefined ? 290 : -1;
      if (id === 36975314) return enemies.some(x => publicNegationTargetValue(x, frame) > 70) ? 270 : -1;
      if (id === 21187631) return 280;
      if (id === 79606837) return counter(c, 'effect_chain');
      if (id === NAMED_COUNTERS.called || id === NAMED_COUNTERS.crossout) return -1;
      if(id===M.multifaker){
        if(c.location===2)
          return !taxed(2)||!terminal&&(!field.length||has(M.hexstia,64)||(!this.nonAltSpecial&&!taxed(1)))?310:-1;
        if(this.nonAltSpecial)return -1;
        const immediateBounce=has(M.silquitous,1)&&enemy.some(x=>[4,8].includes(x.location)&&returnValue(x)>=90);
        const link=ours&&!extraLocked&&!taxed(64)&&has(M.hexstia,64)&&field.some(alt);
        return canExtend(1)||immediateBounce||link?310:-1;
      }
      if (id === M.meluseek) return c.location === 16 && this.drawLocked ? -1 : 300;
      if (id === M.peritrator) return 285;
      if(id===M.malwisp){
        if(c.location===2)return canExtend(2)&&(!taxed(16)||!terminal)?290:-1;
        return canExtend(16)||ours&&!extraLocked&&!taxed(64)&&!has(M.adminia,4)&&has(M.adminia,64)&&field.filter(alt).length>=2?290:-1;
      }
      if(id===M.pookuery)return 290;
      if (id === M.marionetter)
        return n === 0
          ? 300
          : grave.some(
                x =>
                  (x.code === M.multifaker && !used(M.multifaker, 1) && !this.nonAltSpecial) ||
                  (x.code === M.silquitous && !has(x.code, 4)) ||
                  (x.code === M.meluseek && !used(x.code, 1)) ||
                  bosses.has(x.code),
              ) && canExtend(16) && own.some(x => [4, 8].includes(x.location) && alt(x) && face(x) && expend(x) > 0)
            ? 255
            : -1;
      if (id === M.hexstia) return c.location === 16 ? (this.drawLocked ? -1 : 300) : counter(c, 'spell_trap_chain');
      if (id === M.protocol) {
        if (n === 1) return inImpermCol ? -1 : counter(c, 'monster_chain');
        const alreadyProtected = own.some(
          x => x.code === id && x.location === 8 && face(x) && !((x.status ?? 0) & 1) &&
            !this.impermColumns.has(x.sequence ?? -1) && !slot(c, x),
        );
        const pendingTrap = chain.some(e => e.owner === 0 && e.location === 8 && !e.disabled && !e.resolved);
        const triggerFaker = has(M.multifaker, 2) && !used(M.multifaker) && !this.nonAltSpecial && !pendingTrap;
        if (inImpermCol) {
          const hasCleanSetTrap = own.some(
            x => x.location === 8 && !face(x) && ((x.type ?? 0) & 4) && x.code !== M.waking &&
              !this.impermColumns.has(x.sequence ?? -1),
          );
          return !face(c) && triggerFaker && !hasCleanSetTrap ? 210 : -1;
        }
        return triggerFaker ||
          (!alreadyProtected &&
            (chain.some(e => e.owner === 0 && e.location === 4 && altergeistCards.has(e.card)) ||
              (!!opposing && field.some(alt))))
          ? 280
          : -1;
      }
      if (id === M.silquitous) {
        if (c.location === 16) return 270;
        return (ours || !!opposing || state.phase >= 4) &&
          enemy.some(
            x =>
              [4, 8].includes(x.location) &&
              returnValue(x) > (ours || state.phase === 512 ? 25 : 60) &&
              !(
                x.location === 8 &&
                chain.some(e => e.owner === 1 && e.location === 8 && e.sequence === x.sequence) &&
                !((x.type ?? 0) & 0xe0000) &&
                !assessPublicEffect(
                  chain.find(e => e.owner === 1 && e.location === 8 && e.sequence === x.sequence)!,
                  frame,
                ).removalStops
              ) &&
              !(x.code === M.village && field.some(y => y.race === 2)),
          )
          ? 280
          : -1;
      }
      if(id===M.kunquery)return c.location!==2||needBattleDefense&&
        (!taxed(2)||combatThreat||!terminal)?290:-1;
      if (id === M.spoofing) {
        // One pending search or trap flip already supplies the planned resource.
        if (p.opcode !== 12 && chain.some(e => e.owner === 0 && e.card === id && !e.disabled && !e.resolved)) return -1;
        const pendingTrap = chain.some(e => e.owner === 0 && e.location === 8 && !e.disabled && !e.resolved);
        const threatened = chain.some(
          e =>
            e.owner === 1 &&
            !e.disabled &&
            !e.resolved &&
            e.targets?.some(t => own.some(x => alt(x) && slot(x, t as Card))),
        );
        const needFaker =
          !has(M.multifaker, 2) &&
          !has(M.multifaker, 4) &&
          has(M.multifaker, 1) &&
          !chain.some(e => e.owner === 0 && e.card === M.multifaker && !e.disabled && !e.resolved);
        const needStarter =
          !(has(M.multifaker, 2) && field.some(alt) && !freshTrap) &&
          ours &&
          state.phase === 4 &&
          !chain.some(e => e.owner === 0 && e.card !== M.spoofing && !e.resolved) &&
          !normalSpent &&
          !hand.some(x => x.code === M.marionetter || x.code === M.meluseek) &&
          own.some(x => x.location === 1 && [M.marionetter, M.meluseek].includes(x.code as never));
        return !this.drawLocked &&
          ((!face(c) && has(M.multifaker, 2) && !pendingTrap && !used(M.multifaker)) ||
            needFaker ||
            needStarter ||
            threatened)
          ? 260
          : -1;
      }
      if (id === M.manifestation)
        return c.location === 16
          ? this.drawLocked
            ? -1
            : 260
          : canExtend(16)&&grave.some(x => monsters.has(x.code) || bosses.has(x.code))
            ? 275
            : -1;
      if (id === M.village) return field.some(x => x.race === 2) ? 240 : -1;
      if (id === M.order)
        return opposing &&
          opposing.location === 8 &&
          enemy.some(x => x.code === opposing.card && x.location === 8 && (x.type ?? 0) & 2) &&
          assessPublicEffect(opposing, frame).priority >= 60
          ? 285
          : -1;
      if (id === M.extravagance) return this.drawLocked ? -1 : 360;
      if (id === M.oneforone)
        return canExtend(1) && hand.some(x => (x.type ?? 0) & 1 && (x.code !== M.multifaker || !freshTrap)) ? 340 : -1;
      if (id === M.waking) return 300;
      if(id===M.duster){
        const targets=enemy.filter(x=>x.location===8).map(x=>remove(x)+
          (face(x)&&!((x.status??0)&1)&&[M.protocol,M.village,M.order].includes(x.code as never)?30:0))
          .filter(n=>n>0).sort((a,b)=>b-a);
        const gain=(targets[0]??0)+(targets[1]??0);
        const damage=state.turn>1&&!enemies.length?field.reduce((n,x)=>n+(((x.position??0)&1)?x.attack??0:0),0):0;
        return !ours?gain>=65?270:-1:[1,2,4].includes(state.phase)&&damage<state.lp[1]&&gain>=70+damage/100?270:-1;
      }
      if (id === M.linkuriboh) {
        if(c.location===4)return needBattleDefense?280:-1;
        return c.location === 16 &&
          !fakerRoute &&
          !this.drawLocked &&
          canExtend(16) && !this.fakerLock &&
          field.some(x => x.code === M.meluseek && !used(x.code, 1)) &&
          ((ours && (state.turn === 1 || state.phase === 256)) ||
            chain.some(
              e =>
                e.owner === 1 &&
                !e.disabled &&
                e.targets?.some(t => field.some(x => x.code === M.meluseek && slot(x, t as Card))),
            ))
          ? 235
          : -1;
      }
      if (id === M.anima) return 270;
      if (id === M.haunted)
        return has(M.multifaker, 2) && hand.some(x => alt(x) && x.code !== M.multifaker)
          ? 300
          : counter(c, 'spell_trap_chain');
      if(id===M.revitalization){
        if(c.location===16){
          const next=Math.max(0,...hand.map(summonPriority));
          return next>=230&&(!ours||normalSpent||next>=325&&hand.filter(x=>summonPriority(x)>=230).length>=2)?290:-1;
        }
        return canExtend(16)&&grave.some(x=>altergeistCards.has(x.code)&&((x.type??0)&0x4000000))?260:-1;
      }
      if (id === M.failover) return 260;
      if (id === M.adminia) {
        if (n === 0) return 300;
        if (c.location !== 4 || !(state.phase === 4 || state.phase === 256)) return -1;
        const ownCosts = own.filter(x => x.location === 4 || x.location === 8);
        if (!ownCosts.length) return -1;
        const hasCheapCost = ownCosts.some(x => !slot(x, c) && !bosses.has(x.code));
        return enemies.some(x => {
          const val = adminiaStealValue(x);
          return hasCheapCost ? val > 80 : val >= 92 || val > 80 && (x.attack ?? 0) >= 2500;
        })
          ? 290
          : -1;
      }
      if (id === M.banshee) return c.location === 16 ? 280 : !used(M.multifaker, 1) && has(M.multifaker, 1) ? 270 : -1;
      if(id===M.memorygant){
        if(c.description===96)return grave.some(g=>(g.type??0)&1)?280:-1;
        if(n===1||c.description===221)return enemies.some(x=>remove(x)>45)?285:-1;
        const battle=this.currentBattle;
        const relevant=battle&&(ours?battle.attacker.sequence===c.sequence:battle.defender?.sequence===c.sequence);
        const opposingBody=ours?battle?.defender:battle?.attacker;
        const target=opposingBody&&enemies.find(x=>slot(x,opposingBody as Card));
        return relevant&&inBattle&&field.some(x=>memorygantBoost(c,x,target)>0)?280:-1;
      }
      if (id === M.exterio) return counter(c, 'spell_trap_chain', 0);
      if (id === M.falcon) return 280;
      if (id === 49725936)
        return n === 0
          ? counter(c, 'effect_chain')
          : !has(M.hexstia, 4) && grave.some(x => x.code === M.hexstia)
            ? 260
            : -1;
      if (id === M.borrelsword)
        return n === 1
          ? 280
          : (!ours || this.attackFinished) &&
              publicDoubleAttackWindow(state.cards, state.phase, state.turnPlayer, id, this.attackedBodies)
            ? 280
            : -1;
      if (id === M.access) return n === 0 ? 280 : enemy.some(x => [4, 8].includes(x.location)) ? 280 : -1;
      if((isDrawTax(id)||id===DRAW_HAND_TRAPS.droll)&&[256,512].includes(state.phase)&&
        !(isDrawTax(id)&&opposing&&publicEffectSpecialSummons(opposing)))return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () =>
          ours &&
          !terminal &&
          (hand.some(x => [M.oneforone, M.meluseek, M.malwisp].includes(x.code as never)) ||
            field.filter(alt).length >= 2),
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
        opponentDrawTaxActive: this.enemyTaxes.size>0,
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
      if (board !== undefined)
        return preSummonSpellPriority(
          c,
          frame,
          id === M.desires && board > 0 ? (has(M.multifaker, 2) || has(M.multifaker, 4) ? 270 : 200) : board,
        );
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
      if (id === M.desires) return this.drawLocked ? -1 : 220;
      return -1;
    };
    const position = (c: Card) =>
      publicBattlePosition(
        c,
        state.cards,
        ours && state.turn > 1 && state.phase >= 4 && state.phase <= 128,
        c.code === M.meluseek && !((c.status ?? 0) & 1),
      );
    const battle=(a:Card,b:Card)=>{
      const cards=state.cards.map(x=>({...x,equippedTo:this.equips.get(`${x.controller}:${x.location}:${x.sequence}`)}));
      const guardian=b.code===47172959&&face(b)&&!((b.status??0)&1);
      let score=guardian?-1:publicBattleAttackValue(a,b,{cards});
      if(score<=0&&!guardian&&a.code===M.borrelsword&&!((a.status??0)&1)&&!used(M.borrelsword,1)&&
          face(b)&&!unaffectedMonster(b)&&(b.attack??0)>0){
        const gain=Math.floor((b.attack??0)/2);
        score=publicBattleAttackValue(
          {...a,attack:(a.attack??0)+gain},
          {...b,attack:(b.attack??0)-gain},
          {cards},
        );
      }
      if(score>0)return score;
      const power=b.code?((b.position??0)&12?b.defense??0:b.attack??0):1850;
      const reflected=face(b)&&!((b.status??0)&1)&&
        (guardian||REFLECT_DAMAGE_MONSTERS.has(b.code)||[18377261,54862960,6327734].includes(b.code));
      return -1-Math.max(0,reflected?(a.attack??0)-power:power-(a.attack??0));
    };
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
        if (o.card.code === M.spoofing) {
          const escapingFaker = field.some(
            c =>
              c.code === M.multifaker &&
              chain.some(e => e.owner === 1 && !e.disabled && e.targets?.some(t => slot(c, t as Card))),
          );
          this.searchPlan =
            escapingFaker && !has(M.multifaker, 2) && has(M.multifaker, 1)
              ? M.multifaker
              : own.filter(c => c.location === 1 && monsters.has(c.code)).sort((a, b) => search(b) - search(a))[0]
                  ?.code;
        }
        this.active = detail(o.card);
        if (o.card.code === NAMED_COUNTERS.called && ['发动', '连锁发动'].includes(o.label)) {
          const rev = calledRevivalTargetInstance(this.active, frame);
          const named =
            namedStarterProtection(this.active, frame, starters) ??
            drawInterruptionCounterTarget(this.active, frame) ??
            rev?.code ??
            calledEffectTarget(this.active, frame);
          this.announced = named;
          this.calledTarget = rev && rev.code === named ? rev : undefined;
        }
        if(o.card.code===D.punishment)this.punishmentTurnPlayer=state.turnPlayer;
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
          this.attackFinished = false;
          this.attacker = detail(o.card);
          this.attacked = true;
          this.attackedBodies.add(`${o.card.controller}:${o.card.location}:${o.card.sequence}`);
        }
      }
      return emit({ value: o.value }, 'rank legal Altergeist routes and shared responses');
    };
    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first selection');
    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation(o.card!);
          if (o.label === '特殊召唤') score = c.location === 64 ? rank(c) : canExtend(c.location) ? 240 : -1;
          if (o.label === '通常召唤' && (c.level ?? 0) <= 4)
            score =
              id === M.marionetter
                ? !freshTrap || ((has(M.spoofing, 2) || has(M.spoofing, 8)) && hand.some(x => alt(x) && x.code !== id))
                  ? 325
                  : has(M.meluseek, 16)
                    ? 315
                    : 295
                : id === M.meluseek
                  ? !has(M.multifaker, 2) && !has(M.multifaker, 4)
                    ? 310
                    : 285
                  : id === M.peritrator
                    ? 280
                    : id === M.multifaker
                      ? !freshTrap || (has(M.silquitous, 4) && !used(M.silquitous))
                        ? 225
                        : -1
                      : id === D.ecclesia
                        ? 210
                        : monsters.has(id)
                          ? 220
                          : (c.type ?? 0) & 0x1000 && field.length && has(50588353, 64) && !has(M.multifaker, 2)
                            ? 230
                            : !field.length && has(M.village, 2) && c.race === 2
                              ? 180
                              : -1;
          const halqTunerNormal =
            o.label === '通常召唤' &&
            Boolean((c.type ?? 0) & 0x1000) &&
            field.length > 0 &&
            has(50588353, 64) &&
            !has(M.multifaker, 2);
          if (o.label === '通常召唤' && !halqTunerNormal)
            score = guardNormalSummon(id, c.level ?? 0) ?? (terminal && drawCost(2, true) > 0 ? score - 100 : score);
          else if (halqTunerNormal && terminal && drawCost(2, true) > 0) score -= 100;
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536))
            score =
              id === M.spoofing && has(id, 8)
                ? -1
                : own.some(x => x.location === 8 && x.code === id)
                  ? 15
                  : [40605147, 41420027, 84749824, 10045474, 83326048].includes(id)
                    ? 75
                    : id === M.spoofing
                      ? 65
                      : id === M.protocol
                        ? 60
                        : id === M.manifestation
                          ? 55
                          : 35;
          if (o.label === '改变表示形式' && (!face(c) || (c.position ?? 0) !== position(c))) score = 45;
          if (o.label === '攻击') score = c.direct ? (c.attack ?? 0) : Math.max(-1, ...enemies.map(x => battle(c, x)));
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
    if (p.opcode === 12 && p.card) {
      const description=p.description===221&&p.card.location===4&&[M.multifaker,M.malwisp].includes(p.card.code as never)
        ?p.card.code*16+1:p.description??p.card.description;
      const card = { ...p.card, description };
      return activation(card) > 0
        ? choose({ value: 1, label: '发动', card })
        : emit({ value: 0 }, 'decline optional effect');
    }
    if(p.opcode===13&&(p.description===30||p.description===31)&&this.attacker){
      const attacker=field.find(c=>c.code===this.attacker!.code&&slot(c,this.attacker!));
      const direct=attacker?.code===M.meluseek&&!((attacker.status??0)&1)||!enemies.length;
      return emit({value:Number(!!attacker&&(direct||p.description===30&&enemies.some(c=>battle(attacker,c)>0)))},'recheck current battle after replay');
    }
    if (p.opcode === 13 && source === D.fleur)
      return emit({ value: enemies.some(x => face(x)) ? 1 : 0 }, 'negate only an enemy monster');
    if (p.opcode === 13) return emit({ value: 1 }, 'accept native continuation');
    if (p.opcode === 14) {
      let desc: number | undefined;
      if (source === 83326048) desc = barrierDeclaration(frame);
      if (source === D.titaniklad) desc = 1190;
      if (source === 84211599) return emit({ value: p.choices?.at(-1)?.value ?? 0 }, 'dig six from expendable extra');
      if (source === M.extravagance)
        return emit({ value: p.choices?.at(-1)?.value ?? 0 }, 'draw two with expendable extra deck');
      const o = p.choices?.find(o => Number(o.descriptionId ?? o.label) === desc) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'select offered effect branch');
    }
    if (p.opcode === 22) {
      let remaining = p.count ?? 0;
      const counts = (p.cards ?? []).map(c => {
        const n = Math.min(remaining, c.available ?? 0);
        remaining -= n;
        return n;
      });
      if (!remaining) return emit({ counts }, 'pay native spell counters');
      return;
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
                ? this.summonTarget === M.hexstia
                  ? field.some(x => alt(x) && x.sequence === (c.sequence === 5 ? 1 : 3))
                    ? 400
                    : 200
                  : (own.find(x => x.code === this.summonTarget)?.type ?? 0) & 0x4000000
                    ? 100
                    : -100
                : field.some(
                      x =>
                        x.code === M.hexstia &&
                        ((x.sequence === 5 && c.sequence === 1) ||
                          (x.sequence === 6 && c.sequence === 3) ||
                          ((x.sequence ?? 0) < 4 && c.sequence === x.sequence! + 1)),
                    )
                  ? 180
                  : ([30, 50, 29, 48, 28][c.sequence] ?? 0)
              : c.controller===0&&c.location===8?
                -(this.impermColumns.has(c.sequence)||[...this.impermLinks.values()].includes(c.sequence)?100:0)-
                (enemy.some(x=>x.location===8&&x.sequence===4-c.sequence&&!face(x))?10:0):0,
        }))
        .sort((a, b) => b.value - a.value);
      return emit(
        { indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) },
        'reserve extra monster zone for protected Synchro or link',
      );
    }
    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = c ? position(c) === 1 : false;
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }
    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order native cards');
    if (p.opcode === 26 && p.finishable) return emit({ cancel: true }, 'finish native materials');
    if (p.cards?.length && [15, 20, 26].includes(p.opcode)) {
      const value = (raw: Card): number => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if(this.hint===549&&p.opcode===15&&this.attacker&&
          isBattleAttackTargetPrompt(ours,inBattle,chain.length,p.min??0,p.max??0,p.cards!))return battle(detail(this.attacker),c);
        if(source===M.memorygant&&loc===4&&this.hint===500){
          const boss=field.find(x=>x.code===M.memorygant);
          const battle=this.currentBattle;
          const opponent=ours?battle?.defender:battle?.attacker;
          const target=opponent&&enemies.find(x=>slot(x,opponent as Card));
          return boss?memorygantBoost(boss,c,target):-1000;
        }
        if(source===M.memorygant&&loc===16&&this.hint===521)return -revival(c);
        if(source===M.revitalization&&loc===2)return summonPriority(c);
        if(source===D.punishment&&c.controller===1&&loc===4)return punishmentScore(c);
        if(source===D.punishment&&loc===64){
          const second=enemy.some(x=>[4,8].includes(x.location)&&
            !chain.some(e=>e.card===D.punishment&&e.targets?.some(t=>slot(x,t as Card)))&&remove(x)>=65);
          if(id===D.ntss)return second?2400:1000;
          if(id===D.titaniklad)return !this.drawLocked&&(has(D.ecclesia,1)||has(D.fleur,1))?2300:850;
        }
        if (source === NAMED_COUNTERS.called) {
          const chainsForCalled = chain.at(-1)?.card === NAMED_COUNTERS.called && chain.at(-1)?.owner === 0
            ? chain.slice(0, -1)
            : chain;
          const rev = this.calledTarget ??
            calledRevivalTargetInstance({ code: NAMED_COUNTERS.called, controller: 0, location: 8 }, { ...frame, chains: chainsForCalled });
          if (rev) {
            if (slot(c, rev as Card) && id === rev.code) return 1500;
            return c.controller === 1 && id === rev.code ? 500 : -1000;
          }
          return c.controller === 1 && id === this.announced ? 1000 : -1000;
        }
        if (source === DD_CROW || (source !== undefined && BYSTIALS.includes(source)))
          return graveInterruptionTargetValue(c, frame);
        if ([HAND_TRAPS.imperm, 97268402, 52038441].includes(source as never) && c.controller === 1)
          return (
            publicNegationTargetValue(c, frame) + (opposing?.card === id && opposing.sequence === c.sequence ? 300 : 0)
          );
        if (source === 14087893 || source === 27243130) return spellProtectionTarget(c, source, frame);
        const spellcaster = spellcasterLinkSelection(c, source, this.hint, frame);
        if (spellcaster !== undefined) return spellcaster;
        const dogma = dogmatikaSelection(c, source, frame);
        if (dogma !== undefined) return dogma;
        if (source === 84211599 && loc === 64) return bosses.has(id) ? -1000 : id === M.linkuriboh ? -500 : 100;
        if (source === M.borrelsword && this.hint !== 500)
          return publicDoubleAttackTarget(c, source, this.attackedBodies);
        if (c.controller === 1)
          return source === M.silquitous
            ? returnValue(c)
            : source === M.adminia
              ? adminiaStealValue(c)
              : source === M.kunquery
                ? publicNegationTargetValue(c, frame)
                : remove(c);
        if (source === M.duster && c.controller === 0) return -10000;
        if (source === M.exterio && loc === 16) return alt(c) ? -1000 : 100;
        if (source === M.waking) return id === M.exterio ? 4000 : id === M.falcon ? 3000 : (c.attack ?? 0);
        if (source === M.extravagance && loc === 64) return bosses.has(id) ? -1000 : 0;
        if (source === M.spoofing && loc === 1 && this.searchPlan) return id === this.searchPlan ? 10000 : -1000;
        if (
          source === M.spoofing &&
          loc !== 1 &&
          chain.some(e => e.owner === 1 && !e.disabled && !e.resolved && e.targets?.some(t => slot(c, t as Card)))
        )
          return 5000;
        if (source === M.spoofing && loc !== 1)
          return id === this.searchPlan
            ? -2000
            : id === M.multifaker
              ? -1000
              : loc === 2
                ? -handValue(c) + 1500
                : id === M.protocol
                  ? 100
                  : id === M.manifestation
                    ? chain.some(e => e.card === id && !e.resolved)
                      ? 900
                      : -500
                    : bosses.has(id)
                      ? -900
                      : 0;
        if (source === M.protocol && [4, 8].includes(loc))
          return bosses.has(id)
            ? -900
            : id === M.manifestation
              ? -800
              : id === M.meluseek && !used(id, 1)
                ? 1000
                : id === M.haunted
                  ? 900
                  : id === M.protocol
                    ? 800
                    : expend(c);
        if (source === M.silquitous && [4, 8].includes(loc))
          return id === M.protocol &&
            (own.filter(x => x.code === id && x.location === 8).length > 1 ||
              (ours && (has(M.multifaker, 2) || has(M.protocol, 2))))
            ? 1900
            : id === M.multifaker
              ? has(id, 2)
                ? 300
                : 1500
              : id === M.manifestation
                ? manifestationReturn(c)
                : id === M.marionetter
                  ? 900
                  : expend(c);
        if (
          source === M.marionetter &&
          loc === 1 &&
          id === M.haunted &&
          has(M.multifaker, 2) &&
          hand.some(x => monsters.has(x.code) && x.code !== M.multifaker)
        )
          return 2500;
        if (source === M.marionetter && loc === 1)
          return id === M.protocol && !has(id, 8) ? 2000 : id === M.manifestation ? 1900 : search(c);
        if (source === M.multifaker && loc === 1)
          return id === M.silquitous && !has(id, 4) ? 2000 : id === M.meluseek ? 1600 : search(c);
        if (source === M.banshee && loc === 1) return id === M.multifaker ? 2500 : search(c);
        if (source === M.peritrator && loc === 1)
          return id === M.revitalization && !has(id, 16) ? 2300 : id === M.multifaker ? 2000 : search(c);
        if (source === M.oneforone && loc === 1) return id === M.meluseek ? 2000 : search(c);
        if (loc === 16) return revival(c,source!==M.malwisp);
        if (loc === 1) return search(c);
        if (loc === 4 && source === M.hexstia && id === M.hexstia) return -1500;
        if (loc === 4 && source === M.hexstia && this.hint === 533)
          return expend(c) + (c.sequence === 1 || c.sequence === 3 ? 0 : 150);
        if (loc === 4 && source === M.adminia && id === M.adminia) return -1500;
        if (loc === 4 || loc === 8) return expend(c);
        if (loc === 64) return rank(c);
        if (loc === 2) return -handValue(c);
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
      if (this.hint === 509 && ranked[0]) this.summonTarget = ranked[0].c.code;
      const count =
        p.opcode === 26
          ? 1
          : source === M.duster
            ? Math.max(p.min ?? 1, Math.min(p.max ?? 1, ranked.filter(x => x.v > 0).length))
            : Math.max(1, p.min ?? 1);
      return emit(
        { indices: ranked.slice(0, count).map(x => x.i) },
        'select resources, legal materials and public targets',
      );
    }
    return;
  }
}
