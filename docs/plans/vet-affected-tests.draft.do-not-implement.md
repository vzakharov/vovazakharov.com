> ⛔ **DRAFT — DO NOT IMPLEMENT.** This plan is not approved. Do not edit source
> while this file is named `*.draft.do-not-implement.md` — prep and spikes go in
> `tmp/`. On an explicit operator go-ahead, `git mv` it to `*.in-progress.md`
> and delete this banner (quoting the go-ahead in the commit) _before_ touching
> code.

# Vet runs the tests a branch can affect

Vet runs all 644 test files on every branch, though most branches can break only
a few dozen. The plan: a selector of our own that follows imports, used by vet
and `pnpm test` alike; the whole suite moves to `main`, after each merge; the
slowest tests get cheaper; every vet job gets a timeout.

## What it buys

Replaying the last 50 merges on `main` through a prototype:

- **The middle branch reaches 36 test files, 42 s of tests** summed over cores,
  against 644 files and some 1,020 s (with #347's river test). One branch in ten
  reaches 376 or more.
- **One source file reaches 2 test files in the median**, 37 or fewer for nine
  in ten, 304 at worst.
- PR #336 alone: 433 files by plain imports, 1 once comment-only changes are
  dropped.

The older merges count low, since files have moved since and the prototype reads
today's imports. The eight latest have a median of 33 files.

**The whole vet run will not drop to two minutes.** Once #347 shards the tests,
the longest path is the vova build and the checks waiting on its export: 337 s
in #347's own run. This plan takes the tests off that path; it does not shorten
the build.

## Our own selector, not vitest

- **Vitest has the same gap.** Its `--changed` (read in the 5.1.2 source) picks
  a test when a changed file is in its module graph, or runs everything when a
  changed file matches `forceRerunTriggers`. A file the test reads, or a script
  it spawns, is in neither; `watchTriggerPatterns`, meant for that, is consulted
  only by the watcher. We would write the declarations either way.
- **It runs too much here.** `**/package.json` is a default trigger, and 18 of
  the 50 merges changed that file, 13 of them only its `scripts`. It also has no
  notion of a comment-only change.
- **It costs a migration** of every test file off `node:test`, and a new runner
  in four places, for what is a small script here: resolving `@/`, barrels and
  extensions already exists in `scripts/lib/import-graph.ts`, and the import
  parser in `scripts/poison-check.ts`. The prototype reads all 4,512 files in
  1.5 s.

What vitest would bring is one shared transform and less startup per file. That
matters for whole runs, which stop being the common case.

## How a test is picked

`scripts/test-selection.ts` prints the list. A test runs when any of these
holds:

1. **It, or anything it imports, changed** — transitively, through `@/`, barrels
   and dynamic `import('…')`, into `.json`, `.sql` and `.scss` too. Type-only
   imports are not followed: they are erased before the test runs.
2. **Something it declares it reads changed.** A file that reads the tree or
   spawns a script says so in a comment, `// test-reads: scripts/masd-check.ts`,
   with paths or globs from the root, or `none` when it touches only temporary
   files. In a helper it covers that helper for every test importing it; in a
   test it covers the whole test. A declared `.ts` is followed through its own
   imports. A path matching nothing fails the run, so a rename cannot switch a
   declaration off.
3. **It reaches `node:fs`, `node:child_process`, `node:worker_threads` or a
   computed `import()` with no declaration.** It then always runs: forgetting
   the comment costs seconds, never a missed break. Today 59 tests reach one,
   through 46 modules; those get declarations in this PR. `line-limit.test.ts`
   declares `**`.
4. **The ground under all tests changed**: the lockfile, `package.json` outside
   `scripts`, a `tsconfig`, `.npmrc`, `setup-toolchain`, `vet.yml`,
   `vet-test.sh`, `test-changed.sh` or the selector itself. Then everything
   runs. `vet.sh` is not on the list: most changes to it add an unrelated check.

A `.ts`/`.tsx` file equal to its old self with comments stripped does not count
as changed, except for a test that declares it, which may read its text. Deleted
files and both names of a rename count.

**With no merge base, vet runs everything** and says why; it never passes on an
empty list it could not compute. Every run prints how many tests it picked, of
how many, and which ran only for lack of a declaration.

## Steps

The first four touch nothing #347 does.

1. **Shared parser.** Move `parse` from `poison-check.ts` into
   `scripts/lib/import-graph.ts`, `check:poison` unchanged in what it reports.
2. **The selector and its tests**, in throwaway repositories as
   `test-changed.test.ts` does. One case per trap: alias, barrel, two hops,
   type-only import, comment-only change, declared read, glob, spawned script's
   own import, undeclared read, stale declaration, each run-everything trigger,
   `scripts`-only `package.json`, deletion, rename, no base.
3. **Declarations** on the 46 modules.
4. **Slow tests**, none losing a claim: for each, break the code it covers and
   see the cheaper test still fail.
   - `barrel-docstring` and `no-export-namesake`: each case parses the default
     libs and every ambient `@types` package again. `noLib` and `types: []` take
     the first from 14.6 s to 1.3 s here, all 21 cases passing.
   - `hiding` (one case is 70 of its 91 s) and `alight` (one is 39 of 45):
     repeated staging and samples, cut to what the claim needs.
5. **After #347: wire it into vet.** `vet-test.sh` takes its files from the
   selector, then shards them. The `tests` jobs ask GitHub for the merge base
   and fetch that one commit, 0.7 s when tried, so the checkout stays shallow.
   `VET_TESTS=all ./scripts/vet.sh` runs the whole suite on request. The meadow
   stays on request, and the run says when a branch reaches it.
6. **`pnpm test` uses the same selector**, with uncommitted and untracked files
   counted as now, and the meadow left to `pnpm test:meadow` unless the branch
   changes the game.
7. **What is left of `network.test.ts`.** #347 takes it from 346 s to 57 s; its
   index check (23 s) and channel check (24 s) get the treatment of step 4.
8. **The whole suite on `main`**: `.github/workflows/suite.yml`, on every push
   to `main`, beside the deploy and not blocking it.
9. **Timeouts**, each some three times the slowest run seen: 15 minutes for
   `build` and `tests`, 10 for `lint`, `typecheck` and `source`, 25 for `built`
   (which may wait 15 for the exports), 30 for `meadow`.
10. **The prose**: `CLAUDE.md` § "Testing" and § "Vetting" through a staged
    copy, `.claude/rules/testing.md` (which gains the `test-reads` convention),
    `.claude/rules/stack.md`, `src/mushrooms/CLAUDE.md`, both script headers.

**Done when** a branch changing one leaf module vets its tests in a minute or
two, shown on a real dispatched run; and a full vet is green, which this branch
gets by changing the runner.

## Questions

1. **#347 is still a draft: wait for it?**
   - **a. Build steps 1–4 now, wait for its merge before step 5 (recommended).**
     It is green, and rewrites the same lines of the same three files.
   - b. Stack this branch on #347's. No wait, but this PR cannot land first.
   - c. Do not wait: shard here too, and one of the two PRs takes the conflict.
2. **Where does the whole suite still run?**
   - **a. On `main` after every merge, not holding the deploy (recommended).** A
     wrong declaration is the one thing the selection cannot see, and this shows
     it minutes after the merge, by GitHub's mail to whoever merged. The site
     may be live with the break by then.
   - b. The same, with the deploy waiting for it: nothing broken ships, but a
     deploy takes three to four minutes longer, vova's six to eight becoming ten
     or so. The cube's Worker deploys before the pages build, so all of it has
     to wait, or the two go out of step when the suite is red.
   - c. Nightly: a day of merges to search when it goes red.
   - d. Nowhere but on request.

## DRY notes

- **Shared**: one selector behind vet and `pnpm test`, replacing the shell rules
  in `test-changed.sh`; one import parser and resolver for it and
  `check:poison`; `changed-files.sh` stays the only reader of the diff, gaining
  a base passed in by the runner.
- **Not shared**: madge, which `check:cycles` uses, follows type-only imports on
  purpose and skips `scripts/` and `eslint/`. ESLint's boundaries read one
  import at a time.
- **Duplicated on purpose**: `suite.yml` repeats the setup steps of `vet.yml`'s
  `tests` job. A reusable workflow for a dozen lines would hide what each runs.
