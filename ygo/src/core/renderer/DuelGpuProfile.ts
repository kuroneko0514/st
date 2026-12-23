type TimerExtension = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number };
/** Opt-in asynchronous GPU queries. Never waits for an unfinished result. */
export class DuelGpuProfile {
  private extension: TimerExtension | null;
  private pending: Array<{ query: WebGLQuery; phase: string }> = [];
  private phases = new Map<string, { samples: number; totalMs: number; maxMs: number }>();
  private active = false;
  private frame = 0;
  private invalidated = 0;
  private sampling = false;
  private gl: WebGL2RenderingContext;
  private measuring = false;
  private lost = false;
  private disposed = false;
  private onLost = () => {
    this.lost = true;
    this.sampling = false;
    this.invalidated += this.pending.length;
    this.pending.length = 0; // The lost context already invalidated these handles.
    this.extension = null;
  };
  private restore() {
    this.lost = false;
    this.frame = 0;
    this.extension = typeof this.gl.createQuery === 'function'
      ? this.gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
  }
  constructor(context: WebGLRenderingContext | WebGL2RenderingContext) {
    this.gl = context as WebGL2RenderingContext;
    this.extension = null;
    this.restore();
    this.gl.canvas?.addEventListener('webglcontextlost', this.onLost);
  }
  begin(active: boolean) {
    if (this.disposed) return;
    if ((active || this.active) && this.gl.isContextLost?.()) { this.onLost(); return; }
    if (this.lost && active) this.restore();
    if (!active && this.active) this.clear();
    if (active && !this.active) { this.clear(); this.phases.clear(); this.frame = this.invalidated = 0; }
    this.active = active; this.sampling = false;
    if (!active || !this.extension) return;
    this.frame++;
    if (this.frame % 8 !== 1) return;
    if (this.gl.getParameter(this.extension.GPU_DISJOINT_EXT)) {
      this.invalidated += this.pending.length; this.clear(); return;
    }
    while (this.pending.length) {
      const item = this.pending[0];
      if (!this.gl.getQueryParameter(item.query, this.gl.QUERY_RESULT_AVAILABLE)) break;
      const ns = this.gl.getQueryParameter(item.query, this.gl.QUERY_RESULT);
      this.gl.deleteQuery(item.query); this.pending.shift();
      if (!Number.isFinite(ns) || ns < 0) { this.invalidated++; continue; }
      const ms = ns / 1e6;
      const row = this.phases.get(item.phase) ?? { samples: 0, totalMs: 0, maxMs: 0 };
      row.samples++; row.totalMs += ms; row.maxMs = Math.max(row.maxMs, ms); this.phases.set(item.phase, row);
    }
    this.sampling = true;
  }
  measure<T>(phase: string, render: () => T): T {
    if (this.measuring || !this.sampling || !this.extension || this.pending.length >= 32) return render();
    if (this.gl.isContextLost?.()) { this.onLost(); return render(); }
    const query = this.gl.createQuery(); if (!query) return render();
    const target = this.extension.TIME_ELAPSED_EXT;
    this.gl.beginQuery(target, query);
    this.measuring = true;
    try { return render(); }
    finally {
      this.measuring = false;
      if (this.lost || this.gl.isContextLost?.()) {
        this.invalidated++;
        this.onLost();
      } else {
        this.gl.endQuery(target);
        if (this.sampling) this.pending.push({ query, phase });
        else this.gl.deleteQuery(query);
      }
    }
  }
  inspect() {
    return { supported: !!this.extension, intervalFrames: 8, pending: this.pending.length, invalidated: this.invalidated,
      phases: Object.fromEntries([...this.phases].map(([name, row]) => [name, { samples: row.samples, meanMs: row.totalMs / row.samples, maxMs: row.maxMs }])) };
  }
  private clear() { for (const { query } of this.pending) this.gl.deleteQuery(query); this.pending = []; }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.canvas?.removeEventListener('webglcontextlost', this.onLost);
    if (this.gl.isContextLost?.()) this.onLost();
    else this.clear();
    this.active = this.sampling = false;
  }
}
