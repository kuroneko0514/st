import registry from '../../../../experiments/shared-interruptions/registry.json' with { type: 'json' };
import {
  InterruptionPolicy,
  type CounterOption,
  type Registry,
  type Frame,
} from '../../../../experiments/shared-interruptions/policy.mts';
import {
  contextualPriority,
  type ThreatContext,
  type CounterCapability,
} from '../../../../experiments/shared-interruptions/assessment.mts';

export interface PublicTarget {
  controller: number;
  location: number;
  sequence: number;
}
export interface PublicEffect {
  card: number;
  effect: number;
  location: number;
  owner: number;
  key: string;
  description?: number;
  sequence?: number;
  disabled?: boolean;
  resolved?: boolean;
  counterTarget?: string;
  targets?: readonly PublicTarget[];
}
export interface PublicAssessment {
  priority: number;
  kind: string;
  origin: 'shared-table' | 'default';
  reason: string;
  removalStops: boolean;
}
export interface PublicCard {
  code: number;
  controller: number;
  location: number;
  sequence?: number;
  position?: number;
  status?: number;
  type?: number;
  level?: number;
  attribute?: number;
  race?: number;
  attack?: number;
  overlays?: readonly number[];
}
export interface PublicContext {
  enemyUsed?: ReadonlySet<string>;
  chains?: readonly PublicEffect[];
  turnPlayer?:number;
  phase?:number;
  cards?: readonly PublicCard[];
  lp?: readonly number[];
  plannedSpecialSummons?: boolean;
}

/** Deck/Extra selection sequences may index a filtered group rather than the
 * zone. Recover printed facts from a known own-zone copy; field instances must
 * still match their physical position so negation and buffs never cross copies. */
export function publicSelectionDetails<T extends PublicCard>(offered: T, cards: readonly T[]): T {
  const exact = cards.find(
    c =>
      c.code === offered.code &&
      c.controller === offered.controller &&
      c.location === offered.location &&
      c.sequence === offered.sequence,
  );
  const printed =
    offered.controller === 0 && [1, 64].includes(offered.location)
      ? cards.find(c => c.code === offered.code && c.controller === 0 && c.location === offered.location)
      : undefined;
  return { ...(exact ?? printed), ...offered };
}

/** Temporarily confirmed identities belong to the addressed viewer. This is
 * selection knowledge, not access to the opponent's unobserved deck. A move,
 * shuffle or completed chain invalidates the physical addresses. */
export class PublicConfirmedSelection {
  private cards = new Map<string, number>();
  observe(opcode: number, bytes: Uint8Array): void {
    if ([32, 33, 39, 50, 74].includes(opcode)) this.cards.clear();
    if (opcode !== 31 || bytes.length < 4 || bytes[1] !== 0) return;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 4; i + 6 < bytes.length; i += 7) {
      const code = view.getUint32(i, true) & 0x7fffffff;
      if (code) this.cards.set(`${bytes[i + 4]}:${bytes[i + 5]}:${bytes[i + 6]}`, code);
    }
  }
  card<T extends PublicCard>(candidate: T): T {
    if (candidate.code) return candidate;
    const code = this.cards.get(`${candidate.controller}:${candidate.location}:${candidate.sequence}`);
    return code ? { ...candidate, code } : candidate;
  }
}
export const sharedCounterRegistry = registry as Registry;

/** Named suppression is public once Called by/Crossout actually banishes its
 * card. The native move, not an announced or negated activation, commits it. */
export class PublicNamedNegation {
  private until = new Map<number, number>();
  observeBanish(source: number, code: number, fromLocation: number, turn: number): void {
    if (source === 24224830 && fromLocation === 16) this.until.set(code, Math.max(this.until.get(code) ?? 0, turn + 1));
    if (source === 65681983 && fromLocation === 1) this.until.set(code, Math.max(this.until.get(code) ?? 0, turn));
  }
  active(code: number, turn: number): boolean {
    return (this.until.get(code) ?? -1) >= turn;
  }
}

/** Public protection can make an otherwise offered field negate's intended
 * target illegal. A facedown card's identity is never needed for Lady's shield. */
export function publicMonsterTargetable(c: PublicCard, context: PublicContext = {}): boolean {
  if (c.code === 90590303 && c.location === 4 && !((c.status ?? 0) & 1) && (c.position ?? 0) & 1) return false;
  if (c.location === 4 && !((c.status ?? 0) & 1) && !((c as { disabled?: boolean }).disabled) && ((c.position ?? 1) & 5) && ([38811586, 37818794, 55410871, 21887175].includes(c.code) || c.code === 42632209 && (c.sequence ?? 0) >= 5)) return false;
  return !(
    c.code === 81497285 &&
    c.location === 4 &&
    !((c.status ?? 0) & 1) &&
    (c.position ?? 1) & 5 &&
    context.cards?.some(x => x.controller === c.controller && [4, 8].includes(x.location) && !!((x.position ?? 0) & 10))
  );
}

export function publicDefenseMonsterEffectLock(cards: readonly PublicCard[]): boolean {
  return cards.some(
    c => c.code === 90590303 && c.location === 4 && !!((c.position ?? 0) & 4) && !((c.status ?? 0) & 1),
  );
}

export function publicThreatContext(context: PublicContext): ThreatContext {
  return {
    ownLp: context.lp?.[0],
    battleDanger: context.turnPlayer===1&&(context.phase??0)>=8&&(context.phase??0)<=128&&
      !!context.cards?.some(c=>c.controller===1&&c.location===4&&!!((c.position??0)&1)&&!((c.status??0)&1)&&
        (c.attack??0)>0&&(c.attack??0)>=Math.max(0,...(context.cards??[]).filter(x=>x.controller===0&&x.location===4&&!!((x.position??0)&5)).map(x=>x.attack??0))),
    plannedSpecialSummons: context.plannedSpecialSummons,
    opponentMonsters: context.cards
      ?.filter(c => c.controller === 1 && c.location === 4 && (c.position ?? 1) & 5)
      .map(c => ({ code: c.code, type: c.type, disabled: !!((c.status ?? 0) & 1) })),
  };
}

function findTaggedRegistryEffect(e: PublicEffectIdentity) {
  const description = e.description ?? e.card * 16 + (e.effect ?? 0);
  return registry.effects.find(x => x.card === e.card && (!x.locations || x.locations.includes(e.location)) && (x.descriptions ? x.descriptions.includes(description) : description === x.card * 16 + x.effect || (!!x.descriptionZero && description === 0)));
}
export function assessPublicEffect(e: PublicEffect, context: PublicContext = {}): PublicAssessment {
  const tagged = findTaggedRegistryEffect(e);
  if (tagged) return { priority: contextualPriority(tagged, e.location, publicThreatContext(context)), kind: ('publicKind' in tagged ? tagged.publicKind : undefined) ?? (tagged.purpose === 'protect_board' ? 'board-clear' : tagged.kind), reason: tagged.name, origin: 'shared-table', removalStops: ('removalStops' in tagged && tagged.removalStops) === true };
  const known = registry.effects.find(
    x => x.card === e.card && x.effect === e.effect && (!x.locations || x.locations.includes(e.location)),
  );
  if (known)
    return {
      priority: contextualPriority(known, e.location, publicThreatContext(context)),
      kind:
        ('publicKind' in known ? known.publicKind : undefined) ??
        (known.purpose === 'protect_board' ? 'board-clear' : known.kind),
      reason: known.name,
      origin: 'shared-table',
      removalStops: ('removalStops' in known && known.removalStops) === true,
    };
  return { priority: 60, kind: 'unknown', reason: '未收录效果的保守补充', origin: 'default', removalStops: false };
}

type PublicEffectIdentity = Pick<PublicEffect, 'card' | 'location' | 'description' | 'disabled'> & { effect?: number };

function publicEffectTags(e: PublicEffectIdentity): readonly string[] {
  const description = e.description ?? e.card * 16 + (e.effect ?? 0);
  const known = registry.effects.find(
    x =>
      x.card === e.card &&
      (!x.locations || x.locations.includes(e.location)) &&
      (x.descriptions
        ? x.descriptions.includes(description)
        : description === x.card * 16 + x.effect || (!!x.descriptionZero && description === 0)),
  );
  return known?.tags ?? [];
}

/** A pending public effect can commit a summon without exposing any deck card. */
export function publicEffectSpecialSummons(e: PublicEffect): boolean {
  return publicEffectTags(e).some(tag => tag.endsWith('_special'));
}

export function publicEffectRevivesFromGrave(e: PublicEffect): boolean {
  return !e.disabled && publicEffectTags(e).includes('grave_special');
}

export function publicEffectMovesFromGrave(e: PublicEffect): boolean {
  return (
    !e.disabled &&
    publicEffectTags(e).some(t =>
      ['grave_special', 'grave_banish', 'grave_to_hand', 'grave_shuffle', 'grave_set'].includes(t),
    )
  );
}

export function publicEffectClearsBoard(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).includes('board_wipe');
}

/** The effect may choose opposing field monsters as material at resolution.
 * This does not assert that a particular body satisfies its material recipe. */
export function publicEffectUsesOpponentFieldMaterials(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).includes('opponent_field_material');
}

export function publicEffectSummonsSource(e: PublicEffect): boolean {
  return !e.disabled && publicEffectTags(e).includes('self_special');
}

export function publicEffectHasNormalSummonAlternative(e: PublicEffect): boolean {
  return e.location === 2 && publicEffectTags(e).includes('normal_summon_alternative');
}

const rankFourMaterials = new Set(registry.effects.filter(e => e.tags.includes('rank4_material')).map(e => e.card));
const rankFourMaterialRevivers = new Set(
  registry.effects.filter(e => e.tags.includes('rank4_material') && e.tags.includes('grave_special')).map(e => e.card),
);

export function publicRankFourMaterial(card: PublicCard): boolean {
  return (
    card.controller === 1 &&
    card.location === 4 &&
    !!((card.position ?? 0) & 5) &&
    card.level === 4 &&
    rankFourMaterials.has(card.code)
  );
}

export function publicRankFourMaterialReviver(card: PublicCard): boolean {
  return publicRankFourMaterial(card) && !((card.status ?? 0) & 1) && rankFourMaterialRevivers.has(card.code);
}

/** A visible tuner plus a compatible non-tuner can establish a Synchro
 * before a trap gets another response window. */
export function publicSynchroMaterialPair(cards: readonly PublicCard[]): boolean {
  const field = cards.filter(
    c => c.controller === 1 && c.location === 4 && (c.position ?? 0) & 5 && (c.level ?? 0) > 0,
  );
  const tuner = 0x1000;
  return field.some(c =>
    field.some(
      other =>
        c !== other &&
        !((other.type ?? 0) & tuner) &&
        (((c.type ?? 0) & tuner && (other.level ?? 0) + (c.level ?? 0) >= 6) ||
          // Chaos Angel can treat a LIGHT/DARK monster as its tuner. This is a
          // public material route, not a claim about the hidden extra deck.
          ((c.attribute ?? 0) & 48 && (other.attribute ?? 0) & 48 && (other.level ?? 0) + (c.level ?? 0) === 10)),
    ),
  );
}

export function publicFieldEffectResponseValue(card: PublicCard, effect: PublicEffect, context: PublicContext): number {
  if (
    effect.disabled ||
    effect.owner !== 1 ||
    card.controller !== 1 ||
    card.code !== effect.card ||
    card.location !== effect.location ||
    card.sequence !== effect.sequence ||
    (card.status ?? 0) & 1
  )
    return 0;
  return assessPublicEffect(effect, context).priority;
}

/** A resolved field negate is visible before the lower chain link resolves.
 * Absence, a changed controller, or a different same-name instance proves nothing. */
export function publicFieldEffectAlreadyNegated(effect: PublicEffect, cards: readonly PublicCard[]): boolean {
  return (
    effect.location === 4 &&
    cards.some(
      c =>
        c.controller === effect.owner &&
        c.location === 4 &&
        c.sequence === effect.sequence &&
        c.code === effect.card &&
        !!((c.position ?? 0) & 5) &&
        !!((c.status ?? 0) & 1),
    )
  );
}

/** The generic extra_special tag alone does not identify a summon type. */
export function publicEffectFusionSummons(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).includes('fusion_summon');
}

export function publicEffectSendsToGrave(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).some(tag => tag === 'deck_to_grave' || tag === 'field_to_grave');
}

/** For an Ash-eligible branch, the setup cost has already been paid and only the draw remains. */
export function publicEffectDrawsAfterCost(e: PublicEffectIdentity): boolean {
  return publicEffectTags(e).includes('draw_after_cost');
}

export function publicEffectNegatesFaceupBoard(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).includes('faceup_board_negate');
}

export function publicEffectOnlyNegatesFieldTargets(e: PublicEffectIdentity): boolean {
  return !e.disabled && publicEffectTags(e).includes('targeted_field_negate');
}

/** Callers still need the actual public target of the pending effect. */
export function publicEffectThreatensFieldTarget(e: PublicEffectIdentity): boolean {
  const tags = publicEffectTags(e);
  return (
    !e.disabled &&
    !tags.includes('temporary') &&
    tags.some(tag =>
      ['destroy', 'banish', 'remove_material', 'field_to_hand', 'field_to_deck', 'field_to_grave', 'return'].includes(
        tag,
      ),
    )
  );
}

/** Protocol protects on-field Altergeist activations and their resolving effects.
 * Grave and hand activations remain interruptible, even with Protocol face-up. */
export function publicProtocolProtection(e:PublicEffect,context:PublicContext={}):boolean {
  if(![4,8].includes(e.location))return false;
  const ids=[1508649,2547033,12977245,21187631,22024279,23790299,25533642,27132400,27541563,35146019,42790071,52927340,53143898,54126514,57769391,59185998,61470213,76685519,80143954,85673903,86885905,89538537,93503294,98753320];
  return ids.includes(e.card)&&!!context.cards?.some(c=>c.controller===e.owner&&c.code===27541563&&c.location===8&&!!((c.position??0)&5)&&!((c.status??0)&1));
}

/** Public continuous protection prevents activation negation, not effect negation. */
export function publicActivationNegationProtected(e:PublicEffect,context:PublicContext={}):boolean {
  return publicEffectFusionSummons(e)&&!!context.cards?.some(c=>c.controller===e.owner&&c.location===8&&
    !!((c.position??0)&5)&&!((c.status??0)&1)&&[18973184,47679935].includes(c.code));
}

export interface PublicCounter {
  id: string;
  card: number;
  value: number;
  capability: CounterCapability;
  source?: PublicTarget;
  /** False for effects which choose monsters on resolution without targeting. */
  targeted?: boolean;
  targetKeys?: string[];
  costCards?: number[];
  available?: boolean;
  comboAnswersAfter?: number;
}
/** Hand traps and archetypal board answers use the same decision engine.
 * Adapters supply native legality, exact target eligibility and reserved costs. */
export function choosePublicCounter(
  chains: readonly PublicEffect[],
  answers: readonly PublicCounter[],
  context: PublicContext & { turn?: number; protectedCostCards?: number[] } = {},
  policy = new InterruptionPolicy(sharedCounterRegistry),
) {
  // Independent allowlist for direct callers, including the frozen strategy mirrors.
  const cards = (context.cards ?? []).map((c): PublicCard => {
    if (c.controller !== 1 || (c.location & 128) || c.location === 16 || (c.location === 2 && ((c.status ?? 0) & 0x10000)) ||
        ([2, 4, 8, 32, 64].includes(c.location) && ((c.position ?? 0) & 5))) return c;
    // Lady's targeting immunity depends on the existence of set cards.
    return { code: 0, controller: c.controller, location: c.location, sequence: c.sequence, position: c.position };
  });
  context = { ...context, cards };
  const eligibleKeys = (a: PublicCounter) =>
    (a.targetKeys ?? []).filter(key => {
      if (a.targeted === false || !['field_monster', 'field_card'].includes(a.capability.mode)) return true;
      const e = chains.find(x => x.key === key),
        target =
          e &&
          cards.find(
            c =>
              c.controller === 1 &&
              c.code === e.card &&
              c.location === e.location &&
              (c.sequence ?? 0) === (e.sequence ?? 0),
          );
      return !target || publicMonsterTargetable(target, context);
    });
  const frame: Frame = {
    turn: context.turn ?? 0,
    publicCards: cards.filter(c => c.controller === 1 && c.code > 0).map(c => ({ code: c.code, type: c.type ?? 0 })),
    pendingAnswers: chains
      .filter(e => e.owner === 0 && e.counterTarget)
      .map(e => ({ answer: e.key, target: e.counterTarget! })),
    chains: chains.map((e, i) => ({
      key: e.key,
      card: e.card,
      description: e.description ?? e.card * 16 + e.effect,
      owner: e.owner,
      location: e.location,
      sequence: e.sequence ?? 0,
      top: i === chains.length - 1,
      disabled: !!e.disabled,
    })),
    options: answers
      .filter(a => a.available !== false && !(chains.at(-1)&&publicProtocolProtection(chains.at(-1)!,context)) && !((a.capability.negation==='activation'||a.capability.mode==='herald')&&chains.at(-1)&&publicActivationNegationProtected(chains.at(-1)!,context)))
      .map((a): CounterOption => ({
        id: a.id,
        card: a.card,
        value: a.value,
        capability: a.capability,
        targetKeys: eligibleKeys(a),
        costCards: a.costCards ?? [],
        comboAnswersAfter: a.comboAnswersAfter ?? 0,
        fairyAfter: 0,
        fairyCost: 0,
        endangeredBy:
          a.source && a.source.controller === 0 && [4, 8].includes(a.source.location)
            ? chains
                .filter((e, i) => {
                  if (e.owner !== 1) return false;
                  const matches = (t: PublicTarget) =>
                    t.controller === a.source!.controller &&
                    t.location === a.source!.location &&
                    t.sequence === a.source!.sequence;
                  // Ghost Ogre does not target, but publicly destroys the source of the
                  // immediately preceding field effect. Do not invent target metadata.
                  const previous = chains[i - 1];
                  return (
                    e.targets?.some(matches) ||
                    (e.card === 59438930 &&
                      previous?.owner === 0 &&
                      matches({ controller: 0, location: previous.location, sequence: previous.sequence ?? 0 }))
                  );
                })
                .map(e => e.key)
            : [],
      })),
    ownImportantBodies: cards.filter(c => c.controller === 0 && c.location === 4 && (c.position ?? 1) & 5).length,
    reserveFairies: 0,
    protectedCostCards: context.protectedCostCards ?? [],
    threatContext: publicThreatContext(context),
  };
  return policy.decide(frame);
}

/** Proactive field negation addresses known live interruptions, not ATK. */
export function publicNegationTargetValue(c: PublicCard, context: PublicContext & { targeted?: boolean } = {}): number {
  if (
    c.controller !== 1 ||
    c.location !== 4 ||
    !((c.position ?? 1) & 5) ||
    (c.status ?? 0) & 1 ||
    (context.targeted !== false && !publicMonsterTargetable(c, context))
  )
    return 0;
  if(publicProtocolProtection({card:c.code,location:c.location,owner:c.controller,effect:0,key:'field-negation'},context))return 0;
  const spent = sharedCounterRegistry.effects.find(e => e.card === c.code && e.locations?.includes(4) &&
    e.oncePerTurnUse && e.spentFieldNegationPriority !== undefined &&
    context.enemyUsed?.has(`${c.code}:${e.effect}:4`) &&
    !context.chains?.some(p => !p.disabled && !p.resolved && p.owner === c.controller &&
      p.card === c.code && p.location === 4 && p.sequence === c.sequence && p.effect === e.effect));
  if (spent) return spent.spentFieldNegationPriority!;
  if (c.code === 34909328 && c.overlays?.length === 0) return 0;
  if (c.code === 90590303 && (c.position ?? 0) & 4) return 115;
  const priorities: Record<number, number> = {
    15291624:115, 41685633:105, 83152482:100,
    1508649:105, 89538537:95, 25533642:95, 53143898:85, 42790071:100, 61470213:105, 93503294:90,
    // Live battle suppression and its follow-up removal matter before an activation window.
    96633955: 95,
    72272462: 100,
    44146295: 110,
    51409648: 95,
    95515789: 90,
    45883110: 90,
    24915933: 85,
    69248256: 100,
    84815190: 95,
    39138610: 100,
    4280258: 95,
    21848500: 90,
    29301450: 85,
    95454996: 80,
    9464441: 90,
    34909328: 105,
    7511613: 95,
    67680512: 100,
    2347656: 100,
    81497285: 95,
    93039339: 110,
    59242457: 95,
    94259633: 90,
  };
  return priorities[c.code] ?? 0;
}

/** Publicly applied leave-field replacements belong to physical instances.
 * Callers identify a resolving effect that sets a card with this restriction.
 * The marker survives activation/control changes, but not leaving the field. */
export class PublicSetBanishTracker {
  private marked = new Set<string>();
  private key(c: { code: number; controller: number; location: number; sequence?: number }) {
    return `${c.code}:${c.controller}:${c.location}:${c.sequence ?? 0}`;
  }
  has(c: { code: number; controller: number; location: number; sequence?: number }) {
    return this.marked.has(this.key(c));
  }
  observeMove(bytes: Uint8Array, setWithBanish = false) {
    if (bytes.length < 13 || bytes[0] !== 50) return;
    const code = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, true) & 0x7fffffff;
    const old = { code, controller: bytes[5], location: bytes[6], sequence: bytes[7] };
    const next = { code, controller: bytes[9], location: bytes[10], sequence: bytes[11] };
    const keep = this.has(old) && [4, 8].includes(old.location);
    this.marked.delete(this.key(old));
    if ((keep && [4, 8].includes(next.location)) || (setWithBanish && old.location === 16 && next.location === 8))
      this.marked.add(this.key(next));
  }
}

export function publicEffectClearsBackrow(e: PublicEffect): boolean {
  return !e.disabled && publicEffectTags(e).includes("mass_backrow_removal");
}

/** The source stays the opponent's physical instance after our negate is chained above it. */
export function publicChainNegationTargetValue(c:PublicCard,context:PublicContext={}):number {
  const base=publicNegationTargetValue(c,context);
  if(c.controller!==1||c.location!==4||!((c.position??1)&5)||((c.status??0)&1)||!publicMonsterTargetable(c,context))return 0;
  return Math.max(base,...(context.chains??[]).filter(e=>e.owner===1&&!e.disabled&&!e.resolved&&e.location===4&&e.card===c.code&&e.sequence===c.sequence)
    .map(e=>publicProtocolProtection(e,context)?0:200+assessPublicEffect(e,context).priority));
}
