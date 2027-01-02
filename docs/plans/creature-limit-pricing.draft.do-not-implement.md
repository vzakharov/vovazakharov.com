> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Load `/cube` in pieces

Everybody who opens `/cube` downloads every arcade game, every floor's look, the
whole beach and every creature before the first room appears. Hundreds of
creatures are expected, at about 22 KB each, so four parts of the page come when
they are wanted instead: **the arcade games, how each floor looks, the outdoors
and the creatures**. Mannequins and revenants stay as they are: they are about 5
KB together.

With that, each creature comes to own its code. Today one creature's habits are
edited in a file all creatures share.

Sizes, compressed, measured on `main` with a bundler outside Next, so within ten
percent or so of the live page's 1,073 KB:

| Part          | Now                                       |
| ------------- | ----------------------------------------- |
| Arcade games  | ~150 KB                                   |
| Floors' looks | ~110 KB for 66, under 2 KB each           |
| Outdoors      | ~60 KB                                    |
| Creatures     | ~130 KB for 6; ~2 MB at 100, ~21 at 1,000 |

## What the player sees while a piece is missing

Cubeworks apologises when the player is refused something, and says nothing when
they are about to be surprised.

- **An arcade cabinet shows static**, then today's self-test, then its game. It
  offers no play until the game is there, and makes no sound.
- **A creature is not out.** Its drawing stays on its paper; nothing of it is
  seen, heard, wet or playing. When its code comes it is simply there, where its
  night has it by then. The pop is wanted, so nothing hides it.
- **A floor, a portal or the beach makes the player wait**, behind the "Loading
  your experience" sheet of
  [vzakharov/vovazakharov.com#383](https://github.com/vzakharov/vovazakharov.com/pull/383).

## The shape: a pizza, four slices

Each slice ships whole and is worth having alone, two can be worked on at once,
and each open PR in the way holds up one slice rather than all four.

**Parent: Load `/cube` in pieces.** No open issue tracks it. Its children:

1. **The arcade comes when a cabinet is seen.** Brings what the others reuse: a
   way to ask for code and carry on without it, a check that keeps such code out
   of the first download, and earlier deploys' scripts kept on the site. Touches
   next to nothing in the open PRs. **This plan specs it.**
2. **A folder for each creature.** No change for players. After
   [vzakharov/vovazakharov.com#390](https://github.com/vzakharov/vovazakharov.com/pull/390),
   which edits the shared habits file. Independent of slice 1.
3. **Creatures come when somebody gets near.** After slices 1 and 2.
4. **Floors and the outdoors come ahead of the player.** After slice 1 and #383,
   which brings the sheet and changes how rooms take a floor's look.

Related, and not closed by any of them:
[vzakharov/vovazakharov.com#236](https://github.com/vzakharov/vovazakharov.com/issues/236)
wants `check:poison` to keep heavy packages off client pages; slice 1 teaches
the same check to keep our own late code off one page.

## Slice 1 in detail: the arcade

### 1. Ask for code, carry on without it

A new helper, `later`, in `src/kernel/shared/lib/later.ts`:

```ts
/** What `load` brings, asked for by the first look at it. */
export type Later<T> = {
  /** It, or null until it is here; asks for it. */
  now: () => T | null;
  /** Resolves once it is here; asks for it. */
  here: () => Promise<T>;
};
```

- The first `now()` starts the download. A failed one is reported through
  `reportError` once per failure and asked for again by the first look after
  five seconds, for as long as somebody looks. Next's script loader already
  forgets a failed script, so asking again does download it again.
- `here()` is for whoever cannot carry on without it: scripts that take
  pictures, and slice 3's links straight to a creature. It rejects when the
  download under way fails.

### 2. The arcade's machines through it

- `src/cube/pages/cube/machines/lib/machine-code.ts` holds the one
  `later(async () => import('@/arcade/widgets/machine'))`.
- `arcade/hall/ui/arcade.ts` takes `createMachines` and `turnOf` off it, and
  `arcade-watching.ts` takes `fedTo`; their type imports stay. Until the code is
  here `offers` answers null, `take` false and `begin` null, nobody is watched
  and no cabinet calls out. Sticks and buttons are drawn as ever.
- It is first asked for when a cabinet stands in a room being drawn, which is
  where `createMachines` is first called today. Cabinets stray onto most floors,
  so asking any earlier would be asking always.
- `map/ui/still-held.ts`, which looks up whether a cabinet still holds a game,
  answers `undefined` ("not known yet", which its callers handle) until the code
  is here.

### 3. Two constants leave the game module

The cube needs `PAD` and `LANGUAGE_VERSION` from `@/arcade/entities/game`, and
through them downloads 79 KB of games' vocabulary (26 KB compressed). Both move
to `src/arcade/shared/`, `PAD` as `shared/pad`, `LANGUAGE_VERSION` with its
docstring as `shared/language-version`. Every importer follows; nothing is
re-exported from the old place. `version.test.ts` stays with the sentences it
reads, and `src/arcade/CLAUDE.md` names the new home.

### 4. Static on the glass

Drawn by the glass's own shader, `painter/glasses/lib/glass-stage.wgsl`, so that
no picture is made or uploaded for it:

- The last number of its `thrown` uniform is always 1 and read by nobody. It
  becomes the static's salt: 1 for a picture, more for static.
- `Glasses` gains `snow(id, salt)`, which has a glass drawn without a picture,
  with a dim grey for the light it throws.
- The noise is per dot of the tube, through `hash.wgsl`, and the scan lines, the
  curve and the glass's reflections apply to it as to any picture.
- The salt is rolled under `static/<machine id>/<tick>`, some twelve ticks a
  second, so two players who both wait at one cabinet see the same static. For a
  player who asks for less motion it holds still.

`src/cube/CLAUDE.md`'s rule that nothing depends on when the page was opened
gains its exception: what a page has not downloaded yet is missing from that
page alone, until it comes.

### 5. Code that comes later stays out of the first download

One careless import puts the whole arcade back, and nothing on screen would say
so. `scripts/poison-check.ts` gains a table: for a page's entry, what its plain
imports may never reach.

```ts
const LATER = {
  'src/cube/pages/cube/index.ts': ['src/arcade/widgets/machine/', …],
};
```

`scripts/lib/import-graph.ts` tells an `import()` from a plain import, where
today it lists both as one. Everybody else goes on following both, the picking
of affected tests included. Slices 3 and 4 each add their rows.

### 6. Earlier deploys' scripts stay on the site

Each deploy replaces the whole site, so a tab opened before it would ask for an
arcade that is gone, and show static until it is reloaded. The cube's workers
have this trouble already: their cabinets show "OUT OF ORDER".

- `scripts/keep-scripts.ts <out> <kept>` copies into a build's `_next/static/`
  every file of earlier builds it lacks, never over one it has, drops those no
  deploy has made for three days, and leaves `<kept>` holding the rest for the
  next run.
- `build-vova` in `.github/workflows/deploy.yml` runs it between the build and
  the upload, `<kept>` going through `actions/cache` as the last Worker bundle's
  hash already does. With nothing cached it changes nothing, and the run says
  how many files and megabytes it kept.
- Three days, because there are up to 11 deploys a day and GitHub Pages allows a
  site 1 GB; vova's last upload was 227 MB compressed. The first deploys show
  what a build really adds.

Preview sites keep one build, as now.

### Tests, and a look at it

- **Unit**: `later` (asks once, null until here, a failure reported and asked
  again after five seconds, `here` resolving and rejecting); the static's salt
  (same for the same tick, never 1, still when asked); `keep-scripts` against a
  temporary tree (copies, never overwrites, drops after three days, first run);
  `check:poison` against a tree that reaches late code plainly and one that does
  so by `import()`.
- **On screen**: `pnpm arcade:cube` waits for `here()` before its first picture,
  and gains a `static` shot with the arcade's script held back. In the built
  site: a cabinet from static through the self-test to a game; the script
  refused, then let through, with the cabinet coming alive unprompted.
- **The saving**: the live page's script sizes before and after, from a real
  build, in the PR.

## The rest, coarsely

**2. A folder for each creature.** Facts (drawing, habits, card texts, restroom)
and behaviour (its night, its cry), behind two entrances, tests included. A
script writes the list of creatures from the folders, as `pnpm styles:codegen`
does for styles. The list is handed in from the top, never reached for by shared
code, and lint stops a creature importing another or the list.

- The folders move out of the page layer, so that the server and
  `/cube/creatures` can use the facts. The one import found holding them there
  is the jukebox, for a single creature.
- `cast.test.ts`, 78 seconds for six creatures, splits into one test for each.
- Tests that look their own creature up in the full list import it instead, or
  adding a creature goes on running everybody's tests.

**3. Creatures come when somebody gets near.** Only where and when each creature
is out stays always loaded, under 100 bytes each.

- `abroad(now)` in `cast.ts` is the one list of who is out, and sight, sound,
  doors, water and music all follow it, so a creature not loaded is left out
  there. `pinned-board.ts` asks the same question before it empties a sheet.
- Far creatures are skipped by distance before anything is worked out for them,
  which a couple of hundred need for frame rate alone.
- A `#creature=` link waits for that creature, as it waits for its route today.

**4. Floors and the outdoors come ahead of the player.** What a floor is made of
(its furniture, sound and air) stays always loaded, because code all over asks
for it at once; only the text of its shader comes later.
`createPrograms().prepare()` and `outsideOnce().prepare()` are already waited
for before anything is drawn, so that is where each is asked for. Newcomers wake
on the beach, so for them the inside loads while they look at the sea.

## DRY notes

- **`later` is new.** `openAsking` keeps answers from a worker by key, `once` in
  the arcade is not asynchronous, and React's `lazy`, which `/cube/arcade`'s
  account window uses, loads components. All four pieces share `later`, so it
  goes to `kernel` rather than beside the arcade.
- **One `machine-code.ts` for the hall and the map**, so that the two cannot
  come to ask for different things.
- **The static is not the arcade's `speckle`**, though it is the same kind of
  noise: importing that would bring the arcade along. `hash.wgsl` is already
  what the cube's shaders use.
- **`PAD` and `LANGUAGE_VERSION` move**, and are not copied or re-exported: a
  re-export from the game module would bring the module back.
- **`check:poison` grows** instead of a new checker. It has the walk, the
  shortest chain and the report; #236 can add to the same table.
- **The cache steps in `deploy.yml` are repeated, not shared**: two steps of
  configuration, with other paths and keys.
- **The sheet of #383 is not copied into slice 1**, which refuses the player
  nothing but a game.

## Left out

The price of a drawing and the limit on creatures, which this branch is named
after, are still under discussion and no part of this.
