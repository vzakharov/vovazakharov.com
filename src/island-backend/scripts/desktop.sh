#!/usr/bin/env bash
# Runs inside a fresh Vast Ubuntu desktop VM as root, from a private directory.
set -euo pipefail
umask 077
export PATH="$HOME/.local/bin:$PATH"
if ! command -v uv >/dev/null; then
  python3 -m pip install --quiet uv
fi
# The desktop may finish logging in a little after sshd starts.
for attempt in {1..60}; do
  if sudo -Hu user env DISPLAY=:0 xset q >/dev/null 2>&1 && nvidia-smi >/dev/null; then
    break
  fi
  sleep 2
done
sudo -Hu user env DISPLAY=:0 xset q >/dev/null
export HOST_KEY
HOST_KEY=$(cat hostkey)
nohup uv run --python 3.12 native.py "$1" </dev/null >native.log 2>&1 &
sender=$!
unset HOST_KEY
for attempt in {1..120}; do
  kill -0 "$sender"
  url=$(awk '/^Open privately on the renderer / { print $NF; exit }' native.log)
  if [[ "$url" =~ ^http://127\.0\.0\.1:9710/host#[a-f0-9]{64}$ ]]; then
    profile=$(sudo -Hu user mktemp -d)
    nohup sudo -Hu user env DISPLAY=:0 google-chrome --user-data-dir="$profile" \
      --no-first-run --no-default-browser-check --enable-gpu --ignore-gpu-blocklist \
      --enable-features=Vulkan --use-angle=vulkan --enable-unsafe-webgpu \
      --disable-background-timer-throttling --disable-renderer-backgrounding \
      --disable-backgrounding-occluded-windows --window-size=1280,800 \
      --force-device-scale-factor=1 "$url" </dev/null >chrome.log 2>&1 &
    exit 0
  fi
  sleep 1
done
exit 1
