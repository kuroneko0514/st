// 决斗都市 - MVU Zod Schema（全中文字段）
let registerMvuSchema;
try {
  ({ registerMvuSchema } = await import(
    'https://testingcf.jsdelivr.net/gh/StageDog/tavern_resource/dist/util/mvu_zod.js'
  ));
} catch (_err) {
  ({ registerMvuSchema } = await import(
    'https://cdn.jsdelivr.net/gh/StageDog/tavern_resource/dist/util/mvu_zod.js'
  ));
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toNonNegInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

function toAffinity(value, fallback = 50) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function toText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value);
}

const 角色条目Schema = z.preprocess(
  raw => {
    if (!isPlainObject(raw)) return {};
    return {
      卡组: toText(raw.卡组, ''),
      好感度: toAffinity(raw.好感度, 50),
      胜场: toNonNegInt(raw.胜场, 0),
      败场: toNonNegInt(raw.败场, 0),
    };
  },
  z.object({
    卡组: z.string().prefault(''),
    好感度: z.coerce.number().transform(v => toAffinity(v, 50)).prefault(50),
    胜场: z.coerce.number().transform(v => toNonNegInt(v, 0)).prefault(0),
    败场: z.coerce.number().transform(v => toNonNegInt(v, 0)).prefault(0),
  })
);

function normalizeRoot(raw) {
  if (!isPlainObject(raw)) return {};
  const worldRaw = isPlainObject(raw.世界) ? raw.世界 : {};
  const playerRaw = isPlainObject(raw.玩家) ? raw.玩家 : {};
  const charsRaw = isPlainObject(raw.角色) ? raw.角色 : {};

  const 角色 = {};
  for (const [k, v] of Object.entries(charsRaw)) {
    const key = String(k || '').trim();
    if (!key || !isPlainObject(v)) continue;
    角色[key] = {
      卡组: toText(v.卡组, ''),
      好感度: toAffinity(v.好感度, 50),
      胜场: toNonNegInt(v.胜场, 0),
      败场: toNonNegInt(v.败场, 0),
    };
  }

  return {
    世界: {
      时间: toText(worldRaw.时间, '第1天 下午'),
      地点: toText(worldRaw.地点, '决斗港 · 中央广场'),
      事件: toText(worldRaw.事件, ''),
    },
    玩家: {
      姓名: toText(playerRaw.姓名, ''),
      身份: toText(playerRaw.身份, ''),
      卡组: toText(playerRaw.卡组, ''),
      胜场: toNonNegInt(playerRaw.胜场, 0),
      败场: toNonNegInt(playerRaw.败场, 0),
    },
    角色,
  };
}

export const Schema = z.preprocess(
  normalizeRoot,
  z.object({
    世界: z
      .object({
        时间: z.string().prefault('第1天 下午'),
        地点: z.string().prefault('决斗港 · 中央广场'),
        事件: z.string().prefault(''),
      })
      .prefault({}),
    玩家: z
      .object({
        姓名: z.string().prefault(''),
        身份: z.string().prefault(''),
        卡组: z.string().prefault(''),
        胜场: z.coerce.number().transform(v => toNonNegInt(v, 0)).prefault(0),
        败场: z.coerce.number().transform(v => toNonNegInt(v, 0)).prefault(0),
      })
      .prefault({}),
    角色: z.record(z.string(), 角色条目Schema).prefault({}),
  })
);

$(() => {
  if (typeof registerMvuSchema === 'function') {
    registerMvuSchema(Schema);
  }
});
