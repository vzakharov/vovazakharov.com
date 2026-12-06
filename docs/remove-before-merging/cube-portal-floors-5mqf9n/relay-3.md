# Relay 3 — cube portals: frequency, hidden until opened, same-floor trips

## Standing constraints

None stated in this session beyond the operator's standing preferences in `operators/vzakharov.md`. One session-scoped rule the operator set and then confined to this session: «да не, в качестве общего правила это не годится, откати. я говорил про нашу конкретно эту сессию» — "let's go with <option>" meant "implement it and put it on preview too" in this session only; the skill edit that generalised it was reverted (d2b0cb50).

## The conversation

Messages before the session's own compaction are condensed from its summary; the transcript has them verbatim.

1. **Operator:** `/relay take claude/cube-portal-floors-5mqf9n` — **Agent:** attached, read relay-2.
2. **Operator (condensed):** consider doubling portals (one per 480 rooms) and see real floor maps of floors 1–10; asked which values keep a single portal on floor 6. — **Agent:** built the "Cube floor maps" artifact from live world code (`tmp/maps/`); 683 and up keeps 1 portal on floor 6.
3. **Operator (condensed):** asked whether happenings could point at portals. — **Agent:** relayed a subagent's feasibility findings; nothing built.
4. **Operator:** "let's try 1 per 640" / "add a switch to the artifact (960-640-480)" / "ah no, 640 will already have 2 on 6 right" / "should be higher. let's try 720" — **Agent:** added the frequency switch; committed 720 (775c3262).
5. **Operator (artifact comment):** "I don't see any filled addeds (heads), although the table says there are?" / "you could just make it a filled yellow circle (as opposed to an empty one)" / "ah, ok, got it" — **Agent:** explained and adjusted the artifact's marks.
6. **Operator:** "let's try 720. I won't see which of the doors I already opened are now portals (in the actual map), right? because the app doesn't remember which doors I opened?" — **Agent:** right: the map turns a door portal-coloured only once opened as a portal.
7. **Operator:** "actually ykw, the fact that at 480 the portals are located so close to one another might make this more fun. Let's see how low we can go for 1 per X while there's still two on floor 6" — **Agent:** 410 is the lowest that keeps 2 on floor 6.
8. **Operator:** "> They turn the portal colour only once you open them. but it won't show the doors I've already opened as (new) portals?" — **Agent:** no; the atlas stores portals found by opening them, not doors opened.
9. **Operator:** "also, when I say, say "let's go with 480", it means "let's put it on preview, too". And yeah, let's go with 480" — **Agent:** committed 480 (1f5bd65b), published preview slot 1, and wrote the rule into `.claude/skills/preview/SKILL.md`.
10. **Operator:** «да не, в качестве общего правила это не годится, откати. я говорил про нашу конкретно эту сессию» — **Agent:** reverted the skill edit.
11. **Operator:** "hm, I don't see the other door. build 60c875bd, at https://preview.vovazakharov.com/cube#hgHVgOur1opOEj7USA" — **Agent:** a stale tab; slot 1 served 1f5bd65b; hard-reload.
12. **Operator:** "cool. one thing though, we shouldn't know that a portal is a portal before we open it, and the plaque makes us know it. so let's show the plaque in the opening, not on the door. so we can open the door normally, but if it's "on maintenance", the plaque is shown. we can pass it, but we'll just pass it as a usual door"
13. **Operator:** "btw, is it currenrtly possible for a portal to lead to the same floor but another location on it?" — **Agent:** no: a portal was shut whenever its family's active floor was its own.
14. **Operator (mid-turn):** "that's not what I asked, but I think you actually answered it; so one "ensemble" of portals can have several locations on the same floor, right?" — **Agent:** yes, the usual case (floor 6 head 0's family: 4 on floor 7, 10 on 8, 33 on 9, 116 on 10). Committed 12 as 745b6c47 and republished.
15. **Operator (mid-turn):** "one interesting thing: I left floor 34, which I explored quite extensively, then entered it again but at a different location; the map is almost empty, obviously because I'm far away. But I can't zoom out enough to see it because the zoom-out itself is limited. is it too bad performance-wise to let it zoom out to any rate (well, to "all floor in one frame") -- even if it means both explored locations would be just a pixel?"
16. **Operator (mid-turn):** "let's _not_ put a plaque when it's the same floor but a different location, I think it can make for some fun trips (like e.g., opening the portal door on 6 and seeing the same very door in the opening because the portal is to the other floor 6 door, which is right beside you)" — **Agent:** a portal is now shut only while its family leads to that very portal; siblings on the active floor lead to the chosen one (78f40419), republished. Noted floor 6's two portals are different families, so the trip starts from floor 7. On zoom: cost is set by how much is explored, not by zoom; the work is a ≥1–2 px dot mode below a pixel a room, walls skipped there, and probably a "fit everything explored" key — offered, not built. Re-asked the hint-test choice.
17. **Operator:** "something wrong with rendering behind such a door" (screenshot: an opened shut portal on floor 6, black behind the plaque) — **Agent:** the scene never looked through any portal into the room behind it; fixed (d4a1ebc8), verified on rendered frames, republished; re-asked the hint-test choice (verbatim in Last agent turn).

## Intent

Tune the portal network's density (settled on one per 480 rooms) and make portals a surprise: a portal looks like any door until opened; shut, it shows a plaque and leads into the room behind; open, it may lead to another floor or along its own floor to a sibling.

## Decisions

- **480 rooms a portal** — beat 960/720/640/410: the operator liked portals close together; 410–682 keeps two on floor 6.
- **Plaque inside the shut leaf's thickness** (`LEAF_HALF` in `world/model/door.ts`, `plaqueQuads`) — beat hiding it by toggling, since a closed leaf then covers it with no state.
- **Shut means "the family leads to this very portal"** (`isItself` in `world/model/portals.ts`) — beat "the family's floor is this floor", so siblings on the active floor lead sideways.
- **"Ensemble" = the operator's word for a portal family** (a head and its members on floors below).
- **The opened door's "leads elsewhere" bit decides what the scene and map see through it**: `cube-scene.ts` `leadsAway()` feeds `build(..., elsewhere)` and the mesh key; `atlas.tsx` passes `sighted` only a door that shows the room behind it; `withOpen` no longer special-cases portals.
- **`standsIn` limits a same-floor stand-in mesh to `FAR` rooms** (`pages/cube/lib/eye-room.ts`), so a sideways jump redraws like a floor jump.
- **`isCarried` stays "to another floor"** — its one caller pushes a floor's address, which a same-floor trip does not change.

## Errors and dead ends

- The skill-wide "let's go with" rule — operator rejected; reverted.
- First plaque-in-the-opening build rendered black behind an opened shut portal (operator's screenshot) — the `withOpen` portal exclusion; fixed in d4a1ebc8.
- A randomized "some sibling leads sideways" assertion failed for seed 8675309 (families mostly drop ~7 floors, beyond the sampled range) — replaced with a deterministic test scanning epochs for the family on floor 8.

## State

- **Branch:** `claude/cube-portal-floors-5mqf9n`, clean, last pushed `d4a1ebc8 fix(vova): an opened shut portal shows the room behind it`.
- **PR:** https://github.com/vzakharov/vovazakharov.com/pull/301 — open, draft, `clean`. Its title, body and squash proposal predate this session (480, hidden plaque, same-floor trips, the fixes).
- **Preview:** slot 1, https://preview.vovazakharov.com/cube, built from d4a1ebc8.
- **Plan:** `docs/plans/cube-portal-floors.completed.md`.
- **Red test, left on purpose:** `src/cube/entities/world/model/hint.test.ts` "leaves each room beside it a plain wall other than the portal’s" — at 480 floor 6's two portals share room 13·9; with 12·9 bought, a buy-more sign in 13·9 falls back to the south door wall, the hint's wall. Awaiting the operator's choice: (1) accept and rewrite the test, (2) keep the sign off the hint's wall.
- **Not run:** `./scripts/vet.sh`.
- **Estimate (this session):** 1.5 h senior analyst — re-solving the portal network at a second frequency; 3 h middle developer — the floor-map viewer and its data export; 2 h senior gameplay-programmer — happenings-at-portals feasibility; 3 h senior gameplay-programmer — hiding portals until opened and same-floor trips across plaque, walk, map, scene and tests; 0.5 h senior game-designer — picking the frequency; 0.5 h middle developer — re-attaching and the one-constant change.

### Watches

https://claude.ai/artifact/7zYtip4g1TXXSaxaoAwXYC
https://claude.ai/artifact/SsjHz67CT1J3mtMTAZoUA9

## Pointers

- `src/cube/entities/world/model/portals.ts` — `isItself`, `portalTarget`, `shutUntil`.
- `src/cube/entities/world/model/plaque.ts`, `door.ts` (`LEAF_HALF`).
- `src/cube/pages/cube/ui/cube-scene.ts` (`leadsAway`, `meshKey`), `cube-mesh.ts` (`build`), `portal-view.ts`, `lib/eye-room.ts`.
- `src/cube/features/atlas/map/ui/atlas.tsx`, `features/atlas/sight/model/sighting.ts`, `here.ts`; zoom limits in `features/atlas/map/model/view.ts` (`ROOM_PIXELS`), drawing in `map/ui/paint.ts`.
- `src/cube/scripts/portal-cube.ts` — `pnpm portal:cube` (≈10 min on SwiftShader) writes `tmp/cube/portal/`, the plaque frames included.
- `tmp/maps/` (gitignored, gone with the container) built the "Cube floor maps" artifact: `maps.ts` per frequency, `merge.py`, `index.html`.
- This session: https://claude.ai/code/session_01MZoAKDwz3gc4MoYjSHsMnD
- Previous: https://claude.ai/code/session_01MZoAKAFD2XRvn2dLXh8V38

## Next step

Wait for the operator. Pending from him: the hint-test choice (1 or 2); whether to build the whole-floor zoom-out (dot mode under a pixel a room, walls skipped there, a fit-explored key). Republish preview slot 1 after any visible change pushed. Before landing, PR #301's title and body need this session's work (`/squash-message update-only` within `/finalize` when asked).

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Investigating how the scene decides what's behind an opened door.

The fix: the scene decides each frame whether the opened door shows another floor or the room behind it, and the view is rebuilt when that changes at the turn of a minute.

Types check. Now I'll render the shut-portal shots to see it with my own eyes:

The screenshot run is slow (software WebGPU). Meanwhile, running the touched tests:

Fixed: the room behind renders now, and closed the door shows no plaque. Checking the far side too:

Both sides look right. Committing, pushing and republishing:

The watcher dropped early; the run is still going. Waiting for it:

I've fixed it: an opened shut portal now shows the room behind it. It's on preview slot 1 (build d4a1ebc8): https://preview.vovazakharov.com/cube. Hard-reload to get it.

The scene assumed every portal shows another floor, so it never drew the room behind an opened portal door. That held while a shut portal stayed closed. Now that you can open one and walk through, the doorway had nothing drawn behind it, which is the black you saw. The only room you could make out was one seen through some other opening.

The scene now checks each frame whether the open door leads elsewhere right then. If it doesn't, it draws the room behind it. If the minute turns while you're holding the door, it redraws to match.

I rendered the same floor 6 portal locally to check:
- **Closed:** an ordinary red door with no plaque.
- **Opened from the front:** the plaque hangs in the doorway, with the lit corridor behind it.
- **Opened from the far side:** the same, with that room's boxes visible through the doorway.

The hint test is still red, waiting on your choice. Floor 6's two portals share room 13·9, so once the room next to it is bought, a "buy more" sign can land on the hint's own wall. Should I (1) accept that and rewrite the test, or (2) keep the sign off the hint's wall?
```
