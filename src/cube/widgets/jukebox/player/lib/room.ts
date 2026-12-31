import { clamp01 } from '@/scene/shared/lib/ease';

import { noise, share } from '@/sound/shared/signal';

/** Seconds a note is in the room for once it has stopped. */
const RINGS = 1.3;

/** What a small hall gives back to one ear of a click in it, duller as it goes: `seed` is the ear's own. */
export function hall(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const random = noise(seed);
  const samples = new Float32Array(Math.ceil(RINGS * rate));
  const dulled = share(4200, rate);
  const duller = share(1100, rate);
  let [bright, dull, power] = [0, 0, 0];
  for (let i = 0; i < samples.length; i += 1) {
    const t = i / rate;
    const gone = t / RINGS;
    // The first of it comes back from the walls, not at once.
    const came = clamp01((t - 0.008) / 0.02);
    bright += dulled * (random() - bright);
    dull += duller * (random() - dull);
    const sample =
      came * 10 ** (-3 * gone) * ((1 - gone) * bright + 1.6 * gone * dull);
    samples[i] = sample;
    power += sample * sample;
  }
  const by = 1 / Math.sqrt(power);
  return samples.map((sample) => sample * by);
}
