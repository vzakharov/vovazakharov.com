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
OPENS="$(dirname "${BASH_SOURCE[0]}")/../test-opens.ts"

RUNNER=(node --import tsx --test)

# Logs every file the command opens, by its full path, and every process it
# starts. `?` passes over a call this machine does not have; `--seccomp-bpf`
# stops the command at these calls alone, which keeps a run about a fifth longer.
WATCH=(strace -f -y -z -qq --seccomp-bpf -e signal=none
  -e 'trace=?open,?creat,openat,?openat2,?fork,?vfork,clone,?clone3')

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

# Reads the lines on stdin into the caller's `files`. Not `mapfile`, which the
# bash 3.2 macOS ships lacks.
read_files() {
  local file
  files=()
  while IFS= read -r file; do files+=("$file"); done
}

# The tests the changed paths on stdin reach. Fails with the selection, whose
# flags it takes, and with no merge base.
affected_tests() {
  local base files
  base="$(merge_base_with_default)" || return 1
  read_files < <(test_files)
  node "$SELECTION" "$@" --base "$base" "${files[@]}"
}

# `TEST_SHARD`'s part (`<k>/<n>`) of the lines on stdin; all of them with none set.
shard() {
  awk -v shard="${TEST_SHARD:-1/1}" 'BEGIN { split(shard, of, "/") } NR % of[2] == of[1] % of[2]'
}

# Runs the files named, or `TEST_SHARD`'s part of them, under strace, and fails
# as well when a test opened a file it does not say it reads
# (scripts/test-opens.ts). Where strace cannot run — no Linux, a container that
# forbids it, a run already under strace — it says so and runs them unwatched.
run_tests() {
  local files status=0
  read_files < <(printf '%s\n' "$@" | shard)
  # Handed no file, Node would look for tests itself.
  if [ "${#files[@]}" -eq 0 ]; then exit 0; fi
  if ! "${WATCH[@]}" -o /dev/null true 2>/dev/null; then
    unwatched
    exec "${RUNNER[@]}" "${files[@]}"
  fi
  # Not `local`: the trap reads it after the function is gone.
  WATCH_LOG="$(mktemp)"
  trap 'rm -f "$WATCH_LOG"' EXIT
  "${WATCH[@]}" -o "$WATCH_LOG" -- "${RUNNER[@]}" "${files[@]}" || status=$?
  node "$OPENS" "$WATCH_LOG" "${files[@]}" || status=1
  exit "$status"
}

# On GitHub's runners the warning takes a title, by which scripts/vet.sh finds it.
unwatched() {
  local prefix='test-files: '
  if [ "${GITHUB_ACTIONS:-}" = true ]; then prefix='::warning title=Test reads unchecked::'; fi
  printf '%sstrace cannot run here, so nothing checks that each test says which files it opens.\n' "$prefix" >&2
}
