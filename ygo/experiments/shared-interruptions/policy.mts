/** Shared browser-compatible policy. No deck name, enemy hand/deck or Node API. */
import { decideDefault } from './default-policy.mts';
import { fusionEscape, type OpponentState } from './opponent.mts';
import {contextualPriority,counterCovers,type CounterCapability,type ThreatContext} from './assessment.mts';
export type PublicCard = { code: number; type: number };
export type Chain = {
  key: string; card: number; description: number; owner: number;
  location: number; sequence: number; top: boolean; disabled: boolean;
};
export type CounterOption = {
  id: string; value: number; card: number; fairyAfter: number; fairyCost: number;
  targetKeys: string[]; costCards: number[]; comboAnswersAfter: number;
  endangeredBy?:string[];
  capability?:CounterCapability;
};
export type Frame = {
  threatContext?:ThreatContext;
  pendingAnswers?: {answer:string;target:string}[];
  opponentState?:OpponentState;
  turn: number; publicCards: PublicCard[]; chains: Chain[]; options: CounterOption[];
  ownImportantBodies: number; reserveFairies: number; protectedCostCards: number[];
};
export type Threat = {
  card: number; effect: number; descriptionZero?: boolean; descriptions?:number[]; locations?:number[]; name: string;
  kind: string; tags: string[]; component?: string; priority: number;
  banishTriggerFrom?: number[]; oncePerTurnUse?: boolean; oncePerTurnSharedEffects?: number[];
  /** Explicit whole-card field threat after this hard once-per-turn effect is spent. */
  spentFieldNegationPriority?: number;
  /** Event-triggered grave effect; remaining in the grave does not retrigger it. */
  graveTriggerOnly?: boolean;
  byCounter?: Record<string, number>; byMode?: Partial<Record<CounterCapability['mode'],number>>; allowedModes?: string[]; plainFieldTarget?: boolean; purpose?: 'stop_combo' | 'protect_board';
};
export type Registry = {
  version: number; id: string; threshold: number;
  components: { id: string; cards: number[]; typeMask?: number; earlyProbes?: number[]; reserveModes?: string[]; waitingFor?: number[] }[];
  counters: { id: string; card: number; mode: string; cost: number; flexibility: number }[];
  effects: Threat[];
  removalRules?:{card:number;mode:string;effect?:number;descriptionZero?:boolean;priority:number;reason:string}[];
};
export type Decision = {
  action: 'hold' | 'counter'; reason: string; components: Record<string, number[]>;
  target?: string; card?: number; counter?: string; value?: number;
  priority?: number; purpose?: string; costCards?: number[]; context?: string; origin?:'table'|'default';
};

export function matchesEffect(e:Threat,chain:Chain):boolean {
  return e.card===chain.card && (!e.locations||e.locations.includes(chain.location))
    && (e.descriptions?e.descriptions.includes(chain.description):chain.description===e.card*16+e.effect||(!!e.descriptionZero&&chain.description===0));
}

export class InterruptionPolicy {
  registry: Registry;
  seen: Map<number, number> = new Map();
  committed: Set<string> = new Set();
  enableDefault:boolean;
  brandedFusionSeenTurn=-1;
  constructor(registry: Registry, options:{enableDefault?:boolean}={}) {
    if (registry.version !== 1) throw Error('unsupported registry version');
    this.registry = registry;
    this.enableDefault=options.enableDefault===true;
  }
  observe(cards: PublicCard[]) {
    for (const c of cards) if (c.code > 0) this.seen.set(c.code, c.type || this.seen.get(c.code) || 0);
  }
  components(): Record<string, number[]> {
    return Object.fromEntries(this.registry.components.flatMap(component => {
      const evidence = [...this.seen].filter(([code, type]) => component.cards.includes(code)
        || !!(component.typeMask && (type & component.typeMask))).map(([code]) => code);
      return evidence.length ? [[component.id, evidence]] : [];
    }));
  }
  effect(chain: Chain): Threat | undefined {
    return this.registry.effects.find(e => matchesEffect(e,chain));
  }
  commit(key: string) { this.committed.add(key); }
  decide(frame: Frame): Decision {
    // The adapter supplies current core-legal activations and verified target eligibility.
    // The policy independently checks semantic coverage as well: legality alone is insufficient.
    this.observe(frame.publicCards);
    for (const chain of frame.chains) if (chain.owner === 1) this.observe([{ code: chain.card, type: 0 }]);
    const components = this.components();
    if(frame.chains.some(c=>c.owner===1&&c.card===44362883&&c.location===8))
      this.brandedFusionSeenTurn=frame.turn;
    // Only reserve after a Branded component has actually been revealed.
    // Apply the reservation before table/default dispatch, but keep all other answers.
    const top=frame.chains.find(c=>c.owner===1&&c.top);
    const capability=(o:CounterOption)=>o.capability??this.registry.counters.find(c=>c.id===o.id&&c.card===o.card);
    const modeOf=(o:CounterOption)=>capability(o)?.mode;
    const deckAnswer=(o:CounterOption)=>['ash','deck_effect'].includes(modeOf(o)??'');
    const reserveAsh=(!!components.branded||this.seen.has(36577931))&&!!top&&this.brandedFusionSeenTurn!==frame.turn&&
      [81439173,36577931,62962630,45484331,36637374,45883110,6498706,32731036,29948294,25451383,24915933].includes(top.card)&&frame.options.some(deckAnswer);
    if(reserveAsh)frame={...frame,options:frame.options.filter(o=>!deckAnswer(o))};
    // Only target-dependent answers lose reliability. Ash/Herald may still
    // answer the same chain, and the default policy sees the same exclusions.
    const escaped=new Set(frame.chains.filter(c=>c.owner===1&&c.location===4&&fusionEscape(frame.opponentState,c.card,c.sequence)).map(c=>c.key));
    const withheld=frame.options.some(o=>o.targetKeys.some(k=>escaped.has(k)));
    if(withheld)frame={...frame,options:frame.options.map(o=>({...o,targetKeys:o.targetKeys.filter(k=>!escaped.has(k))}))};
    const pending = new Set((frame.pendingAnswers??[])
      .filter(answer=>frame.chains.some(c=>c.key===answer.answer&&c.owner===0&&!c.disabled))
      .map(answer=>answer.target));
    if(pending.size)frame={...frame,chains:frame.chains.filter(c=>!pending.has(c.key))};
    const choices: { decision: Decision; score: number }[] = [];
    let known = false;
    for (const chain of frame.chains) {
      if (chain.owner !== 1 || chain.disabled || this.committed.has(chain.key)) continue;
      const threat = this.effect(chain);
      if (!threat) continue;
      known = true;
      for (const option of frame.options) {
        const counter = option.capability??this.registry.counters.find(c => c.id === option.id && c.card === option.card);
        if (!counter) continue;
        if (threat.allowedModes&&!threat.allowedModes.includes(counter.mode)) continue;
        const suitable = counterCovers(counter.mode,threat,chain,option.targetKeys);
        if (!suitable) continue;
        const plan = this.registry.components.find(c => components[c.id]?.length && c.earlyProbes?.includes(chain.card) && c.reserveModes?.includes(counter.mode));
        // Disabling a field card also blocks its later activated effects. A
        // one-link activation negate does not inherit that additional scope.
        const continuation=['field_monster','field_card'].includes(counter.mode)?this.registry.removalRules?.find(r=>r.mode==='future_effect'&&r.card===chain.card&&
          (chain.description===r.card*16+(r.effect??0)||r.descriptionZero&&chain.description===0)):undefined;
        const purpose = continuation?'stop_combo':threat.purpose ?? 'stop_combo';
        // Prefer interrupting development. A public board wipe is exceptional:
        // preserving a last field answer is pointless if its whole board is lost.
        const boardWipe = purpose === 'protect_board' && threat.tags.includes('board_wipe') && threat.priority >= 90 && frame.ownImportantBodies >= 2;
        // A last answer cannot be reserved for later if this public target will
        // remove its source now. This depends on capability/source, not its name.
        const selfPreservation = purpose === 'protect_board' && option.endangeredBy?.includes(chain.key) &&
          threat.tags.some(t=>['destroy','return','banish','field_to_deck','equip_opponent','send_to_grave'].includes(t));
        // A narrow answer can protect a lone engine from a reviewed high-impact
        // removal without spending the broad answer reserved for development.
        const narrowProtection = purpose === 'protect_board' && threat.priority >= 80 && frame.ownImportantBodies >= 1 &&
          ['named_chain','monster_chain','spell_trap_chain','field_monster','field_card'].includes(counter.mode);
        const delayedMonsterWipe = purpose === 'protect_board' && threat.kind === 'monster' &&
          threat.tags.includes('board_wipe') && chain.location !== 4 && frame.ownImportantBodies >= 2 &&
          ['monster_chain','named_chain'].includes(counter.mode);
        const battleProtection = frame.threatContext?.battleDanger && threat.tags.some(t=>['battle_setup','attack_change'].includes(t));
        const surplusProtection = purpose === 'protect_board' && (battleProtection || selfPreservation || narrowProtection || delayedMonsterWipe || frame.ownImportantBodies >= 2 && (option.comboAnswersAfter >= 1 || boardWipe));
        if (purpose === 'protect_board' && !surplusProtection) continue;
        const priority = battleProtection ? contextualPriority(threat,chain.location,frame.threatContext) : selfPreservation ? Math.max(threat.priority,this.registry.threshold) : boardWipe || narrowProtection ? threat.priority : surplusProtection ? this.registry.threshold : plan ? 45 : (threat.byMode?.[counter.mode as CounterCapability['mode']] ?? threat.byCounter?.[option.id] ?? Math.max(continuation?.priority??0,contextualPriority(threat,chain.location,frame.threatContext)));
        if (priority < (option.capability?.minimumPriority??this.registry.threshold)) continue;
        if ((option.fairyCost > 0 && option.fairyAfter < frame.reserveFairies)
          || option.costCards.some(code => frame.protectedCostCards.includes(code))) continue;
        // Use the narrow sufficient answer first; a free broad once-per-turn answer also has opportunity cost.
        const expense = counter.cost * 2 + counter.flexibility;
        choices.push({ score: (purpose === 'stop_combo' ? 100000 : 0) + priority * 100 - expense * 10,
          decision: { action:'counter', origin:'table', reason:threat.name, components, target:chain.key,
            card:chain.card, counter:option.id, value:option.value, priority, purpose, costCards:option.costCards, context:threat.component } });
      }
    }
    choices.sort((a,b) => b.score - a.score || String(a.decision.counter).localeCompare(String(b.decision.counter)));
    if(choices[0])return choices[0].decision;
    if(this.enableDefault){
      const fallback=decideDefault(frame,this.registry,this.committed,frame.chains.filter(c=>!this.effect(c)),components);
      if(fallback)return fallback;
    }
    return { action:'hold', reason:reserveAsh?'已公开烙印组件；当前为前置堆墓、检索或特召，灰流丽留给尚未出现的烙印融合':withheld?'公开场上的卡尔特西娅可连锁融合移走目标；保留取对象阻抗':known ? '没有达到阈值且适用、可支付的反制' : '没有已知且未处理的关键效果', components };
  }
}
