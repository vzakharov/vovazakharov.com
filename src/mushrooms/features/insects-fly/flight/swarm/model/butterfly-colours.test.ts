import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import { nextSeed } from '@/mushrooms/shared/lib/random';
import { insectGenes } from '@/mushrooms/entities/insect/index.node-safe';

import { INSECT_LIMITS } from './insects';

/** Meadows of `INSECT_LIMITS.butterfly` butterflies, their seeds drawn as the scene draws them. */
const SPREAD_SETS = 2000;
const SPREAD_STREAM = 20_260_927;
/**
 * The most of those meadows that may repeat a base colour, and that may show
 * two colours or fewer: independent seeds cannot beat the birthday odds of
 * `BUTTERFLY_COLOURS`, so these hold the ring's size rather than a pairing.
 */
const MOST_REPEATING = 0.45;
const MOST_TWO_TONED = 0.06;

describe('the butterflies on one screen', () => {
  it('seldom repeats a base colour among four butterflies on screen', () => {
    const stream = mulberry32(SPREAD_STREAM);
    const sets = Array.from({ length: SPREAD_SETS }, () =>
      Array.from(
        { length: INSECT_LIMITS.butterfly },
        () => insectGenes({ seed: nextSeed(stream), kind: 'butterfly' }).colour,
      ),
    );
    const distinct = sets.map((set) => new Set(set).size);
    const share = (holds: (size: number) => boolean) =>
      distinct.filter((size) => holds(size)).length / SPREAD_SETS;
    assert.ok(share((size) => size < INSECT_LIMITS.butterfly) < MOST_REPEATING);
    assert.ok(share((size) => size <= 2) < MOST_TWO_TONED);
  });
});
