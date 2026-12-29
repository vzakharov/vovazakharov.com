import type { Rendering } from '@/sound/shared/signal';

/** How often a throat is told anew what to do, in seconds. */
const TICK = 0.001;

/**
 * The `seconds` a throat sounds for, at `rate`: `steer` tells it what to do at
 * `t`, `tick` seconds on from the last time, and `sounded` gives its samples in
 * turn, each asked for by its number.
 */
export function steered(
  seconds: number,
  rate: number,
  steer: (t: number, tick: number) => void,
  sounded: (nth: number) => number,
): Rendering {
  const samples = new Float32Array(Math.max(1, Math.round(seconds * rate)));
  const every = Math.round(TICK * rate);
  let done = 0;
  return {
    rate,
    samples,
    render: (count) => {
      const upTo = Math.min(samples.length, done + count);
      for (; done < upTo; done += 1) {
        if (done % every === 0) steer(done / rate, TICK);
        samples[done] = sounded(done);
      }
      return done === samples.length;
    },
  };
}
