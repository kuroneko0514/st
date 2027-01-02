/**
 * Built-in DIY card packs shipped directly with the extension/app so selected
 * classic DIY cards (such as 奥利哈刚天神荡) work out of the box without manual .ypk import.
 */

import bundle from '../../../assets/diy/builtin-packs.json' with { type: 'json' };
import type { DiyPackRecord } from './DiyCardStore';
import type { DiyArtMode } from './YpkParser';

const BUILTIN_ART_URLS: Readonly<Record<number, () => string>> = {
  99900777: () => String(new URL('../../../assets/diy/art/99900777.webp', import.meta.url)),
};

interface RawBuiltinPack {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly sha256: string;
  readonly builtin?: boolean;
  readonly enabled?: boolean;
  readonly importedAt?: number;
  readonly cards: DiyPackRecord['cards'];
  readonly scripts: DiyPackRecord['scripts'];
  readonly setNames: DiyPackRecord['setNames'];
  readonly counters?: Record<string, string>;
  readonly systemStrings?: Record<string, string>;
  readonly artMeta?: Record<string, { mode: DiyArtMode; mime: string }>;
  readonly warnings?: readonly string[];
}

function toNumericRecord<T>(input?: Record<string, T>): Record<number, T> {
  const out: Record<number, T> = {};
  if (!input) return out;
  for (const [k, v] of Object.entries(input)) {
    const n = Number(k);
    if (Number.isInteger(n)) out[n] = v;
  }
  return out;
}

const builtinPacks: readonly DiyPackRecord[] = ((bundle.packs ?? []) as readonly RawBuiltinPack[]).map(pack => ({
  id: pack.id,
  name: pack.name,
  fileName: pack.fileName,
  sha256: pack.sha256,
  builtin: true,
  enabled: pack.enabled !== false,
  importedAt: pack.importedAt ?? 1,
  cards: pack.cards,
  scripts: pack.scripts,
  setNames: pack.setNames,
  counters: toNumericRecord(pack.counters),
  systemStrings: toNumericRecord(pack.systemStrings),
  artMeta: toNumericRecord(pack.artMeta),
  warnings: pack.warnings ?? [],
}));

export const BUILTIN_DIY_PACK_IDS: ReadonlySet<string> = new Set(builtinPacks.map(p => p.id));

export function getBuiltinDiyPacks(): readonly DiyPackRecord[] {
  return builtinPacks;
}

export function builtinDiyArtUrl(code: number): string | undefined {
  const resolver = BUILTIN_ART_URLS[code];
  return resolver ? resolver() : undefined;
}
