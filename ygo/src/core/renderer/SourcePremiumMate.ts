import premium from '../../../assets/mates/premium.json' with { type: 'json' };

export type PremiumRule = (typeof premium.rules)[number];
export const premiumMateRule = (id: number) => premium.rules.find(r => r.baseId === id || r.variantIds.includes(id));
export const premiumMateIds = (rule: PremiumRule) => [rule.baseId, ...rule.variantIds];
export interface PremiumForm {
  reset(): void;
  hasTrigger(name: string): boolean;
  hasMotion(names: string[]): boolean;
  change(names: string[]): { played: boolean; duration: number };
  snapshot(): { state: string; inTransition: boolean };
  effectOrigin(): [number, number, number];
}
interface Wait { seconds: number; unscaled?: boolean; until?: () => boolean }

/** DuelBGManager's six PremiumMate rules. This observer owns only presentation
 * state; it never changes a native response, card, LP value or playback delay. */
export class SourcePremiumMate {
  activeId: number;
  transitioning = false;
  private disposed = false;
  private pending?: number;
  private delayed?: { target: number; remaining: number };
  private sequence?: Generator<Wait, void, void>;
  private wait?: Wait;
  private elapsed = 0;
  private clock = 0;
  private permanent = false;
  private battle = false;
  private direct = false;
  private queueProbe?: { before: ReturnType<PremiumForm['snapshot']>; current: PremiumForm; start: number; maximum: number; delay?: number };
  constructor(readonly rule: PremiumRule, readonly side: 0 | 1, readonly forms: Map<number, PremiumForm>,
    private activate: (id: number, overlap?: number) => void,
    private effect: (path: string, label: string | null, origin: [number, number, number]) => boolean,
    private cooldown: () => void) {
    this.activeId = rule.baseId;
  }
  get battleId() { return this.rule.behavior === 'RayeBattlePhaseAndDirectAttack' ? 1003103 : this.rule.subId; }
  canPlay(action: string) {
    if (this.disposed) return false;
    if (action === 'Tap') return true;
    return !this.transitioning && !(action === 'Random' && this.rule.behavior === 'RayeBattlePhaseAndDirectAttack');
  }
  newTurn(turn: number) {
    if (this.disposed) return;
    this.direct = false;
    if (this.rule.behavior === 'LaundryBattlePhaseRoundTrip') { this.battle = false; this.request(this.rule.baseId); }
    if (this.rule.behavior === 'RayeBattlePhaseAndDirectAttack') this.battle = false;
    if (this.rule.behavior === 'IpSpTurnParity') this.delayed = { target: turn % 2 ? this.rule.baseId : this.rule.subId, remaining: .8 };
  }
  phase(ownerTurn: boolean, phase: number) {
    if (this.disposed) return;
    if (!['LaundryBattlePhaseRoundTrip', 'RayeBattlePhaseAndDirectAttack'].includes(this.rule.behavior)) return;
    if (ownerTurn && phase === 8) { this.battle = true; this.direct = false; this.request(this.battleId); }
    else if (this.battle && (phase === 256 || phase === 512 || (!ownerTurn && this.rule.behavior === 'LaundryBattlePhaseRoundTrip'))) {
      this.battle = false; this.direct = false;
      if (this.rule.behavior === 'LaundryBattlePhaseRoundTrip') this.request(this.rule.baseId);
    }
  }
  extraSummon() {
    if (['GaiaExtraDeckPermanent', 'FiendsmithExtraDeckOrEquipPermanent'].includes(this.rule.behavior)) this.permanentSub();
  }
  equip() { if (this.rule.behavior === 'FiendsmithExtraDeckOrEquipPermanent') this.permanentSub(); }
  life(lp: number) { if (this.rule.behavior === 'ShuraigLpThreshold' && lp <= this.rule.lpThreshold) this.permanentSub(); }
  directAttack() { if (!this.disposed && this.rule.behavior === 'RayeBattlePhaseAndDirectAttack' && this.activeId === this.battleId) this.direct = true; }
  damaged(defender: number, amount: number) {
    if (this.disposed) return;
    if (this.direct && defender !== this.side && amount > 0) {
      this.direct = false; this.battle = false; this.request(this.rule.baseId);
    }
  }
  private permanentSub() { if (!this.disposed && !this.permanent) { this.permanent = true; this.request(this.rule.subId); } }
  request(target: number) {
    if (this.disposed || !this.forms.has(target)) return;
    this.pending = target;
    if (!this.sequence) this.start();
  }
  private start() {
    const target = this.pending; this.pending = undefined;
    if (target === undefined || target === this.activeId) return;
    this.transitioning = true; this.sequence = this.swap(target); this.advance();
  }
  private advance() {
    const sequence = this.sequence!;
    const step = sequence.next();
    // A synchronous effect/activation callback may have reset or disposed us.
    if (this.sequence !== sequence) return;
    this.elapsed = 0;
    if (step.done) {
      this.sequence = undefined; this.wait = undefined; this.transitioning = false; this.queueProbe = undefined;
      this.cooldown(); this.start();
    } else this.wait = step.value;
  }
  update(delta: number, unscaled: number) {
    if (this.disposed) return;
    if (!Number.isFinite(delta) || delta < 0 || !Number.isFinite(unscaled) || unscaled < 0) return;
    if (this.delayed && delta >= this.delayed.remaining) {
      const { target, remaining } = this.delayed, fraction = delta ? remaining/delta : 0;
      this.delayed = undefined; this.tick(remaining,unscaled*fraction); this.request(target);
      this.tick(delta-remaining,unscaled*(1-fraction));
    } else { if (this.delayed) this.delayed.remaining -= delta; this.tick(delta,unscaled); }
  }
  private tick(delta: number, unscaled: number) {
    this.clock += unscaled;
    const probe = this.queueProbe;
    if (probe && probe.delay === undefined) {
      const after = probe.current.snapshot();
      if ((!probe.before.inTransition && after.inTransition) || after.state !== probe.before.state) probe.delay = Math.min(this.clock-probe.start,probe.maximum);
      else if (this.clock-probe.start >= probe.maximum) probe.delay = 0;
    }
    let fraction = 1;
    while (this.wait) {
      const wait = this.wait, dt = (wait.unscaled ? unscaled : delta) * fraction;
      if (wait.until?.()) { this.advance(); continue; }
      const remaining = Math.max(0, wait.seconds - this.elapsed);
      if (dt < remaining) { this.elapsed += dt; break; }
      fraction *= dt ? 1 - remaining / dt : 1;
      this.advance();
    }
  }
  private *swap(target: number): Generator<Wait, void, void> {
    const sequence = this.sequence;
    const swap = this.rule.swap, currentId = this.activeId, current = this.forms.get(currentId)!, next = this.forms.get(target)!;
    const effectOrigin = current.effectOrigin();
    const sub = target === this.battleId, prefix = sub ? 'toSub' : 'toBase';
    const currentPriority = swap[`${prefix}CurrentTriggerPriority`], nextPriority = swap[`${prefix}NextTriggerPriority`];
    const currentAllowed = swap.useChangeMotion && (!swap.playChangeOnTargetMate || swap.playChangeOnBothMates) && current.hasMotion(currentPriority);
    let motion = { played: false, duration: 0 };
    const playCurrent = () => {
      const before = current.snapshot(); motion = current.change(currentPriority);
      if (sequence !== this.sequence) return;
      if (motion.played && swap.compensateCurrentTriggerQueueDelay && swap.maxCurrentTriggerQueueDelaySeconds > 0)
        this.queueProbe = { before, current, start: this.clock, maximum: swap.maxCurrentTriggerQueueDelaySeconds };
    };
    const preferLabel = swap.preferEffectLabelPlayback && !!swap[`${prefix}EffectLabel`];
    if (currentAllowed && !preferLabel) playCurrent();
    if (sequence !== this.sequence) return;
    if (swap.sourceToEffectDelaySeconds > 0) yield { seconds: swap.sourceToEffectDelaySeconds, unscaled: swap.useUnscaledSwapTiming };
    const consumed = this.effect(swap[`${prefix}EffectAssetPath`], swap[`${prefix}EffectLabel`], effectOrigin);
    if (sequence !== this.sequence) return;
    if (currentAllowed && preferLabel && !consumed) playCurrent();
    if (sequence !== this.sequence) return;
    let delay = swap[`${prefix}DelaySeconds`];
    if (this.queueProbe) {
      yield { seconds: Math.max(0, this.queueProbe.maximum - (this.clock - this.queueProbe.start)), unscaled: true,
        until: () => this.queueProbe!.delay !== undefined };
      delay += this.queueProbe.delay ?? 0;
    }
    if (motion.played) delay = swap.useTransitionDelayAsMinimum ? Math.max(delay, motion.duration) : delay > 0 ? delay : motion.duration;
    const overlap = motion.played && swap.playChangeOnBothMates && motion.duration > delay;
    if (delay > 0) yield { seconds: delay, unscaled: swap.useUnscaledSwapTiming };
    next.reset();
    if (sequence !== this.sequence) return;
    this.activeId = target; this.activate(target, overlap ? currentId : undefined);
    if (sequence !== this.sequence) return;
    let priority = nextPriority;
    if (swap.preferNonChangeNextWhenChangeTriggerMissing && priority.some(n => n.startsWith('Change')) &&
      !priority.some(n => n.startsWith('Change') && next.hasTrigger(n)))
      priority = [...priority.filter(n => !n.startsWith('Change')), ...priority.filter(n => n.startsWith('Change'))];
    if (swap.nextMotionLeadInSeconds > 0) yield { seconds: swap.nextMotionLeadInSeconds, unscaled: true };
    if (swap.useChangeMotion && (swap.playChangeOnTargetMate || swap.playChangeOnBothMates || !motion.played || priority.some(n => !n.startsWith('Change')))) {
      const played = next.change(priority), duration = Math.max(played.duration, swap.nextMotionMinDurationSeconds);
      if (duration > 0) yield { seconds: duration, unscaled: true };
      if (swap.nextMotionDelaySeconds > 0) yield { seconds: swap.nextMotionDelaySeconds, unscaled: true };
    }
    if (overlap && sequence === this.sequence) this.activate(target);
  }
  private cancel() {
    this.elapsed = this.clock = 0;
    this.sequence = undefined; this.wait = undefined; this.pending = undefined; this.delayed = undefined; this.queueProbe = undefined;
    this.transitioning = false; this.permanent = false; this.battle = false; this.direct = false;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.cancel();
  }
  reset() {
    if (this.disposed) return;
    this.cancel();
    this.activeId = this.rule.baseId; this.forms.forEach(f => f.reset()); this.activate(this.activeId);
  }
  inspect() { return { baseId: this.rule.baseId, activeId: this.activeId, transitioning: this.transitioning, queuedId: this.pending,
    permanentSub: this.permanent, battle: this.battle, pendingDirectAttack: this.direct, forms: [...this.forms.keys()] }; }
}
