#!/bin/bash
# Fetch the commit this run's branch left the default one at, and name it to the
# steps after as `MERGE_BASE`, which `vet.sh tests` reads the branch against. The
# checkout holds one commit, so GitHub is asked which it is: a second or so,
# where a checkout with the history to find it takes far longer.
#
# With none to be had — or none before the head itself, on the default branch —
# `VET_TESTS=all` goes to those steps instead, and the run says so: a red API
# costs minutes, never a test.
set -euo pipefail

: "${GITHUB_REPOSITORY:?}" "${GITHUB_SHA:?}" "${GITHUB_ENV:?}" "${GH_TOKEN:?}" "${DEFAULT_BRANCH:?}"

run_all() {
<<<<<<< HEAD
  printf '::warning title=vet::%s, so every test runs\n' "$1"
=======
  printf '::warning title=Every test runs::%s.\n' "$1"
>>>>>>> origin/main
  printf 'VET_TESTS=all\n' >>"$GITHUB_ENV"
  exit 0
}

base=''
for wait in 2 5 0; do
  base=$(gh api "repos/$GITHUB_REPOSITORY/compare/$DEFAULT_BRANCH...$GITHUB_SHA" \
    --jq .merge_base_commit.sha) && break
  base=''
  sleep "$wait"
done
[ -n "$base" ] || run_all 'GitHub named no merge base'
[ "$base" != "$GITHUB_SHA" ] || run_all "The head is on $DEFAULT_BRANCH already"
git fetch --quiet --depth=1 origin "$base" || run_all "The merge base $base could not be fetched"

printf 'the branch is read against %s\n' "$base"
printf 'MERGE_BASE=%s\n' "$base" >>"$GITHUB_ENV"
