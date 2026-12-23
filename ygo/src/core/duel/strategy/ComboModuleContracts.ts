/** Versioned, reviewed rules. Source recipe text is provenance, never executable code. */
export type ComboZone = 1|2|4|8|16|32|64|128;
export const comboOpponentDrawEffects = [23434538, 42141493, 84192580] as const;
export interface ComboCard {code:number;controller:number;location:number;sequence:number;position?:number;parameter?:number;tribute?:number;available?:number;overlays?:readonly number[];type?:number;attribute?:number;level?:number;defense?:number;owner?:0|1;direct?:boolean;
  /** The original core QUERY_ALIAS field reports the current rule name. */
  alias?:number;
}
export interface ComboMatch {
  code?:number;zone:ComboZone;controller?:0|1;sequence?:number;faceUp?:boolean;
  /** Actual observed face-up monster level; absent observations never use a
   * printed-level fallback. Intended for dynamic resource/postcondition checks. */
  level?:number;
  /** Inclusive range of observed current DEF for a face-up monster. */
  defense?:[number,number];
  /** Native current type bits of an own Hand card. Monster, Spell, Trap and
   * Tuner use bits 1, 2, 4 and 0x1000. An unknown type never matches. */
  typeMask?:number;
  /** Native current Attribute bits of an observed own Hand monster. */
  attributeMask?:number;
  /** Observed original owner of a field card, independent of current control. */
  owner?:0|1;
  /** Explicit anonymous resource or bound legal-offer selector; actions remain exact IDs. */
  any?:true;excludeCodes?:number[];
}
export interface ComboResource extends ComboMatch {count:number}
export interface ComboRequirements {
  /** Groups are alternatives; resources inside a group consume distinct card instances. */
  resources?:ComboResource[][];
  normalAvailable?:boolean;
  unused?:string[];
  absentLocks?:string[];
  ownTurn?:boolean;
  phases?:number[];
  /** Start at our actual idle Main Phase choice, after optional response
   * windows close. Does not turn an ignition into a Quick Effect. */
  idleMain?:true;
  emptyZones?:{zone:ComboZone;controller?:0|1}[];
  /** Exact observed card exclusions, without excluding unrelated cards in the zone. */
  absentCards?:ComboMatch[];
  /** Known unoccupied own Main Monster Zones; native legality still owns zone locks. */
  mainMonsterSpace?:number;
  /** Actual public turn count; battle programmes must not assume first-turn battle. */
  minimumTurn?:number;
  /** Minimum remaining own LP for routes that spend life as a resource. */
  minimumOwnLife?:number;
  /** Maximum observed opposing LP for a conditional battle finisher. */
  maximumOpponentLife?:number;
  /** Currently building public activation, cleared when resolution starts.
   * An omitted code permits unknown public identities from the declared player;
   * the exact own action must still have a real native legal offer. */
  respondTo?:{code?:number;player:0|1;description?:number};
  /** Public hand size; missing observations never imply an empty/full Hand. */
  opponentHandAtLeast?:number;
  /** Opposing draw hand trap that actually resolved this turn. */
  opponentDrawEffect?:(typeof comboOpponentDrawEffects)[number];
  /** A face-up opponent monster with an observed completed summon from Extra. */
  opponentExtraSummon?:true;
}
interface ComboNativeLink {key:string;card:ComboCard;description:number;player:number}
export interface ComboFrame {
  turn:number;turnPlayer:number;phase:number;cards:readonly ComboCard[];
  lp?:readonly number[];
  /** Inputs must be viewer-relative and omit opponent private cards. */
  prompt:ComboPrompt|null;
  /** Host supplies authoritative restrictions; absence must not mean "known unused". */
  normalAvailable:boolean;used:ReadonlySet<string>;locks:ReadonlySet<string>;
  /** False during response/chain windows. Completion checks only run at a settled boundary. */
  settled:boolean;
  /** Native observer's public chain lifecycle; false also identifies idle
   * End/Standby trigger windows after a chain has fully closed. */
  chainOpen?:boolean;
  opponentHandCount?:number;
  opponentExtraSummon?:boolean;
  /** Public activation only: no physical Hand/Deck position or private offers. */
  chainTop?:{code:number;player:0|1;description:number};
  /** Current public full-Hand reveal only, supplied by the native observer. */
  revealedOpponentHand?:readonly number[];
  /** undefined: no chain resolving; null: an unrelated effect is resolving. */
  resolvingPromptId?:string|null;
  /** Exact own native card hint immediately preceding an unchained return placement. */
  nativeEndReturnHint?:number;
  /** Native card hint attached to the current unchained own End Phase selection. */
  nativeEndSelectionHint?:number;
  /** Public native identity of the link currently resolving. Incoming effects
   * may own our choices (e.g. Ceruli forces our discard) without being ours. */
  resolvingEffect?:ComboNativeLink;
  /** Native announced link still selecting its activation targets. */
  constructingEffect?:ComboNativeLink;
  /** Most recent completed native summon batch. Generic trigger confirmation
   * descriptions alone do not distinguish Normal/Special/Flip effects. */
  summonEvent?:{kind:'normal'|'special'|'flip';cards:readonly ComboCard[]};
}
export interface ComboPrompt {
  id:string;opcode:number;player:number;retry?:boolean;min?:number;max?:number;forced?:boolean;cancelable?:boolean;
  choices:{label:string;value:number;card?:ComboCard & {description?:number};descriptionId?:number}[];
  card?:(ComboCard & {description?:number});description?:number;cards?:ComboCard[];
  places?:{controller:number;location:number;sequence:number}[];count?:number;counterType?:number;
  selected?:ComboCard[];finishable?:boolean;
  mandatory?:ComboCard[];target?:number;mode?:number;
  filters?:readonly number[];
}
export type ComboAnswer = {value:number}|{indices:number[]}|{counts:number[]}|{cancel:true};
export type ComboSelection = (
  {kind:'cards';opcode:15;role:'cost'|'target'|'material'|'search';groups:ComboMatch[][];
    /** Only for one native-revealed opposing Deck offer. Unknown codes keep
     * the ordinary legal-offer order; no private identity is inferred. */
    prefer?:'absent-from-revealed-opponent-hand';
    /** Some effects offer the field first; cancellation opens the full target list. */
    allowGraveExpansion?:true}|
  {kind:'materials';opcode:26;groups:ComboMatch[][]}|
  {kind:'sum-materials';opcode:23;mode:0;groups:ComboMatch[][]}|
  {kind:'tribute';opcode:20;groups:ComboMatch[][]}|
  /** Full native permutation of the current own-card offer. */
  {kind:'order';opcode:25;groups:ComboMatch[][]}|
  {kind:'places';opcode:18|24;groups:{controller:0|1;location:4|8;sequence:number}[][]}|
  /** Match native effect descriptions, never assume an option keeps its index. */
  {kind:'option';opcode:14;descriptions:number[]}|
  /** Select an actual announced number, independent of its offered index. */
  {kind:'number';opcode:143;number:number}|
  /** Pay the entire native counter request from a named own field card. */
  {kind:'counter-spend';opcode:22;counterType:number;amount:number;card:ComboMatch}|
  /** Select an exact own Deck card from a native disjunction of named cards. */
  {kind:'card-name';opcode:142;code:number}|
  /** An exact effect question inside an already owned activation. */
  {kind:'effect-confirmation';opcode:12;card:ComboMatch;description:number;value:0|1}|
  {kind:'value';opcode:13|19|140|141;value:number;description?:number}) & {
  optional?:boolean;
  /** An owned continuous effect can ask for a choice while an opposing link resolves. */
  underOpponentEffect?:{code:number;description:number};
};
export interface ComboStep {
  id:string;
  /** The declared action only places a face-up scale, even if its effect is negated. */
  bareScalePlacement?:true;
  /** Decline this exact own optional effect if no registered trigger uses it. */
  skipOptional?:{card:ComboMatch;confirmationDescription:number};
  /** The exact native End Phase choice returns this banished actor without starting a chain. */
  unchainedEndReturn?:true;
  /** The exact card an already-registered, unchained End Phase effect will Set. */
  unchainedEndSet?:number;
  /** Exact own monster banished by a forced, unchained End Phase operation. */
  unchainedEndBanish?:number;
  /** Observe the native random opponent Hand send from a registered End Phase effect. */
  unchainedEndHandDiscard?:true;
  /** Exact card added through a registered End Phase operation. */
  unchainedEndSearch?:number;
  /** Exact card added through a registered Standby Phase operation. */
  unchainedPhaseSearch?:number;
  /** Exact Graveyard monster selected by a registered Standby Phase operation. */
  unchainedPhaseSummon?:number;
  /** Explicit own End Phase checkpoint. Continue only into the immediately
   * following opponent turn after native proof of the phase or unchained return. */
  continueToOpponentTurn?:true;
  /** Contiguous simultaneous triggers whose pending selectors are resolved by chain ID. */
  chainGroup?:string;
  /** Either negate a paid CL1 with the declared own CL2, or acknowledge a
   * mandatory field effect after the preceding step already negated its card. */
  expectedNegation?:'effect'|'already-negated';
  action:{kind:'phase';phase:8|256|512}|{kind:'activate'|'normal'|'special'|'set'|'setMonster'|'resolve'|'attack';card:ComboMatch;description?:number;confirmationDescription?:number;
    /** An explicitly native-offered direct attack, or one known field target. */
    direct?:true;
    /** Monster attack binds an exact public opposing face-up code and slot. */
    target?:ComboMatch;
    /** Required for resolve: exact native activating player, independent of current card control. */
    resolutionPlayer?:0|1;
    /** An observed own activation chooses its first target before CHAINED. */
    selectDuringConstruction?:true;
    /** Required when an independently entered tail depends on summon method. */
    summonEvent?:'normal'|'special'|'flip';
    /** Native-script-bound trigger, eligible for coordinated simultaneous chains. */
    trigger?:true;
    /** Single-effect coordinated response, guarded by a public activation predicate. */
    reactiveQuick?:true;
    /** Named native Pendulum batch: completion requires this action's actual
     * selected physical cards and matching native summon-success event. */
    groupSummon?:true;
    /** Authored opt-in for equivalent physical hand copies. Effects require a
     * usage key; hand sets require an observed exact hand decrement. */
    equivalentHandCopies?:true;equivalentExtraCopies?:true;
    /** Multiple native offers of the same named, once-per-turn GY trigger. */
    equivalentGraveCopies?:true;
    /** Explicit authored binding for opaque offers on one physical instance:
     * Extra procedures, guarded own-field Hand summons and named-count triggers.
     * Valid only under a pinned/native-tested offer-order contract. */
    sameInstanceOfferIndex?:number};
  requires?:ComboRequirements;
  selections:ComboSelection[];
  /** Explicit observable postcondition. Required even for spells without a persistent body. */
  ensures:ComboRequirements;
  /** Observed card-count changes, e.g. the exact searched Deck copy left the Deck. */
  /** A finite authored list supports outcomes such as search plus an optional
   * extra draw, without predicting the unknown drawn card. */
  deltas?:{match:ComboMatch;delta:number|number[];
    /** Explicit native MOVE observations from this resolving link only.
     * Costs, draws and direct-summon packets are outside this scope. */
    scope?:'resolving-link'}[];
  /** Local scheduling reservations, never a substitute for engine legality. */
  spends?:string[];
  addsLocks?:string[];
  /** Restrictions paid/applied on activation, including when its effect is later negated. */
  onSubmitLocks?:string[];
  /** Explicit native-tested negation handling. Refunds affect only this
   * activation's local reservations, never paid cards or host restrictions. */
  onNegation?:Partial<Record<'activation'|'effect',{
    refundSpends?:string[];refundLocks?:string[];retry?:boolean;
  }>>;
}
export type ComboFailure = 'activation-negated'|'effect-negated'|'attack-negated'|'removed'|'postcondition-failed'|'selection-unavailable'|'unavailable'|'restriction-changed';
export interface ComboModule {
  schema:'combo-module-1';id:string;
  source:{url:string;routeId?:number;stepIds:string[];adaptation:string};
  validation:'bound'|'native-verified';
  minimumMain:Record<string,number>;minimumExtra:Record<string,number>;
  requires:ComboRequirements;priority:number;steps:ComboStep[];
  /** Authored opt-in for a fresh legal resource frontier, e.g. another Malicious
   * copy in the GY. Requires an exact negative resource delta; budgets still apply. */
  repeatable?:true;
  /** IDs only: recovery rechecks the module against the actual remaining resources. */
  recovery?:Partial<Record<ComboFailure,string[]>>;
}
export interface ComboFeedback {promptId:string;kind:ComboFailure|'resolved';observedPhase?:number;
  /** The exact authored activation resolving when the core reported this negation. */
  causedByPromptId?:string;
  /** Sanitized MOVE endpoints; opponent private identities and deck order are omitted. */
  moves?:readonly {from:ComboCard;to:ComboCard}[]}
export interface ComboDecision {answer:ComboAnswer;reason:string;module:string;step:string;source:ComboModule['source']}
/** Trusted host policy, never part of serialized or scraped module data. */
export interface ComboScheduling {
  score:(module:ComboModule,frame:ComboFrame)=>number;
  selected?:(module:ComboModule,frame:ComboFrame)=>void;
}
