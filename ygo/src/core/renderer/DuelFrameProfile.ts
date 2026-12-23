import { DuelPerformanceRecording, validFrameInterval } from './DuelPerformanceRecording';
/** Bounded frame samples for the visible debug panel; never changes simulation time. */
export class DuelFrameProfile {
  readonly capture = new DuelPerformanceRecording();
  private samples: Array<{ frame: number; cpu: number; phases: Record<string, number> }> = [];
  private previous?: number;
  private start = 0;
  private mark = 0;
  private phases: Record<string, number> = Object.create(null);
  private sequence = 0;
  private peaks: Array<{
    sequence: number;
    frame: number;
    cpu: number;
    phases: Record<string, number>;
    programs: number;
  }> = [];
  reset() {
    this.samples = [];
    this.peaks = [];
    this.previous = undefined;
    this.sequence = 0;
  }
  begin(timestamp: number) {
    this.start = this.mark = performance.now();
    this.phases = Object.create(null);
    const frame = this.previous === undefined ? 0 : timestamp - this.previous;
    this.previous = Number.isFinite(timestamp) ? timestamp : undefined;
    return validFrameInterval(frame) ? frame : 0;
  }
  phase(name: string) {
    const next = performance.now();
    this.phases[name] = (this.phases[name] ?? 0) + next - this.mark;
    this.mark = next;
  }
  end(frame: number, programs = 0) {
    const sample = { frame, cpu: performance.now() - this.start, phases: this.phases };
    if (this.capture.active) this.capture.sample({ at: this.start, ...sample, programs });
    if (!validFrameInterval(frame)) return;
    this.samples.push(sample);
    this.sequence++;
    this.peaks.push({ ...sample, sequence: this.sequence, programs });
    this.peaks.sort((a, b) => Math.max(b.frame, b.cpu) - Math.max(a.frame, a.cpu));
    this.peaks.length = Math.min(8, this.peaks.length);
    if (this.samples.length > 180) this.samples.shift();
  }
  inspect() {
    const samples = this.samples,
      n = Math.max(1, samples.length),
      mean = (key: 'frame' | 'cpu') => samples.reduce((s, v) => s + v[key], 0) / n;
    const frames = samples.map(s => s.frame).sort((a, b) => a - b),
      phases: Record<string, number> = Object.create(null);
    for (const s of samples)
      for (const [key, value] of Object.entries(s.phases)) phases[key] = (phases[key] ?? 0) + value / n;
    return {
      samples: samples.length,
      frameMs: mean('frame'),
      fps: samples.length ? 1000 / mean('frame') : 0,
      cpuMs: mean('cpu'),
      p95Ms: frames[Math.ceil(frames.length * 0.95) - 1] ?? 0,
      phases,
      measuredFrames: this.sequence,
      peaks: this.peaks,
    };
  }
}
