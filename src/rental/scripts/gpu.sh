#!/usr/bin/env bash
# Sourced only inside a single-use Vast CUDA container: a browser on its NVIDIA
# card, run by an unprivileged user.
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
  useradd --create-home --shell /usr/sbin/nologin player
)

# Vulkan is the graphics API the browser's WebGPU runs on under Linux, so it
# needs the NVIDIA card reachable through it, and not only through CUDA.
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
  cd /home/player
  exec runuser -u player -- env -i HOME=/home/player USER=player \
    PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 "$@"
)

# Whether Chrome starts with its sandbox intact. Some container runtimes block
# the namespaces it uses.
chrome_is_sandboxed() {
  as_player timeout 20s google-chrome --headless --disable-gpu \
    --disable-dev-shm-usage --no-first-run --no-default-browser-check \
    --user-data-dir="$(as_player mktemp -d)" --dump-dom about:blank >sandbox.log 2>&1 &&
    grep -q '<html' sandbox.log
}
