import { levelled } from '@/sound/shared/signal';

import type { Ringing } from './kinds';

/** The box of a violin, however it is played. */
export const FIDDLE = [
  [290, 0.8, 80],
  [480, 1, 120],
  [1100, 0.7, 400],
  [2600, 1.1, 700],
] as const satisfies readonly Ringing[];

/** How much a body adds to what sounds in it at `hertz`. */
export function bodyAt(body: readonly Ringing[], hertz: number): number {
  let gain = 1;
  for (const [hz, more, width] of body) {
    gain += more / (1 + ((hertz - hz) / width) ** 2);
  }
  return gain;
}

/** The force every note of every instrument is brought to, before its player is told how loud to be. */
const FORCE = 0.16;

/** Seconds over which an ear takes a note's loudness. */
const TAKEN_OVER = 0.12;

/** The most any sample may be: what is over too soon to be heard as loud is not made up for in height. */
const PEAK = 0.8;

/** `samples` as loud as any other instrument's, by their loudest eighth of a second; in place. */
export function evened(samples: Float32Array, rate: number): Float32Array {
  const long = Math.max(1, Math.floor(TAKEN_OVER * rate));
  let most = 0;
  for (let from = 0; from < samples.length; from += long) {
    let sum = 0;
    const to = Math.min(samples.length, from + long);
    for (let n = from; n < to; n += 1) sum += (samples[n] ?? 0) ** 2;
    most = Math.max(most, sum / long);
  }
  const by = FORCE / Math.max(1e-6, Math.sqrt(most));
  return levelled(samples, by, PEAK);
}
