> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Cut the cube world's rules out of `app/live`

`src/cube-backend/app/live/` holds the world's business rules because no check
looks inside an app layer. The rules move to an entity, a feature and a widget,
`app/live` keeps the wiring, and `masd:clusters` learns to look there.

No behaviour changes, and it lands as a `refactor:`, which publishes nothing.
One session's work, so it is not split.

## The cut

An order is the noun most of these rules share: it is what a signed-in player
tells the world to do, checked and carried out in one synchronous run. So orders
are one feature, cut inside by what the order is about. The rules that only read
and write the ledger go to the ledger. The `World`, where orders, beings and
bodies meet, sits above all three.

```
shared/sql/                 + commits.ts      a transaction, and what waits for it to hold
shared/session/             + serving.ts      the `Serving` type, today in app/api
entities/ledger/model/      + gift.ts         the day's gift
                            + tending.ts      a drawing hidden, retired or redrawn
                            + undoing.ts      a player's entries undone, their scores taken off
features/orders/
  floor/      the world as an order finds it, who gives one, and the till: charged, bought, levied
  lots/       buying a room, going home to it
  matches/    taking a matchbox, striking a match, lighting a mannequin
  drawings/   picking up a pen or a sheet, pinning a drawing
  taxes/      the tax on turning up: owed, settled, the way back, what is too near to be taxed
  scores/     recording a score
  order/      any order, readied: the switch over the six above, with rising and free cubles
widgets/world/model/
              world, parts, players, figures, chronicle, reaching, forgetting
            + mannequins.ts   what an order may light, over `happenings` and `beings`
              migrations/, and every test that stands a world up
app/live/     live-cube.ts, socket.ts, waker.ts, asked.ts, index.ts, waker.test.ts
```

`entities/presence`, `entities/account` and `features/beings` stay as they are.
`LiveCube` stays in `app/live/live-cube.ts` under its own name, so
`backends/cube/index.ts` and `wrangler.jsonc` are untouched.

### Why orders are one feature and not five

Every one of them pays through the till, and the till reads the cube's prices
from `cube/entities/world`. An entity may not import that, since the same layer
in a parent app is sideways, so the till can be no lower than a feature. Two
features may not import each other either, so whatever pays has to share a slice
with it. `features/beings` is cut the same way, for the same reason.

### Why `World` is a widget

It reads `features/beings`, and a block that reads a feature is a widget. A
widget with no UI has a precedent in `hide-and-seek/widgets/round`. It cannot
stay in `app/live` and leave only wiring there: it decides who is dead, who is
told, and where a player is last known.

### What crosses the layers by injection

A feature may not read `cube/features/happenings` or `features/beings`, which
two orders do today. The `World` hands them what they need, as it is already
handed `lyingIn` and `penIn`, and as `sensed(showerIn, …)` hands beings their
showers:

- **`sheetIn`** — `happenings`' own function, passed as it is.
- **`mannequinIn(setting)`** — answers, for a moment and the mannequins already
  out, the beat of the one standing there and a call that sets it alight.
  `widgets/world/model/mannequins.ts` works out its feet and yaw and calls
  `beings.ignite`, so the order never sees `Lit`. The nearest portal is still
  found before the synchronous run, where it is now.

`Floor` loses `ignite` and `settle`: the first goes behind `mannequinIn`, the
second belongs to the chronicle, which only `reaching.ts` asks for it. The
constructor's `WorldParts` does not change, so neither does the test kit's
`standing()`.

## Order of work

1. **The check first**, run against today's tree. Its output goes in the PR, as
   the proof that the old layout fails.
2. **Below**: `shared/sql`, `shared/session`, `entities/ledger`. The ledger's
   barrel gets the docstring it lacks today. `WithLedger` and `WithWrite` sit in
   `ledger.ts`: in a file of their own, `ledger.ts` with its table reads as a
   cluster.
3. **`features/orders`**, moved with `git mv` and split where the tree above
   splits, each barrel opening with its docstring.
4. **`widgets/world`**, then `app/live`'s imports.
5. **Docs**, below. Then `/polish` and `/pr`.

Writes keep their order inside every transaction. The one function split across
layers is `forgets`: the ledger's `undoes` runs first, then the beings' release,
`ledger.drop`, `struck` and `owed`, as now.

## Tests and migrations

**22 of the 24 tests stand a whole world or its real tables up**, so they go
where both are, `widgets/world/model/`, with the four kits. In a lower slice
they would import upward. The two others: `waker.test.ts` stays in `app/live`
beside `waker.ts`, and `gift.test.ts` tests `entities/ledger` but needs the
object's tables, so it goes with the migrations too. No assertion changes, only
imports: `settingAt`, `rolled` and `WIRE_S` come from `features/orders`, the
test-only ones by `index.test-only.ts`.

**The migrations directory moves with them, file for file.** drizzle's migrator
reads each entry's index and timestamp from the journal and no path, so a
deployed object sees nothing. Three places name the path:
`migrations-codegen.ts`, `eslint.config.ts` and `.prettierignore`.
`pnpm db:cube:codegen` must then write nothing, which vet runs anyway.

## The check

`masd:clusters` gets a third kind of unit, a segment of an app layer. The search
for a cluster is unchanged; three rules around it differ, because a cluster
there moves down a layer rather than into a sub-slice beside the rest:

- **A segment is one unit whatever its folders.** `sliceOf` stays as it is, so
  `check:masd` and the sub-slice checks are untouched; `slice-graph.ts` gets a
  separate `appSegmentOf`. Were folders read as sub-slices, moving the old rules
  into `app/live/rules/` would hide them.
- **No cluster is excused as whole parts.** That exemption means "the tree has
  already cut here", which a file lying loose at a root never meant. In slices a
  loose file stops counting as a part of its own as well.
- **What is left may be thin.** One wiring file over fifteen of rules is the
  case to catch, not one to let through.

The advice differs too: move the cluster to a slice below, by § "Cutting a
domain into slices". App segments get a summary line of their own, so what the
existing tests assert stands. A `// masd-disable cluster` marker works there as
it does in a slice.

Tests, in `scripts/masd-clusters-app.test.ts`, each on a throwaway tree:

- rules lying loose under the wiring fail, with the new advice;
- the same rules in a folder of the segment fail;
- the same rules under a single wiring file fail;
- a segment of wiring alone passes, and so does a marked root;
- a cluster in `shared` is not reported.

Docs: `.claude/rules/masd.md` (the checkers' list, § "Layers" on what `app` is
for, § "Sub-slices"), `scripts/masd-check.README.md` (why app segments are read,
and why by their own three rules), and the headers of `masd-clusters.ts` and
`slice-graph.ts`.

## Measured in a scratch copy

- **Today's layout, new check**: one hit in 21 app segments, `app/live`, with
  `world.ts` and 14 more files, ΔQ 0.17. No slice or sub-slice is newly flagged.
- **This cut, as a skeleton of its imports**: no cluster, no insignificant slice
  or sub-slice, no promotion, no import cycle.
- **Not yet run on it**: ESLint's boundaries, Steiger, `type-overlap` and the
  types themselves, which need the real code.

## Open pull requests over the same files

All three fit the cut as drawn. What differs is how each survives the move:

- **#350** (refunds) adds `credited` to `floor.ts` and calls it from `gift.ts`,
  `tending.ts` and `orders.ts`. It reads only the ledger, so it goes to
  `entities/ledger` with the first two.
- **#349** (slanted walls) edits `orders.ts`, `arriving.ts`, `world.ts` and
  `live-cube.ts`. Its `mannequinFeet(setting, …)` lands in `mannequins.ts`, its
  `lotMount` in `orders/lots`, its change to `arrived` in `orders/taxes`.
- **#334** (schema names) renames identifiers across files that move whole,
  which git carries over by itself, `Serving` and `parts.ts` apart.

`orders.ts` splits into six sub-slices, and git follows a rename but not a
split, so whichever of this and #349 or #350 lands second redoes its part by
hand.

## Questions, each with the answer the plan already assumes

1. **Is `World` a widget?** (a) **Yes, `widgets/world`.** (b) It stays in
   `app/live` as the composition root, and the new check needs a marker on it.
2. **Do the migrations move?** You wrote that they must not change. (a) **They
   move, contents untouched**, since the tests that need them do. (b) They stay
   in `app/live`, and so do the 23 tests that read them, away from the code they
   cover.
3. **Should the check read `shared` too?** With both blind spots closed there
   are 14 segments holding a cluster, not one: `blog/shared/content` was the
   only one whose cluster cuts a folder in two, so the only one seen before. (a)
   **No, not in this PR**: `blog/shared/content` gets an issue of its own. (b)
   Yes, and each of the 14 is cut or marked first.
4. **Does this wait for #349 and #350?** (a) **Yes, the move starts from a
   `main` that has both**: they change what the world does and are under review,
   and a move is cheaper to redo than a behaviour change is to re-check. (b) It
   goes first, and both are re-applied over the new layout.

### What `shared` holds

- **`blog/shared/content`** — `render.ts`, 18 files, ΔQ 0.33: everything that
  turns a document into a page (the remark and rehype plugins, the TeX
  typesetter), apart from the 14 files that say what documents there are. That
  is a real seam, a `blog/shared/render` beside `content`.
- **Three more of a size to look at**: `origami/shared/fold` (12 files, 0.27),
  `nature/shared/sea` (8, 0.31), `nature/shared/air` (7, 0.12).
- **Ten segments whose clusters are two or three files each**, several of them a
  shader and its numbers, which argue against gating `shared` by this rule as it
  stands.

## Ruled out

- **The folder moved whole into `features/live`** — fails `masd:clusters`, as
  the issue measured, and `boundaries`, since it imports two features.
- **A widget each for lots, matches, drawings, taxes and scores, over a till
  feature** — legal, but `World` could then sit only in `app`.
- **Everything in one `widgets/world`** — nothing to inject, but it is the same
  folder one layer down, with no feature or entity named for a rule.

## DRY notes

- **Reused**: the cluster search itself (`dominators`, `cutGain`,
  `takenFromRest`) serves app segments as it stands; the sub-slice machinery
  serves `features/orders`; `happenings`' and `decor`'s functions are passed in,
  never copied.
- **One home each** for the types several layers now read: `WithLedger` and
  `WithWrite` in `entities/ledger`, `WithAfter` in `shared/sql`, `Serving` in
  `shared/session`, `WithClock` in `orders/scores`. `type-overlap` holds this.
- **Left duplicated**: `maze(planted)` and its doors are worked out in `floor`,
  in `beings/course` and in `simulated-player`. Sharing them would put the work
  at module level in `cube/entities/world`, which every page of the cube loads.
- **Not extracted**: a common shape for "pick up a thing" across matchboxes,
  pens and sheets. Each has its own rule for what is already taken, and merging
  them would be a change of code this move has no reason to make.

## Verification

- `pnpm test` over the moved tests while working, `./scripts/vet.sh` at
  `/finalize`, which includes the Worker's dry-run build and the codegen.
- `git diff -M` over the tests shows imports and paths alone.
- `pnpm rehearse:cube` once, since it boots the real `LiveCube` with its
  migrations bundled, from their new path.
