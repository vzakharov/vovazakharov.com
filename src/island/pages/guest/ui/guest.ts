import { z } from 'zod';

import { bindTimeKeys } from '@/island/features/clock';
import { bindEyeControls } from '@/island/features/eye';
import {
  connect,
  element,
  type HostStats,
  hostStatsSchema,
  playbackGap,
  videoRates,
  worldNumberSchema,
} from '@/island/features/flight';

import { guestCommands } from '../model/commands';
import { bindWorlds } from './worlds';

const flightStateSchema = z.object({
  world: worldNumberSchema,
  running: z.boolean(),
});

/**
 * The guest page: the lobby an invite opens, then the shared flight itself,
 * watched and steered until the guest leaves or the GPU's lease runs out.
 */
export function mountGuest() {
  const ticket = location.hash.slice(1);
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
  let commands: ReturnType<typeof guestCommands> | undefined;
  const worlds = bindWorlds(screen, (value) => {
    commands?.choose(value);
  });
  let end: ReturnType<typeof connect> | undefined;
  let deadline = Infinity;
  let countdown: ReturnType<typeof setInterval> | undefined;
  const leaseClock = document.createElement('span');
  leaseClock.className = 'glass';
  leaseClock.id = 'lease';
  /** Counts the GPU's time down on screen, and ends the flight with it. */
  function lease(until: number) {
    deadline = Math.min(deadline, until);
    clearInterval(countdown);
    (stage.hidden ? document.body : stage).append(leaseClock);
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (seconds === 0) {
        leaseClock.textContent = 'GPU lease ended';
        clearInterval(countdown);
        action.hidden = true;
        end?.('GPU lease ended');
        return;
      }
      leaseClock.textContent = `GPU · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`;
    };
    countdown = setInterval(tick, 1000);
    tick();
  }

  /** Back to the lobby, saying why. */
  function finish(reason: string) {
    worlds.close();
    if (leaseClock.isConnected) document.body.append(leaseClock);
    document.title = 'Island · Guest flight';
    end = undefined;
    commands = undefined;
    screen.srcObject = null;
    stage.hidden = true;
    lobby.hidden = false;
    note.textContent = reason;
    element('warning').hidden = true;
    meter.textContent = 'Measuring…';
    action.hidden = Date.now() >= deadline;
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

  /** Sends the controls every frame, and once a second measures what arrives. */
  function steer(
    channel: RTCDataChannel,
    peer: RTCPeerConnection,
    signal: AbortSignal,
    input: ReturnType<typeof guestCommands>,
  ) {
    const receive = videoRates(peer, 'inbound-rtp');
    let host: HostStats | undefined;
    let sample = 0;
    const controls = bindEyeControls(screen);
    const timeKeys = bindTimeKeys(screen);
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
    channel.addEventListener(
      'message',
      (event: MessageEvent<string>) => {
        const packet: unknown = JSON.parse(event.data);
        if (typeof packet === 'number')
          ping = String(Math.round(performance.now() - packet));
        else {
          const state = flightStateSchema.safeParse(packet);
          if (state.success) {
            worlds.showWorld(state.data.world);
            return;
          }
          const parsed = hostStatsSchema.safeParse(packet);
          if (!parsed.success) return;
          host = parsed.data;
          fps = String(host.fps);
          lastHost = performance.now();
        }
      },
      { signal },
    );
    const measure = () => {
      if (signal.aborted || channel.readyState !== 'open') return;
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
          if (signal.aborted || current !== sample || !detailed) return;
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
          if (!signal.aborted && current === sample)
            meter.textContent = compact;
        });
    };
    const interval = setInterval(measure, 1000);
    const send = () => {
      if (signal.aborted) return;
      if (channel.readyState === 'open' && channel.bufferedAmount < 2048) {
        channel.send(
          JSON.stringify({
            ...controls.read(),
            ...input.read(timeKeys.read()),
          }),
        );
      }
      frame = requestAnimationFrame(send);
    };
    send();
    globalThis.addEventListener('keydown', toggle, { signal });
    signal.addEventListener('abort', () => {
      controls.dispose();
      timeKeys.dispose();
      clearInterval(interval);
      cancelAnimationFrame(frame);
    });
  }

  if (ticket.startsWith('wait-')) {
    note.textContent =
      'Press Play now to join automatically when the GPU is ready.';
  }
  if (!z.uuid().safeParse(key).success) {
    action.hidden = true;
    element('hint').hidden = true;
    note.textContent = 'Open the invitation from your host to play.';
    return;
  }
  element('leave').addEventListener('click', () => {
    action.textContent = 'Rejoin';
    end?.('You left the flight.');
  });
  action.addEventListener('click', () => {
    if (action.hidden || Date.now() >= deadline) return;
    action.hidden = true;
    action.textContent = 'Retry';
    note.textContent = 'Joining your flight…';
    const attempt = new AbortController();
    const { signal } = attempt;
    const input = guestCommands();
    commands = input;
    let firstFrame: ReturnType<typeof setTimeout> | undefined;
    const events: Parameters<typeof connect>[1] = {
      lease(until) {
        if (!signal.aborted) lease(until);
      },
      waiting() {
        if (signal.aborted) return;
        note.textContent =
          'Waiting for the GPU. Your flight will start automatically.';
        document.title = 'Waiting for GPU · Island';
      },
      joined() {
        if (signal.aborted) return;
        document.title = 'Connecting · Island';
        note.textContent = 'Connecting to the stream…';
      },
      controls(channel, peer) {
        if (signal.aborted) return;
        steer(channel, peer, signal, input);
        if (stage.hidden) {
          note.textContent = 'Connected. Waiting for video…';
          firstFrame = setTimeout(() => {
            if (!signal.aborted)
              end?.('The host connected but no video arrived.');
          }, 20_000);
        }
      },
      video(stream) {
        if (signal.aborted) return;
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
          { once: true, signal },
        );
        screen.play().catch((error: unknown) => {
          // Reattaching during startup cancels the previous play promise.
          if (error instanceof DOMException && error.name === 'AbortError')
            return;
          if (!signal.aborted)
            end?.('Playback blocked. Allow video and try again.');
        });
      },
      ended(reason) {
        if (signal.aborted) return;
        attempt.abort();
        clearTimeout(firstFrame);
        finish(reason);
      },
    };
    try {
      end = connect(key, events);
    } catch (error) {
      events.ended(
        error instanceof Error ? error.message : 'Could not connect.',
      );
    }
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
