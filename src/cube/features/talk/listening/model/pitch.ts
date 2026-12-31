import { fft } from '@/scene/shared/lib/fft';

import { filterOf } from '@/sound/shared/signal';

import { hanning, HEARD_AT, type Reading, signalOf } from '../../spectrum';

/** The lowest and highest voices heard, in hertz. */
const LOWEST = 65;
const HIGHEST = 400;

/** Samples a pitch is read off, and those before them the filter settles over. */
const LONG = 0.04 * HEARD_AT;
const LEAD = 400;

/** How far ahead of the place it is read at a pitch looks, in samples. */
export const PITCH_AHEAD = LONG / 2;

/** How far behind it looks. */
export const PITCH_BEHIND = LONG / 2 + LEAD;

/** The two resonances of a filter of four poles that is level up to its edge. */
const LEVEL = [0.5412, 1.3066] as const;

/** Hertz past which the voice's pitch is not looked for. */
const EDGE = 900;

/** A voice's pitch at a moment, in cycles `perSecond`, and how far it repeats itself, 1 being a perfect tone. */
export type Pitched = { perSecond: number; periodic: number };

/** Reads the pitch of a sound at a place in it, by how it repeats itself. */
export function pitching(): (sample: Reading, middle: number) => Pitched {
  const window = hanning(LONG);
  const signal = signalOf();
  const { re, im } = signal;
  /** How far what is in `re` is like itself, by how far it is moved. */
  const repeated = (): void => {
    fft(signal);
    for (const [k, real] of re.entries()) re[k] = real ** 2 + (im[k] ?? 0) ** 2;
    im.fill(0);
    fft(signal);
  };
  re.set(window);
  repeated();
  const own = Float64Array.from(re, (v) => v / (re[0] ?? 1) + 1e-3);
  const shortest = Math.floor(HEARD_AT / HIGHEST);
  const longest = Math.floor(HEARD_AT / LOWEST);

  return (sample, middle) => {
    const low = new Float64Array(LONG);
    const [first, second] = LEVEL.map((q) => ({
      run: filterOf('low', HEARD_AT),
      q,
    }));
    if (first === undefined || second === undefined)
      throw new Error('No filter');
    let mean = 0;
    for (let i = -LEAD; i < LONG; i += 1) {
      const once = first.run(sample(middle - LONG / 2 + i), EDGE, first.q);
      const twice = second.run(once, EDGE, second.q);
      if (i < 0) continue;
      low[i] = twice;
      mean += twice / LONG;
    }
    re.fill(0);
    im.fill(0);
    for (const [i, v] of low.entries()) re[i] = (v - mean) * (window[i] ?? 0);
    repeated();
    let [best, perSecond, periodic] = [Number.NEGATIVE_INFINITY, 0, 0];
    for (let lag = shortest; lag < longest; lag += 1) {
      const like = (re[lag] ?? 0) / ((re[0] ?? 0) + 1e-9) / (own[lag] ?? 1);
      // Short lags win ties, or every voice drops an octave.
      const score = like - 0.08 * Math.log2(lag / shortest);
      if (score > best)
        [best, perSecond, periodic] = [score, HEARD_AT / lag, like];
    }
    return { perSecond, periodic };
  };
}
