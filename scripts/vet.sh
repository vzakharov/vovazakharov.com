#!/bin/bash
# Vet: the fast checks the agent runs on review-ready work before it merges.
#
# See `.claude/rules/stack.md` for the contract and for why this list is what it
# is.
#
# Bare, it runs every phase below on the pushed head: `local` here, and each of
# the rest in a job of its own of `.github/workflows/vet.yml`.
#
#   scripts/vet.sh build <site>   one site's build
#   scripts/vet.sh lint <k>/<n>   ESLint over the k-th of n shards of the files
#   scripts/vet.sh typecheck      the type check
#   scripts/vet.sh source         the codegen and the checks no build feeds
#   scripts/vet.sh built          the checks that read the exports on disk
#   scripts/vet.sh local          the checks that read the branch's history
#   scripts/vet.sh probe          the game's probe build of vova
#   scripts/vet.sh tests <k>/<n>  the k-th of n shards of the tests the branch
#                                 can affect, or with VET_TESTS=all of them all
#   scripts/vet.sh meadow <k>/<n> the k-th of n shards of the game's tests
#   scripts/vet.sh play <screen> <plays>  those plays of the game, on that screen
#
# `meadow` runs only when `VET_MEADOW=1` asks, the bare run passing it on as
# the workflow's `meadow` input; `probe` and `play` run by hand, their jobs
# commented out in vet.yml while the plays are cut down. `VET_TESTS=all` on the
# bare run is passed on too, as the `tests` input: every test, whatever the
# branch reaches.
#
# `lint` and `typecheck` write the route types with `next typegen` rather than
# wait on a build — safe only in a tree no build shares
# (`.claude/rules/stack.md`).
set -uo pipefail

cd "$(dirname "$0")/.."

usage() {
  printf 'usage: scripts/vet.sh [build <site> | lint <k>/<n> | typecheck | source | built | local | probe | tests <k>/<n> | meadow <k>/<n> | play <screen> <plays>]\n' >&2
  exit 2
}

verdict() {
  if (($1)); then
    printf '\nvet FAILED\n' >&2
    exit 1
  fi
  printf '\nvet OK\n'
  exit 0
}

# Runs a step with its output in `tmp/vet-<label>.log`, replayed only when it
# fails.
logged() {
  local label="$1" log="tmp/vet-$1.log"
  shift
  if ! "$@" >"$log" 2>&1; then
    sed "s/^/[$label] /" "$log"
    printf '[%s] full log: %s\n' "$label" "$log"
    status=1
    return 1
  fi
}

# Says how many of the game's tests the branch can affect and this run leaves
# out. The jobs that skip them pass, so nobody reads it there.
meadow_left_out() {
  local reached
  # shellcheck source=scripts/lib/test-files.sh
  source scripts/lib/test-files.sh
  reached=$(changed_files | affected_tests 2>/dev/null | grep -cE "$MEADOW")
  if [ "$reached" -gt 0 ]; then
    printf 'vet: %d of the mushroom meadow'\''s tests, which this branch can affect, are left out; VET_MEADOW=1 runs them\n' "$reached"
  fi
}

# The bare run: dispatches `.github/workflows/vet.yml` on the current branch,
# runs the `local` phase while it runs, and waits for it, printing a failed
# run's job logs and any run's warnings. The run vets the branch as GitHub has
# it, so a tree that differs from the pushed head is refused rather than vetted
# by proxy.
dispatched() {
  local branch head pushed before run repo url job status=0
  branch=$(git branch --show-current)
  head=$(git rev-parse HEAD)
  pushed=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
  if [ -n "$(git status --porcelain)" ] || [ "$pushed" != "$head" ]; then
    printf 'vet: commit and push %s first — the run vets the pushed head\n' "$branch" >&2
    exit 2
  fi

  # `gh workflow run` names the run it started only in newer releases, so the
  # run is found as the one on this head that was not there before the dispatch.
  runs() {
    gh run list --workflow vet.yml --branch "$branch" --event workflow_dispatch \
      --limit 20 --json databaseId,headSha --jq ".[] | select(.headSha == \"$head\") | .databaseId"
  }
  before=$(runs) || exit 1
  gh workflow run vet.yml --ref "$branch" \
    -f meadow="$([ "${VET_MEADOW:-}" = 1 ] && echo true || echo false)" \
    -f tests="$([ "${VET_TESTS:-}" = all ] && echo all || echo affected)" >/dev/null || exit 1

  scripts/vet.sh local || status=1
  [ "${VET_MEADOW:-}" = 1 ] || meadow_left_out

  for _ in $(seq 60); do
    run=$(runs | grep -vxF -e "$before" -e '' | head -n1) && [ -n "$run" ] && break
    sleep 2
  done
  if [ -z "$run" ]; then
    printf 'vet: the dispatched run on %s never appeared\n' "$head" >&2
    exit 1
  fi

  repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
  url="https://github.com/$repo/actions/runs/$run"
  printf 'vet: waiting on %s\n' "$url"
  if ! gh run watch "$run" --exit-status --interval 15 >/dev/null; then
    gh run view "$run" --log-failed
    printf 'vet: run failed — %s\n' "$url" >&2
    status=1
  fi

  # What a check warned of without failing, which no failed job's log shows.
  # Ours carry a title; GitHub's own, on every job alike, do not.
  for job in $(gh api "repos/$repo/actions/runs/$run/jobs?per_page=100" --jq '.jobs[].id'); do
    gh api "repos/$repo/check-runs/$job/annotations" \
      --jq '.[] | select(.annotation_level == "warning" and .title != "") | "vet: warning — \(.title): \(.message)"' ||
      printf 'vet: could not read the warnings of job %s\n' "$job" >&2
  done

  verdict "$status"
}

[ "$#" -gt 0 ] || dispatched

phase="$1"
case "$phase" in
  typecheck | source | built | local | probe) [ "$#" -eq 1 ] || usage ;;
  build | lint | tests | meadow) [ "$#" -eq 2 ] || usage ;;
  play) [ "$#" -eq 3 ] || usage ;;
  *) usage ;;
esac

status=0
mkdir -p tmp

# Each file goes to one shard by its place in the sorted list, so the shards
# together are every file ESLint would reach from `.`, whatever it then ignores.
# Every shard still builds the whole TypeScript program, which is what the
# type-aware rules read: a shard saves rule time, not program time.
lint_shard() {
  local k="${1%/*}" n="${1#*/}"
  [[ "$k" =~ ^[0-9]+$ && "$n" =~ ^[0-9]+$ ]] && ((k >= 1 && k <= n)) || usage
  local files
  mapfile -t files < <(
    {
      git ls-files
      git ls-files --others --exclude-standard
    } | grep -E '\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$' | sort -u |
      awk -v k="$k" -v n="$n" '(NR - 1) % n == k - 1'
  )
  pnpm -s lint:files "${files[@]}" || status=1
}

# The build is the only check that covers the app itself — the suite reaches one
# script so far — and what deploy.yml runs, bar the PDF render each lane does
# after it, which nothing here stands in for.
case "$phase" in
  build) logged build pnpm build "$2" ;;
  lint) logged typegen pnpm typegen && lint_shard "$2" ;;
  typecheck) logged typegen pnpm typegen && { pnpm -s typecheck || status=1; } ;;
  probe) logged probe env NEXT_PUBLIC_MUSHROOM_PROBE=1 pnpm build vova ;;
  tests)
    if [ "${VET_TESTS:-}" = all ]; then picks=all; else picks=affected; fi
    TEST_SHARD="$2" scripts/vet-test.sh "$picks" || status=1
    ;;
  meadow) TEST_SHARD="$2" pnpm -s test:meadow || status=1 ;;
  play) pnpm -s play:mushrooms --no-build --screens "$2" --plays "$3" || status=1 ;;
esac
if [[ "$phase" =~ ^(build|lint|typecheck|probe|tests|meadow|play)$ ]]; then
  ((status)) && exit 1
  exit 0
fi

# The check that repairs what it finds, and reports by failing: the generator
# exits non-zero exactly when it had to write, so a stale file is both fixed
# and named in one pass and `git diff` is the report. A generated file has one
# correct content, so the rewrite is never the judgment call that keeps
# `eslint --fix` out of vet.
#
# It runs alone because it *writes* files that the fan-out's stylelint, Prettier
# and knip glob, and would hand one of them over truncated. `built` and `local`
# leave it to `source`, whose run it is fixing and failing either way.
if [[ "$phase" != built && "$phase" != local ]]; then
  logged styles pnpm styles:codegen
  logged shaders pnpm shaders:codegen
  logged migrations pnpm db:cube:codegen
fi

# Each array is one phase's fan-out. Nothing in one writes what another reads,
# so they overlap freely; `.claude/rules/stack.md` says why each check
# qualifies, and a check added here has to as well.
built_checks=(
  mantine-styles='pnpm check:mantine-styles'
  i18n-payload='pnpm check:i18n-payload'
  cv-pages='pnpm content:pdf vova --cv-pages --from-out'
)
# The checks that read the branch against its merge base, or the cost ledger.
local_checks=(
  songs='src/music/scripts/vet-songs.sh'
  board-marks='pnpm check:board-marks'
  squash='scripts/check-squash-message.sh'
  claude-md-size='scripts/check-claude-md-size.sh'
  estimates='python3 .claude/costs/check_estimates.py'
)
source_checks=(
  format='pnpm format:check'
  stylelint='pnpm lint:css'
  fsd='pnpm lint:fsd'
  masd='pnpm check:masd'
  clusters='pnpm masd:clusters'
  cycles='pnpm check:cycles'
  poison='pnpm check:poison'
  shaders='pnpm check:shaders'
  type-overlap='pnpm type-overlap'
  knip='pnpm knip'
  typography='pnpm check:typography'
  board-language='pnpm check:board-language'
  drawings-maya='pnpm content:drawings maya --check'
  tex-vova='pnpm content:tex vova --check'
  papers-data='for report in research/*/code/report.py; do python3 "$report" --check || exit 1; done'
  music-masters='pnpm music:masters check'
  worker-cube='pnpm worker:cube --env="" --dry-run'
  hearing='python3 src/kernel/scripts/lib/test_hearing.py'
  ctc='python3 src/kernel/scripts/lib/test_ctc.py'
  song-facts='python3 src/music/scripts/song-intake/test_song_facts.py'
  five-percent='python3 scripts/five-percent-verdicts/test_tally.py && python3 scripts/five-percent-verdicts/test_answered.py && python3 scripts/five-percent-verdicts/tally.py --check'
  memo='python3 scripts/memo/test_memo.py'
  muthur-unrecorded='python3 scripts/test_muthur_unrecorded.py'
  skills='scripts/check-skill-catalog.sh'
  tables='[ ! -f .claude/rules/markdown.md ] || scripts/check-markdown-tables.sh'
  rule-paths='scripts/check-rule-paths.sh'
  staged='scripts/staged.sh check'
  model-notes='f=.claude/model-capabilities.md; [ ! -f "$f" ] || [ "$(wc -l < "$f")" -le 100 ] || { echo "$f runs past 100 lines; fold it back into a summary (.claude/skills/go/delegation.md)" >&2; exit 1; }'
  costs='for t in .claude/costs/test_*.py; do python3 "$t" || exit 1; done'
  context-budget='python3 .claude/context-budget/test_context_budget.py'
  cold-cache='python3 .claude/cold-cache/test_cold_cache.py'
  keepalive='python3 .claude/keepalive/test_keepalive.py'
  merge-gate='python3 .claude/merge-gate/test_merge_gate.py'
  hooks='for t in .claude/hooks/test_*.py; do python3 "$t" || exit 1; done'
)
# One entry per site that renders social cards: pnpm appends a passed `--check`
# to the end of the command line, so a combined `a && b` would render the first
# site for real.
for entry in src/*/scripts/render-og.ts; do
  site=${entry#src/}
  site=${site%%/*}
  source_checks+=("og-$site=pnpm content:og $site --check")
done
checks="${phase}_checks[@]"
scripts/run-parallel.sh "${!checks}" || status=1

verdict "$status"
