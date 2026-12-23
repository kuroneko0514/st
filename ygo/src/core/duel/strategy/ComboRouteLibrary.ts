import type {ComboModule} from './ComboModuleContracts.ts';
import {validateComboModules} from './ComboModuleRules.ts';
import {comboDeckGaps} from './ComboModuleRules.ts';

const adaptationCorrectionKinds = ['omitted-action', 'omitted-terminal', 'chain-order', 'held-starter', 'unnamed-backrow',
  'unnamed-hand-set', 'unnamed-hand-cost', 'activation-window', 'replacement-recruit', 'unnamed-activation-cost',
  'replacement-chain-actor', 'replacement-opening', 'second-held-actor-copy', 'native-return-instead-of-summon',
  'dangling-alternative', 'replacement-grave-cost', 'replacement-extra-material', 'separate-end-triggers', 'printed-zone-label',
  'xyz-zone-exchange', 'synchro-revival-level-limit',
  'release-procedure-instead-of-fusion', 'mandatory-hand-return', 'deck-bottom-instead-of-shuffle',
  'face-up-summon-instead-of-set', 'replacement-fusion-spell', 'replacement-destroy-target', 'repeated-count-limited-effect',
  'opposing-chain-index', 'face-up-placement-instead-of-set', 'omitted-activation-cost', 'alternative-starter-rows',
  'prepared-xyz-opening', 'delayed-mandatory-trigger', 'delayed-material-trigger',
  'opposing-turn-instead-of-fifth-main-summon', 'replacement-search-and-discard-name',
  'replacement-used-fusion-material', 'replacement-used-hand-discard',
  'deck-special-instead-of-search', 'omitted-deck-effect-send',
  'additional-held-synchro-material', 'replacement-revival-name', 'copy-spell-cost-destination',
  'specific-discard-for-later-fusion', 'swap-xyz-material-groups', 'send-instead-of-release',
  'held-tribute-preserves-link-material', 'held-spell-unlocks-delayed-extender', 'held-owner-control-spell', 'prepare-listed-extra-starter',
  'field-revival-before-link-material', 'paid-send-instead-of-tribute',
  'effect-send-instead-of-cost', 'split-banish-discard-cost', 'self-destroy-before-recycle', 'set-trap-counter-type',
  'main-zone-preserves-extra-zone', 'held-skill-card', 'scarred-material-for-light-synchro', 'moved-field-cost',
  'material-atk-with-unboosted-def', 'terminal-material-already-used', 'spent-synchro-material', 'match-revived-grave-target',
  'additional-held-fusion-material', 'summon-after-clearing-extra-zone', 'replace-banished-fusion-material',
  'move-attack-boost-after-link-material-use', 'held-trap-instead-of-deck-set', 'held-extender-fixes-link-race',
  'reserve-second-copy-for-later-set', 'finish-at-observed-low-opponent-life',
  'resolve-post-summon-triggers-before-overlay', 'revive-the-unique-freight-copy',
  'allied-adjacent-to-central-firewall', 'retain-rising-scale-for-jura',
  'marionetter-sends-during-resolution', 'rank-empty-force-to-preserve-redoer',
  'revive-discarded-level-one-cooky', 'martial-adds-up-to-herald',
  'seventh-tachyon-hand-return', 'search-instead-of-grave', 'replacement-overlay-cost',
  'send-instead-of-banish', 'send-set-instead-of-destroy', 'omitted-coffer-starter', 'released-terminal-card', 'held-field-after-negated-revival',
  'banished-link-material', 'ineligible-link-material', 'named-link-material-instead-of-spell', 'held-search-target-avoids-lock',
  'additional-link-material-provider', 'bounded-opposing-extra-removal', 'omitted-lethal-continuation', 'named-body-starter', 'held-next-turn-material', 'additional-held-spell', 'earlier-token-generation',
  'separate-count-limited-search-spells', 'return-main-deck-instead-of-extra', 'deck-bottom-instead-of-discard',
  'search-instead-of-grave-before-set', 'recover-normal-before-extender', 'pendulum-extra-instead-of-grave',
  'present-contract-instead-of-missing-contract', 'contract-destruction-enables-queen', 'replacement-deck-scale',
  'excavate-instead-of-draw', 'equip-before-consuming-legal-bearer', 'recover-before-hand-recruit',
  'native-win-ends-listed-combat', 'no-ritual-link-material', 'held-tract-replaces-field-first-recovery',
  'recycle-harp-preserve-girsu', 'retain-attached-cymbal',
  'fusion-before-link-arrow', 'recruit-listed-extra-monster-from-extra', 'native-win-ends-listed-burn',
  'effect-normal-instead-of-special', 'held-summon-without-level-copy', 'reuse-synchro-before-revival',
  'trigger-before-scale-replacement', 'opening-discard-as-resolving-effect', 'held-before-battle-trigger',
  'replacement-fusion-listed-search', 'printed-special-summon-hand-cost', 'shuffle-opponent-grave-instead-of-banish',
  'revive-before-artmage-lock', 'hero-shared-count-next-turn', 'hero-spent-liquid-count',
  'predaplant-spent-synchro-body', 'counter-level-before-extra-summon', 'banish-trap-during-atypus-resolution',
  'omega-equips-to-its-own-recruit', 'discard-before-herald-replacement', 'skip-altairan-to-preserve-lethal-attacks',
  'search-mask-change-instead-of-polymerization', 'revive-same-fairy-seed-for-level-choice', 'emz-block-link-substitution'] as const;

type PreparedStart={path:string}&(
  {resource:({code:number;zone:1|2|4|8|16|32;count:number;faceUp?:boolean;level?:number}|
    {any:true;zone:8;count:1;faceUp:false});normalAvailable?:never}|
  {normalAvailable:true;resource?:never}
);

function validPrerequisites(row:ComboRouteRow,proof:{module:string;prerequisiteModules?:string[]}){
  const stages=proof.prerequisiteModules;
  return stages===undefined||Array.isArray(stages)&&stages.length>0&&stages.length<=8&&new Set(stages).size===stages.length&&
    stages.every(stage=>typeof stage==='string'&&stage!==proof.module&&!stage.startsWith('fixture.')&&row.capabilities.some(c=>c.module===stage));
}

interface RouteDependencies {
  prerequisiteModules?:string[];
  recoveryEntryModule?:string;
  recoveryReason?:'activation-negated'|'effect-negated';
  parallelTriggerModules?:string[];
}

function validDependencies(row:ComboRouteRow,proof:RouteDependencies&{module:string}){
  const {recoveryEntryModule:recovery,recoveryReason:reason,parallelTriggerModules:triggers}=proof;
  return validPrerequisites(row,proof)&&
    (recovery===undefined&&reason===undefined||
      recovery!==proof.module&&!proof.prerequisiteModules?.includes(recovery!)&&
      row.capabilities.some(c=>c.module===recovery)&&
      (reason==='activation-negated'||reason==='effect-negated'))&&
    (triggers===undefined||validPrerequisites(row,{module:proof.module,prerequisiteModules:triggers})&&
      triggers.every(id=>id!==recovery&&!proof.prerequisiteModules?.includes(id)));
}

interface BranchExecution {
  kind:'native-reviewed-source-branch'|'native-reviewed-source-branch-adaptation';module:string;
  scope:'selected-listed-branch-fixed-opening'|'selected-listed-branch-with-reviewed-native-corrections';
  choices:string[];opening:number[];sourceRawSHA256:string;semanticReviewSHA256:string;moduleSHA256:string;runtimeSHA256:string;
  entryModule?:string;
  continuationModule?:string;
  recoveryEntryModule?:string;
  preparedStartingCards?:PreparedStart[];
}

export interface ComboRouteRow {
  id:number;title:string;archetype:string;url:string;rawSHA256:string;cards:number[];
  starting:{mode:string;card_ids:number[];unresolved_terms:unknown[]};steps:number;branches:number;
  capabilities:{entry:string;module:string}[];legacy:{family:string;program:string;equivalent:false}[];
  blockers:string[];executable:boolean;shard:string;
  branchExecutions?:BranchExecution[];
  allListedBranchesVerified?:true;
  allListedBranchesResolved?:true;
  execution?:RouteDependencies&{kind:'native-reviewed-source-body';module:string;scope:'all-listed-actions-fixed-opening'|'all-listed-actions-prepared-position';opening:number[];
    /** A prepared body starts with these observed resources. Opening is the native fixture's earlier setup hand. */
    preparedStartingCards?:PreparedStart[];
    /** Explicitly reviewed concrete bindings for source placeholder slots. */
    bindingCards?:number[];
    /** A source may place its generic starter in the first listed body
     * instruction instead of its starting-card section. Detail validation
     * checks that exact generic entry and semantic review before loading it. */
    bodyStarterBindings?:{path:string;card:number}[];
    /** A named starter can still need a real extra Hand card for a listed discard. */
    openingDiscards?:{path:string;card:number;step:string}[];
    sourceRawSHA256:string;semanticReviewSHA256:string;moduleSHA256:string;runtimeSHA256:string};
  nativeAdaptation?:RouteDependencies&{kind:'native-reviewed-source-adaptation';module:string;scope:'listed-body-with-reviewed-native-corrections';opening:number[];
    bindingCards?:number[];
    preparedStartingCards?:PreparedStart[];
    corrections:{path:string;kind:(typeof adaptationCorrectionKinds)[number];steps:string[];reason:string;cards?:number[]}[];
    sourceRawSHA256:string;semanticReviewSHA256:string;moduleSHA256:string;runtimeSHA256:string};
}
interface Receipt {path:string;bytes:number;sha256:string}
export interface ComboRouteIndex {
  schema:'combo-route-index-1';sourceSHA256:string;snapshot:string;
  stats:{routes:number;families:number;steps:number;branches:number;entries:number;modules:number;fullyExecutableNewRoutes:number;reviewedNativeAdaptations?:number;reviewedNativeSourceBranches?:number;fullyExecutableBranchRoutes?:number;legallyAdaptedBranchRoutes?:number};
  shards:(Receipt & {archetype:string;ids:number[]})[];modulePack:Receipt;routes:ComboRouteRow[];
}
/** Host supplies local resource IO. Shards are loaded only on request; the full
 * corpus is not statically imported into the duel worker or existing pilots. */
export class ComboRouteLibrary {
  private rows:Map<number,ComboRouteRow>;
  private index:ComboRouteIndex;
  private moduleCache?:Promise<ComboModule[]>;
  constructor(index:ComboRouteIndex,private read:(relativePath:string)=>Promise<Uint8Array>){
    if(index.schema!=='combo-route-index-1'||index.routes.length!==index.stats.routes||index.shards.length!==index.stats.families)throw Error('Invalid combo route index');
    this.index=structuredClone(index);this.rows=new Map(this.index.routes.map(r=>[r.id,r]));
    if(this.rows.size!==index.routes.length)throw Error('Duplicate route ID');
    const assigned=new Set<number>();
    for(const shard of this.index.shards){
      this.safeReceipt(shard);
      for(const id of shard.ids){
        const row=this.rows.get(id);
        if(!row||assigned.has(id)||row.shard!==shard.path||row.archetype!==shard.archetype)throw Error('Invalid shard membership');assigned.add(id);
      }
    }
    if(assigned.size!==this.rows.size)throw Error('Unassigned route');
    this.safeReceipt(this.index.modulePack);
    for(const row of this.rows.values()){
      const branches=row.branchExecutions;
      if(branches!==undefined&&(!Array.isArray(branches)||!branches.length||row.executable!==false||!row.branches||
        new Set(branches.map(b=>b?.module)).size!==branches.length||branches.some(b=>!b||
          !(b.kind==='native-reviewed-source-branch'&&b.scope==='selected-listed-branch-fixed-opening'||
            b.kind==='native-reviewed-source-branch-adaptation'&&b.scope==='selected-listed-branch-with-reviewed-native-corrections')||
          b.sourceRawSHA256!==row.rawSHA256||![b.sourceRawSHA256,b.semanticReviewSHA256,b.moduleSHA256,b.runtimeSHA256].every(s=>/^[a-f0-9]{64}$/.test(s))||
          !Array.isArray(b.choices)||!b.choices.length||new Set(b.choices).size!==b.choices.length||
          b.choices.some(p=>typeof p!=='string'||!/^(?:\/steps\/\d+\/condition\/branches\/\d+)+$/.test(p))||
          !Array.isArray(b.opening)||!b.opening.length||b.opening.length>5||b.opening.some(c=>!Number.isSafeInteger(c)||c<=0)||
          !row.capabilities.some(c=>c.module===b.module)||
          b.continuationModule!==undefined&&!row.capabilities.some(c=>c.module===b.continuationModule)||
          b.recoveryEntryModule!==undefined&&!row.capabilities.some(c=>c.module===b.recoveryEntryModule)||
          b.preparedStartingCards!==undefined&&(!Array.isArray(b.preparedStartingCards)||!b.preparedStartingCards.length||
            b.preparedStartingCards.some((start,i)=>typeof start?.path!=='string'||!start.resource||!('code' in start.resource)||
              !Number.isSafeInteger(start.resource.code)||start.resource.code<=0||
              !(start.path===`/startingCards/${i}`&&row.starting.card_ids.includes(start.resource.code)||
                b.choices.some(choice=>start.path.startsWith(choice+'/steps/'))&&/\/steps\/\d+\/entries\/\d+$/.test(start.path))||
              start.resource.count!==1||![4,8,16,32].includes(start.resource.zone))))))
        throw Error('Invalid reviewed source branch certificate');
      const adapted=row.nativeAdaptation;
      if(adapted&&!validDependencies(row,adapted))throw Error('Invalid reviewed source adaptation dependencies');
      if(adapted&&(adapted.kind!=='native-reviewed-source-adaptation'||adapted.scope!=='listed-body-with-reviewed-native-corrections'||
        adapted.sourceRawSHA256!==row.rawSHA256||![adapted.sourceRawSHA256,adapted.semanticReviewSHA256,adapted.moduleSHA256,adapted.runtimeSHA256].every(s=>/^[a-f0-9]{64}$/.test(s))||
        !Array.isArray(adapted.opening)||!adapted.opening.length||adapted.opening.length>5||adapted.opening.some(c=>!Number.isSafeInteger(c)||c<=0)||
        !Array.isArray(adapted.corrections)||!adapted.corrections.length||adapted.corrections.some(c=>!c||
          !adaptationCorrectionKinds.includes(c.kind)||!row.capabilities.some(link=>link.module===adapted.module&&link.entry===c.path))))
        throw Error('Invalid reviewed source adaptation certificate');
      const adaptedPosition=adapted?.preparedStartingCards;
      if(adaptedPosition!==undefined&&(row.starting.mode!=='requires_prepared_position'||!Array.isArray(adaptedPosition)||!adaptedPosition.length||
        adaptedPosition.some((entry,index)=>!entry||entry.path!==`/startingCards/${index}`)))
        throw Error('Invalid reviewed adaptation starting position');
      const proof=row.execution;
      if(row.executable===false){if(proof)throw Error('Unverified reference has an execution certificate');continue;}
      const prepared=proof?.scope==='all-listed-actions-prepared-position';
      if(row.executable!==true||!proof||row.blockers.length||row.branches||!row.steps||proof.kind!=='native-reviewed-source-body'||!prepared&&proof.scope!=='all-listed-actions-fixed-opening'||!proof.module||!row.capabilities.some(c=>c.module===proof.module)||proof.sourceRawSHA256!==row.rawSHA256||![proof.sourceRawSHA256,proof.semanticReviewSHA256,proof.moduleSHA256,proof.runtimeSHA256].every(s=>/^[a-f0-9]{64}$/.test(s))||!proof.opening.length||proof.opening.length>5||proof.opening.some(c=>!Number.isSafeInteger(c)||c<=0))throw Error('Invalid reviewed source execution certificate');
      const position=proof.preparedStartingCards;
      if(prepared){
        if(row.starting.mode!=='requires_prepared_position'||!Array.isArray(position)||!position.length||
          position.some((entry,index)=>!entry||entry.path!==`/startingCards/${index}`||
            (entry.normalAvailable===true ? entry.resource!==undefined : !entry.resource||
              !('code' in entry.resource)||!Number.isSafeInteger(entry.resource.code)||entry.resource.code<=0||
              !row.starting.card_ids.includes(entry.resource.code)&&
                !(row.starting.unresolved_terms.length&&entry.resource.zone===4&&entry.resource.faceUp===true)||
              entry.resource.count!==1||![1,2,4,8,16,32].includes(entry.resource.zone)||
              entry.resource.faceUp!==undefined&&typeof entry.resource.faceUp!=='boolean'))||
          !position.some(entry=>entry.resource&&[4,8,16,32].includes(entry.resource.zone)))throw Error('Invalid reviewed prepared starting position');
      }else if(position!==undefined)throw Error('Unexpected prepared starting position');
      if(!validDependencies(row,proof))throw Error('Invalid reviewed source dependencies');
      const extra=prepared?[]:[...new Set(proof.opening.filter(c=>!row.cards.includes(c)))],bindings=proof.bindingCards??[];
      if(!Array.isArray(bindings))throw Error('Invalid reviewed placeholder binding');
      const body=proof.bodyStarterBindings??[];
      if(!Array.isArray(body)||body.length>1||body.some(b=>!b||!/^\/steps\/\d+\/entries\/\d+$/.test(b.path)||!bindings.includes(b.card)||!row.capabilities.some(c=>c.module===proof.module&&c.entry===b.path)))throw Error('Invalid reviewed body starter binding');
      const discards=proof.openingDiscards??[];
      if(!Array.isArray(discards)||discards.length>1||discards.some(binding=>!binding||
        !/^\/steps\/\d+\/entries\/\d+$/.test(binding.path)||typeof binding.step!=='string'||!binding.step.trim()||
        !bindings.includes(binding.card)||proof.opening.filter(code=>code===binding.card).length!==1||
        !row.capabilities.some(capability=>capability.module===proof.module&&capability.entry===binding.path)))throw Error('Invalid reviewed opening discard binding');
      const declared=[...body,...discards].map(binding=>binding.card);
      if(new Set(declared).size!==declared.length||new Set(bindings).size!==bindings.length||bindings.some(c=>!Number.isSafeInteger(c)||c<=0)||
        extra.length!==bindings.length||extra.some(c=>!bindings.includes(c))||
        bindings.length&&!row.starting.unresolved_terms.length&&bindings.some(c=>!declared.includes(c)))throw Error('Invalid reviewed placeholder binding');
    }
    const rows=[...this.rows.values()];
    if(rows.filter(r=>r.executable).length!==index.stats.fullyExecutableNewRoutes||
      rows.filter(r=>r.nativeAdaptation).length!==(index.stats.reviewedNativeAdaptations??0)||
      rows.reduce((n,r)=>n+(r.branchExecutions?.length??0),0)!==(index.stats.reviewedNativeSourceBranches??0))
      throw Error('Source certificate count mismatch');
  }
  private safeReceipt(r:Receipt){
    if(!/^(?:family-[a-f0-9]{16}|modules)\.json$/.test(r.path)||!Number.isSafeInteger(r.bytes)||r.bytes<1||r.bytes>128*1024*1024||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('Unsafe combo resource receipt');
  }
  private async load(r:Receipt):Promise<any>{
    const data=await this.read(r.path);
    if(data.byteLength!==r.bytes)throw Error('Combo resource size mismatch');
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(data).buffer)),x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!==r.sha256)throw Error('Combo resource hash mismatch');
    return JSON.parse(new TextDecoder().decode(data));
  }
  summary(){return structuredClone(this.index.stats);}
  /** Small scheduling metadata only; action/prose shards remain lazy. */
  planningRows(){return structuredClone(this.index.routes);}
  route(id:number){const row=this.rows.get(id);return row?structuredClone(row):undefined;}
  /** Named starter matching is a retrieval hint, never an eligibility/legality claim. */
  find(options:{archetype?:string;hand?:readonly number[];limit?:number}={}){
    const limit=options.limit??20;if(!Number.isInteger(limit)||limit<0||limit>1412)throw Error('Invalid route search limit');
    const rows=[...this.rows.values()].filter(r=>!options.archetype||r.archetype===options.archetype);
    return rows.map(r=>{
      const hand=[...(options.hand??[])],needed=r.starting.card_ids;let matches=0;
      for(const code of needed){const i=hand.indexOf(code);if(i>=0){matches++;hand.splice(i,1);}}
      const mode=r.starting.mode;
      const namedStarterMatch=needed.length>0&&(mode==='one_of_named_cards'?matches>0:
        ['all_named_cards','single_named_card'].includes(mode)&&matches===needed.length);
      return {route:structuredClone(r),namedStarterMatch,matchedNamedCards:matches,executable:r.executable};
    }).sort((a,b)=>Number(b.namedStarterMatch)-Number(a.namedStarterMatch)||b.matchedNamedCards-a.matchedNamedCards||a.route.id-b.route.id).slice(0,limit);
  }
  async detail(id:number){
    const row=this.rows.get(id);if(!row)return;
    const shard=this.index.shards.find(s=>s.path===row.shard)!;const value=await this.load(shard);
    if(value.schema!=='combo-route-shard-1'||value.archetype!==row.archetype||value.routes.length!==shard.ids.length||
      new Set(value.routes.map((r:any)=>r.id)).size!==shard.ids.length||value.routes.some((r:any)=>!shard.ids.includes(r.id)))throw Error('Invalid route shard');
    const detail=value.routes.find((r:any)=>r.id===id);
    if(row.branchExecutions){
      const reviews=detail?.branchReviews;
      const available=new Set<string>(detail?.steps?.flatMap((s:any)=>s.branches.map((b:any)=>b.path))??[]);
      const entries=new Map<string,number>(detail?.steps?.flatMap((s:any)=>s.entries.map((e:any)=>[e.path,e.card]))??[]);
      if(JSON.stringify(detail?.branchExecutions)!==JSON.stringify(row.branchExecutions)||
        !Array.isArray(reviews)||reviews.length!==row.branchExecutions.length)throw Error('Invalid reviewed source branch detail');
      for(const [i,proof] of row.branchExecutions.entries()){
        const review=reviews[i];
        if(!review||review.scope!==proof.scope||review.route!==id||review.sourceRawSHA256!==row.rawSHA256||
          JSON.stringify(review.choices)!==JSON.stringify(proof.choices)||JSON.stringify(review.opening)!==JSON.stringify(proof.opening)||
          review.entryModule!==proof.entryModule||review.continuationModule!==proof.continuationModule||
          review.recoveryEntryModule!==proof.recoveryEntryModule||
          JSON.stringify(review.preparedStartingCards)!==JSON.stringify(proof.preparedStartingCards)||
          proof.preparedStartingCards?.some(start=>!start.path.startsWith('/startingCards/')&&
            (!start.resource||!('code' in start.resource)||entries.get(start.path)!==start.resource.code))||
          proof.choices.some(choice=>!available.has(choice)))throw Error('Invalid reviewed source branch detail');
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(review)));
        const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
        if(hash!==proof.semanticReviewSHA256)throw Error('Invalid reviewed source branch semantic hash');
      }
    }
    if(row.nativeAdaptation){
      const adapted=row.nativeAdaptation,review=detail?.adaptationReview;
      if(JSON.stringify(detail?.nativeAdaptation)!==JSON.stringify(adapted)||JSON.stringify(review?.corrections)!==JSON.stringify(adapted.corrections)||
        JSON.stringify(review?.prerequisiteModules)!==JSON.stringify(adapted.prerequisiteModules)||
        JSON.stringify(review?.parallelTriggerModules)!==JSON.stringify(adapted.parallelTriggerModules)||
        review?.recoveryEntryModule!==adapted.recoveryEntryModule||review?.recoveryReason!==adapted.recoveryReason||
        JSON.stringify(review?.preparedStartingCards)!==JSON.stringify(adapted.preparedStartingCards))
        throw Error('Invalid reviewed source adaptation detail');
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(review)));
      const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
      if(hash!==adapted.semanticReviewSHA256)throw Error('Invalid reviewed source adaptation semantic hash');
    }
    const body=row.execution?.bodyStarterBindings;
    const discards=row.execution?.openingDiscards;
    const stages=row.execution?.prerequisiteModules;
    const position=row.execution?.preparedStartingCards;
    const recovery=row.execution?.recoveryEntryModule;
    if(body?.length||discards?.length||stages?.length||position?.length||recovery||row.execution?.parallelTriggerModules?.length){
      const entries=detail?.steps?.flatMap((step:any)=>step.entries)??[],review=detail?.semanticReview;
      if(JSON.stringify(detail?.execution)!==JSON.stringify(row.execution)||!review?.startingBinding)throw Error('Invalid reviewed opening detail');
      if(stages&&JSON.stringify(review.prerequisiteModules)!==JSON.stringify(stages))throw Error('Invalid reviewed source stage detail');
      if(JSON.stringify(review.parallelTriggerModules)!==JSON.stringify(row.execution?.parallelTriggerModules))
        throw Error('Invalid reviewed parallel trigger detail');
      if(recovery&&(review.recoveryEntryModule!==recovery||review.recoveryReason!==row.execution?.recoveryReason))
        throw Error('Invalid reviewed source recovery detail');
      if(position){
        const start=detail.sections?.starting;
        if(JSON.stringify(review.preparedStartingCards)!==JSON.stringify(position)||!Array.isArray(start)||start.length!==position.length||
          position.some((binding,i)=>{
            const entry=start[i];
            if(entry?.source_path!==binding.path)return true;
            const generic=entry.annotations?.generic;
            if(binding.normalAvailable)return entry.card_id!==null||entry.symbol!=='summon'||generic!=='通常召唤';
            return !('code' in binding.resource)||entry.card_id!==binding.resource.code&&
              !(entry.card_id===null&&entry.label==='在场上'&&['任意怪兽','任意效果怪兽'].includes(generic)&&
                binding.resource.zone===4&&binding.resource.faceUp===true);
          }))
          throw Error('Invalid reviewed prepared starting detail');
      }
      if(body?.length){
        const first=entries[0],declared=review.bodyStarterBindings?.map((b:any)=>({path:b.path,card:b.card}));
        if(JSON.stringify(declared)!==JSON.stringify(body)||first?.card!==null||!first?.label?.trim()&&!first?.annotations?.generic||
          body.some(b=>b.path!==first?.path))throw Error('Invalid reviewed body starter detail');
      }
      if(discards?.length){
        if(JSON.stringify(review.openingDiscards)!==JSON.stringify(discards)||discards.some(binding=>{
          const entryIndex=entries.findIndex((candidate:any)=>candidate.path===binding.path);
          const entry=entries[entryIndex],previous=entries[entryIndex-1];
          const reviewedEntry=review.entries?.find((candidate:any)=>candidate.path===binding.path);
          const label=entry?.label?.normalize('NFKC').trim()??'';
          const printedCost=(entry?.card===null&&label==='丢弃'&&previous?.card&&
            previous.path.split('/entries/')[0]===entry.path.split('/entries/')[0])||
            (entry?.card&&/^弃\s*1\s*张牌\s*,\s*破坏[^,。.!?]+[。.]?$/.test(label));
          const printedEffect=entry?.card&&
            /^(?:丢弃\s*(?:1\s*张(?:不需要的|任意(?:的)?)卡|任意\s*1\s*张卡)|发动\s*,\s*丢弃\s*(?:1\s*张(?:不需要的|任意(?:的)?)卡|任意\s*1\s*张卡)\s*,\s*检索[^,。.!?]+)[。.]?$/.test(label);
          return !entry||reviewedEntry?.card!==entry.card||(!printedCost&&!printedEffect);
        }))throw Error('Invalid reviewed opening discard detail');
      }
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(review)));
      const sha=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
      if(sha!==row.execution!.semanticReviewSHA256)throw Error(position?'Invalid reviewed prepared semantic hash':stages?.length?'Invalid reviewed source stage semantic hash':discards?.length?'Invalid reviewed opening discard semantic hash':'Invalid reviewed body starter semantic hash');
    }
    return detail;
  }
  async modulesFor(routeId:number):Promise<ComboModule[]>{
    const row=this.rows.get(routeId);if(!row)return [];
    if(row.branchExecutions||row.nativeAdaptation||row.execution?.bodyStarterBindings?.length||row.execution?.openingDiscards?.length||
      row.execution?.prerequisiteModules?.length||row.execution?.preparedStartingCards?.length||
      row.execution?.recoveryEntryModule||row.execution?.parallelTriggerModules?.length)await this.detail(routeId);
    const all=await this.modules();
    const ids=new Set(row.capabilities.map(c=>c.module));
    // Recovery tails can be shared by distinct source routes. Bring in their
    // explicit dependency closure, never every unrelated module in the pack.
    for(const id of ids){
      const m:ComboModule|undefined=all.find(m=>m.id===id);
      if(!m)throw Error('Missing capability module');
      for(const targets of Object.values(m.recovery??{}))for(const next of targets??[])ids.add(next);
    }
    const modules:ComboModule[]=all.filter(m=>ids.has(m.id));
    if(modules.length!==ids.size)throw Error('Missing capability module');
    return structuredClone(modules);
  }
  private async modules(){
    if(!this.moduleCache)this.moduleCache=(async()=>{
      const pack=await this.load(this.index.modulePack);
      if(pack.schema!=='combo-module-pack-1')throw Error('Invalid module pack');validateComboModules(pack.modules);
      const byId=new Map((pack.modules as ComboModule[]).map(module=>[module.id,module]));
      for(const row of this.rows.values())for(const proof of [row.execution,row.nativeAdaptation,...(row.branchExecutions??[])])if(proof){
        const m=byId.get(proof.module);
        if(!m)throw Error('Missing certified source module');
        if('preparedStartingCards' in proof&&proof.preparedStartingCards){
          // The fixture's earlier hand belongs to its setup module. Verify
          // the actual resources required by the published prepared position.
          const resources=proof.preparedStartingCards.flatMap(binding=>binding.resource?[binding.resource]:[]);
          if(proof.preparedStartingCards.some(binding=>binding.normalAvailable)&&m.requires.normalAvailable!==true)
            throw Error('Certified prepared position needs its available Normal Summon');
          for(const resource of resources){
            if(!m.requires.resources?.length||m.requires.resources.some(group=>!group.some(item=>JSON.stringify(item)===JSON.stringify(resource))))
              throw Error('Certified prepared position lacks actual required resources');
            if('code' in resource){
              const copies=resources.reduce((n,other)=>n+('code' in other&&other.code===resource.code?other.count:0),0);
              const stock=(m.minimumMain[String(resource.code)]??0)+(m.minimumExtra?.[String(resource.code)]??0);
              if(copies>stock)throw Error('Certified prepared position lacks actual deck copies');
            }
          }
        }else{
          const entryId='entryModule' in proof?proof.entryModule:undefined;
          const ids=[
            ...('prerequisiteModules' in proof?(proof.prerequisiteModules??[]):[]),
            ...(proof.recoveryEntryModule?[proof.recoveryEntryModule]:[]),
            ...(entryId?[entryId]:[]),
          ];
          const stages=[m,...ids.map(id=>{
            const stage=byId.get(id);
            if(!stage)throw Error('Missing certified opening stage');
            return stage;
          })];
          const remaining=new Map<number,number>();
          for(const code of proof.opening)remaining.set(code,(remaining.get(code)??0)+1);
          const missing=[...remaining].flatMap(([code,count])=>{
            const available=Math.max(...stages.map(stage=>stage.minimumMain[String(code)]??0));
            return Array<number>(Math.max(0,count-available)).fill(code);
          });
          if(missing.length){
            const requirements=entryId?byId.get(entryId)?.requires.resources:undefined;
            const coversFixtureFee=missing.length===1&&requirements?.length&&requirements.every(group=>group.some(resource=>
              resource.any&&resource.zone===2&&resource.controller!==1&&!resource.excludeCodes?.includes(missing[0])));
            if(!coversFixtureFee)throw Error(`Certified opening lacks actual Main Deck copies for source ${row.id}`);
          }
        }
        const bytes=new TextEncoder().encode(JSON.stringify(m));
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
        if(hash!==proof.moduleSHA256)throw Error('Certified source module hash mismatch');
      }
      return pack.modules as ComboModule[];
    })().catch(error=>{this.moduleCache=undefined;throw error;});
    return this.moduleCache;
  }
  /** Select reusable capabilities by the actual YDK multiset, regardless of a
   * source route's archetype label. Eligibility still depends on the live hand,
   * field, restrictions and native legal offers. Primitive NS is explicit opt-in. */
  async modulesForDeck(deck:{main:readonly number[];extra:readonly number[]},options:{includePrimitives?:boolean}={}){
    const all=await this.modules();
    const compatible=all.filter(m=>(options.includePrimitives||!m.id.startsWith('common.normal.')&&!m.id.startsWith('common.set.'))&&!comboDeckGaps(m,deck).length);
    const compatibleIds=new Set(compatible.map(m=>m.id));
    const fixedBranches=new Set<string>();
    const branchEntries=new Set<string>();
    for(const row of this.rows.values())for(const branch of row.branchExecutions??[]){
      if(!branch.entryModule||!branch.continuationModule||!compatibleIds.has(branch.entryModule)||
        !compatibleIds.has(branch.continuationModule))continue;
      if(branch.module!==branch.continuationModule)fixedBranches.add(branch.module);
      branchEntries.add(branch.entryModule);
    }
    // Deck mode reaches a shared checkpoint and then selects a live continuation.
    // Explicit route sessions can still replay a pinned source branch from its opening.
    const eligible=compatible.filter(m=>!fixedBranches.has(m.id));
    const eligibleIds=new Set(eligible.map(m=>m.id));
    const ids=new Set(eligible.map(m=>m.id));
    for(const id of ids){const m=all.find(m=>m.id===id)!;for(const targets of Object.values(m.recovery??{}))for(const next of targets??[])ids.add(next);}
    const modules=all.filter(m=>ids.has(m.id)).map(m=>branchEntries.has(m.id)?{...m,priority:Math.max(m.priority,50)}:m);
    const associatedRoutes=[...this.rows.values()].filter(r=>r.capabilities.some(c=>eligibleIds.has(c.module))).map(r=>r.id);
    return {modules:structuredClone(modules),associatedRoutes,eligibleModules:eligible.length,
      scope:'deck-component-capabilities' as const,fullyUnderstoodDeck:false as const};
  }
}
