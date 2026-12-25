-- Load once in the REAPER action list. Select a part or one of its children.
local r = reaper
local function name(track)
  local _, n = r.GetTrackName(track)
  return n
end

-- Identify the two adjacent siblings even when a nested MIDI lane is selected.
local function pair(track)
  while track do
    local i = r.GetMediaTrackInfo_Value(track, "IP_TRACKNUMBER")
    local print = r.GetTrack(0, i)
    local live = r.GetTrack(0, i+1)
    if print and live and r.GetParentTrack(print) == track and r.GetParentTrack(live) == track
        and name(print) == name(track) .. "  /  Print"
        and name(live):sub(1, #name(track)+7) == name(track) .. "  /  Hz" then
      return {print,live}
    end
    track = r.GetParentTrack(track)
  end
end

local seen, parts = {}, {}
for i=0,r.CountSelectedTracks(0)-1 do
  local p = pair(r.GetSelectedTrack(0,i))
  if p and not seen[p[1]] then
    parts[#parts+1] = p
    seen[p[1]] = true
  end
end
if #parts == 0 then
  r.ShowMessageBox("Select a Hybrid part or a track inside it.", "Switch print / live", 0)
  return
end

-- Set all selected parts to the opposite of the first part's active source.
local toLive = r.GetMediaTrackInfo_Value(parts[1][1], "B_MUTE") == 0
r.Undo_BeginBlock()
r.PreventUIRefresh(1)
for _,p in ipairs(parts) do
  r.SetMediaTrackInfo_Value(p[toLive and 1 or 2], "B_MUTE", 1)
  r.SetMediaTrackInfo_Value(p[toLive and 2 or 1], "B_MUTE", 0)
end
r.PreventUIRefresh(-1)
r.UpdateArrange()
r.Undo_EndBlock("Switch selected Studio parts to " .. (toLive and "live" or "prints"), -1)
