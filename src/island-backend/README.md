# Island guest flights

One WebGPU browser renders Island in Real mode. A guest receives just the canvas
as WebRTC video and sends camera controls back over a data channel. The Worker
serves both pages and a Durable Object connects guests to one host. The optional
GitHub workflow rents a container or a desktop VM. The local demo uses your own
GPU.

## Where the code lives

The host and guest start in [Island’s flight entries](../island/app/flight). The
host mounts the Island scene through its standalone page API. The
[guest page](../island/pages/guest) receives video and sends controls. Both use
the [flight feature](../island/features/flight) for WebRTC and statistics.

[The backend entry](../../backends/island/index.ts) exports the
[request handler](app/api) and [room](entities/room). Run the
[TypeScript launcher](scripts/launch.ts) through GitHub Actions. The
[Python host](scripts/native.py) handles signaling and passes video to the
[H.264 sender](scripts/sender.py).

## Launch a flight from GitHub

Sign in as the repository owner. Under **Actions → Island flight → Run
workflow** choose **main** and a mode, then press **Run workflow**. The other
inputs can stay as they are.

| Mode                 | What happens                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `validate` (default) | Build, run offline tests and dry-run the Worker. No secrets, mail, deployment or rental.                                          |
| `check`              | Publish the dedicated Worker, check Vast access and available offers, and send a test email. No rental.                           |
| `launch`             | Rent one verified GPU below $0.50/hour plus traffic. Email the private link once the Real host passes a video check and connects. |

Leave **Host** on `auto` to look for a nearby container first, then a nearby VM.
The UK is a fallback for both. Choose `container` or `vm` to restrict the
search. The launcher prefers the cheapest qualifying offer within each group.
**Check** searches once and warns if nothing is available. **Launch** searches
once a minute for up to 30 minutes. Waiting for an offer costs no GPU time.
Cancel the run to stop searching. The launcher sends at most one order. A lost
response or failed startup never triggers a second rental.

**Height** is `720` or `1440`, both 16:9 at up to 60 fps. The video may climb to
7.5 Mbps at 720p and 24 Mbps at 1440p for each viewer, which over a whole rental
comes to about 1.7 GB or 5.4 GB of billed traffic.

**Ref** is what to fly: empty for main, or a branch, a tag or a full commit SHA.
The renderer, Worker, guest page and cleanup all come from that one commit,
linked in the run summary, and later pushes affect only later runs. The workflow
file itself is always main's. **Whatever the ref names runs with the flight's
secrets**, and a SHA can also reach a commit from a fork's pull request, so give
it only code you trust. In `validate`, an empty ref is the branch the run was
started from.

The separate 30-minute rental clock includes boot time. The notification shows
the UTC cutoff and approximate minutes remaining. Share the link only with
people you trust. Everyone with the link sees and controls the same flight
without an account. Reload, retry or rejoin until shutdown. Leaving only
disconnects your browser. The owner can choose **Cancel workflow** on the
running GitHub Action to request early cleanup.

Before ordering, the runner records a random label and arms a Cloudflare Durable
Object alarm. The runner and the alarm independently request removal and verify
that the exact label disappears. **Keep the label unchanged.** A provider outage
can delay shutdown and extend billing. If cleanup fails, check
[Vast Instances](https://cloud.vast.ai/instances) and destroy the matching
`island-<run ID>-...` instance. A new launch can fail until the alarm confirms
removal.

### One-time setup

Use the GitHub environment **island-flight** with a deployment branch rule
limited to **main**. Only the owner can run the paid job. Re-runs are skipped.
Use a fresh dispatch. The workflow never accepts an address, price, host URL or
shell command as input.

- Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` with Workers
  deployment access and a workers.dev subdomain. The workflow deploys a separate
  `island-flights` Worker on each check or launch.
- Set `ISLAND_EMAIL_FROM` to an address on your sending domain and
  `ISLAND_EMAIL_TO` to your inbox. Configure
  [Cloudflare Email Sending](https://developers.cloudflare.com/email-service/)
  and verify the destination if required. Give `ISLAND_EMAIL_TOKEN` sending
  permission, or use the deployment token with this permission.
- Set `VAST_API_KEY` with offer search, instance list, create, SSH key
  attachment and destroy access. Use a dedicated account or restricted key. Set
  `VAST_CLEANUP_KEY` for the same account with only list and destroy access. The
  launcher checks both keys before deploying and sends only the separate cleanup
  key to the Worker's secret store. No provider key goes to the rented machine.
- Generate a dedicated unencrypted Ed25519 key pair. Add the public key to the
  [Vast account before renting](https://docs.vast.ai/guides/instances/virtual-machines)
  and store the private key in `ISLAND_SSH_KEY`. The check verifies the format
  locally. If a container rejects login, the launcher can attach the public half
  of that key to the matching rental.

Run **check** first and confirm delivery. This verifies account access and
availability at that moment. Only a paid launch exercises SSH and the GPU. A
successful host check cannot predict the guest's network or playback rate.

### How a container starts

A container shares the host's NVIDIA driver and needs at least 3.5 effective CPU
cores and 24 GB of disk. A desktop VM needs 75 GB. The container requests
graphics and video access and checks for an NVIDIA Vulkan device. It runs the
browser as a separate user on a private virtual display. If Chrome cannot start
its sandbox, the launcher tries Firefox. The virtual display can report an older
Mesa driver even when NVIDIA Vulkan works. Only the disposable Firefox profile
overrides the WebGPU driver blocklist, with Vulkan restricted to the same NVIDIA
driver that passed the startup check. Island rejects software adapters. If the
browser cannot render in Real mode, the launcher requests cleanup without
sending a link.

Before either kind of rental advertises an invite, the native sender captures a
game frame, encodes it and checks for a visible decoded picture of the height
asked for. It tries NVENC first and falls back to software H.264 on the same
host.

## Try on one machine

1. From the repository root, run `pnpm stream:island`. Wait for Wrangler to be
   ready.
2. Open [the local host page](http://127.0.0.1:8787/host) in Chrome. Keep the
   host window visible alongside the guest to keep the browser drawing frames.
   On a single Mac, fullscreen can hide a manually opened host. Real requires
   WebGPU. The host refuses to fall back to Plain.
3. Use **Copy invite**. Open the copied link in a second window on the same
   computer and press **Play Island**. A local URL only works on that machine.
4. Hold **Q** to descend or **E** to climb. Use **WASD** to move and the **arrow
   keys** to look around. **F** toggles host FPS, displayed video FPS,
   resolution and data channel round-trip time. The latter excludes rendering,
   encoding, decoding and display. Hold **[** or **]** to move time backward or
   forward, add **Shift** to scrub six times faster, and tap **T** to run or
   pause the clock. Click **World #1** to choose **#0 Earth**, **#1 Island** or
   enter another world number and press **Go**. Switching keeps your camera
   position and time. Reloading preserves the invite in the address bar.
5. **Leave** disconnects you. **End session** on the host disconnects everyone.
   Press **New invite** on the host page to fly again. You can also bookmark the
   local host page. Stop Wrangler with Ctrl+C. Restart it after editing browser
   source files.

The picture is 720p. Open the host page with
[`?height=1440`](http://127.0.0.1:8787/host?height=1440) for the larger one.

The launcher enables hosting without a key only on the local demo origin. Anyone
using this computer can issue an invite there. Keep the dev server on loopback.
Public hosting requires a private key.

## Let a guest join before GPU startup

Start the Worker first. Before opening the renderer, run `pnpm stream:reserve`
for a local demo. For an HTTPS Worker, set `HOST_KEY` privately in the shell and
run `pnpm stream:reserve https://your-worker.example`. Share just the printed
guest URL. The command creates a single reservation and does not rent hardware.

The guest can press **Play Island** immediately and leave the tab open. When the
renderer joins, playback starts automatically. If the renderer arrives first, it
displays the reserved invite. Repeating the command before either side arrives
returns the same link. Closing the waiting tab leaves the link valid.

For a fixed rental, set the Worker's `LEASE_END_MS` to the scheduled shutdown
time in Unix milliseconds. The guest sees one countdown through waiting and
playback. The link and all connections expire together. Without a fixed cutoff,
the 30 minutes start when you reserve a link or open the host page. This manual
configuration has no Vast credentials. Schedule destruction separately, and
avoid restarting the Worker mid-flight.

The cover is a frame from Island in Real mode. Recreate its camera with
`pnpm shoot:island --world 1 --look real --backend webgpu --size 2048x1280 --shot flight:-5.192,-16.08,5200,252,20,0.35`.

## Prepare a separate Cloudflare Worker

Build and validate the assets and Worker without publishing anything.

```sh
pnpm stream:island --build
pnpm exec wrangler deploy --dry-run --config backends/island/wrangler.jsonc
```

For an internet trial, deploy the same config without `--dry-run` to an isolated
HTTPS origin. It denies hosting until you set the Worker secret `HOST_KEY`.
Generate 32 random bytes with `openssl rand -hex 32`, store the value privately
and supply it at the prompt for
`pnpm exec wrangler secret put HOST_KEY --config backends/island/wrangler.jsonc`.
Open `https://<worker-origin>/host#<HOST_KEY>` on the rendering machine. Keep
that URL private. Only share the guest link.

The guest needs no account. If the connection fails, press **Retry**. Use
trusted peers since direct WebRTC can expose network addresses to the other
party. A running cloud VM continues to bill after a flight ends. Destroy the
rental separately.

The default internet setup uses STUN for direct connections. For networks that
block direct paths, configure both `TURN_KEY_ID` and `TURN_API_TOKEN` as Worker
secrets for Cloudflare Realtime TURN. The room requests temporary credentials
when a guest joins. Relay traffic may incur charges. The local loopback demo
exercises neither external STUN nor TURN.

## Run the host on an NVIDIA desktop VM

The Vast.ai trial used an RTX 3080 Ti with an Ubuntu 22.04 desktop and Google
Chrome 159. Check `nvidia-smi` and run Chrome as the regular desktop user in the
active X session. Use a fresh profile for this trusted host page only. These
flags override Chrome's GPU compatibility checks.

```sh
profile=$(mktemp -d)
google-chrome --user-data-dir="$profile" --no-first-run --no-default-browser-check \
  --enable-gpu --ignore-gpu-blocklist --enable-features=Vulkan \
  --use-angle=vulkan --enable-unsafe-webgpu \
  --disable-background-timer-throttling --disable-renderer-backgrounding \
  --disable-backgrounding-occluded-windows --window-size=1280,800 \
  --force-device-scale-factor=1 about:blank
```

Open the private host URL inside that browser. Keep the desktop session alive
when disconnecting the viewer. Headless Chrome produced black frames on the
trial VM even when the frame counter advanced. Direct WebGPU canvas capture also
lost the GPU device on this setup. The host copies finished frames into a
separate video canvas with at most two pending GPU reads. The picture keeps its
own size whatever the window's.

Keep the host open. Open the guest link on a second machine, press **F** and
check both frame rates while moving. Set a rental cutoff separately and verify
removal in Vast after destroying the instance.

## Send H.264 from the native host

The automated launcher uses the native sender. Both senders use the same guest
page and invite rules. The renderer sends only the game canvas as video over
loopback and skips draws while both readback buffers are busy. The encoder takes
the newest available frame at up to 60 fps. It encodes each frame once. Each
viewer has a separate WebRTC connection and adds outbound traffic. The slowest
connection can lower the shared bitrate. A full viewer queue drops stale frames
and resumes at a keyframe.

1. Build with `pnpm stream:island --build` and deploy the matching Worker. Copy
   `native.py`, `peers.py`, `sender.py` and `out/` from
   `src/island-backend/scripts/` to a private directory on the VM. Install `uv`
   and check for a working NVIDIA driver.
2. Set `HOST_KEY` in the sender’s environment from a secret store. Use a
   separate short-lived key on rented machines. From the directory containing
   the script run `uv run --python 3.12 native.py https://<worker-origin>`. Omit
   the trailing slash. The default `--codec auto` probes the first game frame
   after the browser opens. Force `--codec h264_nvenc` or `--codec libx264` to
   test one encoder without fallback. `--height 1440` sends the larger picture.
   The native sender starts at 3 Mbps for 720p and 9.6 Mbps for 1440p, and
   adjusts the bitrate but never the size, up to 7.5 and 24 Mbps. To cap it at 3
   Mbps use `--bitrate 3000000`. The browser sender can also change resolution.
3. Open the printed loopback URL in Chrome on the VM. Keep this URL and the
   sender log private. Leave port 9710 on loopback. Use **Copy invite** and only
   share the resulting guest URL. Check `nvidia-smi encodersessions` during
   playback to confirm an active H.264 session.
4. Stop the sender with Ctrl+C, revoke the temporary host key, and destroy the
   rented instance. Ending a guest session alone leaves the VM running.

For a software-only smoke test start `pnpm stream:island` on your computer. In
another terminal run
`uv run --python 3.12 src/island-backend/scripts/native.py http://127.0.0.1:8787 --codec libx264`.
Use the printed host URL instead of the usual local host page. The two senders
share one room.

### Reading the overlay

**Shift+F** adds capture, encode, send, receive and decode rates. Samples cover
about one second and can be slightly out of sync. Look for persistent gaps
during movement. If capture falls behind draws, inspect GPU readback and the
loopback socket: raw 1440p frames are 15 MB each, and copying them in takes the
sender's one Python thread about 19 ms on a four-core server, so expect it to
settle below 60 fps there. If encoding keeps up but reception falls behind,
check packet loss and bitrate. If decode or display falls behind receive, check
guest playback.

A dash indicates unavailable data. The native sender shows measured H.264
payload bitrate alongside the next target. Neither includes network overhead.
The sender reads WebRTC receiver reports even when the overlay is hidden. It
cuts the target by 20% for sustained extra delay or at least 2.5% packet loss,
and by 40% for at least 8% loss. The floor is 750 kbps or the configured ceiling
if lower. Three clean reports allow an increase. Missing or repeated reports
leave the target unchanged.

The guest also reports repeated playback gaps. With at least 20 frames sent per
second, fewer than 60% reaching the player for two consecutive visible samples
signals a slowdown. Frames dropped locally count as delivered. The sender
combines this with its next receiver report to avoid cutting twice.

If a signaling outage interrupts playback, press **Retry** with the same link.
Reconnecting keeps the original deadline.

The sender spreads video packets across each frame and gives retransmissions a
short queue. It leaves control messages and RTCP feedback unpaced. The native
process limits H.264 payloads to 1100 bytes so packet headers fit even on
smaller network paths. If the receiver requests a fresh picture after loss, the
encoder sends a keyframe, spacing refreshes at least 250 ms apart. The sender
reports a flight-wide `refreshes` count for requested keyframes, including those
for new viewers. It excludes periodic keyframes.

The pinned aiortc version normally handles picture loss requests only for raw
frames. This sender feeds it compressed packets, so it hooks both the sender's
keyframe request and the transport's packet scheduler. Check these hooks, and
the packet size and retransmission history constants `native.py` sets, before
upgrading aiortc.

Run the sender tests from the project root without a GPU or a rental.

```sh
uv run --python 3.12 --with aiortc==1.17.2 --with av==19.1.0 --with websockets==16.1.1 python -B -m unittest discover -s src/island-backend/scripts
```
