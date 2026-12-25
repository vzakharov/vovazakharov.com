import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { heightAt } from './ink-rolls';

describe('heightAt', () => {
  const places = Array.from({ length: 400 }, (_, i) => ({
    x: (i * 37.3) % 700,
    y: (i * 91.7) % 1000,
  }));

  it('is from 0 to 1, and all over that', () => {
    const heights = places.map((place) => heightAt(place, 1.9));
    assert.ok(Math.min(...heights) >= 0 && Math.max(...heights) <= 1);
    assert.ok(Math.min(...heights) < 0.15 && Math.max(...heights) > 0.85);
  });

  it('has no step anywhere, between two cells or where the tooth repeats', () => {
    for (const { x, y } of [...places, { x: 128, y: 64 }, { x: 64, y: 128 }]) {
      const [before, after] = [-1e-6, 1e-6].map((off) =>
        heightAt({ x: x + off, y: y + off }, 1),
      );
      assert.ok(Math.abs((before ?? 0) - (after ?? 1)) < 1e-4);
    }
  });

  it('has a height off the sheet too', () => {
    assert.equal(heightAt({ x: -5, y: -9 }, 1), heightAt({ x: 0, y: 0 }, 1));
  });
});
