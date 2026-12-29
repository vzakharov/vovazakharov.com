# Relay 1 — vet runs only the tests a branch can affect

## 1. Standing constraints

From the operator's opening message, verbatim:

- "of course we want --changed. whether we need vitest for that or can makeshift
  our own idk" — the selection itself is decided; the tool was left to propose.
- On `network.test.ts`: "Make it cheap without dropping what it proves."
- "Some tests depend on files they do not import: they read the tree or spawn a
  script (`scripts/line-limit.test.ts` is one). They need a declared dependency
  or must always run."
- "A change to the toolchain, lockfile, tsconfig or runner should run
  everything."
- "`CLAUDE.md` is edited through a staged copy, per `.claude/rules/staging.md`."
- "Done when a branch touching one leaf module vets its tests in a minute or
  two, the selection has tests of its own covering the traps above, and a full
  vet is green."

## 2. The conversation

1. **Operator** (opening message, start verbatim):

   > Make `./scripts/vet.sh` run only the tests a branch can affect, instead of
   > the whole suite. The operator decided this: "of course we want --changed.
   > whether we need vitest for that or can makeshift our own idk". Choosing
   > between the two is part of the task; propose one with reasons.
   >
   > Start only once https://github.com/vzakharov/vovazakharov.com/pull/336
   > (barrel docstrings) has merged. First read
   > https://github.com/vzakharov/vovazakharov.com/pull/347, a draft when this
   > was written: it shards vet's tests over three runners and edits
   > `.github/workflows/vet.yml`, `scripts/vet.sh`, `scripts/vet-test.sh` and
   > `src/island/entities/terrain/drainage/model/network.test.ts`. Build on it
   > if it has merged; if it is still open, ask the operator whether to wait for
   > it.

   _Condensed:_ how `vet-test.sh` and `test-changed.sh` worked, the latter
   following no imports; measurements from run 52398671594; the traps —
   transitive imports through `@/` and barrels, ignoring comment-only changes,
   undeclared reads and whether vitest shares that gap, run-everything triggers,
   the one-commit checkout with no merge base; "Decide where the whole suite
   still runs, if anywhere, and put that choice to the operator."; timeouts for
   the jobs of `vet.yml`, after `built` hung for over 25 minutes in run
   52403311758; and the prose to update.

   **Agent**: planned it and handed off, no code. Proposed a selector of our own
   over vitest, and put two questions with a recommendation each: (1) wait for
   #347; (2) where the whole suite still runs — a. on `main` after each merge,
   not holding the deploy (recommended), b. holding it, c. nightly, d. on
   request only. Then parked; #347 merged in the meantime, which settled (1).

2. **Operator**: "a works, let's go"

   **Agent**: ran `/go` through all its steps: the selector, its tests, the
   declarations, the slow tests, vet's wiring, `suite.yml`, the timeouts, the
   prose, `/polish`, the plan's completion and the PR refresh. Reported it done
   with a full vet green; that the short run, `VET_TESTS=all` and the suite on
   `main` have not been seen on GitHub; and that the rivers' test got blunter.
   Put two questions, neither blocking: (1) should vet check the `test-reads`
   comments itself — recommended as a separate PR; (2) should the two lint-rule
   tests share their setup — recommended to leave them. Offered `/finalize and
   merge`. (verbatim in Last agent turn)

The operator has sent nothing since.

## 3. Intent

Vet is the only gate before a merge that deploys, and most of its test time went
on tests the branch cannot break. The operator wants that time back without
losing the gate.

## 4. Decisions

The completed plan holds the design's, each with its reasons. Beyond it:

- **`pnpm test` does not start the whole suite when a file under every test
  changed.** It picks what the branch reaches otherwise and says vet will run
  everything. The plan had not said; a whole suite in the container is what
  `testing.md` asks nobody to start by hand.
- **`.claude/artifacts/` is outside all of this**: `test_files` leaves that
  vendored project out, so its `#src/` import alias, which the selector does not
  follow, costs nothing.
- **Left out**: replacing `tsx`, whose `__name` wrapper slows the hot simulation
  tests. The operator was told it would be its own project.

**Terms**: a _declaration_ is a `// test-reads:` comment naming what a file
reads or spawns; the _merge base_ is the commit the branch forked from; the
_ground_ is what every test stands on, whose change runs them all; the _meadow_
is the mushroom game, whose tests run only on request.

## 5. Errors and dead ends

- **A seventh of the stations** was too few for the rivers' narrow-valley claim:
  only 9 of 18,503 qualify. It checks every station, with a coarser scan.
- **The rivers' channel check lost some sharpness**: a bed 30% too shallow
  passes now, one half as deep fails.
- **One process for many test files** (`--test-isolation=none`) failed many
  tests at scale. Dropped.
- **The first staged `CLAUDE.md` edit ran past its line allowance**; it is at
  434 of 434, so any addition there needs a cut.
- No corrective feedback from the operator.

## 6. State

- **Branch** `claude/vet-affected-tests-7ffxa7`, level with `main`. The code is
  final as of 9a297f682; later commits touch working files only.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/348, a draft against
  `main`, body and squash proposal current. One review, `/five-percent`'s.
- **Plan** `docs/plans/vet-affected-tests.completed.md`.
- **Staged**: `CLAUDE.md`, for `/finalize` to swap in.
- **Vet**: run 52430272820 is green on 9a297f682, the final code, every test
  run.
- **Not shown on a real run**: a leaf branch's short vet, which needs this
  merged first; `VET_TESTS=all`, never dispatched; `suite.yml`, which runs on
  `main` only.
- **Estimate**: this session covers the whole job, 11 h senior developer + 4 h
  senior gameplay-programmer.

### Watches

None.

## 7. Pointers

- `scripts/test-selection.ts` — the selector; its header states the rules.
  `scripts/lib/test-reads.ts` and `scripts/lib/import-graph.ts` beside it.
- `.claude/rules/testing.md` § "What a test reads" — the convention.
- `.github/scripts/fetch-merge-base.sh`, `.github/workflows/suite.yml`.
- **This session**: https://claude.ai/code/session_01DaohkDhkUmDw8w9utJoRPw

## 8. Next step

Wait for the operator. `/go` is done, and landing the branch is `/finalize`,
theirs to ask for. Two questions are theirs to answer, neither blocking:

1. `/five-percent`'s optional proposal, that vet trace what each picked
   file-reading test opens and fail one that names too little:
   https://github.com/vzakharov/vovazakharov.com/pull/348#pullrequestreview-6538982809.
   Recommended as a separate PR.
2. Whether `eslint/rules/barrel-docstring.test.ts` and
   `eslint/rules/no-export-namesake.test.ts` should share a kit for the program
   each builds. Recommended to leave them: two users, most of the repetition
   older than this branch.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
Vet now runs only the tests a branch can affect, Vova, and a full vet of the finished code is green in five minutes: https://github.com/vzakharov/vovazakharov.com/actions/runs/52430272820. The PR is still a draft, with its description and squash proposal up to date:

https://github.com/vzakharov/vovazakharov.com/pull/348

- **Not yet seen on GitHub:** the short run. This branch changes the test runner, so its own vet has to run every test, like a tailor obliged to try on the entire shop. In the container, a change to one module picked 18 or 33 test files, and the slowest of the three shards took 17 s. The first branch after the merge will show it for real. `VET_TESTS=all` and the whole-suite run on `main` haven't run on GitHub yet either.
- **One check got blunter:** the rivers test went from 57 to 14 s, but it now misses a riverbed 30% too shallow. Half as deep still fails.
- **`pnpm test` differs from vet in one way:** if you change the lockfile or the runner, it only tells you vet will run everything. It doesn't start the whole suite on your machine.

**Questions** (neither blocks the merge)
1. **Should vet check the `test-reads` comments itself?** These are the comments where a test names the files it reads. A wrong one is the main way a break can slip past vet, and the review pass found one, now fixed. Vet could trace which files each picked test opens and fail any it doesn't name. I'd do it as a separate PR: it needs a script with its own tests, and tracing all 61 such tests took a minute and a half here. [The proposal](https://github.com/vzakharov/vovazakharov.com/pull/348#pullrequestreview-6538982809) is on the PR.
2. **Should the two lint-rule tests share their setup code?** I'd leave them: there are only two, and most of the repetition was there before this branch.

When you're happy with it, `/finalize and merge` lands it.
```
