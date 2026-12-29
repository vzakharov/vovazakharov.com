#!/usr/bin/env bash
# What the branch has changed, for the checks that run only when it reaches
# them (src/music/scripts/vet-songs.sh, and the tests through
# scripts/lib/test-files.sh).
#
# This file is meant to be SOURCED, not executed — it defines functions and does
# not set shell options.

# `MERGE_BASE`, when set, is the answer: a one-commit checkout has the commit
# fetched but no history to find it by (.github/scripts/fetch-merge-base.sh).
merge_base_with_default() {
  if [ -n "${MERGE_BASE:-}" ]; then
    git rev-parse --verify --quiet "$MERGE_BASE^{commit}"
    return
  fi
  for ref in refs/remotes/origin/HEAD refs/remotes/origin/main refs/remotes/origin/master; do
    git rev-parse --verify --quiet "$ref" >/dev/null || continue
    git merge-base HEAD "$ref" 2>/dev/null && return 0
  done
  return 1
}

# Every path changed since the merge base, one per line — committed, uncommitted
# and untracked alike, since vet judges the tree as it stands; deleted ones and
# both names of a renamed one too. Fails with no base to diff against, which each
# caller handles its own way.
changed_files() {
  local base
  base="$(merge_base_with_default)" || return 1
  git -c core.quotePath=off diff --no-renames --name-only "$base" &&
    git -c core.quotePath=off ls-files --others --exclude-standard
}
