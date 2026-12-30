import { CardPolicy } from './SharedCardPolicy.ts';
import { effectDisabled } from './SharedBreakerPolicy.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import { GENERIC_HANDTRAPS, isBattleAttackTargetPrompt, resolvePromptCardCode } from './SharedPilotGuardrails.ts';
import { PHOENIX, KAIJU, kaijuSummonValue, phoenixActivation, phoenixSelection } from './SharedSecondaryEngines.ts';
import {
  assessPublicEffect,
  publicSelectionDetails,
  choosePublicCounter,
  publicNegationTargetValue,
  publicEffectOnlyNegatesFieldTargets,
  publicEffectClearsBoard,
  publicEffectRevivesFromGrave,
  publicEffectSpecialSummons,
  publicMonsterTargetable,
  PublicNamedNegation,
  PublicSetBanishTracker,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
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
  CONTROL_TRAPS,
  DD_CROW,
  BYSTIALS,
  utilityPlans,
  thrustSetSearchValue,
  utilitySelection,
  expandFieldFirstSelection,
  type UtilityCard,
  type UtilityFrame,
} from './SharedUtilityPolicy.ts';

export const SKYSTRIKER = {
  raye: 26077387,
  roze: 37351133,
  engage: 63166095,
  hornet: 52340444,
  hornetToken: 52340445,
  anchor: 98338152,
  afterburner: 99550630,
  jamming: 25955749,
  role: 24010609,
  base: 97616504,
  area: 50005218,
  eagle: 25733157,
  shark: 51227866,
  kagari: 63288573,
  shizuku: 90673288,
  hayate: 8491308,
  kaina: 12421694,
  zeke: 75147529,
  rota: 32807846,
  goods: 35726888,
  metal: 73594093,
  upstart: 70368879,
  jet: 9742784,
  halq: 50588353,
  unicorn: 38342335,
  phoenix: 2857636,
  bomber: 5821478,
  sorc: 61665245,
  chanbara: 42110604,
  kuriboh: 41999284,
  accesscode: 86066372,
  selene: 45819647,
  linkage: 9726840,
  hamp: 33331231,
  azalea: 98462037,
  temperance: 56741506,
  zero: 17217034,
  dharc: 8264361,
  sp: 29301450,
  typhon: 93039339,
  succession: 99674361,
  foolish: 81439173,
  slumber: 99330325,
} as const;
const S = SKYSTRIKER;
const links = new Set<number>([S.kagari, S.shizuku, S.hayate, S.kaina, S.zeke, S.azalea, S.temperance, S.zero]);
const spells = new Set<number>([
  S.engage,
  S.hornet,
  S.anchor,
  S.afterburner,
  S.jamming,
  S.role,
  S.base,
  S.area,
  S.eagle,
  S.shark,
  S.linkage,
]);
const starters = new Set<number>([
  S.raye,
  S.roze,
  S.engage,
  S.hornet,
  S.rota,
  S.area,
  S.linkage,
  PHOENIX.fusion,
  PHOENIX.verte,
]);
type Card = UtilityCard & {
  level?: number;
  link?: number;
  rank?: number;
  defense?: number;
  description?: number;
  direct?: boolean;
  parameter?: number;
  tribute?: number;
  available?: number;
  baseAttack?: number;
  linkMarker?: number;
};
type Choice = { value: number; label: string; card?: Card | null; descriptionId?: number };
type Prompt = {
  opcode: number;
  player?: number;
  retry?: boolean;
  card?: Card & { sequence: number };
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
const slot = (a: Pick<UtilityCard,keyof PublicTarget>, b: Pick<UtilityCard,keyof PublicTarget>) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const effect = (c: Card) =>
  c.description !== undefined && c.description >= c.code * 16 && c.description < c.code * 16 + 16
    ? c.description - c.code * 16
    : 0;

const arrowOffsets = [
  [1,-1,-1],[2,0,-1],[4,1,-1],[8,-1,0],[32,1,0],[64,-1,1],[128,0,1],[256,1,1],
];
const linkCoordinates = (controller: number, sequence: number) => sequence<5
  ? [controller===0?sequence:4-sequence,controller===0?0:2]
  : [(sequence===5)===(controller===0)?1:3,1];
function pointsToMainZone(card: Card, zone: number): boolean {
  if (card.location!==4||!face(card)||card.sequence===undefined) return false;
  const markers=card.linkMarker??(card.code===S.bomber?135:0);
  const [x,y]=linkCoordinates(card.controller,card.sequence);
  const direction=card.controller===0?1:-1;
  return arrowOffsets.some(([bit,dx,dy])=>!!(markers&bit)&&x+direction*dx===zone&&y+direction*dy===0);
}

/** Independent public-information control policy. Native offers own legality;
 * generic hand traps and counter capabilities remain in the shared modules. */
export class SkyStrikerPilot {
  private readonly cardPolicy = new CardPolicy();
  private cursor = 0;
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
  private impermColumns = new Set<number>();
  private handImpermanence?: number;
  private noDirect = false;
  private bomberOnly = false;
  private sharkTarget?: Card;
  private anchorTarget?: Card;
  private named = new PublicNamedNegation();
  private setBanish = new PublicSetBanishTracker();
  private announced?: number;
  private calledTarget?: PublicTarget & { code: number };
  private calledCode?: number;
  private summonTarget?: number;
  private attacker?: Card;
  private awaitingAttackTarget = false;
  private attacked = false;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private roleSent = false;
  private attackFinished = false;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  private slumberSelected = 0;
  readonly trace: any[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }
  status() {
    return { program: 'skystriker', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      if (m.opcode === 40) {
        this.awaitingAttackTarget = false;
        this.used.clear();
        this.impermColumns.clear();
        this.enemyTaxes.clear();
        this.taxedDraws = 0;
        this.handImpermanence = undefined;
        this.attacker = undefined;
        this.bomberOnly = this.noDirect = false;
        this.enemyUsed.clear();
        this.normalUsed =
          this.drawLocked =
          this.ownTax =
          this.attacked =
          this.roleSent =
          this.attackFinished =
            false;
      }
      if (m.opcode === 114) this.awaitingAttackTarget = false;
      if (m.opcode === 114) this.attackFinished = true;
      if (m.opcode === 90 && b.length>=3 && b[1]===1 && this.enemyTaxes.size) this.taxedDraws+=b[2];
      if (m.opcode === 50) {
        if (b.length>=13 && (v.getUint32(1,true)&0x7fffffff)===HAND_TRAPS.imperm &&
          b[5]===1 && b[6]===2 && b[9]===1 && b[10]===8 && (b[12]&5)) this.handImpermanence=b[11];
        const link = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
        this.setBanish.observeMove(b, link?.card === S.role && link.effect === 1 && !link.disabled);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode===2 && b.length>=7 && b[1]===11 && this.resolving!==undefined) {
        const link=this.chains.get(this.resolving);
        if (link?.owner===1&&link.card===HAND_TRAPS.imperm&&link.location===8&&link.sequence!==undefined&&
            link.sequence<5&&v.getUint32(3,true)===1<<(8+link.sequence)) this.impermColumns.add(4-link.sequence);
      }
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9)
        this.pendingSummon = {
          code: v.getUint32(1, true) & 0x7fffffff,
          controller: b[5],
          location: b[6],
          sequence: b[7],
          position: b[8],
        };
      if (m.opcode === 61 || m.opcode === 63) {
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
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
          impermColumn: card===HAND_TRAPS.imperm&&b[9]===1&&b[6]===8&&b[7]<5&&
            this.handImpermanence!==b[7]?4-b[7]:undefined,
        });
        if (card===HAND_TRAPS.imperm&&b[9]===1) this.handImpermanence=undefined;
        if (b[9] === 0 && card === S.role && description === S.role * 16) this.roleSent = true;
        if (b[9] === 0) this.used.add(`${card}:${n}`);
        else this.enemyUsed.add(`${card}:${n}:${b[6]}`);
      }
      if (m.opcode === 83 && this.resolving === undefined) {
        const link = [...this.chains.values()].at(-1);
        if (link && !link.resolved) {
          const targets = [...(link.targets??[])];
          for (let i=2;i+3<b.length;i+=4) {
            const target={controller:b[i],location:b[i+1],sequence:b[i+2]};
            if (!targets.some(t=>slot(t,target))) targets.push(target);
          }
          link.targets=targets;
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
        if (link && !link.disabled) {
          if (link.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
          if (link.owner===0&&link.card===S.sp&&link.effect===0) this.noDirect=true;
          if (link.owner===0&&link.card===S.bomber&&link.effect===0) this.bomberOnly=true;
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
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.calledTarget = undefined;
        this.calledCode = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
        this.slumberSelected = 0;
        this.sharkTarget = undefined;
        this.anchorTarget = undefined;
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
    const own = state.cards.filter(c => c.controller === 0),
      enemy = state.cards.filter(c => c.controller === 1);
    const hand = own.filter(c => c.location === 2),
      field = own.filter(c => c.location === 4 && face(c)),
      grave = own.filter(c => c.location === 16);
    const main = own.filter(c => c.location===4&&(c.sequence ?? 0) < 5),
      extra = own.filter(c => c.location === 64),
      enemies = enemy.filter(c => c.location === 4);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled && !last.resolved ? last : undefined;
    // Attribute a committed field negate to the physical opposing chain source.
    for (const e of chain)
      if (e.owner === 0 && !e.disabled && publicEffectOnlyNegatesFieldTargets(e)) {
        const target = chain.find(
          x =>
            x.owner === 1 &&
            e.targets?.some(t => t.controller === 1 && t.location === x.location && t.sequence === x.sequence),
        );
        if (target) e.counterTarget = target.key;
      }
    const targetEffect = [...chain].reverse().find(e => e.owner === 1 && !e.disabled && !e.resolved);
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain };
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving),
      source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const sourceEffect = resolving?.owner === 0 ? resolving.effect : this.active ? effect(this.active) : 0;
    const ours = state.turnPlayer === 0,
      has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc),
      used = (id: number, n = 0) => this.used.has(`${id}:${n}`);
    const detail = (c: Card): Card => publicSelectionDetails(c, state.cards);
    const spellCount = grave.filter(c => ((c.type ?? 0) & 2) !== 0).length;
    const linkagePayment = (c: Card, activating?: Card) =>
      [4, 8].includes(c.location) && !this.setBanish.has(c) && (!activating || !slot(c, activating));
    const liveSky = field.some(c => links.has(c.code)),
      rayeReady = field.some(c => c.code === S.raye && !((c.status ?? 0) & 1)) && !used(S.raye);
    const threat = opposing ? assessPublicEffect(opposing, frame).priority : 0;
    const targeted = (c: Card) =>
      chain.some(e => !e.disabled && !e.resolved && e.targets?.some(t => slot(c,t)));
    const engineContext = {
      // The 110-point fusion action runs after offered Sky Striker routes.
      // A stranded starter in hand does not prove another summon is available.
      readyForFusion: true,
      needsMainZone: true,
      allowDrawnBody:
        state.turn > 1 &&
        field.length > 0 &&
        ((has(S.halq, 64) && has(S.accesscode, 64)) || (has(PHOENIX.verte, 64) && has(PHOENIX.fusion, 1))),
      ownValue: (c: UtilityCard) =>
        c.code === S.area
          ? 5
          : c.code === S.base
            ? 0
            : c.code === PHOENIX.dpe
              ? 35
              : links.has(c.code)
                ? 150
                : c.code === S.raye
                  ? 120
                  : c.location === 8
                    ? 50
                    : 70,
    };
    const blockedColumn = (sequence: number | undefined) => sequence!==undefined&&
      (this.impermColumns.has(sequence)||chain.some(x=>!x.resolved&&!x.disabled&&x.impermColumn===sequence));
    const utilityContext = {
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: true,
      protectedCards: new Set([S.raye, S.engage, S.role, ...field.filter(c => links.has(c.code)).map(c => c.code)]),
    };
    const remove = (c: Card, mode: 'destroy' | 'return' | 'banish' = 'destroy') =>
      c.controller !== 1
        ? -1000
        : c.location === 16
          ? graveInterruptionTargetValue(c, frame)
          : Math.max(
              publicFieldRemovalValue(c, this.enemyUsed, { mode, cards: state.cards, chains: chain, targeted: true }),
              publicFieldFollowupValue(c, this.enemyUsed),
              publicRemovalInterruptionValue(c, { mode, cards: state.cards, chains: chain }),
            );
    const handValue = (c: Card) =>
      c.code === S.engage
        ? 200
        : c.code === S.anchor
          ? 160
          : c.code === S.raye && !has(S.raye, 16)
            ? 180
            : c.code === S.role && !has(S.role, 8)
              ? 140
              : c.code === S.metal
                ? 10
                : c.code === S.base
                  ? 25
                  : starters.has(c.code)
                    ? 100
                    : 70;
    const sacrifice = (c: Card) =>
      c.code === S.area
        ? 270
        : c.code === S.base
          ? 300
          : c.code === S.raye && rayeReady
            ? 250
            : c.location === 4 && (c.sequence ?? 0) < 5 && links.has(c.code) && ours && state.phase >= 256
              ? 240
              : c.location === 4 && !links.has(c.code) && c.code !== S.raye
                ? ours && state.turn > 1 && state.phase < 256 && (c.attack ?? 0) > 0
                  ? 60
                  : 220
                : c.location === 8 && c.code !== S.role
                  ? 80
                  : -200;
    const search = (c: Card) => {
      if (c.code === S.engage) return this.drawLocked ? 100 : 500;
      if (
        c.code === S.raye &&
        !has(S.raye, 2) &&
        !has(S.raye, 4) &&
        (!has(S.raye, 16) || (!field.length && !this.normalUsed))
      )
        return 450;
      if (c.code === S.hornet && !field.length && !has(S.raye, 2) && !has(S.hornet, 2)) return 440;
      if (c.code === S.linkage && !has(c.code, 2) && !has(c.code, 8))
        return !field.length && own.some(x => linkagePayment(x)) ? 445 : ours && state.turn > 1 ? 410 : 330;
      if (c.code === S.hamp && enemies.some(x => remove(x, 'banish') >= 100) && !has(c.code, 2)) return 420;
      if (c.code === S.roze && !has(c.code, 16) && has(S.raye, 16) && has(S.linkage, 2)) return 410;
      if (c.code === S.afterburner && ours && enemies.some(x => face(x) && remove(x) >= 70) && !has(c.code, 2))
        return 400;
      if (c.code === S.jamming && ours && enemy.some(x => x.location === 8 && !face(x)) && !has(c.code, 2)) return 390;
      if (c.code === S.role && !has(S.role, 2) && !has(S.role, 8)) return 350;
      if (c.code === S.anchor) return has(c.code, 2) || has(c.code, 8) ? 290 : 380;
      if (c.code === S.shark) return 260;
      if (c.code === S.base && has(S.role, 8) && grave.filter(x => links.has(x.code)).length >= 2) return 460;
      return handValue(c) - (has(c.code, 2) ? 80 : 0);
    };
    const resetValue = (c: Card) =>
      c.code === S.base
        ? -1000
        : c.code === S.hornet && (liveSky || has(S.raye, 2) || has(S.raye, 16))
          ? -100
          : c.code === S.area && has(S.area, 8)
            ? -100
            : c.code === S.anchor
              ? 600
              : search(c);
    const taxCost = (origin: number) => this.drawLocked ? 0 :
      Number(this.enemyTaxes.has(HAND_TRAPS.maxx)) +
      Number([1,64].includes(origin)&&this.enemyTaxes.has(DRAW_HAND_TRAPS.fuwalos)) +
      Number(origin===2&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)) +
      Number([16,32].includes(origin)&&this.enemyTaxes.has(DRAW_HAND_TRAPS.nyalus));
    const unlockSpells = main.length > 0 && main.length <= 2 &&
      own.some(x=>[2,8].includes(x.location)&&spells.has(x.code)&&
        (x.code!==S.engage||!this.drawLocked));
    const clearWithZeke = () => has(S.zeke,64)&&field.some(x=>links.has(x.code))&&enemies.some(x=>remove(x,'banish')>=65);
    const fusionBridge = () => has(PHOENIX.verte,64)&&has(PHOENIX.dpe,64)&&has(PHOENIX.fusion,1)&&!has(PHOENIX.fusion,2);
    const dronesCanBecomeEffect = () => [S.kuriboh,S.kagari].some(id=>has(id,64))&&
      [0,1,2,3,4].some(zone=>!main.some(c=>c.sequence===zone)&&field.some(c=>pointsToMainZone(c,zone)));
    const safeToSpendLink = (c: Card) => !!((c.status??0)&1) || used(c.code) ||
      c.code===S.shizuku&&ours&&state.turn>1&&!own.some(x=>x.location===1&&x.code===S.anchor);
    const ownAttackers = field.filter(c=>((c.position??0)&1)&&(!this.bomberOnly||c.code===S.bomber));
    const directDamage = this.noDirect ? 0 : ownAttackers.filter(c=>!enemies.length||c.code===S.hayate)
      .reduce((n,c)=>n+(c.attack??0),0);
    const mmzSpells = new Set<number>([S.engage, S.hornet, S.anchor, S.afterburner, S.jamming, S.eagle, S.shark, S.linkage]);
    const hasLiveMmzSpell = (exclude?: Card) =>
      own.some(
        x =>
          x.location === 2 &&
          mmzSpells.has(x.code) &&
          (x.code !== S.engage || !this.drawLocked) &&
          (x.code !== S.hornet || !used(S.hornet)) &&
          (!exclude || !slot(x, exclude)) &&
          !(resolving && x.location === resolving.location && x.sequence === resolving.sequence),
      );
    const canClearStolenMmz = (target?: Card) =>
      ours &&
      [4, 256].includes(state.phase) &&
      field.some(x => (links.has(x.code) ? safeToSpendLink(x) : true)) &&
      (clearWithZeke() ||
        (has(S.zeke, 64) && field.some(x => links.has(x.code) || [S.raye, S.roze].includes(x.code as never))) ||
        (has(S.sp, 64) && (!target || !!((target.type ?? 32) & 32))) ||
        (has(S.azalea, 64) && !!((target?.attribute ?? 0) & 48) && field.some(x => ((x.attribute ?? 0) & 48) !== 0)) ||
        (fusionBridge() && !!((target?.type ?? 0) & 32)));
    const anchorBattleLethal = (target?: Card) => {
      if (!ours || state.phase !== 4 || state.turn <= 1 || this.attacked || this.noDirect || this.bomberOnly || !target)
        return false;
      if (enemies.some(x => !slot(x, target))) return false;
      return ownAttackers.reduce((n, c) => n + (c.attack ?? 0), 0) + (target.attack ?? 0) >= state.lp[1];
    };
    const anchorShouldSteal = (target?: Card, exclude?: Card) =>
      (state.phase >= 8 && state.phase <= 128) ||
      (ours && (!hasLiveMmzSpell(exclude) || canClearStolenMmz(target) || anchorBattleLethal(target)));
    const spSaved = (c: Card) => c.controller===0&&!!opposing&&
      (opposing.targets?.some(t=>slot(c,t))||publicEffectClearsBoard(opposing)&&links.has(c.code))&&
      (links.has(c.code)||c.code===S.sp||
        opposing.targets?.some(t=>t.controller===0&&slot(c,t)));
    const spDisruptsTurn = (x: Card) => {
      if (opposing?.location === 4 && opposing.sequence === x.sequence && assessPublicEffect(opposing, frame).removalStops)
        return true;
      if (state.phase === 512) return false;
      const highValue = remove(x, 'banish') >= 70;
      if (state.phase >= 8 && state.phase <= 128) return highValue || (!ours && (x.attack ?? 0) >= 1500);
      if (!ours)
        return (
          highValue &&
          (state.phase === 4 || state.phase === 256) &&
          (threat >= 70 || (!!opposing && (publicEffectSpecialSummons(opposing) || opposing.location === 4)))
        );
      return state.phase === 4 && !((x.status ?? 0) & 1) && publicNegationTargetValue(x, frame) >= 90;
    };
    const spVictims = () => enemies.filter(x => face(x) && publicMonsterTargetable(x, frame) && spDisruptsTurn(x));
    const linkRating = (c: Card) =>
      c.link ??
      ([S.accesscode, S.bomber].includes(c.code as never)
        ? 4
        : [S.unicorn, S.selene, S.sorc].includes(c.code as never)
          ? 3
          : [S.halq, S.phoenix, S.zeke, S.azalea, S.sp, S.dharc, S.zero, S.temperance, PHOENIX.verte].includes(
                c.code as never,
              )
            ? 2
            : 1);
    const isExtraMonster = (c: Card) =>
      !!((c.type ?? 0) & 0x4802040) ||
      links.has(c.code) ||
      (c.link ?? 0) > 0 ||
      (c.rank ?? 0) > 0 ||
      [S.sp, S.dharc, S.unicorn, S.phoenix, S.halq, S.bomber, S.sorc, S.selene, S.accesscode, S.kuriboh, S.chanbara, S.typhon, PHOENIX.dpe, PHOENIX.verte].includes(
        c.code as never,
      );
    const bomberMaterialScore = (c: Card) =>
      (c.code === S.jet && has(S.jet, 16) ? 0 : linkRating(c) * 100) -
      Number(links.has(c.code) && !safeToSpendLink(c)) * 120 -
      Number(c.code === PHOENIX.dpe) * 150;
    const bomberPlan = () => {
      const pool = field.filter(c => ((c.type ?? 32) & 32) !== 0);
      const canSum4 = (arr: Card[]) =>
        arr
          .reduce(
            (acc: number[], x) => {
              const r = Math.max(1, linkRating(x));
              return [...new Set(acc.flatMap(s => (r > 1 ? [s + 1, s + r] : [s + 1])))];
            },
            [0],
          )
          .includes(4);
      let best: { chosen: Card[]; score: number; remaining: Card[] } | undefined;
      for (let mask = 1; mask < 1 << Math.min(pool.length, 6); mask++) {
        const chosen = pool.filter((_, i) => !!(mask & (1 << i)));
        if (chosen.length < 2 || !canSum4(chosen)) continue;
        const score = chosen.reduce((n, c) => n + bomberMaterialScore(c), 0);
        const remaining = main.filter(m => !chosen.some(c => slot(c, m)));
        if (!best || score > best.score || (score === best.score && remaining.length < best.remaining.length))
          best = { chosen, score, remaining };
      }
      if (best) return best;
      const ordered = [...pool].sort((a, b) => bomberMaterialScore(b) - bomberMaterialScore(a));
      const chosen: Card[] = [];
      let sum = 0;
      for (const c of ordered) {
        if (sum >= 4 && chosen.length >= 2) break;
        chosen.push(c);
        sum += Math.max(1, linkRating(c));
      }
      return { chosen, score: 0, remaining: main.filter(m => !chosen.some(c => slot(c, m))) };
    };
    const bomberZones = (sequence: number, afterMaterials = false) => {
      const host = field.find(c=>c.code===S.bomber&&c.sequence===sequence) ??
        {code:S.bomber,location:4,controller:0,sequence,position:1};
      const others = afterMaterials ? enemies : [...enemies,...field.filter(c=>c!==host)];
      return [0,1,2,3,4].filter(zone=>pointsToMainZone(host,zone)||others.some(c=>pointsToMainZone(c,zone)));
    };
    const bomberWipe = (collateral: Card[]) => enemies.filter(x=>(x.sequence??0)<5)
      .reduce((n,x)=>n+Math.max(0,publicFieldRemovalValue(x,this.enemyUsed,{mode:'destroy',targeted:false,cards:state.cards})),0) -
      collateral.reduce((n,x)=>n+(links.has(x.code)||x.code===PHOENIX.dpe?130:x.code===S.jet?20:45),0);
    const bomberCanTrigger = (
      sequence: number,
      afterMaterials: boolean,
      remainingMain: Card[] = main,
      planned: Card[] = field,
    ) => {
      const zones = bomberZones(sequence, afterMaterials);
      const occupied = afterMaterials ? remainingMain : main;
      if (!zones.some(zone => !occupied.some(x => x.sequence === zone))) return false;
      return (
        (has(S.jet, 16) && !used(S.jet) && hand.length > 0) ||
        (afterMaterials && planned.some(x => x.code === S.jet) && !used(S.jet) && hand.length > 0) ||
        (has(S.succession, 2) && grave.some(x => ((x.type ?? 0) & 1) !== 0)) ||
        (has(S.succession, 8) && grave.some(x => ((x.type ?? 0) & 1) !== 0))
      );
    };
    const rank = (c: Card): number => {
      const tax=taxCost(64);
      if (p.opcode===11&&ours&&tax) {
        const clearing=c.code===S.azalea&&enemies.some(x=>remove(x)>=110)||
          c.code===S.zero&&enemies.some(x=>(x.attack??0)>=2500&&remove(x)>=90);
        const shizukuBackup = !liveSky&&main.length===1&&c.code===S.shizuku&&!this.drawLocked&&
          own.some(x=>x.location===1&&x.code===S.anchor);
        const opensZone = unlockSpells && (!liveSky || c.code===S.zeke&&clearWithZeke()) &&
          (main.length===1&&links.has(c.code)||c.code===S.zero||c.code===S.zeke);
        const salvage = this.taxedDraws===0&&tax===1&&c.code===S.kagari&&!used(S.kagari)&&!main.length&&
          enemies.some(x=>remove(x)>=90)&&grave.some(x=>[S.anchor,S.afterburner].includes(x.code as never)&&!has(x.code,2));
        if (this.taxedDraws>=2||!(opensZone||shizukuBackup||clearing||salvage)) return -1;
        if (c.code===S.shizuku && (opensZone||shizukuBackup)) return 222-tax*10;
        if (c.code===S.kagari && liveSky && !salvage) return -1;
      }
      if ([S.kuriboh,S.kagari].includes(c.code as never)&&has(S.hornetToken,4)&&fusionBridge()&&
          liveSky&&field.some(x=>links.has(x.code)&&safeToSpendLink(x))) return 200;
      if (c.code === PHOENIX.verte)
        return main.length && has(PHOENIX.fusion, 1) && has(PHOENIX.dpe, 64) && !has(PHOENIX.fusion, 2) ? 190 : -1;
      if (c.code === S.azalea)
        return main.length && enemies.some(x => remove(x) >= (spellCount <= 3 ? 95 : 75)) ? 225 : -1;
      if (c.code === S.temperance)
        return main.length && enemies.some(x => (x.attack ?? 0) <= 2500 && remove(x) >= 80) ? 220 : -1;
      if (c.code === S.zero) {
        const bothNames = [S.raye,S.roze].every(id=>has(id,16)||field.some(x=>x.code===id));
        return bothNames&&field.length>=2&&enemies.some(x=>(x.attack??0)>=2500||remove(x)>=80)?245:-1;
      }
      if (c.code === S.sp) return main.length && enemies.some(x => remove(x, 'banish') >= 85) &&
        directDamage<state.lp[1] ? 220 : -1;
      if (c.code === S.dharc)
        return main.length && enemy.some(x => x.location === 16 && (x.attribute ?? 0) & 32) && has(S.accesscode, 64)
          ? 180
          : -1;
      if (c.code === S.typhon)
        return enemies.some(
          x =>
            publicFieldRemovalValue(x, this.enemyUsed, {
              mode: 'return',
              targeted: false,
              cards: state.cards,
              chains: chain,
            }) >= 85,
        ) && !p.choices?.some(o => o.card && o.label === '发动' && activation(o.card) > 0)
          ? 110
          : -1;
      if (c.code === S.kagari)
        return ours && state.turn > 1 && state.phase < 256 && !this.attacked && field.some(x => x.code === S.hayate)
          ? -1
          : grave.some(x => spells.has(x.code) && search(x) >= 300)
            ? 215
            : main.length
              ? 125
              : -1;
      if (c.code === S.hayate) return ours && state.turn > 1 && state.phase < 256 && !this.attacked ? 205 : -1;
      if (c.code === S.shizuku)
        return !ours || state.turn === 1 || state.phase >= 256 || (!liveSky && !extra.some(x => x.code === S.hayate))
          ? 175
          : -1;
      if (c.code === S.kaina) return !ours && state.phase >= 8 ? 185 : main.length ? 115 : -1;
      if (c.code === S.zeke) return main.length > 0 && field.length >= 2 ? 180 : -1;
      if (c.code === S.phoenix) return main.length > 0 && enemy.some(x => x.location === 8) && hand.length ? 145 : -1;
      if (c.code === S.unicorn)
        return main.length > 0 && enemies.some(x => remove(x, 'return') >= 85) && hand.length ? 150 : -1;
      if (c.code === S.halq)
        return main.length > 0 && extra.some(x => x.code === S.bomber || x.code === S.accesscode) && state.turn > 1
          ? 140
          : -1;
      if (c.code === S.accesscode) return state.turn > 1 ? 235 : -1;
      if (c.code === S.bomber) {
        const plan = bomberPlan();
        return state.turn > 1 &&
          bomberWipe(plan.remaining) >= 95 &&
          [5, 6].some(zone => bomberCanTrigger(zone, true, plan.remaining, plan.chosen)) &&
          directDamage < state.lp[1]
          ? 185
          : -1;
      }
      if (c.code === S.chanbara) return state.turn > 1 && main.length > 0 ? 170 : -1;
      if (c.code === S.kuriboh) return main.some(x => x.level === 1) && !liveSky ? 90 : -1;
      if (c.code === S.sorc || c.code === S.selene) return main.length > 0 ? 100 : -1;
      return -1;
    };
    const activation = (raw: Card): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(c);
      if (effectDisabled(c) || this.named.active(id, state.turn) ||
          c.location===8&&blockedColumn(c.sequence)) return -1;
      if (isDrawTax(id) && (this.drawLocked||this.ownTax||chain.some(x=>x.owner===0&&!x.disabled&&isDrawTax(x.card)))) return -1;
      if (id === DRAW_HAND_TRAPS.droll && state.phase === 512) return -1;
      if (id===DRAW_HAND_TRAPS.nyalus&&state.phase>=256&&
        !chain.some(x=>x.owner===1&&!x.disabled&&!x.resolved&&(publicEffectRevivesFromGrave(x)||x.location===32&&publicEffectSpecialSummons(x)))) return -1;
      const phoenix = phoenixActivation(c, n, frame, engineContext);
      if (phoenix !== undefined) return phoenix;
      if (id === S.linkage) {
        if (taxCost(64)&&this.taxedDraws>=1&&!field.some(x=>targeted(x))) return -1;
        if (chain.some(x => x.owner === 0 && x.card === id && !x.disabled && !x.resolved)) return -1;
        if (!own.some(x => linkagePayment(x, c))) return -1;
        if (field.some(x => targeted(x))) return 255;
        if (
          ours &&
          state.phase >= 8 &&
          state.phase < 256 &&
          this.attackFinished &&
          field.some(x => this.attacker && x.code === this.attacker.code && slot(x, this.attacker))
        )
          return 240;
        if (
          !field.length &&
          (!last || (last.owner === 0 && ![S.role, S.area, S.base].includes(last.card as never))) &&
          own.some(x => x.location === 8 && linkagePayment(x, c))
        ) {
          // Keep continuous resources when a normal starter can establish the field.
          const ordinaryStarter =
            (!this.normalUsed && (has(S.raye, 2) || has(S.roze, 2))) ||
            (!this.drawLocked && (has(S.engage, 2) || has(S.rota, 2))) ||
            has(S.hornet, 2);
          return ours && !opposing && ordinaryStarter ? -1 : 205;
        }
        return -1;
      }
      if ([24299458, 25311006].includes(id))
        return utilityPlans(frame, utilityContext).some(x => x.card === id && x.location === c.location) ? 225 : -1;
      if (id === S.foolish) return !has(S.raye, 16) || (has(S.linkage, 2) && !has(S.roze, 16)) ? 215 : -1;
      if (id === S.succession && has(S.bomber,4))
        return field.some(x=>x.code===S.bomber&&bomberCanTrigger(x.sequence??-1,false))&&bomberWipe(main)>=95?230:-1;
      if (id === S.succession)
        return taxCost(16)&&liveSky ? -1 : main.length ||
          !liveSky ||
          (state.turn > 1 &&
            (has(S.accesscode, 64) ||
              (enemies.length > 0 && extra.some(x => [S.zeke, S.azalea, S.zero].includes(x.code as never)))))
          ? 135
          : -1;
      if (id === S.slumber) return c.location === 16 ? 180 : enemies.some(x => remove(x) >= 90) && !liveSky ? 230 : -1;
      if (id === S.hamp) return enemy.some(x => [4, 8].includes(x.location)) ? 220 : -1;
      if (id === S.azalea) {
        if (n === 1) return 240;
        const bestTarget = Math.max(-1, ...enemy.filter(x => [4, 8].includes(x.location)).map(x => remove(x)));
        const net = bestTarget - (spellCount <= 3 ? 75 : 0);
        return net > 0 ? 160 + Math.min(75, net) : -1;
      }
      if (id === S.temperance) return c.location === 16 ? 230 : enemies.some(x => (x.attack ?? 0) <= 2500) ? 230 : -1;
      if (id === S.zero)
        return n === 1 || (ours && state.phase >= 8 && state.phase < 256 && has(S.raye, 16) && has(S.roze, 16))
          ? 240
          : enemies.some(x => (x.attack ?? 0) >= 2500 && !((x.status ?? 0) & 1))
            ? 235
            : -1;
      if (id === S.dharc)
        return c.location === 16 ? 220 : enemy.some(x => x.location === 16 && (x.attribute ?? 0) & 32) ? 200 : -1;
      if (id === S.typhon) return enemies.length ? 230 : -1;
      if (id === S.sp) {
        if (n===0) return directDamage<state.lp[1]&&enemy.some(x=>[4,8,16].includes(x.location)&&
          remove(x,'banish')>0)?230:-1;
        if (!opposing || field.length+enemies.filter(face).length<2) return -1;
        return spVictims().length||field.some(spSaved)?240:-1;
      }
      const codeTarget =
        namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame);
      const revivalTarget = codeTarget === undefined ? calledRevivalTargetInstance(c, frame) : undefined;
      const named = codeTarget ?? revivalTarget?.code ?? calledEffectTarget(c, frame);
      if (named !== undefined) {
        if (id === NAMED_COUNTERS.crossout) this.announced = named;
        else {
          this.calledCode = named;
          this.calledTarget = revivalTarget;
        }
        return 240;
      }
      if (id === NAMED_COUNTERS.called || id === NAMED_COUNTERS.crossout) return -1;
      const standard = standardHandTrapScore(c, frame, {
        stopDraw: () => ours && !liveSky,
        protectBoard: liveSky,
        preserveLightRoute: false,
        priorityFieldTargets: links,
        breakingBoard: ours,
        minimumFieldThreat: 80,
        minimumAshThreat: 80,
      });
      if (standard !== undefined) return standard;
      const draw = drawHandTrapScore(c, frame, {
        drawLocked: this.drawLocked,
        ownDrawTaxActive: this.ownTax,
        opponentDrawTaxActive: this.enemyTaxes.size>0,
        canContinueWithoutSearch: liveSky,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const generic = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (generic !== undefined) return generic;
      const spell = boardSpellScore(c, frame, {
        drawLocked: this.drawLocked,
        drawProhibited: false,
        ownValue: x => (links.has(x.code) ? 130 : 40),
      });
      if (spell !== undefined) return spell;
      const trap = controlTrapScore(
        c,
        frame,
        links,
        starters,
        0,
        this.pendingSummon && detail(this.pendingSummon),
        this.recentSummon,
      );
      if (trap !== undefined) return trap;
      if (id === S.raye)
        return c.location === 16
          ? taxCost(16)&&main.length ? -1 : 250
          : targeted(c) || (!taxCost(64)||unlockSpells)&&(
              (!ours && (state.phase >= 8 || threat >= 80)) ||
              (ours && this.attackFinished && this.attacker?.code === S.raye && state.phase < 256))
            ? 250
            : -1;
      if (id === S.roze)
        return [2,16].includes(c.location)&&taxCost(c.location)&&liveSky?-1:c.location === 16 || c.location === 4
          ? 220
          : !liveSky ||
              (field.some(x => x.code === S.raye) && has(S.linkage, 2)) ||
              (has(PHOENIX.verte, 64) && has(PHOENIX.fusion, 1) && !has(PHOENIX.fusion, 2))
            ? 150
            : -1;
      if (id === S.engage) return this.drawLocked ? -1 : 190;
      if (id === S.rota) return this.drawLocked || has(S.raye, 2) ? -1 : 200;
      if (id === S.goods) return has(S.metal, 1) ? 205 : spellCount < 3 ? 180 : -1;
      if (id === S.upstart)
        return this.drawLocked || (state.lp[1] <= 1500 && liveSky && ours && state.phase < 256) ? -1 : 205;
      if (id === S.metal)
        return c.location === 16 && !this.drawLocked
          ? grave.filter(x => ((x.type ?? 0) & 2) !== 0).length === 3 && hand.some(x => x.code === S.engage)
            ? 100
            : 200
          : -1;
      if (id === S.hornet) {
        if (!ours||last||main.length||has(S.bomber,4)||taxCost(8)+taxCost(64)>1) return -1;
        if (!liveSky) return ((!has(S.raye,2)&&!has(S.roze,2))||this.normalUsed)?195:-1;
        const bridge = dronesCanBecomeEffect();
        return field.some(x=>links.has(x.code)&&safeToSpendLink(x))&&
          (clearWithZeke()||bridge&&fusionBridge())?195:-1;
      }
      if (id === S.kagari) return 230;
      if (id === S.shizuku) return this.drawLocked ? -1 : 230;
      if (id === S.hayate) return 220;
      if (id === S.kaina) return enemies.length ? 220 : -1;
      if (id === S.anchor) {
        const targets = enemies.filter(x => face(x) && !((x.status ?? 0) & 1));
        if (!targets.length) return -1;
        if (ours && !last)
          return Math.max(...targets.map(x => publicNegationTargetValue(x, frame))) >= 80 ||
            (spellCount >= 3 && targets.some(x => anchorShouldSteal(x, c)))
            ? 220
            : -1;
        const counter = choosePublicCounter(
          chain.filter(e => !e.resolved),
          [
            {
              id: 'anchor',
              card: id,
              value: 0,
              source: { controller: 0, location: c.location, sequence: c.sequence ?? 0 },
              capability: { mode: 'field_monster', cost: 12, flexibility: 20, minimumPriority: 70 },
              targetKeys: chain
                .filter(
                  e =>
                    e.owner === 1 &&
                    e.location === 4 &&
                    targets.some(x => x.code === e.card && x.sequence === e.sequence),
                )
                .map(e => e.key),
            },
          ],
          frame,
        );
        return counter.action === 'counter'
          ? 235
          : !last && !ours && state.phase >= 8 && state.phase <= 128 && spellCount >= 3
            ? 210
            : -1;
      }
      if (id === S.afterburner) return enemies.some(x => face(x) && remove(x) >= 45) ? 220 : -1;
      if (id === S.jamming) return enemy.some(x => x.location === 8 && !face(x)) ? 220 : -1;
      if (id === S.role)
        return c.location === 2
          ? 210
          : n === 1
            ? 230
            : own.some(x => [4, 8].includes(x.location) && x.code !== id && sacrifice(x) >= 200)
              ? 225
              : -1;
      if (id === S.area)
        return c.location === 2
          ? 205
          : c.location === 16
            ? liveSky
              ? -1
              : 230
            : !this.drawLocked && own.some(x => [4, 8].includes(x.location) && x.code !== id && sacrifice(x) >= 80)
              ? 200
              : -1;
      if (id === S.base)
        return c.location === 16
          ? 230
          : liveSky && has(S.role, 8) && !this.roleSent && grave.filter(x => links.has(x.code)).length >= 2
            ? 230
            : -1;
      if (id === S.eagle) return field.some(x => targeted(x) && links.has(x.code)) ? 250 : -1;
      if (id === S.shark)
        return enemy.some(x => x.location === 16 && graveInterruptionTargetValue(x, frame) >= (ours ? 80 : 110))
          ? 220
          : -1;
      if (id === S.jet && has(S.bomber,4)) return c.location===16&&ours&&!taxCost(16)&&
        field.some(x=>x.code===S.bomber&&bomberCanTrigger(x.sequence??-1,false))&&bomberWipe(main)>=95?230:-1;
      if (id === S.jet)
        return c.location === 16 && !taxCost(16) &&
          state.turn > 1 &&
          extra.some(x => [S.halq, S.unicorn, S.bomber, S.accesscode].includes(x.code as never)) &&
          hand.length > 0
          ? 130
          : -1;
      if (id === S.halq) return n === 0 ? 210 : -1;
      if (id === S.sorc) return -1;
      if (id === S.unicorn || id === S.phoenix) return enemy.some(x => [4, 8].includes(x.location)) ? 230 : -1;
      if (id === S.accesscode) return n === 0 || enemy.some(x => [4, 8].includes(x.location)) ? 230 : -1;
      if (id===S.bomber) {
        const expendableTrigger = this.recentSummon?.controller===0&&this.recentSummon.location===4&&
          this.recentSummon.code===S.jet;
        const collateral=main.filter(x=>!expendableTrigger||!slot(x,this.recentSummon!));
        return n!==0||bomberWipe(collateral)>=60?220:-1;
      }
      if (id === S.chanbara || id === S.selene) return 220;
      if (id === S.kuriboh) return c.location === 4 ? 200 : -1;
      if (id === S.zeke)
        return n === 0
          ? enemies.length
            ? 225
            : -1
          : own.some(x => [4, 8].includes(x.location) && x.code !== id && sacrifice(x) >= 200)
            ? 215
            : -1;
      return -1;
    };
    const battle = (a: Card,b: Card) => {
      if (this.bomberOnly&&a.code!==S.bomber) return -1;
      const normal=publicBattleAttackValue(a,b,{cards:state.cards});
      if ((a.status??0)&1) return normal;
      if (a.code===S.bomber&&normal>0&&face(b)) {
        const damage=(b.baseAttack??b.attack??0)+Math.max(0,((b.position??0)&1)?(a.attack??0)-(b.attack??0):0);
        return damage>=state.lp[1]?10000+damage:normal+Math.max(0,b.baseAttack??b.attack??0)/30;
      }
      const clears = a.code===S.zero&&has(S.raye,16)&&has(S.roze,16) ||
        a.code===S.azalea&&spellCount>0;
      const removable=publicFieldRemovalValue(b,this.enemyUsed,{mode:'destroy',targeted:false,cards:state.cards})>=60;
      const defending = !!((b.position??0)&12);
      const power = b.code ? (defending ? b.defense??0 : b.attack??0) : 1850;
      const safeOnFailure = publicBattleAttackValue({...a,attack:power+10000},b,{cards:state.cards})>0 &&
        Math.max(0,power-(a.attack??0))<state.lp[0];
      return clears&&removable&&safeOnFailure?300+(a.attack??0)/10:normal;
    };
    const attackTarget = this.awaitingAttackTarget && p.opcode===15&&this.hint===549&&!this.attackFinished&&this.attacker&&
      isBattleAttackTargetPrompt(ours,state.phase>=8&&state.phase<=128,chain.length,p.min??0,p.max??0,
        (p.cards??[]) as (Card & {sequence:number})[]);
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        candidates: p.cards?.length ? p.cards : (p.choices ?? p.places),
        answer,
        reason,
        hand: hand.map(c => c.code),
        field: field.map(c => c.code),
        grave: grave.map(c => c.code),
      });
      return { answer, reason };
    };
    const choose = (o: Choice) => {
      if (o.card) {
        this.awaitingAttackTarget = false;
        this.active = detail(o.card);
        const utility = utilityPlans(frame, utilityContext).find(
          x => x.card === o.card!.code && x.location === o.card!.location,
        );
        if (utility) {
          this.utilityQueue = [...utility.selectors];
          this.utilitySource = o.card.code;
        }
        if (o.label === '通常召唤') this.normalUsed = true;
        if (['特殊召唤', '通常召唤'].includes(o.label)) this.summonTarget = o.card.code;
        else if (['发动', '连锁发动'].includes(o.label)) this.summonTarget = undefined;
        if (o.label === '攻击') {
          this.awaitingAttackTarget = true;
          this.hint = 0;
          this.attacker = detail(o.card);
          this.attacked = true;
          this.attackFinished = false;
        }
      }
      return emit({ value: o.value }, 'rank legal Sky Striker resources and shared interruptions');
    };
    if (expandFieldFirstSelection(p, this.hint))
      return emit({ cancel: true }, 'expand native field-first target shortcut');
    if (this.utilityQueue.length && source === this.utilitySource) {
      const decision = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (decision) {
        if (decision.advance) this.utilityQueue.shift();
        return emit(decision.answer, 'shared utility selector');
      }
    }

    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    if (p.opcode===11&&ours&&(directDamage>=state.lp[1]||
        ownAttackers.some(a=>a.code===S.bomber&&enemies.some(b=>battle(a,b)>=10000)))) {
      const phase=p.choices?.find(o=>o.label==='进入战斗阶段');
      if(phase)return choose(phase);
    }
    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation({...o.card!,description:o.descriptionId??o.card!.description});
          if (o.label === '特殊召唤')
            score = c.location === 64 ? rank(c) : (kaijuSummonValue(c, frame) ?? (id === S.roze && !taxCost(2) ? 120 : -1));
          if (o.label === '通常召唤')
            score =
              id === S.raye && (!field.length || (main.length > 0 && !has(S.raye, 4) && has(S.zeke, 64)))
                ? has(S.hamp, 2) && enemies.some(x => x.code !== S.hamp && remove(x, 'banish') >= 70)
                  ? 240
                  : !field.length && has(S.role, 8) && !this.roleSent
                    ? 230
                    : 170
                : id === S.roze && !field.length
                  ? 160
                  : state.turn > 1 && main.length > 0 && (c.type ?? 0) & 4096 && extra.some(x => x.code === S.halq)
                    ? 115
                    : -1;
          if (o.label==='通常召唤' && ((!this.drawLocked&&this.enemyTaxes.has(DRAW_HAND_TRAPS.purulia)&&
              (liveSky||this.taxedDraws>=2))||(c.level??0)>=5||GENERIC_HANDTRAPS.has(id)&&
              !((c.type??0)&4096&&main.length>0&&has(S.halq,64)&&has(S.jet,1)&&
                (has(S.accesscode,64)||bomberWipe([])>=95)))) score=-1;
          if (o.label === '覆盖魔法／陷阱')
            score =
              (c.type ?? 0) & 4 || (c.type ?? 0) & 65536
                ? 35
                : !liveSky && (has(S.area, 8) || has(S.role, 8)) && hand.filter(x => x.code === id).length > 1
                  ? 20
                  : -1;
          if (
            o.label === '覆盖魔法／陷阱' &&
            !field.length &&
            has(S.linkage, 2) &&
            !own.some(x => linkagePayment(x)) &&
            !chain.length
          )
            score = 140 - handValue(c) / 100;
          if (
            o.label === '覆盖魔法／陷阱' &&
            (c.type ?? 0) & 65536 &&
            state.turn > 1 &&
            state.phase < 256 &&
            field.length &&
            !this.attacked
          )
            score = -1;
          if (o.label === '改变表示形式' && (c.position ?? 0) & 4 && (c.attack ?? 0) > 0 && state.turn > 1) score = 30;
          if (o.label === '攻击'&&(!this.bomberOnly||id===S.bomber))
            score = Math.max(!this.noDirect&&(c.direct||id===S.hayate||!enemies.length)?c.attack??0:-1,
              ...enemies.map(x=>battle(c,x)));
          return { o, score };
        })
        .sort((a, b) => b.score - a.score);
      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked.length ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve interaction');
      const phase =
        p.opcode === 10
          ? '进入主要阶段 2'
          : field.some(c => (c.position ?? 0) & 1 && (c.attack ?? 0) > 0) && !this.attacked && state.phase < 256
            ? '进入战斗阶段'
            : '结束回合';
      const next = p.choices?.find(o => o.label === phase) ?? p.choices?.find(o => o.label === '结束回合');
      if (next) return emit({ value: next.value }, 'advance native phase');
      if (p.opcode === 10) {
        const required = publicRequiredAttack(
          p.choices ?? [],
          o => (ranked.find(x => x.o === o)?.score ?? -1) + (o.card ? (detail(o.card).attack ?? 0) / 100000 : 0),
        );
        if (required) return choose(required);
      }
    }
    if (p.opcode === 12) {
      const code = resolvePromptCardCode({code:p.code,card:p.card,opcode:p.opcode});
      if (!code) throw new Error('Sky Striker SELECT_EFFECTYN is missing its card code');
      const nested = p.card?.description;
      const description = p.description ?? (typeof nested === 'number' ? nested : undefined);
      const fieldTrigger = code === S.hayate || code === S.azalea || code === S.sp;
      const candidates = p.card ? [p.card] : own.filter(c =>
        c.code === code && (fieldTrigger ? c.location === 4 : ![1, 64].includes(c.location)));
      if (candidates.length !== 1)
        throw new Error(`Sky Striker SELECT_EFFECTYN cannot identify the source instance of ${code}`);
      const card = { ...candidates[0], code, description };
      return activation(card) > 0
        ? choose({ value: 1, label: '发动', card })
        : emit({ value: 0 }, 'decline optional effect');
    }
    if (p.opcode === 13) {
      if (source === S.anchor) {
        const target = this.anchorTarget ?? enemies.find(x => resolving?.targets?.some(t => slot(x, t)));
        return emit(
          { value: Number(anchorShouldSteal(target)) },
          'take the anchor target only when it does not clog live spells without payoff',
        );
      }
      if (source === S.shark) {
        const target=this.sharkTarget??enemy.find(x=>x.location===16&&resolving?.targets?.some(t=>slot(x,t)));
        const onlyBackrow = own.some(x=>[2,8].includes(x.location)&&spells.has(x.code)&&x.code!==S.shark);
        const conversion=ours&&[4,256].includes(state.phase)&&field.some(x=>links.has(x.code)&&safeToSpendLink(x))&&
          (clearWithZeke()||fusionBridge()&&!!((target?.type??0)&32));
        const incoming=enemies.filter(x=>(x.position??0)&1).reduce((n,x)=>n+(x.attack??0),0);
        const block=!ours&&state.phase>=8&&state.phase<=128&&!field.length&&incoming>=state.lp[0];
        const liveEffect=ours&&!onlyBackrow&&target?.code===S.roze&&has(S.zero,64);
        return emit({value:Number(!!target&&(conversion||block||liveEffect))},
          'revive a non-attacking Shark target only for an available payoff');
      }
      if (source === S.jamming)
        return emit({ value: Number(enemies.length > 0) }, 'destroy an opposing monster after removing backrow');
      if (source === S.afterburner)
        return emit(
          { value: Number(enemy.some(c => c.location === 8)) },
          'destroy opposing backrow after removing a monster',
        );
      if (p.description===30||p.description===31) {
        const a=!this.attackFinished&&this.attacker&&field.find(x=>slot(x,this.attacker!)&&x.code===this.attacker!.code);
        const direct=!!a&&!this.noDirect&&(!this.bomberOnly||a.code===S.bomber)&&
          (p.description===31||a.code===S.hayate||!enemies.length||!!this.attacker?.direct);
        const proceed=ours&&!chain.length&&(direct||p.description===30&&!!a&&enemies.some(x=>battle(a,x)>0));
        if(p.description===30)this.awaitingAttackTarget=proceed;
        return emit({value:Number(proceed)},'recheck battle replay');
      }
      return emit({ value: 1 }, 'complete native continuation');
    }
    if (p.opcode === 14) {
      const options = p.choices ?? [];
      if (options.length === 1) return emit({ value: options[0].value }, 'take the sole native mode');
      const optionId = (o: Choice) => Number(o.descriptionId ?? o.label);
      const ownHamp = S.hamp * 16;
      const opposingHamp = options.find(o => optionId(o) === ownHamp + 1);
      if (opposingHamp) return emit({ value: opposingHamp.value }, 'HAMP releases an opposing monster');
      if (source === S.hamp || options.some(o => optionId(o) === ownHamp)) {
        throw new Error('HAMP SELECT_OPTION is missing the opposing summon mode');
      }
      if (source === 35269904) {
        const add = options.find(o => optionId(o) === 1190);
        if (add) return emit({ value: add.value }, 'add the searched spell for this turn');
      }
      if (source === undefined && options.length > 1)
        throw new Error('Sky Striker SELECT_OPTION has multiple modes without an identifiable source');
      const option = source === 14532163 && enemy.some(c => c.location === 8) ? 1 : 0;
      const choice = options[option];
      if (choice) return emit({ value: choice.value }, 'choose offered effect branch');
    }
    if (p.opcode === 142 && this.announced) return emit({ value: this.announced }, 'declare public countered name');
    if ([18, 24].includes(p.opcode)) {
      const placeValue=(c: PublicTarget) => {
        if (c.controller!==0) return 0;
        if (c.location===8&&c.sequence<5) {
          if (blockedColumn(c.sequence))
            return -100;
          return enemy.some(x=>x.location===8&&!face(x)&&x.sequence===4-c.sequence)?-20:0;
        }
        if (c.location===4&&this.summonTarget===S.bomber)
          return bomberCanTrigger(c.sequence,true)?60:c.sequence>=5?10:0;
        if (c.location===4&&[S.jet,S.succession].includes(source as never)) {
          const bomber=field.find(x=>x.code===S.bomber);
          if(bomber&&bomberZones(bomber.sequence??-1).includes(c.sequence))return 30;
        }
        return c.location===4&&c.sequence>=5?10:0;
      };
      const places = (p.places ?? []).map((c,i)=>({c,i}))
        .sort((a,b)=>placeValue(b.c)-placeValue(a.c)||a.c.sequence-b.c.sequence);
      return emit(
        { indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) },
        'use safe spell columns or the available link arrows',
      );
    }
    if (p.opcode === 19) {
      const c = own.find(x => x.code === p.code),
        attack = (c?.attack ?? 0) > 0 && (ours || (c?.attack ?? 0) >= (c?.defense ?? 0));
      const choice = p.choices?.find(x => x.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (choice) return emit({ value: choice.value }, 'choose battle position');
    }
    if ([21, 25].includes(p.opcode))
      return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'preserve native ordering');
    if (p.opcode === 22) {
      let remaining = p.count ?? 0;
      const counts = (p.cards ?? []).map(c => {
        const n = Math.min(remaining, c.available ?? 0);
        remaining -= n;
        return n;
      });
      if (!remaining) return emit({ counts }, 'pay the offered spell counter cost');
      return;
    }
    if (p.opcode === 23) {
      const cards = p.cards ?? [],
        mandatory = p.mandatory ?? [],
        target = p.target ?? 0;
      const sumVals = (c: Card) => {
        const v = (c.parameter ?? c.level ?? 0) >>> 0;
        if (v & 0x80000000) return [v & 0x7fffffff];
        const lo = v & 0xffff,
          hi = (v >>> 16) & 0xffff;
        return lo && hi && hi !== lo ? [lo, hi] : [lo || hi];
      };
      const sums = (arr: Card[]) =>
        arr.reduce((acc: number[], c) => [...new Set(acc.flatMap(s => sumVals(c).map(v => s + v)))], [0]);
      const matches = (s: number) => (p.mode ? s >= target : s === target);
      if (mandatory.length && (p.mode || !p.min) && sums(mandatory).some(matches))
        return emit({ indices: [] }, 'mandatory cards already meet native level sum');
      const minCount = p.mode ? (mandatory.length ? 0 : 1) : Math.max(mandatory.length ? 0 : 1, p.min ?? 0);
      const maxCount = Math.min(
        63 - mandatory.length,
        p.max && p.max > 0 ? Math.min(p.max, cards.length) : cards.length,
      );
      for (let n = minCount; n <= maxCount; n++) {
        let result: number[] | undefined;
        const walk = (start: number, indices: number[]) => {
          if (result) return;
          if (indices.length === n) {
            if (sums([...mandatory, ...indices.map(i => cards[i])]).some(matches)) result = indices;
            return;
          }
          for (let i = start; i < cards.length; i++) walk(i + 1, [...indices, i]);
        };
        walk(0, []);
        if (result) return emit({ indices: result }, 'native synchro level sum');
      }
      return;
    }
    if (
      p.opcode === 26 &&
      p.finishable &&
      !(
        source === S.role &&
        p.cards?.some(c => c.location === 16 && resetValue(c) > 0 && !p.selected?.some(x => slot(x, c)))
      )
    )
      return emit({ cancel: true }, 'finish the legal material group');
    const phoenixChoice = phoenixSelection(p, source, frame, engineContext);
    if (phoenixChoice) return emit(phoenixChoice, 'shared Destiny HERO engine selector');
    if (p.cards?.length && [15, 20, 26].includes(p.opcode)) {
      const extraMaterialTarget =
        !resolving && !(last?.owner === 0 && !last.resolved) && this.active?.location === 64
          ? this.active.code
          : [511, 512, 513, 533].includes(this.hint)
            ? (this.summonTarget ?? source)
            : undefined;
      const score = (raw: Card) => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (source === 35269904 && loc === 1) return thrustSetSearchValue(c, frame) ?? search(c);
        if (this.hint === 501 && c.controller === 0 && loc === 2) return -handValue(c);
        if (source === S.linkage && [4, 8].includes(loc))
          return this.setBanish.has(c) ? -10000 : c.location === 4 && this.attacked ? 800 : sacrifice(c);
        if (source === S.foolish && loc === 1)
          return id === S.raye && !has(id, 16) ? 500 : id === S.roze && !has(id, 16) ? 450 : 10;
        if (source === S.succession || source === S.selene)
          return id === 97268402 ? 500 : id === S.raye ? 450 : id === S.roze ? 400 : (c.attack ?? 0) / 10;
        if (source === S.dharc && loc === 16) return (c.attack ?? 0) / 10;
        if (source === S.slumber && loc === 1) return this.slumberSelected === 1 ? -(c.attack ?? 0) : (c.attack ?? 0);
        if (source === S.accesscode && c.controller === 0)
          return loc === 4 ? -100 : 100 + (c.link ?? 0) * 20 - handValue(c) / 10;
        if (source === 84211599 && loc === 64)
          return extra.filter(x => x.code === id).length > 1
            ? 200 + extra.filter(x => x.code === id).length
            : [PHOENIX.dpe, PHOENIX.verte, S.accesscode, S.selene, S.halq].includes(id as never)
              ? -100
              : 100;
        if ([S.azalea, S.temperance].includes(source as never) && c.controller === 0 && [2, 16].includes(loc))
          return -handValue(c);
        if (attackTarget) return battle(this.attacker!,c);
        if (extraMaterialTarget !== undefined && c.controller === 0 && loc === 4) {
          if ([S.kagari, S.kuriboh].includes(extraMaterialTarget as never) && id === S.hornetToken && fusionBridge())
            return 1000;
          if (extraMaterialTarget === S.bomber) return bomberMaterialScore(c);
          if (extraMaterialTarget === S.zero && p.opcode === 26)
            return [S.raye, S.roze].includes(id as never) && !has(id, 16) ? 850 : 100;
          const base = (c.sequence ?? 0) < 5 ? 300 : links.has(id) ? (safeToSpendLink(c) ? 120 : 80) : 200;
          if (
            extraMaterialTarget === S.sp &&
            isExtraMonster(c) &&
            !(p.selected ?? []).some(x => isExtraMonster(detail(x))) &&
            enemy.some(x => [4, 8, 16].includes(x.location) && remove(x, 'banish') > 0)
          )
            return base + ((p.selected?.length ?? 0) >= 1 || p.opcode !== 26 ? 250 : 40);
          return base;
        }
        if (source===S.sp&&sourceEffect===1) {
          if (c.controller===0) return spSaved(c)?850:c.code===S.sp?650:100-(c.attack??0)/100;
          return spVictims().some(x=>slot(x,c))?750+remove(c,'banish'):200+remove(c,'banish');
        }
        if (source===S.sp&&c.controller===0) return -1000;
        if (source===S.zero&&p.opcode===26&&loc===4)
          return [S.raye,S.roze].includes(id as never)&&!has(id,16)?850:100;
        if (source === S.zeke && sourceEffect === 1 && c.controller === 0) return sacrifice(c);
        if (
          c.controller === 0 &&
          [4, 8].includes(loc) &&
          [
            S.afterburner,
            S.jamming,
            S.anchor,
            S.unicorn,
            S.phoenix,
            S.zeke,
            S.kaina,
            S.azalea,
            S.zero,
            S.typhon,
            S.accesscode,
            S.hamp,
            43898403,
            53129443,
            58921041,
          ].includes(source as never)
        )
          return -1000;
        if (source === NAMED_COUNTERS.called) {
          if (this.calledTarget && slot(c, this.calledTarget) && id === this.calledTarget.code) return 1500;
          const targetCode = this.calledTarget?.code ?? this.calledCode ?? this.announced;
          return c.controller === 1 && id === targetCode ? 1000 : -1000;
        }
        if (source === DD_CROW || source === S.shark || (source !== undefined && BYSTIALS.includes(source)))
          return graveInterruptionTargetValue(c, frame);
        if ([HAND_TRAPS.imperm, 97268402, 52038441, S.anchor, S.kaina].includes(source as never) && c.controller === 1)
          return (
            Math.max(publicNegationTargetValue(c, frame), publicFieldFollowupValue(c, this.enemyUsed)) +
            (targetEffect?.card === id && targetEffect.location === loc && targetEffect.sequence === c.sequence
              ? 300
              : 0)
          );
        if (c.controller === 1)
          return source === S.accesscode || source === S.typhon
            ? publicFieldRemovalValue(c, this.enemyUsed, {
                mode: source === S.typhon ? 'return' : 'destroy',
                targeted: false,
                cards: state.cards,
                chains: chain,
              })
            : remove(
                c,
                source === S.unicorn || source === S.typhon
                  ? 'return'
                  : source === S.zeke || source === S.sp
                    ? 'banish'
                    : 'destroy',
              );
        if ((source === S.area || source === S.role) && [4, 8].includes(loc)) return sacrifice(c);
        if (source === S.eagle || (source === S.base && loc === 4)) return links.has(id) ? 300 : 10;
        if (source === S.base && loc === 16)
          return id === S.hayate && !has(id, 64)
            ? 650
            : id === S.shizuku && !has(id, 64)
              ? 600
              : id === S.kagari
                ? 550
                : links.has(id)
                  ? 400
                  : search(c) / 5;
        if (source === S.role && loc === 16) return resetValue(c);
        if (loc === 2 && [S.jet, S.phoenix, S.unicorn, 43898403].includes(source as never)) return -handValue(c);
        if (source === S.goods && loc === 1)
          return id === S.metal ? 500 : id === S.engage && !has(S.engage, 16) ? 400 : id === S.base ? 250 : 100;
        if (source === S.hayate && loc === 1)
          return id === S.raye && !has(S.raye, 16)
            ? 500
            : id === S.engage && !has(S.engage, 16)
              ? 450
              : id === S.anchor
                ? 300
                : 200;
        if (source === S.halq && [1, 2].includes(loc)) return id === S.jet ? 500 : id === 97268402 ? 350 : 100;
        if (loc === 64 && source === S.linkage) {
          if (ours && state.phase >= 8 && state.phase < 256)
            return id === S.hayate && enemies.length
              ? 600
              : id === S.kagari
                ? 500 + spellCount * 10
                : id === S.hayate
                  ? 450
                  : 100;
          // Without draw pressure, use Kagari as the bridge and reserve Shizuku
          // for the last summon. Under Maxx C the single summon should be the endboard.
          return ours && !taxCost(64) && id === S.kagari ? 250 : rank(c);
        }
        if (loc === 64 && source === S.raye && ours && state.turn === 1 && !taxCost(64))
          return id === S.kagari ? 250 : rank(c);
        if (loc === 64) return rank(c);
        if (loc === 4) {
          if (this.hint === 500) return -handValue(c);
          return (c.sequence ?? 0) < 5 ? 300 : links.has(id) ? 100 : 200;
        }
        return search(c);
      };
      const ranked = p.cards.map((c, i) => ({ i, value: score(c) })).sort((a, b) => b.value - a.value);
      if (attackTarget) this.awaitingAttackTarget=false;
      if (p.opcode === 20) {
        const minTribute = p.min ?? 1;
        const maxCards = Math.min(p.max ?? p.cards.length, p.cards.length);
        let best: { indices: number[]; totalScore: number } | undefined;
        const walk = (start: number, chosen: number[], tributeSum: number, totalScore: number) => {
          if (chosen.length > 0 && tributeSum >= minTribute) {
            if (
              !best ||
              chosen.length < best.indices.length ||
              (chosen.length === best.indices.length && totalScore > best.totalScore)
            )
              best = { indices: chosen, totalScore };
            return;
          }
          if (chosen.length >= maxCards || (best && chosen.length >= best.indices.length)) return;
          for (let k = start; k < ranked.length; k++) {
            const entry = ranked[k];
            const weight = Math.max(1, p.cards![entry.i].tribute ?? detail(p.cards![entry.i]).tribute ?? 1);
            walk(k + 1, [...chosen, entry.i], tributeSum + weight, totalScore + entry.value);
          }
        };
        walk(0, [], 0, 0);
        if (best) return emit({ indices: best.indices }, 'select legal tribute combination');
        if (p.cancelable) return emit({ cancel: true }, 'cancel unsatisfied tribute selection');
        return;
      }
      let count = p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1);
      if (source===S.shark&&p.cards[ranked[0].i].location===16) this.sharkTarget=detail(p.cards[ranked[0].i]);
      if (source===S.anchor&&p.cards[ranked[0].i].location===4) this.anchorTarget=detail(p.cards[ranked[0].i]);
      if (source === 84211599 && p.cards.every(c => c.location === 64)) {
        const selected: typeof ranked = [];
        while (selected.length < count) {
          ranked.sort(
            (a, b) =>
              b.value -
              selected.filter(x => p.cards![x.i].code === p.cards![b.i].code).length * 200 -
              (a.value - selected.filter(x => p.cards![x.i].code === p.cards![a.i].code).length * 200),
          );
          selected.push(ranked.shift()!);
        }
        ranked.unshift(...selected);
      }
      if (source === S.base && p.cards.every(c => c.location === 16)) {
        count = Math.min(p.max ?? 1, ranked.length);
        const selected: typeof ranked = [];
        while (selected.length < count) {
          ranked.sort(
            (a, b) =>
              b.value -
              (selected.some(x => p.cards![x.i].code === p.cards![b.i].code) ? 250 : 0) -
              (a.value - (selected.some(x => p.cards![x.i].code === p.cards![a.i].code) ? 250 : 0)),
          );
          selected.push(ranked.shift()!);
        }
        ranked.unshift(...selected);
      }
      if (source === 43898403 && p.cards.every(c => c.location === 8))
        count = Math.min(p.max ?? 1, ranked.filter(x => p.cards![x.i].controller === 1).length) || 1;
      if (p.cards[ranked[0].i].location === 64) this.summonTarget = p.cards[ranked[0].i].code;
      if (source === S.slumber && p.cards.every(c => c.location === 1)) this.slumberSelected++;
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select resources, material and physical targets');
    }
    return;
  }
}
