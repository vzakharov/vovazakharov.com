#!/usr/bin/env bash
# run.sh: as root inside a fresh container rental, times /cube on its GPU and
# prints what it measured. It holds no secret, and what it prints is public.
set -euo pipefail
umask 022
chmod -R a+rX .
here=$PWD
stage=installing
trap 'code=$?; if (( code != 0 )); then echo "failed while $stage"; tail -n 5 "$here"/*.log 2>/dev/null | cut -c1-300; fi' EXIT

source ./container.sh
install_browser >install.log 2>&1
stage='checking NVIDIA Vulkan'
check_vulkan
nvidia-smi --query-gpu=name,driver_version,clocks.max.graphics,power.limit --format=csv,noheader

stage='serving the pages'
python3 serve.py plan.json first.url 2>serve.log &
server=$!
for _ in {1..50}; do [[ -s first.url ]] && break; sleep 0.2; done

stage='running the browser'
profile=$(as_player mktemp -d)
flags=(
  --no-first-run --no-default-browser-check --enable-gpu --ignore-gpu-blocklist
  --enable-features=Vulkan --use-angle=vulkan --enable-unsafe-webgpu
  --enable-webgpu-developer-features --disable-dev-shm-usage
  --disable-gpu-vsync --disable-frame-rate-limit
  --disable-background-timer-throttling --disable-renderer-backgrounding
  --disable-backgrounding-occluded-windows
  --force-device-scale-factor=1 --window-position=0,0 --window-size=1920,1080 --kiosk
)
# Some container runtimes block the namespaces Chrome's sandbox is made of. The
# page is this repository's own and the machine is thrown away after it.
if ! as_player timeout 20s google-chrome --headless --disable-gpu --disable-dev-shm-usage \
    --user-data-dir="$(as_player mktemp -d)" --dump-dom about:blank 2>sandbox.log | grep -q '<html'; then
  echo 'chrome runs without its sandbox'
  flags+=(--no-sandbox)
fi
as_player env "${driver[@]}" xvfb-run -a -s '-screen 0 1920x1080x24' \
  google-chrome "${flags[@]}" --user-data-dir="$profile" "$(cat first.url)" </dev/null >chrome.log 2>&1 &
browser=$!

for _ in {1..4}; do
  sleep 25
  kill -0 "$server" 2>/dev/null || break
  nvidia-smi --query-gpu=clocks.gr,utilization.gpu,temperature.gpu --format=csv,noheader || true
done
wait "$server"
kill "$browser" 2>/dev/null || true
