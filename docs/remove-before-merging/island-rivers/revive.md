Covers: f653f842-f12f-564c-808a-a0a6507a7e75 through 2026-12-03T00:28:41.111Z

# Standing constraints

From the lead's brief (session `session_01WLCYzx9AHgVwSKJhKGdUch`), which binds this branch's session as a team member:

- "You have been routed: do not run `/task`, `/plan` or `/go`, write no plan file, open no pull request. Your branch is `claude/island-rivers` […] create it and push to it only."
- `docs/plans/island-one-renderer.in-progress.md` is the lead's file: read it (§ "For every team member" binds), never edit it.
- Mine: `src/island/entities/terrain/drainage/**`, `src/island/scripts/river-maps.ts` and its `package.json` entry (`rivers:island`), `docs/remove-before-merging/frames/rivers/**`. Package 2 widens this to `src/island/entities/terrain/**`, `src/island/pages/island/lib/{tile-worker,tile-protocol,tile-pool}.ts` and whatever starts the workers, "as little as the seam needs; say in your report every file outside `entities/terrain/drainage` you touched". "do not edit the tree files."
- Every random number is rolled through `@/dice/shared/roll`, never `Math.random`.
- "Drawing the water is not in this package".

# The conversation

The session was opened by the lead's brief, not by the operator; the operator dropped in four times while it ran.

1. Operator, 23:44Z: "lol that's something worth pinning on the board 🙂" (about the first crude world-1 map). Reply: none in words; the frame was later committed as `world-1-first-crude.jpg` (af04a93d) and the lead pinned it.
2. Operator, 23:48Z: "that (the first one) was one tripophobiac nightmare 🙂 maybe climate belts' playing with zones will help too". Reply: the lake model was fixed (one lake per basin; Earth 460 puddles → 86 lakes); climate rain came later.
3. Operator, 23:53Z: "how wide are these, in km?" Reply: deferred to the next redraw, which prints km per pixel. The final report to the lead says the operator was told the line thickness is ink by discharge, not true width; no such sentence to the operator is in the dump.
4. Operator, 23:59Z: "sorry, but I don't see how the largest here can be 1.2 km. The original brief said the entire island is the size of the Europe, but if we measure say this river patch to be 1 km wide, then Europe turns out to be... around 40km?" **Never answered.** The facts for the answer: the world-1 map is 9.2 km a pixel and rivers are stamped 1–4 px by discharge, so a drawn river is tens of km of ink for a channel the model makes `6·√Q` m wide (882 m for the largest at 21,614 m³/s). The drawing exaggerates width about 30×; the island is not small.

Between those, the lead sent two messages: the 23:51Z flaw list (straight runs on flats, stepped widths, coastal stubs, speck lakes; all handled in b2a6b14b) and the 00:08Z package 2, quoted in § Next step.

# Intent

A deterministic drainage network per world for `/island` — rivers, lakes, deltas from the seed — first as a pure model judged on maps, then read by the land's height so valleys are carved without tile seams. Plausibility, not geography, is the test on Earth. Drawing water is ruled out of this branch.

# Decisions

- Sub-slice is named `drainage`, not `rivers`: the layout checker wants singular names.
- Rain is an input `(p, height) => mm/yr`; the climate-fed one is `runoff(rain, temperature)` (Turc–Pike) over `climateAt`, against a uniform default kept for the `-before` maps.
- Flats: filled ground rises by `FALL·(1 + 0.8·wander(cell))`, wander rolled per world, rather than a gradient toward the outlet.
- A hollow is a lake only if its throughflow outdoes 1 m/yr of open-water loss over its face; depth cut 40 m (120 m gave specks, 40 m alone drowned the Sahara and Antarctica).
- Closed basins are decided while the network is built, the lake grown as one body from the basin's bottom.
- The heap lives inside `drainage.ts`: split into `cell-heap.ts`, `masd:clusters` objected.
- Coastal stubs (≤4 cells into the sea, nothing joining) are culled in the map script, not the model.
- Step-4 seam design, approved by the lead ("the seam design is the one to build"): `h(p) = min(ground(p), carve(p))`, reaches as polylines with per-vertex water surface, bed and width, indexed by drainage cell (never by render tile), the whole network sent to each tile worker once. Full text: the 00:07:14Z `send_message` in the transcript.

# Errors and dead ends

- One lake counted as three, one per cell touching the spill; a test caught it.
- Earth's rivers too sparse under climate rain until the map's `least` scaled with mean land runoff.
- Known and left: world 1's lakes bunch in the central highlands; Earth's largest river is about an eighth of the Amazon and land sheds 190 mm/yr against ~300 (rain or evaporation curve, untraced); lake loss is flat, so cold lakes are undercounted.
- JPEGs are `convert x.png -quality 90 x.jpg` by hand; the repo has no JPEG writer outside a browser. The lead allows one under `src/island/scripts/lib/` "if it is small".

# State

- Branch `claude/island-rivers`, no PR (none to be opened). Head 39cf72a9 (closed basins, committed by the reviver from the predecessor's working tree after typecheck and the 10 drainage tests passed; the predecessor's own run at 00:30Z had typecheck, lint:files, format:check, masd:clusters, knip, type-overlap, check:cycles and test green). The predecessor stopped there, mid-turn, without committing, pushing or reporting to the lead.
- The lead's branch `claude/island-one-renderer-k590dv` is merged in up to 1de09a4f and has two commits since (d377c9fe, e9300fe0).
- The lead has b2a6b14b and its addendum; it has not been told of closed basins.
- Estimates: predecessor f653f842 — 12 h senior technical-artist + 3 h senior architect. Reviver — 10 h senior graphics-programmer + 4 h senior technical-artist, for package 2 items 3–5.
- Nothing running or waiting.

# Pointers

- `docs/remove-before-merging/island-rivers/revive/2026-12-02T23-40-f653f842.md` — the predecessor's conversation, one part.
- Transcript: session id `f653f842-f12f-564c-808a-a0a6507a7e75`; web session https://claude.ai/code/session_01WLCZ111UWP7u4hHozNxAKA. The lead's messages and the reports sent to it are tool results there (`ReadNotifications`, `mcp__claude-code-remote__send_message`), not in the dump.
- `src/island/entities/terrain/drainage/model/` — `drainage-grid.ts`, `drainage.ts`, `reaches.ts`, `course.ts`, `drainage.test.ts`.
- `pnpm rivers:island 1 --level 10`, `pnpm rivers:island 0` — both maps of a world in one run, PNG under `tmp/rivers/`.
- `docs/remove-before-merging/frames/rivers/` — `world-{0,1}-{before,after}.jpg`, `world-1-first-crude.jpg`.

# Next step

First, the operator's unanswered question, quoted in § The conversation item 4.

Then what is left of the lead's package 2 (items 1 and 2 are done):

- "3. **Two map artifacts to explain or fix**: on Earth a straight vertical run near 160°E in far-east Russia, and long horizontal runs along Antarctica's southern edge — the network at a face edge or the pole, or just the equirectangular drawing?"
- "4. **Cost.** The cheap sea test, so world 1 at level 10 is about a second; the build runs in a worker."
- "5. **Then build the step-4 seam**: the land's height reads the network, valleys carved, seamless across tiles and LODs, exactly as you designed […] Constraints: the page's first frame is not held up by more than about a second on an M2 Pro for world 1, and the ground never visibly re-shapes after tiles have settled (decide between building before the first tile, a coarse network first, or a cache, and say which and why); every existing look (`plain`, `swift`, `fine`) keeps working and shows the valleys; where the bed is below sea level near a mouth the sea simply enters. Trees must not stand in a channel: expose "is this place water, and how wide" as a pure query the tree placement can ask later […] a carved, dry valley must already read as a riverbed from 10 km and from 2 m. Judged on pairs shot with `pnpm shoot:island --world 1 --backend webgpu --look plain --size 1280x800 --shot <name>:lat,lon,height,heading,look`: pick two rivers on world 1 from your map (a large one and a tributary junction), each at 10,000 m, 300 m and 2 m; `-before` from the lead branch without the carve, `-after` with it."

Whether the lead session still runs, and still wants this, is not known: it was a run against a weekly limit that reset about 00:00Z. Ask the operator before building item 5.
