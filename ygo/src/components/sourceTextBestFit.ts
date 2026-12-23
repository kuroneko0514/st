export interface SourceFontFit {
  enabled: boolean;
  minSize: number;
  maxSize: number;
  lineSpacing: number;
}
/** Unity legacy Text best-fit, measured only when content or its source rect changes. */
export function fitSourceText(el: HTMLElement, fit: SourceFontFit, unit: number, wrapped = false): void {
  if (!fit.enabled || !el.clientWidth || !el.clientHeight) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  el.style.lineHeight = String(fit.lineSpacing);
  const fits = (size: number) => {
    el.style.fontSize = `${size * unit}px`;
    const text = range.getBoundingClientRect(),
      box = el.getBoundingClientRect();
    return (
      el.scrollWidth <= el.clientWidth &&
      el.scrollHeight <= el.clientHeight &&
      text.width <= box.width + 1 &&
      text.height <= box.height + 1
    );
  };
  // Wrapped line breaks (including trailing spaces) need not fit monotonically.
  if (wrapped) {
    for (let size = fit.maxSize; size >= fit.minSize; size--) if (fits(size)) return;
    el.style.fontSize = `${fit.minSize * unit}px`;
    return;
  }
  let low = fit.minSize,
    high = fit.maxSize,
    best = low;
  while (low <= high) {
    const size = Math.floor((low + high) / 2);
    if (fits(size)) {
      best = size;
      low = size + 1;
    } else high = size - 1;
  }
  el.style.fontSize = `${best * unit}px`;
}
