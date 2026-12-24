import { FLIGHT_FPS } from '@/island/shared/flight-protocol';

import { type Pace, paced } from '../lib/pace';
import type { MountIslandSceneParams } from './island-scene-api';

/** Run the interactive scene from the display clock, with a fallback for streaming hosts. */
export function startSceneLoop(
  frame: (seconds: number) => number,
  flight: MountIslandSceneParams['flight'],
  live: () => boolean,
) {
  let loop = 0;
  let backup: ReturnType<typeof setInterval> | undefined;
  let last = performance.now();
  let lastDisplay = last;
  let pace: Pace | undefined;
  const advanceFrame = (now: number) => {
    // Do not fill the GPU queue with frames the stream cannot use.
    if (flight && !flight.canRender()) return;
    const seconds = Math.min(0.1, (now - last) / 1000);
    pace = paced(pace, { ms: now - last, metres: frame(seconds), seconds });
    last = now;
  };
  const tick = (now: number) => {
    lastDisplay = now;
    // The display timestamp can predate the most recent timer draw.
    if (!flight || now > last) advanceFrame(now);
    loop = requestAnimationFrame(tick);
  };

  loop = requestAnimationFrame(tick);
  if (flight) {
    // A headless window can stop receiving display callbacks while the
    // controls and encoder are still alive. Keep exactly one draw pending.
    backup = setInterval(() => {
      const now = performance.now();
      if (live() && now - lastDisplay > 120) advanceFrame(now);
    }, 1000 / FLIGHT_FPS);
  }

  return {
    pace: () => pace,
    dispose: () => {
      clearInterval(backup);
      cancelAnimationFrame(loop);
    },
  };
}
