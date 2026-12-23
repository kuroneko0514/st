/**
 * OCGCore Lua preload script for Sky Striker Intelligence Boss:
 * "Intelligence Deck-Top Draw" — NEVER creates tokens out of thin air.
 * Strictly selects the optimal remaining card inside Sky Striker's own Deck
 * (including her universal control toolbox: Dimensional Fissure, TCBOO, Solemn Judgment)
 * based on full opponent intelligence (hand, face-down set cards, field, GY, Extra)
 * and moves it to the top of the Deck via `Duel.MoveSequence(c, 0)`.
 */

export const SKYSTRIKER_BOSS_LUA_SCRIPT_NAME = 'boss_skystriker_intel_draw.lua';

export function buildSkyStrikerBossIntelDrawLua(bossSeat: 0 | 1): string {
  const seat = bossSeat === 0 ? 0 : 1;
  return `-- Sky Striker Intelligence Boss: Deck-Top Stacking Hook (Seat ${seat})
local BOSS_SEAT = ${seat}
local openerChecked = false
local lastPredrawTurn = -1

local function findInDeck(tp, code)
  local g = Duel.GetMatchingGroup(Card.IsCode, tp, LOCATION_DECK, 0, nil, code)
  if g and g:GetCount() > 0 then return g:GetFirst() end
  return nil
end

local function hasCode(p, loc, code)
  return Duel.IsExistingMatchingCard(Card.IsCode, p, loc, 0, 1, nil, code)
end

local function isRealBackrow(code)
  return code == 10045474 or code == 41420027 or code == 40605147 or code == 84749824
    or code == 24224830 or code == 65681983 or code == 83326048 or code == 82732705
    or code == 24207889 or code == 90411554 or code == 53334471 or code == 48130397
    or code == 24299458 or code == 97045737 or code == 40366667 or code == 62279055
    or code == 44095762 or code == 21074344 or code == 99188141
end

local function countRealOppBackrow(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_SZONE, 0)
  if not g then return 0 end
  local n = 0
  local tc = g:GetFirst()
  while tc do
    if tc:IsFaceup() or isRealBackrow(tc:GetCode()) then n = n + 1 end
    tc = g:GetNext()
  end
  return n
end

local function oppHasHandtrap(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_HAND, 0)
  if not g then return false end
  local tc = g:GetFirst()
  while tc do
    local c = tc:GetCode()
    if c == 14558127 or c == 23434538 or c == 10045474 or c == 97268402 or c == 94145021 then
      return true
    end
    tc = g:GetNext()
  end
  return false
end

local function isTearlamentsOpponent(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_DECK + LOCATION_HAND + LOCATION_ONFIELD + LOCATION_GRAVE + LOCATION_EXTRA, 0)
  if not g then return false end
  local tc = g:GetFirst()
  while tc do
    local c = tc:GetCode()
    if c == 572850 or c == 73956664 or c == 37961969 or c == 74078255
      or c == 32909498 or c == 92731385 or c == 77103950 or c == 74920585 or c == 84330567 then
      return true
    end
    tc = g:GetNext()
  end
  return false
end

local function isGraveHeavyOpponent(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_HAND + LOCATION_ONFIELD + LOCATION_GRAVE + LOCATION_EXTRA, 0)
  if not g then return false end
  local tc = g:GetFirst()
  while tc do
    local c = tc:GetCode()
    -- Tearlaments / Snake-Eye / Fiendsmith / Labrynth key cards
    if c == 572850 or c == 73956664 or c == 37961969 or c == 74078255
      or c == 32909498 or c == 92731385 or c == 77103950 or c == 74920585 or c == 84330567 then
      return true
    end
    tc = g:GetNext()
  end
  return Duel.GetMatchingGroupCount(Card.IsType, opp, LOCATION_GRAVE, 0, nil, TYPE_MONSTER) >= 3
end

local function pickTopCardFromDeck(tp)
  local opp = 1 - tp
  local oppMonsters = Duel.GetFieldGroupCount(opp, LOCATION_MZONE, 0)
  local oppRealBackrow = countRealOppBackrow(opp)
  local oppGyMonsters = Duel.GetMatchingGroupCount(Card.IsType, opp, LOCATION_GRAVE, 0, nil, TYPE_MONSTER)
  local myGySpells = Duel.GetMatchingGroupCount(Card.IsType, tp, LOCATION_GRAVE, 0, nil, TYPE_SPELL)
  local myMonsters = Duel.GetFieldGroupCount(tp, LOCATION_MZONE, 0)
  local myLp = Duel.GetLP(tp)

  local hasStarterInHand =
    hasCode(tp, LOCATION_HAND, 63166095) or -- 交闪
    hasCode(tp, LOCATION_HAND, 26077387) or -- 零衣
    hasCode(tp, LOCATION_HAND, 37351133) or -- 露世
    hasCode(tp, LOCATION_HAND, 32807846) or -- 增援
    hasCode(tp, LOCATION_HAND, 52340444) or -- 无人机
    hasCode(tp, LOCATION_HAND, 9726840)     -- 连刀

  -- 0. Missing any starter & empty field: stack Engage / Raye / Linkage / Cyanos / ROTA / Hornet Drones
  if myMonsters == 0 and not hasStarterInHand then
    for _, code in ipairs({ 63166095, 26077387, 9726840, 20357457, 32807846, 52340444, 37351133 }) do
      local c = findInDeck(tp, code)
      if c then return c end
    end
  end

  -- 1. Opponent has >= 2 real backrow threats: stack Harpie's Feather Duster or Jamming Waves
  if oppRealBackrow >= 2 then
    for _, code in ipairs({ 18144506, 25955749 }) do
      if not hasCode(tp, LOCATION_HAND, code) then
        local c = findInDeck(tp, code)
        if c then return c end
      end
    end
  end

  -- 2. Opponent holds handtraps and we don't hold Called by the Grave / Crossout yet
  if oppHasHandtrap(opp) and not hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 24224830) then
    for _, code in ipairs({ 24224830, 65681983 }) do
      local c = findInDeck(tp, code)
      if c then return c end
    end
  end

  -- 3. Opponent controls monsters: stack Widow Anchor / Lemnisgate / Engage / Afterburners / Linkage
  if oppMonsters >= 1 then
    local order = myGySpells >= 3
      and { 98338152, 34433770, 63166095, 99550630, 9726840, 51227866 }
      or  { 63166095, 98338152, 99550630, 9726840, 70368879 }
    for _, code in ipairs(order) do
      local c = findInDeck(tp, code)
      if c then return c end
    end
  end

  -- 4. Graveyard-heavy opponent: stack Shark Cannon
  if oppGyMonsters >= 1 and not hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 51227866) then
    local c = findInDeck(tp, 51227866) -- 闪刀机-虎鲨加农炮
    if c then return c end
  end

  -- 5. Push advantage & lethal: Engage / Linkage / Multirole / Widow Anchor / Lemnisgate / Upstart / Imperm
  for _, code in ipairs({ 63166095, 9726840, 24010609, 98338152, 34433770, 70368879, 51227866, 10045474 }) do
    local c = findInDeck(tp, code)
    if c then return c end
  end
  return nil
end

local function stackTop(tp)
  local c = pickTopCardFromDeck(tp)
  if c then
    Duel.MoveSequence(c, 0) -- SEQ_DECKTOP = 0
  end
end

-- Hook 0: Strictly when facing Tearlaments, swap our real in-deck Dimensional Fissure (81674782) into opening hand
-- (conserves exact 5-card hand & 35-card deck — no token creation! Spells still go to GY normally for Sky Striker!)
local e0 = Effect.GlobalEffect()
e0:SetType(EFFECT_TYPE_FIELD + EFFECT_TYPE_CONTINUOUS)
e0:SetCode(EVENT_PHASE_START + PHASE_DRAW)
e0:SetCondition(function(e, tp, eg, ep, ev, re, r, rp)
  return not openerChecked and Duel.GetTurnCount() == 1
end)
e0:SetOperation(function(e, tp, eg, ep, ev, re, r, rp)
  openerChecked = true
  if not isTearlamentsOpponent(1 - BOSS_SEAT) then return end
  if hasCode(BOSS_SEAT, LOCATION_HAND, 81674782) then return end
  local fissure = findInDeck(BOSS_SEAT, 81674782)
  if not fissure then return end
  local hg = Duel.GetFieldGroup(BOSS_SEAT, LOCATION_HAND, 0)
  if not hg or hg:GetCount() == 0 then return end
  -- Pick a non-core card from hand to return to deck so hand size stays 5
  local swapOut = nil
  local tc = hg:GetFirst()
  while tc do
    local c = tc:GetCode()
    if c ~= 63166095 and c ~= 26077387 and c ~= 9726840 then
      swapOut = tc
      break
    end
    tc = hg:GetNext()
  end
  if not swapOut then swapOut = hg:GetFirst() end
  Duel.SendtoDeck(swapOut, BOSS_SEAT, 2, REASON_RULE)
  Duel.SendtoHand(fissure, BOSS_SEAT, REASON_RULE)
end)
Duel.RegisterEffect(e0, 0)

-- Hook 1: Before Boss's normal Draw Phase (Turn 2+)
local e1 = Effect.GlobalEffect()
e1:SetType(EFFECT_TYPE_FIELD + EFFECT_TYPE_CONTINUOUS)
e1:SetCode(EVENT_PREDRAW)
e1:SetCondition(function(e, tp, eg, ep, ev, re, r, rp)
  local turn = Duel.GetTurnCount()
  return turn >= 2
    and Duel.GetTurnPlayer() == BOSS_SEAT
    and Duel.GetDrawCount(BOSS_SEAT) > 0
    and turn ~= lastPredrawTurn
end)
e1:SetOperation(function(e, tp, eg, ep, ev, re, r, rp)
  lastPredrawTurn = Duel.GetTurnCount()
  stackTop(BOSS_SEAT)
end)
Duel.RegisterEffect(e1, 0)

-- Hook 2: Right before Upstart Goblin resolves, or right after Engage! shuffles deck before its bonus draw
local e2 = Effect.GlobalEffect()
e2:SetType(EFFECT_TYPE_FIELD + EFFECT_TYPE_CONTINUOUS)
e2:SetCode(EVENT_CHAINING)
e2:SetCondition(function(e, tp, eg, ep, ev, re, r, rp)
  if rp ~= BOSS_SEAT or not re then return false end
  local rc = re:GetHandler()
  return rc and rc:GetCode() == 70368879
end)
e2:SetOperation(function(e, tp, eg, ep, ev, re, r, rp)
  stackTop(BOSS_SEAT)
end)
Duel.RegisterEffect(e2, 0)

local e3 = Effect.GlobalEffect()
e3:SetType(EFFECT_TYPE_FIELD + EFFECT_TYPE_CONTINUOUS)
e3:SetCode(EVENT_TO_HAND)
e3:SetCondition(function(e, tp, eg, ep, ev, re, r, rp)
  if not re then return false end
  local rc = re:GetHandler()
  return rc and rc:GetCode() == 63166095 and re:GetHandlerPlayer() == BOSS_SEAT
end)
e3:SetOperation(function(e, tp, eg, ep, ev, re, r, rp)
  stackTop(BOSS_SEAT)
end)
Duel.RegisterEffect(e3, 0)
`;
}
