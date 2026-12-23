import type { NativeCard, NativeState } from './NativeDuelClient';
import type { Card } from '../deck/DeckEditorModel';

/** GCS_GetOverlays: controller + host location + host sequence, then material index.
 * The fourth GPS byte is an index here, not a battle position. */
export function nativeOverlayCards(
  state: NativeState | null,
  zone: { controller: number; location: number; sequence?: number },
  catalog: ReadonlyMap<number, Card>,
): NativeCard[] {
  const host = state?.cards.find(c => c.controller === zone.controller && c.location === 4 && c.sequence === zone.sequence);
  if (zone.location !== 128 || !host) return [];
  return (host.overlays ?? []).map((code, index) => {
    const data = code ? catalog.get(code) : undefined;
    return { code, controller: host.controller, location: host.location | 128, sequence: host.sequence, position: index,
      name: data?.name ?? (code ? `#${code}` : '未公开卡片'), description: data?.desc,
      type: data?.type, level: (data?.level ?? 0) & 255, attack: data?.atk, defense: data?.def };
  });
}
