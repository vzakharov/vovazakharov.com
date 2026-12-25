import {
  FLIGHT_FPS,
  flightHeightSchema,
} from '@/island/shared/flight-protocol';
import { OUR_WORLD } from '@/island/entities/terrain';
import {
  connect,
  element,
  takeKey,
  videoRates,
} from '@/island/features/flight';

import { remoteEye } from '../model/remote-eye';
import { mountIslandScene } from './island-scene';
import { videoCanvas } from './video-canvas';

/**
 * The host page: draws the island for everyone and streams it, through the
 * native sender where that serves the page and through this browser elsewhere.
 */
export async function mountHost() {
  const status = element('status');
  const copy = element('copy');
  const sceneHost = element('scene');
  const link = element('invite');
  const stop = element('stop');
  const again = element('again');
  const secret = takeKey();
  const local = location.origin === 'http://127.0.0.1:8787' && secret === '';
  let switchWorld: ((world: string) => void) | undefined;
  const eye = remoteEye((world) => switchWorld?.(world));
  let cleanup = () => {
    eye.dispose();
  };
  /** Ends the flight, saying why, and offers another. */
  function finish(message: string) {
    const release = cleanup;
    cleanup = eye.dispose;
    release();
    link.hidden = true;
    link.textContent = '';
    again.hidden = false;
    copy.hidden = true;
    stop.hidden = true;
    status.textContent = message;
    element('toolbar').hidden = false;
  }

  /** Mounts the scene and flies it. Throws where this browser cannot. */
  async function start() {
    again.hidden = true;
    status.textContent = 'Preparing Island in Real mode…';
    if (!local && !/^[\w-]{32,128}$/.test(secret)) {
      status.textContent = 'Open the private host link from the launcher.';
      return;
    }
    const height = Number(
      flightHeightSchema.parse(
        new URLSearchParams(location.search).get('height') ?? undefined,
      ),
    );
    // Connect before requesting WebGPU so the launcher can distinguish
    // browser startup, adapter selection and scene initialization.
    const bridge =
      location.origin === 'http://127.0.0.1:9710'
        ? new WebSocket('ws://127.0.0.1:9710/frames', ['island-frames', secret])
        : undefined;
    if (bridge) {
      cleanup = () => {
        bridge.close();
        eye.dispose();
      };
      await new Promise<void>((resolve, reject) => {
        bridge.addEventListener(
          'open',
          () => {
            resolve();
          },
          { once: true },
        );
        bridge.addEventListener(
          'error',
          () => {
            reject(new Error('Native sender unavailable.'));
          },
          { once: true },
        );
      });
    }
    const adapter =
      'gpu' in navigator ? await navigator.gpu.requestAdapter() : null;
    if (!adapter || adapter.info.isFallbackAdapter)
      throw new Error('Real needs WebGPU on the host.');
    bridge?.send('scene');
    let output: ReturnType<typeof videoCanvas> | undefined;
    const scene = mountIslandScene(sceneHost, {
      world: OUR_WORLD,
      pose: undefined,
      play: false,
      without: new Set(),
      flight: {
        height,
        controls: eye,
        canRender: () => output?.available() ?? true,
        capture: () => output?.copy(),
      },
      onError: (error) => {
        finish(error.message);
      },
      onLookHint: () => {
        /* Hints belong to the guest UI. */
      },
      onLook: () => {
        /* The host always uses Real. */
      },
    });
    cleanup = () => {
      bridge?.close();
      scene.dispose();
    };
    await scene.ready;
    switchWorld = scene.setWorld;
    const canvas = sceneHost.querySelector('canvas');
    if (!canvas || scene.look() !== 'real' || scene.backend() !== 'webgpu')
      throw new Error('Real did not start.');
    let track: MediaStreamTrack | undefined;
    let stats: ReturnType<typeof setInterval> | undefined;
    // Use interval counts so a stalled renderer reads as zero.
    function frameCounter() {
      let before = performance.now();
      let drawn = scene.pace()?.drawn ?? 0;
      return () => {
        const now = performance.now();
        const total = scene.pace()?.drawn ?? 0;
        const elapsed = now - before;
        const fps = Math.round(((total - drawn) * 1000) / elapsed);
        before = now;
        drawn = total;
        status.textContent = `Real · ${fps} fps · Shared flight`;
        return { fps, elapsed };
      };
    }
    function showInvite(url: string) {
      status.textContent = 'Real · Waiting for a guest';
      link.textContent = url;
      copy.hidden = false;
      link.hidden = false;
      copy.textContent = 'Copy invite';
    }
    copy.addEventListener('click', () => {
      navigator.clipboard.writeText(link.textContent).then(
        () => {
          copy.textContent = 'Copied';
        },
        () => {
          copy.textContent = 'Select the link below';
        },
      );
    });
    if (bridge) {
      bridge.addEventListener('message', (event: MessageEvent<string>) => {
        if (event.data === 'ack') return;
        if (event.data === 'probe') {
          status.textContent = 'Checking the first video frame…';
          output = videoCanvas(canvas, finish, bridge);
        } else if (event.data === 'pause') {
          output?.dispose();
          output = undefined;
          bridge.send('paused');
        } else if (event.data.startsWith('invite ')) {
          showInvite(event.data.slice(7));
        } else if (event.data === 'start') {
          status.textContent = 'Streaming shared flight';
          output = videoCanvas(canvas, finish, bridge);
          const countFrames = frameCounter();
          stats = setInterval(() => {
            const { fps } = countFrames();
            if (bridge.readyState === WebSocket.OPEN) {
              bridge.send(String(fps));
              bridge.send(`state ${JSON.stringify(eye.state())}`);
            }
          }, 1000);
        } else if (event.data.startsWith('input ')) {
          const at = event.data.indexOf(' ', 6);
          if (at > 6) {
            try {
              eye.receive(
                JSON.parse(event.data.slice(at + 1)),
                event.data.slice(6, at),
              );
            } catch {
              /* Drop malformed input from this guest. */
            }
          }
        } else if (event.data.startsWith('remove ')) {
          eye.remove(event.data.slice(7));
        }
      });
      bridge.send('ready');
      bridge.addEventListener('close', () => {
        finish('Native flight ended');
      });
      stop.hidden = false;
      stop.addEventListener('click', () => {
        bridge.close();
      });
      cleanup = () => {
        clearInterval(stats);
        output?.dispose();
        scene.dispose();
        bridge.close();
      };
      return;
    }
    let shared: MediaStream | undefined;
    const intervals = new Map<string, ReturnType<typeof setInterval>>();
    const end = connect(local ? 'local' : secret, {
      capture() {
        if (shared) return shared;
        output = videoCanvas(canvas, finish);
        const stream = output.canvas.captureStream(FLIGHT_FPS);
        [track] = stream.getVideoTracks();
        if (!track) throw new Error('No video track.');
        track.contentHint = 'motion';
        shared = stream;
        return stream;
      },
      invite(code) {
        showInvite(new URL(`/#${code}`, location.href).href);
      },
      joined() {
        status.textContent = 'Connecting…';
      },
      departed(id) {
        clearInterval(intervals.get(id));
        intervals.delete(id);
        eye.remove(id);
      },
      controls(channel, peer, id) {
        const sender = videoRates(peer, 'outbound-rtp');
        let captured = output?.count() ?? 0;
        let lastPing = 0;
        channel.addEventListener('message', (event: MessageEvent<unknown>) => {
          if (typeof event.data !== 'string' || event.data.length > 512) return;
          let packet: unknown;
          try {
            packet = JSON.parse(event.data);
          } catch {
            return;
          }
          if (typeof packet === 'number' && Number.isFinite(packet)) {
            const now = performance.now();
            if (now - lastPing > 100 && channel.readyState === 'open') {
              lastPing = now;
              channel.send(JSON.stringify(packet));
            }
          } else if (intervals.has(id)) eye.receive(packet, id);
        });
        const countFrames = frameCounter();
        const update = () => {
          const { fps, elapsed } = countFrames();
          const count = output?.count() ?? 0;
          const capture = Math.round(((count - captured) * 1000) / elapsed);
          captured = count;
          if (channel.readyState === 'open')
            channel.send(JSON.stringify(eye.state()));
          sender()
            .catch(() => ({}))
            .then((sample) => {
              if (channel.readyState === 'open')
                channel.send(JSON.stringify({ fps, capture, ...sample }));
            })
            .catch(() => {
              channel.close();
            });
        };
        intervals.set(id, setInterval(update, 1000));
        status.textContent = 'Guest connected';
      },
      ended: finish,
    });
    stop.hidden = false;
    stop.addEventListener('click', () => {
      end();
    });
    cleanup = () => {
      clearInterval(stats);
      track?.stop();
      output?.dispose();
      scene.dispose();
      end();
    };
  }
  // A fresh page also resets the renderer's workers and WebGPU device.
  again.addEventListener('click', () => {
    if (!local) history.replaceState(null, '', `#${secret}`);
    location.reload();
  });
  try {
    await start();
  } catch (error) {
    finish(error instanceof Error ? error.message : 'Could not start Island');
  }
}
