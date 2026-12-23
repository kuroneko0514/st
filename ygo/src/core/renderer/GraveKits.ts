import catalog from '../../../assets/grave-kits/catalog.json' with { type: 'json' };
/** Original Items.asset IDs, near/far paths and zh-CN item names. */
export const GRAVE_KITS = catalog;
export type GraveKitId = (typeof GRAVE_KITS)[number]['id'];
export const DEFAULT_GRAVE_KIT: GraveKitId = GRAVE_KITS[0].id;
