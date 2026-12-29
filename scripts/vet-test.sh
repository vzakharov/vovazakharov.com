#!/bin/bash
# Runs the repository's tests, a set of them by the first argument:
#
#   scripts/vet-test.sh [all]     every `*.test.ts`: `pnpm test:all`
#   scripts/vet-test.sh affected  those of them the branch can affect, by what
#                                 they import and declare they read
#                                 (scripts/test-selection.ts): vet's `tests`
#
# With no merge base to read the branch against, `affected` runs them all.
# `TEST_SHARD` (`<k>/<n>`), when set, takes the k-th of n shards of either set.
# `pnpm test` is the run by hand (scripts/test-changed.sh).
set -uo pipefail

# shellcheck source=scripts/lib/test-files.sh
source "$(dirname "$0")/lib/test-files.sh"

cd "$(git rev-parse --show-toplevel)" || exit 1

case "${1:-all}" in
  all) picked="$(test_files)" ;;
  affected)
    if changed="$(changed_files)"; then
      picked="$(affected_tests <<<"$changed")" || exit 1
    else
      printf 'vet-test: no merge base with the default branch to read the branch against, so every test runs.\n'
      picked="$(test_files)"
    fi
    ;;
  *)
    printf 'usage: scripts/vet-test.sh [all | affected]\n' >&2
    exit 2
    ;;
esac

if [ -z "$picked" ]; then
  printf 'vet-test: nothing to run.\n'
  exit 0
fi
mapfile -t files <<<"$picked"
run_tests "${files[@]}"
