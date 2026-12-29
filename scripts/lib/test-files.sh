#!/usr/bin/env bash
# Which test files there are, which of them the branch reaches, and how they are
# run: what scripts/vet-test.sh and scripts/test-changed.sh share.
#
# This file is meant to be SOURCED, not executed — it defines functions and does
# not set shell options. Every function runs in the repository holding the
# working directory, at its root.

# shellcheck source=src/kernel/scripts/lib/changed-files.sh
source "$(dirname "${BASH_SOURCE[0]}")/../../src/kernel/scripts/lib/changed-files.sh"

SELECTION="$(dirname "${BASH_SOURCE[0]}")/../test-selection.ts"

# The mushroom game's layers, whose tests take minutes a file; its scripts' own
# are quick and count with the rest.
MEADOW='^src/mushrooms/(shared|entities|features|widgets|pages)/'

# Every `*.test.ts` in the tree. The list comes from git rather than a glob so an
# agent's scratch worktree or an ignored directory never joins the run.
# `.claude/artifacts/` is a vendored project with its own toolchain and suite,
# run where it is edited, so it never joins either. Git goes on listing a file
# deleted and not yet staged, hence the look at the disk.
test_files() {
  local file
  git ls-files --cached --others --exclude-standard '*.test.ts' |
    grep -v '^\.claude/artifacts/' |
    while IFS= read -r file; do
      if [ -f "$file" ]; then printf '%s\n' "$file"; fi
    done
}

# The tests the changed paths on stdin reach. Fails with the selection, whose
# flags it takes, and with no merge base.
affected_tests() {
  local base tests
  base="$(merge_base_with_default)" || return 1
  mapfile -t tests < <(test_files)
  node "$SELECTION" "$@" --base "$base" "${tests[@]}"
}

# The tests on stdin less the meadow's, saying on stderr how many that leaves out
# and that `$1` runs them.
without_meadow() {
  local tests skipped
  tests="$(cat)"
  skipped="$(grep -cE "$MEADOW" <<<"$tests")"
  if [ "$skipped" -gt 0 ]; then
    printf '%s: %d of the meadow'\''s tests are skipped; %s runs them.\n' "$(basename "$0" .sh)" "$skipped" "$1" >&2
  fi
  grep -vE "$MEADOW" <<<"$tests"
}

# Runs the files named. None at all is the caller's to handle: Node would then
# look for tests itself. `TEST_SHARD` (`<k>/<n>`), when set, takes the k-th of n
# shards of them; node reads it only ahead of the files.
run_tests() {
  exec node --import tsx --test ${TEST_SHARD:+--test-shard="$TEST_SHARD"} "$@"
}
