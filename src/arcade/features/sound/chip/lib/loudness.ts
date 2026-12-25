import { highpass, lowpass } from './filters';

/** Seconds an ear takes a sound's loudness over. */
const HEARD_OVER = 0.12;

/** The force of the loudest moment of `samples`, less what an ear makes little of. */
export function loudnessOf(samples: Float32Array, rate: number): number {
  const deep = highpass(300, 0.6, rate);
  const high = lowpass(9000, 0.6, rate);
  const window = Math.round(HEARD_OVER * rate);
  let [sum, most] = [0, 0];
  const powers = new Float64Array(window);
  for (const [i, sample] of samples.entries()) {
    const power = high(deep(sample)) ** 2;
    const slot = i % window;
    sum += power - (powers[slot] ?? 0);
    powers[slot] = power;
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / window);
}

function peakOf(samples: Float32Array): number {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  return peak;
}

/** `samples` by `gain`, or by less where that would take them past `most`; in place. */
export function levelled<T extends Float32Array>(
  samples: T,
  gain: number,
  most: number,
): T {
  const by = Math.min(gain, most / Math.max(1e-9, peakOf(samples)));
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = (samples[i] ?? 0) * by;
  }
  return samples;
}
