import {publicEffectClearsBackrow,publicProtocolProtection,publicActivationNegationProtected,assessPublicEffect,publicEffectDrawsAfterCost,publicEffectFusionSummons,publicEffectHasNormalSummonAlternative,publicEffectNegatesFaceupBoard,publicEffectOnlyNegatesFieldTargets,publicEffectRevivesFromGrave,publicEffectSendsToGrave,publicEffectSpecialSummons,publicEffectSummonsSource,publicMonsterTargetable,publicNegationTargetValue,publicRankFourMaterial,sharedCounterRegistry,type PublicEffect,type PublicTarget} from './SharedPublicEffects.ts';
import {hasUsedEffect,interruptsGraveLink,publicBanishEngine,publicBanishTriggerValue,publicFieldFollowupValue,publicFieldRemovalValue,publicGraveRemovalValue,publicSynchroMaterialRemovalValue} from './SharedOpponentEvaluation.ts';
import { GENERIC_HANDTRAPS } from './SharedPilotGuardrails.ts';
import { artworkCode } from './SharedArtwork.ts';
/** Public information only; deck adapters may reserve route resources. Native
 * offers, never these scores, establish whether an effect is legal. */
export type MoveKind = 'cost-send' | 'cost-discard' | 'effect-send' | 'effect-discard' |
  'xyz-detach-cost' | 'xyz-detach-effect' | 'fusion-return' | 'link-material';

export interface UtilityCard {code:number;alias?:number;controller:number;location:number;sequence?:number;position?:number;type?:number;attribute?:number;attack?:number;defense?:number;race?:number;status?:number}
export interface UtilityFrame {trapActivationExtends?:boolean;plannedSpecialSummons?:boolean;cards:UtilityCard[];chains:(PublicEffect & {resolved?:boolean})[];used:ReadonlySet<string>;enemyUsed?:ReadonlySet<string>;turnPlayer:number;phase:number;turn:number;lp:number[]}
export interface UtilityContext {drawLocked?:boolean;protectedCards?:ReadonlySet<number>;banishValue?:(c:UtilityCard)=>number;allowExtenders?:boolean;allowProactiveNegation?:boolean;graveDependent?:boolean;resolvedEnemy?:ReadonlySet<number>;reservedBanishTargets?:readonly UtilityCard[]}
export interface UtilityPlan {card:number;location:number;effect:number;selectors:string[];reason:string}

/** Thrust can only set when the opponent controls no monster. Prefer a trap
 * that can interact on their next turn over a spell locked for this turn. */
export function thrustSetSearchValue(c:UtilityCard,f:UtilityFrame):number|undefined {
  if(f.cards.some(x=>x.controller===1&&x.location===4))return;
  if(c.code===10045474)return 900;
  if([94192409,53582587,20899496,31548215].includes(c.code))return 800;
  return;
}

/** HINTMSG_FIELD_FIRST is a UI shortcut, not the full legal target set.
 * Canceling this native prompt opens the complete field/grave selection. */
export function expandFieldFirstSelection(prompt:{opcode:number;cancelable?:boolean},hint:number):boolean {
  return prompt.opcode===15&&prompt.cancelable===true&&hint===575;
}

/** Generic native-offered staples; callers supply only their resource costs. */
export function boardSpellScore(c:UtilityCard,f:UtilityFrame,ctx:{
  drawLocked:boolean;
  drawProhibited:boolean;
  /** Nonnegative loss of the body on the field. Never pass a negated discard score. */
  ownFieldLoss?:(c:UtilityCard)=>number;
  /** @deprecated Same nonnegative loss convention as ownFieldLoss. */
  ownValue?:(c:UtilityCard)=>number;
}):number|undefined {
  const loss = (x:UtilityCard) => Math.max(0, (ctx.ownFieldLoss ?? ctx.ownValue)?.(x) ?? 50);
  const own=f.cards.filter(x=>x.controller===0),enemy=f.cards.filter(x=>x.controller===1),top=f.chains.at(-1);
  if(c.code===35261759)return ctx.drawLocked||ctx.drawProhibited||own.filter(x=>x.location===1).length<15?-1:125;
  if(c.code===53129443){const gain=enemy.filter(x=>x.location===4).reduce((s,x)=>s+Math.max(0,publicFieldRemovalValue(x,f.enemyUsed,{mode:'destroy',targeted:false,cards:f.cards,chains:f.chains})),0);
    if (gain <= 0) return -1;
    const cost=own.filter(x=>x.location===4).reduce((s,x)=>s+loss(x),0);return gain-cost>=85?225:-1;}
  if(c.code===54693926)return enemy.some(x=>publicNegationTargetValue(x,{cards:f.cards,targeted:false})>=90)||enemy.filter(x=>x.location===4&&face(x)&&!((x.status??0)&1)&&((x.type??0)&32)).length>=2?226:-1;
  if(c.code===8267140)return enemy.some(x=>x.location===8&&publicFieldRemovalValue(x,undefined,{mode:'banish',targeted:true,cards:f.cards})>0)&&(f.turnPlayer===0||top?.owner===1)?205:-1;
  if([12580477,18144506,14532163,43898403,35480699].includes(c.code)){
    const monsters=enemy.filter(x=>x.location===4),backrow=enemy.filter(x=>x.location===8);
    const value=(x:UtilityCard)=>publicFieldRemovalValue(x,f.enemyUsed,{mode:'destroy',cards:f.cards,chains:f.chains,targeted:c.code===43898403});
    if(c.code===12580477)return monsters.some(x=>value(x)>=55)?228:-1;
    if(c.code===18144506)return backrow.some(x=>value(x)>0)?228:-1;
    if(c.code===14532163)return backrow.length||monsters.some(x=>((x.position??0)&1)&&value(x)>=55)?228:-1;
    if(c.code===43898403){
      if(!own.some(x=>x.location===2&&x.code!==c.code))return -1;
      return backrow.length>=2||backrow.some(x=>value(x)>=90)||top?.owner===1&&backrow.some(x=>x.code===top.card&&x.sequence===top.sequence)&&assessPublicEffect(top,f).removalStops?226:-1;
    }
    const targets=monsters.filter(x=>face(x)&&!((x.type??0)&0x4000000));
    const gain=targets.reduce((s,x)=>s+publicNegationTargetValue(x,{...f,targeted:false}),0);
    if (gain <= 0) return -1;
    const cost=own.filter(x=>x.location===4&&face(x)&&!((x.type??0)&0x4000000)).reduce((s,x)=>s+loss(x),0);
    return gain-cost>=90&&(f.turnPlayer===0||top?.owner===1)?227:-1;
  }
  if(c.code===35269904)return ctx.drawLocked?-1:205;
  if(c.code===84211599)return ctx.drawLocked||ctx.drawProhibited?-1:200;
  if(c.code===19403423)return c.location===2?150:-1;
  return;
}

/** Mourner is only offered for the just-special-summoned target; do not infer
 * legality from a guessed summon count or a hidden opponent hand. */
export function additionalHandTrapScore(c:UtilityCard,f:UtilityFrame,ctx:UtilityContext={},recentSummon?:UtilityCard):number|undefined {
  if(c.code===52038441){if(!recentSummon||recentSummon.controller!==1)return -1;
    const target=f.cards.find(x=>x.controller===1&&x.location===4&&x.code===recentSummon.code&&x.sequence===recentSummon.sequence);
    return target&&!((target.status??0)&1)&&((target.type??0)&32)?190:-1;}
  if(![91800273,97268402,73642296].includes(c.code))return;
  return utilityPlans(f,ctx).some(p=>p.card===c.code&&p.location===c.location)?c.code===91800273?225:190:-1;
}
export const CONTROL_TRAPS = {
  strike:40605147, roar:36361633, prison:20899496, evenly:15693423, goat:49299410,
  compulsory:94192409, torrential:53582587, judgment:41420027, storming:5650082, skillDrain:82732705, warning:11429811,
  gravedigger:31548215, ground:31849106, gozen:53334471, solemnWarning:84749824,
} as const;
const controlTrapCodes = new Set<number>(Object.values(CONTROL_TRAPS));
export const HAND_TRAPS = {
  ash:14558127, maxx:23434538, imperm:10045474, impulse:40366667, songs:58053438,
  nibiru:27204311, ogre:59438930,
} as const;
export const DRAW_HAND_TRAPS = {
  droll: 94145021, fuwalos: 42141493, purulia: 84192580, nyalus: 87126721,
} as const;
export const isDrawTax = (code: number) => code === HAND_TRAPS.maxx ||
  code === DRAW_HAND_TRAPS.fuwalos || code === DRAW_HAND_TRAPS.purulia || code === DRAW_HAND_TRAPS.nyalus;

function drawHandTrapPhaseAllowed(code: number, frame: UtilityFrame): boolean {
  if (code === DRAW_HAND_TRAPS.droll) return frame.turnPlayer !== 1 || frame.phase !== 512;
  if (code === HAND_TRAPS.maxx && frame.phase !== 256 && frame.phase !== 512) return true;
  if (code === DRAW_HAND_TRAPS.fuwalos || code === DRAW_HAND_TRAPS.purulia || code === DRAW_HAND_TRAPS.nyalus) {
    if ([1, 2, 4].includes(frame.phase)) return true;
  } else if (code !== HAND_TRAPS.maxx) return true;

  return frame.chains.some(link => {
    if (link.owner !== 1 || link.disabled || link.resolved) return false;
    if (code === HAND_TRAPS.maxx) return publicEffectSpecialSummons(link);
    const description = link.description ?? link.card * 16 + link.effect;
    const effect = sharedCounterRegistry.effects.find(entry => entry.card === link.card &&
      (!entry.locations || entry.locations.includes(link.location)) &&
      (entry.descriptions ? entry.descriptions.includes(description) :
        description === entry.card * 16 + entry.effect || entry.descriptionZero && description === 0));
    const zones = effect?.tags.filter(tag => tag.endsWith('_special') && tag !== 'token_special') ?? [];
    // Competing zones outside the tax's coverage do not promise a draw.
    return zones.length > 0 && zones.every(zone => code === DRAW_HAND_TRAPS.fuwalos
      ? zone === 'deck_special' || zone === 'extra_special'
      : code === DRAW_HAND_TRAPS.nyalus ? zone === 'grave_special' || zone === 'banished_special' : zone === 'hand_special');
  });
}

/** Value a revealed card as next-turn interaction after the caller has built
 * its board. This is a reserve estimate, not an activation-legality claim. */
export function reserveInterruptionValue(c:UtilityCard,f:UtilityFrame):number {
  const code=artworkCode(c.code);
  if(f.cards.some(x=>x.controller===0&&[2,8].includes(x.location)&&artworkCode(x.code)===code))return 0;
  if(code===HAND_TRAPS.imperm)return 100;
  if(code===HAND_TRAPS.ash||isDrawTax(code))return 90;
  if([HAND_TRAPS.ogre,DRAW_HAND_TRAPS.droll,97268402,73642296,52038441,24508238].includes(code))return 80;
  return 0;
}

export function drawHandTrapScore(card: UtilityCard, frame: UtilityFrame, context: {
  drawLocked: boolean; ownDrawTaxActive: boolean; opponentDrawTaxActive: boolean; canContinueWithoutSearch: boolean;
}): number | undefined {
  if (card.code === DRAW_HAND_TRAPS.droll) {
    const compatible = frame.turnPlayer === 1 ? !context.ownDrawTaxActive :
      context.opponentDrawTaxActive && context.canContinueWithoutSearch;
    return !context.drawLocked && compatible && drawHandTrapPhaseAllowed(card.code, frame) ? 194 : -1;
  }
  if (!isDrawTax(card.code) || card.code === HAND_TRAPS.maxx) return;
  if (frame.turnPlayer === 0 || context.drawLocked || !drawHandTrapPhaseAllowed(card.code, frame) ||
    frame.cards.some(c => c.controller === 0 && (c.location === 4 || c.location === 8))) return -1;
  return card.code === DRAW_HAND_TRAPS.fuwalos ? 154 : card.code === DRAW_HAND_TRAPS.purulia ? 146 : 127;
}

export function drawInterruptionCounterTarget(card: UtilityCard, frame: UtilityFrame): number | undefined {
  const tax = frame.chains.at(-1);
  if (!tax || tax.owner !== 1 || tax.disabled || !(isDrawTax(tax.card) || tax.card === DRAW_HAND_TRAPS.droll)) return;
  if (card.code === NAMED_COUNTERS.called && frame.cards.some(c => c.controller === 1 && c.location === 16 && c.code === tax.card))
    return tax.card;
  if (card.code === NAMED_COUNTERS.crossout && frame.cards.some(c => c.controller === 0 && c.location === 1 && c.code === tax.card) &&
    !frame.chains.some(e => e.owner === 0 && !e.disabled && e.card === tax.card)) return tax.card;
}

export const NAMED_COUNTERS = { called: 24224830, crossout: 65681983 } as const;

/** Recognize alternate artwork of shared answers from native card data.
 * Do not conflate unrelated cards that merely share a treated-as name. */
export function sharedAnswerCardCode(card: Pick<UtilityCard, 'code' | 'alias'>): number {
  return artworkCode(card.code);
}

/** Called by suppresses monster effects via a grave monster with that name.
 * A same-name spell/trap in the grave is not a counter target. */
export function calledEffectTarget(card: UtilityCard, frame: UtilityFrame): number | undefined {
  const source = frame.chains.at(-1);
  if (card.code !== NAMED_COUNTERS.called || source?.owner !== 1 || source.disabled ||
      ![2, 4, 16, 32].includes(source.location) || assessPublicEffect(source, frame).priority < 85) return;
  if (frame.chains.some(e => e.owner === 0 && !e.disabled && e.card === source.card)) return;
  if (frame.cards.some(c => c.controller === 1 && c.location === 16 && c.code === source.card && ((c.type ?? 0) & 1)))
    return source.card;
}

/** Use the address for target selection. The card code alone is suitable for
 * name-based negation, but cannot distinguish copies in the same graveyard. */
export function calledRevivalTargetInstance(card: UtilityCard, frame: Pick<UtilityFrame, 'cards' | 'chains'>): (PublicTarget & { code: number }) | undefined {
  const revival = frame.chains.at(-1);
  if (card.code !== NAMED_COUNTERS.called || revival?.owner !== 1 || revival.resolved ||
      !publicEffectRevivesFromGrave(revival) || revival.targets?.length !== 1) return;
  const target = revival.targets[0];
  if (target.controller !== 1 || target.location !== 16) return;
  const monster = frame.cards.find(c => c.controller === 1 && c.location === 16 &&
    c.sequence === target.sequence && c.code && ((c.type ?? 0) & 1));
  if (monster && !frame.chains.some(link => link.owner === 0 && !link.disabled && link.card === monster.code))
    return { controller: target.controller, location: target.location, sequence: target.sequence, code: monster.code };
}

export function calledRevivalTarget(card: UtilityCard, frame: UtilityFrame): number | undefined {
  return calledRevivalTargetInstance(card, frame)?.code;
}

export function namedDrawCounterPriority(
  card: UtilityCard, countered: number, frame: UtilityFrame, ashOffered: boolean,
  keepNamedForStarter = false,
): number {
  const preservesNextTurn = isDrawTax(countered) &&
    frame.cards.some(c => c.controller === 0 && c.location === 2 && c.code === countered);
  if (ashOffered && isDrawTax(countered) && (preservesNextTurn || keepNamedForStarter)) return 184;
  if (!preservesNextTurn) return 225;
  return card.code === NAMED_COUNTERS.called ? 213 : 225;
}
export const ABSOLUTE_KING_BACK_JACK = 60990740;
const standardHandTrapCodes = new Set<number>(Object.values(HAND_TRAPS));
const IMPULSE_ATTRIBUTES = 0x1 | 0x8 | 0x10;
export const GRAVE_SHUFFLERS: ReadonlySet<number> = new Set([63542003, 99937011]);

export function graveShuffleScore(card: UtilityCard, frame: UtilityFrame): number | undefined {
  if (!GRAVE_SHUFFLERS.has(card.code)) return;
  if (card.location === 2) return frame.turnPlayer === 0 &&
    frame.cards.some(c => c.controller === 0 && c.location === 2 && c.code !== card.code && GRAVE_SHUFFLERS.has(c.code))
    ? 113 : -1;
  if (card.location !== 4 && card.location !== 16) return -1;
  if (frame.chains.some(e => e.owner === 0 && GRAVE_SHUFFLERS.has(e.card) && !e.disabled)) return -1;
  const value = Math.max(0, ...frame.cards.map(c => graveShuffleValue(c, frame)));
  return value >= 105 ? 185 : frame.phase === 512 && value >= 95 ? 123 : -1;
}

export function graveShuffleValue(card: UtilityCard, frame: UtilityFrame): number {
  return card.controller === 1 && card.location === 16
    ? publicGraveRemovalValue(card, { chains: frame.chains }) : -50;
}

export function orderRevealedNormalTraps(
  revealed: readonly UtilityCard[], known: readonly UtilityCard[], trapValue: (code: number) => number,
): { indices: number[]; topTrap?: number } {
  const ordered = revealed.map((card, index) => {
    const type = card.type ?? known.find(c => c.code === card.code)?.type;
    return { card, index, normalTrap: type === 4 };
  }).sort((a, b) =>
    Number(b.normalTrap) - Number(a.normalTrap) ||
    (a.normalTrap && b.normalTrap ? trapValue(b.card.code) - trapValue(a.card.code) : 0));
  return {
    indices: ordered.map(entry => entry.index),
    topTrap: ordered[0]?.normalTrap ? ordered[0].card.code : undefined,
  };
}

/** An adapter supplies the starter effects worth protecting. The offered
 * counter must suppress the specific opposing link that can stop one. */
export function namedStarterProtection(
  card: UtilityCard, frame: UtilityFrame, protectedEffects: ReadonlySet<number>,
  needsSource?: (effect: PublicEffect) => boolean,
): number | undefined {
  if (card.code !== NAMED_COUNTERS.called && card.code !== NAMED_COUNTERS.crossout) return;
  const counter = frame.chains.at(-1);
  if (counter?.owner !== 1 || counter.disabled) return;
  const directTarget = frame.chains.at(-2);
  const stopsStarter = frame.chains.some(effect => {
    if (effect.owner !== 0 || effect.disabled || !protectedEffects.has(effect.card)) return false;
    if (counter.card === HAND_TRAPS.ash) return effect === directTarget;
    if (counter.card === HAND_TRAPS.ogre && effect === directTarget && effect.location === 4)
      return needsSource?.(effect) === true;
    if (counter.card === NAMED_COUNTERS.called) {
      return counter.targets?.some(target => target.controller === 0 && target.location === 16 &&
        frame.cards.some(c => c.controller === 0 && c.location === 16 && c.sequence === target.sequence && c.code === effect.card));
    }
    if (publicEffectNegatesFaceupBoard(counter)) return effect.location === 4 || effect.location === 8;
    return (counter.card === HAND_TRAPS.imperm || counter.card === 97268402 || publicEffectOnlyNegatesFieldTargets(counter)) &&
      counter.targets?.some(target => target.controller === 0 && target.location === effect.location && target.sequence === effect.sequence);
  });
  if (!stopsStarter) return;
  if (card.code === NAMED_COUNTERS.called) {
    if (frame.cards.some(c => c.controller === 1 && c.location === 16 && c.code === counter.card && ((c.type ?? 0) & 1)))
      return counter.card;
    return;
  }
  if (frame.cards.some(c => c.controller === 0 && c.location === 1 && c.code === counter.card) &&
      !frame.chains.some(effect => effect.owner === 0 && !effect.disabled && effect.card === counter.card))
    return counter.card;
}

export function standardHandTrapScore(
  card:UtilityCard,f:UtilityFrame,ctx:{
    stopDraw:()=>boolean;
    protectBoard:boolean;
    preserveLightRoute:boolean;
    priorityFieldTargets:ReadonlySet<number>;
    opponentNormalUsed?:boolean;
    breakingBoard?:boolean;
    minimumFieldThreat?:number;
    minimumAshThreat?:number;
  },
):number|undefined{
  const id=card.code;
  if(!standardHandTrapCodes.has(id))return;
  const last=f.chains.at(-1);
  const enemy=last?.owner===1?last:undefined;
  const own=f.cards.filter(c=>c.controller===0);
  if(id===HAND_TRAPS.ash){
    if(!enemy||publicProtocolProtection(enemy,f)||(enemy.card===HAND_TRAPS.maxx&&!ctx.stopDraw()))return -1;
    if(assessPublicEffect(enemy,f).priority<(ctx.minimumAshThreat??0))return -1;
    if(f.turn===1&&publicEffectDrawsAfterCost(enemy))return -1;
    return 200;
  }
  if(id===HAND_TRAPS.maxx)return f.turnPlayer===1&&drawHandTrapPhaseAllowed(id,f)&&own.filter(c=>c.location===1).length>5?150:-1;
  if (id === HAND_TRAPS.nibiru) {
    if (last?.owner === 0 || f.turnPlayer !== 1) return -1;
    const opposing = f.cards.filter(c => c.controller === 1 && c.location === 4 && face(c));
    const ownBodies = own.filter(c => c.location === 4 && face(c));
    const removable = opposing.reduce((sum, c) => sum + Math.max(0,
      publicFieldRemovalValue(c, f.enemyUsed, { mode: 'send', cards: f.cards, chains: f.chains })), 0);
    const lost = ownBodies.reduce((sum, c) => sum + (ctx.priorityFieldTargets.has(c.code) ? 92 : 35), 0);
    return opposing.length >= 2 && removable - lost >= 86 ? 179 : -1;
  }
  if (id === HAND_TRAPS.ogre) {
    if (!enemy || enemy.disabled) return -1;
    const source = f.cards.find(c => c.controller === 1 && c.code === enemy.card &&
      c.location === enemy.location && c.sequence === enemy.sequence && face(c));
    if (!source) return -1;
    const value = publicFieldRemovalValue(source, f.enemyUsed, { mode: 'destroy', cards: f.cards, chains: f.chains });
    const assessment = assessPublicEffect(enemy, f);
    // Ogre's narrow source-only window can already break this visible pair.
    // Preserve a flexible field removal instead of spending both answers.
    if (ctx.protectBoard && value > 0 && publicSynchroMaterialRemovalValue(source, { cards: f.cards }) >= 94)
      return 219;
    return value >= 90 || value >= 65 && (source.location === 8 || assessment.removalStops || assessment.priority >= 95)
      ? 176 : -1;
  }
  if(id===HAND_TRAPS.imperm){
    const faceMonsters=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c));
    if(enemy?.location===4&&!publicProtocolProtection(enemy,f)&&assessPublicEffect(enemy,f).priority>=(ctx.minimumFieldThreat??0)&&faceMonsters.some(c=>c.code===enemy.card&&c.sequence===enemy.sequence&&
        !((c.status??0)&1)&&publicMonsterTargetable(c,f)))return 190;
    const proactive=f.turnPlayer===0&&(f.phase===4||f.phase===256)&&!last&&faceMonsters.some(c=>{
      const value=publicNegationTargetValue(c,f);
      return value >= (ctx.breakingBoard ? 95 : 105) || value > 0 && ctx.priorityFieldTargets.has(c.code);
    });
    return proactive?185:-1;
  }
  if(!enemy||enemy.disabled)return -1;
  if(f.turnPlayer===1&&ctx.opponentNormalUsed===false&&publicEffectHasNormalSummonAlternative(enemy))return -1;
  const threat=assessPublicEffect(enemy,f);
  if(threat.priority<60)return -1;
  if(id===HAND_TRAPS.impulse&&threat.origin==='shared-table'&&threat.priority<85&&ctx.protectBoard&&
    own.some(c=>c.code===HAND_TRAPS.imperm&&c.location===8))return -1;
  if(card.location===8)return id===HAND_TRAPS.impulse?188:194;
  const conflicts=own.some(c=>c.location===2&&((c.type??0)&1)&&(id===HAND_TRAPS.songs||((c.attribute??0)&IMPULSE_ATTRIBUTES)));
  const threshold=id===HAND_TRAPS.impulse&&ctx.preserveLightRoute?95:conflicts?85:0;
  return threat.priority<threshold?-1:id===HAND_TRAPS.impulse?180:175;
}

function prisonBanishValue(card:UtilityCard,f:UtilityFrame) {
  return publicFieldRemovalValue(card,undefined,{cards:f.cards,chains:f.chains,mode:'banish'});
}

function prisonPairValue(own:UtilityCard,enemy:UtilityCard,f:UtilityFrame,protectedCards:ReadonlySet<number>) {
  if (!((own.race??0)&(enemy.race??0))) return -Infinity;
  return prisonBanishValue(enemy,f)-(protectedCards.has(own.code)?100:(own.status??0)&1?5:25+(own.attack??0)/200);
}

export function controlTrapScore(
  card:UtilityCard,f:UtilityFrame,protectedCards:ReadonlySet<number>,protectedEffects:ReadonlySet<number>,
  incomingAttack:number,pendingSummon?:UtilityCard,recentSummon?:UtilityCard,
):number | undefined {
  if(!controlTrapCodes.has(card.code))return;
  const enemy=f.chains.at(-1), previous=f.chains.at(-2);
  const opposing=f.cards.filter(c=>c.controller===1), faceMonsters=opposing.filter(c=>c.location===4&&face(c));
  const own=f.cards.filter(c=>c.controller===0),ownField=own.filter(c=>c.location===4);
  const lp=f.lp[0]??8000;
  if(enemy&&[CONTROL_TRAPS.solemnWarning,CONTROL_TRAPS.judgment,CONTROL_TRAPS.strike].includes(card.code as never)&&(publicActivationNegationProtected(enemy,f)||publicProtocolProtection(enemy,f)))return -1;
  if(card.code===CONTROL_TRAPS.solemnWarning){
    if(lp<=2000)return -1;
    if(!enemy)return pendingSummon?.controller===1&&publicFieldRemovalValue(pendingSummon,f.enemyUsed,{cards:f.cards,mode:'send',targeted:false})>=75?205:-1;
    if(enemy.owner!==1||enemy.disabled)return -1;
    // Native offers this counter only for an effect that includes a summon.
    // Paying 2000 LP for a low-value body leaves no budget for the real extension.
    return assessPublicEffect(enemy,f).priority>=(lp<=4000?100:90)?210:-1;
  }
  if (card.code === CONTROL_TRAPS.ground) {
    if (f.turnPlayer !== 1 || enemy?.owner !== 1 || enemy.disabled ||
        ![4, 8].includes(enemy.location) || publicBanishEngine(enemy)) return -1;
    const taxesOwnGrave = f.chains.some(e => e.owner === 0 && !e.disabled &&
      (publicEffectSendsToGrave(e) || publicEffectFusionSummons(e)));
    return !taxesOwnGrave && (publicEffectFusionSummons(enemy) || publicEffectSendsToGrave(enemy)) ? 144 : -1;
  }
  if (card.code === CONTROL_TRAPS.gozen) {
    const attributes = (group: UtilityCard[]) => new Set(group.filter(face).map(c => c.attribute).filter(Boolean));
    return attributes(ownField).size <= 1 && attributes(faceMonsters).size >= 2 ? 168 : -1;
  }
  if (card.code === CONTROL_TRAPS.gravedigger) {
    if (enemy?.owner !== 1 || enemy.disabled || ![2, 16, 32].includes(enemy.location)) return -1;
    const protectingStarter = previous?.owner === 0 && !previous.disabled && protectedEffects.has(previous.card) &&
      (enemy.card === HAND_TRAPS.ash || publicEffectOnlyNegatesFieldTargets(enemy) ||
        enemy.targets?.some(t => t.controller === 0 && t.location === previous.location && t.sequence === previous.sequence));
    return protectingStarter || lp <= 1800 || (f.lp[1] ?? 8000) <= 2000 || assessPublicEffect(enemy, f).priority >= 82
      ? 201 : -1;
  }
  if (card.code === CONTROL_TRAPS.warning) {
    const target = recentSummon?.controller === 1 && faceMonsters.find(c =>
      c.code === recentSummon.code && c.sequence === recentSummon.sequence);
    if (!target || ((target.status ?? 0) & 1) || enemy?.owner === 0) return -1;
    const activated = f.chains.some(e => e.owner === 1 && e.card === target.code && e.location === 4 &&
      e.sequence === target.sequence && !e.disabled);
    return activated || ((target.type ?? 0) & 0x1000) || publicRankFourMaterial(target) ? 171 : -1;
  }
  if (card.code === CONTROL_TRAPS.storming) {
    const attackers = faceMonsters.filter(c => ((c.position ?? 0) & 1) && (c.attack ?? 0) > 0);
    return attackers.length >= 2 || attackers.some(c =>
      publicFieldRemovalValue(c, f.enemyUsed, { mode: 'return', cards: f.cards, chains: f.chains }) >= 90) ||
      incomingAttack >= lp ? 208 : -1;
  }
  if (card.code === CONTROL_TRAPS.skillDrain) {
    if (lp <= 1400 || enemy?.owner === 0) return -1;
    const active = faceMonsters.filter(c => !((c.status ?? 0) & 1) && ((c.type ?? 0) & 0x20));
    const waiting = active.find(c => enemy?.owner === 1 && !enemy.disabled && enemy.location === 4 &&
      c.sequence === enemy.sequence && c.code === enemy.card);
    const disrupted = waiting && enemy ? assessPublicEffect(enemy, f).priority : 0;
    const ownLiveEffects = ownField.filter(c => face(c) && !((c.status ?? 0) & 1) &&
      (protectedCards.has(c.code) || f.chains.some(e => e.owner === 0 && e.card === c.code && !e.disabled))).length;
    return disrupted >= 90 && (!ownLiveEffects || active.length >= 3) ||
      f.turnPlayer === 0 && !ownLiveEffects && active.filter(c => publicNegationTargetValue(c, { ...f, targeted:false }) >= 90).length >= 2
      ? 186 : -1;
  }
  if (card.code === CONTROL_TRAPS.compulsory) {
    const targets = faceMonsters.map(c => controlTrapReturnValue(c, f));
    return targets.some(value => value >= 93) ? 133 :
      incomingAttack >= lp && f.turnPlayer === 1 && f.phase >= 8 && f.phase <= 128 && targets.some(value => value >= 55)
        ? 142 : -1;
  }
  if (card.code === CONTROL_TRAPS.torrential) {
    const opposingValue = faceMonsters.reduce((sum, c) =>
      sum + Math.max(0, publicFieldRemovalValue(c, f.enemyUsed, { mode: 'destroy', cards: f.cards, chains: f.chains })), 0);
    const ownCost = ownField.reduce((sum, c) => sum + (protectedCards.has(c.code) ? 125 : 45), 0);
    return opposingValue - ownCost >= 94 ? 155 : -1;
  }
  if (card.code === CONTROL_TRAPS.judgment) {
    if (!enemy) return pendingSummon?.controller===1 && Math.max(prisonBanishValue(pendingSummon, f),publicFieldFollowupValue({...pendingSummon,position:1},f.enemyUsed)) >= 90 ? 190 : -1;
    if (enemy.owner !== 1 || enemy.disabled || enemy.location !== 8) return -1;
    const protects = enemy.targets?.filter(t => t.controller === 0 &&
      (t.location === 8 || ownField.some(c => c.sequence === t.sequence && t.location === 4 && protectedCards.has(c.code))));
    const massBackrow=publicEffectClearsBackrow(enemy)&&own.filter(c=>c.location===8&&!(c.code===card.code&&c.sequence===card.sequence)).length>=2;
    return massBackrow || publicEffectFusionSummons(enemy) || (protects?.length ?? 0) >= 2 ||
      assessPublicEffect(enemy, f).priority >= (f.trapActivationExtends?75:105) ? 194 : -1;
  }
  if(card.code===CONTROL_TRAPS.strike){
    if(lp<=1500)return -1;
    if(!enemy)return pendingSummon && prisonBanishValue(pendingSummon,f)>=92 ? 190 : -1;
    if(enemy.owner!==1||enemy.disabled)return -1;
    if(enemy.targets?.length&&enemy.targets.every(t=>t.controller===1)&&publicEffectOnlyNegatesFieldTargets(enemy))
      return -1;
    const protects=previous?.owner===0&&!previous.disabled&&protectedEffects.has(previous.card)&&
      (enemy.card===14558127||enemy.targets?.some(t=>t.controller===0&&t.location===previous.location&&t.sequence===previous.sequence));
    if(previous?.owner===0&&enemy.card===HAND_TRAPS.ash)return protects?202:-1;
    const threat=assessPublicEffect(enemy,f).priority;
    return protects||threat>=(f.trapActivationExtends?75:88) ? 202 : -1;
  }
  if(card.code===CONTROL_TRAPS.roar){
    if(f.turnPlayer!==1||f.phase!==8||incomingAttack<=0||f.used.has('resolved:'+CONTROL_TRAPS.roar)||
      f.chains.some(e=>e.owner===0&&e.card===CONTROL_TRAPS.roar&&!e.disabled))return -1;
    const damageThreshold=Math.min(lp,3000);
    if(!ownField.length&&incomingAttack>=damageThreshold||incomingAttack>=lp+2500)return 221;
    if(ownField.length!==1)return -1;
    const blocker=ownField[0];
    const defending=Boolean((blocker.position??0)&12);
    const strength=defending?blocker.defense:blocker.attack;
    if(strength===undefined)return -1;
    const attackers=faceMonsters.filter(c=>((c.position??0)&1)&&(c.attack??0)>0);
    // An attack that is already declared can clear the blocker. Roar needs
    // to resolve before a different monster declares the follow-up attack.
    const followUp=attackers.some(c=>{
      const attack=c.attack??0;
      return (defending?attack>strength:attack>=strength)&&incomingAttack-attack>=damageThreshold;
    });
    return followUp?221:-1;
  }
  if(card.code===CONTROL_TRAPS.evenly){
    const ownCount=own.filter(c=>c.location===4||c.location===8).length+Number(card.location===2);
    return opposing.filter(c=>c.location===4||c.location===8).length-ownCount>=2 ? 205 : -1;
  }
  if(card.code===CONTROL_TRAPS.prison){
    const grave=opposing.filter(c=>c.location===16&&((c.type??0)&1));
    const threats=faceMonsters.filter(c=>prisonBanishValue(c,f)>=84);
    const liveBanish=grave.some(c=>threats.some(x=>(c.race??0)&(x.race??0))||
      ownField.some(x=>face(x)&&threats.some(y=>prisonPairValue(x,y,f,protectedCards)>=55)));
    return liveBanish || grave.some(c=>publicGraveRemovalValue(c,{chains:f.chains})>=105) ? 148 :
      f.turnPlayer===1&&f.phase===8&&!ownField.length&&incomingAttack>=lp ? 136 : -1;
  }
  if(card.code===CONTROL_TRAPS.goat){
    if(card.location===8)return enemy?.owner===1&&publicGoatSummonDeclaration(f)?178:-1;
    return card.location===16&&f.turnPlayer===1&&f.phase===4&&!enemy&&publicGoatDeclaration(f,protectedCards) ? 142 : -1;
  }
}

export function controlTrapReturnValue(card: UtilityCard, frame: UtilityFrame): number {
  if (card.location !== 4) return -1;
  return publicFieldRemovalValue(card, frame.enemyUsed, {
    cards: frame.cards, chains: frame.chains, mode: 'return', targeted: true,
  });
}

export function publicGoatSummonDeclaration(f:UtilityFrame):number|undefined{
  const pending=f.chains.findLast(e=>e.owner===1&&!e.disabled);
  if(pending?.location===32&&publicEffectSummonsSource(pending))return pending.card;
}

/** Name only a public, live field engine. The grave effect governs future
 * activations, so it is used in an open window before that engine acts. */
export function publicGoatDeclaration(f:UtilityFrame,protectedCards:ReadonlySet<number>):number|undefined{
  const candidates=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c)&&!((c.status??0)&1)&&!protectedCards.has(c.code))
    .map(c=>({code:c.code,value:assessPublicEffect({card:c.code,location:4,owner:1,effect:0,key:''},f).priority}))
    .filter(c=>c.value>=90).sort((a,b)=>b.value-a.value);
  return candidates[0]?.code;
}

export function icePrisonSelection(
  p:{opcode:number;cards?:UtilityCard[];selected?:UtilityCard[]},f:UtilityFrame,protectedCards:ReadonlySet<number>,
):{value:number}|{indices:number[]}|undefined{
  const match=(c:UtilityCard)=>f.cards.find(x=>x.code===c.code&&x.controller===c.controller&&x.location===c.location&&x.sequence===c.sequence)??c;
  const opponents=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c));
  if(p.opcode===13){
    const worthwhile=f.cards.some(c=>c.controller===0&&c.location===4&&face(c)&&
      opponents.some(e=>prisonPairValue(c,e,f,protectedCards)>=55));
    return {value:Number(worthwhile)};
  }
  if(!p.cards?.length)return;
  const own=f.cards.filter(c=>c.controller===0&&c.location===4&&face(c));
  const selected=p.selected?.map(match)??[];
  const options=p.cards.map((candidate,index)=>{
    const c=match(candidate);
    const value=c.location===16 ?
      Math.max(0,...opponents.filter(e=>(c.race??0)&(e.race??0)).map(e=>prisonBanishValue(e,f)))+
      publicGraveRemovalValue(c,{chains:f.chains})/4+Math.max(c.attack??0,c.defense??0)/200 :
      c.controller===0 ? Math.max(...(selected.length?selected:opponents).map(e=>prisonPairValue(c,e,f,protectedCards))) :
      Math.max(...(selected.length?selected:own).map(a=>prisonPairValue(a,c,f,protectedCards)));
    return {index,value};
  }).sort((a,b)=>b.value-a.value);
  return {indices:[options[0].index]};
}
export const BYSTIALS=[33854624,6637331,60242223,72656408];
export const DD_CROW=24508238;
/** Grave removal is not a negate: prefer an actual recovery target, and do
 * not donate a banish trigger to a publicly known banish engine. */
export function graveInterruptionTargetValue(c:UtilityCard,f:UtilityFrame):number {
  if(c.controller!==1||c.location!==16)return -1000;
  if(f.chains.some(e=>e.owner===0&&!e.disabled&&!e.resolved&&(e.card===DD_CROW||BYSTIALS.includes(e.card))&&
    e.targets?.some(t=>t.controller===c.controller&&t.location===c.location&&t.sequence===c.sequence)))return -500;
  if(interruptsGraveLink(c,f.chains))return 120;
  if(publicBanishTriggerValue(c,f.enemyUsed)>=60)return -100;
  const value=publicGraveRemovalValue(c,{cards:f.cards,chains:f.chains});
  const pending=f.chains.findLast(e=>e.owner===1&&!e.disabled&&!e.resolved&&e.location===16&&e.card===c.code&&e.sequence===c.sequence);
  // A draw/search already on the chain survives removal of its source. A
  // genuine self-revival or another link's grave target remains interruptible.
  return pending&&!publicEffectSummonsSource(pending)&&value<115?Math.min(value,45):value;
}
export function graveInterruptionScore(c:UtilityCard,f:UtilityFrame,allowBody=false):number|undefined {
  if(c.code===33854624&&c.location===4)return 173;
  if(c.code===6637331&&c.location===16)return f.cards.some(x=>x.controller===1&&x.location===4)?191:-1;
  if(c.location!==2||c.code!==DD_CROW&&!BYSTIALS.includes(c.code))return;
  const candidates=f.cards.filter(x=>x.location===16&&(c.code===DD_CROW||((x.type??0)&1)&&((x.attribute??0)&48)));
  const value=Math.max(-1000,...candidates.map(x=>graveInterruptionTargetValue(x,f)));
  if(value>=115)return 211;
  if(value>=80)return 169;
  return c.code!==DD_CROW&&allowBody&&value>=45?135:-1;
}
const face=(c:UtilityCard)=>!!((c.position??1)&5);
/** Only the original card type seals responses. Protect an unused hand
 * interruption when the alternative is a recoverable engine spell. */
const monsterCounters = new Set([84815190, 4280258, 39552584, 50954680, 27548199, 37818794,
  79606837, 44665365, 53262004, 84330567, 63767246, 9753964]);
export function dropletMonsterCost<T extends { c: UtilityCard }>(spare: T[], cards: readonly UtilityCard[],
  used?: ReadonlySet<string>) {
  const counter = cards.some((c: UtilityCard & { disabled?: boolean }) => {
    if (c.controller !== 1 || c.location !== 4 || !face(c) || c.disabled || (c.status ?? 0) & 1) return false;
    if (c.code === 4280258) return (c.attack ?? 800) >= 800;
    if (c.code === 84815190) return !hasUsedEffect(used, c.code, 1, 4);
    return monsterCounters.has(c.code);
  });
  if (!counter) return;
  // WANTED is reusable from the grave. Keep the last hand trap in this
  // situation, but still seal monster responses if another body is spare.
  const preserveLastTrap = spare.some(x => x.c.code === 80845034) &&
    spare.filter(({ c }) => c.location === 2 && GENERIC_HANDTRAPS.has(c.code)).length === 1;
  return spare.find(({ c }) => {
    if (!((c.type ?? 0) & 1) && (c.type || c.location !== 4)) return false;
    if (c.location === 4 && face(c) && !((c.status ?? 0) & 1) &&
        ((c.attack ?? 0) >= 2500 || monsterCounters.has(c.code))) return false;
    return !(preserveLastTrap && c.location === 2 && GENERIC_HANDTRAPS.has(c.code));
  });
}

function dropletThreatValue(c:UtilityCard,f:UtilityFrame):number {
  if(c.controller!==1||c.location!==4||!face(c)||((c.status??0)&1))return 0;
  const pending=f.chains.filter(e=>e.owner===1&&!e.disabled&&!e.resolved&&e.location===4&&e.card===c.code&&e.sequence===c.sequence);
  return Math.max(publicNegationTargetValue(c,{...f,targeted:false}),0,...pending.map(e=>assessPublicEffect(e,f).priority));
}
export function utilityPlans(f:UtilityFrame,ctx:UtilityContext={}):UtilityPlan[]{
  const out:UtilityPlan[]=[],enemy=f.chains.at(-1),own=f.cards.filter(c=>c.controller===0),field=own.filter(c=>c.location===4);
  const add=(card:number,location:number,effect:number,selectors:string[],reason:string)=>{
    if(!hasUsedEffect(f.used,card,effect,location)&&own.some(c=>c.code===card&&c.location===location))out.push({card,location,effect,selectors,reason});
  };
  // Shifter must precede a discarded hand trap filling our Graveyard.
  if(!own.some(c=>c.location===16)&&!field.length&&!ctx.graveDependent)
    add(91800273,2,0,[],'墓地为空且当前路线不依赖墓地，吸引者先于弃手坑');
  if(f.turnPlayer===1&&!ctx.drawLocked){
    if(drawHandTrapPhaseAllowed(DRAW_HAND_TRAPS.droll,f))
      add(DRAW_HAND_TRAPS.droll,2,0,[],'锁鸟在原核给出的检索后窗口阻止继续加手');
    if(!own.some(c=>[4,8].includes(c.location)))for(const card of [42141493,84192580,87126721])
      if(drawHandTrapPhaseAllowed(card,f))
        add(card,2,0,[],card===42141493?'鸟 G 在对手展开前建立抽牌压力':card===87126721?'猫 G 覆盖墓地与除外区特召展开':'水母 G 覆盖从手牌召唤的展开');
  }
  if(enemy?.owner===1){
    const threat=assessPublicEffect(enemy,f);
    if(enemy.location===4&&threat.priority>=60)add(97268402,2,0,['utility-enemy'],'遮蒙者处理仍在场上的展开效果');
    if(threat.priority>=50||enemy.card===24224830&&f.chains.some(c=>c.owner===0))for(const code of [73642296,73642297,73642298])add(code,2,0,[],'屋敷童处理原核确认的墓地效果窗口');
  }
  const victims=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c)&&!((c.status??0)&1)&&((c.type??0)&0x20));
  const reacting=enemy?.owner===1&&enemy.location===4&&victims.some(c=>c.code===enemy.card)&&assessPublicEffect(enemy,f).priority>=50;
  if((reacting||ctx.allowProactiveNegation!==false&&victims.some(c=>dropletThreatValue(c,f)>=80)&&f.turnPlayer===0&&(f.phase===4||f.phase===256)&&!f.chains.length)&&own.some(c=>[2,4,8].includes(c.location)&&c.code!==24299458&&!ctx.protectedCards?.has(c.code)))
    for(const loc of [2,8])add(24299458,loc,0,['utility-droplet-cost','utility-droplet-target'],'一滴按费用种类封锁响应并压制实际阻抗');
  if(f.turnPlayer===0&&!f.chains.length)add(25311006,2,0,['utility-talents-option','utility-talents-target'],'三战根据场面选择夺控、补牌或削手');
  if(ctx.allowExtenders!==false&&own.some(c=>c.location===2&&(c.attribute??0)&32)&&own.filter(c=>c.location===1).length>=2&&!ctx.drawLocked&&f.turnPlayer===0&&!f.chains.length)
    add(1475311,2,0,['utility-allure'],'暗之诱惑补手牌并选择可获益的除外对象');
  const graves=f.cards.filter(c=>c.location===16&&(!c.type||c.type&1)&&((c.attribute??0)&48)&&
    !ctx.reservedBanishTargets?.some(x=>x.code===c.code&&x.controller===c.controller&&x.sequence===c.sequence));
  const worthwhile=graves.some(c=>c.controller===1?graveInterruptionTargetValue(c,f)>0:!ctx.protectedCards?.has(c.code)&&(ctx.banishValue?.(c)??0)>0);
  if(field.length<5&&worthwhile&&(f.turnPlayer===1||ctx.allowExtenders!==false))for(const code of BYSTIALS)add(code,2,0,['utility-bystial'],'深渊之兽干扰墓地或提供续行身体');
  // Zone distinguishes description-less summon and grave triggers in the core.
  add(33854624,4,1,[],'玛格巨龙登记结束阶段检索');
  add(6637331,16,1,['utility-enemy'],'德鲁伊鳞虫送墓处理特殊召唤怪兽');
  add(60242223,16,1,['utility-dragon-mill'],'萨隆魔龙补充墓地资源');
  if(field.some(c=>c.code!==72656408&&!ctx.protectedCards?.has(c.code)))add(72656408,4,1,['utility-tribute','utility-enemy'],'巴尔德鸟龙兽解放可用身体处理新终端');
  return out;
}
export function utilitySelection(p:any,purpose:string,f:UtilityFrame,ctx:UtilityContext={}):{answer:any;advance:boolean}|undefined{
  if(p.opcode===14&&purpose==='utility-talents-option'){
    const enemies=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c));
    const hand=f.cards.filter(c=>c.controller===0&&c.location===2);
    const order=enemies.some(c=>(c.attack??0)>=2000)?[1,0,2]:hand.length<4?[0,2,1]:[2,0,1];
    for(const effect of order){
      if(effect===0&&ctx.drawLocked)continue;
      const choice=p.choices?.find((c:any)=>Number(c.description??c.label)===25311006*16+effect);
      if(choice)return {answer:{value:choice.value},advance:true};
    }return;
  }
  if(![15,20,26].includes(p.opcode)||p.opcode!==15&&purpose!=='utility-tribute')return;
  if(p.opcode===26&&p.finishable)return {answer:{cancel:true},advance:true};
  const known=(c:UtilityCard)=>({...f.cards.find(x=>x.code===c.code&&x.controller===c.controller&&x.location===c.location&&x.sequence===c.sequence),...c});
  let pool=(p.cards??[]).map((c:UtilityCard,i:number)=>({c:known(c),i}));
  const enemy=[...f.chains].reverse().find(c=>c.owner===1),keep=(c:UtilityCard)=>ctx.protectedCards?.has(c.code)?1000:0;
  const threatValue=(c:UtilityCard)=>ctx.resolvedEnemy?.has(c.code)&&[21044178,91800273,94145021,23434538].includes(c.code)?0:
    !((c.status??0)&1)?assessPublicEffect({card:c.code,owner:1,location:4,effect:0,key:''}).priority:0;
  let rank:(c:UtilityCard)=>number;
  if(purpose==='utility-bystial'){
    pool=pool.filter(({c}:{c:UtilityCard})=>c.controller===0||graveInterruptionTargetValue(c,f)>0);
    if(!pool.length && p.cancelable)return {answer:{cancel:true},advance:true};
    const available=pool.filter((x:any)=>!ctx.reservedBanishTargets?.some(t=>t.code===x.c.code&&t.controller===x.c.controller&&t.sequence===x.c.sequence));
    if(available.length>=(p.min??1))pool=available;
    rank=c=>c.controller===1?graveInterruptionTargetValue(c,f):(ctx.banishValue?.(c)??0)-keep(c);
  }
  else if(purpose==='utility-allure')rank=c=>(ctx.banishValue?.(c)??0)-keep(c);
  else if(purpose==='utility-enemy')rank=c=>c.controller===1?100+(c.code===enemy?.card?100:0)+(c.attack??0)/1000:-1000;
  else if(purpose.startsWith('utility-counter-target:')){
    const [,code,sequence]=purpose.split(':').map(Number);
    pool=pool.filter((x:any)=>x.c.controller===1&&x.c.code===code&&(x.c.sequence??0)===sequence);rank=()=>1;
  }
  else if(purpose==='utility-droplet-target')rank=c=>c.controller===1?dropletThreatValue(c,f)+(c.attack??0)/10000:-1000;
  else if(purpose==='utility-talents-target')rank=c=>c.controller===1?(c.location===4?(c.attack??0)/100:assessPublicEffect({card:c.code,owner:1,location:2,effect:0,key:''}).priority): -1000;
  else if(purpose==='utility-dragon-search')rank=c=>c.code===6637331?100:c.code===72656408?90:50;
  else if(purpose==='utility-dragon-mill')rank=c=>c.code===32731036?100:c.code===33854624?60:20;
  else if(purpose==='utility-droplet-cost'||purpose==='utility-tribute')rank=c=>-keep(c)+(c.code===6637331?90:c.code===60242223?80:c.location===8&&f.chains.some(x=>x.owner===0&&x.card===c.code)?100:c.location===2?30:-(c.attack??0)/100);
  else return;
  pool.sort((a:any,b:any)=>rank(b.c)-rank(a.c)||a.i-b.i);
  let count=p.min??1;
  if(purpose==='utility-droplet-cost'){
    const victims=f.cards.filter(c=>c.controller===1&&c.location===4&&face(c)&&((c.type??0)&32)&&dropletThreatValue(c,f)>=60);
    // Spend only expendable costs, keep two hand resources for the follow-up.
    const spare=pool.filter((x:any)=>!ctx.protectedCards?.has(x.c.code));
    const budget=Math.max(1,f.cards.filter(c=>c.controller===0&&c.location===2).length-2);
    count=Math.max(count,Math.min(p.max??1,victims.length,spare.length,budget));
    const monster=dropletMonsterCost(spare,f.cards,f.enemyUsed);
    if(monster){pool=pool.filter((x:any)=>x!==monster);pool.unshift(monster);}
  }
  if(pool.length<count)return;
  return {answer:{indices:pool.slice(0,count).map((x:any)=>x.i)},advance:true};
}

/** Main Deck Maliss names can fuel a banish from the grave. */
export const MALISS_GRAVE_RESOURCES: ReadonlySet<number> = new Set([
  32061192, 69272449, 96676583, 20938824, 94722358, 20726052, 57111661, 68337209, 93453053,
]);

const shuffleStaples = new Set<number>([
  ...Object.values(HAND_TRAPS), ...Object.values(DRAW_HAND_TRAPS), ...Object.values(NAMED_COUNTERS),
  DD_CROW, 91800273, 34267821, 97268402, 73642296, 52038441, 17266660, 21074344,
]);
const graveFusionNames = new Set([74078255, 37961969, 572850]);
const graveSelfMovers = new Set([
  // Self-recovery, self-setting and Metalfoes Fusion's shuffle-before-draw.
  55273560, 95515789, 29948294, 51339637, 5380979, 2511, 37629703, 66328392, 94845588, 63198739, 73594093,
  73956664, 84330567, 28226490, 55623480, 5560911, 95440946, 84941194, 47330808, 11335209, 74725513,
]);
const shuffleEngines = new Set([
  ...GRAVE_SHUFFLERS, ...graveFusionNames, ...graveSelfMovers, ...MALISS_GRAVE_RESOURCES,
  20590515, 20612097, 22669793, 67007102, 68829754, 93191801, 94224458, // Golden Land / Eldlixir
  4055337, 21441617, 57835716, 94046012, 703897, // Orcust
  98567237, 35552985, 26434972, 99989863, // Fiendsmith
]);

/** 120+ identifies a live interruption. Lower positive scores deny future
 * resources only. A shuffle never pays the opponent's banishment trigger. */
export function graveShuffleTargetValue(c: UtilityCard, f: UtilityFrame): number {
  if (c.controller !== 1 || c.location !== 16 || !c.code) return -1000;
  const code = artworkCode(c.code);
  if (shuffleStaples.has(code)) return -500;
  const matches = (t: PublicTarget) => t.controller === 1 && t.location === 16 && t.sequence === c.sequence;
  const live = f.chains.filter(e => e.owner === 1 && !e.disabled && !e.resolved);
  if (live.some(e => e.targets?.some(matches))) return 125;
  const pending = live.find((e: PublicEffect & { graveSource?: PublicTarget }) =>
    e.location === 16 && artworkCode(e.card) === code &&
    ('graveSource' in e ? e.graveSource && matches(e.graveSource) : e.sequence === c.sequence));
  if (pending && (graveFusionNames.has(code) || graveSelfMovers.has(code) ||
      publicEffectSummonsSource(pending) || publicEffectFusionSummons(pending))) return 120;
  if (((c.type ?? 0) & 0x4802040) || [84330567, 28226490, 92731385, 68059897, 95454996, 21848500].includes(code))
    return -500;
  if (pending) return -300;
  if (shuffleEngines.has(code)) return 95;
  const value = publicGraveRemovalValue({ ...c, code }, { cards: f.cards });
  return value > 45 ? Math.min(value, 110) : -300;
}

export type BanishFloodgateState = Readonly<{
  allToBanish: boolean;
  monstersToBanish: boolean;
  handDeckMonstersToBanish: boolean;
  shifterActive: boolean;
}>;

/** Feed each public native packet once, including its opcode byte. Only
 * completed, non-negated links create a lingering replacement effect. */
export class BanishFloodgateTracker {
  private readonly pending = new Map<number, number>();
  private shifterUntil = -1;
  private groundUntil = -1;

  observe(opcode: number, bytes: Uint8Array, turn: number, cards: readonly UtilityCard[] = []): void {
    if (opcode === 74 || opcode === 40) this.pending.clear();
    if (opcode === 70 && bytes.length >= 17) {
      const code = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true);
      this.pending.set(bytes[16], artworkCode(code & 0x7fffffff));
    }
    if (![73, 75, 76].includes(opcode)) return;
    const code = this.pending.get(bytes[1]);
    this.pending.delete(bytes[1]);
    if (opcode !== 73) return;
    if (code === 91800273) this.shifterUntil = turn + 1;
    if (code === CONTROL_TRAPS.ground) this.groundUntil = turn;
    // 81674782 also denotes native Dimensional Fissure. A public continuous
    // spell lives only on the field, unlike the turn-long trap replacement.
    if (code === 81674782 && !cards.some(c => c.location === 8 && ((c.position ?? 0) & 5) &&
        c.code === code && ((c.type ?? 0) & 0x20000))) this.groundUntil = turn;
  }

  detect(cards: readonly (UtilityCard & { disabled?: boolean })[], turn: number): BanishFloodgateState {
    const shifterActive = turn <= this.shifterUntil;
    let allToBanish = shifterActive, monstersToBanish = turn <= this.groundUntil, arcLight = false;
    for (const c of cards) {
      if (![4, 8].includes(c.location) || !((c.position ?? 0) & 5) || c.disabled || ((c.status ?? 0) & 1)) continue;
      const id = artworkCode(c.code);
      if (c.location === 8) {
        if (id === 30241314) allToBanish = true;
        if (id === 81674782 || id === 6150044 && !((c.type ?? 0) & 1)) monstersToBanish = true;
      } else {
        if (id === 48626373 || id === 58481572 && c.controller === 1) allToBanish = true;
        if (id === 79606837) arcLight = true;
      }
    }
    monstersToBanish ||= allToBanish;
    return { allToBanish, monstersToBanish, handDeckMonstersToBanish: monstersToBanish || arcLight, shifterActive };
  }
}
