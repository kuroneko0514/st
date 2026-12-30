import { CardPolicy } from './SharedCardPolicy.ts';
import { DRAW_HAND_TRAPS, HAND_TRAPS, calledRevivalTargetInstance, isDrawTax } from './SharedUtilityPolicy.ts';
import { guardNormalSummon, isBattleAttackTargetPrompt, solveWeightedTribute } from './SharedPilotGuardrails.ts';
import { artworkCode, artworkView, artworkMessages } from './SharedArtwork.ts';
import { InterruptionPolicy } from '../../../../experiments/shared-interruptions/policy.mts';
import {
  publicBattleAttackValue,
  publicFieldRemovalValue,
  publicGraveRemovalValue,
  publicOpponentFusionMaterial,
  publicRemovalInterruptionValue,
} from './SharedOpponentEvaluation.ts';
import {
  assessPublicEffect,
  publicEffectSpecialSummons,
  publicNegationTargetValue,
  choosePublicCounter,
  sharedCounterRegistry,
  PublicNamedNegation,
  type PublicCounter,
  type PublicEffect,
  type PublicTarget,
} from './SharedPublicEffects.ts';

type Card = {
  code: number;
  alias?: number;
  controller: number;
  location: number;
  sequence: number;
  description?: number;
  attack?: number;
  defense?: number;
  type?: number;
  status?: number;
  attribute?: number;
  race?: number;
  position?: number;
  level?: number;
  parameter?: number;
  direct?: boolean;
};
const C = {
  fusion: 44362883,
  aluber: 62962630,
  albaz: 68468459,
  lubellion: 70534340,
  albion: 87746184,
  mirrorjade: 44146295,
  tragedy: 36577931,
  opening: 36637374,
  cartesia: 95515789,
  quem: 45883110,
  kitt: 45484331,
  red: 82738008,
  lost: 18973184,
  retribution: 17751597,
};
const kingProtectedFusions = new Set([
  C.mirrorjade,
  C.albion,
  C.lubellion,
  38811586,
  51409648,
  3410461,
  41373230,
  1906812,
]);
const yubel = new Set([78371393, 4779091, 31764700, 47172959, 90829280, 80453041]);
const redRecoverable = (c: Card) =>
  c.code === C.albaz || c.alias === C.albaz || [C.aluber, C.tragedy, C.quem, 72272462, 53971455].includes(c.code);

// Alternate artwork IDs are identities, unlike effects that temporarily change names.


/** Development policy. Native legal offers bound every selected action. */
export class AlbazPilot {
  private readonly cardPolicy = new CardPolicy();
  private cursor = 0;
  private counterPolicy = new InterruptionPolicy(sharedCounterRegistry);
  private namedNegation = new PublicNamedNegation();
  private fusionTarget = 0;
  private copiedFusion = 0;
  private dropletTarget: {code: number; sequence: number} | undefined;
  private copiedChains = new Map<number, number>();
  private fusionMaterials: Card[] = [];
  private active: Card | undefined;
  private resolving: number | undefined;
  private chains = new Map<number, PublicEffect>();
  private hint = 0;
  private target = 0;
  private targetSequence: number | undefined;
  private normal = false;
  private quemSummonPending = false;
  private used = new Set<string>();
  private sentExtraThisTurn = new Set<number>();
  private nadir = false;
  private drawTaxes = new Map<number,number>();
  private battleAttacker?: PublicTarget & { code?: number };
  private battleTarget?: PublicTarget;
  private drawLocked = false;
  private fusionLock = false;
  private activationNegated = new Set<number>();
  private calledTarget?: PublicTarget & {code:number};
  private impermFromHand = new Map<number, boolean>();
  private impermChains = new Map<number, number>();
  private blockedColumns = new Set<number>();
  private selectionCount = 0;
  private selectedCard = 0;
  private pendingCounter: string | undefined;
  private pendingCounterCard = 0;
  readonly trace: unknown[] = [];
  constructor(readonly deck: { main: number[]; extra: number[] }) {
    this.deck = { main: deck.main.map(artworkCode), extra: deck.extra.map(artworkCode) };
  }
  status() {
    return { program: 'branded', trace: this.trace, stage: 'development' };
  }

  answer(state: any, messages: any[]): { answer: any; reason: string } | undefined {
    state = artworkView(state); messages = artworkMessages(messages);
    for (const message of messages.slice(this.cursor)) {
      const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], (s: string) => parseInt(s, 16));
      const view = new DataView(bytes.buffer);
      if (message.opcode === 50 && bytes.length >= 13 && bytes[10] === 32 && this.resolving !== undefined) {
        const source = this.chains.get(this.resolving)?.card ?? 0;
        const code = artworkCode(view.getUint32(1, true) & 0x7fffffff);
        this.namedNegation.observeBanish(source, code, bytes[6], state.turn);
        for (const effect of this.chains.values())
          if (this.namedNegation.active(effect.card, state.turn)) effect.disabled = true;
      }
      if (message.opcode === 2 && bytes.length >= 7 && bytes[1] === 10 && view.getUint32(3, true) === 33854624)
        this.active = { code: 33854624, controller: 0, location: 4, sequence: 0 };
      if (message.opcode === 2 && bytes.length >= 7 && bytes[1] === 3 && bytes[2] === 0)
        this.hint = view.getUint32(3, true);
      if (message.opcode === 2 && bytes.length >= 7 && bytes[1] === 11 && this.resolving !== undefined) {
        const imperm = this.chains.get(this.resolving);
        if (imperm?.card === 10045474 && !imperm.disabled) {
          const mask = view.getUint32(3, true);
          for (let sequence = 0; sequence < 5; sequence++)
            if (mask === 1 << (8 + sequence)) this.impermChains.set(this.resolving, imperm.owner === 0 ? sequence : 4 - sequence);
        }
      }
      if (message.opcode === 50 && bytes.length >= 13 && bytes[6] === 64 && bytes[9] === 0 && bytes[10] === 16)
        this.sentExtraThisTurn.add(view.getUint32(1, true) & 0x7fffffff);
      if (
        message.opcode === 50 &&
        bytes.length >= 13 &&
        (view.getUint32(1, true) & 0x7fffffff) === 10045474 &&
        bytes[10] === 8
      )
        this.impermFromHand.set(bytes[9], bytes[6] === 2 && !!(bytes[12] & 5));
      if (message.opcode === 70 && bytes.length >= 17) {
        if ((view.getUint32(1, true) & 0x7fffffff) === 43331750 && bytes[9] === 0) this.copiedChains.set(bytes[16], this.copiedFusion);
        const card = artworkCode(view.getUint32(1, true) & 0x7fffffff);
        const description = view.getUint32(12, true);
        if (card === 10045474) {
          const sequence = bytes[10] === 8 ? bytes[11] : bytes[7];
          if (bytes[6] === 8 && sequence < 5 && !this.impermFromHand.get(bytes[9]))
            this.impermChains.set(bytes[16], bytes[9] === 0 ? sequence : 4 - sequence);
          this.impermFromHand.delete(bytes[9]);
        }
        if (bytes[9] === 0) {
          this.used.add(`${card}:${bytes[6]}:${description}`);
          if (card === C.quem && description === C.quem * 16) this.quemSummonPending = false;
        }
        this.chains.set(bytes[16], {
          counterTarget: bytes[9] === 0 && card === this.pendingCounterCard ? this.pendingCounter : undefined,
          card,
          description,
          disabled: this.namedNegation.active(card, state.turn),
          effect: Math.max(0, description - card * 16),
          owner: bytes[9],
          location: bytes[6],
          sequence: bytes[7],
          key: String(message.index),
        });
        if (bytes[9] === 0 && card === this.pendingCounterCard) {
          this.pendingCounter = undefined;
          this.pendingCounterCard = 0;
        }
      }
      if (message.opcode === 60 && bytes[5] === 0) this.normal = true;
      if ([60, 62].includes(message.opcode) && bytes[5] === 0 && (view.getUint32(1, true) & 0x7fffffff) === C.quem)
        this.quemSummonPending = true;
      if (message.opcode === 54 && bytes[5] === 0 && bytes[6] === 4) this.normal = true;
      if (message.opcode === 40) {
        this.used.clear();
        this.sentExtraThisTurn.clear();
        this.normal = false;
        this.nadir = false;
        this.drawTaxes.clear();
        this.drawLocked = this.fusionLock = false;
        this.blockedColumns.clear();
        this.battleAttacker = this.battleTarget = undefined;
      }
      if ([75, 76].includes(message.opcode)) {
        const chain = this.chains.get(bytes[1]);
        if (chain) chain.disabled = true;
        if (message.opcode === 75) this.activationNegated.add(bytes[1]);
        if (message.opcode === 76 && chain?.owner === 0 && [C.fusion,6498706].includes(chain.card)) this.fusionLock = true;
      }
      if (message.opcode === 83 && bytes.length >= 2) {
        const chain = [...this.chains.values()].at(-1);
        if (chain && this.resolving === undefined)
          for (let at = 2; at + 3 < bytes.length; at += 4)
            chain.targets = [
              ...(chain.targets ?? []),
              { controller: bytes[at], location: bytes[at + 1], sequence: bytes[at + 2] },
            ];
      }
      if (message.opcode === 110 && bytes.length >= 9) {
        if (bytes[1] === 0 && (this.battleAttacker?.location !== bytes[2] || this.battleAttacker.sequence !== bytes[3]))
          this.battleAttacker = { controller: 0, location: bytes[2], sequence: bytes[3] };
        if (bytes[1] !== 0) this.battleAttacker = undefined;
      }
      if ([41, 111, 112, 114].includes(message.opcode))
        this.battleAttacker = this.battleTarget = undefined;
      if (message.opcode === 72) {
        this.resolving = bytes[1];
        this.selectionCount = 0;
      }
      if (message.opcode === 73) {
        const effect = this.chains.get(bytes[1]);
        if (effect?.owner === 0 && (effect.card === 1984618 || effect.card === 95679145 && effect.location === 4) && !effect.disabled) this.nadir = true;
        if (this.impermChains.has(bytes[1]) && !effect?.disabled)
          this.blockedColumns.add(this.impermChains.get(bytes[1])!);
        if (effect && !effect.disabled && effect.card === DRAW_HAND_TRAPS.droll) this.drawLocked = true;
        if (effect?.owner === 1 && isDrawTax(effect.card) && !effect.disabled) this.drawTaxes.set(effect.card,(this.drawTaxes.get(effect.card)??0)+1);
        if (effect?.owner === 0 && [C.fusion, 6498706].includes(effect.card) && !this.activationNegated.has(bytes[1]))
          this.fusionLock = true;
        if (effect) effect.resolved = true;
        this.resolving = undefined;
      }
      if (message.opcode === 74 || message.opcode === 40) {
        this.chains.clear();
        this.copiedChains.clear();
        this.active = undefined;
        this.resolving = undefined;
        this.pendingCounter = undefined;
        this.impermChains.clear();
        this.activationNegated.clear();
        this.calledTarget = undefined;
      }
    }
    this.cursor = messages.length;
    const prompt = state.prompt;
    if (!prompt || prompt.player !== 0 || prompt.retry) return;
    const cardDecision = this.cardPolicy.answer(state, messages);
    if (cardDecision) return cardDecision;
    const cards: Card[] = state.cards;
    const own = cards.filter(c => c.controller === 0);
    const enemy = cards.filter(c => c.controller === 1 && [4, 8].includes(c.location));
    const fusionEnemies = enemy.filter(publicOpponentFusionMaterial);
    const has = (code: number, location = 2) => own.some(c => c.code === code && c.location === location);
    const inDeck = (code: number) => has(code, 1) ||
      (!own.some(c => c.location === 1 && c.code) &&
        this.deck.main.filter(id => id === code).length > own.filter(c => c.location !== 1 && c.code === code).length);
    const hand = own.filter(c => c.location === 2);
    const field = own.filter(c => c.location === 4);
    const grave = own.filter(c => c.location === 16);
    const used = (code: number, loc?: number) =>
      [...this.used].some(k => k.startsWith(`${code}:`) && (loc === undefined || k.startsWith(`${code}:${loc}:`)));
    const darkMaterial = [...hand, ...grave, ...field]
      .filter(
        c =>
          c.location === 16 ||
          c.code === 19096726 ||
          (c.location === 4 && [C.aluber, C.kitt].includes(c.code) && used(c.code, 4)),
      )
      .some(
        c =>
          c.code !== C.albaz &&
          c.code !== C.mirrorjade &&
          c.code !== C.albion &&
          (c.attribute ?? 0) === 32 &&
          (c.type ?? 0) & 1,
      );
    const albazSupply = own.some(
      c => [1, 2, 4].includes(c.location) && (c.code === C.albaz || (c.location === 4 && c.alias === C.albaz)),
    );
    const lubellionCostReady = (zones: number[]) => {
      const outsideHand = own.filter(c => zones.includes(c.location) && ![38811586, 3410461].includes(c.code));
      const needsHandAlbaz = !outsideHand.some(c => c.code === C.albaz || c.alias === C.albaz);
      const needsHandDark = !outsideHand.some(
        c =>
          (c.type ?? 0) & 1 &&
          c.attribute === 32 &&
          c.code !== C.albaz &&
          c.alias !== C.albaz &&
          c.code !== C.mirrorjade,
      );
      return hand.length > Number(needsHandAlbaz) + Number(needsHandDark);
    };
    const readyFusion = !this.nadir && albazSupply && !used(C.fusion) && (has(C.fusion) || has(C.fusion, 8));
    const readySearch = !this.normal && [C.aluber, C.kitt].some(code => has(code) && !used(code, 4));
    const bodies = [...hand, ...field].filter(c => (c.type ?? 0) & 1);
    const removalValue = (c: Card) =>
      publicFieldRemovalValue(c, undefined, { mode: 'banish', cards, chains: [...this.chains.values()] });
    const chains = [...this.chains.values()];
    const latest = chains.at(-1);
    const below = [...this.chains.entries()].filter(([i,e])=>!e.resolved&&!e.disabled&&
      (this.resolving===undefined||i<this.resolving)).map(([,e])=>e);
    const stops = (c:Card, mode:'banish'|'return'='banish') =>
      publicRemovalInterruptionValue(c,{mode,cards,chains:below});
    const ownBodyCost = (c:Card) => (c.status??0)&1?25:
      (c.code===C.mirrorjade?175:kingProtectedFusions.has(c.code)?110:
        [C.aluber,C.kitt].includes(c.code)&&used(c.code,4)?25:55)+(c.attack??0)/100;
    const compulsoryBattle = enemy.some(c => c.location === 8 && c.code === 65261141 &&
      ((c.position ?? 0) & 5) && !((c.status ?? 0) & 1));
    const attackValue = (attacker: Card, target: Card) => {
      const value = publicBattleAttackValue(attacker, target, { cards });
      if (value > 0 && !(compulsoryBattle && yubel.has(target.code) && ((target.position ?? 0) & 5))) {
        const damage = ((target.position ?? 0) & 1) ? (attacker.attack ?? 0) - (target.attack ?? 0) : 0;
        if (damage >= (state.lp?.[1] ?? 8000)) return 10000 + damage;
        const tradesBoss = ((target.position ?? 0) & 1) && attacker.attack === target.attack &&
          kingProtectedFusions.has(attacker.code);
        if (!tradesBoss) return value;
      }
      const power = (target.position ?? 0) & 12 ? target.defense ?? 0 : target.attack ?? 0;
      const attack = attacker.attack ?? 0;
      const reflected = ((target.position ?? 0) & 5) && (compulsoryBattle && yubel.has(target.code) ||
        !((target.status ?? 0) & 1) && yubel.has(target.code)) ? attack : 0;
      return -1 - 1000 * (Math.max(0, power - attack) + reflected) - ownBodyCost(attacker);
    };
    const sameSlot = (a: PublicTarget, b: PublicTarget) =>
      a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;
    const detail = (c: Card) => ({ ...c, ...cards.find(o => o.code === c.code && sameSlot(o, c)) });
    const currentAttacker = () => {
      const declared = this.battleAttacker;
      return declared && field.find(c => sameSlot(c, declared) && (declared.code === undefined || c.code === declared.code));
    };
    const luluNegationValue = (c: Card) => {
      if (!((c.position ?? 0) & 5)) return -Infinity;
      const type = c.type ?? 0;
      const trapMonster = !!(type & 0x100);
      if (!trapMonster && ((c.status ?? 0) & 1 || !(type & (0x2 | 0x4 | 0x20)))) return -Infinity;
      return c.controller === 1
        ? 100 + publicNegationTargetValue(c, { cards, chains: below, targeted: false }) +
            Number(below.some(e => e.owner === 1 && e.card === c.code && e.location === c.location && e.sequence === c.sequence)) * 200
        : c.location === 4 ? -ownBodyCost(c) : -250;
    };
    const blockedSpell = (c: Card) => c.location === 8 && c.code !== 10045474 && this.blockedColumns.has(c.sequence);
    const directLethal = state.turnPlayer===0&&state.turn>1&&[4,8].includes(state.phase)&&
      !enemy.some(c=>c.location===4)&&field.reduce((n,c)=>n+((c.position??0)&1?(c.attack??0):0),0)>=(state.lp?.[1]??8000);
    const returnValue = (c:Card) => c.controller===1
      ? publicFieldRemovalValue(c,undefined,{mode:'return',targeted:false,cards,chains:below})+stops(c,'return')
      : (c.code===C.aluber&&!this.normal&&used(c.code,4)?15:0)-ownBodyCost(c);
    const pairs = [...fusionEnemies,...field.filter(c=>((c.position??0)&5)&&c.code!==38811586)];
    const pairValue = (target:number, a:Card,b:Card) => {
      if(a===b||a.controller===0&&b.controller===0)return -Infinity;
      const valid = target===11765832
        ? !!a.attribute && !!a.race && a.attribute===b.attribute&&a.race===b.race&&a.code!==b.code
        : target===54757758?!!a.attribute&&!!a.race&&!!b.race&&a.attribute===b.attribute&&a.race!==b.race
        : target===69946549 && (!!((a.type??0)&0x40)&&b.attribute===32||!!((b.type??0)&0x40)&&a.attribute===32);
      return valid ? [a,b].reduce((n,c)=>n+(c.controller===1?removalValue(c)+stops(c):-ownBodyCost(c)),0) : -Infinity;
    };
    const superPolyValue = (target:number) => Math.max(-Infinity,...pairs.flatMap((a,i)=>pairs.slice(i+1).map(b=>pairValue(target,a,b))));
    const revivalTarget = (card:Card) => calledRevivalTargetInstance(card,{cards,chains});
    const drawCost = (...zones:number[]) => this.drawLocked?0:zones.reduce((n,loc)=>n+
      (this.drawTaxes.get(HAND_TRAPS.maxx)??0)+
      (this.drawTaxes.get(loc===2?DRAW_HAND_TRAPS.purulia:loc===16||loc===32?DRAW_HAND_TRAPS.nyalus:DRAW_HAND_TRAPS.fuwalos)??0),0);
    const liveBoss = field.some(c=>[C.mirrorjade,51409648,38811586].includes(c.code)&&!((c.status??0)&1));
    const fusionLock = this.fusionLock || chains.some(e=>e.owner===0&&[C.fusion,6498706].includes(e.card)&&!e.disabled&&!e.resolved);
    const assessment = latest?.owner === 1 ? assessPublicEffect(latest, { cards, lp: state.lp }) : undefined;
    const threat = assessment?.priority ?? 0;
    const columnValue = (sequence: number) =>
      cards.reduce((value, c) => {
        if (
          ![4, 8].includes(c.location) ||
          !((c.position ?? 0) & 5) ||
          (c.controller === 0 && c.location === 4 && c.code === 1906812)
        )
          return value;
        const ownColumn = c.location === 4 && c.sequence >= 5 ? (c.sequence === 5 ? 1 : 3) : c.sequence;
        if ((c.controller === 0 ? ownColumn : 4 - ownColumn) !== sequence) return value;
        return (
          value +
          (c.controller === 1
            ? publicFieldRemovalValue(c, undefined, {
                mode: 'destroy',
                targeted: false,
                cards,
                chains: [...this.chains.values()],
              })
            : -80 - (c.attack ?? 0) / 100)
        );
      }, 0);
    const usefulDestruction = enemy.some(c => {
      const value = publicFieldRemovalValue(c, undefined, {
        mode: 'destroy',
        targeted: true,
        cards,
        chains: [...this.chains.values()],
      });
      return (
        value > 0 &&
        (state.turnPlayer === 0 ||
          value >= 90 ||
          (!!assessment?.removalStops && c.code === latest?.card && c.location === latest?.location))
      );
    });
    const canSummon = (...zones:number[]) => {
      const draws=drawCost(...zones);
      return draws===0 || !liveBoss&&draws<=2 || threat>=110&&!latest?.disabled;
    };
    const stopSummoning = !canSummon(64);
    const cheapSynchro = field.some(c=>[C.cartesia,C.quem].includes(c.code)&&((c.position??0)&5)&&(c.level??4)===4)&&
      field.some(c=>((c.position??0)&5)&&c.level===8&&!((c.type??0)&0x1000)&&ownBodyCost(c)<155);
    const synchroValue = !this.nadir&&!fusionLock&&cheapSynchro&&canSummon(64)&&!directLethal
      ? readyFusion?89:106 : -1;
    const reviveValue = (c: Card) => c.code === 35984222 ? -1000 :
      c.code === C.mirrorjade && !has(c.code, 4) ? 500 :
      c.code === C.aluber && !used(c.code, 4) ? 450 :
      c.code === C.quem && !has(c.code, 4) ? 400 :
      c.code === C.cartesia && !has(c.code, 4) ? 350 :
      c.code === C.albaz && fusionEnemies.length && hand.length ? 380 :
      c.code === 33854624 ? 300 : Math.min(250, (c.attack ?? 0) / 20);
    const ecclesiaPresent = own.some(c => (c.location === 16 || c.location === 4 && ((c.position ?? 0) & 5)) &&
      [55273560, 55273561, 55273562, 60303688, 60303689, 78397661].includes(c.code));
    const fallenRevive = ecclesiaPresent && field.length < 5 && grave.some(c => reviveValue(c) >= 300);
    const fallenRemove = has(C.albion, 64) && enemy.some(c => [4, 8].includes(c.location) &&
      ((c.position ?? 0) & 5) && publicFieldRemovalValue(c, undefined, {mode: 'destroy', targeted: true, cards}) > 0);
    const banishmentEnemyRoute = (code: number) => code === 69946549 ? superPolyValue(code)>20 :
      code === C.mirrorjade && has(C.albaz, 4) && fusionEnemies.some(c => ((c.type ?? 0) & 0x4802040) !== 0);
    const mudAttribute = [...field].filter(c => c.code !== 54757758 && ((c.position ?? 0) & 5) && c.attribute)
      .sort((a, b) => (b.attack ?? 0) - (a.attack ?? 0))[0]?.attribute;
    const dropletCostValue = (c: Card) => {
      if (c.controller !== 0 || ![2, 4, 8].includes(c.location) || c.code === 24299458) return -1000;
      if (c.code === 60242223 && !used(c.code, 16)) return 120;
      if (c.code === C.opening && !has(c.code, 16)) return 110;
      if (c.code === C.retribution && !has(c.code, 16)) return 100;
      if (c.location === 2 && hand.filter(x => x.code === c.code).length > 1) return 80;
      if (c.location === 4 && c.code === C.aluber && used(c.code, 4)) return 60;
      return -100;
    };
    const dropletTargets = enemy.filter(c => c.location === 4 && ((c.position ?? 0) & 5) &&
      ((c.type ?? 0) & 0x20) && !((c.status ?? 0) & 1) && (publicNegationTargetValue(c, {cards, targeted: false}) > 0 ||
        latest?.owner === 1 && latest.location === 4 && !latest.disabled && latest.card === c.code && latest.sequence === c.sequence));
    const emit = (answer: any, reason: string, details?: unknown) => {
      this.trace.push({
        turn: state.turn,
        opcode: prompt.opcode,
        source: this.resolving === undefined ? this.active?.code : this.chains.get(this.resolving)?.card,
        hint: this.hint,
        phase: state.phase,
        resolving: this.resolving,
        candidates: prompt.cards ?? prompt.choices,
        hand: hand.map(c => c.code),
        field: field.map(c => c.code),
        grave: grave.map(c => c.code),
        enemy,
        details,
        answer,
        reason,
      });
      return { answer, reason };
    };
    const albionFollowUp = () => [C.fusion, C.red, C.retribution, C.lost, 19271881, 32756828].some(inDeck);
    const summonedAlbazPayoff = () => inDeck(C.albaz) && fusionEnemies.length > 0 && hand.length > 0;
    const endPhaseSendValue = (c: Card) => {
      if (used(c.code, 16) || this.sentExtraThisTurn.has(c.code)) return 0;
      if (c.code === C.albion && albionFollowUp()) return 150;
      if (c.code === 41373230 && (inDeck(C.quem) && !has(C.quem, 4) || summonedAlbazPayoff())) return 130;
      if (c.code === 1906812 && (inDeck(C.kitt) && !used(C.kitt, 4) || summonedAlbazPayoff())) return 110;
      return 0;
    };
    const friendlyDestroyCost = (c: Card) => {
      const threatened = below.some(e => e.owner === 1 && e.targets?.some(t => sameSlot(c, t)));
      const graveReward = c.code === 60242223 && !used(c.code, 16) ||
        c.code === C.albion && !used(c.code, 16) && albionFollowUp();
      if (graveReward || threatened || assessment?.kind === 'board-clear') return 0;
      return ownBodyCost(c);
    };
    const nadirSendValue = (c: Card) => {
      const openZone = field.filter(x => x.sequence < 5).length < 5;
      const quemOrigin = inDeck(C.quem) ? 1 : has(C.quem) ? 2 : 0;
      const cartesiaOrigin = inDeck(C.cartesia) ? 1 : has(C.cartesia) ? 2 : 0;
      const recover = c.code === 53971455 && !used(c.code, 16) && !this.sentExtraThisTurn.has(c.code) && openZone
        ? quemOrigin && !has(C.quem, 4) && canSummon(quemOrigin) ? 160 :
          cartesiaOrigin && !has(C.cartesia, 4) && canSummon(cartesiaOrigin) ? 120 : 0
        : 0;
      return Math.max(recover, endPhaseSendValue(c));
    };
    const score = (card: Card): number => {
      const code = card.code;
      if (this.namedNegation.active(code, state.turn) || blockedSpell(card)) return -1;
      const eff = (card.description ?? 0) >= code * 16 ? (card.description ?? 0) - code * 16 : 0;
      const actual = own.find(c => c.code === code && c.location === card.location && c.sequence === card.sequence);
      if ([4, 8].includes(card.location) && (actual?.status ?? 0) & 1) return -1;
      if ([42141493, 84192580, 87126721].includes(code))
        return state.turnPlayer === 1 && [1, 2, 4].includes(state.phase) &&
          !own.some(c => [4, 8].includes(c.location)) ? 120 : -1;
      if (code === 94145021) return state.turnPlayer === 1 && ![256,512].includes(state.phase) ? 120 : -1;
      if (code === 24224830 && revivalTarget(card)) return 124;
      // Regained's legal native offers distinguish activation, recycle/draw and revival.
      if (code === 34090915) return card.location === 2 ? 117 : 100;
      if (code === 1475311) return hand.some(c => c.attribute === 32 && c.code !== code) ? 116 : -1;
      if (code === 35480699) return state.turnPlayer === 1 && state.phase === 8 && field.length === 0 &&
        enemy.some(c => c.location === 4 && ((c.position ?? 0) & 1) && !((c.type ?? 0) & (0x4000000 | 0x4000)) &&
          (c.attack ?? 0) >= (state.lp?.[0] ?? 8000)) ? 125 : -1;
      if (code === 81555617) return card.location !== 4 ? (stopSummoning ? -1 : 100) :
        state.turnPlayer === 0 && !enemy.some(c => c.location === 4) ? 70 : -1;
      if (code === 19652159) return eff === 2 ? 100 : -1;
      if (code === 72578374) return card.location === 32 ? 70 : usefulDestruction ? 100 : -1;
      if (code === 54757758) return !latest && mudAttribute && mudAttribute !== actual?.attribute ? 70 : -1;
      if (code === 24299458) return own.some(c => dropletCostValue(c) > 0) && dropletTargets.length &&
        (state.turnPlayer === 0 || latest?.owner === 1 && latest.location === 4 && !latest.disabled) ? 126 : -1;
      if (code === 18666161) return eff === 1 ? 120 :
        cards.some(c => c.controller === 1 && c.location === 16 && ((c.type ?? 0) & 0x4802040) &&
          (drawCost(16)===0 || publicGraveRemovalValue(c, {chains: [...this.chains.values()]}) >= 100)) ? 98 : -1;
      if (code === 6855503) return card.location === 16 && canSummon(16) &&
        (state.turnPlayer === 0 || state.phase === 8 && field.length === 0 || state.phase === 512) ? 75 : -1;
      if (code === 6763530) return canSummon(16) && grave.some(c =>
        [C.aluber, C.quem, C.mirrorjade, 18666161, 6855503].includes(c.code) && reviveValue(c) > 0) ? 90 : -1;
      if (code === 30271097) return fallenRemove || fallenRevive ? 118 : -1;
      if (code === 76666602) return card.location === 16 || cards.some(c =>
        [16, 32].includes(c.location) && (c.controller === 1 || c.location === 32 || c.code === C.albaz && !albazSupply)) ? 100 : -1;
      if (code === 89851827) return canSummon(16) ? (grave.some(c => reviveValue(c) >= 400) ? 120 : 80) : -1;
      if (code === 55273560) return card.location === 16 ? 100 :
        !this.nadir && !stopSummoning && !used(C.albaz, 4) && fusionEnemies.length > 0 && hand.length > 0 ? 105 : -1;
      if (code === 95679145) {
        if (card.location === 2) return canSummon(16) && grave.some(c =>
          ((c.type ?? 0) & 0x4802040) && (!this.sentExtraThisTurn.has(c.code) || used(c.code, 16)) &&
          c.code !== C.mirrorjade) ? 15 : -1;
        return this.nadir || (!readyFusion && !readySearch) ? 4 : -1;
      }
      if (code === 35269904) return 119;
      if (code === 43331750) return !this.nadir && has(C.fusion, 16) &&
        own.some(c => c.code === C.albaz && [1, 2, 4].includes(c.location)) &&
        own.some(c => c.location === 64 && [C.albion,C.lubellion,51409648].includes(c.code)) ? 110 : -1;
      if (code === 25311006) return 115;
      if (code === 48130397) return !this.nadir &&
        !directLethal && own.some(c => c.location === 64 && superPolyValue(c.code)>20) &&
        hand.some(c => c.code !== code) ? 125 : -1;
      if (code === 11765832 && card.location === 16) return 100;
      if (code === 69946549) return latest?.owner === 1 && latest.location === 4 ? 105 : -1;
      if (code === 11321089) return 125;
      if (code === 1906812 && card.location === 4)
        return (
          eff === 2
            ? columnValue(actual?.sequence ?? card.sequence) > 0
            : [0, 1, 2, 3, 4].some(sequence => !field.some(c => c.sequence === sequence) && columnValue(sequence) > 0)
        )
          ? 100
          : -1;
      if (code === 38811586) {
        if (card.location===16) {
          const swept=cards.filter(c=>c.location===4&&(c.sequence===2||c.sequence>=5));
          const ownCost=swept.filter(c=>c.controller===0).reduce((n,c)=>n+ownBodyCost(c),0);
          const opposingValue=swept.filter(c=>c.controller===1).reduce((n,c)=>n+
            Math.max(50,publicFieldRemovalValue(c,undefined,{mode:'send',targeted:false,cards})),0);
          return swept.length===4 && field.filter(c=>!swept.includes(c)&&c.sequence<5).length<5 &&
            !directLethal && canSummon(16) && opposingValue-ownCost>25 ? 128 : -1;
        }
        if (card.location === 4 && state.turnPlayer === 1 && grave.some(c => c.code === 35984222) &&
            cards.filter(c => c.location === 16 && (c.type ?? 0) & 1).length >= 2) return 125;
        const revive = cards.filter(c => c.location === 16);
        const fusionRemoval =
          hand.length > 0 &&
          revive.some(c => c.code === C.albaz) &&
          fusionEnemies.some(
            c =>
              c.location === 4 &&
              ((c.type ?? 0) & 0x4802040 ||
                (c.attack ?? 0) >= 2500 ||
                [C.cartesia, C.quem].includes(c.code) ||
                state.phase === 512),
          );
        const restoreMirror =
          revive.some(c => c.code === C.mirrorjade) && !has(C.mirrorjade, 4) && enemy.some(c => c.location === 4);
        const endRecovery =
          state.phase === 512 &&
          revive.some(c => [C.mirrorjade, C.aluber, C.kitt].includes(c.code) && !has(c.code, 4) && !used(c.code, 4));
        return card.location === 4 && state.turnPlayer === 1 && (fusionRemoval || restoreMirror || endRecovery)
          ? 100
          : -1;
      }
      if (code === 92892239)
        return card.location === 16 || (usefulDestruction &&
          field.some(c => c.code !== code && friendlyDestroyCost(c) < 105)) ? 100 : -1;
      if (code === 72272462)
        return card.location !== 4 ||
          enemy.some(c => c.location === 4 && (c.attack ?? 0) > 0 && !((c.type ?? 0) & 0x40))
          ? 90
          : -1;
      if (code === 19271881) return card.location === 16 ? 70 : -1;
      if (code === 32756828)
        return card.location === 16 || state.phase === 512 || (actual?.position ?? 0) & 10
          ? 90
          : usefulDestruction && field.some(c => c.race === 8192)
            ? 95
            : -1;
      if (code === 32731036 && card.location === 2) return 122;
      if (code === 33854624 && card.location !== 2) return 100;
      if (code === 6637331 && card.location === 16) return 100;
      if ([60242223, 33854624, 6637331].includes(code)) {
        if (card.location === 16) return 100;
        const fodder = cards.some(
          c =>
            c.location === 16 &&
            (c.attribute ?? 0) & 48 &&
            (c.type ?? 0) & 1 &&
            ((c.controller === 1 && publicGraveRemovalValue(c, { chains: [...this.chains.values()] }) > 10) ||
              (c.controller === 0 &&
                c.code !== 32731036 &&
                (c.code !== C.albaz || grave.filter(g => g.code === C.albaz).length > 1))),
        );
        const interrupt = cards.some(
          c =>
            c.controller === 1 &&
            c.location === 16 &&
            publicGraveRemovalValue(c, { chains: [...this.chains.values()] }) >= 100,
        );
        return (canSummon(2)||interrupt) &&
          fodder &&
          ((state.turnPlayer === 0 && (enemy.length || has(32731036, 16))) || interrupt)
          ? 108
          : -1;
      }
      if (code === 25451383 && card.location === 2 && has(C.retribution) && !has(C.retribution, 16)) return 118;
      if (code === 25451383)
        return card.location === 2 ||
          has(C.retribution, 1) ||
          (has(C.fusion, 16) && !has(C.retribution, 16)) ||
          (has(C.fusion, 1) && has(C.retribution, 16) && !used(C.retribution, 16)) ||
          (has(C.opening, 1) && !has(C.opening, 16) && field.filter(c => (c.type ?? 0) & 0x40).length >= 2)
          ? 105
          : -1;
      if (code === C.quem && eff === 1)
        return canSummon(16) &&
          grave.some(
            c =>
              (c.code === C.albaz && fusionEnemies.length > 0 && hand.length) ||
              (c.code === C.mirrorjade && !has(c.code, 4)) ||
              (c.code === C.cartesia && !has(c.code, 4)) ||
              ([C.aluber, C.kitt].includes(c.code) && !used(c.code, 4)),
          )
          ? 105
          : -1;
      if ([14558127, 10045474, 24224830, 65681983, 19096726, 17751597, 51409648].includes(code)) {
        if (code === 51409648 && eff === 2) return enemy.some(c => c.location === 4) ? 110 : -1;
        if (card.location === 16 && code === C.retribution) {
          // Quem can send Fusion for this recovery: do not spend Retribution on
          // an already-used Opening before the unused normal summon.
          if (state.turnPlayer === 0 && !readyFusion && !used(C.quem, 4) && !this.normal && has(C.quem) && has(C.fusion, 1) &&
              !has(C.fusion, 16) && !used(C.fusion)) return -1;
          return has(C.fusion, 16) || (!readyFusion && !readySearch && !latest && state.turnPlayer === 0) ? 80 : -1;
        }
        if (card.location === 32 && code === 19096726) return 90;
        if (card.location === 16 && code === 51409648) return 80;
        if (
          code === 10045474 &&
          state.turnPlayer === 0 &&
          !latest &&
          enemy.some(c => publicNegationTargetValue(c, { cards }) > 0)
        )
          return 125;
        return -1;
      }
      if (code === HAND_TRAPS.maxx) return !this.drawLocked && latest?.owner === 1 &&
        !latest.disabled && !latest.resolved && publicEffectSpecialSummons(latest) ? 120 : -1;
      if (code === C.mirrorjade) {
        if (card.location !== 4) return 100;
        const valuable = enemy.some(c => c.location === 4 && removalValue(c) >= 90);
        const interrupts = enemy.some(c=>c.location===4&&stops(c)>0);
        const endangered = [...this.chains.values()].some(
          e =>
            e.owner === 1 &&
            !e.disabled &&
            e.targets?.some(t => t.controller === 0 && t.location === 4 && t.sequence === card.sequence),
        );
        const monsters = enemy.filter(c => c.location === 4);
        if (state.turnPlayer === 1 && state.phase === 512) {
          const followUp = own.some(c => c.location === 64 && endPhaseSendValue(c) > 0);
          const mirror = detail(card);
          const battleThreat = monsters.some(c => ((c.position ?? 0) & 1) &&
            (c.attack ?? 0) >= (mirror.attack ?? 3000)) && !(readyFusion || readySearch);
          return monsters.length && (interrupts || endangered || valuable || battleThreat || followUp ||
            assessment?.kind === 'board-clear') ? 105 : -1;
        }
        return monsters.length &&
          (state.turnPlayer === 0 ||
            interrupts ||
            endangered ||
            assessment?.kind === 'board-clear' ||
            (valuable && (!latest || threat >= 70)))
          ? 105
          : -1;
      }
      const summonZones: Record<number,number[]> = {
        [C.fusion]:[64,64], [C.opening]:[1], [C.cartesia]:card.location===2?[2]:[64],
        [C.red]:[64], 34995106:[64], 6498706:[has(C.cartesia,1)?1:2], [C.kitt]:[2],
      };
      const zones=summonZones[code];
      const dodge=latest?.owner===1&&latest.targets?.some(t=>t.controller===0&&t.location===4);
      if (zones&&card.location!==16&&(code!==C.kitt||card.location===2)&&
          !canSummon(...zones)&&!(dodge&&[C.cartesia,C.red].includes(code))) return -1;
      if (code === C.albaz) return fusionEnemies.length > 0 ? 85 : -1;
      if (code === C.cartesia && card.location === 2) return 116;
      if (code === C.cartesia && card.location === 4) {
        const evadeTarget = latest?.owner === 1 && latest.targets?.some(t => t.controller === 0 && t.location === 4);
        if (latest?.owner === 0) return -1;
        if (
          state.turnPlayer === 1 &&
          !enemy.some(c => c.location === 4) &&
          state.phase !== 8 &&
          !latest?.targets?.some(t => t.controller === 0 && t.location === 4)
        )
          return -1;
        if (state.turnPlayer === 0 && !canSummon(64) && !enemy.some(c => c.location === 4) && !evadeTarget) return -1;
        if (state.turnPlayer === 0 && latest?.owner !== 1 && (readySearch || readyFusion)) return -1;
        const cheap = bodies.filter(
          c => c.code !== C.cartesia && c.code !== C.mirrorjade && (c.attribute ?? 0) & 48 && (c.attack ?? 0) <= 2500,
        );
        return !this.nadir && cheap.length && (!has(24915933, 4) || enemy.length) ? 82 : -1;
      }
      if (code === C.albion && card.location === 4 && has(C.mirrorjade, 4) && enemy.length === 0) return -1;
      if (code === C.lubellion && hand.length === 0) return -1;
      if (code === C.kitt && card.location === 4 && used(C.aluber, 4) && readyFusion) return 60;
      if (code === C.lost) return 115;
      if (code === C.fusion) return 100;
      if ([81439173, 75500286].includes(code)) return !used(C.fusion) ? 120 : 87;
      if (code === 6498706)
        return bodies.some(c => c.code !== C.cartesia && (c.attribute ?? 0) & 48) && !has(C.cartesia, 4)
          ? drawCost(1)>0 && !(readySearch && !readyFusion && !enemy.some(c => c.location === 4))
            ? 92
            : 112
          : 75;
      if (code === C.opening && card.location === 16) return 110;
      if (code === C.opening) return !used(C.aluber, 4) && !has(C.aluber, 4) ? 110 : !has(C.quem, 4) ? 50 : -1;
      if (code === 1984618) return 5;
      if (code === C.red) {
        if (latest?.owner === 0) return -1;
        if (state.turnPlayer === 0 && latest?.owner !== 1 && (readyFusion || readySearch)) return -1;
        const threatened =
          latest?.owner === 1 &&
          (latest.targets?.some(t => t.controller === 0 && t.location === 4) || assessment?.kind === 'board-clear');
        const removesEngine = enemy.some(
          c => c.location === 4 && publicFieldRemovalValue(c, undefined, { mode: 'destroy', cards }) >= 90,
        );
        const recoveredBody = grave.some(redRecoverable) ? 1 : 0;
        if (state.turnPlayer === 0 && state.phase === 4 && has(C.mirrorjade, 4) && !threatened) return -1;
        return !this.nadir &&
          [4, 8, 256].includes(state.phase) &&
          bodies.length + recoveredBody >= 2 &&
          (!has(C.mirrorjade, 4) ||
            bodies.filter(c => c.code !== C.mirrorjade).length + recoveredBody >= 2 ||
            threatened) &&
          (enemy.length || !field.some(c => [C.mirrorjade, 51409648, 38811586].includes(c.code))) &&
          (state.turnPlayer === 0 || threatened || state.phase === 8 || (removesEngine && threat >= 80))
          ? 95
          : -1;
      }
      if (code === 34995106 && card.location !== 16) return !has(C.mirrorjade, 4) || enemy.length ? 65 : -1;
      if (code === 29948294 && card.location !== 16)
        return (readyFusion || readySearch) && prompt.opcode === 16 && state.turnPlayer === 0
          ? -1
          : readyFusion || readySearch
            ? 35
            : 80;
      if (
        [
          C.aluber,
          C.kitt,
          C.quem,
          C.tragedy,
          C.lubellion,
          C.albion,
          C.cartesia,
          24915933,
          41373230,
          53971455,
          1906812,
          3410461,
          18973184,
          81439173,
          75500286,
          6498706,
          34995106,
          25451383,
          32731036,
          60242223,
          29948294,
        ].includes(code)
      )
        return 85;
      return -1;
    };
    const choose = (option: any, reason: string) => {
      this.active = option.card;
      this.calledTarget = revivalTarget(option.card);
      if (option.card.code === 43331750) this.copiedFusion = 0;
      if (option.card.code === 24299458) this.dropletTarget =
        dropletTargets.find(c => latest?.owner === 1 && latest.location === 4 && c.code === latest.card && c.sequence === latest.sequence) ??
        [...dropletTargets].sort((a, b) => publicNegationTargetValue(b, {cards, targeted: false}) - publicNegationTargetValue(a, {cards, targeted: false}))[0];
      this.selectionCount = 0;
      this.fusionTarget = 0;
      this.selectedCard = 0;
      this.target = latest?.owner === 1 ? latest.card : 0;
      this.targetSequence = latest?.owner === 1 ? latest.sequence : undefined;
      if (option.card.code === 10045474 && !latest) {
        const enemyTarget = [...enemy].sort(
          (a, b) => publicNegationTargetValue(b, { cards }) - publicNegationTargetValue(a, { cards }),
        )[0];
        this.target = enemyTarget?.code ?? 0;
        this.targetSequence = enemyTarget?.sequence;
      }
      return emit({ value: option.value }, reason);
    };
    if ([11, 16].includes(prompt.opcode) && latest?.owner === 1) {
      const previous = [...this.chains.values()].at(-2);
      const redundantSearch =
        readyFusion &&
        previous?.owner === 0 &&
        [C.aluber, C.kitt].includes(previous.card) &&
        (latest.card === 14558127 ||
          (latest.card === 10045474 &&
            latest.targets?.some(
              t => t.controller === 0 && t.location === previous.location && t.sequence === previous.sequence,
            )));
      const bindings: Record<number, PublicCounter['capability']['mode']> = {
        14558127: 'deck_effect',
        10045474: 'field_monster',
        24224830: 'named_chain',
        65681983: 'named_chain',
        19271881: 'field_card',
        19096726: 'monster_chain',
        17751597: 'special_summon_effect',
        51409648: 'monster_chain',
      };
      const pendingOwnField = [...this.chains.values()].filter(
        e =>
          e.owner === 0 &&
          !e.disabled &&
          [4, 8].includes(e.location) &&
          own.some(c => c.code === e.card && c.location === e.location && c.sequence === e.sequence),
      );
      const kingPreservesPending =
        pendingOwnField.every(e => kingProtectedFusions.has(e.card)) &&
        new Set(pendingOwnField.map(e => `${e.location}:${e.sequence}`)).size <= 1;
      const answers: PublicCounter[] = (prompt.choices ?? [])
        .filter(
          (o: any) =>
            o.card &&
            ['发动', '连锁发动'].includes(o.label) &&
            bindings[o.card.code] &&
            !redundantSearch &&
            !blockedSpell(o.card) &&
            !this.namedNegation.active(o.card.code, state.turn) &&
            !own.some(
              c =>
                c.code === o.card.code &&
                c.location === o.card.location &&
                c.sequence === o.card.sequence &&
                [4, 8].includes(c.location) &&
                (c.status ?? 0) & 1,
            ) &&
            !(o.card.code === 19271881 && !kingPreservesPending) &&
            !(o.card.code === 19271881 && threat < 100 && enemy.filter(c => (c.position ?? 0) & 5).length < 2) &&
            !(
              o.card.code === 19096726 &&
              state.turnPlayer === 0 &&
              field.some(c => [C.mirrorjade, 51409648, 38811586].includes(c.code)) &&
              [...this.chains.values()].some(
                e => e.owner === 0 && [C.quem, C.kitt, C.tragedy, 1984618].includes(e.card),
              )
            ) &&
            !(o.card.code === 19271881 && o.card.location === 16) &&
            !(o.card.code === C.retribution && o.card.location === 16) &&
            !(o.card.code === 19096726 && o.card.location === 32) &&
            !(o.card.code === 51409648 && o.card.location === 16),
        )
        .map((o: any) => ({
          id: `branded-${o.value}`,
          card: o.card.code,
          value: o.value,
          source: { controller: 0, location: o.card.location, sequence: o.card.sequence },
          capability: {
            mode: bindings[o.card.code],
            cost: o.card.code === 51409648 ? 0 : o.card.code === 19271881 ? 2 : 1,
            flexibility:
              o.card.code === 51409648
                ? 0
                : o.card.code === 19271881
                  ? 4
                  : o.card.code === 14558127
                    ? latest.card === 23434538
                      ? 6
                      : 3
                    : [24224830, 65681983].includes(o.card.code) && latest.card === 23434538
                      ? 0
                      : o.card.code === 10045474
                        ? 1
                        : 2,
          },
          targeted: o.card.code !== 19271881,
          targetKeys: [...this.chains.values()]
            .filter(
              e =>
                e.owner === 1 &&
                (o.card.code === 19271881
                  ? [4, 8].includes(e.location)
                  : o.card.code === 10045474
                    ? e.location === 4 &&
                      cards.some(
                        c => c.controller === 1 && c.location === 4 && c.code === e.card && c.sequence === e.sequence,
                      )
                    : o.card.code === 24224830
                      ? cards.some(c => c.controller === 1 && c.location === 16 && c.code === e.card)
                      : o.card.code === 65681983
                        ? has(e.card, 1)
                        : false),
            )
            .map(e => e.key),
        }));
      for (const answer of answers)
        answer.comboAnswersAfter = new Set(
          answers.filter(other => other.card !== answer.card).map(other => other.card),
        ).size;
      const holdForOpponent =
        state.turnPlayer === 0 &&
        field.length === 0 &&
        !hand.some(c =>
          [C.fusion, C.aluber, C.kitt, C.opening, 6498706, 81439173, 75500286, 1984618, 32731036].includes(c.code),
        );
      const decision = choosePublicCounter(
        [...this.chains.values()],
        answers,
        { cards, lp: state.lp, turn: state.turn, plannedSpecialSummons: holdForOpponent ? false : undefined },
        this.counterPolicy,
      );
      if (decision.action === 'counter') {
        const result = choose(
          prompt.choices.find((o: any) => o.value === decision.value),
          'shared counter capability',
        );
        this.target = decision.card ?? 0;
        this.targetSequence = [...this.chains.values()].find(c => c.key === decision.target)?.sequence;
        this.pendingCounter = decision.target;
        this.pendingCounterCard = this.active!.code;
        return result;
      }
    }
    if (prompt.opcode === 10 && state.turnPlayer === 0) {
      const targets = enemy.filter(c => c.location === 4);
      const compulsory = compulsoryBattle
        ? targets.filter(c => ((c.position ?? 0) & 5) && yubel.has(c.code))
        : [];
      const defenders = compulsory.length ? compulsory : targets;
      const attacks = (prompt.choices ?? []).filter((o: { label: string; card?: Card }) => o.label === '攻击' && o.card)
        .map((o: { card: Card; value: number }) => {
          const attacker = detail(o.card);
          const target = defenders.map(c => ({ c, score: attackValue(attacker, c) })).sort((a, b) => b.score - a.score)[0];
          const direct = !compulsory.length && (o.card.direct || !targets.length);
          const score = direct
            ? (attacker.attack ?? 0) + Number((attacker.attack ?? 0) >= (state.lp?.[1] ?? 8000)) * 10000
            : target?.score ?? -1;
          return { o, target, score };
        }).sort((a: { score: number }, b: { score: number }) => b.score - a.score);
      const best = attacks[0];
      if (best) {
        const transition = prompt.choices.find((o: { label: string }) => ['进入主要阶段 2', '结束回合'].includes(o.label));
        if (best.score <= 0) {
          const action = prompt.choices.filter((o: { label: string; card?: Card }) => o.label === '发动' && o.card)
            .map((o: { card: Card; value: number }) => ({ o, value: score(o.card) }))
            .sort((a: { value: number }, b: { value: number }) => b.value - a.value)[0];
          if (action?.value > 0) return choose(action.o, 'use a live effect before an unsafe battle');
        }
        if (best.score <= 0 && transition) return emit({ value: transition.value }, 'preserve the field against unsafe attacks');
        this.battleAttacker = { ...best.o.card };
        this.battleTarget = best.target?.c;
        return emit({ value: best.o.value }, 'choose the best legal attack and defender');
      }
    }
    if (prompt.opcode === 15 && (Number(prompt.hint) === 549 || this.hint === 549) &&
        isBattleAttackTargetPrompt(state.turnPlayer === 0, state.phase >= 8 && state.phase <= 128,
          this.chains.size, prompt.min, prompt.max, prompt.cards ?? [])) {
      const attacker = currentAttacker();
      if (!attacker) return;
      const planned = this.battleTarget;
      const targets = prompt.cards.map((raw: Card, index: number) => {
        const c = detail(raw);
        return { index, score: attackValue(attacker, c), planned: Number(!!planned && sameSlot(c, planned)) };
      }).sort((a: { score: number; planned: number }, b: { score: number; planned: number }) =>
        b.score - a.score || b.planned - a.planned);
      if (targets[0].score <= 0 && prompt.cancelable)
        return emit({ cancel: true }, 'withdraw the attack after the legal defenders became unsafe');
      return emit({ indices: [targets[0].index] }, 'recompute the safest defender from the native candidates');
    }
    if ([11, 16].includes(prompt.opcode)) {
      const ranked = (prompt.choices ?? [])
        .filter((o: any) => o.card)
        .map((o: any) => {
          let value = -1;
          if (['发动', '连锁发动'].includes(o.label)) value = score(o.card);
          if (o.label === '通常召唤')
            value =
              o.card.code === C.aluber && !used(C.aluber, 4)
                ? 105
                : o.card.code === C.kitt && !used(C.kitt, 4) && !readyFusion
                  ? 95
                  : o.card.code === C.quem
                    ? 85
                    : o.card.code === C.cartesia && bodies.length >= 2
                      ? 70
                      : o.card.code === C.albaz &&
                          !stopSummoning &&
                          fusionEnemies.some(
                            c => (c.attribute ?? 0) & 48 || (c.type ?? 0) & 0x4802040 || (c.attack ?? 0) >= 2500,
                          )
                        ? 98
                        : -1;
          if (o.label === '通常召唤' && o.card.code === 55273560 && !this.nadir && !stopSummoning && fusionEnemies.length && hand.length > 1) value = 98;
          if (o.label === '通常召唤' && o.card.code === C.cartesia && readyFusion) value = 110;
          if (o.label === '通常召唤' && o.card.code === C.quem && readyFusion && !has(C.quem, 4)) value = 111;
          if (
            o.label === '通常召唤' &&
            o.card.code === C.kitt &&
            !used(C.kitt, 4) &&
            readyFusion &&
            !has(C.lost, 8) &&
            !has(C.lost)
          )
            value = 104;
          if (
            o.label === '覆盖怪兽' &&
            o.card.code === C.albaz &&
            has(3410461, 64) &&
            fusionEnemies.some(c => c.race === 8192)
          )
            value = 130;
          if (o.label === '特殊召唤' && [C.kitt, C.cartesia, 32731036, 3410461, 55273560].includes(o.card.code))
            value = o.card.code === 3410461 && enemy.some(c => c.location === 4) ? 120 : 88;
          if (
            o.label === '特殊召唤' &&
            o.card.code === 32731036 &&
            !field.some(c => [60242223, C.albion, C.lubellion].includes(c.code))
          )
            value = -1;
          if (o.label === '特殊召唤' && o.card.code===53971455 && o.card.location===64) value=synchroValue;
          if (o.label === '特殊召唤' && !canSummon(o.card.location)) value = -1;
          if (o.label === '通常召唤') value=guardNormalSummon(o.card.code,
            cards.find(c=>c.controller===0&&c.location===o.card.location&&c.sequence===o.card.sequence)?.level??o.card.level??0)??value;
          if (
            o.label === '覆盖魔法／陷阱' &&
            [C.red, 10045474, 24224830, 65681983, C.retribution, 32756828, 19271881, 43331750, 48130397, 30271097, 6763530, 24299458].includes(o.card.code)
          )
            value = 1;
          if (o.label === '覆盖魔法／陷阱' && o.card.code === 35480699 && field.length === 0 &&
              enemy.some(c => c.location === 4 && ((c.position ?? 0) & 1) && !((c.type ?? 0) & (0x4000000 | 0x4000)) &&
                (c.attack ?? 0) >= (state.lp?.[0] ?? 8000))) value = 1;
          return { o, value };
        })
        .sort((a: any, b: any) => b.value - a.value);
      if (ranked[0]?.value >= 0) return choose(ranked[0].o, 'branded development action');
      if (prompt.opcode === 16 && prompt.forced) {
        const required = prompt.choices.find((o: any) => o.card?.forced) ?? ranked[0]?.o;
        if (required) return choose(required, 'native mandatory trigger');
      }
      if (prompt.opcode === 16 && !prompt.forced) return emit({ value: -1 }, 'reserve effect');
      // Generic support owns repositioning and phase transitions after our
      // card actions. Advancing here would strand prior-turn defenders.
      return;
    }
    if (prompt.opcode === 12) {
      const { code, location } = prompt.card;
      const nested = prompt.card.description;
      let description = prompt.description ?? (typeof nested === 'number' ? nested : undefined);
      if (description === 221) {
        if (code === C.quem) description = code * 16 + (this.quemSummonPending ? 0 : 1);
        // The native single-trigger prompt uses 221 for destroyed and battle-destroying events.
        if (code === 19652159 && [16, 32].includes(location)) description = code * 16 + 2;
        if (code === 18666161 && location === 4 && state.phase >= 8 && state.phase <= 128)
          description = code * 16 + 1;
      }
      const card = { ...prompt.card, description };
      const accept = score(card) >= 0;
      if (code === C.quem) this.quemSummonPending = false;
      return accept
        ? choose({ card, value: 1 }, 'branded trigger')
        : emit({ value: 0 }, 'decline trigger');
    }
    const rawContext = this.resolving === undefined ? this.active?.code : this.chains.get(this.resolving)?.card;
    const context = rawContext === 43331750 && this.resolving !== undefined
      ? this.copiedChains.get(this.resolving) || rawContext : rawContext;
    const counterKey =
      this.resolving === undefined ? this.pendingCounter : this.chains.get(this.resolving)?.counterTarget;
    const counterTarget = [...this.chains.values()].find(c => c.key === counterKey);
    if (counterTarget) {
      this.target = counterTarget.card;
      this.targetSequence = counterTarget.sequence;
    }
    if (prompt.opcode === 19) {
      const body = cards.find(c => c.code === prompt.code);
      const attack = body?.attack ?? 0,
        defense = body?.defense ?? 0;
      const enemyAttack = Math.max(0, ...enemy.filter(c => c.location === 4).map(c => c.attack ?? 0));
      const defend =
        ((state.turn === 1 || state.turnPlayer === 1 || state.phase >= 256) && defense >= attack) ||
        (state.turnPlayer === 1 && enemyAttack > attack);
      const option = prompt.choices.find((o: any) => o.value === (defend ? 4 : 1)) ?? prompt.choices[0];
      return emit({ value: option.value }, 'summon position from public battle values');
    }
    if (prompt.opcode === 24 && context === 1906812 && prompt.count === 1) {
      const places = prompt.places
        .map((place: any, index: number) => ({ index, value: columnValue(place.sequence) }))
        .sort((a: any, b: any) => b.value - a.value);
      return emit({ indices: [places[0].index] }, 'Sprind column destruction after friendly cost');
    }
    if (prompt.opcode === 18 && prompt.count >= 1) {
      const places = prompt.places.map((place: any, index: number) => ({ place, index }));
      const scorePlace = (place: any) =>
        place.location === 8
          ? (this.blockedColumns.has(place.sequence) ? -1000 : 0) -
            (enemy.some(c => c.location === 8 && c.sequence === 4 - place.sequence) ? 20 : 0)
          : 0;
      places.sort((a: any, b: any) => scorePlace(b.place) - scorePlace(a.place));
      return emit({ indices: places.slice(0,prompt.count).map((x:{index:number})=>x.index) }, 'place outside publicly disabled spell columns');
    }
    if (prompt.opcode === 13) {
      if([30,31].includes(prompt.description)&&state.turnPlayer===0&&state.phase>=8&&state.phase<=128&&this.battleAttacker){
        const attacker = currentAttacker();
        const targets = enemy.filter(c => c.location === 4);
        this.battleTarget = undefined;
        return emit({value:Number(!!attacker && (prompt.description === 31 ? (attacker.attack ?? 0) > 0 :
          !targets.length || targets.some(t => attackValue(attacker, t) > 0)))},
          'recheck the current defender after a battle replay');
      }
      if (context===51409648 && prompt.description===51409648*16+2)
        return emit({value:Number(enemy.some(c=>c.location===4&&returnValue(c)>25))},'bounce a valuable opposing monster after Rindbrumm negates');
      if (context === 6763530) return emit({value: !this.nadir && !stopSummoning && own.some(c => c.location === 64 && banishmentEnemyRoute(c.code)) ? 1 : 0}, 'Banishment fuses only with enemy material opportunity');
      if (context === 53971455 && prompt.description === 53971455 * 16 + 2)
        return emit({ value: Number(enemy.some(c => luluNegationValue(c) > 0)) }, 'preserve our field during Luluwalilith negation');
      return emit({ value: 1 }, 'continue effect');
    }
    if (prompt.opcode === 14) {
      const optionId = (o: { descriptionId?: number; label: string }) => o.descriptionId ?? Number(o.label);
      if (context === 18666161) return emit({value: (prompt.choices.find((o: any) =>
        optionId(o) === ((stopSummoning || drawCost(16)>0) ? 1192 : 1152)) ?? prompt.choices[0]).value}, 'Proskenion steal or banish by legal mode');
      if (context === 30271097) return emit({value: (prompt.choices.find((o: any) =>
        optionId(o) === 30271097 * 16 + (fallenRemove ? 1 : 2)) ?? prompt.choices[0]).value}, 'Fallen and Virtuous removal mode');
      if (context === 35269904) return emit({value: (prompt.choices.find((o: any) => optionId(o) === 1190) ?? prompt.choices[0]).value}, 'Thrust add when legally offered');
      if (context === 25311006) {
        const draw = prompt.choices.find((o: any) => optionId(o) === 25311006 * 16);
        const control = prompt.choices.find((o: any) => optionId(o) === 25311006 * 16 + 1);
        return emit({ value: (draw ?? control ?? prompt.choices[0]).value }, 'Talent recovery mode from legal options');
      }
      const mode =
        [41373230, 72272462].includes(context ?? 0) &&
        this.selectedCard === C.albaz &&
        (!fusionEnemies.length || hand.length === 0)
          ? 1190
          : context === C.albion &&
              [C.red, C.retribution, 19271881, 32756828, 24224830, 65681983, 29948294].includes(this.selectedCard) &&
              state.turnPlayer === 0
            ? 1153
            : 1152;
      return emit(
        { value: prompt.choices.find((o: any) => optionId(o) === mode)?.value ?? prompt.choices[0].value },
        'effect-specific add, set or summon mode',
      );
    }
    if (prompt.opcode === 141 && context === 54757758 && prompt.count === 1) {
      const i = prompt.choices.findIndex((o: any) => o.value === mudAttribute);
      return emit({indices: [i >= 0 ? i : 0]}, 'Mudragon protects the strongest allied attribute');
    }
    if (prompt.opcode === 142 && this.target) return emit({ value: this.target }, 'declare public chain card');
    if (prompt.opcode === 23) {
      return emit({indices: this.sumMaterials(prompt, ownBodyCost)}, 'satisfy the native summon material total');
    }
    if (prompt.opcode===15&&context===24224830&&this.calledTarget) {
      const t=this.calledTarget;
      const index=prompt.cards.findIndex((c:Card)=>c.code===t.code&&c.controller===t.controller&&c.location===t.location&&c.sequence===t.sequence);
      if(index<0)throw new Error('Albaz: Called by the Grave revival target is missing');
      return emit({indices:[index]},'banish the exact opposing revival target');
    }
    if ([15, 26].includes(prompt.opcode) && context) {
      if (
        prompt.opcode === 26 &&
        prompt.finishable &&
        !(context === 3410461 && prompt.cards.some((c: Card) => c.controller === 1))
      )
        return emit({ cancel: true }, 'complete legal fusion materials');
      const resolvingEffect = this.resolving === undefined ? this.active : this.chains.get(this.resolving);
      const sourceLocation = resolvingEffect?.location;
      const sourceDescription = resolvingEffect?.description ?? 0;
      const sourceEffect =
        sourceDescription >= context * 16 && sourceDescription < context * 16 + 16
          ? sourceDescription - context * 16
          : 0;
      const rank = (card: Card): number => {
        const code = card.code;
        if (context === 53971455 && this.hint === 573) return luluNegationValue(detail(card));
        if (context===51409648 && card.location===4 && this.hint===505) return returnValue(card);
        if (context===C.mirrorjade && card.controller===1 && card.location===4)
          return 500+removalValue(card)+stops(card)*5;
        if (context===48130397 && card.location===4 && this.fusionTarget) {
          const actual=pairs.find(c=>c.controller===card.controller&&c.sequence===card.sequence&&c.code===code)??card;
          const selected:Card[]=(prompt.selected?.length?prompt.selected:this.fusionMaterials)
            .map((p:Card)=>pairs.find(c=>c.controller===p.controller&&c.sequence===p.sequence&&c.code===p.code)??p);
          return Math.max(-1000,...(selected.length?selected:pairs).map(c=>pairValue(this.fusionTarget,actual,c)))+Number(card.controller===1);
        }
        if ([81555617, 19652159].includes(context) && this.hint === 509) return reviveValue(card);
        if (context === 72578374) return this.hint === 502 ?
          (card.controller === 1 ? publicFieldRemovalValue(card, undefined, {mode: 'destroy', targeted: true, cards}) : -1000) :
          code === C.albaz ? 100 : 10;
        if (context === 24299458) {
          if (this.hint === 504) return dropletCostValue(card);
          return card.controller === 1 ? (code === this.dropletTarget?.code && card.sequence === this.dropletTarget?.sequence ? 1000 : 0) +
            publicNegationTargetValue(cards.find(c => c.controller === card.controller && c.location === card.location && c.sequence === card.sequence) ?? card, {cards, targeted: false}) : -1000;
        }
        if (context === 18666161 && card.location === 16) return card.controller === 1 ?
          300 + publicGraveRemovalValue(card, {chains: [...this.chains.values()]}) + reviveValue(card) / 10 : -1000;
        if (context === 6763530 && this.hint === 509) {
          if (card.location === 16) return reviveValue(card);
          if (card.location === 64) return banishmentEnemyRoute(code) ? 1000 : -100;
        }
        if (context === 95679145) {
          if (this.hint === 503) return this.sentExtraThisTurn.has(code) && !used(code, 16) ? -1000 :
            code === C.mirrorjade ? -500 : 100;
          if (this.hint === 504) return this.sentExtraThisTurn.has(code) || used(code, 16) ? -100 :
            code === C.albion ? 500 : code === 53971455 ? 450 : code === 41373230 ? 400 : 10;
        }
        if (context === 55273560 && this.hint === 509) return code === C.albaz ? 500 : 10;
        if (context === 89851827) return reviveValue(card);
        if (context === 76666602) {
          if (this.hint === 507) return card.controller === 1 ?
            300 + publicGraveRemovalValue(card, {chains: [...this.chains.values()]}) :
            code === C.albaz && !albazSupply ? 250 : card.location === 32 ? 200 : -50;
          if (this.hint === 505) return code === C.fusion && !has(code) ? 500 :
            code === C.quem && !has(code, 4) ? 400 : code === C.red ? 350 : code === C.aluber ? 300 : 100;
        }
        if (context === 30271097) {
          if (this.hint === 509) return reviveValue(card);
          if (this.hint === 504) return code === C.albion ? 1000 : -100;
          if (this.hint === 502) return card.controller === 1 ?
            500 + publicFieldRemovalValue(card, undefined, {mode: 'destroy', targeted: true, cards}) : -1000;
        }
        if (context === 34090915) {
          if (this.hint === 509) return code === 33854624 && !used(code, 4) ? 500 :
            code === 6637331 ? 400 : code === 60242223 ? 350 : 100;
          // Legal candidates are the newly banished LIGHT/DARK cards, never hidden identities.
          if (this.hint === 507) return card.controller === 0 ?
            code === C.albaz ? 500 : [C.mirrorjade, C.albion, C.lubellion].includes(code) ? 450 :
              [C.quem, C.cartesia, C.aluber].includes(code) ? 400 : 200 : 100;
        }
        if (context === 43331750 && this.hint === 503) return code === C.fusion ? 1000 : -100;
        if (context === 35269904) {
          const canAdd = enemy.some(c => c.location === 4);
          if (!canAdd) return code === 43331750 && has(C.fusion,16) ? 500 : code === C.retribution ? 300 : code === 10045474 ? 250 : 10;
          return code === C.fusion && !used(C.fusion) && !has(C.fusion) ? 600 :
            code === 25311006 && !used(code) ? 450 : code === 81439173 && !used(C.aluber,4) ? 400 :
            code === 6498706 && !has(C.cartesia,4) ? 350 : code === 1475311 && hand.some(c => c.attribute === 32) ? 300 : 10;
        }
        if (context === 1475311 && this.hint === 503) return code === C.tragedy && !used(code) ? 500 :
          code === 19096726 && !used(code,32) ? 450 : hand.filter(c => c.code === code).length > 1 ? 300 :
          code === C.aluber && !this.normal && !used(code,4) ? -100 : code === C.albaz ? -80 : 100;
        if (
          context === 25451383 &&
          this.hint === 504 &&
          card.location === 2 &&
          code === C.retribution &&
          !has(code, 16) &&
          !stopSummoning
        )
          return 400;
        if (context === 32731036 && this.hint === 500)
          return code === C.albion && !used(C.albion, 16)
            ? 600
            : code === 60242223
              ? 500
              : code === C.albion
                ? 450
                : code === C.lubellion
                  ? 400
                  : -500;
        if (context === C.retribution && this.hint === 507) return card.location === 16 ? 1000 : -100;
        if (context === 38811586) {
          if (cards.some(c => c.location === 16 && c.code === 35984222)) {
            const toOwn = this.hint === 38811586 * 16 + 1;
            if (code === 35984222) return toOwn ? -10000 : 10000;
            return code === C.mirrorjade ? 500 : code === C.albaz && fusionEnemies.length && hand.length ? 450 :
              code === C.quem ? 400 : code === C.cartesia ? 350 : 100;
          }
          const value =
            code === C.albaz && fusionEnemies.length > 0 && hand.length
              ? 400
              : code === C.mirrorjade && !has(code, 4)
                ? 380
                : code === C.quem && !has(code, 4)
                  ? 350
                  : code === C.aluber && !used(code, 4)
                    ? 300
                    : code === C.cartesia
                      ? 280
                      : code === 19096726
                        ? 320
                        : [14558127, 23434538].includes(code)
                          ? 5
                          : 100;
          return prompt.opcode === 26 && this.selectionCount > 0 ? -value : value;
        }
        if (context === 19271881) {
          if (
            [...this.chains.entries()].some(
              ([index, e]) =>
                e.owner === 0 &&
                !e.disabled &&
                e.location === 4 &&
                e.card === code &&
                e.sequence === card.sequence &&
                (this.resolving === undefined || index < this.resolving),
            )
          )
            return 1000;
          return code === C.mirrorjade ? 400 : code === 51409648 ? 350 : 100;
        }
        if (context === 29948294 && card.location === 2 && this.hint === 526)
          return code === 60242223
            ? 350
            : code === 25451383
              ? 330
              : code === C.albaz
                ? 300
                : code === 19096726
                  ? 280
                  : code === C.cartesia && !has(code, 4)
                    ? -100
                    : 10;
        if (context === 29948294 && this.hint === 506)
          return code === C.kitt && !used(code, 4) && !readyFusion
            ? 350
            : code === C.cartesia && !has(code) && !has(code, 4)
              ? 320
              : code === C.quem && !this.normal
                ? 310
                : code === 19096726
                  ? 250
                  : code === C.albaz
                    ? 200
                    : 10;
        if (this.hint === 501 || ([505, 507].includes(this.hint) && card.location === 2)) {
          if (code === C.retribution && !has(C.retribution, 16)) return 250;
          if (code === C.tragedy) return 240;
          if (code === 60242223) return has(32731036, 16) && !(this.hint === 501 && has(C.albion, 4)) ? -70 : 220;
          if (code === C.opening && !has(code, 16) && field.some(c => (c.type ?? 0) & 0x40)) return 230;
          if (code === 34995106 && used(C.fusion)) return 100;
          if (code === C.cartesia && field.some(c => (c.type ?? 0) & 0x40)) return 180;
          if (code === C.fusion && used(code)) return 180;
          if (hand.filter(c => c.code === code).length > 1) return 150;
          if ([C.aluber, C.kitt].includes(code) && (this.normal || used(code, 4))) return 160;
          if ([C.fusion, C.red, C.cartesia].includes(code)) return -100;
          if (code === C.aluber && !this.normal) return -80;
          if (code === C.quem && !this.normal && !has(code, 4)) return -90;
          if ([14558127, 23434538, 10045474, 24224830, 65681983, 19096726].includes(code)) return -40;
          return 30;
        }
        const actual = own.find(c => c.code === code && c.location === card.location && c.sequence === card.sequence);
        if (
          context === 24915933 &&
          this.hint === 504 &&
          code === 60242223 &&
          has(C.mirrorjade, 4) &&
          !has(C.opening, 16) &&
          !used(60242223, 16)
        )
          return 400;
        if (card.location === 64 && this.hint !== 511) {
          if (context === 48130397) return superPolyValue(code);
          if (context === 24915933 && this.hint === 509) return code === 53971455 ? 400 : code === 72272462 ? 300 : 10;
          if (this.hint === 504 || context === C.mirrorjade) {
            if (context === 24915933)
              return code === 53971455 && !has(C.quem, 4)
                ? 250
                : code === C.albion && !used(C.albion, 16) && !this.sentExtraThisTurn.has(C.albion)
                  ? 240
                  : code === 41373230
                    ? 200
                    : 10;
            if (context === 1984618) return nadirSendValue(card) + Number(code === C.albion) * 5;
            if (context === C.mirrorjade && state.turnPlayer === 1 && state.phase === 512 && endPhaseSendValue(card))
              return 300 + endPhaseSendValue(card);
            if (
              context === C.mirrorjade &&
              state.turnPlayer === 1 &&
              code === 51409648 &&
              has(C.albaz, 16) &&
              hand.length &&
              this.sentExtraThisTurn.has(C.albion)
            )
              return 260;
            return code === C.albion && !used(C.albion, 16) && !this.sentExtraThisTurn.has(C.albion)
              ? 250
              : code === 41373230 && !has(C.quem, 4)
                ? 220
                : code === 1906812
                  ? 180
                  : 10;
          }
          if (context === 6498706) return code === 24915933 ? 250 : 10;
          if ([C.fusion, C.lubellion, C.albion, C.cartesia].includes(context) && code === 38811586 &&
              grave.some(c => c.code === 35984222) && !has(38811586,4)) return 600;
          if (context === C.fusion) {
            if (code === 51409648 && has(C.mirrorjade, 4)) return 380;
            if (code === 51409648 && (drawCost(64)>0 || enemy.some(c => c.location === 4 && c.code === C.mirrorjade)))
              return 380;
            if (darkMaterial && !used(C.albion, 4) && code === C.albion) return 350;
            return code === C.lubellion && lubellionCostReady([1, 4]) && !used(C.lubellion)
              ? 250
              : code === C.albion
                ? 240
                : code === 51409648
                  ? 180
                  : 10;
          }
          if (
            context === C.albion &&
            sourceLocation === 4 &&
            code === C.lubellion &&
            !used(code) &&
            lubellionCostReady([4, 16]) &&
            darkMaterial
          )
            return 350;
          if (
            context === C.cartesia &&
            state.turnPlayer === 1 &&
            code === 38811586 &&
            !has(code, 4) &&
            !has(C.mirrorjade, 4)
          )
            return 360;
          if (code === C.mirrorjade && !has(C.mirrorjade, 4)) return 300;
          if (code === 92892239 && [C.lubellion, C.albion, C.cartesia, 34995106].includes(context) &&
              has(C.mirrorjade, 4) && usefulDestruction && !has(code, 4)) {
            const zones = context === C.lubellion ? [4, 16, 32] : context === C.albion ? [2, 4, 16] :
              context === 34995106 ? [4, 16] : [2, 4];
            const fodder = own.filter(c => zones.includes(c.location) && c.race === 8192 && c.attribute === 32 &&
              (!kingProtectedFusions.has(c.code) || c.code === C.albion && used(C.albion, 4)));
            if (fodder.length >= 2) return 295;
          }
          if (context === C.cartesia && code === 24915933 && !used(24915933, 4)) return 280;
          if (code === 11321089 && enemy.length > 0 && [C.red, 34995106].includes(context)) return 290;
          if (code === C.lubellion && !used(code) && hand.length > 0 && !has(C.mirrorjade, 4)) return 220;
          if (code === C.albion && !used(code, 4) && !has(C.mirrorjade, 4)) return 210;
          return code === 38811586
            ? 190
            : code === 51409648
              ? 180
              : code === 72272462
                ? 160
                : code === 92892239
                  ? 150
                  : 10;
        }
        if (this.hint === 511 || prompt.opcode === 26) {
          if (card.controller === 1) return 600 + removalValue(card);
          // Lubellion pays its discard before simultaneous trigger effects can resolve.
          if (
            this.fusionTarget === C.lubellion &&
            [C.albion, C.fusion].includes(context) &&
            card.location === 2 &&
            hand.length === 1
          )
            return -400;
          if (context === C.fusion) {
            if (code === C.tragedy && !used(C.tragedy)) return 340;
            if (card.location !== 1) return -100;
            if (this.fusionTarget === 51409648 && code === 19096726) return 350;
            if (this.fusionTarget === C.albion && code === 32731036) return 350;
            return code === C.albaz
              ? 320
              : code === C.tragedy && !used(C.tragedy)
                ? 300
                : code === C.cartesia
                  ? 240
                  : 200;
          }
          if (
            [...this.chains.entries()].some(
              ([index, effect]) =>
                effect.owner === 1 &&
                !effect.disabled &&
                (this.resolving === undefined || index < this.resolving) &&
                effect.targets?.some(
                  t => t.controller === card.controller && t.location === card.location && t.sequence === card.sequence,
                ),
            )
          )
            return 450;
          if (code === C.mirrorjade) return -500;
          if (this.fusionTarget === 92892239) {
            const graveReward = card.location === 4 && context === C.cartesia &&
              (code === 60242223 && !used(code, 16) || code === C.albion && albionFollowUp() && !used(code, 16));
            return 200 + Number(graveReward) * 100 - (card.location === 4 ? ownBodyCost(detail(card)) : card.location === 2 ? 80 : 20);
          }
          if (context === 34995106 && card.location === 16)
            return code === 19096726 && !used(code, 32) ? 350 : code === C.tragedy && !used(code) ? 330 : 200;
          if (this.fusionTarget === 11321089 && [C.red, 34995106, C.cartesia].includes(context)) {
            const wantedField = Math.min(2, Math.max(1, enemy.length));
            const preferField = this.fusionMaterials.filter(c => c.location === 4).length < wantedField;
            const zoneScore = (card.location === 4) === preferField ? 400 : 0;
            return (
              zoneScore +
              (code === C.tragedy && !used(code)
                ? 80
                : code === C.aluber && card.location === 4 && used(code, 4)
                  ? 60
                  : code === C.quem
                    ? -60
                    : 0) -
              (actual?.attack ?? 0) / 100
            );
          }
          if (context === C.lubellion)
            return code === C.albaz
              ? 300
              : code === C.lubellion
                ? 280
                : card.location === 32
                  ? 220
                  : card.location === 16
                    ? 200
                    : 0;
          if (context === C.albion && sourceLocation === 4) {
            if (this.fusionTarget === C.lubellion && code === C.albion) return -250;
            return code === 19096726 && !used(code, 32)
              ? 280
              : code === C.tragedy && !used(code)
                ? 270
                : card.location === 16
                  ? 240
                  : code === C.albion
                    ? 200
                    : [C.aluber, C.kitt].includes(code) && card.location === 4 && used(code, 4)
                      ? 180
                      : -10;
          }
          if (code === C.tragedy && !used(code)) return 250;
          if (code === C.cartesia && context === C.cartesia) return 230;
          if (code === 60242223) return 210;
          if (code === C.aluber && card.location === 4 && used(code, 4)) return 200;
          if (code === C.quem) return -80;
          if ([14558127, 23434538, 19096726].includes(code) && card.location === 2) return -150;
          return 80 - (actual?.attack ?? card.attack ?? 0) / 100;
        }
        if (context === 33854624 && [505, 506].includes(this.hint))
          return code === 32731036 && !has(code) ? 400 : code === C.albaz && !has(code) ? 350 : code === 6637331 ? 300 : 100;
        if ([60242223, 33854624, 6637331].includes(context) && this.hint === 503 && card.location === 16 && card.controller === 0)
          return code === 19096726 && !used(code, 32)
            ? 400
            : code === C.tragedy && !used(code)
              ? 350
              : code === 32731036
                ? -400
                : code === C.albaz && grave.filter(c => c.code === C.albaz).length === 1
                  ? -300
                  : 30;
        if ([32756828, 92892239].includes(context) && card.controller === 0 && card.location === 4)
          return 250 - friendlyDestroyCost(detail(card));
        if (card.controller === 1 && card.location === 16 && [60242223, 33854624, 6637331].includes(context) && this.hint === 503) {
          const value = publicGraveRemovalValue(card, { chains: [...this.chains.values()] });
          return value >= 100 ? 500 + value : value * 3;
        }
        if (card.controller === 1) {
          if ([10045474, 24224830].includes(context))
            return code === this.target &&
              (this.targetSequence === undefined || card.sequence === this.targetSequence || card.location === 16)
              ? 1000
              : -500;
          if (stops(card)>0) return 1000+stops(card);
          return (
            500 +
            publicFieldRemovalValue(card, undefined, {
              mode: context === 92892239 || context === 11321089 || context === 32756828 ? 'destroy' : 'banish',
              cards,
              chains: [...this.chains.values()],
            })
          );
        }
        if (context === C.mirrorjade)
          return code === 19096726 && !used(code, 32)
            ? 400
            : code === C.tragedy && !used(code)
              ? 390
              : code === C.kitt
                ? 300
                : code === C.aluber
                  ? 280
                  : -500;
        if (
          (context === C.albion && sourceLocation === 16) ||
          (context === C.tragedy && sourceEffect === 1) ||
          [C.aluber, C.kitt, C.retribution].includes(context)
        ) {
          if (
            code === C.fusion &&
            !has(code) &&
            !has(code, 8) &&
            (context === C.retribution || context === C.kitt || (context === C.tragedy && sourceEffect === 1))
          )
            return 360;
          if (
            context === C.albion &&
            sourceLocation === 16 &&
            state.phase === 512 &&
            code === 19271881 &&
            field.some(c =>
              [C.mirrorjade, C.albion, C.lubellion, 51409648, 38811586, 3410461, 41373230, 1906812].includes(c.code),
            ) &&
            !has(code, 8) &&
            !has(code)
          )
            return 340;
          if (
            code === C.fusion &&
            albazSupply &&
            !has(C.fusion) &&
            !has(C.fusion, 8) &&
            (!used(C.fusion) || state.phase === 512)
          )
            return 300;
          if (code === C.red && !has(C.red) && !has(C.red, 8) && grave.some(redRecoverable)) return 260;
          if (code === C.lost && readyFusion && !has(C.lost, 8) && !has(C.lost))
            return [C.aluber, C.kitt].includes(context) &&
              state.turnPlayer === 0 &&
              state.phase < 512 &&
              !this.nadir &&
              [1, 2, 4].some(loc => has(C.albaz, loc))
              ? 350
              : 220;
          if (code === C.opening && !has(C.opening)) return 200;
          return code === C.retribution ? 150 : 30;
        }
        if (
          context === 72272462 &&
          code === C.albaz &&
          hand.length &&
          fusionEnemies.some(c => (c.type ?? 0) & 0x4802040 || (c.attack ?? 0) >= 2500)
        )
          return 320;
        if ([C.opening, C.tragedy, 72272462].includes(context))
          return code === C.aluber && !used(C.aluber, 4)
            ? 250
            : code === C.quem && !has(C.quem, 4)
              ? 240
              : code === C.aluber
                ? 200
                : 10;
        if (context === C.quem && card.location === 16)
          return code === C.mirrorjade
            ? 300
            : code === C.albaz && fusionEnemies.length > 0 && hand.length
              ? 290
              : code === C.cartesia && !used(code, 4) && !has(code, 4)
                ? 280
                : [C.aluber, C.kitt].includes(code) && !used(code, 4)
                  ? 250
                  : 10;
        if (context === 51409648 && this.hint === 509)
          return code === C.albaz && fusionEnemies.length > 0 && hand.length ? 400 : code === 51409648 ? 300 : 10;
        if (context === 3410461 && this.hint === 506) return code === C.fusion ? 400 : code === 34995106 ? 300 : 10;
        if (
          context === C.quem &&
          code === C.cartesia &&
          state.phase === 512 &&
          hand.length === 0 &&
          !has(code, 4) &&
          !has(code, 16) &&
          !has(code)
        )
          return 320;
        if (context === C.quem)
          return code === C.cartesia && readyFusion && !has(code) && !has(code, 4) && !has(code, 16)
            ? 370
            : code === C.retribution && has(C.fusion, 16) && !has(C.retribution, 16)
              ? 350
              : code === C.fusion && has(C.retribution, 16) && !used(C.retribution)
                ? 300
                : code === C.albaz && !has(code, 16)
                  ? 280
                  : code === C.cartesia && !has(code, 16)
                    ? 240
                    : code === C.retribution
                      ? 200
                      : 10;
        if (context === 81439173 && code === C.tragedy && !used(code) && has(C.red) && !grave.some(redRecoverable))
          return 320;
        if (context === 81439173)
          return code === C.tragedy && !used(code) && !used(C.aluber, 4)
            ? 300
            : code === 25451383
              ? 250
              : code === 60242223
                ? 200
                : 10;
        if (context === 75500286) return code === C.tragedy && !used(C.aluber, 4) ? 300 : code === 19096726 ? 280 : 10;
        if (
          [25451383, 60242223].includes(context) &&
          card.location === 1 &&
          code === C.opening &&
          !has(code, 16) &&
          field.filter(c => (c.type ?? 0) & 0x40).length >= 2
        )
          return 390;
        if (context === 25451383 || context === 60242223)
          return card.location === 1
            ? code === C.fusion && has(C.retribution, 16)
              ? 350
              : code === C.retribution && !has(code, 16)
                ? 320
                : code === C.albaz && !has(code, 16)
                  ? 280
                  : code === C.opening && !has(code, 16)
                    ? 260
                    : code === 29948294
                      ? 250
                      : code === 19271881
                        ? 240
                        : code === 34995106
                          ? 230
                          : 10
            : -100;
        if (context === 32731036)
          return code === 60242223 ? 300 : code === C.lost && !used(C.fusion) ? 280 : code === 32756828 ? 270 : 10;
        if ([1984618, 41373230, 53971455].includes(context))
          return code === C.quem && !has(code, 4)
            ? 300
            : code === C.cartesia && !has(code, 4)
              ? 280
              : code === C.albaz
                ? 220
                : 10;
        if (context === 1906812) return code === C.kitt && !used(code, 4) ? 300 : code === C.albaz ? 200 : 10;
        if ([6498706, 19096726, C.lost].includes(context))
          return code === 19096726 &&
            field.some(c =>
              [C.mirrorjade, C.albion, C.lubellion, 38811586, 51409648, 3410461, 41373230, 1906812].includes(c.code),
            ) &&
            !has(code)
            ? 320
            : code === C.cartesia && !has(code) && !has(code, 4)
              ? 300
              : code === C.kitt && !used(code, 4)
                ? 280
                : code === C.albaz
                  ? 200
                  : 10;
        if (context === C.red && card.location === 16)
          return code === C.tragedy && !used(code)
            ? 300
            : code === C.albaz && !has(C.mirrorjade, 4)
              ? 280
              : code === C.aluber
                ? 250
                : 10;
        if (context === 24915933 && this.hint === 504 && code === 35984222 &&
            !has(code,16) && has(38811586,64) && (has(C.fusion) || has(38811586,4))) return 600;
        if (context === 24915933)
          return code === 72272462 ? 300 : code === C.quem && !has(code, 4) ? 280 : code === 53971455 ? 260 : 10;
        if (context === 38811586)
          return code === C.albaz && enemy.length ? 300 : code === C.mirrorjade ? 280 : code === C.quem ? 260 : 50;
        return code === this.target ? 250 : 10;
      };
      const pool = prompt.cards
        .map((c: Card, i: number) => ({ i, value: rank(c) }))
        .sort((a: any, b: any) => b.value - a.value);
      this.selectedCard = prompt.cards[pool[0]?.i]?.code ?? 0;
      if (rawContext === 43331750 && this.resolving === undefined && this.hint === 503) this.copiedFusion = this.selectedCard;
      if ([509, 512].includes(this.hint) && prompt.cards[pool[0]?.i]?.location === 64) {
        this.fusionTarget = this.selectedCard;
        this.fusionMaterials = [];
      }
      if (this.hint === 511 && prompt.opcode === 26 && pool.length) this.fusionMaterials.push(prompt.cards[pool[0].i]);
      this.selectionCount++;
      return emit(
        { indices: pool.slice(0, prompt.opcode === 26 ? 1 : (context === 76666602 && this.hint === 507 || context === 72578374 && this.hint === 502) ? Math.max(prompt.min, Math.min(prompt.max ?? 1, pool.filter((x: any) => x.value > 0).length)) : prompt.min).map((x: any) => x.i) },
        'branded development selection',
        { selectionRanks: pool },
      );
    }
    if (prompt.opcode === 20 && prompt.cards?.length) {
      const indices = solveWeightedTribute(prompt.cards, prompt.min ?? 1, prompt.max);
      if (indices) return emit({ indices }, 'select weighted tribute materials');
      if (prompt.cancelable) return emit({ cancel: true }, 'cancel unpayable tribute');
    }
    return undefined;
  }

  private sumMaterials(
    {cards, mandatory=[], target, min, max, mode}: {cards:Card[];mandatory?:Card[];target:number;min:number;max:number;mode:number},
    cost:(card:Card)=>number,
  ): number[] {
    if (!Array.isArray(cards)||![min,max,target].every(Number.isInteger)||min<0||max<0||(max>0&&max<min)||target<=0||![0,1].includes(mode))
      throw new Error('Albaz: malformed SELECT_SUM');
    const cap = mode===0&&max>0?Math.min(max,cards.length):cards.length;
    type Sum = {indices:number[];total:number;floor:number;least:number;cost:number};
    let sums = new Map<string,Sum>([['0',{indices:[],total:0,floor:0,least:Infinity,cost:0}]]);
    for (const [i,card] of [...mandatory,...cards].entries()) {
      const param=card.parameter;
      if(param===undefined||!Number.isInteger(param)||param<-0x80000000||param>0xffffffff)
        throw new Error('Albaz: invalid SELECT_SUM contribution');
      const u = param >>> 0;
      const scalar = (u & 0x80000000) !== 0;
      const low = scalar ? (u & 0x7fffffff) : (u & 0xffff);
      const high = scalar ? 0 : (u >>> 16);
      const values=mode===0?[...new Set([low,high].filter(Boolean))]:[Math.max(low,high)];
      const fixed=i<mandatory.length;
      const next=fixed?new Map<string,Sum>():new Map(sums);
      for (const sum of sums.values()) {
        if (!fixed&&sum.indices.length>=cap) continue;
        for (const value of values) {
          const total=sum.total+value;
          const floor=sum.floor+(high?Math.min(low,high):low);
          const least=Math.min(sum.least,high?Math.min(low,high):low);
          if(mode===0?total>target:floor-least>=target)continue;
          const indices=fixed?sum.indices:[...sum.indices,i-mandatory.length];
          const price=sum.cost+(fixed?0:1+cost(card));
          const key=mode===0?`${indices.length}:${total}`:`${indices.length}:${total}:${floor}:${least}`;
          if(price<(next.get(key)?.cost??Infinity))next.set(key,{indices,total,floor,least,cost:price});
        }
      }
      sums=next;
    }
    const best=[...sums.values()].filter(sum=>mode===0?sum.total===target&&(sum.indices.length>=min||(!sum.indices.length&&mandatory.length>0)):sum.total>=target)
      .sort((a,b)=>a.cost-b.cost)[0];
    if(!best)throw new Error('Albaz: no legal SELECT_SUM material group');
    return best.indices;
  }

}
