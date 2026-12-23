import { gsap } from 'gsap';

/** DuelButton.Start/Show/Hide: center scale, 0.1s, DOTween default OutQuad. */
export function sourceDuelButtonMotion(isCurrent: (el: HTMLElement) => boolean) {
  const initialized = new WeakSet<HTMLElement>();
  const active = new Map<HTMLElement, { tween: gsap.core.Tween; done: () => void }>();
  let disposed = false;
  const block = (el: HTMLButtonElement) => {
    el.disabled = true;
    el.style.pointerEvents = 'none';
    el.setAttribute('aria-hidden', 'true');
  };
  const cancel = (element: Element) => {
    const el = element as HTMLElement;
    active.get(el)?.tween.kill();
    active.delete(el);
  };
  const animate = (element: Element, done: () => void, enter: boolean) => {
    const el = element as HTMLButtonElement;
    cancel(el);
    if (disposed || !isCurrent(el)) {
      block(el);
      gsap.set(el, { scale: 0 });
      done(); // ClearButtons destroys immediately when the response is cleared.
      return;
    }
    if (enter) {
      if (!initialized.has(el)) {
        gsap.set(el, { x: 0, y: 0, xPercent: -50, yPercent: -50, scale: 0, transformOrigin: '50% 50%' });
        initialized.add(el);
      }
      el.disabled = false;
      el.style.pointerEvents = 'auto';
      el.removeAttribute('aria-hidden');
    } else block(el);
    const tween = gsap.to(el, {
      scale: enter ? 1 : 0, duration: 0.1, ease: 'power1.out',
      onComplete: () => {
        if (active.get(el)?.tween !== tween) return;
        active.delete(el);
        done();
      },
    });
    active.set(el, { tween, done });
  };
  const clear = () => {
    for (const [el, record] of [...active]) {
      cancel(el);
      block(el as HTMLButtonElement);
      gsap.set(el, { scale: 0 });
      record.done();
    }
  };
  return {
    enter: (el: Element, done: () => void) => animate(el, done, true),
    leave: (el: Element, done: () => void) => animate(el, done, false),
    cancel, clear,
    dispose: () => { disposed = true; clear(); },
  };
}
