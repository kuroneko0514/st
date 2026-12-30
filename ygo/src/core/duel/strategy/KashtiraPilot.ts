import { CardPolicy } from './SharedCardPolicy.ts';
import { zeusBase, zeusBattleReady, zeusGain, zeusMaterial, zeusWipe } from './SharedZeusPolicy.ts';
import { isBattleAttackTargetPrompt, guardNormalSummon, solveSelectSum } from './SharedPilotGuardrails.ts';
import { HORUS, horusActivation, horusSummon, horusSelection } from './SharedHorusEngine.ts';
import { spellProtectionScore, spellProtectionTarget, barrierDeclaration } from './SharedSpellTactics.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import {
  assessPublicEffect,
  publicEffectSpecialSummons,
  publicMonsterTargetable,
  publicSelectionDetails,
  choosePublicCounter,
  publicNegationTargetValue,
  PublicNamedNegation,
  PublicConfirmedSelection,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';
import {
  publicFieldRemovalValue,
  publicFieldFollowupValue,
  publicRemovalInterruptionValue,
  publicBattleAttackValue,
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

export const KASHTIRA = {
  unicorn: 68304193,
  fenrir: 32909498,
  tear: 4928565,
  scare: 78534861,
  rise: 31149212,
  birth: 69540484,
  theosis: 34447918,
  reborn: 83764718,
  planet: 71832012,
  bang: 33925864,
  preparations: 21639276,
  arise: 48626373,
  shangri: 73542331,
  diablosis: 95474755,
  tomahawk: 10389142,
  auroradon: 44097050,
  genius: 22423493,
  ip: 65741786,
  avramax: 21887175,
  cupid: 21915012,
  savage: 27548199,
  corridor: 72090076,
  colossus: 15291624,
  olion: 31480215,
  token: 10389143,
  beastToken: 44097051,
  terra: 73628505,
  prosperity: 84211599,
  zeus: 90448279,
  happiness: 51822687,
  draco: 22110647,
  bigeye: 80117527,
  ogre: 94392192,
  darkarmed: 78144171,
  flare: 44405066,
  goliath: 23689428,
  hope: 63767246,
  dingirsu: 93854893,
  vampire: 73082255,
  coach: 30741334,
  lancelot: 66547759,
  sp: 29301450,
  donner: 8728498,
  almiraj: 60303245,
  gradielle: 92015800,
} as const;
const K = KASHTIRA;
const monsters = new Set<number>([K.unicorn, K.fenrir, K.tear, K.scare, K.rise, K.ogre]);
const starters = new Set<number>([...monsters, K.birth, K.theosis, K.planet, K.terra, K.prosperity]);
const bosses = new Set<number>([K.arise, K.shangri, K.colossus, K.savage, K.avramax]);
type Card = UtilityCard & {
  sequence: number;
  overlays?: number[];
  level?: number;
  link?: number;
  rank?: number;
  defense?: number;
  description?: number | string;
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
const slot = (a: Pick<UtilityCard, keyof PublicTarget>, b: Pick<UtilityCard, keyof PublicTarget>) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
const face = (c: Card) => !!((c.position ?? 1) & 5);
const numericDesc = (c?: Pick<Card, 'description'> | null, descriptionId?: number) =>
  descriptionId ?? (typeof c?.description === 'number' ? c.description : undefined);
const effect = (c: Pick<Card, 'code' | 'description'>, descriptionId?: number) => {
  const desc = numericDesc(c, descriptionId);
  return desc !== undefined && desc >= c.code * 16 && desc < c.code * 16 + 16 ? desc - c.code * 16 : 0;
};

export class KashtiraPilot {
  private readonly cardPolicy = new CardPolicy();
  private barrierChoice?: number;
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
  private drawLocked = false;
  private ownTax = false;
  private enemyTaxes = new Map<number,number>();
  private equips = new Map<string, PublicTarget>();
  private impermColumns = new Set<number>();
  private noDirect = false;
  private battleDamageZero = false;
  private damageHalved = false;
  private extraDeckXyzOnly = false;
  private named = new PublicNamedNegation();
  private announced?: number;
  private calledTarget?: { code: number; instance?: PublicTarget };
  private summonTarget?: number;
  private attacker?: Card;
  private attacked = false;
  private pendingSummon?: Card;
  private recentSummon?: Card;
  private utilityQueue: string[] = [];
  private utilitySource?: number;
  private slumberSelected = 0;
  readonly trace: any[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = artworkDeck(deck);
  }
  status() {
    return { program: 'kashtira', stage: 'development', trace: this.trace };
  }
  private observe(messages: Message[], turn: number) {
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], x => parseInt(x, 16)),
        v = new DataView(b.buffer);
      const address = (offset: number) => `${b[offset]}:${b[offset+1]}:${b[offset+2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), { controller:b[5], location:b[6], sequence:b[7] });
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key,target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
      }
      this.confirmed.observe(m.opcode, b);
      if (m.opcode === 40) {
        this.used.clear();
        this.extraDeckXyzOnly = false;
        this.enemyUsed.clear();
        this.normalUsed = this.drawLocked = this.ownTax = this.attacked = false;
        this.enemyTaxes.clear();
        this.impermColumns.clear();
        this.noDirect = this.battleDamageZero = this.damageHalved = false;
        this.attacker=undefined;
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode === 2 && b.length >= 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link && !link.disabled && link.card === HAND_TRAPS.imperm) {
          const mask = v.getUint32(3, true);
          const viewer = b[2];
          for (let i = 0; i < 5; i++) {
            if (mask & ((1 << i) | (1 << (i + 8)))) this.impermColumns.add(viewer === 0 ? i : 4 - i);
            if (mask & ((1 << (i + 16)) | (1 << (i + 24)))) this.impermColumns.add(viewer === 0 ? 4 - i : i);
          }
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
      if (m.opcode === 61 || m.opcode === 63) {
        this.recentSummon = this.pendingSummon;
        this.pendingSummon = undefined;
      }
      if (m.opcode === 70 && b.length >= 17) {
        const card = v.getUint32(1, true) & 0x7fffffff,
          description = v.getUint32(12, true),
          n = effect({ code: card, description });
        this.buildingChain = b[16];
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
          if (link.owner === 0 && link.effect === 0 &&
              ((link.card === K.theosis && link.location === 8) || (link.card === K.rise && link.location === 2)))
            this.extraDeckXyzOnly = true;
          if (link.owner === 0 && link.card === K.sp && link.effect === 0) this.noDirect = true;
          if (link.owner === 0 && link.card === K.tomahawk) this.battleDamageZero = true;
          if (link.owner === 0 && link.card === K.prosperity) this.damageHalved = true;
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
        this.buildingChain = undefined;
        this.resolving = undefined;
        this.active = undefined;
        this.announced = undefined;
        this.calledTarget = undefined;
        this.utilityQueue = [];
        this.utilitySource = undefined;
        this.slumberSelected = 0;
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
      extra = own.filter(c => c.location === 64);
    const enemies = enemy.filter(c => c.location === 4),
      grave = own.filter(c => c.location === 16);
    const ours = state.turnPlayer === 0,
      has = (id: number, loc: number) => own.some(c => c.code === id && c.location === loc);
    const used = (id: number, n = 0) => this.used.has(`${id}:${n}`),
      detail = (c: Card) => publicSelectionDetails(this.confirmed.card(c), state.cards);
    const chain = [...this.chains.values()],
      last = chain.at(-1),
      opposing = last?.owner === 1 && !last.disabled ? last : undefined;
    const targetEffect = [...chain].reverse().find(c => c.owner === 1 && !c.disabled && !c.resolved);
    const resolving = this.resolving === undefined ? undefined : this.chains.get(this.resolving);
    const source = resolving?.owner === 0 ? resolving.card : this.active?.code;
    const sourceEffect = resolving?.owner === 0 ? resolving.effect : this.active ? effect(this.active) : 0;
    const frame: UtilityFrame = { ...state, used: this.used, enemyUsed: this.enemyUsed, chains: chain };
    const utilityContext = {
      drawLocked: this.drawLocked,
      allowProactiveNegation: p.opcode !== 16,
      graveDependent: false,
      protectedCards: new Set([...bosses, K.unicorn, K.fenrir]),
    };
    const remove = (c: Card) =>
      c.controller !== 1
        ? -1000
        : c.location === 16
          ? graveInterruptionTargetValue(c, frame)
          : Math.max(
              publicFieldRemovalValue(c, this.enemyUsed, {
                mode: 'banish',
                targeted: true,
                cards: state.cards,
                chains: chain,
              }),
              publicFieldFollowupValue(c, this.enemyUsed),
              publicRemovalInterruptionValue(c, { mode: 'banish', cards: state.cards, chains: chain }),
            );
    const threat = opposing ? assessPublicEffect(opposing, frame).priority : 0;
    const terminal = field.some(c => bosses.has(c.code) && !((c.status ?? 0) & 1));
    const liveDisruption =
      terminal ||
      field.some(c => c.code === K.fenrir && !((c.status ?? 0) & 1) && !used(K.fenrir, 2)) ||
      own.some(c => c.location === 8 && [K.preparations, HAND_TRAPS.imperm].includes(c.code as never));
    const drawCost = (location: number, normalSummon = false) => {
      if (this.drawLocked) return 0;
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus : DRAW_HAND_TRAPS.fuwalos;
      return (normalSummon ? 0 : this.enemyTaxes.get(HAND_TRAPS.maxx) ?? 0) + (this.enemyTaxes.get(tax) ?? 0);
    };
    const taxed = (location: number) => drawCost(location) > 0;
    const canExtend = (loc: number) => !taxed(loc) || threat >= 110 ||
      !terminal && (drawCost(loc) === 1 || field.length === 0);
    const canTaxedSummon = (loc: number) => !taxed(loc) || threat >= 110 || (!liveDisruption && canExtend(loc));
    const canAuroradonDeckSummon = has(K.olion, 1) && canTaxedSummon(1);
    const targetable=(c:Card)=>publicMonsterTargetable(c,frame)&&
      !(c.code===K.avramax&&face(c)&&!((c.status??0)&1));
    const targeted=(c:Card)=>targetable(c)?remove(c):-1000;
    const threatened=(c:Card)=>!!targetEffect?.targets?.some(t=>slot(c,t));
    const spThreat=(c:Card)=>c.controller===1&&face(c)&&targetable(c)&&
      publicRemovalInterruptionValue(c,{mode:'banish',cards:state.cards,chains:targetEffect?[targetEffect]:[]})>0;
    const inBattle=state.phase>=8&&state.phase<=128;
    const damageScale = this.battleDamageZero ? 0 : this.damageHalved ? 0.5 : 1;
    const directLethal = ours && state.turn > 1 && state.phase < 256 && !this.noDirect && !this.attacked && !enemies.length &&
      field.reduce((total,c) => total + (((c.position ?? 0) & 1) ? c.attack ?? 0 :
        c.code === K.scare && ((c.position ?? 0) & 4) && !((c.status ?? 0) & 1) ? c.defense ?? 0 : 0), 0) * damageScale >= state.lp[1];
    const lancelot=field.find(c=>c.code===K.lancelot&&!((c.status??0)&1));
    const lancelotLethal=ours&&state.turn>1&&state.phase<256&&!this.noDirect&&!this.attacked&&
      (lancelot?.attack ?? 2000) * damageScale >= state.lp[1];
    const ownBoardValue=(c:Card)=>bosses.has(c.code)?145:c.location===8?starters.has(c.code)||c.code===K.preparations?90:55:45+(c.attack??0)/100;
    const wipeValue = (source: Card) => zeusGain(state.cards, source, ownBoardValue);
    const negationValue=enemies.filter(c=>face(c)&&!((c.status??0)&1)).map(c=>
      Math.max(c.code===K.arise?95:0,publicNegationTargetValue(c,{...frame,targeted:false})));
    const sevens = field.filter(c => c.level === 7),
      xyz = field.filter(c => [K.shangri, K.arise].includes(c.code as never));
    const handValue = (c: UtilityCard) =>
      c.code === K.unicorn
        ? 140
        : c.code === K.fenrir
          ? 130
          : c.code === K.theosis
            ? 125
            : c.code === K.planet
              ? 120
              : c.code === K.birth
                ? 110
                : c.code === K.rise
                  ? 105
                  : monsters.has(c.code)
                    ? 95
                    : 70;
    const horusContext = {
      graveAvailable: !state.cards.some(c => c.code === K.arise && c.location === 4 && !((c.status ?? 0) & 1)),
      drawLocked: this.drawLocked,
      allowExtend: canExtend(16),
      reserveEmptyField: !field.length && hand.some(c => [K.unicorn, K.fenrir, K.ogre].includes(c.code as never)),
      ownValue: handValue,
    };
    const search = (c: Card) => {
      const id = c.code,
        duplicate = has(id, 2) ? 100 : 0;
      if (source === K.fenrir && id === K.rise && !used(id, 0) && !has(id, 2) && !has(id, 4)) return 750;
      if (
        source === K.cupid &&
        id === K.corridor &&
        has(K.colossus, 64) &&
        own.some(x => x.location === 32 && (x.type ?? 0) & 1)
      )
        return 1000;
      if (id === K.unicorn && !used(id, 1) && !has(id, 4))
        return (!field.length || (!this.normalUsed && (has(K.birth, 2) || has(K.birth, 8))) ? 500 : 80) - duplicate;
      if (id === K.fenrir && !used(id, 1) && !has(id, 4)) return 480 - duplicate;
      if (id === K.theosis && !used(id) && !has(id, 2)) return 520;
      if (id === K.birth && !has(id, 8) && !has(id, 2)) return 470;
      if (id === K.rise && !used(id, 1) && !has(id, 2) && !has(id, 4)) return 490;
      if (id === K.scare && !used(id) && !has(id, 2)) return 410;
      if (id === K.tear && !used(id) && !has(id, 2)) return 400;
      return handValue(c) - duplicate;
    };
    const summonValue = (c: Card) => {
      if (c.code === K.fenrir && !has(K.fenrir, 4)) return ours ? 600 : 800;
      if (c.code === K.unicorn && !used(K.unicorn, 1) && !has(K.unicorn, 4)) return 650;
      if (c.code === K.rise && !used(K.rise, 1) && !has(K.rise, 4)) return 500;
      return search(c);
    };
    const rank = (c: Card) => {
      if (this.extraDeckXyzOnly && c.type !== undefined && !(c.type & 0x800000)) return -1;
      if (c.code === K.shangri)
        return has(K.shangri, 4) || !canExtend(64)
          ? -1
          : !used(K.rise, 1) && (has(K.rise, 2) || has(K.rise, 4))
            ? 216
            : 195;
      if (c.code === K.arise) return has(K.arise, 4) ? -1 : 215;
      if (c.code === K.diablosis)
        return !canExtend(64)
          ? -1
          : has(K.shangri, 4) && sevens.length >= 3 && !used(K.diablosis)
            ? 230
            : !has(K.shangri, 4) && !has(K.arise, 4)
              ? 180
              : -1;
      if (c.code === K.colossus) return 210;
      if (c.code === K.hope) return has(K.hope, 4) ? -1 : !ours || state.turn === 1 || !enemies.length ? 215 : 150;
      if (c.code === K.dingirsu)
        return enemy.some(c => [4, 8].includes(c.location)) ? 240 : !has(K.hope, 64) && !has(K.dingirsu, 4) ? 180 : -1;
      if (c.code === K.vampire) return !terminal && !used(K.vampire) && !this.drawLocked ? 210 : -1;
      if (c.code === K.coach) return state.turn === 1 && !this.drawLocked ? 220 : -1;
      if (c.code === K.lancelot) return lancelotLethal ? 252 : -1;
      if (c.code === K.happiness) return !has(K.arise,4)&&negationValue.filter(n=>n>=75).length>=2&&
        (sevens.length>=2||!has(K.bigeye,64))?224:-1;
      if (c.code === K.darkarmed) return grave.length && enemy.some(c => [4, 8].includes(c.location)) ? 205 : -1;
      if (c.code === K.flare) return !has(K.arise, 64) && !has(K.shangri, 64) && !has(K.flare, 4) ? 175 : -1;
      if (c.code === K.gradielle)
        return !has(K.arise, 64) && !has(K.shangri, 64) && enemy.some(c => c.location === 16) ? 170 : -1;
      if (c.code === K.donner) return !terminal && enemies.some(c => remove(c) >= 90) ? 170 : -1;
      if (c.code === K.sp)
        return !directLethal&&!lancelotLethal && enemy.some(c => [4, 8, 16].includes(c.location) && targeted(c) >= 80) &&
          field.some(c => ((c.type ?? 0) & 0x4802040) !== 0)
          ? 205
          : -1;
      if (c.code === K.tomahawk)
        return !taxed(64) && !taxed(1) && !taxed(2) &&
          !terminal &&
          !has(K.rise, 2) &&
          !this.extraDeckXyzOnly &&
          has(K.auroradon, 64) &&
          has(K.olion, 1) &&
          canExtend(64)
          ? 225
          : -1;
      if (c.code === K.genius) return field.filter(x => x.code === K.token).length >= 2 ? 245 : -1;
      if (c.code === K.ip) return field.filter(x => x.code === K.token).length >= 2 && has(K.auroradon, 64) ? 235 : -1;
      if (c.code === K.auroradon) return has(K.olion, 1) && canExtend(1) && canExtend(64) ? 210 : -1;
      if (c.code === K.cupid || c.code === K.savage) return 220;
      if (c.code === K.avramax) return !ours ? 220 : -1;
      if (c.code === K.zeus)
        return ours && state.phase === 256 && zeusBattleReady(messages) && field.some(x => zeusBase(x) &&
          wipeValue(x) >= (bosses.has(x.code) && !((x.status ?? 0) & 1) ? 115 : 55)) ? 230 : -1;
      if (c.code === K.bigeye) return enemies.some(c => remove(c) > 100) && !has(K.arise, 4) ? 200 : -1;
      if (c.code === K.draco) return !has(K.arise, 64) && !has(K.shangri, 64) ? 150 : -1;
      return -1;
    };
    const counterTarget = (c: Card): { code: number; instance?: PublicTarget } | undefined => {
      const instance = calledRevivalTargetInstance(c, frame);
      if (instance) return { code: instance.code, instance };
      const code = namedStarterProtection(c, frame, starters) ??
        drawInterruptionCounterTarget(c, frame) ?? calledEffectTarget(c, frame);
      if (code !== undefined) return { code };
    };
    const activation = (raw: Card, descriptionId?: number): number => {
      const c = detail(raw),
        id = c.code,
        n = effect(raw, descriptionId);
      if ((c.status ?? 0) & 1 || this.named.active(id, state.turn)) return -1;
      if (c.location === 8 && c.sequence < 5 && this.impermColumns.has(c.sequence)) return -1;
      const isSpellTrap = ((c.type ?? 0) & 6) !== 0 ||
        [K.birth, K.theosis, K.reborn, K.bang, K.preparations, K.terra, K.prosperity, NAMED_COUNTERS.called,
          NAMED_COUNTERS.crossout, 24299458, 25311006, 83326048, 15693423, 14087893, 27243130].includes(id as never);
      const isFieldSpell = ((c.type ?? 0) & 0x80000) !== 0 || id === K.planet;
      if (
        c.location === 2 &&
        isSpellTrap &&
        !isFieldSpell &&
        this.impermColumns.size > 0 &&
        ![0, 1, 2, 3, 4].some(seq => !this.impermColumns.has(seq) && !own.some(x => x.location === 8 && x.sequence === seq))
      )
        return -1;
      if (counterTarget(c)) return 260;
      if (id === NAMED_COUNTERS.called || id === NAMED_COUNTERS.crossout) return -1;
      const secondary = horusActivation(c, n, frame, horusContext);
      if (secondary !== undefined) return secondary;
      const protection = spellProtectionScore(c, frame);
      if (protection !== undefined) return protection;
      if (id === 83326048) {
        this.barrierChoice = barrierDeclaration(frame);
        return this.barrierChoice ? 245 : -1;
      }
      if((isDrawTax(id)||id===DRAW_HAND_TRAPS.droll)&&[256,512].includes(state.phase)&&
        !(isDrawTax(id)&&opposing&&publicEffectSpecialSummons(opposing)))return -1;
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
        opponentDrawTaxActive: this.enemyTaxes.size>0,
        canContinueWithoutSearch: terminal,
      });
      if (draw !== undefined) return draw;
      const gy = graveInterruptionScore(c, frame);
      if (gy !== undefined) return gy;
      const generic = additionalHandTrapScore(c, frame, { drawLocked: this.drawLocked }, this.recentSummon);
      if (generic !== undefined) return generic;
      if ([24299458, 25311006].includes(id))
        return utilityPlans(frame, utilityContext).some(x => x.card === id && x.location === c.location) ? 240 : -1;
      const spell = boardSpellScore(c, frame, {
        drawLocked: this.drawLocked,
        drawProhibited: false,
        ownValue: x => (bosses.has(x.code) ? 140 : 50),
      });
      if (spell !== undefined) return spell;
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
      if (id === 15693423)
        return enemy.filter(x => [4, 8].includes(x.location)).length >=
          own.filter(x => [4, 8].includes(x.location)).length + 2
          ? 250
          : -1;
      if (id === K.terra || (id === K.planet && (c.location === 2 || !face(c)))) return this.drawLocked ? -1 : 245;
      if (id === K.planet) return enemy.some(c=>[4,8].includes(c.location)&&targetable(c)&&
        publicFieldRemovalValue(c,this.enemyUsed,{mode:'destroy',targeted:true,cards:state.cards,chains:chain})>35)?240:-1;
      if (id === K.ogre) return n === 1 ? (this.drawLocked ? -1 : 250) : 240;
      if (id === K.preparations) {
        if (n===1) return 248;
        const candidates=own.filter(x=>monsters.has(x.code)&&(x.location===2||x.location===32&&face(x)));
        if (!face(c)) return candidates.length||field.some(x=>monsters.has(x.code))?125:-1;
        return candidates.some(x=>canExtend(x.location))?230:-1;
      }
      if (id === K.unicorn) return n === 1 ? (this.drawLocked ? -1 : 250) : 240;
      if (id === K.fenrir)
        return n === 1
          ? this.drawLocked
            ? -1
            : 249
          : enemy.some(c => [4, 8].includes(c.location) && face(c))
            ? 255
            : -1;
      if (id === K.birth) return c.location === 2 || !face(c) ? 240 : n === 2 ? 240 :
        own.some(x=>monsters.has(x.code)&&(x.location===16||x.location===32&&face(x))&&canExtend(x.location))?220:-1;
      if (id === K.theosis) return c.location === 32 ? 230 : canExtend(1) ? 230 : -1;
      if (id === K.rise)
        return n === 1 ? (has(K.shangri, 4) ? 240 : sevens.length < 2 ? 220 : 150) : canExtend(2) ? 210 : -1;
      if ((id === K.scare || id === K.tear) && c.location === 2 && ours && p.opcode === 16 && !opposing) return -1;
      if (
        (id === K.scare || id === K.tear) &&
        c.location === 2 &&
        !ours &&
        !field.length &&
        !(state.phase >= 8 && state.phase <= 128)
      )
        return -1;
      if (id === K.scare || id === K.tear) return c.location === 2 ? (canExtend(2) ? 205 : -1) : 210;
      if (id === K.bang)
        return c.location === 32 ? 240 : enemies.length >= 2 && field.length <= enemies.length ? 240 : -1;
      if (id === K.shangri) return n===0&&!canExtend(1)?-1:250;
      if (id === K.arise)
        return n === 1
          ? 260
          : enemy.some(c => [4, 8].includes(c.location) && remove(c) >= 70) &&
              (ours || threat >= 65 || state.phase >= 8 || opposing?.targets?.some(t => t.controller === 0))
            ? 255
            : -1;
      if (id === K.diablosis) return 250;
      if (id === K.prosperity)
        return this.drawLocked ? -1 : hand.some(c => c.code === K.unicorn || c.code === K.planet) ? 170 : 246;
      if (id === K.tomahawk || id === K.cupid || id === K.colossus) return 240;
      if (id === K.auroradon)
        return n === 0 ? 240 : canAuroradonDeckSummon ? 230 : enemy.some(c => [4, 8].includes(c.location)) ? 225 : -1;
      if (id === K.olion) return -1;
      if (id === K.corridor)
        return has(K.colossus, 64) && canExtend(2) && canExtend(64)
          ? taxed(64) && sevens.length >= 2 && has(K.shangri, 64)
            ? 190
            : 220
          : -1;
      if (id === K.ip) return !ours && (threat >= 80 || state.phase >= 8) ? 225 : -1;
      if (id === K.savage) {
        if (n === 0) return 240;
        return choosePublicCounter(
          chain,
          [
            {
              id: 'savage',
              card: id,
              value: 260,
              source: { ...c, sequence: c.sequence ?? 0 },
              capability: { mode: 'effect_chain', cost: 0, flexibility: 3, minimumPriority: 70 },
            },
          ],
          frame,
        ).action === 'counter'
          ? 260
          : -1;
      }
      if (id === K.avramax) return 240;
      if (id === K.hope) {
        if (n === 0)
          return choosePublicCounter(
            chain,
            [
              {
                id: 'hope',
                card: id,
                value: 260,
                source: { ...c, sequence: c.sequence ?? 0 },
                capability: { mode: 'spell_trap_chain', cost: 0, flexibility: 1, minimumPriority: 65 },
              },
            ],
            frame,
          ).action === 'counter'
            ? 260
            : -1;
        return n === 2 ? 240 : -1;
      }
      if (id === K.dingirsu) return 245;
      if (id === K.vampire) return canExtend(16) ? 230 : -1;
      if (id === K.coach) return this.drawLocked ? -1 : 235;
      if (id === K.lancelot) return 240;
      if (id === K.flare) return 240;
      if (id === K.gradielle) return enemy.some(c => c.location === 16) ? 220 : -1;
      if (id === K.darkarmed) return enemy.some(c => [4, 8].includes(c.location)) ? 240 : -1;
      if (id === K.donner) return enemies.length ? 240 : -1;
      if (id === K.almiraj) return opposing?.targets?.some(t => t.controller === 0) ? 250 : -1;
      if (id === K.sp) {
        if(n===0)return !directLethal&&!lancelotLethal&&enemy.some(c=>[4,8,16].includes(c.location)&&targeted(c)>50)?240:-1;
        const ownTargets=field.filter(targetable), enemyTargets=enemies.filter(c=>face(c)&&targetable(c));
        return opposing&&ownTargets.length>0&&
          (enemyTargets.some(spThreat)||ownTargets.some(threatened)&&ownTargets.length+enemyTargets.length>=2)?240:-1;
      }
      if (id === K.reborn) return canExtend(16) ? 210 : -1;
      if (id === K.bigeye || id === K.draco) return enemies.length ? 240 : -1;
      if (id === K.zeus) return n===2?235:zeusWipe(c, chain, !directLethal && !lancelotLethal && wipeValue(c)>=55)?240:-1;
      if (id === K.happiness) return n===2?(c.overlays?.length??0)>=5?250:-1:n===1&&
        (negationValue.some(n=>n>=90)||negationValue.filter(n=>n>=55).length>=2)?255:-1;
      return -1;
    };
    const attackPower=(a:Card)=>a.code===K.scare&&((a.position??0)&4)&&!((a.status??0)&1)?a.defense??0:a.attack??0;
    const battleCards = state.cards.map(c => ({
      ...c,
      equippedTo: this.equips.get(`${c.controller}:${c.location}:${c.sequence}`),
    }));
    const battle = (a: Card, b: Card) => {
      const attack=attackPower(a);
      if(b.code===47172959&&face(b)&&!((b.status??0)&1))return -1000-attack;
      const score=publicBattleAttackValue({...a,attack},b,{cards:battleCards});
      if(score>0)return score;
      const power=b.code?((b.position??0)&12?b.defense??0:b.attack??0):1850;
      const risk=face(b)&&(REFLECT_DAMAGE_MONSTERS.has(b.code)||[18377261,54862960,6327734].includes(b.code))&&
        !((b.status??0)&1)?Math.max(0,attack-power):Math.max(0,power-attack);
      return -1-risk;
    };
    const emit = (answer: Answer, reason: string) => {
      this.trace.push({
        turn: state.turn,
        phase: state.phase,
        opcode: p.opcode,
        hint: this.hint,
        source,
        sourceEffect,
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
        const desc = o.descriptionId ?? (typeof o.card?.description === 'number' ? o.card.description : undefined);
        this.active = { ...detail(o.card), ...(desc !== undefined ? { description: desc } : {}) };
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
          this.attacker = detail(o.card);
          this.attacked = true;
        }
      }
      return emit({ value: o.value }, 'rank legal Kashtira routes and shared interaction');
    };
    if (expandFieldFirstSelection(p, this.hint)) return emit({ cancel: true }, 'expand native field-first targets');
    if (this.utilityQueue.length && source === this.utilitySource) {
      const d = utilitySelection(p, this.utilityQueue[0], frame, utilityContext);
      if (d) {
        if (d.advance) this.utilityQueue.shift();
        return emit(d.answer, 'shared utility selection');
      }
    }

    const quick = this.cardPolicy.answer(state, messages);
    if (quick) return quick;
    if ([10, 11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter(o => o.card)
        .map(o => {
          const c = detail(o.card!),
            id = c.code;
          let score = -1;
          if (['发动', '连锁发动'].includes(o.label)) score = activation(o.card!, o.descriptionId);
          if (o.label === '特殊召唤')
            score =
              c.location === 64
                ? rank(c)
                : id === K.unicorn
                  ? 235
                  : id === K.fenrir
                    ? 234
                    : id === K.ogre
                      ? 232
                      : (horusSummon(c, horusContext) ?? -1);
          if (o.label === '通常召唤')
            score =
              monsters.has(id) &&
              ((c.level ?? 0) <= 4 ||
                own.some(x => x.code === K.birth && x.location === 8 && face(x) && !((x.status ?? 0) & 1)))
                ? id === K.unicorn && !used(id, 1)
                  ? 235
                  : id === K.fenrir && !used(id, 1)
                    ? 234
                    : !has(id, 4)
                      ? 200
                      : 160
                : -1;
          if (
            o.label === '通常召唤' &&
            (p.choices ?? []).some(x => x.label === '特殊召唤' && x.card?.code === id && x.card?.location === 2)
          )
            score = -1;
          if (o.label === '覆盖魔法／陷阱' && ((c.type ?? 0) & 4 || (c.type ?? 0) & 65536)) score = 35;
          if (o.label === '改变表示形式' && !face(c)) score = 230;
          if (
            o.label === '改变表示形式' &&
            id !== K.scare &&
            (c.position ?? 0) & 4 &&
            (c.attack ?? 0) > 0 &&
            state.turn > 1
          )
            score = 30;
          if(o.label==='特殊召唤'&&!canExtend(c.location)&&!(id===K.lancelot&&lancelotLethal))score=-1;
          if(o.label==='通常召唤')score=guardNormalSummon(id,c.level??0,monsters.has(id)&&
            (c.level??0)===7&&own.some(x=>x.code===K.birth&&x.location===8&&face(x)&&!((x.status??0)&1)))??(terminal&&drawCost(2,true)>0?score-100:score);
          if (o.label === '攻击')
            score = c.direct&&!this.noDirect ? attackPower(c) : Math.max(-Infinity, ...enemies.map(x => battle(c, x)));
          return { o, score };
        })
        .sort((a, b) => b.score - a.score);
      const evenlyTransition =
        p.opcode === 11 &&
        ours &&
        state.turn > 1 &&
        state.phase === 4 &&
        !this.attacked &&
        !own.some(c => [4, 8].includes(c.location)) &&
        has(15693423, 2) &&
        enemy.filter(c => [4, 8].includes(c.location)).length >= 2 &&
        p.choices?.find(o => o.label === '进入战斗阶段');
      if (evenlyTransition) return emit({ value: evenlyTransition.value }, 'enter Battle Phase with empty board for Evenly Matched');
      if(lancelotLethal&&!lancelot&&p.opcode===11){
        const next=ranked.find(x=>x.o.label==='特殊召唤'&&x.o.card?.code===K.lancelot&&x.score>0);
        const setup=ranked.find(x=>x.o.label==='发动'&&x.score>=205&&x.o.card?.code!==K.prosperity);
        if(next&&setup)return choose(setup.o);
      }
      const lethalTransition=p.opcode===11&&directLethal&&p.choices?.find(o=>o.label==='进入战斗阶段');
      if(lethalTransition)return emit({value:lethalTransition.value},'take direct lethal before adding effects');
      if(lancelotLethal&&lancelot){
        const attack=p.opcode===10&&p.choices?.find(o=>o.label==='攻击'&&o.card?.code===K.lancelot&&o.card.direct);
        if(attack)return choose(attack);
        const transition=p.opcode===11&&p.choices?.find(o=>o.label==='进入战斗阶段');
        if(transition)return emit({value:transition.value},'take Lancelot direct lethal before spending its mandatory negate');
        if(p.opcode===16&&!p.forced&&!opposing)return emit({value:-1},'preserve the lethal battle line');
      }
      if (ranked[0]?.score > 0) return choose(ranked[0].o);
      if (p.opcode === 16)
        return p.forced && ranked.length ? choose(ranked[0].o) : emit({ value: -1 }, 'reserve optional interaction');
      const phase =
        p.opcode === 10
          ? '进入主要阶段 2'
          : state.phase < 256 &&
              !this.attacked &&
              (!this.battleDamageZero || enemies.length > 0 || has(K.zeus, 64)) &&
              field.some(c => ((c.position ?? 0) & 1 && (c.attack ?? 0) > 0) || c.code === K.scare)
            ? '进入战斗阶段'
            : '结束回合';
      const next = p.choices?.find(o => o.label === phase) ?? p.choices?.find(o => o.label === '结束回合');
      if (next) return emit({ value: next.value }, 'advance native phase');
      if (p.opcode === 10) {
        const req = publicRequiredAttack(p.choices ?? [], o => ranked.find(x => x.o === o)?.score ?? -1);
        if (req) return choose(req);
      }
    }
    if (p.opcode === 12 && p.card) {
      const description=p.description===221&&p.card.code===K.zeus?K.zeus*16+2:
        p.description===221&&p.card.code===K.happiness?K.happiness*16+2:
        p.description===221&&p.card.code===K.preparations&&face(p.card)?K.preparations*16+1:
        numericDesc(p.card, p.description);
      const card={...p.card,description};
      return activation(card, description)>0?choose({value:1,label:'发动',card,descriptionId:description}):emit({value:0},'decline optional effect');
    }
    if (p.opcode === 13) {
      if ((p.description === 30 || p.description === 31) && this.attacker)
        return emit(
          { value: Number(!this.noDirect&&(!enemies.length||this.attacker.code===K.lancelot&&this.attacker.direct)||
            p.description===30&&enemies.some(c=>battle(detail(this.attacker!),c)>0)) },
          'recheck battle',
        );
      if ((source ?? p.code ?? p.card?.code) === K.bang)
        return emit({ value: Number(canTaxedSummon(2)) }, 'respect hand draw tax on Big Bang optional summon');
      return emit({ value: 1 }, 'complete native continuation');
    }
    if (p.opcode === 143 && source === K.ogre) {
      const option = [...(p.choices ?? [])].sort((a, b) => Number(b.label) - Number(a.label))[0];
      if (option) return emit({ value: option.value }, 'excavate the largest offered public sample');
    }
    if (p.opcode === 14) {
      const options = p.choices ?? [];
      let desc: number | undefined;
      if (source === 83326048) desc = this.barrierChoice;
      if (source === K.dingirsu) desc = 93854893 * 16;
      if (source === HORUS.hapi) desc = 1190;
      if (source === K.tear) desc = K.tear * 16 + 2;
      if (source === K.birth) desc = K.birth * 16;
      if (source === K.cupid) desc = K.cupid * 16 + 1;
      if (source === K.auroradon) desc = K.auroradon * 16 + (canAuroradonDeckSummon ? 3 : 2);
      if (source === K.prosperity) desc = K.prosperity * 16;
      const o = options.find(o => Number(o.descriptionId ?? o.label) === desc) ?? options[0];
      if (o) return emit({ value: o.value }, 'choose effect branch');
    }
    if (p.opcode === 142 && this.announced) return emit({ value: this.announced }, 'declare observed countered name');
    if ([18, 24].includes(p.opcode)) {
      const v = (c: PublicTarget) =>
        p.opcode === 24
          ? (c.controller === 1 ? 100 : 0) + (c.location === 4 ? 20 : 0)
          : c.controller===0&&c.location===8
            ? -(c.sequence<5&&this.impermColumns.has(c.sequence)?100:0)-
              (enemy.some(x=>x.location===8&&x.sequence===4-c.sequence&&!face(x))?10:0)
            : c.controller===0&&c.location===4&&c.sequence>=5?20:0;
      const places = (p.places ?? [])
        .map((c, i) => ({ c, i }))
        .sort((a, b) => v(b.c) - v(a.c) || a.c.sequence - b.c.sequence);
      return emit(
        { indices: places.slice(0, Math.max(1, p.count ?? 1)).map(x => x.i) },
        'use legal zones; seal opposing main zones',
      );
    }
    if (p.opcode === 19) {
      const c = own.find(c => c.code === p.code),
        attack =
          p.code !== K.scare &&
          p.code !== K.shangri &&
          ((ours && state.turn > 1) || (c?.attack ?? 0) >= (c?.defense ?? 0));
      const o = p.choices?.find(o => o.value === (attack ? 1 : 4)) ?? p.choices?.[0];
      if (o) return emit({ value: o.value }, 'choose battle position');
    }
    if ([21, 25].includes(p.opcode)) return emit({ indices: (p.cards ?? []).map((_, i) => i) }, 'order native cards');
    if (p.opcode === 23) {
      const found = solveSelectSum(p);
      if (found) return emit({ indices: found }, 'native synchro level sum');
      return;
    }
    if (p.opcode === 26 && p.finishable) return emit({ cancel: true }, 'finish legal material group');
    if (source === NAMED_COUNTERS.called && this.resolving === undefined && [15, 26].includes(p.opcode)) {
      const target = this.calledTarget;
      if (!target) throw new Error('Called by the Grave has no bound activation target');
      const index = p.cards?.findIndex(c => c.controller === 1 && c.location === 16 &&
        c.code === target.code && (!target.instance || slot(c, target.instance))) ?? -1;
      if (index < 0) throw new Error('Called by the Grave target is missing from the native selection');
      return emit({ indices: [index] }, 'banish the graveyard target bound to Called by the Grave');
    }
    if (p.cards?.length && [15, 20, 26].includes(p.opcode)) {
      const selection = (raw: Card) => {
        const c = detail(raw),
          id = c.code,
          loc = c.location;
        if (p.opcode === 26 && p.selected?.some(x => slot(x, c))) return -10000;
        if (this.hint===549&&p.opcode===15&&this.attacker&&
          isBattleAttackTargetPrompt(ours,inBattle,chain.length,p.min??0,p.max??0,p.cards!))return battle(detail(this.attacker),c);
        if(source===K.sp&&sourceEffect===1&&loc===4){
          if(c.controller===1)return (spThreat(c)?1100:350)+targeted(c);
          return (threatened(c)?1300:0)+(id===K.sp?220:0)-ownBoardValue(c);
        }
        if(source===K.planet&&[4,8].includes(loc))return c.controller===1&&targetable(c)?
          publicFieldRemovalValue(c,this.enemyUsed,{mode:'destroy',targeted:true,cards:state.cards,chains:chain}):-1000;
        if (loc === 4 && (this.summonTarget === K.zeus || p.code === K.zeus) &&
            (p.opcode === 26 || this.hint === 513 || p.code === K.zeus)) return zeusMaterial(c);
        if(source===K.zeus&&[1,2,64].includes(loc))return -handValue(c)-(loc===2?35:0);
        if(source===K.preparations&&c.controller===0&&[2,32].includes(loc))
          return (canExtend(loc)?1000:0)+summonValue(c)+(c.code===K.fenrir&&!used(c.code,2)?100:0)+
            (c.level===7&&sevens.length===1?80:0);
        const h = horusSelection(c, source, this.hint, frame, horusContext);
        if (h !== undefined) return h;
        if (source === 14087893 || source === 27243130) return spellProtectionTarget(c, source, frame);
        if (source === K.arise && loc === 32 && id === K.goliath) return 1500;
        if (source === K.vampire && loc === 16) return c.controller === 0 ? summonValue(c) : 500 + (c.attack ?? 0) / 10;
        if (source === K.reborn && loc === 16) return c.controller === 0 ? summonValue(c) : 500 + (c.attack ?? 0) / 10;
        if (source === DD_CROW || (source !== undefined && BYSTIALS.includes(source)))
          return graveInterruptionTargetValue(c, frame);
        if ([HAND_TRAPS.imperm, 97268402, 52038441].includes(source as never) && c.controller === 1)
          return (
            publicNegationTargetValue(c, frame) +
            (targetEffect?.card === id && targetEffect.sequence === c.sequence && targetEffect.location === loc
              ? 300
              : 0)
          );
        if (source === K.arise && loc === 32) return c.controller === 1 ? 500 : monsters.has(id) ? 10 : 100;
        if (c.controller === 1) {
          if (loc === 1 || loc === 2)
            return assessPublicEffect({ card: id, effect: 0, owner: 1, location: 4, key: 'revealed-selection' }, frame)
              .priority;
          if (loc === 64)
            return bosses.has(id) ? 600 : publicFieldFollowupValue(c, this.enemyUsed) + (c.attack ?? 0) / 100;
          return remove(c);
        }
        if (source === K.bang && loc & 128) return summonValue(c);
        if (this.hint === 519 || loc & 128) return id === K.unicorn || id === K.fenrir ? 30 : id === K.rise ? 100 : 80;
        if (source === K.prosperity && loc === 64)
          return [K.shangri, K.arise].includes(id as never)
            ? -100
            : extra.filter(x => x.code === id).length > 1
              ? 400
              : 200;
        if (source === K.rise && loc === 1)
          return id === K.bang && xyz.some(c => (c.overlays ?? []).some(x => monsters.has(x)))
            ? 1000
            : id === K.theosis && own.some(x => x.location === 32 && monsters.has(x.code))
              ? 850
              : id === K.scare && has(K.birth, 8)
                ? 700
                : id === K.tear
                  ? 650
                  : 100;
        if ((source === K.scare || source === K.tear) && [2, 16].includes(loc))
          return id === K.bang ? 1000 : id === K.theosis ? 800 : loc === 16 ? 600 : -handValue(c);
        const bangBanish =
          (resolving?.card === K.bang && resolving.location === 8) ||
          (source === K.bang &&
            (this.hint === 503 || ((resolving?.owner === 0 ? resolving.location : this.active?.location) !== 32 && sourceEffect !== 1)));
        if (bangBanish && c.controller === 0 && loc === 4) {
          if (id === K.arise) return -1000;
          if (id === K.shangri) return -900;
          if (bosses.has(id)) return -800;
          return 500 - ownBoardValue(c) - (id === K.fenrir && !used(id, 2) ? 60 : 0) - (monsters.has(id) && !used(id, 1) ? 40 : 0);
        }
        if (source === K.bang) {
          if (loc === 4) return (id === K.shangri ? 500 : 200) + ((c.overlays ?? []).some(x => monsters.has(x)) ? 200 : 0);
          if (loc & 128) return summonValue(c);
        }
        if (source === K.theosis && loc === 4) return c.code === K.unicorn ? 600 : 300;
        if ([K.planet, K.dingirsu, K.darkarmed, K.bigeye].includes(source as never) && [4, 8].includes(loc))
          return -1000;
        if (source === K.arise && this.hint === 503 && [4, 8].includes(loc)) return -1000;
        if (source === K.auroradon && this.hint === 500)
          return id === K.token ? 800 : id === K.beastToken ? 600 : id === K.auroradon ? 200 : -100;
        if (source === K.savage && loc === 16) return c.link ?? 0;
        if (source === K.corridor && loc === 32) return id === K.unicorn ? 300 : 100;
        if (source === K.donner && loc === 4) return bosses.has(id) ? -1000 : 100;
        if (source === K.sp && loc === 4) return id === K.sp ? 500 : -1000;
        if (loc === 64) return rank(c);
        if (loc === 4) {
          if (source === K.ip || (this.summonTarget === K.avramax && this.hint === 533))
            return id === K.auroradon ? 900 : id === K.ip ? 800 : bosses.has(id) ? -500 : 100;
          if ([K.genius, K.auroradon].includes(source as never) && id === K.tomahawk) return 700;
          if (source === K.auroradon && id === K.genius) return 650;
          if (id === K.arise) return -1000;
          if (id === K.shangri) return -500;
          if (id === K.fenrir && !used(id, 2)) return 50;
          return id === K.rise ? 300 : monsters.has(id) && used(id, 1) ? 250 : 200;
        }
        if (source === K.bang && loc === 2) return summonValue(c);
        if ([K.birth, K.theosis, K.shangri, K.bang].includes(source as never) && [1, 16, 32].includes(loc))
          return summonValue(c);
        if (this.hint === 501 && loc === 2) return -handValue(c);
        return search(c);
      };
      const ranked = p.cards.map((c, i) => ({ i, value: selection(c) })).sort((a, b) => b.value - a.value);
      if (p.opcode === 20) {
        const need = Math.max(1, p.min ?? 1), limit = Math.min(p.cards.length, Math.max(1, p.max ?? p.cards.length));
        const pool = ranked.map(x => ({ i: x.i, v: x.value, w: Math.max(1, (p.cards![x.i] as Card & { tribute?: number }).tribute ?? 1) }));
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
          : source === K.auroradon && this.hint === 500
            ? Math.min(p.max ?? 2, canAuroradonDeckSummon ? 2 : 1)
            : Math.max(1, p.min ?? 1);
      return emit({ indices: ranked.slice(0, count).map(x => x.i) }, 'select effect resources and physical targets');
    }
    return;
  }
}
