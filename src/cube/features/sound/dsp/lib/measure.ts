import assert from 'node:assert/strict';

import { peakOf } from '@/sound/shared/signal';

export const TEST_RATE = 48_000;

/** Fails unless every sample of `samples` is finite and inside ±1, and some is heard. */
export function assertAudible(samples: Float32Array): void {
  assert.ok(samples.length > 0);
  assert.ok(samples.every((sample) => Number.isFinite(sample)));
  assert.ok(samples.every((sample) => Math.abs(sample) <= 1));
  assert.ok(peakOf(samples) > 0.01, `too quiet: ${peakOf(samples)}`);
}

/** Fails if any two of `sounds` are the same samples. */
export function assertAllDiffer(sounds: readonly Float32Array[]): void {
  for (const [index, sound] of sounds.entries()) {
    for (const other of sounds.slice(index + 1)) {
      assert.notDeepEqual(sound, other);
    }
  }
}

/** The root mean square of `samples`. */
export const loudness = (samples: Float32Array): number =>
  Math.sqrt(
    samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length,
  );

/**
 * The share of `samples`' energy above `hz`, by a one-pole split: enough to
 * tell a bright sound from a dull one.
 */
export function brightness(samples: Float32Array, hz: number): number {
  const keep = Math.exp((-2 * Math.PI * hz) / TEST_RATE);
  let low = 0;
  let high = 0;
  let all = 0;
  for (const sample of samples) {
    low = keep * low + (1 - keep) * sample;
    high += (sample - low) ** 2;
    all += sample * sample;
  }
  return high / all;
}
