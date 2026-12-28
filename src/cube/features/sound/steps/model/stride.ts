import { clamp01 } from '@/scene/shared/lib/ease';

import type { Underfoot } from '@/cube/shared/lib/acoustics';

import {
  dying,
  filterOf,
  noiseOf,
  ringing,
  sampled,
  type Struck,
  swell,
} from '../../dsp';
import { footstep, stepSeconds } from './footstep';

/** The step's strength past which a foot is running rather than walking. */
const RUNS_FROM = 0.6;

/** Seconds from a running foot's landing to its toe leaving the floor. */
const PUSHES_OFF = 0.1;

/**
 * A step as a walker or a runner puts it down: a runner's foot also pushes
 * off, a scrape of the toe right behind the stamp of the heel.
 */
export function stride(
  footing: Underfoot,
  strength: number,
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const landed = footstep(footing, strength, seed, rate);
  const run = clamp01((strength - RUNS_FROM) / (1 - RUNS_FROM));
  if (run === 0) return landed;
  const pushed = footstep(footing, 0.35 * run, seed + 1, rate);
  const noise = noiseOf(seed + 2);
  const toe = filterOf('band', rate);
  const late = Math.round(PUSHES_OFF * rate);
  return sampled(stepSeconds(footing) + PUSHES_OFF, rate, (t, i) => {
    const scraped = toe(noise(), 1500, 0.7) * swell((t - 0.07) / 0.08);
    return (
      (landed[i] ?? 0) + run * (0.6 * (pushed[i - late] ?? 0) + 0.3 * scraped)
    );
  });
}

/** What a hollow plastic leg rings with when it is put down. */
const SHELL: readonly Struck[] = [
  { hz: 340, dies: 0.07, force: 0.5 },
  { hz: 815, dies: 0.045, force: 0.4 },
  { hz: 1420, dies: 0.03, force: 0.25 },
];

/**
 * A mannequin's step: the floor under it answering as it does to anybody, and
 * over it an empty shell with no flesh to dull it.
 */
export function plasticStep(
  footing: Underfoot,
  strength: number,
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const floor = footstep(footing, strength, seed, rate);
  const noise = noiseOf(seed + 1);
  const tune = 1 + 0.07 * noise();
  const push = 0.35 + 0.65 * clamp01(strength);
  return sampled(Math.max(stepSeconds(footing), 0.18), rate, (t, i) => {
    // The knee gives a moment after the foot lands.
    const knee = t - 0.035;
    const shell = SHELL.reduce(
      (sum, mode) =>
        sum + ringing(mode, t, tune) + 0.35 * ringing(mode, knee, 1.31 * tune),
      0,
    );
    const click = 0.35 * noise() * dying(t, 0.004) * Math.min(1, t / 0.0005);
    return 0.55 * (floor[i] ?? 0) + push * (shell + click);
  });
}
