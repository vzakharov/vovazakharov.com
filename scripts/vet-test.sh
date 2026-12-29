#!/bin/bash
# Runs the repository's tests, a set of them by the first argument:
#
#   scripts/vet-test.sh [all]     every `*.test.ts` less the mushroom meadow's,
#                                 which VET_MEADOW=1 adds: `pnpm test:all`
#   scripts/vet-test.sh affected  those of them the branch can affect, by what
#                                 they import and declare they read
#                                 (scripts/test-selection.ts): vet's `tests`
#   scripts/vet-test.sh meadow    the meadow's alone: `pnpm test:meadow`
#
# With no merge base to read the branch against, `affected` runs them all.
#
# The meadow's tests simulate the game across every screen it fits — minutes a
# file, over half an hour together — and the game changes rarely. So they run
# on request, when the game is the work: `VET_MEADOW=1 ./scripts/vet.sh`, or
# `pnpm test:meadow` alone. `TEST_SHARD` (`<k>/<n>`), when set, takes the k-th
# of n shards of any set. `pnpm test` is the run by hand
# (scripts/test-changed.sh).
set -uo pipefail

# shellcheck source=scripts/lib/test-files.sh
source "$(dirname "$0")/lib/test-files.sh"

cd "$(git rev-parse --show-toplevel)" || exit 1

set_of_tests="${1:-all}"
case "$set_of_tests" in
  all | meadow) picked="$(test_files)" ;;
  affected)
    if changed="$(changed_files)"; then
      picked="$(affected_tests <<<"$changed")" || exit 1
    else
      printf 'vet-test: no merge base with the default branch to read the branch against, so every test runs.\n'
      picked="$(test_files)"
    fi
    ;;
  *)
    printf 'usage: scripts/vet-test.sh [all | affected | meadow]\n' >&2
    exit 2
    ;;
esac

if [ "$set_of_tests" = meadow ]; then
  picked="$(grep -E "$MEADOW" <<<"$picked")"
elif [ "${VET_MEADOW:-}" != 1 ]; then
  skipped="$(grep -cE "$MEADOW" <<<"$picked")"
  picked="$(grep -vE "$MEADOW" <<<"$picked")"
  if [ "$skipped" -gt 0 ]; then
    printf 'vet-test: %d of the meadow'\''s tests are skipped; VET_MEADOW=1 runs them.\n' "$skipped"
  fi
fi

if [ -z "$picked" ]; then
  printf 'vet-test: nothing to run.\n'
  exit 0
fi
mapfile -t files <<<"$picked"
run_tests "${files[@]}"
