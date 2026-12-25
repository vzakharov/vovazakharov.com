import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WALK_SPEED } from '@/cube/shared/lib/body';

import { scaleOf } from './scale';

/** The scale where a room takes `side` pixels. */
const across = (side: number) => scaleOf(1 / (side * WALK_SPEED));

describe('a map’s scale', () => {
  it('stands for a round time in the unit that suits it', () => {
    assert.equal(across(28).walk, '5 seconds');
    assert.equal(across(1).walk, '2 minutes');
    assert.equal(across(0.01).walk, '3 hours');
    assert.equal(across(1e-4).walk, '2 weeks');
    assert.equal(across(1e-5).walk, '6 months');
    assert.equal(across(1e-8).walk, '500 years');
  });

  it('writes the most years there are out in full', () => {
    assert.equal(across(800 / 2 ** 65).walk, '200,000,000,000 years');
  });

  it('is about a centimetre long at every zoom', () => {
    for (let side = 96; side > 1e-18; side /= 1.5) {
      const { width } = across(side);
      assert.ok(width > 57 / 2.6 && width <= 57, `${String(width)} at ${side}`);
    }
  });
});
