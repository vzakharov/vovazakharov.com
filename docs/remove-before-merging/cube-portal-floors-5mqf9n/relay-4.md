# Relay 4 — cube map zoom, walked/opened marks, mannequins point at portals

## Standing constraints

None stated in this session beyond the operator's standing preferences in
`operators/vzakharov.md`.

## The conversation

1. **Operator:** `/relay take claude/cube-portal-floors-5mqf9n` — **Agent:**
   attached (already on the branch), read relay-3, re-armed both artifact
   watches; asked the two pending questions: the hint test (1 or 2) and whether
   to build the whole-floor zoom.
2. **Operator:** "yes let's do the zoom too, with a "zoom whole cube" button,
   even if just for laughs (and yeah at least 1 pixel wide). Do I get it right
   that zoom in/out does 2x, so however the scale it wouldn't take _unbearably_
   long to reach both ends of the zoom?"
3. **Operator (mid-turn):** "one more thing, let's have , / . work on minimap
   zoom-in/out too"
4. **Operator (mid-turn):** "another ask: let's distinguish "rooms seen" vs
   "rooms walked" (on the map); the latter ones keep current styling, the former
   ones show up darker. (all existing ones would become the former by default
   unless we already know which rooms are visited)"
5. **Operator (mid-turn):** "likewise, let's distinguish somehow "doors seen" vs
   "doors actually opened"" — **Agent (answering 2–5):** zoom is 1.5× a press
   (wheel ≈1.16× a notch), so floor 34 whole is ≈48 presses out, the deepest
   ≈100 — hence the "Whole floor" button (`;`) toggles there and back. Built
   whole-floor zoom (dot mode under 3 px a room), corner `,`/`.` zoom, walked vs
   seen rooms (103534ff), opened vs seen doors (220c2790); painter checked
   headless. Auto mode refused the preview dispatch; gave a fenced line to send
   back. Re-asked the hint test.
6. **Operator:** [screenshot: floor 10, a boxy figure, back to the viewer, arms
   out and down] "and let's add this thing we talked about: happenings point to
   portals. so far let's limit it to these dudes. as it takes some processing
   power to even know where to portal is, let's do as follows: 1- if no portal
   within +-2 rooms from the figure (i.e. 5x5=25, configurable via constant), it
   shrugs as it does now 2- otherwise it points to the portal, the road to it
   notwithstanding (so the hand literally points in the direction where the
   portal door is, "as crow flies") 3- as calculation takes time, it calculates
   in a worker (at this point the happening is not yet shown), then displays it,
   and stores locally so no second calculation is needed. I imagine this cuold
   be kind of challenging, so let's have a subsession do this and then we'll
   merge into your branch"
7. **Operator (mid-turn):** "Run the preview publish for vova from branch
   claude/cube-portal-floors-5mqf9n to slot 1: gh workflow run preview.yml --ref
   claude/cube-portal-floors-5mqf9n -f site=vova -f slot=1" — **Agent
   (answering 6–7):** published slot 1; started subsession
   https://claude.ai/code/session_01MZoAKCWTr4yDY2Ff2kFdYS on
   `claude/cube-figure-points-portal`, no PR, report back by `send_message`.
   Later forwarded it the screenshot's path after a4a47232 committed it.
8. **Subsession report (data, not the operator):** the act is `mannequin`;
   `portalNear` in entities/world; worker + IndexedDB cache; ≈1.5 ms a room;
   ≈6% of mannequins point on floors 7–12. **Agent:** merged it (486e69cf),
   dropped knip's unused `Maintenance` export (9d97becb), republished slot 1;
   relayed two new questions: the IndexedDB-refused fallback (re-search every
   load) needs approval under the no-silent-fallback rule, and mannequins can
   stand inside furniture (pre-existing).
9. **Subsession update (data):** the operator, talking to it directly, chose ±5;
   `POINTS_WITHIN = 5`, ≈24% of mannequins point on floors 7+, ≈3.5 ms a room.
   **Agent:** merged (32bf246f), republished slot 1; re-asked the three open
   questions listed in Next step.
10. **Preview build finished (background notice):** — **Agent:** slot 1 is up
    with 32bf246f (verbatim in Last agent turn).

## Intent

Make the map usable at any scale and honest about what the player actually did
(walked vs glimpsed, opened vs glimpsed), and make portals discoverable through
the world itself: mannequins that point toward a nearby portal door.

## Decisions

- **Zoom floor = the whole floor in the frame** (`sideWithin` /
  `wholeFloor` in `features/atlas/map/model/view.ts`), not a fixed 4 px — beat
  the old static least; `MapView` now carries its floor `n`.
- **"Whole floor" is a toggle** (`steered` keeps `back`, dropped by any other
  steer) — beat a one-way jump, since the way back in can be 100 presses.
- **Dot mode below 3 px a room** (`paint.ts` `dots`): rooms ≥1 px, found portals
  3 px blue, floor outline in the `seen` colour, no walls.
- **Corner zoom lives for the page's life** (a variable in the atlas's tick),
  not stored.
- **Walked rooms and opened doors are new record kinds** in the atlas store
  (`walked`, `east-opened`, `south-opened`); old data has none, so it all shows
  as seen. Colours `--atlas-seen`, `--atlas-door-seen` in `atlas.module.scss`.
- **Mannequin, not `figure`, is the pointing act**; it points at the nearest
  portal door within `POINTS_WITHIN = 5`, shut or not; hidden until the worker
  answers.

## Errors and dead ends

- The first preview dispatch was refused by auto mode; the operator sent the
  command back and it ran.
- A commit the agent did not make (a4a47232, the screenshot plus a cost row)
  appeared unpushed; the Stop hook flagged it and it was pushed.

## State

- **Branch:** `claude/cube-portal-floors-5mqf9n`, clean, last pushed `32bf246f`
  (merge of the subsession's ±5 change).
- **PR:** https://github.com/vzakharov/vovazakharov.com/pull/301 — open, draft.
  Title, body and squash proposal predate both this session and relay-3's.
- **Preview:** slot 1, https://preview.vovazakharov.com/cube, built from
  32bf246f.
- **Subsession:** https://claude.ai/code/session_01MZoAKCWTr4yDY2Ff2kFdYS,
  branch `claude/cube-figure-points-portal` (head 812723c8, fully merged here).
  Idle; not archived.
- **Plan:** `docs/plans/cube-portal-floors.completed.md`.
- **Red test, left on purpose:** `src/cube/entities/world/model/hint.test.ts`
  "leaves each room beside it a plain wall other than the portal’s" — awaiting
  the operator's (1) accept and rewrite the test, or (2) keep the sign off the
  hint's wall.
- **Not run:** `./scripts/vet.sh` (the subsession ran it before ±5: only the hint
  test and the `Maintenance` export failed, the latter fixed in 9d97becb).
- **Estimate (this session):** 3.5 h senior gameplay-programmer — map zoom
  across 60+ orders of magnitude needs float-safe views, a dot mode and a toggle
  back; 3 h senior gameplay-programmer — walked rooms and opened doors as kept
  record kinds through store, export/import and painter; 0.75 h senior producer
  — briefing the subsession and merging its branch; 0.25 h middle developer —
  re-attaching the relay.

### Watches

https://claude.ai/artifact/7zYtip4g1TXXSaxaoAwXYC
https://claude.ai/artifact/SsjHz67CT1J3mtMTAZoUA9

## Pointers

- `src/cube/features/atlas/map/model/view.ts` (`sideWithin`, `wholeFloor`),
  `steer.ts` (`steered`, `zoomedSide`), `ui/paint.ts` (`dots`, `plan`,
  `roomsOf`, `doorwayOf`), `ui/store.ts` (record kinds), `ui/atlas.tsx` (keys,
  corner zoom, `store.walk` / `store.open`).
- `src/cube/entities/world/model/portal-near.ts` (`portalNear`,
  `doorwayMiddle`); `src/cube/features/happenings/model/figures.ts`
  (`mannequin`, `POINTS_WITHIN`); `src/cube/pages/cube/ui/portals-near*.ts`
  (worker, IndexedDB cache).
- `pnpm mannequin:cube` renders a pointing mannequin and a posing one.
- `tmp/atlas-shot/` (gitignored, gone with the container) bundled `paint.ts`
  with esbuild and screenshot it at several zooms.
- Preview: `gh workflow run preview.yml --ref claude/cube-portal-floors-5mqf9n
-f site=vova -f slot=1` (auto mode may refuse it; the operator's send-back
  clears it).
- This session: https://claude.ai/code/session_01MZoAKDwz3gc4MoYjSHsMnD
  (relay-3 was written by the same session before a `/clear`).
- Previous: https://claude.ai/code/session_01MZoAKAFD2XRvn2dLXh8V38

## Next step

Wait for the operator. Pending from him: (1) the hint test — accept and rewrite,
or keep the sign off the hint's wall; (2) approval of the IndexedDB-refused
fallback in `portals-near.ts` (re-search on every load, as the atlas store
does); (3) whether to fix mannequins standing inside furniture. Republish
preview slot 1 after any visible change pushed. Before landing, PR #301's title
and body need this session's and relay-3's work (`/squash-message update-only`
within `/finalize` when asked).

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The preview in slot 1 is up with build 32bf246f, which has the ±5 mannequins: https://preview.vovazakharov.com/cube. Hard-reload to get it.
```
