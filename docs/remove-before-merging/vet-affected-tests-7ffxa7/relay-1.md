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
   prose, `/polish`, the plan's completion and the PR refresh. A line on the way
   said the first full vet was green and that the quality passes were running.
   The reply that closes this turn came after this file was written.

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
- **Vet**: run 52427811712 was green on e2dc4ce03, every test run. Run
  52430272820, on the final code, was still going when this was written.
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

Wait for the operator: `/go` is done, and landing it is `/finalize`, theirs to
ask for. Two things are theirs to answer, neither blocking:

- `/five-percent`'s optional proposal, that vet watch under `strace` what each
  picked file-reading test opens and fail one that names too little:
  https://github.com/vzakharov/vovazakharov.com/pull/348#pullrequestreview-6538982809
- whether `eslint/rules/barrel-docstring.test.ts` and
  `eslint/rules/no-export-namesake.test.ts` should share a kit for the program
  each builds; two users, most of the repetition older than this branch.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

```text
The go-ahead is in, so off we go: the watcher first, then the `/go` procedure.

Flipping the plan first, with your go-ahead on the record, then merging `main` in.

Empty-shard check, then step 1: the shared parser.

Now the selector itself. The declaration format gets a module of its own, since that's the part people will write by hand.

61 down to 7, and each of the 7 has an honest reason. Now the selector's own tests, one case per trap. They share a throwaway-repository kit with `test-changed.test.ts`.

All 25 pass. Next is `test-changed.test.ts`, which still expects the old selection.

Now the checks over this first chunk.

Node's own matcher does skip dot files, so my matcher stays. TypeScript doesn't know `RegExp.escape` yet, and one `replace` does the job more simply anyway.

Clean. Committing the parser, the selector and the declarations, with `pnpm test` run through the new route first.

Timing first, per configuration, so the cuts land where the time goes.

Packs of ten take 50 of the 70 seconds. Before I thin that matrix I need to know what catches a break, so let me look at the code this case guards.

I'll measure rather than guess: break the hiding code five different ways and the portal rule once, each in its own scratch worktree, and see which configurations notice.

Packs of five already catch the two breaks that show. The question is what ten adds, so I'll run ten against the breaks five missed, with the own-room break made complete.

Every break the old cases caught, the new ones catch; the one they miss, the old ones missed too (the test reads that constant itself). Next, the two lint-rule tests.

Both lint tests now run in 1.3 s with every case passing. Committing these, then measuring the river checks.

The valley check counts places that fit narrow conditions, and a seventh of the stations holds too few. Let me see how many there are.

Nine among 18,503, so that check does need every station. But it scans only to find where the channel lies, and a 40 m step finds a 300 m channel just as well.

From 57 s to 14 s on the machine #347 was measured against, and it finds 13 such valleys instead of 9. Same proof as before, asking the old version only where the new one misses.

Parity: the new checks miss only what the old ones missed. One more, a bed 30% too shallow, since the 3% one slipped past both; then I'll commit and wire up vet.

The floor lies a further dip below the bed, so 30% still clears the bar; that slack is in the assertion itself, the same before and after. Trying half the depth, on both versions.

Both versions fail it at the same station with the same numbers. Commit, clear the scratch worktrees, and on to vet.

Next, the vet wiring. The timeouts need real job durations behind them, so I'll pull those from recent runs first.

The plan already has the timeouts from measured runs, so I'll take those numbers. Writing the wiring now.

A simplification: the job can carry `VET_TESTS` from the input and let the merge-base step override it, with no expression per step. Then I'll try the script for real in a one-commit clone.

The run is up. Meanwhile, the prose, starting with how staging `CLAUDE.md` works.

Build, typecheck and the gates are passing so far. While the tests finish, I'll bring the plan in line with what was built.

While the tests finish: this branch changes the runner, so its own vet can't show the short case. I'll stage that here in a worktree with one leaf module changed, run the way a `tests` job runs it.

The shards take 4 to 17 s each, against minutes for the whole suite. Shard 1 came out red both times, though, so I'll find out why.

Not the selection's fault: my edit made the staged `CLAUDE.md` three lines longer than its allowance, and the line-limit test caught it. I'll drop the scratch worktree and trim the paragraph.

Still two lines over, so another trim.

The first full vet is green, in about five and a half minutes: https://github.com/vzakharov/vovazakharov.com/actions/runs/52427811712. It ran every test, as it should, because this branch changes the runner itself. The merge base came through in the one-commit checkout.

The quality passes are running now; after them come the PR text and a second vet on the final commit.
```
