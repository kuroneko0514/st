export interface RecordedFrame {
  at: number;
  frame: number;
  cpu: number;
  phases: Record<string, number>;
  programs: number;
}
const maxDurationMs = 1_800_000;
export function validFrameInterval(ms: number) {
  return ms > 0 && ms <= maxDurationMs && Number.isFinite(1000 / ms);
}

type Marker = { atMs: number; type: string; detail: Record<string, unknown> };

/** Opt-in, local-only diagnostics. Frame intervals are wall time, never duel time. */
export class DuelPerformanceRecording {
  active = false;
  private rows?: Float64Array;
  private flags?: Uint8Array;
  private count = 0;
  private started = 0;
  private durationMs = 0;
  private startedISO = '';
  private reason = '';
  private metadata: Record<string, unknown> = {};
  private visible = true;
  private focused = true;
  private boundary = false;
  private previous?: RecordedFrame;
  private previousVisible = true;
  private markers: Marker[] = [];
  private markerCount = 0;
  private stalls: Array<Record<string, unknown> & { score: number }> = [];
  private stallCount = 0;
  private phaseSums: Record<string, number> = {};
  private visibleFrames = 0;
  private longTasks: Array<{ atMs: number; durationMs: number }> = [];
  private longTaskCount = 0;
  private longTaskSupport = false;
  private cleanup?: () => void;
  private flush?: () => void;
  constructor(private now: () => number = () => performance.now(), private limit = 120000) {
    this.limit = Number.isFinite(limit) ? Math.min(120000, Math.max(0, Math.trunc(limit))) : 120000;
  }
  private elapsed() {
    const ms = this.now() - this.started;
    return Number.isFinite(ms) ? Math.min(maxDurationMs, Math.max(0, ms)) : 0;
  }

  start(metadata: Record<string, unknown>) {
    this.stop('restarted');
    this.rows = new Float64Array(this.limit * 3);
    this.flags = new Uint8Array(this.limit);
    this.count = this.stallCount = this.markerCount = this.visibleFrames = this.longTaskCount = 0;
    this.stalls = []; this.markers = []; this.longTasks = []; this.phaseSums = Object.create(null);
    this.previous = undefined; this.boundary = false; this.longTaskSupport = false;
    this.visible = this.focused = this.previousVisible = true;
    this.started = this.now(); this.durationMs = 0; this.startedISO = new Date().toISOString();
    this.metadata = metadata; this.reason = ''; this.active = true;
    this.attachBrowser();
    this.mark('recording-start', { visible: this.visible, focused: this.focused });
  }
  mark(type: string, detail: Record<string, unknown> = {}) {
    if (!this.active) return;
    this.markerCount++;
    this.markers.push({ atMs: this.elapsed(), type, detail });
    if (this.markers.length > 1024) this.markers.shift();
  }
  setEnvironment(visible: boolean, focused: boolean) {
    if (!this.active) return;
    if (visible !== this.visible || focused !== this.focused) this.boundary = true;
    this.visible = visible; this.focused = focused;
    this.mark('page-state', { visible, focused });
  }
  sample(value: RecordedFrame) {
    if (!this.active) return;
    if (this.count >= this.limit || this.elapsed() >= maxDurationMs ||
        (Number.isFinite(value.at) && value.at - this.started >= maxDurationMs)) {
      this.stop('limit'); return;
    }
    const previous = this.previous;
    if (!Number.isFinite(value.at) || value.at < (previous?.at ?? this.started) ||
        !(value.cpu >= 0 && value.cpu <= maxDurationMs) || !Number.isFinite(value.programs) ||
        Object.values(value.phases).some(ms => !(ms >= 0 && ms <= maxDurationMs))) return;
    // The first callback anchors the recording even when its interval is zero.
    if (!previous) { this.previous = value; this.previousVisible = this.visible; return; }
    if (!validFrameInterval(value.frame)) return;
    const visible = this.visible && this.previousVisible && !this.boundary;
    const i = this.count++;
    this.rows!.set([value.at - this.started, value.frame, value.cpu], i * 3);
    this.flags![i] = Number(visible) | (Number(this.focused) << 1) | (Number(this.boundary) << 2);
    if (visible) {
      this.visibleFrames++;
      for (const [name, ms] of Object.entries(value.phases)) this.phaseSums[name] = (this.phaseSums[name] ?? 0) + ms;
    }
    if (value.frame >= 50 || value.cpu >= 50) {
      this.stallCount++;
      const score = Math.max(value.frame, value.cpu);
      if (this.stalls.length < 128 || score > this.stalls[this.stalls.length - 1].score) {
        this.stalls.push({ score, atMs: value.at - this.started, frameMs: value.frame,
          cpuMs: value.cpu, phases: { ...value.phases }, programs: value.programs,
          previousCallback: { atMs: previous.at - this.started, cpuMs: previous.cpu,
            phases: { ...previous.phases }, programs: previous.programs },
          visible, focused: this.focused, boundary: this.boundary, lastEvent: this.markers.at(-1) });
        this.stalls.sort((a, b) => b.score - a.score); this.stalls.length = Math.min(128, this.stalls.length);
      }
    }
    this.previous = value; this.previousVisible = this.visible; this.boundary = false;
    if (this.count === this.limit) this.stop('limit');
  }
  addLongTasks(entries: Array<{ startTime: number; duration: number }>) {
    if (!this.active) return;
    for (const entry of entries) {
      if (!(entry.startTime >= this.started && entry.startTime - this.started < maxDurationMs) ||
          !Number.isFinite(entry.duration) || entry.duration < 0) continue;
      this.longTaskCount++;
      this.longTasks.push({ atMs: entry.startTime - this.started, durationMs: entry.duration });
      if (this.longTasks.length > 512) this.longTasks.shift();
    }
  }
  private attachBrowser() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const update = () => this.setEnvironment(document.visibilityState === 'visible', document.hasFocus());
    update();
    const close = () => this.stop('pagehide');
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update); window.addEventListener('blur', update);
    window.addEventListener('pagehide', close);
    let observer: PerformanceObserver | undefined;
    try {
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        observer = new PerformanceObserver(list => this.addLongTasks(list.getEntries()));
        observer.observe({ type: 'longtask', buffered: false }); this.longTaskSupport = true;
        this.flush = () => this.addLongTasks(observer!.takeRecords());
      }
    } catch { observer?.disconnect(); observer = undefined; }
    this.cleanup = () => {
      observer?.disconnect(); document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update); window.removeEventListener('blur', update);
      window.removeEventListener('pagehide', close);
    };
  }
  stop(reason = 'user') {
    if (!this.active) return;
    this.flush?.();
    this.durationMs = this.elapsed();
    if (this.durationMs >= maxDurationMs) reason = 'limit';
    this.mark('recording-stop', { reason });
    this.reason = reason; this.active = false;
    this.cleanup?.(); this.cleanup = undefined; this.flush = undefined;
  }
  status() {
    if (this.active && this.elapsed() >= maxDurationMs) this.stop('limit');
    return { active: this.active, frames: this.count, stalls: this.stallCount,
      seconds: this.startedISO ? (this.active ? this.elapsed() : this.durationMs) / 1000 : 0,
      reason: this.reason };
  }
  export(endContext: Record<string, unknown> = {}) {
    this.stop('export');
    const rows = Array.from({ length: this.count }, (_, i) => [
      this.rows![i * 3], this.rows![i * 3 + 1], this.rows![i * 3 + 2], this.flags![i],
    ]);
    const summarize = (data: number[][]) => {
      const sorted = data.map(r => r[1]).sort((a, b) => a - b);
      const total = sorted.reduce((a, b) => a + b, 0), n = data.length;
      const percentile = (p: number) => sorted[Math.max(0, Math.ceil(n * p) - 1)] ?? 0;
      const tailMean = (fraction: number) => {
        if (!n) return 0;
        const count = Math.max(1, Math.ceil(n * fraction));
        let sum = 0;
        for (let i = n - count; i < n; i++) sum += sorted[i];
        return sum / count;
      };
      const low1 = tailMean(.01), low01 = tailMean(.001);
      return { frames: n, fps: total > 0 ? n * 1000 / total : 0,
        onePercentLowFps: low1 > 0 ? 1000 / low1 : 0,
        pointOnePercentLowFps: low01 > 0 ? 1000 / low01 : 0,
        over25ms: sorted.filter(x => x > 25).length,
        overBudget60Hz: sorted.filter(x => x > 1000 / 60 + 1).length,
        meanFrameMs: total / (n || 1), meanCpuMs: data.reduce((s, r) => s + r[2], 0) / (n || 1),
        p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99),
        maxFrameMs: sorted.at(-1) ?? 0, over50ms: sorted.filter(x => x >= 50).length,
        over100ms: sorted.filter(x => x >= 100).length, over500ms: sorted.filter(x => x >= 500).length };
    };
    return { schema: 'mdpro3-performance-1', startedAt: this.startedISO,
      durationSeconds: this.status().seconds, stopReason: this.reason, metadata: this.metadata, endContext,
      summary: { all: summarize(rows), pageVisible: summarize(rows.filter(r => r[3] & 1)),
        pageVisibleAndFocused: summarize(rows.filter(r => (r[3] & 3) === 3)),
        hiddenOrTransition: summarize(rows.filter(r => !(r[3] & 1))),
        visiblePhaseMeansMs: Object.fromEntries(Object.entries(this.phaseSums).map(([k, v]) => [k, v / (this.visibleFrames || 1)])) },
      columns: ['atMs', 'frameMs', 'cpuMs', 'flags'], flags: { 1: 'pageVisible', 2: 'documentFocused', 4: 'visibilityOrFocusTransition' },
      frames: rows, stalls: this.stalls, totalStalls: this.stallCount,
      markers: this.markers, totalMarkers: this.markerCount, longTasks: this.longTasks,
      totalLongTasks: this.longTaskCount, longTaskObserverSupported: this.longTaskSupport,
      limits: { frames: this.limit, seconds: maxDurationMs / 1000, worstStalls: 128, latestMarkers: 1024, latestLongTasks: 512 },
      notes: ['Frame gaps are wall time. Current and previous callback CPU phases are separate.',
        'Low FPS is 1000 divided by the mean of the slowest ceil(N * fraction) frame intervals (1% / 0.1%).',
        'overBudget60Hz uses 16.667ms + 1ms timestamp tolerance; over25ms counts intervals >25ms.',
        'Page visibility/focus cannot prove OS foreground or GPU execution time.',
        'Long-task entries describe this iframe main thread; cross-frame tasks may be absent.',
        'playback phase measures message/prefix callbacks; cards phase measures 3D card updates. Older builds combined both under cards.'] };
  }
}
