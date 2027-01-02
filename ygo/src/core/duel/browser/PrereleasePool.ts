import pack from '../../../../assets/prerelease/cards.json' with { type: 'json' };
import effects from '../../../../assets/prerelease/scripts.json' with { type: 'json' };
import baseRules from '../../../../assets/prerelease/base-rule-codes.json' with { type: 'json' };
import stringsPack from '../../../../assets/prerelease/strings.json' with { type: 'json' };

/**
 * Runtime Lua compatibility shim appended to `script/utility.lua` for the
 * pinned W-04 `ocgcore.wasm` build.
 *
 * Newer upstream YGOPro scripts (both base `scripts.bin` updates and bundled
 * prerelease cards) rely on `Card.*CardType*` C++ methods, constants, and
 * `Auxiliary` helpers added after the W-04 WASM binary was compiled.
 */
export const CORE_LUA_COMPAT_VERSION = 'w04-lua-compat-v3';

export const CORE_LUA_COMPAT_SCRIPT = `
-- ${CORE_LUA_COMPAT_VERSION}: forward-compatibility shim for pinned W-04 ocgcore.wasm
EFFECT_ADD_CARD_TYPE=EFFECT_ADD_CARD_TYPE or 377
EFFECT_REMOVE_CARD_TYPE=EFFECT_REMOVE_CARD_TYPE or 378
EFFECT_CHANGE_CARD_TYPE=EFFECT_CHANGE_CARD_TYPE or 379
EFFECT_OPPO_SELECT_SPSUMMON_ZONE=EFFECT_OPPO_SELECT_SPSUMMON_ZONE or 380
EFFECT_SYNCHRO_MATERIAL_REQUIRE=EFFECT_SYNCHRO_MATERIAL_REQUIRE or 381
CATEGORY_DECK_SPSUMMON=CATEGORY_DECK_SPSUMMON or 0x800000000

do
	local card_type_temp={}
	local function resolve_card_type_effects(c,val)
		local e_add=c:IsHasEffect(EFFECT_ADD_CARD_TYPE)
		local e_rem=c:IsHasEffect(EFFECT_REMOVE_CARD_TYPE)
		local e_chg=c:IsHasEffect(EFFECT_CHANGE_CARD_TYPE)
		if not e_add and not e_rem and not e_chg then return val end
		local effects={}
		local function collect(code)
			local list={c:IsHasEffect(code)}
			for i=1,#list do
				local eff=list[i]
				if eff then effects[#effects+1]=eff end
			end
		end
		if e_add then collect(EFFECT_ADD_CARD_TYPE) end
		if e_rem then collect(EFFECT_REMOVE_CARD_TYPE) end
		if e_chg then collect(EFFECT_CHANGE_CARD_TYPE) end
		if #effects>1 then
			table.sort(effects,function(a,b) return a:GetFieldID()<b:GetFieldID() end)
		end
		card_type_temp[c]=val
		for i=1,#effects do
			local eff=effects[i]
			local code=eff:GetCode()
			local ev=eff:GetValue()
			if type(ev)=="function" then ev=ev(eff,c) end
			ev=tonumber(ev) or 0
			if code==EFFECT_ADD_CARD_TYPE then
				val=val|ev
			elseif code==EFFECT_REMOVE_CARD_TYPE then
				val=val&(~ev)
			elseif code==EFFECT_CHANGE_CARD_TYPE then
				val=ev
			end
			card_type_temp[c]=val
		end
		card_type_temp[c]=nil
		return val
	end

	if not Card.GetCardType then
		local card_type_mirror_map={
			[EFFECT_ADD_CARD_TYPE]=EFFECT_ADD_TYPE,
			[EFFECT_REMOVE_CARD_TYPE]=EFFECT_REMOVE_TYPE,
			[EFFECT_CHANGE_CARD_TYPE]=EFFECT_CHANGE_TYPE,
		}
		local mirrored_effects=setmetatable({},{__mode="k"})
		local function make_type_mirror(e)
			if not e then return nil end
			local mirror_code=card_type_mirror_map[e:GetCode()]
			if not mirror_code then return nil end
			local m=e:Clone()
			m:SetCode(mirror_code)
			local p1,p2=e:GetProperty()
			m:SetProperty((p1 or 0)&(~EFFECT_FLAG_CLIENT_HINT),p2 or 0)
			mirrored_effects[e]=m
			return m
		end
		local orig_card_register=Card.RegisterEffect
		function Card.RegisterEffect(c,e,...)
			local res=orig_card_register(c,e,...)
			local m=make_type_mirror(e)
			if m then orig_card_register(c,m,...) end
			return res
		end
		local orig_duel_register=Duel.RegisterEffect
		function Duel.RegisterEffect(e,tp)
			local res=orig_duel_register(e,tp)
			local m=make_type_mirror(e)
			if m then orig_duel_register(m,tp) end
			return res
		end
		local orig_effect_reset=Effect.Reset
		function Effect.Reset(e)
			local m=mirrored_effects[e]
			if m then
				mirrored_effects[e]=nil
				orig_effect_reset(m)
			end
			return orig_effect_reset(e)
		end

		function Card.GetCardType(c)
			local cached=card_type_temp[c]
			if cached~=nil then return cached end
			return resolve_card_type_effects(c,c:GetOriginalType())
		end
	end
	if not Card.IsCardType then
		function Card.IsCardType(c,ttype)
			return (c:GetCardType()&ttype)~=0
		end
	end
	if not Card.IsAllCardTypes then
		function Card.IsAllCardTypes(c,ttype)
			return (c:GetCardType()&ttype)==ttype
		end
	end
	if not Card.GetPreviousCardTypeOnField then
		function Card.GetPreviousCardTypeOnField(c)
			return c:GetPreviousTypeOnField()
		end
	end
	if not Card.IsPreviousCardTypeOnField then
		function Card.IsPreviousCardTypeOnField(c,ttype)
			return (c:GetPreviousCardTypeOnField()&ttype)~=0
		end
	end
	if not Card.IsController then
		Card.IsController=Card.IsControler
	end
	if not Card.IsRelatedToChain then
		Card.IsRelatedToChain=Card.IsRelateToChain
	end
end

if not Auxiliary.mzctcheckgroup then
	function Auxiliary.mzctcheckgroup(g,tp,min)
		min=min or 1
		return #g>=min and Duel.GetMZoneCount(tp,g)>0
	end
end

Auxiliary.SynchroRequireState=Auxiliary.SynchroRequireState or {}
if not Auxiliary.SynchroRequireSummonLimit then
	function Auxiliary.SynchroRequireSummonLimit(e,c,sump,sumtype,sumpos,targetp,se)
		return c:IsLocation(LOCATION_EXTRA) and sumtype&SUMMON_TYPE_SYNCHRO~=SUMMON_TYPE_SYNCHRO
	end
end
if not Auxiliary.SynchroRequireTunerLimit then
	function Auxiliary.SynchroRequireTunerLimit(f)
		return function(e,c)
			return c:IsType(TYPE_TUNER) and not f(c)
		end
	end
end
if not Auxiliary.SynchroRequireMaterialLimit then
	function Auxiliary.SynchroRequireMaterialLimit(e,sc)
		local tp=e:GetHandlerPlayer()
		return sc:GetControler()==tp and Auxiliary.SynchroRequireState[tp]==nil
	end
end
if not Auxiliary.SynchroRequireCheck then
	function Auxiliary.SynchroRequireCheck(tp,g)
		local reqs=Auxiliary.SynchroRequireState[tp] or {Duel.IsPlayerAffectedByEffect(tp,EFFECT_SYNCHRO_MATERIAL_REQUIRE)}
		for _,te in ipairs(reqs) do
			if not g or not g:IsExists(te:GetValue(),1,nil) then return false end
		end
		return true
	end
end
if not Auxiliary.RegisterSynchroMaterialRequire then
	function Auxiliary.RegisterSynchroMaterialRequire(c,tp,f,reset)
		local e1=Effect.CreateEffect(c)
		e1:SetType(EFFECT_TYPE_FIELD)
		e1:SetCode(EFFECT_CANNOT_SPECIAL_SUMMON)
		e1:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
		e1:SetTargetRange(1,0)
		e1:SetTarget(Auxiliary.SynchroRequireSummonLimit)
		e1:SetReset(reset)
		Duel.RegisterEffect(e1,tp)
		local e2=Effect.CreateEffect(c)
		e2:SetType(EFFECT_TYPE_FIELD)
		e2:SetCode(EFFECT_CANNOT_BE_SYNCHRO_MATERIAL)
		e2:SetProperty(EFFECT_FLAG_IGNORE_RANGE+EFFECT_FLAG_IGNORE_IMMUNE)
		e2:SetTarget(Auxiliary.SynchroRequireTunerLimit(f))
		e2:SetValue(Auxiliary.SynchroRequireMaterialLimit)
		e2:SetReset(reset)
		Duel.RegisterEffect(e2,tp)
		local e3=Effect.CreateEffect(c)
		e3:SetType(EFFECT_TYPE_FIELD)
		e3:SetCode(EFFECT_SYNCHRO_MATERIAL_REQUIRE)
		e3:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
		e3:SetTargetRange(1,0)
		e3:SetValue(f)
		e3:SetReset(reset)
		Duel.RegisterEffect(e3,tp)
	end
end
`;

const encoder = new TextEncoder();
const CARD_ARTWORK_VERSIONS_OFFSET = 20;
const isAlternativeArtwork = (code: number, alias: number) =>
  alias > 0 && alias < code + CARD_ARTWORK_VERSIONS_OFFSET && code < alias + CARD_ARTWORK_VERSIONS_OFFSET;
const isRulesNameAlias = (code: number, alias: number, type: number, hasOwnScript: boolean) => {
  if (!alias || alias === code) return false;
  if (code === 5405695) return true;
  if (hasOwnScript) return true;
  return (type & 0x4000) === 0 && !isAlternativeArtwork(code, alias);
};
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
  if (assets.data.manifest.prerelease?.sha256 === pack.package_sha256 && assets.data.manifest.prerelease?.compatibility === baseRules.compatibility && assets.data.manifest.prerelease?.luaCompat === CORE_LUA_COMPAT_VERSION) return assets;
  const added = pack.cards.filter(card => !assets.data.indices.has(card.id));
  // These reviewed cards share a rules name but own distinct effect scripts.
  // The pinned core loads alias's script; its separate rule_code keeps the
  // original rules name without replacing Marine Dolphin/White's effects.
  const baseCards = new Uint8Array(assets.data.cards);
  if (baseCards.length % 80) throw Error('基础卡库记录长度不正确');
  const baseView = new DataView(baseCards.buffer);
  const autoRuleCodes: Record<string, number> = { ...pack.rule_codes, ...baseRules.rule_codes };
  // Mirror upstream ygopro/gframe/data_manager.cpp: move non-alternative / own-script
  // rules-name aliases from alias (offset +4) to rule_code (offset +76) automatically
  // so every card keeps its own script while preserving its rules name.
  for (let at = 0; at < baseCards.length; at += 80) {
    const code = baseView.getUint32(at, true);
    const alias = baseView.getUint32(at + 4, true);
    const existingRule = baseView.getUint32(at + 76, true);
    const type = baseView.getUint32(at + 40, true);
    const explicitRule = (baseRules.rule_codes as Record<string, number>)[String(code)] ?? 0;
    const hasOwnScript = Boolean(assets.data.manifest.scripts?.[`script/c${code}.lua`]);
    if (!existingRule && alias && (explicitRule === alias || isRulesNameAlias(code, alias, type, hasOwnScript))) {
      baseView.setUint32(at + 4, 0, true);
      baseView.setUint32(at + 76, alias, true);
      autoRuleCodes[String(code)] = alias;
    }
  }
  // Mirror upstream ygopro/gframe/data_manager.cpp extra_setcode for cards with >4 archetypes
  // (e.g. 55088578 Onomatokage missing 0x13a because SQLite setcode only holds 4x16-bit words).
  for (const [codeStr, setcodes] of Object.entries((baseRules as { extra_setcodes?: Record<string, number[]> }).extra_setcodes ?? {})) {
    const at = assets.data.indices.get(Number(codeStr));
    if (at === undefined) continue;
    for (let i = 0; i < 16; i++) baseView.setUint16(at + 8 + 2 * i, setcodes[i] ?? 0, true);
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
    const ownScriptName = `script/c${card.id}.lua`;
    const hasOwnScript = Boolean((effects as Record<string, unknown>)[ownScriptName] || scriptIndex[ownScriptName]);
    const explicitRule = (pack.rule_codes as Record<string, number>)[String(card.id)] ?? 0;
    const ruleCode = explicitRule || (isRulesNameAlias(card.id, card.alias, card.type, hasOwnScript) ? card.alias : 0);
    if (ruleCode) autoRuleCodes[String(card.id)] = ruleCode;
    const inheritedRuleCode = !ruleCode && card.alias ? (autoRuleCodes[String(card.alias)] ?? 0) : 0;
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
    view.setUint32(76, ruleCode || inheritedRuleCode, true);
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
  const utilityEntry = scriptIndex['script/utility.lua'];
  if (utilityEntry && assets.data.manifest.prerelease?.luaCompat !== CORE_LUA_COMPAT_VERSION) {
    const baseUtility = assets.data.scripts.subarray(utilityEntry[0], utilityEntry[0] + utilityEntry[1]);
    const compatBytes = encoder.encode(CORE_LUA_COMPAT_SCRIPT);
    const patchedUtility = concatenate([baseUtility, compatBytes]);
    const patchedSha = await digest(patchedUtility);
    scriptIndex['script/utility.lua'] = [offset, patchedUtility.length, patchedSha];
    scripts.push(patchedUtility);
    offset += patchedUtility.length;
  }
  const cards = concatenate(records), scriptBytes = concatenate(scripts);
  const manifest = { ...assets.data.manifest, cardCount: indices.size, scripts: scriptIndex,
    scriptsBytes: scriptBytes.length, cardsSha256: await digest(cards), scriptsSha256: await digest(scriptBytes),
    prerelease: { version: pack.version, sha256: pack.package_sha256, addedIds: [...new Set([...(assets.data.manifest.prerelease?.addedIds??[]),...added.map(card => card.id)])],compatibility:baseRules.compatibility, luaCompat: CORE_LUA_COMPAT_VERSION,
      ruleCodes: autoRuleCodes, baseCardsSha256: assets.data.manifest.cardsSha256,
      baseScriptsSha256: assets.data.manifest.scriptsSha256 } };
  let cardsJson = assets.cardsJson;
  if (typeof assets.cardsJson === 'string') {
    const baseJson = assets.cardsJson.trim();
    if (!baseJson.startsWith('[') || !baseJson.endsWith(']')) throw Error('卡库 JSON 格式不正确');
    cardsJson = botRows.length ? baseJson.slice(0, -1) + (/^\[\s*\]$/.test(baseJson) ? '' : ',') + botRows.join(',') + ']' : assets.cardsJson;
  }
  return { ...assets, data: { ...assets.data, cards, scripts: scriptBytes, indices, manifest }, texts, ...(cardsJson !== undefined ? { cardsJson } : {}) };
}
