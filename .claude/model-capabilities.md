# What the models below Opus can and cannot do

One entry per `model:` value `Agent` takes below the delegating agent's own,
kept per `go/delegation.md` § "Keeping `.claude/model-capabilities.md`" by two
writers: the session that delegated to the model, and the Opus checkpoint
reviewer (`go/review.md`) of a session on it. The lessons that hold for every
model come first.

## Across models

- **Cache reads set the floor.** Most of a delegated run's cost is cache reads,
  and at `.claude/costs/prices.json` rates Sonnet 5.5 reads its cache for what
  Opus 5.5 does. The saving is in output tokens and in the delegator's context
  staying small, so a sub-task of a few hundred lines costs more delegated than
  done in-session. Recheck when the rates change; Haiku 5.5 reads at a twentieth
  of Opus 5.5's rate, a quarter once its prompt passes 100k tokens.

## sonnet

- **Handles:** a unittest suite against a hook written as the contract, in a
  named reference's style, with sound extra cases. Reworking an existing suite
  against two changed hooks, with its fixture split into a shared module, came
  back clean. Driving a short review-lane run of the loop itself: a review
  thread answered with a fix checked against the code, the `/go` checkpoint
  review run where no hook forced it, a reviewer brief of facts only. A
  multi-commit vendor sync: verbatim takes byte-exact, conflicts with local
  additions resolved keeping both, the decline list extended. A plan's shape —
  every point of the request mapped to a part, DRY notes, a claim settled by a
  cheap probe. A `revise` of three findings across the PR body, the squash
  proposal and its comment, and three thread replies, applied whole in one
  round, the replies opening with the session's words as `CLAUDE.md` asks.
  Implementing a plan's remaining parts after a relay — a gate moved from
  session state to git with throwaway-repo tests. A batch of review comments on
  skill prose answered in one round, a renamed commit type followed through
  every hook, test, catalog entry and skill naming it. A six-part UI plan in one
  session, green and browser-checked. Retelling a paper for outsiders; moving
  its experiments to a CI matrix, one run repeated locally as the check.
- **Misses:** a record that lists the files carrying a local difference, when
  the port moves that difference into a file the record does not name yet.
  Planning a reader for an undocumented record format, it drew the shapes from
  the one existing reader it opened and missed those other readers in the tree
  already handle; and it scoped a new gate by a state that holds for the whole
  skill run rather than the moment the gate guards. Rewriting a plan from its
  own recorded analysis, it widened that gate again (the analysis keyed it on
  the prompt's first line, the plan on any mention of a path) and left a
  one-line requirement with no mechanism behind it. Moving that gate's state
  from the session to git, it made the gate branch-wide (denying a flip the
  session's own cutoff never covered), and its exemptions named commits that
  land after the guarded command while missing the ones before it; adding a
  verdict, it stated the gate's state after it from one case, missing the one
  where an earlier review had already opened it. After an Opus review it edited
  the plan's text again unreviewed, judging the edit too small; and dropping a
  part of the design, it changed the plan alone, leaving the PR body, the squash
  proposal and the thread replies that promised the part saying it was still in;
  renaming a planned module, it left the old name in the PR body and the squash
  proposal. Polishing a fix it made for a review thread, it cut as a duplicate
  the very clause the operator had asked for there. At a plan's gate it took a
  "go" left as an artifact comment for the go-ahead, and chose a scale that does
  the opposite of the operator's example. Moving code onto a shared helper, it
  passed its own callback where the helper calls back with the arguments in the
  other order, on a path no test ran; turning one stored value into a list, it
  made unmarking drop only the shown entry, not one carried forward to it, so it
  stayed marked — and browser-checked the toggle without pressing it twice.
  Under strict index checks it reaches for a cast rather than reshaping the
  code, and keeps dead exports a "port as is" brief covers. Rephrasing measured
  results, it claimed more than was logged; after a rerun it updated the numbers
  but not the summary claims resting on them. It takes a question for a request
  and acts on it. Ask it to list every reader of the format, and, for a gate,
  every commit and session that reaches the guarded command, in the order the
  skills make them; on a rewrite, to diff the plan against the analysis it
  carries out; on dropping or renaming a part, to grep every place that
  describes the change for it; on a refactor, to test each path it moved; on a
  scale, to run the operator's own example through it; on a polish cut, to check
  it against the review threads open on those lines; on a vendor port, to name
  in the record every file a local difference now lives in.
- **Brief:** naming the style reference and the run-until-green command was
  enough; ask for "anything that surprised you" — it reports useful edges.
- **Cost, by eye:** that suite, a few hundred lines, cost about twice as much
  delegated as written in-session; the rework ran to about 137k subagent tokens.
  A schema field carried through a codec, a renderer and some fifty data items
  with judgement per item cost about what twelve in-session turns would (~148k
  subagent tokens), and saved two thirds of each later turn's re-read. Its
  misses there: a docstring still promising the theming an obstacle had made it
  drop, and a visual sized to the letter of the brief rather than to the purpose
  the brief quoted — ask it to check the result against that purpose, not only
  that it renders.

## haiku

Seen so far driving a session under an Opus reviewer, not yet as a subagent.

- **Handles:** a list of named corrections sent back to it, each applied as
  given, in one round.
- **Misses:** an instruction that needs interpreting: restating a nuanced spec
  in its own words, it lost who acts.
- **Brief:** quote the spec it works from — the operator's words, where the task
  is theirs — rather than paraphrasing it, and leave nothing to interpret; for a
  correction, the defect and its fix named exactly — it fixes what is named and
  does not look for the same defect elsewhere.
