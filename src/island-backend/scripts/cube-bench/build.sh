#!/usr/bin/env bash
# build.sh: exports /cube as it was before the slanted walls, as main has it and
# as this branch draws it, each under sites/, for run.sh to serve.
set -euo pipefail
here=$(cd -- "$(dirname -- "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
work=$(mktemp -d)
rm -rf "$here/sites"

export_of() {
  local name=$1 tree=$2
  (cd "$tree" && scripts/site-task.sh --every 'next build' vova) >"$work/$name.log" 2>&1 ||
    { tail -n 30 "$work/$name.log"; return 1; }
  mkdir -p "$here/sites/$name/_next"
  cp "$tree/sites/vova/out/cube.html" "$here/sites/$name/"
  cp -r "$tree/sites/vova/out/_next/static" "$here/sites/$name/_next/"
  echo "$name built, $(du -sh "$here/sites/$name" | cut -f1)"
}

tree_at() {
  local name=$1 commit=$2
  git -C "$root" cat-file -e "$commit^{commit}" 2>/dev/null ||
    git -C "$root" fetch -q --depth 1 origin "$commit"
  git -C "$root" worktree add -q --detach "$work/$name" "$commit"
  # The cube alone: the other routes are 700 pages nobody times.
  (cd "$work/$name/sites/vova/app" && rm -rf '(shell)' '(uncounted)' sitemap.ts &&
    find '(game)' -mindepth 1 -maxdepth 1 -type d ! -name cube -exec rm -rf {} +)
  (cd "$work/$name" && pnpm install --frozen-lockfile --prefer-offline >/dev/null)
}

tree_at before d1450660ed83e2dd58820ccf9e893e99a723e4fb
tree_at main 9781ebcd3e19f754b41dc026b7d7dcf83996e816
tree_at draft "$(git -C "$root" rev-parse HEAD)"
export_of before "$work/before" & first=$!
export_of main "$work/main" & second=$!
export_of draft "$work/draft" & third=$!
wait "$first"
wait "$second"
wait "$third"
