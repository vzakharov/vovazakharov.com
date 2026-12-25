import { filterOf } from '@/sound/shared/signal';

/** The force of the loudest `seconds` of `samples`, less what an ear makes little of. */
export function loudnessOf(
  samples: Float32Array,
  rate: number,
  seconds = 0.12,
): number {
  const deep = filterOf('high', rate);
  const high = filterOf('low', rate);
  const window = Math.round(seconds * rate);
  let [sum, most] = [0, 0];
  const powers = new Float64Array(window);
  for (const [i, sample] of samples.entries()) {
    const power = high(deep(sample, 300, 0.6), 9000, 0.6) ** 2;
    const slot = i % window;
    sum += power - (powers[slot] ?? 0);
    powers[slot] = power;
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / window);
}
