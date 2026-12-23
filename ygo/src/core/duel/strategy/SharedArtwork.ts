import identities from './artwork-identities.json' with { type: 'json' };

/** Verified print identities, not arbitrary rule-name aliases (Fusion Substitute,
 * for example, must retain its own effect). Generated from the local card DB. */
const codes: Readonly<Record<string, number>> = identities;
export const artworkCode = (code: number): number => codes[code] ?? code;
export const artworkDescription = (description: number): number => {
  if (description < 0) return description;
  const code = Math.floor(description / 16);
  return artworkCode(code) * 16 + description % 16;
};
export function artworkDeck<T extends { main: readonly number[]; extra: readonly number[] }>(deck: T): T {
  return { ...deck, main: deck.main.map(artworkCode), extra: deck.extra.map(artworkCode) };
}

/** A strategy-only projection. Native values, candidate order, physical slots,
 * Sets and source objects are preserved; printed IDs stay in the core/replay. */
export function artworkView<T>(value: T): T {
  if (Array.isArray(value)) return value.map(artworkView) as T;
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
    typeof item === 'number' && ['code', 'card'].includes(key) ? artworkCode(item) :
    typeof item === 'number' && ['description', 'descriptionId'].includes(key) ? artworkDescription(item) :
    key === 'overlays' && Array.isArray(item) ? item.map(x => typeof x === 'number' ? artworkCode(x) : artworkView(x)) :
    artworkView(item),
  ])) as T;
}

type Message = { opcode: number; raw: string };
const projected = new WeakMap<Message, Message>();
export function artworkMessages<T extends Message>(messages: readonly T[]): T[] {
  return messages.map(message => {
    const cached = projected.get(message);
    if (cached) return cached as T;
    const bytes = Uint8Array.from(message.raw.match(/../g) ?? [], x => parseInt(x, 16));
    const view = new DataView(bytes.buffer);
    let changed = false;
    const convert = (offset: number, description = false) => {
      if (offset + 4 > bytes.length) return;
      const original = view.getUint32(offset, true);
      const next = description ? artworkDescription(original) :
        (artworkCode(original & 0x7fffffff) | (original & 0x80000000)) >>> 0;
      if (next !== original) { view.setUint32(offset, next, true); changed = true; }
    };
    if ([50, 53, 54, 60, 62, 64, 70].includes(message.opcode)) convert(1);
    if (message.opcode === 70) convert(12, true);
    // HINT_EFFECT / HINT_CARD carry card IDs; selection hint numbers do not.
    if (message.opcode === 2 && [2, 10].includes(bytes[1])) convert(3);
    if (message.opcode === 90) for (let i = 0; i < (bytes[2] ?? 0); i++) convert(3 + i * 4);
    if (message.opcode === 31 && bytes.length === 4 + bytes[3] * 7)
      for (let i = 0; i < bytes[3]; i++) convert(4 + i * 7);
    if (message.opcode === 160 && bytes[5] === 6) convert(6, true);
    const result = changed ? { ...message, raw: Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('') } : message;
    projected.set(message, result); projected.set(result, result);
    return result as T;
  });
}
