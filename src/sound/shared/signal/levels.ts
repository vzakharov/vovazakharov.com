/** The loudest sample of `samples`. */
export function peakOf(samples: Float32Array): number {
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
