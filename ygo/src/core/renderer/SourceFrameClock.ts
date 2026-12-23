/** Unity 6000.0.24f1: ProjectSettings/TimeManager.asset Maximum Allowed Timestep. */
export const sourceMaximumDeltaTime = Math.fround(0.33333334);
/** Time.deltaTime is scaled and capped; Time.unscaledDeltaTime remains wall time. */
export const sourceFrameDelta = (unscaledSeconds: number, timeScale: number) =>
  isPositiveTimeScale(unscaledSeconds) && isPositiveTimeScale(timeScale)
    ? Math.min(unscaledSeconds * timeScale, sourceMaximumDeltaTime) : 0;

export function isPositiveTimeScale(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** OcgCoreUI.OnAcc + DuelBGManager.SetBgTimeScale: cap Unity's combined
 * Time.timeScale first, then cancel acceleration on descendant Animators/particles. */
export function sourceDuelFrame(unscaledSeconds: number, timeScale: number, speed: number) {
  if (!isPositiveTimeScale(speed)) throw new RangeError('Duel speed must be finite and greater than zero');
  if (!isPositiveTimeScale(unscaledSeconds) || !isPositiveTimeScale(timeScale)) return { delta: 0, backgroundDelta: 0 };
  const combined = Math.min(unscaledSeconds * (timeScale * speed), sourceMaximumDeltaTime);
  // Fractional speeds must also bound the clock that cancels duel acceleration.
  const delta = speed < 1 ? Math.min(combined, sourceMaximumDeltaTime * speed) : combined;
  return { delta, backgroundDelta: Math.min(delta / speed, sourceMaximumDeltaTime) };
}
