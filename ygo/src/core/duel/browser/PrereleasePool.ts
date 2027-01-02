import pack from '../../../../assets/prerelease/cards.json' with { type: 'json' };
import effects from '../../../../assets/prerelease/scripts.json' with { type: 'json' };
import baseRules from '../../../../assets/prerelease/base-rule-codes.json' with { type: 'json' };
import stringsPack from '../../../../assets/prerelease/strings.json' with { type: 'json' };

const encoder = new TextEncoder();
const digest = async (bytes: Uint8Array<ArrayBuffer>) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  n => n.toString(16).padStart(2, '0')).join('');
function concatenate(parts: Uint8Array[]) {
  const joined = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) { joined.set(part, at); at += part.length; }
  return joined;
}

/** Add the bundled cards after the base resources have passed their own hashes. */
export async function withPrereleasePool(assets: any) {
  if (assets.data.manifest.prerelease?.sha256 === pack.package_sha256&&assets.data.manifest.prerelease?.compatibility===baseRules.compatibility) return assets;
  const added = pack.cards.filter(card => !assets.data.indices.has(card.id));
  // These reviewed cards share a rules name but own distinct effect scripts.
  // The pinned core loads alias's script; its separate rule_code keeps the
  // original rules name without replacing Marine Dolphin/White's effects.
  const baseCards = new Uint8Array(assets.data.cards);
  if (baseCards.length % 80) throw Error('基础卡库记录长度不正确');
  const baseView = new DataView(baseCards.buffer);
  for(const [code,name] of Object.entries(baseRules.rule_codes)){
    const at=assets.data.indices.get(Number(code));
    if(at!==undefined&&baseView.getUint32(at+4,true)===name){baseView.setUint32(at+4,0,true);baseView.setUint32(at+76,name,true);}
  }
  const records: Uint8Array[] = [baseCards], scripts: Uint8Array[] = [assets.data.scripts];
  const scriptIndex = { ...assets.data.manifest.scripts };
  const indices = new Map<number, number>(assets.data.indices);
  const texts = {
    ...assets.texts,
    system: { ...(assets.texts?.system ?? {}), ...(stringsPack?.system ?? {}) },
    cards: { ...assets.texts.cards },
  };
  // Preserve the original JSON tokens: parsing/stringifying the base rows in
  // JavaScript would round 64-bit setcodes before .NET reads them.
  const botRows: string[] = [];
  let offset = assets.data.scripts.length;
  for (const card of added) {
    const record = new Uint8Array(80), view = new DataView(record.buffer);
    const ruleCode = (pack.rule_codes as Record<string, number>)[String(card.id)] ?? 0;
    view.setUint32(0, card.id, true);
    view.setUint32(4, ruleCode ? 0 : card.alias, true);
    const words: number[] = [];
    for (let setcode = BigInt(card.setcode); setcode; setcode >>= 16n)
      if (setcode & 65535n) words.push(Number(setcode & 65535n));
    words.forEach((word, i) => view.setUint16(8 + 2*i, word, true));
    [card.type, card.level & 255, card.attribute, card.race].forEach((value, i) => view.setUint32(40 + 4*i, value, true));
    view.setInt32(56, card.atk, true);
    view.setInt32(60, card.type & 0x4000000 ? 0 : card.def, true);
    view.setUint32(64, card.level >>> 24, true);
    view.setUint32(68, (card.level >>> 16) & 255, true);
    view.setUint32(72, card.type & 0x4000000 ? card.def : 0, true);
    view.setUint32(76, ruleCode, true);
    indices.set(card.id, assets.data.cards.length + (records.length - 1)*80);
    records.push(record);
    const name = `script/c${card.id}.lua`, effect = (effects as Record<string, { source: string; sha256: string }>)[name];
    if (effect) {
      // The new IDs own their script. Never replace an existing base script.
      if (scriptIndex[name] && scriptIndex[name][2] !== effect.sha256) throw Error(`先行卡脚本与基础资源冲突：${card.id}`);
      const bytes = encoder.encode(effect.source);
      if (await digest(bytes) !== effect.sha256) throw Error(`先行卡脚本校验失败：${card.id}`);
      if (!scriptIndex[name]) {
        scriptIndex[name] = [offset, bytes.length, effect.sha256];
        scripts.push(bytes); offset += bytes.length;
      }
    }
    texts.cards[card.id] = { name: card.name, description: card.desc,
      strings: Array.from({ length: 16 }, (_, i) => (card as unknown as Record<string, string>)[`str${i+1}`] ?? '') };
    botRows.push(JSON.stringify([card.id, card.ot, card.alias, '__SETCODE__', card.type, card.atk, card.def,
      card.level, card.race, card.attribute, card.name, card.desc]).replace('"__SETCODE__"', card.setcode));
  }
  const cards = concatenate(records), scriptBytes = concatenate(scripts);
  const manifest = { ...assets.data.manifest, cardCount: indices.size, scripts: scriptIndex,
    scriptsBytes: scriptBytes.length, cardsSha256: await digest(cards), scriptsSha256: await digest(scriptBytes),
    prerelease: { version: pack.version, sha256: pack.package_sha256, addedIds: [...new Set([...(assets.data.manifest.prerelease?.addedIds??[]),...added.map(card => card.id)])],compatibility:baseRules.compatibility,
      ruleCodes: {...pack.rule_codes,...baseRules.rule_codes}, baseCardsSha256: assets.data.manifest.cardsSha256,
      baseScriptsSha256: assets.data.manifest.scriptsSha256 } };
  let cardsJson = assets.cardsJson;
  if (typeof assets.cardsJson === 'string') {
    const baseJson = assets.cardsJson.trim();
    if (!baseJson.startsWith('[') || !baseJson.endsWith(']')) throw Error('卡库 JSON 格式不正确');
    cardsJson = botRows.length ? baseJson.slice(0, -1) + (/^\[\s*\]$/.test(baseJson) ? '' : ',') + botRows.join(',') + ']' : assets.cardsJson;
  }
  return { ...assets, data: { ...assets.data, cards, scripts: scriptBytes, indices, manifest }, texts, ...(cardsJson !== undefined ? { cardsJson } : {}) };
}
