import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lerp } from '@/scene/shared/lib/ease';

import { mixing } from './mixing';
import { yawBetween } from './turn';

describe('a blend of two poses', () => {
  it('is of each named field, the rest being the second one’s', () => {
    const between = mixing(['u', 'v'], lerp);
    const from = { u: 0, v: 1, room: 'one' };
    const to = { u: 1, v: 3, room: 'two' };
    assert.deepEqual(between(from, to, 0.5), { u: 0.5, v: 2, room: 'two' });
    assert.deepEqual(between(from, to, 1), to);
    assert.deepEqual(from, { u: 0, v: 1, room: 'one' });
  });

  it('turns the shorter way round', () => {
    assert.ok(Math.abs(yawBetween(3, -3, 0.5) - Math.PI) < 1e-9);
    assert.ok(Math.abs(yawBetween(0, 1, 0.25) - 0.25) < 1e-9);
  });
});
