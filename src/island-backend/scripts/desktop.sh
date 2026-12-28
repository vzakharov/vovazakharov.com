#!/usr/bin/env bash
# desktop.sh ORIGIN KIND HEIGHT: run as root inside a fresh rental.
# Only the sender reads the host secret.
set -euo pipefail
umask 077
export PATH="$HOME/.local/bin:$PATH"
origin=$1
kind=$2
height=$3
# SSH preserves the exit status. Report the failing stage without returning
# browser logs, connection strings or other private output to GitHub.
stage=40
trap 'if (( $? != 0 )); then exit "$stage"; fi' EXIT
chrome_flags=(
  --no-first-run --no-default-browser-check --enable-gpu --ignore-gpu-blocklist
  --enable-features=Vulkan --use-angle=vulkan --enable-unsafe-webgpu
  --disable-background-timer-throttling --disable-renderer-backgrounding
  --disable-backgrounding-occluded-windows --window-size=1280,800
  --force-device-scale-factor=1
)
if [[ "$kind" = container ]]; then
  source ./container.sh
  install_browser >install.log 2>&1
  stage=41
  check_vulkan
  stage=42
  container_browser >browser.log 2>&1
elif [[ "$kind" = vm ]]; then
  for attempt in {1..60}; do
    if sudo -Hu user env DISPLAY=:0 xset q >/dev/null 2>&1 && nvidia-smi >/dev/null; then
      break
    fi
    sleep 2
  done
  sudo -Hu user env DISPLAY=:0 xset q >/dev/null
else
  exit 1
fi

stage=43
if ! command -v uv >/dev/null; then
  python3 -m pip install --quiet uv
fi
: >native.log
HOST_KEY=$(cat hostkey) nohup uv run --python 3.12 native.py "$origin" --codec auto \
  --height "$height" \
  </dev/null >native.log 2>&1 &
sender=$!
for attempt in {1..120}; do
  kill -0 "$sender"
  url=$(awk '/^Open privately on the renderer / { print $NF; exit }' native.log)
  if [[ "$url" =~ ^http://127\.0\.0\.1:9710/host\?height=[0-9]+#[a-f0-9]{64}$ ]]; then
    stage=44
    if [[ "$kind" = container ]]; then
      start_container_browser "$url"
    else
      profile=$(sudo -Hu user mktemp -d)
      nohup sudo -Hu user env DISPLAY=:0 google-chrome --user-data-dir="$profile" \
        "${chrome_flags[@]}" "$url" </dev/null >chrome.log 2>&1 &
      player=$!
    fi
    for attempt in {1..130}; do
      # Read one snapshot. A failure can arrive with the stage marker.
      progress=$(awk '
        /^Checking WebGPU adapter$/ { stage=46 }
        /^Starting Real scene$/ { stage=47 }
        /^Checking video frame$/ { stage=45 }
        /^Startup failed$/ { failed=1 }
        /^Video ready: (h264_nvenc|libx264)$/ { ready=$3 }
        END { print stage+0, failed+0, ready }
      ' native.log)
      read -r checkpoint failed codec <<<"$progress"
      if (( checkpoint )); then stage=$checkpoint; fi
      if (( failed )); then exit 1; fi
      kill -0 "$sender"
      kill -0 "$player"
      if [[ -n "$codec" ]]; then
        echo "Video ready: $codec"
        exit 0
      fi
      sleep 1
    done
    exit 1
  fi
  sleep 1
done
exit 1
