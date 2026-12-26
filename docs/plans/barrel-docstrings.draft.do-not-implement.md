> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# A docstring on every barrel that groups functions

The operator's ask: "I want every barrel module (index[.<...>].ts) to have a
module-level docstring, because individual jsdocs to functions etc. can only get
you this far. MASD splitting everything into semantic chunks has already
prepared the groundwork for getting each "barreled" group to be meaningful, so
all that's left is to describe them all".

Added while this was being written: "also a linter rule ofc", and "each
docstring can be really short, one paragraph (maybe also controlled by a rule to
not be too long)". Added in review: `src/` alone, and "let's histogram the
number of reexports per barrel and handle the "obvious cohort" first […], then
see about the others". Added in the session: count functions, classes and
shaders included, "because arguably these are more important to doc than say
constants"; keep the barrels over a single module; and split the writing between
"loosely connected bits (a different MASD "app" looking like a natural
zero-approximation choice)".

This PR is round 1.

## The histogram, and where round 1 stops

`src/` at f08e61f9c holds 500 barrels, 38 of them `index.test-only.ts`, which
are left out (question 1). The other 462, by how many functions each re-exports:

| Functions | Barrels | This many or more | Share of all barrels | Share of all re-exported functions |
| --------- | ------- | ----------------- | -------------------- | ---------------------------------- |
| 0         | 100     | 462               | 100%                 | 100%                               |
| 1         | 122     | 362               | 78%                  | 100%                               |
| **2**     | **54**  | **240**           | **52%**              | **95%**                            |
| 3         | 32      | 186               | 40%                  | 91%                                |
| 4         | 28      | 154               | 33%                  | 87%                                |
| 5         | 16      | 126               | 27%                  | 82%                                |
| 6 or more | 110     | 110               | 24%                  | 79%                                |

A function here is an exported value that can be called, a class, or a shader:
one `Wgsl` value counts as one, however many `fn`s its listing holds.

**Round 1 is the barrels over two functions or more**, because two is where a
barrel starts being a group. One function has a JSDoc of its own that says all
there is to say; two have nothing that says what they are together. That is half
the barrels and nearly every function behind one.

**240 docstrings: 235 new, 5 rewritten.** 211 are on an `index.ts`, 27 on an
`index.node-safe.ts`, 2 on an `index.server-only.ts`. 49 of the barrels stand
over a single module, and are in like the others: such a module can be hundreds
of lines behind two exports, and its own header speaks to whoever edits it, not
to whoever is choosing a door.

## What a barrel's docstring says

The reader is someone holding the folder's name and deciding whether what they
want is behind it. So it answers, in this order, as many as have an answer:

1. **What the group is**, in one sentence that stands alone — the noun, in the
   product's words, not a list of the exports.
2. **Where it ends**: the neighbour it is most easily taken for, by name, and
   which of the two owns what.
3. **What holds across every export** and no single JSDoc can say: a shared unit
   or frame, purity, whose left is left, what a caller must do first.

**One paragraph, at most 320 characters** — about four lines — and one sentence
is a complete docstring. Never in it: an inventory of the exports, who imports
it, or how the insides work.

**A suffixed barrel never says what its suffix means.** Scripts, bundlers,
browsers and tests are what `masd.md` defines the suffixes by, so a docstring
naming them says nothing about this slice. It says which part of the slice this
is, in the slice's own nouns, `index.ts` beside it having said what the slice
is. The test: **put it on another slice's barrel of the same suffix; if it could
still be true there, it has only described the suffix**, and it is rewritten.

**Layout**: the docstring is the first thing in the file, a blank line after it,
above any `import 'server-only'` and any `// masd-disable` marker.
`carriesMarker` searches the whole file, so the marker works from there.

### Worked examples

Written against the code, all of them barrels of round 1.

Three neighbours in `nature/shared/`, whose names alone do not separate them:

```ts
// sea
/**
 * The open sea's waves, before any shore: swell and local wind summed into one
 * spectrum, laid out as repeating tiles of height and slope. How the water
 * looks is `seaface`; the ordered train that reaches the beach is `swell`.
 */

// seaface
/**
 * The sea as it is drawn: the surface mesh, its foam, the light on and through
 * it. The shapes come from `sea` offshore, and from `swell` and `shore` toward
 * the beach.
 */

// shore
/**
 * What the swell does where the water shallows: it slows, bends to the beach,
 * breaks, and runs up the sand in tongues that leave it wet. The waves that
 * arrive are `swell`'s, and how the water looks is `seaface`.
 */
```

Two slices, each with its suffixed barrel, neither of which mentions a script:

```ts
// mushrooms/entities/insect/index.ts
/**
 * The meadow's insects, butterfly, fly and bee: their genes, how each flies,
 * sits and drinks, and the paint. Where one goes next, and when, is
 * `insects-fly`.
 */

// mushrooms/entities/insect/index.node-safe.ts
/**
 * An insect worked out rather than painted: its genes, each leg of its flight,
 * the perch it sits on, and where on the screen that puts it and a finger finds
 * it.
 */

// kernel/shared/config/index.ts
/**
 * The site being built: its id, its settings, and the absolute and printed
 * addresses made from them.
 */

// kernel/shared/config/index.node-safe.ts
/**
 * Every site's settings, looked up by id, with none taken for the one being
 * built until `resolveSiteId` is asked; and the folders and canvas that a
 * site's rendered files are made with.
 */
```

Two of the smallest, each over a single module, the first over two functions:

```ts
// kernel/shared/http
/**
 * HTTP requests whose every failure, no answer as much as a bad status, rejects
 * with the error class the caller hands in.
 */

// cube/features/decor/restroom
/**
 * A restroom's fittings, the same each time for the same setting, and the one
 * stall a drawing can hang in. Which rooms are restrooms is `world`'s.
 */
```

A sentence or two where that is all there is to say:

```ts
// clip/shared/tape
/**
 * The clip's picture as a worn videotape: the 4:3 broadcast with its noise,
 * tears and dot lettering, and the clean film it cuts away to.
 */

// origami/shared/fold
/**
 * The folding engine: a sheet of paper taken through its steps, and what each
 * step asks of real paper and real hands.
 */
```

## Work

1. **The convention: `.claude/rules/barrels.md`**, a rule of its own scoped to
   `src/**/index.ts` and `src/**/index.*.ts`, so it arrives when a barrel is
   opened and in no other session. It carries:
   - the section above, in a few lines and with one example;
   - **the reminder**: whoever changes what a barrel re-exports rereads its
     docstring in the same edit — does the noun still cover the group, and does
     the neighbour it names still own what it says;
   - that this is the exception to `CLAUDE.md` § "Docstrings", and that
     `/tend-prose` trims a barrel's docstring but never deletes it, which its
     existence lens would otherwise do at the first `/polish`.

   `masd.md`'s "Public API per slice" gets one clause pointing there.
   `CLAUDE.md` is not touched.

2. **The lint rule**, `vova/barrel-docstring` in
   `eslint/rules/barrel-docstring.ts`, with its test. It reads files under
   `src/` alone, and reports:
   - **missing** — a barrel `isPublicApi` accepts that re-exports two functions
     or more, and whose first thing is not a `/**` block with prose outside its
     tags;
   - **more than one paragraph** — a blank line or a list inside the docstring;
   - **too long** — over 320 characters, counted with the line breaks and the
     `*` gutter taken out, so rewrapping never changes the verdict.

   The last two hold for any barrel in `src/` that has a docstring, required or
   not. Telling a function from a constant takes types, which the rule reads
   through `type-services.ts`, as three rules here already do; a type-only
   export never counts. The two is one constant, so a later round lowers a
   number. A barrel that gains its second function is asked for a docstring in
   that same change.

   Each message says what to do and points at `barrels.md`; none asks for a word
   about the suffix. No autofix: a generated docstring is what the rule exists
   to keep out. It is written first and switched on in the last commit, so every
   commit before it lints clean.

3. **The docstrings**, split as the next section says. Whoever writes:
   - goes bottom layer first, nested barrels before the one that gathers them;
   - writes each from the slice's code and its leaves' docstrings, never from
     the export list alone;
   - after each folder of siblings, reads their docstrings side by side, without
     the code: two that could be swapped unnoticed are both rewritten;
   - treats a slice nobody can describe in one sentence as a finding about the
     cut. It gets the most honest docstring available and a line in the PR body;
     no code moves in this PR.

4. **The docstrings 12 barrels already have.** Five are in round 1 and are
   rewritten by whoever has their part: `basilisk/entities/case`,
   `blog/shared/content`, `kernel/shared/config` and `music/shared/catalogue`,
   all `node-safe`, which only describe their suffix; and
   `clip/entities/puppet`, which runs past one paragraph, its list of calls
   going to the JSDoc of the functions it lists. Of the seven below the cut:
   - three say nothing but the suffix and lose it: `kernel/shared/i18n`
     (`node-safe`), `kernel/shared/config` (`server-only`),
     `music/shared/catalogue` (`no-browser`);
   - `maya/pages/whisper`'s `node-safe` keeps only the half that is its own,
     that every import behind it spells its extension;
   - `kernel/shared/typings` is cut to one paragraph;
   - `clip/pages/horowo-clip` and `island/pages/island` stay as they are.
5. **Switch the rule on.**

## Seven writers at once

The apps holding round 1 run to some 250,000 lines, more than one session can
hold, so splitting them buys accuracy as well as time: each writer keeps its own
part's code in view while it writes.

**The shared ground goes first, in the main session**: `kernel`, `shell`,
`backend`, `gpu`, `dice`, `nature` and `blog`, 31 barrels. Every other part
imports from these and none of them imports back, and once committed they are
the 31 examples the other writers take the voice from.

**Then seven parts, all at the same time**, the apps being the first cut and the
two largest split once more by layer:

| Part            | What is in it                                                     | Barrels |
| --------------- | ----------------------------------------------------------------- | ------- |
| Cube, below     | `cube`'s `shared` and `entities`, `cube-backend`, `hide-and-seek` | 30      |
| Cube, above     | `cube`'s `features`, `widgets` and `pages`                        | 41      |
| Meadow, below   | `mushrooms`' `shared` and `entities`                              | 22      |
| Meadow, above   | `mushrooms`' `features`, `widgets` and `pages`                    | 25      |
| Clip            | `clip`                                                            | 27      |
| Sites           | `music`, `maya`, `basilisk`, `unsquatted`, `vova`                 | 39      |
| Island and rest | `island`, `board`, `tsim-demo`, `origami`                         | 25      |

Leaving the shared ground and `scene` aside, a single import crosses between two
of these parts anywhere but inside the two split apps. There the upper half
leans on the lower, 429 imports in cube and 364 in the meadow, against 54 and
none the other way. That costs little: a docstring names its neighbour by the
folder's name, and that exists before anyone has described it.

**Each writer** is a subagent on this session's own model, in a worktree of its
own (`.claude/skills/go/delegation.md` § "Launching"). It starts from the commit
holding `barrels.md`, the rule and the ground's 31, reads those, writes its
part, runs the check below on it, and commits once. It hands back what the main
session cannot see in the diff: the slices it could not put in a sentence, every
border it drew with a slice outside its part, and any existing JSDoc it found to
be false, which it leaves alone.

**The main session then does what no writer can:**

- reads all 240 together, folder by folder, without the code — at 320 characters
  each they come to some 20,000 tokens — for one voice, and for two that could
  be swapped;
- puts each border beside what the other side says of it, and settles against
  the code any two that disagree;
- checks against the code every unit, frame or rule a docstring states, since
  that is the kind of sentence a caller acts on;
- reads the 29 suffixed ones together, against the test above;
- runs the lint once over everything, since seven type-aware runs at once would
  not fit this machine.

Each part lands as one squashed commit, so the branch reads as a dozen commits
rather than 240.

**On the same model, not a cheaper one**: `delegation.md` keeps a sub-task that
needs judgement in the session, and here the judgement is the whole of the work.
What is handed over is the reading, not a lower bar.

**The check that no code changed**: with comments stripped, every file the
branch touches under `src/` is identical to `main`'s. A throwaway script in
`tmp/` compares them, applies the rule's own length and paragraph tests, lists
any two barrels carrying the same docstring, and lists every suffixed barrel's
docstring that says script, bundler, browser, server, client or test, for a
second look.

## The PRs in flight

The parts are defined by app and layer, not by a list of files, because the list
will have moved: `/go` counts again when it starts, and once more after
`/finalize` merges `main`, and whatever is new is written by whoever has its
part.

**#331, the arcade, is finalized against today's `main` and should land first.**
It adds 60 barrels of round 1's size and brings two more up to it, so the total
goes to about 300 and the arcade becomes an eighth part. The other way round,
#331 would owe those 62 before it could pass lint, in a PR that is otherwise
done.

The rest are drafts, and each owes a few when it next merges `main`: #249 ten,
#278 six, #287 five, #225 three. A PR that edits a described barrel's first
lines gets a small conflict there; #249, #278, #287, #306, #331 and #334 edit
barrels of round 1.

## Left for a look after round 1

The barrels over one function (122) and over none (100), and
`index.test-only.ts`. Whether they get docstrings at all is the operator's call
once round 1 can be read; nothing is filed for it. Among those over none are the
five cube theme families (`edge`, `leisure`, `laboratory`, `dwelling`,
`workplace`), each a list of the themes in it.

## What it costs

- **A docstring can go stale**, and no checker sees it. Leaving out inventories,
  importers and mechanics limits that to a change of the noun itself, and
  `barrels.md` asks for the reread. The rule arrives once a session, at the
  first barrel opened, not again at each edit.
- **Seven writers cost more tokens than one would**, each reading the convention
  and the 31 examples for itself. One writer would instead forget the first
  slices by the time it reached the last.
- Nothing ships: the squash is a `docs:`, which deploys no site.

## DRY notes

- **The barrel names** come from `isPublicApi` in `eslint/masd-graph.ts`; the
  rule keeps no list of its own. `barrels.md`'s `paths:` are globs in a
  frontmatter that can import nothing, so they match any `index.*.ts` rather
  than spell the four names again.
- **The length and paragraph tests** are one function exported by the rule, and
  the throwaway check calls it, so a writer's check and the lint cannot
  disagree.
- **The rule's test** has the same shape as `no-export-namesake.test.ts`'s
  `reports` helper, which builds a program over a small tree of files. It is
  copied once more here: extracting it means rewriting the other rule tests,
  which is a change of its own.
- **The suffixes' definitions** stay in `masd.md` alone; the rewrites remove
  every copy a barrel holds.
- **Barrel against leaf**: a fact is said once. Identity and borders go in the
  barrel, mechanism in the leaf. A leaf's header that says only what the slice
  is moves up instead of being said twice, which matters most for the 49 over a
  single module.
- **The convention** lives in `barrels.md`; `masd.md`, the lint messages and the
  writers' brief point at it.

## Questions, each with the recommendation already in force

1. **`index.test-only.ts`**, 24 of which re-export two functions or more: (a,
   recommended) no docstring. What such a barrel holds is whatever the tests
   happened to need, so there are only two things to say of it, the suffix's
   meaning and a list of its exports, and both are banned above. Or (b) describe
   them too, and accept lists.
2. **Which lands first**: (a, recommended) #331, and round 1 describes the
   arcade along with the rest; or (b) this PR, and #331 describes its own 62.
