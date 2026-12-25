#!/usr/bin/env bash
# The repository's copy of the cube's ledger: `ledger.json` on a branch that
# holds nothing else, `ledger` for the site's world and `ledger-preview` for
# the preview's.
#
#   scripts/cube-ledger.sh keep <branch> <worker's address>
#   scripts/cube-ledger.sh bake <branch> <file>
#
# `keep` commits what the Worker's `GET /ledger` says, where it changed. A
# server that has lost entries fails it, and the copy stays; to have a world
# start over, delete its branch.
#
# `bake` writes <file> for a build to start the page from, `CUBE_LEDGER` naming
# it. A branch that has never existed is a world nobody has changed; one that
# was deleted fails, as does a file that is no ledger. Asks GitHub which it is
# through `gh`, so it reads GH_TOKEN and GITHUB_REPOSITORY.

set -euo pipefail

usage='usage: cube-ledger.sh keep <branch> <url> | bake <branch> <file>'
TASK=${1:?$usage}
BRANCH=${2:?$usage}
TARGET=${3:?$usage}

root=$(cd "$(dirname "$0")/.." && pwd)
FILE=ledger.json
REF=refs/heads/$BRANCH

temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT

ledger() {
  "$root/node_modules/.bin/tsx" --tsconfig "$root/tsconfig.json" \
    "$root/src/cube/scripts/kept-ledger.ts" "$@"
}

# Fetches the branch into FETCH_HEAD, or answers 2 where origin has none.
fetch_branch() {
  local found=0
  git ls-remote --exit-code origin "$REF" > /dev/null || found=$?
  [ "$found" -eq 0 ] || return "$found"
  git fetch -q --depth=1 origin "$REF"
}

fetched=0
fetch_branch || fetched=$?
case "$fetched" in
  0) git show "FETCH_HEAD:$FILE" > "$temp/kept" ;;
  2) ;;
  *) exit "$fetched" ;;
esac

case "$TASK" in
  keep)
    curl -fsS --retry 3 --max-time 60 -o "$temp/server" "${TARGET%/}/ledger"
    parent=()
    before=()
    if [ "$fetched" -eq 0 ]; then
      parent=(-p "$(git rev-parse FETCH_HEAD)")
      before=("$temp/kept")
    fi
    ledger keep "$temp/server" "${before[@]}" > "$temp/next"
    if [ "$fetched" -eq 0 ] && cmp -s "$temp/kept" "$temp/next"; then
      printf 'Nothing has changed since %s was last written.\n' "$BRANCH"
      exit 0
    fi
    blob=$(git hash-object -w "$temp/next")
    tree=$(printf '100644 blob %s\t%s\n' "$blob" "$FILE" | git mktree)
    commit=$(
      git -c user.name='vovazakharov.com CI' -c user.email='noreply@github.com' \
        commit-tree "$tree" "${parent[@]}" -m "The cube's ledger on $(date -u +%F)"
    )
    git push -q origin "$commit:$REF"
    printf 'Wrote %s to %s.\n' "$FILE" "$BRANCH"
    ;;
  bake)
    if [ "$fetched" -eq 2 ]; then
      pushes=$(gh api "repos/$GITHUB_REPOSITORY/activity?ref=$REF&per_page=1" --jq length)
      if [ "$pushes" != 0 ]; then
        printf 'The branch %s is gone; refusing to build a world nobody has changed.\n' "$BRANCH" >&2
        exit 1
      fi
      printf '[]\n' > "$temp/kept"
      printf 'There has never been a branch %s: the world starts as built.\n' "$BRANCH"
    fi
    ledger bake "$temp/kept" > "$temp/baked"
    cp "$temp/baked" "$TARGET"
    ;;
  *)
    printf '%s\n' "$usage" >&2
    exit 1
    ;;
esac
