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
- "Decide where the whole suite still runs, if anywhere, and put that choice to
  the operator."
- "`CLAUDE.md` is edited through a staged copy, per `.claude/rules/staging.md`."
- "Done when a branch touching one leaf module vets its tests in a minute or
  two, the selection has tests of its own covering the traps above, and a full
  vet is green."

**The plan has no go-ahead.** No source may be edited while its file is named
`*.draft.do-not-implement.md`.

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

   _Condensed:_ how `vet-test.sh` and `test-changed.sh` work today, the latter
   following no imports; measurements from run 52398671594 (`source` 798 s, its
   tests about 745 s; `network.test.ts` 346 s, `hiding.test.ts` 100 s,
   `barrel-docstring` 49 s, `alight.test.ts` 43 s; process startup estimated at
   40% of the job); the traps — transitive imports through `@/` and barrels,
   ignoring comment-only changes (PR 336 reaches 504 of 644 files otherwise),
   undeclared reads and whether vitest shares that gap, run-everything triggers,
   the one-commit checkout with no merge base; `timeout-minutes` for the jobs of
   `vet.yml`, after `built` hung on `actions/checkout` for over 25 minutes in
   run 52403311758; and the prose to update — `CLAUDE.md` § "Testing" and §
   "Vetting", `.claude/rules/testing.md`, both scripts' headers.

   **Agent**: planned it and handed off, no code. Proposed a selector of our own
   over vitest, gave the replay of 50 merges, said the whole vet stays at five
   to six minutes because of the vova build, and put two questions, each with a
   recommendation: (1) wait for #347; (2) where the whole suite still runs.
   Offered `/go claude/vet-affected-tests-7ffxa7` or "go ahead", unanswered
   questions going with the recommendation. (verbatim in Last agent turn)

The operator has sent nothing since.

## 3. Intent

Vet is the only gate before a merge that deploys, and most of its test time goes
on tests the branch cannot break. The operator wants that time back without
losing the gate: hence the traps, the tests for the selector itself, and the
question about where the whole suite survives. They ruled nothing out.

## 4. Decisions

The plan holds each with its reasons; these are what a reader might re-open.

- **Our own selector, not vitest.** Its 5.1.2 source was read: `--changed` uses
  the module graph and `forceRerunTriggers` only, and `watchTriggerPatterns` is
  the watcher's.
- **An undeclared read always runs its test**, rather than failing vet: a
  forgotten comment costs seconds.
- **`vet.sh` is not a run-everything trigger**, since most changes to it add an
  unrelated check.
- **Question 1 has answered itself**: #347 merged on 2026-12-29 at 00:39 UTC, as
  6c89c7a11, and the task says to build on it if merged. It is out of the plan.
- **Question 2 is open**, and is the plan's only one now. "2a" in the operator's
  reply would mean the plan's **a**: on `main` after each merge, not holding the
  deploy.
- **Left out of the plan**: replacing `tsx`. Its `__name` wrapper slows hot
  simulation tests (`alight` 36 → 20 s and `homing` 23 → 13 s with a loader that
  only strips types), but a wider sample of 166 files did not finish under that
  loader. The operator was told it would be its own project.

**Terms**: a _declaration_ is a `// test-reads:` comment naming what a file
reads or spawns; the _merge base_ is the commit the branch forked from; the
_meadow_ is the mushroom game, whose tests run only on request.

## 5. Errors and dead ends

- **One process for many test files** (`--test-isolation=none`): 27 files fell
  from 5.8 to 0.57 s of CPU, but 580 files in four shards hit a 105 s cap with
  many failures. Dropped.
- **`noLib` alone** takes `barrel-docstring` only from 14.6 to 10.7 s; it needs
  `types: []` too, for 1.3 s.
- **`ts.transpileModule` crashes on `.d.ts`**, so comment-only changes are
  detected by comparing `ts.createPrinter({ removeComments: true })` output.
- **`git show` per file is slow** over many merges; `git cat-file --batch` is
  not.
- The graph prototype met one computed `import()`, in
  `scripts/lib/wesl/link.ts`, and two imports that resolve to nothing, of
  `./migrations/migrations` in `src/cube-backend`.
- No feedback from the operator so far.

## 6. State

- **Branch** `claude/vet-affected-tests-7ffxa7`, forked from `main` at
  47427213d, one merge behind it (#347). It holds the plan, the squash proposal
  and this file; no source is changed.
- **PR** https://github.com/vzakharov/vovazakharov.com/pull/348, a draft against
  `main`. Its one comment is the squash proposal. No reviews.
- **Plan** `docs/plans/vet-affected-tests.draft.do-not-implement.md`.
- **No vet run was dispatched** for this branch, and nothing is running or
  scheduled. The session is not subscribed to the PR.
- **Estimate**, split from 11 h senior developer + 4 h senior
  gameplay-programmer:
  - this session: 4 h senior developer (choosing and checking the design), 1 h
    senior gameplay-programmer (finding what makes the hunt's tests slow);
  - the remainder: 7 h senior developer — a selector guarding the only pre-merge
    gate, every trap needing a case, across shell, TypeScript and CI; 3 h senior
    gameplay-programmer — cutting slow simulation tests without losing what they
    prove takes someone who knows the hunt's and the rivers' rules.

### Watches

None.

## 7. Pointers

- `scripts/lib/import-graph.ts` and `scripts/poison-check.ts` — the resolver and
  the import parser the selector is built from.
- `scripts/test-changed.sh`, its test, and `src/kernel/scripts/lib/changed-files.sh`
  — today's selection and the one reader of the diff.
- `scripts/vet-test.sh`, `scripts/vet.sh`, `.github/workflows/vet.yml` — read
  them on `main`, as #347 rewrote them: `TEST_SHARD`, and `vet.sh tests <k>/<n>`
  in a `tests` job of its own.
- **Merge base for a one-commit checkout**:
  `gh api repos/vzakharov/vovazakharov.com/compare/main...<sha> --jq .merge_base_commit.sha`,
  then `git fetch --depth=1 origin <that sha>`.
- **Slowest cases**: in `hiding.test.ts`, "stand each in a room of its own", 70
  of 91 s; in `alight.test.ts`, "goes back into no portal it has just come out
  of", 39 of 45 s; in `network.test.ts` after #347, the index check 23 s, the
  channel floor 24 s, the valley 8 s.
- **Open PRs touching the same files** when listed: #337 (`vet.yml`, `vet.sh`,
  `stack.md`), #334 (`poison-check.ts`), #199 and #176 (staged `CLAUDE.md`),
  #185, #132 and #101 (`vet.sh`, `stack.md`).
- The prototypes (`graph.ts`, `replay.ts`, `strip-loader.mjs`) sat in this
  container's `tmp/` and are not committed; the transcript has them.
- **This session**: https://claude.ai/code/session_01DaohkDhkUmDw8w9utJoRPw

## 8. Next step

Wait for the operator. The plan needs their go-ahead, and the question of where
the whole suite still runs their answer, or their silence, which the last reply
said goes with the recommendation. Once the go-ahead comes, `/go` carries it
out, starting by merging `main` in.

## Last agent turn

The agent's last turn before the relay, verbatim, appended by
`scripts/relay-last-reply.py`. It includes the turn's interim messages, usually
unneeded but harmless; the reply proper is usually its last paragraphs.

````text
Morning, Vova. This asks for a change, so it's rung 1, which means `/task`. Before that I'm checking the two PRs the work depends on.

There's already an import graph in the tree, the one the poison check walks. I'll see whether it can carry this too.

A useful finding: on #347's own run the three test shards took 131–216 s, and the longest path became the vova build plus the checks waiting on it, about 340 s. Now the per-file timings.

`.d.ts` files have no output to emit, and one `git show` per file is what made that slow. I'll strip comments with the printer and read every blob through a single `git cat-file --batch`.

Two slips of mine: a stray `cat` sat waiting on stdin, and this clone is shallow, so the oldest commit has no parent. I'll stop that command and rerun both, split into parallel parts.

I have what the plan needs. #334 and #337, both out of draft, also touch files this will edit, so the plan's order accounts for them. Writing it now.

Before publishing I need to check one claim in question 2, that holding the deploy for the suite makes it longer. If both run side by side, that may be wrong, and it could flip my recommendation.

Hi Vova. Vet runs all 644 test files because nothing tells it which ones a branch can break, so I've planned a selector that does. No code yet: two choices below are yours, and the plan is on a draft PR: https://github.com/vzakharov/vovazakharov.com/pull/348

#336 merged while I was checking whether it had, which is the sort of service one expects from narrative causality. #347 is still an open draft.

**Write our own instead of using vitest.** I read vitest's source, and its `--changed` has the same gap you suspected: it can't see a file a test reads or a script it spawns. By default it also reruns everything whenever `package.json` changes. Moving to it would mean migrating every test file, while our repo already has most of the import-following code.

**How tests get picked:**
- A test runs if anything it imports, directly or through other files, has changed. Comment-only changes don't count.
- A test that reads files or spawns scripts names them in a comment. If it doesn't, it always runs.
- A change to the lockfile, tsconfig or test runner runs everything.

**What to expect:** I replayed the last 50 merges through a prototype. The middle one reaches 36 test files, about 42 s of tests. #336 would have run 1.

**The whole vet will still take five to six minutes.** With the tests out of the way, it waits on the vova build.

**Slow tests:** the `barrel-docstring` test drops from 14.6 s to 1.3 s once it stops reloading TypeScript's own libraries for every case. Separately, `tsx` itself slows the heaviest simulation tests by about 40%. Replacing it would be its own project, so I left it out.

**Questions**
1. **Wait for #347?**
   - a. Build the parts that don't touch its files now, then wait for it to merge (recommended). It's green and edits the same three vet files.
   - b. Stack this branch on top of it.
   - c. Don't wait, and sort out the conflict later.
2. **Where does the whole suite still run?**
   - a. On `main` after each merge, without holding the deploy (recommended). A break the selector missed shows up minutes later, but may already be live.
   - b. The same, but the deploy waits for it, which adds three to four minutes.
   - c. Nightly.
   - d. Only on request.

To implement, start a new session with the command below, or just say "go ahead" here. Any question you leave unanswered goes with my recommendation.

```
/go claude/vet-affected-tests-7ffxa7
```
````
