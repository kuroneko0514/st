import shaderIndex from '../../../assets/data/source_grave_shader_index.json' with { type: 'json' };

export type GraveShaderPackId =
  | 'grave'
  | 'grave_hint'
  | 'grave_activation'
  | 'grave_aux'
  | 'grave_idle'
  | 'card'
  | 'presentation'
  | 'grave_effects'
  | 'interaction'
  | 'pile_hint'
  | 'confirmation'
  | 'deck'
  | 'toss'
  | 'chain_spot'
  | 'xyz'
  | 'disquiet'
  | 'attack'
  | 'card_effect'
  | 'phase_banner'
  | 'break_release'
  | 'token'
  | 'xyz_in'
  | 'card_material'
  | 'blue_eyes_final'
  | 'card_status'
  | 'card_finish'
  | 'protector'
  | 'peripheral'
  | 'cinematics_28';

const PACK_LOADERS: Record<GraveShaderPackId, () => Promise<unknown>> = {
  grave: () =>
    import(/* webpackChunkName: "shaders-grave" */ '../../../assets/data/source_grave_shaders.json', {
      with: { type: 'json' },
    }),
  grave_hint: () =>
    import(/* webpackChunkName: "shaders-grave_hint" */ '../../../assets/data/source_grave_hint_shaders.json', {
      with: { type: 'json' },
    }),
  grave_activation: () =>
    import(
      /* webpackChunkName: "shaders-grave_activation" */ '../../../assets/data/source_grave_activation_shaders.json',
      { with: { type: 'json' } }
    ),
  grave_aux: () =>
    import(/* webpackChunkName: "shaders-grave_aux" */ '../../../assets/data/source_grave_aux_shaders.json', {
      with: { type: 'json' },
    }),
  grave_idle: () =>
    import(/* webpackChunkName: "shaders-grave_idle" */ '../../../assets/data/source_grave_idle_shaders.json', {
      with: { type: 'json' },
    }),
  card: () =>
    import(/* webpackChunkName: "shaders-card" */ '../../../assets/data/source_card_shaders.json', {
      with: { type: 'json' },
    }),
  presentation: () =>
    import(/* webpackChunkName: "shaders-presentation" */ '../../../assets/data/source_presentation_shaders.json', {
      with: { type: 'json' },
    }),
  grave_effects: () =>
    import(/* webpackChunkName: "shaders-grave_effects" */ '../../../assets/data/source_grave_effects_shaders.json', {
      with: { type: 'json' },
    }),
  interaction: () =>
    import(/* webpackChunkName: "shaders-interaction" */ '../../../assets/data/source_interaction_shaders.json', {
      with: { type: 'json' },
    }),
  pile_hint: () =>
    import(/* webpackChunkName: "shaders-pile_hint" */ '../../../assets/data/source_pile_hint_shaders.json', {
      with: { type: 'json' },
    }),
  confirmation: () =>
    import(/* webpackChunkName: "shaders-confirmation" */ '../../../assets/data/source_confirmation_shaders.json', {
      with: { type: 'json' },
    }),
  deck: () =>
    import(/* webpackChunkName: "shaders-deck" */ '../../../assets/data/source_deck_shaders.json', {
      with: { type: 'json' },
    }),
  toss: () =>
    import(/* webpackChunkName: "shaders-toss" */ '../../../assets/data/source_toss_shaders.json', {
      with: { type: 'json' },
    }),
  chain_spot: () =>
    import(/* webpackChunkName: "shaders-chain_spot" */ '../../../assets/data/source_chain_spot_shaders.json', {
      with: { type: 'json' },
    }),
  xyz: () =>
    import(/* webpackChunkName: "shaders-xyz" */ '../../../assets/data/source_xyz_shaders.json', {
      with: { type: 'json' },
    }),
  disquiet: () =>
    import(/* webpackChunkName: "shaders-disquiet" */ '../../../assets/data/source_disquiet_shaders.json', {
      with: { type: 'json' },
    }),
  attack: () =>
    import(/* webpackChunkName: "shaders-attack" */ '../../../assets/data/source_attack_shaders.json', {
      with: { type: 'json' },
    }),
  card_effect: () =>
    import(/* webpackChunkName: "shaders-card_effect" */ '../../../assets/data/source_card_effect_shaders.json', {
      with: { type: 'json' },
    }),
  phase_banner: () =>
    import(/* webpackChunkName: "shaders-phase_banner" */ '../../../assets/data/source_phase_banner_shaders.json', {
      with: { type: 'json' },
    }),
  break_release: () =>
    import(/* webpackChunkName: "shaders-break_release" */ '../../../assets/data/source_break_release_shaders.json', {
      with: { type: 'json' },
    }),
  token: () =>
    import(/* webpackChunkName: "shaders-token" */ '../../../assets/data/source_token_shaders.json', {
      with: { type: 'json' },
    }),
  xyz_in: () =>
    import(/* webpackChunkName: "shaders-xyz_in" */ '../../../assets/data/source_xyz_in_shaders.json', {
      with: { type: 'json' },
    }),
  card_material: () =>
    import(/* webpackChunkName: "shaders-card_material" */ '../../../assets/data/source_card_material_shaders.json', {
      with: { type: 'json' },
    }),
  blue_eyes_final: () =>
    import(
      /* webpackChunkName: "shaders-blue_eyes_final" */ '../../../assets/data/source_blue_eyes_final_shaders.json',
      { with: { type: 'json' } }
    ),
  card_status: () =>
    import(/* webpackChunkName: "shaders-card_status" */ '../../../assets/data/source_card_status_shaders.json', {
      with: { type: 'json' },
    }),
  card_finish: () =>
    import(/* webpackChunkName: "shaders-card_finish" */ '../../../assets/data/source_card_finish_shaders.json', {
      with: { type: 'json' },
    }),
  protector: () =>
    import(/* webpackChunkName: "shaders-protector" */ '../../../assets/data/source_protector_shaders.json', {
      with: { type: 'json' },
    }),
  peripheral: () =>
    import(/* webpackChunkName: "shaders-peripheral" */ '../../../assets/data/source_field_peripheral_shaders.json', {
      with: { type: 'json' },
    }),
  cinematics_28: () =>
    import(/* webpackChunkName: "shaders-cinematics_28" */ '../../../assets/data/source_cinematics_28_shaders.json', {
      with: { type: 'json' },
    }),
};

interface ShaderIndexDocument {
  owner: Record<string, string>;
  memberships: Partial<Record<GraveShaderPackId, string[]>>;
}
const INDEX_DOC = shaderIndex as unknown as ShaderIndexDocument;
const INDEX = INDEX_DOC.owner;
const MEMBERSHIP_SETS = new Map<GraveShaderPackId, Set<string>>(
  Object.entries(INDEX_DOC.memberships).map(([k, list]) => [k as GraveShaderPackId, new Set(list ?? [])]),
);
const ALL_PACK_IDS = Object.keys(PACK_LOADERS) as GraveShaderPackId[];
const loadedPacks = new Set<GraveShaderPackId>();
const loadingPacks = new Map<GraveShaderPackId, Promise<void>>();
const loadedPrograms = new Map<string, unknown>();

function isValidPackId(packId: string): packId is GraveShaderPackId {
  return Object.prototype.hasOwnProperty.call(PACK_LOADERS, packId);
}

function loadPack(packId: GraveShaderPackId): Promise<void> {
  if (loadedPacks.has(packId)) return Promise.resolve();
  const inFlight = loadingPacks.get(packId);
  if (inFlight) return inFlight;
  const promise = PACK_LOADERS[packId]()
    .then((mod) => {
      const records = ((mod as { default?: unknown }).default ?? mod) as Record<string, unknown>;
      for (const [key, value] of Object.entries(records)) {
        const owner = INDEX[key];
        if (owner === packId || (owner === undefined && !loadedPrograms.has(key))) {
          loadedPrograms.set(key, value);
        }
      }
      loadedPacks.add(packId);
    })
    .finally(() => {
      loadingPacks.delete(packId);
    });
  loadingPacks.set(packId, promise);
  return promise;
}

export async function ensureGraveShaderPacks(packIds: Iterable<string>): Promise<void> {
  const unique = new Set<GraveShaderPackId>();
  for (const packId of packIds) {
    if (isValidPackId(packId) && !loadedPacks.has(packId)) {
      unique.add(packId);
    }
  }
  if (unique.size === 0) return;
  await Promise.all([...unique].map((packId) => loadPack(packId)));
}

export async function ensureGraveShadersForFormKeys(formKeys: Iterable<string>): Promise<void> {
  const packs = new Set<string>();
  for (const formKey of formKeys) {
    const packId = INDEX[formKey];
    if (packId) packs.add(packId);
  }
  if (packs.size === 0) return;
  await ensureGraveShaderPacks(packs);
}

export async function ensureAllGraveShaders(): Promise<void> {
  await ensureGraveShaderPacks(ALL_PACK_IDS);
}

export function getLoadedGraveProgram<T = unknown>(formKey: string): T | undefined {
  return loadedPrograms.get(formKey) as T | undefined;
}

/** Registers runtime-fetched shader programs (e.g. R2 grave-kits/shaders.json or mates/shaders.json). */
export function registerDynamicGravePrograms(records: Record<string, unknown>): void {
  if (!records || typeof records !== 'object') return;
  for (const [key, value] of Object.entries(records)) {
    const owner = INDEX[key];
    if (owner === undefined || owner === 'peripheral' || !loadedPrograms.has(key)) {
      loadedPrograms.set(key, value);
    }
  }
}

export function isGraveShaderPackLoaded(packId: string): boolean {
  return isValidPackId(packId) && loadedPacks.has(packId);
}

export function hasGraveShaderInPack(packId: GraveShaderPackId, formKey: string): boolean {
  return MEMBERSHIP_SETS.get(packId)?.has(formKey) ?? INDEX[formKey] === packId;
}
