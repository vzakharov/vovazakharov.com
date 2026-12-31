import type { Stamped, Timed } from '@/kernel/shared/typings';

import type { Samples } from '@/sound/shared/signal';

import { type Curve, FRAME_SECONDS } from './track';
import { sounding, stirring } from './utter';
import type { Voice } from './voice';

/** What a mouth is steered by at one moment: every curve's value. */
export type Moment = Record<Curve, number>;

/** A stretch of speech: the second of it that it begins at, and how many it lasts. */
export type Stretch = Stamped & Timed;

/** What a mouth does over a stretch, from one moment to another. */
type Moved = Stretch & { from: Moment; to: Moment };

/** What a mouth is turned down by to be as loud as a line levelled by its own peak mostly is. */
const GAIN = 0.35;

/** Where a peak starts to give, and what none comes past. */
const KNEE = 0.7;
const CEILING = 0.97;

/** `sample` with its peak pressed under `CEILING`. */
function pressed(sample: number): number {
  const loud = Math.abs(sample);
  if (loud <= KNEE) return sample;
  const room = CEILING - KNEE;
  return Math.sign(sample) * (KNEE + room * Math.tanh((loud - KNEE) / room));
}

/**
 * `voice`'s mouth for speech nobody knows the end of: a stretch at a time, each
 * going on from the last, answered with its samples. `uttering` levels a line
 * by its loudest moment; here that may be yet to come, so whoever steers it
 * gives a voicing of about 1 for a voice as loud as any.
 */
export function endless(
  voice: Voice,
  sampleRate: number,
  grain: string,
): (moved: Moved) => Samples {
  const sound = sounding(voice, sampleRate, grain);
  const stirred = stirring(sampleRate);
  const perFrame = FRAME_SECONDS * sampleRate;
  return ({ from, to, at, seconds }) => {
    const samples = new Float32Array(Math.round(seconds * sampleRate));
    const first = at / FRAME_SECONDS;
    const frames = seconds / FRAME_SECONDS;
    const read = (curve: Curve, frame: number): number =>
      from[curve] + (to[curve] - from[curve]) * ((frame - first) / frames);
    for (let n = 0; n < samples.length; n += 1) {
      samples[n] = pressed(GAIN * stirred(sound(read, first + n / perFrame)));
    }
    return samples;
  };
}
