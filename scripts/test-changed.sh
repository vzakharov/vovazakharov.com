#!/bin/bash
# `pnpm test`: the tests the branch can affect, uncommitted and untracked work
# included, picked as vet picks them (scripts/test-selection.ts). Two sets are
# left to vet, being long: every test, which a change to the toolchain brings on
# there, and the mushroom meadow's, unless the branch changes the game.
# Arguments replace the selection and go to the runner as they are
# (`pnpm test src/basilisk/scripts/lib/docket.test.ts`).
#
# The whole suite is `pnpm test:all` (scripts/vet-test.sh).
#
# Runs in the repository holding the working directory, so a test can point it
# at a throwaway one.
set -uo pipefail

# shellcheck source=scripts/lib/test-files.sh
source "$(dirname "$0")/lib/test-files.sh"

if [ "$#" -gt 0 ]; then
  run_tests "$@"
fi

cd "$(git rev-parse --show-toplevel)" || exit 1

if ! changed="$(changed_files)"; then
  printf 'test-changed: no merge base with the default branch to diff against; `pnpm test:all` runs the whole suite.\n' >&2
  exit 1
fi

picked="$(affected_tests --ignore-ground <<<"$changed")" || exit 1

if ! grep -qE "$MEADOW" <<<"$changed"; then
  skipped="$(grep -cE "$MEADOW" <<<"$picked")"
  picked="$(grep -vE "$MEADOW" <<<"$picked")"
  if [ "$skipped" -gt 0 ]; then
    printf 'test-changed: %d of the meadow'\''s tests are skipped; `pnpm test:meadow` runs them.\n' "$skipped"
  fi
fi

if [ -z "$picked" ]; then
  printf 'test-changed: the branch reaches no test; `pnpm test:all` runs the whole suite.\n'
  exit 0
fi
mapfile -t files <<<"$picked"
run_tests "${files[@]}"
