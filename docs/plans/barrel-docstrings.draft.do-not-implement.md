> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# A docstring on the barrels that gather most

The operator's ask: "I want every barrel module (index[.<...>].ts) to have a
module-level docstring, because individual jsdocs to functions etc. can only get
you this far. MASD splitting everything into semantic chunks has already
prepared the groundwork for getting each "barreled" group to be meaningful, so
all that's left is to describe them all".

Added while this was being written: "also a linter rule ofc", and "each
docstring can be really short, one paragraph (maybe also controlled by a rule to
not be too long)". Added in review: `src/` alone, the barrels over a single
module left out of round 1, and "let's histogram the number of reexports per
barrel and handle the "obvious cohort" first […], then see about the others".

This PR is round 1.

## The histogram, and where round 1 stops

`src/` at f08e61f9c holds 500 barrels, which re-export from 1,427 modules. By
how many modules each gathers:

| Modules | Barrels | This many or more | Share of all barrels | Share of all re-exported modules |
| ------- | ------- | ----------------- | -------------------- | -------------------------------- |
| 0       | 6       | 500               | 100%                 | 100%                             |
| 1       | 257     | 494               | 99%                  | 100%                             |
| 2       | 97      | 237               | 47%                  | 82%                              |
| 3       | 41      | 140               | 28%                  | 68%                              |
| **4**   | **20**  | **99**            | **20%**              | **60%**                          |
| 5       | 19      | 79                | 16%                  | 54%                              |
| 6 to 54 | 60      | 60                | 12%                  | 48%                              |

It is Pareto's shape, and the bend is at four: each step up to there more than
halves the count, and from there on it barely falls (20, 19, 15). **Round 1 is
the barrels over four modules or more**, a fifth of them holding three fifths of
what is behind barrels (question 1).

Of those 99, 77 are `index.ts`, 14 `index.node-safe.ts`, 1
`index.server-only.ts` and 7 `index.test-only.ts`. The last 7 are left out
(question 2), so **92 docstrings: 89 new, 3 rewritten**.

The count is of modules, not of names: a barrel over one module of 40 names is
still a single file that can describe itself.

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
   - **missing** — a barrel named by `PUBLIC_API` that re-exports from four
     modules or more, and whose first thing is not a `/**` block with prose
     outside its tags;
   - **more than one paragraph** — a blank line or a list inside the docstring;
   - **too long** — over 320 characters, counted with the line breaks and the
     `*` gutter taken out, so rewrapping never changes the verdict.

   The last two hold for any barrel in `src/` that has a docstring, required or
   not. The four is one constant, so a later round lowers a number. A barrel
   that grows to four modules is asked for its docstring in that same change.

   Each message says what to do and points at `barrels.md`; none asks for a word
   about the suffix. No autofix: a generated docstring is what the rule exists
   to keep out. It is written first and switched on in the last commit, so every
   commit before it lints clean.

3. **The docstrings**, one commit per app, ancestors before descendants, since a
   descendant's docstring names the ancestor's noun — `src/masd.json`'s own
   order. Within an app, bottom layer first and nested barrels before the one
   that gathers them.
   - Each is written from the slice's code and its leaves' docstrings, never
     from the export list alone.
   - After each folder of siblings, their docstrings are read side by side,
     without the code: two that could be swapped unnoticed are both rewritten.
     The 15 suffixed ones are also read together, against the test above.
   - A slice nobody can describe in one sentence is a finding about the cut. It
     gets the most honest docstring available and a line in the PR body; no code
     moves in this PR.
4. **The docstrings 12 barrels already have.** Three are in round 1 and only
   describe their suffix, so they are rewritten: `blog/shared/content`,
   `kernel/shared/config` and `music/shared/catalogue`, all `node-safe`. Of the
   nine under four modules:
   - four say nothing but the suffix and lose it: `basilisk/entities/case` and
     `kernel/shared/i18n` (`node-safe`), `kernel/shared/config` (`server-only`),
     `music/shared/catalogue` (`no-browser`);
   - `maya/pages/whisper`'s `node-safe` keeps only the half that is its own,
     that every import behind it spells its extension;
   - `clip/entities/puppet` and `kernel/shared/typings` run past one paragraph
     and are cut to one, puppet's list of calls going to the JSDoc of the
     functions it lists;
   - `clip/pages/horowo-clip` and `island/pages/island` stay as they are.
5. **Switch the rule on.**

It is taken whole, in one session and one PR: the slices share one voice, and
the rule can only go on once the last of the 92 is done.

**The check that no code changed**: with comments stripped, every barrel is
byte-identical to `main`'s. A throwaway script in `tmp/` compares them, lists
any two barrels carrying the same docstring, and lists every suffixed barrel's
docstring that says script, bundler, browser, server, client or test, for a
second look.

**Written in this session's own model, not handed to a cheaper one**:
`.claude/skills/go/delegation.md` keeps a sub-task that needs judgement, and
here the judgement is the whole of the work.

## Left for a look after round 1

The barrels over one, two and three modules (257, 97 and 41), and
`index.test-only.ts`. Whether they get docstrings at all is the operator's call
once round 1 can be read; nothing is filed for it. Until then a group can be
described in part: `nature/shared/`'s `sea`, `seaface` and `shore` name `swell`
and lean on it, and `swell`, over three modules, says nothing of itself.

## What it costs

- **Open PRs that add a barrel of four modules or more fail lint after merging
  `main`**, until they describe it: #331 adds 33, #249 three, #278 two. A PR
  that edits a described barrel's first lines gets a small conflict there; #249,
  #278, #306, #331 and #334 edit barrels of that size.
- **A docstring can go stale**, and no checker sees it. Leaving out inventories,
  importers and mechanics limits that to a change of the noun itself, and
  `barrels.md` asks for the reread. The rule arrives once a session, at the
  first barrel opened, not again at each edit.
- Nothing ships: the squash is a `docs:`, which deploys no site.

## DRY notes

- **The barrel names** come from `PUBLIC_API` and `TEST_API` in
  `eslint/masd-graph.ts`; the rule keeps no list of its own. `barrels.md`'s
  `paths:` are globs in a frontmatter that can import nothing, so they match any
  `index.*.ts` rather than spell the four names again.
- **The rule's test** has the same shape as `sub-slice-entry.test.ts`'s
  `reports` helper, a dozen lines each rule test in that folder writes for
  itself. It is copied once more here: extracting it means rewriting the other
  rule tests, which is a change of its own.
- **The suffixes' definitions** stay in `masd.md` alone; the rewrites remove
  every copy a barrel holds.
- **Barrel against leaf**: a fact is said once. Identity and borders go in the
  barrel, mechanism in the leaf. A leaf's header that says only what the slice
  is moves up instead of being said twice.
- **The convention** lives in `barrels.md`; `masd.md` and the lint messages
  point at it.

## Questions, each with the recommendation already in force

1. **Where round 1 stops**: (a, recommended) four modules or more, 92
   docstrings, at the bend of the histogram; or (b) three or more, 36 further,
   which covers 68% of re-exported modules instead of 60% and brings in `swell`,
   `sand`, `sky` and `outdoors` beside their described neighbours.
2. **The 7 `index.test-only.ts` of that size**: (a, recommended) no docstring.
   What such a barrel holds is whatever the tests happened to need, so there are
   only two things to say of it, the suffix's meaning and a list of its exports,
   and both are banned above. Or (b) describe them too, and accept lists.
