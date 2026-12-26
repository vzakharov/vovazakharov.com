> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# A docstring on every barrel

The operator's ask: "I want every barrel module (index[.<...>].ts) to have a
module-level docstring, because individual jsdocs to functions etc. can only get
you this far. MASD splitting everything into semantic chunks has already
prepared the groundwork for getting each "barreled" group to be meaningful, so
all that's left is to describe them all".

Added while this was being written: "also a linter rule ofc", and "each
docstring can be really short, one paragraph (maybe also controlled by a rule to
not be too long)".

## What there is

`main` at f08e61f9c tracks 520 `index*.ts` files:

- 500 under `src/`: 408 `index.ts`, 42 `index.node-safe.ts`, 38
  `index.test-only.ts`, 8 `index.server-only.ts`, 4 `index.no-browser.ts`. 12
  open with a docstring.
- 2 under `backends/`, 1 in `eslint/rules/`, 1 in `scripts/lib/` (documented).
- 16 under `.claude/artifacts/`, vendored from `vzakharov/muthur`. **Out of
  scope** (question 1).

So 491 docstrings to write, and 7 existing ones to bring into line:

- **Five describe the suffix rather than the slice.** The same "For `scripts/`,
  which run with no bundler…" stands on `basilisk/entities/case`,
  `blog/shared/content`, `kernel/shared/config` and `kernel/shared/i18n`, and
  `kernel/shared/config`'s `index.server-only.ts` explains why it has one
  export. `.claude/rules/masd.md` § "Rules" already defines the suffixes.
- **Two run past one paragraph**: `clip/entities/puppet`, whose list of calls
  goes to the JSDoc of the functions it lists, and `kernel/shared/typings`.

## What a barrel's docstring says

The reader is someone holding the folder's name and deciding whether what they
want is behind it. So it answers, in this order, as many as have an answer:

1. **What the group is**, in one sentence that stands alone — the noun, in the
   product's words, not a list of the exports.
2. **Where it ends**: the neighbour it is most easily taken for, by name, and
   which of the two owns what.
3. **What holds across every export** and no single JSDoc can say: a shared unit
   or frame, purity, whose left is left, what a caller must do first.

**One paragraph, at most 240 characters** — about three lines — and one sentence
is a complete docstring. So most have room for the first answer and one of the
others, whichever a reader would otherwise get wrong. Never in it: an inventory
of the exports, who imports it, how the insides work, or the suffix's
definition.

**A suffixed barrel describes its selection** — which part of the slice it is
and what that part is for — since `index.ts` beside it has already said what the
slice is.

**The barrel speaks to someone choosing, the leaf to someone editing.** 259 of
the 500 re-export a single module, whose own docstring often describes the whole
slice. There the barrel gets one sentence and the leaf keeps its detail
(question 2). A file header that says only what the slice is, and nothing about
its own file, moves up instead of being said twice.

**Layout**: the docstring is the first thing in the file, a blank line after it,
above any `import 'server-only'` and any `// masd-disable` marker.
`carriesMarker` searches the whole file, so the marker works from there.

### Worked examples

Written against the code, so they can be judged as they would land.

Three of `nature/shared/`'s five kinds of sea, whose names alone do not separate
them:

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

// water
/**
 * What water does to light, in whatever body: how much it reflects, keeps over
 * a depth and scatters back. It knows nothing of waves, so the sky and the sand
 * take it too.
 */
```

`unsquatted/pages/home/verdict` — a slice and its suffixed barrel:

```ts
// index.ts
/**
 * Whether a domain can be registered: what a lookup can answer, and the hooks
 * that ask from a component. The words an answer is shown in are
 * `verdict-label`.
 */

// index.node-safe.ts
/** The lookup without the hooks, for a script checking a list of names. */
```

`kernel/shared/config` — two of the five rewrites:

```ts
// index.node-safe.ts
/**
 * The config a script can load: which site it runs for, that site's settings
 * and routes, and the paths and canvas sizes it writes files by.
 */

// index.server-only.ts
/** What is settled once per deploy, and hydration must not evaluate again. */
```

One line each:

```ts
// cube/entities/theme/edge/one-bit
/** A hall in one bit: ink or paper, every grey a pattern of the two. */

// music/app/ui
/** What the router mounts at `/music`: the layout holding the player, and the page an address resolves to. */

// mushrooms/features/insects-fly/flight/index.test-only.ts
/** The flight as its tests question it: where a spot in the air stands, which perches a view shows, and the way off screen. */

// backends/cube
/** The cube's Worker as `wrangler.jsonc` loads it: the handler, and the Durable Object classes bound there. */
```

## Work

1. **The convention.** A bullet in `.claude/rules/masd.md` § "Rules", under
   "Public API per slice", carrying the section above in a few lines, one
   example, and the clause that `/tend-prose` trims a barrel's docstring but
   never deletes it: without that, its existence lens would delete most of them
   at the first `/polish`. Edited in place, since that rule is path-scoped.
   `CLAUDE.md` § "Docstrings" says to add one only where the contract is not
   obvious, so it gets a one-clause exception pointing there, through
   `scripts/staged.sh`.
2. **The lint rule**, `vova/barrel-docstring` in
   `eslint/rules/barrel-docstring.ts`, with its test. On a file named by
   `PUBLIC_API` or `TEST_API` it reports a docstring that is:
   - **missing** — the first thing in the file is not a `/**` block with prose
     outside its tags;
   - **more than one paragraph** — a blank line or a list inside it;
   - **too long** — over 240 characters, counted with the line breaks and the
     `*` gutter taken out, so rewrapping never changes the verdict.

   Each message says what to do and points at `masd.md`. No autofix: a generated
   docstring is what the rule exists to keep out. It is written first and
   switched on in the last commit, so every commit before it lints clean.

3. **The docstrings**, one commit per app, ancestors before descendants, since a
   descendant's docstring names the ancestor's noun — `src/masd.json`'s own
   order. Within an app, bottom layer first and nested barrels before the one
   that gathers them.
   - Each is written from the slice's code and its leaves' docstrings, never
     from the export list alone.
   - After each folder of siblings, their docstrings are read side by side,
     without the code: two that could be swapped unnoticed are both rewritten.
   - A slice nobody can describe in one sentence is a finding about the cut. It
     gets the most honest docstring available and a line in the PR body; no code
     moves in this PR. The same goes for a name exported by both a slice's
     `index.ts` and its `index.test-only.ts`.
4. **Switch the rule on**, and open
   `eslint/rules/no-inline-object-param-type/index.ts` with a docstring drawn
   from its `//` header, the autofix's details staying where they are.

It is taken whole, in one session and one PR: the slices share one voice, and
the rule can only go on once the last barrel is done.

**The check that no code changed**: with comments stripped, every barrel is
byte-identical to `main`'s. A throwaway script in `tmp/` compares them, and also
lists any two barrels carrying the same docstring.

**Written in this session's own model, not handed to a cheaper one**:
`.claude/skills/go/delegation.md` keeps a sub-task that needs judgement, and
here the judgement is the whole of the work.

## What it costs

- **Open PRs that add a barrel fail lint after merging `main`**, until they
  describe it. Eight touch barrels today: #334, #331, #306, #278, #249, #188,
  #156, #132. One that also edits a barrel's first lines gets a small conflict
  there.
- **A docstring can go stale**, and no checker sees it. Keeping out inventories,
  importers and mechanics is what limits that to a change of the noun itself.
- Nothing ships: the squash is a `docs:`, which deploys no site.

## DRY notes

- **The barrel names** come from `PUBLIC_API` and `TEST_API` in
  `eslint/masd-graph.ts`; the rule keeps no list or pattern of its own.
- **The rule's test** has the same shape as `sub-slice-entry.test.ts`'s
  `reports` helper, a dozen lines each rule test in that folder writes for
  itself. It is copied once more here: extracting it means rewriting the other
  rule tests, which is a change of its own.
- **The suffixes' definitions** stay in `masd.md` alone; the four copies of the
  `node-safe` one are what the rewrites remove.
- **Barrel against leaf**: a fact is said once. Identity and borders go in the
  barrel, mechanism in the leaf, and a header with only identity in it moves up.
- **The convention** lives in `masd.md`; `CLAUDE.md` and the lint message point
  at it.

## Questions, each with the recommendation already in force

1. **The 16 barrels under `.claude/artifacts/`**: (a, recommended) leave them
   and offer the convention and the rule to muthur, which owns that tree; or (b)
   describe them here too, and carry the difference through every sync.
2. **The 259 barrels over a single module**: (a, recommended) one sentence in
   the barrel, the leaf's docstring left where it is; or (b) move the leaf's
   docstring up, so the description exists once and whoever opens the leaf goes
   to the barrel for it.
