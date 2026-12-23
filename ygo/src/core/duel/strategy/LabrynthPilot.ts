import { guardNormalSummon, isBattleAttackTargetPrompt, solveSelectSum, solveWeightedTribute } from './SharedPilotGuardrails.ts';
import { artworkDeck, artworkView, artworkMessages } from './SharedArtwork.ts';
import { publicFieldRemovalValue, publicGraveRemovalValue, publicMonsterEffectTax, publicXyzMaterialRemovalValue, publicBattleAttackValue, REFLECT_DAMAGE_MONSTERS } from './SharedOpponentEvaluation.ts';
import {
  ABSOLUTE_KING_BACK_JACK, CONTROL_TRAPS, DRAW_HAND_TRAPS, HAND_TRAPS, NAMED_COUNTERS, controlTrapReturnValue, controlTrapScore, icePrisonSelection,
  namedStarterProtection, orderRevealedNormalTraps,
  GRAVE_SHUFFLERS, graveShuffleScore, graveShuffleValue, publicGoatDeclaration, publicGoatSummonDeclaration,
  standardHandTrapScore, utilityPlans, isDrawTax, expandFieldFirstSelection, type UtilityFrame,
} from './SharedUtilityPolicy.ts';
import { FIENDSMITH, fiendsmithPolicy } from './FiendsmithPolicy.ts';
import { VARIANT, labrynthVariantPolicy, isRunickQuickPlay, labrynthBattleDamage } from './LabrynthVariantPolicy.ts';
import { sourceFieldSendable } from '../SourceSelection.ts';
import {
  publicEffectFusionSummons,
  publicEffectSpecialSummons,
  publicMonsterTargetable,
  publicEffectNegatesFaceupBoard,
  publicEffectThreatensFieldTarget,
  assessPublicEffect,
  publicRankFourMaterial,
  publicSynchroMaterialPair,
  PublicNamedNegation,
  publicNegationTargetValue,
  type PublicTarget,
} from './SharedPublicEffects.ts';
/** Independent public-information Labrynth policy; native offers enforce legality. */
type Card = {
  code: number;
  controller: number;
  location: number;
  sequence: number;
  position?: number;
  description?: number;
  attack?: number;
  defense?: number;
  baseAttack?: number;
  baseDefense?: number;
  type?: number;
  level?: number;
  rank?: number;
  attribute?: number;
  race?: number;
  status?: number;
};
const C = {
  ...HAND_TRAPS,
  lady: 81497285,
  lovely: 2347656,
  arias: 73602965,
  ariane: 75730490,
  arianna: 1225009,
  stovie: 74018812,
  chandra: 37629703,
  clock: 2511,
  big: 92714517,
  welcome: 5380979,
  archfiend: 48745395,
  labyrinth: 33407125,
  backJack: ABSOLUTE_KING_BACK_JACK,
  rollback: 6351147,
  daruma: 30748475,
  overroot: 63086455,
  equation: 25096909,
  trick: 80101899,
  darkVirus: 54974237,
  holic: 22377092,
  soul: 92428405,
  zarc: 13331639,
  heavenly: 9822220,
  pot: 49238328,
  duality: 98645731,
  barrier: 83326048,
  escape: 53417695,
  sharvara: 41165831,
  sp: 29301450,
  dharc: 8264361,
  setup: 69895264,
  anima: 94259633,
  muckraker: 71607202,
};
const traps = new Set([92714517, 5380979, 6351147, 30748475, 10045474, 83326048, 53417695]);
const TIMING_MAIN_END = 0x4;
const WELCOME_EFFECTS = new Set<number>([C.big,C.welcome,C.arianna,C.arias]);
const WELCOME_EFFECTS_WITH_LADY = new Set<number>([C.big,C.arianna,C.arias]);
const STARTER_EFFECTS = new Set<number>([
  ...WELCOME_EFFECTS, C.stovie, C.chandra, FIENDSMITH.engraver, FIENDSMITH.tract, FIENDSMITH.requiem, FIENDSMITH.lacrima,
  VARIANT.soul, VARIANT.gaia, VARIANT.call, VARIANT.ecclesia, VARIANT.nadir, VARIANT.tip,
]);
const PROTECTED_BODIES = new Set<number>([C.lovely,C.lady]);
const XYZ = 0x800000;
const FUSION = 0x40;
const equationNumber = (c: Card) => (((c.type ?? 0) & XYZ) ? c.rank : c.level) ?? 0;
const choiceDescription = (choice: { descriptionId?: number; card?: Card }) =>
  choice.descriptionId ?? (typeof choice.card?.description === 'number' ? choice.card.description : undefined);
const optionDescription = (choice: { descriptionId?: number; label: string }) => choice.descriptionId ?? Number(choice.label);
const sameSlot = (a: Card, b: Card) => a.location === b.location && a.sequence === b.sequence && a.code === b.code;
export class LabrynthPilot {
  private cursor = 0;
  private eventTurn = 0;
  private namedNegation = new PublicNamedNegation();
  private namedProtectionTarget?: number;
  private backJackTopTrap?: { code: number; deckCount: number };
  private hint = 0;
  private active = 0;
  private activeDescription?: number;
  private resolving: number | undefined;
  private chains = new Map<
    number,
    {
      code: number;
      owner: number;
      location: number;
      sequence: number;
      description: number;
      disabled?: boolean;
      resolved?: boolean;
      targets?: { controller: number; location: number; sequence: number }[];
    }
  >();
  private used = new Set<string>();
  private revealedEffects = new Set<number>();
  private copied = 0;
  private ariasDarumaPlanned = false;
  private barrierDeclaration: number | undefined;
  private preferClockTrapSet = false;
  private newMuckrakers = new Set<number>();
  private normal = false;
  private enemyTaxes = new Map<number,number>();
  private welcomeLockThrough = 0;
  private welcomeSummons = 0;
  private muckrakerLockTurn = 0;
  private skippedBattleTurn = 0;
  private noDirect = false;
  private turnSeat?: number;
  private eventPhase?: number;
  private attackDefender?: PublicTarget;
  private equips = new Map<string, PublicTarget>();
  private damageHalved = false;
  private drawLocked = false;
  private handImpulse = false;
  private lightLocked = false;
  private fiendsmithFusion = 0;
  private pendingSummon?: Card;
  private lastSummon?: Card;
  private trickTarget?: number;
  private opponentNormalUsed = false;
  private lovelyDestroyed = false;
  private publicMonsterMemory = new Map<number, Pick<Card, 'code' | 'attack' | 'defense'>>();
  private attacker: Card | undefined;
  private attacked = new Set<number>();
  private battleTarget: number | undefined;
  private blockedColumns = new Set<number>();
  readonly trace: any[] = [];
  constructor(
    readonly deck: { main: number[]; extra: number[] },
    readonly profile = 0,
  ) { this.deck=artworkDeck(deck); }
  status() {
    return { program: 'labrynth', stage: 'development', profile: this.profile, trace: this.trace };
  }
  answer(state: any, messages: any[]): { answer: any; reason: string } | undefined {
    state=artworkView(state);messages=artworkMessages(messages);
    const p = state.prompt;
    if (p?.retry || p?.opcode === 1) throw new Error('LabrynthPilot: native retry');
    if (this.cursor === 0) this.eventTurn = state.turn - messages.filter(m => m.opcode === 40).length;
    for (const m of messages.slice(this.cursor)) {
      const b = Uint8Array.from(m.raw.match(/../g) ?? [], (x: string) => parseInt(x, 16));
      const v = new DataView(b.buffer);
      const address = (offset: number) => `${b[offset]}:${b[offset+1]}:${b[offset+2]}`;
      if (m.opcode === 93 && b.length === 9)
        this.equips.set(address(1), { controller:b[5], location:b[6], sequence:b[7] });
      if (m.opcode === 95 && b.length === 5) this.equips.delete(address(1));
      if (m.opcode === 50 && b.length >= 13) {
        for (const [key,target] of this.equips)
          if (key === address(5) || `${target.controller}:${target.location}:${target.sequence}` === address(5))
            this.equips.delete(key);
      }
      if (m.opcode === 32) this.backJackTopTrap = undefined;
      if ([36, 55, 161, 162].includes(m.opcode)) this.publicMonsterMemory.clear();
      if (m.opcode === 50 && b.length >= 13) {
        const movedCode = v.getUint32(1, true) & 0x7fffffff;
        if (
          ((b[5] === 0 && b[6] === 1) || (b[9] === 0 && b[10] === 1)) &&
          !(b[6] === 1 && b[10] === 1 && this.resolving !== undefined &&
            this.chains.get(this.resolving)?.code === C.backJack)
        ) this.backJackTopTrap = undefined;
        if (b[10] === 32 && b[12] & 5 && this.resolving !== undefined) {
          const source = this.chains.get(this.resolving);
          if (source && !source.disabled)
            this.namedNegation.observeBanish(source.code, movedCode, b[6], this.eventTurn);
        }
        if (b[5] === 1 && b[6] === 8 && (b[9] !== 1 || b[10] !== 8) && movedCode === 6798031)
          this.revealedEffects.delete(6798031);
        if (b[5] === 1 && b[6] === 4) this.publicMonsterMemory.delete(b[7]);
        if (b[9] === 1 && b[10] === 4) this.publicMonsterMemory.delete(b[11]);
        if (b[5] === 0 && b[6] === 4) {
          for (const e of this.chains.values()) {
            e.targets = e.targets?.filter(t => t.controller !== 0 || t.location !== 4 || t.sequence !== b[7]);
          }
        }
        const movedNewMuckraker = b[5] === 0 && b[6] === 4 && this.newMuckrakers.delete(b[7]);
        if (
          b[9] === 0 &&
          b[10] === 4 &&
          (movedNewMuckraker || (b[5] === 0 && b[6] === 64 && movedCode === C.muckraker))
        )
          this.newMuckrakers.add(b[11]);
      }
      if (m.opcode === 40) {
        this.eventTurn++;
        this.turnSeat=b[1];
        this.eventPhase=undefined;
        this.used.clear();
        this.revealedEffects.clear();
        this.normal = false;
        this.opponentNormalUsed = false;
        this.enemyTaxes.clear();
        this.welcomeSummons=0;
        this.noDirect=false;
        this.attackDefender=undefined;
        this.attacker=undefined;
        this.attacked.clear();
        this.damageHalved = false;
        this.drawLocked = false;
        this.pendingSummon = undefined;
        this.lastSummon = undefined;
        this.lovelyDestroyed = false;
        this.blockedColumns.clear();
        this.preferClockTrapSet = false;
        this.newMuckrakers.clear();
      }
      if(m.opcode===41&&b.length>=3)this.eventPhase=v.getUint16(1,true);
      if (m.opcode === 110 && b.length >= 9) {
        // The mirror harness projects the turn but leaves the ATTACK packet raw.
        // Its attacker is always the turn player, so this also accepts projected packets.
        const turnPlayer = this.turnSeat ?? state.turnPlayer;
        const defender = b[5] ^ b[1] ^ turnPlayer;
        this.attackDefender = defender === 0 && b[6] === 4
          ? { controller: defender, location: b[6], sequence: b[7] } : undefined;
      }
      if(m.opcode===114)this.attackDefender=undefined;
      if (m.opcode === 2 && b.length >= 7 && b[1] === 3) this.hint = v.getUint32(3, true);
      if (m.opcode === 2 && b.length === 7 && b[1] === 11 && this.resolving !== undefined) {
        const link = this.chains.get(this.resolving);
        if (link?.code === C.imperm && !link.disabled && link.location === 8 && link.sequence < 5 &&
            v.getUint32(3, true) === 1 << (link.sequence + 8))
          this.blockedColumns.add(link.owner === 0 ? link.sequence : 4 - link.sequence);
      }
      if (m.opcode === 2 && b.length >= 7 && b[1] === 10) this.revealedEffects.add(v.getUint32(3, true));
      if (m.opcode === 70 && b.length >= 17)
        this.chains.set(b[16], {
          code: v.getUint32(1, true) & 0x7fffffff,
          owner: b[9],
          location: b[6],
          sequence: b[7],
          description: v.getUint32(12, true),
        });
      if ((m.opcode === 60 || m.opcode === 62) && b.length >= 9) {
        this.lastSummon = { code: v.getUint32(1, true) & 0x7fffffff, controller: b[5], location: 4, sequence: b[7], position: b[8] };
        this.pendingSummon = b[5] === 1 ? this.lastSummon : undefined;
        if (m.opcode === 60 && b[5] === 1) this.opponentNormalUsed = true;
      }
      if (m.opcode === 61 || m.opcode === 63) this.pendingSummon = undefined;
      if (
        m.opcode === 70 &&
        b.length >= 17 &&
        (v.getUint32(1, true) & 0x7fffffff) === C.lovely &&
        b[9] === 0 &&
        v.getUint32(12, true) === C.lovely * 16 + 1
      )
        this.lovelyDestroyed = true;
      if (m.opcode === 83 && this.resolving === undefined) {
        if (b.length < 2 || b.length !== 2 + b[1] * 4) throw new Error('LabrynthPilot: malformed target group');
        const e = [...this.chains.values()].at(-1);
        if (e) {
          e.targets ??= [];
          for (let i = 2; i + 3 < b.length; i += 4) {
            const target = { controller: b[i], location: b[i + 1], sequence: b[i + 2] };
            if (!e.targets.some(t => t.controller === target.controller && t.location === target.location &&
                t.sequence === target.sequence)) e.targets.push(target);
          }
        }
      }
      if (m.opcode === 72 && b.length >= 2) this.resolving = b[1];
      if ([75, 76].includes(m.opcode) && b.length >= 2) {
        const e = this.chains.get(b[1]);
        if (e) e.disabled = true;
      }
      if (m.opcode === 73) {
        const e = this.chains.get(b[1]);
        if(e?.owner===1&&!e.disabled&&isDrawTax(e.code))this.enemyTaxes.set(e.code, (this.enemyTaxes.get(e.code) ?? 0) + 1);
        if (e?.code === 94145021 && !e.disabled) this.drawLocked = true;
        if (e?.code === C.impulse && e.owner === 0 && !e.disabled && (this.handImpulse || e.location === 2))
          this.lightLocked = true;
        if (e?.owner === 0 && !e.disabled) {
          this.used.add('resolved:'+e.code);
          const turn=this.eventTurn||state.turn;
          const seat=this.turnSeat??state.turnPlayer;
          if(e.code===C.welcome&&e.location===8)this.welcomeLockThrough=turn+1;
          if(e.location===8&&[C.big,C.welcome].includes(e.code)||e.code===C.rollback&&[C.big,C.welcome].includes(this.copied))
            this.welcomeSummons++;
          if(e.code===C.muckraker&&e.location===4&&e.description!==96)this.muckrakerLockTurn=turn;
          if(e.code===C.sp&&e.description!==C.sp*16+1)this.noDirect=true;
          if(e.code===VARIANT.prosperity)this.damageHalved=true;
          if(isRunickQuickPlay(e.code)&&[2,8].includes(e.location)) {
            const phase=this.eventPhase??state.phase;
            this.skippedBattleTurn=turn+(seat===1?1:phase>4||turn===1?2:0);
          }
          if (e.code === C.clock && e.location === 2) this.preferClockTrapSet = true;
          if (e.location === 8 && traps.has(e.code)) this.preferClockTrapSet = false;
        }
        if (e) e.resolved = true;
        this.resolving = undefined;
      }
      if (m.opcode === 74) {
        this.chains.clear();
        this.namedProtectionTarget = undefined;
        this.resolving = undefined;
        this.active = 0;
        this.activeDescription = undefined;
        this.handImpulse = false;
        this.fiendsmithFusion = 0;
        this.pendingSummon = undefined;
        this.copied = 0;
        this.ariasDarumaPlanned = false;
        this.barrierDeclaration = undefined;
        this.trickTarget = undefined;
      }
    }
    this.cursor = messages.length;
    if (!p || p.player !== undefined && p.player !== 0) return;
    if (typeof p.hint === 'number') this.hint = p.hint;
    const deckCount = state.counts?.[0]?.[1];
    if (this.backJackTopTrap && this.backJackTopTrap.deckCount !== deckCount)
      this.backJackTopTrap = undefined;
    const cards: Card[] = state.cards ?? [];
    const own = cards.filter(c => c.controller === 0);
    const hand = own.filter(c => c.location === 2),
      field = own.filter(c => c.location === 4),
      grave = own.filter(c => c.location === 16);
    const enemy = cards.filter(c => c.controller === 1),
      ef = enemy.filter(c => c.location === 4),
      face = ef.filter(c => (c.position ?? 0) & 5);
    for (const c of face)
      if (c.code)
        this.publicMonsterMemory.set(c.sequence, {
          code: c.code,
          attack: c.baseAttack ?? c.attack,
          defense: c.baseDefense ?? c.defense,
        });
    const has = (code: number, loc?: number) => own.some(c => c.code === code && (!loc || c.location === loc));
    const ownFace = field.filter(c => (c.position ?? 0) & 5);
    const opposingLinks = face.filter(c => (c.type ?? 0) & 0x4000000);
    const protectsEngine = ownFace.some(c => [C.lovely, C.lady].includes(c.code));
    const costlyDaruma =
      protectsEngine &&
      ownFace.length >= face.length + 2 &&
      !opposingLinks.some(c => [67680512, 93084621].includes(c.code));
    const darumaLinks = !costlyDaruma && opposingLinks.length > ownFace.filter(c => (c.type ?? 0) & 0x4000000).length;
    const defensePower = Math.max(0, ...field.map(c => ((c.position ?? 0) & 12 ? (c.defense ?? 0) : (c.attack ?? 0))));
    const enemyCanPush = face.some(
      c => (c.position ?? 0) & 1 && (c.attack ?? 0) >= defensePower && (c.attack ?? 0) > 0,
    );
    const darumaBattle = state.phase === 8 && enemyCanPush;
    const darumaCopyReady =
      (darumaLinks || darumaBattle) && [...ownFace, ...face].some(x => !((x.type ?? 0) & (0x4000000 | 0x4000)));
    const firstTurnLinkStop =
      state.turn === 1 &&
      state.phase === 4 &&
      darumaLinks &&
      opposingLinks.some(c => !((c.status ?? 0) & 1) && publicFieldRemovalValue(c, undefined, { cards }) >= 92);
    const ariasDaruma =
      state.turnPlayer === 1 &&
      (firstTurnLinkStop || (state.phase === 4 &&
        (publicSynchroMaterialPair(face) || face.filter(publicRankFourMaterial).length >= 2)) ||
        (state.turn > 1 &&
          enemyCanPush &&
          (state.phase === 8 ||
            this.ariasDarumaPlanned ||
            (state.phase === 4 && p.opcode === 16 && p.timing?.some((timing: number) => timing & TIMING_MAIN_END))))) &&
      has(C.daruma, 2) &&
      !has(C.daruma, 8) &&
      own.filter(c => c.location === 8 && c.sequence < 5).length < 5 &&
      face.length >= 2 &&
      face.length > field.length &&
      face.some(c => !((c.type ?? 0) & (0x4000000 | 0x4000))) &&
      !protectsEngine;
    const used = (code: number, loc = 4) => this.used.has(`${code}:${loc}`);
    const summonTrapUnused = (code: number) =>
      (code === C.big && !used(C.big, 8) && !used(C.big, 16)) || (code === C.welcome && !used(C.welcome, 8));
    const drawCost = (location: number, normalSummon = false) => {
      if (this.drawLocked) return 0;
      const tax = location === 2 ? DRAW_HAND_TRAPS.purulia :
        location === 16 || location === 32 ? DRAW_HAND_TRAPS.nyalus :
        location === 1 || location === 64 ? DRAW_HAND_TRAPS.fuwalos : undefined;
      return (normalSummon ? 0 : this.enemyTaxes.get(C.maxx) ?? 0) + (tax === undefined ? 0 : this.enemyTaxes.get(tax) ?? 0);
    };
    const taxed = (location: number) => drawCost(location) > 0;
    const readyHandTrap = hand.some(c => summonTrapUnused(c.code));
    // Preserve both names for the next turn, when one trap can draw out Ash
    // and the other can resolve without giving the opponent more draws.
    const stagedWelcomePair =
      taxed(1) &&
      state.turn === 1 &&
      state.turnPlayer === 0 &&
      ownFace.length > 0 &&
      (has(C.big, 8) || has(C.big, 2)) &&
      (has(C.welcome, 8) || has(C.welcome, 2));
    const clockSetWindow =
      this.preferClockTrapSet &&
      ownFace.some(c =>
        [C.lady, C.lovely, C.arias, C.arianna, C.ariane, C.clock, C.stovie, C.chandra].includes(c.code),
      );
    const ariasStarter =
      state.turnPlayer === 1 &&
      !used(C.arianna) &&
      has(C.arianna, 2) &&
      !has(C.arianna, 4) &&
      !readyHandTrap &&
      (state.phase === 512 ||
        (hand.some(c => [C.stovie, C.chandra].includes(c.code)) &&
          has(C.clock, 1) &&
          !used(C.clock, 2) &&
          hand.length >= 3));
    const highFiend = ownFace.some(c => (c.level ?? 0) >= 8 && ((c.race ?? 0) & 8));
    const returnValue = (c: Card, targeted: boolean, proactive = false) =>
      publicFieldRemovalValue(c, undefined, {
        mode: 'return',
        targeted,
        proactive,
        cards,
        revealedEffects: this.revealedEffects,
      });
    const extraMonsterTypes = 0x40 | 0x2000 | 0x800000 | 0x4000000;
    const publicReturnThreat =
      state.phase >= 4 &&
      ((state.turnPlayer === 0 && state.phase === 4 && publicMonsterEffectTax(cards, this.revealedEffects) > 0) ||
        face.some(
          c =>
            (c.type ?? 0) & extraMonsterTypes &&
            !((c.status ?? 0) & 1) &&
            returnValue(c, true, state.turnPlayer === 0 && state.phase === 4) >= 92,
        ));
    const enemyBoss = ef.some(c =>
      [C.lovely, C.lady, 67680512, 93084621, 29479265, 22850702, 93039339].includes(
        c.code || this.publicMonsterMemory.get(c.sequence)?.code || 0,
      ),
    );
    const recycleArianna =
      state.turnPlayer === 0 &&
      [4, 256].includes(state.phase) &&
      !this.normal &&
      !used(C.arianna) &&
      !has(C.arianna, 2) &&
      field.some(c => c.code === C.arianna && (c.position ?? 0) & 5) &&
      (!highFiend || !(enemyBoss || publicReturnThreat));
    const chain = [...this.chains.values()];
    const last = chain.at(-1);
    // Rollback remains usable from the grave even if the opponent answers the
    // furniture. Once the opponent commits an Extra Deck effect, set up Big
    // Welcome before an established board can shut off the furniture.
    const openingFurniture =
      state.turn === 1 &&
      state.turnPlayer === 1 &&
      state.phase === 4 &&
      has(C.rollback, 2) &&
      has(C.big, 1) &&
      !has(C.big, 2) &&
      !has(C.big, 8) &&
      !has(C.welcome, 2) &&
      !has(C.welcome, 8) &&
      last?.owner === 1 &&
      last.location === 4 &&
      !last.disabled &&
      !last.resolved &&
      face.some(c => c.code === last.code && c.sequence === last.sequence && (c.type ?? 0) & extraMonsterTypes) &&
      !publicMonsterEffectTax(cards, this.revealedEffects);
    const clockHandTrapLine =
      readyHandTrap &&
      (clockSetWindow ||
        chain.some(e => e.owner === 0 && e.code === C.clock && e.location === 2 && !e.disabled && !e.resolved) ||
        (p.opcode === 11 &&
          p.choices?.some((o: any) => o.label === '发动' && o.card?.code === C.clock && o.card.location === 2)));
    const ownWelcomePending = chain.some(
      e => e.owner === 0 && e.location === 8 && [C.big, C.welcome].includes(e.code) && !e.disabled && !e.resolved,
    );
    const rollbackSummonAddsValue = (code: number) =>
      [C.big, C.welcome].includes(code) &&
      !chain.some((e, i) => {
        if (e.code !== code || e.owner !== 0 || e.location !== 8 || e.disabled || e.resolved) return false;
        const response = chain[i + 1];
        return !(response?.code === C.ash && response.owner === 1 && !response.disabled && !response.resolved);
      });
    const shouldStopMaxx = () => {
      const summonPending = [...this.chains.values()].some(
        e =>
          e.owner === 0 &&
          !e.disabled &&
          !e.resolved &&
          (([C.big, C.welcome].includes(e.code) && e.location === 8) ||
            ([C.lady, C.sharvara].includes(e.code) && e.location === 2) ||
            ([C.clock, C.stovie, C.arias].includes(e.code) && e.location === 16) ||
            [C.ariane, C.arias, C.rollback, 24269961, 71607202].includes(e.code)),
      );
      if (summonPending) return true;
      if (field.filter(c => c.sequence < 5).length >= 5) return false;
      const welcomeReady = has(C.welcome, 8) && !used(C.welcome, 8);
      const bigReady = has(C.big, 8) && !used(C.big, 8) && !used(C.big, 16);
      if (welcomeReady || bigReady || ariasStarter) return true;
      if ((has(C.arias, 2) || has(C.arias, 4)) && (readyHandTrap || has(C.lovely, 2))) return true;
      const clockReady = has(C.clock, 2) && !used(C.clock, 2);
      const furnitureReady =
        hand.length >= 3 &&
        hand.some(c => [C.stovie, C.chandra].includes(c.code)) &&
        (has(C.big, 1) || has(C.welcome, 1));
      return (clockReady && (readyHandTrap || furnitureReady)) || (has(C.lady, 2) && field.length > 0);
    };
    const earlyHandRip =
      state.turnPlayer === 1 &&
      state.phase <= 2 &&
      !this.lovelyDestroyed &&
      field.some(c => c.code === C.lovely && (c.position ?? 0) & 5 && !((c.status ?? 0) & 1)) &&
      field.some(
        c =>
          (c.position ?? 0) & 5 &&
          ([C.arianna, C.arias, C.stovie, C.chandra, C.clock].includes(c.code) ||
            (c.code === C.lady && !used(C.lady, 2))),
      ) &&
      !enemyBoss;
    const pendingFusion = (e: (typeof chain)[number]) =>
      !e.resolved &&
      publicEffectFusionSummons({
        card: e.code,
        description: e.description,
        location: e.location,
        disabled: e.disabled,
      });
    const fusionCoveredByAsh = (i: number) => {
      const answer = chain[i + 1];
      if (answer?.code !== C.ash || answer.owner !== 0 || answer.disabled || answer.resolved) return false;
      return !chain
        .slice(i + 2)
        .some(
          e =>
            e.code === 24224830 &&
            e.owner === 1 &&
            !e.disabled &&
            !e.resolved &&
            e.targets?.some(
              t =>
                t.controller === 0 &&
                t.location === 16 &&
                grave.some(c => c.code === C.ash && c.sequence === t.sequence),
            ),
        );
    };
    const ownFusionPending = chain.some(e => e.owner === 0 && pendingFusion(e));
    const fusionWindow =
      !ownFusionPending && chain.some((e, i) => e.owner === 1 && pendingFusion(e) && !fusionCoveredByAsh(i));
    const enemyChains = chain.filter(e => e.owner === 1 && !e.disabled && !e.resolved);
    const pendingEnemyEffects = enemyChains.map((e, index) => ({
      ...e,
      card: e.code,
      effect: e.description - e.code * 16,
      key: String(index),
    }));
    const utilityFrame: UtilityFrame = {
      cards, used:this.used, turnPlayer:state.turnPlayer, phase:state.phase, turn:state.turn, lp:state.lp??[8000,8000],
      chains: chain.filter(e=>!e.resolved).map((e,index)=>({
        ...e, card:e.code, effect:e.description>=e.code*16&&e.description<e.code*16+16?e.description-e.code*16:0,
        key:String(index),
      })),
    };
    const sharedUtilities = [11,12,16].includes(p.opcode)
      ? utilityPlans(utilityFrame,{ drawLocked:this.drawLocked, graveDependent:true, allowExtenders:false }).filter(x=>!x.selectors.length)
      : [];
    const ladyCanFollow=p.opcode===16&&p.choices?.some((o:any)=>
      o.label==='连锁发动'&&o.card?.code===C.lady&&o.card.location===2);
    const effectsToProtect=ladyCanFollow?WELCOME_EFFECTS_WITH_LADY:WELCOME_EFFECTS;
    const fiendsmith = this.deck.extra.includes(FIENDSMITH.requiem)
      ? fiendsmithPolicy(own,state.turnPlayer,this.lightLocked,this.drawLocked,false,PROTECTED_BODIES,
          enemy,utilityFrame.chains)
      : undefined;
    const preserveLightRoute=!!fiendsmith&&!this.lightLocked&&hand.some(x=>
      [FIENDSMITH.engraver,FIENDSMITH.tract,FIENDSMITH.lurrie,FIENDSMITH.lacrima].some(id=>x.code===id));
    const destroyValue = (c: Card, targeted: boolean) =>
      publicFieldRemovalValue(c, undefined, {
        mode: 'destroy',
        targeted,
        cards,
        chains: pendingEnemyEffects,
        revealedEffects: this.revealedEffects,
      });
    const sendValue = (c: Card) => {
      const context = {
        mode: 'send', targeted: true, cards, chains: pendingEnemyEffects, revealedEffects: this.revealedEffects,
      } as const;
      // Break the pair early when a Rank 4 wipe could undo an established
      // monster engine. A thin board can save the trap for the finished Xyz.
      const materialValue = state.turnPlayer === 1 && state.phase === 4 && !last && ownFace.length >= 2
        ? publicXyzMaterialRemovalValue(c, context) : 0;
      const removalValue = publicFieldRemovalValue(c, undefined, context);
      const value = materialValue ? Math.max(materialValue, removalValue) : removalValue;
      if (value <= 0) return value;
      return darumaBattle && state.turnPlayer === 1 && c.location === 4 && (c.position ?? 0) & 1
        ? Math.max(value, (c.attack ?? 0) >= defensePower ? 92 + (c.attack ?? 0) / 1000 : value)
        : value;
    };
    const equationPayment = (pool: Card[], selected: Card[] = [], extraFieldCards = 0) => {
      const total = (state.counts ?? []).reduce(
        (sum: number, player: Record<number, number>) => sum + (player[2] ?? 0) + (player[4] ?? 0) + (player[8] ?? 0), extraFieldCards,
      );
      const ranks = pool.filter(c => (c.type ?? 0) & XYZ);
      const fusions = pool.filter(c => (c.type ?? 0) & FUSION);
      const banished = own.filter(c => c.location === 32 && (c.position ?? 0) & 5);
      const levels = new Set(face.map(equationNumber).filter(n => n > 0));
      for (const [i, first] of ranks.entries()) {
        const rank = equationNumber(first);
        const second = ranks.slice(i + 1).find(c =>
          equationNumber(c) === rank && selected.filter(x => (x.type ?? 0) & XYZ)
            .every(x => sameSlot(x, first) || sameSlot(x, c)),
        );
        if (!rank || !second) continue;
        for (const fusion of fusions) {
          const payment = [first, second, fusion];
          if (2 * rank + equationNumber(fusion) !== total || !selected.every(x => payment.some(c => sameSlot(x, c))))
            continue;
          const returns = [...banished, first, fusion];
          if (returns.some(x => (x.type ?? 0) & XYZ && returns.some(y =>
            (y.type ?? 0) & FUSION && levels.has(equationNumber(x) + equationNumber(y)),
          ))) return payment;
        }
      }
      return undefined;
    };
    const equationReady = () => {
      const opposingBoard = enemy.filter(c => c.location === 4 || c.location === 8);
      const worthClearing = opposingBoard.length >= 2 ||
        face.some(c => publicFieldRemovalValue(c, undefined, { cards }) >= 92);
      return worthClearing && Boolean(equationPayment(own.filter(c => c.location === 64)));
    };
    const tutorPriority = (code: number) => {
      if (!summonTrapUnused(code) || has(code, 2) || has(code, 8)) return 0;
      return code === C.big ? 180 : 150;
    };
    const canTutorWelcome = (copies: number) =>
      [C.big, C.welcome].some(code => tutorPriority(code) > 0 && own.filter(c => c.code === code && c.location === 1).length >= copies);
    const virusTributeReady = field.some(c => ((c.attribute ?? 0) & 32) && (c.attack ?? 0) >= 2500);
    const reserveTrickSlot = (has(C.trick, 2) || has(C.trick, 8)) &&
      !own.some(c => [2, 8].includes(c.location) && summonTrapUnused(c.code)) && canTutorWelcome(2);
    const graveTrapCount = grave.filter(c => (c.type ?? 0) & 4).length;
    const incomingAttack = face.reduce((sum, c) => {
      if (!((c.position ?? 0) & 1)) return sum;
      const power = c.attack ?? 0;
      // Chaos MAX can take lethal through a small defense-position body.
      const piercing = Math.max(0, ...field.filter(x => (x.position ?? 0) & 12).map(x => labrynthBattleDamage(c, x)));
      return sum + Math.max(power, piercing);
    }, 0);
    const ownAttack = ownFace.reduce((sum, c) => sum + ((c.position ?? 0) & 1 ? (c.attack ?? 0) : 0), 0);
    const ownLp = state.lp?.[0] ?? 8000;
    const opponentLp = state.lp?.[1] ?? 8000;
    const soulLethal =
      state.turnPlayer === 0 && state.turn > 1 && state.phase === 4 && !ef.length &&
      ownAttack < opponentLp && ownAttack + 4000 >= opponentLp;
    const soulDefense =
      state.turnPlayer === 1 && state.phase === 8 && !field.length &&
      incomingAttack >= Math.min(ownLp, Math.max(2400, ownLp / 2));
    const fusionType = { mask: 0x40, label: 1056 };
    const synchroType = { mask: 0x2000, label: 1063 };
    const xyzType = { mask: 0x800000, label: 1073 };
    const ownLiveType = (t: { mask: number }) =>
      field.some(c => (c.type ?? 0) & t.mask && !((c.status ?? 0) & 1));
    const materialWindow = state.turnPlayer === 1 && state.phase === 4 && !last
      ? publicSynchroMaterialPair(face) && !ownLiveType(synchroType) ? synchroType :
        face.filter(publicRankFourMaterial).length >= 2 && !ownLiveType(xyzType) ? xyzType : undefined
      : undefined;
    const barrierType = fusionWindow
      ? fusionType
      : materialWindow ?? [fusionType, synchroType, xyzType].find(
          t =>
            face.some(
              c =>
                (c.type ?? 0) & t.mask &&
                !((c.status ?? 0) & 1) &&
                (t !== fusionType ||
                  (!ownFusionPending &&
                    enemyChains.some(e => e.location === 4 && e.sequence === c.sequence && e.code === c.code))),
            ) && !ownLiveType(t),
        );
    const breakingBoard = state.turnPlayer === 0 && !last && (
      !this.normal && (has(C.arianna, 2) || has(C.ariane, 2) || has(VARIANT.soul, 2)) ||
      own.some(c => c.location === 8 && summonTrapUnused(c.code))
    );
    const proactiveNegation = (c: Card) => {
      const value = publicNegationTargetValue(c, { cards });
      return value >= (breakingBoard ? 95 : 105) || [C.lovely, C.lady].includes(c.code) ? value : 0;
    };
    const boardNegateIndex = chain.findLastIndex(
      e =>
        e.owner === 1 &&
        !e.resolved &&
        publicEffectNegatesFaceupBoard({
          card: e.code,
          location: e.location,
          description: e.description,
          disabled: e.disabled,
        }),
    );
    const fieldSpellRecovery = own.some(c => [2, 16].includes(c.location) && ((c.race ?? 0) & 8)) &&
      own.some(c => [2, 8].includes(c.location) && c.type === 4 && ![C.big, C.welcome].includes(c.code));
    const threatened = (c: Card) =>
      enemyChains.some(
        e =>
          e.targets?.some(t => t.controller === 0 && t.location === c.location && t.sequence === c.sequence) &&
          ([C.imperm, 22850702].includes(e.code) ||
            publicEffectThreatensFieldTarget({ card: e.code, location: e.location, description: e.description })),
      ) ||
      ((c.code === C.arianna || c.code === C.lovely) &&
        ownFace.some(x => x.code === c.code && x.sequence === c.sequence) &&
        chain.some(
          (e, i) =>
            i < boardNegateIndex &&
            e.owner === 0 &&
            !e.resolved &&
            !e.disabled &&
            e.location === 4 &&
            e.sequence === c.sequence &&
            e.code === c.code &&
            e.description === c.code * 16,
        ));
    const rescue = field.some(threatened);
    const bigGraveRescue = ownFace.some(c => Boolean((c.race ?? 0) & 8) && threatened(c));
    const urgent = enemyCanPush && incomingAttack >= ownLp || rescue;
    const bigWelcomeCandidate = (c: Card) =>
      c.controller === 0 && [1, 2, 16].includes(c.location) &&
      ([C.lovely, C.lady, C.arianna, C.ariane, C.arias].includes(c.code) || c.code === C.archfiend);
    const reserveDraws = protectsEngine && !urgent;
    const copySummonWorth = (code: number) => rollbackSummonAddsValue(code) &&
      (!reserveDraws || (code === C.big
        ? own.some(c => bigWelcomeCandidate(c) && !taxed(c.location))
        : !taxed(1)));
    const backJackInDecklist = this.deck.main.includes(C.backJack);
    const backJackLinkReady = backJackInDecklist && !taxed(64) && has(C.anima, 64) &&
      own.some(c => c.location === 1 && c.type === 4) &&
      !hand.some(c => [C.stovie, C.chandra].includes(c.code)) &&
      !used(C.backJack, 16);
    const banishValue = (c: Card) => c.location === 16
      ? publicGraveRemovalValue(c, { chains: pendingEnemyEffects })
      : publicFieldRemovalValue(c, this.used, {
        mode: 'banish', targeted: true, cards, chains: pendingEnemyEffects, revealedEffects: this.revealedEffects,
      });
    const darkRevival = enemy.filter(c => c.location === 16 && ((c.attribute ?? 0) & 32) &&
      ((c.attack ?? 0) >= 1800 || publicGraveRemovalValue(c, { chains: pendingEnemyEffects }) >= 95));
    const spareBarrier = own.filter(c => c.code === C.barrier && [2, 8].includes(c.location)).length > 1;
    const hasWelcomeFollowup = [C.big, C.welcome].some(code => summonTrapUnused(code) && (has(code, 2) || has(code, 8)));
    const fiendsOnly=this.muckrakerLockTurn===state.turn;
    const fiendExtraOnly=fiendsOnly||this.welcomeLockThrough>=state.turn;
    const battleDamage = (damage: number) => this.damageHalved ? Math.floor(damage / 2) : damage;
    const directDamage=ownFace.reduce((n,c)=>n+(((c.position??0)&1)&&!this.attacked.has(c.sequence)?battleDamage(c.attack??0):0),0);
    const graveWelcomeClears=has(C.big,16)&&!used(C.big,16)&&!used(C.big,8)&&highFiend&&
      ef.length===1&&face.includes(ef[0])&&publicMonsterTargetable(ef[0],{cards})&&returnValue(ef[0],true)>40;
    const lethalAfterBounce=graveWelcomeClears&&!this.noDirect&&directDamage>=(state.lp?.[1]??8000)&&
      state.turnPlayer===0&&state.turn>1&&state.phase===4&&this.skippedBattleTurn!==state.turn;
    const battleCards = cards.map(c => ({
      ...c,
      equippedTo: this.equips.get(`${c.controller}:${c.location}:${c.sequence}`),
    }));
    const variant = labrynthVariantPolicy({ ...utilityFrame, cards: battleCards }, {
      ...this.deck, normalUsed: this.normal, taxed, drawLocked: this.drawLocked,
      fiendsOnly, fiendExtraOnly, graveWelcomeClears, noDirect:this.noDirect, attacked:this.attacked,
      skipBattleTurn:this.skippedBattleTurn, damageHalved:this.damageHalved,
      incomingAttack, battleThreat: !ownFace.length && state.turnPlayer === 1 && state.phase >= 8 && state.phase <= 128 &&
        incomingAttack >= (state.lp?.[0] ?? 8000),
    }, C);
    const readyTrickTarget = (code: number) => !used(code, 8) && !has(code, 8) &&
      own.filter(c => c.location === 1 && c.code === code).length >= 2;
    const earlyDaruma = materialWindow && face.some(c => (c.type ?? 0) & 0x20) && !has(C.barrier, 8);
    const tacticalTrick = state.turnPlayer === 1 && state.phase >= 4 && state.phase < 256 && last?.owner !== 0
      ? (darumaCopyReady || earlyDaruma) && readyTrickTarget(C.daruma) ? C.daruma :
        barrierType && !fusionWindow && readyTrickTarget(C.barrier) ? C.barrier :
        enemyCanPush && incomingAttack >= Math.min(ownLp, 4500) && readyTrickTarget(CONTROL_TRAPS.storming)
          ? CONTROL_TRAPS.storming :
        incomingAttack >= ownLp && enemyCanPush && readyTrickTarget(VARIANT.punishment) &&
          (variant.activation({ code: VARIANT.punishment, controller: 0, location: 8 }) ?? 0) > 0 ? VARIANT.punishment : undefined
      : undefined;
    const raw = this.resolving === undefined ? this.active : this.chains.get(this.resolving)?.code;
    const context = raw === C.rollback && this.copied ? this.copied : raw;
    const emit = (answer: any, reason: string) => {
      this.trace.push({
        turn: state.turn,
        turnPlayer: state.turnPlayer,
        lp: state.lp,
        phase: state.phase,
        opcode: p.opcode,
        source: context,
        hint: this.hint,
        hand: hand.map(c => c.code),
        field: field.map(c => c.code),
        grave: grave.map(c => c.code),
        enemy,
        candidates: p.cards ?? p.choices,
        answer,
        reason,
      });
      return { answer, reason };
    };
    const choose = (o: any, reason: string) => {
      this.active = o.card.code;
      this.activeDescription = choiceDescription(o);
      this.namedProtectionTarget = namedStarterProtection(o.card, utilityFrame, STARTER_EFFECTS);
      if (o.label === '通常召唤') this.normal = true;
      if (o.label === '覆盖魔法／陷阱' && clockSetWindow && summonTrapUnused(o.card.code))
        this.preferClockTrapSet = false;
      if (!o.label || ['发动', '连锁发动'].includes(o.label)) {
        this.used.add(`${o.card.code}:${o.card.location}`);
        if (o.card.code === C.rollback) this.copied = 0;
        if (o.card.code === C.trick) this.trickTarget = tacticalTrick;
        if (o.card.code===C.impulse&&o.card.location===2) this.handImpulse = true;
        if (o.card.code === C.arias && o.card.location !== 16) this.ariasDarumaPlanned = !!ariasDaruma;
        if (o.card.code === C.barrier) this.barrierDeclaration = barrierType?.label;
      }
      return emit({ value: o.value }, reason);
    };
    const trapValue = (code: number) =>
      code === C.big
        ? used(C.big, 8) || used(C.big, 16)
          ? 60
          : 120
        : code === C.welcome
          ? used(C.welcome, 8)
            ? 50
            : 100
          : code === C.imperm
            ? 60
            : code === C.daruma
              ? 50
              : code === C.rollback
                ? 30
                : Math.max(10, variant.copyScore(code) * 0.57);
    const servant = context === C.arianna || context === C.ariane;
    const servantSetScore = (c: Card) => {
      const normalTrap = c.type === 4 || (c.type === undefined && traps.has(c.code));
      const unused = !used(c.code, 8) && (c.code !== C.big || !used(C.big, 16));
      return (normalTrap && clockSetWindow && unused ? 300 : 0) +
        (normalTrap ? trapValue(c.code) : (c.type ?? 0) & 4 ? 20 : 0);
    };
    const visibleOpponentMonster = (c: Card) =>
      c.controller === 1 && c.location === 4 ? face.find(x => x.sequence === c.sequence) : undefined;
    const threat = (c: Card) => {
      const publicCard = visibleOpponentMonster(c);
      const code =
        c.code ||
        publicCard?.code ||
        (c.controller === 1 && c.location === 4 ? this.publicMonsterMemory.get(c.sequence)?.code : 0);
      return code === C.lovely
        ? 180
        : code === C.lady
          ? 150
          : code === C.arianna
            ? 120
            : c.location === 8
              ? 85
              : 50 + (c.attack ?? publicCard?.attack ?? 0) / 100;
    };
    const incomingEffect=this.resolving===undefined?utilityFrame.chains.findLast(e=>!e.disabled):
      utilityFrame.chains.find(e=>e.card===this.chains.get(this.resolving!)?.code&&
        e.owner===this.chains.get(this.resolving!)?.owner&&!e.disabled);
    const replacementVictims=field.filter(x=>((x.status??0)&0x5000)||
      this.attackDefender?.sequence===x.sequence||
      incomingEffect?.targets?.some(t=>t.controller===0&&t.location===4&&t.sequence===x.sequence));
    const tributeCost=(c:Card)=>PROTECTED_BODIES.has(c.code)?threat(c)+45:
      c.code===C.muckraker?85:c.code===C.arianna||c.code===C.ariane?100:45+(c.attack??0)/100;
    const replacementCost=ownFace.filter(c=>((c.race??0)&8)&&!replacementVictims.includes(c));
    const darkVirusCost=(c:Card)=>{
      const recovery=has(C.muckraker,4)&&hand.length>0||has(C.big,8)&&summonTrapUnused(C.big);
      const bosses=ownFace.filter(x=>PROTECTED_BODIES.has(x.code)&&!((x.status??0)&1));
      const soleInteraction=bosses.length===1&&sameSlot(bosses[0],c)&&!recovery&&!threatened(c);
      return tributeCost(c)-(recovery?55:0)-(bosses.length>=2&&PROTECTED_BODIES.has(c.code)?30:0)+(soleInteraction?90:0);
    };
    const virusScores=[2,4].map(type=>enemy.reduce((value,c)=>{
      if(![8,16].includes(c.location)||!((c.type??0)&type))return value;
      if(c.location===8)return value+(c.code?60+Math.max(0,destroyValue(c,false))/2:0);
      if(type===4&&[C.big,C.welcome,C.rollback].includes(c.code))return value+55;
      if(type===2&&(isRunickQuickPlay(c.code)||c.code===VARIANT.fountain))return value+55;
      return value+13;
    },0));
    const virusMode=virusScores[1]>virusScores[0]?1:0;
    const bestVirusPayment=Math.min(Infinity,...ownFace.filter(c=>((c.attribute??0)&32)&&(c.attack??0)>=2500).map(darkVirusCost));
    const sideAxisBeforeLock=state.turnPlayer===0&&state.phase===4&&
      variant.beforeFiendLock((p.choices ?? []).map((o: any) =>
        o.card ? { ...o, card: { ...o.card, description: choiceDescription(o) } } : o), p.opcode === 16);
    const score = (c: Card): number => {
      c = { ...cards.find(x => x.controller === 0 && x.location === c.location && x.sequence === c.sequence), ...c };
      // A hand activation can still draw a response and open an Arias chain.
      if ((c.status ?? 0) & 1 || (c.location === 16 && this.namedNegation.active(c.code, this.eventTurn))) return -1;
      if (c.location === 8 && this.blockedColumns.has(c.sequence)) return -1;
      if (c.code === C.big && (c.location === 16 ? bigGraveRescue : rescue)) return 240;
      const id = c.code,
        loc = c.location;
      // Summoning above a pending blanket negate exposes the new monster too.
      // The Big Welcome rescue above can still remove an existing target.
      if (boardNegateIndex >= 0 && loc === 8 && [C.big, C.welcome].includes(id)) return -1;
      if (stagedWelcomePair && loc === 8 && (id === C.big || id === C.welcome)) return -1;
      if (taxed(16) && field.some(x => [C.lovely, C.lady].includes(x.code) && (x.position ?? 0) & 5)) {
        if (loc === 16 && field.length >= 2 && [C.stovie, C.arias].includes(id)) return -1;
      }
      if(id===C.darkVirus)return virusScores[virusMode]>=95&&
        virusScores[virusMode]>bestVirusPayment+15?145:-1;
      if(id===C.muckraker){
        if(c.description===96){
          const victimValue=replacementVictims.reduce((n,x)=>n+tributeCost(x),0);
          return replacementCost.some(x=>victimValue>tributeCost(x)+10)?180:-1;
        }
        if(sideAxisBeforeLock&&!urgent)return -1;
        const payload=grave.some(g=>g.code!==id&&((g.race??0)&8)&&(!has(g.code,4)&&
          (PROTECTED_BODIES.has(g.code)||g.code===C.arianna&&!used(g.code)||urgent)));
        return payload&&(!taxed(16)||!protectsEngine||urgent)?116:-1;
      }
      if (!urgent && sideAxisBeforeLock && (id === C.sharvara && loc === 2 || id === VARIANT.punishment))
        return -1;
      if(id===C.welcome&&loc===8&&!urgent&&
        (sideAxisBeforeLock||state.turnPlayer===1&&state.phase===512&&protectsEngine&&variant.synchroPlan))return -1;
      if((isDrawTax(id)||id===DRAW_HAND_TRAPS.droll)&&[256,512].includes(state.phase)&&
        !(isDrawTax(id)&&utilityFrame.chains.some(e=>e.owner===1&&!e.disabled&&publicEffectSpecialSummons(e))))return -1;
      const control = controlTrapScore(c,utilityFrame,PROTECTED_BODIES,effectsToProtect,incomingAttack,this.pendingSummon,this.lastSummon);
      if(control!==undefined)return control;
      const shuffle = graveShuffleScore(c, utilityFrame);
      if (shuffle !== undefined) return shuffle;
      if (namedStarterProtection(c, utilityFrame, STARTER_EFFECTS)) return 215;
      if(sharedUtilities.some(x=>x.card===id&&x.location===loc))return 153;
      const n=(c.description??0)-c.code*16;
      const fiendZones=c.code===FIENDSMITH.requiem?[has(FIENDSMITH.engraver,1)||has(FIENDSMITH.lacrima,1)?1:2]:
        c.code===FIENDSMITH.lurrie||c.code===FIENDSMITH.engraver&&loc===16||c.code===FIENDSMITH.fusionLacrima?[16]:
        c.code===FIENDSMITH.sequence&&n<=0||c.code===FIENDSMITH.tract&&loc===16?[64]:[];
      if(fiendsmith&&fiendZones.some(taxed)&&protectsEngine&&!urgent)return -1;
      const fiendActivation=fiendsmith?.activation(c);
      if(fiendActivation!==undefined)return fiendActivation;
      const variantActivation = variant.activation(c);
      if (variantActivation !== undefined) return variantActivation;
      if (
        state.turnPlayer === 0 &&
        !this.normal &&
        has(C.arianna, 2) &&
        ((id === C.big && loc === 8) || (id === C.arias && loc !== 16))
      )
        return -1;
      if (
        state.turnPlayer === 0 &&
        state.phase < 4 &&
        [C.big, C.welcome, C.rollback, C.stovie, C.chandra, C.clock, C.arias].includes(id) &&
        loc !== 16
      )
        return -1;
      if (
        [C.stovie, C.chandra].includes(id) &&
        loc !== 16 &&
        state.turnPlayer === 0 &&
        !this.normal &&
        has(C.arianna, 2)
      )
        return -1;
      const handTrap=standardHandTrapScore(c,utilityFrame,{
        stopDraw:shouldStopMaxx,protectBoard:protectsEngine,preserveLightRoute,priorityFieldTargets:PROTECTED_BODIES,
        opponentNormalUsed:this.opponentNormalUsed, breakingBoard,
      });
      if(handTrap!==undefined)return handTrap;
      if (id === C.sp) {
        if (c.description !== id * 16 + 1)
          return !variant.battleLethal&&enemy.some(x=>[4,8,16].includes(x.location)&&banishValue(x)>=72)?161:-1;
        const pending = utilityFrame.chains.at(-1);
        return pending?.owner === 1 && !pending.disabled &&
          (rescue&&ownFace.length+face.length>=2 || (assessPublicEffect(pending, utilityFrame).removalStops &&
            face.some(x => x.code === pending.card && x.sequence === pending.sequence && banishValue(x) >= 70))) ? 172 : -1;
      }
      if (id === C.dharc) return loc === 16 || c.description === id * 16 + 1 ? 158 :
        !fiendsOnly&&(!taxed(16)||urgent) && darkRevival.length ? 138 : -1;
      if (id === C.setup) {
        const recycle = own.filter(x => [16, 32].includes(x.location) &&
          [C.big, C.welcome, C.labyrinth].includes(x.code) && (x.location === 16 || ((x.position ?? 0) & 5)));
        return recycle.length >= 2 && !(has(C.big, 1) && has(C.welcome, 1) &&
          !ownFace.some(x => (x.race ?? 0) & 8)) ? 114 : -1;
      }
      if (id === C.archfiend) return loc === 4 ? 157 :
        !has(C.archfiend, 4) && (!taxed(2) || state.turnPlayer === 1 && face.length > field.length) ? 101 : -1;
      if (id === C.backJack && loc === 16)
        return p.opcode === 12 ? 165 : state.turnPlayer === 1 && this.backJackTopTrap ? 116 : -1;
      if (id === C.labyrinth) {
        if (p.opcode === 12 || c.description === id * 16 + 1) return boardNegateIndex < 0 ? 158 : -1;
        return state.turnPlayer === 0 &&
          (fieldSpellRecovery || [C.big, C.welcome].some(code => has(code, 2) || has(code, 8))) ? 150 : -1;
      }
      if (id === C.pot) return 250;
      if (id === C.duality) {
        const liveSummon = p.choices?.some((o: any) =>
          o.label === '发动' && o.card?.location === 8 && summonTrapUnused(o.card.code));
        const starterInHand = !this.normal && has(C.arianna, 2) ||
          fiendsmith?.searchReady && (has(FIENDSMITH.engraver, 2) || has(FIENDSMITH.tract, 2));
        return state.turnPlayer === 0 && !this.drawLocked && !liveSummon && !starterInHand ? 165 : -1;
      }
      if (id === C.overroot) return enemy.some(c => sendValue(c) >= 92) ? 147 : -1;
      if (id === C.equation) return equationReady() ? 182 : -1;
      if (id === C.trick) {
        if (tacticalTrick) return 145;
        const welcomeAvailable = [C.big, C.welcome].some(code => summonTrapUnused(code) && has(code, 8));
        const otherSetTrap = own.some(x => {
          if (x.code === C.trick || x.location !== 8 || !((x.position ?? 0) & 10) || !((x.type ?? 0) & 4))
            return false;
          if (x.code === C.equation) return equationReady();
          if (x.code === CONTROL_TRAPS.goat) return Boolean(publicGoatSummonDeclaration(utilityFrame));
          if (x.code === C.darkVirus) return virusTributeReady;
          return true;
        });
        const trapWindow = !otherSetTrap || (state.phase === 512 && !last);
        return state.turnPlayer === 1 && trapWindow && !welcomeAvailable && !ownWelcomePending && canTutorWelcome(2)
          ? 118 : -1;
      }
      if (id === C.holic) {
        const rollbackSet = own.some(x => x.code === C.rollback && x.location === 8 && (x.position ?? 0) & 10);
        return rollbackSet && canTutorWelcome(1) && (state.turnPlayer === 0 || state.phase === 512 || graveTrapCount >= 2)
          ? 112 : -1;
      }
      if (id === C.soul) {
        if (loc === 16) return last?.owner === 1 && !last.disabled && !last.resolved ? 167 : -1;
        return !has(C.zarc, 4) && (soulLethal || soulDefense) ? 118 : -1;
      }
      if (id === C.heavenly) {
        if (c.description === C.heavenly * 16 + 1) return taxed(2) && protectsEngine ? -1 : 128;
        const trapsToProtect = own.filter(x =>
          ((x.type ?? 0) & 4) && (x.location === 2 || (x.location === 8 && (x.position ?? 0) & 10)),
        ).length;
        return state.turnPlayer === 0 && trapsToProtect >= 2 ? 92 : -1;
      }
      if (id === C.barrier)
        return barrierType && (state.turnPlayer === 1 || last?.owner === 1) ? (fusionWindow ? 195 : 210) : -1;
      if (id === C.lady) {
        if (loc === 4 && last?.owner === 0 && last.code === C.trick && !last.disabled && !last.resolved &&
            own.filter(x => x.location === 8 && x.sequence < 5).length >= 4) return -1;
        if (loc === 4 && chain.some(e=>e.owner===0&&e.code===C.equation&&!e.disabled&&!e.resolved)) {
          const extra=own.filter(c=>c.location===64);
          if (equationPayment(extra) && !equationPayment(extra,[],1)) return -1;
        }
        return loc === 4 ? 180 : loc === 2 && reserveDraws && taxed(2) ? -1 : 100;
      }
      if (id === C.lovely || id === C.arianna) return 170;
      if (id === C.ariane)
        return p.opcode === 12 ||
          c.description === id * 16 + 1 ||
          has(C.rollback, 2) ||
          has(C.rollback, 8) ||
          (!used(C.arianna) && own.some(x => [2, 8].includes(x.location) && [C.barrier, C.escape].includes(x.code))) ||
          (!used(C.arianna) &&
            !has(C.arianna, 4) &&
            has(C.arianna, 1) &&
            own.some(x => [2, 8].includes(x.location) && traps.has(x.code)))
          ? 120
          : -1;
      if (id === C.clock)
        return loc === 16
          ? 160
          : (state.turnPlayer === 0 || (hand.length >= 3 && hand.some(x => [C.stovie, C.chandra].includes(x.code)))) &&
              !used(id, 2) &&
              (field.length > 0 || hand.some(x => [C.stovie, C.chandra, C.arianna].includes(x.code))) &&
              (has(C.big, 2) ||
                has(C.welcome, 2) ||
                has(C.big, 8) ||
                has(C.welcome, 8) ||
                has(C.stovie, 2) ||
                has(C.chandra, 2))
            ? 110
            : -1;
      if (id === C.stovie || id === C.chandra)
        return loc === 16
          ? 160
          : (!last || last.owner === 1) &&
              hand.length > 0 &&
              (!!(this.profile & 4) ||
                state.turnPlayer === 0 ||
                state.phase === 512 ||
                has(C.clock, 16) ||
                (loc === 2 && openingFurniture)) &&
              ((!has(C.big, 8) && !has(C.big, 2)) || (!has(C.welcome, 8) && !has(C.welcome, 2)))
            ? 80
            : -1;
      if (id === C.arias)
        return loc === 16
          ? 150
          : ariasDaruma || readyHandTrap || has(C.lovely, 2) || (ariasStarter && hand.length >= (loc === 2 ? 4 : 3))
            ? 110
            : -1;
      if(id===C.welcome)return loc===16||last?.owner!==0&&
        (!taxed(1)||!protectsEngine||this.welcomeSummons===0||urgent)?140:-1;
      if (id === C.big && loc === 8 && last?.owner === 0) return -1;
      if (id===C.big&&loc===16&&lethalAfterBounce)return 235;
      if (id === C.big && loc === 16 && (recycleArianna || (earlyHandRip && last?.owner !== 0))) return 125;
      if (id === C.big) {
        if(loc!==16){
          const emptyEarly=state.turnPlayer===1&&state.phase<4&&!last&&!field.length;
          const followup=has(C.labyrinth,8)&&enemy.some(x=>[4,8].includes(x.location))||
            own.some(x=>x.location===8&&summonTrapUnused(x.code)&&x.code!==C.big);
          if(emptyEarly&&!followup)return -1;
          // Big Welcome can summon from three zones. Keep a useful untaxed branch.
          if (reserveDraws && this.welcomeSummons > 0 && taxed(1) &&
              !own.some(x => bigWelcomeCandidate(x) && !taxed(x.location))) return -1;
          return 130;
        }
        if (!highFiend) return -1;
        if (enemyBoss) return 130;
        return publicReturnThreat && !ownWelcomePending && !clockHandTrapLine ? 130 : -1;
      }
      if (id === C.rollback && last?.owner === 0) return -1;
      if (id === C.rollback) {
        const target = cards.filter(x => x.controller === (loc === 16 ? 0 : 1) && x.location === 16);
        if (state.turnPlayer === 1 && barrierType && target.some(x => x.code === C.barrier)) return fusionWindow ? 191 : 141;
        if ((darumaCopyReady || earlyDaruma) && target.some(x => x.code === C.daruma)) return 135;
        if (target.some(x => variant.copyScore(x.code) >= 100)) return 106;
        if (field.filter(x => x.sequence < 5).length >= 5) return -1;
        if (
          (state.lp?.[0] ?? 8000) <= 4000 &&
          field.length >= 2 &&
          has(C.lovely, 4) &&
          (state.turnPlayer === 1 || state.phase >= 256)
        )
          return -1;
        return target.some(x => copySummonWorth(x.code)) ? 90 : -1;
      }
      if (id === C.daruma)
        return state.turnPlayer === 1 &&
          (darumaLinks || darumaBattle || earlyDaruma || (face.length >= 2 && face.length > field.length))
          ? 120
          : -1;
      if (id === C.sharvara)
        return loc === 16
          ? 100
          : has(C.rollback, 8) ||
              has(C.escape, 8) ||
              (spareBarrier && has(C.barrier, 8)) ||
              field.some(x => [C.clock, C.stovie, C.chandra].includes(x.code))
            ? 90
            : -1;
      if (id === C.escape) return loc === 16 ? 150 : enemy.some(x => [4, 8].includes(x.location)) ? 80 : -1;
      if ([22850702, VARIANT.yama, 94259633, 93039339].includes(id))
        return 80;
      return -1;
    };
    const battleValue = (target: Card, attacker: Card): number => {
      const actual = enemy.find(x => x.location === 4 && x.sequence === target.sequence) ?? target;
      const atk = attacker.attack ?? 0;
      const defense = !!((actual.position ?? 0) & 12);
      const known = actual.code ? actual : this.publicMonsterMemory.get(actual.sequence);
      const power = known ? (defense ? (known.defense ?? 0) : (known.attack ?? 0)) : 2000;
      const live=!!((actual.position??0)&5)&&!((actual.status??0)&1);
      const reflect=live&&(REFLECT_DAMAGE_MONSTERS.has(actual.code)||actual.code===47172959);
      if(reflect)return -10000-Math.max(0,atk-power);
      if(live&&known&&publicBattleAttackValue(attacker,actual,{cards:battleCards})<=0)return -10000-Math.max(0,power-atk);
      if(atk<power||defense&&atk===power)return -10000-Math.max(0,power-atk);
      const damage = battleDamage(labrynthBattleDamage(attacker, { ...actual, attack: power, defense: power }));
      return damage + threat(actual) * 10 - (atk === power && !defense ? 800 : 0);
    };
    if (p.opcode === 10) {
      const evenly=p.choices?.find((o:any)=>o.label==='发动'&&o.card?.code===CONTROL_TRAPS.evenly);
      if(evenly&&score({ ...evenly.card, description: choiceDescription(evenly) })>=0)return choose(evenly,'shared board equalizer');
      const options = (p.choices ?? [])
        .filter((o: any) => o.label === '攻击')
        .map((o: any) => {
          const attacker = field.find(x => x.sequence === o.card.sequence) ?? o.card;
          const direct=o.card.direct&&!this.noDirect;
          const value = direct?attacker.attack??0:ef.length
            ? Math.max(...ef.map(c => battleValue(c, attacker)))
            : !this.noDirect&&(attacker.attack ?? 0) > 0
              ? (attacker.attack ?? 0) + 2000
              : 0;
          return { o, attacker, value };
        })
        .sort((a: any, b: any) => b.value - a.value);
      // Match different attackers to different defenders before committing a large body.
      // Unassigned attackers can deal direct damage only if every defender is removed.
      let best = 0;
      let assignment: { ai: number; ti: number }[] = [];
      const search = (ti: number, mask: number, value: number, pairs: { ai: number; ti: number }[]) => {
        if (ti === ef.length) {
          const direct =
            !this.noDirect&&pairs.length === ef.length
              ? options.reduce(
                  (sum: number, o: any, ai: number) =>
                    sum + (mask & (1 << ai) ? 0 : Math.max(0, o.attacker.attack ?? 0)),
                  0,
                )
              : 0;
          if (value + direct > best) {
            best = value + direct;
            assignment = [...pairs];
          }
          return;
        }
        search(ti + 1, mask, value, pairs);
        for (let ai = 0; ai < options.length; ai++) {
          if (mask & (1 << ai)) continue;
          const v = battleValue(ef[ti], options[ai].attacker);
          if (v <= 0) continue;
          search(ti + 1, mask | (1 << ai), value + v, [...pairs, { ai, ti }]);
        }
      };
      if (ef.length && options.length) search(0, 0, 0, []);
      if (assignment.length) {
        assignment.sort((a, b) => threat(ef[b.ti]) - threat(ef[a.ti]));
        const pair = assignment[0];
        this.attacker = options[pair.ai].attacker;
        this.attacked.add(this.attacker!.sequence);
        this.battleTarget = ef[pair.ti].sequence;
        return emit({ value: options[pair.ai].o.value }, 'assign attackers across the public enemy board');
      }
      if (options[0]?.value > 0) {
        this.attacker = options[0].attacker;
        this.attacked.add(this.attacker!.sequence);
        this.battleTarget = undefined;
        return emit({ value: options[0].o.value }, 'public battle planner chooses a profitable attack');
      }
      const end =
        p.choices.find((o: any) => o.label === '进入主要阶段 2') ?? p.choices.find((o: any) => o.label === '结束回合');
      if (end) return emit({ value: end.value }, 'preserve monsters when no profitable attack exists');
      if(options[0]){
        this.attacker=options[0].attacker;
        this.attacked.add(this.attacker!.sequence);
        this.battleTarget=undefined;
        return emit({value:options[0].o.value},'choose the least costly mandatory attack');
      }
    }
    if (p.opcode===15&&this.hint===549&&this.attacker&&
      isBattleAttackTargetPrompt(state.turnPlayer===0,state.phase>=8&&state.phase<=128,chain.length,p.min,p.max,p.cards??[])) {
      const attacker =
        field.find(c => c.sequence === this.attacker!.sequence && c.code === this.attacker!.code) ?? this.attacker;
      const ranked = p.cards
        .map((c: Card, i: number) => ({ i, value: battleValue(c, attacker) }))
        .sort((a: any, b: any) => b.value - a.value);
      const planned = p.cards.findIndex((c: Card) => c.sequence === this.battleTarget && battleValue(c, attacker) > 0);
      if (planned >= 0) return emit({ indices: [planned] }, 'follow the legal battle assignment');
      return emit({ indices: [ranked[0].i] }, 'battle target uses the current attacker strength');
    }
    if(p.opcode===13&&[30,31].includes(p.description)&&state.phase>=8&&state.phase<=128&&this.attacker) {
      const attacker = field.find(c => c.sequence === this.attacker!.sequence && c.code === this.attacker!.code);
      return emit(
        { value: attacker&&(!ef.length&&!this.noDirect||p.description===30&&ef.some(c=>battleValue(c,attacker)>0)) ? 1 : 0 },
        'recheck profitable attack on replay',
      );
    }
    if ([11, 16].includes(p.opcode)) {
      const ranked = (p.choices ?? [])
        .filter((o: any) => o.card)
        .map((o: any) => {
          let v = -1;
          const id = o.card.code;
          if (['发动', '连锁发动'].includes(o.label)) v = score({ ...o.card, description: choiceDescription(o) });
          if (o.label === '通常召唤')
            v =
              id === C.arianna
                ? 155
                : id === C.ariane
                  ? 90
                  : field.length === 0 && [C.stovie, C.chandra, C.clock, C.arias].includes(id)
                    ? 20
                    : id === C.backJack && backJackLinkReady && !field.length
                      ? 75
                      : Math.max(fiendsmith?.normal(o.card) ?? -1, variant.normal(id));
          if (o.label === '覆盖魔法／陷阱') {
            const strandedVirus = id === C.darkVirus && has(C.darkVirus, 8) && !virusTributeReady;
            v = strandedVirus && reserveTrickSlot ? -1 : clockSetWindow && summonTrapUnused(id) ? 105 : 5;
            if (id === VARIANT.prosperity) v = -1;
          }
          if (o.label === '改变表示形式' && id === C.lovely) {
            const actual = field.find(c => c.sequence === o.card.sequence);
            if (
              actual &&
              (actual.position ?? 0) & 10 &&
              own.some(c => traps.has(c.code) && [8, 16].includes(c.location))
            )
              v = 185;
          }
          if (o.label === '特殊召唤') {
            const small = field.filter(c => ![C.lovely, C.lady].includes(c.code));
            if (id === C.anima && backJackLinkReady && has(C.backJack, 4)) v = 76;
            if (
              id === 22850702 &&
              (small.length >= 2 || (has(C.lady, 4) && has(C.stovie, 4))) &&
              (face.length || enemyBoss)
            )
              v = 35;
            if (id === 24269961 && !used(id) && !has(id, 4)) {
              const materials = ownFace.filter(
                c =>
                  ![C.lovely, C.lady].includes(c.code) &&
                  (c.race === undefined || c.race & 8) &&
                  (c.code !== C.muckraker || !this.newMuckrakers.has(c.sequence)),
              );
              if (materials.length >= 2) v = 40;
            }
            if (id === 67680512 && has(24269961, 4) && has(C.sharvara, 4)) v = 70;
            if (id === 93084621 && has(67680512, 4) && small.length >= 2 && face.length) v = 60;
            if (id === 29479265 && small.length >= 2 && has(93084621, 4)) v = 60;
            if (
              id === 71607202 &&
              small.length >= 2 &&
              ((has(C.lovely, 16) && !has(C.lovely, 4)) || (has(C.lady, 16) && !has(C.lady, 4))) &&
              hand.length
            )
              v = 65;
            if (id === 93039339 && field.length && !field.some(c => [C.lovely, C.lady].includes(c.code)) && face.length &&
                !fiendsmith?.preserveTyphonMaterial)
              v = 25;
            if (
              id === C.sp &&
              small.length >= 2 &&
              small.some(c => (c.type ?? 0) & (0x40 | 0x2000 | 0x800000 | 0x4000000)) &&
              enemy.some(c => banishValue(c) >= 87)
            )
              v = 55;
            if (id === C.dharc && ownFace.filter(c => !PROTECTED_BODIES.has(c.code)).length >= 2 &&
                darkRevival.length && !taxed(16) && !taxed(64) &&
                !(ownFace.some(c => (c.attack ?? 0) >= 2400) && !face.length))
              v = 48;
            if (id === 24269961 && taxed(64) && field.some(c => [C.lovely, C.lady].includes(c.code))) v = -1;
            v=Math.max(v,fiendsmith?.special(o.card)??-1,variant.special(id));
            const detail=own.find(c=>sameSlot(c,o.card))??o.card;
            if((fiendsOnly||fiendExtraOnly&&detail.location===64)&&detail.race!==undefined&&!(detail.race&8)||
                taxed(detail.location)&&protectsEngine&&!variant.battleLethal)v=-1;
          }
          if(o.label==='通常召唤'&&id!==VARIANT.sphere)v=guardNormalSummon(id,
            own.find(c=>sameSlot(c,o.card))?.level??o.card.level??0)??(protectsEngine&&drawCost(2,true)>0?v-65:v);
          return { o, v };
        })
        .sort((a: any, b: any) => b.v - a.v);
      const battle=p.opcode===11&&variant.battleLethal&&!lethalAfterBounce&&p.choices?.find((o:any)=>o.label==='进入战斗阶段');
      if(battle)return emit({value:battle.value},'convert the available battle damage into lethal');
      if (ranked[0]?.v >= 0) return choose(ranked[0].o, 'labrynth resource action');
      if (p.opcode === 16) {
        if (p.forced && ranked.length) return choose(ranked[0].o, 'mandatory native effect');
        return emit({ value: -1 }, 'reserve interaction');
      }
      const end = p.choices?.find((o: any) => o.label === '结束回合');
      const transition = end ?? p.choices?.find((o: any) => o.label === '进入战斗阶段');
      if (transition) return emit({ value: transition.value }, 'advance to the offered phase');
      return;
    }
    if (p.opcode === 12) {
      const trigger = { ...p.card, description: p.descriptionId ?? p.description ?? choiceDescription(p) };
      return score(trigger) >= 0
        ? choose({ card: trigger, value: 1 }, 'labrynth trigger')
        : emit({ value: 0 }, 'reserve trigger');
    }
    if ([21, 25].includes(p.opcode) && context === C.backJack && p.cards?.length) {
      const order = orderRevealedNormalTraps(p.cards, own, code => tutorPriority(code) || trapValue(code));
      this.backJackTopTrap = order.topTrap && typeof deckCount === 'number'
        ? { code: order.topTrap, deckCount } : undefined;
      return emit({ indices: order.indices }, 'put a revealed normal trap on top for Back Jack');
    }
    if (p.opcode === 25 && (context === VARIANT.fountain || context === VARIANT.prosperity))
      return emit({ indices: p.cards.map((_card: Card, index: number) => index) }, 'return cards to the deck bottom in the offered order');
    if (p.opcode === 13 && context === 24269961)
      return emit(
        { value: has(C.rollback, 8) || has(C.escape, 8) ? 1 : 0 },
        'Yama optional destruction only for float value',
      );
    if (context===CONTROL_TRAPS.prison&&[13,15,26].includes(p.opcode)&&!p.finishable) {
      const selection=icePrisonSelection(p,utilityFrame,PROTECTED_BODIES);
      if(selection)return emit(selection,'shared graveyard removal selection');
    }
    if(context===CONTROL_TRAPS.goat&&p.opcode===142) {
      const value=used(CONTROL_TRAPS.goat,8)
        ? publicGoatSummonDeclaration(utilityFrame)
        : publicGoatDeclaration(utilityFrame,PROTECTED_BODIES);
      if(value)return emit({value},'shared public engine declaration');
    }
    if(p.opcode===14&&context===C.darkVirus){
      const option=p.choices?.find((o:any)=>optionDescription(o)===C.darkVirus*16+virusMode);
      if(!option)throw new Error('Labrynth: invalid Dark Virus declaration');
      return emit({value:option.value},'declare the opposing engine’s public spell or trap type');
    }
    if (context === NAMED_COUNTERS.crossout && p.opcode === 142 && this.namedProtectionTarget)
      return emit({ value: this.namedProtectionTarget }, 'protect the pending starter from the named counter');
    if (context === VARIANT.storm && p.opcode === 143) {
      const choice = p.choices.reduce((best: any, current: any) =>
        Number(current.label) > Number(best.label) ? current : best);
      return emit({ value: choice.value }, 'banish the largest legal number for Runick Storm');
    }
    if (p.opcode === 13) return emit({ value: 1 }, 'apply resolved optional resource effect');
    if (p.opcode === 14) {
      let label = variant.option(context) ?? 0;
      if (context === VARIANT.sphere) label = VARIANT.sphere * 16 + 1;
      if(context===FIENDSMITH.fusionLacrima){
        const summon=p.choices.find((o:any)=>optionDescription(o)===1152);
        if(summon)return emit({value:summon.value},'Fiendsmith revives a rank-six material');
      }
      if (context === C.barrier) label = this.barrierDeclaration ?? barrierType?.label ?? 1063;
      if (context === C.lovely)
        label =
          C.lovely * 16 +
          (face.some(
            c =>
              destroyValue(c, false) > 0 &&
              (c.code !== C.lady || !enemy.some(x => x.location === 8 && (x.position ?? 0) & 10)),
          ) ||
          ef.some(
            c =>
              (c.position ?? 0) & 10 &&
              [C.lovely, C.lady].includes(this.publicMonsterMemory.get(c.sequence)?.code ?? 0),
          )
            ? 4
            : 3);
      if (context === C.clock) label = field.length === 0 ? 1152 : 1190;
      if (context === C.arias) label = ariasDaruma || readyHandTrap ? 1153 : 1152;
      if (servant) {
        const option = (offset: number) => p.choices.find((o: any) =>
          optionDescription(o) === context * 16 + offset);
        const summon = option(2), set = option(3), pass = option(4);
        const hasMonsterSpace = field.filter(c => c.sequence < 5).length < 5;
        const hasSetSpace = own.filter(c => c.location === 8 && c.sequence < 5).length < 5;
        const bestSet = hasSetSpace && set ? Math.max(0, ...hand.map(servantSetScore)) : 0;
        const usefulFiend = hand.some(c =>
          [C.lovely, C.lady].includes(c.code) && !has(c.code, 4) ||
          c.code === C.arianna && !used(C.arianna) ||
          ((c.race ?? 0) & 8) && !ownFace.length);
        const summonTax = taxed(2);
        const choice = bestSet >= 300 ? set
          : summon && hasMonsterSpace && !summonTax && usefulFiend ? summon
          : bestSet > 0 ? set
          : pass;
        if (!choice) throw new Error(`Labrynth servant ${context} SELECT_OPTION is missing a usable native mode`);
        return emit({ value: choice.value }, 'choose the servant draw follow-up');
      }
      const o =
        p.choices.find((x: any) => optionDescription(x) === label) ?? (context === C.pot ? p.choices.at(-1) : p.choices[0]);
      return emit({ value: o.value }, 'resource effect mode');
    }
    if (p.opcode === 19) {
      const body = cards.find(c => c.code === p.code);
      const atk = body?.attack ?? 0;
      const usefulAttack =
        atk > 0 &&
        (!ef.length ||
          ef.some(c => {
            const known = c.code ? c : this.publicMonsterMemory.get(c.sequence);
            return atk > (known ? ((c.position ?? 0) & 12 ? (known.defense ?? 0) : (known.attack ?? 0)) : 2000);
          }));
      const durableAttack = state.turnPlayer === 1 && (body?.defense ?? 0) + 400 < atk &&
        atk >= 2000 && face.every(c => (c.attack ?? 0) < atk);
      const attack = durableAttack || state.turnPlayer === 0 && state.turn > 1 && state.phase < 256 && usefulAttack;
      const o = p.choices.find((x: any) => x.value === (attack ? 1 : 4)) ?? p.choices[0];
      return emit({ value: o.value }, 'summon position preserves life after battle');
    }
    if ([15, 20, 23, 26].includes(p.opcode)) {
      const sourceDescription = this.resolving === undefined ? this.activeDescription : this.chains.get(this.resolving)?.description;
      if (context === C.sp && sourceDescription !== C.sp * 16 + 1 && expandFieldFirstSelection(p, this.hint) &&
          !p.cards?.some((c: Card) => c.controller === 1 && banishValue(c) >= 72) &&
          enemy.some(c => c.location === 16 && banishValue(c) >= 72))
        return emit({ cancel: true }, 'open the complete field and graveyard target pool');
      if (p.opcode === 26 && p.finishable && (context !== C.soul || !p.cards?.length))
        return emit({ cancel: true }, 'finish legal material group');
      if (context === C.equation && p.opcode === 26 && p.cards?.[0]?.location === 64) {
        const fullCard = (c: Card) => own.find(x => sameSlot(x, c)) ?? c;
        const selected = (p.selected ?? []).map(fullCard);
        const payment = equationPayment([...p.cards.map(fullCard), ...selected], selected);
        const index = p.cards.findIndex((c: Card) => payment?.some(x => sameSlot(x, c)));
        if (index >= 0) return emit({ indices: [index] }, 'equation payment preserves a matching return pair');
      }
      const rank = (c: Card) => {
        const actual=own.find(x=>sameSlot(x,c))??c;
        if(this.hint===521&&[15,20,26].includes(p.opcode))
          return c.controller===0&&!replacementVictims.some(x=>sameSlot(x,c))?-tributeCost(actual):-10000;
        if(context===C.darkVirus&&[4,2].includes(c.location))return c.controller===0?-darkVirusCost(actual):-10000;
        if (context === C.big && this.hint === 509 && reserveDraws && bigWelcomeCandidate(c) &&
            p.cards.some((other: Card) => drawCost(other.location) > drawCost(c.location)))
          return 500 + threat(c) - drawCost(c.location) * 250;
        if (backJackInDecklist && context === C.anima && c.controller === 0 && c.location === 4 && p.opcode === 26)
          return c.code === C.backJack ? 350 : -50;
        if (context !== undefined && GRAVE_SHUFFLERS.has(context) && this.hint === 507)
          return graveShuffleValue(c, utilityFrame);
        if (context === C.lady && this.hint === 510 && c.location === 1 && hasWelcomeFollowup &&
            !(has(c.code, 2) || has(c.code, 8))) {
          if (c.code === C.daruma && (state.turn === 1 || (opposingLinks.length > 0 && face.length >= 2))) return 250;
          if (c.code === VARIANT.punishment && this.deck.extra.includes(VARIANT.ntss)) return 220;
          if (c.code === CONTROL_TRAPS.gravedigger) return 195;
        }
        if (context === C.sp && [503, 575].includes(this.hint)) {
          const actual = cards.find(x => x.controller === c.controller && sameSlot(x, c)) ?? c;
          const temporary = sourceDescription === C.sp * 16 + 1;
          if (c.controller === 1) return 700 + banishValue(actual);
          if (!temporary) return -500;
          if (c.location === 4)
            return threatened(actual) ? 500 : c.code === C.sp ? 130 : PROTECTED_BODIES.has(c.code) ? 60 : 100;
          return 0;
        }
        if (context === C.dharc && this.hint === 509 && c.controller === 1) {
          const actual = enemy.find(x => sameSlot(x, c)) ?? c;
          return (actual.attack ?? 0) / 20 + publicGraveRemovalValue(actual, { chains: pendingEnemyEffects });
        }
        if (context === C.setup && this.hint === 507) return c.location === 32 ? 250 : c.code === C.big ? 20 : 140;
        if (context === C.setup && this.hint === 510) return c.code === C.daruma ? 240 :
          c.code === CONTROL_TRAPS.gravedigger || c.code === VARIANT.punishment || c.code === C.barrier ? 220 : trapValue(c.code);
        if (context === CONTROL_TRAPS.compulsory && this.hint === 505)
          return controlTrapReturnValue(visibleOpponentMonster(c) ?? c, utilityFrame);
        if (raw === C.rollback && c.location === 16 && variant.copyScore(c.code) >= 100)
          return variant.copyScore(c.code) + 18;
        const variantSelection = variant.selection(context, this.hint, c);
        if (variantSelection !== undefined) return variantSelection;
        if (context === NAMED_COUNTERS.called && c.controller === 1 && c.location === 16)
          return c.code === this.namedProtectionTarget ? 300 : 0;
        const fiendSelection=fiendsmith?.selection(context,c,this.hint,this.fiendsmithFusion);
        if(fiendSelection!==undefined)return fiendSelection;
        if (context === C.labyrinth && this.hint === 509 && c.controller === 0) {
          if (c.code === C.arianna && !used(C.arianna) && !has(C.arianna, 4) && !this.drawLocked) return 400;
          if (c.code === C.lovely && !has(C.lovely, 4) && graveTrapCount) return 350;
          if (c.code === FIENDSMITH.engraver && c.location === 16) return 300;
          if (c.code === C.lady && !has(C.lady, 4)) return 275;
          return (own.find(x => sameSlot(x, c))?.attack ?? c.attack ?? 0) / 100;
        }
        if (context === C.duality) {
          const starter = own.some(x => [2, 8].includes(x.location) && summonTrapUnused(x.code));
          if (!starter && tutorPriority(c.code)) return 200 + tutorPriority(c.code);
          if (!starter && c.code === C.arianna && !has(C.arianna, 2)) return 250;
          if (!starter && (c.code === C.trick || c.code === C.holic && has(C.rollback))) return 180;
          if (has(c.code, 2) || has(c.code, 8)) return 0;
          if (c.code === C.lady) return starter ? 160 : 40;
          if (c.code === C.lovely) return 0;
          if (c.code === C.daruma && (opposingLinks.length || face.length >= 2)) return 190;
          if (c.code === C.overroot && enemy.some(x => sendValue(x) >= 92)) return 165;
          const revealed = own.find(x => sameSlot(x, c)) ?? c;
          return traps.has(c.code) || (revealed.type ?? 0) & 4 ? 100 + trapValue(c.code) : 60;
        }
        if (context === C.soul && this.hint === 509) {
          const summon = own.find(x => sameSlot(x, c)) ?? c;
          return summon.attack ?? 0;
        }
        if (context === C.overroot && c.controller === 1) {
          const publicCard = enemy.find(x => x.location === c.location && x.sequence === c.sequence) ?? c;
          if (c.location !== 16) return sendValue(publicCard);
          const monster = (publicCard.type ?? 0) & 1;
          const returnedValue = monster ? (publicCard.defense ?? 0) / 100 : 38;
          return publicGraveRemovalValue(publicCard, { chains: pendingEnemyEffects }) / 4 - returnedValue;
        }
        if (context === C.trick || context === C.holic) {
          if (context === C.trick && c.location === 1 && c.code === this.trickTarget) return 950;
          if (c.location === 1) return tutorPriority(c.code) || trapValue(c.code);
          if (context === C.holic && c.controller === 0 && c.location === 8) return c.code === C.rollback ? 250 : 0;
        }
        if (context === C.archfiend && this.hint === 510 && c.code === CONTROL_TRAPS.storming) return 310;
        if (context === C.heavenly && c.location === 1 && this.hint === 510)
          return tutorPriority(c.code) || trapValue(c.code) - (has(c.code, 2) || has(c.code, 8) ? 90 : 0);
        if (context === C.arias && this.hint === 510 && ariasDaruma && c.code === C.daruma) return 350;
        if (servant && this.hint === 510 && c.location === 2) {
          const held = hand.find(h => sameSlot(h, c)) ?? c;
          return servantSetScore(held);
        }
        if ([C.sharvara, 24269961].includes(context ?? 0) && this.hint === 502 && c.controller === 0)
          return c.code === C.rollback
            ? 400
            : c.code === C.escape
              ? 350
              : c.code === C.barrier
                ? spareBarrier
                  ? 300
                  : -200
                : c.code === 24269961
                  ? 180
                  : [C.stovie, C.chandra, C.clock].includes(c.code)
                    ? 150
                    : -100;
        if (this.hint === 509 && c.location === 64) return c.code === 29479265 ? 400 : c.code === 93084621 ? 300 : 100;
        if (p.opcode === 26)
          return c.code === C.sharvara
            ? 300
            : c.code === 24269961
              ? 250
              : [C.clock, C.stovie, C.chandra].includes(c.code)
                ? 200
                : c.code === C.arianna
                  ? 150
                  : [C.lovely, C.lady].includes(c.code)
                    ? c.code === C.lovely
                      ? -300
                      : -200
                    : 100;
        if (context === 24269961 && this.hint === 506) return c.code === C.sharvara ? 300 : 0;
        if (this.hint === 501 || this.hint === 504) {
          if ([C.arianna, C.ariane].includes(c.code) && !this.normal) return -100;
          if (c.code === C.sharvara) return 250;
          if (c.code === C.escape) return 160;
          if (
            [C.chandra, C.stovie].includes(context ?? 0) &&
            c.code === C.arias &&
            !readyHandTrap &&
            !has(C.lovely, 2) &&
            !ariasStarter &&
            !has(C.arias, 16)
          )
            return 175;
          if ([C.stovie, C.chandra].includes(context ?? 0) && c.code === C.backJack && !has(C.backJack, 16))
            return 280;
          return c.code === C.rollback
            ? 300
            : c.code === C.clock
              ? 230
              : [C.stovie, C.chandra].includes(c.code)
                ? 180
                : c.code === C.barrier
                  ? 170
                  : c.code === C.pot
                    ? 60
                    : c.code === C.lovely
                      ? 150
                      : hand.filter(x => x.code === c.code).length > 1
                        ? 100
                        : 0;
        }
        if (raw === C.rollback && c.location === 16 && traps.has(c.code))
          return (
            trapValue(c.code) +
            (c.code === C.welcome && field.length === 0 ? 100 : 0) +
            (c.code === C.daruma && (darumaCopyReady || earlyDaruma) ? 300 : 0) -
            ([C.big, C.welcome].includes(c.code) && !copySummonWorth(c.code) ? 1000 : 0) +
            (c.code === C.barrier && barrierType && state.turnPlayer === 1 ? 290 : 0)
          );
        if (
          c.controller === 1 &&
          c.code === C.lady &&
          enemy.some(x => x.location === 8 && (x.position ?? 0) & 10) &&
          context === C.lovely
        )
          return -100;
        if (context === C.big && c.controller === 0 && c.location === 4 && threatened(c)) return 1400;
        if (context === C.big && c.controller === 0 && c.location === 4 && c.code === C.arianna && recycleArianna)
          return 1200;
        if (context === C.big && c.controller === 0 && c.location === 4 && earlyHandRip) {
          if ([C.arianna, C.arias, C.stovie, C.chandra, C.clock].includes(c.code))
            return c.code === C.arianna ? 1200 : 1100;
          if (c.code === C.lady && !used(C.lady, 2)) return 1000;
        }
        if (
          context === C.big &&
          c.controller === 1 &&
          enemyChains.some(
            e =>
              c.code === e.code &&
              c.location === e.location &&
              c.sequence === e.sequence &&
              ([67680512, 93084621].includes(e.code) ||
                (rescue && proactiveNegation(visibleOpponentMonster(c) ?? c) >= 105)),
          )
        )
          return 1600;
        if (c.controller === 1) {
          const publicCard = enemy.find(x => x.location === c.location && x.sequence === c.sequence) ?? c;
          if (this.hint === 502 && (context === C.lovely || context === C.escape))
            return 500 + destroyValue(publicCard, context === C.escape) * 10 + threat(c);
          const opposingEffect = context === C.imperm ? enemyChains.at(-1) : undefined;
          if (
            opposingEffect?.location === 4 &&
            c.location === 4 &&
            opposingEffect.sequence === c.sequence &&
            opposingEffect.code === c.code
          )
            return 900;
          if (context === C.imperm && c.location === 4) return proactiveNegation(visibleOpponentMonster(c) ?? c);
          const target = this.hint === 505 ? publicCard : undefined;
          let returnPriority = 0;
          if (target) {
            const value = returnValue(target, context === C.big);
            if (value >= 92 && (target.location === 4 || state.turnPlayer === 0))
              returnPriority = ((target.status ?? 0) & 1 ? 0.5 : 1) * (value - 35);
          }
          if (target?.code === C.arianna && (target.status ?? 0) & 1) returnPriority = -45;
          return 500 + threat(c) + returnPriority;
        }
        if (context === C.big && c.location === 4)
          return c.code === C.arianna
            ? 200
            : c.code === C.clock
              ? 150
              : c.code === C.arias
                ? 130
                : [C.stovie, C.chandra].includes(c.code)
                  ? 100
                  : c.code === C.lady
                    ? 20
                    : 0;
        if (this.hint === 509) {
          if (context === C.arias && c.code === C.arianna && ariasStarter) return 350;
          if (
            c.code === C.arianna &&
            context === C.big &&
            field.length === 0 &&
            state.turnPlayer === 0 &&
            !this.normal &&
            !used(C.arianna) &&
            !has(C.welcome, 2) &&
            !has(C.welcome, 8)
          )
            return 310;
          if (this.profile & 1 && context === C.welcome && c.code === C.lovely && !has(C.lovely, 4)) return 300;
          if (c.code === C.lovely) return !has(C.lovely, 4) && (field.length > 0 || context !== C.big) ? 240 : 80;
          if (c.code === C.arianna && context === C.welcome && !used(C.arianna) && !has(C.arianna, 4)) return 270;
          if (c.code === C.arianna)
            return context === C.big && field.length === 0 ? 30 : !used(C.arianna) && !has(C.arianna, 4) ? 200 : 60;
          if (c.code === C.lady)
            return context === C.big && (field.length === 0 || has(C.lovely, 4)) && !has(C.lady, 4)
              ? 250
              : !has(C.lady, 4)
                ? 180
                : 70;
          return c.code === C.arias ? 50 : 20;
        }
        if (this.hint === 506) {
          if (
            c.code === C.clock &&
            !has(C.clock, 2) &&
            !used(C.clock, 2) &&
            hand.length >= 2 &&
            hand.some(x => [C.stovie, C.chandra].includes(x.code)) &&
            (has(C.big, 1) || has(C.welcome, 1))
          )
            return 300;
          if (state.turnPlayer === 0) {
            const immediateBig =
              !used(C.big, 8) &&
              !used(C.big, 16) &&
              !has(C.big, 2) &&
              !has(C.big, 8) &&
              ((has(C.clock, 2) && !used(C.clock, 2)) ||
                (has(C.arias, 2) && !used(C.arias, 2)) ||
                (has(C.arias, 4) && !used(C.arias, 4)));
            if (c.code === C.big && immediateBig) return 310;
            const spareCost = hand.length > 2;
            if (
              spareCost &&
              [C.stovie, C.chandra].includes(c.code) &&
              !own.some(x => x.code === c.code && [2, 4, 16].includes(x.location))
            )
              return c.code === C.stovie ? 270 : 265;
            if (
              c.code === C.welcome &&
              (used(C.big, 8) || used(C.big, 16)) &&
              !used(C.welcome, 8) &&
              !has(C.welcome, 2) &&
              !has(C.welcome, 8) &&
              ((has(C.clock, 2) && !used(C.clock, 2)) ||
                (has(C.arias, 2) && !used(C.arias, 2)) ||
                (has(C.arias, 4) && !used(C.arias, 4)))
            )
              return 310;
          }
          if (state.turnPlayer === 1) {
            const bigUnused = !used(C.big, 8) && !used(C.big, 16);
            const readyTrap = (has(C.big, 2) && bigUnused) || (has(C.welcome, 2) && !used(C.welcome, 8));
            if (
              c.code === C.arias &&
              readyTrap &&
              !has(C.arias, 2) &&
              !has(C.arias, 4) &&
              !used(C.arias, 2) &&
              !used(C.arias, 4)
            )
              return 320;
            if (
              c.code === C.big &&
              bigUnused &&
              !has(C.big, 2) &&
              !has(C.big, 8) &&
              ((has(C.arias, 2) && !used(C.arias, 2)) || (has(C.arias, 4) && !used(C.arias, 4)))
            )
              return 310;
          }
          if (this.profile & 2 && c.code === C.lady && !has(C.lady, 2) && !has(C.lady, 4)) return 310;
          if (
            c.code === C.clock &&
            state.turnPlayer === 0 &&
            field.length > 0 &&
            !has(C.clock, 2) &&
            !used(C.clock, 2) &&
            (has(C.big, 2) || has(C.welcome, 2))
          )
            return 280;
          if (
            c.code === C.lady &&
            !has(C.lady, 2) &&
            !has(C.lady, 4) &&
            (state.turnPlayer === 1 || has(C.big, 16) || has(C.welcome, 16))
          )
            return 260;
          if (c.code === C.big) return !has(C.big, 2) && !has(C.big, 8) ? 220 : 40;
          if (c.code === C.lady) return !has(C.lady, 2) && !has(C.lady, 4) ? 200 : 20;
          if (c.code === C.clock) return !has(C.clock, 2) && !used(C.clock, 2) && state.turnPlayer === 0 ? 190 : 10;
          if (c.code === C.welcome) return !has(C.welcome, 2) && !has(C.welcome, 8) ? 170 : 30;
          if (c.code === C.arias) return 100;
          return 50;
        }
        if (traps.has(c.code))
          return (
            trapValue(c.code) +
            (c.code === C.daruma && darumaLinks ? 120 : 0) -
            (has(c.code, 8) || has(c.code, 2) ? 80 : 0) +
            (c.code === C.barrier &&
            context === C.lady &&
            barrierType &&
            !has(C.barrier, 2) &&
            !has(C.barrier, 8) &&
            !used(C.barrier, 8)
              ? 130
              : 0)
          );
        if (c.location === 4) return 100 - (c.attack ?? 0) / 100;
        return 0;
      };
      const ranked = ((p.cards ?? []) as Card[])
        .map((c: Card, i: number) => ({ c, i, v: rank(c) }))
        .sort((a, b) => b.v - a.v);
      if (p.opcode === 23) {
        if (p.mode === 0) {
          // Native Synchro prompts separate their mandatory tuner and optional materials.
          // Search by target total before emitting optional indices.
          const indices: number[] = [];
          const find = (start: number, left: number): boolean => {
            if (!left) return sourceFieldSendable(p, indices);
            for (let i = start; i <= ranked.length - left; i++) {
              indices.push(ranked[i].i);
              if (find(i + 1, left - 1)) return true;
              indices.pop();
            }
            return false;
          };
          if(p.min===0&&sourceFieldSendable(p, indices)) return emit({ indices }, 'use exact mandatory Synchro materials');
          for (let n = Math.max(1, p.min ?? 1); n <= Math.min(p.max || ranked.length, ranked.length); n++)
            if (find(0, n)) return emit({ indices }, 'select exact native Synchro material total');
        }
        const indices = solveSelectSum(p, c => rank(c as Card));
        if (indices) return emit({ indices }, 'select legal native SELECT_SUM materials');
        throw new Error('Labrynth: no native material group satisfies SELECT_SUM');
      }
      if (p.opcode === 20) {
        if (context === VARIANT.monsterGate) {
          const first = ranked.find(x => x.c.controller === 0);
          if (first && sourceFieldSendable(p, [first.i]))
            return emit({ indices: [first.i] }, 'release an expendable monster for Monster Gate');
          return;
        }
        if(context===C.darkVirus||this.hint===521){
          const index=ranked.find(x=>x.c.controller===0)?.i;
          if(index===undefined||!sourceFieldSendable(p,[index]))throw new Error('Labrynth: invalid tribute cost prompt');
          return emit({indices:[index]},'pay with the least valuable eligible Fiend');
        }
        if (context === VARIANT.sphere) {
          const indices = ranked.filter(x => x.c.controller === 1).slice(0, 3).map(x => x.i);
          if (sourceFieldSendable(p, indices)) return emit({ indices }, 'release the strongest opposing monsters');
        }
        const indices = solveWeightedTribute(p.cards ?? [], p.min ?? 1, p.max, c => rank(c as Card));
        if (indices) return emit({ indices }, 'select weighted tribute materials');
        if (p.cancelable) return emit({ cancel: true }, 'cancel unpayable tribute selection');
        return;
      }
      let n = p.opcode === 26 ? 1 : Math.max(1, p.min ?? 1);
      if (p.opcode === 15 && context !== undefined && GRAVE_SHUFFLERS.has(context) && this.hint === 507)
        n = Math.max(n, Math.min(p.max ?? n, ranked.filter(x => x.v >= 95).length));
      if (p.opcode===15 && context===FIENDSMITH.desirae && this.hint===573)
        n=Math.max(n,Math.min(p.max??n,ranked.filter((x:{c:Card;v:number})=>x.c.controller===1&&x.v>0).length));
      const selected = ranked.slice(0, n);
      if ((context===FIENDSMITH.tract||context===FIENDSMITH.sequence)&&this.hint===509&&selected[0]?.c.location===64)
        this.fiendsmithFusion=selected[0].c.code;
      if (context === VARIANT.fountain && p.opcode === 15 && this.hint === 507)
        return emit({ indices: ranked.slice(0, p.max).map(x => x.i) }, 'recycle Runick spells and draw for each');
      if (raw === C.rollback && selected[0]?.c.location === 16 &&
          (traps.has(selected[0].c.code) || variant.copyScore(selected[0].c.code) >= 100))
        this.copied = selected[0].c.code;
      return emit({ indices: selected.map((x: any) => x.i) }, 'labrynth legal resource selection');
    }
    if (p.opcode === 18) {
      const ranked = (p.places ?? [])
        .map((place: any, i: number) => ({
          i,
          value:
            place.location !== 8
              ? backJackInDecklist && context === C.anima && place.location === 4 && [5, 6].includes(place.sequence)
                ? Math.max(0, ...face.filter(c => c.sequence === (place.sequence === 5 ? 3 : 1)).map(banishValue))
                : 0
              : this.blockedColumns.has(place.sequence)
                ? -100
                : enemy.some(x => x.location === 8 && x.sequence === 4 - place.sequence)
                  ? -10
                  : 0,
        }))
        .sort((a: any, b: any) => b.value - a.value);
      const count=Math.max(1,p.count??1);
      if(ranked.length<count)throw new Error('Labrynth: invalid place selection');
      return emit({indices:ranked.slice(0,count).map((x:{i:number})=>x.i)},'avoid public Impermanence columns');
    }
    return;
  }
}
