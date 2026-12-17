import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R, type Vec3 } from '@/island/shared/globe';

import { shadeRefresh } from './shade-map';

const up: Vec3 = [1, 0, 0];
const view = {
  eye: [R, 0, 0] as Vec3,
  zenith: up,
  sun: up,
  seconds: 0,
  height: 0,
};

describe('the cloud shade squares', () => {
  it('reuses columns under a moving sun and refreshes on drift or a clock reset', () => {
    const refresh = shadeRefresh('near');
    assert.equal(refresh(view), true);
    assert.equal(refresh({ ...view, seconds: 0.9, sun: [0.8, 0.6, 0] }), false);
    assert.equal(refresh({ ...view, seconds: 1 }), true);
    assert.equal(refresh(view), true);
  });
  it('moves each map only at its own texel boundary', () => {
    const near = shadeRefresh('near');
    const far = shadeRefresh('far');
    const move = (m: number) => {
      const angle = m / R;
      const zenith: Vec3 = [Math.cos(angle), Math.sin(angle), 0];
      const eye: Vec3 = [R * zenith[0], R * zenith[1], 0];
      const moved = { ...view, zenith, eye };
      return [near(moved), far(moved)];
    };
    assert.deepEqual(move(0), [true, true]);
    assert.deepEqual(move(20), [false, false]);
    assert.deepEqual(move(50), [true, false]);
    assert.deepEqual(move(800), [true, true]);
    assert.deepEqual(move(6000), [true, true]);
  });
  it('ignores the night and redraws after a climb', () => {
    const refresh = shadeRefresh('far');
    assert.equal(refresh({ ...view, sun: [-1, 0, 0] }), false);
    assert.equal(refresh(view), true);
    assert.equal(refresh({ ...view, height: 200, eye: [R + 200, 0, 0] }), true);
  });
});
