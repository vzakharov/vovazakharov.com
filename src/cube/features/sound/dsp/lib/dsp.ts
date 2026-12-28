import type { Timed } from '@/kernel/shared/typings';

import { hashOf, unitOf } from '@/gpu/shared/shader';

import type { Rendering } from '@/sound/shared/signal';

export const CYCLE = 2 * Math.PI;

/** A draw in `[-1, 1)`; the same seed gives the same run of them. */
type Noise = () => number;

/**
 * White noise from `seed`, a word rolled from a named path: sample `n` is the
 * kit's integer hash of `(seed, n)`, the sound's counterpart of a pixel's
 * grain, so no generator of its own sits behind it.
 */
export function noiseOf(seed: number): Noise {
  let n = 0;
  return () => {
    n += 1;
    return 2 * unitOf(hashOf(seed, n)) - 1;
  };
}

/** The next draw of `noise`, moved to `[0, 1)`. */
export const chance = (noise: Noise): number => (noise() + 1) / 2;

/** A level dying from 1 at `t = 0` to a thousandth (−60 dB) at `t = dies`. */
export const dying = (t: number, dies: number): number =>
  t < 0 ? 0 : Math.exp((-6.9 * t) / dies);

/** What is left, a sample on, of a level `dying` over `dies` seconds. */
export const dyingEach = (dies: number, rate: number): number =>
  Math.exp(-6.9 / (dies * rate));

/** A rise and fall, 0 outside `x` in `[0, 1]` and 1 at the middle. */
export const swell = (x: number): number =>
  x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;

/** How many samples `seconds` are at `rate`, at least one. */
export const samplesIn = (seconds: number, rate: number): number =>
  Math.max(1, Math.round(seconds * rate));

/** Seconds a sound takes to fade at its end. */
const FADE = 0.004;

/** A sound's sample `i`, `t` seconds into it. */
type Heard = (t: number, i: number) => number;

/**
 * A sound made piece by piece, of `seconds` at `rate`: sample `i` is
 * `at(i / rate, i)`, asked in order so `at` may keep state, squeezed to stay
 * inside ±1 and faded over its last few milliseconds, so it never clicks.
 */
export function sampling(seconds: number, rate: number, at: Heard): Rendering {
  const length = samplesIn(seconds, rate);
  const fade = Math.max(1, Math.min(length, Math.round(FADE * rate)));
  const samples = new Float32Array(length);
  let done = 0;
  return {
    rate,
    samples,
    render: (count) => {
      const upTo = Math.min(length, done + count);
      for (; done < upTo; done += 1) {
        samples[done] =
          Math.tanh(at(done / rate, done)) *
          Math.min(1, (length - 1 - done) / fade);
      }
      return done === length;
    },
  };
}

/** What `sampling` makes, made in one go. */
export function sampled(
  seconds: number,
  rate: number,
  at: Heard,
): Float32Array<ArrayBuffer> {
  const { samples, render } = sampling(seconds, rate, at);
  render(Number.POSITIVE_INFINITY);
  return samples;
}

/** One partial of something struck: its pitch, how long it rings, how loud. */
export type Struck = { hz: number; dies: number; force: number };

/** Something that rings when struck, in each of its `modes`. */
export type Resonant = { modes: readonly Struck[] };

/** A blow's whole answer: what rings, and for how long it is heard. */
export type Sounding = Timed & Resonant;

/** A struck partial `t` seconds after the blow, `tune` times its pitch. */
export const ringing = ({ hz, dies, force }: Struck, t: number, tune = 1) =>
  t < 0 ? 0 : force * Math.sin(CYCLE * hz * tune * t) * dying(t, dies);
