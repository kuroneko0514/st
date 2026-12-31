import { assetURL } from "../resources/ResourceConfig";
import { visibleCard, type NativeCard } from './NativeDuelClient';
import { hasDisplayGrant } from './SourceCardReference';
import type { Card } from '../deck/DeckEditorModel';
import rawLayout from '../../../assets/card-expand/layout.json' with { type: 'json' };

export const cardExpandLayout = rawLayout;
export type SourceExpandGamepad = keyof typeof rawLayout.icons;
export interface SourceExpandPose { scale: number; y: number; z: number; rx: number; ry: number; rz: number }
export type SourceExpandAction = 'zoom' | 'cancel' | 'background';
export const expandURL = (file: string) => assetURL('card-expand/') + file;
/** CardExpand.Show(Card) reads current HasType; CardRawImageHandler renders by unchanged Id. */
export function sourceCardExpand(card: NativeCard, origin?: Card, rushStyle = false, viewer?: number, knownCode?: number) {
  // Existing callers pass projected cards (including explicitly revealed cards).
  // Raw snapshots require the viewer. Unknown cards must ignore stale catalog data.
  const virtual = card.location === 0 || !!(card.location & 0x800);
  // A copied hand preview can retain the field's default pose (1) after a
  // seat change. Only the core's EFFECT_PUBLIC pose (5) proves a raw hand public.
  const rawVisible = viewer === undefined || (card.location === 2 && card.controller !== viewer
    ? card.position === 5 : visibleCard(card, viewer));
  const known = !!card.code && (virtual || rawVisible
    || knownCode === card.code || hasDisplayGrant(card, viewer));
  const code = known ? card.code : 0;
  const pendulum = known && !!((card.type ?? origin?.type ?? 0) & 0x1000000);
  const rush = rushStyle || code >= 120000000 && code < 130000000;
  return { code, name: known ? card.name || origin?.name || '' : '', pendulum, rush,
    zoomScale: rush ? pendulum ? 3.15 : 2.5 : pendulum ? 3.3 : 2.82,
    zoomY: rush ? pendulum ? -320 : -150 : pendulum ? -213 : -103 };
}
/** NeedResponse/Hide/Zoom share the shifting lock; BG bypasses the expanded cancel layer. */
export function sourceExpandAction(expanded: boolean, shifting: boolean, action: SourceExpandAction) {
  if (shifting) return null;
  return action === 'background' || action === 'cancel' && !expanded ? 'close' : expanded ? 'out' : 'in';
}
// Main.unity: Camera_UI perspective FOV 30, height-matched Canvas, Popup localZ -5.
export function sourceExpandPerspective(unit = 1) {
  return rawLayout.reference[1] * unit / (2 * Math.tan(rawLayout.projection.fieldOfView * Math.PI / 360));
}
/** Unity Euler order Z-X-Y, converted from Y-up/Z-forward to CSS Y-down/Z-toward-viewer. */
export function sourceExpandTransform(pose: SourceExpandPose, unit = 1) {
  const z = -(pose.z + rawLayout.projection.popupZ) * unit;
  return `translate(-50%, -50%) translate3d(0px, ${-pose.y * unit}px, ${z}px) rotateY(${-pose.ry}deg) rotateX(${pose.rx}deg) rotateZ(${-pose.rz}deg) scale(${pose.scale}, ${pose.scale})`;
}
/** CardExpand.cs. DOTweenSettings.defaultEaseType=6 is OutQuad for unqualified tweens. */
export const sourceExpandMotion = {
  show: { fade: 0.1, scale: 0.25, rotation: 0.35, fromScale: 1.3, toScale: 1.5, rotationFrom: [8, 12, 2], ease: 'power3.out' },
  hide: { background: 0.21, fadeDelay: 0.05, fade: 0.15, transform: 0.2, toScale: 1.05, rotationTo: [-10, -16, -3], ease: 'power2.in' },
  zoom: { transform: 0.2, tilt: 0.15, restore: 0.2, rotation: [4, 6, 1], ease: 'power2.out' },
  defaultEase: 'power1.out',
} as const;
