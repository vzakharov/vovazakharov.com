#!/usr/bin/env bash
# Run as root inside a fresh container rental, from a directory holding gpu.sh.
#
#   browser.sh install   installs Chrome, checks the NVIDIA card and names it
#   browser.sh run       runs Chrome with the flags on stdin, one to a line up
#                        to an empty one, for as long as stdin then stays open
set -euo pipefail
umask 077
cd "$(dirname "$0")"
source ./gpu.sh

install() {
  # SSH preserves the exit status, which says what failed without the logs.
  stage=40
  trap 'if (( $? != 0 )); then exit "$stage"; fi' EXIT
  install_browser >install.log 2>&1
  stage=41
  check_vulkan
  printf '%s\n' "${driver[@]}" >driver.env
  stage=42
  # The page is this repository's own, and the machine is thrown away after it.
  if ! chrome_is_sandboxed; then
    echo --no-sandbox >>chrome.flags
  fi
  nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
}

run() {
  local flags=() own=() driver=() flag
  while IFS= read -r flag && [[ -n $flag ]]; do flags+=("$flag"); done
  if [[ -f chrome.flags ]]; then mapfile -t own <chrome.flags; fi
  mapfile -t driver <driver.env
  exec 3<&0
  # xvfb-run folds stderr, which says when Chrome listens, into stdout.
  # A process group of its own, so that the screen and every child go with it.
  set -m
  as_player env "${driver[@]}" xvfb-run -a -s '-screen 0 1920x1080x24' \
    google-chrome "${flags[@]}" "${own[@]}" \
    --user-data-dir="$(as_player mktemp -d)" about:blank </dev/null >&2 &
  browser=$!
  set +m
  trap 'kill -- "-$browser" 2>/dev/null || true' EXIT
  # The connection's end closes stdin, however it came about.
  cat <&3 >/dev/null &
  wait -n || true
}

case "${1-}" in
  install | run) "$1" ;;
  *) exit 2 ;;
esac
