/** OcgCore.AnimationLpChange, DOTween's default OutQuad; source canvas units. */
export const lpChangeDuration = 2.3;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const outQuad = (v: number) => 1 - (1 - clamp(v)) ** 2;
export const displayLifePoints = (value: number) => Math.trunc(Math.max(0, Math.min(99_999_999, value)));
export function lifePointPose(time: number, side: number, width: number, from: number, to: number) {
  const x = side === 0 ? -(width / 2 - 325) : width / 2 - 225;
  const slide = outQuad((time - 0.7) / 0.2),
    fade = outQuad((time - 0.9) / 0.2);
  const count = outQuad((time - 1.1) / 1.2);
  const rise = outQuad((time - 1.1) / 0.2),
    fall = outQuad((time - 2.1) / 0.2);
  const tint = outQuad((time - 1.1) / 0.1) * (1 - fall);
  return {
    x: x * slide,
    y: (side === 0 ? -400 : 400) + (side === 0 ? -90 : 50) * fade,
    scale: outQuad(time / 0.1),
    fontSize: Math.trunc(120 - 80 * slide),
    alpha: 1 - fade,
    popupVisible: time < 1.1,
    countStarted: time >= 1.1,
    life: displayLifePoints(from + (displayLifePoints(to) - from) * count),
    lpScale: 1 + 0.3 * rise * (1 - fall),
    tint,
    frameAlpha:
      side === 0 && to < from ? (time < 0.25 ? outQuad(time / 0.25) : 1 - clamp((time - 0.25) / 0.25) ** 2) : 0,
  };
}
