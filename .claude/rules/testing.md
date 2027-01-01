---
description: Which tests a branch runs, what a test that reads files declares, and how a test for a CLI script is written — the real script against a throwaway tree
paths:
  - '**/*.test.ts'
  - '**/*.test-kit.ts'
---

# Running the tests

**`pnpm test` and vet run the tests the branch can affect**: those that changed,
import something that did through any number of hops, or declare that they read
it (below). `scripts/test-selection.ts` picks them, prints why it picked each,
and says in its header what counts as a change. Arguments replace the selection
— `pnpm test path/to/x.test.ts`.

**A change under every test** — the lockfile, a tsconfig, the runner's own
scripts — has vet run them all, and `pnpm test` only say so. The whole suite is
`pnpm test:all`; don't start it by hand. `VET_TESTS=all ./scripts/vet.sh` has
vet run it, and `.github/workflows/suite.yml` runs it on `main` after each
merge.

# What a test reads

**A file that reads the repository's files or spawns its scripts says which**,
in a comment after its imports, since no import shows it:

```ts
// test-reads: scripts/masd-check.ts src/*/scripts/**
// test-reads: none -- only a temporary directory
```

- Paths and globs from the repository's root; `**` takes in dot files, and a
  remark follows `--`. Several lines add up.
- **The comment sits where the reading is done.** In a kit or a module it speaks
  for that file, in every test that imports it; in a test, for the whole test.
- **A script is named by its own path**, and its imports are followed from
  there. What it reads in turn is not, so name that as well — unless the test
  points it at a temporary tree.
- **Without one, a test that can read files runs on every branch**: slower,
  never wrong. The report's `undeclared:` names the file that lacks it.
- **List what the code opens, not what the test is about.** The tests run under
  `strace`, and the run fails on a file one opened that it neither imports nor
  names; `scripts/test-opens.ts`'s header says what that cannot see. Where
  `strace` cannot run — a Mac, a container that forbids it — the run warns and
  goes on unchecked. `pnpm test <path>` runs without it, so its green says
  nothing of the declaration.
- A name that matches no file fails the run.

# Splitting a test file

**A test file is held to the 400-line limit too** (CLAUDE.md § "Key
principles"), and splits along its `describe` blocks into
`<subject>-<aspect>.test.ts` files beside it. What two or more of them share —
fixtures, a stand-up, an assertion of their own — goes in
`<subject>.test-kit.ts` beside them, imported relatively; tests of several
sub-slices share one as `@.claude/rules/masd.md` § "Sub-slices" says.

**A kit is test code, never a test**: no runner picks up `*.test-kit.ts`, and
the checkers read it as a test (`TEST_CODE` in `eslint/masd-graph.ts`) —
`boundaries` lets it take a lower slice's `index.test-only.ts`, and lets only
the test code of its own slice or segment, and the `index.test-only.ts` that
hands it on, import it.

# Testing a CLI

`scripts/type-overlap-check.test.ts` is the pattern to copy: it materializes a
throwaway source tree under the OS temp directory, runs the real script against
it with `cwd` set there, and asserts on exit code and report text. What is under
test is the artifact `pnpm type-overlap` runs, with no seam opened in production
code for the test's benefit.

The fixtures are written at runtime because a committed fixture would be a `.ts`
file the repo's own gate then scans.
