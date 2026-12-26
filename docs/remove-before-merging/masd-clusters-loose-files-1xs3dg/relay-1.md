# Relay 1 — `masd:clusters` past a file only the barrel imports (parked)

## Standing constraints

- "Before cutting anything, show the operator the list with a recommendation for
  each and ask which to cut in this change."
- "Never add a `masd-disable` marker without their yes."
- "Check whether other sessions have open branches touching `src/cube` before
  moving files there."

The first is half met: the list was shown and the question asked. No answer has
come, so nothing may be cut and no marker added yet.

## The conversation

1. **Operator** (the session's opening prompt):

   > `pnpm masd:clusters` (`scripts/masd-clusters.ts`) has a blind spot. Read
   > `.claude/rules/masd.md` and `scripts/masd-check.README.md` first.
   >
   > **The hole.** In `unitClusters`, a candidate is dropped unless
   > `connected(stays, imports)`: the non-barrel files left behind must import
   > each other into one piece. If the unit already holds a file connected to
   > nothing but its barrel, the leftover can never be one piece, so every
   > candidate in that unit is dropped, whatever its gain. In
   > `src/cube/pages/cube` that file is `lib/cube-metadata.ts`, imported only by
   > the slice's `index.ts`. The check then reports nothing for a slice of about
   > 169 files.
   >
   > **What the condition is for.** It keeps a cut from going around a unit
   > rather than through it: `blind-test` once had a `quiz/` that left only a
   > wrapper and the router's `metadata` above it. The fix has to keep refusing
   > that case.
   >
   > **A fix that was tried and worked in an experiment.** Count the connected
   > pieces of the unit's non-barrel files once. Drop a candidate only if what
   > stays is in more pieces than that, or has no piece of at least two files.
   > On the code as of 25 Dec 2026 this flags 12 of 327 units:
   > `clip/pages/horowo-clip`, `cube/features/decor/room`,
   > `cube/features/voice`, `cube/pages/cube` (9 clusters, 98 files, the largest
   > rooted at `ui/cube-canvas.tsx` with 61),
   > `hide-and-seek/pages/hide-and-seek`, `island/pages/island` (the two
   > painters, 69 and 43 files), `maya/entities/maya`,
   > `mushrooms/entities/landscape`, `mushrooms/features/insects-fly/perch`,
   > `mushrooms/features/play-flowers`, `mushrooms/pages/mushrooms`,
   > `tsim-demo/pages/tsim-demo`.
   >
   > **What to do.** Fix the condition, add tests for both the loose-file case
   > and the `blind-test` case, update the script's header and the README's
   > section on clusters. The check is a gate in `./scripts/vet.sh`, so it goes
   > red on those 12 until each is cut into sub-slices or carries a marker the
   > operator approves. Before cutting anything, show the operator the list with
   > a recommendation for each and ask which to cut in this change. Never add a
   > `masd-disable` marker without their yes. Check whether other sessions have
   > open branches touching `src/cube` before moving files there.
   >
   > Done when the check reports honestly, its tests cover both cases, and the
   > full vet is green with the cuts the operator chose.

   **Agent:** fixed the check and pushed it, changing the suggested condition in
   one place; showed the twelve units with advice for each; asked three
   questions — whether to cut the six advised, whether to add a marker to each
   of four, and how the cube's two units should wait. (verbatim in Last agent
   turn)

2. **Operator:** "let's park"

   **Agent:** this summary.

## Intent

An honest gate: `masd:clusters` reports every cluster it should, and the full
vet is green because the flagged units were cut or deliberately spared, not
because the check looks away. The operator chooses the cuts.

## Decisions

- **The condition is tighter than the one in the prompt.** What a cut leaves is
  read inside the piece the cluster is cut from (a piece: non-barrel files
  joined by imports): at least two files, still in one piece. Where the cluster
  is its whole piece, some other piece has to hold two files. The prompt's
  version lets a big unrelated piece vouch for a thin cut; on
  `mushrooms/entities/landscape` it asked for `paint-moon` to be cut from under
  `moon-view`. Both versions flag the same units. The operator has been told and
  has not objected or agreed.
- **No plan at the start, a paused one now.** The fix was one function; the plan
  file exists because the cuts wait on an answer.
- **The branch was renamed** from `claude/sharp-archimedes-1xs3dg`, whose remote
  ref is already gone.
- **Proposed, not approved — one marker per unit.** A marker in a cluster's root
  spares that root alone, and the next candidate then surfaces: 25 for
  `cube/pages/cube`, 7 for `cube/features/voice`. The proposal is to let the
  check accept a marker in the unit's `index.ts`, temporary and naming an issue,
  for those two. It is not built, and no issue is filed.

## Errors and dead ends

- The prompt's 12 of 327 did not reproduce at first: this branch starts from
  `4484965057`, where it is 11 of 321. The restroom PR (#329) merged during the
  session and brought `cube/features/decor/room` and the 169-file cube page, and
  `main` at `f08e61f9c3` gives 12 of 327.

## State

- Branch `claude/masd-clusters-loose-files-1xs3dg`, everything pushed; before
  this summary its head was `210abfb53f`. No PR. One commit behind `main`
  (`f08e61f9c3`), so `decor/room` is not on it yet.
- `6affaaff05` is the fix: script, header, tests, README. Its 12 tests pass,
  lint, types and format are clean on the touched files. The three new tests:
  the old condition fails the loose-file one, the prompt's condition fails the
  thin-cut one. The full vet has not run, and `masd:clusters` is red by design.
- Plan: `docs/plans/masd-clusters-loose-files.paused.md`, with the table of
  units, marker counts, branches in the way and what is left.
- `/polish` and `/pr` have not run; they follow the cuts.
- #331 (arcade, draft) and #332 were both open when this was written. Under the
  fixed check #331 also flags two units of its own,
  `arcade/pages/arcade/hall` and `arcade/widgets/machine/painter`.
- `.claude/artifacts/scripts/masd-clusters.ts`, vendored from
  `vzakharov/muthur`, still has the old condition. It was left alone, its home
  being the source.
- Estimate, this session's own work only: 3 h senior developer, 1 h senior
  architect. The cuts are not in it.
- Nothing running: no CI, no PR subscription, no scheduled task, no watches.

## Pointers

- `docs/plans/masd-clusters-loose-files.paused.md` — the work left, by unit.
- `scripts/masd-clusters.ts` — `piecesOf` and `leavesUnit` are the fix.
- `scripts/masd-check.README.md` § "A cluster is a dominator subtree" — why each
  wider reading lost.
- `.claude/rules/masd.md` § "Sub-slices" — a unit holding a sub-slice holds only
  sub-slices, so a cut moves the whole unit.
- `pnpm masd:clusters` prints each cluster's files and what it takes from the
  rest, once `main` is merged in for the current numbers.
- `gh api repos/vzakharov/vovazakharov.com/pulls/331 --jq .merged_at`, and 332,
  say whether the cube is free; `claude/cube-rescue-foc-8EhGS` has no PR, so
  look at its last commit.
- This session's transcript:
  https://claude.ai/code/session_016Z4TKoEa26kZzLd1rBQXXD

## Next step

Wait for the operator. Three questions are pending, worded in full in Last agent
turn:

1. Cut the six units advised (clip, hide-and-seek, tsim-demo, the mushrooms
   page, perch, the island), or leave the island out?
2. Add a `masd-disable` marker to each of the four advised (maya, play-flowers,
   landscape, `decor/room`)?
3. Let the cube's two units wait behind one temporary marker each, which the
   check first has to learn to read in a unit's `index.ts`, or hold the PR until
   the cube branches merge?

Once they answer, `/go` resumes the paused plan with the answer recorded in it.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Morning, Vova. This asks for a code change, so it's rung 1 and goes to `/task`. I'll start the keepalive watcher, then the reading you asked for.

Each new test earns its place: the old condition fails the loose-file one, and the as-tried condition fails the thin-cut one. I'll fix the lint error, commit and push.

The old remote ref is already gone, so there's nothing to clean up there. Next is the list for you: what each flagged cluster actually is, and which open branches touch each unit.

PR 329 (restroom) was open a few minutes ago and is missing from the list now, so I'm checking whether it just landed.

That's everything the question needs. Before asking, I'll park the state on the branch so your answer can be picked up from there.

The check now sees past a file that only the barrel imports, and the fix is pushed. No files have moved: which units to cut is your call, below. The checker's 12 tests pass. I haven't run the full vet, since it can only go red until you choose.

**I changed your condition in one place.** The version you tried would tell `mushrooms/entities/landscape` to cut `paint-moon` out from under `moon-view`, leaving `moon-view` alone on top. That is the `blind-test` mistake again, and it got through because an unrelated 22-file piece in the slice counted as "a piece of at least two files". I now judge what's left only within the piece being cut. The flagged units are the same, minus that one false cluster.

Your 12 of 327 matches `main` now that the restrooms PR has merged. Cutting any part of a unit moves all of it, because a unit with one sub-slice may hold nothing but sub-slices.

| Unit | Files | What the check found | My advice |
|---|---|---|---|
| `clip/pages/horowo-clip` | 31 | shot list, player, page | cut |
| `hide-and-seek/pages/hide-and-seek` | 21 | the game, the settings panel | cut |
| `tsim-demo/pages/tsim-demo` | 13 | the race | cut |
| `mushrooms/pages/mushrooms` | 39 | the scene, opening a saved meadow, layout | cut |
| `mushrooms/features/insects-fly/perch` | 11 | fireflies, line of sight | cut |
| `island/pages/island` | 162 | two painters (69 and 43 files), three small ones | cut |
| `maya/entities/maya` | 9 | plate label and its Roman numerals | marker: two files, not worth splitting nine |
| `mushrooms/features/play-flowers` | 10 | key input and chord fingers | marker: all one instrument |
| `mushrooms/entities/landscape` | 29 | raindrops | marker: the rest of the rain is tangled with the backdrop |
| `cube/features/decor/room` | 8 | the welcome and its pen | marker: the gain is almost nothing |
| `cube/features/voice` | 26 | lines, cries, utterance, calls | cut later |
| `cube/pages/cube` | 169 | 9 clusters, the canvas alone 61 files | cut later |

**The two cube units should wait because other branches are editing them:**
- [#331](https://github.com/vzakharov/vovazakharov.com/pull/331) (the arcade) changes 108 files of the cube page and 27 of the voice.
- [#332](https://github.com/vzakharov/vovazakharov.com/pull/332) changes 28 files of the cube page.
- `claude/cube-rescue-foc-8EhGS` has no PR, but was committed to today and changes 112 files of the cube page.

The island has one overlap: [#287](https://github.com/vzakharov/vovazakharov.com/pull/287), a draft untouched since 16 November, changes 26 of its files. The arcade PR will also go red once this lands, on two new units of its own: `arcade/pages/arcade/hall` and `arcade/widgets/machine/painter`.

**Questions**

1. Do I cut the six marked "cut" in this change? I'd do all six, one commit each. If that's too much to review at once, leave out the island.

2. Do I add a `masd-disable` marker to each of the four marked "marker"?

3. How should the two cube units wait? A marker hides only one cluster, so silencing them today would take 32. I'd rather let the check accept one marker in a unit's `index.ts`, and put a temporary one on each, naming an issue to cut them once those branches land. The catch is that both units go unchecked until then, though this time it says so on the door. The alternative is to hold this PR until the cube branches merge.
```
