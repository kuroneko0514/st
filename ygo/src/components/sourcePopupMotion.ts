import { gsap } from 'gsap';
import layout from '../../assets/duel-ui/layout.json';
import { fieldSoundPlayer } from '../core/audio/FieldSoundPlayer';
/** PopupDuel.Show/Hide: prefab timing, OutQuad; null shadow never dims the field. */
export function sourcePopupMotion() {
  const active = new Set<Element>();
  const animate = (element: Element, done: () => void, enter: boolean) => {
    const el = element as HTMLElement,
      panel = el.querySelector('[data-source-panel]') ?? el.querySelector('section');
    if (!panel) {
      done();
      return;
    }
    active.add(el);
    active.add(panel);
    const kind = (el.dataset.sourcePopup ?? 'PopupDuelSelectCard') as keyof typeof layout.popup,
      contract = layout.popup[kind] ?? layout.popup.PopupDuelSelectCard,
      shadowAlpha = contract.hasShadow ? 0.8 : 0;
    const distance =
      (panel as HTMLElement).getBoundingClientRect().height +
      (540 + contract.showY + 65) * Math.min(el.clientWidth / 1920, el.clientHeight / 1080);
    const fromY = enter ? distance : Number(gsap.getProperty(panel, 'y'));
    gsap.killTweensOf([panel, el]);
    const timeline = gsap.timeline({
      onComplete: () => {
        active.delete(el);
        active.delete(panel);
        if (enter && !el.inert && !el.classList.contains('source-popup-hidden'))
          el.querySelector<HTMLButtonElement>('.source-effect-choice')?.focus({ preventScroll: true });
        done();
      },
    });
    timeline.fromTo(
      panel,
      { y: fromY },
      { y: enter ? 0 : distance, duration: contract.transitionTime, ease: 'power1.out' },
      0,
    );
    timeline.fromTo(
      el,
      { backgroundColor: `rgba(0,0,0,${enter ? 0 : shadowAlpha})` },
      {
        backgroundColor: `rgba(0,0,0,${enter ? shadowAlpha : 0})`,
        duration: contract.transitionTime,
        ease: 'power1.out',
      },
      0,
    );
    void fieldSoundPlayer.playSound(enter ? 'SE_MENU_SLIDE_03' : 'SE_MENU_SLIDE_04');
  };
  return {
    fieldView: (el: Element, hidden: boolean) => {
      const panel = el.querySelector('[data-source-panel]') ?? el.querySelector('section');
      if (!panel) return;
      const contract =
        layout.popup[(el.getAttribute('data-source-popup') ?? 'PopupDuelSelectCard') as keyof typeof layout.popup]
        ?? layout.popup.PopupDuelSelectCard;
      const distance =
        el.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + Number(gsap.getProperty(panel, 'y'));
      gsap.killTweensOf(panel);
      active.add(panel);
      gsap.to(panel, {
        y: hidden ? distance : 0,
        duration: contract.transitionTime,
        ease: 'power1.out',
        onComplete: () => active.delete(panel),
      });
      void fieldSoundPlayer.playSound(hidden ? 'SE_MENU_SLIDE_04' : 'SE_MENU_SLIDE_03');
    },
    enter: (el: Element, done: () => void) => animate(el, done, true),
    leave: (el: Element, done: () => void) => animate(el, done, false),
    dispose: () => {
      for (const el of active) gsap.killTweensOf(el);
      active.clear();
    },
  };
}
