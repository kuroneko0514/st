/** Branches from TimelineHelper, DuelBGManager.ShowChainStack/Resolve and CutinViewer. */
export type SummonKind = 'fusion' | 'synchro' | 'xyz' | 'link' | 'ritual';
export function materialKind(type: number, reason: number): SummonKind | undefined {
  for (const [kind, mask, why] of [
    ['fusion', 0x40, 0x40000],
    ['synchro', 0x2000, 0x80000],
    ['xyz', 0x800000, 0x200000],
    ['link', 0x4000000, 0x10000000],
    ['ritual', 0x80, 0x100000],
  ] as const)
    if (type & mask && reason & why) return kind;
}
export function materialPlan(kind: SummonKind, count: number, linkCount = 1, resolvingCode = 0) {
  if (!Number.isSafeInteger(count) || count < 0) throw Error('Invalid source material count');
  if (kind === 'link' && !Number.isSafeInteger(linkCount)) throw Error('Invalid source link count');
  const family = { fusion: 'Fusion', synchro: 'Synchro', xyz: 'XYZ', link: 'Link', ritual: 'Ritual' }[kind];
  const maximum = ['fusion', 'link'].includes(kind) ? 8 : 6;
  const special = kind === 'fusion' ? resolvingCode === 48130397 ? '07445'
    : resolvingCode === 74063035 ? '03432' : resolvingCode === 74063034 ? '12852' : '' : '';
  const unit = count > 0 ? 'Summon' + family + special + 'ShowUnitCard0' + Math.min(count, maximum) : undefined;
  const main =
    kind === 'fusion'
      ? count > 5
        ? 'FusionNum'
        : `SummonFusion0${Math.max(1, count)}_01`
      : kind === 'synchro'
        ? `SummonSynchro0${count ? 1 : 2}`
        : kind === 'xyz'
          ? `SummonXYZ0${Math.min(count, 3)}_01`
          : kind === 'link'
            ? `SummonLink0${Math.min(Math.max(linkCount, 1), 3)}_01`
            : `SummonRitual0${count ? 1 : 2}`;
  return { main, unit, maximum };
}
export function chainPlan(total: number, resolve?: number) {
  if (!Number.isSafeInteger(total) || total < 0) throw Error('Invalid source chain count');
  if (total < 2) return undefined;
  const count = resolve ?? total;
  if (!Number.isSafeInteger(count) || count < 1 || count > total) throw Error('Invalid source chain index');
  return {
    name: resolve === undefined ? `DuelChainStack0${total < 3 ? 1 : 2}` : `DuelChainResolve0${Math.min(count, 3)}`,
    count,
    layers: Math.min(count, resolve === undefined ? 4 : 3),
    start: resolve !== undefined && count > 1 && count !== total ? 0.83 : 0,
  };
}
export function cutinBackground(attribute: number) {
  const suffix =
    attribute & 32
      ? 'dak'
      : attribute & 16
        ? 'lit'
        : attribute & 1
          ? 'eah'
          : attribute & 2
            ? 'wtr'
            : attribute & 4
              ? 'fie'
              : attribute & 8
                ? 'wid'
                : 'dve';
  return 'SummonMonster_Bg' + suffix + '_S2';
}
