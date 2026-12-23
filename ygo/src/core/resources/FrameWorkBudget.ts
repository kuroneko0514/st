/** Yield to a new browser task, rather than chaining resolved-Promise microtasks. */
export function yieldBrowserTask(): Promise<void> {
  const scheduler = (globalThis as typeof globalThis & { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return scheduler?.yield ? scheduler.yield() : new Promise(resolve => setTimeout(resolve, 0));
}

/** Shared soft CPU budget for cooperative asset preparation. A single operation
 * remains atomic; cancellation is checked again after returning from a yield. */
export class FrameWorkBudget {
  private deadline: number;
  constructor(readonly milliseconds = 2, private now = () => performance.now(), private yieldTask = yieldBrowserTask) {
    if (!Number.isFinite(milliseconds) || milliseconds < 0) this.milliseconds = 2;
    this.deadline = now() + this.milliseconds;
  }
  checkpoint(signal?: AbortSignal): Promise<void> | undefined {
    const check = () => { if (signal?.aborted) throw signal.reason ?? new DOMException('Cancelled', 'AbortError'); };
    check();
    if (this.now() < this.deadline) return;
    return this.yieldTask().then(() => { check(); this.deadline = this.now() + this.milliseconds; });
  }
}
