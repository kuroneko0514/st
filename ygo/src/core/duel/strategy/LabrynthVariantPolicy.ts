import { publicBattleAttackValue, publicFieldRemovalValue, type RemovalMode } from './SharedOpponentEvaluation.ts';
import { publicFieldEffectResponseValue, publicMonsterTargetable, publicNegationTargetValue } from './SharedPublicEffects.ts';
import type { UtilityCard, UtilityFrame } from './SharedUtilityPolicy.ts';

export const VARIANT = {
  yama: 24269961, rage: 67680512, anguish: 93084621, abomination: 29479265, sharvara: 41165831,
  escape: 53417695, unicorn: 38342335,
  marrella: 64765016, dinomischus: 38761908, olenoides: 35035481, canadia: 98414735, leanchoilia: 1154611,
  opabinia: 37649320, anomalocaris: 61307542, cambroraster: 36346532, toad: 90809975,
  needlebug: 84968490, grass: 11110587, rise: 19254117,
  ecclesia: 60303688, nadir: 1984618, punishment: 82956214, fleur: 69680031, thunderbolt: 73355772,
  quadogmatika: 16693934, ntss: 80532587, garura: 11765832, titaniklad: 41373230, pegasus: 98506199,
  fossilKnight: 59531356, fossilMachine: 83656563,
  soul: 62991792, vision: 98396890, bone: 25784595, sweeper: 72323266, gaia: 98173209, call: 23008320,
  rising: 66141736, scarred: 87451661, abyss: 9753964, bane: 36857073, disPater: 27572350,
  scarlight: 80666118, rda: 70902743, crimson: 24662957, weigh: 39103226,
  fountain: 92107604, tip: 31562086, destruction: 94445733, fire: 68957034, curses: 30430448,
  slumber: 67835547, dispelling: 66712905, storm: 93229151,
  hugin: 55990317, geri: 28373620, freki: 47219274, munin: 92385016,
  lava: 102380, sphere: 10000080, prosperity: 84211599, demise: 59750328,
  reasoning: 58577036, monsterGate: 43040603,
} as const;
const V = VARIANT;
const paleo = new Set<number>([V.marrella, V.dinomischus, V.olenoides, V.canadia, V.leanchoilia]);
const runick = new Set<number>([V.tip, V.destruction, V.fire, V.curses, V.slumber, V.dispelling, V.storm]);
export const isRunickQuickPlay=(code:number)=>runick.has(code);
const dogmatika = new Set<number>([V.ecclesia, V.fleur, V.thunderbolt]);
const resonator = new Set<number>([V.soul, V.vision]);
const redDragon = new Set<number>([V.rising, V.scarred, V.abyss, V.bane, V.disPater, V.scarlight, V.rda]);
const effectNumber = (c: UtilityCard & { description?: number }) => (c.description ?? -1) - c.code * 16;
const faceUp = (c: UtilityCard) => Boolean((c.position ?? 0) & 5);
const sameSlot = (a: UtilityCard, b: UtilityCard) =>
  a.controller === b.controller && a.location === b.location && a.sequence === b.sequence;

type Card = UtilityCard & { level?: number; description?: number; overlays?: number[] };

export function labrynthBattleDamage(attacker: Card, defender: Card): number {
  const power = attacker.attack ?? 0;
  if (!((defender.position ?? 0) & 12)) return Math.max(0, power - (defender.attack ?? 0));
  const chaosMax = attacker.code === 55410871 && !((attacker.status ?? 0) & 1);
  return chaosMax ? 2 * Math.max(0, power - (defender.defense ?? 0)) : 0;
}

export function labrynthVariantPolicy(frame: Omit<UtilityFrame, 'cards'> & { cards: Card[] }, resources: {
  main: readonly number[];
  extra: readonly number[];
  taxed: (location:number)=>boolean;
  fiendsOnly: boolean;
  fiendExtraOnly: boolean;
  graveWelcomeClears: boolean;
  noDirect: boolean;
  damageHalved: boolean;
  attacked: ReadonlySet<number>;
  skipBattleTurn: number;
  drawLocked: boolean;
  normalUsed: boolean;
  battleThreat: boolean;
  incomingAttack: number;
}, lab: Readonly<Record<'lovely' | 'lady' | 'arianna' | 'ariane' | 'arias' | 'big' | 'welcome' | 'daruma' | 'barrier' | 'imperm' | 'rollback' | 'backJack', number>>) {
  const coreSummons = new Set([lab.big, lab.welcome]);
  const costResources = new Set([lab.rollback, lab.backJack, V.vision, V.escape]);
  const own = frame.cards.filter(c => c.controller === 0);
  const enemy = frame.cards.filter(c => c.controller === 1);
  const hand = own.filter(c => c.location === 2);
  const field = own.filter(c => c.location === 4);
  const bodies = field.filter(faceUp);
  const opposing = enemy.filter(c => c.location === 4 && faceUp(c));
  const last = frame.chains.at(-1);
  const ourTurn = frame.turnPlayer === 0;
  const freeSlots = field.filter(c => (c.sequence ?? 0) < 5).length < 5;
  const extraFree = !field.some(c => (c.sequence ?? 0) >= 5);
  const has = (id: number, location: number) => own.some(c => c.code === id && c.location === location);
  const access = (id: number) => has(id, 2) || has(id, 8);
  const used = (id: number) => [...frame.used].some(key => key.startsWith(id + ':'));
  const pending = (id: number) => frame.chains.some(e => e.card === id && e.owner === 0 && !e.disabled);
  const outstanding = frame.chains.findLast(e => e.owner === 1 && !e.disabled);
  const source = outstanding && enemy.find(c => c.code === outstanding.card &&
    c.location === outstanding.location && c.sequence === outstanding.sequence);
  const removal = (c: Card, mode: RemovalMode, targeted = true) =>
    publicFieldRemovalValue(c, frame.used, { mode, cards: frame.cards, chains: frame.chains, targeted });
  const negation = (c: Card, targeted = true) => {
    const value = publicNegationTargetValue(c, { cards: frame.cards, targeted });
    if (!outstanding || c.location !== 4 || targeted && !publicMonsterTargetable(c, frame)) return value;
    const pendingValue = publicFieldEffectResponseValue(c, outstanding, frame);
    return pendingValue ? Math.max(value, pendingValue) + 65 : value;
  };
  const urgent = resources.battleThreat || resources.incomingAttack >= frame.lp[0] && frame.phase >= 8 && frame.phase <= 128;
  const liveTarget = (c: Card) => removal(c, 'destroy') >= (ourTurn || urgent ? 40 : 70);
  const liveSpells = enemy.filter(c => c.location === 8 && removal(c, 'destroy') > 0);
  const mainLevel = (code: number, level: number) => bodies.some(c => c.code === code && c.level === level);
  const hasTune = bodies.some(c => ((c.type ?? 0) & 0x1000) && (c.level ?? 0) <= 3);
  const comboSearch = has(V.soul, 1) && !has(V.soul, 2) && !used(V.soul);
  const soulUsable = !resources.normalUsed && (has(V.soul, 2) ||
    comboSearch && (access(V.call) || access(V.gaia) || has(V.sweeper, 2)));
  const canStartSynchro = resources.extra.includes(V.rising) &&
    (soulUsable || hasTune || mainLevel(V.rising, 6));
  const fountainInReach = access(V.fountain) || pending(V.fountain);
  const runickGrave = own.filter(c => c.location === 16 && runick.has(c.code));
  const huginSearch = resources.main.includes(V.fountain) && has(V.fountain, 1) && !fountainInReach;
  const fountainRoute = huginSearch && has(V.hugin, 64) && hand.length >= 2;
  const battleTurn=ourTurn&&frame.phase<=128 ? frame.turn :
    frame.turn+(ourTurn?2:1);
  const preservesCurrentBattle=ourTurn&&frame.phase>=8&&frame.phase<=128;
  const attackers=bodies.filter(c=>((c.position??0)&1)&&(c.attack??0)>0&&
    (battleTurn!==frame.turn||!resources.attacked.has(c.sequence??0)));
  const blockers=resources.graveWelcomeClears ? [] : enemy.filter(c => c.location === 4);
  const directAllowed=battleTurn!==frame.turn||!resources.noDirect;
  const actualDamage = (damage: number) =>
    resources.damageHalved && battleTurn === frame.turn ? Math.floor(damage / 2) : damage;
  const canClearBlocker=(attacker:Card,defender:Card)=>faceUp(defender)&&defender.code!==47172959&&
    publicBattleAttackValue(attacker,defender,{cards:frame.cards})>0&&
    (attacker.attack??0)>(((defender.position??0)&12)?defender.defense??0:defender.attack??0);
  let assignments = new Map<number, number>([[0, 0]]);
  for (const defender of blockers) {
    // A defender may remain on the field, which preserves damage from other battles
    // but prevents the unassigned attackers from attacking directly.
    const next = new Map(assignments);
    for (const [mask, damage] of assignments) {
      for (const [i, attacker] of attackers.entries()) {
        const bit = 1 << i;
        if (mask & bit || !canClearBlocker(attacker, defender)) continue;
        const dealt = damage + actualDamage(labrynthBattleDamage(attacker, defender));
        next.set(mask | bit, Math.max(dealt, next.get(mask | bit) ?? 0));
      }
    }
    assignments = next;
  }
  const likelyDamage = Math.max(...[...assignments].map(([mask, damage]) => {
    const cleared = attackers.filter((_, i) => mask & 1 << i).length === blockers.length;
    return cleared && directAllowed
      ? damage + attackers.reduce((sum, card, i) => sum + (mask & 1 << i ? 0 : actualDamage(card.attack ?? 0)), 0)
      : damage;
  }));
  const battleLethal=ourTurn&&frame.turn>1&&frame.phase<256&&resources.skipBattleTurn!==frame.turn&&likelyDamage>=frame.lp[1];
  const nextBattleLethal=frame.turn>1&&resources.skipBattleTurn!==battleTurn&&likelyDamage>=frame.lp[1];
  const canMill = own.some(c => c.location === 1 && (paleo.has(c.code) || costResources.has(c.code) || coreSummons.has(c.code))) &&
    !enemy.some(c => c.code === 30241314 && c.location === 8 && faceUp(c));
  const sends = own.filter(c => c.location === 64);
  const hasOtherDestroyTarget = opposing.length + liveSpells.length >= 2;
  const unchained = resources.main.includes(V.sharvara) || resources.extra.includes(V.rage);
  const dogmatikaSets = has(V.punishment, 1) || has(V.quadogmatika, 1);
  const expendable = (c: Card) => {
    if (costResources.has(c.code)) return 130;
    if ([lab.lady, lab.lovely, lab.arianna, lab.ariane, lab.arias, V.soul, V.bone, V.fountain].includes(c.code)) return -120;
    if (coreSummons.has(c.code)) return own.filter(x => x.code === c.code && [2, 8].includes(x.location)).length > 1 ? 45 : -100;
    if ((c.code === lab.daruma || c.code === V.punishment) &&
        own.filter(x => x.code === c.code && [2, 8].includes(x.location)).length === 1) return -70;
    if (runick.has(c.code)) return runickGrave.length || access(V.fountain) ? 35 : 5;
    if (paleo.has(c.code)) return 55;
    return 30 - (c.attack ?? 0) / 180;
  };
  const costCards = hand.filter(c => c.code !== V.bone);
  const canSpend = costCards.some(c => expendable(c) >= 0);
  const hasLivePaleo = own.some(c => c.location === 16 && paleo.has(c.code));
  const tributeValue = (c: Card) => c.controller === 1 && c.location === 4 ?
    Math.max(removal(c, 'send', false), (c.attack ?? 0) / 30) : -200;
  const bestTributes = opposing.map(tributeValue).sort((a, b) => b - a);
  const developed = bodies.some(c => redDragon.has(c.code) && c.code !== V.rising);
  const labStarter = [lab.arianna, lab.ariane, lab.big, lab.welcome].some(code => access(code) || has(code, 4));
  const interruptions = [lab.daruma, lab.barrier, lab.imperm, V.punishment];
  const covered = interruptions.some(access);
  const gateCost = (c: Card) => {
    if (c.controller !== 0 || c.location !== 4 || !faceUp(c)) return -100;
    if (c.code === V.hugin && !has(V.fountain, 8)) return 160;
    if (c.code === V.geri && !has(V.fountain, 16)) return 140;
    if (paleo.has(c.code) && bodies.filter(x => x.level === 2 && paleo.has(x.code)).length === 1) return 115;
    return -60;
  };

  function paleoTrap(code: number): number {
    switch (code) {
      case V.marrella:
        return canMill && (has(lab.rollback, 1) || has(lab.rollback, 16) ||
          hasLivePaleo || own.some(c => c.location === 1 && paleo.has(c.code))) &&
          (ourTurn || frame.phase === 512 || last?.owner === 1 && hasLivePaleo) ? 95 : -1;
      case V.dinomischus:
        return (frame.phase >= 4 || Boolean(last)) &&
          hand.some(c => c.code !== V.dinomischus && (expendable(c) >= 0 || urgent)) &&
          enemy.some(c => faceUp(c) && removal(c, 'banish') >= (urgent ? 40 : 70)) ? 123 : -1;
      case V.olenoides:
        return liveSpells.some(c => faceUp(c)) || (ourTurn || frame.phase === 512) && liveSpells.length ? 115 : -1;
      case V.canadia:
        return opposing.some(c => !((c.type ?? 0) & 0x4000000) && (liveTarget(c) || c.code === source?.code)) ? 119 : -1;
      case V.leanchoilia:
        return own.some(c => c.location === 32 && faceUp(c) && [lab.rollback, V.rise, ...coreSummons].includes(c.code)) ? 82 : -1;
      default:
        return -1;
    }
  }

  function punishment(): number {
    const targets = opposing.filter(c => sends.some(pay => (pay.attack ?? 0) >= (c.attack ?? 0)) && liveTarget(c));
    if (!targets.length) return -1;
    if (!urgent && canStartSynchro && !developed && targets.every(c => removal(c, 'destroy') < 100)) return -1;
    return targets.some(c => removal(c, 'destroy') >= 90) ? 131 : 106;
  }

  function runickMode(code: number, mode: number): number {
    if((nextBattleLethal&&!preservesCurrentBattle||battleLethal&&preservesCurrentBattle&&code===V.tip)&&!urgent||
        frame.phase<4&&!last)return -1;
    if (mode === 1) {
      if (!extraFree || resources.fiendExtraOnly || resources.taxed(64) && !urgent) return -1;
      if (frame.chains.some(e => e.owner === 0 && !e.disabled && runick.has(e.card) && e.effect === 1)) return -1;
      if (fountainRoute && (ourTurn || frame.phase === 512))
        return code === V.curses || code === V.fire ? 89 : 110;
      if (has(V.geri, 64) && has(V.fountain, 16) && !fountainInReach) return 109;
      return urgent ? 99 : -1;
    }
    const recycling = has(V.fountain, 8) && runickGrave.length > 0 && !resources.drawLocked;
    switch (code) {
      case V.tip: return huginSearch ? 128 : 93;
      case V.curses: return last?.owner === 1 && source?.location === 4 && negation(source) >= 140 ? 167 :
        !last && opposing.some(c => negation(c) >= (labStarter || canStartSynchro ? 95 : 105)) &&
          ourTurn && !battleLethal ? 116 : -1;
      case V.fire: {
        const liveRunickEngine = resources.main.includes(V.fountain);
        const meaningfulTarget = opposing.some(c => {
          const value = removal(c, 'destroy');
          const strength = ((c.position ?? 0) & 4) ? c.defense ?? 0 : c.attack ?? 0;
          const canAttackOver = bodies.some(x => ((x.position ?? 0) & 1) && (x.attack ?? 0) > strength);
          return value >= 92 || urgent && value > 0 ||
            ourTurn && (liveRunickEngine || c.code === source?.code || !canAttackOver && frame.phase >= 256) && value >= 62;
        });
        return meaningfulTarget ? 126 : -1;
      }
      case V.destruction: return liveSpells.some(c => faceUp(c)) ||
        ourTurn && !battleLethal && liveSpells.length ? 120 : -1;
      case V.slumber: return urgent ? 112 : recycling && bodies.length > 0 ? 83 : -1;
      case V.dispelling: return 95;
      case V.storm: return recycling || enemy.filter(c => c.location === 4 || c.location === 8).length >= 3 ? 94 : -1;
      default: return -1;
    }
  }

  function activation(c: Card): number | undefined {
    const { code, location } = c;
    const mode = effectNumber(c);
    if (runick.has(code)) return runickMode(code, mode);
    if (paleo.has(code)) {
      if (location !== 16) return paleoTrap(code);
      // The engine offers this only in direct response to an activated trap.
      const alreadyChained = frame.chains.some(e => e.owner === 0 && paleo.has(e.card) && e.location === 16);
      return freeSlots && !alreadyChained && (!resources.fiendsOnly&&(!resources.taxed(16)||urgent)) &&
        (field.length < 3 || urgent || bodies.filter(x => x.level === 2).length === 1) ? 149 : -1;
    }
    switch (code) {
      case V.needlebug: return canMill ? 94 : -1;
      case V.grass: return canMill ? 156 : -1;
      case V.reasoning: return canMill && !resources.taxed(1) ? 125 : -1;
      case V.monsterGate: return canMill && !resources.taxed(1) && bodies.some(x => gateCost(x) > 0) ? 113 : -1;
      case V.prosperity: return sends.length >= 3 && !battleLethal && (!labStarter && !soulUsable || !covered) ? 146 : -1;
      case V.demise: return !resources.drawLocked && !battleLethal && hand.length <= 2 &&
        !hand.some(x => x.code === lab.lady || x.code === lab.arias) ? 144 : -1;
      case V.rise: return location === 16 ? urgent || frame.turnPlayer === 1 &&
        frame.phase >= 8 && frame.phase <= 128 && opposing.filter(x => ((x.position ?? 0) & 1) && (x.attack ?? 0) > 0).length >= 2 &&
        resources.incomingAttack >= Math.min(frame.lp[0], 4000) ? 137 : -1 : urgent &&
        bodies.some(x => (x.defense ?? 0) > 0 && ((x.position ?? 0) & 4)) ? 130 : -1;
      case V.opabinia: return 136;
      case V.anomalocaris: return mode === 1 ? enemy.some(liveTarget) ? 122 : -1 : 149;
      case V.cambroraster: return enemy.some(x => x.location === 8 && !faceUp(x)) ? 115 : -1;
      case V.toad: return mode === 1 && last?.owner === 1 ? 190 : 142;
      case V.rage:
      case V.anguish:
        if (mode === 1 || location === 16) return 145;
        return opposing.some(x => removal(x, 'send') >= 72) ||
          source?.location === 4 && removal(source, 'send') > 0 ? 144 : -1;
      case V.abomination: return enemy.some(liveTarget) ? 149 : -1;
      case V.unicorn: return canSpend && enemy.some(x => removal(x, 'return') >= 60) ? 143 : -1;
      case V.punishment: return punishment();
      case V.nadir: return canStartSynchro && !bodies.some(c => redDragon.has(c.code)) ? -1 : 125;
      case V.ecclesia:
        if (location === 2) return 135;
        return canStartSynchro && !developed ? -1 : 154;
      case V.fleur:
        return location !== 2 ? 149 : source?.location === 4 && negation(source, false) >= 150 &&
          bodies.some(x => dogmatika.has(x.code)) ? 174 : (ourTurn || urgent || frame.phase === 512) ? 95 : -1;
      case V.thunderbolt:
        return location !== 2 ? 154 : dogmatikaSets || urgent ? 130 : ourTurn ? 90 : -1;
      case V.quadogmatika: {
        const payments = [...sends, ...own.filter(x => x.location === 1 && dogmatika.has(x.code))];
        const worthwhile = own.some(x => [16, 32].includes(x.location) &&
          (dogmatika.has(x.code) || x.code === lab.lady || x.code === lab.lovely) &&
          (!has(x.code, 4) || urgent) && payments.some(c => (c.attack ?? 0) >= (x.attack ?? 0)));
        return worthwhile && (!canStartSynchro || developed || urgent) ? 136 : -1;
      }
      case V.ntss: return enemy.some(x => removal(x, 'destroy') > 0) ? 170 : -1;
      case V.garura: return resources.drawLocked ? -1 : 159;
      case V.titaniklad: return 154;
      case V.pegasus: return has(V.pegasus, 16) && enemy.some(x => removal(x, 'return') >= 60) ? 167 : -1;
      case V.fossilKnight: return opposing.some(x => removal(x, 'destroy') >= 52) ? 132 : -1;
      case V.fossilMachine: return liveSpells.length ? 132 : -1;
      case V.call: return comboSearch || !has(V.vision, 2) ? 150 : -1;
      case V.sweeper: return comboSearch && !access(V.gaia) ? 145 : -1;
      case V.gaia: return 142;
      case V.soul: return 155;
      case V.vision: return 158;
      case V.bone:
        if (location !== 4) return canSpend && !has(V.bone, 4) && (hasTune || soulUsable || has(V.vision, 2)) ? 120 : -1;
        return mainLevel(V.bone, 4) && hasTune || mainLevel(V.rising, 6) &&
          (has(V.vision, 1) || has(V.vision, 2)) ? 135 : -1;
      case V.rising: return resources.fiendsOnly||resources.taxed(16)&&covered&&!urgent?-1:161;
      case V.scarred: return location===16&&resources.fiendExtraOnly?-1:163;
      case V.abyss: return mode === 1 ? 154 : source && (negation(source) >= 140 ||
        source.location === 8 && outstanding && publicFieldEffectResponseValue(source, outstanding, frame) >= 90) ? 183 :
        ourTurn && opposing.some(x => negation(x) >= 105) ? 110 : -1;
      case V.bane: return own.some(x => x.location === 16 && redDragon.has(x.code)) &&
        bodies.some(x => !redDragon.has(x.code) && ![lab.lovely, lab.lady].includes(x.code)) ? 108 : mode === 1 ? 140 : -1;
      case V.disPater:
        if (mode < 0) return 148;
        if (last?.owner !== 1 || last.disabled) return -1;
        if (mode === 0) return 186;
        return source?.location === 4 && faceUp(source) && removal(source, 'destroy') > 0
          ? (outstanding === last && publicFieldEffectResponseValue(source, last, frame) >= 90 ? 178 : 132)
          : -1;
      case V.scarlight: return opposing.some(x => (x.attack ?? 0) <= (c.attack ?? 3000)) &&
        bodies.length <= opposing.length + 1 ? 142 : -1;
      case V.crimson: return opposing.some(x => removal(x, 'banish') >= 85) || urgent ? 144 : -1;
      case V.weigh: return opposing.length > 0 ? 124 : -1;
      case V.fountain: return mode === 0 ? !resources.drawLocked ? 154 : -1 : 158;
      case V.hugin: return (huginSearch && canSpend) || c.description === 96 ? 162 : -1;
      case V.geri:
      case V.munin:
      case V.freki: return 146;
      default: return undefined;
    }
  }

  function normal(code: number): number {
    if (code === V.sphere) return bestTributes.length >= 3 && bestTributes[0] + bestTributes[1] + bestTributes[2] >= 195 ? 210 : -1;
    if (code === V.soul) return 151;
    if (code === V.ecclesia) return bodies.length === 0 || dogmatikaSets ? 132 : -1;
    if (code === V.vision && has(V.bone, 2) && canSpend) return 100;
    if ((code === V.bone || code === V.sweeper) && hasTune) return 95;
    return -1;
  }

  function special(code: number): number {
    if (code === V.lava) return bestTributes.length >= 2 && bestTributes[0] + bestTributes[1] >= 165 ? 201 : -1;
    if (redDragon.has(code)) {
      if(resources.fiendExtraOnly||resources.taxed(64)&&covered&&!urgent)return -1;
      if (code === V.abyss || code === V.disPater) return 147;
      if (code === V.scarred) return 145;
      if (code === V.rda && has(V.scarred, 64)) return -1;
      return code === V.rising && has(V.rising, 4) ? -1 : 117;
    }
    const twoPaleo = bodies.filter(c => c.level === 2 && paleo.has(c.code)).length >= 2;
    if (code === V.vision && (bodies.some(c => c.level === 6 || c.level === 8) || has(V.bone, 2) || has(V.bone, 16))) return 130;
    if (code === V.sweeper) return canStartSynchro && hasTune ? 91 : -1;
    if(resources.fiendExtraOnly&&[V.toad,V.opabinia,V.anomalocaris,V.cambroraster].includes(code as never))return -1;
    if (code === V.toad && twoPaleo && !has(V.toad, 4)) return 118;
    if (code === V.opabinia && twoPaleo && !has(V.opabinia, 4)) return 86;
    if (code === V.anomalocaris && twoPaleo && opposing.length && !has(V.anomalocaris, 4)) return 90;
    if (code === V.cambroraster && twoPaleo && enemy.some(x => x.location === 8 && !faceUp(x))) return 80;
    if (code === V.rage && unchained && !has(V.rage, 4) && has(V.sharvara, 4) &&
        bodies.some(x => x.code !== V.sharvara && ![lab.lovely, lab.lady].includes(x.code))) return 77;
    return -1;
  }

  function selection(context: number | undefined, hint: number, candidate: Card): number | undefined {
    const c = frame.cards.find(x => sameSlot(x, candidate) && x.code === candidate.code) ?? candidate;
    if (hint === 512 && context !== undefined && redDragon.has(context)) {
      if ([lab.lovely, lab.lady].includes(c.code)) return -200;
      if (c.code === V.scarred && (context === V.abyss || context === V.disPater)) return 170;
      return resonator.has(c.code) || c.code === V.bone || c.code === V.rising ? 135 : 50;
    }
    if (hint === 513 && [V.toad, V.opabinia, V.anomalocaris].some(id => id === context))
      return paleo.has(c.code) ? 150 : 0;
    switch (context) {
      case V.monsterGate: return gateCost(c);
      case V.lava:
      case V.sphere: return tributeValue(c);
      case V.prosperity:
        if (hint === 503 && c.location === 64) {
          const engineMaterial = redDragon.has(c.code) || [V.yama, V.rage, V.anguish, V.opabinia, V.anomalocaris].some(id => id === c.code);
          return (engineMaterial ? -120 : 0) - sendPriority(c) / 4;
        }
        if (hint === 506) return interruptions.includes(c.code) && !access(c.code) && (labStarter || soulUsable) ? 250 :
          c.code === lab.arianna || c.code === V.soul ? 210 :
          coreSummons.has(c.code) ? 200 : Math.max(0, copyScore(c.code));
        break;
      case V.marrella:
        if (c.location !== 1) return;
        if (c.code === lab.rollback) return has(lab.rollback, 16) ? 160 : 400;
        if (coreSummons.has(c.code)) return has(c.code, 16) ? 30 : 260;
        if (c.code === V.rise || c.code === lab.backJack) return 185;
        return paleo.has(c.code) && !has(c.code, 16) ? 130 : 10;
      case V.dinomischus:
        return hint === 503 ? removal(c, 'banish') : hint === 501 ? expendable(c) : undefined;
      case V.olenoides:
      case V.anomalocaris:
      case V.fire:
      case V.destruction:
      case V.ntss:
      case V.fossilKnight:
      case V.fossilMachine:
      case V.abomination:
        if (hint === 502) return removal(c, 'destroy');
        break;
      case V.canadia:
        return hint === 514 ? removal(c, 'send') + (c.code === source?.code ? 25 : 0) : undefined;
      case V.leanchoilia:
        return c.controller === 0 ? (c.code === lab.rollback ? 150 : coreSummons.has(c.code) ? 120 : 40) : -50;
      case V.opabinia:
      case V.cambroraster:
        if (c.location === 1) return Math.max(paleoTrap(c.code), 0) - (access(c.code) ? 120 : 0);
        if (hint === 504) return removal(c, 'send');
        break;
      case V.rise:
        if (hint === 551) return (((c.position ?? 0) & 12) ? 100 : 0) +
          (c.code === lab.lovely || c.code === lab.lady ? -15 : 20) + (c.defense ?? 0) / 50;
        if (hint === 514) return c.controller === 0 && ((c.position ?? 0) & 4) ? 100 + (c.defense ?? 0) / 20 : -50;
        break;
      case V.unicorn: return hint === 501 ? expendable(c) : removal(c, 'return');
      case V.rage:
      case V.anguish:
        if (c.controller === 1) return removal(c, 'send');
        if (c.location === 64)
          return c.code === V.anguish && opposing.length >= 2 ? 200 : c.code === V.abomination ? 185 :
            c.code === V.unicorn && canSpend ? 175 : c.code === V.anguish ? 160 : 30;
        if (c.location === 16) return c.code === V.sharvara ? 150 : 20;
        break;
      case V.punishment:
        if (c.controller === 1) {
          const canSendNtss = sends.some(x => x.code === V.ntss && (x.attack ?? 0) >= (c.attack ?? 0));
          return removal(c, 'destroy') + (canSendNtss && hasOtherDestroyTarget ? 28 : 0);
        }
        // The offered Extra Deck candidates already satisfy the target's current ATK.
        if (c.location !== 64) return;
        return sendPriority(c);
      case V.nadir:
      case V.quadogmatika:
        if (c.location === 64) return sendPriority(c);
        if (hint === 504) return c.code === V.thunderbolt ? 120 : c.code === V.fleur ? 100 : 10;
        if (context === V.quadogmatika && hint === 509) {
          if (c.code === lab.lovely && !has(lab.lovely, 4)) return 270;
          if (c.code === lab.lady && !has(lab.lady, 4)) return 245;
          return dogmatikaPriority(c, true) + (c.attack ?? 0) / 100;
        }
        return dogmatikaPriority(c, context === V.quadogmatika);
      case V.ecclesia:
        return c.code === V.punishment && !access(V.punishment) && !canStartSynchro ? 210 : dogmatikaPriority(c, false);
      case V.thunderbolt: return c.code === V.punishment ? 200 : 100;
      case V.titaniklad: return dogmatikaPriority(c, false);
      case V.fleur: return negation(c, false);
      case V.pegasus: return removal(c, 'return');
      case V.call:
      case V.sweeper:
        return c.code === V.soul && !has(V.soul, 2) ? 200 : c.code === V.vision ? 175 : 10;
      case V.gaia:
        return c.code === V.soul && !has(V.soul, 2) && !used(V.soul) ? 210 :
          c.code === V.bone && !has(V.bone, 2) && !has(V.bone, 16) ? 190 : c.code === V.vision ? 130 : 10;
      case V.soul:
        return c.code === V.bone && !has(V.bone, 2) && !has(V.bone, 16) ? 215 :
          c.code === lab.arianna && !has(lab.arianna, 2) ? 160 : c.code === V.sweeper ? 120 : 10;
      case V.vision:
        return c.code === V.gaia && !access(V.gaia) ? 210 : c.code === V.weigh && !access(V.weigh) ? 150 : 10;
      case V.bone:
        if (hint === 514) return c.code === V.bone && mainLevel(V.bone, 4) ? 220 :
          c.code === V.rising && c.level === 6 ? 200 : -20;
        if (hint === 504) return c.code === V.vision ? 235 : c.location === 1 ?
          (c.code === V.soul && !has(V.soul, 16) && !has(V.soul, 4) ? 140 : 100) : expendable(c);
        break;
      case V.rising: return c.code === V.soul ? 180 : c.code === V.vision ? 170 : 10;
      case V.abyss:
        if (c.controller !== 1) return resonator.has(c.code) ? 150 : 30;
        return c.location === 8 && outstanding ? publicFieldEffectResponseValue(c, outstanding, frame) + 81 : negation(c);
      case V.bane: return hint === 500 ? expendable(c) : (c.attack ?? 0) / 30;
      case V.disPater:
        if (hint === 507) return c.controller === 1
          ? 100 + (c.attack ?? 0) / 50
          : expendable(c) - (c.attack ?? 0) / 50;
        return (c.attack ?? 0) / 50;
      case V.curses: if (hint === 573) return negation(c); break;
      case V.crimson:
        if (hint === 503) return c.controller === 1 ? removal(c, 'banish') : expendable(c) - 45;
        if (hint === 510) return c.code === V.weigh ? 120 : 0;
        break;
      case V.slumber:
        if (hint === 514) return c.controller === 1 ? (c.attack ?? 0) / 40 : (urgent ? 100 : 0) + (c.attack ?? 0) / 80;
        break;
      case V.hugin:
      case V.munin: if (hint === 501) return expendable(c); break;
      case V.geri:
      case V.freki: if (hint === 502) return removal(c, 'destroy'); break;
    }
    if (context !== undefined && runick.has(context) && c.location === 64) {
      if (c.code === V.hugin && fountainRoute) return 240;
      if (c.code === V.geri && has(V.fountain, 16) && !fountainInReach) return 230;
      return c.code === V.geri ? 145 : c.code === V.freki ? 130 : c.code === V.hugin ? 110 : 60;
    }
    if ((context === V.tip || context === V.geri || context === V.freki) && (runick.has(c.code) || c.code === V.fountain))
      return c.code === V.fountain ? fountainInReach ? -100 : 230 :
        (c.code === V.curses ? 155 : c.code === V.fire ? 150 : c.code === V.destruction ? 140 : 100) -
          (access(c.code) ? 100 : 0);
    return undefined;
  }

  function sendPriority(c: Card) {
    if (c.code === V.ntss && enemy.some(x => removal(x, 'destroy') >= 55)) return 270;
    if (c.code === V.titaniklad && own.some(x => x.location === 1 && dogmatika.has(x.code))) return 220;
    if (c.code === V.garura && !resources.drawLocked) return 205;
    if (c.code === V.pegasus || c.code === V.fossilKnight || c.code === V.fossilMachine) return 170;
    return 70 - (c.attack ?? 0) / 200;
  }

  function dogmatikaPriority(c: Card, summon: boolean) {
    if (c.code === V.thunderbolt && (summon || dogmatikaSets) && !has(c.code, 2)) return 210;
    if (c.code === V.ecclesia && !has(c.code, 2) && !has(c.code, 4)) return 200;
    if (c.code === V.fleur && !has(c.code, 2)) return 190;
    if (c.code === V.punishment) return access(c.code) ? 55 : 170;
    return 60;
  }

  function option(context: number | undefined) {
    if (context === V.bone) return V.bone * 16 + (mainLevel(V.bone, 4) && hasTune ? 2 : 1);
    return undefined;
  }

  function copyScore(code: number) {
    if (code === V.punishment) return punishment();
    if (paleo.has(code)) return paleoTrap(code);
    return -1;
  }

  function beforeFiendLock(
    choices: readonly { label:string; card?:Card|null }[],
    chainPrompt: boolean,
  ): boolean {
    if(resources.fiendExtraOnly)return false;
    if(choices.some(({label,card})=>card&&(
      label==='特殊召唤'&&redDragon.has(card.code)&&special(card.code)>0||
      ['发动','连锁发动'].includes(label)&&isRunickQuickPlay(card.code)&&effectNumber(card)===1&&runickMode(card.code,1)>0
    )))return true;
    if(!chainPrompt)return false;
    // Passing a free chain in Main 1 opens the following normal or Synchro summon.
    return !last&&canStartSynchro&&(soulUsable||hasTune&&bodies.some(c=>!((c.type??0)&0x1000)&&
      ![lab.lovely,lab.lady].includes(c.code)));
  }

  return { battleLethal, beforeFiendLock, synchroPlan: canStartSynchro && !developed, activation, normal, special, selection, option, copyScore };
}
