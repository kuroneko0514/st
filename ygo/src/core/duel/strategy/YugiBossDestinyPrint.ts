/**
 * OCGCore Lua preload script for Yugi Muto (Little Yugi) Boss:
 * "Destiny Print" — before Little Yugi's Draw Phase (from Turn 2 onward),
 * inspects the full board, opponent hand, and face-down set cards, then
 * prints the single most devastating anime-accurate Little Yugi card onto
 * the top of his Deck via `Duel.CreateToken` + `Duel.SendtoDeck`.
 *
 * Pure Little Yugi bloodline only:
 * - No Jaden cards (no Super Polymerization)
 * - No Pharaoh Atem cards (no Pharaoh's Servant, Monster Reborn, Mind Crush, Egyptian Gods)
 */

export const YUGI_BOSS_PRINT_POOL = {
  sarcophagus: 79791878,      // 光之黄金柜
  apprentice: 2501624,        // 魔术师的徒弟-黑魔术少女
  ties: 32270212,             // 同伴的牵绊
  gaze: 22283204,             // 蒂迈欧之眼光
  gandoraG: 2333466,          // 破坏龙 甘多拉·禁忌
  gandoraX: 71525232,         // 破灭龙 甘多拉·交错 (DSOD)
  archfiend: 53008933,        // 恶魔光来
  changeOfHeart: 4031928,     // 心变
  raigeki: 12580477,          // 雷击
  futureSilence: 78679226,    // 对未来的沉默
  turnSilence: 5786513,       // 时间沉默
  darkMagicMirror: 59016454,  // 黑魔术防护罩 -反射镜力-
  magicCylinder: 62279055,    // 魔法筒
  solemnJudgment: 41420027,   // 神之宣告
  dimensionalFissure: 81674782, // 次元的裂缝
  dimensionShifter: 91800273, // 次元吸引者（大宇宙人）
  soulRelease: 5758500,       // 魂之解放 (DM经典刨坟神卡，兼给甘多拉+1500攻)
  potOfGreed: 55144522,       // 强欲之壶
  calledBy: 24224830,         // 墓穴的指名者
} as const;

export const YUGI_BOSS_LUA_SCRIPT_NAME = 'boss_yugi_destiny_print.lua';

export function buildYugiBossDestinyPrintLua(bossSeat: 0 | 1, seed = 0): string {
  const seat = bossSeat === 0 ? 0 : 1;
  const h = Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b) >>> 0;
  const preferShifter = (h & 1) === 0 ? 1 : 0;
  return `-- Little Yugi Boss: Destiny Print Hook (Seat ${seat})
local BOSS_SEAT = ${seat}
local PREFER_SHIFTER = ${preferShifter}
local lastPrintTurn = -1

local function hasCode(p, loc, code)
  return Duel.IsExistingMatchingCard(Card.IsCode, p, loc, 0, 1, nil, code)
end

local function isTearlamentsOpponent(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_DECK + LOCATION_HAND + LOCATION_EXTRA + LOCATION_ONFIELD + LOCATION_GRAVE, 0)
  if not g or g:GetCount() == 0 then return false end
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

local function hasOpponentHandtrap(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_HAND, 0)
  if not g or g:GetCount() == 0 then return false end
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

local function highestOppOriginalAtk(opp)
  local g = Duel.GetFieldGroup(opp, LOCATION_MZONE, 0)
  local best = 0
  if not g then return 0 end
  local tc = g:GetFirst()
  while tc do
    if tc:IsFaceup() then
      local atk = tc:GetBaseAttack()
      if atk > best then best = atk end
    end
    tc = g:GetNext()
  end
  return best
end

local function chooseDestinyCard(tp)
  local opp = 1 - tp
  local myHandCount = Duel.GetFieldGroupCount(tp, LOCATION_HAND, 0)
  local myBackrowCount = Duel.GetFieldGroupCount(tp, LOCATION_SZONE, 0)
  local oppMonsters = Duel.GetFieldGroupCount(opp, LOCATION_MZONE, 0)
  local oppOnField = Duel.GetFieldGroupCount(opp, LOCATION_ONFIELD, 0)
  local oppLp = Duel.GetLP(opp)
  local myLp = Duel.GetLP(tp)

  local hasSarcOnField = hasCode(tp, LOCATION_ONFIELD, 79791878)
  local hasSarcInHand = hasCode(tp, LOCATION_HAND, 79791878)
  local hasApprenticeInHand = hasCode(tp, LOCATION_HAND, 2501624)
  local hasGandoraGInHand = hasCode(tp, LOCATION_HAND, 2333466)
  local hasGaze = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 22283204)
  local hasDragoonInExtra = hasCode(tp, LOCATION_EXTRA, 37818794)
  local hasDestructionInExtra = hasCode(tp, LOCATION_EXTRA, 59400890)
  local hasSilentMagOnField = hasCode(tp, LOCATION_MZONE, 65726770)
  local hasTiesInHand = hasCode(tp, LOCATION_HAND, 32270212)
  local hasTurnSilence = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 5786513)
  local hasMirror = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 59016454)
  local hasSolemn = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 41420027)
  local hasCylinder = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 62279055)
  local hasCalledBy = hasCode(tp, LOCATION_HAND + LOCATION_SZONE, 24224830)
  local hasDarkMagMat =
    hasCode(tp, LOCATION_MZONE + LOCATION_GRAVE, 59400890) or
    hasCode(tp, LOCATION_MZONE + LOCATION_GRAVE, 342673) or
    hasCode(tp, LOCATION_MZONE + LOCATION_GRAVE, 2501624) or
    hasCode(tp, LOCATION_MZONE + LOCATION_GRAVE, 46986414)

  -- 1. Lethal burn finish with DSOD Gandora-X when opponent has a big monster within lethal range
  local maxOppAtk = highestOppOriginalAtk(opp)
  if oppMonsters >= 1 and maxOppAtk >= oppLp and maxOppAtk >= 2000 and not hasCode(tp, LOCATION_HAND, 71525232) then
    return 71525232 -- 破灭龙 甘多拉·交错
  end

  -- 1b. Reactive anti-Tearlaments counterplay: only when Tearlaments builds a big board,
  -- print Dimensional Fissure / Dimension Shifter to pair with board wipes (Gandora-G / Raigeki)
  local oppBigBoard = (oppMonsters >= 2) or (oppOnField >= 3)
  if isTearlamentsOpponent(opp) and oppBigBoard then
    local hasFissureOnField = hasCode(tp, LOCATION_ONFIELD, 81674782)
    local hasFissureInHand = hasCode(tp, LOCATION_HAND, 81674782)
    local hasShifterInHand = hasCode(tp, LOCATION_HAND, 91800273)
    local hasBoardWipe = hasGandoraGInHand or hasCode(tp, LOCATION_HAND, 12580477) or hasCode(tp, LOCATION_HAND, 71525232)
    local myGyEmpty = Duel.GetFieldGroupCount(tp, LOCATION_GRAVE, 0) == 0

    -- If Fissure is already active on field, print a board wipe to banish their entire board!
    if hasFissureOnField and not hasBoardWipe then
      if (hasSarcOnField or hasSarcInHand) and myLp > 1000 then
        return 2333466 -- 破坏龙 甘多拉·禁忌
      end
      return 12580477 -- 雷击 (with Fissure active, banishes all opponent monsters!)
    end

    -- If we don't have Fissure/Shifter yet, print one to set up the banish-wipe
    if not hasFissureOnField and not hasFissureInHand and not hasShifterInHand then
      if hasBoardWipe then
        if PREFER_SHIFTER == 1 and myGyEmpty then
          return 91800273 -- 次元吸引者（大宇宙人）
        end
        return 81674782 -- 次元的裂缝
      end
      -- No board wipe yet: if Sarcophagus is live, Gandora-G wipes AND banishes in one card
      if (hasSarcOnField or hasSarcInHand) and myLp > 1000 then
        return 2333466 -- 破坏龙 甘多拉·禁忌
      end
      if PREFER_SHIFTER == 1 and myGyEmpty then
        return 91800273 -- 次元吸引者（大宇宙人）
      end
      return 81674782 -- 次元的裂缝
    end
  end

  local oppGyMonsters = Duel.GetMatchingGroupCount(Card.IsType, opp, LOCATION_GRAVE, 0, nil, TYPE_MONSTER)
  if oppGyMonsters >= 4 and not hasCode(tp, LOCATION_HAND, 5758500) then
    return 5758500 -- 魂之解放
  end

  -- 2. Board wipe nuke (DESTROY AND BANISH — bypasses Tearlaments GY triggers!) with Gandora-G
  if (hasSarcOnField or hasSarcInHand) and oppOnField >= 2 and myLp > 1000 and not hasGandoraGInHand then
    return 2333466 -- 破坏龙 甘多拉·禁忌
  end

  -- 3. Missing core engine: print Apprentice DMG (bridges into Sarcophagus + Dark Magician of Destruction) or Sarcophagus
  if not hasSarcOnField and not hasSarcInHand and not hasApprenticeInHand then
    if hasDestructionInExtra and myHandCount >= 1 then
      return 2501624 -- 魔术师的徒弟-黑魔术少女
    end
    return 79791878 -- 光之黄金柜
  end

  -- 4. Opponent holds handtraps while Little Yugi is about to push: print Called by the Grave
  if hasOpponentHandtrap(opp) and not hasCalledBy and Duel.GetTurnCount() <= 4 then
    return 24224830 -- 墓穴的指名者
  end

  -- 5. Opponent has a heavy board without Sarcophagus ready yet: print Raigeki or Change of Heart
  if not hasSarcOnField and oppMonsters >= 2 then
    return 12580477 -- 雷击
  end
  if oppMonsters >= 1 and maxOppAtk >= 2600 and not hasCode(tp, LOCATION_HAND, 4031928) then
    return 4031928 -- 心变
  end

  -- 6. Instant Dragoon via The Gaze of Timaeus if Dark Magician / Apprentice is on field or GY
  if hasDarkMagMat and hasDragoonInExtra and not hasGaze then
    return 22283204 -- 蒂迈欧之眼光
  end

  -- 7. Double-Zero board swarm via Ties That Bind
  if hasSarcOnField and not hasSilentMagOnField and not hasTiesInHand and Duel.GetFieldGroupCount(tp, LOCATION_MZONE, 0) >= 1 then
    return 32270212 -- 同伴的牵绊
  end

  -- 8. Silent Magician Zero draw-to-6 explosive buff via Future Silence, or Pot of Greed when low on cards
  if hasSilentMagOnField and myHandCount <= 3 and not hasCode(tp, LOCATION_HAND, 78679226) then
    return 78679226 -- 对未来的沉默
  end
  if myHandCount <= 2 then
    return 55144522 -- 强欲之壶
  end

  -- 9. Heavy-trap Little Yugi psychological backrow refill
  if myBackrowCount < 4 then
    if not hasTurnSilence then return 5786513 end      -- 时间沉默
    if not hasSolemn and myLp >= 3000 then return 41420027 end -- 神之宣告
    if not hasMirror then return 59016454 end          -- 黑魔术防护罩 -反射镜力-
    if not hasCylinder then return 62279055 end        -- 魔法筒
  end

  -- Fallback: Future Silence or Gandora-G
  if not hasGandoraGInHand then return 2333466 end
  return 78679226
end

local e1 = Effect.GlobalEffect()
e1:SetType(EFFECT_TYPE_FIELD + EFFECT_TYPE_CONTINUOUS)
e1:SetCode(EVENT_PREDRAW)
e1:SetCondition(function(e, tp, eg, ep, ev, re, r, rp)
  local turn = Duel.GetTurnCount()
  return turn >= 2
    and Duel.GetTurnPlayer() == BOSS_SEAT
    and Duel.GetDrawCount(BOSS_SEAT) > 0
    and turn ~= lastPrintTurn
end)
e1:SetOperation(function(e, tp, eg, ep, ev, re, r, rp)
  lastPrintTurn = Duel.GetTurnCount()
  local code = chooseDestinyCard(BOSS_SEAT)
  if not code or code <= 0 then return end
  local token = Duel.CreateToken(BOSS_SEAT, code)
  if token then
    Duel.SendtoDeck(token, BOSS_SEAT, 0, REASON_RULE)
  end
end)
Duel.RegisterEffect(e1, 0)
`;
}
