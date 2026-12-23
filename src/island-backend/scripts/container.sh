#!/usr/bin/env bash
# Sourced only inside a single-use Vast CUDA container. The bundle stays
# root-private. Both browsers run as an unprivileged user on a private X server.
set -euo pipefail

# The system packages, Chrome, and the unprivileged user it runs as.
install_browser() (
  umask 022
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y --no-install-recommends ca-certificates curl python3-pip \
    xvfb xauth xz-utils vulkan-tools libvulkan1 libgl1 libegl1 libxkbcommon0 \
    fonts-liberation libdbus-glib-1-2
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 2 -o chrome.deb \
    https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  apt-get install -y --no-install-recommends ./chrome.deb
  useradd --create-home --shell /usr/sbin/nologin island
)

# Vulkan is the graphics API the browser's WebGPU runs on under Linux, so Real
# mode needs the NVIDIA card reachable through it, and not only through CUDA.
check_vulkan() {
  nvidia-smi --query-gpu=name --format=csv,noheader | grep NVIDIA >/dev/null
  nvidia_icd=/usr/share/vulkan/icd.d/nvidia_icd.json
  if [[ ! -f $nvidia_icd ]]; then
    nvidia_icd=/etc/vulkan/icd.d/nvidia_icd.json
  fi
  if [[ ! -f $nvidia_icd ]]; then
    # Some CUDA images get the NVIDIA libraries without the loader manifest.
    (
      umask 022
      mkdir -p /etc/vulkan/icd.d
      printf '%s\n' '{"file_format_version":"1.0.0","ICD":{"library_path":"libGLX_nvidia.so.0","api_version":"1.3.0"}}' \
        >/etc/vulkan/icd.d/nvidia_icd.json
    )
  fi
  # Use only the driver we verify. Xvfb's display adapter can be Mesa even
  # when the actual Vulkan renderer is a discrete NVIDIA GPU.
  driver=("VK_DRIVER_FILES=$nvidia_icd" "VK_ICD_FILENAMES=$nvidia_icd")
  as_player env "${driver[@]}" xvfb-run -a vulkaninfo --summary >vulkan.log 2>&1
  grep -Eq 'deviceName[[:space:]]*=.*NVIDIA' vulkan.log
}

# Runs a command as that user, with nothing of root's environment.
as_player() (
  cd /home/island
  exec runuser -u island -- env -i HOME=/home/island USER=island \
    PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 "$@"
)

# Picks Chrome if it starts with its sandbox intact. Some container runtimes
# block the namespaces it uses. Firefox, picked there, has a sandbox and a
# WebGPU backend of its own.
container_browser() {
  local profile
  profile=$(as_player mktemp -d)
  if as_player timeout 20s google-chrome --headless --disable-gpu \
      --disable-dev-shm-usage --no-first-run --no-default-browser-check \
      --user-data-dir="$profile" --dump-dom about:blank >sandbox.log 2>&1 &&
      grep -q '<html' sandbox.log; then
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
    cd /home/island
    exec nohup runuser -u island -- env -i HOME=/home/island USER=island \
      PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
      xvfb-run -a -s '-screen 0 1366x850x24' "${browser[@]}" "$1"
  ) </dev/null >chrome.log 2>&1 &
  player=$!
}
