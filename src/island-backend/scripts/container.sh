#!/usr/bin/env bash
# Sourced only inside a single-use Vast CUDA container. The bundle stays
# root-private. Both browsers run as an unprivileged user on a private X server.
set -euo pipefail

source ./gpu.sh

# Picks Chrome if it starts with its sandbox intact. Some container runtimes
# block the namespaces it uses. Firefox, picked there, has a sandbox and a
# WebGPU backend of its own.
container_browser() {
  local profile
  profile=$(as_player mktemp -d)
  if chrome_is_sandboxed; then
    browser=(google-chrome --disable-dev-shm-usage "${chrome_flags[@]}")
    return
  fi
  (
    umask 022
    curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 -o firefox.tar.xz \
      'https://download.mozilla.org/?product=firefox-latest-ssl&os=linux64&lang=en-US'
    tar -xJf firefox.tar.xz -C /opt --no-same-owner
  )
  # Firefox may block WebGPU based on Xvfb's Mesa version. Restrict the
  # override to this disposable profile after checking NVIDIA above.
  as_player tee "$profile/user.js" >/dev/null <<'PREFS'
user_pref("dom.webgpu.enabled", true);
user_pref("dom.webgpu.wgpu-backend", "vulkan");
user_pref("gfx.webgpu.ignore-blocklist", true);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("browser.aboutwelcome.enabled", false);
user_pref("datareporting.policy.firstRunURL", "");
PREFS
  browser=(env "${driver[@]}" XDG_RUNTIME_DIR="$profile" /opt/firefox/firefox --no-remote --profile "$profile")
}

# Opens the page $1 in it, on a screen of its own, and leaves its pid in $player.
start_container_browser() {
  if [[ ${browser[0]} = google-chrome ]]; then
    browser+=("--user-data-dir=$(as_player mktemp -d)")
  fi
  # xvfb-run provides an X authority cookie and disables X11 TCP listening.
  (
    cd /home/player
    exec nohup runuser -u player -- env -i HOME=/home/player USER=player \
      PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
      xvfb-run -a -s '-screen 0 1366x850x24' "${browser[@]}" "$1"
  ) </dev/null >chrome.log 2>&1 &
  player=$!
}
