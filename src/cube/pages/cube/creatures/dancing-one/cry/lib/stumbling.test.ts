import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { peakOf } from '@/sound/shared/signal';

import { heavingAt } from '@/cube/features/voice';

import { stumbling } from './stumbling';

const RATE = 8000;
const SECONDS = 6;

/** A minute of a note that climbs, so that what is heard of it tells how far into it that is. */
const climbing = Float32Array.from({ length: 60 * RATE }, (_, nth) => {
  const t = nth / RATE;
  return 0.3 * Math.sin(2 * Math.PI * (200 * t + 20 * t ** 2));
});

function cried(seed: number): Float32Array {
  const cry = stumbling({ samples: climbing, rate: RATE }, seed, SECONDS, RATE);
  cry.render(Infinity);
  return cry.samples;
}

/** How often a wave turns over in a second of `samples` from `t` on, for `lasts` seconds. */
function turns(samples: Float32Array, t: number, lasts = 0.08): number {
  const heard = samples.slice(t * RATE, (t + lasts) * RATE);
  const flips = heard.filter(
    (sample, nth) => sample * (heard[nth - 1] ?? 0) < 0,
  );
  return flips.length / 2 / lasts;
}

await describe('music that has no room to get going', async () => {
  const seeds = [3, 77, 4242];

  await it('is silent while whoever makes it gasps', () => {
    for (const seed of seeds) {
      const samples = cried(seed);
      for (let t = 0.1; t < SECONDS; t += 0.05) {
        const isGasp = [t - 0.08, t - 0.04, t, t + 0.01].every(
          (at) => heavingAt(seed, SECONDS, at) === null,
        );
        const heard = samples.slice(t * RATE, (t + 0.01) * RATE);
        if (isGasp)
          assert.ok(peakOf(heard) < 0.02, `${String(seed)} ${String(t)}`);
      }
    }
  });

  await it('starts from the top with every heave, and is at its own pitch only where that strains the most', () => {
    for (const seed of seeds) {
      const samples = cried(seed);
      const heaves = new Map<
        number,
        { from: number; peak: number; most: number }
      >();
      for (let t = 0; t < SECONDS; t += 0.01) {
        const heaving = heavingAt(seed, SECONDS, t);
        if (heaving === null) continue;
        const { heave, strained } = heaving;
        const { from, peak, most } = heaves.get(heave) ?? {
          from: t,
          peak: t,
          most: 0,
        };
        const isMore = strained > most;
        heaves.set(heave, {
          from,
          peak: isMore ? t : peak,
          most: Math.max(most, strained),
        });
      }
      assert.ok(heaves.size > 1);
      for (const { from, peak } of heaves.values()) {
        const pitch = turns(samples, peak - 0.08);
        // Never farther into the tune than the heave has lasted.
        assert.ok(
          pitch > 185 && pitch < 215 + 40 * (peak - from),
          String(pitch),
        );
      }
    }
  });

  await it('ends in silence and never deafens', () => {
    for (const seed of seeds) {
      const samples = cried(seed);
      assert.ok(peakOf(samples) < 0.6);
      assert.ok(peakOf(samples.slice(-20)) < 0.05);
    }
  });
});
