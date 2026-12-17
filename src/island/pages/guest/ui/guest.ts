import { bindTimeKeys } from '@/island/features/clock';
import { bindEyeControls } from '@/island/features/eye';
import {
  connect,
  element,
  type HostStats,
  hostStats,
  playbackGap,
  takeKey,
  videoRates,
  worldNumber,
} from '@/island/features/flight';

/** The guest only needs a video element, controls and a signaling connection. */
export function mountGuest() {
  const ticket = takeKey();
  const key = ticket.replace(/^wait-/, '');
  const action = element('play');
  const note = element('note');
  const lobby = element('lobby');
  const stage = element('stage');
  const meter = element('meter');
  const video = element('game');
  if (!(video instanceof HTMLVideoElement))
    throw new Error('Video element missing');
  const screen = video;
  const worlds = element('worlds');
  const numberField = element('number');
  if (!(numberField instanceof HTMLInputElement))
    throw new Error('Missing world number');
  const worldInput = numberField;
  let world = '1';

  function chooseWorld(raw: string) {
    const parsed = worldNumber.safeParse(raw.trim().replace(/^#/, ''));
    if (!parsed.success) {
      worldInput.setCustomValidity(
        'Enter 0 or a positive whole number without leading zeros.',
      );
      worldInput.reportValidity();
      return;
    }
    world = parsed.data;
    element('world').textContent =
      world === '0' ? '#0 Earth' : `World #${world}`;
    history.replaceState(null, '', `#${world}`);
    worlds.hidePopover();
    screen.focus({ preventScroll: true });
  }
  worlds.addEventListener('beforetoggle', () => {
    worldInput.value = world;
    worldInput.setCustomValidity('');
  });
  worldInput.addEventListener('input', () => {
    worldInput.setCustomValidity('');
  });
  worldInput.addEventListener('keydown', (event) => {
    event.stopPropagation();
  });
  worlds.addEventListener('submit', (event) => {
    event.preventDefault();
    chooseWorld(worldInput.value);
  });
  element('earth').addEventListener('click', () => {
    chooseWorld('0');
  });
  element('island').addEventListener('click', () => {
    chooseWorld('1');
  });
  globalThis.addEventListener('hashchange', () => {
    const hash = location.hash.slice(1);
    if (!stage.hidden && worldNumber.safeParse(hash).success) chooseWorld(hash);
  });
  let release: (() => void) | undefined;
  let countdown: ReturnType<typeof setInterval> | undefined;
  const leaseClock = document.createElement('span');
  leaseClock.className = 'glass';
  leaseClock.id = 'lease';
  function lease(until: number) {
    clearInterval(countdown);
    document.body.append(leaseClock);
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (seconds === 0) {
        leaseClock.textContent = 'GPU lease ended';
        clearInterval(countdown);
        return;
      }
      leaseClock.textContent = `GPU · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`;
    };
    countdown = setInterval(tick, 1000);
    tick();
  }

  function finish(reason: string) {
    if (worlds.matches(':popover-open')) worlds.hidePopover();
    if (leaseClock.isConnected) document.body.append(leaseClock);
    document.title = 'Island · Guest flight';
    release?.();
    screen.srcObject = null;
    stage.hidden = true;
    lobby.hidden = false;
    note.textContent = reason;
    element('hint').hidden = true;
    action.hidden = true;
    if (document.fullscreenElement)
      document.exitFullscreen().catch(() => {
        /* Already left fullscreen. */
      });
  }

  let detailed = false;
  const toggle = (e: KeyboardEvent) => {
    if (
      e.code === 'KeyF' &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    ) {
      if (e.shiftKey) {
        detailed = !detailed;
        meter.hidden = false;
      } else {
        meter.hidden = !meter.hidden;
        detailed = false;
      }
    }
  };

  function steer(channel: RTCDataChannel, peer: RTCPeerConnection) {
    const receive = videoRates(peer, 'inbound-rtp');
    let host: HostStats | undefined;
    let sample = 0;
    const controls = bindEyeControls(screen);
    const timeKeys = bindTimeKeys(screen);
    let running = false;
    let frame = 0;
    let fps = '–';
    let ping = '–';
    let last = performance.now();
    let count = 0;
    let dropped = 0;
    let lastFrame = last;
    let slowIntervals = 0;
    let nextFeedback = 0;
    let lastHost = last;
    const warning = element('warning');
    let playing = true;
    channel.addEventListener('message', (event: MessageEvent<string>) => {
      const packet: unknown = JSON.parse(event.data);
      if (typeof packet === 'number')
        ping = String(Math.round(performance.now() - packet));
      else {
        const parsed = hostStats.safeParse(packet);
        if (!parsed.success) return;
        host = parsed.data;
        fps = String(host.fps);
        lastHost = performance.now();
      }
    });
    const measure = () => {
      if (channel.readyState !== 'open') return;
      const now = performance.now();
      const { totalVideoFrames, droppedVideoFrames } =
        screen.getVideoPlaybackQuality();
      const seen = totalVideoFrames - droppedVideoFrames;
      const drops = Math.max(
        0,
        Math.round(((droppedVideoFrames - dropped) * 1000) / (now - last)),
      );
      dropped = droppedVideoFrames;
      const rate = Math.max(
        0,
        Math.round(((seen - count) * 1000) / (now - last)),
      );
      if (now - lastHost > 2500) {
        host = undefined;
        fps = '–';
        ping = '–';
      }
      // RTCP can look healthy after retransmissions that arrived too late
      // to play. Avoid reacting to startup, background tabs or counter resets.
      const gap =
        !stage.hidden &&
        !document.hidden &&
        seen >= count &&
        now - last < 1800 &&
        playbackGap(host, rate, drops);
      slowIntervals = gap ? slowIntervals + 1 : 0;
      if (
        slowIntervals >= 2 &&
        now >= nextFeedback &&
        channel.bufferedAmount < 2048
      ) {
        channel.send(JSON.stringify({ playback: 'slow' }));
        nextFeedback = now + 3000;
        slowIntervals = 0;
      }
      const stalled = seen === count && !document.hidden;
      if (!stalled) lastFrame = now;
      warning.hidden = now - lastFrame < 2000;
      if (!warning.hidden && stage.hidden) {
        note.textContent =
          fps === '0'
            ? 'Waiting for the host to render…'
            : 'Waiting for the first video frame…';
      }
      if (!warning.hidden && now - lastFrame >= 3500) {
        // Reattach the same remote track to recover a stuck or paused player.
        // Keep the camera, controls and single-use session alive.
        const source = screen.srcObject;
        if (source instanceof MediaStream) {
          screen.srcObject = new MediaStream(source.getVideoTracks());
          screen.play().catch(() => {
            /* Retry on the next stall. */
          });
        }
        lastFrame = now;
      }
      count = seen;
      last = now;
      channel.send(JSON.stringify(now));
      const current = ++sample;
      const compact = `Real · ${fps} fps rendered · ${rate} fps video · ${screen.videoHeight}p · ${ping} ms RTT`;
      if (!detailed) {
        meter.textContent = compact;
        return;
      }
      const sent = host;
      receive()
        .then((rx) => {
          // Show the receiver counters for this display interval, even if getStats
          // finishes a little later. Never overwrite a newer sample.
          if (!playing || current !== sample || !detailed) return;
          const sendRate =
            sent?.sent === undefined ? '' : ` · Send ${sent.sent}`;
          const target =
            sent?.targetMbps === undefined
              ? ''
              : ` · target ${sent.targetMbps.toFixed(2)} Mbps`;
          const limit = sent?.limit === undefined ? '' : ` · ${sent.limit}`;
          meter.textContent = [
            compact,
            `Capture ${sent?.capture ?? '–'} · Encode ${sent?.encoded ?? '–'}${sendRate} · Receive ${rx.received ?? '–'} · Decode ${rx.decoded ?? '–'} fps`,
            `${sent?.encoder ?? 'Encoder unknown'} · ${sent?.mbps?.toFixed(1) ?? '–'} Mbps${target}${limit} · ${rx.lost ?? '–'} lost packets/s · ${drops} dropped frames/s`,
          ].join('\n');
        })
        .catch(() => {
          if (playing && current === sample) meter.textContent = compact;
        });
    };
    const interval = setInterval(measure, 1000);
    const send = () => {
      if (!playing) return;
      if (channel.readyState === 'open' && channel.bufferedAmount < 2048) {
        const { scrub, fast, toggled } = timeKeys.read();
        if (toggled) running = !running;
        // Repeat the intended state because this channel may skip a packet.
        channel.send(
          JSON.stringify({
            ...controls.read(),
            world,
            clock: { scrub, fast, running },
          }),
        );
      }
      frame = requestAnimationFrame(send);
    };
    send();
    globalThis.addEventListener('keydown', toggle);
    release = () => {
      playing = false;
      controls.dispose();
      timeKeys.dispose();
      globalThis.removeEventListener('keydown', toggle);
      clearInterval(interval);
      cancelAnimationFrame(frame);
    };
  }

  if (ticket.startsWith('wait-')) {
    note.textContent =
      'Press Play now to join automatically when the GPU is ready.';
  }
  if (!/^[\da-f-]{36}$/.test(key))
    finish('Open the invitation from your host to play.');
  action.addEventListener('click', () => {
    action.hidden = true;
    note.textContent = 'Joining your flight…';
    let firstFrame: ReturnType<typeof setTimeout> | undefined;
    const end = connect(key, {
      lease,
      waiting() {
        note.textContent =
          'Waiting for the GPU. Your flight will start automatically.';
        document.title = 'Waiting for GPU · Island';
      },
      joined() {
        document.title = 'Connecting · Island';
        note.textContent = 'Connecting to the stream…';
      },
      controls(channel, peer) {
        steer(channel, peer);
        if (stage.hidden) {
          note.textContent = 'Connected. Waiting for video…';
          firstFrame = setTimeout(() => {
            end(
              'The host connected but no video arrived. Ask for a new invite.',
            );
          }, 20_000);
        }
      },
      video(stream) {
        screen.srcObject = stream;
        screen.addEventListener(
          'playing',
          () => {
            clearTimeout(firstFrame);
            lobby.hidden = true;
            stage.hidden = false;
            if (leaseClock.isConnected) stage.append(leaseClock);
            document.title = 'Flying · Island';
            screen.focus({ preventScroll: true });
          },
          { once: true },
        );
        screen.play().catch((error: unknown) => {
          // Reattaching during startup cancels the previous play promise.
          if (error instanceof DOMException && error.name === 'AbortError')
            return;
          end('Playback blocked. Allow video and ask for a new invite.');
        });
      },
      ended(reason) {
        clearTimeout(firstFrame);
        finish(reason);
      },
    });
    element('leave').addEventListener('click', () => {
      end('Flight ended');
    });
  });
  const expand = element('expand');
  if (!document.fullscreenEnabled) expand.hidden = true;
  expand.addEventListener('click', () => {
    const move = document.fullscreenElement
      ? document.exitFullscreen()
      : stage.requestFullscreen();
    move.catch(() => {
      expand.hidden = true;
    });
  });
  document.addEventListener('fullscreenchange', () => {
    expand.textContent = document.fullscreenElement
      ? 'Exit fullscreen'
      : 'Fullscreen';
  });
}
